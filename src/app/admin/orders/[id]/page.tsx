import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatMoney, type Currency } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { PageHeader, Section, Empty } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { permissionAction, refundOrderAction, resendOrderEmailAction } from "../actions";

export const metadata: Metadata = { title: "Order" };

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = createServiceClient();
  const { data: o } = await supabase.from("orders").select("*, order_items(*)").eq("id", id).maybeSingle();
  if (!o) notFound();
  const currency = o.currency as Currency;
  const [{ data: payments }, { data: perms }, { data: emails }, { data: logs }] = await Promise.all([
    supabase.from("payments").select("id, status, amount, transaction_reference, submitted_at, reviewed_at").eq("order_id", id).order("created_at"),
    supabase.from("download_permissions").select("*, products(name)").eq("order_id", id),
    supabase.from("email_logs").select("id, template, status, created_at").eq("order_id", id).order("created_at", { ascending: false }),
    supabase.from("download_logs").select("id, file_name, status, reason, created_at").in("permission_id", (await supabase.from("download_permissions").select("id").eq("order_id", id)).data?.map((p) => p.id) ?? ["00000000-0000-0000-0000-000000000000"]).order("created_at", { ascending: false }).limit(50),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader back={{ href: "/admin/orders", label: "Orders" }} title={o.order_number} subtitle={<>{o.full_name} · {o.email}{o.phone ? ` · ${o.phone}` : ""} · {o.country}</>} actions={<StatusBadge status={o.status} />} />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Section title="Items">
            <table className="table">
              <tbody>
                {o.order_items.map((i) => <tr key={i.id}><td>{i.product_name}<small className="block text-stone-500">{i.sku}</small></td><td className="text-right">{formatMoney(i.line_total, currency)}</td></tr>)}
                {Number(o.discount_amount) > 0 && <tr><td>Discount {o.discount_code}</td><td className="text-right text-green-700">−{formatMoney(o.discount_amount, currency)}</td></tr>}
                <tr><td className="font-bold">Total</td><td className="text-right font-bold">{formatMoney(o.total, currency)}</td></tr>
              </tbody>
            </table>
            {o.customer_note && <p className="mt-3 rounded-lg bg-stone-50 p-3 text-[13.5px]">Customer note: {o.customer_note}</p>}
          </Section>
          <Section title="Payments">
            {payments?.length ? (
              <ul className="divide-y divide-line text-[14px]">{payments.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5"><Link href={`/admin/payments/${p.id}`} className="underline">{formatMoney(p.amount, currency)}</Link><span className="text-stone-500">ref {p.transaction_reference ?? "—"}</span><span className="ml-auto"><StatusBadge status={p.status} /></span></li>
              ))}</ul>
            ) : <Empty>No payment records.</Empty>}
          </Section>
          <Section title="Download access">
            {perms?.length ? perms.map((p) => (
              <div key={p.id} className="mb-3 rounded-xl border border-line p-4 text-[14px]">
                <div className="flex flex-wrap items-center gap-2"><b>{(p.products as { name: string } | null)?.name}</b><span className="text-stone-500">{p.downloads_used}/{p.max_downloads} used · expires {formatDateTime(p.expires_at)}</span>{p.revoked_at && <StatusBadge status="revoked" />}</div>
                <ActionForm action={permissionAction} className="mt-2">
                  <input type="hidden" name="permissionId" value={p.id} />
                  <div className="flex flex-wrap gap-2">
                    <SubmitButton name="op" value="reset" className="btn-ghost btn-sm">Reset count</SubmitButton>
                    <SubmitButton name="op" value="extend" className="btn-ghost btn-sm">Extend 30 days</SubmitButton>
                    {p.revoked_at ? <SubmitButton name="op" value="restore" className="btn-ghost btn-sm">Restore</SubmitButton> : <SubmitButton name="op" value="revoke" className="btn-ghost btn-sm text-red-600">Revoke</SubmitButton>}
                  </div>
                </ActionForm>
              </div>
            )) : <Empty>Access is granted automatically when the payment is verified.</Empty>}
            {logs && logs.length > 0 && (
              <table className="table mt-2 text-[13px]"><thead><tr><th>When</th><th>File</th><th>Result</th></tr></thead><tbody>{logs.map((l) => <tr key={l.id}><td>{formatDateTime(l.created_at)}</td><td>{l.file_name ?? "—"}</td><td>{l.status === "success" ? "Downloaded" : `Denied: ${l.reason}`}</td></tr>)}</tbody></table>
            )}
          </Section>
        </div>
        <aside className="space-y-4">
          <Section title="Timeline">
            <ul className="space-y-1.5 text-[13.5px]">
              <li>Placed {formatDateTime(o.created_at)}</li>
              {o.paid_at && <li>Paid {formatDateTime(o.paid_at)}</li>}
              {o.cancelled_at && <li>Cancelled {formatDateTime(o.cancelled_at)}</li>}
              {o.refunded_at && <li>Refunded {formatDateTime(o.refunded_at)}</li>}
              {o.expires_at && o.status === "pending_payment" && <li className="text-amber-700">Expires {formatDateTime(o.expires_at)}</li>}
            </ul>
          </Section>
          <Section title="Emails">
            <ul className="mb-3 space-y-1 text-[13px]">{emails?.map((e) => <li key={e.id} className="flex justify-between gap-2"><span>{e.template.replace(/_/g, " ")}</span><StatusBadge status={e.status} /></li>)}</ul>
            <ActionForm action={resendOrderEmailAction}><input type="hidden" name="orderId" value={o.id} /><SubmitButton className="btn-ghost btn-sm" pendingText="Queuing…">Resend {o.status === "paid" ? "delivery" : "order"} email</SubmitButton></ActionForm>
          </Section>
          {o.status === "paid" && (
            <Section title="Refund">
              <ActionForm action={refundOrderAction} confirm="Refund this order and revoke the customer's download access?">
                <input type="hidden" name="orderId" value={o.id} />
                <textarea name="reason" required rows={2} placeholder="Reason" className="input" aria-label="Refund reason" />
                <SubmitButton className="btn-danger btn-sm" pendingText="Working…">Refund order</SubmitButton>
                <p className="text-[12px] text-stone-500">Marks the order refunded and revokes downloads. Send the money back yourself by bank transfer.</p>
              </ActionForm>
            </Section>
          )}
          {o.customer_id && <Link href={`/admin/customers/${o.customer_id}`} className="btn-ghost btn-sm w-full">Customer profile</Link>}
        </aside>
      </div>
    </div>
  );
}
