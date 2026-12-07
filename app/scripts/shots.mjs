// Screenshot smoke test: node scripts/shots.mjs [url]
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:4317/tavern-brawl-sim/';
const out = new URL('../../shots/', import.meta.url).pathname;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1680, height: 1000 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(url); await page.waitForTimeout(800);
await page.screenshot({ path: out + '01-squads.png' });
await page.getByText('Next: shuffle the table').click();
await page.evaluate(() => { const t = window.__tb; t.commit(t.G.applyLayout(t.g, 'STOUT-4821')); });
await page.waitForTimeout(500);
await page.screenshot({ path: out + '02-setup-board.png' });
await page.getByText('Next: deal 5').click(); await page.waitForTimeout(200);
await page.screenshot({ path: out + '03-initiative.png' });
await page.getByText('Next: deploy').click(); await page.waitForTimeout(200);
await page.getByText('Quick deploy the rest').click(); await page.waitForTimeout(200);
await page.evaluate(() => { const t = window.__tb; t.commit(t.G.orderPhase(t.g)); }); await page.waitForTimeout(300);
await page.locator('.hh').click(); await page.waitForTimeout(450);
await page.locator('.fan-card').nth(3).hover();
await page.waitForTimeout(300);
await page.screenshot({ path: out + '13-hand-fan.png' });
await page.screenshot({ path: out + '14-brand-restyle.png' });
await page.screenshot({ path: out + '15-real-cards.png' });
await page.keyboard.press('Escape'); await page.locator('.hh').click(); await page.mouse.move(3, 300); await page.waitForTimeout(500);

// put the current player's first scrapper/brute in the middle, an enemy nearby (via test hook), then activate
const info = await page.evaluate(() => {
  const t = window.__tb; const g = t.G.clone(t.g); const me = g.current; const foe = 1 - me;
  const mine = g.models.filter(m => m.owner === me); const theirs = g.models.filter(m => m.owner === foe);
  const a = mine[1], d = theirs[1], b = theirs[0];
  a.x = 15; a.y = 19; d.x = 15; d.y = 14.2; b.x = 21; b.y = 13;
  t.G.log(g, '(test) models shuffled forward for screenshots'); t.commit(g);
  return { a: a.id, d: d.id, aname: a.name };
});
await page.waitForTimeout(200);
const toPx = (x, y) => page.evaluate(([x, y]) => { const svg = document.querySelector('svg.board'); const p = svg.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(svg.getScreenCTM()); return [q.x, q.y]; }, [x, y]);
let [px, py] = await toPx(15, 19);
await page.mouse.click(px, py); await page.waitForTimeout(200);
await page.locator('.optgrid button', { hasText: 'Move & Act' }).first().click(); await page.waitForTimeout(200);
await page.mouse.move(px, py); await page.mouse.down();
const [tx, ty] = await toPx(15, 13);
for (let i = 1; i <= 12; i++) await page.mouse.move(px + (tx - px) * i / 12, py + (ty - py) * i / 12);
await page.waitForTimeout(250);
await page.screenshot({ path: out + '04-drag-range-ring.png' });
await page.mouse.up(); await page.waitForTimeout(250);
await page.screenshot({ path: out + '05-after-move-targets.png' });
const fight = page.locator('button.fight').first();
if (await fight.count()) {
  await fight.click(); await page.waitForTimeout(200);
  await page.screenshot({ path: out + '06-fistfight-config.png' });
  for (let k = 0; k < 40 && await page.evaluate(() => window.__tb.busy); k++) {
    if (await page.locator('.pbar button.po.ghost').count()) await page.locator('.pbar button.po.ghost').first().click();
    else if (await page.locator('.step.attack button.po', { hasText: 'Next' }).count()) { await page.screenshot({ path: out + '07-fistfight-result.png' }); await page.locator('.step.attack button.po', { hasText: 'Next' }).click(); }
    else if (await page.locator('.step.attack button.po.main').count()) await page.locator('.step.attack button.po.main').first().click();
    await page.waitForTimeout(150);
  }
} else errors.push('no engaged target after move');
await page.locator('.lastmv').click(); await page.waitForTimeout(200);
await page.screenshot({ path: out + '08-log.png' });
await page.locator('.lastmv').click();
await page.getByTitle('The game in one minute').click(); await page.waitForTimeout(150);
await page.screenshot({ path: out + '09-one-minute.png' });
await page.getByTitle('The game in one minute').click();
 await page.waitForTimeout(150);
