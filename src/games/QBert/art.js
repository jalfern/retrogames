// Q*BERT — runtime art. Every cube, creature and glyph is drawn in code,
// Gottlieb-arcade palette, no assets.

import { TUNNEL, BONUS_ROWS, BONUS_COLS, BONUS_TILE, BONUS_FIELD } from './sim.js'

export const PAL = {
    side1: '#f8a800', side2: '#c05800', rim: '#f8f858',
    green: '#00d800', greenDark: '#009000',
    blue: '#2858c8', orange: '#f88000',
    cycle: ['#2038d8', '#00c000', '#f8d800', '#f83800', '#a828c8'],
    bert: '#f88000', bertDark: '#c05000', bertFoot: '#f8d800',
    coily: '#00c850', coilyDark: '#008838', coilyBelly: '#f8e878',
    ball: '#f83800', discA: '#3858f8', discB: '#f8f8f8',
    // Coily's cabinet entrance: his ball is purple and LARGER than the red
    // ball's — the size gap is how the player reads "this one is Coily"
    // before it ever hatches (#7294 scout).
    coilyBall: '#a828c8', coilyBallHi: '#d878f8',
    // Ugg & Wrongway: the cabinet's purple oddballs (#13097 scout r2) — Ugg
    // the snouted one, Wrongway the big-eyed one that travels upside down;
    // both hop the row on their own gravity (sim.js RUN_GRAV)
    ugg: '#a828c8', wrongway: '#a828c8', runnerHi: '#d878f8', runnerDark: '#601878', slick: '#202870',
    // the bonus-stage green-field (#6941): a two-green checker plate with a
    // rim, and nine critter colors that all pop against it (no green critter)
    fieldB: '#00ac00', fieldLine: '#006800',
    critters: ['#f83800', '#f88000', '#f8d800', '#58d8f8', '#2858c8', '#a828c8', '#f85898', '#f8f8f8', '#b8f838'],
    // the bonus stage's earth (#6955): dark turf under the plate, one lit
    // horizon px where turf meets sky — the slab stops floating in the sky
    turf: '#082808', turfLit: '#005000',
}

const SPR = new Map()
function sprite(key, w, h, draw) {
    if (SPR.has(key)) return SPR.get(key)
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')
    g.imageSmoothingEnabled = false
    draw(g, w, h)
    SPR.set(key, c)
    return c
}
const px = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h) }

// cube top half-w / half-h for the iso diamond
export const HW = 15, HH = 8

// side-face depth: how far the sides run below the top diamond. The front
// neighbour's top vertex sits one row-pitch (TILE_H) below ours at the same x,
// so the sides must reach its top edge or the background shows through as a
// seam between diagonally adjacent tops (the 1982 cabinet tiles contiguously).
// 16 = pitch 15 + 1px anti-aliasing overlap; it also matches the original's
// cube proportions (a cube as deep as its top is tall).
export const CUBE_SIDE = 16

// the tiling test, pure (no DOM): the minimum, across the side face, of
// (our side-bottom edge) minus (the front neighbour's top edge). >= 0 tiles
// contiguously; >= 1 leaves an AA overlap; < 0 is a background seam, widest at
// the outer corner (x = 2*HW) where the front edge is lowest.
export function sideMargin(d = CUBE_SIDE, pitch = 15) {
    let m = Infinity
    for (let x = HW; x <= HW * 2 + 1e-9; x += 0.5) {
        const bottom = HH * 2 + d - (x - HW) * (HH / HW)
        const front = pitch + (x - HW) * (HH / HW)
        m = Math.min(m, bottom - front)
    }
    return m
}

// top color for a cube state: mode1 -> checker(0) or green(1); mode2 -> cycle
export function cubeTopCol(mode, color, checker) {
    if (mode === 1) return color === 1 ? PAL.green : (checker ? PAL.blue : PAL.orange)
    return PAL.cycle[color % PAL.cycle.length]
}
export function cubeDarkCol(mode, color, checker) {
    if (mode === 1) return color === 1 ? PAL.greenDark : (checker ? '#1838a0' : '#c05800')
    const c = PAL.cycle[color % PAL.cycle.length]
    return shade(c, 0.62)
}

// #5479: takes '#rrggbb' or the 'rgb(r,g,b)' strings cubeDarkCol/shade already
// produce, and clamps — a >1 multiplier on a bright colour must stay a legal
// colour (an invalid fillStyle is silently ignored and leaks the previous one).
function shade(col, k) {
    let r, g, b
    if (col[0] === '#') {
        const n = parseInt(col.slice(1), 16)
        r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255
    } else {
        const m = col.match(/\d+/g) || ['0', '0', '0']
        r = +m[0]; g = +m[1]; b = +m[2]
    }
    const cl = (v) => Math.max(0, Math.min(255, Math.round(v * k)))
    return `rgb(${cl(r)},${cl(g)},${cl(b)})`
}

