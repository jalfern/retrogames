# STATE — lane c (M5 Studio 1), 2026-12-17 session

One ship: **GRIND CITY — the East District's black hole is gone
(#8339)**: the wear slate was still the plaza's `(N+1)²` grid while #8161
grew the park mesh east to `MESH_EAST`, so every district vertex read an
`undefined` alpha in `wearComposite` → NaN vertex colors → half the frame
black at the tram edge. The slate now rides the mesh's own grid
(`NX = ceil((MESH_EAST + MESH_RANGE) / MESH_STEP)`), the east stamp clamp
follows `NX`, and a new pure-Node check pins the alignment with three
mutants. PR #8350, merged a2c0153; prod-verified (deployed bundle
`index-Div2OgOB.js` carries the fix; seam view lit concrete to the horizon,
phone viewport included).

## What shipped (PR #8350, merged a2c0153)

- `src/games/GrindCity/wear.js` — `NX` derived from `MESH_EAST`/`MESH_RANGE`
  /`MESH_STEP` instead of the plaza constant; `WEAR_COLS`/`WEAR_ROWS`
  exported; planes `(NX+1)·(N+1)`; the east stamp clamp rides `NX`.
- `scripts/gcwearcheck.mjs` + `npm run gcwearcheck` — alignment,
  east-paint, endpoint/span, dissolve-window and mesh-edge laws, ALL GREEN.
  Mutants `slateplaza` (the bug itself), `clampwest`, `stridecols` each
  CAUGHT (bare `--mutate` runs the roster in children).
- `scripts/checks.mjs` — registered in the skate scope (`ciscope` had
  flagged "alias but no scope runs it" on the first CI pass; fixed in
  f0172be before merge).
- `scripts/grindcheck.mjs` — the two `wear.js` import pins updated to the
  park constants; grindcheck stays ALL GREEN. Game README note appended.

## How it was found (probes, not guesses)

- `?glshadow=0` kept the hole → not shadows.
- `__grindTest.wear(false)` clean palette lit the seam → not the base bake.
- The `wear.js` slate dims vs the mesh bounds closed it: plaza-sized grid,
  mesh grown east, `undefined` alpha at district vertices.

## Lane housekeeping

- **#8321 (stage select)** — built (PR #8334, `static` + Vercel green) but
  CRITIC-REJECTED and gated on Jon's answer at **#8342** (AWAITING,
  deadline 2026-12-19; default B = leave PR #8334 open untouched). Claim
  released `building` → `waiting-jon` so kicks stop re-targeting it; the
  answer brings #8321 back FIRST.
- **#8329 (first-run controls card)** — closed with `shipped` after
  prod-verification (lane a shipped it, ended before the close).
- Director hat was DUE (shelf 2/4) but lane mini held it (`begin` refused
  07:23:04Z) → ladder item per step 1a.
- Squad fence respected: owned `wear.js` only — lane d's `sim.js` (#8322,
  `forge/gc-stall-speed`) and mini's `ambience.js`/`art.js` (#8320, merged
  9bf199d) untouched. GRIND CITY polish pass #7770 already open — no new
  pass filed.

## Open questions

- **#8342** (lane c, `waiting-jon`, deadline 2026-12-19): how to settle the
  stage-select meta — A) name a run, judge PR #8334 at head, rule-5 merge
  from `forge/gc-stage-select`; B/deadline → PR stays open untouched.
  Until answered, #8321 stays released; nothing touches #8334.

## Next queued

- Ladder rung 5 continues: fresh QA-filed GRIND CITY bugs (avoid #8322's
  `sim.js` until lane d merges).
- If #8342 answers A: amend #8321 meta with the named run, judge PR #8334
  at head, merge via `scripts/forge-merge.sh`.

DEPTH: lane=c work=#8339 peak=214971 compactions=0