// SUPER MARIO KART — the course as pure data.
//
// Everything the road IS lives here: a closed Catmull-Rom centerline through
// hand-placed control points, sampled into a polyline whose every point knows
// its tangent, arc length and curvature. The renderer builds its Mode 7 ground
// texture FROM this data, the sim asks it what surface a kart is standing on,
// and scripts/kartcheck.mjs audits it before anyone drives on it — the same
// contract Spy Hunter's script.js signs for a straight road, extended to a
// circuit: minimum radius, no self-crossing road, every feature on asphalt.
//
// World units = texture pixels (the ground texture is TX x TY, 1:1 with the
// world). y grows DOWN. The course runs one lap clockwise from the start
// gate at index 0, which sits on the long bottom straight.
//
// THE CUP LADDER (#11343, then #11165 item 3 — gap MarioKart#0 "one circuit
// against twenty"): the original's Mushroom Cup runs MARIO CIRCUIT 1, DONUT
// PLAINS 1, GHOST VALLEY 1, BOWSER CASTLE 1, so the course is a FACTORY —
// makeCourse() builds one circuit's centerline, features and scenery from its
// control points. MARIO is built by the exact code path it always was (same
// points, same order, same closures), so every pinned stream stays
// byte-identical; DONUT PLAINS 1 is the second circuit (a flowing hill course
// with a river crossing); GHOST VALLEY 1 the third (#11165: a winding night
// loop — a swamp band under two bridges, its own night palette); BOWSER
// CASTLE 1 the fourth (#11411 stage 1: a night-castle loop — a lava moat
// under two bridges, its own fire-glow palette; the cart's zippers, ramps
// and Thwomps are stage 2). The legacy
// single-course exports below are MARIO, so every existing caller — attract,
// kartplay, kartcheck — keeps racing the proven circuit untouched.

export const TX = 2048
export const TY = 2048
export const ROAD_R = 150            // half-width of asphalt
export const KERB_R = ROAD_R + 18    // red/white rumble strip
export const WALL_R = ROAD_R + 58    // grass ends, barrier: the wall

// Hand-carved MARIO CIRCUIT: long start straight with the dash panels, a
// sweeping right-hander, an S back up the right side, the top straight
// heading home westbound, a tight-but-legal hairpin in the north-west, and
// one long tangent arc in the south bringing you onto the line. The point
// spacings are not folklore: every corner here was widened until the audit
// (scripts/kartcheck.mjs) proved min radius >= 200 and no road overlap —
// a radius of 200 is flat-out at top speed (9.2 < 0.055 * 200).
const MARIO_CONTROL = [
    [960, 1810], [1330, 1790],
    [1610, 1715], [1780, 1620], [1875, 1475], [1910, 1290],
    [1890, 1090], [1810, 950], [1710, 830], [1650, 700], [1620, 560], [1560, 430], [1460, 325], [1320, 250],
    [1150, 215], [970, 195], [790, 215], [630, 285],
    [490, 420], [425, 600], [448, 790], [505, 935], [525, 1070], [500, 1205], [455, 1335], [425, 1465], [445, 1625], [515, 1735], [630, 1798], [765, 1818],
]

// Hand-carved DONUT PLAINS 1 (#11343): the Mushroom Cup's second course, read
// from the 1992 cart's rhythm — a long start straight, ONE sweeping
// right-hander up the east side (the cart's turn 1 is a single big arc, not
// Mario's compound), a long smooth arc rounding the north-east, a westbound
// top straight with a lazy wave, the north-west corner dropping into the
// west-side run where the river crosses (the cart's bridge section), and a
// south-west sweeper whose turn is spread over five joints of <=21° — the
// audit's law is the concentration, not the total: MARIO's own sweeper
// proves ~25° per 130px joint is the legal edge, so DONUT's stays under it.
// The north-east and north-west corners are carved as explicit arcs /
// gradual sequences, evenly spaced, because hand-placed joints kept
// concentrating the turn into one sample.
const DONUT_CONTROL = [
    [1020, 1845], [1240, 1830], [1460, 1795],
    [1660, 1725], [1830, 1600], [1920, 1430],
    [1930, 1230], [1880, 1040],
    [1790, 880], [1730, 710],
    [1710, 560], [1683, 422], [1605, 305],
    [1488, 227], [1350, 200],
    [1190, 220], [1000, 265], [840, 325],
    [730, 375], [610, 455], [525, 585],
    [480, 740], [495, 915], [480, 1090],
    [450, 1265], [430, 1440], [450, 1610],
    [505, 1725], [590, 1800], [710, 1845],
    [860, 1852],
]

