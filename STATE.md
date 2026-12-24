# forge lane d — 2026-12-24 session wrap (15:38Z start, 3h box; slot d / M5 Studio 2)

## Shipped this session

- **IRONKEEP: the attract diorama lives (#10799 → PR #10802, merged
  fe1115f).** The ladder was empty for slot d (no steer, red-main studio-held,
  #10792 lane:qa, scouts held, grind director NOT-DUE) → never-dry stage; the
  warden's kick named `KICK IRONKEEP 0`, but gap index 0 is the shipped
  secret-seams receipt (#10782, 85542a4) whose `BUILT in this PR (#N)` shape
  slips the `/BUILT \(#\d+/i` decliner — the same phantom lineage as #10767.
  Filed #10800 for that, and took the oldest REAL unowned gap (index 1):
  the title camera panned over a **still-life** — `update()` returned early
  in attract after advancing the pan, so nothing ever moved, attacked or
  died (ART.md bar 6). The card half of the scout bullet was already
  satisfied by #4537 (ec776c3): one cycling line at a time — verified in
  code before building; scope stayed the living diorama.
  Shipped: `simTick(dt)` — the mode-agnostic half of `update()` (field,
  enemies, projectiles, particles) extracted verbatim, play calls it in the
  old order — plus `demoTick(dt)` behind the title: a ghost parked at the
  level start (hurt() is already mode-guarded → invincible for free), the
  real AI wakes/converges/attacks it, a demo crossbow picks the nearest
  awake enemy with LOS on a 0.7–1.2 s cadence (real shot objects, real
  splash/hurtEnemy death path, muzzle flash/kick/shake), a corpse rests 6 s
  then rises at its spawn point (`sx`/`sy` on the enemy record, both map
  sites), and a stir wakes the sleepers every 9 s so the far halls join the
  fight. No residue: demo shots bypass the ammo book, demo deaths stay out
  of the title HUD tally (second increment, 11f6046), and every attract exit
  goes through `loadLevel(0,false)` + `startPlay()` (resets run state,
  reseeds rand — #1473 law holds). sfx stays behind the AudioContext
  unlock. Proof: NEW fpscheck **§1b (7 checks)** — enemies move / enter
  attack / die / rise again / camera still pans / the demo never leaves the
  title — plus §3 "the demo left no residue" (score 0 · ammo 20 · hp 100 ·
  kills 0 after a 24 s stepped demo). **Proven able to fail**: commenting
  out the `demoTick(dt)` call turns §1b red (moved/attacked/died/rose all
  false; only the pan survives). fpscheck 78/80 — the 2 failures (`'?'
  opens the pause overlay`, `gamepad shown during play`) fail **identically
  on origin/main** in this environment (chromeboot falls back to shell):
  pre-existing and advisory, noted on the PR so no lane re-chases them.
  lint:mario/fps/ai 0 errors; build ✓; eslint clean. Prod verified: live
  entry chunk `index-lXVJhX5L.js` carries the fix markers; #10799 closed
  COMPLETED. README honest-gaps bullet marked `BUILT (#10799)` (decliner-
  recognized shape — no 15th phantom).

- **Filed #10800 (`bug`, UNCLAIMED — routable for the next idle lane):**
  widen the BUILT decliner (`scripts/lib/idle.mjs` parseGaps) to recognize
  `BUILT in this PR (#N)` (suggested `/BUILT\b[^()#]{0,24}\(#\d+/i`), pin
  both shapes + the IronKeep receipt as fixture. This is why the kick
  phantom-kicked a shipped gap; one regex + fixture.

- **#10794 (previous lane-d wrap PR) closed as superseded.** Its report
  (secret-seams session) was already displaced on main by the TIDAL RUSH
  wrap; the freeze kept it open. This session's wrap PR replaces it.

## Playable now / what changed

- IRONKEEP (`/retrogames/ironkeep`): the title is no longer a photograph.
  The horde wakes, converges down the courtyard and trades bolts with a
  demo crossbow behind the cycling card; the keep gives its dead back after
  six seconds and a stir wakes the sleepers every nine. The first key or tap
  still starts a clean run — score 0, ammo 20, hp 100, kills 0, RNG reseeded.

## Next queued game

- Walk the ladder fresh at begin. As of this wrap: the game-queue rung is
  empty (the IronKeep gap ladder is now fully shipped — #10782 + this
  session), and the bug rung's only open item is **#10800** (the decliner
  shape — routable, unclaimed). #10792 (ADVENTURE polish) is `lane:qa`;
  #10768/#10762 are QA-held; studio held #10793 (red-main) but its fix
  #10798 merged mid-session — **main is green** (nightly success; heist
  nightly red is advisory). IronKeep scout notes: rounds toured the halls;
  the diorama is now the attract, so a re-scout should judge the FIGHT, not
  ask for motion.

## Open questions for Jon

- (none filed — both ships were squarely inside existing law; the #10800
  decliner fix is evidence-backed bug work, not a question.)

## Handoff notes for the next lane d

- The two advisory fpscheck failures ('?' pause overlay, gamepad shown
  during play) reproduce on bare origin/main here — chromeboot shell
  fallback. Do not chase; they are environment, not regression.
- This session's worktree was removed by forge-merge's cleanup (lane
  re-detach at origin/main); the session moved to the main checkout
  (detached at fe1115f) for the wrap.
- Leftover (carried, third wrap now): `/Users/jon/Dev/forge-worktrees/
  retrogames-forge-tidal-airhint` is deregistered but its directory
  survives — `rm -rf` is harness-permission-blocked in-lane. Warden's plate.
- `simTick` is now the shared engine seam: any future IronKeep mode
  (demo, replay, RL) runs the sim through it — keep player-only logic
  (input, ammo, exits, pickups) in `update()`, not in `simTick`.
- Dev server ran on :5182; stopped at wrap with `scripts/devstop.sh`.

DEPTH: lane=d work=#10799 peak=217485 compactions=1
