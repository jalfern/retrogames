// BRITANNIA — the land texture. The modern tiles shade from a smooth value
// noise keyed to WORLD position, not tile-local position: neighbouring tiles
// sample the same field, so the land reads as soft, continuous terrain with
// large patches of tone — never the per-pixel salt-and-pepper static the old
// per-block hash gave (#1146), and never a repeating tile stamp, because there
// is no fixed per-tile pattern to repeat. Pure math (no canvas) so the grain
// gate in britanniacheck measures the very shades the renderer paints.
export const TILE = 32
export const SUB = 2            // 2x2 sub-blocks per tile (16px each)
export const NOISE_CELL = 96    // world px per noise cell (~3 tiles) -> soft, large patches

// per-terrain base colors: 0 sea, 1 grass, 2 marsh, 3 rock, 4 hill, 5 forest,
// 6 heath, 7 plains, 8 coast/sand — each [dark, mid, light]
export const TERR = [
    ['#123a63', '#1a4c7e', '#25639b'],
    ['#27521f', '#316527', '#3d7a31'],
    ['#3d4a24', '#4a5a2c', '#586a37'],
    ['#4c4636', '#5d5744', '#6e6752'],
    ['#54564f', '#666a61', '#787d73'],
    ['#1c3d18', '#264f20', '#316229'],
    ['#46523a', '#556247', '#647354'],
    ['#6d7a3f', '#7f8d4c', '#92a15b'],
    ['#b7a267', '#c9b57a', '#dcc98e'],
]

