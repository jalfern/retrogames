// EMBERWOOD — every texture is painted at runtime into small canvases, then
// wrapped by the renderer as NearestFilter CanvasTextures. Original pixel art
// in a dusk-amber vale palette; nothing copied from any existing game.

import { SCREENS } from './world.js' // #9799: the journey map reads the registry's screen names

const mk = (w, h) => {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const g = c.getContext('2d')
    g.imageSmoothingEnabled = false
    return [c, g]
}

// #1511 Jon called the art too pixelated. The buffers already render at device
// resolution (#829) — the chunkiness lives in the textures themselves: 16px
// tiles stretched ~4.5x on a phone buffer. Every texture is painted into its
// small canvas exactly as before (determinism and the sim are untouched), then
// the whole tree is doubled to a crisp 2x canvas at the end: same art, half
// the pixel chunk, no nearest-neighbor stretch across a device-sized quad.
// Texture dimensions never drive world size (the renderer hardcodes its quad
// planes), so doubling is geometry-safe.
const up2 = (c) => {
    const b = document.createElement('canvas')
    b.width = c.width * 2; b.height = c.height * 2
    const g = b.getContext('2d')
    g.imageSmoothingEnabled = false
    g.drawImage(c, 0, 0, b.width, b.height)
    return b
}
const doubleTree = (o) => {
    if (o instanceof HTMLCanvasElement) return up2(o)
    if (Array.isArray(o)) return o.map(doubleTree)
    if (o && typeof o === 'object') {
        const r = {}
        for (const k of Object.keys(o)) r[k] = doubleTree(o[k])
        return r
    }
    return o
}
export { up2 }

// #5716 art pass: the declared identity is a "dusk-amber vale" but the frame
// read navy/cold — every texture is painted from cool-leaning literals and the
// void behind the island was slate blue. One deterministic grade at the end of
// makeTextures warms every canvas (R +8%, G +2%, B −15%): greens tip to
// yellow-green, blues to teal, greys to warm grey, so the vale finally sits
// under the amber sun the renderer already places in the scene. Same art, same
// dimensions, visual-only — the sim never sees these pixels.
const warmGrade = (c) => {
    const g = c.getContext('2d')
    const d = g.getImageData(0, 0, c.width, c.height)
    const px = d.data
    for (let i = 0; i < px.length; i += 4) {
        px[i] = Math.min(255, px[i] * 1.08)
        px[i + 1] = Math.min(255, px[i + 1] * 1.02)
        px[i + 2] = Math.min(255, px[i + 2] * 0.85)
    }
    g.putImageData(d, 0, 0)
    return c
}
const gradeTree = (o) => {
    if (o instanceof HTMLCanvasElement) return warmGrade(o)
    if (Array.isArray(o)) return o.map(gradeTree)
    if (o && typeof o === 'object') {
        const r = {}
        for (const k of Object.keys(o)) r[k] = gradeTree(o[k])
        return r
    }
    return o
}

let seedN = 12345
const rnd = () => { seedN = (seedN * 16807) % 2147483647; return (seedN - 1) / 2147483646 }

const shade = (hex, amt) => {
    const n = parseInt(hex.slice(1), 16)
    const r = Math.max(0, Math.min(255, (n >> 16) + amt))
    const gg = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt))
    const b = Math.max(0, Math.min(255, (n & 255) + amt))
    return `rgb(${r},${gg},${b})`
}

const speckle = (g, w, h, hex, n, amt) => {
    for (let i = 0; i < n; i++) {
        g.fillStyle = shade(hex, Math.floor((rnd() - 0.5) * amt))
        g.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h), 1, 1)
    }
}

