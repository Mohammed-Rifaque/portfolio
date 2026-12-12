import { expect, expectNoSidewaysScroll, test } from "./fixtures";

/** Scrolls the whole page in steps so everything that animates in on scroll gets its turn. */
async function scrollThrough(page: import("@playwright/test").Page) {
  await page.evaluate(async () => {
    const step = Math.max(250, innerHeight * 0.5);
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      scrollTo({ top: y, behavior: "instant" });
      await new Promise((r) => setTimeout(r, 180));
    }
    scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
    await new Promise((r) => setTimeout(r, 500));
  });
}

test.describe("animations", () => {
  test("the hero canvas is drawn and sized to its box", async ({ page }) => {
    await page.goto("/en");
    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible();
    const box = await canvas.evaluate((c: HTMLCanvasElement) => ({ w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight }));
    expect(box.w).toBeGreaterThan(0);
    expect(box.h).toBeGreaterThan(0);
    expect(box.cw).toBeGreaterThan(100);
  });

  test("the hero is painted, not blank", async ({ page }) => {
    await page.goto("/en");
    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(1500);
    // Compare with the same spot when the canvas is hidden: if nothing changes, nothing was drawn.
    const drawn = await canvas.screenshot();
    await canvas.evaluate((c) => ((c as HTMLElement).style.opacity = "0"));
    const empty = await canvas.screenshot();
    await canvas.evaluate((c) => ((c as HTMLElement).style.opacity = ""));
    expect(drawn.equals(empty), "the hero canvas has nothing drawn on it").toBe(false);
  });

  test("the hero reacts to the pointer", async ({ page, isMobile }) => {
    test.skip(isMobile || (page.viewportSize()?.width ?? 0) < 1024, "mouse only");
    await page.goto("/en");
    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(1500);
    const before = await canvas.screenshot();
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4);
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5, { steps: 8 });
    await expect.poll(async () => (await canvas.screenshot()).equals(before), { timeout: 5000 }).toBe(false);
  });

  test("everything that reveals on scroll ends up visible", async ({ page }) => {
    await page.goto("/en");
    const total = await page.locator("[data-reveal], [data-reveal-rail]").count();
    expect(total).toBeGreaterThan(5);
    await scrollThrough(page);
    await expect.poll(() => page.locator("[data-reveal]:not(.is-visible), [data-reveal-rail]:not(.is-visible)").count(), { timeout: 15_000 }).toBe(0);
    const hidden = await page.locator("[data-reveal].is-visible").evaluateAll((els) => els.filter((e) => Number(getComputedStyle(e).opacity) < 0.95 && e.getClientRects().length > 0).length);
    expect(hidden, "revealed elements still faded out").toBe(0);
  });

  test("the name animates in and finishes fully visible", async ({ page }) => {
    await page.goto("/en");
    await page.waitForTimeout(1800);
    const parts = await page.locator("h1 .line-in").evaluateAll((els) => els.map((e) => ({ o: getComputedStyle(e).opacity, t: getComputedStyle(e).transform })));
    expect(parts.length).toBeGreaterThan(0);
    for (const p of parts) {
      expect(Number(p.o)).toBeGreaterThan(0.95);
      expect(["none", "matrix(1, 0, 0, 1, 0, 0)"]).toContain(p.t);
    }
  });

  test("the tools strip scrolls by itself", async ({ page }) => {
    await page.goto("/en");
    const strip = page.locator(".marquee").first();
    await strip.scrollIntoViewIfNeeded();
    const moving = await strip.evaluate((el) => [el, ...el.querySelectorAll("*")].some((n) => getComputedStyle(n).animationName !== "none"));
    expect(moving).toBe(true);
  });

  test("with reduced motion on, content shows at once and the strip stops", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce", baseURL });
    const page = await ctx.newPage();
    await page.route("**/api/track**", (r) => r.fulfill({ status: 204, body: "" }));
    await page.goto("/en");
    await expect(page.locator("h1")).toBeVisible();
    const part = page.locator("h1 .line-in").first();
    expect(Number(await part.evaluate((e) => getComputedStyle(e).opacity))).toBeGreaterThan(0.95);
    await scrollThrough(page);
    const faded = await page.locator("[data-reveal]").evaluateAll((els) => els.filter((e) => Number(getComputedStyle(e).opacity) < 0.95 && e.getClientRects().length > 0).length);
    expect(faded).toBe(0);
    const running = await page.locator(".marquee").first().evaluate((el) => [el, ...el.querySelectorAll("*")].some((n) => getComputedStyle(n).animationName !== "none" && getComputedStyle(n).animationPlayState === "running" && parseFloat(getComputedStyle(n).animationDuration) > 0.01));
    expect(running, "marquee still running under reduced motion").toBe(false);
    await ctx.close();
  });
});

