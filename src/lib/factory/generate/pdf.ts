import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { DocumentSpec } from "../spec";

/**
 * Professional A4 PDF layout with pdf-lib standard fonts. Standard fonts are
 * WinAnsi-encoded, so text is normalised to that character set first
 * (Dhivehi content ships in DOCX/README instead, which support Unicode).
 */

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 56;
const INK = rgb(0.04, 0.04, 0.04);
const MUTED = rgb(0.47, 0.44, 0.42);
const ACCENT = rgb(0.05, 0.45, 0.56);
const RULE = rgb(0.9, 0.89, 0.89);

const REPLACEMENTS: Record<string, string> = {
  "‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "—": "-", "…": "...",
  "•": "-", " ": " ", "→": "->", "←": "<-", "✓": "v", "✔": "v", "×": "x",
};

/** Map text to characters the standard fonts can encode. */
export function winAnsi(text: string) {
  return text
    .replace(/[‘’“”–—…• →←✓✔×]/g, (c) => REPLACEMENTS[c] ?? "")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "");
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number) {
  const lines: string[] = [];
  for (const paragraph of winAnsi(text).split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        line = candidate;
      } else {
        if (line) lines.push(line);
        // Hard-break a single very long word.
        let w = word;
        while (font.widthOfTextAtSize(w, size) > maxWidth) {
          let cut = w.length - 1;
          while (cut > 1 && font.widthOfTextAtSize(w.slice(0, cut), size) > maxWidth) cut--;
          lines.push(w.slice(0, cut));
          w = w.slice(cut);
        }
        line = w;
      }
    }
    lines.push(line);
  }
  return lines;
}

export async function buildPdf(doc: DocumentSpec, opts: { productName: string; accent?: [number, number, number] }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(winAnsi(doc.title));
  pdf.setAuthor("OceanX Digital");
  pdf.setSubject(winAnsi(opts.productName));
  pdf.setCreator("OceanX Digital");
  pdf.setProducer("OceanX AI Product Factory");

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const accent = opts.accent ? rgb(...opts.accent) : ACCENT;
  const width = A4[0] - MARGIN * 2;

  // Cover page
  const cover = pdf.addPage(A4);
  cover.drawRectangle({ x: 0, y: 0, width: A4[0], height: A4[1], color: rgb(0.04, 0.04, 0.04) });
  cover.drawRectangle({ x: 0, y: 0, width: A4[0], height: 10, color: accent });
  cover.drawText("OceanX", { x: MARGIN, y: A4[1] - 80, size: 16, font: bold, color: rgb(1, 1, 1) });
  cover.drawText("Digital", { x: MARGIN + bold.widthOfTextAtSize("OceanX ", 16), y: A4[1] - 80, size: 16, font: bold, color: rgb(0.13, 0.83, 0.93) });
  let y = A4[1] / 2 + 60;
  for (const line of wrap(doc.title, bold, 34, width)) {
    cover.drawText(line, { x: MARGIN, y, size: 34, font: bold, color: rgb(1, 1, 1) });
    y -= 42;
  }
  y -= 6;
  for (const line of wrap(doc.subtitle, regular, 14, width)) {
    cover.drawText(line, { x: MARGIN, y, size: 14, font: regular, color: rgb(0.84, 0.83, 0.82) });
    y -= 20;
  }
  cover.drawText(winAnsi(opts.productName), { x: MARGIN, y: 64, size: 10, font: regular, color: rgb(0.66, 0.64, 0.62) });

  // Content pages
  let page: PDFPage = pdf.addPage(A4);
  y = A4[1] - MARGIN;
  const newPage = () => {
    page = pdf.addPage(A4);
    y = A4[1] - MARGIN;
  };
  const ensure = (needed: number) => {
    if (y - needed < MARGIN + 30) newPage();
  };
  const text = (content: string, size: number, font: PDFFont, color = INK, indent = 0, lineGap = 1.45) => {
    for (const line of wrap(content, font, size, width - indent)) {
      ensure(size * lineGap);
      page.drawText(line, { x: MARGIN + indent, y: y - size, size, font, color });
      y -= size * lineGap;
    }
  };

  doc.sections.forEach((section, si) => {
    ensure(70);
    if (si > 0) y -= 14;
    page.drawText(String(si + 1).padStart(2, "0"), { x: MARGIN, y: y - 11, size: 11, font: bold, color: accent });
    y -= 18;
    text(section.heading, 19, bold, INK, 0, 1.3);
    page.drawRectangle({ x: MARGIN, y: y - 4, width: 40, height: 2, color: accent });
    y -= 16;

    for (const p of section.paragraphs) {
      text(p, 10.5, regular, rgb(0.2, 0.2, 0.2));
      y -= 7;
    }
    for (const b of section.bullets) {
      ensure(16);
      page.drawCircle({ x: MARGIN + 4, y: y - 7, size: 2, color: accent });
      text(b, 10.5, regular, rgb(0.2, 0.2, 0.2), 14);
      y -= 3;
    }
    if (section.table && section.table.headers.length) {
      y -= 8;
      const cols = section.table.headers.length;
      const colW = width / cols;
      const drawRow = (cells: string[], header: boolean) => {
        const font = header ? bold : regular;
        const wrapped = cells.slice(0, cols).map((c) => wrap(c ?? "", font, 9, colW - 10));
        const h = Math.max(...wrapped.map((w) => w.length), 1) * 12 + 10;
        ensure(h);
        if (header) page.drawRectangle({ x: MARGIN, y: y - h, width, height: h, color: rgb(0.04, 0.04, 0.04) });
        wrapped.forEach((lines, ci) => {
          lines.forEach((line, li) => {
            page.drawText(line, { x: MARGIN + ci * colW + 5, y: y - 14 - li * 12, size: 9, font, color: header ? rgb(1, 1, 1) : INK });
          });
        });
        y -= h;
        page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + width, y }, thickness: 0.5, color: RULE });
      };
      drawRow(section.table.headers, true);
      for (const row of section.table.rows.slice(0, 80)) drawRow(row, false);
      y -= 10;
    }
  });

  // Header/footer with page numbers on content pages
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    if (i === 0) return;
    p.drawLine({ start: { x: MARGIN, y: 40 }, end: { x: A4[0] - MARGIN, y: 40 }, thickness: 0.5, color: RULE });
    p.drawText(winAnsi(doc.title).slice(0, 80), { x: MARGIN, y: 26, size: 8, font: regular, color: MUTED });
    const label = `Page ${i} of ${pages.length - 1}`;
    p.drawText(label, { x: A4[0] - MARGIN - regular.widthOfTextAtSize(label, 8), y: 26, size: 8, font: regular, color: MUTED });
  });

  return Buffer.from(await pdf.save());
}
