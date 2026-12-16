import type { Metadata } from "next";
import { getSetting } from "@/lib/settings";
import { ContactLine, StaticPage } from "@/components/store/static-page";

export const metadata: Metadata = { title: "Privacy policy" };

export default async function PrivacyPage() {
  const info = await getSetting("store.info");
  return (
    <StaticPage eyebrow="Legal" title="Privacy policy" updated="16 December 2026" intro={`How ${info.name} collects, uses and protects your information.`}>
      <h2>What we collect</h2>
      <ul>
        <li><b>Account details</b> — name, email, and optionally phone and country.</li>
        <li><b>Order details</b> — products bought, amounts, currency and order history.</li>
        <li><b>Payment receipts</b> — the receipt image or PDF you upload and the transfer reference. We do not collect card numbers or bank passwords.</li>
        <li><b>Download records</b> — when files were downloaded, with a one-way hashed network identifier for security.</li>
        <li><b>Support messages</b> — what you write to us and our replies.</li>
      </ul>
      <h2>How we use it</h2>
      <ul>
        <li>To process orders, verify payments and deliver your files.</li>
        <li>To answer support questions. An AI assistant may read your messages and your own order history to draft replies; payment, refund and sensitive matters are handled by our team.</li>
        <li>To check uploaded receipts. An AI assistant may read the receipt to help our team compare it with our bank record. A person always makes the final decision.</li>
        <li>To prevent fraud and abuse of download links.</li>
        <li>To send product news only if you opted in. You can unsubscribe at any time.</li>
      </ul>
      <h2>Who we share it with</h2>
      <p>We use service providers to run the store: database and file storage hosting, email delivery, and an AI model provider for support and receipt checks. They process data on our behalf. We do not sell your personal information.</p>
      <h2>Storage and security</h2>
      <p>Product files and receipts are kept in private storage. Download links are signed, short-lived and tied to your account. Access to customer data inside our business is limited to staff who need it.</p>
      <h2>Your choices</h2>
      <p>You can update your details in Account Settings, turn marketing emails off, or ask us to export or delete your data. We may keep order and payment records where the law requires us to.</p>
      <h2>Contact</h2>
      <p><ContactLine email={info.support_email} whatsapp={info.whatsapp} /></p>
    </StaticPage>
  );
}
