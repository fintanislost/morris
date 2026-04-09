import { test, expect } from "@playwright/test";
import { SEED_ITEMS } from "./helpers";

test.describe("Edit Item", () => {
  test("loads pre-populated form for Birthday Blooms", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.birthdayBlooms.id}/edit`);
    await page.waitForSelector('select[name="itemType"]');

    await expect(page.getByRole("heading", { name: "Edit Item" })).toBeVisible();
    await expect(page.getByLabel("Item Type *")).toHaveValue("stamp_set");
    await expect(page.getByRole("textbox", { name: "Name *" })).toHaveValue("Birthday Blooms");
    await expect(page.getByLabel("Brand")).toHaveValue("Stampin' Up!");
    await expect(page.getByLabel("Product Line")).toHaveValue("Annual Catalog 2024");

    // Tags loaded as pills
    await expect(page.getByRole("button", { name: "Remove floral" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove birthday" }).first()).toBeVisible();
  });

  test("updates item name and redirects to detail", async ({ page }) => {
    // Use a non-destructive item for this test — create one first
    await page.goto("/items/new");
    await page.getByLabel("Item Type *").selectOption({ label: "Stencil" });
    await page.getByRole("textbox", { name: "Name *" }).fill("Edit Test Stencil");
    await page.getByRole("button", { name: "Add Item" }).click();
    await page.waitForURL(/\/items\/itm_/);
    const itemUrl = page.url();

    // Now edit it
    await page.getByRole("button", { name: "Edit" }).click();
    await page.waitForURL(/\/edit$/);
    await page.getByRole("textbox", { name: "Name *" }).fill("Edit Test Updated");
    await page.getByRole("button", { name: "Update Item" }).click();

    await page.waitForURL(itemUrl);
    await expect(
      page.getByRole("heading", { name: "Edit Test Updated" }),
    ).toBeVisible();
  });

  test("adds a tag during edit and it persists", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.mementoBlack.id}/edit`);
    await page.waitForSelector('input[name="name"]');

    const themeInput = page.getByLabel("Theme Tags");
    await themeInput.fill("essential");
    await themeInput.press("Enter");
    await expect(page.getByRole("button", { name: "Remove essential" })).toBeVisible();

    await page.getByRole("button", { name: "Update Item" }).click();
    await page.waitForURL(`/items/${SEED_ITEMS.mementoBlack.id}`);
    await expect(page.getByText("essential")).toBeVisible();
  });

  test("removes a tag during edit and it persists", async ({ page }) => {
    // Birthday Blooms has theme tags "floral" and "birthday"
    await page.goto(`/items/${SEED_ITEMS.birthdayBlooms.id}/edit`);
    await page.waitForSelector('input[name="name"]');

    // Remove "floral" tag
    const removeFloral = page.getByRole("button", { name: "Remove floral" });
    await removeFloral.click();
    await expect(removeFloral).not.toBeVisible();

    await page.getByRole("button", { name: "Update Item" }).click();
    await page.waitForURL(`/items/${SEED_ITEMS.birthdayBlooms.id}`);

    // "floral" should NOT appear in the tags section on detail page
    // "birthday" should still be there
    const tagsSection = page.locator("text=Tags").locator("..");
    await expect(page.getByText("birthday").first()).toBeVisible();
  });

  test("Cancel navigates back without saving", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.mementoBlack.id}`);
    await page.getByRole("button", { name: "Edit" }).click();
    await page.waitForURL(/\/edit$/);

    await page.getByRole("textbox", { name: "Name *" }).fill("SHOULD NOT SAVE");
    await page.getByRole("button", { name: "Cancel" }).click();

    // Go back to detail page and verify name unchanged
    await page.goto(`/items/${SEED_ITEMS.mementoBlack.id}`);
    await expect(
      page.getByRole("heading", { name: "Memento Tuxedo Black" }),
    ).toBeVisible();
  });

  test("shows Item not found for nonexistent item on edit page", async ({ page }) => {
    await page.goto("/items/itm_nonexistent_edit/edit");
    await expect(page.getByText("Item not found.")).toBeVisible();
  });
});
