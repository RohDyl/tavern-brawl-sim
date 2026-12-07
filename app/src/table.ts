// Table geometry, deployment zones, prize tokens and seeded Clutter placement.
import { seededRng, shuffle } from './rng';
export const TABLE_W = 36, TABLE_H = 30;
export interface Rect { x: number; y: number; w: number; h: number; }
export interface Pt { x: number; y: number; }
export interface Part { dx: number; dy: number; r: number; }
export type ClutterKind = 'pint' | 'bottle' | 'bottleDown' | 'coaster' | 'bowl' | 'shaker' | 'ashtray' | 'darts' | 'cards' | 'candle';
export interface Clutter { id: string; kind: ClutterKind; x: number; y: number; rot: number; scale: number; tall: boolean; parts: Part[]; }
export interface Prize { id: string; x: number; y: number; r: number; claimedBy: number | null; }
export interface Decor { rings: { x: number; y: number; r: number; o: number }[]; puddle: { x: number; y: number; s: number; rot: number }; towel: { side: 'left' | 'right'; y: number; rot: number }; scuffs: { x: number; y: number; l: number; a: number }[]; }

export const CLUTTER_INFO: Record<ClutterKind, { name: string; tall: boolean; blurb: string }> = {
  pint: { name: 'Pint glass', tall: true, blurb: 'Half-drunk. Taller than 1": models go around it and it blocks line of sight.' },
  bottle: { name: 'Beer bottle (standing)', tall: true, blurb: 'Taller than 1": models go around it; blocks line of sight.' },
  bottleDown: { name: 'Beer bottle (knocked over)', tall: true, blurb: 'Lying on its side, still over 1" tall: go around it.' },
  coaster: { name: 'Beer mat', tall: false, blurb: 'Lower than 1": models may climb over it freely.' },
  bowl: { name: 'Bowl of peanuts', tall: true, blurb: 'Taller than 1": go around it.' },
  shaker: { name: 'Salt shaker', tall: true, blurb: 'Taller than 1": go around it.' },
  ashtray: { name: 'Ashtray', tall: false, blurb: 'Lower than 1": models may climb over it.' },
  darts: { name: 'Set of darts', tall: false, blurb: 'Low: models may climb over them.' },
  cards: { name: 'Deck of cards', tall: false, blurb: 'Low: models may climb over it.' },
  candle: { name: 'Table candle', tall: true, blurb: 'Taller than 1": go around it.' },
};
// footprint parts in local inches (before rotation/scale)
const PARTS: Record<ClutterKind, Part[]> = {
  pint: [{ dx: 0, dy: 0, r: 1.65 }],
  bottle: [{ dx: 0, dy: 0, r: 1.25 }],
  bottleDown: [{ dx: -2.4, dy: 0, r: 1.25 }, { dx: -0.4, dy: 0, r: 1.25 }, { dx: 1.6, dy: 0, r: 0.9 }, { dx: 3.2, dy: 0, r: 0.6 }],
  coaster: [{ dx: 0, dy: 0, r: 2 }],
  bowl: [{ dx: 0, dy: 0, r: 2.6 }],
  shaker: [{ dx: 0, dy: 0, r: 0.8 }],
  ashtray: [{ dx: 0, dy: 0, r: 2.1 }],
  darts: [{ dx: 0, dy: 0, r: 2.3 }],
  cards: [{ dx: 0, dy: -0.6, r: 1.3 }, { dx: 0, dy: 0.6, r: 1.3 }],
  candle: [{ dx: 0, dy: 0, r: 1.3 }],
};
export function worldParts(c: { x: number; y: number; rot: number; scale: number; parts: Part[] }): Part[] {
  const a = (c.rot * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a);
  return c.parts.map(p => ({ dx: c.x + (p.dx * cs - p.dy * sn) * c.scale, dy: c.y + (p.dx * sn + p.dy * cs) * c.scale, r: p.r * c.scale }));
}

/** Deployment zones. 2p per rules; 3–4p PROVISIONAL (rules only define 2 players). */
export function zones(n: number, W = TABLE_W, H = TABLE_H): Rect[] {
  if (n <= 2) return [{ x: 0, y: H - 6, w: W, h: 6 }, { x: 0, y: 0, w: W, h: 6 }];
  const z: Rect[] = [{ x: 6, y: H - 6, w: W - 12, h: 6 }, { x: 6, y: 0, w: W - 12, h: 6 }, { x: 0, y: 6, w: 6, h: H - 12 }];
  if (n >= 4) z.push({ x: W - 6, y: 6, w: 6, h: H - 12 });
  return z;
}
export const SEAT_NAMES = ['South', 'North', 'West', 'East'];
/** Prize tokens: centre line, 6" apart, ≥6" from each deployment zone → 12/18/24" (FullRules §03.3). */
export function prizes(W = TABLE_W, H = TABLE_H): Prize[] {
  return [12, 18, 24].map((x, i) => ({ id: `prize${i + 1}`, x: (x / 36) * W, y: H / 2, r: 0.5, claimedBy: null }));
}
function distPtRect(p: Pt, r: Rect) {
  const dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.w)), dy = Math.max(r.y - p.y, 0, p.y - (r.y + r.h));
  return Math.hypot(dx, dy);
}
export const CLUTTER_COUNT: Record<number, number> = { 2: 8, 3: 10, 4: 12 };
export const CLUTTER_SCALE: Record<number, number> = { 2: 1, 3: 1, 4: 0.95 };
export const CLUTTER_GAP = 1.5, PRIZE_GAP = 1.5;

