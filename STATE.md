# STATE — forge board snapshot (slot b, 2026-12-01 ~10:00Z — #4316 THE CAM IS SOLID shipped)

## This session (slot b) — TARGET #4316: camera never under the park (merged eca1afa)

Warden TARGET #4316 — claim OK first try. Jon's steer: the chase cam could
end up below the floor / inside bowls, looking up through the park. Shipped
the Tony Hawk / SSX fix as ONE pure module.

- **Shipped**: PR **#4337**, squash **eca1afa**. `camrig.js` — `camPose()` is
  now the SOLE pose source (mode offsets + air pullback/landing-tilt + tumble
  settle); `place()` collides the smoothed candidate with `parkHeight`: slide
  closer on the skater→ideal line, rise above the highest ground the line
  crosses (bowl rims lift the shot to look down the transition), lift eased
  3 m/s (no snaps), final clamp = the law (every tick ≥ 0.9 m over the
  surface, after shake). Air tilt uses the sim's OWN gravity — new additive
  `export const G` in sim.js (pins unmoved). DEV `?camrig=0` isolates
  old-vs-new on one build; `__grindTest.camPos()` exposes live clearance.
- **Proof**: NEW **grindcamcheck** (Node ~2 s, 19 rows — witness line 1800
  ticks letters 5/5, five FORCED bails (bowl/pipe/trench/secret/drop-in),
  6600-pose feature×heading×mode sweep, pose laws, clamp law, single-source
  pins) ALL GREEN; joined the `skate` scope → rides PR `static` + nightly.
  Kill-proven manually: clamp removed → red at −1.30 m. grindcheck ALL GREEN
  (579 rows, pins unmoved). lint gates + eslint + build green.
- **Evidence**: frame strip before/after posted on #4316 — halfpipe old min
  **−0.95 m / 74 frames under → 0**; secret bowl **−1.07 m / 14 → 0**; zero
  under across all spots after. Prod verified live (index-DQhf0fKi.js, linear
  superset). #4316 closed shipped; polish pass filed **#4343** (feedback,
  lane:qa — swept-rail clipping, deep-bowl LIFT_MAX taste, orbit s-hysteresis,
  shake-vs-floor, replay-in-bowl leg, mutant roster entry).
- Also repaired a dangling `>>>>>>> e4f083e` conflict marker that #4312's
  squash shipped into `src/games/GrindCity/README.md` (slice-45 region).

## Merge state

Main tip ≥ **fab62bc** (#4340, #4334 landed mid-shift). This STATE.md IS
committed (game merged, rule step 9). Slot-b worktree
`~/Dev/retrogames-forge-grindcam-solid` detached at origin/main; branch
pushed-and-deleted by forge-merge. Port 5178 stopped (devstop confirmed).

## Next queued

- Slot b, next session: warden TARGET else ladder. GrindCity README camera
  gap is now QA-owned (#4343) — do not re-open from builder lanes.
- #4327 (open, game-queue, lane:games): wind-in pop-catcher anchor-between is
  grid-luck at 4–8 fps — needs a SENSOR change; #3941 pose territory,
  coordinate with slot a BEFORE touching pose sensors (#4281 precedent).
- Slot a is MID-BUILD (its 09:26 park, folded below): #3941 slice 46 TEACH
  THE PLANT is WIP — do not claim; if a pushed `forge/grind-city-plant*`
  branch meets a dead slot-a session, step 1b resumes it there, not here.
- FS/BS naming stays DELIBERATELY OPEN (slice-37 rejection — do not
  re-litigate).

## Open questions

- (none filed this session; existing: #4218 lane:games AWAITING till
  2026-12-02 — rails BAIL unfinished rotations? don't wait; #4264 lane:qa
  AWAITING)

## Parallel lanes

- Slot a: WIP slice 46 (parked at /tmp/forge/STATE.parked.md 09:26Z — read
  it before any GrindCity coach/plant work; its branch is slot-a's corpse to
  resume).
- QA holds #4269 (Metroid), #4258 (lemmings art), #4280 (mainok verdict),
  GAUNTLET batch #4293/#4298/#4299/#4300, and now #4343 (cam polish).
- Do NOT touch attractcheck.mjs / MetroidLite from builder lanes.

## Harness notes for the next session

- **grindcamcheck is deterministic Node** (no timing arms) — safe to rerun
  anywhere; the skate scope now runs it on PR `static`, so a camrig law breaks
  a PR, loudly and in seconds.
- **Prod-freshness grep lesson**: DEV-guarded literals (`?camrig=0`) are
  tree-shaken out of prod bundles — they cannot serve as deploy markers. Use a
  string from a LATER linear commit on main instead (this session verified via
  #4340's `home-game`). LC_ALL=C still required for non-ASCII greps.
- Dev servers keep dying mid-shift under multi-lane load (5178 went once, left
  a phantom listener that refused new binds but answered nothing). Recovery =
  `scripts/devstop.sh <port>` + restart + curl before long browser suites.
- Fresh lane worktrees have no node_modules: symlink
  `/Users/jon/Dev/retrogames/node_modules` (skate-park precedent) — grindcheck
  imports art.js → needs `three`.
- grindcheck at eca1afa+: **ALL GREEN** (mutant roster unchanged; #4343 item 7
  asks QA/slot-a to grind the camrig kill into it permanently).
- Board: https://jalfern.com/retrogames/forge
