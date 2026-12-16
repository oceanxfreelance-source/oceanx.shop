"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  ["/account", "Overview"],
  ["/account/purchases", "My purchases"],
  ["/account/downloads", "Download history"],
  ["/account/orders", "Orders"],
  ["/account/support", "Support"],
  ["/account/settings", "Settings"],
] as const;

export function AccountNav() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Account">
      {LINKS.map(([href, label]) => {
        const active = href === "/account" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} className={cn("rounded-xl px-3.5 py-2.5 text-[14px] whitespace-nowrap", active ? "bg-ink font-semibold text-white" : "text-stone-600 hover:bg-stone-100")}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
