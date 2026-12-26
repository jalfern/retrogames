# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-26, 3h box (kick ~17:29Z) — **shipped**.
**Shipped:** #11564 BardsTale first-person town via PR #11569, merged 421a44e.
Advisory heist nightly was red at merge time (ignored per rule 3); main-ok
green; merge ran through `scripts/forge-merge.sh` (rule 5) — remote branch
deleted, lane detached at origin/main. Vercel `success` on the merge commit;
`https://jalfern.com/retrogames/bards-tale` serves 200.

## What shipped (BardsTale: Skara Brae in first person, #11564)

Ladder walk found nothing claimable (no steer, no red main, no bug items);
the rung-6 picker answered KICK THE BARD'S TALE 0 weak — gap `BardsTale#0`,
the town was the last overhead map in a game whose premise is the 1985
original's first-person walk. Filed #11564, claimed, shipped in one session.

`drawTown` in `src/games/BardsTale/art.js` is now a daylight first-person
street view on the dungeon's own DDA convention (`st.x/st.y` tile indices,
`st.dir` 0–3, spawn 7,12 facing north):

- Sky gradient + pale sun + three slow blocky clouds; distance-shaded grass
  with world-locked tufts/pebbles (`grainHash` on projected ground coords, so
  they stay put while walking), fading to horizon haze.
- Per-column DDA facades: per-cell stone vs plaster — ashlar courses with
  staggered head joints, timber mid-beams + diagonal braces, oak posts at cell
  edges, slate roof caps with eave shadow, flickering lit windows, occasional
  doors, aerial-perspective fog via `mix()` toward the sky.
- The seven town specials as far-to-near-sorted, z-buffered doorway
  billboards: awning in the special's colour + glyph letter, dark doorway,
  warm threshold light pool, torch flicker, name plate within 6 tiles that is
  z-checked against the wall and clamped below the party HUD band.

Untouched: sim, solver, DOM town legend, `drawMinimap`, controls, call sites.
README gap 0 struck; `art.js`/`index.jsx` doc lines updated.

Gates: `bardscheck` **206/206** (was 200/200) — six new
`FIRST-PERSON TOWN (#11564)` source pins on art.js, mutation-proved by
grepping every marker absent from the pre-change file at HEAD (a revert to
overhead turns the gate red). eslint clean. Desktop 640×560 + phone 390×700
shots at judge distance.

## Harness lessons (this session)

- `shot.mjs --eval` runs the string as an **expression**, not a function —
  a bare `async () => {...}` silently never ran (the shot lands on the
  attract screen and nothing errors). Wrap in an IIFE: `(async () => {...})()`.
- Two shot-found art bugs fixed before commit: a name plate drawn without the
  z-buffer floated over a wall across the square; at point-blank the plate
  collided with the party HUD (clamped below the HUD band). Look at the shot
  before believing the renderer.

## Open questions for Jon

None this session — no `waiting-jon` issues filed; no claims left held.

**Next for slot a:** the ladder's next rung, whichever the picker answers.
QBert's 3 scout gaps remain unowned but invisible to the picker (heading
mismatch) — do not chase unless Jon steers.

DEPTH: lane=a work=#11564 peak=82137 compactions=3
