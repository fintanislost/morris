import { test, expect } from "@playwright/test";
import { SEED_PROJECT } from "./helpers";

test.describe("Project Templates", () => {
  test("templates page shows heading", async ({ page }) => {
    await page.goto("/templates");
    await expect(
      page.getByRole("heading", { name: "Project Templates" }),
    ).toBeVisible();
  });

  test("templates link on projects page", async ({ page }) => {
    await page.goto("/projects");
    await expect(
      page.getByRole("link", { name: "Templates" }),
    ).toBeVisible();
  });

  test("save project as template creates template", async ({ page }) => {
    await page.goto(`/projects/${SEED_PROJECT.id}`);

    page.on("dialog", (d) => d.accept(d.defaultValue() || "Birthday Card for Mom"));
    await page.getByRole("button", { name: "Save as Template" }).click();

    // Should navigate to template detail
    await page.waitForURL(/\/templates\/tmpl_/, { timeout: 10000 });
    await expect(page.getByText("Birthday Card for Mom").first()).toBeVisible();
    // Should have copied items
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
  });

  test("template detail shows items", async ({ page }) => {
    // Create a template first
    const res = await page.request.post("/api/templates", {
      data: { name: "E2E Test Template" },
    });
    const tmpl = await res.json();

    await page.goto(`/templates/${tmpl.id}`);
    await expect(
      page.getByRole("heading", { name: "E2E Test Template" }),
    ).toBeVisible();
  });

  test("instantiate template creates project with items", async ({ page }) => {
    // Save seed project as template via API
    const saveRes = await page.request.post("/api/templates/save-from-project", {
      data: { projectId: SEED_PROJECT.id, name: "Instantiate Test" },
    });
    const tmpl = await saveRes.json();

    await page.goto(`/templates/${tmpl.id}`);
    await page.getByRole("button", { name: "Use Template" }).click();

    // Should navigate to new project
    await page.waitForURL(/\/projects\/prj_/);
    await expect(
      page.getByRole("heading", { name: "Instantiate Test" }),
    ).toBeVisible();
    // Should have items from template
    await expect(page.getByText("Birthday Blooms").first()).toBeVisible();
  });

  test("delete template", async ({ page }) => {
    const res = await page.request.post("/api/templates", {
      data: { name: "Delete Me Template" },
    });
    const tmpl = await res.json();

    await page.goto(`/templates/${tmpl.id}`);
    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Delete" }).click();
    await page.waitForURL("/templates");
    await expect(page.getByText("Delete Me Template")).not.toBeVisible();
  });

  test("templates API CRUD works", async ({ request }) => {
    // Create
    const createRes = await request.post("/api/templates", {
      data: { name: "API CRUD Test", description: "Test desc" },
    });
    expect(createRes.status()).toBe(201);
    const created = await createRes.json();

    // Get
    const getRes = await request.get(`/api/templates/${created.id}`);
    expect(getRes.status()).toBe(200);
    const detail = await getRes.json();
    expect(detail.name).toBe("API CRUD Test");

    // Update
    const patchRes = await request.patch(`/api/templates/${created.id}`, {
      data: { name: "Updated Name" },
    });
    expect(patchRes.status()).toBe(200);
    const updated = await patchRes.json();
    expect(updated.name).toBe("Updated Name");

    // Delete
    const delRes = await request.delete(`/api/templates/${created.id}`);
    expect(delRes.status()).toBe(204);
  });
});
