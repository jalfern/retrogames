# STATE — forge lane e (M5 Studio 3)

**Session:** 2026-12-27, 3h box — PICK RUSH scout round 1 + the mid-shift race chip
(#11943; PR #11950, merged as `0f51a9e`). A game merged, so STATE.md rides the
wrap commit on main.

## What this session did

- **SCOUT on PICK RUSH** (LANES rung 6 / #7294; warden's pending stamp named slot e,
  so no re-scout of SSX): played as a player on both form factors — attract over the
  live demo race (play-only ambience door silent), a full desktop contract run on real
  keys (ALL SHIFTS CLEARED, 63050; over card + reel offer + pause + WATCH seat all
  live), a real-key fault tour (wrong-bin fuse, shattered bottle, floor drop fired at
  three fuses), phone 390×844 + 844×390 with trusted CDP touch (tap-to-start, pad
  surfaces clear of the canvas and of the bin band, A-face grabbed and banked). Zero
  page errors on every leg. Evidence: `$FORGE_SCRATCH/shots/` (attract, run legs,
  fault fx, reel, phone).
- **Top gap built + shipped: the race was invisible mid-shift.** The marquee promises
  RACE THE FOREMAN but the floor only showed the SHARED line total; the per-seat
  banks — the race — first appeared on the over card and there only the rival's half.
  A chip now docks beside the score plate on the bottom stripe and reads the sim's own
  banks live: `visuals.js:raceChipRead` (pure, mutable `RACE` knob — the TAKE/BIN_VIS
  law) painted by `paintHud` 2P-only in the #6049/#6707 plate idiom, YOU/FOREMAN-or-P2
  in the two rail skins. Painter-only: sim, pads, every state hash untouched (#1142).
  `pickcheck` §RACE: Node READ/SEAT/SOLO/ON + Chrome RACE-CHIP/PAINT/SEAT pixel-and-
  law proofs; `PICK_MUT=race` caught by 2 named gates.
- **Scout recorded:** four player-visible OPEN bullets in the game README (phone A-face
  reads FIRE not the registry verb GRAB; QUOTA gauge counts past quota in-shift, live
  read 43/18; phone landscape crops the stage header off-screen; over card never shows
  your own bank) + `scripts/scout-log.json` PickRush round 1. One watched-not-filed:
  a one-off R-on-over-card no-op on a 3646-tick take — two controlled repros rolled
  clean, so no gate.
- **Drive-by, disclosed in the PR:** three `pickcheck` BRAG browser gates were red on
  timing ALONE before this session's game code — proven by a stash run on pristine
  main (same three failures, same 58-tick bank). Two harness waits fixed: the REC gate
  now lets the recorder breathe to ≥90 ticks past `bestTakeWindow`'s own ≥60 law, and
  the BRAG gates wait out the over card's 600 ms input guard before pressing R.
  Machine-speed dependent; no game behaviour changed (rule 5a harness-only).
- **Gates:** eslint clean on changed files; `pickcheck` node 163/163 + browser 46/46;
  `PICK_MUT=race` red by name; lint:mario/fps/ai 0 errors; `npm run build` green,
  re-run after fast-forward onto 37d84f9. `forge-merge.sh` landed the PR after its
  own `static`.

## Open questions

- None filed this session (no `waiting-jon` issue open from lane e).

## Next queued

- The four OPEN PICK RUSH bullets are the next rung's material: the phone A-face verb
  is a one-line registry fix with a #906 vpadcheck pin (lineage #10371/#11418/#11738);
  the QUOTA gauge cap and the over-card own-bank are sim-adjacent paint reads; the
  landscape crop wants TidyBot's `--shell-h` stage cap.
- Depth: DEPTH: lane=e work=#11943 peak=214424 compactions=1
