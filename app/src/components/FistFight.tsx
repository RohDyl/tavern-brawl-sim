import { useEffect, useMemo, useRef, useState } from 'react';
import type { Game, Model } from '../game';
import { stats, gangUp, inCover, isBloodied, edgeDist } from '../game';
import { classifyAttack, classifyDefence, resolve, type AtkResult, type DefResult } from '../combat';
import { d20 } from '../rng';
import { CLUTTER_INFO } from '../table';

export interface FFOutcome { net: number; lines: string[]; attackerCost: number; defenderCost: number; }
interface Props { g: Game; attacker: Model; defender: Model; free: boolean; primary: boolean; onApply: (o: FFOutcome) => void; onClose: () => void; }

export function Die({ v, res, onClick, dim }: { v: number; res: AtkResult | DefResult; onClick?: () => void; dim?: boolean }) {
  const cls = res === 'crit' || res === 'critblock' ? 'crit' : res === 'hit' || res === 'block' ? 'hit' : 'miss';
  return <button className={`die ${cls} ${dim ? 'dim' : ''}`} onClick={onClick} title={res}>
    <svg viewBox="-12 -12 24 24"><polygon points="0,-11 9.5,-5.5 9.5,5.5 0,11 -9.5,5.5 -9.5,-5.5" /><polygon points="0,-6.5 5.6,3.3 -5.6,3.3" className="facet" /></svg>
    <span>{v}</span></button>;
}

