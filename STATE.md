# forge lane d — 2026-12-26 session (02:51Z start, 3h box; slot d / #11332 GRIND CITY terminal)

**Goal:** #11332 — GRIND CITY: the Terminal worth skating (Jon #7803 item 3):
clear the drop-in view, one big rideable thing in the first five seconds, a
line from the start, before/after pictures.

**Status at box end: SHIPPED.** PR #11344 merged as `d681371` on main
(`scripts/forge-merge.sh`, criticgate PASS store-backed, cleanup complete).
Issue #11332 closed by the PR.

## What shipped (two commits: `30090b6` art + `3dc67fe` pictures)

- **The fix (`src/games/GrindCity/art.js`, one material flag):** the city-
  silhouette horizon band is a cylinder at world origin r=250; the world grew
  east past it (the terminal seat stands at x 252, the band's wall cuts PARK6
  at x≈250). Drawn `DoubleSide` its NEAR arc stood between an east park's lens
  and its park — the slab that hid the terminal's first five seconds. Now
  `BackSide`: the near arc culls; **inside** the radius the draw is
  byte-identical (inner faces were back faces), **outside** the slab is gone
  and the far city reads. A backdrop ring is never a wall.
- **The line the view was hiding:** the terminal already owns the spine +
  rail line (#8820 hall; `TERMINAL_RAILS` mezz-rail → terminal-link collinear
  z −14, gate-line; the link's measured grind seat is #9052). The slice
  un-hid it: at seed 42 tick 240 the drop-in now shows the mezz rail, the hung
  departure board and the concourse across the frame.
- **Before/after pictures** in `docs/art/grind-city/`:
  `before-terminal-dropin-desktop.png` (slab washes the right third) vs
  `after-terminal-dropin-desktop.png` + `after-terminal-hall-desktop.png`
  (hall reads across the frame), seed 42 tick 240/210, 1280×720.

## Run re-cut + honest note (#8294)

Terminal baseline re-recorded at the head (`grindbaseline --runs terminal`,
seed 7, stage 12, stream v5). A/B flags vs main (`e203192`): **same-route**
on both cameras — art-only change, sim byte-identical; the re-cut's delta is
the view, not the physics. NOTE: the terminal's frozen run is v5's flat
cruise and never seeks a rail (0 grind ticks before AND after), so the
recording shows the park's look, not a grind. The line's grindability is the
park's measured #9052 seat; a bot-cut terminal grind stream is a FOLLOW-UP
slice if the director wants the run itself to show the latch.

## Verification (all green before merge)

- `npm run grindcheck` ALL GREEN (art-only; sim streams untouched).
- eslint clean on art.js; lint:mario/fps/ai exit 0 (pre-existing warnings
  only); `npm run build` ✓.
- `grindbaseline --flags e203192 3dc67fe`: same-route terminal-judge +
  terminal-game.
- Critic: `critic.mjs judge --run terminal --target park --pr 11344 --store
  grind-city` → **PASS, park BETTER**, store record
  `grind-city/verdicts/3dc67fe/…` (re-hashed by the gate).

## Facts for the next session (cheap to re-derive, verified here)

- The horizon band (`art.js` ~:2280, `HORIZON_R/HORIZON_H`) is BACKSIDE — a
  backdrop, not a wall. Do not flip it back to DoubleSide; that reintroduces
  the east-park slab.
- The issue's view is `?seed=42&stage=12` (stage = ladder CARD index, seats
  via the DEV `reset()`); the recorded terminal run is seed 7 stage 12.
- `window.__game.step(pad, n)` is the only exact way to hold a tick for a
  shot (free-run settle overshoots). Read `s.grinding/s.air/s.manual/s.lineN`
  (not `s.phase`) for grind/air counts.
- The stale-evidence check (#10515) compares the recording's head to the PR
  head: re-record the AFTER side after EVERY commit, before firing the
  critic. And the merge gate refuses a non-store-backed PASS — always pass
  `--store grind-city`.
- Naive pad schedules do NOT grind the terminal (probed six: all grind=0,
  lineN=0); the #9052 latch seat needs the exact mezzanine tip-pop pads.

## Open questions

None filed (no `waiting-jon` issues from this lane).

## Next queued work

Claim per the one ladder (`scripts/LANES.md:98`) — the picker decides, not
this file. Unheld `squad:grind-city` slices remain: #11330 (Commons) /
#11331; #11333 (viaduct) is lane b's critic-loop resume — do not touch.
#11334 (EXCITEBIKE attract wall crash) is unclaimed if grind-city is held.

## DEPTH

DEPTH: lane=d work=#11332 peak=215571 compactions=1