// SELENITIC terrain (#1033) — the grass-covered grey dome, sculpted.
// Pure: no THREE, no DOM. `domeHeight` is the single source of truth the
// scene displaces its heightfield with and mystcheck proves against: the
// landing pad stays flat under the rings and posts, the dome rises to a
// crest beyond the field, and the skirt dips below the waterline so the
// shared ocean meets a real coast instead of running under a flat disc.

export const DOME = { rim: 62, core: 24, skirt: 16, seabed: -3.5 }

export const SEL_CRESTS = {
  selenitic: { x: 0, z: 95, h: 14 },
  selSound: { x: 0, z: 0, h: 9 },
}

// flat carves where the sculpt must never touch the ground: the landing pad
// (rings, posts and sphere keep their level bed) and the sounding-path
// corridor (the six stones and the sealed gate stay level; the cliff the
// gate is cut into rises behind it).
export const SEL_FLATS = {
  selenitic: [{ x0: -55, x1: 55, z0: -55, z1: 55, soft: 30 }],
  selSound: [{ x0: -7, x1: 7, z0: -46, z1: -25, soft: 6 }],
}

// #8603 — the Selenitic dome views' sea plane: the only views whose sea is not
// the island's ring but a world of its own, sealed inside the dome's rim. The
// plane sits 2 cm ABOVE the pad's drawn bed (0) and 3.5 above the seabed
// (-3.5), so the pad is a shallow drowned flat and the dome's coast is the
// skirt rising through the water on every side — sea.js keys its drawn-ground
// shore laws off this list, not off AGE_GROUND. Pure data: mystcheck pins that
// it matches SEA_VIEWS, so the two lists cannot drift.
export const DOME_WATER = { selenitic: 0.02, selSound: 0.02 }

const smooth = (t) => t * t * (3 - 2 * t)
const clamp01 = (v) => Math.max(0, Math.min(1, v))

// #8593 — the shore band: how far from the waterline the coast may break and
// where the wet tint lives. `breakBand` is the half-width (world units) of the
// strip around the view's water level the coast break may touch — narrow on
// purpose: anything seated on the ground more than this off the water (the
// dock tufts, the balustrade, the puzzle beds) keeps its pure ground and is
// never lifted or sunk by the drawn shore; `amp` is how far in and out the
// broken coastline swings; `tintBand` is the half-width of the wet-rock tint
// ramp (wider than the break so the gradient outlives the wiggle). Pure
// constants — mystcheck pins against them.
export const SHORE = { breakBand: 0.8, amp: 0.8, tintBand: 2.4 }

// #8593 — the shore's rhythm: one deterministic wiggle shared by the coast
// break (terrain.js, moves the drawn ground) and the shore swash (sea.js,
// moves the sea's own edge), so the two halves of the waterline move in step
// — the surf and the stone break together. Incommensurate sines, no
// Math.random: the harness replays it.
export function shoreRhythm(x, z) {
  return 0.34 * Math.sin(x * 0.21 + z * 0.13) +
    0.26 * Math.sin(x * 0.47 - z * 0.31 + 1.7) +
    0.22 * Math.sin(x * 0.93 + z * 0.71 + 0.6) +
    0.18 * Math.sin((x - z) * 1.31 + 2.2)
}

// #8593 — the coast break: the island's waterline used to be one hard straight
// step — the sculpt crossing the sea plane in a near-straight circle, dry slate
// against teal at a cut edge (#8593 / #8500's diagnosis). This is the drawn
// shore's own voice: a deterministic ripple (incommensurate sines, no
// Math.random — the harness replays it) that pushes the coastline in and out
// by up to `amp` around the water level, so the coast reads as a broken line
// of points and inlets. The frequencies are short (4-30 unit wavelengths) so
// the break is visible at the distances the player stands at, not a slow swell
// of the whole shelf. Draw-side only: `groundHeight` never changes, so every
// pure law (foam, seats, the solver) keeps its ground truth, and the flat
// carves keep their level beds — `flatWeight` zeroes the break inside every
// pad and path where the player and the props stand.
export function coastBreak(x, z, view) {
  const v = AGE_GROUND[view] || ISLAND_GROUND[view]
  if (!v || v.water === null) return 0
  const g = groundRaw(x, z, view)
  if (g === null || g === undefined || Number.isNaN(g)) return 0
  const d = Math.abs(g - v.water)
  if (d >= SHORE.breakBand) return 0
  const k = 1 - d / SHORE.breakBand
  return SHORE.amp * k * k * (3 - 2 * k) * shoreRhythm(x, z) * flatWeight(x, z, v.flats)
}

