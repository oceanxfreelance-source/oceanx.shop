import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/database.types";

export type Profile = Tables<"profiles">;

/** Verified current user + profile (null when signed out). Cached per request. */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  if (!profile) return null;
  return { user: data.user, profile };
});

export async function requireUser(next = "/account") {
  const current = await getCurrentUser();
  if (!current) redirect(`/login?next=${encodeURIComponent(next)}`);
  return current;
}

export function isAdminRole(role: string | null | undefined) {
  return role === "owner" || role === "admin";
}

/** For admin pages: redirects non-admins away. */
export async function requireAdmin() {
  const current = await getCurrentUser();
  if (!current) redirect("/login?next=/admin");
  if (!isAdminRole(current.profile.role)) redirect("/account");
  return current;
}

/** For server actions / route handlers: throws instead of redirecting. */
export async function assertAdmin() {
  const current = await getCurrentUser();
  if (!current || !isAdminRole(current.profile.role)) {
    throw new AuthorizationError("Administrator access required.");
  }
  return current;
}

export async function assertOwner() {
  const current = await getCurrentUser();
  if (!current || current.profile.role !== "owner") {
    throw new AuthorizationError("Only the owner can perform this action.");
  }
  return current;
}

export async function assertUser() {
  const current = await getCurrentUser();
  if (!current) throw new AuthorizationError("Please sign in.");
  return current;
}

export class AuthorizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthorizationError";
  }
}
