import { ALLOWED_FUNCTIONS, columnLetter, evaluateWorkbook, functionsIn, type CellValue, type WorkbookGrid } from "./formula";
import { safeSheetName, type TableSheetSpec, type WorkbookSpec } from "./spec";

/**
 * Resolves a workbook spec into a concrete cell layout. The same model feeds
 * the XLSX writer and the QA evaluator, so QA tests exactly what ships.
 */

export const TITLE_ROW = 1;
export const PURPOSE_ROW = 2;
export const HEADER_ROW = 4;
export const DATA_START = 5;
export const SUMMARY_START = 4;

export type ColumnKind = TableSheetSpec["columns"][number]["type"];

export interface ResolvedColumn {
  header: string;
  letter: string;
  index: number; // 1-based
  type: ColumnKind;
  format: "text" | "number" | "currency" | "percent" | "date";
  width: number;
  options: string[] | null;
  formulaTemplate: string | null;
}

export interface ResolvedTableSheet {
  kind: "table";
  name: string;
  purpose: string;
  columns: ResolvedColumn[];
  dataStart: number;
  dataEnd: number;
  sampleCount: number;
  totalRow: number | null;
  totalColumns: string[];
  cells: Map<string, { value?: CellValue; formula?: string }>;
}

export interface ResolvedSummarySheet {
  kind: "summary";
  name: string;
  title: string;
  items: { label: string; row: number; formula: string; format: "number" | "currency" | "percent" | "text" }[];
  cells: Map<string, { value?: CellValue; formula?: string }>;
}

export interface ResolvedWorkbook {
  title: string;
  description: string;
  sheets: (ResolvedTableSheet | ResolvedSummarySheet)[];
  issues: { severity: "error" | "warning"; message: string }[];
  grid: WorkbookGrid;
  formulaCount: number;
}

const key = (r: number, c: number) => `${r}:${c}`;

