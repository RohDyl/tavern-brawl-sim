// Big Bozza Actives, Desperate Acts and Signatures (BBRefCard v9.2), the common Desperate Acts, and Fist Fight declaration.
import type { Game, Model } from '../game';
import { log, changeBlood, drawCards, edgeDist, engagedWith, isBloodied, stats, clutterDist, cardDef } from '../game';
import type { Pt } from '../table';
import type { Ctx } from './ctx';
import { BOZZA_BY_ID } from './bozzas';
import { isBB, push, addFx, canDA, spendDA, bbDaCost, sigFree, markSig, alive, sweep, obstacles, losBlocker } from './engine';
import { runAttack } from './attack';
import { playGear, RANGED, whyNot } from './cards';

const actModel = (g: Game) => (g.activation ? g.models.find(m => m.id === g.activation!.modelId) ?? null : null);
const M = (ctx: Ctx, id: string) => ctx.g().models.find(m => m.id === id)!;

// ---------- Fist Fight from the action panel ----------
export function ffTargets(g: Game, m: Model) { return engagedWith(g, m); }
export function canFF(g: Game): string | null {
  const a = g.activation; const m = actModel(g); if (!a || !m) return 'No activation.';
  if (a.option === 'legit' || a.option === 'shove') return 'Leg It / Shove Through has no Action.';
  if (m.fx.some(f => f.kind === 'noAttack')) return `${m.name} can't attack this turn.`;
  if (a.actionUsed && a.ffLeft <= 0) return 'The Action for this activation is already used.';
  if (!engagedWith(g, m).length) return 'Not engaged with an enemy (within 1″).';
  return null;
}
export async function fistFight(ctx: Ctx, defId: string) {
  const g = ctx.g(); const a = g.activation!; const m = actModel(g)!;
  const frenzy = a.actionUsed && a.ffLeft > 0;
  const second = frenzy && a.ffLeft === 1;
  ctx.update(x => { const aa = x.activation!; if (frenzy) aa.ffLeft--; else aa.actionUsed = true; });
  return runAttack(ctx, { kind: 'ff', attId: m.id, defId, frenzySecond: second, why: frenzy ? `Frenzy Fist Fight ${second ? '2' : '1'} of 2` : 'Fist Fight' });
}

// ---------- reactions to movement: You're In My Seat (Barry), Sucker Punch (McGee) ----------
export async function seatTriggers(ctx: Ctx, moverId: string, from: Pt) {
  for (const id of ['barry', 'mcgee']) {
    const g = ctx.g(); const mover = M(ctx, moverId); if (mover.ko) return;
    const bb = g.models.find(m => isBB(m, id) && !m.ko && m.owner !== mover.owner); if (!bb) continue;
    const before = Math.hypot(from.x - bb.x, from.y - bb.y) - mover.r - bb.r;
    if (before <= 1 + 1e-6 || edgeDist(mover, bb) > 1 + 1e-6 || !sigFree(g, bb.owner) || bb.fx.some(f => f.kind === 'noAttack')) continue;
    const name = id === 'barry' ? "You're In My Seat" : 'Sucker Punch';
    const c = await ctx.choose({ who: bb.owner, title: `${g.players[bb.owner].name}: ${name}?`, text: `${mover.name} moved within 1″ of ${bb.name} — Signature (once per turn): free Fist Fight${id === 'barry' ? '; on a hit its movement ends' : ''}.`, options: [{ label: `⭐ ${name}`, value: 'y', who: bb.owner, kind: 'react' }, { label: 'No', value: 'n', who: bb.owner, kind: 'ghost' }], cancel: null });
    if (c !== 'y') continue;
    ctx.update(x => { markSig(x, bb.owner); log(x, `⭐ ${bb.name}: ${name}!`, bb.owner); });
    const r = await runAttack(ctx, { kind: 'ff', attId: bb.id, defId: moverId, free: true, why: name });
    if (id === 'barry' && r.hit) ctx.update(x => { const a = x.activation; if (a && a.modelId === moverId) { if (a.option === 'legit') { a.leg = 2; a.used = 0; } else a.used = Math.max(a.used, stats(mover).speed, 1e-6); log(x, `${mover.name}'s movement ends (You're In My Seat).`, bb.owner); } });
  }
}
const doMove = async (ctx: Ctx, who: number, id: string, max: number, title: string, extra: Partial<Parameters<Ctx['move']>[0]> = {}) => {
  const from = { x: M(ctx, id).x, y: M(ctx, id).y };
  const p = await ctx.move({ who, title, modelId: id, max, mustEndUnoccupied: true, ...extra });
  if (!p) return null;
  ctx.update(x => { const m = x.models.find(k => k.id === id)!; m.x = p.x; m.y = p.y; log(x, `${m.name} moves ${Math.hypot(p.x - from.x, p.y - from.y).toFixed(1)}″ (${title.split(':')[0]}, no Retaliation).`, who); });
  await seatTriggers(ctx, id, from);
  return p;
};

