import type { Metadata } from "next";
import { getHomepageSections } from "@/lib/settings";
import { createServiceClient } from "@/lib/supabase/admin";
import { PageHeader, Notice } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { saveHomepageAction } from "../settings/actions";

export const metadata: Metadata = { title: "Homepage" };
const ALL = ["hero", "search", "featured", "popular", "categories", "bestsellers", "business", "productivity", "creative", "why", "reviews", "newsletter"] as const;
const HELP: Record<string, string> = {
  hero: "Top banner with headline and call to action.", search: "Search bar.", featured: "Products marked Featured.", popular: "Most viewed published products.",
  categories: "Category grid.", bestsellers: "Ranked by verified sales.", business: "Products from the categories you list.", productivity: "Products from the categories you list.",
  creative: "Products from the categories you list.", why: "Why buy from OceanX.", reviews: "Approved customer reviews only — hidden when there are none.", newsletter: "Email sign-up.",
};

export default async function Homepage() {
  const [saved, { data: cats }] = await Promise.all([getHomepageSections(), createServiceClient().from("product_categories").select("slug, name").order("sort_order")]);
  const sections = [...saved, ...ALL.filter((k) => !saved.some((s) => s.key === k)).map((key) => ({ key, enabled: false }) as (typeof saved)[number])];
  return (
    <div>
      <PageHeader title="Homepage" subtitle="Turn sections on or off, reorder them and edit their headings. Changes go live as soon as you save." actions={<a href="/" target="_blank" className="btn-ghost btn-sm">View store ↗</a>} />
      <ActionForm action={saveHomepageAction}>
        <div className="space-y-3">
          {sections.map((s, i) => (
            <div key={s.key} className="card grid gap-3 p-4 md:grid-cols-[120px_1fr_1fr_80px] md:items-start">
              <input type="hidden" name="key" value={s.key} />
              <label className="flex items-center gap-2 font-semibold capitalize"><input type="checkbox" name={`enabled_${s.key}`} defaultChecked={s.enabled} className="size-4 accent-cyan-600" />{s.key}</label>
              <div className="space-y-2">
                <input name={`title_${s.key}`} defaultValue={s.title ?? ""} placeholder="Heading" className="input" aria-label={`${s.key} heading`} />
                <p className="text-[12px] text-stone-500">{HELP[s.key]}</p>
              </div>
              <div className="space-y-2">
                <input name={`subtitle_${s.key}`} defaultValue={s.subtitle ?? ""} placeholder="Subheading (optional)" className="input" aria-label={`${s.key} subheading`} />
                {["business", "productivity", "creative"].includes(s.key) && (
                  <input name={`categories_${s.key}`} defaultValue={(s.categories ?? []).join(", ")} placeholder="category-slug, other-slug" className="input font-mono text-[12.5px]" aria-label={`${s.key} categories`} list="cat-slugs" />
                )}
              </div>
              <label className="text-[12px] text-stone-500">Order<input name={`order_${s.key}`} type="number" defaultValue={(i + 1) * 10} className="input mt-1" /></label>
            </div>
          ))}
        </div>
        <datalist id="cat-slugs">{cats?.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</datalist>
        <Notice>Category slugs available: {cats?.map((c) => c.slug).join(", ")}</Notice>
        <SubmitButton className="btn" pendingText="Saving…">Save homepage</SubmitButton>
      </ActionForm>
    </div>
  );
}
