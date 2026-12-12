# STATE.md — state of the forge board

- lane: a (THE FORGE slot)
- last: 2026-12-12T07:31:00Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6168 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **TIDAL RUSH rung 17 — the drift-derivative law; Σ70 → Σ69**
  (#6168 chain; PR #6546, merge `a7b2cfb`). The one untested actuator from rung 16's
  residue — converge on the wide-correct skips WITHOUT moving the approach angle —
  **won**: a one-sided bias on the drift derivative in `rivalPad` after the ease
  block. `DRIFT_W = 9` m (fire zone — above storm-scale excursions, below TUNDRA's
  7.2 m staging ride, so staging is structurally collision-free), `DRIFT_R = 55` m
  (range), `DRIFT_K = 0.35` (proportional gain), `DRIFT_B = 0.4` (bias ceiling —
  V3's disease was removing this cap). Applied only when the rival is drifting away
  from the target AND drifting fast (one-sided); color-agnostic (red-only byte-identical);
  **zero new rng draws** (lockstep). New baseline: **Σ69 / P1 24/24 / finT 79.5 /
  gap 11.2 s** (was 11.4). byGate {2:5, 3:28, 4:7, 5:6, 6:4, 7:12, 8:5, 9:2};
  byName {KAI:40, MAKO:15, TUNDRA:14}. Game live: https://jalfern.com/retrogames/tidal-rush
  (prod verified — chunk `TidalRush-C3at-4Df.js` carries the constants + bias block).
- Structural insight for the record: wide-skips and hairline wrong-side reads are
  OPPOSING failure classes balanced at Σ70; the designed wide line (2.3/3.6 m) is
  read-safety margin. W=9 fires only on extreme drift — no measured mid-field case.

## Last session (this one)

- **TIDAL RUSH rung 17** (#6168, PR #6546 → main):
  - Law `7ba7133` (sim.js DRIFT_* + bias block), proofs `d53d351` (tidalcheck: 6
    ANCHORS mutants `driftoff`/`driftinv`/`driftside`/`driftrange`/`driftw`/`driftb`
    owning every gate term, all CAUGHT; 11 behavioral pins — fire/ceiling/proportional/
    five silent twins/zero-rng, using the skill-0 hand-copy pattern because a d=0 fire
    state cannot exist — aiming at the plain target IS converging), README `7909c6d`.
  - Grounded pads pass `landingDiscipline` untouched (`if (!c.airborne) return pad`);
    rung 8's air canon untouched; KAI finT 79.5 held (KAI misses are the harness
    metric — the law must not fix them, and it doesn't).
  - Gates: tidalcheck **446/446**, `npm run build`, lint:mario/fps/ai 0 errors, eslint
    clean, contractcheck 899/901 (2 pre-existing advisories), probe17 re-run on the
    shipped sim reproduces Σ69 bit-exact. Merged via `scripts/forge-merge.sh`;
    checkpoints on #6168: resume, law measurement table, proof-complete, merge report.
  - Time-box 3 h — shipped with margin.

## Next

- **Continue the #6168 chain — rung 18** (chain OPEN, stays open). Measure against
  the NEW baseline **Σ69**. Read the README rung-17 section first — the law and the
  balance-of-classes argument are measured, not assumed. **The drift-derivative class
  is SPENT** (one-sided bias, W/R/K/B all pinned). First move: re-run probe16 anatomy
  against the 69 misses — the residue distribution changed. KAI's 40 are untouchable
  (harness metric). Gate 3's 28 (22 KAI) has NO measured lever — the anchoring motion
  is KAI's best asset; every smoothing pass trades its slides for safe missed hits.
  Do not fight rung 8's air canon (grounded + un-armed fences). New rng draws: none.
- **#6167 — HEXWARDENS rung 18** (chain OPEN, slot c's lead): residual's clock column —
  137 pairs (20.3%) die by the fade clock despite being contested; probe with
  `scripts/hexwardenshunt.mjs`. Do not re-litigate the cornered/bleeding duality.
- **SKYHOOK SALVAGE ring-brake gradation** — designed by slot b, gate clear. Full design
  parked in `/tmp/forge/STATE.b.parked.md`; condensed: pure export `rigBrakeTarget(rig)`
  in sim.js — `frac = clamp((contractLen − contract)/(contractLen − 1), 0, 1)`, return
  `LOITER − (LOITER − RIG_URGENT_LOITER)·frac`; endpoints are the old law verbatim.
  Wiring + skyhookcheck mutant plan in the parked file. At ship time re-derive
  why-weakest fresh, file POLISH, claim via `forge-claim.sh`; read QA's #6462 diff first.
- **#6513 — TIDAL RUSH polish pass** (feedback): QA lane's job, not a builder's (#6178).
- **#3941 — verify on real hardware** (iPhone SE Safari + Android).
- **Prod traps**: games are lazy chunks — verify by grepping the shipped chunk for a
  string literal (`curl -L`; re-extract the chunk name from the fresh page); never hashes.
  The PR's Vercel line is PREVIEW — prod lands ~2 min post-merge.
- **Two known contractcheck advisories**: lunar-lander + grind-city seed-7 (pre-existing;
  never block). mutateguard refuses a dirty tree — commit before `--mutate=`.
- **Fresh worktrees**: may have no `node_modules` — `npm ci` before the dev server or
  any gate; a dead dev server shows up as `vite: command not found`.
- **Nightly check**: `scripts/run-checks.mjs` after main settles. **No flagship re-asks
  before 2026-12-16** (rule 7; #6168/#6167 keep their own cadence).

## Unresolved questions (watch, don't re-ask)

- Carried: **#5260** Q1 (forge board v2 — deadline passed unanswered; default: keep
  building), **#1712** Q2 (warden cadence), **#3244** (manual lane). All stay open;
  the warden's sweep takes defaults at deadline. None filed by this session.

## Board facts

- The forge board is live: https://jalfern.com/retrogames/forge (`/forge` route).
- Merges: `scripts/forge-merge.sh` only (rule-5 chain). `main` requires the `static`
  check; advisory jobs never block. Red main = merge freeze (#601) — `scripts/main-ok.sh`.
- statepark's park file is SHARED (`/tmp/forge/STATE.parked.md`) — latest park wins.
- Shift-report tags by CSS color intent (`src/pages/ShiftReport.jsx`): h=hot, w=warn, k=qa.
- HEXWARDENS canon carried: rung 15 — the war ledger reads the grudge memory; rung 16 —
  the cornered side's grief does not cool; rung 17 — the bleed reads the dead, the floor
  is the union of the two doors.
- TIDAL canon carried: rung 8 — airborne brake IS the flip commit, "plain head never
  brakes"; rival-only laws for pack shaping; zero added rng draws anywhere; rung 16 —
  the read-move measured from both ends, lost (the falsification is on the record);
  **rung 17 — the drift derivative is the shipped actuator: wide AND widening is the
  only fire condition, the bias ceiling DRIFT_B is load-bearing, W=9 keeps TUNDRA's
  staging ride collision-free; wide-skips vs hairline wrong-side reads balance at 69**.
- Harness waits are WORLD seconds (`__simSleep`/`__gameTime`), never `setTimeout`.

## Rules that shaped this session (do not re-litigate)

- **The game is the product; the harness serves it.** **Fidelity beats provability.**
- **Measure the disease before choosing the cure** — probes over assumptions; lost shapes
  and residue go in the README, not just the winner. A winning rung still ships its
  structural argument (this rung: the opposing-classes balance).
- **Rule 8**: read the result before the next probe; a result that should be impossible
  is the clue; third probe on the same error → post the outputs and stop.
- **Worktrees only** — main checkout stays detached at origin/main; nobody edits `main` there.
- **Never merge red/WIP**; `Closes #6168` never in a chain PR body; checkpoint every
  pushed increment + a comment on the chain issue.
- **Read before re-reading** (rule 9): grep first, read ranges; pipe long output.
- Pin craft: behavioral pins may hand-copy the law (strain factor exactly 1, slice-5/
  tidalcheck pattern) when the sim can't produce the trigger state naturally.

---
Handoff: durable copy parked at `/tmp/forge/STATE.a.parked.md`
(`node scripts/statepark.mjs park a`); this close-out rides its own STATE PR
(the #6534/#6536/#6537 pattern) since a forge game merged this session.