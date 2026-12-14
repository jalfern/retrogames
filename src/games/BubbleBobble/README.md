# BUBBLE BOBBLE — engine notes

Taito's 1986 cave clear-out: blow bubbles, trap enemies, pop them for escalating
chains. One screen per cave, one hundred caves, ten themes. Every sprite, tile,
font and note is drawn/synthesized at runtime (`index.jsx` painters +
`AudioController`) — there are zero game assets in this folder, per
`docs/ART.md`.

## File boundaries

| File | Job | Purity |
|------|-----|--------|
| `levels.js` | 100 generated caves: platform/water layout (no ladders — jump-reachable by construction), enemy roster, spawn spread; cave 1 is the arcade's round-1 cave, by hand | pure data + deterministic generator |
| `sim.js` | the whole game as `step(state, inputs)` — physics, traps, chains, letters, water, lightning, Blubba, boss, door | **pure, zero `Math.random()` after seeding; no DOM, no canvas** |
| `planner.js` | the autopilot: rollout-based dodge + graph BFS movement + pop/engage/loot priorities | pure; `plan(seed)` returns a proven script |
| `index.jsx` | React shell: fixed-timestep loop, painters, HUD, attract replay, VirtualControls, DEV hook | the only file that touches the browser |
| `scripts/bobcheck.mjs` | the Node gate: geometry audit of all 100 caves + rule pins + pilot + determinism + mutants | runs with no browser |
| `scripts/bubbleplay.mjs` | Chrome advisory tier: real keys only, pixels vs the sim | verify tier, not the gate |

The sim importing nothing browser-side is the contract: it is why `npm run
bobcheck` can fail a level design before a render exists, and why the attract
demo (`planner.plan(0, { stopAtLevel: 2 })` replayed tick-for-tick) is a
*proven* run, not a scripted animation.

## The rules that are load-bearing

- **Trap, then pop.** An enemy touching an expanding bubble becomes `trapped`
  and rides it up. Touching a trapped bubble pops it, and consecutive pops in
  one cave climb the chain ladder `[1, 2, 3, 4, 5, 10, 20, 30, 40, 50, 60, 80,
  100]` × the popped enemy's base (`BASE_PAY`: zenchan 100, pulppul 200,
  tongling 300) — the arcade's real table is per-enemy, so hunting the tougher
  families is worth points (the old single table was ladder × 100 exactly: the
  walkers pay what they always paid); each pop also drops fruit. Trapped
  bubbles **do not age** — a *free* bubble shrinking untouched past ~180 ticks
  bursts and its passenger comes out **angry** (faster, lethal on touch until
  re-trapped) and the chain resets to 0.
- **Chain ≥ 4 drops a transform** (red = fire breath, cyan = twin bubbles,
  green = speed, pink = long bubble — one active at a time, timed). **Chain ≥ 9
  drops LIGHTNING**: zap kills every boss-hp-1 enemy on screen. It does NOT
  touch von Blubba — he is unkillable and lightning passes straight through him.
- **E-X-T-E-N-D.** Every 7th bubble inflated carries one letter in order;
  popping a letter bubble collects it, and completing EXTEND awards a 1UP
  (`kind:'extend'` event — the ledger proves it, not a score bump).