export const hash2 = (x, y, s) => {
    let h = (x * 374761393 + y * 668265263 + s * -1640531527) | 0
    h = (h ^ (h >>> 13)) * 1274126177
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const smooth = t => t * t * (3 - 2 * t)
const lerp = (a, b, t) => a + (b - a) * t

// smooth value noise in [0,1] over world pixels: a coarse random grid (one
// value per NOISE_CELL x NOISE_CELL), bilinearly interpolated. Terrain-
// independent — it is one shared lighting/relief field the whole land renders
// through its own palette.
export function worldNoise(wx, wy, cell = NOISE_CELL) {
    const fx = wx / cell
    const fy = wy / cell
    const ix = Math.floor(fx)
    const iy = Math.floor(fy)
    const a = lerp(hash2(ix, iy, 0), hash2(ix + 1, iy, 0), smooth(fx - ix))
    const b = lerp(hash2(ix, iy + 1, 0), hash2(ix + 1, iy + 1, 0), smooth(fx - ix))
    return lerp(a, b, smooth(fy - iy))
}

// which shade a world point takes: 0 dark, 1 mid, 2 light
export function shadeAt(wx, wy) {
    const n = worldNoise(wx, wy)
    if (n > 0.62) return 2
    if (n < 0.38) return 0
    return 1
}

// built-up wash (#1135): cottage-grey mortar pulled into the terrain palette
// around a gate-town, proportionally to the town score. Pure string math.
export const MORTAR = [104, 100, 92]

export function mixHex(hex, rgb, t) {
    const r = Math.round(parseInt(hex.slice(1, 3), 16) + (rgb[0] - parseInt(hex.slice(1, 3), 16)) * t)
    const g = Math.round(parseInt(hex.slice(3, 5), 16) + (rgb[1] - parseInt(hex.slice(3, 5), 16)) * t)
    const b = Math.round(parseInt(hex.slice(5, 7), 16) + (rgb[2] - parseInt(hex.slice(5, 7), 16)) * t)
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')
}

// hex-to-hex mix (#7370): the edge fringe blends two TERR entries, both hex
export function mixHexTo(hexA, hexB, t) {
    const p = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
    const [ar, ag, ab] = p(hexA), [br, bg, bb] = p(hexB)
    const m = (x, y) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0')
    return '#' + m(ar, br) + m(ag, bg) + m(ab, bb)
}

export function builtPalette(base, s) {
    const t = 0.55 * Math.min(1, s)
    return base.map(h => mixHex(h, MORTAR, t))
}

// which sub-block of a town tile reads as darker cobble grout — seeded by
// tile + block so the paving never shimmers between frames
export function cobbleBlock(tx, ty, bx, by) {
    return hash2(tx * 3 + bx, ty * 7 + by, 5) > 0.62
}

// stone grain (#5242): rock and hill were the frame's largest and flattest
// surfaces — three noise shades over a flat fill read as concrete slabs, the
// one surface with no material language. The grain is seeded per tile from the
// tile's own palette: crack polylines in a darkened dark tone, chip specks in
// the light tone, and a relief wedge that darkens the downhill half of the
// world-noise slope so ridges lean into the light. Pure math (no canvas) so
// britanniacheck gates the very strokes the renderer paints. Tile-local px.
export function stoneGrain(tx, ty, v = 3) {
    const wx = tx * TILE + TILE / 2, wy = ty * TILE + TILE / 2
    const [lo, mid, hi] = TERR[v]
    // boulder mass (#6008): the slab reads as clustered stone, not a speckled
    // field — seeded centres + radii, colours in the tile's OWN palette. The
    // renderer lights each with the canopy's language: lit rim top-left,
    // shadowed body bottom-right. Deterministic and per-tile seeded like the
    // rest of the grain, so britanniacheck's variety law still bites.
    const boulders = []
    // mixHex takes (hex, rgb[], t) — hi is a hex string, so parse it once
    const hiRgb = [1, 3, 5].map(i => parseInt(hi.slice(i, i + 2), 16))
    for (let i = 0; i < 3; i++) {
        // Raised-mass language (#12736): the body sits LIGHTER than the slab it
        // stands on — a mass darker than its ground reads as a hole (the crater
        // look this replaced). Tint still seeded per boulder so a cluster is not
        // three clones; ry gives each mass its own settle so no two are ovals.
        const body = mixHex(mid, hiRgb, 0.35 + hash2(tx, ty, 79 + i) * 0.4)
        boulders.push({
            x: 7 + hash2(tx, ty, 61 + i) * (TILE - 14),
            y: 7 + hash2(tx, ty, 67 + i) * (TILE - 14),
            r: 5 + hash2(tx, ty, 73 + i) * 4,
            ry: 0.68 + hash2(tx, ty, 89 + i) * 0.24,
            body,
            litC: mixHex(hi, [240, 244, 235], 0.22),
            darkC: mixHex(body, [14, 16, 20], 0.5),
            // ground-contact shadow: the slab's dark tone, drawn offset down-right
            // under the mass so the boulder sits ON the rock instead of in it
            shadowC: mixHex(lo, [0, 0, 0], 0.45),
        })
    }
    const cracks = []
    for (let i = 0; i < 2; i++) {
        // a crack walks 4 seeded steps from a seeded edge point toward the tile
        // (sub-pixel start: an integer start only carries 5 bits an axis, and
        // neighbouring tiles would share stamps by birthday alone)
        let x = hash2(tx, ty, 21 + i) * TILE
        let y = 1 + hash2(tx, ty, 25 + i) * (TILE - 2)
        const line = [[x, y]]
        for (let k = 0; k < 3; k++) {
            x += Math.floor((hash2(tx, ty, 31 + i * 4 + k) - 0.5) * 10)
            y += Math.floor((hash2(tx, ty, 37 + i * 4 + k) - 0.5) * 10)
            x = Math.max(1, Math.min(TILE - 2, x))
            y = Math.max(1, Math.min(TILE - 2, y))
            line.push([x, y])
        }
        cracks.push(line)
    }
    // mineral glints (#6008): seated on the boulder rims, not scattered over
    // the slab — a uniform 1px scatter read as sensor noise at cabinet scale.
    // Same seeded angles as before (variety law), half light half dark, in the
    // stone's own palette on both sides.
    const chips = []
    for (let i = 0; i < 8; i++) {
        const b = boulders[i % boulders.length]
        const ang = hash2(tx, ty, 41 + i) * Math.PI * 2
        chips.push([
            Math.max(1, Math.min(TILE - 2, Math.round(b.x + Math.cos(ang) * (b.r - 1)))),
            Math.max(1, Math.min(TILE - 2, Math.round(b.y + Math.sin(ang) * (b.r * 0.8 - 1)))),
        ])
    }
    // relief: the noise gradient says which way the ridge falls; the downhill
    // half of the dominant axis takes a soft shadow in the tile's own dark.
    const e = 24
    const gx = worldNoise(wx + e, wy) - worldNoise(wx - e, wy)
    const gy = worldNoise(wx, wy + e) - worldNoise(wx, wy - e)
    let wedge = null
    const steep = Math.max(Math.abs(gx), Math.abs(gy))
    if (steep > 0.05) {
        const a = Math.min(0.16, steep * 0.55)
        if (Math.abs(gx) >= Math.abs(gy)) {
            wedge = { x: gx < 0 ? 0 : TILE / 2, y: 0, w: TILE / 2, h: TILE, a }
        } else {
            wedge = { x: 0, y: gy < 0 ? 0 : TILE / 2, w: TILE, h: TILE / 2, a }
        }
        wedge.c = mixHex(lo, [10, 12, 16], 0.55)
    }
    return {
        cracks, chips, boulders, wedge,
        crackC: mixHex(lo, [12, 10, 8], 0.22),
        chipC: mixHex(hi, [240, 244, 235], 0.35),
        speckC: mixHex(lo, [0, 0, 0], 0.5),
        midC: mid,
    }
}

// stone mottle (#5242): the slab's mineral body. Tile-local marks read as
// stamps at cabinet scale — the #1146 lesson again — so the mottle rides a
// SECOND smooth field keyed to world position at a finer cell (24px): four
// 16px quadrants per tile, each overlaid light or dark by the field's value.
// Continuous across tile borders like the shade field, never a stamp.
export const MOTTLE_CELL = 24
export function stoneMottle(tx, ty) {
    const a = []
    for (let k = 0; k < 4; k++) {
        const wx = tx * TILE + (k % 2) * (TILE / 2) + TILE / 4
        const wy = ty * TILE + Math.floor(k / 2) * (TILE / 2) + TILE / 4
        a.push(Math.max(-0.13, Math.min(0.13, (worldNoise(wx, wy, MOTTLE_CELL) - 0.5) * 0.52)))
    }
    return a
}

// ground grain (#6658): grass, marsh, heath, plains and coast were the last
// surfaces that were pure shade blocks — flat paper next to the boulder masses
// (#6008 gave rock/hill their material). The ground grain gives each its own
// material language in the tile's OWN palette tones: grass tufts (blade
// strokes leaning off a seeded base), marsh reeds + standing pools, heath
// sprigs, plains dash, coast ripple lines + shell flecks. Seeded per tile from
// hash2 like the stone grain, and clustered rather than scattered — a uniform
// scatter reads as sensor noise at cabinet scale (#6008 lesson). Pure math (no
// canvas) so britanniacheck gates the very strokes the renderer paints.
// Tile-local px. pal = the [lo, mid, hi] the renderer fills this tile with
// (built-up towns pass the mortar-washed palette so paving stays coherent).
export function groundGrain(tx, ty, v, pal) {
    const [lo, hi] = [pal[0], pal[2]]
    const dark = mixHex(lo, [0, 0, 0], 0.32)
    const lite = mixHex(hi, [255, 255, 255], 0.2)
    const g = { dark, lite }
    const pt = (s, m = 3) => [
        m + Math.floor(hash2(tx, ty, s) * (TILE - m * 2)),
        m + Math.floor(hash2(tx, ty, s + 1) * (TILE - m * 2)),
    ]
    if (v === 1) {
        // grass: three tuft clusters, each 2-3 blades leaning up off the base
        g.tufts = []
        for (let i = 0; i < 3; i++) {
            const [x, y] = pt(101 + i * 4)
            const blades = []
            const n = 2 + (hash2(tx, ty, 103 + i * 4) > 0.5 ? 1 : 0)
            for (let k = 0; k < n; k++) blades.push([k - 1, -2 - Math.floor(hash2(tx, ty, 107 + i * 4 + k) * 2)])
            g.tufts.push({ x, y, blades })
        }
        if (hash2(tx, ty, 113) > 0.6) g.tufts.push({ ...pt(117), blades: [[0, -3]] })
    } else if (v === 2) {
        // marsh: reed strokes standing out of the mud, plus two standing pools
        g.reeds = []
        for (let i = 0; i < 4; i++) {
            const [x, y] = pt(131 + i * 4)
            g.reeds.push([x, y, 3 + Math.floor(hash2(tx, ty, 133 + i * 4) * 2)])
        }
        g.poolC = mixHex(lo, [8, 18, 26], 0.5)
        g.pools = []
        for (let i = 0; i < 2; i++) {
            const [x, y] = pt(151 + i * 6)
            g.pools.push([x, y, 3, 2])
        }
    } else if (v === 6) {
        // heath: low sprig dots, dark body with a few lit tips
        g.sprigs = []
        for (let i = 0; i < 6; i++) g.sprigs.push(pt(171 + i * 4))
        g.lit = []
        for (let i = 0; i < 2; i++) g.lit.push(pt(191 + i * 4))
    } else if (v === 7) {
        // plains: wind-combed dash, sparse — trodden ground, not meadow
        g.dashes = []
        for (let i = 0; i < 3; i++) {
            const [x, y] = pt(211 + i * 4)
            g.dashes.push([x, y, hash2(tx, ty, 213 + i * 4) > 0.5 ? 2 : 1])
        }
    } else if (v === 8) {
        // coast: wind ripple lines combed across the sand, shell flecks between
        g.ripples = []
        for (let i = 0; i < 2; i++) {
            const y0 = 8 + Math.floor(hash2(tx, ty, 231 + i * 8) * (TILE - 16))
            const x0 = 4 + Math.floor(hash2(tx, ty, 233 + i * 8) * 8)
            const line = [[x0, y0]]
            for (let k = 1; k < 4; k++) line.push([x0 + k * 6, y0 + (k % 2 ? 1 : -1)])
            g.ripples.push(line)
        }
        g.shells = []
        for (let i = 0; i < 2; i++) g.shells.push(pt(251 + i * 4))
    }
    return g
}

// canopy mass (#8527): the forest was the one biome surface with no material
// language — four hardcoded identical circles per tile, a polka-dot stamp on
// flat green while rock/hill (#5242/#6008) and the ground biomes (#6658) each
// carried seeded grain. canopyGrain gives the canopy the stone masses'
// language: 3-5 clustered blobs per tile at seeded radii, body tinted inside
// TERR[5]'s own tones, lit rim top-left and shadowed body bottom-right like the
// boulders, a ground-contact shadow and an occasional trunk fleck so the mass
// sits ON the forest floor. Seeded per tile from hash2 like the rest of the
// grain (variety law), pure math (no canvas) so britanniacheck can gate it.
// Tile-local px.
export function canopyGrain(tx, ty) {
    const [lo, mid, hi] = TERR[5]
    // mixHex takes (hex, rgb[], t) — lo is a hex string, so parse it once
    const loRgb = [1, 3, 5].map(i => parseInt(lo.slice(i, i + 2), 16))
    const trees = []
    const n = 3 + Math.floor(hash2(tx, ty, 311) * 3)
    for (let i = 0; i < n; i++) {
        trees.push({
            x: 6 + hash2(tx, ty, 313 + i * 6) * (TILE - 12),
            y: 6 + hash2(tx, ty, 317 + i * 6) * (TILE - 12),
            r: 2.6 + hash2(tx, ty, 331 + i * 6) * 2.6,
            // per-blob tint so a cluster is not clones, in the canopy's tones
            body: mixHex(mid, loRgb, 0.25 + hash2(tx, ty, 337 + i * 6) * 0.4),
            litC: mixHex(hi, [214, 240, 198], 0.3),
            darkC: mixHex(lo, [0, 0, 0], 0.45),
            trunk: hash2(tx, ty, 349 + i * 6) > 0.78,
        })
    }
    return {
        trees,
        shadowC: 'rgba(8, 18, 8, 0.3)',
        trunkC: mixHex(lo, [0, 0, 0], 0.6),
    }
}

// biome-edge fringe (#7370): terrain types met on hard full-contrast
// stair-steps — every pair flipped on a straight 32px tile edge with zero
// transition pixels, so the land read as a collage of colored squares. Each
// side of a tile whose neighbour is a DIFFERENT land biome grows a seeded
// fringe of the neighbour's tones along the shared edge: 2px marks, density
// falling off inland, a seeded wobble so the band itself is never a line.
// Both tiles meeting at an edge grow their own fringe, so the shared band is
// mottled with both palettes instead of seamed. Pure math (no canvas) keyed
// to tile + neighbour only — deterministic, never shimmers between frames.
// side: 0=N 1=E 2=S 3=W. Returns [x, y, c] marks, tile-local px; c is a
// palette index: 0 neighbour mid, 1 neighbour mid->lo blend, 2 neighbour lo.
export const FRINGE_DEPTH = 6
export function edgeFringe(tx, ty, side) {
    const marks = []
    const salt = 301 + side * 17
    const horiz = side % 2 === 1 // E/W: depth runs along x, marks walk y
    for (let d = 0; d < FRINGE_DEPTH; d++) {
        // density falls off with depth: heavy at the edge, thin inland
        const p = 0.5 - d * 0.07
        for (let u = 0; u < TILE; u += 2) {
            // wobble the along-edge coordinate so the band edge is never straight
            const wob = Math.floor((hash2(tx, ty, salt + u + d * 7) - 0.5) * 3)
            const uu = u + wob
            if (uu < 0 || uu >= TILE - 1) continue
            if (hash2(tx, ty, salt * 3 + u * 5 + d * 11) > p) continue
            // E/S grow inland from the far edge; -2 keeps every 2px mark inside
            const depth = side === 1 || side === 2 ? TILE - 2 - d : d
            marks.push(horiz ? [depth, uu, d < 2 ? 0 : d < 4 ? 1 : 2]
                : [uu, depth, d < 2 ? 0 : d < 4 ? 1 : 2])
        }
    }
    return marks
}

// the exact shades the renderer paints for the tile at world (tx,ty): the
// SUB x SUB block centers, so the grain gate measures the real output
export function blockShades(tx, ty) {
    const out = []
    const bs = TILE / SUB
    const wx0 = tx * TILE
    const wy0 = ty * TILE
    for (let by = 0; by < SUB; by++) for (let bx = 0; bx < SUB; bx++) {
        out.push(shadeAt(wx0 + (bx + 0.5) * bs, wy0 + (by + 0.5) * bs))
    }
    return out
}
