// Game state + pure transitions. Every transition returns a new state (App keeps history for undo).
import { BOZZA_BY_ID, CREW, CREW_COMBOS } from './rules/bozzas';
import { GEAR, GEAR_BY_ID, TIP_RANK } from './rules/gear';
import { shuffle, d20, newSeed } from './rng';
import { TABLE_W, TABLE_H, zones, prizes, shuffleTable, worldParts, type Clutter, type Prize, type Decor, type Pt, type Rect } from './table';

export type Kind = 'bb' | 'scrapper' | 'brute';
export interface Model {
  id: string; owner: number; kind: Kind; name: string; short: string; r: number; x: number; y: number;
  blood: number; maxBlood: number; ko: boolean; placed: boolean; flipped: boolean;
  orderActs: number; cmdActs: number; scavenged: boolean; sygDef: boolean;
  fx: Fx[]; daKey: number; daUsed: number; lastStandUsed: boolean;
}
/** A timed effect on a model. until: when it lapses. */
export type FxKind = 'atk' | 'def' | 'critRange' | 'critOne' | 'cheapExtra' | 'lessDice' | 'noGOOMW' | 'noDA' | 'noAttack' | 'lastStand' | 'pushOnHit' | 'autoHit';
export interface Fx { kind: FxKind; n: number; until: 'nextFF' | 'nextAttack' | 'nextRoll' | 'activation' | 'turn'; src: string; ffOnly?: boolean; fromCard?: boolean; }
export interface Player { name: string; color: string; bbId: string; comboId: string; score: number; orderTokens: number; commandTokens: number; hand: string[]; passed: boolean; out: boolean;
  /** activations that ignore the per-model limit (Daily Special, Fall In); model = only that model may use it */ freeActs: { model: string | null; src: string }[]; used: Record<string, number>; palmed: string | null; cmdPerModel: number; }
export type Option = 'move' | 'syg' | 'legit' | 'shove';
export interface Activation { modelId: string; option: Option; via: 'order' | 'command' | 'free'; start: Pt; leg: number; used: number; actionUsed: boolean; buffUsed: boolean; serial: number; ffLeft: number; bonusMove: number; }
export type Phase = 'squads' | 'table' | 'initiative' | 'deploy' | 'order' | 'bid' | 'action' | 'end' | 'over';
export interface LogEntry { t: number; turn: number; who: number | null; text: string; }
export interface Game {
  playerCount: number; seed: string; W: number; H: number;
  players: Player[]; models: Model[]; clutter: Clutter[]; prizes: Prize[]; decor: Decor; zones: Rect[];
  deck: string[]; discard: string[];
  phase: Phase; turn: number; initiative: number; prevInitiative: number; current: number; placer: number;
  activation: Activation | null; actSerial: number; firstActDone: boolean; passStreak: number; initRolls: number[][]; endReport: string[]; winner: string | null; log: LogEntry[];
}
export const PLAYER_COLORS = ['#FF4F8B', '#00C8B4', '#9B50E0', '#8BC34A'];
export const PLAYER_NAMES = ['Pink Lot', 'Teal Lot', 'Purple Lot', 'Lime Lot'];
export const BASE_R: Record<Kind, number> = { scrapper: 0.49, brute: 0.63, bb: 0.63 }; // 25mm / 32mm bases (provisional)

export const clone = <T,>(x: T): T => structuredClone(x);
export const cardDef = (inst: string) => GEAR_BY_ID[inst.split('#')[0]];
export function log(g: Game, text: string, who: number | null = null) { g.log.push({ t: Date.now(), turn: g.turn, who, text }); }

