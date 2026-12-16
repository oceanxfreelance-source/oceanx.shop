import Link from "next/link";
import type { Metadata } from "next";
import { periodRange, getRevenue, getOrderCounts, getAiCosts, getDailyRevenueSeries } from "@/lib/analytics/metrics";
import { createServiceClient } from "@/lib/supabase/admin";
import { integrationStatus } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { timeAgo } from "@/lib/utils";
import { PageHeader, Section, Stat, Empty, Notice } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { CommandCentre } from "@/components/admin/command-centre";
import { RevenueBars } from "@/components/admin/revenue-bars";
import { AutoRefresh } from "@/components/ui/auto-refresh";

export const metadata: Metadata = { title: "Dashboard" };

export default async function AdminDashboard() {
  const today = periodRange("today");
  const month = periodRange("month");
  const supabase = createServiceClient();
  const integrations = integrationStatus();
  const [revToday, revMonth, orders, ai, series, approvals, tasks, reviewPayments, openTickets, published] = await Promise.all([
    getRevenue(today.from, today.to),
    getRevenue(month.from, month.to),
    getOrderCounts(month.from, month.to),
    getAiCosts(month.from, month.to),
    getDailyRevenueSeries(30),
    supabase.from("ai_approvals").select("id, approval_number, title, action_type, created_at, ai_employees!ai_approvals_requested_by_employee_id_fkey(name)").eq("status", "pending").order("created_at", { ascending: false }).limit(6),
    supabase.from("ai_tasks").select("id, task_number, title, status, updated_at, ai_employees!ai_tasks_employee_id_fkey(name)").is("parent_task_id", null).order("updated_at", { ascending: false }).limit(8),
    supabase.from("payments").select("id", { count: "exact", head: true }).in("status", ["receipt_submitted", "under_review"]),
    supabase.from("support_tickets").select("id", { count: "exact", head: true }).in("status", ["open", "escalated"]),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "published"),
  ]);
  const working = (tasks.data ?? []).some((t) => ["pending", "assigned", "in_progress"].includes(t.status));
  const missing = [!integrations.anthropic && "AI (ANTHROPIC_API_KEY)", !integrations.resend && "Email (RESEND_API_KEY / EMAIL_FROM)", !integrations.cron && "Background jobs (CRON_SECRET)"].filter(Boolean);

  return (
    <div className="space-y-6">
      <PageHeader title="Good day, CEO" subtitle={`${today.label} · All figures come from real orders and verified payments.`} />
      {missing.length > 0 && <Notice tone="warn">Configuration pending: {missing.join(", ")}. Related features stay switched off until configured. <Link href="/admin/health" className="underline">System health</Link></Notice>}
      <CommandCentre aiReady={integrations.anthropic} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Revenue today" value={formatMoney(revToday.net.MVR, "MVR")} sub={formatMoney(revToday.net.USD, "USD")} href="/admin/finance" />
        <Stat label={`Revenue · ${month.label}`} value={formatMoney(revMonth.net.MVR, "MVR")} sub={`${formatMoney(revMonth.net.USD, "USD")} · ${revMonth.salesCount} sales`} href="/admin/finance" />
        <Stat label="Payments to verify" value={reviewPayments.count ?? 0} sub={`${orders.byStatus.pending_payment ?? 0} orders awaiting payment`} href="/admin/payments" tone={(reviewPayments.count ?? 0) > 0 ? "warn" : undefined} />
        <Stat label="Pending approvals" value={approvals.data?.length ?? 0} sub={`${openTickets.count ?? 0} open tickets · ${published.count ?? 0} live products`} href="/admin/approvals" tone={(approvals.data?.length ?? 0) > 0 ? "warn" : undefined} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section><RevenueBars series={series} currency="MVR" /></Section>
        <Section><RevenueBars series={series} currency="USD" /></Section>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Waiting for your decision" actions={<Link href="/admin/approvals" className="text-[13px] text-stone-500 hover:text-ink">All approvals</Link>}>
          {approvals.data?.length ? (
            <ul className="divide-y divide-line">
              {approvals.data.map((a) => (
                <li key={a.id}>
                  <Link href={`/admin/approvals/${a.id}`} className="flex items-center gap-3 py-2.5 text-[14px] hover:text-accent-strong">
                    <span className="w-16 text-[12px] text-stone-400">{a.approval_number}</span>
                    <span className="min-w-0 flex-1 truncate">{a.title}</span>
                    <small className="text-stone-400">{(a.ai_employees as { name: string } | null)?.name ?? "Staff"} · {timeAgo(a.created_at)}</small>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Empty>Nothing waiting. Your AI team will send work here for approval.</Empty>}
        </Section>
        <Section title="AI team activity" actions={<Link href="/admin/tasks" className="text-[13px] text-stone-500 hover:text-ink">All tasks</Link>}>
          {tasks.data?.length ? (
            <ul className="divide-y divide-line">
              {tasks.data.map((t) => (
                <li key={t.id}>
                  <Link href={`/admin/tasks/${t.id}`} className="flex items-center gap-3 py-2.5 text-[14px] hover:text-accent-strong">
                    <span className="w-20 truncate text-[12px] text-stone-500">{(t.ai_employees as { name: string } | null)?.name}</span>
                    <span className="min-w-0 flex-1 truncate">{t.title}</span>
                    <StatusBadge status={t.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Empty>No tasks yet. Send a command above.</Empty>}
          <p className="mt-3 text-[12px] text-stone-400">AI spend this month: US${ai.costUsd.toFixed(2)} across {ai.calls} calls{ai.failedCalls ? ` (${ai.failedCalls} failed)` : ""}.</p>
        </Section>
      </div>
      {working && <AutoRefresh seconds={6} />}
    </div>
  );
}
