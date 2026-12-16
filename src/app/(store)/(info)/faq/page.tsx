import Link from "next/link";
import type { Metadata } from "next";
import { StaticPage } from "@/components/store/static-page";

export const metadata: Metadata = { title: "FAQ", description: "Answers to common questions about buying, paying and downloading at OceanX Digital." };

const FAQ: { q: string; a: React.ReactNode }[] = [
  { q: "What do I get when I buy?", a: <>Digital files — spreadsheets, PDFs, Word documents or packs — that you download from <Link href="/account/purchases">My Purchases</Link>. Each product page lists exactly which files are included, their formats and size.</> },
  { q: "How do I pay?", a: <>By bank transfer. After you place an order we show our bank details and the exact amount. Transfer it from your bank app, then upload your receipt on the order page.</> },
  { q: "When can I download?", a: <>As soon as we verify your payment against our bank record. Uploading a receipt alone does not unlock downloads — we check that the money arrived first. We email you the moment your files are ready.</> },
  { q: "Why are prices in MVR and USD different?", a: <>Each currency has its own price, set separately. We never convert between currencies automatically, so the MVR and USD prices are not linked by an exchange rate. Some products are only sold in one currency.</> },
  { q: "How many times can I download?", a: <>Each purchase includes a set number of downloads within an access period — both are shown on the product page and in My Purchases. Download links are created fresh each time and expire after a few minutes for security.</> },
  { q: "Do the spreadsheets work in Google Sheets or Excel?", a: <>Yes. Our .xlsx files use standard formulas that work in Microsoft Excel, Google Sheets, LibreOffice and Apple Numbers.</> },
  { q: "Can I get a refund?", a: <>Because digital files can&apos;t be returned, refunds are limited — but if a file is faulty, not as described, or you were charged twice, we will fix it or refund you. See the <Link href="/refund-policy">refund policy</Link>.</> },
  { q: "Can I share or resell the files?", a: <>Files are licensed for your own personal or business use. Sharing, reselling or redistributing them is not permitted. The license is included with each product.</> },
  { q: "Who answers support questions?", a: <>Emma, our AI support assistant, replies first in English or Dhivehi. Anything involving payments, refunds or account problems is passed to our team, who handle it personally.</> },
  { q: "My receipt was rejected. What now?", a: <>The order page shows the reason. Usually the amount, reference or recipient account didn&apos;t match. Check the details and upload a new receipt, or open a support ticket.</> },
];

export default function FaqPage() {
  return (
    <StaticPage eyebrow="Help" title="Frequently asked questions" intro="Quick answers about buying, paying and downloading.">
      <div className="not-prose space-y-3">
        {FAQ.map((f) => (
          <details key={f.q} className="card group p-5">
            <summary className="cursor-pointer list-none text-[16px] font-semibold">{f.q}</summary>
            <div className="mt-3 text-[15px] leading-relaxed text-stone-600 [&_a]:underline">{f.a}</div>
          </details>
        ))}
      </div>
      <p className="mt-8">Still stuck? <Link href="/contact">Contact us</Link>.</p>
    </StaticPage>
  );
}
