import { NextResponse } from "next/server";
import { assertAdmin } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const SOURCES = {
  receipt: { table: "payment_receipts", bucket: "receipts", name: "file_name", mime: "mime_type" },
  output: { table: "ai_task_outputs", bucket: "ai-outputs", name: "file_name", mime: "mime_type" },
  product: { table: "product_files", bucket: "product-files", name: "file_name", mime: "mime_type" },
} as const;

/** Admin-only viewing of private files (receipts, AI outputs, product files). */
export async function GET(request: Request, ctx: { params: Promise<{ kind: string; id: string }> }) {
  try {
    await assertAdmin();
  } catch {
    return new NextResponse("Forbidden", { status: 403 });
  }
  const { kind, id } = await ctx.params;
  const source = SOURCES[kind as keyof typeof SOURCES];
  if (!source || !/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse("Not found", { status: 404 });
  const supabase = createServiceClient();
  const { data: row } = await supabase.from(source.table).select("storage_path, file_name, mime_type").eq("id", id).maybeSingle();
  if (!row?.storage_path) return new NextResponse("Not found", { status: 404 });
  const { data, error } = await supabase.storage.from(source.bucket).download(row.storage_path);
  if (error || !data) return new NextResponse("File unavailable", { status: 502 });
  const inline = new URL(request.url).searchParams.get("inline") === "1" && /^(image\/(png|jpeg|webp)|application\/pdf|text\/)/.test(row.mime_type ?? "");
  const fileName = (row.file_name ?? "file").replace(/[^A-Za-z0-9._ -]+/g, "_");
  return new NextResponse(data.stream(), {
    headers: {
      "Content-Type": row.mime_type ?? "application/octet-stream",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'",
    },
  });
}
