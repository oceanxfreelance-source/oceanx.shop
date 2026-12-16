import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import { AdminSidebar } from "@/components/admin/sidebar";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · OceanX Admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireAdmin();
  const supabase = createServiceClient();
  const [a, i, p, s] = await Promise.all([
    supabase.from("ai_approvals").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("product_ideas").select("id", { count: "exact", head: true }).eq("status", "proposed"),
    supabase.from("payments").select("id", { count: "exact", head: true }).in("status", ["receipt_submitted", "under_review"]),
    supabase.from("support_tickets").select("id", { count: "exact", head: true }).in("status", ["open", "escalated"]),
  ]);
  return (
    <div className="min-h-screen bg-stone-50">
      <AdminSidebar counts={{ approvals: a.count ?? 0, ideas: i.count ?? 0, payments: p.count ?? 0, support: s.count ?? 0 }} user={{ name: profile.full_name || profile.email || "Admin", role: profile.role }} />
      <main className="px-4 py-6 sm:px-8 lg:ml-[248px] lg:py-8">
        <div className="mx-auto max-w-[1240px]">{children}</div>
      </main>
    </div>
  );
}
