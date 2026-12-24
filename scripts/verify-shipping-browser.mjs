import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const origin = process.env.REVIEW_ORIGIN ?? "http://127.0.0.1:3102";
const directory = "tmp/shipping-review";
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const checks = [], errors = [];
try {
  for (const width of [320, 375, 820, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(`${origin}/products/helmet-holder`);
    await expect(page.getByRole("heading", { level: 1, exact: true, name: "Helmet Holder" })).toBeVisible();
    await expect(page.locator(".shipping-announcement")).toContainText("499+");
    await expect(page.locator(".product-purchase .shipping-note")).toContainText("shipping below");
    await page.getByRole("group", { name: "Product pack", exact: true }).getByRole("button", { name: "Mixed pack of 4", exact: true }).click();
    await page.getByRole("button", { name: "Add to cart", exact: true }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    await expect(drawer.locator(".cart-shipping-row strong")).toContainText("99.00");
    await expect(drawer.locator(".shipping-note")).toContainText("250 more");
    await drawer.getByRole("button", { name: "Increase quantity", exact: true }).click();
    await expect(drawer.locator(".shipping-note")).toContainText("1 more");
    await expect(drawer.locator(".cart-shipping-row strong")).toContainText("99.00");
    await drawer.getByRole("button", { name: "Increase quantity", exact: true }).click();
    await expect(drawer.locator(".cart-shipping-row strong")).toHaveText("Free");
    await expect(drawer.locator(".shipping-note")).toContainText("qualifies for free shipping");
    await drawer.getByRole("button", { name: "Decrease quantity", exact: true }).click();
    await expect(drawer.locator(".cart-shipping-row strong")).toContainText("99.00");
    await drawer.getByRole("link", { name: "Shipping details", exact: true }).click();
    await expect(page).toHaveURL(`${origin}/policies/shipping`);
    await expect(drawer).not.toBeVisible();
    await expect(page.getByRole("heading", { name: "Shipping fees", exact: true })).toBeVisible();
    await expect(page.locator("main:visible")).toContainText("499 or more");
    await page.goto(`${origin}/cart`);
    await expect(page.locator(".cart-shipping-row strong:visible")).toContainText("99.00");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `${directory}/cart-${width}.png` });
    await page.getByRole("button", { name: "Remove Helmet Holder", exact: true }).click();
    await expect(page.locator(".cart-shipping-row:visible")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Your cart is empty.", exact: true })).toBeVisible();
    checks.push({ width, paidShippingBelowThreshold: true, freeShippingAboveThreshold: true, feeRestoredAfterDecrease: true, shippingLinkClosesDrawer: true, cartPersistsFee: true, emptyCartHasNoFee: true });
    await context.close();
  }
  expect(errors).toEqual([]);
  await writeFile(`${directory}/browser-results.json`, JSON.stringify({ origin, checks, browserErrors: errors }, null, 2));
  console.log(JSON.stringify({ viewportJourneysPassed: checks.length, browserErrors: errors.length }));
} finally { await browser.close(); }
