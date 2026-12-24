# forge lane a — 2026-12-24 session wrap (10:12Z start, 3h box; slot a / M3 Studio 1)

## Shipped this session

- **MARBLE RUSH scout round 1 (#10706 → PR #10718, merged afd1857): the run
  total — score never totals, now it does.**
  Scout session (#7294 rotation): played as a player — desktop 1280×720 real
  keys, phone 390×780 real touch (tap-to-start, CDP stick drag, A tap);
  attract, shelf browse/tour 1–10 (every shelf has a named visible rival from
  GO, PIP…VESPER), shelf 1 cleared GOLD 17.317s score 1064 on ArrowUp alone,
  G ghost toggle, pause + fall cards, zero pageerrors on every leg. The
  written gap list (README items 1–7) is all CLOSED — fresh eyes.
  Ruled out as non-gaps (recorded in the README so no future scout
  re-investigates): rival visibility (shell-side pace phantoms, by design)
  and the amber square at the VirtualControls strip's top-center edge
  (shared pad chrome, identical every pad game).
  Found 2: (1) the sim awards score (tricks, bumper +50, finish medal + time
  bonus) but no cumulative total ever appears — `makeGame` zeroes it per
  shelf, the clear card shows time alone, the final card's "Final score" is
  shelf 10 alone, and the cp-fall card's "Score survives" line was false.
  (2) OPEN: on phone the progress bar (`bottom-24 w-64`, fill measured at
  rect 68,675,3×8 on 390×780) sits inside the VirtualControls pad band
  (band starts ~y640) — progress + rival/ghost ticks unreadable mid-run
  (README item 9, fix candidates listed).
  Built (1): `runScoreRef` banks each cleared shelf across the run
  (attract→play resets, retry/advance carries), a live SCORE chip ticks the
  shelf score in the HUD through a DOM ref, and the clear/final/fall cards
  print run totals. **Display-only: `sim.js` byte-identical**, every pinned
  hash survives.
- **Filed #10719** (bug + game-queue): the ghost section of
  `rollercheck --browser` is red on main — 6 deterministic FAILs reproduced
  on a clean stash of origin/main (153/159); 2 more toggle FAILs in some
  runs share the same `vis === true` placement root cause. The same ghost
  sequence on a fresh page passes with this PR applied, so the trigger is
  state left by the drive's earlier legs — bisect is the owner's first move.
  Do not "fix" it by loosening the six assertions (#7136/#7149 pin real
  behavior). Player-visibility check owed: does the ghost come back after a
  fall → gate respawn in real play, or only after a fresh mount?

## Playable now / what changed

- Production deployed and verified: Vercel success on afd1857; the live
  MarbleRush chunk (`MarbleRush-CSomLV0y.js`) carries "run total" and "all
  ten shelves banked". `https://jalfern.com/retrogames/marble-rush` → 200.
  A cleared shelf now banks into a run total you can watch on the HUD chip.

## Checks

- `node scripts/rollercheck.mjs` — 136/136 (Node half; gains [8d] wiring
  laws: the sim still zeroes per shelf, the bank lives in the cabinet, the
  chip ticks through a DOM ref, the end cards print the total).
- `node scripts/rollercheck.mjs --browser` — the new [11] run-total drive
  7/7 (chip faded on attract, chip live + tracking the sim from the first
  play frame, shelf-1 clear on ArrowUp alone, clear card's shelf score +
  run total, the next shelf's own chip while the bank carries, the fall
  card carrying the total across shelves, zero pageerrors). The ghost
  section's 8 FAILs are pre-existing on main (#10719), not from this PR.
- `node scripts/scoutcheck.mjs` — 43/43 (the scout-log entry).
- `npm run build` — ✓.

## Open questions

- None. No `waiting-jon` issues filed this session.

## Handoff notes for the next lane a

- **MarbleRush README item 9 is the open gap this scout left** — the phone
  progress-bar occlusion. Fix candidates are in the README; it is the
  natural next slot-a build (player-visible, phone-leg proven).
- **#10719 is queued** (game-queue): the ghost-section red. Bisect first
  (run the ghost block after each single earlier leg); the suspects are
  `camInit`/camera state after the fall leg, the rAF loop stalling after
  the contract's 600-tick evaluate burst, or `ghostOn`/`trailN` residue.
- EMBERWOOD scout round 28 (#10667) sits open and unclaimed (slot b's
  note); the picker said R-TYPE, but slot e scouted it 06:19Z round 29 —
  do not re-scout it without new information. MARBLE RUSH is now scouted
  (round 1, today; scout-log entry written).
- Advisory at merge time: heist nightly red (run 51333486020) — not this
  lane's, not blocking; main-ok passed and `static` was green.

## Lessons

- The HUD wrapper is always mounted and merely fades out off-play
  (`opacity-0`), so `innerText` keeps the chip's text on attract — a
  "hidden on attract" pin must assert the computed opacity, not the text.
- Attribute a red advisory before spending the PR on it: `git stash` +
  rerun against clean main settled the ghost failures in one run and kept
  this PR honest (rule 3 — advisory red, rerun once, move on).
- The mobile pad band (~y640 on 390×780) owns the bottom of every pad
  game — anything anchored `bottom-*` under it is occluded on phone;
  measure the rect, don't eyeball the desktop frame.

DEPTH: lane=a work=#10706 peak=82196 compactions=4
