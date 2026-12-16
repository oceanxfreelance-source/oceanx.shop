import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { env } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: "OceanX Digital — Smart Digital Products. Instant Access.", template: "%s · OceanX Digital" },
  description: "Spreadsheets, templates, planners and business toolkits made for the Maldives. Prices in MVR and USD.",
  openGraph: { siteName: "OceanX Digital", type: "website" },
};

export const viewport: Viewport = { themeColor: "#0a0a0a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">
        {children}
        <Toaster position="bottom-right" richColors closeButton />
      </body>
    </html>
  );
}
