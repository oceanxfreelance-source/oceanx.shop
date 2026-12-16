import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatMoney, type Currency } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage() {
  const { user } = await requireUser("/account/orders");
  const { data: orders } = await createServiceClient()
    .from("orders")
    .select("id, order_number, status, currency, total, created_at, order_items(product_name)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  return (
    <div>
      <h1 className="h-display mb-6 text-[30px]">Orders</h1>
      {orders?.length ? (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Order</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th><th /></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="font-semibold whitespace-nowrap">{o.order_number}</td>
                  <td className="whitespace-nowrap">{formatDate(o.created_at)}</td>
                  <td className="max-w-[260px] truncate">{(o.order_items as { product_name: string }[]).map((i) => i.product_name).join(", ")}</td>
                  <td className="whitespace-nowrap">{formatMoney(o.total, o.currency as Currency)}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td><Link href={`/orders/${o.id}/pay`} className="text-[13px] font-semibold underline">{o.status === "pending_payment" ? "Pay" : "View"}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card p-10 text-center text-stone-500">No orders yet.</div>
      )}
    </div>
  );
}
