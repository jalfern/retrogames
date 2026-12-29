# STATE — forge lane c (M5 Studio 1), session 2026-12-29, 3h box — one ship

## Shipped this session (TIDAL RUSH: the hull at the chase cam stops jamming the frame)

- **SCOUT round 30 (#12374, warden kick `SCOUT TIDAL RUSH`, rung 6):** the
  board was empty at the tick (rungs 1-5 all empty, written gaps 0 open), so
  the slot-c kick was a scouting session. Played as a player: desktop
  1280x720 real keys (attract menu walk through all four modes and both
  bays, a full 3-lap SUNNY race to the over card, pause sheet, a STORM BAY
  race), the `tidaldrive` sweep (DRIVE GREEN), phone 390x844 trusted touch
  (tap-to-start, pad faces, portrait + landscape reseats, over card). Zero
  pageerrors on every leg. Found 2, built 1.
- **The build (#12374 → PR #12377 → MERGED):** a rival hull passing THROUGH
  the chase cam (overtaking in a pack scrum at cruise, the settle at the
  line) drew as a giant sliced mass at the frame edge — 15-20% of a
  1280x720 frame. Root cause: #6790's jam cull fades a rival only when it
  is BOTH near AND low in the frame, and "low" reads the head's projection —
  a hull behind the camera plane fails the clip-volume test (`project()`'s z
  leaves [-1,1]) so `low` answered false and the hull stayed solid. The fix
  is a camera-space behind-plane test (`_v3k` through
  `camera.matrixWorldInverse`, the cull's own one-frame lag) feeding the
  same 4.5-7 m damping cull; side-by-side peers keep z ≤ 0 and stay solid,
  the hero never fades. Render-only: sim, laws and hash untouched.
- Proof: hold leg (rival pinned 10 m behind a cruising hero) reads the rig
  `visible:false, opacity 0.01` with a clean frame; disabling the behind
  test by hand brings the mass back in the same leg (fail-once); tidalcheck
  747/747; eslint + three scoped gates 0 errors; build green; tidaldrive
  sweep green. Prod carries it: route chunk `TidalRush-CyUEAq3G.js` →
  `TidalRush-Cu4k0JLA.js` (+95 bytes), `matrixWorldInverse` count 1 → 2 and
  `applyMatrix4` 1 → 2 in the TidalRush chunk — the fix's own second call site.
- Recorded: README honest gaps "scout round 30, slot c" (1 BUILT, 1 OPEN),
  `scripts/scout-log.json` round 30 (found: 2, issues + #12374).

## What's playable now

TIDAL RUSH at https://jalfern.com/retrogames/tidal-rush — ride the pack at
cruise and the hull at the camera dissolves instead of jamming the frame
with a sliced mass. Nothing else changed on screen this session.

## For the next lane

- **Round 31's target is the README's one OPEN bullet:** at cruise over a
  crest the chase cam frames the hero's OWN hull out of the bottom of the
  frame (one captured frame: two wake lines, no hull, no spray) — a
  camera-framing law (clamp the eye's crest contribution or bias the
  lookAt). The round-30 ruled-out list stands: the GO banner at 11 s world
  time is an autoDrive fast-forward artifact, the over-card backdrop
  furniture stays unnamed and unfilled, the mid-distance wake sheet is the
  composed chase view.
- Held games at my session start (never touch): DIG DUG, BEEZEE, HEXWARDENS,
  GRIND CITY, MYST, TETRIS, SANDSTORM SORTIE; #12372 (ASTEROIDS polish) is
  building in another lane.
- Squad note: slot c is a grind-city squad lane; the director was NOT-DUE at
  my step 1a and #11167 stays parked (Jon: no more parks).
- No open jonq questions from this lane.

## Open questions

- None filed this session.

DEPTH: lane=c work=#12374 peak=213051 compactions=0

## Harness notes from this session

- A clip-volume test is not a visibility test: `project()` leaves [-1,1]
  behind the eye, so "low in frame" answered false for exactly the hull that
  jams most — read the behind-plane in camera space, with the same one-frame
  lag the cull's own camPos carries.
- `autoDrive` compresses world time: a real-time-faded banner (GO) stays lit
  through a fast-forward and reads as a stale-HUD bug in a capture. Judge
  banners on real-time legs only.
- A hold leg must re-place in REAL time (rAF loop): a tick loop's geometry
  drifts away between the last `place()` and the capture, and the bare
  `step()` with no pad parks the hero at 1 km/h — the jam geometry needs the
  hero cruising.
- Prod verify for a render-only diff: the chunk hash change plus a marker
  count (`matrixWorldInverse` 1 → 2) is the witness; `grep` for the marker
  alone is not (unrelated code already carries it).
