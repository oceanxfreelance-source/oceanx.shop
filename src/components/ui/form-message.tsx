import { CircleCheck, TriangleAlert } from "lucide-react";

export type ActionState = { ok?: boolean; error?: string; message?: string; fieldErrors?: Record<string, string>; data?: Record<string, string> } | null;

export function FormMessage({ state }: { state: ActionState }) {
  if (!state) return null;
  if (state.error)
    return (
      <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-[13px] text-red-700">
        <TriangleAlert className="mt-0.5 size-4 flex-none" /> {state.error}
      </p>
    );
  if (state.message)
    return (
      <p role="status" className="flex items-start gap-2 rounded-xl border border-green-100 bg-green-50 px-3 py-2 text-[13px] text-green-700">
        <CircleCheck className="mt-0.5 size-4 flex-none" /> {state.message}
      </p>
    );
  return null;
}
