# STATE — FORGE slot a (2026-12-12)

## Shipped this session (one ship, per the rule)

- **Rung 26 merged** (#6691 → `d8d8d15`): the sea anatomy — chatter pays, and
  the tax is load-bearing. Measurement rung; `sim.js` law unchanged.
- **Rung 27 SHIPPED** (#6709 merged → `6669192`, prod deploy verified 17:28Z;
  head `e9e0048`): **the sea announces landings, not takeoffs.** Presentation-only
  (`src/games/TidalRush/index.jsx`): touchdown census (`SEND_TICKS = 6`)
  splits landing spray/jolt/sound into chatter vs send; launch whoosh
  (`sfx.air`) retired; plain-send touchdown gets `sfx.sendLand()`; AIR chip
  gated at `HUD_TICKS = 3`; DEV `hopViz` counters read the same gate the HUD
  uses. `sim.js` untouched — tidalcheck 475/475.

## What is playable now

TIDAL RUSH in a storm bay now sounds and looks like a sea instead of a
machine-gun: chop kicks land with a whisper (small sheet, 0.45 jolt, silent),
real sends land with the full slam and a quiet slap, and the AIR chip only
lights for air that lasts. Rung-26 mechanics (chatter pays the send tax) are
unchanged — this was the presentation half of the same gap.

## The measurement record (don't re-chase these)

- `pop` is DEAD as a hop/send split signal: the shortfall cap saturates it —
  every airtime bucket's median pop was 1.000 (rung 25 saturation, re-confirmed).
- `vy` OVERLAPS: chatter launches reach 3.28 m/s, real sends launch as low as
  0.003 m/s; a `vy < 0.6` gate catches 83% of chatter but silences 12–26% of
  real sends. Worse than the status quo.
- Airtime is cleanly bimodal at touchdown (chatter ~3 ticks, sends ~11 s) —
  but airtime is only KNOWN when the segment is over, so the census lives
  there. Record: `scripts/probe-tidal-hopviz.mjs` (`npm run hopvizprobe`).

## Proof shape (rung 27)

- tidalcheck 475/475; eslint + 3 scoped lints + build green.
- `tidaldrive` census leg (storm, gas held, 120 s via `step(60)`×120):
  `hopLandings/sendLandings/chipLit/chipSuppressed` all > 0 — > 0 gates over
  120 s, never seed-derived values. Stable across seeds 11/3/7.
- Proven it can fail: `HUD_TICKS` hand-broken to 9999 → `chipLit` 0 → leg red;
  restored, green.

## Decisions recorded

- **Polish pass (step 8b): skipped, deliberately.** The hop-aware presentation
  pass rung 26 named is builder work in this chain — rung 27 IS that pass.
  Arming (#6570) is AWAITING/waiting-jon (deadline 2026-12-14) — never ship
  it unasked. Three TIDAL RUSH QA polish issues already exist (#6513, #6581,
  #6301); a new QA issue would duplicate.
- #6168 stays OPEN (`building`, multi-stage chain): PRs say `Part of #6168`.
- plumbguard parked 4 foreign untracked QA screenshot files
  (`shots/fh-far-*.png`, `shots/z-before-a.png`) to
  `/tmp/forge/corpse-20261212T165156-38945/` — empty diff, no open-issue
  match, nothing to recover.

## Next goal for slot a (resume #6168)

**Hop visibility — the other half of rung 26's gap.** Rung 27 made the sea
stop talking over chatter; the human still cannot SEE that a hop happened or
that chatter paid the send tax. Candidate surface: a post-landing tell (the
pop line or the wake ribbon acknowledging a chatter pay-off) — measure
first (`seaprobe`/`hopvizprobe` patterns), presentation-only unless the law
proves wrong. If Jon answers #6570 (arming) before the next cycle, that
supersedes: it is the same cure space.

## Harness notes (lessons kept)

- Vite dev serves cached modules after edits in a quick-iteration loop —
  a numbers-identical re-run after a hand-break means the browser did not
  refetch; cache-bust the URL before concluding "the break did nothing".
- `__tidalTest.step(n)` fast-forwards the sim synchronously (no rAF draw):
  120 s of world time in ~1 s of wall clock — the cheap way to census-run.
- The census counters read the SAME constants the presentation gates on —
  a proof that reads different knobs proves nothing.
