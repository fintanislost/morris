import { test, expect } from "@playwright/test";

// 1×1 transparent PNG — smallest valid PNG. Same constant used in the
// decodeDataUriToUploads unit tests.
const TINY_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

type ItemsResponse = {
  items: Array<{ name: string; primaryImageUrl: string | null }>;
};

test.describe("Import — image column (data URI)", () => {
  test("imports an inline data URI and serves the decoded bytes", async ({
    request,
  }) => {
    const dataUri = `data:image/png;base64,${TINY_PNG_B64}`;
    const csv =
      "name,item type,image\n" +
      `"E2E Data URI Item","stamp_set","${dataUri}"\n`;

    const res = await request.post("/api/import/csv", {
      multipart: {
        file: {
          name: "data-uri.csv",
          mimeType: "text/csv",
          buffer: Buffer.from(csv),
        },
      },
    });
    expect(res.ok()).toBe(true);

    const result = (await res.json()) as {
      imported: number;
      errors: Array<{ row: number; message: string }>;
    };
    expect(result.imported).toBe(1);
    expect(result.errors).toEqual([]);

    const items = (await (await request.get("/api/items")).json()) as ItemsResponse;
    const item = items.items.find((i) => i.name === "E2E Data URI Item");
    expect(item).toBeDefined();
    expect(item!.primaryImageUrl).toMatch(/^\/uploads\/img_[a-f0-9]{16}\.png$/);

    // Prove the decoded bytes round-trip through the uploads route.
    const fetched = await request.get(item!.primaryImageUrl!);
    expect(fetched.ok()).toBe(true);
    const bytes = await fetched.body();
    // PNG signature.
    expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  });

  test("malformed data URI does not block the row", async ({ request }) => {
    const csv =
      "name,item type,image\n" +
      `"E2E Broken Data URI","stamp_set","data:image/png;garbage,aaa"\n`;

    const res = await request.post("/api/import/csv", {
      multipart: {
        file: {
          name: "broken-data-uri.csv",
          mimeType: "text/csv",
          buffer: Buffer.from(csv),
        },
      },
    });
    expect(res.ok()).toBe(true);
    const result = (await res.json()) as {
      imported: number;
      errors: Array<{ row: number; message: string }>;
    };
    expect(result.imported).toBe(1);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0].message).toMatch(/image import failed/);

    const items = (await (await request.get("/api/items")).json()) as ItemsResponse;
    const item = items.items.find((i) => i.name === "E2E Broken Data URI");
    expect(item).toBeDefined();
    expect(item!.primaryImageUrl).toBeNull();
  });
});
