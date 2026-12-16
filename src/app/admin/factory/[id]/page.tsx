import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatDateTime } from "@/lib/utils";
import { PageHeader, Section, Notice } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { AutoRefresh } from "@/components/ui/auto-refresh";
import { ProductReviewPanel } from "@/components/admin/product-review-panel";
import { factoryControlAction } from "../actions";

export const metadata: Metadata = { title: "Factory project" };

export default async function FactoryProject({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = createServiceClient();
  const { data: p } = await supabase.from("factory_projects").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const { data: approval } = p.product_id ? await supabase.from("ai_approvals").select("id, approval_number, status").eq("target_id", p.product_id).eq("action_type", "publish_product").order("created_at", { ascending: false }).limit(1).maybeSingle() : { data: null };
  const log = (Array.isArray(p.stage_log) ? p.stage_log : []) as { status: string; note: string; at: string }[];
  const busy = ["queued", "planning", "generating", "quality_check", "revising"].includes(p.status);
  const spec = p.spec as { product?: { name?: string; target_customer?: string } } | null;
  return (
    <div className="space-y-6">
      <PageHeader back={{ href: "/admin/factory", label: "Product Factory" }} title={spec?.product?.name ?? "New product"} subtitle={`Revision ${p.revision} · started ${formatDateTime(p.created_at)}`} actions={<StatusBadge status={p.status} />} />
      {p.error && <Notice tone="error">{p.error}</Notice>}
      {approval && <Notice tone={approval.status === "pending" ? "warn" : "info"}>Approval <Link href={`/admin/approvals/${approval.id}`} className="font-semibold underline">{approval.approval_number}</Link> is {approval.status.replace("_", " ")}.</Notice>}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Section title="Brief"><p className="text-[14px] whitespace-pre-line text-stone-700">{p.idea}</p></Section>
          {p.product_id && <ProductReviewPanel productId={p.product_id} />}
        </div>
        <aside className="space-y-4">
          <Section title="Progress">
            <ol className="space-y-2.5 text-[13px]">
              {log.map((l, i) => (
                <li key={i} className="border-l-2 border-accent pl-3"><b className="capitalize">{l.status.replace("_", " ")}</b> <span className="text-stone-400">{formatDateTime(l.at)}</span><p className="text-stone-600">{l.note}</p></li>
              ))}
            </ol>
          </Section>
          {(p.status === "failed" || busy) && (
            <Section title="Control">
              <ActionForm action={factoryControlAction}>
                <input type="hidden" name="projectId" value={p.id} />
                <div className="flex gap-2">
                  {p.status === "failed" && <SubmitButton name="op" value="retry" className="btn btn-sm">Retry</SubmitButton>}
                  <SubmitButton name="op" value="cancel" className="btn-ghost btn-sm">Cancel</SubmitButton>
                </div>
              </ActionForm>
            </Section>
          )}
          {p.root_task_id && <Link href={`/admin/tasks/${p.root_task_id}`} className="btn-ghost btn-sm w-full">AI task & activity</Link>}
        </aside>
      </div>
      {busy && <AutoRefresh seconds={6} />}
    </div>
  );
}
