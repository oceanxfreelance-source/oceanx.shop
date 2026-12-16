/**
 * Branded transactional email templates. Each returns subject + HTML + text.
 * Every value interpolated into HTML is escaped.
 */

export type EmailTemplate =
  | "welcome"
  | "order_confirmation"
  | "payment_instructions"
  | "receipt_received"
  | "payment_approved"
  | "payment_rejected"
  | "digital_delivery"
  | "download_reminder"
  | "support_response"
  | "promotion"
  | "announcement"
  | "admin_alert";

export interface OrderLine {
  name: string;
  quantity: number;
  amount: string;
}

export interface EmailData {
  siteUrl: string;
  name?: string | null;
  orderNumber?: string;
  orderUrl?: string;
  total?: string;
  lines?: OrderLine[];
  reason?: string;
  ticketNumber?: string;
  message?: string;
  subject?: string;
  heading?: string;
  body?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  unsubscribeUrl?: string;
  expiresNote?: string;
}

const esc = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const paragraphs = (text: string) =>
  esc(text)
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;line-height:1.6;color:#334155">${p.replace(/\n/g, "<br/>")}</p>`)
    .join("");

function layout(opts: { preheader: string; heading: string; body: string; cta?: { label: string; url: string }; footerNote?: string; siteUrl: string; unsubscribeUrl?: string }) {
  const cta = opts.cta
    ? `<p style="margin:28px 0"><a href="${esc(opts.cta.url)}" style="background:#0a0a0a;color:#ffffff;padding:13px 22px;border-radius:10px;text-decoration:none;font-weight:600;display:inline-block">${esc(opts.cta.label)}</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif">
<span style="display:none;max-height:0;overflow:hidden">${esc(opts.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e7e5e4">
<tr><td style="padding:24px 32px;border-bottom:1px solid #f0efee"><span style="font-weight:700;font-size:18px;letter-spacing:-0.02em;color:#0a0a0a">OceanX</span><span style="color:#0891b2;font-weight:700;font-size:18px"> Digital</span></td></tr>
<tr><td style="padding:32px">
<h1 style="margin:0 0 18px;font-size:22px;letter-spacing:-0.02em;color:#0a0a0a">${esc(opts.heading)}</h1>
${opts.body}${cta}
${opts.footerNote ? `<p style="margin:24px 0 0;font-size:13px;color:#78716c">${esc(opts.footerNote)}</p>` : ""}
</td></tr>
<tr><td style="padding:20px 32px;background:#fafaf9;font-size:12px;color:#a8a29e">OceanX Digital · Smart Digital Products. Instant Access.<br/><a href="${esc(opts.siteUrl)}" style="color:#78716c">${esc(opts.siteUrl.replace(/^https?:\/\//, ""))}</a>${opts.unsubscribeUrl ? ` · <a href="${esc(opts.unsubscribeUrl)}" style="color:#78716c">Unsubscribe</a>` : ""}</td></tr>
</table></td></tr></table></body></html>`;
}

function linesTable(lines: OrderLine[] = [], total?: string) {
  const rows = lines
    .map(
      (l) =>
        `<tr><td style="padding:8px 0;color:#334155">${esc(l.name)}${l.quantity > 1 ? ` × ${l.quantity}` : ""}</td><td align="right" style="padding:8px 0;color:#0a0a0a">${esc(l.amount)}</td></tr>`,
    )
    .join("");
  return `<table width="100%" style="border-collapse:collapse;border-top:1px solid #f0efee;border-bottom:1px solid #f0efee;margin:8px 0 18px">${rows}${
    total ? `<tr><td style="padding:10px 0;font-weight:700">Total</td><td align="right" style="padding:10px 0;font-weight:700">${esc(total)}</td></tr>` : ""
  }</table>`;
}

