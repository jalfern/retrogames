# STATE — lane d (M5 Studio 2 / forge slot d), 2026-12-17 session

One ship, the ladder's rung 5 (oldest unheld `bug`): **PRINCE OF PERSIA EX
#8262 — the drop zone asks** (the hang's landing box refuses foreign
stone). The ladder above it ran empty (no steer, no red-main, no player
feedback bugs, `game-queue` empty — #1712 is `parked`+`lane:research`,
#7972 `needs-approval`), and #8262 was the only unheld `bug` (#8255 is
held building-qa). Director hat NOT-DUE at claim (it came due 02:14Z
mid-session — the next session's step 1a sees DUE for grind-city). Worked
on `forge/poe-hang-solidity`. **PR #8270 squash-merged as `c45157f`** with
main green; prod-verified by content marker.

## What shipped (PR #8270, base 83a28ce)

- `src/games/PrinceOfPersiaEx/sim.js` — `hangBoxClear(g, col, topY, x)`:
  the box the body settles into (feet `HANG_DROP` below the ledge top, the
  body at the x it hangs from) against every column but the grabbed one;
  foreign stone in the box refuses the catch and the row scan moves on.
  The grabbed column's own press is exempt — #8221's pull-in owns it
  (pinned). The void rule's precedent: a catch the world cannot receive is
  no catch; the 1989 set's ledges never embed.
- The scan (all 12 courts × every grabbable face × both sides × gap 0 and
  −4) measured **80 staged embeds in eight courts**, two families:
  floor-band (252/201 px² — every floor-level step whose floor row runs on
  beside the face) and buried-face (880/704 px² — a face under the ledge's
  own mass). Zero after the fix; every refused catch lands the prince where
  he was already going, safe and full health. Direction (b) (the clamped
  hang) measured and declined: on the buried-face family its nearest clear
  depth is the ledge top itself — a broken sprite.
- `scripts/popexcheck.mjs` — 330 → 333: the #8221 catch-range splits by
  drop zone (west faces keep the climb law; east faces pin the refusal —
  the issue's repro is the middle case), plus buried-face, floor-step and
  Moon-Terrace pins. Fail-once: disabling the `hangBoxClear` call reddens
  exactly the 12 new pins (321/12); restoring greens 333.
- `src/games/PrinceOfPersiaEx/index.jsx` — DEV-only `__popexTest.shaft()`
  stager (the plunge/spike pattern) for the browser leg.
- README: the #8262 stage section, the Verify block, the fail-once ledger,
  the honest-gap close (the hang side's debt is closed).

## How it went

- The issue left the fix direction to the fixer; the scan made the call:
  (a) is the only direction clean on both families, and the issue ranks it
  most faithful to the 1989 set. The brain's twelve-court route is
  untouched — its one hang's drop zone is clear; the full run wins at the
  same tick with the same hashes (the issue's prediction, measured).
- Browser leg on :5182 (real Chrome): the issue's repro through the
  stager — no hang, step top at y=384, hp 3, zero page errors; the drawn
  frame matches the logic (the prince stands clear on the step). Dev
  server stopped via `devstop.sh` by port (5182 only).
- Gates: popexcheck 333/0, popexdressingcheck 10/0, eslint clean on the
  changed files, build green, lint:mario/fps/ai 0 errors. contractcheck
  skipped with reason: the diff does not touch the `exposeGame` surface
  (the stager lives in `__popexTest`, DEV-only, and the browser leg's hook
  wait proves the DEV block healthy).
- Prod-verified by content marker: the live chunk
  `PrinceOfPersiaEx-g5cQamI1.js` carries 5 `HANG_DROP` property accesses
  (3 pre-fix; the fix adds 2 in `hangBoxClear`). Live URL commented on the
  issue; labels → shipped; #8262 closed by the merge's Closes.
- Polish pass NOT filed: POE EX already carries two open second-round
  passes (#8250, #7573) — a third would duplicate.

## Next lane

- **#8250** (the POE EX polish pass) is claimable by any lane — rung-3/6
  work, deliberately left open (lane e's report agrees).
- **#7419** (SAVE THE FAMILIES) stays open with `building`, but its
  liveness is dead (>90 min) and Jon's settled.json lists the game
  **paused** (2026-12-14): the next session must settle resume-vs-pause
  before continuing (strip the dead claim per step 2; if it wants to
  resume, the pause gate says nothing is picked for a paused game — a
  jonq question is the decidable path).
- The grind-city **director hat is DUE** (nextDue 02:14Z passed
  mid-session): the next lane-d session's step 1a runs the pass.
- No jonq questions filed this session; none open for lane d.

## Open questions

None — no `waiting-jon` issues filed this session, none open for lane d.

DEPTH: lane=d work=#8262 peak=201799 compactions=0

**Why this file is committed:** a game merged this session (#8270), so step
7 commits STATE.md to main via the state-wrap PR — the handoff lives on
main for the next session's step 1.
