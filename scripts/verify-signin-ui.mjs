import { chromium, expect as baseExpect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

// Run against an isolated loopback preview with AUTH_EMAIL_ENABLED=true.
// Every browser Auth request is intercepted; no codes are sent or verified.
const origin = process.env.CONNECTED_TEST_ORIGIN ?? "http://127.0.0.1:3100";
if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) throw new Error("Sign-in UI checks require a loopback preview.");
const expect = baseExpect.configure({ timeout: 15000 });
const browser = await chromium.launch({ channel: "chrome", headless: true });
let sends = 0, verifies = 0;
const errors = [];
await mkdir("tmp/signin-review", { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/auth/v1/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/otp")) { sends++; await route.fulfill({ status: 200, contentType: "application/json", body: "{}" }); }
    else if (path.endsWith("/verify")) { verifies++; await route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" }) }); }
    else await route.abort();
  });
  await page.goto(origin + "/account/login");
  await page.getByRole("button", { name: "Email code", exact: true }).click();
  await page.getByRole("main").getByLabel("Email address", { exact: true }).fill("visual-check@f2labs.invalid");
  await page.getByRole("button", { name: "Send sign-in code", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Enter your code|Check your/);
  const code = page.getByLabel("Six-digit code", { exact: true });
  await code.fill("12 3456");
  await expect(code).toHaveValue("123456");
  await expect(page.getByRole("button", { name: /Resend in/ })).toBeDisabled();
  await page.screenshot({ path: "tmp/signin-review/verify-1440.png" });
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.screenshot({ path: "tmp/signin-review/verify-390.png", fullPage: true });
  await page.getByRole("button", { name: "Verify and continue" }).click();
  await expect(page.getByRole("form", { name: "Email sign-in" }).getByRole("alert")).toContainText("invalid or expired");
  await page.getByRole("button", { name: "Change email" }).click();
  await expect(page.getByRole("main").getByLabel("Email address", { exact: true })).toBeEditable();
  await expect(code).toHaveCount(0);
  await page.getByRole("main").getByLabel("Email address", { exact: true }).fill("corrected-address@f2labs.invalid");
  await expect(page.getByRole("button", { name: "Send sign-in code", exact: true })).toBeDisabled();
  await page.reload();
  await page.getByRole("button", { name: "Email code", exact: true }).click();
  await page.getByRole("main").getByLabel("Email address", { exact: true }).fill("corrected-address@f2labs.invalid");
  await page.getByRole("button", { name: "Send sign-in code", exact: true }).click();
  await expect(code).toBeVisible();
  expect(sends).toBe(2); expect(verifies).toBe(1); expect(errors).toEqual([]);
  const noScript = await browser.newContext({ javaScriptEnabled: false });
  const staticPage = await noScript.newPage();
  await staticPage.goto(origin + "/account/login");
  // The connected layout can remain on its streamed fallback without JS. In
  // either case, it must expose no active email control before hydration.
  await expect(staticPage.locator(".signin-form input:not(:disabled), .signin-form button:not(:disabled)")).toHaveCount(0);
  await noScript.close();
  console.log("Verified email/code layouts, spaced-code paste, resend cooldown, invalid-code error, address correction and no active email controls without JavaScript. All Auth requests were intercepted; no email was sent.");
} finally { await browser.close(); }
