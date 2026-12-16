import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { PageHeader, Section } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { saveCategoryAction } from "./actions";

export const metadata: Metadata = { title: "Categories" };

export default async function Categories() {
  const supabase = createServiceClient();
  const [{ data: cats }, { data: counts }] = await Promise.all([
    supabase.from("product_categories").select("*").order("sort_order"),
    supabase.from("products").select("category_id").eq("status", "published"),
  ]);
  const n = (id: string) => counts?.filter((c) => c.category_id === id).length ?? 0;
  return (
    <div>
      <PageHeader title="Categories" subtitle="Icons use Lucide names (e.g. building-2, wallet, graduation-cap). Inactive categories are hidden from the store." />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-3">
          {cats?.map((c) => (
            <details key={c.id} className="card p-4">
              <summary className="flex cursor-pointer list-none items-center gap-3 text-[14.5px]">
                <span className="w-8 text-[12px] text-stone-400">#{c.sort_order}</span>
                <b className="flex-1">{c.name}</b>
                {c.name_dv && <span className="dv text-stone-500">{c.name_dv}</span>}
                <span className="text-[12.5px] text-stone-500">{n(c.id)} live</span>
                {!c.is_active && <span className="chip bg-stone-100">Hidden</span>}
              </summary>
              <ActionForm action={saveCategoryAction} className="mt-4 grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="id" value={c.id} />
                <input name="name" defaultValue={c.name} required className="input" aria-label="Name" />
                <input name="name_dv" defaultValue={c.name_dv ?? ""} dir="rtl" className="input dv" aria-label="Dhivehi name" placeholder="Dhivehi name" />
                <input name="icon" defaultValue={c.icon ?? ""} className="input" aria-label="Icon" placeholder="Icon" />
                <input name="sort_order" type="number" defaultValue={c.sort_order} className="input" aria-label="Order" />
                <textarea name="description" defaultValue={c.description ?? ""} rows={2} className="input sm:col-span-2" aria-label="Description" />
                <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" name="is_active" defaultChecked={c.is_active} className="size-4 accent-ink" />Visible in store</label>
                <SubmitButton className="btn btn-sm justify-self-start" pendingText="Saving…">Save</SubmitButton>
              </ActionForm>
            </details>
          ))}
        </div>
        <Section title="New category">
          <ActionForm action={saveCategoryAction} reset>
            <input name="name" required placeholder="Name" className="input" aria-label="Name" />
            <input name="name_dv" dir="rtl" placeholder="Dhivehi name (optional)" className="input dv" aria-label="Dhivehi name" />
            <input name="icon" placeholder="Lucide icon name" className="input" aria-label="Icon" />
            <input name="sort_order" type="number" defaultValue={100} className="input" aria-label="Order" />
            <textarea name="description" rows={2} placeholder="Short description" className="input" aria-label="Description" />
            <SubmitButton className="btn btn-sm" pendingText="Adding…">Add category</SubmitButton>
          </ActionForm>
        </Section>
      </div>
    </div>
  );
}
