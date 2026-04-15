import { test, expect } from "@playwright/test";

test.describe("Color Palettes", () => {
  test("palettes page shows heading and New Palette button", async ({ page }) => {
    await page.goto("/palettes");
    await expect(
      page.getByRole("heading", { name: "Color Palettes" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "New Palette" }),
    ).toBeVisible();
  });

  test("create palette with name and colors", async ({ page }) => {
    await page.goto("/palettes/new");
    await page.getByLabel("Palette Name").fill("Spring Pastels");
    await page.getByLabel("Description").fill("Soft spring colors");

    // Add a color
    await page.getByPlaceholder("e.g. pink").fill("pink");
    await page.getByPlaceholder("e.g. Blushing Bride").fill("Blushing Bride");
    await page.getByRole("button", { name: "Add Color" }).click();

    // Add another color
    await page.getByPlaceholder("e.g. pink").fill("green");
    await page.getByPlaceholder("e.g. Blushing Bride").fill("Soft Sea Foam");
    await page.getByRole("button", { name: "Add Color" }).click();

    // Submit
    await page.getByRole("button", { name: "Create Palette" }).click();
    await page.waitForURL(/\/palettes\/pal_/);

    await expect(
      page.getByRole("heading", { name: "Spring Pastels" }),
    ).toBeVisible();
    await expect(page.getByText("Blushing Bride")).toBeVisible();
    await expect(page.getByText("Soft Sea Foam")).toBeVisible();
  });

  test("palette detail shows color swatches", async ({ page }) => {
    // Create a palette first
    await page.goto("/palettes/new");
    await page.getByLabel("Palette Name").fill("Test Swatch Palette");
    await page.getByPlaceholder("e.g. pink").fill("blue");
    await page.getByRole("button", { name: "Add Color" }).click();
    await page.getByRole("button", { name: "Create Palette" }).click();
    await page.waitForURL(/\/palettes\/pal_/);

    // Should show the color swatch section
    await expect(page.getByRole("heading", { name: "Colors" })).toBeVisible();
    await expect(page.getByText("blue")).toBeVisible();
  });

  test("delete palette", async ({ page }) => {
    // Create then delete
    await page.goto("/palettes/new");
    await page.getByLabel("Palette Name").fill("Delete Me");
    await page.getByPlaceholder("e.g. pink").fill("red");
    await page.getByRole("button", { name: "Add Color" }).click();
    await page.getByRole("button", { name: "Create Palette" }).click();
    await page.waitForURL(/\/palettes\/pal_/);

    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Delete" }).click();
    await page.waitForURL("/palettes");
    await expect(page.getByText("Delete Me")).not.toBeVisible();
  });

  test("palette detail shows matching items section", async ({ page }) => {
    // Create palette with "black" color — should match Memento Tuxedo Black
    await page.goto("/palettes/new");
    await page.getByLabel("Palette Name").fill("Dark Colors");
    await page.getByPlaceholder("e.g. pink").fill("black");
    await page.getByRole("button", { name: "Add Color" }).click();
    await page.getByRole("button", { name: "Create Palette" }).click();
    await page.waitForURL(/\/palettes\/pal_/);

    await expect(
      page.getByRole("heading", { name: /Matching Items/ }),
    ).toBeVisible();
    await expect(page.getByText("Memento Tuxedo Black").first()).toBeVisible();
  });

  test("palettes nav link works", async ({ page }) => {
    await page.goto("/");
    await page.locator("nav").getByText("Palettes").click();
    await expect(page).toHaveURL("/palettes");
  });

  test("palettes API CRUD works", async ({ request }) => {
    // Create
    const createRes = await request.post("/api/palettes", {
      data: {
        name: "API Test",
        colors: [{ family: "red", name: "Cherry", hex: "#FF0000" }],
      },
    });
    expect(createRes.status()).toBe(201);
    const created = await createRes.json();
    expect(created.id).toBeTruthy();

    // Get
    const getRes = await request.get(`/api/palettes/${created.id}`);
    expect(getRes.status()).toBe(200);
    const detail = await getRes.json();
    expect(detail.name).toBe("API Test");

    // Delete
    const delRes = await request.delete(`/api/palettes/${created.id}`);
    expect(delRes.status()).toBe(204);
  });
});
