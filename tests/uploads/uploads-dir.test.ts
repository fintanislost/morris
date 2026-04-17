import { describe, it, expect, beforeEach, vi } from "vitest";

describe("uploads directory selection", () => {
  beforeEach(() => {
    delete process.env.UPLOADS_DIR;
    vi.resetModules();
  });

  it("falls back to public/uploads when UPLOADS_DIR is unset", async () => {
    const { getUploadsDir } = await import("@/app/api/uploads/_lib");
    expect(getUploadsDir()).toMatch(/public[\\/]uploads$/);
  });

  it("uses UPLOADS_DIR when set", async () => {
    process.env.UPLOADS_DIR = "/tmp/morris-uploads";
    const { getUploadsDir } = await import("@/app/api/uploads/_lib");
    expect(getUploadsDir()).toBe("/tmp/morris-uploads");
  });
});
