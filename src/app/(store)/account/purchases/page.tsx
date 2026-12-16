import Link from "next/link";
import type { Metadata } from "next";
import { Download, FileText } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getPurchasesWithLinks } from "@/lib/commerce/delivery";
import { formatBytes, formatDate } from "@/lib/utils";
import { ProductCover } from "@/components/store/product-cover";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = { title: "My purchases" };

const STATUS_TEXT: Record<string, string> = {
  revoked: "Access to this product was revoked. Contact support if you think this is a mistake.",
  inactive: "This order is not paid, so downloads are not available.",
  expired: "Your download period has ended. Contact support if you need a new link.",
  limit_reached: "You have used all downloads for this purchase. Contact support if you need more.",
};

export default async function PurchasesPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { user } = await requireUser("/account/purchases");
  const purchases = await getPurchasesWithLinks(user.id);
  const welcome = (await searchParams).welcome;
  return (
    <div>
      <h1 className="h-display text-[30px]">My purchases</h1>
      <p className="mb-6 text-stone-500">Download links are created fresh each time you open this page and expire after a few minutes for your security.</p>
      {welcome && <p className="mb-6 rounded-xl bg-green-50 p-3 text-[14px] text-green-800">Your free products are ready below.</p>}
      {purchases.length === 0 ? (
        <div className="card p-10 text-center text-stone-500">You haven&apos;t bought anything yet. <Link href="/products" className="font-semibold text-ink underline">Browse products</Link></div>
      ) : (
        <div className="space-y-4">
          {purchases.map((p) => (
            <article key={p.permission.id} className="card p-5">
              <div className="flex flex-wrap items-start gap-4">
                <div className="w-28 flex-none overflow-hidden rounded-xl"><ProductCover name={p.product?.name ?? "Product"} url={p.product?.cover_image_url ?? null} /></div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[17px] font-bold">{p.product?.slug ? <Link href={`/products/${p.product.slug}`} className="hover:underline">{p.product.name}</Link> : p.product?.name}</h2>
                    <StatusBadge status={p.status === "active" ? "active" : p.status} />
                  </div>
                  <p className="mt-1 text-[13px] text-stone-500">
                    Order {p.order.order_number} · Version {p.product?.version} · {p.permission.downloads_used}/{p.permission.max_downloads} downloads used
                    {p.permission.expires_at && ` · Access until ${formatDate(p.permission.expires_at)}`}
                  </p>
                  {p.status !== "active" && <p className="mt-2 text-[13.5px] text-amber-700">{STATUS_TEXT[p.status]}</p>}
                </div>
              </div>
              {p.status === "active" && (
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {p.files.map((f) => (
                    <li key={f.id}>
                      <a href={f.href!} className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-3 hover:border-ink" rel="nofollow">
                        <FileText className="size-5 text-stone-500" />
                        <span className="min-w-0 flex-1"><b className="block truncate text-[14px]">{f.file_name}</b><small className="text-stone-500">{f.file_format.toUpperCase()} · {formatBytes(f.size_bytes)}</small></span>
                        <Download className="size-4" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              {p.status === "active" && p.product?.instructions && (
                <details className="mt-3 text-[14px]"><summary className="cursor-pointer text-stone-600">How to use</summary><p className="mt-2 whitespace-pre-line text-stone-600">{p.product.instructions}</p></details>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
