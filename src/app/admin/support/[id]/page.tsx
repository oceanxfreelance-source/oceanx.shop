import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { cn, formatDateTime } from "@/lib/utils";
import { PageHeader, Section } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { Markdown } from "@/components/ui/markdown";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { askEmmaAction, staffReplyAction, ticketStatusAction } from "../actions";

export const metadata: Metadata = { title: "Ticket" };
const WHO: Record<string, string> = { customer: "Customer", ai: "Emma (AI)", staff: "Staff", system: "System" };

export default async function AdminTicket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = createServiceClient();
  const { data: t } = await supabase.from("support_tickets").select("*, orders(id, order_number, status)").eq("id", id).maybeSingle();
  if (!t) notFound();
  const { data: msgs } = await supabase.from("support_messages").select("*").eq("ticket_id", id).order("created_at");
  const order = t.orders as { id: string; order_number: string; status: string } | null;
  return (
    <div className="space-y-6">
      <PageHeader back={{ href: "/admin/support", label: "Support" }} title={t.subject} subtitle={<>{t.ticket_number} · {t.name ?? ""} &lt;{t.email}&gt; · {t.category} · {t.language === "dv" ? "Dhivehi" : "English"} · via {t.source.replace("_", " ")}</>} actions={<StatusBadge status={t.status} />} />
      {t.escalation_reason && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13.5px] text-red-800">Escalated: {t.escalation_reason}</div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-3">
          {msgs?.map((m) => (
            <div key={m.id} className={cn("rounded-2xl border p-4", m.is_internal ? "border-amber-200 bg-amber-50" : m.sender_type === "customer" ? "border-line bg-white" : "border-cyan-100 bg-cyan-50/50")}>
              <div className="mb-1.5 text-[12px] text-stone-500">{WHO[m.sender_type]}{m.is_internal ? " · internal" : ""} · {formatDateTime(m.created_at)}</div>
              {m.sender_type === "customer" ? <p className={cn("text-[14.5px] whitespace-pre-line", t.language === "dv" && "dv")}>{m.body}</p> : <Markdown text={m.body} />}
            </div>
          ))}
          <Section title="Reply">
            <ActionForm action={staffReplyAction} reset>
              <input type="hidden" name="ticketId" value={t.id} />
              <textarea name="body" required rows={5} className="input" placeholder="Write to the customer (or an internal note)…" aria-label="Message" />
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" name="internal" className="size-4 accent-ink" />Internal note only</label>
                <select name="status" className="input w-auto py-2 text-[13px]" aria-label="Then set status"><option value="">Then: awaiting customer</option><option value="resolved">Then: resolved</option><option value="escalated">Then: keep escalated</option><option value="open">Then: open</option></select>
                <SubmitButton className="btn btn-sm ml-auto" pendingText="Sending…">Send</SubmitButton>
              </div>
            </ActionForm>
          </Section>
        </div>
        <aside className="space-y-4">
          <Section title="Ticket">
            <ActionForm action={ticketStatusAction}>
              <input type="hidden" name="ticketId" value={t.id} />
              <select name="priority" defaultValue={t.priority} className="input py-2" aria-label="Priority"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select>
              <div className="flex flex-wrap gap-2">
                <SubmitButton name="status" value="resolved" className="btn btn-sm">Resolve</SubmitButton>
                <SubmitButton name="status" value="escalated" className="btn-ghost btn-sm">Escalate</SubmitButton>
                <SubmitButton name="status" value="open" className="btn-ghost btn-sm">Reopen</SubmitButton>
                <SubmitButton name="status" value="closed" className="btn-ghost btn-sm">Close</SubmitButton>
              </div>
            </ActionForm>
          </Section>
          <Section title="Emma (AI support)">
            <ActionForm action={askEmmaAction}><input type="hidden" name="ticketId" value={t.id} /><SubmitButton className="btn-ghost btn-sm" pendingText="Asking…">Ask Emma to answer</SubmitButton></ActionForm>
          </Section>
          {order && <Link href={`/admin/orders/${order.id}`} className="btn-ghost btn-sm w-full">Order {order.order_number} · {order.status.replace("_", " ")}</Link>}
          {t.satisfaction && <p className="text-[13px] text-stone-500">Customer rating: {"★".repeat(t.satisfaction)}</p>}
        </aside>
      </div>
    </div>
  );
}
