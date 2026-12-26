// surfaces.js — THE SKATE SURFACES (#8840) — the law module under test.
//
// The sameness test's answer (#7548, docs/ART.md Rule 3): the five live
// parks shared ONE surface language — the line read as one park in five
// places, one tint apart. This module gives each district the ground
// language it actually is, and it rides the mesh's OWN vertex palette
// (slice 199's composite law — wear rides the palette; the surface
// identity rides the same palette, never an unlit overlay on top).
//
// Pure and Node-safe like the rest of the law modules (wear.js, polish.js,
// puddles.js): no THREE, no DOM, no Math.random. Every number comes from
// the ground hash — the same n2 shape art.js's mottles use — so the park
// is stable frame to frame and identical on any machine. art.js consumes
// it (concreteColor applies surfaceLaw after the district's base pour and
// before the depth/slope laws; the rail build reads the finish table);
// grindcheck pins it (the anti-flatten laws: every district key's palette
// is distinct at its sampled vertices, and the terminal's samples are
// frozen — #8820's key stays).
//
// The grid law (#3233): the vertex palette carries ONLY the broad strokes
// (0.8 m mesh — finer noise bakes into flat blocks). Everything here is
// cell-scale (≥ 2.4 m), seam-scale (one vertex row per seam) or zone-scale
// (the dock aprons, the walker paths, the lot's court). The fine detail
// still lives in the baked texture, which MULTIPLIES these vertex colors —
// so a district's palette tints the texture's own speckle and joints with
// it: brick reads brick, not red concrete.

import { EAST_LOOK, QUARRY_LOOK, COMMONS_LOOK, LOT_LOOK, TERMINAL_LOOK, YARDS_LOOK, CREST_LOOK, SPEEDWAY_LOOK, AMPH_LOOK, VIAD_LOOK, BATHS_LOOK, CAMPUS_LOOK, COMMONS_WALKERS } from './ambience.js'
import {
    RAILS, railClosest,
    SPOT, LEDGE_Y, LEDGE4, SHELF3, DECK5, CURB5, BANK2, BERM4, MOUND5, RAMP5,
    WESTBANK1, DROPIN1, QUARTER1, APRON1, POOL12, SPRING12, HALL13, DORM13, GATE13,
} from './park.js'

// The ground hash — art.js's n2, single-sourced here so the law module and
// the renderer can never drift apart on the same coordinate.
export const h2 = (x, z) => {
    let h = Math.imul((x * 374761393 + z * 668265263) | 0, 1274126177)
    h = (h ^ (h >>> 13)) >>> 0
    return (h % 1000) / 1000
}

// smoothstep — the same curve park.js's wear laws ride.
const ss = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
}

// districtAt — the district key from world x/z. The footprints mirror the
// parks EXACTLY as concreteColor's branches read them — the same strictness,
// so the key and the base pour can never disagree about which ground a
// vertex stands on (#8161's seam law): east's branch is strict at BOTH
// bounds (the seam vertex at x = 56 takes the plaza's pour), while the
// quarry/commons/lot/terminal seams take their OWN pour (x >= x0), and the
// yards seam (#8858) takes the yards' pour the same way — the seam vertex at
// x = 288 stands on ballast, never on the terminal's terrazzo — and the crest
// seam (#10853) the same again: the seam vertex at x = 336 stands on the
// hillside's street stone, never on the yards' ballast — the speedway
// seam (#10921) the same once more: the seam vertex at x = 384 stands on the
// oval's chalk, never on the crest's street stone — and the amphitheatre
// seam (#10939) the same again: the seam vertex at x = 432 stands on the
// theatre's sandstone, never on the oval's chalk — and the baths seam (#11081)
// the same once more: the seam vertex at x = 528 stands on the tank's chalk,
// never on the viaduct's tarmac. West of the East
// District, beyond the footprints' z bounds, or past the baths' east
// edge is the plaza's own ground — the default language, byte-identical to
// what it was before.
export function districtAt(x, z) {
    if (x >= CAMPUS_LOOK.footprint.x0 && x < CAMPUS_LOOK.footprint.x1 && z > CAMPUS_LOOK.footprint.z0 && z < CAMPUS_LOOK.footprint.z1) return 'campus'
    if (x >= BATHS_LOOK.footprint.x0 && x < BATHS_LOOK.footprint.x1 && z > BATHS_LOOK.footprint.z0 && z < BATHS_LOOK.footprint.z1) return 'baths'
    if (x >= AMPH_LOOK.footprint.x0 && x < AMPH_LOOK.footprint.x1 && z > AMPH_LOOK.footprint.z0 && z < AMPH_LOOK.footprint.z1) return 'amphitheatre'
    if (x >= SPEEDWAY_LOOK.footprint.x0 && x < SPEEDWAY_LOOK.footprint.x1 && z > SPEEDWAY_LOOK.footprint.z0 && z < SPEEDWAY_LOOK.footprint.z1) return 'speedway'
    if (x >= CREST_LOOK.footprint.x0 && x < CREST_LOOK.footprint.x1 && z > CREST_LOOK.footprint.z0 && z < CREST_LOOK.footprint.z1) return 'crest'
    if (x >= YARDS_LOOK.footprint.x0 && x < YARDS_LOOK.footprint.x1 && z > YARDS_LOOK.footprint.z0 && z < YARDS_LOOK.footprint.z1) return 'yards'
    if (x >= TERMINAL_LOOK.footprint.x0 && x < TERMINAL_LOOK.footprint.x1 && z > TERMINAL_LOOK.footprint.z0 && z < TERMINAL_LOOK.footprint.z1) return 'terminal'
    if (x >= LOT_LOOK.footprint.x0 && x < LOT_LOOK.footprint.x1 && z > LOT_LOOK.footprint.z0 && z < LOT_LOOK.footprint.z1) return 'lot'
    if (x >= COMMONS_LOOK.footprint.x0 && x < COMMONS_LOOK.footprint.x1 && z > COMMONS_LOOK.footprint.z0 && z < COMMONS_LOOK.footprint.z1) return 'commons'
    if (x >= QUARRY_LOOK.footprint.x0 && x < QUARRY_LOOK.footprint.x1 && z > QUARRY_LOOK.footprint.z0 && z < QUARRY_LOOK.footprint.z1) return 'quarry'
    if (x > EAST_LOOK.footprint.x0 && x < EAST_LOOK.footprint.x1 && z > EAST_LOOK.footprint.z0 && z < EAST_LOOK.footprint.z1) return 'east'
    return 'plaza'
}

