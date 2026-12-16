import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import type { Json, Tables } from "@/lib/supabase/database.types";
import { notify } from "@/lib/server-utils";
import { getEmployeeBySlug } from "./employees";

export type AiTask = Tables<"ai_tasks">;

export async function createTask(t: {
  employeeSlug?: string;
  employeeId?: string;
  title: string;
  description: string;
  taskType?: string;
  priority?: "low" | "normal" | "high" | "urgent";
  input?: Record<string, unknown>;
  parentTaskId?: string | null;
  conversationId?: string | null;
  createdByUser?: string | null;
  createdByEmployeeId?: string | null;
  requiresApproval?: boolean;
  deadline?: string | null;
  status?: "pending" | "assigned" | "in_progress";
}) {
  let employeeId = t.employeeId;
  if (!employeeId && t.employeeSlug) {
    const e = await getEmployeeBySlug(t.employeeSlug);
    if (!e) throw new Error(`Unknown AI employee "${t.employeeSlug}"`);
    employeeId = e.id;
  }
  if (!employeeId) throw new Error("createTask requires an employee");
  const { data, error } = await createServiceClient()
    .from("ai_tasks")
    .insert({
      employee_id: employeeId,
      title: t.title.slice(0, 200),
      description: t.description,
      task_type: t.taskType ?? "general",
      priority: t.priority ?? "normal",
      input: (t.input ?? {}) as NonNullable<Json>,
      parent_task_id: t.parentTaskId ?? null,
      conversation_id: t.conversationId ?? null,
      created_by_user: t.createdByUser ?? null,
      created_by_employee_id: t.createdByEmployeeId ?? null,
      requires_approval: t.requiresApproval ?? false,
      deadline: t.deadline ?? null,
      status: t.status ?? "assigned",
    })
    .select("*")
    .single();
  if (error) throw new Error(`Could not create task: ${error.message}`);
  return data;
}

export async function startTask(taskId: string) {
  const supabase = createServiceClient();
  const { data } = await supabase.from("ai_tasks").select("attempts").eq("id", taskId).single();
  await supabase
    .from("ai_tasks")
    .update({ status: "in_progress", started_at: new Date().toISOString(), attempts: (data?.attempts ?? 0) + 1, error: null })
    .eq("id", taskId);
}

export async function completeTask(taskId: string, summary: string, status: "completed" | "awaiting_approval" = "completed") {
  await createServiceClient()
    .from("ai_tasks")
    .update({ status, result_summary: summary, completed_at: status === "completed" ? new Date().toISOString() : null, error: null })
    .eq("id", taskId);
}

export async function failTask(taskId: string, error: string) {
  await createServiceClient()
    .from("ai_tasks")
    .update({ status: "failed", error: error.slice(0, 2000), completed_at: new Date().toISOString() })
    .eq("id", taskId);
}

export async function logActivity(a: {
  employeeId?: string | null;
  taskId?: string | null;
  action: string;
  details?: Record<string, unknown>;
  level?: "info" | "warn" | "error";
}) {
  const { error } = await createServiceClient()
    .from("ai_activity_logs")
    .insert({ employee_id: a.employeeId ?? null, task_id: a.taskId ?? null, action: a.action, details: (a.details ?? {}) as NonNullable<Json>, level: a.level ?? "info" });
  if (error) console.error("activity log insert failed", error.message);
}

export async function saveTaskOutput(o: {
  taskId: string;
  employeeId?: string | null;
  type: "text" | "json" | "file" | "report";
  title: string;
  content?: string | null;
  data?: unknown;
  file?: { bytes: Buffer; name: string; mime: string };
}) {
  const supabase = createServiceClient();
  let storagePath: string | null = null;
  if (o.file) {
    storagePath = `${o.taskId}/${crypto.randomUUID()}-${o.file.name.replace(/[^A-Za-z0-9._-]+/g, "-")}`;
    const { error } = await supabase.storage.from("ai-outputs").upload(storagePath, o.file.bytes, { contentType: o.file.mime });
    if (error) throw new Error(`Could not store output file: ${error.message}`);
  }
  const { data, error } = await supabase
    .from("ai_task_outputs")
    .insert({
      task_id: o.taskId,
      employee_id: o.employeeId ?? null,
      output_type: o.type,
      title: o.title.slice(0, 200),
      content: o.content ?? null,
      data: (o.data ?? null) as NonNullable<Json>,
      storage_path: storagePath,
      file_name: o.file?.name ?? null,
      mime_type: o.file?.mime ?? null,
      size_bytes: o.file?.bytes.length ?? null,
    })
    .select("id")
    .single();
  if (error) throw new Error(`Could not save output: ${error.message}`);
  return data.id;
}

export type ApprovalAction =
  | "publish_product" | "change_payment_settings" | "issue_refund" | "publish_campaign"
  | "change_price" | "delete_product" | "change_setting" | "other";

/**
 * Creates a pending approval for the CEO. If an identical approval is already
 * pending (same action and target) it is returned instead of duplicated.
 */
export async function requestApproval(a: {
  actionType: ApprovalAction;
  title: string;
  summary: string;
  payload?: Record<string, unknown>;
  targetTable?: string | null;
  targetId?: string | null;
  taskId?: string | null;
  employeeId?: string | null;
  userId?: string | null;
}) {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("ai_approvals")
    .insert({
      action_type: a.actionType,
      title: a.title.slice(0, 200),
      summary: a.summary,
      payload: (a.payload ?? {}) as NonNullable<Json>,
      target_table: a.targetTable ?? null,
      target_id: a.targetId ?? null,
      task_id: a.taskId ?? null,
      requested_by_employee_id: a.employeeId ?? null,
      requested_by_user: a.userId ?? null,
    })
    .select("id, approval_number")
    .single();
  if (error) {
    if (error.code === "23505" && a.targetId) {
      const { data: existing } = await supabase
        .from("ai_approvals")
        .select("id, approval_number")
        .eq("action_type", a.actionType)
        .eq("target_id", a.targetId)
        .eq("status", "pending")
        .maybeSingle();
      if (existing) return { ...existing, duplicate: true };
    }
    throw new Error(`Could not create approval request: ${error.message}`);
  }
  await notify({ type: "approval", title: `Approval needed: ${a.title}`, body: a.summary.slice(0, 280), link: `/admin/approvals/${data.id}` });
  return { ...data, duplicate: false };
}

/** Total AI cost recorded against a set of tasks (USD). */
export async function aiCostForTasks(taskIds: string[]) {
  if (!taskIds.length) return 0;
  const { data } = await createServiceClient().from("ai_usage").select("cost_usd").in("task_id", taskIds);
  return (data ?? []).reduce((s, r) => s + Number(r.cost_usd), 0);
}