export function renderEmail(template: EmailTemplate, d: EmailData): { subject: string; html: string; text: string } {
  const hi = d.name ? `Hi ${d.name},` : "Hi,";
  const accountUrl = `${d.siteUrl}/account`;

  switch (template) {
    case "welcome":
      return build("Welcome to OceanX Digital", "Welcome to OceanX", `${hi}\n\nYour account is ready. Browse professional templates, spreadsheets and toolkits — and access every purchase from your dashboard, any time.`, { label: "Explore products", url: `${d.siteUrl}/products` });
    case "order_confirmation":
      return buildHtml(
        `Order ${d.orderNumber} received`,
        "Thank you for your order",
        paragraphs(`${hi}\n\nWe've received order ${d.orderNumber}. Complete your bank transfer and upload the receipt so we can verify your payment.`) + linesTable(d.lines, d.total),
        { label: "View payment instructions", url: d.orderUrl ?? accountUrl },
        d.expiresNote,
      );
    case "payment_instructions":
      return build(`Payment instructions for ${d.orderNumber}`, "How to pay", `${hi}\n\nTransfer ${d.total} using the bank details on your order page, then upload your receipt and transaction reference.`, { label: "Open order", url: d.orderUrl ?? accountUrl }, d.expiresNote);
    case "receipt_received":
      return build(`Receipt received for ${d.orderNumber}`, "We've received your receipt", `${hi}\n\nThanks — your payment receipt for order ${d.orderNumber} is now under review. We verify every payment against our bank records; you'll get an email as soon as it's confirmed.`, { label: "View order", url: d.orderUrl ?? accountUrl });
    case "payment_approved":
      return build(`Payment confirmed — ${d.orderNumber}`, "Payment confirmed", `${hi}\n\nYour payment for order ${d.orderNumber} has been verified. Your downloads are now active.`, { label: "Go to my downloads", url: `${d.siteUrl}/account/purchases` });
    case "payment_rejected":
      return build(`Payment could not be verified — ${d.orderNumber}`, "We couldn't verify your payment", `${hi}\n\nWe were unable to verify the payment for order ${d.orderNumber}.${d.reason ? `\n\nReason: ${d.reason}` : ""}\n\nYou can upload a new receipt from your order page, or reply to this email if you need help.`, { label: "Open order", url: d.orderUrl ?? accountUrl });
    case "digital_delivery":
      return buildHtml(
        `Your downloads are ready — ${d.orderNumber}`,
        "Your files are ready",
        paragraphs(`${hi}\n\nEverything in order ${d.orderNumber} is ready to download from your account. Download links are generated securely each time you click, so always start from your dashboard.`) +
          linesTable(d.lines) +
          (d.expiresNote ? paragraphs(d.expiresNote) : ""),
        { label: "Download my files", url: `${d.siteUrl}/account/purchases` },
      );
    case "download_reminder":
      return build("Your OceanX downloads", "Don't forget your downloads", `${hi}\n\nYou still have downloads available from order ${d.orderNumber}.${d.expiresNote ? ` ${d.expiresNote}` : ""}`, { label: "Open my purchases", url: `${d.siteUrl}/account/purchases` });
    case "support_response":
      return build(`Re: ${d.subject ?? "your support request"} [${d.ticketNumber}]`, "We replied to your request", `${hi}\n\n${d.message ?? ""}`, { label: "View conversation", url: d.ctaUrl ?? `${d.siteUrl}/account/support` });
    case "promotion":
    case "announcement":
      return {
        ...buildHtml(d.subject ?? "News from OceanX", d.heading ?? d.subject ?? "News from OceanX", paragraphs(d.body ?? ""), d.ctaUrl ? { label: d.ctaLabel ?? "Learn more", url: d.ctaUrl } : undefined, undefined, d.unsubscribeUrl),
      };
    case "admin_alert":
      return build(d.subject ?? "OceanX alert", d.heading ?? "Attention needed", d.body ?? "", d.ctaUrl ? { label: d.ctaLabel ?? "Open admin", url: d.ctaUrl } : undefined);
  }

  function build(subject: string, heading: string, text: string, cta?: { label: string; url: string }, note?: string) {
    return buildHtml(subject, heading, paragraphs(text), cta, note);
  }

  function buildHtml(subject: string, heading: string, bodyHtml: string, cta?: { label: string; url: string }, note?: string, unsubscribeUrl?: string) {
    const html = layout({ preheader: subject, heading, body: bodyHtml, cta, footerNote: note, siteUrl: d.siteUrl, unsubscribeUrl });
    const text = [heading, "", bodyHtml.replace(/<br\/>/g, "\n").replace(/<\/p>/g, "\n\n").replace(/<\/tr>/g, "\n").replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").trim(), cta ? `\n${cta.label}: ${cta.url}` : "", note ? `\n${note}` : ""].join("\n");
    return { subject, html, text };
  }
}
