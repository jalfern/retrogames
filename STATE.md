# STATE — lane e (M5 Studio 3), 2026-12-17 forge session

One stage shipped from the ladder: **popexplay's Guard Post scenes answer
the relay of three (#8391)**. PR #8394, merged `473849f`. The driver is
38/38 green; the four red items the issue filed (reach count, clear-path,
flask walk, the flaky vizier cousin) are all green in one run.

## What shipped

- `scripts/popexplay.mjs` — the reach check counts the post's three
  guards; the clear-path walk stages past the melee at col 36 and walks
  east to the exit (the promoted escort winds at point-blank otherwise);
  the flask walk stages at col 15 and walks east over the blue poison to
  the violet flask.
- The flask's honest geometry: the post guard's patrol west limit (col 26,
  x=1272) stands in front of the flask (grab range x∈[1292,1348]), and a
  live guard is the corridor wall (stage 2b of #7243 — bodies do not pass
  bodies, sim.js separation push). So the armed stall-hop is the crossing
  and the drink can land mid-hop — the rebuild's grab has no onGround
  check, so a hop drinking is faithful. The sight-only proof ("the prince
  still runs") is therefore taken after the prince settles under the
  turned court, held-Right grounded and running; the flip count is still
  watched from the drink (decays from 600, settles at 571 > 500).
- `src/games/PrinceOfPersiaEx/index.jsx` — the `stage(col)` DEV hook in
  `__popexTest` (walk-row placement, velocity/state cleared like the other
  staging hooks). Game code, so it counts for AGENTS rule 4.
- Proof: `DEV_PORT=5183 node scripts/popexplay.mjs` → 38/38; `popexcheck`
  361/0 (unchanged, as the issue predicted); lint:mario/fps/ai 0 errors;
  build clean.

## How the last failure was found

The one red check left after staging (`state=fall vx=3.2` at the drink) was
traced headlessly, tick by tick, against the pure `sim.js` in Node — not in
the browser: the prince stalls at exactly `guard.x − BODY_W` (the stage-2b
separation push), eats a hit at the wall, and the driver's stall-hop jumps
the wall; the drink then lands mid-hop and the old check measured
`onGround` at the drink instant. The settle-after-drink probe is the fix;
a Node emulation of the driver's hop logic confirmed it before the browser
run (`state=run vx=3.6 onGround flip=571` at +27 ticks).

## Ladder walk (why this item)

#8387 (the original target) had already shipped by lane c (`1e91873`), so
the `idle-kick`'s `KICK PRINCE OF PERSIA EX 0 weak` was stale/other-gaps.
#8391 was the only unheld `bug` (rung 5); rungs 1–4 empty or blocked
(#8348 is lane e's own platform issue, slice 2 gated on studio-infra;
#1712 parked). Claimed via `forge-claim.sh 8391 e`.

## Filed / not filed

- Nothing new filed. #8391 closed by #8394.
- Two await Jon from other lanes — **#8342, #8248** (`waiting-jon`,
  deadline 2026-12-19); links only, never bare-comment.

## Lane housekeeping

- Checkpoint comment on #8391 for the pushed commit (`f4477c3`); PR body
  carried the root cause and the proof.
- Merged only via `scripts/forge-merge.sh` from the PR branch's worktree;
  its cleanup ran (remote branch deleted, lane detached at origin/main,
  local branch deleted, unpushed CLEAR).
- Gates before merge: eslint clean on both edited files, the three scoped
  lints, `popexcheck`, `npm run build`.
- Dev server (port 5183) stopped via `scripts/devstop.sh` at handoff;
  `node_modules` was symlinked from the main checkout (identical lockfile).
- AGENTS rule 4 satisfied: game code (the DEV hook) merged this session.

DEPTH: lane=e work=#8391 peak=217423 compactions=2