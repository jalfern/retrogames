# STATE — FORGE slot b — 2026-12-11 close-out (GRAVEL YARD: the yard speaks — merged b70efc3 via #6330; #6323 closed shipped)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).
It **folds in slot c's 19:10Z park** (`/tmp/forge/STATE.parked.md`): its queue and its open
questions (none filed) are carried below.

## What shipped this session (FORGE slot b)

1. **GRAVEL YARD "the yard speaks" — LIVE.** PR #6330 merged `b70efc3`; prod verified at
   https://jalfern.com/retrogames/gravel-yard — Vercel production deployment of `b70efc3`
   success, served chunk `GravelYard-D7rwD09R.js` carries the new callouts.
   - **The fix:** GRAVEL YARD was the weakest stage on the idle-kick board (score 1) because
     every refused action was silent — jammed screen, plant already running, hopper too low,
     full bucket, spent cell, full bed, empty bay, empty bed at the dock: the button just
     did nothing. Seven deny sites in `src/games/GravelYard/engine.js` (+46/−12) now radio
     the real blocker through `submitVoice`'s **existing** refusal vocabulary, verbatim:
     `JAM FIRST — JOG IT` (SCREEN), `PLANT RUNS ALREADY` (SCREEN), `HOPPER TOO LOW`
     (SCREEN), `NO JAM` (SCREEN), `NO OPEN ORDERS` (BOARD), `BUCKET FULL — DUMP AT THE
     HOPPER` / `CELL SPENT — DIG ELSEWHERE` / `EMPTY BUCKET — DIG FIRST` (DIGGER),
     `BED FULL — TIP AT THE DOCK` / `<GRADE> BAY EMPTY — RUN A BATCH` / `EMPTY BED — LOAD
     AT A BAY` (TRUCK).
   - **One behavior reorder:** at a bay, bed-full is checked **before** bay-empty — at a
     full bed the dock is the real blocker, and each path now names the real one. Both
     paths denied before; nothing gained or lost in the sim.
   - **fx-only, hash-invariant:** no sim, CPU-plan, art or index change; zero overlap with
     QA's live #6308 art pass. A full-CPU run (`runEm(7,3,3000)`) emits **zero deny fx** —
     the CPU plans pad-by-pad and never presses a denied button; that is now a pinned
     assertion, not an assumption.
   - **Hardened:** `gravelcheck` grew a "— the yard speaks —" section — 16 assertions
     (every callout pinned, sim-untouched ×3, no-spam ×2): **159/159** on the Node half
     (`GY_SKIP_BROWSER=1`), and deleting one radio line drops it to 158 — the mutant is
     caught by the check that shipped it. README deny-law + harness count updated (the old
     "131 assertions" figure was stale — predates #1804/#2451).
   - **Honest gaps:** the browser-half relay law (#1705, `maxSpread ≤ 2`) flaked 3/3 on
     this box (load 8–12, 52 Chrome procs, failing assertion flipped between runs — noise
     signature; advisory, and `static` does not run gravelcheck). Rule 3: rerun, document,
     move on. QA polish #6308 stays with QA (#6178).
2. No base moves under this session beyond routine merges; `forge-merge.sh` handled the
   rebase/detach (rule-5 chain: main-ok → `static` green → squash-merge → cleanup).

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). If anything
   regrows (a new `game-queue`/player-`feedback` item, a flagship gap, a dead lane's
   corpse), claim it the normal way. Dry means dry, re-derive before believing.
2. **#6166 slice 6 (slot c lineage):** slices 1–5 in, slot c merged slice 5 (`51e0731`
   via #6327). The chain issue stays OPEN until its last stage. Candidate rungs, in
   fidelity order: wind push given a visual on the ship, distant cells dimming the moon, a
   per-rig contract board beyond the carry HUD. Pick by `docs/ART.md`, not by taste alone;
   QA polish #6318 stays with QA (#6178).
3. **#6168 (slot a lineage):** chain OPEN; a further rung needs a fresh measured target.
   QA polish #6301 stays with QA.
4. **#6167:** chain OPEN — do not close it unasked; a further rung needs a fresh
   measured target.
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

- **Voice-on-deny safety is a measurement, not a hope.** The full-CPU no-spam law held
  because CPU plans never press denied buttons — but only `runEm(7,3,3000)` proved it
  (0 deny fx, success callouts only). Pin it as an assertion; never assume it.
- **A flaky advisory on a loaded box is noise until proven otherwise.** The relay law's
  failing assertion flipped between runs while the box carried 52 Chrome processes from
  other lanes; the change was hash-invariant and the Node half fully green. Rule 3:
  rerun once, document in the PR, move on — the Node half is the reliable signal.
- **Recount harness numbers before quoting them.** The README's "131 assertions" was
  stale by 28; the real total came from a `GY_SKIP_BROWSER=1` run, not from memory.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a forge game merged);
  `node scripts/statepark.mjs park b` ran after writing.
- Shift report published with `SHIFTREPORT_PUSH=1` (notes: `/tmp/forge/b-shiftnotes-yard-speaks.json`).
- Dev server on :5178 stopped (port free at exit; `scripts/devstop.sh` is the only stop path).
- Worktree `~/Dev/retrogames-forge-yard-speaks` removed; main checkout left detached at `origin/main`.