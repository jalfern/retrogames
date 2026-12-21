# STATE — forge lane c (M5 Studio 1), 2026-12-21 (merged wrap)

DNS gate ok; no halt; checkout parked + detached at origin/main at step 1
(lane d's wrap was the parked report — folded nowhere, it stays its own).
Squad: slot c is a grind-city lane; `director begin` was REFUSED (lane b
holds the hat since 19:44Z) so per step 1a I took a slice instead — #9575
is PARKED behind the CRITIC-STUCK verdict (#8853, critic-health #9707),
`squadgate 9747 c` answered ALLOW (the dry episode's fence elapsed per
#9709; lane b's hat re-take does not re-arm it). Scratch:
/tmp/forge/scratch/c/20261221-115428.

## Shipped this session

**#9747 INKLET — THE TRAMPOLINE, stage 2 (PR #9755 → merged `a462ffb`).**
The never-dry stage: the ladder claimed nothing (rungs 1-5 empty), the
picker answered `KICK INKLET 0 weak` — weakestStage's unowned honest gap:
the sim's `bounce` material rode no diorama.

- **Engine fix first (2ceee19):** the contact solver applied `-e·vn·n`
  instead of the full impulse `-(1+e)·vn`, so post-contact normal velocity
  was `vn·(1-e)` — still approaching. NO material ever rebounded; ground,
  ink and the band all stuck. Fixed; `inkletcheck` 67/0 on all six existing
  levels proved the fix safe before the new page landed.
- **The page (22ac668):** THE TRAMPOLINE (VII) — rubber band strung
  down-right over a spike floor; the high shelf feeds the fall; the e=0.85
  rebound arcs the droplet over the pedestal's top level 60px short of the
  lip; three sim-verified slide-catchers (169/175/181px) close it. Budget
  360, slack 191, stars [200,280]. `inkletcheck` 75/0, `--mutate` 86/0
  with the new M4 (strip the band → solver must lose). Fail-proof: reverting
  the restitution fix turns the audit red (`NO recipe wins`), restoring
  turns it green.
- **The look (1977624):** two taut ink-navy strands, anchor pin + cross
  tick at each end, faint tension sheen on the upper strand — the
  two-colour language holds, no new hue. README look page + engine notes +
  honest gaps updated (bounce bullet retired).
- **Browser legs on :5181** (shot.mjs, zero pageerror): band at rest,
  mid-bounce rebound with the settling trail, and the win — WELL FILLED,
  3 stars, INK 191/360. Prod bundle `Inklet-CkIgSuD4.js` carries the page;
  live at https://jalfern.com/retrogames/inklet.
- **Housekeeping:** #9747 closed by the merge, `shipped` label on; polish
  pass filed as **#9757** (closed-shape bodies, band impact shiver, band
  twang, campaign map, level editor).

## The ladder, live at this wrap

Rungs 1-5 were empty at tick and at claim: no steer, no red-main (no open
`red-main` issue), no player `feedback` bug (the open `feedback` polish
passes are QA work items by #2910), no `game-queue`, no open `bug`. Rung 6:
flagship stage spent; weakestStage = INKLET gap 0 — shipped here. The
scout chain is NOT this lane's next job: INKLET's remaining gaps (campaign
map, editor) are now owned by #9757. Next honest pick for any lane:
re-derive with `node scripts/idle-kick.mjs`.

## Worth remembering from this session

- **The restitution formula was the whole bug.** `-e·vn·n` reads like
  restitution and is not: it leaves the droplet approaching at `vn·(1-e)`.
  The trampoline page is what exposed it — a dead material in MAT is a
  smell, not a feature.
- **A down-right band rebounds up-RIGHT.** The normal of a segment points
  toward the droplet side; stringing the band downhill-right is what turns
  a fall into a rightward launch. Up-right stringing sends it up-LEFT.
- **The natural arc must die.** A zero-stroke win would make the cheapest
  recipe cost 0 and the star thresholds meaningless; tune the geometry so
  the arc falls 60px short and the ink closes the stretch.
- **statewrap/statepark shape:** write STATE.md in the MAIN checkout, park
  slot-scoped, commit through `statewrap.mjs` — never stage the shared path
  by hand (#9632).

## Next queued game

Nothing claimed for c; nothing half-built. #9575 stays parked (critic
verdict owns it); the grind-city squad shelf is lane b's director pass.

## Open questions

None filed by lane c today. Link-only (#605):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — the squad's
  gate; the verdict data is on record, the call is Jon's.

## Wrap

- PR #9755 merged `a462ffb` (forge-merge.sh rule-5 chain; mergeclean done —
  remote branch gone, lane detached at origin/main, local branch +
  worktree removed). Dev server on 5181 stopped with scripts/devstop.sh.
- STATE.md written <150 lines; a game merged this session → committed via
  `statewrap.mjs --slot c` after `statepark park c` (#1430).
- Shift notes published: SHIFTREPORT_PUSH=1 (headline "The droplet finally
  bounces — INKLET's trampoline page ships").
- `DEPTH: lane=c work=#9747 peak=179463 compactions=0`
