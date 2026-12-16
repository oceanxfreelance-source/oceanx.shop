import { createHash } from "node:crypto";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { PALETTES, safeStem, type ProductSpec } from "./spec";
import { evaluateResolved, resolveWorkbook, type ResolvedTableSheet, type ResolvedWorkbook } from "./workbook-model";
import { buildWorkbook } from "./generate/xlsx";
import { buildPdf } from "./generate/pdf";
import { buildDocx } from "./generate/docx";
import { coverSvg, documentPreviewSvg, sheetPreviewSvg } from "./generate/visuals";
import { buildZip, licenseText, type PackagedFile } from "./generate/package";

/**
 * Turns a product spec into real files, and checks them. Pure Node code (no
 * database), so the factory, the seed script and the tests all share it.
 */

export const MIME = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pdf: "application/pdf",
  zip: "application/zip",
  svg: "image/svg+xml",
} as const;

export interface BuiltFile extends PackagedFile {
  sha256: string;
  role: "package" | "file";
}

export interface BuiltImage {
  name: string;
  data: Buffer;
  kind: "cover" | "preview";
  alt: string;
}

export interface BuildResult {
  files: BuiltFile[]; // ZIP first
  images: BuiltImage[];
  workbooks: { fileName: string; model: ResolvedWorkbook }[];
  formats: string[];
}

const sha256 = (b: Buffer) => createHash("sha256").update(b).digest("hex");

function uniqueName(name: string, used: Set<string>) {
  let n = name;
  let i = 2;
  while (used.has(n.toLowerCase())) n = name.replace(/(\.[a-z]+)$/, `-${i++}$1`);
  used.add(n.toLowerCase());
  return n;
}

function displayValue(v: unknown, format: string) {
  if (v === null || v === undefined || typeof v === "object") return "";
  if (typeof v === "number") {
    if (format === "percent") return `${(v * 100).toFixed(1)}%`;
    if (format === "date") return new Date((v - 25569) * 86400000).toISOString().slice(0, 10);
    if (format === "currency") return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v);
}

export async function buildProduct(spec: ProductSpec): Promise<BuildResult> {
  const used = new Set<string>();
  const deliverables: PackagedFile[] = [];
  const workbooks: BuildResult["workbooks"] = [];
  const images: BuiltImage[] = [];

  for (const wbSpec of spec.workbooks.slice(0, 4)) {
    const model = resolveWorkbook(wbSpec);
    const name = uniqueName(`${safeStem(wbSpec.file_name, "Workbook")}.xlsx`, used);
    const data = await buildWorkbook(model, { productName: spec.product.name, instructions: spec.product.instructions });
    deliverables.push({ name, data, mime: MIME.xlsx, format: "xlsx" });
    workbooks.push({ fileName: name, model });
  }

  for (const docSpec of spec.documents.slice(0, 6)) {
    const ext = docSpec.format;
    const name = uniqueName(`${safeStem(docSpec.file_name, "Guide")}.${ext}`, used);
    const data = ext === "pdf" ? await buildPdf(docSpec, { productName: spec.product.name }) : await buildDocx(docSpec, { productName: spec.product.name });
    deliverables.push({ name, data, mime: MIME[ext], format: ext });
  }

  const zipName = `${safeStem(spec.product.name, "OceanX-Product")}.zip`;
  const zip = await buildZip(spec.product.name, deliverables, spec.readme, licenseText(spec.product.name, spec.product.license_info));
  const files: BuiltFile[] = [
    { name: zipName, data: zip, mime: MIME.zip, format: "zip", sha256: sha256(zip), role: "package" },
    ...deliverables.map((d) => ({ ...d, sha256: sha256(d.data), role: "file" as const })),
  ];

  const formats = [...new Set(deliverables.map((d) => d.format))];
  images.push({
    name: "cover.svg",
    kind: "cover",
    alt: `${spec.product.name} cover`,
    data: Buffer.from(coverSvg({ headline: spec.cover.headline, subline: spec.cover.subline, formats, colors: PALETTES[spec.cover.palette] ?? PALETTES.ocean })),
  });

  // Previews: the first table sheet of each workbook, then the first page of each document.
  for (const [i, wb] of workbooks.entries()) {
    const sheet = wb.model.sheets.find((s): s is ResolvedTableSheet => s.kind === "table");
    if (!sheet) continue;
    const { results } = evaluateResolved(wb.model);
    const formatted = (row: number, col: number) => {
      const cell = sheet.cells.get(`${row}:${col}`);
      const column = sheet.columns[col - 1];
      if (cell?.formula) return displayValue(results.get(`${sheet.name}!${row}:${col}`), column.format);
      return displayValue(cell?.value instanceof Date ? (cell.value.getTime() / 86400000 + 25569) : cell?.value, column.format);
    };
    images.push({ name: `preview-sheet-${i + 1}.svg`, kind: "preview", alt: `${sheet.name} preview`, data: Buffer.from(sheetPreviewSvg(sheet, formatted)) });
  }
  for (const [i, doc] of spec.documents.slice(0, 2).entries()) {
    images.push({ name: `preview-doc-${i + 1}.svg`, kind: "preview", alt: `${doc.title} preview`, data: Buffer.from(documentPreviewSvg(doc)) });
  }

  return { files, images, workbooks, formats };
}

