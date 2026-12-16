import type { Metadata } from "next";
import Link from "next/link";
import { createServiceClient } from "@/lib/supabase/admin";
import { integrationStatus } from "@/lib/env";
import { formatDateTime } from "@/lib/utils";
import { PageHeader, Empty, Notice, Pager, FilterTabs } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = { title: "Email logs" };
const PAGE = 50;

export default async function Emails({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; q?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  let q = createServiceClient().from("email_logs").select("id, to_email, template, subject, status, error, order_id, events, created_at, provider_message_id").order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE);
  if (sp.status && sp.status !== "all") q = q.eq("status", sp.status);
  if (sp.q) q = q.ilike("to_email", `%${sp.q.replace(/[%_]/g, "")}%`);
  const { data } = await q;
  const rows = (data ?? []).slice(0, PAGE);
  const integ = integrationStatus();
  return (
    <div>
      <PageHeader title="Email logs" subtitle="Every email the platform tried to send. “Accepted” means Resend took it; “Delivered” appears only after Resend's webhook confirms it." />
      {!integ.resend && <div className="mb-4"><Notice tone="warn">Resend is not configured (RESEND_API_KEY and EMAIL_FROM). Emails are logged as “not configured” and nothing is sent.</Notice></div>}
      {integ.resend && !integ.resendWebhook && <div className="mb-4"><Notice>RESEND_WEBHOOK_SECRET is not set, so delivery and bounce events can’t be recorded — statuses will stop at “accepted”.</Notice></div>}
      <form className="mb-3 flex gap-2"><input name="q" defaultValue={sp.q} placeholder="Search recipient" className="input max-w-xs" aria-label="Search recipient" />{sp.status && <input type="hidden" name="status" value={sp.status} />}<button className="btn-ghost btn-sm">Search</button></form>
      <FilterTabs basePath="/admin/emails" current={sp.status ?? "all"} options={[["all", "All"], ["accepted", "Accepted"], ["delivered", "Delivered"], ["failed", "Failed"], ["bounced", "Bounced"], ["not_configured", "Not configured"], ["pending", "Pending"]]} />
      {rows.length ? (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Sent</th><th>To</th><th>Email</th><th>Status</th><th>Events</th></tr></thead>
            <tbody>{rows.map((e) => {
              const events = Array.isArray(e.events) ? (e.events as { type?: string; at?: string }[]) : [];
              return (
                <tr key={e.id}>
                  <td className="whitespace-nowrap text-[13px]">{formatDateTime(e.created_at)}</td>
                  <td>{e.to_email}</td>
                  <td>{e.subject}<small className="block text-stone-500">{e.template}{e.order_id && <> · <Link href={`/admin/orders/${e.order_id}`} className="underline">order</Link></>}</small>{e.error && <small className="block text-red-700">{e.error}</small>}</td>
                  <td><StatusBadge status={e.status} label={e.status.replace("_", " ")} /></td>
                  <td className="text-[12px] text-stone-500">{events.length ? events.map((ev, i) => <span key={i} className="block">{ev.type}{ev.at ? ` · ${formatDateTime(ev.at)}` : ""}</span>) : "—"}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      ) : <Empty>No emails match.</Empty>}
      <Pager page={page} hasMore={(data?.length ?? 0) > PAGE} basePath="/admin/emails" params={{ status: sp.status, q: sp.q }} />
    </div>
  );
}
