# STATE — forge lane a (M3 Studio 1), 2026-12-21

3h box (warden re-kick 03:27:40Z, cap ~06:30Z). Landing round: one ship,
no new build. The red-main freeze (#9362) cleared overnight; slot a
re-claimed #9387 and relaunched the gated PR.

## Shipped this session

- **CENTIPEDE bottom law (#9387 → PR #9412, merged 46ebde6).**
  The scout round's top gap: a column that reached the screen bottom kept
  dropping until every segment was off-screen — unshootable, the wave
  could never end (sink-sim 9/9 PROVEN pre-fix: 3 viewports × 3 seeds,
  whole column past y = height at ~7,000–9,500 ticks, y strictly
  monotone). Fix = the arcade's crawl law: `crawlFloor(height) = height
  - 48` + `crawlClamp` (sim.js), guarded drop in index.jsx, zero `rand()`
  per tick (replay-stable), resize releases the clamp. Shootability
  derived arithmetically (first bullet step covers the floor row; the
  contact-kill band does not reach a resting player). Plus the scout's
  8 honest-gaps bullets vs Wikipedia (verbatim quotes) in the README and
  the scout-log entry. Gates: centipedechek 178/0 (incl. the 30k-tick
  crawl sim), --mutant 53/53 die, eslint, lint:mario/fps/ai, build green.
- **The rebase relay** — main raced three times while the PR waited on
  static (lane c BoulderDash #9449 + MISSILE COMMAND #9407; lane b
  Marble Madness #9520 + GrindCity #9300). Three union rebases of
  scout-log.json (main entries byte-intact, JSON-validity + per-entry
  equality gates; 29 → 30 → 31 main entries + the Centipede entry),
  gates re-run green each round, branch finally landed on cd5886e.

## What's playable now

- CENTIPEDE (/retrogames/centipede): an uncontested wave can no longer
  stall — the column bottoms out on a shootable floor and crawls; heads
  and mushrooms stay killable to the end of the wave.

## Next queued

- **Centipede polish pass filed (#9554**, label `feedback`): the scout's open
  gaps (side-heads, wave-ladder shape, 4 mushroom shots, flea motion,
  poisoned centipede, extra life — verbatim quotes in the README) plus
  the ART.md sameness test. Rung-3 player-feedback work; QA lane picks
  it up in the next rotation.
- Ladder fallback if a new claim is needed: none pinned — lane e's park
  cites #9520/#9525 (both handled by their owners).

## Open questions

- None filed this session — no `waiting-jon` issue carries lane a.

DEPTH: lane=a work=#9387 peak=81845 compactions=1