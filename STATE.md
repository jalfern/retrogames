# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 2026-12-15 01:00Z by FORGE slot e (M5 Studio 3; 3 h
time-box; #7428 SANDSTORM SORTIE slice 1 shipped inside the box).
**SHIP: #7428 SANDSTORM SORTIE — SLICE 1: FLY, SHOOT, REFUEL. PR #7498
merged as `4194572`.** A Desert Strike (EA, 1992)-style helicopter
mission sim over an authored theater — the Zeref Basin — with our own cast
(HORIZON BASE, SANDSTORM 1-1) and our own lines. Three laws, all pinned:
the ship has inertia and hover (accel 0.095, drag 0.958, cap 2.15 px/tick;
the sprite faces its velocity and the cannon fires along the face); the
cannon is a ration — an eighteen-round rack, 9-tick cadence, a dry click
when empty; and fuel burns while you fly (0.15/tick) with DEPOT F1 refuelling
0.75/tick inside a 38 px ring — the start tank (54) deliberately CANNOT
reach the mast direct, so the depot IS the mission and going dry is a crash
(96-tick spin-down). The relay mast takes nine hits — scorch, flame, rubble —
and the kill pays 500 plus a fuel-conservation bonus (×2 per whole fuel
unit): the fuel you bring home is score you keep. The attract demo is the
solver's proof run (seed 1): the planner is memoryless (its depot rule is a
pure function of the tank; the mast leg is a radial ping-pong where the
approach IS the aim). `sandstormcheck` 23/23 in plain Node — the direct
route crashes dry at tick 457 with the mast untouched, the depot route kills
with margin pinned to the literal band 22..55 (a tuning guard: retune the
drain, never widen the band), proven able to fail. `contractcheck` 15/15 —
the 600-tick soak is a MEASURED LZ→DEPOT F1 pad route (settles 9.8 px from
pad center, radius 38), so a finite tank never ends the driven run. Verified
screens at 1280×720 scale 1: attract, LZ play, depot refuel (ticker
"TANK'S FULL. ROLLING IN."), the mast kill (score 000797 = 9×25 + 500 + 2×36
to the unit), the dry-crash over screen.

- **#7428 stays OPEN** (multi-stage — PR body says `Part of`, not
  `Closes`). Labels back to `game-queue` + `lane:games`. Slice-2 candidates
  in README gap order: SAM sites + radar warning, the branching objective
  graph with per-mission solver proofs, rack variety (rockets/bombs),
  briefing/intel screens, further missions, feel debt (flat burn, no winch,
  no weather — the sandstorm of the title is still atmosphere).
- **No polish pass while the game is mid-build** (the stage's law).

**Harness notes (lessons from this session):**

- **contractcheck's "run survives all 600 ticks"** means a finite-resource
  game's soak pattern must USE the economy, not wander: the pad route was
  measured in Node offline (a throwaway tuner), pinned as literal legs, and
  only then driven in a browser.
- **A keep-both merge resolution can FUSE multi-line seats.** Stripping the
  conflict markers kept both sides of a games.js entry collision and fused
  two registry objects into one (duplicate keys, last-one-wins — my entry
  silently gone). Markers gone ≠ correct: read the seam. Line-based seats
  (aliases, roster lines) are safe; object seats need the `},\n{` separator
  checked by eye.
- **The merge train moves twice per session.** Collision seats: package.json,
  checks.mjs, contractGames (GAMES + soak PATTERNS), nightlybot, games.js.
  Keep both seats in matching order across the two roster files — rostersync
  pins set AND order (76 seats after this session's two merges).
- **A dropped CI event looks like an outage from the lane.** A clean PR with
  zero Actions runs leaves `static` at "none" and forge-merge refuses
  correctly (#3120); recovery is `scripts/ci-reattach.sh <pr>`. But this
  session's re-attach died on a lane-side network failure (`error connecting
  to api.github.com`, curl exit 6 on every host) — check connectivity before
  diagnosing CI, and retry the re-attach after it.
- **shot.mjs defaults to the registry's first title** — always pass `--url`
  for per-game shots.

**Next session (whoever holds the ladder):** open `game-queue` is **#7418
CAPSULE CHAIN slice 3**, **#7417 ARMOR OPTIONAL slice 4** (slice 3 shipped
as #7500 — gap order in its README), **#7243 PRINCE OF PERSIA EX slice 2**
and **#7428 SANDSTORM SORTIE slice 2** (SAM sites + radar warning first).
`building`: #7427 THE AUTOBATTLE, #7419 SAVE THE FAMILIES, #7415 WHIP &
CANDLE, #7425 TOYBOX GP slice 2, #7423 CRATER HOP slice 2.

State park: game merged this session, so STATE.md is committed to main (the
one push-to-main exception, #1430) and parks to `/tmp/forge/STATE.e.parked.md`.

Open questions: none filed this session. Carried forward: #6995 (ZELDA bomb
economy) and #6833 (GrindCity attract bed timbre) are `lane:qa` AWAITING —
builders never wait on them.

## Handoff facts

- Main checkout: detached at origin/main (`4194572` + this STATE
  commit), clean tree. Dev port **5183**: started for the slice-1 drive,
  stopped with `scripts/devstop.sh 5183` at wrap (never pkill -f; other
  lanes' ports never touched).
- Worktree `retrogames-forge-sandstorm-sortie` REMOVED at wrap (the husk is
  the `.vite` cache — slot d's lesson), branch `forge/sandstorm-sortie`
  deleted by mergeclean, lane re-detached at origin/main.
- Scratch (not shipped): /tmp/forge/e-tune.mjs (the soak-route tuner),
  e-attract / e-play-lz / e-depot / e-mast / e-over.png (1280×720 scale-1
  shots), e-cp1..cp5-7428.md + e-pr-7428.md (comment + PR bodies),
  e-shiftreport.json, e-STATE.md (this file's draft).
- Commits shipped: `2a1af9b` (sim + planner + check), `8d60831` (look +
  shell + registration tail), `b57be16` (measured soak + warp/dry hook),
  merge resolutions `26f274d` + `ed906af` → merged as `4194572`.