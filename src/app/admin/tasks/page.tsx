import Link from "next/link";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { timeAgo } from "@/lib/utils";
import { PageHeader, Empty, FilterTabs, Pager } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { AutoRefresh } from "@/components/ui/auto-refresh";

export const metadata: Metadata = { title: "Tasks" };
const PAGE = 50;

export default async function Tasks({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const sp = await searchParams;
  const status = sp.status ?? "";
  const page = Math.max(1, Number(sp.page) || 1);
  let q = createServiceClient()
    .from("ai_tasks")
    .select("id, task_number, title, status, priority, task_type, parent_task_id, updated_at, ai_employees!ai_tasks_employee_id_fkey(name, avatar_color)")
    .order("updated_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE);
  if (status === "active") q = q.in("status", ["pending", "assigned", "in_progress"]);
  else if (status) q = q.eq("status", status);
  const { data } = await q;
  const rows = (data ?? []).slice(0, PAGE);
  const active = rows.some((t) => ["pending", "assigned", "in_progress"].includes(t.status));
  return (
    <div>
      <PageHeader title="Tasks" subtitle="Every piece of work your AI team does, including tasks they delegate to each other." />
      <FilterTabs basePath="/admin/tasks" current={status} options={[["", "All"], ["active", "Active"], ["awaiting_approval", "Awaiting approval"], ["completed", "Completed"], ["failed", "Failed"], ["cancelled", "Cancelled"]]} />
      {rows.length ? (
        <div className="card divide-y divide-line">
          {rows.map((t) => {
            const e = t.ai_employees as { name: string; avatar_color: string } | null;
            return (
              <Link key={t.id} href={`/admin/tasks/${t.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-stone-50">
                <span className="w-12 text-[12px] text-stone-400">#{t.task_number}</span>
                <span className="grid size-6 place-items-center rounded-full text-[11px] font-bold text-white" style={{ background: e?.avatar_color }}>{e?.name[0]}</span>
                <span className="min-w-0 flex-1 truncate text-[14px]">{t.parent_task_id && <span className="text-stone-400">↳ </span>}{t.title}</span>
                <small className="text-stone-400">{t.task_type} · {timeAgo(t.updated_at)}</small>
                <StatusBadge status={t.status} />
              </Link>
            );
          })}
        </div>
      ) : <Empty>No tasks.</Empty>}
      <Pager page={page} hasMore={(data?.length ?? 0) > PAGE} basePath="/admin/tasks" params={{ status }} />
      {active && <AutoRefresh seconds={8} />}
    </div>
  );
}
