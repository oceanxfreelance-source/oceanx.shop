"use client";
import { useActionState, useEffect, useRef } from "react";
import { FormMessage, type ActionState } from "@/components/ui/form-message";
import { cn } from "@/lib/utils";

/** Generic form bound to a server action that returns ActionState; shows the result inline. */
export function ActionForm({
  action, children, className, reset = false, confirm,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
  reset?: boolean;
  confirm?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (reset && state?.ok) ref.current?.reset();
  }, [state, reset]);
  return (
    <form
      ref={ref}
      action={formAction}
      className={cn("space-y-3", className)}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
      <FormMessage state={state} />
    </form>
  );
}
