// Mobile-first shell for the same rules engine: table fills the screen, tracker strip on top, bottom sheets for hand / activation /
// targeting / attacks, menu for the rarely-needed bits. The game logic is shared with the desktop build (src/game.ts, src/rules/*).
import { useEffect, useRef, useState } from 'react';
import * as G from '../game';
import type { Game, Model, Option } from '../game';
import Board, { type HoverInfo } from '../components/Board';
type TablePref = 'auto' | 'portrait' | 'landscape';
import { nextStep } from '../components/Tracker';
import { DiscardModal, RestartModal } from '../components/Modals';
import { PlayerMats, Tooltip, BBCard, OneMinute } from '../components/Panels';
import { PromptBar, type Prompt, type AttackState } from '../components/Prompts';
import { Die } from '../components/FistFight';
import { GearCard } from '../components/GearCard';
import type { Ctx } from '../rules/ctx';
import { playGear, whyNot, greasyFloorWindow } from '../rules/cards';
import { abilityButtons, useAbility, canFF, fistFight, goomw, goomwWhy, seatTriggers } from '../rules/abilities';
import { runAttack } from '../rules/attack';
import * as E from '../rules/engine';
import { BOZZAS, CREW_COMBOS, ARCH_ICON } from '../rules/bozzas';
import { validateLayout, CLUTTER_INFO, type Pt } from '../table';
import { newSeed } from '../rng';
import * as T from '../table';
import * as C from '../combat';

const OPT_LABEL: Record<Option, string> = { move: 'Move & Act', syg: 'Stand Your Ground', legit: 'Leg It', shove: 'Shove Through' };
const OPT_HELP: Record<Option, string> = { move: 'Move up to Speed, then ONE Action', syg: 'No move; Fist Fight (+1 die / +1 def)', legit: 'Move twice, no Action', shove: 'Straight line, no Action' };
const lsGet = (k: string, d: boolean) => { try { const v = localStorage.getItem(k); return v === null ? d : v === '1'; } catch { return d; } };
const lsSet = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* ignore */ } };

