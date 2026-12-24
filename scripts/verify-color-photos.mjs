import { chromium, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { testActor, browserCookies, cleanupActor } from './admin-test-helpers.mjs';

const origin = 'http://127.0.0.1:3100', directory = 'tmp/color-photo-review';
let actor, browser, page, productId, phase = 'setup';
const assets = [], errors = [], run = randomUUID();
let variants = ['Ember', 'Stone', 'Charcoal'].map((name, i) => ({ id: randomUUID(), name, sku: `COLOR-CHECK-${run.slice(0, 8)}-${i}`, color: ['#c65329', '#dcd9ce', '#343b38'][i], priceAdjustmentPaise: i * 2000, active: true, assetIds: [] }));
try {
  await mkdir(directory, { recursive: true });
  actor = await testActor('owner');
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addCookies(browserCookies(actor, origin));
  async function operation(body) {
    const response = await context.request.post(origin + '/api/admin/operations', { headers: { Origin: origin }, data: { ...body, requestId: randomUUID() } });
    const result = await response.json();
    if (!response.ok()) throw Error(`Synthetic ${body.kind} failed: HTTP ${response.status()}`);
    return result.data;
  }
  if (process.argv.includes('--reuse')) {
    const fixture = JSON.parse(await readFile(directory + '/fixture.json', 'utf8'));
    productId = fixture.productId; assets.push(...fixture.assets);
    const record = await actor.client.rpc('admin_catalog_detail', { product_ref: productId });
    if (record.error || !record.data?.draft.name.startsWith('Synthetic color-photo verification ') || record.data.active) throw Error('Reuse is limited to this private synthetic fixture.');
    variants = record.data.draft.variants;
  } else {
  const collections = await actor.client.from('collections').select('id').eq('is_active', true).limit(1).single();
  if (collections.error) throw Error('No active development collection.');
  productId = randomUUID();
  const draft = { name: 'Synthetic color-photo verification ' + run.slice(0, 8), slug: 'synthetic-color-photo-' + run, collectionId: collections.data.id, summary: 'Private technical fixture for color photo selection.', description: 'Private technical fixture; never publish or sell these test images.', pricePaise: 10000, compareAtPaise: null, personalizationLimit: null, surchargePaise: 0, details: { material: 'Technical fixture', dimensions: '80 mm', compatibility: 'Technical verification only', contents: 'No physical product', care: 'Technical verification only', development_sample: true }, assetIds: [], variants };
  phase = 'private draft';
  let saved = await operation({ kind: 'catalog.save', id: productId, version: 0, draft });
  for (const [index, color] of ['#c65329', '#dcd9ce'].entries()) {
    const id = randomUUID(); assets.push(id);
    const bytes = await sharp({ create: { width: 80, height: 80, channels: 3, background: color } }).png().toBuffer();
    const response = await context.request.post(origin + '/api/admin/media', { headers: { Origin: origin }, multipart: { id, productId, file: { name: 'technical-fixture.png', mimeType: 'image/png', buffer: bytes }, alt: `${variants[index].name} technical fixture`, provenance: 'Synthetic test pixels; not product photography; never publish.', approved: index === 0 ? 'true' : 'false' } });
    if (!response.ok()) throw Error('Synthetic private image upload failed: ' + response.status());
  }
  draft.assetIds = [assets[0]];
  await operation({ kind: 'catalog.save', id: productId, version: saved.version, draft });
  }
  phase = 'photo assignment and preview';
  page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message.slice(0, 100)));
  await page.goto(origin + '/admin/products/' + productId);
  await page.getByLabel('Photo for Ember', { exact: true }).selectOption(assets[0]);
  await expect(page.locator('.op-product-preview > img')).toHaveAttribute('src', '/api/admin/media/' + assets[0]);
  await page.getByLabel('Photo for Stone', { exact: true }).selectOption(assets[1]);
  await expect(page.locator('.op-product-preview > img')).toHaveAttribute('src', '/api/admin/media/' + assets[1]);
  await expect(page.locator('.op-product-preview > strong')).toHaveText('₹120.00');
  await expect(page.locator('.op-option-photo').filter({ has: page.getByLabel('Photo for Stone', { exact: true }) })).toContainText('Approve it before publishing.');
  await page.getByLabel('Preview color', { exact: true }).selectOption(variants[2].id);
  await expect(page.locator('.op-product-preview > img')).toHaveAttribute('src', '/api/admin/media/' + assets[0]);
  await expect(page.locator('.op-preview-photo-kind')).toContainText('no matching color photo assigned');
  await expect(page.locator('.op-product-preview > strong')).toHaveText('₹140.00');
  await page.getByRole('checkbox', { name: 'I reviewed this product’s copy, specifications, pricing and images.', exact: true }).check();
  await expect(page.getByRole('button', { name: 'Save & publish product', exact: true })).toBeDisabled();
  phase = 'draft persistence';
  const saveResponse = page.waitForResponse(response => response.url().endsWith('/api/admin/operations') && response.request().postDataJSON()?.kind === 'catalog.save');
  await page.getByRole('button', { name: 'Save private draft', exact: true }).click();
  expect((await saveResponse).ok()).toBe(true);
  await page.reload();
  await expect(page.getByLabel('Photo for Stone', { exact: true })).toHaveValue(assets[1]);
  await expect(page.getByLabel('Photo for Ember', { exact: true })).toHaveValue(assets[0]);
  const current = await actor.client.rpc('admin_catalog_detail', { product_ref: productId });
  if (current.error || current.data.draft.variants[1].assetIds[0] !== assets[1] || current.data.active) throw Error('Draft mapping was not persisted privately.');
  for (const width of [320, 390, 820, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
  await page.getByLabel('Preview color', { exact: true }).selectOption(variants[1].id);
  const previewImage = page.locator('.op-product-preview > img');
  await previewImage.scrollIntoViewIfNeeded();
  await expect.poll(() => previewImage.evaluate(image => image.complete && image.naturalWidth === 80), { timeout: 30000 }).toBe(true);
  await page.locator('.op-product-preview').screenshot({ path: directory + '/stone-preview.png', caret: 'initial' });
  expect(errors).toEqual([]);
  console.log('Verified private image upload, matching thumbnails, per-color photo/price preview, honest fallback, unapproved-photo publication blocking, saved draft mappings and four-width layout. No product was published.');
} catch (error) {
  console.error(`Color-photo check failed during ${phase}: ${error.message}`);
  if (page && new URL(page.url()).pathname === '/admin/products/' + productId) {
    await page.screenshot({ path: directory + '/failure.png', fullPage: true, caret: 'initial' });
    console.error(JSON.stringify(await page.locator('select').evaluateAll(nodes => nodes.map(node => ({ label: node.closest('label')?.firstChild?.textContent, aria: node.getAttribute('aria-label') })))));
  }
  if (errors.length) console.error(JSON.stringify(errors));
  process.exitCode = 1;
}
finally {
  if (browser) await browser.close();
  if (actor && productId) {
    const record = await actor.client.rpc('admin_catalog_detail', { product_ref: productId });
    if (record.data && (await actor.client.rpc('admin_archive_product', { request_id: randomUUID(), product_ref: productId, expected_version: record.data.version })).error) process.exitCode = 1;
  }
  if (actor) await cleanupActor(actor);
  await mkdir(directory, { recursive: true });
  await writeFile(directory + '/fixture.json', JSON.stringify({ productId, assets, phase }, null, 2));
  console.log('Removed the disposable staff identity; the archived private fixture and immutable test assets/audit remain. No email, order or payment was sent.');
}
