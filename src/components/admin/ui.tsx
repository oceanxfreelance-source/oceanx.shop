import Link from "next/link";
import { cn } from "@/lib/utils";

export function PageHeader({ title, subtitle, actions, back }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-7">
      {back && <Link href={back.href} className="text-[13px] text-stone-500 hover:text-ink">← {back.label}</Link>}
      <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-[-0.03em]">{title}</h1>
          {subtitle && <p className="mt-0.5 text-[14px] text-stone-500">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Stat({ label, value, sub, href, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; href?: string; tone?: "warn" }) {
  const body = (
    <>
      <span className="text-[12.5px] font-medium text-stone-500">{label}</span>
      <b className={cn("mt-1.5 block text-[24px] tracking-tight", tone === "warn" && "text-amber-700")}>{value}</b>
      {sub && <span className="mt-0.5 block text-[12.5px] text-stone-500">{sub}</span>}
    </>
  );
  return href ? <Link href={href} className="card block p-5 hover:border-stone-300">{body}</Link> : <div className="card p-5">{body}</div>;
}

export function Section({ title, actions, children, className }: { title?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("card p-5", className)}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-[15.5px] font-bold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-dashed border-stone-300 p-8 text-center text-[14px] text-stone-500">{children}</div>;
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "error" | "ok"; children: React.ReactNode }) {
  const cls = { info: "border-sky-200 bg-sky-50 text-sky-900", warn: "border-amber-200 bg-amber-50 text-amber-900", error: "border-red-200 bg-red-50 text-red-800", ok: "border-green-200 bg-green-50 text-green-800" }[tone];
  return <div className={cn("rounded-xl border px-4 py-3 text-[13.5px]", cls)}>{children}</div>;
}

export function Pager({ page, hasMore, basePath, params }: { page: number; hasMore: boolean; basePath: string; params: Record<string, string | undefined> }) {
  const href = (p: number) => {
    const sp = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
    sp.set("page", String(p));
    return `${basePath}?${sp}`;
  };
  if (page <= 1 && !hasMore) return null;
  return (
    <div className="mt-4 flex justify-end gap-2">
      {page > 1 && <Link href={href(page - 1)} className="btn-ghost btn-sm">Previous</Link>}
      {hasMore && <Link href={href(page + 1)} className="btn-ghost btn-sm">Next</Link>}
    </div>
  );
}

export function FilterTabs({ current, options, basePath, param = "status" }: { current: string; options: [string, string][]; basePath: string; param?: string }) {
  return (
    <div className="mb-4 flex flex-wrap gap-1.5">
      {options.map(([value, label]) => (
        <Link key={value} href={value ? `${basePath}?${param}=${value}` : basePath} className={cn("rounded-full px-3 py-1.5 text-[13px]", current === value ? "bg-ink font-semibold text-white" : "bg-white text-stone-600 ring-1 ring-line hover:ring-stone-300")}>
          {label}
        </Link>
      ))}
    </div>
  );
}
