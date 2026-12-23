import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
}

test("studio feature shows the full portrait printer with a separate caption", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const studio = page.locator(".studio-feature");
  await expect(studio.getByRole("heading", { level: 2 })).toBeVisible();
  await studio.scrollIntoViewIfNeeded();
  const image = studio.locator(".studio-photo img");
  await expect.poll(() => image.evaluate(img => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0)).toBe(true);
  await mkdir("tmp/studio-feature-review", { recursive: true });
  for (const width of [320, 390, 600, 767, 768, 820, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    await expect(image).toHaveCSS("object-fit", "contain");
    const photo = await studio.locator(".studio-photo").boundingBox();
    const figure = await studio.locator("figure").boundingBox();
    const caption = await studio.locator("figcaption").boundingBox();
    const copy = await studio.locator(".studio-copy").boundingBox();
    expect(Math.abs(photo!.width / photo!.height - 2 / 3)).toBeLessThan(.005);
    expect(caption!.y).toBeGreaterThanOrEqual(photo!.y + photo!.height);
    if (width >= 768) expect(copy!.x).toBeGreaterThanOrEqual(figure!.x + figure!.width);
    else expect(copy!.y).toBeGreaterThanOrEqual(figure!.y + figure!.height);
    for (const link of await studio.getByRole("link").all()) {
      const bounds = await link.boundingBox();
      expect(bounds!.height).toBeGreaterThanOrEqual(44);
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1);
    }
    await fits(page);
    if ([390, 820, 1920].includes(width)) await studio.screenshot({ path: `tmp/studio-feature-review/printer-${width}.png` });
  }
  await studio.getByRole("link", { name: "Start your print", exact: true }).click();
  await expect(page).toHaveURL(/\/contact\?topic=custom-print$/);
  await expect(page.getByRole("heading", { name: "Get a print estimate.", exact: true })).toBeVisible();
});

test("product purchasing reflows across the tablet breakpoint", async ({ page }) => {
  await page.goto("/products/arc-console-stand");
  await expect(page.locator(".product-gallery-panel")).toBeVisible();
  await expect(page.locator(".product-information")).toBeVisible();
  for (const width of [320, 600, 767, 768, 820, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const gallery = await page.locator(".product-gallery-panel").boundingBox();
    const details = await page.locator(".product-intro").boundingBox();
    expect(gallery).not.toBeNull(); expect(details).not.toBeNull();
    if (width >= 768) {
      expect(details!.x).toBeGreaterThanOrEqual(gallery!.x + gallery!.width);
      expect(Math.abs(details!.y - gallery!.y)).toBeLessThanOrEqual(8);
    } else {
      expect(details!.y).toBeGreaterThanOrEqual(gallery!.y + gallery!.height);
      const purchase = await page.locator(".product-purchase").boundingBox();
      expect(purchase!.y).toBeGreaterThanOrEqual(details!.y + details!.height);
    }
    await fits(page);
  }
  await page.setViewportSize({ width: 320, height: 740 });
  const price = await page.locator(".product-price-row").boundingBox();
  expect(price!.y + price!.height).toBeLessThan(740);
  const care = page.locator(".product-disclosure").filter({ has: page.locator("summary", { hasText: "Details & care" }) });
  await care.locator("summary").click();
  await expect(care.locator(".product-specs")).toBeVisible();
  await expect(care).toContainText("Material");
  await care.locator("summary").press("Enter");
  await expect(care.locator(".product-specs")).toBeHidden();
  const about = page.locator(".product-disclosure").filter({ has: page.locator("summary", { hasText: "About this piece" }) });
  await about.locator("summary").click();
  await expect(about.locator(".product-summary")).toContainText("A better foundation");
  await about.locator("summary").click();
  await page.getByRole("textbox", { name: "Personalization", exact: true }).fill("RESPONSIVE");
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("RESPONSIVE");
});

test("phone browsing keeps product images clear and color controls usable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/collections");
  const cards = page.locator(".product-card");
  await expect(cards.first()).toBeVisible();
  for (const width of [320, 340, 360, 390, 430, 600]) {
    await page.setViewportSize({ width, height: 844 });
    const first = await cards.nth(0).boundingBox(), second = await cards.nth(1).boundingBox();
    expect(second!.x).toBeGreaterThan(first!.x + first!.width);
    expect(Math.abs(first!.y - second!.y)).toBeLessThan(2);
    await fits(page);
  }
  await page.setViewportSize({ width: 320, height: 844 });
  const media = await cards.first().locator(".card-media").boundingBox();
  const swatches = await cards.first().locator(".card-swatches").boundingBox();
  expect(swatches!.y).toBeGreaterThanOrEqual(media!.y + media!.height);
  await cards.first().getByRole("button", { name: "Arc Console Stand: Charcoal", exact: true }).click();
  await expect(cards.first().locator(".price")).toContainText("1,099.00");
  await cards.first().getByRole("button", { name: "Next image of Arc Console Stand", exact: true }).click();
  await expect(cards.first().locator(".mobile-gallery-position")).toHaveText("2 / 2");
  for (const swatch of await cards.first().locator(".swatch").all()) {
    const box = await swatch.boundingBox(); expect(box!.width).toBeGreaterThanOrEqual(44); expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await fits(page);
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  const menu = page.getByRole("dialog", { name: "Explore F2 Labs", exact: true });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("link", { name: "Collections", exact: true })).toHaveCSS("font-size", "16px");
  await expect(menu.getByRole("heading")).toHaveCSS("font-size", "18px");
  await menu.getByRole("link", { name: "About", exact: true }).click();
  await expect(page).toHaveURL(/\/about$/);
});

