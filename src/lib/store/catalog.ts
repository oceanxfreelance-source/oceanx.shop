import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createServiceClient } from "@/lib/supabase/admin";
import { isCurrency, type Currency } from "@/lib/money";
import type { Tables } from "@/lib/supabase/database.types";

/**
 * Public catalogue reads. Only published products and active categories are
 * returned (the service client is used for speed; every query filters on
 * status, mirroring the RLS public-read policies).
 */

export const CURRENCY_COOKIE = "ox_cur";

export const getCurrency = cache(async (): Promise<Currency> => {
  const v = (await cookies()).get(CURRENCY_COOKIE)?.value;
  return isCurrency(v) ? v : "MVR";
});

export type CatalogProduct = Pick<
  Tables<"products">,
  | "id" | "slug" | "name" | "short_description" | "price_mvr" | "price_usd" | "sale_price_mvr" | "sale_price_usd" | "sale_starts_at" | "sale_ends_at"
  | "is_free" | "is_featured" | "is_bestseller" | "cover_image_url" | "file_formats" | "rating_avg" | "rating_count" | "sales_count" | "product_type" | "published_at"
> & { product_categories: { slug: string; name: string } | null };

const CARD_FIELDS =
  "id, slug, name, short_description, price_mvr, price_usd, sale_price_mvr, sale_price_usd, sale_starts_at, sale_ends_at, is_free, is_featured, is_bestseller, cover_image_url, file_formats, rating_avg, rating_count, sales_count, product_type, published_at, product_categories(slug, name)";

export type SortKey = "newest" | "popular" | "price_asc" | "price_desc" | "rating";

export async function listProducts(opts: {
  category?: string | null;
  categories?: string[];
  search?: string | null;
  sort?: SortKey;
  featured?: boolean;
  bestseller?: boolean;
  free?: boolean;
  bundles?: boolean;
  onSale?: boolean;
  limit?: number;
  offset?: number;
  currency?: Currency;
  _fallback?: boolean;
  _ids?: string[];
}): Promise<{ products: CatalogProduct[]; total: number }> {
  const supabase = createServiceClient();
  let q = supabase.from("products").select(CARD_FIELDS, { count: "exact" }).eq("status", "published");
  if (opts.category) {
    const { data: cat } = await supabase.from("product_categories").select("id").eq("slug", opts.category).eq("is_active", true).maybeSingle();
    if (!cat) return { products: [] as CatalogProduct[], total: 0 };
    q = q.eq("category_id", cat.id);
  }
  if (opts.search?.trim()) q = q.textSearch("search_vector", opts.search.trim().slice(0, 100), { type: "websearch", config: "simple" });
  if (opts._ids) q = q.in("id", opts._ids);
  if (opts.categories?.length) {
    const { data: cats } = await supabase.from("product_categories").select("id").in("slug", opts.categories).eq("is_active", true);
    if (!cats?.length) return { products: [], total: 0 };
    q = q.in("category_id", cats.map((c) => c.id));
  }
  if (opts.featured) q = q.eq("is_featured", true);
  if (opts.bestseller) q = q.or("is_bestseller.eq.true,sales_count.gt.0");
  if (opts.free) q = q.eq("is_free", true);
  if (opts.bundles) q = q.eq("product_type", "bundle");
  if (opts.onSale) q = q.or("sale_price_mvr.not.is.null,sale_price_usd.not.is.null");
  const priceCol = opts.currency === "USD" ? "price_usd" : "price_mvr";
  switch (opts.sort ?? "newest") {
    case "popular": q = q.order("sales_count", { ascending: false }).order("published_at", { ascending: false }); break;
    case "price_asc": q = q.order(priceCol, { ascending: true, nullsFirst: false }); break;
    case "price_desc": q = q.order(priceCol, { ascending: false, nullsFirst: false }); break;
    case "rating": q = q.order("rating_avg", { ascending: false, nullsFirst: false }); break;
    default: q = q.order("published_at", { ascending: false, nullsFirst: false });
  }
  const limit = opts.limit ?? 24;
  const offset = opts.offset ?? 0;
  const { data, count, error } = await q.range(offset, offset + limit - 1);
  if (error) {
    console.error("listProducts", error.message);
    return { products: [] as CatalogProduct[], total: 0 };
  }
  // Word search misses partial words ("guest" vs "guesthouse"): fall back to a substring match.
  if (!count && opts.search?.trim() && !opts._fallback) {
    const term = opts.search.trim().slice(0, 60).replace(/[%_,()]/g, " ");
    const { data: ids } = await supabase.from("products").select("id").eq("status", "published").or(`name.ilike.%${term}%,short_description.ilike.%${term}%`).limit(200);
    if (ids?.length) {
      const fb = await listProducts({ ...opts, search: null, _fallback: true, _ids: ids.map((r) => r.id) });
      return fb;
    }
  }
  return { products: (data ?? []) as unknown as CatalogProduct[], total: count ?? 0 };
}

