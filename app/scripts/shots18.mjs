// v0.4 checks: ranged + LoS, Gear card effects with targeting, pushes, BB Actives / DAs / Signatures, path checks, undo.
// node scripts/shots18.mjs [url]
import { chromium } from 'playwright';
import { drive } from './drive.mjs';
const url = process.argv[2] || 'http://127.0.0.1:4317/tavern-brawl-sim/';
const out = new URL('../../shots/', import.meta.url).pathname;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const R = { errors: [], checks: {} };
const ok = (k, v, extra) => { R.checks[k] = extra === undefined ? !!v : { ok: !!v, ...extra }; if (!v) console.error('FAIL', k, JSON.stringify(extra ?? '')); };
async function start(vp, opts = {}) {
  const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: !!opts.touch, isMobile: !!opts.touch });
  const page = await c.newPage();
  page.on('pageerror', e => R.errors.push(`${vp.width}x${vp.height}: ${e}`)); page.on('console', m => { if (m.type() === 'error') R.errors.push(`${vp.width}x${vp.height}: ${m.text()}`); });
  page.on('requestfailed', r => R.errors.push('requestfailed ' + r.url()));
  await c.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('tb.right', '1'); } catch {} });
  const ev = page.evaluate.bind(page); page.evaluate = async (...a) => { const r = await ev(...a); await new Promise(r => setTimeout(r, 90)); return r; };
  await page.goto(url); await page.waitForTimeout(500); return page;
}
/** Crews (bb ids) → straight to Turn 1, Action Phase, player 0 to act. */
async function game(vp, bbs = ['sal', 'malone'], opts) {
  const page = await start(vp, opts);
  await page.evaluate(b => { const t = window.__tb; const g = t.G.clone(t.g); g.players.forEach((p, i) => { p.bbId = b[i]; }); t.commit(g); }, bbs);
  await page.getByText('Next: shuffle the table').click();
  await page.evaluate(() => { const t = window.__tb; t.commit(t.G.applyLayout(t.g, 'STOUT-4821')); });
  await page.getByText('Next: deal 5').click(); await page.getByText('Next: deploy').click();
  await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.g); const n = [0, 0]; g.models.forEach(m => { const z = g.zones[m.owner]; const k = n[m.owner]++; m.x = z.x + 3.2 + k * 6.2; m.y = z.y + (m.owner === 0 ? 3.4 : 2.6); m.placed = true; }); t.commit(g); });
  await page.evaluate(() => { const t = window.__tb; t.commit(t.G.orderPhase(t.g)); });
  await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.g); g.current = 0; g.players.forEach(p => { p.orderTokens = 6; }); t.commit(g); });
  return page;
}
/** Lay out a test scene: one tall Clutter piece (or none), named models at spots, everyone else parked in the corners. */
const scene = (page, s) => page.evaluate(s => {
  const t = window.__tb; const g = t.G.clone(t.g);
  const tall = g.clutter.find(c => c.tall); g.clutter = [];
  if (s.tall && tall) { tall.x = s.tall[0]; tall.y = s.tall[1]; g.clutter.push(tall); }
  let park = 0;
  g.models.forEach(m => { const p = s.at[m.id]; if (p) { m.x = p[0]; m.y = p[1]; } else { m.x = 1.2 + (park % 12) * 1.5 + (m.owner ? 0 : 18); m.y = m.owner ? 1 : 29; park++; } });
  g.models.forEach(m => { if (s.blood && s.blood[m.id] !== undefined) m.blood = s.blood[m.id]; });
  (s.hand || []).forEach(([pi, id]) => { let inst = g.deck.find(c => c.startsWith(id + '#')); if (inst) g.deck = g.deck.filter(c => c !== inst); else { for (const p of g.players) { const k = p.hand.find(c => c.startsWith(id + '#')); if (k) { p.hand = p.hand.filter(c => c !== k); inst = k; break; } } if (!inst) { inst = g.discard.find(c => c.startsWith(id + '#')); g.discard = g.discard.filter(c => c !== inst); } } g.players[pi].hand.push(inst); });
  if (s.strip) g.players.forEach(p => { const keep = (s.hand || []).filter(h => true).map(h => h[1]); const ex = p.hand.filter(c => !keep.some(k => c.startsWith(k + '#'))); p.hand = p.hand.filter(c => !ex.includes(c)); g.deck.push(...ex); });
  g.current = s.cur ?? 0; g.activation = null; g.firstActDone = !!s.firstActDone;
  t.commit(s.act ? t.G.activate(g, s.act[0], s.act[1], 'order') : g);
}, s);
const G_ = page => page.evaluate(() => { const g = window.__tb.cur(); return JSON.parse(JSON.stringify(g)); });
const M_ = (g, id) => g.models.find(m => m.id === id);
const px = (page, x, y) => page.evaluate(([x, y]) => { const svg = document.querySelector('svg.board'); const p = svg.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(svg.getScreenCTM()); return [q.x, q.y]; }, [x, y]);
async function dragTo(page, id, x, y) {
  const g = await G_(page); const m = M_(g, id); const [ax, ay] = await px(page, m.x, m.y); const [bx, by] = await px(page, x, y);
  await page.mouse.move(ax, ay); await page.mouse.down(); for (let i = 1; i <= 12; i++) await page.mouse.move(ax + (bx - ax) * i / 12, ay + (by - ay) * i / 12);
  await page.waitForTimeout(80); await page.mouse.up(); await page.waitForTimeout(160);
}
const play = (page, pi, id) => page.evaluate(([pi, id]) => { const t = window.__tb; const inst = t.cur().players[pi].hand.find(c => c.startsWith(id + '#')); t.run(c => t.playGear(c, pi, inst)); }, [pi, id]);
const why = (page, pi, id) => page.evaluate(([pi, id]) => { const t = window.__tb; const g = t.cur(); const inst = g.players[pi].hand.find(c => c.startsWith(id + '#')); return t.whyNot(g, pi, inst); }, [pi, id]);
const logTail = async (page, n = 8) => (await G_(page)).log.slice(-n).map(l => l.text).join(' | ');
const pickTarget = async (page, id) => { await page.waitForSelector('.pbar'); const name = M_(await G_(page), id).name; await page.locator('.pbar button.po', { hasText: name }).first().click(); };
const waitBar = page => page.waitForSelector('.pbar', { timeout: 4000 });

