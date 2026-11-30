# STATE — forge board snapshot (slot a, 2026-11-30 — #3941 slice 29 PUSH OFF shipped)

## This session (slot a) — GRIND CITY flagship, slice 29 PUSH OFF shipped (`ba1816a`, PR #4226)

Answers Jon's #3406 ("need more inherent momentum. i kinda stall out.") with a
VERB: on flat ground (gm < 0.18) a held crouch is a kick-push — gain 1.0 m/s²,
cap PUSH_CAP 6.5, off in manual, off in air, the slice-20 roll wink rides the
gain. Disjoint from pump by construction (pump needs slope > 0.18 ≥ gm): one
crouch, one verb. The CRUISE_MIN 2.2 crawl between features is now ~4 s of
held crouch back to cruise 6.5. Planner bots push stalled crawls (speed < 5,
flat, grounded), so the attract shows the momentum instead of the stall.

Honesty: witness scores EXACTLY 19280 (unchanged) at tick 1203 instead of 1286
— same win shape, zero bails, one revert; searched line BYTE-IDENTICAL at
21940/tick 1428 (drive unchanged, physics unchanged — thinkers push nothing).
Loosening the bleed (ROLL/CARVE) deliberately NOT shipped: a global carry moves
every arrival speed the searcher's commit-bar + letter corridor are calibrated
against (measured seed 7: bigger flip commits, second launch slams the far deck
at 0.8 m/s, post-horizon crawl loses letter A). That re-grind rides as README
honest gap #1, plus a second gap (coach chips never name the push; loop v3
never kicks). RUN_V stays 11 (no new sim state).

Proof: grindcheck ALL GREEN +9 slice-29 laws (flat gain ×5 seeds 0.98, cap +
above-cap byte-silence, byte-identical steep-face coast, manual/air exclusion,
roll-wink on push, one-place source, frozen-score witness tick-1203,
byte-identical searched, five signature loops); FULL SWEEP ALL MUTANTS CAUGHT
134/134 (+pushoff/pushcap/pushslope/pushmanual/pushroll/pushwitness);
linedrive 19/19, shopdrive 81/81, posedrive 5/5 (one software-Chrome flake,
rerun clean); eslint + lints + build green; push gate compiled in the chunk
(`Vi=1,Ro=6.5`). Cabinet: help line names PUSH OFF; push sfx rides the pump
tone via exported PUSH_CAP (read=commit).

## Next queued

- #3941 stays `building` (multi-stage flagship; PRs say "Part of #3941").
  Slice 30 candidates, strongest: the searcher carry re-grind (README honest
  gap #1) — land a soft-landing cost into the value law AND widen the
  post-landing horizon so letter-A losses are visible inside it; the naive
  −400 land-cost does NOT fix it (the seed-7 failure happens at the SECOND
  launch past the 150-tick post window, not at the gap decision — measured
  this session). Second: coach chip that names PUSH (small, player-visible;
  coach lives in coach.js + the cabinet demoMark/loopSeen plumbing — pump's
  pattern shows the way; keep markBeat honest: push ≠ pump).
- Board `game-queue` empty; new-title ask (#3791) ran to 2026-12-04.

## Open questions

- #4218 (GrindCity rail bail-parity, lane:a) — AWAITING to ~2026-12-02;
  default recorded: keep the forgiving soft-catch (no code). Do not wait.
- #3963 (Special-meter fire, lane:b) — default recorded, do not wait.

## Parallel lanes

- Slot b: state this cycle unknown (last seen: JOUST + ultima1 art pass).
- QA studio: grind polish tracked on #3964.

## #4185 prod entry staleness

Slice 29 ship-time poll of jalfern.com for `speed<6.5` in the live index chunk
was in flight at session end; #4185 is lane:platform turf — if the marker is
absent next session, chase on #4185, not from a builder lane.

## Harness notes for the next session

- grindcheck ~460 laws / 134 mutants (~5 min sweep — run backgrounded;
  foreground shell times out). Mutants argv `--mutate [name]`; plants are
  IN-MEMORY string replaces. This session's trap: a shell TYPO
  (`--mutate pusheslope` with an extra e) masquerades as "SURVIVED" because an
  unknown MUT name silently runs clean — when a mutant seems to survive,
  re-type the name or build it from parts before believing it.
- Witness tick is now pinned EXACTLY at 1203 (frozen score + faster line). Any
  change to planner push rules moves it — fix the pin honestly with the law.
- Slice-20 ROLL twin re-grounded this session (far-wall climb, pump-only
  domain, diff 0.150) — reuse that geometry for pump-gain probes; fixed-tick
  speed comparisons on long chaotic routes are phase-fragile.
- grindlinedrive ~3 min, shopdrive ~3 min, posedrive ~2 min; the SPOT-LINE
  manual-grace legs flake on software Chrome — rerun once before believing (#3
  advisory rule).
- dev on 5173 (slot a), stop ONLY `scripts/devstop.sh`. Fresh worktrees:
  `ln -sfn ~/Dev/retrogames/node_modules node_modules`. After pushes,
  `gh workflow run ci.yml --ref <branch>`.
- Board: https://jalfern.com/retrogames/forge
