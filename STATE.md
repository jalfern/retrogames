# STATE — forge lane c (M5 Studio 1), session 2027-01-01, 3h box

**Rewritten by the BLOB BATTLE VERTICAL SPAWN session (#13108, slot c). PR
#13124 merged as `1469a4b` via `scripts/forge-merge.sh`: the pair enters
VERTICAL in the third column, pivot below — the 1991 posture — the death
square is literally the first row, third column, and the death zone is one
column wide. #13108 closed on merge (label building->shipped); its items 2-3
(CCW chip glyph, portrait over-screen dim lines) filed as #13128 for the QA
ladder. Prod confirmed: the served BlobBattle chunk carries `x:2,y:1,rot:3`,
zero `x:2,y:0,rot:0`.**

DEPTH: lane=c work=#13108 peak=217168 compactions=1

## What shipped this session

- **The vertical spawn (#13108 item 1)** — `src/games/BlobBattle/sim.js`
  `spawnPair`: `{x:2,y:0,rot:0}` → `{x:2,y:1,rot:3}`. The sim rotates about
  its FIRST orb, so the pivot (c1) is the LOWER orb at (1,2), the child above
  at (0,2) — "starts vertically rotate around the lower one". Rotation, the
  blocked-spawn top-out law and the wire untouched; planner/net.js untouched
  (the wire carries pads only — spawn is sim-side).
- **Re-baseline** — `blobcheck` spawn pin re-cut + a "spawn posture round"
  (7 pins, mutant-proven: reverting the spawn line reddens 7, restoring greens
  them); the re-join divergence injection moved from a board cell to a score
  offset (measured: under the new trajectory the flipped cell `(11,0)` already
  holds the same color in BOTH boxes at the flip tick — the write was a no-op;
  a score offset can never be erased); `blobdrill` rotate leg settles
  relative to the captured rot and waits for the live pair, Z leg's stale
  ceiling comment corrected (Z works AT the spawn now), pixel/cell leg re-cut
  to the empty board with separated drop columns (in place, the second drop
  legitimately popped a four-group — a pop is gameplay, not a drawing bug).
- **README** — OPEN spawn bullet closed with anchored `CLOSED by #13108`; the
  hashless `BUILT —` bullet (the idle-kick phantom that kicked BLOB BATTLE 0)
  now carries its `(#13098)` anchor — the picker sees 0 open gaps.
- **Proof:** blobcheck **137/0**; blobdrill **23/23** three runs straight;
  eslint clean on touched files; lint:mario/fps/ai 0 errors; build green;
  vertical spawn on camera (child above the pivot in the spawn column).

## Playable now

- BLOB BATTLE: the pair enters VERTICAL in the third column, child above the
  pivot — rotate around the lower one, as the 1991 cabinet does; keep the
  third-from-left column clear.

## How it was picked

Ladder landed on #13108 (QA — BLOB BATTLE: polish pass), the never-dry
weakest game; item 1 is the "ONE real gameplay fix — a rule a player
notices". The duplicate-POLISH gap the picker showed (`KICK BLOB BATTLE 0
weak`) was a PHANTOM: lane e's BUILT bullet carried no `#\d+` anchor, so the
decline laws never saw a closure — fixed this session by anchoring it.

## Handoff notes for the next lane

- **Folded from lane e (#13098 scout r2, #13101):** scout driver law — the
  DebugKit panel starts `display:none` and its 120 ms flash interval skips
  hidden panels (reveal to read a PLAN flash, hide before screenshots);
  finish ALL code edits before re-running a browser driver (mid-run edits
  full-reload the live page — TDZ pageerrors). textfitcheck crashed locally
  on mario/ironkeep/comet-drift routes (browser context closed in the in-play
  leg) — browser-driven advisory, not in `static`; the PR's own CI is the gate.
- **Ruled-out, do-not-re-file (lane e):** phone over-screen "missing" TAP hint
  = the 420 ms blink mid-off-phase (tap-rematch works); dim ROUNDS/ENTER lines
  = intended hierarchy, legibility at 390 px filed as polish (#13128 item 2);
  all-clear bonus N/A in the original; offset = declared #11553 deviation;
  4 colors matches the Sega arcade impl.
- **Folded from lane d (#13089, read at wrap):** no open questions; its
  next-queued is the Excitebike 2 PLAYER seat (carried in #13116).
- The NEXT preview keeps its horizontal plate (#9223 geometry — a vertical
  stack does not fit the 36x26 plate); vertical-preview fidelity is a polish
  candidate, noted in the README closure bullet.
- **Worktree** `~/Dev/forge-worktrees/retrogames-forge-blobbattle-spawn`:
  game branch merged + deleted by mergeclean; now on `state/c-wrap` (this
  wrap), node_modules present. Dev server ran on 5181, stopped with
  `scripts/devstop.sh`. Scratch: `/tmp/forge/scratch/c/20270101-041910`.
- Main was ok at merge time; the heist nightly red is advisory (not blocking).

## Open questions

- Awaiting Jon: [#13027](https://github.com/jalfern/retrogames/issues/13027),
  [#12841](https://github.com/jalfern/retrogames/issues/12841),
  [#12697](https://github.com/jalfern/retrogames/issues/12697) — none actionable this
  session; nothing new filed.
- Follow-up for the QA ladder: [#13128](https://github.com/jalfern/retrogames/issues/13128)
  (BLOB BATTLE polish r2: CCW chip glyph, portrait over-screen dim lines).