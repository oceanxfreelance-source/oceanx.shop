import JSZip from "jszip";

export interface PackagedFile {
  name: string;
  data: Buffer;
  mime: string;
  format: string;
}

export function licenseText(productName: string, licenseInfo: string) {
  return `${productName}
OceanX Digital — License

${licenseInfo}

Standard terms:
- You may use this product for your own personal or business purposes.
- You may edit and customise the files for your own use.
- You may not resell, redistribute, share or publish the files, in original or modified form.
- All content is original work of OceanX Digital.

Questions: contact OceanX Digital support from your account dashboard.
`;
}

/** Organise all deliverables into a single ZIP with README and LICENSE. */
export async function buildZip(productName: string, files: PackagedFile[], readme: string, license: string) {
  const zip = new JSZip();
  const folder = zip.folder(productName.replace(/[^A-Za-z0-9 _-]+/g, "").trim().replace(/\s+/g, "-") || "OceanX-Product")!;
  folder.file("README.txt", readme);
  folder.file("LICENSE.txt", license);
  for (const f of files) {
    const sub = f.format === "xlsx" ? "Spreadsheets" : f.format === "pdf" || f.format === "docx" ? "Documents" : "Files";
    folder.file(`${sub}/${f.name}`, f.data);
  }
  const data = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 6 } });
  return data;
}
