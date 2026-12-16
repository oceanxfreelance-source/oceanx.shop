import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, ShoppingBag, Trash2, TriangleAlert } from "lucide-react";
import { getCartProductIds, mergeGuestCart } from "@/lib/store/cart";
import { getCurrency } from "@/lib/store/catalog";
import { getCurrentUser } from "@/lib/auth";
import { priceCart } from "@/lib/commerce/pricing";
import { formatMoney } from "@/lib/money";
import { createServiceClient } from "@/lib/supabase/admin";
import { removeFromCartAction } from "../actions";
import { ProductCover } from "@/components/store/product-cover";

export const metadata: Metadata = { title: "Your cart" };

export default async function CartPage() {
  const current = await getCurrentUser();
  if (current) await mergeGuestCart(current.user.id);
  const [ids, currency] = await Promise.all([getCartProductIds(), getCurrency()]);
  const priced = await priceCart(ids.map((productId) => ({ productId, quantity: 1 })), currency, null, current?.user.id);
  const names = new Map<string, string>();
  if (priced.unavailable.length) {
    const { data } = await createServiceClient().from("products").select("id, name").in("id", priced.unavailable.map((u) => u.productId));
    data?.forEach((p) => names.set(p.id, p.name));
  }

  if (!ids.length) {
    return (
      <div className="wrap py-24 text-center">
        <ShoppingBag className="mx-auto size-10 text-stone-300" />
        <h1 className="h-display mt-4 text-[32px]">Your cart is empty</h1>
        <p className="mt-2 text-stone-500">Find a template, tracker or guide to get started.</p>
        <Link href="/products" className="btn mt-6">Browse products <ArrowRight className="size-4" /></Link>
      </div>
    );
  }

  return (
    <div className="wrap py-10">
      <h1 className="h-display mb-8 text-[34px]">Your cart</h1>
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          {priced.lines.map((l) => (
            <div key={l.product.id} className="card flex items-center gap-4 p-3.5">
              <Link href={`/products/${l.product.slug}`} className="w-24 flex-none overflow-hidden rounded-xl sm:w-28">
                <ProductCover name={l.product.name} url={l.product.cover_image_url} formats={[]} />
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/products/${l.product.slug}`} className="block font-semibold hover:underline">{l.product.name}</Link>
                <small className="text-stone-500">SKU {l.product.sku} · Digital download</small>
              </div>
              <div className="text-right">
                <b className="block">{l.unitPrice === 0 ? "Free" : formatMoney(l.unitPrice, currency)}</b>
                {l.onSale && <s className="text-[12px] text-stone-400">{formatMoney(l.regularPrice, currency)}</s>}
              </div>
              <form action={removeFromCartAction}>
                <input type="hidden" name="productId" value={l.product.id} />
                <button className="grid size-9 place-items-center rounded-full text-stone-400 hover:bg-stone-100 hover:text-red-600" aria-label={`Remove ${l.product.name}`}><Trash2 className="size-4" /></button>
              </form>
            </div>
          ))}
          {priced.unavailable.map((u) => (
            <div key={u.productId} className="card flex items-center gap-3 border-amber-200 bg-amber-50 p-4 text-[14px]">
              <TriangleAlert className="size-5 flex-none text-amber-600" />
              <div className="flex-1"><b>{names.get(u.productId) ?? "Product"}</b><p className="text-amber-800">{u.reason}</p></div>
              <form action={removeFromCartAction}>
                <input type="hidden" name="productId" value={u.productId} />
                <button className="btn-ghost btn-sm">Remove</button>
              </form>
            </div>
          ))}
        </div>
        <aside className="card h-fit p-6">
          <h2 className="mb-4 text-[18px] font-bold">Summary</h2>
          <div className="flex justify-between text-[14.5px]"><span className="text-stone-500">Items</span><span>{priced.lines.length}</span></div>
          <div className="mt-2 flex justify-between text-[14.5px]"><span className="text-stone-500">Subtotal</span><b>{formatMoney(priced.subtotal, currency)}</b></div>
          <p className="mt-3 text-[12.5px] text-stone-500">Discount codes can be applied at checkout. Prices are in {currency}; switch currency at the top of the page.</p>
          {priced.unavailable.length > 0 && <p className="mt-3 text-[13px] text-amber-700">Remove unavailable items to continue.</p>}
          {priced.lines.length > 0 && priced.unavailable.length === 0 ? (
            <Link href="/checkout" className="btn mt-5 w-full py-3.5">Checkout <ArrowRight className="size-4" /></Link>
          ) : (
            <span className="btn mt-5 w-full cursor-not-allowed py-3.5 opacity-40" aria-disabled>Checkout</span>
          )}
          <Link href="/products" className="mt-3 block text-center text-[13.5px] text-stone-500 hover:text-ink">Continue shopping</Link>
        </aside>
      </div>
    </div>
  );
}
