# BUBBLE BOBBLE — engine notes

Taito's 1986 cave clear-out: blow bubbles, trap enemies, pop them for escalating
chains. One screen per cave, one hundred caves, ten themes. Every sprite, tile,
font and note is drawn/synthesized at runtime (`index.jsx` painters +
`AudioController`) — there are zero game assets in this folder, per
`docs/ART.md`.

## Look page (ART.md Rule 1, #8824)

- **Remember this:** a small dragon bouncing across smooth rounded rock ledges
  in a dark cave, trapping foes in bubbles — one bright slab course per cave,
  ten cave palettes across one hundred caves.
- **Technique:** pixel sprites at the original's 256×224; every sprite, tile and
  font drawn at runtime (zero assets), textures hash-seeded, never RNG.
- **Palette and light:** near-black navy cave with faint strata; each of the ten
  themes carries the frame in its slab tones (`plat`/`platLite`/`platDark`) plus
  deco accents. The cave is unlit — the only light is the slabs' own top lips.
- **The one thing that gets real care:** the ledge language — rounded rock slabs
  with a light top lip and a dark under-lip, the one surface every footstep,
  bubble and chase reads from.
- **Must not look like:** DONKEY KONG (nailed girder planks, ladders) or
  DIG DUG (dug dirt tunnels): this cave is carved — smooth rounded one-way
  slabs you drop through, and the verbs are bubbles, not hammers or digging.
- **Ours:** our cave, our two dragons (green hero, blue seat 2); Taito's 1986
  original is the bar for feel and depth, never a model sheet.

## File boundaries

