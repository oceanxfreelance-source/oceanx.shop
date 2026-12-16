"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { addToCartAction } from "@/app/(store)/actions";
import { cn } from "@/lib/utils";

export function AddToCartButton({ productId, compact = false, buyNow = false, className }: { productId: string; compact?: boolean; buyNow?: boolean; className?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const onClick = () =>
    start(async () => {
      const r = await addToCartAction(productId);
      if (r.error) {
        toast.error(r.error);
        return;
      }
      if (buyNow) router.push("/cart");
      else {
        toast.success("Added to cart", { action: { label: "View cart", onClick: () => router.push("/cart") } });
        router.refresh();
      }
    });
  if (compact)
    return (
      <button type="button" onClick={onClick} disabled={pending} aria-label="Add to cart" className={cn("grid size-[34px] flex-none place-items-center rounded-full bg-ink text-white transition hover:bg-stone-800 disabled:opacity-60", className)}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
      </button>
    );
  return (
    <button type="button" onClick={onClick} disabled={pending} className={cn(buyNow ? "btn" : "btn-ghost", "flex-1 py-3.5", className)}>
      {pending ? <Loader2 className="size-4 animate-spin" /> : buyNow ? <Check className="size-4" /> : <ShoppingBag className="size-4" />}
      {buyNow ? "Buy now" : "Add to cart"}
    </button>
  );
}
