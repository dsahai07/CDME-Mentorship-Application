import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  // Allow first-request compilation on Windows; repeat navigation is cached.
  timeout: 360000,
  expect: { timeout: 60000 },
  workers: 1,
  use: {
    actionTimeout: 60000,
    navigationTimeout: 120000,
    screenshot: "only-on-failure",
    baseURL: "http://localhost:3000",
    headless: true,
    viewport: { width: 1440, height: 1050 },
    trace: "retain-on-failure",
  },
  reporter: "list",
});
