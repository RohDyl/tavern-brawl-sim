// Decision prompts for the rules engine: the players only decide; the engine does the bookkeeping.
import type { Game } from '../game';
import { cardDef } from '../game';
import type { Opt, AttackView, MoveReq, PickReq } from '../rules/ctx';
import { GearCard } from './GearCard';
import { Die } from './FistFight';
import { useState } from 'react';

export type Prompt =
  | { k: 'choose'; o: { who: number | null; title: string; text?: string; options: Opt<unknown>[]; cancel?: string | null }; resolve: (v: unknown) => void }
  | { k: 'pick'; o: PickReq; resolve: (v: string | null) => void }
  | { k: 'cards'; o: { who: number; title: string; text?: string; cards: string[]; min: number; max: number; cancel?: string | null }; resolve: (v: string[] | null) => void }
  | { k: 'move'; o: MoveReq; resolve: (v: { x: number; y: number } | null) => void; err?: string };
export interface AttackState { v: AttackView; buttons: Opt<string>[]; pickDie?: { side: 'atk' | 'def'; who: number; text: string }; resolve: (v: string | { die: number }) => void; }

const pc = (g: Game, who: number | null | undefined) => (who === null || who === undefined ? '#f4ead2' : g.players[who]?.color ?? '#f4ead2');
const whoName = (g: Game, who: number | null | undefined) => (who === null || who === undefined ? '' : g.players[who]?.name ?? '');

/** Floating prompt card over the table (choices, board targeting, guided moves). */
export function PromptBar({ g, p }: { g: Game; p: Prompt }) {
  if (p.k === 'cards') return <CardsModal g={g} p={p} />;
  const who = p.o.who;
  return <div className="pbar" role="dialog" aria-label={p.o.title} style={{ ['--pc' as string]: pc(g, who) }}>
    {whoName(g, who) && <div className="pwho"><i />{whoName(g, who)} decides</div>}
    <h4>{p.o.title}</h4>
    {p.k === 'choose' && <>{p.o.text && <p>{p.o.text}</p>}
      <div className="popts">{p.o.options.map((o, i) => <button key={i} className={`po ${o.kind ?? ''}`} disabled={o.disabled} title={o.hint} onClick={() => p.resolve(o.value)}>{o.label}{o.hint && <small>{o.hint}</small>}</button>)}
        {p.o.cancel && <button className="po ghost" onClick={() => p.resolve(null)}>{p.o.cancel}</button>}</div></>}
    {p.k === 'pick' && <>
      <p>Tap a highlighted model on the table{p.o.ids.length ? '' : ' — none can be picked right now'}.</p>
      <div className="popts">{p.o.ids.map(id => { const m = g.models.find(x => x.id === id); return m ? <button key={id} className="po" style={{ ['--mc' as string]: pc(g, m.owner) }} onClick={() => p.resolve(id)}>🎯 {m.name}{p.o.note?.[id] ? <small>{p.o.note[id]}</small> : null}</button> : null; })}
        {p.o.note && Object.keys(p.o.note).filter(id => !p.o.ids.includes(id)).map(id => { const m = g.models.find(x => x.id === id); return m ? <button key={id} className="po" disabled>{m.name}<small>{p.o.note![id]}</small></button> : null; })}
        {p.o.cancel && <button className="po ghost" onClick={() => p.resolve(null)}>{p.o.cancel}</button>}</div></>}
    {p.k === 'move' && <>
      <p>{p.o.place ? 'Drag the model to its new spot.' : `Drag ${g.models.find(m => m.id === p.o.modelId)?.name} — up to ${p.o.max}″ in one drag.`} {p.o.path?.ignoreTerrain ? 'Clutter doesn\'t block; models do.' : p.o.place ? '' : 'Models and tall Clutter block the path.'}</p>
      {p.err && <p className="perr">⚠ {p.err}</p>}
      <div className="popts"><button className="po ghost" onClick={() => p.resolve(null)}>Skip / cancel</button></div></>}
  </div>;
}

