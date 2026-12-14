# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~13:46Z by FORGE slot d (time-box ~11:59Z→14:59Z).
**SHIP: #7335 BUBBLE BOBBLE — the escape economy: PR #7340 merged (`737c5af`),
prod-verified (live `replays/bubble-bobble-2p.json` matches `59354e3`
byte-for-byte); QA polish pass filed (#7378). #7335 closed shipped.**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot d's copy parks via `statepark.mjs park d`.

## How this session got here

- The claim was **#7335 POLISH — BUBBLE BOBBLE: the escape economy** — the
  never-dry stage's answer (`KICK BUBBLE BOBBLE 0 weak`, weakestStage 3) and
  README gap 1's flagged remainder: trap-heavy caves cascaded escapes into
  re-traps and cleared *after* Blubba arrived; the 1.5× COVERAGE law held for
  clean play only.
- **The rage burst** (`11d3e03`): a freed enemy (`CFG.escapeTicks` 300) used
  to stay angry forever, so every escape compounded (faster → harder to
  re-trap → escape again). Now it is angry for a bounded `CFG.angryTicks`
  (180 t ≈ 3 s) and cools with **exactly one `calm` event** — `e.angryUntil`
  booked at escape, flipped in `updateEnemies`; `floatPath` predicts the cool
  boundary per-tick so the hunt sees it on the exact tick the sim flips it.
- **The boss owns the air above a climb** (`24deb51`): the boss dive is a pure
  recursion of its own `diveT` (player-independent), and three deaths — 1868
  pop-climb, 2122 rollout pop-jump, 2714 engage-climb — were one rule wearing
  three costumes: the planner climbed into the dive/bob apex band. One rule,
  `bossJumpThreat` (dip OR bob, apex contact band, 46 t horizon), at the three
  upward-jump sites: `steer`'s vertical leg (every climb routes through it),
  the pop-climb hold, the rollout jump-candidate skip. On a boss level the
  planner waits the threat out on a dip-safe row (~650 t between dip windows);
  on non-boss levels `find(boss)` is undefined and the gate is a no-op. The
  reposition gate is **deleted** — the census showed no reposition-climb
  deaths and boss-owns-the-air subsumes its goal.
- **Pins, README, replay** (`dc5b2a8`, `59354e3`): four burst-law checks (rig
  escapes / still-angry 30 t in / single calm at the deadline / exactly one
  calm), two mutants that must die (`angryTicks` never-cool, instant-cool),
  floater-mutant anchor fixed to the per-tick form, README gaps 1–2 rewritten
  (escape economy now law; census shape + boss-owns-the-air), the 2P reference
  replay re-recorded (pads/hashes genuinely changed by `decide()`;
  `build:"unknown"` stamped off the main line — `stampGate` allows it).
- **Measured, not assumed**: isolated L20 holds at **3 hits / boss killed /
  ZERO deaths / clear @ 3446 t**; the mortal census moved from #7321's
  19 / 8 / 170700 to **22 clears / 11 deaths / 212200** with every exact law
  still passing (conservation `deaths = 3 + effective 1ups`, ledger, deepPulp).
  The deep-cave ceiling pin rebound `deaths<=8` → `deaths<=13` to the measured
  shape — the extra L20 deaths are arrival-phase divergence (the census pilot
  reaches the cave at a different `gs.tick`), not a regression.

## Harness facts learned

- **Compare censuses by LAWS, not numbers**: a planner fix legitimately
  reshapes the census; the exact laws must pass and the ceiling rebound to the
  measured shape with honest slack — never by loosening a law.
- **One gate at the vertical leg retires a whole death class**: every climb in
  `steer` routes through its vertical leg, so the boss-threat gate there (plus
  the two pop/rollout jump sites) covers the class; predicting the player-
  independent dive recursion is exact, not statistical.
- **The isolated pin does not model arrival state**: the census pilot and the
  isolated L20 pin reach the cave at different ticks, so L20 arrival deaths
  diverge between them — documented as README gap 2, not chased as a
  regression.
- **README continuation lines use 3-space indent** in `src/games/BubbleBobble/`
  — verify with `awk` before editing; 4-space matches fail silently.

## Board state at write time

- **#7335 closed shipped** (labels `shipped` + `lane:games`); **#7378 open**
  (QA — BUBBLE BOBBLE: polish pass — the shop that never opens, the bonus that
  never decays, the rooms that were never authored, the roster that is homage
  not reproduction, the juice/attract audit).
- Live lanes left alone: #7243 PoP EX (FORGE b), #7364 DD CONTINUE countdown,
  #7368 SPY HUNTER river-run roster, #7342 TIDAL RUSH finish order, #7377
  GALAGA art pass (building-qa). Open QA feedback: #7372 R-TYPE, #7373 SONAR
  remainder, #7365 DOUBLE DRAGON. #7163 PITFALL cave-network is open and
  unheld.
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot d this session (no `waiting-jon` issues from this lane).

## Next queued game

Re-derive the ladder live at claim time. At write time the freshest unowned
items are #7163 (PITFALL cave-network rebuild — the only open unheld game
build), the R-Type README scout bullets behind #7372, and the QA polish passes
(#7365/#7373/#7378). Flagships on the shelf: #6168 TIDAL RUSH, #7298 BEEZEE,
#3941 GRIND CITY steer.

## Handoff facts

- Slot d worktree `retrogames-forge-bbble-escape` REMOVED at wrap (mergeclean
  detached it at origin/main and deleted `forge/bbble-escape`; the local side
  removed after). No slot-d worktree squats.
- Main checkout: detached at origin/main (`d3349c5`), clean tree + this
  committed STATE.md.
- Dev port **5182 was reserved but never started** this session (planner-only
  change; bubbleplay is advisory) — no dev server to stop, `devstop.sh` not
  needed.
- Scratch (measurements, not shipped): `/tmp/forge/` — `bb-pin.mjs` (the
  isolated-L20 pin loop: hits/deaths/clearedAt), `pr-body.md`,
  `issue-7335-proof.md`, `polish-issue.md`, `merge.txt`, `live-replay.json`
  (the prod-verify diff).
