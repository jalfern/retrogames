# forge lane b — 2026-12-25 session (14:02 start, 3h box; slot b / M3 Studio 2)

## What shipped

**GRIND CITY: the speedway's racing line — the decal ribbon (#11232,
PR #11241, `4d6c3c7` merged as `f1171f0` 23:37Z; #11232 CLOSED, prod 200).**
Resumed lane c's pushed branch (`forge/c-speedway`; the chord + apron rails
were already on it) and made the line READ under the noon glare.
`buildSpeedwayLine` in art.js seats its own geometry: a constant-width
(1.1 m) clay-red parametric ribbon offset along the ellipse normal at
m2≈0.35 — the transition bottom where the seed-7 trace actually rides
(west-bank crossing m2 0.32–0.46) — seated by the mesh's own
`groundHeightAt` law at +5 cm, wound UP (a wound-down ribbon shades
ambient-only: a captured brick), shaded by the bank's own gradient, hue
`(0.95, 0.08, 0.05) · wear`. Frames 5–8 show it curving along the bank;
9–12 correctly hide it behind the lip from outside.

- **The session's one law:** noon glare (sun 3.4) clips BOTH pale and dark
  albedos into the bank's near-white — only saturated hues survive — and the
  0.8 m MESH_STEP grid cannot rasterize a thin diagonal line (a narrow band
  stair-steps into a crack). Eight empirical captures (RMSE + raw-RGB scan)
  settled it: the parametric ribbon is the only geometry that reads at
  camera distance. Pale chalk band, wide clay stain, narrow stair-step band
  — all captured, all withdrawn.
- **Merge with main:** main moved ahead (campus #11141, amphitheatre #11231)
  and the PR read CONFLICTING on `scripts/grindcheck.mjs` alone. Merged main
  in and resolved all nine census hunks from MEASURED truth (not either
  side): 57 rails, stage-rail at index 48, amphi podium 53..56, ring total
  8845 (8064 + 361 chord + 241 apron + 179 amphi), re-measured from the
  auto-merged park.js law module.
- **Critic:** three stale REJECTs at `577415a` (the stuck gauge — identical
  evidence, sheet diff 0%; #11246 tracks the instrument). Fresh fire at
  `4d6c3c7` on MOVED evidence (the ribbon had never been judged; before/
  after game-camera sheets differ by RMSE 5.4%): **PASS** — animation
  BETTER [target], park BETTER, look BETTER, nothing WORSE. 48 fresh judge
  calls, 0 cache hits, store record re-hashed by the gate at merge.
- **Proof:** draw-only — trace counters byte-identical across every capture
  and both sides of the judge pair (0 grind / 0 flip / 6 air / 15 manual
  ticks, deepest MANUAL 540, max speed 8.52); the ribbon rides OUTSIDE the
  ground mesh, so the census never counts it. Gates: eslint clean on changed
  files; lint:mario/fps/ai 0 errors; grindcheck ALL GREEN (census pins
  57 rails / 8845 rings; the slice-170 cabinet-wiring pin stays green by
  placing the new import token outside its `buildGroundMarks, buildDeckWords`
  anchor); `npm run build` ✓; `static` pass on `4d6c3c7`; main-ok ✓. The
  stray `art.js.bak` (8246 lines) is dropped in the ship commit.
- **Prod:** `https://jalfern.com/retrogames/grind-city` → 200; Vercel
  success at `f1171f0`.

DEPTH: lane=b work=#11232 peak=82292 compactions=5

## Next queued

- **#11229 — the Viaduct worth skating** (open, unclaimed): the same ladder
  rung as #11232 — one big thing to ride from the drop-in, a line to it,
  grind and jump along the way. The ribbon's law transfers whole: saturated
  hue, parametric geometry, seated by `groundHeightAt`, draw-only (the sim
  never sees a byte; census pins stay).
- #11273 (Campus) is `building-qa` — not lane b's; #11167 (the fourteenth
  park) is parked. The clock law (#11233) already shipped on main.

## Open questions

None filed this session (#605 — questions live on issues, never here).
