"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { approveIdea, generateIdeas } from "@/lib/ai/services";
import { createServiceClient } from "@/lib/supabase/admin";
import { integrationStatus } from "@/lib/env";
import { kickWorker } from "@/lib/jobs/kick";
import { audit } from "@/lib/server-utils";
import type { ActionState } from "@/components/ui/form-message";

const requireAi = () => {
  if (!integrationStatus().anthropic) throw new Error("AI is not configured yet (ANTHROPIC_API_KEY). The Product Factory needs it to build products.");
};

export async function decideIdeaAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const { ideaId, decision, comment } = z
      .object({ ideaId: z.string().uuid(), decision: z.enum(["approve", "reject"]), comment: z.string().trim().max(2000).optional() })
      .parse({ ideaId: formData.get("ideaId"), decision: formData.get("decision"), comment: formData.get("comment") || undefined });
    if (decision === "approve") {
      requireAi();
      const project = await approveIdea(ideaId, admin.user.id, comment ?? null);
      await audit({ actorId: admin.user.id, action: "idea.approved", entityType: "product_idea", entityId: ideaId, after: { factory_project_id: project.projectId } });
      kickWorker(55_000);
      revalidatePath("/admin", "layout");
      return { ok: true, message: "Approved — the Product Factory has started building it.", data: { projectId: project.projectId } };
    }
    const supabase = createServiceClient();
    const { data } = await supabase
      .from("product_ideas")
      .update({ status: "rejected", ceo_comment: comment ?? null, decided_by: admin.user.id, decided_at: new Date().toISOString() })
      .eq("id", ideaId)
      .eq("status", "proposed")
      .select("id");
    if (!data?.length) return { error: "This idea was already decided." };
    await audit({ actorId: admin.user.id, action: "idea.rejected", entityType: "product_idea", entityId: ideaId, after: { comment } });
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Idea rejected." };
  }, { ownerOnly: true });
}

export async function createIdeaAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const d = z
      .object({
        title: z.string().trim().min(3, "Give the idea a title.").max(160),
        pitch: z.string().trim().min(10, "Describe the product.").max(4000),
        target_customer: z.string().trim().max(300).optional(),
        price_mvr: z.coerce.number().min(0).max(1_000_000).optional(),
        price_usd: z.coerce.number().min(0).max(100_000).optional(),
      })
      .parse({
        title: formData.get("title"), pitch: formData.get("pitch"), target_customer: formData.get("target_customer") || undefined,
        price_mvr: formData.get("price_mvr") || undefined, price_usd: formData.get("price_usd") || undefined,
      });
    const { error } = await createServiceClient().from("product_ideas").insert({
      title: d.title, pitch: d.pitch, target_customer: d.target_customer ?? null,
      suggested_price_mvr: d.price_mvr ?? null, suggested_price_usd: d.price_usd ?? null, proposed_by_user: admin.user.id,
    });
    if (error) throw new Error(error.message);
    revalidatePath("/admin/ideas");
    return { ok: true, message: "Idea added to the inbox." };
  });
}

export async function generateIdeasAction(): Promise<ActionState> {
  return adminAction(async () => {
    requireAi();
    const r = await generateIdeas();
    if ("skipped" in r) return { error: `Not started: ${r.skipped}.` };
    kickWorker(55_000);
    return { ok: true, message: `Leo is researching new ideas (task #${r.taskNumber}). They will appear here when ready.` };
  });
}
