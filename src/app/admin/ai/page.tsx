import Link from "next/link";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { integrationStatus } from "@/lib/env";
import { periodRange, getAiCosts } from "@/lib/analytics/metrics";
import { PageHeader, Notice } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = { title: "AI Headquarters" };

export default async function AiHq() {
  const supabase = createServiceClient();
  const month = periodRange("month");
  const [{ data: emps }, { data: open }, { data: done }, costs] = await Promise.all([
    supabase.from("ai_employees").select("*").order("sort_order"),
    supabase.from("ai_tasks").select("employee_id, title").in("status", ["pending", "assigned", "in_progress"]),
    supabase.from("ai_tasks").select("employee_id").eq("status", "completed").gte("completed_at", month.from!.toISOString()),
    getAiCosts(month.from, month.to),
  ]);
  return (
    <div>
      <PageHeader title="AI Headquarters" actions={<Link href="/admin/meetings" className="btn btn-sm">Call a meeting</Link>} subtitle={`Your AI leadership team. Work is real: every task, tool call and cost is recorded. AI spend ${month.label.toLowerCase()}: US$${costs.costUsd.toFixed(2)}.`} />
      {!integrationStatus().anthropic && <div className="mb-5"><Notice tone="warn">The team is offline until ANTHROPIC_API_KEY is configured. Nothing here is simulated — without the key, no AI work happens.</Notice></div>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {emps?.map((e) => {
          const current = open?.filter((t) => t.employee_id === e.id) ?? [];
          return (
            <Link key={e.id} href={`/admin/ai/${e.slug}`} className="card p-5 hover:border-stone-300">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-full text-[17px] font-bold text-white" style={{ background: e.avatar_color }}>{e.name[0]}</span>
                <div className="min-w-0 flex-1"><b className="block">{e.name}</b><small className="text-stone-500">{e.designation}</small></div>
                <StatusBadge status={e.status === "active" ? (current.length ? "in_progress" : "active") : "paused"} label={e.status === "paused" ? "Paused" : current.length ? "Working" : "Available"} />
              </div>
              <p className="mt-3 line-clamp-2 text-[13.5px] text-stone-600">{e.job_description}</p>
              <div className="mt-4 flex gap-4 border-t border-line pt-3 text-[12.5px] text-stone-500">
                <span><b className="text-ink">{current.length}</b> active</span>
                <span><b className="text-ink">{done?.filter((t) => t.employee_id === e.id).length ?? 0}</b> done this month</span>
                <span className="ml-auto">US${(costs.byEmployee[e.id] ?? 0).toFixed(2)}</span>
              </div>
              {current[0] && <p className="mt-2 truncate text-[12.5px] text-cyan-800">Now: {current[0].title}</p>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
