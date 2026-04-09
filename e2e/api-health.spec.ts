import { test, expect } from "@playwright/test";

test.describe("API Health Check", () => {
  test("GET /api/health returns 200 with ok status", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.timestamp).toBeTruthy();
  });
});
