import { test, expect } from "@playwright/test";

test.describe("Locations Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/locations");
  });

  test("displays heading and description", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: "Storage Locations" }),
    ).toBeVisible();
    await expect(
      page.getByText("Organize where your stash lives"),
    ).toBeVisible();
  });

  test("renders seed location tree", async ({ page }) => {
    await expect(page.getByText("Craft Room")).toBeVisible();
    await expect(page.getByText("Stamp Binder 1")).toBeVisible();
    await expect(page.getByText("Stamp Binder 2")).toBeVisible();
    await expect(page.getByText("Die Storage Drawer")).toBeVisible();
    await expect(page.getByText("Ink Shelf")).toBeVisible();
    await expect(page.getByText("Paper Cart")).toBeVisible();
  });

  test("child locations are nested under parent", async ({ page }) => {
    // The nested container should have border-l class for indentation
    const nestedContainer = page.locator(".border-l");
    await expect(nestedContainer).toBeVisible();
    await expect(nestedContainer.getByText("Stamp Binder 1")).toBeVisible();
  });

  test('"Add Location" button toggles form visibility', async ({ page }) => {
    // Form not visible initially
    await expect(page.getByLabel("Name", { exact: false })).not.toBeVisible();

    // Click to open
    await page.getByRole("button", { name: "Add Location" }).click();
    await expect(page.getByLabel("Name", { exact: false })).toBeVisible();
    await expect(page.getByLabel("Parent Location")).toBeVisible();
    await expect(page.getByLabel("Note")).toBeVisible();

    // Click Cancel to close
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByLabel("Name", { exact: false })).not.toBeVisible();
  });

  test("creates a new top-level location", async ({ page }) => {
    await page.getByRole("button", { name: "Add Location" }).click();
    await page.getByLabel("Name", { exact: false }).fill("Closet Shelf");
    await page.getByLabel("Note").fill("Upper shelf");
    await page.getByRole("button", { name: "Create Location" }).click();

    await expect(page.getByText("Closet Shelf")).toBeVisible();
  });

  test("creates a nested child location", async ({ page }) => {
    await page.getByRole("button", { name: "Add Location" }).click();
    await page.getByLabel("Name", { exact: false }).fill("Top Drawer");
    await page
      .getByLabel("Parent Location")
      .selectOption({ label: "Craft Room > Die Storage Drawer" });
    await page.getByRole("button", { name: "Create Location" }).click();

    await expect(page.getByText("Top Drawer")).toBeVisible();
  });

  test("parent dropdown shows flattened hierarchy", async ({ page }) => {
    await page.getByRole("button", { name: "Add Location" }).click();
    const select = page.getByLabel("Parent Location");
    await expect(select).toContainText("None (top level)");
    await expect(select).toContainText("Craft Room");
    await expect(select).toContainText("Craft Room > Stamp Binder 1");
    await expect(select).toContainText("Craft Room > Die Storage Drawer");
  });

  test("name is required to create location", async ({ page }) => {
    await page.getByRole("button", { name: "Add Location" }).click();
    // Leave name empty, try to submit
    await page.getByRole("button", { name: "Create Location" }).click();
    // Should stay on the same page — HTML5 validation prevents submission
    await expect(page).toHaveURL("/locations");
  });

  test("clicking a location name navigates to location detail", async ({ page }) => {
    await page.getByRole("link", { name: "Stamp Binder 1" }).click();
    await expect(page).toHaveURL(/\/locations\/loc_binder_1/);
    await expect(page.getByRole("heading", { name: "Stamp Binder 1" })).toBeVisible();
    // Should show items at this location
    await expect(page.getByText("Birthday Blooms")).toBeVisible();
    // Back link should work
    await page.getByText("Back to locations").click();
    await expect(page).toHaveURL("/locations");
  });

  test("location detail shows items and count", async ({ page }) => {
    await page.getByRole("link", { name: "Ink Shelf" }).click();
    await expect(page).toHaveURL(/\/locations\/loc_ink_shelf/);
    await expect(page.getByText(/\d+ items? stored here/)).toBeVisible();
    await expect(page.getByText("Memento Tuxedo Black")).toBeVisible();
  });
});