// ---------------- tiles 16x16 ----------------
export function makeTextures() {
    seedN = 555
    const T = {}

    const tile = (base, grain = 26) => {
        const [c, g] = mk(16, 16)
        g.fillStyle = base; g.fillRect(0, 0, 16, 16)
        speckle(g, 16, 16, base, grain, 22)
        return c
    }

    T.grass = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#3e7d3a'; g.fillRect(0, 0, 16, 16)
        for (let i = 0; i < 40; i++) {
            const x = Math.floor(rnd() * 16), y = Math.floor(rnd() * 16)
            g.fillStyle = rnd() < 0.5 ? '#48913f' : '#356a32'
            g.fillRect(x, y, 1, 2)
        }
        return c
    })()
    T.grassDark = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#2f5f2d'; g.fillRect(0, 0, 16, 16)
        for (let i = 0; i < 34; i++) {
            g.fillStyle = rnd() < 0.5 ? '#39713a' : '#274f26'
            g.fillRect(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 1, 2)
        }
        return c
    })()
    T.tallgrass = (() => {
        const [c, g] = mk(16, 16)
        // #2440: opaque grass base under the blades. The floor tiles are plain
        // opaque Lambert — transparent texels sampled black, so every tile read
        // as dark squares. Solid base (no rnd() draws: this texture is built in
        // a seeded sequence and extra calls would shift every later texture).
        g.fillStyle = '#356a32'; g.fillRect(0, 0, 16, 16)
        // #9644: crop rows — a furrow shadow at the foot and golden heads on
        // the blade tips, so the plot reads as tilled grain, not bare sticks.
        // (Seven rnd() draws as before: #2440's seeded sequence must not shift.)
        g.fillStyle = '#2a5428'; g.fillRect(0, 13, 16, 3)
        for (let x = 1; x < 15; x += 2) {
            const hgt = 7 + Math.floor(rnd() * 5)
            g.fillStyle = '#6fae4e'
            g.fillRect(x, 16 - hgt, 1, hgt)
            g.fillStyle = '#8cc45f'
            g.fillRect(x, 16 - hgt, 1, 2)
            g.fillStyle = '#d9c06a'
            g.fillRect(x, 16 - hgt, 1, 1)
            g.fillStyle = '#4c8438'
            g.fillRect(x + 1, 16 - hgt + 2, 1, hgt - 2)
        }
        return c
    })()
    T.path = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#9b8254'; g.fillRect(0, 0, 16, 16)
        speckle(g, 16, 16, '#9b8254', 46, 30)
        g.fillStyle = '#8a714a'; g.fillRect(3, 5, 2, 1); g.fillRect(9, 11, 3, 1)
        return c
    })()
    T.water = (() => {
        // #7108 art pass: the pond used to read as slatted boards — a flat
        // base + straight 5px-pitch slats + a few static sparkles. This pass
        // repaints it as water: depth gradient (sun-lit top edge, deep trough),
        // short irregular crests with a dark trough beneath, and scattered
        // glints. Same 16x16 source canvas, same 12 rnd() calls, same pipeline.
        const [c, g] = mk(16, 16)
        g.fillStyle = '#2c5e86'; g.fillRect(0, 0, 16, 16)
        g.fillStyle = '#3a6f99'; g.fillRect(0, 0, 16, 3)   // lit crest band near the top
        g.fillStyle = '#234a6e'; g.fillRect(0, 12, 16, 4)  // deep trough
        const rows = [3, 6, 9, 12]
        for (const y of rows) {
            const x0 = 1 + Math.floor(rnd() * 11)
            const len = 3 + Math.floor(rnd() * 4)
            g.fillStyle = '#5d9cc4'
            g.fillRect(x0, y, len, 1)
            g.fillStyle = '#1d425e'
            g.fillRect(x0, y + 1, len, 1)
        }
        const glints = [1, 5, 10, 14]
        for (const y of glints) {
            g.fillStyle = '#b8e0f0'
            g.fillRect(1 + Math.floor(rnd() * 14), y, 2, 1)
        }
        return c
    })()
    T.stone = tile('#6b6b78')
    T.stoneDark = tile('#4e4e5c')
    T.floor = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#565263'; g.fillRect(0, 0, 16, 16)
        g.strokeStyle = '#484454'; g.strokeRect(0.5, 0.5, 15, 15)
        speckle(g, 16, 16, '#565263', 20, 16)
        return c
    })()
    // #7392 art pass: the undergrounds' floor is moss-over-stone, not the vale's
    // lawn — the same tile read dark still says "cave", and the moss patches
    // keep the bramble-hollow green without the flat-grass slab read.
    T.dungeonFloor = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#37333f'; g.fillRect(0, 0, 16, 16)
        g.fillStyle = '#2c4a2e'
        g.fillRect(1, 2, 4, 3); g.fillRect(10, 5, 5, 3); g.fillRect(4, 11, 4, 3)
        g.fillStyle = '#24402a'
        g.fillRect(2, 3, 2, 1); g.fillRect(12, 6, 2, 1); g.fillRect(5, 12, 2, 1)
        g.strokeStyle = '#2a2731'; g.strokeRect(0.5, 0.5, 15, 15)
        speckle(g, 16, 16, '#3d3947', 18, 14)
        return c
    })()
    // #8488 dark-room floor seams: the dungeonFloor's own seam stroke is DARKER
    // than the stone (#2a2731 on #37333f), so under the dark rooms' hemi 0.62 /
    // sun 0.12 the grid reads at zero contrast and the path is guesswork. This
    // is the emissive twin — black stone, pale seam strokes — worn as an
    // emissiveMap by dark-room floor tiles whose intensity sync() eases with
    // the hero's distance, so the stone grid reads a few tiles around the
    // player and the room stays dark beyond. Dots are FIXED coordinates, never
    // speckle(): the seeded art stream must not shift for the textures below.
    T.floorSeam = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#000000'; g.fillRect(0, 0, 16, 16)
        g.strokeStyle = '#8d84a6'; g.lineWidth = 1
        g.strokeRect(0.5, 0.5, 15, 15)
        g.fillStyle = '#464152'
        g.fillRect(5, 6, 1, 1); g.fillRect(11, 4, 1, 1); g.fillRect(7, 12, 1, 1)
        return c
    })()
    T.wall = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#3a3745'; g.fillRect(0, 0, 16, 16)
        g.fillStyle = '#4b4758'
        g.fillRect(1, 1, 6, 3); g.fillRect(9, 1, 6, 3)
        g.fillRect(1, 6, 4, 3); g.fillRect(7, 6, 8, 3)
        g.fillRect(1, 11, 7, 3); g.fillRect(10, 11, 5, 3)
        return c
    })()
    T.wallTop = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#5c586b'; g.fillRect(0, 0, 16, 16)
        speckle(g, 16, 16, '#5c586b', 24, 18)
        return c
    })()
    T.rock = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#7a7688'; g.fillRect(0, 0, 16, 16)
        g.fillStyle = '#8d8999'; g.fillRect(3, 2, 10, 4)
        speckle(g, 16, 16, '#7a7688', 30, 24)
        return c
    })()
    T.bush = (() => {
        const [c, g] = mk(14, 10)
        g.clearRect(0, 0, 14, 10)
        g.fillStyle = '#245c28'; g.beginPath(); g.arc(9, 6, 4.5, 0, 7); g.fill()
        g.fillStyle = '#2f7433'; g.beginPath(); g.arc(4, 6, 4, 0, 7); g.fill()
        g.fillStyle = '#3d8a3c'; g.beginPath(); g.arc(6, 4, 3, 0, 7); g.fill()
        g.fillStyle = '#6fae4e'; g.fillRect(5, 2, 1, 1); g.fillRect(9, 3, 1, 1)
        g.fillStyle = '#1c4620'; g.fillRect(3, 8, 8, 1)
        return c
    })()
    T.tree = (() => {
        const [c, g] = mk(24, 30)
        g.clearRect(0, 0, 24, 30)
        g.fillStyle = '#5a3d24'; g.fillRect(10, 22, 4, 8)
        g.fillStyle = '#245c28'; g.beginPath(); g.arc(12, 13, 10, 0, 7); g.fill()
        g.fillStyle = '#2f7433'; g.beginPath(); g.arc(10, 11, 7, 0, 7); g.fill()
        g.fillStyle = '#3d8a3c'; g.beginPath(); g.arc(9, 9, 4, 0, 7); g.fill()
        g.fillStyle = '#1c4620'; g.beginPath(); g.arc(16, 16, 5, 0, 7); g.fill()
        return c
    })()
    // #7985 the skirt's margins wear their own country: the old billboards were
    // the vale's tree plus an OPAQUE rock slab, so caves grew forest and the
    // snowline grew broadleaves. These three are transparent silhouettes in
    // neutral stone grey — the skirt tints them per region (tone.prop), so the
    // cave's crags read brown-dark, the snowline's cold blue, the vale's green.
    T.boulder = (() => {
        const [c, g] = mk(16, 12)
        g.clearRect(0, 0, 16, 12)
        g.fillStyle = '#8a8698'
        g.beginPath()
        g.moveTo(1, 12); g.lineTo(2, 7); g.lineTo(5, 4); g.lineTo(9, 3)
        g.lineTo(13, 5); g.lineTo(15, 9); g.lineTo(15, 12); g.closePath(); g.fill()
        g.fillStyle = '#a09cb0'; g.fillRect(5, 4, 4, 2); g.fillRect(9, 5, 2, 1)
        g.fillStyle = '#6e6a7c'; g.fillRect(2, 9, 3, 3); g.fillRect(12, 8, 3, 4)
        speckle(g, 16, 12, '#8a8698', 12, 8)
        return c
    })()
    T.spire = (() => {
        const [c, g] = mk(18, 26)
        g.clearRect(0, 0, 18, 26)
        // a crag spire: three stacked tapered shards, crevices between
        g.fillStyle = '#7f7b8d'
        g.beginPath()
        g.moveTo(3, 26); g.lineTo(4, 16); g.lineTo(2, 15); g.lineTo(6, 8)
        g.lineTo(5, 7); g.lineTo(9, 1); g.lineTo(12, 6); g.lineTo(11, 8)
        g.lineTo(15, 16); g.lineTo(13, 17); g.lineTo(15, 26); g.closePath(); g.fill()
        g.fillStyle = '#9894a8'; g.fillRect(8, 2, 2, 4); g.fillRect(6, 9, 2, 5); g.fillRect(11, 17, 2, 6)
        g.fillStyle = '#5d5969'; g.fillRect(4, 15, 8, 1); g.fillRect(6, 7, 6, 1); g.fillRect(9, 1, 1, 5)
        speckle(g, 18, 26, '#7f7b8d', 16, 12)
        return c
    })()
    T.dead = (() => {
        const [c, g] = mk(24, 30)
        g.clearRect(0, 0, 24, 30)
        // a cold-country dead tree: bare trunk, four bare branches, no canopy
        g.fillStyle = '#6b6779'
        g.fillRect(11, 12, 3, 18)
        g.fillRect(6, 10, 6, 2); g.fillRect(4, 7, 3, 4)
        g.fillRect(13, 8, 6, 2); g.fillRect(18, 5, 3, 4)
        g.fillRect(8, 16, 4, 2); g.fillRect(7, 19, 2, 3)
        g.fillRect(14, 14, 4, 2); g.fillRect(17, 11, 2, 4)
        g.fillStyle = '#848093'; g.fillRect(11, 12, 1, 16)
        g.fillStyle = '#514d5e'; g.fillRect(11, 26, 3, 4); g.fillRect(9, 29, 7, 1)
        return c
    })()
    T.fence = (() => {
        const [c, g] = mk(16, 16)
        g.clearRect(0, 0, 16, 16)
        g.fillStyle = '#7c5a34'; g.fillRect(2, 4, 2, 10); g.fillRect(12, 4, 2, 10)
        g.fillRect(0, 6, 16, 2); g.fillRect(0, 11, 16, 2)
        return c
    })()
    T.house = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#8a6a44'; g.fillRect(0, 0, 16, 16)
        g.fillStyle = '#75573a'
        for (let y = 2; y < 16; y += 4) g.fillRect(0, y, 16, 1)
        g.fillStyle = '#3c2c1c'; g.fillRect(6, 9, 4, 7)
        g.fillStyle = '#ffd27a'; g.fillRect(2, 3, 3, 3)
        return c
    })()
    T.roof = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#a04a3c'; g.fillRect(0, 0, 16, 16)
        // #9644: courses, not a grid — a lit lip over each shingle row and a
        // seam staggered per course, so the roof reads as overlapped tiles at
        // diorama scale instead of a flat red checker.
        g.fillStyle = '#84382e'
        for (let y = 3; y < 16; y += 4) g.fillRect(0, y, 16, 1)
        g.fillStyle = '#c06052'
        for (let y = 1; y < 16; y += 4) g.fillRect(0, y, 16, 1)
        g.fillStyle = '#6e2c24'
        for (let y = 0; y < 16; y += 4) for (let x = (y % 8 === 0 ? 3 : 7); x < 16; x += 8) g.fillRect(x, y + 1, 1, 2)
        return c
    })()
    // #9644: the market awning — red/cream stripes with a scalloped hem.
    T.awning = (() => {
        const [c, g] = mk(16, 12)
        for (let x = 0; x < 16; x += 4) { g.fillStyle = (x / 4) % 2 ? '#e8d8b0' : '#c8503c'; g.fillRect(x, 0, 4, 9) }
        g.fillStyle = '#e8d8b0'; for (let x = 0; x < 16; x += 4) g.fillRect(x, 9, 3, 3)
        g.fillStyle = '#c8503c'; for (let x = 1; x < 16; x += 4) g.fillRect(x, 9, 2, 2)
        g.fillStyle = '#8a3628'; g.fillRect(0, 0, 16, 1)
        return c
    })()
    T.bridge = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#8a6236'; g.fillRect(0, 0, 16, 16)
        g.fillStyle = '#6e4c28'
        for (let x = 0; x < 16; x += 4) g.fillRect(x, 0, 1, 16)
        g.fillStyle = '#5a3d20'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1)
        return c
    })()
    T.sign = (() => {
        const [c, g] = mk(16, 16)
        g.clearRect(0, 0, 16, 16)
        g.fillStyle = '#6e4c28'; g.fillRect(7, 8, 2, 8)
        g.fillStyle = '#a5813f'; g.fillRect(2, 2, 12, 8)
        g.fillStyle = '#7c5f2c'; g.fillRect(2, 2, 12, 1); g.fillRect(2, 9, 12, 1)
        g.fillStyle = '#4a3818'
        g.fillRect(4, 4, 8, 1); g.fillRect(4, 6, 6, 1)
        return c
    })()
    T.crack = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#4e4a5a'; g.fillRect(0, 0, 16, 16)
        speckle(g, 16, 16, '#4e4a5a', 20, 14)
        g.strokeStyle = '#26232e'; g.lineWidth = 1
        g.beginPath(); g.moveTo(8, 0); g.lineTo(6, 5); g.lineTo(10, 9); g.lineTo(7, 16); g.stroke()
        g.beginPath(); g.moveTo(6, 5); g.lineTo(2, 8); g.moveTo(10, 9); g.lineTo(14, 12); g.stroke()
        return c
    })()
    T.door = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#5a3d24'; g.fillRect(1, 2, 14, 14)
        g.fillStyle = '#46301c'; g.fillRect(1, 2, 14, 1)
        g.fillStyle = '#ffd27a'; g.fillRect(12, 9, 2, 2)
        return c
    })()
    T.doorBig = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#6e6550'; g.fillRect(0, 0, 16, 16)
        g.fillStyle = '#56503e'; g.fillRect(2, 2, 12, 12)
        g.fillStyle = '#c9a24a'; g.fillRect(7, 7, 2, 4); g.fillRect(5, 9, 6, 2)
        return c
    })()
    T.plate = (() => {
        const [c, g] = mk(16, 16)
        g.clearRect(0, 0, 16, 16)
        g.strokeStyle = '#c9a24a'; g.lineWidth = 2
        g.beginPath(); g.arc(8, 8, 5, 0, 7); g.stroke()
        return c
    })()
    T.switchP = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#3a3745'; g.fillRect(2, 2, 12, 12)
        g.fillStyle = '#c94a4a'; g.fillRect(6, 5, 4, 6)
        return c
    })()
    T.portal = (() => {
        const [c, g] = mk(16, 16)
        g.clearRect(0, 0, 16, 16)
        g.fillStyle = '#7ad7ff'; g.beginPath(); g.arc(8, 8, 6, 0, 7); g.fill()
        g.fillStyle = '#bff2ff'; g.beginPath(); g.arc(8, 8, 3, 0, 7); g.fill()
        g.fillStyle = '#2c5e86'; g.beginPath(); g.arc(8, 8, 1, 0, 7); g.fill()
        return c
    })()
    T.stairs = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#2b2833'; g.fillRect(0, 0, 16, 16)
        g.fillStyle = '#191720'
        g.fillRect(2, 2, 12, 3); g.fillRect(4, 6, 8, 3); g.fillRect(6, 10, 4, 4)
        return c
    })()
    // ---- act two: Ashfell biome ----
    T.ash = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#6f6a72'; g.fillRect(0, 0, 16, 16)
        for (let i = 0; i < 38; i++) {
            const x = Math.floor(rnd() * 16), y = Math.floor(rnd() * 16)
            g.fillStyle = rnd() < 0.5 ? '#7b7680' : '#615c66'
            g.fillRect(x, y, 1, 2)
        }
        g.fillStyle = '#8d8894'; g.fillRect(3, 6, 2, 1); g.fillRect(11, 12, 3, 1)
        g.fillStyle = '#4e4a54'; g.fillRect(7, 2, 1, 1); g.fillRect(13, 8, 1, 1)
        return c
    })()
    T.crag = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#2c2733'; g.fillRect(0, 0, 16, 16)
        g.fillStyle = '#3a3342'
        g.fillRect(1, 2, 6, 4); g.fillRect(9, 1, 5, 3)
        g.fillRect(2, 8, 5, 4); g.fillRect(10, 7, 4, 5)
        g.fillStyle = '#1c1822'
        g.fillRect(7, 0, 1, 8); g.fillRect(8, 6, 1, 9); g.fillRect(0, 6, 3, 1)
        g.fillStyle = '#571f14'; g.fillRect(12, 12, 2, 1)
        return c
    })()
    // #7752 the snowline: ashfell at altitude. Same 16x16 pipeline as the
    // warm ash, but the palette flips cool — pale drifted floor, snow-capped
    // crag, and a soft radial flake for the falling-snow strips.
    T.snowAsh = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#aeb6c2'; g.fillRect(0, 0, 16, 16)
        for (let i = 0; i < 38; i++) {
            const x = Math.floor(rnd() * 16), y = Math.floor(rnd() * 16)
            g.fillStyle = rnd() < 0.5 ? '#bcc4cf' : '#9aa3b0'
            g.fillRect(x, y, 1, 2)
        }
        g.fillStyle = '#c8cfd9'; g.fillRect(3, 6, 2, 1); g.fillRect(11, 12, 3, 1)
        g.fillStyle = '#8b94a2'; g.fillRect(7, 2, 1, 1); g.fillRect(13, 8, 1, 1)
        return c
    })()
    // #9221 scout round 6: the summit's own floor and tufts — pale wind-scoured
    // crag with fixed grain and hairline cracks, and dry straw tufts for the
    // '“' tiles (the vale's green brush is the wrong country up here). ZERO rnd()
    // calls in both: the texture bank is one seeded sequence (#2440) and an
    // inserted texture that draws would shift every texture defined after it.
    T.summitRock = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#87817a'; g.fillRect(0, 0, 16, 16)
        const speck = [[2, 1], [7, 3], [12, 2], [4, 6], [9, 5], [14, 7], [1, 9], [6, 10], [11, 12], [3, 14], [8, 13], [13, 10], [5, 2], [10, 8], [15, 4], [2, 12], [7, 7], [12, 14]]
        for (let i = 0; i < speck.length; i++) {
            g.fillStyle = i % 2 ? '#948d84' : '#767068'
            g.fillRect(speck[i][0], speck[i][1], 1, 2)
        }
        g.fillStyle = '#655f57'; g.fillRect(2, 4, 4, 1); g.fillRect(9, 10, 5, 1); g.fillRect(5, 13, 3, 1)
        g.fillStyle = '#a29b91'; g.fillRect(12, 3, 2, 1); g.fillRect(4, 8, 1, 1)
        return c
    })()
    T.summitTuft = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#7a7264'; g.fillRect(0, 0, 16, 16)
        for (let x = 1; x < 15; x += 2) {
            const hgt = 7 + (x * 5 % 5)
            g.fillStyle = '#a89c78'
            g.fillRect(x, 16 - hgt, 1, hgt)
            g.fillStyle = '#c0b488'
            g.fillRect(x, 16 - hgt, 1, 2)
        }
        return c
    })()
    T.snowCrag = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#5a6270'; g.fillRect(0, 0, 16, 16)
        g.fillStyle = '#6b7382'
        g.fillRect(1, 2, 6, 4); g.fillRect(9, 1, 5, 3)
        g.fillRect(2, 8, 5, 4); g.fillRect(10, 7, 4, 5)
        g.fillStyle = '#454c59'
        g.fillRect(7, 0, 1, 8); g.fillRect(8, 6, 1, 9); g.fillRect(0, 6, 3, 1)
        // snow caps riding the top edge of every crag block
        g.fillStyle = '#cfd6df'
        g.fillRect(1, 2, 6, 1); g.fillRect(9, 1, 5, 1)
        g.fillRect(2, 8, 5, 1); g.fillRect(10, 7, 4, 1)
        g.fillRect(1, 3, 1, 1); g.fillRect(13, 2, 1, 1)
        return c
    })()
    T.snowflake = (() => {
        const [c, g] = mk(16, 16)
        const grad = g.createRadialGradient(8, 8, 0.5, 8, 8, 7.5)
        grad.addColorStop(0, 'rgba(238,243,250,0.95)')
        grad.addColorStop(0.55, 'rgba(224,232,242,0.55)')
        grad.addColorStop(1, 'rgba(214,224,238,0)')
        g.fillStyle = grad; g.fillRect(0, 0, 16, 16)
        return c
    })()
    // #1623 the burned cinder face: chared basalt with ember seams — reads as
    // "climbable only by the CINDERSTEP" at a glance, distinct from plain
    // stone and cool crag.
    T.cinderface = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#241a16'; g.fillRect(0, 0, 16, 16)
        g.fillStyle = '#33241d'
        g.fillRect(1, 1, 6, 4); g.fillRect(9, 2, 6, 3)
        g.fillRect(2, 7, 5, 4); g.fillRect(10, 8, 4, 5)
        g.fillStyle = '#160f0c'
        g.fillRect(7, 0, 1, 9); g.fillRect(8, 7, 1, 8); g.fillRect(0, 5, 4, 1); g.fillRect(9, 6, 6, 1)
        g.fillStyle = '#c9502a'; g.fillRect(7, 3, 1, 3); g.fillRect(8, 10, 1, 3); g.fillRect(0, 12, 2, 1)
        g.fillStyle = '#ff8a4c'; g.fillRect(7, 4, 1, 1); g.fillRect(8, 11, 1, 1)
        return c
    })()
    T.doorHeart = (() => {
        const [c, g] = mk(16, 16)
        g.fillStyle = '#4e4658'; g.fillRect(0, 0, 16, 16)
        g.fillStyle = '#39324a'; g.fillRect(2, 2, 12, 12)
        g.fillStyle = '#b8742e'
        g.fillRect(7, 6, 2, 2); g.fillRect(5, 8, 2, 2); g.fillRect(9, 8, 2, 2)
        g.fillRect(6, 10, 4, 2); g.fillRect(7, 12, 2, 1)
        g.fillStyle = '#ffd27a'; g.fillRect(7, 7, 1, 1)
        return c
    })()
    // #1063 the wind-rune reads as WIND at a glance: three cyan gust strokes on
    // a deep-indigo plate, curled tips staggered like motion — never the red
    // button-block of an arrow switch.
    T.runeGust = (() => {
        const [c, g] = mk(12, 12)
        g.clearRect(0, 0, 12, 12)
        g.fillStyle = '#1d2740'; g.fillRect(1, 1, 10, 10)
        g.fillStyle = '#121a30'; g.fillRect(2, 2, 8, 8)
        g.fillStyle = '#8ce0ff'
        g.fillRect(3, 3, 5, 1); g.fillRect(8, 3, 1, 2)          // top gust, curl down
        g.fillRect(3, 5, 6, 1); g.fillRect(9, 4, 1, 3)          // mid gust, longest
        g.fillRect(3, 7, 4, 1); g.fillRect(7, 7, 1, 2)          // low gust, curl down
        g.fillStyle = '#d6f6ff'
        g.fillRect(3, 5, 3, 1)                                  // bright core of the mid gust
        return c
    })()
    T.brazier = [0, 1].map(f => {
        const [c, g] = mk(12, 16)
        g.clearRect(0, 0, 12, 16)
        g.fillStyle = '#4a4452'; g.fillRect(4, 9, 4, 5)
        g.fillStyle = '#332e3c'; g.fillRect(3, 13, 6, 2)
        g.fillStyle = '#5c5464'; g.fillRect(2, 6, 8, 3)
        g.fillStyle = f ? '#ff9a3c' : '#c9613a'
        g.fillRect(4, f ? 1 : 2, 4, f ? 5 : 4)
        g.fillStyle = f ? '#ffd87a' : '#ff9a3c'
        g.fillRect(5, f ? 2 : 3, 2, 2)
        return c
    })
    T.vent = (() => {
        const [c, g] = mk(14, 12)
        g.clearRect(0, 0, 14, 12)
        g.fillStyle = '#1f1b26'; g.fillRect(2, 3, 10, 8)
        g.fillStyle = '#332e3c'; g.fillRect(1, 2, 12, 2); g.fillRect(1, 10, 12, 1)
        g.fillStyle = '#6fae4e'; g.fillRect(4, 5, 2, 2); g.fillRect(8, 7, 2, 2)
        g.fillStyle = '#8cc45f'; g.fillRect(5, 5, 1, 1); g.fillRect(9, 7, 1, 1)
        g.fillStyle = '#15121b'; g.fillRect(3, 6, 8, 1)
        return c
    })()
    T.ventSealed = (() => {
        const [c, g] = mk(14, 12)
        g.clearRect(0, 0, 14, 12)
        g.fillStyle = '#2c2733'; g.fillRect(2, 3, 10, 8)
        g.fillStyle = '#4a4452'; g.fillRect(3, 4, 8, 2); g.fillRect(4, 7, 6, 3)
        g.strokeStyle = '#7b7680'; g.strokeRect(2.5, 3.5, 9, 7)
        return c
    })()
    T.gust = (() => {
        const [c, g] = mk(16, 16)
        g.clearRect(0, 0, 16, 16)
        g.strokeStyle = 'rgba(220,240,255,0.9)'; g.lineWidth = 2
        g.beginPath(); g.arc(5, 8, 5.5, -1.2, 1.2); g.stroke()
        g.beginPath(); g.arc(8, 8, 4.5, -1.0, 1.0); g.stroke()
        g.strokeStyle = 'rgba(160,215,255,0.7)'; g.lineWidth = 1
        g.beginPath(); g.arc(6, 8, 3, -0.9, 0.9); g.stroke()
        return c
    })()

    // ------- hero: 4 dirs x (idle, walk1, walk2, stop1, stop2, turn1, turn2, slash, draw) -------
    const hero = (dir, pose) => {
        const [c, g] = mk(16, 18)
        g.clearRect(0, 0, 16, 18)
        const body = '#2e7d4f', bodyD = '#1f5c39', skin = '#e8b48a', hair = '#6b4226'
        const back = dir === 'up'
        // legs
        g.fillStyle = bodyD
        if (pose === 'w1') { g.fillRect(5, 13, 2, 4); g.fillRect(9, 14, 2, 3) }
        else if (pose === 'w2') { g.fillRect(5, 14, 2, 3); g.fillRect(9, 13, 2, 4) }
        else if (pose === 'stop1') { g.fillRect(4, 15, 2, 2); g.fillRect(10, 15, 2, 2) } // brace: wide, knees bent
        else if (pose === 'stop2') { g.fillRect(4, 14, 2, 3); g.fillRect(10, 14, 2, 3) } // settle: wide, rising
        else { g.fillRect(5, 14, 2, 3); g.fillRect(9, 14, 2, 3) }
        // #8054 stop/turn accents (ART.md Rule 2, the PRINCE's stage-2 model):
        // the brace crouches the upper body a pixel into the bent knees; the
        // pivot leans the head a pixel into the new facing while the torso
        // stays. Cosmetics only — render.js owns the accent windows and the sim
        // never sees these poses.
        const brace = pose === 'stop1' ? 1 : 0
        const hx = pose === 'turn2' ? (dir === 'left' ? -1 : dir === 'right' ? 1 : 0) : 0
        const hy = brace + (pose === 'turn2' ? (dir === 'down' ? 1 : dir === 'up' ? -1 : 0) : 0)
        // torso
        g.fillStyle = body; g.fillRect(4, 7 + brace, 8, 7)
        g.fillStyle = bodyD; g.fillRect(4, 12 + brace, 8, 2)
        // #1511 the hero is the vale's focus: a sunlit seam and a buckle read at
        // double resolution instead of one flat green slab.
        g.fillStyle = '#46a86c'; g.fillRect(4, 7 + brace, 8, 1)
        // belt
        g.fillStyle = '#8a6236'; g.fillRect(4, 11 + brace, 8, 1)
        g.fillStyle = '#c9a24a'; g.fillRect(7, 11 + brace, 2, 1)
        // head
        g.fillStyle = skin; g.fillRect(5 + hx, 2 + hy, 6, 5)
        g.fillStyle = hair; g.fillRect(4 + hx, 1 + hy, 8, 2)
        if (!back) { g.fillRect(4 + hx, 2 + hy, 1, 3); g.fillRect(11 + hx, 2 + hy, 1, 3) }
        if (!back && dir !== 'up') { g.fillStyle = '#222'; g.fillRect((dir === 'left' ? 6 : 9) + hx, 4 + hy, 1, 1) }
        if (back) { g.fillStyle = hair; g.fillRect(5 + hx, 3 + hy, 6, 3) }
        // arms + sword
        if (pose === 'slash') {
            g.fillStyle = skin
            if (dir === 'left') g.fillRect(2, 8, 2, 2)
            else if (dir === 'right') g.fillRect(12, 8, 2, 2)
            else g.fillRect(dir === 'up' ? 7 : 12, 5, 2, 2)
            // #1511 a bright blade on the slash pose — the swing's verb must
            // read at a glance (the swipe arc is additive and easy to miss).
            g.fillStyle = '#e8f4ff'
            if (dir === 'left') { g.fillRect(0, 9, 2, 1); g.fillRect(1, 8, 1, 1) }
            else if (dir === 'right') { g.fillRect(14, 9, 2, 1); g.fillRect(14, 8, 1, 1) }
            else if (dir === 'up') { g.fillRect(7, 3, 1, 2); g.fillRect(8, 4, 1, 1) }
            else { g.fillRect(8, 12, 1, 2); g.fillRect(9, 12, 1, 1) }
        }
        if (pose === 'draw') {
            g.fillStyle = '#8a6236'
            g.fillRect(dir === 'left' ? 1 : 13, 6, 1, 6)
            g.fillStyle = '#e8e2d0'
            g.fillRect(dir === 'left' ? 2 : 12, 8, 3, 1)
        }
        return c
    }
    T.hero = {}
    for (const d of ['left', 'right', 'up', 'down']) {
        T.hero[d] = {
            idle: hero(d, 'idle'), w1: hero(d, 'w1'), w2: hero(d, 'w2'),
            stop1: hero(d, 'stop1'), stop2: hero(d, 'stop2'),
            turn1: hero(d, 'turn1'), turn2: hero(d, 'turn2'),
            slash: hero(d, 'slash'), draw: hero(d, 'draw'),
        }
    }

    // ---------------- the hero's scarf (ART.md Rule 2) ----------------
    // Ash's trailing element: an ember-red scarf the renderer chains plate by
    // plate so it whips with the motion and settles after it — the sash the
    // character bar asks for. Four plates: a wrap knot, two alternating weave
    // strips, and a fringed tip in the vale's amber. Ours, in the hero's own
    // palette family — crimson against the tunic green, amber picking up the
    // dusk light, and neither the tunic nor the hurt blink.
    const scarfPlate = (() => {
        const base = '#b0403a', dark = '#7e2c28', lit = '#d8615a', fringe = '#e0a34e'
        const knot = (() => {
            const [c, g] = mk(5, 5)
            g.fillStyle = dark; g.fillRect(0, 1, 5, 3)
            g.fillStyle = base; g.fillRect(1, 0, 3, 5)
            g.fillStyle = lit; g.fillRect(1, 1, 2, 1)
            g.fillStyle = dark; g.fillRect(0, 2, 5, 1) // the wrap seam
            return c
        })()
        const strip = (weave) => {
            const [c, g] = mk(7, 4)
            g.fillStyle = weave ? base : dark; g.fillRect(0, 0, 7, 4)
            g.fillStyle = weave ? lit : base; g.fillRect(0, 0, 7, 1) // sunlit top edge
            g.fillStyle = dark; g.fillRect(weave ? 3 : 5, 1, 1, 3) // weave seam, alternating side
            return c
        }
        const tip = (() => {
            const [c, g] = mk(6, 6)
            g.fillStyle = base; g.fillRect(0, 0, 5, 4)
            g.fillStyle = lit; g.fillRect(0, 0, 5, 1)
            g.fillStyle = fringe // the amber fringe threads, off the far edge
            g.fillRect(5, 0, 1, 2)
            g.fillRect(4, 4, 1, 2)
            g.fillRect(2, 4, 1, 2)
            return c
        })()
        return { knot, a: strip(true), b: strip(false), tip }
    })()
    T.scarf = scarfPlate

    // ---------------- enemies ----------------
    T.cinder = [0, 1].map(f => {
        const [c, g] = mk(14, 14)
        g.clearRect(0, 0, 14, 14)
        g.fillStyle = '#5c2f2f'; g.beginPath(); g.arc(7, 8, 5, 0, 7); g.fill()
        g.fillStyle = '#8a4030'; g.beginPath(); g.arc(6, 7, 3, 0, 7); g.fill()
        g.fillStyle = '#ff9a3c'
        g.fillRect(5, f ? 2 : 3, 1, 3); g.fillRect(8, f ? 3 : 1, 1, 3)
        g.fillStyle = '#ffd27a'; g.fillRect(6, f ? 1 : 2, 1, 2)
        g.fillStyle = '#1a0d0d'; g.fillRect(5, 8, 1, 1); g.fillRect(8, 8, 1, 1)
        return c
    })
    T.bat = [0, 1].map(f => {
        const [c, g] = mk(14, 10)
        g.clearRect(0, 0, 14, 10)
        g.fillStyle = '#3d2c52'; g.beginPath(); g.arc(7, 6, 3, 0, 7); g.fill()
        g.fillStyle = '#57406f'
        if (f) { g.fillRect(0, 2, 5, 2); g.fillRect(9, 2, 5, 2) }
        else { g.fillRect(0, 6, 5, 2); g.fillRect(9, 6, 5, 2) }
        g.fillStyle = '#ff5c5c'; g.fillRect(6, 5, 1, 1); g.fillRect(8, 5, 1, 1)
        return c
    })
    T.spitter = [0, 1].map(f => {
        const [c, g] = mk(14, 14)
        g.clearRect(0, 0, 14, 14)
        g.fillStyle = '#2f6d5c'; g.beginPath(); g.arc(7, 8, 5, 0, 7); g.fill()
        g.fillStyle = '#458f76'; g.beginPath(); g.arc(6, 7, 3, 0, 7); g.fill()
        g.fillStyle = '#bfff9e'; g.fillRect(5, 4, 1, 1); g.fillRect(8, 4, 1, 1)
        if (f) { g.fillStyle = '#8ce0ff'; g.beginPath(); g.arc(7, 1, 2, 0, 7); g.fill() }
        g.fillStyle = '#12332b'; g.fillRect(6, 8, 2, 1)
        return c
    })
    T.husk = [0, 1].map(f => {
        const [c, g] = mk(16, 16)
        g.clearRect(0, 0, 16, 16)
        g.fillStyle = '#5e5544'; g.fillRect(3, 3, 10, 11)
        g.fillStyle = '#79705c'; g.fillRect(4, 4, 8, 8)
        g.fillStyle = '#9d9578'; g.fillRect(5, f ? 5 : 6, 6, 3)
        g.fillStyle = '#2b2618'; g.fillRect(6, 8, 1, 1); g.fillRect(9, 8, 1, 1)
        g.fillStyle = '#453f30'; g.fillRect(3, 13, 4, 3); g.fillRect(9, 13, 4, 3)
        return c
    })
    T.wisp = [0, 1].map(f => {
        const [c, g] = mk(12, 12)
        g.clearRect(0, 0, 12, 12)
        g.fillStyle = f ? 'rgba(160,220,255,0.85)' : 'rgba(120,190,255,0.6)'
        g.beginPath(); g.arc(6, 6, 4, 0, 7); g.fill()
        g.fillStyle = '#eaffff'; g.beginPath(); g.arc(5, 5, 1.5, 0, 7); g.fill()
        return c
    })
    T.sprig = [
        (() => { const [c, g] = mk(12, 12); g.clearRect(0, 0, 12, 12); g.fillStyle = '#5f8f45'; g.fillRect(5, 8, 2, 3); g.fillRect(3, 9, 6, 2); return c })(),
        (() => {
            const [c, g] = mk(12, 14)
            g.clearRect(0, 0, 12, 14)
            g.fillStyle = '#4c8438'; g.fillRect(4, 6, 4, 6)
            g.fillStyle = '#7ab052'; g.fillRect(3, 2, 2, 5); g.fillRect(7, 2, 2, 5); g.fillRect(5, 0, 2, 4)
            g.fillStyle = '#d9ff8a'; g.fillRect(5, 7, 1, 1); g.fillRect(7, 7, 1, 1)
            return c
        })(),
    ]
    T.tuskroot = [0, 1, 2, 3].map(f => {
        const [c, g] = mk(16, 16)
        g.clearRect(0, 0, 16, 16)
        // #877 repaint: a rooted log-boar at final aspect (no vertical stretch;
        // body sits in rows 3..15 like its 12x10 sim footprint). Snout on the
        // texture right = screen west, matching the billboard's mirror rule.
        const tele = f === 2, charge = f === 3
        const bob = f === 1 ? 1 : 0
        const head = charge ? 11 : tele ? 10 : 8 // snout-top row: rage lowers it
        // tail flick
        g.fillStyle = '#5a3d24'; g.fillRect(1, 6 - (charge ? 1 : 0), 2, 2)
        g.fillStyle = '#6e4c28'; g.fillRect(1, 5 - (charge ? 1 : 0), 1, 1)
        // log body (rounded)
        const by = 4 + (charge ? 1 : 0) + bob
        g.fillStyle = '#5a3d24'; g.fillRect(2, by, 12, 9)
        g.fillStyle = '#6e4c28'; g.fillRect(3, by - 1, 10, 1); g.fillRect(3, by + 9, 10, 1)
        // bark grain + top light
        g.fillStyle = '#82603a'; g.fillRect(4, by + 1, 8, 1)
        g.fillStyle = '#422c1a'
        g.fillRect(5, by + 2, 1, 6); g.fillRect(8, by + 1, 1, 5); g.fillRect(11, by + 3, 1, 4)
        if (charge) g.fillRect(6, by + 5, 1, 3)
        // knot
        g.fillStyle = '#422c1a'; g.fillRect(9, by + 3, 2, 2)
        g.fillStyle = '#6e4c28'; g.fillRect(10, by + 3, 1, 1)
        // mossy mane (ruffles when it paws)
        g.fillStyle = '#245c28'; g.fillRect(3, by, 9, 1)
        g.fillStyle = '#3d8a3c'; g.fillRect(4, by - 1, 8, 1)
        g.fillStyle = '#6fae4e'; g.fillRect(5, by - 2, 1, 1); g.fillRect(9, by - 2, 1, 1)
        if (tele) { g.fillStyle = '#6fae4e'; g.fillRect(7, by - 3, 1, 1); g.fillRect(11, by - 2, 1, 1) }
        // root-feet: two-beat gait, reach forward on the charge, paw when telegraphing
        g.fillStyle = '#422c1a'
        if (charge) { g.fillRect(11, 13, 2, 2); g.fillRect(2, 13, 2, 3); g.fillRect(6, 14, 2, 2) }
        else if (tele) { g.fillRect(11, 13, 2, 1); g.fillRect(12, 14, 1, 1); g.fillRect(3, 13, 2, 3); g.fillRect(7, 13, 2, 2) }
        else if (f === 0) { g.fillRect(3, 13, 2, 3); g.fillRect(7, 14, 2, 2); g.fillRect(10, 13, 2, 2) }
        else { g.fillRect(3, 13, 2, 2); g.fillRect(7, 13, 2, 2); g.fillRect(10, 13, 2, 3) }
        if (tele) { g.fillStyle = '#9b8254'; g.fillRect(12, 15, 1, 1); g.fillRect(14, 14, 1, 1) } // pawing dirt
        if (charge) { g.fillStyle = '#8a714a'; g.fillRect(0, 7, 1, 1); g.fillRect(0, 10, 1, 1) } // speed streaks
        // snout wedge + nostril (lowers with the rage)
        g.fillStyle = '#8a5c34'; g.fillRect(13, head, 3, 3)
        g.fillStyle = '#422c1a'; g.fillRect(15, head + 1, 1, 1)
        // curved tusk, two-tone
        g.fillStyle = '#f0e6cc'; g.fillRect(15, head - 2, 1, 1); g.fillRect(14, head - 1, 1, 1); g.fillRect(13, head, 1, 1)
        g.fillStyle = '#c9bd9c'; g.fillRect(14, head, 1, 1)
        // eyes: calm amber -> telegraph white -> charge red
        g.fillStyle = charge ? '#ff5a2a' : tele ? '#fff3cf' : '#ffb238'
        g.fillRect(11, by + 2, 2, 1)
        return c
    })
    T.pod = [0, 1].map(f => {
        const [c, g] = mk(12, 12)
        g.clearRect(0, 0, 12, 12)
        // #877 repaint: a seed-pod of embers — husk plates split by a glowing
        // vein that pulses between the two frames.
        g.fillStyle = '#5c2f2f'
        g.fillRect(2, 4, 8, 7); g.fillRect(3, 3, 6, 1); g.fillRect(3, 11, 6, 1)
        g.fillStyle = '#7c3d30'; g.fillRect(2, 5, 3, 5); g.fillRect(7, 5, 3, 5)
        g.fillStyle = '#9c5238'; g.fillRect(2, 5, 3, 1); g.fillRect(7, 5, 3, 1)
        g.fillStyle = '#3a1c1c'; g.fillRect(5, 3, 2, 9)
        g.fillStyle = f ? '#ff9a3c' : '#c9613a'; g.fillRect(5, f ? 4 : 5, 1, f ? 5 : 4); g.fillRect(6, f ? 6 : 7, 1, 2)
        if (f) { g.fillStyle = '#ffd87a'; g.fillRect(5, 6, 1, 1) }
        // ember stem
        g.fillStyle = '#5c3d2f'; g.fillRect(5, 1, 2, 2)
        g.fillStyle = f ? '#ff9a3c' : '#c9613a'; g.fillRect(5, 0, 2, 1)
        if (f) { g.fillStyle = '#ffd87a'; g.fillRect(5, 0, 1, 1) }
        // dark eyes + root tendril
        g.fillStyle = '#2a1414'; g.fillRect(3, 7, 1, 1); g.fillRect(8, 7, 1, 1)
        g.fillStyle = '#422c1a'; g.fillRect(5, 11, 2, 1)
        return c
    })
    T.maw = {
        closed: (() => {
            const [c, g] = mk(28, 28)
            g.clearRect(0, 0, 28, 28)
            g.fillStyle = '#3c5c2a'; g.beginPath(); g.arc(14, 14, 12, 0, 7); g.fill()
            g.fillStyle = '#2c4520'
            for (let i = 0; i < 10; i++) { const a = i * 0.63; g.fillRect(14 + Math.cos(a) * 11, 14 + Math.sin(a) * 11, 3, 3) }
            g.fillStyle = '#d8ffb0'; g.fillRect(10, 12, 2, 2); g.fillRect(16, 12, 2, 2)
            return c
        })(),
        open: (() => {
            const [c, g] = mk(28, 28)
            g.clearRect(0, 0, 28, 28)
            g.fillStyle = '#3c5c2a'; g.beginPath(); g.arc(14, 14, 12, 0, 7); g.fill()
            g.fillStyle = '#141f0e'; g.beginPath(); g.arc(14, 15, 7, 0, 7); g.fill()
            g.fillStyle = '#ff7a3c'; g.beginPath(); g.arc(14, 15, 4, 0, 7); g.fill()
            g.fillStyle = '#ffd87a'; g.beginPath(); g.arc(14, 15, 2, 0, 7); g.fill()
            g.fillStyle = '#e8ffd0'
            for (let i = 0; i < 5; i++) g.fillRect(8 + i * 3, 9 + (i % 2), 2, 3)
            return c
        })(),
    }
    T.wyrm = {
        // #12149: the body wears the care the tail already has — #11080's
        // shingle law (dark rim, a lit row over a shadow row, a thin
        // catch-light on the rim) in the tail's own palette: a nape crest
        // where the spine's keel enters, a brow ridge over socketed eyes,
        // shingled scale-cloak rows above and below a closed maw seam. The
        // head reads as a scale-cloaked head with a jaw, not a rounded
        // rectangle with two eyes. Silhouette and size are the old ones —
        // fight behaviour, hitboxes and the tail chain are untouched.
        closed: (() => {
            const [c, g] = mk(24, 20)
            g.clearRect(0, 0, 24, 20)
            // nape crest: three lit spikes with their shadow sides, over a
            // dark base the head mass rises from
            g.fillStyle = '#24100a'; g.fillRect(6, 2, 12, 2)
            g.fillStyle = '#cf8050'; g.fillRect(7, 0, 2, 3); g.fillRect(11, 0, 2, 4); g.fillRect(15, 0, 2, 3)
            g.fillStyle = '#3a1e14'; g.fillRect(9, 1, 2, 2); g.fillRect(13, 2, 2, 2)
            // head mass: the tail's dark rim, then its base brown
            g.fillStyle = '#24100a'; g.beginPath(); g.ellipse(12, 11, 10, 8, 0, 0, 7); g.fill()
            g.fillStyle = '#6e3a2a'; g.beginPath(); g.ellipse(12, 11, 9, 7, 0, 0, 7); g.fill()
            // brow ridge: the keel's lit row over its shadow row
            g.fillStyle = '#cf8050'; g.fillRect(5, 5, 14, 1)
            g.fillStyle = '#3a1e14'; g.fillRect(5, 6, 14, 1)
            // socketed eyes, each with a dusk catch-light in its corner
            g.fillStyle = '#24100a'; g.fillRect(6, 7, 4, 3); g.fillRect(14, 7, 4, 3)
            g.fillStyle = '#ffd27a'; g.fillRect(7, 8, 2, 2); g.fillRect(15, 8, 2, 2)
            g.fillStyle = '#ffe9c9'; g.fillRect(7, 8, 1, 1); g.fillRect(15, 8, 1, 1)
            // scale cloak: shingled rows under the maw — a full-width lit
            // crown, a mid belly and a near-black shadow row, dark seam
            // between rows, alternating offset so no two rows align into a
            // band. The contrast is the point: at play distance the dungeon
            // light halves every value, so a mid-brown scale on mid-brown
            // base reads as mud (the first pass of #12149 measured it).
            const cloakRow = (y, off) => {
                for (let x = 4 + off; x <= 16; x += 4) {
                    g.fillStyle = '#cf8050'; g.fillRect(x, y, 3, 1)
                    g.fillStyle = '#8f4e33'; g.fillRect(x, y + 1, 3, 1)
                    g.fillStyle = '#24100a'; g.fillRect(x, y + 2, 3, 1)
                }
            }
            // side shingles: the cloak also wraps the head's edges, so the
            // silhouette wears scale texture instead of a bare brown rim
            for (const sx of [3, 18]) {
                g.fillStyle = '#cf8050'; g.fillRect(sx, 9, 3, 1)
                g.fillStyle = '#8f4e33'; g.fillRect(sx, 10, 3, 1)
                g.fillStyle = '#24100a'; g.fillRect(sx, 11, 3, 1)
            }
            // the closed maw: a dark seam with the dusk's catch-light on the
            // lip under it — the jaw is a line you can see, not an implied one
            g.fillStyle = '#24100a'; g.fillRect(4, 11, 16, 2)
            g.fillStyle = '#cf8050'; g.fillRect(7, 13, 10, 1)
            cloakRow(14, 0)
            cloakRow(17, 2)
            return c
        })(),
        open: (() => {
            const [c, g] = mk(24, 20)
            g.clearRect(0, 0, 24, 20)
            // same crest, brow and socketed eyes as the closed head
            g.fillStyle = '#24100a'; g.fillRect(6, 2, 12, 2)
            g.fillStyle = '#cf8050'; g.fillRect(7, 0, 2, 3); g.fillRect(11, 0, 2, 4); g.fillRect(15, 0, 2, 3)
            g.fillStyle = '#3a1e14'; g.fillRect(9, 1, 2, 2); g.fillRect(13, 2, 2, 2)
            g.fillStyle = '#24100a'; g.beginPath(); g.ellipse(12, 11, 10, 8, 0, 0, 7); g.fill()
            g.fillStyle = '#6e3a2a'; g.beginPath(); g.ellipse(12, 11, 9, 7, 0, 0, 7); g.fill()
            g.fillStyle = '#cf8050'; g.fillRect(5, 5, 14, 1)
            g.fillStyle = '#3a1e14'; g.fillRect(5, 6, 14, 1)
            g.fillStyle = '#24100a'; g.fillRect(6, 7, 4, 3); g.fillRect(14, 7, 4, 3)
            g.fillStyle = '#ffd27a'; g.fillRect(7, 8, 2, 2); g.fillRect(15, 8, 2, 2)
            g.fillStyle = '#ffe9c9'; g.fillRect(7, 8, 1, 1); g.fillRect(15, 8, 1, 1)
            // side shingles: the cloak wraps the head's edges either side
            // of the dropped jaw
            for (const sx of [3, 18]) {
                g.fillStyle = '#cf8050'; g.fillRect(sx, 9, 3, 1)
                g.fillStyle = '#8f4e33'; g.fillRect(sx, 10, 3, 1)
                g.fillStyle = '#24100a'; g.fillRect(sx, 11, 3, 1)
            }
            // the dropped jaw: fangs over a cinder-lit maw — dark cavity,
            // ember ring, hot core; the stagger window a player aims at
            g.fillStyle = '#ffe9c9'; g.fillRect(6, 10, 2, 3); g.fillRect(11, 10, 2, 3); g.fillRect(16, 10, 2, 3)
            g.fillStyle = '#1a0c06'; g.beginPath(); g.ellipse(12, 15, 6, 4, 0, 0, 7); g.fill()
            g.fillStyle = '#ff5a2a'; g.beginPath(); g.ellipse(12, 15, 4, 3, 0, 0, 7); g.fill()
            g.fillStyle = '#ffd27a'; g.beginPath(); g.ellipse(12, 15, 2, 2, 0, 0, 7); g.fill()
            g.fillStyle = '#ffe9c9'; g.fillRect(8, 17, 2, 2); g.fillRect(13, 17, 2, 2)
            return c
        })(),
        seg: (() => {
            const [c, g] = mk(16, 16)
            g.clearRect(0, 0, 16, 16)
            // #11080 polish pass: the plate must READ at play scale — the
            // renderer yaws it onto the spine tangent, so the spine runs along
            // the texture x: the keel is a horizontal ridge (one lit row over
            // one shadow row), and the visible tail-side edge wears a dark rim
            // with a thin amber catch-light, so every overlapping plate throws
            // one crisp arc and the band stops reading as a rope.
            g.fillStyle = '#24100a'; g.beginPath(); g.arc(8, 8, 7, 0, 7); g.fill()
            g.fillStyle = '#6e3a2a'; g.beginPath(); g.arc(8, 8, 6, 0, 7); g.fill()
            g.fillStyle = '#8f4e33'; g.fillRect(5, 5, 8, 6) // head-side crown, mostly shingled under the next plate
            g.fillStyle = '#cf8050'; g.fillRect(3, 6, 11, 1) // keel, lit row
            g.fillStyle = '#3a1e14'; g.fillRect(3, 9, 11, 1) // keel, shadow row
            g.fillStyle = '#24100a'; g.fillRect(2, 5, 1, 6) // tail-side shingle rim
            g.fillStyle = '#e09a5a'; g.fillRect(3, 5, 1, 6) // ...and its catch-light
            return c
        })(),
        segB: (() => {
            const [c, g] = mk(16, 16)
            g.clearRect(0, 0, 16, 16)
            g.fillStyle = '#24100a'; g.beginPath(); g.arc(8, 8, 7, 0, 7); g.fill()
            g.fillStyle = '#73402c'; g.beginPath(); g.arc(8, 8, 6, 0, 7); g.fill()
            g.fillStyle = '#96543a'; g.fillRect(5, 5, 8, 6)
            g.fillStyle = '#d98a4a'; g.fillRect(3, 6, 11, 1)
            g.fillStyle = '#3a1e14'; g.fillRect(3, 9, 11, 1)
            g.fillStyle = '#ff9a3c'; g.fillRect(7, 7, 2, 2) // ember vent in the keel
            g.fillStyle = '#24100a'; g.fillRect(2, 5, 1, 6)
            g.fillStyle = '#e8a866'; g.fillRect(3, 5, 1, 6)
            return c
        })(),
        tip: (() => {
            const [c, g] = mk(16, 16)
            g.clearRect(0, 0, 16, 16)
            // #11080: the tail ends in a spine point, not a blunt disc — a
            // wedge converging tail-ward (-x; the renderer's +x is head-ward),
            // keel light over shadow, the point pixel catching the dusk.
            for (let x = 2; x <= 13; x++) {
                const hh = Math.max(0, Math.floor((x - 2) * 0.5))
                g.fillStyle = '#24100a'; g.fillRect(x, 8 - hh - 1, 1, hh * 2 + 3)
                if (hh > 0) { g.fillStyle = '#6e3a2a'; g.fillRect(x, 8 - hh, 1, hh * 2 + 1) }
            }
            for (let x = 6; x <= 13; x++) { g.fillStyle = '#cf8050'; g.fillRect(x, 7, 1, 1) }
            for (let x = 8; x <= 13; x++) { g.fillStyle = '#3a1e14'; g.fillRect(x, 9, 1, 1) }
            g.fillStyle = '#ffd27a'; g.fillRect(2, 8, 1, 1)
            return c
        })(),
    }
    // ---- act two boss: the Hollow King (cinder mantle over a furnace core) ----
    T.king = {
        mantle0: (() => {
            const [c, g] = mk(28, 28)
            g.clearRect(0, 0, 28, 28)
            g.fillStyle = '#3c3444'; g.beginPath(); g.arc(14, 15, 12, 0, 7); g.fill()
            g.fillStyle = '#57506a'
            g.fillRect(6, 7, 8, 5); g.fillRect(15, 6, 7, 6); g.fillRect(4, 14, 7, 6); g.fillRect(17, 14, 7, 6)
            g.fillRect(9, 21, 10, 4)
            g.fillStyle = '#282232'
            g.fillRect(13, 4, 2, 22); g.fillRect(4, 12, 20, 1)
            g.fillStyle = '#ff7a3c'
            g.fillRect(13, 12, 2, 3); g.fillRect(7, 10, 2, 2); g.fillRect(19, 10, 2, 2); g.fillRect(12, 22, 4, 2)
            g.fillStyle = '#cfc8dc'; g.fillRect(9, 5, 2, 1); g.fillRect(17, 5, 2, 1)
            g.fillStyle = '#8ce0ff'; g.fillRect(10, 12, 2, 2); g.fillRect(16, 12, 2, 2)
            return c
        })(),
        mantle1: (() => {
            const [c, g] = mk(28, 28)
            g.clearRect(0, 0, 28, 28)
            g.fillStyle = '#3c3444'; g.beginPath(); g.arc(14, 15, 12, 0, 7); g.fill()
            g.fillStyle = '#5c5572'
            g.fillRect(6, 7, 8, 5); g.fillRect(15, 6, 7, 6); g.fillRect(4, 14, 7, 6); g.fillRect(17, 14, 7, 6)
            g.fillRect(9, 21, 10, 4)
            g.fillStyle = '#282232'
            g.fillRect(13, 4, 2, 22); g.fillRect(4, 12, 20, 1)
            g.fillStyle = '#c9613a'
            g.fillRect(13, 12, 2, 3); g.fillRect(7, 10, 2, 2); g.fillRect(19, 10, 2, 2); g.fillRect(12, 22, 4, 2)
            g.fillStyle = '#cfc8dc'; g.fillRect(9, 5, 2, 1); g.fillRect(17, 5, 2, 1)
            g.fillStyle = '#8ce0ff'; g.fillRect(10, 12, 2, 2); g.fillRect(16, 12, 2, 2)
            return c
        })(),
        core: (() => {
            const [c, g] = mk(28, 28)
            g.clearRect(0, 0, 28, 28)
            g.fillStyle = '#2b2434'; g.beginPath(); g.arc(14, 15, 12, 0, 7); g.fill()
            g.fillStyle = '#151019'; g.beginPath(); g.arc(14, 15, 8.5, 0, 7); g.fill()
            g.fillStyle = '#ff5a2a'; g.beginPath(); g.arc(14, 15, 6, 0, 7); g.fill()
            g.fillStyle = '#ffb238'; g.beginPath(); g.arc(14, 15, 4, 0, 7); g.fill()
            g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(13, 14, 2, 0, 7); g.fill()
            g.fillStyle = '#57506a'; g.fillRect(5, 6, 4, 3); g.fillRect(19, 6, 4, 3)
            g.fillStyle = '#8ce0ff'; g.fillRect(9, 11, 2, 2); g.fillRect(17, 11, 2, 2)
            return c
        })(),
    }
    // #1623 the Cinderhawk: a mesa raptor with ember-lit flight feathers.
    // perch = vulnerably folded, call = wings reared for the screech,
    // glide = crossing the mesa, stoop = locked-line dive.
    T.hawk = {
        perch: (() => {
            const [c, g] = mk(24, 20)
            g.clearRect(0, 0, 24, 20)
            g.fillStyle = '#6b3a26'; g.beginPath(); g.arc(12, 11, 7, 0, 7); g.fill()
            g.fillStyle = '#4e2a1c'; g.fillRect(10, 6, 5, 8)
            g.fillStyle = '#8c5a3a'; g.fillRect(6, 10, 4, 6); g.fillRect(14, 10, 4, 6)
            g.fillStyle = '#ff7a3c'; g.fillRect(6, 14, 4, 2); g.fillRect(14, 14, 4, 2)
            g.fillStyle = '#e8d9b8'; g.fillRect(10, 13, 5, 4)
            g.fillStyle = '#2b1a12'; g.fillRect(9, 8, 2, 2); g.fillRect(13, 8, 2, 2)
            g.fillStyle = '#ffd23e'; g.fillRect(9, 8, 1, 1); g.fillRect(13, 8, 1, 1)
            g.fillStyle = '#ffb238'; g.fillRect(11, 10, 2, 2)
            g.fillStyle = '#5c3524'; g.fillRect(10, 17, 1, 2); g.fillRect(13, 17, 1, 2)
            return c
        })(),
        call: (() => {
            const [c, g] = mk(24, 20)
            g.clearRect(0, 0, 24, 20)
            g.fillStyle = '#4e2a1c'; g.fillRect(4, 3, 4, 7); g.fillRect(16, 3, 4, 7)
            g.fillStyle = '#6b3a26'; g.beginPath(); g.arc(12, 12, 7, 0, 7); g.fill()
            g.fillStyle = '#ff7a3c'; g.fillRect(4, 2, 4, 2); g.fillRect(16, 2, 4, 2)
            g.fillStyle = '#e8d9b8'; g.fillRect(10, 14, 5, 4)
            g.fillStyle = '#2b1a12'; g.fillRect(9, 9, 2, 2); g.fillRect(13, 9, 2, 2)
            g.fillStyle = '#ffd23e'; g.fillRect(9, 9, 1, 1); g.fillRect(13, 9, 1, 1)
            g.fillStyle = '#ffb238'; g.fillRect(10, 11, 4, 3)
            g.fillStyle = '#7a2418'; g.fillRect(11, 12, 2, 2)
            return c
        })(),
        glide: (() => {
            const [c, g] = mk(24, 20)
            g.clearRect(0, 0, 24, 20)
            g.fillStyle = '#4e2a1c'
            g.beginPath(); g.moveTo(2, 8); g.lineTo(10, 12); g.lineTo(2, 13); g.closePath(); g.fill()
            g.beginPath(); g.moveTo(22, 8); g.lineTo(14, 12); g.lineTo(22, 13); g.closePath(); g.fill()
            g.fillStyle = '#ff7a3c'; g.fillRect(2, 7, 3, 1); g.fillRect(19, 7, 3, 1)
            g.fillStyle = '#6b3a26'; g.beginPath(); g.arc(12, 11, 6, 0, 7); g.fill()
            g.fillStyle = '#e8d9b8'; g.fillRect(10, 12, 5, 4)
            g.fillStyle = '#2b1a12'; g.fillRect(9, 8, 2, 2); g.fillRect(13, 8, 2, 2)
            g.fillStyle = '#ffd23e'; g.fillRect(9, 8, 1, 1); g.fillRect(13, 8, 1, 1)
            g.fillStyle = '#ffb238'; g.fillRect(11, 10, 2, 2)
            return c
        })(),
        stoop: (() => {
            const [c, g] = mk(24, 20)
            g.clearRect(0, 0, 24, 20)
            g.fillStyle = '#4e2a1c'
            g.beginPath(); g.moveTo(6, 3); g.lineTo(12, 10); g.lineTo(6, 6); g.closePath(); g.fill()
            g.beginPath(); g.moveTo(18, 3); g.lineTo(12, 10); g.lineTo(18, 6); g.closePath(); g.fill()
            g.fillStyle = '#ff7a3c'; g.fillRect(5, 2, 3, 2); g.fillRect(16, 2, 3, 2)
            g.fillStyle = '#6b3a26'; g.beginPath(); g.arc(12, 12, 6, 0, 7); g.fill()
            g.fillStyle = '#2b1a12'; g.fillRect(9, 9, 2, 2); g.fillRect(13, 9, 2, 2)
            g.fillStyle = '#ffd23e'; g.fillRect(9, 9, 1, 1); g.fillRect(13, 9, 1, 1)
            g.fillStyle = '#ffb238'; g.fillRect(11, 11, 2, 3)
            g.fillStyle = '#ff5a2a'; g.fillRect(10, 17, 4, 2)
            return c
        })(),
    }
    T.dawnheart = (() => {
        const [c, g] = mk(12, 12)
        g.clearRect(0, 0, 12, 12)
        g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(6, 6, 5, 0, 7); g.fill()
        g.fillStyle = '#fff8e0'; g.beginPath(); g.arc(5, 5, 2, 0, 7); g.fill()
        g.fillStyle = '#ff9a3c'; g.fillRect(6, 6, 3, 1); g.fillRect(6, 8, 2, 1)
        return c
    })()

    // ---------------- drops / items ----------------
    T.ember = [0, 1].map(f => {
        const [c, g] = mk(8, 8)
        g.clearRect(0, 0, 8, 8)
        g.fillStyle = '#ffb238'; g.beginPath(); g.arc(4, 4, 3, 0, 7); g.fill()
        g.fillStyle = '#ffe08a'; g.fillRect(f ? 2 : 3, f ? 3 : 2, 2, 2)
        return c
    })
    T.heart = (() => {
        const [c, g] = mk(10, 9)
        g.clearRect(0, 0, 10, 9)
        g.fillStyle = '#e8384a'
        g.fillRect(1, 1, 3, 2); g.fillRect(6, 1, 3, 2)
        g.fillRect(0, 2, 10, 3); g.fillRect(1, 5, 8, 2); g.fillRect(3, 7, 4, 1); g.fillRect(4, 8, 2, 1)
        g.fillStyle = '#ff8896'; g.fillRect(2, 2, 2, 1)
        return c
    })()
    T.key = (() => {
        const [c, g] = mk(10, 10)
        g.clearRect(0, 0, 10, 10)
        g.fillStyle = '#e8c24a'
        g.beginPath(); g.arc(3, 3, 2.5, 0, 7); g.fill()
        g.fillRect(5, 2, 1, 6); g.fillRect(5, 6, 3, 1); g.fillRect(5, 8, 2, 1)
        return c
    })()
    T.bomb = (() => {
        const [c, g] = mk(10, 12)
        g.clearRect(0, 0, 10, 12)
        g.fillStyle = '#2e2c38'; g.beginPath(); g.arc(5, 7, 4, 0, 7); g.fill()
        g.fillStyle = '#57546a'; g.fillRect(3, 4, 2, 2)
        g.fillStyle = '#a5813f'; g.fillRect(5, 1, 1, 3)
        g.fillStyle = '#ff9a3c'; g.fillRect(4, 0, 2, 2)
        return c
    })()
    T.arrow = (() => {
        const [c, g] = mk(12, 4)
        g.clearRect(0, 0, 12, 4)
        g.fillStyle = '#8a6236'; g.fillRect(2, 1, 8, 2)
        g.fillStyle = '#e8e2d0'; g.fillRect(9, 0, 3, 4)
        g.fillStyle = '#d8d0bc'; g.fillRect(0, 0, 2, 1); g.fillRect(0, 3, 2, 1)
        return c
    })()
    T.orb = (() => {
        const [c, g] = mk(8, 8)
        g.clearRect(0, 0, 8, 8)
        g.fillStyle = '#8ce0ff'; g.beginPath(); g.arc(4, 4, 3, 0, 7); g.fill()
        g.fillStyle = '#e6ffff'; g.fillRect(2, 2, 2, 2)
        return c
    })()
    T.chest = {
        closed: (() => {
            const [c, g] = mk(14, 12)
            g.clearRect(0, 0, 14, 12)
            g.fillStyle = '#8a5a2c'; g.fillRect(1, 4, 12, 8)
            g.fillStyle = '#a5713a'; g.fillRect(1, 1, 12, 4)
            g.fillStyle = '#e8c24a'; g.fillRect(1, 5, 12, 2)
            g.fillRect(6, 3, 2, 5)
            return c
        })(),
        open: (() => {
            const [c, g] = mk(14, 12)
            g.clearRect(0, 0, 14, 12)
            g.fillStyle = '#6e4420'; g.fillRect(1, 4, 12, 8)
            g.fillStyle = '#3c2410'; g.fillRect(2, 5, 10, 3)
            g.fillStyle = '#a5713a'; g.fillRect(1, 0, 12, 3)
            return c
        })(),
    }
    // #7727 scout: the valley-floor grain for the portrait-margin skirt —
    // neutral gray so the renderer tints it per screen tone. Appended LAST:
    // the seeded sequence of every earlier texture must never move.
    T.skirt = (() => {
        const [c, g] = mk(32, 32)
        g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, 32, 32)
        speckle(g, 32, 32, '#8a8a8a', 30, 90)
        for (let i = 0; i < 12; i++) {
            g.fillStyle = rnd() < 0.5 ? '#7b7b7b' : '#999999'
            g.fillRect((rnd() * 30) | 0, (rnd() * 30) | 0, 2 + ((rnd() * 3) | 0), 1 + ((rnd() * 2) | 0))
        }
        return c
    })()
    // #7754 pond pass: edge foam and sun glints for the water. Both are pure
    // deterministic math (a sin-hash, no rnd()) — the seeded sequence above
    // must never shift. Transparent canvases: the renderer lays them as thin
    // overlays on the water tiles, so only the painted pixels carry alpha.
    const phash = (i) => { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s) }
    // #10504 gap 3: the shore foam is a CONTINUOUS wash hugging the bank. The
    // old band floated mid-strip and the north-south coast strips ran the band
    // ACROSS the shore, so every edge read as a dashed picket. Two density
    // variants — foamHi (wash on the v=1 side) and foamLo (v=0 side) — let each
    // coast side put the wash against the water at the tile boundary; every
    // column of the wash carries alpha (jitter 0.82..1.0, never 0), so
    // consecutive strips fuse into one unbroken fringe. Pure phash math, no
    // rnd(): the seeded sequence must never shift.
    const foamTex = (hi) => {
        const [c, g] = mk(16, 6)
        // bank-side wash: three rows against the shore edge, fading waterward
        const rows = hi ? [0, 1, 2] : [5, 4, 3]
        const alphas = [0.92, 0.74, 0.56]
        for (let i = 0; i < 3; i++) {
            for (let x = 0; x < 16; x++) {
                const a = alphas[i] * (0.82 + 0.18 * phash(x * 31 + i * 7 + (hi ? 5 : 9)))
                g.fillStyle = `rgba(223,242,250,${a.toFixed(2)})`
                g.fillRect(x, rows[i], 1, 1)
            }
        }
        // a few spray flecks on the water side — sparkle, never a row of them
        const far = hi ? [4, 5] : [1, 0]
        for (let i = 0; i < 5; i++) {
            g.fillStyle = `rgba(168,216,234,${(0.3 + 0.2 * phash(i * 13 + (hi ? 2 : 6))).toFixed(2)})`
            g.fillRect((phash(i * 17 + 4) * 16) | 0, far[i & 1], 1, 1)
        }
        return c
    }
    T.foamHi = foamTex(true)
    T.foamLo = foamTex(false)
    T.foam = T.foamLo
    T.glint = (() => {
        const [c, g] = mk(8, 3)
        // a soft sun-dash: bright core row fading at both ends with a faint
        // halo above and below — the shimmer the still pond was missing.
        // Round 12 (#9799): the glare family carries the SUN's colour
        // temperature — dusk amber (look page: "dusk-amber sun over vale
        // green", sun light 0xffc987), not ice blue. Cool white over cool
        // blue water read as a grey smudge at chase distance; warm gold
        // over the same water reads as sunlight on water.
        // #11080 polish pass: the dash sat at 255,236,186 with a #fff6dd core —
        // near-white at the hot end, so ACES + exposure 1.35 clipped the peak
        // to cream at play scale and the shimmer read as pale specks, not sun.
        // Deepen the whole dash one step toward amber (the look page's
        // dusk-amber sun): the core keeps hue through the tone curve.
        const alphas = [0.12, 0.45, 0.9, 1, 0.9, 0.45, 0.12, 0]
        for (let x = 0; x < 8; x++) {
            g.fillStyle = `rgba(255,222,150,${alphas[x]})`
            g.fillRect(x, 1, 1, 1)
            if (alphas[x] > 0.4) {
                g.fillStyle = `rgba(255,222,150,${(alphas[x] * 0.5).toFixed(2)})`
                g.fillRect(x, 0, 1, 1)
                g.fillRect(x, 2, 1, 1)
            }
        }
        g.fillStyle = '#ffedb8'
        g.fillRect(3, 1, 2, 1)
        return c
    })()
    // #7844 pond-life pass: the moving highlight — a wide, soft sun-glare blob
    // the renderer glides over the pond so the water reads alive from the
    // chase/attract distance. Pure gradient math, zero rnd() calls: the seeded
    // sequence above must never shift.
    T.sheen = (() => {
        const [c, g] = mk(64, 64)
        g.translate(32, 32)
        g.scale(1, 0.333) // squash the disc into a flat glare band, not a ball
        // Round 12 (#9799): the glare carries the sun's colour — warm gold
        // like T.glint, not ice blue. Cool white over cool blue water read
        // grey at play distance; the look page's promise is a dusk-amber sun.
        // #10309: the falloff was too soft — most of the blob sat at mid
        // alpha, where warm-over-teal mixes to dark khaki at play distance.
        // T.glint reads gold because its whole dash sits at alpha 0.9-1, so
        // the blend result IS the texture colour; the sheen now mirrors that:
        // a wide hot plateau (alpha >=0.95 to half radius), then a fast
        // amber decay — a pool of sun light, not a smudge.
        // #11080 polish pass: the plateau core was 255,246,208 — cream at
        // alpha 1, which ACES + exposure clips to white at play scale, so the
        // "pool of sun light" landed as a pale smudge (the QA leg's before
        // shot, desktop AND phone). Deepen every stop one step toward amber so
        // the hot plateau keeps the sun's hue through the tone curve: gold over
        // the teal, not cream over it. Same geometry, same alphas, same rnd()-
        // free math — the seeded water/glint/sheen sequences never shift.
        const grad = g.createRadialGradient(0, 0, 2, 0, 0, 30)
        grad.addColorStop(0, 'rgba(255,231,158,1)')
        grad.addColorStop(0.5, 'rgba(255,213,122,0.95)')
        grad.addColorStop(0.78, 'rgba(248,186,96,0.5)')
        grad.addColorStop(1, 'rgba(248,186,96,0)')
        g.fillStyle = grad
        g.fillRect(-32, -96, 64, 192)
        return c
    })()
    // #8268 ripple rings: the expanding ring a glint's peak throws on the
    // water — the shimmer finally tied to cause and effect. A soft annulus:
    // transparent core, bright band, fading rim. Pure gradient math, zero
    // rnd() calls: the seeded sequence above must never shift. The renderer
    // scales it out from the glint's position as the ring travels.
    T.ripple = (() => {
        const [c, g] = mk(32, 32)
        // Round 12 (#9799): the ring belongs to the glint that threw it, so
        // it wears the sun's warm gold too — same family as T.glint/T.sheen.
        const grad = g.createRadialGradient(16, 16, 1, 16, 16, 16)
        grad.addColorStop(0, 'rgba(255,240,205,0)')
        grad.addColorStop(0.62, 'rgba(255,240,205,0)')
        grad.addColorStop(0.74, 'rgba(255,238,196,0.9)')
        grad.addColorStop(0.84, 'rgba(255,224,158,0.4)')
        grad.addColorStop(1, 'rgba(255,224,158,0)')
        g.fillStyle = grad
        g.fillRect(0, 0, 32, 32)
        return c
    })()
    return doubleTree(gradeTree(T))
}

