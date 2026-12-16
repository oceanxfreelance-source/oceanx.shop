import { describe, expect, it } from "vitest";
import { columnLetter, evaluateWorkbook, functionsIn, matchesCriteria, type SheetGrid, type WorkbookGrid } from "@/lib/factory/formula";

function sheet(cells: Record<string, { value?: string | number | null; formula?: string }>): SheetGrid {
  const map = new Map<string, { value?: string | number | null; formula?: string }>();
  let maxRow = 0, maxCol = 0;
  for (const [ref, c] of Object.entries(cells)) {
    const m = ref.match(/^([A-Z]+)(\d+)$/)!;
    const col = [...m[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
    const row = Number(m[2]);
    map.set(`${row}:${col}`, c);
    maxRow = Math.max(maxRow, row); maxCol = Math.max(maxCol, col);
  }
  return { cells: map, maxRow, maxCol };
}

describe("formula engine", () => {
  it("evaluates sums, conditionals and cross-sheet references", () => {
    const grid: WorkbookGrid = new Map([
      ["Data", sheet({ A1: { value: "Room" }, B1: { value: 1200 }, A2: { value: "Food" }, B2: { value: 300 }, A3: { value: "Room" }, B3: { value: 800 } })],
      ["Summary", sheet({ A1: { formula: "=SUM(Data!B1:B3)" }, A2: { formula: '=SUMIF(Data!A1:A3,"Room",Data!B1:B3)' }, A3: { formula: "=IF(A1>2000,\"High\",\"Low\")" } })],
    ]);
    const { results, errors } = evaluateWorkbook(grid);
    expect(errors).toEqual([]);
    expect(results.get("Summary!1:1")).toBe(2300);
    expect(results.get("Summary!2:1")).toBe(2000);
    expect(results.get("Summary!3:1")).toBe("High");
  });
  it("reports division by zero and circular references instead of hiding them", () => {
    const grid: WorkbookGrid = new Map([["S", sheet({ A1: { formula: "=1/0" }, B1: { formula: "=C1+1" }, C1: { formula: "=B1+1" } })]]);
    const { errors } = evaluateWorkbook(grid);
    expect(errors.some((e) => e.cell === "A1")).toBe(true);
    expect(errors.some((e) => /Circular/.test(e.error))).toBe(true);
  });
  it("matches Excel criteria", () => {
    expect(matchesCriteria(10, ">5")).toBe(true);
    expect(matchesCriteria(5, "<>5")).toBe(false);
    expect(matchesCriteria("Paid", "paid")).toBe(true);
  });
  it("extracts function names ignoring string literals", () => {
    expect(functionsIn('=IF(SUM(A1:A3)>0,"MAX(",VLOOKUP(B1,C:D,2,0))')).toEqual(["IF", "SUM", "VLOOKUP"]);
  });
  it("converts column numbers to letters", () => {
    expect([1, 26, 27, 702, 703].map(columnLetter)).toEqual(["A", "Z", "AA", "ZZ", "AAA"]);
  });
});
