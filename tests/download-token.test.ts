import { afterEach, describe, expect, it, vi } from "vitest";
import { createDownloadToken, verifyDownloadToken } from "@/lib/commerce/delivery";

const payload = { p: "perm-1", f: "file-1", u: "user-1" };

describe("signed download tokens", () => {
  afterEach(() => vi.useRealTimers());
  it("round-trips a valid token", () => {
    const t = createDownloadToken(payload, 300);
    expect(verifyDownloadToken(t)).toMatchObject(payload);
  });
  it("rejects a tampered payload (e.g. swapping the user)", () => {
    const [body, sig] = createDownloadToken(payload, 300).split(".");
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), u: "attacker" })).toString("base64url");
    expect(verifyDownloadToken(`${forged}.${sig}`)).toBeNull();
  });
  it("rejects garbage and truncated signatures", () => {
    expect(verifyDownloadToken("nope")).toBeNull();
    const t = createDownloadToken(payload, 300);
    expect(verifyDownloadToken(t.slice(0, -4))).toBeNull();
  });
  it("expires", () => {
    const t = createDownloadToken(payload, 60);
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 120_000);
    expect(verifyDownloadToken(t)).toBeNull();
  });
});
