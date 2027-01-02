// OUTPOST — the arcade shell. The colony is the pure sim in ./sim.js:
// procedurally carved depths (./cave.js), dwarves who claim jobs off the
// queue and A-star to them, and the attract demo replays the autopilot's
// OWN proven run (./planner.js) tick for tick through the real step().
//
// Layout: 1. proven demo 2. ASCII painters (cached rock/floor layer +
// live glyph layer) 3. fixed-timestep loop (250 ms catch-up cap — the
// heist lesson) 4. input (cursor + tool + tap-to-designate) 5. DEV hook +
// DebugKit 6. React + HUD. The player never touches a dwarf: they post
// jobs, exactly like scripts/outpostcheck.mjs does.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { PRESS, MESSAGES } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { CFG, newRun, step, stateHash } from './sim.js'
import { W, H, ROCK, STAIRS } from './cave.js'
import { plan, autopilot, decide as decideTick } from './planner.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'

const SIM_MS = 1000 / 60
const CW = 15, CH = 22
const PXW = W * CW
const PXH = H * CH

const TOOLS = ['dig', 'farm', 'rally', 'forge']
const TOOLCOL = { dig: '#ff7d5d', farm: '#7ddc5d', rally: '#ffd23e', forge: '#b8c6ff' }

// Two-frame work poses over the shoulder (#7274 art pass): the pick swing and
// the sowing flicker read at a glance in the game's own glyph language; haul
// and rally keep their tint as the signal. Original glyphs, code-drawn.
const POSE = {
    dig: { frames: ['/', '\\'], col: '#ff7d5d' },
    farm: { frames: [',', "'"], col: '#7ddc5d' },
    pick: { frames: [',', "'"], col: '#7ddc5d' },
    eat: { frames: ['.', ','], col: '#ffd23e' },
    forge: { frames: ['=', '-'], col: '#b8c6ff' },   // the hammer stroke (#12786)
}

// Hunger ramp (#12770): the climb to starvation used to be invisible — the
// red tint fired only at hunger 100, the exact tick a dwarf either eats or
// starts its 40-tick countdown. The @ now warms through two bands on the way
// up (amber from 40, hot from 70), keeps the peak red, and flickers alarm-red
// while the starve countdown runs. Render-side only: HUNGER_TICK, STARVE_MAX
// and the eat diversion are the sim's, and stay untouched.
const hungerInk = (hunger, starve, tick) => {
    if (starve > 0) return tick % 20 < 10 ? '#ff2626' : '#ff8a70'
    if (hunger >= CFG.HUNGER_MAX) return '#ff5d5d'
    if (hunger >= 70) return '#ff6f42'
    if (hunger >= 40) return '#ff9e4a'
    return null
}

// Depth for the rock field (#4396): a wide cool value-ramp plus a proximity
// halo. The grain stays a pure function of the tile index; the halo band is a
// pure function of the cave layout (Chebyshev BFS from open ground through
// rock) — so the wall never gambles: same cave, same paint, every seed. But
// now rock touching a dig face sits in a higher band than deep field, and the
// bands are disjoint (face ≥ 7, near 1–3, deep 0), so the face is strictly
// brighter than anything untouched — depth reads at a glance and the field lights up as
// the colony carves into it. All shades cool (blue > red): outpostplay pins
// cool rock, warm zero.
const ROCK_SHADES = [
    '#0f1522', '#151d30', '#1b263d', '#222e49', '#2b3a58',
    '#34425f', '#455478', '#5c6f92', '#7183a8', '#8796bd',
]
const rockGrain = (i) => {
    let h = (i * 2654435761) >>> 0
    h ^= h >>> 13
    h = (h * 1274126177) >>> 0
    h ^= h >>> 16
    // #13486: the final mix is a SIGNED int32 op — `h % 10` could go negative,
    // which silently painted those tiles with the previous tile's fillStyle
    // (fillStyle = undefined is a canvas no-op) and crashes any array index of
    // the tone. Unsigned before the modulo: same cave, same paint, in range.
    return (h >>> 0) % ROCK_SHADES.length
}
// #6582: spatially-coherent grain. A bare per-tile hash made the undug field
// read as confetti — neighbours jumping shades with no mass. Blend a coarse
// 4x4-tile lattice hash (the stratum patch) with the fine tile hash (a one-step
// nudge inside it), so neighbouring tiles share a band and the field reads as
// rock mass. Still a pure function of (x, y): same cave, same paint; the band
// structure rockTone applies is untouched, so the #4396 depth law and the
// cool-rock / warm-zero pins hold.
const grainAt = (x, y) => rockGrain(((y >> 2) * W + (x >> 2)) * 131 + 7) + (rockGrain(y * W + x) & 1)
// Chebyshev ring per rock tile, capped at 3: 1 = touches open ground (dig
// face), 2 = near field, 3 = deep field.
const rockHalo = (t) => {
    const d = new Int8Array(W * H).fill(3)
    let front = []
    for (let i = 0; i < W * H; i++) if (t[i] !== ROCK) front.push(i)
    for (let ring = 1; ring <= 2; ring++) {
        const next = []
        for (const i of front) {
            const x = i % W, y = (i / W) | 0
            for (let oy = -1; oy <= 1; oy++) {
                for (let ox = -1; ox <= 1; ox++) {
                    const nx = x + ox, ny = y + oy
                    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
                    const j = ny * W + nx
                    if (t[j] === ROCK && d[j] > ring) { d[j] = ring; next.push(j) }
                }
            }
        }
        front = next
    }
    return d
}
// Bands are disjoint and strictly ordered: deep = idx 0 < near 1–3 < face 7–9
// (near may reach idx 3, never a face's 7+), so lit rock always reads brighter
// and the untouched field stays quiet behind it (#8384: the old deep band was
// grain % 6, which overlapped the near band and wallpapered the frame).
// #10491: grain % 3 still wallpapered it — three adjacent shades in 4x4 stratum
// blocks read as patchwork slabs at the frame edges, answering the halo instead
// of receding behind it. The look page gives the deep field ONE shade ("the
// darkest slates"): the untouched field is now flat idx 0, and all grain lives
// in the two lit bands where the colony's light actually falls.
// #13279: ring 2 was the last wallpaper. The cave network permeates the 36x20
// map, so "near" was not a collar — it was most of the untouched field, a wide
// mid-slate `#` field that out-shouted the rooms and inverted the look page's
// "warm dirt rooms glowing out of a dark slate rock field". Ring 2 now sits in
// the dark range (idx 1–3, still grained so the field breathes), leaving the
// frame to the lit face band and the warm rooms; bands stay disjoint and
// ordered, and every shade stays cool for outpostplay's pins.
const rockTone = (halo, grain) => (halo === 1 ? 7 + grain % 3 : halo === 2 ? 1 + grain % 3 : 0)

