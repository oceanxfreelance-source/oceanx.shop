import Link from "next/link";
import type { Metadata } from "next";
import { Landmark, Lock, TriangleAlert } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getCartProductIds, mergeGuestCart } from "@/lib/store/cart";
import { getCurrency } from "@/lib/store/catalog";
import { priceCart } from "@/lib/commerce/pricing";
import { availableProviders } from "@/lib/commerce/payments/providers";
import { formatMoney, isCurrency } from "@/lib/money";
import { CheckoutForm } from "@/components/commerce/checkout-form";
import { setCurrencyAction } from "../actions";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ code?: string; currency?: string }> }) {
  const current = await requireUser("/checkout");
  await mergeGuestCart(current.user.id);
  const sp = await searchParams;
  const currency = isCurrency(sp.currency) ? sp.currency : await getCurrency();
  const code = (sp.code ?? "").trim().toUpperCase().slice(0, 40);
  const ids = await getCartProductIds();
  const priced = await priceCart(ids.map((productId) => ({ productId, quantity: 1 })), currency, code || null, current.user.id);
  const providers = priced.total > 0 ? await availableProviders(currency) : [];
  const isFree = priced.lines.length > 0 && priced.total === 0;
  const canPay = priced.lines.length > 0 && priced.unavailable.length === 0 && (isFree || providers.length > 0) && !(code && priced.discountError);

  if (!ids.length) {
    return (
      <div className="wrap py-24 text-center">
        <h1 className="h-display text-[30px]">Nothing to check out</h1>
        <Link href="/products" className="btn mt-6">Browse products</Link>
      </div>
    );
  }

  return (
    <div className="wrap py-10">
      <h1 className="h-display mb-8 text-[34px]">Checkout</h1>
      <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="mb-4 text-[18px] font-bold">Your details</h2>
            <CheckoutForm
              currency={currency}
              discountCode={code && !priced.discountError ? code : ""}
              defaults={{ fullName: current.profile.full_name ?? "", email: current.profile.email ?? current.user.email ?? "", phone: current.profile.phone ?? "", country: current.profile.country ?? "" }}
              canPay={canPay}
              totalLabel={isFree ? "Free" : formatMoney(priced.total, currency)}
            />
          </section>
          <section className="card p-6">
            <h2 className="mb-3 text-[18px] font-bold">Payment method</h2>
            {isFree ? (
              <p className="text-[14px] text-stone-600">This order is free. Your downloads unlock immediately.</p>
            ) : providers.length ? (
              providers.map((p) => (
                <div key={p.id} className="flex items-start gap-3 rounded-xl border-2 border-ink p-4">
                  <Landmark className="mt-0.5 size-5" />
                  <div>
                    <b>{p.label} ({currency})</b>
                    <p className="text-[13.5px] text-stone-600">After placing your order you will see our bank details. Transfer the exact amount, then upload your receipt. We verify every payment against our bank record before unlocking downloads.</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-[14px] text-amber-900">
                <TriangleAlert className="mt-0.5 size-5 flex-none" />
                <div>
                  <b>Payments in {currency} are not available yet.</b>
                  <p className="mt-1">
                    {currency === "USD" ? "Please switch to MVR if your items are priced in MVR, or " : "Please "}
                    <Link href="/contact" className="underline">contact us</Link> and we will help you complete your purchase.
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <div className="card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[18px] font-bold">Order summary</h2>
              <form action={setCurrencyAction} className="flex gap-1 rounded-full border border-line p-1 text-[12px] font-semibold">
                {(["MVR", "USD"] as const).map((c) => (
                  <button key={c} name="currency" value={c} className={`rounded-full px-2.5 py-1 ${c === currency ? "bg-ink text-white" : "text-stone-500"}`}>{c}</button>
                ))}
              </form>
            </div>
            <ul className="space-y-2.5 text-[14px]">
              {priced.lines.map((l) => (
                <li key={l.product.id} className="flex justify-between gap-3"><span className="min-w-0 truncate">{l.product.name}</span><span className="flex-none">{l.unitPrice === 0 ? "Free" : formatMoney(l.lineTotal, currency)}</span></li>
              ))}
              {priced.unavailable.map((u) => (
                <li key={u.productId} className="text-[13px] text-amber-700">An item is unavailable: {u.reason} <Link href="/cart" className="underline">Review cart</Link></li>
              ))}
            </ul>
            <form className="mt-5 flex gap-2" action="/checkout">
              <input type="hidden" name="currency" value={currency} />
              <input name="code" defaultValue={code} placeholder="Discount code" aria-label="Discount code" className="input flex-1 uppercase" maxLength={40} />
              <button className="btn-ghost btn-sm">Apply</button>
            </form>
            {code && priced.discountError && <p className="mt-2 text-[13px] text-red-600">{priced.discountError}</p>}
            {priced.discount && <p className="mt-2 text-[13px] text-green-700">Code {priced.discount.code} applied{priced.discount.description ? ` — ${priced.discount.description}` : ""}.</p>}
            <div className="mt-5 space-y-2 border-t border-line pt-4 text-[14px]">
              <div className="flex justify-between"><span className="text-stone-500">Subtotal</span><span>{formatMoney(priced.subtotal, currency)}</span></div>
              {priced.discount && <div className="flex justify-between text-green-700"><span>Discount</span><span>−{formatMoney(priced.discount.amount, currency)}</span></div>}
              <div className="flex justify-between text-[18px] font-bold"><span>Total</span><span>{formatMoney(priced.total, currency)}</span></div>
            </div>
          </div>
          <p className="flex items-start gap-2 px-2 text-[12.5px] text-stone-500"><Lock className="mt-0.5 size-3.5 flex-none" />We never ask for card or banking passwords. Payment is by bank transfer to the account shown after you order.</p>
        </aside>
      </div>
    </div>
  );
}
