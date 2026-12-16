import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import { formatDateTime } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = { title: "Download history" };

export default async function DownloadsPage() {
  const { user } = await requireUser("/account/downloads");
  const { data: logs } = await createServiceClient()
    .from("download_logs")
    .select("id, file_name, status, reason, created_at, products(name)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(200);
  return (
    <div>
      <h1 className="h-display text-[30px]">Download history</h1>
      <p className="mb-6 text-stone-500">Every download attempt on your account, including blocked ones.</p>
      {logs?.length ? (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Date</th><th>Product</th><th>File</th><th>Result</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap">{formatDateTime(l.created_at)}</td>
                  <td>{(l.products as { name: string } | null)?.name ?? "—"}</td>
                  <td>{l.file_name ?? "—"}</td>
                  <td><StatusBadge status={l.status === "success" ? "completed" : "failed"} label={l.status === "success" ? "Downloaded" : l.reason ?? "Blocked"} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card p-10 text-center text-stone-500">No downloads yet.</div>
      )}
    </div>
  );
}
