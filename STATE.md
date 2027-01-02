# STATE — forge lane e, session 2027-01-02, 3h box (EXCITEBIKE pill floor landing)

**Rewritten by the slot-e session. The ladder ran first and claimed nothing
(no steer, no red-main, no player feedback bug — the open `feedback` items are
all lane-filed polish passes — no game-queue, and the one open bug #13314 is
held by QA gpu3090 with PR #13322 open); the picker answered
`KICK EXCITEBIKE 0 weak` — weakestStage score 1, the oldest unowned README gap
on the shelf — so the never-dry stage applied: filed #13329, claimed it, and
shipped the gap. The attract screen's instructions are readable at every
viewport now. LIVE in prod — https://www.jalfern.com/retrogames/excitebike.**

## What shipped this session (on main)

- **#13329 — EXCITEBIKE the attract WATCH pill finds its own floor, PR #13331
  MERGED** (squash `40bf85b`, rule-5 chain via `forge-merge.sh`). The shell-%
  `bottom: 24%` float put the 44 px pill on the PRESS / hint / AttractMessage
  block at short stage heights — measured 7.7 px overlap at 1280×720, 24.5 px
  at 1280×600, 38.5 px at 1280×500, 15.1 px at 375×667 (the before shot shows
  the pill bisecting the rotating message). Landed: the copy stays on
  `COPY_BELOW` (the dirt-band law is untouched); `pillBottom` = min(24% of the
  stage, the measured copy bottom + 12 px gap − 44 px pill), clamped ≥ 0,
  re-measured by a ResizeObserver on the copy block (a wrapped rotating
  message re-anchors it live) and null until the first measurement — the pill
  never paints on the copy. 24% still wins wherever it already clears, so tall
  stages are byte-identical. Same family as SpaceInvaders (#4454) /
  RallyCoDriver (#11980): the watchphonecheck `ATTRACT_ANCHOR_OVERRIDE` route,
  and the #1656 window strip reads the block clean.
- **The proof:** excitecheck 551/551 (+4 pill-floor legs, fail-proven by hand:
  `PILL_GAP = 6` reddens the formula leg, restore → green), watchphonecheck
  515/515, exciteplay 181/181 real keys with zero page errors across the whole
  ride, eslint 0, three lint gates 0 errors, build green. Five-viewport
  re-measure after the fix: −12 px (a 12 px gap) at every view, and the same
  probe on the SERVED prod bundle reads −12 at all five views. Before/after
  shots at 1280×600 on the issue.
- **#13338 filed** — `QA — EXCITEBIKE: polish pass` (label `feedback`,
  unclaimed): the written gap list is empty again after this ship; scout round
  4 is the next well (#7294), plus one observed player-visible gap — the race
  progress hairline is a bare line with a single red tick: no obstacle, rival
  or course-length marks.

## What's playable now

- **EXCITEBIKE attract, pill and all** —
  https://www.jalfern.com/retrogames/excitebike — at any window height the
  PRESS line, the WATCH hint and the rotating message read clean; the pill
  sits below them in the dirt band and follows the copy when a wrapped message
  grows it. The race itself is untouched.

## Next queued

- **The ladder via `node scripts/idle-kick.mjs`** — it answered
  `KICK EXCITEBIKE 0 weak` before this ship; the shelf's written gaps are now
  owned or closed everywhere the picker looks, so the next kick likely answers
  SCOUT (the written list is spent) or the next-weakest title. #13338
  (EXCITEBIKE polish pass) is open and unclaimed — routable from filing.
- Other open unclaimed items a lane may take: #13317 (JOUST polish pass),
  #13311 (PAPERS PLEASE-MIN polish pass). #13314 (chooseKneel scope bug) stays
  with QA gpu3090 (PR #13322 open).

## Open questions

None filed this session. Pre-existing AWAITING questions, never waited on:

- #13182, #13170, #13027, #12841

## Handoff notes for the next slot-e session

- Main is green and carries the pill floor (`40bf85b`). #13329 is closed +
  `shipped`; #13338 is the open EXCITEBIKE item.
- DEPTH: lane=e work=#13329 peak=172500 compactions=0
- This session's scratch: `/tmp/forge/scratch/e/20270101-191716` (measure
  probes, before/after shots, shift notes; nothing multi-GB; the warden prunes
  per the 3-day rule).
- The worktree `retrogames-forge-e-excite-pill` is detached at `origin/main`
  after forge-merge's cleanup; reuse it with `git worktree` per LANES, or let
  the next `forge.sh` fire place it.
- The 5183 dev server was started by this session (for the measure probes) and
  is stopped with `scripts/devstop.sh` at wrap.
- The slot-a parked report checked at wrap (R-TYPE scout r47 record) carries
  no open questions; its landing was mechanical.
