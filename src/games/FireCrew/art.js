// FIRE CREW — every pixel generated at runtime (#1254). Night palette: deep
// indigo street, amber fire, timber browns, reflective-chartreuse trim. The
// darkness pass is the game's signature: the interior is smoke-black and only
// the crew's lights (hose cone, rescue lamp, flares) and the fire itself punch
// through — the same lightAt() laws the sim uses to decide who can SEE what.
import { W, H, T, LOFT_Y1, HYDRANT, AMBULANCE, ENGINE, STREET, WALL, OUT, FUEL, EMPTY, lightAt, TANK_LOW } from './sim.js'

export const VW = W * T
export const VH = H * T

const hash = (x, y, s = 0) => {
    let h = Math.imul(x * 374761393 + y * 668265263 + s * 2246822519, 0x01000193) >>> 0
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}

// --- static base layer (prerendered once per run) ---------------------------

export function makeBackdrop() {
    const el = document.createElement('canvas')
    el.width = VW; el.height = VH
    const g = el.getContext('2d')
    // night sky/lot
    g.fillStyle = '#0c1024'
    g.fillRect(0, 0, VW, VH)
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
        const t = y * W + x
        const px = x * T; const py = y * T
        const n = hash(x, y)
        const tile = BACK[t]
        if (tile === STREET) {
            g.fillStyle = n < 0.5 ? '#232733' : '#262b38'
            g.fillRect(px, py, T, T)
            if (hash(x, y, 7) < 0.12) { g.fillStyle = '#2e3341'; g.fillRect(px + (n * 10) | 0, py + (hash(x, y, 8) * 10) | 0, 2, 1) }
            if (y === 19 && x % 4 < 2) { g.fillStyle = '#4a4f2a'; g.fillRect(px + 2, py + 7, 8, 2) } // lane dashes
            g.fillStyle = '#171a24'
            if (y === 16) g.fillRect(px, py, T, 2) // curb
        } else if (tile === EMPTY) {
            // ground planks are laid by the continuous-board pass below (#9591)
        } else if (tile === WALL || tile === OUT) {
            // #10046: per-tile tonal spread on the timber too (was one flat tone)
            g.fillStyle = y <= LOFT_Y1 && x > 0 && x < W - 1
                ? (n < 0.34 ? '#402b17' : n < 0.67 ? '#4a3320' : '#57402a')
                : (n < 0.5 ? '#543a24' : '#63462c') // loft decking / timber
            g.fillRect(px, py, T, T)
            g.fillStyle = '#2b1c0e'
            g.fillRect(px, py + T - 2, T, 2)
            g.fillRect(px + T - 1, py, 1, T)
            if (hash(x, y, 3) < 0.3) { g.fillStyle = '#66492c'; g.fillRect(px + 2, py + 3, T - 4, 3) } // knot board
            // Rung-7 art pass (#12800): walls read as STRUCTURE, not floor.
            // The boards run across the room; a stud runs down the tile, so
            // orientation separates wall from floor even where the darkness
            // cap flattens value. Cap highlight over the stud, shadow beside
            // it: a wall line reads as a line at a glance, lit or not.
            g.fillStyle = '#6d4d2f'
            g.fillRect(px + 3, py + 2, 3, T - 4) // stud face
            g.fillStyle = '#33220f'
            g.fillRect(px + 6, py + 2, 1, T - 4) // stud shadow
            g.fillStyle = '#7a5836'
            g.fillRect(px, py, T, 2) // cap highlight
        } else if (tile === FUEL) {
            // Loft decking is laid by the continuous-board pass below (#9591):
            // the same cool dark family as #8631 gap 2, but in planks that run
            // across the room instead of tile-seamed ribs.
            if (y > LOFT_Y1) {
                g.fillStyle = n < 0.5 ? '#463222' : '#4e3927'
                g.fillRect(px, py, T, T)
                g.fillStyle = '#6b4a26' // crate
                g.fillRect(px + 2, py + 2, T - 4, T - 4)
                // Rung-7 art pass (#12800): outline + lit top slat — a crate
                // is an object standing on the floor, not a patch of it.
                g.fillStyle = '#241809'
                g.fillRect(px + 1, py + 1, T - 2, 1)
                g.fillRect(px + 1, py + T - 2, T - 2, 1)
                g.fillRect(px + 1, py + 1, 1, T - 2)
                g.fillRect(px + T - 2, py + 1, 1, T - 2)
                g.fillStyle = '#8a6434'
                g.fillRect(px + 2, py + 2, T - 4, 2)
                g.fillStyle = '#523a1e'
                g.fillRect(px + 2, py + 7, T - 4, 2)
                g.fillStyle = '#805a30'
                g.fillRect(px + 3, py + 3, 2, 2)
            }
        }
    }
    // Continuous boards (#9591): the ground and the loft decking are laid as
    // plank rows that run across the room — per-row tone, staggered global
    // butt joints, rare grain aligned to the row — instead of self-contained
    // 16px tiles whose L-seams read as a repeating grid at 2x and as corduroy
    // ribs on the loft. Ground rows are 8px warm planks, loft rows 4px cool
    // boards: the warm/cool family split keeps the loft/ground read #8631
    // leaned on, and the seam palette is unchanged (#241809 / #1e140a) so the
    // 0.62 darkness cap still reads the plank lines dark (#6646). Deterministic
    // fillRects only, so the plain-Node gate still proves the draw.
    for (let ty = 0; ty < H; ty++) {
        const loft = ty <= LOFT_Y1
        const bh = loft ? 4 : 8
        // #10046: widened spread — the old trio sat within ~8/255, so the
        // dominant field read as one smudge; grain now reads as a material.
        // Rung-7 round 2 (#13284 gap 2): the ground trio is zoned by depth —
        // the loft shadow band (rows 5-6) sits a step darker, the open field
        // (rows 7-12) keeps the #10046 spread, and the worn contact band
        // (rows 13-15) a step lighter — so the unlit mid-band reads as depth
        // zones instead of one level of mud. The seam palette stays #241809
        // in every zone (#6646).
        const zone = ty <= LOFT_Y1 + 2 ? 0 : ty >= 13 ? 2 : 1
        const tones = loft ? ['#332516', '#463422']
            : zone === 0 ? ['#2f2113', '#362717', '#3e2d1b']
            : zone === 2 ? ['#4e3a25', '#5e462e', '#66492f']
            : ['#3a2a19', '#473521', '#57402a']
        const seam = loft ? '#1e140a' : '#241809'
        for (let ry = 0; ry < T / bh; ry++) {
            const y = ty * T + ry * bh
            // maximal runs of board tiles in this row; crates and walls keep
            // the art the tile loop above painted for them
            let tx = 0
            while (tx < W) {
                const t = BACK[ty * W + tx]
                if (!(loft ? t === FUEL : t === EMPTY)) { tx++; continue }
                const x0 = tx
                while (tx < W && (loft ? BACK[ty * W + tx] === FUEL : BACK[ty * W + tx] === EMPTY)) tx++
                const bx = x0 * T; const bw = (tx - x0) * T
                const run = ry * 64 + x0 // unique per row+run within the tile row
                g.fillStyle = tones[(hash(ty, run, 23) * tones.length) | 0]
                g.fillRect(bx, y, bw, bh)
                g.fillStyle = seam // plank line under every row
                g.fillRect(bx, y + bh - 1, bw, 1)
                for (let k = 0; k < 3; k++) { // butt joints, staggered per row
                    const jx = (hash(ty, k, 29) * VW) | 0
                    if (jx > bx && jx < bx + bw - 1) g.fillRect(jx, y, 1, bh)
                }
                if (!loft && hash(ty, run, 31) < 0.45) { // grain, on the board
                    g.fillStyle = '#5d452c'
                    g.fillRect(bx + 2 + ((hash(ty, run, 33) * (bw - 6)) | 0), y + 1 + ((hash(ty, run, 35) * (bh - 3)) | 0), 3, 1)
                }
            }
        }
    }
    // Rung-7 art pass round 2 (#13284 gap 2): structural bay seams. The plank
    // field is crossed by dark vertical joints at the pillar spacing
    // (x = 4, 11, 18, 25 — the same stations as the rim-joist brackets
    // below), each with a single lit edge beside it: the highlight/shadow
    // language the wall studs use (#12800), toned down to floor weight. The
    // field reads as constructed bays receding under the loft instead of
    // repeat noise, lit or not. Deterministic fillRects only, and only over
    // EMPTY runs, so crates and walls keep their own art.
    for (let sx = 4; sx < W - 1; sx += 7) {
        const px = sx * T
        for (let ty = LOFT_Y1 + 1; ty < 16; ty++) {
            if (BACK[ty * W + sx] !== EMPTY) continue
            g.fillStyle = '#241809'
            g.fillRect(px, ty * T, 1, T)
            g.fillStyle = '#554028'
            g.fillRect(px + 1, ty * T, 1, T)
        }
    }
    // roof edge + door frame
    // Rung-7 art pass (#12800): rim joist — the loft edge reads as a beam and
    // the two-storey structure is legible at a glance even unlit. Dark band
    // under a warm underside highlight; brackets at the pillar spacing echo
    // the supports below. (Replaces a zero-height fill that drew nothing.)
    g.fillStyle = '#160d05'
    g.fillRect(0, (LOFT_Y1 + 1) * T - 3, VW, 3)
    g.fillStyle = '#5d452c'
    g.fillRect(0, (LOFT_Y1 + 1) * T - 4, VW, 1)
    for (let x = 4; x < W - 1; x += 7) {
        g.fillStyle = '#241708'
        g.fillRect(x * T + 5, (LOFT_Y1 + 1) * T, 6, 3) // bracket head under the joist
    }
    g.fillStyle = '#1a1008'
    g.fillRect(14 * T, 15 * T, 2 * T, T)
    g.fillStyle = '#0d0805'
    g.fillRect(14 * T + 2, 15 * T + 2, 2 * T - 4, T - 2)
    return el
}
let BACK = null // grid snapshot for the backdrop builder
export function drawBackdrop(ctx, g) {
    BACK = g.tile
    ctx.drawImage(makeBackdrop(), 0, 0)
}

