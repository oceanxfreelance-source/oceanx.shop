import Link from "next/link";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatMoney, type Currency } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { PageHeader, Empty, FilterTabs } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = { title: "Payments" };

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const status = (await searchParams).status ?? "review";
  let q = createServiceClient()
    .from("payments")
    .select("id, status, currency, amount, transaction_reference, payer_name, submitted_at, created_at, orders(order_number, full_name, email), payment_receipts(ai_flags, ai_checked_at)")
    .order("submitted_at", { ascending: false, nullsFirst: false })
    .limit(100);
  if (status === "review") q = q.in("status", ["receipt_submitted", "under_review"]);
  else if (status !== "all") q = q.eq("status", status as "verified");
  const { data } = await q;
  return (
    <div>
      <PageHeader title="Payment review" subtitle="Compare each receipt with your bank statement before verifying. Downloads unlock only when you verify." />
      <FilterTabs basePath="/admin/payments" current={status} options={[["review", "To review"], ["awaiting_payment", "Awaiting payment"], ["verified", "Verified"], ["rejected", "Rejected"], ["refunded", "Refunded"], ["all", "All"]]} />
      {data?.length ? (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Order</th><th>Customer</th><th>Amount</th><th>Reference</th><th>Submitted</th><th>AI check</th><th>Status</th></tr></thead>
            <tbody>
              {data.map((p) => {
                const o = p.orders as { order_number: string; full_name: string; email: string } | null;
                const receipts = (p.payment_receipts ?? []) as { ai_flags: string[] | null; ai_checked_at: string | null }[];
                const flags = receipts.flatMap((r) => r.ai_flags ?? []);
                const checked = receipts.some((r) => r.ai_checked_at);
                return (
                  <tr key={p.id}>
                    <td><Link href={`/admin/payments/${p.id}`} className="font-semibold underline">{o?.order_number}</Link></td>
                    <td>{o?.full_name}<small className="block text-stone-500">{o?.email}</small></td>
                    <td className="whitespace-nowrap">{formatMoney(p.amount, p.currency as Currency)}</td>
                    <td>{p.transaction_reference ?? "—"}</td>
                    <td className="whitespace-nowrap">{formatDateTime(p.submitted_at)}</td>
                    <td>{!receipts.length ? "—" : !checked ? <span className="text-stone-400">Not checked</span> : flags.length ? <span className="chip bg-amber-100 text-amber-800">{flags.length} flag{flags.length > 1 ? "s" : ""}</span> : <span className="chip bg-green-100 text-green-800">No flags</span>}</td>
                    <td><StatusBadge status={p.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>Nothing here.</Empty>
      )}
    </div>
  );
}