export default function MobileApp() {
  const [g, setG] = useState<Game>(() => G.newGame(2));
  const [past, setPast] = useState<Game[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<HoverInfo>(null);
  const [freeMove, setFreeMove] = useState(false);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [attackSt, setAttackSt] = useState<AttackState | null>(null);
  const [busy, setBusy] = useState(false);
  const [bids, setBids] = useState<(string | null)[]>([]);
  const [fixMode, setFixMode] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [menu, setMenu] = useState<null | 'menu' | 'crews' | 'log' | 'rules'>(null);
  const [handOpen, setHandOpen] = useState(false);
  const [zoomCard, setZoomCard] = useState<string | null>(null);
  const [passOn, setPassOn] = useState(() => lsGet('tbm.pass', true));
  // table orientation: 'auto' (default) = portrait table on a portrait phone, unrotated in landscape; or forced
  const [tablePref, setTablePref] = useState<TablePref>(() => { try { const v = localStorage.getItem('tbm.table'); return v === 'portrait' || v === 'landscape' ? v : 'auto'; } catch { return 'auto'; } });
  const [screenLand, setScreenLand] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(orientation: landscape)').matches);
  useEffect(() => { const mq = matchMedia('(orientation: landscape)'); const h = () => setScreenLand(mq.matches); mq.addEventListener('change', h); return () => mq.removeEventListener('change', h); }, []);
  const zoomApi = useRef<((k: 'in' | 'out' | 'fit') => void) | null>(null);
  const zoomCmd = (k: 'in' | 'out' | 'fit') => zoomApi.current?.(k);
  const portraitTable = tablePref === 'portrait' || (tablePref === 'auto' && !screenLand);
  const setPref = (v: TablePref) => { setTablePref(v); try { localStorage.setItem('tbm.table', v); } catch { /* ignore */ } };
  const [pass, setPass] = useState<number | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [seedInput, setSeedInput] = useState('');
  const [bbView, setBbView] = useState(0);
  const lastPass = useRef(-1);

  const gRef = useRef(g); gRef.current = g;
  const commit = (next: Game) => { const prev = gRef.current; gRef.current = next; setPast(p => [...p.slice(-199), prev]); setG(next); };
  const fixRef = useRef(fixMode); fixRef.current = fixMode;
  const busyRef = useRef(false);
  const ctx: Ctx = {
    g: () => gRef.current, commit,
    update: fn => { const x = G.clone(gRef.current); fn(x); commit(x); return x; },
    choose: o => new Promise(res => setPrompt({ k: 'choose', o: o as never, resolve: v => { setPrompt(null); res(v as never); } })),
    pickModel: o => new Promise(res => setPrompt({ k: 'pick', o, resolve: v => { setPrompt(null); res(v); } })),
    pickCards: o => new Promise(res => setPrompt({ k: 'cards', o, resolve: v => { setPrompt(null); res(v); } })),
    move: o => new Promise(res => { setSelected(o.modelId); setPrompt({ k: 'move', o, resolve: v => { setPrompt(null); res(v); } }); }),
    attack: (v, buttons, pickDie) => new Promise(res => setAttackSt({ v, buttons, pickDie, resolve: r => res(r) })),
    closeAttack: () => setAttackSt(null),
    fixMode: () => fixRef.current,
  };
  const run = async (flow: (c: Ctx) => Promise<unknown>) => {
    if (busyRef.current) return; busyRef.current = true; setBusy(true); setHandOpen(false); setZoomCard(null);
    try { await flow(ctx); } catch (err) { const x = G.clone(gRef.current); G.log(x, `⚠ Rules engine hiccup: ${(err as Error).message} — use 🛠 Fix (menu) to correct by hand.`); commit(x); }
    finally { busyRef.current = false; setBusy(false); setPrompt(null); setAttackSt(null); }
  };
  const undo = () => { if (!past.length || busyRef.current) return; const prev = past[past.length - 1]; gRef.current = prev; setG(prev); setPast(p => p.slice(0, -1)); };
  const resetUi = () => { setPast([]); setSelected(null); setHover(null); setPrompt(null); setAttackSt(null); setBids([]); setFreeMove(false); setMenu(null); setBbView(0); setSeedInput(''); setConfirmRestart(false); setHandOpen(false); setPass(null); lastPass.current = -1; };
  const restart = (mode: 'rematch' | 'new') => {
    if (mode === 'new') { const x = G.newGame(2); gRef.current = x; setG(x); resetUi(); return; }
    let x = G.newGame(g.playerCount, g.seed);
    x.players.forEach((p, i) => { const o = g.players[i]; p.name = o.name; p.bbId = o.bbId; p.comboId = o.comboId; });
    x = G.confirmSquads(x); x = G.dealAndRoll(x); x = G.startDeploy(x);
    G.log(x, `Rematch on table ${x.seed} — same crews, fresh deal.`);
    gRef.current = x; setG(x); resetUi();
  };
  const mut = (fn: (x: Game) => void) => { const x = G.clone(gRef.current); fn(x); commit(x); };
  useEffect(() => { (window as unknown as { __tb: unknown }).__tb = { g, commit, G, T, C, E, run, ctx, busy, prompt, attackSt, playGear, whyNot, runAttack, useAbility, abilityButtons, fistFight, goomw, seatTriggers, cur: () => gRef.current, mobile: true }; });

  const act = g.activation; const actModel = act ? g.models.find(m => m.id === act.modelId) : undefined;
  const sel = g.models.find(m => m.id === selected && !m.ko);
  const handPi = g.phase === 'action' ? g.current : g.phase === 'deploy' ? g.placer : g.phase === 'bid' ? Math.min(bids.length, g.playerCount - 1) : g.current;
  const hasHand = g.models.length > 0 && !['squads', 'table'].includes(g.phase);

  // hot seat: "pass the phone" screen whenever a different player is up (action phase, bidding)
  useEffect(() => {
    const who = g.phase === 'action' && !g.activation ? g.current : g.phase === 'bid' ? Math.min(bids.length, g.playerCount - 1) : g.phase === 'action' ? g.current : -1;
    if (who < 0) { lastPass.current = -1; return; }
    if (who !== lastPass.current) { lastPass.current = who; if (passOn && !busyRef.current) { setPass(who); setHandOpen(false); } }
  }, [g.phase, g.current, g.turn, bids.length, passOn, g.activation]);

  // ---- movement rules (same as desktop) ----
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
      if (G.allPlaced(x)) G.log(x, 'All models deployed. Ready for Turn 1.');
      commit(x); setSelected(null); return;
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
    m.x = p.x; m.y = p.y; G.log(x, `${m.name} moved ${dist.toFixed(1)}″ (free move: fix).`, m.owner); commit(x);
  };
  const declare = (id: string, o: Option, via: 'order' | 'command' | 'free') => { commit(G.activate(g, id, o, via)); if (o === 'legit' || o === 'shove') run(cx => greasyFloorWindow(cx, id)); };
  const playCard = (pi: number, c: string) => { setZoomCard(null); setHandOpen(false); run(cx => playGear(cx, pi, c)); };

  // ---- derived UI ----
  const engagedTargets = actModel ? G.engagedWith(g, actModel) : [];
  const ns = nextStep(g, sel, bids.length, !!attackSt);
  const nsWho = ns.who !== null ? g.players[ns.who] : null;
  const focus = (() => {
    if (attackSt) { const a = g.models.find(m => m.id === attackSt.v.attId), d = g.models.find(m => m.id === attackSt.v.defId); return a && d ? { key: `atk:${a.id}:${d.id}`, pts: [a, d].map(m => ({ x: m.x, y: m.y })), pad: 4 } : null; }
    if (prompt?.k === 'pick') { const ids = prompt.o.ids; const pts = ids.map(i => g.models.find(m => m.id === i)).filter(Boolean).map(m => ({ x: m!.x, y: m!.y })); if (actModel) pts.push({ x: actModel.x, y: actModel.y }); return pts.length ? { key: `pick:${prompt.o.title}:${ids.join(',')}`, pts, pad: 3 } : null; }
    if (prompt?.k === 'move' && !prompt.o.place) { const m = g.models.find(k => k.id === prompt.o.modelId); const r = Math.min(prompt.o.max, 12); return m ? { key: `move:${m.id}:${prompt.o.title}`, pts: [{ x: m.x - r, y: m.y - r }, { x: m.x + r, y: m.y + r }], pad: 1 } : null; }
    return null;
  })();
  const sheetKind: 'attack' | 'prompt' | 'hand' | 'main' = attackSt ? 'attack' : prompt && prompt.k !== 'cards' ? 'prompt' : handOpen && hasHand && pass === null ? 'hand' : 'main';
  const limitText = ''; void limitText;

  const targets = prompt?.k === 'pick' ? prompt.o.ids : !busy && act && !canFF(g) ? engagedTargets.map(e => e.id) : [];
  const onTarget = (id: string) => { if (prompt?.k === 'pick') prompt.resolve(id); else if (act && !busy) run(c => fistFight(c, id)); };

  const myModels = g.models.filter(m => m.owner === g.current && !m.ko);
  const layoutErrors = validateLayout(g.clutter, g.playerCount);

  const hint = (m: Model) => `${m.name} · ${m.blood}/${m.maxBlood}`;
  void hint;

  return <div className="m-app" style={{ ['--pc' as string]: nsWho?.color ?? '#f4ead2' }}>
    {/* ===== tracker strip ===== */}
    <div className="m-strip">
      <div className="m-s1">
        <span className="m-turn">T<b>{Math.max(g.turn, 0) || '–'}</b>/4</span>
        <span className="m-ph">{g.turn === 0 ? <i className="now">Setup</i> : (['order', 'action', 'end'] as const).map(k => { const cur = g.phase === 'action' ? 'action' : g.phase === 'order' || g.phase === 'bid' ? 'order' : 'end'; return <i key={k} className={cur === k ? 'now' : ''}>{k === 'order' ? (g.phase === 'bid' ? 'Bid' : 'Order') : k === 'action' ? 'Action' : 'End'}</i>; })}</span>
        <span className="m-scores">{g.players.map((p, i) => <b key={i} style={{ ['--c' as string]: p.color }} className={(g.phase === 'action' && g.current === i) ? 'cur' : ''}>{p.score}<small>{g.phase === 'action' || g.phase === 'bid' ? `⬢${p.orderTokens}${p.commandTokens ? '●' : ''}` : ''}</small></b>)}</span>
      </div>
      <div className="m-s2"><i className="m-dot" />{nsWho && <b>{nsWho.name}</b>}<span>{ns.text}</span></div>
    </div>

    {/* ===== table + dock ===== */}
    <div className="m-body">
      <main className="m-stage">
        <Board g={g} selected={selected} onSelect={id => setSelected(id)} canDrag={canDrag} limitFor={limitFor} clampZone={clampZone} onDrop={onDrop}
          onHover={setHover} ruler={false} freeMove={freeMove} pathFor={pathFor} overlay={prompt?.k === 'pick' ? prompt.o.overlay : null}
          targets={targets} onTarget={onTarget} minHit={46} tapMove tight focus={focus} rotate={portraitTable} noZoomBar noTouchTips zoomApi={zoomApi} />
      </main>
      <div className="m-dock">
        {sheetKind === 'attack' && attackSt && <AttackSheet g={g} a={attackSt} />}
        {sheetKind === 'prompt' && prompt && prompt.k !== 'cards' && <PromptSheet g={g} p={prompt} />}
        {sheetKind === 'hand' && <HandSheet g={g} pi={handPi} playWhy={c => busy ? 'Finish the current decision first.' : whyNot(g, handPi, c)} onZoom={setZoomCard} fix={fixMode} onDraw={() => commit(G.drawFor(g, handPi, 1, 'manual correction'))} onClose={() => setHandOpen(false)} />}
        {sheetKind === 'main' && <div className={`m-sheet ${collapsed ? 'collapsed' : ''} ${g.phase === 'squads' ? 'tall' : ''}`}>
          <div className="m-grip" role="button" aria-label="Collapse or expand" onClick={() => setCollapsed(!collapsed)}><i /></div>
          <div className="m-sbody">
            {g.phase === 'squads' && <>
              <h3>Build your crews</h3>
              <div className="m-row"><span>Players</span>{[2, 3, 4].map(n => <button key={n} className={g.playerCount === n ? 'on' : ''} onClick={() => { const x = G.newGame(n, g.seed); gRef.current = x; setG(x); setPast([]); }}>{n}</button>)}</div>
              {g.playerCount > 2 && <p className="warn">3–4 players: provisional house layout.</p>}
              {g.players.map((p, i) => <div key={i} className="m-crew" style={{ ['--pc' as string]: p.color }}>
                <input value={p.name} onChange={e => mut(x => { x.players[i].name = e.target.value; })} aria-label={`Player ${i + 1} name`} />
                <select value={p.bbId} onChange={e => mut(x => { x.players[i].bbId = e.target.value; })} aria-label={`Player ${i + 1} Big Bozza`}>{BOZZAS.map(b => <option key={b.id} value={b.id}>{ARCH_ICON[b.arch]} {b.name}</option>)}</select>
                <select value={p.comboId} onChange={e => mut(x => { x.players[i].comboId = e.target.value; })} aria-label={`Player ${i + 1} crew`}>{CREW_COMBOS.map(c => <option key={c.id} value={c.id}>+ {c.label}</option>)}</select>
              </div>)}
              <button className="m-big" onClick={() => commit(G.confirmSquads(g))}>Next: shuffle the table →</button>
            </>}
            {g.phase === 'table' && <>
              <h3>Shuffle the table</h3>
              <div className="m-row"><span>Seed <b>{g.seed}</b></span><button onClick={() => commit(G.applyLayout(g, newSeed()))}>🎲 Shuffle</button></div>
              <div className="m-row"><input placeholder="replay a seed…" value={seedInput} onChange={e => setSeedInput(e.target.value.toUpperCase())} /><button disabled={!seedInput} onClick={() => commit(G.applyLayout(g, seedInput))}>Replay</button></div>
              <p className={layoutErrors.length ? 'warn' : 'ok'}>{layoutErrors.length ? `Layout issues: ${layoutErrors.join('; ')}` : `✓ ${g.clutter.length} pieces placed legally · 3 Prize Tokens`}</p>
              <button className="m-big" onClick={() => commit(G.dealAndRoll(g))}>Next: deal 5 & roll →</button>
            </>}
            {g.phase === 'initiative' && <>
              <h3>Roll-off</h3>
              {g.initRolls.map((r, k) => <div key={k} className="rolloff">{r.map((v, i) => v ? <span key={i} style={{ borderColor: g.players[i].color }} className={k === g.initRolls.length - 1 && i === g.initiative ? 'win' : ''}><b>{v}</b>{g.players[i].name}</span> : null)}</div>)}
              <p className="big-note">⭐ {g.players[g.initiative].name} has initiative and places first.</p>
              <button className="m-big" onClick={() => commit(G.startDeploy(g))}>Next: deploy →</button>
            </>}
            {g.phase === 'deploy' && (!G.allPlaced(g) ? <>
              <h3 style={{ color: g.players[g.placer].color }}>{g.players[g.placer].name}: place your models</h3>
              <p className="m-hint">Tap a model below, then tap your zone on the table.</p>
              <div className="m-chips">{g.models.filter(m => m.owner === g.placer && !m.placed).map(m => <button key={m.id} className={selected === m.id ? 'on' : ''} onClick={() => setSelected(m.id)}>{m.kind === 'bb' ? '♛ ' : ''}{m.name}</button>)}</div>
              <button onClick={() => { const x = G.clone(g); x.models.forEach(m => { if (!m.placed) m.placed = true; }); G.log(x, 'Remaining models placed where they stand (quick deploy).'); commit(x); }}>Quick deploy the rest</button>
            </> : <><h3>Everyone's in</h3><button className="m-big" onClick={() => commit(G.orderPhase(g))}>Start Turn 1 →</button></>)}
            {g.phase === 'bid' && <>
              <h3 style={{ color: g.players[bids.length]?.color }}>Tip the Barman</h3>
              <p className="m-hint">{g.players[bids.length]?.name}: bid one card face down, or nothing. Highest tip wins the Barman.</p>
              <div className="m-two">
                <button className="m-big" disabled={busy} onClick={() => run(async c => { const i = bids.length; const pick = await c.pickCards({ who: i, title: `${g.players[i].name}: bid a card`, text: 'Its tip value counts. Others look away.', cards: g.players[i].hand, min: 1, max: 1, cancel: 'Bid nothing' }); const b = [...bids, pick && pick[0] ? pick[0] : null]; if (b.length === g.playerCount) { commit(G.resolveBids(gRef.current, b)); setBids([]); } else setBids(b); })}>Choose a card</button>
                <button onClick={() => { const b = [...bids, null]; if (b.length === g.playerCount) { commit(G.resolveBids(g, b)); setBids([]); } else setBids(b); }}>Bid nothing</button>
              </div>
            </>}
            {g.phase === 'action' && (actModel && act ? <ActivationSheet /> : <>
              <h3 style={{ color: g.players[g.current].color }}>{g.players[g.current].name}: pick a model</h3>
              <div className="m-chips">{myModels.map(m => { const can = G.canActivate(g, m, 'order') || G.canActivate(g, m, 'command') || G.canActivate(g, m, 'free'); return <button key={m.id} className={selected === m.id ? 'on' : ''} disabled={!can && selected !== m.id} onClick={() => setSelected(m.id)}>{m.kind === 'bb' ? '♛' : m.short} <small>{m.blood}/{m.maxBlood}</small></button>; })}</div>
              {sel && sel.owner === g.current ? <div className="m-opts">
                <b>{sel.name}</b>
                {(['move', 'syg', 'legit', 'shove'] as Option[]).map(o => <button key={o} disabled={!G.canActivate(g, sel, 'order')} onClick={() => declare(sel.id, o, 'order')}>{OPT_LABEL[o]}<small>{OPT_HELP[o]}</small></button>)}
                {G.canActivate(g, sel, 'command') && <><div className="lbl">…or spend the Command Token</div>{(['move', 'syg', 'legit', 'shove'] as Option[]).map(o => <button key={'c' + o} className="cmd" onClick={() => declare(sel.id, o, 'command')}>● {OPT_LABEL[o]}</button>)}</>}
                {G.canActivate(g, sel, 'free') && <><div className="lbl">…or the free activation ({g.players[sel.owner].freeActs.find(f => f.model === sel.id || f.model === null)?.src})</div>{(['move', 'syg', 'legit', 'shove'] as Option[]).map(o => <button key={'f' + o} className="cmd" onClick={() => declare(sel.id, o, 'free')}>★ {OPT_LABEL[o]}</button>)}</>}
                {!G.canActivate(g, sel, 'order') && !G.canActivate(g, sel, 'command') && <p className="dim">{sel.orderActs >= G.actLimit(sel) ? 'Already used its Order Token activation(s).' : 'No Order Tokens left.'}</p>}
              </div> : <p className="m-hint">Tap one of your models on the table or in the list.</p>}
              {sel && g.phase === 'action' && (() => { const w = goomwWhy(g, sel); return w ? null : <button disabled={busy} onClick={() => run(c => goomw(c, sel.id))}>🩸 {sel.name}: Get Out of My Way</button>; })()}
              <div className="m-two"><button disabled={busy} onClick={() => commit(G.pass(g))}>Pass</button><button className="ghost" onClick={() => commit(G.endPhase(g))}>End Action Phase</button></div>
            </>)}
            {g.phase === 'end' && <>
              <h3>Turn {g.turn} · End Phase</h3>
              {g.endReport.length ? <ul>{g.endReport.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p>No Prize claims this turn.</p>}
              {G.mustDiscard(g).length > 0 && <p className="warn">Hand limit {G.HAND_LIMIT}: {G.mustDiscard(g).map(pi => `${g.players[pi].name} must discard ${G.handExcess(g, pi)}`).join(' · ')}.</p>}
              <button className="m-big" disabled={G.mustDiscard(g).length > 0} onClick={() => commit(G.orderPhase(g))}>{G.mustDiscard(g).length ? `Discard to ${G.HAND_LIMIT} first` : `Start Turn ${g.turn + 1} →`}</button>
            </>}
            {g.phase === 'over' && <>
              <h3>Last orders!</h3><p className="big-note">🏆 {g.winner}</p>
              <ul>{g.players.map((p, i) => <li key={i} style={{ color: p.color }}>{p.name}: {p.score} pts</li>)}</ul>
              <button className="m-big" onClick={() => restart('rematch')}>Rematch, same table</button>
            </>}
          </div>
        </div>}
        {/* grabber + bottom bar */}
        <HandGrab hasHand={hasHand && sheetKind !== 'attack' && sheetKind !== 'prompt'} count={g.players[handPi]?.hand.length ?? 0} color={g.players[handPi]?.color} open={sheetKind === 'hand'} setOpen={v => { if (pass === null) setHandOpen(v); }} />
        <nav className="m-bar">
          <button onClick={undo} disabled={!past.length || busy} aria-label="Undo">↶<small>Undo</small></button>
          <button onClick={() => setMenu('crews')} aria-label="Crews">👥<small>Crews</small></button>
          <button className={sheetKind === 'hand' ? 'on' : ''} disabled={!hasHand} onClick={() => { if (pass === null) setHandOpen(!handOpen); }} aria-label="Hand">🃏<small>Hand {hasHand ? g.players[handPi]?.hand.length : ''}</small></button>
          <button onClick={() => setMenu('menu')} aria-label="Menu">☰<small>Menu</small></button>
        </nav>
      </div>
    </div>

    {menu && <MenuSheet />}
    {zoomCard && <div className="m-zoom" onClick={() => setZoomCard(null)}>
      <div className="m-zoom-in" onClick={e => e.stopPropagation()}>
        <div className="m-zc"><GearCard d={G.cardDef(zoomCard)} /></div>
        {(() => { const w = busy ? 'Finish the current decision first.' : whyNot(g, handPi, zoomCard); return <>{w && <p className="why">{w}</p>}
          <div className="m-two"><button className="m-big" disabled={!!w} onClick={() => playCard(handPi, zoomCard)}>Play</button>
            {fixMode && <button className="alt" onClick={() => { commit(G.discardCard(g, handPi, zoomCard)); setZoomCard(null); }}>🛠 Discard</button>}
            <button className="ghost" onClick={() => setZoomCard(null)}>Close</button></div></>; })()}
      </div>
    </div>}
    {prompt?.k === 'cards' && <PromptBar g={g} p={prompt} />}
    {G.mustDiscard(g).length > 0 && <DiscardModal key={G.mustDiscard(g)[0]} g={g} pi={G.mustDiscard(g)[0]} onDiscard={c => commit(G.discardCard(g, G.mustDiscard(g)[0], c))} onUndo={past.length ? undo : undefined} />}
    {confirmRestart && <RestartModal onRematch={() => restart('rematch')} onNew={() => restart('new')} onCancel={() => setConfirmRestart(false)} canRematch={g.models.length > 0 && g.phase !== 'squads'} />}
    {pass !== null && <div className="m-pass" style={{ ['--pc' as string]: g.players[pass].color }} role="dialog" aria-label="Pass the phone">
      <div><span className="m-pass-ico">📱➜</span><h2>Pass the phone to <em>{g.players[pass].name}</em></h2>
        <p>{g.phase === 'bid' ? 'Time to bid on the Barman — your hand is shown next.' : `Turn ${g.turn}, your go. Your hand stays hidden until you tap.`}</p>
        <button className="m-big" onClick={() => setPass(null)}>I'm {g.players[pass].name} — go</button></div>
    </div>}
    <Tooltip g={g} h={hover} />
  </div>;

  // ---------- inner pieces that need the closure ----------
  function ActivationSheet() {
    const a = g.activation!; const m = actModel!; const mi = G.moveInfo(m, a); const ab = abilityButtons(g);
    const why = canFF(g);
    const moveDone = a.option === 'syg' || mi.spent || a.used > 0 || a.actionUsed;
    return <>
      <h3 style={{ color: g.players[m.owner].color }}>{m.name} · {OPT_LABEL[a.option]}</h3>
      {a.option !== 'syg' && <div className="mvbar"><div className="mvt"><i style={{ width: `${Math.min(100, mi.total ? (mi.used / mi.total) * 100 : 0)}%` }} /></div>
        <p className="mv"><b>{mi.used.toFixed(1)}″ of {mi.total}″ used</b> · {mi.spent ? 'move spent' : `${mi.left.toFixed(1)}″ left`}{a.option === 'legit' ? ` · move ${mi.leg + 1} of 2` : ''}{!moveDone || !mi.spent ? ' — tap the table or drag' : ''}</p></div>}
      {a.option === 'legit' && a.leg < 2 && <button disabled={busy} onClick={() => commit(G.nextLeg(g))}>{a.leg === 0 ? 'Done with move 1 → move 2' : 'Done moving'}</button>}
      {a.option !== 'legit' && a.option !== 'shove' && <>
        <div className="lbl">{a.ffLeft > 0 && a.actionUsed ? `Frenzy: ${a.ffLeft} Fist Fight${a.ffLeft > 1 ? 's' : ''} left` : 'Action'}</div>
        {why ? <p className="dim">{why}</p> : <div className="m-two">{engagedTargets.map(e => <button key={e.id} disabled={busy} className="fight" onClick={() => run(c => fistFight(c, e.id))}>👊 {e.name}</button>)}</div>}
      </>}
      {ab.length > 0 && <div className="abil">{ab.map(b => <button key={b.key} className={b.kind === 'da' ? 'alt' : ''} disabled={!!b.why || busy} onClick={() => run(c => useAbility(c, b.key))}>{b.label}<small>{b.why ?? b.hint}</small></button>)}</div>}
      {(() => { const w = goomwWhy(g, m); return w ? null : <button disabled={busy} onClick={() => run(c => goomw(c, m.id))}>🩸 Get Out of My Way</button>; })()}
      {G.touchingClutter(g, m) && !m.scavenged && <button disabled={busy} onClick={() => { const { g: x, drawn } = G.scavenge(g, m.id); commit(x); run(async c => { const pick = await c.pickCards({ who: m.owner, title: 'Scavenge: keep one', text: 'The other is discarded.', cards: drawn, min: 1, max: 1, cancel: null }); const other = drawn.find(k => k !== pick?.[0]); if (other) c.commit(G.discardCard(c.g(), m.owner, other)); }); }}>🎴 Scavenge (draw 2, keep 1)</button>}
      <p className="dim">Action: {a.option === 'legit' || a.option === 'shove' ? 'none' : a.actionUsed ? 'used' : 'available'} · Buff: {a.buffUsed ? 'used' : 'free'} — open your 🃏 hand for cards.</p>
      <button className="m-big" disabled={busy} onClick={() => commit(G.endActivation(g))}>End activation ✓</button>
    </>;
  }
  function MenuSheet() {
    const tabs: ['menu' | 'crews' | 'log' | 'rules', string][] = [['menu', '☰ Menu'], ['crews', '👥 Crews'], ['log', '📜 Log'], ['rules', '⏱ Rules']];
    return <div className="m-menu" role="dialog" aria-label="Menu">
      <div className="m-menu-head">{tabs.map(([k, l]) => <button key={k} className={menu === k ? 'on' : ''} onClick={() => setMenu(k)}>{l}</button>)}<button className="x" onClick={() => setMenu(null)} aria-label="Close menu">✕</button></div>
      <div className="m-menu-body">
        {menu === 'menu' && <div className="m-menu-list">
          <button onClick={undo} disabled={!past.length || busy}>↶ Undo last</button>
          <button className={fixMode ? 'on' : ''} onClick={() => setFixMode(!fixMode)}>🛠 Fix mode {fixMode ? 'ON — ± buttons in Crews; discard/draw in hand' : 'off'}<small>Manual corrections for mistakes. The sim does everything else.</small></button>
          <button className={freeMove ? 'on' : ''} disabled={!fixMode} onClick={() => { setFreeMove(!freeMove); setMenu(null); }}>✋ Free move {freeMove ? 'ON' : 'off'}<small>Drag any model any distance (needs Fix mode).</small></button>
          <button className={passOn ? 'on' : ''} onClick={() => { setPassOn(!passOn); lsSet('tbm.pass', !passOn); }}>📱 Pass-the-phone screen: {passOn ? 'ON' : 'off'}<small>Hides the next player's hand until they tap.</small></button>
          <div className="m-seg" role="group" aria-label="Table orientation"><b>🧭 Table</b>{([['auto', 'Auto'], ['portrait', 'Portrait'], ['landscape', 'Landscape']] as [TablePref, string][]).map(([k, l]) => <button key={k} className={tablePref === k ? 'on' : ''} onClick={() => setPref(k)}>{l}</button>)}
            <small>{tablePref === 'auto' ? `Auto: portrait table on a portrait phone, normal table in landscape (now: ${portraitTable ? 'portrait' : 'landscape'})` : 'Portrait turns the table 90° so the long side runs top to bottom.'}</small></div>
          <div className="m-seg" role="group" aria-label="Zoom"><b>🔍 Zoom</b>
            <button onClick={() => zoomCmd('out')} aria-label="Zoom out">−</button><button onClick={() => zoomCmd('in')} aria-label="Zoom in">+</button><button onClick={() => { zoomCmd('fit'); }}>Fit table</button></div>
          <button onClick={() => { setMenu(null); setConfirmRestart(true); }}>↻ Restart…</button>
          <button className="ghost" onClick={() => { const cur = new URL(location.href); location.href = cur.pathname.replace(/mobile\/?$/, '') ; }}>🖥 Desktop version</button>
          <p className="dim">Build {__BUILD__} · mobile test</p>
        </div>}
        {menu === 'crews' && <>
          <PlayerMats g={g} manual={fixMode} onBlood={(id, d) => mut(x => { G.changeBlood(x, id, d, null, 'manual correction', 'manual'); })}
            onTokens={(pi, k, d) => mut(x => { const p = x.players[pi]; if (k === 'order') p.orderTokens = Math.max(0, p.orderTokens + d); else p.commandTokens = Math.max(0, p.commandTokens + d); G.log(x, `${p.name} ${d > 0 ? 'gains' : 'loses'} a${k === 'order' ? 'n Order' : ' Command'} Token (manual).`, pi); })}
            onScore={(pi, d) => mut(x => { x.players[pi].score = Math.max(0, x.players[pi].score + d); G.log(x, `${x.players[pi].name} score ${d > 0 ? '+1' : '−1'} (manual).`, pi); })} />
          {g.models.length > 0 && <><div className="bbtabs">{g.players.map((p, i) => <button key={i} className={bbView === i ? 'on' : ''} style={{ ['--pc' as string]: p.color }} onClick={() => setBbView(i)}>{p.name}</button>)}</div><BBCard g={g} pi={bbView} /></>}
          {fixMode && sel && <div className="m-fix"><b>{sel.name}</b> {sel.blood}/{sel.maxBlood}
            <button onClick={() => mut(x => G.changeBlood(x, sel.id, -1, null, 'manual correction', 'manual'))}>−1 🩸</button><button onClick={() => mut(x => G.changeBlood(x, sel.id, 1, null, 'manual correction', 'manual'))}>+1 🩸</button></div>}
        </>}
        {menu === 'log' && <ol className="m-log">{g.log.map((l, i) => <li key={i} style={{ borderColor: l.who !== null ? g.players[l.who]?.color : 'transparent' }}><small>T{l.turn}</small> {l.text}</li>).reverse()}</ol>}
        {menu === 'rules' && <OneMinute />}
      </div>
    </div>;
  }
}

/** Swipe up (or tap) to open the hand sheet. */
function HandGrab({ hasHand, count, color, open, setOpen }: { hasHand: boolean; count: number; color?: string; open: boolean; setOpen: (v: boolean) => void }) {
  const y0 = useRef<number | null>(null);
  if (!hasHand) return null;
  return <div className="m-hgrab" style={{ ['--pc' as string]: color ?? '#ffd700' }} role="button" aria-label={open ? 'Hand — swipe down to close' : 'Hand — swipe up to open'} aria-expanded={open}
    onPointerDown={e => { y0.current = e.clientY; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); }}
    onPointerUp={e => { const dy = e.clientY - (y0.current ?? e.clientY); y0.current = null; if (dy < -18) setOpen(true); else if (dy > 18) setOpen(false); else setOpen(!open); }}>
    <i />{open ? '▾' : '▴'} hand · {count}
  </div>;
}

function HandSheet({ g, pi, playWhy, onZoom, fix, onDraw, onClose }: { g: Game; pi: number; playWhy: (c: string) => string | null; onZoom: (c: string) => void; fix: boolean; onDraw: () => void; onClose: () => void }) {
  const p = g.players[pi]; const y0 = useRef<number | null>(null);
  return <div className="m-sheet hand" style={{ ['--pc' as string]: p.color }}>
    <div className="m-grip" onPointerDown={e => { y0.current = e.clientY; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); }} onPointerUp={e => { const dy = e.clientY - (y0.current ?? e.clientY); if (dy > 14 || Math.abs(dy) < 6) onClose(); }}><i /></div>
    <div className="m-hhead"><b>{p.name}'s hand</b><span>{p.hand.length}{p.hand.length > G.HAND_LIMIT ? ` · discard to ${G.HAND_LIMIT} at End` : ''}</span>{fix && <button onClick={onDraw}>Draw 1 (fix)</button>}</div>
    <div className="m-cards" tabIndex={0}>{p.hand.length === 0 && <p className="dim">No cards.</p>}
      {p.hand.map(c => { const w = playWhy(c); return <button key={c} className={`m-card ${w ? 'no' : ''}`} onClick={() => onZoom(c)} aria-label={G.cardDef(c).name}>
        <GearCard d={G.cardDef(c)} />{w ? <em>{w.length > 34 ? 'not now' : w}</em> : <em className="go">playable</em>}</button>; })}
    </div>
  </div>;
}

function PromptSheet({ g, p }: { g: Game; p: Exclude<Prompt, { k: 'cards' }> }) {
  const who = p.o.who; const col = who === null || who === undefined ? '#f4ead2' : g.players[who]?.color;
  return <div className="m-sheet prompt" style={{ ['--pc' as string]: col }} role="dialog" aria-label={p.o.title}>
    <div className="m-sbody">
      {who !== null && who !== undefined && <div className="pwho"><i />{g.players[who]?.name} decides</div>}
      <h3>{p.o.title}</h3>
      {p.k === 'choose' && <>{p.o.text && <p className="m-hint">{p.o.text}</p>}
        <div className="m-stack">{p.o.options.map((o, i) => <button key={i} className={`po ${o.kind ?? ''}`} disabled={o.disabled} onClick={() => p.resolve(o.value)}>{o.label}{o.hint && <small>{o.hint}</small>}</button>)}
          {p.o.cancel && <button className="po ghost" onClick={() => p.resolve(null)}>{p.o.cancel}</button>}</div></>}
      {p.k === 'pick' && <>
        <p className="m-hint">Tap a glowing model on the table, or pick here.</p>
        <div className="m-chips wide">{p.o.ids.map(id => { const m = g.models.find(x => x.id === id); return m ? <button key={id} className="po" style={{ ['--mc' as string]: g.players[m.owner].color }} onClick={() => p.resolve(id)}>🎯 {m.name}{p.o.note?.[id] ? <small>{p.o.note[id]}</small> : null}</button> : null; })}
          {p.o.note && Object.keys(p.o.note).filter(id => !p.o.ids.includes(id)).map(id => { const m = g.models.find(x => x.id === id); return m ? <button key={id} className="po" disabled>{m.name}<small>{p.o.note![id]}</small></button> : null; })}
        </div>
        {p.o.cancel && <button className="po ghost" onClick={() => p.resolve(null)}>{p.o.cancel}</button>}</>}
      {p.k === 'move' && <>
        <p className="m-hint">{p.o.place ? 'Tap the table where it goes.' : `Tap the table or drag ${g.models.find(m => m.id === p.o.modelId)?.name} — up to ${p.o.max}″.`} {p.o.path?.ignoreTerrain ? 'Clutter doesn\'t block; models do.' : p.o.place ? '' : 'Models and tall Clutter block the path.'}</p>
        {p.err && <p className="perr">⚠ {p.err}</p>}
        <button className="po ghost" onClick={() => p.resolve(null)}>Skip / cancel</button></>}
    </div>
  </div>;
}

function AttackSheet({ g, a }: { g: Game; a: AttackState }) {
  const v = a.v; const att = g.models.find(m => m.id === v.attId); const def = g.models.find(m => m.id === v.defId);
  const pc = (w: number | null | undefined) => (w === null || w === undefined ? '#f4ead2' : g.players[w]?.color ?? '#f4ead2');
  return <div className="m-sheet attack" style={{ ['--pc' as string]: att ? pc(att.owner) : '#fff' }}>
    <div className="m-sbody">
      <h3>{v.kind === 'ranged' ? '🎯' : '👊'} {v.title}</h3>
      <div className="vs"><b style={{ color: pc(att?.owner) }}>{att?.name}</b> → <b style={{ color: pc(def?.owner) }}>{def?.name}</b> <small>hit {v.skill}+ · crit {v.critLo === v.critHi ? v.critLo : `${v.critLo}–${v.critHi}`} · def {v.defValue}+</small></div>
      <div className="m-mods">{v.mods.map((m, i) => <span key={i}>{m}</span>)}</div>
      {v.atk && <div className="dice">{v.atk.map((d, i) => <Die key={i} v={d.auto ? 20 : d.v} res={(d.res || 'miss') as never} dim={d.removed} onClick={a.pickDie?.side === 'atk' && !d.removed ? () => a.resolve({ die: i }) : undefined} />)}</div>}
      {v.def && <div className="dice def">{v.def.map((d, i) => <Die key={i} v={d.v} res={(d.res || 'miss') as never} dim={d.removed} onClick={a.pickDie?.side === 'def' && !d.removed ? () => a.resolve({ die: i }) : undefined} />)}</div>}
      {v.note && <p className="note">{v.note}</p>}
      {v.result && <p className={`applied ${v.result.net > 0 ? 'hurt' : ''}`}>✓ {v.result.text}</p>}
      {a.pickDie && <p className="pick" style={{ color: pc(a.pickDie.who) }}>👉 {g.players[a.pickDie.who]?.name}: {a.pickDie.text}</p>}
      <div className="m-stack">{a.buttons.map((b, i) => <button key={i} className={`po ${b.kind ?? ''}`} style={b.who !== null && b.who !== undefined ? { ['--mc' as string]: pc(b.who) } : undefined} disabled={b.disabled} onClick={() => a.resolve(b.value)}>{b.label}{b.who !== null && b.who !== undefined && b.kind === 'react' ? <small>{g.players[b.who]?.name}</small> : null}</button>)}</div>
    </div>
  </div>;
}
void CLUTTER_INFO;
