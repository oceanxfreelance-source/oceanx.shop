import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Download, LifeBuoy, Receipt } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatMoney, type Currency } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/status-badge";
import { signOutAction } from "../(auth)/actions";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ password?: string }> }) {
  const { user, profile } = await requireUser("/account");
  const sp = await searchParams;
  const supabase = createServiceClient();
  const [{ count: purchases }, { data: orders }, { count: openTickets }] = await Promise.all([
    supabase.from("download_permissions").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("revoked_at", null),
    supabase.from("orders").select("id, order_number, status, currency, total, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
    supabase.from("support_tickets").select("id", { count: "exact", head: true }).eq("user_id", user.id).not("status", "in", "(resolved,closed)"),
  ]);
  const needsPayment = (orders ?? []).filter((o) => o.status === "pending_payment");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="h-display text-[30px]">Hello{profile.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}</h1>
        <p className="text-stone-500">Everything you bought from OceanX, in one place.</p>
      </div>
      {sp.password === "updated" && <p className="rounded-xl bg-green-50 p-3 text-[14px] text-green-800">Your password was updated.</p>}
      {needsPayment.map((o) => (
        <Link key={o.id} href={`/orders/${o.id}/pay`} className="card flex items-center gap-3 border-amber-200 bg-amber-50 p-4 hover:border-amber-400">
          <Receipt className="size-5 text-amber-700" />
          <span className="flex-1 text-[14px]">Order <b>{o.order_number}</b> is waiting for payment of <b>{formatMoney(o.total, o.currency as Currency)}</b>.</span>
          <span className="text-[13px] font-semibold">Pay now <ArrowRight className="inline size-4" /></span>
        </Link>
      ))}
      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/account/purchases" className="card p-5 hover:border-stone-300"><Download className="size-5 text-accent" /><b className="mt-3 block text-[26px]">{purchases ?? 0}</b><span className="text-[14px] text-stone-500">Products owned</span></Link>
        <Link href="/account/orders" className="card p-5 hover:border-stone-300"><Receipt className="size-5 text-accent" /><b className="mt-3 block text-[26px]">{orders?.length ?? 0}</b><span className="text-[14px] text-stone-500">Recent orders</span></Link>
        <Link href="/account/support" className="card p-5 hover:border-stone-300"><LifeBuoy className="size-5 text-accent" /><b className="mt-3 block text-[26px]">{openTickets ?? 0}</b><span className="text-[14px] text-stone-500">Open support tickets</span></Link>
      </div>
      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-[18px] font-bold">Recent orders</h2><Link href="/account/orders" className="text-[13.5px] text-stone-500 hover:text-ink">View all</Link></div>
        {orders?.length ? (
          <div className="card divide-y divide-line">
            {orders.map((o) => (
              <Link key={o.id} href={`/orders/${o.id}/pay`} className="flex flex-wrap items-center gap-3 px-5 py-3.5 text-[14px] hover:bg-stone-50">
                <b className="w-36">{o.order_number}</b><span className="text-stone-500">{formatDate(o.created_at)}</span>
                <span className="ml-auto">{formatMoney(o.total, o.currency as Currency)}</span><StatusBadge status={o.status} />
              </Link>
            ))}
          </div>
        ) : (
          <div className="card p-8 text-center text-stone-500">No orders yet. <Link href="/products" className="font-semibold text-ink underline">Browse products</Link></div>
        )}
      </section>
      <form action={signOutAction} className="lg:hidden"><button className="btn-ghost btn-sm">Sign out</button></form>
    </div>
  );
}
