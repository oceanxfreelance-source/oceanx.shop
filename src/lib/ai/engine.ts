import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { createServiceClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { enqueueJob } from "@/lib/jobs/queue";
import { errorMessage } from "@/lib/utils";
import { apiModel, fallbackParams, getAnthropic, normalizeModel } from "./client";
import { recordUsage, estimateCostUsd } from "./usage";
import { assertAiAvailable, AiRefusalError } from "./structured";
import { buildSystemPrompt, getEmployeeById, type AiEmployee } from "./employees";
import { executeTool, toolDefinitions, type ToolContext } from "./tools";
import { memoryPrompt } from "./memory";
import { completeTask, failTask, logActivity, saveTaskOutput, startTask } from "./tasks";

type BetaMessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type BetaContentBlock = Anthropic.Beta.Messages.BetaContentBlock;

export interface ToolEvent {
  name: string;
  input: unknown;
  ok: boolean;
  result: string;
}

export interface AgentResult {
  text: string;
  /** Every message produced in this turn (assistant + tool results), replayed unchanged later. */
  newMessages: BetaMessageParam[];
  toolEvents: ToolEvent[];
  costUsd: number;
  stopReason: string | null;
}

/**
 * The agent loop: call Claude with the employee's tools, execute requested
 * tools server-side, feed results back, until the model ends its turn.
 * Usage is recorded for every call. Failures throw — no fake success.
 */
export async function runAgent(opts: {
  employee: AiEmployee;
  history: BetaMessageParam[];
  ctx: ToolContext;
  purpose: string;
}): Promise<AgentResult> {
  const settings = await assertAiAvailable();
  const client = await getAnthropic();
  const { employee } = opts;
  const tools = toolDefinitions(employee);
  const system: Anthropic.Beta.Messages.BetaTextBlockParam[] = [{ type: "text", text: buildSystemPrompt(employee), cache_control: { type: "ephemeral" } }];
  // Memory changes more often than the role prompt, so it goes after the cached block.
  const memory = await memoryPrompt(employee);
  if (memory) system.push({ type: "text", text: memory });
  const messages: BetaMessageParam[] = [...opts.history];
  const newMessages: BetaMessageParam[] = [];
  const toolEvents: ToolEvent[] = [];
  let costUsd = 0;
  let finalText = "";
  let stopReason: string | null = null;

  for (let i = 0; i < settings.max_tool_iterations; i++) {
    const started = Date.now();
    let message: Anthropic.Beta.Messages.BetaMessage;
    try {
      const stream = client.beta.messages.stream({
        model: apiModel(employee.model),
        max_tokens: employee.max_tokens,
        system,
        thinking: { type: "adaptive" },
        output_config: { effort: employee.effort as "low" | "medium" | "high" | "xhigh" | "max" },
        tools: tools as Anthropic.Beta.Messages.BetaToolUnion[],
        messages,
        ...fallbackParams(employee.model),
      } as unknown as Anthropic.Beta.Messages.MessageCreateParamsStreaming);
      message = await stream.finalMessage();
    } catch (err) {
      await recordUsage({ model: employee.model, employeeId: employee.id, taskId: opts.ctx.taskId, conversationId: opts.ctx.conversationId, purpose: opts.purpose, latencyMs: Date.now() - started, success: false, error: errorMessage(err) });
      throw err;
    }
    const served = normalizeModel(message.model ?? employee.model);
    costUsd += estimateCostUsd(served, message.usage);
    await recordUsage({ model: served, usage: message.usage, employeeId: employee.id, taskId: opts.ctx.taskId, conversationId: opts.ctx.conversationId, purpose: opts.purpose, latencyMs: Date.now() - started, success: message.stop_reason !== "refusal" });
    stopReason = message.stop_reason;

    if (message.stop_reason === "refusal") throw new AiRefusalError();

    const assistant: BetaMessageParam = { role: "assistant", content: message.content as BetaContentBlock[] as Anthropic.Beta.Messages.BetaContentBlockParam[] };
    messages.push(assistant);
    newMessages.push(assistant);
    const text = message.content.filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
    if (text) finalText = text;

    const toolUses = message.content.filter((b): b is Anthropic.Beta.Messages.BetaToolUseBlock => b.type === "tool_use");
    if (message.stop_reason !== "tool_use" || toolUses.length === 0) {
      if (message.stop_reason === "max_tokens") finalText += "\n\n_(Response cut off at the output limit.)_";
      return { text: finalText, newMessages, toolEvents, costUsd, stopReason };
    }

    const results: Anthropic.Beta.Messages.BetaToolResultBlockParam[] = [];
    for (const use of toolUses) {
      const r = await executeTool(use.name, use.input, opts.ctx);
      toolEvents.push({ name: use.name, input: use.input, ok: r.ok, result: r.content.slice(0, 2000) });
      results.push({ type: "tool_result", tool_use_id: use.id, content: r.content, is_error: !r.ok });
      await logActivity({ employeeId: employee.id, taskId: opts.ctx.taskId, action: `tool.${use.name}`, level: r.ok ? "info" : "warn", details: { ok: r.ok, input: use.input as NonNullable<Json>, result: r.content.slice(0, 500) } });
    }
    const toolTurn: BetaMessageParam = { role: "user", content: results };
    messages.push(toolTurn);
    newMessages.push(toolTurn);
  }

  // Iteration cap reached: be explicit rather than pretending the work finished.
  finalText = `${finalText}\n\n_Stopped after ${settings.max_tool_iterations} tool steps (limit in Settings → AI). The work may be incomplete._`.trim();
  return { text: finalText, newMessages, toolEvents, costUsd, stopReason: "iteration_limit" };
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

const now = () => new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";

async function dependencyContext(task: { input: Json }) {
  const deps = ((task.input as { depends_on?: string[] })?.depends_on ?? []).filter(Boolean);
  if (!deps.length) return "";
  const { data } = await createServiceClient().from("ai_tasks").select("id, task_number, title, status, result_summary").in("id", deps);
  const parts: string[] = [];
  for (const d of data ?? []) {
    const { data: outs } = await createServiceClient().from("ai_task_outputs").select("title, content").eq("task_id", d.id).limit(3);
    parts.push(`### ${d.task_number} — ${d.title} (${d.status})\n${d.result_summary ?? ""}\n${(outs ?? []).map((o) => `**${o.title}**\n${(o.content ?? "").slice(0, 6000)}`).join("\n\n")}`);
  }
  return `\n\nResults of tasks this depends on:\n${parts.join("\n\n")}`;
}

/** Run one task by its assigned employee. */
export async function runTask(taskId: string) {
  const supabase = createServiceClient();
  const { data: task } = await supabase.from("ai_tasks").select("*").eq("id", taskId).single();
  if (!task) throw new Error(`Task ${taskId} not found`);
  if (["completed", "cancelled", "awaiting_approval"].includes(task.status)) return { skipped: task.status };
  const employee = await getEmployeeById(task.employee_id);
  if (!employee) throw new Error("Task employee missing");
  if (employee.status !== "active") {
    await failTask(taskId, `${employee.name} is paused.`);
    await afterTaskFinished(taskId);
    return { skipped: "employee_paused" };
  }

  await startTask(taskId);
  const prompt = `Current time: ${now()}\nTask ${task.task_number} (priority ${task.priority}): ${task.title}\n\n${task.description}${await dependencyContext(task)}\n\nDo the work with your tools, then give your final report.`;
  try {
    const result = await runAgent({
      employee,
      history: [{ role: "user", content: prompt }],
      ctx: { employee, taskId, conversationId: task.conversation_id, userId: task.created_by_user },
      purpose: "task",
    });
    await saveTaskOutput({ taskId, employeeId: employee.id, type: "report", title: `${employee.name}: ${task.title}`, content: result.text, data: { tool_events: result.toolEvents, cost_usd: result.costUsd } as unknown as NonNullable<Json> });

    // A coordinator that delegated waits for its sub-tasks, then synthesises.
    const { data: children } = await supabase.from("ai_tasks").select("status").eq("parent_task_id", taskId);
    if (children && children.length > 0) {
      const open = children.filter((c) => !["completed", "failed", "cancelled", "awaiting_approval"].includes(c.status)).length;
      await supabase.from("ai_tasks").update({ result_summary: `Delegated ${children.length} sub-task(s); waiting for results.` }).eq("id", taskId);
      await logActivity({ employeeId: employee.id, taskId, action: "task.waiting_for_subtasks", details: { total: children.length, open } });
      if (open === 0) await enqueueJob("ai.task.synthesize", { taskId }, { dedupeKey: `synth:${taskId}` });
      return { status: "waiting_for_subtasks" };
    }
    await completeTask(taskId, firstLines(result.text));
    await logActivity({ employeeId: employee.id, taskId, action: "task.completed", details: { cost_usd: result.costUsd, tools: result.toolEvents.length } });
  } catch (err) {
    await logActivity({ employeeId: employee.id, taskId, action: "task.error", level: "error", details: { error: errorMessage(err) } });
    throw err; // the queue retries; onJobFailed marks the task failed when it gives up
  }
  await afterTaskFinished(taskId);
  return { status: "completed" };
}

function firstLines(text: string, max = 600) {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max)}…` : t || "Done (no report text).";
}

/** Unblock dependants, notify the conversation, wake the parent coordinator. */
export async function afterTaskFinished(taskId: string) {
  const supabase = createServiceClient();
  const { data: task } = await supabase.from("ai_tasks").select("*, ai_employees!ai_tasks_employee_id_fkey(name)").eq("id", taskId).single();
  if (!task) return;

  // 1. Dependants that were waiting on this task.
  const { data: waiting } = await supabase.from("ai_tasks").select("id, input").eq("status", "pending").contains("input", { depends_on: [taskId] });
  for (const w of waiting ?? []) {
    const deps = ((w.input as { depends_on?: string[] }).depends_on ?? []);
    const { data: depRows } = await supabase.from("ai_tasks").select("status").in("id", deps);
    if ((depRows ?? []).every((d) => ["completed", "failed", "cancelled", "awaiting_approval"].includes(d.status))) {
      await supabase.from("ai_tasks").update({ status: "assigned" }).eq("id", w.id);
      await enqueueJob("ai.task.run", { taskId: w.id }, { dedupeKey: `task:${w.id}` });
    }
  }

  // 2. Chat-delegated tasks report back into the conversation (real result, real status).
  if (task.conversation_id && !task.parent_task_id && task.created_by_employee_id) {
    const name = (task.ai_employees as { name: string } | null)?.name ?? "Employee";
    const icon = task.status === "completed" ? "✅" : "⚠️";
    const body = task.status === "completed" ? task.result_summary ?? "" : `Failed: ${task.error ?? "unknown error"}`;
    await supabase.from("ai_messages").insert({ conversation_id: task.conversation_id, role: "assistant", content: `${icon} **${task.task_number} · ${name}** — ${task.title}\n\n${body}`, task_id: task.id, api_content: null });
  }

  // 3. Parent coordinator: synthesise once every sub-task has finished.
  if (task.parent_task_id) {
    const { data: parent } = await supabase.from("ai_tasks").select("id, status, task_type, result_summary").eq("id", task.parent_task_id).single();
    if (parent && parent.status === "in_progress" && parent.task_type !== "factory" && parent.result_summary?.startsWith("Delegated")) {
      const { count } = await supabase.from("ai_tasks").select("id", { count: "exact", head: true }).eq("parent_task_id", parent.id).not("status", "in", "(completed,failed,cancelled,awaiting_approval)");
      if ((count ?? 0) === 0) await enqueueJob("ai.task.synthesize", { taskId: parent.id }, { dedupeKey: `synth:${parent.id}` });
    }
  }
}

/** Coordinator (usually Alex) reviews sub-task results and writes the final report. */
export async function synthesizeTask(taskId: string) {
  const supabase = createServiceClient();
  const { data: task } = await supabase.from("ai_tasks").select("*").eq("id", taskId).single();
  if (!task || task.status !== "in_progress") return { skipped: task?.status };
  const employee = await getEmployeeById(task.employee_id);
  if (!employee) throw new Error("Task employee missing");
  const { data: children } = await supabase.from("ai_tasks").select("id, task_number, title, status, result_summary, error, ai_employees!ai_tasks_employee_id_fkey(name)").eq("parent_task_id", taskId).order("created_at");
  const sections: string[] = [];
  for (const c of children ?? []) {
    const { data: outs } = await supabase.from("ai_task_outputs").select("title, content").eq("task_id", c.id).order("created_at", { ascending: false }).limit(2);
    sections.push(`### ${c.task_number} · ${(c.ai_employees as { name: string } | null)?.name} — ${c.title}\nStatus: ${c.status}${c.error ? `\nError: ${c.error}` : ""}\n${(outs ?? []).map((o) => (o.content ?? "").slice(0, 8000)).join("\n\n")}`);
  }
  const prompt = `Current time: ${now()}\nYou delegated parts of task ${task.task_number} ("${task.title}"). All sub-tasks have finished. Review the actual results below and write the final report for the CEO. Report failures honestly; do not mark incomplete work as done. Do not delegate again unless something essential is missing.\n\nOriginal request:\n${task.description}\n\nSub-task results:\n${sections.join("\n\n")}`;
  const result = await runAgent({ employee, history: [{ role: "user", content: prompt }], ctx: { employee, taskId, conversationId: task.conversation_id, userId: task.created_by_user }, purpose: "task.synthesize" });
  await saveTaskOutput({ taskId, employeeId: employee.id, type: "report", title: `Final report: ${task.title}`, content: result.text });
  const failed = (children ?? []).filter((c) => c.status === "failed").length;
  await completeTask(taskId, `${failed ? `${failed} sub-task(s) failed. ` : ""}${firstLines(result.text)}`);
  await afterTaskFinished(taskId);
  if (task.conversation_id) {
    await supabase.from("ai_messages").insert({ conversation_id: task.conversation_id, role: "assistant", content: `📋 **Final report — ${task.task_number}**\n\n${result.text}`, task_id: taskId });
  }
  return { status: "completed" };
}

