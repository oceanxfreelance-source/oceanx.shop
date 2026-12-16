/**
 * Spreadsheet formula evaluation used by QA (Ethan) and to cache computed
 * results in generated workbooks. Wraps fast-formula-parser (MIT) and adds
 * common functions it lacks.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const FormulaParser = require("fast-formula-parser");

export type CellValue = string | number | boolean | Date | null;

/** Functions the factory is allowed to use. QA rejects anything else. */
export const ALLOWED_FUNCTIONS = new Set([
  "SUM", "SUMIF", "SUMIFS", "SUMPRODUCT", "AVERAGE", "AVERAGEIF", "AVERAGEIFS", "COUNT", "COUNTA", "COUNTIF",
  "COUNTIFS", "COUNTBLANK", "MIN", "MAX", "ROUND", "ROUNDUP", "ROUNDDOWN", "ABS", "IF", "IFERROR", "IFS", "AND",
  "OR", "NOT", "TODAY", "DATE", "YEAR", "MONTH", "DAY", "DAYS", "EDATE", "EOMONTH", "NETWORKDAYS", "WEEKDAY",
  "TEXT", "CONCATENATE", "CONCAT", "LEFT", "RIGHT", "UPPER", "LOWER", "TRIM", "LEN", "VLOOKUP", "INDEX", "MATCH",
  "ISBLANK", "ISNUMBER", "MOD", "INT", "POWER", "PRODUCT",
]);

type Param = { value: unknown; isArray?: boolean; isRangeRef?: boolean; isCellRef?: boolean };

function flat(p: Param | undefined): unknown[] {
  if (!p) return [];
  const v = p.value;
  if (Array.isArray(v)) return (v as unknown[]).flat(Infinity as 1);
  return [v];
}

function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "boolean") return null;
  return null;
}

function isBlank(v: unknown) {
  return v === null || v === undefined || v === "";
}

/** Excel-style criteria matching: "=x", "<>x", ">5", "<=10", wildcards * and ?. */
export function matchesCriteria(value: unknown, criteria: unknown): boolean {
  if (typeof criteria === "number") return num(value) === criteria;
  const c = String(criteria ?? "");
  const m = c.match(/^(<=|>=|<>|=|<|>)?([\s\S]*)$/)!;
  const op = m[1] ?? "=";
  const target = m[2];
  const targetNum = target.trim() !== "" && !Number.isNaN(Number(target)) ? Number(target) : null;
  const vNum = num(value);

  if (targetNum !== null && vNum !== null) {
    switch (op) {
      case "=": return vNum === targetNum;
      case "<>": return vNum !== targetNum;
      case ">": return vNum > targetNum;
      case "<": return vNum < targetNum;
      case ">=": return vNum >= targetNum;
      case "<=": return vNum <= targetNum;
    }
  }
  if (op === "=" || op === "<>") {
    const str = isBlank(value) ? "" : String(value).toLowerCase();
    const pattern = new RegExp(
      "^" + target.toLowerCase().replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$",
      "s",
    );
    const eq = pattern.test(str);
    return op === "=" ? eq : !eq;
  }
  return false;
}

function pairs(args: Param[], start: number) {
  const out: { range: unknown[]; criteria: unknown }[] = [];
  for (let i = start; i + 1 < args.length; i += 2) out.push({ range: flat(args[i]), criteria: args[i + 1]?.value });
  return out;
}

const customFunctions = {
  MAX: (...args: Param[]) => {
    const nums = args.flatMap(flat).map(num).filter((n): n is number => n !== null);
    return nums.length ? Math.max(...nums) : 0;
  },
  MIN: (...args: Param[]) => {
    const nums = args.flatMap(flat).map(num).filter((n): n is number => n !== null);
    return nums.length ? Math.min(...nums) : 0;
  },
  COUNTA: (...args: Param[]) => args.flatMap(flat).filter((v) => !isBlank(v)).length,
  COUNTBLANK: (range: Param) => flat(range).filter(isBlank).length,
  COUNTIFS: (...args: Param[]) => {
    const conditions = pairs(args, 0);
    const n = conditions[0]?.range.length ?? 0;
    let count = 0;
    for (let i = 0; i < n; i++) if (conditions.every((c) => matchesCriteria(c.range[i], c.criteria))) count++;
    return count;
  },
  SUMIFS: (sumRange: Param, ...args: Param[]) => {
    const values = flat(sumRange);
    const conditions = pairs(args, 0);
    let total = 0;
    values.forEach((v, i) => {
      if (conditions.every((c) => matchesCriteria(c.range[i], c.criteria))) total += num(v) ?? 0;
    });
    return total;
  },
  AVERAGEIFS: (avgRange: Param, ...args: Param[]) => {
    const values = flat(avgRange);
    const conditions = pairs(args, 0);
    const picked: number[] = [];
    values.forEach((v, i) => {
      const n = num(v);
      if (n !== null && conditions.every((c) => matchesCriteria(c.range[i], c.criteria))) picked.push(n);
    });
    if (!picked.length) return FormulaParser.FormulaError.DIV0;
    return picked.reduce((a, b) => a + b, 0) / picked.length;
  },
  LEN: (text: Param) => String(text.value ?? "").length,
  MATCH: (lookup: Param, range: Param, type?: Param) => {
    const values = flat(range);
    const mode = type ? Number(type.value) : 1;
    if (mode === 0) {
      const idx = values.findIndex((v) => matchesCriteria(v, typeof lookup.value === "number" ? lookup.value : `=${lookup.value}`));
      return idx >= 0 ? idx + 1 : FormulaParser.FormulaError.NA;
    }
    let best = -1;
    values.forEach((v, i) => {
      const a = num(v);
      const b = num(lookup.value);
      if (a !== null && b !== null && (mode === 1 ? a <= b : a >= b)) best = i;
    });
    return best >= 0 ? best + 1 : FormulaParser.FormulaError.NA;
  },
};

