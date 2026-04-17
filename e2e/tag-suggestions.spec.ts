import { test, expect } from "@playwright/test";

test.describe("Tag suggestions", () => {
  test("typing an existing tag prefix surfaces matching suggestions", async ({ page }) => {
    await page.goto("/items/new");
    const tagsWrap = page.locator('[data-tag-input-for="themeTags"]');
    const input = tagsWrap.getByRole("combobox");
    await input.click();
    await input.fill("flo");

    await expect(
      page.getByRole("option", { name: /^floral$/ }),
    ).toBeVisible();
  });

  test("clicking a suggested tag adds it as a chip", async ({ page }) => {
    await page.goto("/items/new");
    const tagsWrap = page.locator('[data-tag-input-for="themeTags"]');
    const input = tagsWrap.getByRole("combobox");
    await input.click();
    await input.fill("flo");

    await page.getByRole("option", { name: /^floral$/ }).click();

    await expect(tagsWrap.locator("text=floral")).toBeVisible();
    await expect(input).toHaveValue("");
  });

  test("already-applied tags are excluded from suggestions", async ({ page }) => {
    await page.goto("/items/new");
    const tagsWrap = page.locator('[data-tag-input-for="themeTags"]');
    const input = tagsWrap.getByRole("combobox");
    await input.click();
    await input.fill("floral");
    await input.press("Enter");            // adds "floral" chip
    await input.fill("flo");

    const options = page.getByRole("option");
    await expect(options.filter({ hasText: /^floral$/ })).toHaveCount(0);
  });

  test("Add '<typed>' creates a brand-new tag", async ({ page }) => {
    const newTag = `e2e-tag-${Date.now()}`;
    await page.goto("/items/new");
    const tagsWrap = page.locator('[data-tag-input-for="themeTags"]');
    const input = tagsWrap.getByRole("combobox");
    await input.click();
    await input.fill(newTag);

    await page.getByRole("option", { name: new RegExp(`Add.*${newTag}`) }).click();
    await expect(tagsWrap.locator(`text=${newTag}`)).toBeVisible();
  });
});
