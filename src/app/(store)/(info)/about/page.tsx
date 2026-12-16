import Link from "next/link";
import type { Metadata } from "next";
import { getSetting } from "@/lib/settings";
import { StaticPage } from "@/components/store/static-page";

export const metadata: Metadata = { title: "About" };

export default async function AboutPage() {
  const info = await getSetting("store.info");
  return (
    <StaticPage eyebrow="About" title={info.name} intro={info.tagline}>
      <p>{info.name} makes practical digital products — spreadsheets, templates, planners and guides — for small businesses, guesthouses, freelancers, students and families, starting in the Maldives.</p>
      <h2>What we make</h2>
      <p>Tools you can open and use straight away: trackers with working formulas, printable planners, business templates and clear guides. Everything is written in plain language, many products include Dhivehi notes, and prices are set separately in MVR and USD.</p>
      <h2>How we work</h2>
      <p>Our small team works with AI assistants to research ideas, draft products and check their quality. Every product is reviewed and approved by a person before it is published, and every payment is verified by a person before files are delivered.</p>
      <h2>Our promise</h2>
      <ul>
        <li>Original products — we don&apos;t copy other creators&apos; work.</li>
        <li>Honest descriptions that show exactly which files you get.</li>
        <li>Real help when something doesn&apos;t work — see our <Link href="/refund-policy">refund policy</Link>.</li>
      </ul>
      <p><Link href="/products">Browse the catalogue →</Link></p>
    </StaticPage>
  );
}
