import ExcelJS from "exceljs";
import { DATA_START, HEADER_ROW, PURPOSE_ROW, SUMMARY_START, TITLE_ROW, evaluateResolved, type ResolvedWorkbook } from "../workbook-model";
import { toExcelValue } from "../formula";

const INK = "FF0A0A0A";
const ACCENT = "FF0E7490";
const STRIPE = "FFFAFAF9";
const BORDER = "FFE7E5E4";

const NUM_FORMATS = {
  number: "#,##0.##",
  currency: "#,##0.00",
  percent: "0.0%",
  date: "dd-mmm-yyyy",
  text: "@",
} as const;

function cleanResult(v: unknown) {
  if (v === null || v === undefined) return undefined;
  if (typeof v === "object") return undefined; // formula error → let Excel compute
  if (typeof v === "number" && !Number.isFinite(v)) return undefined;
  return v as string | number | boolean;
}

/** Build an .xlsx file from a resolved workbook model. */
export async function buildWorkbook(model: ResolvedWorkbook, opts: { productName: string; instructions: string; accent?: string }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "OceanX Digital";
  wb.company = "OceanX Digital";
  wb.title = model.title;
  wb.subject = opts.productName;
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true; // Excel recalculates everything on open

  const { results } = evaluateResolved(model);
  const resultAt = (sheet: string, row: number, col: number) => cleanResult(results.get(`${sheet}!${row}:${col}`));

  // --- How to Use --------------------------------------------------------
  const guide = wb.addWorksheet("How to Use", { properties: { tabColor: { argb: ACCENT } }, views: [{ showGridLines: false }] });
  guide.getColumn(1).width = 3;
  guide.getColumn(2).width = 100;
  guide.getCell("B2").value = model.title;
  guide.getCell("B2").font = { name: "Calibri", size: 20, bold: true, color: { argb: INK } };
  guide.getCell("B3").value = `${opts.productName} · OceanX Digital`;
  guide.getCell("B3").font = { size: 11, color: { argb: ACCENT } };
  guide.getCell("B5").value = model.description;
  guide.getCell("B5").alignment = { wrapText: true, vertical: "top" };
  let r = 7;
  guide.getCell(`B${r++}`).value = "Sheets in this workbook";
  guide.getCell(`B${r - 1}`).font = { bold: true, size: 13 };
  for (const s of model.sheets) {
    const text = s.kind === "table" ? `• ${s.name} — ${s.purpose}` : `• ${s.name} — ${s.title}`;
    guide.getCell(`B${r}`).value = text;
    guide.getCell(`B${r}`).alignment = { wrapText: true };
    r++;
  }
  r++;
  guide.getCell(`B${r++}`).value = "Instructions";
  guide.getCell(`B${r - 1}`).font = { bold: true, size: 13 };
  for (const line of opts.instructions.replace(/[#*_`]/g, "").split(/\n+/).map((l) => l.trim()).filter(Boolean)) {
    guide.getCell(`B${r}`).value = line;
    guide.getCell(`B${r}`).alignment = { wrapText: true };
    r++;
  }
  r++;
  guide.getCell(`B${r++}`).value = "Tips";
  guide.getCell(`B${r - 1}`).font = { bold: true, size: 13 };
  for (const tip of [
    "Type only in white cells. Shaded columns contain formulas and calculate automatically.",
    "Example rows are included to show how the sheet works — replace or delete them.",
    "Need more rows? Copy the last row down so the formulas come with it.",
    "Works in Microsoft Excel, Google Sheets, LibreOffice and Numbers.",
  ]) {
    guide.getCell(`B${r}`).value = `• ${tip}`;
    guide.getCell(`B${r}`).alignment = { wrapText: true };
    r++;
  }

  // --- Sheets ---------------------------------------------------------------
  for (const sheet of model.sheets) {
    if (sheet.kind === "summary") {
      const ws = wb.addWorksheet(sheet.name, { properties: { tabColor: { argb: INK } }, views: [{ showGridLines: false }] });
      ws.getColumn(1).width = 42;
      ws.getColumn(2).width = 22;
      ws.getCell("A1").value = sheet.title;
      ws.getCell("A1").font = { size: 18, bold: true, color: { argb: INK } };
      ws.getCell("A2").value = "Calculated automatically from your data.";
      ws.getCell("A2").font = { italic: true, color: { argb: "FF78716C" } };
      for (const it of sheet.items) {
        const label = ws.getCell(it.row, 1);
        label.value = it.label;
        label.font = { size: 12 };
        const cell = ws.getCell(it.row, 2);
        cell.value = { formula: it.formula.replace(/^=/, ""), result: resultAt(sheet.name, it.row, 2) } as ExcelJS.CellFormulaValue;
        cell.font = { size: 12, bold: true };
        cell.numFmt = NUM_FORMATS[it.format] ?? NUM_FORMATS.number;
        cell.alignment = { horizontal: "right" };
        for (const c of [label, cell]) {
          c.border = { bottom: { style: "thin", color: { argb: BORDER } } };
        }
      }
      ws.getRow(SUMMARY_START - 1).height = 6;
      continue;
    }

    const ws = wb.addWorksheet(sheet.name, {
      views: [{ state: "frozen", ySplit: HEADER_ROW, showGridLines: false }],
      properties: { tabColor: { argb: ACCENT } },
    });
    const lastCol = sheet.columns.length;
    sheet.columns.forEach((c) => (ws.getColumn(c.index).width = c.width));

    ws.mergeCells(TITLE_ROW, 1, TITLE_ROW, Math.max(lastCol, 1));
    ws.getCell(TITLE_ROW, 1).value = sheet.name;
    ws.getCell(TITLE_ROW, 1).font = { size: 16, bold: true, color: { argb: INK } };
    ws.getRow(TITLE_ROW).height = 26;
    ws.mergeCells(PURPOSE_ROW, 1, PURPOSE_ROW, Math.max(lastCol, 1));
    ws.getCell(PURPOSE_ROW, 1).value = sheet.purpose;
    ws.getCell(PURPOSE_ROW, 1).font = { italic: true, color: { argb: "FF78716C" } };

    const header = ws.getRow(HEADER_ROW);
    header.height = 22;
    for (const c of sheet.columns) {
      const cell = header.getCell(c.index);
      cell.value = c.header;
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: INK } };
      cell.alignment = { vertical: "middle", horizontal: c.format === "text" ? "left" : "center", wrapText: true };
    }
    ws.autoFilter = { from: { row: HEADER_ROW, column: 1 }, to: { row: HEADER_ROW, column: lastCol } };

    for (let row = DATA_START; row <= sheet.dataEnd; row++) {
      for (const c of sheet.columns) {
        const cell = ws.getCell(row, c.index);
        const model = sheet.cells.get(`${row}:${c.index}`);
        if (model?.formula) {
          cell.value = { formula: model.formula.replace(/^=/, ""), result: resultAt(sheet.name, row, c.index) } as ExcelJS.CellFormulaValue;
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FDFA" } };
          cell.font = { color: { argb: "FF115E59" } };
        } else if (model?.value !== undefined && model.value !== null) {
          cell.value = model.value instanceof Date ? model.value : (toExcelValue(model.value) as string | number | boolean);
        }
        cell.numFmt = NUM_FORMATS[c.format];
        cell.border = { bottom: { style: "hair", color: { argb: BORDER } } };
        if (!model?.formula && (row - DATA_START) % 2 === 1) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: STRIPE } };
        }
        if (c.options?.length) {
          cell.dataValidation = {
            type: "list",
            allowBlank: true,
            formulae: [`"${c.options.join(",").slice(0, 250)}"`],
            showErrorMessage: true,
            errorTitle: "Choose from the list",
            error: `Allowed: ${c.options.join(", ")}`,
          };
        }
        if (c.type === "date") {
          cell.dataValidation = { type: "date", operator: "greaterThan", allowBlank: true, formulae: [new Date(1990, 0, 1)], showErrorMessage: true, error: "Enter a valid date" };
        }
      }
    }

    if (sheet.totalRow) {
      for (const c of sheet.columns) {
        const cell = ws.getCell(sheet.totalRow, c.index);
        const model = sheet.cells.get(`${sheet.totalRow}:${c.index}`);
        if (model?.formula) {
          cell.value = { formula: model.formula.replace(/^=/, ""), result: resultAt(sheet.name, sheet.totalRow, c.index) } as ExcelJS.CellFormulaValue;
          cell.numFmt = NUM_FORMATS[c.format];
        } else if (model?.value) {
          cell.value = model.value as string;
        }
        cell.font = { bold: true };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF5F5F4" } };
        cell.border = { top: { style: "thin", color: { argb: INK } } };
      }
    }
    ws.pageSetup = { orientation: lastCol > 6 ? "landscape" : "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `${HEADER_ROW}:${HEADER_ROW}` };
    ws.headerFooter = { oddFooter: `&L${opts.productName}&ROceanX Digital · Page &P of &N` };
  }

  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer as ArrayBuffer);
}
