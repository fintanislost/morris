import { test, expect } from "@playwright/test";
import { SEED_ITEMS, ALL_SEED_NAMES, waitForItemGrid } from "./helpers";

test.describe("Stash Home Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("displays page heading and description", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "My Stash" })).toBeVisible();
    await expect(
      page.getByText("Everything you own, organized and searchable."),
    ).toBeVisible();
  });

  test('shows "Add Item" button linking to /items/new', async ({ page }) => {
    const addBtn = page.getByRole("link", { name: "Add Item" });
    await expect(addBtn).toBeVisible();
    await expect(addBtn).toHaveAttribute("href", "/items/new");
  });

  test("renders all seed items as cards", async ({ page }) => {
    await waitForItemGrid(page);
    for (const name of ALL_SEED_NAMES) {
      await expect(page.getByText(name).first()).toBeVisible();
    }
  });

  test("item cards show type badges for all card-making types", async ({ page }) => {
    await waitForItemGrid(page);
    await expect(page.getByText("Stamp Set").first()).toBeVisible();
    await expect(page.getByText("Ink Pad").first()).toBeVisible();
    await expect(page.getByText("Cardstock").first()).toBeVisible();
    await expect(page.getByText("Stencil").first()).toBeVisible();
    await expect(page.getByText("Coordinating Die").first()).toBeVisible();
    await expect(page.getByText("Embossing Folder").first()).toBeVisible();
    await expect(page.getByText("Embellishment").first()).toBeVisible();
    await expect(page.getByText("Tool / Machine").first()).toBeVisible();
  });

  test("item cards show brand", async ({ page }) => {
    await waitForItemGrid(page);
    await expect(page.getByText("Stampin' Up!").first()).toBeVisible();
    await expect(page.getByText("Tsukineko").first()).toBeVisible();
    await expect(page.getByText("Hero Arts").first()).toBeVisible();
  });

  test("item cards show storage location", async ({ page }) => {
    await waitForItemGrid(page);
    await expect(page.getByText("Stamp Binder 1").first()).toBeVisible();
    await expect(page.getByText("Ink Shelf").first()).toBeVisible();
    await expect(page.getByText("Paper Cart").first()).toBeVisible();
  });

  test("item cards show sentiment count for stamp sets", async ({ page }) => {
    await waitForItemGrid(page);
    // Birthday Blooms has 3 sentiments — the card footer shows the count
    const bloomsCard = page.locator("a[href^='/items/itm_birthday_blooms']");
    // The sentiment icon + count are in a span
    await expect(bloomsCard.locator("text=/\\d/").first()).toBeVisible();
  });

  test("item cards show related item count", async ({ page }) => {
    await waitForItemGrid(page);
    const bloomsCard = page.locator("a[href^='/items/']").filter({ hasText: "Birthday Blooms" });
    // Birthday Blooms has 1 related item (Blooms Dies)
    await expect(bloomsCard.getByText("1").first()).toBeVisible();
  });

  test("item cards show color info for colored items", async ({ page }) => {
    await waitForItemGrid(page);
    await expect(page.getByText("Tuxedo Black").first()).toBeVisible();
    await expect(page.getByText("Whisper White").first()).toBeVisible();
  });

  test("clicking an item card navigates to detail page", async ({ page }) => {
    await waitForItemGrid(page);
    await page.getByText("Birthday Blooms").first().click();
    await expect(page).toHaveURL(`/items/${SEED_ITEMS.birthdayBlooms.id}`);
    await expect(
      page.getByRole("heading", { name: "Birthday Blooms" }),
    ).toBeVisible();
  });

  test('"Add Item" button navigates to new item form', async ({ page }) => {
    await page.getByRole("link", { name: "Add Item" }).click();
    await expect(page).toHaveURL("/items/new");
    await expect(
      page.getByRole("heading", { name: "Add Item" }),
    ).toBeVisible();
  });
});
