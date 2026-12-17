import type { Metadata } from "next";
import { EMPLOYEE_SLUGS, getSetting } from "@/lib/settings";
import { createServiceClient } from "@/lib/supabase/admin";
import { integrationStatus } from "@/lib/env";
import { requireAdmin } from "@/lib/auth";
import { PageHeader, Section, Notice } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { saveAiSettingsAction, saveAutomationAction, saveDeliveryAction, savePaymentSettingsAction, saveStoreInfoAction } from "./actions";

export const metadata: Metadata = { title: "Settings" };

const AUTOMATION: [string, string][] = [
  ["support_auto_reply", "Emma replies to new support tickets automatically (sensitive and payment cases are always escalated)"],
  ["receipt_ai_check", "AI reads uploaded receipts and flags mismatches for you (never verifies payment)"],
  ["factory_auto_qa", "Ethan runs QA automatically when the factory finishes a product"],
  ["factory_auto_localize", "Aria writes Dhivehi copy for factory products"],
  ["marketing_auto_drafts", "Leo drafts marketing posts for newly published products (drafts need your approval)"],
  ["scheduled_reports", "Oliver and Alex send scheduled reports"],
];

function Field({ label, name, defaultValue, ...rest }: { label: string; name: string; defaultValue?: string | number | null } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "defaultValue">) {
  return <label className="block text-[13px] font-medium text-stone-600">{label}<input name={name} defaultValue={defaultValue ?? ""} className="input mt-1" {...rest} /></label>;
}

