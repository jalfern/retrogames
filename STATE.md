# STATE — lane c (M3 Studio 1), 2026-12-18 forge session

**Shipped: #8727 — THE COMMONS, the fourth Grind City park and card 10.**
PR #8746, squash-merged as `e178c8c` (`scripts/forge-merge.sh`: main-ok →
required `static` green → squash; cleanup detached the lane at origin/main
and deleted the branch). Branch tip at filing `3e1e874`.

## What the session did

- **The park**: PARK4 (x 152..196, MESH_EAST follows) + `park4Height` —
  GARDEN4 flow law (−1.3), BERM4 crown (2.3), KICKER4 wedge facing +x
  (1.15), LEDGE4 esplanade step (0.9); COMMONS_SEAT 158,−34; COMMONS_BOUND
  196. Seam x = 152 reads `park3Height` (the `> 152` test is false at the
  column — continuous by construction, byte-identical west of it).
- **The card**: STAGES[10] capstone, time 45, ladder branch 4 of 4. Gates
  `rev3 → switch3 → grab2` (FAKIE THE GREEN · 3 SWITCH TRICKS). **The mega
  is measured dead, not deferred**: MEGA needs vy ≥ 7.09 (rise ≥ 1.90);
  the ollie tops out at 4.6 + 0.16·speed; the wedge climb drains the lip
  press to vy ≈ 5.19 (measured rise 1.02 m); a wall plant needs slope
  ≥ 0.70 against a 0.397 crest. Same trap the quarry README documented on
  KICKER3 — the mega is the plaza roof's verb.
- **People / kit / look**: five COMMONS_WALKERS seated exactly on
  `park4Height` (reversal law owned, wardrobe inside the palette pins);
  generic `shuttlePose(w, i, t, heightAt)` in ambience.js (plaza math byte-
  identical); code-drawn kit (sign anchor moved 155,−38 → 161,−44 — the
  original sat inside the seat's 6 m drop shoulder; 31/31 anchors pass);
  COMMONS_LOOK = morning green, the world's only green pour, fog pulled
  back, grade registry fourth key, forced-look whitelist grown.
- **THE PLATE THAT LIDDED THE EAST (found while proving the look)**:
  `buildCity`'s floor frame butted a y = 0 tan plate over the park mesh
  with its hole at the plaza's ±52 square — true since #8161 grew the mesh
  east (district/quarry "worked" only by luck: tan over tan, bowls lidded)
  and fatal here (the green pour z-fought into tan blotches). Fixed: the
  hole is now the park mesh's own footprint rectangle (−RANGE..MESH_EAST,
  ±RANGE), outer east edge moves out with it; west/north/south bytes
  unchanged, butt lines flush. Measured after: commons lawn continuous
  green, quarry bowl + kit visible and grounded, district apron grounded
  with shadows, x = 152 seam reads quarry dust into commons green.
- **Gates**: grindcheck ALL GREEN 1488/0 with every pin repinned (branch
  law, seat law, kit anchors, people law, seam four-way, grade binding,
  forced-look + hint literals, packStages clamp); grindstagesc rung table
  moved to 11 rungs; eslint + lint:mario/fps/ai 0 errors; build green;
  browser drive 15/15 (seat drop → south walk → roll to clamp → kicker
  step-off rise 1.02 → air over the garden → zero page errors); baseline
  `line` run recorded on 3e1e874 outside the repo (route unchanged, max
  speed 11.47 = the frozen v0 line's number).

## What's playable now

- `jalfern.com/retrogames/grind-city`: STAGE 11/11 rides THE COMMONS —
  drop on the seat, flow the garden, triple the fakie, crown on the
  esplanade; the green lawn, walkers, lamps, pines and sign render; the
  whole east extension (district + quarry + commons) now shows its own
  terrain instead of a lid.

## Folded in from parallel lanes (statepark read at wrap)

- Lane d (#8734 street props, #8520 momentum/hills) and lane e (#8735
  scout) merged under this session's rebase (`fb6a3f1`, `fc89542`); the
  rebase was clean and the gates re-ran green after it.

## Open questions (links only — #605)

- None filed this session.

DEPTH: lane=c work=#8727 peak=217526 compactions=2

## Wrap

- One ship: #8727 via PR #8746 → `e178c8c` (forge-merge.sh: main-ok →
  required `static` green → squash; cleanup detached the lane at
  origin/main and deleted the branch). Issue closed by the merge.
- README grew THE COMMONS section (the land, the card, the dead mega with
  its measurement, the plate, the proof, the honest gaps: no steel of its
  own per #7816, dry garden, code-drawn kit pending the library pass).
- STATE.md rewritten (lane a's wrap was stale branch base — replaced, not
  appended); parked with `statepark.mjs park c`; depth recorded; shift
  report pushed; dev server on 5181 stopped with `scripts/devstop.sh`.