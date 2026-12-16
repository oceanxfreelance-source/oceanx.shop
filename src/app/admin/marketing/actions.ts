"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { createServiceClient } from "@/lib/supabase/admin";
import { createTask, requestApproval } from "@/lib/ai/tasks";
import { getEmployeeBySlug } from "@/lib/ai/employees";
import { enqueueJob } from "@/lib/jobs/queue";
import { kickWorker } from "@/lib/jobs/kick";
import { integrationStatus } from "@/lib/env";
import type { ActionState } from "@/components/ui/form-message";

const TYPES = ["social_post", "email", "launch", "promotion", "ad_copy", "plan"] as const;
const CHANNELS = ["instagram", "facebook", "tiktok", "linkedin", "x", "email", "website", "other"] as const;

export async function saveCampaignAction(_: ActionState, formData: FormData): Promise<ActionState> {
  let newId = "";
  const r = await adminAction(async (admin) => {
    const d = z
      .object({
        id: z.string().uuid().optional().or(z.literal("")),
        title: z.string().trim().min(3).max(160),
        campaign_type: z.enum(TYPES),
        channel: z.enum(CHANNELS),
        product_id: z.string().uuid().optional().or(z.literal("")),
        content: z.string().trim().min(5, "Write the content.").max(20000),
        content_dv: z.string().trim().max(20000).optional(),
        scheduled_for: z.string().optional(),
      })
      .parse(Object.fromEntries(formData));
    const row = {
      title: d.title, campaign_type: d.campaign_type, channel: d.channel, product_id: d.product_id || null, content: d.content,
      content_dv: d.content_dv || null, scheduled_for: d.scheduled_for ? new Date(d.scheduled_for).toISOString() : null,
    };
    const supabase = createServiceClient();
    if (d.id) {
      const { data: c } = await supabase.from("marketing_campaigns").select("status").eq("id", d.id).single();
      if (!c || ["published", "awaiting_approval"].includes(c.status)) return { error: "This campaign can't be edited in its current state." };
      const { error } = await supabase.from("marketing_campaigns").update({ ...row, status: "draft" }).eq("id", d.id);
      if (error) throw new Error(error.message);
      revalidatePath(`/admin/marketing/${d.id}`);
      return { ok: true, message: "Saved as draft." };
    }
    const { data, error } = await supabase.from("marketing_campaigns").insert({ ...row, status: "draft", created_by_user: admin.user.id }).select("id").single();
    if (error) throw new Error(error.message);
    newId = data.id;
  });
  if (r?.error || !newId) return r;
  redirect(`/admin/marketing/${newId}`);
}

export async function submitCampaignAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const id = z.string().uuid().parse(formData.get("id"));
    const supabase = createServiceClient();
    const { data: c } = await supabase.from("marketing_campaigns").select("*").eq("id", id).single();
    if (!c) return { error: "Not found." };
    if (!["draft", "rejected", "failed"].includes(c.status)) return { error: `Campaign is ${c.status}.` };
    const a = await requestApproval({ actionType: "publish_campaign", title: `Campaign: ${c.title}`, summary: `${c.campaign_type} · ${c.channel}\n\n---\n${c.content.slice(0, 3000)}`, payload: { campaign_id: id }, targetTable: "marketing_campaigns", targetId: id, userId: admin.user.id });
    await supabase.from("marketing_campaigns").update({ status: "awaiting_approval" }).eq("id", id);
    revalidatePath(`/admin/marketing/${id}`);
    return { ok: true, message: `Sent for approval (${a.approval_number}).` };
  });
}

export async function briefLeoAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const brief = z.string().trim().min(10, "Tell Leo what you need.").max(4000).parse(formData.get("brief"));
    if (!integrationStatus().anthropic) return { error: "AI is not configured (ANTHROPIC_API_KEY)." };
    const leo = await getEmployeeBySlug("leo");
    if (!leo || leo.status !== "active") return { error: "Leo is paused." };
    const t = await createTask({ employeeId: leo.id, title: `Marketing: ${brief.slice(0, 120)}`, description: `${brief}\n\nCreate the drafts with create_marketing_draft and submit each for CEO approval with submit_campaign_for_approval. Never claim anything was posted.`, taskType: "marketing", createdByUser: admin.user.id });
    await enqueueJob("ai.task.run", { taskId: t.id }, { dedupeKey: `task:${t.id}` });
    kickWorker(55_000);
    return { ok: true, message: `Leo is on it (task #${t.task_number}). Drafts will appear here and in Approvals.` };
  });
}

export async function markPostedAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async () => {
    const id = z.string().uuid().parse(formData.get("id"));
    const url = z.string().trim().url().max(500).optional().or(z.literal("")).parse(formData.get("url") ?? "");
    const supabase = createServiceClient();
    const { data } = await supabase.from("marketing_campaigns").update({ status: "published", published_at: new Date().toISOString(), publish_result: { manual: true, url: url || null } }).eq("id", id).eq("status", "approved").select("id");
    if (!data?.length) return { error: "Only approved campaigns can be marked as posted." };
    revalidatePath(`/admin/marketing/${id}`);
    return { ok: true, message: "Marked as posted." };
  });
}