/** Convert JS dates to Excel serial numbers (1900 date system). */
export function toExcelValue(v: CellValue): string | number | boolean | null {
  if (v instanceof Date) return v.getTime() / 86400000 + 25569;
  return v;
}

export interface SheetGrid {
  /** 1-based rows/cols. */
  cells: Map<string, { value?: CellValue; formula?: string }>;
  maxRow: number;
  maxCol: number;
}

export type WorkbookGrid = Map<string, SheetGrid>;

const key = (row: number, col: number) => `${row}:${col}`;

/**
 * Evaluate every formula in a workbook grid. Returns computed values and any
 * error results (#DIV/0!, #REF!, #NAME?, unsupported functions, cycles).
 */
export function evaluateWorkbook(grid: WorkbookGrid) {
  const results = new Map<string, unknown>(); // `${sheet}!${row}:${col}`
  const errors: { sheet: string; cell: string; formula: string; error: string }[] = [];
  const evaluating = new Set<string>();

  const valueAt = (sheet: string, row: number, col: number): unknown => {
    const s = grid.get(sheet);
    if (!s) return FormulaParser.FormulaError.REF;
    const cell = s.cells.get(key(row, col));
    if (!cell) return null;
    if (cell.formula) return evalCell(sheet, row, col, cell.formula);
    return toExcelValue(cell.value ?? null);
  };

  const parser = new FormulaParser({
    functions: customFunctions,
    onCell: ({ sheet, row, col }: { sheet: string; row: number; col: number }) => valueAt(sheet, row, col),
    onRange: (ref: { sheet: string; from: { row: number; col: number }; to: { row: number; col: number } }) => {
      const s = grid.get(ref.sheet);
      if (!s) return [[FormulaParser.FormulaError.REF]];
      const toRow = Math.min(ref.to.row, s.maxRow);
      const toCol = Math.min(ref.to.col, s.maxCol);
      const out: unknown[][] = [];
      for (let r = ref.from.row; r <= toRow; r++) {
        const row: unknown[] = [];
        for (let c = ref.from.col; c <= toCol; c++) row.push(valueAt(ref.sheet, r, c));
        out.push(row);
      }
      return out.length ? out : [[null]];
    },
  });

  function evalCell(sheet: string, row: number, col: number, formula: string): unknown {
    const id = `${sheet}!${row}:${col}`;
    if (results.has(id)) return results.get(id);
    if (evaluating.has(id)) {
      errors.push({ sheet, cell: a1(row, col), formula, error: "Circular reference" });
      return FormulaParser.FormulaError.REF;
    }
    evaluating.add(id);
    let value: unknown;
    try {
      value = parser.parse(formula.replace(/^=/, ""), { sheet, row, col });
    } catch (e) {
      value = { error: e instanceof Error ? e.message : String(e) };
    }
    evaluating.delete(id);
    if (value && typeof value === "object" && "error" in (value as object)) {
      errors.push({ sheet, cell: a1(row, col), formula, error: String((value as { error: unknown }).error) });
    }
    results.set(id, value);
    return value;
  }

  for (const [sheet, s] of grid) {
    for (const [k, cell] of s.cells) {
      if (!cell.formula) continue;
      const [row, col] = k.split(":").map(Number);
      evalCell(sheet, row, col, cell.formula);
    }
  }
  // Deduplicate errors (a cycle can be reported from several cells).
  const seen = new Set<string>();
  return {
    results,
    errors: errors.filter((e) => {
      const id = `${e.sheet}!${e.cell}`;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    }),
  };
}

export function columnLetter(col: number) {
  let s = "";
  let n = col;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export function a1(row: number, col: number) {
  return `${columnLetter(col)}${row}`;
}

/** Function names used in a formula (for the allow-list check). */
export function functionsIn(formula: string) {
  const withoutStrings = formula.replace(/"[^"]*"/g, '""').replace(/'[^']*'!/g, "S!");
  return [...withoutStrings.matchAll(/([A-Z][A-Z0-9.]*)\s*\(/gi)].map((m) => m[1].toUpperCase());
}
