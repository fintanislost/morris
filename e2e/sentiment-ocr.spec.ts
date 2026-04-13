import { test, expect } from "@playwright/test";
import { SEED_ITEMS } from "./helpers";

test.describe("Sentiment OCR", () => {
  test("Scan Sentiments button visible on item detail page", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.birthdayBlooms.id}`);
    await expect(
      page.getByRole("button", { name: "Scan Sentiments" }),
    ).toBeVisible();
  });

  test("OCR API returns text from test image", async ({ request }) => {
    const fs = await import("fs");
    const imgBuffer = fs.readFileSync("e2e/fixtures/ocr-test.png");

    const res = await request.post("/api/ocr", {
      multipart: {
        file: {
          name: "ocr-test.png",
          mimeType: "image/png",
          buffer: imgBuffer,
        },
      },
    });

    expect(res.status()).toBe(200);
    const data = await res.json();
    expect(data.lines).toBeDefined();
    expect(data.lines.length).toBeGreaterThan(0);
    const texts = data.lines.map((l: any) => l.text.toLowerCase());
    const hasKnownPhrase = texts.some(
      (t: string) =>
        t.includes("happy birthday") ||
        t.includes("thinking") ||
        t.includes("best wishes") ||
        t.includes("with love"),
    );
    expect(hasKnownPhrase).toBe(true);
  });

  test("clicking Scan Sentiments opens the OCR modal", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.birthdayBlooms.id}`);
    await page.getByRole("button", { name: "Scan Sentiments" }).click();
    await expect(
      page.getByRole("heading", { name: "Scan Sentiments" }),
    ).toBeVisible();
    await expect(
      page.getByText("Upload a photo of your stamp set"),
    ).toBeVisible();
  });

  test("uploading image shows extracted lines", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.birthdayBlooms.id}`);
    await page.getByRole("button", { name: "Scan Sentiments" }).click();

    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles("e2e/fixtures/ocr-test.png");

    // Wait for OCR to complete — extracted lines should appear
    await expect(page.getByText("Extracted")).toBeVisible({ timeout: 30000 });
    // At least some checkboxes should appear
    await expect(page.getByRole("checkbox").first()).toBeVisible();
  });

  test("close button dismisses the modal", async ({ page }) => {
    await page.goto(`/items/${SEED_ITEMS.birthdayBlooms.id}`);
    await page.getByRole("button", { name: "Scan Sentiments" }).click();
    await expect(page.getByText("Upload a photo of your stamp set")).toBeVisible();

    await page.getByLabel("Close").click();
    await expect(page.getByText("Upload a photo of your stamp set")).not.toBeVisible();
  });
});
