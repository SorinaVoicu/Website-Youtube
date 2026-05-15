import puppeteer from 'puppeteer';
import { mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('./', import.meta.url));
const OUT_DIR = join(ROOT, 'temporary screenshots');

const url = process.argv[2] || 'http://localhost:3000';
const label = process.argv[3] || '';
const viewport = process.argv[4] || 'desktop';

const SIZES = {
  desktop: { width: 1440, height: 900 },
  tablet:  { width: 834, height: 1112 },
  mobile:  { width: 390, height: 844 },
};

const size = SIZES[viewport] || SIZES.desktop;

await mkdir(OUT_DIR, { recursive: true });

// Auto-increment: find highest existing screenshot-N-*.png
const files = await readdir(OUT_DIR).catch(() => []);
const nums = files
  .map(f => /^screenshot-(\d+)/.exec(f))
  .filter(Boolean)
  .map(m => parseInt(m[1], 10));
const next = (nums.length ? Math.max(...nums) : 0) + 1;

const suffix = label ? `-${label}` : '';
const filename = `screenshot-${next}${suffix}.png`;
const outPath = join(OUT_DIR, filename);

console.log(`→ ${url}  (${viewport} ${size.width}x${size.height})`);
console.log(`→ ${outPath}`);

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ ...size, deviceScaleFactor: 2 });
  page.on('console', msg => {
    const t = msg.type();
    if (t === 'error' || t === 'warning') console.log(`[browser ${t}]`, msg.text());
  });
  page.on('pageerror', err => console.log('[pageerror]', err.message));
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });
  // Allow webfonts to settle
  await page.evaluate(() => document.fonts ? document.fonts.ready : Promise.resolve());
  await new Promise(r => setTimeout(r, 500));

  const fullPage = !process.argv.includes('--viewport') && !process.argv.some(a => a.startsWith('--scroll='));
  const scrollArg = process.argv.find(a => a.startsWith('--scroll='));
  if (scrollArg) {
    const y = parseInt(scrollArg.split('=')[1], 10) || 0;
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y);
    await new Promise(r => setTimeout(r, 400));
  }

  await page.screenshot({
    path: outPath,
    fullPage,
  });
  console.log('✓ saved');
} catch (err) {
  console.error('✗ failed:', err.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
