// Response window after any Gear card is played: Cut Off (chains), Slick Vince's That's My Card / I'll Have That.
import type { Game } from '../game';
import { cardDef, log, drawCards, isBloodied } from '../game';
import type { Ctx, Opt } from './ctx';
import { bbOf, canDA, spendDA, bbDaCost, sigFree, markSig, isBB } from './engine';

const others = (g: Game, pi: number) => g.players.map((_, i) => i).filter(i => i !== pi && !g.players[i].out);
const vince = (g: Game, pi: number) => { const b = bbOf(g, pi); return b && !b.ko && isBB(b, 'vince') ? b : null; };

/** Returns true if the card was cancelled. stealTo: player who takes the card after it resolves (I'll Have That). */
export async function respond(ctx: Ctx, pi: number, inst: string, depth = 0): Promise<{ cancelled: boolean; stealTo: number | null }> {
  let stealTo: number | null = null;
  for (const op of others(ctx.g(), pi)) {
    const g = ctx.g(); const p = g.players[op];
    const cut = p.hand.find(c => c.startsWith('cut-off#'));
    const v = vince(g, op);
    const opts: Opt<string>[] = [];
    if (cut) opts.push({ label: `✂ Cut Off (cancel ${cardDef(inst).name})`, value: 'cut', who: op, kind: 'react' });
    if (v && sigFree(g, op) && p.hand.length > (cut ? 0 : 0) && p.hand.length >= 1) opts.push({ label: `✦ That's My Card (discard 1, cancel it)`, value: 'tmc', who: op, kind: 'react' });
    if (v && depth === 0 && stealTo === null && canDA(g, v, bbDaCost(v))) opts.push({ label: `🩸 I'll Have That (${bbDaCost(v)} blood: take the card after it resolves)`, value: 'iht', who: op, kind: 'react' });
    if (!opts.length) continue;
    const pick = await ctx.choose({ who: op, title: `${p.name}: respond to ${cardDef(inst).name}?`, text: `${g.players[pi].name} just played ${cardDef(inst).name}.`, options: [...opts, { label: 'Let it resolve', value: 'no', who: op, kind: 'ghost' }], cancel: null });
    if (!pick || pick === 'no') continue;
    if (pick === 'cut') {
      ctx.update(x => { x.players[op].hand = x.players[op].hand.filter(c => c !== cut); x.discard.push(cut!); log(x, `✂ ${x.players[op].name} plays Cut Off on ${cardDef(inst).name}!`, op); });
      const r = await respond(ctx, op, cut!, depth + 1); // the Cut Off can itself be Cut Off
      if (!r.cancelled) { ctx.update(x => log(x, `${cardDef(inst).name} is cancelled — no effect (costs still paid).`, pi)); return { cancelled: true, stealTo: null }; }
    } else if (pick === 'tmc') {
      const d = await ctx.pickCards({ who: op, title: `That's My Card: discard 1 card`, cards: ctx.g().players[op].hand, min: 1, max: 1, cancel: 'Never mind' });
      if (!d) continue;
      ctx.update(x => { const q = x.players[op]; q.hand = q.hand.filter(c => c !== d[0]); x.discard.push(d[0]); markSig(x, op); log(x, `✦ That's My Card! ${q.name} discards ${cardDef(d[0]).name} and cancels ${cardDef(inst).name}.`, op); });
      return { cancelled: true, stealTo: null };
    } else if (pick === 'iht') {
      ctx.update(x => { const vv = vince(x, op)!; spendDA(x, vv, bbDaCost(vv), "I'll Have That"); if (isBloodied(vv)) { drawCards(x, op, 1); log(x, `${x.players[op].name} also draws 1 (Bloodied).`, op); } });
      stealTo = op;
    }
  }
  return { cancelled: false, stealTo };
}
/** Move a resolved card from the discard pile to the thief's hand. */
export function steal(x: Game, inst: string, to: number) {
  const i = x.discard.lastIndexOf(inst); if (i >= 0) x.discard.splice(i, 1);
  x.players[to].hand.push(inst); log(x, `🃏 ${x.players[to].name} takes ${cardDef(inst).name} into their hand (I'll Have That).`, to);
}
