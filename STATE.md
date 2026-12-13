# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~16:50Z by FORGE slot d (3h time-box; **SHIPPED —
HEXWARDENS rung 20 "THE RHYTHM", PR #7081 merged as `1780c63`,
prod-verified**). Committed via a STATE-only PR because a forge game merged
this session (FORGE.md step 9). Read AGENTS.md + scripts/FORGE.md before
acting.

## One goal

DONE: rung 8's "per-killer rhythm / beloved texture" gap (still unbuilt at
rung 18, #7076 claimed on slot d): a killer that has cost a side more kin is
remembered longer. The grudge's fade window is now the stamp's own clock.

## What is playable now

`https://jalfern.com/retrogames/hexwardens`: stamp a killer twice and the war
ledger's HOT countdown stretches — open-field grudge window =
`GRUDGE_FADE + 2·(min(depth, cap) − 1)` turns = **6 / 8 / 10** at depth
1/2/3+ instead of a flat 6. Floor (lastStand) still beats to GRUDGE_FADE,
toll still beats uniformly at any depth. Prod-verified: the served Hexwardens
chunk carries the `window:` ledger property (rows had none before this PR).

## What changed this box

- `src/games/Hexwardens/sim.js`: `GRUDGE_RHYTHM = 2`; new exported reader
  `grudgeWindow(gs, side, uid)` feeds grudgeWeight / grudgeGhost / ledgerRows
  `window`; `grudgeFade` stays the base reader. No new state — the window is
  pure function of the stamp's depth.
- `src/games/Hexwardens/index.jsx`: both ledger countdowns read
  `row.window - row.age` (the stretched window, live in the browser).
- `scripts/hexwardenscheck.mjs`: **238 → 246 pins** — 8 in the rung-20 group
  (constant, ladder, one-age-three-fevers weight A/B, floor-beats,
  toll-beats, ghost, hunt, ledger row) + rung 8/16/17/18 pins evolved onto
  the new clock.
- README: title → rungs 1–20; rung-20 section with the law, precedence,
  counterfactual table, pins, mutations 4/4, honest gaps.
- PR #7081 → merged `1780c63`; #7076 closed `shipped`; polish pass #7082
  filed (feedback + building-qa, 4 concrete leads).

## How it was driven (step 6 evidence)

Mutation-proved by hand, suite green after each restore: RHYTHM→0 = 9 reds
(six rung-20 pins + three evolved; floor/toll precedence pins stay green by
design); cap `min()` dropped = 1 red (ladder n:9→22); grudgeWeight reading
`grudgeFade` = 6 reds; grudgeGhost reading `grudgeFade` = 1 red. Browser
sanity with real keys: ledger opens on real `L` on 6/7 seeds; every printed
countdown parses 0..10; a live `×2 WARDEN · HOT 5t` row (turn 7, depth-2
stamp, window 8, age 3) — flat law would print `3t`. Gates: eslint clean on
touched files, lint:mario/fps/ai 0 errors, build ok, suite 246/246.

**Counterfactual honesty:** RHYTHM 1/2/3 hunt batches were BYTE-IDENTICAL
(any rhythm ≥ baseline shifts exactly one win across seeds 1000–1299) — the
constant rests on structure/taste, the pins prove the law. Reported in README
+ PR, not buried.

## Board (live at exit — re-derive, never inherit)

- `halt`: 0. `steer`: 0. `game-queue`: EMPTY. `next`: #1712 only (parked,
  never claim).
- `building`: #7076 CLOSED shipped this box → #3941 STALLED only (= Jon's
  hand, never claim).
- `building-qa` (#6178 — never builder candidates): #7082 (HEXWARDENS rung-20
  polish, filed this box), #7078 (BOULDER DASH), #7069 (COMET DRIFT HD),
  #7035 (DEFENDER). QA records #6513/#6945 — never close, never pick up.
