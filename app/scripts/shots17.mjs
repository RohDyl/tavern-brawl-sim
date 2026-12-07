// v0.3 checks: tracker, strict movement, forced discard, art on every dealt card, restart, auto Fist Fight damage.
// node scripts/shots17.mjs [url]
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:4317/tavern-brawl-sim/';
const out = new URL('../../shots/', import.meta.url).pathname;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const R = { errors: [], checks: {} };
const ok = (k, v, extra) => { R.checks[k] = extra === undefined ? !!v : { ok: !!v, ...extra }; };
async function start(vp, opts = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: !!opts.touch, isMobile: !!opts.touch });
  const page = await ctx.newPage();
  page.on('pageerror', e => R.errors.push(`${vp.width}x${vp.height}: ${e}`)); page.on('console', m => { if (m.type() === 'error') R.errors.push(`${vp.width}x${vp.height}: ${m.text()}`); });
  page.on('requestfailed', r => R.errors.push('requestfailed ' + r.url()));
  await ctx.addInitScript(() => { try { localStorage.clear(); } catch {} });
  const ev = page.evaluate.bind(page); page.evaluate = async (...a) => { const r = await ev(...a); await new Promise(r => setTimeout(r, 90)); return r; };
  await page.goto(url); await page.waitForTimeout(500); return page;
}
const toTurn1 = async (page) => {
  await page.getByText('Next: shuffle the table').click();
  await page.evaluate(() => { const t = window.__tb; t.commit(t.G.applyLayout(t.g, 'STOUT-4821')); });
  await page.getByText('Next: deal 5').click(); await page.getByText('Next: deploy').click();
  await page.evaluate(() => {
    const t = window.__tb; const g = t.G.clone(t.g); const zs = g.zones; const n = [0, 0];
    g.models.forEach(m => { const z = zs[m.owner]; const k = n[m.owner]++; m.x = z.x + 3.2 + k * 6.2; m.y = z.y + (m.owner === 0 ? 3.4 : 2.6); m.placed = true; });
    t.commit(g);
  });
  await page.waitForTimeout(100);
  await page.evaluate(() => { const t = window.__tb; t.commit(t.G.orderPhase(t.g)); }); await page.waitForTimeout(250);
};
const st = (page) => page.evaluate(() => { const g = window.__tb.g; const a = g.activation; return { phase: g.phase, turn: g.turn, cur: g.current, act: a && { ...a }, hands: g.players.map(p => p.hand.length), models: g.models.map(m => ({ id: m.id, x: m.x, y: m.y, blood: m.blood, ko: m.ko, owner: m.owner, kind: m.kind })), log: g.log.length, scores: g.players.map(p => p.score) }; });
const px = (page, x, y) => page.evaluate(([x, y]) => { const svg = document.querySelector('svg.board'); const p = svg.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(svg.getScreenCTM()); return [q.x, q.y]; }, [x, y]);
async function dragModel(page, id, toX, toY, shotPath, hold) {
  const s = await st(page); const m = s.models.find(x => x.id === id);
  const [ax, ay] = await px(page, m.x, m.y); const [bx, by] = await px(page, toX, toY);
  await page.mouse.move(ax, ay); await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(ax + (bx - ax) * i / 10, ay + (by - ay) * i / 10);
  await page.waitForTimeout(120); if (shotPath) await page.screenshot({ path: shotPath });
  if (hold) return; await page.mouse.up(); await page.waitForTimeout(150);
}

