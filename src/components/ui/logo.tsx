import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ dark = false, href = "/" }: { dark?: boolean; href?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5 text-[20px] font-extrabold tracking-[-0.03em]", dark ? "text-white" : "text-ink")}>
      <span className="grid size-[30px] place-items-center rounded-[9px] bg-gradient-to-br from-ink to-accent-strong text-[15px] text-white">O</span>
      OceanX<span className="text-accent">Digital</span>
    </Link>
  );
}
