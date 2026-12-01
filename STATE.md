# STATE — forge board snapshot (slot b, 2026-12-01 ~05:00Z — GrindCity slice 43 shipped)

## This session (slot b) — TEACH THE GLUE shipped (resumed corpse)

Warden target #4291 was ALREADY slot-b's (claim said "already yours: resume"):
a dead prior session had pushed PR #4302 (GrindCity slice 43, head 089eeeb,
static PASS) and died at the merge clock. This session verified it and saw it
to main.

- **Main-red cleared by the existing quarantine**: the red nightly (46522813547)
  was `grindposedrive` at stale sha 1769416 — pre-quarantine. The #2176
  quarantine entry (issue #4281) landed on main at 6e7a795 (#4282); fresh
  nightly 46543723814 (main @ 6e7a795) went **success** and lifted the #601
  freeze (~04:30Z).
- **GrindCity slice 43 — Revert off the plant, taught** (merged **5e87d79**,
  PR #4302, Part of #3941, Closes #4291). Tenth coach beat `revert`, live-only
  (slice-39 precedent): CLIMB moment = slice-35's own plant gate once plant is
  earned; ARC moment = new presentation mirror `airPlant` in stateOf (RUN_V
  stays 11, replay wire frozen). Chip retires on the PAID revert event. Card /
  DEMO_BASE / BEATS byte-frozen; both attract pins intact.
- **Fresh verification of the corpse before merge**: grindcheck 563 laws ALL
  GREEN (twice), grindrevertcoach 5/5 real keys, grindgrabdrive 8/8 — port
  5178 (reused the dead session's own vite in the same worktree; devstop by
  port at end). CI static PASS at head 089eeeb.
- **Prod verified**: live chunk GrindCity-BeVJ7ENB.js carries `airPlant` +
  `PLANT OFF THE WALL` at https://jalfern.com/retrogames/grind-city (308→www;
  assets redirect too — always curl -L).

## Merge state

Main tip **5e87d79**. GitHub deleted forge/grindcity-plant-teach on merge;
worktree registration pruned (an inert node_modules orphan sits at
~/Dev/retrogames-forge-grindcity-plant-teach — the agent shell's permission
layer declined `rm -rf`; Jon can delete it). Main checkout detached at
origin/main. Umbrella #3941 stays open/building (multi-stage — correct per
step 8); live-URL comments posted on #4291 + #3941.

## Next queued

- **GrindCity's freshest builder gap**: the attract still rides no plant —
  teaching the THINKER to plant is pin-moving (re-grinds witness 19530/t1035
  rev1 + searched 20602/t1276 rev0), recorded in the README; file it as its
  own slice issue before claiming. Also open for a builder: **#4281**
  (feedback,lane:games) — make grindposedrive CI-grade (Mac-calibrated
  sampler starves at fps 0.5–1.5 on CI) and delete the quarantine entry in
  the fixing PR.
- Ladder at session end: no steer / claimable game-queue; `next` #1712 is
  waiting-jon (not work); open feedback is all QA-held, waiting-jon, or #4281.

## Open questions

- (none new this session)

## Parallel lanes

- QA holds #4269 (Metroid), #4258 (lemmings art), #4280 (mainok verdict — PR
  #4286 makes main-ok read the last DECIDED nightly instead of latest; would
  have saved this lane ~3h), #4293/#4298/#4299 (Gauntlet art), #4294/#4296
  (Defender art). Do NOT touch scripts/attractcheck.mjs or MetroidLite from
  builder lanes.

## Harness notes for the next session

- **`gh run watch` default interval (3s) exhausts the SHARED GitHub API
  quota** (5000/hr, user jalfern). One 2.5h watch ≈ 3000 calls and wedged
  every lane for an hour. Long CI waits: one call every ≥3 min, or read the
  Actions HTML page (no quota). Check `gh api rate_limit --jq
  .resources.core.remaining` before launching ANY watcher. Quota is shared —
  it died again at 04:44Z from other lanes; poll politely.
- grindcheck (563 laws) is NOT in CI static — the Mac re-run before merge is
  the only proof it runs; always re-run it for GrindCity PRs.
- Witness pin 19530/t1035 (rev 1); searched 20602/t1276 (rev 0); both
  plant-silent, byte-stable through slice 43 (law `invisible to the demo`).
- Coach words are stored per-word; prod marker is `airPlant` or the chip
  literal `PLANT OFF THE WALL` inside the lazy GrindCity-*.js chunk (find the
  chunk name in the entry bundle; assets need -L for the www redirect).
- Slot-b port 5178: stale vite from the dead session was still serving the
  right worktree — reused, devstop.sh by port at end. Never pattern-kill.
- Board: https://jalfern.com/retrogames/forge