// ── PLAZA — poured civic concrete (#8840 item 1) ────────────────────────
// The expansion-joint seams ride the 4 m grid the baked texture's own tiles
// already use (UV = world/4 — tile borders at world x,z ≡ 0 mod 4), so the
// palette DOUBLES the tile law instead of fighting it: one darkened vertex
// row per joint, aligned with the texture's joint. The pour patches are
// slab-scale repair pours — the plaza gets patched the way every civic pour
// does — two tonal classes from the ground hash, cooler where the repair
// crew came, warmer where fresh concrete went in.
const PLAZA_JOINT = 0.90          // the seam darkening (one vertex row per 4 m line)
const PLAZA_PATCH = 5.6           // the repair-pour cell (7 mesh steps)
function plazaLaw(x, z, rgb) {
    // expansion joints — x and z lines, one vertex row each
    const jx = Math.abs(((x % 4) + 4) % 4)
    const jz = Math.abs(((z % 4) + 4) % 4)
    const jw = Math.max(jx < 0.12 || jx > 3.88 ? 1 : 0, jz < 0.12 || jz > 3.88 ? 1 : 0)
    if (jw > 0) { rgb.r *= PLAZA_JOINT; rgb.g *= PLAZA_JOINT; rgb.b *= PLAZA_JOINT * 1.02 }
    // pour patches — the repair pour's own tone, slab-scale
    const pn = h2(Math.round(x / PLAZA_PATCH), Math.round(z / PLAZA_PATCH))
    if (pn > 0.74) { rgb.r *= 0.965; rgb.g *= 0.975; rgb.b *= 1.005 }   // the cool repair
    else if (pn < 0.12) { rgb.r *= 1.025; rgb.g *= 1.01; rgb.b *= 0.985 } // the fresh pour
}

// ── EAST — brick + steel plate (#8840 item 1) ───────────────────────────
// The working waterfront's pavers: a warm brick cast over the marine pour
// with course-scale mottle (2.4 m cells = 3 mesh steps, running bond — the
// row offset staggers every other course), worn darker where the courses
// have spalled. The dock aprons read as STEEL PLATE instead: cool panel
// grey with 4 m panel seams (crisper and cooler than the plaza's joints —
// plate edges, not pour joints). The canal keeps its damp (the base pour's
// own law — the brick never warms the water's edge).
const EAST_BRICK = 2.4            // the course cell
function eastLaw(x, z, rgb) {
    // the canal stays damp — the brick field stops at its edge
    if (z > EAST_LOOK.canal.z0 && z < EAST_LOOK.canal.z1) return
    // the dock aprons are steel plate, not brick
    if (x > EAST_LOOK.docks.x0 && x < EAST_LOOK.docks.x1 && z > EAST_LOOK.docks.z0 && z < EAST_LOOK.docks.z1) {
        rgb.r *= 0.95; rgb.g *= 0.98; rgb.b *= 1.05          // the cool panel cast
        const px = Math.abs(((x % 4) + 4) % 4)
        const pz = Math.abs(((z % 4) + 4) % 4)
        if (px < 0.12 || px > 3.88 || pz < 0.12 || pz > 3.88) {
            rgb.r *= 0.88; rgb.g *= 0.90; rgb.b *= 0.96      // the panel seam
        }
        return
    }
    // the brick field — running bond, course-scale
    const row = Math.round(z / EAST_BRICK)
    const bx = Math.round((x + (Math.abs(row) % 2) * (EAST_BRICK / 2)) / EAST_BRICK)
    const bn = h2(bx, row)
    rgb.r *= 1.075; rgb.g *= 0.965; rgb.b *= 0.915           // the brick cast
    const m = 0.94 + bn * 0.10
    rgb.r *= m; rgb.g *= m * 0.995; rgb.b *= m * 0.99
    if (bn > 0.8) { rgb.r *= 0.93; rgb.g *= 0.93; rgb.b *= 0.94 }   // the spalled course
}

// ── QUARRY — cut stone (#8840 item 1) ───────────────────────────────────
// The pit's own ground is SAWN: block seams on a 2.4 m grid, straighter and
// more regular than the plaza's pour joints (cut stone is squareness itself),
// with course banding — alternating tonal rows the way the quarry's courses
// are laid. The bone/amber dust pour and its mottle stay underneath.
const QUARRY_BLOCK = 2.4          // the cut-stone cell
function quarryLaw(x, z, rgb) {
    const bx = Math.abs(((x % QUARRY_BLOCK) + QUARRY_BLOCK) % QUARRY_BLOCK)
    const bz = Math.abs(((z % QUARRY_BLOCK) + QUARRY_BLOCK) % QUARRY_BLOCK)
    if (bx < 0.12 || bx > QUARRY_BLOCK - 0.12 || bz < 0.12 || bz > QUARRY_BLOCK - 0.12) {
        rgb.r *= 0.88; rgb.g *= 0.885; rgb.b *= 0.90         // the sawn seam — crisp
    }
    // course banding — the rows lay alternately light and dark
    const band = Math.floor(z / 4.8) % 2
    if (band === 0) { rgb.r *= 1.02; rgb.g *= 1.015; rgb.b *= 1.0 }
    else { rgb.r *= 0.985; rgb.g *= 0.985; rgb.b *= 0.99 }
}

