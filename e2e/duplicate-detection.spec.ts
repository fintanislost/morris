import { test, expect } from "@playwright/test";
import { SEED_BARCODES } from "./helpers";

test.describe("Better Duplicate Detection", () => {
  test("shopping check surfaces fuzzy match for misspelled name", async ({ page }) => {
    await page.goto("/shopping");
    const input = page.locator("#shopping-search");
    await input.fill("Brithday Bloms"); // misspelled
    await page.waitForResponse(
      (r) => r.url().includes("/api/shopping/check") && r.status() === 200,
    );
    await page.waitForTimeout(300);

    // Should find Birthday Blooms as a likely match despite misspelling
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
  });

  test("exact barcode match ranks above fuzzy matches", async ({ page }) => {
    await page.goto("/shopping");
    const input = page.locator("#shopping-search");
    await input.fill(SEED_BARCODES.birthdayBlooms);
    await page.waitForResponse(
      (r) => r.url().includes("/api/shopping/check") && r.status() === 200,
    );
    await page.waitForTimeout(200);

    await expect(page.getByText("Already Owned").first()).toBeVisible();
    await expect(page.getByText("Exact barcode match").first()).toBeVisible();
  });

  test("fuzzy match does not flag completely different names", async ({ page }) => {
    await page.goto("/shopping");
    const input = page.locator("#shopping-search");
    await input.fill("xyzcompletely different product");
    await page.waitForResponse(
      (r) => r.url().includes("/api/shopping/check") && r.status() === 200,
    );
    await page.waitForTimeout(200);

    await expect(page.getByText("safe to buy")).toBeVisible();
  });

  test("duplicate check API returns matches for similar names", async ({ request }) => {
    const res = await request.get(
      "/api/items/check-duplicate?name=Birthday%20Bloom",
    );
    expect(res.status()).toBe(200);
    const data = await res.json();
    expect(data.duplicates.length).toBeGreaterThan(0);
    expect(data.duplicates[0].name).toBe("Birthday Blooms");
  });

  test("duplicate check API returns empty for unique names", async ({ request }) => {
    const res = await request.get(
      "/api/items/check-duplicate?name=Completely%20Unique%20XYZ",
    );
    expect(res.status()).toBe(200);
    const data = await res.json();
    expect(data.duplicates).toHaveLength(0);
  });

  test("item create form shows duplicate warning on name blur", async ({ page }) => {
    await page.goto("/items/new");
    const nameInput = page.getByRole("textbox", { name: "Name *" });

    // Type a name similar to an existing item
    await nameInput.fill("Birthday Bloom");
    // Blur to trigger check
    await page.getByLabel("Brand").click();

    // Wait for the duplicate warning to appear
    await expect(
      page.getByText("Possible duplicates in your stash"),
    ).toBeVisible({ timeout: 5000 });
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
  });

  test("duplicate warning disappears when name changes sufficiently", async ({ page }) => {
    await page.goto("/items/new");
    const nameInput = page.getByRole("textbox", { name: "Name *" });

    // Trigger warning
    await nameInput.fill("Birthday Bloom");
    await page.getByLabel("Brand").click();
    await expect(
      page.getByText("Possible duplicates"),
    ).toBeVisible({ timeout: 5000 });

    // Change to something unique
    await nameInput.fill("Completely Unique Widget XYZ");
    await page.getByLabel("Brand").click();
    await page.waitForTimeout(500);

    await expect(page.getByText("Possible duplicates")).not.toBeVisible();
  });
});
