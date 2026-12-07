// One attack (Fist Fight or ranged Gear card) from declaration to damage, with every reaction window from FullRules §07.
import type { Game, Model } from '../game';
import { stats, gangUp, inCover, isBloodied, edgeDist, engagedWith, changeBlood, log, cardDef, drawCards } from '../game';
import { classifyAttack, classifyDefence } from '../combat';
import { d20 } from '../rng';
import type { Ctx, Opt, DieView, AttackView } from './ctx';
import { isBB, fxSum, consumeFx, canDA, spendDA, bbDaCost, hasBonus, sigFree, markSig, inRange, losBlocker, archOf, push } from './engine';
import { respond } from './respond';

export interface AttackSpec {
  kind: 'ff' | 'ranged'; attId: string; defId: string; free?: boolean; why?: string;
  card?: string; dice?: number; range?: number; ignoreCover?: boolean; noBonusDef?: boolean; noReactions?: boolean; noRetaliation?: boolean;
  frenzySecond?: boolean; checkReach?: boolean; extraDice?: number;
  onHit?: (x: Game, att: Model, def: Model, r: { net: number; crits: number }) => void;
}
export interface AttackResult { cancelled: boolean; net: number; hit: boolean; defId: string; }

/** Resolve with the defender's best block assignment; critDmg = damage a Crit deals (Hold the Line Bruiser bonus: 1). */
export function resolveDice(atk: string[], def: string[], critDmg = 2) {
  const crits = atk.filter(a => a === 'crit').length, hits = atk.filter(a => a === 'hit').length;
  const critBlocks = def.filter(d => d === 'critblock').length, blocks = def.filter(d => d === 'block').length;
  const byBlocks = Math.min(blocks, hits);
  const remaining = crits * critDmg + (hits - byBlocks);
  const byCrit = Math.min(critBlocks * 2, remaining);
  return { crits, hits, critBlocks, blocks, raw: crits * critDmg + hits, net: remaining - byCrit, byBlocks, byCrit };
}
const takeCard = (x: Game, pi: number, prefix: string) => { const c = x.players[pi].hand.find(k => k.startsWith(prefix + '#')); if (!c) return null; x.players[pi].hand = x.players[pi].hand.filter(k => k !== c); x.discard.push(c); return c; };
const holds = (g: Game, pi: number, id: string) => g.players[pi].hand.some(k => k.startsWith(id + '#'));

