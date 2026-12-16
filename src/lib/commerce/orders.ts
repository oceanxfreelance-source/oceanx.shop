import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/admin";
import { env, integrationStatus } from "@/lib/env";
import { formatMoney, type Currency } from "@/lib/money";
import { queueEmail } from "@/lib/email/send";
import { enqueueJob } from "@/lib/jobs/queue";
import { audit, notify } from "@/lib/server-utils";
import { getSetting } from "@/lib/settings";
import { priceCart, type CartLineInput } from "./pricing";
import { getActiveBankDetails } from "./payments/providers";

export class CheckoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CheckoutError";
  }
}

export interface CreateOrderInput {
  userId: string;
  email: string;
  fullName: string;
  phone?: string | null;
  country: string;
  currency: Currency;
  items: CartLineInput[];
  discountCode?: string | null;
  note?: string | null;
}

/**
 * NEW ORDER workflow: price server-side → create order + items + payment
 * record → send confirmation → wait for payment.
 */
export async function createOrder(input: CreateOrderInput) {
  const supabase = createServiceClient();
  const priced = await priceCart(input.items, input.currency, input.discountCode, input.userId);

  if (priced.lines.length === 0) throw new CheckoutError("Your cart has no items available in this currency.");
  if (priced.unavailable.length > 0) {
    throw new CheckoutError("Some items in your cart are unavailable. Please review your cart and try again.");
  }
  if (input.discountCode && priced.discountError) throw new CheckoutError(priced.discountError);

  const isFree = priced.total === 0;
  const bank = isFree ? null : await getActiveBankDetails(input.currency);
  if (!isFree && !bank) {
    throw new CheckoutError(`Payments in ${input.currency} are not available yet. Please choose another currency or contact support.`);
  }

  const { data: customer } = await supabase.from("customers").select("id").eq("profile_id", input.userId).maybeSingle();
  if (customer) {
    const { data: blocked } = await supabase.from("customers").select("is_blocked").eq("id", customer.id).single();
    if (blocked?.is_blocked) throw new CheckoutError("This account cannot place orders. Please contact support.");
  }

  const windowHours = bank?.paymentWindowHours ?? 72;
  const expiresAt = isFree ? null : new Date(Date.now() + windowHours * 3600_000).toISOString();

  const { data: order, error } = await supabase
    .from("orders")
    .insert({
      user_id: input.userId,
      customer_id: customer?.id ?? null,
      email: input.email,
      full_name: input.fullName,
      phone: input.phone ?? null,
      country: input.country,
      currency: input.currency,
      subtotal: priced.subtotal,
      discount_amount: priced.discount?.amount ?? 0,
      total: priced.total,
      discount_code_id: priced.discount?.codeId ?? null,
      discount_code: priced.discount?.code ?? null,
      payment_method: isFree ? "free" : "manual_bank_transfer",
      customer_note: input.note ?? null,
      expires_at: expiresAt,
    })
    .select("*")
    .single();
  if (error || !order) throw new Error(`Could not create order: ${error?.message}`);

  const { error: itemsError } = await supabase.from("order_items").insert(
    priced.lines.map((l) => ({
      order_id: order.id,
      product_id: l.product.id,
      product_name: l.product.name,
      sku: l.product.sku,
      currency: input.currency,
      unit_price: l.unitPrice,
      quantity: l.quantity,
      line_total: l.lineTotal,
    })),
  );
  if (itemsError) {
    await supabase.from("orders").delete().eq("id", order.id);
    throw new Error(`Could not create order items: ${itemsError.message}`);
  }

  if (customer) {
    const { data: c } = await supabase.from("customers").select("orders_count").eq("id", customer.id).single();
    await supabase.from("customers").update({ orders_count: (c?.orders_count ?? 0) + 1 }).eq("id", customer.id);
  }

  const orderUrl = `${env.siteUrl}/orders/${order.id}/pay`;
  const lines = priced.lines.map((l) => ({ name: l.product.name, quantity: l.quantity, amount: formatMoney(l.lineTotal, input.currency) }));

  if (isFree) {
    const { error: freeErr } = await supabase.rpc("fulfill_free_order", { p_order_id: order.id });
    if (freeErr) throw new Error(`Could not fulfil free order: ${freeErr.message}`);
    await onPaymentVerified(order.id);
    return { orderId: order.id, orderNumber: order.order_number, free: true };
  }

  await supabase.from("payments").insert({
    order_id: order.id,
    provider: "manual_bank_transfer",
    currency: input.currency,
    amount: priced.total,
    status: "awaiting_payment",
  });

  await queueEmail({
    to: input.email,
    template: "order_confirmation",
    data: {
      name: input.fullName,
      orderNumber: order.order_number,
      orderUrl,
      total: formatMoney(priced.total, input.currency),
      lines,
      expiresNote: expiresAt ? `Please complete payment within ${windowHours} hours to keep this order active.` : undefined,
    },
    orderId: order.id,
    userId: input.userId,
  });

  await audit({ actorId: input.userId, action: "order.created", entityType: "order", entityId: order.id, after: { total: priced.total, currency: input.currency } });
  return { orderId: order.id, orderNumber: order.order_number, free: false };
}

