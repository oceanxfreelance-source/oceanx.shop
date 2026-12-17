import "server-only";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/admin";
import type { Json, Tables } from "@/lib/supabase/database.types";
import { enqueueJob } from "@/lib/jobs/queue";
import { notify } from "@/lib/server-utils";
import { getEmployeeById, listEmployees, type AiEmployee } from "./employees";
import { runAgent } from "./engine";
import { structuredCall } from "./structured";
import { logActivity } from "./tasks";
import { saveMemory } from "./memory";
import { getSetting } from "@/lib/settings";

/**
 * AI meetings. Participants speak in turn (one background job per turn), each
 * seeing the full transcript, including anything the CEO says along the way.
 * When the rounds are done the chair writes the minutes and action items.
 *
 * In a meeting, employees only get READ-ONLY tools: they can look at real data
 * but cannot publish, change prices, create tasks or request approvals. Action
 * items become tasks only when the CEO clicks "Create task".
 */

export type Meeting = Tables<"ai_meetings">;

/** Tools in a meeting: read-only data tools, plus keeping notes. */
export const MEETING_TOOLS = [
  "remember",
  "list_tasks", "get_task", "get_business_metrics", "get_financial_report", "get_sales_ranking", "get_abandoned_carts",
  "list_products", "get_product", "get_factory_project", "list_support_tickets", "get_support_ticket",
  "list_marketing_campaigns", "get_system_health", "get_recent_activity", "list_pending_approvals",
] as const;

const EMPLOYEE_SLUGS = ["alex", "nova", "atlas", "emma", "leo", "oliver", "mia", "aria", "ethan"] as const;

export const actionItemSchema = z.object({
  employee: z.enum(EMPLOYEE_SLUGS).describe("Slug of the AI employee who should own this."),
  title: z.string().describe("Short task title, 3–120 characters."),
  description: z.string().describe("Self-contained instructions with the context from the meeting."),
  priority: z.enum(["low", "normal", "high", "urgent"]),
});
export type ActionItem = z.infer<typeof actionItemSchema> & { task_id?: string; task_number?: string };

const minutesSchema = z.object({
  summary: z.string().describe("Minutes of the meeting in markdown: what was discussed and where people agreed or disagreed."),
  decisions: z.array(z.string()).describe("Points the attendees agreed on. These are proposals for the CEO, not executed actions."),
  open_questions: z.array(z.string()).describe("Questions that need the CEO's answer or more data."),
  action_items: z.array(actionItemSchema).describe("Concrete next steps, at most 8. Leave empty if nothing actionable came up."),
});

const now = () => new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
const db = () => createServiceClient();

/** The employee as they appear in a meeting: same role and model, read-only tools (and notes). */
function meetingSelf(employee: AiEmployee): AiEmployee {
  return { ...employee, allowed_tools: employee.allowed_tools.filter((t) => (MEETING_TOOLS as readonly string[]).includes(t)) };
}

async function loadMeeting(meetingId: string) {
  const { data } = await db().from("ai_meetings").select("*").eq("id", meetingId).single();
  if (!data) throw new Error(`Meeting ${meetingId} not found`);
  return data;
}

/** The transcript as plain text, newest parts kept when it gets long. */
async function transcript(meeting: Meeting, names: Map<string, string>, maxChars = 60_000) {
  const { data } = await db().from("ai_meeting_messages").select("speaker_type, employee_id, content, round").eq("meeting_id", meeting.id).order("created_at");
  const lines = (data ?? []).map((m) => {
    const who = m.speaker_type === "ceo" ? "CEO (owner)" : m.speaker_type === "system" ? "Note" : names.get(m.employee_id ?? "") ?? "Employee";
    return `**${who}:** ${m.content}`;
  });
  let text = lines.join("\n\n");
  if (text.length > maxChars) text = `[…earlier discussion trimmed…]\n\n${text.slice(text.length - maxChars)}`;
  return text || "(Nobody has spoken yet.)";
}

async function attendees(meeting: Meeting) {
  const all = await listEmployees();
  const byId = new Map(all.map((e) => [e.id, e]));
  const people = meeting.participant_ids.map((id) => byId.get(id)).filter((e): e is AiEmployee => !!e);
  const names = new Map(all.map((e) => [e.id, `${e.name} (${e.designation})`]));
  return { people, names, chair: byId.get(meeting.chair_id) ?? null };
}

