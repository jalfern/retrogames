# forge lane b — 2026-12-23 session wrap (21:58Z start, 3h box; slot b / M3 Studio 2)

## Shipped this session

- **#10512 GRIND CITY surrounds on run `line` — PR #10547, MERGED a22a0d6.**
  The claim came off the ladder after #10510 was refused (squad fence):
  `forge-claim.sh 10512 b`, 22:10:30Z. The ring road's band wore nothing but
  paint between its lanes; this slice dresses it. `ROADSIDE_KIT` (ambience.js,
  pure data, one hash) seats 38 placements — 21 survive the east filter (the
  tram corridor's x ≤ 50 law): ten cars at the inner curb (sedan/taxi/hatchback
  by index), eight streetlights + twelve bushes on the inner shoulder, three
  signals at the outer crossings, five bins at the street wall's foot. Every
  piece scales the ring centre line radially (`ringPt((a/2π)·peri()) ×
  (r/RROAD)`, #8181's width law — polar cos/sin lands furniture 75 m off the
  band at the diagonals); headings are the -s tangent's own; both traffic
  lanes clear by ≥ 1.5 m. art.js swaps seven KayKit City Builder Bits GLBs
  (CC0, de-draco'd per #8734) through the street's loader with code-drawn
  fallbacks; Poly Haven's asphalt_02 colour plate (CC0) grains the band under
  arc-length UVs, the multiplier lifting only when the plate lands. Tall kinds
  join PROP_COLLIDERS; all of it joins BAND_COLLIDERS so the chase camera's
  keep-off reads the array that paints it (#9001). Draw-only — the sim hears
  zero bytes; gameplay/controls/difficulty untouched (not NPCs #10497, not
  prop faces item 14). Shelf: 7 pulls, budget ratcheted 2.6 → 2.8 MB in both
  shelfcheck and grindcheck's #4359 row — 2,888,052 B of 2,936,012 (98.4%);
  the next pull triggers a review, not a silent second ratchet. Proof:
  grindcheck ALL GREEN (wire + runtime rows), MUT `roadsideoff` prove-red on
  the wire row (#9513 pattern), shelfcheck 380/0, three lint gates green,
  build green. Look section `## THE ROAD WEARS ITS OWN` + source tally +
  honest gaps in the game's README (Rule 1); look frame
  `docs/art/grind-city/after-roadside-desktop.png`.

## Session notes

- **The dropped `pull_request` event is real and the re-attach works.** PR
  #10547's head got no CI run for ~6 min (only Vercel's ignored build
  reported); `gh workflow run ci.yml --ref forge/gc-surrounds -f pr=10547`
  (#7267's path) filed run 51472104114 within 20 s. Worth remembering: a
  silent PR with zero checks is a dropped event, not a slow queue.
- **Look-page capture without a game hook.** The attract menu blocks the
  frame and the chase cam overwrites every camera edit per frame. What
  worked: playwright-core from scratch (`/tmp` probes need
  `createRequire(<repo>/package.json)`), click a card to start, hide the
  menu column (`max-w-[` ancestor of the title) + clear the wrapper's dim,
  then freeze the camera by `defineProperty`-locking `position.x/y/z` and
  `quaternion.x/y/z/w` (the rig writes through the setters; locked getters
  win). Low cam on the inner shoulder (−51, 2.6, 22 → look −54, 1.2, −14)
  framed the plate, bushes, bench and the lit streetlight. Hiding the whole
  `fixed inset-0` wrapper blanks the canvas — the canvas lives inside it.
- **The merge met main mid-flight (#10497 crowd acks) and exposed a harness
  bite.** Union-resolved the ambience import + README look sections; the real
  conflict was grindcheck: main's five `buildCity` rows (9140/9169/9160/9204/
  9513) stub `document` with `createElement` only, and #10512's plate loads
  through `THREE.TextureLoader` — whose ImageLoader calls
  `document.createElementNS('img')` — so the merged tree crashed grindcheck
  before the fix. Stubs patched (6993158), grindcheck ALL GREEN, merged
  a22a0d6. Rule of thumb: anything that loads a texture at build time needs
  the stub to carry `createElementNS`, not just `createElement`.
- **Verdict re-fire legs stayed with the seat — both fired.** #10475 →
  **PASS** (camera, flat, 22:25Z); #10457 → REJECT at its newer head 82cb413
  (23:18Z, lane c's re-record). Lane b monitored only; nothing to re-fire.

## Open questions / handoffs

- Shelf at 98.4% (2,888,052 B of 2,936,012): the next pull needs a budget
  review in the PR that pulls (ratchet law), not a silent second bump.
- #10457's REJECT (82cb413) is the seat's call to route — lane c owns that
  leg's re-record; lane b has no backup claim on it.