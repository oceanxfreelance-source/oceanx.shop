import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatDateTime } from "@/lib/utils";
import { formatMoney } from "@/lib/money";
import { PageHeader, Section, Notice } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { Markdown } from "@/components/ui/markdown";
import { DecisionForm } from "@/components/admin/decision-form";
import { ProductReviewPanel } from "@/components/admin/product-review-panel";
import { ACTION_LABELS } from "@/components/admin/labels";

export const metadata: Metadata = { title: "Approval" };

export default async function ApprovalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = createServiceClient();
  const { data: a } = await supabase
    .from("ai_approvals")
    .select("*, ai_employees!ai_approvals_requested_by_employee_id_fkey(name, designation), decider:profiles!ai_approvals_decided_by_fkey(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (!a) notFound();
  const payload = (a.payload ?? {}) as Record<string, unknown>;
  const productId = String(payload.product_id ?? (a.target_table === "products" ? a.target_id : "") ?? "");
  const campaignId = String(payload.campaign_id ?? (a.target_table === "marketing_campaigns" ? a.target_id : "") ?? "");
  const { data: campaign } = campaignId ? await supabase.from("marketing_campaigns").select("*").eq("id", campaignId).maybeSingle() : { data: null };
  const result = a.execution_result as { ok?: boolean; message?: string } | null;
  const employee = a.ai_employees as { name: string; designation: string } | null;

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/admin/approvals", label: "Approvals" }}
        title={a.title}
        subtitle={<>{a.approval_number} · {ACTION_LABELS[a.action_type] ?? a.action_type} · requested by {employee ? `${employee.name} (${employee.designation})` : "staff"} · {formatDateTime(a.created_at)}</>}
        actions={<StatusBadge status={a.status} />}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {a.summary && <Section title="Summary"><Markdown text={a.summary} /></Section>}
          {a.action_type === "publish_product" && productId && <ProductReviewPanel productId={productId} />}
          {a.action_type === "change_price" && (
            <Section title="Proposed price change">
              <dl className="grid grid-cols-2 gap-3 text-[14px]">
                {(["price_mvr", "price_usd", "sale_price_mvr", "sale_price_usd"] as const).filter((k) => k in payload).map((k) => (
                  <div key={k} className="rounded-xl border border-line p-3"><dt className="text-stone-500">{k.replace(/_/g, " ").toUpperCase()}</dt><dd className="font-bold">{payload[k] === null ? "—" : formatMoney(Number(payload[k]), k.endsWith("mvr") ? "MVR" : "USD")}</dd></div>
                ))}
              </dl>
              {typeof payload.reason === "string" && <p className="mt-3 text-[14px] text-stone-600">{payload.reason}</p>}
              {productId && <Link href={`/admin/products/${productId}`} className="mt-3 inline-block text-[13px] underline">Open product</Link>}
            </Section>
          )}
          {campaign && (
            <Section title={`Campaign · ${campaign.channel}`}>
              <p className="mb-2 text-[13px] text-stone-500">{campaign.campaign_type}{campaign.scheduled_for ? ` · scheduled ${formatDateTime(campaign.scheduled_for)}` : ""}</p>
              <div className="rounded-xl bg-stone-50 p-4"><Markdown text={campaign.content} /></div>
              {campaign.content_dv && <div className="dv mt-3 rounded-xl bg-stone-50 p-4 text-[15px]">{campaign.content_dv}</div>}
              <Link href={`/admin/marketing/${campaign.id}`} className="mt-3 inline-block text-[13px] underline">Open campaign</Link>
            </Section>
          )}
          {!["publish_product", "change_price"].includes(a.action_type) && !campaign && (
            <Section title="Request details"><pre className="overflow-x-auto rounded-xl bg-stone-50 p-4 text-[12.5px]">{JSON.stringify(payload, null, 2)}</pre></Section>
          )}
        </div>
        <aside className="space-y-4">
          <Section title="Your decision">
            {a.status === "pending" ? (
              <DecisionForm approvalId={a.id} approveLabel={a.action_type === "publish_product" ? "Approve & publish" : "Approve"} />
            ) : (
              <div className="space-y-2 text-[14px]">
                <p><StatusBadge status={a.status} /> by {(a.decider as { full_name: string | null } | null)?.full_name ?? "admin"} · {formatDateTime(a.decided_at)}</p>
                {a.decision_comment && <p className="rounded-xl bg-stone-50 p-3">“{a.decision_comment}”</p>}
                {result?.message && <Notice tone={result.ok === false ? "error" : "ok"}>{result.message}</Notice>}
              </div>
            )}
          </Section>
          {a.task_id && <Link href={`/admin/tasks/${a.task_id}`} className="btn-ghost btn-sm w-full">View the AI task</Link>}
        </aside>
      </div>
    </div>
  );
}
