import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import { NewTicketForm } from "@/components/account/support-forms";

export const metadata: Metadata = { title: "New support ticket" };

export default async function NewTicketPage() {
  const { user } = await requireUser("/account/support/new");
  const { data: orders } = await createServiceClient().from("orders").select("id, order_number").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
  return (
    <div>
      <h1 className="h-display mb-6 text-[30px]">New support ticket</h1>
      <NewTicketForm orders={orders ?? []} />
    </div>
  );
}
