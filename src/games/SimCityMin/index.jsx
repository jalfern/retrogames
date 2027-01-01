// SIMCITY-MIN — the arcade shell. The city is the pure sim in ./sim.js:
// power rides the road graph, residents follow jobs, fires and a tornado are
// scripted by ./scen.js, and the attract demo replays the autopilot's OWN
// proven run (./planner.js) tick for tick through the real step().
//
// Layout: 1. proven demos 2. painters 3. fixed-timestep loop (250 ms
// catch-up cap — the heist lesson) 4. input (cursor + tool + tap-to-place)
// 5. DEV hook + DebugKit 6. React + HUD. Every pixel the brush paints is a
// cell the sim already owns: the cursor maps pointer px to grid x,y at 1:1
// through TILE, and scripts/cityplay.mjs samples exactly that.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { PRESS, MESSAGES } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { CFG, T, newCity, step, stateHash, litSet, smogSet, moveCursor, tapInbox, smolderingSeeds, fireForecasts, quakeWatch } from './sim.js'
import { W, H, SCEN } from './scen.js'
import { plan } from './planner.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, NO_GUIDE } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'

const SIM_MS = 1000 / 60
const TILE = 28
const PXW = W * TILE
const PXH = H * TILE

// #12706: the pad is a TOUCH aid, and on a pointer:fine desktop it sat on the
// game — the D-pad covered the map's lower-left cells and TOOL/FIRE hid the
// LEVEE/DOZE prices on the tool strip. Desktop play is keyboard-first (arrows,
// Space, T, [ ]) and the map itself takes clicks (tap-to-place), so the pad
// adds nothing there; CometDriftHD's `&& TOUCH` gate is the same law, and the
// harness phone driver (hasTouch → pointer:coarse) still mounts it (harness.mjs
// openGame comment). Touch phones keep the pad byte-for-byte.
const TOUCH = typeof window !== 'undefined' &&
    ((window.matchMedia?.('(pointer: coarse)')?.matches === true) || 'ontouchstart' in window)

const TOOLCOLS = ['#9aa0ad', '#ffd23e', '#57c95e', '#4aa3ff', '#d07a3a', '#3fae6b', '#ff5d5d', '#b3905e', '#c8b89a']
const TOOLNAMES = ['ROAD', 'PLANT', 'RES', 'COM', 'IND', 'PARK', 'FIRE', 'LEVEE', 'DOZE']
const TOOLTIPS = [CFG.cost.road, CFG.cost.plant, CFG.cost.res, CFG.cost.com, CFG.cost.ind, CFG.cost.park, CFG.cost.fire, CFG.cost.levee, CFG.cost.doze]
const TOOLVALS = [T.ROAD, T.PLANT, T.RES, T.COM, T.IND, T.PARK, T.FIRE, T.LEVEE, 'doze']

let demos = {}
const demoRun = (sc) => {
    if (!demos[sc]) demos[sc] = plan(sc).script
    return demos[sc]
}

const hashNoise = (x, y) => ((x * 7 + y * 13 + ((x * y) % 5)) % 3)

// #3887 terrain texture: an integer hash per (tile, slot) — deterministic, so
// the same tile wears the same grain every frame (the sim's own law: nothing
// here may gamble). Slots 0..7 give each tile its own speckle/ripple layout.
const tileRand = (x, y, k) => {
    let h = (x * 374761393 + y * 668265263 + k * 1274126177) >>> 0
    h = (h ^ (h >>> 13)) >>> 0
    h = (h * 1274126177) >>> 0
    return ((h ^ (h >>> 16)) >>> 0) % 100
}

const SimCityMinGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const screenRef = useRef('attract')
    const [watching, setWatching] = useState(false) // #1637 WATCH: the planner replays its proven run (junction only)
    const watchingRef = useRef(false)
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.scStage = '1'
        canvas.width = PXW; canvas.height = PXH
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = newCity(0)
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, demoSc = 0
        let watchAt = 0
        let watchRun = null
        // #6238: the toast is a pure function of gs.tick — the same 150 ticks
        // wherever it fires (real frames, the DEV hook's year loop, pause) —
        // a frame counter made the line linger under low-fps or synchronous
        // drivers, the bug this issue pins.
        const TOAST_TICKS = 150
        let toastMsg = ''
        let toastAt = -1e9
        let toastPrio = 0
        const resetToast = () => { toastMsg = ''; toastAt = -1e9; toastPrio = 0 }
        let toolIdx = 0
        let taxDirty = null
        let parts = []
        let dustTk = -1 // #6118: the tick the tornado's dust last flew from
        let shakeUntil = 0 // #6213: the tick the quake's shake ends — paint() translates the world layer under it
        const evLog = []

        // #6238 the toast slot: one line, several sayers. The toast is the
        // city's heads-up — the warning must never be swallowed by a routine
        // event in the same yearTick, and the consolidated summary must never
        // be overwritten mid-tick. Ticks open with a fresh slot; a say that
        // arrives after a higher-priority say in the same tick is dropped.
        const say = (m, prio = 10) => { if (prio > toastPrio) { toastMsg = m; toastAt = gs.tick; toastPrio = prio } }
        const burst = (cx, cy, n, col) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2, sp = 0.6 + ((i * 7) % 10) / 5
                parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.4, t: 0, col })
            }
        }

        const handleEvents = (evts) => {
            toastPrio = 0 // fresh slot per yearTick — the warning keeps this tick's word
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 240) evLog.splice(0, evLog.length - 240)
            // floods (#6062): one surge can drown several lots in the same
            // yearTick — one toast, one sweep, a burst per drowned lot.
            // #6071: a levee's hold shares the surge's toast — a wall the
            // city never SEES is a wall it never learns to trust. Held lots
            // report their own events and get an earth burst, not a water one.
            const floods = evts.filter((e) => e.type === 'flood')
            const held = evts.filter((e) => e.type === 'floodheld')
            if (floods.length || held.length) {
                say(floods.length && held.length ? `FLOOD — ${floods.length} DROWNED, ${held.length} HELD`
                    : floods.length ? (floods.length === 1 ? 'FLOOD' : `FLOOD — ${floods.length} LOTS DROWNED`)
                    : (held.length === 1 ? 'FLOOD — A LEVEE HELD' : `FLOOD — ${held.length} LOTS HELD`), 100)
                audioController.playSweep(420, 70, 0.7, 'sine', 0.09)
                for (const e of floods) burst(e.x * TILE + 14, e.y * TILE + 14, 8, '#6fb7ff')
                for (const e of held) burst(e.x * TILE + 14, e.y * TILE + 14, 5, '#c9b48a')
            }
            // earthquake (#6213): one shake can collapse several lots in the
            // same yearTick — one toast, one low sweep under a rumble of
            // filtered noise, a burst per fallen lot. The shake itself rides
            // gs.tick: paint() translates the world layer under it for 40
            // ticks, decaying — the ground moves, the HUD does not.
            const quakes = evts.filter((e) => e.type === 'quake')
            // #6272 the aftermath joins the quake's toast — one yearTick, one
            // word, like the flood's consolidated line. Each lit rubble lot
            // gets a fire burst (the fire's own tone) under the quake's dirt,
            // and one crackle sweep rides under the rumble. From here the fire
            // law owns these cells: the flames are already drawn (c.burn), and
            // douse/spread/burnout speak for themselves.
            const qfires = evts.filter((e) => e.type === 'quakefire')
            if (quakes.length) {
                const base = quakes.length === 1 ? 'EARTHQUAKE — A LOT COLLAPSED' : `EARTHQUAKE — ${quakes.length} LOTS COLLAPSED`
                say(qfires.length ? `${base} — ${qfires.length} FIRE${qfires.length === 1 ? '' : 'S'} IN THE RUBBLE` : base, 100)
                audioController.playSweep(90, 35, 0.9, 'sawtooth', 0.11)
                audioController.playFilteredNoise(1.4, 0.07, 90)
                if (qfires.length) audioController.playSweep(240, 80, 0.5, 'sawtooth', 0.06)
                shakeUntil = gs.tick + 40
                for (const e of quakes) burst(e.x * TILE + 14, e.y * TILE + 14, 6, '#c8b89a')
                for (const e of qfires) burst(e.x * TILE + 14, e.y * TILE + 14, 10, '#ff7d3d')
            }
            for (const e of evts) {
                if (e.type === 'place') audioController.playTone(e.t === T.ROAD ? 200 : 300 + e.t * 40, 0.04, 'square', 0.04)
                else if (e.type === 'deny') audioController.playTone(90, 0.08, 'square', 0.05)
                else if (e.type === 'doze') audioController.playNoise(0.05, 0.04)
                else if (e.type === 'fire') { say(`FIRE AT ${e.x},${e.y}`, 50); audioController.playSweep(320, 90, 0.5, 'sawtooth', 0.08); burst(e.x * TILE + 14, e.y * TILE + 14, 14, '#ff7d3d') }
                // #6099 the smolder: a year of lead time — the crackle is a
                // low filtered-noise bed, not the fire's sweep, and the burst
                // is a third of the fire's size. The warning must read as a
                // warning, never as the disaster itself.
                // #6110: the toast points at the DAMAGE — the forecast cell the
                // fire law will strike rides the event, so the crackle says
                // both where the seed is and where the fire waits. A null
                // strike (nothing developed anywhere) leaves the old terse line.
                else if (e.type === 'firewatch') { say(e.strike ? `SOMETHING SMOLDERS AT ${e.x},${e.y} — FIRE WAITS AT ${e.strike[0]},${e.strike[1]}` : `SOMETHING SMOLDERS AT ${e.x},${e.y}`, 80); audioController.playFilteredNoise(0.6, 0.1, 240); burst(e.x * TILE + 14, e.y * TILE + 14, 3, '#c9603a') }
                // #6213 the foreshock: the year BEFORE the quake the ground
                // stirs — lower and longer than the smolder's crackle (the
                // earth speaks below the fire), an earth burst, and the crack
                // marker rides quakeWatch in paint(). A warning, never the
                // disaster itself.
                else if (e.type === 'quakewatch') { say(`THE GROUND STIRS AT ${e.x},${e.y}`, 80); audioController.playFilteredNoise(1.2, 0.06, 70); burst(e.x * TILE + 14, e.y * TILE + 14, 4, '#8f7448') }
                else if (e.type === 'spread') { burst(e.x * TILE + 14, e.y * TILE + 14, 6, '#ffb37a') }
                else if (e.type === 'doused') { say('FIRE Doused', 60); audioController.playTone(660, 0.1, 'triangle', 0.05) }
                else if (e.type === 'ash') { audioController.playNoise(0.12, 0.06) }
                else if (e.type === 'tornado') { say('TORNADO', 70); audioController.playSweep(80, 400, 0.7, 'sawtooth', 0.1); audioController.playFilteredNoise(1.6, 0.055, 130) }
                else if (e.type === 'wreck') { audioController.playNoise(0.08, 0.07); burst(e.x * TILE + 14, e.y * TILE + 14, 8, '#c8b89a') }
                else if (e.type === 'year') {
                    audioController.playTone(e.delta >= 0 ? 520 : 160, 0.03, 'square', 0.02)
                    if (e.year === 5) say(`${SCEN[gs.sc].target} RESIDENTS BY YEAR ${SCEN[gs.sc].deadline}`, 10)
                } else if (e.type === 'win') audioController.playSweep(400, 1600, 0.9, 'square', 0.08)
                else if (e.type === 'lose') audioController.playSweep(300, 60, 1.1, 'sawtooth', 0.1)
            }
        }

        const finish = (win) => {
            resetToast() // over-mode never advances gs.tick — no lingering line
            // #9504: the best-year memory used to be write-only — the win card
            // never read it back, so a returning player saw no personal-best
            // line at the one moment it matters. Read + update, then carry the
            // number into the card.
            let bestYear = null
            if (win) {
                const best = JSON.parse(localStorage.getItem('simcitymin.best') || '{}')
                const k = `s${gs.sc}`
                if (!best[k] || gs.year < best[k]) { best[k] = gs.year; localStorage.setItem('simcitymin.best', JSON.stringify(best)) }
                bestYear = best[k]
            }
            setEnd({ win, why: gs.endWhy, year: gs.year, pop: gs.pop, funds: gs.funds, score: gs.score, best: bestYear })
            overAtRef.current = performance.now()
            setMode('over')
        }

        const doSim = (inp) => {
            step(gs, inp)
            handleEvents(gs.events.splice(0))
            if (gs.end) finish(gs.end === 'win')
        }

        const tickDemo = () => {
            const run = demoRun(demoSc)
            if (gs.end || demoAt >= run.length) { demoSc = (demoSc + 1) % SCEN.length; gs = newCity(demoSc); demoAt = 0; shakeUntil = 0; resetToast() }
            doSim(run[demoAt++])
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            // #1637 WATCH: replay citycheck's own plan — but only while the live
            // city still matches the witness receipt (state-for-state), never a fake route.
            if (watchingRef.current) {
                if (!watchRun || gs.end || watchAt >= watchRun.length) { watchingRef.current = false; setWatching(false); return }
                doSim(watchRun[watchAt++])
                return
            }
            const inp = { tool: TOOLVALS[toolIdx] }
            if (taxDirty !== null) { inp.tax = taxDirty; taxDirty = null }
            doSim(inp)
        }

        // ---------------------------------------------------------------- paint ----
        // one stroke language: a 1px darker seam — but ONLY where something is
        // built (road, plant, zone, park, station, levee). Bare terrain is
        // seamless like the 1989 map: the old seam on every cell turned the
        // turf into graph paper (#8719). The river keeps its own boundary —
        // the #6046 wet seams — and the cursor's 1px stroke still marks the
        // placement cell, so nothing is lost for alignment.
        const edge = (px, py) => {
            ctx.fillStyle = 'rgba(0,0,0,0.30)'
            ctx.fillRect(px, py, TILE, 1)
            ctx.fillRect(px, py, 1, TILE)
        }
        // #7743: does this cell carry the grid (road or plant)? The road's
        // centerline follows the street's own axis with it.
        const conductsRoad = (x, y) => {
            if (x < 0 || y < 0 || x >= W || y >= H) return false
            const t = gs.grid[y * W + x].t
            return t === T.ROAD || t === T.PLANT
        }
        const drawCell = (x, y, c, tk, lit, smolder, smogN) => {
            const px = x * TILE, py = y * TILE
            if (c.t === T.WATER) {
                // #6046 banks: water touching land gets a shallow tone and a
                // dark 2px wet seam on each land-facing side, so the river
                // reads as a river with banks instead of a floating puddle.
                // Map edges count as water — no banks at the border.
                const onLand = (dx, dy) => {
                    const nx = x + dx, ny = y + dy
                    if (nx < 0 || ny < 0 || nx >= W || ny >= H) return false
                    return gs.grid[ny * W + nx].t !== T.WATER
                }
                const shore = onLand(0, -1) || onLand(0, 1) || onLand(-1, 0) || onLand(1, 0)
                ctx.fillStyle = shore
                    ? (hashNoise(x, y) === 1 ? '#2b6a8e' : '#265e83')
                    : (hashNoise(x, y) === 1 ? '#1e5279' : '#1a4668')
                ctx.fillRect(px, py, TILE, TILE)
                // #13204 water grain: the #10460 density cure at last on the
                // river. Turf, rock and scar all wear ~9% seeded speckle because
                // a flat base averages to a sheet at play scale; the creditor
                // still wore two ripple dashes over a flat fill and read as a
                // blue plate. Eighteen 2px speckles split 6/6/6 across the
                // river's own dark/mid/light tones — the dark pair reads on the
                // shore bases, mid and light on every base (the ripples already
                // proved those two registers read everywhere) — same tileRand
                // register as every grain on the map, zero motion, no hex
                // outside the water palette.
                ctx.fillStyle = '#1a4668'
                for (let k = 0; k < 6; k++) ctx.fillRect(px + 1 + (tileRand(x, y, 300 + k * 6) % 25), py + 1 + (tileRand(x, y, 301 + k * 6) % 25), 2, 2)
                ctx.fillStyle = '#2f6690'
                for (let k = 0; k < 6; k++) ctx.fillRect(px + 1 + (tileRand(x, y, 306 + k * 6) % 25), py + 1 + (tileRand(x, y, 307 + k * 6) % 25), 2, 2)
                ctx.fillStyle = '#3f7fae'
                for (let k = 0; k < 6; k++) ctx.fillRect(px + 1 + (tileRand(x, y, 312 + k * 6) % 25), py + 1 + (tileRand(x, y, 313 + k * 6) % 25), 2, 2)
                // #3887 wave texture: two seeded ripple dashes per tile, so no
                // two water cells are twins; the tick glint stays the bright one.
                ctx.fillStyle = '#2f6690'
                ctx.fillRect(px + 3 + (tileRand(x, y, 1) % 9), py + 5 + (tileRand(x, y, 2) % 6), 6, 2)
                ctx.fillStyle = '#3f7fae'
                ctx.fillRect(px + 9 + (tileRand(x, y, 3) % 7), py + 15 + (tileRand(x, y, 4) % 7), 9, 2)
                // a slow 2-frame shimmer: the glint drifts between two
                // columns/rows every 24 ticks (~0.4 s) and changes tone, so
                // the river visibly breathes on top of the static ripples.
                const ph = Math.floor(tk / 24) % 2
                if ((x + y + Math.floor(tk / 12)) % 4 === 0) {
                    ctx.fillStyle = ph === 0 ? '#5497c4' : '#4e8bb8'
                    ctx.fillRect(px + (ph === 0 ? 4 : 8), py + (ph === 0 ? 9 : 15), 11, 2)
                }
                // wet seam over the ripples: the bank line itself.
                ctx.fillStyle = 'rgba(8,26,40,0.5)'
                if (onLand(0, -1)) ctx.fillRect(px, py, TILE, 2)
                if (onLand(0, 1)) ctx.fillRect(px, py + TILE - 2, TILE, 2)
                if (onLand(-1, 0)) ctx.fillRect(px, py, 2, TILE)
                if (onLand(1, 0)) ctx.fillRect(px + TILE - 2, py, 2, TILE)
                return
            }
            if (c.t === T.ROCK) {
                // ART #3: rock was two flat rects — the one terrain tile with
                // no grain, so the outcrops read as concrete pads. Same seeded
                // register as the grass grain (#5585) and scar rubble (#6238):
                // one base tone, granite speckle, a seeded boulder with a lit
                // cap and a shadowed under-edge. No motion.
                // #10460 pass 2: the seven 1-2px speckles (~2% of the tile)
                // and a boulder whose body sat one step off the base averaged
                // to a flat grey pad at 2.2x upscale — the turf pass (#10460
                // pass 1) proved the cure is density in tones that read
                // against the base. Now eighteen speckles (~9% coverage, same
                // 2px RETRO register) split 6/6/6 across this tile's own dark
                // / light / mica tones, and the boulder re-tiers one step
                // brighter — body #666674, cap #6e6e7c, dark under-edge kept —
                // so its silhouette clears the pad. Same seeded tileRand, zero
                // motion, no hex outside this tile's own palette.
                ctx.fillStyle = '#4c4c58'; ctx.fillRect(px, py, TILE, TILE)
                ctx.fillStyle = '#3a3a44'
                for (let k = 0; k < 6; k++) ctx.fillRect(px + 1 + (tileRand(x, y, 120 + k * 4) % 25), py + 1 + (tileRand(x, y, 121 + k * 4) % 25), 2, 2)
                ctx.fillStyle = '#5a5a68'
                for (let k = 0; k < 6; k++) ctx.fillRect(px + 1 + (tileRand(x, y, 132 + k * 4) % 25), py + 1 + (tileRand(x, y, 133 + k * 4) % 25), 2, 2)
                ctx.fillStyle = '#6e6e7c'
                for (let k = 0; k < 6; k++) ctx.fillRect(px + 1 + (tileRand(x, y, 144 + k * 4) % 25), py + 1 + (tileRand(x, y, 145 + k * 4) % 25), 2, 2)
                const nb = 1 + (tileRand(x, y, 150) % 2)
                for (let k = 0; k < nb; k++) {
                    const bx = px + 2 + (tileRand(x, y, 151 + k) % 14)
                    const by = py + 4 + (tileRand(x, y, 154 + k) % 14)
                    const bw = 8 + (tileRand(x, y, 157 + k) % 5)
                    const bh = 6 + (tileRand(x, y, 160 + k) % 4)
                    ctx.fillStyle = '#666674'; ctx.fillRect(bx, by, bw, bh)
                    ctx.fillStyle = '#6e6e7c'; ctx.fillRect(bx, by, bw, 2)
                    ctx.fillStyle = '#3a3a44'; ctx.fillRect(bx, by + bh, bw, 2)
                }
                return
            }
            // #5585: one turf tone. The old 3-tone hashNoise base broke the
            // field into same-tone squares that read as camo at tile scale;
            // ART #3's texture lives in the seeded grain below, not in blocks.
            // #10186: the field still averaged to a static sheet, so the base
            // now moves at PATCH scale — a 4x4-cell meadow patch picks one of
            // three close greens (the #5585 lesson was per-TILE tone squares;
            // multi-cell patches read as terrain, mown and unmown, not camo).
            // The speckle grain below sits on top unchanged. A scar keeps its
            // torn-earth base: #6238 — rubble speckles in two packed-earth
            // tones, one broken block, a charred smear and a torn seam.
            ctx.fillStyle = c.scar > 0
                ? '#2a2620'
                : ['#1f3e20', '#234424', '#1b371d'][tileRand(x >> 2, y >> 2, 210) % 3]
            ctx.fillRect(px, py, TILE, TILE)
            if (c.scar > 0) {
                // rubble: packed-earth speckles, no two scars twin
                ctx.fillStyle = '#4a4034'
                for (let k = 0; k < 4; k++) ctx.fillRect(px + 1 + (tileRand(x, y, 90 + k) % 22), py + 1 + (tileRand(x, y, 95 + k) % 22), 2 + (tileRand(x, y, 100 + k) % 2), 2)
                ctx.fillStyle = '#5a4e40'
                ctx.fillRect(px + 2 + (tileRand(x, y, 96) % 13), py + 3 + (tileRand(x, y, 97) % 11), 3, 2)
                // one broken block: face, darker under-edge
                ctx.fillStyle = '#4a4034'
                const bx = px + 2 + (tileRand(x, y, 101) % 16), by = py + 2 + (tileRand(x, y, 102) % 15)
                ctx.fillRect(bx, by, 5, 4)
                ctx.fillStyle = '#1a1712'
                ctx.fillRect(bx, by + 3, 5, 1)
                // charred smear: the ground burned a coal seam into itself —
                // charcoal only, never ember red (fire's own language)
                ctx.fillStyle = '#16120d'
                ctx.fillRect(px + 2 + (tileRand(x, y, 103) % 17), py + 1 + (tileRand(x, y, 104) % 9), 3, 2)
                ctx.fillRect(px + 3 + (tileRand(x, y, 105) % 13), py + 4 + (tileRand(x, y, 106) % 10), 2, 2)
                // torn seam: a jagged crack stepping across the tile, pale
                // rim on the light side — the ground split, not just dirt
                const sx = px + 1 + (tileRand(x, y, 107) % 3)
                const sy = py + 3 + (tileRand(x, y, 108) % 5)
                ctx.fillStyle = '#0f0d09'
                ctx.fillRect(sx, sy, 2, 2)
                ctx.fillRect(sx + 3, sy + 3, 2, 2)
                ctx.fillRect(sx + 6, sy + 5, 2, 2)
                ctx.fillRect(sx + 9, sy + 6, 2, 2)
                ctx.fillStyle = '#3d3327'
                ctx.fillRect(sx, sy + 2, 2, 1)
                ctx.fillRect(sx + 3, sy + 5, 2, 1)
                ctx.fillRect(sx + 6, sy + 7, 2, 1)
            } else {
                // #3887 ground grain: seeded speckles in two adjacent greens so
                // the field reads as turf, not a spreadsheet (docs/ART.md #3).
                // Within the RETRO bar — 2 px dots, era palette, zero motion.
                // #6055: five speckles (~2.5% of the tile) still averaged to a
                // flat dark-green sheet at a glance; the pass adds four more and
                // a third, slightly lighter tone. Density, not blocks — the
                // #5585 camo lesson was per-tile tone squares, not speckle count.
                // #10460: at play scale the nine still read as DARK flecks on a
                // sheet — five of nine wore the near-black #182f19 against one
                // light, so the eye averaged speckle, not turf. Now eighteen
                // (≈9% coverage, same 2px RETRO register) split 6/6/6 across
                // the three existing grain tones, so the grain averages to turf
                // green at upscale. Still density, never blocks; same seeded
                // tileRand, so the sim's no-gambling law stands.
                ctx.fillStyle = '#182f19'
                for (let k = 0; k < 6; k++) ctx.fillRect(px + 1 + (tileRand(x, y, 170 + k * 6) % 25), py + 1 + (tileRand(x, y, 171 + k * 6) % 25), 2, 2)
                ctx.fillStyle = '#2b5229'
                for (let k = 0; k < 6; k++) ctx.fillRect(px + 1 + (tileRand(x, y, 206 + k * 6) % 25), py + 1 + (tileRand(x, y, 207 + k * 6) % 25), 2, 2)
                ctx.fillStyle = '#356331'
                for (let k = 0; k < 6; k++) ctx.fillRect(px + 1 + (tileRand(x, y, 242 + k * 6) % 25), py + 1 + (tileRand(x, y, 243 + k * 6) % 25), 2, 2)
                // #11685 gap 1: the three patch greens averaged to one green at
                // play scale, so the mown/unmown promise (#10186) read as a static
                // noise sheet. The cure is the patch's own edge, not more tone: a
                // 2px shaded seam on every side whose neighbour patch wears a
                // different green — water's bank-seam technique (#6046) one
                // register quieter, so turf reads as mown plots laid side by
                // side. Same seeded tileRand as the base fill, zero motion, no
                // hex outside the field's own tones (the seam is a shaded alpha,
                // the same register the plant's flank uses).
                const pid = tileRand(x >> 2, y >> 2, 210) % 3
                const pidR = tileRand((x >> 2) + 1, y >> 2, 210) % 3
                const pidB = tileRand(x >> 2, (y >> 2) + 1, 210) % 3
                ctx.fillStyle = 'rgba(10,26,12,0.22)'
                if ((x & 3) === 3 && pidR !== pid) ctx.fillRect(px + TILE - 2, py, 2, TILE)
                if ((y & 3) === 3 && pidB !== pid) ctx.fillRect(px, py + TILE - 2, TILE, 2)
            }
            if (c.t === T.ROAD) {
                ctx.fillStyle = '#3b3b45'; ctx.fillRect(px, py, TILE, TILE)
                // #7743 the centerline IS the duct: power riding the road graph
                // finally reads. The dash runs along the street's own axis (a
                // horizontal street wore vertical ticks before), and carries the
                // grid's state — dead road a dark slate dash, lit road warm
                // brass. Same 2px register, era palette, zero motion.
                const nh = conductsRoad(x - 1, y) || conductsRoad(x + 1, y)
                const nv = conductsRoad(x, y - 1) || conductsRoad(x, y + 1)
                ctx.fillStyle = lit ? '#c9a83c' : '#4b4b55'
                if (nh && !nv) {
                    ctx.fillRect(px + 2, py + TILE / 2 - 1, 7, 2); ctx.fillRect(px + TILE - 9, py + TILE / 2 - 1, 7, 2)
                } else if (nv && !nh) {
                    ctx.fillRect(px + TILE / 2 - 1, py + 2, 2, 7); ctx.fillRect(px + TILE / 2 - 1, py + TILE - 9, 2, 7)
                } else {
                    ctx.fillRect(px + TILE / 2 - 1, py + 2, 2, 6); ctx.fillRect(px + TILE / 2 - 1, py + TILE - 8, 2, 6)
                    if (nh) { ctx.fillRect(px + 2, py + TILE / 2 - 1, 7, 2); ctx.fillRect(px + TILE - 9, py + TILE / 2 - 1, 7, 2) }
                }
            } else if (c.t === T.PARK) {
                ctx.fillStyle = '#2c6b3a'; ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6)
                ctx.fillStyle = '#57c95e'; ctx.fillRect(px + 8, py + 6, 8, 10)
                ctx.fillStyle = '#7a5a3a'; ctx.fillRect(px + 11, py + 16, 2, 6)
            } else if (c.t === T.PLANT) {
                // #6055: the plant was a flat crate with two dots hovering over
                // it while the zones beside it wore the #4741 facade language.
                // Now the body carries that language — roof lip, dark right
                // flank, seeded grain, two seeded lit windows — and the old
                // blink rides two real stacks rising off the roof. Same tk
                // rhythm (no new motion), same tileRand register, era palette.
                ctx.fillStyle = '#4d4436'; ctx.fillRect(px + 3, py + 5, TILE - 6, TILE - 9)
                ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(px + 3, py + 5, TILE - 6, 2)
                ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(px + TILE - 5, py + 7, 1, TILE - 11)
                ctx.fillStyle = '#3a332a'
                ctx.fillRect(px + 7, py + 1, 4, 5); ctx.fillRect(px + 16, py + 2, 3, 4)
                ctx.fillStyle = tk % 40 < 20 ? '#ffd23e' : '#ffb32e'
                ctx.fillRect(px + 7, py + 1, 4, 2); ctx.fillRect(px + 16, py + 2, 3, 2)
                if (tileRand(x, y, 64) % 3) { ctx.fillStyle = '#ffcf6b'; ctx.fillRect(px + 6, py + 10, 2, 2) }
                if (tileRand(x, y, 65) % 3) { ctx.fillStyle = '#ffe9a6'; ctx.fillRect(px + 19, py + 12, 2, 2) }
                ctx.fillStyle = '#40382b'
                ctx.fillRect(px + 5 + (tileRand(x, y, 60) % 15), py + 10 + (tileRand(x, y, 61) % 9), 2, 2)
                ctx.fillRect(px + 7 + (tileRand(x, y, 62) % 13), py + 14 + (tileRand(x, y, 63) % 7), 2, 2)
                ctx.fillStyle = '#8f2f2f'; ctx.fillRect(px + 6, py + TILE - 8, TILE - 12, 4)
            } else if (c.t === T.FIRE) {
                // a station, not a hospital: a flame over the roof line, same
                // fire palette as the burning cells (a white cross read as a
                // clinic and players bypassed it)
                ctx.fillStyle = '#8f2f2f'; ctx.fillRect(px + 4, py + 10, TILE - 8, TILE - 14)
                // #6055: the same #4741 facade language on the station body —
                // roof lip, dark right flank, seeded grain, and two seeded lit
                // windows flanking the door, so the masonry reads as masonry.
                ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(px + 4, py + 10, TILE - 8, 2)
                if (tileRand(x, y, 70) % 3) { ctx.fillStyle = '#ffcf6b'; ctx.fillRect(px + 6, py + 14, 2, 2) }
                if (tileRand(x, y, 71) % 3) { ctx.fillStyle = '#ffe9a6'; ctx.fillRect(px + 19, py + 14, 2, 2) }
                ctx.fillStyle = '#6b2626'
                ctx.fillRect(px + 5 + (tileRand(x, y, 72) % 6), py + 20 + (tileRand(x, y, 73) % 5), 2, 2)
                ctx.fillRect(px + 18 + (tileRand(x, y, 74) % 4), py + 21 + (tileRand(x, y, 75) % 4), 2, 2)
                ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(px + TILE - 5, py + 12, 1, TILE - 16)
                ctx.fillStyle = '#5e1d1d'; ctx.fillRect(px + 11, py + 17, 6, TILE - 17)
                ctx.fillStyle = '#ff7d3d'; ctx.fillRect(px + 10, py + 3, 8, 7)
                ctx.fillStyle = '#ffcf3d'; ctx.fillRect(px + 12, py + 5, 4, 5)
            } else if (c.t === T.LEVEE) {
                // #6071 a levee is an earth berm, not a wall: dark packed
                // earth, a sunlit crest, seeded grain (docs/ART.md #3 — the
                // same language as the turf), and a wet seam on every side
                // that faces water, so the river reads as leaning on it.
                ctx.fillStyle = '#54432e'; ctx.fillRect(px + 2, py + 6, TILE - 4, TILE - 10)
                ctx.fillStyle = '#8f7448'; ctx.fillRect(px + 2, py + 6, TILE - 4, 3)
                ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(px + 2, py + 9, 2, TILE - 13)
                ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(px + 2, py + TILE - 6, TILE - 4, 2)
                ctx.fillStyle = '#3a2e1e'
                ctx.fillRect(px + 4 + (tileRand(x, y, 40) % (TILE - 9)), py + 11 + (tileRand(x, y, 41) % 8), 2, 2)
                ctx.fillRect(px + 6 + (tileRand(x, y, 42) % (TILE - 13)), py + 13 + (tileRand(x, y, 43) % 7), 2, 2)
                const wet = (dx, dy) => {
                    const nx = x + dx, ny = y + dy
                    return nx >= 0 && ny >= 0 && nx < W && ny < H && gs.grid[ny * W + nx].t === T.WATER
                }
                ctx.fillStyle = 'rgba(8,26,40,0.55)'
                if (wet(0, -1)) ctx.fillRect(px + 2, py + 6, TILE - 4, 2)
                if (wet(0, 1)) ctx.fillRect(px + 2, py + TILE - 8, TILE - 4, 2)
                if (wet(-1, 0)) ctx.fillRect(px + 2, py + 9, 2, TILE - 13)
                if (wet(1, 0)) ctx.fillRect(px + TILE - 4, py + 9, 2, TILE - 13)
                // #6081 the lap: while standing flood presses on the berm the
                // water itself leans on the wall — an animated band on every
                // flooded-facing side, drifting on the river's 24-tick breath.
                // A levee raised AFTER the surge gets the lap too: the river is
                // still up, and the wall takes the pressure it was built for.
                const lapped = (dx, dy) => {
                    const nx = x + dx, ny = y + dy
                    return nx >= 0 && ny >= 0 && nx < W && ny < H && gs.grid[ny * W + nx].flood > 0
                }
                const drift = Math.floor(tk / 24) % 2
                ctx.fillStyle = 'rgba(38,94,131,0.9)'
                if (lapped(0, -1)) ctx.fillRect(px + 2, py + 3 + drift, TILE - 4, 3)
                if (lapped(0, 1)) ctx.fillRect(px + 2, py + TILE - 6 - drift, TILE - 4, 3)
                if (lapped(-1, 0)) ctx.fillRect(px + 3 + drift, py + 9, 3, TILE - 13)
                if (lapped(1, 0)) ctx.fillRect(px + TILE - 6 - drift, py + 9, 3, TILE - 13)
                ctx.fillStyle = '#5497c4'
                if (lapped(0, -1)) ctx.fillRect(px + 6 + drift * 4, py + 4 + drift, 6, 1)
                if (lapped(0, 1)) ctx.fillRect(px + 10 - drift * 4, py + TILE - 5 - drift, 6, 1)
            } else if (T.RES <= c.t && c.t <= T.IND) {
                const base = ['#3a5a6b', '#274a5e', '#33465e', '#1e3a4e'][Math.min(3, c.lvl)]
                ctx.fillStyle = base; ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6)
                // #10444 the look page's care sentence promised seeded masonry
                // grain on the grown lot and the base was still the flat four-
                // tone fill. #12703: the grain and the lip/flank were faint
                // alphas (22%/7%/12%/30%) on the dark bases — a fraction of one
                // luminance step at play scale, so every lot read as a flat
                // chip. Solid era-palette registers now (docs/ART.md #3 —
                // texture, not flat fill): a speckle darker than the darkest
                // base tone, one lighter than the lightest, flat rects only.
                // Seeded via tileRand like every grain on the map.
                ctx.fillStyle = '#142834'
                ctx.fillRect(px + 4 + (tileRand(x, y, 80) % 19), py + 5 + (tileRand(x, y, 81) % 17), 2, 1)
                ctx.fillRect(px + 6 + (tileRand(x, y, 82) % 15), py + 12 + (tileRand(x, y, 83) % 10), 2, 1)
                ctx.fillRect(px + 22 + (tileRand(x, y, 84) % 3), py + 8 + (tileRand(x, y, 85) % 13), 1, 2)
                ctx.fillStyle = '#5f8496'
                ctx.fillRect(px + 5 + (tileRand(x, y, 86) % 17), py + 9 + (tileRand(x, y, 87) % 12), 2, 1)
                ctx.fillRect(px + 16 + (tileRand(x, y, 88) % 8), py + 20 + (tileRand(x, y, 89) % 4), 2, 1)
                // #4741 facades, not flat slabs (docs/ART.md #3): light falls from
                // the left — a roof lip on the lot, a darker right flank on each
                // tower — and seeded lit windows, so a district reads as a lit
                // city, not a colour field. 1–2 px cells, era palette, zero
                // motion, deterministic via tileRand like the grass grain (#3887).
                // #12703: the lip was a 12% white alpha — invisible at play
                // scale. A solid light masonry slate reads as the lit top edge
                // of the wall on every base tone, flat rect, era palette.
                ctx.fillStyle = '#8fa9b8'; ctx.fillRect(px + 3, py + 3, TILE - 6, 2)
                const col = c.t === T.RES ? '#57c95e' : c.t === T.COM ? '#4aa3ff' : '#d07a3a'
                const h = 4 + c.lvl * 4, h2 = Math.max(3, h - 3)
                const t1 = py + TILE - 4 - h, t2 = py + TILE - 4 - h2
                ctx.fillStyle = col
                ctx.fillRect(px + 5, t1, 7, h)
                ctx.fillRect(px + 15, t2, 7, h2)
                // #12703: the right flank was a 30% black 1px — one subpixel
                // step at phone scale. Solid near-black, two px wide: the
                // light-from-the-left read survives at every canvas scale.
                ctx.fillStyle = '#101d27'
                ctx.fillRect(px + 11, t1, 2, h); ctx.fillRect(px + 21, t2, 2, h2)
                // floors every 4 px + seeded lit cells — no two blocks twin.
                // #7743: the lights ride the grid — an unpowered lot keeps its
                // windows dark, so a dead district stops reading as a lit one.
                // c.lit is the sim's own per-lot power flag (yearTick), not the
                // roads-only `lit` param this tile is drawn with.
                const LIT = ['#ffe9a6', '#ffcf6b']
                const WIN = c.lit ? LIT : ['#20262e', '#1b2129']
                for (let k = 0; k * 4 + 5 <= h; k++) {
                    ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(px + 5, t1 + 3 + k * 4, 7, 1)
                    if (tileRand(x, y, 20 + k) % 3) { ctx.fillStyle = WIN[(x + y + k) % 2]; ctx.fillRect(px + 6, t1 + 1 + k * 4, 2, 2) }
                }
                for (let k = 0; k * 4 + 5 <= h2; k++) {
                    ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(px + 15, t2 + 3 + k * 4, 7, 1)
                    if (tileRand(x, y, 30 + k) % 3) { ctx.fillStyle = WIN[(x + y + k + 1) % 2]; ctx.fillRect(px + 16, t2 + 1 + k * 4, 2, 2) }
                }
                // #10444 the look page's care sentence also promised stack smoke
                // on industry — the one motion channel the page allows outside
                // fire and water, and the city spent none of its allowance. A
                // LIT works wears a brick stack off its taller tower with three
                // puffs that rise and drift on the river's 24-tick breath: the
                // chimneys say "working" at play scale, so a district reads as
                // industry and not as orange chips. Deterministic in tk like the
                // water glint (#3887), seeded so no two stacks twin, and unlit
                // industry keeps its stack dark — #7743's law: a dead district
                // stops reading as a live one. Puffs may rise past the tile's
                // top edge; rows paint top-down, so the smoke lands OVER the
                // neighbour above, which is what a chimney does.
                if (c.t === T.IND && c.lit) {
                    const sx = px + 6 + (tileRand(x, y, 91) % 3)
                    const stop = t1 - 3
                    ctx.fillStyle = '#7a5a3a'; ctx.fillRect(sx, stop, 3, 4)
                    ctx.fillStyle = '#5e4028'; ctx.fillRect(sx, stop, 3, 1)
                    const breath = Math.floor(tk / 24) % 2
                    const drift = (Math.floor(tk / 24) + x + y) % 4
                    // #12703: the puffs were 0.50/0.34/0.22 alphas — at play
                    // scale the stack read as a brick with no breath. Same
                    // three puffs, same 24-tick breath, lifted to registers
                    // that survive a 0.55x phone canvas; still soft, still
                    // translucent, still the page's one motion channel.
                    ctx.fillStyle = 'rgba(214,214,222,0.72)'
                    ctx.fillRect(sx + 1 + ((drift + breath) % 2), stop - 3, 3, 2)
                    ctx.fillStyle = 'rgba(180,180,192,0.55)'
                    ctx.fillRect(sx + ((drift + breath + 1) % 3), stop - 6, 2, 2)
                    ctx.fillStyle = 'rgba(150,150,164,0.38)'
                    ctx.fillRect(sx + ((drift + breath) % 2), stop - 8, 2, 2)
                }
            }
            // #6081 standing water: a drowned lot keeps the river's own pixel
            // language — shallow tone, seeded ripples, the same 24-tick glint
            // drift — and the lake DRAINS: flood=2 covers the cell, flood=1
            // pulls the waterline down and leaves a wet mud band above it. When
            // the countdown ends the scar reads bare, so flood scar and fire
            // ash stop being the same picture.
            if (c.flood > 0) {
                const wl = c.flood >= 2 ? 3 : 10        // waterline row within the tile
                ctx.fillStyle = hashNoise(x, y) === 1 ? '#2b6a8e' : '#265e83'
                ctx.fillRect(px + 2, py + wl, TILE - 4, TILE - 3 - wl)
                ctx.fillStyle = '#2f6690'
                ctx.fillRect(px + 4 + (tileRand(x, y, 50) % 9), py + wl + 3 + (tileRand(x, y, 51) % 4), 6, 2)
                ctx.fillStyle = '#3f7fae'
                ctx.fillRect(px + 10 + (tileRand(x, y, 52) % 8), py + wl + 8 + (tileRand(x, y, 53) % 5), 8, 2)
                const ph = Math.floor(tk / 24) % 2
                if ((x + y + Math.floor(tk / 12)) % 3 === 0) {
                    ctx.fillStyle = ph === 0 ? '#5497c4' : '#4e8bb8'
                    ctx.fillRect(px + (ph === 0 ? 5 : 9), py + wl + 5, 10, 2)
                }
                if (c.flood === 1) {
                    // the drained year: wet mud where the waterline used to be
                    ctx.fillStyle = '#3a3226'
                    ctx.fillRect(px + 2, py + 3, TILE - 4, 7)
                    ctx.fillStyle = '#4a4034'
                    ctx.fillRect(px + 6, py + 5, 3, 3)
                    ctx.fillRect(px + 17, py + 6, 2, 2)
                }
            }
            if (c.burn) {
                ctx.fillStyle = (x + y + Math.floor(tk / 4)) % 2 ? '#ff7d3d' : '#ffcf3d'
                const f = 6 + ((x * 3 + tk) % 5)
                ctx.fillRect(px + 9, py + 12 - (f >> 1), 10, f + 6)
                ctx.fillRect(px + 4, py + TILE - 3 - (f >> 1), 5, f >> 1)
                ctx.fillRect(px + 19, py + TILE - 3 - (f >> 1), 5, f >> 1)
            }
            // #6099 the smolder: the year BEFORE a seed strikes, its cell is
            // charred and its embers breathe — the fire's own pixel language
            // at low heat. The 24-tick breath is the river's clock, not the
            // fire's 4-tick flicker: it says "something is coming", and the
            // scar tones say where. Positions are seeded (tileRand), so no
            // two smolders are twins. A burning or drowned cell never
            // smolders — fire and water own their cell's fate.
            if (smolder && !c.burn && !c.flood) {
                ctx.fillStyle = '#241f18'
                ctx.fillRect(px + 4, py + 5, TILE - 8, TILE - 9)
                ctx.fillRect(px + 5 + (tileRand(x, y, 60) % 6), py + 3 + (tileRand(x, y, 61) % 4), 9, 4)
                ctx.fillRect(px + 8 + (tileRand(x, y, 62) % 7), py + TILE - 10 - (tileRand(x, y, 63) % 4), 10, 5)
                ctx.fillStyle = '#3a3128'
                ctx.fillRect(px + 5 + (tileRand(x, y, 64) % 15), py + 6 + (tileRand(x, y, 65) % 13), 2, 2)
                ctx.fillRect(px + 15 - (tileRand(x, y, 66) % 10), py + 12 - (tileRand(x, y, 67) % 7), 2, 2)
                const ph = Math.floor(tk / 24) % 2
                ctx.fillStyle = ph === 0 ? '#8f2f2f' : '#ff7d3d'
                ctx.fillRect(px + 7 + (tileRand(x, y, 68) % 5), py + 8 + (tileRand(x, y, 69) % 6), 2, 2)
                ctx.fillRect(px + 15 + (tileRand(x, y, 70) % 5), py + 13 + (tileRand(x, y, 71) % 5), 2, 2)
                if (ph === 1) {
                    ctx.fillStyle = '#ffcf3d'
                    ctx.fillRect(px + 11 + (tileRand(x, y, 72) % 5), py + 10 + (tileRand(x, y, 73) % 6), 1, 1)
                }
            }
            // #12812 the smog haze: poisoned land wears the industry's own
            // breath — a seeded sulfur wash on the river's 24-tick clock,
            // three densities by stack count (the sim's −0.15·smog growth
            // and −0.3·smog income terms, made visible). Burning or drowned
            // cells never haze — fire and water own their cell's fate, the
            // smolder's rule. Positions are seeded (tileRand), so no two
            // hazes are twins.
            if (smogN > 0 && !c.burn && !c.flood) {
                const tier = smogN >= 5 ? 2 : smogN >= 3 ? 1 : 0
                const ph = Math.floor(tk / 24) % 2
                ctx.fillStyle = ['rgba(138,130,86,0.16)', 'rgba(138,130,86,0.26)', 'rgba(126,118,78,0.34)'][tier]
                ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4)
                const specks = 3 + tier * 3
                for (let k = 0; k < specks; k++) {
                    const qx = px + 3 + (tileRand(x, y, 80 + k) % (TILE - 8)) + (ph && k % 3 === 0 ? 1 : 0)
                    const qy = py + 3 + (tileRand(x, y, 90 + k) % (TILE - 8))
                    ctx.fillStyle = k % 2 ? '#8a8256' : '#6e684e'
                    ctx.fillRect(qx, qy, 2, 2)
                }
                if (tier === 2) {
                    // the thick belt: a soot band along the tile's top edge
                    ctx.fillStyle = 'rgba(70,66,52,0.30)'
                    ctx.fillRect(px + 2, py + 2, TILE - 4, 4)
                }
            }
            // seam only on built cells — bare turf stays seamless (#8719)
            if (c.t !== T.GRASS) edge(px, py)
        }

        const paint = () => {
            const tk = gs.tick
            const lit = litSet(gs)
            // #12812 the smog field, read fresh every frame like the lit set —
            // derived state, never a grid field, so the haze can never disagree
            // with the poison the economy actually reads.
            const smog = smogSet(gs)
            // #6099/#6110: the smolder set and the fire forecast — BOTH derived
            // from the fire script every frame in ONE walk (a handful of seeds;
            // the walk is the export's whole job), never a grid field, so the
            // warning cannot drift from the law it warns about. The smolder
            // marks the seed; the forecast marks the cell the law will strike.
            const fore = fireForecasts(gs)
            const smolderSet = new Set(fore.map((f) => f.y * W + f.x))
            // #6213 the shake: for 40 ticks after a quake the world layer
            // translates under a decaying, tk-seeded jitter — deterministic
            // (screenshots and replays see the same frame; no dice in the
            // juice either). The HUD draws OUTSIDE the wrap below: the ground
            // moves, the instruments do not.
            const shakeLeft = shakeUntil - tk
            ctx.save()
            if (shakeLeft > 0) {
                const amp = Math.max(1, Math.min(3, Math.ceil(shakeLeft / 14)))
                ctx.translate(((tk * 13) % (amp * 2 + 1)) - amp, ((tk * 7) % (amp * 2 + 1)) - amp)
            }
            ctx.fillStyle = '#0c1410'
            ctx.fillRect(-4, -4, PXW + 8, PXH + 8)
            for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) drawCell(x, y, gs.grid[y * W + x], tk, lit.has(y * W + x), smolderSet.has(y * W + x), smog.get(y * W + x) || 0)
            // #6278 the fire plan made visible: while the FIRE tool is in hand,
            // the douse law stops being a footnote. Every cell a standing station
            // covers — Chebyshev CFG.fireRadius, the SAME reach the lifecycle's
            // douse check uses, read fresh every frame so the tint can never
            // disagree with the law — a light ember wash ringed by a crisp rim
            // (#6291: the wash stays at planning height so the terrain under it
            // reads), and the cursor
            // previews the coverage a NEW station here would ADD (the marginal
            // gain, not the overlap). The preview only lights where the law would
            // accept the build: bare ground, not burning, road-adjacent, affordable.
            // Static, one walk, no motion of its own: a planning surface, not an
            // event — the fire family's own warning colors at planning height.
            if (screenRef.current === 'play' && TOOLVALS[toolIdx] === T.FIRE) {
                const R = CFG.fireRadius
                const covered = new Set()
                for (let i = 0; i < gs.grid.length; i++) {
                    if (gs.grid[i].t !== T.FIRE) continue
                    const sx = i % W, sy = (i - sx) / W
                    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
                        const cx = sx + dx, cy = sy + dy
                        if (cx < 0 || cy < 0 || cx >= W || cy >= H) continue
                        covered.add(cy * W + cx)
                    }
                }
                ctx.fillStyle = 'rgba(255,125,61,0.20)'
                for (const i of covered) ctx.fillRect((i % W) * TILE, Math.floor(i / W) * TILE, TILE, TILE)
                // #6291 the rim, not the wash: 2px of ember on every edge the
                // coverage does NOT cover, so the footprint stays crisp at a
                // glance while the terrain under the tint — grass speckle, road
                // dashes, rubble — keeps reading. An edge shared by two stations'
                // reach gets no line: the union is one footprint.
                ctx.fillStyle = '#ff7d3d'
                for (const i of covered) {
                    const sx = i % W, sy = (i - sx) / W
                    const x0 = sx * TILE, y0 = sy * TILE
                    if (sy === 0 || !covered.has(i - W)) ctx.fillRect(x0, y0, TILE, 2)
                    if (sy === H - 1 || !covered.has(i + W)) ctx.fillRect(x0, y0 + TILE - 2, TILE, 2)
                    if (sx === 0 || !covered.has(i - 1)) ctx.fillRect(x0, y0, 2, TILE)
                    if (sx === W - 1 || !covered.has(i + 1)) ctx.fillRect(x0 + TILE - 2, y0, 2, TILE)
                }
                const { x: cx0, y: cy0 } = gs.cursor
                const cc = gs.grid[cy0 * W + cx0]
                const nearRoad = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
                    const nx = cx0 + dx, ny = cy0 + dy
                    return nx >= 0 && ny >= 0 && nx < W && ny < H && gs.grid[ny * W + nx].t === T.ROAD
                })
                if (cc.t === T.GRASS && !cc.burn && nearRoad && gs.funds >= CFG.cost.fire) {
                    ctx.fillStyle = 'rgba(255,207,61,0.18)'
                    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
                        const px = cx0 + dx, py = cy0 + dy
                        if (px < 0 || py < 0 || px >= W || py >= H) continue
                        if (covered.has(py * W + px)) continue
                        ctx.fillRect(px * TILE, py * TILE, TILE, TILE)
                    }
                }
            }
            // #6110 the forecast: corner brackets on the marked cell. The
            // smolder says SOMETHING is coming; the brackets say WHERE. Fire's
            // own colors at warning height — the smolder's embers breathe at
            // low heat, these are the target lock — on the river's 24-tick
            // clock, so the two warnings breathe together. 2px arms inset 2px:
            // distinct from the cursor's full 1px rectangle. Two seeds may
            // mark the same cell; identical overdraw, one look. A null strike
            // is the dud year: nothing developed anywhere, nothing to mark.
            ctx.fillStyle = Math.floor(tk / 24) % 2 === 0 ? '#ff7d3d' : '#ffcf3d'
            for (const f of fore) {
                if (!f.strike) continue
                const bx = f.strike[0] * TILE, by = f.strike[1] * TILE
                ctx.fillRect(bx + 2, by + 2, 6, 2); ctx.fillRect(bx + 2, by + 2, 2, 6)
                ctx.fillRect(bx + TILE - 8, by + 2, 6, 2); ctx.fillRect(bx + TILE - 4, by + 2, 2, 6)
                ctx.fillRect(bx + 2, by + TILE - 4, 6, 2); ctx.fillRect(bx + 2, by + TILE - 8, 2, 6)
                ctx.fillRect(bx + TILE - 8, by + TILE - 4, 6, 2); ctx.fillRect(bx + TILE - 4, by + TILE - 8, 2, 6)
            }
            // #6213 the foreshock's crack: the year before the quake, the
            // epicenter is marked — a jagged earth-tone fissure on the seed
            // and corner brackets on the shake zone, the fire forecast's own
            // warning language at earth height: the smolder says SOMETHING,
            // the brackets say WHERE, and these say the GROUND will move.
            // Derived from quakeWatch — the same law yearTick pushes the
            // quakewatch event under — breathing on the river's 24-tick clock.
            const qw = quakeWatch(gs)
            if (qw) {
                const ex = qw.x * TILE, ey = qw.y * TILE
                const warm = Math.floor(tk / 24) % 2 === 0
                // the fissure: three seeded jagged legs walking out of the center
                ctx.fillStyle = warm ? '#c8b89a' : '#8f7448'
                for (let k = 0; k < 3; k++) {
                    let fx = ex + 13, fy = ey + 13
                    for (let s = 0; s < 4; s++) {
                        fx += (tileRand(qw.x, qw.y, 80 + k * 10 + s) % 7) - 3
                        fy += (tileRand(qw.x, qw.y, 81 + k * 10 + s) % 7) - 3
                        ctx.fillRect(fx, fy, 2, 2)
                    }
                }
                // the shake zone: corner brackets on the (2r+1) box — arms
                // pointing in, same 2px language as the fire forecast
                ctx.fillStyle = warm ? '#8f7448' : '#c8b89a'
                const bx = (qw.x - qw.r) * TILE, by = (qw.y - qw.r) * TILE
                const bw = (qw.r * 2 + 1) * TILE
                ctx.fillRect(bx + 2, by + 2, 6, 2); ctx.fillRect(bx + 2, by + 2, 2, 6)
                ctx.fillRect(bx + bw - 8, by + 2, 6, 2); ctx.fillRect(bx + bw - 4, by + 2, 2, 6)
                ctx.fillRect(bx + 2, by + bw - 4, 6, 2); ctx.fillRect(bx + 2, by + bw - 8, 2, 6)
                ctx.fillRect(bx + bw - 8, by + bw - 4, 6, 2); ctx.fillRect(bx + bw - 4, by + bw - 8, 2, 6)
            }
            // #6118 the tornado, made visible: the law has always walked
            // g.tornadoAt one cell a year — this is the funnel that walk draws.
            // A crown-wide, waist-narrow stack of dust bands, swaying harder the
            // higher it climbs, on a clock faster than the fire's flicker;
            // contact grit orbits the foot and dust trails out as it passes.
            // Earth-family dust — the road's own tones, no new hue: a tornado
            // is dirt in the air, and this palette already said so.
            if (gs.tornadoAt) {
                const [tx, ty] = gs.tornadoAt
                const cx = tx * TILE + (TILE >> 1)
                const foot = ty * TILE + TILE - 4
                const ph = Math.floor(tk / 3)
                for (let b = 0; b < 13; b++) {
                    const t = b / 12
                    const w = 4 + Math.round(t * 15)
                    const sway = Math.round(Math.sin(b * 0.9 + ph * 0.8) * (0.5 + t * 2))
                    const bx = cx - (w >> 1) + sway
                    const by = foot - (b + 1) * 4
                    ctx.fillStyle = b % 3 === 0 ? '#c8b89a' : b % 3 === 1 ? '#b3905e' : '#8f7448'
                    ctx.fillRect(bx, by, w, 4)
                    ctx.fillStyle = '#4a4034'
                    ctx.fillRect(bx + w - 2, by, 2, 4)
                }
                // the contact swirl — debris orbiting the foot, two frames
                ctx.fillStyle = '#3a3226'
                ctx.fillRect(cx - 7 + (ph % 2) * 9, foot - 1, 4, 2)
                ctx.fillRect(cx + 3 - (ph % 2) * 7, foot + 2, 3, 2)
                // trailing dust, kicked up every few ticks while it walks —
                // tk-gated so a paused world stays one frozen frame
                if (tk !== dustTk && tk % 5 === 0) {
                    dustTk = tk
                    for (let k = 0; k < 2; k++) {
                        const a = (tk * 0.7 + k * 2.4) % 6.28
                        parts.push({ x: cx + Math.cos(a) * 7, y: foot - 2 + Math.sin(a) * 3, vx: Math.cos(a) * 0.8, vy: -0.5 - Math.abs(Math.sin(a)) * 0.5, t: 0, col: k ? '#c9b48a' : '#b3905e' })
                    }
                }
            }
            for (let i = parts.length - 1; i >= 0; i--) {
                const p = parts[i]; p.t++; p.x += p.vx; p.y += p.vy
                if (p.t > 30) { parts.splice(i, 1); continue }
                ctx.globalAlpha = 1 - p.t / 30; ctx.fillStyle = p.col
                ctx.fillRect(p.x, p.y, 2.5, 2.5)
            }
            ctx.globalAlpha = 1
            ctx.restore() // #6213: end the shake wrap — the HUD below draws unshaken
            if (screenRef.current === 'play') {
                const { x, y } = gs.cursor
                ctx.strokeStyle = tk % 36 < 18 ? '#ffffff' : TOOLCOLS[toolIdx]
                ctx.lineWidth = 1
                ctx.strokeRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2)
                ctx.font = 'bold 11px monospace'
                ctx.fillStyle = TOOLCOLS[toolIdx]
                ctx.fillText(TOOLNAMES[toolIdx], x * TILE + 2, y * TILE - 3)
            }
            // RCI demand bars (#6056) — the original's signature instrument,
            // top-right where SimCity (1989) hung it: three bars over a baseline,
            // green above when the city WANTS more of that zone, red below when
            // it wants less. The bars read gs.demand — the sim's own yearTick
            // verdicts — so the readout can never disagree with the economy.
            // Bar colour = the zone's tool-strip colour; letters match the legend.
            if (screenRef.current === 'play' && gs.demand) {
                const px = PXW - 58, py = 6
                ctx.fillStyle = 'rgba(0,0,0,0.55)'
                ctx.fillRect(px, py, 52, 60)
                ctx.strokeStyle = '#2a3a2c'
                ctx.strokeRect(px + 0.5, py + 0.5, 51, 59)
                const base = py + 30
                ctx.strokeStyle = '#5a6a5c'
                ctx.beginPath(); ctx.moveTo(px + 6, base + 0.5); ctx.lineTo(px + 46, base + 0.5); ctx.stroke()
                const rows = [['R', gs.demand.res, '#57c95e'], ['C', gs.demand.com, '#4aa3ff'], ['I', gs.demand.ind, '#d07a3a']]
                ctx.font = 'bold 10px monospace'
                rows.forEach(([ch, d, col], i) => {
                    const cx = px + 12 + i * 14
                    const ratio = d.n ? Math.max(-1, Math.min(1, (d.up - d.down) / d.n)) : 0
                    const len = ratio === 0 ? 0 : Math.max(2, Math.round(Math.abs(ratio) * 16))
                    ctx.globalAlpha = ratio === 0 ? 1 : 0.45 + 0.55 * Math.abs(ratio)
                    ctx.fillStyle = ratio >= 0 ? col : '#ff5d5d'
                    if (len) ctx.fillRect(cx - 5, ratio >= 0 ? base - len : base + 1, 10, len)
                    ctx.globalAlpha = 1
                    ctx.fillStyle = col
                    ctx.fillText(ch, cx - 3, py + 56)
                })
            }
            const barH = 18
            ctx.fillStyle = 'rgba(0,0,0,0.55)'
            ctx.fillRect(0, PXH - barH, PXW, barH)
            ctx.font = 'bold 11px monospace'
            // #4358 legibility: idle labels read as grey-on-black fog; the strip now
            // carries a colour legend — a chip of each tool's tile colour before its
            // name — so the menu teaches the world it paints (docs/ART.md HUD clarity).
            // #9504: the 1989 cabinet priced every tool cursor — a $160 fire
            // station that reads as free until the ledger ticks is a trap, so
            // the strip carries the price next to the name (TOOLTIPS, the cost
            // table, was dead code until now). Slots widened 56→72 to fit
            // "PLANT $150" at 11px mono; the row still ends inside PXW.
            TOOLNAMES.forEach((nm, i) => {
                const bx = 6 + i * 72
                const sel = i === toolIdx && screenRef.current === 'play'
                ctx.fillStyle = TOOLCOLS[i]
                ctx.fillRect(bx, PXH - 13, 6, 6)
                ctx.fillStyle = sel ? TOOLCOLS[i] : '#a7afbd'
                ctx.fillText(nm, bx + 9, PXH - 6)
                const nameW = ctx.measureText(nm).width
                // price one step smaller (9px): at 11px "PLANT $150" overruns
                // the 72px slot and touches the next tool's chip
                ctx.font = 'bold 9px monospace'
                ctx.fillStyle = sel ? '#cfd6e9' : '#7d8694'
                ctx.fillText(`$${TOOLTIPS[i]}`, bx + 9 + nameW + 3, PXH - 6)
                ctx.font = 'bold 11px monospace'
                if (sel) { ctx.fillRect(bx - 3, PXH - 16, 68, 2) }
            })
        }

        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 90) return
            lastHud = now
            const h = hudRef.current
            const S = SCEN[gs.sc]
            if (h.pop) h.pop.textContent = `${gs.pop}/${S.target}`
            if (h.funds) h.funds.textContent = `$${gs.funds}`
            if (h.year) h.year.textContent = `Y${gs.year}/${S.deadline}`
            if (h.jobs) h.jobs.textContent = `J ${gs.jobs}`
            if (h.tax) h.tax.textContent = `tax ${gs.tax}%`
            if (h.toast) { h.toast.textContent = toastMsg; h.toast.style.opacity = (toastMsg && (gs.tick - toastAt) < TOAST_TICKS) ? '1' : '0' }
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)   // world-second catch-up cap (heist lesson)
            last = ts
            if (!pausedRef.current) {
                acc += ft
                while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
            }
            paint()
            syncHud()
        }

        const startPlay = (sc = 0) => {
            gs = newCity(sc)
            evLog.length = 0; parts = []; shakeUntil = 0; resetToast()
            toolIdx = 0; taxDirty = null
            watchingRef.current = false; setWatching(false); watchRun = null; watchAt = 0 // #1637 a new city starts in your hands
            setMode('play')
            say(SCEN[sc].blurb.toUpperCase(), 10) // a fresh city does not inherit the last city's toast
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }

        // #1637 batch 7: the honest junction, watch-from-here. The old receipt
        // replayed the PLAN prefix into a scratch city and demanded the live
        // city match it — but the planner spends from tick ~10, so a city whose
        // player only waited could never match: the seat was dead code, and Y
        // never once seated a fresh city in CI. The sim is fully deterministic
        // (sim.js: zero Math.random), so the honest rule is two-part: (1) the
        // player must not have departed the witness line — any zone placement,
        // tool change or tax move makes the live city differ from a pure-idle
        // replay of the same tick (cursor panning is you looking, not driving);
        // (2) on a match, the live city adopts the witness run's exact state at
        // this tick (grid, funds, inbox, clock — everything the remaining script
        // was proven against). Nothing improvised: from the swap the rest of the
        // script replays state-for-state exactly as citycheck grades it.
        const seatWatch = () => {
            const run = demoRun(gs.sc)
            const n = Math.min(gs.tick, run.length)
            if (gs.end || n >= run.length) return null
            const gi = newCity(gs.sc)
            for (let i = 0; i < n; i++) step(gi, {})
            gi.cursor = { x: gs.cursor.x, y: gs.cursor.y }   // panning is looking, not driving
            if (stateHash(gi) !== stateHash(gs)) return null
            const g2 = newCity(gs.sc)
            for (let i = 0; i < n; i++) step(g2, run[i])
            g2.cursor = { x: gs.cursor.x, y: gs.cursor.y }
            return { city: g2, run, at: n }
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
                startPlay(0); return
            }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (pausedRef.current) return
            // #1637 WATCH: Y seats the proven plan where the city matches it;
            // anywhere else the honest decline. Any driving key takes the wheel back.
            if (isWatchKey(e)) {
                if (sc === 'play') {
                    if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() } // #1654
                    else {
                        const seat = seatWatch()   // #1637 batch 7: witness-state swap, or the honest decline
                        if (seat) { gs = seat.city; watchRun = seat.run; watchAt = seat.at; shakeUntil = 0; watchingRef.current = true; setWatching(true); playWatchStart(); resetToast(); say('THE PLANNER RUNS THE CITY') } // #1654
                        else { resetToast(); say('ONLY A CITY THAT MATCHES THE PROVEN PLAN CAN WATCH') } // #1654 the decline names the rule
                    }
                }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (e.code === 'KeyT') { toolIdx = (toolIdx + 1) % TOOLVALS.length; audioController.playTone(400 + toolIdx * 40, 0.03, 'square', 0.03); return }
            if (e.code === 'BracketLeft') { taxDirty = Math.max(0, gs.tax - 1); return }
            if (e.code === 'BracketRight') { taxDirty = Math.min(CFG.taxMax, gs.tax + 1); return }
            if (e.code === 'ArrowLeft') { moveCursor(gs, -1, 0); return }
            if (e.code === 'ArrowRight') { moveCursor(gs, 1, 0); return }
            if (e.code === 'ArrowUp') { moveCursor(gs, 0, -1); return }
            if (e.code === 'ArrowDown') { moveCursor(gs, 0, 1); return }
            if (e.code === 'Space') { tapInbox(gs, gs.cursor.x, gs.cursor.y, TOOLVALS[toolIdx]); return }
        }
        const onPointer = (e) => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(0); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (sc !== 'play' || pausedRef.current) return
            const r = canvas.getBoundingClientRect()
            if (!r.width || !r.height) return
            const gx = Math.floor(((e.clientX - r.left) / r.width) * W)
            const gy = Math.floor(((e.clientY - r.top) / r.height) * H)
            if (gy < H) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false) } // #1637 a zoning tap is you driving
                const cx = Math.max(0, Math.min(W - 1, gx))
                const cy = Math.max(0, Math.min(H - 1, gy))
                gs.cursor.x = cx; gs.cursor.y = cy
                tapInbox(gs, cx, cy, TOOLVALS[toolIdx]) // #12850: the tap carries the tool in hand at press time
            }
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
            window.__scTest = {
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                // #6238: the toast slot, read by the browser drive — msg, the
                // tick it fired, and whether it is on screen right now.
                toast: () => ({ msg: toastMsg, at: toastAt, ticks: gs.tick - toastAt, shown: !!(toastMsg && (gs.tick - toastAt) < TOAST_TICKS) }),
                probe: () => ({
                    screen: screenRef.current, tick: gs.tick, year: gs.year, pop: gs.pop, jobs: gs.jobs,
                    funds: gs.funds, tax: gs.tax, score: gs.score, end: gs.end, why: gs.endWhy,
                    tool: TOOLNAMES[toolIdx], cursor: { ...gs.cursor }, sc: gs.sc,
                    lit: litSet(gs).size,
                    demand: gs.demand,
                    burning: gs.grid.map((c, i) => (c.burn > 0 ? [i % W, (i - (i % W)) / W] : null)).filter(Boolean),
                    // #6099: the live watch list — [x, y] of every seed whose
                    // smolder is on screen right now (the year of lead time).
                    smolder: smolderingSeeds(gs).map((f) => [f.x, f.y]),
                    // #6110: the live forecast — [seedX, seedY, strikeX,
                    // strikeY] per smoldering seed; a -1,-1 strike is the dud
                    // year (nothing developed anywhere for the law to strike).
                    forecast: fireForecasts(gs).map((f) => [f.x, f.y, f.strike ? f.strike[0] : -1, f.strike ? f.strike[1] : -1]),
                    cellAt: (x, y) => { const c = gs.grid[y * W + x]; return c ? { t: c.t, lvl: c.lvl, burn: c.burn, scar: c.scar, flood: c.flood, smog: smogSet(gs).get(y * W + x) || 0 } : null },
                    evLog: evLog.slice(-120),
                }),
                start: startPlay,
                watching: () => watchingRef.current, // #1637 watchcheck: is the planner running the city?
                hash: () => stateHash(gs),
                setTool: (i) => { toolIdx = ((i % TOOLVALS.length) + TOOLVALS.length) % TOOLVALS.length },
                cursorTo: (x, y) => { gs.cursor.x = Math.max(0, Math.min(W - 1, x)); gs.cursor.y = Math.max(0, Math.min(H - 1, y)) },
                place: (x, y, ti) => { if (ti !== undefined) toolIdx = ti; gs.cursor.x = x; gs.cursor.y = y; tapInbox(gs, x, y, TOOLVALS[toolIdx]) },
                years: (n) => { for (let k = 0; k < n * CFG.yearTicks && !gs.end; k++) doSim({}) },
                step: (inp) => doSim(inp), // DEV: drive the sim the way citycheck does
                // #6211 save/restore. The #391 omission ("the sim's state holds
                // functions JSON can't copy") never applied here: sim.js's own
                // contract says the city is pure data that round-trips through
                // structuredClone, and the engine has zero Math.random (citycheck
                // enforces), so a restored city replays deterministically —
                // replays can be state snapshots, not just scripts.
                snapshot: () => ({ gs: structuredClone(gs), tool: toolIdx }),
                restore: (s) => {
                    if (!s || !s.gs) return false
                    gs = structuredClone(s.gs) // clone both ways: a snapshot stays reusable
                    toolIdx = Math.max(0, Math.min(TOOLVALS.length - 1, s.tool | 0))
                    // the inbox keeps only events the restored city has lived
                    // through — stamps are monotonic, so this is cap-safe
                    while (evLog.length && evLog[evLog.length - 1].tick > gs.tick) evLog.pop()
                    taxDirty = null; parts = []; resetToast()
                    watchRun = null; watchAt = 0 // a restore hands the city back to you
                    watchingRef.current = false; setWatching(false)
                    if (gs.end) {
                        // reproduce the end screen finish() would have shown —
                        // #9504: read the best-year back for the card, but never
                        // write it here; a restore replays a finish, it is not a
                        // new charter
                        let bestYear = null
                        if (gs.end === 'win') {
                            const best = JSON.parse(localStorage.getItem('simcitymin.best') || '{}')
                            bestYear = best[`s${gs.sc}`] ?? null
                        }
                        setEnd({ win: gs.end === 'win', why: gs.endWhy, year: gs.year, pop: gs.pop, funds: gs.funds, score: gs.score, best: bestYear })
                        overAtRef.current = performance.now()
                        setMode('over')
                    } else {
                        setEnd(null)
                        setMode('play')
                    }
                    return true
                },
            }
            mountDbg({
                title: 'SIMCITY-MIN',
                getState: () => [
                    `${SCEN[gs.sc].name}  Y${gs.year}/${SCEN[gs.sc].deadline}  pop ${gs.pop}/${SCEN[gs.sc].target}  jobs ${gs.jobs}  tax ${gs.tax}%`,
                    `funds $${gs.funds}  in $${gs.income}  out $${gs.expense}  score ${gs.score}  tool ${TOOLNAMES[toolIdx]}`,
                    `cursor ${gs.cursor.x},${gs.cursor.y}  lit ${litSet(gs).size}  fires ${gs.grid.filter((c) => c.burn).length}  scars ${gs.grid.filter((c) => c.scar).length}  floods ${gs.grid.filter((c) => c.flood > 0).length}  smolders ${smolderingSeeds(gs).length}  forecast ${fireForecasts(gs).filter((f) => f.strike).length} marked`,
                    gs.demand ? `demand  R +${gs.demand.res.up}/-${gs.demand.res.down} of ${gs.demand.res.n}   C +${gs.demand.com.up}/-${gs.demand.com.down} of ${gs.demand.com.n}   I +${gs.demand.ind.up}/-${gs.demand.ind.down} of ${gs.demand.ind.n}` : 'demand  (no snapshot)',
                    `screen ${screenRef.current}  paused ${pausedRef.current}  end ${gs.end} ${gs.endWhy || ''}`,
                ],
                actions: [
                    {
                        label: 'PROGNOSIS', run: () => {
                            if (gs.end) return `already ${gs.end}`
                            const sim = structuredClone(gs)
                            sim.events = []
                            return `the planner already drove this scenario to ${plan(gs.sc).ok ? `VICTORY by year ${plan(gs.sc).receipts.year}` : 'a loss'} from a cold start of the same map — grid ${gs.tick}/${SCEN[gs.sc].deadline * CFG.yearTicks}`
                        },
                    },
                    { label: 'BAIL OUT +500', run: () => { gs.funds += 500; return '+$500 (the ledger remembers: score = income, not grants)' } },
                    { label: 'IGNITE A FIELD', run: () => {
                        const i = gs.grid.findIndex((c) => c.t >= T.RES && c.t <= T.IND)
                        if (i < 0) return 'no zone burns yet — build something first'
                        gs.grid[i].burn = CFG.fireYears
                        return `fire in the district at ${i % W},${(i - (i % W)) / W}`
                    } },
                ],
            })
        }

        // #1473: production-safe feedback state, every build. The city starts from
        // a fixed scenario grid (scen.js tables, zero Math.random in the whole
        // engine — even fires and tornadoes follow deterministic rules), so there
        // is no per-run seed to report: {tick,score,done,year,pop} only.
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: gs.end != null, year: gs.year, pop: gs.pop }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__scTest) delete window.__scTest; unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [setMode])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    const play = screen === 'play'
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* #3882 — dock clear of the #437 corner pills (ARCADE/FEEDBACK, PAUSE/PADS): the pop readout painted straight through the pill column at top-2. IceClimber #3857 precedent. */}
                <div className="absolute flex items-center gap-3 text-white font-mono text-xs" style={{ top: 'calc(4.9rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <span ref={setHud('pop')} className="border border-green-300/60 text-green-200 px-2 py-0.5 rounded bg-black/40">0/420</span>
                    <span ref={setHud('funds')} className="text-yellow-200">$1200</span>
                    <span ref={setHud('year')} className="text-cyan-200">Y0/45</span>
                    <span ref={setHud('jobs')} className="text-orange-200/90">J 0</span>
                    <span ref={setHud('tax')} className="text-cyan-100/70">tax 7%</span>
                </div>
                <div ref={setHud('toast')} className="absolute inset-x-0 top-1/4 text-center text-amber-100 font-mono font-bold text-xl transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 12px #f60' }} />
            </div>

            {screen === 'attract' && (
                <>
                    {/* #5289 art pass: a flat 55% wash mudded the WHOLE frame — the
                        proven-run city (the attract's whole point, ART.md #6) sat
                        under mud and its era palette read grey. The scrim is now a
                        top-anchored gradient: the title band keeps (more) contrast,
                        the city below the text reads at full palette. */}
                    <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.42) 34%, rgba(0,0,0,0) 62%)' }} />
                    <div className="absolute inset-x-0 top-4 text-center pointer-events-none">
                        <h1 className="text-4xl font-black" style={{ color: '#8fff9f', textShadow: '3px 0 0 #39d2ff, -3px 0 0 #ff7d3d, 0 10px 24px #000' }}>SIMCITY-MIN</h1>
                        <p className="text-white font-mono font-bold mt-2 animate-pulse">{PRESS}</p>
                        {/* #6055 item 1: the watch hint was a stacked span here — a second
                            message over the cycle (ART.md #6: one at a time). It rides the
                            MESSAGES cycle now (attract.js). */}
                        <AttractMessage className="text-amber-100/80 mt-2 px-8" messages={MESSAGES} />
                        {/* #9472 scout: the cycle cycled a pick-a-map spirit over a city
                            that never said WHICH city, and the pointer door opened only
                            RIVERBEND — SMOKESTACK and EMBERFALL (the tornado map) were
                            keyboard-only, unreachable on every touch device. The map
                            row is the door's other half: names and blurbs straight from
                            SCEN (the same blurb the run-start toast already says, so the
                            copy cannot drift), each chip firing the SAME Digit keydown
                            the keyboard fires — one source of truth, the AttractWatchButton
                            pattern. Controls, not copy: rule 6's census (one cycling slot,
                            one raw paragraph) is untouched, and a tap on empty space still
                            starts the default map. */}
                        <div className="mt-3 flex flex-col items-center gap-1.5 px-4 pointer-events-auto" data-sc-maps>
                            {SCEN.map((s, i) => (
                                <button key={s.name} data-sc-map={i}
                                    title={`start ${s.name} — ${s.blurb}`}
                                    className="w-full max-w-72 rounded border border-amber-200/40 bg-black/60 px-3 py-1 text-left font-mono transition-colors hover:border-amber-200/90"
                                    onPointerDown={(e) => {
                                        e.preventDefault()
                                        e.stopPropagation()
                                        const code = `Digit${i + 1}`
                                        window.dispatchEvent(new KeyboardEvent('keydown', { code, key: String(i + 1), bubbles: true }))
                                        window.dispatchEvent(new KeyboardEvent('keyup', { code, key: String(i + 1), bubbles: true }))
                                    }}>
                                    <span className="text-sm font-bold text-amber-200">{i + 1} · {s.name}</span>
                                    <span className="block text-[11px] text-amber-100/60">{s.blurb}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${end.win ? 'text-yellow-300' : 'text-red-400'}`}>{end.win ? 'CITY CHARTER EARNED' : 'THE CITY STALLED'}</h2>
                    <p className="text-lg mb-1">{end.win ? `chartered at ${end.pop} by year ${end.year}` : `${end.why} — ${end.pop} residents by year ${end.year}`}</p>
                    <p className={`text-sm text-amber-200/80 ${end.win && end.best != null ? 'mb-1' : 'mb-4'}`}>funds ${end.funds} · score {end.score}</p>
                    {/* #9504 — the personal-best line the win moment used to hide. */}
                    {end.win && end.best != null && (
                        <p className={`text-sm mb-3 ${end.best === end.year ? 'text-yellow-200' : 'text-amber-200/60'}`}>
                            {end.best === end.year ? 'new personal best on this map' : `personal best on this map: year ${end.best}`}
                        </p>
                    )}
                    <p className="text-xs text-amber-100/70 mb-4">every dollar: the city planner that proved this map winnable ended with a ledger exact to the cent — the city played here is the same engine</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'SIMCITY-MIN')} onResume={handleResume} />}
            {/* #1637 WATCH — the proven plan runs the city where the receipt matches. */}
            {play && watching && (
                <WatchToast className="z-50" style={{ top: 'calc(10.75rem + var(--sat, 0px))' }} />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {play && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(7.4rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls visible={play && !paused && TOUCH} />
        </div>
    )
}

export default SimCityMinGame