// one iso cube: diamond top + two side faces. Keyed by look, cached.
// ART.md bar 3 (texture, not flat fills) inside the 1982 palette: each side
// face carries a three-band shade ramp lit from above — bright at the top edge
// where the diamond catches the light, dark at the base — and the band seams
// are dithered with checker pixels (the era's dithering, not a gradient). The
// top diamond gets a two-step dithered sheen toward its back vertex. Geometry
// is untouched (CUBE_SIDE / sideMargin stay as pinned): paint only.
// #5479: the 1982 cube is ONE hue — top brightest, left face mid, right face
// darkest, all shades of the top's colour. The old fixed gold sides (and the
// pale-yellow rim) made every flipped cube read as a coloured lid on a gold
// crate. Sides and rim now derive from `darkCol` (the hue-consistent dark the
// style pack already computes and passes); the band ramp and seams ride on top.
const SIDE_BANDS = [1.14, 1, 0.8]
export function cubeSprite(topCol, darkCol) {
    const key = `cube-${topCol}-${darkCol}`
    return sprite(key, HW * 2, HH * 2 + CUBE_SIDE, (g) => {
        // sides (CUBE_SIDE deep: they must reach the front top edge, see above).
        // The face's top edge slopes with the diamond edge (edgeY), so each band
        // is a parallelogram parallel to the face, not a horizontal slice.
        const edgeY = (x, dir) => (dir < 0 ? HH + (x / HW) * HH : HH * 2 - ((x - HW) / HW) * HH)
        for (const dir of [-1, 1]) {
            const base = dir < 0 ? shade(darkCol, 1.2) : shade(darkCol, 0.85)
            const xa = dir < 0 ? 0 : HW
            for (let b = 0; b < 3; b++) {
                const t0 = b / 3, t1 = (b + 1) / 3
                g.fillStyle = shade(base, SIDE_BANDS[b])
                g.beginPath()
                if (dir < 0) {
                    g.moveTo(0, HH + t0 * CUBE_SIDE); g.lineTo(HW, HH * 2 + t0 * CUBE_SIDE)
                    g.lineTo(HW, HH * 2 + t1 * CUBE_SIDE); g.lineTo(0, HH + t1 * CUBE_SIDE)
                } else {
                    g.moveTo(HW * 2, HH + t0 * CUBE_SIDE); g.lineTo(HW, HH * 2 + t0 * CUBE_SIDE)
                    g.lineTo(HW, HH * 2 + t1 * CUBE_SIDE); g.lineTo(HW * 2, HH + t1 * CUBE_SIDE)
                }
                g.closePath(); g.fill()
                // dithered seam: checker pixels of the band above biting one px
                // into this band's top edge, along the slope
                if (b > 0) {
                    for (let x = xa; x < xa + HW; x += 2) {
                        px(g, x, Math.round(edgeY(x, dir) + t0 * CUBE_SIDE) - 1, 1, 1, shade(base, SIDE_BANDS[b - 1]))
                    }
                }
            }
            // #9075 gap 5: stipple grain — sparse single pixels of a darker
            // tone per band on a fixed lattice. The 1982 faces carried a
            // per-face texture; ours carried none past the ramp, so the volumes
            // read as decals. Deterministic on purpose: the sprite is cached
            // per look, so Math.random would not even be per-cube, and the
            // era's texture language is a dither, not noise.
            for (let x = xa; x < xa + HW; x++) {
                const yTop = edgeY(x, dir)
                for (let y = Math.ceil(yTop) + 1; y < yTop + CUBE_SIDE - 1; y++) {
                    const b = Math.min(2, Math.floor(((y - yTop) / CUBE_SIDE) * 3))
                    if ((x * 7 + y * 5 + (dir < 0 ? 0 : 3)) % 13 === 0) px(g, x, y, 1, 1, shade(base, SIDE_BANDS[b] * 0.8))
                }
            }
        }
        px(g, HW - 1, HH * 2, 1, CUBE_SIDE, shade(darkCol, 0.7))
        // top diamond: flat base + a two-step dithered sheen on the back half
        g.fillStyle = topCol
        g.beginPath()
        g.moveTo(HW, 0); g.lineTo(HW * 2, HH); g.lineTo(HW, HH * 2); g.lineTo(0, HH)
        g.closePath(); g.fill()
        for (let y = 1; y <= 5; y++) {
            const sheen = shade(topCol, y <= 2 ? 1.22 : 1.1)
            const xl = Math.ceil(HW - (y / HH) * HW) + (y % 2)
            const xr = HW + (y / HH) * HW
            for (let x = xl; x < xr; x += 2) px(g, x, y, 1, 1, sheen)
        }
        // #9075 gap 5: the front half was a flat fill with one dash as its only
        // texture. Now it carries sparse stipple grain on a fixed lattice plus
        // 1px edge wear just inside the two front edges, so the top reads as a
        // solid face catching light instead of a decal on a crate.
        const grainTop = shade(topCol, 1.16)
        for (let y = HH + 1; y < HH * 2 - 1; y++) {
            const inset = Math.ceil(((y - HH) / HH) * HW) + 1
            for (let x = inset; x <= HW * 2 - inset; x++) {
                if ((x * 5 + y * 3) % 11 === 0) px(g, x, y, 1, 1, grainTop)
            }
        }
        // wear follows the edge row by row (per-x rounding pushed dots onto the
        // side faces near the bottom vertex); ceil of the row's left boundary
        // is the first interior column, its mirror the last.
        const wearTop = shade(topCol, 0.84)
        for (let y = HH + 1; y < HH * 2; y++) {
            const xl = Math.ceil(((y - HH) / HH) * HW)
            px(g, xl, y, 1, 1, wearTop)
            px(g, HW * 2 - xl - 1, y, 1, 1, wearTop)
        }
        px(g, HW - 6, HH - 2, 8, 1, shade(topCol, 1.35))
        // rim: a hue-matched highlight on the top edge, not a fixed pale yellow
        g.strokeStyle = shade(topCol, 1.3)
        g.lineWidth = 1
        g.beginPath()
        g.moveTo(HW + 0.5, 0.5); g.lineTo(HW * 2 - 0.5, HH + 0.5); g.lineTo(HW + 0.5, HH * 2 + 0.5); g.lineTo(0.5, HH + 0.5)
        g.closePath(); g.stroke()
    })
}

export const CUBE_W = HW * 2
export const CUBE_TOP_H = HH * 2

// Q*BERT's hop used to read as one static figure: poses 1/2 differed by a px
// of foot height, so the up-hop and the idle were indistinguishable at 18px.
// Now the hop is a real leap — the up-hop TUCKS (feet up, body compact) and
// holds the tuck with a smile at the apex; the down-hop stretches toward the
// landing; and every down-landing is a two-frame splayed SQUASH (deep, then
// recover) before he settles to idle. bertFrame is the PURE schedule (no DOM,
// no Math.random) pinned in Node by qbertcheck exactly like the Coily coil,
// the spinning-disc and the bouncing-ball models; BERT_GEO holds each frame's
// literal geometry and bertSprite below is only the painter.
export const BERT_LAND_TICKS = 8   // the landing squash: 4 ticks deep + 4 recover
export function bertFrame(ph, k = 0) {
    if (ph === 'dying') return 6
    if (ph === 'up') return k < 0.5 ? 1 : 2
    if (ph === 'down') return 3
    if (ph === 'land') return k < 0.5 ? 4 : (k < 1 ? 5 : 0)
    return 0
}
// per-frame geometry: fy = the foot baseline (sprite y), bh = the body height,
// splay = how far the hind feet spread. The apex tuck is the most compact, the
// stretch the tallest, the squash the flattest and widest.
export const BERT_GEO = [
    { fy: 18, bh: 10, splay: 0 }, // 0 idle
    { fy: 16, bh: 9, splay: 0 },  // 1 up: rising, feet pulled up
    { fy: 15, bh: 8, splay: 0 },  // 2 up: apex tuck (max compact, the smile)
    { fy: 17, bh: 11, splay: 0 }, // 3 down: stretched to the landing
    { fy: 18, bh: 8, splay: 1 },  // 4 land: the deep splayed squash
    { fy: 18, bh: 9, splay: 1 },  // 5 land: the recover
    { fy: 18, bh: 10, splay: 0 }, // 6 dying
]

// ART.md Rule 2 (#7548 — the PRINCE's sash is the named model): anything the
// player watches carries something that trails, sways or settles after the
// motion ends. Q*BERT's crown tuft is that element: a three-px feather crest
// whose lean is a PURE function of the hop schedule — dragged down against the
// rise, fluffed and cocked at the apex tuck, streamed over the crown on the
// stretch, pressed flat by the deep squash, still streaming on the recover,
// and settled to neutral on idle (with a two-step breath sway while idle, so
// the crest is never dead). Same contract as bertFrame/ballScale: pure, no
// DOM, no Math.random, pinned in qbertcheck; the painter below is only paint.
export function bertTuft(ph, k = 0, sway = 0) {
    if (ph === 'dying') return { dx: -1, dy: 3 }   // limp droop
    if (ph === 'up') return k < 0.5 ? { dx: 0, dy: 2 } : { dx: 1, dy: -1 }
    if (ph === 'down') return { dx: 0, dy: -2 }
    if (ph === 'land') return k < 0.5 ? { dx: 0, dy: 3 } : { dx: 0, dy: 1 }
    return { dx: 0, dy: sway ? -1 : 0 }             // idle: two-step breath
}

