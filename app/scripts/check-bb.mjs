// Verifies BB cards + Scrapper/Brute stats against the CURRENT rules text in rules-src/.
import fs from 'node:fs';
import { BOZZAS, CREW } from '../src/rules/bozzas.ts';
const rd = f => fs.readFileSync(new URL('../../rules-src/' + f, import.meta.url), 'utf8');
const norm = s => s.replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, '').trim();
const t = rd('FullRules.txt'); const st0 = t.indexOf('Bruiser Big Bozzas'); const sec = t.slice(st0, t.indexOf('Winning', st0));
let bad = 0; const miss = (m) => { bad++; console.log('DIFF', m); };
for (const b of BOZZAS) {
  const find = (nm, from = 0) => { const m = new RegExp('\\n\\s*' + nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\n').exec(sec.slice(from)); return m ? from + m.index : -1; };
  const i = find(b.name); if (i < 0) { miss(b.name + ' not in rules'); continue; }
  const n = sec.indexOf('\n ', i + 5 + b.name.length); // next card header begins with space+Name+\n (approx)
  let blk = sec.slice(i); const nxt = BOZZAS.map(o => find(o.name, i + 5)).filter(x => x > i); if (nxt.length) blk = sec.slice(i, Math.min(...nxt));
  const nb = norm(blk);
  const st = blk.match(/Skill (\d+)Blood (\d+)Spd (\d)"Atk (\d)Def (\d+)\/(\d+)/);
  if (!st || +st[1] !== b.skill || +st[2] !== b.blood || +st[3] !== b.speed || +st[4] !== b.atk || +st[5] !== b.def || +st[6] !== b.defCover) miss(`${b.name} stats ${st && st.slice(1).join('/')} vs sim ${[b.skill, b.blood, b.speed, b.atk, b.def, b.defCover]}`);
  for (const [k, v] of [['passive', b.passive], ['active', b.active], ['da', b.da], ['sig', b.sig]]) {
    if (!nb.includes(norm(v.name))) miss(`${b.name} ${k} name "${v.name}"`);
    if (!nb.includes(norm(v.text))) miss(`${b.name} ${k} text`);
  }
  if (!nb.includes(norm(b.sig.timing))) miss(`${b.name} sig timing`);
}
// Scrapper/Brute reference card
const s = rd('ScrapperBruteRefCard.txt');
for (const [k, c] of Object.entries(CREW)) {
  const sl = s.slice(s.indexOf(k === 'scrapper' ? 'SCRAPPER\n' : 'BRUTE\n'));
  const get = l => (sl.match(new RegExp(l + '\\n(\\d+)"?'))||[])[1];
  const sk = +get('SKILL'), bl = +get('BLOOD'), sp = +get('SPEED'), at = +get('ATK');
  const df = sl.match(/DEF\n(\d+)\/(\d+)/);
  if (sk !== c.skill || bl !== c.blood || sp !== c.speed || at !== c.atk || +df[1] !== c.def || +df[2] !== c.defCover) miss(`${k}: rules ${sk}/${bl}/${sp}/${at}/${df[1]}/${df[2]} vs sim ${c.skill}/${c.blood}/${c.speed}/${c.atk}/${c.def}/${c.defCover}`);
}
console.log(`BB cards checked: ${BOZZAS.length}; problems: ${bad}`);
process.exit(bad ? 1 : 0);
