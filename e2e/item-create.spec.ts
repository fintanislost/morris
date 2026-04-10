import { test, expect } from "@playwright/test";

test.describe("Create Item", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/items/new");
  });

  test("renders empty form with all sections", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Add Item" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Essentials" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Organization" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Color & Tags/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Notes" })).toBeVisible();

    await expect(page.getByLabel("Item Type *")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Name *" })).toBeVisible();
    await expect(page.getByLabel("Brand")).toBeVisible();
    await expect(page.getByLabel("Theme Tags")).toBeVisible();
    await expect(page.getByLabel("Occasion Tags")).toBeVisible();
    await expect(page.getByRole("button", { name: "Add Item" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
  });

  test("storage location dropdown loads seed locations", async ({ page }) => {
    const select = page.getByLabel("Storage Location");
    await expect(select.locator("option")).toHaveCount(7); // None + 6 locations
    await expect(select).toContainText("Craft Room > Stamp Binder 1");
    await expect(select).toContainText("Craft Room > Ink Shelf");
  });

  test("creates item with minimal fields (type + name)", async ({ page }) => {
    await page.getByLabel("Item Type *").selectOption("Stencil");
    await page.getByRole("textbox", { name: "Name *" }).fill("E2E Test Stencil");
    await page.getByRole("button", { name: "Add Item" }).click();

    await page.waitForURL(/\/items\/itm_/);
    await expect(
      page.getByRole("heading", { name: "E2E Test Stencil" }),
    ).toBeVisible();
    await expect(page.getByText("Stencil").first()).toBeVisible();
  });

  test("creates item with all fields populated", async ({ page }) => {
    await page.getByLabel("Item Type *").selectOption("ink_pad");
    await page.getByRole("textbox", { name: "Name *" }).fill("Distress Wilted Violet");
    await page.getByLabel("Brand").fill("Ranger");
    await page.getByLabel("Product Line").fill("Tim Holtz Distress");
    await page.getByLabel("SKU").fill("TDO-56355");
    await page.getByLabel("Storage Location").selectOption({ label: "Craft Room > Ink Shelf" });
    await page.getByLabel("Color Family").fill("purple");
    await page.getByLabel("Color Name").fill("Wilted Violet");

    // Add tags via TagInput
    const themeTags = page.getByLabel("Theme Tags");
    await themeTags.fill("distress");
    await themeTags.press("Enter");
    await themeTags.fill("oxide");
    await themeTags.press("Enter");

    const occasionTags = page.getByLabel("Occasion Tags");
    await occasionTags.fill("any");
    await occasionTags.press("Enter");

    await page.getByPlaceholder("Any additional notes").fill("Great for watercolor");

    await page.getByRole("button", { name: "Add Item" }).click();
    await page.waitForURL(/\/items\/itm_/);

    // Verify on detail page
    await expect(page.getByRole("heading", { name: "Distress Wilted Violet" })).toBeVisible();
    await expect(page.getByText("Ranger")).toBeVisible();
    await expect(page.getByText("Tim Holtz Distress")).toBeVisible();
    await expect(page.getByText("TDO-56355")).toBeVisible();
    await expect(page.getByText("Ink Shelf")).toBeVisible();
    await expect(page.getByText("Wilted Violet (purple)")).toBeVisible();
    await expect(page.getByText("distress", { exact: true })).toBeVisible();
    await expect(page.getByText("oxide", { exact: true })).toBeVisible();
    await expect(page.getByText("any", { exact: true })).toBeVisible();
    await expect(page.getByText("Great for watercolor")).toBeVisible();
  });

  test("creates item with uploaded image and shows it on detail page", async ({ page }) => {
    await page.getByLabel("Item Type *").selectOption("stencil");
    await page.getByRole("textbox", { name: "Name *" }).fill("Image Upload Test");

    // Upload a test image file
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles("e2e/fixtures/test-image.png");

    // Wait for upload to complete — preview should appear
    await expect(page.locator('img[alt="Preview"]')).toBeVisible({ timeout: 5000 });

    // Submit the form
    await page.getByRole("button", { name: "Add Item" }).click();
    await page.waitForURL(/\/items\/itm_/);

    // Verify image displays on detail page
    await expect(page.locator('img[alt="Image Upload Test"]')).toBeVisible();
    const imgSrc = await page.locator('img[alt="Image Upload Test"]').getAttribute("src");
    expect(imgSrc).toMatch(/\/uploads\/img_/);
  });

  test("HTML5 validation prevents submit without type", async ({ page }) => {
    await page.getByRole("textbox", { name: "Name *" }).fill("Test Item");
    await page.getByRole("button", { name: "Add Item" }).click();
    // Should NOT navigate away — still on /items/new
    await expect(page).toHaveURL("/items/new");
  });

  test("HTML5 validation prevents submit without name", async ({ page }) => {
    await page.getByLabel("Item Type *").selectOption("Stamp Set");
    await page.getByRole("button", { name: "Add Item" }).click();
    await expect(page).toHaveURL("/items/new");
  });

  test("Cancel button navigates away from form", async ({ page }) => {
    // Start fresh — go to home, then navigate to form
    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Add Item" }).click();
    await page.waitForURL("/items/new");
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.waitForURL("/", { timeout: 5000 });
    await expect(page).toHaveURL("/");
  });

  test("full CRUD lifecycle: create, view, edit, search, archive", async ({ page }) => {
    // Step 1: Create
    await page.getByLabel("Item Type *").selectOption("embossing_folder");
    await page.getByRole("textbox", { name: "Name *" }).fill("Floral Frame Folder");
    await page.getByLabel("Brand").fill("Sizzix");
    const themeTags = page.getByLabel("Theme Tags");
    await themeTags.fill("floral");
    await themeTags.press("Enter");
    await page.getByRole("button", { name: "Add Item" }).click();
    await page.waitForURL(/\/items\/itm_/);

    // Step 2: Verify detail
    await expect(page.getByRole("heading", { name: "Floral Frame Folder" })).toBeVisible();
    await expect(page.getByText("Embossing Folder").first()).toBeVisible();
    await expect(page.getByText("Sizzix")).toBeVisible();
    await expect(page.getByText("floral", { exact: true })).toBeVisible();

    // Step 3: Add sentiment
    await page.getByPlaceholder("Add a sentiment phrase").fill("Beautiful texture");
    await page.getByRole("button", { name: "Add" }).click();
    await expect(page.getByText("Beautiful texture")).toBeVisible();

    // Step 4: Edit
    await page.getByRole("button", { name: "Edit" }).click();
    await page.waitForURL(/\/edit$/);
    await page.getByRole("textbox", { name: "Name *" }).fill("Floral Frame E2E");
    await page.getByRole("button", { name: "Update Item" }).click();
    await page.waitForURL(/\/items\/itm_(?!.*edit)/);
    await expect(page.getByRole("heading", { name: "Floral Frame E2E" })).toBeVisible();

    // Step 5: Verify in search
    await page.goto("/search");
    const searchInput = page.getByRole("textbox");
    await searchInput.fill("Floral Frame E2E");
    await page.waitForResponse((r) => r.url().includes("/api/search"));
    await expect(page.getByText("Floral Frame E2E").first()).toBeVisible();

    // Step 6: Archive
    await page.getByText("Floral Frame E2E").first().click();
    await page.waitForURL(/\/items\/itm_/);
    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Archive" }).click();
    await page.waitForURL("/");
    await expect(page.getByText("Floral Frame E2E")).not.toBeVisible();
  });
});