function CardsModal({ g, p }: { g: Game; p: Extract<Prompt, { k: 'cards' }> }) {
  const [sel, setSel] = useState<string[]>([]);
  const o = p.o; const ok = sel.length >= o.min && sel.length <= o.max;
  return <div className="modal-back" role="dialog" aria-modal="true" aria-label={o.title}>
    <div className="modal pick" style={{ ['--pc' as string]: pc(g, o.who) }}>
      <h2><i style={{ background: pc(g, o.who) }} />{o.title}</h2>
      {o.text && <p>{o.text}</p>}
      <div className="dc-grid">{o.cards.map(c => <button key={c} className={`dc-card ${sel.includes(c) ? 'on' : ''}`} onClick={() => setSel(s => s.includes(c) ? s.filter(k => k !== c) : o.max === 1 ? [c] : s.length < o.max ? [...s, c] : s)}><GearCard d={cardDef(c)} /><span>{sel.includes(c) ? '✓ Chosen' : 'Choose'}</span></button>)}</div>
      <div className="popts center"><button className="big" disabled={!ok || !sel.length} onClick={() => p.resolve(sel)}>Confirm</button>{o.cancel && <button className="ghost" onClick={() => p.resolve(o.min === 0 ? [] : null)}>{o.cancel}</button>}</div>
    </div>
  </div>;
}

/** The attack panel (right dock): every modifier listed, dice rolled by the engine, results applied automatically. */
export function AttackPanel({ g, a }: { g: Game; a: AttackState }) {
  const v = a.v; const att = g.models.find(m => m.id === v.attId); const def = g.models.find(m => m.id === v.defId);
  return <div className="step attack" style={{ ['--pc' as string]: att ? pc(g, att.owner) : '#fff' }}>
    <h2>{v.kind === 'ranged' ? '🎯' : '👊'} {v.title}</h2>
    <div className="vs"><b style={{ color: att ? pc(g, att.owner) : undefined }}>{att?.name}</b> → <b style={{ color: def ? pc(g, def.owner) : undefined }}>{def?.name}</b></div>
    <ul className="mods">{v.mods.map((m, i) => <li key={i}>{m}</li>)}</ul>
    <p className="dim">Hit on {v.skill}+ · Crit {v.critLo === v.critHi ? `on ${v.critLo}` : `${v.critLo}–${v.critHi}`} · Defence {v.defValue}+</p>
    {v.atk && <><div className="lbl">Attack dice</div><div className="dice">{v.atk.map((d, i) => <Die key={i} v={d.auto ? 20 : d.v} res={(d.res || 'miss') as never} dim={d.removed} onClick={a.pickDie?.side === 'atk' && !d.removed ? () => a.resolve({ die: i }) : undefined} />)}</div></>}
    {v.def && <><div className="lbl">Defence dice</div><div className="dice">{v.def.map((d, i) => <Die key={i} v={d.v} res={(d.res || 'miss') as never} dim={d.removed} onClick={a.pickDie?.side === 'def' && !d.removed ? () => a.resolve({ die: i }) : undefined} />)}</div></>}
    {v.note && <p className="note">{v.note}</p>}
    {v.result && <p className={`applied ${v.result.net > 0 ? 'hurt' : ''}`}>✓ {v.result.text}</p>}
    {a.pickDie && <p className="pick" style={{ color: pc(g, a.pickDie.who) }}>👉 {whoName(g, a.pickDie.who)}: {a.pickDie.text}</p>}
    <div className="popts">{a.buttons.map((b, i) => <button key={i} className={`po ${b.kind ?? ''}`} style={b.who !== null && b.who !== undefined ? { ['--mc' as string]: pc(g, b.who) } : undefined} disabled={b.disabled} title={b.hint} onClick={() => a.resolve(b.value)}>{b.label}{b.who !== null && b.who !== undefined && b.kind === 'react' ? <small>{whoName(g, b.who)}</small> : null}</button>)}</div>
  </div>;
}
