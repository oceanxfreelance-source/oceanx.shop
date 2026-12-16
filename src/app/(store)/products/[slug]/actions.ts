"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import type { ActionState } from "@/components/ui/form-message";

const schema = z.object({
  productId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().min(5, "Please write a few words.").max(4000),
});

/** Reviews go through RLS: only verified purchasers can insert, always as "pending". */
export async function submitReviewAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const current = await getCurrentUser();
  if (!current) return { error: "Please sign in to review." };
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.from("product_reviews").insert({
    product_id: parsed.data.productId,
    user_id: current.user.id,
    rating: parsed.data.rating,
    title: parsed.data.title || null,
    body: parsed.data.body,
  });
  if (error) return { error: error.code === "23505" ? "You have already reviewed this product." : "Only customers who bought this product can review it." };
  return { message: "Thank you! Your review will appear after it is checked." };
}
