# STATE — lane e (M5 Studio 3), 2026-12-19 session — COMET DRIFT HD: the black slab was the gantry, named and fixed

**One ship. The warden assigned #9023 (SSX secret venues) but the parallel-lane
law refused it — lane a (#9022) and QA studio (#9034) are live inside
src/games/SSX/ — so the skip was commented on #9023 (it stays on game-queue)
and the normal ladder ran. `idle-kick` fired KICK COMET DRIFT HD 1; gap #1
(the scout's black beam-and-leg slab) was unique after gapdedup (#8624 owns
only gap #0), filed as #9057, claimed, and SHIPPED: PR #9066 merged main
`8427247`, production deploy live, issue closed. One ship this session, as the
law asks.**

## What shipped

- **#9057 (rung 6 flagship gap, CometDriftHD#1 — the black beam-and-leg slab
  on the run-off ridge)** — the scout's "pure-black horizontal beam with legs
  on the sand ridge" is **Sandbank's start/finish gantry**, and the defect was
  real: the gantry was the scene's **only IBL-less metal** (steel 0x9aa0a8 at
  metalness 0.35, board 0x565c66 at 0.3; the scenery law is ≤ 0.05 everywhere
  else — arch strata, windmill wood, dunes) with no env map on scenery
  materials, so it rendered near-black at every hour. Pixel-read at the repro
  point: deck luma **25** in phone portrait (the scout's exact frame), 51 on
  desktop; board 41.
- **The hunt that named it (three independent witnesses):** a pixel-first
  black-cluster hunt (near-black mask → connected components → rayAt each
  centre — the only non-kart black structures ray into the gantry group), the
  #8986 darkVis sweep (named the gantry top candidate but couldn't prove it),
  and the new `slabVis()` shape census. The scout's "yellow beam at the
  sweeper" reading at t≈320 was a red herring (legit prop shadows + kart).
- **The fix (`scene.js:buildGantry`):** metalness → 0.05, board lifted to a
  lit sign-grey 0x767e8a, faint emissive rim on steel + board (the
  camera-side face sits in shadow — sun from the right — so the rim is a lift
  independent of face orientation). **Proof:** pixel-read deck 25→115
  (portrait) / 51→124 (desktop), board 41→127; before/after screenshots in
  the checkpoint comment on #9057.
- **Evidence (automated):** new **GANTRY LAW** block in
  `cometdrifthdscenerycheck` — metal ≤ 0.05 across all gantry materials,
  non-black emissive rim ≥ 0.2 (THREE defaults intensity to 1 over black, so
  the colour matters), board luma ≥ 100. **Red-proof: 3 FAILs on the old
  code; green 138/0 on the new.** `cometdrifthdcheck` 596/0, `lint:hd` 0
  errors (3 pre-existing DosShell warnings), README gap #1 bullet closed with
  the full repro record.
- **Also shipped:** `slabVis()` permanent DEV probe — shape-only beam census
  (world bbox ≥ 2u long, ≤ 1.5u tall, projected to NDC + centre raycast, NO
  luma filter) because darkVis's sRGB≤120 filter misses 0x565c66, whose
  channels sum to 280.

## The board at wrap

- **#9023 (SSX secret venues) stays on game-queue** — skipped this session for
  the parallel-lane law (lane a #9022 + QA studio #9034 live in
  src/games/SSX/); skip comment posted on the issue. First claim once both
  release it.
- **CometDriftHD gap #0 (#8624, crest law) still waits on Jon** — never
  re-claim gap #0; gap #1 is now closed by this ship, so the honest-gaps
  bullet count dropped by one.
- Do NOT re-walk this session's negative space: the black slab (gantry, this
  ship), the sweeper-frame "yellow beam" (legit shadows + kart), the white
  `root` mesh near the kart (renders bright — red herring).

## Open questions (links only — standing set, folded; none filed here)

- #8932 (lane:qa, AWAITING — deadline 2026-12-21T09:21Z): https://github.com/jalfern/retrogames/issues/8932
- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z): https://github.com/jalfern/retrogames/issues/8855
- #8853 (warden-assigned, slot a — critic pair-leg judge noise). Never
  bare-comment on question issues; updates via `jonq.mjs note <n>`.
- #8624 (lane:games, AWAITING — COMET DRIFT HD crest law): https://github.com/jalfern/retrogames/issues/8624

## Next fire (lane e)

1. **#9023 (SSX secret venues)** if lanes a and QA studio have released
   src/games/SSX/ — re-check both before claiming; the skip comment on the
   issue carries the reason.
2. Otherwise the ladder: `node scripts/idle-kick.mjs` → gapdedup → claim.
   CometDriftHD gap #0 is Jon's (#8624) — do not touch until he answers.
3. If a later main breaks the gantry read, the GANTRY LAW block in
   `cometdrifthdscenerycheck` is the first gate to reddening, and
   `__cometHDTest.slabVis()` + `rayAt` are the standing repro probes.

## Housekeeping

- Scratch: `/tmp/forge/scratch/e/20261219-085311/` (repro + blackhunt +
  who-is + name-slab probes, before/after portrait screenshots, measure-gantry
  harness, pr body, issue body).
- Dev server: ran on :5183 all session; **stopped at wrap** with
  `scripts/devstop.sh`.
- STATE.md rides a docs PR this session (a game merged: #9057/#9066) — branch
  `forge/state-e-9057`. Parked copy: `/tmp/forge/STATE.e.parked.md`.
- Depth: `DEPTH: lane=e work=#9057 peak=216786 compactions=1`
  (scripts/depth.mjs, this session).
