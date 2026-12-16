import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { getSetting } from "@/lib/settings";

export async function StoreFooter() {
  const info = await getSetting("store.info");
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto border-t border-line pt-14 pb-9 text-[14px] text-stone-500">
      <div className="wrap">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <Logo />
            <p className="mt-3.5 max-w-[300px] leading-relaxed">{info.tagline}</p>
            {info.support_email && <p className="mt-3">{info.support_email}</p>}
            {info.whatsapp && <p>WhatsApp: {info.whatsapp}</p>}
          </div>
          <FooterCol title="Shop" links={[["/products", "All products"], ["/categories", "Categories"], ["/products?type=bundles", "Bundles"], ["/products?type=free", "Free products"]]} />
          <FooterCol title="Help" links={[["/support", "Support"], ["/faq", "FAQ"], ["/contact", "Contact"], ["/account/purchases", "My purchases"]]} />
          <FooterCol title="Company" links={[["/about", "About"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["/refund-policy", "Refund policy"]]} />
        </div>
        <div className="mt-11 flex flex-col justify-between gap-2 border-t border-line pt-5 text-[12.5px] sm:flex-row">
          <span>© {year} {info.name}{info.business_registration ? ` · Reg. ${info.business_registration}` : ""}</span>
          <span>Prices in MVR and USD · No currency conversion applied</span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h5 className="mb-3.5 text-[13px] font-semibold text-ink">{title}</h5>
      <ul className="space-y-2.5">{links.map(([href, label]) => <li key={href}><Link href={href} className="hover:text-ink">{label}</Link></li>)}</ul>
    </div>
  );
}
