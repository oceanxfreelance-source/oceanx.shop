import type { Metadata } from "next";
import { getFinancialReport, getSalesRanking, periodRange, type Period } from "@/lib/analytics/metrics";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { PageHeader, Section, Stat, Empty, FilterTabs, Notice } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { addExpenseAction, addRateAction, deleteExpenseAction } from "./actions";

export const metadata: Metadata = { title: "Finance" };
const PERIODS: [Period, string][] = [["month", "This month"], ["last_month", "Last month"], ["30d", "30 days"], ["year", "This year"], ["all", "All time"]];

export default async function Finance({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const sp = await searchParams;
  const period = (PERIODS.find(([p]) => p === sp.period)?.[0] ?? "month") as Period;
  const range = periodRange(period);
  const [r, ranking, { data: expenses }] = await Promise.all([
    getFinancialReport(range.from, range.to),
    getSalesRanking(range.from, range.to, 10),
    (() => { let q = createServiceClient().from("expenses").select("*").order("expense_date", { ascending: false }).limit(100); if (range.from) q = q.gte("expense_date", range.from.toISOString().slice(0, 10)); return q; })(),
  ]);
  const row = (label: string, mvr: number, usd: number, neg = false) => (
    <tr><td>{label}</td><td className="text-right">{neg && mvr ? "−" : ""}{formatMoney(mvr, "MVR")}</td><td className="text-right">{neg && usd ? "−" : ""}{formatMoney(usd, "USD")}</td></tr>
  );
  return (
    <div className="space-y-6">
      <PageHeader title="Finance" subtitle="From verified payments, refunds, recorded expenses and measured AI usage. MVR and USD are kept separate." />
      <FilterTabs basePath="/admin/finance" param="period" current={period} options={PERIODS} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Net revenue MVR" value={formatMoney(r.revenue.net.MVR, "MVR")} sub={`${r.revenue.salesCount} sales in period`} />
        <Stat label="Net revenue USD" value={formatMoney(r.revenue.net.USD, "USD")} />
        <Stat label="Net profit MVR" value={formatMoney(r.netProfit.MVR, "MVR")} />
        <Stat label="Net profit USD" value={formatMoney(r.netProfit.USD, "USD")} sub={`after US$${r.aiCosts.costUsd.toFixed(2)} AI usage`} />
      </div>
      {r.combined ? (
        <Notice>Combined net profit ≈ <b>{formatMoney(r.combined.netProfit, "MVR")}</b> using your recorded rate 1 USD = {r.combined.rate} MVR ({r.combined.source}, {formatDate(r.combined.rateDate)}). For reference only.</Notice>
      ) : <Notice>No exchange rate recorded, so no combined total is shown. Record one below if you want it.</Notice>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Profit & loss">
          <table className="table">
            <thead><tr><th /><th className="text-right">MVR</th><th className="text-right">USD</th></tr></thead>
            <tbody>
              {row("Gross sales", r.revenue.gross.MVR, r.revenue.gross.USD)}
              {row("Discounts given (info)", r.revenue.discounts.MVR, r.revenue.discounts.USD)}
              {row("Refunds", r.revenue.refunds.MVR, r.revenue.refunds.USD, true)}
              {row("Expenses", r.expenses.total.MVR, r.expenses.total.USD, true)}
              <tr><td>AI usage (measured)</td><td className="text-right text-stone-400">—</td><td className="text-right">{r.aiCosts.costUsd ? "−" : ""}{formatMoney(r.aiCosts.costUsd, "USD")}</td></tr>
              <tr className="font-bold">{[<td key="l">Net profit</td>, <td key="m" className="text-right">{formatMoney(r.netProfit.MVR, "MVR")}</td>, <td key="u" className="text-right">{formatMoney(r.netProfit.USD, "USD")}</td>]}</tr>
            </tbody>
          </table>
          <p className="mt-3 text-[12px] text-stone-500">Orders in period: {r.orders.total}. Awaiting payment: {formatMoney(r.orders.pendingValue.MVR, "MVR")} · {formatMoney(r.orders.pendingValue.USD, "USD")}. AI: {r.aiCosts.calls} calls, {r.aiCosts.failedCalls} failed.</p>
        </Section>
        <Section title="Best sellers">
          {ranking.length ? (
            <table className="table"><thead><tr><th>Product</th><th>Units</th><th className="text-right">MVR</th><th className="text-right">USD</th></tr></thead>
              <tbody>{ranking.map((p) => <tr key={p.productId}><td>{p.name}</td><td>{p.units}</td><td className="text-right">{formatMoney(p.revenue.MVR, "MVR")}</td><td className="text-right">{formatMoney(p.revenue.USD, "USD")}</td></tr>)}</tbody>
            </table>
          ) : <Empty>No paid sales in this period.</Empty>}
        </Section>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Section title="Expenses">
          {expenses?.length ? (
            <table className="table"><tbody>{expenses.map((e) => (
              <tr key={e.id}><td className="whitespace-nowrap">{formatDate(e.expense_date)}</td><td>{e.description}<small className="block text-stone-500">{e.category}{e.vendor ? ` · ${e.vendor}` : ""}</small></td><td className="text-right whitespace-nowrap">{formatMoney(e.amount, e.currency as "MVR")}</td>
                <td><ActionForm action={deleteExpenseAction} confirm="Delete this expense?"><input type="hidden" name="id" value={e.id} /><SubmitButton className="text-[12px] text-stone-400 hover:text-red-600">Delete</SubmitButton></ActionForm></td></tr>
            ))}</tbody></table>
          ) : <Empty>No expenses recorded in this period.</Empty>}
        </Section>
        <div className="space-y-4">
          <Section title="Record expense">
            <ActionForm action={addExpenseAction} reset>
              <input name="description" required placeholder="Description" className="input" aria-label="Description" />
              <div className="grid grid-cols-2 gap-2">
                <select name="category" className="input" aria-label="Category"><option value="hosting">Hosting</option><option value="software">Software</option><option value="marketing">Marketing</option><option value="payment_fees">Payment fees</option><option value="ai">AI (subscriptions)</option><option value="other">Other</option></select>
                <input name="vendor" placeholder="Vendor" className="input" aria-label="Vendor" />
                <select name="currency" className="input" aria-label="Currency"><option>MVR</option><option>USD</option></select>
                <input name="amount" type="number" step="0.01" min="0" required placeholder="Amount" className="input" aria-label="Amount" />
              </div>
              <input name="expense_date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="input" aria-label="Date" />
              <SubmitButton className="btn btn-sm" pendingText="Saving…">Add expense</SubmitButton>
              <p className="text-[11.5px] text-stone-500">AI API usage is tracked automatically — don&apos;t add it here.</p>
            </ActionForm>
          </Section>
          <Section title="Exchange rate (optional)">
            <ActionForm action={addRateAction} reset>
              <div className="flex items-center gap-2 text-[14px]">1 USD = <input name="rate" type="number" step="0.0001" min="0.0001" required className="input w-28" aria-label="MVR per USD" /> MVR</div>
              <input name="effective_date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="input" aria-label="Effective date" />
              <input name="source" required placeholder="Source (e.g. Bank of Maldives buy rate)" className="input" aria-label="Source" />
              <SubmitButton className="btn btn-sm" pendingText="Saving…">Record rate</SubmitButton>
            </ActionForm>
          </Section>
        </div>
      </div>
    </div>
  );
}
