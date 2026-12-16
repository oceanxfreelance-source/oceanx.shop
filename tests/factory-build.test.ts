import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import ExcelJS from "exceljs";
import { buildProduct, checkFiles } from "@/lib/factory/build";
import { STARTER_SPECS } from "@/lib/factory/starter-specs";
import { productSpecSchema } from "@/lib/factory/spec";

describe("AI Product Factory build (real files)", () => {
  for (const spec of STARTER_SPECS) {
    it(`builds valid, working files for "${spec.product.name}"`, async () => {
      expect(productSpecSchema.safeParse(spec).success).toBe(true);
      const build = await buildProduct(spec);
      // Every generated file opens and the package contains README + LICENSE.
      const checks = await checkFiles(build);
      const failed = checks.filter((c) => c.status === "fail");
      expect(failed, JSON.stringify(failed)).toEqual([]);
      const zip = build.files.find((f) => f.format === "zip")!;
      const names = Object.keys((await JSZip.loadAsync(zip.data)).files);
      expect(names.some((n) => n.endsWith("README.txt"))).toBe(true);
      // Workbooks have live formulas and no formula errors.
      for (const wb of build.workbooks) {
        expect(wb.model.formulaCount).toBeGreaterThan(0);
        expect(wb.model.issues).toEqual([]);
        const file = build.files.find((f) => f.name === wb.fileName)!;
        const x = new ExcelJS.Workbook();
        await x.xlsx.load(file.data as unknown as ArrayBuffer);
        let formulas = 0;
        x.eachSheet((ws) => ws.eachRow((r) => r.eachCell((c) => { if (c.formula) formulas++; })));
        expect(formulas).toBe(wb.model.formulaCount);
      }
      expect(build.images.length).toBeGreaterThan(0);
    });
  }
});
