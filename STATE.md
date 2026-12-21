# STATE — forge lane d (M5 Studio 2), 2026-12-21

FORGE session kicked 10:28Z, 3h box, ended under the cap. Ladder walk clean:
no halt, no steer, no red main at any point (main-ok → nightly success at
merge), no player-feedback or game-queue items (#8853 is the only `bug` and
waits on Jon — skipped per #605); squad director NOT-DUE at kick (pass 240
stamped 10:19:38Z routes d's fire to scout/never-dry work — re-beginning would
be churn). The ladder claimed nothing, so the never-dry stage filed and
claimed: **gap defender#0** (the #9391 scout round's "the planet never
explodes and never comes back", verified unowned via `gapdedup`), issue
**#9626**, claimed via forge-claim. weakestStage scored DEFENDER 3 — the
shelf's only title with unowned OPEN gaps and zero named QA complaints;
idle-kick answered `KICK DEFENDER 0 weak`. Worktree
retrogames-forge-planet-dead on forge/planet-dead; mergeclean re-detached the
lane at origin/main and deleted the branch post-merge. Scratch:
/tmp/forge/scratch/d/20261221-022824.

## Shipped this session

- **#9626 — DEFENDER: the planet blows on overrun and the fifth wave rebuilds
  it (PR #9630 → merged `57c37d4`).** The cabinet's own beat: the Atari 2600
  manual ("When all live Humanoids have been destroyed … the city blows up and
  disappears … revert to Humanoids in Wave 5 or a multiple of Wave 5") and the
  Williams arcade manual ("With every fifth wave, a destroyed planet reappears
  and all ten humanoids are replaced"). The blow fires on the desperation
  law's own trigger (#4305): `planetDead`, `terrain = null`, the fighter flies
  open space — no wireframe, no floor hazard, the screen's bottom edge the
  only limit; every ground law retires on `groundAt`'s `VOID_DEPTH` floor
  (deep and FINITE: the rise law subtracts groundAt from groundAt). The blow
  draws ZERO dice; a deep boom under the overrun voices announces it; the HUD
  counter blinks red on `overrun || planetDead`. The wave beat opening wave
  5, 10, 15 … rebuilds: fresh terrain + ten NEW walkers off the seeded stream,
  flags clear, `PLANET RESTORED` + a rising three-note rebirth — and in this
  port the fifth wave is also the Meteor Storm (#3453), so the planet is
  reborn AS the storm arrives (the Atari manual's own beat). Only a dead
  planet pays the restoration draws: living worlds never reach the branch, so
  every stream that kept its planet is untouched by construction.

  **Measured.** defendercheck **370/370** — 19 new §planet-destruction pins
  (blow-once on the extinction tick, void floor, open-space flight to the
  bound without death, waves 2–4 stay dead, wave-5 rebirth with ten natives
  standing on the new surface, living planet never "restored", byte-for-byte
  replay + seed honesty, tells by copy); the #9612 rand-budget pin evolved
  2 → 4 with the reason (the dead planet's restoration pair; the payment
  still draws zero). **All 66 mutants die** — six new anchors own the law
  (blow-never, blow-hum, void-floor-reachable, restore-early,
  floor-branch-lives, rebirth-unnamed), each red-proved. defenderplay
  **24/24** with the new live-board leg (probe.planetDead flips with overrun
  at 0 humans; the ground band's bright ink empties to the starfield,
  measured 4603 → 248; four field wipes ride the beats; wave 5 rebuilds with
  ten walkers, `PLANET RESTORED` + twelve storm rocks on the same beat; zero
  page errors) — new DEV-only `clearField()` beside #4305's `killHumans()`.
  eslint + the three scoped gates + build green. **Audit floors did NOT
  move**: no witness/holdout seed went extinct; 20/20 + 19/20 survival, banks
  and hauls stand at #9612's measurements. Visual: alive / dead (open space)
  / restored (wave 5 + storm) screenshots in the lane scratch. README honest
  gap #0 CLOSED with the measurement; engine note for the law.

## Next queued

- The remaining Defender gaps are unowned and ladder-legal for the next fire
  (mechanical ids from #9391): the second-wave roster (baiters, bombers, pods,
  swarmers — late waves never change shape) and staggered lander spawns (the
  pressure arrives as one wall). #9391 stays open as the scout round's record.
- #9596 (R-TYPE: the second road beyond the Wound) — a QA-filed whole-area
  stage; any lane may take it when the ladder is dry, but the scout rounds
  deferred it as too big to author faithfully inside one box.
- #9575 (lane c) is a half-built squad slice — do not touch. #9560 (mini/b)
  MERGED mid-session as `d9190c2` (GRIND CITY: the leases keep their own
  stations). Grind-city squad director: check
  `node scripts/director.mjs status --game grind-city` at the next fire.
- Lane c's parked report said d's fire = a GrindCity scout session —
  SUPERSEDED by this never-dry POLISH (#9626). Lane b's director pass
  (parked 11:02Z) folded at step 7: no open questions.

## Open questions

None filed this session — no `waiting-jon` issues from lane d (this section
only links them, #605).

This STATE.md is committed to main because a game merged this session (#9626
→ PR #9630) — step 7's allowance; the wrap lands via branch `state/d-wrap`.

DEPTH: lane=d work=#9626 peak=217010 compactions=1
