"use client";
import { useActionState } from "react";
import { subscribeAction } from "@/app/(store)/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function NewsletterForm() {
  const [state, action] = useActionState(subscribeAction, null);
  return (
    <form action={action} className="w-full max-w-md space-y-2">
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <input name="email" type="email" required placeholder="you@example.com" className="input rounded-full px-[18px] py-3" aria-label="Email address" />
        <SubmitButton pendingText="Subscribing…">Subscribe</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
