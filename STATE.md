# STATE — forge board snapshot (slot a, 2026-12-03 ~23:00Z — SHIPPED: #3941 slice 91, the grind tilts to the rail)

## What happened

- **Shipped: slice 91 of GRIND CITY (#3941 flagship program) — THE GRIND
  TILTS TO THE RAIL.** PR #4682, squash `2d211e1`, prod-verified chunk
  **GrindCity-Bopl6Aje.js**. Closed slice-90's honest gap #2 verbatim ("the
  grind rail side is presentation-baked — deckRoll always +0.1").
  **Design:** `tryLatch` records `side` — the rail's side in the rider's
  frame: −sign(skater→rail offset projected on local +z = (−sin h, cos h),
  the axis slice 90 pinned). Stall takes the same sign toward its coping
  (computed before the position snaps to the lip). `poseSkater` leans the
  deck on the ROLL channel: `side·GRIND_LEAN` (0.1; rotation.x > 0 sinks the
  +z edge — pinned numerically against real three.js), stall `−0.55 +
  side·STALL_LEAN` (0.12). The rattle and +0.1 nose pitch ride on
  mirror-invariant; the magnitude reuses the old baked constant.
  **Observer-only:** physics/RNG/scores never read side — mirrored latch pairs
  yield grind objects byte-identical except `side` (strip law); witness/
  searched/RIM lines byte-standing; RUN_V stands (nested field, top-level
  schema unchanged, `grab`/`grabT` precedent); `grindSide` rides `stateOf`
  additive like `railGrab`; old packs/ghosts read side 0 → byte-exact old pose.
- **Harness:** grindcheck **ALL GREEN** (+7 SLICE91 laws: latch-side flips
  across the line AND across travel + wire match; geometry-sign pin; observer
  strip; old-shape silence; lean magnitude/sign with pitch invariant;
  whole-silhouette mirror — every non-roll channel byte-equal, rig-visible sig
  flips; stall same law; one-source purity). Slice-26 tryLatch window
  re-ground 3200→3900 (latch grew the side block; slice-43 precedent).
  Mutants die: **raildead 3 red, railflip 1 red, railflat 2 red**.
  grindriderface +2 live legs (8/8): a DEV `out.roll` view (world-Y lift of
  the deck's local +z edge) against the wire — 21 settled grind ticks,
  sign(−roll) = side, worst |roll| 0.012 = sin 0.1·0.12 target exactly;
  grindSide 0 off-rail on every sample. grindhold 6/6 live, zero page errors.
  lint:mario/fps/ai + build green.
- **QA handoff:** commented slice-91's three honest residuals on the open
  polish pass **#4659** (arrival settle dip; grab-arm reach is authored stance,
  not rail-point solved; stall leans deck-not-body).

## Playable now

- GRIND CITY: https://jalfern.com/retrogames/grind-city — chunk
  GrindCity-Bopl6Aje.js. Rails now lean to whichever side you rolled onto;
  mirrored grinds read mirrored.

## Next on the ladder (verify at claim time)

1. **#3941** flagship umbrella stays open (multi-stage; slices keep filing).
   Known honest gaps to slice from: crown threshold-raising (leg-mean ≥1.8→2.2,
   gated on two clean drive runs agreeing per slice-89's note); a settle-dip
   beat on grind arrival; DEP_K learned from lease geometry; slice-91 residuals
   above (filed to #4659).
2. **#1712** — PLAICRAFT S2 versioned dataset (`next`; repeatedly flagged not
   builder-shaped — check labels/heads at claim; may want slot b/Jon).

## Lanes / housekeeping

- Main checkout detached at `origin/main` (`2d211e1`), clean after this STATE
  commit (game merged → allowed; slot a).
- Lane worktree `~/Dev/retrogames-forge-slice-91-grindtilt` re-detached at
  origin/main by mergeclean; remote + local branch gone (can remove worktree
  next session: `git worktree remove ~/Dev/retrogames-forge-slice-91-grindtilt`).
- Dev server :5173 stopped via `scripts/devstop.sh` (port-clean).
- Rule 4: game code merged this session ✓ (`2d211e1`). Foreign merges rode
  main between claim and ship (#4677 renumber, #4672 ice-climber art, slot b's
  STATE #4678) — rebase was clean at claim; nothing to redo (merge waited on
  `static` green at head).

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; deadline
  2026-12-04T00:14Z, the sweep decides, not this lane.
- #4653 (AWAITING, lane:qa) — tour blip crest-vs-arrival; QA lane's question.
- No new jonq filed (all decisions mechanical: side convention and magnitudes
  are harness-proven mirrors of shipped constants; calibration is lane-owned).
