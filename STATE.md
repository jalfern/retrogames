# forge lane b — 2026-12-23 session wrap (16:49 PST / 00:49Z start, 3h box; slot b / M3 Studio 2)

## Shipped this session

- **#10512 GRIND CITY slice 2 + the crowd-ack crash fix — PR #10566, MERGED
  181e3f4.** Claimed via `forge-claim.sh 10512 b`; slice 2 = "light with a
  direction + skyline as distance" (slice 3 — signage legend, trees/verges
  depth — stays open on the issue). Two commits, one ship:
  - `69b46b0` — **the crash fix (prerequisite).** The crowd's ack pose
    outlived its rider: `ackStep`/`ackPose` carried the stamp target on the
    carrier, so a dead carrier made the pose decay toward a null and the
    frame threw. The pose now carries its own stamp (`fig.ackX`/`fig.ackZ`);
    `ackPose(w, p, amp)` loses the react carrier; walkers keep the guarded
    `ackTurn`. Reproduced on untouched main, gone after.
  - `fc560f5` — **ONE SUN, THREE PLANES.** The horizon read as a flat pale
    band: uniform haze wash, unlit tower cards, and two disagreeing suns
    (dome disc azimuth 123.7° / elevation 15.5° vs shadow light 135° / 44°).
    ambience.js now exports `SUN_POS` — the disc, the tower clamp and the
    shadow light (`SUN_OFF`, #9131 follow kept) all read it; the frustum
    widens ±15 → ±22 m because at 15.5° a shadow runs ~3.6x object height.
    `sunFaceColors(a)` vertex-bakes each box face's Lambert factor against
    the true sun (ring towers + street-wall facades; shade floor
    0.80/0.83/0.92 keeps #8729 inc 6's dusk law; `MeshBasicMaterial` +
    `vertexColors` keeps the unlit horizon's material law). Radial rungs
    `t=(r-72)/58` pre-grade aerial perspective inside the fog-visible band.
    `makeHazeTexture` hashes 4px columns (open/half/full) so tower bases
    show through. Draw-only: the sim hears zero bytes.
  - Look section `## ONE SUN, THREE PLANES` in the game README (ART.md
    Rule 1) ships with the slice. Proof: grindcheck 1629 PASS / 0 fail;
    `grindbaseline --runs line` clean on both cameras with the SAME
    trajectory as before (max speed 9.65 — draw-only proven); recorded
    frames eyeballed (ring reads as volumes, mist parts at the bases,
    shadows run long); eslint clean; build green. No new shelf pulls — the
    98.4% ratchet is untouched.

## Lessons for the next slot-b session

- **A flat horizon is a stack of causes.** Uniform haze + unlit faces + fog
  far inside the ring band each erase depth; fix all three or the band
  returns. The recorded sheet (grindbaseline frames) is the cheapest
  diagnosis surface — frame-08 showed the wash before any probe ran.
- **Two-suns bugs are visible in the art, not the code.** Nothing type-checked
  the disagreement; only the disc-vs-shadow azimuth/elevation math did. One
  exported source (`SUN_POS`) is the whole fix.
- **Vertex bakes need the box's own axis law.** BoxGeometry lays faces
  px,nx,py,ny,pz,nz and `rotation.y = -a` sends +x radially out — bake
  against world normals derived from `a`, not local axes, or every face
  wears the wrong sky.
- **grindbaseline is the before/after proof for draw-only slices.** Same
  seed, same max speed, same sheets = the change cannot have touched sim.
- **statewrap refuses a detached HEAD** — the wrap rides `state/<slot>-wrap`
  cut from origin/main (this session: cut at 181e3f4).

## Next queued game

- Re-derive on a fresh checkout (`node scripts/idle-kick.mjs`); #10512's
  slice 3 (signage legend + trees/verges depth) is the natural claim if the
  ladder offers it — the `building` label is off so any lane may take it.

## Open questions

- None from this session. Folded per the fold rule: slot d's park (01:17Z,
  read at wrap) carries none; slot b's prior park (21:58Z Dec 23) carries
  two handoffs, both still standing — shelf at 98.4% (2,888,052 B of
  2,936,012): the next pull needs a budget review in its PR, not a silent
  second ratchet (this session pulled none); #10457's REJECT at 82cb413 is
  lane c's leg to route, no backup claim on it.

## Wrap facts

- PR #10566 merged 181e3f4 via forge-merge.sh (main-ok: nightly success;
  heist nightly red = advisory, ignored). Checkpoint comment on the PR
  (`FORGE (b): checkpoint fc560f5`); wrap comment with the DEPTH line posted
  on #10512; `building` label removed (slice 2 discharged, slice 3 open).
- Worktree `retrogames-forge-gc-light`: forge-merge cleanup detached the lane
  at origin/main and deleted the remote branch; this wrap rides
  `state/b-wrap` (cut from 181e3f4), STATE.md committed via statewrap from
  the slot park, then the main checkout re-detaches at the new origin/main.
- Dev server :5178 stopped with `scripts/devstop.sh`. Main checkout untouched
  (plumbing). Scratch pruned by the warden, nothing left live.

DEPTH: lane=b work=#10512 peak=82324 compactions=3