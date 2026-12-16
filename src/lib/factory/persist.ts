import "server-only";
import { randomUUID } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { slugify } from "@/lib/utils";
import type { ProductSpec } from "./spec";
import { MIME, type BuildResult } from "./build";

async function uniqueSlug(base: string, excludeId?: string) {
  const supabase = createServiceClient();
  const root = slugify(base) || `product-${randomUUID().slice(0, 6)}`;
  for (let i = 1; i < 50; i++) {
    const slug = i === 1 ? root : `${root}-${i}`;
    const { data } = await supabase.from("products").select("id").eq("slug", slug).maybeSingle();
    if (!data || data.id === excludeId) return slug;
  }
  return `${root}-${randomUUID().slice(0, 6)}`;
}

/**
 * Stores built files privately and creates (or refreshes) the product record
 * with status "awaiting_review". Never publishes: only the CEO can.
 */
export async function persistBuiltProduct(opts: {
  spec: ProductSpec;
  build: BuildResult;
  productId?: string | null;
  factoryProjectId?: string | null;
  source: "manual" | "ai_factory";
  createdBy?: string | null;
  revision?: number;
}) {
  const supabase = createServiceClient();
  const p = opts.spec.product;
  const { data: category } = await supabase.from("product_categories").select("id").eq("slug", p.category_slug).maybeSingle();

  const listing = {
    name: p.name.slice(0, 160),
    short_description: p.short_description.slice(0, 400),
    description: p.description,
    category_id: category?.id ?? null,
    tags: p.tags.slice(0, 12).map((t) => t.toLowerCase().slice(0, 40)),
    seo_title: p.seo_title.slice(0, 70),
    seo_description: p.seo_description.slice(0, 170),
    instructions: p.instructions,
    license_info: p.license_info,
    // Suggested prices are stored for review; the CEO confirms them before publishing.
    price_mvr: p.suggested_price_mvr > 0 ? Math.round(p.suggested_price_mvr * 100) / 100 : null,
    price_usd: p.suggested_price_usd > 0 ? Math.round(p.suggested_price_usd * 100) / 100 : null,
  };

  let productId = opts.productId ?? null;
  if (productId) {
    const { data: existing } = await supabase.from("products").select("status").eq("id", productId).single();
    if (existing?.status === "published") throw new Error("Refusing to overwrite a published product. Create a new version instead.");
    const { error } = await supabase.from("products").update({ ...listing, status: "ai_processing" }).eq("id", productId);
    if (error) throw new Error(`Could not update product: ${error.message}`);
  } else {
    const { data, error } = await supabase
      .from("products")
      .insert({
        ...listing,
        slug: await uniqueSlug(p.name),
        status: "ai_processing",
        source: opts.source,
        factory_project_id: opts.factoryProjectId ?? null,
        created_by: opts.createdBy ?? null,
      })
      .select("id")
      .single();
    if (error) throw new Error(`Could not create product: ${error.message}`);
    productId = data.id;
  }

  // Replace earlier generated files and images (a revision supersedes them).
  const { data: oldFiles } = await supabase.from("product_files").select("id, storage_path").eq("product_id", productId);
  const { data: oldImages } = await supabase.from("product_images").select("id, storage_path").eq("product_id", productId);

  const folder = `${productId}/r${opts.revision ?? 0}-${Date.now()}`;
  const uploadedFiles: string[] = [];
  const uploadedImages: string[] = [];
  try {
    for (const [i, f] of opts.build.files.entries()) {
      const path = `${folder}/${f.name}`;
      const { error } = await supabase.storage.from("product-files").upload(path, f.data, { contentType: f.mime, upsert: false });
      if (error) throw new Error(`Upload failed for ${f.name}: ${error.message}`);
      uploadedFiles.push(path);
      const { error: rowErr } = await supabase.from("product_files").insert({
        product_id: productId,
        storage_path: path,
        file_name: f.name,
        file_format: f.format,
        mime_type: f.mime,
        size_bytes: f.data.length,
        checksum_sha256: f.sha256,
        sort_order: i,
      });
      if (rowErr) throw new Error(`Could not record ${f.name}: ${rowErr.message}`);
    }

    let coverUrl: string | null = null;
    for (const [i, img] of opts.build.images.entries()) {
      const path = `${folder}/${img.name}`;
      const { error } = await supabase.storage.from("product-media").upload(path, img.data, { contentType: MIME.svg, upsert: false });
      if (error) throw new Error(`Upload failed for ${img.name}: ${error.message}`);
      uploadedImages.push(path);
      const url = supabase.storage.from("product-media").getPublicUrl(path).data.publicUrl;
      if (img.kind === "cover") coverUrl = url;
      const { error: rowErr } = await supabase
        .from("product_images")
        .insert({ product_id: productId, url, storage_path: path, kind: img.kind, alt: img.alt, sort_order: i });
      if (rowErr) throw new Error(`Could not record ${img.name}: ${rowErr.message}`);
    }

    // New files are in place: retire the previous ones.
    if (oldFiles?.length) {
      await supabase.from("product_files").delete().in("id", oldFiles.map((f) => f.id));
      await supabase.storage.from("product-files").remove(oldFiles.map((f) => f.storage_path));
    }
    if (oldImages?.length) {
      await supabase.from("product_images").delete().in("id", oldImages.map((f) => f.id));
      const paths = oldImages.map((f) => f.storage_path).filter((p): p is string => Boolean(p));
      if (paths.length) await supabase.storage.from("product-media").remove(paths);
    }

    const version = `1.${opts.revision ?? 0}`;
    await supabase
      .from("products")
      .update({ cover_image_url: coverUrl, status: "awaiting_review", version })
      .eq("id", productId!);
    await supabase.from("product_versions").upsert(
      {
        product_id: productId!,
        version,
        changelog: opts.revision ? `Revision ${opts.revision} after QA feedback` : "Initial build",
        snapshot: { files: opts.build.files.map((f) => ({ name: f.name, size: f.data.length, sha256: f.sha256 })) } as NonNullable<Json>,
        created_by: opts.createdBy ?? null,
      },
      { onConflict: "product_id,version" },
    );
  } catch (err) {
    // Roll back this attempt's uploads so a retry starts clean.
    if (uploadedFiles.length) {
      await supabase.from("product_files").delete().in("storage_path", uploadedFiles);
      await supabase.storage.from("product-files").remove(uploadedFiles);
    }
    if (uploadedImages.length) {
      await supabase.from("product_images").delete().in("storage_path", uploadedImages);
      await supabase.storage.from("product-media").remove(uploadedImages);
    }
    await supabase.from("products").update({ status: "draft" }).eq("id", productId!);
    throw err;
  }

  return productId!;
}
