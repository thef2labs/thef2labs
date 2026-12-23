import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("collection header keeps complete product previews and brings browsing into view", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/collections");
  await expect(page.locator("main h1")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Collections", exact: true })).toBeVisible();
  await expect(page.locator(".product-card").first()).toBeVisible();
  await mkdir("tmp/collection-theme-review", { recursive: true });
  for (const width of [320, 390, 600, 767, 768, 820, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    const header = await page.locator(".collection-banner").boundingBox();
    expect(header!.height).toBeLessThan(300);
    const first = await page.locator(".product-card").first().boundingBox();
    const copy = await page.locator(".banner-copy").boundingBox();
    expect(Math.abs(copy!.x - first!.x)).toBeLessThan(2);
    expect(first!.y).toBeLessThan(650);
    if (width < 768) {
      await expect(page.locator(".collection-preview")).toBeHidden();
      const next = await page.locator(".product-card").nth(1).boundingBox();
      expect(Math.abs(next!.y - first!.y)).toBeLessThan(2);
    } else {
      await expect(page.locator(".collection-preview")).toBeVisible();
      for (const image of await page.locator(".collection-preview img").all()) {
        await expect(image).toHaveCSS("object-fit", "contain");
        await expect.poll(() => image.evaluate(img => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0)).toBe(true);
      }
    }
    if ([390, 820, 1920].includes(width)) await page.screenshot({ path: `tmp/collection-theme-review/collection-${width}.png` });
  }
  await page.getByRole("navigation", { name: "Product categories" }).getByRole("link", { name: "Home", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Home", exact: true })).toBeVisible();
  const activeHeader = page.locator(".collection-banner:visible");
  await expect(activeHeader).toHaveCount(1);
  const previewCount = await activeHeader.locator(".collection-preview-piece").count();
  expect(previewCount).toBeGreaterThan(0);
  expect(previewCount).toBeLessThanOrEqual(3);
  const previewSources = await activeHeader.locator(".collection-preview img").evaluateAll(nodes => nodes.map(node => new URL((node as HTMLImageElement).src).searchParams.get("url")));
  const cardSources = await page.locator(".product-card:visible .card-image").evaluateAll(nodes => nodes.map(node => new URL((node as HTMLImageElement).src).searchParams.get("url")));
  for (const source of previewSources) expect(cardSources).toContain(source);
});

test("one brand theme stays consistent under light and dark device preferences", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mkdir("tmp/collection-theme-review", { recursive: true });
  const signatures = new Map<string, unknown>();
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    for (const route of ["/", "/collections", "/contact", "/account/login"]) {
      await page.goto(route);
      await expect(page.locator("main h1")).toHaveCount(1);
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute("content", "only light");
      await page.evaluate(() => document.fonts.ready);
      const signature = await page.evaluate(() => {
        const colors = (node: Element) => { const style = getComputedStyle(node); return { background: style.backgroundColor, color: style.color, scheme: style.colorScheme }; };
        return {
          root: colors(document.documentElement), body: colors(document.body),
          header: colors(document.querySelector(".site-header")!), heading: colors(document.querySelector("main h1")!),
          fields: [...document.querySelectorAll("main input,main select,main textarea")].filter(node => node.getBoundingClientRect().width > 0 && !node.closest(".honeypot")).map(colors),
        };
      });
      expect(signature.root.scheme).toContain("light");
      expect(signature.root.scheme).not.toContain("dark");
      if (colorScheme === "light") signatures.set(route, signature);
      else expect(signature, `Shared theme on ${route}`).toEqual(signatures.get(route));
      if (route === "/collections") {
        await expect.poll(() => page.locator(".product-card img").first().evaluate(img => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0)).toBe(true);
        await page.screenshot({ path: `tmp/collection-theme-review/device-${colorScheme}.png` });
      }
    }
  }
  expect(errors).toEqual([]);
});