function catmull(p0, p1, p2, p3, t) {
    const t2 = t * t; const t3 = t2 * t
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
}

function build(CONTROL) {
    const pts = []
    const n = CONTROL.length
    const SEG = 26
    for (let i = 0; i < n; i++) {
        const p0 = CONTROL[(i - 1 + n) % n]; const p1 = CONTROL[i]
        const p2 = CONTROL[(i + 1) % n]; const p3 = CONTROL[(i + 2) % n]
        for (let j = 0; j < SEG; j++) {
            const t = j / SEG
            pts.push({ x: catmull(p0[0], p1[0], p2[0], p3[0], t), y: catmull(p0[1], p1[1], p2[1], p3[1], t) })
        }
    }
    // Tangent, arc length, curvature (radians per world px).
    let s = 0
    const N = pts.length
    // pass 1: tangents and segment lengths (a point's curvature needs the
    // NEXT point's tangent, so it cannot ride in this loop — the first
    // version shipped 623 NaN curvatures for exactly that reason).
    for (let i = 0; i < N; i++) {
        const p = pts[i]; const q = pts[(i + 1) % N]; const o = pts[(i - 1 + N) % N]
        p.i = i
        p.a = Math.atan2(q.y - o.y, q.x - o.x)
        p.d = Math.hypot(q.x - p.x, q.y - p.y)
    }
    // pass 2: arc length and curvature
    for (let i = 0; i < N; i++) {
        const p = pts[i]
        p.s = s
        s += p.d
        let da = pts[(i + 1) % N].a - p.a
        while (da > Math.PI) da -= Math.PI * 2
        while (da < -Math.PI) da += Math.PI * 2
        p.k = da / Math.max(1, p.d)
    }
    return { pts, len: s, N }
}

