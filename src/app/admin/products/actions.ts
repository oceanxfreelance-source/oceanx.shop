"use server";
import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { assertAdmin, assertOwner } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import { requestApproval } from "@/lib/ai/tasks";
import { audit } from "@/lib/server-utils";
import { slugify } from "@/lib/utils";
import type { TablesUpdate } from "@/lib/supabase/database.types";
import type { ActionState } from "@/components/ui/form-message";

const FILE_TYPES: Record<string, string> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  pdf: "application/pdf", zip: "application/zip", csv: "text/csv", txt: "text/plain",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", svg: "image/svg+xml", mp3: "audio/mpeg", mp4: "video/mp4", epub: "application/epub+zip",
};
const IMAGE_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
const MAX_FILE = 500 * 1024 * 1024;
const MAX_IMAGE = 10 * 1024 * 1024;
const uuid = z.string().uuid();
const ext = (name: string) => (name.split(".").pop() ?? "").toLowerCase();

async function uniqueSlug(base: string, excludeId?: string) {
  const supabase = createServiceClient();
  const root = slugify(base) || "product";
  for (let i = 0; i < 50; i++) {
    const slug = i === 0 ? root : `${root}-${i + 1}`;
    let q = supabase.from("products").select("id").eq("slug", slug);
    if (excludeId) q = q.neq("id", excludeId);
    const { data } = await q.maybeSingle();
    if (!data) return slug;
  }
  return `${root}-${randomUUID().slice(0, 6)}`;
}

const money = z.preprocess((v) => (v === "" || v === null || v === undefined ? null : v), z.coerce.number().min(0).max(10_000_000).nullable());
const optDate = z.preprocess((v) => (v ? new Date(String(v)).toISOString() : null), z.string().nullable());

export async function createProductAction(_: ActionState, formData: FormData): Promise<ActionState> {
  let id = "";
  const r = await adminAction(async (admin) => {
    const d = z.object({ name: z.string().trim().min(3, "Name is too short.").max(160), category_id: uuid.optional().or(z.literal("")), product_type: z.enum(["single", "bundle"]) })
      .parse({ name: formData.get("name"), category_id: formData.get("category_id") ?? "", product_type: formData.get("product_type") ?? "single" });
    const { data, error } = await createServiceClient()
      .from("products")
      .insert({ name: d.name, slug: await uniqueSlug(d.name), category_id: d.category_id || null, product_type: d.product_type, status: "draft", source: "manual", created_by: admin.user.id })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await audit({ actorId: admin.user.id, action: "product.created", entityType: "product", entityId: data.id, after: { name: d.name } });
    id = data.id;
  });
  if (r?.error) return r;
  redirect(`/admin/products/${id}?created=1`);
}

export async function updateProductAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const f = Object.fromEntries(formData);
    const d = z
      .object({
        id: uuid,
        name: z.string().trim().min(3).max(160),
        name_dv: z.string().trim().max(200).optional(),
        slug: z.string().trim().max(90).optional(),
        category_id: z.string().optional(),
        short_description: z.string().trim().max(400).optional(),
        short_description_dv: z.string().trim().max(500).optional(),
        description: z.string().trim().max(20000).optional(),
        description_dv: z.string().trim().max(20000).optional(),
        instructions: z.string().trim().max(10000).optional(),
        license_info: z.string().trim().max(4000).optional(),
        price_mvr: money, price_usd: money, sale_price_mvr: money, sale_price_usd: money,
        sale_starts_at: optDate, sale_ends_at: optDate,
        tags: z.string().max(500).optional(),
        seo_title: z.string().trim().max(70).optional(),
        seo_description: z.string().trim().max(170).optional(),
        version: z.string().trim().max(20).optional(),
        download_limit: z.coerce.number().int().min(1).max(100),
        download_expiry_days: z.coerce.number().int().min(1).max(3650),
      })
      .parse(f);
    const flags = { is_free: f.is_free === "on", is_featured: f.is_featured === "on", is_bestseller: f.is_bestseller === "on" };
    for (const c of ["mvr", "usd"] as const) {
      const sale = d[`sale_price_${c}`];
      const reg = d[`price_${c}`];
      if (sale !== null && (reg === null || sale >= reg)) return { error: `The ${c.toUpperCase()} sale price must be lower than the regular ${c.toUpperCase()} price.` };
    }
    if (!flags.is_free && d.price_mvr === null && d.price_usd === null) {
      // Allowed for drafts; publishing will be blocked until a price exists.
    }
    const supabase = createServiceClient();
    const { data: before } = await supabase.from("products").select("status, price_mvr, price_usd").eq("id", d.id).single();
    if (!before) return { error: "Product not found." };
    // Price changes on a live product need the owner (the CEO), never just an admin.
    if (before.status === "published" && (before.price_mvr !== d.price_mvr || before.price_usd !== d.price_usd)) await assertOwner();
    const update: TablesUpdate<"products"> = {
      name: d.name, name_dv: d.name_dv || null,
      slug: d.slug ? await uniqueSlug(d.slug, d.id) : undefined,
      category_id: d.category_id && uuid.safeParse(d.category_id).success ? d.category_id : null,
      short_description: d.short_description || null, short_description_dv: d.short_description_dv || null,
      description: d.description || null, description_dv: d.description_dv || null,
      instructions: d.instructions || null, license_info: d.license_info || null,
      price_mvr: d.price_mvr, price_usd: d.price_usd, sale_price_mvr: d.sale_price_mvr, sale_price_usd: d.sale_price_usd,
      sale_starts_at: d.sale_starts_at, sale_ends_at: d.sale_ends_at,
      tags: (d.tags ?? "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 20),
      seo_title: d.seo_title || null, seo_description: d.seo_description || null,
      version: d.version || undefined,
      download_limit: d.download_limit, download_expiry_days: d.download_expiry_days,
      ...flags,
    };
    const { error } = await supabase.from("products").update(update).eq("id", d.id);
    if (error) throw new Error(error.message);
    await audit({ actorId: admin.user.id, action: "product.updated", entityType: "product", entityId: d.id, before, after: { price_mvr: d.price_mvr, price_usd: d.price_usd } });
    revalidatePath(`/admin/products/${d.id}`);
    revalidatePath("/", "layout");
    return { ok: true, message: "Product saved." };
  });
}

