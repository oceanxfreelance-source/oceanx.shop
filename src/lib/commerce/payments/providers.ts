import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import type { Currency } from "@/lib/money";
import type { Tables } from "@/lib/supabase/database.types";

/**
 * Modular payment provider registry.
 *
 * Today only manual bank transfer is implemented. Card or local gateways can
 * be added by implementing PaymentProvider and registering it here — a
 * provider is only offered at checkout once `isAvailable` returns true, which
 * requires real credentials, configuration and successful testing.
 */
export interface PaymentProvider {
  id: string;
  label: string;
  kind: "manual" | "redirect";
  /** True only when configured, active and supports this currency. */
  isAvailable(currency: Currency): Promise<boolean>;
  /** Short description of what is still needed (shown in Settings). */
  configurationStatus(): Promise<{ configured: boolean; detail: string }>;
}

export type BankTransferSettings = Tables<"payment_settings">;

export async function getBankTransferSettings(currency: Currency) {
  const { data } = await createServiceClient()
    .from("payment_settings")
    .select("*")
    .eq("provider", "manual_bank_transfer")
    .eq("currency", currency)
    .maybeSingle();
  return data;
}

/** Public, customer-facing bank details — only when active and complete. */
export async function getActiveBankDetails(currency: Currency) {
  const s = await getBankTransferSettings(currency);
  if (!s || !s.is_active || !s.bank_name || !s.account_name || !s.account_number) return null;
  return {
    currency,
    displayName: s.display_name,
    bankName: s.bank_name,
    accountName: s.account_name,
    accountNumber: s.account_number,
    branch: s.branch,
    swiftCode: s.swift_code,
    iban: s.iban,
    instructions: s.instructions,
    instructionsDv: s.instructions_dv,
    paymentWindowHours: s.payment_window_hours,
  };
}

const manualBankTransfer: PaymentProvider = {
  id: "manual_bank_transfer",
  label: "Bank transfer",
  kind: "manual",
  async isAvailable(currency) {
    return (await getActiveBankDetails(currency)) !== null;
  },
  async configurationStatus() {
    const [mvr, usd] = await Promise.all([getActiveBankDetails("MVR"), getActiveBankDetails("USD")]);
    return {
      configured: Boolean(mvr || usd),
      detail: `MVR: ${mvr ? "active" : "not active"} · USD: ${usd ? "active" : "not active"}`,
    };
  },
};

/** Placeholder for a future card gateway. Never available until implemented. */
const cardGateway: PaymentProvider = {
  id: "card_gateway",
  label: "International card payment",
  kind: "redirect",
  async isAvailable() {
    return false;
  },
  async configurationStatus() {
    return { configured: false, detail: "Not integrated. Requires a confirmed gateway, credentials and testing." };
  },
};

export const paymentProviders: PaymentProvider[] = [manualBankTransfer, cardGateway];

export async function availableProviders(currency: Currency) {
  const results = await Promise.all(paymentProviders.map(async (p) => ((await p.isAvailable(currency)) ? p : null)));
  return results.filter((p): p is PaymentProvider => p !== null);
}
