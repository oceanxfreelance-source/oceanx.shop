"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { createServiceClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/server-utils";
import type { ActionState } from "@/components/ui/form-message";

const opt = (v: FormDataEntryValue | null) => (v === "" || v === null ? undefined : v);

export async function createDiscountAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const d = z
      .object({
        code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/, "Code: 3–32 letters, numbers, - or _."),
        description: z.string().trim().max(200).optional(),
        discount_type: z.enum(["percent", "fixed"]),
        value: z.coerce.number().positive("Value must be above 0."),
        currency: z.enum(["MVR", "USD"]).optional(),
        min_order_amount: z.coerce.number().min(0).optional(),
        max_uses: z.coerce.number().int().positive().optional(),
        per_customer_limit: z.coerce.number().int().positive().optional(),
        starts_at: z.string().optional(),
        ends_at: z.string().optional(),
      })
      .parse(Object.fromEntries([...formData.entries()].map(([k, v]) => [k, opt(v)])));
    if (d.discount_type === "percent" && d.value > 100) return { error: "A percentage can't exceed 100." };
    if (d.discount_type === "fixed" && !d.currency) return { error: "A fixed discount needs a currency (MVR or USD)." };
    const { error } = await createServiceClient().from("discount_codes").insert({
      code: d.code, description: d.description ?? null, discount_type: d.discount_type, value: d.value,
      currency: d.currency ?? null, min_order_amount: d.min_order_amount ?? null, max_uses: d.max_uses ?? null, per_customer_limit: d.per_customer_limit ?? null,
      starts_at: d.starts_at ? new Date(d.starts_at).toISOString() : null, ends_at: d.ends_at ? new Date(d.ends_at).toISOString() : null, created_by: admin.user.id,
    });
    if (error) return { error: error.code === "23505" ? "That code already exists." : error.message };
    await audit({ actorId: admin.user.id, action: "discount.created", entityType: "discount_code", after: d });
    revalidatePath("/admin/discounts");
    return { ok: true, message: `Code ${d.code} created.` };
  });
}

export async function toggleDiscountAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const id = z.string().uuid().parse(formData.get("id"));
    const active = formData.get("active") === "1";
    const { error } = await createServiceClient().from("discount_codes").update({ is_active: active }).eq("id", id);
    if (error) throw new Error(error.message);
    await audit({ actorId: admin.user.id, action: active ? "discount.enabled" : "discount.disabled", entityType: "discount_code", entityId: id });
    revalidatePath("/admin/discounts");
    return { ok: true, message: active ? "Enabled." : "Disabled." };
  });
}
