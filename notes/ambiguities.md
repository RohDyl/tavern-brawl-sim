# Ambiguities / gaps found while building the sim (v9.2)

Plain-language list. The sim's provisional choice is in *italics*.

## Not defined by the rules
1. **3–4 players.** Every page is written for 2 players ("both roll", "both pass", "the opponent"). Nothing on deployment, prize
   count, initiative ties, alternation order or who scores a KO with 3–4 players.
   *Sim (all marked PROVISIONAL in-app): same 36×30 table; P1 bottom edge, P2 top edge, P3 left edge, P4 right edge. With 3–4 players
   the 6" corner squares are shared ground: long-edge zones are trimmed to start 6" in from the corners, short-edge zones run the
   middle 18". Still 3 Prizes on the centre line at 12/18/24". Alternation runs in seat order from the initiative player. Phase
   ends when every player passes in a row. Initiative tie among several players → the first tied player after last turn's holder in
   seat order. KO points go to the attacking/active player. Last squad standing wins immediately.*
2. **Base sizes.** Rules use meeples or minis and only say "measure edge to edge". *Sim: Scrapper 25 mm (≈1") base, Brute and BB 32 mm
   (≈1.25").*
3. **Prize Token size.** Not given. *Sim: 1" diameter.*
4. **How much Clutter, and where.** Rules: "objects on the table count as Clutter", each ≥1" across. No count, spacing or keep-out
   rules, and nothing says deployment zones must stay clear. *Sim's "Shuffle the table" (house choices): 8/10/12 pieces for 2/3/4
   players (at 4 players objects are drawn at 95% size so they fit around four zones; if a drawn object can't fit legally a smaller
   one is swapped in); none inside a deployment zone; at least 1.5" gap between pieces (so a 1" base fits through);
   at least 1.5" from prize tokens; fully on the table. Seeded so a layout can be replayed.*
5. **Clutter height.** Taller than 1" blocks movement and LoS; lower can be climbed. Real objects vary. *Sim tags each object: tall
   (pint, bottle standing, shaker, candle, bowl) or low (coaster, ashtray, darts, cards).* The spilt-drink puddle, towel and ring stains
   are decoration only, not Clutter.
6. **Prize placement "at least 6" apart / at least 12" from each table edge".** If "each table edge" includes the short side edges on a
   36" table, the only legal spots are 12", 18", 24". *Sim always uses 12/18/24 (legal under either reading).*
7. **"Spend 4 points".** Reads as exactly 4. *Sim offers the three 4-point combos only.*

## Wording that could be read two ways
8. **Bloodied threshold for odd Blood on a BB** ("half or below"): Maggie/Lenny/Vince 5 → 2.5. Brute 7 → "3 or fewer" suggests round
   down. *Sim: Bloodied at floor(max/2) or less (5 → 2, 7 → 3).*
9. **BB "double-sided" card.** The site publishes one face per BB; Bloodied versions only appear as "Bloodied:" clauses (mostly on the
   Desperate Act). *Sim's flipped side shows the same card with the Bloodied clauses/costs emphasised.*
10. **Attack die above Skill** — rules define =Skill crit, 2..Skill hit, nat 1 miss; a roll above Skill being a miss is implied, not
    stated. *Sim: miss.* Same for defence above Def.
11. **Crit Block vs one Hit**: "stops 2 damage" — if only 1 Hit is left it stops just that 1 (can't block more than dealt).
12. **Cheap Shot "one above" Skill** makes Skill+1 a Crit even though Skill+1 would otherwise miss. *Sim: counts as Crit.*
13. **Movement measurement.** "All distances measured edge to edge" — for a move, the sim measures how far the base's centre travels
    (same thing as any point on the base). Range rings are drawn on that basis.
14. **Leg It / path measuring.** "Move up to Speed twice. Each move may go a different direction." *Sim (v0.3): each of the two moves has its own Speed allowance; a move is measured as the total of the straight drags you make (so several small drags cannot add up to more than Speed). The second move starts automatically when the first is used up, or press "Done with move 1". Move & Act = one Speed allowance (up to), Shove Through = one straight drag of up to Speed. The move ring shrinks to what is left. Free move stays as a labelled manual override for pushes / card moves. Paths are not checked against crossing models or tall Clutter (Shove Through's "path can't cross" is on the player).*
15. **Bid ties when nobody held initiative before** (Turn 2 always has a holder, so fine for 2p) — only matters in 3–4p (see 1).
16. **Healed BB**: card flips "permanently" when Bloodied; *sim keeps it flipped even if healed above half.*
17. **Player count 3–4 in general** — Dyl says the game supports 2–4, but nothing on the live site covers it (checked FullRules,
    SetupGuide, QuickRef, both ref-card pages and the Tracker page). Everything 3–4p in the sim is a placeholder until the rules say.
18. **Order Phase draw at Turn 1 / hand limit.** FullRules (Turn Structure → Drawing & Hand Limit): "Hand limit: 7. You may hold more than 7 cards until the End Phase, then discard down to 7" and End Phase step 3 "Discard down to 7 cards"; the Tuning Dials page says "Don't cap the Order-Phase draw". So there is NO cap on drawing; the opening hand is 5 and the Turn 1 Order Phase still draws 1 per model, so a 5-model crew starts Turn 1 holding up to 10. *Sim (v0.3): drawing is uncapped; at the End Phase (turns 1–3) each player over 7 must discard down — the next turn cannot start until they have (forced picker). After Turn 4 the game ends at End Phase step 2, before the discard step, so no discard is forced.* Unclear only whether the Turn-1 10-card start is intended; it follows the text literally.
19. **Prize claim by a model touching two tokens / contested between 3+ players** — "both players" wording; *sim: contested if more
    than one side has an unengaged model in range.*

## Card art (cards.pdf) vs current rules — added with the real-card build
Full table: `notes/card-copy-diff.md`. The sim always shows the RULES text (FullRules v9.2); the PDF is used only for artwork.
20. **Art for the 8 cards the PDF left blank** (Knuckle Down, Hold the Line, Last Stand, Cheap Shot, Closing Time, The Bouncer, Daily Special, Cut Off) was supplied separately as PNGs; all 33 cards now have art. Missing art still falls back to an "art to come" panel.
21. **PDF types disagree with the rules on 5 cards**: Broken Bottle and Rally the Crew (PDF Order, rules Free); Duck!, He Started It!, Trash Can Lid (PDF Order, rules Reaction). Sim follows the rules.
22. **Bar Tab: PDF says the target loses 2 blood, rules say 3.** Sim uses 3. Other effect differences: Dart (PDF: defender rolls 1 defence die; rules: ignores cover + no bonus defence dice, incl. Thick-Skinned), Ashtray (PDF: enemies only; rules: every other model), He Started It! (PDF reads as the target rolling; rules: a friendly model within 6"), Bar Stool (PDF Brute or Bruiser; rules Brute only unless your BB is a Bruiser), Greasy Floor (PDF mentions "Rush", which is not in the rules), Right Shoe PDF text is a copy of Left Shoe's.
23. **Print counts on the PDF (3 per Common, 2 per Uncommon/Rare) differ from deck counts** (Cue Ball, Bar Tray, Get Him Lads, shoes, Whoops ×2; Last Orders ×1). Sim uses the rules counts (72-card deck).
24. **BBRefCard vs FullRules**: Mother Malone's signature differs only by parentheses around "(Free Fist Fights — no Gang Up.)". No rules difference.

## v0.4 rules engine (deploy 2): literal readings the sim picked

25. **Path checks.** "Models move around Clutter taller than 1″ and may climb over lower Clutter freely"; Bloodied GOOMW may "ignore enemy models"; Flying Drunk "ignores terrain, not models". *Sim: each drag is a straight segment; it stops at base contact with any other model or tall Clutter (low Clutter is ignored). To go around, make several shorter drags (they still add up against Speed). Flying Drunk ignores Clutter only; Bloodied GOOMW passes enemies only.* Bessie (Knows Every Corner) ignores Clutter for movement.
26. **Line of sight.** "Straight line, blocked by models and terrain taller than the model." *Sim: a centre-to-centre line, blocked by any other base or tall Clutter it crosses.* (Edge-to-edge or "any part of the base" readings would be more generous.) Range is base edge to base edge.
27. **Ranged attacks use only the printed dice.** *Sim: no attack bonuses (Knuckle Down, Come On Then!, Gang Up, SYG, Mother's Wrath…) apply to ranged; Last Warning (−1 die) does apply, minimum 1.*
28. **Free Fist Fights** ("Atk dice plus passives only; no Gang Up, SYG, buff cards or CoT"). *Sim: passives (The More It Hurts, Low Tactics, Malone's Skill 13) and turn-long non-card effects (Mother's Wrath, Last Orders) apply; buff-card bonuses and "next FF" effects don't.*
29. **Two saves at once** (Last Stand + Won't Stay Down): BBRef says the owner picks. *Sim: uses Last Stand first, keeping Won't Stay Down.* Use 🛠 Fix to swap if you'd rather.
30. **Barry Thick Skull reroll** — which die? *Sim: rerolls the attacker's best die.*
31. **Cheap Shot Grifter bonus** ("on a Crit, the target loses 1 extra") — *sim: +1 if any Crit lands.*
32. **Pickled Egg Jar Barfly bonus** ("if in cover") — *sim: the thrower is in cover relative to the target.*
33. **Ashtray splash** — "every other model within 2″ of the target (friend or foe)" — *sim: includes the thrower if within 2″.*
34. **Cue Ball "until your next turn"** — *sim: lasts until the End Phase of this turn.*
35. **Low Tactics (McGee)** — *sim: Fist Fights only.*
36. **You're In My Seat / Sucker Punch** fire "before it finishes moving". *Sim: checked when a move ends within 1″ having started further away; on a Barry hit the mover's remaining movement is spent.* Applies to activation moves and to card/ability moves.
37. **Fall In** ("activates for free") — an activation is already running. *Sim: grants a free activation for that model, taken on your next go without a token.*
38. **Actives need Move & Act.** "ONE Action (Fist Fight / Order card / BB Active)" is listed under Move & Act; *sim: Stand Your Ground allows only its Fist Fight.* Signatures with Order timing (Flanking Manoeuvre) use the Action.
39. **Bar Tab** counts as a ranged card (Retaliation if engaged) but has no roll: *sim: Duck!/Pocket Sand etc. aren't offered against it.*
40. **Shoes / Flying Drunk mover.** Shoes move the activating model; Flying Drunk moves any of your models (not Big Sal — Dead Weight). Left Shoe's Barfly draw applies only when Left Shoe is the card played.
41. **Greasy Floor Barfly bonus** ("if in cover, move 2″ free") — *sim: one of the Greasy Floor player's models in cover from the activating enemy may move 2″.*
42. **Get Out of My Way prompt.** Because GOOMW is legal in any activation, the defender is asked before every attack ("No reaction" to skip).
