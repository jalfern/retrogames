// SHORT ORDER SHOUT — procedural art (#1248). Everything is generated in code:
// NES-era all-night diner: checkered floor, chrome-trimmed counter, dot-matrix
// ticket slips, four-frame cook walks in coloured aprons. 24px tiles, palette
// kept in period mood (no sprite from any original game).

export const TILE = 24
export const CANVAS_W = 320
export const CANVAS_H = 224
export const KITCHEN_X = 4
export const KITCHEN_Y = 48

// Bottom-strip ergonomics (#1468 QA): the tappable boxes as DATA, exported so
// the Node harness can prove the thumb standard — nothing tappable is shorter
// than CHIP_MIN_H, and the seat-chip / MIC / VOX / RTT-pip zones never touch.
// The hit box may exceed the drawn glyph; thumbs graze, icons don't have to.
export const CHIP_MIN_H = 20
export const MIC_RECT = { x: CANVAS_W - 18, y: CANVAS_H - CHIP_MIN_H - 2, w: 18, h: CHIP_MIN_H }
export const VOX_RECT = { x: CANVAS_W - 42, y: CANVAS_H - CHIP_MIN_H - 2, w: 22, h: CHIP_MIN_H }
// RTT pips draw inside PIP_ZONE (max 3 remote humans); host seat chips draw
// and hit inside CHIP_ZONE. Zones are disjoint — see soscheck asserts.
export const PIP_ZONE = { x: CANVAS_W - 112, y: CANVAS_H - 12, w: 64, h: 12 }
export const CHIP_ZONE = { x: 0, y: CANVAS_H - CHIP_MIN_H - 2, w: CANVAS_W - 112, h: CHIP_MIN_H }
export const rectsOverlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

const PAL = {
    // #9917 gap #4: the #6140 pair read at near-max contrast and the cooks
    // sank into it; same cream/brick families, muted a step and pulled toward
    // the middle so the sheet is texture and the actors stay the loud things.
    floorA: '#d8cba6', floorB: '#a04636',
    fleckA: 'rgba(150,118,58,0.16)', fleckB: 'rgba(80,16,10,0.16)',
    wall: '#3a2626', wallHi: '#543636', wallLo: '#241616',
    steel: '#b8c4cc', steelHi: '#e8f0f4', steelLo: '#6a7c88',
    wood: '#8a5a2a', woodHi: '#b47a3e', woodLo: '#5c3a18',
    chrome: '#d8e4ec', chromeLo: '#7a8c98',
    hat: '#f4f0e4', skin: '#e8b088', skinLo: '#b07850',
    apron: ['#d83830', '#e8b028', '#3878d0', '#38a848'], // seat colors
    ink: '#181018', paper: '#f0ead8', paperLo: '#c8bfa4',
    fire1: '#f8d038', fire2: '#f07820', fire3: '#c83018',
    water: '#48a8e0', tomato: '#e03028', bun: '#d8a050', patty: '#8a4828',
    pattyC: '#5c2c14', potato: '#c89858', soup: '#e8c050', char: '#2a2228',
    equip: '#66747e', equipHi: '#9cb0ba', equipLo: '#3e4a52', // stainless line cabinets (#5369, lightened #7680)
}

function mk(w, h) {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const g = c.getContext('2d')
    g.imageSmoothingEnabled = false
    return [c, g]
}

// The line cabinet every row-0 station stands on (#5369): worktop edge, door
// seams and kick plate, so the station row reads as one run of diner equipment
// instead of fragments on the wall. Stations and the wall gaps all draw this.
function cabinet(g) {
    g.fillStyle = PAL.ink; g.fillRect(0, 4, TILE, 1) // separating edge: the maroon band ends crisply on the steel (#7680)
    g.fillStyle = PAL.equip; g.fillRect(0, 5, TILE, TILE - 5)
    g.fillStyle = PAL.equipHi; g.fillRect(0, 5, TILE, 2)
    g.fillStyle = PAL.equipLo; g.fillRect(0, 7, TILE, 1)
    g.fillRect(3, 9, 1, 11); g.fillRect(20, 9, 1, 11) // door seams
    g.fillStyle = PAL.equipHi; g.fillRect(5, 10, 1, 4); g.fillRect(18, 10, 1, 4) // handle glints
    g.fillStyle = PAL.equipLo; g.fillRect(0, 21, TILE, 3) // kick plate
}

let cache = null