// particle palette for the renderer's juice layer
export const JUICE = {
    hit: ['#ffd27a', '#ff9a3c', '#fff3cf'],
    blood: ['#8a4030', '#5c2f2f', '#c96a4a'],
    cut: ['#8cc45f', '#6fae4e', '#b7e08a'],
    boom: ['#ffd27a', '#ff9a3c', '#ff5a2a', '#ffe9c9'],
    coin: ['#ffe08a', '#ffb238'],
    magic: ['#8ce0ff', '#bff2ff', '#5d9cc4'],
    dust: ['#9b8254', '#8a714a', '#6e5a3a', '#b09468'],
    shard: ['#7c3d30', '#5c2f2f', '#c9613a'],
}

// #963 tempo seam (SSX #780's setMusicStep pattern): MUSIC_STEP is the resting
// grid of each bed; battleHeat reads how hot a room is (0..1) and musicStepFor
// turns that into a step duration — a packed, close-quarters room quickens the
// bed by up to 12%. Pure, so emberwoodcheck can gate it without a browser.
export const MUSIC_STEP = { emberwoodVale: 0.13, emberwoodDeep: 0.17, emberwoodAshfell: 0.18 }

// #1063 act-two track: the Ashfell ascent + Hollow Spire ride their own sparse,
// high bed, chosen by the ember-heart gate that seals those screens off. Pure,
// so the audit can prove the bed switch without a browser.
export function musicBedFor(screen) {
    if (screen && screen.req === 'emberTaken') return 'emberwoodAshfell'
    if (screen && screen.dark) return 'emberwoodDeep'
    return 'emberwoodVale'
}

