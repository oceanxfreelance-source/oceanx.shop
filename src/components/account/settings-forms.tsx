"use client";
import { useActionState } from "react";
import { changePasswordAction, updateProfileAction } from "@/app/(store)/account/settings/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function ProfileForm({ p }: { p: { full_name: string | null; phone: string | null; country: string | null; preferred_currency: string; preferred_language: string; marketing_opt_in: boolean; order_emails: boolean; email: string | null } }) {
  const [state, action] = useActionState(updateProfileAction, null);
  return (
    <form action={action} className="card space-y-4 p-6">
      <h2 className="text-[17px] font-bold">Profile</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="fullName">Full name</label><input id="fullName" name="fullName" required defaultValue={p.full_name ?? ""} className="input" /></div>
        <div><label className="label" htmlFor="email">Email</label><input id="email" value={p.email ?? ""} disabled className="input opacity-60" /></div>
        <div><label className="label" htmlFor="phone">Phone</label><input id="phone" name="phone" defaultValue={p.phone ?? ""} className="input" /></div>
        <div><label className="label" htmlFor="country">Country</label><input id="country" name="country" defaultValue={p.country ?? ""} className="input" /></div>
        <div><label className="label" htmlFor="currency">Preferred currency</label><select id="currency" name="currency" defaultValue={p.preferred_currency} className="input"><option>MVR</option><option>USD</option></select></div>
        <div><label className="label" htmlFor="language">Support language</label><select id="language" name="language" defaultValue={p.preferred_language} className="input"><option value="en">English</option><option value="dv">ދިވެހި (Dhivehi)</option></select></div>
      </div>
      <label className="flex items-center gap-2.5 text-[14px]"><input type="checkbox" name="orderEmails" defaultChecked={p.order_emails} className="size-4 accent-ink" />Order and download emails</label>
      <label className="flex items-center gap-2.5 text-[14px]"><input type="checkbox" name="marketing" defaultChecked={p.marketing_opt_in} className="size-4 accent-ink" />News about new products and offers</label>
      <FormMessage state={state} />
      <SubmitButton pendingText="Saving…">Save changes</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePasswordAction, null);
  return (
    <form action={action} className="card space-y-4 p-6">
      <h2 className="text-[17px] font-bold">Change password</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="current">Current password</label><input id="current" name="current" type="password" required autoComplete="current-password" className="input" /></div>
        <div><label className="label" htmlFor="password">New password</label><input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className="input" /></div>
      </div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Saving…">Change password</SubmitButton>
    </form>
  );
}
