// Mobile test page (…/mobile/): real touch emulation, a full flow from crew pick to a second turn. node scripts/shots19.mjs [baseUrl]
import { chromium, devices } from 'playwright';
const base = (process.argv[2] || 'http://127.0.0.1:4317/tavern-brawl-sim/').replace(/\/$/, '/');
const url = base + 'mobile/';
const out = new URL('../../shots/', import.meta.url).pathname;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const R = { errors: [], checks: {} };
const ok = (k, v, extra) => { R.checks[k] = extra === undefined ? !!v : { ok: !!v, ...extra }; if (!v) console.error('FAIL', k, JSON.stringify(extra ?? '')); };
async function start(vp, name = '') {
  const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: devices['Pixel 7'].userAgent });
  const page = await c.newPage();
  page.on('pageerror', e => R.errors.push(`${name}${vp.width}x${vp.height}: ${e}`)); page.on('console', m => { if (m.type() === 'error') R.errors.push(`${name}${vp.width}x${vp.height}: ${m.text()}`); });
  page.on('requestfailed', r => R.errors.push('requestfailed ' + r.url()));
  await c.addInitScript(() => { try { localStorage.clear(); } catch {} });
  const ev = page.evaluate.bind(page); page.evaluate = async (...a) => { const r = await ev(...a); await new Promise(r => setTimeout(r, 90)); return r; };
  page.cdp = await c.newCDPSession(page);
  await page.goto(url); await page.waitForTimeout(600); return page;
}
const G_ = page => page.evaluate(() => JSON.parse(JSON.stringify(window.__tb.cur())));
const M_ = (g, id) => g.models.find(m => m.id === id);
const px = (page, x, y) => page.evaluate(([x, y]) => { const svg = document.querySelector('svg.board'); const p = svg.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform((svg.querySelector('[data-world]') || svg).getScreenCTM()); return [q.x, q.y]; }, [x, y]);
const tapAt = async (page, x, y) => { const [a, b] = await px(page, x, y); await page.touchscreen.tap(a, b); await page.waitForTimeout(160); };
const tapModel = async (page, id) => { const m = M_(await G_(page), id); await tapAt(page, m.x, m.y); };
const dismissPass = async page => { for (let i = 0; i < 3; i++) { const b = page.locator('.m-pass button'); if (await b.count()) { await b.click(); await page.waitForTimeout(150); } else break; } };
async function swipe(page, x, y0, y1) {
  const c = page.cdp; await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
  for (let i = 1; i <= 8; i++) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + (y1 - y0) * i / 8 }] });
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(250);
}
async function pinch(page, cx, cy, d0, d1) {
  const c = page.cdp; const pts = d => [{ x: cx - d / 2, y: cy, id: 1 }, { x: cx + d / 2, y: cy, id: 2 }];
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(d0) });
  for (let i = 1; i <= 8; i++) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(d0 + (d1 - d0) * i / 8) });
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(250);
}
async function untilAttack(page) { for (let i = 0; i < 30; i++) { await page.waitForTimeout(150); if (await page.locator('.m-sheet.attack').count()) return true; const gh = page.locator('.m-sheet.prompt button.po.ghost'); if (await gh.count()) await gh.first().click(); } return false; }
async function drive(page, { prefer = null, max = 80 } = {}) {
  for (let i = 0; i < max; i++) {
    await page.waitForTimeout(120); await dismissPass(page);
    if (!(await page.evaluate(() => window.__tb.busy))) return;
    if (await page.locator('.modal.pick').count()) { const gh = page.locator('.modal.pick button.ghost'); if (await gh.count()) { await gh.click(); continue; } await page.locator('.modal.pick .dc-card').first().click(); await page.locator('.modal.pick button.big').click(); continue; }
    const sh = page.locator('.m-sheet.prompt');
    if (await sh.count()) {
      if (prefer) { const b = sh.locator('button.po', { hasText: prefer }); if (await b.count() && await b.first().isEnabled()) { await b.first().click(); continue; } }
      const no = sh.locator('button.po.ghost'); if (await no.count()) { await no.first().click(); continue; }
      await sh.locator('button.po:not([disabled])').first().click(); continue;
    }
    const at = page.locator('.m-sheet.attack');
    if (await at.count()) {
      if (await at.locator('.pick').count()) { await at.locator('.die:not(.dim)').first().click(); continue; }
      const main = at.locator('button.po.main'); if (await main.count()) { await main.first().click(); continue; }
      const gh = at.locator('button.po.ghost'); if (await gh.count()) { await gh.first().click(); continue; }
    }
  }
}
const scene = (page, s) => page.evaluate(s => {
  const t = window.__tb; const g = t.G.clone(t.cur());
  const tall = g.clutter.find(c => c.tall); g.clutter = [];
  if (s.tall && tall) { tall.x = s.tall[0]; tall.y = s.tall[1]; g.clutter.push(tall); }
  let park = 0;
  g.models.forEach(m => { const p = s.at[m.id]; if (p) { m.x = p[0]; m.y = p[1]; } else { m.x = 1.2 + (park % 12) * 1.5 + (m.owner ? 0 : 18); m.y = m.owner ? 1 : 29; park++; } });
  (s.hand || []).forEach(([pi, id]) => { let inst = g.deck.find(c => c.startsWith(id + '#')); if (inst) g.deck = g.deck.filter(c => c !== inst); else { for (const p of g.players) { const k = p.hand.find(c => c.startsWith(id + '#')); if (k) { p.hand = p.hand.filter(c => c !== k); inst = k; break; } } } g.players[pi].hand.push(inst); });
  if (s.strip) g.players.forEach(p => { const keep = (s.hand || []).map(h => h[1]); const ex = p.hand.filter(c => !keep.some(k => c.startsWith(k + '#'))); p.hand = p.hand.filter(c => !ex.includes(c)); g.deck.push(...ex); });
  g.current = s.cur ?? 0; g.activation = null; g.firstActDone = true; g.players.forEach(p => { p.orderTokens = 6; });
  t.commit(s.act ? t.G.activate(g, s.act[0], s.act[1], 'order') : g);
}, s);
const inView = (b, vp) => b && b.x >= -1 && b.y >= -1 && b.x + b.width <= vp.width + 1 && b.y + b.height <= vp.height + 1;

