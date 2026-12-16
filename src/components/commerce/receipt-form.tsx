"use client";
import { useActionState, useState } from "react";
import { Upload } from "lucide-react";
import { uploadReceiptAction } from "@/app/(store)/orders/[id]/pay/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function ReceiptForm({ orderId, resubmit }: { orderId: string; resubmit?: boolean }) {
  const [state, action] = useActionState(uploadReceiptAction, null);
  const [fileName, setFileName] = useState<string | null>(null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="orderId" value={orderId} />
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50 px-4 py-8 text-center hover:border-ink">
        <Upload className="size-6 text-stone-500" />
        <b className="text-[14.5px]">{fileName ?? (resubmit ? "Upload a new receipt" : "Upload your transfer receipt")}</b>
        <small className="text-stone-500">Screenshot or PDF from your banking app · PNG, JPG, WebP or PDF · max 10 MB</small>
        <input type="file" name="receipt" required accept="image/png,image/jpeg,image/webp,application/pdf" className="sr-only" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label" htmlFor="ref">Transfer reference number</label><input id="ref" name="transactionReference" required maxLength={80} className="input" placeholder="As shown on your receipt" /></div>
        <div><label className="label" htmlFor="payer">Paid from (account name)</label><input id="payer" name="payerName" maxLength={120} className="input" /></div>
        <div><label className="label" htmlFor="paidAt">Date of transfer</label><input id="paidAt" name="paidAt" type="date" className="input" /></div>
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn w-full py-3.5" pendingText="Uploading…">Submit receipt</SubmitButton>
      <p className="text-[12px] text-stone-500">Uploading a receipt does not unlock downloads by itself — we confirm the money arrived in our account first.</p>
    </form>
  );
}
