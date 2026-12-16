import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

async function unsubscribe(formData: FormData) {
  "use server";
  const token = String(formData.get("token") ?? "");
  if (!/^[0-9a-f-]{20,64}$/i.test(token)) redirect("/unsubscribe?done=0");
  const { data } = await createServiceClient().from("newsletter_subscribers").update({ status: "unsubscribed" }).eq("unsubscribe_token", token).select("id");
  revalidatePath("/unsubscribe");
  redirect(`/unsubscribe?done=${data?.length ? 1 : 0}`);
}

/** Confirmation step so link scanners in mail clients can't unsubscribe people by prefetching. */
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string; done?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="wrap grid place-items-center py-24">
      <div className="card w-full max-w-md p-8 text-center">
        {sp.done === "1" ? (
          <><h1 className="h-display text-[26px]">You&apos;re unsubscribed</h1><p className="mt-2 text-stone-500">You won&apos;t receive marketing emails from us any more. Order emails are not affected.</p></>
        ) : sp.done === "0" ? (
          <><h1 className="h-display text-[26px]">Link not recognised</h1><p className="mt-2 text-stone-500">This unsubscribe link is invalid. If you keep receiving emails, please contact us.</p></>
        ) : sp.token ? (
          <form action={unsubscribe}>
            <input type="hidden" name="token" value={sp.token} />
            <h1 className="h-display text-[26px]">Unsubscribe from news?</h1>
            <p className="mt-2 mb-6 text-stone-500">You&apos;ll stop receiving product news and offers.</p>
            <button className="btn">Unsubscribe</button>
          </form>
        ) : (
          <><h1 className="h-display text-[26px]">Unsubscribe</h1><p className="mt-2 text-stone-500">Use the link at the bottom of any marketing email to unsubscribe.</p></>
        )}
      </div>
    </div>
  );
}
