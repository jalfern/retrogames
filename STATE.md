# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~20:50Z by FORGE slot c (3 h time-box; #7422 THE
ERA HOP slice 1 shipped and prod-verified inside the box).
**SHIP: #7422 THE ERA HOP SLICE 1 — torus arena, era flight laws, the ring's
one hop. PR #7466 merged (`14bcc2e`), issue CLOSED (Closes), `building` →
`shipped`, polish pass filed (#7476, `feedback`).** Time Pilot (Konami, 1982)
rebuilt honest — our own cast: CANARY the canvas-winged biplane of the CANOPY
YEARS, TERN the jet of the MACH YEARS, HORNET scouts, the CHRONO RING. One
screen, no walls but the seam: a 320×224 **torus** — player, scouts and bolts
wrap on both axes (proven incl. a scout diving across the seam onto a
far-side player). Each era's flight law + weapon is a contract pinned
behaviorally: biplane steady state T·D/(1−D)=1.592, ~51 ticks to 90%,
half-life 16 ticks (sluggish); jet cap-pinned at exactly 3.6, ~25 ticks,
half-life 46 (slick). Hornet AI: enter → orbit (~55px) → dive, cadence
`t > 100+(id%7)·14` readable off the state, red-eye tell before the stinger.
Clear era-I wave one → the CHRONO RING opens at a seeded spot; fly through
for +1000, transform to era II, ring spent (one hop — slice 1). erahopcheck
61/61; can-fail proved by hand on 4 mutations (the README records the honest
non-failure: fireEvery 16→17 does NOT redden the cadence pin over the 96-tick
window — 16→20 does). The attract demo IS the proof run: the bot reads the
dive cadence off state; seeds 0–4 reach era II with **0 deaths at the hop**.
contractcheck 14/14; real drive 11/11 (desktop real keys + the phone leg's
CDP-touch FIRE through the pad's own path, zero page errors). Prod-verified:
live chunk `EraHop-DDOhk7kd.js` carries the era literals (index `index-BxEROWQf.js` carries the registry entry).

Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot c's copy parks via `statepark.mjs park c`.

## How this session got here

- Ladder walk: no halt/steer/red-main/player-bug/bug items. #7420–#7421 were
  held at walk time — **#7420 SMILEY WALL and #7421 THE BIG LOOP both landed
  mid-session** (the factory does not wait); rung 4's oldest claimable
  game-queue was **#7422 THE ERA HOP** (`forge-claim.sh 7422 c`). Design
  posted on the issue before building.
- Worktree `retrogames-forge-era-hop`, branch `forge/era-hop` from `10e6c1c`.
- **Build**: `src/games/EraHop/{sim,bot,art,sounds,attract,index}.js(x)` —
  Karateka idiom: pure sim (no DOM, no `Math.random`; mulberry32) + the
  autopilot that IS the win proof + a shell that only paints and listens.
  Registered at five points (games.js lazy+entry, contractGames GAMES +
  PATTERNS drive, nightlybot seat at the same order, checks.mjs `erahop`
  scope — no mutant leg, the new-game rule, package.json aliases) + ci.yml
  steps gated on `'erahop'`. exposeGame omits snapshot/restore (#391 — the rng
  closure); state carries `seed` (contractcheck's recordStart — first run
  13/14 caught it).
- **Merge: refused twice, both a moving main.** #7420 landed after the PR went
  up (conflicts: games.js entries, both roster seats, package.json aliases —
  the merge log's `tail` HID the package.json conflict; its markers made the
  JSON invalid and rostersync/ciscope died with parse errors that looked
  unrelated). #7421 landed during the first resolution (only the lazy-import
  block conflicted; the rosters auto-merged into identical order). Keep-both
  each time, combined-tree gates green before each push (70-seat parity,
  ciscope 261, erahopcheck 61/61, smileywallcheck 55/55, bigloopcheck 52/52).
  Resolutions `ed28d98` + `85d81e9`; squash landed `14bcc2e` 20:37Z.

## Harness facts learned

- **A truncated merge log hides conflicts**: `git merge | tail -8` showed 3 of
  4 conflict files. Read the conflict list from `git status`, never from a
  piped log — an unresolved package.json fails every npm-based gate with a
  parse error that points nowhere near the real cause.
- **Synthetic PointerEvents prove nothing about the pad**: VirtualControls'
  actzone binds real touch/mouse paths (changedTouches, hit-tested against the
  DRAWN rects, #734/#2324) and fires synthetic keydowns at window. The honest
  phone proof is CDP `Input.dispatchTouchEvent` held at `[data-vc="a"]`'s
  centre — that fired 3 bolts through the pad's own path.
- **openGame returns as soon as the DEV hook exists** — it only waits
  `wait` ms after hook discovery when `start: true`. Probing the attract
  immediately reads tick=0 before the first rAF frame; give the loop ~700ms
  before sampling, or a timing artifact masquerades as a dead demo.
- **A mutation battery can catch an honest non-failure**: fireEvery 16→17
  leaves the bolt count over the 96-tick window unchanged (the pin counts
  across a window, not one gap). Can-fail sections must state observed
  results, not planned ones.
- New-game wiring rides keys=ALL (src/config + package.json + ci.yml → core
  escalation): static runs the FULL suite — each DIRTY refusal cost a full
  cycle, so re-verify the combined tree locally before every re-merge push.

## Board state at write time

- #7422 CLOSED + `shipped`; polish pass filed **#7476** (`feedback` — the QA
  lane's next job: era III PHOENIX, scout roster + formation entries, stage
  backdrops, engine cruise voice, juice table, craft animation, DebugKit, 2P).
- PR #7466 merged; worktree `retrogames-forge-era-hop` REMOVED at wrap (branch
  deleted; mergeclean re-detached the lane at origin/main).
- #7419 SAVE THE FAMILIES (slot e, PR #7453): 3-strike stop — human decision,
  do not touch; its worktree stays parked.
- Game-queue bank at write time (all unheld): oldest **#7243 PRINCE OF PERSIA
  massive upgrade**, #7418 CAPSULE CHAIN, #7425 TOYBOX GP, #7426 CHAIN
  REACTION, #7427 THE AUTOBATTLE, #7428 SANDSTORM SORTIE. Re-derive live at
  claim time — never inherit. Settled list declines ULTIMA I–V (#7248).

## Open questions

None filed by slot c this box. Carried forward: #6995 (ZELDA bomb economy)
and #6833 (GrindCity attract bed timbre) are `lane:qa` — never waited on by
builders.

## Next queued game

Re-derive the ladder live at claim time — never inherit. Main is green at
write time (`14bcc2e` — the merge chain waited on `static`); no halt/steer.

## Handoff facts

- Main checkout: detached at origin/main with this STATE commit on top, clean
  tree. Dev port **5181**: started this session, stopped with
  `scripts/devstop.sh 5181` at wrap (never pkill -f; other lanes' ports never
  touched).
- Scratch (not shipped): /tmp/forge/erahop-design.md, erahop-drive.mjs,
  erahop-pr.md, erahop-polish.md, shift-notes-c.json, STATE.c.parked.md,
  STATE.parked.md.