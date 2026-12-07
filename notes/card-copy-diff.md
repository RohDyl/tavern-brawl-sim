# Card copy diff — PDF art vs CURRENT rules (v9.2)

Source of truth: the live rules at https://rohdyl.github.io/TavernBrawlTracker/ (FullRules, QuickRef, BBRefCard, ScrapperBruteRefCard), re-fetched 2026-12-07. All four are byte-identical to the copies in `rules-src/` and to `/workspace/tbt-src` (HEAD 4101b6f 'Update Tavern Brawl to v9.2', 2026-11-26; `git pull` = already up to date). PDF = `ref/cards/cards.pdf`.

## Verification of the sim

- `node app/scripts/check-copy.mjs`: all 33 Gear cards in `app/src/rules/gear.ts` match FullRules on name, type, rarity, count, tip, text and bonus. Deck = 72. 0 problems.
- `node app/scripts/check-bb.mjs`: all 10 BB cards (stats, Passive, Active, Desperate Act incl. costs, Signature + timing) and the Scrapper/Brute stat lines match FullRules / ScrapperBruteRefCard. 0 problems.
- BBRefCard has the same text for every BB except Mother Malone's signature: BBRefCard ends "Free Fist Fights — no Gang Up.", FullRules "(Free Fist Fights — no Gang Up.)" — parentheses only, no rules difference.
- The sim shows the rules text on every card, never the PDF text. The PDF is used for artwork only.

## Summary of PDF differences

- 25 of 33 Gear cards are on the PDF. **8 are NOT on it**: Knuckle Down, Hold the Line, Last Stand, Cheap Shot, Closing Time, The Bouncer, Daily Special, Cut Off. The sim draws a framed 'art to come' card for these.
- Every PDF card exists in the rules (name variants only: 8 Ball = Cue Ball, Pickled Eggs = Pickled Egg Jar).
- **Type differs** on 5 cards: Broken Bottle, Rally the Crew (PDF Order, rules Free); Duck!, He Started It!, Trash Can Lid (PDF Order, rules Reaction).
- **Cost (tip coin)**: all 25 PDF coins match the rules tips.
- **Numbers/effects that differ**: Bar Tab (2 vs 3 blood), Ashtray (enemies only vs every other model), Dart (ignores cover vs no bonus defence dice), He Started It! (who rolls), Bar Stool (Brute only vs Brute/Bruiser), Greasy Floor (Rush), Lucky Shoe (scope), Pocket Sand (who chooses), Right Shoe (paste error), Broken Bottle (bonus condition), Whoops, Bar Tray (timing).
- **Print counts** on the sheet are 3 for each Common and 2 for each Uncommon/Rare, vs deck ×2 (Cue Ball, Bar Tray, Get Him Lads, Left/Right Shoe, Whoops) and ×1 (Last Orders). The sheet is probably a print layout; the sim uses the rules counts.
- Wording: PDF says 'starting Grit' where rules say 'max Blood'.

