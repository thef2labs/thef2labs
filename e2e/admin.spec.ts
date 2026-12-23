import { expect, test } from "@playwright/test";

test("owner overview has sample metrics, queues and an honest readiness gate", async ({ page, request }) => {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "A little order. More possibility." })).toBeVisible();
  await expect(page.getByText("Admin preview", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Captured collections/ })).toBeVisible();
  await page.getByRole("link", { name: "Review launch checklist →" }).click();
  await expect(page.getByRole("heading", { name: /Preview ready.*Commerce pending/ })).toBeVisible();
  await expect(page.getByText("Connected service verification is pending.")).toBeVisible();
  const ready = await request.get("/api/ready");
  expect(ready.status()).toBe(503);
  expect(await ready.json()).toEqual({ version: 1, status: "not_ready" });
});

test("support projection removes financial totals and denies direct endpoints", async ({ page }) => {
  await page.goto("/admin");
  await page.getByLabel("Preview role").selectOption("support");
  await expect(page.getByRole("heading", { name: "Your support workspace." })).toBeVisible();
  await expect(page.getByRole("link", { name: /Captured collections/ })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Admin navigation" }).getByRole("link", { name: "Products", exact: true })).toHaveCount(0);
  const direct = await page.request.get("/api/admin-preview?role=support&view=products");
  expect(direct.status()).toBe(403);
  const overview = await page.request.get("/api/admin-preview?role=support");
  expect((await overview.json()).metrics).toBeNull();
  await page.goto("/admin/products?role=support");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("does not have access");
});

test("sample stock adjustments persist on refresh with a reason and audit trail", async ({ page }) => {
  await page.goto("/admin/inventory?role=manager&q=ARC-ORANGE");
  const row = page.getByRole("row").filter({ hasText: "ARC-ORANGE" }).first();
  await row.getByText("Adjust stock", { exact: true }).click();
  await row.getByLabel("Quantity change").fill("3");
  await row.getByLabel("Adjustment reason").fill("Sample physical count");
  await row.getByRole("button", { name: "Save adjustment" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Sample change saved" })).toBeVisible();
  await expect(page.getByRole("table").last()).toContainText("Sample physical count");
  await page.reload();
  await expect(page.getByRole("table").last()).toContainText("Sample physical count");
  await page.getByRole("navigation", { name: "Admin navigation" }).getByRole("link", { name: "Activity log" }).click();
  await expect(page).toHaveURL(/\/admin\/audit/);
  await expect(page.getByRole("table")).toContainText("inventory.adjust");
  await expect(page.getByRole("table")).not.toContainText("Sample physical count");
});

test("filtered page two survives an order detail round trip and keyboard use", async ({ page }) => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/admin/orders?role=owner&status=captured&page=2");
    await expect(page.getByRole("navigation", { name: "List pages" })).toContainText("Page 2");
    const open = page.getByRole("link", { name: /^Open F2-S/ }).first();
    await open.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Purchased items" })).toBeVisible();
    await page.getByRole("link", { name: "← Back to orders" }).click();
    await expect(page).toHaveURL(/status=captured&page=2/);
    await expect(page.getByRole("navigation", { name: "List pages" })).toContainText("Page 2");
  }
});

test("order fulfillment progresses without editing captured evidence", async ({ page }) => {
  await page.goto("/admin/orders/F2-S1042?role=manager");
  await page.getByRole("button", { name: "Mark as processing" }).click();
  await expect(page.getByRole("button", { name: "Mark as packed" })).toBeVisible();
  await page.getByRole("button", { name: "Mark as packed" }).click();
  await expect(page.getByLabel("Courier name")).toBeVisible();
  await page.getByLabel("Courier name").fill("Sample courier");
  await page.getByLabel("HTTPS tracking URL").fill("https://example.com/track/sample");
  await page.getByRole("button", { name: "Mark as shipped" }).click();
  await expect(page.getByRole("link", { name: "Open tracking ↗" })).toHaveAttribute("href", "https://example.com/track/sample");
  await expect(page.getByText("Sample fulfillment: shipped", { exact: true })).toBeVisible();
  await expect(page.getByRole("definition").last()).toHaveText("₹999.00");
  await page.goto("/admin/orders/F2-S1039?role=manager");
  await expect(page.getByText("Payment review, unpaid or held orders cannot proceed to fulfillment.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Mark as/ })).toHaveCount(0);
});

test("support can follow up an inquiry and save an internal order note", async ({ page }) => {
  await page.goto("/admin/inquiries?role=support&q=INQ-S209");
  await page.getByText("Studio desk gifting · 40 pieces", { exact: true }).click();
  await page.getByLabel("Inquiry status", { exact: true }).selectOption("in_progress");
  await page.getByLabel("Inquiry assignee").selectOption("support");
  await page.getByLabel("Internal follow-up note").fill("Sample brief review arranged.");
  await page.getByRole("button", { name: "Save sample follow-up" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Sample change saved" })).toBeVisible();
  await page.getByText("Studio desk gifting · 40 pieces", { exact: true }).click();
  await expect(page.getByText("Sample brief review arranged.", { exact: true })).toBeVisible();
  await page.goto("/admin/orders/F2-S1042?role=support");
  await expect(page.getByRole("button", { name: /^Mark as/ })).toHaveCount(0);
  await page.getByLabel("Add internal note").fill("Sample reply prepared.");
  await page.getByRole("button", { name: "Save sample note" }).click();
  await expect(page.getByText("Sample reply prepared.", { exact: true })).toBeVisible();
});

test("product draft changes do not alter shopper catalog or purchased items", async ({ page }) => {
  await page.goto("/admin/products/arc?role=manager");
  await page.getByLabel("Product name").fill("Sample revised Arc stand");
  await page.getByLabel("Base price (INR)").fill("1250");
  await page.getByRole("button", { name: "Save sample draft" }).click();
  await expect(page.getByText("Revision 2", { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Product name")).toHaveValue("Sample revised Arc stand");
  await page.goto("/products/arc-console-stand");
  await expect(page.getByRole("heading", { name: "Arc Console Stand", exact: true })).toBeVisible();
  await page.goto("/admin/orders/F2-S1042?role=manager");
  await expect(page.getByText("Arc Console Stand", { exact: true })).toBeVisible();
});

test("empty and failed requests remain distinguishable and retryable", async ({ page }) => {
  await page.goto("/admin/orders?q=F2-NONE");
  await expect(page.getByRole("heading", { name: "Nothing here yet." })).toBeVisible();
  await page.route("**/api/admin-preview?*", route => route.fulfill({ status: 503, contentType: "application/json", body: '{"error":"Sample service unavailable."}' }));
  await page.goto("/admin");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Sample service unavailable.");
  await expect(page.getByRole("link", { name: /Captured collections/ })).toHaveCount(0);
  await page.unroute("**/api/admin-preview?*");
  await page.getByRole("button", { name: "Retry workspace" }).click();
  await expect(page.getByRole("link", { name: /Captured collections/ })).toBeVisible();
});

test("mobile menu and workspace reflow without page overflow at five widths", async ({ page }) => {
  for (const width of [320, 390, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/admin");
    await expect(page.getByRole("link", { name: /Captured collections/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /Workspace menu/ }).click();
  const orders = page.getByRole("navigation", { name: "Admin navigation" }).getByRole("link", { name: "Orders", exact: true });
  await orders.focus(); await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /Workspace menu/ })).toBeFocused();
  await page.getByRole("button", { name: /Workspace menu/ }).click();
  await orders.focus(); await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin\/orders/);
  await expect(page.getByRole("navigation", { name: "Admin navigation" })).toBeHidden();
  await expect(page.getByRole("heading", { name: "All sample orders" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("mobile contact puts the first field within the initial viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/contact");
  const field = page.getByRole("textbox", { name: "Your name", exact: true });
  await expect(field).toBeVisible();
  const box = await field.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(844);
});
