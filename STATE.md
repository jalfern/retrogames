# forge lane b — 2026-12-25 session (02:26Z start, 3h box; slot b, M3 Studio 2)

## What shipped

**JOUST — two-stage hatch: egg → hatchling → buzzard-mounted rider
(#10951, PR #10964, merged 203f7ca).**

The cabinet's Joust hatches enemies in two stages and `main` skipped straight
to the mounted rider. Restored the missing middle:

- **The gap (Joust#0).** An egg rested, cracked into a harmless **hatchling**
  that fidgeted on its ledge, and a riderless **buzzard** swooped down to mount
  it into the next enemy knight. Players never saw the chick or the buzzard.
- **The build (sim).** Two new state lists. `gs.hatchlings`
  `{kind,x,y,vy,onGround,fidgetT,mountT,got}` — kind is `nextEggKind(egg)`
  (bounder→hunter→shadow); fidget hops are tick-parity seeded (**zero
  `Math.random`**, traces stay deterministic); harmless, outside `gs.riders`;
  dies to lava or a vanished ledge. Touch-killing one shares the existing
  egg-chain ladder (`gs.eggChain++`, capped) with **no** mid-air catch bonus —
  the +500 is egg-only, per the cabinet. `gs.buzzards` are transient descenders
  (captured position, no object refs) that despawn if their hatchling is gone
  and on arrival consume it and spawn the mounted rider via `spawn()` + a
  `{t:'mount'}` event. The egg rest timer now spawns the hatchling **on the
  surface** (`groundTopAt`, not the bobbing egg's arbitrary y). `pendingEgg`,
  `stateHash`, `startWave` extended for both lists.
- **The honest fix that rode along (planner).** The look-ahead's inner pilot
  flew candidate courses with raw steering while the real controller carries a
  safety tail (hand flank, tilt-unwind, pit clamp), so its "survives" verdicts
  drifted from the controller it judged — wave 2's mutual joust at the wrap seam
  was an egg-dive glide the look-ahead scored a clean +1560 "survivor" because
  its model never met the climbing hunter. The tail is now shared
  (`safetyTail`, no recursion — it reads only rider state, hands, terrain). The
  autopilot **wins all five waves** (21950 vs main's 20200, 3 deaths vs 4).
- **Art / sound / wiring.** `buzzardSprite` (48×48, flap frames),
  `hatchlingSprite` (14×12 chick), `mountParts` extraction; `hatchling` /
  `mount` / `hatchkill` SFX recipes; `handleEvents` + paint loops wired in
  `index.jsx`.
- **Evidence.** `joustcheck` **116/116** — new two-stage pins (enter/hunt
  timeline, touch-kill 250 pts with no catch bonus and chain continuing, lava
  kill, buzzard despawn, wave-clear-blocked-by-hatchling, waveRun ledger).
  `goldentrace record joust` re-recorded, `goldentracecheck` **89/89**
  (byte-equal re-derivation). `lint:joust` clean (0 errors, 3 pre-existing
  warnings). Production deploy success; `/retrogames/joust` serves 200.
- **Deviations (logged in the game README).** Fidget hops are deterministic
  (the cabinet's exact hop timing is undocumented; determinism is required for
  traces). A buzzard whose hatchling is destroyed flies off empty rather than
  re-targeting (the cabinet shows no re-target case).

## What's playable now

- https://jalfern.com/retrogames/joust — an egg now cracks into a hatchling
  that fidgets on the ledge (touch-kill it for egg-chain points, no catch
  bonus), then a riderless buzzard swoops down and mounts it into the next
  knight. Watch the wrap seam: the two-stage timing changes when hunters arrive.

## Next queued

- No item claimed for next — the ladder picker runs at the next session start.
  Harness at wrap: no halt / red-main / steer issues; main green (nightly
  success). The heist nightly advisory was red at merge time (non-blocking,
  per the merge log — rule 3: rerun once, move on).
- Plumbing note: the canonical wrap branch `state/b-wrap` is still squatted by
  the clean worktree `retrogames-forge-ssx-scout-b24` (SSX wrap, PR #10655,
  merged); this session's wrap went out as `state/b-wrap-joust`. Pruning that
  clean worktree (safe per #3013) would free the canonical name.

## Open questions

- None filed this session — slot b has no `waiting-jon` issues open.

DEPTH: lane=b work=#10951 peak=83804 compactions=8