export function bertSprite(frame, facing, tuft = null) {
    const f = ((frame % 7) + 7) % 7
    const t = tuft || bertTuft('idle', 0, 0)
    return sprite(`bert-${f}-${facing}-${t.dx},${t.dy}`, 18, 20, (g) => {
        const b = PAL.bert, d = PAL.bertDark
        const ink = shade(PAL.bertDark, 0.5)    // near-black brown outline
        const lit = shade(b, 1.22)              // sunlit crown
        const sole = shade(PAL.bertFoot, 0.62)  // shaded foot sole
        const { fy, bh, splay } = BERT_GEO[f]
        const bt = fy - bh
        // ONE rounded orange mass, head fused to body: the 1982 hopper is a
        // single blob, not a crown-on-a-stalk. Row spans: narrow crown, full
        // waist, tapered haunches over the feet.
        const span = (r) => (r === 0 ? [4, 13] : r < bh - 3 ? [2, 15] : [3, 14])
        // ink silhouette: a 1px dark ring around the mass so the bird reads as
        // a shape against any cube colour (the flat single-tone body used to
        // melt into the background)
        px(g, 3, bt - 1, 12, 1, ink)
        for (let r = 0; r < bh; r++) {
            const [x0, x1] = span(r)
            px(g, x0 - 1, bt + r, x1 - x0 + 3, 1, ink)
        }
        px(g, 2, bt + bh, 14, 1, ink)
        // body: three tones instead of one flat orange — lit crown, waist,
        // dark haunches; no neck, no mask band
        for (let r = 0; r < bh; r++) {
            const [x0, x1] = span(r)
            px(g, x0, bt + r, x1 - x0 + 1, 1, r < 2 ? lit : r >= bh - 2 ? d : b)
        }
        // stubby side arms, dark so they sit outside the ink ring's waist
        px(g, 0, bt + 4, 2, 3, d)
        px(g, 16, bt + 4, 2, 3, d)
        // big hind feet (splayed outward in the squash frames), shaded sole on
        // every frame — the old fy+2 detail clipped away on the grounded frames
        px(g, 1 - splay, fy, 6, 3, PAL.bertFoot)
        px(g, 11 + splay, fy, 6, 3, PAL.bertFoot)
        px(g, 1 - splay, fy + 1, 6, 2, sole)
        px(g, 11 + splay, fy + 1, 6, 2, sole)
        // the two huge adjacent eyes sit DIRECTLY on the mass (no stalks, no
        // socket band); pupils shift a pixel with `facing` so the gaze reads
        px(g, 3, bt + 1, 5, 4, '#f8f8f8')
        px(g, 10, bt + 1, 5, 4, '#f8f8f8')
        if (f === 6) {
            px(g, 4, bt + 3, 3, 1, '#101010')
            px(g, 11, bt + 3, 3, 1, '#101010')
        } else {
            px(g, facing > 0 ? 5 : 4, bt + 2, 2, 2, '#101010')
            px(g, facing > 0 ? 12 : 11, bt + 2, 2, 2, '#101010')
            // small mouth under the eyes; the apex tuck grins wider
            if (f === 2) px(g, 7, bt + 5, 4, 1, ink)
            else px(g, 8, bt + 5, 2, 1, ink)
        }
        // the crown tuft (ART.md Rule 2): a three-px feather crest in the
        // bird's own foot yellow — root on the crown, one mid pixel, tip at
        // the schedule's lean. The squash frames press it flat onto the ink
        // ring (dy +3 lands on bt-1), the recover lets it hang, idle breathes.
        px(g, 7, bt - 2, 2, 1, shade(PAL.bertFoot, 0.7))
        px(g, 8, bt - 3, 1, 1, PAL.bertFoot)
        px(g, 8 + t.dx, bt - 4 + t.dy, 1, 1, shade(PAL.bertFoot, 1.2))
    })
}

// The red ball ricochets cube by cube down the edge. On each cube it compresses
// on impact (a squash) and springs back to round — the rubber-ball "boing" the
// old static 10x10 circle never had. ballScale is a PURE model of that per-cube
// bounce (no DOM, no Math.random), pinned in Node by qbertcheck exactly like the
// Coily coil and the spinning-disc models; ballSprite below is only the painter.
export const BALL_FRAMES = 8     // squash frames per cube (one full boing cycle)
export const BALL_R = 4.5        // the round ball's radius (the old 10x10 circle)
export const BALL_SQUASH = 0.5   // vertical scale at impact (the deepest flatten)
export const BALL_DECAY = 5.0    // how fast the boing damps back toward round
export const BALL_W = 22         // sprite box: wide enough for the impact flare
export const BALL_H = 18         // sprite box: tall enough for the rebound stretch
export const BALL_BOT = 15       // the surface line: the ball's rest bottom (sprite y)
export function ballScale(f) {
    // f in [0, BALL_FRAMES): one boing. p=0 is impact (the deepest squash); the
    // ball springs past round (a stretch) and damps back toward round before the
    // cube ahead, so the next impact starts a fresh squash. sx keeps the footprint.
    const p = f / BALL_FRAMES
    const sy = 1 + (BALL_SQUASH - 1) * Math.cos(p * Math.PI * 2) * Math.exp(-p * BALL_DECAY)
    return { sy, sx: 1 / sy }
}

// one boing frame of the ball: a bottom-anchored, rimmed ellipse that flattens
// wide on impact and stretches tall on the rebound. Its bottom stays on the
// surface line (BALL_BOT) so it reads as compressing AGAINST the cube it hits.
export function ballSprite(frame) {
    const f = ((frame % BALL_FRAMES) + BALL_FRAMES) % BALL_FRAMES
    const { sy, sx } = ballScale(f)
    return sprite(`ball-${f}`, BALL_W, BALL_H, (g) => {
        const cx = BALL_W / 2
        const ry = BALL_R * sy
        const rx = BALL_R * sx
        const cy = BALL_BOT - ry
        // rim: a touch darker and one px proud, so the ball has an edge
        g.fillStyle = shade(PAL.ball, 0.72)
        g.beginPath(); g.ellipse(cx, cy, rx + 1, ry + 1, 0, 0, Math.PI * 2); g.fill()
        // body
        g.fillStyle = PAL.ball
        g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill()
        // lit top cap: a paler, raised ellipse reads as the 3D sphere
        if (ry > 2) {
            g.fillStyle = '#f8a878'
            g.beginPath(); g.ellipse(cx - rx * 0.25, cy - ry * 0.4, Math.max(1, rx * 0.4), Math.max(1, ry * 0.35), 0, 0, Math.PI * 2); g.fill()
        }
    })
}

