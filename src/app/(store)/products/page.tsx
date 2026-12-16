import type { Metadata } from "next";
import { ProductGridPage } from "@/components/store/product-grid-page";

export const metadata: Metadata = { title: "All products", description: "Spreadsheets, templates, planners and toolkits from OceanX Digital." };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <ProductGridPage title="All products" subtitle="Ready-to-use digital products. Download from your account after payment is verified." basePath="/products" params={await searchParams} />;
}
