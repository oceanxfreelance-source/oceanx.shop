import Link from "next/link";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { integrationStatus } from "@/lib/env";
import { cn, timeAgo } from "@/lib/utils";
import { PageHeader, Section, Empty, Notice } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { createMeetingAction } from "./actions";

export const metadata: Metadata = { title: "Meetings" };

/** Quick-start meetings: they only pre-fill the form. */
const PRESETS: Record<string, { label: string; title: string; agenda: string; chair: string; people: string[]; rounds: number }> = {
  weekly: {
    label: "Weekly business review",
    title: "Weekly business review",
    agenda: "1. Sales and orders this week (real numbers only)\n2. Payments waiting for verification and support issues\n3. What to focus on next week",
    chair: "alex", people: ["oliver", "mia", "emma", "leo"], rounds: 2,
  },
  products: {
    label: "New product brainstorm",
    title: "Which products should we make next?",
    agenda: "Look at the current catalogue, best sellers and abandoned carts. Each person proposes product ideas for Maldivian customers; agree on the best 3 to send to the Ideas inbox.",
    chair: "nova", people: ["leo", "mia", "aria", "ethan"], rounds: 2,
  },
  campaign: {
    label: "Plan a marketing campaign",
    title: "Plan our next marketing campaign",
    agenda: "Pick the products to promote, the audience, the channels (Instagram, Facebook, Viber, email), the message in English and Dhivehi, and the timing.",
    chair: "leo", people: ["mia", "aria", "oliver"], rounds: 2,
  },
};

export default async function MeetingsPage({ searchParams }: { searchParams: Promise<{ preset?: string }> }) {
  const preset = PRESETS[(await searchParams).preset ?? ""];
  const supabase = createServiceClient();
  const [{ data: employees }, { data: meetings }] = await Promise.all([
    supabase.from("ai_employees").select("id, slug, name, designation, avatar_color, status").order("sort_order"),
    supabase.from("ai_meetings").select("id, meeting_number, title, status, participant_ids, created_at, action_items").order("created_at", { ascending: false }).limit(50),
  ]);
  const byId = new Map((employees ?? []).map((e) => [e.id, e]));
  const ai = integrationStatus().anthropic;
  const chairSlug = preset?.chair ?? "alex";
  const invited = new Set(preset?.people ?? []);

  return (
    <div>
      <PageHeader title="Meetings" subtitle="Call a meeting with your AI employees. They discuss the topic in turns, respond to each other and to you, and the chair writes the minutes with action items you can turn into tasks." />
      {!ai && <div className="mb-4"><Notice tone="warn">AI is not configured (ANTHROPIC_API_KEY), so meetings can&apos;t start yet. Add the key in Vercel → Settings → Environment Variables and redeploy.</Notice></div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Section title="All meetings">
          {meetings?.length ? (
            <ul className="divide-y divide-line">
              {meetings.map((m) => {
                const items = Array.isArray(m.action_items) ? m.action_items.length : 0;
                return (
                  <li key={m.id}>
                    <Link href={`/admin/meetings/${m.id}`} className="flex items-center gap-3 py-3 hover:text-accent-strong">
                      <span className="w-16 text-[12px] text-stone-400">{m.meeting_number}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14.5px] font-semibold">{m.title}</span>
                        <span className="mt-1 flex -space-x-1.5">
                          {m.participant_ids.map((id) => {
                            const e = byId.get(id);
                            return e ? <span key={id} title={`${e.name} · ${e.designation}`} className="grid size-6 place-items-center rounded-full border-2 border-white text-[10.5px] font-bold text-white" style={{ background: e.avatar_color }}>{e.name[0]}</span> : null;
                          })}
                        </span>
                      </span>
                      <small className="hidden text-stone-400 sm:block">{items ? `${items} action item${items > 1 ? "s" : ""} · ` : ""}{timeAgo(m.created_at)}</small>
                      <StatusBadge status={m.status} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : <Empty>No meetings yet. Call your first one on the right, for example a weekly business review with Alex, Oliver, Mia, Emma and Leo.</Empty>}
        </Section>

        <aside className="space-y-4">
          <Section title="Call a meeting">
            <div className="mb-3 flex flex-wrap gap-1.5 text-[12.5px]">
              {Object.entries(PRESETS).map(([key, p]) => (
                <Link key={key} href={`/admin/meetings?preset=${key}`} className={cn("rounded-full border border-line px-2.5 py-1 hover:bg-stone-100", preset === p && "bg-stone-100 font-semibold")}>{p.label}</Link>
              ))}
            </div>
            <ActionForm action={createMeetingAction} key={preset?.title ?? "blank"}>
              <label className="block text-[13px] font-semibold">Topic
                <input name="title" required minLength={3} maxLength={160} defaultValue={preset?.title} className="input mt-1" placeholder="e.g. How do we get more guesthouse customers?" />
              </label>
              <label className="block text-[13px] font-semibold">Agenda <span className="font-normal text-stone-500">(optional)</span>
                <textarea name="agenda" rows={4} maxLength={4000} defaultValue={preset?.agenda} className="input mt-1" placeholder="What should they discuss and decide?" />
              </label>
              <label className="block text-[13px] font-semibold">Chair
                <select name="chair" className="input mt-1" defaultValue={byId.size ? (employees ?? []).find((e) => e.slug === chairSlug)?.id : undefined}>
                  {(employees ?? []).map((e) => <option key={e.id} value={e.id} disabled={e.status !== "active"}>{e.name} · {e.designation}{e.status !== "active" ? " (paused)" : ""}</option>)}
                </select>
              </label>
              <fieldset>
                <legend className="text-[13px] font-semibold">Invite</legend>
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  {(employees ?? []).map((e) => (
                    <label key={e.id} className={cn("flex items-center gap-2 rounded-lg border border-line px-2 py-1.5 text-[13px]", e.status !== "active" && "opacity-50")}>
                      <input type="checkbox" name="participants" value={e.id} defaultChecked={invited.has(e.slug)} disabled={e.status !== "active"} />
                      <span className="grid size-5 place-items-center rounded-full text-[10px] font-bold text-white" style={{ background: e.avatar_color }}>{e.name[0]}</span>
                      <span className="truncate">{e.name}</span>
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-[12px] text-stone-500">The chair always attends and speaks first.</p>
              </fieldset>
              <label className="block text-[13px] font-semibold">Rounds
                <select name="rounds" className="input mt-1" defaultValue={String(preset?.rounds ?? 2)}>
                  <option value="1">1 round (everyone speaks once)</option>
                  <option value="2">2 rounds (they respond to each other)</option>
                  <option value="3">3 rounds (deeper discussion)</option>
                </select>
              </label>
              <SubmitButton disabled={!ai} pendingText="Starting…">Start meeting</SubmitButton>
              <p className="text-[12px] text-stone-500">During a meeting employees can read business data but can&apos;t change anything. Each turn is a real AI call and is counted in AI usage.</p>
            </ActionForm>
          </Section>
        </aside>
      </div>
    </div>
  );
}