// Coily's ball: the same bottom-anchored boing as the red ball, but purple and
// plainly larger (COILY_BALL_R > BALL_R) — the cabinet's entrance cue. The
// radius ratio is a PURE model, pinned in Node by qbertcheck; this is the painter.
export const COILY_BALL_R = 6     // larger than the red ball's 4.5 — read "Coily" at a glance
export const COILY_BALL_W = 26
export const COILY_BALL_H = 20
export const COILY_BALL_BOT = 17
export function coilyBallSprite(frame) {
    const f = ((frame % BALL_FRAMES) + BALL_FRAMES) % BALL_FRAMES
    const { sy, sx } = ballScale(f)
    return sprite(`coilyball-${f}`, COILY_BALL_W, COILY_BALL_H, (g) => {
        const cx = COILY_BALL_W / 2
        const ry = COILY_BALL_R * sy
        const rx = COILY_BALL_R * sx
        const cy = COILY_BALL_BOT - ry
        // rim: a touch darker and one px proud, so the ball has an edge
        g.fillStyle = shade(PAL.coilyBall, 0.72)
        g.beginPath(); g.ellipse(cx, cy, rx + 1, ry + 1, 0, 0, Math.PI * 2); g.fill()
        // body
        g.fillStyle = PAL.coilyBall
        g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill()
        // lit top cap: a paler, raised ellipse reads as the 3D sphere
        if (ry > 2) {
            g.fillStyle = PAL.coilyBallHi
            g.beginPath(); g.ellipse(cx - rx * 0.25, cy - ry * 0.4, Math.max(1, rx * 0.4), Math.max(1, ry * 0.35), 0, 0, Math.PI * 2); g.fill()
        }
    })
}

// The flying disc is a flat disc spinning about its vertical axis. Seen at the
// cabinet's shallow angle its projected width oscillates as it turns (broadside
// -> edge-on -> broadside); that oscillation is the "it is
// spinning" cue the old 26x8 bar of shifting dashes never had. discHalfW and
// discRy are PURE models (no DOM, no Math.random) so qbertcheck pins them in
// Node exactly like the Coily coil model; discSprite below is only the painter.
export const DISC_FRAMES = 8
export const DISC_R = 14          // broadside half-width -> 28px across, larger than the old 26px bar
export const DISC_RY = 4          // the body ellipse's vertical half (the shallow camera angle)
export const DISC_MINW = 3        // the edge-on floor: the disc's own thickness, 6px across —
                                  // never a bare sliver, so the spin never loses the object
export function discHalfW(i) {
    return Math.max(DISC_MINW, DISC_R * Math.abs(Math.cos((i / DISC_FRAMES) * Math.PI * 2)))
}

// The rim's vertical half per spin frame: full at broadside, squeezing with the
// width near edge-on so the silhouette is NEVER taller than wide. The old
// painter kept the full 10px height at every frame, so the edge-on frames
// collapsed to a ~4x10px vertical bar mid-cycle — an artefact, not the disc
// (#9063 gap 2). qbertcheck pins the rule; discSprite is only the painter.
export function discRy(i) {
    return Math.min(DISC_RY + 1, discHalfW(i))
}

// one spin frame of the disc: a rimmed, hubbed ellipse whose width is
// discHalfW(f) and whose height squeezes with it (discRy) — full and lit when
// broadside, a small rimmed hubbed pill edge-on. Every frame of the cycle
// reads as the same spinning disc.
export function discSprite(phase) {
    const f = ((phase % DISC_FRAMES) + DISC_FRAMES) % DISC_FRAMES
    return sprite(`disc-${f}`, DISC_R * 2, DISC_RY * 2 + 2, (g) => {
        const cx = DISC_R, cy = DISC_RY + 1
        const rx = discHalfW(f)
        const ry = discRy(f)
        // rim: the disc's edge, a touch darker and one px proud
        g.fillStyle = shade(PAL.discA, 0.62)
        g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill()
        // body
        g.fillStyle = PAL.discA
        g.beginPath(); g.ellipse(cx, cy, rx, Math.max(1, ry - 1), 0, 0, Math.PI * 2); g.fill()
        // lit top face: a paler, slightly raised ellipse reads as the 3D top
        if (rx > 2) {
            g.fillStyle = shade(PAL.discA, 1.5)
            g.beginPath(); g.ellipse(cx, cy - 1, Math.max(1, rx - 1.5), Math.max(1, ry - 2.5), 0, 0, Math.PI * 2); g.fill()
        }
        // the spindle hub: stays visible even when the disc is edge-on
        px(g, cx - 1, cy - 2, 2, 4, PAL.discB)
    })
}

// Coily's body is a real spring, not a stack of bars: N thin oval coils whose
// whole stack wiggles by a travelling sinusoid (coilX) that advances one phase
// per frame, so the near/far edges shimmer as he hops. This model is PURE (no
// DOM, no Math.random), so qbertcheck pins it in Node exactly like the PoP
// light model; coilySprite below is only the painter.
export const COILS = 5
export const COIL_W = 15
export const COIL_H = 4
export const COIL_TOP = 7
export const COIL_SPACING = 3
export const COIL_AMPL = 1.6
export const COIL_WAVE = Math.PI / 2
export function coilX(i, f = 0) {
    return COIL_AMPL * Math.sin((i / (COILS - 1)) * Math.PI * 2 + f * COIL_WAVE)
}
export function coilY(i) {
    return COIL_TOP + i * COIL_SPACING
}

// Coily: a coiled spring (a Slinky seen from the side) with a head. Each coil is
// a dark-rimmed oval with a bright front and a pale belly band, and the whole
// stack wiggles by coilX(i, frame). The head's tongue flicks out on alternate
// frames.
export function coilySprite(frame) {
    return sprite(`coily-${frame}`, 22, 22, (g) => {
        const rx = COIL_W / 2, ry = COIL_H / 2
        for (let i = 0; i < COILS; i++) {
            const cx = 11 + coilX(i, frame)
            const cy = coilY(i)
            g.fillStyle = PAL.coilyDark
            g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill()
            g.fillStyle = PAL.coily
            g.beginPath(); g.ellipse(cx, cy - 0.5, rx - 1, ry - 0.5, 0, 0, Math.PI * 2); g.fill()
            px(g, cx - rx + 2, cy, COIL_W - 4, 1, PAL.coilyBelly)
        }
        // head
        px(g, 8, 0, 8, 6, PAL.coily)
        px(g, 8, 5, 8, 1, PAL.coilyBelly)
        px(g, 9, 1, 2, 2, '#f8f8f8'); px(g, 13, 1, 2, 2, '#f8f8f8')
        px(g, 9, 2, 1, 1, '#101010'); px(g, 13, 2, 1, 1, '#101010')
        // mouth + a flicking forked tongue (longer on alternate frames)
        px(g, 10, 4, 4, 1, '#f83800')
        const tl = 1 + (frame % 2)
        px(g, 12, 5, 1, tl, '#f83800')
        if (tl > 1) { px(g, 11, 5 + tl, 1, 1, '#f83800'); px(g, 13, 5 + tl, 1, 1, '#f83800') }
    })
}

