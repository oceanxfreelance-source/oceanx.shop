import "server-only";
import { randomUUID } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/admin";
import type { Json, Tables } from "@/lib/supabase/database.types";
import { errorMessage } from "@/lib/utils";
import { backoffSeconds, type JobType } from "./queue";
import { jobHandlers, PermanentJobError } from "./handlers";

export type Job = Tables<"jobs">;

/**
 * Claims and runs ready jobs until the time budget is spent. Safe to run
 * concurrently: claiming uses FOR UPDATE SKIP LOCKED with a lease, and jobs
 * whose worker crashed are re-claimed after the lease expires.
 */
export async function runWorker({ budgetMs = 50_000, batchSize = 3 } = {}) {
  const supabase = createServiceClient();
  const workerId = `worker-${randomUUID().slice(0, 8)}`;
  const started = Date.now();
  const summary = { processed: 0, succeeded: 0, failed: 0, retried: 0 };

  while (Date.now() - started < budgetMs) {
    const { data: jobs, error } = await supabase.rpc("claim_jobs", {
      p_worker: workerId,
      p_limit: batchSize,
      p_lease_seconds: 600,
    });
    if (error) throw new Error(`claim_jobs failed: ${error.message}`);
    if (!jobs || jobs.length === 0) break;

    await Promise.all(
      jobs.map(async (job) => {
        summary.processed++;
        const outcome = await runJob(job);
        summary[outcome]++;
      }),
    );
  }
  return summary;
}

async function runJob(job: Job): Promise<"succeeded" | "failed" | "retried"> {
  const supabase = createServiceClient();
  const handler = jobHandlers[job.type as JobType];

  try {
    if (!handler) throw new PermanentJobError(`No handler registered for job type "${job.type}"`);
    const result = await handler(job.payload as Record<string, unknown>, job);
    await supabase
      .from("jobs")
      .update({
        status: "succeeded",
        result: (result ?? null) as NonNullable<Json>,
        finished_at: new Date().toISOString(),
        locked_until: null,
        last_error: null,
      })
      .eq("id", job.id);
    return "succeeded";
  } catch (err) {
    const message = errorMessage(err).slice(0, 2000);
    const permanent = err instanceof PermanentJobError;
    const exhausted = job.attempts >= job.max_attempts;

    if (permanent || exhausted) {
      await supabase
        .from("jobs")
        .update({
          status: permanent ? "failed" : "dead",
          last_error: message,
          finished_at: new Date().toISOString(),
          locked_until: null,
        })
        .eq("id", job.id);
      await handlerFailureHook(job, message);
      return "failed";
    }

    const retryAt = new Date(Date.now() + backoffSeconds(job.attempts) * 1000);
    await supabase
      .from("jobs")
      .update({ status: "queued", last_error: message, run_at: retryAt.toISOString(), locked_until: null })
      .eq("id", job.id);
    return "retried";
  }
}

/** Lets domain code react when a job gives up (e.g. mark the AI task failed). */
async function handlerFailureHook(job: Job, message: string) {
  try {
    const { onJobFailed } = await import("./handlers");
    await onJobFailed(job, message);
  } catch (hookErr) {
    console.error("job failure hook error", errorMessage(hookErr));
  }
}
