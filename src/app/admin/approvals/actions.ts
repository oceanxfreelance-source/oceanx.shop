"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { decideApproval } from "@/lib/approvals";
import { kickWorker } from "@/lib/jobs/kick";
import type { ActionState } from "@/components/ui/form-message";

export async function decideApprovalAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const parsed = z
      .object({ approvalId: z.string().uuid(), decision: z.enum(["approved", "rejected", "changes_requested"]), comment: z.string().trim().max(4000).optional() })
      .parse({ approvalId: formData.get("approvalId"), decision: formData.get("decision"), comment: formData.get("comment") || undefined });
    if (parsed.decision === "changes_requested" && !parsed.comment) return { error: "Tell the team what to change." };
    const r = await decideApproval({ approvalId: parsed.approvalId, decision: parsed.decision, comment: parsed.comment ?? null, userId: admin.user.id });
    kickWorker(55_000);
    revalidatePath("/admin", "layout");
    return r.ok ? { ok: true, message: r.message } : { error: `Decision recorded, but the action failed: ${r.message}` };
  }, { ownerOnly: true });
}
