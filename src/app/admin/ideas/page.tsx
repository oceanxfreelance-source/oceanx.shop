import Link from "next/link";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { integrationStatus } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { timeAgo } from "@/lib/utils";
import { PageHeader, Section, Empty, FilterTabs, Notice } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { IdeaDecision, NewIdeaForm, GenerateIdeasButton } from "@/components/admin/idea-forms";

export const metadata: Metadata = { title: "Ideas inbox" };

export default async function IdeasPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const status = (await searchParams).status ?? "proposed";
  let q = createServiceClient()
    .from("product_ideas")
    .select("*, ai_employees!product_ideas_proposed_by_employee_id_fkey(name, designation, avatar_color)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (status !== "all") q = q.eq("status", status);
  const { data: ideas } = await q;
  const ai = integrationStatus().anthropic;
  return (
    <div>
      <PageHeader title="Ideas inbox" subtitle="Leo (marketing), Nova (products) and Mia (sales) send product ideas here. Approve one and the Product Factory builds it; you publish it after review." />
      {!ai && <div className="mb-4"><Notice tone="warn">AI is not configured, so the team can&apos;t propose ideas and approved ideas can&apos;t be built yet. You can still add ideas yourself.</Notice></div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <FilterTabs basePath="/admin/ideas" current={status} options={[["proposed", "New"], ["approved", "Approved"], ["in_production", "In production"], ["built", "Built"], ["rejected", "Rejected"], ["all", "All"]]} />
          {ideas?.length ? (
            <div className="space-y-4">
              {ideas.map((i) => {
                const emp = i.ai_employees as { name: string; designation: string; avatar_color: string } | null;
                return (
                  <article key={i.id} className="card p-5">
                    <div className="mb-2 flex flex-wrap items-center gap-2 text-[12.5px] text-stone-500">
                      <span className="grid size-6 place-items-center rounded-full text-[11px] font-bold text-white" style={{ background: emp?.avatar_color ?? "#0c0a09" }}>{(emp?.name ?? "C")[0]}</span>
                      {emp ? `${emp.name} · ${emp.designation}` : "You"} · {timeAgo(i.created_at)}
                      <span className="ml-auto"><StatusBadge status={i.status} /></span>
                    </div>
                    <h2 className="text-[17px] font-bold">{i.title}</h2>
                    <p className="mt-1.5 text-[14px] whitespace-pre-line text-stone-700">{i.pitch}</p>
                    <dl className="mt-3 grid gap-2 text-[13px] sm:grid-cols-2">
                      {i.target_customer && <div><dt className="text-stone-500">For</dt><dd>{i.target_customer}</dd></div>}
                      {(i.suggested_price_mvr !== null || i.suggested_price_usd !== null) && (
                        <div><dt className="text-stone-500">Suggested price</dt><dd>{i.suggested_price_mvr !== null ? formatMoney(i.suggested_price_mvr, "MVR") : "—"} · {i.suggested_price_usd !== null ? formatMoney(i.suggested_price_usd, "USD") : "—"}</dd></div>
                      )}
                      {i.rationale && <div className="sm:col-span-2"><dt className="text-stone-500">Why (hypothesis, not proven demand)</dt><dd>{i.rationale}</dd></div>}
                      {i.marketing_angle && <div className="sm:col-span-2"><dt className="text-stone-500">Marketing angle</dt><dd>{i.marketing_angle}</dd></div>}
                    </dl>
                    {i.ceo_comment && <p className="mt-3 rounded-lg bg-stone-50 p-2.5 text-[13px]">Your note: {i.ceo_comment}</p>}
                    <div className="mt-4 border-t border-line pt-4">
                      {i.status === "proposed" ? <IdeaDecision ideaId={i.id} /> : i.factory_project_id ? <Link href={`/admin/factory/${i.factory_project_id}`} className="text-[13px] font-semibold underline">Open factory project</Link> : null}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <Empty>No ideas here yet.</Empty>
          )}
        </div>
        <aside className="space-y-4">
          <Section title="Get fresh ideas">
            <p className="mb-3 text-[13.5px] text-stone-600">Leo also proposes ideas automatically every week (adjust in Settings).</p>
            <GenerateIdeasButton disabled={!ai} />
          </Section>
          <Section title="Add your own idea"><NewIdeaForm /></Section>
        </aside>
      </div>
    </div>
  );
}
