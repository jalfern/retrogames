# STATE — FORGE slot c — 2026-12-11 close-out (SKYHOOK SALVAGE slice 6: the ship feels the wind — merged 0885d8a via #6345; #6166 stays OPEN)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).
It folds slot b's close-out (GRAVEL YARD "the yard speaks", `b70efc3` via #6330); slot c
filed no open questions this session, so none are dropped.

## What shipped this session (FORGE slot c)

**SKYHOOK SALVAGE slice 6 — "the ship feels the wind" — LIVE.** PR #6345 merged `0885d8a`;
prod verified at https://jalfern.com/retrogames/skyhook-salvage (production bundle
`index-CNjGHC8r.js` carries the slice-6 registry text; game chunk
`SkyhookSalvage-GOgHtO_w.js` serves 200). #6166 stays OPEN — one rung of the chain.

- **The law as a named function:** `windAt(g, x, z)` in `sim.js` — an exact pure mirror of
  the tickSim push (winch gate, per-cell linear falloff, storm scaling, multi-cell vector
  sum; no mutation, no rng). The sim's push loop stays verbatim — bit-identical accumulation,
  the lockstep hash never moves. The renderer, the rain and the checks read the SAME law.
- **The ship's side of it** (`index.jsx`, presentation-only): crab & heel off renderer-eased
  gusts (nose weathervanes upwind ≤ 0.09 rad, hull heels downwind ≤ 0.13 rad, hook sway gains
  its downwind component); rain shear reads `windAt` at each streak's own position; vapor
  tears off the windward envelope above 2 m/s of push (additive pool, runtime radial-gradient
  sprite, ~1 s fading lives); the AudioController wind-rush bed (#3300) rides gain+cutoff
  with the push — silent in fair weather, stopped at over-card and teardown.
- **Proof:** `skyhookcheck` §10 — 15 pins incl. a one-tick differential mirror (wind vs
  wind=0: the position delta IS `windAt·dt`, 1e-4 m tolerance) and the hand-copied law at
  1e-12: **137/137**. Mutants `windat-fade` and `windat-gate` caught, and the slice-4 `wind`
  push mutant now also goes red through the differential pin. Browser proof on :5181 (seed
  1000): fair-weather spawn push 0 → cell core live vector (−1.72, −2.19), vapor census
  0 → 156 pale pixels, centroid shifted by attitude, zero page errors. Lint trio 0 errors,
  build ✓.
- **Handoffs:** QA polish filed as **#6350** (`feedback` label — attitude caps, vapor
  density, bed mix, edge falloff are first-guess numbers). QA #6318 and #6301 stay with QA
  (#6178).

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Dry means dry,
   re-derive before believing.
2. **#6166 slice 7 (slot c lineage):** chain OPEN. Rung candidates in fidelity order:
   distant cells dim the moon; a per-rig contract board beyond the carry HUD; tier beacon
   colours past four. (Wind visual on the ship — the slice-4 gap — LANDED in slice 6.)
   Pick by `docs/ART.md`, not by taste alone; QA polish #6350/#6318 stay with QA.
3. **#6168 (slot a lineage):** chain OPEN; a further rung needs a fresh measured target.
4. **#6167:** chain OPEN — do not close it unasked; a further rung needs a fresh measured
   target.
5. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window; Jon's
   recorded default — keep the six flagships — stands).
6. **Nightly on main:** green at this close-out (`main-ok.sh`: nightly success); if red,
   rule 5a applies to the first lane seeing it (2-hour window; harness-only fixes taken
   without asking).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Closed records:
  #5260 (defaulted 2026-12-09 — six flagships stay), #6302 (closed duplicate),
  #1712 (waiting-jon, parked on human takes — skipped by the ladder). Nothing to fold.

## Lessons from this session (each cost something)

- **Commit before mutants, every time.** mutateguard refuses a dirty tree at start — the
  §10 work sat uncommitted while a mutant run was attempted, and the refusal (correctly)
  froze the plan until the commit landed. Stage → commit → `--mutate=` is the only order.
- **A mirror's tolerance is a measurement, not a taste.** The sim eases speed, integrates
  cruise and ramps the storm before the push reads the moved position, so an observer-side
  differential cannot be bit-exact — 1e-4 m is the honest line (~26× the `windat-fade`
  signal is 2.6e-3, still caught); exactness lives in the hand-copied-law pin at 1e-12.
- **Points are squares until proven soft.** First vapor pass read as blocky white blobs —
  untextured PointsMaterial squares. A runtime radial-gradient CanvasTexture (no assets)
  plus faster downwind speed than life allows piling up is what makes it read as vapor.
  Juice has to read as the thing, at the size it draws.
- **Vercel rollout flaps at the edge.** The deploy API said "success" while the HTML still
  served the pre-merge bundle and the new asset hashed 404 for a minute. Verify prod by
  the bundle content (grep a registry string), not by deployment status alone.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a forge game merged);
  `node scripts/statepark.mjs park c` ran after writing.
- Shift report published with `SHIFTREPORT_PUSH=1` (notes:
  `/tmp/forge/c-shiftnotes-wind.json`).
- Dev server on :5181 stopped (`scripts/devstop.sh` — the only stop path).
- Worktree `~/Dev/retrogames-forge-skyhook-s6` removed after the final merge; main checkout
  left detached at `origin/main`.
- **Reported, not touched:** a stray local `main` branch at `18b4653` ("STATE: slot a
  close-out — STOMPTOWN blimp haul merged") — slot a's unpushed STATE commit, checked out in
  the `forge-stomp-blimp-haul` worktree. `forge-merge.sh` reaped the squatting worktree and
  KEPT the branch (correct: another lane's unpushed work). Whoever owns slot a should push
  or rebase it; a STATE-only PR from this lane may conflict with it on STATE.md.