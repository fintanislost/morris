import { test, expect } from "@playwright/test";
import { waitForItemGrid } from "./helpers";

test.describe("Richer Filters", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await waitForItemGrid(page);
  });

  test("filter panel renders with filter buttons", async ({ page }) => {
    await expect(page.getByRole("button", { name: /Type/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Brand/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Location/ })).toBeVisible();
  });

  test("clicking Type filter opens dropdown with options", async ({ page }) => {
    await page.getByRole("button", { name: /Type/ }).click();
    await expect(page.getByText("Stamp Set").first()).toBeVisible();
    await expect(page.getByText("Ink Pad").first()).toBeVisible();
  });

  test("selecting a single type filters items", async ({ page }) => {
    const allCount = await page.locator("a[href^='/items/']").count();

    await page.getByRole("button", { name: /Type/ }).click();
    await page.getByRole("checkbox", { name: "Ink Pad" }).check();
    await page.getByRole("heading", { name: "My Stash" }).click();

    // Wait for filtered results (fewer items)
    await expect(page.locator("a[href^='/items/']")).not.toHaveCount(allCount, { timeout: 5000 });
    await expect(page.getByText("Memento Tuxedo Black").first()).toBeVisible();
  });

  test("selecting multiple types shows union", async ({ page }) => {
    await page.getByRole("button", { name: /Type/ }).click();
    await page.getByRole("checkbox", { name: "Ink Pad" }).check();
    await page.getByRole("checkbox", { name: "Cardstock" }).check();
    await page.getByRole("heading", { name: "My Stash" }).click();
    await page.waitForTimeout(300);

    await expect(page.getByText("Memento Tuxedo Black").first()).toBeVisible();
    await expect(page.getByText("Whisper White Cardstock").first()).toBeVisible();
  });

  test("filtering by brand shows correct items", async ({ page }) => {
    const allCount = await page.locator("a[href^='/items/']").count();

    await page.getByRole("button", { name: /Brand/ }).click();
    await page.getByRole("checkbox", { name: "Tsukineko" }).check();
    await page.getByRole("heading", { name: "My Stash" }).click();

    await expect(page.locator("a[href^='/items/']")).not.toHaveCount(allCount, { timeout: 5000 });
    await expect(page.getByText("Memento Tuxedo Black").first()).toBeVisible();
  });

  test("active filter chips appear and can be removed", async ({ page }) => {
    await page.getByRole("button", { name: /Type/ }).click();
    await page.getByRole("checkbox", { name: "Ink Pad" }).check();
    await page.getByRole("heading", { name: "My Stash" }).click();

    // Filter chip should appear
    await expect(page.getByRole("button", { name: "Remove filter Ink Pad" })).toBeVisible();

    // Remove it
    await page.getByRole("button", { name: "Remove filter Ink Pad" }).click();
    await page.waitForTimeout(300);

    // All items should be back
    const cards = page.locator("a[href^='/items/']");
    const count = await cards.count();
    expect(count).toBeGreaterThan(1);
  });

  test("Clear all removes all filters", async ({ page }) => {
    await page.getByRole("button", { name: /Type/ }).click();
    await page.getByRole("checkbox", { name: "Ink Pad" }).check();
    await page.getByRole("heading", { name: "My Stash" }).click();
    await page.waitForTimeout(200);

    await page.getByText("Clear all").click();
    await page.waitForTimeout(300);

    const cards = page.locator("a[href^='/items/']");
    const count = await cards.count();
    expect(count).toBeGreaterThan(1);
  });

  test("Has Sentiments filter reduces visible items", async ({ page }) => {
    const allCount = await page.locator("a[href^='/items/']").count();

    await page.getByRole("button", { name: "Has Sentiments" }).click();
    await expect(page.locator("a[href^='/items/']")).not.toHaveCount(allCount, { timeout: 5000 });

    // Stamp sets with sentiments should be visible
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
    await expect(page.getByText("Lovely Lattice").first()).toBeVisible();
  });

  test("filter options API returns data", async ({ request }) => {
    const res = await request.get("/api/items/filter-options");
    expect(res.status()).toBe(200);
    const data = await res.json();
    expect(data.itemTypes.length).toBeGreaterThan(0);
    expect(data.brands.length).toBeGreaterThan(0);
    expect(data.locations.length).toBeGreaterThan(0);
  });
});
