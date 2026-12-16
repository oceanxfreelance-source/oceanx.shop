"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copy ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard unavailable: the value is visible to copy manually */
        }
      }}
      className="grid size-8 flex-none place-items-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-ink"
    >
      {done ? <Check className="size-4 text-green-600" /> : <Copy className="size-4" />}
    </button>
  );
}
