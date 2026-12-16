import { requireUser } from "@/lib/auth";
import { AccountNav } from "@/components/account/account-nav";
import { signOutAction } from "../(auth)/actions";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireUser("/account");
  return (
    <div className="wrap py-8 sm:py-10">
      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <aside className="space-y-4">
          <div className="hidden px-1 lg:block">
            <b className="block truncate">{profile.full_name || "Your account"}</b>
            <small className="block truncate text-stone-500">{profile.email}</small>
          </div>
          <AccountNav />
          <form action={signOutAction} className="hidden lg:block">
            <button className="px-3.5 text-[13.5px] text-stone-500 hover:text-red-600">Sign out</button>
          </form>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
