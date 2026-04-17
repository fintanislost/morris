import { test, expect } from "@playwright/test";

test.describe("TagInput Component", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/items/new");
  });

  test("typing text and pressing Enter adds a tag pill", async ({ page }) => {
    const input = page.getByLabel("Theme Tags");
    await input.fill("watercolor");
    await input.press("Enter");
    await expect(page.getByRole("button", { name: "Remove watercolor" })).toBeVisible();
  });

  test("multiple tags can be added sequentially", async ({ page }) => {
    const input = page.getByLabel("Theme Tags");
    await input.fill("floral");
    await input.press("Enter");
    await input.fill("vintage");
    await input.press("Enter");
    await input.fill("garden");
    await input.press("Enter");

    await expect(page.getByRole("button", { name: "Remove floral" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove vintage" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove garden" })).toBeVisible();
  });

  test("clicking X on a tag pill removes it", async ({ page }) => {
    const input = page.getByLabel("Theme Tags");
    await input.fill("floral");
    await input.press("Enter");
    await input.fill("vintage");
    await input.press("Enter");

    await page.getByRole("button", { name: "Remove floral" }).click();
    await expect(page.getByRole("button", { name: "Remove floral" })).not.toBeVisible();
    await expect(page.getByRole("button", { name: "Remove vintage" })).toBeVisible();
  });

  test("backspace on empty input removes the last tag", async ({ page }) => {
    const input = page.getByLabel("Theme Tags");
    await input.fill("aaa");
    await input.press("Enter");
    await input.fill("bbb");
    await input.press("Enter");
    await input.fill("ccc");
    await input.press("Enter");

    // Input should be empty now, press Backspace
    await input.press("Backspace");
    await expect(page.getByRole("button", { name: "Remove ccc" })).not.toBeVisible();
    await expect(page.getByRole("button", { name: "Remove aaa" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove bbb" })).toBeVisible();
  });

  test("duplicate tags are silently rejected", async ({ page }) => {
    const input = page.getByLabel("Theme Tags");
    await input.fill("birthday");
    await input.press("Enter");
    await input.fill("birthday");
    await input.press("Enter");

    const removeBtns = page.getByRole("button", { name: "Remove birthday" });
    await expect(removeBtns).toHaveCount(1);
  });

  test("tags are normalized to lowercase", async ({ page }) => {
    const input = page.getByLabel("Theme Tags");
    await input.fill("BIRTHDAY");
    await input.press("Enter");

    await expect(page.getByRole("button", { name: "Remove birthday" })).toBeVisible();
  });

  test("blur abandons typed text when suggestField is active", async ({ page }) => {
    // Theme Tags has `suggestField="themeTag"`, so blurring with a partial
    // typed value should NOT commit a chip — matches ValueCombobox semantics.
    // The legacy (no-suggestField) path still blur-commits; that branch is
    // gated in TagInput's onBlur handler.
    const input = page.getByLabel("Theme Tags");
    await input.fill("autumn");
    // Click somewhere else to blur
    await page.getByLabel("Color Family").click();

    await expect(page.getByRole("button", { name: "Remove autumn" })).not.toBeVisible();
  });

  test("placeholder disappears after first tag is added", async ({ page }) => {
    const input = page.getByLabel("Theme Tags");
    await expect(input).toHaveAttribute("placeholder", /Type a tag/);
    await input.fill("test");
    await input.press("Enter");
    await expect(input).toHaveAttribute("placeholder", "");
  });

  test("placeholder reappears when all tags are removed", async ({ page }) => {
    const input = page.getByLabel("Theme Tags");
    await input.fill("test");
    await input.press("Enter");
    await expect(input).toHaveAttribute("placeholder", "");

    await page.getByRole("button", { name: "Remove test" }).click();
    await expect(input).toHaveAttribute("placeholder", /Type a tag/);
  });

  test("theme and occasion tag inputs work independently", async ({ page }) => {
    const themeInput = page.getByLabel("Theme Tags");
    const occasionInput = page.getByLabel("Occasion Tags");

    await themeInput.fill("floral");
    await themeInput.press("Enter");
    await occasionInput.fill("birthday");
    await occasionInput.press("Enter");

    // Theme container should only have floral
    const themeContainer = themeInput.locator("..");
    await expect(themeContainer.getByRole("button", { name: "Remove floral" })).toBeVisible();
    await expect(themeContainer.getByRole("button", { name: "Remove birthday" })).not.toBeVisible();

    // Occasion container should only have birthday
    const occasionContainer = occasionInput.locator("..");
    await expect(occasionContainer.getByRole("button", { name: "Remove birthday" })).toBeVisible();
    await expect(occasionContainer.getByRole("button", { name: "Remove floral" })).not.toBeVisible();
  });
});
