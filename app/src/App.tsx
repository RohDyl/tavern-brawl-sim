import { useMemo, useState, useEffect, useRef } from 'react';
import * as G from './game';
import type { Game, Model, Option } from './game';
import Tracker from './components/Tracker';
import { DiscardModal, RestartModal } from './components/Modals';
import Board, { type HoverInfo } from './components/Board';
import { PromptBar, AttackPanel, type Prompt, type AttackState } from './components/Prompts';
import type { Ctx } from './rules/ctx';
import { playGear, whyNot, greasyFloorWindow } from './rules/cards';
import { abilityButtons, useAbility, canFF, fistFight, goomw, goomwWhy, seatTriggers } from './rules/abilities';
import { runAttack } from './rules/attack';
import * as E from './rules/engine';
import { BBCard, ModelCard, PlayerMats, Tooltip, HandPanel, OneMinute, Legend } from './components/Panels';
import { BOZZAS, CREW_COMBOS, ARCH_ICON } from './rules/bozzas';
import { validateLayout, CLUTTER_INFO, type Pt } from './table';
import { newSeed } from './rng';
import * as T from './table';
import * as C from './combat';

const OPT_LABEL: Record<Option, string> = { move: 'Move & Act', syg: 'Stand Your Ground', legit: 'Leg It', shove: 'Shove Through' };
const OPT_HELP: Record<Option, string> = {
  move: 'Move up to Speed, then ONE Action (Fist Fight / Order card / BB Active).',
  syg: 'No move → Fist Fight. Scrapper +1 atk die; Brute +1 def die until its next activation.',
  legit: 'Move up to Speed twice, no Action. Buff + Desperate Acts still OK.',
  shove: 'Up to Speed in a straight line, no Action, no Retaliation.',
};