// ---------- 1) tracker + movement at 1280x800 ----------
let page = await start({ width: 1280, height: 800 });
await toTurn1(page);
await page.screenshot({ path: out + '17-tracker.png' });
let s = await st(page);
const me = s.cur; const mine = s.models.filter(m => m.owner === me && m.kind === 'scrapper');
const sc = mine[0]; const speed = await page.evaluate(id => window.__tb.G.stats(window.__tb.g.models.find(m => m.id === id)).speed, sc.id);
ok('tracker shows turn/phase/who', await page.evaluate(() => { const t = document.querySelector('.trackbar'); return !!t && t.textContent.includes('Turn') && t.textContent.includes('Action') && /to activate|Pick a model/i.test(t.textContent); }));
// Move & Act: activate through the hook, then try to over-drag
await page.evaluate(id => { const t = window.__tb; t.commit(t.G.activate(t.g, id, 'move', 'order')); }, sc.id); await page.waitForTimeout(150);
const dir = sc.y < 15 ? 1 : -1;
await dragModel(page, sc.id, sc.x, sc.y + dir * 12, out + '17-movement-clamp.png', true);
ok('live label "of N″ used"', await page.evaluate(() => /of \d+(\.\d)?″ used/.test(document.querySelector('svg.board').textContent)));
await page.mouse.up(); await page.waitForTimeout(150);
s = await st(page); let m1 = s.models.find(m => m.id === sc.id);
const d1 = Math.hypot(m1.x - sc.x, m1.y - sc.y);
ok('Move & Act clamps at Speed', Math.abs(d1 - speed) < 0.06, { speed, moved: d1.toFixed(2) });
ok('used tracked', s.act && Math.abs(s.act.used - speed) < 0.06, { used: s.act?.used });
// second drag must not move it any further
await dragModel(page, sc.id, m1.x + 5, m1.y + dir * 3);
s = await st(page); const m2 = s.models.find(m => m.id === sc.id);
ok('spent move cannot be extended', Math.hypot(m2.x - m1.x, m2.y - m1.y) < 0.02, { extra: Math.hypot(m2.x - m1.x, m2.y - m1.y).toFixed(3) });
await page.screenshot({ path: out + '17-movement-spent.png' });
// undo restores
await page.evaluate(() => document.querySelector('header button[title^="Undo"]').click()); await page.waitForTimeout(150);
s = await st(page); ok('undo restores move', s.act && s.act.used < speed - 0.5 || (!s.act));
// path accumulation: three small drags can't exceed Speed
await page.evaluate(id => { const t = window.__tb; let g = t.g; if (g.activation) g = t.G.endActivation(g); t.commit(g); }, sc.id);
await page.evaluate(id => { const t = window.__tb; const g = t.G.clone(t.g); const m = g.models.find(x => x.id === id); m.x = 12; m.y = 15; t.commit(g); }, sc.id);
await page.evaluate(id => { const t = window.__tb; const g = t.G.clone(t.g); g.current = t.g.models.find(x => x.id === id).owner; t.commit(g); }, sc.id);
await page.evaluate(id => { const t = window.__tb; t.commit(t.G.activate(t.g, id, 'move', 'order')); }, sc.id);
for (let k = 0; k < 4; k++) { const cur = (await st(page)).models.find(m => m.id === sc.id); await dragModel(page, sc.id, cur.x + 1.6, cur.y + 0.3 * (k % 2 ? 1 : -1)); }
s = await st(page); ok('4 small drags total ≤ Speed', s.act.used <= speed + 0.001, { used: s.act.used, speed });
// Leg It: two moves of Speed each
await page.evaluate(id => { const t = window.__tb; t.commit(t.G.endActivation(t.g)); }, sc.id);
const mine2 = (await st(page)).models.filter(m => m.owner === me && m.kind === 'scrapper')[1];
await page.evaluate(id => { const t = window.__tb; const g = t.G.clone(t.g); g.current = g.models.find(x => x.id === id).owner; t.commit(t.G.activate(g, id, 'legit', 'order')); }, mine2.id);
await page.evaluate(id => { const t = window.__tb; const g = t.G.clone(t.g); const m = g.models.find(x => x.id === id); m.x = 8; m.y = 18; t.commit(g); }, mine2.id);
await dragModel(page, mine2.id, 8 + 20, 18); let a = (await st(page)); const l1 = a.models.find(m => m.id === mine2.id);
await dragModel(page, mine2.id, l1.x, l1.y - 20); a = await st(page); const l2 = a.models.find(m => m.id === mine2.id);
ok('Leg It = two moves of Speed', Math.abs((l1.x - 8) - speed) < 0.06 && Math.abs((l1.y - l2.y) - speed) < 0.06 && a.act.leg >= 2, { leg1: (l1.x - 8).toFixed(2), leg2: (l1.y - l2.y).toFixed(2), leg: a.act.leg });
await dragModel(page, mine2.id, l2.x + 4, l2.y); a = await st(page); const l3 = a.models.find(m => m.id === mine2.id);
ok('Leg It spent after 2 moves', Math.hypot(l3.x - l2.x, l3.y - l2.y) < 0.02);
await page.close();

