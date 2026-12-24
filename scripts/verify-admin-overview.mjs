import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect as baseExpect } from '@playwright/test';
import { testActor, browserCookies, cleanupActor } from './admin-test-helpers.mjs';

const origin = process.env.CONNECTED_TEST_ORIGIN ?? 'http://127.0.0.1:3100';
if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) throw Error('Overview checks require a development loopback preview.');
const expect = baseExpect.configure({ timeout: 25000 });
const directory = 'tmp/admin-overview-review', actors = [], errors = [];
const widths = [320, 390, 600, 768, 820, 1024, 1440, 1920];
let browser, phase = 'setup';
function check(ok, message) { if (!ok) throw Error('CHECK: ' + message); }
try {
  const owner = await testActor('owner'); actors.push(owner);
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addCookies(browserCookies(owner, origin));
  const page = await context.newPage(); page.on('pageerror', () => errors.push('Owner runtime error'));
  const main = page.locator('main:visible');
  phase = 'overview heading';
  await page.goto(origin + '/admin');
  await expect(main.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  phase = 'overview actions';
  await expect(page.locator('.op-studio-card')).toHaveCount(0);
  await expect(main.getByText('A little clarity for the day ahead.', { exact: false })).toHaveCount(0);
  await expect(main.getByRole('heading', { name: 'Needs attention', exact: true })).toBeVisible();
  await expect(main.getByRole('textbox', { name: 'Find an order', exact: true })).toBeEnabled();
  const queues = main.locator('.admin-queues');
  for (const [name, href] of [['Orders to fulfill', '/admin/orders?fulfillment=needs_fulfillment'], ['New inquiries', '/admin/inquiries?status=new'], ['Low stock', '/admin/inventory?low=1'], ['Returns & cancellations', '/admin/orders?fulfillment=resolution'], ['Payment review', '/admin/orders?payment=attention'], ['Refund review', '/admin/orders?fulfillment=refund_review']]) {
    phase = 'queue link: ' + name;
    await expect(queues.getByRole('link', { name: new RegExp('^' + name) })).toHaveAttribute('href', href);
  }
  await mkdir(directory, { recursive: true });
  phase = 'responsive overview';
  for (const width of widths) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => document.fonts.ready);
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) {
      console.log(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('body *')].filter(node => { const r = node.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1) && !node.closest('.admin-table-scroll,dialog'); }).slice(0, 14).map(node => ({ tag: node.tagName, className: String(node.className).slice(0, 80), width: Math.round(node.getBoundingClientRect().width), right: Math.round(node.getBoundingClientRect().right) })))));
      await page.screenshot({ path: `${directory}/overflow-${width}.png`, fullPage: true });
      check(false, 'Overview page overflow at ' + width);
    }
    check((await main.getByRole('heading', { level: 1 }).evaluate(node => parseFloat(getComputedStyle(node).fontSize))) <= 28, 'Overview heading oversized');
    for (const input of await main.locator('input').all()) {
      check((await input.evaluate(node => parseFloat(getComputedStyle(node).fontSize))) >= 16, 'Small overview field text');
      check((await input.boundingBox()).height >= 44, 'Small overview input target');
    }
    if (width >= 1440) {
      check((await main.locator('.admin-metric').first().boundingBox()).height < 145, 'Metric cards remain oversized');
      check((await main.getByRole('heading', { name: 'Needs attention', exact: true }).boundingBox()).y < 600, 'Work queues pushed below fold');
    }
    if ([390, 1440].includes(width)) await page.screenshot({ path: `${directory}/overview-${width}.png`, fullPage: true });
  }
  phase = 'payment periods and drill-down';
  await page.setViewportSize({ width: 1440, height: 1000 });
  for (const [name, days] of [['Last 7 days', 7], ['Last 30 days', 30], ['Today', 1]]) {
    phase = 'date preset: ' + name;
    const link = main.getByRole('navigation', { name: 'Payment date presets' }).getByRole('link', { name, exact: true });
    const href = new URL(await link.getAttribute('href'), origin);
    const from = href.searchParams.get('from'), to = href.searchParams.get('to');
    check((Date.parse(to) - Date.parse(from)) / 86400000 === days - 1, 'Incorrect inclusive date preset');
    await main.getByLabel('From', { exact: true }).fill('2026-01-01');
    await link.click();
    await expect(main.getByLabel('From', { exact: true })).toHaveValue(from);
    await expect(main.getByLabel('To', { exact: true })).toHaveValue(to);
    await expect(main.getByRole('navigation', { name: 'Payment date presets' }).getByRole('link', { name, exact: true })).toHaveAttribute('aria-current', 'date');
    const metric = main.getByRole('link', { name: /^Captured payments/ });
    const target = new URL(await metric.getAttribute('href'), origin);
    check(target.searchParams.get('event') === 'captures' && target.searchParams.get('from') === from && target.searchParams.get('to') === to, 'Metric lost selected period');
  }
  phase = 'server refresh';
  const requests = page.waitForResponse(response => new URL(response.url()).pathname === '/admin' && response.request().headers().rsc === '1');
  await main.getByRole('button', { name: 'Refresh', exact: true }).click();
  check((await requests).ok(), 'Refresh did not fetch updated server data');
  await expect(main.getByRole('button', { name: 'Refresh', exact: true })).toBeEnabled();
  phase = 'invalid date range';
  await page.goto(origin + '/admin?from=2026-12-23&to=2026-12-22');
  await expect(main.getByRole('alert')).toContainText('Choose dates in order');
  await main.getByRole('link', { name: 'Reset dates', exact: true }).click();
  await expect(main.getByRole('heading', { name: 'Needs attention', exact: true })).toBeVisible();
  phase = 'fulfillment queue navigation';
  await queues.getByRole('link', { name: /^Orders to fulfill/ }).click();
  await expect(page).toHaveURL(origin + '/admin/orders?fulfillment=needs_fulfillment');
  await expect(main.getByRole('combobox', { name: /^Fulfillment/ })).toHaveValue('needs_fulfillment');
  await page.goto(origin + '/admin');
  phase = 'inquiry queue navigation';
  await queues.getByRole('link', { name: /^New inquiries/ }).click();
  await expect(page).toHaveURL(origin + '/admin/inquiries?status=new');
  await expect(main.locator('form.admin-filters').getByRole('combobox', { name: /^Status/ })).toHaveValue('new');
  phase = 'private order search';
  await page.goto(origin + '/admin');
  const query = 'NO-MATCH-' + randomUUID();
  await main.getByRole('textbox', { name: 'Find an order', exact: true }).fill(query);
  await main.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(origin + '/admin/orders?page=1');
  await expect(main.getByRole('textbox', { name: 'Find an order', exact: true })).toHaveValue(query);
  await expect(main.getByRole('heading', { name: 'No matching orders.', exact: true })).toBeVisible();
  check(!page.url().includes(query), 'Private search leaked into the URL');
  phase = 'support projection';
  const support = await testActor('support'); actors.push(support);
  const supportContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await supportContext.addCookies(browserCookies(support, origin));
  const supportPage = await supportContext.newPage(); supportPage.on('pageerror', () => errors.push('Support runtime error'));
  await supportPage.goto(origin + '/admin');
  const supportMain = supportPage.locator('main:visible');
  await expect(supportMain.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await expect(supportMain.getByRole('region', { name: 'Payment summary' })).toHaveCount(0);
  await expect(supportMain.getByRole('form', { name: 'Payment period' })).toHaveCount(0);
  await expect(supportMain.getByRole('link', { name: /New product/ })).toHaveCount(0);
  await expect(supportMain.locator('.admin-queues').getByRole('link', { name: /^Low stock/ })).toHaveCount(0);
  await expect(supportMain.getByRole('columnheader', { name: 'Total', exact: true })).toHaveCount(0);
  await expect(supportMain.getByRole('textbox', { name: 'Find an order', exact: true })).toBeEnabled();
  for (const width of [320, 820, 1440]) { await supportPage.setViewportSize({ width, height: 1000 }); check(!(await supportPage.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'Support overview overflow'); }
  check(!errors.length, 'Browser runtime errors');
  await writeFile(directory + '/result.json', JSON.stringify({ passed: true, widths, compactCards: true, actionableQueues: true, datePresets: true, periodDrillDown: true, invalidDatesRecover: true, serverRefresh: true, privateOrderSearch: true, supportProjection: true, operationalWrites: 0, runtimeErrors: errors.length }, null, 2));
  console.log('Compact overview, queue navigation, date presets/drill-down, server refresh, private order search, eight-width layout and Support restrictions passed. No operational record, email or payment was created.');
} catch (error) {
  console.error('Admin overview verification failed during ' + phase + ' (' + error.name + ').');
  if (error.message.startsWith('CHECK:')) console.error(error.message);
  else console.error(error.message.slice(0, 700));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  for (const actor of actors.reverse()) if (!await cleanupActor(actor)) { console.error('Disposable overview identity requires cleanup.'); process.exitCode = 1; }
}
