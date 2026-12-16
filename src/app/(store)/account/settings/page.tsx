import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { ProfileForm, PasswordForm } from "@/components/account/settings-forms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { profile } = await requireUser("/account/settings");
  return (
    <div className="space-y-6">
      <h1 className="h-display text-[30px]">Settings</h1>
      <ProfileForm p={profile} />
      <PasswordForm />
    </div>
  );
}
