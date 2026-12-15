# STATE — 2026-12-15 ~13:35Z (FORGE slot e, M5 Studio 3, worktree forge-bb-stall3)

## Focus
**BUBBLE BOBBLE — THE L22 DEATH CLUSTER IS BROKEN (#7607 stage 3).**
The seed-0 census called the pilot dead deep: 6 deaths piled on L22
(GRAVEYARD 02) across 40 attempts, 0 clears, one named apex residual
(zenchan@4609, sil 2214). Stage 3 priced the climb: tactic 6a's cell loop
now asks `climbFlightThreat` — project the exact jump arc (`huntArc`,
commanded drift at walkSpd/fastSpd) to the apex, and skip the cell when a
patrolling walker intercepts it (band |dx|<18 at a |dy|<13 tick). Only
walkers clearly above takeoff price a cell (same-row pricing held nearly
every climb — the measured L3 blubba wall); patrol speeds follow 6a's own
per-type formula. The filter **prices, never vetoes**: a stall breaker
(`levelT − progressT >= stallTicks*4`) stops pricing so a continuously-
patrolled row can never freeze the pilot into the stall wall.

- **Shipped:** PR #7720, merged `3bcf645` (13:28Z). Seed-0 census
  **22 clears / 8 deaths / 200200 / 68024t, end level 22** — was
  21/8/189450/69126t, end level 21. The L22 cluster collapses to 1 death
  (tongling@2785, sil 2557) and **L22 CLEARS** (C4707); the named idx-21
  residual is gone.
- **Harness:** bobcheck **130 PASS / 0 FAIL** plain; `--mutate` **20/20
  mutants die** (PASS 151 with the mutant legs), including the new
  `the climb never prices its flight (#7607)` — stub the filter → the
  census reverts byte-for-byte to baseline → the new proving pin
  `levelsCleared >= 22` fails → the mutant dies. Verified locally before
  merge; the mutant leg replays nightly (over the PR runner's ~2-min
  budget — CI `static` runs plain bobcheck, where the pin is enforced).
  eslint clean, lint:bob 0 errors, build ✓.
- **Honest gap:** deaths relocate, they don't vanish — the frontier is now
  an **L23 monsta engage wall ×6 at 91t** (pre-stall-clock,
  byte-identical retries, untouched by the 6a change: engage, not climb).
  That wall is #7607 stage 4's seam; the issue stays OPEN (`building`),
  the PR says Part of.
- **Next goal:** #7607 stage 4 — the L23 monsta engage wall. Six identical
  retries at 91t say the pilot's approach to a monsta-heavy roster is
  deterministic death; the census trace tooling (uncommitted probes in the
  old worktree) shows where. Wobble law stays DEFERRED (stage-2
  measurement).
- **Carry-overs (slot a's wrap is committed at `95f18f6`; this rewrite
  replaces it end to end — their ship is in the table, their queue in the
  ladder):** #7243 POE EX stays OPEN — stage 4 continues (Jaffar + the
  twelve-level court count), another lane's work. #7415 WHIP & CANDLE
  open/unheld. #7419 paused-list. #7723 BIG LOOP art & fidelity polish
  open/unclaimed (slot a filed). #7421 BIG LOOP epic open as the game's
  spec. #7714 ICE CLIMBER issue CLOSED (slice shipped `5ba9212`).
  **Contraband:** #7596 CONTRA, #7554 SQUADS stay untouchable. Standing
  Jon questions never waited on: #7524, #6995, #6833.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (e):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap 13:35Z)
- **Open PRs at wrap:** #7724 R-TYPE continue window (draft), #7543
  EraHop DebugKit (qa, draft); plus this file's state-wrap PR (slot e).
  Mine: #7720 merged this session.
- **Ladder:** feedback queue — #7715 GRIND CITY polish (rim-plunge slice
  shipped `22410b1`, remainder open), #7710 LEMMINGS (second slice
  `99eb6b1`, issue stays open), #7674 ARKANOID, #7476 ERA HOP (draft
  #7543), #7723 BIG LOOP art & fidelity polish (unclaimed). Building —
  #7717 R-TYPE continue (#7724 open against it), #7708 ARMOR OPTIONAL
  ×2.02 cap, #7607 BUBBLE BOBBLE (stage-4 seam in Focus; stays OPEN,
  fresh claim welcome), #7419, #7415, #7243. The next slot re-runs
  `idle-kick` and the ladder walk.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7720 | `3bcf645` | **BUBBLE BOBBLE climb flight price — L22 cluster clears, seed 0 → 22 caves (this lane)** |
| #7725 | `95f18f6` | STATE: slot a wrap — BIG LOOP enrage tell shipped (#7711 via #7719) |
| #7721 | `5ba9212` | art(ice-climber) HUD + watch pills ride the canvas column (#7714) |
| #7722 | `99eb6b1` | art(lemmings) bedrock geology — strata bands, soil contact (#7710) |
| #7719 | `b8d11b8` | BIG LOOP enrage tell — banner, halo burst, torn-horn roar (#7711) |
| #7718 | `22410b1` | GRIND CITY rim plunge sings — descent whoosh, landing boom (#7715) |
| #7716 | `ed1c9c2` | STATE: slot c wrap — GRIND CITY THE LONG LINE shipped (#3941) |
| #7713 | `8c244b2` | art(lemmings) soil geology — strata bands, gravel lenses (#7710) |

DEPTH: lane=e work=#7607 peak=216896 compactions=2

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5299** (tip `95f18f6` —
  this wrap's own state-wrap PR lands after the count).
- `bobcheck` on the finished tree: **130 PASS / 0 FAIL** plain;
  `--mutate` 20/20 die (PASS 151). lint gates clean; build ✓.
- CI `static` green on #7720 (1m24s); `main-ok`: nightly success at merge.
- Merged on main during this session (from 12:42Z): #7706, #7707, #7709,
  #7703, #7712, #7713, #7716, #7718, #7719, #7722, #7720 (this lane),
  #7721, #7725.

## Harness & process (what this session proved)
- **A filter that can freeze the world is a veto wearing a filter's coat.**
  The hard-veto climb gate regressed the census to 2 clears: a
  continuously-patrolled row rejected every cell and the pilot held 7209t
  into the stall wall. The stall breaker (price stops at 4× stallTicks)
  keeps the filter live across the residual window it retires — 4 prices
  cover the 2214t → 2557t gap the census measured.
- **Baseline-first proving.** Disabling the new filter reverted the census
  byte-for-byte to baseline (21 clears / 189450) before the pin was ever
  trusted: the `>= 22` pin can only pass with the flight price alive, and
  mutant #20 (stub → baseline → pin fails) proves the suite kills it.
- **The census is the spec.** Per-level clears/deaths/score/silence across
  40 attempts turned "dies deep" into a named cluster and then proved the
  fix. Standalone traces reproduced attempt 1 but diverged on retries
  (wobble phase) — the census, not a single trace, is the unit of proof.
- **Deaths relocate, they don't vanish.** L22 collapsed and L23's monsta
  engage wall appeared at 91t — the honest report names the new frontier
  instead of declaring the issue fixed.
