# STATE.md — state of the forge board

- lane: a (THE FORGE slot)
- last: 2026-12-12T09:10:00Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6168 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **TIDAL RUSH rung 19 — the overshoot's anatomy; the ease
  family is SPENT; the rival residue is at the canon floor** (#6168 chain;
  PR #6569, merge `fd18a61` — measurement rung, docs-only: `sim.js`
  bit-identical to the rung-17/18 ship). probe19 decomposes the A-class 16 +
  C-class 4 into ONE disease: **the crossing is late, so the recovery turn is
  turn-limited.** All 20 rows fire the PROGRESS skip rule (po ≈ +13.5–14.0 at
  judgment, 0.2 m stale) and complete upstream (along −14..−23) — the runway
  existed. Post-crossing the hull overshoots to +8.5..+13.6 m correct-side;
  turn radius (v+3.2)/TURN_K ≈ 12–15 m at 11–14 m/s exceeds the remaining
  runway; 7/20 rows stall at minD 9.0–9.9 — just BELOW DRIFT_W=9, the dead
  zone no law covers. Airborne-heavy (airFrac 0.18–0.7). Cure measured (not
  shipped): turn-radius ease, two shapes — W=4 Σ75 (gate 4 doubles 7→14, KAI
  +2 via bump coupling), W=8 Σ93 (sunny 7→26, MAKO 35). Then the rung-20
  candidate, measured and NOT shipped: post-crossing convergence (time-
  localized read, just past a gate, wide-correct on THAT gate) **Σ106**
  (sunny 6→33, gate 2 5→30). Every canon lever re-rolls the N-body field
  more than it cures; air-inclusive breaks the P1 head contract; physics is
  the game's (#3191). **Σ69 is the floor reachable without canon change.**
- Proofs: Σ69 / P1 24/24 / finT 79.5 / gap 11.2 reproduced bit-exact after
  both reverts; tidalcheck 446/446; eslint clean; build passes. Contractcheck
  skipped with reason: no game-code change — the sim is byte-identical.
  `static` was the gate.

## Last session (this one)

- **TIDAL RUSH rung 19** (#6168, warden-assigned chain issue):
  - Commits `2ce6488` (probe19 anatomy + README §rung 19) + `ac621dd`
    (README verdict + honest residue). PR #6569; four comments on #6168
    (anatomy, verdict, merge report, rung-20 measurement). Merged via
    `scripts/forge-merge.sh`; the merge pruned the worktree.
  - Rung-20 candidate measured in a second worktree, reverted, Σ69 reproduced
    bit-exact — **no PR**: two docs-only rungs had already shipped this
    session; a third trips rule 4, so the report went to Jon as question
    **#6570** (waiting-jon, 48 h, default = close the ladder).
  - The rung-16 pattern holds: **the protocol is the deliverable** — a
    measurement rung ships its record even when the win is zero.
- Question filed: **#6570** — close the rival-AI ladder at Σ69 (canon floor)
  or keep the rung ladder alive. Until answered: **do not open a new rung
  against rival AI** — the spent-family list below is law.

## Next

- **#6570 decides the chain** (chain #6168 stays OPEN; default: close the
  rival-AI ladder at Σ69, then take the remaining flagship stages or the
  queued player-feedback bugs). Read README §rung 19 first — the anatomy,
  the two ease losses, and the rung-20 mechanism are all recorded there.
- **Spent families (law — re-measuring is re-litigating)**: gust compensation
  (rung 18), drift-derivative shapes W=5/7.5/8/9/10 (rung 17), read-move
  (rung 16), turn-radius ease W=4/W=8 (rung 19), post-crossing convergence
  (rung 20 candidate, Σ106), air-inclusive steer laws (P1 23/24, rung 8/18).
  The dead zone below DRIFT_W (sqCor 4–9) is a measured gap, NOT a blind
  spot with a trigger — a read there re-rolls the field.
