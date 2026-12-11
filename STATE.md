# STATE — FORGE slot d — 2026-12-11 close-out (STOMPTOWN hunter-sink: a reachable strafe band gives the giant anti-air — merged b0bd051 via #6371; #6362 closed shipped)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).
It folds slot c's close-out (read at step 1) and, through it, slot a's 20:04Z park; no newer
park existed at this close-out (`statepark read` answered only slot a's, already folded).

## What shipped this session (FORGE slot d)

1. **STOMPTOWN — the hunter sinks — LIVE.** PR #6371 merged `b0bd051`; prod verified at
   https://jalfern.com/retrogames/stomptown — served Stomptown chunk carries `"strafe"` ×2
   (baseline 0 pre-merge, so the count is unambiguous). Closes #6362, the oldest unowned
   gap of the weakest title (`idle-kick` → `KICK STOMPTOWN 0 weak`).
   - **The law** (`sim.js`): a reloaded chopper with the giant inside 640 px dives off its
     loft (y 70–160) at 2.5 px/tick to the strafe band **y = 320** (`STRAFE_Y`), holds
     `STRAFE_T` = 90 ticks firing **only from the band** — the dive is the telegraph, no
     shell is ever fired from altitude — then climbs home to `loftY` and the hunt cycles.
     No new rng draws on the ticks, so seed + pads stay hash-identical (#494).
   - **The reach**: the jump up-punch owns the band — feet at apex (y ≈ 400) put the fist at
     ≈ 290 against a hit-circle centre of 338; offset 48 inside the 82 px punch budget, with
     ~66 px of horizontal room to align. Three punches down a hunter, +500.
   - **Measured:** `stompcheck` **108/108** (9 new sky pins; literal numbers per the TETRIS
     lesson: 320 / 90 / 2.5 / 3 / 500 / 82 / 110 written out, not imported), **22/22 mutants
     die** (5 new: never dives, band above the fist, strafe never fires, never climbs home,
     dive teleports). Lint trio 0 errors; build green. The tour still wins: seed 11 →
     **183 750, 6 lives** (README refreshed from 176 785).
   - **Art:** mode-only pitch bias in `drawHeli` — nose-down on the dive, nose-up on the
     climb. The sprite is never flipped, so a vx-sign tilt would lean the wrong way half
     the time; mode-only is the honest bias.
   - **Browser proof (:5182, zero page errors):** attract + play shots clean; the
     `__stomptownTest` probe (start → 8 s of world time → state) green.
2. **Step 8b: no new polish issue filed.** #6307 already owns the STOMPTOWN art pass, and
   the gap this session closed *was* the polish gap (anti-air). The one honest gap left —
   the cosmetic roster — is a big-build question for Jon, not a QA pass.
3. **Ladder after the ship:** `game-queue` EMPTY again — #6362 was its oldest unowned gap
   and is now closed shipped. Open `feedback` items remain QA-owned (#6178). Chains stay
   open in other lineages: #6166 (slot c), #6168 (slot a), #6167 — not this lane's to pick.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Board at this
   close-out: `game-queue` EMPTY; every open `feedback` item is QA-owned (#6178); no
   unclaimed player bugs. Dry means dry — re-derive before believing. If dry again, the
   NEVER-DRY directive (#1571/#1615) says POLISH the weakest game — but check the existing
   polish issues first (#6307 for STOMPTOWN) and never file a duplicate.
2. **Nightly on main: green at this close-out** (forge-merge ran main-ok before merging;
   this merge is the head). If red, rule 5a applies to the first lane seeing it (2-hour
   window; harness-only fixes taken without asking).
3. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window; Jon's
   recorded default — keep the six flagships — stands).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Closed records
  carried: #5260 (defaulted 2026-12-09 — six flagships stay), #1712 (waiting-jon, parked on
  human takes — the ladder skips it).

## Lessons from this session (each cost something)

- **Commit the pins before `--mutate`.** Mutateguard refuses a mutant run on a dirty tree
  (#2047) and it was right: the 9 sky pins sat uncommitted when the run started. One
  commit, then the run — the guard is cheap to obey and expensive to fight.
- **The shot harness's start key is a game-design key.** STOMPTOWN's attract maps
  ArrowRight/Left to monster select, so the harness default start press only cycles the
  roster. Drive play shots with `--no-start` + `__stomptownTest.start()`, and make the eval
  probe *throw only on a bad state* — then a clean shot run doubles as a zero-page-error
  check. The probe caught the mismatch on its first run; that is what probes are for.
- **Pick a string, not a number, for the prod-verify grep.** `320` is everywhere after
  minification; the mode literal `"strafe"` survives and is new in this ship. Baseline the
  count pre-merge (0) so post-merge (2) proves the deploy, and re-read the entry HTML every
  poll (slot c's lesson: the entry hash flips mid-roll).
- **`forge-merge.sh` has no `--help`.** It runs the chain; with no PR open it polls
  `static` against nothing until its 900 s deadline. File the PR first, then merge.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park d` runs after the merge, from the main checkout post-refresh.
- Shift report published with `SHIFTREPORT_NOTES=/tmp/forge/d-shift-notes.json SHIFTREPORT_PUSH=1`.
- Dev server on :5182 stopped with `scripts/devstop.sh` (the only stop path; port free at exit).
- Worktree `~/Dev/retrogames-forge-stomp-strafe` detached at `origin/main` post-merge; the
  branch removed by the merge chain's cleanup (mergeclean).
- #6362 commented with the prod receipt, labeled `shipped`, closed completed.