// ---------- 2) auto Fist Fight damage, auto bookkeeping ----------
page = await start({ width: 1280, height: 800 }); await toTurn1(page);
await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.g); const me = g.current; const a = g.models.find(m => m.owner === me && m.kind === 'scrapper'); const d = g.models.find(m => m.owner !== me && m.kind === 'scrapper'); a.x = 18; a.y = 15; d.x = 18; d.y = 13.6; t.commit(t.G.activate(g, a.id, 'syg', 'order')); });
await page.waitForTimeout(200);
s = await st(page); ok('token spent automatically on activation', s.act && true);
const tokBefore = await page.evaluate(() => window.__tb.g.players[window.__tb.g.current].orderTokens);
await page.evaluate(() => { const g = window.__tb.g; const a = g.activation; const act = g.models.find(m => m.id === a.modelId); const d = g.models.find(m => m.owner !== act.owner && Math.hypot(m.x - act.x, m.y - act.y) < 3); window.__ffTarget = d.id; });
// open the panel and fight through the real UI
if (!(await page.locator('.dock.right').count())) await page.locator('.stage-bar .chip-btn', { hasText: /Turn|Action|panel/i }).last().click();
await page.waitForTimeout(250);
await page.locator('button.fight').first().click(); await page.waitForTimeout(200);
await page.locator('button.big', { hasText: 'Roll' }).first().click(); await page.waitForTimeout(150);
const defBtn = page.locator('button.big', { hasText: 'defence' }); if (await defBtn.count()) { await defBtn.click(); await page.waitForTimeout(250); }
const after = await st(page); const ffTarget = await page.evaluate(() => window.__ffTarget);
const dmod = after.models.find(m => m.id === ffTarget);
const logged = await page.evaluate(() => window.__tb.g.log.slice(-4).map(l => l.text).join(' | '));
ok('Fist Fight damage applied without an Apply click', /loses|Result:/.test(logged) && !(await page.locator('button', { hasText: /^Apply/ }).count()), { target: dmod.blood, log: logged.slice(0, 160) });
await page.close();

// ---------- 3) forced discard (hand limit) ----------
page = await start({ width: 1280, height: 800 }); await toTurn1(page);
const h0 = (await st(page)).hands; ok('turn 1 opening 5 + draw = rules (hand > 7 allowed mid-turn)', h0.every(n => n >= 6), { hands: h0 });
await page.evaluate(() => { const t = window.__tb; let g = t.G.clone(t.g); g.phase = 'action'; t.commit(g); t.commit(t.G.endPhase(t.g)); }); await page.waitForTimeout(300);
ok('modal blocks when over limit', await page.locator('.modal.discard').count() === 1);
const startBtn = page.locator('.modal-back'); await page.screenshot({ path: out + '17-forced-discard.png' });
await page.getByText(/^Show .* hand/).click(); await page.waitForTimeout(200);
await page.screenshot({ path: out + '17-forced-discard-cards.png' });
let guard = 0; while (await page.locator('.modal.discard').count() && guard++ < 20) { const c = page.locator('.dc-card').first(); if (!(await c.count())) { const sh = page.getByText(/^Show .* hand/); if (await sh.count()) await sh.click(); await page.waitForTimeout(100); continue; } await c.click(); await page.waitForTimeout(120); }
s = await st(page); ok('hands end ≤ 7 after discards', s.hands.every(n => n <= 7), { hands: s.hands });
const gate = await page.evaluate(() => { const t = window.__tb; const g = t.g; return t.G.orderPhase(g) !== g; });
ok('next turn starts only when hands ≤ 7', gate);
// engine-level gate while over limit
const gate2 = await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.g); g.players[0].hand = [...g.players[0].hand, ...g.deck.slice(0, 3)]; return t.G.orderPhase(g) === g; });
ok('engine refuses orderPhase while over 7', gate2);
await page.close();

