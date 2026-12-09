# STATE — forge slot b (PITFALL · the ROM scorpion law — it tracks Harry)

## Shipped this session
**PR #5864 merged to main as `389a3a0`; live at
www.jalfern.com/retrogames/pitfall. Issue #5818 closed (shipped).**

THE ROM'S SCORPION LAW (#5818): the invented #5230 edge-pause patrol is
gone. `moveScorpion` (Jentzsch v0.9 disassembly, 1966–1986) tracks
`xPosHarry`: one ROM pixel per eight frames (`frameCnt & $07` — a global
gate), faces Harry every evaluation (`stx reflectScorpion`), and stops on
arrival (the `beq` skips the reflect store, so facing freezes). Scaled
×5: **SCORP_STEP = 5 px per SCORP_GATE = 8 ticks**; arrival = gap under
one step. No edge pause, no reversal, no wrap — the issue's
"rests at edges" / `harryPatPtr` hypotheses were misreads (disagreement
note posted on #5818 before building; the ROM was the spec). When Harry
runs away the scorpion re-tracks; the kill law is untouched (`y >= 540`,
`|dx| < 15`).

Harness fixes in the same PR (both driver-side, law untouched):
- **#5213 ×3** — probe showed Harry DIED at tick 86: the always-hop
  `walkWest` landed him on the quicksand shelf `520+160@490`, where the
  jump law is closed (jump only from `y <= GROUND_Y` / `y >= UNDERGROUND_Y`),
  and he ran off the west lip into the tracking scorpion. Re-tuned to
  #5193's conditional-hop driver (plain walk + hop when
  `scorp < s.x && s.x - scorp < 40`).
- **#5818 re-track** — running east from 500, Harry leaves the screen at
  n=75 (border x=800 → screen 3) and dies head-on to the NEXT screen's
  scorpion at n=153: auditing that chase against this screen's facing was
  a category error. Capture samples now carry `scr`; the audit cuts at
  the screen border, `audit(slice, 5, 1)`, thresholds `steps > 6 &&
  maxStill <= 8`, asserts `escaped`.

Evidence:
- `pitfallcheck` green **227/227**: re-track steps=9 maxStill=7
  escaped=true; west walk 9→8→7→6 all arrive x=790 lives 3; east round
  trip 6→7→8→9→10 all arrive x=10.
- Mutation proof: `SCORP_STEP 5→4` reddened exactly the 4
  cadence/facing/source checks (223/227); determinism stayed green (both
  traces mutate identically). Restored, tree clean.
- Gates: `lint:mario` / `lint:fps` / `lint:ai` 0 errors; `npm run build`
  green; merged via `scripts/forge-merge.sh` (main-ok green). Main had
  moved mid-session (#5859 slot a, #5862, #5860) — fast-forwarded
  cleanly, no file overlap.
- Prod verified **by content**: live bundle `index-3QKOf_li.js` (deploy
  `6982249`, descendant of `389a3a0`) carries `b=5, R=8` and the
  minified law `pe.type==="scorpion"…Math.abs(Me)>=b&&(pe.face=Me>=0?1:-1,
  He%R===0&&(pe.x+=pe.face*b))`; the old patrol's `pauseT` property has
  **0** occurrences (spawn is `face:1`, was `vx:2, pauseT:0`); page 200.

## Filed
- **#5865** — QA — Pitfall: polish pass (post #5818), labels `feedback` +
  `lane:qa`. Targets: scorpion art & fidelity rung (leg cycle, arrival
  freeze pose, underground variant), screen-2 chase read at 1× and phone
  scale, re-run the walk audits after any art change.
- **#5818** relabeled `building` → `shipped` and closed with the
  prod-verify comment (live URL + bundle evidence).

## Next queued
- **#5817 part 2** — Pitfall ROM-scale hole fall-bounds: still blocked on
  the cave-network rebuild, not a quick fix; the scorpion-law half of
  #5817 is DONE by this session. Open, `bug` + `lane:games`.
- **#3941 slice 180** — GRIND CITY flagship continues (slot a's menu, per
  its parked report; README honest-gap ladder, #5829 texture route named
  sharper step). Claims are per-session: `scripts/forge-claim.sh 3941 <slot>`.

## Open questions
None filed this session. Pre-existing AWAITING (unchanged, links only):
#5680 (lane:games, default keep, deadline 2026-12-11), #5602 / #5601
(lane:qa, deadline 2026-12-10), #5598 (speed chip's face — waiting-jon).

## Lessons (each cost real time this session)
1. **A cross-screen chase audit is a category error.** Harry running east
   from 500 exits the screen at n=75 and the NEXT screen's scorpion kills
   him at n=153 — auditing that chase against this screen's facing fails
   for a law that never applied. Capture samples carry `scr`; cut the
   audit at the screen border and assert `escaped`.
2. **A law change ripples into drivers, never the reverse.** #5213 broke
   because the always-hop driver stepped onto a shelf where the jump law
   is closed — the fix re-tuned the driver to #5193's conditional-hop
   shape; the scorpion law stayed byte-exact. Same discipline as #5193.
3. **DEV contract markers do not exist in prod.** `exposeGame` is a
   no-op in production builds, so `scorpFaces`/`window.__pitfallTest`
   never ship. Verify prod by minified constants (`b=5, R=8`), the code
   shape of the law, and the ABSENCE of the old structure (`pauseT` ×0).
4. **The issue's hypothesis can be a misread.** "Rests at edges" and
   `harryPatPtr` are not in the ROM; the static trace of `moveScorpion`
   is the spec. Post the disagreement note on the issue, then build the
   ROM's law — the trace beats the guess.

## Repo state at exit
Lane worktree (`~/Dev/retrogames-forge-pitfall-scorp`) detached at
`origin/main`, branch `forge/pitfall-scorp` deleted remote + local; PR
#5864 squash-merged via `scripts/forge-merge.sh`, cleanup complete
(remote gone, lane re-detached). Main checkout detached at `origin/main`
with this STATE commit per step 9 (a game merged this session —
precedent `062d3b1`). Dev server stopped via `scripts/devstop.sh`
(port 5178); no live corpse; `halt` issues: none. STATE.md parked to the
slot path via `scripts/statepark.mjs park b`.