export const RECEIPT_MIME_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf"] as const;
export const RECEIPT_MAX_BYTES = 10 * 1024 * 1024;

/** Validates file content by magic bytes — the declared MIME type is not trusted. */
export function sniffReceiptType(bytes: Uint8Array): (typeof RECEIPT_MIME_TYPES)[number] | null {
  const startsWith = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  if (startsWith([0x25, 0x50, 0x44, 0x46])) return "application/pdf";
  return null;
}

/**
 * RECEIPT UPLOADED workflow: store receipt privately → payment "receipt
 * submitted" → notify owner → AI extraction (assistive only) → email customer.
 * Downloads are NOT activated here; only a human verification does that.
 */
export async function submitReceipt(input: {
  orderId: string;
  userId: string;
  file: { bytes: Uint8Array; name: string };
  transactionReference: string;
  payerName?: string | null;
  claimedPaidAt?: string | null;
}) {
  const supabase = createServiceClient();
  const { data: order } = await supabase.from("orders").select("*").eq("id", input.orderId).maybeSingle();
  if (!order || order.user_id !== input.userId) throw new CheckoutError("Order not found.");
  if (!["pending_payment", "payment_review"].includes(order.status)) {
    throw new CheckoutError(`This order is ${order.status.replace("_", " ")} and cannot accept a receipt.`);
  }
  if (order.payment_status === "verified") throw new CheckoutError("This order is already paid.");

  if (input.file.bytes.byteLength > RECEIPT_MAX_BYTES) throw new CheckoutError("Receipt must be 10 MB or smaller.");
  const mime = sniffReceiptType(input.file.bytes);
  if (!mime) throw new CheckoutError("Receipt must be a PNG, JPEG, WebP image or a PDF.");

  // Latest payment attempt (a new one is created after a rejection).
  let { data: payment } = await supabase
    .from("payments")
    .select("*")
    .eq("order_id", order.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!payment || payment.status === "rejected") {
    const { data: created, error } = await supabase
      .from("payments")
      .insert({ order_id: order.id, provider: "manual_bank_transfer", currency: order.currency, amount: order.total, status: "awaiting_payment" })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    payment = created;
  }

  const ext = mime === "application/pdf" ? "pdf" : mime.split("/")[1].replace("jpeg", "jpg");
  const storagePath = `${order.id}/${randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage.from("receipts").upload(storagePath, input.file.bytes, {
    contentType: mime,
    upsert: false,
  });
  if (uploadError) throw new Error(`Receipt upload failed: ${uploadError.message}`);

  const safeName = input.file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || `receipt.${ext}`;
  const { data: receipt, error: receiptError } = await supabase
    .from("payment_receipts")
    .insert({
      payment_id: payment!.id,
      order_id: order.id,
      uploaded_by: input.userId,
      storage_path: storagePath,
      file_name: safeName,
      mime_type: mime,
      size_bytes: input.file.bytes.byteLength,
      sha256: createHash("sha256").update(input.file.bytes).digest("hex"),
    })
    .select("id")
    .single();
  if (receiptError) throw new Error(receiptError.message);

  await supabase
    .from("payments")
    .update({
      status: "receipt_submitted",
      transaction_reference: input.transactionReference,
      payer_name: input.payerName ?? null,
      claimed_paid_at: input.claimedPaidAt ?? null,
      submitted_at: new Date().toISOString(),
    })
    .eq("id", payment!.id);
  await supabase.from("orders").update({ status: "payment_review", payment_status: "receipt_submitted" }).eq("id", order.id);

  await notify({
    type: "payment.receipt_submitted",
    title: `Receipt submitted for ${order.order_number}`,
    body: `${formatMoney(order.total, order.currency as Currency)} · ref ${input.transactionReference}`,
    link: `/admin/payments/${payment!.id}`,
  });

  const automation = await getSetting("automation.permissions");
  if (automation.receipt_ai_check && integrationStatus().anthropic) {
    await enqueueJob("receipt.analyze", { receiptId: receipt.id }, { priority: 60, maxAttempts: 3 });
  }

  await queueEmail({
    to: order.email,
    template: "receipt_received",
    data: { name: order.full_name, orderNumber: order.order_number, orderUrl: `${env.siteUrl}/orders/${order.id}/pay` },
    orderId: order.id,
    userId: input.userId,
  });

  return { paymentId: payment!.id, receiptId: receipt.id };
}

/**
 * PAYMENT VERIFIED workflow (called after the CEO confirms the bank record):
 * fulfil atomically in Postgres, then notify the customer.
 */
export async function verifyPayment(paymentId: string, actorId: string, note?: string) {
  const supabase = createServiceClient();
  const { data: payment } = await supabase.from("payments").select("*").eq("id", paymentId).single();
  if (!payment) throw new Error("Payment not found");
  if (!["receipt_submitted", "under_review", "awaiting_payment"].includes(payment.status)) {
    throw new Error(`Payment is ${payment.status} and cannot be verified.`);
  }
  const { data, error } = await supabase.rpc("fulfill_order", {
    p_order_id: payment.order_id,
    p_payment_id: paymentId,
    p_actor: actorId,
    p_note: note ?? undefined,
  });
  if (error) throw new Error(error.message);
  const result = data as { already_paid?: boolean };
  if (!result?.already_paid) await onPaymentVerified(payment.order_id);
  return result;
}

async function onPaymentVerified(orderId: string) {
  const supabase = createServiceClient();
  const { data: order } = await supabase.from("orders").select("*, order_items(product_name, quantity, line_total)").eq("id", orderId).single();
  if (!order) return;
  const lines = order.order_items.map((i) => ({ name: i.product_name, quantity: i.quantity, amount: formatMoney(i.line_total, order.currency as Currency) }));
  const { data: perms } = await supabase.from("download_permissions").select("expires_at, max_downloads").eq("order_id", orderId);
  const expiry = perms?.[0]?.expires_at;
  const expiresNote = expiry
    ? `Your download access is valid until ${new Date(expiry).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`
    : undefined;

  if (order.total > 0) {
    await queueEmail({ to: order.email, template: "payment_approved", data: { name: order.full_name, orderNumber: order.order_number }, orderId, userId: order.user_id });
  }
  await queueEmail({ to: order.email, template: "digital_delivery", data: { name: order.full_name, orderNumber: order.order_number, lines, expiresNote }, orderId, userId: order.user_id });
}

export async function rejectPayment(paymentId: string, actorId: string, reason: string, internalNote?: string) {
  const supabase = createServiceClient();
  const { data: payment } = await supabase.from("payments").select("*, orders(*)").eq("id", paymentId).single();
  if (!payment) throw new Error("Payment not found");
  if (payment.status === "verified" || payment.status === "refunded") throw new Error("A verified payment cannot be rejected.");

  await supabase
    .from("payments")
    .update({ status: "rejected", rejection_reason: reason, internal_note: internalNote ?? payment.internal_note, reviewed_by: actorId, reviewed_at: new Date().toISOString() })
    .eq("id", paymentId);
  await supabase.from("orders").update({ status: "pending_payment", payment_status: "rejected" }).eq("id", payment.order_id);
  await audit({ actorId, action: "payment.rejected", entityType: "payment", entityId: paymentId, after: { reason } });

  const order = payment.orders;
  if (order) {
    await queueEmail({
      to: order.email,
      template: "payment_rejected",
      data: { name: order.full_name, orderNumber: order.order_number, reason, orderUrl: `${env.siteUrl}/orders/${order.id}/pay` },
      orderId: order.id,
      userId: order.user_id,
    });
  }
}
