import { z } from "zod";

/**
 * The structured product specification Nova produces. Deterministic code
 * turns it into real files; Ethan's QA validates the result.
 *
 * Spreadsheet formulas use header tokens instead of cell addresses:
 *   {Column Header}            → the same-row cell in that column
 *   {Sheet Name::Column Header} → that column's whole data range on a sheet
 * Example row formula:  =IFERROR({Quantity}*{Unit Price},0)
 * Example summary:      =SUM({Expenses::Amount})
 */

export const columnSchema = z.object({
  header: z.string().describe("Column header shown in row 1. Unique within the sheet."),
  type: z.enum(["text", "number", "currency", "percent", "date", "formula", "dropdown"]),
  width: z.number().int().describe("Column width in characters (8-50)."),
  formula: z
    .string()
    .nullable()
    .describe("Required when type is formula. Row formula using {Header} tokens, e.g. =IFERROR({Qty}*{Price},0)."),
  format: z.enum(["text", "number", "currency", "percent", "date"]).nullable().describe("Number format for formula results."),
  options: z.array(z.string()).nullable().describe("Allowed values when type is dropdown (max 12, short)."),
});

export const tableSheetSchema = z.object({
  name: z.string().describe("Sheet tab name, max 28 chars, letters/numbers/spaces only."),
  purpose: z.string().describe("One sentence explaining what this sheet is for."),
  columns: z.array(columnSchema),
  sample_rows: z
    .array(z.array(z.string()))
    .describe("Realistic example rows. One string per NON-formula column, in column order. Dates as YYYY-MM-DD, numbers without units."),
  empty_rows: z.number().int().describe("Extra blank rows with formulas pre-filled for the customer (10-200)."),
  total_columns: z.array(z.string()).describe("Headers of numeric/currency/formula columns to total in a Total row. Empty for none."),
});

export const summaryItemSchema = z.object({
  label: z.string(),
  formula: z.string().describe("Formula using {Sheet::Column} range tokens, e.g. =SUM({Sales::Amount})."),
  format: z.enum(["number", "currency", "percent", "text"]),
});

export const workbookSchema = z.object({
  file_name: z.string().describe("File name without extension, e.g. Guesthouse-Booking-Tracker."),
  title: z.string(),
  description: z.string(),
  sheets: z.array(tableSheetSchema),
  summary: z
    .object({ title: z.string(), items: z.array(summaryItemSchema) })
    .nullable()
    .describe("Optional dashboard sheet with key figures."),
});

export const documentSectionSchema = z.object({
  heading: z.string(),
  paragraphs: z.array(z.string()),
  bullets: z.array(z.string()),
  table: z.object({ headers: z.array(z.string()), rows: z.array(z.array(z.string())) }).nullable(),
});

export const documentSchema = z.object({
  file_name: z.string().describe("File name without extension."),
  title: z.string(),
  subtitle: z.string(),
  format: z.enum(["pdf", "docx"]),
  sections: z.array(documentSectionSchema),
});

export const productSpecSchema = z.object({
  product: z.object({
    name: z.string(),
    short_description: z.string().describe("Max 300 characters."),
    description: z.string().describe("Full product description in Markdown (headings, bullet lists). 150-400 words."),
    category_slug: z.string().describe("One of the provided category slugs."),
    tags: z.array(z.string()),
    target_customer: z.string(),
    use_cases: z.array(z.string()),
    suggested_price_mvr: z.number().describe("Suggested price in MVR."),
    suggested_price_usd: z.number().describe("Suggested price in USD, set independently (not a conversion)."),
    pricing_rationale: z.string(),
    seo_title: z.string().describe("Max 60 characters."),
    seo_description: z.string().describe("Max 155 characters."),
    instructions: z.string().describe("How to use the product, Markdown, step by step."),
    license_info: z.string(),
  }),
  research_notes: z.string().describe("Requirements analysis: who it is for, problems solved, assumptions. Demand is unvalidated."),
  workbooks: z.array(workbookSchema),
  documents: z.array(documentSchema),
  readme: z.string().describe("Plain-text README for the ZIP package."),
  cover: z.object({
    headline: z.string().describe("Short cover headline (max 40 chars)."),
    subline: z.string().describe("Max 70 chars."),
    palette: z.enum(["ocean", "forest", "sunset", "midnight", "royal", "sand", "slate", "coral"]),
  }),
});

export type ProductSpec = z.infer<typeof productSpecSchema>;
export type WorkbookSpec = z.infer<typeof workbookSchema>;
export type TableSheetSpec = z.infer<typeof tableSheetSchema>;
export type DocumentSpec = z.infer<typeof documentSchema>;

export const PALETTES: Record<ProductSpec["cover"]["palette"], [string, string]> = {
  ocean: ["#0f172a", "#0e7490"],
  forest: ["#14532d", "#15803d"],
  sunset: ["#1c1917", "#c2410c"],
  midnight: ["#0a0a0a", "#4338ca"],
  royal: ["#3b0764", "#be185d"],
  sand: ["#1c1917", "#a16207"],
  slate: ["#1e293b", "#475569"],
  coral: ["#4c0519", "#e11d48"],
};

/** Normalise a file name stem: safe characters only. */
export function safeStem(name: string, fallback = "file") {
  const s = name
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[^A-Za-z0-9 _-]+/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);
  return s || fallback;
}

export function safeSheetName(name: string, used: Set<string>) {
  const base = name.replace(/[\\/?*[\]:']/g, "").trim().slice(0, 28) || "Sheet";
  let candidate = base;
  let i = 2;
  while (used.has(candidate.toLowerCase())) candidate = `${base.slice(0, 25)} ${i++}`;
  used.add(candidate.toLowerCase());
  return candidate;
}
