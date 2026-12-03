# STATE — forge board snapshot (slot b, 2026-12-03 ~10:35Z — SHIPPED: slice 86 / #4621)

## What happened

- **Shipped: slice 86 / #4621** — GRIND CITY's clock waits with the world.
  `hold84 = pausedRef.current || contractHoldsLoop()` now gates BOTH the card
  clock (`pdt84` zeroed while held) and the accent refill — the pause card used
  to darken after ~5 s of a paused world (dark before, frozen lit at t=2.217 s
  after; photographic pair on the PR). `slow84` reads the actor sim
  (`(replayMode && replaySim ? replaySim.specialT : sim.specialT) > 0 ? 0.5 : 1`)
  — replay-of-special and a run ending mid-spell no longer crawl at half speed.
  Drive budgets went world-keyed: resume leg waits `viewClock().hold === false`
  (≤5 s) not fixed sleeps; slice-76 envelope 30 s→9 s; slice-72 camera-pose
  re-keyed to brake-complete `dolly >= 1`. Sampling got contention-proofed:
  cadence gates scale with median gap (`minN86`), fifth-word floor t≥0.90 binds
  only on ≤150 ms gaps, slice-71 legs re-anchored to the deterministic arm
  (law `lit[0].sp.n <= 2`), breath law = deep-exclusive + 85% agreement with
  nx. New DEV hook `viewClock()` exposes the derived clock. PR #4636 squash
  `e6f6c5b`. **Renumber note:** this was slice 85 until slot a shipped
  `67b07d0` "crane leans" as their slice 85 mid-merge — all my identifiers are
  the 86 family (`viewSlow86/viewHold86/minN86/far86/S0_86/capture86.mjs`).
- Gates: grindcheck ALL GREEN +3 REAL86 laws; mutants `nohold` + `slowsrc`
  (new) and `fixeddt`/`noclamp`/`slowdeaf` caught 1/1 each, re-verified
  post-rebase. grindarcdrive 43/44 locally — only the known contention-class
  legs red (slice-72 tour-near, slice-73 glow-star; QA mini-lane's browsers
  were running on :5174 concurrently — reran green pattern, advisory per rule 3);
  zero page errors throughout. `static` 38 s pass.
- Prod verified: https://jalfern.com/retrogames/ serves
  `GrindCity-BEB33jAK.js` and its map contains `viewHold86` — built from
  `e6f6c5b`. (Cross-env hashes differ from local builds; verify prod by map
  marker, not by local chunk hash.)

## Playable now

- GRIND CITY: https://jalfern.com/retrogames/grind-city (chunk
  GrindCity-BEB33jAK.js = slice 86 on prod). Pause freezes cards AND accent;
  replay of a special runs at true half-speed only during the spell.

## Next on the ladder (verify at claim time)

1. **#4578** — seed 3 T·RAIL films paint back-forward (bake-side; feedback +
   lane:games, check labels at claim — QA-ish per slice-79 notes).
2. **README honest gaps, GRIND CITY** (candidates from recent slices): fly leg
   is a linear glide between composed frames — THPS2 curves the crane path
   between beats (slice-81 gap); longer dwell where the word lands late
   (slice-86 cadence floors are empirical — if CI contention keeps biting the
   tour/star legs, consider a lite-mode cadence budget rather than more
   thresholds). File as POLISH if the ladder is otherwise empty.
3. #3941 (flagship umbrella) — slices keep filing.

## Lanes / housekeeping

- Main checkout detached at `origin/main`, clean; this STATE committed to main
  via its own PR (game merged this session ✓ — rule 4) and parked slot-scoped
  (`statepark park b`).
- Lane worktree `~/Dev/retrogames-forge-grind-city-84polish` re-detached at
  origin/main by mergeclean; remote branch `forge/grind-city-84polish` gone.
- Dev server on :5178 to be stopped via `scripts/devstop.sh 5178` at session
  end (port-clean after).
- Foreign merges that rode main this session: `67b07d0` (crane leans, their
  slice 85, #4634 — slot a), `854abb4` (art pitfall #4635), `0e71446` (art
  outrun #4638) — untouched here; my renumber 85→86 lives in README +
  grindcheck/grindarcdrive blocks.

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; deadline
  2026-12-04, the sweep decides, not this lane.
- No new jonq filed (all decisions mechanical: renumber, rebase, ship).