export function stats(m: Model) {
  if (m.kind === 'bb') { const b = BOZZA_BY_ID[m.short]; return { skill: b.skill, speed: b.speed, atk: b.atk, def: b.def, defCover: b.defCover }; }
  const c = CREW[m.kind]; return { skill: c.skill, speed: c.speed, atk: c.atk, def: c.def, defCover: c.defCover };
}
export const bloodiedAt = (m: Model) => m.kind === 'bb' ? Math.floor(m.maxBlood / 2) : CREW[m.kind].bloodiedAt;
export const isBloodied = (m: Model) => m.kind === 'bb' ? m.flipped : m.blood <= bloodiedAt(m);
export const koPoints = (m: Model) => (m.kind === 'bb' ? 3 : CREW[m.kind].koPts);
export const bbAlive = (g: Game, pi: number) => g.models.some(m => m.owner === pi && m.kind === 'bb' && !m.ko);
export const HAND_LIMIT = 7;
export const handExcess = (g: Game, pi: number) => Math.max(0, g.players[pi].hand.length - HAND_LIMIT);
/** Players who still have to discard down to the hand limit (End Phase step 3 — blocks the next turn). */
export const mustDiscard = (g: Game) => (g.phase === 'end' ? g.players.map((_, pi) => pi).filter(pi => !g.players[pi].out && handExcess(g, pi) > 0) : []);
export const actLimit = (m: Model) => (m.kind === 'brute' ? 2 : 1);

export function newGame(playerCount = 2, seed = newSeed()): Game {
  const g: Game = {
    playerCount, seed, W: TABLE_W, H: TABLE_H, players: [], models: [], clutter: [], prizes: prizes(), zones: zones(playerCount),
    decor: shuffleTable(seed, playerCount).decor, deck: [], discard: [], phase: 'squads', turn: 0, initiative: 0, prevInitiative: -1,
    current: 0, placer: 0, activation: null, actSerial: 0, firstActDone: false, passStreak: 0, initRolls: [], endReport: [], winner: null, log: [],
  };
  const defaults = ['sal', 'malone', 'bessie', 'vince'], combos = ['1b2s', '4s', '2b', '1b2s'];
  for (let i = 0; i < playerCount; i++) g.players.push({ name: PLAYER_NAMES[i], color: PLAYER_COLORS[i], bbId: defaults[i], comboId: combos[i], score: 0, orderTokens: 0, commandTokens: 0, hand: [], passed: false, out: false, freeActs: [], used: {}, palmed: null, cmdPerModel: 1 });
  log(g, `New brawl: ${playerCount} players. Pick your Big Bozzas and crews.`);
  return g;
}

