import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Game, Model } from '../game';
import { GearCard, GearBack } from './GearCard';
import { cardDef, stats, isBloodied, bloodiedAt } from '../game';
import { BOZZA_BY_ID, ARCH_ICON, CREW, type BozzaDef } from '../rules/bozzas';
import { CLUTTER_INFO, SEAT_NAMES } from '../table';
import type { HoverInfo } from './Board';

export const ARCH_CLASS: Record<string, string> = { Bruiser: 'bruiser', Barfly: 'barfly', 'Mob Boss': 'mob', Grifter: 'grifter' };

export function BBCard({ g, pi }: { g: Game; pi: number }) {
  const bbm = g.models.find(m => m.owner === pi && m.kind === 'bb'); if (!bbm) return null;
  const b = BOZZA_BY_ID[bbm.short]; const flipped = bbm.flipped;
  const split = (t: string) => { const i = t.indexOf('Bloodied:'); return i < 0 ? [t, ''] : [t.slice(0, i), t.slice(i)]; };
  const [daN, daB] = split(b.da.text);
  return <div className={`bbcard ${ARCH_CLASS[b.arch]} ${flipped ? 'flipped' : ''} ${bbm.ko ? 'ko' : ''}`}>
    <div className="bb-inner">
      <div className="bb-face front"><BBFace b={b} bbm={bbm} side="front" daN={daN} daB={daB} /></div>
      <div className="bb-face back"><BBFace b={b} bbm={bbm} side="back" daN={daN} daB={daB} /></div>
    </div>
  </div>;
}
function BBFace({ b, bbm, side, daN, daB }: { b: BozzaDef; bbm: Model; side: 'front' | 'back'; daN: string; daB: string }) {
  const back = side === 'back';
  const daCost = back ? b.da.costBloodied : b.da.cost;
  return <>
    <div className="head">
      <div>
        <div className="name">{b.name}</div>
        <div className="arch">{ARCH_ICON[b.arch]} {b.arch}{back ? '  ·  BLOODIED' : ''}</div>
      </div>
      <div className="stats">
        <span className="chip">Skill <span>{b.skill}</span></span>
        <span className="chip">Blood <span>{bbm.blood}/{b.blood}</span></span>
        <span className="chip">Spd <span>{b.speed}"</span></span>
        <span className="chip">Atk <span>{b.atk}</span></span>
        <span className="chip">Def <span>{b.def}/{b.defCover}</span></span>
      </div>
    </div>
    <div className="body">
      <div className="ab"><div className="ab-label">PASSIVE</div><div className="ab-name">{b.passive.name}</div><div className="ab-text">{b.passive.text}</div></div>
      <div className="ab"><div className="ab-label">ACTIVE — YOUR ACTION</div><div className="ab-name">{b.active.name}</div><div className="ab-text">{b.active.text}</div></div>
      <div className={`ab da ${back ? 'hot' : ''}`}>
        <div className="ab-label">DESPERATE ACT — {daCost.toUpperCase()}</div>
        <div className="ab-name">{b.da.name}</div>
        <div className="ab-text">{daN}{daB && <span className={back ? 'bl-on' : 'bl-off'}> {daB}</span>}</div>
      </div>
    </div>
    <div className="sig"><strong>✦ {b.sig.name} · {b.sig.timing}</strong>{b.sig.text}</div>
    {back && <div className="unlock">Bloodied unlock: enhanced Desperate Acts · two per activation</div>}
  </>;
}

