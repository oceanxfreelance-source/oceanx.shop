import Link from "next/link";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { timeAgo } from "@/lib/utils";
import { PageHeader, Empty, FilterTabs } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = { title: "Support" };

export default async function SupportAdmin({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const status = (await searchParams).status ?? "needs";
  let q = createServiceClient().from("support_tickets").select("id, ticket_number, subject, name, email, status, priority, category, language, updated_at").order("updated_at", { ascending: false }).limit(150);
  if (status === "needs") q = q.in("status", ["open", "escalated"]);
  else if (status !== "all") q = q.eq("status", status);
  const { data } = await q;
  return (
    <div>
      <PageHeader title="Support" subtitle="Emma answers first. Payment, refund and sensitive cases are escalated to you." />
      <FilterTabs basePath="/admin/support" current={status} options={[["needs", "Needs attention"], ["escalated", "Escalated"], ["ai_answered", "AI answered"], ["awaiting_customer", "Awaiting customer"], ["resolved", "Resolved"], ["all", "All"]]} />
      {data?.length ? (
        <div className="card divide-y divide-line">
          {data.map((t) => (
            <Link key={t.id} href={`/admin/support/${t.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3.5 hover:bg-stone-50">
              <span className="w-20 text-[12px] text-stone-400">{t.ticket_number}</span>
              <span className="min-w-0 flex-1"><b className="block truncate text-[14.5px]">{t.subject}</b><small className="text-stone-500">{t.name ?? t.email} · {t.category}{t.language === "dv" ? " · Dhivehi" : ""}</small></span>
              {["high", "urgent"].includes(t.priority) && <span className="chip bg-red-100 text-red-700">{t.priority}</span>}
              <small className="text-stone-400">{timeAgo(t.updated_at)}</small>
              <StatusBadge status={t.status} />
            </Link>
          ))}
        </div>
      ) : <Empty>Nothing here. 🎉</Empty>}
    </div>
  );
}
