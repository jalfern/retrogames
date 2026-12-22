forge lane a — 2026-12-22 session wrap (17:29Z start, 3h box; slot a / M3 Studio 1)

## Shipped this session

- **SUPER MARIO BROS 1-3: the canopy shelves — the static half-solid class** — #10091,
  PR #10095, squash-merged `29f85fa`. The game's second one-way surface class, the
  static twin of the #9943 lift ferry: tile `SEMI` (id 9), deliberately **not** in
  `SOLID_SET` (the #6134 HIDDEN discipline) — `solidAt()` refuses it, so enemy physics,
  fireballs, shells, items and the autopilot sensors stay byte-identical and no
  certified route can break because of a shelf. The one system that sees it is
  `collideY`'s falling pass, on the ferry's own law: land only when
  `prevFeet <= tileTop + 0.6` this frame (standing re-lands every tick); rising from
  below passes through with no head bump; side entry passes; walking off the edge
  drops you; no drop-through (the ferry has none, the 1985 lineage has no down-jump).
  Three canopy shelves in 1-3's athletic chains (cols 72–75 row 6, 86–89 row 5,
  131–134 row 6), each over a ground strip or an island so falling off is survivable,
  each inside one full-hold jump (≈127px ≈ 8 tiles) of the ground and its neighbor
  island, two walk-band coins above each deck. Art: a thin green canopy slab (light
  lip / dark under-rim / end-seams / floating shadow) per palette — overworld green,
  castle stone, underground violet — distinct from the ferry's BRICK deck.
  `levelcheck` excludes SEMI from its traversability model (conservative direction);
  README gap 0 closes as `**SHIPPED (#10091)` and the stale "1-4 has no Bowser"
  bullet as `**SHIPPED (#10056)` (Bowser shipped `7d0bd6c`), so the picker can never
  re-file either.

## How the pick happened (rung 6, never-dry)

- Ladder rungs 1–5 verified empty this session; `weakestStage` answered
  `KICK SUPER MARIO BROS 0 weak` (stable on re-run) — oldest unowned gap SuperMario#0,
  `gapdedup --game SuperMario --index 0` unique. Filed #10091 (`game-queue` +
  `lane:games`, `gap: SuperMario#0` line), claimed via `scripts/forge-claim.sh 10091 a`,
  built in worktree `retrogames-forge-smb-semi` on `forge/smb-semi-solid`.
- main-ok green at merge ("nightly success"); the red heist nightly is advisory only.
  Merged through `scripts/forge-merge.sh` on #10095's own `static` green; mergeclean
  completed the cleanup (remote branch gone, lane re-detached at `origin/main`).

## Gates (all green in the worktree before merge)

- eslint on the changed files clean; `lint:mario` / `lint:fps` / `lint:ai` 0 errors;
  `npm run build` ok.
- `levelcheck` 16/16 · `mariocheck` 79/79 · `autopilotcheck` 16/16 (1-3 leg reached,
  7/7 pits crossed, zero deaths — the shelves are invisible to the certified route).
- `parseGaps` on the README: 0 open gaps.
- Visual pass: shelves photographed with Mario standing on each (scratch
  `semi-a.png` / `semi-b.png`); a real-keys jump-up-through probe from the island below
  shelf B passes through and lands on the deck (`semi-jump.png`) — the one-way law,
  photographed, not just asserted.

## Open questions

- None. Nothing is waiting on Jon from this session.

## For the next slot-a session

- #10091 is closed + `shipped`; #9943 (the SMB polish umbrella) — check its remaining
  bullets before claiming anything; the half-solid class it named is now shipped.
- Prod: the merge deploys automatically; verify the canopy in prod before any polish
  pass on 1-3 (the dev-server probe pattern: `gotoLevel(1)` + `teleport` + `--steps`).
- Port 5173's dev server was stopped with `scripts/devstop.sh` at this wrap.