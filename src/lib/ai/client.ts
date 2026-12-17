import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { env } from "@/lib/env";
import { DEFAULT_GEMINI_MODEL, geminiCreateMessage, stripGeminiFields } from "./gemini";

export class AiNotConfiguredError extends Error {
  constructor() {
    super("AI provider not configured: set GEMINI_API_KEY (free, see docs/AI_SETUP.md) or ANTHROPIC_API_KEY.");
    this.name = "AiNotConfiguredError";
  }
}

export const AI_GATEWAY_URL = "https://ai-gateway.vercel.sh";

/**
 * Which service answers AI requests (first one configured wins):
 * - "anthropic": ANTHROPIC_API_KEY — Claude, billed by Anthropic.
 * - "gemini": GEMINI_API_KEY — Google Gemini free tier, no card needed.
 *   Free-tier content may be used by Google to improve its products, so
 *   customer data (receipts, support tickets) is not sent on this route.
 * - "gateway": AI_GATEWAY_API_KEY — Claude through Vercel AI Gateway.
 */
export type AiProvider = "anthropic" | "gemini" | "gateway";

export function aiProvider(): AiProvider | null {
  if (env.anthropicApiKey) return "anthropic";
  if (env.geminiApiKey) return "gemini";
  if (env.aiGatewayApiKey) return "gateway";
  return null;
}

const CLIENT_OPTS = { maxRetries: 3, timeout: 10 * 60 * 1000 } as const;
let anthropic: Anthropic | null = null;
let gateway: Anthropic | null = null;

function claudeClient(provider: "anthropic" | "gateway") {
  if (provider === "anthropic") return (anthropic ??= new Anthropic({ apiKey: env.anthropicApiKey!, ...CLIENT_OPTS }));
  return (gateway ??= new Anthropic({ apiKey: env.aiGatewayApiKey!, baseURL: AI_GATEWAY_URL, ...CLIENT_OPTS }));
}

/** The model that actually answers for an employee whose configured model is `model`. */
export function effectiveModel(model: string) {
  return aiProvider() === "gemini" ? env.geminiModel ?? DEFAULT_GEMINI_MODEL : model;
}

type CreateParams = Omit<Anthropic.Beta.Messages.MessageCreateParamsNonStreaming, "stream"> & Record<string, unknown>;

/**
 * Send one Messages-format request to the configured provider and return the
 * final message. Keys never reach the browser. `params.model` is our own model
 * ID ("claude-haiku-5-5"); it is translated per provider.
 */
export async function createMessage(params: CreateParams): Promise<Anthropic.Beta.Messages.BetaMessage> {
  const provider = aiProvider();
  if (!provider) throw new AiNotConfiguredError();
  if (provider === "gemini") {
    return geminiCreateMessage(params as Parameters<typeof geminiCreateMessage>[0], env.geminiApiKey!, effectiveModel(params.model));
  }
  const model = provider === "gateway" ? `anthropic/${params.model.replace(/-(\d+)-(\d+)$/, "-$1.$2")}` : params.model;
  const stream = claudeClient(provider).beta.messages.stream({
    ...params,
    model,
    messages: stripGeminiFields(params.messages),
    ...fallbackParams(params.model, provider),
  } as unknown as Anthropic.Beta.Messages.MessageCreateParamsStreaming);
  return stream.finalMessage();
}

/** The default employee model (used whenever Claude is the provider). */
export const DEFAULT_MODEL = "claude-haiku-5-5";

/** Back to our own ID ("claude-haiku-5-5") from whatever the provider reports. */
export function normalizeModel(model: string) {
  return model.replace(/^anthropic\//, "").replace(/^models\//, "").replace(/^(claude-.*)-(\d+)\.(\d+)$/, "$1-$2-$3");
}

/** Models that accept the server-side refusal fallback (`fallbacks: "default"`). */
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-fable-5-1"]);

export function fallbackParams(model: string, provider: AiProvider | null = aiProvider()) {
  return provider === "anthropic" && FALLBACK_MODELS.has(model)
    ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
    : { betas: [] as string[] };
}

/** Models selectable per employee in AI Headquarters (Claude providers only). */
export const SELECTABLE_MODELS = [
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (default, lowest cost)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
  { id: "claude-opus-5-5", label: "Claude Opus 5.5" },
  { id: "claude-fable-5-2", label: "Claude Fable 5.2 (most capable)" },
] as const;
