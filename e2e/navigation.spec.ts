import { test, expect } from "@playwright/test";

test.describe("Global Navigation", () => {
  test("header shows Morris logo and brand name", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByAltText("Morris the cat")).toBeVisible();
    await expect(page.locator("header").getByText("Morris")).toBeVisible();
  });

  test("navigation has all nav links", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("nav").getByText("Stash")).toBeVisible();
    await expect(page.locator("nav").getByText("Search")).toBeVisible();
    await expect(page.locator("nav").getByText("Projects")).toBeVisible();
    await expect(page.locator("nav").getByText("Shop")).toBeVisible();
    await expect(page.locator("nav").getByText("Locations")).toBeVisible();
  });

  test("Stash link navigates to home", async ({ page }) => {
    await page.goto("/search");
    await page.locator("nav").getByText("Stash").click();
    await expect(page).toHaveURL("/");
  });

  test("Search link navigates to search page", async ({ page }) => {
    await page.goto("/");
    await page.locator("nav").getByText("Search").click();
    await expect(page).toHaveURL("/search");
  });

  test("Projects link navigates to projects page", async ({ page }) => {
    await page.goto("/");
    await page.locator("nav").getByText("Projects").click();
    await expect(page).toHaveURL("/projects");
  });

  test("Shop link navigates to shopping page", async ({ page }) => {
    await page.goto("/");
    await page.locator("nav").getByText("Shop").click();
    await expect(page).toHaveURL("/shopping");
  });

  test("Locations link navigates to locations page", async ({ page }) => {
    await page.goto("/");
    await page.locator("nav").getByText("Locations").click();
    await expect(page).toHaveURL("/locations");
  });

  test("clicking Morris logo navigates to home", async ({ page }) => {
    await page.goto("/search");
    await page.locator("header").getByRole("link").first().click();
    await expect(page).toHaveURL("/");
  });

  test("footer is visible on all pages", async ({ page }) => {
    for (const path of ["/", "/search", "/locations"]) {
      await page.goto(path);
      await expect(
        page.getByText("Your craft stash, searchable."),
      ).toBeVisible();
    }
  });

  test("404 page shows for invalid routes", async ({ page }) => {
    await page.goto("/this-page-does-not-exist");
    await expect(page.getByText("Page not found")).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to stash" })).toBeVisible();
  });

  test('page title is "Morris — Craft Stash Manager"', async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle("Morris — Craft Stash Manager");
  });
});
