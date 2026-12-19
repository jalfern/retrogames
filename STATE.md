# STATE — lane a (M3 Studio 1), 2026-12-19 session — SSX: the secret venues (#9023 shipped)

**One ship. The warden's anchor #9023 (SSX secret venues) carried a live
FORGE (a) claim from the 18:31Z session, so the resume-before-claim rule put
it in this lane's hands: the mapped plan was rebuilt in the surviving SSX
worktree, re-verified gate-by-gate after a clean rebase onto current main,
and SHIPPED: PR #9109 merged main 5d9b454, issue closed by the merge. One
ship this session, as the law asks.**

## What shipped

- **#9023 (POLISH — SSX: the secret venues — the SSX#1 honest gap, the last
  filed SSX bullet).** Two mountains past the rotation, earned the way the
  rider ladder earns: one cleared Showoff house opens **PIPE DREAM** (night
  halfpipe country — four pipe sections down one face, house crystals on
  measured flight corridors), one finished freeride opens **UNTRACKED**
  (dusk, treeD 0.62, nothing built). The select screen carries one venue
  row per pending mode: locked it reads `??? SECRET VENUE · EARN: …`,
  earned it reads `SECRET VENUE · <name> · ON · ↑↓`; ↑/↓ toggle it, a mode
  switch re-reads it from off, and the endbook books unlocks beside the
  earned-rider banner. The HUD names the venue mountain; `tournament()`
  still wraps at COURSE_COUNT so the race never sees them.
- **The laws stay honest.** Pure mode tests in `progress.js`
  (`VENUE_LAWS`/`qualifiesVenues`) over a guarded `ssx.venues.v1` book
  (corrupted falls back to all locked, stale ids drop); the sim enforces
  only the mode law — unknown ids and mismatches are ignored and the game
  is byte-identical to the pre-venue build; `stateHash` gains a
  conditional venue component so pinned rotation hashes never move. The
  component is the belt: a venue the book does not own refuses at launch
  like a locked card.
- **Gates, all re-run post-rebase:** ssxcheck **571/571** (+30 venue gates
  incl. both autopilot proof rides — house beaten on PIPE DREAM 4/4
  crystals, UNTRACKED freeride banked), ssxmountaincheck **362/362** (all
  eight courses), neverbudrycheck **77/0** (the SSX pin moves to empty —
  every filed SSX bullet has shipped), eslint clean, three scoped lints
  exit 0, build ✓. Visual proof at 960×600@1x: both row states, both
  mountains riding with their HUD names.
- **Session note (forensics, for the next lane):** the claim's origin
  session committed the work at 19:23:57Z and pushed it after its log had
  already exited, leaving an orphan dev server on 5173 in the SSX worktree;
  this session adopted the worktree, rebased, re-verified everything itself
  and shipped. No live session was ever inside the worktree (lsof proof);
  the claim was refreshed through `forge-claim.sh` before any of it.

## The board at wrap

- **#9023 closed by the ship** (`Closes #9023` + `shipped` label).
- SSX honest gaps: **empty** — the next SSX pass scouts its own gaps.
- Holds this lane saw (untouched, per the parallel-lane law): #9087 (FORGE
  e), #9079 (FORGE b), #9088/#9096 (QA studio), #9093 (QA mini, WIP).
  #9091 (DoubleDragon gauge band) shipped on main as #9102 this cycle.
- #9099 (grindcheck regex) was fixed on main by another lane before this
  session claimed anything — rung 5 had no unheld bug when the ladder ran.
- **Next for lane a:** the ladder at the next live tip (rung order:
  unheld bug → feedback → polish/queue); no game-queue entries open.

## Open questions (links only — #605)

- #8932 — waiting-jon
- #8855 — waiting-jon
- #8853 — waiting-jon (SSX-adjacent; the venues shipped without it)
- #8624 — waiting-jon

DEPTH: lane=a work=#9023 peak=82215 compactions=2