/** Move to the next speaker (or to the minutes). Only advances if nobody else did. */
async function advance(meeting: Meeting, seq: number) {
  let next = meeting.next_speaker + 1;
  let round = meeting.current_round;
  if (next >= meeting.participant_ids.length) {
    next = 0;
    round += 1;
  }
  const done = round > meeting.rounds;
  const { data: updated } = await db()
    .from("ai_meetings")
    .update(done ? { status: "summarizing", turn_seq: seq + 1 } : { next_speaker: next, current_round: round, turn_seq: seq + 1 })
    .eq("id", meeting.id)
    .eq("status", "in_progress")
    .eq("turn_seq", seq)
    .select("id")
    .maybeSingle();
  if (!updated) return { stopped: true };
  if (done) await enqueueJob("ai.meeting.summarize", { meetingId: meeting.id }, { dedupeKey: `meeting-sum:${meeting.id}:${seq + 1}`, priority: 30 });
  else await enqueueJob("ai.meeting.turn", { meetingId: meeting.id, seq: seq + 1 }, { dedupeKey: `meeting:${meeting.id}:${seq + 1}`, priority: 30 });
  return { stopped: false, done };
}

/** One participant speaks. */
export async function meetingTurn(meetingId: string, seq: number) {
  const meeting = await loadMeeting(meetingId);
  if (meeting.status !== "in_progress") return { skipped: meeting.status };
  if (meeting.turn_seq !== seq) return { skipped: "stale turn" };

  const { people, names, chair } = await attendees(meeting);
  const speakerId = meeting.participant_ids[meeting.next_speaker];
  const employee = await getEmployeeById(speakerId);
  if (!employee || employee.status !== "active") {
    await db().from("ai_meeting_messages").insert({ meeting_id: meetingId, speaker_type: "system", round: meeting.current_round, content: `${employee?.name ?? "An attendee"} is paused and was skipped.` });
    return advance(meeting, seq);
  }

  const isChair = employee.id === meeting.chair_id;
  const { count: spoken } = await db().from("ai_meeting_messages").select("id", { count: "exact", head: true }).eq("meeting_id", meetingId).eq("speaker_type", "employee");
  const lastRound = meeting.current_round === meeting.rounds;
  const self = meetingSelf(employee);
  const prompt = `Current time: ${now()}
You are in meeting ${meeting.meeting_number}: "${meeting.title}", chaired by ${chair ? names.get(chair.id) : "the COO"}.
Attendees: ${people.map((p) => names.get(p.id)).join("; ")}. The CEO (owner) may also speak at any time; the CEO has the final say.
Agenda:
${meeting.agenda || "(No written agenda: use the title.)"}

This is round ${meeting.current_round} of ${meeting.rounds}.

Transcript so far:
---
${await transcript(meeting, names)}
---

It is your turn to speak, as ${employee.name} (${employee.designation}).
- Speak from your role. Respond to what others said, above all to anything the CEO said or asked you. Agree, disagree or add facts.
- Keep it short: about 180 words at most, conversational markdown, no headings.
- You may use your read-only tools to check real data first. Never invent numbers or results; say when data is missing.
- In a meeting you cannot change anything (no publishing, prices, campaigns, tasks or approvals). Propose actions instead; the chair will list action items for the CEO. You may save a note with remember if the CEO tells you something to keep in mind.
- Do not repeat what was already said.${isChair && !spoken ? "\n- You are the chair and speak first: open the meeting, frame the agenda and say what you want from each attendee." : ""}${lastRound ? "\n- This is the last round: move toward concrete proposals and who should own them." : ""}
Reply with only what you say in the meeting.`;

  const result = await runAgent({ employee: self, history: [{ role: "user", content: prompt }], ctx: { employee: self, taskId: null, conversationId: null, userId: meeting.created_by }, purpose: "meeting" });
  const { error } = await db().from("ai_meeting_messages").insert({
    meeting_id: meetingId,
    speaker_type: "employee",
    employee_id: employee.id,
    round: meeting.current_round,
    content: result.text || "(Said nothing.)",
    tool_events: result.toolEvents.map((t) => ({ name: t.name, ok: t.ok })) as unknown as NonNullable<Json>,
  });
  if (error) throw new Error(error.message);
  await db().rpc("increment_meeting_cost", { p_meeting_id: meetingId, p_amount: result.costUsd });
  await logActivity({ employeeId: employee.id, action: "meeting.spoke", details: { meeting: meeting.meeting_number, round: meeting.current_round, cost_usd: result.costUsd } });
  return advance(meeting, seq);
}

