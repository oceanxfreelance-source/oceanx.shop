"use client";
import { useActionState } from "react";
import { reviewPaymentAction } from "@/app/admin/payments/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function PaymentReviewForm({ paymentId, amount }: { paymentId: string; amount: string }) {
  const [verifyState, verify] = useActionState(reviewPaymentAction, null);
  const [rejectState, reject] = useActionState(reviewPaymentAction, null);
  if (verifyState?.ok) return <FormMessage state={verifyState} />;
  if (rejectState?.ok) return <FormMessage state={rejectState} />;
  return (
    <div className="space-y-5">
      <form action={verify} className="space-y-3 rounded-xl border border-green-200 bg-green-50/60 p-4">
        <input type="hidden" name="paymentId" value={paymentId} />
        <input type="hidden" name="decision" value="verify" />
        <label className="flex items-start gap-2.5 text-[13.5px]">
          <input type="checkbox" name="confirm" className="mt-0.5 size-4 accent-ink" />
          <span>I checked our bank account and <b>{amount}</b> has arrived for this order. (A receipt image alone is not proof of payment.)</span>
        </label>
        <input name="note" maxLength={2000} placeholder="Internal note (optional)" className="input py-2" aria-label="Internal note" />
        <FormMessage state={verifyState} />
        <SubmitButton className="btn-accent w-full" pendingText="Verifying…">Verify payment & unlock downloads</SubmitButton>
      </form>
      <form action={reject} className="space-y-3 rounded-xl border border-line p-4">
        <input type="hidden" name="paymentId" value={paymentId} />
        <input type="hidden" name="decision" value="reject" />
        <label className="label" htmlFor="reason">Reason shown to the customer</label>
        <textarea id="reason" name="reason" rows={2} maxLength={1000} className="input" placeholder="e.g. The amount on the receipt doesn't match the order total." />
        <FormMessage state={rejectState} />
        <SubmitButton className="btn-danger w-full" pendingText="Rejecting…">Reject receipt</SubmitButton>
      </form>
    </div>
  );
}