// Ugg & Wrongway: the cabinet's purple oddballs (#13097 scout r2). Ugg is the
// snouted one (arcade-history), Wrongway the big-eyed one that travels upside
// down (Museum of the Game) — both hop the row on their own gravity (sim.js
// RUN_GRAV), so frame 0 is the rising stretch (tall body, feet tucked) and
// frame 1 the falling brace (wide body, feet splayed). 16x16 with the feet on
// the last row: the field critter's own convention.
export const RUNNER_W = 16, RUNNER_H = 16
export function runnerSprite(kind, frame) {
    const c = kind === 'ugg' ? PAL.ugg : PAL.wrongway
    return sprite(`run-${kind}-${frame}`, RUNNER_W, RUNNER_H, (g) => {
        const air = frame === 0
        const top = air ? 2 : 3            // rising: the body reaches higher
        const bw = air ? 10 : 12           // rising: narrow; falling: squashed wide
        const bx = air ? 3 : 2
        const bh = air ? 11 : 10
        // feet: tucked under the body while rising, splayed on the brace
        if (air) { px(g, 5, 13, 2, 3, PAL.runnerDark); px(g, 9, 13, 2, 3, PAL.runnerDark) }
        else { px(g, 3, 13, 3, 3, PAL.runnerDark); px(g, 10, 13, 3, 3, PAL.runnerDark) }
        // round ball body: a core plus a wider middle row-pair (critter language)
        px(g, bx + 1, top, bw - 2, bh, c)
        px(g, bx, top + 2, bw, bh - 4, c)
        // belly sheen + head cap light (the cube-top highlight language)
        px(g, bx + 2, top + 5, bw - 4, 3, 'rgba(255,255,255,0.16)')
        px(g, bx + 2, top, bw - 4, 1, 'rgba(255,255,255,0.35)')
        if (kind === 'ugg') {
            // snout: a pale muzzle with two nostrils, small eyes above it
            px(g, 9, top + 3, 5, 4, PAL.runnerHi)
            px(g, 10, top + 4, 1, 1, '#101010'); px(g, 12, top + 4, 1, 1, '#101010')
            px(g, 4, top + 2, 2, 2, '#f8f8f8'); px(g, 7, top + 2, 2, 2, '#f8f8f8')
            px(g, 5, top + 3, 1, 1, '#101010'); px(g, 8, top + 3, 1, 1, '#101010')
        } else {
            // Wrongway travels upside down: big eyes low in the body, sharp
            // teeth along the top where his mouth points
            px(g, 3, top + 4, 4, 4, '#f8f8f8'); px(g, 9, top + 4, 4, 4, '#f8f8f8')
            px(g, 4, top + 5, 2, 2, '#101010'); px(g, 10, top + 5, 2, 2, '#101010')
            px(g, 3, top, 2, 2, '#f8f8f8'); px(g, 6, top, 2, 2, '#f8f8f8')
            px(g, 9, top, 2, 2, '#f8f8f8'); px(g, 12, top, 2, 2, '#f8f8f8')
        }
        // stub antenna with a bright tip — the field critter's own signature
        px(g, 7, top - 1, 2, 2, c)
        px(g, 7, top - 2, 2, 1, '#f8f8f8')
    })
}

export function slickSprite() {
    return sprite('slick', HW * 2, HH * 2, (g) => {
        g.fillStyle = PAL.slick
        g.beginPath()
        g.moveTo(HW, 0); g.lineTo(HW * 2, HH); g.lineTo(HW, HH * 2); g.lineTo(0, HH)
        g.closePath(); g.fill()
        px(g, HW - 5, HH - 2, 7, 1, '#7888f8')
        px(g, HW + 1, HH + 1, 5, 1, '#404898')
    })
}

// ---- the bonus-stage green-field (#6941) ----
// The flat field the pyramid gives way to every BONUS_EVERY-th cleared round:
// a checker plate in the cube's own two greens (the field speaks the board's
// vocabulary), dark grid grooves on the cell seams, and a rim like the cube
// tops'. Paint-only — the sim owns the geometry (BONUS_FIELD / bonusXY).
export function bonusFieldSprite() {
    const w = BONUS_COLS * BONUS_TILE, h = BONUS_ROWS * BONUS_TILE
    return sprite('bonus-field', w, h, (g) => {
        for (let r = 0; r < BONUS_ROWS; r++)
            for (let c = 0; c < BONUS_COLS; c++)
                px(g, c * BONUS_TILE, r * BONUS_TILE, BONUS_TILE, BONUS_TILE, (r + c) % 2 === 0 ? PAL.greenDark : PAL.fieldB)
        // grid grooves on the cell seams, one dark pixel each side
        g.fillStyle = PAL.fieldLine
        for (let c = 1; c < BONUS_COLS; c++) g.fillRect(c * BONUS_TILE - 1, 2, 1, h - 4)
        for (let r = 1; r < BONUS_ROWS; r++) g.fillRect(2, r * BONUS_TILE - 1, w - 4, 1)
        // rim: lit crown + jambs, dark sill (the plate reads as a lit slab)
        px(g, 0, 0, w, 2, PAL.rim)
        px(g, 0, 0, 2, h, PAL.rim)
        px(g, w - 2, 0, 2, h, PAL.greenDark)
        px(g, 0, h - 2, w, 2, PAL.greenDark)
    })
}

// A field critter: one blob per value tier (PAL.critters, 100..900 in order),
// two eyes, a stub antenna, two feet. Frame 1 bobs the body a pixel down —
// the field's idle wiggle, keyed off the render tick in the shell, never the
// sim. 16x16 with the feet on the last row: the shell draws it at the cell's
// floor point (bonusXY) exactly like a cube top takes Q*BERT's feet.
export const CRITTER_W = 16, CRITTER_H = 16
export function critterSprite(tier, frame) {
    const t = ((tier % 9) + 9) % 9
    const f = ((frame % 2) + 2) % 2
    return sprite(`critter-${t}-${f}`, CRITTER_W, CRITTER_H, (g) => {
        const col = PAL.critters[t]
        const bob = f
        // feet stay planted; the body bobs over them
        px(g, 4, 13, 3, 2, '#101010')
        px(g, 9, 13, 3, 2, '#101010')
        // blob body: a core plus a wider middle row-pair
        px(g, 3, 4 + bob, 10, 9 - bob, col)
        px(g, 2, 6 + bob, 12, 6, col)
        // belly sheen + head cap light (the cube-top highlight language)
        px(g, 4, 9 + bob, 8, 3, 'rgba(255,255,255,0.16)')
        px(g, 4, 4 + bob, 8, 1, 'rgba(255,255,255,0.35)')
        // eyes with pupils
        px(g, 5, 7 + bob, 2, 3, '#f8f8f8')
        px(g, 9, 7 + bob, 2, 3, '#f8f8f8')
        px(g, 6, 8 + bob, 1, 2, '#101010')
        px(g, 10, 8 + bob, 1, 2, '#101010')
        // antenna: a stub in the body color with a bright tip
        px(g, 7, 2 + bob, 2, 2, col)
        px(g, 7, 1 + bob, 2, 1, '#f8f8f8')
    })
}

