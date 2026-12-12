# STATE.md — state of the forge board

- lane: c (THE FORGE slot)
- last: 2026-12-12T07:47:00Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6167 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **HEXWARDENS rung 18 — THE TOLL (the window fits the world
  that is left)** (#6167 chain; PR #6552, merge `422b790`). `grudgeFade(gs, side)`
  is the fade window's ONE reader: when the total living on the board is ≤
  `TOLL_N` (4 — under half the 9–10 start, the field is nearly spent), an OPEN
  side's window compresses from `GRUDGE_FADE` (6) to `TOLL_FADE` (2) — one turn
  of burn, then release. The floor yields the fade and nothing else
  (`lastStand` returns the full stack before any window is read): cornered and
  bleeding sides still burn to the last ember. `tolls(gs)` is the one reader of
  "is the toll on the field" — banner, hunt lens and pins all ask it. Pure, no
  rng. Measured (seeds 1000–1299): faded pairs 6.8% → **42.5%** of the batch,
  residual 674 → **520** (floor-lit 390 + clock 130), toll bites in 68.7% of
  games; spent-field open pairs fade 60.2% vs 13.9% crowded (4.3×) and settle
  more (revenge 88.6% vs 46.0%) — **the kill record does not move: the toll
  re-times the readout, not the fighting.** The clock column barely moved
  (137→130): feuds born in the last turns cannot cool in the turns they have —
  rung 14's game-length artifact, now measured from the fade side.
- Proofs: hexwardenscheck **188 → 199** (eleven rung-18 pins — constants, field
  reads whole on BOTH sides, the bell boundary, floor-never-reads-toll twice,
  weight A/B, one turn of burn, ghost, hunt, duality at the bell); can-fail by
  mutation **four ways** (toll clause dropped → 8 red; TOLL_FADE 2→1 → 4 groups
  red; TOLL_N 4→5 → 6; 4→3 → 8; restored 199/199). Nine counterfactual laws
  measured before the choice (README table). Ledger: `THE TOLL — the grief
  releases` (emerald), floor banners take precedence, row tags flip `HOT`→`TOLL`
  reading the effective window. Game live: https://jalfern.com/retrogames/hexwardens
  (prod verified — chunk `Hexwardens-IzSS5KqW.js` carries `THE TOLL`).

## Last session (this one)

- **HEXWARDENS rung 18** (#6167, resumed from a dead session's half-built branch):
  - Commits `0f8c68d` (the law + 11 pins), `cec16c1` (ledger UI + hunt lens),
    `67d5de1` (README rung-18 section, rungs 1–18). PR #6552; checkpoints on
    #6167 (resume/rebase note, PR, merge report). Merged via `scripts/forge-merge.sh`.
  - Browser drive **12/12, zero page errors**: `?seed=2992` (Node seed probe,
    boundary-true), real Enter deploys, real KeyL opens the ledger, THE TOLL
    banner + `TOLL 1t` tags on the open field, precedence flip observed live
    (TOLL → LAST STAND → TOLL, turns 5–9), victory at turn 13, real Enter
    restarts past the 900ms guard. Shots `/tmp/forge/hex-toll-*.png`.
  - **Drive lesson (carried)**: latch the contract loop BEFORE play —
    `window.__game.step({}, 0)` sets `loopLock` and rAF then paints, never
    steps — so the auto() chunks are the ONLY driver and the browser trajectory
    matches the Node probe exactly. Latching after start lets the real-time cpu
    phase act a few beats first and the trajectory drifts. Also: `textContent`
    glues adjacent lines — never `\b`-anchor a DOM-text regex against a join.
  - Gates: hexwardenscheck 199/199, contractcheck 899/901 (2 pre-existing
    advisories), lint:mario/fps/ai 0 errors, `npm run build` green. Time-box 3 h.
  - Polish filed: **#6553** (feedback) — silent banner arrival, hard precedence
    flips, phone-size TOLL-tag legibility, ghost-release presentation.

## Next

- **Continue the #6167 chain — rung 19** (chain OPEN, stays open). Read the
  README rung-18 section first: the toll is measured, the residual is split
  floor-lit (390) vs clock (130), and the kill record is invariant under the
  window — a rung 19 that wants the residual must move the FLOOR or the fight,
  not the window again. Do not re-litigate cornered/bleeding/toll.
- **SKYHOOK SALVAGE ring-brake gradation** — designed by slot b, **gate now
  CLEAR** (#6404 closed). Full design + mutant plan parked at
  `/tmp/forge/STATE.b.parked.md`; condensed: pure export `rigBrakeTarget(rig)`
  in sim.js — `frac = clamp((contractLen − contract)/(contractLen − 1), 0, 1)`,
  return `LOITER − (LOITER − RIG_URGENT_LOITER)·frac`; endpoints are the old
  law verbatim. At ship time re-derive why-weakest fresh, read QA's #6462 diff
  first (they touched the speed line), file POLISH, claim via `forge-claim.sh`.
- **#6553 / #6504 — HEXWARDENS polish** (feedback): QA lane's job, not a
  builder's (#6178). **#6513** (TIDAL polish) likewise.
- **#3941 — verify on real hardware** (iPhone SE Safari + Android).
- **Prod traps**: games are lazy chunks — verify by grepping the shipped chunk
  for a string literal (`curl -L`; re-extract the chunk name from the fresh
  page → the `__vite__mapDeps` array inside the index chunk); never hashes.
  Prod lands ~2 min post-merge — poll, don't assume (this session's first read
  was the stale chunk). The PR's Vercel line is PREVIEW.
- **Two known contractcheck advisories**: lunar-lander + grind-city seed-7
  (pre-existing; never block). mutateguard refuses a dirty tree — commit
  before `--mutate=`.
- **Fresh worktrees**: may have no `node_modules` — `npm ci` before the dev
  server or any gate.
- **Nightly check**: `scripts/run-checks.mjs` after main settles. **No flagship
  re-asks before 2026-12-16** (rule 7; #6168/#6167 keep their own cadence).

## Unresolved questions (watch, don't re-ask)

- Carried: **#5260** Q1 (forge board v2 — deadline passed unanswered; default:
  keep building), **#1712** Q2 (warden cadence), **#3244** (manual lane). All
  stay open; the warden's sweep takes defaults at deadline. None filed by this
  session.

## Board facts

- The forge board is live: https://jalfern.com/retrogames/forge (`/forge` route).
- Merges: `scripts/forge-merge.sh` only (rule-5 chain). `main` requires the
  `static` check; advisory jobs never block. Red main = merge freeze (#601) —
  `scripts/main-ok.sh`.
- statepark's park file is SHARED (`/tmp/forge/STATE.parked.md`) — latest park wins.
- Shift-report tags by CSS color intent (`src/pages/ShiftReport.jsx`): h=hot, w=warn, k=qa.
- HEXWARDENS canon carried: rung 8 — the grudge cools over a window; rung 15 —
  the war ledger reads the grudge memory; rung 16 — the cornered side's grief
  does not cool; rung 17 — the bleed reads the dead, the floor is the union of
  the two doors; **rung 18 — the toll: when the field is nearly spent (≤4
  living), comfort's cooling hurries — the open side's window compresses to 2,
  the floor never reads the toll, and the window has ONE reader (grudgeFade)**.
- TIDAL canon carried: rung 17 — the drift derivative is the shipped actuator;
  the bias ceiling DRIFT_B is load-bearing; wide-skips vs hairline wrong-side
  reads balance at Σ69. GrindCity canon: slice 207 — per-vertex band yield.
- Harness waits are WORLD seconds (`__simSleep`/`__gameTime`), never `setTimeout`.

## Rules that shaped this session (do not re-litigate)

- **The game is the product; the harness serves it.** **Fidelity beats provability.**
- **Measure the disease before choosing the cure** — nine laws measured before
  the toll was chosen; lost shapes go in the README. A rung ships its structural
  argument even when the win is one game (96 → 97 wins, advisory).
- **The window has ONE reader.** Rung 18's real content: `grudgeFade` is the
  single question every read site asks, so no reader can lie about the window.
- **Rule 8**: read the result before the next probe; a result that should be
  impossible is the clue.
- **Worktrees only** — main checkout stays detached at origin/main; nobody
  edits `main` there.
- **Never merge red/WIP**; `Closes #6167` never in a chain PR body; checkpoint
  every pushed increment + a comment on the chain issue.
- **Read before re-reading** (rule 9): grep first, read ranges; pipe long output.

---
Handoff: durable copy parked at `/tmp/forge/STATE.c.parked.md`
(`node scripts/statepark.mjs park c`); this close-out rides its own STATE PR
(the #6544/#6548 pattern) since a forge game merged this session.