const VP = { width: 390, height: 844 };
// ===== 1) setup flow with real taps =====
let page = await start(VP);
ok('mobile page marks itself', await page.evaluate(() => !!window.__tb?.mobile));
await page.screenshot({ path: out + '19-mobile-crews.png' });
await page.locator('select[aria-label="Player 1 Big Bozza"]').selectOption('sal');
await page.locator('select[aria-label="Player 2 Big Bozza"]').selectOption('lenny');
await page.getByText('Next: shuffle the table').tap();
await page.locator('input[placeholder^="replay"]').fill('STOUT-4821'); await page.getByText('Replay', { exact: true }).tap();
ok('seed replayed', (await G_(page)).seed === 'STOUT-4821');
await page.getByText('Next: deal 5').tap(); await page.getByText('Next: deploy').tap();
// deploy by tapping: select a model chip, tap inside the zone
let g = await G_(page); const zone = g.zones[g.placer]; const first = g.models.find(m => m.owner === g.placer && !m.placed);
await page.screenshot({ path: out + '19-mobile-deploy.png' });
await page.locator('.m-chips button').first().tap();
const tx = [...Array(72)].map((_, i) => 1 + i * 0.5).find(x => g.models.filter(m => m.owner === g.placer && !m.placed).every(m => Math.abs(m.x - x) > 3.2)); const ty = zone.y + zone.h / 2;
await tapAt(page, tx, ty);
g = await G_(page); const fm = M_(g, first.id);
ok('tap-to-deploy places the model in the zone', fm.placed && Math.abs(fm.x - tx) < 0.6 && Math.abs(fm.y - ty) < 0.6, { x: fm.x, y: fm.y, tx, ty });
await page.getByText('Quick deploy the rest').tap();
await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.cur()); const n = [0, 0]; g.models.forEach(m => { const z = g.zones[m.owner]; const k = n[m.owner]++; m.x = z.x + 3.2 + k * 3.4; m.y = z.y + (m.owner === 0 ? 3.4 : 2.6); m.placed = true; }); t.commit(g); });
await page.locator('button.m-big', { hasText: 'Start Turn 1' }).tap(); await page.waitForTimeout(250);
ok('pass-the-phone screen before the first go', await page.locator('.m-pass').count() === 1);
await page.screenshot({ path: out + '19-mobile-pass.png' });
await dismissPass(page);

