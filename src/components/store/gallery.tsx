"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { ProductCover } from "./product-cover";

export function Gallery({ name, images, formats }: { name: string; images: { id: string; url: string; alt: string | null }[]; formats: string[] }) {
  const [active, setActive] = useState(0);
  const current = images[active];
  return (
    <div>
      <div className="aspect-[4/3] overflow-hidden rounded-[24px] border border-line bg-stone-50">
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={current.url} alt={current.alt ?? name} className="h-full w-full object-contain" />
        ) : (
          <ProductCover name={name} url={null} formats={formats} big />
        )}
      </div>
      {images.length > 1 && (
        <div className="mt-3 grid grid-cols-4 gap-3">
          {images.slice(0, 8).map((img, i) => (
            <button key={img.id} type="button" onClick={() => setActive(i)} aria-label={`Show image ${i + 1}`} className={cn("aspect-[4/3] overflow-hidden rounded-[14px] border border-stone-200 bg-stone-50", i === active && "outline-2 outline-ink")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
