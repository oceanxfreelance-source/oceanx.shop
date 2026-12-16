"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { prepareUploadAction, registerUploadAction } from "@/app/admin/products/actions";

/** Uploads go browser → private storage via a one-time signed URL, then the server verifies and records them. */
export function Uploader({ productId, kind, accept, label, imageKind }: { productId: string; kind: "file" | "image"; accept: string; label: string; imageKind?: "cover" | "gallery" | "preview" }) {
  const [busy, setBusy] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const supabase = createClient();
    for (const file of Array.from(files)) {
      setBusy(file.name);
      try {
        const prep = await prepareUploadAction({ productId, kind, fileName: file.name, size: file.size });
        if ("error" in prep) throw new Error(prep.error);
        const { error } = await supabase.storage.from(prep.bucket).uploadToSignedUrl(prep.path, prep.token, file, { contentType: file.type || undefined });
        if (error) throw new Error(error.message);
        const reg = await registerUploadAction({ productId, kind, path: prep.path, fileName: file.name, imageKind });
        if (reg?.error) throw new Error(reg.error);
        toast.success(`${file.name} uploaded`);
      } catch (err) {
        toast.error(`${file.name}: ${err instanceof Error ? err.message : "upload failed"}`);
      }
    }
    setBusy(null);
    if (input.current) input.current.value = "";
    router.refresh();
  }
  return (
    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300 px-4 py-4 text-[13.5px] text-stone-600 hover:border-ink">
      {busy ? <><Loader2 className="size-4 animate-spin" />Uploading {busy}…</> : <><Upload className="size-4" />{label}</>}
      <input ref={input} type="file" accept={accept} multiple={imageKind !== "cover"} disabled={Boolean(busy)} className="sr-only" onChange={(e) => upload(e.target.files)} />
    </label>
  );
}