export function battleHeat(s) {
    const live = (s.enemies || []).filter(e => !e.dead)
    if (live.some(e => e.boss)) return 1
    if (!live.length) return 0
    const h = s.hero || { x: 0, y: 0 }
    let near = Infinity
    for (const e of live) near = Math.min(near, Math.hypot(e.x - h.x, e.y - h.y))
    const crowd = Math.min(1, live.length / 4)
    const close = Math.max(0, 1 - Math.min(near, 96) / 96)
    return Math.min(1, 0.35 * crowd + 0.75 * close)
}

export function musicStepFor(track, heat) {
    const base = MUSIC_STEP[track]
    if (!(base > 0)) return 0
    const t = Math.max(0, Math.min(1, heat || 0))
    return base * (1 - 0.12 * t)
}

// #9799 — the pause card's journey map. Scout round 16's fresh-eyes run
// found the vale existed nowhere on the help screen: four pages of text and
// no picture of the wood, the warp roads or the spires. This is the
// fold-out map the old carts carried — ink on paper, drawn from the SCREENS
// registry (world.js is the only geography the game has). Render-only: the
// sim, the solver and the bot never read it, and only Emberwood passes a
// `map` to PauseOverlay, so every other pause card stays byte-identical.

// The map's geography, in fractions of the canvas so it scales. The
// overworld anchors mirror the vale itself: world.js exits put ow-10 east
// of ow-00, ow-01 south, ow-11 east of that, ow-20 north of the shrine and
// ow-40 west; the cliff warp (ow-40 -> ow-41) climbs straight up. Each
// dungeon hangs off its anchor by its warp (world.js `warps`), drawn as a
// dashed ember trail, and its rooms stack as a column of pips — the last
// pip the lair. Labels sit clear of the trails: the overworld names under
// their nodes, the dungeon names beside their entrances.
export function pauseMapLayout(w, h) {
    const P = (fx, fy) => ({ x: fx * w, y: fy * h })
    const nodes = {}
    const OW = {
        'ow-40': P(0.17, 0.56), 'ow-41': P(0.17, 0.27),
        'ow-00': P(0.43, 0.56), 'ow-01': P(0.43, 0.84),
        'ow-10': P(0.69, 0.56), 'ow-11': P(0.69, 0.84),
        'ow-20': P(0.69, 0.27),
    }
    for (const id of Object.keys(OW)) nodes[id] = { ...OW[id], r: 7, kind: 'ow' }
    const CHAINS = [
        { from: 'ow-00', at: P(0.27, 0.66), dy: 0.085, rooms: ['d1-e0', 'd1-e1', 'd1-e2', 'd1-e3'], lab: { x: 0.27 * w - 9, y: 0.66 * h + 3, align: 'right' }, label: 'BRAMBLE HOLLOW' },
        { from: 'ow-10', at: P(0.85, 0.52), dy: 0.085, rooms: ['d2-f0', 'd2-f1', 'd2-f2', 'd2-f3', 'd2-f4'], lab: { x: 0.85 * w, y: 0.52 * h - 12, align: 'center' }, label: 'CINDERKEEP' },
        { from: 'ow-20', at: P(0.85, 0.10), dy: 0.085, rooms: ['d3-e0', 'd3-e1', 'd3-e2', 'd3-e3', 'd3-f0'], lab: { x: 0.85 * w, y: 0.10 * h - 12, align: 'center' }, label: 'HOLLOW SPIRE' },
        { from: 'ow-40', at: P(0.07, 0.36), dy: 0.09, rooms: ['d4-0', 'd4-1', 'd4-2', 'd4-3'], lab: { x: 0.07 * w + 10, y: 0.36 * h + 3, align: 'left' }, label: 'HAWKROOST' },
    ]
    const trails = []
    for (const ch of CHAINS) {
        let prev = ch.from
        ch.rooms.forEach((id, i) => {
            const p = { x: ch.at.x, y: ch.at.y + i * ch.dy * h, r: i === 0 ? 4.5 : 3.2, kind: i === 0 ? 'entry' : 'room', lair: i === ch.rooms.length - 1 }
            nodes[id] = p
            trails.push({ a: prev, b: id, kind: i === 0 ? 'warp' : 'chain' })
            prev = id
        })
        nodes[ch.rooms[0]].label = ch.label
        nodes[ch.rooms[0]].lab = ch.lab
    }
    // the overworld's own roads: every exit pair world.js declares
    for (const [a, b] of [['ow-00', 'ow-10'], ['ow-00', 'ow-01'], ['ow-01', 'ow-11'], ['ow-10', 'ow-20'], ['ow-00', 'ow-40']]) {
        trails.push({ a, b, kind: 'road' })
    }
    // the cliff warp climbs from THE CLIFFS to THE CLIFFTOP
    trails.push({ a: 'ow-40', b: 'ow-41', kind: 'warp' })
    return { nodes, trails }
}

