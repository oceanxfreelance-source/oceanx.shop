import Link from "next/link";
import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import { timeAgo } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = { title: "Support" };

export default async function SupportListPage() {
  const { user } = await requireUser("/account/support");
  const { data: tickets } = await createServiceClient().from("support_tickets").select("id, ticket_number, subject, status, updated_at").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(100);
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="h-display text-[30px]">Support</h1><p className="text-stone-500">Ask us anything — in English or Dhivehi.</p></div>
        <Link href="/account/support/new" className="btn"><Plus className="size-4" />New ticket</Link>
      </div>
      {tickets?.length ? (
        <div className="card divide-y divide-line">
          {tickets.map((t) => (
            <Link key={t.id} href={`/account/support/${t.id}`} className="flex flex-wrap items-center gap-3 px-5 py-4 hover:bg-stone-50">
              <span className="w-20 text-[13px] text-stone-500">{t.ticket_number}</span>
              <b className="min-w-0 flex-1 truncate text-[14.5px]">{t.subject}</b>
              <small className="text-stone-500">{timeAgo(t.updated_at)}</small>
              <StatusBadge status={t.status} />
            </Link>
          ))}
        </div>
      ) : (
        <div className="card p-10 text-center text-stone-500">No tickets yet. Need help? <Link href="/account/support/new" className="font-semibold text-ink underline">Open a ticket</Link> or read the <Link href="/faq" className="underline">FAQ</Link>.</div>
      )}
    </div>
  );
}
