"use client";
import { useActionState } from "react";
import { decideApprovalAction } from "@/app/admin/approvals/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function DecisionForm({ approvalId, approveLabel = "Approve" }: { approvalId: string; approveLabel?: string }) {
  const [state, action] = useActionState(decideApprovalAction, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="approvalId" value={approvalId} />
      <label className="label" htmlFor="comment">Comment (required when requesting changes)</label>
      <textarea id="comment" name="comment" rows={3} maxLength={4000} className="input" placeholder="Optional note for the team…" />
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton name="decision" value="approved" className="btn-accent" pendingText="Working…">{approveLabel}</SubmitButton>
        <SubmitButton name="decision" value="changes_requested" className="btn-ghost">Request changes</SubmitButton>
        <SubmitButton name="decision" value="rejected" className="btn-danger">Reject</SubmitButton>
      </div>
      <p className="text-[12px] text-stone-500">Every decision is logged with your name and comment.</p>
    </form>
  );
}