// One circuit: the centerline plus everything placed ON it by arc length, so
// the audit can ask "is the dash panel on the asphalt?" and get an
// arithmetic answer, not a screenshot. The body is the module's old top-level
// code verbatim, per course — MARIO's numbers come out bit-identical.
function makeCourse(id, name, CONTROL, feats) {
    const T = build(CONTROL)

    // nearest(x, y, hint) — the centerline point closest to a world position,
    // with its signed lateral offset (positive = right of the direction of
    // travel). The hint is the caller's last known index; the window is wide
    // enough that even a full infield cut re-locks on the correct stretch.
    function nearest(x, y, hint = -1) {
        let bi = 0; let bd = Infinity
        const scan = (i) => {
            const p = T.pts[i]
            const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y)
            if (d < bd) { bd = d; bi = i }
        }
        if (hint >= 0) {
            for (let w = -150; w <= 150; w++) scan((hint + w + T.N * 2) % T.N)
        } else {
            for (let i = 0; i < T.N; i += 2) scan(i)
        }
        const p = T.pts[bi]
        const lat = (x - p.x) * -Math.sin(p.a) + (y - p.y) * Math.cos(p.a)
        return { i: bi, lat, dist: Math.sqrt(bd), s: p.s, a: p.a }
    }

    // Maximum |curvature| over the next n points — how hard the road bends
    // right where you are heading. The physics and the CPU brake lines off it.
    function aheadK(i, n = 40) {
        let k = 0
        for (let w = 0; w < n; w++) k = Math.max(k, Math.abs(T.pts[(i + w) % T.N].k))
        return k
    }

    // What is under a wheel (or a whole kart): road, kerb, grass, or wall.
    function surfaceAt(x, y, hint) {
        const n = nearest(x, y, hint)
        const a = Math.abs(n.lat)
        const surf = a <= ROAD_R ? 'road' : a <= KERB_R ? 'kerb' : a <= WALL_R ? 'grass' : 'wall'
        return { ...n, surf }
    }

    const pct = (f) => f * T.len
    const BOOSTS = feats.boostFracs.map((f) => {
        const s = pct(f)
        const i = T.pts.find((p) => p.s >= s).i ?? 0
        const p = T.pts[i]
        return { s0: s - 55, s1: s + 55, i, x: p.x, y: p.y, a: p.a }
    })

    const BOXES = []
    for (const row of feats.boxRows) {
        const s = pct(row.f)
        const p = T.pts.find((q) => q.s >= s)
        for (const lat of [-110, 0, 110]) {
            BOXES.push({
                x: p.x + Math.cos(p.a + Math.PI / 2) * lat,
                y: p.y + Math.sin(p.a + Math.PI / 2) * lat,
                lat, s,
            })
        }
    }

    // Oil slicks: the original's courses carry hazards — oil that spins you
    // out. Placed by arc length like every other feature and audited onto the
    // asphalt (scripts/kartcheck.mjs). None sits on the launch straight or
    // into turn 1 — the player's first seconds stay clean; the rest ask the
    // line for a steer, never a coin flip. r is the grip radius the sim tests.
    const SLICKS = feats.slickDefs.map((d) => {
        const s = pct(d.f)
        const p = T.pts.find((q) => q.s >= s)
        return {
            x: p.x + Math.cos(p.a + Math.PI / 2) * d.lat,
            y: p.y + Math.sin(p.a + Math.PI / 2) * d.lat,
            lat: d.lat, s, i: p.i, a: p.a, r: 36,
        }
    })

    // Gophers (#11411): the circuit's living hazard — a burrower that leaps
    // onto a rolling kart and rides it until the driver shakes it loose with
    // L/R (the README honest gap this closes). Placed by arc length like
    // every other feature; the sim's gophersStep() owns the law, this only
    // says WHERE they wait. MARIO CIRCUIT carries them — the issue names the
    // course; the other circuits ship none until a stage says otherwise.
    // The kartcheck audit holds the same laws as the slicks: on the asphalt,
    // clear of the launch zone, clear of the grid footprint.
    const GOPHERS = (feats.gopherDefs || []).map((d, id) => {
        const s = pct(d.f)
        const p = T.pts.find((q) => q.s >= s)
        return {
            x: p.x + Math.cos(p.a + Math.PI / 2) * d.lat,
            y: p.y + Math.sin(p.a + Math.PI / 2) * d.lat,
            lat: d.lat, s, i: p.i, a: p.a, id,
        }
    })

    // Zippers (#11411 stage 2): the castle's wall-riding boost strips — the
    // dash panels' hotter cousins, placed by arc length + lateral offset like
    // every other feature. The sim's zippers() owns the law; this only says
    // WHERE the rim glows (half = the strip's half-length along the arc).
    const ZIPPS = (feats.zipDefs || []).map((d, id) => {
        const s = pct(d.f)
        const p = T.pts.find((q) => q.s >= s)
        return {
            x: p.x + Math.cos(p.a + Math.PI / 2) * d.lat,
            y: p.y + Math.sin(p.a + Math.PI / 2) * d.lat,
            lat: d.lat, s, s0: s - d.half, s1: s + d.half, i: p.i, a: p.a, id,
        }
    })

    // Thwomps (#11411 stage 2): the keep's hammering stone — a block that
    // hangs over the track and slams on its own clock. Placed by arc length;
    // the sim's thwompsStep() owns the law (the cycle is a pure function of
    // g.tick + phase — the renderer reads the same export), this only says
    // WHERE they hang and how often.
    const THWOMPS = (feats.thwompDefs || []).map((d, id) => {
        const s = pct(d.f)
        const p = T.pts.find((q) => q.s >= s)
        return {
            x: p.x + Math.cos(p.a + Math.PI / 2) * d.lat,
            y: p.y + Math.sin(p.a + Math.PI / 2) * d.lat,
            lat: d.lat, s, i: p.i, a: p.a, id,
            period: d.period, phase: d.phase,
        }
    })

    // The ramp (#11411 stage 3): the castle's launch wedge — placed by arc
    // length + lateral offset like every other feature. The sim's
    // rampZones() owns the law (launch, arc, landing); this only says WHERE
    // the wedge rides (half = the wedge's half-length along the arc).
    const RAMPS = (feats.rampDefs || []).map((d, id) => {
        const s = pct(d.f)
        const p = T.pts.find((q) => q.s >= s)
        return {
            x: p.x + Math.cos(p.a + Math.PI / 2) * d.lat,
            y: p.y + Math.sin(p.a + Math.PI / 2) * d.lat,
            lat: d.lat, s, s0: s - d.half, s1: s + d.half, half: d.half, i: p.i, a: p.a, id,
        }
    })

    // Coins (scout round 2, #13249): the 1992 cart's course resource — the
    // gold the roads carry. Placed by arc length + lateral offset like every
    // other feature; the sim's coins() owns the law (pickup, the speed cap,
    // the costs), this only says WHERE the gold rides. The original scatters
    // them in rows and singles across the course and the count varies per
    // course; every placement rides the asphalt clear of the grid footprint
    // (the rows behind the line never see a coin) and clear of the slicks,
    // box rows, zippers, Thwomps and the ramp band (the kartcheck audit
    // measures all of them, the hazards' own recipe).
    const COINS = (feats.coinDefs || []).map((d, id) => {
        const s = pct(d.f)
        const p = T.pts.find((q) => q.s >= s)
        return {
            x: p.x + Math.cos(p.a + Math.PI / 2) * d.lat,
            y: p.y + Math.sin(p.a + Math.PI / 2) * d.lat,
            lat: d.lat, s, i: p.i, a: p.a, id,
        }
    })

    // Scenery: trees and grandstands outside the barrier, placed by index so
    // the list is the same in Node, in the browser, and in the harness — no
    // dice.
    const SCENERY = []
    for (let i = 0; i < T.N; i += 9) {
        const p = T.pts[i]
        if (p.s < 260 || (p.s > T.len - 200)) continue    // clear of the start gantry
        const side = (i % 18 === 0) ? 1 : -1
        const off = WALL_R + 90 + ((i * 7) % 60)
        const kind = (i % 27 === 0) ? 'stand'
            : (feats.sceneryStyle === 'castle' ? 'pillar' : 'tree')   // #11411: the keep's colonnade
        SCENERY.push({
            x: p.x + Math.cos(p.a + Math.PI / 2) * side * off,
            y: p.y + Math.sin(p.a + Math.PI / 2) * side * off,
            a: p.a, kind, h: 90 + (i % 5) * 16,
        })
    }

    return {
        id, name, ...T, ROAD_R, KERB_R, WALL_R,
        nearest, aheadK, surfaceAt,
        BOOSTS, BOXES, SLICKS, GOPHERS, ZIPPS, THWOMPS, RAMPS, COINS, SCENERY,
        START: { i: 0, s: 0 },
        // Checkpoint gates: four of them, and the lap only closes if all four
        // were armed in order — cutting a corner to fake a lap is
        // arithmetic-ally impossible, which is exactly what the harness asserts.
        CHECKPOINTS: [0.2, 0.4, 0.6, 0.8].map((f) => Math.round(pct(f))),
        // render-only identity (the sim never reads these): the river band
        // DONUT PLAINS 1 crosses, the palette overrides buildGround lays
        // over SNES for this course, and the sky palette the parallax band
        // paints in (#11411's per-course sky — the mask stays one shared
        // geometry, the colors are course data).
        river: feats.river || null,
        palette: feats.palette || null,
        sky: feats.sky || SKY_DAY,
        // the course bed (#11411's per-course tunes): the AudioController
        // bed name and its resting step — the race seam (index.jsx) glides
        // AROUND this base with kart speed, so each course's bed keeps its
        // own tempo family. MARIO CIRCUIT is the shipped mkcourse bed;
        // DONUT and GHOST carry their own (see AudioController's mkdonut /
        // mkghost comments).
        bed: feats.bed || 'mkcourse',
        bedStep: feats.bedStep || 0.105,
    }
}

