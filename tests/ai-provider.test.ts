import { afterEach, describe, expect, it, vi } from "vitest";
import { aiProvider, effectiveModel, fallbackParams, normalizeModel } from "@/lib/ai/client";
import { modelOrder, resetGeminiCooldowns, toOpenAiMessages } from "@/lib/ai/gemini";
import { estimateCostUsd } from "@/lib/ai/usage";

afterEach(() => vi.unstubAllEnvs());

function only(vars: Record<string, string>) {
  for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "AI_GATEWAY_API_KEY", "GEMINI_MODEL"]) vi.stubEnv(k, vars[k] ?? "");
}

describe("AI provider selection", () => {
  it("has no provider when nothing is configured", () => {
    only({});
    expect(aiProvider()).toBeNull();
  });

  it("uses free Gemini with a Gemini key, whatever the employee's Claude model", () => {
    only({ GEMINI_API_KEY: "k" });
    expect(aiProvider()).toBe("gemini");
    expect(effectiveModel("claude-opus-5-5")).toBe("gemini-3.5-flash-lite");
    only({ GEMINI_API_KEY: "k", GEMINI_MODEL: "gemini-3.5-flash-lite" });
    expect(effectiveModel("claude-opus-5-5")).toBe("gemini-3.5-flash-lite");
  });

  it("prefers a direct Anthropic key and keeps Claude models and the fallback beta", () => {
    only({ ANTHROPIC_API_KEY: "a", GEMINI_API_KEY: "k" });
    expect(aiProvider()).toBe("anthropic");
    expect(effectiveModel("claude-haiku-5-5")).toBe("claude-haiku-5-5");
    expect(fallbackParams("claude-opus-5-5").betas).toHaveLength(1);
  });

  it("charges nothing for Gemini and prices gateway names like native ones", () => {
    const usage = { input_tokens: 1_000_000, output_tokens: 0 };
    expect(estimateCostUsd("gemini-3.8-flash", usage)).toBe(0);
    expect(normalizeModel("anthropic/claude-haiku-5.5")).toBe("claude-haiku-5-5");
    expect(estimateCostUsd("anthropic/claude-haiku-5.5", usage)).toBeCloseTo(0.1);
  });
});

describe("Gemini message translation", () => {
  it("turns tool use and tool results into OpenAI-format messages, keeping thought signatures", () => {
    const out = toOpenAiMessages([{ type: "text", text: "You are Alex." }], [
      { role: "user", content: "How many orders?" },
      { role: "assistant", content: [{ type: "thinking", thinking: "", signature: "x" }, { type: "text", text: "Checking." }, { type: "tool_use", id: "c1", name: "get_orders", input: { days: 7 }, gemini_extra: { google: { thought_signature: "sig" } } } as never] },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "c1", content: "12 orders" }, { type: "text", text: "Thanks" }] },
    ]);
    expect(out).toEqual([
      { role: "system", content: "You are Alex." },
      { role: "user", content: "How many orders?" },
      { role: "assistant", content: "Checking.", tool_calls: [{ id: "c1", type: "function", function: { name: "get_orders", arguments: '{"days":7}' }, extra_content: { google: { thought_signature: "sig" } } }] },
      { role: "tool", tool_call_id: "c1", content: "12 orders" },
      { role: "user", content: "Thanks" },
    ]);
  });
});

describe("Gemini model order", () => {
  it("puts fast models first for chat, stronger ones first for long work, and GEMINI_MODEL before both", () => {
    resetGeminiCooldowns();
    expect(modelOrder(null, false)[0]).toBe("gemini-3.5-flash-lite");
    expect(modelOrder(null, true)[0]).toBe("gemini-flash-latest");
    const custom = modelOrder("gemini-3.6-flash", false);
    expect(custom[0]).toBe("gemini-3.6-flash");
    expect(new Set(custom).size).toBe(custom.length);
  });
});
