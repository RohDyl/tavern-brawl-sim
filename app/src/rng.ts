export function hashSeed(s: string): number {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}
export function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const seededRng = (seed: string) => mulberry32(hashSeed(seed));
const WORDS = ['PINT', 'STOUT', 'LAGER', 'SNUG', 'TAP', 'KEG', 'CASK', 'ALE', 'PORTER', 'SHANDY', 'BITTER', 'MILD', 'CIDER', 'NOG', 'TOT'];
export function newSeed(): string {
  const r = () => crypto.getRandomValues(new Uint32Array(1))[0];
  return `${WORDS[r() % WORDS.length]}-${(r() % 9000) + 1000}`;
}
/** True dice (not seeded) — d20 */
export const d20 = () => (crypto.getRandomValues(new Uint32Array(1))[0] % 20) + 1;
export function shuffle<T>(arr: T[], rnd: () => number = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