// ---------------------------------------------------------------------------
// Ethan's deterministic QA suite
// ---------------------------------------------------------------------------

export type QaStatus = "pass" | "warn" | "fail";
export interface QaCheck {
  name: string;
  status: QaStatus;
  detail: string;
}
export interface QaReport {
  passed: boolean;
  score: number; // 0-100
  checks: QaCheck[];
  summary: string;
  checkedAt: string;
}

export async function runQa(spec: ProductSpec, build: BuildResult, opts: { categorySlugs: string[] }): Promise<QaReport> {
  const checks: QaCheck[] = [];
  const add = (name: string, status: QaStatus, detail: string) => checks.push({ name, status, detail });
  const p = spec.product;

  // Listing completeness ------------------------------------------------
  add("Product name", p.name.trim().length >= 4 && p.name.length <= 120 ? "pass" : "fail", `"${p.name}"`);
  add("Short description", p.short_description.length >= 40 && p.short_description.length <= 300 ? "pass" : p.short_description.length > 0 ? "warn" : "fail", `${p.short_description.length} characters (40–300).`);
  const words = p.description.split(/\s+/).filter(Boolean).length;
  add("Full description", words >= 120 ? "pass" : words >= 60 ? "warn" : "fail", `${words} words (aim for 150–400).`);
  add("Category", opts.categorySlugs.includes(p.category_slug) ? "pass" : "fail", opts.categorySlugs.includes(p.category_slug) ? p.category_slug : `Unknown category "${p.category_slug}".`);
  add("Prices", p.suggested_price_mvr > 0 && p.suggested_price_usd > 0 ? "pass" : "warn", `MVR ${p.suggested_price_mvr} / USD ${p.suggested_price_usd} (set independently; CEO confirms).`);
  add("SEO title", p.seo_title.length > 0 && p.seo_title.length <= 60 ? "pass" : "warn", `${p.seo_title.length}/60 characters.`);
  add("SEO description", p.seo_description.length >= 50 && p.seo_description.length <= 160 ? "pass" : "warn", `${p.seo_description.length}/155 characters.`);
  add("Instructions", p.instructions.split(/\s+/).length >= 30 ? "pass" : "warn", "How-to-use instructions present.");
  add("Tags", p.tags.length >= 3 ? "pass" : "warn", `${p.tags.length} tags.`);
  add("README", spec.readme.trim().length >= 200 ? "pass" : "warn", `${spec.readme.trim().length} characters.`);
  add("Deliverables", spec.workbooks.length + spec.documents.length > 0 ? "pass" : "fail", `${spec.workbooks.length} workbook(s), ${spec.documents.length} document(s).`);

  // Workbooks -------------------------------------------------------------
  for (const wb of build.workbooks) {
    const errs = wb.model.issues.filter((i) => i.severity === "error");
    const warns = wb.model.issues.filter((i) => i.severity === "warning");
    add(`${wb.fileName}: structure`, errs.length ? "fail" : warns.length ? "warn" : "pass", errs.length ? errs.slice(0, 4).map((e) => e.message).join(" | ") : warns.length ? warns.slice(0, 3).map((w) => w.message).join(" | ") : `${wb.model.sheets.length} sheets, ${wb.model.formulaCount} formulas.`);
    const { errors } = evaluateResolved(wb.model);
    add(`${wb.fileName}: formulas evaluate`, errors.length ? "fail" : "pass", errors.length ? errors.slice(0, 4).map((e) => `${e.sheet}!${e.cell} ${e.formula} → ${e.error}`).join(" | ") : `All ${wb.model.formulaCount} formulas calculate without errors.`);
    const tables = wb.model.sheets.filter((s) => s.kind === "table");
    const sampleOk = tables.every((s) => (s as ResolvedTableSheet).sampleCount >= 3);
    add(`${wb.fileName}: example data`, sampleOk ? "pass" : "warn", sampleOk ? "Each sheet has example rows." : "Some sheets have fewer than 3 example rows.");
  }

  checks.push(...(await checkFiles(build)));
  add("Cover image", build.images.some((i) => i.kind === "cover") ? "pass" : "fail", "Generated cover.");
  add("Preview images", build.images.some((i) => i.kind === "preview") ? "pass" : "warn", `${build.images.filter((i) => i.kind === "preview").length} previews.`);

  // Content hygiene: no placeholders, contact details or claims we can't back.
  const allText = JSON.stringify(spec).toLowerCase();
  const placeholders = ["lorem ipsum", "[insert", "todo:", "xxx-", "tbd"].filter((t) => allText.includes(t));
  add("No placeholder text", placeholders.length ? "fail" : "pass", placeholders.length ? `Found: ${placeholders.join(", ")}` : "No placeholder text found.");
  const riskyClaims = ["guaranteed", "100% accurate", "official government", "certified by"].filter((t) => allText.includes(t));
  add("No unverifiable claims", riskyClaims.length ? "warn" : "pass", riskyClaims.length ? `Review wording: ${riskyClaims.join(", ")}` : "No risky claims found.");

  const fails = checks.filter((c) => c.status === "fail").length;
  const warns = checks.filter((c) => c.status === "warn").length;
  const score = Math.max(0, Math.round(100 - (fails * 100) / Math.max(checks.length, 1) - (warns * 25) / Math.max(checks.length, 1)));
  return {
    passed: fails === 0,
    score,
    checks,
    summary: fails ? `${fails} check(s) failed, ${warns} warning(s).` : warns ? `All critical checks passed with ${warns} warning(s).` : "All checks passed.",
    checkedAt: new Date().toISOString(),
  };
}