// ---------- what the action panel can offer ----------
export interface AbilityBtn { key: string; label: string; hint: string; why: string | null; kind: 'active' | 'da' | 'sig'; }
export function abilityButtons(g: Game): AbilityBtn[] {
  const a = g.activation; const m = actModel(g); if (!a || !m || g.phase !== 'action') return [];
  const out: AbilityBtn[] = []; const pi = m.owner; const p = g.players[pi];
  const actionWhy = a.option !== 'move' ? 'Actives need Move & Act.' : a.actionUsed ? 'Action already used.' : null;
  if (m.kind === 'bb') {
    const b = BOZZA_BY_ID[m.short];
    let why = actionWhy;
    if (!why && b.id === 'barry' && a.used > 0.05) why = 'Running Start replaces the normal Move — Barry has already moved.';
    if (!why && (b.id === 'mcgee' || b.id === 'tiny') && !engagedWith(g, m).length) why = 'Needs an engaged enemy.';
    if (!why && b.id === 'bessie' && !alive(g).some(o => o.owner === pi && edgeDist(o, m) <= 4 + 1e-6)) why = 'No friendly model within 4″.';
    if (!why && b.id === 'vince' && !p.hand.length) why = 'No cards in hand.';
    if (!why && b.id === 'vince' && p.palmed) why = 'Already holding a palmed card.';
    out.push({ key: 'active', label: `★ ${b.active.name}`, hint: b.active.text, why, kind: 'active' });
    const cost = bbDaCost(m);
    if (!b.da.reaction && !['maggie', 'lenny', 'vince'].includes(b.id)) {
      let dwhy = canDA(g, m, cost) ? null : m.fx.some(f => f.kind === 'noDA') ? 'Headbutted — no Desperate Acts this turn.' : m.blood - cost < 1 ? 'A Desperate Act can\'t take you below 1 blood.' : 'Desperate Act limit reached this activation.';
      if (!dwhy && b.id === 'barry' && m.fx.some(f => f.kind === 'noAttack')) dwhy = "Can't attack this turn.";
      out.push({ key: 'da', label: `🩸 ${b.da.name} (${cost} blood)`, hint: b.da.text, why: dwhy, kind: 'da' });
    }
    if (['bessie', 'lenny', 'colonel'].includes(b.id)) {
      let swhy = sigFree(g, pi) ? null : 'Signature already used this turn.';
      if (!swhy && b.id === 'colonel' && actionWhy) swhy = 'Flanking Manoeuvre uses the Action (Order timing). ' + actionWhy;
      if (!swhy && b.id === 'lenny' && p.used[`t${g.turn}:dstc`]) swhy = 'Already armed.';
      out.push({ key: 'sig', label: `⭐ ${b.sig.name}`, hint: b.sig.text, why: swhy, kind: 'sig' });
    }
  }
  if (p.palmed) out.push({ key: 'palm', label: `🂠 Play palmed ${cardDef(p.palmed).name}`, hint: 'Vince\'s Palmed Card: play it as this activation\'s Free Action, even if it is an Order card.', why: a.serial === p.used.palmSerial ? 'Palmed this activation — play it in a later one.' : a.buffUsed ? 'Buff slot already used.' : whyNot(g, pi, p.palmed, { asFree: true }), kind: 'active' });
  return out;
}
/** Get Out of My Way outside an attack: any of your models, any activation. */
export function goomwWhy(g: Game, m: Model): string | null {
  if (g.phase !== 'action' || m.ko) return 'Action Phase only.';
  if (m.fx.some(f => f.kind === 'noGOOMW')) return 'Cue Ball: no Get Out of My Way until next turn.';
  if (isBB(m, 'maggie') && g.players[m.owner].used[`t${g.turn}:frenzy`]) return 'Frenzy: no Get Out of My Way this turn.';
  if (!canDA(g, m, 1)) return m.blood <= 1 ? 'Would take it below 1 blood.' : 'Desperate Act limit reached for this activation.';
  return null;
}
export async function goomw(ctx: Ctx, id: string) {
  const m = M(ctx, id); if (goomwWhy(ctx.g(), m)) return;
  const max = isBloodied(m) ? 5 : 3;
  const from = { x: m.x, y: m.y };
  const p = await ctx.move({ who: m.owner, title: `Get Out of My Way: move ${m.name} up to ${max}″ (no Retaliation)`, modelId: id, max, path: isBloodied(m) ? { ignoreEnemies: true } : {}, mustEndUnoccupied: true });
  if (!p) return;
  ctx.update(x => { const mm = x.models.find(k => k.id === id)!; spendDA(x, mm, 1, 'Get Out of My Way'); mm.x = p.x; mm.y = p.y; log(x, `${mm.name} moves ${Math.hypot(p.x - from.x, p.y - from.y).toFixed(1)}″ (no Retaliation).`, mm.owner); });
  await seatTriggers(ctx, id, from);
}

