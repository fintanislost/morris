import { test, expect } from "@playwright/test";

test.describe("Packaging Scan", () => {
  test("Scan Packaging button visible on new item form", async ({ page }) => {
    await page.goto("/items/new");
    await expect(
      page.getByRole("button", { name: "Scan Packaging" }),
    ).toBeVisible();
  });

  test("clicking Scan Packaging opens modal", async ({ page }) => {
    await page.goto("/items/new");
    await page.getByRole("button", { name: "Scan Packaging" }).click();
    await expect(
      page.getByRole("heading", { name: "Scan Packaging" }),
    ).toBeVisible();
    await expect(
      page.getByText("Take a photo of the product packaging"),
    ).toBeVisible();
  });

  test("uploading image shows extracted fields", async ({ page }) => {
    await page.goto("/items/new");
    await page.getByRole("button", { name: "Scan Packaging" }).click();

    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles("e2e/fixtures/ocr-test.png");

    // Wait for OCR and extraction
    await expect(page.getByText("Extracted fields")).toBeVisible({
      timeout: 30000,
    });
    // Should show editable fields (use modal-specific IDs to avoid strict conflict)
    await expect(page.locator("#pkg-name")).toBeVisible();
    await expect(page.locator("#pkg-brand")).toBeVisible();
    await expect(page.locator("#pkg-sku")).toBeVisible();
  });

  test("close button dismisses modal", async ({ page }) => {
    await page.goto("/items/new");
    await page.getByRole("button", { name: "Scan Packaging" }).click();
    await expect(page.getByText("Take a photo")).toBeVisible();

    await page.getByLabel("Close").click();
    await expect(page.getByText("Take a photo")).not.toBeVisible();
  });

  test("Scan Packaging button not visible on edit form", async ({ page }) => {
    // Edit an existing item — scan button should not appear
    await page.goto("/items/itm_birthday_blooms/edit");
    await page.waitForSelector('input[name="name"]');
    await expect(
      page.getByRole("button", { name: "Scan Packaging" }),
    ).not.toBeVisible();
  });
});
