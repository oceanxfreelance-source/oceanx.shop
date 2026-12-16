"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { addToCart, removeFromCart } from "@/lib/store/cart";
import { CURRENCY_COOKIE } from "@/lib/store/catalog";
import { isCurrency } from "@/lib/money";
import { createServiceClient } from "@/lib/supabase/admin";
import { clientIpHash, rateLimit } from "@/lib/server-utils";
import { errorMessage } from "@/lib/utils";
import type { ActionState } from "@/components/ui/form-message";

export async function addToCartAction(productId: string): Promise<{ ok?: boolean; error?: string }> {
  try {
    await addToCart(productId);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { error: errorMessage(err) };
  }
}

export async function removeFromCartAction(formData: FormData) {
  await removeFromCart(String(formData.get("productId") ?? ""));
  revalidatePath("/cart");
}

export async function setCurrencyAction(formData: FormData) {
  const c = formData.get("currency");
  if (!isCurrency(c)) return;
  (await cookies()).set(CURRENCY_COOKIE, c, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}

const emailSchema = z.string().trim().toLowerCase().email().max(254);

export async function subscribeAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { error: "Please enter a valid email address." };
  if (!(await rateLimit("newsletter", 5, 3600, await clientIpHash()))) return { error: "Too many attempts. Please try again later." };
  const supabase = createServiceClient();
  const { data: existing } = await supabase.from("newsletter_subscribers").select("id, status").eq("email", parsed.data).maybeSingle();
  if (existing) {
    if (existing.status !== "subscribed") await supabase.from("newsletter_subscribers").update({ status: "subscribed" }).eq("id", existing.id);
  } else {
    const { error } = await supabase.from("newsletter_subscribers").insert({ email: parsed.data, source: "website" });
    if (error) return { error: "Could not subscribe right now. Please try again." };
  }
  return { message: "You're subscribed. We'll email you when new products launch." };
}
