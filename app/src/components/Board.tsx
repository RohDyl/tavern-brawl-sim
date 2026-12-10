import { useRef, useState, useEffect } from 'react';
import type { PointerEvent as RPointerEvent } from 'react';
import type { Game, Model } from '../game';
import { engagedWith, edgeDist } from '../game';
import { Token } from './Token';
import { BarObject, SvgDefs } from './BarObjects';
import type { Pt } from '../table';
import { SEAT_NAMES } from '../table';
import { sweep, obstacles, type PathOpts } from '../rules/engine';
import type { Overlay } from '../rules/ctx';

export type HoverInfo = { kind: 'model' | 'clutter' | 'prize' | 'zone' | 'decor'; id: string; x: number; y: number } | null;
interface Props {
  g: Game; selected: string | null; onSelect: (id: string | null) => void;
  canDrag: (m: Model) => boolean; limitFor: (m: Model) => { center: Pt; radius: number; label: string; used: number; total: number } | null;
  clampZone: (m: Model) => { x: number; y: number; w: number; h: number } | null;
  onDrop: (id: string, p: Pt, dist: number) => void; onHover: (h: HoverInfo) => void; ruler: boolean; freeMove: boolean;
  targets: string[]; onTarget?: (id: string) => void;
  /** path check for this drag (null = no path check, e.g. deployment or a placement) */
  pathFor?: (m: Model) => PathOpts | null; overlay?: Overlay | null;
  /** mobile: minimum tap target (px) for model tokens; tap an empty spot to move the selected model (clamped like a drag); auto-frame some points */
  minHit?: number; tapMove?: boolean; tight?: boolean;
  /** mobile: rotate the table 90° (clockwise) so its long side runs top→bottom (portrait phones) */
  rotate?: boolean;
  /** mobile: hide the floating zoom bar (zoom is offered in the menu instead) */
  noZoomBar?: boolean;
  /** mobile: lets the menu drive zoom / fit (the floating zoom bar is hidden) */
  zoomApi?: React.MutableRefObject<((k: 'in' | 'out' | 'fit') => void) | null>;
  /** mobile: no scenery tooltips from touch (tap / long-press); mouse hover still works */
  noTouchTips?: boolean; focus?: { key: string; pts: Pt[]; pad?: number } | null;
}
const M = 2.9; // margin around table for tape measures (inches)

