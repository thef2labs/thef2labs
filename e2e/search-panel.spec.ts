import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("search field and results fit phones, tablets and short views", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Search", exact: true });
  const input = dialog.getByRole("textbox", { name: "Search products", exact: true });
  await expect(input).toBeFocused();
  await expect(dialog.locator(".search-item")).toHaveCount(4);
  await expect(dialog.getByRole("button", { name: "Clear search", exact: true })).toHaveCount(0);
  await mkdir("tmp/search-panel-review", { recursive: true });
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [600, 800], [740, 360], [820, 900], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    const bounds = await dialog.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1);
    expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(height + 1);
    const field = await input.boundingBox();
    expect(field!.height).toBeLessThanOrEqual(50);
    expect(field!.width).toBeGreaterThanOrEqual(120);
    await expect(input).toHaveCSS("font-size", "16px");
    const content = dialog.locator(".modal-content");
    expect(await content.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    for (const image of await dialog.locator(".search-item img").all()) await expect(image).toHaveCSS("object-fit", "contain");
    if ([390, 740, 1440].includes(width)) await page.screenshot({ path: `tmp/search-panel-review/search-${width}x${height}.png` });
  }
  await page.setViewportSize({ width: 390, height: 360 });
  await dialog.locator(".modal-content").evaluate(node => { node.scrollTop = node.scrollHeight; });
  await expect(input).toBeInViewport();
  await expect(dialog.getByRole("button", { name: "Close search", exact: true })).toBeInViewport();
  await dialog.getByRole("link").last().focus();
  await expect(dialog.getByRole("link").last()).toBeInViewport();
  await expect(input).toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Close search", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Search", exact: true })).toBeFocused();
});

test("search clears back to suggestions, keeps focus and submits with Enter", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Search", exact: true });
  const input = dialog.getByRole("textbox", { name: "Search products", exact: true });
  await input.fill("lamp");
  await expect(dialog.locator(".search-item").first()).toBeVisible();
  const clear = dialog.getByRole("button", { name: "Clear search", exact: true });
  const clearBounds = await clear.boundingBox();
  expect(clearBounds!.width).toBeGreaterThanOrEqual(44);
  expect(clearBounds!.height).toBeGreaterThanOrEqual(44);
  expect(clearBounds!.x + clearBounds!.width).toBeLessThan(320);
  await clear.click();
  await expect(input).toHaveValue("");
  await expect(input).toBeFocused();
  await expect(clear).toHaveCount(0);
  await expect(dialog.locator(".search-item")).toHaveCount(4);
  await input.fill("lamp");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=lamp$/);
  await expect(page.getByRole("heading", { name: "Search", exact: true })).toBeVisible();
  await expect(page.locator("main .product-card").first()).toBeVisible();
});
