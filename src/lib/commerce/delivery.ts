import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/admin";
import { getSetting } from "@/lib/settings";

/**
 * Signed download links.
 *
 * A token binds (permission, file, user, expiry) and is signed with
 * DOWNLOAD_TOKEN_SECRET. The download route additionally requires the
 * signed-in user to match the token's user, re-checks the permission and
 * consumes one download atomically in Postgres before streaming the file.
 * Storage paths are never sent to the browser.
 */
export interface DownloadTokenPayload {
  p: string; // permission id
  f: string; // product file id
  u: string; // user id
  e: number; // expiry (unix seconds)
}

const b64url = (buf: Buffer) => buf.toString("base64url");

function sign(data: string) {
  return createHmac("sha256", env.downloadTokenSecret).update(data).digest();
}

export function createDownloadToken(payload: Omit<DownloadTokenPayload, "e">, ttlSeconds: number) {
  const full: DownloadTokenPayload = { ...payload, e: Math.floor(Date.now() / 1000) + ttlSeconds };
  const body = b64url(Buffer.from(JSON.stringify(full)));
  return `${body}.${b64url(sign(body))}`;
}

export function verifyDownloadToken(token: string): DownloadTokenPayload | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as DownloadTokenPayload;
    if (typeof payload.e !== "number" || payload.e < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Build the customer's purchases view with fresh signed links. */
export async function getPurchasesWithLinks(userId: string) {
  const supabase = createServiceClient();
  const { link_ttl_seconds } = await getSetting("downloads.settings");
  const { data: perms } = await supabase
    .from("download_permissions")
    .select("*, orders!inner(order_number, status, paid_at), products(id, name, slug, cover_image_url, version, instructions, license_info)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (!perms?.length) return [];
  const productIds = [...new Set(perms.map((p) => p.product_id))];
  const { data: files } = await supabase
    .from("product_files")
    .select("id, product_id, file_name, file_format, size_bytes, sort_order")
    .in("product_id", productIds)
    .eq("is_active", true)
    .order("sort_order");

  const now = Date.now();
  return perms.map((perm) => {
    const expired = perm.expires_at ? new Date(perm.expires_at).getTime() <= now : false;
    const exhausted = perm.downloads_used >= perm.max_downloads;
    const active = !perm.revoked_at && !expired && !exhausted && perm.orders.status === "paid";
    const status = perm.revoked_at ? "revoked" : perm.orders.status !== "paid" ? "inactive" : expired ? "expired" : exhausted ? "limit_reached" : "active";
    return {
      permission: perm,
      product: perm.products,
      order: perm.orders,
      status,
      files: (files ?? [])
        .filter((f) => f.product_id === perm.product_id)
        .map((f) => ({
          ...f,
          href: active ? `/api/download?token=${createDownloadToken({ p: perm.id, f: f.id, u: userId }, link_ttl_seconds)}` : null,
        })),
    };
  });
}
