// Every Gear card's effect, from the rules text (FullRules §10, v9.2). Reactions are offered inside the attack / declare windows.
import type { Game, Model } from '../game';
import { cardDef, log, changeBlood, drawCards, edgeDist, engagedWith, inCover, isBloodied } from '../game';
import type { Ctx } from './ctx';
import { CLUTTER_INFO } from '../table';
import { hasBonus, archOf, isBB, losBlocker, push, addFx, alive } from './engine';
import { respond, steal } from './respond';
import { runAttack } from './attack';

export interface RangedSpec { range: number; dice: number; bonusRange?: number; ignoreCover?: boolean; noBonusDef?: boolean; noRoll?: boolean; }
export const RANGED: Record<string, RangedSpec> = {
  'cue-ball': { range: 6, dice: 1 }, 'pickled-egg-jar': { range: 4, dice: 2 }, 'pool-cue': { range: 3, dice: 1 },
  dart: { range: 8, dice: 1, bonusRange: 10, ignoreCover: true, noBonusDef: true }, ashtray: { range: 5, dice: 1 }, 'bar-stool': { range: 5, dice: 3 },
  'bar-tab': { range: 4, dice: 0, noRoll: true },
};
const idOf = (inst: string) => inst.split('#')[0];
const actModel = (g: Game) => (g.activation ? g.models.find(m => m.id === g.activation!.modelId) ?? null : null);
const mineAct = (g: Game, pi: number) => { const m = actModel(g); return m && m.owner === pi && g.phase === 'action' ? m : null; };
export const rangeOf = (g: Game, pi: number, inst: string) => { const s = RANGED[idOf(inst)]; return s.bonusRange && hasBonus(g, pi, inst) ? s.bonusRange : s.range; };
/** Enemies a ranged card can target from model a: in range, in LoS, not engaged with a. */
export function rangedTargets(g: Game, a: Model, range: number) {
  const out: { m: Model; ok: boolean; why: string }[] = [];
  for (const e of alive(g).filter(o => o.owner !== a.owner)) {
    const d = edgeDist(a, e); const blk = losBlocker(g, a, e);
    const why = d > range + 1e-6 ? `${d.toFixed(1)}″ — out of range` : edgeDist(a, e) <= 1 + 1e-6 ? 'engaged — throw fists, not bottles' : blk ? `no line of sight (${CLUTTER_INFO[blk as keyof typeof CLUTTER_INFO]?.name ?? blk} in the way)` : `${d.toFixed(1)}″`;
    out.push({ m: e, ok: d <= range + 1e-6 && edgeDist(a, e) > 1 + 1e-6 && !blk, why });
  }
  return out;
}
const BAR_TAB_REACTION = (g: Game, pi: number, inst: string) => idOf(inst) === 'bar-tab' && hasBonus(g, pi, inst);

/** Can this card be played right now from the hand? Returns null when OK, else the reason. */
export function whyNot(g: Game, pi: number, inst: string, opts: { asFree?: boolean } = {}): string | null {
  const d = cardDef(inst); const id = idOf(inst); const a = g.activation; const am = mineAct(g, pi);
  if (g.phase !== 'action') return 'Gear cards are played in the Action Phase.';
  if (id === 'cut-off') return 'Played automatically when someone plays a Gear card.';
  if (id === 'lucky-shoe') return 'Offered in the attack panel right after your dice are rolled (this activation).';
  if (id === 'the-bouncer') return g.firstActDone ? 'Only before any model activates this turn.' : null;
  if (id === 'daily-special') return g.current === pi && !a ? null : 'Play it when it is your turn to activate (no activation in progress).';
  if (d.type === 'Reaction' && !BAR_TAB_REACTION(g, pi, inst)) return 'Reaction — offered automatically when its trigger happens.';
  if (BAR_TAB_REACTION(g, pi, inst)) { if (!alive(g).some(m => m.owner === pi && rangedTargets(g, m, 4).some(t => t.ok))) return 'No enemy within 4″ in line of sight of your models.'; return null; }
  if (!am || !a) return 'Play it during one of your own activations.';
  if (am.fx.some(f => f.kind === 'noAttack') && RANGED[id]) return `${am.name} can't attack this turn (I Know This Place).`;
  if (d.type === 'Free' || opts.asFree) { if (a.buffUsed) return 'One buff / Free card per activation — already used.'; }
  if (d.type === 'Order' && !opts.asFree) { if (a.option !== 'move') return 'Order cards need Move & Act (this option has no Order action).'; if (a.actionUsed) return 'The Action for this activation is already used.'; }
  if (id === 'last-orders' && g.turn !== 4) return 'Turn 4 only.';
  if (id === 'bar-stool' && am.kind !== 'brute' && !(archOf(g, pi) === 'Bruiser')) return 'Only a Brute can play Bar Stool (any model if your BB is a Bruiser).';
  if (RANGED[id] && !rangedTargets(g, am, rangeOf(g, pi, inst)).some(t => t.ok)) return `No enemy within ${rangeOf(g, pi, inst)}″ in line of sight (and not engaged with ${am.name}).`;
  if ((id === 'left-shoe' || id === 'right-shoe' || id === 'flying-drunk') && isBB(am, 'sal') && id !== 'flying-drunk') return 'Big Sal can\'t be moved by card effects (Dead Weight).';
  return null;
}

