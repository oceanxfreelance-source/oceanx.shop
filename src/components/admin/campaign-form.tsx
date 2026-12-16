import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { saveCampaignAction } from "@/app/admin/marketing/actions";
import type { Tables } from "@/lib/supabase/database.types";

const TYPES = [["social_post", "Social post"], ["email", "Email"], ["launch", "Launch"], ["promotion", "Promotion"], ["ad_copy", "Ad copy"], ["plan", "Plan"]];
const CHANNELS = ["instagram", "facebook", "tiktok", "linkedin", "x", "email", "website", "other"];

export function CampaignForm({ c, products }: { c?: Tables<"marketing_campaigns">; products: { id: string; name: string }[] }) {
  return (
    <ActionForm action={saveCampaignAction}>
      {c && <input type="hidden" name="id" value={c.id} />}
      <input name="title" required defaultValue={c?.title} placeholder="Title" className="input" aria-label="Title" />
      <div className="grid gap-2 sm:grid-cols-3">
        <select name="campaign_type" defaultValue={c?.campaign_type ?? "social_post"} className="input" aria-label="Type">{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select name="channel" defaultValue={c?.channel ?? "instagram"} className="input" aria-label="Channel">{CHANNELS.map((v) => <option key={v}>{v}</option>)}</select>
        <select name="product_id" defaultValue={c?.product_id ?? ""} className="input" aria-label="Product"><option value="">No product</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      </div>
      <textarea name="content" required rows={8} defaultValue={c?.content} placeholder="Content (for email: the email body in Markdown)" className="input" aria-label="Content" />
      <textarea name="content_dv" rows={4} dir="rtl" defaultValue={c?.content_dv ?? ""} placeholder="Dhivehi version (optional)" className="input dv" aria-label="Dhivehi content" />
      <label className="label">Scheduled for (optional)<input name="scheduled_for" type="datetime-local" defaultValue={c?.scheduled_for ? new Date(c.scheduled_for).toISOString().slice(0, 16) : ""} className="input mt-1" /></label>
      <SubmitButton className="btn btn-sm" pendingText="Saving…">{c ? "Save draft" : "Create draft"}</SubmitButton>
    </ActionForm>
  );
}