// ===== 2) tracker + table + tap sizes =====
await page.screenshot({ path: out + '19-mobile-tracker.png' });
const strip = await page.locator('.m-strip').boundingBox(); const stage = await page.locator('.m-stage').boundingBox(); const dock = await page.locator('.m-dock').boundingBox();
ok('tracker strip compact (≤ 110px)', strip.height <= 110, { h: strip.height });
ok('table gets most of the screen (≥ 40% of height)', stage.height >= 0.4 * VP.height, { h: stage.height, dockH: dock.height });
ok('strip shows turn, phase and whose go', /T.?1/.test(await page.locator('.m-s1').textContent()) && /Action/.test(await page.locator('.m-s1').textContent()) && /Pink Lot|Teal Lot/.test(await page.locator('.m-s2').textContent()));
const hit = await page.evaluate(() => { const c = [...document.querySelectorAll('svg.board g.mini circle[fill="transparent"]')][0]; const r = c.getBoundingClientRect(); return Math.min(r.width, r.height); });
ok('token tap areas ≥ 44 css px', hit >= 43.5, { hit });

// ===== 3) select, activate, tap-to-move (clamped) =====
await scene(page, { at: { 'p0-1': [14, 17], 'p0-2': [10, 20], 'p1-1': [26, 12] }, act: null }); await dismissPass(page);
await tapModel(page, 'p0-1'); await page.waitForTimeout(150);
ok('tap selects (activation options shown)', (await page.locator('.m-opts').count()) === 1);
await page.screenshot({ path: out + '19-mobile-activate.png' });
await page.locator('.m-opts button', { hasText: 'Move & Act' }).first().tap(); await page.waitForTimeout(200);
const sp = await page.evaluate(() => { const t = window.__tb; return t.G.stats(t.cur().models.find(m => m.id === 'p0-1')).speed; });
await tapAt(page, 14, 17 - 12); // far tap: clamped to Speed
g = await G_(page); let mm = M_(g, 'p0-1'); const moved = Math.hypot(mm.x - 14, mm.y - 17);
ok('tap-to-move is clamped to Speed', Math.abs(moved - sp) < 0.1, { moved: moved.toFixed(2), sp });
ok('movement tracked', g.activation && Math.abs(g.activation.used - sp) < 0.1);
await page.screenshot({ path: out + '19-mobile-table.png' }); await page.screenshot({ path: out + '20-mobile-move.png' });
await tapAt(page, 14, 10); g = await G_(page);
ok('spent move cannot be extended by tapping', Math.hypot(M_(g, 'p0-1').x - mm.x, M_(g, 'p0-1').y - mm.y) < 0.05);
// drag with a finger (touch) still works on a fresh activation
await scene(page, { at: { 'p0-1': [14, 17], 'p1-1': [26, 12] }, act: ['p0-1', 'move'] }); await dismissPass(page);
{ const [ax, ay] = await px(page, 14, 17), [bx, by] = await px(page, 14, 17 - 2); const c = page.cdp;
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: ax, y: ay }] }); for (let i = 1; i <= 6; i++) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: ax + (bx - ax) * i / 6, y: ay + (by - ay) * i / 6 }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(250); }
g = await G_(page); ok('finger drag moves the model', Math.abs(Math.hypot(M_(g, 'p0-1').x - 14, M_(g, 'p0-1').y - 17) - 2) < 0.3, { d: Math.hypot(M_(g, 'p0-1').x - 14, M_(g, 'p0-1').y - 17) });
// pinch zoom
const vbw = () => page.evaluate(() => +document.querySelector('svg.board').getAttribute('viewBox').split(' ')[2]);
const zoomBefore = await vbw();
const sb = await page.locator('.m-stage').boundingBox();
await pinch(page, sb.x + sb.width / 2, sb.y + sb.height / 2, 60, 200);
const zoomAfter = await vbw();
ok('pinch zooms the table', zoomAfter < zoomBefore * 0.9, { zoomBefore, zoomAfter });
// orientation: portrait table by default → world +x points down the screen
const orient = async () => { const [a, b] = [await px(page, 5, 15), await px(page, 30, 15)]; return { dx: b[0] - a[0], dy: b[1] - a[1] }; };
let o = await orient(); ok('390x844: portrait table by default (long side runs top→bottom)', o.dy > 50 && Math.abs(o.dx) < 2, o);
ok('zoom bar is off the table', (await page.locator('.zoombar').count()) === 0);
await page.locator('.m-bar button', { hasText: 'Menu' }).tap();
await page.locator('.m-seg[aria-label="Zoom"] button', { hasText: 'Fit table' }).tap(); await page.waitForTimeout(300);
o = await orient(); ok('menu: Fit table resets zoom', (await vbw()) > zoomAfter * 1.05, { w: await vbw() });
await page.locator('.m-seg[aria-label="Table orientation"] button', { hasText: 'Landscape' }).tap(); await page.waitForTimeout(300);
await page.locator('.m-menu-head button.x').tap(); await page.waitForTimeout(300);
o = await orient(); ok('menu: Table → Landscape gives the unrotated table', o.dx > 50 && Math.abs(o.dy) < 2, o);
await page.screenshot({ path: out + '20-mobile-landscape-forced.png' });
await page.locator('.m-bar button', { hasText: 'Menu' }).tap();
await page.locator('.m-seg[aria-label="Table orientation"] button', { hasText: 'Auto' }).tap();
await page.screenshot({ path: out + '20-mobile-menu.png' });
await page.locator('.m-menu-head button.x').tap(); await page.waitForTimeout(300);
o = await orient(); ok('menu: Auto returns to the portrait table', o.dy > 50 && Math.abs(o.dx) < 2, o);
// scenery tooltip must not open on a touch tap
{ const c = await page.evaluate(() => { const t = window.__tb; const g = t.cur(); const k = g.clutter[0]; return k ? [k.x, k.y] : null; });
  if (c) { await tapAt(page, c[0], c[1]); await page.waitForTimeout(700); }
  ok('tapping scenery does not open a tooltip', (await page.locator('.tooltip').count()) === 0); }
