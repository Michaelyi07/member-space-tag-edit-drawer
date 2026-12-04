// Playwright screenshot harness. Requires: node_modules installed, a chromium
// build available to playwright-core (PLAYWRIGHT_BROWSERS_PATH default cache),
// and `npm run build` + `npm run preview` running OR set BASE_URL env.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const OUT_DIR = resolve('screenshots');

const SHOTS = [
  { file: '01-create-code-editable.png', url: '/?mode=create', settle: 800 },
  { file: '02-active-code-locked.png', url: '/?mode=edit-active', settle: 1200 },
  { file: '03-alias-cap-15.png', url: '/?mode=alias-cap', settle: 1200 },
  { file: '04-prompt-review.png', url: '/?mode=prompt-review', settle: 2500 },
  { file: '05-prompt-active.png', url: '/?mode=prompt-active', settle: 2500 },
];

mkdirSync(OUT_DIR, { recursive: true });

const executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

for (const shot of SHOTS) {
  await page.goto(`${BASE_URL}${shot.url}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(shot.settle);
  await page.screenshot({ path: `${OUT_DIR}/${shot.file}`, fullPage: true });
  console.log(`saved ${shot.file}`);
}

await browser.close();
