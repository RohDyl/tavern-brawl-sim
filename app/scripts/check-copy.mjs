// Verifies the sim's Gear deck against the CURRENT rules text (rules-src/FullRules.txt).
// Usage: node scripts/check-copy.mjs   (run after refreshing rules-src from the live site)
import fs from 'node:fs';
const txt = fs.readFileSync(new URL('../../rules-src/FullRules.txt', import.meta.url), 'utf8');
const src = fs.readFileSync(new URL('../src/rules/gear.ts', import.meta.url), 'utf8');
const sec = txt.slice(txt.indexOf('Common Cards'), txt.indexOf('Big Bozzas & Archetypes'));
const lines = sec.split('\n');
const rules = [];
for (let i = 0; i < lines.length; i++) {
  const m = lines[i].match(/^\s+(?:[^\wA-Za-z]+\s)?([A-Z][A-Za-z!' ]+?)(Order|Free|Reaction|Special)\s*$/);
  if (!m) continue;
  let body = [], j = i + 1;
  while (j < lines.length && !/^(Common|Uncommon|Rare|Special) ×\d+Tip:/.test(lines[j])) body.push(lines[j++]);
  const meta = lines[j].match(/^(\w+) ×(\d+)Tip: (\S+)/);
  rules.push({ name: m[1].trim(), type: m[2], rarity: meta[1], count: +meta[2], tip: meta[3], body: body.join(' ').trim() });
}
const gear = [...src.matchAll(/\{ id: '([^']+)', name: '([^']+)', type: '(\w+)', rarity: '(\w+)', count: (\d+), tip: '(\w+)', text: ('(?:[^'\\]|\\.)*')(?:, bonus: ('(?:[^'\\]|\\.)*'))? \}/g)]
  .map(m => ({ id: m[1], name: m[2], type: m[3], rarity: m[4], count: +m[5], tip: m[6], text: eval(m[7]), bonus: m[8] ? eval(m[8]) : '' }));
const norm = s => s.replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
let bad = 0;
for (const r of rules) {
  const g = gear.find(x => x.name === r.name);
  if (!g) { console.log('MISSING in sim:', r.name); bad++; continue; }
  const full = norm(g.text + (g.bonus ? g.bonus : ''));
  const rb = norm(r.body).replace(/"[^"]*"$/, m => (r.type === 'Special' ? '' : m));
  const issues = [];
  if (g.type !== r.type) issues.push(`type ${g.type}≠${r.type}`);
  if (g.rarity !== r.rarity) issues.push(`rarity`);
  if (g.count !== r.count) issues.push(`count ${g.count}≠${r.count}`);
  if (g.tip !== r.tip) issues.push(`tip ${g.tip}≠${r.tip}`);
  const a = full.replace(/\s/g, ''), b = rb.replace(/\s/g, '');
  if (r.type !== 'Special' && a !== b) issues.push(`text\n   sim:  ${full}\n   rule: ${rb}`);
  if (r.type === 'Special' && !b.startsWith(norm(g.text).replace(/\s/g, '').slice(0, 40))) issues.push('special text');
  if (issues.length) { bad++; console.log('DIFF', r.name, issues.join('; ')); }
}
for (const g of gear) if (!rules.find(r => r.name === g.name)) { console.log('EXTRA in sim:', g.name); bad++; }
const total = gear.reduce((n, g) => n + g.count, 0);
console.log(`rules cards: ${rules.length}, sim cards: ${gear.length}, deck size ${total}, problems: ${bad}`);
process.exit(bad ? 1 : 0);
