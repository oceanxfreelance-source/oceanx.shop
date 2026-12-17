import Link from "next/link";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { integrationStatus } from "@/lib/env";
import { timeAgo } from "@/lib/utils";
import { PageHeader, Section, Empty, Notice } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { AutoRefresh } from "@/components/ui/auto-refresh";
import { startFactoryAction } from "./actions";

export const metadata: Metadata = { title: "Product Factory" };

const STEPS = ["Nova plans the product (spec, contents, pricing)", "Real files are generated: XLSX with working formulas, PDF, Word, ZIP", "Ethan runs QA — defects go back to Nova (up to 2 revisions)", "Aria writes the Dhivehi version", "You review and approve — nothing is published automatically"];

export default async function Factory() {
  const { data } = await createServiceClient().from("factory_projects").select("id, idea, status, revision, product_id, updated_at, products(name)").order("updated_at", { ascending: false }).limit(60);
  const busy = data?.some((p) => ["queued", "planning", "generating", "quality_check", "revising"].includes(p.status));
  const ai = integrationStatus().anthropic;
  return (
    <div>
      <PageHeader title="AI Product Factory" subtitle="Turns an idea into a finished, QA-checked digital product with real files." />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div>
          {data?.length ? (
            <div className="card divide-y divide-line">
              {data.map((p) => (
                <Link key={p.id} href={`/admin/factory/${p.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3.5 hover:bg-stone-50">
                  <span className="min-w-0 flex-1"><b className="block truncate text-[14.5px]">{(p.products as { name: string } | null)?.name ?? p.idea.split("\n")[0].slice(0, 100)}</b><small className="text-stone-500">Revision {p.revision} · {timeAgo(p.updated_at)}</small></span>
                  <StatusBadge status={p.status} />
                </Link>
              ))}
            </div>
          ) : <Empty>No factory projects yet. Approve an idea in the Ideas inbox or start one here.</Empty>}
        </div>
        <aside className="space-y-4">
          <Section title="Build a new product">
            {!ai && <div className="mb-3"><Notice tone="warn">Needs an AI key (a free GEMINI_API_KEY works).</Notice></div>}
            <ActionForm action={startFactoryAction}>
              <textarea name="idea" required minLength={10} maxLength={4000} rows={5} className="input" placeholder="e.g. A fishing trip expense & catch log for Maldivian fishing boats: XLSX with trip ledger, fuel and crew costs, monthly profit dashboard + a PDF guide." aria-label="Product idea" />
              <SubmitButton className="btn-accent btn-sm" disabled={!ai} pendingText="Starting…">Start building</SubmitButton>
            </ActionForm>
          </Section>
          <Section title="How it works"><ol className="list-decimal space-y-1.5 pl-5 text-[13px] text-stone-600">{STEPS.map((s) => <li key={s}>{s}</li>)}</ol></Section>
        </aside>
      </div>
      {busy && <AutoRefresh seconds={8} />}
    </div>
  );
}