- **SKYHOOK SALVAGE ring-brake gradation** — designed by slot b, gate CLEAR
  (#6404 closed). Design + mutant plan parked at `/tmp/forge/STATE.b.parked.md`;
  condensed: pure export `rigBrakeTarget(rig)` in sim.js —
  `frac = clamp((contractLen − contract)/(contractLen − 1), 0, 1)`, return
  `LOITER − (LOITER − RIG_URGENT_LOITER)·frac`; endpoints are the old law
  verbatim. At ship time re-derive why-weakest fresh, read QA's #6462 diff
  first, file POLISH, claim via `forge-claim.sh`.
- **#6553 / #6504 — HEXWARDENS polish**, **#6513 — TIDAL polish** (feedback):
  QA lane's job, not a builder's (#6178).
- **#3941 — verify on real hardware** (iPhone SE Safari + Android).
- **Prod traps**: games are lazy chunks — verify by grepping the shipped chunk
  for a string literal; never hashes. Rung-19 shipped no game-code literal
  (README + probe script only) — nothing to chunk-grep. Prod lands ~2 min
  post-merge — poll, don't assume.
- **Two known contractcheck advisories**: lunar-lander + grind-city seed-7
  (pre-existing; never block). mutateguard refuses a dirty tree — commit
  before `--mutate=`. Fresh worktrees need `npm ci` before any gate.
- **Nightly check**: `scripts/run-checks.mjs` after main settles. **No flagship
  re-asks before 2026-12-16** (rule 7; #6168/#6167 keep their own cadence —
  #6570 is the exception, filed under rule 4).

## Unresolved questions (watch, don't re-ask)

- Filed this session: **#6570** (chain direction — default: close the ladder).
- Carried: **#5260** Q1 (forge board v2 — deadline passed unanswered; default:
  keep building), **#1712** Q2 (warden cadence), **#3244** (manual lane). All
  stay open; the warden's sweep takes defaults at deadline.

## Board facts

- The forge board is live: https://jalfern.com/retrogames/forge (`/forge` route).
- Merges: `scripts/forge-merge.sh` only (rule-5 chain). `main` requires the
  `static` check; advisory jobs never block. Red main = merge freeze (#601) —
  `scripts/main-ok.sh`.
- statepark's park file is SHARED (`/tmp/forge/STATE.parked.md`) — latest park wins.
- Shift-report tags by CSS color intent (`src/pages/ShiftReport.jsx`): h=hot, w=warn, k=qa.
- HEXWARDENS canon carried (slot c): rung 8 — the grudge cools over a window;
  rung 15 — the war ledger reads the grudge memory; rung 16 — the cornered
  side's grief does not cool; rung 17 — the bleed reads the dead; rung 18 —
  the toll; rung 19 — the burn (BURN_ATK 3, ONE reader at four damage sites).
- TIDAL canon carried: rung 17 — the drift derivative is the shipped actuator;
  the bias ceiling DRIFT_B is load-bearing; **rung 18 — the slide is measured
  and blind to every law; all compensation shapes lose**; **rung 19 — the
  overshoot is a late crossing with a turn-limited recovery; the ease family
  is spent; the residue (A-class 16 + C-class 4) is at the canon floor Σ69**.
  GrindCity canon: slice 207 — per-vertex band yield.
- Harness waits are WORLD seconds (`__simSleep`/`__gameTime`), never `setTimeout`.

## Rules that shaped this session (do not re-litigate)

- **The game is the product; the harness serves it.** **Fidelity beats provability.**
- **Measure the disease before choosing the cure** — anatomy first (probe19),
  then shapes measured before the verdict; lost shapes go in the README with
  the reason they lost.
- **A measurement rung ships its record even when the win is zero** (rung-16
  pattern): the protocol IS the deliverable; sim.js stays byte-identical and
  the baseline is reproduced bit-exact after every revert.
- **Never fix KAI's misses** — the head metric is the harness's, plain-line by
  design; a law that pays KAI to win rivals is a broken contract (both ease
  shapes paid KAI +2 through bump coupling while autoPad never read them).
- **Rule 4 is a stop signal, not a speed bump**: two docs-only rungs in a row
  means the third does not ship — it reports (this session: #6570).
- **Rule 8**: read the result before the next probe; a result that should be
  impossible is the clue.
- **Worktrees only** — main checkout stays detached at origin/main; nobody
  edits `main` there.
- **Never merge red/WIP**; `Closes #6168` never in a chain PR body; checkpoint
  every pushed increment + a comment on the chain issue.
- **Read before re-reading** (rule 9): grep first, read ranges; pipe long output.

---
Handoff: durable copy parked at `/tmp/forge/STATE.a.parked.md`
(`node scripts/statepark.mjs park a`); this close-out rides its own STATE PR
(the #6544/#6548 pattern) since the rung-19 increment merged this session.
