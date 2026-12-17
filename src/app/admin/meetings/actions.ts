"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { assertAdmin } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { enqueueJob } from "@/lib/jobs/queue";
import { kickWorker } from "@/lib/jobs/kick";
import { runWorker } from "@/lib/jobs/worker";
import { integrationStatus } from "@/lib/env";
import { assertAiAvailable } from "@/lib/ai/structured";
import { createTask } from "@/lib/ai/tasks";
import { controlMeeting, type ActionItem } from "@/lib/ai/meetings";
import { audit } from "@/lib/server-utils";
import type { ActionState } from "@/components/ui/form-message";

const notConfigured = { error: "AI is not configured yet (ANTHROPIC_API_KEY). Add it in Vercel → Settings → Environment Variables, then redeploy." };

export async function createMeetingAction(_: ActionState, formData: FormData): Promise<ActionState> {
  let meetingId: string | null = null;
  const result = await adminAction(async (admin) => {
    const d = z
      .object({
        title: z.string().trim().min(3, "Give the meeting a topic (3+ characters).").max(160),
        agenda: z.string().trim().max(4000).default(""),
        chair: z.string().uuid("Choose who chairs the meeting."),
        rounds: z.coerce.number().int().min(1).max(3),
        participants: z.array(z.string().uuid()).min(1, "Invite at least one other employee."),
      })
      .parse({ ...Object.fromEntries(formData), participants: formData.getAll("participants") });
    if (!integrationStatus().anthropic) return notConfigured;
    await assertAiAvailable();

    const supabase = createServiceClient();
    const { data: employees } = await supabase.from("ai_employees").select("id, name, status, sort_order").order("sort_order");
    const wanted = new Set([d.chair, ...d.participants]);
    const chosen = (employees ?? []).filter((e) => wanted.has(e.id));
    if (chosen.length !== wanted.size) return { error: "One of the chosen employees no longer exists." };
    if (chosen.length < 2) return { error: "A meeting needs at least two employees (the chair and one more)." };
    const paused = chosen.filter((e) => e.status !== "active");
    if (paused.length) return { error: `${paused.map((e) => e.name).join(", ")} ${paused.length > 1 ? "are" : "is"} paused. Resume them in AI Headquarters or leave them out.` };
    // The chair speaks first; the others follow the company order.
    const order = [d.chair, ...chosen.filter((e) => e.id !== d.chair).map((e) => e.id)];

    const { data: m, error } = await supabase
      .from("ai_meetings")
      .insert({ title: d.title, agenda: d.agenda, chair_id: d.chair, participant_ids: order, rounds: d.rounds, created_by: admin.user.id })
      .select("id, meeting_number")
      .single();
    if (error) throw new Error(error.message);
    await enqueueJob("ai.meeting.turn", { meetingId: m.id, seq: 0 }, { dedupeKey: `meeting:${m.id}:0`, priority: 30 });
    await audit({ actorId: admin.user.id, action: "meeting.created", entityType: "ai_meeting", entityId: m.id, after: { title: d.title, participants: order, rounds: d.rounds } });
    kickWorker(55_000);
    meetingId = m.id;
  });
  if (meetingId) redirect(`/admin/meetings/${meetingId}`);
  return result;
}

export async function sayInMeetingAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const d = z.object({ meetingId: z.string().uuid(), text: z.string().trim().min(1, "Type a message.").max(4000), reopen: z.string().optional() }).parse(Object.fromEntries(formData));
    const supabase = createServiceClient();
    const { data: m } = await supabase.from("ai_meetings").select("status").eq("id", d.meetingId).single();
    if (!m) return { error: "Meeting not found." };
    const finished = ["concluded", "cancelled", "failed"].includes(m.status);
    if (finished && !d.reopen) return { error: "This meeting has ended. Tick “Continue the meeting” so the employees can respond." };
    if (!integrationStatus().anthropic) return notConfigured;
    await assertAiAvailable();
    const { error } = await supabase.from("ai_meeting_messages").insert({ meeting_id: d.meetingId, speaker_type: "ceo", user_id: admin.user.id, content: d.text });
    if (error) throw new Error(error.message);
    let message = m.status === "summarizing" ? "Added. The minutes are being written, so this may not be included; continue the meeting afterwards for a response." : "Added. The next speakers will respond to it.";
    if (finished) message = await controlMeeting(d.meetingId, m.status === "failed" ? "resume" : "continue");
    kickWorker(55_000);
    revalidatePath(`/admin/meetings/${d.meetingId}`);
    return { ok: true, message };
  });
}

