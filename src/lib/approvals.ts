import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import type { Json, Tables, TablesUpdate } from "@/lib/supabase/database.types";
import { env } from "@/lib/env";
import { audit } from "@/lib/server-utils";
import { enqueueJob } from "@/lib/jobs/queue";
import { queueEmail } from "@/lib/email/send";
import { errorMessage } from "@/lib/utils";

/**
 * The CEO's Approval Centre. Every decision is logged; approved actions are
 * executed here, server-side, and the real outcome is recorded — an action
 * that cannot be automated (no integration) is reported as such, not as done.
 */

export type Approval = Tables<"ai_approvals">;
export type Decision = "approved" | "rejected" | "changes_requested";

export async function decideApproval(opts: { approvalId: string; decision: Decision; comment: string | null; userId: string }) {
  const supabase = createServiceClient();
  const { data: approval } = await supabase.from("ai_approvals").select("*").eq("id", opts.approvalId).single();
  if (!approval) throw new Error("Approval not found");
  if (approval.status !== "pending") throw new Error(`This request was already ${approval.status.replace("_", " ")}.`);

  // Claim the decision atomically so a double click can't execute twice.
  const { data: claimed } = await supabase
    .from("ai_approvals")
    .update({ status: opts.decision, decided_by: opts.userId, decided_at: new Date().toISOString(), decision_comment: opts.comment })
    .eq("id", approval.id)
    .eq("status", "pending")
    .select("*")
    .maybeSingle();
  if (!claimed) throw new Error("This request was decided by someone else just now.");

  await audit({ actorId: opts.userId, action: `approval.${opts.decision}`, entityType: "ai_approval", entityId: approval.id, before: { status: "pending" }, after: { status: opts.decision, comment: opts.comment, action_type: approval.action_type } });

  let result: { ok: boolean; message: string; automated: boolean } = { ok: true, message: "Recorded.", automated: false };
  try {
    if (opts.decision === "approved") result = await execute(claimed, opts.userId);
    else if (opts.decision === "rejected") result = await onRejected(claimed);
    else result = await onChangesRequested(claimed, opts.comment ?? "");
  } catch (err) {
    result = { ok: false, message: errorMessage(err), automated: true };
  }

  const finalStatus = opts.decision === "approved" ? (result.ok ? (result.automated ? "executed" : "approved") : "failed") : opts.decision;
  await supabase
    .from("ai_approvals")
    .update({ status: finalStatus, execution_result: result as unknown as NonNullable<Json>, executed_at: opts.decision === "approved" && result.automated ? new Date().toISOString() : null })
    .eq("id", approval.id);

  if (approval.task_id) {
    const { data: task } = await supabase.from("ai_tasks").select("status").eq("id", approval.task_id).maybeSingle();
    if (task?.status === "awaiting_approval") {
      await supabase
        .from("ai_tasks")
        .update({ status: opts.decision === "approved" && result.ok ? "completed" : opts.decision === "rejected" ? "cancelled" : "completed", completed_at: new Date().toISOString(), result_summary: `CEO ${opts.decision.replace("_", " ")}${opts.comment ? `: ${opts.comment}` : ""}. ${result.message}` })
        .eq("id", approval.task_id);
    }
  }
  return { status: finalStatus, ...result };
}

