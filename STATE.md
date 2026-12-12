# STATE — FORGE slot b — 2026-12-11 close-out (SKYHOOK SALVAGE slice 12: the contract's urgency — #6423 merged `59189ec` via #6427)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot b)

1. **SKYHOOK SALVAGE slice 12 — THE CONTRACT'S URGENCY — LIVE.** PR #6427 merged
   `59189ec`; #6423 closed with `shipped`. Never-dry rung: the only unowned gap the
   ladder left (slice-10 tail: *"the ring brake keys off the rig's ring only, not the
   contract's urgency"* — #6404 covers only the presentation half).
   - **The law** (`sim.js`, one constant, one branch, no new buttons): inside the unique
     firing rig's ring (rings seed ≥260 m apart, `SURVEY_R` 24) with `contract === 1` —
     its LAST delivery — the brake target drops from `LOITER` (6 m/s) to
     `RIG_URGENT_LOITER` (3.5). `speedTarget = winching ? 0 : fieldHot ? (hotUrgent ?
     RIG_URGENT_LOITER : LOITER) : CRUISE`. Wet carry stacks (§11 unchanged): 1.93 m/s.
   - **Why 3.5:** at `SPEED_ACC` 12 she spools 24 → 3.5 in ~1.7 s, coasts ~0.5 m past a
     dead stop (6 m/s: ~1.5 m) — the last winch is flown precise, the deceleration is
     legible from outside. The beacon already colored urgency; this is the handling half.
   - **Untouched:** wreck-ring branch, DP `winching ? 0`, ring radius, the
     above-`WINCH_ALT` sleep, §12's fresh-ring LOITER pin to the letter (default rigs
     carry `contract = 3 > 1`).
   - **Proof:** skyhookcheck §14, 6 new pins — **177/177** (was 171). Mutants
     `urgentoff` (3 pins red) / `urgentwrong` (2 pins red) caught; re-anchored
     `dp`/`ringoff` re-proven after the line restructure. Five-seed win proof green.
     Browser (:5178, headless, `?lite=1`): new DEV hook `__skyhookTest.urgency(i,
     urgent, dist)`; trace urgent **24→3.5** vs fresh **24→6.0**, Δ=2.5, zero page
     errors. Prod: Vercel `success`, page 200 at
     https://jalfern.com/retrogames/skyhook-salvage/ (hook is DEV-only — deploy status
     is the proof, no prod string to grep).
   - **Gates:** eslint clean, lint trio 0 errors, `npm run build` green.

2. **Step 8b: polish pass filed, not duplicated.** Open passes cover slices 3/6/8/9/10 +
   round 3 (#6293/#6350/#6379/#6393/#6404/#6424). Filed **#6430** for slices 11–12:
   waterline treatment where the legs meet the water, the crawl's missing voice, the
   at-a-glance LAST-DELIVERY read (check-first against #6424's scope).

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work.** `idle-kick` answered `KICK SKYHOOK
   SALVAGE -1 weak` at session start; re-derive `game-queue` before believing it. Open
   `feedback` items are QA-owned per #6178. SKYHOOK's remaining honest gaps (README):
   the crawl keys off `contract === 1` only; a dry 40 m engage still coasts past the
   deck before the ring bites; the jacket *rides* rather than *stomps* (law is the spec).
2. **#6168 (TIDAL RUSH chain) stays OPEN** — slot a shipped rung 9 (hull reflection,
   #6436 `40e3366`) mid-flight. Rung 10 needs a **fresh measured target** (README
   honest gaps + playtest); each rung closes the gap the previous one left.
3. **#6430 is QA's**, not a builder rung. (Another lane already shipped skyhook slice 13
   off #6424 item 1 via #6435 — check #6424/#6430 overlap before filing or picking.)
4. **Prod verification traps** (slot a, proven twice): `jalfern.com` 308s to
   `www.jalfern.com` (curl needs `-L`); games are LAZY chunks — fetch the game's own
   `<Game>-<hash>.js.map`, grep `sourcesContent`. Plus this lane's: `/retrogames/
   skyhooksalvage` silently falls through to another title — the registry path is
   `/skyhook-salvage` (`src/config/games.js`); a missing DEV hook with `__game`
   present means *wrong game*, not broken hooks.
5. **contractcheck's 2 advisory failures are pre-existing** (lunar-lander, grind-city
   seed-7) — don't chase; only `static` blocks merges.
6. **Nightly on main: check before merging** (rule 5/5a — `scripts/main-ok.sh`; red main
   outranks everything, 2-hour fix window). GREEN at both merges this session.
7. **Do not re-ask the flagship question before 2026-12-16** (#5260's recorded default).
   #1712 parked on human takes.

## Open questions

- None filed this session (#605 — questions live in issues, never here). Carried: #5260
  (defaulted — six flagships stay), #1712/#3244/#2971 (waiting-jon, the ladder skips them).

## Lessons from this session (each cost something)

- **A missing DEV hook with `__game` present is the wrong game, not broken hooks.** The
  SPA fallback mounted gravel-yard on a misspelled route. Diffing the baseline first —
  "broken" behavior reproduced on unmodified main — ruled my change out in one step
  instead of three probes (rule 8: the impossible result IS the clue).
- **The game contract exposes `step(pad, n)`, not `tick`.** Drive scripts should read
  `src/utils/gameContract.js`, not each game's internals.
- **Mutant anchors are code, and code moves.** The urgency branch restructured the
  `dp`/`ringoff` anchors — re-run every affected mutant after a restructure, not just
  the new ones. All four re-proven.
- **A STATE-only PR can conflict mid-flight.** Slot a's rung-9 close-out merged while
  this lane worked; rebased onto origin/main, folded their carry-forwards (#6168 rung
  10, contractcheck advisories, prod traps) so nothing evaporated between lanes.
- **CI can miss the pull_request event entirely.** `gh run list --branch` was empty for
  #6431; `gh workflow run ci.yml --ref <branch>` dispatched it and `static` reported
  (forge-merge's #3269 check-runs fallback). The dispatched `verify` failed — advisory,
  ignored per rule 3.
- **Checkpoint law in practice:** design comment → implement → gates → commit → mutants
  (after commit — mutateguard refuses dirty trees) → push + issue comment → browser
  proof → PR → forge-merge → prod poll → labels/close. One increment at a time.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park b` after the merge, from the worktree.
- Shift report: `SHIFTREPORT_NOTES=/tmp/forge/b-shift-notes.json SHIFTREPORT_PUSH=1
  node scripts/shiftreport.mjs`.
- Dev servers stopped with `scripts/devstop.sh` (:5178 lane, :5179 ad-hoc baseline).
- Lane worktree detached at origin/main at exit.
- #6423 closed with `shipped`; #6430 filed for QA (slices 11–12 polish).