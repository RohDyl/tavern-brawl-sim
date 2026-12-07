// Rules helpers shared by cards, Big Bozza abilities and the attack flow. Pure functions over Game.
import { worldParts, type Pt } from '../table';
import type { Game, Model, Fx } from '../game';
import { edgeDist, isBloodied, log, bbAlive, cardDef } from '../game';
import { BOZZA_BY_ID, type Archetype } from './bozzas';

// ---------- archetype bonuses (need the matching BB alive; never on Special cards) ----------
export const BONUS_ARCH: Record<string, Archetype> = { '🍺': 'Barfly', '👊': 'Bruiser', '🤜': 'Mob Boss', '🃏': 'Grifter' };
export const archOf = (g: Game, pi: number): Archetype | null => (bbAlive(g, pi) ? BOZZA_BY_ID[g.players[pi].bbId].arch : null);
export function hasBonus(g: Game, pi: number, inst: string): boolean {
  const d = cardDef(inst); if (!d.bonus || d.type === 'Special') return false;
  const icon = [...d.bonus][0]; const a = BONUS_ARCH[icon] ?? BONUS_ARCH[d.bonus.slice(0, 2)];
  return !!a && archOf(g, pi) === a;
}
export const bbOf = (g: Game, pi: number) => g.models.find(m => m.owner === pi && m.kind === 'bb')!;
export const isBB = (m: Model, id: string) => m.kind === 'bb' && m.short === id;
export const alive = (g: Game) => g.models.filter(m => !m.ko);
export const friends = (g: Game, m: Model) => alive(g).filter(o => o.owner === m.owner);
export const enemiesOf = (g: Game, pi: number) => alive(g).filter(o => o.owner !== pi);

// ---------- geometry ----------
export interface Circle { x: number; y: number; R: number; id?: string; }
/** Segment a→b against circle (centre c, radius R): first t in [0,1] where the centre path enters the circle, or null. */
function enterT(a: Pt, b: Pt, c: Circle): number | null {
  const dx = b.x - a.x, dy = b.y - a.y, fx = a.x - c.x, fy = a.y - c.y;
  const A = dx * dx + dy * dy, B = 2 * (fx * dx + fy * dy), C = fx * fx + fy * fy - c.R * c.R;
  if (A < 1e-9) return null;
  if (C < -1e-6) return B < 0 ? 0 : null; // starting inside: blocked only if moving deeper
  const disc = B * B - 4 * A * C; if (disc < 0) return null;
  const t = (-B - Math.sqrt(disc)) / (2 * A);
  return t >= 0 && t <= 1 ? t : null;
}
export function segHitsCircle(a: Pt, b: Pt, c: Circle): boolean {
  const dx = b.x - a.x, dy = b.y - a.y; const L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / L));
  return Math.hypot(a.x + t * dx - c.x, a.y + t * dy - c.y) < c.R - 1e-6;
}
export interface PathOpts { ignoreModels?: boolean; ignoreEnemies?: boolean; ignoreTerrain?: boolean; }
/** Obstacles for a moving base: other models' bases and Clutter taller than 1" (rules: move around tall Clutter, climb low Clutter). */
export function obstacles(g: Game, m: Model, o: PathOpts = {}): Circle[] {
  const out: Circle[] = [];
  if (!o.ignoreModels) for (const x of alive(g)) { if (x.id === m.id || (o.ignoreEnemies && x.owner !== m.owner) || (g.phase === 'deploy' && !x.placed)) continue; out.push({ x: x.x, y: x.y, R: x.r + m.r, id: x.id }); }
  const bessie = isBB(m, 'bessie');
  if (!o.ignoreTerrain && !bessie) for (const c of g.clutter) if (c.tall) for (const p of worldParts(c)) out.push({ x: p.dx, y: p.dy, R: p.r + m.r });
  return out;
}
/** Furthest point along a→b before the base would hit an obstacle (or the table edge). */
export function sweep(g: Game, m: Model, a: Pt, b: Pt, obs: Circle[]): Pt {
  let t = 1;
  for (const c of obs) { const k = enterT(a, b, c); if (k !== null && k < t) t = k; }
  t = Math.max(0, t - 1e-4);
  let x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
  x = Math.max(m.r, Math.min(g.W - m.r, x)); y = Math.max(m.r, Math.min(g.H - m.r, y));
  return { x, y };
}
export const occupied = (g: Game, m: Model, p: Pt) => alive(g).some(o => o.id !== m.id && Math.hypot(o.x - p.x, o.y - p.y) < o.r + m.r - 1e-3);
/** Line of Sight: a straight line between the two models' centres, blocked by other models and Clutter taller than 1" (taller than any model). */
export function losBlocker(g: Game, a: Model, b: Model): string | null {
  for (const o of alive(g)) { if (o.id === a.id || o.id === b.id) continue; if (segHitsCircle(a, b, { x: o.x, y: o.y, R: o.r })) return o.name; }
  for (const c of g.clutter) if (c.tall) for (const p of worldParts(c)) if (segHitsCircle(a, b, { x: p.dx, y: p.dy, R: p.r })) return c.kind;
  return null;
}
export const inRange = (a: Model, b: Model, r: number) => edgeDist(a, b) <= r + 1e-6;
/** Push directly away from the source: stops early at models, tall terrain and the table edge. Big Sal can't be pushed. */
export function push(g: Game, target: Model, from: Pt, dist: number, why: string): number {
  if (isBB(target, 'sal')) { log(g, `${target.name} can't be pushed (Dead Weight).`, target.owner); return 0; }
  let dx = target.x - from.x, dy = target.y - from.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
  const a = { x: target.x, y: target.y }, b = { x: target.x + dx * dist, y: target.y + dy * dist };
  const p = sweep(g, target, a, b, obstacles(g, target));
  const moved = Math.hypot(p.x - a.x, p.y - a.y);
  target.x = p.x; target.y = p.y;
  log(g, `${target.name} is pushed ${moved.toFixed(1)}″ (${why})${moved < dist - 0.05 ? ' — stopped early' : ''}.`, target.owner);
  return moved;
}

