import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { env } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";

/** Salted hash of the client IP (we never store raw IPs). */
export async function clientIpHash() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`${env.ipHashSalt}:${ip}`).digest("hex").slice(0, 32);
}

export async function userAgent() {
  const h = await headers();
  return (h.get("user-agent") ?? "").slice(0, 300);
}

/**
 * Database-backed fixed-window rate limit. Returns true when allowed.
 * Fails open (allows) only if the limiter itself errors, and logs it.
 */
export async function rateLimit(bucket: string, limit: number, windowSeconds: number, identity?: string) {
  const id = identity ?? (await clientIpHash());
  const { data, error } = await createServiceClient().rpc("check_rate_limit", {
    p_key: `${bucket}:${id}`,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("rate limit check failed", error.message);
    return true;
  }
  return Boolean(data);
}

export class RateLimitError extends Error {
  constructor(message = "Too many requests. Please wait a moment and try again.") {
    super(message);
    this.name = "RateLimitError";
  }
}

export async function audit(entry: {
  actorId?: string | null;
  actorType?: "user" | "ai" | "system";
  actorLabel?: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
}) {
  const { error } = await createServiceClient()
    .from("audit_logs")
    .insert({
      actor_id: entry.actorId ?? null,
      actor_type: entry.actorType ?? "user",
      actor_label: entry.actorLabel ?? null,
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId ?? null,
      before_data: (entry.before ?? null) as NonNullable<Json>,
      after_data: (entry.after ?? null) as NonNullable<Json>,
    });
  if (error) console.error("audit log insert failed", error.message);
}

/** Notify all admins (user_id null) or a specific user. */
export async function notify(n: { userId?: string | null; type: string; title: string; body?: string; link?: string }) {
  const { error } = await createServiceClient().from("notifications").insert({
    user_id: n.userId ?? null,
    type: n.type,
    title: n.title,
    body: n.body ?? null,
    link: n.link ?? null,
  });
  if (error) console.error("notification insert failed", error.message);
}
