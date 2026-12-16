import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { effectivePrice, fromCents, toCents, type Currency } from "@/lib/money";
import type { Tables } from "@/lib/supabase/database.types";

export interface CartLineInput {
  productId: string;
  quantity: number;
}

export interface PricedLine {
  product: Pick<Tables<"products">, "id" | "name" | "sku" | "slug" | "cover_image_url" | "is_free">;
  quantity: number;
  unitPrice: number;
  regularPrice: number;
  onSale: boolean;
  lineTotal: number;
}

export interface PricedCart {
  currency: Currency;
  lines: PricedLine[];
  unavailable: { productId: string; reason: string }[];
  subtotal: number;
  discount: { codeId: string; code: string; amount: number; description: string | null } | null;
  discountError: string | null;
  total: number;
}

/**
 * Prices a cart entirely server-side from the database. Client-supplied
 * prices are never trusted. Products without a price in the chosen currency
 * are reported as unavailable (we never convert currencies).
 */
export async function priceCart(
  items: CartLineInput[],
  currency: Currency,
  discountCode?: string | null,
  userId?: string | null,
): Promise<PricedCart> {
  const supabase = createServiceClient();
  const merged = new Map<string, number>();
  for (const item of items.slice(0, 50)) {
    if (!/^[0-9a-f-]{36}$/i.test(item.productId)) continue;
    const qty = Math.min(Math.max(Math.floor(item.quantity || 1), 1), 20);
    merged.set(item.productId, Math.min((merged.get(item.productId) ?? 0) + qty, 20));
  }

  const ids = [...merged.keys()];
  const { data: products } = ids.length
    ? await supabase
        .from("products")
        .select("id, name, sku, slug, cover_image_url, status, is_free, price_mvr, price_usd, sale_price_mvr, sale_price_usd, sale_starts_at, sale_ends_at")
        .in("id", ids)
    : { data: [] };

  const lines: PricedLine[] = [];
  const unavailable: PricedCart["unavailable"] = [];
  for (const id of ids) {
    const product = products?.find((p) => p.id === id);
    if (!product || product.status !== "published") {
      unavailable.push({ productId: id, reason: "This product is no longer available." });
      continue;
    }
    const price = effectivePrice(product, currency);
    if (!price) {
      unavailable.push({ productId: id, reason: `Not available for purchase in ${currency}.` });
      continue;
    }
    const quantity = merged.get(id)!;
    lines.push({
      product: { id: product.id, name: product.name, sku: product.sku, slug: product.slug, cover_image_url: product.cover_image_url, is_free: product.is_free },
      quantity,
      unitPrice: price.price,
      regularPrice: price.regular,
      onSale: price.onSale,
      lineTotal: fromCents(toCents(price.price) * quantity),
    });
  }

  const subtotalCents = lines.reduce((sum, l) => sum + toCents(l.lineTotal), 0);
  let discount: PricedCart["discount"] = null;
  let discountError: string | null = null;

  if (discountCode && discountCode.trim()) {
    const result = await evaluateDiscount(discountCode.trim(), currency, lines, subtotalCents, userId ?? null);
    if ("error" in result) discountError = result.error;
    else discount = result;
  }

  const discountCents = discount ? toCents(discount.amount) : 0;
  return {
    currency,
    lines,
    unavailable,
    subtotal: fromCents(subtotalCents),
    discount,
    discountError,
    total: fromCents(Math.max(subtotalCents - discountCents, 0)),
  };
}

async function evaluateDiscount(
  code: string,
  currency: Currency,
  lines: PricedLine[],
  subtotalCents: number,
  userId: string | null,
): Promise<{ codeId: string; code: string; amount: number; description: string | null } | { error: string }> {
  const supabase = createServiceClient();
  const { data: dc } = await supabase.from("discount_codes").select("*").ilike("code", code).maybeSingle();
  const now = new Date();
  if (!dc || !dc.is_active) return { error: "This discount code is not valid." };
  if (dc.starts_at && new Date(dc.starts_at) > now) return { error: "This discount code is not active yet." };
  if (dc.ends_at && new Date(dc.ends_at) <= now) return { error: "This discount code has expired." };
  if (dc.max_uses !== null && dc.uses_count >= dc.max_uses) return { error: "This discount code has reached its usage limit." };
  if (dc.discount_type === "fixed" && dc.currency !== currency) {
    return { error: `This code can only be used for ${dc.currency} orders.` };
  }

  if (dc.per_customer_limit && userId) {
    const { count } = await supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("discount_code_id", dc.id)
      .in("status", ["paid", "pending_payment", "payment_review"]);
    if ((count ?? 0) >= dc.per_customer_limit) return { error: "You have already used this discount code." };
  }

  const eligibleCents = dc.product_ids?.length
    ? lines.filter((l) => dc.product_ids!.includes(l.product.id)).reduce((s, l) => s + toCents(l.lineTotal), 0)
    : subtotalCents;
  if (eligibleCents === 0) return { error: "This code does not apply to the items in your cart." };

  if (dc.min_order_amount !== null && subtotalCents < toCents(dc.min_order_amount)) {
    if (dc.discount_type === "fixed" || !dc.currency || dc.currency === currency) {
      return { error: `Minimum order for this code is ${dc.min_order_amount} ${dc.currency ?? currency}.` };
    }
  }

  const amountCents =
    dc.discount_type === "percent"
      ? Math.round((eligibleCents * Number(dc.value)) / 100)
      : Math.min(toCents(dc.value), eligibleCents);

  return { codeId: dc.id, code: dc.code, amount: fromCents(amountCents), description: dc.description };
}
