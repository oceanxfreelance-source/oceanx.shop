import type { Metadata } from "next";
import { getSetting } from "@/lib/settings";
import { ContactLine, StaticPage } from "@/components/store/static-page";

export const metadata: Metadata = { title: "Refund policy" };

export default async function RefundPolicyPage() {
  const info = await getSetting("store.info");
  return (
    <StaticPage eyebrow="Legal" title="Refund policy" updated="16 December 2026" intro="Digital files can't be returned, but we'll always put things right when something is wrong.">
      <h2>When we refund</h2>
      <ul>
        <li><b>Faulty files</b> — a file won&apos;t open or a formula is broken, and we can&apos;t fix it within a reasonable time.</li>
        <li><b>Not as described</b> — the product is materially different from its description.</li>
        <li><b>Duplicate payment</b> — you were charged twice for the same order.</li>
        <li><b>Order not delivered</b> — your payment was verified but you could not access the files and we could not resolve it.</li>
      </ul>
      <h2>When we usually don&apos;t</h2>
      <ul>
        <li>You changed your mind after downloading the files.</li>
        <li>The product needs software you don&apos;t have, when the requirement was listed on the product page.</li>
      </ul>
      <h2>How to ask</h2>
      <p>Open a support ticket within 14 days of purchase and choose &quot;Refund request&quot;. Tell us your order number and what went wrong. Refund requests are always reviewed by a person on our team.</p>
      <h2>How refunds are paid</h2>
      <p>Approved refunds are sent by bank transfer in the currency you paid, to an account in the payer&apos;s name. When a refund is issued, access to the product&apos;s downloads ends.</p>
      <h2>Contact</h2>
      <p><ContactLine email={info.support_email} whatsapp={info.whatsapp} /></p>
    </StaticPage>
  );
}