const VP = { width: 1280, height: 800 };
// ids: p0-0 = P0 BB, p0-1.. crew; p1-0 = P1 BB
// ---------- 1) ranged + LoS + range + engagement ----------
let page = await game(VP);
await scene(page, { tall: [18, 15], at: { 'p0-1': [12, 15], 'p1-1': [17, 17.2], 'p1-2': [13, 11], 'p1-3': [24, 15] }, hand: [[0, 'cue-ball']], act: ['p0-1', 'move'], strip: true });
let g = await G_(page);
ok('LoS blocked by tall Clutter', await page.evaluate(() => { const t = window.__tb; const g = t.cur(); return !!t.E.losBlocker(g, g.models.find(m => m.id === 'p0-1'), g.models.find(m => m.id === 'p1-3')); }));
ok('LoS clear in the open', await page.evaluate(() => { const t = window.__tb; const g = t.cur(); return !t.E.losBlocker(g, g.models.find(m => m.id === 'p0-1'), g.models.find(m => m.id === 'p1-2')); }));
ok('Cue Ball playable (one legal target)', (await why(page, 0, 'cue-ball')) === null);
await play(page, 0, 'cue-ball'); await waitBar(page);
const pickTxt = await page.locator('.pbar').textContent();
ok('targeting lists only the legal target', (await page.locator('.pbar button.po:not([disabled]):not(.ghost)').count()) === 1 && /line of sight/.test(pickTxt) && /out of range/.test(pickTxt), { txt: pickTxt.slice(0, 300) });
ok('range ring + LoS lines drawn', await page.locator('svg.board .overlay circle').count() === 1 && await page.locator('svg.board .overlay line').count() >= 3);
await page.screenshot({ path: out + '18-ranged-los.png' });
await pickTarget(page, 'p1-2'); await drive(page);
g = await G_(page);
ok('Cue Ball resolved: card discarded, 1 die rolled, Action used', !g.players[0].hand.some(c => c.startsWith('cue-ball')) && g.discard.some(c => c.startsWith('cue-ball')) && g.activation.actionUsed && /rolls 1 vs/.test(await logTail(page, 10)), { log: await logTail(page, 6) });
// engaged: target engaged with the thrower is not allowed; ranged while engaged provokes Retaliation
await scene(page, { at: { 'p0-1': [12, 15], 'p1-1': [13.3, 15], 'p1-2': [14, 12] }, hand: [[0, 'pickled-egg-jar']], act: ['p0-1', 'move'], strip: true });
await play(page, 0, 'pickled-egg-jar'); await waitBar(page);
const engTxt = await page.locator('.pbar').textContent();
ok('engaged enemy is not a legal ranged target', /engaged/.test(engTxt), { txt: engTxt.slice(0, 200) });
await pickTarget(page, 'p1-2'); await drive(page);
ok('ranged while engaged → Retaliation first', /Retaliation/.test(await logTail(page, 20)));
// no target at all
await scene(page, { tall: [18, 15], at: { 'p0-1': [12, 15], 'p1-1': [24, 15] }, hand: [[0, 'dart']], act: ['p0-1', 'move'], strip: true });
ok('no legal target → card cannot be played (reason shown)', /line of sight/.test((await why(page, 0, 'dart')) || ''), { why: await why(page, 0, 'dart') });
await page.close();

