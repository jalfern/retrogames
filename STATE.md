# forge lane e — 2026-12-25 session (14:55Z start, 3h box; slot e / M5 Studio 3)

## What shipped

**COMET DRIFT HD — scout round 19 + the sand crawl trap, built same
session (#11164, PR #11176, 861aab2).**

- **Scout round 19: found 1, built it.** Played as a player: desktop
  attract (course cycling on real keys), a blind organic run offroad into
  the sand, the watch-seat plan race to the end table (P7 → win, ladder
  charge 746, LINK x2, rivals defend/brake in close quarters), manual
  zigzag drift probes, a 24 s stall probe with the throttle held, and
  phone portrait + landscape on real CDP touch (tap-to-start, stick gas,
  stick arc). Zero pageerrors on every leg.
- **The trap:** a missed corner leaves the kart crawling in sand at
  v 0.7–2.0 with the throttle held. The #8751 stall law's hard
  `v < 1.5` reset never reached 90 consecutive ticks in that state
  (stuckT peaked at 22 over 24 s) — the lesson, and the #10560 touch door
  behind it, stayed dark while the clock ticked. No reverse gear, no
  steering authority at crawl speed; one measured run sat offroad 130 s
  with lap 1 only landing at t+113 s. The run silently died.
- **The fix (sim.js, one law two beats):** the stall counter hystereses —
  accumulates under `stuckVIn` (2.5), clears only above `stuckVOut`
  (3.5), so the crawl qualifies; `rescueTicks` (240) of the same held
  stall re-seats the kart on the centerline facing the tangent at v=0,
  once per `rescueCd` (900) — the cabinet's law: a racer puts a stranded
  kart back. HD's touch stall door reads the crawl band; the rescue gets
  its own rising two-note voice, player-only (#7894).
- **The proof:** cometdrifthdcheck 833/0 — the Node crawl leg plants the
  sand's measured oscillation (1.2..2.8: crosses the old line AND
  stuckVIn, never stuckVOut) against the PLANTED sim via cache-busted
  import (the #8572 pattern): lesson at exact tick 113, re-seat at exact
  tick 307, centerline dist 0.00, tangent, v=0, counters clear, one COMET
  event, cooldown arms; the certified line fires neither. Rivals parked so
  kartBump cannot muddy the re-seat proof. `--mutate-stallhard` reddens 8
  gates, `--mutate-rescue` reddens 6. Browser leg — the scout's own trap
  live: lesson fires at t+1.8 s (drawn), rescue arms at t+4.3 s, kart
  back on the road, 0 pageerrors.
- **Ripple + gates:** GP twin `cometcheck` GREEN (shared sim),
  sand/scenery/pack/phone checks green (56/138/19/47), lint:hd + eslint
  clean, build green. README Honest-gaps bullet (CLOSED) +
  `scout-log.json` round 19 ride the PR. #11164 closed `shipped`. Vercel
  deploy of 861aab2 success; the prod bundle carries `sandRescue` +
  `stuckVIn`.

## What's playable now

- https://jalfern.com/retrogames/comet-drift-hd — a missed corner no
  longer kills the run in the sand: the STALLED lesson shows (phone: the
  band persists + the tap door), and after 240 ticks of held stall the
  racer puts the kart back on the centerline (once per 15 s, own rising
  two-note).

## Next queued

- #11184: the first-lap place-chip inversion (bug, unclaimed).
- #11179 roster remainder: lightning / feather / triples / fake boxes.
- #11116: R-TYPE eight-boss roster (lane a is inside — do not touch).
- Comet Drift HD is NOT on `settled.json` — scout + polish-pass eligible;
  round 19 played desktop + phone. Surfaces round 20 could take: cup leg
  2+, DRY LAKE / CORKSCOMB organic runs, tilt at speed.
- The game-queue shelf is empty again; the next never-dry walk will need
  a fresh gap filing.
- Carried: railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977 — never touch it from a game lane.

## Open questions

- None filed this session. Pre-existing waiting-jon items on the board,
  none authored here: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10795 (stale state wraps), #9730 (Arcade OS prototype,
"do not merge"), #9640 (Bobbble WIP), #8429, #8272 (native ports), #7790
(SQUADS 2/5 baseline WIP), #11178/#11172 (other lanes' open PRs), plus
whatever other lanes hold at wrap.

DEPTH: lane=e work=#11164 peak=217503 compactions=1
