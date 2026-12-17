import "server-only";
import type Anthropic from "@anthropic-ai/sdk";

/**
 * Google Gemini (free tier) through its OpenAI-compatible Chat Completions API.
 *
 * The rest of the AI code speaks the Anthropic Messages format (history is
 * stored that way), so this module translates one request into Gemini's format
 * and the answer back into an Anthropic-shaped message. Tools, structured JSON
 * output and images are supported. Thinking blocks are not exchanged; Gemini's
 * own "thought signatures" on tool calls are kept on the tool_use block and sent
 * back on the next turn, as Gemini requires for function calling.
 */

export const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
/**
 * Free models, in the order tried. Chat, meetings and short structured answers
 * use the fast "lite" models first (a few seconds each); long outputs such as
 * Product Factory specs try the stronger Flash models first. GEMINI_MODEL, if
 * set, is always tried first.
 */
export const FAST_GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-3-flash-preview", "gemini-3.1-flash-lite", "gemini-flash-lite-latest", "gemini-flash-latest", "gemini-3.6-flash"];
export const QUALITY_GEMINI_MODELS = ["gemini-flash-latest", "gemini-3.6-flash", "gemini-3-flash-preview", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest"];
export const DEFAULT_GEMINI_MODEL = FAST_GEMINI_MODELS[0];
/** Outputs above this many tokens count as long work (quality models, longer waits). */
const LONG_OUTPUT_TOKENS = 16000;
/** Per model, and in total: a request must finish well inside Vercel's 300 s function limit. */
const ATTEMPT_TIMEOUT_MS = { fast: 20_000, quality: 90_000 };
const TOTAL_BUDGET_MS = 150_000;
/** After a model says it is busy or times out, skip it for this long (per server instance). */
const COOLDOWN_MS = 2 * 60_000;
const busyUntil = new Map<string, number>();
/** Statuses where another model may succeed: busy, rate limited, server error, or this model retired/unavailable. */
const TRY_NEXT = [404, 429, 500, 502, 503, 504];

/** Order to try models in: preferred first, models resting after a busy answer last. */
export function modelOrder(preferred: string | null, long: boolean, now = Date.now()) {
  const list = [...new Set([...(preferred ? [preferred] : []), ...(long ? QUALITY_GEMINI_MODELS : FAST_GEMINI_MODELS)])];
  const ready = list.filter((m) => (busyUntil.get(m) ?? 0) <= now);
  const resting = list.filter((m) => (busyUntil.get(m) ?? 0) > now);
  return [...ready, ...resting];
}

/** Test helper: forget which models were busy. */
export function resetGeminiCooldowns() {
  busyUntil.clear();
}

/** Gemini Flash models cap a single answer at 65,536 tokens. */
const MAX_OUTPUT_TOKENS = 65536;

type Params = Omit<Anthropic.Beta.Messages.MessageCreateParamsNonStreaming, "output_config"> & { output_config?: { effort?: string | null; format?: { type: string; schema?: unknown } | null } | null };
type BetaMessage = Anthropic.Beta.Messages.BetaMessage;

/** Error with the HTTP status, so the job runner can tell retryable from permanent failures. */
export class GeminiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "GeminiError";
  }
}

interface OAIToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
  extra_content?: unknown;
}
type OAIContentPart = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
type OAIMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string | OAIContentPart[] }
  | { role: "assistant"; content: string | null; tool_calls?: OAIToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

/** Field on our stored tool_use blocks that carries Gemini's extra_content (thought signature). */
export const GEMINI_EXTRA = "gemini_extra";

function blockText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((b) => (b && typeof b === "object" && "text" in b ? String((b as { text: unknown }).text) : "")).join("\n");
}

export function toOpenAiMessages(system: Params["system"], messages: Params["messages"]): OAIMessage[] {
  const out: OAIMessage[] = [];
  const sys = blockText(system);
  if (sys) out.push({ role: "system", content: sys });

  for (const m of messages) {
    if (typeof m.content === "string") {
      out.push(m.role === "user" ? { role: "user", content: m.content } : { role: "assistant", content: m.content });
      continue;
    }
    if (m.role === "assistant") {
      const text = m.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("\n");
      const toolCalls: OAIToolCall[] = m.content
        .filter((b) => b.type === "tool_use")
        .map((b) => {
          const u = b as unknown as { id: string; name: string; input: unknown } & Record<string, unknown>;
          return { id: u.id, type: "function" as const, function: { name: u.name, arguments: JSON.stringify(u.input ?? {}) }, ...(u[GEMINI_EXTRA] ? { extra_content: u[GEMINI_EXTRA] } : {}) };
        });
      if (!text && !toolCalls.length) continue;
      out.push({ role: "assistant", content: text || null, ...(toolCalls.length ? { tool_calls: toolCalls } : {}) });
      continue;
    }
    // User turn: tool results become "tool" messages (they must follow the assistant's tool calls), the rest one user message.
    const parts: OAIContentPart[] = [];
    for (const b of m.content ?? []) {
      if (b.type === "tool_result") {
        const r = b as Anthropic.Beta.Messages.BetaToolResultBlockParam;
        out.push({ role: "tool", tool_call_id: r.tool_use_id, content: (r.is_error ? "Error: " : "") + blockText(r.content) });
      } else if (b.type === "text") {
        parts.push({ type: "text", text: b.text });
      } else if (b.type === "image" || b.type === "document") {
        const src = (b as { source?: { type?: string; media_type?: string; data?: string } }).source;
        if (src?.type === "base64" && src.data) parts.push({ type: "image_url", image_url: { url: `data:${src.media_type};base64,${src.data}` } });
      }
    }
    if (parts.length) out.push({ role: "user", content: parts.length === 1 && parts[0].type === "text" ? parts[0].text : parts });
  }
  return out;
}

