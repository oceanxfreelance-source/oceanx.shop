"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity, BadgeCheck, Bot, Boxes, ClipboardList, CreditCard, Factory, FileClock, Home, LayoutDashboard, Lightbulb,
  LifeBuoy, Mail, Megaphone, Menu, MessagesSquare, Percent, Settings, ShoppingBag, Tags, Users, Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/ui/logo";

const GROUPS: { title: string; items: [string, string, React.ComponentType<{ className?: string }>, string?][] }[] = [
  { title: "Overview", items: [["/admin", "Dashboard", LayoutDashboard], ["/admin/approvals", "Approvals", BadgeCheck, "approvals"], ["/admin/ideas", "Ideas inbox", Lightbulb, "ideas"]] },
  { title: "AI company", items: [["/admin/ai", "AI Headquarters", Bot], ["/admin/meetings", "Meetings", MessagesSquare], ["/admin/tasks", "Tasks", ClipboardList], ["/admin/factory", "Product Factory", Factory]] },
  { title: "Catalogue", items: [["/admin/products", "Products", Boxes], ["/admin/categories", "Categories", Tags], ["/admin/homepage", "Homepage", Home]] },
  { title: "Sales", items: [["/admin/orders", "Orders", ShoppingBag], ["/admin/payments", "Payments", CreditCard, "payments"], ["/admin/customers", "Customers", Users], ["/admin/discounts", "Discounts", Percent]] },
  { title: "Customers & growth", items: [["/admin/support", "Support", LifeBuoy, "support"], ["/admin/marketing", "Marketing", Megaphone], ["/admin/emails", "Email logs", Mail]] },
  { title: "Business", items: [["/admin/finance", "Finance", Wallet], ["/admin/health", "System health", Activity], ["/admin/audit", "Audit log", FileClock], ["/admin/settings", "Settings", Settings]] },
];

export function AdminSidebar({ counts, user }: { counts: Record<string, number>; user: { name: string; role: string } }) {
  const path = usePathname();
  const nav = (
    <nav className="space-y-5 px-3 pb-6">
      {GROUPS.map((g) => (
        <div key={g.title}>
          <p className="px-3 pb-1.5 text-[10.5px] font-bold tracking-[.12em] text-stone-500 uppercase">{g.title}</p>
          {g.items.map(([href, label, Icon, countKey]) => {
            const active = href === "/admin" ? path === href : path.startsWith(href);
            const n = countKey ? counts[countKey] ?? 0 : 0;
            return (
              <Link key={href} href={href} className={cn("flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px]", active ? "bg-white/10 font-semibold text-white" : "text-stone-400 hover:bg-white/5 hover:text-white")}>
                <Icon className="size-4" />
                <span className="flex-1">{label}</span>
                {n > 0 && <span className="rounded-full bg-accent px-1.5 text-[11px] font-bold text-white">{n}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-[248px] flex-col overflow-y-auto bg-[#0c0a09] lg:flex">
        <div className="px-6 py-5"><Logo dark href="/admin" /></div>
        {nav}
        <div className="mt-auto border-t border-white/10 px-6 py-4 text-[12.5px] text-stone-400">
          <b className="block text-white">{user.name}</b>
          {user.role === "owner" ? "CEO · Owner" : "Administrator"} · <Link href="/" className="underline">View store</Link>
        </div>
      </aside>
      <details className="sticky top-0 z-30 bg-[#0c0a09] lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3"><Logo dark href="/admin" /><Menu className="size-5 text-white" /></summary>
        <div className="max-h-[75vh] overflow-y-auto">{nav}</div>
      </details>
    </>
  );
}

