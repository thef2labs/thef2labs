import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';

const origin = process.env.HERO_REVIEW_ORIGIN ?? 'http://127.0.0.1:3100';
if (!['http://127.0.0.1:3100', 'http://127.0.0.1:3103'].includes(origin)) throw Error('Use a local review server.');
const folder = 'tmp/home-hero-review';
const viewports = [[320, 568], [320, 740], [360, 640], [360, 800], [390, 667], [390, 844], [430, 932], [540, 720], [568, 320], [600, 600], [600, 900], [667, 375], [740, 360], [767, 900], [768, 900], [768, 1024], [820, 900], [820, 1180], [844, 390], [1024, 600], [1024, 768], [1280, 720], [1440, 900], [1536, 864], [1920, 1080], [2560, 1440]];
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [], results = [];
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin);
  const hero = page.locator('[data-home-hero]');
  await expect(hero).toHaveCount(1);
  await expect(hero.getByRole('heading', { level: 1 })).toBeVisible();
  const activeImage = hero.locator('[aria-hidden=false] img');
  await expect.poll(() => activeImage.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    const geometry = await hero.evaluate(root => {
      const rect = node => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, bottom: r.bottom, right: r.right }; };
      const inner = root.firstElementChild;
      const heading = root.querySelector('h1');
      return { hero: rect(root), copy: rect(inner.firstElementChild), media: rect(root.querySelector('figure > div')), heading: rect(heading), headingFits: heading.scrollWidth <= heading.clientWidth + 1, lineHeight: parseFloat(getComputedStyle(heading).lineHeight), accent: rect(heading.querySelector('span')), overflow: document.documentElement.scrollWidth > innerWidth + 1 };
    });
    expect(geometry.overflow).toBe(false);
    expect(geometry.headingFits).toBe(true);
    expect(geometry.accent.height).toBeLessThanOrEqual(geometry.lineHeight + 2);
    const compactLandscape = (width >= 540 && height <= 500) || (width >= 768 && height <= 600);
    if (width < 768 && !compactLandscape) expect(geometry.media.y).toBeGreaterThanOrEqual(geometry.copy.bottom);
    else expect(geometry.media.x).toBeGreaterThanOrEqual(geometry.copy.right);
    await expect(activeImage).toHaveCSS('object-fit', 'contain');
    const primary = hero.getByRole('link', { name: 'Explore the collection', exact: true });
    const action = await primary.boundingBox();
    expect(action.height).toBeGreaterThanOrEqual(44);
    if (height >= 700) expect(action.y + action.height, `Collection action at ${width}x${height}`).toBeLessThan(height);
    if (width < 768 && !compactLandscape) expect(action.y).toBeGreaterThanOrEqual(geometry.media.bottom);
    for (const link of await hero.getByRole('link').all()) {
      const bounds = await link.boundingBox();
      expect(bounds.height).toBeGreaterThanOrEqual(44);
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
    }
    for (const button of await hero.getByRole('button').all()) {
      const bounds = await button.boundingBox();
      expect(bounds.width).toBeGreaterThanOrEqual(44);
      expect(bounds.height).toBeGreaterThanOrEqual(44);
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
    }
    if ([390, 568, 667, 740, 820, 1440, 2560, 844].includes(width)) await page.screenshot({ path: `${folder}/hero-${width}x${height}.png` });
    results.push({ width, height, ...geometry });
  }
  const slideHeights = new Map();
  for (const [name, slug] of [['Curious Cat Figure', 'curious-cat-figure'], ['Sculpture Controller Stand', 'sculpture-controller-stand'], ['Twist Table Lamp', 'twist-table-lamp'], ['Fluted Glow Lamp', 'fluted-glow-lamp'], ['Ripple Device Stand', 'ripple-device-stand']]) {
    await hero.getByRole('button', { name: `Show ${name}`, exact: true }).click();
    await expect(hero).toHaveAttribute('data-hero-product', slug);
    if (origin === 'http://127.0.0.1:3100') await expect(hero.getByRole('link', { name, exact: false })).toHaveAttribute('href', `/products/${slug}`);
    await expect.poll(() => activeImage.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    for (const width of [320, 390, 820, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      await expect(activeImage).toHaveCSS('object-fit', 'contain');
      const { height: heroHeight } = await hero.boundingBox();
      if (slideHeights.has(width)) expect(Math.abs(slideHeights.get(width) - heroHeight)).toBeLessThan(2);
      else slideHeights.set(width, heroHeight);
      if ([390, 1440].includes(width)) await page.screenshot({ path: `${folder}/${slug}-${width}.png` });
    }
  }
  expect(errors).toEqual([]);
  await hero.getByRole('link', { name: 'Explore the collection', exact: true }).click();
  await expect(page).toHaveURL(`${origin}/collections`);
  await page.goto(origin);
  await hero.getByRole('link', { name: 'Custom prints', exact: false }).click();
  await expect(page).toHaveURL(`${origin}/contact?topic=custom-print`);
  await expect(page.getByRole('heading', { name: 'Get a print estimate.', exact: true })).toBeVisible();
  await writeFile(`${folder}/results.json`, JSON.stringify({ origin, results, errors }, null, 2));
  console.log(`Hero passed ${viewports.length} viewport checks: full image, separated copy, readable heading, reachable actions and no page overflow.`);
} finally { await browser.close(); }
