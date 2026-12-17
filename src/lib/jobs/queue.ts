import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";

/**
 * All background job types. Payloads are validated by their handlers.
 */
export type JobType =
  | "email.send"
  | "ai.task.run"
  | "ai.task.synthesize"
  | "ai.chat.reply"
  | "ai.meeting.turn"
  | "ai.meeting.summarize"
  | "meeting.standup"
  | "factory.plan"
  | "factory.generate"
  | "factory.qa"
  | "factory.localize"
  | "ideas.generate"
  | "support.reply"
  | "receipt.analyze"
  | "report.scheduled"
  | "maintenance.expire_orders"
  | "maintenance.cleanup";

export interface EnqueueOptions {
  runAt?: Date;
  priority?: number;
  maxAttempts?: number;
  /** While a job with the same key is queued/running, duplicates are skipped. */
  dedupeKey?: string;
}

export async function enqueueJob(type: JobType, payload: Record<string, unknown>, opts: EnqueueOptions = {}) {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("jobs")
    .insert({
      type,
      payload: payload as NonNullable<Json>,
      run_at: (opts.runAt ?? new Date()).toISOString(),
      priority: opts.priority ?? 100,
      max_attempts: opts.maxAttempts ?? 5,
      dedupe_key: opts.dedupeKey ?? null,
    })
    .select("id")
    .single();

  if (error) {
    // Unique violation on dedupe key: an identical job is already pending.
    if (error.code === "23505" && opts.dedupeKey) return null;
    throw new Error(`Failed to enqueue ${type}: ${error.message}`);
  }
  return data.id;
}

/** Exponential backoff with jitter: 30s, 2m, 8m, 32m … capped at 6h. */
export function backoffSeconds(attempt: number) {
  const base = Math.min(30 * 4 ** Math.max(0, attempt - 1), 6 * 3600);
  return Math.round(base * (0.8 + Math.random() * 0.4));
}
