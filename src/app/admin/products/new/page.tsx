import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { PageHeader } from "@/components/admin/ui";
import { NewProductForm } from "@/components/admin/product-forms";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  const { data } = await createServiceClient().from("product_categories").select("id, name").order("sort_order");
  return (
    <div>
      <PageHeader back={{ href: "/admin/products", label: "Products" }} title="New product" subtitle="Upload a product you made yourself. (To have the AI team build one, approve an idea or start the Product Factory.)" />
      <NewProductForm categories={data ?? []} />
    </div>
  );
}
