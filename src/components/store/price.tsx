import { effectivePrice, formatMoney, type Currency, type PricedProduct } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Price in the shopper's currency. Never converts: shows "Not available in X" instead. */
export function Price({ product, currency, size = "md", className }: { product: PricedProduct; currency: Currency; size?: "md" | "lg"; className?: string }) {
  const p = effectivePrice(product, currency);
  if (!p) {
    const other = currency === "MVR" ? "USD" : "MVR";
    const alt = effectivePrice(product, other);
    return <span className={cn("text-[13px] font-medium text-stone-500", className)}>{alt ? `Priced in ${other} only` : "Price coming soon"}</span>;
  }
  if (p.price === 0) return <span className={cn("font-bold text-green-700", size === "lg" && "text-[34px] tracking-[-0.03em]", className)}>Free</span>;
  return (
    <span className={cn("flex items-baseline gap-2 font-bold", size === "lg" && "text-[34px] font-extrabold tracking-[-0.03em]", className)}>
      {formatMoney(p.price, currency)}
      {p.onSale && <s className={cn("font-medium text-stone-400", size === "lg" ? "text-[18px]" : "text-[13px]")}>{formatMoney(p.regular, currency)}</s>}
    </span>
  );
}
