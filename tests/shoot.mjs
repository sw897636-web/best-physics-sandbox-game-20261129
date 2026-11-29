// Capture the 4 staged screenshots (?shot= scenes) at 1280x900 viewport so the
// toolbar + canvas are visible. Saves JPEGs under screenshots/ (<=256 KiB each).
// Dev-only: needs a local Chromium for playwright-core (system install, not
// vendored) and the dev server running on localhost:8080.
import { chromium } from 'playwright-core';
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const shots = ['cover', 'collapse', 'bridge', 'challenge'];
const outDir = fileURLToPath(new URL('../screenshots', import.meta.url));
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on('console', m => { if (m.type() === 'error') console.log('PAGE ERROR:', m.text()); });
page.on('pageerror', e => console.log('PAGE EXCEPTION:', e.message));
for (const name of shots) {
  await page.goto(`http://localhost:8080/?shot=${name}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200); // let the staged scene render + particles settle
  const file = join(outDir, `${name}.jpg`);
  await page.screenshot({ path: file, type: 'jpeg', quality: 82 });
  const kb = (statSync(file).size / 1024).toFixed(1);
  console.log(`${name}.jpg: ${kb} KiB ${statSync(file).size <= 262144 ? 'OK' : 'OVER 256 KiB'}`);
}
await browser.close();
console.log('done');
