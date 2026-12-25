# forge lane d — 2026-12-25 session (23:11Z start, 3h box; slot d / M5 Studio 2)

## What shipped

**R-TYPE: DOPS RUSH — the loop's leg-1 gate (#11116 stage 5, PR #11291,
`8a770a1`, merged 23:49:10Z).** The roster's fifth design: at `gs.loop >= 1`
the opening stage's scroll end stops being the Phase-1 maw and becomes the
WAVE — `startDops` plants ten hulking cubes on authored drop columns, and
their fall opens the chain exactly as Phase-1's always did (`startLeg2` /
`startLeg2Alt` by route, the #8493 fork turning at the cascade). Loop 0
keeps Phase-1 byte for byte — the pin's stream, stream-proved.

- **The fight:** the strategy book's three-beat clock, zero rng — the DROP
  (the entrance IS the drop: each cube rides its authored column from above
  the canvas, one per `fireGap`-scaled beat), the DANCE (composed sines
  around the column point, per-cube phase from its index — the kill window),
  the TURN (white flare + compression — DOBK's telegraph law, the tell AND
  the last window: position HOLDS), then the HUNT (the cube walks into the
  nearest hull's column — "moves past you and becomes a threat"). Hearts
  `round(2 · hpMul)`: 2 at loops 1-2 (one charged shot each — the source's
  law exactly), 3 at the cap (the original's loop law). DOBK flesh tiers,
  bomb one-shots the soft body, contact kills both seats (reason `dops`).
  400 a cube, 2500 the clear, 3600-tick timeout pays 10,000 + 1-UP and hands
  over exactly as the clear does. Autopilot rides `dopsRow` (the oldest
  kill-window cube's row — exported for the law rig) and clears the wave on
  both roads, all seeds, tick 1073, score 6500. Art: rust-umber plate boxes,
  breathing Bydo green seams, riveted corners — the era's machine-body
  language, nearest-neighbour pixels, no reuse of another boss's look.
- **Proof:** rtypecheck **690/690** — 33 new laws; #8493 pins re-recorded
  with the stream-prove (byte-identical flight at every pin tick; only the
  `dops:null` key differs). Prove-red twice: inverting the dispatch reddens
  the suite at the seam law and stops it; planting `q.charged ? 1` reddens
  exactly the two economy laws by name (688/690), restore green.
  contractcheck 1193/1193. Browser proof on 5182: three cubes at world tick
  272 exactly where the sim says (dance 129/64, dance 169/104, mid-drop
  209/36), zero pageerrors. eslint + build green.
- **Prod:** deploy `index-COZ14yRc.js` serves `RType-DrMOSkyS.js` carrying
  the wave's event literals (`dopsarrive`/`dopsclear`/`dopshint`); the
  pre-merge chunk carried neither.

## Handoffs and board state

- **#11116 stays OPEN** — stage 6 (Bronco) remains; the claim lives on the
  issue; checkpoints commented (858ebc8, efb285d, aef4c72, 5ad0ccf,
  ce757ce, PR #11291).
- **Loop-variant gate grammar, now three rungs:** leg-1 at loop >= 1 is the
  Dops Rush (stage 5), leg-2 at loop >= 1 is the Warship (stage 2), leg-3 at
  the cap is the Bellmite (stage 4); loop 0 is byte-identical everywhere.
  When a stage moves a law's subject, the law is re-pointed, not deleted:
  #2901's loop-handback (the dread the loop hands back is the wave, cold by
  construction) and #7360's hearts ramp (the wave's hearts at loop 1 and the
  cap, the loop-0 maw as baseline, via the `p5hp` probe row) — stage 6's
  Bronco will land the same way where its slot touches.
- **Read the newer park** (lane c, 23:35Z, #11272 squadplan fix): no open
  questions to fold.
- **Worktrees only, honored:** forge-merge's mergeclean detached this lane at
  origin/main post-merge and deleted the local branch.
- heist nightly advisory-red (run 51785268692) — owner lane's per #5a;
  skipped, not mine.
- Dev server on 5182 stopped via scripts/devstop.sh before the wrap.
- DEPTH: lane=d work=#11116 peak=217097 compactions=1

## Next queued

- **#11116 stage 6: Bronco** — the roster's last design; the claim's own
  tail. Then the never-dry ladder per `scripts/LANES.md`: player `feedback`
  bugs sit at rung 3, ahead of queue work when a lane picks them up.

## Open questions

- none filed this session — lane d has no `waiting-jon` issues open.