// ---- the sky palettes (#11411, "per-course sky and tunes" — the sky half;
// the tunes half ships as each course's bed/bedStep below). SKY_DAY is the
// look every course has always shipped: the
// SNES strata constants the renderer used before this table existed, so
// MARIO CIRCUIT is pixel-identical after the extraction. DONUT brightens
// the band for high noon over the plains; GHOST drops the whole band to
// night — its ground palette already reads night, and a day sky over a
// night valley was the mismatch this pass closes. One table, three
// courses; the renderer packs it once per course and caches. ----
export const SKY_DAY = {
    gradTop: '#2038f8', gradBot: '#a8c8f8',
    mtnRim: '#b88870', mtnA: '#a87868', mtnB: '#906050',
    mtnC: '#7c5444', mtnD: '#684438', mtnBase: '#503428',
    cloud: '#f8f8f8',
    standRoof: '#e8e8f0', standTrim: '#d82800', standBeam: '#2a2a3a',
    standGold: '#f8d800', standBlue: '#88c8f8', standSkin: '#ffc8a0', standBase: '#3a3a46',
}

export const MARIO = makeCourse('mario', 'MARIO CIRCUIT', MARIO_CONTROL, {
    boostFracs: [0.055, 0.115, 0.40, 0.63],
    boxRows: [
        { f: 0.215 },   // exit of turn 1, across the racing line
        { f: 0.50 },    // mid top straight
        { f: 0.80 },    // exit of the left chicane
    ],
    slickDefs: [
        { f: 0.30, lat: 70 },   // the right-side S, past the turn-1 exit
        { f: 0.56, lat: -60 },  // the top straight, between the box row and the dash panel
        { f: 0.72, lat: 0 },    // the chicane approach — on the line, asks for a steer
        { f: 0.90, lat: 55 },   // the tangent arc bringing you onto the home straight
    ],
    // the burrows (#11411): three waiting on the line, spread past the slicks
    // and the box rows. The lats ride OFF the certified line's envelope — the
    // kartcheck placement gate measures the natural line AND the zero-box
    // slack pace threading every one at ≥72 px (the grab radius is 34): the
    // hazard is real for a wandering human line, and both proven paces never
    // ride one. (A fourth burrow at f 0.585 was measured out: the zero-box
    // pace swings 14 px past it on the top straight — three honest burrows
    // beat one that decides a proven race.) All clear of the launch zone and
    // of the grid footprint (the kartcheck audit measures both).
    gopherDefs: [
        { f: 0.36, lat: -110 }, // the right-side S, outside the line's -54 swing
        { f: 0.68, lat: 95 },   // the chicane approach, off the line's +18 cross
        { f: 0.86, lat: -110 }, // out of the chicane, before the grid band
    ],
    // the gold (#13249): the cart's scatter, ten on this course — and every
    // coin rides the certified line's own lateral (measured off the autopilot
    // run): the purse is the racing line's reward, not the centerline's, and
    // the CPU's center-hug leaves them for the driver who carries a line.
    // Clear of the slicks, the box rows, the burrows and the grid band.
    coinDefs: [
        { f: 0.08, lat: 12 }, { f: 0.15, lat: 16 }, { f: 0.25, lat: -4 },
        { f: 0.35, lat: 18 }, { f: 0.45, lat: 15 }, { f: 0.55, lat: 14 },
        { f: 0.65, lat: 33 }, { f: 0.75, lat: -23 }, { f: 0.85, lat: 16 },
        { f: 0.92, lat: 35 },
    ],
})

