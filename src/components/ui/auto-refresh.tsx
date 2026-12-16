"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-fetches server data periodically while something is processing in the background. */
export function AutoRefresh({ seconds = 5, maxMinutes = 10 }: { seconds?: number; maxMinutes?: number }) {
  const router = useRouter();
  useEffect(() => {
    const started = Date.now();
    const t = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - started > maxMinutes * 60_000) return clearInterval(t);
      router.refresh();
    }, seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds, maxMinutes]);
  return null;
}
