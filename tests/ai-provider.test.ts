import { afterEach, describe, expect, it, vi } from "vitest";
import { aiProvider, apiModel, fallbackParams, normalizeModel } from "@/lib/ai/client";
import { estimateCostUsd } from "@/lib/ai/usage";

afterEach(() => vi.unstubAllEnvs());

describe("AI provider selection", () => {
  it("uses no provider when nothing is configured", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("AI_GATEWAY_API_KEY", "");
    vi.stubEnv("VERCEL", "");
    expect(aiProvider()).toBeNull();
  });

  it("uses AI Gateway on Vercel without any key, with gateway model IDs and no Anthropic betas", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("AI_GATEWAY_API_KEY", "");
    vi.stubEnv("VERCEL", "1");
    expect(aiProvider()).toBe("gateway");
    expect(apiModel("claude-haiku-5-5")).toBe("anthropic/claude-haiku-5.5");
    expect(apiModel("claude-opus-5")).toBe("anthropic/claude-opus-5");
    expect(fallbackParams("claude-opus-5-5")).toEqual({ betas: [] });
  });

  it("prefers a direct Anthropic key and keeps native model IDs", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
    vi.stubEnv("VERCEL", "1");
    expect(aiProvider()).toBe("anthropic");
    expect(apiModel("claude-haiku-5-5")).toBe("claude-haiku-5-5");
    expect(fallbackParams("claude-opus-5-5").betas).toHaveLength(1);
  });

  it("prices gateway-reported model names like native ones", () => {
    expect(normalizeModel("anthropic/claude-haiku-5.5")).toBe("claude-haiku-5-5");
    const usage = { input_tokens: 1_000_000, output_tokens: 0 };
    expect(estimateCostUsd("anthropic/claude-haiku-5.5", usage)).toBeCloseTo(0.1);
  });
});
