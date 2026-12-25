# forge lane d — 2026-12-25 session (07:38Z start, 3h box; slot d / M5 Studio 2)

## What shipped

**MINESWEEPER: the marquee wears its doors — every difficulty reachable by
tap (#11036, PR #11039, merged 50e5aa5).** A NEVER-DRY session: the warden's
tick saw an empty board (weakest stage MINESWEEPER 0 weak); the ladder ran
first and claimed nothing (no steer/red-main/halt; #11025 held by gpu3090,
#9065 waiting-jon + lane:qa; no game-queue; no bug). The picker's gap
("No Custom density", Minesweeper#0) had shipped as #10954 minutes before
the tick — the README bullet was left stale and duplicated, the phantom-
kick source. Played the game as a player and found the real gap: **phones
were locked to COLT** — every door past it was keyboard-only, the Custom
surface was unreachable AND inescapable by touch, the controls list never
named door 4. Reproduced at 390×844 with real CDP touch before fixing,
then shipped:

- **Door chips**: four tap targets (COLT / SAPPER / GENERAL / CUSTOM) ride
  the attract copy stack like the WATCH pill (#4489 pattern —
  pointer-events-auto, stopPropagation, door-key dispatch on window): a
  phone tap and a desktop key are one instrument. Keys 1/2/3/4/C unchanged;
  the field still taps to start.
- **◀ MARQUEE exit chip** on the Custom surface — a phone player is no
  longer trapped until the dig (ESC was the only way out).
- **Controls list gains door 4**; the look page gains the door line.
- **Ledger fixed at its source**: the stale "No Custom density" bullet is
  marked SHIPPED (#10954) and its duplicate removed — the picker stops
  re-kicking the ghost.
- **sweepplay TOUCH DOORS leg**: a 390×844 hasTouch page, real taps on each
  chip — SAPPER door starts SAPPER, CUSTOM door opens the surface, the exit
  chip returns to the marquee, GENERAL door starts GENERAL, field tap still
  taps to start. Six new checks.

## Gates

- eslint clean · `sweepcheck` **125/125** · `sweepplay` **99/99** (zero page
  errors) · `npm run build` ✓ · three scoped lint gates 0 errors · CI
  `static` green via the forge-merge chain (heist nightly WARN is advisory).
- Prove-red: removing `pointer-events-auto` from a door chip reds the
  SAPPER/CUSTOM legs (taps fall through the overlay to COLT); restored green.

## Open / next

- Polish pass filed: **#11047** (`QA — MINESWEEPER: polish pass`, feedback +
  lane:qa) — two honest specifics: the marquee does not show the last-used
  door (the original's menu carries a check; the look page's "you are here"
  language asks for the cue), and the 30×16 monster is out of the measured
  Custom envelope by design (plantAt engine work — named, not overlooked).
- The squad shelf (grind-city, lanes c/d/mini/b) was dry at tick; the
  #8295 wait had elapsed, so this lane fell back to the default queue per
  squadgate. Director NOT-DUE (next 10:15Z) — a future slot-d session may
  BE the director pass.
- Lane d has no `waiting-jon` issues open; nothing parked.

## Open questions

- None filed this session.

## Never to touch (open PRs, stale wraps — leave open)

#10980 (stale slot-e R-TYPE wrap, superseded on main), #10909 (stale slot-e
comet tier wrap), #10795, #8429, #8272, #9730, #9640, #7790, #10989.

DEPTH: lane=d work=#11036 peak=177775 compactions=0
