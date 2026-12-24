import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect as baseExpect } from '@playwright/test';
import { testActor, browserCookies, cleanupActor } from './admin-test-helpers.mjs';
import { query, sqlLiteral } from './supabase-management.mjs';

const origin = process.env.CONNECTED_TEST_ORIGIN ?? 'http://127.0.0.1:3100';
if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) throw Error('Navigation review requires a development loopback preview.');
const expect = baseExpect.configure({ timeout: 25000 }), actors = [], errors = [];
const directory = 'tmp/admin-navigation-review', widths = [320, 390, 600, 768, 820, 850, 851, 1024, 1440, 1920];
let browser, phase = 'setup', result;
function check(ok, message) { if (!ok) throw Error('CHECK: ' + message); }
try {
  await mkdir(directory, { recursive: true });
  const owner = await testActor('owner'); actors.push(owner);
  const manager = await testActor('manager'); actors.push(manager);
  phase = 'curated activity permissions and retention';
  const compact = await owner.client.rpc('admin_activity', { page_no: 1, include_test_repeats: false });
  const full = await owner.client.rpc('admin_activity', { page_no: 1, include_test_repeats: true });
  check(!compact.error && !full.error, 'Activity reads failed');
  const small = compact.data, large = full.data;
  check(small.total < large.total && small.total + small.archivedCount === large.total, 'Activity archive totals disagree');
  const samples = [...small.items];
  for (let page = 2; page <= Math.ceil(small.total / 20); page++) { const r = await owner.client.rpc('admin_activity', { page_no: page, include_test_repeats: false }); check(!r.error, 'Activity page failed'); samples.push(...r.data.items); }
  const signatures = samples.filter(e => e.testSample).map(e => JSON.stringify([e.action, e.context]));
  check(new Set(signatures).size === signatures.length, 'Repeated test scenario remains in the compact log');
  const real = await query("select a.id from public.staff_audit_events a where exists(select 1 from auth.users u where u.id=coalesce(a.actor_user_id,a.subject_user_id) and u.email not like '%@f2labs.invalid')");
  check(real.every(row => samples.some(e => e.id === row.id)), 'Real staff activity was hidden');
  check((await manager.client.rpc('admin_activity', {})).error?.code === '42501', 'Manager obtained Owner activity history');
  phase = 'archived checkout cases and late review visibility';
  const archived = await query('select a.order_id from private.development_archived_orders a join public.orders o on o.id=a.order_id where o.payment_state=\'expired\'');
  const orders = await owner.client.rpc('admin_orders', { page_no: 1 }); check(!orders.error, 'Orders read failed');
  const [source] = await query('select count(*)::int as n from public.orders');
  check(orders.data.total === source.n - archived.length, 'Archived checkout pagination differs from source count');
  check(archived.every(row => !orders.data.items.some(o => o.id === row.order_id)), 'Redundant checkout remains listed');
  if (archived.length) {
    const id = sqlLiteral(archived[0].order_id), claims = sqlLiteral(JSON.stringify({ sub: owner.id, role: 'authenticated', aal: 'aal2' }));
    // Transactional test on one already-archived synthetic checkout only.
    // No payment, timestamp, inventory or event change is retained.
    await query(`begin;update public.orders set payment_state='payment_received_review' where id=${id};select set_config('request.jwt.claims',${claims},true);do $check$ begin if not exists(select 1 from jsonb_array_elements(public.admin_orders()->'items') e where e->>'id'=${id}) then raise exception 'Review record was hidden';end if;end;$check$;rollback;`, { readOnly: false });
    const [after] = await query(`select payment_state from public.orders where id=${id}`); check(after.payment_state === 'expired', 'Rollback did not restore the archived test order');
  }
  phase = 'single mobile toolbar';
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } }); await context.addCookies(browserCookies(owner, origin));
  const page = await context.newPage(); page.on('pageerror', () => errors.push('Runtime error'));
  await page.goto(origin + '/admin'); await expect(page.locator('.admin-connected')).toBeVisible();
  const menu = page.getByRole('button', { name: 'Workspace menu', exact: true });
  const nav = page.getByRole('navigation', { name: 'Admin navigation', exact: true });
  for (const width of widths) {
    phase = 'toolbar width ' + width;
    await page.setViewportSize({ width, height: 844 }); await page.evaluate(() => { document.activeElement?.blur(); scrollTo({ top: 0, behavior: 'instant' }); });
    check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'Page overflow at ' + width);
    for (const control of [page.getByRole('link', { name: 'Your account', exact: true }), page.getByRole('button', { name: 'Sign out of admin', exact: true })]) {
      const bounds = await control.boundingBox(); check(bounds.width >= 44 && bounds.height >= 44, 'Small account control');
      if (await control.locator('svg').count()) { const icon=await control.locator('svg').boundingBox();check(Math.abs(icon.x+icon.width/2-bounds.x-bounds.width/2)<2,'Account icon is off-center'); }
    }
    if (width <= 850) {
      await expect(page.locator('.admin-topbar')).toBeHidden();
      check((await page.locator('.admin-sidebar').boundingBox()).height <= 65, 'Mobile toolbar is still stacked');
      await expect(menu).toBeVisible(); await expect(nav).toBeHidden();
      const before = (await page.locator('main:visible').boundingBox()).y;
      if (width === 390) await page.screenshot({ path: directory + '/closed-390.png' });
      await menu.click(); await expect(menu).toHaveAttribute('aria-expanded', 'true'); await expect(nav).toBeVisible();
      check(Math.abs((await page.locator('main:visible').boundingBox()).y - before) < 2, 'Menu pushed page content');
      check(await page.evaluate(() => document.body.style.overflow === 'hidden'), 'Open menu did not lock background scrolling');
      await expect(nav.getByRole('link', { name: 'Overview', exact: true })).toHaveAttribute('aria-current', 'page');
      if (width === 390) await page.screenshot({ path: directory + '/open-390.png' });
      await nav.getByRole('link', { name: 'Activity log', exact: true }).focus(); await page.keyboard.press('Escape');
      await expect(menu).toBeFocused(); await expect(nav).toBeHidden(); check(await page.evaluate(() => document.body.style.overflow !== 'hidden'), 'Closing menu retained scroll lock');
    } else { await expect(menu).toBeHidden(); await expect(nav).toBeVisible(); await expect(page.locator('.admin-topbar')).toBeVisible(); }
  }
  phase = 'short screens and outside click';
  for (const [width, height] of [[390, 360], [740, 360]]) {
    await page.setViewportSize({ width, height }); await menu.click();
    const last = nav.getByRole('link', { name: 'Activity log', exact: true }); await last.focus();
    await expect(last).toBeVisible(); const toggle = await menu.boundingBox(); check(toggle.y >= 0 && toggle.y + toggle.height <= height, 'Close button left short viewport');
    await page.keyboard.press('Escape');
  }
  await page.setViewportSize({ width: 390, height: 844 }); await menu.click();
  const backdrop = page.getByRole('button', { name: 'Close navigation', exact: true }), box = await backdrop.boundingBox();
  await backdrop.click({ position: { x: box.width - 5, y: box.height - 5 } }); await expect(menu).toBeFocused(); await expect(nav).toBeHidden();
  phase = 'resize and actual navigation';
  await menu.click(); await page.setViewportSize({ width: 1024, height: 844 });
  await expect(page.locator('#connected-admin-menu')).toHaveAttribute('aria-expanded', 'false'); check(await page.evaluate(() => document.body.style.overflow !== 'hidden'), 'Resize retained body lock');
  await page.setViewportSize({ width: 390, height: 844 }); await menu.click();
  await nav.getByRole('link', { name: 'Orders', exact: true }).click(); await expect(page).toHaveURL(origin + '/admin/orders');
  await expect(nav).toBeHidden(); check(await page.evaluate(() => document.body.style.overflow !== 'hidden'), 'Navigation retained body lock');
  phase = 'full activity restore and pagination';
  await page.goto(origin + '/admin/audit');
  await expect(page.locator('main:visible .admin-panel-heading .admin-subtle')).toHaveText(`${small.total} events`);
  await page.getByRole('checkbox', { name: 'Show archived test repeats', exact: true }).check();
  await page.locator('form.admin-audit-filters').getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page).toHaveURL(origin + '/admin/audit?includeTests=1');
  await expect(page.locator('main:visible .admin-panel-heading .admin-subtle')).toHaveText(`${large.total} events`);
  await page.getByRole('navigation', { name: 'Record pages', exact: true }).getByRole('link', { name: /Next/ }).click();
  check(new URL(page.url()).searchParams.get('includeTests') === '1', 'Archive pagination lost its filter');
  phase = 'mobile profile and sign-out';
  await page.getByRole('link', { name: 'Your account', exact: true }).click(); await expect(page).toHaveURL(origin + '/account');
  await page.goto(origin + '/admin'); await page.getByRole('button', { name: 'Sign out of admin', exact: true }).click();
  await expect(page).toHaveURL(origin + '/account/login');
  check((await context.request.get(origin + '/api/admin/staff')).status() === 401, 'Mobile sign-out retained private access');
  check(!errors.length, 'Browser runtime errors');
  result = { passed: true, widths, shortViews: 2, singleToolbar: true, overlayWithoutLayoutShift: true, escapeAndBackdrop: true, resizeUnlocks: true, profileAndSignout: true, archiveFilterAndPagination: true, realActivityPreserved: true, ownerOnlyActivity: true, visibleActivity: small.total, visibleOrders: orders.data.total, archivedOrders: archived.length, sourceOrders: source.n, lateReviewResurfaces: true, runtimeErrors: errors.length };
  console.log('Single mobile toolbar, overlay menu/keyboard/backdrop/resize, profile/logout, curated/full history, real-event preservation and archived checkout safety passed. No email or payment was sent.');
} catch (error) { console.error('Navigation/archive check failed during ' + phase + ' (' + error.name + ').'); if (error.message.startsWith('CHECK:')) console.error(error.message); else console.error(error.message.slice(0, 600)); process.exitCode = 1; }
finally {
  if (browser) await browser.close();
  for (const actor of actors.reverse()) try { if (!await cleanupActor(actor)) process.exitCode = 1; } catch { console.error('Disposable navigation identity cleanup needs review.'); process.exitCode = 1; }
  if (result) { const [source] = await query('select count(*)::int as n from public.staff_audit_events'); await writeFile(directory + '/result.json', JSON.stringify({ ...result, sourceAuditEvents: source.n, archivedActivity: source.n - result.visibleActivity }, null, 2)); }
}
