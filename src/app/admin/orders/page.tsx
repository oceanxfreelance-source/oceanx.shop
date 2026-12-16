import Link from "next/link";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatMoney, type Currency } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { PageHeader, Empty, FilterTabs, Pager } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = { title: "Orders" };
const PAGE = 50;

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  const sp = await searchParams;
  const status = sp.status ?? "";
  const page = Math.max(1, Number(sp.page) || 1);
  let q = createServiceClient().from("orders").select("id, order_number, full_name, email, currency, total, status, payment_status, created_at").order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE);
  if (status) q = q.eq("status", status as "paid");
  if (sp.q) { const t = sp.q.replace(/[%,()]/g, ""); q = q.or(`order_number.ilike.%${t}%,email.ilike.%${t}%,full_name.ilike.%${t}%`); }
  const { data } = await q;
  const rows = (data ?? []).slice(0, PAGE);
  return (
    <div>
      <PageHeader title="Orders" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <FilterTabs basePath="/admin/orders" current={status} options={[["", "All"], ["pending_payment", "Awaiting payment"], ["payment_review", "In review"], ["paid", "Paid"], ["refunded", "Refunded"], ["cancelled", "Cancelled"], ["expired", "Expired"]]} />
        <form className="flex gap-2"><input name="q" defaultValue={sp.q} placeholder="Order no., email or name" className="input py-2" />{status && <input type="hidden" name="status" value={status} />}</form>
      </div>
      {rows.length ? (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Placed</th><th>Payment</th><th>Status</th></tr></thead>
            <tbody>{rows.map((o) => (
              <tr key={o.id}>
                <td><Link href={`/admin/orders/${o.id}`} className="font-semibold underline">{o.order_number}</Link></td>
                <td>{o.full_name}<small className="block text-stone-500">{o.email}</small></td>
                <td className="whitespace-nowrap">{formatMoney(o.total, o.currency as Currency)}</td>
                <td className="whitespace-nowrap">{formatDateTime(o.created_at)}</td>
                <td><StatusBadge status={o.payment_status} /></td>
                <td><StatusBadge status={o.status} /></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <Empty>No orders.</Empty>}
      <Pager page={page} hasMore={(data?.length ?? 0) > PAGE} basePath="/admin/orders" params={{ status, q: sp.q }} />
    </div>
  );
}
