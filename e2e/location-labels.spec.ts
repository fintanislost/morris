import { test, expect } from "@playwright/test";

test.describe("Location Labels / QR", () => {
  test("location detail shows QR code image", async ({ page }) => {
    await page.goto("/locations/loc_binder_1");
    await expect(
      page.locator('img[alt="QR code for Stamp Binder 1"]'),
    ).toBeVisible({ timeout: 10000 });
  });

  test("Print Label button visible on location detail", async ({ page }) => {
    await page.goto("/locations/loc_binder_1");
    await expect(page.getByText("Print Label")).toBeVisible({ timeout: 10000 });
  });

  test("new location gets auto-generated label code", async ({ page }) => {
    // Create a new location — it should get an auto-generated label code
    await page.goto("/locations");
    await page.getByRole("button", { name: "Add Location" }).click();
    await page.getByLabel("Name", { exact: false }).fill("QR Test Shelf");
    await page.getByRole("button", { name: "Create Location" }).click();
    await page.waitForTimeout(500);

    // Navigate to the new location
    await page.getByRole("link", { name: "QR Test Shelf" }).click();
    // Should display a LOC-XXXX label code
    await expect(page.getByText(/LOC-[A-Z0-9]{4}/)).toBeVisible({ timeout: 10000 });
  });

  test("Print All Labels link on locations page", async ({ page }) => {
    await page.goto("/locations");
    await expect(
      page.getByRole("link", { name: "Print All Labels" }),
    ).toBeVisible();
  });

  test("label sheet page renders labels with QR codes", async ({ page }) => {
    await page.goto("/locations/labels");
    await expect(
      page.getByRole("heading", { name: "Location Labels" }),
    ).toBeVisible();
    // Should show QR images
    await expect(
      page.locator('img[alt^="QR code for"]').first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("labels API returns data for all locations", async ({ request }) => {
    const res = await request.get("/api/locations/labels");
    expect(res.status()).toBe(200);
    const data = await res.json();
    expect(data.labels.length).toBeGreaterThan(0);
    expect(data.labels[0].qrDataUrl).toContain("data:image/png");
    expect(data.labels[0].name).toBeTruthy();
  });
});