// #8593 — the flat weight the break rides: 0 inside a flat carve (the level
// beds where the player, the props and the puzzles stand), ramping to 1 over
// the carve's soft edge. exported so the drawn shore and the laws agree on
// where the ground is allowed to move.
export function flatWeight(x, z, flats) {
  return flatMask(x, z, flats)
}

function flatMask(x, z, flats) {
  let m = 1
  for (const f of flats) {
    const dx = Math.max(f.x0 - x, 0, x - f.x1)
    const dz = Math.max(f.z0 - z, 0, z - f.z1)
    m = Math.min(m, clamp01(Math.max(dx, dz) / f.soft))
  }
  return m
}

export function domeHeight(x, z, view = 'selenitic') {
  const crest = SEL_CRESTS[view] || SEL_CRESTS.selenitic
  const d = Math.hypot(x - crest.x, z - crest.z)
  let h
  if (d <= DOME.core) h = crest.h
  else if (d >= DOME.rim + DOME.skirt) h = DOME.seabed
  else if (d >= DOME.rim) h = DOME.seabed * ((d - DOME.rim) / DOME.skirt)
  else h = crest.h * smooth((DOME.rim - d) / (DOME.rim - DOME.core))
  return h * flatMask(x, z, SEL_FLATS[view] || [])
}

// #838 item 1 — the other three Ages' ground, the same law as the Selenitic
// dome: a pure height the scene displaces its heightfield with and mystcheck
// proves against. Each outdoor view carries: the base its flat beds sit on
// (equal to the old disc's height, so nothing placed on the ground moves),
// the crest that gives the view its sculpt (the island ridge, the tower's
// promontory, the falls' lip, the sluice's rise, the ledges under the domes),
// flat carves under every path and puzzle, and the drop to a seabed below the
// sea plane so the shared ocean meets a real coast — or the cliff a terrace
// is cut into — instead of a flat disc edge. `water` is the view's sea level
// always below the bed: the player stands on dry land, as on the 1993 beach
 // (the old disc rode 7 cm under one shared sea plane — that is the look this
 // stage removes). null where the view has no sea, e.g. the tower floor.
export const AGE_GROUND = {
  // #7963 — the crest is a low shore (h 1), not a plateau: at h 4 the mound
  // stood 4 high out to rim 26, and the pier camera (y 1.7) looking at the
  // moored hull (y 0.75, d 29 from the crest) crosses that band at y 0.8-1.7 —
  // the slope hid the hull outright. The ridge rocks and the observatory carry
  // the island's silhouette; the field only shapes the shore and the coast.
  stoneship:        { base: 0,   water: -0.3, crest: { x: 0, z: -14, core: 6, rim: 26, h: 1 }, drop: 3.5, skirt: 16, flats: [{ x0: -9, x1: 9, z0: -27, z1: 3, soft: 5 }] },
  stoneDeck:        { base: 0,   water: -0.3, crest: { x: 0, z: 40, core: 10, rim: 22, h: 4 }, drop: 3.5, skirt: 16, flats: [{ x0: -14, x1: 14, z0: -18, z1: 16, soft: 4 }] },
  stoneObservatory: { base: 5.1, water: -1.5, crest: { x: 0, z: 3, core: 5, rim: 16, h: 1.5 }, drop: 7.5, skirt: 18, flats: [{ x0: -9, x1: 9, z0: -8, z1: 1, soft: 5 }] },
  mechanical:       { base: 0,   water: null, crest: { x: 2, z: 34, core: 10, rim: 30, h: 3.5 }, drop: 3.5, skirt: 16, flats: [{ x0: -16, x1: 16, z0: -17, z1: 12, soft: 6 }] },
  mechWalk:         { base: 0,   water: null, crest: { x: 0, z: 12, core: 6, rim: 22, h: 5 }, drop: 3.5, skirt: 16, flats: [{ x0: -10, x1: 10, z0: -12, z1: 8, soft: 5 }] },
  channelwood:      { base: 0,   water: -0.3, crest: { x: 0, z: -15, core: 5, rim: 20, h: 5 }, drop: 3.5, skirt: 16, flats: [{ x0: -8, x1: 8, z0: -28, z1: -13.5, soft: 4 }] },
  chanChannels:     { base: 0,   water: -0.3, crest: { x: 0, z: -20, core: 10, rim: 30, h: 5.5 }, drop: 3.5, skirt: 16, flats: [{ x0: -10, x1: 10, z0: -44, z1: -21, soft: 4 }] },
  chanWheel:        { base: 2.2, water: -0.5, crest: { x: 0, z: -53, core: 3, rim: 12, h: 0.8 }, drop: 3, skirt: 10, flats: [{ x0: -11, x1: 11, z0: -61, z1: -49, soft: 5 }] },
  chanObs:          { base: 4.4, water: -0.5, crest: { x: 0, z: -57, core: 5, rim: 16, h: 1.2 }, drop: 6, skirt: 18, flats: [{ x0: -10, x1: 10, z0: -72, z1: -61, soft: 5 }] },
}

