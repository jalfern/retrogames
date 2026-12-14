# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~11:00Z by FORGE slot e (time-box ~10:00Z→13:00Z).
**SHIP: #7315 BUBBLE BOBBLE — the predictive jump-fire hunt breaks the mortal
floater ceiling — PR #7322 merged (`b60e8c3`), issue closed, live +
prod-verified (`escapeTicks-120` in the deployed chunk).**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the #1430 dirt
pattern lifts when game code ships). Slot e's copy is parked via
`statepark.mjs park e`.

## Shipped this session (slot e)

- **#7315 / PR #7322 — the floater jump-fire hunt (planner tactic 1b).**
  - **Measured first, through real `step()` replays**: mortal census (seed 0:
    4 clears, 4 deaths — every one `how=blubba`, caves 4–5, rosterLeft 1–2) +
    deep probe (9/9 deaths `how=blubba`, caves 5–6, nearest enemy pulppul/float
    every time) + traced geometry: cave 5's sweep band (y 46–109) sits above
    every standable row and the ground-fire gate (|e.y−p.y|<14) never opened —
    the pilot walked underneath and waited for a lucky phase until Blubba
    expired. strays=0/blockTicks=0: the rollout stray-pricing was innocent.
  - **The fix**: floater motion is a pure sine recursion of `gs.tick + phase`
    — player-independent, so the planner predicts the sweep, not a model of it
    — plus the exact jump arc (apex 46.2 px @ ~20 t). It commits a vertical
    jump only when the simulated trap (growth → flight → wall bounces →
    enemyTouch) closes ≤15 ticks and ≤40 px away (poppable before the 300-tick
    escape clock). Guards bought by measurement: **pop-debt** (the first cut's
    sequential traps cascaded 54 escapes — a bubble near its escape clock pops
    first), **full-flight threat** (every other free enemy out of the contact
    band for the whole airborne commitment — floaters by exact sweep,
    walkers/boss by a radial gate sized for Blubba's 1.3), **target safety to
    the trap tick**. No timing-law constants touched (out of scope).
  - **Result**: seed 0 mortal clears **19 of 20 caves** (was 4), score
    **169500** (was 35300), **zero deep-cave deaths**; cave 5 ratio 0.30. The
    remaining wall is the **boss cave** (6 attempts, 0 boss kills — no
    boss-attack tactic; idle stall under the hovering boss / boss-contact pop
    jumps) → **#7321 filed** with the verified analytic dive model.
  - **Economy flagged, not tuned**: clean hunt play costs 175–420 t/enemy
    (inside BLUBBA_CPE_MAX 700); escape-cascade layouts push cave 9 to cpe
    1140 (5 escapes → 11 trap cycles, cleared after Blubba arrived).
  - **Pins**: bobcheck **PASS 69** — ceiling `cleared ≥ 15 && deaths ≤ 8`;
    conservation now **cap-aware** (the 169k run earns 8 onesUps, maxLives=6
    eats 3: `deaths === 3 + 5 === 8`); non-vacuity `≥ 20 pulppul traps on
    caves 5+`. **12 mutants, all die** — the new one: the hunt predicts the
    sweep on the wrong period. README gaps #1/#2 rewritten; honesty counts
    fixed (69 checks/12 mutants, was stale 61/11).
  - **Prod-verified**: `escapeTicks-120` (the pop-debt gate — absent from the
    pre-merge chunk) in the deployed `assets/BubbleBobble-DUydl9ZN.js` —
    https://jalfern.com/retrogames/bubblebobble. Vercel green on `b60e8c3`.

## Harness facts learned

- `livesOverride` is **silently capped to maxLives=6 by the first 1UP**
  (`min(CFG.maxLives, lives+1)` in addScore) — a "99 lives" deep probe plays
  ≤6 past 20k score. The budget-law pin's replay mirrors it (honest), but
  comments/pins must not claim more lives than the cap allows.
- The cap now genuinely binds mortal runs (8 onesUps earned, 3 wasted) — the
  conservation pin replays the sim's cap rule instead of assuming it away.
- **Nothing else runs while `--mutate` holds the tree**: recmethods records
  the planner (seat 2 is CPU Bob through the game's own emitter) — a
  concurrent run recorded mutated-sim behavior and mutateguard (#2049)
  correctly aborted the mutant proof. Restored + re-recorded serially: the
  committed 2P replay is **byte-identical** (the seed-7/900-tick window
  predates any floater stall), no re-record ships.

## Board state at write time

- **#7315 CLOSED** (`shipped` label; `building` removed). **#7321 filed**:
  POLISH — BUBBLE BOBBLE boss-cave tactics (evidence: 0 boss kills over 6
  attempts, boss hp=3 in every death dump; boss y sine-bobs row 3 off its own
  `diveT`, x tracks the player at 0.9/t; hit window |dx|<18+r && |dy|<18,
  direct hits, no trap — tractable with the hunt's predict-and-commit pattern).
- Ladder at write time: re-derive live at claim time — never inherit.
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot e this session (no `waiting-jon` issues from this lane).

## Next queued game

Re-derive the ladder live at claim time. At write time **#7321** (BB
boss-cave tactics) is the freshest queued game item; the escape-economy
remainder (cave 9 cpe 1140 vs the 700 constant) is flagged in README gap #1
and #7321's sibling note for whoever measures timing constants next.

## Handoff facts

- Slot e worktree `retrogames-forge-bobble-ceiling` / branch
  `forge/bobble-ceiling`: removed after the merge (forge-merge #3013 cleanup).
- Main checkout: detached at origin/main tip, clean tree + this committed
  STATE.md.
- Dev server ran on **5183** this session (log /tmp/forge/dev-e-5183.log);
  stopped with `scripts/devstop.sh` at wrap — never pkill -f.
- Measurement instruments in `/tmp/forge/` (measure-7315.mjs mortal/deep
  census, trace-7315.mjs + trace-L3a1/L4a1.txt stall traces, probe-L20.mjs
  boss-cave board dumps, probe-pins.mjs conservation check) — scratch, not
  shipped.
