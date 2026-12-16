"use client";
import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { sendChatAction } from "@/app/admin/ai/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function ChatInput({ employeeId, conversationId, name, disabled }: { employeeId: string; conversationId?: string; name: string; disabled?: boolean }) {
  const [state, action] = useActionState(sendChatAction, null);
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) {
      ref.current?.reset();
      if (state.data?.conversationId && state.data.conversationId !== conversationId) router.push(`?c=${state.data.conversationId}`);
    }
  }, [state, conversationId, router]);
  return (
    <form ref={ref} action={action} className="space-y-2">
      <input type="hidden" name="employeeId" value={employeeId} />
      <input type="hidden" name="conversationId" value={conversationId ?? ""} />
      <textarea
        name="text" required rows={3} maxLength={8000} disabled={disabled}
        placeholder={`Message ${name}… (Ctrl+Enter to send)`}
        className="input"
        aria-label="Message"
        onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit(); }}
      />
      {state?.error && <FormMessage state={state} />}
      <SubmitButton className="btn btn-sm" disabled={disabled} pendingText="Sending…">Send</SubmitButton>
    </form>
  );
}
