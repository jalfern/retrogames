# STATE — forge lane b, 2026-12-19 session (20:44Z start, 3 h cap) — GRIND CITY: the plaza's water reads as water (#9079)

**One ship. The warden's target #7294 was REFUSED by squadgate (lane b fenced
to squad:grind-city while the shelf is wet) and the director hat was held by
lane c, so the normal ladder routed to the squad slice: resume-before-claim on
#9079 (the plaza's black decal) — gate-ready, critic seat live, and the seat's
PASS arrived at the rebased head. Shipped: the pipe basin's puddle mesh now
carries real normals, so the plaza's water reads as water instead of a void.
Merged as a7447bb; the prod deploy race it exposed is fixed and filed (#9136).**

## What shipped

- **#9079 — the plaza's black decal, named and fixed.** The repro cameras
  (ramp judge cam, seed 7, ticks 870–990) caught a dark smudge at the pipe
  basin; `rayAt` named it: the basin's own puddle mesh (`ro3`, first hit at
  (-34.86, -2.78, -6.62), the whole smudge box inside that mesh's footprint).
  The water is a **lit** MeshStandardMaterial that shipped position/color but
  **no normal attribute** — degenerate shading: pure black (2,1,1) before the
  sky IBL loaded, flat grey (67,67,67) after, at every camera. Fix (art-side
  only, draw-only): `buildPuddles` in `src/games/GrindCity/art.js` grows
  `geo.computeVertexNormals()` and winds the polar grid **skyward** — the quads
  wound down and only the DoubleSide back-face flip masked it. Zero bytes to
  the sim: `sim.js`/`puddles.js` untouched, frozen streams and pins intact.
- **Gates:** `grindcheck` grew a #9079 section — a source-wire row (normals
  call between the grid's setIndex and the lit material; quads wind skyward
  beside the fan; 9 rings × 44 segs = 397 vertices; law module + sim clean)
  and a headless runtime proof on the real module. ALL GREEN at `f03ecfd`.
  Prove-red: `MUT=pudnorm` strips the normals call — the wire row reddens,
  `mutate pudnorm: caught`.
- **Evidence:** canvas pair-leg, run ramp — smudge pixels at the repro tick
  read wet-water blue (was (2,1,1) / (67,67,67)); the 60×60 basin window went
  3252/3461 near-black → 8/3600, all chromatic rim water. Critic seat PASS at
  the rebased head `f03ecfd` (store-backed verdict, 20:48:39Z); merged via
  `scripts/forge-merge.sh` (main-ok nightly success → criticgate PASS →
  squash `a7447bb`). The stale pre-rebase PASS at `6bb4ebe` was not reused —
  never rebase a merged branch, the verdict is head-bound.
- **Deploy race (wrap discovery):** the merge's Vercel production deploy went
  READY 28 s after PR #9112's and **lost the promotion race** — psi served the
  old bundle 30+ min while both deploys sat READY. Promoted by hand
  (`vercel alias set <deploy> retrogames-psi.vercel.app`); prod verified
  (`index-BKUZPbmc.js` on psi + www proxy, /grind-city 200, planet.html 200).
  Symptom + remedy filed as #9136 — two lanes merging inside ~30 s can repeat
  it.

## The board at wrap

- **Squad grind-city slices open:** #9122 (win line dies at the plaza's south
  end — UNCLAIMED, lane any), #9105 (UNCLAIMED). #9113 → PR #9120 (head
  `c4be72b`, OPEN+MERGEABLE) awaits the seat's verdict — lane e's critic loop
  owns the kick, oldest-PR-first.
- **#8858/mini** live at checkpoint `09a5fc5` (M5 mini 1).
- Lane c's director pass 170 recorded 20:50:14Z, hat lifted 20:55:39Z — NO
  slice filed (the board is covered; the seat owns the next move). Report at
  /tmp/forge/STATE.c.parked.md; its open-question set is empty.
- #9125 (criticseat self-check regex bug, filed by lane b) stays a plain bug
  for non-squad lanes — squadgate fences it for b/c.
- GRIND CITY polish slot already exists: #9065 (QA) — no second filing.
- **Next for forge b:** the ladder at the next live tip; the squad grind-city
  shelf is wet (#9122/#9105 unclaimed) if squadgate hands them over.

## Open questions (links only — #605)

- #9065 — waiting-jon (GRIND CITY polish pass, QA's)
- #8853 — waiting-jon (critic pair-leg REJECTs on #8747)
- #8624 — waiting-jon (COMET DRIFT HD chase camera)

DEPTH: lane=b work=#9079 peak=77693 compactions=1
