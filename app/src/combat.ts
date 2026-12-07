// Fist Fight resolution exactly per FullRules §07.
export type AtkResult = 'crit' | 'hit' | 'miss';
export type DefResult = 'critblock' | 'block' | 'fail';
/** critLo..critHi defaults to exactly Skill. Natural 1 always misses. */
export function classifyAttack(roll: number, skill: number, critLo = skill, critHi = skill): AtkResult {
  if (roll === 1) return 'miss';
  if (roll >= critLo && roll <= critHi) return 'crit';
  if (roll <= skill) return 'hit';
  return 'miss';
}
export function classifyDefence(roll: number, def: number): DefResult {
  if (roll === 1) return 'fail';
  if (roll === def) return 'critblock';
  if (roll <= def) return 'block';
  return 'fail';
}
export interface Resolution { crits: number; hits: number; raw: number; critBlocks: number; blocks: number; blockedByBlocks: number; blockedByCrit: number; net: number; }
/** Assign blocks to the defender's advantage: normal Blocks only stop Hits; each Crit Block stops 2 (a Crit or two Hits). */
export function resolve(atk: AtkResult[], def: DefResult[]): Resolution {
  const crits = atk.filter(a => a === 'crit').length, hits = atk.filter(a => a === 'hit').length;
  const critBlocks = def.filter(d => d === 'critblock').length, blocks = def.filter(d => d === 'block').length;
  const blockedByBlocks = Math.min(blocks, hits);
  const remaining = crits * 2 + (hits - blockedByBlocks);
  const blockedByCrit = Math.min(critBlocks * 2, remaining);
  return { crits, hits, raw: crits * 2 + hits, critBlocks, blocks, blockedByBlocks, blockedByCrit, net: remaining - blockedByCrit };
}