| File | Job | Purity |
|------|-----|--------|
| `levels.js` | 100 caves: platform/water layout (no ladders — jump-reachable by construction), enemy roster, spawn spread; caves 1–20 hand-authored rooms (#7378 bullet 3 + slice 2, #7594), 21–100 generated — monsta joins the generated pool (#7605) | pure data + deterministic generator |
| `sim.js` | the whole game as `step(state, inputs)` — physics, traps, chains, letters, water, lightning, Blubba, boss, monsta, door | **pure, zero `Math.random()` after seeding; no DOM, no canvas** |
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
  walkers pay what they always paid); each pop also drops fruit. The fruit's
  bonus **decays** (#7378 bullet 2): full pay above two-thirds of `fruitLife`,
  half above one-third, quarter below — the stages ride the fruit's own
  countdown (the same clock as its expiry, already in the state hash), and the
  fruit visibly shrinks and darkens as it steps down, so a lying fruit costs
  up to 75% of its face value. Trapped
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
  punished thinking, not stalling. His chase is a **pressure curve** (#7382):
  speed climbs from `blubbaSpd` (1.3) toward `blubbaRampCap` (1.45 — strictly
  inside the band, so the law holds at EVERY tick) on the stall clock since
  arrival (`lingerT − blubbaNext`), over `blubbaRampTicks` (240 — the
  measured close-on window, where the flat chase used to catch): stalling
  compounds, thinking never feeds the ramp (the clock pauses with a live
  chain). The frame reads the sim's own `b.spd` — speed lines against the
  heading, the core heating toward the game's flame tone, wings at double
  time past half.
- **The clock prices waiting (#7607).** The stall law has two clocks:
  Blubba's budget taxes the cave, and the pilot's own holds carry the same
  price. `gs.progressT` is the cave clock of the last trap, pop or flame
  kill; a cave silent for `CFG.stallTicks` (600) with nothing trapped
  waiting to pop has its engage guards limit-cycled into holding (measured:
  L7 held the corner 6300 t after one opening pop — the same room clears in
  720 t once the hunt commits), so tactic 6a yields the hold guards and
  commits: BFS to the nearest walker's row, landing on the stand cell with
  the best projected clearance (the drop-guard's own linear patrol
  projection, never the head cell, ≥ 20 px of it). Stage 3 prices the
  *flight* to that cell too: the clearance projection reads the landing, but
  the jump that gets there crosses the row's contact band (~21 t of arc above
  takeoff), so `climbFlightThreat` rejects any commit cell whose rising flight
  enters a walked row's band while a walker is within contact reach — a
  ranking (6a picks another cell or waits the patrol out), with a four-price
  stall breaker so the filter is never a veto. Thinking is never priced
  — thinking traps.
- **Water** (caves 31–40, 51–70): walkers crossing a water row become **snails**
  (slow, still trappable); leaving water reverts them. The one named exception
  (#8713): the **gouyu** never slows — the water-fish homage walks the
  shallows at its full patrol while every other walker wears the shell.
- **Gouyu — the water-fast walker** (#8713). The generated pool's first new
  kind since monsta: a span-bound floor walker at the zenchan's **0.55** —
  the ternary default every planner projection site already prices, so the
  kind carries no charge, no hunt and no pause (the three shapes #7738
  proved are census walls) and needs **zero planner edits**. Its twist is
  the water rule's exception: in a wet cave it keeps the full 0.55 patrol
  through the shallows while the rest crawl at 0.3 — one enemy walking the
  flooded floor at speed while the others wear shells. In the shallows only a
  dashed **wake shimmer** rides the water behind the tail fin (#8737 audit):
  the still-frame cue that this one slices the water the snails snag on.
  Original teal body /
  gold belly sprite with fin feet and a tail fin; pops pay `BASE_PAY.gouyu`
  **150**, between the zenchan's 100 and the monsta's 250 — the wet-cave
  edge is priced into the chain ladder. It lives in the **generated** pool
  in place of one zenchan slot (#7605's shape: the authored rooms keep
  their fixed spawns): 70/80 generated rosters carry at least one.
- **Monsta — the switcher** (#7605). The original's most recognizable ground
  enemy flips between **green** (cold — patrols its floor at walker speed) and
  **red** (hot — closes on the player's column), still bound to its own
  platform row. The toggle rides the **cave clock** (`monstaSwitch` 240t —
  #7395's law: same entry, same flips) and a `monstaToggle` event marks every
  flip (the shell flashes a ring and blips). Hot closes at **1.2** — strictly
  between `walkSpd` (1.1) and `blubbaSpd` (1.3): the hunt is pressure a
  thinking player answers (#7275's spirit), never a death sentence. Water
  outranks the switch — a wet monsta is a snail and never hunts. Pops pay
  `BASE_PAY.monsta` **250** (the value is ours — the ROM's per-enemy table is
  undocumented, gap #1). It lives in the **generated** pool (caves 21–100;
  the authored rooms keep their fixed spawns), the original's gradual-variety
  shape: 66/80 generated rosters carry at least one.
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

`bobcheck.mjs` (140 checks, in the CI `static` gate as `bobcheck -- --mutate`):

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
- the **monsta switch law** (#7605): the cave-clock toggle flips exactly on
  schedule (hot at entry, cold, hot over 2·`monstaSwitch`+10 ticks), hot closes
  at the pinned 1.2 and cold patrols at 0.55 — both measured through the real
  `step()`, `monstaSpd` strictly inside the fairness band, the pop ledger pays
  250 × ladder, the snail outranks the hunt in water, and the roster coverage
  is measured (0 monsta in the authored caves, ≥60/80 generated rosters carry
  one); two mutants (never-switch, outruns-the-band) must die;
- the **chase law** (#7275) and its **pressure curve** (#7382): the
  `walkSpd < blubbaSpd < fastSpd` inequality on CFG, the ramp cap pinned
  strictly inside the band, plus two deterministic `step()` replays of the
  real arrival — the band measured at EVERY tick's displacement through the
  real `step()` (never read off CFG): a green runner opens the gap (measured
  +49.6 px by tick 120 under the ramp, never caught inside the window) and a
  foot runner is caught (measured tick 204 — the flat chase caught at 251, so
  the ramp taxes stalling 47 ticks harder) on the climbed ramp (~1.43), the
  curve monotonic on the way: stalling is taxed, thinking is answerable;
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
- the pilot on seed 0 must break the deep-cave ceiling (#7315): clear ≥ 15 of
  the 20 caves (measured 19 — the old law stalled at 4), produce a real ledger
  (pops, fruit, chain ≥ 2), trap the deep-cave floaters mid-air (≥ 20 pulppul
  traps on caves 5+, so the ceiling is the hunt's work and not luck), and die
  exactly the lives played — 3, plus every 1UP **the maxLives cap lets through**
  (the 169k run earns 8 onesUps and the cap eats 3: 3 + 5 = 8 deaths, ending at
  0 — the cap tracking replays the sim's own `min(maxLives, lives+1)` rule),
  surviving the lives-1 slack;
- the **stall price** (#7607): on seed 0, no attempt in a cave whose LIVE
  roster is all walkers holds silent past 6000 t (no trap, pop or flameKill)
  while Blubba lives. The pin reads the law's own clock (`gs.progressT`) and
  scopes to the roster tactic 6 owns — floaters (#7315) and bosses (#7321)
  keep their own engagement clocks. Measured: the old law holds 7174 t on
  L21 (all walkers); the priced law and stage 3's flight price retired the
  clusters to a 2557 t walker-cave max — the bound sits between on a
  deterministic run, and this pin is the ONLY check the old law fails;
- determinism: same seed + same inputs ⇒ identical `stateHash`;
- a testbed win-path that chains all 100 caves through their doors;
- 20 mutants (trapped enemies never escape, door opens while enemies live,
  chain pay never escalates, lightning clears Blubba, the Blubba clock runs
  during chains, bubbles stick to the side walls, ceiling bubbles stop
  drifting, Blubba outruns the green power, the Blubba ramp outruns the green
  power, the escape promise breaks again (90t warn), the Blubba budget
  reverts to the anti-proportional ramp, the boss gets no trap-cycle
  allowance, the floater hunt predicts the sweep on the wrong period, the
  rage burst never cools, the rage burst cools instantly, fruit decay never
  steps down, monsta never switches, monsta outruns the fairness band, the
  clock never prices waiting (#7607), the climb never prices its flight
  (#7607)) that **must** turn the suite red.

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
   `walkSpd < blubbaSpd < fastSpd` holds — and the chase is no longer a flat
   cruise: the **pressure curve CLOSED by #7382** climbs from 1.3 toward 1.45
   on the stall clock since arrival (measured 240t window; cap pinned
   strictly inside the band; every-tick displacement, monotonicity and
   catch-on-the-ramp pinned in bobcheck, one new mutant). What remains ours:
   the ROM's own numbers — the curve's shape is measured inside the pinned
   laws, never transcribed (the lane law allows no network beyond GitHub /
   npm), flagged for Jon like the rest of this section. The first
   work-scaled budget shipped per #7290 (a flat
   900/enemy, with the anti-shrink floor and the measured-pace proof); #7288
   then measured the constant — the worst honest cost-per-enemy is 679 t
   (cave 5) and the pilot's own clean pace agrees at 715 — added the boss
   allowance, and closed the warn half: the 90-tick HURRY UP! lead broke the
   escape promise on 100/100 caves (worst door walk 265 t). Deep-cave pace is
   measured now (#7315): clean hunt play costs 175–420 t/enemy — inside the
   700 — but trap-heavy layouts still cascade escapes into re-traps (cave 9:
   5 escapes → 11 trap cycles → cpe 1140, cleared *after* Blubba arrived), so
   the 1.5× cover holds for clean play . The escape economy — this gap's flagged remainder — is now law too (#7335):
   a freed enemy is angry for a bounded `CFG.angryTicks` (180 t ≈ 3 s), then
   cools with exactly one calm event, so the trap-heavy cascade ends by law
   instead of compounding past Blubba's arrival. Permanent anger made every
   escape feed the next (faster → harder to re-trap → escape again); the
   bounded burst keeps the freed enemy the sharper threat but gives the pilot a
   re-trap window. Pinned by the burst-law checks (still-angry 30 t in, single
   calm at the deadline) and two mutants (never-cool, instant-cool).
2. **Pilot ceiling (#7315/#7321: the floater stall and the boss wall are
   both dead):** the mortal pilot cleared 22 caves on seed 0 at #7335 (measured:
   22 clears, 11 deaths, score 212200 — #7335's rage burst + boss-owns-the-air
   gate moved it from #7321's 19 clears / 8 deaths / 170700; the old law
   cleared 4 and died 4 times, every death `how=blubba`). The old ceiling was the
   **floater stall**: a pulppul whose sweep band sits above every standable
   row (cave 5's sweep bottoms 27 px over the pilot's row) never entered the
   ground-fire window (|dy| < 14), so the pilot walked the row underneath and
   waited for a lucky phase — over deep-probe replays 9/9 deaths were
   `how=blubba` with 1–2 floaters left on caves 5–6. The fix is a
   **predictive jump-fire hunt** (planner tactic 1b): floater motion is a pure
   sine recursion of `gs.tick + phase` — player-independent, so the planner
   predicts the sweep, not a model of it — and the jump arc is exact (apex
   46.2 px at ~20 t). The hunt commits only when the simulated trap (bubble
   growth, flight, wall bounces, `enemyTouch`) closes within 15 ticks and
   within 40 px — poppable before the 300-tick escape clock — behind three
   guards: a **pop-debt gate** (a trapped bubble within one hunt+pop cycle of
   escaping pops first — sequential traps without pops were a 54-escape
   cascade in the first cut of this fix), a **full-flight threat gate** (every
   other free enemy stays out of the contact band |dx| < 14 && |dy| < 13 for
   the whole ~40-tick airborne commitment — floaters by their exact sweep,
   walkers and the boss by a radial gate sized for Blubba's 1.3 to close),
   and target safety to the trap tick. Two sim facts still shape the planner.
   (a) A bubble fired mid-jump that traps nothing is a *stray*: it
   walk-blocks the pilot for its whole 260-tick life (sim.js walk-block) and
   the one-owned-bubble gate locks every re-fire — so dodge-fire is
   rollout-priced: a fire that traps inside the 30-tick horizon wins, a
   never-trapping one is penalized. (b) A falling pilot cannot stop a fall, so
   the drop-guard projects each free walker onto the landing row and holds
   instead of steering into it. When Blubba is on screen and the door is open,
   the pilot runs for the door with a dodge-scored rollout (the arcade's own
   answer). Attract = the proven run cut at the third cave's clean clear
   (`stopAtLevel: 2`), replayed tick-for-tick. **The boss cave (20) fell the
   same way (#7321):** the boss dive is a pure recursion of its own `diveT`
   (y bob ±30 around row 3 + a +60 dip while `sin(diveT/131) > 0.8`, x column
   track 0.9) — player-independent, so tactic 1c predicts it exactly and
   commits the same jump-fire pattern, plus a stand fire for the dip windows,
   behind the boss's wider contact band (|dx| < 22, hitR 16+6) and the same
   full-flight threat gate; tactic 6 no longer walks at the boss (steering to
   its row walked the pilot into the sweep — 8 of 9 deaths in a 12000-tick
   L20 window were boss contact, every dump hp=3, plus the idle stall under
   the hovering boss). Measured on L20 in isolation, seed 0: **3 hits, boss
   killed, cleared in <12000 ticks** — pinned by `boss hunt
   (#7321)`, three checks the ceiling pin cannot be (it passed at 19 clears
   while the boss cave sat uncleared). The zero-death bound was the #7321
   shape; #7395's cave clock re-phased the arrival and the pin now measures
   one entry graze (deaths ≤ 1) — the hunt itself lands all three hits with
   no boss-contact death. #7335 gave the hunt its missing law —
   **the boss owns the air above a climb**: every upward jump whose flight
   enters the boss's contact band (the dip sweeping rows 4-9, the bob hovering
   rows 1-3) is a death, so the planner holds on a dip-safe row and waits the
   threat out. One gate in `steer`'s vertical leg retires the whole class — the
   1868 pop-climb, the 2122 pop-jump and the 2714 engage-climb were one death
   wearing three costumes — and the isolated cave holds at 3 hits.
   The mortal census now clears PAST cave 20. It used to die 6 times on L20's
   arrival phase: the census pilot reached the cave at a different gs.tick than
   the isolated one — an arrival-state question the isolated pin did not model.
   **#7395 closed it** — the floater sweep rides the cave clock (`gs.levelT`,
   reset at every `startLevel`), so every entry, and every retry after a
   death, presents the same sweep; the arrival-determinism check (bobcheck,
   determinism) is its proof, and it fails on the old global-tick law. Under
   the new law seed 0 measures 21 clears / 7 deaths, and the wall moved
   deeper: the L22 cluster (×6) is deep-cave dynamics under a sweep that no
   longer re-rolls per entry. The planner travelled with it — airborne leg
   commitment (the mid-air snap limit-cycled the door run and destabilised
   the boss-hunt drift), the pop-jump ascent scan (#7315's rule on the
   ballistic window), and the pop survival tail (a rollout that stopped AT
   the pop event priced a pop-then-die jump a clean win — the L4 tArr-2475
   death). The tactic itself is proven and pinned.
   **#7607 priced the hold-out stall** — the ceiling's third wall, and the
   one Blubba's clock could not see: tactic 6's engage limit-cycled on
   walker caves (the pilot shadows the walker's column, the drop-guard
   always threatened, the fire window never opens cross-row — L7 held the
   corner 6300 t after one opening pop while the budget ran out; the same
   room clears in 720 t once the hunt commits). The fix is the pilot-side
   half of the stall law: `gs.progressT` (the cave clock of the last
   trap/pop/flameKill) + `CFG.stallTicks` (600) + tactic 6a's priced commit
   (rules above). Measured on seed 0: **21 clears / 10 deaths** (was 13),
   score 206575 (was 194450), run length **78982 t** (was 116012); the old
   law's worst walker-cave silence was **7174 t on L21** (zenchan×3 +
   tongling×2), the priced law's is 5294 t. **Stage 2 fixed the commit's
   guards** (the pick stays max-clearance): a HARD fire-range gate (the
   commit cell must be within 130px of some point of the walker's patrol
   span — L7's best-clearance pick had parked the pilot at d≈190, out of
   range, for the whole cycle), a DIRECTIONAL head guard replacing the flat
   34px veto (which killed every cell of a cornered walker's span),
   ground-only, and a BOSS guard (6a stands down while a boss lives — the
   priced commit mid-hunt had walked the pilot into the dive: L20
   boss-contact at levelT=2644 on every retry without it, a clean 0-death
   clear with it). L7's silence fell **5294 t → 640 t**; the mixed-roster
   flip-flop (L15: two walkers swap the nearest target every tick and the
   pilot freezes between them) fell to **403 t** — the priced commit breaks
   the freeze now that it fires. Census **21 clears / 8 deaths** (was 21/10);
   the worst walker-cave silence is now the idx 21 deep-cave cluster at
   **2214 t** (×11 tries — deep-cave dynamics, not the price), and the
   bound stays ten prices (6000 t). **Stage 3 priced the climb's flight** —
   the commit's clearance projection read the LANDING (the walker at tick+48
   vs the cell) but never the jump that GETS there: the arc crosses the row's
   contact band (~21 t of flight above takeoff, |dy|<13), and a walker on the
   pilot's column at a band-crossing tick kills IN FLIGHT. The idx-21 residual
   was exactly that (a row-10 zenchan caught the apex at dx=0.65, dy=12.2
   while tick+48 had already called the cell safe), and the L22 six-death
   cluster (zenchan ×4 under a max-clearance commit + a tongling head-on + the
   2214 t apex silence) wore the same costume. `climbFlightThreat` now rejects
   any commit cell whose rising flight enters a walked row's band while a
   walker is within contact reach (|dx|<18, the drop-guard's own patrol
   speeds) — a RANKING (6a picks another cell or waits the patrol out), with a
   four-price stall breaker so the filter is never a veto: a hard hold against
   a continuous patrol pinned the pilot 7209 t (the L22 blubba wall) until the
   breaker yielded. The cluster collapses to **one death** and the cave
   **CLEARS** — seed 0 pushes to **22 caves**, score **200200** (was 189450).
   The deaths relocate, they do not vanish: the pilot now reaches **L23**,
   where a monsta engage wall (×6, 91 t — pre-stall-clock, its own seam) is
   the new frontier, and the worst walker-cave silence is **2557 t** (the one
   L22 tongling attempt). The issue's second seam — the
   trapped-bubble wobble riding the cave clock — is **deferred**: the
   entry-local drift phase re-phases every trap/pop and re-phases L20's
   arrival into a boss-contact death (the old law clears the same cave at 0
   deaths). Floater and boss caves keep their own clocks (#7315/#7321) —
   the pin scopes to all-walker rosters for exactly that reason.
    **Stage 4 priced the hunter's fall** (#7738) — the wall's six byte-identical
    retries (`monsta@91t`, sil 90, zero traps/pops) were the spawn shield's own
    expiry collecting a straight drop: no platform under the spawn column, the
    fall passing the empty door shelf (row 8) onto the fully-patrolled floor,
    the hot monsta tracking the column to the wall corner (x≈24) and going cold
    there at t=76 — the dodge's 30-tick distance roll blind to the expiry (the
    monsta rides 1.2 over the 1.1 walk), so fleeing only chose WHICH corner.
    Tactic 6's drop guard now prices a HOT monsta AT the landing column
    (span-clamped), and law 6b drifts to the standable cell below when that
    hunter owns an airborne landing — hunter-gated, because the ungated drift
    (every projection span-clamped) reshuffled L22 into a 7-death wall at 2824t
    and never reached L23. Measured on seed 0: the census stays **22/8** (L22
    byte-identical) and the six retries move to **430–455t** with 2–3 traps /
    1–2 pops — the drift lands the pilot 22px from the old col-1 corner, the
    hot monsta meets him mid-fall, and the point-blank fire (t=51, airborne,
    shield up) traps at t=69 and pops at t=70, before the expiry tick could
    collect; the pin `no monsta cave dies un-engaged` locks the wall's own
    signature out. Two residuals named, neither smuggled into the law: 6b's
    2px stop-band misses the shelf landing by 1.1px, and the pilot cannot
    finish the last monsta while it is hot.
   **Stage 6 answered the convergence** (#7607) — the L23 monsta family's own
   law: a hot monsta tracks the pilot's column at 1.2, over ANY drift, so the
   dodge's 30-tick distance roll cannot see the arrival (stage 4's own
   diagnosis — fleeing only chose WHICH corner), and the measured family — six
   deaths at 430-455t, every one at a wall corner after the opening trap+pop,
   sil 67-278 — wore that corner. The pilot owned two answers and used
   neither: the riding trapped bubble locked the one bubble slot (three
   attempts rode it 276+t while the hunter converged), and a free slot + row
   alignment was the trap gift (the hot monsta walks INTO the bubble — trap at
   ~dx/2.8 vs contact at ~dx/2.3). Planner 2a, gated on the convergence (hot,
   !snail, inside 160px — every other cave's census line stays byte-identical):
   seam 1, the pop owns the dodge while the hunter converges (the slot must
   free); seam 2, a free slot + grounded + row alignment inside 130px fires at
   the hunter (a closer enemy inside 60 still owns the dodge). Measured on
   seed 0: **23 clears / 8 deaths** (was 22/8), score **211300** (was 205700);
   the L23 family collapses 6 deaths → **1** (a trap-then-collected residual
   at sil=70) and the cave **CLEARS** at 1366t — the clearing attempt runs
   three trap-pop cycles, trapping the hunter itself at 790t. The wall moves
   to **L24** (pulppul×3 + monsta×2): the pilot traps a pulppul at 644t, the
   bubble rides to the ceiling while two hot monsta converge on the
   wall-pinned AIRBORNE pilot — the next law is the climb the 70-tick pop
   rollout cannot express (its wait candidate survives the horizon while both
   monsta close). Stage 5's wobble deferral stands (retry determinism ⟺
   census collapse — measured). The census COMPENSATES for seam 2 — stubbing
   it still reaches 23 clears on a different trajectory (score 214350 vs
   211300) — so seam 2 is priced by an activation pin instead: the census
   replay must fire at a hot hunter inside the band at least once (measured:
   twice, L22 lt=340 and lt=767; the stub fires zero times).
    **Stage 8 closed the ladder** (#7951, closing #7607) — the trapped-bubble
    wobble finally rode the cave clock (`gs.levelT` + the per-level `levelFire`
    index; #7395's law, pinned by a retry-identity check presenting two entries
    4000 global ticks apart byte-identical). That re-rolled the seed-0
    trajectory (23/8 → 2/4 — the butterfly's luck is gone; every cave reached
    must clear on first presentation), and the rebuilt run prices the ladder
    the L23 wall stood on: the door-jump is priced not fled (`gs._dj` strips
    the dodge's horizontal while the committed jump is fresh — all 10 of L22's
    r10c9 door-takes had drifted RIGHT past the platform edge, so **L22 =
    C4701**, census 21 → 22); seam 3 makes the pop the progress (a walker
    BEYOND the riding bubble is the next trap, not a hazard to flee — the pop
    lands at t=226, deterministic ×3); and the cave clock prices the gift's
    flight path (`firePricesHit` — the fire's first trap event must name the
    intended target; while the hunter converges only the hunter itself may
    fire; an enemy beyond the hunter's column can no longer block seam 2, the
    60px clause relaxed). The wall breaks: **L23 clears FIRST TRY** — gift
    t=382 from the corner, monsta trap t=393, pop t=485, letter E, doorOpen
    t=709, **levelClear t=975** (the census pin read `levelsCleared >= 23`
    then); the #7607 checkpoint comments (7786631819 door-jump, 7787169208
    seam 3 + diagnosis, 7787844612 the wall broken) carry the measured trail.
    **Stage 9 answered the L24 climb** (#8253) — the wall stage 8 named, and
    this bullet once mis-described it: the family was six byte-identical
    **monsta@1233t** deaths (traps=3 / pops=2 each — the old text's "monsta@877,
    one trap / no pops" was never what the census measured; #8242's stale
    bullet, corrected here). The shape was the one stage 6 predicted: the
    pilot traps a pulppul at 644t, the bubble rides to the ceiling while two
    hot monsta converge on the wall-pinned AIRBORNE pilot — but the kill
    mechanism was the dodge's own price: the drift was priced on a landing+48
    projection, and the cold-row walker near the drift's ACTUAL landing was
    invisible to that price, so the pilot dodge-fell past row 12's right edge
    onto the floor monsta (the drift landing sat 16px from it). The law yields
    the dodge at LANDING time: an effOver pre-filter drops drift that
    overshoots the priced span, the drift is rolled out in the real sim (pure
    horizontal away from t0, ≤ 90 ticks), and a cold-row walker within 18px of
    the drift landing AT landing (or a rollout death) sets `dodgeYields` — the
    pilot keeps the ballistic straight fall and lands row 12 col 11, inside
    the row's span. The +48 projection is gone: it was the sole cause of all
    five perturbed fires (every perturbing fire had dNear ≥ 23.8; the L24
    discriminator is 16.2). Measured on seed 0: **24 clears / 6 deaths**,
    score **229900** (was 217200); the L24 family collapses 6 deaths → **1
    clear** (**C2324**, maxSil=87) and L1–L23 is byte-identical (census pin
    `levelsCleared >= 24`, bobcheck **PASS 134**). The wall moves to **L25**
    (zenchan@2369 ×6 — the deep-cave frontier, the next law);
    `scripts/probe-bbcensus.mjs` is the instrument that measures it.
    **Stage 10 broke the zenchan wall** (#8614) — the wall stage 9 named, and
    the six byte-identical **zenchan@2369t** deaths were one unpriced climb:
    tactic 3's ceiling-reach branch (a trapped bubble parked above jump reach)
    routed the pilot to the nearest stand cell and `steer()`'s climb leg
    re-jumped col 4 straight up through row 8's band while calm zenchan#517
    walked its cols 4–10 span into the contact band (dx 5.3 at death — the
    ring-buffer probe's reading, pilot (69.7,148.2) vs zenchan (75.0,136.0)).
    Every other climb in the planner prices its flight — 6a ranks with
    `climbFlightThreat`, the hunt gate has a walker box, the pop rollout steps
    the real sim — but this leg carried only the boss gate. The design arc
    was measured, not guessed: a broad HOLD gate on both steer legs broke L2's
    door-jump sibling and then perturbed the census into new walls (the margin
    grid moved the wall to L6/L14/L16 — a hold burns the 300t bubble deadline:
    the held pilot misses the pop, the escape chains angry); the narrow
    single-caller hold regressed L14 the same way. The shipped law is the
    fall-through: when the climb's flight is threatened, the branch delegates
    the tick to the priced pop rollout below, which steps the REAL sim inside
    the deadline horizon — the fatal jump prices as the death it is and the
    surviving candidates (walk, wait, pop from here) win. The veto prices the
    sim's own contact band (14px — the ranking keeps its 18px slack, and a
    false fire here only delegates the tick), and the drift convention is the
    leg's own: in-column hops have no drift. Margin sweep on the census:
    12 → L22 wall, **13/14 → 24 clears**, 15/16 → L22 wall; **14** ships (the
    measured frontier, the sim's own band). Measured on seed 0: **24 clears /
    6 deaths**, score **270650** (was 229900) — the pilot survives 2369t and
    the fight moves to the clock; the deaths change family, not count
    (tongling@3857 ×1 — one ungated blind rise on the diverged trajectory,
    cleared on retry — plus blubba@11317 ×5). The wall is **L25's clock** now
    (the escape cascade against the 8-enemy roster — the next law), and the
    pins recalibrated with it: the lives ledger generalizes to
    `deaths === 3 + effective − lives` (the run now SURVIVES the wall — the
    budget expires mid-attempt with lives in hand), the walker-cave silence
    max is 1131t, and the `climbFlightThreat` mutant anchor carries the
    margin parameter. The diverged trajectory (the veto fires from L8 on)
    also turned two #7607 signature pins inert against their stubs — the
    first mutant run measured **22/24** — so both now read the laws' OWN
    outputs: seam-2 reads the gift's own tick (L23 lt=382 hd=49.6; the
    stub-conv compensates with a DIFFERENT law's fire at lt=400 hd=38.5 —
    the count alone cannot isolate the seam), and a new landing pin reads
    where the spawn falls land (priced cells 46.0/63.1; the unpriced stub
    drops straight to the corners 17.4/10.3 — the old wall's shape without
    its death; the un-engaged-death signature had gone inert the same way).
    CI's touched-game mutant legs (#6193) would have red on the survivors;
    with the strengthened pins **24/24** die. bobcheck **PASS 135**.
    **Stage 11 broke L25's clock** (#8635) — the wall stage 10 named, and the
    five byte-identical **blubba@11317t** deaths were a posture hold that
    outlived its own proof. The 5b floater posture (#7607 stage 8) prices
    commit geometry over a 900-tick window from its scan's levelT, but the
    cache was keyed `{level, roster}` alone: when the last pulppul's x-center
    drifted (measured 186 → 59 in 600t — `scripts/probe-bb-l25-rescan.mjs`
    walks the whole stall), the scanned column's promise died with the phase.
    At t=4200 the cells were r8[7-10] and the pilot stood pc=9 — the trap at
    4317t was the promise true — but by 4800 only r8[4-8] remained and the
    frozen cache kept selling the expired c9. The hold's tolerance compounded
    it: `|Δc| ≤ 1` read the neighbour c8 as "on posture", stranding the pilot
    at x=151.1 — 15 px from the only committing column, where the px-tight
    trap window never opened on the live pilot. It held ~6900t; Blubba
    arrived at lingerT 8400 and collected (the door never opened: roster
    7/8). The shipped law: **the posture expires with the window it proved**
    (re-scan at `levelT - scannedAt ≥ 900`) and **the hold requires the
    proven column itself** — one column off is a steer away, not a hold.
    Measured on seed 0: **25 clears / 7 deaths**, score **245750** (down
    from 270650 — the five death-farmed L25 attempts, each popping 7 by
    11317t, are replaced by one clean **C7628** plus six early L26 tries);
    L22 (Dtongling@3857 → retry C1829, maxSil **1131t** — the walker-cave
    pin holds) and L24 (C2324) are untouched, L23 improved (C1202/maxSil 440
    → C975/174), and the perturbation reached the early floater caves
    (L3 C4224→C2901, L4 →C3638, L6/L7/L12/L15 within ±7t) — every one still
    clears first-try. The frontier pin recalibrates with it:
    `levelsCleared >= 25` (a stub of the expiry reverts to 24 and dies in
    the suite). The wall moves to **L26** — pulppul@439 ×6, the run's first
    L26 attempts (the next law). bobcheck **PASS 135**; the mutant legs die
    **24/24**. **Stage 12 broke the pulppul wall** (#8651) — the wall stage
    11 named, and the six byte-identical **pulppul@439t** deaths were one
    blind climb: `climbFlightThreat` (#8614) priced walkers only — its
    `state !== 'walk'` skip claimed floaters own "no patrol band", true of
    bands, blind to paths. At L26 t=429 a pulppul descended its exact sine
    (153,146, dy -54) onto the ceiling climb's takeoff column while the scan
    read the sky clear, and the steer committed LU through it (the arc meets
    the descent at t=439 inside the sim's contact band). The shipped law:
    **floaters own a sweep** — the scan prices every floating enemy over the
    hop's arc with the same floatPath prediction 1b has carried since #7315,
    on the sim's own contact bands (the caller's margin in x, 13 in y) with
    the leg's own drift convention; threatened, the climb falls through to
    the priced rollout, which steps the real sim and prices the jump as the
    death it is. The stall breaker still owns the wait — a price, never a
    veto. Measured on seed 0: **27 clears / 7 deaths**, score **279750** —
    L26 clears first-try (**C4139**) and L27 follows (**C4860**); L1–L25
    census lines byte-identical (the fix fires only at the t=429 decide —
    the t=428 state dumps match and decide() there returns wait, not LU),
    L22's perturbation death (Dtongling@3857 → C1829) untouched. The
    frontier pin recalibrates with it: `levelsCleared >= 27` (a stub of the
    sweep reverts to 25 and dies in the suite), and the law carries its own
    mutant leg. The wall moves to **L28** — zenchan@402 ×6 (the next law).
    bobcheck **PASS 135**; the mutant legs die **25/25**.
3. Caves 1–20 are hand-authored rooms (cave 1 the arcade's round-1 cave;
   caves 2–10 the first authored slice, #7378 bullet 3 — signature layouts:
   the throne, the cross beam, the staggered climb, the bridge, the twin
   spines, the mesas, the high road, the keep, the staircase; caves 11–20 the
   second slice, #7594); caves 21–100 are single-screen generated layouts.
   Enemy *kinds* are homages (Zen-Chan/Pulpul/Gouyu analogues: walker/hopper/
   swimmer, plus MONSTA the green/red switcher in the generated pool, #7605),
   not sprite reproductions — the earlier claim of Batoya/Pengu kinds was
   never true of the code and is corrected here; the ROM's wider roster was
   never transcribed (lane law: no network beyond GitHub/npm), flagged like
   the rest of this section. **CLOSED by #8713 (roster clause):** the
   lane-actionable half shipped — GOUYU, the water-fish homage, joins the
   generated pool in place of one zenchan slot (#7605's own shape: the
   hand-authored caves keep their fixed spawns, only the deep game re-rolls).
   Its law: a span-bound 0.55 walker — priced at every planner projection
   site through the ternary default, zero planner edits, no charge, no hunt,
   no pause — and the snail rule's first named exception: in a wet cave it
   keeps its full patrol through the shallows while every other walker
   crawls at 0.3. Original teal/gold sprite in the game's drawing language,
   BASE_PAY 150 between the zenchan's 100 and the monsta's 250. The homage
   law stands: kinds are homages, never transcriptions — the ROM's own
   roster remains untranscribed by lane law.
 4. Item shop: BETWEEN caves the run stops at a shop (#7378 bullet 1) — the
    door pays LEVEL_BONUS/100 coins on a `coinsEarn` event (a separate wallet,
    the run score's ledger stays exact), and SPEED (green power) / FLAME (red
    power) / SHIELD (absorbs one hit) are bought with the cursor + fire. The
    buffs apply at level start and survive death retries; reaching the next
    door wipes the order slip. Auto-advances after `CFG.shopPause` ticks, so
    headless runs never stall; the census pilot never buys (the shop is
    optional input). The arcade's full fruit-stall goods (hammock, 100k…) are
    out of scope. No two-player *screen*
    split (both dragons share the cave — co-op is the original's shape; P2 is
    keyboard WASD+F, CPU partner mode exists for phones/harness).
    #494: seat 2 is a `src/utils/slotSources.js` slot — mode 2 runs it as
    `cpu` (planner Bob wrapped as a pad emitter), mode 3 as `human` (WASD+F
    merged with gamepad slot 2), and `__game.reset(seed, 2)` +
    `__game.step([p1, p2])` fill it with a driven model; every source arrives
    as THE one pad and `padToBob` folds it for the sim.
3. **The lightning payoff lands silent — CLOSED (#9456, scout 2026-12-20,
   lane e):** a
   chain-9 pop drops LIGHTNING and `zap()` kills every free enemy at once —
   the sim pushes a `zapKill` per kill (plus a `score` event each), but
   `index.jsx` handles neither: the roster simply ceases to exist behind the
   one LIGHTNING! toast and the shake — no per-kill burst, no zap sound at
   the enemy, no score readout. The original pairs its screen-wide flash with
   visible per-enemy feedback; here the biggest reward in the game reads as
   enemies teleporting. Shipped in #9456: per-kill pop burst + impact ring
   (rings capped so a full-roster volley stays readable), one aggregate zap
   sweep under the loop, the volley total riding the `LIGHTNING! ZAP +N`
   toast, and a bobcheck coverage check that every event type the sim emits
   is handled in the UI or declared internal-only — proved red on `zapKill`
   before the handler, green with it.
4. **Solo life pips wore the second seat's blue — CLOSED (#9484 scout round
   2, 2026-12-22, QA mini):** the pip row under the play floor drew pip 0
   green and every reserve pip P2-blue from the game's first commit, with no
   blue dragon on screen in a solo run — the HUD read as a two-seat cabinet
   while one dragon played. The pips now name the dragons that own the run:
   a solo run is all green; a two-seat run keeps the green/blue echo, which
   at least names both dragons in play. Found by the round's scout rotation
   (attract over the live demo, a desktop run on real keys, a phone leg at
   390x720 — zero page errors on every leg); the shop leg was not reached
   this run (the scout's blind keys died the run first) and the phone stick
   is the floating anchor by design, so neither is filed.

5. **The cave's own HUD called cave 20 "CAVE 10" — CLOSED by #12538 (scout
   round 3, slot e, 2026-12-30):** the canvas HUD line and the level banner
   printed `lv.name`, the theme-block name with the position inside the
   theme (`CAVE 10` on the twentieth cave, `PRECIPICE 01` on the first) —
   while the shell HUD and the level counter carry the absolute cave
   (`LV 20`, `LEVEL 20`). From cave 11 on the game's own HUD number is
   always lower than the true cave: a player who has cleared nineteen caves
   is told they are on cave 10, and the entry banner reads "LEVEL 20 —
   CAVE 10", two numbers for one cave on one screen. Found by the round-3
   scout's cave-20 leg (the boss cave's own HUD). Fixed on the display side
   only — the data keeps both fields: the HUD line now prints
   `<theme> <absolute>` (`CAVE 20`, `SEA FLOOR 31`) and the entry banner
   `LEVEL <n> — <theme>` (`LEVEL 20 — CAVE`), so every surface carries the
   true cave number exactly once and the theme still names the palette.
6. **The LEVEL n CLEAR toast lands inside the ITEM SHOP card — CLOSED by
   #12546:** the shop is entered on the level-clear beat, and the clear toast
   (priority 6, ~110 ticks) rode in the canvas centre column — exactly where
   the shop card prints its header, COINS row and first item; under the
   card's 0.88 scrim the leftover toast read as a ghost column inside
   "ITEM SHOP / COINS / …" (scout round 3, cave-1 shop leg). The toast now
   draws after the card, and inside the shop it takes its own band under the
   footer line (`H - 8`, size 7, glow 3 — clear of "NEXT CAVE IN" at
   `H - 22`), at full strength; outside the shop it keeps the centre-column
   spot and still sits under the attract scrim (ART.md rule 6). Draw-side
   only — the sim, the countdown and the purchase window are untouched.
7. **Reserve life pips sit on the cave floor inside the play field — CLOSED
   by #12553:** the pip row drew at the bottom-left ON the floor row, in the
   field, beside the actors — at a glance a row of small green blobs standing
   on the cave floor read as enemies or pickups, not as lives (scout round 3,
   every leg's bottom-left corner). The row now lives in the HUD band's left
   column under the 1UP score — the classic lives slot — fully inside row 0
   where no actor reaches (dragons clamp at y 24, enemies 28, bubbles 34);
   the #9484 seat-color law is unchanged.
8. **The roster is five families plus the boss; the original's other
   families are absent.** Zenchan / pulppul / tongling / monsta / gouyu
   cover walkers, a floater, a jumper, the switcher and the water exception;
   the 1986 original also fields wall-phasing ghosts, a stationary
   shot-spitter and a secret bonus enemy — movement classes this cave has
   no answer to. Open, and flagged for Jon under the homage law (gap 1):
   kinds are homages, never transcriptions, and the ROM roster stays
   untranscribed by lane law. A phasing family also breaks the planner's
   row-projected contact bands, so it is a census-shaped build, not a
   one-line pool entry.

## Verify

```bash
npm run bobcheck            # Node, 139 checks
npm run bobcheck -- --mutate  # + 29 mutants that must die
npm run slotcheck -- --mutate # #494 determinism: cpu pads recorded, replayed via model seats
npm run bubbleplay          # Chrome, real keys only (needs `npm run dev`)
npm run lint:bob
```
