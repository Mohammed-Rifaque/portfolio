import { LOCALES, RTL, expect, expectNoSidewaysScroll, test } from "./fixtures";

test.describe("home page", () => {
  test("the root address goes to English", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/en\/?$/);
  });

  for (const l of LOCALES) {
    test(`${l}: loads with the right language and direction, and fits the screen`, async ({ page, errors }) => {
      const res = await page.goto(`/${l}`);
      expect(res?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", l);
      await expect(page.locator("html")).toHaveAttribute("dir", RTL.includes(l) ? "rtl" : "ltr");
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toBeVisible();
      await expectNoSidewaysScroll(page);
      expect(errors).toEqual([]);
    });
  }

  test("has every section, a title and a description", async ({ page }) => {
    await page.goto("/en");
    await expect(page).toHaveTitle(/Mohammed Rifaque/);
    for (const id of ["about", "experience", "work", "skills", "contact"]) await expect(page.locator(`section#${id}`)).toHaveCount(1);
    expect((await page.locator('meta[name="description"]').getAttribute("content"))?.length).toBeGreaterThan(40);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  });

  test("never shows a phone number", async ({ page }) => {
    await page.goto("/en");
    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(/\+?91[\s-]?\d{5}[\s-]?\d{5}/);
    await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
  });

  test("every image has alternative text", async ({ page }) => {
    await page.goto("/en");
    expect(await page.locator("img:not([alt])").count()).toBe(0);
  });

  test("external links open safely", async ({ page }) => {
    await page.goto("/en");
    const unsafe = await page.locator('a[target="_blank"]').evaluateAll((as) => as.filter((a) => !/noopener|noreferrer/.test(a.getAttribute("rel") ?? "")).map((a) => (a as HTMLAnchorElement).href));
    expect(unsafe).toEqual([]);
  });
});

test.describe("navigation and controls", () => {
  test("section links move to their section", async ({ page, isMobile }) => {
    await page.goto("/en");
    if (isMobile || (page.viewportSize()?.width ?? 0) < 1024) {
      const menu = page.getByRole("button", { name: "Menu" });
      if (await menu.isVisible()) await menu.click();
    }
    const link = page.locator('header a[href$="#contact"], nav a[href$="#contact"]').locator("visible=true").first();
    await link.click();
    await expect(page).toHaveURL(/#contact$/);
    await expect(page.locator("section#contact")).toBeInViewport();
  });

  test("the theme toggle switches and is remembered", async ({ page }) => {
    await page.goto("/en");
    const html = page.locator("html");
    const before = await html.getAttribute("data-theme");
    await page.getByRole("button", { name: "Toggle colour theme" }).first().click();
    const after = await html.getAttribute("data-theme");
    expect(after).not.toBe(before);
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", after!);
  });

  test("the language switch goes to Arabic, right to left", async ({ page }) => {
    await page.goto("/en");
    await page.getByRole("button", { name: /^Language:/ }).first().click();
    await page.getByRole("menuitem", { name: /العربية|Arabic/ }).click();
    await expect(page).toHaveURL(/\/ar/);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  });

  test("back to top returns to the start", async ({ page }) => {
    await page.goto("/en");
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
    const top = page.getByRole("button", { name: "Back to top" }).or(page.getByRole("link", { name: "Back to top" })).first();
    await top.click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(50);
  });

  test("the keyboard can skip to the content", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard only");
    await page.goto("/en");
    await page.keyboard.press("Tab");
    await expect(page.locator('a[href="#main"]')).toBeFocused();
  });
});

