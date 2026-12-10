import type { PointerEvent } from 'react';
import type { Game, Model } from '../game';
import { isBloodied, engagedWith } from '../game';

// Top-down base token in the comic brand: chunky black outline, player-colour rim, a little illustrated
// emblem by role, label, blood pips. Everything is drawn in inches around (0,0); the base radius is m.r,
// so the footprint stays to scale (25 mm scrapper, 32 mm brute/BB).
const INK = '#141414';

function Emblem({ kind }: { kind: Model['kind'] }) {
  // drawn in a -1..1 box (scaled by the inner-disc radius), upper part of the disc; label sits below
  if (kind === 'scrapper') return <g transform="translate(0 -0.18) rotate(32)" stroke={INK} strokeWidth={0.13} strokeLinejoin="round">
    {/* bottle */}
    <path d="M -0.2 -0.05 L -0.2 0.62 Q -0.2 0.76 -0.06 0.76 L 0.06 0.76 Q 0.2 0.76 0.2 0.62 L 0.2 -0.05 Q 0.2 -0.2 0.08 -0.3 L 0.08 -0.7 L -0.08 -0.7 L -0.08 -0.3 Q -0.2 -0.2 -0.2 -0.05 Z" fill="#d98a14" />
    <rect x={-0.2} y={0.14} width={0.4} height={0.3} fill="#fff4cf" strokeWidth={0.07} />
    <rect x={-0.1} y={-0.86} width={0.2} height={0.17} rx={0.04} fill="#c9c9c9" strokeWidth={0.08} />
    <path d="M -0.1 -0.02 L -0.1 0.05" stroke="#fff" strokeWidth={0.07} strokeLinecap="round" />
    <g transform="rotate(-32) translate(0.5 -0.45)" stroke="none" fill="#FFD700"><path d="M0 -0.22 L0.06 -0.06 L0.22 0 L0.06 0.06 L0 0.22 L-0.06 0.06 L-0.22 0 L-0.06 -0.06Z" /></g>
  </g>;
  if (kind === 'brute') return <g transform="translate(0 -0.16)" stroke={INK} strokeWidth={0.12} strokeLinejoin="round" strokeLinecap="round">
    {/* fist, front view */}
    <path d="M -0.52 -0.1 Q -0.52 0.55 -0.2 0.62 L 0.34 0.62 Q 0.58 0.5 0.55 -0.1 Z" fill="#ffc83a" />
    {[-0.39, -0.13, 0.13, 0.39].map((x, i) => <circle key={i} cx={x} cy={-0.16} r={0.17} fill="#ffd966" />)}
    <path d="M -0.52 0.12 Q -0.84 0.1 -0.7 0.4 Q -0.55 0.52 -0.42 0.34" fill="#ffc83a" />
    <path d="M -0.26 0.12 L 0.4 0.12 M -0.2 0.3 L 0.4 0.3" fill="none" strokeWidth={0.07} />
  </g>;
  return <g transform="translate(0 -0.12)" stroke={INK} strokeWidth={0.1} strokeLinejoin="round">
    {/* BB: starburst + crown */}
    <path d={Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 0.74 : 0.98; return `${i ? 'L' : 'M'} ${(Math.cos(a) * r).toFixed(3)} ${(Math.sin(a) * r).toFixed(3)}`; }).join(' ') + ' Z'} fill="#fff0a8" strokeWidth={0.05} opacity={0.9} />
    <path d="M -0.5 0.3 L -0.58 -0.34 L -0.28 -0.1 L 0 -0.52 L 0.28 -0.1 L 0.58 -0.34 L 0.5 0.3 Z" fill="#FFD700" />
    <rect x={-0.5} y={0.3} width={1} height={0.16} rx={0.04} fill="#e0a800" />
    <circle cx={0} cy={-0.5} r={0.08} fill="#ff4f8b" strokeWidth={0.06} />
    <circle cx={-0.58} cy={-0.36} r={0.07} fill="#00c8b4" strokeWidth={0.06} />
    <circle cx={0.58} cy={-0.36} r={0.07} fill="#9b50e0" strokeWidth={0.06} />
  </g>;
}

