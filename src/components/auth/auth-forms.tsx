"use client";
import { useActionState } from "react";
import Link from "next/link";
import { forgotPasswordAction, resetPasswordAction, signInAction, signUpAction } from "@/app/(store)/(auth)/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function SignInForm({ next }: { next: string }) {
  const [state, action] = useActionState(signInAction, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <div><label className="label" htmlFor="email">Email or username</label><input id="email" name="email" type="text" required autoComplete="username" autoCapitalize="none" spellCheck={false} className="input" /></div>
      <div>
        <div className="flex justify-between"><label className="label" htmlFor="password">Password</label><Link href="/forgot-password" className="text-[12.5px] text-stone-500 hover:text-ink">Forgot password?</Link></div>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="input" />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn w-full py-3" pendingText="Signing in…">Sign in</SubmitButton>
    </form>
  );
}

export function SignUpForm({ next }: { next: string }) {
  const [state, action] = useActionState(signUpAction, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <div><label className="label" htmlFor="fullName">Full name</label><input id="fullName" name="fullName" required autoComplete="name" className="input" /></div>
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
      <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className="input" /><small className="text-stone-500">At least 8 characters.</small></div>
      <div>
        <label className="label" htmlFor="country">Country</label>
        <select id="country" name="country" defaultValue="Maldives" className="input">
          {["Maldives", "India", "Sri Lanka", "United Arab Emirates", "United Kingdom", "United States", "Other"].map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <label className="flex items-start gap-2.5 text-[13.5px] text-stone-600"><input type="checkbox" name="marketing" className="mt-1 size-4 accent-ink" />Email me about new products and offers (optional).</label>
      <FormMessage state={state} />
      <SubmitButton className="btn w-full py-3" pendingText="Creating account…">Create account</SubmitButton>
      <p className="text-[12px] text-stone-500">By creating an account you agree to our <Link href="/terms" className="underline">terms</Link> and <Link href="/privacy" className="underline">privacy policy</Link>.</p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="space-y-4">
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
      <FormMessage state={state} />
      <SubmitButton className="btn w-full py-3" pendingText="Sending…">Send reset link</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action] = useActionState(resetPasswordAction, null);
  return (
    <form action={action} className="space-y-4">
      <div><label className="label" htmlFor="password">New password</label><input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className="input" /></div>
      <div><label className="label" htmlFor="confirm">Confirm password</label><input id="confirm" name="confirm" type="password" required minLength={8} autoComplete="new-password" className="input" /></div>
      <FormMessage state={state} />
      <SubmitButton className="btn w-full py-3" pendingText="Saving…">Save new password</SubmitButton>
    </form>
  );
}
