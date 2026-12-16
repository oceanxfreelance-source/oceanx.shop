"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { CheckoutError, RECEIPT_MAX_BYTES, submitReceipt } from "@/lib/commerce/orders";
import { rateLimit, audit } from "@/lib/server-utils";
import { createServiceClient } from "@/lib/supabase/admin";
import { kickWorker } from "@/lib/jobs/kick";
import type { ActionState } from "@/components/ui/form-message";

const schema = z.object({
  orderId: z.string().uuid(),
  transactionReference: z.string().trim().min(3, "Enter the transfer reference shown on your receipt.").max(80),
  payerName: z.string().trim().max(120).optional(),
  paidAt: z.string().trim().max(40).optional(),
});

export async function uploadReceiptAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const current = await getCurrentUser();
  if (!current) return { error: "Please sign in again." };
  const parsed = schema.safeParse({
    orderId: formData.get("orderId"),
    transactionReference: formData.get("transactionReference"),
    payerName: formData.get("payerName") || undefined,
    paidAt: formData.get("paidAt") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const file = formData.get("receipt");
  if (!(file instanceof File) || file.size === 0) return { error: "Please attach your transfer receipt." };
  if (file.size > RECEIPT_MAX_BYTES) return { error: "Receipt must be 10 MB or smaller." };
  if (!(await rateLimit("receipt-upload", 8, 3600, current.user.id))) return { error: "Too many uploads. Please wait and try again." };

  let paidAt: string | null = null;
  if (parsed.data.paidAt) {
    const d = new Date(parsed.data.paidAt);
    if (!Number.isNaN(d.getTime())) paidAt = d.toISOString();
  }
  try {
    await submitReceipt({
      orderId: parsed.data.orderId,
      userId: current.user.id,
      file: { bytes: new Uint8Array(await file.arrayBuffer()), name: file.name },
      transactionReference: parsed.data.transactionReference,
      payerName: parsed.data.payerName || null,
      claimedPaidAt: paidAt,
    });
  } catch (err) {
    if (err instanceof CheckoutError) return { error: err.message };
    console.error("receipt upload failed", err);
    return { error: "Upload failed. Please try again." };
  }
  kickWorker(30_000);
  revalidatePath(`/orders/${parsed.data.orderId}/pay`);
  return { ok: true, message: "Receipt received. We'll verify your payment against our bank record and email you as soon as your downloads are ready." };
}

export async function cancelOrderAction(formData: FormData) {
  const current = await getCurrentUser();
  if (!current) return;
  const orderId = String(formData.get("orderId") ?? "");
  if (!z.string().uuid().safeParse(orderId).success) return;
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("orders")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
    .eq("id", orderId)
    .eq("user_id", current.user.id)
    .eq("status", "pending_payment")
    .eq("payment_status", "awaiting_payment")
    .select("id");
  if (!error && data?.length) {
    await audit({ actorId: current.user.id, action: "order.cancelled_by_customer", entityType: "order", entityId: orderId });
  }
  revalidatePath(`/orders/${orderId}/pay`);
}
