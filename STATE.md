# STATE — lane e (M5 Studio 3), 2026-12-19 session — SSX landing spray plume shipped

**One claim this session: #8935 (SSX: landing spray reads as discrete blobs —
per-particle size + spread), warden-assigned to slot e.** Ladder ran honest
first: dns gate ok, no halt, no red-main, no player feedback bug ahead of it
(the warden's assignment is the item), squad hat not due (grind-city lanes are
c/d/mini/b; e is the critic seat and no fresh critic-e existed), no open PR of
mine to land first.

## What shipped

- **#8935 — SSX landing spray reads as a plume (MERGED ab0179a, PR #8939).**
  `sprayField` was one `PointsMaterial` at one uniform `size: 0.5`, no
  per-particle alpha: every flake the same dot at full opacity until the frame
  it vanished — landings read as discrete blobs. It is now a small
  `ShaderMaterial` points pass: `aSize` (world units, randomized per spawn
  0.3–0.9 × mul) + `aAlpha` (the life curve). `putSpray` takes a size
  multiplier (impacts 1.35, cloud-sea punch 1.5); the landing burst throws a
  rooster tail (fan widens with impact 0.8+1.4i → 1.5+2.4i, low racing sheet
  + high puff, impact-scaled lateral jitter); alpha fades in ~90 ms then
  sine-decays to zero — no linear cliff. `uScale` keeps PointsMaterial's own
  attenuation convention (drawing-buffer half-height from the render loop), so
  `aSize = 0.5` renders exactly where the old `size: 0.5` did; tone-mapping /
  colorspace chunks keep the pipeline identical. Counts stay 90 LITE / 220
  full. Gates: ssxcheck 488/488, eslint clean, three scoped lints green,
  build green; LITE + software-GL capture shows the pool rendering (90/90
  alive, zero page errors). Visual gate per the issue: before/after landing
  captures at chase distance, same seed/theme/landing point — before is a
  bead-string of uniform hard dots, after is soft mixed-grain powder with a
  vertical rooster tail.
- Collision check before claiming: PR #8936 (`qa/ssx-polish-8928`, open, QA
  lane) touches art.js `buildSparkles` + index.jsx ~2275 — different regions
  than this change; rebase clean.
- No new SSX polish pass filed: #8928 was SSX's second round and #8936 (open,
  QA lane) already owns the next polish surface — a third filing would
  duplicate it.

## Board state at wrap

- #8624 (lane e's jonq, COMET DRIFT HD chase-camera crest law) still AWAITING —
  link only; never waited on it.
- Dev server on 5183 started for the captures and stopped with
  `scripts/devstop.sh` (never a pattern kill). Worktree removed after the
  merge; main checkout re-detached at origin/main by forge-merge.
- Observed, not fixed (out of scope, noted on the PR): on a multi-hundred-ms
  render stall the spray pool's catch-up decay (`dt` from raw frame time)
  kills every particle in one step — pre-existing, harness-tier.

## Open questions

- [#8624](https://github.com/jalfern/retrogames/issues/8624) — lane e's
  COMET DRIFT HD crest law. AWAITING; the question lives on the issue.

## Depth

`DEPTH: lane=e work=#8935 peak=143118 compactions=0` — visual-gate session.