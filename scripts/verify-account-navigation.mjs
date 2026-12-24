import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { testActor, browserCookies, cleanupActor } from './admin-test-helpers.mjs';

const origin = process.env.CONNECTED_TEST_ORIGIN ?? 'http://127.0.0.1:3100';
if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) throw Error('Use an explicit local development origin.');
const directory = `tmp/account-navigation-${new URL(origin).port}`;
const actors = [], timings = [], errors = [];
let browser;
try {
  await mkdir(directory, { recursive: true });
  const customer = await testActor(); actors.push(customer);
  await writeFile(directory + '/actors.json', JSON.stringify(actors.map(actor => actor.id)));
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addCookies(browserCookies(customer, origin));
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message.slice(0, 100)));
  const prefetched = new Set();
  page.on('response', async response => {
    const url = new URL(response.url());
    if (!url.pathname.startsWith('/account') || !url.searchParams.has('_rsc') || !response.ok()) return;
    const text = await response.text().catch(() => '');
    if (/Your first piece is still ahead|"emailEnabled":|"addresses":\[/.test(text)) prefetched.add(url.pathname);
  });
  const seeded = await context.request.patch(origin + '/api/account/profile', { headers: { Origin: origin }, data: { full_name: 'Synthetic navigation reviewer', phone: '' } });
  expect(seeded.ok(), `Synthetic profile setup HTTP ${seeded.status()}`).toBe(true);
  await page.goto(origin + '/account');
  await expect(page.getByRole('textbox', { name: 'Full name', exact: true })).toHaveValue('Synthetic navigation reviewer', { timeout: 20000 });
  // Wait for real background RSC responses, not a guessed sleep or mocked data.
  await expect.poll(() => [...prefetched].sort(), { timeout: 45000 }).toEqual(['/account/addresses', '/account/orders', '/account/security']);
  await page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Account navigation"]');
    window.__accountNavigationNode = nav;
    window.__accountLoadingFlashes = 0;
    window.__accountObserver = new MutationObserver(() => {
      const main = document.querySelector('main');
      if (main && /Opening (saved addresses|security settings|order history|your profile)|Loading your account/.test(main.innerText)) window.__accountLoadingFlashes++;
    });
    window.__accountObserver.observe(document.querySelector('main'), { subtree: true, childList: true, characterData: true });
  });
  // Make any accidental click-time RSC roundtrip visibly expensive.
  // Prefetched sections should remain usable without waiting for this network.
  let delayed = 0;
  await page.route('**/account**', async route => {
    if (new URL(route.request().url()).searchParams.has('_rsc')) { delayed++; await new Promise(resolve => setTimeout(resolve, 1500)); }
    await route.continue().catch(() => {}); // The browser can close during a failed assertion.
  });
  for (const [link, heading] of [['Saved addresses', 'Saved addresses'], ['Order history', 'Order history'], ['Password & security', 'Password & security'], ['Overview', 'Your profile'], ['Saved addresses', 'Saved addresses'], ['Overview', 'Your profile']]) {
    const start = performance.now();
    await page.getByRole('navigation', { name: 'Account navigation' }).getByRole('link', { name: link, exact: true }).click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    const milliseconds = Math.round(performance.now() - start); timings.push({ link, milliseconds });
    expect(milliseconds, `${link} waited for a server response`).toBeLessThan(900);
    expect(await page.evaluate(() => document.querySelector('nav[aria-label="Account navigation"]') === window.__accountNavigationNode)).toBe(true);
  }
  expect(await page.evaluate(() => window.__accountLoadingFlashes)).toBe(0);
  await page.unrouteAll({ behavior: 'wait' });
  // Saving invalidates preloaded output and must survive leaving/reopening a tab.
  await page.getByRole('textbox', { name: 'Full name', exact: true }).fill('Updated navigation reviewer');
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Profile saved.' })).toBeVisible();
  await page.getByRole('link', { name: 'Saved addresses', exact: true }).click();
  await page.getByRole('button', { name: 'Add an address', exact: true }).click();
  for (const [label, value] of [['Recipient name', 'Synthetic layout reviewer'], ['Mobile number', '9000000000'], ['Street address', '42 Synthetic street'], ['City', 'Bengaluru'], ['PIN code', '560001'], ['State', 'Karnataka'], ['Address label', 'Navigation test']]) await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByRole('button', { name: 'Save address', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Navigation test', exact: true })).toBeVisible({ timeout: 20000 });
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Full name', exact: true })).toHaveValue('Updated navigation reviewer');
  await page.getByRole('link', { name: 'Saved addresses', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Navigation test', exact: true })).toBeVisible();
  await page.goBack(); await expect(page.getByRole('heading', { name: 'Your profile', exact: true })).toBeVisible();
  await page.goForward(); await expect(page.getByRole('heading', { name: 'Navigation test', exact: true })).toBeVisible();
  // A different authenticated session must never receive the first one's cache.
  const other = await testActor(); actors.push(other);
  await writeFile(directory + '/actors.json', JSON.stringify(actors.map(actor => actor.id)));
  const otherContext = await browser.newContext(); await otherContext.addCookies(browserCookies(other, origin));
  const otherPage = await otherContext.newPage(); await otherPage.goto(origin + '/account');
  await expect(otherPage.getByRole('textbox', { name: 'Full name', exact: true })).toHaveValue('');
  await otherPage.goto(origin + '/account/addresses');
  await expect(otherPage.getByRole('heading', { name: 'Saved addresses', exact: true })).toBeVisible();
  await expect(otherPage.getByRole('heading', { name: 'Navigation test', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(origin + '/account/login');
  await page.goBack(); await expect(page).toHaveURL(/\/account\/login\?returnTo=/);
  expect(errors).toEqual([]);
  console.log(JSON.stringify({ origin, timings, clickTimeRequestsDelayed: delayed, loadingFlashes: 0, shellRetained: true, mutationFreshness: true, sessionIsolation: true, signoutBackDenied: true }, null, 2));
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally {
  if (browser) await browser.close();
  for (const actor of actors.reverse()) if (!await cleanupActor(actor)) process.exitCode = 1;
  await writeFile(directory + '/actors.json', '[]');
  await writeFile(directory + '/results.json', JSON.stringify({ timings, errors }, null, 2));
  console.log('Removed only this run’s disposable accounts and address. No email or payment was sent.');
}