// ---------- timed effects ----------
export const fxSum = (m: Model, kind: Fx['kind'], opts: { free?: boolean; ff?: boolean } = {}) =>
  m.fx.filter(f => f.kind === kind && !(opts.free && f.fromCard) && !(f.ffOnly && !opts.ff)).reduce((n, f) => n + f.n, 0);
export function addFx(m: Model, f: Fx) { m.fx.push(f); }
/** Consume one-shot effects after an attack / Fist Fight. */
export function consumeFx(m: Model, until: Fx['until']) { m.fx = m.fx.filter(f => f.until !== until); }

// ---------- Desperate Acts ----------
const daKeyOf = (g: Game) => (g.activation ? g.activation.serial : -1 - g.actSerial);
export function daLeft(g: Game, m: Model): number {
  if (m.fx.some(f => f.kind === 'noDA')) return 0;
  const limit = isBloodied(m) ? 2 : 1; const used = m.daKey === daKeyOf(g) ? m.daUsed : 0; return Math.max(0, limit - used);
}
/** Can pay a DA of this cost? A DA can never reduce you below 1 blood. */
export const canDA = (g: Game, m: Model, cost: number) => !m.ko && daLeft(g, m) > 0 && m.blood - cost >= 1;
export function spendDA(g: Game, m: Model, cost: number, name: string) {
  const k = daKeyOf(g); if (m.daKey !== k) { m.daKey = k; m.daUsed = 0; }
  m.daUsed++; m.blood -= cost;
  log(g, `🩸 ${m.name} spends ${cost} blood on ${name} (Desperate Act ${m.daUsed}/${isBloodied(m) ? 2 : 1} this activation) → ${m.blood}/${m.maxBlood}.`, m.owner);
  if (m.kind === 'bb' && !m.flipped && m.blood <= Math.floor(m.maxBlood / 2)) { m.flipped = true; log(g, `🩸 ${m.name} is BLOODIED — card flipped for good.`, m.owner); }
}
export const bbDaCost = (m: Model) => { const b = BOZZA_BY_ID[m.short]; return parseInt((isBloodied(m) ? b.da.costBloodied : b.da.cost), 10); };
/** Signature once per turn (Won't Stay Down: once per game). */
export const sigFree = (g: Game, pi: number) => !g.players[pi].used[`t${g.turn}:sig`];
export const markSig = (g: Game, pi: number) => { g.players[pi].used[`t${g.turn}:sig`] = 1; };
