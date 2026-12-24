import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { chromium, expect as baseExpect } from "@playwright/test";
import { managementConfig, query, sqlLiteral } from "./supabase-management.mjs";
import { ownTestTotp } from "./admin-test-helpers.mjs";

managementConfig();
const origin = process.env.CONNECTED_TEST_ORIGIN ?? "http://127.0.0.1:3100";
if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) throw new Error("MFA checks require a loopback development origin.");
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(20000) }) } });
const expect = baseExpect.configure({ timeout: 20000 });
let userId, browser, page, phase = "synthetic account creation";
try {
  const email = `mfa-render-check-${randomUUID()}@f2labs.invalid`, password = randomUUID() + "!Aa9";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error || !created.data.user) throw new Error();
  userId = created.data.user.id;
  await query(`insert into private.development_test_actors(user_id) values(${sqlLiteral(userId)}) on conflict do nothing`, { readOnly: false });
  // Staff setup is offered only to active members, never ordinary signups.
  await query(`insert into public.staff_memberships(user_id,role) values(${sqlLiteral(userId)},'owner')`, { readOnly: false });
  const jar = new Map();
  const client = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: values => values.forEach(({ name, value }) => jar.set(name, value)) } });
  phase = "synthetic session creation";
  if ((await client.auth.signInWithPassword({ email, password })).error) throw new Error();
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addCookies([...jar].map(([name, value]) => ({ name, value, url: origin })));
  page = await context.newPage();
  let pageErrors = 0;
  page.on("pageerror", () => { pageErrors++; }); // Never log QR URLs or enrollment secrets.
  phase = "staff security page navigation";
  await page.goto(origin + "/admin");
  phase = "staff security gate";
  await expect(page.getByRole("heading", { name: "One more check.", exact: true })).toBeVisible();
  async function enroll() {
    phase = "authenticator enrollment button";
    await page.getByRole("button", { name: "Set up authenticator", exact: true }).click();
    const image = page.getByRole("img", { name: "Authenticator setup QR code", exact: true });
    phase = "authenticator QR visibility";
    await expect(image).toBeVisible({ timeout: 20000 });
    phase = "authenticator QR decoding";
    const decoded = await image.evaluate(async img => { await img.decode(); return img.naturalWidth > 0 && img.naturalHeight > 0; });
    if (!decoded) throw new Error("QR image did not decode.");
    phase = "authenticator code input";
    await expect(page.getByRole("textbox", { name: "Authenticator code", exact: true })).toBeVisible();
  }
  await enroll();
  phase = "unfinished factor inspection";
  const first = await client.auth.mfa.listFactors();
  const firstFactors = first.data?.all.filter(factor => factor.factor_type === "totp");
  if (first.error || firstFactors.length !== 1 || firstFactors[0].status !== "unverified") throw new Error();
  phase = "unfinished enrollment recovery";
  await page.reload();
  await enroll();
  phase = "unfinished factor replacement inspection";
  const second = await client.auth.mfa.listFactors();
  const secondFactors = second.data?.all.filter(factor => factor.factor_type === "totp");
  if (second.error || secondFactors.length !== 1 || secondFactors[0].status !== "unverified" || secondFactors[0].id === firstFactors[0].id) throw new Error();
  phase = "first-time authenticator verification";
  // Read only this run's own disposable enrollment. Never print or persist its
  // setup key, QR payload or codes, including in screenshots and diagnostics.
  phase = "disposable manual setup key";
  const setupKey = await page.locator("details code").textContent();
  if (!setupKey) throw new Error();
  const codeInput = page.getByRole("textbox", { name: "Authenticator code", exact: true });
  phase = "invalid first-time authenticator code";
  await codeInput.fill(ownTestTotp(setupKey) === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Verify staff session", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "That code could not be verified." })).toBeVisible();
  phase = "valid first-time authenticator code";
  await codeInput.fill(ownTestTotp(setupKey));
  await page.getByRole("button", { name: "Verify staff session", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
  phase = "verified factor inspection";
  const verified = await client.auth.mfa.listFactors();
  if (verified.error || verified.data?.all.filter(factor => factor.status === "verified" && factor.factor_type === "totp").length !== 1) throw new Error();
  phase = "new authenticator session reload";
  await page.reload();
  await expect(page.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
  if (pageErrors || await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) throw new Error();
  console.log("Verified real Supabase QR rendering, unfinished enrollment recovery, invalid-code feedback, first-time authenticator confirmation and dashboard access after reload on a phone viewport; no runtime errors or page overflow. No email was sent or real staff account changed.");
} catch (error) {
  console.error(`MFA browser check failed during ${phase}. Enrollment data was not printed.`);
  console.error(JSON.stringify({ errorType: error.name }));
  if (error.message === "Invalid synthetic enrollment") console.error("Disposable setup key was not accepted by the test decoder.");
  if (page) console.error(JSON.stringify({ rejectedCodeMessage: await page.getByText("That code could not be verified. Try the current code from your authenticator.", { exact: true }).count(), unavailableMessage: await page.getByText("Verification is unavailable. Please retry.", { exact: true }).count(), verifyButtons: await page.getByRole("button", { name: "Verify staff session", exact: true }).count() }));
  if (page) console.error(JSON.stringify({ path: new URL(page.url()).pathname, qrImages: await page.getByAltText("Authenticator setup QR code", { exact: true }).count(), setupButtons: await page.getByRole("button", { name: "Set up authenticator", exact: true }).count(), enrollmentFailed: await page.getByText("Authenticator setup failed. Please retry.", { exact: true }).count() }));
  if (page) console.error(JSON.stringify({ codeInputs: await page.getByRole("textbox", { name: "Authenticator code", exact: true }).count(), labels: await page.locator("input").evaluateAll(inputs => inputs.map(input => ({ type: input.type, label: input.labels?.[0]?.textContent?.slice(0, 60) }))) }));
  if (page && await page.getByAltText("Authenticator setup QR code", { exact: true }).count()) console.error(JSON.stringify(await page.getByAltText("Authenticator setup QR code", { exact: true }).evaluate(img => {
    const source = img.getAttribute("src") ?? "";
    const payload = decodeURIComponent(source.slice(source.indexOf(",") + 1));
    const parsed = new DOMParser().parseFromString(payload, "image/svg+xml");
    return { complete: img.complete, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight, srcLength: source.length, prefix: source.slice(0, source.indexOf(",")), validXml: !parsed.querySelector("parsererror"), rootElement: parsed.documentElement.localName };
  })));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (userId) {
    await query(`delete from public.staff_memberships where user_id=${sqlLiteral(userId)}`, { readOnly: false });
    const removed = await admin.auth.admin.deleteUser(userId);
    if (removed.error) { console.error("Synthetic MFA test-account cleanup failed."); process.exitCode = 1; }
    else console.log("Removed this run's synthetic account and its authenticator factors.");
  }
}
