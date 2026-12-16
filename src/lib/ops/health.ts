import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { integrationStatus } from "@/lib/env";

export type Severity = "ok" | "warning" | "critical";

/** Read-only platform diagnostics (used by Atlas and the admin System page). */
export async function getSystemHealth() {
  const supabase = createServiceClient();
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const started = Date.now();
  const ping = await supabase.from("roles").select("key").limit(1);
  const dbLatencyMs = Date.now() - started;

  const head = { count: "exact" as const, head: true };
  const overdueAt = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const results = await Promise.all([
    supabase.from("jobs").select("id", head).eq("status", "queued"),
    supabase.from("jobs").select("id", head).eq("status", "running"),
    supabase.from("jobs").select("id", head).eq("status", "queued").lt("run_at", overdueAt),
    supabase.from("jobs").select("id", head).eq("status", "failed").gte("finished_at", since),
    supabase.from("jobs").select("id", head).eq("status", "dead").gte("finished_at", since),
    supabase.from("email_logs").select("id", head).in("status", ["failed", "bounced"]).gte("created_at", since),
    supabase.from("email_logs").select("id", head).eq("status", "not_configured").gte("created_at", since),
    supabase.from("ai_usage").select("id", head).eq("success", false).gte("created_at", since),
    supabase.from("ai_usage").select("id", head).gte("created_at", since),
    supabase.from("ai_tasks").select("id", head).eq("status", "failed").gte("updated_at", since),
  ]);
  const [queued, running, overdue, failed24h, dead24h, emailFailed24h, emailNotConfigured24h, aiErrors24h, aiCalls24h, tasksFailed24h] = results.map((r) => r.count ?? 0);

  const { data: recentFailures } = await supabase
    .from("jobs")
    .select("id, type, status, last_error, finished_at, attempts")
    .in("status", ["failed", "dead"])
    .order("finished_at", { ascending: false })
    .limit(10);

  const integrations = integrationStatus();
  const findings: { severity: Severity; area: string; message: string }[] = [];
  if (ping.error) findings.push({ severity: "critical", area: "database", message: `Database query failed: ${ping.error.message}` });
  if (overdue > 0) findings.push({ severity: "warning", area: "jobs", message: `${overdue} job(s) waiting over 15 minutes — is the cron worker running?` });
  if (dead24h > 0) findings.push({ severity: "critical", area: "jobs", message: `${dead24h} job(s) exhausted all retries in the last 24h.` });
  if (failed24h > 0) findings.push({ severity: "warning", area: "jobs", message: `${failed24h} job(s) failed permanently in the last 24h.` });
  if (emailFailed24h > 0) findings.push({ severity: "warning", area: "email", message: `${emailFailed24h} email(s) failed or bounced in the last 24h.` });
  if (emailNotConfigured24h > 0) findings.push({ severity: "warning", area: "email", message: `${emailNotConfigured24h} email(s) not sent because Resend is not configured.` });
  if (aiErrors24h > 0) findings.push({ severity: aiErrors24h > 5 ? "critical" : "warning", area: "ai", message: `${aiErrors24h} of ${aiCalls24h} AI calls failed in the last 24h.` });
  if (!integrations.anthropic) findings.push({ severity: "warning", area: "ai", message: "Anthropic API key not configured — AI employees cannot work." });
  if (!integrations.resend) findings.push({ severity: "warning", area: "email", message: "Resend not configured — emails are logged but not sent." });
  if (!integrations.cron) findings.push({ severity: "warning", area: "jobs", message: "CRON_SECRET not set — scheduled jobs cannot be triggered securely." });

  const overall: Severity = findings.some((f) => f.severity === "critical") ? "critical" : findings.length ? "warning" : "ok";
  return {
    overall,
    checkedAt: new Date().toISOString(),
    database: { ok: !ping.error, latencyMs: dbLatencyMs },
    jobs: { queued, running, overdue, failed24h, dead24h },
    email: { failed24h: emailFailed24h, notConfigured24h: emailNotConfigured24h },
    ai: { calls24h: aiCalls24h, errors24h: aiErrors24h, tasksFailed24h },
    integrations,
    recentFailures: recentFailures ?? [],
    findings,
  };
}
