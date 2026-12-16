"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { createServiceClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/server-utils";
import type { ActionState } from "@/components/ui/form-message";

export async function addExpenseAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const d = z
      .object({
        category: z.enum(["ai", "hosting", "software", "marketing", "payment_fees", "other"]),
        description: z.string().trim().min(2).max(300),
        vendor: z.string().trim().max(120).optional(),
        currency: z.enum(["MVR", "USD"]),
        amount: z.coerce.number().min(0).max(100_000_000),
        expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      })
      .parse(Object.fromEntries(formData));
    const { error } = await createServiceClient().from("expenses").insert({ ...d, vendor: d.vendor || null, source: "manual", recorded_by: admin.user.id });
    if (error) throw new Error(error.message);
    await audit({ actorId: admin.user.id, action: "expense.added", entityType: "expense", after: d });
    revalidatePath("/admin/finance");
    return { ok: true, message: "Expense recorded." };
  });
}

export async function deleteExpenseAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const id = z.string().uuid().parse(formData.get("id"));
    const { data } = await createServiceClient().from("expenses").delete().eq("id", id).select("*").single();
    await audit({ actorId: admin.user.id, action: "expense.deleted", entityType: "expense", entityId: id, before: data });
    revalidatePath("/admin/finance");
    return { ok: true, message: "Deleted." };
  }, { ownerOnly: true });
}

export async function addRateAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const d = z.object({ rate: z.coerce.number().positive().max(10000), effective_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), source: z.string().trim().min(2, "Say where the rate comes from (e.g. your bank).").max(120) }).parse(Object.fromEntries(formData));
    const { error } = await createServiceClient().from("exchange_rates").insert({ base_currency: "USD", quote_currency: "MVR", rate: d.rate, effective_date: d.effective_date, source: d.source, recorded_by: admin.user.id });
    if (error) throw new Error(error.message);
    await audit({ actorId: admin.user.id, action: "exchange_rate.recorded", entityType: "exchange_rate", after: d });
    revalidatePath("/admin/finance");
    return { ok: true, message: "Rate recorded. It is used only for the combined view; prices are never converted." };
  }, { ownerOnly: true });
}
