// METROID-LITE — the arcade shell. Hand-carved cave, everything synthesized at
// runtime: tiles, sprites, the three-LAYER PARALLAX sky, and all audio. The
// issue's second named muscle is parallax, and the renderer's contract for it
// is exact: layer k draws at `cam * LAYERS[k].f` — no more, no less — because
// `scripts/metroidplay.mjs` predicts a star's REAL screen pixel from
// `starScreenX(layer, k, cam)` (metroidplay hardcodes the factors itself, so
// a renderer that scrolls every layer at the camera paints its stars where
// the prediction goes DARK).
//
// Layout: 1. the proven script (planRun — the attract demo IS the flow
// machine's zero-hit win) 2. painter 3. fixed-timestep loop 4. input
// 5. DEV hook 6. React + HUD.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { useRotateHint } from '../../components/useRotateHint'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, NO_GUIDE, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import { GAMES } from '../../config/games'
import { PRESS, MESSAGES } from './attract.js'
import { audioController } from '../../utils/AudioController'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import {
    TS, MW, MH, VIEW_W, VIEW_H, EMPTY, ROCK, CRACK, BULK, SPIKE,
    PLAYER, LAYERS, GROUND_GRACE, makeGame, planRun, step, footCell,
    stateHash, starWorld, starScreenX, tileAt,
} from './sim.js'

const SIM_MS = 1000 / 60
const RIGHT_WALL = MW * TS - VIEW_W
const BOTTOM = MH * TS - VIEW_H
const speck = (x, y) => ((x * 7349 + y * 8453 + x * y * 31) % 11) / 11
// Distant ridges (#8938 art pass): the old 24 hard triangles (60–164 px, screen-
// bottom anchored) poked into every room's airspace and read as foreground
// pyramids inside the cave — the critique's #1 gap. Now a continuous stepped-mesa
// ridgeline pinned to the bottom 30 px: the cave occludes it honestly (it is
// distance), it shows through the shaft column and the hall's open column, and
// its crests (y ≥ 242) stay clear of the metroidplay star-scan band (stars end
// at y ≤ 233 — starWorld caps at VIEW_H − 40, the scan box adds ±2). Two depths:
// a far range at factor 0.12 and the near range at the old 0.28. 2 px steps keep
// the tile plane's hard-edge language (#6857); deterministic speck hashes only.
const RIDGE_COLS = 1000 // 2 px columns over the 2000 px star period — wraps seamlessly
function ridgeProfile(seed, maxH) {
    const prof = new Uint8Array(RIDGE_COLS)
    let i = 0
    let h = 4 + 2 * ((speck(seed, 1) * (maxH / 2 - 2)) | 0)
    let guard = 0
    while (i < RIDGE_COLS && guard++ < 400) {
        const w = 8 + ((speck(seed, i + 2) * 17) | 0)          // plateau 16–48 px wide
        const nh = 4 + 2 * ((speck(seed, i + 7) * (maxH / 2 - 2)) | 0)
        const ramp = Math.min(4, w)                             // 2–8 px stepped ramps between plateaus
        for (let k = 0; k < ramp && i + k < RIDGE_COLS; k++)
            prof[i + k] = h + 2 * Math.round((nh - h) * (k + 1) / ramp / 2)
        for (let k = ramp; k < w && i + k < RIDGE_COLS; k++) prof[i + k] = nh
        i += w
        h = nh
    }
    return prof
}
const RIDGES = [
    { f: 0.12, body: '#0a1120', crest: '#16223c', prof: ridgeProfile(7, 20) },
    { f: 0.28, body: '#0d1526', crest: '#1a2947', prof: ridgeProfile(23, 30) },
]
// Rock material (#5294): four pre-rendered 16×16 variants — base plus dithered
// strata lines (Bayer 4×4, NES-era two-colour dither) plus grain clusters. Built
// once, lazily, from a fixed-seed LCG (no Math.random: the cave stays
// reproducible). The per-tile pick is the speck hash rotated by position, so
// neighbouring tiles rarely repeat a variant and the mass stops reading as flat
// graph paper while the seam/edge language below keeps it coherent.
let rockVariants = null
function rockTiles() {
    if (rockVariants) return rockVariants
    const out = []
    let seed = 0x51ed270b
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
    const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
    for (let v = 0; v < 4; v++) {
        const cv = document.createElement('canvas')
        cv.width = TS; cv.height = TS
        const c2 = cv.getContext('2d')
        c2.fillStyle = '#1e2a42'; c2.fillRect(0, 0, TS, TS)
        // two strata lines per variant at variant-specific depths
        for (let s = 0; s < 2; s++) {
            const b = 3 + ((v * 5 + s * 6) % 9)
            for (let x = 0; x < TS; x++) {
                // #5721: interior tones sit within a few points of the base so
                // the mass stays quiet; the lit top cap carries the edge read
                if (BAYER[x & 3][b & 3] < 10) { c2.fillStyle = '#212d49'; c2.fillRect(x, b, 1, 1) }
                if (BAYER[x & 3][(b + 1) & 3] < 6) { c2.fillStyle = '#19243c'; c2.fillRect(x, b + 1, 1, 1) }
            }
        }
        // three grain clusters: pits + grit, clustered not scattered
        for (let cl = 0; cl < 3; cl++) {
            const cx = (rnd() * 12) | 0, cy = (rnd() * 12) | 0
            const n = 3 + ((rnd() * 3) | 0)
            for (let i = 0; i < n; i++) {
                const gx = 1 + ((cx + ((rnd() * 3) | 0)) % 14)
                const gy = 1 + ((cy + ((rnd() * 3) | 0)) % 14)
                c2.fillStyle = i % 2 ? '#16203a' : '#25334e'
                c2.fillRect(gx, gy, i % 2 ? 2 : 1, 1)
            }
        }
        out.push(cv)
    }
    rockVariants = out
    return out
}

// Pixel-language helpers (#6857 art pass): the tile plane speaks in hard
// axis-aligned rect fills, but the world plane used to draw its shapes as
// anti-aliased vector paths (arc / ellipse / stroke / lineTo) — the one
// language the machine never spoke. These redraw the same shapes as row runs
// and stair steps: same palette, same sizes, same motion, hard edges.
const pxDisc = (ctx, cx, cy, r) => {
    for (let dy = -r; dy <= r; dy++) {
        const w = Math.floor(Math.sqrt(r * r - dy * dy))
        ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1)
    }
}
const pxRing = (ctx, cx, cy, r, t) => {
    const R = Math.round(r)
    for (let dy = -R; dy <= R; dy++) {
        const w = Math.round(Math.sqrt(Math.max(0, R * R - dy * dy)))
        ctx.fillRect(cx - w, cy + dy, t, t)
        ctx.fillRect(cx + w - t + 1, cy + dy, t, t)
    }
}
const pxBlob = (ctx, cx, cy, rx, ry) => {
    const ir = Math.floor(ry)
    for (let dy = -ir; dy <= ir; dy++) {
        const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / ry) * (dy / ry))))
        ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1)
    }
}
const pxDiamond = (ctx, cx, cy, hw, hh) => {
    for (let dy = -hh; dy <= hh; dy++) {
        const w = Math.round(hw * (1 - Math.abs(dy) / hh))
        ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1)
    }
}

// Depth dither (#5976): three ordered-dither patterns (Bayer 4×4, NES-era
// two-colour dither, same language as the rock variants) that darken rock with
// distance from the nearest air-facing face, so the mass carries ambient-
// occlusion volume instead of one flat value from cap to cave bottom. Built
// once per context, lazily, like rockTiles().
let depthPat = null, depthPatCtx = null
function depthPatterns(ctx) {
    if (depthPat && depthPatCtx === ctx) return depthPat
    const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
    // coverage 31% / 56% / 88% / 100%, tones tightening as the dither thickens.
    // #7581 art pass: hue drifts with depth — the near step stays navy, the
    // deep steps rotate toward indigo so the cave bottom reads as a different
    // air than the cave mouth instead of one flat navy value field.
    // #8139 art pass: a fourth, solid deep step + thicker coverage on the near
    // steps — the old ramp sat within a few lum of the #1e2a42 body, so the AO
    // volume was invisible at play scale and the mass read as flat wallpaper.
    const steps = [
        { col: '#1a2540', cut: 5 },
        { col: '#161d3a', cut: 9 },
        { col: '#12142e', cut: 14 },
        { col: '#0b0d1e', cut: 17 },
    ]
    depthPat = steps.map(s => {
        const cv = document.createElement('canvas')
        cv.width = 4; cv.height = 4
        const c2 = cv.getContext('2d')
        c2.fillStyle = s.col
        for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++)
            if (BAYER[x][y] < s.cut) c2.fillRect(x, y, 1, 1)
        return ctx.createPattern(cv, 'repeat')
    })
    depthPatCtx = ctx
    return depthPat
}

