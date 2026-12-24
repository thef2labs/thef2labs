import { chromium, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { testActor, browserCookies, cleanupActor } from "./admin-test-helpers.mjs";

const origin = process.env.REVIEW_ORIGIN ?? "http://127.0.0.1:3102";
if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) throw new Error("Use the isolated Test Mode review server.");
const directory = "tmp/payment-recovery-review";
await mkdir(directory, { recursive: true });
const { products } = JSON.parse(await readFile(new URL("../src/lib/owner-catalog.json", import.meta.url), "utf8"));
const product = products.find(p => p.slug === "helmet-holder"), variant = product.variants[0];
const cart = [{ slug: product.slug, variantId: variant.id, text: "", quantity: 1 }];
const delivery = { label: "Test", recipient_name: "Synthetic recovery", phone: "9000000000", address_line_1: "Synthetic street", address_line_2: "", city: "Test", region: "Test", postal_code: "560001", country_code: "IN" };
const quote = { token: "0".repeat(64), attemptId: randomUUID(), items: [{ productId: product.id, variantId: variant.id, slug: product.slug, name: product.name, variantName: variant.name, sku: "SYNTHETIC", image: product.images[0], personalization: "", quantity: 1, unitPaise: 19900, personalizationPaise: 0, totalPaise: 19900 }], subtotalPaise: 19900, shippingPaise: 9900, taxPaise: 0, taxMode: "none", totalPaise: 29800, currency: "INR", delivery, rules: { revision: "synthetic-recovery", kind: "development-test", shippingPaise: 9900, freeShippingThresholdPaise: 49900, taxMode: "none", taxBasisPoints: 0, pinPrefixes: ["560"] } };
const initialOrder = { id: randomUUID(), reference: "SYNTHETIC-RECOVERY", paymentMode: "test", paymentState: "pending", providerState: "uncertain", providerOrderId: null, totalPaise: 29800, currency: "INR", expiresAt: new Date(Date.now() + 900000).toISOString(), keyId: "rzp_test_synthetic" };
let browser;
const actors = [], checks = [], errors = [];
try {
  const customer = await testActor(); actors.push(customer);
  browser = await chromium.launch({ channel: "chrome", headless: true });
  for (const width of [375, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 950 }, reducedMotion: "reduce" });
    await context.addCookies(browserCookies(customer, origin));
    await context.addInitScript(value => localStorage.setItem("f2labs.cart.connected.v1", JSON.stringify(value)), cart);
    let creates = 0, checksMade = 0; const paths = [];
    await context.route("**/api/checkout/quote", route => route.fulfill({ contentType: "application/json", body: JSON.stringify({ quote }) }));
    await context.route("**/api/checkout/orders", route => { creates++; return route.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ order: initialOrder }) }); });
    await context.route("**/api/checkout/orders/*", route => {
      checksMade++; paths.push(new URL(route.request().url()).search);
      if (checksMade === 1) return route.abort("failed");
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ order: { ...initialOrder, providerState: "ready", providerOrderId: "order_Synthetic" } }) });
    });
    await context.route("https://checkout.razorpay.com/**", route => route.abort());
    const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message));
    await page.goto(`${origin}/checkout`);
    for (const [label, value] of [["Recipient name", delivery.recipient_name], ["Indian mobile number", delivery.phone], ["Street address", delivery.address_line_1], ["City", delivery.city], ["State", delivery.region], ["PIN code", delivery.postal_code]]) await page.getByRole("textbox", { name: label, exact: true }).fill(value);
    await page.getByRole("button", { name: "Review the total", exact: true }).click();
    await page.getByRole("button", { name: /Pay .* in Test Mode/ }).click();
    await expect(page.getByText("Payment setup is not confirmed yet.", { exact: false })).toBeVisible();
    await expect(page.getByRole("button", { name: "Check checkout status", exact: true })).toBeEnabled();
    await expect(page.locator(".checkout-message").filter({ hasText: "Connection interrupted" })).toBeVisible({ timeout: 12000 });
    await page.getByRole("button", { name: "Check checkout status", exact: true }).click();
    await expect(page.getByRole("button", { name: /Pay .* in Test Mode/ })).toBeEnabled();
    expect(creates).toBe(1); expect(paths[0]).toBe("?snapshot=1"); expect(paths[1]).toBe("");
    expect((await context.request.get(`${origin}/api/admin/payments/health`)).status()).toBe(403);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    checks.push({ width, syntheticCreates: creates, failedReadRecovered: true, automaticSnapshot: true, manualFreshCheck: true, customerHealthDenied: true });
    await context.close();
  }
  const anonymous = await browser.newContext();
  expect((await anonymous.request.get(`${origin}/api/admin/payments/health`)).status()).toBe(401);
  const owner = await testActor("owner"); actors.push(owner);
  const ownerContext = await browser.newContext(); await ownerContext.addCookies(browserCookies(owner, origin));
  const health = await ownerContext.request.get(`${origin}/api/admin/payments/health`, { timeout: 30000 }), result = await health.json();
  expect([200, 503]).toContain(health.status()); expect(result.mode).toBe("test");
  expect(result).not.toHaveProperty("keyId"); expect(result).not.toHaveProperty("secret");
  expect(errors).toEqual([]);
  const healthSummary = { status: health.status(), ok: result.ok, mode: result.mode, category: result.category, providerStatus: result.providerStatus };
  await writeFile(`${directory}/browser-results.json`, JSON.stringify({ checks, health: healthSummary, browserErrors: errors }, null, 2));
  console.log(JSON.stringify({ journeys: checks.length, health: healthSummary, browserErrors: errors.length, realOrdersCreated: 0, realPaymentsAttempted: 0 }));
} finally { await browser?.close(); for (const actor of actors) if (!await cleanupActor(actor)) throw new Error("Synthetic recovery account cleanup failed."); }
