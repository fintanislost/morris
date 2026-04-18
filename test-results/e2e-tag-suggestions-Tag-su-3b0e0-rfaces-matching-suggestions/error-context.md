# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e/tag-suggestions.spec.ts >> Tag suggestions >> typing an existing tag prefix surfaces matching suggestions
- Location: e2e/tag-suggestions.spec.ts:4:3

# Error details

```
Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
Call log:
  - navigating to "/items/new", waiting until "load"

```

# Test source

```ts
  1  | import { test, expect } from "@playwright/test";
  2  | 
  3  | test.describe("Tag suggestions", () => {
  4  |   test("typing an existing tag prefix surfaces matching suggestions", async ({ page }) => {
> 5  |     await page.goto("/items/new");
     |                ^ Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
  6  |     const tagsWrap = page.locator('[data-tag-input-for="themeTags"]');
  7  |     const input = tagsWrap.getByRole("combobox");
  8  |     await input.click();
  9  |     await input.fill("flo");
  10 | 
  11 |     await expect(
  12 |       page.getByRole("option", { name: /^floral$/ }),
  13 |     ).toBeVisible();
  14 |   });
  15 | 
  16 |   test("clicking a suggested tag adds it as a chip", async ({ page }) => {
  17 |     await page.goto("/items/new");
  18 |     const tagsWrap = page.locator('[data-tag-input-for="themeTags"]');
  19 |     const input = tagsWrap.getByRole("combobox");
  20 |     await input.click();
  21 |     await input.fill("flo");
  22 | 
  23 |     await page.getByRole("option", { name: /^floral$/ }).click();
  24 | 
  25 |     await expect(tagsWrap.locator("text=floral")).toBeVisible();
  26 |     await expect(input).toHaveValue("");
  27 |   });
  28 | 
  29 |   test("already-applied tags are excluded from suggestions", async ({ page }) => {
  30 |     await page.goto("/items/new");
  31 |     const tagsWrap = page.locator('[data-tag-input-for="themeTags"]');
  32 |     const input = tagsWrap.getByRole("combobox");
  33 |     await input.click();
  34 |     await input.fill("floral");
  35 |     await input.press("Enter");            // adds "floral" chip
  36 |     await input.fill("flo");
  37 | 
  38 |     const options = page.getByRole("option");
  39 |     await expect(options.filter({ hasText: /^floral$/ })).toHaveCount(0);
  40 |   });
  41 | 
  42 |   test("Add '<typed>' creates a brand-new tag", async ({ page }) => {
  43 |     const newTag = `e2e-tag-${Date.now()}`;
  44 |     await page.goto("/items/new");
  45 |     const tagsWrap = page.locator('[data-tag-input-for="themeTags"]');
  46 |     const input = tagsWrap.getByRole("combobox");
  47 |     await input.click();
  48 |     await input.fill(newTag);
  49 | 
  50 |     await page.getByRole("option", { name: new RegExp(`Add.*${newTag}`) }).click();
  51 |     await expect(tagsWrap.locator(`text=${newTag}`)).toBeVisible();
  52 |   });
  53 | });
  54 | 
```