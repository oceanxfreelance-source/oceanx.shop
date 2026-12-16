import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatDateTime } from "@/lib/utils";
import { PageHeader, Section, Notice } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { Markdown } from "@/components/ui/markdown";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { CampaignForm } from "@/components/admin/campaign-form";
import { markPostedAction, submitCampaignAction } from "../actions";

export const metadata: Metadata = { title: "Campaign" };

export default async function Campaign({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = createServiceClient();
  const [{ data: c }, { data: products }, { data: emails }] = await Promise.all([
    supabase.from("marketing_campaigns").select("*").eq("id", id).maybeSingle(),
    supabase.from("products").select("id, name").eq("status", "published").order("name"),
    supabase.from("email_logs").select("status").eq("campaign_id", id),
  ]);
  if (!c) notFound();
  const editable = ["draft", "rejected", "failed"].includes(c.status);
  const result = c.publish_result as { message?: string; url?: string } | null;
  const tally = (emails ?? []).reduce<Record<string, number>>((a, e) => ({ ...a, [e.status]: (a[e.status] ?? 0) + 1 }), {});
  return (
    <div className="space-y-6">
      <PageHeader back={{ href: "/admin/marketing", label: "Marketing" }} title={c.title} subtitle={`${c.campaign_type.replace("_", " ")} · ${c.channel}${c.scheduled_for ? ` · scheduled ${formatDateTime(c.scheduled_for)}` : ""}`} actions={<StatusBadge status={c.status} />} />
      {result?.message && <Notice>{result.message}</Notice>}
      {Object.keys(tally).length > 0 && <Notice>Email delivery: {Object.entries(tally).map(([k, v]) => `${v} ${k.replace("_", " ")}`).join(" · ")} (from provider confirmations).</Notice>}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Section title="Preview"><Markdown text={c.content} />{c.content_dv && <p className="dv mt-4 rounded-xl bg-stone-50 p-4 text-[15px] whitespace-pre-line">{c.content_dv}</p>}</Section>
          {editable && <Section title="Edit"><CampaignForm c={c} products={products ?? []} /></Section>}
        </div>
        <aside className="space-y-4">
          {editable && <Section title="Ready?"><ActionForm action={submitCampaignAction}><input type="hidden" name="id" value={c.id} /><SubmitButton className="btn-accent btn-sm" pendingText="Sending…">Submit for approval</SubmitButton></ActionForm></Section>}
          {c.status === "approved" && c.channel !== "email" && (
            <Section title="Posted it?">
              <ActionForm action={markPostedAction}><input type="hidden" name="id" value={c.id} /><input name="url" type="url" placeholder="Link to the post (optional)" className="input" aria-label="Post URL" /><SubmitButton className="btn btn-sm" pendingText="Saving…">Mark as posted</SubmitButton></ActionForm>
            </Section>
          )}
          {result?.url && <a href={result.url} target="_blank" rel="noreferrer" className="btn-ghost btn-sm w-full">Open post</a>}
          {c.task_id && <a href={`/admin/tasks/${c.task_id}`} className="btn-ghost btn-sm w-full">Leo&apos;s task</a>}
        </aside>
      </div>
    </div>
  );
}