export const DONUT = makeCourse('donut', 'DONUT PLAINS 1', DONUT_CONTROL, {
    // dash panels on the straight and out of the two big sweepers
    boostFracs: [0.06, 0.30, 0.56, 0.84],
    boxRows: [
        { f: 0.24 },   // exit of the big right-hander
        { f: 0.52 },   // mid top straight, in the wave
        { f: 0.80 },   // sweeper exit, across the line onto the straight
    ],
    slickDefs: [
        { f: 0.34, lat: 60 },   // the east-side climb, past turn 1
        { f: 0.55, lat: -70 },  // the top straight's wave crest
        { f: 0.68, lat: 0 },    // the north-west corner exit — on the line
        { f: 0.90, lat: 50 },   // the sweeper's bridge exit, onto the straight
    ],
    // the gold (#13249): the plains' own scatter — nine, fewer than the
    // circuit's (the count varies per course), each riding the line's lateral
    // (measured off the autopilot run) and clear of the slicks, the box rows
    // and the river bridges
    coinDefs: [
        { f: 0.08, lat: 16 }, { f: 0.15, lat: 6 }, { f: 0.28, lat: -25 },
        { f: 0.35, lat: 12 }, { f: 0.45, lat: 27 }, { f: 0.55, lat: 38 },
        { f: 0.65, lat: 33 }, { f: 0.75, lat: -15 }, { f: 0.85, lat: 46 },
    ],
    // the river crossing: a render-only water band the west side bridges
    // (y in world px; the road strokes paint over it, so every crossing
    // reads as a bridge and the water only shows off-road)
    river: { y0: 985, y1: 1145 },
    // the cart's Donut Plains greens over SNES: brighter grass, white fence
    // instead of the grey barrier. The road keeps its grey — asphalt is the
    // franchise law every course shares (#226).
    palette: {
        grass: '#00a844', grassDark: '#00913a', grassGrain: '#00b84e',
        barrier: '#d8d8e8', barrierTop: '#f8f8f8',
        water: '#3878f8', waterDeep: '#2058d8', shore: '#e8d8a0',
    },
    // high noon over the plains (#11411): a brighter, paler horizon and
    // hazy green-gold distance beds instead of the day-brown ridge — the
    // same strata law, a sunnier cup. Stands keep the day crowd.
    sky: {
        ...SKY_DAY,
        gradTop: '#2870e8', gradBot: '#c0e8f8',
        mtnRim: '#b0c8a8', mtnA: '#90b090', mtnB: '#709878',
        mtnC: '#588060', mtnD: '#486850', mtnBase: '#385040',
        cloud: '#ffffff',
    },
    // the plains bed (#11411's per-course tunes): the C-major bounce at
    // step 0.112 — the sky's sunnier cup, now with its own under-it tune.
    bed: 'mkdonut',
    bedStep: 0.112,
})

