export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="wrap grid place-items-center py-14 sm:py-20">
      <div className="w-full max-w-[420px]">
        <div className="card p-7 sm:p-8">
          <h1 className="h-display text-[28px]">{title}</h1>
          {subtitle && <p className="mt-1.5 mb-6 text-[14.5px] text-stone-500">{subtitle}</p>}
          {children}
        </div>
        {footer && <p className="mt-5 text-center text-[14px] text-stone-500">{footer}</p>}
      </div>
    </div>
  );
}
