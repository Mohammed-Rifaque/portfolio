// Selenium smoke tests in Google Chrome (headless). Run: npm run test:selenium
// Tests another copy of the site with: E2E_BASE_URL=https://… npm run test:selenium
import assert from "node:assert/strict";
import { Builder, By, until } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";

const BASE = (process.env.E2E_BASE_URL || "http://localhost:3100").replace(/\/$/, "");
const SIZES = { desktop: [1440, 900], tablet: [768, 1024], mobile: [390, 844] };

const options = new chrome.Options().addArguments("--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars");
// Analytics calls from test visits are dropped so they never reach the real statistics.
options.addArguments(`--host-resolver-rules=MAP www.google-analytics.com 127.0.0.1, MAP www.googletagmanager.com 127.0.0.1`);
const driver = await new Builder().forBrowser("chrome").setChromeOptions(options).build();
await driver.sendDevToolsCommand("Network.enable", {});
await driver.sendDevToolsCommand("Network.setBlockedURLs", { urls: ["*/api/track*"] });

const results = [];
async function check(name, fn) {
  const t = Date.now();
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name} (${Date.now() - t} ms)`);
  } catch (e) {
    results.push({ name, ok: false });
    console.log(`  ✗ ${name}\n      ${String(e.message).split("\n")[0]}`);
  }
}
const size = (w, h) => driver.sendDevToolsCommand("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
const overflow = () => driver.executeScript("return document.documentElement.scrollWidth - document.documentElement.clientWidth");

try {
  console.log(`Selenium · Chrome · ${BASE}`);

  for (const [label, [w, h]] of Object.entries(SIZES)) {
    await check(`home page fits a ${label} screen (${w}×${h})`, async () => {
      await size(w, h);
      await driver.get(`${BASE}/en`);
      await driver.wait(until.elementLocated(By.css("h1")), 30000);
      assert.ok((await overflow()) <= 1, "page scrolls sideways");
      assert.equal((await driver.findElements(By.css("h1"))).length, 1);
    });
  }
  await size(1440, 900);

  await check("title and language are set", async () => {
    await driver.get(`${BASE}/en`);
    assert.match(await driver.getTitle(), /Mohammed Rifaque/);
    assert.equal(await driver.findElement(By.css("html")).getAttribute("lang"), "en");
  });

  await check("Arabic is right to left", async () => {
    await driver.get(`${BASE}/ar`);
    const html = await driver.findElement(By.css("html"));
    assert.equal(await html.getAttribute("dir"), "rtl");
    assert.equal(await html.getAttribute("lang"), "ar");
  });

  await check("all five sections are on the page", async () => {
    await driver.get(`${BASE}/en`);
    for (const id of ["about", "experience", "work", "skills", "contact"]) assert.equal((await driver.findElements(By.css(`section#${id}`))).length, 1, id);
  });

  await check("the theme toggle switches the theme", async () => {
    await driver.get(`${BASE}/en`);
    const html = await driver.findElement(By.css("html"));
    const before = await html.getAttribute("data-theme");
    const btn = await driver.findElement(By.css('button[aria-label="Toggle colour theme"]'));
    await driver.executeScript("arguments[0].click()", btn);
    assert.notEqual(await html.getAttribute("data-theme"), before);
  });

  await check("an empty contact form is stopped with an error", async () => {
    await driver.get(`${BASE}/en`);
    const submit = await driver.findElement(By.css('section#contact form button[type="submit"]'));
    await driver.executeScript("arguments[0].scrollIntoView({block:'center'}); arguments[0].click()", submit);
    await driver.wait(until.elementLocated(By.css('section#contact form [aria-invalid="true"]')), 10000);
  });

  await check("a project page opens", async () => {
    await driver.get(`${BASE}/en`);
    const href = await driver.findElement(By.css('a[href^="/en/projects/"]')).getAttribute("href");
    await driver.get(href);
    await driver.wait(until.elementLocated(By.css("h1")), 30000);
    assert.ok((await overflow()) <= 1);
  });

  await check("the hero canvas is drawn", async () => {
    await driver.get(`${BASE}/en`);
    const c = await driver.wait(until.elementLocated(By.css("canvas")), 20000);
    assert.ok(Number(await c.getAttribute("width")) > 0);
  });

  await check("charts have data marks", async () => {
    await driver.get(`${BASE}/en`);
    await driver.executeScript("window.scrollTo(0, document.body.scrollHeight)");
    await driver.wait(until.elementLocated(By.css('svg[role="group"] [role="img"]')), 20000);
  });

  await check("an unknown page says it was not found", async () => {
    await driver.get(`${BASE}/en/this-page-does-not-exist`);
    assert.match(await driver.findElement(By.css("body")).getText(), /404|not found/i);
  });

  await check("Rifaq.ai asks a signed-out visitor to sign in", async () => {
    await driver.get(`${BASE}/ai`);
    await driver.wait(until.urlContains("/admin/login"), 30000);
    assert.ok((await driver.findElements(By.css('input[type="password"]'))).length >= 1);
  });

  await check("legal pages open", async () => {
    for (const p of ["/legal/privacy", "/legal/terms"]) {
      await driver.get(`${BASE}${p}`);
      await driver.wait(until.elementLocated(By.css("h1")), 30000);
    }
  });
} finally {
  await driver.quit();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
