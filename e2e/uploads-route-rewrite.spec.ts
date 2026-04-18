import { test, expect } from "@playwright/test";

// 1×1 transparent PNG — same constant used in the other image tests.
const TINY_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

type ItemsResponse = {
  items: Array<{ name: string; primaryImageUrl: string | null }>;
};

test.describe("/uploads/* route rewrite (desktop parity)", () => {
  // The rewrite ensures that the browser-facing `/uploads/<filename>` URL
  // that the DB stores resolves regardless of whether the file lives in
  // public/uploads/ (web) or a runtime-configured UPLOADS_DIR (desktop).
  // Before this fix, desktop builds that set UPLOADS_DIR outside `public/`
  // returned 404 for every imported image.
  test("stored /uploads/<filename> URL serves image bytes via the rewrite", async ({
    request,
  }) => {
    const csv =
      "name,item type,image\n" +
      `"E2E Rewrite Check","stamp_set","data:image/png;base64,${TINY_PNG_B64}"\n`;

    const res = await request.post("/api/import/csv", {
      multipart: {
        file: {
          name: "rewrite-check.csv",
          mimeType: "text/csv",
          buffer: Buffer.from(csv),
        },
      },
    });
    expect(res.ok()).toBe(true);

    const items = (await (await request.get("/api/items")).json()) as ItemsResponse;
    const item = items.items.find((i) => i.name === "E2E Rewrite Check");
    expect(item).toBeDefined();
    const url = item!.primaryImageUrl!;
    expect(url).toMatch(/^\/uploads\/img_[a-f0-9]{16}\.png$/);

    // The key assertion: fetching the stored URL directly (not the
    // /api/uploads/... path) serves the PNG bytes via the rewrite.
    const fetched = await request.get(url);
    expect(fetched.ok()).toBe(true);
    expect(fetched.headers()["content-type"]).toMatch(/^image\/png/);
    const bytes = await fetched.body();
    // PNG signature.
    expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  });
});
