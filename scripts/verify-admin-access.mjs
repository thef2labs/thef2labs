import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect as baseExpect } from '@playwright/test';
import { createServerClient } from '@supabase/ssr';
import { testActor, cleanupActor, browserCookies } from './admin-test-helpers.mjs';
import { query, sqlLiteral } from './supabase-management.mjs';

const origin = process.env.CONNECTED_TEST_ORIGIN ?? 'http://127.0.0.1:3100';
if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) throw Error('Use the canonical development loopback origin.');
const expect = baseExpect.configure({ timeout: 25000 });
const actors = [], checks = [];
const routes = ['/admin', '/admin/products', '/admin/products/new', '/admin/orders', '/admin/inventory', '/admin/collections', '/admin/staff', '/admin/audit', '/admin/inquiries'];
const mediaPath = '/api/admin/media/' + randomUUID();
const inquiryPath = '/api/admin/inquiries/' + randomUUID();
const endpoints = [
  ['/api/admin/operations', 'POST'], ['/api/admin/order-search', 'POST'],
  ['/api/admin/media', 'POST'], [mediaPath, 'GET'],
  [inquiryPath + '/model', 'GET'], [inquiryPath + '/estimate', 'POST'],
  ['/api/admin/staff', 'GET'], ['/api/admin/staff', 'POST'],
];
let browser, phase = 'setup';
function check(ok, message) { if (!ok) throw Error('CHECK: ' + message); }

try {
  const owner = await testActor('owner'); actors.push(owner);
  const customer = await testActor(); actors.push(customer);
  check(!(await customer.client.auth.updateUser({ data: { role: 'owner', is_admin: true } })).error, 'Synthetic customer metadata setup failed');
  // Genuine provider-verified MFA without staff membership must still deny entry.
  const customerMfa = await testActor('support'); actors.push(customerMfa);
  await query(`delete from public.staff_memberships where user_id=${sqlLiteral(customerMfa.id)}`, { readOnly: false });

  const password = randomUUID() + '!Aa9';
  const identity = await owner.client.auth.getUser();
  check(!identity.error && identity.data.user, 'Synthetic Owner identity failed');
  check(!(await owner.client.auth.updateUser({ password })).error, 'Synthetic Owner password setup failed');
  const ownerPassword = { id: owner.id, jar: new Map() };
  ownerPassword.client = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: { getAll: () => [...ownerPassword.jar].map(([name, value]) => ({ name, value })), setAll: values => values.forEach(({ name, value }) => ownerPassword.jar.set(name, value)) },
  });
  check(!(await ownerPassword.client.auth.signInWithPassword({ email: identity.data.user.email, password })).error, 'Synthetic password session failed');
  check((await ownerPassword.client.auth.getClaims()).data?.claims.aal === 'aal1', 'Password-only fixture is not aal1');
  check((await customerMfa.client.auth.getClaims()).data?.claims.aal === 'aal2', 'Non-staff MFA fixture is not aal2');

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  async function contextFor(actor) {
    const context = await browser.newContext();
    if (actor) await context.addCookies(browserCookies(actor, origin));
    return context;
  }
  async function apiDenial(context, label, status) {
    for (const [path, method] of endpoints) {
      const response = await context.request.fetch(origin + path, { method, headers: { Origin: origin }, ...(method === 'POST' ? { data: {} } : {}), timeout: 25000 });
      check(response.status() === status, label + ' returned ' + response.status() + ' for ' + method + ' ' + path.replace(mediaPath, '/api/admin/media/[id]'));
      check(response.headers()['cache-control']?.includes('no-store'), label + ' response allowed caching');
    }
    const preview = await context.request.get(origin + '/api/admin-preview?role=owner', { timeout: 25000 });
    check(preview.status() === 404, 'Connected deployment exposed the fixture admin API');
    checks.push({ account: label, apiStatus: status, endpoints: endpoints.length, previewStatus: 404 });
  }
  for (const [label, actor, status] of [['anonymous', null, 401], ['customer-with-owner-metadata', customer, 403], ['customer-with-MFA', customerMfa, 403], ['active-owner-password-only', ownerPassword, 403]]) {
    phase = label; console.log('Checking ' + label + ' boundaries…');
    const context = await contextFor(actor), page = await context.newPage();
    for (const path of actor && actor !== ownerPassword ? routes : ['/admin', '/admin/products']) {
      await page.goto(origin + path, { timeout: 45000 });
      if (!actor) await expect(page).toHaveURL(origin + '/account/login?returnTo=' + encodeURIComponent(path));
      else if (actor === ownerPassword) await expect(page.getByRole('heading', { name: 'One more check.', exact: true })).toBeVisible();
      else {
        await expect(page).toHaveURL(origin + '/account');
        await expect(page.getByRole('heading', { name: 'One more check.', exact: true })).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Set up authenticator', exact: true })).toHaveCount(0);
      }
    }
    await apiDenial(context, label, status); await context.close();
  }

  phase = 'database policies';
  for (const actor of [customer, customerMfa]) {
    const read = await actor.client.from('inquiries').select('id').limit(1);
    check((!read.error || read.error.code === '42501') && !read.data?.length, 'A non-staff account read the inquiry queue');
    const rpc = await actor.client.rpc('admin_overview', { period_start: '2026-12-22T00:00:00Z', period_end: '2026-12-24T00:00:00Z' });
    check(rpc.error?.code === '42501', 'Non-staff reached the admin overview RPC');
  }

  phase = 'active verified Owner'; console.log('Checking approved access and immediate revocation…');
  const context = await contextFor(owner), page = await context.newPage();
  await page.goto(origin + '/admin', { timeout: 45000 });
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  // Invalid payloads prove authorization passed without creating operational records.
  const authorizedStatuses = [400, 200, 415, 404, 404, 400, 200, 400];
  for (let index = 0; index < endpoints.length; index++) {
    const [path, method] = endpoints[index];
    const response = await context.request.fetch(origin + path, { method, headers: { Origin: origin }, ...(method === 'POST' ? { data: {} } : {}), timeout: 25000 });
    check(response.status() === authorizedStatuses[index], 'Verified Owner endpoint control failed');
  }
  await query(`update public.staff_memberships set status='revoked' where user_id=${sqlLiteral(owner.id)}`, { readOnly: false });
  phase = 'revoked Owner with existing MFA session';
  await page.reload({ timeout: 45000 }); await expect(page).toHaveURL(origin + '/account');
  await apiDenial(context, 'revoked-owner-existing-MFA', 403);
  await context.close();

  await mkdir('tmp/admin-access-review', { recursive: true });
  await writeFile('tmp/admin-access-review/result.json', JSON.stringify({ passed: true, pageRoutes: routes.length, checks, metadataCannotGrantAccess: true, customerMfaCannotGrantAccess: true, approvedOwnerRetainsAccess: true, revokedOwnerDeniedImmediately: true, databaseReadAndRpcDenied: true, operationalWritesCreated: 0 }, null, 2));
  console.log('Admin pages, every connected admin API, fixture isolation, genuine non-staff MFA, metadata rejection, approved Owner access, live revocation and database policy checks passed. No email, payment or real account change occurred.');
} catch (error) {
  console.error('Admin access verification failed during ' + phase + ' (' + error.name + ').');
  if (error.message.startsWith('CHECK:')) console.error(error.message);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  for (const actor of actors) {
    try { await cleanupActor(actor); }
    catch { console.error('Synthetic admin-access account cleanup failed.'); process.exitCode = 1; }
  }
}
