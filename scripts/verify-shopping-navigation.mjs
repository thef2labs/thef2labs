import { mkdir, writeFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";
import { testActor, browserCookies, cleanupActor } from "./admin-test-helpers.mjs";

const origin = process.env.REVIEW_ORIGIN ?? "http://127.0.0.1:3102";
const directory = "tmp/shopping-navigation-review";
await mkdir(directory, { recursive: true });
let actor, browser;
const checks = [], errors = [];
try {
  actor = await testActor(); // Own disposable verified customer; sends no email.
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ reducedMotion: "reduce" });
  await context.addCookies(browserCookies(actor, origin));
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(`${origin}/account/login`);
  await expect(page).toHaveURL(`${origin}/collections`);
  await expect(page.locator("#collection-title")).toBeVisible();
  const count = await page.locator(".product-card:visible").count();
  expect(count).toBeGreaterThan(0);
  checks.push({ check: "signed-in default login destination", path: "/collections", count });
  await page.goto(`${origin}/account/login?returnTo=/account/addresses`);
  await expect(page).toHaveURL(`${origin}/account/addresses`);
  await expect(page.getByRole("heading", { name: "Saved addresses", exact: true })).toBeVisible();
  checks.push({ check: "explicit account destination retained" });
  for (const width of [375, 820, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/account`);
    await expect(page.getByRole("heading", { name: "Your profile", exact: true })).toBeVisible();
    const start = Date.now();
    await page.getByRole("link", { name: "Continue shopping" }).click();
    await expect(page.locator("#collection-title")).toBeVisible({ timeout: 15000 });
    await expect(page.locator(".product-card:visible")).toHaveCount(count);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    checks.push({ check: "account to shopping", width, elapsedMs: Date.now() - start, count });
    await page.goto(`${origin}/`);
    if (width === 1440) {
      await page.getByRole("navigation", { name: "Main navigation", exact: true }).getByRole("link", { name: "Collections", exact: true }).click();
    } else {
      await page.getByRole("button", { name: "Toggle navigation", exact: true }).click();
      await page.getByRole("dialog").getByRole("link", { name: "Collections", exact: true }).click();
    }
    await expect(page.locator("#collection-title")).toBeVisible({ timeout: 15000 });
    // Next retains hidden route trees; count only the current visible grid.
    await expect(page.locator(".product-card:visible")).toHaveCount(count);
    await page.getByRole("combobox", { name: "Sort products", exact: true }).selectOption("price-asc");
    await expect(page).toHaveURL(/\/collections\?sort=price-asc$/);
    await expect(page.locator(".product-card:visible")).toHaveCount(count);
    checks.push({ check: "header/menu collections and sorting", width, count });
    await page.screenshot({ path: `${directory}/collections-${width}.png` });
  }
  expect(errors).toEqual([]);
  await writeFile(`${directory}/results.json`, JSON.stringify({ origin, checks, browserErrors: errors }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, browserErrors: errors.length }));
} finally {
  await browser?.close();
  if (actor && !await cleanupActor(actor)) throw new Error("Synthetic navigation customer cleanup did not complete.");
}
