/**
 * Currency handling. OceanX stores prices separately per currency and never
 * converts between them implicitly. Amounts are kept as numbers with 2 dp and
 * arithmetic is done in integer cents to avoid floating-point drift.
 */

export const CURRENCIES = ["MVR", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

export function isCurrency(value: unknown): value is Currency {
  return value === "MVR" || value === "USD";
}

export function toCents(amount: number | string) {
  return Math.round(Number(amount) * 100);
}

export function fromCents(cents: number) {
  return Math.round(cents) / 100;
}

export function formatMoney(amount: number | string | null | undefined, currency: Currency) {
  if (amount === null || amount === undefined || amount === "") return "—";
  const value = Number(amount);
  const formatted = value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currency === "MVR" ? `MVR ${formatted}` : `US$ ${formatted}`;
}

export interface PricedProduct {
  price_mvr: number | null;
  price_usd: number | null;
  sale_price_mvr: number | null;
  sale_price_usd: number | null;
  sale_starts_at: string | null;
  sale_ends_at: string | null;
  is_free: boolean;
}

export function isSaleActive(p: Pick<PricedProduct, "sale_starts_at" | "sale_ends_at">, now = new Date()) {
  if (p.sale_starts_at && new Date(p.sale_starts_at) > now) return false;
  if (p.sale_ends_at && new Date(p.sale_ends_at) <= now) return false;
  return true;
}

/**
 * The price a customer pays in a currency, or null when the product is not
 * sold in that currency (no price configured — we never convert).
 */
export function effectivePrice(p: PricedProduct, currency: Currency, now = new Date()) {
  if (p.is_free) return { price: 0, regular: 0, onSale: false };
  const regular = currency === "MVR" ? p.price_mvr : p.price_usd;
  if (regular === null || regular === undefined) return null;
  const sale = currency === "MVR" ? p.sale_price_mvr : p.sale_price_usd;
  if (sale !== null && sale !== undefined && Number(sale) < Number(regular) && isSaleActive(p, now)) {
    return { price: Number(sale), regular: Number(regular), onSale: true };
  }
  return { price: Number(regular), regular: Number(regular), onSale: false };
}