export const getCategories = cache(async () => {
  const supabase = createServiceClient();
  const [{ data: cats }, { data: counts }] = await Promise.all([
    supabase.from("product_categories").select("*").eq("is_active", true).order("sort_order"),
    supabase.from("products").select("category_id").eq("status", "published"),
  ]);
  const tally = new Map<string, number>();
  for (const p of counts ?? []) if (p.category_id) tally.set(p.category_id, (tally.get(p.category_id) ?? 0) + 1);
  return (cats ?? []).map((c) => ({ ...c, productCount: tally.get(c.id) ?? 0 }));
});

export async function getProductBySlug(slug: string) {
  const supabase = createServiceClient();
  const { data: product } = await supabase
    .from("products")
    .select("*, product_categories(slug, name, name_dv)")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (!product) return null;
  const [{ data: images }, { data: files }, { data: reviews }, { data: bundle }] = await Promise.all([
    supabase.from("product_images").select("id, url, kind, alt, sort_order").eq("product_id", product.id).order("sort_order"),
    supabase.from("product_files").select("file_name, file_format, size_bytes").eq("product_id", product.id).eq("is_active", true).order("sort_order"),
    supabase.from("product_reviews").select("id, rating, title, body, created_at, profiles(full_name)").eq("product_id", product.id).eq("status", "approved").order("created_at", { ascending: false }).limit(20),
    product.product_type === "bundle"
      ? supabase.from("product_bundle_items").select("products(slug, name, cover_image_url, status)").eq("bundle_product_id", product.id).order("sort_order")
      : Promise.resolve({ data: null }),
  ]);
  return { product, images: images ?? [], files: files ?? [], reviews: reviews ?? [], bundleItems: (bundle ?? []) as { products: { slug: string; name: string; cover_image_url: string | null; status: string } | null }[] };
}

export async function getRelatedProducts(productId: string, categoryId: string | null, limit = 4) {
  const supabase = createServiceClient();
  let q = supabase.from("products").select(CARD_FIELDS).eq("status", "published").neq("id", productId).order("sales_count", { ascending: false }).limit(limit);
  if (categoryId) q = q.eq("category_id", categoryId);
  const { data } = await q;
  return (data ?? []) as unknown as CatalogProduct[];
}

export async function getProductsByIds(ids: string[]) {
  if (!ids.length) return [] as CatalogProduct[];
  const { data } = await createServiceClient().from("products").select(CARD_FIELDS).in("id", ids).eq("status", "published");
  return (data ?? []) as unknown as CatalogProduct[];
}

/** Real store stats for public trust signals (never invented). */
export const getPublicStats = cache(async () => {
  const supabase = createServiceClient();
  const [{ count: products }, { data: rated }] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase.from("product_reviews").select("rating").eq("status", "approved"),
  ]);
  const reviews = rated?.length ?? 0;
  const avg = reviews ? (rated ?? []).reduce((s, r) => s + r.rating, 0) / reviews : null;
  return { products: products ?? 0, reviews, avgRating: avg };
});

export async function getFeaturedReviews(limit = 6) {
  const { data } = await createServiceClient()
    .from("product_reviews")
    .select("id, rating, title, body, created_at, profiles(full_name), products!inner(name, slug, status)")
    .eq("status", "approved")
    .eq("products.status", "published")
    .gte("rating", 4)
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}
