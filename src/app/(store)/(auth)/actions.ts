"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { mergeGuestCart } from "@/lib/store/cart";
import { clientIpHash, rateLimit } from "@/lib/server-utils";
import { env } from "@/lib/env";
import { safeNextPath } from "@/lib/utils";
import { isUsernameEmail, loginIdToEmail } from "@/lib/usernames";
import type { ActionState } from "@/components/ui/form-message";

const email = z.string().trim().toLowerCase().email("Please enter a valid email address.").max(254);
const password = z.string().min(8, "Password must be at least 8 characters.").max(128);

export async function signInAction(_: ActionState, formData: FormData): Promise<ActionState> {
  // Staff may type a username ("admin") instead of an email address.
  const loginId = String(formData.get("email") ?? "").trim();
  const parsed = z
    .object({ email: z.string().email("Enter your email address or username.").max(254), password: z.string().min(1, "Enter your password.").max(128) })
    .safeParse({ email: loginId ? loginIdToEmail(loginId) : "", password: formData.get("password") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const ip = await clientIpHash();
  if (!(await rateLimit("signin", 10, 900, `${ip}:${parsed.data.email}`))) return { error: "Too many sign-in attempts. Please wait 15 minutes." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    return { error: error?.code === "email_not_confirmed" ? "Please confirm your email first — check your inbox for the link." : "Incorrect email or password." };
  }
  await mergeGuestCart(data.user.id);
  revalidatePath("/", "layout");
  redirect(safeNextPath(String(formData.get("next") ?? ""), "/account"));
}

export async function signUpAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      fullName: z.string().trim().min(2, "Please enter your name.").max(120),
      email,
      password,
      country: z.string().trim().max(60).optional(),
      marketing: z.string().optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (isUsernameEmail(parsed.data.email)) return { error: "Please use your own email address." };
  if (!(await rateLimit("signup", 5, 3600, await clientIpHash()))) return { error: "Too many sign-ups from this network. Please try again later." };
  const next = safeNextPath(String(formData.get("next") ?? ""), "/account");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${env.siteUrl}/auth/callback?next=${encodeURIComponent(next)}`,
      data: { full_name: parsed.data.fullName, country: parsed.data.country || null, marketing_opt_in: parsed.data.marketing === "on" },
    },
  });
  if (error) {
    if (error.code === "weak_password") return { error: "Please choose a stronger password." };
    return { error: "We couldn't create your account. If you already have one, try signing in." };
  }
  if (data.session && data.user) {
    await mergeGuestCart(data.user.id);
    revalidatePath("/", "layout");
    redirect(next);
  }
  return { ok: true, message: `Almost done! We sent a confirmation link to ${parsed.data.email}. Open it to activate your account.` };
}

export async function forgotPasswordAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = email.safeParse(formData.get("email"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!(await rateLimit("forgot", 5, 3600, await clientIpHash()))) return { error: "Too many requests. Please try again later." };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${env.siteUrl}/auth/callback?next=/reset-password` });
  // Same answer whether or not the account exists (no account enumeration).
  return { ok: true, message: "If an account exists for that email, a reset link is on its way." };
}

export async function resetPasswordAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ password, confirm: z.string() }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data.password !== parsed.data.confirm) return { error: "Passwords do not match." };
  const supabase = await createClient();
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return { error: "Your reset link has expired. Please request a new one." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.code === "same_password" ? "Choose a password different from your old one." : "Could not update your password. Please try again." };
  redirect("/account?password=updated");
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