test.describe("charts", () => {
  test("the career and skills charts draw bars with readable labels", async ({ page }) => {
    await page.goto("/en");
    await scrollThrough(page);
    const charts = page.locator('svg[role="group"][aria-label]');
    expect(await charts.count()).toBeGreaterThanOrEqual(1);
    for (const chart of await charts.all()) {
      await chart.scrollIntoViewIfNeeded();
      const name = await chart.getAttribute("aria-label");
      const marks = chart.locator('[role="img"][aria-label]');
      expect(await marks.count(), `${name}: no data marks`).toBeGreaterThan(0);
      const sizes = await marks.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ w: r.width, h: r.height })));
      expect(sizes.every((s) => s.w > 0 && s.h > 0), `${name}: a mark has no size`).toBe(true);
      const box = await chart.boundingBox();
      expect(box!.width).toBeGreaterThan(100);
    }
  });

  test("charts stay inside the screen (or scroll inside their own box)", async ({ page }) => {
    await page.goto("/en");
    await scrollThrough(page);
    await expectNoSidewaysScroll(page);
    const vw = page.viewportSize()!.width;
    const escaping = await page.locator('svg[role="group"][aria-label]').evaluateAll((svgs, vw) => {
      const clipped = (el: Element) => {
        for (let p = el.parentElement; p; p = p.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return true;
        return false;
      };
      return svgs.filter((s) => s.getBoundingClientRect().right > vw + 1 && !clipped(s)).map((s) => s.getAttribute("aria-label"));
    }, vw);
    expect(escaping).toEqual([]);
  });
});

test.describe("responsive layout and usability", () => {
  test("buttons and links are big enough to tap", async ({ page, isMobile }) => {
    test.skip(!isMobile, "phones only");
    await page.goto("/en");
    const small = await page.locator("header button, header a, section#contact button, footer a").evaluateAll((els) =>
      els
        .filter((e) => e.getClientRects().length > 0)
        .map((e) => ({ r: e.getBoundingClientRect(), n: e.getAttribute("aria-label") || e.textContent?.trim().slice(0, 30) }))
        .filter((x) => x.r.width > 0 && (x.r.height < 24 || x.r.width < 24))
        .map((x) => `${x.n} (${Math.round(x.r.width)}×${Math.round(x.r.height)})`),
    );
    expect(small, "tap targets under 24px").toEqual([]);
  });

  test("text is never tiny", async ({ page }) => {
    await page.goto("/en");
    const tiny = await page.locator("main p, main li, main a, main span").evaluateAll((els) => {
      const out = new Set<string>();
      for (const e of els) {
        if (!e.getClientRects().length || !e.textContent?.trim() || e.children.length) continue;
        const px = parseFloat(getComputedStyle(e).fontSize);
        if (px < 10) out.add(`${e.textContent.trim().slice(0, 30)} (${px}px)`);
      }
      return [...out];
    });
    expect(tiny).toEqual([]);
  });

  test("nothing in the header overlaps or is cut off", async ({ page }) => {
    await page.goto("/en");
    const vw = page.viewportSize()!.width;
    const cut = await page.locator("header a, header button").evaluateAll((els, vw) => els.filter((e) => e.getClientRects().length > 0).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && (r.left < -1 || r.right > vw + 1)).length, vw);
    expect(cut).toBe(0);
  });

  test("the layout changes with the screen: menu button on small screens, full links on large", async ({ page }) => {
    await page.goto("/en");
    const wide = page.viewportSize()!.width >= 768; // the header switches at 768px
    const menu = page.getByRole("button", { name: "Menu" });
    if (wide) await expect(menu).toBeHidden();
    else await expect(menu).toBeVisible();
  });

  test("images load and are not stretched", async ({ page }) => {
    await page.goto("/en");
    await scrollThrough(page);
    await page.waitForLoadState("networkidle").catch(() => {});
    const bad = await page.locator("main img").evaluateAll((imgs) =>
      (imgs as HTMLImageElement[])
        .filter((i) => i.getClientRects().length > 0 && i.complete)
        .filter((i) => i.naturalWidth === 0 || (getComputedStyle(i).objectFit === "fill" && Math.abs(i.naturalWidth / i.naturalHeight - i.clientWidth / i.clientHeight) > 0.15))
        .map((i) => i.currentSrc.slice(-60)),
    );
    expect(bad).toEqual([]);
  });

  test("keyboard focus is always visible", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard only");
    await page.goto("/en");
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      const ok = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e || e === document.body) return true;
        const s = getComputedStyle(e);
        return s.outlineStyle !== "none" || s.boxShadow !== "none" || e.matches(":focus-visible") === false;
      });
      expect(ok, `focus ring missing on tab stop ${i + 1}`).toBe(true);
    }
  });
});
