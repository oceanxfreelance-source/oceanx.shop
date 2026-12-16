import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Star } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import { cn, formatDateTime } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/status-badge";
import { Markdown } from "@/components/ui/markdown";
import { ReplyForm } from "@/components/account/support-forms";
import { AutoRefresh } from "@/components/ui/auto-refresh";
import { rateTicketAction } from "../actions";

export const metadata: Metadata = { title: "Support ticket" };

const WHO: Record<string, string> = { customer: "You", ai: "Emma · OceanX Support (AI assistant)", staff: "OceanX Support team", system: "OceanX" };

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await requireUser(`/account/support/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = createServiceClient();
  const { data: ticket } = await supabase.from("support_tickets").select("*, orders(order_number)").eq("id", id).maybeSingle();
  if (!ticket || ticket.user_id !== user.id) notFound();
  const { data: messages } = await supabase.from("support_messages").select("id, sender_type, body, created_at").eq("ticket_id", id).eq("is_internal", false).order("created_at");
  const waitingForReply = ticket.status === "open" && messages?.at(-1)?.sender_type === "customer";
  const done = ["resolved", "closed"].includes(ticket.status);

  return (
    <div className="max-w-3xl">
      <Link href="/account/support" className="text-[13.5px] text-stone-500 hover:text-ink">← All tickets</Link>
      <div className="mt-2 mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="h-display text-[26px]">{ticket.subject}</h1>
          <p className="text-[13.5px] text-stone-500">{ticket.ticket_number}{ticket.orders ? ` · Order ${(ticket.orders as { order_number: string }).order_number}` : ""}</p>
        </div>
        <StatusBadge status={ticket.status} />
      </div>
      <div className="space-y-3">
        {messages?.map((m) => (
          <div key={m.id} className={cn("rounded-2xl p-4", m.sender_type === "customer" ? "ml-8 bg-ink text-white" : "mr-8 border border-line bg-white")}>
            <div className={cn("mb-1.5 text-[12px]", m.sender_type === "customer" ? "text-stone-300" : "text-stone-500")}>{WHO[m.sender_type]} · {formatDateTime(m.created_at)}</div>
            {m.sender_type === "customer" ? <p className="text-[14.5px] whitespace-pre-line">{m.body}</p> : <Markdown text={m.body} />}
          </div>
        ))}
        {waitingForReply && <p className="text-center text-[13px] text-stone-500">We&apos;ve received your message and will reply here and by email.</p>}
        {ticket.status === "escalated" && <p className="rounded-xl bg-sky-50 p-3 text-[13.5px] text-sky-900">A member of our team is looking into this personally.</p>}
      </div>
      {waitingForReply && <AutoRefresh seconds={8} />}
      <div className="mt-6">
        {ticket.status !== "closed" && <ReplyForm ticketId={ticket.id} />}
        {done && (
          <form action={rateTicketAction} className="card mt-5 flex flex-wrap items-center gap-3 p-4">
            <input type="hidden" name="ticketId" value={ticket.id} />
            <span className="text-[14px]">How did we do?</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} name="score" value={n} aria-label={`${n} stars`}><Star className={cn("size-5", (ticket.satisfaction ?? 0) >= n ? "fill-amber-400 text-amber-400" : "text-stone-300")} /></button>
            ))}
          </form>
        )}
      </div>
    </div>
  );
}