// The bonus stage's ground (#6955): the plate used to float — the pyramid's
// backdrop is sky plus a horizon glow, so under the field the frame's bottom
// was empty gradient and the slab touched nothing. A plinth (the plate's own
// thickness, grooved in the cube-side language) lands the slab on an earth
// band that owns the frame's floor. Paint-only: the sim owns BONUS_FIELD.
export const BONUS_PLINTH = 5
export const bonusGroundY = () => BONUS_FIELD.y + BONUS_ROWS * BONUS_TILE
export function bonusStage(ctx, w, h) {
    const fw = BONUS_COLS * BONUS_TILE
    const gy = bonusGroundY()
    // plinth: plate thickness under the slab, one groove per cell column
    px(ctx, BONUS_FIELD.x, gy, fw, BONUS_PLINTH, PAL.greenDark)
    px(ctx, BONUS_FIELD.x, gy, fw, 1, PAL.fieldLine)
    for (let x = BONUS_FIELD.x + BONUS_TILE; x < BONUS_FIELD.x + fw; x += BONUS_TILE)
        px(ctx, x, gy + 1, 1, BONUS_PLINTH - 1, PAL.fieldLine)
    // earth: full-width band from the plinth base to the frame floor, with a
    // one-px lit horizon so the turf reads as ground, not a black gap
    px(ctx, 0, gy + BONUS_PLINTH, w, h - gy - BONUS_PLINTH, PAL.turf)
    px(ctx, 0, gy + BONUS_PLINTH, w, 1, PAL.turfLit)
}

// The pyramid's own ground (#9075 gap 3): the stack used to float — the
// bottom row's V bottoms hung over empty sky and the cabinet's floor glow
// (paintBg's warm horizon) touched nothing. The cube-bottom silhouette is a
// zigzag (valley y+24, side vertices y+16), so the plinth is seated INTO it
// rather than placed under it: violet stone in the tunnel frames' own family,
// a lit crown following the cube bottoms px for px, seam grooves marking the
// cube columns, and a dithered contact-shadow pool dissolving the sill into
// the glow. Paint-only: the sim owns ROWS/cubeXY, the play field never moves.
export const BASE_CX = [98, 128, 158] // the bottom row's three cube centres
export const BASE_X0 = 83, BASE_X1 = 173 // that row's outer side vertices
export const BASE_VALLEY = 185, BASE_VERTEX = 177, BASE_SILL = 196
// #11131 (art pass): the plinth's value ladder, crown to foot — the tunnel
// frame's own saturation in five descending steps. qbertcheck pins the same
// >= 8 luminance delta law as TUNNEL_RAMP, so a flat slab goes red.
export const BASE_RAMP = ['#a898d4', '#8878c0', '#7a68b4', '#5e4c92', '#3a2e66']
// The cube-bottom silhouette at column x: 8px rise over 15 columns from the
// valley to the side vertex. Pure like tunnelArch, so qbertcheck pins it.
export function baseSeatY(x) {
    for (const cx of BASE_CX) {
        const d = Math.abs(x - cx)
        if (d <= 15) return BASE_VALLEY - Math.round((8 * d) / 15)
    }
    return -1
}
export function pyramidBase(ctx, _w, _h) {
    // #11131 (art pass): at play scale the plinth read as one flat grey-lavender
    // slab — a desaturated fill, a dither within a few values of it, a 1px crown
    // gone at 2.9x, and a cool contact haze laid over the cabinet's only warm
    // surface. The stone now carries the tunnel frame's saturation in descending
    // steps (BASE_RAMP, delta-pinned in qbertcheck), the crown is two rows so it
    // survives the upscale, and the pool is told in the horizon glow's own
    // light: a warm-dark kiss at the sill, then a warm rebound dissolving into
    // the glow. Paint-only: the sim owns ROWS/cubeXY, the play field never moves.
    const [crown, crown2, hi, stone, lo] = BASE_RAMP
    const sill = '#262040'
    // plinth body, seated into the zigzag: lit face under the crown, saturated
    // body, shaded foot; dithered seams where the bands meet, cube-column
    // grooves and sill as before
    for (let x = BASE_X0; x <= BASE_X1; x++) {
        const y0 = baseSeatY(x)
        px(ctx, x, y0, 1, 1, crown)
        px(ctx, x, y0 + 1, 1, 1, crown2)
        px(ctx, x, y0 + 2, 1, 3, hi)
        px(ctx, x, y0 + 5, 1, BASE_SILL - 7 - y0, stone)
        px(ctx, x, BASE_SILL - 2, 1, 2, lo)
    }
    for (let x = BASE_X0; x <= BASE_X1; x += 2) {
        px(ctx, x, baseSeatY(x) + 5, 1, 1, hi)      // lit face bites into the body
        px(ctx, x, BASE_SILL - 2, 1, 1, stone)      // body bites into the foot
    }
    for (const gx of [113, 143]) px(ctx, gx, baseSeatY(gx) + 2, 1, BASE_SILL - baseSeatY(gx) - 2, sill)
    px(ctx, BASE_X0, BASE_SILL, BASE_X1 - BASE_X0 + 1, 1, sill)
    // contact pool in the floor light: a tight warm-dark kiss where the stone
    // meets the floor (the occlusion), then warm rebounds of the glow fading
    // outward — the shadow reads as light on the floor, not grey haze over it
    for (let y = 197; y <= 199; y++)
        for (let x = 75 + (y & 1); x <= 181; x += 2) px(ctx, x, y, 1, 1, 'rgba(30,12,10,0.32)')
    for (const [y0, y1, a] of [[200, 205, 0.18], [206, 211, 0.1], [212, 215, 0.05]])
        for (let y = y0; y <= y1; y++)
            for (let x = 79 + (y & 1); x <= 177; x += 2) px(ctx, x, y, 1, 1, `rgba(248,128,0,${a})`)
}

// The tunnel mouths (#220 item 2): the cabinet's bottom-corner portals — a
// dark arch with a rim highlight, not a placeholder black square. The spans
// are the sim's TUNNEL rects (flush with the widest row's edges, pinned in
// qbertcheck); tunnelArch is the PURE opening profile (no DOM, pinned in Node
// exactly like the Coily coil and the spinning disc): for each sprite row,
// the [x0, x1] the dark opening covers. The arch flares from an 8px keystone
// to the full 20px portal so the runner bands (y 112..139) and, at the left
// mouth, Slick's bottom exit (y 161) pass through the opening, not the rim.
export function tunnelArch(w, h) {
    const out = []
    for (let y = 0; y < h; y++) {
        const t = y / Math.max(1, h - 1)
        const ow = 8 + 12 * Math.min(1, t * 2.5)
        out.push([(w - ow) / 2, (w + ow) / 2])
    }
    return out
}

