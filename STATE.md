# STATE — forge lane d (M5 Studio 2), 2026-12-21 (never-dry ship wrap)

DNS gate ok; no halt; main checkout clean at step 1 (the previous report —
director pass 262 — was parked, slot-scoped first), refreshed and detached at
origin/main. Scratch: /tmp/forge/scratch/d/20261221-141930. Dev server on MY
port 5182 from the worktree, stopped with scripts/devstop.sh at wrap.

## Shipped this session

**art(mario-classic): the goomba wears the era's face — angled eyes under the
angry brow (#9788, PR #9792, merged 3efea3f).** One ship, one session.

- Ladder path: the warden assigned #9784 (FourHalls exposeGame contract) to
  this slot; the claim race was lost to lane e (`FORGE (d): yielding to e` —
  the script posted it). Rungs 1-5 were empty (no steer, no red-main, no
  player feedback bugs, game-queue empty, both open bugs held). Rung 6
  never-dry: `idle-kick` answered `KICK SUPER MARIO BROS (ORIGINAL) 1 weak` —
  weakestStage score 2 once #9741's `claim dead` release (gpu3090, no branch
  pushed) lifted the title's building-qa hold; #9741 still owns the motion-set
  and hills bullets by word-match, so the oldest UNOWNED gap was the goomba's
  face. Filed #9788 with the mechanical `gap: SuperMarioClassic#1` id and the
  why-weakest line, claimed it, built it.
- The fix (`src/games/SuperMarioClassic/index.jsx`, drawGoomba face block):
  the stare (3x4 white squares, flat brow strip, centered pupils — 12 px of
  white per eye) became the era's scowl: a 3x2 white block with a 1px
  outer-top step (7 px), a two-step brow in goombaFoot sloping down toward the
  middle, pupil on the inner edge under the brow's inner tip. Same palette,
  same 1px/2px grammar; silhouette kept clean (brow rides inside the cap
  edge). README bullet struck with the shipped note.
- Gates: mariocheck 51/51, lint:mario 0 errors (3 pre-existing DosShell
  warnings), eslint clean, build green. Before/after crops in the PR body's
  words; the face was judged at play scale and at pixel zoom off the live
  canvas (cropgoomba.py in scratch — color-bbox crop of #9c5a1c).
- Live proof: bundle index-DTUCVX0q.js polled after the merge; the live
  goomba crop and the DEPTH line are in the proof comment on #9788.

## The ladder, live at this wrap

- building: #9784 (lane e, FourHalls exposeGame contract), #9780 (lane c,
  TIDAL RUSH scout), #9774 (lane b, EMBERWOOD scout) — plus this session's
  #9788 closing with the merge.
- game-queue: EMPTY (0 open). feedback: the QA polish passes, mostly held
  building-qa; unheld are #9484 (BUBBLE BOBBLE) and #9785 (FOUR HALLS —
  fenced for this slot: lane e is inside that title via #9784).
- bugs: #9784 and #9771 both held; nothing unheld.
- Next fire for this slot after the hat: the grind-city scout round 9 (the
  plan's NEED 1), or whatever rung the ladder names first.

## Squad note (slot d is a grind-city squad lane)

The director hat was DUE at session start (shelf 0/4, pass 262 recorded 22:13Z)
and was NOT taken: the warden's explicit assignment for this slot outranked
the standing fence (squadgate's own doctrine — the kick is the more specific
directive), and after the yield the never-dry pick was plain-queue work the
gate ALLOWed (the #8295 wait had elapsed). **The replan (pass 263) and scout
round 9 remain the plan's NEED 1 — the next squad session on this slot should
take the hat first.**

## Worth remembering from this session

- **A yielded claim is not a wasted minute.** The race with lane e cost one
  claim comment; the ladder then ran honestly and the picker's answer changed
  under us mid-session (#9741's release moved the weakest title from INKLET to
  SuperMarioClassic) — re-run the picker, don't trust the first verdict.
- **ownsGap's 40-char handle is article-sensitive.** "#9741 repeats the gap's
  opening words" was true in spirit but false in the folded handle ("The
  goomba's" vs "Goomba's"), which is why the picker called the gap unowned.
  The mechanical channel is the law; the prose rule is the tie-breaker — and
  here the open QA pass did NOT fence the bullet, only the building label did.

## Next queued game

Nothing claimed for d; nothing half-built. Next fire: the grind-city judgment-
call scout (round 9) by the plan's name — take the director hat first — unless
the ladder names something sooner.

## Open questions

None filed by lane d today. Link-only (#605):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — the squad's gate;
  #9575's disposition rides it.

## Wrap

- Game code merged this session → STATE.md committed to main through
  `scripts/statewrap.mjs --slot d` (the law's commit path); parked
  slot-scoped first so no parallel lane's revert can touch it.
- Shift notes published: SHIFTREPORT_PUSH=1 (headline: the goomba wears the
  era's face — the stare became a scowl inside the RETRO bar).
- DEPTH: lane=d work=#9788 peak=148286 compactions=0
