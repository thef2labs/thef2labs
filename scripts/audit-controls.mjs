import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';

// Read-only control inventory; connected forms are never submitted here.
const origin = process.env.CONTROL_AUDIT_ORIGIN ?? 'http://127.0.0.1:3100';
if (!['http://127.0.0.1:3100', 'http://127.0.0.1:3101', 'http://127.0.0.1:3103'].includes(origin)) throw Error('Control audit requires a local preview.');
const directory = `tmp/control-audit/${new URL(origin).port}`;
const widths = [320, 390, 600, 768, 820, 1024, 1440, 1920];
const routes = ['/', '/collections', '/collections/gaming', '/collections/home', '/collections/lifestyle', '/search?q=lamp', '/contact', '/contact?topic=custom-print', '/bulk-order', '/about', '/blog', '/blog/a-place-for-the-small-things', '/faq', '/policies/shipping', '/policies/privacy', '/policies/terms', '/policies/security', '/account/login', '/cart', '/checkout'];
const results = [], errors = [], actors = [];
let actorCleanup;
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const response = await context.request.get(origin);
  const html = await response.text();
  const servedSearch = { compactMarkup: html.includes('search-input-row'), oldPlaceholder: html.includes('placeholder="What does your space need?"'), httpStatus: response.status() };
  let page = await context.newPage();
  page.on('pageerror', error => errors.push({ route: new URL(page.url()).pathname, message: error.message.slice(0, 180) }));
  async function inspect(state) {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => document.fonts.ready);
      const audit = await page.evaluate(() => {
        const visible = node => { const rect = node.getBoundingClientRect(); return rect.width && rect.height && getComputedStyle(node).visibility !== 'hidden' && !node.closest('.honeypot,dialog:not([open]),[inert]'); };
        const intentionalScroll = node => {
          for (let parent = node.parentElement; parent && parent !== document.body; parent = parent.parentElement) if (['auto', 'scroll'].includes(getComputedStyle(parent).overflowX)) return true;
          return false;
        };
        const controls = [...document.querySelectorAll('main input,main select,main textarea,main button,main summary,main a.button,main a.admin-button,.newsletter input,.newsletter button,dialog[open] input,dialog[open] button,dialog[open] a')].filter(visible);
        const issues = [];
        for (const node of controls) {
          const rect = node.getBoundingClientRect(), style = getComputedStyle(node);
          const label = node.getAttribute('aria-label') || node.labels?.[0]?.innerText || node.textContent || node.getAttribute('name') || node.tagName;
          const item = { tag: node.tagName, label: label.trim().replace(/\s+/g, ' ').slice(0, 65), className: String(node.className).slice(0, 70), width: Math.round(rect.width), height: Math.round(rect.height), font: style.fontSize };
          if ((rect.x < -1 || rect.right > innerWidth + 1) && !intentionalScroll(node)) issues.push({ issue: 'outside-page', ...item });
          if (node.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=hidden]),textarea,select')) {
            if (innerWidth <= 600 && parseFloat(style.fontSize) < 16) issues.push({ issue: 'small-field-font', ...item });
            if (!node.matches('[autocomplete=one-time-code]') && !/code/i.test(node.className) && parseFloat(style.fontSize) > 20 && innerWidth <= 600) issues.push({ issue: 'oversized-field-font', ...item });
            if (rect.height < 44) issues.push({ issue: 'short-field', ...item });
          }
          if (node.matches('button,a.button,summary') && rect.height < 43.5) issues.push({ issue: 'short-action', ...item });
          if (node.matches('button,a.button') && node.scrollWidth > node.clientWidth + 2) issues.push({ issue: 'clipped-action-text', ...item });
          if (!item.label) issues.push({ issue: 'unlabeled-control', ...item });
        }
        return { pageOverflow: document.documentElement.scrollWidth > innerWidth + 1, controlCount: controls.length, issues };
      });
      results.push({ state, width, ...audit });
    }
  }
  for (const route of routes) {
    const response = await page.goto(origin + route);
    await expect(page.locator('main:visible')).toBeVisible();
    await expect(page.locator('main h1:visible')).toHaveCount(1);
    if (response.status() >= 400) errors.push({ route, message: `HTTP ${response.status()}` });
    await inspect(route);
    if (['/search?q=lamp', '/contact', '/account/login', '/bulk-order'].includes(route)) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: `${directory}/${route.split('?')[0].split('/').at(-1)}-current.png` });
    }
    console.log(`Inspected ${route}`);
  }
  const search = await context.request.get(origin + '/api/search?q=');
  const { products } = await search.json();
  for (const product of products.slice(0, 2)) {
    await page.goto(origin + '/products/' + product.slug);
    await expect(page.getByRole('heading', { level: 1, name: product.name, exact: true })).toBeVisible();
    await inspect('/products/' + product.slug);
  }
  await page.goto(origin);
  for (const [name, openName] of [['search', 'Search'], ['cart', 'Cart, 0 items'], ['menu', 'Toggle navigation']]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: openName, exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await inspect('overlay-' + name);
    await page.keyboard.press('Escape');
  }
  await page.goto(origin + '/contact?topic=custom-print');
  await page.getByLabel('Model file (optional)').setInputFiles({ name: 'control-review.obj', mimeType: 'text/plain', buffer: Buffer.from('v 0 0 0\nv 10 0 0\nv 0 10 1\nf 1 2 3\n') });
  await expect(page.getByLabel('Model units')).toBeVisible({ timeout: 20000 });
  for (const unit of ['cm', 'in', 'mm']) { await page.getByLabel('Model units').selectOption(unit); await expect(page.getByLabel('Model units')).toHaveValue(unit); }
  if (await page.getByRole('button', { name: 'Reset view', exact: true }).count()) {
    for (const name of ['Rotate model left', 'Rotate model right', 'Zoom in on model', 'Zoom out of model', 'Reset view']) await page.getByRole('button', { name, exact: true }).click();
  } else await expect(page.getByRole('img', { name: 'Static model preview', exact: true })).toBeVisible();
  await inspect('custom-model-ready');
  await page.getByRole('button', { name: 'Remove file', exact: true }).click();
  await expect(page.getByLabel('Model units')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Request an estimate', exact: true })).toBeEnabled();
  if (process.argv.includes('--private')) {
    if (origin !== 'http://127.0.0.1:3100') throw Error('Private checks require the connected preview.');
    const { testActor, browserCookies, cleanupActor } = await import('./admin-test-helpers.mjs');
    actorCleanup = cleanupActor;
    const customer = await testActor(); actors.push(customer);
    const customerContext = await browser.newContext({ reducedMotion: 'reduce' });
    await customerContext.addCookies(browserCookies(customer, origin));
    page = await customerContext.newPage();
    page.on('pageerror', error => errors.push({ route: new URL(page.url()).pathname, message: error.message.slice(0, 180) }));
    for (const route of ['/account', '/account/addresses', '/account/orders', '/account/security']) {
      await page.goto(origin + route);
      await expect(page.getByRole('heading', { name: 'Your account', exact: true })).toBeVisible();
      await inspect(route);
      if (route === '/account/addresses') { await page.getByRole('button', { name: 'Add an address', exact: true }).click(); await inspect('account-address-form'); }
    }
    const owner = await testActor('owner'); actors.push(owner);
    const staffContext = await browser.newContext({ reducedMotion: 'reduce' });
    await staffContext.addCookies(browserCookies(owner, origin)); page = await staffContext.newPage();
    page.on('pageerror', error => errors.push({ route: new URL(page.url()).pathname, message: error.message.slice(0, 180) }));
    for (const route of ['/admin', '/admin/products', '/admin/products/new', '/admin/collections', '/admin/inventory', '/admin/orders', '/admin/inquiries', '/admin/staff', '/admin/audit']) {
      await page.goto(origin + route); await expect(page.locator('.admin-connected')).toBeVisible({ timeout: 30000 });
      await inspect(route);
    }
  }
  const issueStates = results.filter(result => result.issues.length || result.pageOverflow);
  await writeFile(directory + '/results.json', JSON.stringify({ servedSearch, results, errors }, null, 2));
  console.log(JSON.stringify({ servedSearch, states: results.length, controlsInspected: results.reduce((n, result) => n + result.controlCount, 0), issueStates, errors }, null, 2));
  if (issueStates.length || errors.length || !servedSearch.compactMarkup || servedSearch.oldPlaceholder) process.exitCode = 1;
} finally {
  await browser.close();
  for (const actor of actors.reverse()) if (!await actorCleanup(actor)) throw Error('Disposable control-audit identity requires cleanup.');
}
