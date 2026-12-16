import {
  AlignmentType, BorderStyle, Document, Footer, HeadingLevel, Packer, PageNumber, Paragraph, ShadingType, Table,
  TableCell, TableRow, TextRun, WidthType,
} from "docx";
import type { DocumentSpec } from "../spec";

/** Editable Word document with OceanX styling and page numbers. */
export async function buildDocx(doc: DocumentSpec, opts: { productName: string }) {
  const children: (Paragraph | Table)[] = [
    new Paragraph({ children: [new TextRun({ text: "OceanX Digital", bold: true, color: "0E7490", size: 20 })], spacing: { after: 400 } }),
    new Paragraph({ text: doc.title, heading: HeadingLevel.TITLE, spacing: { after: 160 } }),
    new Paragraph({ children: [new TextRun({ text: doc.subtitle, color: "57534E", size: 26 })], spacing: { after: 480 } }),
  ];

  for (const section of doc.sections) {
    children.push(new Paragraph({ text: section.heading, heading: HeadingLevel.HEADING_1, spacing: { before: 360, after: 160 } }));
    for (const p of section.paragraphs) children.push(new Paragraph({ children: [new TextRun({ text: p, size: 22 })], spacing: { after: 140, line: 300 } }));
    for (const b of section.bullets) children.push(new Paragraph({ children: [new TextRun({ text: b, size: 22 })], bullet: { level: 0 }, spacing: { after: 80 } }));
    if (section.table && section.table.headers.length) {
      const cols = section.table.headers.length;
      const border = { style: BorderStyle.SINGLE, size: 4, color: "E7E5E4" };
      const cell = (text: string, header: boolean) =>
        new TableCell({
          children: [new Paragraph({ children: [new TextRun({ text, bold: header, color: header ? "FFFFFF" : "1C1917", size: 20 })] })],
          shading: header ? { type: ShadingType.CLEAR, color: "auto", fill: "0A0A0A" } : undefined,
          margins: { top: 80, bottom: 80, left: 100, right: 100 },
          borders: { top: border, bottom: border, left: border, right: border },
        });
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({ tableHeader: true, children: section.table.headers.map((h) => cell(h, true)) }),
            ...section.table.rows.slice(0, 100).map(
              (row) => new TableRow({ children: Array.from({ length: cols }, (_, i) => cell(row[i] ?? "", false)) }),
            ),
          ],
        }),
      );
      children.push(new Paragraph({ text: "" }));
    }
  }

  const document = new Document({
    creator: "OceanX Digital",
    title: doc.title,
    description: opts.productName,
    styles: { default: { document: { run: { font: "Calibri" } } } },
    sections: [
      {
        properties: { page: { margin: { top: 1200, bottom: 1200, left: 1200, right: 1200 } } },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: `${opts.productName} · OceanX Digital · Page `, size: 16, color: "78716C" }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: "78716C" }),
                  new TextRun({ text: " of ", size: 16, color: "78716C" }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: "78716C" }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
  return Buffer.from(await Packer.toBuffer(document));
}
