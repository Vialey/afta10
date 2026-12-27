// Browser tests for the main journeys (npm run e2e). They run against a local demo site on port 3311 with its own
// throwaway database (npm run setup), never the live site or the test-link database. GitHub runs them on every pull
// request (.github/workflows/checks.yml).
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  // One at a time: the tests share one demo database.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:3311",
    ...devices["Pixel 7"],
    trace: "off",
    screenshot: "only-on-failure",
  },
  webServer: {
    // Expects `npm run setup` and `npm run build` first (the workflow does both).
    command: "npx next start -p 3311",
    url: "http://localhost:3311",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
