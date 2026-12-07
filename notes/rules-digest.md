# Tavern Brawl v9.2 — rules digest (for the simulator)

Source: https://rohdyl.github.io/TavernBrawlTracker/ — FullRules.html, SetupGuide.html, QuickRef.html,
BBRefCard.html, ScrapperBruteRefCard.html (fetched 7 Dec 2026, copies in `../rules-src/`).
Card list in FullRules §10 is the source of truth for card text.

## Components
d20 per player · tape (≥10") · ~60 Blood tokens · ~15 Order tokens/player · 1 Command token (coin) per player per turn ·
Gear deck 72 cards · double-sided Big Bozza (BB) card + Signature card per BB · Scrapper & Brute ref cards · 3 Prize Tokens.
Table is the terrain: every object = **Clutter** (Scavenge) and **Cover** (+4 Def). Clutter ≥1" across. Models move
around Clutter taller than 1", climb over lower Clutter freely. Game = 4 turns or until a squad is fully KO'd.

## Squads
Exactly 1 BB (free) + 4 points: Scrapper 1pt, Brute 2pt (examples: 4 Scrappers / 2 Brutes / 1 Brute + 2 Scrappers).

| Model | Skill | Blood | Speed | Atk | Def (cover) | Bloodied at |
|---|---|---|---|---|---|---|
| Scrapper | 10 | 4 | 4" | 2 | 10 (14) | ≤2 |
| Brute | 14 | 7 | 3" | 3 | 6 (10) | ≤3 |
| BB | card | card | card | 2 | 10/14 (Bruiser 6/10) | half or below (flip card permanently) |

- **Brute – Heavy Hitter:** 2 Order Tokens, may activate twice per turn (one token each); a Command Token may activate it a 3rd time. No activation cap.
- **Brute – Thick-Skinned:** +1 defence die vs any attack landing ≥1 die (bonus die; stacks; Dart stops it).
- **Scrapper – Gang Up:** +1 attack die per friendly Scrapper within 4", max +2, primary Fist Fight only (not vs Tiny).

## Setup
1. Table ~36" × 30" (30–36" deep). 2. Each player takes an edge; deployment zone = within 6" of it.
3. 3 Prize Tokens on the centre line, ≥6" apart, ≥6" from each deployment zone (≥12" from each table edge).
4. Shuffle Gear deck, each player draws 5. 5. Both roll d20, highest = Turn 1 initiative (reroll ties).
6. Alternate placing models one at a time, initiative player first. Starting Blood: Scrapper 4, Brute 7, BB per card.

## Core concepts
- **Engaged:** within 1", base edge to base edge. All distances measured edge to edge.
- **LoS:** straight line; blocked by models and terrain taller than the model.
- **Cover:** within 1" of Clutter that lies between you and the attacker → Def +4 (Fist Fights and ranged).
- **Push:** directly away, stops at models / terrain >1" tall / table edge; never provokes Retaliation; Big Sal can't be pushed.

## Turn sequence (×4)
**Order Phase:** clear spent Order Tokens → gain 1 Order Token per model on table (Brutes 2; shared pool, but each model only
1 token activation/turn, Brute 2) → Command Token beside BB (if alive) → draw 1 Gear card per friendly model → Turn 2+: bid for
initiative ("Tip the Barman": bid one card face down or nothing; 10c < 20c < 50c < R1 < R2; highest wins; one bidder wins;
no bids = holder keeps; tie = player who did NOT have initiative last turn; bid cards discarded).
**Action Phase:** initiative player decides who activates first; alternate. Spend Order Token (or Command Token) → choose model →
park token beside it → activation. Pass when out of tokens / by choice; phase ends when both pass consecutively.
Command Token: is your slot in the alternation, any friendly model even if already activated; 1 CT activation per model per turn
(Colonel exception); lost forever if BB KO'd.
**End Phase:** 1. Prize claims: unengaged model within 1" of a Prize (to token edge) claims it, +3, token removed; one model may
claim several; simultaneous; engaged never claim; both players unengaged within 1" = contested, nobody claims.
2. Turn 4 → game ends, score. 3. Discard down to 7 (hand limit only enforced here).

## Activation
Sequence: 1) spend token, choose model + option 2) Move 3) Action 4) Scavenge if touching Clutter. One buff/Free card any time in
2–3; Desperate Acts at printed timing; Reactions may interrupt.
Options: **Move & Act** (move ≤ Speed, then ONE Action: Fist Fight an engaged enemy / 1 Order card / BB Active; provokes Retaliation
if it starts within 1" and leaves 1") · **Stand Your Ground** (no move → Fist Fight; Scrapper +1 atk die; Brute +1 def die until its
next activation starts) · **Leg It** (move ≤ Speed twice, any directions, no Action; buff + DAs OK; Retaliation per move leaving 1")
· **Shove Through** (≤ Speed straight line, path can't cross model / terrain >1", no Action, no Retaliation; only Greasy Floor stops it).
**Scavenge:** each model once per turn, touching Clutter: draw 2, keep 1. Not an Action.

## Fist Fight (must be engaged)
1. Attack: roll Atk dice (+bonuses). Each die: = Skill → **Crit** (2 dmg, only a Crit Block stops it); 2..Skill → **Hit** (1);
   natural 1 → miss (and > Skill → miss).
   Defensive Reactions (Pocket Sand – defender picks die to remove, Trash Can Lid, Dig In, Whoops!) after attack roll, before defence.
2. Defence: 1 die per landed attack die + bonus dice. = Def → **Crit Block** (stops 2: cancels a Crit or two Hits);
   2..Def → **Block** (stops 1 Hit, can't touch a Crit); nat 1 → fail.
3. Resolve: assign blocks to defender's advantage; can't block more than dealt; defender loses net Blood. 0 Blood = KO, removed.
- Free Fist Fight (Retaliation, reactions, Running Start…): Atk + passives only; no Gang Up, SYG, buffs, Come On Then!; defender still gets Cover and Thick-Skinned.
- Retaliation: starting a move within 1" that leaves 1", or playing a ranged card while engaged → every engaged enemy makes a free FF first; provoker KO'd = action cancelled + remaining retaliations cancel; no chaining.
- Ranged only via Gear cards (LoS, dice printed on card); can't target an enemy you're engaged with.

## Blood, Bloodied, Desperate Acts
Bloodied (≤ half) unlocks enhanced DAs and 2 DAs per activation. DAs cost blood (min 1), never take you below 1; one per activation
(two if Bloodied), incl. ones used as reactions.
- Get Out of My Way (1, Reaction): move 3", no Retaliation, any activation. Bloodied: 5", may ignore enemy models.
- Come On Then! (1, Free): next FF this activation +2 atk dice (not free FFs). Bloodied: also crit on Skill or Skill−1, ignore cover.
- Dig In (1, Reaction): after attack roll, +2 def dice. Bloodied: +3.

## Gear deck — 72 cards, 33 types
Common 37 (7×3, 8×2) · Uncommon 21 (10×2, 1×1) · Rare 8 (4×2) · Special 6 (3×2). Types: Order (your Action), Reaction, Free/Buff
(one per activation), Special (timing printed). Archetype bonuses (🍺 Barfly 👊 Bruiser 🤜 Mob Boss 🃏 Grifter) need matching BB alive.
Deck out → shuffle discard. Full card text is encoded in `app/src/rules/gear.ts`.

## Big Bozzas (10)
Bruisers: Big Sal, Mad Maggie, Brickhouse Barry · Barflies: Barmaid Bessie, Lucky Lenny, One-Eyed McGee · Mob Bosses: The Colonel,
Mother Malone, Tiny · Grifter: Slick Vince. Each: Passive, Active (= your Action), Desperate Act (usually 2 blood / Bloodied 1),
Signature (once per turn at printed timing). Full text in `app/src/rules/bozzas.ts`.

## Winning
Prize 3 · enemy BB KO 3 · Brute KO 2 · Scrapper KO 1 (KO points always go to the opponent, whatever the cause).
Wipe out the enemy squad = immediate win (both wiped at once → score + tiebreak). After Turn 4 most points wins.
Tiebreak: BB alive → more BB blood → draw. Concurrent triggers: initiative player chooses order.