/** Opens every stored file the way a customer would. Used for all products. */
export async function checkFiles(build: Pick<BuildResult, "files" | "workbooks">): Promise<QaCheck[]> {
  const checks: QaCheck[] = [];
  const add = (name: string, status: QaStatus, detail: string) => checks.push({ name, status, detail });
  for (const f of build.files) {
    if (f.data.length === 0) {
      add(`${f.name}: integrity`, "fail", "File is empty.");
      continue;
    }
    try {
      if (f.format === "xlsx") {
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(f.data as unknown as ArrayBuffer);
        let formulas = 0;
        wb.eachSheet((ws) => ws.eachRow((row) => row.eachCell((c) => { if (c.formula) formulas++; })));
        const model = build.workbooks.find((w) => w.fileName === f.name)?.model;
        const ok = model ? formulas === model.formulaCount && wb.worksheets.length === model.sheets.length + 1 : true;
        add(`${f.name}: opens`, ok ? "pass" : "fail", `${wb.worksheets.length} sheets, ${formulas} live formulas.`);
      } else if (f.format === "pdf") {
        const pdf = await PDFDocument.load(f.data);
        add(`${f.name}: opens`, pdf.getPageCount() > 0 ? "pass" : "fail", `${pdf.getPageCount()} pages.`);
      } else if (f.format === "docx") {
        const z = await JSZip.loadAsync(f.data);
        const xml = await z.file("word/document.xml")?.async("string");
        add(`${f.name}: opens`, xml && xml.length > 500 ? "pass" : "fail", xml ? "Valid Word document." : "word/document.xml missing.");
      } else if (f.format === "zip") {
        const z = await JSZip.loadAsync(f.data);
        const names = Object.keys(z.files).filter((n) => !z.files[n].dir);
        const hasReadme = names.some((n) => n.endsWith("README.txt"));
        const hasLicense = names.some((n) => n.endsWith("LICENSE.txt"));
        const expected = build.files.filter((x) => x.role === "file").length + 2;
        if (expected === 2) {
          add(`${f.name}: opens`, names.length > 0 ? "pass" : "fail", `Valid ZIP with ${names.length} files.`);
          continue;
        }
        add(`${f.name}: package`, hasReadme && hasLicense && names.length === expected ? "pass" : "fail", `${names.length} files (README ${hasReadme ? "✓" : "missing"}, LICENSE ${hasLicense ? "✓" : "missing"}).`);
      }
    } catch (e) {
      add(`${f.name}: opens`, "fail", `Could not open: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (f.data.length > 400 * 1024 * 1024) add(`${f.name}: size`, "fail", "Over the 400 MB limit.");
  }
  return checks;
}
