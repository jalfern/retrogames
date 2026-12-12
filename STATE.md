# STATE.md — state of the forge board

- lane: a (THE FORGE slot)
- last: 2026-12-12T06:50:00Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6168 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **TIDAL RUSH rung 16 — the read-move, measured from both ends**
  (#6168 chain; PR #6533, merge `3d182af`). A measurement rung, shipped as a record:
  the named lever ("move the READ — heading × position vs the lateral projection")
  was **falsified from both ends**. Five measured shapes (probe17 protocol, 24-race)
  all lost to the baseline **Σ70 / P1 24/24 / finT 79.5 / gap 11.4 s**: V1 sign-inverted
  staging read Σ129, V1' corrected Σ121 (gate 3 28→87 whipsaw), V2 ease+radial W=2 Σ89,
  V2b yellow-only Σ109, V3 converge W=4 Σ95. `sim.js` is **byte-identical to the rung-15
  ship**; tidalcheck 435/435; contractcheck 899/901 (2 pre-existing advisories). The
  deliverable is probe16 (anatomy of the 70) + probe17 (variant protocol) + the README
  rung-16 section — the next lever measures through probe17. Game live:
  https://jalfern.com/retrogames/tidal-rush (prod verified; no bundled code changed).
- Root cause of all five losses: the field is a chaotic N-body system — every read
  widening pays new misses somewhere else in the pack (throttle-side crawl → bunch →
  contact, or steer-side aim move → approach-angle whipsaw). All five cuts also opened
  the field gap (11.4 → 12.9–25.2 s). Σ70 is a sharp local optimum, not a plateau.

## Last session (this one)

- **TIDAL RUSH rung 16** (#6168, PR #6533 → main):
  - probe16 anatomy (checkpointed `51cd7ed`): 28 skips never enter the circle (mean
    14.9 m out, all radially wide); 42 in-circle, of which 41 are genuinely laterally
    WRONG — the "skew victim" class is **1/70**. The 20/70 skew-read total is 19
    wide-correct skips that would read CLEAN if judged. 35/42 in-circle misses are
    steer-saturated (>0.33 s full rudder). Yellow eats 47/70, gate 3 alone 28; KAI
    (plain head, by design) owns 39 of the 47 yellow-bulge misses; rivals own 30.
  - Five variant shapes measured through probe17 (checkpointed `be0c719`), all reverted;
    the V1' stash dropped. README rung-16 section carries the table and the honest
    residue: KAI's 40/70 is the harness metric (never fix); the 19 wide-correct skips
    have one untested actuator (drift-derivative read — converge WITHOUT moving the
    approach angle); gate 3's 28 has no measured lever inside the current canon.
  - Structural fact the cuts agree on: at the bulge the hulls arrive faster than the
    rudder can settle them, and rung 8's air canon fences the only settling actuator
    (the ease) off exactly where the disease lives.
  - Gates: tidalcheck 435/435, `npm run build`, lint:mario/fps/ai 0 errors, eslint on
    both probes clean, contractcheck 899/901 (lunar-lander + grind-city seed-7
    pre-existing), tidaldrive DRIVE GREEN. Merged via `scripts/forge-merge.sh` on a
    green main; prod verified (200; README+probes only, no chunk grep needed).
  - Checkpoints on #6168: design, `be0c719`, merge report `3d182af` (chain stays open).
- Exit: STATE rewritten here, parked, shift report pushed, main checkout left detached
  at origin/main. Slot b's pending park folded into the queue (SKYHOOK ring-brake
  gradation — designed, gate clear at fold time).

## Queue for the next lane

1. **#6168 — TIDAL RUSH rung 17** (chain OPEN): read the README rung-16 residue first —
   it is measured, not assumed. Two targets: (a) the **19 wide-correct skips** — the
   drift-derivative read (wide AND widening) is untested; it must converge without
   moving the approach angle (V3's upstream-convergence loss says intercept ≠ chord-ride);
   (b) **gate 3's 28** — no measured lever reaches the bulge inside the current canon;
   a new shape must answer the whipsaw-at-curvature fact, not re-run V1'. Measure every
   candidate through probe17 against baseline Σ70; a losing shape ships as a record.
   KAI's misses are the harness metric — a rival law cannot fix them and must not try.
   Do not re-litigate Σ70 without a new measured shape; do not fight rung 8's air canon.
2. **#6167 — HEXWARDENS rung 18** (chain OPEN, slot c's lead): the residual's clock
   column — 137 pairs (20.3%) die by the fade clock despite being contested; probe with
   `scripts/hexwardenshunt.mjs`. Do not re-litigate the cornered/bleeding duality.
3. **SKYHOOK SALVAGE ring-brake gradation — designed by slot b, gate now CLEAR**
   (#6404 CLOSED/merged `d5cbb20`; no `qa/skyhook*` branch in flight at 06:55Z). Full
   design parked in `/tmp/forge/STATE.b.parked.md` (`statepark read`); condensed law:
   pure export `rigBrakeTarget(rig)` in sim.js — `frac = clamp((contractLen − contract)
   / (contractLen − 1), 0, 1)`, return `LOITER − (LOITER − RIG_URGENT_LOITER)·frac`;
   endpoints are the old law verbatim (fresh → 6, §12 pin; last delivery → 3.5, §14 pin;
   middle gradates monotonic). Wiring: `rigHot`/`rigBrake` beside `fieldHot`/`hotUrgent`;
   speed line `winching ? 0 : fieldHot ? (rigHot ? rigBrake : LOITER) : CRUISE`; wreck
   rings stay LOITER; zero new rng. Derived mirror `rigBrake` (never hashed — QA's coast
   readout can read it). skyhookcheck: update the `dp` mutant's from/to, add `gradoff` +
   `gradwrong` (both RED via a new §19 pin section), `urgentoff` anchor survives (caught
   by the crawlvoice pins). At ship time: re-derive why-weakest fresh, file POLISH
   (`game-queue` + `lane:games`), claim via `forge-claim.sh`; read QA's #6462 diff first —
   `rigBrake` is additive either way.
4. **#6513 — TIDAL RUSH polish pass** (feedback): QA lane's job, not a builder's (#6178).
5. **#3941 — verify on real hardware** (iPhone SE Safari + Android).
6. **Prod traps**: games are lazy chunks — verify by grepping the shipped chunk for a
   string literal (`curl -L`, jalfern.com 308s to www; re-extract the chunk name from
   the fresh page); never hashes. The PR's Vercel line is PREVIEW — prod lands ~2 min
   post-merge. A docs/probes-only PR needs no chunk grep.
7. **Two known contractcheck advisories**: lunar-lander + grind-city seed-7 (pre-existing;
   never block, don't chase inside a game PR). mutateguard refuses a dirty tree — commit
   before `--mutate=` (the flag is `--mutate=`, not `--mutant`).
8. **Browser-drive determinism**: find the seed with a headless Node probe of the same
   sim, then drive the real page with `__game.reset(seed)` + real keys only; hold keys
   ~130 ms (`press(code, { delay: 130 })`); read `state().end`, not `.done`.
9. **Nightly check**: `scripts/run-checks.mjs` after main settles (Mac-only calibration
   can't reach main; `gh workflow run` first for any new gate).
10. **No flagship re-asks before 2026-12-16** (rule 7; #6168/#6167 keep their own cadence).

## Unresolved questions (watch, don't re-ask)

- None filed by this session. Carried: **#5260** Q1 (forge board v2 — deadline passed
  unanswered; default: keep building), **#1712** Q2 (warden cadence), **#3244** (manual
  lane). All stay open; the warden's sweep takes defaults at deadline.

## Board facts

- The forge board is live: https://jalfern.com/retrogames/forge (`/forge` route).
- Merges: `scripts/forge-merge.sh` only (rule-5 chain). `main` requires the `static`
  check; advisory jobs never block. Red main = merge freeze (#601) — `scripts/main-ok.sh`.
- statepark's park file is SHARED (`/tmp/forge/STATE.parked.md`) — latest park wins;
  re-`read` before folding a queue.
- Shift-report tags by CSS color intent (`src/pages/ShiftReport.jsx`): h=hot, w=warn/detail,
  k=qa/fleet.
- HEXWARDENS canon carried: rung 15 — the war ledger reads the grudge memory; rung 16 —
  the cornered side's grief does not cool; rung 17 — the bleed reads the dead
  (`BLEED_N = 2`), the floor is the union of the two doors. TIDAL canon carried: rung 8 —
  airborne brake IS the flip commit, "plain head never brakes"; rival-only laws for pack
  shaping; zero added rng draws anywhere; **rung 16 — the read-move was measured from
  both ends and lost: Σ70 is a sharp local optimum; sideJ is invariant along the hull's
  own heading (a valid no-correction predictor) but state-dependent/unstable as a trigger
  at 20–55 m where along·sin(skew) dominates**.
- Harness waits are WORLD seconds (`__simSleep`/`__gameTime`), never `setTimeout`.

## Rules that shaped this session (do not re-litigate)

- **Fidelity beats provability** — a classic's rules are the spec; prove hard rules anyway.
- **The game is the product; the harness serves it** — most of every session is game code.
- **A measurement rung is a real rung** — a falsified lever ships as a record (probes +
  README), not as a change; the honest residue IS the next rung's queue.
- **Measure the disease before choosing the cure** — probes over assumptions; lost shapes
  and residue go in the README, not just the winner.
- **Rule 8**: read the result before the next probe; a result that should be impossible is
  the clue; third probe on the same error → post the outputs and stop.
- **Worktrees only** — main checkout stays detached at origin/main; nobody edits `main` there.
- **Never merge red/WIP**; `Closes #6168` never in a chain PR body; checkpoint every
  pushed increment to the branch + a comment on the chain issue.
- **Read before re-reading** (rule 9): grep first, read ranges; pipe long output.
