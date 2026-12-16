import Link from "next/link";
import { getCategories, getCurrency, listProducts, type SortKey } from "@/lib/store/catalog";
import { ProductCard } from "./product-card";
import { cn } from "@/lib/utils";

const SORTS: [SortKey, string][] = [["newest", "Newest"], ["popular", "Most popular"], ["price_asc", "Price: low to high"], ["price_desc", "Price: high to low"], ["rating", "Top rated"]];
const TYPES: [string, string][] = [["", "All"], ["bundles", "Bundles"], ["free", "Free"], ["sale", "On sale"]];
const PAGE = 24;

export async function ProductGridPage({ title, subtitle, basePath, params, category }: {
  title: string;
  subtitle?: string | null;
  basePath: string;
  params: Record<string, string | string[] | undefined>;
  category?: string;
}) {
  const one = (k: string) => (Array.isArray(params[k]) ? params[k]![0] : params[k]) ?? "";
  const sort = (SORTS.find(([k]) => k === one("sort"))?.[0] ?? "newest") as SortKey;
  const type = one("type");
  const q = one("q").slice(0, 100);
  const page = Math.max(1, Number(one("page")) || 1);
  const currency = await getCurrency();
  const [{ products, total }, cats] = await Promise.all([
    listProducts({ category, search: q || null, sort, currency, bundles: type === "bundles", free: type === "free", onSale: type === "sale", limit: PAGE, offset: (page - 1) * PAGE }),
    getCategories(),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const href = (patch: Record<string, string | number>) => {
    const sp = new URLSearchParams();
    const merged = { sort, type, q, page: 1, ...patch } as Record<string, string | number>;
    for (const [k, v] of Object.entries(merged)) if (v && !(k === "page" && v === 1) && !(k === "sort" && v === "newest")) sp.set(k, String(v));
    const s = sp.toString();
    return s ? `${basePath}?${s}` : basePath;
  };

  return (
    <div className="wrap pb-16">
      <div className="pt-9 pb-6">
        <h1 className="h-display text-[32px] sm:text-[36px]">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-stone-500">{subtitle}</p>}
      </div>
      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <aside className="space-y-6 text-[14px]">
          <form action={basePath} className="flex gap-2">
            <input name="q" defaultValue={q} placeholder="Search…" className="input" aria-label="Search" />
            {type && <input type="hidden" name="type" value={type} />}
          </form>
          <div>
            <h3 className="mb-2 text-[12px] font-semibold tracking-wide text-stone-400 uppercase">Categories</h3>
            <ul className="space-y-0.5">
              <li><Link href="/products" className={cn("block rounded-lg px-2.5 py-1.5 hover:bg-stone-50", !category && "bg-stone-100 font-semibold")}>All products</Link></li>
              {cats.map((c) => (
                <li key={c.id}><Link href={`/categories/${c.slug}`} className={cn("flex justify-between rounded-lg px-2.5 py-1.5 hover:bg-stone-50", category === c.slug && "bg-stone-100 font-semibold")}><span>{c.name}</span><span className="text-stone-400">{c.productCount}</span></Link></li>
              ))}
            </ul>
          </div>
        </aside>
        <div>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {TYPES.map(([k, label]) => (
                <Link key={k} href={href({ type: k })} className={cn("rounded-full border px-3.5 py-1.5 text-[13px] font-medium", type === k ? "border-ink bg-ink text-white" : "border-stone-200 hover:bg-stone-50")}>{label}</Link>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
              <span className="text-stone-500">{total} product{total === 1 ? "" : "s"} · Sort:</span>
              {SORTS.map(([k, label]) => (
                <Link key={k} href={href({ sort: k })} className={cn("rounded-full px-2.5 py-1", sort === k ? "bg-stone-100 font-semibold" : "text-stone-500 hover:text-ink")}>{label}</Link>
              ))}
            </div>
          </div>
          {products.length ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">{products.map((p) => <ProductCard key={p.id} product={p} currency={currency} />)}</div>
          ) : (
            <div className="rounded-2xl border border-dashed border-stone-200 p-12 text-center text-stone-500">
              <p className="font-semibold text-ink">No products found</p>
              <p className="mt-1 text-[14px]">{q ? `Nothing matches “${q}”. Try another word.` : "New products are on the way. Check back soon."}</p>
              <Link href="/products" className="btn-ghost mt-5">Browse all products</Link>
            </div>
          )}
          {pages > 1 && (
            <nav className="mt-8 flex justify-center gap-1.5" aria-label="Pagination">
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <Link key={n} href={href({ page: n })} className={cn("grid size-9 place-items-center rounded-full text-[13px]", n === page ? "bg-ink text-white" : "border border-stone-200")}>{n}</Link>
              ))}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
