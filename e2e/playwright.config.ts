import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "dot" : "list",
  globalSetup: "./global-setup.ts",
  outputDir: "./test-results",

  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],

  webServer: {
    command: "DATABASE_URL=./data/morris-e2e.db pnpm dev",
    port: 3000,
    reuseExistingServer: !process.env.CI,
    cwd: "..",
    env: { DATABASE_URL: "./data/morris-e2e.db" },
  },
});