const EFFORT: Record<string, "low" | "medium" | "high"> = { low: "low", medium: "medium", high: "high", xhigh: "high", max: "high" };
const STOP: Record<string, BetaMessage["stop_reason"]> = { stop: "end_turn", tool_calls: "tool_use", length: "max_tokens", content_filter: "refusal" };

export async function geminiCreateMessage(params: Params, apiKey: string, preferredModel: string | null): Promise<BetaMessage> {
  const long = params.max_tokens > LONG_OUTPUT_TOKENS;
  const models = modelOrder(preferredModel, long);
  const body: Record<string, unknown> = {
    model: models[0],
    messages: toOpenAiMessages(params.system, params.messages),
    max_tokens: Math.min(params.max_tokens, MAX_OUTPUT_TOKENS),
  };
  const effort = params.output_config?.effort;
  if (effort && EFFORT[effort]) body.reasoning_effort = EFFORT[effort];
  const tools = (params.tools ?? []).filter((t): t is Anthropic.Beta.Messages.BetaTool => "input_schema" in t);
  if (tools.length) {
    body.tools = tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description ?? "", parameters: t.input_schema } }));
    body.tool_choice = "auto";
  }
  const format = params.output_config?.format;
  if (format?.type === "json_schema" && format.schema) {
    body.response_format = { type: "json_schema", json_schema: { name: "output", schema: format.schema, strict: true } };
  }

  let raw = "";
  let lastError: GeminiError | null = null;
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  for (const m of models) {
    const left = deadline - Date.now();
    if (left < 5_000) break;
    body.model = m;
    try {
      const res = await fetch(`${GEMINI_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(Math.min(ATTEMPT_TIMEOUT_MS[long ? "quality" : "fast"], left)),
      });
      raw = await res.text();
      if (res.ok) {
        lastError = null;
        break;
      }
      let detail = raw.slice(0, 400);
      try {
        const j = JSON.parse(raw);
        detail = (Array.isArray(j) ? j[0] : j)?.error?.message ?? detail;
      } catch {}
      lastError = new GeminiError(res.status, `Gemini request failed (${res.status}): ${detail}`);
      if (TRY_NEXT.includes(res.status)) busyUntil.set(m, Date.now() + (res.status === 404 ? 24 * 60 * 60_000 : COOLDOWN_MS));
      // Busy or rate limited: try the next free model. Anything else (bad key, bad request) won't improve.
      if (!TRY_NEXT.includes(res.status)) throw lastError;
    } catch (err) {
      if (err instanceof GeminiError && !TRY_NEXT.includes(err.status)) throw err;
      if (!(err instanceof GeminiError)) {
        busyUntil.set(m, Date.now() + COOLDOWN_MS);
        lastError = new GeminiError(504, `Gemini did not answer in time (${m}).`);
      }
    }
  }
  if (lastError) throw lastError.status === 404 ? new GeminiError(503, `All free Gemini models are unavailable right now. Last error: ${lastError.message}`) : lastError;
  const data = JSON.parse(raw) as {
    model?: string;
    choices?: { finish_reason?: string; message?: { content?: string | null; tool_calls?: OAIToolCall[] } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const choice = data.choices?.[0];
  if (!choice?.message) throw new GeminiError(502, "Gemini returned no answer.");

  const content: Record<string, unknown>[] = [];
  if (choice.message.content) content.push({ type: "text", text: choice.message.content });
  for (const call of choice.message.tool_calls ?? []) {
    let input: unknown = {};
    try {
      input = call.function.arguments ? JSON.parse(call.function.arguments) : {};
    } catch {
      input = { _invalid_arguments: call.function.arguments };
    }
    content.push({ type: "tool_use", id: call.id || `call_${content.length}`, name: call.function.name, input, ...(call.extra_content ? { [GEMINI_EXTRA]: call.extra_content } : {}) });
  }
  const hasTools = (choice.message.tool_calls ?? []).length > 0;
  return {
    id: `gemini_${Date.now()}`,
    type: "message",
    role: "assistant",
    model: data.model ?? String(body.model),
    content: content as unknown as BetaMessage["content"],
    stop_reason: hasTools ? "tool_use" : (STOP[choice.finish_reason ?? "stop"] ?? "end_turn"),
    stop_sequence: null,
    usage: { input_tokens: data.usage?.prompt_tokens ?? 0, output_tokens: data.usage?.completion_tokens ?? 0 },
  } as unknown as BetaMessage;
}

/** Remove Gemini-only fields before history is sent to Anthropic (which rejects unknown block fields). */
export function stripGeminiFields<M extends Params["messages"]>(messages: M): M {
  return messages.map((m) => {
    if (typeof m.content === "string" || m.role !== "assistant" || !m.content) return m;
    const content = m.content.map((b) => {
      if (b.type !== "tool_use" || !(GEMINI_EXTRA in b)) return b;
      const copy = { ...(b as unknown as Record<string, unknown>) };
      delete copy[GEMINI_EXTRA];
      return copy;
    });
    return { ...m, content };
  }) as M;
}
