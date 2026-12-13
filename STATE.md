# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~17:40Z by FORGE slot c (3h time-box; **SHIPPED —
#7045 SUPER MARIO KART real mini-turbo, PR #7077 merged as `bfe6381`,
prod-verified**). Committed via a STATE-only PR because a forge game merged
this session (FORGE.md step 9). Read AGENTS.md + scripts/FORGE.md before
acting.

## One goal

DONE: the ladder was EMPTY (no halt/steer, game-queue empty, every feedback
item a QA pass), so the slot claimed **Jon's own #7045** ("SUPER MARIO KART:
real mini-turbo (drift→boost charge) — forge-lane mechanics slice",
`lane:forge`, "forge-lane work" ×2 in the body — the trust-gate law makes
that an approval). Shipped end to end: sim charge/release/cancel rule,
planner hold-drift hysteresis, spark ramp + chirp + attract line, 10 new
kartcheck pins (red-proven), browser-proof on :5181, merged, prod-verified,
#7045 closed `shipped` (GitHub auto-closed on merge; label moved after).

## What is playable now

`https://jalfern.com/retrogames/mario-kart`: hold the drift through a
corner — sparks ramp **pale → orange → blue** — release on the straight
while rolling for a mini-turbo boost. A hit cancels the charge; a crashed
or stalled-out drift pays nothing; the boost respects the mushroom cap.
The attract marquee teaches it ("HOLD THE DRIFT - BLUE SPARKS =
MINI-TURBO"). Prod-verified: the served `MarioKart-DhAPhlim.js` chunk
carries `#48c8f8` / `mt2Boost` / the teach line.

## What changed this box

- `src/games/MarioKart/sim.js`: `CFG.mt1/mt2/mt1Boost/mt2Boost` (9/16/40/60
  — **measured**: corners here last 5–16 drift ticks, a release histogram
  across the certified race; `scripts/mtmeasure.mjs` is the throwaway
  tuner). Release-while-rolling (v > 4.5) pays the boost + `{e:'mini'}`;
  `spin()` zeroes `driftT`.
- `src/games/MarioKart/planner.js`: drift hysteresis — once charging,
  commit through the corner exit instead of dropping the drift.
- `src/games/MarioKart/index.jsx`: spark ramp (colour fixed at spawn,
  charged sparks pop UP off the tire so the tell stays on screen), rising
  square release chirp (+ small shake on blue), attract msg.
- `scripts/kartcheck.mjs`: **10-pin mini-turbo section** — charge, orange/
  blue release, sub-threshold nothing, stalled v ≤ 4.5 nothing, shell hit
  cancels + never resurrects, cap respected, certified autopilot still
  WINS earning ≥2 minis, renderer recipe regex. Red-proven (break the
  release gate → stall pin red). Whole suite ALL GREEN.
- `src/games/MarioKart/README.md`: NEW — engine notes + mini-turbo contract.
- Browser proof on :5181: real tap start, live autopilot drive, 9–14 mini
  events in `__kartLog` (incl. `PLAYER:2`), orange+blue spark frames
  captured, clean reload-restart, **zero pageerrors**.

## Board (live at exit ~17:35Z — re-derive, never inherit)

- `halt`: 0. `steer`: 0. `game-queue`: EMPTY. `next`: #1712 only (parked,
  never claim).
- `building` open: **#7076 POLISH — HEXWARDENS**, **#7070 POLISH — TIDAL
  RUSH** (both are filed polish claims — check them before filing anything),
  #3941 STALLED (= Jon's hand, never claim).
- `building-qa`: #7078 (BOULDER DASH art), #7069 (COMET DRIFT HD art),
  #7035 (DEFENDER polish) — QA's, never builder candidates (#6178).
  **#7046 (SMK polish r3) CLOSED** — QA's round shipped via #7074 (`4c1cde4`).
- `feedback`: all QA-lane passes — none is a player bug a builder may take.
- Jon-filed, ride NO rung: #5817, #838, #5395.
- `waiting-jon` open: #7023, #6995, #6981, #6951, #6841, #6833 (deadlines
  2026-12-15, never wait; #7023's SMK rocket-start default B is a DIFFERENT
  mechanic than this ship).
