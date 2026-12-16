/**
 * Local background worker: processes the job queue continuously.
 * In production Vercel Cron calls /api/cron/worker instead.
 *   npm run worker
 */
import { runWorker } from "../src/lib/jobs/worker";

async function loop() {
  console.log("OceanX worker started. Ctrl+C to stop.");
  for (;;) {
    try {
      const s = await runWorker({ budgetMs: 25_000, batchSize: 3 });
      if (s.processed) console.log(new Date().toISOString(), s);
    } catch (err) {
      console.error("worker error", err);
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}
loop();
