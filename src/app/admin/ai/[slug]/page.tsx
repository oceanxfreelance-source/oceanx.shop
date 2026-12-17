import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import { integrationStatus } from "@/lib/env";
import { defaultRolePrompt } from "@/lib/ai/employees";
import { cn, formatDateTime, timeAgo } from "@/lib/utils";
import { PageHeader, Section, Empty } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { Markdown } from "@/components/ui/markdown";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { ChatInput } from "@/components/admin/chat";
import { AutoRefresh } from "@/components/ui/auto-refresh";
import { MODELS } from "@/components/admin/labels";
import { addMemoryAction, deleteMemoryAction, updateEmployeeAction } from "../actions";

export const metadata: Metadata = { title: "AI employee" };

type ToolEvent = { name: string; ok?: boolean; isError?: boolean; summary?: string };

export default async function Employee({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ c?: string }> }) {
  const { slug } = await params;
  const { c } = await searchParams;
  const { user, profile } = await requireAdmin();
  const supabase = createServiceClient();
  const { data: e } = await supabase.from("ai_employees").select("*").eq("slug", slug).maybeSingle();
  if (!e) notFound();
  const [{ data: convs }, { data: tasks }, { data: notes }] = await Promise.all([
    supabase.from("ai_conversations").select("id, title, updated_at, started_by_employee, ceo_read_at").eq("employee_id", e.id).eq("user_id", user.id).order("updated_at", { ascending: false }).limit(20),
    supabase.from("ai_tasks").select("id, task_number, title, status, updated_at").eq("employee_id", e.id).order("updated_at", { ascending: false }).limit(10),
    supabase.from("ai_memories").select("id, content, source, created_at").eq("employee_id", e.id).order("created_at", { ascending: false }).limit(40),
  ]);
  const conv = c && convs?.find((x) => x.id === c);
  const { data: msgs } = conv ? await supabase.from("ai_messages").select("id, role, content, tool_events, created_at").eq("conversation_id", conv.id).order("created_at") : { data: null };
  const waiting = msgs?.at(-1)?.role === "user";
  // Opening a message the employee sent marks it read.
  if (conv && conv.started_by_employee && !conv.ceo_read_at) await supabase.from("ai_conversations").update({ ceo_read_at: new Date().toISOString() }).eq("id", conv.id);
  const aiReady = integrationStatus().anthropic;

  return (
    <div className="space-y-6">
      <PageHeader back={{ href: "/admin/ai", label: "AI Headquarters" }} title={`${e.name} · ${e.designation}`} subtitle={e.department} actions={<StatusBadge status={e.status === "active" ? "active" : "paused"} label={e.status === "active" ? "Active" : "Paused"} />} />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Section title="Workspace chat" actions={conv ? <Link href={`/admin/ai/${slug}`} className="text-[13px] text-stone-500 hover:text-ink">New conversation</Link> : null}>
            <div className="mb-4 max-h-[60vh] space-y-3 overflow-y-auto">
              {msgs?.length ? msgs.map((m) => {
                const tools = (m.tool_events ?? []) as ToolEvent[];
                return (
                  <div key={m.id} className={cn("rounded-2xl p-4", m.role === "user" ? "ml-10 bg-ink text-white" : "mr-10 border border-line bg-white")}>
                    <div className={cn("mb-1 text-[11.5px]", m.role === "user" ? "text-stone-400" : "text-stone-500")}>{m.role === "user" ? "You" : e.name} · {formatDateTime(m.created_at)}</div>
                    {m.role === "user" ? <p className="text-[14.5px] whitespace-pre-line">{m.content}</p> : <Markdown text={m.content} />}
                    {tools.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{tools.map((t, i) => <span key={i} className={cn("chip", t.isError || t.ok === false ? "bg-red-100 text-red-700" : "bg-stone-100 text-stone-600")}>{t.name}</span>)}</div>}
                  </div>
                );
              }) : <Empty>Start a conversation with {e.name}. They can use their tools — for example reading sales data, drafting campaigns or creating tasks — and everything they do is recorded.</Empty>}
              {waiting && <p className="text-center text-[13px] text-stone-500">{e.name} is working on a reply…</p>}
            </div>
            <ChatInput employeeId={e.id} conversationId={conv ? conv.id : undefined} name={e.name} disabled={!aiReady || e.status !== "active"} />
            {!aiReady && <p className="mt-2 text-[12.5px] text-amber-700">AI is not configured (add a free GEMINI_API_KEY in Vercel), so chat is disabled.</p>}
          </Section>
          {waiting && <AutoRefresh seconds={4} />}
          <Section title="Recent tasks">
            {tasks?.length ? <ul className="divide-y divide-line text-[14px]">{tasks.map((t) => <li key={t.id}><Link href={`/admin/tasks/${t.id}`} className="flex items-center gap-3 py-2.5 hover:text-accent-strong"><span className="w-12 text-[12px] text-stone-400">#{t.task_number}</span><span className="flex-1 truncate">{t.title}</span><small className="text-stone-400">{timeAgo(t.updated_at)}</small><StatusBadge status={t.status} /></Link></li>)}</ul> : <Empty>No tasks yet.</Empty>}
          </Section>
        </div>
        <aside className="space-y-4">
          {convs && convs.length > 0 && (
            <Section title="Conversations">
              <ul className="space-y-1 text-[13.5px]">{convs.map((x) => <li key={x.id}><Link href={`?c=${x.id}`} className={cn("flex items-center gap-2 truncate rounded-lg px-2 py-1.5 hover:bg-stone-100", x.id === c && "bg-stone-100 font-semibold")}>{x.started_by_employee && <span title={`${e.name} started this`}>✉️</span>}<span className="flex-1 truncate">{x.title ?? "Conversation"}</span>{x.started_by_employee && !x.ceo_read_at && x.id !== c && <span className="size-2 rounded-full bg-accent" />}</Link></li>)}</ul>
            </Section>
          )}
          <Section title="Role">
            <p className="text-[13.5px] text-stone-600">{e.job_description}</p>
            {e.responsibilities?.length ? <ul className="mt-2 list-disc space-y-0.5 pl-5 text-[13px] text-stone-600">{e.responsibilities.map((r) => <li key={r}>{r}</li>)}</ul> : null}
            <p className="mt-3 text-[12px] text-stone-500">Tools: {e.allowed_tools.join(", ")}</p>
          </Section>
          <Section title={`${e.name}'s memory`}>
            {profile.role === "owner" && (
              <ActionForm action={addMemoryAction} reset className="mb-3">
                <input type="hidden" name="employeeId" value={e.id} />
                <textarea name="content" required minLength={3} maxLength={1000} rows={2} className="input text-[13px]" placeholder={`Tell ${e.name} something to remember…`} aria-label={`Note for ${e.name}`} />
                <SubmitButton className="btn btn-sm" pendingText="Saving…">Remember</SubmitButton>
              </ActionForm>
            )}
            {notes?.length ? (
              <ul className="max-h-[320px] space-y-1.5 overflow-y-auto text-[13px]">
                {notes.map((n) => (
                  <li key={n.id} className="flex items-start gap-2 border-b border-line pb-1.5 last:border-0">
                    <div className="min-w-0 flex-1"><p className="whitespace-pre-line">{n.content}</p><small className="text-stone-400">{n.source === "ceo" ? "From you" : `From a ${n.source}`} · {timeAgo(n.created_at)}</small></div>
                    {profile.role === "owner" && (
                      <ActionForm action={deleteMemoryAction}>
                        <input type="hidden" name="id" value={n.id} />
                        <SubmitButton className="text-[12px] text-stone-400 hover:text-red-600" pendingText="…">Forget</SubmitButton>
                      </ActionForm>
                    )}
                  </li>
                ))}
              </ul>
            ) : <p className="text-[13px] text-stone-500">{e.name} hasn&apos;t saved any notes yet. They save your preferences and decisions as you work together.</p>}
          </Section>
          <Section title="Settings">
            {profile.role === "owner" ? (
              <ActionForm action={updateEmployeeAction}>
                <input type="hidden" name="id" value={e.id} />
                <div className="grid grid-cols-2 gap-2">
                  <select name="model" defaultValue={e.model} className="input py-2 text-[13px]" aria-label="Model">{MODELS.map((m) => <option key={m}>{m}</option>)}</select>
                  <select name="effort" defaultValue={e.effort} className="input py-2 text-[13px]" aria-label="Effort">{["low", "medium", "high", "xhigh", "max"].map((m) => <option key={m}>{m}</option>)}</select>
                  <input name="max_tokens" type="number" min={1024} max={128000} defaultValue={e.max_tokens} className="input py-2 text-[13px]" aria-label="Max tokens" />
                  <select name="status" defaultValue={e.status} className="input py-2 text-[13px]" aria-label="Status"><option value="active">Active</option><option value="paused">Paused</option></select>
                </div>
                <label className="label" htmlFor="sp">Role instructions override (optional)</label>
                <textarea id="sp" name="system_prompt_override" rows={6} defaultValue={e.system_prompt_override ?? ""} placeholder={(defaultRolePrompt(e.slug) ?? "").slice(0, 300) + "…"} className="input text-[12.5px]" />
                <p className="text-[11.5px] text-stone-500">Company rules and safety limits always apply and can&apos;t be overridden here.</p>
                <SubmitButton className="btn btn-sm" pendingText="Saving…">Save settings</SubmitButton>
              </ActionForm>
            ) : <p className="text-[13px] text-stone-500">Only the owner can change AI settings. Model: {e.model} · effort {e.effort}.</p>}
          </Section>
        </aside>
      </div>
    </div>
  );
}
