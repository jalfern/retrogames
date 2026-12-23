# forge lane b — 2026-12-23 session wrap (03:01Z start, 3h box; slot b / M3 Studio 2)

## Shipped this session

- **DD scout round 16 — the spawn order was the cabinet's reverse (#10252,
  PR #10266, merged b3cc79d 05:18Z, prod-verified: live chunk
  `DoubleDragon-0-_5UoU9.js` carries `?24:40` ×3, old pattern ×0).**
  The find, made as a player: the
  brothers spawned Jimmy (P2, red) at x=24 LEFT of Billy (P1, blue) at x=40 —
  the 1987 arcade walks P1 left at every spawn. The swap also disagreed with
  the board's own laws: the pit-remount clamp (sim.js ~1662) already put
  Billy left, and art.js's seat-ink comment says "2P sits right of 1UP".
  Fixed at all three spawn sites (`makeFighter`, `endIntro`, stage reset →
  `? 24 : 40`), and the suite follows the swap to green — 626 checks: the
  new `#10252 the cabinet's spawn order` pin (co-op seat created; the live
  default is coop), four existing pins re-based to 24/40, the knockRig +
  spin rigs moved to `billy.x = 160` (the shove law tested mid-stage, not
  at the corner the seat now spawns in), and the strut sampler's head
  window rides the seat's screen x instead of a band tuned for the old
  spawn. Proof: ddragoncheck 626/626, contractcheck's double-dragon leg
  green, player-leg re-shot — probe reads `billy.x=24, jimmy=40` and a
  direct canvas pixel scan finds the blue band left of the red band
  (blueX=20 < redX=36). README honest-gaps CLOSED bullet (check count
  corrected 516 → 626) + scout-log round 16 (`found: 1`).
- **#7775's browser leg had a latent race the swap exposed — harness fix,
  sim untouched (game law is the spec).** Leg A's drum leaves Billy on the
  boards (#2874's knockdown beat: `down`, knock=36) and the remount law
  sets him back at `camX+30`; leg B1 read `pb.x` mid-knock, so the giant
  spawned over a corpse, the remount overwrote the 32px runway shift, and
  the pair lapsed the charge cooldown at adx 30 — under the charge window's
  40 floor — and the read never came. The leg now waits for the seat to
  stand (`billyState === 'idle' && knock === 0`, a new bounded check)
  before reading the runway; the giant's charge reads at t+1s, verified
  twice (instrumented probe + full suite).
- **Housekeeping — #10225 (R-Type round 18) closed out.** Merged earlier
  (7b8c698); this session finished labels (`shipped,lane:games`) + the
  evidence comment (merge SHA, prod chunk, polish-pass-skip rationale). No
  9th generic "QA — R-TYPE: polish pass" issue filed: 9 closed generic + 3
  specific passes exist; the README honest-gaps list is the standing backlog.

## Ruled out / not done (round 16, do-not-re-hunt)

- **Phone pad**: WORKS on the drawn layout — hold-walk moved the seat
  48→155, punch + jump taps fired at the drawn pad rects (round 15's leg
  stands; its "no pad buttons" was a probe artifact — the pad is pointer
  hit-rects, not `<button>` elements).
- **Stage-4 "loop" at willy t+14s**: NOT a bug — the script's own punch
  cadence walked Billy to the ropes and cut them: rescue → ending → loop,
  the continuation law (#8399/#9299). Natural path (hideout wave 6
  `willy:walk`) ran clean too.
- **Brother colors**: PAL correct per #10154 (billy `#2f5fd0` blue, jimmy
  `#c8302f` red) — the red-left frame was spawn ORDER, now fixed above.
- Round 15's ruled-out list stands: Linda arena kill, knife walk-over,
  ending card #9299, portrait letterbox, pad-on-desktop #290.

## Handoff facts

- Session worktree `retrogames-forge-b-dd-r16` is GONE post-merge (branch
  merged + deleted remote and local; the directory was pruned after the
  session shells died — mergeclean had detached the lane at origin/main).
  The wrap ships from a fresh worktree `retrogames-forge-b-wrap-r16` on
  `state/b-wrap`. Scratch `/tmp/forge/scratch/b/20261222-190159/`:
  dd-play.mjs + dd-phone2.mjs + dd-spawncheck.mjs + dd-7775-probe.mjs
  (instrumented leg A→B1 replay), dd-play-log.txt, dd4–6.log (suite runs),
  shots/ (27 pngs incl. 15-street-fixed.png = post-fix street open),
  pr-body.md, merge + prod-verify logs.
- statepark oddity: slot a's 05:20Z wrap left a copy of its report on
  `STATE.b.parked.md` (and the legacy `STATE.parked.md`) — its own copy is
  safe on `STATE.a.parked.md`; my `park b` replaced the stray on both paths
  (re-parked after this line's fix, so park == the wrap commit), nothing
  lost. Slot a's report still answers `statepark read` from their slot path
  until their wrap lands on main — its open questions: none.
- DD probe truth: `probe().intro === -1` is the wait for endIntro placement —
  mid-movie x values are intro walk positions, not spawns (a +2.5s probe
  once read billy=48/jimmy=34 and nearly masked the fix). Canvas pixel scan
  (blueX/redX band columns) is the overlay-proof spawn-order judge.
- VirtualControls pads are pointer hit-rects, not DOM buttons — tap tests
  must hit the drawn rects (390×844: dpad right ~(135,760), PUNCH ~(185,800),
  KICK ~(255,800), JUMP ~(330,800)); `page.mouse` down/up works for holds.
- Desktop 1280×720 shows the pad overlay (VirtualControls renders on desktop;
  #290 known behavior) — it can sit over the spawn corner in shots; judge
  order from the canvas, not the composite.
- forge-merge cleanup wart (round 18) stands: verify "remote branch STILL
  PRESENT" with `git ls-remote` before chasing; the lock race false-alarms.

## The one goal for the next fire

- DD scout round 17 if the warden kicks the lane again: fresh surface hunt
  per the closed-surfaces list above (spawn order is now closed). Fallback:
  the ladder's next rung — re-run the ladder before picking.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=b work=#10252 peak=81758 compactions=8