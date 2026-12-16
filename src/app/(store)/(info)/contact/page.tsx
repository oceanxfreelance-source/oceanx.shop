import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { ContactForm } from "@/components/account/support-forms";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage() {
  const [current, info] = await Promise.all([getCurrentUser(), getSetting("store.info")]);
  return (
    <div className="wrap max-w-4xl py-12 sm:py-16">
      <p className="eyebrow">Contact</p>
      <h1 className="h-display mt-1 text-[40px]">Get in touch</h1>
      <p className="mt-2 text-[17px] text-stone-600">Questions about a product, payment or download? Send us a message in English or Dhivehi.</p>
      <div className="mt-10 grid gap-8 md:grid-cols-[1fr_260px]">
        <div className="card p-6"><ContactForm defaults={{ name: current?.profile.full_name ?? "", email: current?.profile.email ?? "" }} /></div>
        <aside className="space-y-4 text-[14px] text-stone-600">
          {info.support_email && <div><b className="block text-ink">Email</b><a href={`mailto:${info.support_email}`} className="underline">{info.support_email}</a></div>}
          {info.whatsapp && <div><b className="block text-ink">WhatsApp</b>{info.whatsapp}</div>}
          {info.address && <div><b className="block text-ink">Address</b><span className="whitespace-pre-line">{info.address}</span></div>}
          <div><b className="block text-ink">Response time</b>Simple questions are often answered within minutes. Payment and refund questions are handled by our team during business hours.</div>
        </aside>
      </div>
    </div>
  );
}
