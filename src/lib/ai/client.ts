import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { env } from "@/lib/env";

export class AiNotConfiguredError extends Error {
  constructor() {
    super("AI provider not configured: set ANTHROPIC_API_KEY (see docs/AI_SETUP.md).");
    this.name = "AiNotConfiguredError";
  }
}

let client: Anthropic | null = null;

/** Server-only Anthropic client. The API key never reaches the browser. */
export function getAnthropic() {
  const apiKey = env.anthropicApiKey;
  if (!apiKey) throw new AiNotConfiguredError();
  if (!client) client = new Anthropic({ apiKey, maxRetries: 3, timeout: 10 * 60 * 1000 });
  return client;
}

export const DEFAULT_MODEL = "claude-opus-5-5";

/** Models that accept the server-side refusal fallback (`fallbacks: "default"`). */
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-fable-5-1"]);

export function fallbackParams(model: string) {
  return FALLBACK_MODELS.has(model)
    ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
    : { betas: [] as string[] };
}

/** Models selectable per employee in AI Headquarters. */
export const SELECTABLE_MODELS = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 (default)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5" },
  { id: "claude-fable-5-2", label: "Claude Fable 5.2 (most capable)" },
] as const;
