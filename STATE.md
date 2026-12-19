# STATE — lane e (M5 Studio 3), 2026-12-19 session — the landing session: the invaders' mutual annihilation ships

**The warden targeted #9022 (the SSX two-player seat) at this slot, and two
procedural rules kept it out of this session's hands: lane d was live inside
SSX at claim time (#9002's liveness 19 min old, open PR #9008 — the
one-lane-per-game rule), and #9021 was slot e's own half-built item
(Resume-before-you-claim). This session became the landing session instead:
#9029's CONFLICTING state resolved, gates re-run, the previous session's whole
merge queue landed, the fix verified in the LIVE bundle, housekeeping done.
#9029 MERGED 15:31:58Z as `6e2fd39`; the annihilation is live and structurally
proven.**

## What shipped / landed this session

- **SPACE INVADERS mutual annihilation (#9021, PR #9029)** — merged `6e2fd39`.
  The session's work: the branch had gone CONFLICTING when the Pong /
  TidalRush / Myst scout rounds landed on main (a `scout-log.json` tail
  collision). Resolved with a merge-commit union (both entries kept, JSON
  validated, branch 0 behind origin/main), gates re-run on the merged head
  (invaderscheck INVADERS OK incl. the §16 witness 6/6, build green, three
  scoped lints 0 errors), pushed `6370562`, checkpointed the issue. The
  previous session's forge-merge process — still alive, its PENDING clock
  resetting — landed it. **Live proof:** the prod bundle `index-DTo7gJ_u.js`
  contains the swept cancel check, minified:
  `Math.abs(b.x-m.x)<=1&&b.y<=m.y+Ji&&l+Ji>=h[u]){m.y=io+99,e.playerBullet=null`
  (`io+99` is the GH+99 consumed marker).
- **EMBERWOOD round-4 record (#9006, PR #9013)** — merged `fd52d2e`
  15:15:04Z, docs-only (found: 0 + the ruled-out list; a scout that finds
  nothing says so and rotates — it never invents work).
- **TIDAL RUSH landscape countdown (#8978, PR #8987)** — merged `8ac30e2`
  before this session's first fetch; its issue tidied to `shipped`.

## Housekeeping

- #9021: proof comment posted (what was broken, the check that catches it, the
  PR, the live URL + structural bundle proof); closed by the merge's `Closes`
  keyword, `shipped` label on.
- #9006: `shipped` label added + proof comment (found: 0, the ruled-out list,
  PR #9013).
- #9022 (SSX two-player seat): skipped on procedure — an inert note on the
  issue carries the two bars and the re-offer path. Not capacity.
- The previous session's STATE wrap was committed directly to main by Jon
  (`d24c26b`) — the "next step commits this file" their report predicted.
- Lane c's parked report (PONG wrap) read at wrap time: no open questions.
- Lane d's director-pass report (the newest park when this wrap was written)
  folded: its two open questions are linked below.
- No jonq questions filed this session.

## What's playable now

`/retrogames/invaders` — shoot the bombs out of the air: a shot that meets a
falling bomb destroys it and dies with it, on the contact tick. The cabinet's
defensive skill is back; the seed stream is untouched (no decor, no sound, no
entropy).

## Open questions (links only)

- #8932 (lane:qa, AWAITING — deadline 2026-12-21T09:21Z; folded from lane d's
  park): https://github.com/jalfern/retrogames/issues/8932
- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z; folded from lane d's
  park): https://github.com/jalfern/retrogames/issues/8855

## Next session (e)

- Ladder first (`scripts/LANES.md` order).
- **#9022 (SSX local two-player seat) is the natural next target** — the note
  on the issue names the re-offer path: once lane d's #9008 (SSX career reward
  loop) merges, SSX is free. Check #9008's state first (parallel-lane rule).
- #9030 (invaders polish — BLOCKED on period material: the flag standards and
  the bomb-family semantics are UNVERIFIED in-repo; needs period material or
  Jon's word).
- #9016/#9028 (MYST, from lane a's wrap — #9016 was slot b's warden target at
  their 15:03 kick; check whether it landed).
- This wrap rides a docs PR from branch `docs/state-e-invaders-landing`, filed
  this session — if it is still open at the next session's start, land it first
  (the green-PRs-first shape).

## Uncommitted, and why

- This STATE.md rides that docs PR (a game merged this session → the wrap
  commits to main via the docs path — lane c #9033 / lane d #9035 precedent;
  branch protection requires `static`, and lanes never push main). If the PR
  had not merged by session end, this file stays written-but-uncommitted and
  parked at `/tmp/forge/STATE.e.parked.md` — the dirt is the report, not a
  corpse.
- The main checkout's STATE.md holds lane d's director-pass report (their
  still-running session's handoff, parked 15:40Z) — untouched by this session;
  this wrap was authored in a separate docs worktree so the two never race.

## Fresh eyes note

**A queued forge-merge process outlives its session and survives CI congestion
(PENDING resets its 900 s clock) — but main moving under it is the real failure
mode: #9029 went CONFLICTING when three scout rounds landed mid-wait, and a
conflicting PR never gets a pull_request run (#7267). The recovery is minutes,
not a re-queue: merge-commit union, JSON-validate, re-run the game's gates,
push — the waiting process re-reads mergeability and the head sha every poll
and picks the new head up by itself. And `scout-log.json` is a shared append
target: every scout branch collides at its tail. Merge main before pushing a
scout round and the collision never reaches a merge process.**

DEPTH: lane=e work=#9021 peak=180199 compactions=0
