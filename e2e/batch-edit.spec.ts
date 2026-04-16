import { test, expect } from "@playwright/test";
import { waitForItemGrid, SEED_ITEMS } from "./helpers";

test.describe("Batch Edit", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await waitForItemGrid(page);
  });

  test("Select button toggles batch mode", async ({ page }) => {
    await page.getByRole("button", { name: "Select" }).click();
    // Should show checkboxes
    await expect(page.getByRole("checkbox").first()).toBeVisible();
    // Button should change to Cancel
    await expect(
      page.getByRole("button", { name: "Cancel Select" }),
    ).toBeVisible();
  });

  test("clicking items in batch mode selects them", async ({ page }) => {
    await page.getByRole("button", { name: "Select" }).click();

    // Click first item card
    await page.locator("div[class*='card-interactive']").first().click();
    // Floating bar should appear
    await expect(page.getByText("1 selected")).toBeVisible();
  });

  test("floating bar shows after selection", async ({ page }) => {
    await page.getByRole("button", { name: "Select" }).click();
    // Click a card (in batch mode, cards are divs with checkboxes)
    const cards = page.locator(".card-interactive");
    await cards.first().click();

    await expect(page.getByText("1 selected")).toBeVisible();
    await expect(page.locator("select").last()).toBeVisible();
  });

  test("Cancel Select exits batch mode", async ({ page }) => {
    await page.getByRole("button", { name: "Select" }).click();
    await expect(page.getByRole("checkbox").first()).toBeVisible();

    await page.getByRole("button", { name: "Cancel Select" }).click();
    // Checkboxes should be gone
    await expect(page.getByRole("checkbox")).toHaveCount(0);
  });

  test("selecting multiple items updates count", async ({ page }) => {
    await page.getByRole("button", { name: "Select" }).click();
    const cards = page.locator(".card-interactive");
    await cards.nth(0).click();
    await cards.nth(1).click();
    await expect(page.getByText("2 selected")).toBeVisible();
  });

  test("batch API endpoint works", async ({ request }) => {
    // Move to craft room
    const res = await request.patch("/api/items/batch", {
      data: {
        ids: [SEED_ITEMS.mementoBlack.id],
        updates: { storageLocationId: "loc_craft_room" },
      },
    });
    expect(res.status()).toBe(200);
    const data = await res.json();
    expect(data.changed).toBe(1);

    // Restore original location to avoid breaking other tests
    await request.patch("/api/items/batch", {
      data: {
        ids: [SEED_ITEMS.mementoBlack.id],
        updates: { storageLocationId: "loc_ink_shelf" },
      },
    });
  });

  test("batch API validates input", async ({ request }) => {
    const res = await request.patch("/api/items/batch", {
      data: { ids: [], updates: {} },
    });
    expect(res.status()).toBe(400);
  });
});