/** Status changes. Publishing directly requires the owner (CEO); admins submit for approval. */
export async function productStatusAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const id = uuid.parse(formData.get("id"));
    const op = z.enum(["publish", "submit", "unpublish", "archive", "draft"]).parse(formData.get("op"));
    const supabase = createServiceClient();
    const { data: p } = await supabase.from("products").select("id, name, status, is_free, price_mvr, price_usd").eq("id", id).single();
    if (!p) return { error: "Product not found." };
    const { count: files } = await supabase.from("product_files").select("id", { count: "exact", head: true }).eq("product_id", id).eq("is_active", true);
    const ready = () => {
      if (!p.is_free && p.price_mvr === null && p.price_usd === null) throw new Error("Set an MVR and/or USD price first (or mark it free).");
      if (!files) throw new Error("Upload at least one downloadable file first.");
    };
    let next: "published" | "draft" | "archived" | null = null;
    let message = "";
    if (op === "publish") {
      await assertOwner();
      ready();
      next = "published";
      message = `"${p.name}" is live.`;
    } else if (op === "submit") {
      ready();
      const a = await requestApproval({ actionType: "publish_product", title: `Publish product: ${p.name}`, summary: `Submitted by ${admin.profile.full_name ?? "an admin"} for publishing.`, payload: { product_id: id }, targetTable: "products", targetId: id, userId: admin.user.id });
      if (p.status === "draft") await supabase.from("products").update({ status: "awaiting_review" }).eq("id", id);
      revalidatePath(`/admin/products/${id}`);
      return { ok: true, message: `Sent to the CEO for approval (${a.approval_number}).` };
    } else if (op === "unpublish") {
      next = "draft";
      message = "Removed from the store. Customers who bought it keep their downloads.";
    } else if (op === "archive") {
      next = "archived";
      message = "Archived. Customers who bought it keep their downloads.";
    } else {
      next = "draft";
      message = "Moved back to draft.";
    }
    const { error } = await supabase.from("products").update({ status: next }).eq("id", id);
    if (error) throw new Error(error.message);
    await audit({ actorId: admin.user.id, action: `product.${op}`, entityType: "product", entityId: id, before: { status: p.status }, after: { status: next } });
    revalidatePath(`/admin/products/${id}`);
    revalidatePath("/", "layout");
    return { ok: true, message };
  });
}

/** Step 1 of an upload: a one-time signed URL so the browser sends the file straight to private storage. */
export async function prepareUploadAction(input: { productId: string; kind: "file" | "image"; fileName: string; size: number }) {
  await assertAdmin();
  const productId = uuid.parse(input.productId);
  const e = ext(input.fileName);
  const types = input.kind === "file" ? FILE_TYPES : IMAGE_TYPES;
  if (!types[e]) return { error: `.${e || "?"} files are not allowed here. Allowed: ${Object.keys(types).join(", ")}.` };
  if (input.size > (input.kind === "file" ? MAX_FILE : MAX_IMAGE)) return { error: "File is too large." };
  const bucket = input.kind === "file" ? "product-files" : "product-media";
  const path = `${productId}/manual-${Date.now()}-${randomUUID().slice(0, 8)}.${e}`;
  const { data, error } = await createServiceClient().storage.from(bucket).createSignedUploadUrl(path);
  if (error || !data) return { error: `Could not start upload: ${error?.message}` };
  return { bucket, path: data.path, token: data.token };
}

