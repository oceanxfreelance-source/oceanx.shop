import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CircleCheck, Download, FileText, Lock, Star } from "lucide-react";
import { getCurrency, getProductBySlug, getRelatedProducts } from "@/lib/store/catalog";
import { getCurrentUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import { effectivePrice, formatMoney } from "@/lib/money";
import { formatBytes, formatDate } from "@/lib/utils";
import { Markdown } from "@/components/ui/markdown";
import { Price } from "@/components/store/price";
import { Gallery } from "@/components/store/gallery";
import { AddToCartButton } from "@/components/store/add-to-cart";
import { ProductCard } from "@/components/store/product-card";
import { ReviewForm } from "@/components/store/review-form";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getProductBySlug((await params).slug);
  if (!data) return {};
  const p = data.product;
  return { title: p.seo_title || p.name, description: p.seo_description || p.short_description || undefined, openGraph: { images: p.cover_image_url ? [p.cover_image_url] : [] } };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const data = await getProductBySlug(slug);
  if (!data) notFound();
  const { product: p, images, files, reviews, bundleItems } = data;
  const [currency, current] = await Promise.all([getCurrency(), getCurrentUser()]);
  const related = await getRelatedProducts(p.id, p.category_id);
  const price = effectivePrice(p, currency);
  const other = currency === "MVR" ? "USD" : "MVR";
  const otherPrice = effectivePrice(p, other);
  const category = p.product_categories as { slug: string; name: string } | null;

  let owned = false;
  let reviewed = false;
  if (current) {
    const svc = createServiceClient();
    const [{ data: perm }, { data: rev }] = await Promise.all([
      svc.from("download_permissions").select("id").eq("user_id", current.user.id).eq("product_id", p.id).is("revoked_at", null).limit(1),
      svc.from("product_reviews").select("id").eq("user_id", current.user.id).eq("product_id", p.id).limit(1),
    ]);
    owned = Boolean(perm?.length);
    reviewed = Boolean(rev?.length);
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.short_description,
    sku: p.sku,
    image: p.cover_image_url ?? undefined,
    ...(price ? { offers: { "@type": "Offer", price: price.price, priceCurrency: currency, availability: "https://schema.org/InStock" } } : {}),
    ...(p.rating_count > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: p.rating_avg, reviewCount: p.rating_count } } : {}),
  };

  return (
    <div className="wrap">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav className="py-5 text-[13px] text-stone-400" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-ink">Home</Link> / <Link href="/products" className="hover:text-ink">Products</Link>
        {category && <> / <Link href={`/categories/${category.slug}`} className="hover:text-ink">{category.name}</Link></>}
      </nav>

      <div className="grid gap-10 pb-14 lg:grid-cols-[1.1fr_.9fr] lg:gap-12">
        <Gallery name={p.name} images={images.map((i) => ({ id: i.id, url: i.url, alt: i.alt }))} formats={p.file_formats} />

        <div>
          <div className="flex flex-wrap gap-1.5">
            {p.file_formats.map((f) => <span key={f} className="rounded-md bg-accent-soft px-2 py-0.5 text-[10.5px] font-bold text-accent-strong uppercase">{f}</span>)}
            {p.product_type === "bundle" && <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[10.5px] font-bold text-violet-800 uppercase">Bundle</span>}
          </div>
          <h1 className="h-display mt-2.5 mb-3 text-[30px] leading-tight sm:text-[38px]">{p.name}</h1>
          {p.name_dv && <p className="dv -mt-1 mb-2 text-[17px] text-stone-600">{p.name_dv}</p>}
          <div className="flex items-center gap-2 text-[13.5px] text-stone-500">
            {p.rating_count > 0 && p.rating_avg ? <><Star className="size-4 fill-amber-400 text-amber-400" />{Number(p.rating_avg).toFixed(1)} · {p.rating_count} review{p.rating_count === 1 ? "" : "s"} ·</> : null}
            <span>SKU {p.sku}</span>{p.sales_count > 0 && <span>· {p.sales_count} sold</span>}
          </div>
          <p className="mt-4 text-[15.5px] leading-relaxed text-stone-600">{p.short_description}</p>

          <div className="my-6 rounded-[20px] border border-line bg-stone-50 p-[22px]">
            <div className="flex flex-wrap items-baseline gap-2">
              <Price product={p} currency={currency} size="lg" />
              {price?.onSale && price.regular > 0 && <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-[12px] font-bold text-green-700">Save {Math.round((1 - price.price / price.regular) * 100)}%</span>}
            </div>
            <p className="mt-1.5 text-[13px] text-stone-500">
              {otherPrice ? `Also available in ${other}: ${otherPrice.price === 0 ? "Free" : formatMoney(otherPrice.price, other)} (set separately — no conversion).` : `Sold in ${currency} only.`}
            </p>
            {owned ? (
              <Link href="/account/purchases" className="btn-accent mt-4 w-full py-3.5"><Download className="size-4" />You own this — go to downloads</Link>
            ) : price ? (
              <div className="mt-[18px] flex gap-2.5">
                <AddToCartButton productId={p.id} buyNow />
                <AddToCartButton productId={p.id} />
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-white p-3 text-[13.5px] text-stone-600">Not sold in {currency}. Switch currency at the top of the page{otherPrice ? ` to buy in ${other}` : ""}.</p>
            )}
            <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-stone-500"><Lock className="size-3.5" />Pay by bank transfer. Downloads unlock as soon as we verify your payment.</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Fact label="Formats" value={p.file_formats.map((f) => f.toUpperCase()).join(", ") || "—"} />
            <Fact label="Download size" value={formatBytes(p.total_file_size)} />
            <Fact label="Downloads" value={`${p.download_limit} per purchase`} />
            <Fact label="Access" value={`${p.download_expiry_days} days after payment`} />
            <Fact label="Version" value={p.version} />
            <Fact label="Updated" value={formatDate(p.updated_at)} />
          </div>
        </div>
      </div>

      <div className="grid gap-12 border-t border-line py-12 lg:grid-cols-[1.4fr_.6fr]">
        <div className="space-y-12">
          <section id="description">
            <h2 className="mb-4 text-[22px] font-bold tracking-tight">About this product</h2>
            <Markdown text={p.description} />
            {p.description_dv && (
              <details className="mt-4 rounded-xl border border-line p-4">
                <summary className="cursor-pointer text-[14px] font-semibold">ދިވެހި (Dhivehi)</summary>
                <Markdown text={p.description_dv} className="prose-ox dv mt-3" />
              </details>
            )}
          </section>

          {bundleItems.length > 0 && (
            <section>
              <h2 className="mb-4 text-[22px] font-bold tracking-tight">Included in this bundle</h2>
              <ul className="grid gap-2 sm:grid-cols-2">
                {bundleItems.filter((b) => b.products).map((b) => (
                  <li key={b.products!.slug} className="card flex items-center gap-2 p-3 text-[14px]"><CircleCheck className="size-4 text-accent" />{b.products!.status === "published" ? <Link href={`/products/${b.products!.slug}`} className="hover:underline">{b.products!.name}</Link> : b.products!.name}</li>
                ))}
              </ul>
            </section>
          )}

          <section id="included">
            <h2 className="mb-4 text-[22px] font-bold tracking-tight">What&apos;s included</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {files.map((f) => (
                <div key={f.file_name} className="card flex items-center gap-3 p-4">
                  <span className="grid size-10 place-items-center rounded-lg bg-stone-100"><FileText className="size-5 text-stone-600" /></span>
                  <span className="min-w-0"><b className="block truncate text-[14px]">{f.file_name}</b><small className="text-stone-500">{f.file_format.toUpperCase()} · {formatBytes(f.size_bytes)}</small></span>
                </div>
              ))}
            </div>
          </section>

          {p.instructions && (
            <section id="instructions">
              <h2 className="mb-4 text-[22px] font-bold tracking-tight">How to use</h2>
              <Markdown text={p.instructions} />
            </section>
          )}

          <section id="reviews">
            <h2 className="mb-4 text-[22px] font-bold tracking-tight">Reviews</h2>
            {reviews.length ? (
              <div className="space-y-4">
                {reviews.map((r) => (
                  <div key={r.id} className="border-b border-line pb-4">
                    <div className="flex gap-0.5">{Array.from({ length: 5 }, (_, i) => <Star key={i} className={`size-4 ${i < r.rating ? "fill-amber-400 text-amber-400" : "text-stone-200"}`} />)}</div>
                    {r.title && <b className="mt-2 block">{r.title}</b>}
                    <p className="mt-1 text-[14.5px] text-stone-600">{r.body}</p>
                    <small className="text-stone-400">{(r.profiles as { full_name: string | null } | null)?.full_name ?? "Verified customer"} · {formatDate(r.created_at)} · Verified purchase</small>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-stone-500">No reviews yet.</p>
            )}
            {owned && !reviewed && <div className="mt-6"><ReviewForm productId={p.id} /></div>}
          </section>
        </div>
        <aside className="space-y-4 text-[14px]">
          <div className="card p-5">
            <b className="block">License</b>
            <p className="mt-1.5 leading-relaxed text-stone-600">{p.license_info ?? "Personal and business use. Redistribution is not permitted."}</p>
          </div>
          <div className="card p-5">
            <b className="block">How buying works</b>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-stone-600">
              <li>Place your order and transfer the amount to our bank account.</li>
              <li>Upload your transfer receipt on the order page.</li>
              <li>We verify the payment and your downloads unlock in My Purchases.</li>
            </ol>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="border-t border-line py-12">
          <h2 className="mb-6 text-[24px] font-bold tracking-tight">You may also like</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">{related.map((r) => <ProductCard key={r.id} product={r} currency={currency} />)}</div>
        </section>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return <div className="rounded-[14px] border border-line px-3.5 py-3 text-[13px] text-stone-500">{label}<b className="mt-0.5 block text-[14px] text-ink">{value}</b></div>;
}