// --- actors ------------------------------------------------------------------

function helmet(ctx, px, py, face) {
    ctx.fillStyle = '#f4d03f'
    ctx.fillRect(px + 3, py + 1, 10, 4)
    ctx.fillRect(px + 1, py + 3, 14, 2)
    ctx.fillStyle = '#d4ac0d'
    ctx.fillRect(px + (face === 2 ? 1 : face === 0 ? 11 : 6), py + 1, 3, 2)
}

// An idle firefighter is never truly still: the coat rises and settles on a
// slow breath (#1766, Emberwood #981 precedent) so the exhaustion the clock
// implies reads on the body while it waits between moves. Feet stay planted —
// only the torso, trim, helmet and tool ride the breath; a walking firefighter
// runs on the step cycle instead, so breath is 0 while moving.
export const BREATHE = 12

export function drawCrew(ctx, f, t) {
    const px = f.x * T; const py = f.y * T
    const stepF = f.moving ? Math.floor(f.moving / 6) % 2 : 0
    const breath = f.moving ? 0 : Math.floor(t / BREATHE) % 2
    if (f.downT > 0) {
        if (Math.floor(t / 8) % 2) {
            ctx.strokeStyle = '#ff5040'
            ctx.beginPath(); ctx.moveTo(px + 4, py + 4); ctx.lineTo(px + 12, py + 12)
            ctx.moveTo(px + 12, py + 4); ctx.lineTo(px + 4, py + 12); ctx.stroke()
        }
        ctx.fillStyle = '#7a1d1d'
        ctx.fillRect(px + 3, py + 8, 10, 5)
        return
    }
    if (f.hurtT > 0 && Math.floor(t / 3) % 2) ctx.globalAlpha = 0.4
    // coat
    ctx.fillStyle = f.seat === 1 ? '#1d3a8f' : f.seat === 2 ? '#7a2f10' : '#20262e'
    ctx.fillRect(px + 3, py + 5 + breath, 10, 8)
    // reflective trim
    ctx.fillStyle = '#c8ff32'
    ctx.fillRect(px + 3, py + 8 + stepF + breath, 10, 1)
    // legs shuffle
    ctx.fillStyle = '#141a22'
    ctx.fillRect(px + 4 + stepF * 2, py + 13, 3, 3)
    ctx.fillRect(px + 9 - stepF * 2, py + 13, 3, 3)
    helmet(ctx, px, py + breath, f.face)
    // facing tool
    const d = [[1, 0], [0, 1], [-1, 0], [0, -1]][f.face]
    ctx.fillStyle = f.seat === 1 ? '#39d7ff' : f.seat === 2 ? '#ffd24a' : '#aab4c2'
    ctx.fillRect(px + 8 + d[0] * 7 - 1, py + 8 + d[1] * 7 - 1 + breath, 3, 3)
    if (f.carrying) {
        ctx.fillStyle = '#e8d9c8'
        ctx.fillRect(px + 4, py - 5, 8, 5)
        ctx.fillStyle = '#c98'
        ctx.fillRect(px + 5, py - 4, 2, 2)
    }
    ctx.globalAlpha = 1
}