// Ink on paper: parchment, a ruled double border, a compass, and the vale
// itself in trail and pip. The hero's screen carries the ember — a filled
// node, a ring and a little flame above it. Deterministic (the stains use a
// fixed seed, never Math.random) so the gate can pin pixels.
export function drawPauseMap(ctx, w, h, view) {
    const L = pauseMapLayout(w, h)
    const here = view && view.screen
    // paper
    ctx.fillStyle = '#ece0c4'
    ctx.fillRect(0, 0, w, h)
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    ctx.fillStyle = 'rgba(138, 116, 77, 0.07)'
    for (let i = 0; i < 16; i++) {
        ctx.beginPath()
        ctx.ellipse(14 + rnd() * (w - 28), 14 + rnd() * (h - 28), 6 + rnd() * 18, 4 + rnd() * 10, rnd() * 3, 0, Math.PI * 2)
        ctx.fill()
    }
    // trails under everything
    for (const t of L.trails) {
        const a = L.nodes[t.a]
        const b = L.nodes[t.b]
        if (!a || !b) continue
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        if (t.kind === 'warp') {
            ctx.strokeStyle = '#b3541e'
            ctx.lineWidth = 1.4
            ctx.setLineDash([4, 3])
        } else if (t.kind === 'chain') {
            ctx.strokeStyle = '#8a744d'
            ctx.lineWidth = 1
            ctx.setLineDash([])
        } else {
            ctx.strokeStyle = '#6b5636'
            ctx.lineWidth = 1.6
            ctx.setLineDash([])
        }
        ctx.stroke()
        ctx.setLineDash([])
    }
    // nodes
    ctx.textBaseline = 'alphabetic'
    for (const [id, n] of Object.entries(L.nodes)) {
        const cur = id === here
        ctx.beginPath()
        if (n.kind === 'ow') {
            ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2)
            ctx.fillStyle = cur ? '#d97a29' : '#f6ecd4'
            ctx.fill()
            ctx.strokeStyle = cur ? '#7a3c10' : '#4a3a22'
            ctx.lineWidth = cur ? 2 : 1.6
            ctx.stroke()
        } else if (n.kind === 'entry') {
            // a diamond for the dungeon mouth
            ctx.moveTo(n.x, n.y - n.r)
            ctx.lineTo(n.x + n.r, n.y)
            ctx.lineTo(n.x, n.y + n.r)
            ctx.lineTo(n.x - n.r, n.y)
            ctx.closePath()
            ctx.fillStyle = cur ? '#d97a29' : '#e8d9b8'
            ctx.fill()
            ctx.strokeStyle = cur ? '#7a3c10' : '#4a3a22'
            ctx.lineWidth = 1.4
            ctx.stroke()
        } else {
            ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2)
            ctx.fillStyle = cur ? '#d97a29' : (n.lair ? '#8a2f1d' : '#c9b98f')
            ctx.fill()
            ctx.strokeStyle = '#4a3a22'
            ctx.lineWidth = 1
            ctx.stroke()
        }
        if (cur) {
            // the hero's ring
            ctx.beginPath()
            ctx.arc(n.x, n.y, n.r + 4, 0, Math.PI * 2)
            ctx.strokeStyle = 'rgba(179, 84, 30, 0.55)'
            ctx.lineWidth = 1.5
            ctx.stroke()
            // the little flame above
            ctx.beginPath()
            ctx.moveTo(n.x, n.y - n.r - 10)
            ctx.lineTo(n.x + 3.4, n.y - n.r - 4)
            ctx.lineTo(n.x - 3.4, n.y - n.r - 4)
            ctx.closePath()
            ctx.fillStyle = '#d97a29'
            ctx.fill()
            ctx.strokeStyle = '#7a3c10'
            ctx.lineWidth = 1
            ctx.stroke()
        }
    }
    // labels — screen names from the registry, the map's own words for the lairs
    ctx.fillStyle = '#3a2c1a'
    ctx.font = '700 8px monospace'
    ctx.textAlign = 'center'
    for (const [id, n] of Object.entries(L.nodes)) {
        if (n.kind !== 'ow') continue
        const name = (SCREENS[id] && SCREENS[id].name) || id.toUpperCase()
        ctx.font = id === here ? '700 9px monospace' : '700 8px monospace'
        ctx.fillStyle = id === here ? '#7a3c10' : '#3a2c1a'
        ctx.fillText(name, n.x, n.y + n.r + 11)
    }
    ctx.font = '700 8px monospace'
    ctx.fillStyle = '#3a2c1a'
    for (const n of Object.values(L.nodes)) {
        if (!n.lab || !n.label) continue
        ctx.textAlign = n.lab.align
        ctx.fillText(n.label, n.lab.x, n.lab.y)
    }
    ctx.textAlign = 'left'
    // compass + caption
    ctx.strokeStyle = '#4a3a22'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(24, 34)
    ctx.lineTo(24, 20)
    ctx.moveTo(24, 20)
    ctx.lineTo(21, 25)
    ctx.moveTo(24, 20)
    ctx.lineTo(27, 25)
    ctx.stroke()
    ctx.font = '700 9px monospace'
    ctx.fillStyle = '#3a2c1a'
    ctx.fillText('N', 21, 44)
    ctx.textAlign = 'center'
    ctx.font = 'italic 8px monospace'
    ctx.fillStyle = 'rgba(58, 44, 26, 0.75)'
    ctx.fillText('— the cinder vale —', w / 2, h - 12)
    ctx.textAlign = 'left'
    // the ruled border, last so trails never cross it
    ctx.strokeStyle = '#4a3a22'
    ctx.lineWidth = 2
    ctx.strokeRect(4, 4, w - 8, h - 8)
    ctx.lineWidth = 1
    ctx.strokeRect(8.5, 8.5, w - 17, h - 17)
}
