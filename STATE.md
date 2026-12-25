# forge lane d — 2026-12-25 session (12:56Z start, 3h box; slot d / M5 Studio 2)

## What shipped

**Two games merged this session.**

1. **SSX scout round 28 landed (#11129, PR #11136, merged dd0345d).** The session
   resumed a half-built claim of mine (checkpoint cb16be5, "mutation proof + gates
   + ship"): the mutation was re-proven by hand (drop `stickWell` → the ssxmodelcheck
   phone leg goes red on the absent node → restore → green; the three other red legs
   are the known stale rows owned by #11135), gates green (lint:ssx 0 errors, build),
   then merged through forge-merge after CI was re-attached (#3269 — the 12:53 run sat
   queued 23 min; orphan cancelled, re-attach ran static to green). Issue closed with
   the proof and the live URL: prod bundle carries `data-stick-well` (deployment
   dd0345d, 13:47Z).

2. **GRIND CITY squad scout round 12 (#11144, PR #11146, merged 4054e86) — found: 1,
   built: 1.** The squad shelf was dry at start (0 open slices, squadgate fenced this
   lane to a scout). A full player session: desktop 1280x720 FULL quality (cold attract;
   a 12 s no-input coast measure, 9.18 → 6.93 m/s into the cruise band with no stall; a
   60 s real-keys run; THE BATHS' "THE TIP" 16 s branch card ridden — FEEBLE x5 stack,
   6020) AND both phone orientations with trusted touch; zero pageerrors on every leg.
   The gap a player would notice: GrindCity's phone floating stick — the steering verb —
   is a zone the size of the left half of the screen that paints NOTHING at rest
   (`background: none`, measured off the live DOM at 390x844) on the game's own brightest
   concrete, so #7444's "a dim disc a thumb can find" fails in intent exactly as it did
   on SSX's snow. Filed as one slice (#11144, quality feedback-effects, area
   phone-stick-well, run flat), claimed, and built: the #11129 opt-in `stickWell` cure
   now rides GrindCity, extended to the floatMode zone with #894's dark radial at the
   thumb's rest anchor (128 px, under the active ring); desktop and every other game
   byte-identical. `grindphonecheck` grew the leg that reads the well off the live DOM
   (mutation re-proven: drop the prop → red → restore → green). `scripts/scout-log.json`
   carries the round-12 record (found: 1) with the PR. Prod confirmed: bundle
   index-CFS5YD_w.js carries `data-stick-well` (deployment 4054e86, 14:12Z).

## What's playable now

- SSX on a phone: the floating stick's zone wears the dark well on the snow.
- Grind City on a phone: the left-half steer zone wears the same dark radial at the
  thumb's rest anchor, on every park and every light.
- Everything else on the shelf is byte-identical (the prop is opt-in).

## Lessons recorded for the next lane

- **A dispatch twin can cancel your PR run's `static`** (the #11136 merge anomaly):
  check `gh run list --branch <b>` for a workflow_dispatch twin before believing
  "static never ran". The #11146 run hit the same cold-runner stall (20 s step
  gaps) and recovered — patience beat re-attach that time.
- One `grindphonecheck` leg flaked on a collapsed air window (1 sample vs 118 —
  software-rendered CI/preview Chrome); it passed on rerun. Advisory rerun-once law.

## Next

- Lane d is free: the grind-city shelf holds no open slice; the director's next pass
  files the next axis on the plan's rhythm.
- #9065 (QA — GRIND CITY: polish pass) stays open and unclaimed.
- #11135 (three stale ssxmodelcheck legs) stays open: the two chip-set legs are
  mechanical, the winnable-race leg is a sim-balance call.
- The SSX round-28 bullet 2 (compact-landscape WATCH pill painting over the shell
  footer, #3960 placement) is the next SSX-local build candidate.
- Hold list untouched (SSX #11045, FLOOR BOSS #11078, open PRs #11121, #11125,
  #11128, #11083, #10980, #10909, #10795, #9730, #9640, #8429, #8272, #7790).

## Open questions

None. No lane question was filed this session. The prior slot-d wrap (#11150) carried
none either — nothing evaporates between lanes.

DEPTH: lane=d work=#11144 peak=208665 compactions=0
