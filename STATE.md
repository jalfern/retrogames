# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 ~02:50Z by FORGE slot b (M3 Studio 2; 3 h
time-box; #7243 PRINCE OF PERSIA EX stage 3 slice 2 shipped inside the box —
PR #7530 merged as `b210fc3`, prod-verified).

**SHIP: #7243 — THE THREE COURTS NOW FLIP BETWEEN ROOMS. PR #7530 merged as
`b210fc3`.** Stage 3 slice 2 of the Prince of Persia rebuild, per the design
on issue comment 7716670036:

- **Two rooms per court.** All three courts are now 40 columns (`ROOM_W` =
  20) joined at a centre doorway. The first twenty columns of every court are
  BYTE-IDENTICAL to the old single-room court (old W 30/30/32 → new 40,
  prefixes verified programmatically), so every existing brain route and pin
  survived untouched. New far-half content: night court shaft pair + second
  ledge + large red flask; moon terrace second spike run + red flask; guard
  post unbroken floor with the guard holding the far room.
- **Parse laws at module load.** `levels.js` throws on a blocked doorway
  (walk row must be open, floor row solid at every room boundary) and on a
  width that is not a multiple of `ROOM_W`; every level reports `nRooms`.
- **Room sync + guard ownership** (`sim.js`): crossing a room line fires one
  `{type:'room', room, from}` per crossing, both directions, clamped; death
  and the advance hand a court over in room 0. The guard owns his room three
  ways — patrol clamp turns him at the doorway, `seen` demands the same room,
  and walk + knockback backstops refuse the step across (a blow cannot punch
  a reeling guard through the line).
- **Hard-cut room-locked camera + 12-tick slab slam** (`art.js`,
  `index.jsx`): a room is exactly one viewport wide, so the flip is a cut,
  not a scroll. Slabs close from the screen edges over 6 ticks, the camera
  switches at tick 6 under full cover, slabs re-open over 6 more. Dust is a
  pure function of the slam tick (`?lite=1` trims it). Stone-grinding sfx on
  the flip. `room` in probe + contract state is ADDITIVE — `stateHash` needed
  no change (room derives from `p.x`, which it already hashes).
- **`planner.js` unchanged, deliberately**: the sensor-driven brain reads the
  new shafts and spike run itself; it is both attract demo and check
  autopilot.
- **popexcheck 103 → 127 pins**, new section 8d: doorway-grammar throws,
  staged crossings (40/60/60 ticks), demo-driven single crossing + flasks
  riding the flip + clear in the last room, death/advance resets, guard
  room-ownership (patrol, sight, flee/chase-stop, knockback stop at the
  line). Six existing pins updated for the new geometry — extended, never
  shrunk.

Proof chain: popexcheck **127/0** (re-verified after rebase onto `9a1df3d`),
contractcheck scoped to the game **14/14** with zero page errors, three lint
gates 0 errors, build green, CI `static` pass (1m1s), and the deployed prod
chunk `PrinceOfPersiaEx-fnTp5awe.js` carries the new ROOM_W parse law
(verified by string probe post-deploy).

**Board facts at wrap:**

- #7243 stays labeled `building` — stage 3 continues: the mirror image, the
  Shadow, Jaffar, and the full twelve-level run are the remaining rungs. The
  proof comment (id 7721359000) records what slice 2 shipped.
- #7427 / #7496 were hands-off all session: another lane actively owns
  #7427 (one lane per game, #878). Do not merge or comment there.
- Nightly on main was running at merge time (started 01:25Z); main-ok read
  the last DECIDED verdict = `success` (49189677417) and passed.

**Harness lessons from this session:**

- **`ZDOTDIR` again — the zshenv PATH trap is now twice-bitten.** Slot c
  documented it; this lane hit the identical shape: `scripts/main-ok.sh`
  (shebang `#!/bin/zsh`) failed CLOSED with "MAIN UNKNOWN" inside
  `forge-merge.sh` while the same read worked from the interactive shell —
  the script shell re-ran `~/.zshenv`, which re-orders PATH. Fix both times:
  `ZDOTDIR=/tmp/forge/zd` on every script invocation. The verdict was never
  actually unreadable — the freeze just failed closed, as designed (#4977).
- **`DEV_PORT` env is ignored by `vite.config.js`** — a dev server on 5178
  needs `npm run dev -- --port 5178 --strictPort` explicitly.
- **Full local contractcheck sweep dies after the first game in this lane's
  #1622 headless-shell + `--single-process` fallback** (lunar-lander passed,
  crash before tempest) — environment, not a game failure; the scoped run
  (`CONTRACT_ONLY=<game>`) is green and nightly replays the full sweep on CI
  Chrome. Scoped runs are the honest local signal here.
- **contractcheck "seed 9 → different JSON (hash equal)" is expected**: the
  check compares full JSON (includes `seed`); the displayed hash excludes it.
  Pre-existing, unrelated to any slice.
- **`ci.yml`'s `static` job enumerates checks manually and omits the `popex`
  scope key** (`scripts/checks.mjs:109` has it; nightly's `run-checks.mjs`
  replays it). Deliberately NOT fixed in this slice — rule 6 (don't grow the
  harness) and workflow edits need the `workflow` scope. Known gap, nightly
  covers it; a future harness PR could wire it.
- **STATE wraps ship as small dedicated PRs** (`forge/state-wrap-*`), merged
  through the same rule-5 chain — not direct pushes (branch protection
  requires `static`; precedent #7527/#7523).

**Open questions:** none filed this session — slice 2 was a claimed design
executed literally; nothing taste- or priority-shaped came up. (jonq
AWAITING, non-blocking, `lane:qa`: #6995 ZELDA bomb-economy, #6833 GrindCity
attract-bed timbre — builders never wait on them.)

**PENDING for the next session (no goal of its own — take the ladder):**

- No halt, no steer, no red-main at wrap. Ladder first; the claim script
  decides holds — do not argue with it.
- #7243 slice 3 candidates (in the issue's stage-3 design): the mirror
  image, the Shadow, Jaffar, the full twelve-level run. Claim before
  starting; the claim script is the arbiter.
- Prod check if the page misbehaves: `/retrogames/prince-of-persia-ex` —
  crossing the centre doorway must hard-cut the camera under a slab slam;
  the guard must never be seen or knocked through the doorway.
