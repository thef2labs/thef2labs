import { expect, test } from "@playwright/test";

test("full-page search keeps the same compact field sizing on every screen", async ({ page }) => {
  await page.goto("/search?q=stand");
  const input = page.getByRole("main").getByRole("textbox", { name: "Search products", exact: true });
  for (const width of [320, 390, 600, 820, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(input).toHaveCSS("font-size", "16px");
    const bounds = await input.boundingBox();
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
    expect(bounds!.height).toBeLessThanOrEqual(50);
    expect(bounds!.width).toBeGreaterThan(120);
    const form = page.getByRole("main").getByRole("search");
    expect(await form.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
  await input.fill("lamp"); await input.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=lamp$/);
  await expect(page.locator("main .product-card").first()).toBeVisible();
});

test("model file controls remain readable and recover after invalid selection", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/contact?topic=custom-print");
  const file = page.getByLabel("Model file (optional)");
  await expect(file).toHaveCSS("font-size", "16px");
  await file.setInputFiles({ name: "unsupported.txt", mimeType: "text/plain", buffer: Buffer.from("unsupported") });
  await expect(page.getByRole("status").filter({ hasText: "Choose an STL or OBJ model." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Request an estimate", exact: true })).toBeDisabled();
  const remove = page.getByRole("button", { name: "Remove file", exact: true });
  expect((await remove.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await remove.click();
  await expect(page.getByRole("button", { name: "Request an estimate", exact: true })).toBeEnabled();
  await expect(file).toHaveValue("");
  await file.setInputFiles({ name: "control-check.obj", mimeType: "text/plain", buffer: Buffer.from("v 0 0 0\nv 10 0 0\nv 0 10 1\nf 1 2 3\n") });
  const units = page.getByLabel("Model units");
  await expect(units).toBeVisible({ timeout: 20000 });
  await units.selectOption("cm"); await expect(units).toHaveValue("cm");
  for (const width of [320, 390, 820, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect((await remove.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await remove.click();
  await expect(units).toHaveCount(0);
});
