import { test, expect } from "@playwright/test";

test.describe("Location name autocomplete", () => {
  test("creating a new location suggests existing names as you type", async ({ page }) => {
    await page.goto("/locations");
    await page.getByRole("button", { name: /New Location|Add Location/i }).click();

    const nameInput = page.getByRole("combobox", { name: /Name/i });
    await nameInput.click();
    await nameInput.fill("Stamp");

    // Scope to the combobox's listbox so the <select> options in the
    // Parent Location dropdown don't accidentally match.
    const listbox = page.getByRole("listbox");
    await expect(
      listbox.getByRole("option", { name: /Stamp Binder 1/ }),
    ).toBeVisible();
  });

  test("clicking an existing name fills the input (parent still picked separately)", async ({ page }) => {
    await page.goto("/locations");
    await page.getByRole("button", { name: /New Location|Add Location/i }).click();

    const nameInput = page.getByRole("combobox", { name: /Name/i });
    await nameInput.click();
    await nameInput.fill("Stamp");

    const listbox = page.getByRole("listbox");
    await listbox.getByRole("option", { name: /Stamp Binder 1/ }).click();
    await expect(nameInput).toHaveValue("Stamp Binder 1");
  });

  test("a brand-new name still saves via the Add row", async ({ page }) => {
    const fresh = `E2E Location ${Date.now()}`;
    await page.goto("/locations");
    await page.getByRole("button", { name: /New Location|Add Location/i }).click();

    const nameInput = page.getByRole("combobox", { name: /Name/i });
    await nameInput.click();
    await nameInput.fill(fresh);
    const listbox = page.getByRole("listbox");
    await listbox.getByRole("option", { name: new RegExp(`Add.*${fresh}`) }).click();

    await page.getByRole("button", { name: /^Create|^Save/ }).click();
    await expect(page.getByText(fresh)).toBeVisible();
  });
});