// Victim life (#8631 gap 4): the found victim is a person, not a sign. Every
// victim waves on a phase hashed from its tile, so a crowd never waves in
// unison; the hand jitters three times per side-swap and the head bobs on a
// slower, off-beat cycle. Heat in or beside the tile (a read-only look at the
// sim — nothing here writes) panics the wave: both arms up and a one-pixel
// hop, so a victim by the flame front reads as frightened, not idle.
export function drawVictim(ctx, v, _t, sim) {
    if (v.state === 'rescued' || v.state === 'lost' || v.state === 'carried' || v.state === 'hidden') return
    const px = v.x * T; const py = v.y * T
    const ph = (v.x * 7 + v.y * 11) % 60 // per-victim phase, from the tile
    const wv = (v.wave + ph) % 60
    const side = Math.floor(wv / 10) % 2 // which arm is up (the old swap, phase-shifted)
    const jitter = Math.floor(wv / 3) % 2 // the hand tremble — faster than the swap
    const bob = Math.floor(wv / 14) % 2 // head bobs off the arm beat
    let heat = 0
    if (sim) {
        const i = v.y * W + v.x
        const c = sim.cell[i]
        if (c && c.heat > heat) heat = c.heat
        if (v.x > 0 && v.x < W - 1 && v.y > 0 && v.y < H - 1) {
            for (const j of [i - 1, i + 1, i - W, i + W]) {
                const c2 = sim.cell[j]
                if (c2 && c2.heat > heat) heat = c2.heat
            }
        }
    }
    const panic = heat > 30
    const lift = panic && jitter ? -1 : 0 // the panicked hop
    const y0 = py + lift
    // Silhouette law (#13255): the person must read against ANY wash — the
    // smoke-and-glow tan, the lit planks, the dark. A 1 px charcoal rim sits
    // behind torso, head and wave arm; the hair is a darker block so the head
    // separates from the torso; two 1 px eyes give the figure a front. The
    // safety-yellow arm keeps its own dark rim so it never melts into the
    // torso at play scale. fillRect only, in-era palette, original code.
    ctx.fillStyle = '#1a0f08'
    ctx.fillRect(px + 3, y0 + 3, 10, 11) // rim behind the torso
    ctx.fillRect(px + 4, y0 + 1 - bob, 8, 6) // rim behind the head
    ctx.fillStyle = '#e8dcc8'
    ctx.fillRect(px + 4, y0 + 4, 8, 9)
    ctx.fillStyle = '#6b5a44'
    ctx.fillRect(px + 5, y0 + 2 - bob, 6, 3) // hair — a darker block, bobbing
    ctx.fillStyle = '#241408'
    ctx.fillRect(px + 6, y0 + 4 - bob, 1, 1) // eyes — the figure has a front
    ctx.fillRect(px + 8, y0 + 4 - bob, 1, 1)
    ctx.fillStyle = '#1a0f08'
    ctx.fillRect(side ? px + 10 : px + 1, (side ? y0 - 2 : y0) - jitter, 5, 7) // rim behind the wave arm
    ctx.fillStyle = '#ffe66b' // waving arm(s)
    ctx.fillRect(side ? px + 11 : px + 2, (side ? y0 - 1 : y0 + 1) - jitter, 3, 5)
    if (panic) {
        ctx.fillStyle = '#1a0f08'
        ctx.fillRect(side ? px + 1 : px + 10, y0 - 3 + jitter, 5, 7) // rim behind the second arm
        ctx.fillStyle = '#ffe66b'
        ctx.fillRect(side ? px + 2 : px + 11, y0 - 2 + jitter, 3, 5) // both arms up
    }
}

// --- fire, water, smoke --------------------------------------------------------

