import { NextResponse } from "next/server";
import { isAuthorizedCron, unauthorized } from "@/lib/cron";
import { enqueueJob } from "@/lib/jobs/queue";
import { runWorker } from "@/lib/jobs/worker";

export const dynamic = "force-dynamic";
// Runs the morning work right away (on Vercel Hobby the worker cron is only daily).
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return unauthorized();
  const day = new Date().toISOString().slice(0, 10);
  const ids = await Promise.all([
    enqueueJob("maintenance.expire_orders", {}, { dedupeKey: `expire:${day}` }),
    enqueueJob("maintenance.cleanup", {}, { dedupeKey: `cleanup:${day}` }),
    enqueueJob("report.scheduled", { kind: "daily" }, { dedupeKey: `report:daily:${day}` }),
    enqueueJob("meeting.standup", {}, { dedupeKey: `standup:${day}` }),
  ]);
  // Anything not finished in time stays queued for the next worker run.
  const worked = await runWorker({ budgetMs: 240_000, batchSize: 2 });
  return NextResponse.json({ queued: ids.filter(Boolean).length, worked });
}
