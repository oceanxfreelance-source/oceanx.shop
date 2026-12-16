import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { safeNextPath } from "@/lib/utils";
import { AuthCard } from "@/components/auth/auth-card";
import { SignInForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next, "/account");
  if (await getCurrentUser()) redirect(next);
  return (
    <AuthCard title="Welcome back" subtitle="Sign in to see your purchases and downloads." footer={<>New to OceanX? <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-ink underline">Create an account</Link></>}>
      {sp.error === "link" && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-[13px] text-amber-800">That link is invalid or has expired. Please sign in or request a new link.</p>}
      <SignInForm next={next} />
    </AuthCard>
  );
}