**Ambiguity flag:** Dyl says the copy changed since the art, so I treated the rules as the newer text and invented nothing. If a PDF line is actually the intended copy (e.g. Bar Tab 2 vs 3 blood, Dart's 1 defence die), the rules page would need updating — I did not guess.

## Card by card

| Card | PDF type | Rules type | PDF coin | Rules coin | PDF print × | Rules × | Difference |
|---|---|---|---|---|---|---|---|
| Cue Ball | Order | Order | 20c | 20c | 3 | 2 | Name "8 Ball" on the PDF vs "Cue Ball". Text matches in substance. PDF sheet prints 3 copies vs ×2 in the deck. |
| Pickled Egg Jar | Order | Order | 20c | 20c | 3 | 3 | Name "Pickled Eggs" vs "Pickled Egg Jar". Text matches in substance. |
| Pool Cue | Order | Order | 10c | 10c | 3 | 3 | Wording only ("the target", "in any direction"; rules: "push target 2\""). |
| Broken Bottle | Order | Free Action | 20c | 20c | 3 | 3 | TYPE differs (Order vs Free). PDF: "your NEXT Fist Fight", bonus "2 dice instead of 1" with no Bruiser condition; rules: "a Fist Fight this activation", bonus needs Bruiser (Scrappers add 2). |
| Pocket Sand | Reaction | Reaction | 20c | 20c | 3 | 3 | Timing/choice differs: PDF "Play when targeted. Attacker removes 1 die"; rules: after attack dice are rolled, the DEFENDER chooses 1 attack die to remove. |
| Greasy Floor | Reaction | Reaction | 20c | 20c | 3 | 3 | PDF trigger lists "Rush, Leg It, or Shove Through" ("Rush" does not appear anywhere in the current rules); rules only "Leg It or Shove Through". Rules add: activation and Order Token still spent, buff card still allowed. |
| Right Back Atcha | Reaction | Reaction | 10c | 10c | 3 | 3 | Name "RIGHTBACKATCHA". Text matches ("immediately loses 2 blood tokens" vs "loses 2 blood"). |
| Lucky Shoe | Free Action | Free Action | 10c | 10c | 3 | 3 | PDF: "Reroll one die from any roll — attack, defense, or other"; rules: one of YOUR dice rolled this activation (attack or defence). PDF is broader. |
| Knuckle Down | — | Free Action | — | 20c | — | 2 | NOT ON PDF. |
| Hold the Line | — | Free Action | — | 20c | — | 2 | NOT ON PDF. |
| Get Him Lads | Free Action | Free Action | 20c | 20c | 3 | 2 | Text matches. Print count 3 vs ×2. |
| Bar Tray | Free Action | Free Action | 20c | 20c | 3 | 2 | PDF: "this turn"; rules: during your own activation, lasts until that attack resolves or End Phase. Print count 3 vs ×2. |
| Left Shoe | Free Action | Free Action | 10c | 10c | 3 | 2 | Combo wording: PDF "Play with Right Shoe"; rules "discard Right Shoe alongside this card". Print count 3 vs ×2. |
| Right Shoe | Free Action | Free Action | 10c | 10c | 3 | 2 | PDF Right Shoe repeats the Left Shoe text ("Play with Right Shoe" on itself, plus "draw 1 card after combo"); rules: Right Shoe names Left Shoe and has NO draw bonus. Looks like a paste error on the PDF. Print count 3 vs ×2. |
| Whoops! | Reaction | Reaction | 10c | 10c | 3 | 2 | PDF: "When your model is targeted… Check if out of range or in cover"; rules: after attack dice are rolled, move 2", attack misses if out of range / no longer engaged, no Retaliation. PDF omits the miss condition. Print count 3 vs ×2. |
| Med Kit | Order | Order | 50c | 50c | 2 | 2 | Wording: PDF "starting Grit" vs rules "max Blood"; rules add "(may be this model)". |
| Last Orders | Order | Order | 50c | 50c | 2 | 1 | Wording "starting Grit" vs "max". Print count 2 vs ×1 in the deck. |
| Rally the Crew | Order | Free Action | 50c | 50c | 2 | 2 | TYPE differs (Order vs Free). Rules add "(may be this model)", "max Blood". |
| Second Wind | Free Action | Free Action | 50c | 50c | 2 | 2 | Text matches. |
| Last Stand | — | Free Action | — | 50c | — | 2 | NOT ON PDF. |
| Dart | Order | Order | R1 | R1 | 2 | 2 | PDF: "ignores cover bonuses. Defender rolls 1 defense die regardless of cover"; rules: ignores cover AND no bonus defence dice may be added (incl. Thick-Skinned). Not equivalent. |
| Cheap Shot | — | Free Action | — | R1 | — | 2 | NOT ON PDF. |
| Closing Time | — | Free Action | — | R1 | — | 2 | NOT ON PDF. |
| Duck! | Order | Reaction | R1 | R1 | 2 | 2 | TYPE differs (Order vs Reaction). Rules add "ranged CARD", "ignoring range and LoS". |
| He Started It! | Order | Reaction | R1 | R1 | 2 | 2 | TYPE differs (Order vs Reaction). Effect differs: PDF "Range 6" — roll 1 attack die against the attacker" (reads as the target); rules: a friendly model within 6" of the attacker or target rolls with its own Skill, no LoS; attacker defends normally; attacker can't play Reactions. |
| Trash Can Lid | Order | Reaction | R1 | R1 | 2 | 2 | TYPE differs (Order vs Reaction). Rules add timing: after attack dice are rolled, before defence dice. |
| Ashtray | Order | Order | R2 | R2 | 2 | 2 | PDF: every ENEMY model within 2" of target loses 1 blood token; rules: every OTHER model within 2" (friend or foe). |
| Bar Stool | Order | Order | R2 | R2 | 2 | 2 | PDF: "playable on a Brute or a Bruiser. Any model Bruiser may play this"; rules: only a Brute, bonus: if your BB is a Bruiser any model in squad may play it. |
| Bar Tab | Order | Order | R2 | R2 | 2 | 2 | NUMBER differs: PDF "loses 2 blood tokens"; rules "loses 3 blood (no roll, no defence)". Rules also: counts as a ranged card (LoS, can't target engaged enemy, provokes Retaliation); PDF has no "Requires LoS". |
| Flying Drunk | Order | Order | R2 | R2 | 2 | 2 | Rules add "Must end in an unoccupied space". Otherwise matches. |
| The Bouncer | — | Special | — | R2 | — | 2 | NOT ON PDF. |
| Daily Special | — | Special | — | R2 | — | 2 | NOT ON PDF. |
| Cut Off | — | Special | — | R2 | — | 2 | NOT ON PDF. |

## Full text, PDF vs rules

### Cue Ball
- PDF: Range 6” | Requires LoS Roll 1 attack die. On a hit, target can’t use Get Out of My Way until your next turn. After resolving, draw 1 Gear card.
- Rules: Range 6" LoS. Roll 1 attack die. On hit, target can't use Get Out of My Way until your next turn. 🍺 Draw 1 card after resolving.

### Pickled Egg Jar
- PDF: Range 4” | Requires LoS Roll 2 attack dice. If in cover, roll 3 dice instead of 2.
- Rules: Range 4" LoS. Roll 2 attack dice. 🍺 If in cover, roll 3 dice instead.

### Pool Cue
- PDF: Range 3” | Requires LoS Roll 1 attack die. On a hit, push the target 2” in any direction. Push 3” instead of 2”.
- Rules: Range 3" LoS. Roll 1 attack die. On hit, push target 2". 👊 Push 3" instead.

### Broken Bottle
- PDF: Add 1 attack die to your next Fist Fight this activation. Add 2 attack dice instead of 1.
- Rules: Add 1 attack die to a Fist Fight this activation. 👊 Bruiser: Scrappers add 2 dice instead.

### Pocket Sand
- PDF: Play when targeted. Attacker removes 1 die from their roll. Minimum 1 die remains. Draw 1 Gear card after this resolves.
- Rules: After the attack dice are rolled and before defence dice, the defender chooses 1 attack die to remove. Minimum 1. 🃏 Also draw 1 card.

### Greasy Floor
- PDF: When opponent declares Rush, Leg It, or Shove Through. Model’s movement reduced to 0”. If you’re in cover, move 2” for free.
- Rules: Play when an enemy declares Leg It or Shove Through. Movement = 0" this action. The activation (and its Order Token) is still spent; the model may still play a buff card. 🍺 If in cover, move 2" free after resolving.

### Right Back Atcha
- PDF: Play when your model takes damage from a Fist Fight. The attacker immediately loses 2 blood tokens. Attacker loses 3 blood tokens instead.
- Rules: Play when your model takes damage from a Fist Fight. Attacker loses 2 blood. 👊 Attacker loses 3 instead.

### Lucky Shoe
- PDF: Reroll one die from any roll - attack, defense, or other.You must use the new result. Reroll up to 2 dice instead of 1.
- Rules: Reroll one of your dice rolled during this activation (attack or defence). Must use the new result. 🃏 Reroll up to 2 dice instead.

### Knuckle Down
- PDF: (not on the PDF)
- Rules: Your next Fist Fight this activation: +1 attack die. If your model is a Brute, +2 instead. 

### Hold the Line
- PDF: (not on the PDF)
- Rules: Play during your own activation on any friendly model. It rolls +2 defence dice against its next attack. Lasts until that attack is resolved or the End Phase, whichever comes first. 👊 Bruiser: Crits against this model deal 1 damage instead of 2 this attack.

### Get Him Lads
- PDF: Until end of this activation, all your Scrappers roll +1 attack die on Fist Fights. Scrappers also roll +1 defense die until end of this activation.
- Rules: Until end of activation, all your Scrappers roll +1 attack die on Fist Fights. 🤜 Also +1 defence die.

### Bar Tray
- PDF: Choose one friendly model. That model rolls +1 defense die against the next attack they suffer this turn. Affect up to 2 friendly models instead of 1.
- Rules: Play during your own activation on any friendly model. It rolls +1 defence die against its next attack. Lasts until that attack is resolved or the End Phase, whichever comes first. 🤜 Affect up to 2 models.

### Left Shoe
- PDF: Move 2” in any direction. Does not provoke Retaliation. Combo: Play with Right Shoe to move 8” instead. After playing combo, draw 1 card.
- Rules: Move 2" in any direction. No Retaliation. Combo — discard Right Shoe alongside this card: move 8" instead. 🍺 After this move, draw 1 Gear card.

### Right Shoe
- PDF: Move 2” in any direction. Does not provoke Retaliation. Combo: Play with Right Shoe to move 8” instead. After playing combo, draw 1 card.
- Rules: Move 2" in any direction. No Retaliation. Combo — discard Left Shoe alongside this card: move 8" instead. 

### Whoops!
- PDF: When your model is targeted. Move 2” in any direction. Check if out of range or in cover. Move 3” instead of 2”.
- Rules: After the attack dice are rolled and before defence dice, move 2". If the target is now out of range (or no longer engaged, for a Fist Fight), the attack misses. This move does not provoke Retaliation. 🍺 Move 3" instead.

### Med Kit
- PDF: One friendly model within 1” regains 3 blood tokens. Cannot exceed starting Grit. Range extends to 4”.
- Rules: Friendly model within 1" (may be this model) regains 3 blood. Cannot exceed max Blood. 🤜 Range extends to 4".

### Last Orders
- PDF: TURN 4 ONLY One model regains 3 blood tokens (up to starting Grit) and rolls +1 attack die until end turn. Affect up to 2 friendly models instead of 1.
- Rules: Turn 4 Only. One model regains 3 blood (up to max) and rolls +1 attack die until end of turn. 🤜 Affect up to 2 models.

### Rally the Crew
- PDF: One friendly model within 2” regains 2 blood tokens. Cannot exceed starting Grit. Range 4”. Restore 3 blood tokens instead.
- Rules: Friendly model within 2" (may be this model) regains 2 blood. Cannot exceed max Blood. 🤜 Range 4". Restore 3 instead.

### Second Wind
- PDF: Draw 2 Gear cards. Draw 3 cards instead.
- Rules: Draw 2 Gear cards. 🍺 Draw 3 instead.

### Last Stand
- PDF: (not on the PDF)
- Rules: Choose any friendly model on the table. The next time it would be KO'd by an attack or card effect, it keeps 1 blood instead. Once per game per model. If another effect would also save it, the owner picks one; the rest are not used up. 

### Dart
- PDF: Range 8” | Requires LoS Roll 1 attack die. This attack ignores cover bonuses. Defender rolls 1 defense die regardless of cover. Range increases to 10”.
- Rules: Range 8" LoS. Roll 1 attack die. Ignores cover. No bonus defence dice may be added against this attack (this includes Thick-Skinned). 🍺 Range increases to 10".

### Cheap Shot
- PDF: (not on the PDF)
- Rules: Your next Fist Fight this activation: a die rolling your Skill, one below, or one above is a Crit. 🃏 Grifter: on a Crit, target loses 1 extra blood.

### Closing Time
- PDF: (not on the PDF)
- Rules: Until end of activation, one friendly model rolls +1 attack die AND +1 defence die. 🤜 Mob Boss: affect up to 2 friendly models.

### Duck!
- PDF: When a ranged attack targets you. Redirect that attack to any other model within 2” — friend or foe. That model is now the target. Also draw 1 Gear card after redirecting.
- Rules: Play when a ranged card targets your model. Redirect to any other model within 2" of your model (friend or foe), ignoring range and LoS. 🃏 Also draw 1 card.

### He Started It!
- PDF: Range 6” | When enemy attacks you. Roll 1 attack die against the attacker before their attack resolves. Attacker cannot play Reaction cards in response. Roll 2 dice instead of 1.
- Rules: When an enemy attacks one of your models, a friendly model within 6" of the attacker or the model being attacked rolls 1 attack die (using its own Skill, no LoS needed) against the attacker first. The attacker defends normally. The attacker can't play Reactions. 🃏 Roll 2 dice instead.

### Trash Can Lid
- PDF: Play when targeted by any attack. Roll +1 defense die against an attack. Roll +2 defense dice instead.
- Rules: After the attack dice are rolled and before defence dice, roll +1 defence die against that attack. 👊 Roll +2 defence dice instead.

### Ashtray
- PDF: Range 5” | Requires LoS Roll 1 attack die against target. On hit, every enemy model within 2” of target loses 1 blood token. Splash radius increases to 3”.
- Rules: Range 5" LoS. Roll 1 attack die against target. On a hit, every other model within 2" of the target (friend or foe) loses 1 blood token. No roll. 🤜 Mob Boss: Splash radius 3".

### Bar Stool
- PDF: Range 5” | Requires LoS Roll 3 attack dice. Only playable on a Brute or a Bruiser. Any model Bruiser may play this.
- Rules: Range 5" LoS. Roll 3 attack dice. Only playable by a Brute. 👊 Bruiser: If your BB is a Bruiser, any model in your squad may play this card.

### Bar Tab
- PDF: Range 4” Target model loses 2 blood tokens. May play as Reaction instead of Order.
- Rules: Range 4" LoS. Target enemy model loses 3 blood (no roll, no defence). Counts as a ranged card (can't target an enemy you're engaged with; provokes Retaliation). 🃏 Play as a Reaction instead of an Order.

### Flying Drunk
- PDF: Move one of your models up to 8” in any direction. Ignores terrain but not models. Does not provoke Retaliation. If movement ends engaged with an enemy, they lose 2 blood tokens.
- Rules: Move one of your models up to 8" in any direction. Ignores terrain, not models. Must end in an unoccupied space. Does not provoke Retaliation. 👊 If the model ends engaged, that enemy loses 2 blood.

### The Bouncer
- PDF: (not on the PDF)
- Rules: Must be played before any model activates. If both players want to play a Bouncer, the initiative player goes first. Target opponent loses 1 Order Token this turn. If they have none, this has no effect. 

### Daily Special
- PDF: (not on the PDF)
- Rules: May be played any time it is your turn to activate. Gain 1 Order Token immediately. It may be spent to activate any friendly model — including one already activated this turn. 

### Cut Off
- PDF: (not on the PDF)
- Rules: Play when any player plays any Gear card — including another Cut Off. Cut Off may answer any card, and may itself be Cut Off. That card is cancelled and discarded with no effect. Any costs already paid still apply. Chains until no further Cut Offs. 
