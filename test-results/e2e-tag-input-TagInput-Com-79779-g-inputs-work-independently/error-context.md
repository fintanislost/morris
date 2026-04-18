# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e/tag-input.spec.ts >> TagInput Component >> theme and occasion tag inputs work independently
- Location: e2e/tag-input.spec.ts:103:3

# Error details

```
Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
Call log:
  - navigating to "/items/new", waiting until "load"

```

# Test source

```ts
  1   | import { test, expect } from "@playwright/test";
  2   | 
  3   | test.describe("TagInput Component", () => {
  4   |   test.beforeEach(async ({ page }) => {
> 5   |     await page.goto("/items/new");
      |                ^ Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
  6   |   });
  7   | 
  8   |   test("typing text and pressing Enter adds a tag pill", async ({ page }) => {
  9   |     const input = page.getByLabel("Theme Tags");
  10  |     await input.fill("watercolor");
  11  |     await input.press("Enter");
  12  |     await expect(page.getByRole("button", { name: "Remove watercolor" })).toBeVisible();
  13  |   });
  14  | 
  15  |   test("multiple tags can be added sequentially", async ({ page }) => {
  16  |     const input = page.getByLabel("Theme Tags");
  17  |     await input.fill("floral");
  18  |     await input.press("Enter");
  19  |     await input.fill("vintage");
  20  |     await input.press("Enter");
  21  |     await input.fill("garden");
  22  |     await input.press("Enter");
  23  | 
  24  |     await expect(page.getByRole("button", { name: "Remove floral" })).toBeVisible();
  25  |     await expect(page.getByRole("button", { name: "Remove vintage" })).toBeVisible();
  26  |     await expect(page.getByRole("button", { name: "Remove garden" })).toBeVisible();
  27  |   });
  28  | 
  29  |   test("clicking X on a tag pill removes it", async ({ page }) => {
  30  |     const input = page.getByLabel("Theme Tags");
  31  |     await input.fill("floral");
  32  |     await input.press("Enter");
  33  |     await input.fill("vintage");
  34  |     await input.press("Enter");
  35  | 
  36  |     await page.getByRole("button", { name: "Remove floral" }).click();
  37  |     await expect(page.getByRole("button", { name: "Remove floral" })).not.toBeVisible();
  38  |     await expect(page.getByRole("button", { name: "Remove vintage" })).toBeVisible();
  39  |   });
  40  | 
  41  |   test("backspace on empty input removes the last tag", async ({ page }) => {
  42  |     const input = page.getByLabel("Theme Tags");
  43  |     await input.fill("aaa");
  44  |     await input.press("Enter");
  45  |     await input.fill("bbb");
  46  |     await input.press("Enter");
  47  |     await input.fill("ccc");
  48  |     await input.press("Enter");
  49  | 
  50  |     // Input should be empty now, press Backspace
  51  |     await input.press("Backspace");
  52  |     await expect(page.getByRole("button", { name: "Remove ccc" })).not.toBeVisible();
  53  |     await expect(page.getByRole("button", { name: "Remove aaa" })).toBeVisible();
  54  |     await expect(page.getByRole("button", { name: "Remove bbb" })).toBeVisible();
  55  |   });
  56  | 
  57  |   test("duplicate tags are silently rejected", async ({ page }) => {
  58  |     const input = page.getByLabel("Theme Tags");
  59  |     await input.fill("birthday");
  60  |     await input.press("Enter");
  61  |     await input.fill("birthday");
  62  |     await input.press("Enter");
  63  | 
  64  |     const removeBtns = page.getByRole("button", { name: "Remove birthday" });
  65  |     await expect(removeBtns).toHaveCount(1);
  66  |   });
  67  | 
  68  |   test("tags are normalized to lowercase", async ({ page }) => {
  69  |     const input = page.getByLabel("Theme Tags");
  70  |     await input.fill("BIRTHDAY");
  71  |     await input.press("Enter");
  72  | 
  73  |     await expect(page.getByRole("button", { name: "Remove birthday" })).toBeVisible();
  74  |   });
  75  | 
  76  |   test("blur commits current input as a tag", async ({ page }) => {
  77  |     const input = page.getByLabel("Theme Tags");
  78  |     await input.fill("autumn");
  79  |     // Click somewhere else to blur
  80  |     await page.getByLabel("Color Family").click();
  81  | 
  82  |     await expect(page.getByRole("button", { name: "Remove autumn" })).toBeVisible();
  83  |   });
  84  | 
  85  |   test("placeholder disappears after first tag is added", async ({ page }) => {
  86  |     const input = page.getByLabel("Theme Tags");
  87  |     await expect(input).toHaveAttribute("placeholder", /Type a tag/);
  88  |     await input.fill("test");
  89  |     await input.press("Enter");
  90  |     await expect(input).toHaveAttribute("placeholder", "");
  91  |   });
  92  | 
  93  |   test("placeholder reappears when all tags are removed", async ({ page }) => {
  94  |     const input = page.getByLabel("Theme Tags");
  95  |     await input.fill("test");
  96  |     await input.press("Enter");
  97  |     await expect(input).toHaveAttribute("placeholder", "");
  98  | 
  99  |     await page.getByRole("button", { name: "Remove test" }).click();
  100 |     await expect(input).toHaveAttribute("placeholder", /Type a tag/);
  101 |   });
  102 | 
  103 |   test("theme and occasion tag inputs work independently", async ({ page }) => {
  104 |     const themeInput = page.getByLabel("Theme Tags");
  105 |     const occasionInput = page.getByLabel("Occasion Tags");
```