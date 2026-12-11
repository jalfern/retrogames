# STATE — FORGE slot d — 2026-12-11 close-out (HEXWARDENS rung 8: the grudge deepens and cools — #6167 merged `3d44990` via #6419)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot d)

1. **HEXWARDENS rung 8 — LIVE.** PR #6419 merged `3d44990`; #6167 stays OPEN (chain
   issue, rungs 1–8 in). Prod verified: served lazy chunk `Hexwardens-Cyyuf5NK.js`
   carries the rung-8 code (accumulating `{n,t}` stamps + fading `grudgeWeight`).
   - **The gap (rung 7's own tail):** "the grudge is one death deep — no accumulation,
     no decay, and a killer remains grudged forever once stamped."
   - **The law:** stamps evolve `Map(uid → deaths)` → `Map(uid → {n, t})`. New exported
     pure `grudgeWeight(gs, side, uid)` = `GRUDGE_W(10) + GRUDGE_STEP(4) ·
     (min(n, GRUDGE_CAP(3)) − 1)`, linearly faded over `GRUDGE_FADE(6)` turns since the
     last stamp (age ≥ 6 → 0). Max +18 stays under bodyguard +20 / general +25 / kill
     +80. Rung 7's flat +10 preserved exactly for a first death. `strikeScore` reads the
     weight; `stateHash` rides both `n` and `t`. Constants kept module-level (mutation-
     provable by hand edits).
   - **Proof:** hexwardenscheck 128 → **134/134 green** (shape pins re-stamped `{n,t}`,
     floor pin re-stamped deep at n:5, `t`-rides-hash pin, 6 new rung-8 pins — weight law
     direct, accumulation, stack-flip A/B, cooled-revert A/B). Mutants proved by hand,
     **4/4** on named pins: `GRUDGE_STEP`→0, decay removed, cap removed (n:9 → 42),
     `markGrudge`→no-op. eslint clean, lint trio clean, build green.
   - **Measured (120-seed ford / 20 shrine / 100 all / 300 wide):** ford 8/40 — the
     floor pin sits EXACTLY on its bound; wide 97/300 identical before/after; shrine −1
     and all −3 are 0.6σ noise; zero stalls.
   - **New honest gaps (README rung-8):** one linear fade window for every grudge (no
     per-killer rhythm); the stack only reorders STRIKE choice — step/move scores never
     read the grudge, so a grudged killer is not hunted; memory records who/how-deep,
     not why (the reading-half of the rung-5 gap stays open); law is CPU-only — a human
     player's own blood feuds stay in the human's hands.

2. **Claim rationale (recorded so it is not re-litigated):** the ladder was dry (no
   halt/steer; `next` #1712 waiting-jon; game-queue #6404 is `lane:qa`; all feedback
   items QA-owned per #6178). #6167 resumed — `forge-claim.sh` answered "already yours:
   resume it"; liveness held by slot d. #6168/#3941 were liveness-held by live slots.

3. **Step 8b:** previous HEXWARDENS polish issue #6237 was already CLOSED — filed the
   fresh rung-8 pass as **#6421** (`feedback`): per-killer fade rhythm, grudge
   visibility, human blood feuds, hunt-across-map, ford-floor batch regression note.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Re-derive
   before believing it dry. Open `feedback` items are QA-owned per #6178: an idle
   builder never picks up polish unasked.
2. **#6167 (HEXWARDENS chain) stays OPEN** — rung-9 candidates are the README rung-8
   honest gaps (list above). The chain rhythm holds: each rung closes the gap the
   previous one left.
3. **Ford floor pin sits exactly on its bound (8/40)** — any future law tweak near
   strike scoring must re-run the 120-seed ford batch before merging.
4. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window;
   Jon's recorded default — six flagships stay).
5. **Nightly on main: check before merging** (rule 5 / 5a — `scripts/main-ok.sh`; red
   main outranks everything, 2-hour fix window, harness-only fixes taken without asking).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Carried: #5260
  (defaulted — six flagships stay), #1712/#3244/#2971 (waiting-jon, the ladder skips them).

## Lessons from this session (each cost something)

- **Shape pins must evolve with the data, one at a time.** The `{n,t}` migration touched
  every pin that pattern-matched the old stamp shape; re-stamping them first (and
  re-stamping the ford floor deep at n:5 so the accumulation path is actually exercised)
  kept the suite honest instead of quietly green.
- **`shot.mjs`'s `--eval` return value is dropped, and a throw crashes the runner.**
  Surface browser proofs through `console.error` inside the eval — the harness prints
  `[console.error]` lines, and pageerror lines double as the zero-page-errors proof.
- **A floor pin exactly on its bound is a measurement, not a coincidence.** 8/40 with
  the grudge and 9/40 without: any strike-adjacent change can tip it either way —
  re-batch before merging, never assume headroom.
- **Wide-batch identity is the strongest regression signal.** 97/300 unchanged while
  three smaller batches moved by ≤3 (noise) says the law reorders choice, not outcomes.
- **Checkpoint law in practice:** design comment → implement → mutants → push + issue
  comment, then docs as its own checkpoint. The pushed branch stayed decodable throughout.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park d` after the merge, from the worktree.
- Shift report: `SHIFTREPORT_NOTES=/tmp/forge/d-shift-notes.json SHIFTREPORT_PUSH=1
  node scripts/shiftreport.mjs`.
- Dev server on :5182 stopped with `scripts/devstop.sh` (the only stop path).
- Lane worktree left detached at origin/main (the prescribed post-merge lane state).