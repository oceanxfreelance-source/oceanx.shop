import { describe, expect, it } from "vitest";
import { sniffReceiptType } from "@/lib/commerce/orders";

const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(16).fill(0)]);

describe("sniffReceiptType (magic bytes, not declared MIME)", () => {
  it("recognises allowed formats", () => {
    expect(sniffReceiptType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(sniffReceiptType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(sniffReceiptType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(sniffReceiptType(new TextEncoder().encode("%PDF-1.7\n"))).toBe("application/pdf");
  });
  it("rejects everything else, including disguised HTML and executables", () => {
    expect(sniffReceiptType(new TextEncoder().encode("<html><script>alert(1)</script>"))).toBeNull();
    expect(sniffReceiptType(bytes(0x4d, 0x5a))).toBeNull();
    expect(sniffReceiptType(new TextEncoder().encode("RIFF\0\0\0\0WAVEfmt "))).toBeNull();
    expect(sniffReceiptType(new Uint8Array())).toBeNull();
  });
});
