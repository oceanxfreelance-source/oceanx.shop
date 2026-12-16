"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createOrder, CheckoutError } from "@/lib/commerce/orders";
import { getCartProductIds, removeItemsFromUserCart } from "@/lib/store/cart";
import { isCurrency } from "@/lib/money";
import { rateLimit } from "@/lib/server-utils";
import { createServiceClient } from "@/lib/supabase/admin";
import { kickWorker } from "@/lib/jobs/kick";
import type { ActionState } from "@/components/ui/form-message";

const schema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name.").max(120),
  email: z.string().trim().toLowerCase().email("Please enter a valid email.").max(254),
  phone: z.string().trim().max(30).optional(),
  country: z.string().trim().min(2, "Please choose your country.").max(60),
  currency: z.string().refine(isCurrency, "Choose a currency."),
  discountCode: z.string().trim().max(40).optional(),
  note: z.string().trim().max(1000).optional(),
  terms: z.literal("on", { message: "Please accept the terms and refund policy." }),
});

export async function placeOrderAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const current = await getCurrentUser();
  if (!current) redirect("/login?next=/checkout");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!(await rateLimit("checkout", 10, 3600, current.user.id))) return { error: "Too many orders in a short time. Please try again later." };

  const ids = await getCartProductIds();
  if (!ids.length) return { error: "Your cart is empty." };
  const d = parsed.data;
  let result: Awaited<ReturnType<typeof createOrder>>;
  try {
    result = await createOrder({
      userId: current.user.id,
      email: d.email,
      fullName: d.fullName,
      phone: d.phone || null,
      country: d.country,
      currency: d.currency as "MVR" | "USD",
      items: ids.map((productId) => ({ productId, quantity: 1 })),
      discountCode: d.discountCode || null,
      note: d.note || null,
    });
  } catch (err) {
    if (err instanceof CheckoutError) return { error: err.message };
    console.error("checkout failed", err);
    return { error: "We could not place your order. Nothing was charged. Please try again." };
  }
  await removeItemsFromUserCart(current.user.id, ids);
  // Remember contact details for next time (only fills blanks the customer chose to give).
  await createServiceClient()
    .from("profiles")
    .update({ full_name: current.profile.full_name || d.fullName, phone: current.profile.phone || d.phone || null, country: current.profile.country || d.country })
    .eq("id", current.user.id);
  kickWorker(20_000); // send the order email promptly
  redirect(result.free ? "/account/purchases?welcome=1" : `/orders/${result.orderId}/pay`);
}