// ---------- 2) buff / Free cards, targeting, heals, draws, fx in the attack ----------
page = await game(VP);
await scene(page, { at: { 'p0-1': [12, 15], 'p0-2': [12, 17], 'p1-1': [13.3, 15] }, blood: { 'p0-2': 1 }, hand: [[0, 'knuckle-down'], [0, 'med-kit'], [0, 'second-wind'], [0, 'hold-the-line']], act: ['p0-1', 'move'], strip: true });
await play(page, 0, 'knuckle-down'); await drive(page);
g = await G_(page);
ok('Knuckle Down → +1 (Brute +2) attack die on the next FF; buff slot used', M_(g, 'p0-1').fx.some(f => f.src === 'Knuckle Down' && f.n === (M_(g, 'p0-1').kind === 'brute' ? 2 : 1)) && g.activation.buffUsed);
ok('second buff blocked (one per activation)', /buff/.test((await why(page, 0, 'second-wind')) || ''));
await page.evaluate(() => { const t = window.__tb; t.run(c => t.fistFight(c, 'p1-1')); });
for (let k = 0; k < 20 && !(await page.locator('.step.attack button.po.main').count()); k++) { if (await page.locator('.pbar button.po.ghost').count()) await page.locator('.pbar button.po.ghost').first().click(); await page.waitForTimeout(150); }
const mods = await page.locator('.step.attack .mods').textContent();
ok('attack panel lists Knuckle Down', /Knuckle Down/.test(mods), { mods });
await page.mouse.move(5, 790); await page.waitForTimeout(150); await page.screenshot({ path: out + '18-attack-panel.png' });
await drive(page);
g = await G_(page);
ok('Knuckle Down consumed after the FF', !M_(g, 'p0-1').fx.some(f => f.src === 'Knuckle Down'));
// Med Kit on the hurt friend (Order) in a fresh activation
await page.evaluate(() => { const t = window.__tb; t.commit(t.G.endActivation(t.cur())); });
await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.cur()); g.current = 0; t.commit(t.G.activate(g, 'p0-2', 'move', 'order')); });
await play(page, 0, 'med-kit'); await waitBar(page);
await page.screenshot({ path: out + '18-card-targeting.png' });
await pickTarget(page, 'p0-2'); await drive(page);
g = await G_(page);
ok('Med Kit heals +3 (capped at max)', M_(g, 'p0-2').blood === Math.min(4, M_(g, 'p0-2').maxBlood), { blood: M_(g, 'p0-2').blood });
const h0 = g.players[0].hand.length;
await play(page, 0, 'second-wind'); await drive(page); g = await G_(page);
ok('Second Wind draws 2', g.players[0].hand.length === h0 - 1 + 2, { before: h0, after: g.players[0].hand.length });
// undo returns the draw
await page.evaluate(() => document.querySelector('header button[title^="Undo"]').click()); await page.waitForTimeout(150);
g = await G_(page); ok('undo reverses an automatic effect', g.players[0].hand.length === h0 - 1 + 0 || g.players[0].hand.length === h0, { after: g.players[0].hand.length });
await page.close();

