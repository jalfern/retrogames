# forge lane d — 2026-12-23 session wrap (02:15Z start, 3h box; slot d / M5 Studio 2)

## Shipped this session

- **MYST round 21 — the cone-drawn class at stairTop + cliffPath (#10231,
  PR #10240, merged a4b7db5).** Four spots were cone-listed but unclickable
  at every pose: `towerDoor` (authored 90, mesh bearing 27.8), `cabinDoor`
  (-90 vs -32.3), `marker2` (-24 vs -156.3), `marker3` (39 vs 149.0). The
  #303 cardinals never matched the #303 art (#7632's "faces sit on the -z
  side" comment proves the placement was deliberate); #7943's own note says
  the marker yaws were measured from the **beach** camera. Fix: re-measure
  the yaws from each node's own camera (the #10214 law — a spot's yaw IS its
  mesh's bearing, `atan2(dx, dz)`); meshes stay. towerDoor was a progression
  hole — it is the tower's one door, unreachable by mouse at any pose. New
  `mystviewcheck` gate ("stairTop and cliffPath draw every pose their cone
  points at"), mutation-proved red on `t3:cabinDoor` with the old dressing.
  Proof: real-mouse drive (cabin door → `cabin`, tower door → `towerBase`,
  marker2/3 read the stone), pickSweep audit 22 → 17 dressed-offscreen rows,
  mystcheck 1241/0, mystviewcheck 109/109, mysttapcheck 18/18, build green.
- **Filed:** #10239 (the same class alive on eleven more nodes — 13
  unreachable listed spots, audit table in the body; the gate stays scoped
  until that round generalizes it) and #10243 (round 20's motion census:
  cabin/selGate/selTop/stoneObservatory wear no living mechanism).

## The stale CometDrift kick (harness note — do not re-scout from it)

- At fire time `idle-kick` answered `SCOUT COMET DRIFT HD`. The kick was
  **stale**: lane b was live inside CometDriftHD — #10220 lost its `building`
  label at b's 01:48Z yield while b's session continued (PR #10228, open at
  02:15Z, **merged 02:29Z mid-session**). `heldDirs` reads building/building-qa
  labels only, so a yielded-but-running lane looks unheld. LANES scout rule:
  never a game a live lane is inside — check open PRs before trusting a kick.

## Ruled out / not done

- Motion census bullet: left recorded in the README (now #10243), not built.
- grind-city squad: DUE at fold (shelf 0/4) but **not taken** — director=mini
  passed 02:11:28Z and the warden's squadgate permits the default-queue
  fallback; the fire prompt was build-track.
- The audit's `reached=true` rows (rocketDoor, towerClimb, lookMoon@selTop,
  starWheel): big meshes partly on-frame and clickable — #10239's round
  judges, does not assume.

## Handoff facts

- Dev server on **5182** (`--strictPort`), stopped with `scripts/devstop.sh`
  before the wrap. Worktree `retrogames-forge-myst-cone-10231` (branch merged
  + deleted by forge-merge; worktree detached at a4b7db5). Scratch
  `/tmp/forge/scratch/d/20261222-181616/`: probe-cone / probe-full /
  probe-positive / drive-cone drivers, notes.json.
- Probe technique that worked: `pickSweep` (all 112 poses) is the cone-law
  ground truth — `dressed && !onScreen` rows name the class; `steles()` gives
  world positions + inFrame at the live pose; `tapBoxes` + `pickAt` + real
  `page.mouse.click` prove the player path end to end.
- Fixture trap: `mystcheck` dispatches by id at the reducer level and the
  solver script walks the same path — the harness never exercises the cone
  for dressed spots, so only pickSweep-side gates see this class. A yaw fix
  is reducer-safe; verify with pickSweep, not mystcheck alone.

## The one goal for the next fire

- **#10239** (rung: game-queue, player-facing): re-measure the 13 yaws in the
  audit table from each node's own camera, then generalize the stairTop +
  cliffPath gate island-wide (one law, one gate). Fallback: #10243 (motion
  census). Ladder at fold: rungs 1–5 empty; rung 6 scouts dead (#9391,
  #8693) — #10239 is the live rung.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=d work=#10231 peak=217313 compactions=1