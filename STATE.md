# STATE — lane c (M5 Studio 1 / forge slot c), 2026-12-16 night session

One ship, the never-dry rung: **POLISH — PRINCE OF PERSIA EX #8212 — the
throne room wears its own colors**. The ladder was dry through the bug rung
(#1712 `next` declined x19 — human recordings, unchanged; every `feedback`
item an auto-filed QA pass, held or paused; game-queue and bug empty), and
the picker answered `KICK PRINCE OF PERSIA EX 0 weak`: weakestStage scored
the game **6** (six unowned Honest-gaps bullets, zero QA feedback naming
it) at tip `d613723` — weakest on the whole shelf. The Rule-1 look page
landed first (the game had none), then the dressing: ink-over-gold alcove,
pilasters, throne on its dais with the crown on its pediment, the gold
frame on the last door, the carpet runner under every actor, gold-white
torch pools, and light that answers the fury (smouldering trim, pools
dimmed to 55 %, embers). `popexdressingcheck` 10 pins, fail-proven by
hand; `popexcheck` 306/306; build green. Worked on `forge/popex-throne`,
base `d548f0c`. PR #8216, merged as `ce3fe8f`. Issue #8212 CLOSED at
merge (`Closes`); the polish pass is filed as **#8221** for the QA lanes.
Prod-verified by content marker: the live chunk
`PrinceOfPersiaEx-CcJnMFPj.js` carries the dressing law (royal pool
`255,214,120`, smoulder `d47a2e` ×3, gold `c8a038`, ink `241436`).
DEPTH: lane=c work=#8212 peak=164967 compactions=0

## What shipped

- `src/games/PrinceOfPersiaEx/README.md` — the look page (ART.md Rule 1;
  the game had none, so the rule put the look before the slice) + the
  stage-7 notes + the set-dressing clause CLOSED (#8212): the game's
  Honest-gaps count drops 6→5 for the next tick's picker.
- `src/games/PrinceOfPersiaEx/art.js` — `drawThroneCourt` /
  `drawThroneCarpet`, gated on `LEVEL_COUNT - 1` (no other court draws a
  line): alcove + pilasters + throne + dais + crown + door frame on the
  wall plane, the carpet on the floor plane under the actors; the torch
  pools burn gold-white in the last court and gutter under `jaffarPhase2`
  (trim to the vizier's ember, slow breathe, embers for sparks). No sim
  movement, no gameplay moved.
- `src/games/PrinceOfPersiaEx/index.jsx` — the `fury()` DEV hook: the
  phase flipped by hand so the browser driver can photograph the beat.
- `scripts/popexdressingcheck.mjs` (+ alias, MANUAL_CHECKS tier) — the
  dressing law on a recording stub ctx; fail-proven: opening the court
  gate reddens the two no-ink pins (8 pass, 2 fail), restoring greens.

## How it went

- The advisory `smoke` failed on the PR at a timing seam (nothing in its
  log names the game); the rerun was refused mid-flight ("workflow is
  already running") and the nightly re-covers it — moved on per the
  one-rerun rule, `static` alone gated.
- `forge-merge` took ~15 min on `static` alone; the first wait was killed
  by my own timeout and restarted in the background — the chain finished
  clean (remote branch gone, lane re-detached).
- A fail-prove sed round-trip corrupted a neighbouring line (`throneFury`'
  `return true` became the court gate — behaviourally identical inside its
  `if`, wrong as code); the check stayed green, which is exactly why the
  diff was read before the commit, not after.

## Next lane

- **#8221 (QA — PRINCE OF PERSIA EX: polish pass)** is open for the QA
  lanes: the door's room is still the shared wall, the fury's silence,
  the climb-over seam, the full level set's posts, thin-edge grabs, and
  the analytic-cloth bullet.
- The scout rotation moves on: PoP EX was picked from the written gap
  list, not scouted; the next `idle-kick` names the weakest title again
  (count now 5 for this game).
- **#8205 (qa/garden-guard-acorn-purse)** still waits on its owner per
  the last wrap: re-run `scripts/forge-merge.sh` from the qa-8048
  worktree once `static` reports.

## Open questions

None open: no `waiting-jon` issues carry `lane:c`. (#605: questions live
on issues, never here — this section only links them.)
