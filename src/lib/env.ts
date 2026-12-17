import "server-only";

/**
 * Server-side environment access. Required variables throw a clear error when
 * missing; optional integrations report "not configured" instead of failing.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}. See docs/ENVIRONMENT.md.`);
  }
  return value;
}

function optional(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() !== "" ? value : undefined;
}

export const env = {
  get supabaseUrl() {
    return required("NEXT_PUBLIC_SUPABASE_URL");
  },
  get supabaseAnonKey() {
    // Vercel's Supabase integration may provide the newer "publishable" key name.
    return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || required("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  },
  get supabaseServiceRoleKey() {
    return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || required("SUPABASE_SERVICE_ROLE_KEY");
  },
  get siteUrl() {
    return (optional("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000").replace(/\/$/, "");
  },
  get anthropicApiKey() {
    return optional("ANTHROPIC_API_KEY");
  },
  get aiGatewayApiKey() {
    return optional("AI_GATEWAY_API_KEY");
  },
  get geminiApiKey() {
    return optional("GEMINI_API_KEY");
  },
  /** Optional override of the Gemini model (default in src/lib/ai/gemini.ts). */
  get geminiModel() {
    return optional("GEMINI_MODEL");
  },
  get resendApiKey() {
    return optional("RESEND_API_KEY");
  },
  get emailFrom() {
    return optional("EMAIL_FROM");
  },
  get resendWebhookSecret() {
    return optional("RESEND_WEBHOOK_SECRET");
  },
  get cronSecret() {
    return optional("CRON_SECRET");
  },
  get downloadTokenSecret() {
    const value = optional("DOWNLOAD_TOKEN_SECRET");
    if (!value) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("DOWNLOAD_TOKEN_SECRET must be set in production.");
      }
      return "dev-only-download-secret-change-me";
    }
    if (value.length < 32) throw new Error("DOWNLOAD_TOKEN_SECRET must be at least 32 characters.");
    return value;
  },
  get ipHashSalt() {
    return optional("IP_HASH_SALT") ?? "oceanx-default-salt";
  },
};

/** Status of optional integrations, shown in Settings and to Atlas. */
export function integrationStatus() {
  return {
    anthropic: Boolean(env.anthropicApiKey || env.geminiApiKey || env.aiGatewayApiKey),
    aiProvider: env.anthropicApiKey ? "anthropic" : env.geminiApiKey ? "gemini" : env.aiGatewayApiKey ? "gateway" : null,
    resend: Boolean(env.resendApiKey && env.emailFrom),
    resendWebhook: Boolean(env.resendWebhookSecret),
    cron: Boolean(env.cronSecret),
    downloadSecret: Boolean(optional("DOWNLOAD_TOKEN_SECRET")),
  };
}
