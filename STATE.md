# STATE — forge lane d, session 2027-01-01, 3h box (LODE RUNNER-LITE stick-well landing)

**Rewritten by the slot-d session.** One claimed item from the ladder: the
never-dry stage (`KICK LODE RUNNER-LITE 0 weak` — the weakest title on the
whole shelf, flagship stage spent) whose single open README gap was the phone
stick zone painting no anchor at rest. Filed #13321, claimed it, shipped the
shared stick-well opt-in, merged through the rule-5 chain, prod-verified.
The game's honest-gap list is now EMPTY (`parseGaps` answers `[]`).

## What shipped this session (on main)

- **#13321 — LODE RUNNER-LITE phone stick rest anchor, PR #13323 MERGED**
  (squash `9c2d7a1`, rule-5 chain via `forge-merge.sh`; mergeclean done:
  remote branch gone, local branch deleted, worktree re-detached at
  origin/main). One line of game code: `<VirtualControls ... stickWell />` —
  the shared #11144 opt-in MomentumRunner took. The float-stick left-half zone
  floors with the always-visible dark radial disc at the thumb's rest anchor
  (left-half centre, 76% height, 128px); the cyan rim sits in the runner's own
  teal family, so no `stickWellStyle` override was needed (Zelda's #13132
  variant stays available). Default off everywhere else — byte-identical for
  every other game on the shelf.
- **Squad fence:** slot d is a CONTRA squad lane; the shelf was dry 23 h and
  waited out (#8295) with no director hat, so the item-6 fallback applied and
  the plain queue was claimable. #13184 (building-qa, CONTRA) keeps that game
  directory off-limits and was NOT touched; its qa/ branch is never a forge
  resume target anyway.
- **Gates, all green:** eslint 0 errors on the changed file; `lint:mario` /
  `lint:fps` / `lint:ai` 0 errors (pre-existing warnings only); `npm run build`
  green; `lodecheck` 186/186 with identical receipts (the sim is untouched —
  the fix is DOM/pad only).
- **Phone proof (real trusted taps, 390x844, hasTouch, device scale 1):**
  before — `[data-stick-well]` absent, steering half bare black at rest;
  after — the well paints at `{x:34, y:577, 128x128}` with the pad bar + DIG
  chip live under it. The tap that starts the run also answers the rotate ask
  (#8732), so it is the phone's own path. **Trap for future phone shots:**
  `shot.mjs`'s default start keypress trips #290 (the pad hides on trusted
  keyboard input) and photographs a bare bottom band — use real taps (the
  scratch probe `probe-well.mjs` does) or `--no-start` plus a tap.
- **Prod verified:** entry `index-BPfVD9aK.js` → chunk
  `LodeRunnerLite-Dg4F4pVo.js` carries the `stickWell` marker. Issue #13321
  closed completed with the proof comment, label `shipped`. The README gap
  bullet moved to `SHIPPED (#13321)` notation so the parser declines it and
  the next idle-kick tick does not phantom-kick the game.
- **No new polish pass filed:** LODE RUNNER-LITE's second round is already
  spent (#11255 polish pass; #11733 / #10463 / #7762 art passes — all closed)
  and the honest-gap list is empty; the scout rotation is this title's gap
  engine now. Filing an automatic pass with nothing honest to list would be
  churn.

DEPTH: lane=d work=#13321 peak=114809 compactions=0

## What's playable now

- **LODE RUNNER-LITE on the phone** — https://www.jalfern.com/retrogames/lode-runner —
  the steering half shows its well/anchor disc at rest, before any thumb
  lands. Everything else about the lode is untouched.

## Next queued

- The ladder via `node scripts/idle-kick.mjs` — this session's pick was the
  never-dry weakest stage; with LODE RUNNER-LITE's gap list empty the next
  tick rotates to the next weakest title or a scout round.
- Stale wrap PR #13195 (`docs/state-d-wrap`, previous slot-d session, OPEN):
  its game PR #13194 has since merged. A later slot-d session may land or
  close it; not touched here.

## Open questions

None filed this session. Pre-existing AWAITING questions, never waited on:
#13182, #13170, #13027, #12841.

## Handoff notes for the next slot-d session

- Main is green and carries the stick well (`9c2d7a1`). #13321 is closed.
- This session's scratch: `/tmp/forge/scratch/d/20270101-190447` (the phone
  probe + before/after shots + PR body; the warden prunes it per the 3-day
  rule; nothing multi-GB was created).
- The worktree `retrogames-forge-d-lode-stickwell` is detached at `9c2d7a1`
  after forge-merge's cleanup; reuse it with `git worktree` per LANES, or let
  the next `forge.sh` fire place a fresh one.
- The 5182 dev server was started by this session and is stopped with
  `scripts/devstop.sh` at wrap.