export async function useAbility(ctx: Ctx, key: string) {
  const g = ctx.g(); const m = actModel(g)!; const pi = m.owner; const b = BOZZA_BY_ID[m.short];
  const btn = abilityButtons(g).find(x => x.key === key); if (!btn || btn.why) return;
  if (key === 'palm') { const inst = g.players[pi].palmed!; await playGear(ctx, pi, inst, { asFree: true, fromPalm: true }); return; }
  const friends = () => alive(ctx.g()).filter(o => o.owner === pi);
  if (key === 'active') {
    const useAction = (x: Game) => { x.activation!.actionUsed = true; log(x, `★ ${m.name}: ${b.active.name}.`, pi); };
    switch (b.id) {
      case 'sal': ctx.update(x => { useAction(x); const sal = x.models.find(k => k.id === m.id)!; const es = x.models.filter(o => !o.ko && o.owner !== pi && edgeDist(o, sal) <= 3 + 1e-6); if (!es.length) log(x, 'No enemies within 3″.', pi); es.forEach(e => { push(x, e, sal, 2, 'Table Flip'); changeBlood(x, e.id, -1, pi, 'Table Flip', 'ability'); }); }); break;
      case 'maggie': ctx.update(x => { useAction(x); x.activation!.ffLeft = 2; x.players[pi].used[`t${x.turn}:frenzy`] = 1; log(x, 'Maggie makes 2 Fist Fights this activation (buffs apply to the first only); no Get Out of My Way this turn.', pi); }); break;
      case 'barry': {
        const from = { x: m.x, y: m.y };
        const closer = (x: Game, p: Pt) => { const es = x.models.filter(o => !o.ko && o.owner !== pi); return es.some(e => Math.hypot(p.x - e.x, p.y - e.y) < Math.hypot(from.x - e.x, from.y - e.y) - 0.05) ? null : 'Running Start must move toward an enemy (end closer to one).'; };
        const p = await ctx.move({ who: pi, title: 'Running Start: move Barry up to 6″ toward an enemy (no Retaliation)', modelId: m.id, max: 6, mustEndUnoccupied: true, validate: closer });
        if (!p) return;
        ctx.update(x => { useAction(x); const bm = x.models.find(k => k.id === m.id)!; bm.x = p.x; bm.y = p.y; const a = x.activation!; a.used = stats(bm).speed; log(x, `Barry charges ${Math.hypot(p.x - from.x, p.y - from.y).toFixed(1)}″ (replaces his Move).`, pi); });
        await seatTriggers(ctx, m.id, from);
        const eng = engagedWith(ctx.g(), M(ctx, m.id));
        if (eng.length && !M(ctx, m.id).ko) { const t = eng.length === 1 ? eng[0].id : await ctx.pickModel({ who: pi, title: 'Running Start: free Fist Fight — pick the target', ids: eng.map(e => e.id), cancel: null }); if (t) await runAttack(ctx, { kind: 'ff', attId: m.id, defId: t, free: true, why: 'Running Start (free Fist Fight)' }); }
        break; }
      case 'bessie': { const t = await ctx.pickModel({ who: pi, title: "This One's On Me: which friendly model within 4″ draws 2? (cards go to your hand)", ids: friends().filter(o => edgeDist(o, m) <= 4 + 1e-6).map(o => o.id), cancel: 'Cancel' }); if (!t) return; ctx.update(x => { useAction(x); const n = drawCards(x, pi, 2); log(x, `${x.models.find(k => k.id === t)!.name} draws ${n} for ${x.players[pi].name}.`, pi); }); break; }
      case 'lenny': {
        let drawn: string[] = [];
        ctx.update(x => { useAction(x); const before = x.players[pi].hand.length; drawCards(x, pi, 3); drawn = x.players[pi].hand.slice(before); log(x, `Lenny draws ${drawn.length}: ${drawn.map(c => cardDef(c).name).join(', ')}.`, pi); });
        const ranged = drawn.filter(c => RANGED[c.split('#')[0]] && c.split('#')[0] !== 'bar-tab' || c.startsWith('bar-tab#'));
        const playable = ranged.filter(c => { const gg = ctx.g(); const a = gg.activation!; const keep = a.actionUsed; a.actionUsed = false; const w = whyNot(gg, pi, c); a.actionUsed = keep; return !w; });
        if (playable.length) { const pick = await ctx.pickCards({ who: pi, title: 'Bottle Collection: play 1 ranged card now (normal ranged rules)?', cards: playable, min: 0, max: 1, cancel: 'Keep them all' }); if (pick && pick[0]) await playGear(ctx, pi, pick[0], { noSlot: true }); }
        else ctx.update(x => log(x, 'No playable ranged card among them — Lenny keeps all three.', pi));
        break; }
      case 'mcgee': { const eng = engagedWith(ctx.g(), M(ctx, m.id)); const t = eng.length === 1 ? eng[0].id : await ctx.pickModel({ who: pi, title: 'Headbutt: pick an engaged enemy', ids: eng.map(e => e.id), cancel: 'Cancel' }); if (!t) return; ctx.update(x => { useAction(x); changeBlood(x, t, -1, pi, 'Headbutt', 'ability'); const e = x.models.find(k => k.id === t)!; if (!e.ko) { addFx(e, { kind: 'noDA', n: 1, until: 'turn', src: 'Headbutt' }); log(x, `${e.name} can't use Desperate Acts until the end of the turn.`, pi); } }); break; }
      case 'colonel': ctx.update(x => { useAction(x); const p = x.players[pi]; p.commandTokens++; p.cmdPerModel = 2; log(x, `${p.name} gains 1 Command Token (now ${p.commandTokens}); both may go on the same model this turn.`, pi); }); break;
      case 'malone': { const t = await ctx.pickModel({ who: pi, title: 'Get In There: pick a friendly Scrapper within 6″', ids: friends().filter(o => o.kind === 'scrapper' && edgeDist(o, m) <= 6 + 1e-6).map(o => o.id), cancel: 'Cancel' }); if (!t) return; ctx.update(useAction); await doMove(ctx, pi, t, stats(M(ctx, t)).speed, 'Get In There: move the Scrapper its full Speed'); break; }
      case 'tiny': { const eng = engagedWith(ctx.g(), M(ctx, m.id)); const t = eng.length === 1 ? eng[0].id : await ctx.pickModel({ who: pi, title: 'Ankle Biter: pick an engaged enemy', ids: eng.map(e => e.id), cancel: 'Cancel' }); if (!t) return; ctx.update(x => { useAction(x); const op = x.players[x.models.find(k => k.id === t)!.owner]; if (op.orderTokens > 0) { op.orderTokens--; log(x, `${op.name} loses 1 Order Token → ${op.orderTokens}.`, pi); } else log(x, `${op.name} has no Order Tokens — no effect.`, pi); }); break; }
      case 'vince': { const pick = await ctx.pickCards({ who: pi, title: 'Palmed Card: set 1 card aside face down', text: 'Play it as the Free Action of a later activation this turn (even an Order card). Discarded at the End Phase if unused.', cards: g.players[pi].hand, min: 1, max: 1, cancel: 'Cancel' }); if (!pick || !pick[0]) return; ctx.update(x => { useAction(x); const p = x.players[pi]; p.hand = p.hand.filter(c => c !== pick[0]); p.palmed = pick[0]; p.used.palmSerial = x.activation!.serial; log(x, `${p.name} palms a card face down.`, pi); }); break; }
    }
    return;
  }
  if (key === 'da') {
    const cost = bbDaCost(m); const bl = isBloodied(m);
    const pay = (x: Game) => spendDA(x, x.models.find(k => k.id === m.id)!, cost, b.da.name);
    switch (b.id) {
      case 'sal': ctx.update(x => { pay(x); const sal = x.models.find(k => k.id === m.id)!; const d = isBloodied(sal) || bl ? 4 : 2; const es = x.models.filter(o => !o.ko && o.owner !== pi && edgeDist(o, sal) <= 3 + 1e-6); es.forEach(e => { push(x, e, sal, d, "You're All Getting It"); changeBlood(x, e.id, -2, pi, "You're All Getting It", 'ability'); }); if (!es.length) log(x, 'No enemies within 3″.', pi); }); break;
      case 'barry': {
        const from = { x: m.x, y: m.y };
        const p = await ctx.move({ who: pi, title: `Run Through: move Barry up to ${stats(m).speed}″ in a straight line`, modelId: m.id, max: stats(m).speed, mustEndUnoccupied: true, path: { ignoreEnemies: true } });
        if (!p) return;
        ctx.update(x => { pay(x); const bm = x.models.find(k => k.id === m.id)!; bm.x = p.x; bm.y = p.y; log(x, `Barry runs through ${Math.hypot(p.x - from.x, p.y - from.y).toFixed(1)}″.`, pi); });
        // first enemy passed within 1": closest projection along the line
        const dx = p.x - from.x, dy = p.y - from.y, L = Math.hypot(dx, dy) || 1;
        let best: { id: string; t: number } | null = null;
        for (const e of alive(ctx.g()).filter(o => o.owner !== pi)) { const t = Math.max(0, Math.min(1, ((e.x - from.x) * dx + (e.y - from.y) * dy) / (L * L))); const cx = from.x + dx * t, cy = from.y + dy * t; if (Math.hypot(e.x - cx, e.y - cy) - e.r - m.r <= 1 + 1e-6 && (!best || t < best.t)) best = { id: e.id, t }; }
        if (best) await runAttack(ctx, { kind: 'ff', attId: m.id, defId: best.id, free: true, extraDice: bl ? 1 : 0, why: `Run Through${bl ? ' (Bloodied +1 die)' : ''}` });
        else ctx.update(x => log(x, 'Run Through passed no enemy within 1″.', pi));
        await seatTriggers(ctx, m.id, from);
        break; }
      case 'bessie': ctx.update(x => { pay(x); const n = drawCards(x, pi, bl ? 3 : 2); log(x, `${x.players[pi].name} draws ${n} (Behind the Bar).`, pi); }); break;
      case 'mcgee': {
        const r = bl ? 9 : 6;
        const ids = alive(ctx.g()).filter(o => o.owner !== pi && edgeDist(o, m) <= r + 1e-6 && !losBlocker(ctx.g(), m, o)).map(o => o.id);
        const t = await ctx.pickModel({ who: pi, title: `Dirty Work: any enemy within ${r}″ in line of sight`, ids, cancel: 'Cancel' }); if (!t) return;
        ctx.update(pay);
        await runAttack(ctx, { kind: 'ranged', attId: m.id, defId: t, dice: 2, range: r, noReactions: true, noRetaliation: true, why: 'Dirty Work' });
        break; }
      case 'colonel': { const t = await ctx.pickModel({ who: pi, title: `Fall In: pick a friendly model${bl ? ' (any on the table)' : ' within 6″'}`, ids: friends().filter(o => o.id !== m.id && (bl || edgeDist(o, m) <= 6 + 1e-6)).map(o => o.id), cancel: 'Cancel' }); if (!t) return; ctx.update(x => { pay(x); x.players[pi].freeActs.push({ model: t, src: 'Fall In' }); log(x, `${x.models.find(k => k.id === t)!.name} gets a free activation (Fall In) — take it when it is your go, without a token.`, pi); }); break; }
      case 'malone': ctx.update(x => { pay(x); const ma = x.models.find(k => k.id === m.id)!; const r = bl ? 6 : 4; const sc = x.models.filter(o => !o.ko && o.owner === pi && o.kind === 'scrapper' && edgeDist(o, ma) <= r + 1e-6); sc.forEach(o => addFx(o, { kind: 'atk', n: 1, until: 'turn', src: "Mother's Wrath" })); log(x, `${sc.length} Scrapper(s) within ${r}″ roll +1 attack die this turn.`, pi); }); break;
    }
    return;
  }
  if (key === 'sig') {
    switch (b.id) {
      case 'bessie': {
        const validate = (x: Game, p: Pt) => {
          const near = x.clutter.some(c => clutterDist({ x: p.x, y: p.y, r: m.r }, c) <= 0.25);
          if (!near) return 'Must be placed next to (touching) a piece of Clutter.';
          if (x.prizes.some(z => Math.hypot(z.x - p.x, z.y - p.y) - m.r - (z.r ?? 0.5) < 3)) return 'Not within 3″ of a Prize Token.';
          return null;
        };
        const p = await ctx.move({ who: pi, title: 'I Know This Place: place Bessie touching any Clutter, not within 3″ of a Prize', modelId: m.id, max: 999, place: true, mustEndUnoccupied: true, validate });
        if (!p) return;
        ctx.update(x => { markSig(x, pi); const bm = x.models.find(k => k.id === m.id)!; bm.x = p.x; bm.y = p.y; addFx(bm, { kind: 'noAttack', n: 1, until: 'turn', src: 'I Know This Place' }); log(x, `⭐ Bessie: I Know This Place — placed by the Clutter (not movement, no Retaliation). She can't attack this turn.`, pi); });
        break; }
      case 'lenny': ctx.update(x => { markSig(x, pi); x.players[pi].used[`t${x.turn}:dstc`] = 1; log(x, "⭐ Lenny: Didn't See That Coming — the next ranged attack this turn ignores cover and allows no Reaction cards.", pi); }); break;
      case 'colonel': {
        const cands = friends().filter(o => o.kind === 'scrapper' && edgeDist(o, m) <= 6 + 1e-6).map(o => o.id);
        if (!cands.length) { ctx.update(x => log(x, 'No friendly Scrapper within 6″.', pi)); return; }
        ctx.update(x => { markSig(x, pi); x.activation!.actionUsed = true; log(x, '⭐ Colonel: Flanking Manoeuvre.', pi); });
        const done: string[] = [];
        for (let k = 0; k < 2; k++) { const t = await ctx.pickModel({ who: pi, title: `Flanking Manoeuvre: Scrapper ${k + 1} of up to 2 (moves up to 4″)`, ids: cands.filter(c => !done.includes(c) && !M(ctx, c).ko), cancel: 'Done' }); if (!t) break; done.push(t); await doMove(ctx, pi, t, 4, 'Flanking Manoeuvre: move up to 4″'); }
        break; }
    }
  }
}
export { sweep, obstacles };
