import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { verifyDownloadToken } from "@/lib/commerce/delivery";
import { clientIpHash, rateLimit, userAgent } from "@/lib/server-utils";

export const dynamic = "force-dynamic";

function denied(message: string, status = 403) {
  return new NextResponse(message, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Secure file delivery. Requires: valid unexpired signed token, a signed-in
 * user matching the token, and an active permission (checked + consumed
 * atomically in Postgres). The file is streamed through this route via a
 * 60-second internal storage URL, so the storage path is never exposed.
 */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const payload = verifyDownloadToken(token);
  const service = createServiceClient();
  const ipHash = await clientIpHash();
  const ua = await userAgent();

  if (!(await rateLimit("download", 60, 3600, ipHash))) return denied("Too many download attempts. Try again later.", 429);
  if (!payload) return denied("This download link is invalid or has expired. Please return to your purchases page.", 410);

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const log = async (status: "success" | "denied", reason: string | null, fileName?: string) => {
    await service.from("download_logs").insert({
      permission_id: payload.p,
      user_id: auth.user?.id ?? null,
      product_id: null,
      file_id: payload.f,
      file_name: fileName ?? null,
      status,
      reason,
      ip_hash: ipHash,
      user_agent: ua,
    });
  };

  if (!auth.user) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = `?next=${encodeURIComponent("/account/purchases")}`;
    return NextResponse.redirect(login);
  }
  if (auth.user.id !== payload.u) {
    await log("denied", "user_mismatch");
    return denied("This download belongs to a different account.");
  }

  const { data: file } = await service.from("product_files").select("*").eq("id", payload.f).eq("is_active", true).maybeSingle();
  const { data: perm } = await service.from("download_permissions").select("product_id").eq("id", payload.p).maybeSingle();
  if (!file || !perm || file.product_id !== perm.product_id) {
    await log("denied", "file_not_in_purchase");
    return denied("File not found for this purchase.", 404);
  }

  const { data: consumed, error } = await service.rpc("consume_download", { p_permission_id: payload.p, p_user_id: auth.user.id });
  if (error || !consumed || !(consumed as { id?: string }).id) {
    await log("denied", "permission_inactive", file.file_name);
    return denied("Your download access for this product has expired, been revoked, or reached its limit. Contact support if you need help.");
  }

  const { data: signed, error: signError } = await service.storage.from("product-files").createSignedUrl(file.storage_path, 60);
  if (signError || !signed) {
    // Give the consumed download back — the customer received nothing.
    const c = consumed as { downloads_used: number };
    await service.from("download_permissions").update({ downloads_used: Math.max(c.downloads_used - 1, 0) }).eq("id", payload.p);
    await log("denied", "storage_error", file.file_name);
    return denied("The file is temporarily unavailable. Please try again shortly.", 503);
  }

  const upstream = await fetch(signed.signedUrl);
  if (!upstream.ok || !upstream.body) {
    const c = consumed as { downloads_used: number };
    await service.from("download_permissions").update({ downloads_used: Math.max(c.downloads_used - 1, 0) }).eq("id", payload.p);
    await log("denied", `storage_fetch_${upstream.status}`, file.file_name);
    return denied("The file is temporarily unavailable. Please try again shortly.", 503);
  }

  await service.from("download_logs").insert({
    permission_id: payload.p,
    user_id: auth.user.id,
    product_id: file.product_id,
    file_id: file.id,
    file_name: file.file_name,
    status: "success",
    ip_hash: ipHash,
    user_agent: ua,
  });

  const filename = file.file_name.replace(/["\\\r\n]/g, "_");
  return new NextResponse(upstream.body, {
    headers: {
      "Content-Type": file.mime_type,
      "Content-Length": String(file.size_bytes),
      "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(file.file_name)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
