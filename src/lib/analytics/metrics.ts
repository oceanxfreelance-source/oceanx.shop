import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { fromCents, toCents } from "@/lib/money";

export type Period = "today" | "7d" | "30d" | "month" | "last_month" | "year" | "all";

export function periodRange(period: Period, now = new Date()): { from: Date | null; to: Date; label: string } {
  const to = now;
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  switch (period) {
    case "today":
      return { from: startOfDay, to, label: "Today" };
    case "7d":
      return { from: new Date(now.getTime() - 7 * 86400_000), to, label: "Last 7 days" };
    case "30d":
      return { from: new Date(now.getTime() - 30 * 86400_000), to, label: "Last 30 days" };
    case "month":
      return { from: new Date(now.getFullYear(), now.getMonth(), 1), to, label: "This month" };
    case "last_month":
      return {
        from: new Date(now.getFullYear(), now.getMonth() - 1, 1),
        to: new Date(now.getFullYear(), now.getMonth(), 1),
        label: "Last month",
      };
    case "year":
      return { from: new Date(now.getFullYear(), 0, 1), to, label: "This year" };
    case "all":
      return { from: null, to, label: "All time" };
  }
}

type CurrencyTotals = { MVR: number; USD: number };
const zero = (): CurrencyTotals => ({ MVR: 0, USD: 0 });

/** Revenue from revenue_records (written only when a payment is verified / refunded). */
export async function getRevenue(from: Date | null, to: Date) {
  const supabase = createServiceClient();
  let q = supabase.from("revenue_records").select("kind, currency, amount, discount_amount, recorded_at").lt("recorded_at", to.toISOString());
  if (from) q = q.gte("recorded_at", from.toISOString());
  const { data, error } = await q;
  if (error) throw new Error(error.message);

  const gross = zero();
  const refunds = zero();
  const discounts = zero();
  let sales = 0;
  for (const r of data ?? []) {
    const c = r.currency as keyof CurrencyTotals;
    if (r.kind === "sale") {
      gross[c] = fromCents(toCents(gross[c]) + toCents(r.amount));
      discounts[c] = fromCents(toCents(discounts[c]) + toCents(r.discount_amount));
      sales++;
    } else {
      refunds[c] = fromCents(toCents(refunds[c]) + toCents(-r.amount));
    }
  }
  const net = { MVR: fromCents(toCents(gross.MVR) - toCents(refunds.MVR)), USD: fromCents(toCents(gross.USD) - toCents(refunds.USD)) };
  return { gross, refunds, discounts, net, salesCount: sales, records: data ?? [] };
}

export async function getExpenses(from: Date | null, to: Date) {
  const supabase = createServiceClient();
  let q = supabase.from("expenses").select("category, currency, amount, expense_date, source").lt("expense_date", to.toISOString().slice(0, 10));
  if (from) q = q.gte("expense_date", from.toISOString().slice(0, 10));
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const byCategory: Record<string, CurrencyTotals> = {};
  const total = zero();
  for (const e of data ?? []) {
    const c = e.currency as keyof CurrencyTotals;
    byCategory[e.category] ??= zero();
    byCategory[e.category][c] = fromCents(toCents(byCategory[e.category][c]) + toCents(e.amount));
    total[c] = fromCents(toCents(total[c]) + toCents(e.amount));
  }
  return { byCategory, total };
}

/** AI spend recorded per API call (USD). */
export async function getAiCosts(from: Date | null, to: Date) {
  const supabase = createServiceClient();
  let q = supabase.from("ai_usage").select("cost_usd, input_tokens, output_tokens, employee_id, success").lt("created_at", to.toISOString());
  if (from) q = q.gte("created_at", from.toISOString());
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  return {
    costUsd: Number(rows.reduce((s, r) => s + Number(r.cost_usd), 0).toFixed(4)),
    calls: rows.length,
    failedCalls: rows.filter((r) => !r.success).length,
    inputTokens: rows.reduce((s, r) => s + r.input_tokens, 0),
    outputTokens: rows.reduce((s, r) => s + r.output_tokens, 0),
    byEmployee: rows.reduce<Record<string, number>>((acc, r) => {
      const k = r.employee_id ?? "system";
      acc[k] = Number(((acc[k] ?? 0) + Number(r.cost_usd)).toFixed(4));
      return acc;
    }, {}),
  };
}

