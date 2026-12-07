import { useState } from 'react';
import * as G from '../game';
import type { Game, Model, Option } from '../game';

const OPT_LABEL: Record<Option, string> = { move: 'Move & Act', syg: 'Stand Your Ground', legit: 'Leg It', shove: 'Shove Through' };
const inch = (n: number) => `${n.toFixed(1).replace(/\.0$/, '')}″`;

/** Plain-words "what do I do now" line for whoever is up. */
export function nextStep(g: Game, sel: Model | undefined, bidsLen: number, ffOpen: boolean): { who: number | null; text: string } {
  const act = g.activation; const am = act ? g.models.find(m => m.id === act.modelId) : undefined;
  switch (g.phase) {
    case 'squads': return { who: null, text: 'Pick the number of players, each Big Bozza and crew.' };
    case 'table': return { who: null, text: 'Shuffle the table until you like it, then deal.' };
    case 'initiative': return { who: g.initiative, text: `${g.players[g.initiative].name} won the roll — they place first.` };
    case 'deploy': return G.allPlaced(g) ? { who: null, text: 'Everyone is in. Start Turn 1.' } : { who: g.placer, text: `Drag one model into your deployment zone (${g.models.filter(m => m.owner === g.placer && !m.placed).length} left).` };
    case 'bid': return { who: Math.min(bidsLen, g.playerCount - 1), text: 'Tip the Barman: bid one card face down — or bid nothing.' };
    case 'end': { const md = G.mustDiscard(g); if (md.length) return { who: md[0], text: `Discard ${G.handExcess(g, md[0])} to get down to ${G.HAND_LIMIT}.` }; return { who: null, text: g.turn >= 4 ? 'Final scoring.' : `Check the report, then start Turn ${g.turn + 1}.` }; }
    case 'over': return { who: null, text: g.winner ?? 'Game over.' };
    case 'action': {
      const p = g.players[g.current]; const tok = p.orderTokens + p.commandTokens;
      if (act && am) {
        const mi = G.moveInfo(am, act);
        if (ffOpen) return { who: g.current, text: 'Resolve the Fist Fight.' };
        const hasMove = act.option !== 'syg'; const moveDone = !hasMove || mi.spent || act.used > 0 || act.actionUsed;
        if (!moveDone) return { who: g.current, text: act.option === 'shove' ? `Shove ${am.name} up to ${inch(mi.total)} in a straight line.` : act.option === 'legit' ? `Leg It: move ${mi.leg + 1} of 2 — up to ${inch(mi.left)} (drag ${am.name}).` : `Move ${am.name} up to ${inch(mi.left)} — or skip the move.` };
        if (act.option === 'legit' || act.option === 'shove') return { who: g.current, text: mi.spent ? 'Moves done — no Action on this option. End the activation.' : act.option === 'legit' ? 'Move again, or end the activation.' : 'End the activation.' };
        if (!act.actionUsed) return { who: g.current, text: act.option === 'syg' ? 'Choose an Action: Fist Fight an engaged enemy.' : 'Choose an Action: Fist Fight, play an Order card, or use the BB Active.' };
        return { who: g.current, text: 'Action used. Play a buff card if you want one, then End activation.' };
      }
      if (!tok) return { who: g.current, text: 'No tokens left — pass.' };
      if (sel && sel.owner === g.current) return { who: g.current, text: `Choose how ${sel.name} activates.` };
      return { who: g.current, text: `Pick a model to activate (${p.orderTokens} Order${p.commandTokens ? ' + 1 Command' : ''} Token${p.orderTokens + p.commandTokens === 1 ? '' : 's'} left).` };
    }
  }
  return { who: null, text: '' };
}

const STEPS_ORDER = ['Reset activations', 'Gain Order Tokens', 'Command Token', 'Draw 1 per model', 'Bid (Turn 2+)'];
const STEPS_END = ['Claim Prizes', 'Victory check', 'Discard to 7'];