// ── COMMONS — packed earth + grass edge (#8840 item 1) ──────────────────
// The garden's ground is lawn WITH PATHS: the crowd walks the green
// (COMMONS_WALKERS' own circuits), and where they walk the grass dies into
// packed earth — a brown worn cast with hard mottle inside 1.3 m of a path
// centre line, and a dry grass-edge fringe (the yellower green where earth
// meets lawn) out to 2.5 m. The paths are the walkers' own — the law reads
// the same data the ambience rides, so earth never appears where no one
// walks.
function commonsLaw(x, z, rgb) {
    let earth = 0, edge = 0
    for (const w of COMMONS_WALKERS) {
        const pts = w.path
        for (let s = 0; s + 1 < pts.length; s++) {
            const [ax, az] = pts[s], [bx2, bz2] = pts[s + 1]
            const dx = bx2 - ax, dz = bz2 - az
            const L2 = dx * dx + dz * dz
            let t = L2 > 0 ? ((x - ax) * dx + (z - az) * dz) / L2 : 0
            t = Math.min(1, Math.max(0, t))
            const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t))
            if (d < 2.5) {
                const k = 1 - ss(1.3, 2.5, d)                 // 1 inside, 0 outside
                if (k > earth) earth = k
                const e = ss(1.1, 2.5, d) * (1 - ss(2.2, 2.5, d)) // the fringe band
                if (e > edge) edge = e
            }
        }
    }
    if (earth > 0) {
        // packed earth — the brown worn cast, harder mottle
        const hn = h2(Math.round(x / 1.6), Math.round(z / 1.6))
        const m = 0.93 + hn * 0.12
        rgb.r = rgb.r * (1 + earth * 0.16) * (1 - earth * (1 - m) * 0.6)
        rgb.g = rgb.g * (1 - earth * 0.05) * (1 - earth * (1 - m) * 0.5)
        rgb.b = rgb.b * (1 - earth * 0.24) * (1 - earth * (1 - m) * 0.4)
    }
    if (edge > 0) {
        // the grass edge — dry yellow-green where the earth meets the lawn
        rgb.r *= 1 + edge * 0.05
        rgb.g *= 1 + edge * 0.04
        rgb.b *= 1 - edge * 0.14
    }
}

// ── THE LOT — asphalt + court paint (#8840 item 1) ──────────────────────
// The work yard's ground is asphalt WITH ITS COURT PAINT: the yard marks
// out its court the way every work yard does — boundary lines, a center
// line, a center circle — worn pale over the dark pour, broken by the hash
// where the paint has lifted. The court is the yard's OPEN ground: the flat
// pour north of the footings, west of the drained pad, south of the curb,
// clear of the ramp/deck/mound and every rail (the lot holds no steel over
// it — checked: no RAILS midpoint lands in the box). Lines snap to the
// mesh's own grid (every edge a whole MESH_STEP multiple — the court sits
// on exact vertex rows/columns) so a line is ONE vertex wide, a worn stripe
// at speed, never a geometry claim (the palette carries it; the heightfield
// never hears of it), and the lines clamp to the court's own extent — paint
// never bleeds past a corner. The tire-worked mottle stays.
export const LOT_COURT = { x0: 200, x1: 224, z0: 14.4, z1: 38.4, cz: 26.4, cx: 212, cr: 3.6 }
function lotLaw(x, z, rgb) {
    const C = LOT_COURT
    if (x < C.x0 - 1 || x > C.x1 + 1 || z < C.z0 - 1 || z > C.z1 + 1) return
    // the paint's own wear — lifted where the hash says so; the lines clamp
    // to the court's extent (inX/inZ) so a boundary never runs past a corner
    const inX = x > C.x0 - 0.45 && x < C.x1 + 0.45
    const inZ = z > C.z0 - 0.45 && z < C.z1 + 0.45
    let w = 0
    const onX = (Math.abs(x - C.x0) < 0.45 || Math.abs(x - C.x1) < 0.45) && inZ   // the boundary columns
    const onZ = (Math.abs(z - C.z0) < 0.45 || Math.abs(z - C.z1) < 0.45 || Math.abs(z - C.cz) < 0.45) && inX
    if (onX || onZ) w = 0.55 + h2(Math.round(x * 2), Math.round(z * 2)) * 0.45
    const cd = Math.abs(Math.hypot(x - C.cx, z - C.cz) - C.cr)
    if (cd < 0.45) w = Math.max(w, 0.5 + h2(Math.round(x * 2) + 7, Math.round(z * 2) - 3) * 0.45)
    if (w > 0) {
        // worn pale paint over the dark asphalt — the center line keys yellow
        const key = Math.abs(z - C.cz) < 0.45 && !onX
        const pr = key ? 0.80 : 0.88, pg = key ? 0.72 : 0.86, pb = key ? 0.38 : 0.80
        rgb.r += (pr - rgb.r) * w * 0.75
        rgb.g += (pg - rgb.g) * w * 0.75
        rgb.b += (pb - rgb.b) * w * 0.75
    }
}

