import { formatMoney, type Currency } from "@/lib/money";

/**
 * One single-series bar chart per currency (MVR and USD are never summed or
 * put on a shared axis). Hover shows the exact day value; a table view is
 * available for screen readers and exact reading.
 */
export function RevenueBars({ series, currency }: { series: { date: string; MVR: number; USD: number }[]; currency: Currency }) {
  const values = series.map((s) => s[currency]);
  const max = Math.max(...values, 0);
  const total = values.reduce((a, b) => a + b, 0);
  const fmtDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return (
    <figure>
      <figcaption className="flex items-baseline justify-between">
        <span className="text-[13px] font-semibold text-stone-500">{currency} revenue · last {series.length} days</span>
        <b className="text-[20px] tracking-tight">{formatMoney(total, currency)}</b>
      </figcaption>
      {max === 0 ? (
        <div className="mt-3 grid h-28 place-items-center rounded-xl bg-stone-50 text-[13px] text-stone-400">No verified {currency} sales in this period</div>
      ) : (
        <div className="mt-3 flex h-28 items-end gap-[2px] border-b border-stone-200" role="img" aria-label={`Daily ${currency} revenue, total ${formatMoney(total, currency)}`}>
          {series.map((s) => {
            const v = s[currency];
            return (
              <div key={s.date} className="group relative flex h-full flex-1 items-end">
                <div className="w-full rounded-t-[4px] bg-accent group-hover:bg-accent-strong" style={{ height: v > 0 ? `${Math.max((v / max) * 100, 3)}%` : "0%" }} />
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-lg bg-ink px-2 py-1 text-[11.5px] whitespace-nowrap text-white group-hover:block">
                  {fmtDay(s.date)} · {formatMoney(v, currency)}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="mt-1 flex justify-between text-[11px] text-stone-400"><span>{fmtDay(series[0].date)}</span><span>{fmtDay(series.at(-1)!.date)}</span></div>
      <details className="mt-2 text-[12px] text-stone-500">
        <summary className="cursor-pointer">Table view</summary>
        <table className="mt-2 w-full">
          <tbody>{series.filter((s) => s[currency] > 0).map((s) => <tr key={s.date}><td>{fmtDay(s.date)}</td><td className="text-right">{formatMoney(s[currency], currency)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
