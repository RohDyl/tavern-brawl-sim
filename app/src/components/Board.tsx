import { useRef, useState, useEffect } from 'react';
import type { Game, Model } from '../game';
import { isBloodied, engagedWith, edgeDist } from '../game';
import { BarObject, SvgDefs } from './BarObjects';
import type { Pt } from '../table';
import { SEAT_NAMES } from '../table';

export type HoverInfo = { kind: 'model' | 'clutter' | 'prize' | 'zone' | 'decor'; id: string; x: number; y: number } | null;
interface Props {
  g: Game; selected: string | null; onSelect: (id: string | null) => void;
  canDrag: (m: Model) => boolean; limitFor: (m: Model) => { center: Pt; radius: number; label: string; legs?: number } | null;
  clampZone: (m: Model) => { x: number; y: number; w: number; h: number } | null;
  onDrop: (id: string, p: Pt, dist: number) => void; onHover: (h: HoverInfo) => void; ruler: boolean; freeMove: boolean;
  targets: string[]; onTarget?: (id: string) => void;
}
const M = 2.9; // margin around table for tape measures (inches)

export default function Board(p: Props) {
  const { g } = p;
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; ox: number; oy: number; sx: number; sy: number } | null>(null);
  const [tape, setTape] = useState<{ a: Pt; b: Pt } | null>(null);
  const press = useRef<number | null>(null);
  const toLocal = (e: { clientX: number; clientY: number }): Pt => {
    const s = svg.current!; const pt = s.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const r = pt.matrixTransform(s.getScreenCTM()!.inverse()); return { x: r.x, y: r.y };
  };
  const constrain = (m: Model, x: number, y: number): Pt => {
    x = Math.max(m.r, Math.min(g.W - m.r, x)); y = Math.max(m.r, Math.min(g.H - m.r, y));
    const z = p.clampZone(m);
    if (z) { x = Math.max(z.x + m.r, Math.min(z.x + z.w - m.r, x)); y = Math.max(z.y + m.r, Math.min(z.y + z.h - m.r, y)); }
    const lim = p.limitFor(m);
    if (lim && !p.freeMove) { const dx = x - lim.center.x, dy = y - lim.center.y, d = Math.hypot(dx, dy); if (d > lim.radius) { x = lim.center.x + (dx / d) * lim.radius; y = lim.center.y + (dy / d) * lim.radius; } }
    // bases can't overlap: slide out to base contact
    for (let it = 0; it < 3; it++) for (const o of g.models) {
      if (o.ko || o.id === m.id || (g.phase === 'deploy' && !o.placed && o.owner !== m.owner)) continue;
      const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy) || 0.001, min = o.r + m.r + 0.01;
      if (d < min) { x = o.x + (dx / d) * min; y = o.y + (dy / d) * min; }
    }
    return { x, y };
  };
  const hold = (h: HoverInfo, e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    press.current = window.setTimeout(() => p.onHover(h), 450);
  };
  const cancelHold = () => { if (press.current) { clearTimeout(press.current); press.current = null; } };
  useEffect(() => () => cancelHold(), []);

  const onModelDown = (m: Model, e: React.PointerEvent) => {
    e.stopPropagation();
    if (p.targets.includes(m.id) && p.onTarget) { p.onTarget(m.id); return; }
    p.onSelect(m.id);
    hold({ kind: 'model', id: m.id, x: e.clientX, y: e.clientY }, e);
    if (!p.canDrag(m) || p.ruler) return;
    p.onHover(null); const l = toLocal(e); (e.target as Element).setPointerCapture?.(e.pointerId);
    setDrag({ id: m.id, x: m.x, y: m.y, ox: l.x - m.x, oy: l.y - m.y, sx: m.x, sy: m.y });
  };
  const onMove = (e: React.PointerEvent) => {
    if (drag) { cancelHold(); const l = toLocal(e); const m = g.models.find(x => x.id === drag.id)!; const c = constrain(m, l.x - drag.ox, l.y - drag.oy); setDrag({ ...drag, x: c.x, y: c.y }); }
    else if (tape) setTape({ ...tape, b: toLocal(e) });
  };
  const onUp = () => {
    cancelHold();
    if (drag) { const moved = Math.hypot(drag.x - drag.sx, drag.y - drag.sy); if (moved > 0.02) p.onDrop(drag.id, { x: drag.x, y: drag.y }, moved); setDrag(null); }
    if (tape) setTape(null);
  };
  const onBgDown = (e: React.PointerEvent) => { if (p.ruler) { const l = toLocal(e); setTape({ a: l, b: l }); } else p.onSelect(null); };

  const posOf = (m: Model) => (drag && drag.id === m.id ? { x: drag.x, y: drag.y } : { x: m.x, y: m.y });
  const sel = g.models.find(m => m.id === (drag?.id ?? p.selected) && !m.ko);
  const lim = sel ? p.limitFor(sel) : null;
  const live = ['squads', 'table', 'initiative'].includes(g.phase) ? [] : g.models.filter(m => !m.ko);

  return (
    <svg ref={svg} className="board" viewBox={`${-M} ${-M} ${g.W + 2 * M} ${g.H + 2 * M}`} preserveAspectRatio="xMidYMid meet"
      onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={() => { onUp(); p.onHover(null); }} style={{ touchAction: 'none', cursor: p.ruler ? 'crosshair' : 'default' }}>
      <SvgDefs />
      {/* table edge + top */}
      <rect x={-0.9} y={-0.9} width={g.W + 1.8} height={g.H + 1.8} rx={1.1} fill="#3a1f0d" />
      <rect x={-0.9} y={-0.9} width={g.W + 1.8} height={g.H + 1.8} rx={1.1} fill="none" stroke="#6b3d1b" strokeWidth={0.25} />
      <g onPointerDown={onBgDown}>
        <rect x={0} y={0} width={g.W} height={g.H} fill="#9a6230" />
        <rect x={0} y={0} width={g.W} height={g.H} fill="#000" filter="url(#wood)" opacity={0.9} />
        <rect x={0} y={0} width={g.W} height={g.H} fill="#000" filter="url(#grain2)" opacity={0.5} />
        {Array.from({ length: 6 }, (_, i) => <line key={i} x1={0} x2={g.W} y1={(i + 1) * (g.H / 6)} y2={(i + 1) * (g.H / 6)} stroke="#2a1405" strokeWidth={0.05} opacity={0.6} />)}
        <rect x={0} y={0} width={g.W} height={g.H} fill="url(#varnish)" />
        {/* decor: ring stains, scuffs, puddle, towel */}
        {g.decor.scuffs.map((s, i) => <line key={i} x1={s.x} y1={s.y} x2={s.x + Math.cos(s.a) * s.l} y2={s.y + Math.sin(s.a) * s.l} stroke="rgba(255,235,200,.16)" strokeWidth={0.04} strokeLinecap="round" />)}
        {g.decor.rings.map((r, i) => <g key={i} filter="url(#ring)" opacity={r.o}><circle cx={r.x} cy={r.y} r={r.r} fill="none" stroke="#3b1c06" strokeWidth={0.16} /><circle cx={r.x + 0.1} cy={r.y} r={r.r - 0.12} fill="none" stroke="#3b1c06" strokeWidth={0.05} opacity={0.6} /></g>)}
        <g transform={`translate(${g.decor.puddle.x} ${g.decor.puddle.y}) rotate(${g.decor.puddle.rot}) scale(${g.decor.puddle.s})`}
          onPointerEnter={e => p.onHover({ kind: 'decor', id: 'puddle', x: e.clientX, y: e.clientY })} onPointerLeave={() => p.onHover(null)}>
          <path d="M -2.6 -0.4 C -2.8 -1.6 -1.2 -2.1 0 -1.6 C 0.9 -2.3 2.6 -1.8 2.4 -0.6 C 3.4 -0.1 3.0 1.2 1.9 1.3 C 1.6 2.2 0.1 2.2 -0.5 1.5 C -1.6 2.1 -3.0 1.4 -2.4 0.5 C -3.2 0.3 -3.1 -0.3 -2.6 -0.4 Z" fill="url(#puddle)" stroke="rgba(255,220,150,.45)" strokeWidth={0.06} />
          <circle cx={3.4} cy={-1.1} r={0.28} fill="url(#puddle)" /><circle cx={-3.3} cy={1.3} r={0.18} fill="url(#puddle)" />
          <path d="M -1.8 -0.9 C -1.2 -1.4 -0.4 -1.3 0 -1.1" stroke="rgba(255,255,255,.55)" strokeWidth={0.12} fill="none" strokeLinecap="round" />
        </g>
        <g transform={`translate(${g.decor.towel.side === 'left' ? -1.4 : g.W - 4.6} ${g.decor.towel.y}) rotate(${g.decor.towel.rot} 3 4)`}
          onPointerEnter={e => p.onHover({ kind: 'decor', id: 'towel', x: e.clientX, y: e.clientY })} onPointerLeave={() => p.onHover(null)}>
          <rect x={0.25} y={0.35} width={6} height={9} rx={0.4} fill="rgba(0,0,0,.4)" filter="url(#soft)" />
          <rect width={6} height={9} rx={0.35} fill="url(#towel)" /><rect width={6} height={9} rx={0.35} fill="url(#terry)" />
          <path d="M 0 2.2 Q 3 2.6 6 2.0" stroke="rgba(0,0,0,.18)" strokeWidth={0.2} fill="none" />
          <text x={3} y={6.6} textAnchor="middle" fontFamily="Bangers, cursive" fontSize={0.7} fill="#a3271b" opacity={0.75}>BAR</text>
        </g>
        {/* grid */}
        {Array.from({ length: g.W - 1 }, (_, i) => i + 1).map(x => <line key={`gx${x}`} x1={x} x2={x} y1={0} y2={g.H} stroke="#fff1d0" strokeWidth={x % 6 ? 0.02 : 0.045} opacity={x % 6 ? 0.13 : 0.28} pointerEvents="none" />)}
        {Array.from({ length: g.H - 1 }, (_, i) => i + 1).map(y => <line key={`gy${y}`} y1={y} y2={y} x1={0} x2={g.W} stroke="#fff1d0" strokeWidth={y % 6 ? 0.02 : 0.045} opacity={y % 6 ? 0.13 : 0.28} pointerEvents="none" />)}
        {/* deployment zones */}
        {g.zones.slice(0, g.playerCount).map((z, i) => <g key={i} onPointerEnter={e => p.onHover({ kind: 'zone', id: String(i), x: e.clientX, y: e.clientY })} onPointerLeave={() => p.onHover(null)}>
          <rect x={z.x} y={z.y} width={z.w} height={z.h} fill={`url(#hatch${i})`} stroke={g.players[i].color} strokeWidth={0.08} strokeDasharray="0.4 0.25" />
          <text x={z.x + z.w / 2} y={z.y + z.h / 2} textAnchor="middle" dominantBaseline="middle" fontFamily="Bangers, cursive" fontSize={0.75} fill={g.players[i].color} opacity={0.55}
            transform={z.w < z.h ? `rotate(${i === 2 ? -90 : 90} ${z.x + z.w / 2} ${z.y + z.h / 2})` : undefined} pointerEvents="none">
            {g.players[i].name.toUpperCase()} · DEPLOY 6″{g.playerCount > 2 ? ' · PROVISIONAL' : ''}
          </text>
        </g>)}
        <line x1={0} x2={g.W} y1={g.H / 2} y2={g.H / 2} stroke="#f4ead2" strokeWidth={0.06} strokeDasharray="0.5 0.35" opacity={0.5} filter="url(#chalk)" pointerEvents="none" />
        <rect x={0} y={0} width={g.W} height={g.H} fill="url(#vignette)" pointerEvents="none" />
      </g>
      {/* clutter */}
      {g.clutter.map(c => <g key={c.id} transform={`translate(${c.x} ${c.y}) rotate(${c.rot}) scale(${c.scale})`} className="clutter"
        onPointerEnter={e => p.onHover({ kind: 'clutter', id: c.id, x: e.clientX, y: e.clientY })} onPointerLeave={() => { p.onHover(null); cancelHold(); }}
        onPointerDown={e => { hold({ kind: 'clutter', id: c.id, x: e.clientX, y: e.clientY }, e); if (p.ruler) onBgDown(e); }}><BarObject c={c} /></g>)}
      {/* prizes */}
      {g.prizes.filter(z => z.claimedBy === null).map(z => <g key={z.id} transform={`translate(${z.x} ${z.y})`}
        onPointerEnter={e => p.onHover({ kind: 'prize', id: z.id, x: e.clientX, y: e.clientY })} onPointerLeave={() => p.onHover(null)} onPointerDown={e => hold({ kind: 'prize', id: z.id, x: e.clientX, y: e.clientY }, e)}>
        <circle r={1 + z.r} fill="none" stroke="#ffd36b" strokeWidth={0.04} strokeDasharray="0.15 0.15" opacity={0.6} />
        <circle cx={0.12} cy={0.16} r={z.r} fill="rgba(0,0,0,.45)" filter="url(#softer)" />
        <circle r={z.r} fill="url(#coin)" stroke="#6d4f0f" strokeWidth={0.04} />
        <circle r={z.r * 0.78} fill="none" stroke="#7b5a12" strokeWidth={0.025} />
        <text y={0.13} textAnchor="middle" fontFamily="Bangers, cursive" fontSize={0.38} fill="#5a3b06">★</text>
      </g>)}
      {/* range ring + engagement halo for selected */}
      {sel && lim && <g pointerEvents="none">
        <circle cx={lim.center.x} cy={lim.center.y} r={lim.radius + sel.r} fill="rgba(255,214,107,.10)" stroke="#ffd36b" strokeWidth={0.07} />
        {lim.legs === 2 && <circle cx={lim.center.x} cy={lim.center.y} r={lim.radius * 2 + sel.r} fill="none" stroke="#ffd36b" strokeWidth={0.04} strokeDasharray="0.3 0.2" opacity={0.6} />}
        <text x={lim.center.x} y={lim.center.y + lim.radius + sel.r + 0.75} textAnchor="middle" fontFamily="Bangers, cursive" fontSize={0.55} fill="#ffd36b" stroke="#2a1405" strokeWidth={0.12} paintOrder="stroke">{lim.label}</text>
        <circle cx={lim.center.x} cy={lim.center.y} r={sel.r} fill="none" stroke="#f4ead2" strokeWidth={0.05} strokeDasharray="0.12 0.12" />
      </g>}
      {sel && (() => { const pos = posOf(sel); return <circle cx={pos.x} cy={pos.y} r={sel.r + 1} fill="none" stroke="#f4ead2" strokeWidth={0.04} strokeDasharray="0.2 0.15" opacity={0.7} pointerEvents="none" />; })()}
      {/* models */}
      {live.map(m => { const pos = posOf(m); return <Mini key={m.id} m={m} x={pos.x} y={pos.y} g={g} selected={p.selected === m.id} dragging={drag?.id === m.id} target={p.targets.includes(m.id)}
        onDown={e => onModelDown(m, e)} onEnter={e => p.onHover({ kind: 'model', id: m.id, x: e.clientX, y: e.clientY })} onLeave={() => { p.onHover(null); cancelHold(); }} />; })}
      {/* live drag measure */}
      {drag && (() => { const m = g.models.find(x => x.id === drag.id)!; const lim2 = p.limitFor(m); const from = lim2?.center ?? { x: drag.sx, y: drag.sy }; const d = Math.hypot(drag.x - from.x, drag.y - from.y);
        const eng = engagedWith(g, { ...m, x: drag.x, y: drag.y });
        return <g pointerEvents="none">
          <line x1={from.x} y1={from.y} x2={drag.x} y2={drag.y} stroke="#fff6dc" strokeWidth={0.07} strokeDasharray="0.25 0.15" />
          <g transform={`translate(${drag.x} ${drag.y - m.r - 0.75})`}>
            <rect x={-1.9} y={-0.5} width={3.8} height={0.85} rx={0.18} fill="#1d2a22" stroke="#f4ead2" strokeWidth={0.04} />
            <text textAnchor="middle" y={0.13} fontFamily="Bangers, cursive" fontSize={0.48} fill="#ffd36b">{d.toFixed(1)}″{lim2 ? ` / ${(lim2.radius).toFixed(0)}″` : ''}{eng.length ? ' · ENGAGED' : ''}</text>
          </g>
        </g>; })()}
      {/* tape measure */}
      {tape && (() => { const d = Math.hypot(tape.b.x - tape.a.x, tape.b.y - tape.a.y); return <g pointerEvents="none">
        <line x1={tape.a.x} y1={tape.a.y} x2={tape.b.x} y2={tape.b.y} stroke="#f2c230" strokeWidth={0.28} opacity={0.9} />
        <line x1={tape.a.x} y1={tape.a.y} x2={tape.b.x} y2={tape.b.y} stroke="#2a1405" strokeWidth={0.28} strokeDasharray="0.03 0.97" opacity={0.9} />
        <text x={tape.b.x + 0.4} y={tape.b.y - 0.4} fontFamily="Bangers, cursive" fontSize={0.7} fill="#ffd36b" stroke="#2a1405" strokeWidth={0.15} paintOrder="stroke">{d.toFixed(1)}″</text>
      </g>; })()}
      <Tapes W={g.W} H={g.H} />
      {g.playerCount > 0 && g.zones.slice(0, g.playerCount).map((_z, i) => { const pos = [{ x: g.W / 2, y: g.H + 2.35 }, { x: g.W / 2, y: -1.45 }, { x: -2.2, y: g.H / 2 }, { x: g.W + 1.7, y: g.H / 2 }][i];
        return <text key={i} x={pos.x} y={pos.y} textAnchor="middle" fontFamily="Bangers, cursive" fontSize={0.6} fill={g.players[i].color} transform={i >= 2 ? `rotate(${i === 2 ? -90 : 90} ${pos.x} ${pos.y})` : undefined}>{SEAT_NAMES[i]} edge · {g.players[i].name}</text>; })}
    </svg>
  );
}