// #6599: the shaft's depth ramp. #5638's two steps sat within a few values of
// black, so at play scale the mouth was one flat black arch — the frame's only
// flat fill. #9058 re-valued the ramp off the scene's own violet: the top
// steps still read as absence at play distance, so the throat keeps the
// darkest slot but every step below it climbs into the sky's light family
// (throat -> wall wash -> floor wash -> lit floor). Paint-only data:
// qbertcheck pins the step count and the luminance delta so a flat-black ramp
// goes red.
// #11126 (art pass): at play distance the mouth read as one flat grey-lavender
// panel — the two middle bands sat within a few values of the frame stone, so
// frame, shaft and floor merged. The bands now drop a step darker (the qbertcheck
// delta law still holds: >= 8 per step, four steps) and the frame stone takes the
// scene's saturation, so the opening reads as a hole in carved violet.
export const TUNNEL_RAMP = ['#0a0a1a', '#1c1838', '#2e2858', '#6658a4']

// #5638: the slab was the flattest thing in frame — one grey fill, one black
// fill. Now it speaks the cube's vocabulary (ART.md bar 3): a checker dither
// on the frame body, a bevel lit from above, and an opening with a dithered
// depth ramp and a lit back wall so the mouth reads as a recessed shaft.
// #9058 (gap 1): the frame wore the one neutral grey in a saturated scene, and
// the shaft's interior read as a void. The frame is now violet stone drawn
// from the sky's light family, and the shaft's end is a two-part composition —
// a lit back wall standing on a floor plane that brightens toward the viewer —
// so the mouth reads as a recessed shaft with a floor at play distance. The
// pure arch profile and the sim's spans stay as pinned; paint only.
export function tunnelSprite(side) {
    const t = side < 0 ? TUNNEL.left : TUNNEL.right
    const w = t.x1 - t.x0, h = t.y1 - t.y0
    return sprite(`tun-${side}`, w, h, (g) => {
        // frame body: violet stone with a 2px checker dither, like the cube
        // band seams — the frame belongs to the scene's light family, not to
        // a neutral grey
        // #11126: the stone takes the scene's saturation — a grey-violet body
        // read as a neutral panel beside the saturated cubes at play scale
        px(g, 0, 0, w, h, '#5e4c92')
        for (let y = 0; y < h; y++) for (let x = y & 1; x < w; x += 2) px(g, x, y, 1, 1, '#503f80')
        // bevel: bright crown + outer jamb catch the light, dark sill grounds
        // the frame; a 1px recess shadow follows the arch on every row so the
        // opening sits INTO the frame instead of on top of it
        const outer = side < 0 ? 0 : w - 2
        px(g, 0, 0, w, 1, '#a898d4')
        px(g, outer, 0, 2, h - 1, '#a898d4')
        px(g, 0, h - 1, w, 1, '#262040')
        // the dark opening, row by row, per the pure arch profile: depth ramp
        // (throat darkest, floor bands lighter where the horizon glow reaches)
        // with the seam dithered, per the cube bands
        const arch = tunnelArch(w, h)
        const step = Math.max(1, Math.floor((h - 1) / TUNNEL_RAMP.length))
        for (let y = 1; y < h; y++) {
            const [a, b] = arch[y]
            const band = Math.min(TUNNEL_RAMP.length - 1, Math.floor((y - 1) / step))
            px(g, a, y, b - a, 1, TUNNEL_RAMP[band])
            // each step boundary bites one row of the band below with the
            // darker step's checker pixels, like the cube band seams
            if (band > 0 && (y - 1) % step === 0) {
                for (let x = a; x < b; x += 2) px(g, x, y, 1, 1, TUNNEL_RAMP[band - 1])
            }
            // jambs: recess shadow with a rim catch so the arch edge reads
            px(g, a - 1, y, 1, 1, '#302a50')
            px(g, b, y, 1, 1, '#302a50')
        }
        // the mouth's keystone catches the cabinet light — a lit lintel over the
        // darkened throat (#11126: the ramp's old band-2 value, held as the catch)
        const [ka, kb] = arch[1]
        px(g, ka, 1, kb - ka, 1, '#6658a4')
        // the shaft's end: a lit back wall standing on a floor plane. The wall
        // is the glow at the end of the shaft (lit crown + wash body); the
        // floor brightens toward the viewer in three bands with a lit leading
        // edge, so the opening has a floor to walk on instead of reading as
        // a void
        const fw = 12, fx = (w - fw) / 2
        const floorTop = h - 8
        px(g, fx, floorTop - 8, fw, 9, '#6e5ca8')
        px(g, fx, floorTop - 8, fw, 1, '#9c8cd0')
        const floor = ['#5a4c92', '#6e5ca8', '#8272bc']
        for (let i = 0; i < 3; i++) {
            const y0 = floorTop + i * 2 + 1
            for (let y = y0; y < Math.min(h, y0 + 2); y++) {
                const [a, b] = arch[y]
                px(g, a, y, b - a, 1, floor[i])
            }
        }
        const [fa, fb] = arch[h - 1]
        px(g, fa, h - 1, fb - fa, 1, '#a898d8')
    })
}

// #12445 (art pass): the mouths floated. The plinth (#9075) grounds the
// pyramid with a value ladder, a sill and a warm contact pool — but under both
// portal slabs (left sill y=174, right y=144) there was empty sky down to the
// floor line, so at play scale each slab read as a free-standing translucent
// panel hung in the night, the bright lavender bevel outlining the float.
// The foot is a stone column in the frame's own family: the plinth's descending
// ladder, the slab's checker dither, seam grooves on the plinth's cadence, a
// flared foot, a sill row and the same warm contact kiss the plinth's pool
// wears — so the portal seats INTO the cabinet's floor structure instead of
// hovering above it. Paint-only: the sim owns TUNNEL, the play field never
// moves. tunnelFootRect is the pure geometry, pinned in qbertcheck like the
// arch and the ramp.
export function tunnelFootRect(side) {
    const t = side < 0 ? TUNNEL.left : TUNNEL.right
    return { x0: t.x0 + 2, x1: t.x1 - 2, y0: t.y1, y1: BASE_SILL }
}
export function tunnelFoot(ctx, side) {
    const { x0, x1, y0, y1 } = tunnelFootRect(side)
    const [, , , stone, lo] = BASE_RAMP
    // column: frame-stone body with the slab's dither, one step down the
    // plinth's ladder in the lower third so the foot sits in shadow the way
    // the plinth's foot does; seam grooves every 7 rows on the plinth's cadence
    for (let y = y0; y < y1 - 2; y++) {
        const col = (y - y0) / (y1 - y0) > 0.66 ? lo : stone
        const dith = col === lo ? '#2a2248' : '#503f80'
        for (let x = x0; x <= x1; x++) px(ctx, x, y, 1, 1, col)
        for (let x = x0 + (y & 1); x <= x1; x += 2) px(ctx, x, y, 1, 1, dith)
        if ((y - y0) % 7 === 3) for (let x = x0; x <= x1; x++) px(ctx, x, y, 1, 1, '#262040')
    }
    // flared foot + sill row: the column spreads to the slab's own width at the
    // floor, then the plinth's dark sill closes it
    for (let y = y1 - 2; y < y1; y++) {
        for (let x = x0 - 2; x <= x1 + 2; x++) px(ctx, x, y, 1, 1, lo)
        for (let x = x0 - 2 + (y & 1); x <= x1 + 2; x += 2) px(ctx, x, y, 1, 1, '#2a2248')
    }
    px(ctx, x0 - 3, y1, x1 - x0 + 7, 1, '#262040')
    // the contact pool in the floor light, the plinth's own recipe: a tight
    // warm-dark kiss at the sill, then warm rebounds of the glow fading out —
    // the shadow reads as light on the floor, not grey haze over it
    for (let y = y1 + 1; y <= y1 + 3; y++)
        for (let x = x0 - 6 + (y & 1); x <= x1 + 6; x += 2) px(ctx, x, y, 1, 1, 'rgba(30,12,10,0.32)')
    for (const [dy0, dy1, a] of [[4, 9, 0.18], [10, 15, 0.1], [16, 19, 0.05]])
        for (let y = y1 + dy0; y <= y1 + dy1; y++)
            for (let x = x0 - 4 + (y & 1); x <= x1 + 4; x += 2) px(ctx, x, y, 1, 1, `rgba(248,128,0,${a})`)
}

