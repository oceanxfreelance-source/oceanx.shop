import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatMoney, type Currency } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { PageHeader, Section, Empty } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { updateCustomerAction } from "../actions";

export const metadata: Metadata = { title: "Customer" };

export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = createServiceClient();
  const { data: c } = await supabase.from("customers").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [{ data: orders }, { data: tickets }] = await Promise.all([
    supabase.from("orders").select("id, order_number, total, currency, status, created_at").eq("customer_id", id).order("created_at", { ascending: false }),
    c.profile_id ? supabase.from("support_tickets").select("id, ticket_number, subject, status").eq("user_id", c.profile_id).order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader back={{ href: "/admin/customers", label: "Customers" }} title={c.full_name || c.email} subtitle={<>{c.email}{c.phone ? ` · ${c.phone}` : ""}{c.country ? ` · ${c.country}` : ""} · since {formatDate(c.created_at)}</>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Section title="Orders">{orders?.length ? <ul className="divide-y divide-line text-[14px]">{orders.map((o) => <li key={o.id} className="flex items-center gap-3 py-2.5"><Link href={`/admin/orders/${o.id}`} className="font-semibold underline">{o.order_number}</Link><span className="text-stone-500">{formatDate(o.created_at)}</span><span className="ml-auto">{formatMoney(o.total, o.currency as Currency)}</span><StatusBadge status={o.status} /></li>)}</ul> : <Empty>No orders.</Empty>}</Section>
          <Section title="Support tickets">{tickets?.length ? <ul className="divide-y divide-line text-[14px]">{tickets.map((t) => <li key={t.id} className="flex items-center gap-3 py-2.5"><Link href={`/admin/support/${t.id}`} className="underline">{t.ticket_number}</Link><span className="flex-1 truncate">{t.subject}</span><StatusBadge status={t.status} /></li>)}</ul> : <Empty>No tickets.</Empty>}</Section>
        </div>
        <Section title="Account controls">
          <ActionForm action={updateCustomerAction}>
            <input type="hidden" name="id" value={c.id} />
            <label className="label" htmlFor="notes">Internal notes (never shown to the customer)</label>
            <textarea id="notes" name="internal_notes" rows={5} defaultValue={c.internal_notes ?? ""} className="input" />
            <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" name="is_blocked" defaultChecked={c.is_blocked} className="size-4 accent-ink" />Block new orders</label>
            <SubmitButton className="btn btn-sm" pendingText="Saving…">Save</SubmitButton>
          </ActionForm>
        </Section>
      </div>
    </div>
  );
}
