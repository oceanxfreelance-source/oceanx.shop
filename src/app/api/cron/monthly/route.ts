import { NextResponse } from "next/server";
import { isAuthorizedCron, unauthorized } from "@/lib/cron";
import { enqueueJob } from "@/lib/jobs/queue";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return unauthorized();
  const month = new Date().toISOString().slice(0, 7);
  const id = await enqueueJob("report.scheduled", { kind: "monthly_business" }, { dedupeKey: `report:monthly:${month}` });
  return NextResponse.json({ queued: id ? 1 : 0 });
}
