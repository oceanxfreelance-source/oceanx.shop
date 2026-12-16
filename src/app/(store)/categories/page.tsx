import Link from "next/link";
import type { Metadata } from "next";
import { getCategories } from "@/lib/store/catalog";
import { CategoryIcon } from "@/components/ui/icon";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const cats = await getCategories();
  return (
    <div className="wrap pb-16">
      <div className="pt-9 pb-6">
        <h1 className="h-display text-[32px] sm:text-[36px]">Categories</h1>
        <p className="mt-2 text-stone-500">Find the right tool for your business, studies or daily life.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cats.map((c) => (
          <Link key={c.id} href={`/categories/${c.slug}`} className="card flex gap-4 p-5 transition hover:border-stone-300">
            <span className="grid size-12 flex-none place-items-center rounded-xl border border-stone-200 bg-stone-50 text-accent-strong"><CategoryIcon name={c.icon} className="size-5" /></span>
            <span>
              <b className="block">{c.name}</b>
              {c.name_dv && <span className="dv block text-[13px] text-stone-500">{c.name_dv}</span>}
              <span className="mt-1 block text-[13.5px] leading-relaxed text-stone-500">{c.description}</span>
              <span className="mt-2 block text-[12.5px] font-semibold text-accent-strong">{c.productCount ? `${c.productCount} product${c.productCount === 1 ? "" : "s"}` : "Coming soon"}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