// Night-art pass (#1440): fuel type reads as flame character. Loft decking is
// heavy timber (deep amber, wide base); ground furniture is kindling-crated
// stock (brighter, white-hot core). A FUEL cell running out of fuel is the
// floor about to give way (gap 5): it telegraphs with sinking flame, sag
// cracks and a blinking rim before the sim opens the hole.
export const COLLAPSE_WARN_FUEL = 18 // below this, a burning fuel cell telegraphs
export const COLLAPSE_CRACK = '#ff5030' // sagging plank crack on a starving floor
export const COLLAPSE_RIM = '#ff9040' // blinking hole-rim warning
export const EMBER_CALM = '#ffab40'
export const EMBER_GALE = '#ffe08a' // wind-carried streaked embers, gust 2 only
// Smoke steals colour before it steals light (#1766): a flame behind a dense
// stretch of the advected field is the *distant* fire — its saturation drops
// out before its brightness does, so it reads as a glow under grey rather than
// a bright tile painted over the smoke. Mirrors the SMOKE_DIM law (sim.js),
// which only ever dims light below 0.9 — fire above the threshold keeps colour.
export const SMOKE_FIRE_DIM = 0.45 // smoke density at which the flame behind it greys out
export const FLAME = {
    loft: { base: '#c8371a', mid: '#ff7a1a', core: '#ffd24a' }, // heavy timber
    crate: { base: '#e84a12', mid: '#ffa040', core: '#fff2c0' }, // kindling — white-hot
    smoke: { base: '#6e4436', mid: '#8a6150', core: '#b79a86' }, // distant fire, saturation stripped by the field
}
const WIND_DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]] // E S W N (mirrors sim DIRS)

export function drawFire(ctx, g, t) {
    const gale = g.wind.gust === 2 && g.wind.dir >= 0
    const wd = gale ? WIND_DIR[g.wind.dir] : null
    for (let i = 0; i < W * H; i++) {
        const c = g.cell[i]
        if (!c) continue
        if (c.gone) {
            const px = (i % W) * T; const py = ((i / W) | 0) * T
            // #11067: a collapsed hole is a scorched opening, not a missing-tile
            // sticker — the flat void read as a render glitch against the plank
            // floor for the whole run (holes outlive the flames by minutes).
            // Depth (shaft darkens downward), a charred plank rim, broken joists
            // crossing the void with gaps where the burn took them, char speckle
            // and static cooling coals in the debris. fillRect/strokeRect only.
            ctx.fillStyle = '#060409'
            ctx.fillRect(px + 1, py + 1, T - 2, T - 2)
            ctx.fillStyle = '#020104'
            ctx.fillRect(px + 1, py + 8, T - 2, T - 9) // the shaft deepens
            ctx.strokeStyle = '#241408' // charred plank rim
            ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1)
            ctx.fillStyle = '#181008' // broken joists, gaps where the burn took them
            for (let k = 0; k < 2; k++) {
                const jy = py + 5 + k * 6
                for (let s = 0; s < 4; s++) if (hash(px + s, py + k) < 0.7) ctx.fillRect(px + 1 + s * 3, jy, 3, 2)
            }
            ctx.fillStyle = '#241608' // char speckle in the debris
            for (let k = 0; k < 4; k++) if (hash(px, py + k) < 0.6) ctx.fillRect(px + (hash(px + k, py) * 12) | 0, py + (hash(px, py - k) * 12) | 0, 3, 2)
            ctx.fillStyle = '#57280a' // cooling coals, static per cell — the hole is dead
            for (let k = 0; k < 3; k++) if (hash(px + k, py + 9) < 0.5) ctx.fillRect(px + 2 + (hash(px + 2 * k, py) * 10) | 0, py + 10 + (hash(px, py + 3 * k) * 4) | 0, 2, 1)
            continue
        }
        if (!c.burning && c.heat < 20) continue
        const x = i % W; const y = (i / W) | 0
        const px = x * T; const py = y * T
        if (c.heat > 0 && !c.burning) { ctx.fillStyle = `rgba(20,8,4,${Math.min(0.7, c.heat / 100)})`; ctx.fillRect(px, py, T, T) }
        if (!c.burning) continue
        const f = Math.floor(t / 7 + hash(x, y, 5) * 3) % 3
        const smokey = !!g.smoke && g.smoke[i] >= SMOKE_FIRE_DIM // distant fire sits behind the field (#1766)
        const pal = smokey ? FLAME.smoke : (y <= LOFT_Y1 ? FLAME.loft : FLAME.crate)
        // gap 5 (#1440): a starving fuel cell IS the floor giving way — sink the
        // flame toward the joists, crack the planks, blink the rim it will drop.
        const warn = c.fuel < COLLAPSE_WARN_FUEL
        const sag = warn ? Math.min(6, Math.ceil((COLLAPSE_WARN_FUEL - c.fuel) / 3)) : 0
        // ART.md bars 2-3: the flame is a silhouette, not a sticker — three
        // tongues of cycling height stagger sideways per frame so a burning
        // cell flickers; charred bed under the feet, white-hot heart at the
        // base. Starving fuel shrinks the bed toward the joists (gap 5).
        const bh = Math.max(2, 5 - sag)
        const hs = [8 + f, 18 - sag + ((f + 2) % 3), 7 + ((f + 1) % 3)]
        const xs = [px + 2 + (f === 1 ? 1 : 0), px + 6, px + 10 - (f === 2 ? 1 : 0)]
        ctx.fillStyle = pal.mid
        for (let k = 0; k < 3; k++) ctx.fillRect(xs[k], py + 15 - Math.max(3, hs[k]), 4, Math.max(3, hs[k]))
        ctx.fillStyle = pal.base
        ctx.fillRect(px + 1, py + 16 - bh, T - 2, bh)
        ctx.fillStyle = pal.core
        ctx.fillRect(px + 4, py + 9 - sag, 8, 6)
        ctx.fillRect(xs[1] + 1, py + 15 - Math.max(3, hs[1]), 2, 3) // core tip on the tall tongue
        if (warn) {
            ctx.fillStyle = COLLAPSE_CRACK
            ctx.fillRect(px + (hash(x, y, 9) * 6 | 0), py + 9, 6 + (hash(x, y, 10) * 4 | 0), 1)
            ctx.fillRect(px + 3 + (hash(y, x, 11) * 5 | 0), py + 12, 4 + (hash(y, x, 12) * 4 | 0), 1)
            if (Math.floor(t / 4) % 2) {
                ctx.strokeStyle = COLLAPSE_RIM
                ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1)
                ctx.strokeStyle = '#fff'
            }
        }
        if (hash(x, y, Math.floor(t / 12)) < 0.28) {
            ctx.fillStyle = EMBER_CALM
            ctx.fillRect(px + (hash(x + 1, y, t | 0) * 12) | 0, py - 3 - (hash(x, y + 1, t | 0) * 4) | 0, 2, 2) // ember
        }
        // gale (#1440): the wind strips embers off the canopy and carries them
        // downwind in bright streaks — the gust is visible before the spread is.
        if (gale && hash(x, y, Math.floor(t / 5)) < 0.45) {
            const ex = px + (hash(x + 3, y, t | 0) * 12) | 0
            const ey = py - 2 - (hash(x, y + 3, t | 0) * 5) | 0
            ctx.fillStyle = EMBER_GALE
            ctx.fillRect(ex, ey, 2, 2)
            ctx.fillRect(ex + wd[0] * 3, ey + wd[1] * 3, 2, 2)
            ctx.fillRect(ex + wd[0] * 6, ey + wd[1] * 6, 1, 1)
        }
    }
}

