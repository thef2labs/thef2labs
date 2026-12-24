import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect as baseExpect } from '@playwright/test';
import { testActor, testAdmin, browserCookies, cleanupActor } from './admin-test-helpers.mjs';
import { query, sqlLiteral } from './supabase-management.mjs';

const origin = process.env.CONNECTED_TEST_ORIGIN ?? 'http://127.0.0.1:3100';
if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) throw Error('Staff checks require a development loopback preview.');
const expect = baseExpect.configure({ timeout: 25000 }), actors = [], emails = new Set(), errors = [];
const directory = 'tmp/staff-management-review', pendingEmail = `staff-pending-${randomUUID()}@f2labs.invalid`, password = randomUUID() + '!Aa9';
const widths = [320, 390, 600, 768, 820, 1024, 1440, 1920];
let browser, page, phase = 'setup';
function check(ok, message) { if (!ok) throw Error('CHECK: ' + message); }
async function identity(actor) { const result = await actor.client.auth.getUser(); check(!result.error, 'Own identity lookup failed'); emails.add(result.data.user.email); return result.data.user.email; }
async function post(context, body, status = 200) {
  const response = await context.request.post(origin + '/api/admin/staff', { headers: { Origin: origin }, data: { requestId: randomUUID(), ...body } });
  check(response.status() === status, 'Staff operation status ' + response.status() + ', expected ' + status); return response.json();
}
try {
  await mkdir(directory, { recursive: true });
  const owner = await testActor('owner'); actors.push(owner); const ownerEmail = await identity(owner);
  const target = await testActor('support'); actors.push(target); const targetEmail = await identity(target);
  // Genuine MFA is not a membership: this identity starts as an ordinary customer.
  await query(`delete from public.staff_memberships where user_id=${sqlLiteral(target.id)}`, { readOnly: false });
  check(!(await target.client.from('customer_profiles').update({ full_name: 'Synthetic staff member' }).eq('user_id', target.id)).error, 'Own profile setup failed');
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } }); await context.addCookies(browserCookies(owner, origin));
  const targetContext = await browser.newContext(); await targetContext.addCookies(browserCookies(target, origin));
  page = await context.newPage(); page.on('pageerror', () => errors.push('Owner runtime error'));
  const root = page.locator('.staff-manager');
  const targetCard = () => root.getByRole('article', { name: `Staff member ${targetEmail}`, exact: true });
  const inviteCard = () => root.getByRole('article', { name: `Invitation ${pendingEmail}`, exact: true });
  async function add(address, role) {
    const form = root.getByRole('form', { name: 'Add staff', exact: true });
    await form.getByRole('textbox', { name: 'Email address', exact: true }).fill(address);
    await form.getByRole('combobox', { name: /^Role/ }).selectOption(role);
    const response = page.waitForResponse(r => new URL(r.url()).pathname === '/api/admin/staff' && r.request().method() === 'POST');
    await form.getByRole('button', { name: 'Add staff', exact: true }).click(); check((await response).ok(), 'Add staff failed');
  }
  async function list() { const r = await context.request.get(origin + '/api/admin/staff'); check(r.ok(), 'Owner directory failed'); return r.json(); }
  phase = 'confirmed account activation';
  await page.goto(origin + '/admin/staff'); await expect(root.getByRole('heading', { name: 'Staff & access', exact: true })).toBeVisible();
  await expect(root.getByRole('columnheader', { name: 'Account reference', exact: true })).toHaveCount(0);
  await expect(root.getByRole('article', { name: `Staff member ${ownerEmail}`, exact: true }).getByRole('button', { name: 'Remove', exact: true })).toHaveCount(0);
  check((await targetContext.request.get(origin + '/api/admin/staff')).status() === 403, 'Non-staff MFA account read staff');
  await add(targetEmail.toUpperCase(), 'manager'); await expect(targetCard()).toBeVisible();
  await expect(targetCard().getByText('Synthetic staff member', { exact: true })).toBeVisible();
  await expect(targetCard().getByText(target.id, { exact: true })).toHaveCount(0);
  let member = (await list()).members.find(m => m.id === target.id); check(member?.role === 'manager', 'Confirmed account did not activate');
  check((await targetContext.request.get(origin + '/api/admin/staff')).status() === 403, 'Manager read staff directory');
  check((await target.client.rpc('admin_staff_directory')).error?.code === '42501', 'Manager called staff directory RPC');
  check((await target.client.rpc('admin_manage_staff', { p_request_id: randomUUID(), p_action: 'revoke', p_target_id: owner.id, p_expected_version: 1 })).error?.code === '42501', 'Manager changed staff directly');
  phase = 'role editing and stale version';
  const stale = member.version;
  await targetCard().getByRole('combobox', { name: `Role for ${targetEmail}`, exact: true }).selectOption('support');
  await targetCard().getByRole('button', { name: 'Save role', exact: true }).click();
  await expect(root.getByRole('status')).toContainText('Role updated.');
  await expect(targetCard().getByRole('button', { name: 'Save role', exact: true })).toBeDisabled();
  member = (await list()).members.find(m => m.id === target.id); check(member.role === 'support', 'Role did not persist');
  await post(context, { action: 'role', id: target.id, version: stale, role: 'owner' }, 409);
  const own = (await list()).members.find(m => m.id === owner.id);
  await post(context, { action: 'revoke', id: owner.id, version: own.version }, 400);
  await post(context, { action: 'role', id: owner.id, version: own.version, role: 'support' }, 400);
  phase = 'idempotency and request boundaries';
  const command = { requestId: randomUUID(), action: 'role', id: target.id, version: member.version, role: 'manager' };
  await post(context, command); await post(context, command);
  check((await list()).members.find(m => m.id === target.id).version === member.version + 1, 'Retry changed the role twice');
  await post(context, { ...command, role: 'owner' }, 409);
  const crossOrigin = await context.request.post(origin + '/api/admin/staff', { headers: { Origin: 'https://untrusted.invalid' }, data: {} });
  check(crossOrigin.status() === 403, 'Cross-origin staff mutation was allowed');
  const direct = await target.client.from('staff_memberships').update({ role: 'owner' }).eq('user_id', target.id).select('user_id');
  check(!!direct.error, 'Direct staff table mutation was allowed');
  phase = 'pending invitation and cancellation';
  emails.add(pendingEmail); await page.reload(); await add(pendingEmail, 'support'); await expect(inviteCard()).toBeVisible();
  await inviteCard().getByRole('button', { name: 'Cancel invitation', exact: true }).click();
  await inviteCard().getByRole('button', { name: 'Keep invitation', exact: true }).click(); await expect(inviteCard()).toBeVisible();
  await inviteCard().getByRole('button', { name: 'Cancel invitation', exact: true }).click();
  await inviteCard().getByRole('button', { name: 'Confirm cancellation', exact: true }).click(); await expect(inviteCard()).toHaveCount(0);
  await add(pendingEmail, 'support'); await expect(inviteCard()).toBeVisible();
  phase = 'layouts and usable controls';
  for (const width of widths) {
    await page.setViewportSize({ width, height: 1000 }); await page.evaluate(() => document.fonts.ready);
    check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'Staff page overflow at ' + width);
    check(!(await root.evaluate(node => node.scrollWidth > node.clientWidth + 1)), 'Staff manager overflow at ' + width);
    for (const field of await root.locator('input,select,button').all()) { const bounds = await field.boundingBox(); if (!bounds) continue; check(bounds.height >= 43.5, 'Small staff control'); if (await field.evaluate(node => node.matches('input,select'))) check(await field.evaluate(node => parseFloat(getComputedStyle(node).fontSize) >= 16), 'Small field text'); }
    if (width <= 820) check((await page.locator('.admin-sidebar').boundingBox()).height < 100, 'Mobile header remains oversized');
    if ([390, 1440].includes(width)) {
      await page.evaluate(() => { document.activeElement?.blur(); scrollTo({ top: 0, behavior: 'instant' }); });
      await page.screenshot({ path: `${directory}/staff-${width}.png`, fullPage: true });
    }
  }
  phase = 'unverified, expired and cancelled invitation boundaries';
  const made = await testAdmin.auth.admin.createUser({ email: pendingEmail, password, email_confirm: false }); check(!made.error && made.data.user, 'Late account setup failed');
  const late = { id: made.data.user.id, role: 'support' }; actors.push(late);
  await query(`insert into private.development_test_actors(user_id) values(${sqlLiteral(late.id)}) on conflict do nothing`, { readOnly: false });
  const claims = sqlLiteral(JSON.stringify({ sub: late.id, role: 'authenticated', aal: 'aal1' }));
  const noClaim = "do $check$ begin if public.accept_staff_invitation() then raise exception 'Unexpected invitation acceptance'; end if; end; $check$;";
  await query(`begin;select set_config('request.jwt.claims',${claims},true);${noClaim}rollback;`, { readOnly: false });
  check(!(await testAdmin.auth.admin.updateUserById(late.id, { email_confirm: true })).error, 'Own email confirmation setup failed');
  for (const change of ["created_at=now()-interval '8 days',expires_at=now()-interval '1 day'", 'revoked_at=now()']) await query(`begin;update public.staff_invitations set ${change} where email=${sqlLiteral(pendingEmail)};select set_config('request.jwt.claims',${claims},true);${noClaim}rollback;`, { readOnly: false });
  phase = 'approved first sign-in still requires MFA';
  const lateContext = await browser.newContext({ viewport: { width: 390, height: 844 } }), latePage = await lateContext.newPage();
  latePage.on('pageerror', () => errors.push('New staff runtime error'));
  await latePage.goto(origin + '/account/login?returnTo=%2Fadmin');
  await latePage.locator('main:visible').getByLabel('Email address', { exact: true }).fill(pendingEmail);
  await latePage.getByLabel('Password', { exact: true }).fill(password); await latePage.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(latePage.getByRole('heading', { name: 'One more check.', exact: true })).toBeVisible();
  await expect(latePage.getByRole('button', { name: 'Set up authenticator', exact: true })).toBeVisible();
  check((await lateContext.request.post(origin + '/api/admin/operations', { headers: { Origin: origin }, data: {} })).status() === 403, 'New membership bypassed MFA');
  check((await list()).members.some(m => m.id === late.id && m.role === 'support'), 'Approved invitation did not activate at sign-in');
  phase = 'removal and immediate revocation';
  await page.goto(origin + '/admin/staff'); await targetCard().getByRole('button', { name: 'Remove', exact: true }).click();
  await targetCard().getByRole('group').getByRole('button', { name: 'Cancel', exact: true }).click(); await expect(targetCard()).toBeVisible();
  await targetCard().getByRole('button', { name: 'Remove', exact: true }).click();
  await targetCard().getByRole('button', { name: 'Remove access', exact: true }).click(); await expect(targetCard()).toHaveCount(0);
  check((await targetContext.request.post(origin + '/api/admin/operations', { headers: { Origin: origin }, data: {} })).status() === 403, 'Removed staff retained API access');
  check((await target.client.rpc('admin_overview', { period_start: '2026-12-22T00:00:00Z', period_end: '2026-12-24T00:00:00Z' })).error?.code === '42501', 'Removed staff retained database access');
  check(!!(await testAdmin.auth.admin.getUserById(target.id)).data.user, 'Removing staff deleted the customer account');
  phase = 'concurrent Owner changes';
  await add(targetEmail, 'owner'); await expect(targetCard()).toBeVisible();
  const final = await list(), a = final.members.find(m => m.id === owner.id), b = final.members.find(m => m.id === target.id);
  const race = await Promise.all([[context, b], [targetContext, a]].map(([ctx, other]) => ctx.request.post(origin + '/api/admin/staff', { headers: { Origin: origin }, data: { requestId: randomUUID(), action: 'revoke', id: other.id, version: other.version } })));
  check(race.map(r => r.status()).sort().join(',') === '200,403', 'Concurrent Owner revocations did not recheck authorization');
  check(!errors.length, 'Browser runtime error');
  await writeFile(directory + '/result.json', JSON.stringify({ passed: true, emailAndNameDirectory: true, confirmedAccountActivation: true, roleEditing: true, selfChangesDenied: true, staleVersionDenied: true, idempotentRetry: true, cancelledAndExpiredDenied: true, verifiedEmailRequired: true, approvedSignupClaim: true, mfaStillRequired: true, immediateRevocation: true, customerAccountPreserved: true, ownerRaceSerialized: true, widths, runtimeErrors: errors.length, emailsSent: 0 }, null, 2));
  console.log('Staff directory, add/role/remove, invitation cancellation/acceptance, confirmation and expiry checks, MFA, stale writes/retries, Owner concurrency and eight-width layout passed. No real staff account changed and no email or payment was sent.');
} catch (error) {
  console.error('Staff management check failed during ' + phase + ' (' + error.name + ').');
  if (error.message.startsWith('CHECK:')) console.error(error.message);
  if (page) await page.screenshot({ path: directory + '/failure.png', fullPage: true }).catch(() => {});
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (emails.size) try { await query(`delete from public.staff_invitations where email in (${[...emails].map(sqlLiteral).join(',')})`, { readOnly: false }); } catch { console.error('Synthetic invitation cleanup needs review.'); process.exitCode = 1; }
  for (const actor of actors.reverse()) try { if (!await cleanupActor(actor)) process.exitCode = 1; } catch { console.error('Synthetic staff account cleanup needs review.'); process.exitCode = 1; }
}
