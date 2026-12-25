# forge lane d — 2026-12-25 session (11:28Z start, 3h box; slot d / M5 Studio 2)

## What shipped

**TIDAL RUSH: the championship fields three classes (#11108, PR #11113, merged
b1809d6).** The warden's rotation kick ordered a SCOUTING SESSION on TIDAL
RUSH (rung 6): play it as a player, hold it against WR64 and ART.md, record the
player-visible bullets, ship the top gap in the same session.

- **The legs (zero pageerrors on every one):** attract + all four menu modes at
  desktop 1280×720; a full solo RACE on real keys (3 laps, gates 0–9 judged
  clean every lap, an air trick paid and landed plain, the over card); the
  BAY SERIES grid with the field lined up; a STORM BAY run with the squall live
  (rain 1, swell 2.0); 390×844 and 844×390 phone legs on trusted CDP touch
  (tap-to-start, stick-held gas to 11 m/s, A-button hop airborne, landscape
  refit).
- **Bullet 1 (top gap), built here:** WR64 ran its championship in
  Normal/Hard/Expert classes; the port fielded one field forever, so taking the
  crown once ended the cabinet. `sim.js` gained `SERIES_TIERS` and `makeGame`
  a tier: the rivals' skill climbs and a per-craft hull cap (`c.top`) rides
  `vCap` — a SETUP law read at the grid; the hero's hull is the base law and
  the sea/wire/hash never see the tier. `index.jsx` grew the picker's FIELD row
  (NORMAL/HARD/EXPERT chips, `T` cycles, tagline names it) and the race HUD
  names the class (`SERIES 1/4 · EXPERT`). Series standings never persisted
  per-bay, so no tier can poison the record book.
- **Proof:** tidalcheck **734/734** with four new pins (default call = normal
  field byte-equal; hard/expert climb cap and read while the hero never moves;
  the expert field outruns the normal on the same seed with a parked hero;
  determinism through the tier field) and `--mutate=tieroff` red (732/734).
  Browser: FIELD row renders, T cycles the lit chip, seated season reads
  `SERIES 1/4 · EXPERT`, 0 pageerrors. eslint clean on the changed files;
  lint:mario / lint:fps / lint:ai 0 errors; build green; CI `static` green;
  forge-merge main-ok green.
- **Bullet 2, open:** the #10985 way-home chevron projects the next gate to the
  frame's edge; at 844×390 with the gate off the right it landed inside the
  right HUD stack, on top of the SPEED readout — both unread at once. Recorded
  in the README + scout log, unowned; it needs a safe margin or a fade where
  the two meet.
- **Scout record:** README round-20 section + `scout-log.json` TidalRush
  (last 2026-12-25, found 2, issues += #11108). Notes-not-gaps kept out of the
  bullets: reverse courses / engine classes / training arena stay unmapped
  WR64 furniture over the documented partial mapping; the `side` choke at gate
  0 in the probe's race log was the probe's line, not a law (clean line passes
  gate 0 every lap in the node run).

## Probe laws this session paid for (read before driving this bay)

- `__tidalTest.setMode(m)` sets the **screen**, not the menu mode —
  `setMode('series')` is a no-op screen value; walk the attract with ▲▼ (or
  click the chips) like a player. A wrong screen value still seats on the
  fall-through press (#7070), which is how a probe can race the mode it never
  picked.
- The seat press eats everything held at the moment (#7070): press the
  throttle fresh after seating, and never use ArrowUp as the seat on attract —
  it is the mode-walk key there.
- `scripts/lib/outcap.mjs` buffers until process exit: a background probe's log
  is unreadable while it runs; read it after completion, not during.

## What's playable now

- https://jalfern.com/retrogames/tidal-rush — BAY SERIES → FIELD row seats
  NORMAL / HARD / **EXPERT**; the season's four races climb with the rung; the
  race HUD names the class; T cycles the picker.

## Next queued

- **TIDAL RUSH chevron/HUD collision (bullet 2 above)** — recorded in the
  README round-20 section and scout-log, unowned; the natural next TIDAL item.
  Do not re-file the tiers — they shipped here.
- Held by other lanes at wrap: #11098 (JOUST bob, lane c), #11105 (R-TYPE,
  slot e), #11092 (lane a), #11112 (QA zelda shading); QA lanes #11081 /
  #11094 / #11104. Open stale wraps / do-not-merge: #10980, #10909, #10795,
  #9730, #9640, #8429, #8272, #7790 — leave open, never touch.
- Carried: the railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977's follow-ups — never touch it from a game lane.

## Squad note

Lane d sits in the grind-city squad (`scripts/squads/grind-city.json`), but
TIDAL RUSH is NO-SQUAD (`director.mjs status --game TidalRush`) and the
warden's scout kick governs this session — the squad holds no claim here.

## Open questions

- None filed this session. Pre-existing waiting-jon items on the board, none
  authored here: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Wrap path note (read once)

This report lands via **state/d-wrap** off origin/main; park immediately after
the rewrite (a parallel lane's forge-merge cleanup once re-detached a wrap
branch mid-write and ate an uncommitted STATE.md). forge-merge's post-merge
cleanup crashed this session on a dirty STATE.md in the lane worktree after the
merge had already landed — the PR state is the truth, not the script's exit;
re-run the cleanup steps by hand from a clean tree. If a zombie d-wrap PR shows
up, file a harness issue; do not chase it lane-side.

DEPTH: lane=d work=#11108 peak=216540 compactions=1