export function Token({ m, x, y, g, hit, spin, selected, dragging, target, active, onDown, onEnter, onLeave }: {
  m: Model; x: number; y: number; g: Game; hit?: number; selected: boolean; dragging: boolean; target: boolean; active: boolean; spin?: number;
  onDown: (e: PointerEvent) => void; onEnter: (e: PointerEvent) => void; onLeave: () => void;
}) {
  const col = g.players[m.owner].color, r = m.r, R = r - 0.2;
  const bl = isBloodied(m), ko = m.ko;
  const live = !ko && g.phase !== 'squads' && g.phase !== 'table' && g.phase !== 'initiative';
  const done = live && g.phase === 'action' && m.orderActs + m.cmdActs > 0 && !active;
  const engaged = live && !ko && engagedWith(g, { ...m, x, y }).length > 0;
  const label = m.kind === 'bb' ? m.name.split(/[\s-]+/).filter(w => w.toLowerCase() !== 'the').map(w => w[0]).join('').slice(0, 2).toUpperCase() : m.short;
  const spent = m.orderActs, cmd = m.cmdActs;
  const pipR = r + 0.14, step = Math.min(0.34, 2.5 / Math.max(m.maxBlood, 1));
  const lblSize = m.kind === 'scrapper' ? 0.24 : 0.32;
  const unplaced = !m.placed && g.phase === 'deploy';
  return <g transform={`translate(${x} ${y})${spin ? ` rotate(${spin})` : ''}`} onPointerDown={ko ? undefined : onDown} onPointerEnter={e => { if (!dragging && !ko) onEnter(e); }} onPointerLeave={onLeave}
    style={{ cursor: ko ? 'default' : 'grab' }} pointerEvents={ko ? 'none' : undefined} opacity={ko ? 0.62 : unplaced ? 0.55 : 1} className="mini">
    {hit ? <circle r={hit} fill="transparent" /> : null}
    <circle cx={0.1} cy={0.16} r={r + (dragging ? 0.12 : 0.03)} fill="rgba(0,0,0,.5)" filter="url(#softer)" />
    {active && <circle r={r + 0.3} fill="none" stroke="#FFD700" strokeWidth={0.1} className="pulse" />}
    {target && <circle r={r + 0.35} fill="none" stroke="#ff5a3c" strokeWidth={0.12} className="pulse" />}
    {selected && <circle r={r + 0.2} fill="none" stroke="#ffd36b" strokeWidth={0.09} />}
    <g style={ko ? { filter: 'grayscale(1)' } : undefined}>
      <circle r={r} fill={INK} />
      <circle r={r - 0.045} fill={col} />
      {m.kind === 'bb' && Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; return <circle key={i} cx={Math.cos(a) * (r - 0.1)} cy={Math.sin(a) * (r - 0.1)} r={0.035} fill="#FFD700" stroke={INK} strokeWidth={0.012} />; })}
      <circle r={r - 0.155} fill={INK} />
      <circle r={R} fill={bl ? '#ffd9cf' : '#FFF3C9'} />
      <g transform={`scale(${R})`} opacity={done ? 0.45 : 1}><Emblem kind={m.kind} /></g>
      {bl && !ko && <g stroke="#c4161c" strokeWidth={0.035} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={`M ${-R * 0.1} ${-R * 0.98} L ${R * 0.12} ${-R * 0.5} L ${-R * 0.1} ${-R * 0.2} L ${R * 0.14} ${R * 0.15}`} /><path d={`M ${R * 0.12} ${-R * 0.5} L ${R * 0.45} ${-R * 0.55}`} /></g>}
      {done && <circle r={R} fill="rgba(110,100,90,.4)" />}
      <text y={R * 0.72} textAnchor="middle" fontFamily="Bangers, cursive" fontSize={lblSize} fill="#fff7e0" stroke={INK} strokeWidth={0.06} paintOrder="stroke" strokeLinejoin="round" letterSpacing={0.01}>{label}</text>
    </g>
    {live && Array.from({ length: m.maxBlood }, (_, i) => { const a = -Math.PI / 2 + (i - (m.maxBlood - 1) / 2) * step; const full = i < m.blood;
      return <g key={i} transform={`translate(${Math.cos(a) * pipR} ${Math.sin(a) * pipR})`}><circle r={0.085} fill={full ? '#d4161b' : '#3b2a22'} stroke={INK} strokeWidth={0.03} />{full && <circle cx={-0.025} cy={-0.03} r={0.025} fill="#fff" opacity={0.8} />}</g>; })}
    {engaged && <><circle r={r + 0.05} fill="none" stroke="#ff8a3c" strokeWidth={0.05} strokeDasharray="0.12 0.09" />
      <g transform={`translate(${r * 0.72} ${-r * 0.72})`}><circle r={0.15} fill="#ff8a3c" stroke={INK} strokeWidth={0.04} /><path d="M -0.07 -0.07 L 0.07 0.07 M 0.07 -0.07 L -0.07 0.07" stroke="#fff" strokeWidth={0.045} strokeLinecap="round" /></g></>}
    {bl && !ko && <g transform={`translate(${r * 0.72} ${r * 0.72})`}><path d="M 0 -0.16 C 0.12 -0.02 0.13 0.04 0.13 0.06 A 0.13 0.13 0 0 1 -0.13 0.06 C -0.13 0.04 -0.12 -0.02 0 -0.16 Z" fill="#d4161b" stroke="#fff" strokeWidth={0.04} /></g>}
    {done && <g transform={`translate(${-r * 0.72} ${r * 0.72})`}><circle r={0.14} fill={INK} /><path d="M -0.06 0 L -0.02 0.05 L 0.07 -0.05" stroke="#FFD700" strokeWidth={0.05} fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>}
    {ko && <path d={`M ${-r * 0.7} ${-r * 0.7} L ${r * 0.7} ${r * 0.7} M ${r * 0.7} ${-r * 0.7} L ${-r * 0.7} ${r * 0.7}`} stroke="#d4161b" strokeWidth={0.16} strokeLinecap="round" />}
    {Array.from({ length: spent }, (_, i) => <g key={i} transform={`translate(${r + 0.28 + i * 0.32} ${-r * 0.3})`}><polygon points="0,-0.15 0.13,-0.075 0.13,0.075 0,0.15 -0.13,0.075 -0.13,-0.075" fill="#efe4c8" stroke="#2a1405" strokeWidth={0.025} /></g>)}
    {cmd > 0 && <circle cx={r + 0.28} cy={r * 0.45} r={0.14} fill="url(#coin)" stroke="#5a3b06" strokeWidth={0.025} />}
  </g>;
}
