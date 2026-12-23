import { expect, test, type Page } from "@playwright/test";
async function addPersonalized(page: Page) {
  await page.goto("/products/arc-console-stand");
  await page.getByRole("textbox", { name: "Personalization", exact: true }).fill("GAMER01");
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Your cart (1)", exact: true })).toBeVisible();
}
test("home follows the section sequence and collection tabs work", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/F2 Labs/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("MAKE SPACE.MAKE IT YOURS.");
  await expect(page.locator("main > section").first()).toHaveAttribute("data-home-hero", "true");
  await expect(page.locator("[data-home-hero] [aria-hidden=false] img")).toHaveAttribute("src", /ripple-device-stand-with-laptop/);
  const sections = await page.locator("main h2").allTextContents();
  expect(sections).toEqual(["Find your next piece.", "Small things. Big personality.", "A little character for your kitchen.", "Your next idea,made tangible.", "Ideas worth making room for."]);
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await expect(page.getByRole("tabpanel").getByRole("link", { name: "Flute Ambient Lamp", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Lifestyle", exact: true }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("tab", { name: "Home", exact: true })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("link", { name: "See the process", exact: true }).click();
  await expect(page).toHaveURL(/\/about#process/);
});
test("collection sorting, swatches, galleries and empty categories", async ({ page }) => {
  await page.goto("/collections");
  await page.getByLabel("Sort products").selectOption("price-asc");
  await expect(page).toHaveURL(/sort=price-asc/);
  await expect(page.locator(".product-card").first().getByRole("heading")).toHaveText("Tilt Phone Stand");
  await page.reload();
  await expect(page.getByLabel("Sort products")).toHaveValue("price-asc");
  await page.getByRole("button", { name: "Tilt Phone Stand: Stone", exact: true }).click();
  await expect(page).toHaveURL(/\/collections\?sort=price-asc/);
  await expect(page.getByRole("link", { name: "View Tilt Phone Stand", exact: true })).toHaveAttribute("href", /variant=tilt-stone/);
  await page.getByRole("button", { name: "Tilt Phone Stand: Charcoal", exact: true }).click();
  await expect(page.locator(".product-card").first().locator(".price")).toContainText("₹449.00");
  await page.getByRole("button", { name: "Next image of Tilt Phone Stand", exact: true }).click();
  await expect(page.locator(".product-card").first().locator(".gallery-position")).toHaveText("2 / 2");
  await page.goto("/collections?sort=unknown");
  await expect(page.getByLabel("Sort products")).toHaveValue("newest");
  await page.goto("/collections/workspace");
  await expect(page.getByText("No products in this collection just yet.")).toBeVisible();
  await page.goto("/collections/missing");
  await expect(page.getByRole("heading", { name: "A little off course." })).toBeVisible();
});
test("search cancels stale results, opens products and restores focus", async ({ page }) => {
  await page.goto("/");
  const opener = page.getByRole("button", { name: "Search", exact: true });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Search", exact: true });
  const input = dialog.getByRole("textbox", { name: "Search products", exact: true });
  await expect(input).toBeFocused();
  await input.fill("lamp");
  await expect(dialog.getByText("Flute Ambient Lamp", { exact: true })).toBeVisible();
  await input.fill("phone");
  await expect(dialog.getByText("Tilt Phone Stand", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Flute Ambient Lamp", { exact: true })).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await opener.click();
  await input.fill("headspace");
  await dialog.getByRole("link", { name: /View all results/ }).click();
  await expect(page).toHaveURL(/search\?q=headspace/);
  await expect(page.getByRole("heading", { name: "Loop Headphone Stand" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Search products" })).toHaveValue("headspace");
});
test("search failure is recoverable and is distinct from no matches", async ({ page }) => {
  await page.route("**/api/search?*", route => route.fulfill({ status: 500, body: "{}" }));
  await page.goto("/");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Search", exact: true });
  await expect(dialog.getByRole("alert")).toContainText("unavailable");
  await page.unroute("**/api/search?*");
  await dialog.getByRole("button", { name: "Retry search" }).click();
  await dialog.getByRole("textbox").fill("unfindable-object");
  await expect(dialog.getByText(/No products found/)).toBeVisible();
});
test("product constraints, cart persistence and complete fixture checkout", async ({ page }) => {
  await page.goto("/collections/gaming");
  await page.getByRole("link", { name: "Arc Console Stand", exact: true }).click();
  await expect(page).toHaveURL(/products\/arc-console-stand/);
  await page.getByRole("button", { name: "View studio setting" }).click();
  await expect(page.getByRole("button", { name: "View studio setting" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Stone", exact: true }).click();
  await expect(page.getByRole("button", { name: "Stone", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Ember", exact: true }).click();
  const personalization = page.getByRole("textbox", { name: "Personalization", exact: true });
  await personalization.fill("1234567890123");
  await expect(page.getByRole("button", { name: "Add to cart" })).toBeDisabled();
  await personalization.fill("GAMER01");
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await expect(page.locator(".product-selection-total")).toContainText("₹2,598.00");
  await page.getByRole("button", { name: "Add to cart" }).click();
  const dialog = page.getByRole("dialog", { name: "Your cart (2)", exact: true });
  await expect(dialog).toContainText("₹2,598.00");
  await expect(dialog).toContainText("GAMER01");
  await dialog.getByRole("link", { name: "View your cart" }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await page.reload();
  await expect(page.getByRole("main")).toContainText("GAMER01");
  await expect(page.getByRole("main")).toContainText("₹2,598.00");
  await page.getByRole("main").getByRole("link", { name: "Continue to checkout" }).click();
  await page.getByLabel("Recipient name", { exact: true }).fill("Demo Shopper");
  await page.getByLabel("Phone", { exact: true }).fill("9999999999");
  await page.getByLabel("Street address", { exact: true }).fill("123 Sample Street");
  await page.getByLabel("City", { exact: true }).fill("Chandigarh");
  await page.getByLabel("State", { exact: true }).fill("Punjab");
  await page.getByLabel("PIN code", { exact: true }).fill("140307");
  await page.getByRole("button", { name: "Simulate cancelled payment" }).click();
  await expect(page.getByRole("main").locator(".form-message")).toContainText("No payment was taken");
  await page.getByRole("button", { name: "Complete demo checkout" }).click();
  await expect(page).toHaveURL(/checkout\/confirmation/);
  await expect(page.getByRole("main")).toContainText("No real order was submitted");
  await expect(page.getByRole("main")).toContainText("GAMER01");
  await expect(page.getByRole("main")).toContainText("₹2,598.00");
  await page.getByRole("link", { name: "Sample order history", exact: true }).click();
  await expect(page.getByRole("link", { name: /DEMO-/ })).toBeVisible();
  const saved = await page.evaluate(() => sessionStorage.getItem("f2labs.demo-order"));
  expect(saved).not.toContain("Demo Shopper");
  expect(saved).not.toContain("Sample Street");
});
test("cart drawer contains focus and removal reaches an empty state", async ({ page }) => {
  await addPersonalized(page);
  const dialog = page.getByRole("dialog", { name: "Your cart (1)", exact: true });
  await expect(dialog.getByRole("heading", { name: "Your cart (1)", exact: true })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.getByRole("link", { name: "View your cart", exact: true })).toBeFocused();
  for (let i = 0; i < 14; i++) { await page.keyboard.press("Tab"); expect(await dialog.evaluate(d => d.contains(document.activeElement))).toBe(true); }
  await dialog.getByRole("button", { name: "Remove Arc Console Stand" }).click();
  await expect(page.getByRole("dialog")).toContainText("Your cart is empty.");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Add to cart", exact: true })).toBeFocused();
});
test("an invalid saved cart keeps its explanation when all lines are removed", async ({ page }) => {
  await page.goto("/cart");
  await page.evaluate(() => localStorage.setItem("f2labs.cart.v1", JSON.stringify([{ slug: "removed-product", variantId: "missing", text: "", quantity: 1 }])));
  await page.reload();
  await expect(page.getByRole("main").getByRole("status")).toContainText("unavailable or invalid");
  await expect(page.getByRole("heading", { name: "Your cart is empty." })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Continue to checkout" })).toHaveCount(0);
});
test("a linked sold-out color stays explicit and another color survives reload", async ({ page }) => {
  await page.goto("/products/loop-headphone-stand?variant=loop-stone");
  await expect(page.locator(".product-availability")).toContainText("Sold out");
  await expect(page.getByRole("button", { name: "Sold out", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Charcoal", exact: true }).click();
  await expect(page.locator(".product-availability")).toContainText("Available");
  await expect(page.getByRole("button", { name: "Add to cart", exact: true })).toBeEnabled();
  await page.reload();
  await expect(page.getByRole("button", { name: "Charcoal", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.locator(".product-related .product-card h3 a").first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Arc Console Stand");
  await expect(page.getByRole("main").locator(".product-selection-total")).toContainText("₹999.00");
});
test("contact, bulk choices and consent produce honest demonstration feedback", async ({ page }) => {
  await page.goto("/contact?topic=custom-print");
  await expect(page.getByLabel("Subject", { exact: true })).toHaveValue("A custom print idea");
  await page.getByLabel("Your name", { exact: true }).fill("Sample Maker");
  await page.getByLabel("Email", { exact: true }).fill("maker@example.com");
  await page.getByLabel("Message", { exact: true }).fill("A sample custom-print inquiry.");
  await page.getByRole("button", { name: "Request an estimate", exact: true }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("not sent or stored");
  await page.goto("/bulk-order");
  await page.getByRole("button", { name: /03 · Reselling/ }).click();
  await expect(page.getByRole("button", { name: "Reselling", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Your name", { exact: true })).toBeFocused();
  const newsletter = page.locator("#newsletter");
  await expect(newsletter.getByRole("checkbox")).not.toBeChecked();
  await newsletter.getByLabel("Email address", { exact: true }).fill("sample@example.com");
  await newsletter.getByRole("checkbox").check();
  await newsletter.getByRole("button", { name: "Subscribe to newsletter" }).click();
  await expect(newsletter.getByRole("status")).toContainText("No subscription was created");
});
test("failed submissions preserve the brief for retry", async ({ page }) => {
  await page.route("**/api/demo", route => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Temporarily unavailable. Please retry." }) }));
  await page.goto("/contact");
  await page.getByLabel("Your name", { exact: true }).fill("Sample Maker");
  await page.getByLabel("Email", { exact: true }).fill("maker@example.com");
  await page.getByLabel("Subject", { exact: true }).fill("A question");
  await page.getByLabel("Message", { exact: true }).fill("Please preserve this brief.");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Please retry");
  await expect(page.getByLabel("Message", { exact: true })).toHaveValue("Please preserve this brief.");
});
test("phone menu is keyboard usable, closes on navigation and honors reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Toggle navigation" });
  await toggle.focus(); await page.keyboard.press("Enter");
  await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
  await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "About", exact: true }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.goto("/");
  expect(await page.locator(".ticker-track").evaluate(el => getComputedStyle(el).animationName)).toBe("none");
});
test("content routes and footer destinations are complete", async ({ page }) => {
  for (const route of ["/about", "/blog", "/blog/a-place-for-the-small-things", "/faq", "/policies/shipping", "/policies/privacy", "/policies/terms", "/policies/security", "/account/login", "/account", "/account/addresses", "/account/orders"]) {
    const response = await page.goto(route); expect(response?.status(), route).toBe(200);
    await expect(page.locator("main h1"), route).toHaveCount(1);
    await expect(page.locator("footer.site-footer"), route).toHaveCount(1);
    await expect(page).toHaveTitle(/F2 Labs/);
    expect(await page.locator("body").innerText()).not.toMatch(/Layerline|Morpiq/);
  }
});
test("responsive routes have no horizontal overflow", async ({ page }) => {
  test.setTimeout(120_000);
  const runtimeErrors: string[] = [];
  page.on("pageerror", error => runtimeErrors.push(error.message));
  for (const width of [320, 390, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const route of ["/", "/collections", "/products/arc-console-stand", "/about", "/bulk-order", "/contact", "/blog", "/account/login", "/cart", "/checkout"]) {
      await page.goto(route);
      await expect(page.getByRole("main")).toBeVisible();
      await expect(page.getByRole("main")).not.toContainText(/Loading|Restoring/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), `${route} at ${width}px`).toBe(false);
      if (width === 1280 || width === 390) {
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await page.locator("main img").evaluateAll(async nodes => { await Promise.all(nodes.map(node => { const img = node as HTMLImageElement; img.loading = "eager"; return img.complete ? Promise.resolve() : new Promise(resolve => { img.addEventListener("load", resolve, { once: true }); img.addEventListener("error", resolve, { once: true }); }); })); });
        await page.screenshot({ path: `tmp/visual/${width}-${route.replaceAll("/", "_") || "home"}.png`, caret: "initial" });
      }
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 }); await page.goto("/");
  for (const section of await page.locator("main > section").all()) { await section.scrollIntoViewIfNeeded(); await section.locator("img").evaluateAll(async nodes => { await Promise.all(nodes.map(node => { const img = node as HTMLImageElement; img.loading = "eager"; return img.complete ? Promise.resolve() : new Promise(resolve => { img.addEventListener("load", resolve, { once: true }); img.addEventListener("error", resolve, { once: true }); }); })); }); }
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: "test-results/f2-labs-desktop.png", fullPage: true, caret: "initial" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/f2-labs-phone.png", fullPage: true, caret: "initial" });
  expect(runtimeErrors).toEqual([]);
});

test("storage denial keeps an in-memory cart and media failure preserves content", async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.getItem = () => { throw new Error("Storage unavailable"); }; Storage.prototype.setItem = () => { throw new Error("Storage unavailable"); }; });
  await addPersonalized(page);
  await expect(page.getByRole("dialog")).toContainText("Browser storage is unavailable");
  await page.keyboard.press("Escape");
  await page.route("**/_next/image?*", route => route.abort());
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Explore the collection", exact: true })).toBeVisible();
});

test("account preview does not send codes and only uses internal return destinations", async ({ page }) => {
  await page.goto("/account/login?returnTo=https://example.com");
  await page.getByRole("main").getByLabel("Email address", { exact: true }).fill("sample@example.com");
  await page.getByRole("button", { name: "Preview email sign-in" }).click();
  await expect(page.getByRole("main")).toContainText("No code was sent");
  await expect(page.getByRole("link", { name: "Continue to sample account" })).toHaveAttribute("href", "/account");
  await page.goto("/products/flute-ambient-lamp");
  await expect(page.getByRole("button", { name: "Sold out", exact: true })).toBeDisabled();
});

test("preview newsletter cannot submit before JavaScript is available", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const page = await context.newPage();
    const submissions: string[] = [];
    page.on("request", request => { if (request.method() === "POST") submissions.push(request.url()); });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Subscribe to newsletter" })).toBeDisabled();
    await page.locator("#newsletter-email").fill("sample@example.test");
    await page.locator("#newsletter").getByRole("checkbox").check();
    await page.locator("#newsletter-email").press("Enter");
    expect(submissions).toEqual([]);
    expect(new URL(page.url()).search).toBe("");
  } finally { await context.close(); }
});
