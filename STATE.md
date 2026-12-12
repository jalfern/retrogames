# STATE — FORGE slot d — 2026-12-11 close-out (HEXWARDENS rung 9: the grudge hunts — #6167 merged ae4471c via #6442)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot d)

1. **HEXWARDENS rung 9 — the grudge hunt — LIVE.** PR #6442 merged ae4471c; #6167 stays
   OPEN (`building`, rungs 1–9 in). Prod verified the honest way: the served lazy-chunk map
   `Hexwardens-C9TR70ga.js.map` `sourcesContent` carries `grudgeHunt` / `THE GRUDGE HUNT` /
   `kind: 'hunt'` / the `lastSeen` hash ride — content grep, not chunk hash.
   - **The gap (rung 8's own tail):** "the stack only reorders STRIKE choice — a grudged
     killer does not draw a hunt across the map."
   - **The law:** exported pure `grudgeHunt(gs, u)` — the hottest LIVING grudged killer with
     a `lastSeen` trail (weight desc, ties by nearer trail; equal weight ⇒ equal tier+age
     under the rung-8 formula, so no freshness tie-break). Target is the TRAIL tile —
     `computeVision` rewrites it every turn the killer is seen. `cpuActUnit`'s chain gains
     the `hunt` slot: goal → intruder → fintruder → seen → **hunt** → perch → memory →
     probe. Zero rng; the trail rides `stateHash` (c/r/turn per entry).
   - **The narrowing, measured:** the strong law (hunt ABOVE `seen`) broke the ford floor
     (7/40 < bound 8). Narrow law (skirmish first, hunt the ghost second): ford 8/40 ✓,
     shrine 9/20 =, all-mission 30/100 =, wide 96/300 (−1, noise), stalls 0 everywhere.
   - **Proof:** hexwardenscheck 134 → **146/146** (12 rung-9 pins; each selector law has
     its own mutation-killing scene). **Gauntlet 11/11 mutants killed** on their named pins.
     Lint trio 0 errors, eslint clean on touched files, build ✓.
   - **The gauntlet earned its keep (run 1: 4 survivors):** a mutant target matched a
     duplicate line in the wrong function; the duty mutant missed the gate that already
     nulls hunt for duty-holders; and the A/B scene's two trails were 5 hexes out in
     overlapping directions — every landing tile within 5 of BOTH, neither pin fail-able.
     Fixed: diverging trails, two-sided redirect assertion, anchored mutant target, driver
     refuses ambiguous targets. Run 2: 11/11.
   - **README:** rung-9 section (law, narrowing, four-batch table, gauntlet, honest gaps) +
     Checks 134→146.

2. **Claim/resume:** #6167 claimed for slot d at session start; chain issue stays OPEN after
   merge (no `Closes`). QA polish pass **#6421 is OPEN** (rung 8) — per step 8b no fresh
   rung-9 polish issue filed; the open pass owns the backlog.

3. **Issue trail on #6167:** design comment → checkpoint `b277d86` (law + narrowing +
   batches) → checkpoint `625818e` (gauntlet diagnosis + run 2 + gates) → ship report with
   the prod map grep.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Open `feedback`
   items are QA-owned per #6178: an idle builder never picks up polish unasked.
2. **#6167 (HEXWARDENS chain) stays OPEN** — rung 10 needs a fresh measured target (README
   honest gaps + playtest): the trail is where the killer WAS seen, not a prediction (the
   hunt never leads a moving target); the fade window is uniform; the memory records who/how
   deep, not why (a bait still reads as truth); CPU-only law.
3. **The ford floor pin sits exactly on its bound (8/40)** — any sim behaviour change
   re-measures it before merge (#6421's recorded lesson).
4. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window;
   Jon's recorded default — six flagships stay).
5. **Nightly on main: check before merging** (rule 5 / 5a — `scripts/main-ok.sh`; red
   main outranks everything, 2-hour fix window, harness-only fixes taken without asking).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Carried: #5260
  (defaulted — six flagships stay), #1712/#3244/#2971 (waiting-jon, the ladder skips them).

## Lessons from this session (each cost something)

- **A pin that cannot fail is worse than no pin — it is a green light.** Both A/B pins
  passed under mutants that deleted the law they named, because the scene's two trails
  overlapped in range. The gauntlet is the only thing that catches this; eyeballing the
  pin names does not. Every scene with a competing-target law needs DIVERGING options and
  a two-sided assertion.
- **`String.replace` takes the first hit — anchor mutation targets.** The alive-check
  string lives in two functions; the mutant silently mutated the wrong one and "survived"
  untouched. Ambiguous targets must fail loudly (the driver now counts occurrences).
- **A law can live in two places.** Duty-outranks-vengeance is enforced by the gate on the
  `hunt` variable AND the chain order — mutating one alone is a no-op. Mutate the law, not
  one of its expressions.
- **Measure before shipping the strong law.** Hunt-above-seen cost a ford-floor win
  (7/40 < 8). The narrow law ships; the strong-law mutant now reproduces the regression on
  demand, so the decision is pinned, not just remembered.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park d` after the merge, from the worktree.
- Shift report: `SHIFTREPORT_NOTES=/tmp/forge-d-shift-notes.json SHIFTREPORT_PUSH=1
  node scripts/shiftreport.mjs`.
- Dev server on :5182 stopped with `scripts/devstop.sh` (the only stop path).
- Lane worktree left detached at origin/main (the prescribed post-merge lane state).