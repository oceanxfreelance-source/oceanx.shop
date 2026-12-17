"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { pumpMeetingAction } from "@/app/admin/meetings/actions";

/**
 * While a meeting page is open and the meeting is running, keep asking the
 * server to run the next turn, then refresh so new speeches appear. Without
 * this the meeting still finishes, but only when the background worker runs.
 */
export function MeetingPump({ meetingId }: { meetingId: string }) {
  const router = useRouter();
  useEffect(() => {
    let stopped = false;
    const started = Date.now();
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      while (!stopped && Date.now() - started < 30 * 60_000) {
        if (document.visibilityState !== "visible") {
          await sleep(3000);
          continue;
        }
        try {
          const { status } = await pumpMeetingAction(meetingId);
          if (stopped) return;
          router.refresh();
          if (status !== "in_progress" && status !== "summarizing") return;
        } catch {
          await sleep(10_000);
        }
        await sleep(1500);
      }
    })();
    return () => {
      stopped = true;
    };
  }, [meetingId, router]);
  return null;
}
