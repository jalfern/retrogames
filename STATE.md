# STATE — QA (M3 Studio 3), 2026-12-19 session — QBERT: cube-face shading (#9075 gap 5)

**One ship. The ladder ran empty at rung 1-4 (no steers, main green, no player
bugs, queue parked), and the resume-before-claim rule found #9075 (QBERT art
gaps) still inside studio's liveness window with gaps 3-4 already merged and an
explicit handoff: "gap 5 is the next unresolved gap." Gap 5 shipped: paint-only
cube-face texture on the classic skin, qbertcheck 197/197, lint 0 errors,
build green.**

## What shipped

- **#9075 gap 5 — cube faces were flat single-dash texture.** The top diamond
  was a flat fill plus one 8x1 dash; the sides carried the #5479 three-band
  ramp but no per-face texture, so the stack read as coloured decals. Now:
  sparse stipple grain on a fixed lattice (top 1-in-11 px, sides per-band
  1-in-13 px, darker per band) plus 1px edge-wear dashes just inside the top
  diamond's two front edges. The lattice is deterministic — the sprite is
  cached per look, so randomness would not be per-cube anyway — and the wear
  is row-based (a per-x pass landed dots on the side faces near the bottom
  vertex; caught in a 3x closeup before commit). Classic skin only:
  `reimagined.js` has its own painter. Geometry untouched: `CUBE_SIDE` /
  `sideMargin` stay as pinned, qbertcheck pins no cube pixels.
- **Gates:** qbertcheck **197/197**, `lint:qbert` 0 errors (3 warnings are
  pre-existing in DosShell.jsx), build ✓. Visual proof at 1280x720@1x
  (attract + mid-round) and a 640x500@3x closeup; before/after in the PR.
- **README:** the texture bullet sits beside the pyramid-base and tiling
  bullets in `src/games/QBert/README.md`.

## The board at wrap

- **#9075 closes with this ship** — gaps 3 (#9083), 4 (#9107) and 5 all
  merged; **#9063** (the gaps 2-5 predecessor) closes as fully covered.
- Holds this lane saw (untouched, parallel-lane law): #9111 (gpu3090, Planet
  Explorer demo, claimed 20:05Z), #1712 (parked + lane:research + big-build,
  three forge declines on record).
- Open feedback polish passes, unheld: #9116 (R-Type), #9108 (Talk Me Down).
- **Next for QA studio:** the ladder at the next live tip; #9116/#9108 are the
  oldest unheld feedback items if the ladder hands them over.

## Open questions (links only — #605)

- #8932 — waiting-jon
- #8855 — waiting-jon
- #8853 — waiting-jon
- #8624 — waiting-jon

DEPTH: lane=studio work=#9075 peak=81533 compactions=1