export function confirmSquads(g0: Game): Game {
  const g = clone(g0); g.models = [];
  g.players.forEach((p, pi) => {
    const bb = BOZZA_BY_ID[p.bbId];
    const crew = CREW_COMBOS.find(c => c.id === p.comboId)!.crew;
    const list: { kind: Kind; name: string; short: string; blood: number }[] = [{ kind: 'bb', name: bb.name, short: bb.id, blood: bb.blood }];
    let s = 0, b = 0;
    crew.forEach(k => list.push({ kind: k, name: k === 'brute' ? `Brute ${++b}` : `Scrapper ${++s}`, short: k === 'brute' ? `B${b}` : `S${s}`, blood: CREW[k].blood }));
    list.forEach((m, i) => g.models.push({ id: `p${pi}-${i}`, owner: pi, kind: m.kind, name: m.name, short: m.short, r: BASE_R[m.kind], x: 0, y: 0, blood: m.blood, maxBlood: m.blood, ko: false, placed: false, flipped: false, orderActs: 0, cmdActs: 0, scavenged: false, sygDef: false, fx: [], daKey: -1, daUsed: 0, lastStandUsed: false }));
    log(g, `${p.name}: ${bb.name} + ${CREW_COMBOS.find(c => c.id === p.comboId)!.label}.`, pi);
  });
  g.phase = 'table';
  return applyLayout(g, g.seed);
}
export function applyLayout(g0: Game, seed: string): Game {
  const g = clone(g0); const t = shuffleTable(seed, g.playerCount);
  g.seed = seed; g.clutter = t.clutter; g.decor = t.decor; g.prizes = prizes(); g.zones = zones(g.playerCount);
  log(g, `Shuffled the table — seed ${seed}: ${t.clutter.length} pieces of Clutter, 3 Prize Tokens on the centre line.`);
  return g;
}
export function drawCards(g: Game, pi: number, n: number): number {
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (!g.deck.length) { if (!g.discard.length) break; g.deck = shuffle(g.discard); g.discard = []; log(g, 'Gear deck ran out — discard pile shuffled into a new deck.'); }
    g.players[pi].hand.push(g.deck.pop()!); drawn++;
  }
  return drawn;
}
export function dealAndRoll(g0: Game): Game {
  const g = clone(g0);
  const deck: string[] = []; GEAR.forEach(c => { for (let i = 0; i < c.count; i++) deck.push(`${c.id}#${i}`); });
  g.deck = shuffle(deck); g.discard = [];
  g.players.forEach((_, pi) => { g.players[pi].hand = []; drawCards(g, pi, 5); });
  log(g, `Shuffled the 72-card Gear deck. Everyone draws an opening hand of 5.`);
  // initiative: everyone rolls d20, reroll ties among the top
  let contenders = g.players.map((_, i) => i); g.initRolls = [];
  for (let guard = 0; guard < 20; guard++) {
    const rolls = contenders.map(() => d20()); g.initRolls.push(g.players.map((_, i) => { const k = contenders.indexOf(i); return k >= 0 ? rolls[k] : 0; }));
    const top = Math.max(...rolls); const winners = contenders.filter((_, k) => rolls[k] === top);
    log(g, `Initiative roll: ${contenders.map((c, k) => `${g.players[c].name} ${rolls[k]}`).join(', ')}${winners.length > 1 ? ' — tie, reroll' : ''}.`);
    if (winners.length === 1) { g.initiative = winners[0]; break; }
    contenders = winners;
  }
  g.placer = g.initiative; g.phase = 'initiative';
  log(g, `${g.players[g.initiative].name} wins Turn 1 initiative and places first.`, g.initiative);
  return g;
}
export function startDeploy(g0: Game): Game {
  const g = clone(g0);
  g.players.forEach((_, pi) => {
    const z = g.zones[pi]; const ms = g.models.filter(m => m.owner === pi);
    ms.forEach((m, i) => {
      const t = (i + 1) / (ms.length + 1);
      if (z.w >= z.h) { m.x = z.x + z.w * t; m.y = z.y + z.h / 2; } else { m.x = z.x + z.w / 2; m.y = z.y + z.h * t; }
    });
  });
  g.phase = 'deploy'; log(g, 'Deployment: alternate placing models one at a time inside your zone (drag each one). Faded = not placed yet.');
  return g;
}
const seatOrderFrom = (g: Game, start: number) => Array.from({ length: g.playerCount }, (_, k) => (start + k) % g.playerCount);
export function nextPlacer(g: Game) {
  for (const p of seatOrderFrom(g, g.placer).slice(1).concat([g.placer])) if (g.models.some(m => m.owner === p && !m.placed)) { g.placer = p; return; }
}
export const allPlaced = (g: Game) => g.models.every(m => m.placed);

