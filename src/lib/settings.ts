import "server-only";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/admin";

export const homepageSectionSchema = z.object({
  key: z.enum([
    "hero", "search", "featured", "popular", "categories", "bestsellers",
    "business", "productivity", "creative", "why", "reviews", "newsletter",
  ]),
  enabled: z.boolean(),
  title: z.string().max(120).optional(),
  subtitle: z.string().max(300).optional(),
  categories: z.array(z.string()).optional(),
});
export type HomepageSection = z.infer<typeof homepageSectionSchema>;

export const storeInfoSchema = z.object({
  name: z.string().min(2).max(80),
  tagline: z.string().max(160),
  support_email: z.string().email().nullable(),
  whatsapp: z.string().max(40).nullable(),
  address: z.string().max(300).nullable(),
  business_registration: z.string().max(80).nullable(),
});
export type StoreInfo = z.infer<typeof storeInfoSchema>;

export const automationSchema = z.object({
  support_auto_reply: z.boolean(),
  receipt_ai_check: z.boolean(),
  factory_auto_qa: z.boolean(),
  factory_auto_localize: z.boolean(),
  marketing_auto_drafts: z.boolean(),
  scheduled_reports: z.boolean(),
});
export type AutomationPermissions = z.infer<typeof automationSchema>;

export const aiSettingsSchema = z.object({
  enabled: z.boolean(),
  monthly_budget_usd: z.number().positive().nullable(),
  max_tool_iterations: z.number().int().min(2).max(30),
});
export type AiSettings = z.infer<typeof aiSettingsSchema>;

const defaults = {
  "store.info": {
    name: "OceanX Digital",
    tagline: "Smart Digital Products. Instant Access.",
    support_email: null,
    whatsapp: null,
    address: null,
    business_registration: null,
  } satisfies StoreInfo,
  "automation.permissions": {
    support_auto_reply: true,
    receipt_ai_check: true,
    factory_auto_qa: true,
    factory_auto_localize: true,
    marketing_auto_drafts: true,
    scheduled_reports: true,
  } satisfies AutomationPermissions,
  "ai.settings": { enabled: true, monthly_budget_usd: null, max_tool_iterations: 12 } satisfies AiSettings,
  "downloads.settings": { link_ttl_seconds: 300 },
  "email.settings": { from_name: "OceanX Digital", reply_to: null as string | null },
  "ideas.settings": { weekly_ideas_enabled: true, ideas_per_run: 5 },
};

type SettingKey = keyof typeof defaults;

export async function getSetting<K extends SettingKey>(key: K): Promise<(typeof defaults)[K]> {
  const { data } = await createServiceClient().from("store_settings").select("value").eq("key", key).maybeSingle();
  if (!data) return defaults[key];
  return { ...defaults[key], ...(data.value as object) } as (typeof defaults)[K];
}

export async function getHomepageSections(): Promise<HomepageSection[]> {
  const { data } = await createServiceClient()
    .from("store_settings")
    .select("value")
    .eq("key", "homepage.sections")
    .maybeSingle();
  const parsed = z.array(homepageSectionSchema).safeParse(data?.value);
  return parsed.success ? parsed.data : [];
}