test.describe("projects", () => {
  test("every project page opens and fits the screen", async ({ page, errors }) => {
    test.setTimeout(240_000);
    await page.goto("/en");
    const hrefs = [...new Set(await page.locator('a[href^="/en/projects/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!)))];
    expect(hrefs.length).toBeGreaterThanOrEqual(5);
    for (const href of hrefs) {
      const res = await page.goto(href);
      expect(res?.status(), href).toBe(200);
      await expect(page.locator("h1"), href).toBeVisible();
      await expectNoSidewaysScroll(page);
    }
    expect(errors).toEqual([]);
  });

  test("every quick preview button can really be clicked (nothing lies on top of it)", async ({ page }) => {
    await page.goto("/en");
    await page.waitForTimeout(1200);
    const covered = await page.evaluate(async () => {
      const out: string[] = [];
      for (const btn of document.querySelectorAll<HTMLElement>('button[aria-label^="Quick preview:"]')) {
        const card = btn.closest("article")!;
        card.scrollIntoView({ block: "start", behavior: "instant" });
        scrollBy({ top: -120, behavior: "instant" });
        // Another card sliding over this one is the stacking design; only this card's own layers count.
        const blocked = () => {
          const r = btn.getBoundingClientRect();
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return Boolean(top && top !== btn && !btn.contains(top) && card.contains(top));
        };
        // The card's picture opens up with a short animation; give it time to finish before judging.
        let tries = 0;
        do await new Promise((r) => setTimeout(r, 700));
        while (blocked() && ++tries < 5);
        if (blocked()) out.push(btn.getAttribute("aria-label")!);
      }
      return out;
    });
    expect(covered).toEqual([]);
  });

  test("a quick preview opens and closes", async ({ page }) => {
    await page.goto("/en");
    const btn = page.getByRole("button", { name: /^Quick preview:/ }).first();
    await btn.evaluate((b) => {
      b.closest("article")!.scrollIntoView({ block: "start", behavior: "instant" });
      scrollBy({ top: -120, behavior: "instant" });
    });
    await btn.click();
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/en\/?$/);
  });
});

test.describe("contact form", () => {
  test("asks for the missing fields and sends nothing", async ({ page }) => {
    let sent = 0;
    await page.route("**/api/contact", (r) => (sent++, r.fulfill({ status: 500, body: "{}" })));
    await page.goto("/en");
    const form = page.locator("section#contact form");
    await form.scrollIntoViewIfNeeded();
    await form.locator('button[type="submit"]').click();
    await expect(form.locator('[aria-invalid="true"]').first()).toBeVisible();
    expect(sent).toBe(0);
  });

  test("rejects a badly written email", async ({ page }) => {
    let sent = 0;
    await page.route("**/api/contact", (r) => (sent++, r.fulfill({ status: 500, body: "{}" })));
    await page.goto("/en");
    const form = page.locator("section#contact form");
    await form.locator('[name="name"]').fill("Test Person");
    await form.locator('[name="email"]').fill("not-an-email");
    await form.locator('[name="message"]').fill("This is a test message that is long enough.");
    await form.locator('button[type="submit"]').click();
    await expect(form.locator('[name="email"]')).toHaveAttribute("aria-invalid", "true");
    expect(sent).toBe(0);
  });

  test("sends a good message once (the request is intercepted, no email goes out)", async ({ page }) => {
    const bodies: Record<string, unknown>[] = [];
    await page.route("**/api/contact", (r) => {
      bodies.push(r.request().postDataJSON());
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    });
    // The request never leaves the browser, so a blip in this computer's connection must not matter.
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "onLine", { get: () => true }));
    // The spam check script is kept out of the test: the form must still send without it.
    await page.route(/google\.com\/recaptcha|gstatic\.com\/recaptcha/, (r) => r.abort());
    await page.goto("/en");
    const form = page.locator("section#contact form");
    await form.locator('[name="name"]').fill("Test Person");
    await form.locator('[name="email"]').fill("test.person@example.com");
    await form.locator('[name="message"]').fill("This is an automated test message. Please ignore it.");
    await form.locator('button[type="submit"]').click();
    await expect.poll(() => bodies.length, { timeout: 20_000 }).toBe(1);
    expect(JSON.stringify(bodies[0])).toContain("test.person@example.com");
  });

  test("the spam trap field is hidden from people", async ({ page }) => {
    await page.goto("/en");
    await expect(page.locator('section#contact [name="website"]')).not.toBeInViewport();
  });
});

test.describe("other pages", () => {
  for (const path of ["/legal/privacy", "/legal/terms", "/resume-builder", "/en/about", "/en/privacy"]) {
    test(`${path} loads and fits the screen`, async ({ page, errors }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.locator("h1").first()).toBeVisible();
      await expectNoSidewaysScroll(page);
      expect(errors).toEqual([]);
    });
  }

  test("an unknown page shows the not-found page", async ({ page }) => {
    const res = await page.goto("/en/this-page-does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(page.locator("body")).toContainText(/404|not found/i);
  });

  test("robots, sitemap and manifest are served", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.ok()).toBe(true);
    expect(await robots.text()).toMatch(/Sitemap:/i);
    const sitemap = await request.get("/sitemap.xml");
    expect(await sitemap.text()).toContain("<urlset");
    const manifest = await request.get("/manifest.webmanifest");
    expect((await manifest.json()).name).toBeTruthy();
  });
});
