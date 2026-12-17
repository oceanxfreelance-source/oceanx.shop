"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/admin-action";
import { createServiceClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/server-utils";
import { aiSettingsSchema, automationSchema, homepageSectionSchema, storeInfoSchema, teamSettingsSchema } from "@/lib/settings";
import type { ActionState } from "@/components/ui/form-message";

const nul = (v: FormDataEntryValue | null) => { const s = String(v ?? "").trim(); return s === "" ? null : s; };
const bool = (f: FormData, k: string) => f.get(k) === "on" || f.get(k) === "1";

async function saveSetting(key: string, value: unknown, actorId: string, isPublic = false) {
  const supabase = createServiceClient();
  const { data: before } = await supabase.from("store_settings").select("value").eq("key", key).maybeSingle();
  const { error } = await supabase.from("store_settings").upsert({ key, value: value as never, is_public: isPublic, updated_by: actorId, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(error.message);
  await audit({ actorId, action: "settings.updated", entityType: "store_settings", entityId: key, before: before?.value, after: value });
}

export async function saveStoreInfoAction(_: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const v = storeInfoSchema.parse({ name: String(f.get("name") ?? "").trim(), tagline: String(f.get("tagline") ?? "").trim(), support_email: nul(f.get("support_email")), whatsapp: nul(f.get("whatsapp")), address: nul(f.get("address")), business_registration: nul(f.get("business_registration")) });
    await saveSetting("store.info", v, admin.user.id, true);
    revalidatePath("/", "layout");
    return { ok: true, message: "Store details saved." };
  }, { ownerOnly: true });
}

export async function saveAutomationAction(_: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const v = automationSchema.parse(Object.fromEntries(Object.keys(automationSchema.shape).map((k) => [k, bool(f, k)])));
    await saveSetting("automation.permissions", v, admin.user.id);
    revalidatePath("/admin/settings");
    return { ok: true, message: "Automation permissions saved." };
  }, { ownerOnly: true });
}

export async function saveAiSettingsAction(_: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    // Validate everything before saving anything.
    const team = teamSettingsSchema.safeParse({ daily_standup_enabled: bool(f, "daily_standup_enabled"), standup_attendees: f.getAll("standup_attendees").map(String), messages_to_ceo_per_day: Number(f.get("messages_to_ceo_per_day")) });
    if (!team.success) return { error: "Choose at least two stand-up attendees and a daily message limit between 0 and 20." };
    const budget = nul(f.get("monthly_budget_usd"));
    const v = aiSettingsSchema.parse({ enabled: bool(f, "enabled"), monthly_budget_usd: budget ? Number(budget) : null, max_tool_iterations: Number(f.get("max_tool_iterations")) });
    await saveSetting("ai.settings", v, admin.user.id);
    const ideas = z.object({ weekly_ideas_enabled: z.boolean(), ideas_per_run: z.number().int().min(1).max(10) }).parse({ weekly_ideas_enabled: bool(f, "weekly_ideas_enabled"), ideas_per_run: Number(f.get("ideas_per_run")) });
    await saveSetting("ideas.settings", ideas, admin.user.id);
    await saveSetting("team.settings", team.data, admin.user.id);
    revalidatePath("/admin/settings");
    return { ok: true, message: "AI settings saved." };
  }, { ownerOnly: true });
}

export async function saveDeliveryAction(_: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const dl = z.object({ link_ttl_seconds: z.number().int().min(60).max(3600) }).parse({ link_ttl_seconds: Number(f.get("link_ttl_seconds")) });
    const em = z.object({ from_name: z.string().trim().min(2).max(80), reply_to: z.string().email().nullable() }).parse({ from_name: String(f.get("from_name") ?? ""), reply_to: nul(f.get("reply_to")) });
    await saveSetting("downloads.settings", dl, admin.user.id);
    await saveSetting("email.settings", em, admin.user.id);
    revalidatePath("/admin/settings");
    return { ok: true, message: "Delivery settings saved." };
  }, { ownerOnly: true });
}

export async function savePaymentSettingsAction(_: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const currency = z.enum(["MVR", "USD"]).parse(f.get("currency"));
    const row = {
      provider: "manual_bank_transfer",
      currency,
      is_active: bool(f, "is_active"),
      display_name: String(f.get("display_name") ?? "").trim() || `Bank transfer (${currency})`,
      bank_name: nul(f.get("bank_name")),
      account_name: nul(f.get("account_name")),
      account_number: nul(f.get("account_number")),
      branch: nul(f.get("branch")),
      swift_code: nul(f.get("swift_code")),
      iban: nul(f.get("iban")),
      instructions: nul(f.get("instructions")),
      instructions_dv: nul(f.get("instructions_dv")),
      payment_window_hours: z.coerce.number().int().min(1).max(720).parse(f.get("payment_window_hours") || 72),
      updated_by: admin.user.id,
    };
    if (row.is_active && (!row.bank_name || !row.account_name || !row.account_number)) {
      return { error: "Bank name, account name and account number are required before this method can be switched on." };
    }
    const supabase = createServiceClient();
    const { data: before } = await supabase.from("payment_settings").select("*").eq("provider", row.provider).eq("currency", currency).maybeSingle();
    const { error } = await supabase.from("payment_settings").upsert(row, { onConflict: "provider,currency" });
    if (error) throw new Error(error.message);
    // Store only a masked account number in the audit trail.
    const mask = (s: string | null | undefined) => (s ? `••••${s.slice(-4)}` : null);
    await audit({ actorId: admin.user.id, action: "payment_settings.updated", entityType: "payment_settings", entityId: currency, before: before ? { ...before, account_number: mask(before.account_number), iban: mask(before.iban) } : null, after: { ...row, account_number: mask(row.account_number), iban: mask(row.iban) } });
    revalidatePath("/admin/settings");
    revalidatePath("/checkout");
    return { ok: true, message: `${currency} bank transfer ${row.is_active ? "saved and active" : "saved (not active)"}.` };
  }, { ownerOnly: true });
}

export async function saveHomepageAction(_: ActionState, f: FormData): Promise<ActionState> {
  return adminAction(async (admin) => {
    const keys = f.getAll("key").map(String);
    const sections = keys.map((key) => {
      const cats = String(f.get(`categories_${key}`) ?? "").split(",").map((s) => s.trim()).filter(Boolean);
      return homepageSectionSchema.parse({
        key,
        enabled: bool(f, `enabled_${key}`),
        title: String(f.get(`title_${key}`) ?? "").trim() || undefined,
        subtitle: String(f.get(`subtitle_${key}`) ?? "").trim() || undefined,
        ...(cats.length ? { categories: cats } : {}),
        _order: Number(f.get(`order_${key}`) ?? 0),
      });
    });
    const order = new Map(keys.map((k) => [k, Number(f.get(`order_${k}`) ?? 0)]));
    sections.sort((a, b) => (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0));
    await saveSetting("homepage.sections", sections, admin.user.id, true);
    revalidatePath("/");
    revalidatePath("/admin/homepage");
    return { ok: true, message: "Homepage updated." };
  });
}
