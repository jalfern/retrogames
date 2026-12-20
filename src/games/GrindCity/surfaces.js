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

import { EAST_LOOK, QUARRY_LOOK, COMMONS_LOOK, LOT_LOOK, TERMINAL_LOOK, YARDS_LOOK, COMMONS_WALKERS } from './ambience.js'
import { RAILS, railClosest } from './park.js'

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
// x = 288 stands on ballast, never on the terminal's terrazzo. West of the
// East District, beyond the footprints' z bounds, or past the yards' east
// edge is the plaza's own ground — the default language, byte-identical to
// what it was before.
export function districtAt(x, z) {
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
export function surfaceLaw(x, z, y, slope, rgb) {
    const key = districtAt(x, z)
    if (key === 'terminal' || key === 'yards') return rgb
    if (key === 'plaza') plazaLaw(x, z, rgb)
    else if (key === 'east') eastLaw(x, z, rgb)
    else if (key === 'quarry') quarryLaw(x, z, rgb)
    else if (key === 'commons') commonsLaw(x, z, rgb)
    else if (key === 'lot') lotLaw(x, z, rgb)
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
export const STEEL_FINISH = {
    plaza:    { bar: { color: 0x6e767f, roughness: 0.50, metalness: 0.60 }, coping: { color: 0x8a94a0, roughness: 0.55, metalness: 0.45 }, cap: 0xf2b13c },
    east:     { bar: { color: 0x9aa4ae, roughness: 0.34, metalness: 0.78 }, coping: { color: 0x7d8894, roughness: 0.42, metalness: 0.62 }, cap: 0xb8c2cc },
    quarry:   { bar: { color: 0xb0a894, roughness: 0.58, metalness: 0.30 }, coping: { color: 0xc2b49a, roughness: 0.60, metalness: 0.22 }, cap: 0xd8b46a },
    commons:  { bar: { color: 0x6a7a5e, roughness: 0.62, metalness: 0.25 }, coping: { color: 0x74845f, roughness: 0.62, metalness: 0.20 }, cap: 0x8aa06a },
    lot:      { bar: { color: 0x8e959c, roughness: 0.38, metalness: 0.72 }, coping: { color: 0x767d84, roughness: 0.45, metalness: 0.58 }, cap: 0xf2d13c },
    terminal: { bar: { color: 0x6e767f, roughness: 0.50, metalness: 0.60 }, coping: { color: 0x6e767f, roughness: 0.50, metalness: 0.60 }, cap: 0xf2b13c },
    yards:    { bar: { color: 0x7d4a38, roughness: 0.62, metalness: 0.22 }, coping: { color: 0x6e4232, roughness: 0.66, metalness: 0.18 }, cap: 0xe89a3c },
}

// steelFor — the finish table's entry for a rail: its district's bar/coping
// material colors + cap. The kind picks bar vs coping paint; the terminal's
// row is byte-identical to the current single material (#8820 untouched).
export function steelFor(rail) {
    const key = districtAt((rail.ax + rail.bx) / 2, (rail.az + rail.bz) / 2)
    const f = STEEL_FINISH[key] || STEEL_FINISH.plaza
    return { key, bar: f.bar, coping: f.coping, cap: f.cap }
}