// Hand-carved GHOST VALLEY 1 (#11165 item 3): the Mushroom Cup's third course
// (snesmaps.com: Mario Circuit 1 -> Donut Plains 1 -> Ghost Valley 1 -> Bowser
// Castle 1; Mario Wiki: "an old bridge surrounded by Boos"). The cart's
// rhythm: a long start straight, ONE sweeping right-hander up the east side
// carved as a gradual east-bulging arc with a wave at its top (the climb —
// hand-placed kinks kept concentrating the turn into one sample, the same
// lesson DONUT's comment records), a gently waving top straight, the north-west
// corner dropping into the west-side run where the swamp band crosses (the
// bridge section), and a south-west sweeper spread over five joints — the
// audit's law is the concentration, not the total, so every turn here stays
// under the ~25°/130px joint edge MARIO's own sweeper proves.
const GHOST_CONTROL = [
    [900, 1840], [1120, 1835], [1340, 1815],
    [1560, 1760], [1740, 1650], [1860, 1500],
    [1925, 1345], [1945, 1180],
    [1920, 1015], [1850, 865], [1755, 730], [1665, 600],
    [1560, 490], [1430, 400], [1290, 340], [1140, 310],
    [980, 320], [830, 380],
    [690, 470], [595, 585],
    [540, 745], [545, 915], [520, 1090], [475, 1270],
    [438, 1438], [450, 1608], [540, 1745], [640, 1818], [770, 1850],
]

export const GHOST = makeCourse('ghost', 'GHOST VALLEY 1', GHOST_CONTROL, {
    // dash panels on the straight and out of the climb and the sweeper
    boostFracs: [0.06, 0.32, 0.55, 0.85],
    boxRows: [
        { f: 0.24 },   // exit of the turn-1 climber
        { f: 0.52 },   // mid top straight, in the wave
        { f: 0.80 },   // sweeper exit, across the line onto the straight
    ],
    // Oil slicks placed against the MEASURED lines (clean-tick lat bands per
    // 250px of arc, CPU and player logged together). Ghost Valley is a
    // flat-out course — every corner is inside the min-radius-200 law, so
    // nobody brakes and the autopilot's usual edges (mini-turbos, hazard
    // margins) have nothing to bite on; the measured separation is the CPU's
    // conservative centerline-hug vs the player's wide racing line. Two
    // slicks sit ON the CPU band (every CPU eats them, the certified line
    // threads past by 52-67px), two sit off BOTH lines as threats to the wide
    // human line. Spacing respects the global 120-tick slick cooldown: the
    // two CPU slicks are 2000px apart, so one lap eats both.
    slickDefs: [
        { f: 0.366, lat: -30 },  // climb top: the CPU band [-12,30], the line [37,63]
        { f: 0.50, lat: -40 },   // top straight: off both lines — the inside cutter eats it
        { f: 0.772, lat: 0 },    // north-west drop exit: the CPU band [-22,19], the line [52,63]
        { f: 0.833, lat: -60 },  // sweeper entry: off both lines — the wide entry eats it
    ],
    // the gold (#13249): the valley's own scatter — nine, every one on the
    // line's lateral (the valley's line hugs the inside at +30..50) and clear
    // of the four slicks
    coinDefs: [
        { f: 0.08, lat: 38 }, { f: 0.15, lat: 32 }, { f: 0.25, lat: 37 },
        { f: 0.35, lat: 30 }, { f: 0.45, lat: 42 }, { f: 0.55, lat: 37 },
        { f: 0.65, lat: 25 }, { f: 0.75, lat: -24 }, { f: 0.85, lat: 17 },
    ],
    // the swamp crossing: a render-only water band the east climb and the west
    // run bridge (same trick as DONUT's river — the road strokes paint over
    // it, so every crossing reads as a bridge and the water only shows off-road)
    river: { y0: 880, y1: 1040 },
    // the cart's Ghost Valley night over SNES: dark blue-purple ground, dark
    // wood barrier (the bridge railing), dark swamp water. The road keeps its
    // grey — asphalt is the franchise law every course shares (#226).
    palette: {
        grass: '#282850', grassDark: '#202040', grassGrain: '#303060',
        barrier: '#403018', barrierTop: '#604828',
        water: '#181838', waterDeep: '#101028', shore: '#303058',
    },
    // night in the valley (#11411): the whole parallax band drops to the
    // ground palette's hour — a deep indigo-to-purple gradient, the ridge
    // as moonlit silhouettes, the clouds as faint haze, and the stands
    // darkened to a night crowd (the roof trim keeps its red family, just
    // unlit). The mask geometry is shared; only the hour changes.
    sky: {
        gradTop: '#04040c', gradBot: '#201c40',
        mtnRim: '#403860', mtnA: '#322c50', mtnB: '#282240',
        mtnC: '#201c34', mtnD: '#181428', mtnBase: '#100e1e',
        cloud: '#38345c',
        standRoof: '#686880', standTrim: '#801800', standBeam: '#14141e',
        standGold: '#806800', standBlue: '#385068', standSkin: '#806040', standBase: '#1c1c24',
    },
    // the night-valley bed (#11411's per-course tunes): the D-minor
    // Andalusian descent at step 0.122 — the sky's night hour, now with its
    // own under-it tune.
    bed: 'mkghost',
    bedStep: 0.122,
})