// ── CREST — the hillside's poured stone (#10853) ─────────────────────────
// The crest's ground is not concrete and not ballast: it is the hillside's
// own poured street stone — pale cream-grey, dry and matte, the stucco's
// family a step down. No expansion joints (the terraces are cut stone, not
// civic pours) and no wear paint (the hill has no court): the law is the
// cell-scale weathering the morning leaves on stone — a hair paler where
// the sun strikes the shelf, a hair cooler where the retaining walls hold
// the shade — plus the poured aggregate's own speckle. Cell-scale only
// (≥ 2.4 m), the grid law's own bar; the caps' crisp edges read through
// park8ShadeAt's curvature, never through the palette.
function crestLaw(x, z, rgb) {
    // the shelf weathering — one cell per 2.4 m: the sun's strike and the
    // walls' shade, deterministic from the ground hash
    const cell = h2(Math.round(x / 2.4) + 311, Math.round(z / 2.4) - 173)
    const k = 0.94 + cell * 0.12
    rgb.r *= k; rgb.g *= k; rgb.b *= k * 0.99   // cool a hair in the shade cells
    // the aggregate speckle — the pour's own stone, brighter where it shows
    const agg = h2(Math.round(x * 1.3) + 47, Math.round(z * 1.3) + 89)
    if (agg > 0.8) { const a = (agg - 0.8) * 1.2; rgb.r += a * 0.1; rgb.g += a * 0.09; rgb.b += a * 0.08 }
    if (agg < 0.12) { const a = (0.12 - agg) * 1.1; rgb.r *= 1 - a * 0.08; rgb.g *= 1 - a * 0.08; rgb.b *= 1 - a * 0.07 }
}

// ── SPEEDWAY — the oval's chalk pour at noon (#10921) ────────────────────
// The speedway's ground is not the crest's stone and not the plaza's civic
// pour: it is the oval's own chalk — pale, dry, glaring under the high white
// sun. No expansion joints (the bank is one continuous pour around the ring)
// and no wear paint (the oval has no court): the law is the cell-scale
// weathering the noon leaves on chalk — a hair paler toward white where the
// high sun strikes (the glare cells), a hair cooler where the bank holds its
// own shade — plus the dust's speckle, the thin dust hanging in the glare
// reading warm where it settles. Cell-scale only (≥ 2.4 m), the grid law's
// own bar; the lip's crisp crest reads through park9ShadeAt's curvature,
// never through the palette.
function speedLaw(x, z, rgb) {
    // the noon weathering — one cell per 2.4 m: the glare's strike and the
    // bank's shade, deterministic from the ground hash
    const cell = h2(Math.round(x / 2.4) + 337, Math.round(z / 2.4) - 199)
    const k = 0.95 + cell * 0.10
    rgb.r *= k; rgb.g *= k; rgb.b *= k * 0.985   // cool a hair in the shade cells
    // the glare cells push toward white — the noon's own signature: the
    // brightest cells read chalk-white, not merely bright
    if (cell > 0.72) { const a = (cell - 0.72) * 0.9; rgb.r += a * 0.07; rgb.g += a * 0.07; rgb.b += a * 0.075 }
    // the dust speckle — the hang in the glare, warm where it settles
    const agg = h2(Math.round(x * 1.3) + 61, Math.round(z * 1.3) + 97)
    if (agg > 0.82) { const a = (agg - 0.82) * 1.1; rgb.r += a * 0.08; rgb.g += a * 0.06; rgb.b += a * 0.03 }
    if (agg < 0.1) { const a = (0.1 - agg) * 1.0; rgb.r *= 1 - a * 0.06; rgb.g *= 1 - a * 0.06; rgb.b *= 1 - a * 0.05 }
}

// ── AMPHITHEATRE — the theatre's sandstone at dusk (#10939) ──────────────
// The amphitheatre's ground is not the speedway's chalk and not the crest's
// stone: it is the theatre's own sandstone — warm, dry, catching the last
// of the low sun. No expansion joints on the tier tops (each crescent is one
// continuous pour around the bowl) and no wear paint (the theatre has no
// court): the law is the cell-scale weathering the dusk leaves on sandstone
// — a hair warm where the low west sun strikes (the lamplit cells), a hair
// cool where the bowl holds its own shade — plus the dust's speckle, the
// haze's hang reading warm where it settles. Cell-scale only (≥ 2.4 m), the
// grid law's own bar; the rims' crisp crests read through park10ShadeAt's
// curvature, never through the palette.
function amphLaw(x, z, rgb) {
    // the dusk weathering — one cell per 2.4 m: the low sun's strike and the
    // bowl's shade, deterministic from the ground hash
    const cell = h2(Math.round(x / 2.4) + 349, Math.round(z / 2.4) - 181)
    const k = 0.95 + cell * 0.10
    rgb.r *= k; rgb.g *= k * 0.99; rgb.b *= k * 0.97   // cool a hair in the shade cells
    // the strike cells push warm — the dusk's own signature: the brightest
    // cells read lamplit sandstone, not merely bright
    if (cell > 0.72) { const a = (cell - 0.72) * 0.9; rgb.r += a * 0.08; rgb.g += a * 0.05; rgb.b += a * 0.02 }
    // the dust speckle — the haze's hang, warm where it settles
    const agg = h2(Math.round(x * 1.3) + 73, Math.round(z * 1.3) + 41)
    if (agg > 0.82) { const a = (agg - 0.82) * 1.1; rgb.r += a * 0.07; rgb.g += a * 0.05; rgb.b += a * 0.02 }
    if (agg < 0.1) { const a = (0.1 - agg) * 1.0; rgb.r *= 1 - a * 0.06; rgb.g *= 1 - a * 0.06; rgb.b *= 1 - a * 0.05 }
}

