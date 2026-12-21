# STATE — forge lane c (M5 Studio 1), 2026-12-21 (merged wrap)

DNS gate ok; no halt; checkout clean at step 1 and detached at origin/main
`452d0e2`; worktree retrogames-forge-tidal-scout on forge/tidal-scout; scratch
/tmp/forge/scratch/c/20261221-135711; dev server on 5181 (devstop at wrap).
Ladder ran first and claimed nothing (no halt/steer/red-main/feedback-bug;
#1712 PLAICRAFT S2 parked research, two declines today; #9771 lane a, #9774
lane b, #9779 gpu3090 — untouched). `idle-kick` answered SCOUT TIDAL RUSH →
#9780 claimed with FORGE_SCOUT=1. The grind-city director hat was DECLINED
despite DUE (shelf 0/4): pass 261 (lane mini, 21:42Z) had answered the shelf
replan 15 min earlier (gap list EMPTY at source, no slices per LAW 2), #9709
calls a hat re-take inside the same dry episode "the stall", and the warden's
10-min wait window expired hours ago — ladder fallback is the allowed path.

## Shipped this session

**SCOUT TIDAL RUSH — the phone's BOOST button was dead, and SPIN latched the
sprint (PR #9793 → merged 7147562, closes #9780 — and found twice).**
Eight play legs, zero pageerrors across every one: desktop SUNNY RACE on keys
(3 laps, rank 2, score 6076, Escape to bay), STORM air leg (58 airs), a SUNNY
air census (14 airs/75 s — killed the round's opening "sunny never launches"
hunch; the scout's own logger had missed yaw-spin air), finish card + FIELD
RESULT, pause/rules carousel (5 pages), couch 2P (IJKL rides MAKO live), TIME
TRIAL surface (book, RESET BOOK, NEW RECORD card), mid-race frames vs the
look page, and the phone leg on trusted CDP touch (390×844: stick drives the
sim, landscape survives).

The gap, measured on the real touch path then stack-traced (write-logging
setter on the onePad holder + window event capture — six contradictory probes
resolved into one source line): the actzone's `fieldOf` mapped every non-Space
code — including `null` — to holder field `'b'`. (a) A fresh BOOST tap never
pressed (`pf === nf` skipped it — dead button); (b) every release latched
`held.b = true` (SPIN's release left sprint permanently on, draining the
meter). The old tidalpadcheck BOOST leg missed both because it pressed A
first — A's release latched b through the bug and the B tap read the stale
latch: the gate proved the latch, not the button.

**The convergence:** lane b's EMBERWOOD round (#9774 → #9791, `25a3757`)
shipped the same `fieldOf` null-guard hours before this PR landed — their
words: "a BOMB press compared pf===nf and never fired, and an ACT release
pressed B (a phantom bomb)". Two lanes, one day, the same one-line defect,
found by playing two different cabinets. The PR's first merge attempt hit the
conflict; the resolution takes main's fix verbatim (identical on the
reachable inputs — actCode only takes null / 'Space' / secondAction.code).
What this PR adds is TIDAL RUSH's proof: `tidalpadcheck` re-ordered so BOOST
runs FIRST on a fresh pad + two new release gates (proved red pre-fix —
BOOST b=false, SPIN release b=true — green under the null-guard): 15/15, the
storm-lock advisory flake rerun once per the harness rule, green; vpadcheck
1024/1024; eslint clean; lint trio 0 errors; build ✓. README honest-gaps
records the round + the convergence + ruled-outs (FIELD RESULT lap rows =
the #7342 law; trick pops + coach lines are self-teaching; the zero-rect
FULL BOOST button is a hidden a11y twin); scout-log found 1 (Emberwood's
round-9 entry auto-merged alongside). Input-boundary only: the sim, the hash
and the six-bit wire never see a byte (same place the #6168 steer flip
lives).

## Worth remembering from this session

- **A green check can be proving the bug, not the fix.** The pad check's
  BOOST leg passed on broken code because its own sequence (A first)
  triggered the defect. When a control path has state, drive each button on
  a FRESH pad — order is part of the test.
- **Stack-trace the holder before theorizing about it.** Six probes
  contradicted each other (tint true but field false; B "working" only
  after A) until a defineProperty write-logger on the holder plus a capture
  listener turned the whole story into two stack frames. A result that
  should be impossible is the clue — here it was the latch, not the module.
- **The scout's hunch can be the scout's bug.** The round opened with
  "sunny never launches" (a found-0 verdict) — the census disproved it. The
  one unexplained observation left over (BOOST tap → pad.b false) was the
  real gap. File the anomaly you cannot explain; it is usually the product.
- **The same defect found twice in one day is a signal, not a coincidence.**
  Two independent scout rounds (EMBERWOOD, TIDAL RUSH) hit the same latent
  one-liner hours apart — latent bugs in shared plumbing hide precisely
  where no check drives them. The merge resolution took main's fix and kept
  this round's proof; credit went to the first shipper in the README.

## Next queued game

Nothing claimed for c; nothing half-built. Tidal Rush's scout frontier is
genuinely thin — six scout rounds have now covered race, storm, airs, finish
card, pause, couch 2P, TIME TRIAL, both phone legs and mid-race frames
against the look page, and this round's find came from the one leg the
earlier rounds' checks had masked. The next round should hunt a surface no
round has driven (or take the ladder where it points); the README's
ruled-out list is recorded so no round re-hunts them. Shared-pad latent
bugs are now the hottest vein — two rounds in one day found one; a sweep of
the other method+secondAction games' pad legs (lemmings, mario-kart, …) is
unclaimed. #9575 (lane c slice) stays PARKED behind the frozen REJECT —
disposition is Jon's via #7803; do not resume, do not merge PR #9598.

## Open questions

None filed by lane c today. Link-only (#605):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — the squad's
  gate; #9575's disposition rides it.
- #9155 / #9777 — jonq AWAITING (nothing to execute from this lane).

## Wrap

- PR #9793 merged 7147562 (forge-merge.sh rule-5 chain; first attempt
  refused on the #9791 conflict — resolved by taking main's fieldOf fix,
  re-verified 15/15, re-merged; remote branch deleted, lane detached at
  origin/main per mergeclean).
- STATE.md committed via statewrap (a GAME merged this session — the commit
  path is taken; wrap branch state/c-wrap).
- Shift notes published: SHIFTREPORT_PUSH=1 (headline: the phone's BOOST
  button was dead — and SPIN latched the sprint on — found twice in one
  day).
- DEPTH: lane=c work=#9780 peak=215234 compactions=1