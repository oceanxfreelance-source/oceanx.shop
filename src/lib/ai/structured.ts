import "server-only";
import type { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type Anthropic from "@anthropic-ai/sdk";
import { apiModel, fallbackParams, getAnthropic, normalizeModel } from "./client";
import { assertWithinBudget, recordUsage } from "./usage";
import { getSetting } from "@/lib/settings";
import { errorMessage } from "@/lib/utils";
import type { AiEmployee } from "./employees";
import { memoryPrompt } from "./memory";
import { buildSystemPrompt } from "./employees";

export class AiRefusalError extends Error {
  constructor(message = "The AI model declined this request.") {
    super(message);
    this.name = "AiRefusalError";
  }
}

export class AiDisabledError extends Error {
  constructor() {
    super("AI is disabled in Settings → AI.");
    this.name = "AiDisabledError";
  }
}

/** Common pre-flight checks before any AI call. */
export async function assertAiAvailable() {
  const settings = await getSetting("ai.settings");
  if (!settings.enabled) throw new AiDisabledError();
  await assertWithinBudget(settings.monthly_budget_usd);
  return settings;
}

type ContentBlocks = Anthropic.Beta.Messages.BetaContentBlockParam[];

/**
 * One structured-output call made on behalf of an employee. Streams (long
 * outputs), validates the JSON against the zod schema, records usage and cost,
 * and throws on refusal, truncation or invalid output — never returns a guess.
 */
export async function structuredCall<S extends z.ZodType>(opts: {
  employee: AiEmployee;
  schema: S;
  prompt: string | ContentBlocks;
  purpose: string;
  taskId?: string | null;
  maxTokens?: number;
  extraSystem?: string;
}): Promise<{ data: z.infer<S>; costUsd: number; model: string }> {
  await assertAiAvailable();
  const client = await getAnthropic();
  const model = opts.employee.model;
  const started = Date.now();
  const memory = await memoryPrompt(opts.employee);
  const system = buildSystemPrompt(opts.employee) + (memory ? `\n\n${memory}` : "") + (opts.extraSystem ? `\n\n${opts.extraSystem}` : "");
  const content: ContentBlocks = typeof opts.prompt === "string" ? [{ type: "text", text: opts.prompt }] : opts.prompt;

  let message: Anthropic.Beta.Messages.BetaMessage;
  try {
    const stream = client.beta.messages.stream({
      model: apiModel(model),
      max_tokens: opts.maxTokens ?? Math.max(opts.employee.max_tokens, 16000),
      system,
      thinking: { type: "adaptive" },
      output_config: { effort: opts.employee.effort as "low" | "medium" | "high" | "xhigh" | "max", format: betaZodOutputFormat(opts.schema) },
      messages: [{ role: "user", content }],
      ...fallbackParams(model),
    } as unknown as Anthropic.Beta.Messages.MessageCreateParamsStreaming);
    message = await stream.finalMessage();
  } catch (err) {
    await recordUsage({ model, employeeId: opts.employee.id, taskId: opts.taskId, purpose: opts.purpose, latencyMs: Date.now() - started, success: false, error: errorMessage(err) });
    throw err;
  }

  const servedModel = normalizeModel(message.model ?? model);
  const fail = async (msg: string, ErrorClass: new (m: string) => Error = Error) => {
    await recordUsage({ model: servedModel, usage: message.usage, employeeId: opts.employee.id, taskId: opts.taskId, purpose: opts.purpose, latencyMs: Date.now() - started, success: false, error: msg });
    throw new ErrorClass(msg);
  };

  if (message.stop_reason === "refusal") await fail("The AI model declined this request.", AiRefusalError);
  if (message.stop_reason === "max_tokens") await fail("The AI response was cut off (output limit reached). Try a smaller scope.");

  const text = message.content
    .filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return fail("The AI returned output that is not valid JSON.");
  }
  const parsed = opts.schema.safeParse(json);
  if (!parsed.success) return fail(`The AI output did not match the expected structure: ${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);

  await recordUsage({ model: servedModel, usage: message.usage, employeeId: opts.employee.id, taskId: opts.taskId, purpose: opts.purpose, latencyMs: Date.now() - started, success: true });
  const { estimateCostUsd } = await import("./usage");
  return { data: parsed.data, costUsd: estimateCostUsd(servedModel, message.usage), model: servedModel };
}
