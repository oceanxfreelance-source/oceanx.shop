"use client";
import { useActionState } from "react";
import { createProductAction, productStatusAction, setBundleItemsAction, updateProductAction } from "@/app/admin/products/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import type { Tables } from "@/lib/supabase/database.types";

type Cat = { id: string; name: string };

export function NewProductForm({ categories }: { categories: Cat[] }) {
  const [state, action] = useActionState(createProductAction, null);
  return (
    <form action={action} className="card max-w-xl space-y-4 p-6">
      <div><label className="label" htmlFor="name">Product name</label><input id="name" name="name" required maxLength={160} className="input" /></div>
      <div><label className="label" htmlFor="category_id">Category</label><select id="category_id" name="category_id" className="input"><option value="">—</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <div><label className="label" htmlFor="product_type">Type</label><select id="product_type" name="product_type" className="input"><option value="single">Single product</option><option value="bundle">Bundle of products</option></select></div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Creating…">Create draft</SubmitButton>
      <p className="text-[12.5px] text-stone-500">You&apos;ll add files, images, prices and descriptions next. Drafts are never visible to customers.</p>
    </form>
  );
}

const F = ({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) => (
  <div><span className="label">{label}</span>{children}{hint && <small className="mt-1 block text-stone-500">{hint}</small>}</div>
);
const dt = (v: string | null) => (v ? new Date(v).toISOString().slice(0, 16) : "");

export function ProductEditForm({ p, categories }: { p: Tables<"products">; categories: Cat[] }) {
  const [state, action] = useActionState(updateProductAction, null);
  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="id" value={p.id} />
      <section className="card space-y-4 p-5">
        <h2 className="text-[15.5px] font-bold">Listing</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <F label="Name"><input name="name" required defaultValue={p.name} className="input" /></F>
          <F label="Name (Dhivehi)"><input name="name_dv" defaultValue={p.name_dv ?? ""} dir="rtl" className="input dv" /></F>
          <F label="URL slug" hint={`/products/${p.slug}`}><input name="slug" defaultValue={p.slug} className="input" /></F>
          <F label="Category"><select name="category_id" defaultValue={p.category_id ?? ""} className="input"><option value="">—</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></F>
        </div>
        <F label="Short description" hint="One or two sentences shown on product cards."><textarea name="short_description" rows={2} maxLength={400} defaultValue={p.short_description ?? ""} className="input" /></F>
        <F label="Short description (Dhivehi)"><textarea name="short_description_dv" rows={2} dir="rtl" defaultValue={p.short_description_dv ?? ""} className="input dv" /></F>
        <F label="Full description (Markdown)"><textarea name="description" rows={10} defaultValue={p.description ?? ""} className="input font-mono text-[13px]" /></F>
        <F label="Full description (Dhivehi)"><textarea name="description_dv" rows={5} dir="rtl" defaultValue={p.description_dv ?? ""} className="input dv" /></F>
        <F label="How to use (shown to buyers)"><textarea name="instructions" rows={4} defaultValue={p.instructions ?? ""} className="input" /></F>
        <F label="License"><textarea name="license_info" rows={2} defaultValue={p.license_info ?? ""} className="input" /></F>
      </section>
      <section className="card space-y-4 p-5">
        <h2 className="text-[15.5px] font-bold">Pricing</h2>
        <p className="text-[13px] text-stone-500">Each currency is priced separately — leave one empty to not sell in that currency. We never convert.</p>
        <div className="grid gap-4 md:grid-cols-4">
          <F label="Price MVR"><input name="price_mvr" type="number" min={0} step="0.01" defaultValue={p.price_mvr ?? ""} className="input" /></F>
          <F label="Price USD"><input name="price_usd" type="number" min={0} step="0.01" defaultValue={p.price_usd ?? ""} className="input" /></F>
          <F label="Sale MVR"><input name="sale_price_mvr" type="number" min={0} step="0.01" defaultValue={p.sale_price_mvr ?? ""} className="input" /></F>
          <F label="Sale USD"><input name="sale_price_usd" type="number" min={0} step="0.01" defaultValue={p.sale_price_usd ?? ""} className="input" /></F>
          <F label="Sale starts"><input name="sale_starts_at" type="datetime-local" defaultValue={dt(p.sale_starts_at)} className="input" /></F>
          <F label="Sale ends"><input name="sale_ends_at" type="datetime-local" defaultValue={dt(p.sale_ends_at)} className="input" /></F>
        </div>
        <div className="flex flex-wrap gap-5 text-[14px]">
          <label className="flex items-center gap-2"><input type="checkbox" name="is_free" defaultChecked={p.is_free} className="size-4 accent-ink" />Free product</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="is_featured" defaultChecked={p.is_featured} className="size-4 accent-ink" />Featured on homepage</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="is_bestseller" defaultChecked={p.is_bestseller} className="size-4 accent-ink" />Mark as best seller</label>
        </div>
      </section>
      <section className="card space-y-4 p-5">
        <h2 className="text-[15.5px] font-bold">Delivery & SEO</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <F label="Downloads per purchase"><input name="download_limit" type="number" min={1} max={100} required defaultValue={p.download_limit} className="input" /></F>
          <F label="Access period (days)"><input name="download_expiry_days" type="number" min={1} max={3650} required defaultValue={p.download_expiry_days} className="input" /></F>
          <F label="Version"><input name="version" defaultValue={p.version} className="input" /></F>
        </div>
        <F label="Tags (comma separated)"><input name="tags" defaultValue={p.tags.join(", ")} className="input" /></F>
        <div className="grid gap-4 md:grid-cols-2">
          <F label="SEO title"><input name="seo_title" maxLength={70} defaultValue={p.seo_title ?? ""} className="input" /></F>
          <F label="SEO description"><input name="seo_description" maxLength={170} defaultValue={p.seo_description ?? ""} className="input" /></F>
        </div>
      </section>
      <div className="sticky bottom-4 z-10 flex items-center gap-3 rounded-2xl border border-line bg-white/95 p-3 shadow-lg backdrop-blur">
        <SubmitButton pendingText="Saving…">Save product</SubmitButton>
        <div className="flex-1"><FormMessage state={state} /></div>
      </div>
    </form>
  );
}

export function StatusButtons({ id, status, isOwner }: { id: string; status: string; isOwner: boolean }) {
  const [state, action] = useActionState(productStatusAction, null);
  const btn = (op: string, label: string, cls = "btn-ghost btn-sm") => <SubmitButton key={op} name="op" value={op} className={cls} pendingText="…">{label}</SubmitButton>;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-2">
        {status !== "published" && isOwner && btn("publish", "Publish now", "btn-accent btn-sm")}
        {status !== "published" && !isOwner && btn("submit", "Submit for approval", "btn-accent btn-sm")}
        {status === "published" && btn("unpublish", "Unpublish")}
        {status !== "draft" && status !== "published" && btn("draft", "Back to draft")}
        {status !== "archived" && btn("archive", "Archive")}
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function BundleEditor({ id, options, selected, note }: { id: string; options: { id: string; name: string }[]; selected: string[]; note: string }) {
  const [state, action] = useActionState(setBundleItemsAction, null);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-line p-3">
        {options.map((o) => <label key={o.id} className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" name="items" value={o.id} defaultChecked={selected.includes(o.id)} className="size-4 accent-ink" />{o.name}</label>)}
      </div>
      <input name="savings_note" defaultValue={note} placeholder="Savings note, e.g. “Save 30% vs buying separately”" className="input" />
      <FormMessage state={state} />
      <SubmitButton className="btn btn-sm" pendingText="Saving…">Save bundle</SubmitButton>
    </form>
  );
}
