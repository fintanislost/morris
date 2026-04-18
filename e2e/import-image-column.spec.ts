import { test, expect } from "@playwright/test";

type ItemsResponse = {
  items: Array<{
    name: string;
    primaryImageUrl: string | null;
  }>;
};

test.describe("Import — image column", () => {
  test("imports items with image URLs and writes to uploads/", async ({
    request,
    baseURL,
  }) => {
    // Reference the test server's own static asset so the fetch is
    // deterministic and fully local — no external network dependency.
    const imageUrl = `${baseURL ?? "http://127.0.0.1:3000"}/assets/morris.png`;

    const csv =
      "name,item type,image\n" +
      `"E2E Image Item","stamp_set","${imageUrl}"\n`;

    const res = await request.post("/api/import/csv", {
      multipart: {
        file: {
          name: "image-import.csv",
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
    const item = items.items.find((i) => i.name === "E2E Image Item");
    expect(item).toBeDefined();
    expect(item!.primaryImageUrl).toMatch(
      /^\/uploads\/img_[a-f0-9]{16}\.(jpg|png|webp|gif|svg)$/,
    );
  });

  test("invalid image URL does not block the row — item still imports, error surfaced", async ({
    request,
  }) => {
    const csv =
      "name,item type,image\n" +
      `"E2E Bad Image","stamp_set","https://definitely-not-a-real-host.invalid/x.jpg"\n`;

    const res = await request.post("/api/import/csv", {
      multipart: {
        file: {
          name: "bad-image.csv",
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
    expect(result.errors[0].message).toMatch(/image download failed/);

    const items = (await (await request.get("/api/items")).json()) as ItemsResponse;
    const item = items.items.find((i) => i.name === "E2E Bad Image");
    expect(item).toBeDefined();
    expect(item!.primaryImageUrl).toBeNull();
  });

  // Real external URL — proves the full outbound fetch path works. Gate
  // with MORRIS_E2E_SKIP_EXTERNAL=1 for CI runners without egress.
  const skipExternal = process.env.MORRIS_E2E_SKIP_EXTERNAL === "1";
  test.skip(
    skipExternal,
    "external-network test skipped via MORRIS_E2E_SKIP_EXTERNAL=1",
  );

  test("imports from a real external URL (Wikimedia SVG)", async ({ request }) => {
    const externalUrl =
      "https://upload.wikimedia.org/wikipedia/commons/b/b0/Claude_AI_symbol.svg";
    const csv =
      "name,item type,image\n" +
      `"E2E External Image","stamp_set","${externalUrl}"\n`;

    const res = await request.post("/api/import/csv", {
      multipart: {
        file: {
          name: "external-image.csv",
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
    const item = items.items.find((i) => i.name === "E2E External Image");
    expect(item).toBeDefined();
    expect(item!.primaryImageUrl).toMatch(
      /^\/uploads\/img_[a-f0-9]{16}\.svg$/,
    );

    // Prove the fetched bytes are servable.
    const fetched = await request.get(item!.primaryImageUrl!);
    expect(fetched.ok()).toBe(true);
    expect(fetched.headers()["content-type"]).toMatch(/svg/);
    const body = await fetched.text();
    expect(body).toContain("<svg");
  });
});