/** The chair writes the minutes and proposes action items. */
export async function meetingSummarize(meetingId: string) {
  const meeting = await loadMeeting(meetingId);
  if (meeting.status !== "summarizing") return { skipped: meeting.status };
  const { people, names, chair } = await attendees(meeting);
  if (!chair) throw new Error("The meeting chair no longer exists.");
  const { count } = await db().from("ai_meeting_messages").select("id", { count: "exact", head: true }).eq("meeting_id", meetingId).eq("speaker_type", "employee");

  if (!count) {
    await db().from("ai_meetings").update({ status: "concluded", summary: "The meeting ended before anyone spoke, so there are no minutes.", concluded_at: new Date().toISOString() }).eq("id", meetingId);
    return { status: "concluded", empty: true };
  }

  const { data, costUsd } = await structuredCall({
    employee: chair,
    schema: minutesSchema,
    purpose: "meeting.minutes",
    prompt: `You chaired meeting ${meeting.meeting_number}: "${meeting.title}".
Attendees: ${people.map((p) => `${names.get(p.id)} [slug: ${p.slug}]`).join("; ")}.
Agenda:
${meeting.agenda || "(none)"}

Full transcript:
---
${await transcript(meeting, names, 120_000)}
---

Write the minutes for the CEO. Report only what was actually said; do not invent agreements, numbers or results. Nothing discussed has been executed. Action items must be concrete, owned by the most suitable employee (any of: alex, nova, atlas, emma, leo, oliver, mia, aria, ethan) and self-contained, because each may become a task for that employee.`,
  });

  const items: ActionItem[] = data.action_items.slice(0, 8).map((a) => ({ ...a, title: a.title.slice(0, 200) }));
  const summary = data.open_questions.length ? `${data.summary}\n\n**Open questions for the CEO**\n${data.open_questions.map((q) => `- ${q}`).join("\n")}` : data.summary;
  await db()
    .from("ai_meetings")
    .update({ status: "concluded", summary, decisions: data.decisions as unknown as NonNullable<Json>, action_items: items as unknown as NonNullable<Json>, concluded_at: new Date().toISOString() })
    .eq("id", meetingId)
    .eq("status", "summarizing");
  await db().rpc("increment_meeting_cost", { p_meeting_id: meetingId, p_amount: costUsd });
  // The team remembers what was discussed (as proposals, not approved decisions).
  const recap = `${meeting.kind === "standup" ? "Stand-up" : "Meeting"} ${meeting.meeting_number} on ${new Date().toISOString().slice(0, 10)} "${meeting.title}": ${data.decisions.length ? `proposed: ${data.decisions.join("; ")}` : "no agreements"}${items.length ? `; action items suggested for ${[...new Set(items.map((i) => i.employee))].join(", ")}` : ""}. Not approved by the CEO unless a later note says so.`;
  await saveMemory({ employeeId: null, content: recap.slice(0, 1000), source: "meeting", byEmployeeId: chair.id }).catch((e) => console.error("meeting memory", e));
  await logActivity({ employeeId: chair.id, action: "meeting.concluded", details: { meeting: meeting.meeting_number, action_items: items.length } });
  await notify({ type: "meeting", title: `${meeting.kind === "standup" ? "Stand-up notes" : "Minutes"} ready: ${meeting.title}`, body: `${meeting.meeting_number} · ${items.length} action item(s)`, link: `/admin/meetings/${meetingId}` });
  return { status: "concluded", actionItems: items.length };
}

/** When a turn or the minutes finally fail, say so in the meeting. */
export async function meetingFailed(meetingId: string, message: string) {
  await db().from("ai_meetings").update({ status: "failed", error: message.slice(0, 2000) }).eq("id", meetingId).in("status", ["in_progress", "summarizing"]);
  await db().from("ai_meeting_messages").insert({ meeting_id: meetingId, speaker_type: "system", content: `⚠️ The meeting stopped: ${message}`.slice(0, 4000) });
}

/**
 * CEO controls. Each bumps turn_seq so any job already queued for the old
 * state becomes stale and does nothing.
 */
