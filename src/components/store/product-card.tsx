import Link from "next/link";
import { Star } from "lucide-react";
import type { CatalogProduct } from "@/lib/store/catalog";
import type { Currency } from "@/lib/money";
import { effectivePrice } from "@/lib/money";
import { Price } from "./price";
import { ProductCover } from "./product-cover";
import { AddToCartButton } from "./add-to-cart";

export function ProductCard({ product, currency }: { product: CatalogProduct; currency: Currency }) {
  const p = effectivePrice(product, currency);
  return (
    <div className="group card relative overflow-hidden transition hover:-translate-y-0.5 hover:shadow-[0_24px_50px_-24px_rgba(0,0,0,0.25)]">
      <Link href={`/products/${product.slug}`} className="block aspect-[4/3] overflow-hidden bg-stone-100">
        <ProductCover name={product.name} url={product.cover_image_url} formats={product.file_formats} className="transition duration-300 group-hover:scale-[1.02]" />
      </Link>
      {p?.onSale && <span className="absolute top-3 right-3 rounded-full bg-white px-2.5 py-1 text-[10.5px] font-bold">Sale</span>}
      {!p?.onSale && product.is_bestseller && <span className="absolute top-3 right-3 rounded-full bg-white px-2.5 py-1 text-[10.5px] font-bold">Best seller</span>}
      <div className="px-4 pt-3.5 pb-4">
        <div className="text-[11.5px] font-semibold tracking-[0.06em] text-stone-400 uppercase">{product.product_categories?.name ?? (product.product_type === "bundle" ? "Bundle" : "Digital product")}</div>
        <Link href={`/products/${product.slug}`} className="mt-1 mb-2.5 line-clamp-2 block min-h-[2.6em] text-[15px] leading-snug font-semibold tracking-[-0.01em]">{product.name}</Link>
        <div className="flex items-center justify-between gap-2">
          <Price product={product} currency={currency} />
          {p && <AddToCartButton productId={product.id} compact />}
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-stone-100 pt-3 text-[12.5px] text-stone-500">
          <span>{product.file_formats.map((f) => f.toUpperCase()).join(" · ") || "Digital download"}</span>
          {product.rating_count > 0 && product.rating_avg ? (
            <span className="flex items-center gap-1"><Star className="size-3.5 fill-amber-400 text-amber-400" />{Number(product.rating_avg).toFixed(1)} ({product.rating_count})</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
