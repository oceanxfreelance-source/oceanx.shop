import type { ResolvedTableSheet } from "../workbook-model";
import type { DocumentSpec } from "../spec";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

function wrapWords(text: string, maxChars: number, maxLines: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > maxChars && line) {
      lines.push(line);
      line = w;
    } else line = `${line} ${w}`.trim();
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = kept[maxLines - 1].replace(/\s*\S*$/, "") + "…";
    return kept;
  }
  return lines;
}

const FONT = "Inter, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

/** 1200×900 product cover in the OceanX style. */
export function coverSvg(opts: { headline: string; subline: string; formats: string[]; colors: [string, string] }) {
  const [from, to] = opts.colors;
  const lines = wrapWords(opts.headline, 18, 3);
  const badges = opts.formats
    .slice(0, 4)
    .map((f, i) => `<g transform="translate(${80 + i * 118},80)"><rect width="104" height="40" rx="10" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.3)"/><text x="52" y="26" text-anchor="middle" font-family="${FONT}" font-size="17" font-weight="700" fill="#fff" letter-spacing="1">${esc(f.toUpperCase())}</text></g>`)
    .join("");
  const titleY = 740 - (lines.length - 1) * 78;
  const grid = Array.from({ length: 7 }, (_, r) =>
    Array.from({ length: 5 }, (_, c) => `<rect x="${c * 58}" y="${r * 34}" width="58" height="34" fill="${r === 0 ? "rgba(10,10,10,0.85)" : r % 2 ? "#fafaf9" : "#fff"}" stroke="#e7e5e4"/>`).join(""),
  ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>
<radialGradient id="glow" cx="0.85" cy="0.1" r="0.7"><stop offset="0" stop-color="rgba(255,255,255,0.22)"/><stop offset="1" stop-color="rgba(255,255,255,0)"/></radialGradient></defs>
<rect width="1200" height="900" fill="url(#g)"/><rect width="1200" height="900" fill="url(#glow)"/>
${badges}
<g transform="translate(790,300) rotate(-6)"><rect x="-14" y="-14" width="318" height="266" rx="18" fill="#fff" opacity="0.96"/>${grid}</g>
${lines.map((l, i) => `<text x="80" y="${titleY + i * 78}" font-family="${FONT}" font-size="70" font-weight="800" fill="#fff" letter-spacing="-2">${esc(l)}</text>`).join("")}
<text x="80" y="808" font-family="${FONT}" font-size="28" fill="rgba(255,255,255,0.85)">${esc(opts.subline.slice(0, 70))}</text>
<text x="1120" y="108" text-anchor="end" font-family="${FONT}" font-size="24" font-weight="800" fill="#fff">OceanX <tspan fill="#67e8f9">Digital</tspan></text>
</svg>`;
}

/** Preview image of a spreadsheet sheet (header + first rows). */
export function sheetPreviewSvg(sheet: ResolvedTableSheet, formatted: (row: number, col: number) => string) {
  const cols = sheet.columns.slice(0, 7);
  const rows = Math.min(sheet.sampleCount || 0, 10);
  const totalChars = cols.reduce((s, c) => s + c.width, 0) || 1;
  const width = 1200;
  const colX: number[] = [];
  let x = 40;
  for (const c of cols) {
    colX.push(x);
    x += ((width - 80) * c.width) / totalChars;
  }
  const rowH = 46;
  const height = 170 + (rows + 1) * rowH + 40;
  const cell = (text: string, cx: number, w: number, y: number, opts: { bold?: boolean; color?: string; right?: boolean }) => {
    const max = Math.max(Math.floor(w / 10), 3);
    const t = text.length > max ? `${text.slice(0, max - 1)}…` : text;
    return `<text x="${opts.right ? cx + w - 12 : cx + 12}" y="${y}" text-anchor="${opts.right ? "end" : "start"}" font-family="${FONT}" font-size="17" font-weight="${opts.bold ? 700 : 400}" fill="${opts.color ?? "#1c1917"}">${esc(t)}</text>`;
  };
  let body = "";
  cols.forEach((c, i) => {
    const w = (i + 1 < colX.length ? colX[i + 1] : width - 40) - colX[i];
    body += cell(c.header, colX[i], w, 170 + 29, { bold: true, color: "#fff", right: c.format !== "text" });
  });
  for (let r = 0; r < rows; r++) {
    const y = 170 + (r + 1) * rowH;
    body += `<rect x="40" y="${y}" width="${width - 80}" height="${rowH}" fill="${r % 2 ? "#fafaf9" : "#fff"}"/><line x1="40" x2="${width - 40}" y1="${y + rowH}" y2="${y + rowH}" stroke="#f0efee"/>`;
    cols.forEach((c, i) => {
      const w = (i + 1 < colX.length ? colX[i + 1] : width - 40) - colX[i];
      body += cell(formatted(sheet.dataStart + r, c.index), colX[i], w, y + 29, { color: c.type === "formula" ? "#115e59" : "#1c1917", right: c.format !== "text" });
    });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<rect width="${width}" height="${height}" fill="#ffffff"/>
<text x="40" y="72" font-family="${FONT}" font-size="34" font-weight="800" fill="#0a0a0a" letter-spacing="-1">${esc(sheet.name)}</text>
<text x="40" y="110" font-family="${FONT}" font-size="19" fill="#78716c">${esc(sheet.purpose.slice(0, 110))}</text>
<rect x="40" y="170" width="${width - 80}" height="${rowH}" rx="6" fill="#0a0a0a"/>
${body}
<text x="${width - 40}" y="${height - 14}" text-anchor="end" font-family="${FONT}" font-size="14" fill="#a8a29e">Preview · example data</text>
</svg>`;
}

/** Preview of a document's first page. */
export function documentPreviewSvg(doc: DocumentSpec) {
  const first = doc.sections[0];
  const parts: string[] = [];
  let y = 160;
  parts.push(`<text x="120" y="${y}" font-family="${FONT}" font-size="15" font-weight="700" fill="#0e7490" letter-spacing="2">${esc(doc.format.toUpperCase())} · OCEANX DIGITAL</text>`);
  y += 66;
  for (const l of wrapWords(doc.title, 26, 2)) {
    parts.push(`<text x="120" y="${y}" font-family="${FONT}" font-size="46" font-weight="800" fill="#0a0a0a" letter-spacing="-1">${esc(l)}</text>`);
    y += 54;
  }
  y += 4;
  for (const l of wrapWords(doc.subtitle, 56, 2)) {
    parts.push(`<text x="120" y="${y}" font-family="${FONT}" font-size="20" fill="#78716c">${esc(l)}</text>`);
    y += 28;
  }
  y += 24;
  parts.push(`<rect x="120" y="${y}" width="60" height="4" fill="#0e7490"/>`);
  y += 64;
  if (first) {
    parts.push(`<text x="120" y="${y}" font-family="${FONT}" font-size="26" font-weight="700" fill="#0a0a0a">${esc(first.heading.slice(0, 46))}</text>`);
    y += 44;
    for (const para of first.paragraphs) {
      for (const l of wrapWords(para, 62, 8)) {
        if (y > 1060) break;
        parts.push(`<text x="120" y="${y}" font-family="${FONT}" font-size="19" fill="#44403c">${esc(l)}</text>`);
        y += 31;
      }
      y += 16;
    }
    for (const b of first.bullets.slice(0, 6)) {
      if (y > 1060) break;
      parts.push(`<circle cx="126" cy="${y - 6}" r="4" fill="#0e7490"/><text x="142" y="${y}" font-family="${FONT}" font-size="19" fill="#44403c">${esc(b.slice(0, 60))}</text>`);
      y += 38;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
<rect width="900" height="1200" fill="#f5f5f4"/>
<rect x="60" y="50" width="780" height="1100" rx="8" fill="#fff" stroke="#e7e5e4"/>
${parts.join("\n")}
<text x="780" y="1110" text-anchor="end" font-family="${FONT}" font-size="14" fill="#a8a29e">Page 1 preview</text>
</svg>`;
}