async function execute(a: Approval, userId: string) {
  const supabase = createServiceClient();
  const payload = (a.payload ?? {}) as Record<string, unknown>;

  switch (a.action_type) {
    case "publish_product": {
      const productId = String(payload.product_id ?? a.target_id ?? "");
      const { data: p } = await supabase.from("products").select("id, name, status, price_mvr, price_usd, is_free, factory_project_id").eq("id", productId).single();
      if (!p) throw new Error("Product no longer exists.");
      if (!p.is_free && p.price_mvr === null && p.price_usd === null) throw new Error("Set a price (MVR and/or USD) before publishing.");
      const { count } = await supabase.from("product_files").select("id", { count: "exact", head: true }).eq("product_id", p.id).eq("is_active", true);
      if (!count) throw new Error("The product has no downloadable files.");
      const { error } = await supabase.from("products").update({ status: "published" }).eq("id", p.id);
      if (error) throw new Error(error.message);
      if (p.factory_project_id) await supabase.from("factory_projects").update({ status: "approved" }).eq("id", p.factory_project_id);
      await audit({ actorId: userId, action: "product.published", entityType: "product", entityId: p.id, before: { status: p.status }, after: { status: "published" } });
      return { ok: true, automated: true, message: `"${p.name}" is now live in the store.` };
    }

    case "change_price": {
      const productId = String(payload.product_id ?? a.target_id ?? "");
      const { data: p } = await supabase.from("products").select("*").eq("id", productId).single();
      if (!p) throw new Error("Product no longer exists.");
      const price_mvr = payload.price_mvr === null || payload.price_mvr === undefined ? p.price_mvr : Number(payload.price_mvr);
      const price_usd = payload.price_usd === null || payload.price_usd === undefined ? p.price_usd : Number(payload.price_usd);
      const update: TablesUpdate<"products"> = { price_mvr, price_usd };
      // A sale price must stay below the new price; drop it otherwise.
      if (p.sale_price_mvr !== null && price_mvr !== null && p.sale_price_mvr >= price_mvr) update.sale_price_mvr = null;
      if (p.sale_price_usd !== null && price_usd !== null && p.sale_price_usd >= price_usd) update.sale_price_usd = null;
      const { error } = await supabase.from("products").update(update).eq("id", p.id);
      if (error) throw new Error(error.message);
      await audit({ actorId: userId, action: "product.price_changed", entityType: "product", entityId: p.id, before: { price_mvr: p.price_mvr, price_usd: p.price_usd }, after: update });
      return { ok: true, automated: true, message: `Prices updated: MVR ${price_mvr ?? "—"} / USD ${price_usd ?? "—"}.` };
    }

    case "publish_campaign": {
      const campaignId = String(payload.campaign_id ?? a.target_id ?? "");
      const { data: c } = await supabase.from("marketing_campaigns").select("*").eq("id", campaignId).single();
      if (!c) throw new Error("Campaign no longer exists.");
      if (c.channel === "email") {
        const { data: subs } = await supabase.from("newsletter_subscribers").select("email, unsubscribe_token").eq("status", "subscribed");
        const details = (c.details ?? {}) as Record<string, unknown>;
        let queued = 0;
        for (const s of subs ?? []) {
          await queueEmail({
            to: s.email,
            template: "promotion",
            campaignId: c.id,
            data: {
              subject: String(details.subject ?? c.title),
              heading: String(details.heading ?? c.title),
              body: c.content,
              ctaLabel: details.cta_label ? String(details.cta_label) : undefined,
              ctaUrl: details.cta_url ? String(details.cta_url) : env.siteUrl,
              unsubscribeUrl: `${env.siteUrl}/unsubscribe?token=${s.unsubscribe_token}`,
            },
          });
          queued++;
        }
        await supabase.from("marketing_campaigns").update({ status: "published", published_at: new Date().toISOString(), publish_result: { channel: "email", queued } as NonNullable<Json> }).eq("id", c.id);
        return { ok: true, automated: true, message: queued ? `Email queued for ${queued} subscriber(s). Delivery status is tracked in Email Logs.` : "Approved, but there are no subscribers yet — nothing was sent." };
      }
      await supabase.from("marketing_campaigns").update({ status: "approved" }).eq("id", c.id);
      return { ok: true, automated: false, message: `Approved. No ${c.channel} integration is connected, so post it manually, then mark it published in Marketing.` };
    }

    case "issue_refund": {
      const orderId = payload.order_id ? String(payload.order_id) : null;
      if (!orderId) return { ok: true, automated: false, message: "Approved. Process the refund from the order page (Orders → Refund)." };
      const { data, error } = await supabase.rpc("refund_order", { p_order_id: orderId, p_actor: userId, p_reason: String(payload.reason ?? a.title) });
      if (error) throw new Error(error.message);
      return { ok: true, automated: true, message: `Order refunded in the system; downloads revoked. ${JSON.stringify(data)}. Send the money back to the customer manually.` };
    }

    case "delete_product": {
      const productId = String(payload.product_id ?? a.target_id ?? "");
      const { error } = await supabase.from("products").update({ status: "archived" }).eq("id", productId);
      if (error) throw new Error(error.message);
      return { ok: true, automated: true, message: "Product archived (hidden from the store; past customers keep their downloads)." };
    }

    default:
      return { ok: true, automated: false, message: "Approved. This action is carried out manually — no automatic change was made." };
  }
}

async function onRejected(a: Approval) {
  const supabase = createServiceClient();
  const payload = (a.payload ?? {}) as Record<string, unknown>;
  if (a.action_type === "publish_product") {
    const productId = String(payload.product_id ?? a.target_id ?? "");
    await supabase.from("products").update({ status: "rejected" }).eq("id", productId).neq("status", "published");
    if (payload.factory_project_id) await supabase.from("factory_projects").update({ status: "rejected" }).eq("id", String(payload.factory_project_id));
  }
  if (a.action_type === "publish_campaign") await supabase.from("marketing_campaigns").update({ status: "rejected" }).eq("id", String(payload.campaign_id ?? a.target_id));
  return { ok: true, automated: false, message: "Rejected. Nothing was changed." };
}

async function onChangesRequested(a: Approval, comment: string) {
  const supabase = createServiceClient();
  const payload = (a.payload ?? {}) as Record<string, unknown>;
  if (a.action_type === "publish_product" && payload.factory_project_id) {
    const projectId = String(payload.factory_project_id);
    const { data: project } = await supabase.from("factory_projects").select("*").eq("id", projectId).single();
    if (project) {
      const qa = (project.qa_report ?? {}) as Record<string, unknown>;
      await supabase
        .from("factory_projects")
        .update({
          status: "revising",
          revision: project.revision + 1,
          qa_report: { ...qa, checks: [{ name: "CEO feedback", status: "fail", detail: comment }], ai_review: { verdict: "revise", issues: [comment], notes: "Changes requested by the CEO." } } as NonNullable<Json>,
        })
        .eq("id", projectId);
      await enqueueJob("factory.plan", { projectId }, { dedupeKey: `factory.plan:${projectId}:${project.revision + 1}` });
      return { ok: true, automated: true, message: "Sent back to Nova with your feedback. The revised product will come back for approval." };
    }
  }
  if (a.action_type === "publish_campaign") {
    const campaignId = String(payload.campaign_id ?? a.target_id);
    await supabase.from("marketing_campaigns").update({ status: "draft" }).eq("id", campaignId);
    const { createTask } = await import("@/lib/ai/tasks");
    const task = await createTask({ employeeSlug: "leo", title: `Revise campaign: ${a.title}`, description: `The CEO requested changes to campaign ${campaignId}:\n${comment}\n\nCreate an improved draft with create_marketing_draft and submit it for approval.`, taskType: "marketing" });
    await enqueueJob("ai.task.run", { taskId: task.id }, { dedupeKey: `task:${task.id}` });
    return { ok: true, automated: true, message: `Leo is revising it (${task.task_number}).` };
  }
  return { ok: true, automated: false, message: "Changes requested. The requester has been informed via this decision." };
}
