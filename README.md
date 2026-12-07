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
- `app/src/components/GearCard.tsx` + `app/src/assets/cards/*.webp` — Gear cards drawn from Dyl's own art (cropped from his card PDF; 25 of 33 cards have art, the rest show an 'art to come' panel). Text, type, coin and counts always come from the rules data, never the art. Add `?cards` to the URL for a gallery of the whole deck.
- `app/scripts/check-copy.mjs`, `check-bb.mjs` — verify the deck and BB/crew data against `rules-src/` (the rules pages). `notes/card-copy-diff.md` lists where the PDF card copy differs.
- `app/src/table.ts` — table, deployment zones, prize tokens, seeded "Shuffle the table" + layout validator.
- `app/src/combat.ts` — Fist Fight classify/resolve (Crits, Hits, Blocks, Crit Blocks).
- `app/src/game.ts` — game state, phases, tokens, blood/KO/scoring, prizes, initiative bids.
- `app/src/components/` — Board (SVG pub table + bar objects + minis), FistFight panel, Panels (BB card, beer-mat player cards, hand, tooltip, key, 1-minute rules).
- `notes/` — rules digest, ambiguities, next steps. `rules-src/` — copies of the rules pages fetched 7 Dec 2026. `shots/` — screenshots.
- `dist/` is a rebuildable build output (may vanish on a box reset — that's fine).