export default async function Settings() {
  const me = await requireAdmin();
  const isOwner = me.profile.role === "owner";
  const [info, automation, ai, ideas, team, dl, email, { data: pay }] = await Promise.all([
    getSetting("store.info"), getSetting("automation.permissions"), getSetting("ai.settings"), getSetting("ideas.settings"), getSetting("team.settings"),
    getSetting("downloads.settings"), getSetting("email.settings"),
    createServiceClient().from("payment_settings").select("*").eq("provider", "manual_bank_transfer"),
  ]);
  const integ = integrationStatus();
  const lock = !isOwner;
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle={isOwner ? "Only the owner can change these." : "Read-only — only the owner can change settings."} />
      {lock && <Notice tone="warn">You’re signed in as an administrator. Settings are visible but saving is reserved for the owner, and the server enforces it.</Notice>}

      <Section title="Bank transfer details">
        <p className="mb-4 text-[13.5px] text-stone-600">Customers see these on the payment page. A currency can’t be bought in until its details are entered and switched on. Nothing is ever filled in for you — enter your real account details exactly as your bank shows them.</p>
        <div className="grid gap-6 lg:grid-cols-2">
          {(["MVR", "USD"] as const).map((cur) => {
            const p = pay?.find((r) => r.currency === cur);
            return (
              <ActionForm key={cur} action={savePaymentSettingsAction} className="rounded-xl border border-stone-200 p-4">
                <input type="hidden" name="currency" value={cur} />
                <div className="flex items-center justify-between"><h3 className="font-bold">{cur} account</h3>
                  <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="is_active" defaultChecked={p?.is_active} className="size-4 accent-cyan-600" disabled={lock} />Accept {cur} payments</label></div>
                <fieldset disabled={lock} className="grid grid-cols-2 gap-2">
                  <Field label="Display name" name="display_name" defaultValue={p?.display_name ?? `Bank transfer (${cur})`} />
                  <Field label="Bank name" name="bank_name" defaultValue={p?.bank_name} />
                  <Field label="Account name" name="account_name" defaultValue={p?.account_name} />
                  <Field label="Account number" name="account_number" defaultValue={p?.account_number} autoComplete="off" />
                  <Field label="Branch" name="branch" defaultValue={p?.branch} />
                  <Field label="SWIFT code" name="swift_code" defaultValue={p?.swift_code} />
                  <Field label="IBAN" name="iban" defaultValue={p?.iban} />
                  <Field label="Payment window (hours)" name="payment_window_hours" type="number" min={1} max={720} defaultValue={p?.payment_window_hours ?? 72} />
                  <label className="col-span-2 block text-[13px] font-medium text-stone-600">Instructions (English)<textarea name="instructions" defaultValue={p?.instructions ?? ""} rows={2} className="input mt-1" /></label>
                  <label className="col-span-2 block text-[13px] font-medium text-stone-600">Instructions (Dhivehi)<textarea name="instructions_dv" dir="rtl" defaultValue={p?.instructions_dv ?? ""} rows={2} className="input mt-1 font-thaana" /></label>
                </fieldset>
                {!lock && <SubmitButton className="btn btn-sm" pendingText="Saving…">Save {cur}</SubmitButton>}
              </ActionForm>
            );
          })}
        </div>
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Store details">
          <ActionForm action={saveStoreInfoAction}>
            <fieldset disabled={lock} className="space-y-2">
              <Field label="Store name" name="name" defaultValue={info.name} required />
              <Field label="Tagline" name="tagline" defaultValue={info.tagline} />
              <Field label="Support email" name="support_email" type="email" defaultValue={info.support_email} />
              <Field label="WhatsApp" name="whatsapp" defaultValue={info.whatsapp} placeholder="+960 …" />
              <Field label="Address" name="address" defaultValue={info.address} />
              <Field label="Business registration no." name="business_registration" defaultValue={info.business_registration} />
            </fieldset>
            {!lock && <SubmitButton className="btn btn-sm" pendingText="Saving…">Save details</SubmitButton>}
          </ActionForm>
        </Section>

        <Section title="Automation permissions">
          <ActionForm action={saveAutomationAction}>
            <fieldset disabled={lock} className="space-y-2.5">
              {AUTOMATION.map(([k, label]) => (
                <label key={k} className="flex gap-2.5 text-[13.5px]"><input type="checkbox" name={k} defaultChecked={automation[k as keyof typeof automation]} className="mt-0.5 size-4 shrink-0 accent-cyan-600" />{label}</label>
              ))}
            </fieldset>
            <p className="text-[12px] text-stone-500">Regardless of these switches, AI never publishes products, verifies payments, issues refunds or sends campaigns without your approval.</p>
            {!lock && <SubmitButton className="btn btn-sm" pendingText="Saving…">Save permissions</SubmitButton>}
          </ActionForm>
        </Section>

        <Section title="AI workforce">
          {!integ.anthropic && <div className="mb-3"><Notice tone="warn">No AI provider — configuration pending. Add a free GEMINI_API_KEY (from Google AI Studio) in your Vercel environment variables and redeploy. ANTHROPIC_API_KEY also works.</Notice></div>}
          {integ.aiProvider === "gemini" && <p className="mb-3 text-[12.5px] text-stone-600">AI runs on <strong>Google Gemini’s free tier</strong> (no cost). Free-tier content may be used by Google to improve its products, so customer receipts and support messages are never sent to it — those stay manual. The free tier has request limits; if one is hit, the job retries later.</p>}
          {integ.aiProvider === "anthropic" && <p className="mb-3 text-[12.5px] text-stone-600">AI runs on Claude with your Anthropic API key (billed by Anthropic).</p>}
          {integ.aiProvider === "gateway" && <p className="mb-3 text-[12.5px] text-stone-600">AI runs on Claude through Vercel AI Gateway (AI_GATEWAY_API_KEY).</p>}
          <ActionForm action={saveAiSettingsAction}>
            <fieldset disabled={lock} className="space-y-2">
              <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" name="enabled" defaultChecked={ai.enabled} className="size-4 accent-cyan-600" />AI employees enabled (master switch)</label>
              <Field label="Monthly AI budget (USD, blank = no cap)" name="monthly_budget_usd" type="number" step="0.01" min="1" defaultValue={ai.monthly_budget_usd} />
              <Field label="Max tool steps per task" name="max_tool_iterations" type="number" min={2} max={30} defaultValue={ai.max_tool_iterations} />
              <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" name="weekly_ideas_enabled" defaultChecked={ideas.weekly_ideas_enabled} className="size-4 accent-cyan-600" />Leo, Nova and Mia send weekly product ideas</label>
              <Field label="Ideas per run" name="ideas_per_run" type="number" min={1} max={10} defaultValue={ideas.ideas_per_run} />
              <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" name="daily_standup_enabled" defaultChecked={team.daily_standup_enabled} className="size-4 accent-cyan-600" />Daily stand-up every morning (about 07:10 Maldives time), chaired by Alex</label>
              <div>
                <p className="text-[13px] font-semibold">Who attends the stand-up</p>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  {EMPLOYEE_SLUGS.map((slug) => (
                    <label key={slug} className="flex items-center gap-1.5 text-[13px] capitalize"><input type="checkbox" name="standup_attendees" value={slug} defaultChecked={(team.standup_attendees as string[]).includes(slug)} className="size-4 accent-cyan-600" />{slug}</label>
                  ))}
                </div>
              </div>
              <Field label="Messages each employee may send you per day" name="messages_to_ceo_per_day" type="number" min={0} max={20} defaultValue={team.messages_to_ceo_per_day} />
            </fieldset>
            {!lock && <SubmitButton className="btn btn-sm" pendingText="Saving…">Save AI settings</SubmitButton>}
          </ActionForm>
        </Section>

        <Section title="Delivery & email">
          {!integ.resend && <div className="mb-3"><Notice tone="warn">Resend is not configured — emails are logged but not sent.</Notice></div>}
          <ActionForm action={saveDeliveryAction}>
            <fieldset disabled={lock} className="space-y-2">
              <Field label="Download link lifetime (seconds, 60–3600)" name="link_ttl_seconds" type="number" min={60} max={3600} defaultValue={dl.link_ttl_seconds} />
              <Field label="Email sender name" name="from_name" defaultValue={email.from_name} />
              <Field label="Reply-to address" name="reply_to" type="email" defaultValue={email.reply_to} />
            </fieldset>
            <p className="text-[12px] text-stone-500">Per-product download limits and expiry are set on each product.</p>
            {!lock && <SubmitButton className="btn btn-sm" pendingText="Saving…">Save</SubmitButton>}
          </ActionForm>
        </Section>
      </div>
    </div>
  );
}
