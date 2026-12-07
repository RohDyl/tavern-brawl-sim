// node scripts/live-check.mjs [url]  — loads the live Pages site, reports console/network errors, screenshots.
import { chromium } from 'playwright';
const url = process.argv[2] || 'https://rohdyl.github.io/tavern-brawl-sim/';
const out = new URL('../../shots/', import.meta.url).pathname;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const res = {};
for (const [name, vp] of [['live-pages', { width: 1680, height: 1000 }], ['live-pages-phone', { width: 390, height: 844 }]]) {
  const p = await b.newPage({ viewport: vp });
  const errors = [], bad = [];
  p.on('pageerror', e => errors.push(String(e))); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
  if (name === 'live-pages') {
    await p.getByText('Next: shuffle the table').click();
    await p.getByText('Next: deal 5').click().catch(() => {});
  }
  await p.screenshot({ path: out + name + '.png' });
  const fonts = await p.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family));
  res[name] = { title: await p.title(), errors, bad, fontsLoaded: [...new Set(fonts)] };
  await p.close();
}
// full flow on desktop: gallery shows art loads
const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
const e2 = []; p.on('pageerror', e => e2.push(String(e))); p.on('console', m => { if (m.type() === 'error') e2.push(m.text()); });
await p.goto(url + '?cards', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
res.gallery = { cards: await p.locator('.gallery-item').count(), brokenImages: await p.evaluate(() => [...document.images].filter(i => !i.naturalWidth).length), errors: e2 };
console.log(JSON.stringify(res, null, 1)); await b.close();
