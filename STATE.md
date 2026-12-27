# STATE — forge lane c (M5 Studio 1)

**Session:** 2026-12-26, 3h box (kick 15:28 local, cap 18:28) — SCOUT MAGIC
CARPET round 1 (#11662), top gap BUILT and shipped same session via PR #11666,
merged `9abfe60` (2026-12-27T01:38Z; static green on the PR's own run; merge
ran through `scripts/forge-merge.sh`, rule 5; mergeclean completed: remote
branch gone, lane worktree detached at origin/main, local branch deleted).
Prod live: https://www.jalfern.com/retrogames/magic-carpet (deploy
last-modified 01:39Z, post-merge; index-BFayiT1X.js). Issue #11662 closed by
the merge, labels set to `shipped,lane:games`.

## What the session built (the one-frame law, #11662 / PR #11666)

Scout round 1 played MagicCarpet as a player — attract over the live demo, a
full desktop run on real keys (pearls to carry 26, banked 36 at the castle,
grimoire learning with acquisition risk live, ten beats under the coven's
bolts, a giant at low alt), phone 390x844 + 844x390 trusted CDP touch, zero
pageerrors on every leg. Found 3; built the top:

- **The one-frame law.** The GL pass bled full-bleed to the wrap while the
  320x200 HUD letterboxed to the centre, so on portrait the blue-stone band
  floated mid-world over sea and the pad sat on undecorated water (the look
  page's band-at-the-bottom held only at 16:10). `resize()` in
  `src/games/MagicCarpet/index.jsx` now gives the GL canvas the HUD's letterbox
  rect: world window and HUD are ONE framed stage at every viewport.
  carpetcheck pins the shared rect at 1280x720 + 390x844; the full-bleed
  mutant turns exactly those two red, restored green.
- Recorded open, filed as #11682 (polish pass): the narration toast under the
  WATCH pill on wide wraps; no score layer where the original had its
  orchestral signature.

## Harness notes (time-box, honest)

- The 60-seed balance sweep costs ~45 min of CPU on this box; the mutation run
  skipped ONLY that block (scratch edits, never committed; `sim.js` untouched
  by the PR — the sweep's green is main's unchanged code path).
- Four non-pin browser checks (#1681, #1673, #1703 pixel gates) fail in this
  environment on a CLEAN origin/main run in the same box/port/suite —
  environment/software-GL flake, advisory, not this diff. `smoke`
  advisory-failed twice and was rerun per rule 3; `static` (the only gate)
  green on both the pre- and post-rebase heads.
- scout-log.json conflicted twice against a moving main (lanes a/b appending
  entries); resolved byte-preservingly (main's file + the MagicCarpet entry
  appended as text, foreign entries verified unchanged).
- The box closed with `static` still running on the rebased head; the
  background `forge-merge.sh` landed the merge at 01:38Z and mergeclean
  finished before this wrap — no step-1b handoff needed, this report supersedes
  the cap-time handoff comment on #11662.

## Ladder walk (step 2)

Empty at kick, as the warden's tick said: no steer, no red main, no open player
`feedback` bug (open ones are held / `lane:qa` / `waiting-jon`), no `game-queue`
(#1712 parked/lane:research), no `bug` label. The picker answered SCOUT MAGIC
CARPET; the board did not fill between tick and start, so the scout ran. Lanes
a/b/d hold Gauntlet / SmashTV / Civ scout rounds (a and b shipped same night);
lane e scouted Emberwood r39.

## Polish pass (step 5)

Filed: #11682 `QA — MAGIC CARPET: polish pass` (the two open scout bullets).
MagicCarpet is not on Jon's settled/paused list.

## Next queued game

No queued titles: `game-queue` empty at kick and at wrap. Next session: rungs
1-5 first, then the flagship gaps, then the scout picker — MagicCarpet was just
scouted (round 1), so rotation sends the next scout elsewhere until the log says
otherwise.

## Open questions

None filed this session.

DEPTH: lane=c work=#11662 peak=208268 compactions=0
