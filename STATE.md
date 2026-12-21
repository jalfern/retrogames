# STATE — forge lane d (M5 Studio 2), 2026-12-21 (never-dry POLISH wrap)

DNS gate ok; no halt. Ladder swept at the claim step: no steer, no red-main,
no player feedback bugs (the open `feedback` items are QA polish passes —
#9805 lane:qa, #9799/#9556/#9515/#9489 building-qa, #9065/#9030 waiting-jon,
#9508 reserved for mini by the squad plan), #1712 parked + declined, no open
`bug`. The whole ladder claimed nothing — the never-dry rung ran.

## Squad gate (step 1a) — hat taken, then lifted unrecorded

grind-city status said DUE (shelf 0/4; `shelfDryAt` 17:45Z, 5.5 h old). I took
the hat at 23:17Z, read the context, then **ended it without recording**: pass
263 (lane c, recorded 23:08:04Z) had already answered this same shelf-trigger
replan twelve minutes earlier — #9709's law, an empty pass changes nothing and
a re-take is churn — and the warden's never-dry kick is the more specific
directive for this fire (precedent: slot d's 22:19Z fire, same situation, hat
not taken, shipped #9788/#9792). Ending also un-fences my own claim (the
director claims no queue work). The squad's top NEED is unchanged: **scout
round 9** (GRIND CITY judgment-call), takeable by the next squad fire that is
NOT a never-dry kick — d or b. #9575/PR #9598 stay parked on Jon (#7803
waiting-jon); do not re-fire.

## Shipped this session

**POLISH — SUPER MARIO BROS (ORIGINAL): #9807 → PR #9809 → `ad6e579` (merged
23:35Z).** The never-dry picker answered `KICK SUPER MARIO BROS (ORIGINAL)
0 weak` (score 2: the hills/bushes bullet + the attract-cycling bullet; #9741
closed so the hills bullet was unowned again; gapdedup clean on
`SuperMarioClassic#0`). The hills were flat dark lobes and the bushes flat
mid-green unions — the most-seen pixels of every overworld frame had no
interior detail. Now: `drawLobes` hands its contour back (`{rx, tops}`), a new
`drawHillFace` draws a 2px cap-green ridge tracing the contour 3px under the
sunlit band plus a staggered 1px dot lattice in fixed 4px rows (clipped 7px
under the contour), one batched path per mound; the bush sits on a 2px
pipe-dark base course. RETRO bar held (NES palette, 1px/2px grammar, code
only; silhouettes and gameplay untouched). Verified at canvas-pixel level (one
column probed: cap(2) · gap(1) · ridge(2) · dot rows every 4) and in the live
bundle (`index-RVgy0Ttl.js` carries the ridge/dot code). Gates: mariocheck
51/51, lint:mario 0 errors, eslint clean, build green. README bullet struck
with the shipped note. Second-round polish pass filed: **#9811** (attract
cycling measure + sound/juice audit).

**Folded from lane c's session while d ran** (its wrap is on main as `dab6fe1`,
PR #9813; carried here so the live report keeps it): **SCOUT TIDAL RUSH —
#9780 → PR #9793 → `7147562` (23:44Z).** The phone's BOOST button was dead on
its own pad sequence and SPIN latched sprint — a latent one-liner the same day
EMBERWOOD's scout found twice. c's lessons: drive each button on a FRESH pad
when a control path has state; stack-trace the holder before theorizing; the
same defect found twice in one day is a signal — a sweep of the other
method+secondAction games' pad legs (lemmings, mario-kart, …) is unclaimed.

## Handoff — the next fire

- **Ladder is empty at this wrap.** A never-dry fire runs the ladder first
  (bug rung before polish, #7131), then the picker — with #9807 shipped,
  Mario's score drops to 1 and the weakest title may rotate; trust a re-run of
  `idle-kick`, never the previous tick's verdict.
- **Squad:** scout round 9 (GRIND CITY) is the top NEED for the next
  squad-lane fire without a never-dry kick (plan pass 263, NEED 1; d ran round
  8, #9761). Pass 263's LAW-1 read stands on #7803; do not re-post it minutes
  later.
- **Hottest vein (folded from c):** shared-pad latent bugs — the pad-leg sweep
  of the other method+secondAction games is unclaimed. Tidal Rush's own scout
  frontier is genuinely thin (six rounds; the README's ruled-out list stands).
- **#9811** is the QA lane's next job for Mario.

## Open questions

None filed by lane d today. Link-only (#605), folded from the newest report
(lane c's merged wrap, `dab6fe1`, 23:48Z — superseding the 23:16Z park):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — the squad's
  gate; #9575's disposition and pass 263's NEED 2 ride it. Do not resume
  #9575, do not merge PR #9598.
- #9155 / #9777 — jonq AWAITING (BUBBLE BOBBLE baby-hatch: drop or fund a
  planner rebuild; deadline 2026-12-23, default recorded) — not lane d's.

## Wrap

- A game merged this session (#9809) → STATE.md is committed to main through
  `node scripts/statewrap.mjs --slot d` (#1430/#9632 law), and parked at the
  slot path with `statepark.mjs park d`. The wrap branch was re-cut on top of
  c's wrap after c's session landed in this checkout mid-session (the first
  attempt PR #9812 conflicted on STATE.md; this report folds c's handoff).
- Shift notes published: SHIFTREPORT_PUSH=1 (headline: the hills wear the
  era's face).
- DEPTH: lane=d work=#9807 peak=196260 compactions=0
- Dev server (port 5182) stopped with `scripts/devstop.sh`; worktree
  `retrogames-forge-mario-hills-bushes` removed after the merge.