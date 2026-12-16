"use client";
import { useActionState } from "react";
import { submitReviewAction } from "@/app/(store)/products/[slug]/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function ReviewForm({ productId }: { productId: string }) {
  const [state, action] = useActionState(submitReviewAction, null);
  if (state?.message) return <FormMessage state={state} />;
  return (
    <form action={action} className="card space-y-3 p-5">
      <input type="hidden" name="productId" value={productId} />
      <b className="block">Write a review</b>
      <div>
        <label className="label" htmlFor="rating">Rating</label>
        <select id="rating" name="rating" className="input" defaultValue="5">
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)} ({n})</option>)}
        </select>
      </div>
      <div><label className="label" htmlFor="title">Title</label><input id="title" name="title" maxLength={120} className="input" /></div>
      <div><label className="label" htmlFor="body">Your review</label><textarea id="body" name="body" maxLength={4000} rows={4} className="input" required /></div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Sending…">Submit review</SubmitButton>
      <p className="text-[12px] text-stone-500">Reviews are checked before they appear.</p>
    </form>
  );
}