/** Pay, open the response window, resolve. */
export async function playGear(ctx: Ctx, pi: number, inst: string, opts: { asFree?: boolean; fromPalm?: boolean; noSlot?: boolean } = {}): Promise<boolean> {
  const g0 = ctx.g(); const reason = whyNot(g0, pi, inst, opts); if (reason && !opts.noSlot) { ctx.update(x => log(x, `Can't play ${cardDef(inst).name}: ${reason}`, pi)); return false; }
  const d = cardDef(inst); const id = idOf(inst); const bonus = hasBonus(g0, pi, inst);
  let src: Model | null = mineAct(g0, pi);
  // choose targets before paying, so a player can back out
  let target: string | null = null; let targets: string[] = [];
  if (RANGED[id]) {
    if (BAR_TAB_REACTION(g0, pi, inst) && (!src || !rangedTargets(g0, src, 4).some(t => t.ok))) {
      const srcs = alive(g0).filter(m => m.owner === pi && rangedTargets(g0, m, 4).some(t => t.ok));
      const s = await ctx.pickModel({ who: pi, title: 'Bar Tab (Grifter reaction): which of your models throws it?', ids: srcs.map(m => m.id), cancel: 'Cancel' }); if (!s) return false;
      src = ctx.g().models.find(m => m.id === s)!;
    }
    const list = rangedTargets(ctx.g(), src!, rangeOf(ctx.g(), pi, inst));
    target = await ctx.pickModel({ who: pi, title: `${d.name}: pick a target (range ${rangeOf(ctx.g(), pi, inst)}″, needs line of sight)`, ids: list.filter(t => t.ok).map(t => t.m.id), note: Object.fromEntries(list.map(t => [t.m.id, t.why])), cancel: 'Cancel',
      overlay: { ring: { x: src!.x, y: src!.y, r: rangeOf(ctx.g(), pi, inst) + src!.r }, lines: list.map(t => ({ a: { x: src!.x, y: src!.y }, b: { x: t.m.x, y: t.m.y }, ok: t.ok })) } });
    if (!target) return false;
  }
  const friendlyPick = async (title: string, ids: string[], max = 1) => {
    const out: string[] = [];
    for (let k = 0; k < max; k++) { const t = await ctx.pickModel({ who: pi, title: `${title}${max > 1 ? ` (${k + 1} of up to ${max})` : ''}`, ids: ids.filter(i => !out.includes(i)), cancel: k === 0 ? 'Cancel' : 'Done' }); if (!t) break; out.push(t); }
    return out;
  };
  const myModels = alive(g0).filter(m => m.owner === pi);
  if (['hold-the-line', 'last-stand'].includes(id)) { targets = await friendlyPick(`${d.name}: pick a friendly model`, myModels.filter(m => id !== 'last-stand' || (!m.lastStandUsed && !m.fx.some(f => f.kind === 'lastStand'))).map(m => m.id)); if (!targets.length) return false; }
  if (['bar-tray', 'closing-time', 'last-orders'].includes(id)) { targets = await friendlyPick(`${d.name}: pick a friendly model`, myModels.map(m => m.id), bonus ? 2 : 1); if (!targets.length) return false; }
  if (id === 'med-kit' || id === 'rally-the-crew') { const r = id === 'med-kit' ? (bonus ? 4 : 1) : (bonus ? 4 : 2); targets = await friendlyPick(`${d.name}: friendly model within ${r}″ (may be ${src!.name})`, myModels.filter(m => m.id === src!.id || edgeDist(m, src!) <= r + 1e-6).map(m => m.id)); if (!targets.length) return false; }
  if (id === 'flying-drunk') { targets = await friendlyPick('Flying Drunk: which of your models flies?', myModels.filter(m => !isBB(m, 'sal')).map(m => m.id)); if (!targets.length) return false; }
  let shoeCombo: string | null = null;
  if (id === 'left-shoe' || id === 'right-shoe') { const other = g0.players[pi].hand.find(c => idOf(c) === (id === 'left-shoe' ? 'right-shoe' : 'left-shoe'));
    if (other) { const c = await ctx.choose({ who: pi, title: `${d.name}: move 2″ — or discard the other shoe for 8″?`, options: [{ label: 'Move 2″', value: '2' }, { label: `Combo: discard ${cardDef(other).name} — move 8″`, value: '8' }], cancel: 'Cancel' }); if (!c) return false; if (c === '8') shoeCombo = other; } }
  let bouncerTarget = -1;
  if (id === 'the-bouncer') { const opp = g0.players.map((_, i) => i).filter(i => i !== pi && !g0.players[i].out); bouncerTarget = opp.length === 1 ? opp[0] : (await ctx.choose({ who: pi, title: 'The Bouncer: which opponent loses an Order Token?', options: opp.map(i => ({ label: g0.players[i].name, value: i })), cancel: 'Cancel' })) ?? -1; if (bouncerTarget < 0) return false; }

  // ---- pay ----
  ctx.update(x => {
    const p = x.players[pi];
    if (opts.fromPalm) { p.palmed = null; } else p.hand = p.hand.filter(c => c !== inst);
    x.discard.push(inst);
    if (shoeCombo) { p.hand = p.hand.filter(c => c !== shoeCombo); x.discard.push(shoeCombo); }
    const a = x.activation;
    if (a && !opts.noSlot && x.models.find(m => m.id === a.modelId)?.owner === pi && !BAR_TAB_REACTION(x, pi, inst)) {
      if (opts.asFree || d.type === 'Free') a.buffUsed = true; else if (d.type === 'Order') a.actionUsed = true;
    }
    log(x, `🃏 ${p.name} plays ${d.name}${opts.fromPalm ? ' (palmed, as the Free Action)' : ''}${shoeCombo ? ` + ${cardDef(shoeCombo).name} (combo)` : ''}${bonus ? ' — archetype bonus active' : ''}.`, pi);
  });
  const r = await respond(ctx, pi, inst);
  if (r.cancelled) return true;
  // ---- resolve ----
  const M = (mid: string) => ctx.g().models.find(m => m.id === mid)!;
  if (RANGED[id]) {
    const s = RANGED[id];
    if (s.noRoll) { // Bar Tab: counts as a ranged card (Retaliation if engaged), no roll, no defence
      const a = src!; const eng = engagedWith(ctx.g(), a);
      for (const e of eng) { if (M(a.id).ko) break; await runAttack(ctx, { kind: 'ff', attId: e.id, defId: a.id, free: true, why: 'Retaliation', noRetaliation: true }); }
      if (!M(a.id).ko) ctx.update(x => changeBlood(x, target!, -3, pi, 'Bar Tab', 'card')); else ctx.update(x => log(x, 'Bar Tab is cancelled — the thrower was KO\'d.'));
    } else {
      await runAttack(ctx, { kind: 'ranged', attId: src!.id, defId: target!, card: inst, dice: s.dice, range: rangeOf(ctx.g(), pi, inst), ignoreCover: s.ignoreCover, noBonusDef: s.noBonusDef,
        onHit: (x, att, def) => {
          if (id === 'cue-ball') { def.fx.push({ kind: 'noGOOMW', n: 1, until: 'turn', src: 'Cue Ball' }); log(x, `${def.name} can't use Get Out of My Way until ${x.players[pi].name}'s next turn.`, pi); }
          if (id === 'pool-cue') push(x, def, att, bonus ? 3 : 2, 'Pool Cue');
          if (id === 'ashtray') { const rad = bonus ? 3 : 2; for (const o of x.models.filter(m => !m.ko && m.id !== def.id && edgeDist(m, def) <= rad + 1e-6)) changeBlood(x, o.id, -1, pi, 'Ashtray splash', 'card'); }
        } });
      if (id === 'cue-ball' && bonus) ctx.update(x => { drawCards(x, pi, 1); log(x, `${x.players[pi].name} draws 1 (Barfly).`, pi); });
    }
  } else switch (id) {
    case 'broken-bottle': ctx.update(x => { const m = x.models.find(mm => mm.id === src!.id)!; const n = bonus && m.kind === 'scrapper' ? 2 : 1; addFx(m, { kind: 'atk', n, until: 'activation', src: 'Broken Bottle', fromCard: true, ffOnly: true }); log(x, `${m.name}: +${n} attack die on Fist Fights this activation.`, pi); }); break;
    case 'knuckle-down': ctx.update(x => { const m = x.models.find(mm => mm.id === src!.id)!; const n = m.kind === 'brute' ? 2 : 1; addFx(m, { kind: 'atk', n, until: 'nextFF', src: 'Knuckle Down', fromCard: true, ffOnly: true }); log(x, `${m.name}: next Fist Fight this activation +${n} attack ${n === 1 ? 'die' : 'dice'}.`, pi); }); break;
    case 'cheap-shot': ctx.update(x => { const m = x.models.find(mm => mm.id === src!.id)!; addFx(m, { kind: 'critRange', n: 1, until: 'nextFF', src: 'Cheap Shot', fromCard: true }); if (bonus) addFx(m, { kind: 'cheapExtra', n: 1, until: 'nextFF', src: 'Cheap Shot (Grifter)', fromCard: true }); log(x, `${m.name}: next Fist Fight crits on Skill −1 / exactly / +1${bonus ? '; on a Crit the target loses 1 extra blood' : ''}.`, pi); }); break;
    case 'hold-the-line': ctx.update(x => { const m = x.models.find(mm => mm.id === targets[0])!; addFx(m, { kind: 'def', n: 2, until: 'nextAttack', src: 'Hold the Line' }); if (bonus) addFx(m, { kind: 'critOne', n: 1, until: 'nextAttack', src: 'Hold the Line (Bruiser)' }); log(x, `${m.name}: +2 defence dice against its next attack${bonus ? '; Crits against it deal 1' : ''} (until resolved or the End Phase).`, pi); }); break;
    case 'bar-tray': ctx.update(x => targets.forEach(t => { const m = x.models.find(mm => mm.id === t)!; addFx(m, { kind: 'def', n: 1, until: 'nextAttack', src: 'Bar Tray' }); log(x, `${m.name}: +1 defence die against its next attack.`, pi); })); break;
    case 'get-him-lads': ctx.update(x => { const sc = x.models.filter(m => !m.ko && m.owner === pi && m.kind === 'scrapper'); sc.forEach(m => { addFx(m, { kind: 'atk', n: 1, until: 'activation', src: 'Get Him Lads', fromCard: true, ffOnly: true }); if (bonus) addFx(m, { kind: 'def', n: 1, until: 'activation', src: 'Get Him Lads (Mob Boss)' }); }); log(x, `Get Him Lads: ${sc.length} Scrapper(s) +1 attack die on Fist Fights${bonus ? ' and +1 defence die' : ''} until the end of this activation.`, pi); }); break;
    case 'closing-time': ctx.update(x => targets.forEach(t => { const m = x.models.find(mm => mm.id === t)!; addFx(m, { kind: 'atk', n: 1, until: 'activation', src: 'Closing Time', fromCard: true, ffOnly: true }); addFx(m, { kind: 'def', n: 1, until: 'activation', src: 'Closing Time' }); log(x, `${m.name}: +1 attack die and +1 defence die until the end of this activation.`, pi); })); break;
    case 'last-orders': ctx.update(x => targets.forEach(t => { changeBlood(x, t, 3, null, 'Last Orders', 'card'); const m = x.models.find(mm => mm.id === t)!; addFx(m, { kind: 'atk', n: 1, until: 'turn', src: 'Last Orders' }); log(x, `${m.name}: +1 attack die until the end of the turn.`, pi); })); break;
    case 'med-kit': ctx.update(x => changeBlood(x, targets[0], 3, null, 'Med Kit', 'card')); break;
    case 'rally-the-crew': ctx.update(x => changeBlood(x, targets[0], bonus ? 3 : 2, null, 'Rally the Crew', 'card')); break;
    case 'second-wind': ctx.update(x => { const n = drawCards(x, pi, bonus ? 3 : 2); log(x, `${x.players[pi].name} draws ${n} (Second Wind).`, pi); }); break;
    case 'last-stand': ctx.update(x => { const m = x.models.find(mm => mm.id === targets[0])!; addFx(m, { kind: 'lastStand', n: 1, until: 'turn', src: 'Last Stand' }); log(x, `${m.name} is braced: the next time it would be KO'd by an attack or card it keeps 1 blood (once per game).`, pi); }); break;
    case 'left-shoe': case 'right-shoe': {
      const m = src!; if (isBB(m, 'sal')) { ctx.update(x => log(x, 'Big Sal can\'t be moved by card effects (Dead Weight).', pi)); break; }
      const dist = shoeCombo ? 8 : 2;
      const p = await ctx.move({ who: pi, title: `${d.name}: move ${m.name} up to ${dist}″ (no Retaliation)`, modelId: m.id, max: dist, mustEndUnoccupied: true });
      if (p) ctx.update(x => { const mm = x.models.find(k => k.id === m.id)!; mm.x = p.x; mm.y = p.y; log(x, `${mm.name} moves (${d.name}, no Retaliation).`, pi); });
      if (id === 'left-shoe' && bonus) ctx.update(x => { drawCards(x, pi, 1); log(x, `${x.players[pi].name} draws 1 (Barfly).`, pi); });
      break; }
    case 'flying-drunk': {
      const m = M(targets[0]);
      const p = await ctx.move({ who: pi, title: `Flying Drunk: move ${m.name} up to 8″ (over Clutter, not through models)`, modelId: m.id, max: 8, path: { ignoreTerrain: true }, mustEndUnoccupied: true });
      if (p) ctx.update(x => { const mm = x.models.find(k => k.id === m.id)!; mm.x = p.x; mm.y = p.y; log(x, `${mm.name} flies (no Retaliation).`, pi);
        if (bonus) engagedWith(x, mm).forEach(e => changeBlood(x, e.id, -2, pi, 'Flying Drunk (Bruiser)', 'card')); });
      break; }
    case 'the-bouncer': ctx.update(x => { const p = x.players[bouncerTarget]; if (p.orderTokens > 0) { p.orderTokens--; log(x, `${p.name} loses 1 Order Token (The Bouncer) → ${p.orderTokens}.`, pi); } else log(x, `${p.name} has no Order Tokens — The Bouncer has no effect.`, pi); }); break;
    case 'daily-special': ctx.update(x => { x.players[pi].freeActs.push({ model: null, src: 'Daily Special' }); log(x, `${x.players[pi].name} gains 1 extra activation token (Daily Special) — it can activate any friendly model, even one already activated.`, pi); }); break;
    default: ctx.update(x => log(x, `${d.name}: ${d.text} (resolve by hand — see the card).`, pi));
  }
  if (r.stealTo !== null) ctx.update(x => steal(x, inst, r.stealTo!));
  return true;
}

