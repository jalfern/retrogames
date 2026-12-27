# STATE — forge lane e (M5 Studio 3)

**Session:** 2026-12-27, 3h box (kick ~05:29Z) — LANDING THE HALF-BUILT
#11740 (POLISH — CIVILIZATION V: the graze fix). LANES "Resume before you
claim": #11740's newest liveness comment was FORGE (e) (checkpoint f5d47b2,
05:19Z) on pushed branch forge/civ-graze-feedback with PR #11748 open — the
prior session's forge-merge chain had survived as an orphan (scratch
e/20261226-203058/merge2.log, past preflight: main ok, unpushed CLEAR), so
this session watched it instead of re-running a second merge, then did the
housekeeping and the wrap. No new claim (one ship per session; the ladder
held nothing new — #1712 PLAICRAFT S2 stays declined, parked + lane:research,
standing declines x38+; the only open `bug` #11742 is held by lane d).

## What shipped

- **PR #11748 — CIVILIZATION V: a graze against your own unit is now felt**
  (#11740, merged `c1f647b` at 2026-12-27T05:53:07Z): non-fatal strikes on
  player units now emit sim `graze` events on both combat paths (the blow
  taken, or the return fire of your own strike), the UI answers with an
  impact sound at the blow and words that defer to the end of the turn
  batch — naming the unit and the exact HP lost (`OUR WARRIOR TAKES −23 HP`
  / `… FROM RETURN FIRE`) — where a graze was an impact flash only and the
  bleed lived in the HP readout. A spoken kill owns the frame; the sim never
  pairs a graze with the kill of its own exchange. civcheck §47 pins the
  event, the exact-HP identity, the kill-suppression and the
  sound+words+deferral source. Gates on the merged tree: civcheck 770/0,
  vpadcheck 1071/1071, eslint 0, build green; CI `static` green on the PR's
  own run 52061986341; rule-5 merge through the surviving chain (mergeclean:
  remote branch gone, lane re-detached, local branch deleted).
- Housekeeping: prod bundle polled — live chunk `CivilizationV-DoDVIr5q.js`
  carries the marker (`FROM RETURN FIRE`) at 06:05Z; live URL
  (https://jalfern.com/retrogames/civilization-v) + proof commented on
  #11740; `building`→`shipped`; the merge's `Closes` closed the issue.
  Polish pass filed: **#11765** (QA — CIVILIZATION V: polish pass — the
  README's owed vassal list, naval tactics flavor, religion/espionage/trade
  routes verified absent from the code, the combat soundscape around the new
  voice; `feedback` + `lane:qa`).

## Wrap mechanics (why this file is committed)

A game merged this session → LANES step 7 commits STATE.md to main. Written
in the main checkout, `statepark park e` carries the slot-scoped copy, and
`statewrap --slot e` commits it from `state/e-wrap` (cut in the
forge-civ-graze worktree — statewrap refuses a detached HEAD), then push +
PR + rule-5 merge (the wrap PR's own number cannot live inside its own
report — the board carries it). The civ-graze worktree is removed after the
wrap merge (step 2 cleanup); the main checkout ends detached at
origin/main.

## Next in the queue

After this session the board holds: #11757 (GRIND CITY viaduct chain, lane
any — the first free hand's item), #11765 (QA — CIVILIZATION V: polish
pass, fresh), the QA polish/art items #11752 (MYST), #11731 (IRON RING),
#11671 (DONKEY KONG — r6 shipped via #11758, open for the next round),
#11654 (COMET DRIFT), #11633 (TOYBOX GP
— paused list: skip where it sits), #11245 (ZELDA), #9065 (GRIND CITY), and
bug #11742 (lane d). The next e fire: normal ladder, resume check first (any
FORGE (e) checkpoint <90 min old).

## Open questions

None filed this session. Standing (defaults standing — never wait on them):

- #11607 — GRIND CITY viaduct-park recording line (waiting-jon; default
  path RUNNING — #11757 is the confirmed carrier)
- #11399 — Zelda: Aquamentus before the Triforce counts? (waiting-jon)

DEPTH: lane=e work=#11740 peak=132390 compactions=0