export function sprites() {
    if (cache) return cache
    cache = build()
    return cache
}

function build() {
    const S = {}

    // --- floor: 12px diner checker, bevelled vinyl sheet (#6140) ----------
    // Halving the check from the old 24px blocks keeps the cook (16x22) the
    // loudest thing on the floor: the pattern reads as sheet texture instead
    // of giant blocks that swallow the actors. A 24px tile spans two sub-cells
    // per axis, so the global 12px checker phase is identical in both variants
    // — the two sprites differ only in fleck scatter. Flecks are tinted inside
    // each colour's family (not black stipple, which read as grey noise), and
    // every check carries a light-top-left / dark-bottom-right bevel so the
    // sheet reads as vinyl tiles, not flat paint.
    S.floor = []
    for (let i = 0; i < 2; i++) {
        const [c, g] = mk(TILE, TILE)
        const Q = TILE / 2
        for (let by = 0; by < 2; by++) {
            for (let bx = 0; bx < 2; bx++) {
                const a = !((bx + by) & 1)
                g.fillStyle = a ? PAL.floorA : PAL.floorB
                g.fillRect(bx * Q, by * Q, Q, Q)
                g.fillStyle = 'rgba(255,255,255,0.10)' // bevel: lit from top-left
                g.fillRect(bx * Q, by * Q, Q, 1)
                g.fillRect(bx * Q, by * Q, 1, Q)
                g.fillStyle = 'rgba(0,0,0,0.16)' // shade: bottom-right
                g.fillRect(bx * Q, by * Q + Q - 1, Q, 1)
                g.fillRect(bx * Q + Q - 1, by * Q, 1, Q)
                g.fillStyle = a ? PAL.fleckA : PAL.fleckB
                for (let k = 0; k < 5; k++) {
                    g.fillRect(bx * Q + (k * 7 + i * 5 + bx * 3) % Q, by * Q + (k * 11 + 3 + by * 5) % Q, 1, 1)
                }
            }
        }
        S.floor.push(c)
    }

    // --- wall: maroon backsplash over the line cabinet (#5369) --------------
    S.wall = mk(TILE, TILE)[0]
    {
        const g = S.wall.getContext('2d')
        g.fillStyle = PAL.wall; g.fillRect(0, 0, TILE, 5)
        g.fillStyle = PAL.wallHi; g.fillRect(0, 0, TILE, 2)
        g.fillStyle = 'rgba(255,255,255,0.05)'
        g.fillRect(2, 3, TILE - 4, 1)
        cabinet(g)
    }

    // --- wall-gap decor: under-counter microwave (#9917 critique 3) ---------
    // One gap tile carries a built-in microwave: dark glass door + keypad strip
    // break the grey run with a distinct shape and value beside the stove.
    S.wallMicro = mk(TILE, TILE)[0]
    {
        const g = S.wallMicro.getContext('2d')
        g.drawImage(S.wall, 0, 0)
        g.fillStyle = PAL.equipLo; g.fillRect(2, 8, TILE - 4, 13) // body box set into the doors
        g.fillStyle = '#20262c'; g.fillRect(3, 9, 12, 11) // glass door
        g.fillStyle = '#3a444c'; g.fillRect(4, 10, 10, 1); g.fillRect(4, 10, 1, 9) // door sheen
        g.fillStyle = '#58646c'; g.fillRect(16, 9, 5, 11) // keypad strip
        g.fillStyle = PAL.steelHi; g.fillRect(17, 10, 1, 1); g.fillRect(19, 10, 1, 1); g.fillRect(17, 12, 1, 1)
        g.fillStyle = PAL.steelLo; g.fillRect(17, 15, 3, 2) // dial
        // #12978: the dark glass read as a hole in the steel run at play scale.
        // A warm interior pool at the door's foot plus a lit dial dot say
        // "microwave, on" instead of void.
        g.fillStyle = 'rgba(240,234,216,0.30)'; g.fillRect(4, 18, 10, 1) // interior light pool
        g.fillStyle = PAL.fire2; g.fillRect(18, 15, 1, 2) // lit dial dot
        g.fillStyle = PAL.chrome; g.fillRect(2, 7, TILE - 4, 1) // top trim under the worktop edge
    }

    // --- counter: wood slab with grain bands, lip shadow and chrome foot --
    // Grain runs full-width (one band per 24px tile, staggered by the same
    // fixed seed as the floor), so the whole run reads as one polished wood
    // counter, not a flat stripe. The chrome foot stays the only metal.
    S.counter = mk(TILE, TILE)[0]
    {
        const g = S.counter.getContext('2d')
        g.fillStyle = PAL.wood; g.fillRect(0, 0, TILE, TILE)
        g.fillStyle = PAL.woodHi; g.fillRect(0, 2, TILE, 4) // highlight band under the lip
        g.fillStyle = PAL.chrome; g.fillRect(0, 0, TILE, 2) // chrome lip
        g.fillStyle = PAL.woodLo; g.fillRect(0, 6, TILE, 1) // lip shadow
        // full-width grain bands: dark streaks with a light fleck in each,
        // staggered so adjacent tiles don't align into a drum line
        const bands = [
            [9, 2, 0.16], [13, 1, 0.12], [17, 2, 0.18], [21, 1, 0.10],
        ]
        for (const [y, h, a] of bands) {
            g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(0, y, TILE, h)
        }
        g.fillStyle = 'rgba(180,120,62,0.5)'
        g.fillRect(2, 9, 7, 1); g.fillRect(13, 17, 6, 1) // light flecks against the bands
        // bolts along the foot, set in from the chrome edge
        g.fillStyle = 'rgba(0,0,0,0.30)'
        g.fillRect(2, TILE - 4, 2, 1); g.fillRect(TILE / 2 - 1, TILE - 4, 2, 1); g.fillRect(TILE - 4, TILE - 4, 2, 1)
        g.fillStyle = PAL.chromeLo; g.fillRect(0, TILE - 2, TILE, 2) // chrome foot
    }

    // --- pass props (#7680 gap 2): plate stacks and clipped slips waiting on
    // the counter. Drawn over the counter row at fixed columns by index.jsx so
    // the pass reads as a pass; no sim state, and actors draw after them so
    // cooks still pass in front.
    S.plateStack = (function () {
        const [c, g] = mk(12, 10)
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 8, 12, 2) // contact shadow on the slab
        for (const [y, w, x] of [[6, 10, 1], [4, 11, 0], [2, 10, 1]]) {
            g.fillStyle = PAL.paper; g.fillRect(x, y, w, 2)
            g.fillStyle = y === 2 ? PAL.steelHi : PAL.chromeLo
            g.fillRect(x, y, w, 1) // rim catch-light on each plate
        }
        return c
    })()
    S.ticketClip = (function () {
        const [c, g] = mk(8, 10)
        g.fillStyle = PAL.chromeLo; g.fillRect(0, 0, 8, 1) // clip bar
        g.fillStyle = PAL.paper; g.fillRect(0, 1, 8, 7) // slip
        g.fillStyle = '#50484a'; g.fillRect(1, 3, 6, 1); g.fillRect(1, 5, 5, 1); g.fillRect(1, 7, 6, 1)
        g.fillStyle = PAL.paperLo; g.fillRect(0, 8, 2, 2); g.fillRect(4, 8, 2, 2); g.fillRect(6, 9, 2, 1) // torn hem
        return c
    })()

    // --- station: walk-in cooler (two tiles wide) -----------------------
    S.cooler = mk(TILE, TILE)[0]
    {
        const g = S.cooler.getContext('2d')
        g.fillStyle = PAL.steel; g.fillRect(0, 0, TILE, TILE)
        g.fillStyle = PAL.steelHi; g.fillRect(0, 0, TILE, 3)
        g.fillStyle = PAL.steelLo; g.fillRect(0, TILE - 3, TILE, 3); g.fillRect(TILE - 1, 0, 1, TILE)
        g.fillStyle = PAL.steelLo; g.fillRect(0, 3, TILE, 1) // gasket shadow under the top highlight
        g.fillRect(0, TILE - 4, TILE, 1) // door bottom seal: fridge doors, not cabinet tops
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(3, 5, 2, TILE - 10) // handle slot
        g.fillStyle = PAL.chrome; g.fillRect(3, 4, 3, TILE - 8)
        g.fillStyle = PAL.steelLo; g.fillRect(4, 6, 1, TILE - 12)
        // #12978: frost bloom on the doors — the cooler says "cold" at a glance
        g.fillStyle = 'rgba(232,240,244,0.14)'
        g.fillRect(7, 6, 3, 1); g.fillRect(13, 9, 2, 1); g.fillRect(9, 14, 3, 1); g.fillRect(16, 6, 2, 1); g.fillRect(11, 18, 2, 1)
    }

    // --- burners: ring-cooktop inset + flame states -------------------------
    // Critique #9917 (gap 3): the old slatted boxes read as two dark holes —
    // "the functional heart of a cooking game" was the least legible thing on
    // the line. Each tile is now a black-glass cooktop carrying a cast-iron
    // RING burner: the ring says burner at a glance, a lit ring glows through
    // the iron with tongues off the top arc, and the oven front below (chrome
    // handle + vent slits) puts the range on the line instead of one more
    // cabinet door. The patty states still draw over the centre, ring peeking.
    const RC = { cx: 11.5, cy: 9.5, r0: 3.4, r1: 5.4 } // ring band around the hub
    const ringBand = (x, y) => {
        const d = Math.hypot(x - RC.cx, y - RC.cy)
        return d >= RC.r0 && d <= RC.r1
    }
    S.burner = {}
    {
        const [c, g] = mk(TILE, TILE)
        g.drawImage(S.wall, 0, 0) // wall + cabinet under the cooktop: the row stays one run
        g.fillStyle = PAL.steelLo; g.fillRect(2, 3, TILE - 4, 14) // steel rim: inset appliance, not a hole (#7680)
        g.fillStyle = '#26262a'; g.fillRect(3, 4, TILE - 6, 12) // black glass top
        g.fillStyle = '#3a3a40'; g.fillRect(3, 4, TILE - 6, 1) // glass sheen
        for (let y = 4; y <= 15; y++) for (let x = 6; x <= 17; x++) {
            if (!ringBand(x, y)) continue
            g.fillStyle = ((x + y) & 3) ? '#5a544a' : '#46413a' // cast iron, mottled
            g.fillRect(x, y, 1, 1)
        }
        g.fillStyle = '#38342e'; g.fillRect(10, 8, 3, 3) // hub
        // oven front under the glass: handle bar + vent slits
        g.fillStyle = PAL.chrome; g.fillRect(3, 18, TILE - 6, 1)
        g.fillStyle = PAL.equipLo; g.fillRect(5, 20, 3, 1); g.fillRect(10, 20, 4, 1); g.fillRect(16, 20, 3, 1)
        S.burner.empty = c
    }
    S.flame = []
    for (let f = 0; f < 4; f++) {
        const [c, g] = mk(TILE, TILE)
        g.drawImage(S.burner.empty, 0, 0)
        const cols = [PAL.fire1, PAL.fire2, PAL.fire3]
        for (let y = 4; y <= 15; y++) for (let x = 6; x <= 17; x++) {
            if (!ringBand(x, y)) continue
            g.fillStyle = cols[(x + y + f) % 3] // the ring itself glows
            g.fillRect(x, y, 1, 1)
        }
        for (const [tx, ph] of [[8, 0], [11, 1], [14, 2]]) { // tongues off the top arc
            const hgt = 2 + ((ph + f) % 2)
            g.fillStyle = cols[(ph + f) % 3]
            g.fillRect(tx, 7 - hgt, 2, hgt)
        }
        S.flame.push(c)
    }
    {
        const [c, g] = mk(TILE, TILE)
        g.drawImage(S.burner.empty, 0, 0)
        for (let y = 4; y <= 15; y++) for (let x = 6; x <= 17; x++) {
            if (Math.hypot(x - RC.cx, y - RC.cy) > RC.r0) continue
            g.fillStyle = '#3a3238'; g.fillRect(x, y, 1, 1) // charred slab inside the ring
        }
        g.fillStyle = '#484048'; g.fillRect(9, 7, 3, 1); g.fillRect(12, 8, 2, 1) // char catch-light
        S.burner.burnt = c
    }

    // --- pot states ---------------------------------------------------------
    // shared stainless shell: wall + cabinet base, steel body with rim
    // highlight, dark base and side handles — the pot reads as a vessel in
    // every state, not a grey dash on the wall (#5369)
    function potShell(g) {
        g.drawImage(S.wall, 0, 0)
        g.fillStyle = PAL.steel; g.fillRect(5, 6, 14, 12)
        g.fillStyle = PAL.steelHi; g.fillRect(5, 6, 14, 2)
        g.fillStyle = PAL.steelLo; g.fillRect(5, 16, 14, 2)
        g.fillStyle = PAL.steelLo; g.fillRect(3, 8, 2, 3); g.fillRect(19, 8, 2, 3)
        g.fillStyle = '#181416'; g.fillRect(7, 8, 10, 8) // mouth
        // #12978: at play scale the dark mouth read as a void in the steel run.
        // Ink lines above and below the body seat it as a distinct vessel, and
        // a ladle parked over the right rim says soup pot before anything boils.
        g.fillStyle = PAL.ink; g.fillRect(4, 5, 16, 1); g.fillRect(4, 18, 16, 1)
        g.fillStyle = PAL.chromeLo; g.fillRect(17, 3, 1, 6) // ladle handle over the rim
        g.fillStyle = PAL.chrome; g.fillRect(16, 2, 3, 2) // scoop head
    }
    S.pot = {}
    {
        const [c, g] = mk(TILE, TILE)
        potShell(g)
        S.pot.empty = c
    }
    S.pot.veg = (function () {
        const [c, g] = mk(TILE, TILE)
        potShell(g)
        g.fillStyle = PAL.potato; g.fillRect(8, 9, 4, 3)
        g.fillStyle = PAL.tomato; g.fillRect(12, 9, 4, 3)
        return c
    })()
    S.boil = []
    for (let f = 0; f < 4; f++) {
        const [c, g] = mk(TILE, TILE)
        potShell(g)
        g.fillStyle = PAL.soup; g.fillRect(7, 8, 10, 8)
        g.fillStyle = '#f8ecd0'; g.fillRect(7, 8, 10, 1) // surface
        g.fillStyle = '#fff8e0'
        g.fillRect(8 + (f * 3) % 5, 12 - (f % 2), 2, 2)
        g.fillRect(12 + (f * 5) % 4, 13 - ((f + 1) % 2), 2, 2)
        S.boil.push(c)
    }
    S.pot.ready = (function () {
        const [c, g] = mk(TILE, TILE)
        g.drawImage(S.boil[0], 0, 0)
        g.fillStyle = '#fff8e0'
        g.fillRect(8, 1, 2, 3); g.fillRect(13, 0, 2, 3) // steam
        return c
    })()
    S.pot.ruined = (function () {
        const [c, g] = mk(TILE, TILE)
        potShell(g)
        g.fillStyle = '#7c5820'; g.fillRect(7, 8, 10, 4)
        g.fillStyle = '#5c4010'; g.fillRect(4, 6, 16, 2) // slop on the rim
        g.fillStyle = '#5c4010'; g.fillRect(15, 8, 2, 3) // drip
        return c
    })()

    // --- tap ----------------------------------------------------------------
    // seated on the same wall + cabinet run: valve on the backsplash, spout
    // over a dark inset basin with chrome rim and drain (#9917 critique 3):
    // the sink finally reads as a sink, not a faucet floating on a grey door.
    S.tap = mk(TILE, TILE)[0]
    {
        const g = S.tap.getContext('2d')
        g.drawImage(S.wall, 0, 0)
        g.fillStyle = PAL.chromeLo; g.fillRect(10, 4, 3, 1) // valve handle
        g.fillStyle = PAL.steelLo; g.fillRect(10, 5, 3, 5) // riser
        g.fillStyle = PAL.steel; g.fillRect(4, 7, 10, 3) // spout head
        g.fillStyle = PAL.steelHi; g.fillRect(4, 7, 10, 1)
        g.fillStyle = PAL.water; g.fillRect(7, 10, 2, 5) // stream into the bowl
        g.fillStyle = PAL.chrome; g.fillRect(3, 14, TILE - 6, 1) // basin rim
        g.fillStyle = '#2c3a44'; g.fillRect(4, 15, TILE - 8, 5) // bowl
        g.fillStyle = '#1a242c'; g.fillRect(5, 16, TILE - 10, 3) // bowl shade
        g.fillStyle = PAL.steelLo; g.fillRect(11, 17, 2, 2) // drain
    }

    // --- board with build states -------------------------------------------
    // cutting board seated in the cabinet run; the burger tower rises off the
    // plank into the backsplash so build progress reads at a glance (#5369)
    S.board = {}
    S.boardBase = mk(TILE, TILE)[0]
    {
        const g = S.boardBase.getContext('2d')
        g.drawImage(S.wall, 0, 0)
        g.fillStyle = '#7a4c20'; g.fillRect(2, 5, TILE - 4, 9)
        g.fillStyle = PAL.woodHi; g.fillRect(2, 5, TILE - 4, 2)
        g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(2, 9, TILE - 4, 1); g.fillRect(2, 11, TILE - 4, 1)
        S.board.none = S.boardBase
    }
    S.board.bun = (function () {
        const [c, g] = mk(TILE, TILE)
        g.drawImage(S.boardBase, 0, 0)
        g.fillStyle = PAL.bun; g.fillRect(6, 7, 12, 5)
        g.fillStyle = '#eec070'; g.fillRect(6, 7, 12, 2)
        return c
    })()
    S.board.buntom = (function () {
        const [c, g] = mk(TILE, TILE)
        g.drawImage(S.board.bun, 0, 0)
        g.fillStyle = PAL.tomato; g.fillRect(7, 5, 10, 3)
        g.fillStyle = '#f05848'; g.fillRect(7, 5, 10, 1)
        return c
    })()
    S.board.melt = (function () {
        const [c, g] = mk(TILE, TILE)
        g.drawImage(S.board.buntom, 0, 0)
        g.fillStyle = PAL.pattyC; g.fillRect(6, 3, 12, 3)
        g.fillStyle = '#f8d860'; g.fillRect(6, 3, 12, 1) // cheese shine
        return c
    })()

    // --- service window ------------------------------------------------------
    // #12978 gap 3: the old tile was a dark green box with one lamp stripe —
    // at play scale it read as an unlabeled bin floating in the checker, and
    // the service half carried no tell of what happens there. The hatch now
    // says "pass": ink-outlined steel frame, lit PASS lamp over a dark opening,
    // a chrome ledge with clean plates waiting on it (the same decor language
    // as the #7680 counter plate stacks). Serve still fires from this cell;
    // nothing about the sim changed.
    S.window = mk(TILE, TILE)[0]
    {
        const g = S.window.getContext('2d')
        g.fillStyle = PAL.steelLo; g.fillRect(0, 0, TILE, TILE)
        // ink frame: the hatch sits in the steel language instead of floating
        g.fillStyle = PAL.ink
        g.fillRect(0, 0, TILE, 1); g.fillRect(0, TILE - 1, TILE, 1)
        g.fillRect(0, 0, 1, TILE); g.fillRect(TILE - 1, 0, 1, TILE)
        // header band + PASS lamp (the lamp keeps its old stripe)
        g.fillStyle = PAL.steel; g.fillRect(1, 1, TILE - 2, 6)
        g.fillStyle = PAL.steelHi; g.fillRect(1, 1, TILE - 2, 1)
        g.fillStyle = '#38d058'; g.fillRect(4, 3, TILE - 8, 2)
        // the opening: dark pass with a top inner shadow and lamp spill
        g.fillStyle = '#1d3a24'; g.fillRect(3, 8, TILE - 6, 12)
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(3, 8, TILE - 6, 2)
        g.fillStyle = 'rgba(240,216,96,0.10)'; g.fillRect(3, 10, TILE - 6, 3)
        // chrome ledge + two clean plate stacks waiting on it
        g.fillStyle = PAL.chrome; g.fillRect(2, 20, TILE - 4, 2)
        g.fillStyle = PAL.chromeLo; g.fillRect(2, 22, TILE - 4, 1)
        g.fillStyle = PAL.steelHi; g.fillRect(5, 17, 7, 1)
        g.fillStyle = PAL.paper; g.fillRect(5, 18, 7, 1)
        g.fillStyle = PAL.steelHi; g.fillRect(5, 19, 7, 1)
        g.fillStyle = PAL.paper; g.fillRect(13, 18, 6, 1)
        g.fillStyle = PAL.steelHi; g.fillRect(13, 19, 6, 1)
    }

    // --- items (12px) ---------------------------------------------------------
    S.item = {}
    const item = (fn) => { const [c, g] = mk(12, 12); fn(g); return c }
    S.item.bun = item((g) => { g.fillStyle = PAL.bun; g.fillRect(1, 4, 10, 6); g.fillStyle = '#eec070'; g.fillRect(1, 4, 10, 2) })
    S.item.tom = item((g) => { g.fillStyle = PAL.tomato; g.fillRect(2, 3, 8, 8); g.fillStyle = '#38a848'; g.fillRect(4, 1, 4, 2) })
    S.item.pot = item((g) => { g.fillStyle = PAL.potato; g.fillRect(2, 4, 8, 6); g.fillStyle = '#8a6838'; g.fillRect(4, 6, 1, 1); g.fillRect(7, 8, 1, 1) })
    S.item.patty = item((g) => { g.fillStyle = PAL.patty; g.fillRect(2, 5, 8, 4); g.fillStyle = '#a85838'; g.fillRect(2, 5, 8, 1) })
    S.item.pattyC = item((g) => { g.fillStyle = PAL.pattyC; g.fillRect(2, 5, 8, 4); g.fillStyle = '#301808'; g.fillRect(2, 7, 8, 1) })
    S.item.ruin = item((g) => { g.fillStyle = PAL.char; g.fillRect(2, 5, 8, 4); g.fillStyle = '#000'; g.fillRect(3, 6, 2, 2) })
    S.item.water = item((g) => { g.fillStyle = PAL.steel; g.fillRect(3, 3, 6, 8); g.fillStyle = PAL.water; g.fillRect(3, 3, 6, 3) })
    S.item.soup = item((g) => { g.fillStyle = '#e8e0d0'; g.fillRect(1, 5, 10, 5); g.fillStyle = PAL.soup; g.fillRect(2, 4, 8, 2); g.fillStyle = '#fff8e0'; g.fillRect(4, 1, 2, 2) })
    S.item.melt = item((g) => { g.fillStyle = PAL.bun; g.fillRect(1, 7, 10, 4); g.fillStyle = PAL.pattyC; g.fillRect(1, 5, 10, 2); g.fillStyle = '#eec070'; g.fillRect(1, 3, 10, 2) })
    S.item.meltG = item((g) => { g.drawImage(S.item.melt, 0, 0); g.fillStyle = PAL.tomato; g.fillRect(2, 2, 8, 2) })

    // --- cooks: 4 seats x 4 walk frames, 16x22, drawn per direction ------
    // The frame canvas is 18x24 with the body at (1,1): a 1px ink outline
    // grows around the whole silhouette (#7662 gap #1 — seat 0's apron sat on
    // the floor's own red and the cook sank into the checker). The outline is
    // the 8-offset union of the body tinted source-in, so it hugs legs, arms
    // and hat brim exactly instead of boxing the sprite.
    //
    // #8683 art pass — the apron hem is the trailing element (ART.md Rule 2:
    // something sways or settles after the motion ends, the PRINCE's sash law).
    // The hem row lags the stride by one step (hem = -legOffset), the swung
    // pixel leaves a shade fold where it vacated, and S.cookSettle carries the
    // two-frame beat the cook plays after stopping: hem swings out with a 1px
    // settle-crouch, then rests. The walk bob itself stays in index.jsx (the
    // whole sprite lifts off the grounded shadow); here only the cloth moves.
    const cookCanvas = (seat, f, hem, dy) => {
        const [c, g] = mk(18, 24)
        const [bc, b] = mk(16, 22)
        const ap = PAL.apron[seat]
        b.save()
        b.translate(0, dy || 0)
        // legs (walk cycle)
        b.fillStyle = '#2a2430'
        const lo = [0, 1, 0, -1][f]
        b.fillRect(4 + lo, 18, 3, 4); b.fillRect(9 - lo, 18, 3, 4)
        // shoes
        b.fillStyle = '#141014'
        b.fillRect(3 + lo, 21, 4, 1); b.fillRect(9 - lo, 21, 4, 1)
        // apron body: torso rows, then the hem row swayed by `hem`
        b.fillStyle = ap; b.fillRect(3, 10, 10, 7)
        b.fillStyle = 'rgba(255,255,255,0.25)'; b.fillRect(3, 10, 10, 1)
        b.fillStyle = 'rgba(0,0,0,0.35)'; b.fillRect(3, 17, 10, 1) // shade fold under the hem
        b.fillStyle = ap; b.fillRect(3 + (hem || 0), 17, 10, 1) // hem row
        b.fillStyle = 'rgba(0,0,0,0.2)'; b.fillRect(3 + (hem || 0), 17, 10, 1) // hem underside shade
        // arms (#9917 pass 2, critique gap #2): sleeve + skin hand. The old
        // all-apron arm sat flush with the torso in the same colour, so the
        // silhouette just widened 2px and the ink outline notched mid-walk
        // instead of reading as a limb. The hand caps the sleeve with a clear
        // terminator, and a shade column on the torso side separates arm from
        // body so the two read as distinct shapes at 2x.
        const ay = f % 2, aby = (f + 1) % 2
        b.fillStyle = ap
        b.fillRect(1, 11 + ay, 2, 3); b.fillRect(13, 11 + aby, 2, 3)
        b.fillStyle = PAL.skin
        b.fillRect(1, 14 + ay, 2, 2); b.fillRect(13, 14 + aby, 2, 2)
        b.fillStyle = 'rgba(0,0,0,0.25)'
        b.fillRect(2, 11 + ay, 1, 5); b.fillRect(13, 11 + aby, 1, 5)
        // head + hat
        b.fillStyle = PAL.skin; b.fillRect(4, 5, 8, 6)
        b.fillStyle = PAL.skinLo; b.fillRect(4, 10, 8, 1)
        b.fillStyle = PAL.hat; b.fillRect(3, 1, 10, 5); b.fillRect(2, 4, 12, 2)
        b.fillStyle = 'rgba(0,0,0,0.12)'; b.fillRect(2, 5, 12, 1)
        // seat number pip
        b.fillStyle = '#fff'; b.fillRect(7, 12, 2, 2)
        b.restore()
        // 8-offset union tinted source-in: ink hugs the silhouette exactly
        for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]])
            g.drawImage(bc, ox, oy)
        g.globalCompositeOperation = 'source-in'
        g.fillStyle = PAL.ink
        g.fillRect(0, 0, 18, 24)
        g.globalCompositeOperation = 'source-over'
        g.drawImage(bc, 1, 1)
        return c
    }
    // hem lags the stride: legs push lo = [0,1,0,-1], the cloth trails -lo
    const HEM = [0, -1, 0, 1]
    S.cook = []
    S.cookSettle = []
    for (let seat = 0; seat < 4; seat++) {
        const frames = []
        for (let f = 0; f < 4; f++) frames.push(cookCanvas(seat, f, HEM[f], 0))
        S.cook.push(frames)
        // settle beat (#8683): hem swings out with the crouch, then rests
        S.cookSettle.push([cookCanvas(seat, 0, 1, 1), cookCanvas(seat, 0, 0, 0)])
    }

    // grounded shadow: two ink rows the cook stands ON, drawn on the tile
    // ground under the walk bob so the figure reads as resting on the floor
    // instead of hovering (#7662 gap #1).
    {
        const [sc, s] = mk(16, 2)
        s.fillStyle = 'rgba(24,16,24,0.30)'
        s.fillRect(4, 0, 8, 1)
        s.fillStyle = 'rgba(24,16,24,0.18)'
        s.fillRect(2, 1, 12, 1)
        S.cookShadow = sc
    }

    // --- #2084 keying pose: a mic raised to the mouth, 2 frames ------------
    // drawn INSIDE the cook's facing transform (local x 0..16, head at y 5..11),
    // so it mirrors with the sprite. Frame 1 lights the key LED and lifts the
    // capsule a pixel — the take breathes instead of freezing.
    S.radio = []
    for (let f = 0; f < 2; f++) {
        const [c, g] = mk(12, 12)
        const dy = f ? -1 : 0
        g.fillStyle = PAL.skin; g.fillRect(2, 9, 3, 3) // raised hand at the chin
        g.fillStyle = PAL.steel; g.fillRect(4, 4 + dy, 3, 4) // mic body
        g.fillStyle = PAL.steelHi; g.fillRect(4, 3 + dy, 3, 1) // capsule crown
        g.fillStyle = '#20181c'; g.fillRect(5, 8 + dy, 1, 2) // stem
        if (f) { g.fillStyle = '#f05030'; g.fillRect(8, 3, 2, 2) } // key light on air
        S.radio.push(c)
    }

    // --- ticket slip --------------------------------------------------------
    S.slip = {}
    for (const dish of ['soup', 'melt']) {
        const [c, g] = mk(34, 30)
        g.fillStyle = PAL.paper; g.fillRect(0, 0, 34, 30)
        g.fillStyle = PAL.paperLo
        for (let x = 0; x < 34; x += 4) g.fillRect(x, 28, 2, 2) // torn edge
        g.fillStyle = '#50484a'; g.fillRect(3, 3, 28, 2)
        g.fillStyle = dish === 'soup' ? PAL.soup : PAL.pattyC
        g.fillRect(4, 8, 10, 10)
        g.fillStyle = '#50484a'
        g.fillRect(17, 9, 14, 1); g.fillRect(17, 13, 12, 1); g.fillRect(17, 17, 14, 1)
        g.fillStyle = '#181018'
        g.fillRect(4, 21, 26, 1)
        S.slip[dish] = c
    }

    return S
}
