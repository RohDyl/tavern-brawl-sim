# Tavern Brawl — Table Sim v0.1

Hot-seat browser table for Tavern Brawl v9.2 (2 players by the book; 3–4 provisional).

- **Play it:** https://rohdyl.github.io/tavern-brawl-sim/
- **Repo:** https://github.com/RohDyl/tavern-brawl-sim

Vite `base` is set to `/tavern-brawl-sim/` so assets resolve on GitHub Pages. A push to `main` builds `app/` and deploys `app/dist` via GitHub Actions.

## Run it
```bash
cd /workspace/tavern-brawl-sim/app
npm install            # only if node_modules is missing
npm run dev            # http://localhost:5173  (hot reload)
# or a production build:
npm run build && npx vite preview --port 4317 --host 127.0.0.1
node scripts/shots.mjs # screenshots → ../shots/ + layout & combat self-tests (needs the preview on :4317)
```

## Layout
- `app/src/rules/` — Gear deck (72 cards, full text) and the 10 Big Bozzas + crew stats, copied from the rules site.
- `app/src/components/GearCard.tsx` + `app/src/assets/cards/*.webp` — Gear cards drawn from Dyl's own art (25 cropped from his card PDF, 8 supplied as PNGs; all 33 have art, a card with none falls back to an 'art to come' panel). To add or replace art: drop `ref/art-new/<gear-id>.png` (gear-id = the card slug, e.g. `cut-off`), run `python3 app/scripts/import-art.py`, rebuild. The app picks `assets/cards/<gear-id>.webp` up automatically. Text, type, coin and counts always come from the rules data, never the art. Add `?cards` to the URL for a gallery of the whole deck.
- `app/scripts/check-copy.mjs`, `check-bb.mjs` — verify the deck and BB/crew data against `rules-src/` (the rules pages). `notes/card-copy-diff.md` lists where the PDF card copy differs.
- `app/src/table.ts` — table, deployment zones, prize tokens, seeded "Shuffle the table" + layout validator.
- `app/src/combat.ts` — Fist Fight classify/resolve (Crits, Hits, Blocks, Crit Blocks).
- `app/src/game.ts` — game state, phases, tokens, blood/KO/scoring, prizes, initiative bids.
- `app/src/components/` — Board (SVG pub table + bar objects + minis), FistFight panel, Panels (BB card, beer-mat player cards, hand, tooltip, key, 1-minute rules).
- `notes/` — rules digest, ambiguities, next steps. `rules-src/` — copies of the rules pages fetched 7 Dec 2026. `shots/` — screenshots.
- `dist/` is a rebuildable build output (may vanish on a box reset — that's fine).


## Layout, zoom and hand (v0.1.1)
- The board gets the whole screen under a slim header. Crew mats + Big Boss card (left) and the phase panel (right) are overlay docks, open by default only when there is free room beside the table (or during setup), toggled with the chips at the top corners; the choice is remembered. The "Last moves" strip is a one-line bar that never covers the table.
- The hand is a slim bottom tab (player name + card count): tap or drag it up to open, down to tuck. Collapsed by default, state remembered.
- Zoom: mouse wheel / trackpad pinch / two-finger touch pinch around the pointer; drag empty table (or two fingers) to pan; +, - and Fit table buttons. Measuring and model dragging work at any zoom.
- Models are top-down base tokens to scale (25 mm Scrapper, 32 mm Brute and Big Boss) with player-colour rim, role emblem, label, blood pips and activated / engaged / bloodied / KO states.
- `node app/scripts/shots16.mjs` checks the full board fits at 1024x514, 1280x800, 390x844 and 844x390, zoom/pan/hand behaviour, and writes `shots/16-*.png`.

## v0.3 — tracker, strict movement, hand limit, restart
- **Phase & turn tracker** (always on, under the header): Turn x/4, Order ▸ Action ▸ End with the steps inside, whose go it is (colour + name), what to do next in plain words, the alternation queue with token counts, and a five-step activation stepper (choose model ▸ option ▸ move ▸ action ▸ done) with the live "x.x″ of y″ used". "Crews" opens per-model status (activated, tokens, blood).
- **Movement is enforced**: dragging clamps at what the option allows; the total path over several drags counts; once spent the model can't move again this activation. Undo restores it. "Free move" (card effects) and the 🛠 Fix adjusters are the labelled manual overrides.
- **Hand limit 7 is a rule**: End Phase step 3 forces a discard picker; the next turn is blocked until every hand is ≤ 7. Drawing is not capped (rules).
- **Automatic bookkeeping**: Order/Command Tokens are spent on activation, Fist Fight damage goes straight to Blood (Bloodied flip, KO removal and points follow), Prizes are claimed and scored in the End Phase.
- **Restart** button (header): Rematch (same table seed + crews, fresh deal, back to deployment) or New game.
- Checks: `node app/scripts/shots17.mjs` (tracker / movement clamp / forced discard / restart / art on every dealt card).

## v0.4 — the sim does the rules (deploy 2)

- **Ranged attacks**: playing a ranged Gear card asks for a target and shows the range ring and line-of-sight lines (green = legal, pink = blocked / out of range / engaged). Retaliation when thrown while engaged is automatic.
- **All 33 Gear cards resolve themselves**: targeting prompts, heals (capped), draws, pushes, timed dice bonuses (shown on the model, consumed when used), moves with path checks. Cards that can't be played right now say why. Reactions (Pocket Sand, Trash Can Lid, Duck!, He Started It!, Right Back Atcha, Greasy Floor, Cut Off…) are offered to the right player at the right moment.
- **Attack panel** lists every modifier, rolls the dice, offers reactions/Desperate Acts at their windows, then applies damage, saves, KOs and scoring.
- **Big Bozza Actives, Desperate Acts and Signatures** are buttons in the activation panel (with the reason when they're unavailable); the DA limit (1 per activation, 2 if Bloodied, reactions included; never below 1 blood) and Signature once-per-turn are enforced.
- **Path checks**: drags stop at other bases and tall Clutter.
- Every automatic change is one undo step; undo is locked only while a decision is pending. 🛠 Fix shows the manual adjusters (blood, tokens, score, discard, draw, manual free Fist Fight).
- Self-tests: `node scripts/shots18.mjs [url]` (33 checks) on top of shots17/shots16/shots.


## v0.5 — Mobile-first test page

`/mobile/` (https://rohdyl.github.io/tavern-brawl-sim/mobile/) is a second Vite entry (`app/mobile/index.html`, `app/src/mobile/`) that reuses the v0.4 engine (`game.ts`, `rules/*`) with a phone-first shell: compact tracker strip, full-screen table (pinch/pan, tap to select, tap-to-move clamped to Speed, 46px token tap areas, auto-framing of actor/targets), bottom sheets for activation / targeting / attack / hand, a menu with 🛠 Fix, Free move, Restart and a "pass the phone" interstitial (toggle in menu, default on). The desktop page is unchanged apart from a small "📱 Mobile test" link in its header. Touch test: `node app/scripts/shots19.mjs [baseUrl]`.

### Portrait table (mobile)

On a portrait phone the mobile page turns the table 90° (clockwise) so the long 36″ side runs top to bottom and fills the screen. Tokens, labels and scenery text stay upright; taps, drags, pinch and pan are mapped through the rotated view. In landscape the normal (unrotated) table is used. Menu → 🧭 Table: Auto (default) / Portrait / Landscape. The floating zoom bar is gone on mobile; zoom − / + / Fit table are in the menu. Scenery tooltips no longer open on the mobile page.
