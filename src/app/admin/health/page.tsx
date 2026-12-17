import type { Metadata } from "next";
import { getSystemHealth } from "@/lib/ops/health";
import { formatDateTime } from "@/lib/utils";
import { PageHeader, Section, Stat, Notice, Empty } from "@/components/admin/ui";

export const metadata: Metadata = { title: "System health" };
export const dynamic = "force-dynamic";

export default async function Health() {
  const h = await getSystemHealth();
  const tone = { ok: "ok", warning: "warn", critical: "error" } as const;
  const INTEG: Record<string, string> = { anthropic: "AI employees", resend: "Resend (email sending)", resendWebhook: "Resend webhook (delivery events)", cron: "Cron secret (scheduled jobs)", downloadSecret: "Download token secret" };
  return (
    <div className="space-y-6">
      <PageHeader title="System health" subtitle={`Live diagnostics · checked ${formatDateTime(h.checkedAt)}`} actions={<a href="/admin/health" className="btn-ghost btn-sm">Re-check</a>} />
      <Notice tone={tone[h.overall]}>{h.overall === "ok" ? "All checks passed." : `${h.findings.length} issue(s) need attention.`}</Notice>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Database" value={h.database.ok ? `${h.database.latencyMs} ms` : "Error"} tone={h.database.ok ? undefined : "warn"} />
        <Stat label="Jobs queued / running" value={`${h.jobs.queued} / ${h.jobs.running}`} sub={`${h.jobs.overdue} overdue`} tone={h.jobs.overdue ? "warn" : undefined} />
        <Stat label="AI calls (24h)" value={h.ai.calls24h} sub={`${h.ai.errors24h} errors · ${h.ai.tasksFailed24h} failed tasks`} tone={h.ai.errors24h ? "warn" : undefined} />
        <Stat label="Email problems (24h)" value={h.email.failed24h + h.email.notConfigured24h} sub={`${h.email.failed24h} failed · ${h.email.notConfigured24h} not configured`} tone={h.email.failed24h ? "warn" : undefined} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Findings">
          {h.findings.length ? <ul className="space-y-2">{h.findings.map((f, i) => <li key={i}><Notice tone={tone[f.severity]}><b className="uppercase text-[11px] tracking-wide">{f.area}</b> · {f.message}</Notice></li>)}</ul> : <Empty>No issues found.</Empty>}
        </Section>
        <Section title="Integrations">
          <ul className="divide-y divide-stone-100">{Object.entries(h.integrations).filter(([k]) => k !== "aiProvider").map(([k, v]) => (
            <li key={k} className="flex justify-between py-2.5 text-[14px]"><span>{INTEG[k] ?? k}</span><span className={v ? "font-semibold text-green-700" : "font-semibold text-amber-700"}>{v ? (k === "anthropic" ? `Configured (${({ gemini: "Google Gemini, free", anthropic: "Anthropic Claude", gateway: "Vercel AI Gateway" } as Record<string, string>)[String(h.integrations.aiProvider)] ?? "on"})` : "Configured") : "Configuration pending"}</span></li>
          ))}</ul>
          <p className="mt-3 text-[12px] text-stone-500">Keys are set as environment variables on the server (see docs/ENVIRONMENT.md). Values are never shown here.</p>
        </Section>
      </div>
      <Section title="Recent job failures">
        {h.recentFailures.length ? (
          <table className="table"><thead><tr><th>When</th><th>Job</th><th>Attempts</th><th>Error</th></tr></thead>
            <tbody>{h.recentFailures.map((j) => <tr key={j.id}><td className="whitespace-nowrap text-[13px]">{j.finished_at ? formatDateTime(j.finished_at) : "—"}</td><td className="font-mono text-[12.5px]">{j.type}<small className="block text-stone-500">{j.status}</small></td><td>{j.attempts}</td><td className="text-[12.5px] text-red-700">{j.last_error}</td></tr>)}</tbody>
          </table>
        ) : <Empty>No failed jobs.</Empty>}
      </Section>
    </div>
  );
}
