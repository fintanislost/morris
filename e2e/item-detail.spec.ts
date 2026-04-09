import { test, expect } from "@playwright/test";
import { SEED_ITEMS } from "./helpers";

test.describe("Item Detail Page", () => {
  test("shows full details for Birthday Blooms", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.birthdayBlooms.id}`);
    await expect(page.getByRole("heading", { name: "Birthday Blooms" })).toBeVisible();
    await expect(page.getByText("Stamp Set").first()).toBeVisible();
    await expect(page.getByText("Stampin' Up!").first()).toBeVisible();
    await expect(page.getByText("Annual Catalog 2024").first()).toBeVisible();
    await expect(page.getByText("Stamp Binder 1").first()).toBeVisible();
    await expect(page.getByText(/1\s*each/).first()).toBeVisible();
  });

  test("shows theme and occasion tags", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.birthdayBlooms.id}`);
    await expect(page.getByText("floral").first()).toBeVisible();
    await expect(page.getByText("birthday").first()).toBeVisible();
    await expect(page.getByText("celebration").first()).toBeVisible();
  });

  test("shows all 3 sentiments for Birthday Blooms", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.birthdayBlooms.id}`);
    await expect(page.getByText("Happy Birthday!")).toBeVisible();
    await expect(page.getByText("Wishing you a wonderful day")).toBeVisible();
    await expect(page.getByText("Make a wish!")).toBeVisible();
  });

  test("shows related item (Blooms Dies as Matching Die)", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.birthdayBlooms.id}`);
    await expect(page.getByText("Blooms Dies")).toBeVisible();
    await expect(page.getByText("Matching Die").first()).toBeVisible();
  });

  test("clicking related item navigates to it", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.birthdayBlooms.id}`);
    await page.getByRole("link", { name: /Blooms Dies/ }).click();
    await expect(page).toHaveURL(`/items/${SEED_ITEMS.bloomsDie.id}`);
    await expect(page.getByRole("heading", { name: "Blooms Dies" })).toBeVisible();
  });

  test("bidirectional relationship visible on target item", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.bloomsDie.id}`);
    await expect(page.getByText("Birthday Blooms")).toBeVisible();
  });

  test("shows empty sentiments message for items without sentiments", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.mementoBlack.id}`);
    await expect(page.getByText("No sentiments added yet")).toBeVisible();
  });

  test("shows empty relationships message for items without relationships", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.mementoBlack.id}`);
    await expect(page.getByText("No related items linked yet")).toBeVisible();
  });

  test("shows color info for colored items", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.mementoBlack.id}`);
    await expect(page.getByText("Tuxedo Black (black)")).toBeVisible();
  });

  test("shows quantity for consumable items", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.whisperWhite.id}`);
    await expect(page.getByText("40 sheets")).toBeVisible();
  });

  test('"Back to stash" link navigates home', async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.birthdayBlooms.id}`);
    await page.getByText("Back to stash").click();
    await expect(page).toHaveURL("/");
  });

  test("Edit button navigates to edit page", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.birthdayBlooms.id}`);
    await page.getByRole("button", { name: "Edit" }).click();
    await expect(page).toHaveURL(`/items/${SEED_ITEMS.birthdayBlooms.id}/edit`);
  });

  test("displays 'Item not found.' for nonexistent ID", async ({ page }) => {
    await page.goto("/items/itm_does_not_exist_999");
    await expect(page.getByText("Item not found.")).toBeVisible();
    await expect(page.getByText("Back to stash")).toBeVisible();
  });

  test("adds a new sentiment via inline form", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.birthdayBlooms.id}`);
    await page.getByPlaceholder("Add a sentiment phrase").fill("Many happy returns!");
    await page.getByPlaceholder("Category").fill("birthday");
    await page.getByRole("button", { name: "Add" }).click();

    await expect(page.getByText("Many happy returns!")).toBeVisible();
  });

  test("links a relationship via inline form", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.lovelyLattice.id}`);
    await page.getByRole("button", { name: "Link Item" }).click();

    // Wait for the relationship form selects to appear
    const formSelects = page.locator("form select");
    await formSelects.first().waitFor({ state: "visible" });

    // Wait for API to populate the item select options
    await page.waitForFunction(() => {
      const selects = document.querySelectorAll("form select");
      if (!selects[0]) return false;
      return selects[0].querySelectorAll("option").length > 1;
    });

    // Select Rose Garden Stencil by its ID value
    await formSelects.first().selectOption(SEED_ITEMS.roseStencil.id);
    await formSelects.last().selectOption("companion_stencil");

    await page.getByRole("button", { name: "Link", exact: true }).click();

    // Wait for the page to refresh and show the linked item
    await expect(page.getByText("Rose Garden Stencil").first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("Companion Stencil").first()).toBeVisible();
  });
});
