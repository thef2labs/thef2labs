import { chromium, expect } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { testActor, browserCookies, cleanupActor } from "./admin-test-helpers.mjs";

const origin = process.env.REVIEW_ORIGIN ?? "http://127.0.0.1:3102";
if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) throw new Error("Use the isolated connected Test Mode server.");
const directory = "tmp/checkout-review-fix";
await mkdir(directory, { recursive: true });
const { products } = JSON.parse(await readFile(new URL("../src/lib/owner-catalog.json", import.meta.url), "utf8"));
const product = products.find(p => p.slug === "helmet-holder");
let actor, browser, orderCalls = 0;
const checks = [], errors = [];
try {
  actor = await testActor();
  browser = await chromium.launch({ channel: "chrome", headless: true });
  for (const width of [375, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: "reduce" });
    await context.addCookies(browserCookies(actor, origin));
    await context.addInitScript(cart => localStorage.setItem("f2labs.cart.connected.v1", JSON.stringify(cart)), [{ slug: product.slug, variantId: product.variants[0].id, text: "", quantity: 1 }]);
    await context.route("**/api/checkout/orders**", route => { orderCalls++; return route.abort(); });
    let calls = 0, release;
    const pending = new Promise(resolve => { release = resolve; });
    await context.route("**/api/checkout/quote", async route => {
      calls++;
      if (calls === 1) { await pending; await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Synthetic quote retry" }) }); }
      else await route.continue();
    });
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(`${origin}/checkout`);
    await expect(page.getByRole("button", { name: "Review the total", exact: true })).toBeEnabled({ timeout: 20000 });
    expect(calls).toBe(0); // Loading the page never auto-submits a quote.
    await expect(page.locator(".checkout-review .checkout-item-list")).toContainText(product.name);
    await expect(page.locator(".checkout-review")).toContainText("Shipping estimate");
    for (const [label, value] of [["Recipient name", "Synthetic quote check"], ["Indian mobile number", "9000000000"], ["Street address", "Synthetic street"], ["City", "Test"], ["State", "Test"], ["PIN code", "560001"]]) await page.getByRole("textbox", { name: label, exact: true }).fill(value);
    await page.getByRole("button", { name: "Review the total", exact: true }).click();
    await expect(page.getByRole("button", { name: /Calculating total/ })).toBeDisabled();
    await expect(page.getByRole("textbox", { name: "Street address", exact: true })).toBeDisabled();
    await expect(page.locator(".checkout-review [role=status]")).toContainText("Checking current prices");
    await expect(page.locator(".checkout-review .checkout-item-list")).toContainText(product.name);
    if (width > 850) expect((await page.locator(".checkout-review").boundingBox()).y).toBeGreaterThanOrEqual(115);
    await page.screenshot({ path: `${directory}/calculating-${width}.png`, fullPage: true });
    release();
    await expect(page.locator(".checkout-message")).toContainText("Synthetic quote retry");
    await expect(page.getByRole("button", { name: "Review the total", exact: true })).toBeEnabled();
    await expect(page.getByRole("textbox", { name: "Street address", exact: true })).toHaveValue("Synthetic street");
    const response = page.waitForResponse(r => new URL(r.url()).pathname === "/api/checkout/quote");
    await page.getByRole("button", { name: "Review the total", exact: true }).click();
    expect((await response).status()).toBe(200);
    await expect(page.getByRole("button", { name: /Pay .* in Test Mode/ })).toBeEnabled();
    await expect(page.locator(".checkout-review .checkout-grand-total")).toContainText("298.00");
    await expect(page.locator(".checkout-review .checkout-totals")).toContainText("99.00");
    expect(calls).toBe(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    checks.push({ width, automaticQuoteCalls: 0, pendingSummaryVisible: true, retryRetainsAddress: true, actualQuoteTotalPaise: 29800 });
    await context.close();
  }
  expect(errors).toEqual([]); expect(orderCalls).toBe(0);
  await writeFile(`${directory}/browser-results.json`, JSON.stringify({ checks, orderCalls, browserErrors: errors }, null, 2));
  console.log(JSON.stringify({ viewportJourneys: checks.length, actualQuotes: checks.length, orderCalls, browserErrors: errors.length }));
} finally { await browser?.close(); if (actor && !await cleanupActor(actor)) throw new Error("Synthetic quote customer cleanup failed."); }
