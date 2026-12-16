import { StoreHeader } from "@/components/store/header";
import { StoreFooter } from "@/components/store/footer";
import { getSetting } from "@/lib/settings";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const info = await getSetting("store.info");
  return (
    <div className="flex min-h-screen flex-col">
      <div className="bg-ink px-4 py-2 text-center text-[12.5px] text-stone-300">
        <b className="font-semibold text-white">{info.tagline}</b> · Instant access after payment is verified
      </div>
      <StoreHeader />
      <main className="flex-1">{children}</main>
      <StoreFooter />
    </div>
  );
}
