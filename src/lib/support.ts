import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { enqueueJob } from "@/lib/jobs/queue";
import { notify } from "@/lib/server-utils";
import { integrationStatus } from "@/lib/env";
import { sanitizeText } from "@/lib/utils";

export const TICKET_CATEGORIES = ["general", "purchase", "payment", "download", "product", "account", "refund", "complaint", "other"] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

/** Emma answers automatically only when the AI service is configured. */
async function queueAiReply(ticketId: string) {
  if (!integrationStatus().anthropic) return false;
  await enqueueJob("support.reply", { ticketId }, { priority: 40, maxAttempts: 3 });
  return true;
}

export async function createSupportTicket(input: {
  userId: string | null;
  email: string;
  name: string | null;
  subject: string;
  category: TicketCategory;
  body: string;
  orderId?: string | null;
  language?: "en" | "dv";
  source: "account" | "contact_form" | "chat";
}) {
  const supabase = createServiceClient();
  const { data: ticket, error } = await supabase
    .from("support_tickets")
    .insert({
      user_id: input.userId,
      email: input.email,
      name: input.name,
      subject: sanitizeText(input.subject, 200),
      category: input.category,
      order_id: input.orderId ?? null,
      language: input.language ?? (/[ހ-޿]/.test(input.body) ? "dv" : "en"),
      source: input.source,
      priority: ["payment", "refund", "complaint"].includes(input.category) ? "high" : "normal",
    })
    .select("id, ticket_number")
    .single();
  if (error || !ticket) throw new Error(`Could not create ticket: ${error?.message}`);
  const { error: msgErr } = await supabase.from("support_messages").insert({ ticket_id: ticket.id, sender_type: "customer", sender_id: input.userId, body: sanitizeText(input.body, 8000) });
  if (msgErr) throw new Error(msgErr.message);
  await notify({ type: "support.ticket_created", title: `New ticket ${ticket.ticket_number}`, body: input.subject.slice(0, 140), link: `/admin/support/${ticket.id}` });
  const aiQueued = await queueAiReply(ticket.id);
  return { ...ticket, aiQueued };
}

export async function addCustomerReply(ticketId: string, userId: string, body: string) {
  const supabase = createServiceClient();
  const { data: ticket } = await supabase.from("support_tickets").select("id, user_id, status, ticket_number").eq("id", ticketId).maybeSingle();
  if (!ticket || ticket.user_id !== userId) throw new Error("Ticket not found.");
  if (ticket.status === "closed") throw new Error("This ticket is closed. Please open a new one.");
  await supabase.from("support_messages").insert({ ticket_id: ticketId, sender_type: "customer", sender_id: userId, body: sanitizeText(body, 8000) });
  // Escalated tickets stay with staff; others go back to the queue.
  const nextStatus = ticket.status === "escalated" ? "escalated" : "open";
  await supabase.from("support_tickets").update({ status: nextStatus, resolved_at: null }).eq("id", ticketId);
  await notify({ type: "support.customer_reply", title: `Customer replied on ${ticket.ticket_number}`, link: `/admin/support/${ticketId}` });
  if (nextStatus === "open") await queueAiReply(ticketId);
}