// #838 item 3 — the island itself, last view group on the shelf still propped
// with rocks and sitting on the shared dusk sea un-sculpted. Same law as the
// Ages above: bed, crest, skirt to a seabed, flats under the paths. The dock
// is the one view that stands OVER the sea (the pier), so its flats are empty
// and its bed is the sea floor; the path, the beach and the library plateau
// get level carves so nothing the player stands on tilts.
export const ISLAND_GROUND = {
  dock:      { base: 0,    water: 0,   crest: { x: 0, z: 44, core: 0, rim: 10, h: 4.8 }, drop: 3.5, skirt: 12, flats: [] },
  cliffPath: { base: 4.2,  water: -1,  crest: { x: 0, z: 24, core: 0, rim: 16, h: 9 }, drop: 6.4, skirt: 14, flats: [{ x0: -4, x1: 4, z0: 10, z1: 20, soft: 5 }] },
  beach:     { base: 0.12, water: 0,   crest: { x: -14, z: 36, core: 5, rim: 15, h: 0.7 }, drop: 3.2, skirt: 20, flats: [{ x0: -23, x1: -5, z0: 16, z1: 31, soft: 4 }] },
  stairTop:  { base: 10.3, water: -4,  crest: { x: 0, z: -14, core: 8, rim: 16, h: 1 }, drop: 15, skirt: 24, flats: [{ x0: -14, x1: 14, z0: -14, z1: 13, soft: 4 }] },
}

export function ageHeight(x, z, view) {
  const v = AGE_GROUND[view] || ISLAND_GROUND[view]
  const c = v.crest
  const d = Math.hypot(x - c.x, z - c.z)
  const t = clamp01((c.rim - Math.max(d - c.core, 0)) / (c.rim - c.core))
  const bump = c.h * smooth(t)
  const fall = v.drop * clamp01((d - c.rim) / v.skirt)
  const raw = v.base + bump - fall
  return v.base + (raw - v.base) * flatMask(x, z, v.flats)
}

// one entry point the scene displaces with: the Selenitic dome (#1033), or
// the other three Ages' ground (#838 item 1).
export function groundHeight(x, z, view) {
  if (view === 'selenitic' || view === 'selSound') return domeHeight(x, z, view)
  return ageHeight(x, z, view)
}

// #838 item 2 — the sculpt WITHOUT its flat carves (the crest-and-skirt form
// alone), so sea.js can tell "the sea meets the slope" (a coast, foam) from
// "the sea level happens to run under a dry carved pad" (no foam: the bed is
// placed dry land, not a beach).
export function groundRaw(x, z, view) {
  if (view === 'selenitic' || view === 'selSound') {
    const crest = SEL_CRESTS[view] || SEL_CRESTS.selenitic
    const d = Math.hypot(x - crest.x, z - crest.z)
    if (d <= DOME.core) return crest.h
    if (d >= DOME.rim + DOME.skirt) return DOME.seabed
    if (d >= DOME.rim) return DOME.seabed * ((d - DOME.rim) / DOME.skirt)
    return crest.h * smooth((DOME.rim - d) / (DOME.rim - DOME.core))
  }
  const v = AGE_GROUND[view] || ISLAND_GROUND[view]
  if (!v) return null
  const c = v.crest
  const d = Math.hypot(x - c.x, z - c.z)
  const t = clamp01((c.rim - Math.max(d - c.core, 0)) / (c.rim - c.core))
  return v.base + c.h * smooth(t) - v.drop * clamp01((d - c.rim) / v.skirt)
}
