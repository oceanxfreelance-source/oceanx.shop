"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { addCustomerReply, createSupportTicket, TICKET_CATEGORIES } from "@/lib/support";
import { createServiceClient } from "@/lib/supabase/admin";
import { kickWorker } from "@/lib/jobs/kick";
import { clientIpHash, rateLimit } from "@/lib/server-utils";
import { errorMessage } from "@/lib/utils";
import type { ActionState } from "@/components/ui/form-message";

const ticketSchema = z.object({
  subject: z.string().trim().min(3, "Please add a short subject.").max(200),
  category: z.enum(TICKET_CATEGORIES),
  body: z.string().trim().min(10, "Please describe the problem in a little more detail.").max(8000),
  orderId: z.string().uuid().optional().or(z.literal("")),
});

export async function createTicketAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const current = await getCurrentUser();
  if (!current) return { error: "Please sign in again." };
  const parsed = ticketSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!(await rateLimit("ticket", 6, 3600, current.user.id))) return { error: "You've opened several tickets recently. Please reply on an existing one." };
  let orderId: string | null = null;
  if (parsed.data.orderId) {
    const { data } = await createServiceClient().from("orders").select("id").eq("id", parsed.data.orderId).eq("user_id", current.user.id).maybeSingle();
    orderId = data?.id ?? null;
  }
  let ticketId: string;
  try {
    const t = await createSupportTicket({
      userId: current.user.id,
      email: current.profile.email ?? current.user.email!,
      name: current.profile.full_name,
      subject: parsed.data.subject,
      category: parsed.data.category,
      body: parsed.data.body,
      orderId,
      source: "account",
    });
    ticketId = t.id;
  } catch (err) {
    console.error(err);
    return { error: "Could not create your ticket. Please try again." };
  }
  kickWorker(45_000);
  redirect(`/account/support/${ticketId}`);
}

export async function replyTicketAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const current = await getCurrentUser();
  if (!current) return { error: "Please sign in again." };
  const parsed = z.object({ ticketId: z.string().uuid(), body: z.string().trim().min(1, "Write a message.").max(8000) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!(await rateLimit("ticket-reply", 30, 3600, current.user.id))) return { error: "Too many messages. Please wait a little." };
  try {
    await addCustomerReply(parsed.data.ticketId, current.user.id, parsed.data.body);
  } catch (err) {
    return { error: errorMessage(err) };
  }
  kickWorker(45_000);
  revalidatePath(`/account/support/${parsed.data.ticketId}`);
  return { ok: true };
}

export async function rateTicketAction(formData: FormData) {
  const current = await getCurrentUser();
  if (!current) return;
  const id = String(formData.get("ticketId"));
  const score = Number(formData.get("score"));
  if (!z.string().uuid().safeParse(id).success || !(score >= 1 && score <= 5)) return;
  await createServiceClient().from("support_tickets").update({ satisfaction: score }).eq("id", id).eq("user_id", current.user.id);
  revalidatePath(`/account/support/${id}`);
}

/** Public contact form: creates a ticket (signed in or not). */
export async function contactAction(_: ActionState, formData: FormData): Promise<ActionState> {
  if (String(formData.get("website") ?? "")) return { ok: true, message: "Thanks! We'll be in touch." }; // honeypot
  const parsed = z
    .object({
      name: z.string().trim().min(2, "Please enter your name.").max(120),
      email: z.string().trim().toLowerCase().email("Please enter a valid email.").max(254),
      subject: z.string().trim().min(3, "Please add a subject.").max(200),
      category: z.enum(TICKET_CATEGORIES).default("general"),
      body: z.string().trim().min(10, "Please write a little more.").max(8000),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!(await rateLimit("contact", 4, 3600, await clientIpHash()))) return { error: "Too many messages from your network. Please try again later." };
  const current = await getCurrentUser();
  try {
    const t = await createSupportTicket({ userId: current?.user.id ?? null, email: parsed.data.email, name: parsed.data.name, subject: parsed.data.subject, category: parsed.data.category, body: parsed.data.body, source: "contact_form" });
    kickWorker(45_000);
    return { ok: true, message: `Thanks! Your reference is ${t.ticket_number}. We'll reply to ${parsed.data.email}${t.aiQueued ? " — usually within minutes" : ""}.` };
  } catch (err) {
    console.error(err);
    return { error: "We couldn't send your message. Please try again." };
  }
}
