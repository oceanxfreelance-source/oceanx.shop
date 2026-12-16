import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatMoney, type Currency } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { PageHeader, Section, Empty } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { createDiscountAction, toggleDiscountAction } from "./actions";

export const metadata: Metadata = { title: "Discounts" };

export default async function Discounts() {
  const { data } = await createServiceClient().from("discount_codes").select("*").order("created_at", { ascending: false });
  return (
    <div>
      <PageHeader title="Discount codes" subtitle="Percentage codes work in both currencies; fixed-amount codes apply only to orders in their currency." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {data?.length ? (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>Code</th><th>Discount</th><th>Used</th><th>Valid</th><th /></tr></thead>
              <tbody>{data.map((d) => (
                <tr key={d.id} className={d.is_active ? "" : "opacity-50"}>
                  <td><b>{d.code}</b>{d.description && <small className="block text-stone-500">{d.description}</small>}</td>
                  <td>{d.discount_type === "percent" ? `${Number(d.value)}%` : formatMoney(d.value, d.currency as Currency)}{d.min_order_amount ? <small className="block text-stone-500">min {d.min_order_amount}</small> : null}</td>
                  <td>{d.uses_count}{d.max_uses ? ` / ${d.max_uses}` : ""}</td>
                  <td className="text-[13px]">{d.starts_at ? formatDate(d.starts_at) : "now"} → {d.ends_at ? formatDate(d.ends_at) : "no end"}</td>
                  <td><ActionForm action={toggleDiscountAction}><input type="hidden" name="id" value={d.id} /><input type="hidden" name="active" value={d.is_active ? "0" : "1"} /><SubmitButton className="btn-ghost btn-sm">{d.is_active ? "Disable" : "Enable"}</SubmitButton></ActionForm></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <Empty>No discount codes yet.</Empty>}
        <Section title="New code">
          <ActionForm action={createDiscountAction} reset>
            <input name="code" required placeholder="CODE" className="input uppercase" aria-label="Code" />
            <input name="description" placeholder="Description (internal)" className="input" aria-label="Description" />
            <div className="grid grid-cols-2 gap-2">
              <select name="discount_type" className="input" aria-label="Type"><option value="percent">Percent</option><option value="fixed">Fixed amount</option></select>
              <input name="value" type="number" step="0.01" min="0.01" required placeholder="Value" className="input" aria-label="Value" />
              <select name="currency" className="input" aria-label="Currency"><option value="">Any (percent)</option><option>MVR</option><option>USD</option></select>
              <input name="min_order_amount" type="number" step="0.01" min="0" placeholder="Min order" className="input" aria-label="Minimum order" />
              <input name="max_uses" type="number" min="1" placeholder="Max uses" className="input" aria-label="Max uses" />
              <input name="per_customer_limit" type="number" min="1" placeholder="Per customer" className="input" aria-label="Per customer" />
              <input name="starts_at" type="date" className="input" aria-label="Starts" />
              <input name="ends_at" type="date" className="input" aria-label="Ends" />
            </div>
            <SubmitButton className="btn btn-sm" pendingText="Creating…">Create code</SubmitButton>
          </ActionForm>
        </Section>
      </div>
    </div>
  );
}