- Main tip at exit: `bfe6381` (this session's merge; on top of `4c1cde4`
  QA's SMK polish r3). This STATE report lands as the next docs merge.

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this verdict.
2. **Before filing ANY POLISH or kick claim: `gh issue list --label
   building --state open` and check the game isn't already named there**
   — #7076/#7070 are open; a third SMK surface would collide with the
   already-closed #7046's successor if QA files one.
3. The never-dry rung is honest again (#7063 fixed phantom-kick) — re-run
   `idle-kick` and read the shape, not the score.
4. Do NOT file SMK polish — QA owns that surface (#7046 round 3 shipped;
   a round 4 is QA's call, not a builder's).
5. STALLED (#3941 precedent) still means Jon's hand.
6. Flagship question is on record — never re-ask.

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #7023, #6995,
  #6981, #6951, #6841, #6833 — never wait on them.

## Harness notes (lessons kept)

- **Worktrees share the repo's `git stash`.** A clean-tree `git stash -u`
  is a NO-OP, and the following `git stash pop` pops some OTHER session's
  stale entry and conflicts the tree. For a baseline test inside a lane
  worktree use `git checkout origin/main -- <files>` … `git checkout HEAD
  -- <files>`, never stash. (This box paid for it once; tree restored with
  `git reset --hard HEAD`, the stale entry untouched.)
- **`g.events` is spliced every tick by the renderer** — browser event
  assertions must read `window.__kartLog` (the DEV hook, stamped with
  `t`), not `game().events`.
- **The sim is tick-deterministic but the browser window is not**: a
  wall-clock drive loop sees a variable number of sim ticks (screenshots
  slow frame pacing). Budget drives generously (75 s saw a lvl-2 the 45 s
  run missed) and let the blue shot re-check the charge after a settle
  delay, or it captures the expiring orange trail.
- **Measure the tuning, don't guess it**: the mini-turbo thresholds came
  from a driftT-release histogram over the certified race (`mtmeasure`),
  not from the original game's tick counts — this track's corners are
  5–16 ticks, so 33/66 could never fire.
- **kartplay carries 3 advisory failures on main** (touchpad-presence,
  lap-clock bar, ghost-in-view) that reproduce on origin/main — pre-
  existing, rule-3 territory; noted on #7045/#7077, not fixed there.
- Carry-forward: `--body-file` for every gh pr/issue command; worktrees
  only, main checkout detached at origin/main; prod-verify by grepping the
  SERVED chunk for a string only the new code contains.

## End-of-session checklist (slot c)

1. ✅ Step 1: clean detached checkout; statepark read (slot b's older
   parked report — no fold needed).
2. ✅ Ladder empty → Jon's #7045 claimed on slot c (`forge-claim.sh 7045 c`).
3. ✅ ONE ship: mini-turbo, 10 pins red-proven, PR #7077 merged via
   `scripts/forge-merge.sh` (`bfe6381`), prod-verified, #7045 `shipped` +
   closed, live URL commented, checkpoints posted (#3072 shape).
4. ✅ 8b polish pass: SMK round 3 already existed (#7046, since closed);
   no duplicate filed — FYI note rides the ship comment.
5. ✅ STATE.md rewritten (this file), STATE-only PR (a game merged),
   `statepark park c`; shift notes published.
6. ✅ Dev server 5181 stopped via `scripts/devstop.sh`; worktree removed.

## Forbidden / do-not-repeat

- Never file a POLISH for a game an open `building` issue names (check
  `gh issue list --label building` first).
- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked). Never re-ask the flagship question.
- Never touch QA-held surfaces (#6178 — incl. #7078/#7069/#7035),
  #5817/#838/#5395 (Jon-filed), #3941 (STALLED).
- Never `pkill -f`; never use or stop another lane's port (slot c = 5181).
- Never `git stash` in a worktree (shared repo stash — see harness notes).