// ---------------------------------------------------------------------------
// Workspace chat
// ---------------------------------------------------------------------------

/** Rebuild API history from stored messages (raw content replayed unchanged). */
export async function conversationHistory(conversationId: string, limit = 40) {
  const { data } = await createServiceClient().from("ai_messages").select("role, content, api_content, task_id").eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(limit);
  const rows = (data ?? []).reverse();
  const history: BetaMessageParam[] = [];
  for (const r of rows) {
    if (r.role === "user") {
      history.push({ role: "user", content: r.content });
    } else if (Array.isArray(r.api_content) && r.api_content.length) {
      history.push(...(r.api_content as unknown as BetaMessageParam[]));
    } else if (r.content) {
      // Background notes (task results) are shown to the model as context.
      history.push({ role: "user", content: `[System note — background update]\n${r.content}` });
    }
  }
  // The API needs alternating roles starting with user: merge consecutive user turns.
  const merged: BetaMessageParam[] = [];
  for (const m of history) {
    const prev = merged[merged.length - 1];
    if (prev && prev.role === "user" && m.role === "user" && typeof prev.content === "string" && typeof m.content === "string") {
      prev.content = `${prev.content}\n\n${m.content}`;
    } else merged.push({ ...m });
  }
  // A conversation the employee started (message_ceo) opens with their own plain-text message:
  // keep it, with a note in front, instead of dropping it.
  const first = merged[0];
  if (first && first.role === "assistant" && Array.isArray(first.content) && (first.content as { type: string }[]).every((b) => b.type === "text")) {
    merged.unshift({ role: "user", content: "[System note] You started this conversation by messaging the CEO. Their replies follow." });
  }
  while (merged.length && merged[0].role !== "user") merged.shift();
  // Never start with a dangling tool_result turn.
  while (merged.length && Array.isArray(merged[0].content) && (merged[0].content as { type: string }[]).some((b) => b.type === "tool_result")) {
    merged.shift();
    while (merged.length && merged[0].role !== "user") merged.shift();
  }
  return merged;
}

