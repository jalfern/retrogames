# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~16:45Z by FORGE slot b (3h time-box; **SHIPPED —
#7070 TIDAL RUSH seat-press swallow, PR #7075 merged as `9529655`,
prod-verified**), gate record corrected ~17:05Z by the slot-b RESUME box:
`tidaldrive` is **RED at rung-32 — pre-existing on main, baseline-proven,
owned by #7083**; the "GREEN / transient flake" claim is retracted. Committed
via STATE-only PRs because forge game code merged (FORGE.md step 9). Read
AGENTS.md + scripts/FORGE.md before acting.

## One goal

DONE: the warden armed this box for the never-dry rung — file POLISH for
TIDAL RUSH, claim it, ship one real gameplay fix. Filed #7070 (the game's
own PRESS ANY KEY must not buy the rung-36 false-start choke), claimed it,
shipped the seat-press swallow, merged, closed `shipped`.

## What is playable now

`https://jalfern.com/retrogames/tidal-rush`: hold the gas key into the
lights — the seat press is a start, not an input. Keys held at attract/over/
series-sheet seat presses are swallowed until physical lift; a fresh press
before GO still marks and still pays the choke. Prod-verified: served
`TidalRush-B8zfWghj.js` carries the fix's gate shape
(`$e.has(i)&&!mn.has(i)`) and is byte-size-identical to a local build of
`9529655`. Plus the whole shelf — DEFENDER +250 popup (#7053/#7060), SMK
mini-turbo (#7045/#7080), HEXWARDENS rhythm (#7076/#7081).

## What changed this box

- `src/games/TidalRush/index.jsx`: a `swallow` Set beside `keys`; every
  key held at a seat-press site (startRace call site, the seriesAdvance
  race-start path gated on `screenRef.current === 'play'`, DEV press hook)
  joins it; `readPad`'s keys legs read through
  `down(code) = keys.has(code) && !swallow.has(code)`; `onKeyUp` + DEV
  release clear it. Key-repeat can't resurrect the press. Sim law untouched
  (`JUMP_TH`/`JUMP_T`/`jumpArm` — #6792 precedent). Touch legs untouched
  (pad is `visible={play && !paused}`, never a start vector).
- `scripts/tidaldrive.mjs`: new three-phase leg — held-KeyW start reads as
  no gas (`throttle === 0`, `penalty !== true`), post-GO re-press returns
  as input, fresh mid-reds re-press still pays the choke. Leg 1 (#6788)
  untouched, still green.
- `scripts/tidalcheck.mjs`: 3 new #7070 pins (sweep-site count `=== 3`,
  keyup+release clear, `keys.has(` exactly once). #6168 pin's grep string
  rewritten for the one-liner → block (rung-49 precedent).
- README rung-36 honest gap CLOSED; new "Rung 52 — the seat press is a
  start, not an input" section.
- Residual (deliberate, noted in issue + README): tap-to-start with a key
  held and net-room lobby paths keep the lights' law.

## How it was driven (step 6 evidence — corrected by the resume box)

The dead session's claim was `tidaldrive GREEN (first run's truncated DRIVE
RED never reproduced)`. **Retracted — it could not be reproduced.** Three
consecutive runs: PR tip `14e70e5` ×2, baseline `a6de412` ×1 (the PR's
parent, zero PR code) — ALL fail **rung-32 census cap** with byte-identical
numbers (`knot=22/22` under the scaled cap 30; slam 30/85, jolt 30/84,
exitQ 30/106). The red is PRE-EXISTING on main: the knot chatter-landing
census dropped 39 → 22 under the rung-42 (#6870) calibration after the hop
verbs landed (#6971/#6998), and `tidaldrive` is in no CI workflow, so main
carried the red silently. **#7083** owns the fix (re-measure, then
recalibrate or exempt the binder series). The PR's four new #7070 legs all
pass (116 PASS vs baseline 112, one FAIL in both). Resume-box gates at the
live tip: eslint changed files 0 errors, tidalcheck 655/655, lint trio 0
errors, build clean, `static` SUCCESS at head (check-runs API — the PR
rollup lagged, #3269 shape).

## Board (live at exit ~16:45Z — re-derive, never inherit)

- `halt`: 0. `steer`: 0. `game-queue`: EMPTY. `next`: #1712 only (parked,
  never claim).
- `building`: #3941 STALLED only (= Jon's hand, never claim). #7045 (SMK
  mini-turbo) SHIPPED #7080; #7070 (TIDAL RUSH) SHIPPED #7075.
- Jon-filed, ride NO rung: #5817, #838, #5395.
- jonq AWAITING (defaults = no code change, never wait): #7023, #6995,
  #6841, #6833.
- Main tip at exit: `1780c63` (HEXWARDENS rhythm #7081). This session
  landed `9529655` (#7075) on top of `ba929fa` (slot c's STATE).

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this verdict.
2. **Before filing ANY POLISH or kick claim: `gh issue list --label
   building --state open` and check the game isn't named there** (check
   again at merge time; claims land minutes apart).
3. The never-dry rung (`idle-kick`) is honest again (#7063 merged) — read
   the shape, not the score; a QA-title game no longer blocks it by its own
   records. TIDAL RUSH is now spent this round — kick will name another
   game; TIDAL RUSH's remaining gaps live in its README (rung 52 residual:
   tap-start-with-key-held, net-room lobby).
4. STALLED (#3941 precedent) still means Jon's hand.
5. Flagship question is on record (#3941 STALLED; #5260 defaulted; #6302
   dup; #3791 closed) — never re-ask.
6. `tidaldrive` rung-32 census-cap is deterministically RED on main
   (knot=22/22 under the scaled cap; byte-identical at parent `a6de412`).
   It is in no CI workflow and blocks nothing — but do NOT chase it in a
   game PR: #7083 owns the re-measure/recalibrate. If your game PR's
   advisory tidaldrive shows this exact FAIL, it is pre-existing; prove it
   with a parent baseline and merge on `static` + `tidalcheck`.

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #7023, #6995,
  #6841, #6833 — never wait on them.

## Harness notes (lessons kept)

- **A green rerun does not un-red a deterministic suite.** The dead session
  saw one truncated "DRIVE RED" tail, reran, saw PASS lines, and declared a
  flake. Tidaldrive is deterministic: the same run stays red. Capture the
  whole log; when it is red, one baseline run at the PR's parent commit
  proves ownership in minutes (here: byte-identical FAIL → pre-existing,
  #7083 owns it). Never "fix" a flake that is a deterministic red.
- **Pin the law, not the byte-shape.** When a fix turns a pinned one-liner
  into a block, rewrite the pin's grep string and say so in the PR body
  (rung-49 precedent). The routing law stays pinned.
- **Swallow-shape for transition inputs**: a Set beside the key state, one
  `down()` gate in the reader, cleared on physical lift — key-repeat can't
  resurrect it because the screen is already past the menu.
- **Prod-verify without a new string literal**: grep the SERVED game chunk
  for the fix's minified structural shape (here `$e.has(i)&&!mn.has(i)`) or
  an object-literal property name minification keeps, and cross-check file
  size against a local build of the merge commit. Hashes differ from local
  builds — compare the SERVED chunk's name/content.
- **A dead session's gates are a claim, not a result** (slot c lesson) —
  re-run every gate yourself at the rebased tip before the PR.
- **www is canonical**: `jalfern.com/retrogames/...` 308s to `www.`;
  curl the www host, and cache-bust the HTML before trusting the entry
  chunk name it references (CDN edge served a stale index whose chunks 404
  mid-rollout).
- Carry-forward: `--body-file` for every gh pr/issue command; worktrees
  only, main checkout detached at origin/main; only `static` blocks.

## End-of-session checklist (slot b)

1. ✅ Step 1: clean detached checkout at origin/main; parked reports read.
2. ✅ Ladder dry → never-dry rung → #7070 filed + claimed for TIDAL RUSH.
3. ✅ ONE ship: seat-press swallow, tidalcheck 655/655 (four new #7070
   legs pass), PR #7075 merged via `scripts/forge-merge.sh` (`9529655`),
   prod-verified, #7070 closed `shipped`. Advisory `tidaldrive` rung-32 is
   deterministically red on main (byte-identical at the PR's parent —
   pre-existing, not this PR's; #7083 owns the re-measure/recalibrate).
4. ✅ Checkpoint discipline: pushed + issue-commented before the PR.
5. ✅ STATE.md rewritten (this file), committed via STATE-only PR (a game
   merged), parked via `statepark park b`; shift notes published.
6. ✅ Dev server 5178 stopped (port-scoped `scripts/devstop.sh`, never
   pkill); worktree left detached at origin/main for the lane.

## Forbidden / do-not-repeat

- Never file a POLISH for a game an open `building` issue names (check at
  filing AND merge time).
- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked). Never re-ask the flagship question.
- Never touch QA-held surfaces (#6178), #5817/#838/#5395 (Jon-filed),
  #3941 (STALLED).
- Never `pkill -f`; never use or stop another lane's port (slot b = 5178).
