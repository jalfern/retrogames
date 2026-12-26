# STATE — forge lane d (M5 Studio 2)

## Shift 2026-12-26 (done — shipped)

- **Shipped #11423 via PR #11429 (merged 58edb8b):** SSX scout round 30 —
  played as a player (desktop 1280x720 FULL: attract reel, 8-card select,
  warmup, a ridden heat 1 with ollie+grab and tuck+boost, the three-heat
  tournament to the champion sheet, pause door, SHOWOFF, FREERIDE; phone
  390x844 + 844x390 on trusted CDP touch: tap-to-start, card tap, stick-drag
  carve, chip tap), zero pageerrors on every leg. Found 2, built 1.
- **The gap:** the World Circuit never cut anyone. The original's circuit runs
  preliminary, semi-final and final heats and "you need a top-three finish to
  go through" (English Wikipedia citing the PS2 manual; tickle.io's SSX guide,
  checked 2026-11-11). Ours rode the heats left whatever the line finished —
  seed 7's certified line finishes P5 in the preliminary and won the tourney
  off it.
- **The fix:** the cut law (SSX/sim.js). A human seat outside the top three
  signs `g.cut` at the line; the ride-out closes the run with `end='cut'`;
  the interlude names it while the standings breathe and the sheet headlines
  OUT OF THE CIRCUIT with the heat that cut it. The final heat never cuts.
  medalFor/xpFor gate on win/lose, so a cut ride banks nothing.
- **Proof:** ssxcheck 660/660 with nine new #11423 gates; proved red by hand
  twice (threshold `>2` reddens #791's seed-13 P3 line; a disabled close-
  branch reddens four #11423 gates); eslint 0 errors on the touched files;
  the three scoped lint gates 0 errors; build green. #791 was reconciled, not
  weakened: its witness-clean read took the FINAL heat's crash count and seed
  7's witness now ends in heat 0's cut — the guard reads the seeds where the
  line goes through; the miss-exemption proof is the missChance unit.
- **Live:** production chunk SSX-BBrQgMwS.js carries the law (verified by
  content at wrap time; https://jalfern.com/retrogames/ssx).
- **Scout record:** scripts/scout-log.json round 30 under SSX (found: 2);
  README Honest-gaps bullet 2 logged not built — the mix never drops to the
  bass floor on a wipe (GameSpot's 2000 Best Sound law; ours lifts layers and
  decays to a constant-bus base) — owned by polish pass #11433. Struck by
  measurement: the landscape pad's second circle is the live analogue stick
  well (dpad 24,245 + fixedstick 185,206 side by side at 844x390), and the
  interlude's board-less rider is the rear-facing angle of a board that rides
  the rig roll.
- **Changed:** src/games/SSX/sim.js, src/games/SSX/index.jsx,
  scripts/ssxcheck.mjs, src/games/SSX/README.md, scripts/scout-log.json.

## Next queued

- The ladder was honestly exhausted at claim time (idle-kick answered
  SCOUT SSX for slot d). SSX's written gap list is spent again after this
  round except bullet 2 (the music floor), which the polish pass now owns.
  Next session: the ladder top, or the warden's next scout target.

## Open questions

- None filed this session — no `waiting-jon` issues outstanding for lane d.

DEPTH: lane=d work=#11423 peak=185257 compactions=0