function Tapes({ W, H }: { W: number; H: number }) {
  return <g pointerEvents="none" fontFamily="Bangers, cursive">
    <rect x={0} y={H + 0.95} width={W} height={0.55} fill="#e9b923" stroke="#7a5a0a" strokeWidth={0.03} />
    {Array.from({ length: W + 1 }, (_, i) => <g key={i}><line x1={i} x2={i} y1={H + 0.95} y2={H + 0.95 + (i % 6 ? 0.18 : 0.32)} stroke="#2a1405" strokeWidth={0.03} />{i % 6 === 0 && <text x={i + 0.06} y={H + 1.42} fontSize={0.22} fill="#2a1405">{i}″</text>}</g>)}
    <rect x={-1.5} y={0} width={0.55} height={H} fill="#e9b923" stroke="#7a5a0a" strokeWidth={0.03} />
    {Array.from({ length: H + 1 }, (_, i) => <g key={i}><line y1={i} y2={i} x1={-0.95} x2={-0.95 - (i % 6 ? 0.18 : 0.32)} stroke="#2a1405" strokeWidth={0.03} />{i % 6 === 0 && <text x={-1.45} y={i - 0.05} fontSize={0.22} fill="#2a1405">{i}″</text>}</g>)}
  </g>;
}

function Mini({ m, x, y, g, selected, dragging, target, onDown, onEnter, onLeave }: { m: Model; x: number; y: number; g: Game; selected: boolean; dragging: boolean; target: boolean; onDown: (e: React.PointerEvent) => void; onEnter: (e: React.PointerEvent) => void; onLeave: () => void }) {
  const col = g.players[m.owner].color; const bl = isBloodied(m);
  const spent = m.orderActs, cmd = m.cmdActs;
  const label = m.kind === 'bb' ? m.name.split(' ').map(w => w[0]).join('').slice(0, 2) : m.short;
  const pips = Array.from({ length: m.maxBlood }, (_, i) => i);
  const engaged = engagedWith(g, { ...m, x, y }).length > 0;
  return <g transform={`translate(${x} ${y})`} onPointerDown={onDown} onPointerEnter={e => { if (!dragging) onEnter(e); }} onPointerLeave={onLeave} style={{ cursor: 'grab' }} opacity={m.placed || g.phase !== 'deploy' ? 1 : 0.55} className="mini">
    <circle cx={0.12} cy={0.18} r={m.r + (dragging ? 0.12 : 0.02)} fill="rgba(0,0,0,.5)" filter="url(#softer)" />
    {target && <circle r={m.r + 0.35} fill="none" stroke="#ff5a3c" strokeWidth={0.12} className="pulse" />}
    {selected && <circle r={m.r + 0.18} fill="none" stroke="#ffd36b" strokeWidth={0.09} />}
    <circle r={m.r} fill="#1a1410" />
    <circle r={m.r - 0.05} fill={col} stroke="rgba(0,0,0,.6)" strokeWidth={0.04} />
    <circle r={m.r - 0.16} fill="rgba(0,0,0,.25)" />
    {m.kind === 'bb' && <path d="M -0.34 -0.22 L -0.22 -0.48 L -0.1 -0.3 L 0 -0.52 L 0.1 -0.3 L 0.22 -0.48 L 0.34 -0.22 Z" fill="#ffd36b" stroke="#5a3b06" strokeWidth={0.02} />}
    <text y={m.kind === 'bb' ? 0.2 : 0.12} textAnchor="middle" fontFamily="Bangers, cursive" fontSize={m.kind === 'scrapper' ? 0.36 : 0.42} fill="#fff6e0" stroke="#1a1410" strokeWidth={0.05} paintOrder="stroke">{label}</text>
    {pips.map(i => { const a = -Math.PI / 2 + (i - (m.maxBlood - 1) / 2) * 0.36; const rr = m.r + 0.13; return <circle key={i} cx={Math.cos(a) * rr} cy={Math.sin(a) * rr} r={0.075} fill={i < m.blood ? '#d4161b' : 'rgba(0,0,0,.45)'} stroke="#2a0303" strokeWidth={0.015} />; })}
    {bl && <text x={m.r * 0.75} y={m.r * 0.95} fontSize={0.36} textAnchor="middle">🩸</text>}
    {engaged && <circle r={m.r + 0.05} fill="none" stroke="#ff8a3c" strokeWidth={0.04} strokeDasharray="0.08 0.08" />}
    {Array.from({ length: spent }, (_, i) => <g key={i} transform={`translate(${m.r + 0.28 + i * 0.32} ${-m.r * 0.3})`}><polygon points="0,-0.15 0.13,-0.075 0.13,0.075 0,0.15 -0.13,0.075 -0.13,-0.075" fill="#efe4c8" stroke="#2a1405" strokeWidth={0.025} /></g>)}
    {cmd > 0 && <circle cx={m.r + 0.28} cy={m.r * 0.45} r={0.14} fill="url(#coin)" stroke="#5a3b06" strokeWidth={0.025} />}
  </g>;
}
export { edgeDist };