// #12835 art pass: the sky-seep wash — a 25%-coverage dither of the declared
// chamfer-lit tone. The look page's light-from-above story lived in the
// palette but not at play scale: rock mass sat in one navy value field, so
// the cave read as a lit wallpaper room. This wash, keyed to the camera's lit
// band, gives the mass its vertical axis (shallow rock catches the seep, deep
// rock keeps the AO sink). Above row 88 it is zero — the probe-pinned dark
// ceiling band (#4269/#6150) stays verbatim dark.
let seepPat = null, seepPatCtx = null
function seepPattern(ctx) {
    if (seepPat && seepPatCtx === ctx) return seepPat
    const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
    const cv = document.createElement('canvas')
    cv.width = 4; cv.height = 4
    const c2 = cv.getContext('2d')
    c2.fillStyle = '#3a4c72'
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++)
        if (BAYER[x][y] < 4) c2.fillRect(x, y, 1, 1)
    seepPat = ctx.createPattern(cv, 'repeat')
    seepPatCtx = ctx
    return seepPat
}

// Cave depth haze (#6150 art pass): the void read as a flat dark fill — an
// 8x8 luma-stddev probe found 78-80% statistically flat blocks across its
// band while the rock mass below carried 0-13%. The #4269 lit mid-band sat
// at 0.62 of VIEW_H (row 169), BELOW the floor line in every camera view, so
// the visible air never saw the lift. The haze is ordered-dither depth fog
// (Bayer 4x4, the same two-colour language as the rock variants and the
// depth dither) ramping in from row 88: the relic-hall sky band the
// metroidplay cheat probes pin dark (<25 lum, rows 30-84) stays untouched,
// and stars draw OVER the haze so their predicted pixels stay crisp.
let hazePat = null, hazePatCtx = null
function hazePattern(ctx) {
    if (hazePat && hazePatCtx === ctx) return hazePat
    const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
    const cv = document.createElement('canvas')
    cv.width = 8; cv.height = 8
    const c2 = cv.getContext('2d')
    // two-tone dither: dark cave air vs a lifted depth tone at ~50% coverage
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        c2.fillStyle = BAYER[x & 3][y & 3] < 8 ? '#13203a' : '#25395c'
        c2.fillRect(x, y, 1, 1)
    }
    hazePat = ctx.createPattern(cv, 'repeat')
    hazePatCtx = ctx
    return hazePat
}

let proven = null
const provenScript = () => {
    if (!proven) {
        const r = planRun()
        proven = r.ok ? r.script : []
    }
    return proven
}

const MetroidGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    // #2187: attract copy over the rotate card's dismiss button fails #1099
    // on phones at CI font widths — get out of the card's way (#1748).
    const rotHint = useRotateHint()
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    // #1637 batch 23 WATCH: planRun's zero-hit win script, replayed on the
    // fresh road it was witnessed on. Script-index junction (Paperboy law):
    // steering desyncs the body from the script, so the seat is fresh-run-only.
    const [watching, setWatching] = useState(false)
    const watchingRef = useRef(false)
    const [canSeat, setCanSeat] = useState(true)
    const canSeatRef = useRef(true)
    const droveRef = useRef(false)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('metroid.board') || '[]') } catch { return [] } }

    // #9620: the cave's A-minor bed — the attract loop rode total silence, and
    // the original's title screen had its soundtrack on. startMusic RESETS the
    // held level (a new track stops the old bed), so the attract swell is set
    // AFTER the start. No cleanup stop here: play keeps this bed running (and
    // lifts it); over and win stop it where they happen. The effect re-runs on
    // every screen change, so over → attract re-seats the bed by itself.
    useEffect(() => {
        if (screen !== 'attract') return undefined
        audioController.startMusic('underground')
        audioController.setMusicLevel(0.45)
        return undefined
    }, [screen])

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.metroidStage = '1'
        canvas.width = VIEW_W; canvas.height = VIEW_H
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        // ---------- world / loop state ----------
        let gs = makeGame()
        let demoAt = 0
        let raf = 0, last = 0, acc = 0
        let toast = 0, toastMsg = ''
        let contractSeed = 0
        let cprev = {}
        const keys = { left: false, right: false, down: false }
        let jumpEdge = false, jumpCut = false, fireEdge = false, bombEdge = false
        const evLog = []
        const hist = []
        // Impact juice (#6622 art pass): renderer-local state ONLY — sim.js
        // stays pure and byte-deterministic (metroidcheck replays it). shake
        // translates the world plane, flash washes the air below the
        // probe-pinned sky band, deathFx drives the three-phase disintegration
        // that replaces the one-frame death vanish. Everything decays per frame.
        let shake = 0, flash = 0, deathFx = null, scarfHist = []

        const cam = () => ({
            x: Math.max(0, Math.min(RIGHT_WALL, Math.round(gs.p.x + gs.p.w / 2 - VIEW_W / 2))),
            y: Math.max(0, Math.min(BOTTOM, Math.round(gs.p.y + gs.p.h / 2 - VIEW_H / 2))),
        })

        const say = (msg) => { toastMsg = msg; toast = 90 }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 240) evLog.splice(0, evLog.length - 240)
            for (const e of evts) {
                if (e.type === 'fire') audioController.playSweep(1200, 500, 0.09, 'square', 0.05)
                // #9616 — the cave's most-pressed action was its only silent
                // one. Rising chirps in the game's square-wave action family:
                // the jump is the shortest, quietest voice (it must not
                // shout); the space jump's second press — the signature move
                // — reads an octave up with a longer tail (480 is the
                // relic's opening register, so the double-jump sounds like
                // the bigger move it is).
                else if (e.type === 'jump') audioController.playSweep(240, 720, 0.12, 'square', 0.05)
                else if (e.type === 'jump2') audioController.playSweep(480, 1440, 0.14, 'square', 0.06)
                else if (e.type === 'bomb') audioController.playTone(180, 0.08, 'triangle', 0.05)
                else if (e.type === 'boom') { audioController.playNoise(0.3, 0.12); audioController.playSweep(160, 40, 0.35, 'sawtooth', 0.09); shake = Math.max(shake, 4); audioController.duckMusic(0.35, 0.5) } // #9620: the bed dips for the blast
                else if (e.type === 'crack') { audioController.playNoise(0.12, 0.07); shake = Math.max(shake, 2) }
                else if (e.type === 'bulk') { audioController.playNoise(0.25, 0.11); audioController.playSweep(300, 60, 0.3, 'square', 0.07); shake = Math.max(shake, 3); audioController.duckMusic(0.35, 0.5) }
                else if (e.type === 'item') { audioController.playSweep(660, 1760, 0.25, 'square', 0.08); say(e.label + ' ACQUIRED') }
                // #12531: the tank is the run's survivability upgrade — a bigger,
                // brighter fanfare than a door item, and the toast names the growth.
                else if (e.type === 'tank') { audioController.playSweep(523, 2093, 0.32, 'square', 0.09); audioController.playTone(1046, 0.22, 'square', 0.05); say('ENERGY TANK — MAX ENERGY UP') }
                else if (e.type === 'save') { audioController.playTone(880, 0.12, 'sine', 0.06); audioController.playTone(1320, 0.18, 'sine', 0.05); say('BEACON SYNCED') }
                else if (e.type === 'hit') { audioController.playNoise(0.15, 0.09); audioController.playSweep(240, 70, 0.25, 'sawtooth', 0.07); shake = Math.max(shake, 3); flash = Math.max(flash, 0.5); audioController.duckMusic(0.4, 0.35) } // #9620: a hit ducks the bed under the impact
                else if (e.type === 'die') {
                    audioController.playDeath()
                    shake = 6; flash = 0.9
                    // death disintegration state (#6622): the sim freezes the
                    // body for PLAYER.respawn ticks, so shards fly from here.
                    // Deterministic shard table — no Math.random, so the burst
                    // is identical every death and stays pixel-honest.
                    deathFx = {
                        x: gs.p.x, y: gs.p.y, t: gs.tick,
                        shards: Array.from({ length: 16 }, (_, i) => {
                            const a = (i / 16) * Math.PI * 2 + speck(i, 3) * 0.6
                            const sp = 1.5 + speck(i, 7) * 2.3
                            return {
                                vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.5,
                                s: speck(i, 11) > 0.55 ? 3 : 2,
                                c: ['#f7a24b', '#dfe6ee', '#e67e22', '#ffd257'][i % 4],
                            }
                        }),
                    }
                }
                else if (e.type === 'respawn') {
                    audioController.playSweep(220, 880, 0.4, 'triangle', 0.07)
                    // #9620: playDeath() stops the bed (death outranks the
                    // music) — RECOVERED must bring it back, at whatever level
                    // the pause state dictates.
                    audioController.startMusic('underground')
                    audioController.setMusicLevel(pausedRef.current ? 0.15 : 1)
                    say('RECOVERED AT LAST BEACON'); deathFx = null
                }
                else if (e.type === 'kill') audioController.playNoise(0.1, 0.06)
                else if (e.type === 'relic') { audioController.playSweep(440, 1760, 0.7, 'square', 0.09); say('THE RELIC IS YOURS'); audioController.duckMusic(0.5, 0.6) } // #9620: the relic sweep peaks over the bed, then finish() silences it
            }
        }

        const finish = () => {
            const sc = gs.score
            setEnd({ score: sc, deaths: gs.deaths })
            if (sc > 0) localStorage.setItem('metroid.board', JSON.stringify([...board(), { score: sc, deaths: gs.deaths, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            if (watchingRef.current) { watchingRef.current = false; setWatching(false) } // #1637 the route ends with the relic — silent release
            audioController.stopMusic() // #9620: the relic is the last note — over rides the win's silence
            setMode('over')
        }

        const doSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') {
                const script = provenScript()
                if (demoAt >= script.length) {
                    if (demoAt >= script.length + 150) { gs = makeGame(); demoAt = 0; evLog.length = 0; shake = 0; flash = 0; deathFx = null }
                    demoAt++
                    if (!gs.end) step(gs, {})
                    return
                }
                const inp = script[demoAt++]
                step(gs, inp)
                handleEvents(gs.events)
                if (gs.end === 'win') { demoAt = script.length }
                return
            }
            if (sc !== 'play') return
            const before = gs.events.length
            // #1637 batch 23 WATCH — script-INDEX junction (Paperboy law): the
            // script is planRun's own zero-hit win (metroidcheck replays it to
            // RELIC RECOVERED with ZERO hits), indexed by the fresh road's tick
            // counter. The cave is deterministic — same inputs at the same tick
            // mean the same physics — so the replay is honest only while nobody
            // has steered; droveRef closes the seat for good until restart.
            let inp
            if (watchingRef.current) {
                const script = provenScript()
                if (!gs.end && gs.tick < script.length) inp = script[gs.tick]
                else { watchingRef.current = false; setWatching(false) } // road outran the witness — release
            }
            if (!watchingRef.current) {
                const rr = !gs.end && !droveRef.current // #1650: mirror the honest junction on the pill (fresh road = seatable; the seat re-anchors to tick 0)
                if (rr !== canSeatRef.current) { canSeatRef.current = rr; setCanSeat(rr) }
            }
            step(gs, inp || {
                left: keys.left, right: keys.right, down: keys.down,
                jumpEdge, jumpCut, fireEdge, bombEdge,
            })
            handleEvents(gs.events.slice(before))
            if (jumpEdge) dbg.jumps++
            if (fireEdge || bombEdge) dbg.fire++
            jumpEdge = false; jumpCut = false; fireEdge = false; bombEdge = false
            hist.push([gs.tick, Math.round(gs.p.x), Math.round(gs.p.y), gs.p.onGround ? 1 : 0, gs.p.dbl ? 1 : 0, jumpEdge ? 1 : 0, jumpCut ? 1 : 0, gs.dead, gs.end ? 1 : 0])
            if (hist.length > 220) hist.shift()
            if (gs.end === 'win') finish()
        }

        // ---------- painter ----------
        const paint = () => {
            const c = cam()
            // #4269 art pass: the void read flat #05070d at desktop scale. The
            // cavern glows a lit mid-band (where every camera keeps its action)
            // and fades dark at ceiling and floor. Ceiling stays dark on purpose:
            // metroidplay probes the hall sky band (screen rows 30-84) and demands
            // any star-less pixel there stay dark (<25 lum) — the lift lives below.
            // #6150: the lit stop moves 0.62 -> 0.50 (row 136) so the lift
            // lands INSIDE the air band the camera actually keeps; rows 0-89
            // keep the old dark ramp verbatim (the probe band, <25 lum).
            const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H)
            sky.addColorStop(0, '#070b13'); sky.addColorStop(0.33, '#0b1322')
            sky.addColorStop(0.5, '#1b2c47'); sky.addColorStop(0.78, '#12203a')
            sky.addColorStop(1, '#0b1424')
            ctx.fillStyle = sky
            ctx.fillRect(0, 0, VIEW_W, VIEW_H)
            // #6150: depth haze — dithered fog below the probe-pinned band,
            // ramping in toward the floor line, with a slow cave breath.
            const haze = hazePattern(ctx)
            const breathe = 0.92 + 0.08 * Math.sin(gs.tick / 80)
            for (let y = 88; y < VIEW_H; y += 8) {
                ctx.globalAlpha = Math.min(0.62, ((y - 88) / 56) * 0.62) * breathe
                ctx.fillStyle = haze
                ctx.fillRect(0, y, VIEW_W, 8)
            }
            ctx.globalAlpha = 1
            // parallax stars: layer k MUST scroll at exactly LAYERS[k].f —
            // metroidplay samples the predicted pixel and fails the paint if
            // a layer moves at the camera's rate instead.
            // #4269: the twinkle bottomed at 0.33×layer alpha — the far dots died
            // to near-black at desktop scale. Higher floor, same crest, same factors.
            for (let li = 0; li < LAYERS.length; li++) {
                const L = LAYERS[li]
                ctx.fillStyle = L.color
                for (let k = 0; k < L.n; k++) {
                    const sx = starScreenX(li, k, c.x)
                    if (sx >= VIEW_W) continue
                    const s = starWorld(li, k)
                    // #11927 rung-7 collar: the rim dots were stars whose whole
                    // honest box (metroidplay's ±3,±2 exclusion) sat in the air
                    // gap above a cap — tiles never hid them, yet they clung to
                    // the rock edge. Skip a star when a non-air tile sits in its
                    // box grown 1 px each side (±4,±3), the same screen→world→
                    // tile mapping the probe's mx() uses. (A 2 px ±5,±4 collar
                    // was tried first: it skipped the layer-2 pinned star whose
                    // ceiling row sits 4 px above, dropping byLayer[2] to 0 —
                    // metroidplay 28/29; the 1 px growth is the largest that
                    // keeps every layer's hall candidate alive.) No prediction
                    // moves (y factors untouched); this DOES diverge from
                    // metroidplay's exclusion set, so `npm run metroidplay`
                    // gates the merge.
                    const gx0 = Math.floor((c.x + sx - 4) / TS), gx1 = Math.floor((c.x + sx + 4) / TS)
                    const gy0 = Math.floor((c.y + s.y - 3) / TS), gy1 = Math.floor((c.y + s.y + 3) / TS)
                    let near = false
                    for (let tx = gx0; tx <= gx1 && !near; tx++)
                        for (let ty = gy0; ty <= gy1; ty++)
                            if (tileAt(gs.world.grid, tx, ty) !== EMPTY) near = true
                    if (near) continue
                    const tw = 0.7 + 0.3 * Math.sin(gs.tick / 20 + k * 2 + li)
                    ctx.globalAlpha = (0.65 + li * 0.15) * tw
                    ctx.fillRect(Math.floor(sx), s.y, Math.max(2, li + 1), Math.max(2, li + 1))
                }
            }
            ctx.globalAlpha = 1
            // distant ridges behind the stars (also parallaxed) — #8938: stepped
            // mesas pinned to the bottom 30 px, far range first so the near one
            // overlaps. Screen-column walk, 2 px steps, wrapped over the star
            // period so the range scrolls seamlessly at its own factor.
            for (const R of RIDGES) {
                for (let sx = 0; sx < VIEW_W; sx += 2) {
                    const col = ((Math.floor((sx + c.x * R.f) / 2) % RIDGE_COLS) + RIDGE_COLS) % RIDGE_COLS
                    const hgt = R.prof[col]
                    if (!hgt) continue
                    ctx.fillStyle = R.body
                    ctx.fillRect(sx, VIEW_H - hgt, 2, hgt)
                    // sky-lit crest: the top 2 px of every column in the cooler
                    // distance tone (atmospheric perspective, #7581)
                    ctx.fillStyle = R.crest
                    ctx.fillRect(sx, VIEW_H - hgt, 2, 2)
                }
            }
            // Impact shake (#6622): translate the WORLD plane only — sky, haze,
            // stars and ridges stay pinned, because metroidplay predicts their
            // pixels against the camera (the parallax law). Integer offsets keep
            // the pixel grid honest; the shake decays in paint()'s tail.
            const shx = shake > 0 ? Math.round((speck(gs.tick * 3 + 1, 17) * 2 - 1) * shake) : 0
            const shy = shake > 0 ? Math.round((speck(gs.tick * 3 + 5, 29) * 2 - 1) * shake * 0.6) : 0
            ctx.save()
            if (shx || shy) ctx.translate(shx, shy)
            // tiles
            const x0 = Math.floor(c.x / TS), x1 = Math.ceil((c.x + VIEW_W) / TS)
            const y0 = Math.floor(c.y / TS), y1 = Math.ceil((c.y + VIEW_H) / TS)
            // Depth field (#5976): chamfer distance from the nearest air-facing
            // face over the padded visible window — renderer-side only, sim.js
            // stays pure and byte-deterministic. 0 = surface tile, grows into
            // the mass; tileAt answers ROCK off-grid so map borders stay solid.
            const PAD = 12
            const dx0 = Math.max(0, x0 - PAD), dx1 = Math.min(MW - 1, x1 + PAD)
            const dy0 = Math.max(0, y0 - PAD), dy1 = Math.min(MH - 1, y1 + PAD)
            const dw = dx1 - dx0 + 1
            const depth = new Int16Array(dw * (dy1 - dy0 + 1)).fill(999)
            const didx = (x, y) => (y - dy0) * dw + (x - dx0)
            for (let y = dy0; y <= dy1; y++) for (let x = dx0; x <= dx1; x++)
                if (tileAt(gs.world.grid, x, y) !== ROCK) depth[didx(x, y)] = 0
            for (let pass = 0; pass < 2; pass++) {
                const fwd = pass === 0
                const ys = fwd ? dy0 : dy1, ye = fwd ? dy1 : dy0, ystep = fwd ? 1 : -1
                const xs = fwd ? dx0 : dx1, xe = fwd ? dx1 : dx0, xstep = fwd ? 1 : -1
                for (let y = ys; y !== ye + ystep; y += ystep) for (let x = xs; x !== xe + xstep; x += xstep) {
                    const i = didx(x, y)
                    if (depth[i] === 0) continue
                    let m = depth[i]
                    if (fwd) {
                        if (x > dx0 && depth[i - 1] + 10 < m) m = depth[i - 1] + 10
                        if (y > dy0 && depth[i - dw] + 10 < m) m = depth[i - dw] + 10
                        if (x > dx0 && y > dy0 && depth[i - dw - 1] + 14 < m) m = depth[i - dw - 1] + 14
                        if (x < dx1 && y > dy0 && depth[i - dw + 1] + 14 < m) m = depth[i - dw + 1] + 14
                    } else {
                        if (x < dx1 && depth[i + 1] + 10 < m) m = depth[i + 1] + 10
                        if (y < dy1 && depth[i + dw] + 10 < m) m = depth[i + dw] + 10
                        if (x < dx1 && y < dy1 && depth[i + dw + 1] + 14 < m) m = depth[i + dw + 1] + 14
                        if (x > dx0 && y < dy1 && depth[i + dw - 1] + 14 < m) m = depth[i + dw - 1] + 14
                    }
                    depth[i] = m
                }
            }
            const depthAt = (tx, ty) => (tx < dx0 || tx > dx1 || ty < dy0 || ty > dy1
                ? 99 : Math.min(99, depth[didx(tx, ty)] / 10))
            const dPats = depthPatterns(ctx)
            const seep = seepPattern(ctx)
            for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
                const t = tileAt(gs.world.grid, tx, ty)
                if (t === EMPTY) continue
                const px = tx * TS - c.x, py = ty * TS - c.y
                if (t === ROCK) {
                    // Coherent rock material: pre-rendered dithered variants
                    // (#5294 — the flat #1e2a42 base + sub-pixel specks read as
                    // graph paper at play scale), mortar seams only between rock
                    // tiles, a lit top edge where rock faces open air, a dark
                    // outline on air-facing sides.
                    const grid = gs.world.grid
                    const openTop = tileAt(grid, tx, ty - 1) !== ROCK
                    const openBot = tileAt(grid, tx, ty + 1) !== ROCK
                    const openL = tileAt(grid, tx - 1, ty) !== ROCK
                    const openR = tileAt(grid, tx + 1, ty) !== ROCK
                    // variant pick: speck hash rotated by position so adjacent
                    // tiles rarely repeat; deterministic, no Math.random
                    ctx.drawImage(rockTiles()[(speck(tx + 3, ty + 5) * 4) | 0], px, py)
                    // depth dither (#5976): the mass darkens with distance from
                    // the nearest air-facing face — ordered-dither AO volume in
                    // the era palette; seams, cap and strata draw over it
                    const dep = depthAt(tx, ty)
                    if (dep >= 3) {
                        // #8139: four-step ramp — the deep step reaches solid
                        // dark so the cave bottom actually sinks in value
                        ctx.fillStyle = dep >= 11 ? dPats[3] : dep >= 7 ? dPats[2] : dep >= 4 ? dPats[1] : dPats[0]
                        ctx.fillRect(px, py, TS, TS)
                    }
                    // #12835: the sky-seep lift — a cool dither wash over the
                    // body, peak at the camera's lit band (row 152), gone by
                    // row 88/216 so the probe band and the deep sink are
                    // untouched. Seams, strata and the lit cap draw over it,
                    // so the cap stays the brightest edge on the plane.
                    if (py >= 88 && py <= 216) {
                        ctx.globalAlpha = 0.2 * (1 - Math.abs(py - 152) / 64)
                        ctx.fillStyle = seep
                        ctx.fillRect(px, py, TS, TS)
                        ctx.globalAlpha = 1
                    }
                    // row-level strata (#5409): one dithered band per rock row,
                    // continuous across neighbouring tiles, so the mass reads as
                    // sedimentary rock instead of isolated per-tile patches
                    // #5721: strata specks sparser and nearer the base tone —
                    // interior texture whispers so the lit cap below reads loud
                    if (speck(17, ty * 13 + 5) > 0.55) {
                        const b = 4 + ((speck(3, ty * 29 + 7) * 8) | 0)
                        ctx.fillStyle = '#1f2b46'
                        for (let x = 0; x < TS; x++) if (speck(tx * 31 + x, b) > 0.62) ctx.fillRect(px + x, py + b, 1, 1)
                        ctx.fillStyle = '#172135'
                        for (let x = 1; x < TS; x += 2) if (speck(tx * 13 + x, b + 3) > 0.7) ctx.fillRect(px + x, py + b + 1, 1, 1)
                    }
                    // room-scale strata beds (#8139): every few rock rows one
                    // sedimentary bed line runs across the mass — dark over
                    // faint light, with per-row jitter and drop-outs so the
                    // rhythm never reads as a ruling line. Large-scale value
                    // structure under the per-tile speckle.
                    if (!openTop && (ty % 5 === 2) && speck(23, ty * 3) > 0.25) {
                        const by = py + 2 + (speck(5, ty) > 0.5 ? 1 : 0)
                        ctx.fillStyle = '#131b2f'
                        ctx.fillRect(px, by, TS, 1)
                        ctx.fillStyle = '#182338'
                        ctx.fillRect(px, by + 1, TS, 1)
                    }
                    // rare hairline crack
                    if (speck(tx + 5, ty + 2) > 0.85) {
                        ctx.fillStyle = '#121a2e'
                        ctx.fillRect(px + 4, py + 3, 1, 4)
                        ctx.fillRect(px + 5, py + 7, 1, 3)
                        ctx.fillRect(px + 6, py + 10, 1, 3)
                    }
                    // mortar seams only between rock tiles (brick language), but
                    // staggered so the mass never reads as graph paper (#5409:
                    // full-length seams on BOTH axes did). Beds stay long runs
                    // with rare chip gaps; head joints are half-height and
                    // alternate by row parity, so no vertical line runs true.
                    // #8139: head joints thinned to a minority of tiles and bed
                    // seams chip at per-tile offsets — at 84% joint density the
                    // mass read as regular wallpaper at play scale.
                    ctx.fillStyle = '#141d31'
                    if (!openR) {
                        if (speck(tx * 7 + 1, ty * 3 + 1) > 0.62) {
                            // head joint: rare; half-height on odd rows, full on even
                            if (ty & 1) ctx.fillRect(px + TS - 1, py + 8, 1, 8)
                            else ctx.fillRect(px + TS - 1, py, 1, TS)
                        }
                    }
                    if (!openBot) {
                        const gp = speck(tx * 3 + 1, ty * 7 + 1)
                        if (gp > 0.55) {
                            // chip gap at a tile-dependent offset: the bed seam
                            // breaks instead of ruling straight across the mass
                            const g = 4 + ((speck(tx * 11 + 2, ty * 5 + 3) * 8) | 0)
                            ctx.fillRect(px, py + TS - 1, g, 1)
                            ctx.fillRect(px + g + 3, py + TS - 1, TS - g - 3, 1)
                        } else ctx.fillRect(px, py + TS - 1, TS, 1)
                    }
                    // dark shadow under ledges; air-facing vertical sides get a
                    // lit chamfer instead of a flat dark outline (#5976: light
                    // from upper-left — left face lit, right face in mid shade —
                    // so cave walls read as carved faces, not paper edges)
                    ctx.fillStyle = '#0a1120'
                    if (openBot) ctx.fillRect(px, py + TS - 2, TS, 2)
                    if (openL) {
                        ctx.fillStyle = '#3a4c72'
                        ctx.fillRect(px, py, 1, TS)
                        ctx.fillStyle = '#2c3c5e'
                        ctx.fillRect(px + 1, py, 1, TS)
                    }
                    if (openR) {
                        ctx.fillStyle = '#263554'
                        ctx.fillRect(px + TS - 1, py, 1, TS)
                    }
                    // lit top edge where the tile faces open air (platform read):
                    // per-column highlight height + rare chip bite, so a ledge
                    // reads as broken rock, not a ruler line (#5409)
                    if (openTop) {
                        for (let x = 0; x < TS; x++) {
                            if (speck(tx * 5 + x, ty + 11) > 0.88) {
                                ctx.fillStyle = '#101828'
                                ctx.fillRect(px + x, py, 1, 2)
                                continue
                            }
                            // #5721: the lit cap out-values the quieted interior
                            // (#43567c vs ~#1e2a42 body) so a standable surface
                            // is the brightest edge on the play plane
                            // #7581: a 1px sky rim on the very top row — the cap
                            // catches direct light, its shoulder falls to the old
                            // cap tone, so a ledge reads lit-from-above instead
                            // of merely "lighter than rock"
                            const h = 1 + (speck(tx * 3 + x, ty + 7) > 0.6 ? 1 : 0)
                            ctx.fillStyle = '#43567c'
                            ctx.fillRect(px + x, py + 1, 1, h)
                            ctx.fillStyle = '#2e3e60'
                            ctx.fillRect(px + x, py + 1 + h, 1, 1)
                            // #12835: the fall-off skirt — the shoulder lands on
                            // a chamfer-shade row before the body tone, so a lit
                            // cap sinks into cool shadow over four rows instead
                            // of dropping straight to body (the declared
                            // "lit on top, shadow below" read at play scale)
                            ctx.fillStyle = '#263554'
                            ctx.fillRect(px + x, py + 2 + h, 1, 1)
                            ctx.fillStyle = '#6d84b4'
                            ctx.fillRect(px + x, py, 1, 1)
                        }
                    }
                } else if (t === SPIKE) {
                    ctx.fillStyle = '#38111a'
                    ctx.fillRect(px, py + TS - 5, TS, 5)
                    ctx.fillStyle = '#c0392b'
                    for (let k = 0; k < 4; k++) {
                        // #6857: pixel spike — 1px rows widening downward
                        for (let i = 0; i < TS - 4; i++) {
                            const hw = Math.min(2, Math.floor((i / (TS - 5)) * 2 + 0.5))
                            ctx.fillRect(px + k * 4 + 2 - hw, py + 1 + i, hw * 2 + 1, 1)
                        }
                    }
                } else if (t === CRACK) {
                    ctx.fillStyle = '#4a3320'
                    ctx.fillRect(px, py, TS, TS)
                    // #6857: cracks as 1px stair steps, keyline as four rects
                    ctx.fillStyle = '#e67e22'
                    const seg = (x0, y0, x1, y1) => {
                        const n = Math.max(Math.abs(y1 - y0), 1)
                        for (let i = 0; i <= n; i++) {
                            ctx.fillRect(px + Math.round(x0 + (x1 - x0) * i / n), py + y0 + Math.round((y1 - y0) * i / n), 1, 1)
                        }
                    }
                    seg(3, 1, 7, 8); seg(7, 8, 4, 15)
                    seg(11, 2, 9, 9); seg(9, 9, 13, 14)
                    ctx.fillStyle = 'rgba(0,0,0,.6)'
                    ctx.fillRect(px, py, TS, 1); ctx.fillRect(px, py + TS - 1, TS, 1)
                    ctx.fillRect(px, py, 1, TS); ctx.fillRect(px + TS - 1, py, 1, TS)
                } else if (t === BULK) {
                    ctx.fillStyle = '#1d4d3a'
                    ctx.fillRect(px, py, TS, TS)
                    ctx.fillStyle = '#2e7d5b'
                    ctx.fillRect(px + 2, py + 2, TS - 4, TS - 4)
                    ctx.fillStyle = '#123527'
                    ctx.fillRect(px + 3, py + 3, 2, 2); ctx.fillRect(px + TS - 5, py + 3, 2, 2)
                    ctx.fillRect(px + 3, py + TS - 5, 2, 2); ctx.fillRect(px + TS - 5, py + TS - 5, 2, 2)
                }
            }
            // beacons
            for (const b of gs.world.beacons) {
                const px = Math.round(b.x * TS + 8 - c.x), py = Math.round(b.y * TS + 16 - c.y)
                const on = gs.save.x === b.x && gs.save.y === b.y
                // #7581: light pool on the ground under the beacon — the cave's
                // one warm accent. An active beacon spills amber onto the floor;
                // an idle one leaves only a faint cold wash. Pixel blob, the
                // same hard-edge language as the rest of the plane.
                ctx.fillStyle = on ? 'rgba(255,176,64,0.22)' : 'rgba(140,180,220,0.08)'
                pxBlob(ctx, px, py + 3, 19, 5)
                ctx.fillStyle = '#39404f'
                ctx.fillRect(px - 2, py - 20, 4, 20)
                const pulse = on ? 0.75 + 0.25 * Math.sin(gs.tick / 8) : 0.5 + 0.15 * Math.sin(gs.tick / 25)
                ctx.fillStyle = on ? `rgba(255,190,70,${pulse.toFixed(2)})` : `rgba(150,190,220,${pulse.toFixed(2)})`
                pxDisc(ctx, px, py - 22, 5)
                // #6857: the halo is a pixel ring stepping one px every 4 ticks
                ctx.fillStyle = on ? 'rgba(255,190,70,0.35)' : 'rgba(150,190,220,0.3)'
                pxRing(ctx, px, py - 22, 9 + Math.floor((gs.tick % 30) * 0.25), 1)
            }
            // items
            for (const it of gs.world.items) {
                if (it.taken) continue
                const px = Math.round(it.x * TS + 8 - c.x)
                const py = Math.round(it.y * TS + 8 - c.y + Math.sin(gs.tick / 14) * 2)
                ctx.fillStyle = 'rgba(0,0,0,0.35)'
                ctx.fillRect(px - 8, py - 8, 16, 16)
                ctx.fillStyle = it.id === 'beam' ? '#39d2ff' : it.id === 'bomb' ? '#ff9f43' : '#ff5cf5'
                pxDisc(ctx, px, py, 6)
                ctx.fillStyle = '#0b1020'
                if (it.id === 'beam') ctx.fillRect(px - 4, py - 1, 8, 2)
                else if (it.id === 'bomb') { ctx.fillRect(px - 1, py - 6, 2, 4) } else { ctx.fillRect(px - 3, py - 3, 6, 2); ctx.fillRect(px - 3, py + 1, 6, 2) }
            }
            // energy tank: a green canister with a health cross — the cave's
            // survivability upgrade (#12531). Stacked axis-aligned runs, the
            // same hard-edge language as the rest of the plane; green keeps it
            // a fourth colour apart from the beam/bomb/jump discs.
            for (const tk of gs.world.tanks) {
                if (tk.taken) continue
                const px = Math.round(tk.x * TS + 8 - c.x)
                const py = Math.round(tk.y * TS + 8 - c.y + Math.sin(gs.tick / 14) * 2)
                ctx.fillStyle = 'rgba(0,0,0,0.35)'
                ctx.fillRect(px - 8, py - 8, 16, 16)
                // capsule: rounded top and bottom via stacked runs
                ctx.fillStyle = '#25e07c'
                ctx.fillRect(px - 3, py - 8, 6, 2)
                ctx.fillRect(px - 5, py - 6, 10, 12)
                ctx.fillRect(px - 3, py + 6, 6, 2)
                // cap band + base band
                ctx.fillStyle = '#0e7a44'
                ctx.fillRect(px - 3, py - 8, 6, 2)
                ctx.fillRect(px - 5, py + 4, 10, 2)
                // lit left edge
                ctx.fillStyle = '#8affc4'
                ctx.fillRect(px - 4, py - 5, 2, 8)
                // health cross
                ctx.fillStyle = '#eafff3'
                ctx.fillRect(px - 1, py - 3, 2, 6)
                ctx.fillRect(px - 3, py - 1, 6, 2)
            }
            // relic: a pulsing gold shard
            {
                const r = gs.world.relic
                const px = Math.round(r.x * TS + 8 - c.x), py = Math.round(r.y * TS + 8 - c.y)
                const a = 0.6 + 0.4 * Math.sin(gs.tick / 9)
                ctx.fillStyle = `rgba(255,215,80,${a.toFixed(2)})`
                pxDiamond(ctx, px, py, 5, 8)
                ctx.fillStyle = `rgba(255,240,180,${(a * 0.5).toFixed(2)})`
                pxRing(ctx, px, py, 11 + Math.floor((gs.tick % 26) * 0.2), 1)
            }
            // crawlers
            for (const cr of gs.world.crawlers) {
                if (!cr.alive) continue
                const px = Math.round(cr.x - c.x), py = Math.round(cr.y - c.y)
                const legs = Math.floor(gs.tick / 6) % 2
                // #10588 art pass: the crawler was a flat smear — its #6857
                // shins sat entirely under the body blob, so only the feet row
                // ever showed. Now: 1 px outline, a lit-from-above three-tone
                // dome (dark undercarriage → mid shell → light crown), segment
                // seams, shins that clear the shell's hem, and the shared
                // contact shadow. Same 2 frames, same footprint; the body
                // bobs 1 px on the frame change so the scuttle reads.
                const bob = legs ? 0 : 1
                ctx.fillStyle = '#7581'
                ctx.fillRect(px + 2, py + 11, 11, 1)
                const stride = legs ? 1 : 0
                for (let k = 0; k < 3; k++) {
                    const lx = px + 3 + k * 4 + (k === 1 ? stride : 0)
                    ctx.fillStyle = '#1a0b26'
                    ctx.fillRect(lx, py + 7, 2, 4)
                    ctx.fillStyle = '#8e44ad'
                    ctx.fillRect(lx, py + 7, 1, 3)
                    ctx.fillStyle = '#1a0b26'
                    ctx.fillRect(lx - (stride ? 0 : 1), py + 11, 3, 1)
                }
                ctx.fillStyle = '#1a0b26'
                pxBlob(ctx, px + 7, py + 4 + bob, 8, 4)
                ctx.fillStyle = '#5b2478'
                pxBlob(ctx, px + 7, py + 4 + bob, 7, 4)
                ctx.fillStyle = '#8e44ad'
                pxBlob(ctx, px + 7, py + 3 + bob, 6, 2)
                ctx.fillStyle = '#b06fd6'
                ctx.fillRect(px + 3, py + 1 + bob, 4, 1)
                ctx.fillRect(px + 8, py + 1 + bob, 3, 1)
                ctx.fillStyle = '#4a1d63'
                ctx.fillRect(px + 4, py + 2 + bob, 1, 5)
                ctx.fillRect(px + 7, py + 2 + bob, 1, 6)
                ctx.fillRect(px + 10, py + 2 + bob, 1, 5)
                ctx.fillStyle = '#ff4d4d'
                ctx.fillRect(px + (cr.dir > 0 ? 10 : 2), py + 3 + bob, 2, 2)
                ctx.fillStyle = '#ffb3b3'
                ctx.fillRect(px + (cr.dir > 0 ? 10 : 3), py + 3 + bob, 1, 1)
            }
            // bombs + booms
            for (const b of gs.bombs) {
                const px = Math.round(b.x - c.x), py = Math.round(b.y - c.y)
                ctx.fillStyle = '#ffb14d'
                pxDisc(ctx, px + 5, py + 5, 5)
                ctx.fillStyle = b.fuse % 8 < 4 ? '#fff' : '#e74c3c'
                ctx.fillRect(px + 4, py - 2, 2, 3)
            }
            for (const bo of gs.booms) {
                const k = (gs.tick - bo.t) / 18
                const px = Math.round(bo.x - c.x), py = Math.round(bo.y - c.y)
                ctx.fillStyle = `rgba(255,${Math.floor(200 - k * 140)},60,${(1 - k).toFixed(2)})`
                pxRing(ctx, px, py, Math.round(6 + k * 26), 2)
            }
            // beams
            for (const s of gs.shots) {
                const px = Math.round(s.x - c.x), py = Math.round(s.y - c.y)
                ctx.fillStyle = '#7dffd8'
                ctx.fillRect(px, py, 8, 3)
                ctx.fillStyle = '#fff'
                ctx.fillRect(px + (s.vx > 0 ? 5 : 0), py + 1, 3, 1)
            }
            // the hunter — #3685 art pass: silhouette outline + two-tone armor
            // so the figure reads against the navy cave at play scale. Drawing
            // only — hitbox, physics and every rate live in sim.js untouched.
            {
                const p = gs.p
                const px = Math.round(p.x - c.x), py = Math.round(p.y - c.y)
                const blink = gs.invuln > 0 && gs.tick % 6 < 3
                if (deathFx) {
                    // Death disintegration (#6622 art pass): the sim freezes the
                    // body and hides it for PLAYER.respawn ticks — the one-frame
                    // vanish was the critique's #1 gap. Three phases on the tick
                    // clock (no timers, no state in gs): crumple -> armor-shard
                    // burst -> ember fade. Pure drawing; the sim never sees it.
                    const el = gs.tick - deathFx.t
                    const dx = Math.round(deathFx.x - c.x), dy = Math.round(deathFx.y - c.y)
                    if (el < 15) {
                        // phase 1 — crumple: torso crushes toward the floor,
                        // helmet pitches forward, figure strobes white-hot then dark
                        const k = el / 14
                        const f = p.face
                        ctx.globalAlpha = el % 4 < 2 ? 1 : 0.55
                        const hot = el < 5
                        const ty = dy + 7 + Math.round(k * 6)
                        const th = Math.max(3, 8 - Math.round(k * 5))
                        ctx.fillStyle = '#0b1220'; ctx.fillRect(dx, ty - 1, 10, th + 2)
                        ctx.fillStyle = hot ? '#ffffff' : '#e67e22'; ctx.fillRect(dx + 1, ty, 8, th)
                        ctx.fillStyle = hot ? '#ffd9a0' : '#c0392b'; ctx.fillRect(dx + 1, ty + th - 2, 8, 2)
                        const hx = dx + 1 + Math.round(k * 2) * (f > 0 ? 1 : -1)
                        const hy = dy + Math.round(k * 11)
                        const hh = Math.max(3, 7 - Math.round(k * 4))
                        ctx.fillStyle = '#0b1220'; ctx.fillRect(hx - 1, hy - 1, 10, hh + 2)
                        ctx.fillStyle = hot ? '#ffffff' : '#dfe6ee'; ctx.fillRect(hx, hy, 8, hh)
                        ctx.fillStyle = hot ? '#ffe9c9' : '#173a52'; ctx.fillRect(hx + (f > 0 ? 3 : 1), hy + 1, 6, Math.max(2, hh - 2))
                        ctx.globalAlpha = 1
                    } else {
                        // phase 2/3 — shards: ballistic burst, then embers fading
                        // out. Same trajectory both phases; color and alpha differ.
                        const e2 = el - 15
                        for (let i = 0; i < deathFx.shards.length; i++) {
                            const s = deathFx.shards[i]
                            const sx = Math.round(deathFx.x + s.vx * e2 * 1.15 - c.x)
                            const sy = Math.round(deathFx.y + s.vy * e2 + 0.11 * e2 * e2 - c.y)
                            let col = s.c, a
                            if (el < 36) a = 1 - ((el - 15) / 21) * 0.45
                            else { col = i % 2 ? '#a34e0e' : '#c0392b'; a = Math.max(0, 0.55 - ((el - 36) / 19) * 0.55) }
                            ctx.globalAlpha = a
                            ctx.fillStyle = col
                            ctx.fillRect(sx, sy, s.s, s.s)
                        }
                        ctx.globalAlpha = 1
                    }
                } else if (!blink && !(gs.dead > 0)) {
                    const f = p.face
                    // #10616 Rule 2: the scarf history ring — signed trail px per
                    // frame. Segments read it lagged (k*4 frames), so the cloth
                    // trails velocity while it moves and straightens with a
                    // staggered settle once motion ends. Renderer-local only.
                    scarfHist.unshift(Math.max(-3, Math.min(3, -p.vx * 0.9)))
                    if (scarfHist.length > 16) scarfHist.length = 16
                    const OUT = '#0b1220'                           // 1px silhouette rim
                    const ol = (x, y, w, h) => { ctx.fillStyle = OUT; ctx.fillRect(x - 1, y - 1, w + 2, h + 2) }
                    const run = gs.tick % 12 < 6 && Math.abs(p.vx) > 0.4
                    // #7581: contact shadow — a cool dark pool under the boots
                    // pins the hunter to the floor instead of letting the suit
                    // float on the cave
                    if (p.onGround) {
                        ctx.fillStyle = 'rgba(4,7,14,0.4)'
                        pxBlob(ctx, px + 5, py + 20, 7, 2)
                    }
                    // legs first so the torso plate overlaps their tops
                    const legL = p.onGround ? px + (run ? 2 : 1) : px + 2
                    const legR = p.onGround ? px + (run ? 6 : 5) : px + 5
                    const legH = p.onGround ? 5 : 4
                    const kneeUp = !p.onGround || run                // boots lift on stride/air
                    ol(legL, py + 15, 3, legH)
                    ol(legR, py + 14 + (kneeUp && p.onGround ? 1 : 0), 3, p.onGround ? 4 : 4)
                    ol(px + 1, py + 7, 8, 8)                        // torso
                    ol(px + 1, py, 8, 7)                            // helmet
                    ol(f > 0 ? px + 7 : px - 2, py + 8, 5, 3)      // cannon
                    // suit: lit shoulder over dark side plate
                    ctx.fillStyle = '#e67e22'
                    ctx.fillRect(px + 1, py + 7, 8, 8)
                    ctx.fillStyle = '#f7a24b'
                    ctx.fillRect(px + 1, py + 7, 8, 1)
                    ctx.fillStyle = '#a34e0e'
                    ctx.fillRect(f > 0 ? px + 1 : px + 7, py + 8, 2, 7)
                    ctx.fillStyle = '#c0392b'                        // belt
                    ctx.fillRect(px + 1, py + 12, 8, 2)
                    ctx.fillStyle = '#ffd257'
                    ctx.fillRect(px + 4, py + 12, 2, 2)
                    // helmet: crown lit, jaw band shaded, visor with dark keyline
                    ctx.fillStyle = '#dfe6ee'
                    ctx.fillRect(px + 1, py, 8, 7)
                    ctx.fillStyle = '#b9c4d2'
                    ctx.fillRect(px + 1, py + 5, 8, 2)
                    ctx.fillStyle = '#173a52'
                    ctx.fillRect(f > 0 ? px + 4 : px, py + 1, 6, 5)
                    ctx.fillStyle = '#39d2ff'
                    ctx.fillRect(f > 0 ? px + 5 : px + 1, py + 2, 4, 3)
                    ctx.fillStyle = '#bdf3ff'
                    ctx.fillRect(f > 0 ? px + 5 : px + 4, py + 2, 1, 1)
                    // leggings + boots: suit-adjacent tones, boots brightest
                    ctx.fillStyle = '#cf6a1c'
                    ctx.fillRect(legL, py + 15, 3, legH - 2)
                    ctx.fillRect(legR, py + 14 + (kneeUp && p.onGround ? 1 : 0), 3, 2)
                    ctx.fillStyle = '#f0b429'
                    ctx.fillRect(legL, py + 15 + legH - 2, 3, 2)
                    ctx.fillRect(legR, py + 14 + (kneeUp && p.onGround ? 1 : 0) + 2, 3, 2)
                    // cannon: gunmetal with shaded underside and lit muzzle
                    const cx = f > 0 ? px + 7 : px - 2
                    ctx.fillStyle = '#9aa7b8'
                    ctx.fillRect(cx, py + 8, 5, 3)
                    ctx.fillStyle = '#66707d'
                    ctx.fillRect(cx, py + 10, 5, 1)
                    ctx.fillStyle = '#d3dce6'
                    ctx.fillRect(f > 0 ? cx + 4 : cx, py + 8, 1, 2)
                    // #10616 Rule 2: suit scarf — three stair-stepped segments on
                    // the back shoulder in suit tones (belt red into the dark side
                    // plate), lagged through the ring so they trail while the
                    // hunter moves and settle straight when he stops. Hard rects
                    // and 2px steps only, inside the same outline language.
                    const sBack = f > 0 ? -1 : 1
                    for (let k = 0; k < 3; k++) {
                        const h = scarfHist[k * 4] || 0
                        const lx = (f > 0 ? px - 1 : px + 9) + sBack * k * 2 + Math.round(h * (k + 1) / 2)
                        const ly = py + 8 + k * 2
                        ol(lx, ly, 2, 2)
                        ctx.fillStyle = k === 0 ? '#c0392b' : k === 1 ? '#a34e0e' : '#7e3a0c'
                        ctx.fillRect(lx, ly, 2, 2)
                    }
                }
            }
            ctx.restore()
            // Damage flash (#6622): a warm wash over the air ONLY — rows 0-89
            // keep the dark ramp verbatim (the metroidplay probe band stays
            // <25 lum), so the flash starts below it at row 90.
            if (flash > 0) {
                ctx.fillStyle = `rgba(255,236,210,${Math.min(0.45, flash * 0.5).toFixed(3)})`
                ctx.fillRect(0, 90, VIEW_W, VIEW_H - 90)
            }
            // per-frame decay — renderer-local, never touches gs
            shake = shake > 0.08 ? shake * 0.86 : 0
            flash = Math.max(0, flash - 0.05)
        }

        const hud = hudRef.current
        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 90) return
            lastHud = now
            if (hud.energy) hud.energy.textContent = '\u25AE'.repeat(Math.max(0, gs.energy)) + '\u25AD'.repeat(Math.max(0, gs.maxEnergy - gs.energy))
            if (hud.beam) hud.beam.style.opacity = gs.abil.beam ? '1' : '0.25'
            if (hud.bomb) hud.bomb.style.opacity = gs.abil.bomb ? '1' : '0.25'
            if (hud.sj) hud.sj.style.opacity = gs.abil.sjump ? '1' : '0.25'
            if (hud.score) hud.score.textContent = String(gs.score).padStart(5, '0')
            if (hud.toast) { hud.toast.textContent = toastMsg; hud.toast.style.opacity = toast > 0 ? '1' : '0' }
            if (toast > 0 && !pausedRef.current) toast--
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)          // the heist lesson: world-second cap
            last = ts
            if (!pausedRef.current) {
                if (contractHoldsLoop()) { acc = 0 }
                else {
                    acc += ft
                    while (acc >= SIM_MS) { doSim(); acc -= SIM_MS }
                }
            }
            paint()
            syncHud()
        }

        // ---------- input ----------
        const startPlay = () => {
            gs = makeGame()
            evLog.length = 0
            shake = 0; flash = 0; deathFx = null; scarfHist.length = 0
            toast = 0; toastMsg = '' // #9461: the demo's last toast must not ride into the fresh run
            watchingRef.current = false; setWatching(false) // #1637 a new road starts under your own feet
            droveRef.current = false; canSeatRef.current = true; setCanSeat(true) // fresh road, script matches from tick 0
            setMode('play')
            // #9620: the bed comes with the run — full bus from tick 0 (the
            // attract swell was 0.45; the cave proper deserves the whole track).
            audioController.startMusic('underground')
            audioController.setMusicLevel(1)
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }
        const JUMP = ['Space', 'KeyZ']
        const FIRE = ['KeyX', 'KeyF']
        const dbg = { kd: 0, jumps: 0, fire: 0, keys: [] }
        const onDown = (e) => {
            dbg.kd++
            dbg.keys.push([gs.tick, e.code, e.repeat ? 1 : 0])
            if (dbg.keys.length > 40) dbg.keys.shift()
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') {
                pausedRef.current = !pausedRef.current
                setPaused(pausedRef.current)
                // #9620: the bed dips with the pause overlay and returns — the
                // duck law for the whole pause family (step, never a duck)
                if (screenRef.current === 'play') audioController.setMusicLevel(pausedRef.current ? 0.15 : 1)
                return
            }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (pausedRef.current) return
            if (e.repeat) return
            // #1637 batch 23 WATCH: Y replays planRun's proven route — but only
            // on the fresh road it was witnessed on (script-index junction).
            // Steer first and the road no longer matches the script: the seat
            // honestly declines with the shared no-guide copy. Any ordinary key
            // takes over mid-route; Y again hands the road back.
            if (isWatchKey(e)) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else {
                    // compute the junction LIVE at the keypress (canSeatRef is only
                    // the pill mirror — doSim's per-frame update can lag a hitch).
                    // The route is tick-indexed, so seating on an unused road
                    // RE-ANCHORS it to the witness's tick 0: the cave is fully
                    // deterministic (makeGame is), and a road nobody has steered
                    // has no history to lose — identical world, identical route.
                    const fresh = !droveRef.current && !gs.end
                    if (fresh) {
                        if (gs.tick > 0) startPlay()
                        watchingRef.current = true; setWatching(true); playWatchStart()
                    }
                    else say(NO_GUIDE)
                }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            droveRef.current = true // the road is yours — the witness script no longer applies
            if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
                if (e.code === 'ArrowLeft') keys.left = true
                else keys.right = true
            }
            if (e.code === 'ArrowDown') keys.down = true
            if (JUMP.includes(e.code)) jumpEdge = true
            if (FIRE.includes(e.code)) { if (keys.down) bombEdge = true; else fireEdge = true }
            if (e.code === 'KeyB') bombEdge = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.left = false
            if (e.code === 'ArrowRight') keys.right = false
            if (e.code === 'ArrowDown') keys.down = false
            if (JUMP.includes(e.code) && gs.p.vy < 0) jumpCut = true
        }
        const onBlur = () => { keys.left = keys.right = keys.down = false }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') startPlay()
            else if (sc === 'over' && performance.now() - overAtRef.current > 900) setMode('attract')
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('blur', onBlur)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const sc = Math.min(r.width / VIEW_W, r.height / VIEW_H)
            canvas.style.width = `${VIEW_W * sc}px`
            canvas.style.height = `${VIEW_H * sc}px`
        }
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)

        // ---------- DEV hook ----------
        if (import.meta.env.DEV) {
            window.__metroidTest = {
                probe: () => ({
                    screen: screenRef.current, tick: gs.tick, t: gs.tick / 60,
                    player: { x: Math.round(gs.p.x), y: Math.round(gs.p.y), dbl: gs.p.dbl, foot: footCell(gs.p) },
                    cam: cam(),
                    energy: gs.energy, maxEnergy: gs.maxEnergy, deaths: gs.deaths, dead: gs.dead, score: gs.score,
                    abil: { ...gs.abil },
                    items: gs.world.items.map(i => ({ id: i.id, taken: i.taken })),
                    taken: gs.world.items.filter(i => i.taken).length,
                    tanks: gs.world.tanks.filter(t => t.taken).length,
                    save: { ...gs.save },
                    cracks: gs.cracks, bulks: gs.bulks,
                    end: gs.end, win: gs.win, hash: stateHash(gs),
                    canSeat: canSeatRef.current, drove: droveRef.current, scriptLen: provenScript().length,
                    evLog: evLog.slice(-120),
                    hist: hist.slice(-60), dbg: { ...dbg },
                    crawlers: gs.world.crawlers.map(cr => ({ x: Math.round(cr.x), alive: cr.alive })),
                    onGround: gs.p.onGround,
                    toast: toast > 0 ? toastMsg : null, // #9461: the live toast text, or null when silent
                    board: board(),
                }),
                camX: () => cam().x, camY: () => cam().y,
                evLog,
                // DEV rig: grant an ability or relocate the body (SETUP ONLY —
                // damage, doors and death still come from the real sim loop;
                // metroidplay fires the gadget with a REAL key after granting).
                grant: (id) => { if (screenRef.current === 'play' && ['beam', 'bomb', 'sjump'].includes(id)) { gs.abil[id] = true; return true } return false },
                // the renderer's OWN star placement — the harness predicts the
                // screen pixel of star (layer,k) at the CURRENT camera from
                // LAYERS factors it hardcodes itself, then samples the canvas.
                star: (layer, k) => ({ wx: starWorld(layer, k), sx: starScreenX(layer, k, cam().x) }),
                // DEV rig: relocate the body (setup only — damage and death
                // still come from the real collision loop, dashcheck lesson).
                tile: (x, y) => tileAt(gs.world.grid, x, y),
                teleport: (tx, ty) => {
                    if (screenRef.current !== 'play' || gs.end) return false
                    gs.p.x = tx * TS + 3; gs.p.y = (ty + 1) * TS - PLAYER.h
                    gs.p.vx = 0; gs.p.vy = 0; gs.p.onGround = true; gs.p.groundFrames = GROUND_GRACE
                    return true
                },
                start: startPlay,
                board: () => board(),
                // #1637 batch 23 WATCH probes: seat state + the shared blip log
                watching: () => watchingRef.current,
                watchSfx: watchSfxLog,
            }
            exposeGame({
                id: 'metroid',
                buttons: ['left', 'right', 'down', 'a', 'b'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame()
                    evLog.length = 0
                    hist.length = 0
                    cprev = {}
                    keys.left = keys.right = keys.down = false
                    jumpEdge = jumpCut = fireEdge = bombEdge = false
                    toast = 0
                    watchingRef.current = false; setWatching(false) // #1637 a reset road is a fresh road
                    droveRef.current = false; canSeatRef.current = true; setCanSeat(true)
                    setMode('play')
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; return }
                    const before = gs.events.length
                    step(gs, {
                        left: !!pad.left, right: !!pad.right, down: !!pad.down,
                        jumpEdge: !!pad.a && !cprev.a,
                        jumpCut: !pad.a && !!cprev.a && gs.p.vy < 0,
                        fireEdge: !!pad.b && !cprev.b && !pad.down,
                        bombEdge: !!pad.b && !cprev.b && !!pad.down,
                    })
                    handleEvents(gs.events.slice(before))
                    cprev = { a: !!pad.a, b: !!pad.b }
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.end,
                    seed: contractSeed, energy: gs.energy, maxEnergy: gs.maxEnergy, deaths: gs.deaths,
                    x: Math.round(gs.p.x), y: Math.round(gs.p.y), vy: Math.round(gs.p.vy * 100),
                    taken: gs.world.items.filter(i => i.taken).length,
                    tanks: gs.world.tanks.filter(t => t.taken).length,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
            })
        }

        // #1473: production-safe feedback state, every build. MetroidLite's world
        // generation and sim contain zero Math.random (contractSeed names a seed the
        // deterministic sim simply ignores) — seedless by truth, not by choice:
        // {tick,score,done,deaths}.
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: gs.end != null, deaths: gs.deaths }))

        return () => {
            unexposeFeedbackState()
            audioController.stopMusic() // #9620: never inherit the cave's bed into another route
            if (import.meta.env.DEV && window.__metroidTest) delete window.__metroidTest
            if (import.meta.env.DEV) unexposeGame()
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [setMode])

    const handleResume = useCallback(() => {
        setPaused(false)
        pausedRef.current = false
        // #9620: resuming restores the bed (the pause dip's other half)
        if (screenRef.current === 'play') audioController.setMusicLevel(1)
    }, [])

    const play = screen === 'play'
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* #4268 art pass: dock the HUD below the chrome column (ARCADE/FEEDBACK
                    left, PAUSE/PADS right sit at 0.75-4.75rem) — at top-2 the ARCADE pill
                    landed on the energy pips and BEAM, and the phone score printed over
                    PAUSE. Same idiom as the WATCH pill below.
                    #9495: the row is full-width but the right corner belongs to the
                    WATCH dock — at 390px the cluster ran under the pill and the score
                    printed over it (measured: score 235-295 x pill 266-378 @390x844).
                    Reserve the dock's column (112px pill + 8px gap + the right safe
                    area) and let the cluster wrap: phones carry the score on its own
                    line, wide screens keep the single row. */}
                <div className="absolute left-3 right-3 flex flex-wrap items-center gap-3 text-cyan-50 font-mono text-xs" style={{ top: 'calc(4.75rem + var(--sat, 0px))', paddingRight: 'calc(7.5rem + var(--sar, 0px))' }}>
                    <span data-hud="energy" ref={setHud('energy')} className="text-red-400 text-sm tracking-widest" />
                    <span data-hud="beam" ref={setHud('beam')} className="border border-cyan-400/70 text-cyan-300 px-1.5 py-0.5 rounded">BEAM</span>
                    <span data-hud="bomb" ref={setHud('bomb')} className="border border-orange-400/70 text-orange-300 px-1.5 py-0.5 rounded">BOMB</span>
                    <span data-hud="sj" ref={setHud('sj')} className="border border-fuchsia-400/70 text-fuchsia-300 px-1.5 py-0.5 rounded">SJUMP</span>
                    {/* score rides the left cluster — the right corner belongs to
                        the WATCH dock (#1656), never to the HUD */}
                    {/* #4269: cyan ink + stronger glow — the digits sat flush on
                        the near-black cave and read as grey at a glance */}
                    <span data-hud="score" className="text-xl font-bold text-cyan-50" style={{ textShadow: '0 0 10px rgba(103,232,249,0.6), 0 2px 5px #000' }}>
                        <span ref={setHud('score')}>00000</span>
                    </span>
                </div>
                <div ref={setHud('toast')} className="absolute inset-x-0 top-1/3 text-center text-amber-200 font-mono font-bold text-2xl transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 12px #fa0' }} />
            </div>

            {screen === 'attract' && !rotHint && (
                /* #4680 art pass: the attract demo centers the hero mid-screen
                    (the camera tracks the body) — the old centered copy landed the
                    walking hunter on top of the message line. The stack now rides
                    the upper third, above where the demo action can ever reach. */
                /* #13247 art pass: the flat bg-black/55 veil crushed the cave's
                    declared signature — "lit from above" — into a near-black
                    field, so the title hid the only thing the game is. The veil
                    now mirrors the depth dither itself: near-clear under the lit
                    ceiling, deepening toward the cave floor, in the cave's own
                    indigo (#101226) rather than flat black. Text rides the upper
                    third where the veil is lightest, so legibility is unchanged. */
                <div className="absolute inset-0 flex flex-col items-center justify-start text-center px-6 pointer-events-none" style={{ paddingTop: '11vh', background: 'linear-gradient(to bottom, rgba(16,18,38,0.08) 0%, rgba(16,18,38,0.30) 46%, rgba(16,18,38,0.66) 100%)' }}>
                    <h1 className="text-5xl font-black text-emerald-300 mb-6" style={{ textShadow: '0 4px 0 #0a3a2a, 0 10px 24px #000' }}>METROID-LITE</h1>
                    <AttractMessage className="mb-6 text-cyan-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-white">{PRESS}</p>
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-emerald-50 font-mono px-6">
                    <h2 className="text-4xl font-black mb-1 text-amber-300">RELIC RECOVERED</h2>
                    <p className="text-lg mb-4">{end.score} pts · {end.deaths} deaths</p>
                    <div className="bg-black/50 border border-emerald-500/40 rounded-lg p-4 w-80 max-w-full text-sm">
                        <div className="text-amber-300 font-bold mb-1 tracking-widest">HUNT LOG</div>
                        {board().map((r, i) => (
                            <div key={i} className="flex justify-between gap-2">
                                <span>{i + 1}.</span><span>{r.deaths} deaths</span><span>{r.score}</span>
                            </div>
                        ))}
                    </div>
                    <p className="mt-5 animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'METROID-LITE')} onResume={handleResume} />}
            {play && watching && <WatchToast className="absolute z-50" />}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {play && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} disabled={!watching && !canSeat} />
                </div>
            )}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default MetroidGame
