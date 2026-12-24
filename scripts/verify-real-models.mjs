import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';

// Read-only review of the local connected storefront. No form submissions,
// customer identities, catalog writes or payment requests.
const origin = 'http://127.0.0.1:3100';
const directory = 'tmp/real-model-review';
const models = [
  { slug: 'sculpture-controller-stand', name: 'Sculpture Controller Stand', photos: 4 },
  { slug: 'monkey-banana-hanger', name: 'Monkey Banana Hanger', photos: 2 },
  { slug: 'patterned-keychain-cases', name: 'Patterned Keychain Cases', photos: 2 },
  { slug: 'ripple-device-stand', name: 'Ripple Device Stand', photos: 3 },
  { slug: 'curious-cat-figure', name: 'Curious Cat Figure', photos: 2 },
  { slug: 'twist-table-lamp', name: 'Twist Table Lamp', photos: 1 },
  { slug: 'fluted-glow-lamp', name: 'Fluted Glow Lamp', photos: 1 },
];
const copies = [
  ['0010', 'keychain-cases-group'], ['0011', 'keychain-case-detail'],
  ['0012', 'monkey-hanger-kitchen'], ['0013', 'sculpture-stand-front'],
  ['0014', 'sculpture-stands-desk'], ['0015', 'sculpture-stand-rear'],
  ['0016', 'sculpture-stand-side'], ['0017', 'monkey-hanger-close'],
].map(([number, name]) => [`IMG-20261223-WA${number}.jpg`, `${name}.jpg`]);
copies.push(
  ['copilot_image_1798024026302.png', 'ripple-device-stand-front.png'],
  ['copilot_image_1798024082821.png', 'ripple-device-stand-with-laptop.png'],
  ['copilot_image_1798024113940.png', 'ripple-device-stand-angle.png'],
  ['copilot_image_1798024296810.png', 'curious-cat-red.png'],
  ['copilot_image_1798024648355.png', 'curious-cat-black.png'],
  ['675bcd6b-c3fa-40fc-8aaa-91706791332a (1).jpg', 'twist-table-lamp.jpg'],
  ['c58fb9c2-7ec8-4dad-8dfe-663b6614c307.jpg', 'fluted-glow-lamp.jpg'],
);
await mkdir(directory, { recursive: true });
for (const [source, destination] of copies) {
  expect((await readFile(`sample assets/real models/${source}`))
    .equals(await readFile(`public/images/real-models/${destination}`))).toBe(true);
}
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [], checks = [];
try {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  for (const width of [320, 390, 820, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/', '/collections', ...models.map(m => `/products/${m.slug}?variant=unrecognized`)]) {
      const response = await page.goto(origin + route);
      expect(response.status()).toBe(200);
      // Partial prerender streaming can briefly contain its hidden replacement
      // tree as well as the visible shell. Measure after that tree settles.
      await expect(page.locator('main h1')).toHaveCount(1, { timeout: 15000 });
      await expect(page.locator('main h1')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      await expect(page.locator('main')).not.toContainText('Sample -');
      await expect(page.locator('main')).not.toContainText('₹0.00');
      await expect(page.getByRole('button', { name: 'Add to cart', exact: true })).toHaveCount(0);
      if (route === '/collections') {
        await expect(page.locator('.real-model-card')).toHaveCount(models.length);
        if (width < 600) {
          const cards = await page.locator('.product-card').evaluateAll(nodes => nodes.slice(0, 2).map(node => ({ top: node.getBoundingClientRect().top, width: node.getBoundingClientRect().width })));
          expect(Math.abs(cards[0].top - cards[1].top)).toBeLessThan(2);
        }
      }
      if (route.startsWith('/products/')) {
        const model = models.find(m => route.includes(m.slug));
        await expect(page.locator('main h1')).toHaveText(model.name);
        const photos = page.getByRole('group', { name: 'Product gallery', exact: true }).getByRole('button');
        await expect(photos).toHaveCount(model.photos);
        for (let index = 0; index < model.photos; index++) {
          await photos.nth(index).click();
          await expect(photos.nth(index)).toHaveAttribute('aria-pressed', 'true');
          await expect.poll(() => page.locator('.product-main-image img').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
        }
        await photos.first().click();
      }
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      if ([390, 1440].includes(width)) await page.screenshot({ path: `${directory}/${route === '/' ? 'home' : route.split('?')[0].split('/').at(-1)}-${width}.png`, fullPage: route === '/collections' });
      checks.push({ route, width });
    }
  }
  await page.setViewportSize({ width: 390, height: 900 });
  for (const model of models) {
    await page.goto(`${origin}/products/${model.slug}`);
    await page.getByRole('link', { name: 'Request a price', exact: false }).first().click();
    await expect(page.getByLabel('Subject', { exact: true })).toHaveValue(`Price request: ${model.name}`);
  }
  for (const model of models) {
    const searchResponse = await context.request.get(`${origin}/api/search?q=${encodeURIComponent(model.name)}`);
    expect(searchResponse.status()).toBe(200);
    const search = await searchResponse.json();
    expect(search.products.some(p => p.slug === model.slug && p.inquiryOnly)).toBe(true);
  }
  await page.goto(`${origin}/collections`);
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Search products', { exact: true }).fill('cat');
  await expect(dialog.getByRole('link', { name: /Curious Cat Figure/ })).toBeVisible();
  await expect(dialog).toContainText('Request a price');
  await expect(dialog).not.toContainText('₹0.00');
  expect(errors).toEqual([]);
  await writeFile(`${directory}/results.json`, JSON.stringify({ checks, originalsUnchanged: copies.length, galleryPhotosVerified: true, inquirySubjectsVerified: models.length, browserErrors: errors }, null, 2));
  console.log(`Passed ${checks.length} route/width checks, all galleries, ${models.length} inquiry handoffs and search. Originals unchanged.`);
} finally { await browser.close(); }
