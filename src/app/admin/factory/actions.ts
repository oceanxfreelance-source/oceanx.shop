"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { cancelFactoryProject, retryFactoryProject, startFactoryProject } from "@/lib/factory/pipeline";
import { assertAiAvailable } from "@/lib/ai/structured";
import { integrationStatus } from "@/lib/env";
import { kickWorker } from "@/lib/jobs/kick";
import { audit } from "@/lib/server-utils";
import type { ActionState } from "@/components/ui/form-message";

export async function startFactoryAction(_: ActionState, formData: FormData): Promise<ActionState> {
  let projectId = "";
  const r = await adminAction(async (admin) => {
    const idea = z.string().trim().min(10, "Describe the product in at least a sentence.").max(4000).parse(formData.get("idea"));
    if (!integrationStatus().anthropic) return { error: "AI is not configured (ANTHROPIC_API_KEY). Nothing was started." };
    await assertAiAvailable();
    const p = await startFactoryProject({ idea, createdBy: admin.user.id });
    await audit({ actorId: admin.user.id, action: "factory.started", entityType: "factory_project", entityId: p.projectId });
    projectId = p.projectId;
    kickWorker(55_000);
  }, { ownerOnly: true });
  if (r?.error) return r;
  redirect(`/admin/factory/${projectId}`);
}

export async function factoryControlAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const id = z.string().uuid().parse(formData.get("projectId"));
    const op = z.enum(["retry", "cancel"]).parse(formData.get("op"));
    if (op === "retry") {
      if (!integrationStatus().anthropic) return { error: "AI is not configured (ANTHROPIC_API_KEY)." };
      await retryFactoryProject(id);
      kickWorker(55_000);
    } else await cancelFactoryProject(id);
    await audit({ actorId: admin.user.id, action: `factory.${op}`, entityType: "factory_project", entityId: id });
    revalidatePath(`/admin/factory/${id}`);
    return { ok: true, message: op === "retry" ? "Restarted." : "Cancelled." };
  }, { ownerOnly: true });
}
