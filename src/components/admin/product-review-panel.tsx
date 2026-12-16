import Link from "next/link";
import { CircleCheck, CircleX, TriangleAlert, FileText } from "lucide-react";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatMoney } from "@/lib/money";
import { formatBytes } from "@/lib/utils";
import { Section } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import type { QaReport } from "@/lib/factory/build";

/** Everything the CEO needs to judge a product before publishing it. */
export async function ProductReviewPanel({ productId }: { productId: string }) {
  const supabase = createServiceClient();
  const [{ data: p }, { data: images }, { data: files }] = await Promise.all([
    supabase.from("products").select("*, product_categories(name)").eq("id", productId).maybeSingle(),
    supabase.from("product_images").select("id, url, kind").eq("product_id", productId).order("sort_order"),
    supabase.from("product_files").select("id, file_name, file_format, size_bytes").eq("product_id", productId).eq("is_active", true).order("sort_order"),
  ]);
  if (!p) return <Section title="Product">This product no longer exists.</Section>;
  const { data: project } = p.factory_project_id
    ? await supabase.from("factory_projects").select("id, qa_report, revision").eq("id", p.factory_project_id).maybeSingle()
    : { data: null };
  const qa = project?.qa_report as unknown as QaReport | null;
  return (
    <>
      <Section title="Product" actions={<div className="flex items-center gap-2"><StatusBadge status={p.status} /><Link href={`/admin/products/${p.id}`} className="btn-ghost btn-sm">Edit listing</Link></div>}>
        <div className="grid gap-5 md:grid-cols-[260px_1fr]">
          <div className="space-y-2">
            {images?.slice(0, 3).map((i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <a key={i.id} href={i.url} target="_blank" rel="noreferrer"><img src={i.url} alt={i.kind} className="w-full rounded-xl border border-line" /></a>
            ))}
          </div>
          <div className="space-y-3 text-[14px]">
            <div><b className="text-[18px]">{p.name}</b>{p.name_dv && <span className="dv ml-2 text-stone-500">{p.name_dv}</span>}</div>
            <p className="text-stone-600">{p.short_description}</p>
            <div className="flex flex-wrap gap-2">
              <span className="chip bg-stone-100">{(p.product_categories as { name: string } | null)?.name ?? "No category"}</span>
              <span className="chip bg-stone-100">MVR: {p.price_mvr === null ? "not sold" : formatMoney(p.price_mvr, "MVR")}</span>
              <span className="chip bg-stone-100">USD: {p.price_usd === null ? "not sold" : formatMoney(p.price_usd, "USD")}</span>
              <span className="chip bg-stone-100">SKU {p.sku}</span>
              <span className="chip bg-stone-100">v{p.version}</span>
            </div>
            <div>
              <b className="mb-1.5 block">Files the customer receives</b>
              <ul className="space-y-1.5">
                {files?.map((f) => (
                  <li key={f.id}>
                    <a href={`/api/admin/files/product/${f.id}`} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 hover:border-ink">
                      <FileText className="size-4 text-stone-500" /><span className="flex-1 truncate">{f.file_name}</span><small className="text-stone-500">{f.file_format.toUpperCase()} · {formatBytes(f.size_bytes)}</small>
                    </a>
                  </li>
                ))}
                {!files?.length && <li className="text-red-600">No files — cannot be published.</li>}
              </ul>
              <p className="mt-1.5 text-[12px] text-stone-500">Download and open each file before approving.</p>
            </div>
          </div>
        </div>
      </Section>
      {qa && (
        <Section title={`Quality check · ${qa.score}/100`} actions={<StatusBadge status={qa.passed ? "completed" : "failed"} label={qa.passed ? "Passed" : "Failed"} />}>
          <p className="mb-3 text-[14px] text-stone-600">{qa.summary}</p>
          <ul className="space-y-1.5 text-[13.5px]">
            {qa.checks.map((c, i) => (
              <li key={i} className="flex items-start gap-2">
                {c.status === "pass" ? <CircleCheck className="mt-0.5 size-4 flex-none text-green-600" /> : c.status === "warn" ? <TriangleAlert className="mt-0.5 size-4 flex-none text-amber-600" /> : <CircleX className="mt-0.5 size-4 flex-none text-red-600" />}
                <span><b>{c.name}</b> — {c.detail}</span>
              </li>
            ))}
          </ul>
          {project && <Link href={`/admin/factory/${project.id}`} className="mt-3 inline-block text-[13px] underline">Factory history (revision {project.revision})</Link>}
        </Section>
      )}
    </>
  );
}
