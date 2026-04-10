import { test, expect } from "@playwright/test";
import { SEED_ITEMS, SEED_PROJECT } from "./helpers";

test.describe("Projects", () => {
  // ── Project list ─────────────────────────────────────────────

  test("projects page shows heading and New Project button", async ({ page }) => {
    await page.goto("/projects");
    await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
    await expect(page.getByRole("link", { name: "New Project" })).toBeVisible();
  });

  test("shows seed project in project list", async ({ page }) => {
    await page.goto("/projects");
    await expect(page.getByText(SEED_PROJECT.title)).toBeVisible();
    await expect(page.getByText(SEED_PROJECT.status).first()).toBeVisible();
  });

  // ── Project create ───────────────────────────────────────────

  test("creates project with minimal fields (title only)", async ({ page }) => {
    await page.goto("/projects/new");
    await page.getByLabel("Title").fill("E2E Test Project");
    await page.getByRole("button", { name: "Create Project" }).click();
    await page.waitForURL(/\/projects\/prj_/);
    await expect(
      page.getByRole("heading", { name: "E2E Test Project" }),
    ).toBeVisible();
  });

  test("creates project with all fields", async ({ page }) => {
    await page.goto("/projects/new");
    await page.getByLabel("Title").fill("Thank You Cards Batch");
    await page.getByLabel("Status").selectOption("planned");
    await page.getByLabel("Occasion").fill("Thank You");
    await page.getByLabel("Card Format").fill("A2");
    await page.getByLabel("Due Date").fill("2026-05-01");
    await page.getByPlaceholder("Inspiration ideas").fill("Gold embossing theme");
    await page.getByRole("button", { name: "Create Project" }).click();
    await page.waitForURL(/\/projects\/prj_/);

    await expect(page.getByRole("heading", { name: "Thank You Cards Batch" })).toBeVisible();
    await expect(page.getByText("Thank You", { exact: true })).toBeVisible();
    await expect(page.getByText("A2")).toBeVisible();
    await expect(page.getByText("2026-05-01")).toBeVisible();
    await expect(page.getByText("Gold embossing theme")).toBeVisible();
  });

  // ── Project detail (seed project) ────────────────────────────

  test("seed project detail shows header and status", async ({ page }) => {
    await page.goto(`/projects/${SEED_PROJECT.id}`);
    await expect(page.getByRole("heading", { name: SEED_PROJECT.title })).toBeVisible();
    await expect(page.getByText(SEED_PROJECT.status).first()).toBeVisible();
    await expect(page.getByText(SEED_PROJECT.occasion!, { exact: true })).toBeVisible();
  });

  test("seed project shows attached items with quantities", async ({ page }) => {
    await page.goto(`/projects/${SEED_PROJECT.id}`);
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
    await expect(page.getByText("Blooms Dies").first()).toBeVisible();
    await expect(page.getByText("Whisper White Cardstock").first()).toBeVisible();
    // Quantity columns should be visible
    await expect(page.getByText("Need").first()).toBeVisible();
    await expect(page.getByText("Avail").first()).toBeVisible();
  });

  test("seed project shows role badges", async ({ page }) => {
    await page.goto(`/projects/${SEED_PROJECT.id}`);
    await expect(page.getByText("Required").first()).toBeVisible();
    await expect(page.getByText("Tool").first()).toBeVisible();
  });

  test("clicking item name in project navigates to item detail", async ({ page }) => {
    await page.goto(`/projects/${SEED_PROJECT.id}`);
    await page.getByRole("link", { name: "Birthday Blooms" }).click();
    await expect(page).toHaveURL(`/items/${SEED_ITEMS.birthdayBlooms.id}`);
  });

  // ── Add item to project ──────────────────────────────────────

  test("adds item to project via inline form", async ({ page }) => {
    // Create a fresh project for this test
    await page.goto("/projects/new");
    await page.getByLabel("Title").fill("Add Item Test");
    await page.getByRole("button", { name: "Create Project" }).click();
    await page.waitForURL(/\/projects\/prj_/);

    // Open add form
    await page.getByRole("button", { name: "Add Supply" }).click();

    // Wait for the add form and items to load
    await page.waitForTimeout(500);
    await page.waitForFunction(() => {
      const selects = document.querySelectorAll("form select");
      return selects.length >= 2 && selects[0].querySelectorAll("option").length > 1;
    });

    const formSelects = page.locator("form select");
    await formSelects.first().selectOption(SEED_ITEMS.birthdayBlooms.id);
    await formSelects.nth(1).selectOption("required");
    await page.locator('form input[type="number"]').first().fill("1");
    await page.getByRole("button", { name: "Add", exact: true }).click();

    await page.waitForTimeout(500);
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
    await expect(page.getByText("Required").first()).toBeVisible();
  });

  test("removes item from project", async ({ page }) => {
    // Use the seed project — remove Memento Black (tool)
    await page.goto(`/projects/${SEED_PROJECT.id}`);
    await expect(page.getByText("Memento Tuxedo Black").first()).toBeVisible();

    await page
      .getByRole("button", { name: "Remove Memento Tuxedo Black" })
      .click();
    await page.waitForTimeout(500);

    await expect(page.getByText("Memento Tuxedo Black")).not.toBeVisible();
  });

  // ── Shopping list ────────────────────────────────────────────

  test("generates shopping list from missing items", async ({ page }) => {
    // Create project with an item that has high quantity requirement
    await page.goto("/projects/new");
    await page.getByLabel("Title").fill("Shopping Test");
    await page.getByRole("button", { name: "Create Project" }).click();
    await page.waitForURL(/\/projects\/prj_/);

    // Add item with quantity > owned
    await page.getByRole("button", { name: "Add Supply" }).click();
    await page.waitForTimeout(500);
    await page.waitForFunction(() => {
      const selects = document.querySelectorAll("form select");
      return selects.length >= 2 && selects[0].querySelectorAll("option").length > 1;
    });

    const formSelects = page.locator("form select");
    // Whisper White has 40 sheets — require 50
    await formSelects.first().selectOption(SEED_ITEMS.whisperWhite.id);
    await formSelects.nth(1).selectOption("required");
    await page.locator('form input[type="number"]').first().fill("50");
    await page.locator('form input[placeholder="Unit"]').fill("sheets");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.waitForTimeout(500);

    // Should show missing
    await expect(page.getByText("Miss").first()).toBeVisible();

    // Generate shopping list
    await page.getByRole("button", { name: "Generate from Missing" }).click();
    await page.waitForTimeout(500);

    // Shopping list should appear
    await expect(page.getByText("Whisper White Cardstock").nth(1)).toBeVisible();
  });

  test("marks shopping list item as purchased", async ({ page }) => {
    // Use the seed project — first generate a shopping list
    await page.goto(`/projects/${SEED_PROJECT.id}`);

    // If no shopping list yet, the "Generate from Missing" button should work
    const genBtn = page.getByRole("button", { name: "Generate from Missing" });
    if (await genBtn.isVisible()) {
      await genBtn.click();
      await page.waitForTimeout(500);
    }

    // Find a purchase toggle button and click it
    const purchaseBtn = page.getByRole("button", { name: /Mark .* purchased/ }).first();
    if (await purchaseBtn.isVisible()) {
      await purchaseBtn.click();
      await page.waitForTimeout(300);
      // Should now show as purchased (has checkmark)
      await expect(page.getByRole("button", { name: /Mark .* unpurchased/ }).first()).toBeVisible();
    }
  });

  // ── Edit project ─────────────────────────────────────────────

  test("edits project title and redirects to detail", async ({ page }) => {
    // Create a project to edit
    await page.goto("/projects/new");
    await page.getByLabel("Title").fill("Edit Me");
    await page.getByRole("button", { name: "Create Project" }).click();
    await page.waitForURL(/\/projects\/prj_/);

    await page.getByRole("button", { name: "Edit" }).click();
    await page.waitForURL(/\/edit$/);
    await page.getByLabel("Title").fill("Edited Project");
    await page.getByRole("button", { name: "Update Project" }).click();
    await page.waitForURL(/\/projects\/prj_(?!.*edit)/);
    await expect(page.getByRole("heading", { name: "Edited Project" })).toBeVisible();
  });

  // ── Archive project ──────────────────────────────────────────

  test("archive project redirects to list and project disappears", async ({ page }) => {
    // Create a project to archive
    await page.goto("/projects/new");
    await page.getByLabel("Title").fill("Archive Me");
    await page.getByRole("button", { name: "Create Project" }).click();
    await page.waitForURL(/\/projects\/prj_/);

    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Archive" }).click();
    await page.waitForURL("/projects");
    await expect(page.getByText("Archive Me")).not.toBeVisible();
  });

  // ── Back navigation ──────────────────────────────────────────

  test("back link returns to project list", async ({ page }) => {
    await page.goto(`/projects/${SEED_PROJECT.id}`);
    await page.getByText("Back to projects").click();
    await expect(page).toHaveURL("/projects");
  });
});
