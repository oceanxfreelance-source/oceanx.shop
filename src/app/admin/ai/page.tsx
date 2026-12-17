import Link from "next/link";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";
import { integrationStatus } from "@/lib/env";
import { periodRange, getAiCosts } from "@/lib/analytics/metrics";
import { cn, timeAgo } from "@/lib/utils";
import { PageHeader, Notice, Section, Empty } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { addMemoryAction, deleteMemoryAction } from "./actions";

export const metadata: Metadata = { title: "AI Headquarters" };

export default async function AiHq() {
  const { user, profile } = await requireAdmin();
  const supabase = createServiceClient();
  const month = periodRange("month");
  const today = new Date().toISOString().slice(0, 10);
  const [{ data: emps }, { data: open }, { data: done }, costs, { data: meetings }, { data: inbox }, { data: notes }, { data: standup }] = await Promise.all([
    supabase.from("ai_employees").select("*").order("sort_order"),
    supabase.from("ai_tasks").select("employee_id, title").in("status", ["pending", "assigned", "in_progress"]),
    supabase.from("ai_tasks").select("employee_id").eq("status", "completed").gte("completed_at", month.from!.toISOString()),
    getAiCosts(month.from, month.to),
    supabase.from("ai_meetings").select("id, title, participant_ids").in("status", ["in_progress", "summarizing"]),
    supabase.from("ai_conversations").select("id, title, updated_at, ceo_read_at, ai_employees!ai_conversations_employee_id_fkey(slug, name, avatar_color)").eq("user_id", user.id).eq("started_by_employee", true).order("updated_at", { ascending: false }).limit(8),
    supabase.from("ai_memories").select("id, content, source, created_at, ai_employees!ai_memories_created_by_employee_id_fkey(name)").is("employee_id", null).order("created_at", { ascending: false }).limit(30),
    supabase.from("ai_meetings").select("id, status").eq("kind", "standup").gte("created_at", `${today}T00:00:00Z`).limit(1).maybeSingle(),
  ]);
  const owner = profile.role === "owner";
  const unread = (inbox ?? []).filter((c) => !c.ceo_read_at).length;

  return (
    <div className="space-y-6">
      <PageHeader title="AI Headquarters" actions={<Link href="/admin/meetings" className="btn btn-sm">Call a meeting</Link>} subtitle={`Your AI leadership team. Work is real: every task, tool call and cost is recorded. AI spend ${month.label.toLowerCase()}: US$${costs.costUsd.toFixed(2)}.`} />
      {!integrationStatus().anthropic && <Notice tone="warn">The team is offline until an AI key is configured (a free GEMINI_API_KEY works). Nothing here is simulated — without the key, no AI work happens.</Notice>}
      {standup && <Notice tone="info">Today&apos;s stand-up {standup.status === "concluded" ? "is done" : standup.status === "failed" ? "stopped with an error" : "is under way"}. <Link href={`/admin/meetings/${standup.id}`} className="font-semibold underline">Open it</Link></Notice>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {emps?.map((e) => {
          const current = open?.filter((t) => t.employee_id === e.id) ?? [];
          const meeting = meetings?.find((m) => m.participant_ids.includes(e.id));
          const state = e.status === "paused" ? ["paused", "Paused"] : meeting ? ["in_progress", "In a meeting"] : current.length ? ["in_progress", "Working"] : ["active", "Available"];
          return (
            <Link key={e.id} href={`/admin/ai/${e.slug}`} className="card p-5 hover:border-stone-300">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-full text-[17px] font-bold text-white" style={{ background: e.avatar_color }}>{e.name[0]}</span>
                <div className="min-w-0 flex-1"><b className="block">{e.name}</b><small className="text-stone-500">{e.designation}</small></div>
                <StatusBadge status={state[0]} label={state[1]} />
              </div>
              <p className="mt-3 line-clamp-2 text-[13.5px] text-stone-600">{e.job_description}</p>
              <div className="mt-4 flex gap-4 border-t border-line pt-3 text-[12.5px] text-stone-500">
                <span><b className="text-ink">{current.length}</b> active</span>
                <span><b className="text-ink">{done?.filter((t) => t.employee_id === e.id).length ?? 0}</b> done this month</span>
                <span className="ml-auto">US${(costs.byEmployee[e.id] ?? 0).toFixed(2)}</span>
              </div>
              {meeting ? <p className="mt-2 truncate text-[12.5px] text-cyan-800">In meeting: {meeting.title}</p> : current[0] && <p className="mt-2 truncate text-[12.5px] text-cyan-800">Now: {current[0].title}</p>}
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={`Messages from your team${unread ? ` · ${unread} new` : ""}`}>
          {inbox?.length ? (
            <ul className="divide-y divide-line">
              {inbox.map((c) => {
                const e = c.ai_employees as { slug: string; name: string; avatar_color: string } | null;
                return (
                  <li key={c.id}>
                    <Link href={`/admin/ai/${e?.slug}?c=${c.id}`} className="flex items-center gap-3 py-2.5 hover:text-accent-strong">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full text-[12px] font-bold text-white" style={{ background: e?.avatar_color ?? "#57534e" }}>{e?.name[0]}</span>
                      <span className="min-w-0 flex-1"><b className="text-[13.5px]">{e?.name}</b><span className="block truncate text-[13px] text-stone-600">{c.title}</span></span>
                      <small className="text-stone-400">{timeAgo(c.updated_at)}</small>
                      {!c.ceo_read_at && <span className="size-2 rounded-full bg-accent" title="New" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : <Empty>When someone needs a decision or finds something important, they message you here, like a colleague would. Reply in the conversation.</Empty>}
        </Section>

        <Section title="Team memory">
          <p className="mb-3 text-[13px] text-stone-600">What the whole team remembers. Add standing direction (for example &ldquo;Always include Dhivehi in customer-facing posts&rdquo;) and everyone will follow it. Employees also save meeting recaps and things you tell them.</p>
          {owner && (
            <ActionForm action={addMemoryAction} reset className="mb-4">
              <textarea name="content" required minLength={3} maxLength={1000} rows={2} className="input" placeholder="Tell the team something to remember…" aria-label="Note for the team" />
              <SubmitButton className="btn btn-sm" pendingText="Saving…">Remember this</SubmitButton>
            </ActionForm>
          )}
          {notes?.length ? (
            <ul className="max-h-[420px] space-y-2 overflow-y-auto">
              {notes.map((n) => (
                <li key={n.id} className={cn("flex items-start gap-2 rounded-lg border border-line p-2.5 text-[13.5px]", n.source === "ceo" && "border-cyan-200 bg-cyan-50/50")}>
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-line">{n.content}</p>
                    <small className="text-stone-500">{n.source === "ceo" ? "From you" : `Noted by ${(n.ai_employees as { name: string } | null)?.name ?? "the team"}`} · {timeAgo(n.created_at)}</small>
                  </div>
                  {owner && (
                    <ActionForm action={deleteMemoryAction}>
                      <input type="hidden" name="id" value={n.id} />
                      <SubmitButton className="text-[12px] text-stone-400 hover:text-red-600" pendingText="…">Forget</SubmitButton>
                    </ActionForm>
                  )}
                </li>
              ))}
            </ul>
          ) : <Empty>Nothing remembered yet.</Empty>}
        </Section>
      </div>
    </div>
  );
}