// ── THE BATHS — the drained tank's own language (#11081) ─────────────────
// A municipal pool that ran water once and stands drained: the floor's tile
// grout on a 1.6 m grid (the plaza's joint idiom, one row per line — the
// grid is 0.8 m, so every joint doubles a mesh row and none aliases), the
// faded turquoise lane stripes running the tank's length, the cove's damp
// bleed where the 2.5 m pour meets the floor, and the springboard's scuffed
// enamel. Every vein keys off the park's OWN geometry (POOL12, SPRING12) so
// the law moves with the pool; broad strokes only (#3233's law — the stripes
// are 1.2 m wide over a 0.8 m grid). The apron keeps its base pour: the
// tank's language IS the tank.
const BATHS_LANE_HW = 0.6           // half-width of a lane stripe (1.2 m over the 0.8 m grid)
function bathsLaw(x, z, rgb) {
    // the tile grout — one darkened vertex row per 1.6 m line, inside the
    // pool's rectangle only (the apron's chalk has no grout): cool and
    // slightly darker, the way wet grout reads in shade
    if (x > POOL12.x0 && x < POOL12.x1 && z > POOL12.z0 && z < POOL12.z1) {
        const gx = Math.abs((x - POOL12.x0) % 1.6 - 0.8)
        const gz = Math.abs((z - POOL12.z0) % 1.6 - 0.8)
        if (gx < 0.41 || gz < 0.41) { rgb.r *= 0.90; rgb.g *= 0.91; rgb.b *= 0.93 }
        // the lane stripes — five faded turquoise bands at the lane centers
        // (z = −7.2, −3.6, 0, 3.6, 7.2), worn unevenly along the run by the
        // ground hash: the paint's own chalky fade where a thousand wet feet
        // scrubbed it, strongest mid-tank where the lanes were drawn
        const lanePhase = Math.abs(((z + 9) % 3.6) - 1.8)      // 0 at a lane center
        if (lanePhase < BATHS_LANE_HW) {
            const wear = 0.35 + h2(Math.round(x * 1.2) + 173, Math.round(z * 5) + 9) * 0.45
            const t = (1 - lanePhase / BATHS_LANE_HW) * wear
            rgb.r = rgb.r * (1 - t) + 0.30 * t
            rgb.g = rgb.g * (1 - t) + 0.58 * t
            rgb.b = rgb.b * (1 - t) + 0.60 * t
        }
    }
    // the cove's damp bleed — a darker, wetter halo at the wall-to-floor seam
    // where the tank's pour meets its floor: every side of the rectangle,
    // the deep end's halo strongest (the board's spray once fell there)
    const dCove = Math.min(x - POOL12.x0, POOL12.x1 - x, z - POOL12.z0, POOL12.z1 - z)
    if (dCove > 0 && dCove < 1.6) {
        const k = 1 - dCove / 1.6
        const bleed = 0.20 + h2(Math.round(x * 2) - 131, Math.round(z * 2) + 77) * 0.10
        rgb.r *= 1 - bleed * k * 0.45
        rgb.g *= 1 - bleed * k * 0.40
        rgb.b *= 1 - bleed * k * 0.36
        if (x > POOL12.x1 - 6) { rgb.r *= 1 - bleed * k * 0.2; rgb.b *= 1 - bleed * k * 0.18 }
    }
    // the springboard's scuffed enamel — the board's launch bands wear pale
    // where the feet planted them: a chalky bloom over the board's own paint
    // (concreteColor sets the base enamel; this ages it, the law's own order)
    const bd = Math.min(1, Math.min(x - SPRING12.x0, SPRING12.x1 - x, z - SPRING12.z0, SPRING12.z1 - z) / 0.3)
    if (bd > 0) {
        const scuff = 0.16 + h2(Math.round(x * 3) + 59, Math.round(z * 3) + 23) * 0.12
        rgb.r = rgb.r + (0.84 - rgb.r) * scuff * bd
        rgb.g = rgb.g + (0.80 - rgb.g) * scuff * bd
        rgb.b = rgb.b + (0.70 - rgb.b) * scuff * bd
    }
}

// #11141 — the campus' surface language: brick reads brick, the quad reads
// tended, the gate reads laid stone. The brick's mortar joints ride the
// hall's and the dorm's footprints (the tile grout's own law — one darkened
// vertex row per course line, cool and slightly darker, #8840's seam: brick
// reads brick, not red concrete); the quad's autumn gold wears the mower's own
// pass (one subtle darker band per 4 m across the z, worn unevenly by the
// ground hash — a tended quad against a wild field); and the gate's cool stone
// wears its flag's joints at the threshold. The base pours (concreteColor's
// lawn gold, brick oxide and gate stone) set the colour; this ages it.
function campusLaw(x, z, rgb) {
    // the brick's mortar joints — the hall's and the dorm's course grid (the
    // modulo normalized positive: the campus straddles z −30..30 and JS keeps
    // the dividend's sign, so a raw % would mirror the grid south of zero)
    const inBrick = (x > HALL13.x0 - 0.6 && x < HALL13.x1 + 0.6 && z > HALL13.z0 - 0.6 && z < HALL13.z1 + 0.6)
        || (x > DORM13.x0 - 1 && x < DORM13.x1 + DORM13.pour + 1 && z > DORM13.z0 - 1 && z < DORM13.z1 + 1)
    if (inBrick) {
        const jx = Math.abs((((x % 1.2) + 1.2) % 1.2) - 0.6)
        const jz = Math.abs((((z % 1.2) + 1.2) % 1.2) - 0.6)
        if (jx < 0.13 || jz < 0.13) { rgb.r *= 0.87; rgb.g *= 0.85; rgb.b *= 0.84 }
    }
    // the quad's mown lawn — the mower's pass, worn unevenly by the hash
    // (z + 48 keeps the phase positive across the footprint's z bounds)
    const lanePhase = Math.abs(((z + 48) % 4) - 2)
    if (lanePhase < 1.0) {
        const wear = 0.3 + h2(Math.round(x * 1.1) + 307, Math.round(z * 4) + 41) * 0.4
        const t = (1 - lanePhase) * wear * 0.10
        rgb.r *= 1 - t; rgb.g *= 1 - t * 0.9; rgb.b *= 1 - t * 0.7
    }
    // the gate's paving — the threshold's laid stone, its flag's joints
    if (x > GATE13.x0 - 0.6 && x < GATE13.x1 + 0.6 && z > GATE13.z0 && z < GATE13.z1) {
        const jz = Math.abs((((z % 2) + 2) % 2) - 1)
        if (jz < 0.1) { rgb.r *= 0.90; rgb.g *= 0.90; rgb.b *= 0.92 }
    }
}

