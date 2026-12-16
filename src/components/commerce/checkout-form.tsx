"use client";
import { useActionState } from "react";
import Link from "next/link";
import { placeOrderAction } from "@/app/(store)/checkout/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

const COUNTRIES = ["Maldives", "India", "Sri Lanka", "United Arab Emirates", "Saudi Arabia", "Malaysia", "Singapore", "United Kingdom", "United States", "Australia", "Germany", "Other"];

export function CheckoutForm(props: {
  currency: string;
  discountCode: string;
  defaults: { fullName: string; email: string; phone: string; country: string };
  canPay: boolean;
  totalLabel: string;
}) {
  const [state, action] = useActionState(placeOrderAction, null);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="currency" value={props.currency} />
      <input type="hidden" name="discountCode" value={props.discountCode} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label" htmlFor="fullName">Full name</label><input id="fullName" name="fullName" required autoComplete="name" defaultValue={props.defaults.fullName} className="input" /></div>
        <div><label className="label" htmlFor="email">Email for receipts and downloads</label><input id="email" name="email" type="email" required autoComplete="email" defaultValue={props.defaults.email} className="input" /></div>
        <div><label className="label" htmlFor="phone">Phone (optional)</label><input id="phone" name="phone" autoComplete="tel" defaultValue={props.defaults.phone} className="input" placeholder="+960 …" /></div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="country">Country</label>
          <select id="country" name="country" required defaultValue={props.defaults.country || "Maldives"} className="input">
            {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2"><label className="label" htmlFor="note">Note (optional)</label><textarea id="note" name="note" rows={2} maxLength={1000} className="input" /></div>
      </div>
      <label className="flex items-start gap-2.5 text-[13.5px] text-stone-600">
        <input type="checkbox" name="terms" required className="mt-1 size-4 accent-ink" />
        <span>I agree to the <Link href="/terms" className="underline" target="_blank">terms</Link> and <Link href="/refund-policy" className="underline" target="_blank">refund policy</Link>. I understand downloads unlock after my payment is verified.</span>
      </label>
      <FormMessage state={state} />
      <SubmitButton className="btn w-full py-3.5" disabled={!props.canPay} pendingText="Placing order…">
        Place order · {props.totalLabel}
      </SubmitButton>
    </form>
  );
}