const FONT = {
    '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'],
    '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '111', '001', '111'],
    '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
    '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'],
    '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '111'],
    A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'],
    C: ['011', '100', '100', '100', '011'], D: ['110', '101', '101', '101', '110'],
    E: ['111', '100', '111', '100', '111'], F: ['111', '100', '111', '100', '100'],
    G: ['011', '100', '101', '101', '011'], H: ['101', '101', '111', '101', '101'],
    I: ['111', '010', '010', '010', '111'], J: ['001', '001', '001', '101', '010'],
    K: ['101', '110', '100', '110', '101'], L: ['100', '100', '100', '100', '111'],
    M: ['101', '111', '111', '101', '101'], N: ['101', '111', '111', '111', '101'],
    O: ['010', '101', '101', '101', '010'], P: ['110', '101', '110', '100', '100'],
    Q: ['010', '101', '101', '110', '011'], R: ['110', '101', '110', '110', '101'],
    S: ['011', '000', '010', '001', '110'], T: ['111', '010', '010', '010', '010'],
    U: ['101', '101', '101', '101', '111'], V: ['101', '101', '101', '101', '010'],
    W: ['101', '101', '111', '111', '101'], X: ['101', '101', '010', '101', '101'],
    Y: ['101', '101', '010', '010', '010'], Z: ['111', '001', '010', '100', '111'],
    '-': ['000', '000', '111', '000', '000'], ':': ['000', '010', '000', '010', '000'],
    '.': ['000', '000', '000', '000', '010'], '!': ['010', '010', '010', '000', '010'],
    ' ': ['000', '000', '000', '000', '000'], '?': ['110', '001', '010', '000', '010'],
    '*': ['000', '101', '010', '101', '000'], '#': ['101', '111', '101', '111', '101'],
    '@': ['010', '101', '111', '101', '011'],
    '/': ['001', '010', '010', '100', '100'],
}

export function text5(ctx, str, x, y, color = '#fff', scale = 1) {
    ctx.fillStyle = color
    let cx = x
    for (const ch of String(str).toUpperCase()) {
        const glyph = FONT[ch] || FONT[' ']
        for (let r = 0; r < 5; r++) {
            for (let c = 0; c < 3; c++) {
                if (glyph[r][c] === '1') ctx.fillRect(cx + c * scale, y + r * scale, scale, scale)
            }
        }
        cx += 4 * scale
    }
    return cx
}

export function textWidth(str, scale = 1) {
    return String(str).length * 4 * scale - scale
}

const STARS = []
{
    let s = 19820816
    for (let i = 0; i < 36; i++) {
        s = (s * 1103515245 + 12345) >>> 0
        const x = (s >>> 8) % 256
        s = (s * 1103515245 + 12345) >>> 0
        const y = (s >>> 8) % 46
        s = (s * 1103515245 + 12345) >>> 0
        const phase = (s >>> 8) % 628 / 100
        const speed = 0.04 + ((s >>> 8) % 40) / 1000
        STARS.push([x, y + 6, phase, speed])
    }
}

// The classic backdrop: a three-stop gradient, a warm horizon glow the
// pyramid floats on, and a seeded starfield that twinkles — the one surface
// that is alive while the heap sits still, so it earns its motion. Geometry
// (x/y/twinkle rate) is derived from the fixed LCG seed above and never from
// Math.random, so the frame is a pure function of (tick, geometry) and stays
// pinnable by qbertcheck.
export function paintBg(ctx, Wn, Hn, tick = 0) {
    const grd = ctx.createLinearGradient(0, 0, 0, Hn)
    grd.addColorStop(0, '#101040')
    grd.addColorStop(0.7, '#301858')
    grd.addColorStop(1, '#481828')
    ctx.fillStyle = grd
    ctx.fillRect(0, 0, Wn, Hn)
    // warm horizon glow behind the pyramid base — the cabinet's own floor light
    const glow = ctx.createRadialGradient(Wn / 2, Hn * 0.86, 6, Wn / 2, Hn * 0.86, Wn * 0.58)
    glow.addColorStop(0, 'rgba(248,128,0,0.34)')
    glow.addColorStop(0.5, 'rgba(248,88,0,0.14)')
    glow.addColorStop(1, 'rgba(248,88,0,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, Wn, Hn)
    // twinkling stars — brightness oscillates by a fixed per-star phase
    for (let i = 0; i < STARS.length; i++) {
        const [x, y, phase, speed] = STARS[i]
        const tw = Math.sin(tick * speed + phase)
        const a = 0.3 + 0.7 * (0.5 + 0.5 * tw)
        ctx.globalAlpha = Math.max(0.12, Math.min(1, a))
        ctx.fillStyle = tw > 0.55 ? '#e8e8ff' : '#a8a8e0'
        ctx.fillRect(x, y, 1, 1)
    }
    ctx.globalAlpha = 1
}

export function lifeGlyph(ctx, x, y) {
    // the HUD bird speaks the same language as the hero sprite: ink outline,
    // lit crown, dark belly, foot-yellow feet — still a 7x8 footprint, because
    // index.jsx spaces the icons 9px apart.
    const ink = shade(PAL.bertDark, 0.5)
    const lit = shade(PAL.bert, 1.22)
    px(ctx, x + 1, y, 5, 3, ink)            // eye socket block
    px(ctx, x, y + 2, 7, 5, ink)            // body outline
    px(ctx, x + 1, y + 3, 5, 3, PAL.bert)   // body
    px(ctx, x + 1, y + 3, 5, 1, lit)        // sunlit crown
    px(ctx, x + 1, y + 5, 5, 1, PAL.bertDark) // dark belly
    px(ctx, x + 2, y + 1, 3, 2, '#f8f8f8')  // eye in its socket
    px(ctx, x + 3, y + 1, 1, 1, '#101010')  // pupil
    px(ctx, x, y + 7, 2, 1, PAL.bertFoot)
    px(ctx, x + 5, y + 7, 2, 1, PAL.bertFoot)
}