/** Seeded "Shuffle the table". Rules require only: Clutter ≥1" across. House constraints documented in notes/ambiguities.md. */
export function shuffleTable(seed: string, n: number, W = TABLE_W, H = TABLE_H): { clutter: Clutter[]; decor: Decor } {
  const rnd = seededRng(seed);
  const zs = zones(n, W, H), pz = prizes(W, H);
  const kinds: ClutterKind[] = Object.keys(PARTS) as ClutterKind[];
  const count = CLUTTER_COUNT[n] ?? 8, baseScale = CLUTTER_SCALE[n] ?? 1;
  let bag: ClutterKind[] = [];
  const out: Clutter[] = [];
  const SMALL: ClutterKind[] = ['shaker', 'bottle', 'candle', 'pint', 'cards', 'coaster'];
  for (let i = 0; i < count; i++) {
    if (!bag.length) bag = shuffle(kinds, rnd);
    const first = bag.pop()!;
    // if the drawn object won't fit anywhere legal, fall back to smaller objects (a full table gets the salt shaker)
    for (const kind of [first, ...SMALL.filter(k => k !== first)]) {
      let placed = false;
      for (let attempt = 0; attempt < 400 && !placed; attempt++) {
        const scale = baseScale * (attempt < 200 ? 1 : 0.9);
        const c: Clutter = { id: `c${i}`, kind, x: rnd() * W, y: rnd() * H, rot: Math.round(rnd() * 360), scale, tall: CLUTTER_INFO[kind].tall, parts: PARTS[kind] };
        const wp = worldParts(c);
        const ok = wp.every(p =>
          p.dx - p.r >= 0.3 && p.dx + p.r <= W - 0.3 && p.dy - p.r >= 0.3 && p.dy + p.r <= H - 0.3 &&
          zs.every(z => distPtRect({ x: p.dx, y: p.dy }, z) >= p.r) &&
          pz.every(q => Math.hypot(q.x - p.dx, q.y - p.dy) - q.r - p.r >= PRIZE_GAP) &&
          out.every(o => worldParts(o).every(op => Math.hypot(op.dx - p.dx, op.dy - p.dy) - op.r - p.r >= CLUTTER_GAP)));
        if (ok) { out.push(c); placed = true; }
      }
      if (placed) break;
    }
  }
  const decor: Decor = {
    rings: Array.from({ length: 6 }, () => ({ x: rnd() * W, y: rnd() * H, r: 1.5 + rnd() * 0.4, o: 0.25 + rnd() * 0.3 })),
    puddle: { x: 6 + rnd() * (W - 12), y: H / 2 + (rnd() < 0.5 ? -1 : 1) * (4.5 + rnd() * 2), s: 0.9 + rnd() * 0.4, rot: rnd() * 360 },
    towel: { side: rnd() < 0.5 ? 'left' : 'right', y: 4 + rnd() * (H - 14), rot: -8 + rnd() * 16 },
    scuffs: Array.from({ length: 14 }, () => ({ x: rnd() * W, y: rnd() * H, l: 0.6 + rnd() * 2.5, a: rnd() * 180 })),
  };
  return { clutter: out, decor };
}

/** Validate a layout against the house constraints (used by self-test). */
export function validateLayout(clutter: Clutter[], n: number): string[] {
  const errs: string[] = []; const zs = zones(n), pz = prizes();
  clutter.forEach(c => { if (Math.max(...c.parts.map(p => p.r)) * 2 * c.scale < 1) errs.push(`${c.id} under 1" across`); });
  clutter.forEach((c, i) => worldParts(c).forEach(p => {
    if (zs.some(z => distPtRect({ x: p.dx, y: p.dy }, z) < p.r - 1e-6)) errs.push(`${c.id} in deployment zone`);
    if (pz.some(q => Math.hypot(q.x - p.dx, q.y - p.dy) - q.r - p.r < PRIZE_GAP - 1e-6)) errs.push(`${c.id} too close to prize`);
    clutter.slice(i + 1).forEach(o => worldParts(o).forEach(op => { if (Math.hypot(op.dx - p.dx, op.dy - p.dy) - op.r - p.r < CLUTTER_GAP - 1e-6) errs.push(`${c.id}/${o.id} too close`); }));
  }));
  return errs;
}
