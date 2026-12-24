import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect as baseExpect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { testActor, testAdmin, cleanupActor } from './admin-test-helpers.mjs';

const origin = process.env.CONNECTED_TEST_ORIGIN ?? 'http://127.0.0.1:3100';
if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) throw Error('Auth entry checks require a development loopback preview.');
const expect = baseExpect.configure({ timeout: 20000 });
const password = randomUUID() + '!Aa9';
let actor, browser, phase = 'setup', proof = '', sends = 0, unexpectedSends = 0, passwordRequests = 0;
const errors = [];
function check(ok, message) { if (!ok) throw Error('CHECK: ' + message); }

try {
  actor = await testActor();
  const identity = await actor.client.auth.getUser();
  check(!identity.error && identity.data.user, 'Disposable identity lookup failed');
  const email = identity.data.user.email;
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.on('pageerror', () => errors.push('Browser runtime error'));
  // All email-capable requests are handled here. Verification uses the actual
  // provider, with a proof generated only for this run's disposable account.
  await context.route('**/auth/v1/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    if (request.method() === 'POST' && path.endsWith('/otp')) {
      if (request.postDataJSON().email !== email) { unexpectedSends++; await route.abort(); return; }
      const generated = await testAdmin.auth.admin.generateLink({ type: 'magiclink', email });
      if (generated.error || !generated.data?.properties?.email_otp) { errors.push('Own sign-in proof generation failed'); await route.abort(); return; }
      proof = generated.data.properties.email_otp; sends++;
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    } else if (request.method() === 'POST' && /\/(signup|recover|resend)$/.test(path)) {
      unexpectedSends++; await route.abort();
    } else if (request.method() === 'POST' && path.endsWith('/token')) {
      passwordRequests++;
      await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error_code: 'unexpected_failure', msg: 'Synthetic unavailable response' }) });
    } else await route.continue();
  });

  phase = 'password controls and service failure';
  console.log('Checking password visibility, unavailable-service feedback and signup validation…');
  await page.goto(origin + '/account/login');
  const main = page.locator('main:visible');
  await main.getByLabel('Email address', { exact: true }).fill(email);
  const passwordField = main.getByLabel('Password', { exact: true });
  await passwordField.fill(password);
  await main.getByRole('button', { name: 'Show password', exact: true }).click();
  await expect(passwordField).toHaveAttribute('type', 'text');
  await main.getByRole('button', { name: 'Hide password', exact: true }).click();
  await expect(passwordField).toHaveAttribute('type', 'password');
  await main.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(main.getByRole('alert')).toContainText('We could not complete that request');
  await expect(main.getByLabel('Email address', { exact: true })).toHaveValue(email);
  await expect(main.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
  check(passwordRequests === 1, 'Unexpected password request count');

  await main.getByRole('button', { name: 'Create an account', exact: true }).click();
  await expect(main.getByLabel('Password', { exact: true })).toHaveValue('');
  await main.getByLabel('Password', { exact: true }).fill('short');
  await main.getByLabel('Confirm new password', { exact: true }).fill('short');
  await main.getByRole('button', { name: 'Create account', exact: true }).click();
  check(await main.getByLabel('Password', { exact: true }).evaluate(input => !input.validity.valid), 'Short signup password passed native validation');
  await main.getByLabel('Password', { exact: true }).fill(password);
  await main.getByLabel('Confirm new password', { exact: true }).fill(password + 'different');
  await main.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(main.getByRole('alert')).toHaveText('The passwords do not match.');
  check(unexpectedSends === 0, 'Invalid signup reached an email-capable endpoint');

  phase = 'real email-code verification';
  console.log('Checking actual email-code verification, invalid-code retry and safe return paths…');
  await page.goto(origin + '/account/login?method=code&returnTo=%2Faccount%2Faddresses');
  await main.getByLabel('Email address', { exact: true }).fill(email.toUpperCase());
  await main.getByRole('button', { name: 'Send sign-in code', exact: true }).click();
  const code = main.getByLabel('Six-digit code', { exact: true });
  await expect(code).toBeVisible();
  await expect(main.getByRole('button', { name: /Resend in/ })).toBeDisabled();
  await code.fill('12 3456'); await expect(code).toHaveValue('123456');
  await code.fill(proof === '000000' ? '111111' : '000000');
  await main.getByRole('button', { name: 'Verify and continue', exact: true }).click();
  await expect(main.getByRole('alert')).toContainText('invalid or expired');
  await code.fill(proof);
  await main.getByRole('button', { name: 'Verify and continue', exact: true }).click();
  await expect(page).toHaveURL(origin + '/account/addresses');
  await expect(main.getByRole('heading', { name: 'Saved addresses', exact: true })).toBeVisible();
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  check(!!(await client.auth.verifyOtp({ email, token: proof, type: 'email' })).error, 'Used email code was accepted again');
  proof = '';
  await page.reload();
  await expect(main.getByRole('heading', { name: 'Saved addresses', exact: true })).toBeVisible();
  await page.goto(origin + '/account/login?returnTo=https%3A%2F%2Funtrusted.invalid%2F');
  await expect(page).toHaveURL(origin + '/collections');
  await page.goto(origin + '/account');
  await expect(main).toContainText(email);
  await page.getByRole('navigation', { name: 'Account navigation', exact: true }).getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(origin + '/account/login');
  check((await context.request.get(origin + '/api/account/addresses')).status() === 401, 'Email-code sign-out retained private access');
  check(sends === 1 && unexpectedSends === 0 && errors.length === 0, 'Unexpected send or runtime error');
  await mkdir('tmp/auth-entry-review', { recursive: true });
  await writeFile('tmp/auth-entry-review/result.json', JSON.stringify({ passed: true, passwordVisibility: true, serviceErrorRecovery: true, weakSignupBlocked: true, mismatchedSignupBlocked: true, passwordClearedOnMethodChange: true, emailNormalization: true, realOtpVerification: true, invalidOtpRetry: true, otpReplayDenied: true, internalReturnPath: true, externalReturnDenied: true, reloadPersistsSession: true, signoutDeniesPrivateAccess: true, emailsSent: 0, runtimeErrors: errors.length }, null, 2));
  console.log('Password controls, service failure recovery, signup validation, actual OTP verification/retry/replay rejection, safe return paths, reload persistence and sign-out passed. No email was sent.');
} catch (error) {
  console.error('Auth entry verification failed during ' + phase + ' (' + error.name + ').');
  if (error.message.startsWith('CHECK:')) console.error(error.message);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (actor && !await cleanupActor(actor)) { console.error('Disposable auth entry identity requires cleanup.'); process.exitCode = 1; }
}