await page.screenshot({ path: out + '20-mobile-portrait-table.png' });

// ===== 4) hand sheet: swipe up, scroll, tap card, play =====
await scene(page, { tall: [20, 15], at: { 'p0-1': [12, 15], 'p1-1': [17, 18.2], 'p1-2': [13, 11], 'p1-3': [26, 15] }, hand: [[0, 'cue-ball'], [0, 'med-kit'], [0, 'knuckle-down'], [0, 'second-wind'], [0, 'bar-tray']], act: ['p0-1', 'move'], strip: true }); await dismissPass(page);
const gb = await page.locator('.m-hgrab').boundingBox();
await swipe(page, gb.x + gb.width / 2, gb.y + 12, gb.y - 160);
ok('swipe up opens the hand sheet', await page.locator('.m-sheet.hand').count() === 1);
await page.screenshot({ path: out + '19-mobile-hand.png' }); await page.screenshot({ path: out + '20-mobile-hand.png' });
const cards = page.locator('.m-card'); ok('hand cards are horizontally scrollable', await page.evaluate(() => { const e = document.querySelector('.m-cards'); return e.scrollWidth > e.clientWidth; }));
await page.evaluate(() => { document.querySelector('.m-cards').scrollLeft = 120; });
await page.locator('.m-card[aria-label="Cue Ball"]').first().scrollIntoViewIfNeeded(); await page.locator('.m-card[aria-label="Cue Ball"]').first().tap();
ok('tap enlarges the card with Play', await page.locator('.m-zoom').count() === 1 && await page.locator('.m-zoom button.m-big').isEnabled());
await page.screenshot({ path: out + '19-mobile-card-play.png' });
await page.locator('.m-zoom button.m-big').tap(); await page.waitForTimeout(400);
// targeting sheet must not hide the thrower or targets
await page.waitForSelector('.m-sheet.prompt');
await page.screenshot({ path: out + '19-mobile-targeting.png' }); await page.screenshot({ path: out + '20-mobile-targeting.png' });
{ const dockB = await page.locator('.m-dock').boundingBox(); const st = await page.locator('.m-stage').boundingBox();
  const sc = await page.evaluate(() => { const svg = document.querySelector('svg.board'); const t = window.__tb; const g = t.cur(); const ids = ['p0-1', 'p1-2']; return ids.map(id => { const m = g.models.find(x => x.id === id); const p = svg.createSVGPoint(); p.x = m.x; p.y = m.y; const q = p.matrixTransform((svg.querySelector('[data-world]') || svg).getScreenCTM()); return [q.x, q.y]; }); });
  ok('targeting: thrower and target are visible above the sheet', sc.every(([x, y]) => x > 0 && x < VP.width && y > st.y && y < dockB.y - 4), { sc, dockTop: dockB.y, stageTop: st.y });
  ok('targeting: sheet leaves ≥ 35% of the screen for the table', st.height >= 0.35 * VP.height, { h: st.height }); }
