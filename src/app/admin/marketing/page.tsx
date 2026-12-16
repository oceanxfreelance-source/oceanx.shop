import Link from "next/link";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { integrationStatus } from "@/lib/env";
import { timeAgo } from "@/lib/utils";
import { PageHeader, Section, Empty, FilterTabs } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { CampaignForm } from "@/components/admin/campaign-form";
import { briefLeoAction } from "./actions";

export const metadata: Metadata = { title: "Marketing" };

export default async function Marketing({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const status = (await searchParams).status ?? "";
  const supabase = createServiceClient();
  let q = supabase.from("marketing_campaigns").select("id, title, campaign_type, channel, status, updated_at, ai_employees!marketing_campaigns_created_by_employee_id_fkey(name)").order("updated_at", { ascending: false }).limit(100);
  if (status) q = q.eq("status", status);
  const [{ data }, { data: products }, { count: subs }] = await Promise.all([
    q,
    supabase.from("products").select("id, name").eq("status", "published").order("name"),
    supabase.from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("status", "subscribed"),
  ]);
  return (
    <div>
      <PageHeader title="Marketing" subtitle={`Leo drafts; you approve. Approved email campaigns are sent to ${subs ?? 0} subscribers through your email provider. Social posts are never auto-posted — post them yourself, then mark them posted.`} />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div>
          <FilterTabs basePath="/admin/marketing" current={status} options={[["", "All"], ["draft", "Drafts"], ["awaiting_approval", "Awaiting approval"], ["approved", "Approved"], ["published", "Published"], ["rejected", "Rejected"]]} />
          {data?.length ? (
            <div className="card divide-y divide-line">{data.map((c) => (
              <Link key={c.id} href={`/admin/marketing/${c.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3.5 hover:bg-stone-50">
                <span className="chip bg-stone-100">{c.channel}</span>
                <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold">{c.title}</span>
                <small className="text-stone-400">{(c.ai_employees as { name: string } | null)?.name ?? "You"} · {timeAgo(c.updated_at)}</small>
                <StatusBadge status={c.status} />
              </Link>
            ))}</div>
          ) : <Empty>No campaigns yet.</Empty>}
        </div>
        <aside className="space-y-4">
          <Section title="Brief Leo">
            <ActionForm action={briefLeoAction} reset>
              <textarea name="brief" rows={3} required className="input" placeholder="e.g. Three Instagram posts launching the Guesthouse Tracker for Maldivian guesthouse owners, one in Dhivehi." aria-label="Brief" />
              <SubmitButton className="btn-accent btn-sm" disabled={!integrationStatus().anthropic} pendingText="Sending…">Send brief</SubmitButton>
            </ActionForm>
          </Section>
          <Section title="Write a draft yourself"><CampaignForm products={products ?? []} /></Section>
        </aside>
      </div>
    </div>
  );
}
