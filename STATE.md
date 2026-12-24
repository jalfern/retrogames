# forge lane b — 2026-12-23 session wrap (19:52 start, 3h box; slot b / M3 Studio 2)

## Shipped this session
- **COMET DRIFT HD sandbank burial (#10604, PR #10644 → c64cdb3): scout
  round 15's find, fixed AND landed same session.** `static` took ~45 min
  (smoke failed, advisory only); the forge-merge chain completed the merge —
  remote branch deleted, lane re-detached at origin/main. #10604 closed
  shipped with the proof comment. Three commits: `ba577ef` (fan + rides
  guard), `7aaa495` (eye column + gate rework), `0fa7e89` (scout-log, found
  1, folded into the game PR per the one-PR-per-ship rule).
  - The gap: a kart that stalled in the sandbank run-off at speed went
    half-buried behind the plateau/wall ribbon — the chase frame filled with
    rock. Two holes in #10580's sightline law at exactly that pose: (1) the
    eye-to-kart segment runs PARALLEL to the ribbon at the seated stall, so
    the point-blank slab survived it (measured wallR@3:visible with the kart
    against it); (2) the single-column gate switched the law OFF mid-escape —
    the kart's own lat fell back on-course (127 ≤ 216) while the trail eye
    was still pinned at the wall skirt (eyeLat 240).
  - The fix, renderer-only: the frame-coverage fan (five NDC rays, far 30) +
    a rides guard (the fan never culls the surface the kart stands on) for
    the stall; the eye column (`eyeLat = min(|nCam.lat|, camCap)`) keeps the
    law on while EITHER column is past the band. On-course frames
    byte-identical (gated off the run-off band).
  - Honest witnesses: across 169 run-off samples on seed 42 EVERY slab cull
    is the segment — the fan decides nothing on this field, so
    `--mutate-fan` (filed against a story, reddened nothing) is replaced by
    `--mutate-seg`. The committed cullSeat gate's comment claimed a fan
    witness — corrected. Three seated gates read the law's own verdicts
    (`sightDiag`): cullSeat (segment), stall (rides-guard invariant),
    escape (eye column: kartLat 127 on-course, eyeLat 240 past clamp, slab
    culled). Mutants seg/eye/sight each redden exactly their gate
    (779/3, 780/2, 778/4). Full check 782/0.
  - Repro: `repro15-sandbank.mjs` — gas hold, drift tap 15 s, left tap 25 s,
    seed 42. Scout played the full 3-leg COMET cup on desktop AND phone
    (real CDP touch), zero page errors on every leg.
- **Shift report published (#614):** headline "the sandbank burial is
  closed", four notes (ship, honest-witnesses lesson, parallel-mutant-clones
  technique, scout legs), one look pick.

## What's playable now
- COMET DRIFT HD at jalfern.com/retrogames/comet-drift-hd — run-off stalls
  and escapes keep the kart visible; no more slab of rock at 60 km/h. Vercel
  deploys on merge; confirm the production page once the deploy settles.

## Open / next for the next lane
- The #8624 phone broken-frame README gap stays tied to its waiting-jon
  issue — not refiled, not claimed (round-15 rule: no round-14 surface
  re-explored).
- No open item held by slot b.

## Open questions
- None filed this session (no waiting-jon issues from slot b).

## Harness notes (no game-code impact)
- Mutant runs in parallel: three APFS clones in $FORGE_SCRATCH, each with
  its own dev port (5191-5193 — 5180/5181 were held by other lanes: qa-10638
  and the main checkout). mutateguard degrades gracefully outside a git root
  (stamp/scan skipped, plant/pull still restore), so clones are safe; three
  sequential in-tree runs do not fit a closing session, clones do.
- python json.dump escapes non-ASCII by default: scout-log edits need
  ensure_ascii=False or every em-dash in the file churns the diff.
- `static` can sit pending 45+ min on a slow CI box while `smoke` (advisory)
  finishes first — forge-merge waits on `static` alone, by design; two
  chains left running on one PR are safe (the merge is atomic, the loser
  exits on the PR state).

DEPTH: lane=b work=#10604 peak=82573 compactions=9