// ── the transition stain (#8840 item 2) — every district, terminal never ─
// The arc under a coping's crest is the one every landing walks: the
// transition face (sloped ground within reach of a coping, below its
// crest) carries the walked-hundred-times stain — a cool-brown darkening
// that deepens toward the crest. The slope gate keeps it on the ARC (flat
// aprons keep their own wear laws); the terminal's ground keeps #8820's
// key untouched.
const STAIN_REACH = 1.8           // how far from the coping the stain reads
function transitionStain(x, z, y, slope, rgb) {
    if (slope <= 0.25) return     // the stain lives on the arc, not the flat
    for (const rail of RAILS) {
        if (rail.kind !== 'coping') continue
        const d = railClosest(rail, x, z).d
        if (d >= STAIN_REACH) continue
        const dy = rail.ay - y    // below the crest
        if (dy <= 0.1 || dy >= 1.7) continue
        const w = (1 - d / STAIN_REACH) * (1 - dy / 1.7)
        rgb.r *= 1 - w * 0.15
        rgb.g *= 1 - w * 0.17
        rgb.b *= 1 - w * 0.13
    }
}

// ── FEATURE SURFACES (#10456) — curbs, ramps, banks and ledges read as
// themselves. Jon's live-site read on the board: "the ground still reads as
// one material." The paving learned joints and wear (#8840), but every raised
// or sloped feature still wore the same pour — so at speed nothing said where
// a bank leaves the flat, where a ledge top begins, or what is grindable. The
// law's answer rides the mesh's own vertex palette like every district law:
// each feature class gets its own TONE and its own EDGE — the seam-and-cap
// double line is the at-speed read, the original's edge-first concrete: a lip
// wears a dark seam and a bright arris, a bank wears a dark toe and a bright
// crest, a curb is precast-bright with the shadow its cap casts, a ledge top
// is worked smooth and cool against the raw pour. Terminal and yards never
// reach here — the dispatch below returns for both (#8820/#8858 identity
// stands). Pure and deterministic like the rest: no THREE, no RNG, no
// allocation per vertex (the feature tables are module-level).
const FEAT_SEAM = 0.9          // the seam band: one mesh row (0.8 m) + slack
const FEAT_CAP = 0.45          // the arris/cap row inside the seam

// the distance a vertex stands off a footprint's edge — 0 inside the span,
// growing outside; inside, the distance to the nearest edge (the seam ring)
function edgeDist(x, z, x0, x1, z0, z1) {
    const ox = Math.max(x0 - x, x - x1, 0), oz = Math.max(z0 - z, z - z1, 0)
    if (ox || oz) return Math.hypot(ox, oz)
    return Math.min(x - x0, x1 - x, z - z0, z1 - z)
}

// the feature tables — module-level so the fill loop never allocates. Each
// mirrors park.js's own footprint (the one source above).
const LEDGE_SPOT = { x0: SPOT.x0, x1: SPOT.x1, z0: SPOT.bankZ1, z1: SPOT.lipZ, top: LEDGE_Y }
const LEDGE_C4 = { x0: LEDGE4.x0, x1: LEDGE4.x1, z0: LEDGE4.z0, z1: LEDGE4.z1, top: LEDGE4.h }
const LEDGE_S3 = { x0: SHELF3.x0, x1: SHELF3.x1, z0: SHELF3.z0, z1: SHELF3.z1, top: SHELF3.h }
const LEDGE_D5 = { x0: DECK5.x0, x1: DECK5.x1, z0: DECK5.z0, z1: DECK5.z1, top: DECK5.h }
const RISE_SPOT = { x0: SPOT.x0, x1: SPOT.x1, z0: SPOT.bankZ0, z1: SPOT.bankZ1, top: LEDGE_Y }
const RISE_WEST = { x0: WESTBANK1.x0, x1: WESTBANK1.x1, z1: WESTBANK1.z1, top: WESTBANK1.top }
const RISE_B2 = { x0: BANK2.x0, x1: BANK2.x1, z0: BANK2.z0, z1: BANK2.z1, top: BANK2.top }
const RISE_BERM = { x: BERM4.x, z: BERM4.z, rx: BERM4.rx, rz: BERM4.rz, top: BERM4.h }
const RISE_M5 = { x: MOUND5.x, z: MOUND5.z, rx: MOUND5.rx, rzN: MOUND5.rzN, rzS: MOUND5.rzS, top: MOUND5.h }
const RISE_APRON = { x0: APRON1.x0, x1: APRON1.x1, z0: APRON1.z0, z1: APRON1.z1, top: APRON1.top }
const RISE_R5 = { x0: RAMP5.x0, x1: RAMP5.x1, z0: RAMP5.z0, z1: RAMP5.z1, top: RAMP5.h }
const RISE_DROP = { x0: DROPIN1.x0, x1: DROPIN1.x1, z0: DROPIN1.z0, z1: DROPIN1.z1, top: DROPIN1.top }
const RISE_Q1 = { x0: QUARTER1.x0, x1: QUARTER1.x1, z0: QUARTER1.z0, z1: QUARTER1.z1, top: QUARTER1.top }

// LEDGES — the worked top across the whole deck, the dark lip seam and the
// bright arris cap on its rim ring, the board-formed face on the ring below
function featLedge(x, z, y, L, rgb) {
    const d = edgeDist(x, z, L.x0, L.x1, L.z0, L.z1)
    const onTop = y >= L.top - 0.4
    if (onTop) {
        rgb.r *= 1.045; rgb.g *= 1.05; rgb.b *= 1.065        // the worked polish — cool and bright
        if (d < FEAT_SEAM) {
            if (d < FEAT_CAP) { rgb.r *= 1.09; rgb.g *= 1.09; rgb.b *= 1.08 }   // the arris cap
            else { rgb.r *= 0.85; rgb.g *= 0.85; rgb.b *= 0.87 }                // the lip seam
        }
    } else if (y >= L.top - 1.6 && d <= FEAT_SEAM) {
        const k = Math.floor(y / 0.8) % 2 ? 0.97 : 1.01       // the board courses
        rgb.r *= 0.88 * k; rgb.g *= 0.88 * k; rgb.b *= 0.90 * k
    }
}