/** Step 2: record the uploaded object after checking it really exists in storage. */
export async function registerUploadAction(input: { productId: string; kind: "file" | "image"; path: string; fileName: string; imageKind?: "cover" | "gallery" | "preview" }): Promise<ActionState> {
  return adminAction(async (admin) => {
    const productId = uuid.parse(input.productId);
    if (!input.path.startsWith(`${productId}/manual-`)) return { error: "Invalid upload path." };
    const supabase = createServiceClient();
    const bucket = input.kind === "file" ? "product-files" : "product-media";
    const { data: blob, error } = await supabase.storage.from(bucket).download(input.path);
    if (error || !blob) return { error: "The upload did not arrive. Please try again." };
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const e = ext(input.path);
    const safeName = input.fileName.replace(/[^\w.\- ()]+/g, "_").slice(0, 140) || `file.${e}`;
    if (input.kind === "file") {
      const { count } = await supabase.from("product_files").select("id", { count: "exact", head: true }).eq("product_id", productId);
      const { error: insErr } = await supabase.from("product_files").insert({
        product_id: productId, storage_path: input.path, file_name: safeName, file_format: e, mime_type: FILE_TYPES[e],
        size_bytes: bytes.byteLength, checksum_sha256: createHash("sha256").update(bytes).digest("hex"), sort_order: count ?? 0,
      });
      if (insErr) throw new Error(insErr.message);
    } else {
      const url = supabase.storage.from(bucket).getPublicUrl(input.path).data.publicUrl;
      const kind = input.imageKind ?? "gallery";
      const { count } = await supabase.from("product_images").select("id", { count: "exact", head: true }).eq("product_id", productId);
      const { error: insErr } = await supabase.from("product_images").insert({ product_id: productId, url, storage_path: input.path, kind, sort_order: kind === "cover" ? -1 : count ?? 0 });
      if (insErr) throw new Error(insErr.message);
      if (kind === "cover") await supabase.from("products").update({ cover_image_url: url }).eq("id", productId);
    }
    await audit({ actorId: admin.user.id, action: `product.${input.kind}_uploaded`, entityType: "product", entityId: productId, after: { file: safeName } });
    revalidatePath(`/admin/products/${productId}`);
    return { ok: true, message: "Uploaded." };
  });
}

export async function removeProductAssetAction(formData: FormData) {
  await adminAction(async (admin) => {
    const kind = z.enum(["file", "image"]).parse(formData.get("kind"));
    const id = uuid.parse(formData.get("assetId"));
    const supabase = createServiceClient();
    if (kind === "file") {
      // Deactivate rather than delete: past buyers' records still reference it.
      const { data } = await supabase.from("product_files").update({ is_active: false }).eq("id", id).select("product_id, file_name").single();
      if (data) { await audit({ actorId: admin.user.id, action: "product.file_removed", entityType: "product", entityId: data.product_id, after: { file: data.file_name } }); revalidatePath(`/admin/products/${data.product_id}`); }
    } else {
      const { data } = await supabase.from("product_images").delete().eq("id", id).select("product_id, url, storage_path, kind").single();
      if (data) {
        if (data.storage_path) await supabase.storage.from("product-media").remove([data.storage_path]);
        if (data.kind === "cover") {
          const { data: p } = await supabase.from("products").select("cover_image_url").eq("id", data.product_id).single();
          if (p?.cover_image_url === data.url) await supabase.from("products").update({ cover_image_url: null }).eq("id", data.product_id);
        }
        revalidatePath(`/admin/products/${data.product_id}`);
      }
    }
  });
}

export async function setBundleItemsAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async () => {
    const id = uuid.parse(formData.get("id"));
    const items = formData.getAll("items").map(String).filter((x) => uuid.safeParse(x).success && x !== id);
    const supabase = createServiceClient();
    await supabase.from("product_bundles").upsert({ product_id: id, savings_note: String(formData.get("savings_note") ?? "").slice(0, 300) || null });
    await supabase.from("product_bundle_items").delete().eq("bundle_product_id", id);
    if (items.length) {
      const { error } = await supabase.from("product_bundle_items").insert(items.map((item_product_id, i) => ({ bundle_product_id: id, item_product_id, sort_order: i })));
      if (error) throw new Error(error.message);
    }
    revalidatePath(`/admin/products/${id}`);
    return { ok: true, message: `Bundle now contains ${items.length} product(s).` };
  });
}
