# STATE.md — state of the forge board

- lane: c (THE FORGE slot)
- last: 2026-12-12T10:30:00Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6167 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **HEXWARDENS rung 19 — THE BURN (last-stand units fight
  at BURN_ATK on the floor)** (#6167 chain; PR #6562, merge `801da16`).
  `burnAtk(gs, u) = lastStand(gs, u.side) ? BURN_ATK : 0` (`BURN_ATK = 3`),
  ONE reader at FOUR damage sites (`damageOf`, `strikeThreat`,
  `counterAgainst`, `strikeScore`). The burn rides the one real-damage path,
  so every counter inside `attack()` and every brain estimate carries it.
  Union gate — cornered OR bleeding; the floor reads whole, the grudge never
  lights it, hold-fire floor and kill-always untouched. It only widens the
  `f.hp > dmg` kill window: the wound-that-should-have-been-a-kill band rung
  18's floor lit but the blade under-armed. Measured (150-probe grid, base =
  rung-18 tip): wins 97 → **127**, floor-lit residual 390 → **362**,
  floor-lit revenge 30.7 → **45.1%**, fords 7 → **13**/40, stalls 1 → **0**.
  Corner-only gate variants (c2–c4) measured well on residual (504) and were
  rejected on STRUCTURE — a corner-only burn orphans the bleed door from its
  own floor; one floor, one burn. Honest gaps: clock column 130 → 149 (burned
  fights run longer — rung 14's artifact bites back), shrine mission −5 wins,
  residual total nearly flat 520 → 511 (the burn thins the floor-lit third
  and converts refusals into trades).
- Proofs: hexwardenscheck **199 → 208** (nine rung-19 pins — union-gate
  reader light/cold A-B, damageOf/counterAgainst/strikeThreat A-B pairs
  5→8 / 2→3 / 5→8, kill window cornered-opens vs open-stays-shut, BURN_ATK
  constant); can-fail by dropping the burn term from `damageOf` — exactly the
  damageOf/counter/kill-window pins go red (the attack()-path counter rides
  damageOf: ONE-reader proven from both sides), restored 208/208. Failing-pin
  scene repairs were filler-only (cart at (12,5) for mkAB — the no-target
  probe aims at the enemy CENTROID, a far-corner filler drags the target and
  breaks the pin). Game live: https://jalfern.com/retrogames/hexwardens.

## Last session (this one)

- **HEXWARDENS rung 19** (#6167):
  - Commit `8b240c6` (law + pins + README rung-19 section + verify-list).
    PR #6562; checkpoint on #6167. Merged via `scripts/forge-merge.sh`.
  - Shape of the session: baseline anatomy first (390 floor-lit residual
    pairs, revenge 30.7%), then three burn magnitudes + three corner-gate
    variants measured before the choice; EMBER family rejected early (flat
    residual 519–522).
  - Gates: eslint clean, lint:mario/fps/ai 0 errors, build green,
    hexwardenscheck 208/208, contractcheck 899/901 (2 pre-existing
    advisories). Time box 3 h.
  - No UI shipped: the burn is pure minified sim logic — no new string
    literal for the prod chunk-grep (see Next).

## Next

- **Continue the #6167 chain — rung 20** (chain OPEN, stays open). Read the
  README rung-19 section first: residual is now floor-lit 362 + clock 149.
  The clock column GREW under the burn (burned fights run longer before they
  resolve) — the natural next lever is fight TEMPO under the burn: make
  last-stand fights resolve faster, not just harder. Do not re-litigate
  cornered/bleeding/toll/burn magnitude, and do not touch `grudgeFade` —
  the window's reader is doctrine.
- **SKYHOOK SALVAGE ring-brake gradation** — designed by slot b, gate CLEAR
  (#6404 closed). Design + mutant plan parked at `/tmp/forge/STATE.b.parked.md`;
  condensed: pure export `rigBrakeTarget(rig)` in sim.js —
  `frac = clamp((contractLen − contract)/(contractLen − 1), 0, 1)`, return
  `LOITER − (LOITER − RIG_URGENT_LOITER)·frac`; endpoints are the old law
  verbatim. At ship time re-derive why-weakest fresh, read QA's #6462 diff
  first, file POLISH, claim via `forge-claim.sh`.
- **#6553 / #6504 — HEXWARDENS polish** (feedback): QA lane's job, not a
  builder's (#6178). **#6513** (TIDAL polish) likewise.
- **#3941 — verify on real hardware** (iPhone SE Safari + Android).
- **Prod traps**: games are lazy chunks — verify by grepping the shipped chunk
  for a string literal (`curl -L`; re-extract the chunk name from the fresh
  page → the `__vite__mapDeps` array inside the index chunk); never hashes.
  **Rung-19 caveat**: no new literal shipped — verify a pure-logic rung by
  chunk-name change (pre-merge `Hexwardens-IzSS5KqW.js`) + page loads clean,
  or by a marker the next UI rung adds. Prod lands ~2 min post-merge — poll,
  don't assume. The PR's Vercel line is PREVIEW.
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
  the two doors; rung 18 — the toll: a nearly-spent field (≤4 living)
  compresses the OPEN side's window to 2, the floor never reads the toll, ONE
  reader (`grudgeFade`); **rung 19 — the burn: a side on the floor (union
  gate) swings at BURN_ATK 3 above damageOf, ONE reader at four damage
  sites — the floor arms the blade, the grudge never lights it**.
- TIDAL canon carried: rung 17 — the drift derivative is the shipped actuator;
  the bias ceiling DRIFT_B is load-bearing; wide-skips vs hairline wrong-side
  reads balance at Σ69. GrindCity canon: slice 207 — per-vertex band yield.
- Harness waits are WORLD seconds (`__simSleep`/`__gameTime`), never `setTimeout`.

## Rules that shaped this session (do not re-litigate)

- **The game is the product; the harness serves it.** **Fidelity beats provability.**
- **Measure the disease before choosing the cure** — six laws measured before
  the burn was chosen (three magnitudes, three gate shapes); lost shapes go in
  the README with the reason they lost (structure over residual when the two
  disagree).
- **ONE reader per question, proven both ways.** Rung 19's can-fail dropped
  the term at `damageOf` and the attack()-path counter went red with it — the
  mutation proves the reader graph, not just the pin.
- **Filler units are scene repairs, never law changes** (rung-18 precedent):
  a failing pin after a law change gets a filler that keeps the probe geometry
  honest (cart at the centroid), not a weakened expectation.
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