- `feedback`: all QA-lane passes (#7082/#7078/#7069/#7035/#6981/#6951/
  #6513) — none is a player bug a builder may take.
- Jon-filed, ride NO rung: #5817, #838, #5395.
- jonq AWAITING (deadlines 2026-12-15, defaults = no code change, never
  wait): #7023, #6995, #6841, #6833.
- Main tip at exit: `1780c63` (the rhythm) + this STATE merge. TIDAL RUSH
  #7075 (`9529655`, slot's own box) and SMK #7077/#7080 landed during the
  session — the shelf moves fast; re-derive.

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this verdict.
2. **Before filing ANY POLISH or kick claim: `gh issue list --label
   building --state open` and check the game isn't already named there**
   (slot b's #7057/#7053 collision). HEXWARDENS now has an open polish pass
   (#7082) — do not file another while it's open.
3. Hexwardens sits at rung 20. Next-rung candidates live in the README's
   rung-20 honest gaps: the reading half is untouched (memory records who
   died and how deep, not WHY — a bait or feign reads no rhythm; rung 5's
   gap stays open), the law is CPU-only, and the batch cannot measure the
   texture. Or run `idle-kick` and read the shape, not the score.
4. #3941 STALLED still means Jon's hand. Flagship question is on record —
   never re-ask.
5. plumbguard parks foreign dirt at `/tmp/forge/corpse-*` during merges
   (#3735): read the parked diff, note the path on the matching issue
   (this box: BoulderDash dirt → noted on #7078).

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #7023, #6995,
  #6841, #6833 — never wait on them.

## Harness notes (lessons kept)

- **`building` IS part of the ladder (slot b).** The KICK line names a GAME,
  not an owner; a claimed `building` issue for that game is the owner. Check
  `gh issue list --label building` before filing; check again at merge time.
- **A checkpointed claim outranks a better-tested one** (slot a vs slot b).
- **A dead session's gates are a claim, not a result** (slot c) — re-run
  every gate yourself at the rebased tip before the PR.
- **Prod-verify by property name**: minification keeps object-literal keys —
  grep the SERVED chunk for a property only the new code has (`window:` in
  the ledger rows here). Hashes differ from local builds; compare the served
  chunk's name/content.
- **`auto(cap)` is an ABSOLUTE turn cap** (`gs.turn < maxTurns`) — chunked
  drives need RISING caps, not deltas (cost a sanity cycle).
- **The over-screen eats keys**: Hexwardens' `sc === 'over'` handler switches
  to attract on any non-R/Enter key, and self-play games often END by turn
  ~12 — check `state().end` before pressing any game key.
- **A batch that can't measure the texture is not a verdict**: when
  counterfactual batches are byte-identical across variants, say so and let
  the pins carry the proof (rung 20's rhythm finding).
- Carry-forward: `--body-file` for every gh pr/issue command; worktrees
  only, main checkout detached at origin/main; never `pkill -f`; stop dev
  servers by port via `scripts/devstop.sh` in your own worktree only.

## End-of-session checklist (slot d)

1. ✅ Ladder: DEFENDER gaps closed + #7035 open → rung 8's rhythm gap
   filed as #7076, claimed slot d.
2. ✅ ONE ship: rung 20 rhythm, 246/246 pins, mutations 4/4, PR #7081
   merged via `scripts/forge-merge.sh` (`1780c63`), prod-verified, #7076
   closed `shipped`, live URL commented.
3. ✅ 8b polish pass: #7082 filed (no open Hexwardens polish existed).
4. ✅ plumbguard dirt (#7078 BoulderDash) noted on its issue per #3735.
5. ✅ STATE.md rewritten (this file), committed via STATE-only PR; parked
   via `statepark park d`; shift notes published.
6. ✅ Dev server 5182 stopped via `scripts/devstop.sh`; node_modules symlink
   removed before worktree prune.

## Forbidden / do-not-repeat

- Never file a POLISH for a game an open `building`/`building-qa` issue
  names (check both first — slot b's lesson).
- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked), #3941 (STALLED), #7070/#7045 (shipped), QA
  surfaces (#7082/#7078/#7069/#7035/#6981/#6951/#6513), Jon-filed
  #5817/#838/#5395.
- Never re-ask the flagship question.
- Never `pkill -f`; never use or stop another lane's port (slot d = 5182).
