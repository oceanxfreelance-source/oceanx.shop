import { describe, expect, it } from "vitest";
import { effectivePrice, formatMoney, fromCents, isCurrency, isSaleActive, toCents, type PricedProduct } from "@/lib/money";

const base: PricedProduct = { price_mvr: 299, price_usd: 19.5, sale_price_mvr: null, sale_price_usd: null, sale_starts_at: null, sale_ends_at: null, is_free: false };

describe("money", () => {
  it("does integer-cent arithmetic without float drift", () => {
    expect(toCents(0.1) + toCents(0.2)).toBe(30);
    expect(fromCents(toCents("19.99") * 3)).toBe(59.97);
  });
  it("formats each currency distinctly", () => {
    expect(formatMoney(1234.5, "MVR")).toBe("MVR 1,234.50");
    expect(formatMoney("7", "USD")).toBe("US$ 7.00");
    expect(formatMoney(null, "USD")).toBe("—");
  });
  it("validates currency codes", () => {
    expect(isCurrency("MVR")).toBe(true);
    expect(isCurrency("EUR")).toBe(false);
  });
});

describe("effectivePrice", () => {
  it("never converts: a missing currency price means not sold in that currency", () => {
    expect(effectivePrice({ ...base, price_usd: null }, "USD")).toBeNull();
    expect(effectivePrice({ ...base, price_usd: null }, "MVR")?.price).toBe(299);
  });
  it("applies an active sale only when lower than regular", () => {
    expect(effectivePrice({ ...base, sale_price_mvr: 199 }, "MVR")).toEqual({ price: 199, regular: 299, onSale: true });
    expect(effectivePrice({ ...base, sale_price_mvr: 399 }, "MVR")?.onSale).toBe(false);
  });
  it("respects the sale window", () => {
    const now = new Date("2026-06-15T00:00:00Z");
    expect(isSaleActive({ sale_starts_at: "2026-07-01T00:00:00Z", sale_ends_at: null }, now)).toBe(false);
    expect(isSaleActive({ sale_starts_at: null, sale_ends_at: "2026-06-01T00:00:00Z" }, now)).toBe(false);
    expect(isSaleActive({ sale_starts_at: "2026-06-01T00:00:00Z", sale_ends_at: "2026-07-01T00:00:00Z" }, now)).toBe(true);
  });
  it("free products cost zero in both currencies", () => {
    expect(effectivePrice({ ...base, is_free: true, price_usd: null }, "USD")?.price).toBe(0);
  });
});