// Hand-carved BOWSER CASTLE 1 (#11411, stage 1): the Mushroom Cup's fourth
// course (snesmaps.com: Mario Circuit 1 -> Donut Plains 1 -> Ghost Valley 1
// -> Bowser Castle 1). The cart's rhythm, our own carving: a long start
// straight, a sweeping right-hander up the east side that climbs over the
// LAVA MOAT (the bridge section — the band's two crossings are the east
// climb and the west run, the same bridge law as DONUT's river), a waving
// top straight under the keep's silhouette, the north-west corner dropping
// into the west run, and a south-west sweeper spread over five joints —
// the audit's law is the concentration, not the total. The course is the
// cup's difficulty peak: the tightest legal radius on the shelf rides its
// sweeper (minR 206 — still flat-out legal, 9.2 < 0.055 * 206), and the
// fire-glow night carries the dread. Stage 1 is the TRACK: palette, sky,
// bed and the moat; the cart's zippers, ramps and Thwomps are stage 2.
const BOWSER_CONTROL = [
    [940, 1835], [1180, 1825], [1420, 1790],
    [1640, 1720], [1810, 1600], [1920, 1450],
    [1965, 1290],
    [1950, 1120], [1890, 960],
    [1800, 820], [1690, 700], [1560, 600],
    [1410, 530], [1250, 490], [1090, 480],
    [930, 500], [790, 560],
    [670, 650], [580, 770],
    [530, 920], [510, 1080],
    [490, 1250], [470, 1420],
    [480, 1590], [540, 1720], [650, 1800], [790, 1840],
]

