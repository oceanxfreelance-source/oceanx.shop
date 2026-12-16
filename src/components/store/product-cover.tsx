import { cn } from "@/lib/utils";

const GRADIENTS = ["g-ocean", "g-sand", "g-midnight", "g-forest", "g-royal", "g-sunset", "g-slate", "g-coral"];

function gradientFor(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return GRADIENTS[h % GRADIENTS.length];
}

/** Product cover: the generated/uploaded image, or a branded gradient placeholder. */
export function ProductCover({ name, url, formats = [], className, big = false }: { name: string; url: string | null; formats?: string[]; className?: string; big?: boolean }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={`${name} cover`} className={cn("h-full w-full object-cover", className)} loading="lazy" />;
  }
  return (
    <div className={cn("relative flex h-full w-full flex-col justify-between p-[18px] text-white", gradientFor(name), className)}>
      <div className="flex gap-1.5">
        {formats.slice(0, 3).map((f) => (
          <span key={f} className="rounded-md border border-white/25 bg-white/15 px-2 py-0.5 text-[10.5px] font-bold tracking-wide uppercase">{f}</span>
        ))}
      </div>
      <h4 className={cn("max-w-[80%] leading-[1.15] font-bold tracking-[-0.02em]", big ? "text-[40px]" : "text-[19px]")}>{name}</h4>
    </div>
  );
}
