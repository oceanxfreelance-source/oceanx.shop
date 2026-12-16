import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { env } from "@/lib/env";

let cached: ReturnType<typeof createClient<Database>> | null = null;

/**
 * Service-role client. Bypasses RLS — use ONLY in server code after the
 * caller's permissions have been checked, or in trusted automation (jobs,
 * webhooks, delivery). Never import from client components.
 */
export function createServiceClient() {
  if (!cached) {
    cached = createClient<Database>(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cached;
}

export type ServiceClient = ReturnType<typeof createServiceClient>;
