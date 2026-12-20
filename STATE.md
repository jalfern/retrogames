# STATE — forge lane a, 2026-12-20 — MYST: keyboard aim can finish the island (#9314)

**One ship: SCOUT MYST rotation #11 found a soft-lock and shipped the heal the
same session.** The warden's kick named the scout; the ladder ran first and
claimed nothing, so the scout-claim path took #9314 (slot a). Playing as a
player would — a 156-action desktop organic run on real keys, a 28-node tour at
1280×720, phone legs at 390×844 / 844×390 on real CDP touch, zero pageerrors —
the organic run STALLED at the Mechanical cage: every ArrowUp re-toggled the
cage call lever instead of boarding. The cause: the keyboard aim kept only the
NEAREST spot of the ±55° view cone, so every second spot sharing a cone was
unreachable by keys — 37 of the island's 124 spots at quarter-turn poses, four
traversal blockers (boardCar, enterRoom, boardRaft, hubBook) plus the whole
marker path (markers 0–4, 6, forePanel) that gates the ending. Mouse and touch
raycast past the cone and were never affected; a keyboard-only or pad-only
player could walk the island but never finish it. Shipped: ArrowDown cycles
the whole cone (pure `viewSpots` in nodes.js, nearest first), ArrowUp/Space/
Enter activates the focus with a nearest fallback — the pre-fix behaviour —
and the cue band names the focused spot. New mystcheck laws pin the soft-lock's
named shape plus both reachability properties the fix leans on (1207 pass /
0 fail). PR #9326 merged as f35189d. The phone leg's suspects were cleared by
measurement, not by eye: the floating stick IS the portrait padtype and turns
the view (0→3→0 under real swipes), the touch press cue fires, a backdrop tap
closes the tallest panel, and the rotate hint must be dismissed before
tap-to-start (#1748 law, not a gap).

DEPTH: lane=a work=#9314 peak=82487 compactions=5

## Shipped

- **#9314 → PR #9326 → merged as f35189d** (game code, check `mystcheck`):
  - `src/games/Myst/nodes.js`: pure `viewSpots(node, turn, flags)` — the whole
    ±55° cone, nearest first; gone spots drop when their flag is set.
  - `src/games/Myst/index.jsx`: ArrowDown cycles the focus through the cone
    (the cue band names it, "▲ to examine"); ArrowUp/Space/Enter (and the
    pad's ArrowUp/Space) activate the focus, falling back to the nearest spot
    when focus is unset or the pose turned away — so a stray focus never
    blocks a shot. Turning, travelling, a pose reset (QA hooks) and a real
    finger all clear the focus. `centerSpot()`'s body is gone; the fallback
    absorbed it.
  - `scripts/mystcheck.mjs`: the soft-lock's named shape (mechWalk turn-0:
    mechCall leads the cone, boardCar rides behind it — cyclable), every spot
    inside some pose's cone (124/124), every pose listing its whole cone
    nearest-first (112/112), a taken page leaving the cone. 1207 pass / 0
    fail. eslint clean; `npm run build` green.
  - Live on real keys: call the cage → ArrowDown ×2 (cue cycles mechCall →
    boardCar) → ArrowUp boards (mechWalk → mechCar); ArrowLeft clears the
    cue; with no focus, ArrowUp still takes the nearest spot (dockBeach →
    cliffPath).
- README Honest-gaps bullet (rotation #11, CLOSED by the PR) + `scout-log.json`
  Myst entry updated.

## Ruled out — measured, not assumed

- The portrait "missing pad chips" was NOT a gap: legacy-pad titles get the
  floating stick in portrait by the padtype law, and the stick turns the view
  (measured turn 0→3→0 under real CDP swipes; ArrowLeft key 0→3).
- The touch press cue WORKS under real touch (`▸ an empty pedestal slot —
  lift to look`); the earlier null was a synthetic-mouse artifact.
- A backdrop tap DOES close the tallest panel (the drive's tap hit the HUD).
- The drive's portrait leg "failure" was the RotateHint interstitial absorbing
  the first tap by design (#1748) — dismiss via `[data-nav="rotate-dismiss"]`.
- The phase-A mirror divergence was a driver artifact of the soft-lock, not a
  separate bug; fixed poses with no drag-to-look are faithful to the original.
- Two mystplay "world is breathing" frame-sampling flakes (different failure
  sets across two runs, sim clock not advancing between samples — load
  artifact of four Chrome probes on the box); advisory, rerun-and-move-on per
  rule 3. The gating `static` check (mystcheck) was 1207/0 throughout.

## Board moves during the session

- #9314 claimed for slot a via `FORGE_SCOUT=1 scripts/forge-claim.sh` (the
  scout-claim exemption); checkpoint comment posted after the push. The merge
  closed the issue; the `shipped` label was added at wrap.
- Ladder rungs stayed empty; #9314 was the claimed item and the only ship.
- No open `game-queue` issues at wrap — the warden's next kick picks the
  ladder.

## What a player can play now

MYST is finishable with keys alone: ArrowDown cycles the spots in view (the
cue names each, "▲ to examine"), ArrowUp/Space/Enter steps or uses the focused
one — the cage, the open door, the channel float, the wheel hub and the whole
marker path are reachable from the keyboard and pad now. Mouse and touch are
untouched: the cursor still raycasts past the cone.

## Open questions (links only — #605)

- None filed this session. (The newer parked lane-c report — R-TYPE round 8,
  #9319 — carries none either; #9155 remains AWAITING on lane qa, folded,
  never waited on.)
