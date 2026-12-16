import { NextResponse } from "next/server";
import { Webhook } from "svix";
import { env } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";

export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = {
  "email.delivered": "delivered",
  "email.delivery_delayed": "delayed",
  "email.bounced": "bounced",
  "email.complained": "complained",
  "email.failed": "failed",
};
// Later states never go backwards (e.g. a late "delayed" after "delivered").
const RANK: Record<string, number> = { pending: 0, accepted: 1, delayed: 2, delivered: 3, failed: 3, bounced: 4, complained: 5 };

/** Resend delivery events, signature-verified (Svix). The only source of "delivered". */
export async function POST(request: Request) {
  const secret = env.resendWebhookSecret;
  if (!secret) return new NextResponse("Webhook not configured", { status: 503 });
  const body = await request.text();
  let event: { type: string; created_at?: string; data?: { email_id?: string } };
  try {
    event = new Webhook(secret).verify(body, {
      "svix-id": request.headers.get("svix-id") ?? "",
      "svix-timestamp": request.headers.get("svix-timestamp") ?? "",
      "svix-signature": request.headers.get("svix-signature") ?? "",
    }) as unknown as typeof event;
  } catch {
    return new NextResponse("Invalid signature", { status: 401 });
  }

  const messageId = event.data?.email_id;
  if (!messageId) return NextResponse.json({ ignored: true });
  const supabase = createServiceClient();
  const { data: log } = await supabase.from("email_logs").select("id, status, events").eq("provider_message_id", messageId).maybeSingle();
  if (!log) return NextResponse.json({ ignored: "unknown message" });

  const events = Array.isArray(log.events) ? (log.events as Json[]) : [];
  const update: { events: NonNullable<Json>; status?: string } = { events: [...events, { type: event.type, at: event.created_at ?? new Date().toISOString() }].slice(-30) };
  const next = STATUS[event.type];
  if (next && (RANK[next] ?? 0) >= (RANK[log.status] ?? 0)) update.status = next;
  await supabase.from("email_logs").update(update).eq("id", log.id);
  if (event.type === "email.bounced" || event.type === "email.complained") {
    const { data: row } = await supabase.from("email_logs").select("to_email").eq("id", log.id).single();
    if (row && event.type === "email.complained") await supabase.from("newsletter_subscribers").update({ status: "unsubscribed" }).eq("email", row.to_email);
  }
  return NextResponse.json({ ok: true });
}
