"use client";
import { useActionState } from "react";
import Link from "next/link";
import { createIdeaAction, decideIdeaAction, generateIdeasAction } from "@/app/admin/ideas/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function IdeaDecision({ ideaId }: { ideaId: string }) {
  const [state, action] = useActionState(decideIdeaAction, null);
  if (state?.ok)
    return (
      <div className="space-y-2">
        <FormMessage state={state} />
        {state.data?.projectId && <Link href={`/admin/factory/${state.data.projectId}`} className="text-[13px] underline">Watch it being built →</Link>}
      </div>
    );
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="ideaId" value={ideaId} />
      <input name="comment" maxLength={2000} placeholder="Notes for the factory (optional)" className="input min-w-[220px] flex-1 py-2 text-[13.5px]" aria-label="Notes" />
      <SubmitButton name="decision" value="approve" className="btn-accent btn-sm" pendingText="Starting…">Approve & build</SubmitButton>
      <SubmitButton name="decision" value="reject" className="btn-ghost btn-sm">Reject</SubmitButton>
      {state?.error && <div className="w-full"><FormMessage state={state} /></div>}
    </form>
  );
}

export function NewIdeaForm() {
  const [state, action] = useActionState(createIdeaAction, null);
  return (
    <form action={action} className="space-y-3">
      <input name="title" required maxLength={160} placeholder="Product title" className="input" aria-label="Title" />
      <textarea name="pitch" required rows={4} maxLength={4000} placeholder="What should it contain? Who is it for?" className="input" aria-label="Pitch" />
      <input name="target_customer" maxLength={300} placeholder="Target customer (optional)" className="input" aria-label="Target customer" />
      <div className="grid grid-cols-2 gap-2">
        <input name="price_mvr" type="number" min={0} step="0.01" placeholder="MVR price" className="input" aria-label="MVR price" />
        <input name="price_usd" type="number" min={0} step="0.01" placeholder="USD price" className="input" aria-label="USD price" />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-sm" pendingText="Adding…">Add idea</SubmitButton>
    </form>
  );
}

export function GenerateIdeasButton({ disabled }: { disabled: boolean }) {
  const [state, action] = useActionState(generateIdeasAction, null);
  return (
    <form action={action} className="space-y-2">
      <SubmitButton className="btn-accent btn-sm" disabled={disabled} pendingText="Asking Leo…">Ask the team for ideas now</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