export function drawFx(ctx, g, t) {
    for (const d of g.drops) {
        ctx.fillStyle = t % 2 ? '#7fd8ff' : '#39a8e0'
        ctx.fillRect(d.x * T + 4 + (hash(d.x, d.y, t) * 8 | 0), d.y * T + 4 + (hash(d.y, d.x, t) * 8 | 0), 3, 3)
    }
    for (const fl of g.flares) {
        const r = 8 * T * (fl.t > 200 ? (220 - fl.t) / 20 : 1)
        const grd = ctx.createRadialGradient(fl.x * T + 8, fl.y * T + 8, 4, fl.x * T + 8, fl.y * T + 8, Math.max(8, r))
        grd.addColorStop(0, 'rgba(255,240,180,0.55)')
        grd.addColorStop(1, 'rgba(255,240,180,0)')
        ctx.fillStyle = grd
        ctx.beginPath(); ctx.arc(fl.x * T + 8, fl.y * T + 8, Math.max(8, r), 0, 7); ctx.fill()
    }
}

// --- smoke: the wind, drawn (#1411) -------------------------------------------
// Tile haze from the sim's advected field, jittered per frame so the plume
// reads as moving even between drift ticks. Lives above the darkness pass but
// its per-tile alpha is scaled by lightAt(), so a tile the light already
// punches through stays clear — the haze never paints over its own source;
// the fire glow (drawn last) bleeds over both.

export function drawSmoke(ctx, g) {
    const t = (g.tick >> 2) & 1023
    // A tile counts as plume only if it would actually paint: same density and
    // light laws the loop below uses, so the fringe test and the core agree.
    const thick = (xx, yy) => {
        if (xx < 0 || yy < 0 || xx >= W || yy >= 16) return false
        return g.smoke[yy * W + xx] > 0.04 && lightAt(g, xx, yy, 0) < 0.86
    }
    for (let y = 0; y < 16; y++) {
        for (let x = 0; x < W; x++) {
            const s = g.smoke[y * W + x]
            if (s <= 0.04) continue
            // The same lightAt() law the darkness pass and the sim use: a tile
            // the light punches through stays clear — the haze never paints
            // over its own source. (Previously the haze sat under the
            // 0.62-black quad at ~0.48 alpha — net ~0.18 grey on the floor.)
            const l = lightAt(g, x, y, 0)
            if (l >= 0.86) continue
            const a = Math.min(0.66, s * 0.66) * (1 - Math.min(1, l * 0.9))
            ctx.fillStyle = s > 0.55 ? '#a2958a' : '#7d746d'
            // Core sits ON the grid: edge-to-edge with its neighbours, so a
            // plume has no seams or gaps inside (the jittered inset tiles used
            // to read as pasted grey blocks, #7409).
            ctx.globalAlpha = a
            ctx.fillRect(x * T, y * T, T, T)
            // ART.md bar 3 — texture, not flat fill: a seeded streak or two
            // inside the core so a dense tile has grain, re-seeded per frame
            // so the plume keeps crawling between advection ticks.
            ctx.globalAlpha = a * 0.55
            ctx.fillStyle = '#5f574f'
            if (hash(x, y, t) < 0.5) ctx.fillRect(x * T + ((hash(x, y, t + 1) * 8) | 0), y * T + ((hash(y, x, t + 2) * 10) | 0), 6, 2)
            if (hash(x, y, t + 7) < 0.35) ctx.fillRect(x * T + ((hash(y, x, t + 3) * 10) | 0), y * T + ((hash(x, y, t + 4) * 12) | 0), 4, 2)
            // Dithered fringe (#7409, the britannia #7376 edge language): on
            // every side that faces open air, a seeded 2px checker dissolves
            // the boundary instead of stair-stepping it. The jitter rides the
            // fringe only — the core stays aligned, the edge breathes.
            ctx.globalAlpha = a * 0.5
            ctx.fillStyle = s > 0.55 ? '#a2958a' : '#7d746d'
            const jx = ((hash(x, y, t) - 0.5) * 4) | 0
            const jy = ((hash(y, x, t ^ 0x5a) - 0.5) * 4) | 0
            const edge = (fx, fy) => {
                if (hash(x * T + fx, y * T + fy, t) < 0.5) ctx.fillRect(x * T + jx + fx, y * T + jy + fy, 2, 2)
            }
            if (!thick(x, y - 1)) for (let fx = 0; fx < T; fx += 2) edge(fx, -2)
            if (!thick(x, y + 1)) for (let fx = 0; fx < T; fx += 2) edge(fx, T)
            if (!thick(x - 1, y)) for (let fy = 0; fy < T; fy += 2) edge(-2, fy)
            if (!thick(x + 1, y)) for (let fy = 0; fy < T; fy += 2) edge(T, fy)
        }
    }
    ctx.globalAlpha = 1
}

