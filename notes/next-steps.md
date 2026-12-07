# Next steps after v0.1

## Stubbed / manual in v0.1
- Gear cards: full 72-card deck with real text, draw/hand/discard/bid/Scavenge work, but card *effects* aren't automated —
  playing a card logs its text, uses the Action or buff slot, and you apply the effect by hand (blood ±, free move, extra dice in the FF panel).
  Daily Special adds the Order Token automatically.
- Ranged attacks (Order cards) have no roller yet — use the Fist Fight panel's numbers by hand or log it.
- BB Actives / Desperate Acts / Signatures: shown on the card, Active logs and uses the Action, Come On Then! and Dig In are in the FF panel;
  everything else is manual (Table Flip pushes, Running Start, Tactical Genius = +1 Command Token via the mat's ± button, etc.).
- Desperate Act per-activation limit (1, or 2 when Bloodied) is not enforced.
- Retaliation is detected and offered (free FF buttons) after the move is dropped; if the mover is KO'd, press Undo to cancel the move.
- Clutter doesn't block movement or LoS yet (cover is auto-detected for Fist Fights); bases can't overlap.
- Push, Shove Through straight-line path checks, Greasy Floor, "ignore enemy models" moves: use ✋ Free move.
- Last Stand / Won't Stay Down saves: undo + adjust by hand.

## UX ideas from the reference board game (worth borrowing next)
- Done in v0.1: seeded layout + replay, "last moves · tap for log", hover / press-and-hold info on every piece, token and terrain,
  "game in one minute" panel, card-hand panel, board key.
- Next: a replayable game seed (dice too) so a whole game can be re-run; reset/zoom view controls (pinch/zoom/pan on tablets);
  a pass-the-device screen between hot-seat turns so hands stay secret; per-phase checklists that tick themselves.

## Bigger items
- Ranged attack roller with range/LoS check against tall Clutter and models.
- Card effect automation for the common Free cards (Broken Bottle, Knuckle Down, Hold the Line, Bar Tray…).
- Save/load game to localStorage + export the log.
- Proper 3–4 player rules once Dyl defines them.
