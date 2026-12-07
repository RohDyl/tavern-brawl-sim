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
