import Link from "next/link";
import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { PageHeader, Empty, FilterTabs, Pager } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = { title: "Products" };
const PAGE = 50;

export default async function AdminProducts({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  const sp = await searchParams;
  const status = sp.status ?? "";
  const page = Math.max(1, Number(sp.page) || 1);
  let q = createServiceClient()
    .from("products")
    .select("id, sku, name, status, price_mvr, price_usd, is_free, cover_image_url, sales_count, source, updated_at, product_categories(name)")
    .order("updated_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE);
  if (status) q = q.eq("status", status as "draft");
  if (sp.q) q = q.or(`name.ilike.%${sp.q.replace(/[%,()]/g, "")}%,sku.ilike.%${sp.q.replace(/[%,()]/g, "")}%`);
  const { data } = await q;
  const rows = (data ?? []).slice(0, PAGE);
  return (
    <div>
      <PageHeader title="Products" subtitle="Everything in the catalogue — AI-built and uploaded by you." actions={<Link href="/admin/products/new" className="btn btn-sm"><Plus className="size-4" />New product</Link>} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <FilterTabs basePath="/admin/products" current={status} options={[["", "All"], ["published", "Published"], ["awaiting_review", "Awaiting review"], ["draft", "Draft"], ["ai_processing", "AI processing"], ["rejected", "Rejected"], ["archived", "Archived"]]} />
        <form className="flex gap-2"><input name="q" defaultValue={sp.q} placeholder="Search name or SKU" className="input py-2" />{status && <input type="hidden" name="status" value={status} />}</form>
      </div>
      {rows.length ? (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th /><th>Product</th><th>Category</th><th>MVR</th><th>USD</th><th>Sales</th><th>Source</th><th>Updated</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <td className="w-14">{p.cover_image_url ? <img src={p.cover_image_url} alt="" className="h-9 w-12 rounded-md object-cover" /> : <div className="h-9 w-12 rounded-md bg-stone-100" />}</td>
                  <td><Link href={`/admin/products/${p.id}`} className="font-semibold hover:underline">{p.name}</Link><small className="block text-stone-500">{p.sku}</small></td>
                  <td>{(p.product_categories as { name: string } | null)?.name ?? "—"}</td>
                  <td className="whitespace-nowrap">{p.is_free ? "Free" : p.price_mvr !== null ? formatMoney(p.price_mvr, "MVR") : "—"}</td>
                  <td className="whitespace-nowrap">{p.is_free ? "Free" : p.price_usd !== null ? formatMoney(p.price_usd, "USD") : "—"}</td>
                  <td>{p.sales_count}</td>
                  <td>{p.source === "ai_factory" ? "AI Factory" : "Manual"}</td>
                  <td className="whitespace-nowrap">{formatDate(p.updated_at)}</td>
                  <td><StatusBadge status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty>No products match.</Empty>}
      <Pager page={page} hasMore={(data?.length ?? 0) > PAGE} basePath="/admin/products" params={{ status, q: sp.q }} />
    </div>
  );
}
