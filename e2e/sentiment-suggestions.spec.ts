import { test, expect } from "@playwright/test";

test.describe("Sentiment autocomplete", () => {
  test("typing a partial sentiment surfaces matches from across the stash", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Birthday Blooms/i }).click();
    await page.waitForURL(/\/items\/itm_/);

    const sentimentInput = page.getByPlaceholder("Add a sentiment phrase...");
    await sentimentInput.click();
    await sentimentInput.fill("happy");

    await expect(
      page.getByRole("option", { name: /Happy Birthday/i }),
    ).toBeVisible();
  });

  test("selecting a suggestion fills the input then saves as an exact duplicate-text record", async ({ page }) => {
    await page.goto("/");
    // Use Lovely Lattice (not Birthday Blooms) so "Happy Birthday!" isn't
    // already applied — we want to verify cross-item sentiment suggestion.
    await page.getByRole("link", { name: /Lovely Lattice/i }).click();
    await page.waitForURL(/\/items\/itm_/);

    const sentimentInput = page.getByPlaceholder("Add a sentiment phrase...");
    await sentimentInput.click();
    await sentimentInput.fill("happy");
    await page.getByRole("option", { name: /Happy Birthday/i }).click();
    await expect(sentimentInput).toHaveValue("Happy Birthday!");

    await page.getByRole("button", { name: /^Add$/ }).click();
    await expect(page.getByText("Happy Birthday!").first()).toBeVisible();
  });

  test("typing a novel sentiment offers an Add row and saves as-is", async ({ page }) => {
    const fresh = `E2E sentiment ${Date.now()}`;
    await page.goto("/");
    await page.getByRole("link", { name: /Birthday Blooms/i }).click();
    await page.waitForURL(/\/items\/itm_/);

    const sentimentInput = page.getByPlaceholder("Add a sentiment phrase...");
    await sentimentInput.click();
    await sentimentInput.fill(fresh);
    await page.getByRole("option", { name: new RegExp(`Add.*${fresh}`) }).click();

    await page.getByRole("button", { name: /^Add$/ }).click();
    await expect(page.getByText(fresh).first()).toBeVisible();
  });
});