// --- darkness: the information split, drawn ------------------------------------

export function drawDarkness(ctx, g) {
    ctx.fillStyle = '#000'
    for (let y = 0; y < 16; y++) {
        for (let x = 0; x < W; x++) {
            const l = lightAt(g, x, y, 0)
            if (l >= 0.999) continue
            // Cap 0.62, not 0.92 (#5727): an unlit tile keeps ~40% of its
            // art, so the warehouse, crates and crew stay readable — they
            // are the game (ART.md bars 1+3). The lit/unlit split is still
            // obvious: fire pools sit at alpha ~0. lightAt() itself is
            // untouched — render-side scale only, never the visibility law.
            ctx.globalAlpha = Math.min(0.62, (1 - l) * 0.62)
            ctx.fillRect(x * T, y * T, T, T)
        }
    }
    ctx.globalAlpha = 1
}

// --- fire glow: the source light, drawn last (#5727) ----------------------------
// Warm pools over both the darkness and the smoke plume, so the fire bleeds
// through the murk it makes. radius 46 so the pool a fire casts on the floor it
// burns on reads as a flame, not a lamp.
//
// Gap #1 of the #8631 art pass: a pool at 0.75 alpha over the core is a veil,
// not a bleed — it erased the three-tongue silhouette (#5356) underneath and
// the burning cell read as a lamp blob. The pool is now a floor bleed: near-
// transparent where the silhouette lives (stop 0), a monotonic warm falloff
// staining the boards and smoke around the cell, and flickering off the sim
// tick so the pool breathes with the flames (ART.md bar 2). lightAt() and the
// darkness cap are untouched — the visibility law never moved.

export function drawFireGlow(ctx, g) {
    for (let i = 0; i < W * H; i++) {
        const c = g.cell[i]
        if (!c || !c.burning) continue
        const x = i % W; const y = (i / W) | 0
        const cx = x * T + 8; const cy = y * T + 8
        const fl = 0.86 + 0.28 * hash(x, y, (g.tick >> 3) & 1023)
        const grd = ctx.createRadialGradient(cx, cy, 1, cx, cy, 46)
        grd.addColorStop(0, `rgba(255,160,55,${(0.26 * fl).toFixed(3)})`)
        grd.addColorStop(0.45, `rgba(255,125,35,${(0.22 * fl).toFixed(3)})`)
        grd.addColorStop(1, 'rgba(255,110,30,0)')
        ctx.fillStyle = grd
        ctx.beginPath(); ctx.arc(cx, cy, 46, 0, 7); ctx.fill()
    }
}

// --- props -------------------------------------------------------------------

// The ladder truck IS the mobile base column (#1424): seat 3's x. Parked with
// its light bar turning, it makes g.ladderX read as a vehicle instead of a
// bare line sprouting from the wall line (#1766). Kept to fillRects so
// firecrewcheck can prove it in plain Node, and so it rides the base law — move
// g.ladderX and the whole truck moves with it.
export const LADDER_TRUCK = '#b81c26'
export const LADDER_TRUCK_DARK = '#7d121a'
export const LADDER_TRUCK_GLASS = '#9fd8ff'
export const TRUCK_BEACON_A = '#ff3b30'
export const TRUCK_BEACON_B = '#5ab0ff'

export function drawLadderTruck(ctx, g, t) {
    const cx = g.ladderX * T + 8
    const by = 17.2 * T // parked on the street, just under the loft line
    ctx.fillStyle = LADDER_TRUCK
    ctx.fillRect(cx - 1.3 * T, by, 2.6 * T, 1.5 * T) // body
    ctx.fillStyle = LADDER_TRUCK_DARK
    ctx.fillRect(cx - 1.3 * T, by + 1.2 * T, 2.6 * T, 0.45 * T) // skirt
    ctx.fillStyle = LADDER_TRUCK_GLASS
    ctx.fillRect(cx + 0.5 * T, by + 0.2 * T, 0.7 * T, 0.55 * T) // cab window
    ctx.fillStyle = '#111'
    ctx.fillRect(cx - 1.0 * T, by + 1.55 * T, 8, 5) // wheels
    ctx.fillRect(cx + 0.4 * T, by + 1.55 * T, 8, 5)
    ctx.fillStyle = '#ffd24a'
    ctx.fillRect(cx + 1.15 * T, by + 0.7 * T, 3, 3) // headlight
    // light bar turns red/blue so a parked base still reads as apparatus
    const alt = Math.floor(t / 16) % 2
    ctx.fillStyle = alt ? TRUCK_BEACON_A : TRUCK_BEACON_B
    ctx.fillRect(cx - 0.9 * T, by - 0.35 * T, 5, 3)
    ctx.fillStyle = alt ? TRUCK_BEACON_B : TRUCK_BEACON_A
    ctx.fillRect(cx + 0.2 * T, by - 0.35 * T, 5, 3)
}

