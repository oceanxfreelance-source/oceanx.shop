import { NextResponse } from "next/server";
import { isAuthorizedCron, unauthorized } from "@/lib/cron";
import { enqueueJob } from "@/lib/jobs/queue";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return unauthorized();
  const day = new Date().toISOString().slice(0, 10);
  const ids = await Promise.all([
    enqueueJob("maintenance.expire_orders", {}, { dedupeKey: `expire:${day}` }),
    enqueueJob("maintenance.cleanup", {}, { dedupeKey: `cleanup:${day}` }),
    enqueueJob("report.scheduled", { kind: "daily" }, { dedupeKey: `report:daily:${day}` }),
  ]);
  return NextResponse.json({ queued: ids.filter(Boolean).length });
}
