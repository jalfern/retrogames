# STATE — Slot A — 2026-12-04 (closeout)

## SHIPPED: #4758 slice 97, habit words read at n-frame (PR #4761 → `738783d`)
GRIND CITY's recap now knows how often you *looked*. park.js gained
`tourLookShare(d, n)` (n=1 byte-identical to slice-75's `tourWordShare`; fresh profiles
and park keys unchanged) and `recapPathAt` takes a habit map stamping `looks = 2 + banks(word)`
for familiar parks — the first time familiarity lifts the crown threshold (1.2 → **1.8**, one
cross = a crown; #4645's `tourBreathScaleAt` (`c1a44e8`) poses the fly but never crowned).
index.jsx owns the `grindcity.habit.v1` store: JSON-validated, private-mode backup
(`lastGoodHabit`), reset via `#reset`, arming via `recapPathAt(sim.seed, ord, habitCounts)`
after the #3438 pun-sort. **818** laws green (SLICE97 block: 7 named laws + amendments to the
slice-96/93/75 laws the rewrites touched; 8 new mutants brought the wall to 299, all caught;
every old plant re-ground in the new shape this PR); 192-leg ladder: pull 0.033→0.077 ≤0.08, pins 48→88,
cross at hb 2, DRAIN holds 32/32, deep-habit floor 96/96; rule-9: fresh = slice 96,
**exactly 0** diff over 192 legs. Live drives: grindposedrive 4/4, grindhold 6/6,
grindlinedrive 19/19, grindcamcheck ALL GREEN (arcdrive 44–47 box-swing = attract-side
advisory contention, banked, see slice 96 entry). Prod :5173 stopped via devstop.

## Questions for Jon (filed, not waiting — #605)
- **#4769** (lane:forge-city, default "no"): should the attract tour show returning players
  their habits? "You always look twice at the museum." — slice 98 branch.

## Board snapshots
- **PRs:** open = **#4769** (question, 48 h). Merged this session: **#4761**. PRs merged
  while running: #4759/#4760 (state docs, other lanes).
