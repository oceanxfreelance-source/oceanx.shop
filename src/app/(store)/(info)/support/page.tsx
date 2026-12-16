import Link from "next/link";
import type { Metadata } from "next";
import { CreditCard, Download, LifeBuoy, MessageCircle } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Support" };

export default async function SupportPage() {
  const current = await getCurrentUser();
  const cards = [
    { icon: CreditCard, title: "Payments", text: "How bank transfer and verification work.", href: "/faq" },
    { icon: Download, title: "Downloads", text: "Find your files in My Purchases.", href: "/account/purchases" },
    { icon: LifeBuoy, title: "Refunds", text: "When and how we refund.", href: "/refund-policy" },
    { icon: MessageCircle, title: "Talk to us", text: "Replies in English or Dhivehi.", href: current ? "/account/support/new" : "/contact" },
  ];
  return (
    <div className="wrap py-12 sm:py-16">
      <p className="eyebrow">Support</p>
      <h1 className="h-display mt-1 text-[40px]">How can we help?</h1>
      <p className="mt-2 max-w-xl text-[17px] text-stone-600">Most answers are one click away. If not, open a ticket and we&apos;ll get back to you — usually within minutes for simple questions.</p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.title} href={c.href} className="card p-6 hover:border-stone-300">
            <c.icon className="size-6 text-accent" />
            <b className="mt-4 block text-[17px]">{c.title}</b>
            <p className="mt-1 text-[14px] text-stone-500">{c.text}</p>
          </Link>
        ))}
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href={current ? "/account/support/new" : "/contact"} className="btn">Open a support ticket</Link>
        {current && <Link href="/account/support" className="btn-ghost">My tickets</Link>}
      </div>
    </div>
  );
}
