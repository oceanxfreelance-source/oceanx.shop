"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { createServiceClient } from "@/lib/supabase/admin";
import { requestApproval } from "@/lib/ai/tasks";
import { queueEmail } from "@/lib/email/send";
import { audit } from "@/lib/server-utils";
import { env } from "@/lib/env";
import { kickWorker } from "@/lib/jobs/kick";
import { formatMoney, type Currency } from "@/lib/money";
import type { ActionState } from "@/components/ui/form-message";

const uuid = z.string().uuid();

export async function refundOrderAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const orderId = uuid.parse(formData.get("orderId"));
    const reason = z.string().trim().min(3, "Give a reason.").max(1000).parse(formData.get("reason"));
    const supabase = createServiceClient();
    const { data: o } = await supabase.from("orders").select("order_number, status, total, currency").eq("id", orderId).single();
    if (!o) return { error: "Order not found." };
    if (o.status !== "paid") return { error: "Only paid orders can be refunded." };
    if (admin.profile.role !== "owner") {
      const a = await requestApproval({ actionType: "issue_refund", title: `Refund ${o.order_number} (${formatMoney(o.total, o.currency as Currency)})`, summary: reason, payload: { order_id: orderId, reason }, targetTable: "orders", targetId: orderId, userId: admin.user.id });
      return { ok: true, message: `Refund request sent to the CEO (${a.approval_number}).` };
    }
    const { error } = await supabase.rpc("refund_order", { p_order_id: orderId, p_actor: admin.user.id, p_reason: reason });
    if (error) throw new Error(error.message);
    revalidatePath(`/admin/orders/${orderId}`);
    return { ok: true, message: "Order marked refunded and download access revoked. Send the money back by bank transfer — this system does not move money." };
  });
}

export async function permissionAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const id = uuid.parse(formData.get("permissionId"));
    const op = z.enum(["reset", "extend", "revoke", "restore"]).parse(formData.get("op"));
    const supabase = createServiceClient();
    const { data: perm } = await supabase.from("download_permissions").select("*").eq("id", id).single();
    if (!perm) return { error: "Not found." };
    const update =
      op === "reset" ? { downloads_used: 0 }
      : op === "extend" ? { expires_at: new Date(Date.now() + 30 * 86400_000).toISOString() }
      : op === "revoke" ? { revoked_at: new Date().toISOString(), revoked_by: admin.user.id, revoke_reason: String(formData.get("reason") || "Revoked by admin").slice(0, 300) }
      : { revoked_at: null, revoked_by: null, revoke_reason: null };
    const { error } = await supabase.from("download_permissions").update(update).eq("id", id);
    if (error) throw new Error(error.message);
    await audit({ actorId: admin.user.id, action: `download_permission.${op}`, entityType: "download_permission", entityId: id, before: perm, after: update });
    revalidatePath(`/admin/orders/${perm.order_id}`);
    return { ok: true, message: { reset: "Download count reset.", extend: "Access extended by 30 days from today.", revoke: "Access revoked.", restore: "Access restored." }[op] };
  });
}

export async function resendOrderEmailAction(_: ActionState, formData: FormData): Promise<ActionState> {
  return adminAction(async () => {
    const orderId = uuid.parse(formData.get("orderId"));
    const supabase = createServiceClient();
    const { data: o } = await supabase.from("orders").select("*, order_items(product_name, quantity, line_total)").eq("id", orderId).single();
    if (!o) return { error: "Order not found." };
    const currency = o.currency as Currency;
    const paid = o.status === "paid";
    await queueEmail({
      to: o.email,
      template: paid ? "digital_delivery" : "order_confirmation",
      data: paid
        ? { name: o.full_name, orderNumber: o.order_number, lines: (o.order_items as { product_name: string; quantity: number; line_total: number }[]).map((l) => ({ name: l.product_name, quantity: l.quantity, amount: formatMoney(l.line_total, currency) })) }
        : { name: o.full_name, orderNumber: o.order_number, orderUrl: `${env.siteUrl}/orders/${o.id}/pay`, total: formatMoney(o.total, currency), lines: (o.order_items as { product_name: string; quantity: number; line_total: number }[]).map((l) => ({ name: l.product_name, quantity: l.quantity, amount: formatMoney(l.line_total, currency) })) },
      orderId: o.id,
      userId: o.user_id,
    });
    kickWorker(20_000);
    return { ok: true, message: "Email queued. Check Email logs for the real delivery result." };
  });
}
