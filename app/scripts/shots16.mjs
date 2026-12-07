// Layout / zoom / hand-dock / token screenshots + checks: node scripts/shots16.mjs [url]
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:4317/tavern-brawl-sim/';
const out = new URL('../../shots/', import.meta.url).pathname;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const results = { errors: [], checks: {} };
const rect = (el) => el.getBoundingClientRect().toJSON();

async function start(vp, opts = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: opts.dpr || 1, hasTouch: !!opts.touch, isMobile: !!opts.touch });
  const page = await ctx.newPage();
  page.on('pageerror', e => results.errors.push(`${vp.width}x${vp.height}: ${e}`)); page.on('console', m => { if (m.type() === 'error') results.errors.push(`${vp.width}x${vp.height}: ${m.text()}`); });
  await page.goto(url); await page.waitForTimeout(500);
  return page;
}
async function toTurn1(page) {
  await page.getByText('Next: shuffle the table').click();
  await page.evaluate(() => { const t = window.__tb; t.commit(t.G.applyLayout(t.g, 'STOUT-4821')); });
  await page.getByText('Next: deal 5').click(); await page.getByText('Next: deploy').click();
  // deploy a believable line-up via the test hook, then start turn 1
  await page.evaluate(() => {
    const t = window.__tb; const g = t.G.clone(t.g);
    const zs = g.zones; const n = [0, 0];
    g.models.forEach(m => { const z = zs[m.owner]; const k = n[m.owner]++; m.x = z.x + 3.2 + k * 6.2; m.y = z.y + (m.owner === 0 ? 3.4 : 2.6) + (k % 2 ? 0.2 : -0.1); m.placed = true; });
    t.G.log(g, '(test) models placed'); t.commit(g);
  });
  await page.waitForTimeout(150);
  await page.evaluate(() => { const t = window.__tb; t.commit(t.G.orderPhase(t.g)); });
  await page.waitForTimeout(300);
}
// the whole 36x30 table (+ rulers) must be inside the board area and not covered by chrome
async function fullBoardCheck(page, name) {
  const r = await page.evaluate(() => {
    const svg = document.querySelector('svg.board'); const ctm = svg.getScreenCTM();
    const map = (x, y) => { const p = svg.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(ctm); return [q.x, q.y]; };
    const [x0, y0] = map(0, 0), [x1, y1] = map(36, 30);
    const stage = document.querySelector('.stage').getBoundingClientRect(); const bar = document.querySelector('.handdock').getBoundingClientRect();
    const docks = [...document.querySelectorAll('.dock')].map(d => d.getBoundingClientRect().toJSON());
    const overlapDocks = docks.map(d => Math.max(0, Math.min(x1, d.right) - Math.max(x0, d.left)) * Math.max(0, Math.min(y1, d.bottom) - Math.max(y0, d.top)));
    return { table: [x0, y0, x1, y1].map(Math.round), stage: [stage.left, stage.top, stage.right, stage.bottom].map(Math.round), barTop: Math.round(bar.top), overlapDocks, ppi: ((x1 - x0) / 36).toFixed(1) };
  });
  const ok = r.table[0] >= r.stage[0] - 1 && r.table[1] >= r.stage[1] - 1 && r.table[2] <= r.stage[2] + 1 && r.table[3] <= r.stage[3] + 1 && r.table[3] <= r.barTop + 1 && r.overlapDocks.every(a => a === 0);
  results.checks[name] = { ok, ...r }; return ok;
}

