import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCategories } from "@/lib/store/catalog";
import { ProductGridPage } from "@/components/store/product-grid-page";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = (await getCategories()).find((x) => x.slug === slug);
  return c ? { title: c.name, description: c.description ?? undefined } : {};
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const c = (await getCategories()).find((x) => x.slug === slug);
  if (!c) notFound();
  return <ProductGridPage title={c.name} subtitle={c.description} basePath={`/categories/${slug}`} category={slug} params={await searchParams} />;
}