export async function controlMeeting(meetingId: string, op: "end" | "cancel" | "resume" | "continue") {
  const m = await loadMeeting(meetingId);
  const seq = m.turn_seq + 1;
  const update = (values: Partial<Meeting>, from: Meeting["status"][]) =>
    db().from("ai_meetings").update({ ...values, turn_seq: seq }).eq("id", meetingId).in("status", from).eq("turn_seq", m.turn_seq).select("id").maybeSingle();
  const queueTurn = () => enqueueJob("ai.meeting.turn", { meetingId, seq }, { dedupeKey: `meeting:${meetingId}:${seq}`, priority: 30 });
  const queueMinutes = () => enqueueJob("ai.meeting.summarize", { meetingId }, { dedupeKey: `meeting-sum:${meetingId}:${seq}`, priority: 30 });

  switch (op) {
    case "end": {
      if (m.status !== "in_progress") throw new Error("Only a running meeting can be ended.");
      const { data } = await update({ status: "summarizing" }, ["in_progress"]);
      if (!data) throw new Error("The meeting changed just now. Refresh and try again.");
      await queueMinutes();
      return "Ending the meeting. The chair is writing the minutes.";
    }
    case "cancel": {
      if (!["in_progress", "summarizing", "failed"].includes(m.status)) throw new Error(`The meeting is already ${m.status}.`);
      const { data } = await update({ status: "cancelled", concluded_at: new Date().toISOString() }, ["in_progress", "summarizing", "failed"]);
      if (!data) throw new Error("The meeting changed just now. Refresh and try again.");
      await db().from("ai_meeting_messages").insert({ meeting_id: meetingId, speaker_type: "system", content: "The CEO cancelled the meeting." });
      return "Meeting cancelled.";
    }
    case "resume": {
      if (m.status !== "failed") throw new Error("Only a stopped meeting can be resumed.");
      const minutesLeft = m.current_round > m.rounds;
      const { data } = await update({ status: minutesLeft ? "summarizing" : "in_progress", error: null }, ["failed"]);
      if (!data) throw new Error("The meeting changed just now. Refresh and try again.");
      await (minutesLeft ? queueMinutes() : queueTurn());
      return "Meeting resumed.";
    }
    case "continue": {
      if (!["concluded", "cancelled"].includes(m.status)) throw new Error("Only a finished meeting can continue.");
      if (m.current_round > 6) throw new Error("This meeting has reached the 6-round limit. Start a new meeting instead.");
      const round = Math.min(m.current_round, m.rounds + 1);
      const { data } = await update({ status: "in_progress", rounds: round, current_round: round, next_speaker: 0, concluded_at: null, error: null }, ["concluded", "cancelled"]);
      if (!data) throw new Error("The meeting changed just now. Refresh and try again.");
      await db().from("ai_meeting_messages").insert({ meeting_id: meetingId, speaker_type: "system", content: `The CEO reopened the meeting for round ${round}.` });
      await queueTurn();
      return "One more round started.";
    }
  }
}

/**
 * The daily stand-up: every morning the team checks its own area with real
 * data and reports what it sees, what it will do and what it needs from the
 * CEO. Called by the daily cron; does nothing when switched off.
 */
export async function startDailyStandup() {
  const team = await getSetting("team.settings");
  if (!team.daily_standup_enabled) return { skipped: "stand-up disabled in Settings" };
  const day = new Date().toISOString().slice(0, 10);
  const { data: existing } = await db().from("ai_meetings").select("id").eq("kind", "standup").gte("created_at", `${day}T00:00:00Z`).limit(1).maybeSingle();
  if (existing) return { skipped: "already held today", meetingId: existing.id };

  const all = await listEmployees();
  const order = new Map(all.map((e, i) => [e.slug, i]));
  const attendees = all.filter((e) => e.status === "active" && (team.standup_attendees as string[]).includes(e.slug));
  const chair = attendees.find((e) => e.slug === "alex") ?? attendees[0];
  if (!chair || attendees.length < 2) return { skipped: "fewer than two active attendees" };
  const ids = [chair.id, ...attendees.filter((e) => e.id !== chair.id).sort((a, b) => order.get(a.slug)! - order.get(b.slug)!).map((e) => e.id)];
  const label = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Indian/Maldives" });

  const { data: m, error } = await db()
    .from("ai_meetings")
    .insert({
      kind: "standup",
      title: `Daily stand-up · ${label}`,
      agenda: "Quick round, about a minute each:\n1. What you see in your area since yesterday (check real data with your tools first; say so if nothing changed)\n2. What you'll focus on today\n3. Anything you need from the CEO (decisions, approvals, information)",
      chair_id: chair.id,
      participant_ids: ids,
      rounds: 1,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await enqueueJob("ai.meeting.turn", { meetingId: m.id, seq: 0 }, { dedupeKey: `meeting:${m.id}:0`, priority: 30 });
  return { meetingId: m.id, attendees: ids.length };
}
