import Link from "next/link";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { PageHeader, Empty, Pager } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Customers" };
const PAGE = 50;

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  let q = createServiceClient().from("customers").select("*").order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE);
  if (sp.q) { const t = sp.q.replace(/[%,()]/g, ""); q = q.or(`email.ilike.%${t}%,full_name.ilike.%${t}%,phone.ilike.%${t}%`); }
  const { data } = await q;
  const rows = (data ?? []).slice(0, PAGE);
  return (
    <div>
      <PageHeader title="Customers" actions={<form><input name="q" defaultValue={sp.q} placeholder="Search name, email, phone" className="input py-2" /></form>} />
      {rows.length ? (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Customer</th><th>Country</th><th>Orders</th><th>Paid</th><th>Spent MVR</th><th>Spent USD</th><th>Joined</th></tr></thead>
            <tbody>{rows.map((c) => (
              <tr key={c.id}>
                <td><Link href={`/admin/customers/${c.id}`} className="font-semibold hover:underline">{c.full_name || c.email}</Link><small className="block text-stone-500">{c.email}</small>{c.is_blocked && <span className="chip bg-red-100 text-red-700">Blocked</span>}</td>
                <td>{c.country ?? "—"}</td><td>{c.orders_count}</td><td>{c.paid_orders}</td>
                <td>{formatMoney(c.total_spent_mvr, "MVR")}</td><td>{formatMoney(c.total_spent_usd, "USD")}</td>
                <td>{formatDate(c.created_at)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <Empty>No customers yet.</Empty>}
      <Pager page={page} hasMore={(data?.length ?? 0) > PAGE} basePath="/admin/customers" params={{ q: sp.q }} />
    </div>
  );
}
