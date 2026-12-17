import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { env } from "@/lib/env";

export class AiNotConfiguredError extends Error {
  constructor() {
    super("AI provider not configured: deploy on Vercel (free AI Gateway credit) or set ANTHROPIC_API_KEY (see docs/AI_SETUP.md).");
    this.name = "AiNotConfiguredError";
  }
}

export const AI_GATEWAY_URL = "https://ai-gateway.vercel.sh";

/**
 * Which route AI requests take:
 * - "anthropic": ANTHROPIC_API_KEY is set, so requests go straight to Anthropic.
 * - "gateway": Vercel AI Gateway, authenticated by AI_GATEWAY_API_KEY or, on a
 *   Vercel deployment, by the project's OIDC token (no key needed). This uses the
 *   team's monthly free AI Gateway credit until paid credit is bought.
 */
export type AiProvider = "anthropic" | "gateway";

export function aiProvider(): AiProvider | null {
  if (env.anthropicApiKey) return "anthropic";
  if (env.aiGatewayApiKey || env.onVercel) return "gateway";
  return null;
}

let direct: Anthropic | null = null;
const CLIENT_OPTS = { maxRetries: 3, timeout: 10 * 60 * 1000 } as const;

/** Server-only client. Keys and tokens never reach the browser. */
export async function getAnthropic(): Promise<Anthropic> {
  const provider = aiProvider();
  if (provider === "anthropic") {
    if (!direct) direct = new Anthropic({ apiKey: env.anthropicApiKey!, ...CLIENT_OPTS });
    return direct;
  }
  if (provider === "gateway") {
    let apiKey = env.aiGatewayApiKey;
    if (!apiKey) {
      // Vercel rotates the OIDC token, so read the current one on every request.
      const { getVercelOidcToken } = await import("@vercel/oidc");
      apiKey = await getVercelOidcToken().catch(() => undefined);
    }
    if (!apiKey) throw new AiNotConfiguredError();
    return new Anthropic({ apiKey, baseURL: AI_GATEWAY_URL, ...CLIENT_OPTS });
  }
  throw new AiNotConfiguredError();
}

/** The cheapest capable model: the default, so the free credit lasts. */
export const DEFAULT_MODEL = "claude-haiku-5-5";

/** Model ID as the current provider expects it (AI Gateway: "anthropic/claude-haiku-5.5"). */
export function apiModel(model: string) {
  if (aiProvider() !== "gateway") return model;
  return `anthropic/${model.replace(/-(\d+)-(\d+)$/, "-$1.$2")}`;
}

/** Back to our own ID ("claude-haiku-5-5") from whatever the provider reports. */
export function normalizeModel(model: string) {
  return model.replace(/^anthropic\//, "").replace(/-(\d+)\.(\d+)$/, "-$1-$2");
}

/** Models that accept the server-side refusal fallback (`fallbacks: "default"`). */
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-fable-5-1"]);

export function fallbackParams(model: string) {
  // AI Gateway routes requests itself; the Anthropic fallback beta is only sent direct.
  return aiProvider() === "anthropic" && FALLBACK_MODELS.has(model)
    ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
    : { betas: [] as string[] };
}

/** Models selectable per employee in AI Headquarters. */
export const SELECTABLE_MODELS = [
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (default, lowest cost)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
  { id: "claude-opus-5-5", label: "Claude Opus 5.5" },
  { id: "claude-fable-5-2", label: "Claude Fable 5.2 (most capable)" },
] as const;
