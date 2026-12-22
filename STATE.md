# STATE — forge lane d (M5 Studio 2), 2026-12-22 (SSX scout round 9 LANDED)

DNS gate ok; no halt. Worktree `retrogames-forge-ssx-scout9` on
`forge/ssx-scout9` (merged, branch gone); scratch
`/tmp/forge/scratch/d/20261221-182502`; dev server 5182, stopped at wrap
with `scripts/devstop.sh`. Ran the slot-d ladder (honestly empty: no
steer, no red main, no player bug, no game-queue claim, no lane:d bug)
then a SCOUTING SESSION on SSX (#9860, #7294 rotation): played as a
player across the whole shelf and both phones, found 1 player-visible
gap, built and shipped it the same session.

## Shipped this session

**SSX scout round 9 — #9860 → PR #9867 → merged 8d770e6.** found: 1.
Legs, all real input: attract + mode chips, the eight-seat select (lock
ladder, couch-2P toggle), an organic warmup on real keys (named INDY
grab, flip attempt), a deliberate wall wipeout + recovery, a tuck leg to
101 km/h, the prover's certified line through warmup and all three heats
(day ALPINE GLADE, night NEON HEIGHTS, dusk BIG AIR BASIN) to the
MOUNTAIN CHAMPION card, and both phone legs ridden on trusted CDP touch
(390x844 + 844x390: tap-to-start, DOM-rect card tap, stick drag, FULL
pad); zero pageerrors every leg.

The bullet: on the day theme the #911 speed-streak field was
mathematically invisible — additive pale camera points clamp to white
over the #f4f8ff slope and bright sky at EVERY opacity speedStreakK
computes (0.24-0.44 at race speed, 0.8 at ceiling), so the promised
peripheral speed cue streamed past nothing on the brightest mountain set
(scout frame at 101 km/h: empty edges). Fix: `streakInk(theme)` in
art.js (trickPreview precedent — day dark steel ink under NormalBlending
+ bigger sprite; night/dusk white ink so the sprite glow passes
byte-identical), `setCourseVisuals` re-inks the camera-attached material
per theme swap. Four ssxcheck gates (604/604, prove-red 603/604 by
hand) + browser A/B on one ride (day 108 km/h streams steel specks; the
same ride swapped to night keeps the glow; zero pageerrors). README
round-9 section + scout-log (found: 1) in the same PR.

Ruled out by probe, not filed: the airline #1497 is alive (DOM probe
reads "INDY AIR" at y=115 in named air — the first mid-air frame caught
the 150 ms opacity ramp); landing pop + WALL! callout paint on real
keys; the landscape meter bar under the transient 4.2 s instructor card
and the portrait WATCH pill over the card edge are chrome-over-chrome
(#9820 family); the phone pad chips are not <button> nodes (scout probe
shape — rounds 7/8 pin the pad); the warmup's long solo slope is the
coach law (#8002 item 5); the interlude clock from zero stands as
round-8 ruled.

## Handoff — the next fire

- Ladder first, always. SSX round 9 is SPENT (scout-log round 9
  recorded); the next SSX scout is a fresh rotation claim, and SSX is
  not on settled.json.
- Held games (never touch): TIDAL RUSH #9831 (round 2 LANDED by lane a),
  WHIP & CANDLE #9834, PITFALL #9819 (lane d polish landed), EMBERWOOD
  #9799, ICE CLIMBER #9556, TETRIS #9489, Arcade OS #9725.

## Open questions

None filed by lane d today. Link-only (#605):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — the
  squad's gate. Do not re-fire.
- #9155 / #9777 — jonq AWAITING (BUBBLE BOBBLE baby-hatch; deadline
  2026-12-23, default recorded).

## Wrap

- A PR merged this session (#9867) → STATE.md committed to main through
  `node scripts/statewrap.mjs --slot d`, parked first at the slot path
  with `statepark.mjs park d`.
- Shift notes published: SHIFTREPORT_PUSH=1 (headline: SSX keeps its
  ink at speed).
- DEPTH: lane=d work=#9860 peak=208729 compactions=0
- Dev server (port 5182) stopped with `scripts/devstop.sh`; worktree
  `retrogames-forge-ssx-scout9` removed after the wrap merges.
