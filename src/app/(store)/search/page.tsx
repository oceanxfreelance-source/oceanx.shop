import type { Metadata } from "next";
import { ProductGridPage } from "@/components/store/product-grid-page";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const q = (Array.isArray(params.q) ? params.q[0] : params.q) ?? "";
  return <ProductGridPage title={q ? `Results for “${q.slice(0, 60)}”` : "Search products"} subtitle={q ? null : "Search by product name, use or keyword — e.g. budget, guesthouse, invoice."} basePath="/search" params={params} />;
}
