"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { createServiceClient } from "@/lib/supabase/admin";
import { enqueueJob } from "@/lib/jobs/queue";
import { kickWorker } from "@/lib/jobs/kick";
import { integrationStatus } from "@/lib/env";
import { assertAiAvailable } from "@/lib/ai/structured";
import { audit } from "@/lib/server-utils";
import { MODELS } from "@/components/admin/labels";
import type { ActionState } from "@/components/ui/form-message";

export async function updateEmployeeAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const d = z
      .object({
        id: z.string().uuid(),
        model: z.enum(MODELS),
        effort: z.enum(["low", "medium", "high", "xhigh", "max"]),
        max_tokens: z.coerce.number().int().min(1024).max(128000),
        status: z.enum(["active", "paused"]),
        system_prompt_override: z.string().max(20000).optional(),
      })
      .parse(Object.fromEntries(formData));
    const supabase = createServiceClient();
    const { data: before } = await supabase.from("ai_employees").select("model, effort, max_tokens, status, system_prompt_override").eq("id", d.id).single();
    const { error } = await supabase.from("ai_employees").update({ model: d.model, effort: d.effort, max_tokens: d.max_tokens, status: d.status, system_prompt_override: d.system_prompt_override?.trim() || null }).eq("id", d.id);
    if (error) throw new Error(error.message);
    await audit({ actorId: admin.user.id, action: "ai_employee.updated", entityType: "ai_employee", entityId: d.id, before, after: d });
    revalidatePath("/admin/ai", "layout");
    return { ok: true, message: "Saved." };
  }, { ownerOnly: true });
}

export async function sendChatAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const d = z.object({ employeeId: z.string().uuid(), conversationId: z.string().uuid().optional().or(z.literal("")), text: z.string().trim().min(1).max(8000) }).parse(Object.fromEntries(formData));
    if (!integrationStatus().anthropic) return { error: "AI is not configured yet (ANTHROPIC_API_KEY). Nothing was sent." };
    await assertAiAvailable();
    const supabase = createServiceClient();
    const { data: emp } = await supabase.from("ai_employees").select("status, name").eq("id", d.employeeId).single();
    if (emp?.status !== "active") return { error: `${emp?.name ?? "This employee"} is paused.` };
    let conversationId = d.conversationId;
    if (conversationId) {
      const { data: c } = await supabase.from("ai_conversations").select("id").eq("id", conversationId).eq("user_id", admin.user.id).maybeSingle();
      if (!c) return { error: "Conversation not found." };
    } else {
      const { data: c, error } = await supabase.from("ai_conversations").insert({ employee_id: d.employeeId, user_id: admin.user.id, channel: "workspace", title: d.text.slice(0, 80) }).select("id").single();
      if (error) throw new Error(error.message);
      conversationId = c.id;
    }
    await supabase.from("ai_messages").insert({ conversation_id: conversationId, role: "user", content: d.text });
    await enqueueJob("ai.chat.reply", { conversationId }, { priority: 20 });
    kickWorker(55_000);
    revalidatePath("/admin/ai", "layout");
    return { ok: true, data: { conversationId: conversationId! } };
  });
}

export async function taskControlAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const id = z.string().uuid().parse(formData.get("taskId"));
    const op = z.enum(["retry", "cancel"]).parse(formData.get("op"));
    const supabase = createServiceClient();
    const { data: t } = await supabase.from("ai_tasks").select("status, task_type").eq("id", id).single();
    if (!t) return { error: "Task not found." };
    if (op === "cancel") {
      if (["completed", "cancelled"].includes(t.status)) return { error: `Task is already ${t.status}.` };
      await supabase.from("ai_tasks").update({ status: "cancelled", completed_at: new Date().toISOString(), result_summary: "Cancelled by the CEO." }).eq("id", id);
    } else {
      if (t.status !== "failed") return { error: "Only failed tasks can be retried." };
      if (!integrationStatus().anthropic) return { error: "AI is not configured (ANTHROPIC_API_KEY)." };
      await supabase.from("ai_tasks").update({ status: "pending", error: null, attempts: 0 }).eq("id", id);
      await enqueueJob("ai.task.run", { taskId: id }, { dedupeKey: `task:${id}` });
      kickWorker(55_000);
    }
    await audit({ actorId: admin.user.id, action: `ai_task.${op}`, entityType: "ai_task", entityId: id });
    revalidatePath(`/admin/tasks/${id}`);
    return { ok: true, message: op === "cancel" ? "Task cancelled." : "Task queued again." };
  });
}
