import { NextResponse } from "next/server";
import { isAuthorizedCron, unauthorized } from "@/lib/cron";
import { enqueueJob } from "@/lib/jobs/queue";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return unauthorized();
  const week = new Date().toISOString().slice(0, 10);
  const ids = await Promise.all([
    enqueueJob("report.scheduled", { kind: "weekly_finance" }, { dedupeKey: `report:wf:${week}` }),
    enqueueJob("report.scheduled", { kind: "weekly_marketing" }, { dedupeKey: `report:wm:${week}` }),
    enqueueJob("report.scheduled", { kind: "weekly_health" }, { dedupeKey: `report:wh:${week}` }),
    enqueueJob("ideas.generate", {}, { dedupeKey: `ideas:${week}` }),
  ]);
  return NextResponse.json({ queued: ids.filter(Boolean).length });
}
