import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatDateTime } from "@/lib/utils";
import { PageHeader, Empty, Pager } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Audit log" };
const PAGE = 50;

export default async function Audit({ searchParams }: { searchParams: Promise<{ page?: string; entity?: string; action?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  let q = createServiceClient().from("audit_logs").select("id, actor_type, actor_label, action, entity_type, entity_id, before_data, after_data, created_at, actor:profiles!audit_logs_actor_id_fkey(full_name, email)").order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE);
  if (sp.entity) q = q.eq("entity_type", sp.entity);
  if (sp.action) q = q.ilike("action", `${sp.action.replace(/[%_]/g, "")}%`);
  const { data } = await q;
  const rows = (data ?? []).slice(0, PAGE);
  return (
    <div>
      <PageHeader title="Audit log" subtitle="Append-only record of every privileged change, by people and AI employees. Entries can't be edited or deleted." />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="action" defaultValue={sp.action} placeholder="Action starts with… (e.g. payment)" className="input max-w-xs" aria-label="Action" />
        <input name="entity" defaultValue={sp.entity} placeholder="Entity type (e.g. order)" className="input max-w-xs" aria-label="Entity type" />
        <button className="btn-ghost btn-sm">Filter</button>
      </form>
      {rows.length ? (
        <div className="card divide-y divide-stone-100">
          {rows.map((a) => {
            const actor = a.actor as { full_name: string | null; email: string } | null;
            return (
              <details key={a.id} className="group px-5 py-3">
                <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="w-40 shrink-0 text-[12.5px] text-stone-500">{formatDateTime(a.created_at)}</span>
                  <b className="font-mono text-[13px]">{a.action}</b>
                  <span className="text-[13px] text-stone-600">{a.entity_type}{a.entity_id ? ` · ${a.entity_id.slice(0, 12)}` : ""}</span>
                  <span className="ml-auto text-[12.5px] text-stone-500">{a.actor_type === "user" ? (actor?.full_name || actor?.email || "user") : `${a.actor_type}${a.actor_label ? `: ${a.actor_label}` : ""}`}</span>
                </summary>
                {(a.before_data != null || a.after_data != null) && (
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {[["Before", a.before_data], ["After", a.after_data]].map(([l, v]) => (
                      <div key={l as string}><p className="mb-1 text-[11px] font-semibold uppercase text-stone-400">{l as string}</p><pre className="max-h-64 overflow-auto rounded-lg bg-stone-50 p-3 text-[11.5px]">{v == null ? "—" : JSON.stringify(v, null, 2)}</pre></div>
                    ))}
                  </div>
                )}
              </details>
            );
          })}
        </div>
      ) : <Empty>No audit entries match.</Empty>}
      <Pager page={page} hasMore={(data?.length ?? 0) > PAGE} basePath="/admin/audit" params={{ entity: sp.entity, action: sp.action }} />
    </div>
  );
}
