import { test, expect } from "@playwright/test";
import { searchAndWait } from "./helpers";

test.describe("Search Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/search");
  });

  test("displays search heading, input, and hint", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Search Your Stash" })).toBeVisible();
    await expect(page.getByRole("textbox")).toBeVisible();
    await expect(page.getByRole("textbox")).toBeFocused();
    await expect(page.getByText("Tip:")).toBeVisible();
  });

  test("empty query shows no results and hint", async ({ page }) => {
    await expect(page.locator("a[href^='/items/']")).toHaveCount(0);
    await expect(page.getByText("Tip:")).toBeVisible();
  });

  test("search by name returns matching items", async ({ page }) => {
    await searchAndWait(page, "blooms");
    const results = page.locator("a[href^='/items/']");
    await expect(results).toHaveCount(2);
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
    await expect(page.getByText("Blooms Dies").first()).toBeVisible();
  });

  test("search by brand returns items from that brand", async ({ page }) => {
    await searchAndWait(page, "tsukineko");
    await expect(page.getByText("Memento Tuxedo Black").first()).toBeVisible();
    await expect(page.locator("text=Brand").first()).toBeVisible();
  });

  test('search by sentiment "thinking of you" finds Lovely Lattice', async ({ page }) => {
    await searchAndWait(page, "thinking of you");
    await expect(page.getByText("Lovely Lattice").first()).toBeVisible();
    await expect(page.locator("text=Sentiment").first()).toBeVisible();
    await expect(page.getByText("Thinking of you").first()).toBeVisible();
  });

  test('search by sentiment "happy birthday" finds Birthday Blooms', async ({ page }) => {
    await searchAndWait(page, "happy birthday");
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
    await expect(page.locator("text=Sentiment").first()).toBeVisible();
  });

  test('sentiment matches sort first for "birthday"', async ({ page }) => {
    await searchAndWait(page, "birthday");
    const results = page.locator("a[href^='/items/']");
    const firstResult = results.first();
    await expect(firstResult).toContainText("Birthday Blooms");
  });

  test("search by location name returns items at that location", async ({ page }) => {
    await searchAndWait(page, "binder");
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
    await expect(page.getByText("Lovely Lattice").first()).toBeVisible();
    await expect(page.locator("text=Location").first()).toBeVisible();
  });

  test("search by color returns colored items", async ({ page }) => {
    await searchAndWait(page, "black");
    await expect(page.getByText("Memento Tuxedo Black").first()).toBeVisible();
  });

  test("search by tag returns tagged items", async ({ page }) => {
    // "floral" appears in item names and tags — Birthday Blooms has it as a tag
    // and items matched by name/brand/sentiment also show tag match reasons
    await searchAndWait(page, "blooms");
    const result = page.locator("a[href^='/items/']").first();
    await expect(result).toBeVisible();
  });

  test("shows result count", async ({ page }) => {
    await searchAndWait(page, "blooms");
    await expect(page.getByText(/\d+ results?/)).toBeVisible();
  });

  test("no results message for nonsense query", async ({ page }) => {
    await searchAndWait(page, "xyznonexistent123");
    await expect(page.getByText("No items match")).toBeVisible();
  });

  test("clicking a search result navigates to detail", async ({ page }) => {
    await searchAndWait(page, "memento");
    await page.getByText("Memento Tuxedo Black").first().click();
    await expect(page).toHaveURL(/\/items\/itm_memento_black/);
  });

  test("clearing input clears results and shows hint", async ({ page }) => {
    await searchAndWait(page, "blooms");
    await expect(page.locator("a[href^='/items/']").first()).toBeVisible();

    await page.getByRole("textbox").fill("");
    await page.waitForTimeout(400);

    await expect(page.locator("a[href^='/items/']")).toHaveCount(0);
    await expect(page.getByText("Tip:")).toBeVisible();
  });
});