export default function App() {
  const [g, setG] = useState<Game>(() => G.newGame(2));
  const [past, setPast] = useState<Game[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<HoverInfo>(null);
  const [ruler, setRuler] = useState(false);
  const [freeMove, setFreeMove] = useState(false);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [attackSt, setAttackSt] = useState<AttackState | null>(null);
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState(true);
  const [handPi, setHandPi] = useState(0);
  const [scav, setScav] = useState<{ pi: number; cards: string[] } | null>(null);
  const [bids, setBids] = useState<(string | null)[]>([]);
  const [drawer, setDrawer] = useState<'log' | 'rules' | 'key' | null>(null);
  const [seedInput, setSeedInput] = useState('');
  const [bbView, setBbView] = useState<number | null>(null);
  const [fixMode, setFixMode] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  // layout: docks + hand remember their state; docks open by themselves only when there is room beside the table
  const ls = (k: string): boolean | undefined => { try { const v = localStorage.getItem(k); return v === '1' ? true : v === '0' ? false : undefined; } catch { return undefined; } };
  const [leftPref, setLeftPref] = useState<boolean | undefined>(() => ls('tb.left'));
  const [rightPref, setRightPref] = useState<boolean | undefined>(() => ls('tb.right'));
  const [handOpen, setHandOpen] = useState<boolean>(() => ls('tb.hand') ?? false);
  const save = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* ignore */ } };
  const stageRef = useRef<HTMLElement>(null);
  const [stage, setStage] = useState({ w: 1280, h: 700 });
  useEffect(() => {
    const el = stageRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setStage({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); setStage({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  const fitPx = Math.min(stage.w, stage.h * (41.8 / 35.8));
  const room = (stage.w - fitPx) / 2 + fitPx * (2.9 / 41.8) * 0.5; // free space beside the table (half the ruler margin counts)

  const gRef = useRef(g); gRef.current = g;
  const commit = (next: Game) => { const prev = gRef.current; gRef.current = next; setPast(p => [...p.slice(-199), prev]); setG(next); };
  // ---- the rules engine talks to the players through this context (one undo step per automatic change) ----
  const fixRef = useRef(fixMode); fixRef.current = fixMode;
  const busyRef = useRef(false);
  const ctx: Ctx = {
    g: () => gRef.current,
    commit,
    update: fn => { const x = G.clone(gRef.current); fn(x); commit(x); return x; },
    choose: o => new Promise(res => setPrompt({ k: 'choose', o: o as never, resolve: v => { setPrompt(null); res(v as never); } })),
    pickModel: o => new Promise(res => setPrompt({ k: 'pick', o, resolve: v => { setPrompt(null); res(v); } })),
    pickCards: o => new Promise(res => setPrompt({ k: 'cards', o, resolve: v => { setPrompt(null); res(v); } })),
    move: o => new Promise(res => { setSelected(o.modelId); setPrompt({ k: 'move', o, resolve: v => { setPrompt(null); res(v); } }); }),
    attack: (v, buttons, pickDie) => new Promise(res => setAttackSt({ v, buttons, pickDie, resolve: r => res(r) })),
    closeAttack: () => setAttackSt(null),
    fixMode: () => fixRef.current,
  };
  /** Run a rules flow: the table is locked (no undo, no other actions) until it finishes. */
  const run = async (flow: (c: Ctx) => Promise<unknown>) => {
    if (busyRef.current) return; busyRef.current = true; setBusy(true);
    try { await flow(ctx); } catch (err) { const x = G.clone(gRef.current); G.log(x, `⚠ Rules engine hiccup: ${(err as Error).message} — use 🛠 Fix to correct by hand.`); commit(x); }
    finally { busyRef.current = false; setBusy(false); setPrompt(null); setAttackSt(null); }
  };
  const undo = () => { if (!past.length || busyRef.current) return; const prev = past[past.length - 1]; gRef.current = prev; setG(prev); setPast(p => p.slice(0, -1)); setScav(null); };
  const resetUi = () => { setPast([]); setSelected(null); setHover(null); setPrompt(null); setAttackSt(null); setScav(null); setBids([]); setFreeMove(false); setRuler(false); setDrawer(null); setBbView(null); setSeedInput(''); setConfirmRestart(false); };
  const restart = (mode: 'rematch' | 'new') => {
    if (mode === 'new') { setG(G.newGame(2)); resetUi(); return; }
    // rematch: same seed (same table), same players / Big Bozzas / crews, fresh deal, back to deployment
    let x = G.newGame(g.playerCount, g.seed);
    x.players.forEach((p, i) => { const o = g.players[i]; p.name = o.name; p.bbId = o.bbId; p.comboId = o.comboId; });
    x = G.confirmSquads(x); x = G.dealAndRoll(x); x = G.startDeploy(x);
    G.log(x, `Rematch on table ${x.seed} — same crews, fresh deal.`);
    setG(x); resetUi();
  };
  const mut = (fn: (x: Game) => void) => { const x = G.clone(g); fn(x); commit(x); };

  // test hook (used by the screenshot script)
  useEffect(() => { (window as unknown as { __tb: unknown }).__tb = { g, commit, G, T, C, E, run, ctx, busy, prompt, attackSt, playGear, whyNot, runAttack, useAbility, abilityButtons, fistFight, goomw, seatTriggers, cur: () => gRef.current }; });
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); });
  // hand follows the active player and comes face-up when the turn changes
  useEffect(() => {
    if (g.phase === 'action') setHandPi(g.current);
    else if (g.phase === 'deploy') setHandPi(g.placer);
    else if (g.phase === 'bid') setHandPi(Math.min(bids.length, g.playerCount - 1));
    setReveal(true);
  }, [g.phase, g.current, g.placer, bids.length, g.playerCount]);

  const act = g.activation; const actModel = act ? g.models.find(m => m.id === act.modelId) : undefined;
  const sel = g.models.find(m => m.id === selected && !m.ko);

  const limitFor = (m: Model) => {
    const s = G.stats(m); const center = { x: m.x, y: m.y };
    if (prompt?.k === 'move' && prompt.o.modelId === m.id) return prompt.o.place ? null : { center, radius: prompt.o.max, label: `${prompt.o.max}″ ${prompt.o.title.split(':')[0]}`, used: 0, total: prompt.o.max };
    if (g.phase === 'action' && act && act.modelId === m.id) {
      const mi = G.moveInfo(m, act);
      const label = act.option === 'syg' ? 'Standing Ground — no move' : mi.spent ? 'Move spent' : act.option === 'legit' ? `Leg It move ${mi.leg + 1} of 2 · ${mi.left.toFixed(1)}″ left` : act.option === 'shove' ? `Shove ${s.speed}″ straight` : `${mi.left.toFixed(1)}″ left of ${s.speed}″`;
      return { center, radius: mi.left, label, used: mi.used, total: mi.total };
    }
    if (g.phase === 'action' && !act && !m.ko) return { center, radius: s.speed, label: `${s.speed}″ move`, used: 0, total: s.speed };
    return null;
  };
  const canDrag = (m: Model) => {
    if (prompt?.k === 'move') return prompt.o.modelId === m.id;
    if (busy) return false;
    if (freeMove && !m.ko && g.phase !== 'squads' && g.phase !== 'table') return true;
    if (g.phase === 'deploy') return m.owner === g.placer && !m.placed;
    if (g.phase === 'action' && act) return act.modelId === m.id && !G.moveInfo(m, act).spent;
    return false;
  };
  const pathFor = (m: Model): E.PathOpts | null => {
    if (prompt?.k === 'move' && prompt.o.modelId === m.id) return prompt.o.place ? null : (prompt.o.path ?? {});
    if (g.phase === 'action' && act && act.modelId === m.id) return {};
    return null;
  };
  const clampZone = (m: Model) => (g.phase === 'deploy' && !freeMove ? g.zones[m.owner] : null);
  const onDrop = (id: string, p: Pt, dist: number) => {
    if (prompt?.k === 'move' && prompt.o.modelId === id) {
      const o = prompt.o; const m0 = g.models.find(mm => mm.id === id)!;
      if (!o.place && dist > o.max + 0.05) { setPrompt({ ...prompt, err: `That's ${dist.toFixed(1)}″ — the limit is ${o.max}″.` }); return; }
      if (o.mustEndUnoccupied && g.models.some(k => !k.ko && k.id !== id && Math.hypot(k.x - p.x, k.y - p.y) < k.r + m0.r - 0.02)) { setPrompt({ ...prompt, err: 'Must end in an unoccupied space.' }); return; }
      const err = o.validate?.(g, p); if (err) { setPrompt({ ...prompt, err }); return; }
      prompt.resolve(p); return;
    }
    if (busy) return;
    const x = G.clone(g); const m = x.models.find(mm => mm.id === id)!;
    if (x.phase === 'deploy' && !m.placed && !freeMove) {
      m.x = p.x; m.y = p.y; m.placed = true; G.log(x, `${x.players[m.owner].name} places ${m.name}.`, m.owner); G.nextPlacer(x);
      if (G.allPlaced(x)) G.log(x, 'All models deployed. Ready for Turn 1.'); commit(x); return;
    }
    const a = x.activation;
    if (a && a.modelId === id && !freeMove) {
      const from = { x: m.x, y: m.y }; const before = G.engagedWith(x, m);
      const d = Math.hypot(p.x - from.x, p.y - from.y);
      m.x = p.x; m.y = p.y;
      const after = G.engagedWith(x, m).map(e => e.id);
      const leaving = a.option === 'shove' ? [] : before.filter(e => !after.includes(e.id));
      const legNo = a.leg + 1; G.recordMove(a, m, d);
      const mi = G.moveInfo(m, a);
      G.log(x, `${m.name} ${a.option === 'legit' ? 'Legs It' : a.option === 'shove' ? 'Shoves Through' : 'moves'} ${d.toFixed(1)}″ (${a.option === 'legit' ? `move ${legNo} of 2` : `${mi.used.toFixed(1)}″ of ${mi.total}″ used`}).`, m.owner);
      if (leaving.length) G.log(x, `⚠ Retaliation! ${leaving.map(e => e.name).join(', ')} swing${leaving.length === 1 ? 's' : ''} first (free Fist Fight).`, m.owner);
      commit(x);
      const leavers = leaving.map(e => e.id);
      run(async c => {
        for (const e of leavers) { if (c.g().models.find(k => k.id === id)!.ko) break; if (c.g().models.find(k => k.id === e)!.ko) continue; await runAttack(c, { kind: 'ff', attId: e, defId: id, free: true, why: 'Retaliation', noRetaliation: true }); }
        if (!c.g().models.find(k => k.id === id)!.ko) await seatTriggers(c, id, from);
      });
      return;
    }
    m.x = p.x; m.y = p.y; G.log(x, `${m.name} moved ${dist.toFixed(1)}″ (free move: push / card effect).`, m.owner); commit(x);
  };

  const playCard = (pi: number, c: string) => run(cx => playGear(cx, pi, c));
  const declare = (id: string, o: Option, via: 'order' | 'command' | 'free') => { commit(G.activate(g, id, o, via)); if (o === 'legit' || o === 'shove') run(cx => greasyFloorWindow(cx, id)); };
  const engagedTargets = actModel ? G.engagedWith(g, actModel) : [];
  const layoutErrors = useMemo(() => validateLayout(g.clutter, g.playerCount), [g.clutter, g.playerCount]);
  const bbPi = bbView ?? (sel ? sel.owner : g.phase === 'action' ? g.current : 0);
  const lastLog = g.log.slice(-3).reverse();
  const setupPhase = g.phase === 'squads' || g.phase === 'table' || g.phase === 'initiative';
  const boardPrompt = (prompt?.k === 'pick' || prompt?.k === 'move') && room < 292; // on narrow screens the board must stay visible while targeting / moving
  const rightOpen = boardPrompt ? false : attackSt ? true : busy && prompt && room < 292 ? false : (rightPref ?? (room >= 292 || setupPhase));
  const turnLabel = attackSt ? (attackSt.v.kind === 'ranged' ? 'Ranged attack' : 'Fist Fight') : ({ squads: '1 · Crews', table: '2 · Table', initiative: '3 · Roll-off', deploy: '4 · Deploy', order: 'Order phase', bid: 'Bid', action: 'Turn panel', end: 'End phase', over: 'Last orders' } as Record<string, string>)[g.phase];
  const leftOpen = leftPref ?? room >= 262;
  const hasHand = !!g.players[handPi] && g.phase !== 'squads' && g.phase !== 'table';
  const needPick = !!scav || (g.phase === 'bid' && handPi === bids.length);
  const handShown = hasHand && (handOpen || needPick);
  const dragY = useRef(0);
  const setHand = (v: boolean) => { setHandOpen(v); save('tb.hand', v); };

  return <div className="app">
    <header>
      <div className="brand"><h1>TAVERN BRAWL</h1></div>
      <div className="tools">
        <span className="seed" title="Table seed — replay this layout">Seed <b>{g.seed}</b></span>
        <button onClick={undo} disabled={!past.length || busy} title={busy ? 'Finish the current decision first' : 'Undo (Ctrl+Z)'}>↶<span className="lb"> Undo</span></button>
        <button className={ruler ? 'on' : ''} onClick={() => setRuler(!ruler)} title="Tape measure: drag on the table">📏<span className="lb"> Tape</span></button>
        <button className={freeMove ? 'on' : ''} onClick={() => setFreeMove(!freeMove)} title="Free move (card effects / pushes): drag a model with no distance limit. Normal movement is limited to what the activation allows.">✋<span className="lb"> Free move</span></button>
        <button className={drawer === 'rules' ? 'on' : ''} onClick={() => setDrawer(drawer === 'rules' ? null : 'rules')} title="The game in one minute">⏱<span className="lb"> 1-minute rules</span></button>
        <button className={fixMode ? 'on' : ''} onClick={() => setFixMode(!fixMode)} title="Corrections: show the manual ± adjusters (tokens, score, blood) for fixing a mistake. Everything is automatic otherwise.">🛠<span className="lb"> Fix</span></button>
        <button className={drawer === 'key' ? 'on' : ''} onClick={() => setDrawer(drawer === 'key' ? null : 'key')} title="Key to the table">🗝<span className="lb"> Key</span></button>
        <button className="restart" onClick={() => setConfirmRestart(true)} title="Restart: rematch on the same table or start a new game">↻<span className="lb"> Restart</span></button>
        <a href="./mobile/" title="Try the mobile-first test version" style={{ color: 'inherit', fontSize: 12, textDecoration: 'underline', whiteSpace: 'nowrap', opacity: .8, alignSelf: 'center' }}>📱<span className="lb"> Mobile test</span></a>
      </div>
    </header>
    <Tracker g={g} sel={sel} bidsLen={bids.length} ffOpen={!!attackSt} />
    <main className="stage" ref={stageRef}>
      {leftOpen && <aside className="dock left">
        <PlayerMats g={g} manual={fixMode} onBlood={(id, d) => mut(x => { G.changeBlood(x, id, d, null, 'manual correction'); })} onTokens={(pi, k, d) => mut(x => { const p = x.players[pi]; if (k === 'order') p.orderTokens = Math.max(0, p.orderTokens + d); else p.commandTokens = Math.max(0, p.commandTokens + d); G.log(x, `${p.name} ${d > 0 ? 'gains' : 'loses'} a${k === 'order' ? 'n Order' : ' Command'} Token (manual).`, pi); })}
          onScore={(pi, d) => mut(x => { x.players[pi].score = Math.max(0, x.players[pi].score + d); G.log(x, `${x.players[pi].name} score ${d > 0 ? '+1' : '−1'} (manual).`, pi); })} />
        {g.models.length > 0 && <>
          <div className="bbtabs">{g.players.map((p, i) => <button key={i} className={bbPi === i ? 'on' : ''} style={{ ['--pc' as string]: p.color }} onClick={() => setBbView(bbView === i ? null : i)}>{p.name}</button>)}</div>
          {sel && sel.kind !== 'bb' && sel.owner === bbPi ? <ModelCard m={sel} /> : <BBCard g={g} pi={bbPi} />}
        </>}
      </aside>}
      <section className="table-wrap">
        <Board g={g} selected={selected} onSelect={id => { setSelected(id); }} canDrag={canDrag} limitFor={limitFor} clampZone={clampZone} onDrop={onDrop}
          onHover={setHover} ruler={ruler} freeMove={freeMove} pathFor={pathFor} overlay={prompt?.k === 'pick' ? prompt.o.overlay : null}
          targets={prompt?.k === 'pick' ? prompt.o.ids : !busy && act && !canFF(g) ? engagedTargets.map(e => e.id) : []}
          onTarget={id => { if (prompt?.k === 'pick') prompt.resolve(id); else if (act && !busy) run(c => fistFight(c, id)); }} />
        {drawer === 'log' && <div className="drawer log"><div className="d-head"><h3>Action log</h3><button onClick={undo} disabled={!past.length}>↶ Undo last</button><button className="x" onClick={() => setDrawer(null)}>✕</button></div>
          <ol>{g.log.map((l, i) => <li key={i} style={{ borderColor: l.who !== null ? g.players[l.who]?.color : 'transparent' }}><small>T{l.turn}</small> {l.text}</li>).reverse()}</ol></div>}
        {drawer === 'rules' && <div className="drawer"><button className="x" onClick={() => setDrawer(null)}>✕</button><OneMinute /></div>}
        {drawer === 'key' && <div className="drawer"><button className="x" onClick={() => setDrawer(null)}>✕</button><Legend g={g} /></div>}
      </section>
      {rightOpen && <aside className="dock right chalk">
        {attackSt ? <AttackPanel g={g} a={attackSt} /> : busy ? <div className="step"><h2>Resolving…</h2><p className="busy-note">Waiting for a decision — see the prompt over the table.</p></div> : <>
          {g.phase === 'squads' && <div className="step">
            <h2>1 · Build your crews</h2>
            <div className="row"><span>Players</span>{[2, 3, 4].map(n => <button key={n} className={g.playerCount === n ? 'on' : ''} onClick={() => { commit(G.newGame(n, g.seed)); setSelected(null); }}>{n}</button>)}</div>
            {g.playerCount > 2 && <p className="warn">3–4 players: the v9.2 rules are written for 2. Zones and turn order are a PROVISIONAL house layout (see notes).</p>}
            {g.players.map((p, i) => <div key={i} className="crew" style={{ ['--pc' as string]: p.color }}>
              <input value={p.name} onChange={e => mut(x => { x.players[i].name = e.target.value; })} />
              <select value={p.bbId} onChange={e => mut(x => { x.players[i].bbId = e.target.value; })}>{BOZZAS.map(b => <option key={b.id} value={b.id}>{ARCH_ICON[b.arch]} {b.name} — {b.arch}</option>)}</select>
              <select value={p.comboId} onChange={e => mut(x => { x.players[i].comboId = e.target.value; })}>{CREW_COMBOS.map(c => <option key={c.id} value={c.id}>+ {c.label} (4 pts)</option>)}</select>
            </div>)}
            <button className="big" onClick={() => commit(G.confirmSquads(g))}>Next: shuffle the table →</button>
          </div>}
          {g.phase === 'table' && <div className="step">
            <h2>2 · Shuffle the table</h2>
            <p>Bar objects land at random (seeded). House spacing: outside deployment zones, 1.5″ between pieces, 1.5″ clear of Prizes. Prizes sit on the centre line, 6″ apart, 6″ from each zone.</p>
            <div className="seedbox"><span>Seed</span><b>{g.seed}</b></div>
            <button className="big" onClick={() => commit(G.applyLayout(g, newSeed()))}>🎲 Shuffle the table</button>
            <div className="row"><input placeholder="replay a seed…" value={seedInput} onChange={e => setSeedInput(e.target.value.toUpperCase())} /><button disabled={!seedInput} onClick={() => commit(G.applyLayout(g, seedInput))}>Replay</button></div>
            <p className={layoutErrors.length ? 'warn' : 'ok'}>{layoutErrors.length ? `Layout issues: ${layoutErrors.join('; ')}` : `✓ ${g.clutter.length} pieces placed legally · 3 Prize Tokens`}</p>
            <ul className="clist">{g.clutter.map(c => <li key={c.id}>{CLUTTER_INFO[c.kind].name} <small>{c.tall ? 'tall' : 'low'}</small></li>)}</ul>
            <button className="big" onClick={() => commit(G.dealAndRoll(g))}>Next: deal 5 & roll for initiative →</button>
          </div>}
          {g.phase === 'initiative' && <div className="step">
            <h2>3 · Deal & roll off</h2>
            <p>Gear deck shuffled (72). Each player drew 5.</p>
            {g.initRolls.map((r, k) => <div key={k} className="rolloff">{r.map((v, i) => v ? <span key={i} style={{ borderColor: g.players[i].color }} className={k === g.initRolls.length - 1 && i === g.initiative ? 'win' : ''}><b>{v}</b>{g.players[i].name}</span> : null)}</div>)}
            <p className="big-note">⭐ {g.players[g.initiative].name} has initiative and places first.</p>
            <button className="big" onClick={() => commit(G.startDeploy(g))}>Next: deploy →</button>
          </div>}
          {g.phase === 'deploy' && <div className="step">
            <h2>4 · Deploy</h2>
            {!G.allPlaced(g) ? <><p className="big-note" style={{ color: g.players[g.placer].color }}>{g.players[g.placer].name}: drag one model into your zone.</p><p>Alternate one at a time. Faded models aren't placed yet.</p>
              <button onClick={() => { const x = G.clone(g); x.models.forEach(m => { if (!m.placed) m.placed = true; }); G.log(x, 'Remaining models placed where they stand (quick deploy).'); commit(x); }}>Quick deploy the rest</button></>
              : <><p className="big-note">Everyone's in. Starting Blood set.</p><button className="big" onClick={() => commit(G.orderPhase(g))}>Start Turn 1 →</button></>}
          </div>}
          {g.phase === 'bid' && <div className="step">
            <h2>Tip the Barman</h2>
            <p>Each player bids one card face down, or nothing. 10c &lt; 20c &lt; 50c &lt; R1 &lt; R2. Highest wins; no bids = holder keeps; tie = whoever didn't have it.</p>
            <p className="big-note" style={{ color: g.players[bids.length]?.color }}>{g.players[bids.length]?.name}: pick a card in your hand to bid (others look away).</p>
            <button onClick={() => { const b = [...bids, null]; if (b.length === g.playerCount) { commit(G.resolveBids(g, b)); setBids([]); } else setBids(b); }}>Bid nothing</button>
          </div>}
          {g.phase === 'action' && <div className="step">
            <h2>Turn {g.turn} · Action</h2>
            {actModel && act ? <>
              <div className="actbox" style={{ borderColor: g.players[actModel.owner].color }}>
                <b>{actModel.name}</b> · {OPT_LABEL[act.option]} <small>({act.via === 'order' ? 'Order Token' : 'Command Token'})</small>
                <p>{OPT_HELP[act.option]}</p>
                {(() => { const mi = G.moveInfo(actModel, act); return act.option === 'syg' ? <p className="mv">No movement on Stand Your Ground.</p> : <div className="mvbar"><div className="mvt"><i style={{ width: `${Math.min(100, mi.total ? (mi.used / mi.total) * 100 : 0)}%` }} /></div>
                  <p className="mv"><b>{mi.used.toFixed(1)}″ of {mi.total}″ used</b> · {mi.spent ? 'move spent' : `${mi.left.toFixed(1)}″ left`}{act.option === 'legit' ? ` · move ${mi.leg + 1} of 2` : ''}</p>
                  {act.option === 'legit' && act.leg < 2 && <button onClick={() => commit(G.nextLeg(g))}>{act.leg === 0 ? 'Done with move 1 → move 2' : 'Done moving'}</button>}</div>; })()}
                <p className="dim">Action: {act.option === 'legit' || act.option === 'shove' ? 'none on this option' : act.actionUsed ? 'used' : 'available'} · Buff slot: {act.buffUsed ? 'used' : 'free'}</p>
              </div>
              {(() => { const why = canFF(g); return act.option === 'legit' || act.option === 'shove' ? null : <>
                <div className="lbl">{act.ffLeft > 0 && act.actionUsed ? `Frenzy: ${act.ffLeft} Fist Fight${act.ffLeft > 1 ? 's' : ''} left` : 'Action: Fist Fight an engaged enemy'}{!why && ' (or tap a pulsing target)'}</div>
                {why ? <p className="dim">{why}</p> : <div className="btns">{engagedTargets.map(e => <button key={e.id} className="fight" onClick={() => run(c => fistFight(c, e.id))}>👊 {e.name}</button>)}</div>}
              </>; })()}
              {(() => { const ab = abilityButtons(g); return ab.length ? <div className="abil">{ab.map(b => <button key={b.key} className={b.kind === 'da' ? 'alt' : ''} disabled={!!b.why || busy} title={b.why ?? b.hint} onClick={() => run(c => useAbility(c, b.key))}>{b.label}<small>{b.why ?? b.hint}</small></button>)}</div> : null; })()}
              {!act.actionUsed && act.option === 'move' && <p className="dim">Or play an Order card from the hand below (cards that can't be played now are marked).</p>}
              {G.touchingClutter(g, actModel) && !actModel.scavenged && <button onClick={() => { const { g: x, drawn } = G.scavenge(g, actModel.id); commit(x); setScav({ pi: actModel.owner, cards: drawn }); }}>🎴 Scavenge (draw 2, keep 1)</button>}
              <button className="big" disabled={busy} onClick={() => commit(G.endActivation(g))}>End activation ✓</button>
            </> : <>
              <p className="big-note" style={{ color: g.players[g.current].color }}>{g.players[g.current].name}: pick a model to activate.</p>
              {sel && sel.owner === g.current ? <div className="optgrid">
                <b>{sel.name}</b>
                {(['move', 'syg', 'legit', 'shove'] as Option[]).map(o => <button key={o} disabled={!G.canActivate(g, sel, 'order')} onClick={() => declare(sel.id, o, 'order')} title={OPT_HELP[o]}>{OPT_LABEL[o]}</button>)}
                {G.canActivate(g, sel, 'free') && <><div className="lbl">…or take the free activation ({g.players[sel.owner].freeActs.find(f => f.model === sel.id || f.model === null)?.src})</div>
                {(['move', 'syg', 'legit', 'shove'] as Option[]).map(o => <button key={'f' + o} className="cmd" onClick={() => declare(sel.id, o, 'free')}>★ {OPT_LABEL[o]}</button>)}</>}
                <div className="lbl">…or spend the Command Token</div>
                {(['move', 'syg', 'legit', 'shove'] as Option[]).map(o => <button key={'c' + o} className="cmd" disabled={!G.canActivate(g, sel, 'command')} onClick={() => declare(sel.id, o, 'command')}>● {OPT_LABEL[o]}</button>)}
                {!G.canActivate(g, sel, 'order') && <p className="dim">{sel.orderActs >= G.actLimit(sel) ? 'Already used its Order Token activation(s) this turn.' : 'No Order Tokens left.'}</p>}
              </div> : <p className="dim">Tap one of your models on the table. Its move ring shows as a preview.</p>}
              <button onClick={() => commit(G.pass(g))}>Pass</button>
              <button onClick={() => commit(G.endPhase(g))} className="ghost">End Action Phase now</button>
            </>}
          </div>}
          {g.phase === 'end' && <div className="step">
            <h2>Turn {g.turn} · End Phase</h2>
            {g.endReport.length ? <ul>{g.endReport.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p>No Prize claims this turn.</p>}
            {G.mustDiscard(g).length > 0 && <p className="warn">Hand limit {G.HAND_LIMIT}: {G.mustDiscard(g).map(pi => `${g.players[pi].name} must discard ${G.handExcess(g, pi)}`).join(' · ')}.</p>}
            <button className="big" disabled={G.mustDiscard(g).length > 0} onClick={() => commit(G.orderPhase(g))}>{G.mustDiscard(g).length ? `Discard to ${G.HAND_LIMIT} first` : `Start Turn ${g.turn + 1} →`}</button>
          </div>}
          {g.phase === 'over' && <div className="step over">
            <h2>Last orders!</h2>
            <p className="big-note">🏆 {g.winner}</p>
            <ul>{g.players.map((p, i) => <li key={i} style={{ color: p.color }}>{p.name}: {p.score} pts</li>)}</ul>
            <button className="big" onClick={() => { commit(G.newGame(g.playerCount)); setSelected(null); }}>New brawl</button>
          </div>}
          {sel && g.phase !== 'squads' && <div className="selbox" style={{ borderColor: g.players[sel.owner].color }}>
            <div className="lbl">Selected: {sel.name} ({g.players[sel.owner].name})</div>
            <div className="row"><span>Blood {sel.blood}/{sel.maxBlood}{G.isBloodied(sel) ? ' · Bloodied' : ''}</span>
              {fixMode && <><button onClick={() => mut(x => G.changeBlood(x, sel.id, -1, x.phase === 'action' ? x.current : null, 'manual correction', 'manual'))}>−1 🩸</button>
              <button onClick={() => mut(x => G.changeBlood(x, sel.id, +1, null, 'manual correction', 'manual'))}>+1 🩸</button></>}</div>
            {sel.fx.length > 0 && <p className="dim">Effects: {sel.fx.map(f => `${f.src} (${f.kind}${f.n > 1 ? ' ' + f.n : ''})`).join(' · ')}</p>}
            {g.phase === 'action' && (() => { const w = goomwWhy(g, sel); return <button disabled={!!w || busy} title={w ?? 'Desperate Act (1 blood, reaction): move up to 3″ (Bloodied 5″, may ignore enemy models). No Retaliation. Usable in any activation.'} onClick={() => run(c => goomw(c, sel.id))}>🩸 Get Out of My Way{w ? ` — ${w}` : ''}</button>; })()}
            {fixMode && G.engagedWith(g, sel).length > 0 && <div className="btns">{G.engagedWith(g, sel).map(e => <button key={e.id} disabled={busy} onClick={() => run(c => runAttack(c, { kind: 'ff', attId: sel.id, defId: e.id, free: true, why: 'free Fist Fight (manual)' }))}>🛠 Free FF → {e.name}</button>)}</div>}
          </div>}
        </>}
      </aside>}
      <div className="stage-bar">
        <button className={`chip-btn ${leftOpen ? 'on' : ''}`} onClick={() => { setLeftPref(!leftOpen); save('tb.left', !leftOpen); }} title="Player mats, tokens and the Big Bozza card">{leftOpen ? '✕' : '👥'} Crews</button>
        <button className={`chip-btn turnchip ${rightOpen ? 'on' : (g.phase !== 'action' || !!selected) ? 'nudge' : ''}`} onClick={() => { setRightPref(!rightOpen); save('tb.right', !rightOpen); }} title="What to do now: phase steps, activation, Fist Fight">{rightOpen ? '✕' : '📋'} {turnLabel}</button>
      </div>
    </main>
    {hasHand && <div className="handspace" />}
    <footer className={`handdock ${handShown ? 'open' : ''} ${hasHand ? '' : 'nohand'}`} style={{ ['--pc' as string]: g.players[handPi]?.color ?? '#FFD700' }}>
      <div className="handle">
        {hasHand && <div className="hh" role="button" tabIndex={0} aria-expanded={handShown} title={handShown ? 'Tap or drag down to tuck the hand away' : 'Tap or drag up to open your hand'}
          onPointerDown={e => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); dragY.current = e.clientY; }}
          onPointerUp={e => { const dy = e.clientY - dragY.current; if (dy < -22) setHand(true); else if (dy > 22) setHand(false); else setHand(!handOpen); }}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setHand(!handOpen); } }}>
          <span className="grip">{handShown ? '▾' : '▴'}</span><b>{g.players[handPi].name}'s hand</b><i>{g.players[handPi].hand.length}</i>
        </div>}
        {hasHand && <div className="handtabs">{g.players.map((p, i) => <button key={i} className={handPi === i ? 'on' : ''} style={{ ['--pc' as string]: p.color }} onClick={() => { const peek = i !== handPi; setHandPi(i); if (peek) setReveal(false); setHand(true); }}>{p.name.split(' ')[0]} · {p.hand.length}</button>)}</div>}
        <div className="lastmv" onClick={() => setDrawer(drawer === 'log' ? null : 'log')} title="Tap for the full action log">
          {lastLog[0] ? <><i style={{ background: lastLog[0].who !== null ? g.players[lastLog[0].who]?.color : '#f4ead2' }} /><span>{lastLog[0].text}</span></> : <span>Action log</span>}<em>log ▴</em>
        </div>
      </div>
      {hasHand && (scav ? <HandPanel g={{ ...g, players: g.players.map((p, i) => i === scav.pi ? { ...p, hand: scav.cards } : p) }} pi={scav.pi} reveal={true} setReveal={() => {}} onPlay={() => {}} onDraw={() => {}} active={handShown}
        selectMode="Scavenge: keep one of these two — the other is discarded." onPick={c => { const other = scav.cards.find(k => k !== c); let x = g; if (other) x = G.discardCard(g, scav.pi, other); commit(x); setScav(null); }} />
        : <HandPanel g={g} pi={handPi} reveal={reveal} setReveal={setReveal} active={handShown} onPlay={c => playCard(handPi, c)} playWhy={c => busy ? 'Finish the current decision first.' : whyNot(g, handPi, c)} onDiscard={fixMode ? c => commit(G.discardCard(g, handPi, c)) : undefined} onDraw={fixMode ? () => commit(G.drawFor(g, handPi, 1, 'manual correction')) : undefined}
          selectMode={g.phase === 'bid' && handPi === bids.length ? 'Bid: choose a card (its tip value counts), or press “Bid nothing”.' : undefined}
          onPick={g.phase === 'bid' && handPi === bids.length ? c => { const b = [...bids, c]; if (b.length === g.playerCount) { commit(G.resolveBids(g, b)); setBids([]); } else setBids(b); } : undefined} />)}
    </footer>
    {G.mustDiscard(g).length > 0 && <DiscardModal key={G.mustDiscard(g)[0]} g={g} pi={G.mustDiscard(g)[0]} onDiscard={c => commit(G.discardCard(g, G.mustDiscard(g)[0], c))} onUndo={past.length ? undo : undefined} />}
    {confirmRestart && <RestartModal onRematch={() => restart('rematch')} onNew={() => restart('new')} onCancel={() => setConfirmRestart(false)} canRematch={g.models.length > 0 && g.phase !== 'squads'} />}
    {prompt && <PromptBar g={g} p={prompt} />}
    <Tooltip g={g} h={hover} />
  </div>;
}