ok('targeting lists legal targets and says why the others are out', (await page.locator('.m-sheet.prompt button.po:not([disabled]):not(.ghost)').count()) >= 1 && /out of range/.test(await page.locator('.m-sheet.prompt').textContent()));
await tapModel(page, 'p1-2'); // tap the target on the table
await untilAttack(page); await page.waitForTimeout(250);
await page.screenshot({ path: out + '19-mobile-attack.png' });
ok('attack sheet shows modifiers and a thumb button', await page.locator('.m-sheet.attack button.po.main').count() >= 1);
await drive(page); g = await G_(page);
ok('ranged card resolved on mobile (card discarded, Action used)', g.discard.some(c => c.startsWith('cue-ball')) && g.activation.actionUsed);

// ===== 5) Fist Fight from the sheet + tap target; end activation; pass the phone =====
await scene(page, { at: { 'p0-1': [12, 15], 'p1-1': [13.3, 15] }, act: ['p0-1', 'move'] }); await dismissPass(page);
await page.locator('.m-sheet button.fight').first().tap(); await untilAttack(page); await drive(page);
g = await G_(page); ok('Fist Fight resolved from the activation sheet', /Fist Fight/.test(g.log.map(l => l.text).join(' ')) && g.activation.actionUsed);
await page.locator('button.m-big', { hasText: 'End activation' }).tap(); await page.waitForTimeout(300);
ok('pass-the-phone between players', await page.locator('.m-pass').count() === 1 && /Teal Lot|Pink Lot/.test(await page.locator('.m-pass h2').textContent()));
await dismissPass(page);
g = await G_(page); ok('other player is up', g.current === 1 && !g.activation);

// ===== 6) menu =====
await page.locator('.m-bar button[aria-label="Menu"]').tap(); await page.waitForTimeout(250);
await page.screenshot({ path: out + '19-mobile-menu.png' });
ok('menu holds Fix, restart, pass toggle', /Fix mode/.test(await page.locator('.m-menu').textContent()) && /Restart/.test(await page.locator('.m-menu').textContent()) && /Pass-the-phone/.test(await page.locator('.m-menu').textContent()));
await page.locator('.m-menu-list button', { hasText: '🛠 Fix mode' }).tap(); await page.locator('.m-menu-head button', { hasText: 'Crews' }).tap(); await page.waitForTimeout(200);
ok('Fix mode shows the manual adjusters', await page.locator('.m-menu .mats.manual').count() === 1);
await page.screenshot({ path: out + '19-mobile-crews-fix.png' });
await page.locator('.m-menu-head button', { hasText: 'Menu' }).tap(); await page.locator('.m-menu-list button', { hasText: '🛠 Fix mode' }).tap();
await page.locator('.m-menu button', { hasText: 'Restart' }).tap(); await page.waitForTimeout(200);
ok('restart dialog from the menu', await page.getByText('Rematch, same table').count() === 1);
await page.screenshot({ path: out + '19-mobile-restart.png' });
await page.getByText('Rematch, same table').tap(); await page.waitForTimeout(300);
g = await G_(page); ok('rematch returns to deployment', g.phase === 'deploy' && g.players.every(p => p.score === 0));

// ===== 7) a complete mini game on the phone: to the end of Turn 4 =====
await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.cur()); const n = [0, 0]; g.models.forEach(m => { const z = g.zones[m.owner]; const k = n[m.owner]++; m.x = z.x + 3.2 + k * 3.4; m.y = z.y + (m.owner === 0 ? 3.4 : 2.6); m.placed = true; }); t.commit(g); });
await page.locator('button.m-big', { hasText: 'Start Turn 1' }).tap(); await dismissPass(page);
for (let turn = 1; turn <= 4; turn++) {
  for (let k = 0; k < 40; k++) {
    await dismissPass(page); g = await G_(page);
    if (g.phase !== 'action') break;
    const passBtn = page.locator('.m-sheet button', { hasText: /^Pass$/ });
    if (await passBtn.count()) { await passBtn.first().tap({ timeout: 3000 }).catch(() => {}); } else break;
    await page.waitForTimeout(80);
  }
  g = await G_(page);
  if (g.phase === 'end') {
    let guard = 0; while (await page.locator('.modal.discard').count() && guard++ < 20) { const sh = page.getByText(/^Show .* hand/); if (await sh.count()) await sh.tap(); const c = page.locator('.dc-card').first(); if (await c.count()) await c.tap(); await page.waitForTimeout(100); }
    if (turn < 4) { await page.locator('button.m-big', { hasText: /Start Turn/ }).tap(); await page.waitForTimeout(250); await dismissPass(page);
      // bidding from Turn 2
      for (let b = 0; b < 3 && (await G_(page)).phase === 'bid'; b++) { await dismissPass(page); if (turn === 1 && b === 0) { await page.locator('button.m-big', { hasText: 'Choose a card' }).tap(); await page.waitForSelector('.modal.pick'); await page.screenshot({ path: out + '19-mobile-bid.png' }); await page.locator('.modal.pick .dc-card').first().tap(); await page.locator('.modal.pick button.big').tap(); ok('bidding via the card picker works', true); } else await page.locator('button', { hasText: /^Bid nothing$/ }).tap(); await page.waitForTimeout(250); }
    }
  }
}
g = await G_(page);
ok('full game flow reaches Last Orders', g.phase === 'over' || g.turn === 4, { phase: g.phase, turn: g.turn });
await page.screenshot({ path: out + '19-mobile-end.png' });
await page.close();

