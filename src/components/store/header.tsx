import Link from "next/link";
import { Menu, Search, ShoppingBag, User } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { getCurrentUser, isAdminRole } from "@/lib/auth";
import { getCartProductIds } from "@/lib/store/cart";
import { getCurrency } from "@/lib/store/catalog";
import { setCurrencyAction } from "@/app/(store)/actions";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/products", label: "Products" },
  { href: "/categories", label: "Categories" },
  { href: "/products?type=bundles", label: "Bundles" },
  { href: "/support", label: "Support" },
];

export async function StoreHeader() {
  const [current, cart, currency] = await Promise.all([getCurrentUser(), getCartProductIds(), getCurrency()]);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      <div className="wrap flex h-[72px] items-center gap-9">
        <Logo />
        <nav className="hidden gap-7 text-[14.5px] text-stone-600 md:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="transition hover:text-ink">{l.label}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2.5 text-[14px] sm:gap-3.5">
          <form action={setCurrencyAction} className="hidden rounded-full border border-stone-200 p-[3px] text-[12.5px] font-semibold sm:flex" aria-label="Currency">
            {(["MVR", "USD"] as const).map((c) => (
              <button key={c} name="currency" value={c} className={cn("rounded-full px-[11px] py-[5px]", c === currency ? "bg-ink text-white" : "text-stone-500 hover:text-ink")} aria-pressed={c === currency}>{c}</button>
            ))}
          </form>
          <Link href="/search" aria-label="Search" className="grid size-[38px] place-items-center rounded-full border border-stone-200 text-stone-700 hover:bg-stone-50"><Search className="size-[18px]" /></Link>
          <Link href="/cart" aria-label={`Cart, ${cart.length} items`} className="relative grid size-[38px] place-items-center rounded-full border border-stone-200 text-stone-700 hover:bg-stone-50">
            <ShoppingBag className="size-[18px]" />
            {cart.length > 0 && <i className="absolute -top-1 -right-1 grid size-[17px] place-items-center rounded-full bg-accent text-[10px] font-semibold text-white not-italic">{cart.length}</i>}
          </Link>
          {current ? (
            <>
              {isAdminRole(current.profile.role) && <Link href="/admin" className="btn-ghost btn-sm hidden sm:inline-flex">Admin</Link>}
              <Link href="/account" className="btn btn-sm hidden sm:inline-flex"><User className="size-4" />Account</Link>
            </>
          ) : (
            <Link href="/login" className="btn btn-sm hidden sm:inline-flex">Sign in</Link>
          )}
          <details className="relative md:hidden">
            <summary className="grid size-[38px] cursor-pointer list-none place-items-center rounded-full border border-stone-200" aria-label="Menu"><Menu className="size-[18px]" /></summary>
            <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-line bg-white p-2 shadow-xl">
              {LINKS.map((l) => <Link key={l.href} href={l.href} className="block rounded-xl px-3 py-2.5 hover:bg-stone-50">{l.label}</Link>)}
              <Link href={current ? "/account" : "/login"} className="block rounded-xl px-3 py-2.5 font-semibold hover:bg-stone-50">{current ? "My account" : "Sign in"}</Link>
              {current && isAdminRole(current.profile.role) && <Link href="/admin" className="block rounded-xl px-3 py-2.5 hover:bg-stone-50">Admin</Link>}
              <form action={setCurrencyAction} className="mt-1 flex gap-1 border-t border-line px-2 pt-2">
                {(["MVR", "USD"] as const).map((c) => (
                  <button key={c} name="currency" value={c} className={cn("flex-1 rounded-full py-1.5 text-[12.5px] font-semibold", c === currency ? "bg-ink text-white" : "border border-stone-200")}>{c}</button>
                ))}
              </form>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
