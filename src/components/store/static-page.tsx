export function StaticPage({ eyebrow, title, intro, children, updated }: { eyebrow?: string; title: string; intro?: string; children: React.ReactNode; updated?: string }) {
  return (
    <div className="wrap max-w-3xl py-12 sm:py-16">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 className="h-display mt-1 text-[36px] sm:text-[44px]">{title}</h1>
      {intro && <p className="mt-3 text-[17px] leading-relaxed text-stone-600">{intro}</p>}
      {updated && <p className="mt-2 text-[13px] text-stone-400">Last updated {updated}</p>}
      <div className="prose-ox mt-8">{children}</div>
    </div>
  );
}

export function ContactLine({ email, whatsapp }: { email: string | null; whatsapp: string | null }) {
  return (
    <>
      Contact us through the <a href="/contact">contact form</a>
      {email ? <>, by email at <a href={`mailto:${email}`}>{email}</a></> : null}
      {whatsapp ? <> or on WhatsApp at {whatsapp}</> : null}.
    </>
  );
}
