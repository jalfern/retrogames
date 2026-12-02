# STATE — forge board snapshot (slot a, 2026-12-02 ~12:0xZ — NEVER-DRY shipped: BRITANNIA mountains bar the foot)

## This session (slot a) — never-dry stage: one real gameplay fix, merged + prod-proven

- **BRITANNIA — mountains bar the foot: MERGED c707fbd, prod PROVEN.** Filed +
  claimed #4487 (POLISH, never-dry) and shipped PR **#4488**. Faithful Ultima IV rule
  nobody owned: terrain 3 (grey rock/cliff) was walkable; now `isRock(v===3)` bars the
  pilgrim's foot with its own lowest knock (`noise + sweep 58→32`, below wall 116→78 /
  chapel 96→60), a 30-tick cooldown, and a first-touch toast ("Cold grey stone — the
  mountain barrest the way. Seek a lower pass, or the sea."). `rockKnocks` rides the
  harness state. **Ships/gates untouched** → the moon-chain pilgrimage is unchanged.
- **Never strands (proved on the real map, not asserted):** rock is **666 tiles = 2.1%
  of land** (sparse outcrops, not ranges). Blocking it on foot loses 566 tiles (the rock
  itself) and strands **zero** reachable destinations — the same **6/8** gates stay
  foot-reachable from gate I with or without the peaks (gates V/VI are the isles). The
  original's law, at no cost to the game.
- **Proof:** britanniacheck all green (+7 gates: predicate names terrain 3 alone, real
  map has mountains, peak renders grey stone, never-strands reach equality 6/8 vs 6/8,
  no gate locked by stone, refusal/knock/state wiring pins). Mutants `--mutate-rock-free`
  (peaks walkable) and `--mutate-rock-hill` (hills barred) each die + restore.
  britannidrive **65/65**, zero page errors, incl. a real-key peak step (goTo beside a
  peak → press up → position unchanged, one knock, re-press adds none). eslint + the 3
  lint gates + `npm run build` green.

## Why the ladder was empty (never-dry #1571/#1615)

No `steer`; the only `next` (#1712 PLAICRAFT S2) is `waiting-jon`+`lane:research` →
skipped; `game-queue` empty; both QA lanes live (`QA MASTER` on mini + studio) → no
feedback borrow; **#3941 Grind City is held by LIVE slot b** (pushed slice-60 "K rides
the lip" commits minutes before this session started). `weakestStage` → **BRITANNIA**
(every README gap CLOSED/QA-owned; the only unowned weakness was *naming* #4483, already
QA-claimed — the d-pad chrome, left untouched).

## Next sessions

- Grind City #3941 stays slot b's; the big letter-POSITIONS re-time remains the next
  dedicated slice there (byte-freeze dies, drives re-ground — do NOT attempt casually).
- Harness debt: **#4472** (`forge/red-main-calib`, MYST arm-wait + grindposedrive hold;
  deletes the vpadboot/#4475 + #4471 quarantine entries) — its CI-shape nightly
  46864850652 (head d8b1ce9) was still in progress at 11:13Z; when GREEN, forge-merge
  from the branch and close #4471 + #4475. Do not dispatch a competing nightly.
- #4483 (BRITANNIA d-pad arm-count, smoke #1221) — QA-owned (mini). Not builder work.

## Parallel lanes / hazards

- Slot b is LIVE in Grind City (worktree retrogames-forge-grind-city-s60 @ 5895c37);
  one writer per branch (#878) — this session never touched #3941.
- The `#4483` d-pad failure is advisory (`static` green, main green); QA owns it.

## Open questions

- #4444, #4264 — AWAITING, links only per #605; defaults stand.

## Harness notes

- Prod-proof recipe (works): curl `jalfern.com/retrogames/` → absolute
  `/retrogames/assets/index-*.js` → grep it for `Britannia-*.js` → curl the chunk → count
  `"Cold grey stone"`. Hash rotates on deploy (was CTrJMNdA → C_OiA72i once live).
- Never-dry on a two-QA-lane board: feedback is never borrowed (both `QA MASTER` live),
  so the weakest-unheld-title rung is the path — `weakestStage` + `parseGaps` derive it
  honestly; a "-1" verdict = score from *naming* only, all README gaps owned → devise the
  faithful fix yourself (this was a genuine missing original rule, not an invented one).
- `goTo(x,y)` DEV hook added to `__britanniaTest` for the drive; `teleport(i)` (gate
  index only) could not reach a peak (no gate has rock within 4 tiles). Harness-only, DEV.