// hover a clutter piece for the tooltip
const cl = page.locator('g.clutter').first(); const cb = await cl.boundingBox();
await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await page.waitForTimeout(200);
await page.screenshot({ path: out + '10-hand-and-tooltip.png' });
// bloodied flip: knock the enemy BB to half
await page.evaluate(() => { const t = window.__tb; const g = t.G.clone(t.g); const bb = g.models.find(m => m.kind === 'bb' && m.owner === 1 - g.current); t.G.changeBlood(g, bb.id, -Math.ceil(bb.maxBlood / 2), g.current, 'test'); t.commit(g); });
await page.locator('.bbtabs button').nth(await page.evaluate(() => 1 - window.__tb.g.current)).click(); await page.waitForTimeout(1200);
await page.screenshot({ path: out + '11-bb-bloodied-flip.png' });
// undo works
const before = await page.evaluate(() => window.__tb.g.log.length);
await page.getByText('↶ Undo').first().click(); await page.waitForTimeout(150);
const after = await page.evaluate(() => window.__tb.g.log.length);
if (!(after < before)) errors.push('undo did not reduce log');
// 4-player layout
await page.evaluate(() => { const t = window.__tb; let g = t.G.newGame(4, 'KEG-2077'); g = t.G.confirmSquads(g); g = t.G.dealAndRoll(g); g = t.G.startDeploy(g); t.commit(g); });
await page.waitForTimeout(400);
await page.screenshot({ path: out + '12-four-players.png' });
const self = await page.evaluate(() => {
  const { T, C } = window.__tb; const bad = []; let pieces = 0;
  for (const n of [2, 3, 4]) for (let i = 0; i < 150; i++) { const seed = 'TEST-' + n + '-' + i; const a = T.shuffleTable(seed, n), b = T.shuffleTable(seed, n);
    if (JSON.stringify(a) !== JSON.stringify(b)) bad.push('non-deterministic ' + seed);
    if (a.clutter.length !== T.CLUTTER_COUNT[n]) bad.push(seed + ' placed ' + a.clutter.length); pieces += a.clutter.length;
    bad.push(...T.validateLayout(a.clutter, n).map(e => seed + ': ' + e)); }
  const r = (atk, def) => C.resolve(atk, def).net;
  const checks = [
    [C.classifyAttack(14, 14), 'crit'], [C.classifyAttack(1, 14), 'miss'], [C.classifyAttack(15, 14), 'miss'], [C.classifyAttack(9, 14), 'hit'],
    [C.classifyAttack(15, 14, 13, 15), 'crit'], [C.classifyDefence(10, 10), 'critblock'], [C.classifyDefence(1, 10), 'fail'],
    [r(['crit', 'hit', 'miss'], ['critblock', 'block']), 0], // rulebook worked example
    [r(['crit'], ['block']), 2], [r(['hit', 'hit'], ['critblock']), 0], [r(['crit', 'hit'], ['critblock']), 1], [r(['hit'], ['critblock', 'critblock']), 0],
  ];
  checks.forEach(([got, want], i) => { if (got !== want) bad.push(`combat check ${i}: got ${got} want ${want}`); });
  return { layouts: 450, pieces, combatChecks: checks.length, bad: bad.slice(0, 20), badCount: bad.length };
});
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(400);
await page.screenshot({ path: out + '15-phone.png' });
console.log(JSON.stringify({ errors, self }, null, 1));
await browser.close();
