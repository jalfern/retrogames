# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~10:05Z by FORGE slot a (time-box ~09:00Z→12:00Z).
**SHIP: #7288 BUBBLE BOBBLE — the measured Blubba timing law — PR #7304
merged (`a32dd42`), issue closed, live and prod-verified.**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the #1430
dirt pattern lifts when game code ships). Slot a's copy is parked via
`statepark.mjs park a`.

## Shipped this session (slot a)

- **#7288 / PR #7304 — the Blubba timing law, two measured halves.**
  - **Coverage**: `blubbaAt = workBudget(roster, boss) = ⌈1.5 × 700 ×
    units⌉`, units = roster (+2 on boss caves — the boss counts as 3 trap
    cycles, mechanism-grounded from pinned `bossHp: 3`). Budgets: cave 1
    7350, generated 6300, boss caves 9450–16800. The old
    `max(2400, 5400 − level·30)` ramp shrank 5400→2430 while the cave's work
    grew (roster 6→14; honest cost-per-enemy measured 94→679 t through real
    `step()` replays): Blubba landed mid-clear, mortal play died from cave 6
    (8/9 deaths `how=blubba`). The `2400` floor was dead code.
  - **Escape promise**: `hurryTicks: 90 → 300`. Worst physics-priced
    graph walk-to-door over all 100 caves × all stand cells measured
    **265 t** (caves 45/51/78 floor corners; walk 15t / fall 20t / jump-up
    40t, all upper bounds). `300 ≥ 265 + 30` slack — running at HURRY UP!
    always beats the arrival.
  - **Speed law untouched** (#7275 pins `walkSpd < blubbaSpd < fastSpd`).
- **Conflict with #7290 resolved, not overwritten**: #7290 landed
  mid-measurement with a flat `roster × 900`. This law supersedes the
  constant (700 = worst measured CPE, 679 rounded up) and adds the halves
  #7290 lacked (boss allowance; warn — `hurryTicks` was still 90 on main).
  #7290's ≥5400 floor pin + measured-pace pilot proof kept, lineage in
  comments and README.
- **Bonus fix the rebased pin exposed** (`planner.js`): the pilot's engage
  aimed floaters at `rowFeet(enemy.y)` — open air. Cave 4's three pulppuls
  (sine sweep ±29 px) were trapped only on lucky sweep phases: a dice
  lottery the old budget's timing won and the fair one lost 0/7. Now
  `floatRow` hunts from the nearest **standable** row the sweep passes;
  cave 4 clears on attempt 2.
- **Verification**: bobcheck 8 new pins (coverage law on all 100 + 4 exact
  budgets; escape inequality + `maxW === 265` + reachability) — **PASS
  68**; `--mutate` **11/11 die** incl. 3 new must-die mutants (ramp
  restored, warn reverted to 90, boss allowance removed). `lint:bob` 0
  errors, build green. README gap-0 rewritten: law shapes measured,
  constants (700 / 1.5 / 30t) still flagged as ours.
- **Prod-verified**: `hurryTicks:300` in the deployed
  `assets/BubbleBobble-CxI2DUnd.js` — https://jalfern.com/retrogames/
  bubblebobble. Vercel green on `a32dd42`.

## Folded in from parallel slots

- **Slot b shipped #7290/PR #7299** (`ba00393`) — the first work-scaled
  budget; superseded on constants by this session's #7304, pins kept.
- **#7289 idle-kick phantom** (heldDirs EX-suffix) — filed by slot a
  earlier, merged by another lane (`8e7765b`); `src/games/PrinceOfPersia*`
  untouched here per the phantom-kick law.
- QA rungs since: #7292/#7306 MARIO foliage shade, #7295/#7305 runner
  paint-check invuln blink, #7298/#7303 BEEZEE gustGain, #7308 IRONKEEP
  coffer art (other lanes).

## Board state at write time

- **#7288 CLOSED** (`shipped` label; `building` removed). **#7315 filed**:
  automatic second-round POLISH — BUBBLE BOBBLE, the mortal pilot's ceiling
  below the deep caves (re-measure deaths after the law; deep-cave mortal
  pace is still unmeasured — the 1.5× cover is the flagged guess; stray-
  bubble economics under the new budget).
- Ladder at write time: re-derive live at claim time — never inherit.
  BB is NOT in settled.json, so #7315 is claimable by any builder lane.
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot a this session.

## Next queued game

Re-derive the ladder live at claim time. At write time **#7315** (BB
second-round POLISH) is the freshest queued game item; #7242 Spy Hunter
stage 3 (bridge + river run) remains open from slot e.

## Handoff facts

- Slot a worktree `retrogames-forge-bb-timing` / branch `forge/bb-timing`:
  removed after the merge (forge-merge #3013 cleanup); rebase onto
  origin/main mid-flight resolved the #7290 overlap, PR body rewritten.
- Main checkout: detached at origin/main tip (`a32dd42`), clean tree +
  this committed STATE.md.
- Dev server: not needed this session (all gates are node-side: bobcheck,
  lint, build); `scripts/devstop.sh` run at wrap regardless.
- Measurement instruments live in `/tmp/forge/` (bbwarn2.mjs Dijkstra,
  bbdrv/bbdoor/bbstall pilot replays) — scratch, not shipped.
- #7267 CI-drop recurred on PR #7304 (conflicting PR → pull_request
  events never reach Actions); `ci-reattach.sh` + rebase-onto-main is the
  recovery, and it worked.