// ---- 1024x514 laptop: full board, hand collapsed -------------------------------------------
let page = await start({ width: 1024, height: 514 });
await page.screenshot({ path: out + '16-setup-1024.png' });
await toTurn1(page);
await fullBoardCheck(page, '1024x514 turn1 (default)');
await page.screenshot({ path: out + '16-full-board.png' });
await page.screenshot({ path: out + '16-hand-collapsed.png' });
// open the hand by tap, hover a card, screenshot, then tuck away
await page.locator('.hh').click(); await page.waitForTimeout(450);
await page.locator('.fan-card').nth(3).hover(); await page.waitForTimeout(350);
await page.screenshot({ path: out + '16-hand-open-1024.png' });
await page.mouse.move(960, 90); await page.waitForTimeout(450);
results.checks.zoomClosedAfterLeave = (await page.locator('.zoom').count()) === 0;
await page.locator('.hh').click(); await page.waitForTimeout(450);
results.checks.handTucked = await page.evaluate(() => document.querySelector('.handdock').getBoundingClientRect().top >= innerHeight - 40);
results.checks.handRemembered = await page.evaluate(() => localStorage.getItem('tb.hand'));
// drag handle up opens, drag down closes
const hb = await page.locator('.hh').boundingBox();
await page.mouse.move(hb.x + 30, hb.y + 12); await page.mouse.down(); await page.mouse.move(hb.x + 30, hb.y - 60, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(400);
results.checks.dragUpOpens = await page.evaluate(() => document.querySelector('.handdock').classList.contains('open'));
const hb2 = await page.locator('.hh').boundingBox();
await page.mouse.move(hb2.x + 30, hb2.y + 12); await page.mouse.down(); await page.mouse.move(hb2.x + 30, hb2.y + 70, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(400);
results.checks.dragDownCloses = await page.evaluate(() => !document.querySelector('.handdock').classList.contains('open'));

// ---- zoom / pan (wheel centred on cursor, drag pan, fit) ----------------------------------------
const vbOf = () => page.evaluate(() => document.querySelector('svg.board').getAttribute('viewBox').split(' ').map(Number));
const fit0 = await vbOf();
for (let i = 0; i < 3; i++) { await page.mouse.move(500, 250); await page.mouse.wheel(0, -240); await page.waitForTimeout(40); }
await page.waitForTimeout(150);
const before = await vbOf();
const bb = await page.locator('svg.board').boundingBox();
const cx = bb.x + bb.width * 0.3, cy = bb.y + bb.height * 0.4;
const localAt = (vb, px, py) => [vb[0] + (px - bb.x) / bb.width * vb[2], vb[1] + (py - bb.y) / bb.height * vb[3]];
const lb = localAt(before, cx, cy);
await page.mouse.move(cx, cy); for (let i = 0; i < 2; i++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(30); }
await page.waitForTimeout(150);
const after = await vbOf(); const la = localAt(after, cx, cy);
results.checks.wheelZoomCentred = { ok: after[2] < before[2] * 0.6 && Math.hypot(la[0] - lb[0], la[1] - lb[1]) < 0.3, zoomX: (before[2] / after[2]).toFixed(2), drift: Math.hypot(la[0] - lb[0], la[1] - lb[1]).toFixed(3) };
// pan by dragging empty table
const empty = await page.evaluate(() => { const svg = document.querySelector('svg.board'); const r = svg.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
await page.mouse.move(empty[0], empty[1]); await page.mouse.down(); await page.mouse.move(empty[0] + 120, empty[1] + 50, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(100);
const panned = await vbOf();
results.checks.dragPans = Math.abs(panned[0] - after[0]) > 0.5;
await page.screenshot({ path: out + '16-zoomed.png' });
// model drag + measuring still right while zoomed: drag the active model with a known screen→inch scale
await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.g); const me = g.current; const m = g.models.filter(x => x.owner === me)[1]; m.x = 18; m.y = 24; t.commit(g); });
await page.getByText('Fit table').click(); await page.waitForTimeout(150);
const fitVb = await vbOf(); results.checks.fitRestores = Math.abs(fitVb[2] - fit0[2]) < 0.2;
await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.g); g.models.forEach(m => { m.x = m.x; }); t.commit(g); });
// zoom in with the + button then measure with the tape: 10 inches on the table must read 10.0
await page.getByTitle('Zoom in').click(); await page.getByTitle('Zoom in').click(); await page.waitForTimeout(200);
await page.getByTitle(/Tape measure/).click();
const vb3 = await vbOf(); const bb3 = await page.locator('svg.board').boundingBox();
const toPx = (x, y) => [bb3.x + (x - vb3[0]) / vb3[2] * bb3.width, bb3.y + (y - vb3[1]) / vb3[3] * bb3.height];
const a = toPx(vb3[0] + vb3[2] * 0.3, vb3[1] + vb3[3] * 0.5), b = toPx(vb3[0] + vb3[2] * 0.3 + 10, vb3[1] + vb3[3] * 0.5);
await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 6 });
const tapeTxt = await page.evaluate(() => [...document.querySelectorAll('svg.board text')].map(t => t.textContent).filter(t => /″/.test(t) && !/^\d+″$/.test(t)).pop());
await page.mouse.up(); results.checks.tapeReads10AtZoom = { ok: /^10\.0″/.test(tapeTxt || ''), text: tapeTxt };
await page.getByTitle(/Tape measure/).click();
await page.context().close();

