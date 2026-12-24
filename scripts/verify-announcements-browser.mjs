import { chromium, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { testActor, browserCookies, cleanupActor, testAdmin } from "./admin-test-helpers.mjs";
import { query, sqlLiteral } from "./supabase-management.mjs";

const origin = process.env.REVIEW_ORIGIN ?? "http://127.0.0.1:3102";
if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) throw new Error("Use an isolated local review server.");
const directory = "tmp/announcements-review";
await mkdir(directory, { recursive: true });
const campaign = { id: randomUUID(), row_version: 1, message: "Festive finds for your everyday. Explore the latest collection.", link_label: "Explore the collection", link_path: "/collections", placement: "bar", ends_at: null, image_alt: "", image_url: null };
const actors = [], images = [], checks = [], errors = [];
let browser, checkoutCalls = 0;
try {
  const owner = await testActor("owner"); actors.push(owner);
  const customer = await testActor(); actors.push(customer);
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 980 } });
  await context.addCookies(browserCookies(owner, origin));
  const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message));
  const response = await context.request.get(`${origin}/api/admin/announcements`);
  expect(response.status()).toBe(200); expect(response.headers()["cache-control"]).toContain("no-store");
  const saved = (await response.json()).announcement;
  expect(saved.enabled).toBe(false);
  let posted;
  await context.route("**/api/admin/announcements", route => {
    if (route.request().method() !== "POST") return route.continue();
    posted = route.request().postDataJSON();
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data: { id: saved.id, row_version: saved.row_version + 1 } }) });
  });
  await page.goto(`${origin}/admin/announcements`);
  await expect(page.getByRole("heading", { name: "Offers & announcements", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Offers & announcements", exact: true })).toBeVisible();
  await page.getByLabel("Message", { exact: true }).fill(campaign.message);
  await page.getByLabel("Link text (optional)").fill(campaign.link_label);
  await page.getByLabel("Link destination").fill(campaign.link_path);
  await page.getByLabel("Starts (optional)").fill("2026-12-25T00:30");
  await page.getByLabel("Ends (optional)").fill("2026-12-31T23:30");
  await page.getByLabel("Enable announcement").check();

  // Real private upload/preview; the campaign save above remains intercepted.
  const png = await sharp({ create: { width: 100, height: 100, channels: 3, background: "#e8ecdf" } }).png().toBuffer();
  await page.getByLabel("Image (optional)", { exact: true }).setInputFiles({ name: "synthetic-announcement.png", mimeType: "image/png", buffer: png });
  const uploadResponse = page.waitForResponse(r => r.url().endsWith("/api/admin/announcements/image") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Upload image", exact: true }).click();
  const uploaded = await uploadResponse; expect(uploaded.status()).toBe(200);
  const { id: imageId } = await uploaded.json(); images.push({ id: imageId, actor: owner.id });
  await page.getByLabel("Image description", { exact: true }).fill("Synthetic festive artwork");
  await expect(page.getByAltText("Synthetic festive artwork")).toBeVisible();
  const privateImage = await context.request.get(`${origin}/api/admin/announcements/image/${imageId}`);
  expect(privateImage.status()).toBe(200); expect(privateImage.headers()["content-type"]).toBe("image/webp");
  const anonymous = await browser.newContext();
  expect((await anonymous.request.get(`${origin}/media/announcements/${imageId}.webp`)).status()).toBe(404);
  expect((await anonymous.request.get(`${origin}/api/admin/announcements`)).status()).toBe(401);
  expect((await anonymous.request.get(`${origin}/api/admin/announcements/image/${imageId}`)).status()).toBe(401);
  const customerContext = await browser.newContext(); await customerContext.addCookies(browserCookies(customer, origin));
  expect((await customerContext.request.get(`${origin}/api/admin/announcements`)).status()).toBe(403);
  expect((await customerContext.request.post(`${origin}/api/admin/announcements`, { headers: { Origin: origin }, data: {} })).status()).toBe(403);
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 980 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `${directory}/admin-${width}.png`, fullPage: true });
    checks.push({ area: "admin", width, noOverflow: true });
  }
  await page.getByRole("button", { name: "Save announcement", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved. The schedule" })).toBeVisible();
  expect(posted.settings.starts_at).toBe("2026-12-24T19:00:00.000Z");
  expect(posted.settings.image_id).toBe(imageId);
  const current = await query("select enabled,row_version from public.storefront_announcement_settings");
  expect(current[0].enabled).toBe(false); expect(current[0].row_version).toBe(saved.row_version);

  for (const width of [360, 768, 1440]) {
    const visitor = await browser.newContext({ viewport: { width, height: 960 } });
    await visitor.route("**/api/checkout/**", route => { checkoutCalls++; return route.abort(); });
    await visitor.route("**/api/announcements", route => route.fulfill({ contentType: "application/json", body: JSON.stringify({ announcement: campaign }) }));
    const screen = await visitor.newPage(); screen.on("pageerror", error => errors.push(error.message));
    await screen.goto(`${origin}/`);
    const bar = screen.getByRole("complementary", { name: "Store announcement" });
    await expect(bar).toBeVisible(); await expect(bar.getByRole("link", { name: campaign.link_label })).toHaveAttribute("href", "/collections");
    expect(await screen.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await screen.screenshot({ path: `${directory}/bar-${width}.png` });
    await bar.getByRole("button", { name: "Dismiss announcement" }).click(); await expect(bar).toHaveCount(0);
    await screen.reload(); await expect(bar).toHaveCount(0);
    await screen.goto(`${origin}/account/login`); await expect(bar).toHaveCount(0);
    await screen.goto(`${origin}/cart`); await expect(bar).toHaveCount(0);
    checks.push({ area: "bar", width, dismissRetained: true, noOverflow: true, noAccountOrCartAnnouncement: true });
    await visitor.close();
  }
  for (const width of [375, 1440]) {
    const visitor = await browser.newContext({ viewport: { width, height: 900 } });
    const popup = { ...campaign, row_version: 2, placement: "popup" };
    await visitor.route("**/api/announcements", route => route.fulfill({ contentType: "application/json", body: JSON.stringify({ announcement: popup }) }));
    const screen = await visitor.newPage(); screen.on("pageerror", error => errors.push(error.message));
    await screen.goto(`${origin}/`);
    const dialog = screen.getByRole("dialog", { name: "From F2 Labs" });
    await expect(dialog).toBeVisible({ timeout: 14000 });
    expect(await screen.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await screen.screenshot({ path: `${directory}/popup-${width}.png` });
    await screen.keyboard.press("Escape"); await expect(dialog).not.toBeVisible();
    await screen.reload(); await screen.waitForTimeout(6200); await expect(dialog).not.toBeVisible();
    checks.push({ area: "popup", width, escapeCloses: true, oncePerCampaign: true, noOverflow: true });
    await visitor.close();
  }
  expect(errors).toEqual([]); expect(checkoutCalls).toBe(0);
  await writeFile(`${directory}/results.json`, JSON.stringify({ checks, errors, checkoutCalls, upload: "private image previewed; draft public URL denied", campaignWrites: 0 }, null, 2));
  console.log(JSON.stringify({ journeys: checks.length, browserErrors: errors.length, checkoutCalls, campaignWrites: 0 }));
} finally {
  await browser?.close();
  for (const image of images) {
    const removed = await testAdmin.storage.from("announcement-media").remove([`${image.id}.webp`]);
    if (removed.error) throw new Error("Synthetic announcement image cleanup failed.");
    await query(`delete from public.announcement_images where id=${sqlLiteral(image.id)} and created_by=${sqlLiteral(image.actor)}`, { readOnly: false });
  }
  for (const actor of actors) if (!await cleanupActor(actor)) throw new Error("Synthetic account cleanup failed.");
}