// CURB — precast stone: brighter and cleaner than the pour it sits in, a
// bright cap band on top, the shadow the cap casts on its graded face, dark
// end caps where the curb runs out
function featCurb(x, z, y, rgb) {
    const C = CURB5
    if (x < C.x0 - FEAT_SEAM || x > C.x1 + FEAT_SEAM || z < C.z0 - 2.2 || z > C.z1 + 0.3) return
    rgb.r *= 1.04; rgb.g *= 1.045; rgb.b *= 1.05
    if (y > C.h - 0.18) { rgb.r *= 1.08; rgb.g *= 1.08; rgb.b *= 1.07 }         // the bright cap
    else if (y > 0.05 && y > C.h - 0.5) { rgb.r *= 0.84; rgb.g *= 0.84; rgb.b *= 0.86 }  // its shadow
    if (Math.max(C.x0 - x, x - C.x1, 0) < FEAT_SEAM) { rgb.r *= 0.9; rgb.g *= 0.9; rgb.b *= 0.92 }
}

// BANKS and RAMPS — one rise, two vocabularies. A BANK is pumpable: the swept
// face brightens with the grade (the sun on the slope), the dark toe seam says
// where it leaves the flat, the bright crest cap says where it tops out. A
// RAMP is a transition: the worked sheen is flatter and cooler, the same toe
// and crest lines. Ellipse banks (the berm, the mound) read the same by
// radius; `sheen` is the per-class face brightening per unit of slope.
function featRise(x, z, y, slope, F, sheen, rgb) {
    let inside
    if (F.rx !== undefined) {
        const rz = F.rz !== undefined ? F.rz : (z > F.z ? F.rzN : F.rzS)
        inside = ((x - F.x) / F.rx) ** 2 + ((z - F.z) / rz) ** 2 <= 1.15
    } else {
        inside = edgeDist(x, z, F.x0, F.x1, F.z0 ?? -1e9, F.z1 ?? 1e9) <= FEAT_SEAM
    }
    if (!inside) return
    if (slope > 0.06 && slope < 0.17) { rgb.r *= 0.86; rgb.g *= 0.86; rgb.b *= 0.88 }   // the toe seam
    else if (slope >= 0.17) {
        const k = 1 + Math.min(slope, 0.6) * sheen
        rgb.r *= k; rgb.g *= k * 0.998; rgb.b *= k * 1.004                            // the swept face
    }
    if (y >= F.top - 0.45 && slope < 0.2) { rgb.r *= 1.09; rgb.g *= 1.085; rgb.b *= 1.08 }  // the crest cap
}

// featureLaw — the park's own memory at build time: every named feature wears
// its class's tone and edge. Called after the district dispatch (terminal and
// yards never arrive) and before the transition stain, so the walked stain
// ages the worked sheen the way it ages every face.
function featureLaw(x, z, y, slope, rgb) {
    featLedge(x, z, y, LEDGE_SPOT, rgb)
    featLedge(x, z, y, LEDGE_C4, rgb)
    featLedge(x, z, y, LEDGE_S3, rgb)
    featLedge(x, z, y, LEDGE_D5, rgb)
    featCurb(x, z, y, rgb)
    featRise(x, z, y, slope, RISE_SPOT, 0.10, rgb)
    featRise(x, z, y, slope, RISE_WEST, 0.10, rgb)
    featRise(x, z, y, slope, RISE_B2, 0.10, rgb)
    featRise(x, z, y, slope, RISE_BERM, 0.10, rgb)
    featRise(x, z, y, slope, RISE_M5, 0.10, rgb)
    featRise(x, z, y, slope, RISE_APRON, 0.10, rgb)
    featRise(x, z, y, slope, RISE_R5, 0.05, rgb)
    featRise(x, z, y, slope, RISE_DROP, 0.05, rgb)
    featRise(x, z, y, slope, RISE_Q1, 0.05, rgb)
    return rgb
}

// surfaceLaw — the district's surface language on the mesh's vertex
// palette. rgb is a plain {r,g,b} object mutated in place (art.js reuses
// one object through the fill loop — no allocation per vertex). Applied
// AFTER the district's base pour and BEFORE the depth/slope/mottle laws:
// the identity sets the language, the laws still age it. THE TERMINAL IS
// IDENTITY (#8820 — its key stays untouched, ground and steel alike), and
// so is THE YARDS' pour (#8858): ballast is not concrete — no joints to
// double, no patches to pour; the base pour's wheel-work and gravel-spill
// mottle ARE the district's language, and the law module leaves it
// untouched the way it leaves the terminal's (#8858 composes with #8840).
// The feature pass (#10456) rides between the two: the district sets the
// language, the feature marks the grindable, the laws age both.
export function surfaceLaw(x, z, y, slope, rgb) {
    const key = districtAt(x, z)
    if (key === 'terminal' || key === 'yards') return rgb
    if (key === 'plaza') plazaLaw(x, z, rgb)
    else if (key === 'east') eastLaw(x, z, rgb)
    else if (key === 'quarry') quarryLaw(x, z, rgb)
    else if (key === 'commons') commonsLaw(x, z, rgb)
    else if (key === 'lot') lotLaw(x, z, rgb)
    else if (key === 'crest') crestLaw(x, z, rgb)
    else if (key === 'speedway') speedLaw(x, z, rgb)
    else if (key === 'amphitheatre') amphLaw(x, z, rgb)
    else if (key === 'baths') bathsLaw(x, z, rgb)
    else if (key === 'campus') campusLaw(x, z, rgb)
    featureLaw(x, z, y, slope, rgb)
    transitionStain(x, z, y, slope, rgb)
    return rgb
}

