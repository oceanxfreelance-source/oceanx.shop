import Link from "next/link";
import { ArrowRight, Languages, MessageCircle, Search, ShieldCheck, Star, Zap, Download } from "lucide-react";
import { getHomepageSections, type HomepageSection } from "@/lib/settings";
import { getCategories, getCurrency, getFeaturedReviews, getPublicStats, listProducts, type CatalogProduct } from "@/lib/store/catalog";
import { ProductCard } from "@/components/store/product-card";
import { ProductCover } from "@/components/store/product-cover";
import { CategoryIcon } from "@/components/ui/icon";
import { NewsletterForm } from "@/components/store/newsletter-form";
import type { Currency } from "@/lib/money";

export default async function HomePage() {
  const [sections, currency] = await Promise.all([getHomepageSections(), getCurrency()]);
  const enabled = sections.filter((s) => s.enabled);
  const rendered = await Promise.all(enabled.map((s) => renderSection(s, currency)));
  return <>{rendered}</>;
}

async function renderSection(s: HomepageSection, currency: Currency) {
  switch (s.key) {
    case "hero": return <Hero key="hero" section={s} />;
    case "search": return null; // the search box is part of the hero
    case "featured": return <ProductRow key={s.key} section={s} currency={currency} query={{ featured: true, limit: 4 }} href="/products?sort=newest" />;
    case "popular": return <ProductRow key={s.key} section={s} currency={currency} query={{ sort: "popular", limit: 4 }} href="/products?sort=popular" requireSales />;
    case "bestsellers": return <ProductRow key={s.key} section={s} currency={currency} query={{ bestseller: true, sort: "popular", limit: 4 }} href="/products?sort=popular" />;
    case "business":
    case "productivity":
    case "creative": return <ProductRow key={s.key} section={s} currency={currency} query={{ categories: s.categories ?? [], limit: 4, sort: "popular" }} href={`/categories/${s.categories?.[0] ?? ""}`} />;
    case "categories": return <Categories key="categories" section={s} />;
    case "why": return <Why key="why" section={s} />;
    case "reviews": return <Reviews key="reviews" section={s} />;
    case "newsletter": return <Newsletter key="newsletter" section={s} />;
  }
}

async function Hero({ section }: { section: HomepageSection }) {
  const [{ products }, stats] = await Promise.all([listProducts({ sort: "popular", limit: 3 }), getPublicStats()]);
  const title = section.title ?? "Smart Digital Products. Instant Access.";
  const [first, ...rest] = title.split(". ");
  return (
    <section className="hero-bg pt-12 pb-14 sm:pt-[76px] sm:pb-16">
      <div className="wrap grid items-center gap-14 lg:grid-cols-[1.05fr_.95fr]">
        <div>
          <span className="eyebrow"><b className="size-[7px] rounded-full bg-cyan-500" />Made for the Maldives · Prices in MVR &amp; USD</span>
          <h1 className="h-display my-5 text-[40px] leading-[1.02] sm:text-[60px]">
            {rest.length ? <>{first}.<br /><em className="text-gradient not-italic">{rest.join(". ")}</em></> : title}
          </h1>
          <p className="max-w-[520px] text-[18px] leading-relaxed text-stone-600">{section.subtitle}</p>
          <form action="/search" className="mt-7 flex max-w-[540px] items-center gap-3 rounded-2xl border border-stone-200 bg-white py-2 pr-2 pl-[18px] shadow-[0_10px_30px_-12px_rgba(0,0,0,0.12)]">
            <Search className="size-[18px] flex-none text-stone-400" />
            <input name="q" placeholder="Search templates, planners, trackers…" className="min-w-0 flex-1 border-0 bg-transparent text-[15px] outline-none" aria-label="Search products" />
            <button className="btn">Search</button>
          </form>
          <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-[13.5px] text-stone-600">
            <span className="flex items-center gap-2"><ShieldCheck className="size-4 text-accent" />Secure downloads</span>
            <span className="flex items-center gap-2"><Languages className="size-4 text-accent" />English &amp; Dhivehi support</span>
            {stats.reviews > 0 && stats.avgRating ? (
              <span className="flex items-center gap-2"><Star className="size-4 fill-amber-400 text-amber-400" />{stats.avgRating.toFixed(1)} from {stats.reviews} review{stats.reviews === 1 ? "" : "s"}</span>
            ) : (
              <span className="flex items-center gap-2"><Download className="size-4 text-accent" />Excel, PDF &amp; Word files</span>
            )}
          </div>
        </div>
        <HeroCollage products={products} />
      </div>
    </section>
  );
}

function HeroCollage({ products }: { products: CatalogProduct[] }) {
  if (!products.length) {
    return (
      <div className="hidden h-[440px] lg:block">
        <div className="g-ocean flex h-full flex-col justify-end rounded-[28px] p-10 text-white">
          <p className="text-[13px] font-semibold tracking-widest text-cyan-200 uppercase">Launching soon</p>
          <p className="mt-2 text-[30px] font-bold tracking-tight">Our first products are being finalised.</p>
          <p className="mt-2 text-stone-300">Subscribe below to hear when they go live.</p>
        </div>
      </div>
    );
  }
  const pos = ["left-0 top-6 rotate-[-4deg]", "right-0 top-0 rotate-[5deg] z-10", "left-[22%] bottom-0 rotate-[-1deg] z-20"];
  return (
    <div className="relative hidden h-[440px] lg:block">
      {products.slice(0, 3).map((p, i) => (
        <Link key={p.id} href={`/products/${p.slug}`} className={`absolute w-[280px] overflow-hidden rounded-[22px] border border-line bg-white shadow-[0_24px_50px_-24px_rgba(0,0,0,0.25)] transition hover:scale-[1.02] ${pos[i]}`}>
          <div className="h-[190px]"><ProductCover name={p.name} url={p.cover_image_url} formats={p.file_formats} /></div>
        </Link>
      ))}
    </div>
  );
}

