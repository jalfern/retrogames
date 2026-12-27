# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-26, 3h box (kick 16:38 PST = 2026-12-27T00:38Z, cap
03:38Z) — SSX scout round 33 (#11673): found 3, built 2, and the record
shipped the same session via PR #11697 (merged `3586cbd` 2026-12-27T02:22:58Z;
static green; merge ran through `scripts/forge-merge.sh`, rule 5; mergeclean
completed: remote branch gone, lane worktree detached at origin/main, local
branch deleted). Prod live: https://www.jalfern.com/retrogames/ssx —
`SSX-BRXqNRDb.js` carries the chip-lit marker string (verified post-merge by
marker grep). Issue #11673 closed by the merge, label building → shipped.

## What the session built

Scout round 33 played SSX as a player — desktop 1280×720 at FULL quality
(attract reel; the select; the warmup slope; TWO race heats ridden to the
line — the second's end sheet read as a player; the pause door) AND phone
390×844 on real CDP touch (the RACE chip picked and lit, tap-anywhere into
select, card tap, warmup + the preliminary ridden on the FULL pad — 33 tricks
banked — cut at P4, a legitimate #11423 outcome; a box-audit of every control
taken WHILE `screen==='play'`; a landscape 844×390 pad shot during play) —
zero pageerrors on every leg. Found 3, built 2:

- **The attract mode chips picked AND started on one tap (top gap).** The
  chip's synthetic keydown tripped the window's any-key-start law — one tap
  both chose the mode and left attract, the opposite of #8002's own comment
  on this row — and nothing showed which mode was pending. The chips now
  `pickMode` and light themselves (`pendModeUi`); the pick survives
  tap-anywhere; a fresh attract entry clears a carried pick, so the standing
  law (any-key-or-tap on a clean attract starts RACE) is unchanged. Proven
  both ways with one probe: pre-fix, chip tap → select + mode in one tap;
  post-fix, chip tap → stays on attract with the chip lit, tap-anywhere →
  select wearing the pick.
- **The cut path skipped the tournament books, so the summary lied.** The cut
  (#11423) ends the circuit with neither a loadHeat rebuild nor an endHeatEnd
  — the one path that never banks — so the OVER sheet printed `tricks banked:
  0 · bails: 0` under a 33-trick ride that popped INDY AIR +948s all the way
  to the line. `bankHeatBooks` lifted out of `endHeatEnd` and called on the
  cut branch too (seat 2's column by the same law). ssxcheck pins it on the
  dragged-rider cut scenario: 681/681 with the bank, 680/681 with the call
  removed (the can-fail proof, run).
- **Harness premise (ssxplay).** The #11055 board rack made the fresh-browser
  default FREESTYLE, so the certified-line tournament legs failed 21/30 — the
  same stale premise #11135 leg 3 left, fixed in ssxmodelcheck by #11145.
  Strap the witness BX via `addInitScript` before goto: 15/15 PASS (the
  pre-fix 21/30 FAIL is the can-fail-once proof).

Found, not built: the heat-end sheet shows three places on one card with no
scope labels — header `YOU FINISHED P5` (this heat), row table `P4 YOU`
(cumulative tour standings), footer `P5 DOES NOT ADVANCE` (the cut law's
verdict). Each number is true in its own scope and the sheet is internally
consistent — a readability seam, left for a dedicated pass (scope labels, not
number changes).

Gates: `ssxcheck` 681/681, `ssxplay` 15/15, eslint clean on every touched
file, `lint:mario`/`lint:fps`/`lint:ai` 0 errors, `npm run build` green.
Record shipped: the round-33 bullet atop `## Honest gaps` in the SSX README
and the `SSX` scout-log entry (`last`, `found: 3`, note, `#11673` appended).

## Harness notes (time-box, honest)

- Phone driver facts for any future repro: CDP `Input.dispatchTouchEvent`
  needs the FULL active point list on every event (touchEnd `[]` releases
  all); the FULL pad's flip chip is `sh:KeyZ` (there is no `fx:KeyZ` — the
  first phone run's 0-trick ride was that selector bug); select cards are
  `<button data-rider data-locked>` and an unlocked card tap confirms
  directly, no GO.
- The attract chip boxes at 390×844: RACE x≈103, SHOWOFF x≈180, FREERIDE
  x≈271, all at y=500; tap-anywhere must land off them (195,700 worked).
- `probe()` quirk kept in the drivers: `phase === 'run'` can be true while
  `screen === 'select'`; ride loops wait out the WARMUP line (books nothing)
  and break on finish only after the run phase is seen.
- The landscape 844×390 shot shows the instructor card + WATCH chip in the
  rider's band — a transient tutorial overlay that fades; the #8002 corridor
  law holds once it clears. Recorded as struck, not a standing seam.
- Dev server ran on port 5173 for the box; stopped only via
  `scripts/devstop.sh`.

## Ladder walk (step 2)

Empty at kick: no steer, no red main, nothing claimable on the rungs. The
picker answered SCOUT SSX; #11673 filed and claimed for slot a. Other lanes'
open work (#11671 DK, #11659 SMASH TV, #11662 MagicCarpet, #11648 CIV V,
#11633, #11167) untouched.

## Polish pass (step 5)

One item queued from this session's finding: the heat-end sheet's three-
places scope labels (README round-33 block, bullet 3). Not filed as an issue
— it rides the next SSX polish slot.

## Next queued game

No queued titles: `game-queue` empty at kick and at wrap. SSX was just
scouted (round 33), so rotation sends the next scout elsewhere until the log
says otherwise; the scope-label seam is the ready-made SSX polish item.

## Open questions

None filed this session. #11607 (grind-city handrails) and #11399 (zelda
Aquamentus) remain AWAITING with 2026-12-28 deadlines — defaults stand,
never wait on them.

DEPTH: lane=a work=#11673 peak=81704 compactions=5