export function drawProps(ctx, g, t) {
    drawLadderTruck(ctx, g, t)
    // engine + ladder
    const ex = ENGINE.x * T; const ey = ENGINE.y * T
    ctx.fillStyle = '#c8202a'
    ctx.fillRect(ex - 2 * T, ey - T, 4 * T, 2.4 * T)
    ctx.fillStyle = '#8f161e'
    ctx.fillRect(ex - 2 * T, ey + 0.4 * T, 4 * T, 0.9 * T)
    ctx.fillStyle = '#9fd8ff'
    ctx.fillRect(ex - 1.9 * T, ey - 0.8 * T, 1.4 * T, 0.8 * T)
    ctx.fillStyle = '#111'
    ctx.fillRect(ex - 1.7 * T, ey + 1.1 * T, 8, 6)
    ctx.fillRect(ex + 0.7 * T, ey + 1.1 * T, 8, 6)
    for (let k = 0; k < 3; k++) if (Math.floor(t / 20 + k) % 3) { ctx.fillStyle = '#ff3b30'; ctx.fillRect(ex - T + k * 8, ey - T - 4, 5, 3) } // beacons
    // #8631 gap 3: the ladder reads as apparatus at every extension. Stowed it
    // lies as a rung beam over the truck's light bar; raised it is a two-rail
    // ladder from the first pixel, never a bare seam. Rails and rungs are
    // fillRects on whole pixels so the plain-Node gate can prove the draw
    // (#1440 recording-ctx pattern) and the darkness cap keeps them readable.
    const lx = g.ladderX * T + 8
    const baseY = ey - T
    ctx.fillStyle = '#59616d'
    ctx.fillRect(lx - 4, baseY, 9, 3) // pivot bracket on the engine nose
    ctx.fillStyle = '#aab4c2'
    ctx.fillRect(lx - 1, baseY + 1, 3, 1) // pivot pin
    if (g.ladder > 0) {
        const top = baseY - g.ladder * (baseY - (LOFT_Y1 + 1) * T)
        ctx.fillStyle = '#aab4c2'
        ctx.fillRect(lx - 3, top, 2, baseY - top) // left rail
        ctx.fillRect(lx + 2, top, 2, baseY - top) // right rail
        ctx.fillStyle = '#7e8a99'
        for (let ry = baseY - 6; ry > top; ry -= 8) ctx.fillRect(lx - 3, ry, 7, 1) // rungs
    } else {
        // stowed: beam flat over the light bar, rung ticks, cradle brackets
        ctx.fillStyle = '#aab4c2'
        ctx.fillRect(lx - 19, 263, 38, 3)
        ctx.fillStyle = '#7e8a99'
        for (let bx = lx - 16; bx < lx + 18; bx += 5) ctx.fillRect(bx, 263, 1, 3)
        ctx.fillStyle = '#59616d'
        ctx.fillRect(lx - 19, 263, 2, 12) // cradle brackets down to the truck bed
        ctx.fillRect(lx + 17, 263, 2, 12)
    }
    // hydrant
    ctx.fillStyle = '#e03a2f'
    ctx.fillRect(HYDRANT.x * T + 5, HYDRANT.y * T + 3, 6, 10)
    ctx.fillRect(HYDRANT.x * T + 3, HYDRANT.y * T + 5, 10, 3)
    ctx.fillStyle = '#ffd24a'
    ctx.fillRect(HYDRANT.x * T + 6, HYDRANT.y * T + 1, 4, 3)
    // ambulance
    ctx.fillStyle = '#e8e8ee'
    ctx.fillRect(AMBULANCE.x0 * T, AMBULANCE.y0 * T + 4, (AMBULANCE.x1 - AMBULANCE.x0 + 1) * T, 2 * T - 8)
    ctx.fillStyle = '#e03a2f'
    ctx.fillRect(AMBULANCE.x0 * T + 4, AMBULANCE.y0 * T + 12, 5, 1)
    ctx.fillRect(AMBULANCE.x0 * T + 6, AMBULANCE.y0 * T + 9, 1, 7)
    ctx.fillStyle = Math.floor(t / 16) % 2 ? '#ff3b30' : '#5ab0ff'
    ctx.fillRect(AMBULANCE.x1 * T + 6, AMBULANCE.y0 * T, 8, 4)
}

// --- HUD -----------------------------------------------------------------------