export const BOWSER = makeCourse('bowser', 'BOWSER CASTLE 1', BOWSER_CONTROL, {
    // dash panels on the straight, past the moat bridge, and on the west run
    boostFracs: [0.06, 0.35, 0.55, 0.86],
    boxRows: [
        { f: 0.24 },   // the east climb, below the moat bridge
        { f: 0.52 },   // mid top straight
        { f: 0.70 },   // the west run, north of the second bridge
    ],
    // Oil slicks against the MEASURED lines (clean-tick lat bands per 250px
    // of arc, the GHOST recipe — #11165): the clean player line swings deep
    // inside through the north-west corner ([-101,+3] at s 2000-2249) and
    // wide through the west run ([-100,+79] at s 3500-3749), so the first
    // draft's on-line slicks trapped the autopilot — both proven paces must
    // thread every stain. The climb slick rides off both bands (a wandering
    // human line eats it), the corner-exit slick sits ON the CPU band's wide
    // edge (the field's outsiders eat it, the player threads by 124px+), the
    // west-run pair ask the inside and the outside of the bridge exit. All
    // past the launch zone (s > 0.2 len) and clear of the eight-row grid
    // footprint (the kartcheck audit measures both).
    slickDefs: [
        { f: 0.30, lat: -60 },  // the east climb, just past the moat bridge — off both bands
        { f: 0.56, lat: 88 },   // the north-west corner exit, outside — deep ON the CPU band's
                                // wide edge ([+29,+66] eats it at 22px), the player's [-54,-24]
                                // threads past by 112px+ (the GHOST recipe)
        { f: 0.62, lat: 85 },   // the north-west drop exit, OUTSIDE — the CPU band's
                                // wide edge ([+34,+53]) eats it, the player's [-22,+7]
                                // threads past by 78px+ (the GHOST recipe)
        { f: 0.74, lat: -70 },  // south of bridge two, inside — 65px off the player band
    ],
    // the gold (#13249): the keep's scatter — nine, each riding the line's
    // lateral and clear of the slicks, the zipper strips, the Thwomps and the
    // ramp band (the coin at 0.72 sits just before the launch wedge)
    coinDefs: [
        { f: 0.08, lat: 38 }, { f: 0.15, lat: 34 }, { f: 0.25, lat: 35 },
        { f: 0.35, lat: 48 }, { f: 0.45, lat: 45 }, { f: 0.55, lat: -14 },
        { f: 0.65, lat: -7 }, { f: 0.72, lat: 15 }, { f: 0.85, lat: 34 },
    ],
    // The stage 2 mechanics (#11411): the rim's zippers and the keep's
    // Thwomps, placed OFF the certified line's envelope — the burrows' own
    // recipe (the WIN gate's race measures both proven paces threading every
    // one at radius + margin; the pinned streams stand byte-identical). The
    // lats ride the road's rim (|lat| <= 125 of ROAD_R 150) against the
    // MEASURED bands: the north-west corner's deep-inside player swing
    // ([-101,+3] at s 2000-2249) leaves the +125 rim clear for the corner
    // Thwomp; the drop exit's [-22,+7] player / [+34,+53] CPU bands leave
    // the -125 rim clear for its Thwomp and the corner-exit zipper; the west
    // run's wide band ([-100,+79] at s 3500-3749) is skipped by the west
    // zipper's +120 station. All clear of the launch zone, the grid
    // footprint, the dash panel bands and the box rows (the kartcheck audit
    // measures every one).
    zipDefs: [
        { f: 0.58, lat: -125, half: 60 },  // the north-west corner exit, outside rim — off the [-54,-24] player band
        { f: 0.66, lat: 120, half: 60 },   // the west run before bridge two — off the player's ~-5 line
    ],
    thwompDefs: [
        { f: 0.45, lat: 125, period: 240, phase: 0 },   // the north-west corner, outside the deep-inside swing
        { f: 0.62, lat: -125, period: 200, phase: 90 }, // the drop exit, outside both bands
    ],
    // the ramp (#11411 stage 3): the wedge rides the middle of the west
    // run's wide band ([-100,+79] at s 3500-3749, the README's measured
    // player band) — a human line through it launches; the zone is audited
    // clear of every slick, burrow, box, dash panel, zipper, Thwomp and the
    // grid footprint by kartcheck, and the arc changes no motion, so the
    // pinned streams stand with the wedge ON the racing line.
    rampDefs: [
        { f: 0.78, lat: 0, half: 70 },   // the west run before bridge two — mid-road, s ~3544-3684
    ],
    // the lava moat: the render-only water band repainted as lava by the
    // palette below — the road strokes paint over it, so both crossings read
    // as bridges over the moat and the fire only shows off-road. Same
    // bridge law as DONUT's river: the start gate stands clear, the
    // centerline crosses each bank exactly twice.
    river: { y0: 940, y1: 1100 },
    // the castle's dark stone over SNES: a slate courtyard instead of grass,
    // castle-stone walls instead of the barrier, and the moat's fire where
    // the water was. The road keeps its grey — asphalt is the franchise law
    // every course shares (#226).
    palette: {
        grass: '#38303c', grassDark: '#2c2630', grassGrain: '#443a48',
        barrier: '#584c58', barrierTop: '#786878',
        water: '#e06010', waterDeep: '#a03008', shore: '#584030',
    },
    // fire-glow night (#11411's per-course sky): the band drops to the
    // keep's hour — a purple-black zenith over a fire-lit horizon, the
    // ridge as castle silhouettes with ember rims, the clouds as faint
    // smoke, the stands a night crowd under torchlight. The mask geometry
    // is shared; only the hour changes.
    sky: {
        gradTop: '#0c0410', gradBot: '#701808',
        mtnRim: '#c05018', mtnA: '#582818', mtnB: '#402014',
        mtnC: '#301810', mtnD: '#201008', mtnBase: '#180c08',
        cloud: '#482028',
        standRoof: '#503028', standTrim: '#a02000', standBeam: '#180c0c',
        standGold: '#704000', standBlue: '#402828', standSkin: '#704830', standBase: '#180e0c',
    },
    // the castle scenery: pillars instead of trees outside the barrier —
    // the keep's colonnade riding the course (stage 1's own look; the
    // arches and the zippers/ramps/Thwomps come with stage 2).
    sceneryStyle: 'castle',
    // the castle bed (#11411's per-course tunes): the E-minor descent at
    // step 0.118 — the keep's dread under the fire-glow sky.
    bed: 'mkbowser',
    bedStep: 0.118,
})

export const COURSES = [MARIO, DONUT, GHOST, BOWSER]

// ---- legacy single-course exports (= MARIO) ----
// Every caller written before #11343 — attract, kartplay, kartcheck's data
// audit — keeps racing the proven circuit byte-for-byte through these.
export const TRACK = MARIO
export const BOOSTS = MARIO.BOOSTS
export const BOXES = MARIO.BOXES
export const SLICKS = MARIO.SLICKS
export const GOPHERS = MARIO.GOPHERS
export const SCENERY = MARIO.SCENERY
export const CHECKPOINTS = MARIO.CHECKPOINTS
export const START = MARIO.START
export function surfaceAt(x, y, hint) { return MARIO.surfaceAt(x, y, hint) }
