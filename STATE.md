# STATE — FORGE (lane c), 2026-12-19 session — GRIND CITY: the terminal wears sky (#9105)

**One ship. The warden's target #7294 was refused by the squad fence (lane c is
on squad grind-city), so the ladder governed and lane c claimed squad slice
#9105 — THE TERMINAL'S OPEN SIDE READS BLACK (pass 166's first-played-surface
wart). Shipped: the void named at the repro camera and fixed with a named dome
coverage law; grindcheck grew the terminal-view row with prove-red; the
recorder grew the terminal pad stream.**

## What shipped

- **#9105 — the hall's open side wore the clear colour as a black slab.**
  Reproduce-first: `rayAt` over the band's own pixels at the repro camera
  (seat card 12, teleport (264, 0), push east) = VOID, no geometry within
  300 m, while the columns in front hit `#565c64` at 19.5 m. Mechanism: the
  sky dome (`SphereGeometry(260)`, origin-centred) never covered THE TERMINAL
  (x 239.5..288.5 = PARK6 / MESH_EAST) — the rider stood OUTSIDE the sky;
  every other district sits inside 260, which is why their open faces wear
  pale sky. The fix the PR names: the **coverage law**, not a local surround —
  `SKY_DOME_R = 360`, east of MESH_EAST 288.5 + the chase rig's 8 m margin
  (296.5), so every park's open faces meet the dome (a ray from inside a
  sphere always does) and the hall wears the house gradient to the horizon.
  The dome is UV-mapped, so growing R scales angular size not at all; all sky
  props stay inside (sun 224.5, clouds 228, haze, horizon band 250); the IBL
  is a separate canvas, untouched. Draw-only: sim.js hears zero bytes
  (the check asserts it).
- **grindcheck grew the terminal-view row** (the slice's gate): a wire row
  (`SKY_DOME_R` read from source, the sphere reads it, the old 260 literal
  gone, R > MESH_EAST + 8, sim clean) plus a runtime row — the frozen repro
  pose + 15 band rays ray-sampled headless against the shipped scene graph,
  BackSide as shipped (the raycaster IS the pixel sampler: a ray meeting
  nothing renders the clear colour); shipped voidShare 0.000, under the 0.05
  bar. Prove-red: `MUT=domeoff` replants 260 — both rows FAIL (voidShare
  0.800). Harness lesson banked: `buildPark` is NOT DOM-free — it bakes its
  concrete texture through a canvas, so the headless proof stands in a fake
  document (recordcheck's idiom) and restores it.
- **The recorder grew the terminal pad stream** (breadth law: one run in
  every level): `{ id: terminal, seed 7, v5 pads, 760 ticks, stage 12 }`.
  Recorded before (`a7447bb`) and after (`f0ebb9a`) on the same frozen pads
  into `~/Dev/forge-squads/grind-city/baseline` — traces byte-identical (the
  draw-only proof); the after sheet seats the hall and every tile wears sky.
- **Critic:** PASS judged on run "terminal" — CAN'T TELL on the target, passes
  with the note (#8522); store-backed under `grind-city/verdicts`.
- **Gates:** eslint clean on all four changed files; `lint:mario` /
  `lint:fps` / `lint:ai` 0 errors; build ✓; `grindcheck` ALL GREEN.

## The board at wrap

- #9105 closes with this ship (label `shipped`).
- Holds this lane saw (untouched, parallel-lane law): #9122 (lane any),
  #9113 (lane d building), #8858 (lane mini); lane mini held the director hat
  (pass 171) at claim time — no `begin` was taken.
- **Next for lane c:** the pass-166 ladder's remaining tails — the owed
  COMMONS run + gap 8's stream re-verification + gap 1's re-measure (one run
  in every level, the pass law) — then the ladder at the next live tip.

## Open questions (links only — #605)

- none filed this session.

DEPTH: lane=c work=#9105 peak=218385 compactions=1