export async function getLatestExchangeRate() {
  const { data } = await createServiceClient()
    .from("exchange_rates")
    .select("*")
    .order("effective_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

export async function getOrderCounts(from: Date | null, to: Date) {
  const supabase = createServiceClient();
  let q = supabase.from("orders").select("status, payment_status, currency, total").lt("created_at", to.toISOString());
  if (from) q = q.gte("created_at", from.toISOString());
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const byStatus: Record<string, number> = {};
  for (const o of data ?? []) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
  const pendingValue = zero();
  for (const o of data ?? []) {
    if (o.status === "pending_payment" || o.status === "payment_review") {
      const c = o.currency as keyof CurrencyTotals;
      pendingValue[c] = fromCents(toCents(pendingValue[c]) + toCents(o.total));
    }
  }
  return { total: data?.length ?? 0, byStatus, pendingValue };
}

/** Product ranking from paid orders in the window. */
export async function getSalesRanking(from: Date | null, to: Date, limit = 10) {
  const supabase = createServiceClient();
  let q = supabase
    .from("order_items")
    .select("product_id, product_name, sku, quantity, line_total, currency, orders!inner(status, paid_at)")
    .eq("orders.status", "paid")
    .lt("orders.paid_at", to.toISOString());
  if (from) q = q.gte("orders.paid_at", from.toISOString());
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const map = new Map<string, { productId: string; name: string; sku: string; units: number; revenue: CurrencyTotals; orders: number }>();
  for (const item of data ?? []) {
    const row = map.get(item.product_id) ?? { productId: item.product_id, name: item.product_name, sku: item.sku, units: 0, revenue: zero(), orders: 0 };
    row.units += item.quantity;
    row.orders += 1;
    const c = item.currency as keyof CurrencyTotals;
    row.revenue[c] = fromCents(toCents(row.revenue[c]) + toCents(item.line_total));
    map.set(item.product_id, row);
  }
  return [...map.values()].sort((a, b) => b.units - a.units).slice(0, limit);
}

/** Daily paid revenue series for charts (per currency). */
export async function getDailyRevenueSeries(days = 30) {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - (days - 1));
  const { records } = await getRevenue(from, new Date());
  const series: { date: string; MVR: number; USD: number }[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(from);
    d.setDate(from.getDate() + i);
    series.push({ date: d.toISOString().slice(0, 10), MVR: 0, USD: 0 });
  }
  for (const r of records) {
    const key = new Date(r.recorded_at).toISOString().slice(0, 10);
    const point = series.find((s) => s.date === key);
    if (point) {
      const c = r.currency as "MVR" | "USD";
      point[c] = fromCents(toCents(point[c]) + toCents(r.amount));
    }
  }
  return series;
}

export async function getFinancialReport(from: Date | null, to: Date) {
  const [revenue, expenses, ai, rate, orders] = await Promise.all([
    getRevenue(from, to),
    getExpenses(from, to),
    getAiCosts(from, to),
    getLatestExchangeRate(),
    getOrderCounts(from, to),
  ]);

  // AI API usage (USD) is tracked automatically per call in ai_usage and is
  // always subtracted once. The manual "ai" expense category is reserved for
  // other AI costs (e.g. subscriptions), so nothing is double counted.
  const netProfit = {
    MVR: fromCents(toCents(revenue.net.MVR) - toCents(expenses.total.MVR)),
    USD: Number((revenue.net.USD - expenses.total.USD - ai.costUsd).toFixed(2)),
  };

  let combined: null | { currency: "MVR"; netProfit: number; rate: number; rateDate: string; source: string } = null;
  if (rate && rate.base_currency === "USD" && rate.quote_currency === "MVR") {
    combined = {
      currency: "MVR",
      netProfit: Number((netProfit.MVR + netProfit.USD * Number(rate.rate)).toFixed(2)),
      rate: Number(rate.rate),
      rateDate: rate.effective_date,
      source: rate.source,
    };
  }

  return {
    revenue,
    expenses,
    aiCosts: ai,
    orders,
    netProfit,
    combined,
    note: "MVR and USD are reported separately. Combined figures use only an owner-recorded exchange rate.",
  };
}