/** Reply to the latest user message in a workspace conversation. */
export async function chatReply(conversationId: string) {
  const supabase = createServiceClient();
  const { data: conv } = await supabase.from("ai_conversations").select("*").eq("id", conversationId).single();
  if (!conv) throw new Error("Conversation not found");
  const employee = await getEmployeeById(conv.employee_id);
  if (!employee) throw new Error("Employee missing");
  const history = await conversationHistory(conversationId);
  if (!history.length || history[history.length - 1].role !== "user") return { skipped: "nothing to answer" };
  const last = history[history.length - 1];
  if (typeof last.content === "string") last.content = `[${now()}]\n${last.content}`;

  try {
    const result = await runAgent({ employee, history, ctx: { employee, taskId: null, conversationId, userId: conv.user_id }, purpose: "chat" });
    await supabase.from("ai_messages").insert({
      conversation_id: conversationId,
      role: "assistant",
      content: result.text || "(No reply text.)",
      api_content: result.newMessages as unknown as NonNullable<Json>,
      tool_events: result.toolEvents as unknown as NonNullable<Json>,
    });
    await supabase.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
    return { ok: true };
  } catch (err) {
    throw err;
  }
}

/** Record a visible error message when a chat reply gives up. */
export async function chatReplyFailed(conversationId: string, message: string) {
  await createServiceClient().from("ai_messages").insert({ conversation_id: conversationId, role: "assistant", content: `⚠️ I couldn't complete this reply: ${message}`, api_content: null });
}
