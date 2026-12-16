"use client";
import { useActionState, useEffect, useRef } from "react";
import { contactAction, createTicketAction, replyTicketAction } from "@/app/(store)/account/support/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

const CATEGORIES: [string, string][] = [
  ["general", "General question"], ["purchase", "Buying a product"], ["payment", "Payment"], ["download", "Download problem"],
  ["product", "Using a product"], ["account", "My account"], ["refund", "Refund request"], ["complaint", "Complaint"], ["other", "Other"],
];

export function NewTicketForm({ orders }: { orders: { id: string; order_number: string }[] }) {
  const [state, action] = useActionState(createTicketAction, null);
  return (
    <form action={action} className="card space-y-4 p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="category">Topic</label><select id="category" name="category" className="input">{CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label className="label" htmlFor="orderId">Related order (optional)</label><select id="orderId" name="orderId" className="input"><option value="">None</option>{orders.map((o) => <option key={o.id} value={o.id}>{o.order_number}</option>)}</select></div>
      </div>
      <div><label className="label" htmlFor="subject">Subject</label><input id="subject" name="subject" required maxLength={200} className="input" /></div>
      <div><label className="label" htmlFor="body">Message</label><textarea id="body" name="body" required rows={6} maxLength={8000} className="input" placeholder="You can write in English or Dhivehi." /></div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Sending…">Send to support</SubmitButton>
    </form>
  );
}

export function ReplyForm({ ticketId }: { ticketId: string }) {
  const [state, action] = useActionState(replyTicketAction, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <input type="hidden" name="ticketId" value={ticketId} />
      <textarea name="body" required rows={4} maxLength={8000} className="input" placeholder="Write a reply…" aria-label="Reply" />
      {state?.error && <FormMessage state={state} />}
      <SubmitButton pendingText="Sending…">Send reply</SubmitButton>
    </form>
  );
}

export function ContactForm({ defaults }: { defaults: { name: string; email: string } }) {
  const [state, action] = useActionState(contactAction, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="space-y-4">
      <div className="hidden" aria-hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="name">Name</label><input id="name" name="name" required defaultValue={defaults.name} className="input" /></div>
        <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required defaultValue={defaults.email} className="input" /></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
        <div><label className="label" htmlFor="category">Topic</label><select id="category" name="category" className="input">{CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label className="label" htmlFor="subject">Subject</label><input id="subject" name="subject" required maxLength={200} className="input" /></div>
      </div>
      <div><label className="label" htmlFor="body">Message</label><textarea id="body" name="body" required rows={6} maxLength={8000} className="input" placeholder="English or Dhivehi" /></div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Sending…">Send message</SubmitButton>
    </form>
  );
}
