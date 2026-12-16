import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { createServiceClient } from "@/lib/supabase/admin";
import { cn, formatBytes, formatDateTime, timeAgo } from "@/lib/utils";
import { PageHeader, Section, Notice } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { Markdown } from "@/components/ui/markdown";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { AutoRefresh } from "@/components/ui/auto-refresh";
import { taskControlAction } from "../../ai/actions";

export const metadata: Metadata = { title: "Task" };

export default async function Task({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = createServiceClient();
  const { data: t } = await supabase.from("ai_tasks").select("*, ai_employees!ai_tasks_employee_id_fkey(name, slug, designation, avatar_color)").eq("id", id).maybeSingle();
  if (!t) notFound();
  const [{ data: subs }, { data: outputs }, { data: logs }, { data: approvals }, { data: parent }, { data: usage }] = await Promise.all([
    supabase.from("ai_tasks").select("id, task_number, title, status, result_summary, ai_employees!ai_tasks_employee_id_fkey(name)").eq("parent_task_id", id).order("created_at"),
    supabase.from("ai_task_outputs").select("*").eq("task_id", id).order("created_at"),
    supabase.from("ai_activity_logs").select("*").eq("task_id", id).order("created_at"),
    supabase.from("ai_approvals").select("id, approval_number, title, status").eq("task_id", id),
    t.parent_task_id ? supabase.from("ai_tasks").select("id, task_number, title").eq("id", t.parent_task_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("ai_usage").select("cost_usd").eq("task_id", id),
  ]);
  const e = t.ai_employees as { name: string; slug: string; designation: string; avatar_color: string } | null;
  const running = ["pending", "assigned", "in_progress"].includes(t.status) || (subs ?? []).some((s) => ["pending", "assigned", "in_progress"].includes(s.status));
  const cost = (usage ?? []).reduce((s, u) => s + Number(u.cost_usd), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        back={parent ? { href: `/admin/tasks/${parent.id}`, label: `Parent task #${parent.task_number}` } : { href: "/admin/tasks", label: "Tasks" }}
        title={t.title}
        subtitle={<>#{t.task_number} · <Link href={`/admin/ai/${e?.slug}`} className="underline">{e?.name}</Link> ({e?.designation}) · {t.task_type} · {t.priority} priority · created {formatDateTime(t.created_at)} · AI cost US${cost.toFixed(4)}</>}
        actions={<StatusBadge status={t.status} />}
      />
      {t.error && <Notice tone="error">{t.error}</Notice>}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {t.description && t.description !== t.title && <Section title="Instructions"><p className="text-[14px] whitespace-pre-line text-stone-700">{t.description}</p></Section>}
          <Section title="Result">{t.result_summary ? <Markdown text={t.result_summary} /> : <p className="text-[14px] text-stone-500">{running ? "Working on it…" : "No result."}</p>}</Section>
          {subs && subs.length > 0 && (
            <Section title={`Delegated work (${subs.length})`}>
              <ul className="space-y-2">{subs.map((s) => (
                <li key={s.id} className="rounded-xl border border-line p-3">
                  <Link href={`/admin/tasks/${s.id}`} className="flex items-center gap-2 text-[14px]"><span className="text-[12px] text-stone-400">#{s.task_number}</span><b className="flex-1 truncate">{(s.ai_employees as { name: string } | null)?.name}: {s.title}</b><StatusBadge status={s.status} /></Link>
                  {s.result_summary && <p className="mt-1 line-clamp-2 text-[13px] text-stone-600">{s.result_summary}</p>}
                </li>
              ))}</ul>
            </Section>
          )}
          {outputs && outputs.length > 0 && (
            <Section title="Outputs">
              <div className="space-y-3">{outputs.map((o) => (
                <div key={o.id} className="rounded-xl border border-line p-4">
                  <div className="mb-2 flex items-center gap-2"><b className="flex-1 text-[14px]">{o.title}</b><span className="chip bg-stone-100">{o.output_type}</span></div>
                  {o.storage_path ? (
                    <a href={`/api/admin/files/output/${o.id}`} className="flex items-center gap-2 text-[13.5px] underline"><FileText className="size-4" />{o.file_name} ({formatBytes(o.size_bytes)})</a>
                  ) : o.content ? <div className="max-h-96 overflow-y-auto"><Markdown text={o.content} /></div> : o.data ? <pre className="max-h-72 overflow-auto rounded-lg bg-stone-50 p-3 text-[12px]">{JSON.stringify(o.data, null, 2)}</pre> : null}
                </div>
              ))}</div>
            </Section>
          )}
        </div>
        <aside className="space-y-4">
          {(t.status === "failed" || running) && (
            <Section title="Control">
              <ActionForm action={taskControlAction}>
                <input type="hidden" name="taskId" value={t.id} />
                <div className="flex gap-2">
                  {t.status === "failed" && <SubmitButton name="op" value="retry" className="btn btn-sm">Retry</SubmitButton>}
                  {running && <SubmitButton name="op" value="cancel" className="btn-ghost btn-sm">Cancel</SubmitButton>}
                </div>
              </ActionForm>
            </Section>
          )}
          {approvals && approvals.length > 0 && <Section title="Approvals">{approvals.map((a) => <Link key={a.id} href={`/admin/approvals/${a.id}`} className="flex items-center justify-between gap-2 py-1 text-[13.5px] underline">{a.approval_number} {a.title}<StatusBadge status={a.status} /></Link>)}</Section>}
          <Section title="Activity log">
            <ol className="space-y-2 text-[12.5px]">
              {logs?.map((l) => (
                <li key={l.id} className={cn("border-l-2 pl-3", l.level === "error" ? "border-red-400" : l.level === "warning" ? "border-amber-400" : "border-stone-200")}>
                  <b className="text-stone-700">{l.action}</b> <span className="text-stone-400">{timeAgo(l.created_at)}</span>
                  {l.details && Object.keys(l.details as object).length > 0 && <pre className="mt-0.5 overflow-x-auto text-[11px] whitespace-pre-wrap text-stone-500">{JSON.stringify(l.details).slice(0, 400)}</pre>}
                </li>
              ))}
              {!logs?.length && <li className="text-stone-400">No activity yet.</li>}
            </ol>
          </Section>
        </aside>
      </div>
      {running && <AutoRefresh seconds={5} />}
    </div>
  );
}
