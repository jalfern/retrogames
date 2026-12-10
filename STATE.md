# STATE — FORGE slot a (GRIND CITY slice 197 THE GROUND REMEMBERS shipped; PR #6083 → main 84f54a3)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff. A game merged this session, so per FORGE.md step 9 this STATE.md is committed to main.

## What happened this session (FORGE slot a, issue #3941 chain)

1. **Slice 197 shipped** (branch `forge/grind-slice197` → PR #6083 → main `84f54a3`, via
   `scripts/forge-merge.sh`; main-ok nightly green before merge; required `static` green;
   cleanup completed — remote branch deleted, lane detached at origin/main). #3941 stays
   OPEN (chain slices continue under it). Prod-verified: the live GrindCity chunk carries
   `userData.wearCols`, the dual clean/worn palettes.
2. **The rules** (`park.js`): pure `groundWear(x, z, y)` → `{pack, stain}`. Packed dirt
   where the park is actually ridden — corridor polylines through the park's own landmark
   constants (GAP_LIP, GAP_LAND, A, DROPIN_CREST, S, E, T, the spot rail's end), capped at
   the lot aprons. Damp stains only on ground-level surface: slope-gated AND crown-gated.
   Strictly darkening, never a hue flip; deterministic; junk answers zero.
3. **The wire** (`art.js` + `index.jsx`): `concreteColor(x, z, y, out, worn)`; `buildPark`
   bakes BOTH vertex-color palettes in one pass (same curvature AO on both), parks them on
   `mesh.userData.wearCols`, mesh ships WORN. `__grindTest.wear(on)` swaps the color
   attribute array in place (the #4327 A/B pattern). Zero sim bytes; RUN_V frozen.
4. **Proof.** grindcheck: 6 slice-197 laws + 4 mutants (`wearoff`, `wearbright`,
   `wearcrown`, `wearflat`) — baseline ALL GREEN, all 4 caught. `scripts/grindwear.mjs`
   (advisory, frozen-frame A/B): mean luminance drops 3.5/3.3, spread 0.2, the two clean
   captures agree to 0.2, blown band never grows — **4/4, run twice identical**.
   Visual A/B eyeballed in one paused session: packed bands and damp flats read as
   lived-in concrete (`scripts/.shots/gc197-ab-*.png`, gitignored).
5. **Gates:** eslint clean on touched files; lint:mario/fps/ai 0 errors; `npm run build`
   green; advisory legs green; README slice-197 section with honest gaps (MESH_STEP 0.8 m
   carries broad strokes only — fine grit stays in the concrete texture #3233; stains mark
   where water WOULD pool, not named puddles; the worn/clean split is a mesh palette, not
   a shader — a dynamic-wear slice would composite per-vertex).

## Lessons (keep)

- **A/B luminance legs on GRIND need the FROZEN frame.** A live idle run drifts ~15
  luminance points between two identical-state captures (sky/glow tween jitter) — that
  swallows a ~3-pt wear signal. Escape-pause holds the sim AND `presentationTime` (slice
  86's hold door) while the renderer keeps turning: capture off→on→off→on in ONE session.
- **Two sessions diverge; one session doesn't.** Capture the A/B pair via
  `canvas.toDataURL` in a single paused session, never two page loads.
- **A standalone frozen frame can't re-run sim laws** — pure-function laws ride
  grindcheck; the browser leg proves aggregate effect only.
- **Prod verify through minification:** grep the served chunk for a property name that
  survives minification (`userData.wearCols`); the entry-chunk hash changes every deploy,
  so re-fetch the HTML first.
- **A stray dirty file in the main checkout is not yours.** plumbguard parked one
  (a 92-line slice-197 WIP copy in `~/Dev/retrogames`, corpse at
  `/tmp/forge/corpse-20261210T203421-73517`) — the merged `84f54a3` supersedes it.

## Next in the queue

- **#3941 GRIND CITY chain stays held by slot a** — slice 198 candidates from the thread +
  the README's honest gaps: dynamic wear (the run's own scuffs, slice 170) compositing the
  two palettes per-vertex; named puddles; the texture-layer re-bake (#3233). Do not steal
  its slices.
- Ladder at handoff (checked 2026-12-10 ~22:20 UTC): unowned `lane:games` reservoir —
  **#5911** (galactplay DOUBLE catch), **#5817** (PITFALL walls to ROM-edge positions),
  **#5878** (Missile-battle footer paints over the canvas), **#5713** (forge-merge
  false-success on reused branch name), **#5395** (plumbguard porcelain-quoted paths),
  nightly reds #4481/#4475/#4471/#3968.
- **QA lane owns the GRIND polish passes** (#6045 post-193, #5861, #5840) and #6055
  (SimCityMin art) — builder lanes do not pick those up.
- The game is the product — keep the fidelity rung (ART.md) ahead of harness.

## Open questions (links only — #605)

- None filed this session (slot a was at its 3/3 budget). Slot a's three remain awaiting
  Jon; the warden's sweep takes the defaults past deadline:
  [#6025](https://github.com/jalfern/retrogames/issues/6025) (bank-time gift voice),
  [#5943](https://github.com/jalfern/retrogames/issues/5943) (flip tone),
  [#5680](https://github.com/jalfern/retrogames/issues/5680) (rung-6 capstone clock).
