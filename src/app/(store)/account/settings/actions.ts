"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/components/ui/form-message";

export async function updateProfileAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const current = await getCurrentUser();
  if (!current) return { error: "Please sign in again." };
  const parsed = z
    .object({
      fullName: z.string().trim().min(2, "Please enter your name.").max(120),
      phone: z.string().trim().max(30).optional(),
      country: z.string().trim().max(60).optional(),
      currency: z.enum(["MVR", "USD"]),
      language: z.enum(["en", "dv"]),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const supabase = createServiceClient();
  // Only safe, customer-editable columns: role and email are never taken from the form.
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: d.fullName,
      phone: d.phone || null,
      country: d.country || null,
      preferred_currency: d.currency,
      preferred_language: d.language,
      marketing_opt_in: formData.get("marketing") === "on",
      order_emails: formData.get("orderEmails") === "on",
    })
    .eq("id", current.user.id);
  if (error) return { error: "Could not save your settings." };
  await supabase.from("customers").update({ full_name: d.fullName, phone: d.phone || null, country: d.country || null }).eq("profile_id", current.user.id);
  revalidatePath("/account", "layout");
  return { ok: true, message: "Saved." };
}

export async function changePasswordAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const current = await getCurrentUser();
  if (!current) return { error: "Please sign in again." };
  const parsed = z.object({ current: z.string().min(1, "Enter your current password."), password: z.string().min(8, "New password must be at least 8 characters.").max(128) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error: authErr } = await supabase.auth.signInWithPassword({ email: current.user.email!, password: parsed.data.current });
  if (authErr) return { error: "Your current password is incorrect." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.code === "same_password" ? "Choose a different password." : "Could not change your password." };
  return { ok: true, message: "Password changed." };
}
