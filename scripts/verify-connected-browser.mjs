import { chromium, expect as baseExpect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Local, anonymous checks only. All form attempts below are intercepted before
// they reach the server. This script never requests an email or a payment.
const origin = process.env.CONNECTED_TEST_ORIGIN ?? "http://127.0.0.1:3100";
if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) throw new Error("Connected browser checks require an explicit loopback origin.");
const expect = baseExpect.configure({ timeout: 20000 });
const directory = new URL("../tmp/connected-review/", import.meta.url);
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ reducedMotion: "reduce" });
const page = await context.newPage();
page.setDefaultTimeout(20000);
page.setDefaultNavigationTimeout(45000);
const errors = [], failures = [], checks = [];
const flowsOnly = process.argv.includes("--flows-only");
page.on("pageerror", error => errors.push(error.message));
try {
  const catalog = await context.request.get(origin + "/api/search?q=stand");
  expect(catalog.ok()).toBe(true);
  const { products } = await catalog.json();
  expect(products.length).toBeGreaterThan(0);
  const product = products.find(item => item.personalization && item.variants.some(variant => variant.stock > 0));
  expect(product).toBeTruthy();
  const routes = ["/", "/collections", `/products/${product.slug}`, "/about", "/contact", "/bulk-order", "/blog", "/account/login", "/cart"];
  for (const width of flowsOnly ? [] : [320, 390, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      await page.goto(origin + route);
      await expect(page.getByRole("main")).toBeVisible();
      await expect(page.locator("footer")).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (overflow) failures.push(`${route} overflows at ${width}px`);
      checks.push({ route, width, overflow });
    }
    await page.screenshot({ path: fileURLToPath(new URL(`cart-${width}.png`, directory)) });
  }
  if (!flowsOnly) console.log("Checked nine connected routes at five widths.");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + `/products/${product.slug}`);
  await page.getByRole("textbox", { name: "Personalization", exact: true }).fill("CHECK01");
  const available = product.variants.find(variant => variant.stock > 0);
  await page.getByRole("button", { name: available.name, exact: true }).click();
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("CHECK01");
  await page.getByRole("link", { name: "View your cart", exact: true }).click();
  await expect(page).toHaveURL(origin + "/cart", { timeout: 20000 });
  await page.reload();
  await expect(page.getByRole("main")).toContainText("CHECK01");
  if (process.argv.includes("--test-checkout")) {
    await expect(page.getByRole("main").getByRole("link", { name: "Continue to test checkout", exact: true })).toHaveAttribute("href", "/checkout");
    await expect(page.getByRole("main")).toContainText("No real money is charged");
  } else {
    await expect(page.getByRole("main").getByRole("button", { name: "Checkout unavailable", exact: true })).toBeDisabled();
    await expect(page.getByRole("main").getByRole("link", { name: "Ask a product question", exact: true })).toHaveAttribute("href", "/contact");
  }
  await page.goto(origin + "/checkout");
  await expect(page).toHaveURL(/\/account\/login\?returnTo=%2Fcheckout/);
  await expect(page.getByRole("main").getByLabel("Password", { exact: true })).toBeVisible();
  await page.goto(origin + "/cart");
  await expect(page.getByRole("main")).toContainText("CHECK01");
  console.log("Verified database product configuration, cart reload, configured checkout availability and cart preservation through a protected direct-checkout request.");

  await page.route("**/api/forms", route => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Synthetic storage outage. Please retry." }) }));
  await page.goto(origin + "/contact");
  await page.getByLabel("Your name", { exact: true }).fill("Browser check");
  await page.getByLabel("Email", { exact: true }).fill("browser-check@f2labs.invalid");
  await page.getByLabel("Subject", { exact: true }).fill("Synthetic check");
  await page.getByLabel("Message", { exact: true }).fill("Keep this brief after failure.");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Synthetic storage outage");
  await expect(page.getByLabel("Message", { exact: true })).toHaveValue("Keep this brief after failure.");
  const consent = page.locator("#newsletter input[type=checkbox]");
  await expect(consent).not.toBeChecked();
  await page.locator("#newsletter-email").fill("browser-check@f2labs.invalid");
  await consent.check();
  await page.getByRole("button", { name: "Subscribe to newsletter" }).click();
  await expect(page.locator("#newsletter").getByRole("status")).toContainText("Synthetic storage outage");
  await expect(page.locator("#newsletter-email")).toHaveValue("browser-check@f2labs.invalid");
  console.log("Verified initially unchecked consent and input preservation after intercepted inquiry/newsletter failures. No form reached the server.");
  expect(failures).toEqual([]);
  expect(errors).toEqual([]);
  console.log("No page overflow or uncaught browser errors were observed. Real browser zoom and full assistive-technology acceptance remain separate.");
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally {
  await writeFile(new URL(flowsOnly ? "flows-report.json" : "report.json", directory), JSON.stringify({ checks, failures, errors }, null, 2));
  await browser.close();
}