// ---------- 3) pushes + Big Sal Table Flip + path checks ----------
page = await game(VP, ['sal', 'malone']);
await scene(page, { tall: [22, 15], at: { 'p0-0': [16, 15], 'p1-1': [18, 15], 'p1-2': [16, 17.4], 'p1-3': [10, 10] }, act: ['p0-0', 'move'] });
g = await G_(page); const b1 = M_(g, 'p1-1'), b2 = M_(g, 'p1-2');
await page.evaluate(() => { const t = window.__tb; t.run(c => t.useAbility(c, 'active')); }); await drive(page);
g = await G_(page);
const a1 = M_(g, 'p1-1'), a2 = M_(g, 'p1-2');
ok('Table Flip: enemies within 3″ pushed 2″ and lose 1', Math.abs(Math.hypot(a2.x - b2.x, a2.y - b2.y) - 2) < 0.05 && a2.blood === b2.blood - 1 && a1.blood === b1.blood - 1, { d2: Math.hypot(a2.x - b2.x, a2.y - b2.y).toFixed(2) });
ok('push stops at tall Clutter', Math.hypot(a1.x - b1.x, a1.y - b1.y) < 2 - 0.05, { d1: Math.hypot(a1.x - b1.x, a1.y - b1.y).toFixed(2), log: await logTail(page, 6) });
ok('Active uses the Action', g.activation.actionUsed);
await page.screenshot({ path: out + '18-push.png' });
const salImmune = await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.cur()); const s = g.models.find(m => m.id === 'p0-0'); const x0 = s.x; t.E.push(g, s, { x: s.x - 1, y: s.y }, 2, 'test'); return s.x === x0; });
ok('Big Sal cannot be pushed (Dead Weight)', salImmune);
// path check: a drag into tall Clutter stops at contact
await scene(page, { tall: [18, 15], at: { 'p0-1': [11.5, 15] }, act: ['p0-1', 'move'] });
const cl0 = await page.evaluate(() => { const t = window.__tb; const g = t.cur(); return t.G.clutterDist(g.models.find(x => x.id === 'p0-1'), g.clutter[0]); });
await dragTo(page, 'p0-1', 18, 15); g = await G_(page);
const cl = await page.evaluate(() => { const t = window.__tb; const g = t.cur(); const m = g.models.find(x => x.id === 'p0-1'); return t.G.clutterDist(m, g.clutter[0]); });
ok('movement path blocked by tall Clutter (stops at contact)', cl > -0.05 && cl < 0.4 && M_(g, 'p0-1').x < 18, { start: cl0.toFixed(2), clutterDist: cl.toFixed(3), x: M_(g, 'p0-1').x.toFixed(2) });
await scene(page, { at: { 'p0-1': [14, 15], 'p1-1': [16, 15] }, act: ['p0-1', 'move'] });
await dragTo(page, 'p0-1', 18, 15); await drive(page); g = await G_(page);
ok('movement path blocked by a model (no moving through bases)', M_(g, 'p0-1').x < 16 - 0.9, { x: M_(g, 'p0-1').x.toFixed(2) });
await page.close();

// ---------- 4) Desperate Acts: limit, cost floor, GOOMW through the UI ----------
page = await game(VP, ['maggie', 'malone']);
await scene(page, { at: { 'p0-1': [12, 15], 'p1-1': [20, 15] }, act: ['p0-1', 'move'] });
await page.locator('svg.board').waitFor();
await page.evaluate(() => { const t = window.__tb; t.run(c => t.goomw(c, 'p0-1')); }); await waitBar(page);
await page.screenshot({ path: out + '18-goomw-move.png' });
await dragTo(page, 'p0-1', 12, 11); await drive(page); g = await G_(page);
ok('GOOMW: 1 blood, moved ≤3″, no Retaliation', M_(g, 'p0-1').blood === M_(g, 'p0-1').maxBlood - 1 && Math.abs(M_(g, 'p0-1').y - 12) < 0.05, { y: M_(g, 'p0-1').y, blood: M_(g, 'p0-1').blood });
const lim = await page.evaluate(() => { const t = window.__tb; const g = t.cur(); return t.E.daLeft(g, g.models.find(m => m.id === 'p0-1')); });
ok('DA limit: 1 per activation when not Bloodied', lim === 0, { left: lim });
const floor = await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.cur()); const m = g.models.find(x => x.id === 'p1-1'); m.blood = 1; return t.E.canDA(g, m, 1); });
ok('DA can never take a model below 1 blood', floor === false);
const bl = await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.cur()); const m = g.models.find(x => x.id === 'p0-0'); m.blood = 2; m.flipped = true; return t.E.daLeft(g, m); });
ok('Bloodied: 2 DAs per activation', bl === 2);
// Maggie Frenzy: two Fist Fights
await scene(page, { at: { 'p0-0': [12, 15], 'p1-1': [13.5, 15] }, act: ['p0-0', 'move'] });
await page.evaluate(() => { const t = window.__tb; t.run(c => t.useAbility(c, 'active')); }); await drive(page);
await page.evaluate(() => { const t = window.__tb; t.run(c => t.fistFight(c, 'p1-1')); }); await drive(page);
g = await G_(page); ok('Frenzy: second FF still available', g.activation.ffLeft === 1 && g.players[0].used[`t${g.turn}:frenzy`] === 1);
await page.evaluate(() => { const t = window.__tb; t.run(c => t.fistFight(c, 'p1-1')); }); await drive(page);
g = await G_(page); ok('Frenzy: no third FF', g.activation.ffLeft === 0 && (await page.evaluate(() => { const t = window.__tb; return !!t.abilityButtons; })));
await page.close();

