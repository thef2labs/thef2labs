import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
import { testActor, browserCookies, cleanupActor, testAdmin } from './admin-test-helpers.mjs';

const origin = 'http://127.0.0.1:3100';
const widths = [320, 390, 600, 767, 768, 800, 820, 850, 851, 1024, 1440];
const directory = 'tmp/responsive-review/connected';
const results = [], errors = [], actors = [];
let browser;
async function inspect(page, state) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    const issues = await page.evaluate(() => {
      const intentional = el => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          if (['auto', 'scroll'].includes(getComputedStyle(p).overflowX)) return true;
        }
        return false;
      };
      const elements = [...document.querySelectorAll('main h1,main h2,main h3,main input,main select,main textarea,main button,main label')].filter(el => {
        const rect = el.getBoundingClientRect();
        return rect.width && rect.height && getComputedStyle(el).visibility !== 'hidden' && !el.closest('dialog:not([open]),.honeypot');
      });
      return {
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        offscreen: elements.filter(el => { const r = el.getBoundingClientRect(); return (r.left < -1 || r.right > innerWidth + 1) && !intentional(el); }).map(el => el.tagName + ':' + (el.name || el.getAttribute('aria-label') || el.className)).slice(0, 8),
        narrow: elements.filter(el => el.matches('input:not([type=checkbox]):not([type=radio]):not([type=color]):not([type=hidden]):not([type=number]):not([type=date])') && el.getBoundingClientRect().width < 145).map(el => el.name || el.getAttribute('aria-label')),
      };
    });
    results.push({ state, width, ...issues });
    if (issues.overflow || issues.offscreen.length || issues.narrow.length) throw Error(`Responsive bounds failed: ${state} at ${width}px (${JSON.stringify(issues)})`);
    // Only capture synthetic customer data and an unsaved product form.
    if (([390, 820, 1440].includes(width) && !state.startsWith('admin-')) || (state === 'admin-new-product' && width === 820)) {
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.screenshot({ path: `${directory}/${state}-${width}.png`, fullPage: false });
    }
  }
  console.log(`Checked ${state} at ${widths.length} widths.`);
}
try {
  await mkdir(directory, { recursive: true });
  const customer = await testActor(); actors.push(customer);
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  await context.addCookies(browserCookies(customer, origin));
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message.slice(0, 100)));
  const address = { label: 'Responsive test', recipient_name: 'Synthetic layout reviewer', phone: '9000000000', address_line_1: '42 Synthetic Verification Street', address_line_2: '', city: 'Bengaluru', region: 'Karnataka', postal_code: '560001' };
  const saved = await context.request.post(origin + '/api/account/addresses', { headers: { Origin: origin }, data: address });
  expect(saved.ok()).toBe(true);
  for (const [route, state] of [['/account', 'profile'], ['/account/addresses', 'address-cards'], ['/account/security', 'password'], ['/account/orders', 'order-history']]) {
    await page.goto(origin + route); await expect(page.getByRole('heading', { name: 'Your account', exact: true })).toBeVisible();
    await inspect(page, state);
    if (state === 'address-cards') {
      await page.getByRole('button', { name: 'Edit address', exact: true }).click();
      await inspect(page, 'address-form');
    }
  }
  const search = await context.request.get(origin + '/api/search?q=stand');
  const { products } = await search.json();
  const product = products.find(item => item.variants.some(variant => variant.stock > 1));
  if (!product) throw Error('No in-stock development product for layout verification.');
  await page.goto(origin + '/products/' + product.slug);
  await page.getByRole('button', { name: product.variants.find(v => v.stock > 1).name, exact: true }).click();
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.setViewportSize({ width: 740, height: 360 });
  await page.getByRole('dialog').getByRole('link', { name: 'View your cart', exact: true }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('dialog').getByRole('button', { name: /Close your cart/ })).toBeInViewport();
  await page.goto(origin + '/cart'); await inspect(page, 'filled-cart');
  await page.goto(origin + '/checkout');
  await expect(page.getByRole('button', { name: 'Review the total', exact: true })).toBeEnabled();
  await inspect(page, 'checkout-address');
  await page.getByRole('button', { name: 'Review the total', exact: true }).click();
  await expect(page.locator('.checkout-item-list')).toBeVisible({ timeout: 20000 });
  await inspect(page, 'checkout-review'); // No Pay click or order/reservation creation.
  await page.goto(origin + '/contact?topic=custom-print');
  await page.getByLabel('Model file (optional)').setInputFiles({ name: 'a-long-model-name-for-checking-responsive-file-details-and-units.obj', mimeType: 'text/plain', buffer: Buffer.from('v 0 0 0\nv 10 0 0\nv 0 10 1\nf 1 2 3\n') });
  await expect(page.getByLabel('Model units')).toBeVisible({ timeout: 20000 });
  await page.getByLabel('Model units').selectOption('cm');
  await inspect(page, 'custom-model'); // Local preview only, no enquiry or upload.

  const owner = await testActor('owner'); actors.push(owner);
  const staffContext = await browser.newContext({ reducedMotion: 'reduce' });
  await staffContext.addCookies(browserCookies(owner, origin));
  const staff = await staffContext.newPage(); staff.on('pageerror', error => errors.push(error.message.slice(0, 100)));
  for (const [route, state] of [['/admin', 'admin-overview'], ['/admin/products/new', 'admin-new-product']]) {
    await staff.goto(origin + route); await expect(staff.locator('.admin-connected')).toBeVisible({ timeout: 30000 });
    await inspect(staff, state);
    await staff.setViewportSize({ width: 820, height: 360 });
    await staff.getByRole('button', { name: /Workspace menu/ }).click();
    await staff.getByRole('navigation', { name: 'Admin navigation' }).getByRole('link').last().scrollIntoViewIfNeeded();
    await expect(staff.getByRole('navigation', { name: 'Admin navigation' }).getByRole('link').last()).toBeInViewport();
    await staff.getByRole('button', { name: /Workspace menu/ }).click();
  }
  // Re-enter only our disposable owner's password to exercise real AAL1 MFA layouts.
  const user = await owner.client.auth.getUser(), password = randomUUID() + '!Aa9';
  if ((await testAdmin.auth.admin.updateUserById(owner.id, { password })).error) throw Error('Synthetic password update failed.');
  if ((await owner.client.auth.signInWithPassword({ email: user.data.user.email, password })).error) throw Error('Synthetic password sign-in failed.');
  const mfaContext = await browser.newContext({ reducedMotion: 'reduce' });
  await mfaContext.addCookies(browserCookies(owner, origin));
  const mfa = await mfaContext.newPage();
  mfa.on('pageerror', error => errors.push(error.message.slice(0, 100)));
  for (const [route, state] of [['/admin', 'mfa-standalone'], ['/account/security', 'mfa-embedded']]) {
    await mfa.goto(origin + route); await expect(mfa.getByLabel('Authenticator code', { exact: true })).toBeVisible({ timeout: 20000 });
    await inspect(mfa, state);
  }
  expect(errors).toEqual([]);
  console.log(`Passed ${results.length} connected layout checks; no email, enquiry, product, payment or order was created.`);
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally {
  if (browser) await browser.close();
  for (const actor of actors.reverse()) { if (!await cleanupActor(actor)) process.exitCode = 1; }
  await writeFile(directory + '/results.json', JSON.stringify({ results, errors }, null, 2));
  console.log('Removed this run’s disposable customer/staff identities and address.');
}
