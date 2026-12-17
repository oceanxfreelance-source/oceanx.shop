import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { integrationStatus } from "@/lib/env";
import { cn, formatDateTime } from "@/lib/utils";
import type { ActionItem } from "@/lib/ai/meetings";
import { PageHeader, Section, Empty, Notice } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { Markdown } from "@/components/ui/markdown";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { MeetingPump } from "@/components/admin/meeting-pump";
import { controlMeetingAction, createTaskFromItemAction, sayInMeetingAction } from "../actions";

export const metadata: Metadata = { title: "Meeting" };
// The page keeps the meeting moving by running turns (each a model call).
export const maxDuration = 300;

const PRIORITY: Record<string, string> = { urgent: "bg-red-100 text-red-700", high: "bg-amber-100 text-amber-800", normal: "bg-stone-100 text-stone-600", low: "bg-stone-100 text-stone-500" };

export default async function MeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = createServiceClient();
  const { data: m } = await supabase.from("ai_meetings").select("*").eq("id", id).maybeSingle();
  if (!m) notFound();
  const [{ data: employees }, { data: msgs }] = await Promise.all([
    supabase.from("ai_employees").select("id, slug, name, designation, avatar_color").order("sort_order"),
    supabase.from("ai_meeting_messages").select("id, speaker_type, employee_id, round, content, tool_events, created_at").eq("meeting_id", id).order("created_at"),
  ]);
  const byId = new Map((employees ?? []).map((e) => [e.id, e]));
  const bySlug = new Map((employees ?? []).map((e) => [e.slug, e]));
  const people = m.participant_ids.map((pid) => byId.get(pid)).filter((e) => !!e);
  const running = m.status === "in_progress" || m.status === "summarizing";
  const finished = m.status === "concluded" || m.status === "cancelled" || m.status === "failed";
  const nextSpeaker = m.status === "in_progress" ? byId.get(m.participant_ids[m.next_speaker]) : null;
  const items = (m.action_items ?? []) as unknown as ActionItem[];
  const decisions = (m.decisions ?? []) as unknown as string[];
  const ai = integrationStatus().anthropic;
  // A turn that failed and is waiting to retry: say so instead of "speaking…".
  const { data: retrying } = running
    ? await supabase.from("jobs").select("attempts, max_attempts, last_error, run_at").in("type", ["ai.meeting.turn", "ai.meeting.summarize"]).eq("status", "queued").gt("attempts", 0).contains("payload", { meetingId: m.id }).order("created_at", { ascending: false }).limit(1).maybeSingle()
    : { data: null };

  const control = (op: string, label: string, opts: { confirm?: string; ghost?: boolean } = {}) => (
    <ActionForm action={controlMeetingAction} confirm={opts.confirm} className="inline-block">
      <input type="hidden" name="meetingId" value={m.id} />
      <input type="hidden" name="op" value={op} />
      <SubmitButton className={opts.ghost ? "btn-ghost btn-sm" : "btn btn-sm"} pendingText="…">{label}</SubmitButton>
    </ActionForm>
  );

  return (
    <div className="space-y-6">
      {running && <MeetingPump key={m.status} meetingId={m.id} />}
      <PageHeader
        back={{ href: "/admin/meetings", label: "Meetings" }}
        title={m.title}
        subtitle={`${m.meeting_number} · chaired by ${byId.get(m.chair_id)?.name ?? "—"} · ${formatDateTime(m.created_at)}`}
        actions={<StatusBadge status={m.status} />}
      />
      {retrying && <Notice tone="warn">The last turn failed ({retrying.last_error?.slice(0, 200) ?? "unknown error"}). Retrying automatically at {formatDateTime(retrying.run_at)} (attempt {retrying.attempts + 1} of {retrying.max_attempts}).</Notice>}
      {m.status === "failed" && <Notice tone="error">The meeting stopped: {(m.error ?? "unknown error").replace(/\.$/, "")}. Fix the cause (for example the AI key or budget), then resume it.</Notice>}

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {m.status === "concluded" && m.summary && (
            <Section title="Minutes">
              <Markdown text={m.summary} />
              {decisions.length > 0 && (
                <>
                  <h3 className="mt-4 text-[13px] font-bold">Agreed (proposals for you, nothing has been executed)</h3>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[14px]">{decisions.map((d, i) => <li key={i}>{d}</li>)}</ul>
                </>
              )}
            </Section>
          )}

          {items.length > 0 && (
            <Section title="Action items">
              <ul className="divide-y divide-line">
                {items.map((it, i) => {
                  const owner = bySlug.get(it.employee);
                  return (
                    <li key={i} className="flex flex-wrap items-start gap-3 py-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full text-[12px] font-bold text-white" style={{ background: owner?.avatar_color ?? "#57534e" }}>{owner?.name[0] ?? "?"}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[14.5px] font-semibold">{it.title} <span className={cn("chip ml-1", PRIORITY[it.priority])}>{it.priority}</span></p>
                        <p className="text-[12.5px] text-stone-500">{owner ? `${owner.name} · ${owner.designation}` : it.employee}</p>
                        <p className="mt-1 text-[13.5px] whitespace-pre-line text-stone-700">{it.description}</p>
                      </div>
                      {it.task_id ? (
                        <Link href={`/admin/tasks/${it.task_id}`} className="btn-ghost btn-sm">Task {it.task_number} →</Link>
                      ) : (
                        <ActionForm action={createTaskFromItemAction}>
                          <input type="hidden" name="meetingId" value={m.id} />
                          <input type="hidden" name="index" value={i} />
                          <SubmitButton className="btn btn-sm" disabled={!ai} pendingText="Creating…">Create task</SubmitButton>
                        </ActionForm>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-[12px] text-stone-500">A task runs with the employee&apos;s normal tools. Anything that publishes, changes prices or sends campaigns still comes to Approvals first.</p>
            </Section>
          )}

          <Section title="Discussion">
            <div className="space-y-3">
              {msgs?.length ? msgs.map((msg) => {
                if (msg.speaker_type === "system") return <p key={msg.id} className="text-center text-[12.5px] text-stone-500">{msg.content}</p>;
                const e = msg.employee_id ? byId.get(msg.employee_id) : null;
                const ceo = msg.speaker_type === "ceo";
                const tools = (msg.tool_events ?? []) as { name: string; ok?: boolean }[];
                return (
                  <div key={msg.id} className={cn("flex gap-3", ceo && "flex-row-reverse")}>
                    <span className="grid size-9 shrink-0 place-items-center rounded-full text-[13px] font-bold text-white" style={{ background: ceo ? "#0c0a09" : e?.avatar_color ?? "#57534e" }}>{ceo ? "You" : e?.name[0] ?? "?"}</span>
                    <div className={cn("max-w-[85%] rounded-2xl p-4", ceo ? "bg-ink text-white" : "border border-line bg-white")}>
                      <div className={cn("mb-1 text-[11.5px]", ceo ? "text-stone-400" : "text-stone-500")}>
                        {ceo ? "You (CEO)" : `${e?.name ?? "Employee"} · ${e?.designation ?? ""}`}{msg.round ? ` · round ${msg.round}` : ""} · {formatDateTime(msg.created_at)}
                      </div>
                      {ceo ? <p className="text-[14.5px] whitespace-pre-line">{msg.content}</p> : <Markdown text={msg.content} />}
                      {tools.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{tools.map((t, i) => <span key={i} title="Checked with a read-only tool" className={cn("chip", t.ok === false ? "bg-red-100 text-red-700" : "bg-stone-100 text-stone-600")}>{t.name}</span>)}</div>}
                    </div>
                  </div>
                );
              }) : <Empty>The meeting is starting…</Empty>}
              {nextSpeaker && <p className="text-center text-[13px] text-stone-500">{nextSpeaker.name} is speaking… (round {m.current_round} of {m.rounds})</p>}
              {m.status === "summarizing" && <p className="text-center text-[13px] text-stone-500">{byId.get(m.chair_id)?.name} is writing the minutes…</p>}
            </div>
          </Section>

          {m.status !== "cancelled" && (
            <Section title={finished ? "Say something and continue" : "Speak in the meeting"}>
              <ActionForm action={sayInMeetingAction} reset>
                <input type="hidden" name="meetingId" value={m.id} />
                <textarea name="text" required rows={3} maxLength={4000} className="input" placeholder={finished ? "Ask a follow-up question or give direction…" : "Ask a question or give direction. The next speakers will respond…"} aria-label="Your message" />
                {finished && (
                  <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="reopen" value="1" defaultChecked /> Continue the meeting{m.status === "failed" ? " (resume)" : " for one more round"} so they can respond</label>
                )}
                <SubmitButton className="btn btn-sm" disabled={!ai} pendingText="Sending…">Send</SubmitButton>
              </ActionForm>
            </Section>
          )}
        </div>

        <aside className="space-y-4">
          <Section title="Attendees">
            <ul className="space-y-2">
              {people.map((e) => (
                <li key={e.id} className="flex items-center gap-2.5 text-[13.5px]">
                  <span className={cn("grid size-8 place-items-center rounded-full text-[12px] font-bold text-white", nextSpeaker?.id === e.id && "ring-2 ring-accent ring-offset-2")} style={{ background: e.avatar_color }}>{e.name[0]}</span>
                  <Link href={`/admin/ai/${e.slug}`} className="flex-1 hover:text-accent-strong"><b>{e.name}</b> <span className="text-stone-500">· {e.designation}</span></Link>
                  {e.id === m.chair_id && <span className="chip bg-stone-100 text-stone-600">Chair</span>}
                </li>
              ))}
              <li className="flex items-center gap-2.5 text-[13.5px]"><span className="grid size-8 place-items-center rounded-full bg-ink text-[11px] font-bold text-white">You</span><b>You</b><span className="text-stone-500">· CEO, final say</span></li>
            </ul>
          </Section>
          {m.agenda && <Section title="Agenda"><p className="text-[13.5px] whitespace-pre-line text-stone-700">{m.agenda}</p></Section>}
          <Section title="Controls">
            <div className="flex flex-wrap gap-2">
              {m.status === "in_progress" && control("end", "End & write minutes")}
              {m.status === "failed" && control("resume", "Resume meeting")}
              {(m.status === "concluded" || m.status === "cancelled") && m.current_round <= 6 && control("continue", "One more round", { ghost: true })}
              {(running || m.status === "failed") && control("cancel", "Cancel meeting", { ghost: true, confirm: "Cancel this meeting? Nothing more will be said and no minutes will be written." })}
            </div>
            <dl className="mt-3 space-y-1 text-[12.5px] text-stone-500">
              <div className="flex justify-between"><dt>Round</dt><dd>{Math.min(m.current_round, m.rounds)} of {m.rounds}</dd></div>
              <div className="flex justify-between"><dt>AI cost so far</dt><dd>US${Number(m.cost_usd).toFixed(4)}</dd></div>
            </dl>
            <p className="mt-3 text-[12px] text-stone-500">Keep this page open and the meeting runs live. If you close it, it carries on the next time the background worker runs (once a day on Vercel’s free plan).</p>
          </Section>
        </aside>
      </div>
    </div>
  );
}
