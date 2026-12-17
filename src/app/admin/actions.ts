"use server";
import { revalidatePath } from "next/cache";
import { adminAction } from "@/lib/admin-action";
import { routeCommand } from "@/lib/ai/services";
import { kickWorker } from "@/lib/jobs/kick";
import { assertAiAvailable } from "@/lib/ai/structured";
import { integrationStatus } from "@/lib/env";
import type { ActionState } from "@/components/ui/form-message";

export async function commandAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const text = String(formData.get("command") ?? "").slice(0, 4000);
    if (!integrationStatus().anthropic) throw new Error("AI is not configured yet: add a free GEMINI_API_KEY (see docs/AI_SETUP.md). No task was created.");
    await assertAiAvailable();
    const r = await routeCommand(text, admin.user.id);
    kickWorker(55_000);
    revalidatePath("/admin");
    return { ok: true, message: `${r.employee.name} is working on task #${r.taskNumber}.`, data: { taskId: r.taskId } };
  });
}
