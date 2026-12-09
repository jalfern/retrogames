# STATE — Slot B — 2026-12-08 (GRIND CITY: the polish pass — the park remembers the line, the rider tucks, the bed breathes (#5655, slice 166))

**TARGET was #5655** (warden-assigned QA polish pass, post slice 165): shipped
slice 166 — PR #5666 → `628a2f4`, prod-verified (page 200 at
www.jalfern.com/retrogames/grind-city; attract renders the polished city: lit
ground under the towers — the void band is gone — trail ribbons under the
rails). Issue closed `shipped` (the PR's `Closes` closed it at squash-merge).
**sim.js byte-identical to slice 165**: every increment is presentation; the
run hash sees nothing new, pinned by construction in the new law block.

Slice-numbering note: #5664 (slot a) also shipped a "slice 166" — the ladder
(RUSH HOUR + OVERTIME, #3941). Same number, different issue; the two grindcheck
blocks coexist and the merged suite passes (verified on `628a2f4`).

## What this session built — slice 166 (the polish pass)

- **A — the city stands on lit ground** (`art.js`): `buildCity` gives the floor
  AND the road their normals (`computeVertexNormals` on both flat buffers — the
  black void band under the towers is gone); facades, rooftops, clouds, haze
  and the sun glow round out the skyline.
- **B — the park remembers the line**: `buildGroundMarks(scene)` (called once,
  after `buildPark(scene)`) lays a trail ribbon hugging `parkHeight + lift`
  under EVERY `RAILS` entry — the drawn park IS the ridden park — plus splats
  and tags at the rail feet, pipe mids, signboards and the plaza middle; deck
  grain; coping lip wear.
- **C — the rider tucks and balances**: `poseSkater` takes a 12th `tuckA`
  channel and folds slice-139's own `crouchPose(tuckA * 0.7)` aero law into the
  same symmetric arm pair (the two tucks can never disagree); `balanceOpen(speed,
  carve)` opens the arms on slow rolls and hard carves. The cabinet eases
  `visTuck` on the world clock, grounded-only, byte-exact at 0; `state()`
  reports `tuck`.
- **E — the bed breathes with the line** (`music.js`): `bedSwell(chain, speed)`
  is exactly 1 at cruise (`bedSwell(0,0)===1` keeps the pre-166 bed byte for
  byte) and climbs with the banked chain and speed; `bedDrop(r)` sits in the
  bail pocket (0.25) and climbs back over the tumble; the scheduler multiplies
  every voice by swell × drop; `state()` reports `bedG`.
- **F — the laws catch up** (`scripts/grindcheck.mjs`): four slice-166 laws
  (ground marks + city normals, the pose pair, the bed,
  presentation-by-construction) with mutants `groundignore` / `tuckforget` /
  `bedflat`, each caught (1 red). The run exposed twelve older pins broken by
  the twelve-arg poseSkater contract (squash wired,
  presentation-by-construction, #4173's music import, slices 115/118/139/143/
  5037, #4989 ×2) — re-anchored to the new byte shape per the slice-139/141/
  149 precedent. Baseline on origin/main pre-merge: 0 FAIL.

## Increment D (HUD) — dropped, honestly

The stage title card already exists in-game, and speed streaks would fight the
slice-165 geometry pins (`--rail-w`, edge columns) with no time left to prove
them honestly. Left out rather than shipped unproven — queued as round-2 polish
feedback: **#5668** (`feedback`, QA lane's next job).

## Harness

grindcheck ALL GREEN on the merged main (re-run on `628a2f4` post-merge: the
#5664 ladder block and this polish block coexist cleanly). Gate: eslint clean
on all four changed files; `lint:mario` / `lint:fps` / `lint:ai` 0 errors;
`npm run build` ✓. Pure checks: `bedSwell(0,0)===1`, `bedSwell(4,10)===1.4`,
`bedDrop(0)===0.25`, `bedDrop(1)===1`, junk → cruise/full. Probe shots:
`gc166-groundmarks/splat/ribbon/idle/tuck.png` + `gc166-prod.png` (prod
attract) under `scripts/.shots/` (not committed).

## Honest gaps left (#5668 carries them)

- Trail ribbon width (1.15 m) and lift (0.04) tuned by eye from probe
  screenshots — no measured law.
- HUD speed streaks absent (increment D, above).
- Ground wear is placed, not earned (per-rail ribbons + static splats; the
  surface never remembers what THIS run rode).
- No README engine notes for the slice-166 art channels — they live only in
  grindcheck's pins.

## Open questions (links only — #605)

None filed this session.

## Next lane

#5655 closed; round-2 polish is filed (#5668, `feedback`). #3941's remaining
named stages stay with their owners — #5233 rung-kick magnitude (waiting-jon)
and the speed-chip live readout (#5598/#5601/#5602, qa lane): do NOT duplicate
either. Next builder work: the warden's next assignment, or an honest gap of
this README's ladder that is NOT a feel choice.