// #5948 mass pass: solid tile bodies behind the glyph field, so the rock reads
// as a mass and dug space reads as carved ground instead of ink on a void.
// Rock bodies are the glyph shade halved — strictly darker than any ink — so
// the #4396 depth law (peak-ink separation) and outpostplay's cool-rock /
// warm-zero pins hold; the halo band still lights the dig face. Floor bodies
// are a warm dark grain (the floor hue), never cool, keeping the floor pin.
// #13490: the bodies lifted from near-black to true warm dirt — the look page's
// "warm dirt rooms glowing out of a dark slate rock field" needs the rooms to
// carry their own warmth before any overlay lands on them, or the bowl can only
// tint a void. Every body still sits strictly under the floor ink (#6b5433) at
// every ring, so the peak-ink separation pin holds.
const shadeHalf = (hex) => {
    const n = parseInt(hex.slice(1), 16)
    return `rgb(${Math.round(((n >> 16) & 255) * 0.5)},${Math.round(((n >> 8) & 255) * 0.5)},${Math.round((n & 255) * 0.5)})`
}
const ROCK_BODIES = ROCK_SHADES.map(shadeHalf)

// Bedding planes + ink banding (#13486 art pass): the rock field was a uniform
// lattice — the `#` ink painted at one constant ink-to-body contrast on every
// tile, deep bodies perfectly flat, nothing crossing the mass horizontally —
// so the constant lattice out-shouted the colony's glyphs and the deep field
// read as a ghost grid over a void instead of "the darkest slates". Two
// draw-only moves, both pure functions of the layout (same cave, same paint):
// (a) ink contrast follows the halo band — the dig face keeps full ink, the
// near field dims 30% toward its own body, the deep field merges 62% so the
// lattice dies into the mass; (b) a cool strata pass: every 3rd row carries a
// bedding plane (a dark groove, a lit lip one row above), hash-eroded per tile
// so it never reads as ruled lines. Every new pixel derives from the cool
// shade ramp, so the cool-rock / warm-zero and peak-ink pins hold.
const hexRgb = (hex) => {
    const n = parseInt(hex.slice(1), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const rgbStr = (a) => `rgb(${Math.round(a[0])},${Math.round(a[1])},${Math.round(a[2])})`
const ROCK_INK_RGB = ROCK_SHADES.map(hexRgb)
const rockBodyRgb = (tone) => ROCK_INK_RGB[tone].map((v) => v * 0.5)
const rockInk = (halo, tone) => {
    const ink = ROCK_INK_RGB[tone]
    const t = halo === 1 ? 0 : halo === 2 ? 0.3 : 0.62
    return rgbStr(ink.map((v, k) => v + (rockBodyRgb(tone)[k] - v) * t))
}
const FLOOR_BODIES = ['#392819', '#42301d', '#2b1e12']

// #11841 candle-light on the warm mass: the dig halo lit the rock only, so every
// dug room read as one flat chocolate slab (ART.md bar 3 — texture, not flat
// fills; the look page's "one light source — the colony's own dig halo"). The lip
// bevel already catches the rim; now the rim's light SPILLS inward — Chebyshev
// rings of floor from the rock face, ring 1 brightest, deep floor untouched — and
// a per-tile strata speck gives the interior the grain the rock field has. Pure
// functions of the cave layout, same law as rockHalo: same cave, same paint.
// Warm-only: the floor stays warm-positive and rock stays warm-zero (pins hold).
// #13490 (round 2, the room interiors): two rings cut the spill off at the room's
// shoulder, so every heart beyond ring 2 sat at raw body — the flat empty brown
// the critique named. The bowl now decays over FOUR rings (ring 1 brightest, a
// dim wash at the room's heart), so a room reads as one lit mass with depth
// instead of a bright collar around a void; the alphas stay under the floor's
// own ink (#6b5433) so the peak-ink separation holds at every ring.
const FLOOR_LIT = ['rgba(0,0,0,0)', 'rgba(126,90,48,0.42)', 'rgba(108,78,42,0.30)', 'rgba(86,62,34,0.20)', 'rgba(62,45,26,0.13)']
const floorRings = (t) => {
    const d = new Int8Array(W * H).fill(5)
    let front = []
    for (let i = 0; i < W * H; i++) if (t[i] === ROCK) front.push(i)
    for (let ring = 1; ring <= 4; ring++) {
        const next = []
        for (const i of front) {
            const x = i % W, y = (i / W) | 0
            for (let oy = -1; oy <= 1; oy++) {
                for (let ox = -1; ox <= 1; ox++) {
                    const nx = x + ox, ny = y + oy
                    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
                    const j = ny * W + nx
                    if (t[j] !== ROCK && d[j] > ring) { d[j] = ring; next.push(j) }
                }
            }
        }
        front = next
    }
    return d
}
// #13490 eroded grain: the old speckle hashed on the low bits of a multiply
// chain whose period in x/y was short, so its dots landed on a ruled lattice —
// the room's own wallpaper, the same failure #13486 cleared on the rock field.
// A Math.imul avalanche kills the period; per-tile density (two tiles in five
// carry nothing) erodes the field so no run of tiles reads as a row, and the
// speck's shade follows the light bowl: grain catches the rim on rings 1-2 and
// settles dark toward the heart. Same law as everything here: a pure function
// of the tile, same cave, same paint.
const floorGrain = (x, y) => {
    let h = (Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263)) >>> 0
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0
    h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0
    return (h ^ (h >>> 16)) >>> 0
}

// #10494 lit lip: the carved edge as a bevel, not a drawn outline. The old
// flat 2px sliver traced one uniform tan rectangle around each room cluster at
// play scale, and irregular boundaries lost it entirely. Every rock-facing
// side now carries three bands — a hot 1px face line where the dig halo
// catches the rim, a warm body under it, and a grain-eroded faint fade — so
// the edge reads as carved stone catching the colony's light (#8384 kept: one
// carved mass against the quiet field). All three are warm (the floor's hue),
// all sit on the DUG tile, so the rock cell stays warm-zero and the dug cell
// stays warm-positive for outpostplay's pins. The hash is a pure function of
// (tile, side): same cave, same paint (#4396 law holds).
const LIP_HOT = '#b8854a'
const LIP_WARM = '#8a6a3d'
const LIP_FADE = '#4a371f'
const lipGrain = (i, side) => {
    let h = (i * 374761393 + (side + 1) * 668265263) >>> 0
    h ^= h >>> 13
    h = (h * 1274126177) >>> 0
    return (h ^ (h >>> 16)) >>> 0
}

let demos = {}
const demoRun = (seed) => {
    if (!demos[seed]) demos[seed] = plan(seed).script
    return demos[seed]
}

const OutpostGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the autopilot runs the colony
    const watchingRef = useRef(false)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.opStage = '1'
        canvas.width = PXW; canvas.height = PXH
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        const bg = document.createElement('canvas')
        bg.width = PXW; bg.height = PXH
        const bgx = bg.getContext('2d')
        let bgDirty = true

        let gs = newRun(0)
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, demoSeed = 0
        let toast = 0, toastMsg = ''
        let denyFlash = null
        // Consequence pass (#9327): the field must show what the sim declares —
        // a fresh cut glows and sheds dust, a fallen dwarve leaves a grave.
        // Transient like denyFlash; warm/neutral ink only so the hue pins hold.
        let digs = [], dust = [], graves = []
        let toolIdx = 0
        let cursor = { x: 12, y: 10 }
        let designTap = null
        const evLog = []

        const DENY_MSG = {
            NOTROCK: 'NOT ROCK', DUP: 'ALREADY MARKED', SEALED: 'NO OPEN SIDE TO SWING',
            OFFMAP: 'OFF THE MAP', NOTGROUND: 'NOT GROUND', DEPOT: 'THAT IS THE DEPOT',
            NOTSTAIRS: 'RALLY ON THE BEACON >', TOOL: 'BAD TOOL',
            BUILT: 'AN ANVIL ALREADY STANDS', NOORE: 'THE DEPOT HAS NO ORE',
        }

        const say = (m) => { toastMsg = m; toast = 160 }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 300) evLog.splice(0, evLog.length - 300)
            for (const e of evts) {
                if (e.type === 'dig') {
                    bgDirty = true; audioController.playNoise(0.05, 0.035)
                    digs.push({ x: e.x, y: e.y, ttl: 45 })
                    if (digs.length > 8) digs.splice(0, digs.length - 8)
                    // Two dust motes, offsets pure functions of the tile (no RNG:
                    // same cave, same paint) rising off the fresh cut.
                    dust.push({ x: e.x, y: e.y, dx: 3 + ((e.x * 7 + e.y * 13) % 3) * 4, ttl: 28 })
                    dust.push({ x: e.x, y: e.y, dx: 5 + ((e.x * 11 + e.y * 5) % 3) * 4, ttl: 24 })
                    if (dust.length > 16) dust.splice(0, dust.length - 16)
                }
                else if (e.type === 'farm') { bgDirty = true; audioController.playTone(320, 0.05, 'triangle', 0.04) }
                else if (e.type === 'pick') audioController.playTone(520, 0.04, 'square', 0.035)
                else if (e.type === 'ore') { say('ORE HAULED'); audioController.playTone(880, 0.07, 'square', 0.05) }
                // The anvil rises (#12786): a spark burst on the cell, the forge
                // cries, and the cached layer repaints with the new structure.
                else if (e.type === 'forge') {
                    bgDirty = true; say('THE FORGE BURNS'); audioController.playSweep(160, 520, 0.25, 'square', 0.055)
                    digs.push({ x: e.x, y: e.y, ttl: 45 })
                    if (digs.length > 8) digs.splice(0, digs.length - 8)
                }
                else if (e.type === 'eat') audioController.playTone(240, 0.04, 'triangle', 0.03)
                else if (e.type === 'rally') { say('ALL TO THE BEACON'); audioController.playSweep(300, 700, 0.4, 'square', 0.06) }
                // #12770 bullet 3: the un-build answers too — the mark lifts
                // off the map (render reads gs.jobs) and the toast + a falling
                // sweep say the order was withdrawn.
                else if (e.type === 'undesignate') { say('DESIGNATION CLEARED'); audioController.playSweep(440, 220, 0.16, 'square', 0.05) }
                else if (e.type === 'unrally') { say('RALLY CALLED OFF'); audioController.playSweep(520, 260, 0.22, 'square', 0.055) }
                else if (e.type === 'descend') { bgDirty = true; demoSeed = gs.baseSeed; audioController.playSweep(600, 120, 0.8, 'sawtooth', 0.08) }
                else if (e.type === 'die') {
                    say('A DWARVE FELL'); audioController.playSweep(200, 60, 0.7, 'sawtooth', 0.09)
                    const d = gs.dwarves.find((q) => q.id === e.id)
                    if (d) { graves.push({ x: d.x, y: d.y, ttl: 150 }); if (graves.length > 4) graves.splice(0, graves.length - 4) }
                }
                else if (e.type === 'deny') {
                    denyFlash = { x: e.x, y: e.y, why: e.why, ttl: 50 }
                    say(DENY_MSG[e.why] || 'THE OUTPOST SAYS NO')
                    audioController.playTone(90, 0.07, 'square', 0.05)
                }
                else if (e.type === 'depth') { say(`DEPTH ${e.depth}`); bgDirty = true }
                else if (e.type === 'win') audioController.playSweep(400, 1600, 0.9, 'square', 0.08)
                else if (e.type === 'lose') audioController.playSweep(300, 50, 1.2, 'sawtooth', 0.1)
            }
        }

        const finish = (win) => {
            setEnd({ win, why: gs.endWhy, depth: gs.depth, ore: gs.ore, alive: gs.dwarves.filter((d) => d.alive).length })
            if (win) {
                const best = JSON.parse(localStorage.getItem('outpost.best') || '{}')
                const k = `s${gs.baseSeed}`
                if (!best[k] || gs.tick < best[k]) { best[k] = gs.tick; localStorage.setItem('outpost.best', JSON.stringify(best)) }
            }
            overAtRef.current = performance.now()
            setMode('over')
        }

        const doSim = (inp) => {
            step(gs, inp)
            handleEvents(gs.events.splice(0))
            if (gs.end) finish(gs.end === 'win')
        }

        const tickDemo = () => {
            const run = demoRun(demoSeed)
            if (gs.end || demoAt >= run.length) { demoSeed = (demoSeed + 1) % 4; gs = newRun(demoSeed); demoAt = 0; bgDirty = true; digs = []; dust = []; graves = [] }
            doSim(run[demoAt++])
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            // #1637 WATCH: the same A-star brain outpostcheck drives with (drive()),
            // reading the live cave — the dwarves dig, mine and farm on their own.
            if (watchingRef.current) { doSim(decideTick(gs)); return }
            const inp = {}
            if (designTap) { inp.tool = TOOLS[toolIdx]; inp.designate = [designTap.x, designTap.y]; designTap = null }
            doSim(inp)
        }

        // ---------------------------------------------------------------- paint ----
        const paintBg = () => {
            bgx.fillStyle = '#07080d'
            bgx.fillRect(0, 0, PXW, PXH)
            bgx.font = `${CH - 6}px monospace`
            bgx.textAlign = 'center'
            const halo = rockHalo(gs.cave.t)
            const flight = floorRings(gs.cave.t)
            // one lip side (#10494): hot face line on the boundary, warm body,
            // and a faint fade on a quarter of sides so the inner edge erodes
            // instead of tracing a machine-straight line. `u` points inward.
            // The glint intensity follows the 4x4 rock stratum lattice, so a
            // straight run of rim catches the halo in patches — light on
            // carved stone, not one continuous stroke (#10494).
            const lip = (i, side, bx, by, bw, bh, ux, uy) => {
                const x = i % W, y = (i / W) | 0
                const patch = lipGrain((y >> 2) * 9 + (x >> 2), side) % 5
                const g = lipGrain(i, side)
                const body = 1 + (g & 1)
                const horiz = side < 2
                bgx.fillStyle = patch < 3 ? LIP_HOT : patch === 3 ? '#a07440' : LIP_WARM
                bgx.fillRect(bx, by, bw, bh)
                bgx.fillStyle = LIP_WARM
                bgx.fillRect(bx + ux, by + uy, horiz ? bw : body, horiz ? body : bh)
                if (g % 4 === 0) {
                    bgx.fillStyle = LIP_FADE
                    bgx.fillRect(bx + ux * (1 + body), by + uy * (1 + body), horiz ? bw : 1, horiz ? 1 : bh)
                }
            }
            for (let y = 0; y < H; y++) {
                for (let x = 0; x < W; x++) {
                    const i = y * W + x
                    const px = x * CW, py = y * CH
                    const t = gs.cave.t[i]
                    if (t === ROCK) {
                        const tone = rockTone(halo[i], grainAt(x, y))
                        bgx.fillStyle = ROCK_BODIES[tone]
                        bgx.fillRect(px, py, CW, CH)
                        // Bedding planes (#13486): a groove row and a lit lip row
                        // per 3-row stratum, eroded per tile so the planes break.
                        const band = y % 3
                        if (band !== 1 && lipGrain(i, 7) % 4 !== 0) {
                            const body = rockBodyRgb(tone)
                            bgx.fillStyle = band === 2 ? rgbStr(body.map((v) => v * 0.55)) : rgbStr(body.map((v) => v * 1.6))
                            bgx.fillRect(px, band === 2 ? py + CH - 1 : py, CW, 1)
                        }
                        bgx.fillStyle = rockInk(halo[i], tone)
                        bgx.fillText('#', px + CW / 2, py + CH - 7)
                        if (gs.cave.ore[i]) { bgx.fillStyle = '#d8b23e'; bgx.fillText('%', px + CW / 2, py + CH - 7) }
                    } else {
                        bgx.fillStyle = FLOOR_BODIES[grainAt(x, y) % FLOOR_BODIES.length]
                        bgx.fillRect(px, py, CW, CH)
                        // Candle-light spill (#11841, deepened #13490): the lip's
                        // light falls into the room as a four-ring bowl — ring 1
                        // brightest, decaying to a dim wash at the room's heart —
                        // plus eroded grain (floorGrain) so the interior carries
                        // the rock field's texture instead of a dot lattice.
                        bgx.fillStyle = FLOOR_LIT[flight[i]]
                        bgx.fillRect(px, py, CW, CH)
                        const g = floorGrain(x, y)
                        const n = g % 5
                        if (n > 0) {
                            const lit = flight[i] <= 2
                            bgx.fillStyle = lit ? '#57422a' : '#3f2d19'
                            bgx.fillRect(px + 2 + ((g >>> 3) % (CW - 4)), py + 3 + ((g >>> 9) % (CH - 6)), 2, 1)
                            if (n > 2) {
                                bgx.fillStyle = lit ? '#3f2d19' : '#57422a'
                                bgx.fillRect(px + 2 + ((g >>> 17) % (CW - 4)), py + 3 + ((g >>> 23) % (CH - 6)), 1, 2)
                            }
                        }
                        // Carved edge (#10494): the lit lip bevel on every
                        // side that touches rock — see LIP_HOT above.
                        if (y > 0 && gs.cave.t[i - W] === ROCK) lip(i, 0, px, py, CW, 1, 0, 1)
                        if (y < H - 1 && gs.cave.t[i + W] === ROCK) lip(i, 1, px, py + CH - 1, CW, 1, 0, -1)
                        if (x > 0 && gs.cave.t[i - 1] === ROCK) lip(i, 2, px, py, 1, CH, 1, 0)
                        if (x < W - 1 && gs.cave.t[i + 1] === ROCK) lip(i, 3, px + CW - 1, py, 1, CH, -1, 0)
                        bgx.fillStyle = t === STAIRS ? '#ffd23e' : '#6b5433'
                        bgx.fillText(t === STAIRS ? '>' : '.', px + CW / 2, py + CH - 7)
                    }
                    if (gs.cave.bush[i]) { bgx.fillStyle = '#2f9e44'; bgx.fillText('*', px + CW / 2, py + CH - 7) }
                    if (gs.farm[i] === 1) { bgx.fillStyle = '#3d7a3d'; bgx.fillText(',', px + CW / 2, py + CH - 7) }
                    // The anvil (#12786): steel H over a tile-local ember wash —
                    // the glow NEVER leaves its own cell, so the cool-rock /
                    // warm-zero pixel pins on neighbouring rock hold.
                    if (gs.forge[i]) {
                        bgx.fillStyle = 'rgba(255,120,40,0.15)'
                        bgx.fillRect(px + 1, py + 1, CW - 2, CH - 2)
                        bgx.fillStyle = '#b8c6ff'
                        bgx.fillText('H', px + CW / 2, py + CH - 7)
                    }
                    // Ripe crop (#10494 gap 2): farm green, not ore gold. The look
                    // page puts gold on workers, ore and the beacon ONLY — a gold
                    // `o` inside a dug room read as ore at play scale, so the crop
                    // joins the farm's green family (seedling `,` -> ripe `o`).
                    if (gs.farm[i] === 2) { bgx.fillStyle = '#7ddc5d'; bgx.fillText('o', px + CW / 2, py + CH - 7) }
                }
            }
            const [dx, dy] = gs.cave.depot
            bgx.fillStyle = '#4ad7ff'
            bgx.fillText('&', dx * CW + CW / 2, dy * CH + CH - 7)
            bgDirty = false
        }

        const paint = () => {
            if (bgDirty) paintBg()
            ctx.clearRect(0, 0, PXW, PXH)
            ctx.drawImage(bg, 0, 0)
            ctx.font = `bold ${CH - 6}px monospace`
            ctx.textAlign = 'center'
            ctx.fillStyle = '#8f96a8'
            for (const j of gs.jobs) {
                if (j.kind === 'dig') { ctx.fillStyle = '#ff7d5d66'; ctx.fillText('x', j.x * CW + CW / 2, j.y * CH + CH - 7) }
                else if (j.kind === 'farm') {
                    // #12770 bullet 2: a designation must read on the map before
                    // a dwarf plants it. The old `"` at 53% alpha vanished at
                    // play scale, so the plot now gets a tilled-soil wash (the
                    // seedling green, dimmed) under a full-alpha `"` — plot
                    // square = designated, quote = farm pending. Green family
                    // stays the farm's; gold is still workers/ore/beacon only.
                    ctx.fillStyle = 'rgba(61, 122, 61, 0.4)'
                    ctx.fillRect(j.x * CW + 1, j.y * CH + 1, CW - 2, CH - 2)
                    ctx.fillStyle = '#7ddc5d'
                    ctx.fillText('"', j.x * CW + CW / 2, j.y * CH + CH - 7)
                }
                else if (j.kind === 'forge') { ctx.fillStyle = '#b8c6ff88'; ctx.fillText('+', j.x * CW + CW / 2, j.y * CH + CH - 7) }
            }
            // #12770 bullet 2 (RALLY half): the call was toast-only — one
            // line, then gone, while the order stood and the colony walked.
            // The beacon's own hue carries the call now: the stairs tile
            // breathes gold under a `!` drawn small above the `>`, so both
            // read in one cell. Pure function of tick, same law as the anvil
            // ember — same cave, same paint. Render-side only; the sim's
            // rally state is untouched.
            if (gs.rally) {
                const sx = gs.cave.stairs[0], sy = gs.cave.stairs[1]
                const px = sx * CW, py = sy * CH
                const a = (0.22 + 0.14 * Math.sin(gs.tick * 0.15)).toFixed(3)
                ctx.fillStyle = `rgba(255,210,62,${a})`
                ctx.fillRect(px + 1, py + 1, CW - 2, CH - 2)
                ctx.font = `bold 11px monospace`
                ctx.fillStyle = '#ffe9a3'
                ctx.fillText('!', px + CW / 2, py + 11)
                ctx.font = `bold ${CH - 6}px monospace`
            }
            // The forge breathes (#12786): one ember pulse per anvil, a pure
            // function of tick and cell — no RNG, same cave, same fire.
            if (gs.forgeN > 0) {
                for (let i = 0; i < W * H; i++) {
                    if (!gs.forge[i]) continue
                    const x = i % W, y = (i - x) / W
                    const a = 0.30 + 0.20 * Math.sin(gs.tick * 0.15 + i * 1.7)
                    ctx.fillStyle = `rgba(255,140,60,${a.toFixed(3)})`
                    ctx.fillRect(x * CW + CW / 2 - 1, y * CH + CH - 5, 2, 2)
                }
            }
            const byTile = new Map()
            for (const d of gs.dwarves) {
                if (!d.alive) continue
                const k = d.y * W + d.x
                const g = byTile.get(k)
                if (g) {
                    g.n++
                    if (d.hunger > g.hunger) g.hunger = d.hunger
                    if (d.starve > g.starve) g.starve = d.starve
                    if (d.carryFood || d.carryOre) g.carry = true
                    if (!g.walker && d.act === 'walk') g.walker = d
                    if (!g.worker && d.act === 'work') g.worker = d
                } else byTile.set(k, {
                    n: 1, hunger: d.hunger, starve: d.starve, carry: !!(d.carryFood || d.carryOre),
                    walker: d.act === 'walk' ? d : null, worker: d.act === 'work' ? d : null,
                })
            }
            for (const [k, g] of byTile) {
                const x = k % W, y = (k - x) / W
                // Pose-driven workers (#7274): a step bob while walking, a slow
                // breath at idle, a contact shadow so nobody floats — render-side
                // only, the sim and its rules are untouched.
                const bob = g.walker ? (g.walker.moveIn + g.walker.id) % 2
                    : ((gs.tick + k) % 48 < 24 ? 0 : -1)
                ctx.fillStyle = 'rgba(4, 6, 10, 0.5)'
                ctx.fillRect(x * CW + 4, y * CH + CH - 5, CW - 8, 2)
                ctx.fillStyle = hungerInk(g.hunger, g.starve, gs.tick) || (g.carry ? '#ffd23e' : '#f2f5ff')
                ctx.fillText('@', x * CW + CW / 2, y * CH + CH - 7 + bob)
                if (g.worker) {
                    const pose = POSE[g.worker.workKind]
                    if (pose) {
                        ctx.font = 'bold 10px monospace'
                        ctx.fillStyle = pose.col
                        ctx.fillText(pose.frames[g.worker.dwell % 2], x * CW + CW / 2 - 3, y * CH + 9)
                        ctx.font = `bold ${CH - 6}px monospace`
                    }
                }
                if (g.n > 1) {
                    ctx.font = 'bold 10px monospace'
                    ctx.fillStyle = '#4ad7ff'
                    ctx.fillText(String(g.n), x * CW + CW - 4, y * CH + 9)
                    ctx.font = `bold ${CH - 6}px monospace`
                }
            }
            // Consequence pass (#9327): fresh-cut glow + dust, and the graves of
            // the fallen. Warm and neutral ink only — the dug cell must stay
            // cool<=1/warm>=1 for the pixel pins, and rock is untouched until dug.
            for (let i = digs.length - 1; i >= 0; i--) {
                const g = digs[i]
                const bx = g.x * CW, by = g.y * CH
                const a = g.ttl / 45
                ctx.fillStyle = `rgba(255,166,77,${(0.5 * a).toFixed(3)})`
                ctx.fillRect(bx + 1, by + 1, CW - 2, CH - 2)
                ctx.fillStyle = `rgba(255,214,130,${(0.42 * a).toFixed(3)})`
                ctx.fillRect(bx + 3, by + 3, CW - 6, CH - 6)
                if (g.ttl > 36) { // the hot spark at the moment of the cut
                    ctx.fillStyle = `rgba(255,240,200,${(0.95 * a).toFixed(3)})`
                    ctx.fillRect(bx + 5, by + 8, 4, 4)
                }
                if (--g.ttl <= 0) digs.splice(i, 1)
            }
            for (let i = dust.length - 1; i >= 0; i--) {
                const m = dust[i]
                // rise factor keeps motes inside the dug cell: rock pins demand
                // warm === 0 on undug neighbours (outpostplay:177)
                ctx.fillStyle = `rgba(201,160,106,${(0.85 * m.ttl / 28).toFixed(3)})`
                ctx.fillRect(m.x * CW + m.dx, m.y * CH + 8 - (28 - m.ttl) * 0.25, 2, 2)
                if (--m.ttl <= 0) dust.splice(i, 1)
            }
            for (let i = graves.length - 1; i >= 0; i--) {
                const gr = graves[i]
                const a = gr.ttl > 40 ? 1 : gr.ttl / 40
                const gx = gr.x * CW + CW / 2, gy = gr.y * CH + CH - 4
                ctx.globalAlpha = 0.85 * a
                ctx.fillStyle = '#9a9a90' // neutral: neither warm nor cool ink
                ctx.fillRect(gx - 1, gy - 10, 2, 8) // upright
                ctx.fillRect(gx - 3, gy - 8, 6, 2) // arms
                ctx.globalAlpha = 1
                if (--gr.ttl <= 0) graves.splice(i, 1)
            }
            if (denyFlash) {
                if (screenRef.current !== 'play' || pausedRef.current) denyFlash = null
                else {
                    const f = denyFlash
                    const bx = f.x * CW, by = f.y * CH
                    ctx.fillStyle = f.ttl % 8 < 4 ? '#ff3b30' : '#8c1d18'
                    ctx.fillRect(bx + 1, by + 1, CW - 2, CH - 2)
                    ctx.fillStyle = '#ffd7d5'
                    ctx.font = 'bold 10px monospace'
                    const msg = DENY_MSG[f.why] || 'NO'
                    const hw = ctx.measureText(msg).width / 2
                    const tx = Math.min(Math.max(bx + CW / 2, hw + 2), PXW - hw - 2)
                    ctx.fillText(msg, tx, by > 14 ? by - 3 : by + CH + 10)
                    ctx.font = `bold ${CH - 6}px monospace`
                    if (--f.ttl <= 0) denyFlash = null
                }
            }
            if (screenRef.current === 'play') {
                ctx.strokeStyle = gs.tick % 40 < 20 ? '#ffffff' : TOOLCOL[TOOLS[toolIdx]]
                ctx.lineWidth = 1.5
                ctx.strokeRect(cursor.x * CW + 1, cursor.y * CH + 1, CW - 2, CH - 2)
                ctx.lineWidth = 1
                ctx.fillStyle = TOOLCOL[TOOLS[toolIdx]]
                ctx.font = `bold 11px monospace`
                ctx.fillText(TOOLS[toolIdx].toUpperCase(), cursor.x * CW + CW / 2, cursor.y * CH - 2)
            }
        }

        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 90) return
            lastHud = now
            const h = hudRef.current
            if (h.depth) h.depth.textContent = `DEPTH ${gs.depth}/${CFG.MAX_DEPTH}`
            if (h.dwarves) h.dwarves.textContent = `@${gs.dwarves.filter((d) => d.alive).length}/${gs.dwarfCap}`
            if (h.food) h.food.textContent = `FOOD ${gs.food}`
            if (h.ore) h.ore.textContent = gs.spent > 0 ? `ORE ${gs.ore} · ${gs.spent} FORGED` : `ORE ${gs.ore}`
            if (h.queue) h.queue.textContent = `JOBS ${gs.jobs.length}`
            if (h.toast) { h.toast.textContent = toastMsg; h.toast.style.opacity = toast > 0 ? '1' : '0' }
            if (toast > 0 && !pausedRef.current) toast--
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)   // world-second catch-up cap
            last = ts
            if (!pausedRef.current) {
                if (contractHoldsLoop()) { acc = 0 }
                else {
                    acc += ft
                    while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
                }
            }
            paint()
            syncHud()
        }

        const startPlay = (seed = 0) => {
            // #1473: honor ?seed=N at the default human-start (tap / any key /
            // Digit1 all begin at seed 0) so a filed report replays this exact
            // outpost. Digit2-4 stay explicit picks — the report always carries
            // the seed the world was actually built with (gs.baseSeed).
            const pin = seedFromQuery()
            if (seed === 0 && pin != null) seed = pin >>> 0
            gs = newRun(seed)
            evLog.length = 0
            toolIdx = 0; designTap = null; denyFlash = null
            digs = []; dust = []; graves = []
            watchingRef.current = false; setWatching(false) // #1637 a new outpost starts in your hands
            cursor = { x: gs.cave.spawn[0], y: gs.cave.spawn[1] + 1 < H - 1 ? gs.cave.spawn[1] + 1 : gs.cave.spawn[1] }
            demoSeed = seed
            bgDirty = true
            setMode('play')
            say('DIG TO THE BEACON — FEED THE COLONY')
            audioController.playSweep(220, 440, 0.25, 'square', 0.07)
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                if (e.code === 'Digit1') return startPlay(0)
                if (e.code === 'Digit2') return startPlay(1)
                if (e.code === 'Digit3') return startPlay(2)
                if (e.code === 'Digit4') return startPlay(3)
                startPlay(0); return
            }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (pausedRef.current) return
            // #1637 WATCH: Y hands the colony to the autopilot; any driving input takes it back.
            if (isWatchKey(e)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (e.code === 'KeyT') { toolIdx = (toolIdx + 1) % TOOLS.length; audioController.playTone(400 + toolIdx * 60, 0.03, 'square', 0.03); return }
            if (e.code === 'ArrowLeft') cursor.x = Math.max(1, cursor.x - 1)
            if (e.code === 'ArrowRight') cursor.x = Math.min(W - 2, cursor.x + 1)
            if (e.code === 'ArrowUp') cursor.y = Math.max(1, cursor.y - 1)
            if (e.code === 'ArrowDown') cursor.y = Math.min(H - 2, cursor.y + 1)
            if (e.code === 'Space') designTap = { x: cursor.x, y: cursor.y }
        }
        const onPointer = (e) => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(0); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (sc !== 'play' || pausedRef.current) return
            // #1637 WATCH: a designation tap is the player driving — hand back first.
            if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
            const r = canvas.getBoundingClientRect()
            if (!r.width || !r.height) return
            const gx = Math.floor(((e.clientX - r.left) / r.width) * W)
            const gy = Math.floor(((e.clientY - r.top) / r.height) * H)
            if (gx >= 0 && gy >= 0 && gx < W && gy < H) { cursor = { x: gx, y: gy }; designTap = { x: gx, y: gy } }
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const s = Math.min(r.width / PXW, r.height / PXH)
            canvas.style.width = `${PXW * s}px`
            canvas.style.height = `${PXH * s}px`
        }
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__opTest = {
                probe: () => ({
                    screen: screenRef.current, tick: gs.tick, depth: gs.depth, seed: gs.baseSeed,
                    dwarves: gs.dwarves.map((d) => ({ id: d.id, x: d.x, y: d.y, act: d.act, kind: d.workKind, hunger: d.hunger, alive: d.alive, carryFood: d.carryFood, carryOre: d.carryOre })),
                    food: gs.food, eaten: gs.eaten, harvested: gs.harvested, rotten: gs.rotten, ore: gs.ore, minedOre: gs.minedOre, spent: gs.spent, forgeN: gs.forgeN, dug: gs.dug,
                    jobs: gs.jobs.map((j) => ({ id: j.id, kind: j.kind, x: j.x, y: j.y, claim: j.claim })),
                    rally: gs.rally, end: gs.end, why: gs.endWhy, tool: TOOLS[toolIdx], cursor: { ...cursor },
                    flash: denyFlash ? { ...denyFlash } : null,
                    cellAt: (x, y) => { const i = y * W + x; return gs.cave ? { t: gs.cave.t[i], bush: gs.cave.bush[i], ore: gs.cave.ore[i], farm: gs.farm[i], forge: gs.forge ? gs.forge[i] : 0 } : null },
                    spawn: gs.cave.spawn, stairs: gs.cave.stairs, depot: gs.cave.depot,
                    evLog: evLog.slice(-140),
                }),
                start: startPlay,
                watching: () => watchingRef.current, // #1637 watchcheck: is the autopilot running the colony?
                hash: () => stateHash(gs),
                cursorTo: (x, y) => { cursor.x = Math.max(1, Math.min(W - 2, x)); cursor.y = Math.max(1, Math.min(H - 2, y)) },
                setTool: (ti) => { toolIdx = ((ti % TOOLS.length) + TOOLS.length) % TOOLS.length },
                designate: (x, y, ti) => { if (ti !== undefined) toolIdx = ti; designTap = { x, y } },
                ticks: (n) => { for (let k = 0; k < n && !gs.end; k++) doSim({}) },
                drive: (n) => { for (let k = 0; k < n && !gs.end; k++) doSim(decideTick(gs)) },
            }
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'outpost',
                buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
                reset: (seed) => startPlay(seed >>> 0),
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; return }
                    if (pad.left) cursor.x = Math.max(1, cursor.x - 1)
                    if (pad.right) cursor.x = Math.min(W - 2, cursor.x + 1)
                    if (pad.up) cursor.y = Math.max(1, cursor.y - 1)
                    if (pad.down) cursor.y = Math.min(H - 2, cursor.y + 1)
                    if (pad.b) toolIdx = (toolIdx + 1) % TOOLS.length
                    if (pad.a) designTap = { x: cursor.x, y: cursor.y }
                    const inp = {}
                    if (designTap) { inp.tool = TOOLS[toolIdx]; inp.designate = [designTap.x, designTap.y]; designTap = null }
                    doSim(inp)
                },
                state: () => ({
                    tick: gs.tick, score: gs.ore, done: !!gs.end,
                    seed: gs.baseSeed, depth: gs.depth, food: gs.food, dug: gs.dug,
                    dwarves: gs.dwarves.filter((d) => d.alive).length, cursor: [cursor.x, cursor.y],
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
            })
            mountDbg({
                title: 'OUTPOST',
                getState: () => [
                    `depth ${gs.depth}/${CFG.MAX_DEPTH}  dwarves ${gs.dwarves.filter((d) => d.alive).length}/${gs.dwarfCap}  food ${gs.food}  ore ${gs.ore}`,
                    `jobs ${gs.jobs.length} (${gs.jobs.map((j) => j.kind).join(',')})  dug ${gs.dug}  eaten ${gs.eaten}  rotten ${gs.rotten}  rally ${gs.rally ? 'YES' : 'no'}`,
                    `tool ${TOOLS[toolIdx]}  cursor ${cursor.x},${cursor.y}  tick ${gs.tick}  end ${gs.end || '-'} ${gs.endWhy || ''}`,
                    gs.dwarves.map((d) => `  dwarf ${d.id} ${d.alive ? `${d.act}/${d.workKind || '-'} @${d.x},${d.y} hunger ${d.hunger}/${CFG.HUNGER_MAX}${d.carryFood ? ` carry ${d.carryFood}` : ''}` : 'DEAD'}`).join('\n'),
                ],
                actions: [
                    {
                        label: 'PROGNOSIS', run: () => {
                            if (gs.end) return `already ${gs.end}`
                            const sim = structuredClone(gs)
                            sim.events = []
                            autopilot(sim, 60 * 60 * 6)
                            return sim.end === 'win'
                                ? `WINNABLE: a fresh autopilot drives THIS exact state to the beacon with ${sim.dwarves.filter((d) => d.alive).length} dwarves in ${(sim.tick - gs.tick) / 60 | 0}s`
                                : `NOT WINNABLE from here: ${sim.end || 'stalled'}`
                        },
                    },
                    { label: 'DROP RATIONS -3', run: () => { const n = Math.min(gs.food, 3); gs.food -= n; return `-${n} food from the depot (hunger is a clock, the ledger will notice)` } },
                    { label: 'STARVE A DWARF', run: () => {
                        const d = gs.dwarves.find((dd) => dd.alive)
                        if (!d) return 'none alive'
                        d.hunger = CFG.HUNGER_MAX; d.starve = CFG.STARVE_MAX - 1
                        return `dwarf ${d.id} is one tick from the end — watch the claim return to the queue`
                    } },
                ],
            })
        }

        // #1473: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.ore, done: !!gs.end, seed: gs.baseSeed, depth: gs.depth }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__opTest) delete window.__opTest; unmountDbg(); unexposeGame() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
            bg.width = 0; bg.height = 0
        }
    }, [setMode])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    const play = screen === 'play'
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* #4393: chrome (GameChrome #437 + WATCH #1637) owns the top band —
                    ARCADE y12-38, FEEDBACK y44-70 (left); PAUSE y12-38, PADS y44-70,
                    WATCH y56-100 (right). The old top-2 row wrote the DEPTH plate
                    straight onto ARCADE. Dock below the tallest stack — Sonar's #3688
                    doctrine as shipped by Beezee #3916. Layout-only. */}
                {/* #5347: left-3 parked the DEPTH plate under the cabinet's left rail —
                    the rail paints over the overlay, so the depth counter never showed
                    in play. Inset past the rails with the published --rail-w (#5160)
                    and wear the legend's shadow so the ledger reads on the rock. */}
                {/* #13495 round 4, bullet 2: the chip row was last in the hierarchy —
                    only DEPTH wore a plate, the other four were small tinted text on
                    the dark field. Every stat now wears the same plate (bg-black/60,
                    1px accent border, bold 13px) so the ledger reads at a glance over
                    the lit colony; DEPTH keeps its brighter yellow as the lead chip. */}
                <div className="absolute left-3 right-3 top-[calc(6.5rem+var(--sat,0px))] portrait:top-[calc(8rem+var(--sat,0px))] flex flex-wrap items-center gap-x-3 gap-y-1.5 text-white font-mono text-[13px]" style={{ left: 'calc(0.75rem + var(--rail-w, 0px))', right: 'calc(0.75rem + var(--rail-w, 0px))', textShadow: '0 1px 0 #000, 0 0 6px #000' }}>
                    <span ref={setHud('depth')} className="border border-yellow-300/70 text-yellow-200 font-bold px-2 py-0.5 rounded bg-black/60">DEPTH 1/3</span>
                    <span ref={setHud('dwarves')} className="border border-sky-300/50 text-sky-100 font-bold px-2 py-0.5 rounded bg-black/60">@4/4</span>
                    <span ref={setHud('food')} className="border border-green-300/50 text-green-200 font-bold px-2 py-0.5 rounded bg-black/60">FOOD 6</span>
                    <span ref={setHud('ore')} className="border border-amber-300/50 text-amber-200 font-bold px-2 py-0.5 rounded bg-black/60">ORE 0</span>
                    <span ref={setHud('queue')} className="border border-red-300/50 text-red-200 font-bold px-2 py-0.5 rounded bg-black/60">JOBS 0</span>
                </div>
                <div ref={setHud('toast')} className="absolute inset-x-0 top-1/4 text-center text-amber-100 font-mono font-bold text-xl transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 12px #f60' }} />
                {/* #10494 gap 2: the legend carries the play-scale tints, so a
                    stranger maps every worker without the footer row. #12770:
                    the climb reads now — amber @ is warming (hunger 40+), hot
                    orange from 70, red @ is hungry at the peak, and a
                    flickering red @ is inside the starve countdown (the sim's
                    own priority order). The cyan pile-digit stays the depot's
                    ink — outpostplay pins it (README: "a cyan count-digit"). */}
                {/* #12766 scout r2: in landscape the pad clusters own the bottom
                    corners (d-pad left, T/A right) and the one-line legend ran
                    under both — the glyph map hid behind the buttons. Below lg
                    the legend becomes a centered column narrow enough to sit in
                    the free middle band; portrait (above the pad) and desktop
                    (no pad) are untouched. */}
                <div data-op-legend="1" className="absolute inset-x-0 bottom-2 portrait:[bottom:calc(0.5rem+var(--vcpad-h,0px))] max-lg:landscape:mx-auto max-lg:landscape:max-w-[25rem] text-center font-mono text-[11px] leading-4 text-white/70" style={{ textShadow: '0 1px 0 #000, 0 0 6px #000' }}>
                    <span style={{ color: '#f2f5ff' }}>@</span> dwarf · <span style={{ color: '#ffd23e' }}>@</span> haul · <span style={{ color: '#ff9e4a' }}>@</span> warming · <span style={{ color: '#ff5d5d' }}>@</span> hungry · <span style={{ color: '#7ddc5d' }}>o</span> crop · <span style={{ color: '#ffd23e' }}>&gt;</span> beacon · <span style={{ color: '#2f9e44' }}>*</span> bush · <span style={{ color: '#d8b23e' }}>%</span> ore · <span style={{ color: '#b8c6ff' }}>H</span> anvil · <span style={{ color: '#4ad7ff' }}>&amp;</span> depot · <span style={{ color: '#ff7d5d' }}>x</span> dig · <span style={{ color: '#7ddc5d' }}>&quot;</span> farm · <span style={{ color: '#ffe9a3' }}>!</span> rally
                </div>
            </div>

            {screen === 'attract' && (
                <>
                    {/* a top-anchored gradient: title-legible, not a flat mask — the colony must read through the lower half.
                        #13495 round 3: the old curve (0.82 → 0.55@22%) still left the surface rows' lit # tiles and the
                        brown floor at ~40% brightness UNDER the text stack — text over the brightest surface in the frame.
                        The plate now holds ~0.85 through the whole stack (title → PRESS → hint → message, ~0-20% of the
                        frame) and falls off faster below, so the colony reads through from the middle down. */}
                    <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.84) 14%, rgba(0,0,0,0.55) 30%, rgba(0,0,0,0.2) 48%, transparent 68%)' }} />
                    <div className="absolute inset-x-0 top-4 text-center pointer-events-none">
                        <h1 className="text-4xl font-black" style={{ color: '#ffe9a3', textShadow: '3px 0 0 #4ad7ff, -3px 0 0 #ff7d5d, 0 10px 24px #000' }}>OUTPOST</h1>
                        <p className="text-white font-mono font-bold mt-2 animate-pulse">{PRESS}</p>
                        <span className="block mt-2 text-xs text-white/50 tracking-widest">{WATCH_ATTRACT_HINT}</span>
                        <AttractMessage className="text-amber-100/80 mt-2 px-8" messages={MESSAGES} />
                    </div>
                </>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${end.win ? 'text-yellow-300' : 'text-red-400'}`}>{end.win ? 'BEACON LIT' : 'THE OUTPOST FELL SILENT'}</h2>
                    <p className="text-lg mb-1">{end.win ? `${end.alive} dwarves reached depth 3` : `${end.why} on depth ${end.depth}`}</p>
                    <p className="text-sm text-amber-200/80 mb-4">ore {end.ore} · every ledger unit accounted for: the same sim, the same jobs, the same dice</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'OUTPOST')} onResume={handleResume} />}
            {/* #1637 WATCH — the autopilot runs the colony; any input takes over. */}
            {play && watching && (
                <WatchToast className="absolute z-50" />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {play && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default OutpostGame
