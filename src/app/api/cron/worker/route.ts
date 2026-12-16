import { NextResponse } from "next/server";
import { isAuthorizedCron, unauthorized } from "@/lib/cron";
import { runWorker } from "@/lib/jobs/worker";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Runs queued background jobs (scheduled every minute in vercel.json). */
export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return unauthorized();
  const summary = await runWorker({ budgetMs: 270_000, batchSize: 3 });
  return NextResponse.json(summary);
}