// ---- 1280x800 --------------------------------------------------------------------------
page = await start({ width: 1280, height: 800 }); await toTurn1(page);
await fullBoardCheck(page, '1280x800 turn1 (default)'); await page.screenshot({ path: out + '16-full-board-1280.png' });
await page.locator('.hh').click(); await page.waitForTimeout(450);
await page.locator('.fan-card').nth(2).hover(); await page.waitForTimeout(350);
await page.screenshot({ path: out + '16-hand-open-1280.png' });
await page.context().close();

// ---- models close-up (zoomed, a fist fight pair, one bloodied, one KO) -------------------------
page = await start({ width: 1280, height: 800 }, { dpr: 2 }); await toTurn1(page);
await page.evaluate(() => {
  const t = window.__tb; const g = t.G.clone(t.g); const [a, b] = [g.models.filter(m => m.owner === 0), g.models.filter(m => m.owner === 1)];
  const put = (m, x, y) => { m.x = x; m.y = y; };
  put(a[0], 15, 17); put(a[1], 19.5, 17.2); put(a[2], 15.4, 20.2); put(a[3], 21, 20); if (a[4]) put(a[4], 12.4, 19.6);
  put(b[0], 15.6, 13.6); put(b[1], 19.2, 13.9); put(b[2], 22.4, 12.6); put(b[3], 12.5, 12.8); if (b[4]) put(b[4], 17, 10.8);
  a[2].blood = Math.max(1, Math.floor(a[2].maxBlood / 2)); b[1].blood = Math.max(1, Math.floor(b[1].maxBlood / 2));
  if (b[4]) { b[4].ko = true; b[4].blood = 0; }
  a[1].orderActs = 1; t.commit(g);
});
await page.waitForTimeout(200);
await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.g); t.commit(t.G.activate ? g : g); });
// zoom to the cluster
const cp = await page.evaluate(() => { const svg = document.querySelector('svg.board'); const p = svg.createSVGPoint(); p.x = 17.6; p.y = 15.6; const q = p.matrixTransform(svg.getScreenCTM()); return [q.x, q.y]; });
await page.mouse.move(cp[0], cp[1]); for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, -260); await page.waitForTimeout(40); }
await page.waitForTimeout(250);
await page.screenshot({ path: out + '16-models.png' });
await page.context().close();

// ---- phone portrait + landscape ------------------------------------------------------------
page = await start({ width: 390, height: 844 }, { touch: true, dpr: 2 }); await toTurn1(page);
await fullBoardCheck(page, '390x844 turn1 (default)');
await page.screenshot({ path: out + '16-phone.png' });
await page.locator('.hh').tap(); await page.waitForTimeout(450);
await page.locator('.fan-card').nth(2).tap({ position: { x: 6, y: 60 }, force: true }); await page.waitForTimeout(400);
await page.screenshot({ path: out + '16-phone-hand.png' });
await page.context().close();
page = await start({ width: 844, height: 390 }, { touch: true, dpr: 2 }); await toTurn1(page);
await fullBoardCheck(page, '844x390 landscape turn1 (default)');
await page.screenshot({ path: out + '16-phone-landscape.png' });
await page.context().close();

console.log(JSON.stringify(results, null, 1));
await browser.close();
