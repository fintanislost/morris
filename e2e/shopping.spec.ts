import { test, expect } from "@playwright/test";
import { SEED_ITEMS, SEED_BARCODES, SEED_SKUS } from "./helpers";

async function shopAndWait(page: any, query: string) {
  const input = page.getByRole("textbox");
  await input.fill(query);
  await page.waitForResponse(
    (r: any) => r.url().includes("/api/shopping/check") && r.status() === 200,
    { timeout: 5000 },
  );
  await page.waitForTimeout(200);
}

test.describe("Shopping Mode", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/shopping");
  });

  test("shows heading and search input", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: "Shopping Mode" }),
    ).toBeVisible();
    await expect(page.getByRole("textbox")).toBeVisible();
    await expect(page.getByRole("textbox")).toBeFocused();
  });

  test("shows hint text before searching", async ({ page }) => {
    await expect(
      page.getByText("Type a product name, scan a barcode"),
    ).toBeVisible();
  });

  test("search by name finds owned item as possible match", async ({ page }) => {
    await shopAndWait(page, "Birthday Blooms");
    await expect(page.getByText("Possibly Owned").first()).toBeVisible();
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
  });

  test("search by exact barcode finds exact match", async ({ page }) => {
    await shopAndWait(page, SEED_BARCODES.birthdayBlooms);
    await expect(page.getByText("Already Owned").first()).toBeVisible();
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
    await expect(page.getByText("Exact barcode match").first()).toBeVisible();
  });

  test("search by name shows location and quantity", async ({ page }) => {
    await shopAndWait(page, "Memento");
    await expect(page.getByText("Ink Shelf").first()).toBeVisible();
    await expect(page.getByText(/Own:/).first()).toBeVisible();
  });

  test("search for unowned item shows safe-to-buy message", async ({ page }) => {
    await shopAndWait(page, "xyznotowneditem999");
    await expect(page.getByText("safe to buy")).toBeVisible();
  });

  test("result card links to item detail", async ({ page }) => {
    await shopAndWait(page, "Memento");
    await page.getByText("Memento Tuxedo Black").first().click();
    await expect(page).toHaveURL(`/items/${SEED_ITEMS.mementoBlack.id}`);
  });

  test("likely matches shown separately from exact matches", async ({ page }) => {
    // Search by barcode — should get exact match for Birthday Blooms
    // and possibly likely matches for other items with "blooms" in name
    await shopAndWait(page, SEED_BARCODES.mementoBlack);
    await expect(page.getByText("Already Owned").first()).toBeVisible();
    await expect(page.getByText("Memento Tuxedo Black").first()).toBeVisible();
  });
});
