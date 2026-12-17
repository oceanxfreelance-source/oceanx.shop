/**
 * The agent loop and structured output on the Gemini route, against the local
 * database, with Gemini's HTTP answers simulated (no key or network needed).
 * Opt-in: MEETINGS_IT=1 with .env.local pointing at `npx supabase start`.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const enabled = process.env.MEETINGS_IT === "1" && !!process.env.SUPABASE_SERVICE_ROLE_KEY;

describe.skipIf(!enabled)("Gemini route (integration)", () => {
  const requests: Record<string, unknown>[] = [];
  let answers: unknown[] = [];
  const realFetch = globalThis.fetch;

  beforeEach(async () => (await import("@/lib/ai/gemini")).resetGeminiCooldowns());

  beforeAll(() => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("AI_GATEWAY_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (!url.startsWith("https://generativelanguage.googleapis.com/")) return realFetch(input, init);
      requests.push(JSON.parse(String(init?.body)));
      expect((init?.headers as Record<string, string>).authorization).toBe("Bearer test-key");
      const next = answers.shift();
      if (typeof next === "number") return new Response(JSON.stringify([{ error: { code: next, message: "Resource exhausted" } }]), { status: next });
      return new Response(JSON.stringify(next), { status: 200 });
    }) as typeof fetch;
  });
  afterAll(() => {
    globalThis.fetch = realFetch;
    vi.unstubAllEnvs();
  });

  it("runs a tool call round trip and records a free (zero-cost) answer", async () => {
    const { runAgent } = await import("@/lib/ai/engine");
    const { getEmployeeBySlug } = await import("@/lib/ai/employees");
    const alex = (await getEmployeeBySlug("alex"))!;
    requests.length = 0;
    answers = [
      { model: "gemini-3.8-flash", choices: [{ finish_reason: "tool_calls", message: { content: null, tool_calls: [{ id: "call_1", type: "function", function: { name: "get_system_health", arguments: "{}" }, extra_content: { google: { thought_signature: "sig-1" } } }] } }], usage: { prompt_tokens: 900, completion_tokens: 20 } },
      { model: "gemini-3.8-flash", choices: [{ finish_reason: "stop", message: { content: "All systems look healthy." } }], usage: { prompt_tokens: 1000, completion_tokens: 8 } },
    ];
    const result = await runAgent({ employee: alex, history: [{ role: "user", content: "Is everything running?" }], ctx: { employee: alex, taskId: null, conversationId: null, userId: null }, purpose: "test.gemini" });

    expect(result.text).toBe("All systems look healthy.");
    expect(result.costUsd).toBe(0);
    expect(result.toolEvents.map((e) => [e.name, e.ok])).toEqual([["get_system_health", true]]);
    expect(requests[0]).toMatchObject({ model: "gemini-3.5-flash-lite", tool_choice: "auto" });
    expect((requests[0].tools as { function: { name: string } }[]).map((t) => t.function.name)).toContain("get_system_health");
    // Second request replays the tool call with its thought signature, then the tool result.
    const msgs = requests[1].messages as { role: string; tool_calls?: { extra_content?: unknown }[]; tool_call_id?: string }[];
    const assistant = msgs.find((m) => m.role === "assistant")!;
    expect(assistant.tool_calls?.[0].extra_content).toEqual({ google: { thought_signature: "sig-1" } });
    expect(msgs.at(-1)).toMatchObject({ role: "tool", tool_call_id: "call_1" });
  });

  it("returns validated structured output via response_format json_schema", async () => {
    const { structuredCall } = await import("@/lib/ai/structured");
    const { getEmployeeBySlug } = await import("@/lib/ai/employees");
    const nova = (await getEmployeeBySlug("nova"))!;
    requests.length = 0;
    answers = [{ model: "gemini-3.8-flash", choices: [{ finish_reason: "stop", message: { content: '{"title":"Budget Planner","price":120}' } }], usage: { prompt_tokens: 50, completion_tokens: 10 } }];
    const out = await structuredCall({ employee: nova, schema: z.object({ title: z.string(), price: z.number() }), prompt: "Plan a product", purpose: "test.gemini" });
    expect(out.data).toEqual({ title: "Budget Planner", price: 120 });
    expect(out.costUsd).toBe(0);
    expect(requests[0].response_format).toMatchObject({ type: "json_schema", json_schema: { strict: true } });
  });

  it("surfaces Gemini errors with their status", async () => {
    const { structuredCall } = await import("@/lib/ai/structured");
    const { GeminiError } = await import("@/lib/ai/gemini");
    const { getEmployeeBySlug } = await import("@/lib/ai/employees");
    // Every free model busy: the last error comes back (the job then retries later).
    requests.length = 0;
    answers = [503, 404, 503, 503, 503, 429];
    const err = await structuredCall({ employee: (await getEmployeeBySlug("nova"))!, schema: z.object({ a: z.string() }), prompt: "x", purpose: "test.gemini" }).catch((e) => e);
    expect(err).toBeInstanceOf(GeminiError);
    expect(err.status).toBe(429);
    expect(requests.map((r) => r.model)).toEqual(["gemini-3.5-flash-lite", "gemini-3-flash-preview", "gemini-3.1-flash-lite", "gemini-flash-lite-latest", "gemini-flash-latest", "gemini-3.6-flash"]);
    // A rejected key is not retried on other models.
    requests.length = 0;
    answers = [403];
    const denied = await structuredCall({ employee: (await getEmployeeBySlug("nova"))!, schema: z.object({ a: z.string() }), prompt: "x", purpose: "test.gemini" }).catch((e) => e);
    expect(denied.status).toBe(403);
    expect(requests).toHaveLength(1);
  });

  it("moves to the next free model when one is overloaded", async () => {
    const { structuredCall } = await import("@/lib/ai/structured");
    const { getEmployeeBySlug } = await import("@/lib/ai/employees");
    requests.length = 0;
    const ok = { model: "gemini-3-flash-preview", choices: [{ finish_reason: "stop", message: { content: '{"a":"ok"}' } }], usage: { prompt_tokens: 5, completion_tokens: 3 } };
    answers = [503, ok];
    const nova = (await getEmployeeBySlug("nova"))!;
    const out = await structuredCall({ employee: nova, schema: z.object({ a: z.string() }), prompt: "x", purpose: "test.gemini", maxTokens: 4000 });
    expect(out.data).toEqual({ a: "ok" });
    expect(out.model).toBe("gemini-3-flash-preview");
    expect(requests.map((r) => r.model)).toEqual(["gemini-3.5-flash-lite", "gemini-3-flash-preview"]);
    // The busy model now rests: the next request goes straight to the one that worked.
    requests.length = 0;
    answers = [ok];
    await structuredCall({ employee: nova, schema: z.object({ a: z.string() }), prompt: "x", purpose: "test.gemini", maxTokens: 4000 });
    expect(requests.map((r) => r.model)).toEqual(["gemini-3-flash-preview"]);
  });
});