async function ProductRow({ section, currency, query, href, requireSales = false }: { section: HomepageSection; currency: Currency; query: Parameters<typeof listProducts>[0]; href: string; requireSales?: boolean }) {
  const { products } = await listProducts({ ...query, currency });
  const shown = requireSales ? products.filter((p) => p.sales_count > 0) : products;
  if (!shown.length) return null; // never show empty or fake sections
  return (
    <section className="py-12 sm:py-[72px]">
      <div className="wrap">
        <div className="mb-7 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-[26px] font-bold tracking-[-0.035em] sm:text-[34px]">{section.title}</h2>
            {section.subtitle && <p className="mt-2 text-[15.5px] text-stone-500">{section.subtitle}</p>}
          </div>
          <Link href={href} className="flex flex-none items-center gap-1 text-[14px] font-semibold text-accent-strong">View all <ArrowRight className="size-4" /></Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-[22px] lg:grid-cols-4">
          {shown.map((p) => <ProductCard key={p.id} product={p} currency={currency} />)}
        </div>
      </div>
    </section>
  );
}

async function Categories({ section }: { section: HomepageSection }) {
  const cats = await getCategories();
  return (
    <section className="py-12 sm:py-[72px]">
      <div className="wrap">
        <div className="mb-7 flex items-end justify-between">
          <h2 className="text-[26px] font-bold tracking-[-0.035em] sm:text-[34px]">{section.title}</h2>
          <Link href="/categories" className="flex items-center gap-1 text-[14px] font-semibold text-accent-strong">All categories <ArrowRight className="size-4" /></Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {cats.map((c) => (
            <Link key={c.id} href={`/categories/${c.slug}`} className="rounded-2xl border border-line bg-stone-50 px-3.5 py-[18px] transition hover:border-stone-300 hover:bg-white">
              <span className="mb-3 grid size-[38px] place-items-center rounded-[11px] border border-stone-200 bg-white text-accent-strong"><CategoryIcon name={c.icon} className="size-[18px]" /></span>
              <b className="block text-[13.5px] font-semibold tracking-[-0.01em]">{c.name}</b>
              <small className="text-[12px] text-stone-400">{c.productCount ? `${c.productCount} product${c.productCount === 1 ? "" : "s"}` : "Coming soon"}</small>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function Why({ section }: { section: HomepageSection }) {
  const items = [
    { icon: Zap, title: "Instant access", text: "Download from your account as soon as your payment is verified." },
    { icon: ShieldCheck, title: "Secure delivery", text: "Private, expiring download links tied to your account." },
    { icon: Download, title: "Ready to use", text: "Working formulas, editable documents and clear instructions." },
    { icon: MessageCircle, title: "Local support", text: "Help in English and Dhivehi, from purchase to setup." },
  ];
  return (
    <section className="py-12 sm:py-[72px]">
      <div className="wrap">
        <div className="grid gap-10 rounded-[28px] bg-ink p-7 text-white sm:p-14 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className="text-[26px] font-bold tracking-[-0.035em] text-white sm:text-[34px]">{section.title}</h2>
            <p className="mt-3.5 leading-relaxed text-stone-400">{section.subtitle ?? "Practical digital products designed around how businesses and people in the Maldives actually work — priced in MVR and USD."}</p>
          </div>
          <div className="grid gap-[18px] sm:grid-cols-2">
            {items.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-[18px] border border-stone-800 bg-[#111] p-[22px]">
                <Icon className="size-5 text-cyan-400" />
                <b className="mt-3 mb-1.5 block text-[16px]">{title}</b>
                <span className="text-[14px] leading-relaxed text-stone-400">{text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

async function Reviews({ section }: { section: HomepageSection }) {
  const reviews = await getFeaturedReviews(3);
  if (!reviews.length) return null; // only real, approved reviews
  return (
    <section className="py-12 sm:py-[72px]">
      <div className="wrap">
        <h2 className="mb-7 text-[26px] font-bold tracking-[-0.035em] sm:text-[34px]">{section.title}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {reviews.map((r) => (
            <figure key={r.id} className="card p-6">
              <div className="flex gap-0.5">{Array.from({ length: 5 }, (_, i) => <Star key={i} className={`size-4 ${i < r.rating ? "fill-amber-400 text-amber-400" : "text-stone-200"}`} />)}</div>
              {r.title && <b className="mt-3 block">{r.title}</b>}
              <blockquote className="mt-2 text-[14.5px] leading-relaxed text-stone-600">{r.body}</blockquote>
              <figcaption className="mt-4 text-[13px] text-stone-500">{(r.profiles as { full_name: string | null } | null)?.full_name ?? "Verified customer"} · <Link className="underline" href={`/products/${(r.products as { slug: string }).slug}`}>{(r.products as { name: string }).name}</Link></figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

function Newsletter({ section }: { section: HomepageSection }) {
  return (
    <section className="pb-16 sm:pb-[72px]">
      <div className="wrap">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[28px] border border-line bg-gradient-to-r from-stone-50 to-cyan-50 p-7 sm:p-12 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-[26px] font-bold tracking-[-0.035em] sm:text-[34px]">{section.title}</h2>
            <p className="mt-2 text-stone-600">{section.subtitle ?? "One email when something new launches. No spam."}</p>
          </div>
          <NewsletterForm />
        </div>
      </div>
    </section>
  );
}
