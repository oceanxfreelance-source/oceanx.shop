"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { createServiceClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/server-utils";
import type { ActionState } from "@/components/ui/form-message";

export async function updateCustomerAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const id = z.string().uuid().parse(formData.get("id"));
    const notes = String(formData.get("internal_notes") ?? "").slice(0, 4000);
    const blocked = formData.get("is_blocked") === "on";
    const supabase = createServiceClient();
    const { data: before } = await supabase.from("customers").select("is_blocked, internal_notes").eq("id", id).single();
    const { error } = await supabase.from("customers").update({ internal_notes: notes || null, is_blocked: blocked }).eq("id", id);
    if (error) throw new Error(error.message);
    await audit({ actorId: admin.user.id, action: "customer.updated", entityType: "customer", entityId: id, before, after: { is_blocked: blocked } });
    revalidatePath(`/admin/customers/${id}`);
    return { ok: true, message: blocked ? "Saved. This customer can no longer place orders." : "Saved." };
  });
}
