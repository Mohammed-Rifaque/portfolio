import { expect, expectNoSidewaysScroll, test } from "./fixtures";

/** Rifaq.ai and the dashboard are private: these check the doors are shut to signed-out visitors. */
test.describe("signed-out access", () => {
  test("Rifaq.ai sends a visitor to sign in, and remembers where they were going", async ({ page }) => {
    await page.goto("/ai");
    await expect(page).toHaveURL(/\/admin\/login\?next=(\/|%2F)ai/);
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Continue with Google/ })).toBeVisible();
    await expectNoSidewaysScroll(page);
  });

  test("the dashboard sends a visitor to sign in", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("the sign-in form has labelled, correctly typed fields", async ({ page }) => {
    await page.goto("/admin/login");
    await expect(page.getByLabel("Email")).toHaveAttribute("type", "email");
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "password");
  });

  for (const [method, path] of [
    ["GET", "/api/ai/chats"],
    ["GET", "/api/ai/profile"],
    ["GET", "/api/ai/projects"],
    ["GET", "/api/ai/connectors"],
    ["POST", "/api/ai/chat"],
    ["POST", "/api/ai/browse"],
    ["POST", "/api/ai/image"],
  ] as const) {
    test(`${method} ${path} refuses a signed-out request`, async ({ request }) => {
      const res = method === "GET" ? await request.get(path) : await request.post(path, { data: { url: "https://example.com", text: "hi" } });
      expect([401, 403]).toContain(res.status());
    });
  }

  test("the page fetcher refuses a request from another site", async ({ request }) => {
    const res = await request.post("/api/ai/browse", { data: { url: "https://example.com" }, headers: { origin: "https://evil.example" } });
    expect(res.status()).toBe(403);
  });
});