export function ModelCard({ m }: { m: Model }) {
  if (m.kind === 'bb') return null;
  const c = CREW[m.kind];
  const sc = m.kind === 'scrapper';
  return <div className={`model-card ${sc ? 'card-scrapper' : 'card-brute'} ${isBloodied(m) ? 'bl' : ''} ${m.ko ? 'ko' : ''}`}>
    <div className={`c-head ${sc ? 'c-scrapper-head' : 'c-brute-head'}`}>
      <div className="c-name">{c.name.toUpperCase()}</div>
      <div className="c-cost"><b>{c.cost}</b><i>PT{c.cost > 1 ? 'S' : ''}</i></div>
    </div>
    <div className="c-tagline">{sc ? 'Quick but fragile — strength in numbers.' : 'Slow, hits twice, soaks the first punch.'}</div>
    <div className="c-stats">
      {[['SKILL', c.skill], ['BLOOD', `${m.blood}/${c.blood}`], ['SPEED', `${c.speed}"`], ['ATK', c.atk], ['DEF', `${c.def}/${c.defCover}`]].map(([l, v]) =>
        <div className="stat" key={l}><div className="stat-lbl">{l}</div><div className="stat-val"><span>{v}</span></div></div>)}
    </div>
    <div className="c-body">
      {sc ? <>
        <div className="trait-box"><div className="trait-name"><span>👥</span>Gang Up</div>
        <div className="trait-txt"><b>+1 attack die</b> per friendly Scrapper within 4" (<b>max +2</b>). Primary Fist Fight only.</div></div>
        <div className="trait-box"><div className="trait-name"><span>⚔️</span>In a Brawl</div>
        <div className="trait-txt">Attack: each die <b>≤10 hits</b>, <b>=10 crits</b> (2 dmg). Pile in with your mates!</div></div>
        <div className="trait-box"><div className="trait-name"><span>🛡</span>Fragile</div>
        <div className="trait-txt">Only 4 Blood — but Defence 10 dodges well. Use cover (+4) and numbers.</div></div>
      </> : <>
        <div className="trait-box"><div className="trait-name"><span>🪨</span>Heavy Hitter</div>
        <div className="trait-txt">Generates <b>2 Order Tokens</b> and may activate twice per turn (one token each). A Command Token may still activate it a third time.</div></div>
        <div className="trait-box"><div className="trait-name"><span>🛡</span>Thick-Skinned</div>
        <div className="trait-txt">Always rolls <b>+1 defence die</b> against any attack that lands at least one die. Stacks with Stand Your Ground, cards and Dig In. Dart stops it.</div></div>
        <div className="trait-box"><div className="trait-name"><span>🪑</span>Bar Stool</div>
        <div className="trait-txt">Only a Brute may play Bar Stool (5", 3 dice), unless your BB is a Bruiser.</div></div>
      </>}
      <div className="trait-note">🎴 Each model Scavenges once per turn if touching Clutter{sc ? ' (draw 2, keep 1)' : ''}.{sc ? '' : ' ★★ Two Order Tokens.'} ⚠️ Leaving 1" = enemy swings first.</div>
      <div className="c-foot">
        <div className="foot-item"><b>{c.speed}"</b>Move</div>
        <div className="bloodied-chip">🩸 BLOODIED ≤ {c.bloodiedAt}{isBloodied(m) ? ' · NOW' : ''}</div>
        <div className="foot-item"><b className="coin">{c.koPts}</b>KO worth</div>
      </div>
    </div>
    <div className="brand">Tavern Brawl 2026</div>
  </div>;
}

export function PlayerMats({ g, manual, onBlood, onTokens, onScore }: { g: Game; manual: boolean; onBlood: (id: string, d: number) => void; onTokens: (pi: number, kind: 'order' | 'command', d: number) => void; onScore: (pi: number, d: number) => void }) {
  return <div className={`mats ${manual ? 'manual' : ''}`}>{g.players.map((p, pi) => {
    const ms = g.models.filter(m => m.owner === pi);
    const active = (g.phase === 'action' && g.current === pi) || (g.phase === 'deploy' && g.placer === pi);
    return <div key={pi} className={`mat ${active ? 'active' : ''} ${p.out ? 'out' : ''}`} style={{ ['--pc' as string]: p.color }}>
      <div className="mat-head"><span className="pname">{p.name}</span><span className="seat">{SEAT_NAMES[pi]}{g.initiative === pi && g.phase !== 'squads' && g.phase !== 'table' ? ' · ⭐ initiative' : ''}</span></div>
      <div className="mat-row">
        <div className="score" title="Score"><b>{p.score}</b><small>pts</small><span className="adj"><button onClick={() => onScore(pi, -1)}>−</button><button onClick={() => onScore(pi, 1)}>+</button></span></div>
        <div className="tok" title="Order Tokens (pool)"><span className="hex">⬢</span><b>{p.orderTokens}</b><small>order</small><span className="adj"><button onClick={() => onTokens(pi, 'order', -1)}>−</button><button onClick={() => onTokens(pi, 'order', 1)}>+</button></span></div>
        <div className="tok" title="Command Tokens"><span className="coin">●</span><b>{p.commandTokens}</b><small>command</small><span className="adj"><button onClick={() => onTokens(pi, 'command', -1)}>−</button><button onClick={() => onTokens(pi, 'command', 1)}>+</button></span></div>
        <div className="tok" title="Cards in hand"><span>🂠</span><b>{p.hand.length}</b><small>hand</small></div>
      </div>
      <div className="roster">{ms.map(m => <span key={m.id} className={`chip ${m.ko ? 'ko' : ''} ${isBloodied(m) ? 'bl' : ''}`} title={m.name}>{m.kind === 'bb' ? '♛' : m.short} <i>{m.ko ? 'KO' : `${m.blood}`}</i>{manual && !m.ko && <span className="adj"><button onClick={() => onBlood(m.id, -1)}>−</button><button onClick={() => onBlood(m.id, 1)}>+</button></span>}</span>)}</div>
    </div>;
  })}</div>;
}

export function Tooltip({ g, h }: { g: Game; h: HoverInfo }) {
  if (!h) return null;
  let title = '', body: React.ReactNode = null;
  if (h.kind === 'model') {
    const m = g.models.find(x => x.id === h.id); if (!m) return null; const s = stats(m);
    title = `${m.name} — ${g.players[m.owner].name}`;
    const crew = m.kind !== 'bb' ? CREW[m.kind] : null;
    body = <>
      <p className="stats">Skill {s.skill} · Blood {m.blood}/{m.maxBlood} · Speed {s.speed}″ · Atk {s.atk} · Def {s.def}/{s.defCover}</p>
      <p>Bloodied at ≤{bloodiedAt(m)}{isBloodied(m) ? ' — BLOODIED now (enhanced DAs, 2 per activation)' : ''}.</p>
      {m.kind === 'brute' && <p>Heavy Hitter: 2 Order Tokens, activates twice. Thick-Skinned: +1 defence die when any attack die lands.</p>}
      {m.kind === 'scrapper' && <p>Gang Up: +1 attack die per friendly Scrapper within 4″ (max +2), primary Fist Fight only.</p>}
      {m.kind === 'bb' && <p>{BOZZA_BY_ID[m.short].passive.name}: {BOZZA_BY_ID[m.short].passive.text}</p>}
      <p className="dim">Activated this turn: {m.orderActs} order{m.cmdActs ? ' + command' : ''}{m.sygDef ? ' · Standing Ground (+1 def die)' : ''}{crew ? ` · KO worth ${crew.koPts}` : ' · KO worth 3'}</p>
    </>;
  } else if (h.kind === 'clutter') {
    const c = g.clutter.find(x => x.id === h.id)!; const info = CLUTTER_INFO[c.kind]; title = `${info.name} — Clutter`;
    body = <><p>{info.blurb}</p><p><b>Scavenge:</b> a model touching it may draw 2, keep 1 (once per model per turn, not an Action).</p><p><b>Cover:</b> within 1″ of it with it between you and the attacker → Defence +4 (fists too).</p></>;
  } else if (h.kind === 'prize') {
    title = 'Prize Token'; body = <><p>End Phase: an <b>unengaged</b> model within 1″ claims it for <b>+3</b>. One model can claim several.</p><p>If two sides each have an unengaged model within 1″, it's contested — nobody claims it.</p></>;
  } else if (h.kind === 'zone') {
    const i = Number(h.id); title = `${g.players[i].name} deployment zone`;
    body = <><p>Within 6″ of your table edge. Models are placed here one at a time, initiative player first.</p>{g.playerCount > 2 && <p className="warn">PROVISIONAL: the rules only define 2 players. 3–4 player zones are a house layout.</p>}</>;
  } else if (h.kind === 'decor') {
    title = h.id === 'puddle' ? 'Spilt pint' : 'Bar towel'; body = <p>Decoration only. Not Clutter, not cover — just the state of the place.</p>;
  }
  const left = Math.min(h.x + 16, window.innerWidth - 300), top = Math.min(h.y + 16, window.innerHeight - 200);
  return <div className="tooltip" style={{ left, top }}><h5>{title}</h5>{body}</div>;
}

export function HandPanel({ g, pi, reveal, setReveal, onPlay, onDiscard, onDraw, selectMode, onPick, playWhy, active = true }: { active?: boolean; g: Game; pi: number; reveal: boolean; setReveal: (b: boolean) => void; onPlay: (c: string) => void; onDiscard?: (c: string) => void; playWhy?: (c: string) => string | null; onDraw?: () => void; selectMode?: string; onPick?: (c: string) => void }) {
  const p = g.players[pi]; if (!p) return null;
  const fan = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(900);
  const [lifted, setLifted] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const leaveT = useRef<number | undefined>(undefined);
  const [vh, setVh] = useState(() => window.innerHeight);
  useEffect(() => { const f = () => setVh(window.innerHeight); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  useEffect(() => { if (!active) { setLifted(null); setHover(null); } }, [active]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setLifted(null); setHover(null); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  useEffect(() => {
    const el = fan.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { setLifted(null); setHover(null); }, [pi, reveal, p.hand.join('|')]);
  useEffect(() => {
    const close = (e: PointerEvent) => { if (fan.current && !fan.current.contains(e.target as Node)) setLifted(null); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  const enter = (c: string) => { window.clearTimeout(leaveT.current); setHover(c); };
  const leave = (c: string) => { window.clearTimeout(leaveT.current); leaveT.current = window.setTimeout(() => setHover(h => h === c ? null : h), 180); };

  const n = p.hand.length;
  const phone = w < 640;
  const ratio = 728 / 548;
  const avail = Math.max(140, w - 8);
  let cw = Math.max(70, Math.min(phone ? 96 : 140, Math.floor(((vh * 0.34 - 30) / 0.8) / ratio)));
  let ch = Math.round(cw * ratio);
  const minPeek = phone ? 24 : 34;
  let step = n <= 1 ? 0 : (avail - cw) / (n - 1);
  if (n > 1 && step < minPeek) {
    cw = Math.max(70, avail - (n - 1) * minPeek);
    ch = Math.round(cw * ratio);
    step = (avail - cw) / Math.max(n - 1, 1);
  }
  if (n > 1) step = Math.min(step, cw * 0.66);
  const total = n <= 1 ? cw : cw + step * (n - 1);
  const originX = (avail - total) / 2;
  const maxAng = n <= 1 ? 0 : Math.min(18, 4 + n * 1.0);
  const shown = reveal ? (lifted ?? hover) : null;
  const trayH = Math.round(ch * 0.8 + (phone ? 22 : 30));
  const zw0 = phone ? Math.min(236, w - 16) : 300;
  // header (≈44) + handle bar (34) + hand head (≈34) + fan; if the enlarged card does not fit above the fan, it overlaps the fan instead
  const above = vh - 44 - 34 - 34 - trayH - 10;
  const fitsAbove = above >= zw0 * ratio + 46;
  const zw = fitsAbove ? zw0 : Math.max(120, Math.min(zw0, (vh - 44 - 40 - 10 - 46) / ratio));
  const zBottom = fitsAbove ? trayH + 6 : 6;
  const shownIdx = shown ? p.hand.indexOf(shown) : -1;
  const zx = shownIdx < 0 ? 0 : Math.max(4, Math.min(w - zw - 4, originX + shownIdx * step + cw / 2 - zw / 2));

  return <div className="hand" style={{ ['--pc' as string]: p.color, ['--cw' as string]: cw + 'px', ['--ch' as string]: ch + 'px' }}>
    <div className="hand-head">
      <span className="htitle">{p.name}'s hand <small>({n}{n > 7 ? ' — limit 7: discard down at the End Phase' : ''}) · deck {g.deck.length} · discard {g.discard.length}</small></span>
      <span className="btns">
        <button onClick={() => setReveal(!reveal)}>{reveal ? 'Hide hand' : 'Show hand'}</button>
        {!onPick && onDraw && <button onClick={onDraw}>Draw 1 (fix)</button>}
      </span>
    </div>
    {selectMode && <div className="pick-note">{selectMode}</div>}
    <div ref={fan} className={`fan ${reveal ? 'open' : 'hidden'}`} style={{ height: trayH }} onPointerDown={() => setLifted(null)}>
      {n === 0 && <div className="fan-empty">No cards in hand</div>}
      {p.hand.map((c, i) => {
        const d = cardDef(c);
        const mid = (n - 1) / 2;
        const ang = n <= 1 ? 0 : ((i - mid) / Math.max(mid, 1)) * maxAng;
        const x = originX + i * step;
        const up = shown === c;
        const style: CSSProperties = {
          left: x, width: cw, height: ch, zIndex: up ? 80 : i + 1,
          transform: up
            ? `translateY(${phone ? -26 : -34}px) rotate(0deg)`
            : `rotate(${ang}deg) translateY(${Math.abs(i - mid) * (phone ? 2 : 3)}px)`,
        };
        return <div key={c} className={`fan-card ${up ? 'up' : ''} t-${d.type.toLowerCase()}`} style={style}
          onPointerDown={e => { e.stopPropagation(); if (!reveal) return; setLifted(l => l === c ? null : c); }}
          onPointerEnter={e => { if (e.pointerType === 'mouse' && reveal && !lifted) enter(c); }}
          onPointerLeave={e => { if (e.pointerType === 'mouse') leave(c); }}>
          <div className={`gflip ${reveal ? '' : 'back-up'}`}>
            <GearCard d={d} className="front" />
            <GearBack className="back" />
          </div>
        </div>;
      })}
      {shown && shownIdx >= 0 && (() => {
        const d = cardDef(shown);
        return <div className={`zoom t-${d.type.toLowerCase()}`} style={{ left: zx, width: zw, bottom: zBottom }}
          onPointerDown={e => e.stopPropagation()}
          onPointerEnter={() => enter(shown)} onPointerLeave={() => leave(shown)}>
          <GearCard d={d} />
          <div className="zoom-btns">{onPick
            ? <button onClick={() => onPick(shown)}>{selectMode?.startsWith('Bid') ? 'Bid this' : 'Keep this'}</button>
            : <>{(() => { const w = playWhy?.(shown) ?? null; return <><button disabled={!!w} title={w ?? 'Play this card — the sim applies its effect'} onClick={() => onPlay(shown)}>Play</button>{w && <small className="why">{w}</small>}</>; })()}{onDiscard && <button className="alt" onClick={() => onDiscard(shown)}>🛠 Discard</button>}</>}</div>
        </div>;
      })()}
    </div>
  </div>;
}

export function OneMinute() {
  return <div className="oneminute">
    <h3>The game in one minute</h3>
    <ol>
      <li><b>Crew:</b> a Big Bozza + 4 points (Scrapper 1, Brute 2). 4 turns.</li>
      <li><b>Order Phase:</b> 1 Order Token per model (Brutes 2), 1 Command Token if your BB stands, draw 1 card per model. From Turn 2, bid a card's tip for initiative.</li>
      <li><b>Action Phase:</b> take turns. Spend a token → one model <b>moves up to Speed + takes ONE Action</b> (Fist Fight, an Order card, or the BB's Active) + one buff card. Or Stand Your Ground, Leg It, Shove Through.</li>
      <li><b>Fist Fight</b> (within 1″): roll Atk d20s. ≤ Skill hits (1), = Skill crits (2), a 1 misses. Defender rolls one die per hit: ≤ Def blocks, = Def crit-blocks (stops 2). Cover +4 Def.</li>
      <li><b>Leaving a fight</b> lets every engaged enemy swing first (Retaliation).</li>
      <li><b>Bloodied</b> at half Blood: Desperate Acts get nastier, two per activation.</li>
      <li><b>End Phase:</b> unengaged model within 1″ of a Prize claims it (+3). Discard to 7.</li>
      <li><b>Score:</b> Prize 3 · BB 3 · Brute 2 · Scrapper 1. Wipe them out to win on the spot.</li>
    </ol>
  </div>;
}

export function Legend({ g }: { g: Game }) {
  return <div className="legend">
    <h3>Board key</h3>
    <ul>
      <li><svg viewBox="-1 -1 2 2"><circle r={0.8} fill="#c0392b" stroke="#1a1410" strokeWidth={0.15} /><path d="M -0.4 -0.1 L -0.25 -0.5 L 0 -0.2 L 0.25 -0.5 L 0.4 -0.1 Z" fill="#ffd36b" /></svg> Big Bozza (32 mm base)</li>
      <li><svg viewBox="-1 -1 2 2"><circle r={0.8} fill="#2f6db5" stroke="#1a1410" strokeWidth={0.15} /></svg> Brute B1 (32 mm) · Scrapper S1 (25 mm)</li>
      <li><svg viewBox="-1 -1 2 2">{[-0.5, 0, 0.5].map(x => <circle key={x} cx={x} cy={0} r={0.25} fill="#d4161b" />)}</svg> Blood pips · 🩸 = Bloodied</li>
      <li><svg viewBox="-1 -1 2 2"><polygon points="0,-0.7 0.6,-0.35 0.6,0.35 0,0.7 -0.6,0.35 -0.6,-0.35" fill="#efe4c8" stroke="#2a1405" strokeWidth={0.1} /></svg> Spent Order Token beside a model</li>
      <li><svg viewBox="-1 -1 2 2"><circle r={0.7} fill="#d8a82e" stroke="#5a3b06" strokeWidth={0.1} /></svg> Prize Token (+3) / Command coin</li>
      <li><svg viewBox="-1 -1 2 2"><circle r={0.8} fill="none" stroke="#ffd36b" strokeWidth={0.15} /></svg> Move range ring · dashed = 1″ engagement</li>
      <li><svg viewBox="-1 -1 2 2"><circle r={0.8} fill="#c8771b" stroke="#fff" strokeWidth={0.1} /></svg> Tall Clutter (&gt;1″): go around, blocks LoS</li>
      <li><svg viewBox="-1 -1 2 2"><circle r={0.8} fill="#efe4c8" stroke="#a3271b" strokeWidth={0.12} /></svg> Low Clutter: climb over</li>
      <li><svg viewBox="-1 -1 2 2"><rect x={-0.9} y={-0.5} width={1.8} height={1} fill="url(#hatch0)" stroke="#c0392b" strokeWidth={0.08} /></svg> Deployment zone (6″){g.playerCount > 2 ? ' — provisional' : ''}</li>
    </ul>
    <p className="dim">Hover (or press and hold) anything on the table to read what it is and its rule. Grid squares are 1″; bold lines every 6″.</p>
  </div>;
}