export default function Board(p: Props) {
  const { g } = p;
  const svg = useRef<SVGSVGElement>(null);
  const world = useRef<SVGGElement>(null);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; ox: number; oy: number; sx: number; sy: number } | null>(null);
  const [tape, setTape] = useState<{ a: Pt; b: Pt } | null>(null);
  const press = useRef<number | null>(null);

  // ---- zoom / pan -------------------------------------------------------------------------
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ cw: 800, ch: 600 });
  const [view, setView] = useState<{ cx: number; cy: number; w: number } | null>(null); // null = fit the whole table
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ cw: Math.max(el.clientWidth, 50), ch: Math.max(el.clientHeight, 50) }));
    ro.observe(el); setSize({ cw: Math.max(el.clientWidth, 50), ch: Math.max(el.clientHeight, 50) });
    return () => ro.disconnect();
  }, []);
  const Mg = p.tight ? 1.2 : M; // tight: crop the ruler margin (mobile)
  const rot = !!p.rotate;
  // extents of the table in screen-aligned view units (swapped when rotated)
  const eW = rot ? g.H : g.W, eH = rot ? g.W : g.H;
  const fitW = Math.max(eW + 2 * Mg, (eH + 2 * Mg) * size.cw / size.ch);
  const MINW = 6;
  const clampView = (v: { cx: number; cy: number; w: number }) => {
    const w = Math.min(fitW, Math.max(MINW, v.w)); const vh = w * size.ch / size.cw;
    const cx = w >= eW + 2 * Mg ? g.W / 2 : Math.max(g.W / 2 - eW / 2, Math.min(g.W / 2 + eW / 2, v.cx));
    const cy = vh >= eH + 2 * Mg ? g.H / 2 : Math.max(g.H / 2 - eH / 2, Math.min(g.H / 2 + eH / 2, v.cy));
    return { cx, cy, w };
  };
  const cur = view ? clampView(view) : { cx: g.W / 2, cy: g.H / 2, w: fitW };
  const curRef = useRef(cur); curRef.current = cur;
  // world (table inches) → screen-aligned view units
  const toView = (q: Pt): Pt => rot ? { x: g.W / 2 - (q.y - g.H / 2), y: g.H / 2 + (q.x - g.W / 2) } : q;
  const up = rot ? -90 : 0; // counter-rotation that keeps text / tokens upright
  const focusKey = p.focus ? `${p.focus.key}|${Math.round(size.cw)}x${Math.round(size.ch)}` : '';
  useEffect(() => {
    const f = p.focus; if (!f || !f.pts.length) return;
    const pad = f.pad ?? 3; const vp = f.pts.map(toView); const xs = vp.map(q => q.x), ys = vp.map(q => q.y);
    const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
    const w = Math.max(14, x1 - x0, (y1 - y0) * size.cw / size.ch);
    const nv = clampView({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w }); curRef.current = nv; setView(nv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey]);
  const sizeRef = useRef(size); sizeRef.current = size;
  const vbH = cur.w * size.ch / size.cw;
  const pxPerIn = size.cw / cur.w;
  const zoomAt = (f: number, px: number, py: number) => {
    const c = curRef.current, sz = sizeRef.current, r = wrap.current!.getBoundingClientRect();
    const fx = (px - r.left) / sz.cw - 0.5, fy = (py - r.top) / sz.ch - 0.5, vh = c.w * sz.ch / sz.cw;
    const lx = c.cx + fx * c.w, ly = c.cy + fy * vh;
    const w2 = Math.min(fitW, Math.max(MINW, c.w / f)), vh2 = w2 * sz.ch / sz.cw;
    const nv = { cx: lx - fx * w2, cy: ly - fy * vh2, w: w2 };
    curRef.current = clampView(nv); setView(nv);
  };
  const panPx = (dx: number, dy: number) => {
    const c = curRef.current, k = c.w / sizeRef.current.cw;
    const nv = { ...c, cx: c.cx - dx * k, cy: c.cy - dy * k }; curRef.current = clampView(nv); setView(nv);
  };
  if (p.zoomApi) p.zoomApi.current = k => { if (k === 'fit') setView(null); else zoomBtn(k === 'in' ? 1.5 : 1 / 1.5); };
  const zoomBtn = (f: number) => { const r = wrap.current!.getBoundingClientRect(); zoomAt(f, r.left + r.width / 2, r.top + r.height / 2); };
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const h = (e: WheelEvent) => { e.preventDefault(); const k = e.deltaMode === 1 ? 16 : 1; zoomAt(Math.exp(-e.deltaY * k * (e.ctrlKey ? 0.012 : 0.0016)), e.clientX, e.clientY); };
    el.addEventListener('wheel', h, { passive: false });
    return () => el.removeEventListener('wheel', h);
  });
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pan = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean; bg: boolean } | null>(null);
  const pinch = useRef<{ d: number; mx: number; my: number } | null>(null);
  const bgHit = useRef(false);
  const two = () => { const [a, b] = [...pts.current.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };
  const onDownCapture = (e: RPointerEvent) => {
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); bgHit.current = false;
    if (e.pointerType === 'touch' && pts.current.size === 2) { pinch.current = two(); setDrag(null); setTape(null); pan.current = null; cancelHold(); p.onHover(null); }
  };
  const onDownBubble = (e: RPointerEvent) => {
    if (pinch.current || p.ruler || (e.pointerType === 'mouse' && e.button > 1)) return;
    pan.current = { x: e.clientX, y: e.clientY, cx: curRef.current.cx, cy: curRef.current.cy, moved: false, bg: bgHit.current };
    svg.current?.setPointerCapture(e.pointerId);
  };
  const toLocal = (e: { clientX: number; clientY: number }): Pt => {
    const s = svg.current!; const w = (world.current ?? s) as SVGGraphicsElement; const pt = s.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const r = pt.matrixTransform(w.getScreenCTM()!.inverse()); return { x: r.x, y: r.y }; // world group: includes the portrait rotation
  };
  const constrain = (m: Model, x: number, y: number): Pt => {
    x = Math.max(m.r, Math.min(g.W - m.r, x)); y = Math.max(m.r, Math.min(g.H - m.r, y));
    const z = p.clampZone(m);
    if (z) { x = Math.max(z.x + m.r, Math.min(z.x + z.w - m.r, x)); y = Math.max(z.y + m.r, Math.min(z.y + z.h - m.r, y)); }
    const lim = p.limitFor(m);
    if (lim && !p.freeMove) { const dx = x - lim.center.x, dy = y - lim.center.y, d = Math.hypot(dx, dy); if (d > lim.radius) { x = lim.center.x + (dx / d) * lim.radius; y = lim.center.y + (dy / d) * lim.radius; } }
    // the straight path can't pass through other bases or tall Clutter (stops at contact)
    const po = p.freeMove ? null : p.pathFor?.(m) ?? null;
    if (po) { const q = sweep(g, m, { x: m.x, y: m.y }, { x, y }, obstacles(g, m, po)); x = q.x; y = q.y; }
    // bases can't overlap: slide out to base contact
    for (let it = 0; it < 3; it++) for (const o of g.models) {
      if (o.ko || o.id === m.id || (g.phase === 'deploy' && !o.placed && o.owner !== m.owner)) continue;
      const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy) || 0.001, min = o.r + m.r + 0.01;
      if (d < min) { x = o.x + (dx / d) * min; y = o.y + (dy / d) * min; }
    }
    return { x, y };
  };
  // mobile: no scenery tooltips at all (touch taps leave a stuck mouse-style hover)
  const hover = (h: HoverInfo) => { if (p.noTouchTips) return; p.onHover(h); };
  const hold = (h: HoverInfo, e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' || p.noTouchTips) return;
    press.current = window.setTimeout(() => p.onHover(h), 450);
  };
  const cancelHold = () => { if (press.current) { clearTimeout(press.current); press.current = null; } };
  useEffect(() => () => cancelHold(), []);

  const onModelDown = (m: Model, e: React.PointerEvent) => {
    e.stopPropagation(); if (pinch.current) return;
    if (p.targets.includes(m.id) && p.onTarget) { p.onTarget(m.id); return; }
    p.onSelect(m.id);
    hold({ kind: 'model', id: m.id, x: e.clientX, y: e.clientY }, e);
    if (!p.canDrag(m) || p.ruler) return;
    p.onHover(null); const l = toLocal(e); (e.target as Element).setPointerCapture?.(e.pointerId);
    setDrag({ id: m.id, x: m.x, y: m.y, ox: l.x - m.x, oy: l.y - m.y, sx: m.x, sy: m.y });
  };
  const onMove = (e: React.PointerEvent) => {
    if (pts.current.has(e.pointerId)) pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pts.current.size >= 2) { const n = two(), o = pinch.current; zoomAt(n.d / o.d, n.mx, n.my); panPx(n.mx - o.mx, n.my - o.my); pinch.current = n; return; }
    if (drag) { cancelHold(); const l = toLocal(e); const m = g.models.find(x => x.id === drag.id)!; const c = constrain(m, l.x - drag.ox, l.y - drag.oy); setDrag({ ...drag, x: c.x, y: c.y }); }
    else if (tape) setTape({ ...tape, b: toLocal(e) });
    else if (pan.current) {
      const q = pan.current, dx = e.clientX - q.x, dy = e.clientY - q.y;
      if (!q.moved && Math.hypot(dx, dy) > 5) { q.moved = true; cancelHold(); p.onHover(null); }
      if (q.moved) { const k = curRef.current.w / sizeRef.current.cw; const nv = { ...curRef.current, cx: q.cx - dx * k, cy: q.cy - dy * k }; curRef.current = clampView(nv); setView(nv); }
    }
  };
  const onUp = (e?: React.PointerEvent) => {
    cancelHold(); const pn0 = pan.current;
    if (e) { pts.current.delete(e.pointerId); if (pts.current.size < 2) pinch.current = null; if (pts.current.size === 0) pan.current = null; }
    if (pan.current) { if (!pan.current.moved && pan.current.bg) p.onSelect(null); pan.current = null; }
    else if (p.tapMove && pn0 && !pn0.moved && pn0.bg && e && !p.ruler) {
      // mobile: tap an empty spot of the table = move the selected model there (clamped like a drag), otherwise deselect
      const sm = g.models.find(x => x.id === p.selected);
      if (sm && !sm.ko && p.canDrag(sm)) { const l = toLocal(e); const c = constrain(sm, l.x, l.y); const d = Math.hypot(c.x - sm.x, c.y - sm.y); if (d > 0.02) p.onDrop(sm.id, c, d); }
      else p.onSelect(null);
    }
    if (drag) { const moved = Math.hypot(drag.x - drag.sx, drag.y - drag.sy); if (moved > 0.02) p.onDrop(drag.id, { x: drag.x, y: drag.y }, moved); setDrag(null); }
    if (tape) setTape(null);
  };
  const onBgDown = (e: React.PointerEvent) => { if (p.ruler) { const l = toLocal(e); setTape({ a: l, b: l }); } else bgHit.current = true; };

  const posOf = (m: Model) => (drag && drag.id === m.id ? { x: drag.x, y: drag.y } : { x: m.x, y: m.y });
  const sel = g.models.find(m => m.id === (drag?.id ?? p.selected) && !m.ko);
  const lim = sel ? p.limitFor(sel) : null;
  const live = ['squads', 'table', 'initiative'].includes(g.phase) ? [] : g.models.filter(m => !m.ko);

  const lblS = Math.max(1, 12 / (0.48 * pxPerIn)); // keep measurement labels readable at any zoom
  const activeId = g.phase === 'action' && g.activation ? g.activation.modelId : null;
  return (
    <div ref={wrap} className="board-wrap">
    <svg ref={svg} className="board" viewBox={`${cur.cx - cur.w / 2} ${cur.cy - vbH / 2} ${cur.w} ${vbH}`} preserveAspectRatio="xMidYMid meet"
      onPointerDownCapture={onDownCapture} onPointerDown={onDownBubble}
      onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={e => { if (!pan.current) onUp(e); p.onHover(null); }} style={{ touchAction: 'none', cursor: p.ruler ? 'crosshair' : pan.current?.moved ? 'grabbing' : 'default' }}>
      <SvgDefs />
      <g ref={world} data-world={rot ? '1' : undefined} transform={rot ? `rotate(90 ${g.W / 2} ${g.H / 2})` : undefined}>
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
          onPointerEnter={e => hover({ kind: 'decor', id: 'puddle', x: e.clientX, y: e.clientY })} onPointerLeave={() => p.onHover(null)}>
          <path d="M -2.6 -0.4 C -2.8 -1.6 -1.2 -2.1 0 -1.6 C 0.9 -2.3 2.6 -1.8 2.4 -0.6 C 3.4 -0.1 3.0 1.2 1.9 1.3 C 1.6 2.2 0.1 2.2 -0.5 1.5 C -1.6 2.1 -3.0 1.4 -2.4 0.5 C -3.2 0.3 -3.1 -0.3 -2.6 -0.4 Z" fill="url(#puddle)" stroke="rgba(255,220,150,.45)" strokeWidth={0.06} />
          <circle cx={3.4} cy={-1.1} r={0.28} fill="url(#puddle)" /><circle cx={-3.3} cy={1.3} r={0.18} fill="url(#puddle)" />
          <path d="M -1.8 -0.9 C -1.2 -1.4 -0.4 -1.3 0 -1.1" stroke="rgba(255,255,255,.55)" strokeWidth={0.12} fill="none" strokeLinecap="round" />
        </g>
        <g transform={`translate(${g.decor.towel.side === 'left' ? -1.4 : g.W - 4.6} ${g.decor.towel.y}) rotate(${g.decor.towel.rot} 3 4)`}
          onPointerEnter={e => hover({ kind: 'decor', id: 'towel', x: e.clientX, y: e.clientY })} onPointerLeave={() => p.onHover(null)}>
          <rect x={0.25} y={0.35} width={6} height={9} rx={0.4} fill="rgba(0,0,0,.4)" filter="url(#soft)" />
          <rect width={6} height={9} rx={0.35} fill="url(#towel)" /><rect width={6} height={9} rx={0.35} fill="url(#terry)" />
          <path d="M 0 2.2 Q 3 2.6 6 2.0" stroke="rgba(0,0,0,.18)" strokeWidth={0.2} fill="none" />
          <text transform={rot ? `rotate(${-90 - g.decor.towel.rot} 3 6.6)` : undefined} x={3} y={6.6} textAnchor="middle" fontFamily="Bangers, cursive" fontSize={0.7} fill="#a3271b" opacity={0.75}>BAR</text>
        </g>
        {/* grid */}
        {Array.from({ length: g.W - 1 }, (_, i) => i + 1).map(x => <line key={`gx${x}`} x1={x} x2={x} y1={0} y2={g.H} stroke="#fff1d0" strokeWidth={x % 6 ? 0.02 : 0.045} opacity={x % 6 ? 0.13 : 0.28} pointerEvents="none" />)}
        {Array.from({ length: g.H - 1 }, (_, i) => i + 1).map(y => <line key={`gy${y}`} y1={y} y2={y} x1={0} x2={g.W} stroke="#fff1d0" strokeWidth={y % 6 ? 0.02 : 0.045} opacity={y % 6 ? 0.13 : 0.28} pointerEvents="none" />)}
        {/* deployment zones */}
        {g.zones.slice(0, g.playerCount).map((z, i) => <g key={i} onPointerEnter={e => hover({ kind: 'zone', id: String(i), x: e.clientX, y: e.clientY })} onPointerLeave={() => p.onHover(null)}>
          <rect x={z.x} y={z.y} width={z.w} height={z.h} fill={`url(#hatch${i})`} stroke={g.players[i].color} strokeWidth={0.08} strokeDasharray="0.4 0.25" />
          <text x={z.x + z.w / 2} y={z.y + z.h / 2} textAnchor="middle" dominantBaseline="middle" fontFamily="Bangers, cursive" fontSize={0.75} fill={g.players[i].color} opacity={0.55}
            transform={(z.w < z.h ? (i === 2 ? -90 : 90) : 0) + up ? `rotate(${(z.w < z.h ? (i === 2 ? -90 : 90) : 0) + up} ${z.x + z.w / 2} ${z.y + z.h / 2})` : undefined} pointerEvents="none">
            {g.players[i].name.toUpperCase()} · DEPLOY 6″{g.playerCount > 2 ? ' · PROVISIONAL' : ''}
          </text>
        </g>)}
        <line x1={0} x2={g.W} y1={g.H / 2} y2={g.H / 2} stroke="#f4ead2" strokeWidth={0.06} strokeDasharray="0.5 0.35" opacity={0.5} filter="url(#chalk)" pointerEvents="none" />
        <rect x={0} y={0} width={g.W} height={g.H} fill="url(#vignette)" pointerEvents="none" />
      </g>
      {/* clutter */}
      {g.clutter.map(c => <g key={c.id} transform={`translate(${c.x} ${c.y}) rotate(${c.rot}) scale(${c.scale})`} className="clutter"
        onPointerEnter={e => hover({ kind: 'clutter', id: c.id, x: e.clientX, y: e.clientY })} onPointerLeave={() => { p.onHover(null); cancelHold(); }}
        onPointerDown={e => { hold({ kind: 'clutter', id: c.id, x: e.clientX, y: e.clientY }, e); if (p.ruler) onBgDown(e); }}><BarObject c={c} textSpin={rot ? -90 - c.rot : 0} /></g>)}
      {/* prizes */}
      {g.prizes.filter(z => z.claimedBy === null).map(z => <g key={z.id} transform={`translate(${z.x} ${z.y}) rotate(${up})`}
        onPointerEnter={e => hover({ kind: 'prize', id: z.id, x: e.clientX, y: e.clientY })} onPointerLeave={() => p.onHover(null)} onPointerDown={e => hold({ kind: 'prize', id: z.id, x: e.clientX, y: e.clientY }, e)}>
        <circle r={1 + z.r} fill="none" stroke="#ffd36b" strokeWidth={0.04} strokeDasharray="0.15 0.15" opacity={0.6} />
        <circle cx={0.12} cy={0.16} r={z.r} fill="rgba(0,0,0,.45)" filter="url(#softer)" />
        <circle r={z.r} fill="url(#coin)" stroke="#6d4f0f" strokeWidth={0.04} />
        <circle r={z.r * 0.78} fill="none" stroke="#7b5a12" strokeWidth={0.025} />
        <text y={0.13} textAnchor="middle" fontFamily="Bangers, cursive" fontSize={0.38} fill="#5a3b06">★</text>
      </g>)}
      {p.overlay && <g pointerEvents="none" className="overlay">
        {p.overlay.ring && <circle cx={p.overlay.ring.x} cy={p.overlay.ring.y} r={p.overlay.ring.r} fill="rgba(0,200,180,.08)" stroke="#00C8B4" strokeWidth={0.08} strokeDasharray="0.3 0.15" />}
        {p.overlay.lines?.map((l, i) => <line key={i} x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} stroke={l.ok ? '#8BC34A' : '#FF4F8B'} strokeWidth={0.07} strokeDasharray={l.ok ? undefined : '0.2 0.12'} opacity={0.9} />)}
      </g>}
      {/* range ring + engagement halo for selected */}
      {sel && lim && <g pointerEvents="none">
        <circle cx={lim.center.x} cy={lim.center.y} r={lim.radius + sel.r} fill="rgba(255,214,107,.10)" stroke="#ffd36b" strokeWidth={0.07} />
        
        <text transform={up ? `rotate(${up} ${lim.center.x} ${lim.center.y + lim.radius + sel.r + 0.75 * lblS})` : undefined} x={lim.center.x} y={lim.center.y + lim.radius + sel.r + 0.75 * lblS} textAnchor="middle" fontFamily="Bangers, cursive" fontSize={0.55 * lblS} fill="#ffd36b" stroke="#2a1405" strokeWidth={0.12} paintOrder="stroke">{lim.label}</text>
        <circle cx={lim.center.x} cy={lim.center.y} r={sel.r} fill="none" stroke="#f4ead2" strokeWidth={0.05} strokeDasharray="0.12 0.12" />
      </g>}
      {sel && (() => { const pos = posOf(sel); return <circle cx={pos.x} cy={pos.y} r={sel.r + 1} fill="none" stroke="#f4ead2" strokeWidth={0.04} strokeDasharray="0.2 0.15" opacity={0.7} pointerEvents="none" />; })()}
      {/* models */}
      {g.models.filter(m => m.ko && g.phase !== 'squads' && g.phase !== 'table' && g.phase !== 'initiative').map(m => <Token key={m.id} m={m} x={m.x} y={m.y} g={g} spin={up} selected={false} dragging={false} target={false} active={false} onDown={() => {}} onEnter={() => {}} onLeave={() => {}} />)}
      {live.map(m => { const pos = posOf(m); return <Token key={m.id} m={m} x={pos.x} y={pos.y} g={g} spin={up} hit={p.minHit ? Math.max(m.r, p.minHit / 2 / pxPerIn) : undefined} selected={p.selected === m.id} dragging={drag?.id === m.id} target={p.targets.includes(m.id)} active={activeId === m.id}
        onDown={e => onModelDown(m, e)} onEnter={e => hover({ kind: 'model', id: m.id, x: e.clientX, y: e.clientY })} onLeave={() => { p.onHover(null); cancelHold(); }} />; })}
      {/* live drag measure */}
      {drag && (() => { const m = g.models.find(x => x.id === drag.id)!; const lim2 = p.limitFor(m); const from = lim2?.center ?? { x: drag.sx, y: drag.sy }; const d = Math.hypot(drag.x - from.x, drag.y - from.y);
        const eng = engagedWith(g, { ...m, x: drag.x, y: drag.y });
        return <g pointerEvents="none">
          <line x1={from.x} y1={from.y} x2={drag.x} y2={drag.y} stroke="#fff6dc" strokeWidth={0.07} strokeDasharray="0.25 0.15" />
          <g transform={`translate(${drag.x} ${drag.y - m.r - 0.75 * lblS}) rotate(${up}) scale(${lblS})`}>
            <rect x={-3.1} y={-0.5} width={6.2} height={0.85} rx={0.18} fill="#1d2a22" stroke="#f4ead2" strokeWidth={0.04} />
            <text textAnchor="middle" y={0.13} fontFamily="Bangers, cursive" fontSize={0.48} fill="#ffd36b">{lim2 && !p.freeMove ? `${(lim2.used + d).toFixed(1)}″ of ${lim2.total}″ used` : `${d.toFixed(1)}″`}{eng.length ? ' · ENGAGED' : ''}</text>
          </g>
        </g>; })()}
      {/* tape measure */}
      {tape && (() => { const d = Math.hypot(tape.b.x - tape.a.x, tape.b.y - tape.a.y); return <g pointerEvents="none">
        <line x1={tape.a.x} y1={tape.a.y} x2={tape.b.x} y2={tape.b.y} stroke="#f2c230" strokeWidth={0.28} opacity={0.9} />
        <line x1={tape.a.x} y1={tape.a.y} x2={tape.b.x} y2={tape.b.y} stroke="#2a1405" strokeWidth={0.28} strokeDasharray="0.03 0.97" opacity={0.9} />
        <text x={tape.b.x + 0.4 * lblS} y={tape.b.y - 0.4 * lblS} fontFamily="Bangers, cursive" fontSize={0.7 * lblS} fill="#ffd36b" stroke="#2a1405" strokeWidth={0.15} paintOrder="stroke">{d.toFixed(1)}″</text>
      </g>; })()}
      {!rot && <Tapes W={g.W} H={g.H} />}
      {!rot && g.playerCount > 0 && g.zones.slice(0, g.playerCount).map((_z, i) => { const pos = [{ x: g.W / 2, y: g.H + 2.35 }, { x: g.W / 2, y: -1.45 }, { x: -2.2, y: g.H / 2 }, { x: g.W + 1.7, y: g.H / 2 }][i];
        return <text key={i} x={pos.x} y={pos.y} textAnchor="middle" fontFamily="Bangers, cursive" fontSize={0.6} fill={g.players[i].color} transform={(i >= 2 ? (i === 2 ? -90 : 90) : 0) + up ? `rotate(${(i >= 2 ? (i === 2 ? -90 : 90) : 0) + up} ${pos.x} ${pos.y})` : undefined}>{SEAT_NAMES[i]} edge · {g.players[i].name}</text>; })}
      </g>
    </svg>
    {!p.noZoomBar && <div className="zoombar" onPointerDown={e => e.stopPropagation()}>
      <button onClick={() => zoomBtn(1 / 1.5)} title="Zoom out" aria-label="Zoom out">−</button>
      <span>{Math.round(fitW / cur.w * 100)}%</span>
      <button onClick={() => zoomBtn(1.5)} title="Zoom in" aria-label="Zoom in">+</button>
      <button onClick={() => setView(null)} title="Fit the whole table on screen">Fit table</button>
    </div>}
    </div>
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

export { edgeDist };
