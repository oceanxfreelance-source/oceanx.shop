import "server-only";
import { assertAdmin, assertOwner, AuthorizationError } from "@/lib/auth";
import { errorMessage } from "@/lib/utils";
import type { ActionState } from "@/components/ui/form-message";

type Admin = Awaited<ReturnType<typeof assertAdmin>>;

/**
 * Every admin server action runs through this: the caller's role is checked
 * on the server for each call (never trusting the UI), and failures come
 * back as a readable message instead of a crash.
 */
export async function adminAction(fn: (admin: Admin) => Promise<ActionState | void>, opts: { ownerOnly?: boolean } = {}): Promise<ActionState> {
  try {
    const admin = opts.ownerOnly ? await assertOwner() : await assertAdmin();
    return (await fn(admin)) ?? { ok: true, message: "Saved." };
  } catch (err) {
    if (err instanceof AuthorizationError) return { error: err.message };
    if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) throw err;
    console.error("admin action failed", err);
    return { error: errorMessage(err) };
  }
}
