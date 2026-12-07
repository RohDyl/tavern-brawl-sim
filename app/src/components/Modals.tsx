import { useState } from 'react';
import * as G from '../game';
import type { Game } from '../game';
import { GearCard, GearBack } from './GearCard';

/** Forced discard (End Phase step 3): the hand limit is a real rule — the next turn can't start until the hand is at 7. */
export function DiscardModal({ g, pi, onDiscard, onUndo }: { g: Game; pi: number; onDiscard: (c: string) => void; onUndo?: () => void }) {
  const [show, setShow] = useState(false);
  const p = g.players[pi]; const n = G.handExcess(g, pi);
  return <div className="modal-back" role="dialog" aria-modal="true" aria-label="Discard down to the hand limit">
    <div className="modal discard" style={{ ['--pc' as string]: p.color }}>
      <h2><i style={{ background: p.color }} />{p.name}: discard {n} {n === 1 ? 'card' : 'cards'}</h2>
      <p>Hand limit is {G.HAND_LIMIT}. You can hold more during your turn, but at the end of the turn you discard down to {G.HAND_LIMIT} — tap the cards to throw away. <b>{p.hand.length}</b> in hand, <b>{n}</b> to go.</p>
      {!show ? <button className="big" onClick={() => setShow(true)}>Show {p.name}'s hand</button> : <div className="dc-grid">
        {p.hand.map(c => <button key={c} className="dc-card" onClick={() => onDiscard(c)} title={`Discard ${G.cardDef(c).name}`}><GearCard d={G.cardDef(c)} /><span>Discard</span></button>)}
      </div>}
      {!show && <div className="dc-backs">{p.hand.map(c => <div key={c} className="dc-back"><GearBack /></div>)}</div>}
      {onUndo && <button className="ghost" onClick={onUndo}>↶ Undo last</button>}
    </div>
  </div>;
}

/** Restart: rematch on the same table, or a brand-new game. */
export function RestartModal({ onRematch, onNew, onCancel, canRematch }: { onRematch: () => void; onNew: () => void; onCancel: () => void; canRematch: boolean }) {
  return <div className="modal-back" role="dialog" aria-modal="true" aria-label="Restart" onClick={onCancel}>
    <div className="modal restart" onClick={e => e.stopPropagation()}>
      <h2>Restart the brawl?</h2>
      <p>This wipes the current game — hands, tokens, blood, scores, log and undo history.</p>
      <button className="big" disabled={!canRematch} onClick={onRematch}>🔁 Rematch, same table<small>Same table seed and crews, fresh deal, back to deployment</small></button>
      <button className="big alt" onClick={onNew}>🆕 New game<small>Back to player count and crew pick, new table</small></button>
      <button className="ghost" onClick={onCancel}>Cancel</button>
    </div>
  </div>;
}