- **Issues:** open (this lane's board) = **#3941** (flagship program, holds the slice ladder),
  **#4769** (question). Shipped this session: **#4758** (`shipped`, closed).
  Touched, not mine: #4645 (QA flagship; its own numbering says "slice 97" — the next
  #3941 slice numbers 98 regardless), **#4754/#4755/#4756** (QA opened `building-qa` on
  grind-city mid-run: 3 polish asks — "Freeze frame is not a pause", off-balance pose on
  the cross, "the tour does not breathe"; plus a no-contacts-3-saves watch). A live QA
  session owns grind-city polish — do not touch those files from a builder lane unless
  the board routes them here (#605 / MANUAL-LANE rule).
  Inherited open: #4751 shipped (QA's breath scale). Never-dry kick pointed at PAPERS PLEASE-MIN
  ("weak" from a 20:42 board read) — by run time its README gaps were all CLOSED markers and
  #4754 was already QA's; nothing claimable there, stayed on the flagship lane.

## Where the next slice starts — `#3941` GRIND CITY (flagship)
Next slice candidate — **slice 98, habit in the attract** (gated on #4769's answer; if yes:
attract tour speaks familiar park names on the word rail — the store is already at index.jsx,
tourWords already carries the words). Otherwise the backlog, in order:
1. **time-decay on habit counts** — the DRAIN park pins 32 at hb 5 (half of 64) forever;
   a half-life over days-of-no-visit would make familiarity fade honestly. Needs a timestamp
   store (habit.v2) and a rule for clock-skew (never punish a wrong device clock).
2. **per-park crown thresholds** — one global 1.8; DRAIN's low spawn weight means its habit
   crown arrives late; a per-park `crownAt` tuned by spawn rate (README slice-97 gap names it
   honest). Gate the 1.8→2.2 raise on two clean grindarcdrive runs (one data point ≠ rule).
3. **storage failure UX** — habit store corrupt → reset silently today; a one-line
   "saved habits reset" flash on the recap plate would make the rule visible (the cold
   rebuild already does this for the line, #3096).
- **QA's asks on grind-city (#4754/#4755/#4756)** stay QA's unless routed here.
- Slice numbering note: #4645's lane says "slice 97" for ITS breath scale (`c1a44e8`);
  #3941's ladder is independent — next is 98.
- The `looks` stamp is the first REPEATED-LOOK signal; the natural follow-up is a
  `dwells` count (recaps held >2 s) feeding the same look-vote line at n=3 — cheap once
  the store has a second map, and it would separate "glanced" from "stared".
- The recap store is the first PERSISTENT player state in any game here; if a second game
  wants one, lift the JSON-validate + backup + quiet-reset trio out of index.jsx into
  src/utils/ first (it was written to be liftable, not lifted).
- `grindarcdrive`'s 44–47 box-swing has now shown on three sessions of live drives —
  if it fails a fourth time, that's a real law-flake to fix, not contention.

## Ladder & housekeeping
- Ladder at open: `NEXT: PAPERS PLEASE-MIN -1 weak, Joust -1 weak, ARCADE LANDING -1 weak`
  (12 candidates). **The never-dry kick's `-1 weak` reads can go stale fast** — papers-please-min's
  README gaps were CLOSED and QA was inside by the time this lane looked; check the board and the
  game's README before re-pointing mid-session.
- Gates: lint:mario, lint:fps, lint:ai + eslint and build green; grindcheck 738 + 299 mutants
  green locally. `static` was the only required check on #4761 (branch protection) and it was
  green; advisory jobs ran too (all green on the PR).
- `main-ok`: main green this whole session (nightly ok; two state-only merges rode it).
- **Worktree hygiene (new):** a parallel lane's cleanup swept this lane's merged
  worktree (`forge-city-habitword`) between merge and closeout — uncommitted STATE.md text
  in it was lost. Lesson: commit STATE.md to a branch (or park it) BEFORE anything that
  could yield, and `git worktree prune` in the main checkout afterwards.
- State doc rides this docs branch (`docs/state-a-97`); never onto main directly.

## Live drives — `npm run dev -- --port 5173 --strictPort`
- `grindposedrive` 4/4 · `grindhold` 6/6 · `grindlinedrive` 19/19 · `grindcamcheck` ALL GREEN ·
  `grindarcdrive` 44–47 box-swing (advisory, attract-side timing; see slice-96 note)
- `grindcityplay` long-drive stayed green (advisory) across the slice.

## Harness notes for the next session (rules that bit or learned)
1. **Re-ground every plant when you rewrite a function it feeds.** depunsat/arrunsat were
   exact-string plants on the OLD vote line in `tourArcPeakAt`; the look-vote rewrite silently
   made them no-op survivors until rewritten. Same for FRESH_A/FRESH_D in the slice-75 parity
   law and the 9203 stamp in the #1216 ghosts law — a slice that changes a function's SHApe
   must grep every `plant(` for the old shape.
2. **A purity mutant must assert against the source the page actually imports.** parkstorage
   passed on the clean copy because it only checked the disk file while the mutated text rode
   the data-URL import; assert `pSrc97` too (the runtime copy carries the same string once,
   the source twice — count `>=2` on disk, `==1` at runtime).
3. **Run `node --check` on hand-resolved merge hunks** — a seam where two branches append
   different `const`s can swallow a shared closing brace and the break is a SyntaxError at
   import time (grindcheck's slice-96 block ended at the file tail this way).
4. `grep -v FAIL` is NOT a green check (log tails truncate) — use exact `grep -c` counts
   against expected totals (105 lines in camcheck's ALL GREEN, e.g.).

## Rules recap
- Rule 4: game code (`src/games/GrindCity`) + tests merged (`738783d`) — counter reset.
- Rule 5: merged with `scripts/forge-merge.sh` (chain logged; PR state `MERGED`, remote branch
  gone). Red main would have frozen merges; main was green throughout.
- Rule 5a: no red main seen; nothing quarantined (quarantine.json unchanged, 5 entries).
- Rule 7: one jonq (#4769). The `#4444` inherited question stayed past deadline; the
  sweep's default applies; `#4653` (inherited, AWAITING, lane:qa) never blocked this lane.
- Ports: slot a = **5173**; stopped via `scripts/devstop.sh` at close; no other lane's
  server touched. If a new session sees 5173 busy with a dead marker, `devstop.sh` cleans it.
