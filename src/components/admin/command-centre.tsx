"use client";
import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { commandAction } from "@/app/admin/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

const EXAMPLES = [
  "Prepare this week's sales and marketing report",
  "@nova propose three products for Maldivian cafés",
  "@atlas check system health and tell me what needs fixing",
  "@oliver compare this month's revenue with last month",
];

export function CommandCentre({ aiReady }: { aiReady: boolean }) {
  const [state, action] = useActionState(commandAction, null);
  const ref = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="rounded-[20px] bg-[#0c0a09] p-5 text-white">
      <div className="mb-3 flex items-center gap-2 text-[14px] font-bold"><Sparkles className="size-4 text-cyan-300" />Command Centre</div>
      <textarea
        ref={input}
        name="command"
        rows={2}
        required
        minLength={3}
        maxLength={4000}
        placeholder="Tell Alex what you need — or address someone directly, e.g. “@leo draft an Instagram post for the guesthouse tracker”"
        className="w-full resize-none rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-[14.5px] text-white placeholder:text-stone-500 focus:border-cyan-400 focus:outline-none"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
        }}
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {EXAMPLES.map((ex) => (
          <button key={ex} type="button" onClick={() => { if (input.current) { input.current.value = ex; input.current.focus(); } }} className="rounded-full border border-white/15 px-3 py-1 text-[12px] text-stone-300 hover:border-white/40">
            {ex}
          </button>
        ))}
        <SubmitButton className="btn-accent btn-sm ml-auto" pendingText="Sending…" disabled={!aiReady}>Send command</SubmitButton>
      </div>
      {!aiReady && <p className="mt-3 text-[12.5px] text-amber-300">AI is not configured yet (ANTHROPIC_API_KEY missing). Commands are disabled until it is set — see docs/AI_SETUP.md.</p>}
      {state && (
        <div className="mt-3 [&_p]:bg-white [&_p]:text-ink">
          <FormMessage state={state} />
          {state.data?.taskId && <Link href={`/admin/tasks/${state.data.taskId}`} className="mt-2 inline-block text-[13px] text-cyan-300 underline">Follow the task →</Link>}
        </div>
      )}
    </form>
  );
}
