import { test, expect } from "@playwright/test";

// 1×1 transparent PNG — same constant used in the other import specs.
const TINY_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

type ItemsResponse = {
  items: Array<{ name: string; primaryImageUrl: string | null }>;
};

// Regression for a wizard bug where the CSV `image` column had no
// matching entry in MORRIS_FIELDS / KNOWN_ALIASES, so the mapping screen
// left it as "— Skip —" and no image was ever persisted. Items appeared
// in the stash with names/types but no images, and the uploads dir stayed
// empty. Server-side `autoDetectMapping` recognised the column, but the
// UI always posted an explicit mapping that excluded it, overriding the
// server default.
test.describe("import wizard maps the image column", () => {
  test("auto-maps `image` and populates primaryImageUrl after import", async ({
    page,
  }) => {
    const csv =
      "name,itemType,image\n" +
      `"E2E Wizard Image","stamp_set","data:image/png;base64,${TINY_PNG_B64}"\n`;

    await page.goto("/import");
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "wizard-image.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv),
    });

    await expect(page.getByText("Map Columns")).toBeVisible();

    // The row for the `image` column must be auto-mapped to the Image
    // field — not left on "— Skip —". We locate the row by the header
    // label on the left column.
    const imageRow = page
      .locator("div.grid.grid-cols-3")
      .filter({ has: page.locator("span", { hasText: /^image$/ }) });
    await expect(imageRow.locator("select")).toHaveValue("primaryImageUrl");

    await page.getByRole("button", { name: /Import/ }).click();
    await expect(page.getByText("Import Complete")).toBeVisible({
      timeout: 10000,
    });

    const res = await page.request.get("/api/items");
    const items = (await res.json()) as ItemsResponse;
    const item = items.items.find((i) => i.name === "E2E Wizard Image");
    expect(item).toBeDefined();
    expect(item!.primaryImageUrl).toMatch(
      /^\/uploads\/img_[a-f0-9]{16}\.png$/,
    );
  });
});
