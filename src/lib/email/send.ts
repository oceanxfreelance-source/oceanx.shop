import "server-only";
import { Resend } from "resend";
import { env } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/admin";
import { enqueueJob } from "@/lib/jobs/queue";
import { getSetting } from "@/lib/settings";
import { renderEmail, type EmailData, type EmailTemplate } from "./templates";

export interface QueueEmailInput {
  to: string;
  template: EmailTemplate;
  data: Omit<EmailData, "siteUrl">;
  orderId?: string | null;
  userId?: string | null;
  campaignId?: string | null;
}

/**
 * Records the email in email_logs (status "pending") and queues delivery.
 * The log row is the idempotency key: a retried job never sends twice once
 * the provider has accepted the message.
 */
export async function queueEmail(input: QueueEmailInput) {
  const supabase = createServiceClient();
  const rendered = renderEmail(input.template, { ...input.data, siteUrl: env.siteUrl });
  const { data: log, error } = await supabase
    .from("email_logs")
    .insert({
      to_email: input.to,
      template: input.template,
      subject: rendered.subject,
      order_id: input.orderId ?? null,
      user_id: input.userId ?? null,
      campaign_id: input.campaignId ?? null,
      status: "pending",
    })
    .select("id")
    .single();
  if (error) throw new Error(`Failed to log email: ${error.message}`);

  await enqueueJob("email.send", { logId: log.id, data: input.data }, { priority: 50, maxAttempts: 6 });
  return log.id;
}

/** Job handler: actually sends via Resend and records the provider result. */
export async function deliverEmail(payload: { logId: string; data: Omit<EmailData, "siteUrl"> }) {
  const supabase = createServiceClient();
  const { data: log, error } = await supabase.from("email_logs").select("*").eq("id", payload.logId).single();
  if (error || !log) throw new Error(`Email log ${payload.logId} not found`);
  if (["accepted", "delivered", "delayed", "bounced", "complained"].includes(log.status)) {
    return { skipped: true, status: log.status };
  }

  const apiKey = env.resendApiKey;
  const from = env.emailFrom;
  if (!apiKey || !from) {
    await supabase
      .from("email_logs")
      .update({ status: "not_configured", error: "Email provider not configured (RESEND_API_KEY / EMAIL_FROM)." })
      .eq("id", log.id);
    return { sent: false, reason: "not_configured" };
  }

  const settings = await getSetting("email.settings");
  const rendered = renderEmail(log.template as EmailTemplate, { ...payload.data, siteUrl: env.siteUrl });
  const resend = new Resend(apiKey);
  const { data, error: sendError } = await resend.emails.send(
    {
      from: from.includes("<") ? from : `${settings.from_name} <${from}>`,
      to: [log.to_email],
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      replyTo: settings.reply_to ?? undefined,
      tags: [{ name: "template", value: log.template }],
    },
    { idempotencyKey: `email-log-${log.id}` },
  );

  if (sendError || !data?.id) {
    const message = sendError?.message ?? "No message id returned by provider";
    await supabase.from("email_logs").update({ status: "failed", error: message }).eq("id", log.id);
    throw new Error(`Resend error: ${message}`); // retried by the queue
  }

  // "accepted" = provider accepted it for delivery. "delivered" is only set
  // by the provider webhook (see /api/webhooks/resend).
  await supabase
    .from("email_logs")
    .update({ status: "accepted", provider_message_id: data.id, error: null })
    .eq("id", log.id);
  return { sent: true, providerMessageId: data.id };
}
