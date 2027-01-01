import React, { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'

// =====================================================================
// SUPER MARIO BROS  -  World 1-1 & 1-2
// Original engine. Sprites drawn with canvas primitives (no ripped art).
// =====================================================================

const TILE = 16
const VIEW_W = 256
const VIEW_H = 240
const ROWS = 15

// Tile ids
const EMPTY = 0
const GROUND = 1
const BRICK = 2
const QUESTION = 3
const SOLID = 4
const USED = 5
const PIPE = 6
const SOLID_SET = new Set([GROUND, BRICK, QUESTION, SOLID, USED, PIPE])

// Palette (NES-ish)
const C = {
    sky: '#5c94fc',
    skyUnder: '#000000',
    ground: '#c84c0c',
    groundDark: '#88400a',
    groundLight: '#e89058',
    brick: '#c84c0c',
    brickLine: '#6a2800',
    block: '#e8a000',
    blockDark: '#a05000',
    blockLight: '#fcd8a8',
    used: '#a04000',
    pipe: '#00a800',
    pipeDark: '#007000',
    pipeLight: '#58d854',
    coin: '#fcd800',
    coinDark: '#b07800',
    goomba: '#9c5a1c',
    goombaLight: '#b8742c',
    goombaShade: '#7a4210',
    goombaFoot: '#5c2e00',
    koopa: '#00a800',
    koopaShell: '#10a010',
    koopaShellDark: '#006000',
    koopaSkin: '#f8d878',
    koopaSkinShade: '#d8b050',
    shroom: '#e02020',
    shroomSpot: '#ffffff',
    shroomStem: '#f8d8b0',
    marioRed: '#e02020',
    marioRedDark: '#a01818',
    marioSkin: '#f8b888',
    marioSkinShade: '#d89060',
    marioBlue: '#3030e0',
    marioBlueDark: '#1818a0',
    marioShoe: '#6a2800',
    white: '#ffffff',
    black: '#000000',
    cloud: '#ffffff',
    bush: '#00a800',
    bushLight: '#58d854',
    // one deeper step in the scenery green family — the mound's contact seat
    // (#11674 art pass): where a hill meets the ground line the body drops a
    // step darker, inside the silhouette, so the mound wears its weight
    moundSeat: '#005800',
    castle: '#c84c0c',
    flag: '#00a800',
}

// ---- Sky: stepped band gradient (#8827 gap 1) ---------------------------
// The sky was one flat C.sky rect across ~60% of the frame — the shelf's
// lo-fi void beside textured neighbours (contact sheet, rung 7). The NES
// graded skies with bands; this does it in its own palette: four blue steps
// zenith→horizon, each seam dithered with a 2px checker so the steps read
// as air, not stripes. The gradient is built in CANVAS space (mapped through
// the letterbox oy/scale) so the side bands meet the 256x240 window with no
// seam. Underground stays flat — there is no light to band.
const SKY_BANDS = ['#487ce8', '#5c94fc', '#74a8fc', '#a8ccfc']
const SKY_SEAMS = [88, 136, 184] // viewBox px; horizon = ground top (11.5 tiles)
let skyGradCache = null
let skyGradKey = ''
let skyGradCtx = null

const skyGradient = (ctx, w, h, oy, scale) => {
    const key = `${w}x${h}:${oy}:${scale}`
    if (skyGradKey !== key || skyGradCtx !== ctx) {
        const g = ctx.createLinearGradient(0, oy, 0, oy + VIEW_H * scale)
        g.addColorStop(0, SKY_BANDS[0])
        for (let i = 0; i < SKY_SEAMS.length; i++) {
            const t = SKY_SEAMS[i] / VIEW_H
            g.addColorStop(t, SKY_BANDS[i])       // hard step at the seam
            g.addColorStop(t, SKY_BANDS[i + 1])
        }
        skyGradCache = g
        skyGradKey = key
        skyGradCtx = ctx
    }
    return skyGradCache
}

const ditherSkySeams = (ctx, w, oy, scale) => {
    const cell = Math.max(1, Math.round(scale))   // one viewBox pixel on screen
    for (let i = 0; i < SKY_SEAMS.length; i++) {
        const ys = Math.round(oy + SKY_SEAMS[i] * scale)
        ctx.fillStyle = SKY_BANDS[i]              // darker air sinks into the lighter band
        for (let y = ys; y < ys + 2 * cell; y += cell) {
            const phase = ((y - ys) / cell) % 2
            for (let x = phase * cell; x < w; x += 2 * cell) ctx.fillRect(x, y, cell, cell)
        }
    }
}

// ---- Pixel font (5x7) ------------------------------------------------
// One glyph language for the whole frame: every canvas string (HUD, attract,
// popups, overlays, block '?') draws through GLYPHS instead of ctx.fillText,
// so text lives in the same crisp pixel grid as the tiles (ART.md bar 1:
// "looks like the original machine"). Original glyph designs in the NES-era
// caps-only convention; 7 rows of 5-bit masks, MSB = leftmost column,
// 6px advance (5 glyph + 1 space column). drawText upper-cases input.
const GLYPHS = {
    ' ': [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
    '!': [0x04, 0x04, 0x04, 0x04, 0x04, 0x00, 0x04],
    '&': [0x0C, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0D],
    '-': [0x00, 0x00, 0x00, 0x1F, 0x00, 0x00, 0x00],
    '?': [0x0E, 0x11, 0x01, 0x06, 0x04, 0x00, 0x04],
    '0': [0x0E, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0E],
    '1': [0x04, 0x0C, 0x04, 0x04, 0x04, 0x04, 0x0E],
    '2': [0x0E, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1F],
    '3': [0x1F, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0E],
    '4': [0x02, 0x06, 0x0A, 0x12, 0x1F, 0x02, 0x02],
    '5': [0x1F, 0x10, 0x1E, 0x01, 0x01, 0x11, 0x0E],
    '6': [0x06, 0x08, 0x10, 0x1E, 0x11, 0x11, 0x0E],
    '7': [0x1F, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
    '8': [0x0E, 0x11, 0x11, 0x0E, 0x11, 0x11, 0x0E],
    '9': [0x0E, 0x11, 0x11, 0x0F, 0x01, 0x02, 0x0C],
    'A': [0x0E, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11],
    'B': [0x1E, 0x11, 0x11, 0x1E, 0x11, 0x11, 0x1E],
    'C': [0x0E, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0E],
    'D': [0x1E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1E],
    'E': [0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x1F],
    'F': [0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x10],
    'G': [0x0E, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0F],
    'H': [0x11, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11],
    'I': [0x1F, 0x04, 0x04, 0x04, 0x04, 0x04, 0x1F],
    'J': [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0C],
    'K': [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
    'L': [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1F],
    'M': [0x11, 0x1B, 0x15, 0x11, 0x11, 0x11, 0x11],
    'N': [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
    'O': [0x0E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E],
    'P': [0x1E, 0x11, 0x11, 0x1E, 0x10, 0x10, 0x10],
    'Q': [0x0E, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0D],
    'R': [0x1E, 0x11, 0x11, 0x1E, 0x14, 0x12, 0x11],
    'S': [0x0F, 0x10, 0x10, 0x0E, 0x01, 0x01, 0x1E],
    'T': [0x1F, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
    'U': [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E],
    'V': [0x11, 0x11, 0x11, 0x11, 0x11, 0x0A, 0x04],
    'W': [0x11, 0x11, 0x11, 0x15, 0x15, 0x1B, 0x0A],
    'X': [0x11, 0x11, 0x0A, 0x04, 0x0A, 0x11, 0x11],
    'Y': [0x11, 0x11, 0x0A, 0x04, 0x04, 0x04, 0x04],
    'Z': [0x1F, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1F],
}

// Pixel-string width in world px at scale sc (6px advance, last column trimmed).
const textWidth = (s, sc = 1) => (s.length * 6 - 1) * sc

// ---- Level builder ---------------------------------------------------
function buildLevel(def) {
    const cols = def.cols
    const grid = Array.from({ length: ROWS }, () => new Array(cols).fill(EMPTY))
    const api = {
        cols,
        set(c, r, t) { if (r >= 0 && r < ROWS && c >= 0 && c < cols) grid[r][c] = t },
        get(c, r) { return grid[r][c] },
        ground(c1, c2) { for (let c = c1; c <= c2; c++) { api.set(c, 13, GROUND); api.set(c, 14, GROUND) } },
        row(c1, c2, r, t) { for (let c = c1; c <= c2; c++) api.set(c, r, t) },
        pipe(c, h) { const top = 13 - h; for (let r = top; r <= 12; r++) { api.set(c, r, PIPE); api.set(c + 1, r, PIPE) } },
        stairUp(c, steps) { for (let i = 0; i < steps; i++) for (let r = 12 - i; r <= 12; r++) api.set(c + i, r, SOLID) },
        stairDown(c, steps) { for (let i = 0; i < steps; i++) for (let r = 12 - (steps - 1 - i); r <= 12; r++) api.set(c + i, r, SOLID) },
        wall(c, r1, r2) { for (let r = r1; r <= r2; r++) api.set(c, r, SOLID) },
    }
    def.build(api)
    const built = { cols, grid, ...def }
    // #12861: the pristine snapshot a death restart rebuilds from — the cart
    // restarts the level with every block as it was left the factory.
    built.pristine = grid.map(row => row.slice())
    return built
}

// World 1-1 (overworld)
const LEVEL_1 = buildLevel({
    id: '1-1', cols: 212, bg: 'sky', flagCol: 174, castleCol: 180,
    build(a) {
        a.ground(0, 211)
        // pits
        for (const [c1, c2] of [[69, 70], [86, 88], [153, 154]])
            for (let c = c1; c <= c2; c++) { a.set(c, 13, EMPTY); a.set(c, 14, EMPTY) }
        // first ? block
        a.set(16, 9, QUESTION)
        // two-tier block cluster
        a.set(20, 9, BRICK); a.set(21, 9, QUESTION); a.set(22, 9, BRICK); a.set(23, 9, QUESTION); a.set(24, 9, BRICK)
        a.set(20, 5, BRICK); a.set(21, 5, BRICK); a.set(22, 5, QUESTION); a.set(23, 5, BRICK); a.set(24, 5, BRICK)
        // pipes
        a.pipe(28, 2); a.pipe(38, 3); a.pipe(46, 4); a.pipe(57, 4)
        // mid section
        a.set(78, 9, QUESTION)
        a.row(80, 87, 5, BRICK)
        a.set(91, 9, QUESTION)
        a.set(94, 9, BRICK); a.set(95, 9, QUESTION); a.set(96, 9, BRICK)
        a.pipe(101, 4)
        a.row(109, 113, 5, BRICK); a.set(111, 5, QUESTION)
        a.pipe(118, 2); a.pipe(129, 3)
        a.set(130, 9, BRICK); a.set(131, 9, QUESTION); a.set(132, 9, BRICK)
        a.set(168, 9, QUESTION); a.set(169, 9, BRICK)
        // final staircase
        a.stairUp(160, 8)
        // flagpole base
        a.set(174, 12, SOLID)
    },
    coinArcs: [
        { c: 20, r: 3 }, { c: 21, r: 3 }, { c: 22, r: 3 }, { c: 23, r: 3 }, { c: 24, r: 3 },
        { c: 81, r: 3 }, { c: 82, r: 3 }, { c: 83, r: 3 }, { c: 84, r: 3 }, { c: 85, r: 3 }, { c: 86, r: 3 },
        { c: 110, r: 3 }, { c: 111, r: 3 }, { c: 112, r: 3 },
    ],
    enemies: [
        { type: 'goomba', c: 19 }, { type: 'goomba', c: 26 }, { type: 'goomba', c: 41 },
        { type: 'goomba', c: 51 }, { type: 'goomba', c: 52 }, { type: 'goomba', c: 80 },
        { type: 'goomba', c: 82 }, { type: 'koopa', c: 97 }, { type: 'goomba', c: 108 },
        { type: 'goomba', c: 110 }, { type: 'goomba', c: 124 }, { type: 'goomba', c: 125 },
        { type: 'koopa', c: 134 },
    ],
    decor: { clouds: [8, 19, 27, 35, 44, 55, 67, 75, 83, 95, 108, 120, 133, 148], bushes: [3, 12, 23, 41, 60, 74, 92, 110, 130, 150] },
})

// World 1-2 (underground)
const LEVEL_2 = buildLevel({
    // exitCol (#10405): the exit pipe's column — where the descent script
    // begins (contact starts the hop-and-sink), not an instant clear.
    id: '1-2', cols: 176, bg: 'under', exitCol: 168,
    build(a) {
        a.ground(0, 175)
        for (const [c1, c2] of [[30, 31], [58, 59], [90, 91], [120, 121], [152, 163]])
            for (let c = c1; c <= c2; c++) { a.set(c, 13, EMPTY); a.set(c, 14, EMPTY) }
        // #10428: the cart's 1-2 end gap keeps a 4-col mid platform between its
        // two lifts — the red Koopa paces it, and it is the stepping stone that
        // keeps the 12-col gap jumpable without ever boarding a lift.
        for (let c = 156; c <= 159; c++) { a.set(c, 13, GROUND); a.set(c, 14, GROUND) }
        // brick ceiling
        a.row(0, 175, 2, BRICK)
        // early blocks
        a.set(16, 9, QUESTION); a.set(17, 9, BRICK); a.set(18, 9, QUESTION)
        a.set(22, 9, BRICK); a.set(23, 9, QUESTION); a.set(24, 9, BRICK)
        a.row(22, 24, 5, BRICK)
        a.pipe(35, 2)
        // maze walls
        a.wall(60, 10, 12)      // low wall, jump over
        a.wall(120, 3, 8)       // hanging wall, run under
        // coin rooms
        a.row(40, 45, 5, BRICK)
        a.set(66, 8, QUESTION); a.set(67, 8, BRICK); a.set(68, 8, QUESTION)
        a.row(70, 78, 9, BRICK)
        a.row(100, 108, 5, BRICK)
        a.set(104, 5, QUESTION)
        a.pipe(128, 3)
        a.set(134, 9, QUESTION); a.set(140, 9, BRICK); a.set(141, 9, QUESTION); a.set(142, 9, BRICK)
        // exit pipe
        a.pipe(168, 3)
    },
    coinArcs: [
        { c: 41, r: 3 }, { c: 42, r: 3 }, { c: 43, r: 3 }, { c: 44, r: 3 },
        { c: 71, r: 7 }, { c: 72, r: 7 }, { c: 73, r: 7 }, { c: 74, r: 7 }, { c: 75, r: 7 },
        { c: 101, r: 3 }, { c: 102, r: 3 }, { c: 103, r: 3 }, { c: 105, r: 3 }, { c: 106, r: 3 }, { c: 107, r: 3 },
    ],
    enemies: [
        { type: 'goomba', c: 20 }, { type: 'koopa', c: 40 }, { type: 'goomba', c: 52 },
        { type: 'goomba', c: 53 }, { type: 'koopa', c: 66 }, { type: 'goomba', c: 72 },
        { type: 'koopa', c: 80 }, { type: 'goomba', c: 95 }, { type: 'goomba', c: 102 },
        { type: 'koopa', c: 112 }, { type: 'goomba', c: 130 }, { type: 'goomba', c: 131 },
        { type: 'koopa', c: 150 },
        // #10428: the one red Koopa — the cart's 1-2 guardian, pacing the
        // island between the two lifts (the kart lesson: reds turn at ledges)
        { type: 'koopa', c: 157, red: true, vx: 0.6 },
    ],
    // Piranha plants (#10383): the cart's 1-2 keeps plants on its pipes; this
    // build's 1-2 carries three — the early pipe, the late pipe and the exit
    // pipe — staggered so they never breathe in sync. The exit pipe's plant
    // stays gated while Mario stands on or beside it; since #10405 the exit
    // pipe is where he descends, and the descend state freezes every enemy —
    // the gate plus the freeze are what keep the plant home through the sink.
    plants: [{ c: 35, delay: 0 }, { c: 128, delay: 45 }, { c: 168, delay: 90 }],
    // #10428: the two lifts — the left one descends, the right one ascends,
    // counter-phase forever (the cart's cadence). Both travel the same 120px
    // at the same speed, so their periods are identical and the ride is
    // rhythm, not luck. Top 80 clears big Mario's head under the ceiling;
    // bottom 200 sits 8px above the ground surface.
    lifts: [{ c: 153, dir: 1 }, { c: 160, dir: -1 }],
    decor: { clouds: [], bushes: [] },
})

// The cart's coda (#10405): 1-2's exit pipe lands on the surface — a short
// overworld strip in the build's own sky grammar (the far cloud band and the
// HILLS mounds draw for any non-underground bg) ending at a flagpole whose
// clear is 1-1's clear. levelIndex stays 1 while this runs, so the clear's
// end-of-level branch still lands on the win screen, and a death here still
// restarts the whole of 1-2 — no checkpoint, the cart's rule.
const CODA_2 = buildLevel({
    id: '1-2', coda: true, cols: 34, bg: 'sky', flagCol: 26, castleCol: 29,
    build(a) {
        a.ground(0, 33)
        a.set(26, 12, SOLID)   // flagpole base, as 1-1's
    },
    coinArcs: [],
    enemies: [],
    plants: [],
    decor: { clouds: [5, 15], bushes: [9, 19] },
})

const LEVELS = [LEVEL_1, LEVEL_2]

// ---- Piranha plants (#10383) ---------------------------------------------
// The cart's pipe-dwellers: they ride their pipe on a RISE/OUT/SINK/GONE
// timer (~3.2 s at 60 fps), staggered per plant by the level def's `delay`
// so they never breathe in sync. Never emerge while Mario stands on or
// beside the pipe; cannot be stomped; die only to fire or the Starman's
// invincibility (#10394). The hitbox is exactly the emerged
// part — h = round(PLANT_H · out) — and the sprite draws from the same
// number, clipped at the pipe top.
const PLANT_W = 12, PLANT_H = 26
const PLANT_RISE = 22, PLANT_OUT = 72, PLANT_SINK = 22, PLANT_GONE = 64
const PLANT_CYCLE = PLANT_RISE + PLANT_OUT + PLANT_SINK + PLANT_GONE

// ---- Starman (#10394) -----------------------------------------------------
// The cart's invincible form: one brick per level hides a star (1-1: the
// first cluster's left lower brick; 1-2: the first brick after the opening
// ? block — the cart's hide-in-a-brick rule, but the slot must be a brick a
// plain jump's head-hit actually reaches: the two-tier clusters shield their
// upper rows, so the star lives in the lower row). The star pops out and
// WALKS off the brick like the build's mushrooms — a star that bounced in
// place on the brick could never be grabbed (the head-bump parks Mario's
// head under it, and the cluster rows pocket it). Touching the star opens a
// ~10 s window (600 ticks): enemy contact kills, its own fast arpeggio loop
// plays through the AudioController, and pits and the clock still kill — the
// window is enemy immunity, not a force field.
const STAR_TICKS = 600
// #12931: the cart's stomp-chain price table — the cabinet's values, the
// sibling's precedent (#9893). Consecutive air kills without a landing climb
// it (100 .. 8000); the 10th of a chain pays a 1UP. #9811's semitone rise on
// the stomp sound stays, capped at the table's last note — the PRICE keeps
// climbing past that, the pitch does not.
const STOMP_POINTS = [100, 200, 400, 500, 800, 1000, 2000, 4000, 8000]
const STAR_W = 12, STAR_H = 14
const STAR_WALK = 1.1           // it leaves the block walking, mushroom-style
const STAR_HOP = -5.4           // the hop, but only on ground-level solids
const STAR_GRAV = 0.35
// The window's music (#12890) rides the house `star` bed — the sibling's
// pattern: startMusic('star') swaps the room's bed out on the grab, and the
// room's bed returns when the window runs out. The old 16-note pentatonic
// scheduler is gone with it — one bed, no parallel voice.

// The pipe descent (#10405): the cart's exit moment, in four beats — a
// scripted hop onto the pipe's lip, a sink at a constant crawl (draw() clips
// Mario at the rim while he is under it, so the pipe's own tiles occlude him
// exactly as the cart's pipe entry does), a beat hanging in the pipe, then
// the coda loads. The bed stops for the descent (#12890): it runs on one
// low sweep and silence, and the coda's overworld bed starts on load.
const STEP_TICKS = 20          // the hop onto the lip, frames at 60Hz
const STEP_ARC = 10            // px of extra lift at the hop's midpoint
const SINK_SPEED = 1.4         // px/frame inside the pipe
const SINK_BOTTOM = 13 * TILE  // sink until the body reaches the pipe's base row
const SINK_PAUSE = 48          // 0.8s hanging in the pipe before the coda

const SuperMarioGame = () => {
    const canvasRef = useRef(null)
    const containerRef = useRef(null)
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)
    const navigate = useNavigate()
    const navigateRef = useRef(navigate)
    navigateRef.current = navigate

    const handleResume = () => {
        setPaused(false)
        pausedRef.current = false
        canvasRef.current?.focus()
    }

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        let animationFrameId

        let viewWidth = 0, viewHeight = 0

        // ---- physics constants ----
        const GRAVITY = 0.5
        const GRAVITY_HOLD = 0.27
        const MAX_FALL = 9
        const WALK_ACCEL = 0.09
        const RUN_ACCEL = 0.14
        const WALK_MAX = 1.9
        const RUN_MAX = 3.3
        const FRICTION = 0.86
        // #12959 the skid: a turn at speed latches a brake — the cart's
        // signature feel. SKID_MIN is "at speed" (above the walk cap, so a
        // walk turn stays the instant flip it always was); SKID_DECEL is the
        // brake rate, faster than FRICTION's coast.
        const SKID_MIN = 2.0
        const SKID_DECEL = 0.8
        const JUMP_VEL = -7.7

        // ---- input ----
        const keys = { left: false, right: false, run: false, down: false, jump: false }
        let jumpLatch = false

        // ---- game state ----
        let state = 'attract' // attract | play | descend | dying | levelclear | gameover | win
        let levelIndex = 0
        let level = LEVELS[0]
        let score = 0, coins = 0, lives = 3
        let timer = 400, timerAcc = 0
        let tick = 0
        let transitionTimer = 0
        let cameraX = 0

        let mario = null
        let enemies = []
        let coinsArr = []
        let shrooms = []
        let flowers = []
        let stars = []
        // #10394: spent star slots — the same persistence as the grid's own
        // mutations (a bumped block stays bumped across lives), so a star
        // taken is a star taken for the run.
        const starTaken = new Set()
        let fireballs = []
        let fireCooldown = 0
        let firePressed = false
        let runLatch = false
        let particles = []
        let popups = []
        // #10428: the two lifts of 1-2's end gap — rebuilt by loadLevel from
        // the level def (1-1 has none, so the array stays empty there).
        let lifts = []
        // #10405: the pipe descent's script — the phase machine, its timer,
        // the pipe geometry derived from the grid at trigger time, and the
        // pose Mario steps from. 'none' whenever the descent is not running.
        let exitPhase = 'none' // none | step | sink | pause
        let exitTimer = 0
        let exitPipeTop = 0, exitPipeCX = 0
        let exitFromX = 0, exitFromY = 0

        const spawnMario = (big) => ({
            x: 40, y: (13 * TILE) - (big ? 28 : 16), w: 12, h: big ? 28 : 16,
            vx: 0, vy: 0, onGround: false, big: !!big,
            facing: 1, skid: false, invuln: 0, anim: 0, dead: false, jumpPressed: false,
            stompChain: 0, fire: false, star: 0,
        })

        // #12890: the room's bed — the house MUSIC table rides the sibling's
        // way (never a transcription): underground levels the minor bed, the
        // rest the overworld's. startMusic no-ops when the same bed already
        // plays, and resets the step when a different one starts.
        const levelBed = () => audioController.startMusic(level.bg === 'under' ? 'underground' : 'overworld')

        const loadLevel = (idx, fresh = false) => {
            levelIndex = idx
            level = LEVELS[idx]
            if (fresh) {
                // #12861 the cart's death rule: a death (or a game over)
                // restarts the level PRISTINE — the grid is restored from the
                // snapshot (spent QUESTIONs/BRICKs come back) and spent star
                // slots reopen. Score and coins carry across a death; they
                // reset only on game over, through resetGame.
                level.grid = level.pristine.map(row => row.slice())
                starTaken.clear()
            }
            const keepBig = !fresh && mario ? mario.big : false
            const keepFire = mario ? keepBig && mario.fire : false
            mario = spawnMario(keepBig)
            mario.fire = keepFire
            cameraX = 0
            timer = 400; timerAcc = 0
            enemies = (level.enemies || []).map(e => ({
                type: e.type,
                x: e.c * TILE, y: (13 * TILE) - (e.type === 'koopa' ? 24 : 16),
                w: 14, h: e.type === 'koopa' ? 24 : 16,
                vx: e.vx || -0.6, vy: 0, alive: true, shell: false, still: false, anim: 0, squash: 0, flip: false,
                // #10428: the red flag — only the island Koopa carries it;
                // reds turn at ledges, greens and shells walk off.
                red: !!e.red,
            }))
            // Piranha plants (#10383): spawn derived from the grid — scan the
            // spawn column for the pipe top so moving a pipe can never desync
            // a plant. The mouth is two tiles wide; the 12px plant rides
            // centred in it, h=0 (home) until its timer says otherwise.
            for (const p of level.plants || []) {
                let r = 0
                while (r < ROWS && level.grid[r][p.c] !== PIPE) r++
                const pipeTop = r * TILE
                enemies.push({
                    type: 'plant', x: p.c * TILE + (TILE * 2 - PLANT_W) / 2, y: pipeTop,
                    w: PLANT_W, h: 0, pipeTop, pipeL: p.c * TILE, pipeR: (p.c + 2) * TILE,
                    t: 0, delay: p.delay, alive: true, flip: false, squash: 0,
                })
            }
            // #10428: the lifts rebuild from the level def each load — the
            // left one starts waiting at the top, the right one at the bottom,
            // so the first approach reads as the cart's counter-phase cadence.
            // Top 80: big Mario (h 28) on it has his head at 52, clear of the
            // row-2 ceiling bricks (32-48). Bottom 200: 8px above the ground
            // surface, so boarding from the island is a small hop, not a leap.
            lifts = (level.lifts || []).map(l => ({
                x: l.c * TILE, y: l.dir > 0 ? 80 : 200, w: 32, h: 8,
                dir: l.dir, top: 80, bottom: 200, speed: 0.75,
            }))
            coinsArr = (level.coinArcs || []).map(cc => ({
                x: cc.c * TILE + 4, y: cc.r * TILE + 4, w: 8, h: 8, taken: false, anim: Math.random() * 6,
            }))
            shrooms = []
            flowers = []
            stars = []
            fireballs = []
            fireCooldown = 0
            firePressed = false
            particles = []
            popups = []
            state = 'play'
            levelBed()   // #12890: the room's bed — 1-1 overworld, 1-2 underground
        }

        const resetGame = () => {
            score = 0; coins = 0; lives = 3
            mario = spawnMario(false)
            loadLevel(0, true)   // #12861: a fresh game is a pristine 1-1
        }

        // ---- resize ----
        const resize = () => {
            if (!canvas || !containerRef.current) return
            const { width, height } = containerRef.current.getBoundingClientRect()
            const dpr = window.devicePixelRatio || 1
            canvas.width = width * dpr
            canvas.height = height * dpr
            canvas.style.width = `${width}px`
            canvas.style.height = `${height}px`
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            viewWidth = width
            viewHeight = height
            ctx.imageSmoothingEnabled = false
        }
        window.addEventListener('resize', resize)
        resize()

        // ---- input handlers ----
        const handleKeyDown = (e) => {
            // On the ORIGINAL build, '?' returns to the Options menu (main Mario title).
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                navigateRef.current('/mario?menu=1')
                return
            }
            if (pausedRef.current) return

            if (state === 'attract' || state === 'gameover' || state === 'win') {
                resetGame()
                audioController.init()
                e.preventDefault()
                return
            }

            const c = e.code
            if (c === 'ArrowLeft' || c === 'KeyA') keys.left = true
            else if (c === 'ArrowRight' || c === 'KeyD') keys.right = true
            else if (c === 'ArrowUp' || c === 'ShiftLeft' || c === 'ShiftRight' || c === 'KeyX') {
                // #10349: the cart's B button runs AND throws — one press edge
                // feeds both (firePressed is consumed by the fireball gate).
                if (!runLatch) { runLatch = true; firePressed = true }
                keys.run = true
            }
            else if (c === 'ArrowDown' || c === 'KeyS') keys.down = true
            else if (c === 'Space' || c === 'KeyZ' || c === 'ArrowUp') { keys.jump = true; if (!jumpLatch) { jumpLatch = true; mario && (mario.jumpPressed = true) } }

            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(c)) e.preventDefault()
        }
        const handleKeyUp = (e) => {
            const c = e.code
            if (c === 'ArrowLeft' || c === 'KeyA') keys.left = false
            else if (c === 'ArrowRight' || c === 'KeyD') keys.right = false
            else if (c === 'ArrowUp' || c === 'ShiftLeft' || c === 'ShiftRight' || c === 'KeyX') { keys.run = false; runLatch = false }
            else if (c === 'ArrowDown' || c === 'KeyS') keys.down = false
            else if (c === 'Space' || c === 'KeyZ' || c === 'ArrowUp') { keys.jump = false; jumpLatch = false }
        }
        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('keyup', handleKeyUp)

        // ---- helpers ----
        const solidAt = (c, r) => {
            if (r < 0 || r >= ROWS || c < 0 || c >= level.cols) return false
            return SOLID_SET.has(level.grid[r][c])
        }
        const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

        const addScore = (n, x, y, label) => {
            score += n
            if (label) popups.push({ x, y, life: 40, text: label })
        }

        const breakBrick = (c, r) => {
            level.grid[r][c] = EMPTY
            for (let i = 0; i < 4; i++) {
                particles.push({
                    x: c * TILE + 4 + (i % 2) * 6, y: r * TILE + 4 + Math.floor(i / 2) * 6,
                    vx: (i % 2 ? 1.5 : -1.5), vy: -3 - Math.random() * 2, life: 40, color: C.brick,
                })
            }
            audioController.playNoise(0.12, 0.25)
        }

        const bumpBlock = (c, r) => {
            const t = level.grid[r][c]
            if (t === QUESTION) {
                // #10349 item table follows the cart: flower slots give a flower
                // to a big Mario and a mushroom to a small one (the original's
                // rule — a flower block doubles as the small-Mario mushroom).
                const flower = (level.id === '1-1' && ((c === 22 && r === 5) || c === 78)) ||
                    (level.id === '1-2' && (c === 18 || c === 104))
                const shroom = (level.id === '1-1' && c === 21) || (level.id === '1-2' && c === 134)
                level.grid[r][c] = USED
                if (flower && !mario.big) {
                    shrooms.push({ x: c * TILE + 2, y: r * TILE, w: 12, h: 14, vx: 0.8, vy: 0, emerging: 14 })
                    audioController.playSweep(300, 900, 0.4, 'square', 0.12)
                } else if (flower) {
                    flowers.push({ x: c * TILE + 2, y: r * TILE, w: 12, h: 14, emerging: 14 })
                    audioController.playSweep(400, 1100, 0.4, 'square', 0.12)
                } else if (shroom) {
                    shrooms.push({ x: c * TILE + 2, y: r * TILE, w: 12, h: 14, vx: 0.8, vy: 0, emerging: 14 })
                    audioController.playSweep(300, 900, 0.4, 'square', 0.12)
                } else {
                    coins++; addScore(200, c * TILE, r * TILE - 8, '200')
                    audioController.playTone(988, 0.06, 'square', 0.12)
                    setTimeout(() => audioController.playTone(1319, 0.12, 'square', 0.12), 70)
                }
            } else if (t === BRICK) {
                // #10394 star slots: the cart hides one brick per level. The
                // star pops out and the brick stays — the cart's item-brick
                // rule — and a spent slot is a plain brick from then on.
                const starSlot = (level.id === '1-1' && c === 20 && r === 9) ||
                    (level.id === '1-2' && c === 17 && r === 9)
                if (starSlot && !starTaken.has(`${level.id}:${c}:${r}`)) {
                    starTaken.add(`${level.id}:${c}:${r}`)
                    // walks away from whoever bumped it, mushroom-style
                    const away = (mario.x + mario.w / 2) < (c * TILE + 2 + STAR_W / 2)
                    stars.push({ x: c * TILE + 2, y: r * TILE, w: STAR_W, h: STAR_H, emerging: STAR_H, vy: 0, vx: away ? STAR_WALK : -STAR_WALK, taken: false })
                    audioController.playSweep(500, 1400, 0.4, 'square', 0.13)
                } else if (mario.big) breakBrick(c, r)
                else audioController.playTone(180, 0.05, 'square', 0.1)
            } else {
                audioController.playTone(140, 0.04, 'square', 0.08)
            }
        }

        const grow = () => {
            if (mario.big) return
            mario.big = true
            mario.h = 28
            mario.y -= 12
            mario.invuln = 0
            audioController.playSweep(400, 1000, 0.5, 'square', 0.14)
            addScore(1000, mario.x, mario.y - 10, '')
        }

        // #10349: the cart's flower rule — a small Mario takes a flower and gets
        // the mushroom instead; a big one becomes Fire Mario; already-fire gets
        // points only.
        const takeFlower = () => {
            if (!mario.big) { grow(); return }
            if (mario.fire) { addScore(1000, mario.x, mario.y - 10, ''); return }
            mario.fire = true
            audioController.playSweep(500, 1300, 0.5, 'square', 0.14)
            addScore(1000, mario.x, mario.y - 10, '')
        }

        // #10394: the cart's window — 600 ticks of enemy immunity with its
        // own bed (#12890): the house `star` bed replaces the room's for the
        // window; death and clear stop the music outright, and expiry hands
        // the room's bed back on the play path below.
        const takeStar = () => {
            mario.star = STAR_TICKS
            addScore(1000, mario.x, mario.y - 10, '')
            audioController.startMusic('star')
        }

        const hurt = () => {
            if (mario.invuln > 0) return
            if (mario.fire) {
                // the cart's chain: fire takes a hit straight to small
                mario.fire = false; mario.big = false; mario.h = 16; mario.y += 12; mario.invuln = 90
                audioController.playSweep(600, 200, 0.4, 'sawtooth', 0.16)
            } else if (mario.big) {
                mario.big = false; mario.h = 16; mario.y += 12; mario.invuln = 90
                audioController.playSweep(600, 200, 0.4, 'sawtooth', 0.16)
            } else {
                die()
            }
        }

        // #9811: the cart's stomp-chain pitch — consecutive air stomps rise a
        // semitone each (capped at 8 steps for the sound); collideY resets the
        // chain on every landing. #12931: sound only — the PRICE is chainScore's.
        const stompSound = (base) => {
            const step = Math.min(mario.stompChain, 8)
            audioController.playTone(base * Math.pow(2, (step - 1) / 12), 0.08, 'square', 0.14)
        }

        // #12931: the 1-UP reward — the jingle always, the life only below 9.
        const extraLife = () => {
            const notes = [523, 659, 784, 1047, 1319]
            notes.forEach((f, i) => {
                const last = i === notes.length - 1
                audioController.playTone(f, last ? 0.14 : 0.055, 'square', 0.12, i * 0.055)
            })
            if (lives < 9) lives++
        }

        // #12931: the cart's stomp-chain price. Consecutive kills without a
        // landing climb the cabinet's table (STOMP_POINTS); the 10th of a chain
        // pays a 1UP. Landing resets (collideY); deaths and warps reset too —
        // spawnMario carries stompChain: 0. Chain partners: goomba stomps,
        // koopa stomp → shell, airborne fireball kills. Grounded fireball kills,
        // shell kicks, shell wipes, plant and star kills stay flat (sibling law,
        // #9893). Call BEFORE stompSound: the pitch reads the fresh count.
        const chainScore = (e) => {
            const pts = STOMP_POINTS[Math.min(mario.stompChain, STOMP_POINTS.length - 1)]
            mario.stompChain++
            addScore(pts, e.x, e.y - 8, String(pts))
            if (mario.stompChain % 10 === 0) extraLife()
        }

        const die = () => {
            if (state === 'dying') return
            state = 'dying'
            transitionTimer = 120
            mario.vy = -7; mario.vx = 0
            audioController.stopMusic()   // #12890: the bed dies with Mario
            audioController.playSweep(700, 80, 0.9, 'square', 0.18)
        }

        const levelClear = () => {
            if (state !== 'play') return
            state = 'levelclear'
            transitionTimer = 150
            addScore(Math.floor(timer) * 10, mario.x, mario.y - 10, '')
            audioController.stopMusic()   // #12890: the clear jingle rides silence
            audioController.playSweep(523, 1047, 0.9, 'square', 0.16)
        }

        // ---- the pipe descent (#10405) ----------------------------------
        // The cart's 1-2 ends the way it always has: the exit pipe is the
        // door, not a tripwire. Contact starts a four-beat script (the
        // descend branch of update()): hop onto the lip, sink below it,
        // hang, load the coda. The pipe geometry is derived from the grid at
        // trigger time — the same derivation the plants use — so moving the
        // pipe can never desync the descent.
        const beginDescend = () => {
            state = 'descend'
            exitPhase = 'step'
            exitTimer = 0
            const c = level.exitCol
            let r = 0
            while (r < ROWS && level.grid[r][c] !== PIPE) r++
            exitPipeTop = r * TILE
            exitPipeCX = (c + 1) * TILE      // centre of the two-wide mouth
            exitFromX = mario.x
            exitFromY = mario.y
            mario.vx = 0; mario.vy = 0
            mario.facing = 1
            mario.skid = false   // #12959: the brake never rides the descent
            mario.onGround = false
            // the descent's cue: one low sweep — the era's enter-pipe
            // stand-in (no assets; AudioController only)
            audioController.stopMusic()   // #12890: the bed steps aside for the descent
            audioController.playSweep(392, 98, 0.4, 'square', 0.14)
        }

        // The pipe-dweller slides home as Mario steps onto its lip. The
        // descend branch freezes every enemy, so this is the only plant
        // motion the descent allows — and it only ever hides one.
        const retractExitPlant = () => {
            for (const e of enemies) {
                if (e.type !== 'plant' || e.pipeL !== level.exitCol * TILE) continue
                if (e.h > 0) {
                    e.h = Math.max(0, e.h - 2)
                    e.out = e.h / PLANT_H
                    e.y = e.pipeTop - e.h
                }
            }
        }

        // The coda load: the pipe lands on the surface. levelIndex stays 1,
        // so the flag's clear still runs the end-of-level branch into the
        // win screen, and a death here still restarts the whole of 1-2 —
        // no checkpoint, the cart's rule. Mario keeps his form and fire.
        const loadCoda = () => {
            level = CODA_2
            cameraX = 0
            const keepBig = mario ? mario.big : false
            const keepFire = mario ? keepBig && mario.fire : false
            mario = spawnMario(keepBig)
            mario.fire = keepFire
            enemies = []
            coinsArr = []
            shrooms = []
            flowers = []
            stars = []
            fireballs = []
            fireCooldown = 0
            firePressed = false
            particles = []
            popups = []
            lifts = []   // #10428: the coda has no lifts — the gap is behind
            exitPhase = 'none'
            state = 'play'
            levelBed()   // #12890: the coda is sky — the overworld bed returns
        }

        // ---- collision vs grid ----
        const collideX = () => {
            const top = Math.floor(mario.y / TILE)
            const bot = Math.floor((mario.y + mario.h - 1) / TILE)
            if (mario.vx > 0) {
                const c = Math.floor((mario.x + mario.w) / TILE)
                for (let r = top; r <= bot; r++) if (solidAt(c, r)) { mario.x = c * TILE - mario.w; mario.vx = 0; break }
            } else if (mario.vx < 0) {
                const c = Math.floor(mario.x / TILE)
                for (let r = top; r <= bot; r++) if (solidAt(c, r)) { mario.x = (c + 1) * TILE; mario.vx = 0; break }
            }
            if (mario.x < 0) { mario.x = 0; mario.vx = 0 }
        }
        // #11061 (ART.md Rule 2): the hero's settle. Nothing trailed, swayed or
        // settled after the motion ended — distinct poses shipped in #9741 but
        // the motion still started and stopped dead. Dust now kicks off the heels
        // while running and puffs out on hard landings, riding the brick-debris
        // particle list: 2px cloud-white squares that slide, drop and fade over
        // ~12 ticks. Visual only — the particle list never touches physics.
        const dust = (x, y, vx, vy, life = 12) =>
            particles.push({ x, y, vx, vy, life, color: C.cloud, sz: 2 })
        const landingDust = () => {
            dust(mario.x - 1, mario.y + mario.h - 2, -1.1, -0.9)
            dust(mario.x + mario.w - 1, mario.y + mario.h - 2, 1.1, -0.9)
            dust(mario.x + mario.w / 2, mario.y + mario.h - 1, 0, -1.2)
        }
        const collideY = () => {
            const left = Math.floor(mario.x / TILE)
            const right = Math.floor((mario.x + mario.w - 1) / TILE)
            if (mario.vy > 0) {
                const r = Math.floor((mario.y + mario.h) / TILE)
                for (let c = left; c <= right; c++) if (solidAt(c, r)) {
                    // #11061: a hard fall settles with a dust puff at the feet
                    if (mario.vy > 2.2 && !mario.onGround) landingDust()
                    mario.y = r * TILE - mario.h; mario.vy = 0; mario.onGround = true; mario.stompChain = 0; break
                }
            } else if (mario.vy < 0) {
                const r = Math.floor(mario.y / TILE)
                for (let c = left; c <= right; c++) if (solidAt(c, r)) {
                    mario.y = (r + 1) * TILE; mario.vy = 0; bumpBlock(c, r); break
                }
            }
        }

        // ---- enemy tile collision ----
        const enemyCollide = (e) => {
            // gravity
            e.vy = Math.min(e.vy + GRAVITY, MAX_FALL)
            e.y += e.vy
            let r = Math.floor((e.y + e.h) / TILE)
            let cl = Math.floor(e.x / TILE), cr = Math.floor((e.x + e.w - 1) / TILE)
            for (let c = cl; c <= cr; c++) if (solidAt(c, r)) { e.y = r * TILE - e.h; e.vy = 0; break }
            // horizontal
            e.x += e.vx
            const mid = Math.floor((e.y + e.h / 2) / TILE)
            if (e.vx > 0) { const c = Math.floor((e.x + e.w) / TILE); if (solidAt(c, mid)) { e.x = c * TILE - e.w; e.vx *= -1 } }
            else if (e.vx < 0) { const c = Math.floor(e.x / TILE); if (solidAt(c, mid)) { e.x = (c + 1) * TILE; e.vx *= -1 } }
            // #10428: the cart's ledge rule — a red Koopa turns at the edge of
            // its platform instead of walking off. Greens and kicked shells
            // keep the old behavior (they fall). Only checked while grounded
            // (vy === 0 after the snap above), so nothing flips mid-air.
            if (e.red && !e.shell && e.vy === 0) {
                const aheadC = e.vx > 0 ? Math.floor((e.x + e.w + 1) / TILE) : Math.floor((e.x - 1) / TILE)
                const belowR = Math.floor((e.y + e.h + 1) / TILE)
                if (!solidAt(aheadC, belowR)) e.vx *= -1
            }
            if (e.x < 0) { e.x = 0; e.vx *= -1 }
        }

        // ---- piranha plant motion + the cart's gate (#10383) ----
        // No gravity, no walking: it rides its pipe. `out` is 0..1 and drives
        // both the drawn sprite (clipped at the pipe lip) and the hitbox
        // height, so a fully retracted plant has h=0 and cannot touch
        // anything standing on the pipe. The gate is the cart's fairness
        // rule: the pipe holds the plant while Mario stands on or beside it —
        // the rise freezes if he arrives mid-climb, and a plant already out
        // keeps its cycle (the hitbox is honest either way).
        const plantNearMario = (e) => {
            if (mario.x + mario.w <= e.pipeL - TILE || mario.x >= e.pipeR + TILE) return false
            return mario.y + mario.h > e.pipeTop - 20 && mario.y < e.pipeTop + 20
        }
        const plantTick = (e) => {
            e.t++
            const cyc = (e.t + e.delay) % PLANT_CYCLE
            if (cyc < PLANT_RISE && plantNearMario(e)) { e.t--; return }
            let f = 0
            if (cyc < PLANT_RISE) f = cyc / PLANT_RISE
            else if (cyc < PLANT_RISE + PLANT_OUT) f = 1
            else if (cyc < PLANT_RISE + PLANT_OUT + PLANT_SINK) f = 1 - (cyc - PLANT_RISE - PLANT_OUT) / PLANT_SINK
            e.out = f
            e.h = Math.round(PLANT_H * f)
            e.y = e.pipeTop - e.h
        }

        // ---- UPDATE ----
        const update = () => {
            tick++
            if (state === 'attract' || state === 'gameover' || state === 'win') return

            if (state === 'dying') {
                // #9741: a short freeze on the death pose before the pop reads
                // the hit; the tumble then plays while mario falls out of frame.
                if (transitionTimer > 108) { transitionTimer--; return }
                mario.vy = Math.min(mario.vy + 0.4, 10)
                mario.y += mario.vy
                transitionTimer--
                if (transitionTimer <= 0) {
                    lives--
                    // #12861: the cart restarts the level pristine — blocks
                    // back, star slots open, Mario small again.
                    if (lives > 0) loadLevel(levelIndex, true)
                    else state = 'gameover'
                }
                return
            }

            if (state === 'levelclear') {
                transitionTimer--
                if (transitionTimer <= 0) {
                    if (levelIndex < LEVELS.length - 1) loadLevel(levelIndex + 1)
                    else state = 'win'
                }
                return
            }

            // #10405: the pipe descent. The world holds still — timer,
            // enemies, plants, coins all freeze — while the script runs:
            // hop onto the lip, sink below it, hang, load the coda. The
            // pipe-lip clip in draw() is what hides Mario under the rim.
            if (state === 'descend') {
                exitTimer++
                if (exitPhase === 'step') {
                    const t = Math.min(exitTimer / STEP_TICKS, 1)
                    mario.x = exitFromX + (exitPipeCX - mario.w / 2 - exitFromX) * t
                    mario.y = exitFromY + (exitPipeTop - mario.h - exitFromY) * t - Math.sin(t * Math.PI) * STEP_ARC
                    retractExitPlant()
                    if (t >= 1) { exitPhase = 'sink'; exitTimer = 0 }
                } else if (exitPhase === 'sink') {
                    mario.y += SINK_SPEED
                    retractExitPlant()
                    if (mario.y >= SINK_BOTTOM) { exitPhase = 'pause'; exitTimer = 0 }
                } else if (exitPhase === 'pause') {
                    if (exitTimer >= SINK_PAUSE) loadCoda()
                }
                // particles / popups ride out the transition
                for (const p of particles) { p.vy += 0.3; p.x += p.vx; p.y += p.vy; p.life-- }
                particles = particles.filter(p => p.life > 0)
                for (const p of popups) { p.y -= 0.6; p.life-- }
                popups = popups.filter(p => p.life > 0)
                const target = mario.x - VIEW_W * 0.42
                cameraX = Math.max(0, Math.min(target, level.cols * TILE - VIEW_W))
                return
            }

            // timer
            timerAcc++
            if (timerAcc >= 24) { timerAcc = 0; timer--; if (timer <= 0) die() }

            // ---- Lifts (#10428) ----
            // Each lift travels its 120px span at 0.75 px/tick and wraps at
            // the ends — the cart's endless cadence, both periods equal.
            // Riding is checked first (feet on the lip, x-overlap, not
            // rising); the rider then takes the lift's exact displacement,
            // which carries him through a wrap jump too. The landing snap
            // after collideY() re-glues him every tick, so a descending lift
            // never outruns gravity (0.75 < the snap band) and an ascending
            // one never leaves him floating.
            for (const l of lifts) {
                const riding = mario.vy >= 0 &&
                    mario.x + mario.w > l.x && mario.x < l.x + l.w &&
                    Math.abs(mario.y + mario.h - l.y) <= 2
                const oy = l.y
                let ny = l.y + l.dir * l.speed
                if (l.dir > 0 && ny >= l.bottom) ny = l.top
                else if (l.dir < 0 && ny <= l.top) ny = l.bottom
                l.y = ny
                if (riding) mario.y += ny - oy
            }

            // ---- Mario horizontal ----
            // #12959 the skid: turning at speed (above SKID_MIN — over the
            // walk cap, so a walk turn stays the instant flip it always was)
            // latches a brake. Facing flips on the press, as the cart's; the
            // slide is what was missing — the brake decays vx faster than
            // friction's coast, holds the skid pose and the one-shot skid
            // sound until vx crosses zero or the input changes, then the new
            // direction accelerates away. Airborne, released or re-pressed,
            // the latch drops straight back to normal control.
            const accel = keys.run ? RUN_ACCEL : WALK_ACCEL
            const maxSpd = keys.run ? RUN_MAX : WALK_MAX
            const skidding = mario.skid && mario.onGround && Math.abs(mario.vx) > 0.05 &&
                ((keys.left && mario.vx > 0) || (keys.right && mario.vx < 0))
            if (skidding) {
                mario.vx *= SKID_DECEL
            } else {
                mario.skid = false
                if (keys.left) { mario.vx -= accel; mario.facing = -1 }
                else if (keys.right) { mario.vx += accel; mario.facing = 1 }
                else { mario.vx *= FRICTION; if (Math.abs(mario.vx) < 0.05) mario.vx = 0 }
                if (mario.onGround && Math.abs(mario.vx) > SKID_MIN &&
                    ((keys.left && mario.vx > 0) || (keys.right && mario.vx < 0))) {
                    mario.skid = true
                    audioController.playSweep(1200, 500, 0.09, 'square', 0.12)
                }
            }
            mario.vx = Math.max(-maxSpd, Math.min(maxSpd, mario.vx))

            // ---- Jump ----
            if (mario.jumpPressed && mario.onGround) {
                mario.vy = JUMP_VEL - Math.abs(mario.vx) * 0.18
                mario.onGround = false
                audioController.playSweep(300, 700, 0.18, 'square', 0.12)
            }
            mario.jumpPressed = false

            // gravity (variable height)
            const g = (keys.jump && mario.vy < 0) ? GRAVITY_HOLD : GRAVITY
            mario.vy = Math.min(mario.vy + g, MAX_FALL)

            // integrate + collide
            mario.onGround = false
            mario.x += mario.vx; collideX()
            mario.y += mario.vy; collideY()

            // #10428: landing on a lift — one-way platform: only a fall (or
            // rest) lands on it, a rising jump passes through from below.
            // The band (h + vy + 1) is wider than MAX_FALL, so nothing
            // tunnels at top speed. Landing resets the stomp chain, as the
            // grid snap does.
            for (const l of lifts) {
                if (mario.vy >= 0 &&
                    mario.x + mario.w > l.x && mario.x < l.x + l.w &&
                    mario.y + mario.h >= l.y && mario.y + mario.h <= l.y + l.h + mario.vy + 1) {
                    mario.y = l.y - mario.h
                    mario.vy = 0
                    mario.onGround = true
                    mario.stompChain = 0
                }
            }

            // fall in pit
            if (mario.y > VIEW_H + 40) { die(); return }

            // level bounds (left wall)
            if (mario.x < 0) mario.x = 0

            if (Math.abs(mario.vx) > 0.3 && mario.onGround) mario.anim += Math.abs(mario.vx)
            // #11061: heel dust while running — the trail that settles after the
            // motion ends; one puff every 9 ticks, behind the trailing heel
            if (mario.onGround && Math.abs(mario.vx) > 0.4 && tick % 9 === 0) {
                dust(mario.x + mario.w / 2 - mario.facing * 5, mario.y + mario.h - 2, -mario.facing * 0.5, -0.4, 10)
            }

            if (mario.invuln > 0) mario.invuln--

            // ---- Coins ----
            for (const co of coinsArr) {
                if (co.taken) continue
                co.anim += 0.2
                if (overlap(mario, co)) {
                    co.taken = true; coins++; addScore(200, co.x, co.y - 6, '200')
                    audioController.playTone(988, 0.05, 'square', 0.12)
                    setTimeout(() => audioController.playTone(1319, 0.1, 'square', 0.12), 60)
                    if (coins % 100 === 0) extraLife()
                }
            }

            // ---- Mushrooms ----
            for (const s of shrooms) {
                if (s.emerging > 0) { s.emerging--; s.y -= 1; continue }
                s.vy = Math.min(s.vy + GRAVITY, MAX_FALL)
                s.y += s.vy
                let r = Math.floor((s.y + s.h) / TILE)
                let cl = Math.floor(s.x / TILE), cr = Math.floor((s.x + s.w - 1) / TILE)
                for (let c = cl; c <= cr; c++) if (solidAt(c, r)) { s.y = r * TILE - s.h; s.vy = 0; break }
                s.x += s.vx
                const mid = Math.floor((s.y + s.h / 2) / TILE)
                if (s.vx > 0) { const c = Math.floor((s.x + s.w) / TILE); if (solidAt(c, mid)) { s.x = c * TILE - s.w; s.vx *= -1 } }
                else { const c = Math.floor(s.x / TILE); if (solidAt(c, mid)) { s.x = (c + 1) * TILE; s.vx *= -1 } }
                if (overlap(mario, s)) { s.taken = true; grow() }
            }
            shrooms = shrooms.filter(s => !s.taken && s.y < VIEW_H + 40)

            // ---- Fire flowers + fireballs (#10349) ----
            // The flower sits where it sprouted (the cart's flower does not
            // walk, unlike the mushroom); the fireball gate mirrors the cart's
            // B-button rules: two in flight, a short cooldown between throws.
            for (const fl of flowers) {
                if (fl.emerging > 0) { fl.emerging--; fl.y -= 1; continue }
                if (overlap(mario, fl)) { fl.taken = true; takeFlower() }
            }
            flowers = flowers.filter(fl => !fl.taken)
            if (fireCooldown > 0) fireCooldown--
            if (mario.fire && firePressed && fireCooldown <= 0 && fireballs.length < 2) {
                fireballs.push({
                    x: mario.x + (mario.facing > 0 ? mario.w : -6), y: mario.y + 6,
                    w: 6, h: 6, vx: 4 * mario.facing, vy: 0, dead: false,
                })
                fireCooldown = 16
                audioController.playSweep(900, 250, 0.08, 'square', 0.1)
            }
            firePressed = false
            for (const f of fireballs) {
                f.vy = Math.min(f.vy + 0.4, 6)
                f.y += f.vy
                f.x += f.vx
                const fr = Math.floor((f.y + f.h) / TILE)
                const fc0 = Math.floor(f.x / TILE), fc1 = Math.floor((f.x + f.w - 1) / TILE)
                if (f.vy >= 0 && (solidAt(fc0, fr) || solidAt(fc1, fr))) { f.y = fr * TILE - f.h; f.vy = -3.6 }
                const mid = Math.floor((f.y + f.h / 2) / TILE)
                if (f.vx > 0 ? solidAt(Math.floor((f.x + f.w) / TILE), mid) : solidAt(Math.floor(f.x / TILE), mid)) f.dead = true
                for (const e of enemies) {
                    if (!e.alive || e.flip || e.squash) continue
                    if (overlap(f, e)) {
                        if (e.type === 'plant') {
                            // Fire is the cart's kill: the plant goes for good —
                            // the pipe keeps it, but the charge took it. A
                            // retracted plant (h=0) cannot be hit, and fireballs
                            // die on the pipe wall below the lip, so a plant on
                            // a tall pipe is only burnable from above it.
                            if (e.h <= 0) continue
                            e.alive = false; f.dead = true
                            addScore(200, e.x, e.pipeTop - 26, '200')
                            audioController.playSweep(520, 130, 0.2, 'sawtooth', 0.13)
                            break
                        }
                        e.flip = true; e.vy = -6; f.dead = true
                        // #12931: an airborne fireball kill chains like a stomp
                        // (sibling law, #9893); a grounded thrower pays flat 200
                        // — the chain is the air game.
                        if (!mario.onGround) chainScore(e)
                        else addScore(200, e.x, e.y - 8, '200')
                        audioController.playNoise(0.1, 0.18)
                        break
                    }
                }
                if (f.y > VIEW_H + 20 || f.x < cameraX - 24 || f.x > cameraX + VIEW_W + 24) f.dead = true
            }
            fireballs = fireballs.filter(f => !f.dead)

            // ---- Starman (#10394) ----
            // The window ticks down here, and with it the star bed: when it
            // runs out the room's own bed returns (#12890, the sibling's
            // seam). Death and clear stop the music outright, so nothing
            // outlives the window.
            if (mario.star > 0 && --mario.star === 0) levelBed()
            for (const st of stars) {
                if (st.emerging > 0) { st.emerging--; st.y -= 1; continue }
                st.vy = Math.min(st.vy + STAR_GRAV, 7)
                st.y += st.vy
                const r = Math.floor((st.y + st.h) / TILE)
                const cl = Math.floor(st.x / TILE), cr = Math.floor((st.x + st.w - 1) / TILE)
                for (let c = cl; c <= cr; c++) if (solidAt(c, r)) {
                    st.y = r * TILE - st.h
                    // hop only on ground-level solids: a star landing on a
                    // brick row walks off its edge instead of bouncing into
                    // the cluster's pocket (rows 5+9 wall it in up there)
                    st.vy = r >= 10 ? STAR_HOP : 0
                    break
                }
                st.x += st.vx
                const mid = Math.floor((st.y + st.h / 2) / TILE)
                if (st.vx > 0) { const c = Math.floor((st.x + st.w) / TILE); if (solidAt(c, mid)) { st.x = c * TILE - st.w; st.vx *= -1 } }
                else { const c = Math.floor(st.x / TILE); if (solidAt(c, mid)) { st.x = (c + 1) * TILE; st.vx *= -1 } }
                if (st.x < 0) { st.x = 0; st.vx = Math.abs(st.vx) }
                if (overlap(mario, st)) { st.taken = true; takeStar() }
            }
            stars = stars.filter(st => !st.taken && st.y < VIEW_H + 40)

            // ---- Enemies ----
            for (const e of enemies) {
                if (!e.alive) continue
                if (e.flip) { e.vy += 0.5; e.y += e.vy; if (e.y > VIEW_H + 30) e.alive = false; continue }
                if (e.squash > 0) { e.squash--; if (e.squash <= 0) e.alive = false; continue }
                if (e.type === 'plant') {
                    // activate only when near camera
                    if (e.x > cameraX + VIEW_W + 16) continue
                    plantTick(e)
                    // never stompable: any contact with the emerged part hurts
                    // (the h>0 guard keeps a retracted plant from touching
                    // anything at all — the hitbox is the emerged part)
                    if (e.h > 0 && overlap(mario, e)) {
                        if (mario.star > 0) {
                            // #10394: the plant rule's second half — fire OR
                            // invincibility takes it, and it is gone for good.
                            e.alive = false
                            addScore(200, e.x, e.pipeTop - 26, '200')
                            audioController.playSweep(520, 130, 0.2, 'sawtooth', 0.13)
                        } else hurt()
                    }
                    continue
                }
                // activate only when near camera
                if (e.x > cameraX + VIEW_W + 16) continue
                e.anim++
                enemyCollide(e)
                if (e.y > VIEW_H + 30) { e.alive = false; continue }

                if (overlap(mario, e)) {
                    if (mario.star > 0) {
                        // #10394 the cart's star kill: contact flips any
                        // enemy — stomp or not — and the window goes on.
                        e.flip = true; e.vy = -6
                        addScore(e.shell ? 200 : 100, e.x, e.y - 8, e.shell ? '200' : '100')
                        audioController.playNoise(0.1, 0.18)
                        continue
                    }
                    const marioBottom = mario.y + mario.h
                    const stomping = mario.vy > 0 && marioBottom - e.y < 12
                    const kickDir = (mario.x + mario.w / 2 < e.x + e.w / 2) ? 4 : -4
                    if (e.type === 'goomba') {
                        if (stomping) {
                            e.squash = 24; e.vx = 0
                            mario.vy = keys.jump ? -6.5 : -4.5
                            chainScore(e)
                            stompSound(220)
                        } else hurt()
                    } else if (!e.shell) {
                        // walking koopa -> stomp into a shell
                        if (stomping) {
                            e.shell = true; e.still = true; e.vx = 0; e.h = 14; e.y += 10
                            mario.vy = keys.jump ? -6.5 : -4.5
                            chainScore(e)
                            stompSound(330)
                        } else hurt()
                    } else if (stomping) {
                        // land on a shell -> kick it
                        e.still = false; e.vx = kickDir; e.grace = 14
                        mario.vy = keys.jump ? -6.5 : -4.5
                        addScore(400, e.x, e.y - 8, '400')
                        audioController.playTone(500, 0.08, 'square', 0.14)
                    } else if (!e.still) {
                        // ran into a sliding shell
                        if (!(e.grace > 0)) hurt()
                    } else {
                        // bump a stationary shell -> send it sliding
                        e.still = false; e.vx = kickDir; e.grace = 14
                        addScore(400, e.x, e.y - 8, '400')
                        audioController.playTone(500, 0.08, 'square', 0.14)
                    }
                }
            }
            // moving shells wipe out other enemies
            for (const s of enemies) {
                if (!s.alive || !s.shell || s.still) continue
                if (s.grace > 0) s.grace--
                for (const o of enemies) {
                    if (o === s || !o.alive || o.flip || o.squash || o.shell || o.type === 'plant') continue
                    if (overlap(s, o)) {
                        o.flip = true; o.vy = -6; addScore(200, o.x, o.y - 8, '200')
                        audioController.playNoise(0.1, 0.18)
                    }
                }
            }
            enemies = enemies.filter(e => e.alive)

            // ---- particles / popups ----
            for (const p of particles) { p.vy += 0.3; p.x += p.vx; p.y += p.vy; p.life-- }
            particles = particles.filter(p => p.life > 0)
            for (const p of popups) { p.y -= 0.6; p.life-- }
            popups = popups.filter(p => p.life > 0)

            // ---- Level completion ----
            if (level.flagCol && mario.x + mario.w >= level.flagCol * TILE) {
                mario.x = level.flagCol * TILE - mario.w + 2
                levelClear()
            }
            // #10405: the exit pipe — the cart's moment. The old build
            // cleared 1-2 here with an invisible tripwire; now the pipe
            // itself is the door: contact starts the descent script.
            if (level.exitCol && mario.x + mario.w >= level.exitCol * TILE && mario.onGround) {
                beginDescend()
            }

            // ---- camera ----
            const target = mario.x - VIEW_W * 0.42
            cameraX = Math.max(0, Math.min(target, level.cols * TILE - VIEW_W))
        }

        // =================================================================
        // DRAWING
        // =================================================================
        const px = (x) => Math.round(x)

        // Pixel-font string: 5x7 glyphs on the world grid, so text shares the
        // tile art's pixel language (ART.md bar 1). Caps-only — input is
        // upper-cased. align: 'left' | 'center' | 'right' at anchor x.
        const drawText = (s, x, y, color, sc = 1, align = 'left') => {
            s = String(s).toUpperCase()
            const w = textWidth(s, sc)
            let x0 = Math.round(x)
            if (align === 'center') x0 = Math.round(x - w / 2)
            else if (align === 'right') x0 = Math.round(x - w)
            ctx.fillStyle = color
            for (let i = 0; i < s.length; i++) {
                const rows = GLYPHS[s[i]] || GLYPHS[' ']
                for (let r = 0; r < 7; r++) {
                    const bits = rows[r]
                    if (!bits) continue
                    for (let c = 0; c < 5; c++) {
                        if (bits & (0x10 >> c)) ctx.fillRect(x0 + (i * 6 + c) * sc, y + r * sc, sc, sc)
                    }
                }
            }
        }

        const drawTile = (t, x, y, c, r) => {
            if (t === GROUND) {
                ctx.fillStyle = C.ground; ctx.fillRect(x, y, TILE, TILE)
                ctx.fillStyle = C.groundLight
                ctx.fillRect(x, y, TILE, 3)                        // sunlit cap
                ctx.fillRect(x + 10, y + 5, 2, 1); ctx.fillRect(x + 1, y + 9, 2, 1)
                ctx.fillRect(x + 5, y + 13, 2, 1)                 // grain speckles
                ctx.fillStyle = C.groundDark
                ctx.fillRect(x, y + 7, TILE, 1); ctx.fillRect(x, y + 12, TILE, 1)
                ctx.fillRect(x, y + TILE - 1, TILE, 1)            // mortar courses
                const j = 8 + (c % 2) * 4                         // running-bond joints, staggered by column
                ctx.fillRect(x + j, y + 3, 1, 4); ctx.fillRect(x + ((j + 8) % 16), y + 8, 1, 4)
                ctx.fillRect(x + j, y + 13, 1, 2)
            } else if (t === BRICK) {
                ctx.fillStyle = C.brick; ctx.fillRect(x, y, TILE, TILE)
                ctx.fillStyle = C.brickLine
                for (const my of [0, 4, 8, 12, 15]) ctx.fillRect(x, y + my, TILE, 1)   // bed joints
                for (let k = 0; k < 4; k++) {                                            // staggered perpends
                    const jx = (k % 2) ? 0 : 4
                    const hgt = Math.min(3, 14 - 4 * k)
                    ctx.fillRect(x + jx, y + 4 * k + 1, 1, hgt)
                    ctx.fillRect(x + ((jx + 8) % 16), y + 4 * k + 1, 1, hgt)
                }
                ctx.fillStyle = C.groundLight                                           // sunlit head of each course
                for (const hy of [1, 5, 9, 13]) ctx.fillRect(x + 1, y + hy, TILE - 2, 1)
            } else if (t === QUESTION) {
                const bob = Math.sin(tick * 0.15) > 0 ? 0 : 1
                ctx.fillStyle = C.block; ctx.fillRect(x, y, TILE, TILE)
                ctx.fillStyle = C.blockDark
                ctx.fillRect(x, y, TILE, 1); ctx.fillRect(x, y + TILE - 1, TILE, 1)
                ctx.fillRect(x, y, 1, TILE); ctx.fillRect(x + TILE - 1, y, 1, TILE)
                // rivets
                ctx.fillRect(x + 2, y + 2, 1, 1); ctx.fillRect(x + 13, y + 2, 1, 1)
                ctx.fillRect(x + 2, y + 13, 1, 1); ctx.fillRect(x + 13, y + 13, 1, 1)
                drawText('?', x + 8, y + 4 + bob, C.blockLight, 1, 'center')
            } else if (t === USED) {
                ctx.fillStyle = C.used; ctx.fillRect(x, y, TILE, TILE)
                ctx.fillStyle = C.brickLine
                ctx.fillRect(x, y, TILE, 1); ctx.fillRect(x, y + TILE - 1, TILE, 1)
                ctx.fillRect(x, y, 1, TILE); ctx.fillRect(x + TILE - 1, y, 1, TILE)
            } else if (t === SOLID) {
                ctx.fillStyle = '#b06020'; ctx.fillRect(x, y, TILE, TILE)
                ctx.fillStyle = '#e8a058'; ctx.fillRect(x, y, TILE, 2); ctx.fillRect(x, y, 2, TILE)
                ctx.fillStyle = '#6a2800'; ctx.fillRect(x, y + TILE - 2, TILE, 2); ctx.fillRect(x + TILE - 2, y, 2, TILE)
            } else if (t === PIPE) {
                const up = level.grid[r - 1] && level.grid[r - 1][c] === PIPE
                const rightIsPipe = level.grid[r][c + 1] === PIPE
                if (!up) {
                    // pipe top (rim)
                    ctx.fillStyle = C.pipe; ctx.fillRect(x - (rightIsPipe ? 0 : 2), y, TILE + 2, 8)
                    ctx.fillStyle = C.pipeLight; ctx.fillRect(x - (rightIsPipe ? 0 : 2), y, TILE + 2, 2)
                    ctx.fillStyle = C.pipeDark; ctx.fillRect(x - (rightIsPipe ? 0 : 2), y + 6, TILE + 2, 2)
                    ctx.fillStyle = C.pipe; ctx.fillRect(x, y + 8, TILE, TILE - 8)
                    ctx.fillStyle = C.pipeLight; ctx.fillRect(x + 2, y + 8, 3, TILE - 8)
                    ctx.fillStyle = C.pipeDark; ctx.fillRect(x + TILE - 2, y + 8, 2, TILE - 8)
                } else {
                    ctx.fillStyle = C.pipe; ctx.fillRect(x, y, TILE, TILE)
                    ctx.fillStyle = C.pipeLight; ctx.fillRect(x + 2, y, 3, TILE)
                    ctx.fillStyle = C.pipeDark; ctx.fillRect(x + TILE - 2, y, 2, TILE)
                }
            }
        }

        // NES scenery silhouette: rounded lobes over a flat base on the 1px NES
        // grid — the era's scenery language (ART.md bar 1), drawn in code.
        // lobes: [cx, cy, r] in virtual px from the cluster's left edge, cy
        // measured up from the baseline; overlapping lobes keep the union
        // gap-free. Each contiguous run fills as ONE stepped polygon (body, then
        // an optional 2px top band) so adjacent columns never seam; x is rounded
        // so the silhouette stays crisp while it drifts.
        const drawLobes = (x, baseY, w, lobes, body, topColor) => {
            const rx = Math.round(x)
            const tops = []
            for (let px = 0; px < w; px++) {
                let top = 0
                for (const [cx, cy, r] of lobes) {
                    const dx = px + 0.5 - cx
                    if (dx * dx < r * r) {
                        const t = cy + Math.sqrt(r * r - dx * dx)
                        if (t > top) top = t
                    }
                }
                tops.push(top > 0 ? Math.max(1, Math.round(top)) : 0)
            }
            const run = (a, b) => {
                ctx.fillStyle = body
                ctx.beginPath()
                ctx.moveTo(rx + a, baseY)
                for (let i = a; i <= b; i++) {
                    ctx.lineTo(rx + i, baseY - tops[i])
                    ctx.lineTo(rx + i + 1, baseY - tops[i])
                }
                ctx.lineTo(rx + b + 1, baseY)
                ctx.closePath()
                ctx.fill()
                if (!topColor) return
                ctx.fillStyle = topColor
                ctx.beginPath()
                ctx.moveTo(rx + a, baseY - tops[a])
                for (let i = a; i <= b; i++) {
                    ctx.lineTo(rx + i, baseY - tops[i])
                    ctx.lineTo(rx + i + 1, baseY - tops[i])
                }
                for (let i = b; i >= a; i--) {
                    const band = Math.min(2, tops[i])
                    ctx.lineTo(rx + i + 1, baseY - tops[i] + band)
                    ctx.lineTo(rx + i, baseY - tops[i] + band)
                }
                ctx.closePath()
                ctx.fill()
            }
            let px = 0
            while (px < w) {
                if (!tops[px]) { px++; continue }
                const a = px
                while (px < w && tops[px]) px++
                run(a, px - 1)
            }
            // The contour is handed back so a face pass can detail the same
            // union drawLobes filled (#9807) — one source of truth for tops.
            return { rx, tops }
        }

        // Sky cloud: four overlapping lobes, tallest right of centre, flat base
        // — three tiles wide like the original's sky scenery.
        const CLOUD_LOBES = [[7, 4, 7], [20, 7, 9], [30, 8, 10], [42, 4, 6]]
        const drawCloud = (x, y) => drawLobes(x, y + 14, 48, CLOUD_LOBES, C.cloud)

        // Bush: three lobes, middle tallest, light-green top contour over the
        // dark body, seated on the ground line (decor draws behind the tiles).
        // #9807 gap 4: the original's bush sits on a darker base course where
        // it meets the ground — 2px of pipe-dark along the baseline, inside the
        // silhouette (the lobes' run is contiguous across the full 48px, so the
        // band never floats off a tapered edge).
        const BUSH_LOBES = [[8, 2, 8], [24, 5, 10], [40, 2, 8]]
        // #11674 art pass: the bush body was one flat #00a800 mass under its
        // 2px top band — a flat fill where ART.md bar 3 asks for texture. The
        // body now wears the bush's own stipple language: seeded leaf clumps
        // (2x1 and 1x2 light clusters, deterministic from the column/row hash)
        // seated inside the silhouette, denser under the sunlit contour and
        // thinning toward the base course. Same palette, same 1px/2px grammar.
        const drawBush = (x, y) => {
            const m = drawLobes(x, y + 16, 48, BUSH_LOBES, C.bush, C.bushLight)
            ctx.fillStyle = C.bushLight
            ctx.beginPath()
            for (let i = 0; i < m.tops.length; i++) {
                const t = m.tops[i]
                for (let h = 3; h <= t - 3; h += 4) {
                    const s = (i * 13 + h * 29) % 19
                    if (s < 5) ctx.rect(m.rx + i, y + 16 - h, 2, 1)
                    else if (s < 8) ctx.rect(m.rx + i, y + 16 - h, 1, 2)
                }
            }
            ctx.fill()
            ctx.fillStyle = C.pipeDark
            ctx.fillRect(Math.round(x), y + 14, 48, 2)
        }

        // Mid-ground depth layers (#7876 art pass): the sky was a single flat
        // plane — one scroll plane between sky and foreground. Two layers give
        // the frame depth in the shelf's own pixel language: a far hazy cloud
        // band at 0.2x camera, then hill mounds pinned to world columns at 0.55x
        // (the mid plane between the clouds' 0.4x and the ground's 1x), seated
        // on the ground line. Own lobe shapes; greens from the existing palette
        // (pipe-dark body, bush-green sunlit cap). Decor only, no gameplay change.
        const HILL_LOBES_BIG = [[20, 8, 16], [56, 14, 26], [92, 9, 15]]
        const HILL_LOBES_SMALL = [[12, 6, 11], [32, 9, 16], [50, 5, 9]]
        const FAR_LOBES = [[6, 3, 5], [13, 4, 6], [20, 3, 4]]
        // Mound chain, big/small alternating; the last column stays on screen
        // until the camera has moved 107*16/0.55 px — past the level's right edge.
        const HILLS = [[2, 0], [9, 1], [16, 0], [23, 1], [30, 0], [37, 1], [44, 0], [51, 1], [58, 0], [65, 1], [72, 0], [79, 1], [86, 0], [93, 1], [100, 0], [107, 1]]

        // Ridge/dot face (#9807 gap 4): the original's mounds wear a contour
        // ridge and a stippled face; ours were flat unions. The face reuses the
        // cap's green on the dark body — the same inversion the original runs
        // dark-on-light: a 2px ridge traces the contour 3px under the sunlit
        // band, and 1px dots sit in fixed horizontal rows (4px apart, staggered
        // 2px per row into a diamond lattice — the tile-stipple order the era
        // draws with), clipped 7px under the contour so the taper keeps a clean
        // rim. One path, one fill per mound.
        const drawHillFace = (rx, baseY, tops) => {
            ctx.fillStyle = C.bush
            ctx.beginPath()
            for (let i = 0; i < tops.length; i++) {
                const t = tops[i]
                if (t >= 7) ctx.rect(rx + i, baseY - t + 3, 1, 2)
                // #11674 art pass: the uniform diamond lattice read as
                // screen-door noise, not foliage. The face now wears seeded
                // leaf sprigs — 1x2 and 1x1 light clusters on a column/row
                // hash, seated under the contour ridge and thinning with
                // depth — the era's tile-stipple order clustered into sprigs.
                for (let h = 5; h <= t - 4; h += 3) {
                    const s = (i * 31 + h * 17) % 23
                    if (s < 9) ctx.rect(rx + i, baseY - h, 1, 2)
                    else if (s < 13) ctx.rect(rx + i, baseY - h, 1, 1)
                }
            }
            ctx.fill()
            // the seat wears its weight: one deeper-green step inside the
            // silhouette where the mound meets the ground line (#11674)
            ctx.fillStyle = C.moundSeat
            ctx.beginPath()
            for (let i = 0; i < tops.length; i++) {
                if (tops[i] > 0) ctx.rect(rx + i, baseY - 2, 1, 2)
            }
            ctx.fill()
        }

        const drawFlag = () => {
            // The gate above decides "is the flag on screen?" with cam, but the
            // old body drew raw world x in view space — so the pole never drew
            // at any level's end. Same floor as draw()'s cam (#10405).
            const cam = Math.floor(cameraX)
            const fx = level.flagCol * TILE + 8 - cam
            ctx.fillStyle = '#d8d8d8'; ctx.fillRect(fx, 3 * TILE, 2, 10 * TILE)
            ctx.fillStyle = C.white; ctx.fillRect(fx - 2, 3 * TILE - 4, 6, 4)
            // flag
            ctx.fillStyle = C.flag
            ctx.beginPath()
            ctx.moveTo(fx, 4 * TILE); ctx.lineTo(fx - 16, 4 * TILE + 5); ctx.lineTo(fx, 4 * TILE + 10)
            ctx.closePath(); ctx.fill()
        }
        const drawCastle = () => {
            const cam = Math.floor(cameraX)   // view space, as drawFlag now is (#10405)
            const bx = level.castleCol * TILE - cam, by = 8 * TILE
            const stone = (sx, sy, w, h) => {              // mortar courses + staggered joints
                ctx.fillStyle = C.castle; ctx.fillRect(sx, sy, w, h)
                ctx.fillStyle = C.brickLine
                for (let my = 3; my < h; my += 4) ctx.fillRect(sx, sy + my, w, 1)
                for (let row = 0; row * 4 < h; row++) {
                    const jx = (row % 2) ? 0 : 4
                    for (let mx = jx; mx < w; mx += 8) ctx.fillRect(sx + mx, sy + row * 4 + 1, 1, 3)
                }
            }
            stone(bx, by + 16, 64, 64)
            stone(bx + 8, by, 48, 24)
            stone(bx + 20, by - 16, 24, 20)
            // crenellations
            for (let i = 0; i < 4; i++) {
                ctx.fillStyle = C.castle; ctx.fillRect(bx + i * 16, by + 10, 8, 8)
                ctx.fillStyle = C.brickLine; ctx.fillRect(bx + i * 16, by + 17, 8, 1)
            }
            // door
            ctx.fillStyle = C.black; ctx.fillRect(bx + 24, by + 56, 16, 24)
            // windows
            ctx.fillStyle = C.black
            ctx.fillRect(bx + 12, by + 28, 8, 10); ctx.fillRect(bx + 44, by + 28, 8, 10)
            ctx.fillRect(bx + 28, by - 12, 8, 10)
        }

        // #12759 (ART.md Rule 2 — the house bar for characters): the hero
        // trails, sways or settles after the motion ends. Two sprite-local
        // additions inside drawMario only — no gameplay, controls or
        // difficulty change: (a) a slow two-frame idle breath (the cap and
        // the overall strap buttons settle 1px, alternating on a slow tick)
        // so the stand pose is not a frozen frame, and (b) a run-stop
        // settle — cap + strap carry the run's momentum 1px past the halt
        // and ease home over the next ticks.
        let mcStopLag = 0
        let mcWasRun = false
        const drawMario = () => {
            if (mario.invuln > 0 && Math.floor(tick / 3) % 2 === 0) return
            const { x, y, w, big, facing } = mario
            const run = Math.abs(mario.vx) > 0.4 && mario.onGround
            const frame = run ? Math.floor(mario.anim / 6) % 3 : 0
            // #9741 motion set (ART.md bar 2/5): rise, fall and death each get
            // their own pose — the jump spread no longer covers the whole arc,
            // and a death pop + flailing tumble replaces the static fall.
            const dying = state === 'dying'
            const rising = !mario.onGround && mario.vy <= 0 && !dying
            const falling = !mario.onGround && mario.vy > 0 && !dying
            const flail = Math.floor(tick / 4) % 2
            // #12759 Rule-2 settle + idle breath (sprite-local, see above).
            // The lag counter starts the frame the run ends and steps the cap
            // + strap 1px in the facing direction for its first four ticks,
            // then eases home; the breath alternates on a slow tick only
            // while standing still on the ground.
            if (!dying) {
                if (run) { mcStopLag = 0; mcWasRun = true }
                else if (mcWasRun) { mcStopLag = 9; mcWasRun = false }
                else if (mcStopLag > 0) mcStopLag--
            }
            const lagX = mcStopLag > 3 ? 1 : 0
            const breath = !run && mario.onGround && !dying && !rising && !falling
                && !mario.skid
                && Math.floor(tick / 26) % 2 === 1 ? 1 : 0
            ctx.save()
            ctx.translate(px(x + w / 2), px(y))
            ctx.scale(facing, 1)
            ctx.translate(-w / 2, 0)
            const skin = C.marioSkin, shoe = C.marioShoe
            // #10349 fire form: the cart's white-and-red swap — hat and shirt
            // white, overalls red; the shirt's shadow line drops to white-on-
            // white (the era draws the fire hat flat), overalls keep red's shade.
            // #10394: the star window flashes Mario through the fire palette —
            // the build's own power-state grammar, alternating every 4 ticks,
            // so the window reads at a glance and Mario never blinks out of
            // sight the way the post-hit invuln does.
            const starFlash = mario.star > 0 && Math.floor(tick / 4) % 2 === 0
            const fire = mario.fire || starFlash
            const red = fire ? C.white : C.marioRed
            const blue = fire ? C.marioRed : C.marioBlue
            const dark = fire ? C.white : C.marioRedDark
            const odark = fire ? C.marioRedDark : C.marioBlueDark
            if (big) {
                // hat — crown, brim, and the brim's underside shadow on the brow
                ctx.fillStyle = red; ctx.fillRect(2 + lagX, breath, 11, 4); ctx.fillRect(0 + lagX, 3 + breath, 13, 2)
                ctx.fillStyle = dark; ctx.fillRect(0 + lagX, 4 + breath, 13, 1)
                // face — skin, shade column at the back, eye, sideburn, moustache
                ctx.fillStyle = skin; ctx.fillRect(2, 5, 9, 5)
                ctx.fillStyle = C.marioSkinShade; ctx.fillRect(2, 6, 2, 3)
                ctx.fillStyle = C.black; ctx.fillRect(8, 6, 1, 2) // eye
                ctx.fillStyle = red; ctx.fillRect(0, 6, 2, 3) // sideburn
                ctx.fillStyle = shoe; ctx.fillRect(5, 8, 5, 1) // moustache
                // shirt — body red, hem and side shadow
                ctx.fillStyle = red; ctx.fillRect(1, 10, 12, 8)
                ctx.fillStyle = dark; ctx.fillRect(1, 16, 12, 2); ctx.fillRect(1, 10, 1, 2); ctx.fillRect(12, 10, 1, 2)
                // overalls — blue, hem shadow, strap buttons
                ctx.fillStyle = blue; ctx.fillRect(3, 14, 8, 8); ctx.fillRect(2, 12, 3, 4); ctx.fillRect(9, 12, 3, 4)
                ctx.fillStyle = odark; ctx.fillRect(3, 20, 8, 2)
                ctx.fillStyle = C.coin; ctx.fillRect(3 + lagX, 12 + breath, 1, 1); ctx.fillRect(10 + lagX, 12 + breath, 1, 1)
                // arms — skin with cuff shade; lifted for the fall stride, up
                // for the death pop, alternating through the tumble
                ctx.fillStyle = skin
                if (dying) {
                    if (mario.vy <= 0) { ctx.fillRect(0, 5, 2, 7); ctx.fillRect(12, 5, 2, 7) }
                    else if (flail === 0) { ctx.fillRect(0, 5, 2, 7); ctx.fillRect(12, 12, 2, 6) }
                    else { ctx.fillRect(0, 12, 2, 6); ctx.fillRect(12, 5, 2, 7) }
                } else if (falling) { ctx.fillRect(0, 10, 2, 6); ctx.fillRect(12, 10, 2, 6) }
                // #12959 the brake pose: front arm thrown forward at chest
                // height, back arm trailing low — spread against the slide
                else if (mario.skid) { ctx.fillRect(11, 11, 3, 2); ctx.fillRect(0, 14, 2, 2) }
                else { ctx.fillRect(0, 12, 2, 6); ctx.fillRect(12, 12, 2, 6) }
                ctx.fillStyle = C.marioSkinShade
                if (dying && mario.vy <= 0) { ctx.fillRect(0, 10, 2, 2); ctx.fillRect(12, 10, 2, 2) }
                else if (falling) { ctx.fillRect(0, 14, 2, 2); ctx.fillRect(12, 14, 2, 2) }
                else if (mario.skid) { ctx.fillRect(11, 12, 3, 1); ctx.fillRect(0, 15, 2, 1) }
                else { ctx.fillRect(0, 16, 2, 2); ctx.fillRect(12, 16, 2, 2) }
                // legs — rise spread, fall stride (one leg tucked), death poses
                ctx.fillStyle = blue
                if (dying) {
                    if (mario.vy <= 0) { ctx.fillRect(4, 21, 4, 4); ctx.fillRect(8, 21, 4, 4) }
                    else if (flail === 0) { ctx.fillRect(1, 21, 4, 4); ctx.fillRect(9, 20, 4, 4) }
                    else { ctx.fillRect(1, 20, 4, 4); ctx.fillRect(9, 21, 4, 4) }
                } else if (falling) { ctx.fillRect(2, 20, 4, 3); ctx.fillRect(8, 20, 4, 5) }
                else if (rising) { ctx.fillRect(1, 20, 5, 4); ctx.fillRect(8, 20, 5, 4) }
                // #12959 braced stance: back leg extended behind the slide,
                // front knee up and planted ahead
                else if (mario.skid) { ctx.fillRect(1, 22, 4, 3); ctx.fillRect(8, 21, 4, 4) }
                else if (frame === 1) { ctx.fillRect(2, 22, 5, 4); ctx.fillRect(7, 20, 5, 4) }
                else if (frame === 2) { ctx.fillRect(1, 20, 5, 4); ctx.fillRect(8, 22, 5, 4) }
                else { ctx.fillRect(3, 22, 4, 4); ctx.fillRect(7, 22, 4, 4) }
                // shoes
                ctx.fillStyle = shoe
                if (dying) {
                    if (mario.vy <= 0) { ctx.fillRect(4, 25, 4, 3); ctx.fillRect(8, 25, 4, 3) }
                    else if (flail === 0) { ctx.fillRect(0, 25, 5, 3); ctx.fillRect(9, 24, 5, 3) }
                    else { ctx.fillRect(0, 24, 5, 3); ctx.fillRect(9, 25, 5, 3) }
                } else if (falling) { ctx.fillRect(1, 23, 5, 2); ctx.fillRect(8, 25, 5, 3) }
                else if (rising) { ctx.fillRect(0, 24, 6, 3); ctx.fillRect(8, 24, 6, 3) }
                else if (mario.skid) { ctx.fillRect(0, 25, 4, 3); ctx.fillRect(8, 25, 5, 3) }
                else if (frame === 1) { ctx.fillRect(1, 25, 7, 3); ctx.fillRect(7, 23, 6, 3) }
                else if (frame === 2) { ctx.fillRect(0, 23, 6, 3); ctx.fillRect(8, 25, 7, 3) }
                else { ctx.fillRect(2, 25, 5, 3); ctx.fillRect(7, 25, 5, 3) }
            } else {
                // small mario — same shading + face language as the big sprite
                ctx.fillStyle = red; ctx.fillRect(2 + lagX, breath, 8, 3); ctx.fillRect(0 + lagX, 2 + breath, 11, 2) // hat
                ctx.fillStyle = C.marioRedDark; ctx.fillRect(0 + lagX, 3 + breath, 11, 1) // brim shadow
                ctx.fillStyle = skin; ctx.fillRect(2, 4, 7, 4) // face
                ctx.fillStyle = C.marioSkinShade; ctx.fillRect(2, 5, 1, 3)
                ctx.fillStyle = C.black; ctx.fillRect(6, 5, 1, 1) // eye
                ctx.fillStyle = shoe; ctx.fillRect(4, 6, 4, 1) // moustache
                ctx.fillStyle = red; ctx.fillRect(1, 8, 9, 4) // shirt
                ctx.fillStyle = C.marioRedDark; ctx.fillRect(1, 10, 9, 1) // shirt hem shadow
                ctx.fillStyle = blue; ctx.fillRect(2, 11, 7, 3) // shorts
                ctx.fillStyle = C.marioBlueDark; ctx.fillRect(2, 13, 7, 1)
                // arms — same pose language as big mario, one pixel wide
                ctx.fillStyle = skin
                if (dying) {
                    if (mario.vy <= 0) { ctx.fillRect(0, 4, 1, 6); ctx.fillRect(10, 4, 1, 6) }
                    else if (flail === 0) { ctx.fillRect(0, 4, 1, 6); ctx.fillRect(10, 9, 1, 3) }
                    else { ctx.fillRect(0, 9, 1, 3); ctx.fillRect(10, 4, 1, 6) }
                } else if (falling) { ctx.fillRect(0, 7, 1, 4); ctx.fillRect(10, 7, 1, 4) }
                // #12959 the brake pose, small scale: front arm forward, back trailing
                else if (mario.skid) { ctx.fillRect(9, 8, 2, 1); ctx.fillRect(0, 10, 1, 2) }
                else { ctx.fillRect(0, 9, 1, 3); ctx.fillRect(10, 9, 1, 3) }
                ctx.fillStyle = C.marioSkinShade
                if (dying && mario.vy <= 0) { ctx.fillRect(0, 8, 1, 2); ctx.fillRect(10, 8, 1, 2) }
                else if (falling) { ctx.fillRect(0, 10, 1, 1); ctx.fillRect(10, 10, 1, 1) }
                else if (mario.skid) { ctx.fillRect(9, 9, 2, 1); ctx.fillRect(0, 11, 1, 1) }
                else { ctx.fillRect(0, 11, 1, 1); ctx.fillRect(10, 11, 1, 1) }
                // shoes — rise spread, fall stride (knee up), death poses
                ctx.fillStyle = shoe
                if (dying) {
                    if (mario.vy <= 0) { ctx.fillRect(3, 14, 3, 2); ctx.fillRect(6, 14, 3, 2) }
                    else if (flail === 0) { ctx.fillRect(1, 13, 4, 2); ctx.fillRect(7, 14, 4, 2) }
                    else { ctx.fillRect(1, 14, 4, 2); ctx.fillRect(7, 13, 4, 2) }
                } else if (falling) { ctx.fillRect(1, 14, 4, 2); ctx.fillRect(7, 12, 4, 2) }
                else if (rising) { ctx.fillRect(1, 14, 4, 2); ctx.fillRect(7, 14, 4, 2) }
                // #12959 brake stance — back foot trailing the slide, front knee up
                else if (mario.skid) { ctx.fillRect(0, 14, 4, 2); ctx.fillRect(7, 13, 4, 2) }
                else if (frame === 1) { ctx.fillRect(0, 14, 5, 2); ctx.fillRect(8, 13, 4, 2) }
                else if (frame === 2) { ctx.fillRect(2, 13, 4, 2); ctx.fillRect(7, 14, 5, 2) }
                else { ctx.fillRect(2, 14, 3, 2); ctx.fillRect(7, 14, 3, 2) }
            }
            ctx.restore()
        }

        const drawGoomba = (e) => {
            const x = px(e.x), y = px(e.y)
            if (e.squash > 0) {
                ctx.fillStyle = C.goomba; ctx.fillRect(x, y + 10, 14, 6)
                ctx.fillStyle = C.goombaShade; ctx.fillRect(x, y + 14, 14, 2)
                return
            }
            const step = Math.floor(e.anim / 8) % 2
            ctx.fillStyle = C.goomba
            ctx.fillRect(x + 1, y, 12, 9)      // head
            ctx.fillStyle = C.goombaLight; ctx.fillRect(x + 2, y, 10, 1) // crown light
            ctx.fillStyle = C.goomba
            ctx.fillRect(x, y + 6, 14, 4)      // body
            ctx.fillStyle = C.goombaShade; ctx.fillRect(x, y + 8, 14, 2) // underside shade
            // eyes — the era's face (#9788): smaller angled whites (a 3x2 block
            // with a 1px outer-top step, 7 px of white where the stare carried
            // 12) under a two-step brow that slopes down toward the middle,
            // the pupil riding the inner edge under the brow's inner tip —
            // a scowl, not a stare. Same palette, same 1px/2px grammar.
            ctx.fillStyle = C.goombaFoot
            ctx.fillRect(x + 2, y + 2, 2, 1); ctx.fillRect(x + 3, y + 3, 2, 1)   // brow, outer-high
            ctx.fillRect(x + 10, y + 2, 2, 1); ctx.fillRect(x + 9, y + 3, 2, 1)  // brow, mirrored
            ctx.fillStyle = C.white
            ctx.fillRect(x + 2, y + 3, 1, 1); ctx.fillRect(x + 2, y + 4, 3, 2)   // white, stepped
            ctx.fillRect(x + 11, y + 3, 1, 1); ctx.fillRect(x + 9, y + 4, 3, 2)  // white, mirrored
            ctx.fillStyle = C.black
            ctx.fillRect(x + 4, y + 4, 1, 2); ctx.fillRect(x + 9, y + 4, 1, 2)   // pupils, inner-lower
            // feet
            ctx.fillStyle = C.goombaFoot
            if (step === 0) { ctx.fillRect(x, y + 10, 5, 4); ctx.fillRect(x + 9, y + 10, 5, 4) }
            else { ctx.fillRect(x + 1, y + 10, 5, 4); ctx.fillRect(x + 8, y + 10, 5, 4) }
        }

        const drawKoopa = (e) => {
            const x = px(e.x), y = px(e.y)
            // #10428: the red Koopa — the cart's 1-2 guardian — wears
            // Mario's reds on shell and rim; skin, eyes and feet keep the
            // shared grammar. No new palette entries.
            const shellC = e.red ? C.marioRed : C.koopaShell
            const rimC = e.red ? C.marioRedDark : C.koopaShellDark
            if (e.shell) {
                ctx.fillStyle = shellC; ctx.fillRect(x + 1, y + 2, 13, 10)
                ctx.fillStyle = rimC; ctx.fillRect(x + 2, y + 2, 11, 2); ctx.fillRect(x + 1, y + 10, 13, 2)
                ctx.fillStyle = C.koopaSkin; ctx.fillRect(x + 3, y + 5, 8, 4)
                ctx.fillStyle = C.koopaSkinShade; ctx.fillRect(x + 3, y + 7, 8, 2) // belly shade
                ctx.fillStyle = rimC; ctx.fillRect(x + 6, y + 5, 1, 4)
                return
            }
            const step = Math.floor(e.anim / 8) % 2
            const face = e.vx > 0 ? 1 : -1
            ctx.save(); ctx.translate(x + 7, y); ctx.scale(face, 1); ctx.translate(-7, 0)
            // shell
            ctx.fillStyle = shellC; ctx.fillRect(1, 8, 12, 10)
            ctx.fillStyle = rimC; ctx.fillRect(2, 8, 10, 2); ctx.fillRect(1, 16, 12, 2) // top rim + bottom lip
            ctx.fillStyle = C.koopaSkin; ctx.fillRect(4, 11, 6, 4)
            ctx.fillStyle = C.koopaSkinShade; ctx.fillRect(4, 13, 6, 2) // belly shade
            // head
            ctx.fillStyle = C.koopaSkin; ctx.fillRect(8, 0, 6, 7)
            ctx.fillStyle = C.white; ctx.fillRect(10, 2, 2, 2) // eye white
            ctx.fillStyle = C.black; ctx.fillRect(11, 2, 1, 2) // pupil
            ctx.fillStyle = rimC; ctx.fillRect(12, 4, 2, 1) // mouth
            ctx.fillStyle = rimC; ctx.fillRect(8, 6, 4, 1)
            // feet
            ctx.fillStyle = C.koopaSkin
            if (step === 0) { ctx.fillRect(1, 18, 5, 2); ctx.fillRect(8, 18, 5, 2) }
            else { ctx.fillRect(2, 18, 5, 2); ctx.fillRect(7, 18, 5, 2) }
            ctx.fillStyle = C.koopaSkinShade
            if (step === 0) { ctx.fillRect(1, 20, 5, 1); ctx.fillRect(8, 20, 5, 1) }
            else { ctx.fillRect(2, 20, 5, 1); ctx.fillRect(7, 20, 5, 1) }
            ctx.restore()
        }

        // Piranha plant (#10383) — the build's own grammar on the pipe's own
        // palette: the head wears the mound's 2px sunlit cap and the pipe's
        // body green under pipeDark rims, white spots staggered off the mouth,
        // the mouth a black band under white lips, the stem four pixels of
        // dark with a light edge. Drawn at its animated y and clipped at the
        // pipe top — the clip and the hitbox are the same number (e.h), so it
        // rises head-first out of the pipe and a retracted plant draws
        // nothing at all.
        const drawPlant = (e, sx) => {
            if (e.h <= 0) return
            const x = px(sx), y = px(e.y)
            ctx.save()
            ctx.beginPath()
            ctx.rect(x - 1, y - 1, e.w + 2, e.pipeTop - y + 1)
            ctx.clip()
            ctx.fillStyle = C.pipe
            ctx.fillRect(x + 1, y + 2, 10, 13)             // head body
            ctx.fillStyle = C.pipeLight
            ctx.fillRect(x + 2, y, 8, 2)                   // sunlit cap
            ctx.fillStyle = C.pipeDark
            ctx.fillRect(x, y + 2, 1, 13); ctx.fillRect(x + 11, y + 2, 1, 13) // rims
            ctx.fillRect(x + 1, y + 15, 10, 1)             // head underside
            ctx.fillStyle = C.white
            ctx.fillRect(x + 1, y + 3, 2, 2); ctx.fillRect(x + 8, y + 12, 2, 2) // spots
            ctx.fillRect(x + 3, y + 5, 6, 1); ctx.fillRect(x + 3, y + 10, 6, 1) // lips
            ctx.fillStyle = C.black
            ctx.fillRect(x + 3, y + 6, 6, 4)               // mouth
            ctx.fillStyle = C.pipeDark
            ctx.fillRect(x + 4, y + 16, 4, 10)             // stem
            ctx.fillStyle = C.pipeLight
            ctx.fillRect(x + 4, y + 16, 1, 10)             // stem light edge
            ctx.restore()
        }

        // #10349: flower and fireball in the build's own 1px/2px grammar —
        // petal checks around a coin core, a ring-and-core ball with a spinning
        // core. Palette is the build's (shroom red, coin yellow, block light),
        // never the sibling's sprites.
        const drawFlower = (x, y) => {
            ctx.fillStyle = C.pipeDark; ctx.fillRect(x + 5, y + 8, 2, 6)
            ctx.fillStyle = C.bushLight; ctx.fillRect(x + 2, y + 9, 3, 2); ctx.fillRect(x + 7, y + 11, 3, 2)
            const g = Math.floor(tick / 8) % 2
            ctx.fillStyle = C.shroom; ctx.fillRect(x + 1, y + g, 10, 8)
            ctx.fillStyle = C.white
            ctx.fillRect(x + 1, y + 1 + g, 2, 2); ctx.fillRect(x + 5, y + 1 + g, 2, 2); ctx.fillRect(x + 9, y + 1 + g, 2, 2)
            ctx.fillRect(x + 3, y + 5 + g, 2, 2); ctx.fillRect(x + 7, y + 5 + g, 2, 2)
            ctx.fillStyle = C.coin; ctx.fillRect(x + 5, y + 3 + g, 2, 2)
        }
        const drawFireball = (x, y) => {
            ctx.fillStyle = C.shroom; ctx.fillRect(x + 1, y, 4, 6); ctx.fillRect(x, y + 1, 6, 4)
            ctx.fillStyle = C.blockLight
            ctx.fillRect(x + 2 + (Math.floor(tick / 4) % 2), y + 2, 2, 2)
        }

        // #10394: the star in this build's 1px/2px grammar — a chunky
        // five-point silhouette in stepped rows (top point, wide side arms,
        // split legs), the era's two-palette flicker (coin yellow ↔ brick
        // sunlight) and black eyes on the arms. Its own palette, never the
        // sibling's sprites.
        const drawStar = (x, y) => {
            x = px(x); y = px(y)
            const f = Math.floor(tick / 6) % 2
            const body = f === 0 ? C.coin : C.groundLight
            const shade = f === 0 ? C.coinDark : C.shroom
            ctx.fillStyle = body
            ctx.fillRect(x + 5, y, 2, 2)               // top point
            ctx.fillRect(x + 3, y + 2, 6, 2)           // upper body
            ctx.fillRect(x, y + 4, 12, 3)              // side arms — the wide bar
            ctx.fillRect(x + 2, y + 7, 8, 2)           // lower body
            ctx.fillRect(x + 2, y + 9, 3, 4)           // legs
            ctx.fillRect(x + 7, y + 9, 3, 4)
            ctx.fillStyle = shade
            ctx.fillRect(x + 2, y + 12, 3, 1)          // foot shades
            ctx.fillRect(x + 7, y + 12, 3, 1)
            ctx.fillStyle = C.white
            ctx.fillRect(x + 5, y, 1, 1)               // top-point highlight
            ctx.fillStyle = C.black
            ctx.fillRect(x + 3, y + 5, 1, 2)           // eyes on the arms
            ctx.fillRect(x + 8, y + 5, 1, 2)
        }

        const drawShroom = (s) => {
            const x = px(s.x), y = px(s.y)
            ctx.fillStyle = C.shroom; ctx.fillRect(x, y + 3, 12, 6); ctx.fillRect(x + 2, y, 8, 4)
            ctx.fillStyle = C.shroomSpot; ctx.fillRect(x + 1, y + 3, 3, 3); ctx.fillRect(x + 8, y + 3, 3, 3); ctx.fillRect(x + 4, y + 1, 3, 3)
            ctx.fillStyle = C.shroomStem; ctx.fillRect(x + 3, y + 9, 6, 5)
            ctx.fillStyle = C.black; ctx.fillRect(x + 4, y + 10, 1, 2); ctx.fillRect(x + 7, y + 10, 1, 2)
        }

        // Coin spin language (#9736 art pass, ranked gap 1). The old frames were
        // widths [6,3,1,3] of flat yellow rects with a coinDark block inset: the
        // wide frame read as a yellow square with a dark hole, the narrow ones as
        // bare bars — in the world and in the HUD counter alike. The era's coin
        // reads as an octagonal yellow face with a dark embossed ring inset 1px
        // and a yellow centre, narrowing to dark-edged slivers and a thin edge
        // bar. One sprite language, two call sites: the world coin and the HUD
        // icon (the HUD comment already promises the icon shares the spin).
        const COIN_W = [6, 3, 1, 3]
        const drawCoinSprite = (x, y, f) => {
            const w = COIN_W[f]
            const ox = x + ((6 - w) >> 1)
            if (w === 1) {
                // edge-on: thin rim with dark caps so it reads as a spinning edge
                ctx.fillStyle = C.coin; ctx.fillRect(ox, y + 1, 1, 6)
                ctx.fillStyle = C.coinDark; ctx.fillRect(ox, y, 1, 1); ctx.fillRect(ox, y + 7, 1, 1)
                return
            }
            // octagonal body — corners cut, so the face reads round at 1x
            ctx.fillStyle = C.coin
            ctx.fillRect(ox + 1, y, w - 2, 8)
            ctx.fillRect(ox, y + 1, w, 6)
            ctx.fillStyle = C.coinDark
            if (w === 6) {
                // face frame: dark ring inset 1px — yellow margin outside, yellow centre inside
                ctx.fillRect(ox + 1, y + 1, 4, 1); ctx.fillRect(ox + 1, y + 6, 4, 1)
                ctx.fillRect(ox + 1, y + 2, 1, 4); ctx.fillRect(ox + 4, y + 2, 1, 4)
            } else {
                // narrowing frames: dark edges ride the silhouette
                ctx.fillRect(ox, y + 1, 1, 6); ctx.fillRect(ox + w - 1, y + 1, 1, 6)
            }
        }

        const drawCoin = (co) => {
            const x = px(co.x), y = px(co.y)
            drawCoinSprite(x, y, Math.floor(co.anim) % 4)
        }

        const drawHUD = () => {
            // Pill-clear HUD band: the shell paints ARCADE/FEEDBACK/PAUSE/PADS
            // chrome over the blue sky, and white text on the bright sky fought a
            // decor cloud at y=24. A dark strip across the top of the canvas gives
            // the HUD its own readable lane (zelda #4526 precedent); decor stays
            // below it. Layout: MARIO+score left, spun coin + counter centre-left,
            // WORLD+level centre, lives centre-right (its own slot, clear of both),
            // TIME right.
            ctx.fillStyle = '#000'
            ctx.fillRect(0, 0, VIEW_W, 32)

            drawText('MARIO', 12, 6, C.white)
            drawText(String(score).padStart(6, '0'), 12, 19, C.white)

            // coin — the HUD icon shares the world coin's 4-frame spin, so the
            // counter reads as the same object the player collects
            const cf = Math.floor(tick / 6) % 4
            drawCoinSprite(82, 19, cf)
            drawText('x' + String(coins).padStart(2, '0'), 92, 19, C.white)

            drawText('WORLD', 150, 6, C.white, 1, 'center')
            drawText(level.id, 150, 19, C.white, 1, 'center')

            // lives — a mini Mario head in the same pixel language as drawMario
            // (hat + brim, skin face, eye, sideburn, moustache), so the counter
            // reads as Mario rather than an abstract red blob next to the sky.
            const hx = 178, hy = 19
            ctx.fillStyle = C.marioRed
            ctx.fillRect(hx + 1, hy, 6, 2)          // crown
            ctx.fillRect(hx, hy + 2, 8, 1)          // brim
            ctx.fillRect(hx, hy + 3, 1, 2)          // sideburn
            ctx.fillStyle = C.marioSkin
            ctx.fillRect(hx + 1, hy + 3, 6, 3)      // face
            ctx.fillStyle = C.black
            ctx.fillRect(hx + 5, hy + 3, 1, 2)      // eye
            ctx.fillStyle = C.marioShoe
            ctx.fillRect(hx + 1, hy + 6, 6, 1)      // moustache
            drawText('x' + lives, hx + 10, 19, C.white)

            drawText('TIME', 244, 6, C.white, 1, 'right')
            drawText(String(Math.max(0, timer)).padStart(3, '0'), 244, 19, C.white, 1, 'right')
        }

        // The bottom band owns the bottom (#12559, the sibling's #5492 pattern
        // this entry's registry comment already declares): the museum chip
        // speaks the band language in-canvas — one centred line of the same 5x7
        // glyphs — instead of a fixed DOM strip that veiled the ground band on
        // desktop and floated off the letterbox on phone. Drawn in every state.
        const drawBottomBand = () => {
            ctx.fillStyle = '#000'
            ctx.fillRect(0, VIEW_H - 10, VIEW_W, 10)
            drawText('ORIGINAL ONE-SHOT BUILD  PRESS ? FOR MENU', VIEW_W / 2, VIEW_H - 9, C.white, 1, 'center')
        }

        const centerText = (lines) => {
            let h = (lines.length - 1) * 8
            for (const ln of lines) h += (ln.sc || 1) * 7
            let y = Math.floor(VIEW_H / 2 - h / 2)
            for (const ln of lines) {
                const sc = ln.sc || 1
                drawText(ln.t, VIEW_W / 2, y, ln.color || C.white, sc, 'center')
                y += sc * 7 + 8
            }
        }

        const draw = () => {
            const scale = Math.min(viewWidth / VIEW_W, viewHeight / VIEW_H)
            const ox = Math.floor((viewWidth - VIEW_W * scale) / 2)
            const oy = Math.floor((viewHeight - VIEW_H * scale) / 2)

            // sky — banded gradient + dithered seams in canvas space (#8827);
            // underground stays flat black
            if (level.bg === 'under') {
                ctx.fillStyle = C.skyUnder
                ctx.fillRect(0, 0, viewWidth, viewHeight)
            } else {
                ctx.fillStyle = skyGradient(ctx, viewWidth, viewHeight, oy, scale)
                ctx.fillRect(0, 0, viewWidth, viewHeight)
                ditherSkySeams(ctx, viewWidth, oy, scale)
            }

            ctx.save()
            ctx.translate(ox, oy)
            ctx.scale(scale, scale)
            ctx.beginPath(); ctx.rect(0, 0, VIEW_W, VIEW_H); ctx.clip()

            const cam = Math.floor(cameraX)

            // decor (behind tiles)
            if (level.decor) {
                // Sky drift: clouds parallax at ~0.4x the camera and wind slowly
                // sideways, re-entering off the right edge — the world feels alive.
                const span = VIEW_W + 64
                // Mid-ground depth (rung 7, #7876 gap #1): parallax hill
                // mounds at 0.55× and a far hazy cloud band at 0.2× sit
                // between the static sky and the play plane, so the frame
                // is never a single flat column of sky over one plane.
                // Both skip the underground biome (its sky is black void).
                if (level.bg !== 'under') {
                    const fspan = VIEW_W + 56
                    for (let i = 0; i < 12; i++) {
                        const base = i * 41 - cam * 0.2 - tick * 0.02
                        const sx = ((base % fspan) + fspan) % fspan - 28
                        ctx.globalAlpha = 0.45
                        drawLobes(sx, i % 2 ? 30 : 58, 26, FAR_LOBES, C.cloud)
                        ctx.globalAlpha = 1
                    }
                    for (const [hc, tier] of HILLS) {
                        const sx = hc * TILE - cam * 0.55
                        const w = tier ? 58 : 112
                        if (sx < -w || sx > VIEW_W) continue
                        const mound = drawLobes(sx, 13 * TILE, w, tier ? HILL_LOBES_SMALL : HILL_LOBES_BIG, C.pipeDark, C.bush)
                        drawHillFace(mound.rx, 13 * TILE, mound.tops)
                    }
                }
                for (const c of level.decor.clouds) {
                    const base = c * TILE - cam * 0.4 - tick * 0.05
                    const sx = ((base % span) + span) % span - 32
                    if (sx > -40 && sx < VIEW_W) drawCloud(sx, 44)
                }
                for (const c of level.decor.bushes) { const sx = c * TILE - cam; if (sx > -40 && sx < VIEW_W) drawBush(sx, 12 * TILE) }
            }
            if (level.flagCol) { const sx = level.flagCol * TILE - cam; if (sx > -20 && sx < VIEW_W + 40) drawFlag() }
            if (level.castleCol) { const sx = level.castleCol * TILE - cam; if (sx > -80 && sx < VIEW_W + 40) drawCastle() }

            // tiles
            const c0 = Math.floor(cam / TILE)
            const c1 = Math.min(level.cols - 1, c0 + Math.ceil(VIEW_W / TILE) + 1)
            for (let c = c0; c <= c1; c++) {
                for (let r = 0; r < ROWS; r++) {
                    const t = level.grid[r][c]
                    if (t !== EMPTY) drawTile(t, c * TILE - cam, r * TILE, c, r)
                }
            }

            // #10428: the lifts — the brick grammar's own platform: a 2px
            // sunlit lip on top, the ground body, a dark under-lip and two
            // rivets. Drawn over the tiles, under the entities.
            for (const l of lifts) {
                const sx = px(l.x - cam)
                if (sx > -40 && sx < VIEW_W) {
                    ctx.fillStyle = C.ground; ctx.fillRect(sx, l.y, l.w, l.h)
                    ctx.fillStyle = C.groundLight; ctx.fillRect(sx, l.y, l.w, 2)
                    ctx.fillStyle = C.groundDark; ctx.fillRect(sx, l.y + l.h - 2, l.w, 2)
                    ctx.fillRect(sx + 6, l.y + 3, 2, 2); ctx.fillRect(sx + 24, l.y + 3, 2, 2)
                }
            }

            // entities
            for (const co of coinsArr) if (!co.taken) drawCoin({ x: co.x - cam, y: co.y, anim: co.anim })
            for (const s of shrooms) drawShroom({ x: s.x - cam, y: s.y })
            for (const fl of flowers) drawFlower(fl.x - cam, fl.y)
            for (const st of stars) drawStar(st.x - cam, st.y)
            for (const f of fireballs) drawFireball(f.x - cam, f.y)
            for (const e of enemies) {
                const sx = e.x - cam
                if (sx < -20 || sx > VIEW_W + 20) continue
                if (e.flip) { ctx.save(); ctx.translate(0, 0); ctx.scale(1, -1); drawKoopaOrGoomba(e, sx, -(e.y + e.h)); ctx.restore() }
                else if (e.type === 'goomba') drawGoomba({ ...e, x: sx })
                else if (e.type === 'plant') drawPlant(e, sx)
                else drawKoopa({ ...e, x: sx })
            }
            for (const p of particles) {
                // #11061: dust rides as 2px squares that fade with their life;
                // brick debris keeps its 4px solid square
                const sz = p.sz || 4
                ctx.fillStyle = p.color
                ctx.globalAlpha = p.sz ? Math.min(1, p.life / 8) : 1
                ctx.fillRect(px(p.x - cam), px(p.y), sz, sz)
                ctx.globalAlpha = 1
            }

            if (state !== 'gameover') {
                // #10405: the pipe-lip clip — while Mario sinks, only the
                // part of him above the rim draws, so the pipe's own tiles
                // occlude him exactly as the cart's pipe entry does.
                if (state === 'descend' && (exitPhase === 'sink' || exitPhase === 'pause')) {
                    ctx.save()
                    ctx.beginPath(); ctx.rect(0, 0, VIEW_W, exitPipeTop); ctx.clip()
                    drawMarioAt(mario, cam)
                    ctx.restore()
                } else {
                    drawMarioAt(mario, cam)
                }
            }

            // popups
            for (const p of popups) drawText(p.text, px(p.x - cam), px(p.y), C.white, 1, 'center')

            // HUD
            if (state === 'play' || state === 'descend' || state === 'levelclear' || state === 'dying') drawHUD()
            drawBottomBand()

            // overlays
            if (state === 'attract') {
                // Bar 6 (#5790): the attract shows the game off — the world
                // stays lit and ONE message cycles at a time on its own plate;
                // never three at once over a full-frame veil.
                const beat = Math.floor(tick / 150) % 3
                const msg = beat === 0
                    ? { t: 'SUPER MARIO BROS', color: C.marioRed, sc: 2 }
                    : beat === 1
                        ? { t: 'WORLD 1-1 & 1-2', color: C.white, sc: 1 }
                        : { t: 'PRESS ANY KEY TO START', color: (tick % 60 < 36) ? C.coin : C.white, sc: 1 }
                const th = msg.sc * 7
                const tw = textWidth(msg.t, msg.sc)
                const plateY = VIEW_H / 2 - 12
                ctx.fillStyle = 'rgba(0,0,0,0.55)'
                ctx.fillRect(Math.floor(VIEW_W / 2 - tw / 2) - 6, plateY, tw + 12, 24)
                drawText(msg.t, VIEW_W / 2, plateY + Math.floor((24 - th) / 2), msg.color, msg.sc, 'center')
            } else if (state === 'gameover') {
                ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H)
                centerText([
                    { t: 'GAME OVER', color: C.marioRed, sc: 2 },
                    { t: 'SCORE ' + String(score).padStart(6, '0'), color: C.white },
                    { t: 'PRESS ANY KEY', color: (tick % 60 < 36) ? C.coin : C.white },
                ])
            } else if (state === 'win') {
                ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H)
                centerText([
                    { t: 'THANK YOU MARIO!', color: C.coin, sc: 2 },
                    { t: 'WORLDS 1-1 & 1-2 CLEARED', color: C.white },
                    { t: 'SCORE ' + String(score).padStart(6, '0'), color: C.white },
                    { t: 'PRESS ANY KEY', color: (tick % 60 < 36) ? C.coin : C.white },
                ])
            } else if (state === 'levelclear') {
                centerText([
                    { t: 'WORLD ' + level.id + ' CLEAR!', color: C.coin, sc: 2 },
                ])
            } else if (state === 'dying') {
                centerText([{ t: 'OUCH!', color: C.marioRed, sc: 2 }])
            }

            ctx.restore()
        }

        const drawMarioAt = (m, cam) => {
            const saved = m.x
            m.x = m.x - cam
            drawMario()
            m.x = saved
        }
        const drawKoopaOrGoomba = (e, sx, sy) => {
            if (e.type === 'goomba') drawGoomba({ ...e, x: sx, y: sy })
            else drawKoopa({ ...e, x: sx, y: sy })
        }

        // ---- loop ----
        let lastTime = 0, accumulator = 0
        const FIXED_DT = 1000 / 60
        const loop = (ts) => {
            if (!lastTime) lastTime = ts
            const frame = Math.min(ts - lastTime, 100)
            lastTime = ts
            if (!pausedRef.current) {
                accumulator += frame
                while (accumulator >= FIXED_DT) { update(); accumulator -= FIXED_DT }
                draw()
            }
            animationFrameId = requestAnimationFrame(loop)
        }

        // init
        mario = spawnMario(false)
        loadLevel(0)
        state = 'attract'
        animationFrameId = requestAnimationFrame(loop)

        // #1473: production-safe feedback state, every build. This engine's level
        // is authored (fixed level table, scripted pipe warps, fixed Goomba/Koopa
        // patrols), so there is no per-run seed to report; the only Math.random in
        // this file is decoration that cannot reach gameplay — coin sparkle phase
        // and brick-debris scatter. Seedless: {tick,score,done,level,lives,coins}.
        exposeFeedbackState(() => ({ tick: tick, score: score, done: state === 'gameover' || state === 'win', level: levelIndex + 1, lives: lives, coins: coins, form: mario ? (mario.fire ? 'fire' : mario.big ? 'big' : 'small') : 'small', fires: fireballs.length,
            // #10383: plant telemetry for live proofs — alive count and the
            // tallest emerged head (0 = every plant is home in its pipe)
            plants: enemies.filter(e => e.type === 'plant' && e.alive).length,
            plantOut: enemies.reduce((m, e) => (e.type === 'plant' && e.alive && e.h > m) ? e.h : m, 0),
            // #10394: star telemetry for live proofs — window ticks left and
            // stars in flight; marioX drives the approach timing of proofs;
            // foes = alive non-plant enemies (the flip-kill proof reads it)
            star: mario ? mario.star : 0, stars: stars.length,
            foes: enemies.filter(e => e.alive && e.type !== 'plant').length,
            starX: stars.length ? Math.round(stars[0].x) : -1,
            marioX: mario ? Math.round(mario.x) : -1,
            // #10405: descent telemetry for live proofs — the phase machine
            // ('none' | 'step' | 'sink' | 'pause') and whether the coda is
            // loaded, so a proof can read the exit moment off the frame
            exit: exitPhase, coda: level.coda ? 1 : 0 }))

        // #10405: DEV-only proof hook. QA teleports Mario onto a level and
        // column so live proofs can reach late-level moments (the exit
        // pipe's descent, the coda's flag) without a full playthrough; the
        // descent itself is then driven by real key events. Stripped from
        // production builds — import.meta.env.DEV is false there.
        if (import.meta.env.DEV) {
            window.__smcTest = {
                probe: () => ({
                    state, exitPhase, levelIndex, levelId: level.id, coda: !!level.coda,
                    marioX: mario ? Math.round(mario.x) : -1, marioY: mario ? Math.round(mario.y) : -1,
                    marioH: mario ? mario.h : 0,
                    marioFeet: mario ? Math.round(mario.y + mario.h) : -1,
                    // #12959: skid telemetry — vx, facing and the brake latch,
                    // so a proof reads the slide (facing against the motion)
                    // straight off the frame instead of sampling pixels.
                    marioVx: mario ? mario.vx : 0,
                    marioFacing: mario ? mario.facing : 0,
                    marioSkid: mario ? !!mario.skid : false,
                    cameraX: Math.round(cameraX), lives, score,
                    // #12931: the chain's live count, so a proof reads the
                    // climb (and the landing reset) straight off the frame.
                    chain: mario ? mario.stompChain : 0,
                    // #10428: lift + guardian telemetry — each lift's y in
                    // level order, and the red Koopa's patrol state, so a
                    // proof reads the lift cadence and the island's ledge
                    // rule straight off the frame.
                    lifts: lifts.map(l => Math.round(l.y)),
                    redKoopa: (() => {
                        const rk = enemies.find(en => en.red)
                        return rk ? { x: Math.round(rk.x), vx: rk.vx, shell: rk.shell, alive: rk.alive, y: Math.round(rk.y) } : null
                    })(),
                }),
                warp: (idx, x, y) => {
                    loadLevel(idx)
                    if (mario && typeof x === 'number') {
                        mario.x = x
                        cameraX = Math.max(0, Math.min(x - VIEW_W * 0.42, level.cols * TILE - VIEW_W))
                        // #10428: an optional y seeds Mario in mid-air — the
                        // lift proof needs him planted on a moving platform
                        // the moment the level loads, not after a timed fall.
                        if (typeof y === 'number') { mario.y = y; mario.vy = 0 }
                    }
                },
                // #12890: the bed's live state — a proof can read the room's
                // bed (overworld/underground), the star window's swap, and
                // the stops (death/clear/descend) straight off the hook.
                musicState: () => audioController._musicState(),
                // #12890: dropStar plants a star entity right in front of
                // Mario (feet on the ground, vx 0) so the music proof reads
                // the bed swap off musicState without a blind chase past the
                // level's goombas — the same law as warp above: a DEV route
                // to a late-level moment, no full playthrough. The
                // brick→star path is #10394's, pinned by its own telemetry.
                dropStar: (dx = 8) => {
                    if (mario) stars.push({ x: mario.x + dx, y: mario.y + mario.h - STAR_H, w: STAR_W, h: STAR_H, emerging: 0, vy: 0, vx: 0, taken: false })
                },
                // #12931: the fire state and the chain's seed. A ten-kill chain
                // is mechanically unreachable in one jump (two fireballs max in
                // flight), so the 10th-kill proof seeds the counter; setFire
                // grants what the fire flower grants (fire only — small Mario's
                // jump physics stay untouched, unlike grow()). Same law as
                // warp: a DEV route to a moment, no full playthrough. Seed
                // AFTER warp — warp reloads the level, and loadLevel resets
                // the chain with it.
                setFire: () => { if (mario) mario.fire = true },
                setChain: (n = 0) => { if (mario) mario.stompChain = n },
            }
        }

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV && window.__smcTest) delete window.__smcTest
            window.removeEventListener('resize', resize)
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keyup', handleKeyUp)
            cancelAnimationFrame(animationFrameId)
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4">
            <div ref={containerRef} className="relative w-full max-w-[760px] aspect-[16/15] border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-[#5c94fc]">
                <canvas ref={canvasRef} className="block w-full h-full" />
                {paused && <PauseOverlay game={GAMES.find(g => g.label === 'SUPER MARIO BROS (ORIGINAL)')} onResume={handleResume} />}
            </div>
            <VirtualControls />
        </div>
    )
}

export default SuperMarioGame