export default function FistFight({ g, attacker, defender, free: free0, primary, onApply, onClose }: Props) {
  const A = stats(attacker), D = stats(defender);
  const [free, setFree] = useState(free0);
  // passives (apply even to free Fist Fights)
  const malone = g.models.find(m => !m.ko && m.owner === attacker.owner && m.kind === 'bb' && m.short === 'malone');
  const maloneSkill = attacker.kind === 'scrapper' && malone && edgeDist(attacker, malone) <= 4;
  const skill = maloneSkill ? 13 : A.skill;
  const maggie = attacker.kind === 'bb' && attacker.short === 'maggie' ? Math.min(2, Math.floor((attacker.maxBlood - attacker.blood) / 2)) : 0;
  const mcgee = attacker.kind === 'bb' && attacker.short === 'mcgee' && defender.blood < defender.maxBlood ? 1 : 0;
  const gang = gangUp(g, attacker, defender);
  const act = g.activation;
  const sygAtk = act?.modelId === attacker.id && act.option === 'syg' && attacker.kind === 'scrapper' ? 1 : 0;
  const coverPiece = useMemo(() => inCover(g, attacker, defender), [g, attacker, defender]);
  const [cover, setCover] = useState(!!coverPiece);
  const [buff, setBuff] = useState(0);
  const [cot, setCot] = useState(false);
  const [critMode, setCritMode] = useState<'normal' | 'cheap' | 'cotb'>('normal');
  const [adjAtk, setAdjAtk] = useState(0);
  const [atk, setAtk] = useState<{ v: number; removed: boolean }[] | null>(null);
  const [mode, setMode] = useState<'none' | 'remove' | 'reroll'>('none');
  const [defBonus, setDefBonus] = useState(0);
  const [digIn, setDigIn] = useState(false);
  const [def, setDef] = useState<number[] | null>(null);
  const [whoops, setWhoops] = useState(false);
  const [dmgAdj] = useState(0);
  const atkBloodied = isBloodied(attacker), defBloodied = isBloodied(defender);
  const ignoreCover = cot && atkBloodied && !free;
  const defValue = cover && !ignoreCover ? D.defCover : D.def;
  const [critLo, critHi] = critMode === 'cheap' ? [skill - 1, skill + 1] : (critMode === 'cotb' || (cot && atkBloodied && !free)) ? [skill - 1, skill] : [skill, skill];
  const nDice = Math.max(1, A.atk + maggie + mcgee + (free ? 0 : gang + sygAtk + buff + (cot ? 2 : 0)) + adjAtk);
  const atkRes = atk?.map(d => (d.removed ? 'miss' : classifyAttack(d.v, skill, critLo, critHi))) as AtkResult[] | undefined;
  const landed = atkRes ? atkRes.filter(r => r !== 'miss').length : 0;
  const thick = defender.kind === 'brute' && landed > 0 ? 1 : 0;
  const sygDef = defender.sygDef ? 1 : 0;
  const digDice = digIn ? (defBloodied ? 3 : 2) : 0;
  const nDef = landed + thick + sygDef + defBonus + digDice;
  const defRes = def?.map(v => classifyDefence(v, defValue));
  const R = atkRes && (defRes || landed === 0 || whoops) ? resolve(whoops ? [] : atkRes, defRes ?? []) : null;
  const net = R ? Math.max(0, R.net + dmgAdj) : 0;

  const rollAtk = () => setAtk(Array.from({ length: nDice }, () => ({ v: d20(), removed: false })));
  const clickAtk = (i: number) => { if (!atk || def) return; if (mode === 'remove') { const live = atk.filter(d => !d.removed).length; if (live <= 1) return; setAtk(atk.map((d, k) => k === i ? { ...d, removed: true } : d)); setMode('none'); } else if (mode === 'reroll') { setAtk(atk.map((d, k) => k === i ? { ...d, v: d20() } : d)); setMode('none'); } };
  const clickDef = (i: number) => { if (!def || mode !== 'reroll') return; setDef(def.map((v, k) => k === i ? d20() : v)); setMode('none'); };
  const apply = () => {
    const lines = [`👊 ${attacker.name} ${free ? 'free ' : ''}Fist Fights ${defender.name}: ${nDice} dice vs Skill ${skill}${critLo !== critHi ? ` (crit ${critLo}–${critHi})` : ''} → [${atk!.map((d, i) => `${d.removed ? '~' : ''}${d.v}${atkRes![i] === 'crit' ? '!' : ''}`).join(' ')}]`];
    if (whoops) lines.push(`Whoops! — the attack misses.`);
    else if (def) lines.push(`🛡 ${defender.name} rolls ${def.length} defence vs Def ${defValue}${cover && !ignoreCover ? ' (cover)' : ''} → [${def.join(' ')}]`);
    lines.push(`Result: ${R!.crits} crit, ${R!.hits} hit, ${R!.critBlocks} crit block, ${R!.blocks} block → ${net} damage.`);
    onApply({ net, lines, attackerCost: cot && !free ? 1 : 0, defenderCost: digIn ? 1 : 0 });
  };
  // automatic bookkeeping: as soon as the dice are final (nothing landed, or the defence is rolled) the damage goes straight to Blood
  const [applied, setApplied] = useState<{ net: number } | null>(null);
  const done = useRef(false);
  useEffect(() => { if (R && !done.current) { done.current = true; setApplied({ net }); apply(); } });
  const resLabel = (r: string) => ({ crit: 'CRIT', hit: 'HIT', miss: 'MISS', critblock: 'CRIT BLOCK', block: 'BLOCK', fail: 'FAIL' } as Record<string, string>)[r];

  return <div className="ff">
    <div className="ff-head"><h3>Fist Fight</h3><button className="x" onClick={onClose}>✕</button></div>
    <div className="ff-vs">
      <div className="ff-side" style={{ borderColor: g.players[attacker.owner].color }}><b>{attacker.name}</b><small>Skill {skill}{maloneSkill ? ' (Mam)' : ''} · Atk {A.atk}</small></div>
      <div className="ff-v">VS</div>
      <div className="ff-side" style={{ borderColor: g.players[defender.owner].color }}><b>{defender.name}</b><small>Def {defValue}{cover && !ignoreCover ? ' in cover' : ''} · Blood {defender.blood}</small></div>
    </div>
    {!atk && <div className="ff-cfg">
      <label className="chk"><input type="checkbox" checked={free} onChange={e => setFree(e.target.checked)} /> Free Fist Fight <small>(Retaliation / reaction: Atk + passives only)</small></label>
      <div className="mods">
        <span>Base {A.atk}</span>
        {maggie > 0 && <span>+{maggie} The More It Hurts</span>}
        {mcgee > 0 && <span>+1 Low Tactics</span>}
        {!free && gang > 0 && <span>+{gang} Gang Up</span>}
        {!free && sygAtk > 0 && <span>+1 Stand Your Ground</span>}
        {defender.kind === 'bb' && defender.short === 'tiny' && attacker.kind === 'scrapper' && <span className="warn">No Gang Up vs Tiny</span>}
        {!primary && !free && <span className="warn">Not the primary FF? untick Gang Up by using “Free”</span>}
      </div>
      {!free && <>
        <div className="row"><span>Buff card dice</span><Stepper v={buff} set={setBuff} min={0} max={4} /><small>Broken Bottle / Knuckle Down / Get Him Lads / Closing Time…</small></div>
        <label className="chk"><input type="checkbox" checked={cot} disabled={attacker.blood <= 1} onChange={e => setCot(e.target.checked)} /> Come On Then! <small>(1 blood: +2 dice{atkBloodied ? ', crit on Skill−1, ignore cover' : ''})</small></label>
        <div className="row"><span>Crit range</span>
          <select value={critMode} onChange={e => setCritMode(e.target.value as 'normal')}><option value="normal">Exactly Skill</option><option value="cheap">Cheap Shot (Skill ±1)</option><option value="cotb">Skill or one below</option></select></div>
      </>}
      <div className="row"><span>Other ± dice</span><Stepper v={adjAtk} set={setAdjAtk} min={-4} max={4} /><small>Last Warning, Mother's Wrath…</small></div>
      <label className="chk"><input type="checkbox" checked={cover} onChange={e => setCover(e.target.checked)} /> Defender in Cover (+4 Def) {coverPiece ? <small>auto: behind {CLUTTER_INFO[coverPiece.kind].name.toLowerCase()}</small> : <small>auto: no</small>}</label>
      <button className="big" onClick={rollAtk}>Roll {nDice} attack {nDice === 1 ? 'die' : 'dice'} 🎲</button>
    </div>}
    {atk && <div className="ff-roll">
      <div className="lbl">Attack · ≤{skill} hit · {critLo === critHi ? `=${skill}` : `${critLo}–${critHi}`} crit · 1 miss</div>
      <div className="dice">{atk.map((d, i) => <div key={i} className="dwrap"><Die v={d.v} res={atkRes![i]} dim={d.removed} onClick={() => clickAtk(i)} /><small>{d.removed ? 'REMOVED' : resLabel(atkRes![i])}</small></div>)}</div>
      {!def && !whoops && <div className="react">
        <div className="lbl">Defensive reactions — after the attack roll, before defence dice</div>
        <div className="btns">
          <button className={mode === 'remove' ? 'on' : ''} onClick={() => setMode(mode === 'remove' ? 'none' : 'remove')}>Pocket Sand: tap a die</button>
          <button className={mode === 'reroll' ? 'on' : ''} onClick={() => setMode(mode === 'reroll' ? 'none' : 'reroll')}>Reroll a die</button>
          <button onClick={() => setWhoops(true)}>Whoops! (now out of reach)</button>
        </div>
        <label className="chk"><input type="checkbox" checked={digIn} disabled={defender.blood <= 1} onChange={e => setDigIn(e.target.checked)} /> Dig In <small>(1 blood: +{defBloodied ? 3 : 2} def dice)</small></label>
        <div className="row"><span>Bonus def dice</span><Stepper v={defBonus} set={setDefBonus} min={0} max={6} /><small>Trash Can Lid, Hold the Line, Bar Tray…</small></div>
        <div className="mods"><span>{landed} landed</span>{thick > 0 && <span>+1 Thick-Skinned</span>}{sygDef > 0 && <span>+1 Stand Your Ground</span>}{digDice > 0 && <span>+{digDice} Dig In</span>}{defBonus > 0 && <span>+{defBonus} cards</span>}</div>
        {landed > 0 && !applied ? <button className="big" onClick={() => setDef(Array.from({ length: nDef }, () => d20()))}>Roll {nDef} defence {nDef === 1 ? 'die' : 'dice'} 🛡</button> : <div className="note">Nothing landed — no defence needed.</div>}
      </div>}
      {def && <>
        <div className="lbl">Defence · ≤{defValue} block · ={defValue} crit block · 1 fail {mode === 'reroll' && <b> — tap a die to reroll</b>}</div>
        <div className="dice">{def.map((v, i) => <div key={i} className="dwrap"><Die v={v} res={defRes![i]} onClick={() => clickDef(i)} /><small>{resLabel(defRes![i])}</small></div>)}</div>
        <div className="btns" hidden={!!applied}><button className={mode === 'reroll' ? 'on' : ''} onClick={() => setMode(mode === 'reroll' ? 'none' : 'reroll')}>Reroll a die</button></div>
      </>}
      {R && <div className="ff-result">
        <div className="tally">
          <span className="t-crit">{R.crits}× CRIT</span><span className="t-hit">{R.hits}× HIT</span><span>= {R.raw} raw</span>
          <span className="t-cb">−{R.blockedByCrit} crit blocks</span><span className="t-b">−{R.blockedByBlocks} blocks</span>
        </div>
        <div className="dmg"><span className="n">{net}</span><span>{net === 0 ? 'PERFECT PARRY' : net === 1 ? 'BLOOD LOST' : 'BLOOD LOST'}</span></div>
        <div className="applied">✓ {net === 0 ? `${defender.name} takes no damage.` : `${defender.name} loses ${net} blood — applied automatically.`}</div>
        <button className="big" onClick={onClose}>Done</button>
      </div>}
    </div>}
  </div>;
}
export function Stepper({ v, set, min, max }: { v: number; set: (n: number) => void; min: number; max: number }) {
  return <span className="stepper"><button onClick={() => set(Math.max(min, v - 1))}>−</button><b>{v}</b><button onClick={() => set(Math.min(max, v + 1))}>+</button></span>;
}