export function drawHud(ctx, g, CLOCK) {
    ctx.fillStyle = 'rgba(4,6,14,0.72)'
    ctx.fillRect(0, 0, VW, 14)
    ctx.fillStyle = '#ffd24a'
    ctx.font = 'bold 9px monospace'
    ctx.fillText(`RESCUED ${g.rescued}/6`, 6, 10)
    const lost = g.lost ? ` LOST ${g.lost}` : ''
    ctx.fillStyle = g.lost ? '#ff6a5a' : '#8b93a7'
    ctx.fillText(lost.trim(), 90, 10)
    const left = Math.max(0, CLOCK - g.tick)
    ctx.fillStyle = left < 600 && Math.floor(g.tick / 20) % 2 ? '#ff3b30' : '#e8ecf5'
    const tl = `${Math.floor(left / 3600)}:${String(Math.floor((left % 3600) / 60)).padStart(2, '0')}`
    ctx.fillText(tl, VW / 2 - 10, 10)
    // #2029 — the losing route speaks: once a life is gone, or the clock is
    // in its red zone with people still inside, ember light takes the screen
    // edges. A seated watcher reads "this alarm is going badly" mid-run —
    // not for the first time on the GAME OVER card. (Autopilot losses ride
    // the clock out at ~18/24 seeds; nothing else said so until now.)
    if (g.lost || (left < 600 && g.rescued + g.lost < 6)) {
        const a = Math.min(0.34, 0.16 + 0.08 * g.lost)
        const bar = 12
        const edge = (x0, y0, x1, y1) => {
            const gr = ctx.createLinearGradient(x0, y0, x1, y1)
            gr.addColorStop(0, `rgba(255,64,40,${a})`)
            gr.addColorStop(1, 'rgba(255,64,40,0)')
            return gr
        }
        ctx.fillStyle = edge(0, 0, bar, 0); ctx.fillRect(0, 0, bar, VH)
        ctx.fillStyle = edge(VW, 0, VW - bar, 0); ctx.fillRect(VW - bar, 0, bar, VH)
    }
    // wind vane — #13284 gap 3: the rule-carrying glyph (gust direction) was a
    // 1 px tick; now it is an arrow: 2 px shaft, a real head (two strokes off
    // the tip), a pivot dot, and weight that steps with the gust. Same palette
    // family as the tank bar (calm cyan / gust amber / gale ember), 14 px read.
    const wx = VW - 40
    ctx.fillStyle = '#8b93a7'
    ctx.fillText('WIND', wx - 26, 10)
    if (g.wind.dir === -1) { ctx.fillStyle = '#5c6470'; ctx.fillText('CALM', wx, 10) }
    else {
        const d = [[1, 0], [0, 1], [-1, 0], [0, -1]][g.wind.dir]
        const px = -d[1], py = d[0] // perpendicular for the head strokes
        const cx = wx + 6, cy = 7
        const tx = cx + d[0] * 7, ty = cy + d[1] * 5 // tip
        ctx.strokeStyle = g.wind.gust === 2 ? '#ff8a5a' : g.wind.gust === 1 ? '#ffd24a' : '#7fd8ff'
        ctx.lineWidth = g.wind.gust === 2 ? 3 : 2
        ctx.lineCap = 'butt'
        ctx.beginPath()
        ctx.moveTo(cx - d[0] * 7, cy - d[1] * 5)
        ctx.lineTo(tx, ty)
        ctx.stroke()
        // head: two strokes from the tip back over the shaft, 3 px wide each way
        ctx.beginPath()
        ctx.moveTo(tx - d[0] * 4 + px * 3, ty - d[1] * 4 + py * 3)
        ctx.lineTo(tx, ty)
        ctx.lineTo(tx - d[0] * 4 - px * 3, ty - d[1] * 4 - py * 3)
        ctx.stroke()
        // pivot dot — the vane's bearing stays readable when the shaft is short
        ctx.fillStyle = ctx.strokeStyle
        ctx.fillRect(cx - 1, cy - 1, 3, 3)
        ctx.lineWidth = 1
    }
    // tank + battery
    ctx.fillStyle = '#20242e'
    ctx.fillRect(6, VH - 10, 60, 6); ctx.fillRect(72, VH - 10, 40, 6)
    // #2989 — the bar warns what the arc is doing: at or under TANK_LOW (the
    // reach has dropped, #1411) the fill blinks amber↔ember; dry, an empty bar
    // is invisible — so it keeps a red↔dark red stub the eye catches, and the
    // sim has already named the crossing. Full tanks keep the calm cyan.
    const tankDry = g.crew[0].tank <= 0
    const tankLow = tankDry || g.crew[0].tank <= TANK_LOW
    ctx.fillStyle = tankDry
        ? (Math.floor(g.tick / 10) % 2 ? '#ff3b30' : '#7a1d1d')
        : tankLow
            ? (Math.floor(g.tick / 10) % 2 ? '#ffd24a' : '#ff8a5a')
            : '#39d7ff'
    ctx.fillRect(6, VH - 10, tankDry ? 2 : (60 * g.crew[0].tank) / 100, 6)
    ctx.fillStyle = '#c8ff32'
    ctx.fillRect(72, VH - 10, (40 * g.crew[0].battery) / 100, 6)
    ctx.fillStyle = '#0c1024'
    ctx.fillRect(6, VH - 18, 150, 7)
    ctx.fillStyle = '#8fd3ff'
    ctx.font = '8px monospace'
    ctx.fillText('WATER', 8, VH - 12.5)
    ctx.fillStyle = '#b7ff5a'
    ctx.fillText('LIGHT', 74, VH - 12.5)
    // #13514 — knock pips: three slots riding the strip between the WATER and
    // LIGHT labels. The lit count is the hose seat's knock count — the seat
    // this HUD speaks for, the same crew[0] the tank and battery bars read.
    // Slot one amber, slot two blinking ember↔red on the tank bar's own
    // cadence: the second knock is the crossing the sim names (ONE HIT LEFT),
    // and the third knock is the drag itself — so the pips count DOWN to the
    // drag and never show three. Dark slots at zero knocks: the rule is on
    // screen before the first hit, the way the card always promised it.
    const knocked = g.crew[0].knocks
    for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i >= knocked ? '#20242e'
            : i === 0 ? '#ffd24a'
            : (Math.floor(g.tick / 10) % 2 ? '#ff3b30' : '#ff8a5a')
        ctx.fillRect(38 + i * 7, VH - 17, 4, 4)
    }
    if (g.messageT > 0) {
        ctx.font = 'bold 11px monospace'
        const w = ctx.measureText(g.message).width + 14
        ctx.fillStyle = 'rgba(4,6,14,0.8)'
        ctx.fillRect(VW / 2 - w / 2, VH - 46, w, 16)
        ctx.fillStyle = '#ffd24a'
        ctx.fillText(g.message, VW / 2 - w / 2 + 7, VH - 35)
    }
}
