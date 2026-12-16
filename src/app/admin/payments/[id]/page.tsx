import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { getBankTransferSettings } from "@/lib/commerce/payments/providers";
import { formatMoney, type Currency } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { PageHeader, Section, Notice } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { PaymentReviewForm } from "@/components/admin/payment-review-form";

export const metadata: Metadata = { title: "Review payment" };

const FLAG_TEXT: Record<string, string> = {
  unreadable: "Receipt could not be read",
  not_a_bank_receipt: "Doesn't look like a bank transfer receipt",
  amount_mismatch: "Amount differs from the order total",
  currency_mismatch: "Currency differs from the order",
  dated_before_order: "Transfer is dated before the order was placed",
  recipient_account_mismatch: "Recipient account doesn't match ours",
  status_not_successful: "Receipt shows a pending/failed status",
  reviewer_attention: "AI suggests a closer look",
  duplicate_receipt_file: "Same file was uploaded for another order",
  reference_already_used: "This reference was used on another payment",
};

export default async function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = createServiceClient();
  const { data: p } = await supabase.from("payments").select("*, orders(*, order_items(product_name, line_total))").eq("id", id).maybeSingle();
  if (!p || !p.orders) notFound();
  const order = p.orders;
  const currency = p.currency as Currency;
  const [{ data: receipts }, bank] = await Promise.all([
    supabase.from("payment_receipts").select("*").eq("payment_id", p.id).order("created_at", { ascending: false }),
    getBankTransferSettings(currency),
  ]);
  const reviewable = ["receipt_submitted", "under_review", "awaiting_payment"].includes(p.status);

  return (
    <div className="space-y-6">
      <PageHeader back={{ href: "/admin/payments", label: "Payments" }} title={`${formatMoney(p.amount, currency)} · ${order.order_number}`} subtitle={`${order.full_name} · ${order.email}`} actions={<StatusBadge status={p.status} />} />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {receipts?.length ? (
            receipts.map((r) => {
              const ex = (r.ai_extraction ?? null) as Record<string, unknown> | null;
              const flags = r.ai_flags ?? [];
              const href = `/api/admin/files/receipt/${r.id}`;
              return (
                <Section key={r.id} title={`Receipt · ${formatDateTime(r.created_at)}`} actions={<a href={href} className="text-[13px] underline">Download</a>}>
                  {r.mime_type.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`${href}?inline=1`} alt="Customer receipt" className="max-h-[560px] rounded-xl border border-line" />
                  ) : (
                    <a href={href} className="flex items-center justify-center rounded-xl border border-dashed border-stone-300 p-10 text-[14px] font-semibold underline">Download PDF receipt ({r.file_name})</a>
                  )}
                  <div className="mt-4">
                    <b className="text-[14px]">AI reading (Oliver) — a helper, not proof</b>
                    {r.ai_checked_at ? (
                      <>
                        {flags.length ? (
                          <ul className="mt-2 space-y-1">{flags.map((f) => <li key={f} className="chip mr-1 bg-amber-100 text-amber-800">{FLAG_TEXT[f] ?? f}</li>)}</ul>
                        ) : <p className="mt-1 text-[13.5px] text-green-700">No problems spotted.</p>}
                        {ex && (
                          <dl className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
                            {Object.entries(ex).filter(([, v]) => v !== null && v !== "" && typeof v !== "object").map(([k, v]) => (
                              <div key={k} className="rounded-lg bg-stone-50 px-3 py-2"><dt className="text-stone-500">{k.replace(/_/g, " ")}</dt><dd className="font-medium break-words">{String(v)}</dd></div>
                            ))}
                          </dl>
                        )}
                      </>
                    ) : <p className="mt-1 text-[13px] text-stone-500">Not analysed (AI not configured or check disabled). Review manually.</p>}
                  </div>
                </Section>
              );
            })
          ) : (
            <Notice tone="info">The customer hasn&apos;t uploaded a receipt yet.</Notice>
          )}
        </div>
        <aside className="space-y-4">
          <Section title="Check against your bank">
            <dl className="space-y-2 text-[14px]">
              <div className="flex justify-between"><dt className="text-stone-500">Expected amount</dt><dd className="font-bold">{formatMoney(p.amount, currency)}</dd></div>
              <div className="flex justify-between"><dt className="text-stone-500">Into account</dt><dd>{bank?.account_number ? `…${bank.account_number.slice(-4)}` : "not set"}</dd></div>
              <div className="flex justify-between"><dt className="text-stone-500">Customer reference</dt><dd>{p.transaction_reference ?? "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-stone-500">Paid from</dt><dd>{p.payer_name ?? "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-stone-500">Claimed date</dt><dd>{p.claimed_paid_at ? formatDateTime(p.claimed_paid_at) : "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-stone-500">Order remarks should say</dt><dd>{order.order_number}</dd></div>
            </dl>
            <ul className="mt-3 border-t border-line pt-3 text-[13px] text-stone-600">
              {(order.order_items as { product_name: string; line_total: number }[]).map((i) => <li key={i.product_name}>{i.product_name} — {formatMoney(i.line_total, currency)}</li>)}
            </ul>
          </Section>
          <Section title="Decision">
            {reviewable ? <PaymentReviewForm paymentId={p.id} amount={formatMoney(p.amount, currency)} /> : (
              <div className="space-y-2 text-[14px]">
                <p><StatusBadge status={p.status} /> {p.reviewed_at && `on ${formatDateTime(p.reviewed_at)}`}</p>
                {p.rejection_reason && <p>Reason: {p.rejection_reason}</p>}
                {p.verification_note && <p>Note: {p.verification_note}</p>}
              </div>
            )}
          </Section>
          <Link href={`/admin/orders/${order.id}`} className="btn-ghost btn-sm w-full">Open order</Link>
        </aside>
      </div>
    </div>
  );
}