export function orderPhase(g0: Game): Game {
  if (mustDiscard(g0).length) return g0; // rules: End Phase step 3 — discard down to 7 before the next turn starts
  const g = clone(g0);
  g.turn += 1; g.phase = 'order'; g.activation = null; g.passStreak = 0; g.endReport = []; g.firstActDone = false;
  g.players.forEach(p => { p.freeActs = []; p.cmdPerModel = 1; });
  log(g, `══ TURN ${g.turn} — Order Phase ══`);
  g.models.forEach(m => { m.orderActs = 0; m.cmdActs = 0; m.scavenged = false; });
  g.players.forEach((p, pi) => {
    if (p.out) return;
    const alive = g.models.filter(m => m.owner === pi && !m.ko);
    p.orderTokens = alive.reduce((n, m) => n + actLimit(m), 0);
    const bb = alive.find(m => m.kind === 'bb');
    p.commandTokens = bb ? 1 : 0; p.passed = false;
    const n = drawCards(g, pi, alive.length);
    let extra = '';
    if (bb && bb.short === 'lenny') { drawCards(g, pi, 1); extra = ' (+1 Lenny: Always Near a Drink)'; }
    log(g, `${p.name}: ${p.orderTokens} Order Tokens, ${p.commandTokens} Command Token, draws ${n}${extra}.`, pi);
  });
  if (g.turn >= 2) { g.phase = 'bid'; log(g, 'Tip the Barman: each player may bid one card face down (or nothing).'); }
  else startAction(g);
  return g;
}
export function resolveBids(g0: Game, bids: (string | null)[]): Game {
  const g = clone(g0);
  const holder = g.initiative;
  const ranks = bids.map(b => (b ? TIP_RANK[cardDef(b).tip] : 0));
  bids.forEach((b, pi) => { if (b) { g.players[pi].hand = g.players[pi].hand.filter(c => c !== b); g.discard.push(b); } });
  log(g, `Bids revealed: ${g.players.map((p, i) => `${p.name} ${bids[i] ? `${cardDef(bids[i]!).name} (${cardDef(bids[i]!).tip})` : 'nothing'}`).join(', ')}.`);
  const top = Math.max(...ranks);
  let winner = holder;
  if (top > 0) {
    const tied = ranks.map((r, i) => (r === top ? i : -1)).filter(i => i >= 0);
    if (tied.length === 1) winner = tied[0];
    else { const nonHolder = seatOrderFrom(g, holder).slice(1).filter(i => tied.includes(i)); winner = nonHolder[0] ?? holder; }
  }
  g.prevInitiative = holder; g.initiative = winner;
  log(g, top === 0 ? `No bids — ${g.players[winner].name} keeps initiative.` : `${g.players[winner].name} wins initiative.`, winner);
  startAction(g); return g;
}
function startAction(g: Game) {
  g.phase = 'action'; g.current = g.initiative; g.passStreak = 0;
  skipOut(g);
  log(g, `Action Phase — ${g.players[g.current].name} activates first.`);
}
function skipOut(g: Game) { for (let k = 0; k < g.playerCount && g.players[g.current].out; k++) g.current = (g.current + 1) % g.playerCount; }
export function canActivate(g: Game, m: Model, via: 'order' | 'command' | 'free') {
  if (m.ko || m.owner !== g.current || g.phase !== 'action' || g.activation) return false;
  const p = g.players[m.owner];
  if (via === 'order') return p.orderTokens > 0 && m.orderActs < actLimit(m);
  if (via === 'free') return p.freeActs.some(f => f.model === null || f.model === m.id);
  return p.commandTokens > 0 && m.cmdActs < p.cmdPerModel;
}
export function activate(g0: Game, id: string, option: Option, via: 'order' | 'command' | 'free'): Game {
  const g = clone(g0); const m = g.models.find(x => x.id === id)!; const p = g.players[m.owner];
  let viaName = via === 'order' ? 'Order Token' : 'Command Token';
  if (via === 'order') { p.orderTokens--; m.orderActs++; } else if (via === 'command') { p.commandTokens--; m.cmdActs++; }
  else { const k = p.freeActs.findIndex(f => f.model === m.id); const i = k >= 0 ? k : p.freeActs.findIndex(f => f.model === null); viaName = p.freeActs[i].src; p.freeActs.splice(i, 1); }
  if (m.sygDef) { m.sygDef = false; }
  if (option === 'syg' && m.kind === 'brute') m.sygDef = true;
  g.actSerial++; g.firstActDone = true;
  g.activation = { modelId: id, option, via, start: { x: m.x, y: m.y }, leg: 0, used: 0, actionUsed: option === 'legit' || option === 'shove', buffUsed: false, serial: g.actSerial, ffLeft: 0, bonusMove: 0 };
  g.passStreak = 0;
  const optName = { move: 'Move & Act', syg: 'Stand Your Ground', legit: 'Leg It', shove: 'Shove Through' }[option];
  log(g, `${p.name} activates ${m.name} (${viaName}) — ${optName}.`, m.owner);
  return g;
}
// ---- movement allowance (FullRules §06): Move & Act = up to Speed; Leg It = Speed twice; Shove Through = Speed in one straight line; Stand Your Ground = none.
export const MOVE_EPS = 0.05;
export interface MoveInfo { total: number; used: number; left: number; spent: boolean; leg: number; legs: number; }
export function moveInfo(m: Model, a: Activation | null): MoveInfo {
  const speed = stats(m).speed;
  if (!a) return { total: speed, used: 0, left: speed, spent: false, leg: 0, legs: 1 };
  if (a.option === 'syg') return { total: 0, used: 0, left: 0, spent: true, leg: 0, legs: 1 };
  if (a.option === 'shove') return { total: speed, used: a.used, left: a.used > 0 ? 0 : speed, spent: a.used > 0, leg: 0, legs: 1 };
  if (a.option === 'legit') { const left = a.leg >= 2 ? 0 : Math.max(0, speed - a.used); return { total: speed, used: a.used, left, spent: a.leg >= 2, leg: Math.min(a.leg, 1), legs: 2 }; }
  const left = Math.max(0, speed - a.used); return { total: speed, used: a.used, left, spent: left < MOVE_EPS, leg: 0, legs: 1 };
}
/** Add a measured move (inches travelled this drag) to the activation's running total. */
export function recordMove(a: Activation, m: Model, d: number) {
  a.used += d;
  if (a.option === 'legit' && stats(m).speed - a.used < MOVE_EPS) { a.leg++; a.used = 0; }
}
export function nextLeg(g0: Game): Game {
  const g = clone(g0); const a = g.activation; if (!a || a.option !== 'legit' || a.leg >= 2) return g0;
  const m = g.models.find(x => x.id === a.modelId)!;
  a.leg++; a.used = 0; log(g, `${m.name} ${a.leg >= 2 ? 'is done moving' : 'starts the second move of Leg It'}.`, m.owner); return g;
}
export function endActivation(g0: Game): Game {
  const g = clone(g0); const a = g.activation; if (!a) return g;
  const m = g.models.find(x => x.id === a.modelId)!;
  log(g, `${m.name} finishes.`, m.owner);
  g.models.forEach(x => { x.fx = x.fx.filter(f => f.until !== 'activation' && f.until !== 'nextFF'); });
  g.activation = null; advance(g); return g;
}
function advance(g: Game) {
  g.current = (g.current + 1) % g.playerCount; skipOut(g);
}
export function pass(g0: Game): Game {
  const g = clone(g0); const p = g.players[g.current];
  log(g, `${p.name} passes.`, g.current);
  g.passStreak++;
  const live = g.players.filter(x => !x.out).length;
  if (g.passStreak >= live) { log(g, 'Everyone passed in a row — Action Phase over.'); return endPhase(g); }
  advance(g); return g;
}
export function edgeDist(a: { x: number; y: number; r: number }, b: { x: number; y: number; r: number }) { return Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r; }
export const engagedWith = (g: Game, m: Model) => g.models.filter(o => !o.ko && o.owner !== m.owner && edgeDist(m, o) <= 1 + 1e-6);
export function clutterDist(m: { x: number; y: number; r: number }, c: Clutter) { return Math.min(...worldParts(c).map(p => Math.hypot(p.dx - m.x, p.dy - m.y) - p.r - m.r)); }
export const touchingClutter = (g: Game, m: Model) => g.clutter.some(c => clutterDist(m, c) <= 0.1);
function segCircle(a: Pt, b: Pt, c: Pt, r: number) {
  const dx = b.x - a.x, dy = b.y - a.y; const L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / L));
  return Math.hypot(a.x + t * dx - c.x, a.y + t * dy - c.y) <= r;
}
/** Cover: defender within 1" of Clutter that lies between it and the attacker. */
export function inCover(g: Game, att: Model, def: Model): Clutter | null {
  for (const c of g.clutter) {
    if (clutterDist(def, c) > 1) continue;
    if (worldParts(c).some(p => segCircle(att, def, { x: p.dx, y: p.dy }, p.r))) return c;
  }
  return null;
}
export function gangUp(g: Game, att: Model, def: Model): number {
  if (att.kind !== 'scrapper') return 0;
  if (def.kind === 'bb' && def.short === 'tiny') return 0;
  const n = g.models.filter(o => o !== att && !o.ko && o.owner === att.owner && o.kind === 'scrapper' && edgeDist(att, o) <= 4).length;
  return Math.min(2, n);
}
/** Apply blood loss / gain; handles Bloodied flip, KO, scoring, wipe-out. creditTo = player scoring a KO. */
export type BloodCause = 'attack' | 'card' | 'ability' | 'da' | 'manual';
export function changeBlood(g: Game, id: string, delta: number, creditTo: number | null, why: string, cause: BloodCause = 'attack') {
  const m = g.models.find(x => x.id === id)!; if (m.ko) return;
  const before = m.blood; m.blood = Math.max(0, Math.min(m.maxBlood, m.blood + delta));
  if (m.blood === 0 && delta < 0 && cause !== 'manual' && cause !== 'da') {
    // saves (owner would pick; sim uses Last Stand first, then Won't Stay Down — the other is not used up)
    const ls = m.fx.findIndex(f => f.kind === 'lastStand');
    const p = g.players[m.owner];
    if (ls >= 0 && (cause === 'attack' || cause === 'card' || cause === 'ability')) { m.fx.splice(ls, 1); m.lastStandUsed = true; m.blood = 1; log(g, `🛡 Last Stand! ${m.name} would be KO'd but keeps 1 blood.`, m.owner); }
    else if (m.kind === 'bb' && m.short === 'maggie' && !p.used['game:wsd'] && bbAlive(g, m.owner)) { p.used['game:wsd'] = 1; m.blood = 1; log(g, `✦ Won't Stay Down! ${m.name} keeps her last blood (once per game).`, m.owner); }
  }
  if (m.blood === before) return;
  log(g, `${m.name} ${delta < 0 ? 'loses' : 'regains'} ${Math.abs(m.blood - before)} blood (${why}) → ${m.blood}/${m.maxBlood}.`, m.owner);
  if (m.kind === 'bb' && !m.flipped && m.blood > 0 && m.blood <= bloodiedAt(m)) { m.flipped = true; log(g, `🩸 ${m.name} is BLOODIED — card flipped for good.`, m.owner); }
  else if (m.kind !== 'bb' && before > bloodiedAt(m) && m.blood <= bloodiedAt(m) && m.blood > 0) log(g, `🩸 ${m.name} is Bloodied.`, m.owner);
  if (m.blood === 0) {
    m.ko = true;
    let to = creditTo;
    if (to === null || to === m.owner) to = g.playerCount === 2 ? 1 - m.owner : (g.current !== m.owner ? g.current : null);
    if (to !== null) { g.players[to].score += koPoints(m); }
    log(g, `💀 ${m.name} is KO'd and removed${to !== null ? ` — ${g.players[to].name} +${koPoints(m)}` : ''}.`, m.owner);
    if (m.kind === 'bb') { g.players[m.owner].commandTokens = 0; log(g, `${g.players[m.owner].name} loses their Command Token and archetype bonuses for the rest of the game.`, m.owner); }
    if (g.activation?.modelId === m.id) g.activation = null;
    checkWipe(g);
  }
}
function checkWipe(g: Game) {
  g.players.forEach((p, pi) => { if (!p.out && g.models.filter(m => m.owner === pi).every(m => m.ko)) { p.out = true; log(g, `${p.name} has been wiped out!`, pi); } });
  const live = g.players.map((p, i) => (p.out ? -1 : i)).filter(i => i >= 0);
  if (live.length === 1) { g.phase = 'over'; g.winner = `${g.players[live[0]].name} wins — last crew standing!`; log(g, `🏆 ${g.winner}`); }
  else if (live.length === 0) { g.phase = 'over'; finalScore(g, true); }
}
export function endPhase(g0: Game): Game {
  const g = clone(g0); g.phase = 'end'; g.activation = null; g.endReport = [];
  log(g, `End Phase — Turn ${g.turn}.`);
  g.models.forEach(m => { m.fx = m.fx.filter(f => f.kind === 'lastStand'); });
  g.players.forEach((p, pi) => { if (p.palmed) { g.discard.push(p.palmed); log(g, `${p.name}'s palmed ${cardDef(p.palmed).name} is discarded unused.`, pi); p.palmed = null; } p.freeActs = []; });
  for (const pz of g.prizes) {
    if (pz.claimedBy !== null) continue;
    const near = g.models.filter(m => !m.ko && engagedWith(g, m).length === 0 && Math.hypot(m.x - pz.x, m.y - pz.y) - m.r - pz.r <= 1 + 1e-6);
    const owners = [...new Set(near.map(m => m.owner))];
    if (owners.length === 1) { pz.claimedBy = owners[0]; g.players[owners[0]].score += 3; const t = `🏆 ${g.players[owners[0]].name} claims ${pz.id.replace('prize', 'Prize ')} with ${near.map(m => m.name).join(' & ')} (+3).`; g.endReport.push(t); log(g, t, owners[0]); }
    else if (owners.length > 1) { const t = `${pz.id.replace('prize', 'Prize ')} is contested — nobody claims it.`; g.endReport.push(t); log(g, t); }
  }
  if (g.turn < 4) g.players.forEach((p, pi) => { if (p.hand.length > HAND_LIMIT) { g.endReport.push(`${p.name} must discard down to 7 (holding ${p.hand.length}).`); log(g, `${p.name} must discard ${p.hand.length - 7} card(s) to get down to 7.`, pi); } });
  if (g.turn >= 4) { g.phase = 'over'; finalScore(g, false); }
  return g;
}
function finalScore(g: Game, bothWiped: boolean) {
  const live = g.players.map((_, i) => i);
  const key = (i: number) => { const bb = g.models.find(m => m.owner === i && m.kind === 'bb')!; return [g.players[i].score, bb.ko ? 0 : 1, bb.ko ? 0 : bb.blood]; };
  live.sort((a, b) => { const ka = key(a), kb = key(b); for (let k = 0; k < 3; k++) if (ka[k] !== kb[k]) return kb[k] - ka[k]; return 0; });
  const [a, b] = live; const ka = key(a), kb = key(b);
  const tie = ka.every((v, k) => v === kb[k]);
  const why = ka[0] !== kb[0] ? 'on points' : ka[1] !== kb[1] ? 'tiebreak: their Big Bozza is still standing' : 'tiebreak: their Big Bozza has more blood';
  g.winner = tie ? 'A draw — call it a round on the house.' : `${g.players[a].name} wins ${why}!`;
  log(g, `${bothWiped ? 'Everyone KO\'d at once — no instant win. ' : ''}Final scores: ${g.players.map(p => `${p.name} ${p.score}`).join(', ')}. 🏆 ${g.winner}`);
}
export function discardCard(g0: Game, pi: number, inst: string, verb = 'discards'): Game {
  const g = clone(g0); g.players[pi].hand = g.players[pi].hand.filter(c => c !== inst); g.discard.push(inst);
  log(g, `${g.players[pi].name} ${verb} ${cardDef(inst).name}.`, pi); return g;
}
export function drawFor(g0: Game, pi: number, n: number, why: string): Game { const g = clone(g0); const k = drawCards(g, pi, n); log(g, `${g.players[pi].name} draws ${k} (${why}).`, pi); return g; }
export function scavenge(g0: Game, id: string): { g: Game; drawn: string[] } {
  const g = clone(g0); const m = g.models.find(x => x.id === id)!; const p = g.players[m.owner];
  const before = p.hand.length; drawCards(g, m.owner, 2); m.scavenged = true;
  const drawn = p.hand.slice(before);
  log(g, `${m.name} Scavenges the Clutter: draws 2, keeps 1.`, m.owner); return { g, drawn };
}
export { newSeed };
