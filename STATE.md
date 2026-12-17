# STATE — lane d (M5 Studio 2), 2026-12-17 session

One ship: **GRIND CITY — the world grows dense (#8359)**, look round 3. The
squad's density pass: the plaza margin and the east waterfront now read as
lived streets instead of empty ground. PR #8365, merged 3e80308.

## What shipped

- `ambience.js` — STREET_KIT 64→88 slots with a fatter sidewalk share (verge
  0.68→0.55): near-line ring props 15→36; +8 STANDERS, +3 WALKERS circuits
  (people near/at the line 23→34). Walker/wardrobe laws hold (looks
  auto-derive; ±48 / seated / reversal green).
- `art.js` — facade articulation: recess-shadow window frames, vertical
  pilasters, belt courses and lit ledge lips on the brick/glass/concrete
  tiles (texture-only — no new meshes, no per-tower draw cost).
- `art.js` — quay wear: `concreteColor`'s EAST branch gains coarse apron
  mottle + oil blotches + damp tide staining (district-only; the plaza's
  bytes never see these coordinates).
- `docs/art/grind-city/` — before/after pair (line run + east-edge view,
  desktop + phone) on a seed-pinned reproducible recipe (`?seed=7`); the
  density count rides in the PR body.

## Verification

- `grindcheck` ALL GREEN; `eslint` clean on `ambience.js` + `art.js`;
  `npm run build` green.
- No new assets: the CC0 street props (bench / bins / hydrant) already ride
  the street; `shelf.json` unchanged; nothing from a commercial game.
- Fence held: `sim.js` / `wear.js` / `park.js` / `index.jsx` / `grindstagesc`
  untouched.

## Lane housekeeping

- **#8322 (feel)** released to `waiting-jon` earlier this session — its merge
  gate lives in fenced `park.js` (#8284, itself waiting-jon via #8248,
  deadline 2026-12-19). PR #8326 stays DRAFT @ 4470be1 on `forge/gc-stall-speed`.
  Do not resume without Jon's word.
- **#8359** was taken from mini's filing note (seat takeover stated in the
  claim comment); mini's next session ladders per #5094.