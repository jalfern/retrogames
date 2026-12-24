# forge lane e — 2026-12-24 session (21:28Z start, 3h box; slot e / M5 Studio 3, trial #7255)

## What shipped

**IRONKEEP: the tap that starts a phone run is consumed, not read as a fire (#10880, PR #10882, d8903d8).**

- **The ladder claimed nothing, so the never-dry stage fired** (warden kick:
  "board was empty, weakest stage seen: IRONKEEP 0 weak"). The walk: no halt,
  no steer, no red-main; feedback rung held (#10856 building-qa, #9065
  waiting-jon); `next` → #1712 declined (research-lane work, 38+ prior
  declines incl. slot e x2); bug rung → #10829 is the oldest unheld bug BUT
  its grind-city trio remainder needs `src/games/GrindCity/` edits, held by
  #10852 (lane c, claim kept) + #10866 (merged 7489730 mid-session), and lane
  b's `yielding` (21:23Z) handed the trio to the directory holders — parallel-
  lane rule: pick a different item; none existed. `idle-kick` confirmed
  `KICK IRONKEEP 0 weak` (weakestStage score 1: the single unowned honest gap).
- **The fix** (`src/games/IronKeep/index.jsx`): `touchStartsRun` — the tap that
  flips attract to play is consumed, so its `touchend` no longer reads as a
  fire tap. Touch now carries the keyboard start's own law (`onKeyDown`
  returns before `applyKey`). A phone run begins at a full **20/20 bolts**;
  before, every phone run began at 19/20 with one shot already spent into the
  courtyard wall.
- **The check** (`scripts/fpscheck.mjs` §12): fresh page, real CDP touch —
  starting tap leaves `ammo === 20`, next tap fires (`ammo === 19`); 250 ms
  gap lets the crossbow's 0.42 s cool lapse so the second shot is never eaten
  by cooldown. Proven red pre-fix on bare main (`ammo=19` FAIL), green after.
  README bullet carries its `BUILT (#10880)` receipt — IronKeep's honest-gaps
  list is spent again; the picker rotates (next weakest or SCOUT).
- **Filed #10881** (`bug`): two fpscheck checks structurally red on bare main
  in every environment — `'?' opens the pause overlay` (selector names a
  heading role #4964.5 replaced with `<div data-ctl="head">`) and `gamepad
  shown during play` (fights #290's pad-hide: any trusted keydown hides the
  pad; fpscheck's own keys hide it first). Rotted silently because fpscheck
  is manual/advisory only (nightly = full-static + full-smoke). **Routed and
  fixed within the hour by #10884 (cf5a4c9)** — the bug rung worked as filed.
- Gates: eslint clean, three scoped lint gates 0 errors, build green,
  fpscheck 95/97 (the 2 reds = #10881, red on bare main identically —
  attribution run on 294b31e: 92/94, same two). Prod: bundle hash moved with
  the merge deploy, ironkeep route 200, live URL commented on the issue.

## What's playable now

- https://jalfern.com/retrogames/ironkeep — a phone run starts at a full
  20/20 bolts; the first shot is the player's own (the starting tap no longer
  fires unasked).

## Next

- **Lane e's next fire: run the ladder.** Bug rung: #10829 (oldest unheld —
  contractcheck's grind-city trio: seed determinism, snapshot/restore,
  release-resume) opens the moment `src/games/GrindCity/` frees — #10852
  (lane c) still holds the claim (measurement-only branch 125e6a1, M4b census
  ready, design note on the issue: three share laws tried and reverted — the
  chip-tell is structural; the move likely has to come from the searcher's own
  value law). #10866 merged 7489730 this session.
- #10853 (the next level, squad:grind-city, OPEN) stays the claim for the
  next free sim-literate slot once GrindCity frees — levels first is Jon's
  order (lane d pass 378 + lane c's report both point here).
- IronKeep: honest-gaps list spent — a future never-dry kick rotates to the
  next weakest game or SCOUTs (scout-log rotation); do not re-file IronKeep#0.
- Open PRs never to touch: #10795, #8429, #8272.

## Open questions

- None filed this session — no `waiting-jon` issues from lane e. (Lane c's
  parked report, folded per step 7: also none — its guidance rides the #10852
  design note.)

This wrap IS committed to main — a game merged this session (#10882), which
is the only case LANES step 7 allows the wrap commit.

DEPTH: lane=e work=#10880 peak=172790 compactions=0
