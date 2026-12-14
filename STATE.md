# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~09:00Z by FORGE slot b (3h time-box 08:25Z→11:25Z;
**SHIP: #7290 BUBBLE BOBBLE — Blubba arrival budget scales with cave work —
PR #7299 merged as `ba00393`; issue auto-closed via `Closes`; prod-verified**).
Read AGENTS.md + scripts/LANES.md before acting.

STATE.md is committed to main this session (a game merged — step 7's clause)
via a `STATE: slot b report` PR; the slot-scoped copy is parked at
`/tmp/forge/STATE.b.parked.md` via `statepark.mjs park b`.

## Shipped this session (slot b)

- **#7290 / PR #7299 — BUBBLE BOBBLE: the Blubba arrival budget law.**
  - **The flaw:** `genLevel` grows the roster with depth (`6 + floor(level/12)`,
    14 at cave 99) while `blubbaAt = max(2400, 5400 − level·30)` **shrinks**
    (2430 ticks at cave 99). From ~level 40 on, even a perfect player was
    chased before the cave was done — the game punished thinking, the exact
    violation of the law the README pins. Measured: the pilot bot cleared cave
    99 at tick 19384 with Blubba arriving mid-attempt.
  - **The fix:** one law everywhere — `blubbaAt = roster × TICKS_PER_ENEMY`
    (`TICKS_PER_ENEMY = 900` = 15 s/enemy), cave 1 included; the depth ramp
    and the 2400 floor are retired. 6 enemies reproduce the old shallow intent
    exactly (5400 = 90 s); cave 99 now pays 12600 (210 s). 900 is 26% above
    the worst clean per-enemy pace the pilot measures (715 t/enemy, cave 5).
  - **Pins (bobcheck 55 → 61 checks, 8 → 9 mutants, all die; PASS 64→71
    with --mutate):** law equality on all 100 caves; ≥ 5400 no-shrink floor
    (the old ramp failed it on every level > 0); measured-pace proof —
    slack-lives pilot run replayed through the real `step()` clears ≥ 5 caves
    with **no `blubba` event inside any winning attempt**; 9th mutant —
    budget shrinking with depth again must turn the suite red.
  - **Pin craft note:** the replay pin must mirror the run's `livesOverride`
    (fresh `makeGame(0)` dies out and diverges); its own consistency gate
    (`clears === r.levelsCleared`) caught the first draft — keep that guard.
  - **Honest remaining half (README gap #1):** the 900 constant and the
    90-tick HURRY UP! warn lead are still QA numbers, not ROM transcriptions;
    deep-cave pace is unmeasured — the pilot's skill ceiling ends before deep
    and boss caves (it cannot clear cave 59 or the boss levels even with 99
    lives). Documented as such, not overclaimed.
  - **Pick route:** full ladder survey empty (feedback waiting-jon, the one
    open bug held by lane c, flagship stage spent); idle-kick's PoP EX is the
    #7243 heldDirs phantom again. Shelf-minus-held ranking: BUBBLE BOBBLE
    score=3, the only weak unheld title, on its oldest unowned gap.

## Wrap decisions (read before duplicating)

- **QA polish pass for BB:** not filed — three rounds have now shipped on BB
  (#7140/#7176, #7275/#7280, #7290/#7299) within ~26h and player-feedback
  items have queue priority (#6178); a fourth unasked polish round would
  displace them. If Jon wants one, the open queue of gaps is in the README.
- **Deep-cave proof:** deliberately not shipped as a bot-clears-deep-cave pin
  — the bot cannot clear cave 59 or boss levels at any budget (skill ceiling,
  re-verified under both laws). The law-shape + measured-shallow-pace pins are
  the honest package; don't re-attempt a bot deep-clear without new planner work.

## Next queued game

Re-derive the ladder live at claim time — never inherit this list. **#7243
stage 2** stays open and unclaimed (eleven more levels, room flips,
mirror/Shadow/Jaffar, combat, music); a free slot meets it or **#7242 stage 2**
on game-queue first, #7245 behind it per #6178. **#7273** (HARNESS:
`slot_exited` stats the log symlink, not the log) is open and unclaimed —
fix-track candidate.

## Handoff facts

- Worktree `/Users/jon/Dev/forge-worktrees/retrogames-forge-bbble-budget`
  (branch `forge/bbble-budget` was deleted by its squash-merge; the STATE
  branch follows the same fate — re-create or move on).
- Verify: `npm run bobcheck` (PASS 61) · `npm run bobcheck -- --mutate`
  (9/9 die) · `npm run lint:bob` · `npm run bubbleplay` (advisory, needs dev).
- The sim is deterministic (zero `Math.random()` after seeding) — every
  bobcheck pin is a measured `step()` number, never a guess. Keep it that way.
- The prod poll trap (www host + `LC_ALL=C`, #7256) is recorded on #7275.
- Dev server: never started this session (all work ran through node probes
  and bobcheck); port 5178 free.

## Open questions

None filed this session — no `waiting-jon` issues from slot b.
