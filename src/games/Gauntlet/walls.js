// GAUNTLET walls — the pure half of the corridor look (issue #275 item 2).
// index.jsx's drawView renders exactly what this module decides, and
// gauntletcheck proves the decisions in plain Node. No canvas at import.
//
// The real cabinet corridors read as raised brick courses, and the whole
// maze is lit by the hero's torch: the stone is bright around him and falls
// away to dark toward the screen's edge. A flat, evenly-lit wall reads as a
// smudge; a lit, two-toned course reads as stone you could touch. The
// DECISIONS live here; the pixels are index.jsx's.

import { CFG } from './sim.js'

// the torch's reach in cells: full bright at the hero, dark past this.
// (the overhead view is ~16x12.5 cells, so this covers the screen and fades
// at its edges rather than the maze's far corners)
export const TORCH_REACH = CFG.torchReach

// the maze never goes fully black: the ambient the stone keeps out of reach.
// High enough that the whole dungeon's brickwork reads at a glance, the way
// the cabinet's uniformly-lit halls do — the torch pool is the warm accent on
// top of a visible maze, not the only thing keeping it from a void. Raised
// 0.5 -> 0.62 (QA art pass #6508): at 0.5 the far stone sank to a smudge and
// the maze only read inside the torch pool.
export const AMBIENT = 0.62

// torch brightness at a point, in [0,1]: 1 at the hero, falling to 0 at
// TORCH_REACH cells away. Monotonic in distance (never brighter the farther
// you get).
export function torch(dx, dy, reach = TORCH_REACH) {
    if (reach <= 0) return 1
    const d = Math.hypot(dx, dy)
    return Math.max(0, Math.min(1, 1 - d / reach))
}

// #rrggbb -> [r,g,b]
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))

// light a stone colour by the torch: full colour at light=1, the dim ambient
// at light=0. Monotonic in light — no channel ever darkens as it brightens.
export function litColor(stone, light, ambient = AMBIENT) {
    const [r, g, b] = hex(stone)
    const m = ambient + (1 - ambient) * light
    return [r, g, b].map((v) => Math.round(v * m))
}

// the two mortar tones per material: the dark recess + the light bevel that
// catches the torch. Both come from the material (so every world reads as its
// own stone), and they are never the same colour — a one-tone course is the
// flat look this pass is removing.
export function mortarTones(mat) {
    return { recess: mat.mortar, bevel: mat.lite }
}

// #4628 — the masonry itself wears the world: courses and joint breaks differ
// per material, so Fire's running brick, Water's laid plates, the swamps'
// cobble and Death's Keep monoliths are structurally distinct, not one bond
// re-tinted. A 16px face with a 2px cap gives 14px of stone: a bond's course
// heights plus a 2px two-toned line between courses must fill exactly 14.
// The DECISIONS live here (gauntletcheck proves them); the pixels are index.jsx's.
export const BONDS = {
    brick: { courses: [6, 6], breaks: [[8], [4, 12]] },           // running bond (classic)
    cobble: { courses: [6, 6], breaks: [[4, 8, 12], [4, 8, 12]] }, // small squat blocks
    plate: { courses: [4, 3, 3], breaks: [[8], [4], [12]] },       // thin laid plates
    slab: { courses: [14], breaks: [[]] },                           // one great block
}
const WORLD_BOND = { red: 'brick', green: 'cobble', blue: 'plate', purple: 'slab', iron: 'plate', teal: 'cobble', arcane: 'slab', sand: 'brick', gold: 'plate', obsidian: 'slab' }

// the bond for a world material; adjacent worlds (the walking order) never
// share one, so every stair down changes how the stone is laid.
export function bondFor(name) {
    return BONDS[WORLD_BOND[name] || 'brick']
}

// an rgb triple as a CSS colour
export const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`

// #4293 — the floor is dark ground of the SAME material as its walls, lit by
// the hero's torch: corridors near him read as laid flagstone instead of void,
// and ten worlds stop sharing one black floor. The floor keeps a lower ambient
// than the walls AND a darkened stone, so at every torch level it stays below
// the wall bodies — raised brick remains the brightest thing in the frame.
// 0.2 -> 0.55 (QA art pass #6508): at 0.2 the far floor multiplied to near
// black and every corridor outside the pool was a void; 0.55 keeps the slab
// tones, seams and grain visible screen-wide while staying under every wall
// tone (0.66-scaled dark stone x 0.55 < 0.62 ambient dark stone).
export const FLOOR_AMBIENT = 0.55

// a stone colour scaled toward black, as #rrggbb
const scaleHex = (stone, k) => '#' + hex(stone)
    .map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join('')

export function floorTones(mat) {
    return { a: scaleHex(mat.dark, 0.66), b: scaleHex(mat.dark, 0.55), seam: mat.mortar }
}

// #5187 — floor grain: every world's ground wears the marks of the stone it
// was cut from. The grain follows the world's bond — ash flecks and ember
// catches on brick, grit on cobble, fine scuff lines on laid plates, chips on
// the Keep's monoliths — so adjacent worlds never share a floor texture
// either. The counts are what index.jsx paints per slab; a floor with no
// marks at all is the flat void this pass removes (gauntletcheck proves both).
const FLOOR_GRAIN = {
    brick: { flecks: 3, catch: 1, scratch: 0, chip: 0 },
    cobble: { flecks: 4, catch: 1, scratch: 0, chip: 0 },
    plate: { flecks: 1, catch: 0, scratch: 2, chip: 0 },
    slab: { flecks: 1, catch: 1, scratch: 0, chip: 1 },
}
export function floorGrain(name) {
    return FLOOR_GRAIN[WORLD_BOND[name] || 'brick']
}

// the sum of a colour's channels — brighter stone has a higher lum. The
// check uses it to prove the torch actually changes how a wall reads.
export const lum = (c) => c[0] + c[1] + c[2]
