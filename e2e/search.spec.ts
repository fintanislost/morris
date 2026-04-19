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

  test("search by tag-only term returns tagged items", async ({ page }) => {
    // "celebration" only exists as an occasion tag on Birthday Blooms — not in any name/brand
    await searchAndWait(page, "celebration");
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
  });

  test("search by SKU fragment finds the item", async ({ page }) => {
    // SU-159678 is only on Birthday Blooms in the seed.
    await searchAndWait(page, "159678");
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
    await expect(page.locator("text=SKU").first()).toBeVisible();
  });

  test("search by barcode finds the item", async ({ page }) => {
    // 712353310001 is only on Memento Tuxedo Black in the seed.
    await searchAndWait(page, "712353310001");
    await expect(page.getByText("Memento Tuxedo Black").first()).toBeVisible();
    await expect(page.locator("text=Barcode").first()).toBeVisible();
  });

  test("search by notes text finds the item with a snippet chip", async ({
    page,
    request,
  }) => {
    // Create an item with a distinctive notes phrase that won't collide with
    // any seed content, then search for the phrase and verify the match chip
    // shows "Notes" and a snippet of the matching text.
    const marker = `glitter-gel-${Date.now()}`;
    const body = {
      name: `Notes Search Fixture ${marker}`,
      itemType: "stamp_set",
      quantityMode: "discrete" as const,
      quantityOwned: 1,
      quantityUnit: "each",
      notes: `Acquired at the spring expo; pairs well with a ${marker} outline. Great for thank-you cards.`,
    };
    const createRes = await request.post("/api/items", { data: body });
    expect(createRes.ok()).toBe(true);

    await page.goto("/search");
    await searchAndWait(page, marker);
    await expect(page.getByText(`Notes Search Fixture ${marker}`).first()).toBeVisible();
    await expect(page.locator("text=Notes").first()).toBeVisible();
    // The snippet chip should include the query substring (not the whole
    // notes field — extractSnippet trims around the match).
    await expect(page.getByText(new RegExp(marker)).first()).toBeVisible();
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

  test("has sentiments filter limits results to items with sentiments", async ({ page }) => {
    // Search broadly first
    await searchAndWait(page, "stampin");
    const unfilteredCount = await page.locator("a[href^='/items/']").count();
    expect(unfilteredCount).toBeGreaterThan(2);

    // Toggle the filter
    await page.getByRole("button", { name: "Has Sentiments" }).click();
    await page.waitForResponse(
      (r) => r.url().includes("/api/search") && r.url().includes("hasSentiments"),
    );
    await page.waitForTimeout(200);

    // Should only show items with sentiments (Birthday Blooms and Lovely Lattice)
    const filteredCount = await page.locator("a[href^='/items/']").count();
    expect(filteredCount).toBeLessThan(unfilteredCount);
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
  });
});
