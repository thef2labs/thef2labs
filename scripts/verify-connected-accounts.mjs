import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { chromium, expect as baseExpect } from "@playwright/test";
import { managementConfig } from "./supabase-management.mjs";

managementConfig(); // Development target guard; never run against production.
const origin = process.env.CONNECTED_TEST_ORIGIN ?? "http://127.0.0.1:3100";
if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) throw new Error("Account checks require an explicit loopback origin.");
const expect = baseExpect.configure({ timeout: 20000 });
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const created = [];
let browser;
async function actor() {
  const email = `account-check-${randomUUID()}@f2labs.invalid`;
  const password = randomUUID() + "!Aa9";
  // The admin create-user API creates synthetic confirmed users without sending
  // email. This tests session/ownership paths, not OTP delivery or staff access.
  const result = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (result.error || !result.data.user) throw new Error("Could not create the synthetic account test user.");
  created.push(result.data.user.id);
  const jar = new Map();
  const client = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll(values) { values.forEach(({ name, value }) => jar.set(name, value)); } },
  });
  const signed = await client.auth.signInWithPassword({ email, password });
  if (signed.error || !signed.data.session) throw new Error("Synthetic session creation failed.");
  return { id: result.data.user.id, cookie: [...jar].map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join("; "), browserCookies: [...jar].map(([name, value]) => ({ name, value, url: origin })) };
}
async function request(actor, path, method = "GET", data, expected = 200) {
  const response = await fetch(origin + path, { method, headers: { Cookie: actor.cookie, Origin: origin, "Content-Type": "application/json" }, ...(data ? { body: JSON.stringify(data) } : {}), signal: AbortSignal.timeout(20000) });
  if (response.status !== expected) throw new Error(`Account HTTP check failed: ${method} ${path} returned ${response.status}; expected ${expected}.`);
  if (!response.headers.get("cache-control")?.includes("no-store")) throw new Error("Private response allowed caching.");
  return response.json();
}
try {
  const a = await actor(), b = await actor();
  const address = { label: "Synthetic verification", recipient_name: "Synthetic test user", phone: "9000000000", address_line_1: "Synthetic street", address_line_2: "", city: "Test", region: "Test", postal_code: "560001" };
  await request(a, "/api/account/addresses", "POST", address);
  const own = await request(a, "/api/account/addresses");
  if (own.addresses.length !== 1) throw new Error("The saved address was not returned to its owner.");
  const other = await request(b, "/api/account/addresses");
  if (other.addresses.length !== 0) throw new Error("Customer B obtained customer A's address.");
  await request(b, "/api/account/addresses", "PATCH", { ...address, id: own.addresses[0].id }, 404);
  await request(b, "/api/account/addresses", "DELETE", { id: own.addresses[0].id }, 404);
  await request(a, "/api/account/profile", "PATCH", { user_id: b.id, full_name: "Synthetic profile A", phone: "" });
  await request(a, "/api/admin/operations", "POST", { kind: "product", id: randomUUID() }, 403);
  const preserved = await request(a, "/api/account/addresses");
  if (preserved.addresses.length !== 1) throw new Error("A cross-customer mutation changed the saved address.");
  if (process.argv.includes("--browser")) {
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addCookies(a.browserCookies);
    const page = await context.newPage();
    const errors = []; page.on("pageerror", error => errors.push(error.message));
    const blocking = [];
    page.on("console", message => { if (/Next\.js encountered the unstable value|blocking-prerender-current-time|Blocking Route/.test(message.text())) blocking.push("Prerender timing error"); });
    // Observe the framework's real RSC request. Hand-crafted prefetch URLs are
    // rejected by optimized Next builds when their router cache key is invalid.
    const securityResponse = page.waitForResponse(response => new URL(response.url()).pathname === "/account/security" && response.request().headers().rsc === "1", { timeout: 30000 });
    await page.goto(origin + "/account");
    await expect(page.getByRole("textbox", { name: "Full name", exact: true })).toHaveValue("Synthetic profile A");
    await page.getByRole("link", { name: "Password & security", exact: true }).hover();
    await page.getByRole("link", { name: "Password & security", exact: true }).click();
    const prefetch = await securityResponse;
    if (!prefetch.ok() || /Next\.js encountered the unstable value|blocking-prerender-current-time/.test(await prefetch.text())) throw new Error("Security route RSC navigation/prefetch produced a prerender error.");
    await expect(page.getByRole("form", { name: "Set or change password", exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("form", { name: "Set or change password", exact: true })).toBeVisible();
    const overlay = await page.evaluate(() => [...document.querySelectorAll("nextjs-portal")].map(node => node.shadowRoot?.textContent ?? "").join("\n"));
    if (blocking.length || /Next\.js encountered the unstable value|Blocking Route/.test(overlay)) throw new Error("Security navigation displayed a prerender timing overlay.");
    await page.getByRole("link", { name: "Overview", exact: true }).click();
    await page.getByRole("link", { name: "Saved addresses", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Synthetic verification", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Edit address", exact: true }).click();
    await page.getByLabel("Address label", { exact: true }).fill("Browser updated address");
    await page.getByRole("button", { name: "Save address", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Browser updated address", exact: true })).toBeVisible();
    const search = await context.request.get(origin + "/api/search?q=stand");
    const { products } = await search.json();
    const product = products.find(item => item.variants.some(variant => variant.stock > 0));
    if (!product) throw new Error("No available development product for the account cart check.");
    await page.goto(origin + `/products/${product.slug}`);
    await page.getByRole("button", { name: product.variants.find(variant => variant.stock > 0).name, exact: true }).click();
    await page.getByRole("button", { name: "Add to cart", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.goto(origin + "/account");
    // Reproduce a privacy/storage restriction only after the real session and
    // cart are established. Do not mock the sign-out response or authorization.
    await page.evaluate(() => { Object.defineProperty(Storage.prototype, "removeItem", { configurable: true, value() { throw new DOMException("Storage blocked", "SecurityError"); } }); });
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL(origin + "/account/login", { timeout: 20000 });
    const denied = await context.request.get(origin + "/api/account/addresses");
    if (denied.status() !== 401) throw new Error("Signed-out browser retained private account access.");
    await page.goBack();
    await page.waitForURL("**/account/login?returnTo=%2Faccount", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("main").getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Full name", exact: true })).toBeHidden();
    await page.goto(origin + "/cart");
    await expect(page.getByRole("main")).toContainText(product.name);
    if (errors.length) throw new Error("An uncaught browser error occurred in the private account journey.");
    console.log("Verified signed-in security prefetch/navigation/reload without timing errors, address editing, real sign-out despite blocked storage cleanup, denied private access/back navigation and retained cart. No email was sent.");
  }
  await request(a, "/api/auth/signout", "POST", {});
  console.log("Verified real server sessions, own address persistence, cross-customer read/update/delete denial, shopper-to-admin denial, private caching headers and sign-out. No email or payment was sent.");
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally {
  if (browser) await browser.close();
  for (const id of created) {
    const result = await admin.auth.admin.deleteUser(id);
    if (result.error) { console.error("Synthetic user cleanup failed; inspect development account-check users."); process.exitCode = 1; }
  }
  console.log("Removed only the synthetic users created by this run and their cascaded profiles/addresses.");
}
