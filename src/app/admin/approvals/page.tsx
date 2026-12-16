import Link from "next/link";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatDateTime } from "@/lib/utils";
import { PageHeader, Empty, FilterTabs } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { ACTION_LABELS } from "@/components/admin/labels";

export const metadata: Metadata = { title: "Approvals" };

export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const status = (await searchParams).status ?? "pending";
  let q = createServiceClient()
    .from("ai_approvals")
    .select("id, approval_number, title, summary, action_type, status, created_at, decided_at, ai_employees!ai_approvals_requested_by_employee_id_fkey(name)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (status !== "all") q = q.eq("status", status);
  const { data } = await q;
  return (
    <div>
      <PageHeader title="Approval Centre" subtitle="Nothing important happens without you: publishing, prices, campaigns, refunds." />
      <FilterTabs basePath="/admin/approvals" current={status} options={[["pending", "Pending"], ["executed", "Executed"], ["approved", "Approved"], ["changes_requested", "Changes requested"], ["rejected", "Rejected"], ["failed", "Failed"], ["all", "All"]]} />
      {data?.length ? (
        <div className="card divide-y divide-line">
          {data.map((a) => (
            <Link key={a.id} href={`/admin/approvals/${a.id}`} className="flex flex-wrap items-center gap-3 px-5 py-4 hover:bg-stone-50">
              <span className="w-16 text-[12px] text-stone-400">{a.approval_number}</span>
              <span className="chip bg-stone-100 text-stone-700">{ACTION_LABELS[a.action_type] ?? a.action_type}</span>
              <span className="min-w-0 flex-1"><b className="block truncate text-[14.5px]">{a.title}</b>{a.summary && <small className="block truncate text-stone-500">{a.summary}</small>}</span>
              <small className="text-stone-400">{(a.ai_employees as { name: string } | null)?.name ?? "Staff"} · {formatDateTime(a.created_at)}</small>
              <StatusBadge status={a.status} />
            </Link>
          ))}
        </div>
      ) : (
        <Empty>No {status === "all" ? "" : status.replace("_", " ")} approvals.</Empty>
      )}
    </div>
  );
}
