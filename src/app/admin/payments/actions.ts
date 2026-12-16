"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { rejectPayment, verifyPayment } from "@/lib/commerce/orders";
import { kickWorker } from "@/lib/jobs/kick";
import type { ActionState } from "@/components/ui/form-message";

export async function reviewPaymentAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const d = z
      .object({
        paymentId: z.string().uuid(),
        decision: z.enum(["verify", "reject"]),
        confirm: z.string().optional(),
        reason: z.string().trim().max(1000).optional(),
        note: z.string().trim().max(2000).optional(),
      })
      .parse({ paymentId: formData.get("paymentId"), decision: formData.get("decision"), confirm: formData.get("confirm") || undefined, reason: formData.get("reason") || undefined, note: formData.get("note") || undefined });
    if (d.decision === "verify") {
      if (d.confirm !== "on") return { error: "Tick the box to confirm you saw this money arrive in the bank account." };
      await verifyPayment(d.paymentId, admin.user.id, d.note);
      kickWorker(30_000);
      revalidatePath("/admin", "layout");
      return { ok: true, message: "Payment verified. The customer's downloads are unlocked and they are being emailed." };
    }
    if (!d.reason) return { error: "Give the customer a reason so they can fix it." };
    await rejectPayment(d.paymentId, admin.user.id, d.reason, d.note);
    kickWorker(30_000);
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Receipt rejected. The customer can upload a new one." };
  });
}
