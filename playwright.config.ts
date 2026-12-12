import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests in real Google Chrome at three sizes.
 * By default they run against a local dev server on port 3100 (started for you if none is running).
 * To test another copy of the site: E2E_BASE_URL=https://… npm run test:e2e
 */
const baseURL = process.env.E2E_BASE_URL || "http://localhost:3100";
const local = /localhost|127\.0\.0\.1/.test(baseURL);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  // The hero animation is heavy in headless Chrome: more than two pages at once starve each other.
  workers: 2,
  retries: 1,
  reporter: [["list"], ["html", { open: "never", outputFolder: "tests/.report" }]],
  outputDir: "tests/.results",
  use: { baseURL, channel: "chrome", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "tablet", use: { viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  webServer: local ? { command: "npm run dev -- -p 3100", url: baseURL, reuseExistingServer: true, timeout: 120_000 } : undefined,
});
