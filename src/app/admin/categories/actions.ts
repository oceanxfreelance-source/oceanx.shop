"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { createServiceClient } from "@/lib/supabase/admin";
import { slugify } from "@/lib/utils";
import { audit } from "@/lib/server-utils";
import type { ActionState } from "@/components/ui/form-message";

const schema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  name: z.string().trim().min(2).max(80),
  name_dv: z.string().trim().max(120).optional(),
  description: z.string().trim().max(400).optional(),
  icon: z.string().trim().max(40).optional(),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
});

export async function saveCategoryAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const d = schema.parse(Object.fromEntries(formData));
    const row = { name: d.name, name_dv: d.name_dv || null, description: d.description || null, icon: d.icon || null, sort_order: d.sort_order, is_active: formData.get("is_active") === "on" };
    const supabase = createServiceClient();
    const { error } = d.id
      ? await supabase.from("product_categories").update(row).eq("id", d.id)
      : await supabase.from("product_categories").insert({ ...row, slug: slugify(d.name), is_active: true });
    if (error) return { error: error.code === "23505" ? "A category with this name already exists." : error.message };
    await audit({ actorId: admin.user.id, action: d.id ? "category.updated" : "category.created", entityType: "product_category", entityId: d.id || null, after: row });
    revalidatePath("/admin/categories");
    revalidatePath("/", "layout");
    return { ok: true, message: d.id ? "Saved." : "Category added." };
  });
}