// ===== 8) other sizes: 360x780 and landscape =====
for (const vp of [{ width: 360, height: 780 }, { width: 844, height: 390 }]) {
  const nm = `${vp.width}x${vp.height}`;
  page = await start(vp, nm + ' ');
  await page.getByText('Next: shuffle the table').tap(); await page.getByText('Next: deal 5').tap(); await page.getByText('Next: deploy').tap();
  await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.cur()); const n = [0, 0]; g.models.forEach(m => { const z = g.zones[m.owner]; const k = n[m.owner]++; m.x = z.x + 3.2 + k * 3.4; m.y = z.y + (m.owner === 0 ? 3.4 : 2.6); m.placed = true; }); t.commit(g); });
  await page.locator('button.m-big', { hasText: 'Start Turn 1' }).tap(); await dismissPass(page);
  await scene(page, { tall: [20, 15], at: { 'p0-1': [12, 15], 'p1-1': [17, 18.2], 'p1-2': [13, 11] }, hand: [[0, 'cue-ball'], [0, 'med-kit']], act: ['p0-1', 'move'], strip: true }); await dismissPass(page);
  await page.screenshot({ path: out + `19-mobile-${nm}-table.png` });
  const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.documentElement.scrollHeight <= innerHeight + 1);
  const bar = await page.locator('.m-bar').boundingBox(); const stg = await page.locator('.m-stage').boundingBox();
  ok(`${nm}: nothing overflows, bar on screen, table ≥ ${vp.width > vp.height ? 50 : 35}% of height`, noOverflow && inView(bar, vp) && stg.height >= (vp.width > vp.height ? 0.5 : 0.35) * vp.height, { bar, stage: stg });
  await page.locator('.m-bar button[aria-label="Hand"]').tap(); await page.waitForTimeout(250);
  await page.screenshot({ path: out + `19-mobile-${nm}-hand.png` });
  await page.locator('.m-bar button[aria-label="Hand"]').tap();
  await page.evaluate(() => { const t = window.__tb; const inst = t.cur().players[0].hand.find(c => c.startsWith('cue-ball#')); t.run(c => t.playGear(c, 0, inst)); });
  await page.waitForSelector('.m-sheet.prompt'); await page.waitForTimeout(350);
  await page.screenshot({ path: out + `19-mobile-${nm}-targeting.png` });
  const dk = await page.locator('.m-dock').boundingBox(); const stg2 = await page.locator('.m-stage').boundingBox();
  const vis = await page.evaluate(() => { const svg = document.querySelector('svg.board'); const t = window.__tb; return ['p0-1', 'p1-2'].map(id => { const m = t.cur().models.find(x => x.id === id); const p = svg.createSVGPoint(); p.x = m.x; p.y = m.y; const q = p.matrixTransform((svg.querySelector('[data-world]') || svg).getScreenCTM()); return [q.x, q.y]; }); });
  ok(`${nm}: no scenery tooltip over the targeting sheet`, (await page.locator('.tooltip').count()) === 0);
  ok(`${nm}: targeting keeps thrower and target in view`, vis.every(([x, y]) => x > stg2.x && x < stg2.x + stg2.width && y > stg2.y && y < stg2.y + stg2.height), { vis, stg2, dk });
  await drive(page);
  await page.close();
}
await browser.close();
const fails = Object.entries(R.checks).filter(([, v]) => !(v === true || v?.ok)).map(([k]) => k);
console.log(JSON.stringify({ ok: !fails.length && !R.errors.length, fails, errors: R.errors, n: Object.keys(R.checks).length, checks: R.checks }, null, 1));