/** Greasy Floor window when an enemy declares Leg It / Shove Through. */
export async function greasyFloorWindow(ctx: Ctx, moverId: string) {
  const g = ctx.g(); const mover = g.models.find(m => m.id === moverId)!;
  if (isBB(mover, 'bessie')) return;
  for (const op of g.players.map((_, i) => i).filter(i => i !== mover.owner)) {
    const inst = ctx.g().players[op].hand.find(c => idOf(c) === 'greasy-floor'); if (!inst) continue;
    const c = await ctx.choose({ who: op, title: `${ctx.g().players[op].name}: play Greasy Floor?`, text: `${mover.name} declared ${ctx.g().activation?.option === 'legit' ? 'Leg It' : 'Shove Through'} — Greasy Floor makes its movement 0″.`, options: [{ label: '🃏 Greasy Floor', value: 'y', who: op, kind: 'react' }, { label: 'No', value: 'n', who: op, kind: 'ghost' }], cancel: null });
    if (c !== 'y') continue;
    const bonus = hasBonus(ctx.g(), op, inst);
    ctx.update(x => { const p = x.players[op]; p.hand = p.hand.filter(k => k !== inst); x.discard.push(inst); log(x, `🃏 ${p.name} plays Greasy Floor!`, op); });
    const r = await respond(ctx, op, inst); if (r.cancelled) continue;
    ctx.update(x => { const a = x.activation; if (a) { if (a.option === 'legit') { a.leg = 2; a.used = 0; } else a.used = 1e-6; } log(x, `${mover.name} slips: movement 0″ this action (the activation is still spent; a buff card is still allowed).`, op); });
    if (bonus) {
      const cands = alive(ctx.g()).filter(m => m.owner === op && inCover(ctx.g(), mover, m));
      if (cands.length) { const who = await ctx.pickModel({ who: op, title: 'Greasy Floor (Barfly): move one of your models in cover 2″ for free', ids: cands.map(m => m.id), cancel: 'Skip' });
        if (who) { const p = await ctx.move({ who: op, title: 'Greasy Floor: free 2″ move', modelId: who, max: 2, mustEndUnoccupied: true }); if (p) ctx.update(x => { const m = x.models.find(k => k.id === who)!; m.x = p.x; m.y = p.y; log(x, `${m.name} moves 2″ (Greasy Floor, Barfly).`, op); }); } }
    }
    if (r.stealTo !== null) ctx.update(x => steal(x, inst, r.stealTo!));
    return;
  }
}
export { isBloodied };
