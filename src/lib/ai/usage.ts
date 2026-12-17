import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { normalizeModel } from "./client";

/** USD per million tokens (Anthropic first-party list prices). */
const PRICES: Record<string, { input: number; output: number; cacheRead: number }> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-opus-5": { input: 5, output: 25, cacheRead: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01 },
  "claude-fable-5-2": { input: 8, output: 40, cacheRead: 0.2 },
  "claude-fable-5-1": { input: 10, output: 50, cacheRead: 1 },
};

export interface UsageLike {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
}

export function estimateCostUsd(model: string, usage: UsageLike) {
  const id = normalizeModel(model);
  // Gemini runs on Google's free tier here: no charge.
  if (id.startsWith("gemini-")) return 0;
  const p = PRICES[id] ?? PRICES["claude-opus-5-5"];
  const input = usage.input_tokens ?? 0;
  const output = usage.output_tokens ?? 0;
  const cacheRead = usage.cache_read_input_tokens ?? 0;
  const cacheWrite = usage.cache_creation_input_tokens ?? 0;
  return (input * p.input + cacheWrite * p.input * 1.25 + cacheRead * p.cacheRead + output * p.output) / 1_000_000;
}

export async function recordUsage(entry: {
  model: string;
  usage?: UsageLike | null;
  employeeId?: string | null;
  taskId?: string | null;
  conversationId?: string | null;
  purpose: string;
  latencyMs?: number;
  success: boolean;
  error?: string;
}) {
  const usage = entry.usage ?? {};
  const { error } = await createServiceClient().from("ai_usage").insert({
    model: entry.model,
    employee_id: entry.employeeId ?? null,
    task_id: entry.taskId ?? null,
    conversation_id: entry.conversationId ?? null,
    purpose: entry.purpose,
    input_tokens: usage.input_tokens ?? 0,
    output_tokens: usage.output_tokens ?? 0,
    cache_read_tokens: usage.cache_read_input_tokens ?? 0,
    cache_write_tokens: usage.cache_creation_input_tokens ?? 0,
    cost_usd: Number(estimateCostUsd(entry.model, usage).toFixed(6)),
    latency_ms: entry.latencyMs ?? null,
    success: entry.success,
    error: entry.error?.slice(0, 1000) ?? null,
  });
  if (error) console.error("ai_usage insert failed", error.message);
}

/** Guard against runaway spend when the owner sets a monthly budget. */
export async function assertWithinBudget(monthlyBudgetUsd: number | null) {
  if (!monthlyBudgetUsd) return;
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  const { data } = await createServiceClient().from("ai_usage").select("cost_usd").gte("created_at", start.toISOString());
  const spent = (data ?? []).reduce((s, r) => s + Number(r.cost_usd), 0);
  if (spent >= monthlyBudgetUsd) {
    throw new Error(`Monthly AI budget of US$${monthlyBudgetUsd} reached (spent US$${spent.toFixed(2)}). Raise it in Settings to continue.`);
  }
}
