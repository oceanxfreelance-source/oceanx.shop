import Link from "next/link";
import type { Metadata } from "next";
import { getSetting } from "@/lib/settings";
import { ContactLine, StaticPage } from "@/components/store/static-page";

export const metadata: Metadata = { title: "Terms of service" };

export default async function TermsPage() {
  const info = await getSetting("store.info");
  return (
    <StaticPage eyebrow="Legal" title="Terms of service" updated="16 December 2026">
      <p>These terms apply when you use the {info.name} website and buy products from us. By placing an order you agree to them.</p>
      <h2>Products</h2>
      <p>We sell digital files. Each product page describes the files included, their formats and any requirements (for example a spreadsheet application). Screenshots and previews show representative content.</p>
      <h2>Prices and currencies</h2>
      <p>Prices are shown in Maldivian Rufiyaa (MVR) and/or US Dollars (USD). Each currency&apos;s price is set separately; we do not convert between them. The price you pay is the one shown at checkout in the currency you choose.</p>
      <h2>Payment</h2>
      <p>Payment is by bank transfer to the account shown on your order page. An order is confirmed only once we have verified that the full amount has arrived in our account. Unpaid orders may expire after the time shown on the order page.</p>
      <h2>Delivery and access</h2>
      <p>After payment is verified, your files are available in My Purchases for the number of downloads and the access period stated on the product page. Please keep your own copy of the files.</p>
      <h2>License</h2>
      <p>When you buy a product you receive a non-exclusive, non-transferable license to use it for your own personal or business purposes. You may not resell, share, sublicense or publish the files, or present them as your own product. Specific products may include additional license terms.</p>
      <h2>Refunds</h2>
      <p>See our <Link href="/refund-policy">refund policy</Link>.</p>
      <h2>Your account</h2>
      <p>Keep your password secure. We may suspend accounts used for fraud, chargeback abuse or sharing download links.</p>
      <h2>Liability</h2>
      <p>Our products are tools to help you; you remain responsible for the decisions you make with them, including financial, tax and legal decisions. To the extent permitted by law, our liability for any product is limited to the amount you paid for it.</p>
      <h2>Changes</h2>
      <p>We may update these terms. The version in force when you place an order applies to that order.</p>
      <h2>Contact</h2>
      <p><ContactLine email={info.support_email} whatsapp={info.whatsapp} /></p>
    </StaticPage>
  );
}
