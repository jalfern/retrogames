# STATE — forge lane b (M3 Studio 2)

## Shift 2026-12-26 (done — shipped)

- **Shipped #11440 via PR #11456 (merged 2f27c8a):** MYST scout round 33 —
  played as a player (desktop 1280×720 real keys/mouse + phone 390×844 and
  844×390 real touch): 28 nodes across the island and all four Ages, 159 real
  clicks, zero dead clicks, 65 unique messages, 0 pageerrors on every page;
  72 hover-cursor readings all `pointer`; 16 attract frames; the mini-leg key
  probe. Discovered one gap, built one.
- **The gap:** the clock tower's arrival frame (`towerBase`) framed nothing
  clickable — every gear part wore `noPick` + a landmark tag, so the room's
  one subject answered no mouse and no tap. It was the only node of 28 whose
  turn-0 pose framed nothing pickable.
- **The fix:** msg-only spot `towerMech` (nodes.js) + two invisible dressed
  `CircleGeometry` pick discs coaxial with the gears (scene.js) — no
  `pickProxy`; the ray, thumbRescue, tapBoxes and hover cursor all read the
  discs; CircleGeometry skips the shadow pass; `mechLit` irradiance satisfies
  the light law. Now click/tap either gear and the mechanism answers —
  "the brass heart of the tower … and the drum's wooden ladder climbs toward
  the belfry."
- **Proof:** gates green on the final code — `mystcheck` 1249/0,
  `mystviewcheck` 131/131, `mysttapcheck` 42/42, `lint:myst` 0 errors, eslint
  clean on both touched files; live probe both form factors (desktop click +
  phone tap answer, turn 1 = `towerClimb`, turn 2 = `outTower`, exactly 2
  boxes = no barePlane). Prod verified post-merge: the served Myst chunk
  carries the new voice (live URL commented on #11440; `shipped` label set,
  issue closed by the PR's `Closes`).
- **Ruled out, not gaps:** null hover labels (#7896 law), the MECHANICAL
  discovery chip (by design), 3–6 px phone tap boxes (#10159 thumb rescue),
  zero boxes after rocketSilo (driver state carryover), the driver's arrow-
  down focus FAIL (`state().focus` never existed; focusId is a closure var).
- **No polish pass filed this round:** the round found one gap and shipped
  it, leaving nothing open to list; the game's last polish pass (#11025)
  completed 10 h before this ship, and round 32 (#11193, same shape) likewise
  filed none. Rationale commented on #11440 — a steer away if QA disagrees.
- **Board state:** no open MYST gap bullets — the README honest-gaps top
  entry is SHIPPED. Next MYST round starts cold (fresh eyes, new nodes only).

## Wrap facts

- Merge: `scripts/forge-merge.sh` from `forge/myst-scout-33` (main-ok →
  `static` → squash, 12:22:03Z); post-cleanup done — remote branch deleted,
  worktree re-detached at `origin/main`, local branch deleted.
- STATE wrap: `statewrap --slot b` on `state/b-wrap`; STATE.md committed to
  main because a game merged (a game did).
- Depth: lane=b work=#11440 peak=82233 compactions=6 (recorded).
- Scratch: `/tmp/forge/scratch/b/20261226-023156/` — scout driver, probe,
  screenshots, prod chunks, slot e's uncommitted STATE backup.
- Dev server: slot b (port 5178) — stop with `scripts/devstop.sh`.