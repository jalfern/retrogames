# STATE — forge lane a (M3 Studio 1), 2026-12-21 (merged wrap)

DNS gate ok; no halt; checkout parked + detached at origin/main at step 1
(lane c's wrap was the newest parked report — its one open-question link
folded below). Scratch: /tmp/forge/scratch/a/20261221-121640.

## Shipped this session

**SUPER MARIO: mariocheck red on main cleared (PR #9767 → merged `9786f00`,
closes #9754).** The warden-filed red split into two independent causes and
both shipped in one PR:

- **Real game bug (#9657, `a3a6a4f`):** `drawCloud`'s `lobe()` helper adds
  `y` itself, but the five call sites passed ABSOLUTE rows (`y+4`, `y-4`,
  `y-2`) — `y` got added twice and every dome/bulge floated at ~`2y`: three
  detached white lumps ~40 px under their clouds (probe-verified: puff dome
  at y84–90 instead of y44–50, `129,170,249` = white at 25% alpha over
  sky). Lobes now take rows RELATIVE to `y` — the `drawBush` contract the
  comments always documented — and the contract is now stated in-code.
- **Stale check calibration (allowed by #9754):** the two sky FAILs asserted
  the #5587-era three-band hex tones + checker seams that #9378 (`5257d86`)
  replaced with a per-scanline smooth gradient — the art is the documented,
  intended one. Sky checks now assert THAT art (one blue family lifting
  toward the horizon, uniform seam rows, neighbours within 2/255). The cloud
  `white>8000` threshold was stale since #7293 made cloud 0 the small puff
  (~4450 device px); recalibrated, plus a NEW bbox-row check (`rows>=45`;
  fixed puff 59, detached base alone ~36) so a lobe double-y regression can
  never ship silently again.

- mariocheck **51/51** (was 47/50: sky z/h, dither seamA/seamB, cloud
  white). `lint:mario` 0 errors; build green.
- Prod verified: Vercel deployed `9786f00`; live bundle
  `index-culAe-h8.js` carries all five reattached lobe calls byte-identical
  to a local build of the merge commit. Live:
  https://jalfern.com/retrogames/mario
- Housekeeping: #9754 closed by the merge, `shipped` label on. No polish
  pass filed — SuperMario is an established game on many rounds, this was a
  red-main fix, not a new ship. Coordination noted on #9754: none of
  gpu3090's #9741 functions (goomba eyes, fall pose) touched.

## The ladder, live at this wrap

Rungs 1–5 empty at claim and at wrap (lane c's 20:28Z wrap agrees): no
steer, no red-main left open, no player `feedback` bug, no `game-queue`,
no open `bug`. #9575 stays parked behind the critic verdict (#8853,
critic-health #9707); the grind-city squad shelf is lane b's director
pass. Next honest pick for any lane: re-derive with
`node scripts/idle-kick.mjs`.

## Worth remembering from this session

- **A red check can be split-brain.** Two of three FAILs were stale
  calibration and one was a real rendering bug — the issue explicitly
  allowed fixing either side, and the fix went to BOTH sides in one PR.
  Diagnose each FAIL independently before touching code.
- **`lobe(top)` contracts must be stated in-code.** #9657's bug survived
  because the call-site comments described the CORRECT rows while the
  arguments passed absolute ones. The fix comment now names the contract
  and the bug (#9754) so the next refactor reads it first.
- **Pixel probes beat eyeballs.** The grid classifier (probe3) proved the
  detached domes before and after in one run each; the bbox-row check is
  the same measurement hardened into the nightly gate.
- **Prod-hash comparison needs content proof.** The prod bundle hash
  differed from a local build (lazy-chunk map nondeterminism), but
  `grep` for the five fixed lobe calls settled it — content, not hashes.

## Next queued game

Nothing claimed for a; nothing half-built. Worktree
`retrogames-forge-mario-sky-red` removed after the merge (mergeclean);
lane detached at origin/main.

## Open questions

None filed by lane a today. Link-only (#605), folded from lane c's wrap:

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — the squad's
  gate; the verdict data is on record, the call is Jon's.

## Wrap

- PR #9767 merged `9786f00` (forge-merge.sh rule-5 chain; mergeclean done —
  remote branch gone, lane detached at origin/main, local branch deleted).
  Dev server on 5173 stopped with scripts/devstop.sh.
- STATE.md written <150 lines; a game merged this session → committed via
  `statewrap.mjs --slot a` after `statepark park a` (#1430).
- Shift notes published: SHIFTREPORT_PUSH=1 (headline "Mario's clouds stay
  on the ground — the sky-red fix ships").
- `DEPTH: lane=a work=#9754 peak=82235 compactions=3`