export default function Tracker({ g, sel, bidsLen, ffOpen }: { g: Game; sel: Model | undefined; bidsLen: number; ffOpen: boolean }) {
  const [open, setOpen] = useState(false);
  const act = g.activation; const am = act ? g.models.find(m => m.id === act.modelId) : undefined;
  const ns = nextStep(g, sel, bidsLen, ffOpen);
  const who = ns.who !== null ? g.players[ns.who] : null;
  const phKey = g.phase === 'action' ? 'action' : g.phase === 'order' || g.phase === 'bid' ? 'order' : g.phase === 'end' || g.phase === 'over' ? 'end' : 'setup';
  const phases: [string, string][] = [['order', 'Order'], ['action', 'Action'], ['end', 'End']];
  // activation mini stepper
  const mi = am && act ? G.moveInfo(am, act) : null;
  let step = 0;
  if (g.phase === 'action') {
    if (!act) step = sel && sel.owner === g.current ? 1 : 0;
    else { const hasMove = act.option !== 'syg'; const moveDone = !hasMove || !!mi?.spent || act.used > 0 || act.actionUsed; step = !moveDone ? 2 : (act.option === 'legit' || act.option === 'shove' || act.actionUsed) ? 4 : 3; }
  }
  const hasAction = !act || (act.option !== 'legit' && act.option !== 'shove');
  const stepNames = ['Choose model', 'Choose option', 'Move', 'Action', 'Done'];
  // order queue: whose go is next (players alternate; a player with no tokens is skipped by passing)
  const queue: number[] = []; if (g.phase === 'action') for (let k = 0; k < Math.min(4, g.playerCount * 2); k++) { const pi = (g.current + k) % g.playerCount; if (!g.players[pi].out) queue.push(pi); }
  return <div className="trackbar" style={{ ['--pc' as string]: who?.color ?? '#f4ead2' }}>
    <div className="tb-turn" title="The game lasts 4 turns">
      <span className="tb-lbl">Turn</span><b>{Math.max(g.turn, 0) || '–'}<small>/4</small></b>
      <span className="pints">{[1, 2, 3, 4].map(t => <i key={t} className={g.turn === t ? 'now' : g.turn > t ? 'done' : ''} />)}</span>
    </div>
    <div className="tb-phase">
      {g.turn === 0 ? <span className="ph now setup">Setup</span> : phases.map(([k, l], i) => <span key={k} className={`ph ${phKey === k ? 'now' : phKey === 'end' && k !== 'end' || (phKey === 'action' && k === 'order') ? 'past' : ''}`}>{i > 0 && <em>▸</em>}{l}</span>)}
      <div className="tb-sub">
        {g.turn > 0 && phKey === 'order' && STEPS_ORDER.map((s, i) => <span key={s} className={i === 4 && g.phase === 'bid' ? 'now' : g.phase === 'bid' || i < 4 ? 'done' : ''}>{i === 4 && g.turn < 2 ? <s>{s}</s> : s}</span>)}
        {phKey === 'end' && STEPS_END.map((s, i) => <span key={s} className={g.phase === 'over' || i < 2 || G.mustDiscard(g).length === 0 ? 'done' : 'now'}>{s}</span>)}
      </div>
    </div>
    <div className="tb-who">
      {who ? <><i style={{ background: who.color }} /><b style={{ color: who.color }}>{who.name}</b></> : <b className="neutral">{g.phase === 'over' ? 'Game over' : 'Table'}</b>}
      <span className="tb-do">{ns.text}</span>
    </div>
    {g.phase === 'action' && <div className="tb-queue" title="Players alternate activations, starting with the initiative player">
      <span className="tb-lbl">Order</span>
      {queue.slice(0, 3).map((pi, k) => <span key={k} className={`q ${k === 0 ? 'now' : ''}`} style={{ ['--qc' as string]: g.players[pi].color }}>{k > 0 && <em>▸</em>}<i />{g.players[pi].name.split(' ')[0]}<small>{g.players[pi].orderTokens}{g.players[pi].commandTokens ? '+★' : ''}</small></span>)}
    </div>}
    <button className="tb-more" onClick={() => setOpen(!open)} title="Per-model status, tokens">{open ? '▾' : '▸'} Crews</button>
    {g.phase === 'action' && <div className="tb-steps" title="Activation steps">
      {stepNames.map((s, i) => <span key={s} className={`st ${i < step ? 'done' : i === step ? 'now' : ''} ${i === 3 && !hasAction ? 'skip' : ''}`}><b>{i + 1}</b>{s}</span>)}
      {am && act && mi && <span className="tb-move">{am.name} · {OPT_LABEL[act.option]}{act.option !== 'syg' ? ` · ${act.option === 'legit' ? `move ${mi.leg + 1}/2 ` : ''}${mi.used.toFixed(1)}″ of ${inch(mi.total)} used` : ''}</span>}
    </div>}
    {open && <div className="tb-pop">
      <small className="build">Build {__BUILD__} · hand limit {G.HAND_LIMIT} · all bookkeeping is automatic (🛠 Fix for manual corrections)</small>
      {g.players.map((p, pi) => <div key={pi} className="tb-crew" style={{ ['--qc' as string]: p.color }}>
        <div className="tb-ch"><i /><b>{p.name}</b><span>{p.orderTokens} Order · {p.commandTokens} Command · {p.hand.length} cards{p.hand.length > G.HAND_LIMIT ? ` (limit ${G.HAND_LIMIT})` : ''} · {p.score} pts</span></div>
        {g.models.filter(m => m.owner === pi).map(m => { const lim = G.actLimit(m); const st = m.ko ? 'KO' : G.isBloodied(m) ? 'bloodied' : 'ok';
          return <div key={m.id} className={`tb-m ${m.ko ? 'ko' : ''}`}><span>{m.short}</span><em>{m.name}</em>
            <span className={`pill ${m.ko ? '' : m.orderActs + m.cmdActs > 0 ? 'done' : 'ready'}`}>{m.ko ? 'KO' : m.orderActs + m.cmdActs > 0 ? `activated ${m.orderActs + m.cmdActs}${lim > 1 ? `/${lim}` : ''}` : 'ready'}</span>
            <span className={`bl ${st}`}>{m.blood}/{m.maxBlood}🩸</span></div>; })}
      </div>)}
    </div>}
  </div>;
}
