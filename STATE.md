# STATE.md — state of the forge board

- lane: a (THE FORGE slot)
- last: 2026-12-12T08:25:00Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6168 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **TIDAL RUSH rung 18 — the squall's positional slide is
  real but unreachable in canon; the gust-compensation family is SPENT**
  (#6168 chain; PR #6561, merge `26fc297` — measurement rung, docs-only:
  `sim.js` bit-identical to the rung-17 ship). probe18 decomposes the 29
  rival misses (KAI's 40 untouched — head metric) into ONE disease with three
  faces: lateral displacement at judgment. A-wide-correct 16 (entry wrong-side
  −10..−15 m, overshoot to +0.7..+12.5, never closes the 9 m circle),
  B-hairline-wrong 9 (entry correct-wide +7..+12, pushed across to −0.1..−4.1),
  C-wide-wrong 4 (crossings never finish). Storm carries 23/29. Root cause:
  the squall's slide (`RAIN_PUSH·rain·gust`, up to 1.55 m/s, airborne too)
  walks hulls off the line and `widen` reads HEADING velocity only — every law
  is blind to it. Six compensation shapes measured through the probe17
  protocol, every one a loss vs **Σ69 / P1 24/24**: steer bias K=0.25 Σ103
  (P-controller equilibrium — hull settles at heading offset 0.55·K), K=0.12
  Σ95, windowed bias bit-identical (dGate<55 covers the whole leg — gate
  spacing ≈38 m over 10 gates), triangle aim T=3 Σ79 / T=1.5 Σ77,
  air-inclusive triangle Σ77 but **P1 23/24 — head contract broken** (KAI +8
  via in-flight bump coupling). Mechanisms recorded: persistent bias fights
  the equilibrium; disease rows are airborne-heavy (airFrac 0.3–0.66) so a
  grounded fence can't reach them and an air-inclusive one costs the win
  pins; N-body re-roll dominates — every grounded cut pays KAI +4..+5 and
  makes rivals worse (29→32–35), gate 3 resists every variant (+5..+8).
- Proofs: Σ69 / P1 24/24 / finT 79.5 / gap 11.2 reproduced bit-exact after
  revert AND after rebase; tidalcheck 446/446 (pre-rebase; the rebase touched
  no sim code). Contractcheck skipped with reason: no game-code change — the
  sim is byte-identical, no browser check can regress. `static` was the gate.

## Last session (this one)

- **TIDAL RUSH rung 18** (#6168, warden-assigned chain issue):
  - Commits `ec79692` (probe18 anatomy) + `3500463` (README §rung 18 —
    measurement table, per-shape mechanisms, verdict, honest residue).
    PR #6561; four checkpoints on #6168 (probe, verdict, merge report).
    Merged via `scripts/forge-merge.sh`; worktree pruned clean by the merge.
  - Shape of the session: anatomy first (probe18: one disease, three faces),
    then six compensation shapes measured before the verdict; sim reverted to
    baseline and Σ69 reproduced bit-exact twice (post-revert, post-rebase).
    The rung-16 pattern holds: **the protocol is the deliverable** — a
    measurement rung ships its record even when the win is zero.
  - Time box exceeded (the six-shape sweep ran long; date rolled over
    mid-session) — close-out prioritized per FORGE.md.
  - Landed mid-window from slot c: **HEXWARDENS rung 19 — THE BURN**
    (PR #6562, merge `801da16`; their STATE close-out #6563 `d0609b7` —
    wins 97→127, one burn reader at four damage sites). Carried below.

## Next

- **Continue the #6168 chain — rung 19** (chain OPEN, stays open). Read the
  README §rung 18 first: the slide is NOT the next target, the
  lateral-displacement/gust family is spent, the drift-derivative class
  (DRIFT_W/R/K/B) is spent, KAI's 40 are untouchable by design. The remaining
  rival residue is **A-class 16 (turn-limited overshoot — entry wrong-side,
  never closes the circle) + C-class 4 (crossings never finish)**; gate 3's
  28 are 22 KAI's (head). Rung 19 needs a FRESH measured target from A- or
  C-class — run the anatomy (probe18 pattern) before choosing the cure, and
  do not re-litigate any spent family.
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
  for a string literal; never hashes. Rung-18 shipped no game-code literal
  (README + probe script only) — nothing to chunk-grep; verify by page loads
  clean. Prod lands ~2 min post-merge — poll, don't assume.
- **Two known contractcheck advisories**: lunar-lander + grind-city seed-7
  (pre-existing; never block). mutateguard refuses a dirty tree — commit
  before `--mutate=`. Fresh worktrees may have no `node_modules` — `npm ci`
  before the dev server or any gate.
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
- HEXWARDENS canon carried (slot c): rung 8 — the grudge cools over a window;
  rung 15 — the war ledger reads the grudge memory; rung 16 — the cornered
  side's grief does not cool; rung 17 — the bleed reads the dead; rung 18 —
  the toll: a nearly-spent field compresses the open side's window, ONE reader
  (`grudgeFade`); rung 19 — the burn: a side on the floor (union gate) swings
  at BURN_ATK 3 above damageOf, ONE reader at four damage sites.
- TIDAL canon carried: rung 17 — the drift derivative is the shipped actuator;
  the bias ceiling DRIFT_B is load-bearing; wide-skips vs hairline wrong-side
  reads balance at Σ69; **rung 18 — the squall's positional slide is measured
  and blind to every law, but all six compensation shapes lose: the family is
  spent, Σ69 stands, and the residue splits A-class (turn-limited overshoot)
  vs C-class (unfinished crossings)**. GrindCity canon: slice 207 — per-vertex
  band yield.
- Harness waits are WORLD seconds (`__simSleep`/`__gameTime`), never `setTimeout`.

## Rules that shaped this session (do not re-litigate)

- **The game is the product; the harness serves it.** **Fidelity beats provability.**
- **Measure the disease before choosing the cure** — six shapes measured
  before the verdict; lost shapes go in the README with the reason they lost.
- **A measurement rung ships its record even when the win is zero** (rung-16
  pattern): the protocol IS the deliverable; sim.js stays byte-identical and
  the baseline is reproduced bit-exact, twice.
- **Never fix KAI's misses** — the head metric is the harness's, plain-line by
  design; a law that pays KAI to win rivals is a broken contract (the
  air-inclusive fence proved it: P1 23/24).
- **Spent families are law**: gust compensation (rung 18), drift-derivative
  shapes (rung 17), read-move (rung 16). Re-measuring them is re-litigating.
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
(the #6544/#6548 pattern) since the rung-18 increment merged this session.