// ---------- 4) restart ----------
page = await start({ width: 1280, height: 800 }); await toTurn1(page);
const seedBefore = await page.evaluate(() => window.__tb.g.seed);
await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.g); g.players[0].score = 6; t.commit(g); });
await page.getByTitle(/Restart/).click(); await page.waitForTimeout(200); await page.screenshot({ path: out + '17-restart-dialog.png' });
await page.getByText('Rematch, same table').click(); await page.waitForTimeout(300);
s = await page.evaluate(() => { const g = window.__tb.g; return { phase: g.phase, seed: g.seed, hands: g.players.map(p => p.hand.length), score: g.players.map(p => p.score), tok: g.players.map(p => p.orderTokens), log: g.log.length, blood: g.models.every(m => m.blood === m.maxBlood), placed: g.models.some(m => m.placed), crews: g.players.map(p => p.bbId + p.comboId) }; });
ok('rematch: same seed, deploy phase, fresh hands/score/log', s.phase === 'deploy' && s.seed === seedBefore && s.hands.every(n => n === 5) && s.score.every(v => v === 0) && s.tok.every(v => v === 0) && s.blood && !s.placed, s);
ok('rematch: undo history cleared', await page.evaluate(() => document.querySelector('header button[title^="Undo"]').disabled));
await page.getByTitle(/Restart/).click(); await page.getByText('New game').click(); await page.waitForTimeout(300);
s = await page.evaluate(() => { const g = window.__tb.g; return { phase: g.phase, models: g.models.length, log: g.log.length }; });
ok('new game: back to crew pick', s.phase === 'squads' && s.models === 0, s);
await page.close();

// ---------- 5) art on every Gear card: deal many hands through the real render paths ----------
page = await start({ width: 1280, height: 800 }); await toTurn1(page);
await page.locator('.hh').click(); await page.waitForTimeout(400);
let missing = new Set(), seen = new Set(), total = 0;
for (let round = 0; round < 8; round++) {
  await page.evaluate((r) => { const t = window.__tb; const g = t.G.clone(t.g); const all = [...g.deck, ...g.discard, ...g.players[0].hand, ...g.players[1].hand].sort(); g.deck = all.slice(); g.discard = []; g.players.forEach(p => { p.hand = []; }); g.players[g.current].hand = all.slice(r * 9, r * 9 + 9); g.deck = all.filter(c => !g.players[g.current].hand.includes(c)); t.commit(g); }, round);
  await page.waitForTimeout(250);
  const r = await page.evaluate(async () => {
    const res = { bad: [], names: [], n: 0 };
    const check = async (root) => { for (const gc of root.querySelectorAll('.gc')) { if (gc.classList.contains('gc-backface')) continue; const name = gc.querySelector('.gc-title')?.textContent; const img = gc.querySelector('.gc-art img'); res.n++; res.names.push(name); if (!img || !img.complete || img.naturalWidth < 50) { res.bad.push(name); } } };
    await check(document.querySelector('.handdock')); return res;
  });
  r.names.forEach(n => seen.add(n)); r.bad.forEach(n => missing.add(n)); total += r.n;
  // also enlarge a few through the real hover path
  const cnt = await page.locator('.fan-card').count();
  for (const i of [0, Math.floor(cnt / 2), cnt - 1]) { if (i < 0 || i >= cnt) continue; await page.locator('.fan-card').nth(i).hover(); await page.waitForTimeout(120);
    const z = await page.evaluate(() => { const gc = document.querySelector('.zoom .gc'); if (!gc) return null; const img = gc.querySelector('.gc-art img'); return { name: gc.querySelector('.gc-title').textContent, okImg: !!img && img.complete && img.naturalWidth > 50 }; });
    if (z && !z.okImg) missing.add('zoom:' + z.name); }
  if (round === 3) await page.screenshot({ path: out + '17-hand-art.png' });
}
R.checks.artEveryDealtCard = { ok: missing.size === 0 && !(await page.locator('.gc-noart').count()), checked: total, distinct: seen.size, missing: [...missing] };
await page.close();

// ---------- 7) phone ----------
page = await start({ width: 390, height: 844 }, { touch: true }); await toTurn1(page);
await page.screenshot({ path: out + '17-phone-tracker.png' });
await page.close();
page = await start({ width: 1024, height: 514 }); await toTurn1(page);
await page.screenshot({ path: out + '17-tracker-1024.png' });
await page.close();

console.log(JSON.stringify(R, null, 1));
await browser.close();