test("phone hero, centered branding and compact footer keep their proportions", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".header-brand")).toBeVisible();
  await expect(page.locator("#hero-title > span")).toBeVisible();
  await expect(page.locator("[data-home-hero] [aria-hidden=false] img")).toHaveCSS("object-fit", "contain");
  for (const width of [320, 360, 390, 430, 600]) {
    await page.setViewportSize({ width, height: 844 });
    const brand = await page.locator(".header-brand").boundingBox();
    expect(Math.abs(brand!.x + brand!.width / 2 - width / 2)).toBeLessThan(1);
    const line = await page.locator("#hero-title > span").boundingBox();
    const lineHeight = await page.locator("#hero-title").evaluate(el => parseFloat(getComputedStyle(el).lineHeight));
    expect(line!.height).toBeLessThanOrEqual(lineHeight + 1);
    const media = await page.locator("[data-home-hero] figure").boundingBox();
    const actions = await page.getByRole("link", { name: "Explore the collection", exact: true }).boundingBox();
    expect(actions!.y).toBeGreaterThanOrEqual(media!.y + media!.height);
    expect(actions!.y + actions!.height).toBeLessThan(844);
    const columns = await page.locator(".footer-column").evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().y));
    expect(Math.abs(columns[0] - columns[1])).toBeLessThan(1);
    const printer = await page.locator(".footer-printer-image").boundingBox();
    expect(printer!.width).toBeLessThanOrEqual(100);
    await fits(page);
  }
});

test("workspace menu is reachable on tablets and short screens", async ({ page }) => {
  await page.goto("/admin");
  const nav = page.getByRole("navigation", { name: "Admin navigation" });
  const menu = page.getByRole("button", { name: /Workspace menu/ });
  for (const width of [320, 800, 820, 850]) {
    await page.setViewportSize({ width, height: 360 });
    await expect(menu).toBeVisible(); await expect(nav).toBeHidden();
    await menu.click();
    await expect(nav).toBeVisible();
    await nav.getByRole("link").last().scrollIntoViewIfNeeded();
    await expect(nav.getByRole("link").last()).toBeInViewport();
    await menu.click();
    await fits(page);
  }
  await page.setViewportSize({ width: 851, height: 360 });
  await expect(menu).toBeHidden(); await expect(nav).toBeVisible();
  await page.locator(".admin-sidebar-footer a").scrollIntoViewIfNeeded();
  await expect(page.locator(".admin-sidebar-footer a")).toBeInViewport();
});

test("short-screen overlays keep their close control visible while content scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await page.goto("/");
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  const menu = page.getByRole("dialog", { name: "Explore F2 Labs", exact: true });
  await menu.getByRole("link").last().scrollIntoViewIfNeeded();
  await expect(menu.getByRole("button", { name: "Close explore f2 labs" })).toBeInViewport();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const search = page.getByRole("dialog", { name: "Search", exact: true });
  await search.locator(".search-item").first().waitFor();
  await search.locator(".search-item").last().scrollIntoViewIfNeeded();
  await expect(search.getByRole("button", { name: "Close search" })).toBeInViewport();
  expect(await search.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Search", exact: true })).toBeFocused();
});

test("empty cart uses the available content width", async ({ page }) => {
  await page.goto("/cart");
  for (const width of [320, 820, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const grid = await page.locator(".cart-page-grid").boundingBox();
    const empty = await page.locator(".cart-page-grid .cart-lines-empty").boundingBox();
    expect(Math.abs(grid!.width - empty!.width)).toBeLessThan(2);
    await fits(page);
  }
});
