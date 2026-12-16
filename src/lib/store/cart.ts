import "server-only";
import { cookies } from "next/headers";
import { createServiceClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/auth";

/**
 * Digital products: one of each per cart. Signed-in carts live in the
 * database (for abandoned-cart insight); guest carts live in a cookie and are
 * merged into the account cart at sign-in.
 */
export const CART_COOKIE = "ox_cart";
const MAX_ITEMS = 30;
const uuid = /^[0-9a-f-]{36}$/i;

async function readCookieCart() {
  const raw = (await cookies()).get(CART_COOKIE)?.value;
  try {
    const ids = JSON.parse(raw ?? "[]");
    return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === "string" && uuid.test(x)).slice(0, MAX_ITEMS) : [];
  } catch {
    return [];
  }
}

async function writeCookieCart(ids: string[]) {
  (await cookies()).set(CART_COOKIE, JSON.stringify([...new Set(ids)].slice(0, MAX_ITEMS)), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
}

async function ensureDbCart(userId: string) {
  const supabase = createServiceClient();
  const { data } = await supabase.from("carts").select("id").eq("user_id", userId).maybeSingle();
  if (data) return data.id;
  const { data: created, error } = await supabase.from("carts").insert({ user_id: userId }).select("id").single();
  if (error) {
    const { data: again } = await supabase.from("carts").select("id").eq("user_id", userId).single();
    return again!.id;
  }
  return created.id;
}

export async function getCartProductIds(): Promise<string[]> {
  const current = await getCurrentUser();
  if (!current) return readCookieCart();
  const supabase = createServiceClient();
  const { data } = await supabase.from("carts").select("id, cart_items(product_id, created_at)").eq("user_id", current.user.id).maybeSingle();
  const items = (data?.cart_items ?? []) as { product_id: string; created_at: string }[];
  return items.sort((a, b) => a.created_at.localeCompare(b.created_at)).map((i) => i.product_id);
}

export async function addToCart(productId: string) {
  if (!uuid.test(productId)) throw new Error("Invalid product");
  const supabase = createServiceClient();
  const { data: p } = await supabase.from("products").select("id").eq("id", productId).eq("status", "published").maybeSingle();
  if (!p) throw new Error("This product is not available.");
  const current = await getCurrentUser();
  if (!current) {
    const ids = await readCookieCart();
    if (!ids.includes(productId)) await writeCookieCart([...ids, productId]);
    return;
  }
  const cartId = await ensureDbCart(current.user.id);
  await supabase.from("cart_items").upsert({ cart_id: cartId, product_id: productId, quantity: 1 }, { onConflict: "cart_id,product_id", ignoreDuplicates: true });
  await supabase.from("carts").update({ updated_at: new Date().toISOString() }).eq("id", cartId);
}

export async function removeFromCart(productId: string) {
  const current = await getCurrentUser();
  if (!current) {
    await writeCookieCart((await readCookieCart()).filter((id) => id !== productId));
    return;
  }
  const supabase = createServiceClient();
  const { data: cart } = await supabase.from("carts").select("id").eq("user_id", current.user.id).maybeSingle();
  if (cart) await supabase.from("cart_items").delete().eq("cart_id", cart.id).eq("product_id", productId);
}

/** Move a guest cookie cart into the signed-in user's cart. */
export async function mergeGuestCart(userId: string) {
  const ids = await readCookieCart();
  if (!ids.length) return;
  const supabase = createServiceClient();
  const cartId = await ensureDbCart(userId);
  const { data: valid } = await supabase.from("products").select("id").in("id", ids).eq("status", "published");
  if (valid?.length) {
    await supabase.from("cart_items").upsert(valid.map((v) => ({ cart_id: cartId, product_id: v.id, quantity: 1 })), { onConflict: "cart_id,product_id", ignoreDuplicates: true });
  }
  (await cookies()).delete(CART_COOKIE);
}

/** Remove purchased items from the signed-in user's cart after an order is placed. */
export async function removeItemsFromUserCart(userId: string, productIds: string[]) {
  if (!productIds.length) return;
  const supabase = createServiceClient();
  const { data: cart } = await supabase.from("carts").select("id").eq("user_id", userId).maybeSingle();
  if (cart) await supabase.from("cart_items").delete().eq("cart_id", cart.id).in("product_id", productIds);
}
