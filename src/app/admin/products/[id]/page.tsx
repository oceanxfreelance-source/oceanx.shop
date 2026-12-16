import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ExternalLink, FileText, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatBytes } from "@/lib/utils";
import { PageHeader, Section, Notice } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { Uploader } from "@/components/admin/uploader";
import { BundleEditor, ProductEditForm, StatusButtons } from "@/components/admin/product-forms";
import { removeProductAssetAction } from "../actions";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { profile } = await requireAdmin();
  const supabase = createServiceClient();
  const [{ data: p }, { data: categories }, { data: files }, { data: images }] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).maybeSingle(),
    supabase.from("product_categories").select("id, name").order("sort_order"),
    supabase.from("product_files").select("id, file_name, file_format, size_bytes").eq("product_id", id).eq("is_active", true).order("sort_order"),
    supabase.from("product_images").select("id, url, kind").eq("product_id", id).order("sort_order"),
  ]);
  if (!p) notFound();
  const bundle = p.product_type === "bundle"
    ? await Promise.all([
        supabase.from("products").select("id, name").eq("product_type", "single").neq("status", "archived").order("name"),
        supabase.from("product_bundle_items").select("item_product_id").eq("bundle_product_id", id),
        supabase.from("product_bundles").select("savings_note").eq("product_id", id).maybeSingle(),
      ])
    : null;
  const created = (await searchParams).created;

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/admin/products", label: "Products" }}
        title={p.name}
        subtitle={<>{p.sku} · {p.source === "ai_factory" ? "Built by the AI Product Factory" : "Manual upload"} · v{p.version}</>}
        actions={<>{p.status === "published" && <Link href={`/products/${p.slug}`} target="_blank" className="btn-ghost btn-sm"><ExternalLink className="size-4" />View in store</Link>}<StatusBadge status={p.status} /></>}
      />
      {created && p.status === "draft" && <Notice tone="ok">Draft created. Add files, a cover image and prices, then publish.</Notice>}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <ProductEditForm p={p} categories={categories ?? []} />
        <aside className="space-y-4">
          <Section title="Status"><StatusButtons id={p.id} status={p.status} isOwner={profile.role === "owner"} /></Section>
          <Section title="Downloadable files">
            <p className="mb-3 text-[12.5px] text-stone-500">Stored privately. Customers get short-lived signed links after payment is verified.</p>
            <ul className="mb-3 space-y-1.5">
              {files?.map((f) => (
                <li key={f.id} className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-2 text-[13px]">
                  <FileText className="size-4 flex-none text-stone-500" />
                  <a href={`/api/admin/files/product/${f.id}`} className="min-w-0 flex-1 truncate hover:underline">{f.file_name}</a>
                  <small className="text-stone-500">{formatBytes(f.size_bytes)}</small>
                  <form action={removeProductAssetAction}><input type="hidden" name="kind" value="file" /><input type="hidden" name="assetId" value={f.id} /><button aria-label={`Remove ${f.file_name}`} className="text-stone-400 hover:text-red-600"><Trash2 className="size-4" /></button></form>
                </li>
              ))}
              {!files?.length && <li className="text-[13px] text-amber-700">No files yet.</li>}
            </ul>
            <Uploader productId={p.id} kind="file" accept=".xlsx,.docx,.pptx,.pdf,.zip,.csv,.txt,.png,.jpg,.jpeg,.svg,.mp3,.mp4,.epub" label="Upload files (up to 500 MB each)" />
          </Section>
          <Section title="Images">
            <div className="mb-3 grid grid-cols-3 gap-2">
              {images?.map((i) => (
                <div key={i.id} className="group relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.url} alt={i.kind} className="aspect-[4/3] w-full rounded-lg border border-line object-cover" />
                  <span className="absolute top-1 left-1 rounded bg-black/60 px-1 text-[10px] text-white">{i.kind}</span>
                  <form action={removeProductAssetAction} className="absolute top-1 right-1 hidden group-hover:block"><input type="hidden" name="kind" value="image" /><input type="hidden" name="assetId" value={i.id} /><button aria-label="Remove image" className="rounded bg-white p-1 text-red-600"><Trash2 className="size-3.5" /></button></form>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <Uploader productId={p.id} kind="image" imageKind="cover" accept=".png,.jpg,.jpeg,.webp" label="Upload cover image" />
              <Uploader productId={p.id} kind="image" imageKind="gallery" accept=".png,.jpg,.jpeg,.webp" label="Add gallery / preview images" />
            </div>
          </Section>
          {bundle && (
            <Section title="Bundle contents">
              <BundleEditor id={p.id} options={(bundle[0].data ?? []).filter((o) => o.id !== p.id)} selected={(bundle[1].data ?? []).map((b) => b.item_product_id)} note={bundle[2].data?.savings_note ?? ""} />
            </Section>
          )}
          {p.factory_project_id && <Link href={`/admin/factory/${p.factory_project_id}`} className="btn-ghost btn-sm w-full">Factory history & QA</Link>}
        </aside>
      </div>
    </div>
  );
}
