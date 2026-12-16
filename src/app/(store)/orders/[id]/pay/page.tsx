import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Check, Clock, Download, FileCheck2, Landmark, TriangleAlert } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import { getActiveBankDetails } from "@/lib/commerce/payments/providers";
import { formatMoney, type Currency } from "@/lib/money";
import { cn, formatDateTime } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/status-badge";
import { ReceiptForm } from "@/components/commerce/receipt-form";
import { CopyButton } from "@/components/commerce/copy-button";
import { cancelOrderAction } from "./actions";

export const metadata: Metadata = { title: "Complete your payment", robots: { index: false } };

export default async function PayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const current = await requireUser(`/orders/${id}/pay`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = createServiceClient();
  const { data: order } = await supabase.from("orders").select("*, order_items(id, product_name, line_total, quantity)").eq("id", id).maybeSingle();
  if (!order || order.user_id !== current.user.id) notFound();
  const currency = order.currency as Currency;
  const [{ data: payment }, bank] = await Promise.all([
    supabase.from("payments").select("status, transaction_reference, submitted_at, rejection_reason, reviewed_at").eq("order_id", order.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    getActiveBankDetails(currency),
  ]);

  const paid = order.status === "paid";
  const inReview = order.status === "payment_review";
  const rejected = payment?.status === "rejected" && order.status === "pending_payment";
  const awaiting = order.status === "pending_payment";
  const closed = ["cancelled", "expired", "refunded"].includes(order.status);

  const steps = [
    { label: "Order placed", done: true, at: order.created_at },
    { label: "Receipt uploaded", done: paid || inReview, at: payment?.submitted_at },
    { label: "Payment verified", done: paid, at: order.paid_at },
    { label: "Downloads ready", done: paid, at: order.paid_at },
  ];

  return (
    <div className="wrap max-w-5xl py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Order {order.order_number}</p>
          <h1 className="h-display mt-1 text-[32px]">
            {paid ? "Payment verified — enjoy your downloads" : inReview ? "Thanks! We're checking your payment" : closed ? `This order is ${order.status}` : "Complete your payment"}
          </h1>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <ol className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.label} className={cn("rounded-2xl border p-4", s.done ? "border-ink bg-ink text-white" : "border-line text-stone-500")}>
            <span className={cn("grid size-7 place-items-center rounded-full text-[12px] font-bold", s.done ? "bg-white text-ink" : "bg-stone-100")}>{s.done ? <Check className="size-4" /> : i + 1}</span>
            <b className="mt-2 block text-[14px]">{s.label}</b>
            {s.done && s.at && <small className="opacity-70">{formatDateTime(s.at)}</small>}
          </li>
        ))}
      </ol>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {paid && (
            <section className="card flex flex-wrap items-center gap-4 border-green-200 bg-green-50 p-6">
              <FileCheck2 className="size-8 text-green-700" />
              <div className="flex-1"><b className="block">Your downloads are unlocked.</b><p className="text-[14px] text-green-800">We also emailed you a confirmation.</p></div>
              <Link href="/account/purchases" className="btn"><Download className="size-4" />Go to My Purchases</Link>
            </section>
          )}

          {inReview && (
            <section className="card flex items-start gap-4 p-6">
              <Clock className="mt-1 size-6 flex-none text-accent" />
              <div>
                <b className="block">Receipt received{payment?.transaction_reference ? ` (ref ${payment.transaction_reference})` : ""}.</b>
                <p className="mt-1 text-[14px] text-stone-600">We are confirming the transfer in our bank account. You&apos;ll get an email when your downloads are ready — usually within a few business hours. You can close this page.</p>
              </div>
            </section>
          )}

          {rejected && (
            <section className="card flex items-start gap-3 border-red-200 bg-red-50 p-5 text-[14px] text-red-800">
              <TriangleAlert className="mt-0.5 size-5 flex-none" />
              <div><b>We couldn&apos;t verify your previous receipt.</b>{payment?.rejection_reason && <p className="mt-1">{payment.rejection_reason}</p>}<p className="mt-1">Please check the details and upload a new receipt, or <Link href="/account/support" className="underline">contact support</Link>.</p></div>
            </section>
          )}

          {awaiting && (
            <>
              <section className="card p-6">
                <h2 className="mb-1 flex items-center gap-2 text-[18px] font-bold"><Landmark className="size-5" />1. Transfer the exact amount</h2>
                {bank ? (
                  <>
                    <p className="mb-4 text-[14px] text-stone-600">Use your bank app to send <b className="text-ink">{formatMoney(order.total, currency)}</b> to:</p>
                    <dl className="divide-y divide-line rounded-2xl border border-line text-[14px]">
                      {[
                        ["Bank", bank.bankName],
                        ["Account name", bank.accountName],
                        ["Account number", bank.accountNumber],
                        ["Branch", bank.branch],
                        ["SWIFT", bank.swiftCode],
                        ["IBAN", bank.iban],
                        ["Amount", formatMoney(order.total, currency)],
                        ["Reference / remarks", order.order_number],
                      ]
                        .filter((r): r is [string, string] => Boolean(r[1]))
                        .map(([k, v]) => (
                          <div key={k} className="flex items-center justify-between gap-3 px-4 py-2.5">
                            <dt className="text-stone-500">{k}</dt>
                            <dd className="flex min-w-0 items-center gap-1 font-semibold"><span className="truncate">{v}</span><CopyButton value={v} label={k} /></dd>
                          </div>
                        ))}
                    </dl>
                    {bank.instructions && <p className="mt-3 text-[13.5px] whitespace-pre-line text-stone-600">{bank.instructions}</p>}
                    {bank.instructionsDv && <p className="dv mt-2 text-[14px] text-stone-600">{bank.instructionsDv}</p>}
                    {order.expires_at && <p className="mt-3 text-[13px] text-amber-700">Please pay by {formatDateTime(order.expires_at)} to keep this order.</p>}
                  </>
                ) : (
                  <p className="mt-2 rounded-xl bg-amber-50 p-4 text-[14px] text-amber-900">Our {currency} bank details are being updated. Please <Link href="/contact" className="underline">contact us</Link> before transferring money and we&apos;ll help you complete this order.</p>
                )}
              </section>
              <section className="card p-6">
                <h2 className="mb-4 text-[18px] font-bold">2. Upload your receipt</h2>
                <ReceiptForm orderId={order.id} resubmit={rejected} />
              </section>
            </>
          )}
        </div>

        <aside className="space-y-4">
          <div className="card p-5">
            <h2 className="mb-3 font-bold">Order summary</h2>
            <ul className="space-y-2 text-[14px]">
              {(order.order_items as { id: string; product_name: string; line_total: number }[]).map((i) => (
                <li key={i.id} className="flex justify-between gap-3"><span className="min-w-0 truncate">{i.product_name}</span><span className="flex-none">{formatMoney(i.line_total, currency)}</span></li>
              ))}
            </ul>
            <div className="mt-3 space-y-1.5 border-t border-line pt-3 text-[14px]">
              {Number(order.discount_amount) > 0 && <div className="flex justify-between text-green-700"><span>Discount {order.discount_code}</span><span>−{formatMoney(order.discount_amount, currency)}</span></div>}
              <div className="flex justify-between text-[17px] font-bold"><span>Total</span><span>{formatMoney(order.total, currency)}</span></div>
            </div>
          </div>
          <div className="card p-5 text-[13.5px] text-stone-600">
            <b className="block text-ink">Need help?</b>
            <p className="mt-1">Our support team answers in English and Dhivehi.</p>
            <Link href="/account/support" className="btn-ghost btn-sm mt-3">Contact support</Link>
          </div>
          {awaiting && !rejected && payment?.status === "awaiting_payment" && (
            <form action={cancelOrderAction} className="px-1">
              <input type="hidden" name="orderId" value={order.id} />
              <button className="text-[13px] text-stone-400 underline hover:text-red-600">Cancel this order</button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
