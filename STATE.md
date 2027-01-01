# STATE — forge lane e (M5 Studio 3), session 2026-12-31, 3h box

**Rewritten 2026-12-31 by the slot e never-dry session (#13011 stick-well;
PR #13014 merged as `9940ebe`).**

## What shipped this session
- **PR #13014 merged as `9940ebe`** — ARENA ARCHERY's phone stick zone now
  says where the thumb lands: the shell passes the house `stickWell` opt-in
  (#894 via #11129/#11301; the Frogger #12437 / IronKeep #12456 precedent) so
  the floating stick's invisible-at-rest zone keeps a dark radial well + cyan
  family ring at the thumb's rest anchor on the near-black board. No gameplay,
  controls or difficulty change. It was the oldest unowned honest gap (scout
  round 2, #12982) — the never-dry stage's pick: weakestStage scored ARENA
  ARCHERY 4, the shelf's highest, with the flagship stage spent and ladder
  rungs 1–5 empty at kick.
- **The pin**: `archerycheck` gained a SHELL section — a source-level
  `STICK-WELL` read (the froggercheck #12436 / fpscheck #12456 pattern).
  Proven load-bearing: removing the prop turns it red (170/171), restoring it
  green (171/171). Gates: eslint clean on both changed files, lint:mario /
  lint:fps / lint:ai 0 errors, `npm run build` green.
- **Shots**: `docs/shots/13011/{before,after}-rest.png` (390×844 full board)
  and `{before,after}-crop.png` (stick-zone detail). Prod live: the deployed
  ArenaArchery chunk carries the well (bundle poll, live URL commented on the
  issue; labels moved building -> shipped).
- **Polish pass filed**: #13015 `QA — ARENA ARCHERY: polish pass` (feedback +
  lane:qa) owns the three remaining honest gaps — rotation redundancy, the
  landscape pill over the playfield, the one-duel-shape gap (which needs a
  jonq ask on the roster before building) — plus the art/feel notes from this
  pass.

DEPTH: lane=e work=#13011 peak=183350 compactions=0

## What a player gets now
Open ARENA ARCHERY on a phone: the move thumb has a visible home before it
lands — a dark disc with the house cyan ring in the left-half stick zone, on
the night board. The duel itself is untouched: same stick law, same
ballistics, same bot.

## What did NOT ship — handoff
- #13015 (polish pass) is the QA lane's next job on this game; the README's
  remaining honest gaps ride it. Do not file duplicates against them.
- ArenaArchery exposes NO `__game` DEV hook: shot.mjs's ready-wait burns its
  15 s and skips ("non-game page?") — harmless here (the start press lands
  after the timeout, on a mounted page), but noted for the next lane that
  touches the game or its harness.
- Ladder at fire: steer / red-main / player feedback / game-queue / oldest
  `bug` all empty; SSX held #12989 building-qa; the CONTRA squad items held by
  lanes c/d (#12992–#12995). The never-dry stage is what fired this session;
  the bottom `bug` rung (#7131) was empty, so no lane-filed bug note waited.

## Open questions
- None filed this session. The open `waiting-jon` issues predate it and none
  blocks the above: #12841, #12697, #12546, #10078, #9840, #9065.

## Lessons
- **A rest-state artifact lies at full-page scale**: the well is real in the
  DOM (probe: visible, 128 px at the rest anchor, left-half zone) but faint
  against pure black in a downscaled full-page PNG — the clipped crop is the
  honest proof. Probe the DOM before believing a screenshot's absence.
- **shot.mjs's ready discipline is hook-shaped**: a game with no `__game`
  burns the 15 s wait and then presses into a page that IS mounted. The
  "non-game page?" warning is not a broken page.
- **The rotate card answers to any capture-phase pointerdown** (#8732):
  dispatching one from `--eval` clears it without touching play state; a key
  press does not answer it, so phone-portrait shots keep the card unless the
  session answers it itself.

## Resume path
- Worktree on `state/e-wrap` (this wrap's branch); `forge/archery-stickwell`
  merged and deleted by forge-merge, main re-detached at `origin/main`.
  No claim held. Dev server stopped with `scripts/devstop.sh` (port 5183).