function parseValue(raw: string, type: ColumnKind): CellValue {
  const s = (raw ?? "").trim();
  if (s === "") return null;
  if (type === "number" || type === "currency") {
    const n = Number(s.replace(/,/g, "").replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? n : s;
  }
  if (type === "percent") {
    const n = Number(s.replace("%", ""));
    if (!Number.isFinite(n)) return s;
    return n > 1 ? n / 100 : n;
  }
  if (type === "date") {
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return s;
  }
  return s;
}

export function resolveWorkbook(spec: WorkbookSpec): ResolvedWorkbook {
  const issues: ResolvedWorkbook["issues"] = [];
  const used = new Set<string>();
  const nameMap = new Map<string, string>(); // spec name (lower) → safe name
  const sheetSpecs = spec.sheets.slice(0, 8);

  if (sheetSpecs.length === 0) issues.push({ severity: "error", message: `Workbook "${spec.title}" has no sheets.` });

  // Reserve the generated sheet names first.
  used.add("how to use");
  if (spec.summary) used.add("dashboard");
  for (const s of sheetSpecs) nameMap.set(s.name.trim().toLowerCase(), safeSheetName(s.name, used));

  // First pass: column layout for each table sheet (needed for cross-sheet tokens).
  const layouts = sheetSpecs.map((s) => {
    const name = nameMap.get(s.name.trim().toLowerCase())!;
    const seen = new Set<string>();
    const columns: ResolvedColumn[] = s.columns.slice(0, 30).map((c, i) => {
      let header = c.header.trim() || `Column ${i + 1}`;
      if (seen.has(header.toLowerCase())) {
        issues.push({ severity: "warning", message: `${name}: duplicate column header "${header}" renamed.` });
        header = `${header} ${i + 1}`;
      }
      seen.add(header.toLowerCase());
      const format =
        c.type === "formula"
          ? c.format ?? "number"
          : c.type === "dropdown"
            ? "text"
            : c.type === "text"
              ? "text"
              : c.type;
      return {
        header,
        letter: columnLetter(i + 1),
        index: i + 1,
        type: c.type,
        format,
        width: Math.min(Math.max(Math.round(c.width || 14), 8), 50),
        options: c.type === "dropdown" ? (c.options ?? []).slice(0, 12).map((o) => o.replace(/[,"]/g, "").slice(0, 40)) : null,
        formulaTemplate: c.type === "formula" ? c.formula ?? null : null,
      };
    });
    if (columns.length === 0) issues.push({ severity: "error", message: `${name}: sheet has no columns.` });
    for (const col of columns) {
      if (col.type === "formula" && !col.formulaTemplate) issues.push({ severity: "error", message: `${name}: formula column "${col.header}" has no formula.` });
      if (col.type === "dropdown" && (!col.options || col.options.length === 0)) issues.push({ severity: "error", message: `${name}: dropdown "${col.header}" has no options.` });
    }
    const sampleCount = Math.min(s.sample_rows.length, 60);
    const emptyRows = Math.min(Math.max(Math.round(s.empty_rows || 0), 0), 300);
    const dataEnd = DATA_START + Math.max(sampleCount + emptyRows, 1) - 1;
    return { spec: s, name, columns, sampleCount, dataEnd };
  });

  const layoutByName = new Map(layouts.map((l) => [l.name.toLowerCase(), l]));
  const findLayout = (specName: string) => {
    const safe = nameMap.get(specName.trim().toLowerCase()) ?? specName.trim();
    return layoutByName.get(safe.toLowerCase());
  };

  let formulaCount = 0;
  const translate = (template: string, ctx: { sheet: string; row: number | null }) => {
    let f = template.trim();
    if (!f.startsWith("=")) f = `=${f}`;
    f = f.replace(/\{([^{}]+)\}/g, (_m, inner: string) => {
      const parts = inner.split("::");
      if (parts.length === 2) {
        const layout = findLayout(parts[0]);
        const col = layout?.columns.find((c) => c.header.toLowerCase() === parts[1].trim().toLowerCase());
        if (!layout || !col) {
          issues.push({ severity: "error", message: `${ctx.sheet}: unknown reference {${inner}} in formula ${template}` });
          return "#REF!";
        }
        return `'${layout.name}'!$${col.letter}$${DATA_START}:$${col.letter}$${layout.dataEnd}`;
      }
      const layout = layoutByName.get(ctx.sheet.toLowerCase());
      const col = layout?.columns.find((c) => c.header.toLowerCase() === inner.trim().toLowerCase());
      if (!col || ctx.row === null) {
        issues.push({ severity: "error", message: `${ctx.sheet}: unknown column {${inner}} in formula ${template}` });
        return "#REF!";
      }
      return `${col.letter}${ctx.row}`;
    });
    for (const fn of functionsIn(f)) {
      if (!ALLOWED_FUNCTIONS.has(fn)) {
        issues.push({ severity: "error", message: `${ctx.sheet}: function ${fn} is not allowed (formula ${template})` });
      }
    }
    formulaCount++;
    return f;
  };

  const sheets: ResolvedWorkbook["sheets"] = [];
  const grid: WorkbookGrid = new Map();

  for (const l of layouts) {
    const cells = new Map<string, { value?: CellValue; formula?: string }>();
    const nonFormula = l.columns.filter((c) => c.type !== "formula");
    let mismatchReported = false;

    for (let r = DATA_START; r <= l.dataEnd; r++) {
      const sampleIndex = r - DATA_START;
      const sample = sampleIndex < l.sampleCount ? l.spec.sample_rows[sampleIndex] : null;
      if (sample && sample.length !== nonFormula.length && !mismatchReported) {
        issues.push({ severity: "warning", message: `${l.name}: sample rows have ${sample.length} values for ${nonFormula.length} input columns (padded/trimmed).` });
        mismatchReported = true;
      }
      nonFormula.forEach((col, i) => {
        if (!sample) return;
        const v = parseValue(sample[i] ?? "", col.type);
        if (v !== null) cells.set(key(r, col.index), { value: v });
        if (col.options && typeof v === "string" && !col.options.includes(v)) {
          issues.push({ severity: "warning", message: `${l.name}: sample value "${v}" is not one of the dropdown options for "${col.header}".` });
        }
      });
      for (const col of l.columns) {
        if (col.type === "formula" && col.formulaTemplate) {
          cells.set(key(r, col.index), { formula: translate(col.formulaTemplate, { sheet: l.name, row: r }) });
        }
      }
    }

    const totalCols = l.spec.total_columns
      .map((h) => l.columns.find((c) => c.header.toLowerCase() === h.trim().toLowerCase()))
      .filter((c): c is ResolvedColumn => Boolean(c))
      .filter((c) => ["number", "currency", "formula", "percent"].includes(c.type));
    const totalRow = totalCols.length ? l.dataEnd + 1 : null;
    if (totalRow) {
      cells.set(key(totalRow, 1), { value: "Total" });
      for (const c of totalCols) {
        if (c.index === 1) continue;
        cells.set(key(totalRow, c.index), { formula: `=SUM(${c.letter}${DATA_START}:${c.letter}${l.dataEnd})` });
        formulaCount++;
      }
    }

    const sheet: ResolvedTableSheet = {
      kind: "table",
      name: l.name,
      purpose: l.spec.purpose,
      columns: l.columns,
      dataStart: DATA_START,
      dataEnd: l.dataEnd,
      sampleCount: l.sampleCount,
      totalRow,
      totalColumns: totalCols.map((c) => c.header),
      cells,
    };
    sheets.push(sheet);
    grid.set(l.name, { cells, maxRow: totalRow ?? l.dataEnd, maxCol: l.columns.length });
  }

  if (spec.summary && spec.summary.items.length) {
    const cells = new Map<string, { value?: CellValue; formula?: string }>();
    const items = spec.summary.items.slice(0, 30).map((it, i) => {
      const row = SUMMARY_START + i;
      const formula = translate(it.formula, { sheet: "Dashboard", row: null });
      cells.set(key(row, 1), { value: it.label });
      cells.set(key(row, 2), { formula });
      return { label: it.label, row, formula, format: it.format };
    });
    sheets.unshift({ kind: "summary", name: "Dashboard", title: spec.summary.title, items, cells });
    grid.set("Dashboard", { cells, maxRow: SUMMARY_START + items.length, maxCol: 2 });
  }

  return { title: spec.title, description: spec.description, sheets, issues, grid, formulaCount };
}

/** Evaluate all formulas; returns results keyed by sheet!row:col. */
export function evaluateResolved(model: ResolvedWorkbook) {
  return evaluateWorkbook(model.grid);
}
