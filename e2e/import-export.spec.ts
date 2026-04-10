import { test, expect } from "@playwright/test";

test.describe("Import / Export", () => {
  // ── Import ───────────────────────────────────────────────────

  test("import page shows upload area", async ({ page }) => {
    await page.goto("/import");
    await expect(
      page.getByRole("heading", { name: "Import Items" }),
    ).toBeVisible();
    await expect(page.getByText("Choose CSV file")).toBeVisible();
  });

  test("uploading CSV shows column mapping step", async ({ page }) => {
    await page.goto("/import");
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles("e2e/fixtures/test-import.csv");

    // Should show mapping step with column headers from CSV
    await expect(
      page.getByRole("heading", { name: "Map Columns" }),
    ).toBeVisible();
    // CSV columns visible as row labels
    await expect(page.locator("span").filter({ hasText: "Name" }).first()).toBeVisible();
    await expect(page.locator("span").filter({ hasText: "Brand" }).first()).toBeVisible();
  });

  test("import creates items and shows result", async ({ page }) => {
    await page.goto("/import");
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles("e2e/fixtures/test-import.csv");

    // Wait for mapping step
    await expect(page.getByText("Map Columns")).toBeVisible();

    // Click Import button
    await page.getByRole("button", { name: /Import/ }).click();

    // Wait for result step
    await expect(page.getByText("Import Complete")).toBeVisible({ timeout: 10000 });

    // Should show imported count (2 valid + 1 invalid)
    await expect(page.getByText("2").first()).toBeVisible(); // imported
    await expect(page.getByText("1").first()).toBeVisible(); // errors
  });

  test("imported items appear in stash", async ({ page }) => {
    // Import the test CSV first
    await page.goto("/import");
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles("e2e/fixtures/test-import.csv");
    await expect(page.getByText("Map Columns")).toBeVisible();
    await page.getByRole("button", { name: /Import/ }).click();
    await expect(page.getByText("Import Complete")).toBeVisible({ timeout: 10000 });

    // Go to stash and verify
    await page.goto("/");
    await expect(page.getByText("E2E Import Stamp").first()).toBeVisible();
    await expect(page.getByText("E2E Import Die").first()).toBeVisible();
  });

  test("invalid rows show error messages", async ({ page }) => {
    await page.goto("/import");
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles("e2e/fixtures/test-import.csv");
    await expect(page.getByText("Map Columns")).toBeVisible();
    await page.getByRole("button", { name: /Import/ }).click();
    await expect(page.getByText("Import Complete")).toBeVisible({ timeout: 10000 });

    // Should show error for the invalid row (bad_type)
    await expect(page.getByRole("heading", { name: "Errors" })).toBeVisible();
    await expect(page.getByText(/Row \d/).first()).toBeVisible();
    await expect(page.getByText(/Invalid item type/).first()).toBeVisible();
  });

  // ── Export ───────────────────────────────────────────────────

  test("CSV export returns valid CSV with headers", async ({ request }) => {
    const res = await request.get("/api/export/items.csv");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/csv");
    expect(res.headers()["content-disposition"]).toContain("morris-items.csv");

    const csv = await res.text();
    const firstLine = csv.split("\n")[0];
    expect(firstLine).toContain("name");
    expect(firstLine).toContain("brand");
    expect(firstLine).toContain("itemType");
  });

  test("CSV export includes seed items", async ({ request }) => {
    const res = await request.get("/api/export/items.csv");
    const csv = await res.text();
    expect(csv).toContain("Birthday Blooms");
    expect(csv).toContain("Memento Tuxedo Black");
  });

  test("JSON export returns valid JSON with all entity types", async ({
    request,
  }) => {
    const res = await request.get("/api/export/full.json");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/json");
    expect(res.headers()["content-disposition"]).toContain("morris-backup.json");

    const data = await res.json();
    expect(data.exportedAt).toBeTruthy();
    expect(Array.isArray(data.items)).toBe(true);
    expect(Array.isArray(data.sentiments)).toBe(true);
    expect(Array.isArray(data.relationships)).toBe(true);
    expect(Array.isArray(data.locations)).toBe(true);
    expect(Array.isArray(data.projects)).toBe(true);
    expect(data.items.length).toBeGreaterThan(0);
  });

  // ── Export buttons on home page ──────────────────────────────

  test("home page shows export and import links", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Export CSV" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Backup JSON" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Import" })).toBeVisible();
  });
});
