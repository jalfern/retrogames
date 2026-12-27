# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-27, 3h box — SSX SCOUT round 35 (issue #11860, claimed),
slot b. Played as a player on desktop AND phone; found 2, built 1; the build
shipped the same session (game code — rule 4 satisfied). PR #11869 merged (7dab64c) via
`scripts/forge-merge.sh`, rule 5.

## What shipped (#11860 / PR #11869 — game code)

- **Attract-only field fix** in `src/games/SSX/index.jsx`, all gated on
  `screen==='attract'` (race/couch/online frames byte-identical): side-crane
  camera (19 lateral / 15 up, pack-center follow, 60-of-480-tick chase cut),
  `seatLattice()` spawn stagger at attract-game creation (9 m depth steps ×
  wide lanes), pacing backstop after `step()` (s-gaps past 30 m shave the
  leader, under 6 m shave the trailer).
- **Root cause corrected vs round 34:** the clump IS the grid stagger (7 m
  depth steps in a 3.5 m ribbon) seen from the fall-line chase cam — not
  pace-cap equalization. On a 3.5 m ribbon no sim-side placement un-stacks a
  perspective column, so the fix is presentational + a shave backstop.
- **Measured:** worst cluster 5 @ minPair 0.01 → 4 @ 0.06; reel timeline now
  mostly c1/c2; frames show a field spread across the hill, not a bead column.
- README round-35 section + `scripts/scout-log.json` SSX entry (found 2).
- Gates: `ssxcheck` 681/681, `ssxplay` 15/15, `neverbudry` 146/0.

## What the scout played (zero pageerrors on every leg)

- **Desktop 1280×720:** attract with the rig-NDC field probe; select; warmup;
  heat 1 ridden to the line and CUT after the preliminary (six crashes — the
  OVER sheet read correctly, the cut path firing legitimately per #11423); a
  whole freeride ride banked (17 tricks / 8992 pts / 4 crashes, RUN BANKED).
- **Phone 390×844, real CDP touch:** tap-into-select, card tap rides, pad
  box-audit of all 13 `[data-vc]` controls while `screen==='play'`, stick sign
  learned by probe (dx=−0.46 / +0.69 against the key baseline), JUMP/GRAB taps.
  The pad is fully functional — struck as a gap (earlier STICK_FAIL readings
  were driver artifacts: a second touchStart, and a drag during `count`).
- **Bullet 1 (opening-band launches) reproduced, NOT built:** first air +30.3 s
  on an empty ribbon; `ssxcheck`'s winnability pins are margin-sensitive to
  ANY opening-band launch change and three prior attempts flipped pins. The
  diagnosis stays open for whoever rebaselines the pins with the slack rule in
  view — a fourth blind attempt is gambling, not a build.

## Known advisory flakes / laws (do not chase)

- heist nightly red (advisory); studio (m3studio-3) owns red-main diagnosis;
  main-ok passed at merge time.
- `parseGaps` law (#8546 family): a column-0 `N. ` line inside a README
  Honest-gaps section counts as an OPEN gap bullet — the first merge attempt
  went red on `neverbudrycheck` for exactly that; fix lists belong in prose
  lead-ins (`**(1) …**`), not numbered markdown.

## Next in the queue

- SSX bullet 1 (opening-band launches, #11860's found-not-built) stays open
  with its pin-rebaseline diagnosis — needs an owner who rebaselines the
  `ssxcheck` winnability pins with the 0.75×-economy slack rule in view.
- Slot b's next fire picks via the warden's picker unless a halt/steer/
  red-main arises first.

## Open questions

None filed this session. Standing (defaults standing — never wait on them):

- #11607 — GRIND CITY viaduct-park recording line (waiting-jon; default (A)
  rides the #11757 PR; deadline 2026-12-28)
- #11399 — Zelda: Aquamentus before the Triforce counts? (waiting-jon;
  deadline 2026-12-28)

DEPTH: lane=b work=#11860 peak=82292 compactions=8
