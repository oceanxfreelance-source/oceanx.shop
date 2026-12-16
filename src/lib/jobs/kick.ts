import "server-only";
import { after } from "next/server";
import { runWorker } from "./worker";

/**
 * Process freshly queued jobs right after the response is sent, so users
 * see results quickly. Best-effort only: anything left over (or lost if the
 * instance stops) is picked up by the cron worker, because jobs live in Postgres.
 */
export function kickWorker(budgetMs = 45_000) {
  after(async () => {
    try {
      await runWorker({ budgetMs, batchSize: 2 });
    } catch (err) {
      console.error("kickWorker", err);
    }
  });
}