export async function runAttack(ctx: Ctx, spec: AttackSpec): Promise<AttackResult> {
  const M = (id: string) => ctx.g().models.find(m => m.id === id)!;
  let attId = spec.attId, defId = spec.defId;
  const atkPi = M(attId).owner;
  const ff = spec.kind === 'ff';
  const free = !!spec.free;
  const why = spec.why ?? (ff ? (free ? 'free Fist Fight' : 'Fist Fight') : cardDef(spec.card!)?.name ?? 'ranged attack');
  const lines: string[] = [];
  const out = (cancelled: boolean, net = 0, hit = false): AttackResult => ({ cancelled, net, hit, defId });
  // Lenny's Didn't See That Coming: the next ranged attack this turn ignores cover and allows no Reaction cards
  let dstc = false;
  if (!ff && spec.card && ctx.g().players[atkPi].used[`t${ctx.g().turn}:dstc`] === 1) { dstc = true; ctx.update(x => { x.players[atkPi].used[`t${x.turn}:dstc`] = 2; log(x, `✦ Didn't See That Coming: ${why} ignores cover; no Reaction cards against it.`, atkPi); }); }
  const noCards = !!spec.noReactions || dstc;           // no Reaction cards
  const noReact = !!spec.noReactions;                   // no reactions at all (Dirty Work / He Started It!)
  ctx.update(x => log(x, `⚔ ${M(attId).name} → ${M(defId).name}: ${why}.`, atkPi));

  // ranged card while engaged: everyone engaging the attacker swings first
  if (!ff && !spec.noRetaliation) {
    const eng = engagedWith(ctx.g(), M(attId));
    if (eng.length) {
      ctx.update(x => log(x, `⚠ Retaliation: ${eng.map(e => e.name).join(', ')} swing first (ranged card while engaged).`, atkPi));
      for (const e of eng) { if (M(attId).ko) break; if (M(e.id).ko) continue; await runAttack(ctx, { kind: 'ff', attId: e.id, defId: attId, free: true, why: 'Retaliation', noRetaliation: true }); }
      if (M(attId).ko) { ctx.update(x => log(x, `${why} is cancelled — the attacker was KO'd.`)); return out(true); }
    }
  }

  // ---------- before the roll: defender's reactions ----------
  const reach = () => { const a = M(attId), d = M(defId); if (a.ko || d.ko) return false; if (ff) return edgeDist(a, d) <= 1 + 1e-6; if (spec.checkReach === false) return true; return inRange(a, d, spec.range ?? 99) && !losBlocker(ctx.g(), a, d); };
  const used = new Set<string>();
  for (let guard = 0; guard < 8 && !noReact; guard++) {
    const g = ctx.g(); const a = M(attId), d = M(defId); const dp = d.owner;
    const opts: Opt<string>[] = [];
    if (!noCards && holds(g, dp, 'he-started-it') && !used.has('hsi')) opts.push({ label: `🃏 He Started It! (a friend within 6″ hits ${a.name} first)`, value: 'hsi', who: dp, kind: 'react' });
    if (!ff && spec.card && !noCards && holds(g, dp, 'duck') && !used.has('duck')) opts.push({ label: `🦆 Duck! (redirect to a model within 2″)`, value: 'duck', who: dp, kind: 'react' });
    if (!ff && isBB(d, 'tiny') && canDA(g, d, 1) && !used.has('ym')) opts.push({ label: `🩸 You Missed (1 blood: move ${isBloodied(d) ? 4 : 2}″ first)`, value: 'ym', who: dp, kind: 'react' });
    if (isBB(d, 'malone') && sigFree(g, dp) && !used.has('bmu')) opts.push({ label: `✦ Back Me Up, Lads (engaged Scrappers within 4″ swing at ${a.name})`, value: 'bmu', who: dp, kind: 'react' });
    if (!d.fx.some(f => f.kind === 'noGOOMW') && canDA(g, d, 1) && !used.has('goomw') && !(isBB(d, 'maggie') && g.players[dp].used[`t${g.turn}:frenzy`])) opts.push({ label: `🩸 Get Out of My Way (1 blood: move up to ${isBloodied(d) ? 5 : 3}″)`, value: 'goomw', who: dp, kind: 'react' });
    if (!opts.length) break;
    const pick = await ctx.choose({ who: dp, title: `${g.players[dp].name}: react before the roll?`, text: `${a.name} is about to attack ${d.name} (${why}).`, options: [...opts, { label: 'No reaction', value: 'no', who: dp, kind: 'ghost' }], cancel: null });
    if (!pick || pick === 'no') break;
    used.add(pick);
    if (pick === 'hsi') {
      const helpers = ctx.g().models.filter(m => !m.ko && m.owner === dp && (edgeDist(m, M(attId)) <= 6 || edgeDist(m, M(defId)) <= 6));
      const h = await ctx.pickModel({ who: dp, title: 'He Started It!: which friendly model hits first?', ids: helpers.map(m => m.id), cancel: 'Never mind' });
      if (!h) { used.delete('hsi'); continue; }
      let inst = ''; ctx.update(x => { inst = takeCard(x, dp, 'he-started-it')!; log(x, `🃏 ${x.players[dp].name} plays He Started It!`, dp); });
      const r = await respond(ctx, dp, inst); if (r.cancelled) continue;
      const n = hasBonus(ctx.g(), dp, inst) ? 2 : 1;
      await runAttack(ctx, { kind: 'ranged', attId: h, defId: attId, dice: n, why: 'He Started It!', noReactions: true, noRetaliation: true, checkReach: false });
      if (r.stealTo !== null) ctx.update(x => { const i = x.discard.lastIndexOf(inst); if (i >= 0) { x.discard.splice(i, 1); x.players[r.stealTo!].hand.push(inst); } });
      if (M(attId).ko) { ctx.update(x => log(x, `${why} never happens — the attacker was KO'd.`)); return out(true); }
    } else if (pick === 'duck') {
      const d0 = M(defId); const cands = ctx.g().models.filter(m => !m.ko && m.id !== d0.id && edgeDist(m, d0) <= 2);
      if (!cands.length) { ctx.update(x => log(x, 'Duck!: nobody within 2″ to redirect to.')); used.delete('duck'); continue; }
      const t = await ctx.pickModel({ who: dp, title: 'Duck!: redirect the attack to…', ids: cands.map(m => m.id), cancel: 'Never mind' });
      if (!t) { used.delete('duck'); continue; }
      let inst = ''; ctx.update(x => { inst = takeCard(x, dp, 'duck')!; log(x, `🦆 ${x.players[dp].name} plays Duck!`, dp); });
      const r = await respond(ctx, dp, inst); if (r.cancelled) continue;
      ctx.update(x => { log(x, `${why} is redirected to ${x.models.find(m => m.id === t)!.name} (ignoring range and LoS).`, dp); if (hasBonus(x, dp, inst)) { drawCards(x, dp, 1); log(x, `${x.players[dp].name} draws 1 (Grifter).`, dp); } });
      defId = t; spec = { ...spec, checkReach: false };
    } else if (pick === 'ym' || pick === 'goomw') {
      const d0 = M(defId); const max = pick === 'ym' ? (isBloodied(d0) ? 4 : 2) : (isBloodied(d0) ? 5 : 3);
      const p = await ctx.move({ who: dp, title: `${pick === 'ym' ? 'You Missed' : 'Get Out of My Way'}: move ${d0.name} up to ${max}″`, modelId: d0.id, max, path: pick === 'goomw' && isBloodied(d0) ? { ignoreEnemies: true } : {}, mustEndUnoccupied: true });
      if (!p) { used.delete(pick); continue; }
      ctx.update(x => { const m = x.models.find(mm => mm.id === d0.id)!; spendDA(x, m, 1, pick === 'ym' ? 'You Missed' : 'Get Out of My Way'); m.x = p.x; m.y = p.y; log(x, `${m.name} moves (no Retaliation).`, m.owner); });
    } else if (pick === 'bmu') {
      const mal = M(defId); ctx.update(x => { markSig(x, dp); log(x, `✦ Back Me Up, Lads!`, dp); });
      const lads = ctx.g().models.filter(m => !m.ko && m.owner === dp && m.kind === 'scrapper' && edgeDist(m, mal) <= 4 && edgeDist(m, M(attId)) <= 1 + 1e-6);
      if (!lads.length) ctx.update(x => log(x, 'No friendly Scrapper is engaged with the attacker — no effect.', dp));
      for (const l of lads) { if (M(attId).ko) break; await runAttack(ctx, { kind: 'ff', attId: l.id, defId: attId, free: true, why: 'Back Me Up, Lads', noRetaliation: true }); }
      if (M(attId).ko) { ctx.update(x => log(x, `${why} never happens — the attacker was KO'd.`)); return out(true); }
    }
  }
  if (!reach()) { ctx.update(x => log(x, `${why}: ${M(defId).name} is no longer ${ff ? 'engaged' : 'in range / line of sight'} — the attack misses.`, atkPi)); await finish(ctx, attId, defId, ff, free); return out(false); }

  // ---------- dice ----------
  const a0 = M(attId), d0 = M(defId); const A = stats(a0); void d0;
  const maloneNear = a0.kind === 'scrapper' && ctx.g().models.some(m => !m.ko && m.owner === a0.owner && isBB(m, 'malone') && edgeDist(a0, m) <= 4);
  const skill = maloneNear ? 13 : A.skill;
  const mods: string[] = [];
  let nDice: number; let critLo = skill, critHi = skill;
  let cot = false, ftr = false;
  const cotBloodied = () => cot && isBloodied(M(attId));
  const calcDice = () => {
    const a = M(attId), d = M(defId); let n: number; const mm: string[] = [];
    if (ff) {
      n = A.atk; mm.push(`Atk ${A.atk}`);
      if (isBB(a, 'maggie') && !spec.frenzySecond) { const k = Math.min(2, Math.floor((a.maxBlood - a.blood) / 2)); if (k) { n += k; mm.push(`+${k} The More It Hurts`); } }
      if (isBB(a, 'mcgee') && d.blood < d.maxBlood) { n += 1; mm.push('+1 Low Tactics'); }
      if (!free) { const gu = gangUp(ctx.g(), a, d); if (gu) { n += gu; mm.push(`+${gu} Gang Up`); } }
      const act = ctx.g().activation;
      if (!free && act?.modelId === a.id && act.option === 'syg' && a.kind === 'scrapper') { n += 1; mm.push('+1 Stand Your Ground'); }
      const turnFx = a.fx.filter(f => f.kind === 'atk' && !f.fromCard && (f.until === 'turn'));
      turnFx.forEach(f => { n += f.n; mm.push(`+${f.n} ${f.src}`); });
      if (!free && !spec.frenzySecond) a.fx.filter(f => f.kind === 'atk' && (f.fromCard || f.until !== 'turn')).forEach(f => { n += f.n; mm.push(`+${f.n} ${f.src}`); });
      if (cot) { n += 2; mm.push('+2 Come On Then!'); }
      if (spec.extraDice) { n += spec.extraDice; mm.push(`+${spec.extraDice} ${why}`); }
    } else {
      n = spec.dice ?? 1; mm.push(`${n} ${n === 1 ? 'die' : 'dice'} (${why})`);
      if (spec.card?.startsWith('pickled-egg-jar') && hasBonus(ctx.g(), atkPi, spec.card) && inCover(ctx.g(), d, a)) { n = 3; mm.push('3 dice (Barfly: in cover)'); }
    }
    const less = fxSum(d, 'lessDice'); if (less) { n -= less; mm.push(`−${less} Last Warning`); }
    const fix = (globalThis as unknown as { __tbFixDice?: number }).__tbFixDice ?? 0; if (fix && ctx.fixMode()) { n += fix; mm.push(`${fix > 0 ? '+' : ''}${fix} (manual fix)`); }
    nDice = Math.max(1, n); mods.splice(0, mods.length, ...mm);
    const cr = !free && ff ? a.fx.filter(f => f.kind === 'critRange').reduce((k, f) => Math.max(k, f.n), 0) : 0;
    critLo = skill - (cr ? 1 : 0) - (cotBloodied() && !cr ? 1 : 0); critHi = skill + (cr ? 1 : 0);
  };
  calcDice();
  const coverPiece = inCover(ctx.g(), M(attId), M(defId));
  const ignoreCover = !!spec.ignoreCover || dstc || cotBloodied();
  let atk: DieView[] | null = null, def: DieView[] | null = null;
  let defBonus = 0; const defMods: string[] = [];
  const v = (note?: string, result?: AttackView['result']): AttackView => {
    const d = M(defId); const cover = !!coverPiece && !(spec.ignoreCover || dstc || cotBloodied());
    return { title: why, attId, defId, kind: spec.kind, mods: [...mods, ...defMods], skill, critLo, critHi, defValue: cover ? stats(d).defCover : stats(d).def, nDice: nDice!, nDef: 0, atk, def, note, result };
  };
  // attacker's pre-roll Desperate Acts
  for (let guard = 0; guard < 4; guard++) {
    const a = M(attId); const g = ctx.g(); const btn: Opt<string>[] = [];
    if (ff && !free && !spec.frenzySecond && !cot && canDA(g, a, 1)) btn.push({ label: `🩸 Come On Then! (1 blood: +2 dice${isBloodied(a) ? ', crit Skill−1, ignore cover' : ''})`, value: 'cot', who: atkPi, kind: 'alt' });
    if (ff && isBB(a, 'maggie') && !ftr && canDA(g, a, 1)) btn.push({ label: `🩸 Feed the Rage (1 blood: +2 dice${isBloodied(a) ? ', push 2″ on a hit' : ''})`, value: 'ftr', who: atkPi, kind: 'alt' });
    if (isBB(a, 'lenny') && !a.fx.some(f => f.kind === 'autoHit') && canDA(g, a, bbDaCost(a))) btn.push({ label: `🩸 On the House (${bbDaCost(a)} blood: one die auto-succeeds)`, value: 'oth', who: atkPi, kind: 'alt' });
    const pick = btn.length ? await ctx.attack(v(), [{ label: `Roll ${nDice!} attack ${nDice! === 1 ? 'die' : 'dice'} 🎲`, value: 'roll', who: atkPi, kind: 'main' }, ...btn]) : 'roll';
    if (pick === 'roll') break;
    if (pick === 'cot') { ctx.update(x => spendDA(x, x.models.find(m => m.id === attId)!, 1, 'Come On Then!')); cot = true; }
    if (pick === 'ftr') { ctx.update(x => { const m = x.models.find(mm => mm.id === attId)!; spendDA(x, m, 1, 'Feed the Rage'); m.fx.push({ kind: 'atk', n: 2, until: 'nextFF', src: 'Feed the Rage' }); if (isBloodied(m)) m.fx.push({ kind: 'pushOnHit', n: 2, until: 'nextFF', src: 'Feed the Rage' }); }); ftr = true; }
    if (pick === 'oth') ctx.update(x => { const m = x.models.find(mm => mm.id === attId)!; spendDA(x, m, bbDaCost(m), 'On the House'); m.fx.push({ kind: 'autoHit', n: 1, until: 'turn', src: 'On the House' }); });
    calcDice();
  }
  const cls = (dv: DieView) => (dv.removed ? 'miss' : dv.auto ? 'hit' : classifyAttack(dv.v, skill, critLo, critHi));
  const roll = () => d20();
  atk = Array.from({ length: nDice! }, () => ({ v: roll(), res: '' }));
  if (M(attId).fx.some(f => f.kind === 'autoHit')) { atk[0] = { v: 0, res: 'hit', auto: true }; ctx.update(x => { const m = x.models.find(mm => mm.id === attId)!; m.fx = m.fx.filter(f => f.kind !== 'autoHit'); log(x, 'On the House: one die automatically succeeds.', atkPi); }); }
  const relabel = () => { atk!.forEach(dv => { dv.res = cls(dv); }); };
  relabel();
  if (!ff && isBB(M(defId), 'barry')) { // Thick Skull: the attacker must reroll 1 die — sim rerolls the best one
    const order = atk.map((dv, i) => ({ i, s: dv.res === 'crit' ? 3 : dv.res === 'hit' ? 2 : 0 })).sort((p, q) => q.s - p.s);
    if (order[0] && order[0].s > 0 && !atk[order[0].i].auto) { const i = order[0].i; const old = atk[i].v; atk[i].v = roll(); relabel(); ctx.update(x => log(x, `Thick Skull: ${M(attId).name} rerolls a ${old} → ${atk![i].v}.`, M(defId).owner)); }
  }
  lines.push(`🎲 ${M(attId).name} rolls ${nDice!} vs Skill ${skill}${critLo !== critHi || critLo !== skill ? ` (crit ${critLo}–${critHi})` : ''}: [${atk.map(d => d.auto ? 'auto' : d.v).join(' ')}]`);
  ctx.update(x => log(x, lines[lines.length - 1], atkPi));
  // ---------- after the attack roll, before defence: reactions & rerolls ----------
  let whoopsMiss = false; let digIn = false;
  for (let guard = 0; guard < 10; guard++) {
    const g = ctx.g(); const a = M(attId), d = M(defId); const dp = d.owner;
    const live = atk.filter(x => !x.removed).length;
    const btn: Opt<string>[] = [];
    if (!noCards) {
      if (holds(g, dp, 'pocket-sand') && live > 1) btn.push({ label: '🃏 Pocket Sand (remove 1 attack die)', value: 'ps', who: dp, kind: 'react' });
      if (holds(g, dp, 'trash-can-lid')) btn.push({ label: '🃏 Trash Can Lid (+defence die)', value: 'tcl', who: dp, kind: 'react' });
      if (holds(g, dp, 'whoops')) btn.push({ label: '🃏 Whoops! (move 2″ — miss if no longer in reach)', value: 'wh', who: dp, kind: 'react' });
    }
    if (!noReact && !digIn && canDA(g, d, 1)) btn.push({ label: `🩸 Dig In (1 blood: +${isBloodied(d) ? 3 : 2} defence dice)`, value: 'dig', who: dp, kind: 'react' });
    const act = g.activation;
    if (act && g.models.find(m => m.id === act.modelId)?.owner === atkPi && !act.buffUsed && holds(g, atkPi, 'lucky-shoe')) btn.push({ label: '🃏 Lucky Shoe (reroll your dice)', value: 'ls', who: atkPi, kind: 'alt' });
    if (isBB(a, 'colonel') && !g.players[atkPi].used[`t${g.turn}:calc`]) btn.push({ label: '✦ Calculated (reroll 1 die, once per turn)', value: 'calc', who: atkPi, kind: 'alt' });
    const landed = atk.filter(x => cls(x) !== 'miss').length;
    if (!btn.length) break;
    const pick = await ctx.attack(v(landed ? undefined : 'Nothing landed.'), [{ label: landed ? 'Roll defence 🛡' : 'Continue', value: 'go', who: dp, kind: 'main' }, ...btn]);
    if (pick === 'go' || typeof pick !== 'string') break;
    const play = async (prefix: string, name: string) => { let inst = ''; ctx.update(x => { inst = takeCard(x, dp, prefix)!; log(x, `🃏 ${x.players[dp].name} plays ${name}.`, dp); }); const r = await respond(ctx, dp, inst); return { inst, ok: !r.cancelled }; };
    if (pick === 'ps') { const r = await play('pocket-sand', 'Pocket Sand'); if (!r.ok) continue;
      const k = await ctx.attack(v(), [], { side: 'atk', who: dp, text: 'Pocket Sand: tap the attack die to remove' });
      if (typeof k === 'object') { atk[k.die].removed = true; relabel(); ctx.update(x => { log(x, `Pocket Sand removes a ${atk![k.die].v}.`, dp); if (hasBonus(x, dp, r.inst)) { drawCards(x, dp, 1); log(x, `${x.players[dp].name} draws 1 (Grifter).`, dp); } }); } }
    if (pick === 'tcl') { const r = await play('trash-can-lid', 'Trash Can Lid'); if (r.ok) { const n = hasBonus(ctx.g(), dp, r.inst) ? 2 : 1; defBonus += n; defMods.push(`+${n} def Trash Can Lid`); } }
    if (pick === 'dig') { ctx.update(x => spendDA(x, x.models.find(m => m.id === defId)!, 1, 'Dig In')); const n = isBloodied(M(defId)) ? 3 : 2; defBonus += n; defMods.push(`+${n} def Dig In`); digIn = true; }
    if (pick === 'wh') { const r = await play('whoops', 'Whoops!'); if (!r.ok) continue; const n = hasBonus(ctx.g(), dp, r.inst) ? 3 : 2;
      const p = await ctx.move({ who: dp, title: `Whoops!: move ${M(defId).name} up to ${n}″`, modelId: defId, max: n, mustEndUnoccupied: true });
      if (p) ctx.update(x => { const m = x.models.find(mm => mm.id === defId)!; m.x = p.x; m.y = p.y; log(x, `${m.name} slips away (no Retaliation).`, dp); });
      const a2 = M(attId), d2 = M(defId);
      if (ff ? edgeDist(a2, d2) > 1 + 1e-6 : (spec.range !== undefined && spec.checkReach !== false && !inRange(a2, d2, spec.range))) { whoopsMiss = true; ctx.update(x => log(x, `Whoops! — ${d2.name} is out of reach: the attack misses.`, dp)); break; } }
    if (pick === 'ls') { let inst = ''; ctx.update(x => { inst = takeCard(x, atkPi, 'lucky-shoe')!; if (x.activation) x.activation.buffUsed = true; log(x, `🃏 ${x.players[atkPi].name} plays Lucky Shoe.`, atkPi); });
      const r = await respond(ctx, atkPi, inst); if (r.cancelled) continue;
      const n = hasBonus(ctx.g(), atkPi, inst) ? 2 : 1;
      for (let k = 0; k < n; k++) { const t = await ctx.attack(v(), [{ label: 'Done rerolling', value: 'done', who: atkPi, kind: 'ghost' }], { side: 'atk', who: atkPi, text: `Lucky Shoe: tap a die to reroll (${n - k} left)` }); if (typeof t !== 'object') break; const old = atk[t.die].v; atk[t.die] = { v: roll(), res: '' }; relabel(); ctx.update(x => log(x, `Lucky Shoe: ${old} → ${atk![t.die].v}.`, atkPi)); } }
    if (pick === 'calc') { const t = await ctx.attack(v(), [{ label: 'Cancel', value: 'x', who: atkPi, kind: 'ghost' }], { side: 'atk', who: atkPi, text: 'Calculated: tap a die to reroll' }); if (typeof t === 'object') { const old = atk[t.die].v; atk[t.die] = { v: roll(), res: '' }; relabel(); ctx.update(x => { x.players[atkPi].used[`t${x.turn}:calc`] = 1; log(x, `Calculated: ${old} → ${atk![t.die].v}.`, atkPi); }); } }
  }
  // ---------- defence ----------
  const aR = atk.map(cls); const landed = whoopsMiss ? 0 : aR.filter(r => r !== 'miss').length;
  const d1 = M(defId);
  const cover = !!coverPiece && !ignoreCover;
  const defValue = cover ? stats(d1).defCover : stats(d1).def;
  let nDef = 0;
  if (landed > 0) {
    nDef = landed;
    if (!spec.noBonusDef) {
      if (d1.kind === 'brute') { nDef += 1; defMods.push('+1 def Thick-Skinned'); }
      if (d1.sygDef) { nDef += 1; defMods.push('+1 def Stand Your Ground'); }
      d1.fx.filter(f => f.kind === 'def').forEach(f => { nDef += f.n; defMods.push(`+${f.n} def ${f.src}`); });
      nDef += defBonus;
    } else if (defBonus || d1.kind === 'brute') defMods.push('Dart: no bonus defence dice');
    def = Array.from({ length: nDef }, () => ({ v: roll(), res: '' }));
    const relD = () => def!.forEach(dv => { dv.res = classifyDefence(dv.v, defValue); }); relD();
    ctx.update(x => log(x, `🛡 ${d1.name} rolls ${nDef} defence vs ${defValue}${cover ? ' (cover)' : ''}: [${def!.map(d => d.v).join(' ')}]`, d1.owner));
    // defender's rerolls (Calculated, or Lucky Shoe in the defender's own activation)
    for (let guard = 0; guard < 4; guard++) {
      const g = ctx.g(); const btn: Opt<string>[] = [];
      if (isBB(d1, 'colonel') && !g.players[d1.owner].used[`t${g.turn}:calc`]) btn.push({ label: '✦ Calculated (reroll 1 defence die)', value: 'calc', who: d1.owner, kind: 'alt' });
      const act = g.activation;
      if (act && g.models.find(m => m.id === act.modelId)?.owner === d1.owner && !act.buffUsed && holds(g, d1.owner, 'lucky-shoe')) btn.push({ label: '🃏 Lucky Shoe (reroll defence)', value: 'ls', who: d1.owner, kind: 'alt' });
      if (!btn.length) break;
      const pick = await ctx.attack(v(), [{ label: 'Resolve', value: 'go', who: d1.owner, kind: 'main' }, ...btn]);
      if (pick === 'go' || typeof pick !== 'string') break;
      const n = pick === 'ls' ? 1 : 1;
      if (pick === 'ls') ctx.update(x => { takeCard(x, d1.owner, 'lucky-shoe'); if (x.activation) x.activation.buffUsed = true; log(x, `🃏 Lucky Shoe (defence).`, d1.owner); });
      for (let k = 0; k < n; k++) { const t = await ctx.attack(v(), [], { side: 'def', who: d1.owner, text: 'Tap a defence die to reroll' }); if (typeof t === 'object') { const old = def[t.die].v; def[t.die] = { v: roll(), res: '' }; relD(); ctx.update(x => { if (pick === 'calc') x.players[d1.owner].used[`t${x.turn}:calc`] = 1; log(x, `Reroll: ${old} → ${def![t.die].v}.`, d1.owner); }); } }
    }
  }
  // ---------- resolve ----------
  const critOne = d1.fx.some(f => f.kind === 'critOne');
  const R = resolveDice(whoopsMiss ? [] : aR, def ? def.map(dv => dv.res) : [], critOne ? 1 : 2);
  let net = R.net;
  const a1 = M(attId);
  const extra = ff && !free && R.crits > 0 && a1.fx.some(f => f.kind === 'cheapExtra') ? 1 : 0;
  if (extra) net += 1;
  const text = whoopsMiss ? 'Missed (Whoops!)' : `${R.crits} crit · ${R.hits} hit · ${R.critBlocks} crit block · ${R.blocks} block → ${net} damage${extra ? ' (+1 Cheap Shot, Grifter)' : ''}${critOne && R.crits ? ' (crits deal 1: Hold the Line)' : ''}`;
  ctx.update(x => {
    log(x, `Result: ${text}.`, atkPi);
    const dd = x.models.find(m => m.id === defId)!, aa = x.models.find(m => m.id === attId)!;
    if (net > 0) changeBlood(x, defId, -net, atkPi, why, 'attack');
    if (net > 0 && spec.onHit) spec.onHit(x, aa, dd, { net, crits: R.crits });
    if (net > 0 && ff && !free && aa.fx.some(f => f.kind === 'pushOnHit') && !dd.ko) push(x, dd, aa, 2, 'Feed the Rage');
  });
  await finish(ctx, attId, defId, ff, free);
  ctx.update(() => {});
  await ctx.attack(v(undefined, { net, text }), [{ label: 'Next ▸', value: 'ok', who: null, kind: 'main' }]).catch(() => 'ok');
  // ---------- after damage ----------
  const dAfter = M(defId), aAfter = M(attId);
  if (!noReact) {
    const g = ctx.g(); const dp = dAfter.owner; const opts: Opt<string>[] = [];
    if (ff && net > 0 && !dAfter.ko && !noCards && holds(g, dp, 'right-back-atcha') && !aAfter.ko) opts.push({ label: `🃏 Right Back Atcha (${aAfter.name} loses 2)`, value: 'rba', who: dp, kind: 'react' });
    if (ff && net > 0 && dAfter.ko && !noCards && holds(g, dp, 'right-back-atcha') && !aAfter.ko) opts.push({ label: `🃏 Right Back Atcha (${aAfter.name} loses 2)`, value: 'rba', who: dp, kind: 'react' });
    if (net > 0 && isBB(dAfter, 'sal') && !dAfter.ko && sigFree(g, dp)) opts.push({ label: '✦ Last Warning (attacks vs Sal roll 1 fewer die this turn)', value: 'lw', who: dp, kind: 'react' });
    if (isBB(dAfter, 'tiny') && !dAfter.ko && !aAfter.ko && sigFree(g, dp) && edgeDist(dAfter, aAfter) <= 1 + 1e-6) opts.push({ label: `✦ Not So Tiny (free Fist Fight vs ${aAfter.name})`, value: 'nst', who: dp, kind: 'react' });
    if (opts.length) {
      const pick = await ctx.choose({ who: dp, title: `${g.players[dp].name}: react to the damage?`, options: [...opts, { label: 'No', value: 'no', who: dp, kind: 'ghost' }], cancel: null });
      if (pick === 'rba') { let inst = ''; ctx.update(x => { inst = takeCard(x, dp, 'right-back-atcha')!; log(x, `🃏 ${x.players[dp].name} plays Right Back Atcha!`, dp); }); const r = await respond(ctx, dp, inst); if (!r.cancelled) ctx.update(x => changeBlood(x, attId, -(hasBonus(x, dp, inst) ? 3 : 2), dp, 'Right Back Atcha', 'card')); }
      if (pick === 'lw') ctx.update(x => { const s = x.models.find(m => m.id === defId)!; markSig(x, dp); s.fx.push({ kind: 'lessDice', n: 1, until: 'turn', src: 'Last Warning' }); log(x, `✦ Last Warning: all attacks against ${s.name} roll 1 fewer die this turn.`, dp); });
      if (pick === 'nst') { ctx.update(x => { markSig(x, dp); log(x, '✦ Not So Tiny!', dp); }); await runAttack(ctx, { kind: 'ff', attId: defId, defId: attId, free: true, why: 'Not So Tiny', noRetaliation: true }); }
    }
  }
  return out(false, net, net > 0);
}
async function finish(ctx: Ctx, attId: string, defId: string, ff: boolean, free: boolean) {
  ctx.update(x => {
    const a = x.models.find(m => m.id === attId)!, d = x.models.find(m => m.id === defId)!;
    consumeFx(d, 'nextAttack');
    if (ff && !free) consumeFx(a, 'nextFF');
    void archOf;
  });
}
