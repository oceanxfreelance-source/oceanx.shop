import "server-only";
import { z } from "zod";
import { AuthenticationError, BadRequestError, NotFoundError, PermissionDeniedError } from "@anthropic-ai/sdk";
import { createServiceClient } from "@/lib/supabase/admin";
import type { Tables } from "@/lib/supabase/database.types";
import { AiNotConfiguredError } from "@/lib/ai/client";
import { AiDisabledError, AiRefusalError } from "@/lib/ai/structured";
import type { JobType } from "./queue";

export class PermanentJobError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermanentJobError";
  }
}

type Handler = (payload: Record<string, unknown>, job: Tables<"jobs">) => Promise<unknown>;

const id = (payload: Record<string, unknown>, key: string) => {
  const r = z.string().uuid().safeParse(payload[key]);
  if (!r.success) throw new PermanentJobError(`Invalid payload: ${key}`);
  return r.data;
};

/** Configuration problems and refusals won't fix themselves by retrying. */
function permanentIfUnfixable<T>(fn: () => Promise<T>) {
  return fn().catch((err) => {
    if (err instanceof AiNotConfiguredError || err instanceof AiDisabledError || err instanceof AiRefusalError) throw new PermanentJobError(err.message);
    if (err instanceof Error && /budget of US\$/.test(err.message)) throw new PermanentJobError(err.message);
    // A wrong key, missing access or an invalid request fails the same way on every retry.
    if (err instanceof AuthenticationError) throw new PermanentJobError("The Anthropic API key was rejected (401). Check ANTHROPIC_API_KEY in your Vercel environment variables, then redeploy.");
    if (err instanceof PermissionDeniedError || err instanceof NotFoundError || err instanceof BadRequestError) throw new PermanentJobError(`The AI request was refused (${err.status}): ${err.message}`);
    throw err;
  });
}

export const jobHandlers: Record<JobType, Handler> = {
  "email.send": async (p) => {
    const { deliverEmail } = await import("@/lib/email/send");
    return deliverEmail(p as Parameters<typeof deliverEmail>[0]);
  },
  "ai.task.run": async (p) => {
    const { runTask } = await import("@/lib/ai/engine");
    return permanentIfUnfixable(() => runTask(id(p, "taskId")));
  },
  "ai.task.synthesize": async (p) => {
    const { synthesizeTask } = await import("@/lib/ai/engine");
    return permanentIfUnfixable(() => synthesizeTask(id(p, "taskId")));
  },
  "ai.chat.reply": async (p) => {
    const { chatReply } = await import("@/lib/ai/engine");
    return permanentIfUnfixable(() => chatReply(id(p, "conversationId")));
  },
  "ai.meeting.turn": async (p) => {
    const { meetingTurn } = await import("@/lib/ai/meetings");
    const seq = z.number().int().min(0).safeParse(p.seq);
    if (!seq.success) throw new PermanentJobError("Invalid payload: seq");
    return permanentIfUnfixable(() => meetingTurn(id(p, "meetingId"), seq.data));
  },
  "ai.meeting.summarize": async (p) => {
    const { meetingSummarize } = await import("@/lib/ai/meetings");
    return permanentIfUnfixable(() => meetingSummarize(id(p, "meetingId")));
  },
  "meeting.standup": async () => {
    const { integrationStatus } = await import("@/lib/env");
    if (!integrationStatus().anthropic) return { skipped: "AI not configured (ANTHROPIC_API_KEY)" };
    const { startDailyStandup } = await import("@/lib/ai/meetings");
    return startDailyStandup();
  },
  "factory.plan": async (p) => {
    const { factoryPlan } = await import("@/lib/factory/pipeline");
    return permanentIfUnfixable(() => factoryPlan(id(p, "projectId")));
  },
  "factory.generate": async (p) => {
    const { factoryGenerate } = await import("@/lib/factory/pipeline");
    return factoryGenerate(id(p, "projectId"));
  },
  "factory.qa": async (p) => {
    const { factoryQa } = await import("@/lib/factory/pipeline");
    return permanentIfUnfixable(() => factoryQa(id(p, "projectId")));
  },
  "factory.localize": async (p) => {
    const { factoryLocalize } = await import("@/lib/factory/pipeline");
    return factoryLocalize(id(p, "projectId"));
  },
  "ideas.generate": async () => {
    const { generateIdeas } = await import("@/lib/ai/services");
    return generateIdeas();
  },
  "support.reply": async (p) => {
    const { supportReply } = await import("@/lib/ai/services");
    return permanentIfUnfixable(() => supportReply(id(p, "ticketId")));
  },
  "receipt.analyze": async (p) => {
    const { analyzeReceipt } = await import("@/lib/ai/services");
    return permanentIfUnfixable(() => analyzeReceipt(id(p, "receiptId")));
  },
  "report.scheduled": async (p) => {
    const { runScheduledReport } = await import("@/lib/ai/services");
    return runScheduledReport(String(p.kind));
  },
  "maintenance.expire_orders": async () => {
    const { data, error } = await createServiceClient().rpc("expire_stale_orders");
    if (error) throw new Error(error.message);
    return { expired: data };
  },
  "maintenance.cleanup": async () => {
    const supabase = createServiceClient();
    const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString();
    const dayAgo = new Date(Date.now() - 86400000).toISOString();
    await supabase.from("jobs").delete().eq("status", "succeeded").lt("finished_at", monthAgo);
    await supabase.from("rate_limits").delete().lt("window_start", dayAgo);
    return { ok: true };
  },
};

/** When a job finally gives up, reflect it in the business record. */
export async function onJobFailed(job: Tables<"jobs">, message: string) {
  const p = (job.payload ?? {}) as Record<string, unknown>;
  const supabase = createServiceClient();
  switch (job.type) {
    case "ai.task.run":
    case "ai.task.synthesize": {
      const { failTask } = await import("@/lib/ai/tasks");
      const { afterTaskFinished } = await import("@/lib/ai/engine");
      await failTask(String(p.taskId), message);
      await afterTaskFinished(String(p.taskId));
      break;
    }
    case "ai.chat.reply": {
      const { chatReplyFailed } = await import("@/lib/ai/engine");
      await chatReplyFailed(String(p.conversationId), message);
      break;
    }
    case "ai.meeting.turn":
    case "ai.meeting.summarize": {
      const { meetingFailed } = await import("@/lib/ai/meetings");
      await meetingFailed(String(p.meetingId), message);
      break;
    }
    case "factory.plan":
    case "factory.generate":
    case "factory.qa":
    case "factory.localize": {
      const { markFactoryFailed } = await import("@/lib/factory/pipeline");
      await markFactoryFailed(String(p.projectId), message);
      break;
    }
    case "support.reply":
      // Leave the ticket open for staff and make the failure visible.
      await supabase.from("support_messages").insert({ ticket_id: String(p.ticketId), sender_type: "system", body: `AI reply failed: ${message}`.slice(0, 8000), is_internal: true });
      break;
    case "email.send":
      await supabase.from("email_logs").update({ status: "failed", error: message.slice(0, 1000) }).eq("id", String(p.logId)).in("status", ["pending"]);
      break;
  }
}