export async function controlMeetingAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const d = z.object({ meetingId: z.string().uuid(), op: z.enum(["end", "cancel", "resume", "continue"]) }).parse(Object.fromEntries(formData));
    if (d.op !== "cancel") {
      if (!integrationStatus().anthropic) return notConfigured;
      await assertAiAvailable();
    }
    const message = await controlMeeting(d.meetingId, d.op);
    await audit({ actorId: admin.user.id, action: `meeting.${d.op}`, entityType: "ai_meeting", entityId: d.meetingId });
    if (d.op !== "cancel") kickWorker(55_000);
    revalidatePath(`/admin/meetings/${d.meetingId}`);
    return { ok: true, message };
  });
}

/** Turn one action item from the minutes into a real task for that employee. */
export async function createTaskFromItemAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const d = z.object({ meetingId: z.string().uuid(), index: z.coerce.number().int().min(0).max(20) }).parse(Object.fromEntries(formData));
    const supabase = createServiceClient();
    const { data: m } = await supabase.from("ai_meetings").select("id, meeting_number, title, status, action_items").eq("id", d.meetingId).single();
    if (!m) return { error: "Meeting not found." };
    const items = (m.action_items ?? []) as unknown as ActionItem[];
    const item = items[d.index];
    if (!item) return { error: "Action item not found." };
    if (item.task_id) return { error: `Already created as task ${item.task_number ?? ""}.` };
    if (!integrationStatus().anthropic) return notConfigured;
    await assertAiAvailable();

    const task = await createTask({
      employeeSlug: item.employee,
      title: item.title.length >= 3 ? item.title : `Action from ${m.meeting_number}`,
      description: `${item.description}\n\n(Action item from meeting ${m.meeting_number}: "${m.title}", approved by the CEO.)`,
      taskType: "meeting_action",
      priority: item.priority,
      createdByUser: admin.user.id,
      input: { meeting_id: m.id },
    });
    items[d.index] = { ...item, task_id: task.id, task_number: task.task_number };
    await supabase.from("ai_meetings").update({ action_items: items as unknown as NonNullable<Json> }).eq("id", m.id);
    await enqueueJob("ai.task.run", { taskId: task.id }, { dedupeKey: `task:${task.id}` });
    await audit({ actorId: admin.user.id, action: "meeting.action_item_to_task", entityType: "ai_meeting", entityId: m.id, after: { task: task.task_number, employee: item.employee } });
    kickWorker(55_000);
    revalidatePath(`/admin/meetings/${m.id}`);
    return { ok: true, message: `Task ${task.task_number} created.` };
  });
}

/**
 * Called by an open meeting page to keep the meeting moving: runs the next
 * queued job(s) now instead of waiting for the background cron.
 */
export async function pumpMeetingAction(meetingId: string): Promise<{ status: string }> {
  await assertAdmin();
  const id = z.string().uuid().parse(meetingId);
  const supabase = createServiceClient();
  const { data: m } = await supabase.from("ai_meetings").select("status").eq("id", id).single();
  if (!m) return { status: "missing" };
  if (m.status === "in_progress" || m.status === "summarizing") {
    await runWorker({ budgetMs: 50_000, batchSize: 1 });
    const { data: after } = await supabase.from("ai_meetings").select("status").eq("id", id).single();
    return { status: after?.status ?? "missing" };
  }
  return { status: m.status };
}
