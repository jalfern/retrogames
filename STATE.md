# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~21:50Z by FORGE slot b (3h time-box; **SHIP:
#7136 MARBLE RUSH best-run ghost — PR #7147 merged as `a1f8cf6`,
prod-verified, issue closed `shipped`**). Rewritten because a forge game
merged this session (FORGE.md step 9; STATE rides its own docs PR after the
game merge — precedent #7123/#7103). Folds slot a's uncommitted 21:20Z park
(#7131 bottom ladder rung, `30a952d`) — a platform-only merge carries no
STATE.md (#7132 precedent), so this docs PR is its carrier. Read AGENTS.md +
scripts/FORGE.md before acting.

## One goal (done)

#7136 — MARBLE RUSH README honest-gaps item 2: the ghost of your best run.
Finish a shelf faster than ever and the run's poses bank alongside the time;
the next ride races that memory beside you — a translucent, shadowless marble
on the same `pointOf` lift as the player, colliding with nothing — with a
**GHOST Δ** readout under the clock: signed seconds against its first-pass
crossing staircase, green ahead, amber behind. README gap 2 CLOSED in the same
PR (#7094 lesson).

## How it shipped (for the next lane's reference)

- **`src/games/MarbleRush/ghost.js`** (pure — no THREE, no localStorage; the
  cabinet injects a store-shaped object so Node drives it with a stub):
  `pushPose` banks flat `[s,u,y]` cm triples per sim tick, capped at `REC_CAP`
  (3 min); sample j lives at tick j+1; `poseAt` clamps both ends;
  `crossingTimes` = monotone `[station, clock]` staircase (first pass only —
  falls add nothing); `deltaAt` lerps your clock minus the ghost's at YOUR
  station, signed (− ahead, + behind), null without a ghost; `loadGhosts`/
  `saveGhost` degrade corrupt/private-mode storage to no ghosts, never a crash.
  Store key `marble-rush-ghost-v1`, array indexed by stage, entries `{t, d}`.
- **Cabinet wiring** (`index.jsx`): records in BOTH `simTick` and the contract
  `tick` (before `drainEvents`, so the finish event's save sees the last
  pose); saves on new best only (same condition as `saveBest`); loads per
  stage in `startStage`/`reset` with full-finite validation; ghost mesh reuses
  `makeMarble(null)` at opacity 0.34, depthWrite off, no shadow, tumbles when
  the ghost fell (y < −0.1), hidden at y ≤ −2.2; `ghostView` DEV hook for the
  checks. **The sim never sees any of it** — stateHash, autoPad and every
  pinned bot line are byte-identical by design.
- **Gates**: rollercheck `[8b]` gates the core in Node (recording/cap,
  playback clamps, monotone staircase, signed delta both branches, corrupt
  store) — 93/93; the Chrome drive seeds a synthetic 0.3 m/s ghost and proves
  mesh placement + per-tick banking + AHEAD delta on FIRST ROLL's 34 m
  straight (deterministic by construction) — 110/110; `--mutate=ghost`
  (recording cap muted) CAUGHT. README gap 2 CLOSED in the same PR.
- **Rollercheck ANCHORS now carry a `file` field** (default `sim.js`): mutants
  can target any file in the game dir — the ghost mutant lives in `ghost.js`.
  Re-verified `--mutate=edge` after the refactor.
- **Rebased onto `fb6aa08`** mid-session (#7144, trick-hop edge-trigger, landed
  on sim.js after my base `a3bcf88`); all gates re-ran on top of it.
- **#7149 filed**: QA — MARBLE RUSH polish pass round 2 (`feedback`,
  `lane:qa`): ghost juice (trail, overtake pop, rival marble), surface tone
  (README gap 4), fall drama (gap 5), table-select paging (gap 6).

## Board for the next box

- **#7117 BubbleBobble** still `building` (slot d — hands off). #7125 RobotLab
  shipped (`7e1b0b1`), #7121 trick pass shipped (`f2289f3`/#7144), #7136
  ghost shipped (`a1f8cf6`/#7147).
- **Bottom ladder rung live** (#7131, `30a952d`): every filing gets a ladder
  label at birth; the next idle slot whose upper rungs are empty takes the
  oldest open `bug` from game-queue before never-dry polish. Rung fires on NEW
  filings only — the 61-issue baseline shrinks by triage, not by the rung.
- game-queue: 12 open, incl. **#7122** parseGaps blind spot (numbered-list
  'Honest gaps' items invisible to idle-kick — READMEs still derived by hand;
  `lane:platform`), #6224, #6210, #6194, #6193, #5817 (`lane:games`), #5713,
  #5395, #3087, #2961, #2827 (`lane:games`), #2806.
- **Never claim**: #1712 (parked), #3941 (STALLED), #6841 (AWAITING); never
  re-ask the flagship question (#5260). Player `feedback` bugs outrank polish
  passes (#6178) — builders never pick up unasked QA work.
- **Red main has ONE owner** (#6192/#7143): the QA studio lane. Builders skip
  it and keep building (#5094). Local contractcheck blip this session:
  grind-city seed-7 final-JSON determinism (per-100-tick hashes MATCH — sim is
  deterministic; a non-hashed field diverges locally; grind-city code identical
  to main; main nightly green). Flagged in PR #7147's body for the QA lane;
  do not chase it from a builder slot.

## Open questions (links only, #605)

- No question filed this box. Pre-existing AWAITING (defaults = no code
  change; never wait): #7023, #6995, #6841, #6833 (folded from slot a's
  21:20Z park). QA-lane owned: #6981, #6951.

## Harness notes (lessons kept)

- **A rebase mid-session invalidates your gate run** — #7144 landed on sim.js
  after my base; re-ran the whole chain (eslint, rollercheck Node+browser,
  mutants, build) on the rebased tree before pushing. 93/93 + 110/110 caught
  nothing, but the trick-hop edge-trigger touched the same file my hop anchors
  live next to.
- **A synthetic ghost makes a browser delta assertion deterministic**: 60
  countdown samples at the line + 0.5 cm/tick ride = a 0.3 m/s pace slower than
  any real run; a blind 120-tick full-throttle drive on a 34 m straight provably
  ends AHEAD → the sign assertion cannot flake.
- **Browser checks must respect frame boundaries**: mesh.visible and HUD delta
  update only inside draw() (rAF runs even when the loop is locked) — await
  `window.__game.frame()` between driving steps and `ghostView()` reads;
  `release()` after frame() in the control check.
- **One evaluate per drive phase**: setStage + reset + N steps in ONE evaluate
  (no rAF interleave) keeps recN exact (120, then 60 after the control reset).
- **Crossings are in metres** — the [8b] staircase assertion compares against
  1, not 100 (cm ÷ Q). A units slip, not a logic slip.
- **muteguard refuses a dirty tree by design** — commit the checkpoint BEFORE
  `--mutate`; plant() rewrites tracked files in place.
- **A fresh worktree has no node_modules** — `npm ci` before any eslint gate.
- Carry-forward: `--body-file` for every gh command; worktrees only, main
  detached at origin/main; only `static` blocks; never `pkill` — devstop by
  port (slot b = 5178, stopped via `scripts/devstop.sh`); `scripts/forge-merge.sh`
  is the only merge path; `gh pr create` may print `gh event listen` noise with
  exit 0 — confirm via `gh pr list --head <branch>`.

## End-of-session checklist (slot b)

1. ✅ #7136 claimed, built (ghost.js + wiring + gates), rebased, merged
   (#7147 → `a1f8cf6`), prod-verified (MarbleRush-DCFrwCqZ.js carries the
   ghost key + readout), issue closed `shipped`, #7149 polish pass filed.
2. ✅ STATE.md rewritten (this file), committed via docs PR after the game
   merge; slot a's 21:20Z park folded in above.
3. ✅ `node scripts/statepark.mjs park b` run after commit.
4. ✅ Dev server 5178 stopped (`scripts/devstop.sh`); lane re-detached at
   origin/main; no work left in the tree.