// ── the steel's finish (#8840 item 3) — the rail table ──────────────────
// Rail steel wears its district: galvanized zinc where the water and the
// work yards are (EAST, LOT — cooler, brighter, more metallic), painted
// steel where the park is (PLAZA's faded civic blue-grey — its own current
// look, QUARRY's bone, COMMONS's garden green), and the coping paint per
// district (the ridden lips wear their paint and chip to bare steel at the
// hash's spots). THE TERMINAL keeps its current steel and caps untouched.
// THE YARDS (#8858) is painted freight steel: oxidized red-oxide primer
// over the gantry beam and the worn yard-track — paint over metal, not
// bare (high roughness, low metalness), the cap a shift-hour sodium amber.
// Distinct from wear.js's run scuffs: this is the park's traffic remembered
// at build time, never this run's paint.
// THE SPEEDWAY (#10921) is painted chalk-white: the paling wears the gate's
// own paint — pale, dry, high-roughness over low-metalness (paint over metal,
// the yards' own read) — and the cap is the noon sky's pale cyan.
export const STEEL_FINISH = {
    plaza:    { bar: { color: 0x6e767f, roughness: 0.50, metalness: 0.60 }, coping: { color: 0x8a94a0, roughness: 0.55, metalness: 0.45 }, cap: 0xf2b13c },
    east:     { bar: { color: 0x9aa4ae, roughness: 0.34, metalness: 0.78 }, coping: { color: 0x7d8894, roughness: 0.42, metalness: 0.62 }, cap: 0xb8c2cc },
    quarry:   { bar: { color: 0xb0a894, roughness: 0.58, metalness: 0.30 }, coping: { color: 0xc2b49a, roughness: 0.60, metalness: 0.22 }, cap: 0xd8b46a },
    commons:  { bar: { color: 0x6a7a5e, roughness: 0.62, metalness: 0.25 }, coping: { color: 0x74845f, roughness: 0.62, metalness: 0.20 }, cap: 0x8aa06a },
    lot:      { bar: { color: 0x8e959c, roughness: 0.38, metalness: 0.72 }, coping: { color: 0x767d84, roughness: 0.45, metalness: 0.58 }, cap: 0xf2d13c },
    terminal: { bar: { color: 0x6e767f, roughness: 0.50, metalness: 0.60 }, coping: { color: 0x6e767f, roughness: 0.50, metalness: 0.60 }, cap: 0xf2b13c },
    yards:    { bar: { color: 0x7d4a38, roughness: 0.62, metalness: 0.22 }, coping: { color: 0x6e4232, roughness: 0.66, metalness: 0.18 }, cap: 0xe89a3c },
    crest:    { bar: { color: 0x8a9298, roughness: 0.42, metalness: 0.60 }, coping: { color: 0x79828a, roughness: 0.46, metalness: 0.55 }, cap: 0xcfd6d2 },
    speedway: { bar: { color: 0xd9d5c7, roughness: 0.58, metalness: 0.18 }, coping: { color: 0xc7c3b3, roughness: 0.60, metalness: 0.15 }, cap: 0x9fc8bc },
    amphitheatre: { bar: { color: 0xa8703c, roughness: 0.48, metalness: 0.42 }, coping: { color: 0x96622f, roughness: 0.52, metalness: 0.38 }, cap: 0xd98a6a },
    // #11081 — the baths' steel: waterworks galvanized over rust-stained
    // coping stone (the tank's own weathering — the rim rail's kind 'coping'
    // reads as pale stone gone rust at the joints), the cap the low gold sun
    baths:      { bar: { color: 0x8a9490, roughness: 0.45, metalness: 0.55 }, coping: { color: 0xb0a184, roughness: 0.62, metalness: 0.20 }, cap: 0xe6c473 },
    // #11141 — the campus' steel: dark evergreen-bronze bar over pale
    // limestone coping (the quad's own palette — the roof's coping line reads
    // as the block's own trim, the deck rail as the dorm's iron), the cap the
    // academy's gold (the banner's own)
    campus:     { bar: { color: 0x4a5a48, roughness: 0.52, metalness: 0.48 }, coping: { color: 0xd0cab8, roughness: 0.66, metalness: 0.12 }, cap: 0xc8a84a },
    // #11229 — the viaduct's steel: weathered iron, the gate's own metal one
    // step lighter, caps the same pale iron as the east's coping. The span
    // rail stood outside every mapped footprint, so districtAt fell it back
    // to the plaza and its latch-point caps wore the plaza's signal yellow —
    // stray dots on an otherwise muted sheet (the 852eac3/30ab40f sheets).
    viaduct:    { bar: { color: 0x565c62, roughness: 0.52, metalness: 0.55 }, coping: { color: 0x666c72, roughness: 0.55, metalness: 0.45 }, cap: 0xb9c0c4 },
}

// steelFor — the finish table's entry for a rail: its district's bar/coping
// material colors + cap. The kind picks bar vs coping paint; the terminal's
// row is byte-identical to the current single material (#8820 untouched).
export function steelFor(rail) {
    const mx = (rail.ax + rail.bx) / 2, mz = (rail.az + rail.bz) / 2
    let key = districtAt(mx, mz)
    // #11229 — the viaduct's steel is its own: inside the look's footprint the
    // rail wears the viaduct's iron, not the plaza default districtAt falls
    // back to outside every mapped footprint (the span rail's yellow caps)
    if (key === 'plaza' && mx >= VIAD_LOOK.footprint.x0 && mx < VIAD_LOOK.footprint.x1 && mz > VIAD_LOOK.footprint.z0 && mz < VIAD_LOOK.footprint.z1) key = 'viaduct'
    const f = STEEL_FINISH[key] || STEEL_FINISH.plaza
    return { key, bar: f.bar, coping: f.coping, cap: f.cap }
}