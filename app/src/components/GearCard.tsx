import type { CSSProperties } from 'react';
import type { GearDef } from '../rules/gear';
import { GEAR_ART, CARD_BACK_ART } from '../rules/gearArt';

// Card face in the style of Dyl's printed cards: thick black rounded frame, white body, chunky title,
// illustration, type label bottom-left, coin (the bid "tip") bottom-right, cream rules box with
// a bonus line, small footer. Everything is sized in cqw so the same component works at any size.
const TYPE_LABEL: Record<string, string> = { Order: 'Order', Free: 'Free Action', Reaction: 'Reaction', Special: 'Special' };

function splitBonus(b?: string): { icon: string; text: string } | null {
  if (!b) return null;
  const m = b.match(/^(\p{Extended_Pictographic}\uFE0F?)\s*(.*)$/u);
  return m ? { icon: m[1], text: m[2] } : { icon: '', text: b };
}
function splitRules(text: string): { head?: string; body: string } {
  const m = text.match(/^Range (\d+)"( LoS)?\.\s*(.*)$/s);
  if (m) return { head: `Range ${m[1]}” ${m[2] ? '| Requires LoS' : ''}`.trim(), body: m[3] };
  return { body: text };
}
const nice = (s: string) => s.replace(/"/g, '”');

export function GearCard({ d, className = '', style }: { d: GearDef; className?: string; style?: CSSProperties }) {
  const art = GEAR_ART[d.id];
  const bonus = splitBonus(d.bonus);
  const { head, body } = splitRules(d.text);
  const len = d.name.length;
  const tsize = len > 13 ? 7.6 : len > 10 ? 8.8 : 10.6;
  const long = body.length > 150;
  return <div className={`gc t-${d.type.toLowerCase()} tip-${d.tip.toLowerCase()} ${long ? 'long' : ''} ${className}`} style={style}><div className="gc-in">
    <div className="gc-title" style={{ fontSize: `${tsize}cqw` }}>{d.name}</div>
    <div className="gc-art">
      {art ? <img src={art} alt={d.name} draggable={false} />
        : <div className="gc-noart"><b>{d.name}</b><span>art to come</span></div>}
    </div>
    <div className="gc-row"><span className="gc-type">{TYPE_LABEL[d.type]}</span><span className="gc-coin">{d.tip}</span></div>
    <div className="gc-rules">
      {head && <div className="gc-head">{head}</div>}
      <div className="gc-body">{nice(body)}</div>
      {bonus && <div className="gc-bonus"><i>{bonus.icon}</i><span>{nice(bonus.text)}</span></div>}
    </div>
    <div className="gc-foot">Tavern Brawl 2026</div>
  </div></div>;
}

export function GearBack({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <div className={`gc gc-backface ${className}`} style={style}><div className="gc-in"><img src={CARD_BACK_ART} alt="Tavern Brawl card back" draggable={false} /></div></div>;
}
