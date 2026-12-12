import { test as base, expect, type Page } from "@playwright/test";

/**
 * Every test page: analytics calls are answered locally (so test visits never reach the real
 * statistics), and uncaught page errors are collected so a test can assert there were none.
 */
export const test = base.extend<{ errors: string[] }>({
  errors: async ({ page }, provide) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await provide(errors);
  },
  page: async ({ page }, provide) => {
    await page.route("**/api/track**", (r) => r.fulfill({ status: 204, body: "" }));
    await provide(page);
  },
});
export { expect };

/** The page must not scroll sideways at the current size. */
export async function expectNoSidewaysScroll(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over, "page is wider than the screen").toBeLessThanOrEqual(1);
}

export const LOCALES = ["en", "ar", "hi", "ur", "ta", "ml", "kn"] as const;
export const RTL = ["ar", "ur"];