- **Von Blubba.** A cave lingering past its **work budget** (#7288:
  `workBudget(roster, boss) = ⌈1.5 × 700 × units⌉` clock ticks, units =
  roster + 2 on boss caves) spawns Blubba from just off the left edge near
  the ceiling, a HURRY UP! warning `hurryTicks` (300) ticks before him —
  long enough that running at the warning always beats the arrival (worst
  door walk measured 265t + 30t slack, pinned). The linger clock — and
  everything derived from it (the warning, the arrival, the chase) — pauses
  only while a chain is live (a trapped bubble waiting for a pop): it punishes
  STALLING, never thinking, and a stale chain counter is not a chain. He is
  unkillable (lightning passes through him), phases through walls, and
  kills on touch — the door (`enemies.length === 0`) is the only answer.
  His speed is a **pinned fairness law** (#7275):
  `walkSpd (1.1) < blubbaSpd (1.3) < fastSpd (1.55)` — faster than any
  walk, so stalling still costs a life; slower than the green power, so a
  thinking player answers the chase instead of merely fleeing it. The old
  2.05 outran every player speed: arrival was a death sentence, which
  punished thinking, not stalling.
- **Water** (caves 31–40, 51–70): walkers crossing a water row become **snails**
  (slow, still trappable); leaving water reverts them.
- **Door discipline.** The exit door stays welded shut until the enemy
  roster is dead (`gs.enemies.length === 0`) — Blubba is not part of the
  roster and cannot hold the door shut, though he is chasing. `end` requires
  the player to walk into the open door. A cave is never winnable by timer.
- **One-way platforms, no ladders.** The arcade has no ladders: up moves pass
  through platforms; `down` drops through; the generator keeps every row
  exactly a jump (2 rows) above a reachable row and each span meeting the one
  below within 2 columns, so every cave is climbable by jumps alone. The cave
  is boxed in by thick side walls and the ceiling: bubbles **bounce** off the
  walls and off the ceiling under the HUD, and a trapped bubble at the
  ceiling drifts along it.
- **Max-size bubbles block your own walk**, exactly like the original's wall
  of bubbles.
- **Bosses** (every 20th cave): 3 direct bubble-hits, +BOSS_POINTS, then the
  roster empties and the door opens.

## Harness honesty

`bobcheck.mjs` (61 checks, in the CI `static` gate as `bobcheck -- --mutate`):

- an **independent** geometry pass over all 100 caves (it re-derives
  reachability from the platform graph **by jumps alone** — no ladders exist —
  without running the sim: the generator promises a two-row jump chain
  floor→apex, and the audit recomputes it rather than trusting the promise);
- a **walls** pass: a bubble blown into the side wall bounces back into the
  field, a trapped bubble at the ceiling drifts along it, and a rising water
  bubble bounces off the ceiling instead of leaving the field;
- rule pins written against hand-made states (trap→pop ledger, per-enemy pop
  pay, escape-angry, letter sequence, water→snail revert, fire kill, transform
  table, lightning clears screen, Blubba spawn/clock-law/untouchable, boss 3-hit,
  door shut while the roster lives, one-way and drop-through, max-bubble block);
- the **chase law** (#7275): the `walkSpd < blubbaSpd < fastSpd` inequality on
  CFG, plus two deterministic `step()` replays of the real arrival — a green
  runner opens the gap (measured +54.9 px by tick 120, never caught inside the
  window) and a foot runner is caught (measured tick 251, gap shrinking from
  the first ticks): stalling is taxed, thinking is answerable;
- the **Blubba timing law** (#7288, superseding #7290's first work-scaled
  budget): COVERAGE — `blubbaAt = workBudget(roster, boss) = ⌈1.5 × 700 ×
  units⌉` on every cave (cave 1 included; the boss counts as 3 trap cycles),
  exact budgets pinned at the extremes, a ≥ 5400 floor on all 100 (no cave
  stricter than the old shallow intent), and a measured-pace proof: a
  slack-lives pilot run replayed through the real `step()` must clear ≥ 5
  caves with **no `blubba` event inside any winning attempt**; ESCAPE
  PROMISE — the worst graph walk-to-door over all 100 caves (measured 265 t,
  physics-priced hops) plus 30 t slack fits inside `hurryTicks` (300), so
  running at the HURRY UP! warn always beats the arrival;
- the pilot on seed 0 must clear ≥1 cave, produce a real ledger (pops, fruit,
  chain ≥ 2), and die exactly the lives played (3, plus every 1UP earned — the
  run peaks at 4, so the live 1UP cap never binds), surviving the lives-1 slack;
- determinism: same seed + same inputs ⇒ identical `stateHash`;
- a testbed win-path that chains all 100 caves through their doors;
- 11 mutants (traps never escape, door opens while enemies live, chain pay
  never escalates, lightning clears Blubba, the Blubba clock runs during chains,
  bubbles stick to the side walls, ceiling bubbles stop drifting, Blubba
  outruns the green power, the escape promise breaks again (90t warn), the
  Blubba budget reverts to the anti-proportional ramp, the boss gets no
  trap-cycle allowance) that **must** turn the suite red.

## Honest gaps / deviations (flagged for Jon)

1. **Blubba timing: the law is measured, the constants are still ours.** The
   arcade ROM values were never transcribed. The old ramp
   (`blubbaAt = max(2400, 5400 − level·30)`) was a QA guess and measurement
   broke it (#7288): the budget shrank 5400→2430 while the cave's work grew
   (roster 6→14; honest cost-per-enemy 94→679 clock ticks), so Blubba landed
   MID-CLEAR — over real step() replays the mortal autopilot cleared caves
   1–5 at rising clock ratios (0.11→0.77) and died out at cave 6 (8 of 9
   deaths `how=blubba`), while optimal play was never touched. It is now two
   pinned laws: COVERAGE (`blubbaAt = workBudget(roster, boss)` — the budget
   covers the work with 1.5× headroom over the worst measured
   cost-per-enemy) and the ESCAPE PROMISE (`hurryTicks ≥ worst door walk +
   slack` — graph-Dijkstra'd over all 100 caves in bobcheck; worst walk
   265t, law value 300). What remains QA choices *inside* the laws:
   BLUBBA_CPE_MAX 700, BLUBBA_COVER 1.5, the 30t reaction slack. The
   reasoning the laws protect is the old gap's: the linger clock pauses only
   while a chain is live (a trapped bubble waiting for a pop), so it punishes
   stalling and never thinking. The chain pay table was the other
   half of this gap and shipped per-enemy
   (#7224: `BASE_PAY[kind] × CHAIN_LADDER`, the shape the arcade uses — the
   values themselves are still ours, the real per-enemy table is undocumented);
   the chase speed (#7275): 2.05 → 1.3, chosen so the law
   `walkSpd < blubbaSpd < fastSpd` holds — the inequality and both chase
   replays are pinned in bobcheck, but 1.3 itself is still our number, not
   the ROM's. The first work-scaled budget shipped per #7290 (a flat
   900/enemy, with the anti-shrink floor and the measured-pace proof); #7288
   then measured the constant — the worst honest cost-per-enemy is 679 t
   (cave 5) and the pilot's own clean pace agrees at 715 — added the boss
   allowance, and closed the warn half: the 90-tick HURRY UP! lead broke the
   escape promise on 100/100 caves (worst door walk 265 t). Deep-cave pace
   remains unmeasured — the pilot's skill ceiling ends before the deep caves
   (gap #2) — so the 1.5× cover is the load-bearing guess inside an otherwise
   measured law.
2. **Pilot ceiling (raised, not gone):** the autopilot now clears caves 1–3 on
   seed 0 inside its 3 lives (audited, hash-for-hash); the old ceiling was a
   von Blubba timer death on level 2+, which is gone — deeper runs end at
   zen-chan patrols on level 4+, a family still open (#7117 follow-up). Two sim
   facts shaped the planner. (a) A bubble fired mid-jump that traps nothing is
   a *stray*: it walk-blocks the pilot for its whole 260-tick life (sim.js
   walk-block) and the one-owned-bubble gate locks every re-fire — so
   dodge-fire is rollout-priced: a fire that traps inside the 30-tick horizon
   wins, a never-trapping one is penalized. (b) A falling pilot cannot stop a
   fall, so the drop-guard projects each free walker onto the landing row and
   holds instead of steering into it. When Blubba is on screen and the door is
   open, the pilot runs for the door with a dodge-scored rollout (the arcade's
   own answer). Attract = the proven run cut at the third cave's clean clear (`stopAtLevel: 2`), replayed tick-for-tick.
3. Cave 1 is the arcade's round-1 cave, re-laid by hand; the other 99 are
   single-screen generated layouts, not the original's hand-authored rooms;
   enemy *kinds* are homages (Zen-Chan/Pulpul/Gouyu analogues:
   walker/hopper/swimmer + Batoya + Pengu), not sprite reproductions.
 4. No item-shop, no bonuses timers per fruit decay stages, no two-player *screen*
    split (both dragons share the cave — co-op is the original's shape; P2 is
    keyboard WASD+F, CPU partner mode exists for phones/harness).
    #494: seat 2 is a `src/utils/slotSources.js` slot — mode 2 runs it as
    `cpu` (planner Bob wrapped as a pad emitter), mode 3 as `human` (WASD+F
    merged with gamepad slot 2), and `__game.reset(seed, 2)` +
    `__game.step([p1, p2])` fill it with a driven model; every source arrives
    as THE one pad and `padToBob` folds it for the sim.

## Verify

```bash
npm run bobcheck            # Node, 55 checks
npm run bobcheck -- --mutate  # + 8 mutants that must die
npm run slotcheck -- --mutate # #494 determinism: cpu pads recorded, replayed via model seats
npm run bubbleplay          # Chrome, real keys only (needs `npm run dev`)
npm run lint:bob
```
