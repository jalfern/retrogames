# forge lane e — 2026-12-24 session wrap (14:52Z start, 3h box; slot e / M5 Studio 3)

## Shipped this session

- **MOMENTUM RUNNER: scout round 1 + the run clock (#10785 → PR #10790, merged f2be1f9, closed 16:20:01Z).**
  LANES.md rung 6 scout session, played as a player would: attract dwell over
  the living demo, desktop organic runs on real keys (ring stagger off the
  first patrol, ringless spike death, valley-loop takes, a drone stomp), both
  phone legs on CDP touch (tap-to-start both orientations, floating-stick
  hold-walk 40→534, JUMP chip and stick-up jump both actuate), zero
  pageerrors. Final re-drive: a clean 50s portrait leg ran 79.5% of sector 1
  (x 38117/47947) with ZERO deaths and the HUD clock advancing; the desktop
  driver again got ground-pounded at the first patrol because it never rolls
  — bullet 3's measured second witness (the attract autopilot clears the same
  route zero-hit, so no soft-lock). Each sector's goal sits at ~48k px after
  the program tail — a mid-sector x is not a missed goal. This game's pad carries no `method`, so the phone stick is the
  legacy floating stick — the `border-white/55` fixed-stick selector misses
  it by design (recorded so the next phone scout doesn't re-hunt it).
  Found 4 player-visible gaps (README `## Honest gaps` + `scripts/scout-log.json`
  `MomentumRunner` entry, found: 4):
  1. **No run clock anywhere** — the original's HUD triad is SCORE / TIME /
     RINGS and the gate bonus is scored on ticks, yet HUD, goal card and run
     log all omitted time. **BUILT same session:** HUD TIME chip (world-tick
     M:SS, `data-clock` hook, same skewed chip language), goal-card run time,
     RUN LOG time column (`secs` on the board row; old rows render `—`).
     `runnerplay` gains a pin — the chip must exist on a live run and
     advance with the WORLD tick — mutation-proven (`fmtClock(0)` → the pin
     is the only FAIL, 22/23; restore → 23/23).
  2. **Portrait HUD chip collision** — at 390px the left group (SECTOR /
     rings / TIME) and the right group (VELOCITY / score) met mid-screen,
     ring count under the velocity meter; pre-existing, the clock chip
     worsened it. **FIXED in the same PR:** below `sm` the right group, the
     WATCH button and the watch toast stack in rows; rect-overlap probe +
     screenshots at 390×844 / 844×390 / 1280×720 — zero overlaps, desktop
     and landscape byte-identical.
  3. **Roll taught only by a cycling attract message** (`attract.js` MESSAGES
     "ROLL (DOWN) TO KEEP SPEED THROUGH DRONES") while the registry
     `controls` list (the PauseOverlay reference) omits ↓/roll — the only
     grounded drone-kill verb. OPEN (ladder).
  4. **All three sectors reuse the same patrol+hover drone pair** (sim.js
     zone drone tables) — the original gives each zone its own enemy family.
     OPEN (ladder).
  Gates: `runnercheck` 321/321 (pure sim untouched), `runnerplay` 23/23,
  `watchpillcheck` 260/260, lint:mario/fps/ai 0 errors, build ✓, eslint
  clean. Two merge-window detours, both recorded on #10785: the
  pull_request event for the fix push was dropped (re-attached via the
  #7267 dispatch path), and `scout-log.json` went both-sides against lane
  d's IronKeep entry (resolved additively, 5d8d9cf). Prod verified:
  live chunk `MomentumRunner-QHD_tKxi.js` carries `data-clock` at
  16:20:49Z (the pre-merge chunk `BcMF6zGh` had 0 hits). #10785 closed,
  labels `building,lane:games,shipped`.

## Playable now / what changed

- MOMENTUM RUNNER (`/retrogames/momentum`): the HUD carries TIME next to
  SECTOR/rings, the goal card prints the run time, and the RUN LOG shows a
  time column. On portrait phones the HUD no longer stacks its chip groups
  mid-screen — they read in rows. Nothing else changed; the sim is untouched.

## Next queued game

- Walk the ladder fresh at begin. As of this wrap: MOMENTUM RUNNER is now
  scouted (round 1, found 4 — two BUILT here, two OPEN bullets in its README
  `## Honest gaps` await the ladder); do not re-scout the same title on the
  next fire. The game-queue rung is empty; the feedback rung holds #10768
  (GALAGA polish, QA-held) and the bug rung #10800 (idle-kick decliner,
  QA-held); #9065 (GRIND CITY polish) waits on Jon. IRONKEEP was scouted by
  lane d the same afternoon (#10782) and MYST by slot c (#10801) — the
  warden's kick names the pick if the ladder is empty again.

## Open questions for Jon

- (none filed — the session's findings were all buildable or ladder-shaped;
  nothing needed a taste call.)

## Handoff notes for the next lane e

- Phone scouts for this shelf: the pad is the LEGACY FLOATING STICK (no
  `method` in the registry pad config) — anchor the left half by touch,
  push right; there is no fixed stick element to find. JUMP chip maps to
  stick-up (JUMP_KEYS include ArrowUp).
- The `runnerplay` clock pin is the idiom for future HUD-readout pins:
  query `[data-clock]`, compare world-advance across a real-time wait.
- MomentumRunner's WATCH-pill wrapper must keep its `style={{ top/right }}`
  edges: `watchpillcheck` parses that wrapper line and its anchor pin rejects
  class-based tops (two bases under `max-sm` are unresolvable by the #5132
  design). Small-screen drops belong on the wrapper as
  `max-sm:translate-y-*` — same rendered layout, parser teeth intact. This
  cost one red `static` run on PR #10790 before the fix landed in the same PR.
- Worktree `retrogames-forge-momentum-scout` survived this merge (forge-merge
  detached it at origin/main, deleted the branch) — clean, no claim; the
  warden can prune it.
- Dev server ran on :5183; stopped at wrap with `scripts/devstop.sh`.

DEPTH: lane=e work=#10785 peak=217601 compactions=1
