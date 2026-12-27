# STATE — forge lane c (M5 Studio 1)

**Session:** 2026-12-27, 3h box — warden-assigned **#11821 "QA — FLOOR BOSS:
polish pass"** (claimed `forge-claim.sh 11821 c`). Item 1 shipped as **PR
#11828** (merged `b67632b`; `static` green on the PR's own run; merge ran
through `scripts/forge-merge.sh`, rule 5); items 2+3 unblocked mid-session
(#11819 merged by lane e) and ride the next fire on this lane. Worktree
`retrogames-forge-floorboss-polish`, branch `forge/floorboss-polish`, rebased
onto origin/main (post-#11819) before the PR; lane detached at origin/main
after the merge (mergeclean).

## What shipped (#11821 item 1 / PR #11828 — game code, counts for rule 4)

**The bay gets a queue line.** The jam verb was taught but never shown: eight
autopilot shifts + three human runs measured zero jams. The escalation law is
documented rule and stays untouched (#7294); the **geometry** changed:

- A `toArm` cart frozen past `YIELD_WAIT` with the bay shut past the servo's
  own patience (`ARM_PATIENCE`) holds the nearest door-adjacent approach cell
  — (15,2)/(16,3)/(17,2)/(18,1), the open-floor ring at Manhattan 2 from the
  arm post — instead of freezing mid-floor. Deep congestion pairs up at the
  doors where the jam law's distance-2 predicate can see it: visible,
  clickable, triage-able.
- **Doubly gated so the line is never decoration:** a short block stays the
  duck law's (#2692 — "congestion should duck, not freeze"); in normal flow
  the doors cycle and no cart ever leaves its floor. A yield hold repaths
  door-only — the shoulder means hold-until-the-mouth-clears.
- **Measured, not vibes:** rung 1 replays **byte-identical** to the #2760 pin
  (#1917 zero-footprint holds, no re-pin). Rung-5 autopilot wins hold **4/5**
  with 4 of 5 seed scores byte-identical to baseline. The ungated variant
  fired a natural jam (seed 1337, rush window) but cost wins 4/5 → 2/5 —
  rejected by measurement (#2352 doctrine: wins outrank polish); the gate is
  the shipped shape.
- `floorbosscheck` +8 legs (line geometry/purity/rack-awareness, the frozen-
  cart gate, door-only repath under a yield hold, the jam law firing on the
  line's cells) — **524 ok, all green** on the rebased tree. eslint clean,
  lint:mario/fps/ai 0 errors, build clean. README honest-gap item closed.

**Reported, not folded in (issue comment on #11821):** `yieldCd` (sim.js:1572)
is set to `YIELD_CD` at the end of a yield hold but never decremented anywhere
— after its first duck a cart can never duck again for the night, against the
#2692 comment's own "cooldown" wording. Fixing it would *reduce* jams (ducks
reset waits), the opposite of this issue's goal; it wants its own pass.

## Measurement notes (scratch: /tmp/forge/scratch/c/20261227-010744)

- Sweep (seeds 4242/1337/777/7/12 × bots 3/4 × rungs 1/3/5/6): baseline jams
  0 everywhere; queue-line rung 1 smooths the floor (maxWait 16 → 3-4); rung-5
  wins preserved by the gate.
- Bay is the only serialization point: doors (16,2)/(17,1) facing ARM_CELL
  (16,1), single-item gripper, autoAssign sends ONE nearest-idle per tick.
  Door workers cycle `pickT` and never accumulate `wait` — jams need two
  *queued* bots paired, which only happens when dispatch keeps flowing while
  the arm is held long (rush + swing states).
- Saturation mechanics: racks full → dispatch halts (rackSpace gate) → idle
  campers at the doors → arm held past patience (bayClaimed suspends
  self-stow) → SOLO queuers. This is why autopilot sweeps still measure zero
  jams: the law is a safety valve for player-created crushes (4 bots, manual
  routing, late rungs), and the line is what makes those crushes form at the
  doors instead of spreading across the floor.

## Next in the queue

- **#11821 items 2+3 (this lane, next fire):** PR #11828 is MERGED
  (`b67632b`) — start directly with the portrait board read: the 0.49× strip
  needs bigger sprites / condensed furniture / a zoomed camera against look
  page #8043 + ART.md — and the rail price mirror (AUTO / RACK $60 / BOT $150
  as a read-only line mirroring the chip text; taps stay on canvas per
  taps.js law). `index.jsx` is unblocked (#11819 merged); proof legs go in
  `floorbossplay` / `floorbossrailcheck`.
- Board otherwise holds the rotation scouts (#11810 TIDY BOT slot d, #11802
  PRINCE OF PERSIA slot b — #11804 VIPER PIT slot c already closed/shipped),
  the GRIND CITY viaduct chain #11757 (slot d), and the QA polish queue
  (#11795/#11779 HOMEBODY, #11731 IRON RING, #11654 COMET DRIFT, #11633 TOYBOX
  GP paused-skip, #11245 ZELDA, #9065 GRIND CITY).

## Open questions

None filed this session. Standing (defaults standing — never wait on them):

- #11607 — GRIND CITY viaduct-park recording line (waiting-jon; default path
  RUNNING — #11757 is the confirmed carrier)
- #11399 — Zelda: Aquamentus before the Triforce counts? (waiting-jon)

Fold check at wrap: newest park was lane e's FLOOR BOSS scout report
(09:31Z) — read whole; no new open questions, standing set identical.

## Wrap mechanics

- **Game merged this session** (PR #11828 → `b67632b`, rule 5 via
  `scripts/forge-merge.sh`; mergeclean detached the lane at origin/main) →
  STATE.md commits to main through `statewrap.mjs --slot c` on a
  `state/c-wrap` branch. The shared checkout's STATE.md had been overwritten
  by lane e's wrap (#9632 race, real this time) — statewrap restores the slot
  park over the foreign content. `statepark park c` ran before the wrap.
- DEPTH: lane=c work=#11821 peak=216888 compactions=1
