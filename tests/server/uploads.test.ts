import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { decodeDataUriToUploads } from "@/server/uploads";

// 1×1 transparent PNG — smallest valid PNG.
const TINY_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

describe("decodeDataUriToUploads", () => {
  let tmpUploads: string;

  beforeEach(() => {
    tmpUploads = fs.mkdtempSync(path.join(os.tmpdir(), "morris-uploads-"));
    process.env.UPLOADS_DIR = tmpUploads;
  });

  afterEach(() => {
    delete process.env.UPLOADS_DIR;
    fs.rmSync(tmpUploads, { recursive: true, force: true });
  });

  it("decodes a valid PNG data URI and writes it to uploads/", () => {
    const dataUri = `data:image/png;base64,${TINY_PNG_B64}`;
    const result = decodeDataUriToUploads(dataUri);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("unreachable");
    expect(result.path).toMatch(/^\/uploads\/img_[a-f0-9]{16}\.png$/);
    const saved = fs.readFileSync(
      path.join(tmpUploads, path.basename(result.path)),
    );
    expect(saved.length).toBeGreaterThan(0);
    expect(saved.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
  });

  it("rejects a non-data-URI string", () => {
    const result = decodeDataUriToUploads("https://example.com/x.png");
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.error).toMatch(/not a data URI/);
  });

  it("rejects a malformed data URI", () => {
    const result = decodeDataUriToUploads("data:image/png;WHAT,abc");
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.error).toMatch(/invalid data URI/);
  });

  it("rejects an unsupported content type", () => {
    const result = decodeDataUriToUploads(
      `data:application/pdf;base64,${TINY_PNG_B64}`,
    );
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.error).toMatch(/unsupported content type/);
  });

  it("rejects an oversize payload", () => {
    // 8 MB of base64 chars → ~6 MB decoded, above the 5 MB cap.
    const oversize = "A".repeat(8 * 1024 * 1024);
    const result = decodeDataUriToUploads(
      `data:image/png;base64,${oversize}`,
    );
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.error).toMatch(/exceeds/);
  });
});