// ---------- 5) Signatures + responses ----------
page = await game(VP, ['lenny', 'vince']);
await scene(page, { at: { 'p0-0': [12, 15], 'p1-1': [16, 15] }, act: ['p0-0', 'move'] });
await page.evaluate(() => { const t = window.__tb; t.run(c => t.useAbility(c, 'sig')); }); await drive(page);
g = await G_(page);
const sigBtn = await page.evaluate(() => { const t = window.__tb; return t.abilityButtons(t.cur()).find(b => b.key === 'sig')?.why; });
ok("Signature once per turn (Lenny Didn't See That Coming)", g.players[0].used[`t${g.turn}:dstc`] === 1 && /already/i.test(sigBtn || ''), { sigBtn });
// Cut Off: the opponent cancels a card
await scene(page, { at: { 'p0-1': [12, 15], 'p0-2': [12, 17], 'p1-1': [20, 15] }, blood: { 'p0-2': 1 }, hand: [[0, 'med-kit'], [1, 'cut-off']], act: ['p0-1', 'move'], strip: true });
await play(page, 0, 'med-kit'); await pickTarget(page, 'p0-1');
await page.waitForTimeout(200);
const cutTitle = await page.locator('.pbar h4').textContent().catch(() => '');
await page.screenshot({ path: out + '18-response-window.png' });
await drive(page, { prefer: 'Cut Off' }); g = await G_(page);
ok('Cut Off response window offered and cancels the card', /Cut Off/i.test(cutTitle + (await logTail(page, 10))) && /cancel/i.test(await logTail(page, 10)), { title: cutTitle, log: await logTail(page, 5) });
// Bouncer: only before the first activation
await scene(page, { at: { 'p0-1': [12, 15] }, hand: [[0, 'the-bouncer']], strip: true });
ok('The Bouncer playable before the first activation', (await why(page, 0, 'the-bouncer')) === null);
const tok1 = (await G_(page)).players[1].orderTokens;
await play(page, 0, 'the-bouncer'); await drive(page); g = await G_(page);
ok('The Bouncer: opponent loses an Order Token', g.players[1].orderTokens === tok1 - 1, { before: tok1, after: g.players[1].orderTokens });
await page.close();

// ---------- 6) phone prompt layout ----------
page = await game({ width: 390, height: 844 }, ['sal', 'malone'], { touch: true });
await scene(page, { tall: [18, 15], at: { 'p0-1': [12, 15], 'p1-1': [24, 15], 'p1-2': [13, 11] }, hand: [[0, 'cue-ball']], act: ['p0-1', 'move'], strip: true });
await play(page, 0, 'cue-ball'); await waitBar(page); await page.waitForTimeout(200);
await page.screenshot({ path: out + '18-phone-targeting.png' });
const pb = await page.locator('.pbar').boundingBox();
ok('phone: prompt fits on screen', pb && pb.x >= 0 && pb.x + pb.width <= 390 && pb.y >= 0 && pb.y + pb.height <= 844, pb);
await pickTarget(page, 'p1-2'); await drive(page);
await page.close();

await browser.close();
const fails = Object.entries(R.checks).filter(([, v]) => !(v === true || v?.ok)).map(([k]) => k);
console.log(JSON.stringify({ ok: !fails.length && !R.errors.length, fails, errors: R.errors, n: Object.keys(R.checks).length, checks: R.checks }, null, 1));
