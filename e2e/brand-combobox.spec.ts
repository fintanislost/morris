import { test, expect } from "@playwright/test";

test.describe("Brand combobox", () => {
  test("typing an existing brand prefix surfaces matching suggestions", async ({ page }) => {
    await page.goto("/items/new");
    const brand = page.getByLabel("Brand");
    await brand.click();
    await brand.fill("Stam");

    // Seed data includes "Stampin' Up!" — should show up as an option.
    const listbox = page.getByRole("listbox");
    await expect(listbox).toBeVisible();
    await expect(listbox.getByRole("option", { name: /Stampin' Up!/ })).toBeVisible();
  });

  test("clicking a suggestion commits it as the brand value", async ({ page }) => {
    await page.goto("/items/new");
    const brand = page.getByLabel("Brand");
    await brand.click();
    await brand.fill("Stam");

    const option = page.getByRole("option", { name: /Stampin' Up!/ });
    await option.click();

    await expect(brand).toHaveValue("Stampin' Up!");
    await expect(page.getByRole("listbox")).toBeHidden();
  });

  test("typing a brand that doesn't exist offers an Add option", async ({ page }) => {
    await page.goto("/items/new");
    const brand = page.getByLabel("Brand");
    await brand.click();
    await brand.fill("Peters Stamp Company");

    const addOption = page.getByRole("option", { name: /Add.*Peters Stamp Company/ });
    await expect(addOption).toBeVisible();
  });

  test("saving an item with a new brand records exactly what was typed", async ({ page }) => {
    const newBrand = `E2E Brand ${Date.now()}`;
    await page.goto("/items/new");

    await page.getByLabel("Item Type *").selectOption("Stencil");
    await page.getByRole("textbox", { name: "Name *" }).fill("Combobox Test Stencil");

    const brand = page.getByLabel("Brand");
    await brand.click();
    await brand.fill(newBrand);
    // Commit via the Add action in the dropdown
    await page.getByRole("option", { name: new RegExp(`Add.*${newBrand}`) }).click();
    await expect(brand).toHaveValue(newBrand);

    await page.getByRole("button", { name: "Add Item" }).click();
    await page.waitForURL(/\/items\/itm_/);
    await expect(page.getByText(newBrand).first()).toBeVisible();

    // And on re-entering the form for a new item, the just-added brand should
    // now be suggested — proving we round-trip through the suggest endpoint.
    await page.goto("/items/new");
    const brand2 = page.getByLabel("Brand");
    await brand2.click();
    await brand2.fill(newBrand.slice(0, 8));
    await expect(
      page.getByRole("option", { name: new RegExp(newBrand) }),
    ).toBeVisible();
  });

  test("arrow keys + Enter commits the highlighted suggestion", async ({ page }) => {
    await page.goto("/items/new");
    const brand = page.getByLabel("Brand");
    await brand.click();
    await brand.fill("Stam");
    // Wait for the API-backed option, not just the listbox — the listbox
    // becomes visible as soon as the "Add 'Stam'" row renders, which is
    // before the /api/suggest response arrives.
    await expect(
      page.getByRole("option", { name: /Stampin' Up!/ }),
    ).toBeVisible();

    await brand.press("ArrowDown");
    await brand.press("Enter");

    await expect(brand).toHaveValue("Stampin' Up!");
  });
});
