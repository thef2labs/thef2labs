import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";

const origin = process.env.REVIEW_ORIGIN ?? "http://127.0.0.1:3100";
const { products } = JSON.parse(await readFile(new URL("../src/lib/owner-catalog.json", import.meta.url), "utf8"));
const money = paise => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);
const directory = "tmp/owner-catalog-review";
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const checks = [], errors = [];
try {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  for (const width of [320, 375, 390, 820, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/collections`);
    await expect(page.locator("main h1")).toHaveCount(1);
    await expect(page.locator("main h1")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".product-card")).toHaveCount(products.length);
    await expect(page.locator("main")).not.toContainText("Request a price");
    if (width < 600) {
      const cards = await page.locator(".product-card").evaluateAll(nodes => nodes.slice(0, 2).map(n => n.getBoundingClientRect().y));
      expect(Math.abs(cards[0] - cards[1])).toBeLessThan(1);
    }
    for (const product of products) {
      await page.goto(`${origin}/products/${product.slug}`);
      await expect(page.locator("main h1")).toHaveCount(1);
      await expect(page.locator("main h1")).toHaveText(product.name);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator(".detail-price")).toContainText(money(product.price));
      await expect(page.getByRole("button", { name: "Add to cart", exact: true })).toBeEnabled();
      const gallery = page.getByRole("group", { name: "Product gallery", exact: true }).getByRole("button");
      await expect(gallery).toHaveCount(product.images.length);
      for (const photo of await gallery.all()) {
        await photo.click();
        await expect.poll(() => page.locator(".product-main-image img").evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      if (product.slug === "helmet-holder") {
        const options = page.getByRole("group", { name: "Product pack", exact: true });
        await options.getByRole("button", { name: "Mixed pack of 4", exact: true }).click();
        await expect(page.locator(".detail-price")).toContainText(money(24900));
        await expect(page.locator(".product-main-image img")).toHaveAttribute("src", /helmet-holder-red/);
        await options.getByRole("button", { name: "White (single)", exact: true }).click();
        await expect(page.locator(".detail-price")).toContainText(money(19900));
        await expect(page.locator(".product-main-image img")).toHaveAttribute("src", /helmet-holder-white/);
        if ([375, 1440].includes(width)) await page.screenshot({ path: `${directory}/helmet-${width}.png`, fullPage: true });
      }
      checks.push({ width, slug: product.slug, pricePaise: product.price, photos: product.images.length });
    }
  }
  const helmet = products.find(p => p.slug === "helmet-holder");
  const pack = helmet.variants.find(v => v.adjustment === 5000);
  await page.goto(`${origin}/products/helmet-holder?variant=${pack.id}`);
  await expect(page.locator(".detail-price")).toContainText(money(24900));
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Mixed pack of 4");
  await expect(page.getByRole("dialog")).toContainText(money(24900));
  const response = await context.request.get(`${origin}/api/search?q=helmet`);
  expect(response.status()).toBe(200);
  const result = await response.json();
  expect(result.products.find(p => p.slug === "helmet-holder")).toMatchObject({ price: 19900, inquiryOnly: false });
  expect(errors).toEqual([]);
  await writeFile(`${directory}/results.json`, JSON.stringify({ checks, helmetOptionsVerified: true, packCartPaise: 24900, searchVerified: true, browserErrors: errors }, null, 2));
  console.log(`Passed ${checks.length} product/viewport checks, every gallery, both helmet prices/photos, pack cart total and search. No checkout or form submission.`);
} finally { await browser.close(); }
