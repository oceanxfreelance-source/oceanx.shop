"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { createServiceClient } from "@/lib/supabase/admin";
import { queueEmail } from "@/lib/email/send";
import { enqueueJob } from "@/lib/jobs/queue";
import { kickWorker } from "@/lib/jobs/kick";
import { integrationStatus, env } from "@/lib/env";
import { audit } from "@/lib/server-utils";
import { sanitizeText } from "@/lib/utils";
import type { ActionState } from "@/components/ui/form-message";

const id = z.string().uuid();

export async function staffReplyAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const ticketId = id.parse(formData.get("ticketId"));
    const body = z.string().trim().min(1, "Write a message.").max(8000).parse(formData.get("body"));
    const internal = formData.get("internal") === "on";
    const nextStatus = z.enum(["", "awaiting_customer", "resolved", "escalated", "open"]).parse(formData.get("status") ?? "");
    const supabase = createServiceClient();
    const { data: t } = await supabase.from("support_tickets").select("*").eq("id", ticketId).single();
    if (!t) return { error: "Ticket not found." };
    await supabase.from("support_messages").insert({ ticket_id: ticketId, sender_type: "staff", sender_id: admin.user.id, body: sanitizeText(body, 8000), is_internal: internal });
    const status = nextStatus || (internal ? t.status : "awaiting_customer");
    await supabase.from("support_tickets").update({ status, resolved_at: status === "resolved" ? new Date().toISOString() : null }).eq("id", ticketId);
    if (!internal) {
      await queueEmail({ to: t.email, template: "support_response", data: { name: t.name, subject: t.subject, ticketNumber: t.ticket_number, message: body, ctaUrl: t.user_id ? `${env.siteUrl}/account/support/${t.id}` : undefined }, userId: t.user_id });
      kickWorker(20_000);
    }
    await audit({ actorId: admin.user.id, action: internal ? "support.internal_note" : "support.staff_reply", entityType: "support_ticket", entityId: ticketId });
    revalidatePath(`/admin/support/${ticketId}`);
    return { ok: true, message: internal ? "Internal note added." : "Reply sent to the customer." };
  });
}

export async function ticketStatusAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const ticketId = id.parse(formData.get("ticketId"));
    const status = z.enum(["open", "escalated", "resolved", "closed"]).parse(formData.get("status"));
    const priority = z.enum(["low", "normal", "high", "urgent"]).optional().parse(formData.get("priority") || undefined);
    const { error } = await createServiceClient().from("support_tickets").update({ status, ...(priority ? { priority } : {}), resolved_at: status === "resolved" || status === "closed" ? new Date().toISOString() : null }).eq("id", ticketId);
    if (error) throw new Error(error.message);
    await audit({ actorId: admin.user.id, action: `support.${status}`, entityType: "support_ticket", entityId: ticketId });
    revalidatePath(`/admin/support/${ticketId}`);
    return { ok: true, message: `Ticket ${status}.` };
  });
}

export async function askEmmaAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async () => {
    const ticketId = id.parse(formData.get("ticketId"));
    if (!integrationStatus().anthropic) return { error: "AI is not configured (ANTHROPIC_API_KEY)." };
    const supabase = createServiceClient();
    const { data: last } = await supabase.from("support_messages").select("sender_type").eq("ticket_id", ticketId).eq("is_internal", false).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (last?.sender_type !== "customer") return { error: "Emma only answers when the customer wrote last." };
    await supabase.from("support_tickets").update({ status: "open" }).eq("id", ticketId).in("status", ["awaiting_customer", "ai_answered"]);
    await enqueueJob("support.reply", { ticketId }, { priority: 30, maxAttempts: 2 });
    kickWorker(55_000);
    return { ok: true, message: "Emma is answering. Refresh in a moment." };
  });
}
