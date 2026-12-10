import type { Clutter } from '../table';
// Top-down bar objects drawn in local inches. Original art for this sim.
function hashN(s: string, i: number) { let h = 2166136261; for (const ch of s + i) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; }
const Shadow = ({ r, dx = 0.35, dy = 0.45 }: { r: number; dx?: number; dy?: number }) => <circle cx={dx} cy={dy} r={r} fill="rgba(20,8,0,.45)" filter="url(#soft)" />;

export function BarObject({ c, textSpin = 0 }: { c: Clutter; textSpin?: number }) {
  const ts = (x = 0, y = 0) => textSpin ? `rotate(${textSpin} ${x} ${y})` : undefined;
  const id = c.id;
  switch (c.kind) {
    case 'pint': return <g>
      <Shadow r={1.7} dx={0.5} dy={0.6} />
      <circle r={1.65} fill="rgba(255,250,235,.18)" stroke="rgba(255,255,255,.55)" strokeWidth={0.08} />
      <circle r={1.48} fill="url(#beer)" />
      <circle r={1.48} fill="url(#foam)" />
      <circle r={1.1} cx={-0.15} cy={-0.1} fill="none" stroke="rgba(255,252,240,.35)" strokeWidth={0.05} strokeDasharray="0.15 0.2" />
      <path d="M -1.25 -0.6 A 1.4 1.4 0 0 1 0.2 -1.4" stroke="rgba(255,255,255,.8)" strokeWidth={0.12} fill="none" strokeLinecap="round" />
    </g>;
    case 'bottle': return <g>
      <Shadow r={1.25} dx={0.5} dy={0.6} />
      <circle r={1.25} fill="url(#glassGreen)" stroke="#0d2b12" strokeWidth={0.06} />
      <circle r={0.8} fill="#1d5a27" opacity={0.85} />
      <circle r={0.48} fill="url(#cap)" stroke="#6b5313" strokeWidth={0.05} />
      <polygon points={Array.from({ length: 21 }, (_, i) => { const a = (i / 21) * Math.PI * 2, rr = i % 2 ? 0.48 : 0.55; return `${Math.cos(a) * rr},${Math.sin(a) * rr}`; }).join(' ')} fill="url(#cap)" opacity={0.9} />
      <text transform={ts(0, 0.12)} y={0.12} textAnchor="middle" fontSize={0.3} fontFamily="Bangers" fill="#5a3b06">TB</text>
      <path d="M -0.9 -0.5 A 1 1 0 0 1 -0.2 -1.05" stroke="rgba(255,255,255,.6)" strokeWidth={0.1} fill="none" strokeLinecap="round" />
    </g>;
    case 'bottleDown': return <g>
      <rect x={-3.4} y={-0.95} width={7.6} height={2.5} rx={1} fill="rgba(20,8,0,.4)" filter="url(#soft)" />
      <path d="M -3.6 -1.25 h 3.9 c 1.1 0 1.3 0.75 2.2 0.75 h 1.2 v 1 h -1.2 c -0.9 0 -1.1 0.75 -2.2 0.75 h -3.9 a 0.4 0.4 0 0 1 -0.4 -0.4 v -1.7 a 0.4 0.4 0 0 1 0.4 -0.4 z" fill="url(#glassBrown)" stroke="#2a1404" strokeWidth={0.06} />
      <rect x={-2.9} y={-1.25} width={2.4} height={2.5} fill="#efe2bf" />
      <rect x={-2.9} y={-1.25} width={2.4} height={2.5} fill="none" stroke="#9c2a1e" strokeWidth={0.12} />
      <text transform={ts(-1.7, 0)} x={-1.7} y={0.18} textAnchor="middle" fontSize={0.62} fontFamily="Bangers" fill="#9c2a1e">ALE</text>
      <rect x={3.9} y={-0.58} width={0.35} height={1.16} rx={0.08} fill="url(#cap)" />
      <path d="M -3.4 -0.9 h 6.2" stroke="rgba(255,255,255,.45)" strokeWidth={0.12} strokeLinecap="round" />
      <ellipse cx={5.3} cy={0.3} rx={1.3} ry={0.7} fill="rgba(214,150,40,.28)" />
    </g>;
    case 'coaster': return <g>
      <Shadow r={2} dx={0.15} dy={0.2} />
      <circle r={2} fill="#efe4c8" stroke="#a3271b" strokeWidth={0.12} />
      <circle r={1.62} fill="none" stroke="#a3271b" strokeWidth={0.05} />
      <path id={`arc${id}`} d="M -1.32 0 A 1.32 1.32 0 1 1 1.32 0 A 1.32 1.32 0 1 1 -1.32 0" fill="none" />
      <text transform={ts()} fontSize={0.36} fontFamily="Bangers" fill="#a3271b" letterSpacing={0.03}><textPath href={`#arc${id}`}>THE RUSTY TANKARD · EST 1887 ·</textPath></text>
      <text y={0.22} textAnchor="middle" fontSize={0.62} fontFamily="Bangers" fill="#1f1a14">★</text>
      <circle r={1.85} cx={0.3} cy={-0.2} fill="none" stroke="rgba(140,90,30,.25)" strokeWidth={0.18} />
    </g>;
    case 'bowl': return <g>
      <Shadow r={2.6} dx={0.45} dy={0.55} />
      <circle r={2.6} fill="url(#ceramic)" stroke="#5b3a1e" strokeWidth={0.06} />
      <circle r={2.15} fill="#6e4423" />
      {Array.from({ length: 34 }, (_, i) => { const a = hashN(id, i) * Math.PI * 2, d = Math.sqrt(hashN(id, i + 50)) * 1.85; return <ellipse key={i} cx={Math.cos(a) * d} cy={Math.sin(a) * d} rx={0.3} ry={0.18} transform={`rotate(${hashN(id, i + 99) * 180} ${Math.cos(a) * d} ${Math.sin(a) * d})`} fill={i % 3 ? '#c9915a' : '#b77d45'} stroke="#7a4a20" strokeWidth={0.03} />; })}
      <path d="M -2.2 -1 A 2.4 2.4 0 0 1 -0.6 -2.35" stroke="rgba(255,255,255,.55)" strokeWidth={0.12} fill="none" strokeLinecap="round" />
    </g>;
    case 'shaker': return <g>
      <Shadow r={0.8} dx={0.4} dy={0.5} />
      <circle r={0.8} fill="rgba(240,245,250,.5)" stroke="rgba(255,255,255,.8)" strokeWidth={0.05} />
      <circle r={0.62} fill="url(#steel)" />
      {[[0, 0], [0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={0.05} fill="#333" />)}
    </g>;
    case 'ashtray': return <g>
      <Shadow r={2.1} dx={0.2} dy={0.3} />
      <circle r={2.1} fill="url(#steel)" stroke="#3c3c3c" strokeWidth={0.06} />
      <circle r={1.45} fill="#56524c" />
      {[0, 120, 240].map(a => <rect key={a} x={1.3} y={-0.2} width={0.85} height={0.4} rx={0.1} fill="#56524c" transform={`rotate(${a})`} />)}
      <circle r={1.0} cx={0.2} cy={0.2} fill="#8a8580" opacity={0.6} />
      <g transform="rotate(25)"><rect x={-0.2} y={-0.14} width={1.6} height={0.28} rx={0.1} fill="#f2ede4" /><rect x={-0.2} y={-0.14} width={0.5} height={0.28} rx={0.08} fill="#d38b3e" /></g>
    </g>;
    case 'darts': return <g>
      {[-22, 0, 24].map((a, i) => <g key={i} transform={`rotate(${a}) translate(${i * 0.25 - 0.3},${i * 0.6 - 0.6})`}>
        <path d="M -2.2 0.18 L -2.2 -0.18" stroke="rgba(20,8,0,.35)" strokeWidth={0.25} transform="translate(0.2,0.3)" />
        <line x1={-2.3} y1={0} x2={2.3} y2={0} stroke="#ccc" strokeWidth={0.09} />
        <rect x={-0.3} y={-0.13} width={1.4} height={0.26} rx={0.1} fill="url(#steel)" />
        <path d="M -2.3 0 L -1.3 -0.55 L -1.0 0 L -1.3 0.55 Z" fill={['#c0392b', '#1d1d1d', '#d9a521'][i]} stroke="#111" strokeWidth={0.03} />
        <polygon points="2.3,-0.03 2.75,0 2.3,0.03" fill="#ddd" />
      </g>)}
    </g>;
    case 'cards': return <g>
      <rect x={-1.15} y={-1.6} width={2.5} height={3.5} rx={0.18} fill="rgba(20,8,0,.4)" filter="url(#soft)" />
      {[0.12, 0.06, 0].map((o, i) => <rect key={i} x={-1.25 + o} y={-1.75 + o} width={2.5} height={3.5} rx={0.18} fill={i < 2 ? '#e9e2d0' : '#f5efe0'} stroke="#8b8270" strokeWidth={0.04} />)}
      <rect x={-1.05} y={-1.55} width={2.1} height={3.1} rx={0.1} fill="#8e1f17" />
      <rect x={-1.05} y={-1.55} width={2.1} height={3.1} rx={0.1} fill="url(#diamonds)" />
      <text transform={ts(0, 0)} y={0.2} textAnchor="middle" fontSize={0.5} fontFamily="Bangers" fill="#f5efe0">♠</text>
    </g>;
    case 'candle': return <g>
      <Shadow r={1.3} dx={0.35} dy={0.45} />
      <circle r={1.3} fill="rgba(170,30,25,.55)" stroke="rgba(255,190,170,.6)" strokeWidth={0.06} />
      <circle r={0.9} fill="#efe6cf" />
      <circle r={2.8} fill="url(#glow)" />
      <circle r={0.08} fill="#222" />
      <ellipse cx={0} cy={-0.18} rx={0.13} ry={0.3} fill="#ffd36b" />
    </g>;
  }
}

export function SvgDefs() {
  return <defs>
    <filter id="wood" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.05 1.4" numOctaves={4} seed={7} result="n" />
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.22  0 0 0 0 0.09  0 0 0 -1.1 1.05" result="dark" />
      <feComposite in="dark" in2="SourceGraphic" operator="in" />
    </filter>
    <filter id="grain2" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="turbulence" baseFrequency="0.12 3.5" numOctaves={2} seed={3} result="n" />
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.25  0 0 0 0 0.12  0 0 0 0 0.04  0 0 0 -2 1.0" />
      <feComposite in2="SourceGraphic" operator="in" />
    </filter>
    <filter id="soft"><feGaussianBlur stdDeviation="0.25" /></filter>
    <filter id="softer"><feGaussianBlur stdDeviation="0.08" /></filter>
    <filter id="ring" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence baseFrequency="0.9" numOctaves={2} result="t" /><feDisplacementMap in="SourceGraphic" in2="t" scale="0.35" /><feGaussianBlur stdDeviation="0.04" /></filter>
    <filter id="chalk" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence baseFrequency="3" numOctaves={1} result="t" /><feDisplacementMap in="SourceGraphic" in2="t" scale="0.08" /></filter>
    <linearGradient id="varnish" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#fff3d6" stopOpacity={0.18} /><stop offset="0.35" stopColor="#fff" stopOpacity={0} />
      <stop offset="0.62" stopColor="#ffe9b8" stopOpacity={0.09} /><stop offset="1" stopColor="#000" stopOpacity={0.25} />
    </linearGradient>
    <radialGradient id="vignette" cx="0.5" cy="0.5" r="0.75"><stop offset="0.6" stopColor="#000" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={0.45} /></radialGradient>
    <radialGradient id="beer" cx="0.4" cy="0.4"><stop offset="0" stopColor="#f2b544" /><stop offset="0.7" stopColor="#c8771b" /><stop offset="1" stopColor="#7d420c" /></radialGradient>
    <radialGradient id="foam" cx="0.45" cy="0.45" r="0.55"><stop offset="0.55" stopColor="#fff8e6" stopOpacity={0} /><stop offset="0.8" stopColor="#fff8e6" stopOpacity={0.85} /><stop offset="1" stopColor="#fff8e6" stopOpacity={0.95} /></radialGradient>
    <radialGradient id="glassGreen" cx="0.35" cy="0.35"><stop offset="0" stopColor="#4fae5d" /><stop offset="1" stopColor="#123d19" /></radialGradient>
    <linearGradient id="glassBrown" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a7581d" /><stop offset="0.5" stopColor="#5e2a08" /><stop offset="1" stopColor="#2e1302" /></linearGradient>
    <radialGradient id="cap" cx="0.35" cy="0.35"><stop offset="0" stopColor="#fff1b0" /><stop offset="0.6" stopColor="#d4a52c" /><stop offset="1" stopColor="#7c5a10" /></radialGradient>
    <radialGradient id="ceramic" cx="0.35" cy="0.35"><stop offset="0" stopColor="#fbf3e2" /><stop offset="0.8" stopColor="#d9c7a3" /><stop offset="1" stopColor="#9a8358" /></radialGradient>
    <radialGradient id="steel" cx="0.35" cy="0.3"><stop offset="0" stopColor="#f4f4f4" /><stop offset="0.6" stopColor="#a9a9a9" /><stop offset="1" stopColor="#5d5d5d" /></radialGradient>
    <radialGradient id="glow"><stop offset="0" stopColor="#ffd36b" stopOpacity={0.55} /><stop offset="1" stopColor="#ffb347" stopOpacity={0} /></radialGradient>
    <radialGradient id="puddle" cx="0.4" cy="0.4"><stop offset="0" stopColor="#e7a83a" stopOpacity={0.55} /><stop offset="0.8" stopColor="#b8721b" stopOpacity={0.45} /><stop offset="1" stopColor="#7a4510" stopOpacity={0.6} /></radialGradient>
    <radialGradient id="coin" cx="0.35" cy="0.35"><stop offset="0" stopColor="#fff2b0" /><stop offset="0.65" stopColor="#d8a82e" /><stop offset="1" stopColor="#7b5a12" /></radialGradient>
    <pattern id="diamonds" width="0.35" height="0.35" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="0.35" height="0.35" fill="none" stroke="#f0d6b0" strokeWidth={0.03} /></pattern>
    <pattern id="towel" width="1.2" height="1" patternUnits="userSpaceOnUse"><rect width="1.2" height="1" fill="#f1ead8" /><rect y="0.15" width="1.2" height="0.18" fill="#a3271b" /><rect y="0.42" width="1.2" height="0.06" fill="#2f4a7a" /></pattern>
    <pattern id="terry" width="0.18" height="0.18" patternUnits="userSpaceOnUse"><circle cx="0.09" cy="0.09" r="0.05" fill="rgba(0,0,0,.07)" /></pattern>
    {['#FF4F8B', '#00C8B4', '#9B50E0', '#8BC34A'].map((c, i) => <pattern key={i} id={`hatch${i}`} width="0.6" height="0.6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="0.6" height="0.6" fill={c} opacity={0.07} /><line x1="0" y1="0" x2="0" y2="0.6" stroke={c} strokeWidth={0.12} opacity={0.35} /></pattern>)}
  </defs>;
}
