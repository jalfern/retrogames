// BOULDER DASH — the arcade shell: renderer, input, HUD. It decides NOTHING
// about the game: `sim.js` does, in a module plain Node imports, and
// `scripts/dashcheck.mjs` proves every cave winnable before this file is ever
// opened. The attract demo is literally a REPLAY of the planner's own proven
// route (dashcheck asserts that replay is deterministic and wins).
//
// Input is arrows (the pad's D-pad) — one cell per tap, a held key auto-steps.
// The CA ticks at CFG.caHz (a classic Boulder Dash pace), NOT 60/s, so the
// single-player arcade rhythm is the grid, not the frame rate.
//
// Layout: 1. plan cache 2. canvas art (all runtime, no assets) 3. fixed-
// timestep loop 4. input 5. DEV hook 6. React + HUD.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { GAMES } from '../../config/games'
import { PRESS, MESSAGES } from './attract.js'
import { audioController } from '../../utils/AudioController'
import { exposeGame, unexposeGame, contractHoldsLoop } from '../../utils/gameContract'
import { LEVELS, buildLevel } from './levels.js'
import { makeGame, planRun, planStep, step, playerMove, stateHash, CFG, W, H, EMPTY, DIRT, BOULDER, DIAMOND, STEEL, FIRE, AMO_HEAD, AMO_BODY, PUSHWALL, BOULDERMAN } from './sim.js'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'

const TS = 16
const CW = W * TS
const CH = H * TS
const CA_MS = 1000 / CFG.caHz
const MOVE_STEP = 3                       // CA ticks between held-key auto-steps
const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

const planCache = new Map()
const planFor = (idx) => {
    if (!planCache.has(idx)) {
        const { meta, grid } = buildLevel(idx)
        planCache.set(idx, planRun(makeGame(meta, grid)).cmds)
    }
    return planCache.get(idx)
}

const speck = (x, y) => ((x * 7349 + y * 8453 + x * y * 31) % 11) / 11

// #11910: the joint hash for the masonry lattice — keyed by the boundary
// coordinate so the two cells sharing a seam derive identical numbers.
// Integer-mixed (Math.imul keeps every step 32-bit) and uniform in [0,1):
// speck's additive hash would ramp one level per column (7349 % 11 === 1)
// and stripe the joints diagonally.
const jh = (a, b) => {
    let h = Math.imul(a + 1, 73856093) ^ Math.imul(b + 1, 19349663)
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const DashGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const [watching, setWatching] = useState(false) // #1637 WATCH: mirrors the seat flag for the chrome
    const watchingRef = useRef(false)
    // #12310 — the cave's song: musicOnRef tracks the bed THIS component
    // started (playFanfare/playDeath stop it behind our back, so the win/die
    // handlers clear it too — a stale true would silence the next cave);
    // musicHoldRef keeps the fanfare's tail audible before the next cave's
    // bed steps in.
    const musicOnRef = useRef(false)
    const musicHoldRef = useRef(0)

    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('boulderdash.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.dashStage = '1'
        canvas.width = CW; canvas.height = CH
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        // ---------- world / loop state ----------
        let levelIdx = 0
        let runGems = 0                             // #12290: gems banked by the descent so far
        let contractSeed = 0
        let meta = null, grid = null, gs = null
        let plan = [], raf = 0, last = 0, acc = 0
        let runMoves = 0
        let lastMoveTick = -99
        const held = []                                   // ordered held arrow codes
        // #2374 polish (renderer only — the sim never sees any of this):
        // dustSet marks the seam cells for the readability tint; trail holds
        // cellIndex -> strength for the fly's fading comet; alarmed fires the
        // distant chirp once per level when the fly first enters the corridor.
        let dustSet = new Set()
        // #2417 polish (renderer/audio only — sim untouched): lidSet tints the
        // pocket-lid cells green, boltDir gives each pushwall the way it gives
        // (painted as an arrow), amoBorn remembers the tick each slime head
        // spawned so it can flash on that generation (fed by 'amoeba' events).
        let lidSet = new Set()
        const boltDir = new Map()
        const amoBorn = new Map()
        const TRAIL_LIFE = 10
        const trail = new Map()
        let alarmed = false
        // #2438 polish (renderer/audio only — sim untouched): the amoeba FAMILY
        // finally reads per variant. turnFlash marks amoTurn corner cells for a
        // strong one-shot; forkBlip marks fork points where a new finger is born;
        // trailB is the butterfly's COOLER comet (the amber comet belongs to the
        // firefly); visePairs holds the closing corridor cells the telegraph
        // shades, recomputed each CA tick; the counters are DEV-probe receipts.
        const turnFlash = new Map()
        const forkFlash = new Map()
        const trailB = new Map()
        let visePairs = []          // [ [y, xFrom, xTo, alpha], … ] air between two wave fronts
        let viseHot = false
        let lastTurnSfx = -99, lastDropSfx = -99, lastForkSfx = -99, lastFlapSfx = -99, lastDroneSfx = -99
        let turnSeen = 0, forkSeen = 0, dropHeard = 0, flapHeard = 0, dronesHeard = 0, ferrySeen = 0, doneSeen = 0
        let slideSeen = 0   // #2468 receipts: the rumbled ticks of a wall walking its lane
        let bmHeard = 0     // #9433 receipts: the rumbles of waking Boulder Men
        let bounceHeard = 0 // #9672 receipts: the pings of ricocheting iron
        // #3599 art pass (renderer only — sim untouched): the digger gets era
        // motion. Legs pedal ONLY while actually moving (they used to cycle on
        // raw tick, pedalling on air while standing still), the body faces the
        // way you went, and a pick arm swings when a dig event fires.
        let pPrev = { x: -1, y: -1 }   // player cell at the last CA tick
        let pFace = 1                  // 1 right, -1 left
        let pMoveUntil = -1           // gs.tick until which the step cycle runs
        let pDigUntil = -1            // gs.tick until which the pick is swung
        let tubesSet = new Set()
        let pillarSet = new Set()

        const loadLevel = (idx, freshScore) => {
            levelIdx = idx % LEVELS.length
            const built = buildLevel(levelIdx)
            meta = built.meta; grid = built.grid
            // #12290: the descent law — a cleared cave carries its score into
            // the next one; a fresh run (or the attract demo) zeroes it. The
            // gem total rides the same law (runGems), reset only on fresh.
            const carry = freshScore ? 0 : (gs ? gs.score : 0)
            gs = makeGame(meta, grid)
            gs.score = carry
            if (freshScore) runGems = 0
            plan = planFor(levelIdx)
            runMoves = 0; lastMoveTick = -99
            held.length = 0
            dustSet = new Set((meta.dust || []).map(([x, y]) => y * W + x))
            lidSet = new Set((meta.lids || []).map(([x, y]) => y * W + x))
            boltDir.clear(); (meta.bolts || []).forEach(([x, y, d]) => boltDir.set(y * W + x, d))
            amoBorn.clear()
            trail.clear(); alarmed = false
            pPrev = { x: -1, y: -1 }; pFace = 1; pMoveUntil = -1; pDigUntil = -1   // #3599: fresh cave, fresh digger
            turnFlash.clear(); forkFlash.clear(); trailB.clear()
            visePairs = []; viseHot = false
            lastTurnSfx = lastDropSfx = lastForkSfx = lastFlapSfx = lastDroneSfx = -99
            turnSeen = forkSeen = dropHeard = flapHeard = dronesHeard = ferrySeen = doneSeen = 0
            tubesSet = new Set((meta.tubes || []).map(([x, y]) => y * W + x))
            pillarSet = new Set((meta.pillar || []).map(([x, y]) => y * W + x))
        }
        loadLevel(0, true)

        const handleEvents = (evts) => {
            for (const e of evts) {
                if (e.type === 'gem') { audioController.playSweep(880, 1760, 0.14, 'square', 0.08); audioController.playTone(2093, 0.08, 'square', 0.04) }
                else if (e.type === 'dig') audioController.playNoise(0.05, 0.04)
                else if (e.type === 'fell') audioController.playTone(150, 0.05, 'triangle', 0.04)
                else if (e.type === 'gemlost') audioController.playSweep(500, 200, 0.2, 'sawtooth', 0.07)
                else if (e.type === 'ignite' || e.type === 'spread') audioController.playNoise(0.08, 0.06)
                // #2417 vault audio: push/crush used to share fell/dig's range.
                // A bolt now sounds like a BOLT — a sub-bass thud below every
                // rock noise plus a short metallic ring nothing else owns.
                else if (e.type === 'push') { audioController.playTone(55, 0.07, 'triangle', 0.05); audioController.playTone(1245, 0.05, 'square', 0.018); audioController.playNoise(0.03, 0.02) }
                // #2468: a sliding wall RUMBLES — a low stone grind distinct from
                // the shove's thunk, so the player can hear their bolt walking
                // away down the corridor they cannot yet see.
                else if (e.type === 'slide') { slideSeen++; audioController.playTone(41, 0.06, 'sawtooth', 0.035); audioController.playNoise(0.05, 0.025) }
                else if (e.type === 'crush') { audioController.playNoise(0.1, 0.08); audioController.playTone(46, 0.12, 'triangle', 0.07); audioController.playTone(980, 0.09, 'square', 0.022) }
                // #9433: the man tells you he is alive before he reaches you —
                // a low wake rumble through the rock, then a soft step on each
                // approach. Both quiet; the cave already owns the loud noises.
                else if (e.type === 'bmWake') { bmHeard++; audioController.playSweep(110, 42, 0.3, 'sawtooth', 0.055); audioController.playNoise(0.16, 0.045) }
                else if (e.type === 'bmStep') { audioController.playTone(64, 0.045, 'triangle', 0.028); audioController.playNoise(0.03, 0.016) }
                // #9672: iron on rock — a bright, dry ping. The pair tells you
                // where they are by how they sound; the cave owns the low noises.
                else if (e.type === 'bounce') { bounceHeard++; audioController.playTone(1240, 0.04, 'square', 0.016); audioController.playNoise(0.025, 0.012) }
                else if (e.type === 'amoeba') {
                    audioController.playTone(170 + ((e.x * 7 + e.y * 13) % 60), 0.03, 'sine', 0.022)
                    amoBorn.set(e.y * W + e.x, gs.tick)   // painter: flash fresh heads (#2417)
                }
                // #2438 family tells. The sim already emits these receipts; the
                // painter/audio surface them so the CREATURES read apart, not just
                // the hashes. Each carries its wave, so the flashes land exactly on
                // the fresh cells the pass grew (amoGen === amoPass marks them).
                else if (e.type === 'amoTurn') {
                    turnSeen++
                    const flashFresh = () => {
                        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
                            const j = (e.y + dy) * W + (e.x + dx)
                            if (gs.grid[j] === AMO_HEAD && gs.amoWave[j] === e.w && gs.amoGen[j] === gs.amoPass) turnFlash.set(j, gs.tick)
                        }
                        turnFlash.set(e.y * W + e.x, gs.tick)
                    }
                    flashFresh()
                    if (gs.tick - lastTurnSfx >= 4) {       // chains of corners glide, never machine-gun
                        lastTurnSfx = gs.tick
                        audioController.playSweep(300, 430, 0.07, 'triangle', 0.035)
                    }
                }
                else if (e.type === 'amoDrop') {
                    if (gs.tick - lastDropSfx >= 8) {       // the FIRST pour of a shaft-run thunks
                        lastDropSfx = gs.tick
                        dropHeard++
                        audioController.playTone(70, 0.09, 'triangle', 0.06)
                        audioController.playNoise(0.04, 0.03)
                    }
                }
                else if (e.type === 'amoFork') {
                    forkSeen++
                    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
                        const j = (e.y + dy) * W + (e.x + dx)
                        if (gs.grid[j] === AMO_HEAD && gs.amoWave[j] === e.w && gs.amoGen[j] === gs.amoPass) forkFlash.set(j, gs.tick)
                    }
                    if (gs.tick - lastForkSfx >= 4) {       // a new finger being born gets a blip
                        lastForkSfx = gs.tick
                        audioController.playSweep(520, 780, 0.09, 'sine', 0.03)
                    }
                }
                else if (e.type === 'drift') {
                    if (gs.tick - lastFlapSfx >= 5) {       // the butterfly's wingbeat, quieter than any firefly cue
                        lastFlapSfx = gs.tick
                        flapHeard++
                        audioController.playTone(640 + 70 * (e.dir | 0), 0.025, 'sine', 0.02)
                        audioController.playTone(880 + 70 * (e.dir | 0), 0.03, 'sine', 0.015)
                    }
                }
                else if (e.type === 'grab') {         // #2463: the transport takes a gem — a bright pickup pluck
                    ferrySeen++
                    audioController.playSweep(700, 1100, 0.08, 'triangle', 0.04)
                }
                else if (e.type === 'ferryDrop') {    // cargo lands: a heavy, welcome thunk
                    audioController.playSweep(500, 180, 0.12, 'triangle', 0.05)
                    audioController.playTone(980, 0.06, 'sine', 0.03)
                }
                else if (e.type === 'carryDone') {    // the burdened fly perishes at the pad
                    doneSeen++
                    audioController.playSweep(320, 90, 0.22, 'sine', 0.03)
                }
                else if (e.type === 'dissolve') audioController.playSweep(1200, 300, 0.18, 'sawtooth', 0.05)
                else if (e.type === 'locked') audioController.playTone(160, 0.08, 'sawtooth', 0.06)
                else if (e.type === 'die') { audioController.playDeath(); musicOnRef.current = false } // #12310: the grave ends the song — playDeath already stopped the bed, the ref follows
                else if (e.type === 'win') { audioController.playFanfare(); musicOnRef.current = false; musicHoldRef.current = performance.now() + 1100 } // #12310: the fanfare owns its second; the next cave's bed steps in after the tail (the last cave ends on 'over', where the frame loop takes it down anyway)
                else if (e.type === 'time') audioController.playSweep(320, 80, 0.5, 'square', 0.09)
            }
        }

        const finish = () => {
            const won = gs.win
            // #12290: the ledger scores the whole descent — the deepest cave
            // reached and every gem banked along the way, not just this cave's.
            const total = runGems + gs.have
            const entry = { score: gs.score, gems: total, level: meta.name, date: new Date().toISOString().slice(2, 10) }
            if (won || gs.score > 0) localStorage.setItem('boulderdash.board', JSON.stringify([...board(), entry].sort((a, b) => b.score - a.score).slice(0, 8)))
            // #2438: a flutter-named cause for the no-ignite critter — 'COOKED'
            // belongs to the firefly; the butterfly EATES you, it does not burn.
            const allFlutter = gs.flies.length > 0 && gs.flies.every((f) => f.ignites === 0)
            const causeNames = { boulder: 'BURIED', pushwall: 'FLATTENED', amoeba: 'ENGULFED', fire: 'INCINERATED', boulderman: 'HUNTED', fly: allFlutter ? 'EATEN' : 'COOKED', volman: 'RICOCHETED' }
            const cause = won ? (levelIdx >= LEVELS.length - 1 ? 'EVERY CAVE CRACKED' : 'CAVE CLEARED') : gs.end === 'time' ? 'THE CLOCK RAN OUT' : (causeNames[gs.deathCause] || 'BURIED')
            setEnd({ score: gs.score, gems: total, need: meta.need, won, cause, last: won && levelIdx >= LEVELS.length - 1, caveNo: levelIdx + 1, cave: meta.name })
            overAtRef.current = performance.now()
            // #1637 WATCH: the exit door (or the grave) ends the route — the
            // seat releases silently, like the racer's finish flag.
            if (watchingRef.current) { watchingRef.current = false; setWatching(false) }
            setMode('over')
        }

        const movePlayer = (dir) => {
            const before = gs.events.length
            const okd = playerMove(gs, dir)
            if (okd) runMoves++
            lastMoveTick = gs.tick
            // player events were appended to gs.events before step() clears them
            const got = gs.events.slice(before)
            for (const e of got) if (e.type === 'dig') pDigUntil = gs.tick + 2   // #3599: the arm answers the soil breaking
            handleEvents(got)
        }

        // #2374 juice, per CA tick: the fly drags a fading amber comet so its
        // patrol lane is telegraphed while the corridor still reads as dark rock,
        // and the first corridor entry of a level chirps a distant warning (the
        // seam flicker alone was easy to miss). Both watch only gs — the sim is
        // untouched. Attract runs them too, so the demo teaches the mechanic.
        const trailAndCue = () => {
            for (const [i, s] of trail) { if (s <= 1) trail.delete(i); else trail.set(i, s - 1) }
            for (const [i, s] of trailB) { if (s <= 1) trailB.delete(i); else trailB.set(i, s - 1) }
            // #3599: read the digger's step from real cell changes, not the clock.
            const pp = gs.player
            if (pp.x !== pPrev.x || pp.y !== pPrev.y) {
                if (pp.x !== pPrev.x && pPrev.x >= 0) pFace = pp.x > pPrev.x ? 1 : -1
                pMoveUntil = gs.tick + 2
                pPrev = { x: pp.x, y: pp.y }
            }
            for (const f of gs.flies) {
                if (f.drift && f.digs === 0) trailB.set(f.y * W + f.x, TRAIL_LIFE)   // #2438: the butterfly drags a cooler comet
                else trail.set(f.y * W + f.x, TRAIL_LIFE)
                if (!alarmed && f.y === 8 && f.x >= 17) {
                    alarmed = true
                    audioController.playSweep(1560, 1040, 0.16, 'square', 0.03)
                    audioController.playTone(780, 0.12, 'triangle', 0.03)
                }
            }
            // #2438 vise telegraph: while two wave FRONTS sit within 4 cells the
            // closing lane shades green before you stand in it, and one low
            // rising drone says "the vise is moving" (once per closing).
            const fronts = []
            for (let i = 0; i < gs.grid.length; i++) {
                if (gs.grid[i] === AMO_HEAD && gs.amoGen[i] === gs.amoPass) {
                    fronts.push({ i, w: gs.amoWave[i], x: i % W, y: (i - (i % W)) / W })
                }
            }
            const pairs = []
            let close = null
            for (let a = 0; a < fronts.length; a++) {
                for (let b = a + 1; b < fronts.length; b++) {
                    const p = fronts[a], q = fronts[b]
                    if (p.w === q.w) continue
                    if (p.y === q.y || p.x === q.x) {
                        const gap = Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y))
                        if (gap <= 8) pairs.push({
                            x1: Math.min(p.x, q.x), x2: Math.max(p.x, q.x),
                            y1: Math.min(p.y, q.y), y2: Math.max(p.y, q.y),
                            alpha: Math.min(0.22, 0.05 + (8 - gap) * 0.025),
                        })
                    }
                    if (!close && Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) <= 4) close = [p, q]
                }
            }
            visePairs = pairs
            viseHot = !!close
            if (close && gs.tick - lastDroneSfx >= 24) {
                lastDroneSfx = gs.tick
                dronesHeard++
                audioController.playSweep(90, 150, 0.5, 'sawtooth', 0.03)
            }
        }

        const doSim = () => {
            if (screenRef.current === 'attract') {
                const c = plan.find(cc => cc.tick === gs.tick)
                if (c) playerMove(gs, c.dir)
                handleEvents(step(gs).events)
                if (gs.end) loadLevel((levelIdx + 1) % LEVELS.length, true)
            } else if (screenRef.current === 'play') {
                if (watchingRef.current && !gs.end) {
                    // #1637 WATCH: the prover digs — planStep is reactive against
                    // the live cave (honest from any position), one arrow every
                    // CFG.moveEvery CA ticks: the same script dashcheck wins
                    // every cave with.
                    if (gs.tick % CFG.moveEvery === 0) {
                        const d = planStep(gs)
                        if (d) movePlayer(d)
                    }
                } else {
                    const dir = held.length && ARROWS.includes(held[held.length - 1]) ? held[held.length - 1] : null
                    if (dir && gs.tick - lastMoveTick >= MOVE_STEP) movePlayer(dir)
                }
                const ev = step(gs).events
                handleEvents(ev)
                // #12290: the descent law — a cleared cave loads the next one
                // in the SAME run (the fanfare already fired on the win event);
                // the run ends on the grave, on the clock, or on the last cave.
                if (gs.end) {
                    if (gs.win && levelIdx + 1 < LEVELS.length) {
                        runGems += gs.have
                        loadLevel(levelIdx + 1, false)
                    } else finish()
                }
            }
            if (gs) trailAndCue()
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            // #12310 — the cave gets its song: an ORIGINAL synthesized bed
            // (MUSIC.boulderDash, the E-minor dig pump) rides the run like every
            // other bed here — play only, and this block sits ABOVE the pause
            // branch so the score dies with the pause instead of droning under
            // the overlay. The hold keeps the fanfare's tail (cave cleared)
            // audible before the next cave's bed steps in; the level rides at
            // 0.6 of the music bus so it reads as score under the dig's dense
            // sfx, not competition.
            const nowMs = performance.now()
            if (screenRef.current !== 'play' || pausedRef.current || nowMs < musicHoldRef.current) {
                if (musicOnRef.current) { audioController.stopMusic(); musicOnRef.current = false }
            } else if (!musicOnRef.current) {
                audioController.startMusic('boulderDash')
                audioController.setMusicLevel(0.6)
                musicOnRef.current = true
            }
            if (!pausedRef.current) {
                if (contractHoldsLoop()) { acc = 0 }
                else { acc += ft; while (acc >= CA_MS) { doSim(); acc -= CA_MS } }
            }
            paint()
            syncHud()
        }

        // ---------- painter ----------
        // #2417 contrast rim (the original outlines the amoeba): a dark 1px
        // border ONLY against non-amoeba neighbours — the wave reads as one
        // outlined creature, not a tile grid, at any corridor lighting.
        const amoebaOutline = (px, py, x, y) => {
            const am = (tt) => tt === AMO_HEAD || tt === AMO_BODY
            ctx.fillStyle = '#0b3a12'
            if (!am(gs.grid[(y - 1) * W + x])) ctx.fillRect(px, py, TS, 1)
            if (!am(gs.grid[(y + 1) * W + x])) ctx.fillRect(px, py + TS - 1, TS, 1)
            if (!am(gs.grid[y * W + x - 1])) ctx.fillRect(px, py, 1, TS)
            if (!am(gs.grid[y * W + x + 1])) ctx.fillRect(px + TS - 1, py, 1, TS)
        }

        // #5306 art pass: ONE earth painter for every cell that reads as soil —
        // base tone, parity dither lattice, and the smooth shaftShade depth
        // falloff. DIAMOND cells embed with paintEarth first, so the harvest row
        // sits IN the earth instead of glowing as a bright stripe across it.
        const paintEarth = (px, py, x, y) => {
            // #13030 art pass: block-tone jitter inside the one earth family.
            // The #11910 lattice gave every seam its hand-cut pair, but with one
            // continuous base tone under it the blocks still sat a half-step
            // apart nowhere — at play scale the field read as one wall with
            // graph-paper lines on it. Now each cell's base sits on one of three
            // close shades of the declared #8d5024 (hash once per cell), so
            // adjacent masses sit a half-step apart and the quarry face reads as
            // discrete packed-earth blocks. Settled #5159 rules hold: one earth
            // family, dirt-family shades only, no strata, no two-tone camo — the
            // jitter is a half-step, never a patch. Renderer only.
            const bt = speck(x + 53, y + 29)
            ctx.fillStyle = bt < 0.33 ? '#854a20' : bt < 0.66 ? '#8d5024' : '#95582b'
            ctx.fillRect(px, py, TS, TS)
            // #6529 art pass: grain that sits OFF the parity grid. The #5159
            // lattice fixed every speck to two parity positions, so at scale-1
            // the soil read as polka-dot wallpaper over the whole field. The
            // settled rules hold — one earth tone, dirt-family shades only, no
            // strata, no two-tone camo — but each cell's grains land at
            // hash-derived offsets, so the field reads as soil grain instead of
            // a repeating tile. Renderer only: the sim, the rules and the
            // levels are untouched.
            const h1 = speck(x + 101, y + 7), h2 = speck(x + 13, y + 211)
            const h3 = speck(x + 307, y + 61), h4 = speck(x + 47, y + 17)
            ctx.fillStyle = h1 < 0.34 ? '#6e3d1c' : h1 < 0.67 ? '#8a4f22' : '#7c4620'
            ctx.fillRect(px + 2 + ((h2 * (TS - 6)) | 0), py + 2 + ((h3 * (TS - 6)) | 0), 3, 3)
            ctx.fillStyle = '#7c4620'
            ctx.fillRect(px + 2 + ((h3 * (TS - 5)) | 0), py + 2 + ((h1 * (TS - 4)) | 0), 2, 2)
            // #6529: a sparse pebble — dark bed with a lit crown, one cell in
            // eight — grain you can pick out of the soil, not a tone flip; the
            // rest of the lit chips (#6111) keep their sixth-of-cells role but
            // now land off the lattice too.
            if (h4 < 0.125) {
                const gx = px + 3 + ((h1 * (TS - 8)) | 0), gy = py + 3 + ((h2 * (TS - 8)) | 0)
                ctx.fillStyle = '#5f3517'
                ctx.fillRect(gx, gy, 4, 3)
                ctx.fillStyle = '#a4682e'
                ctx.fillRect(gx, gy, 3, 1)
            } else if (h4 < 0.45) {
                ctx.fillStyle = '#a4682e'
                ctx.fillRect(px + 3 + ((h4 * (TS - 6)) | 0), py + 3 + ((h2 * (TS - 6)) | 0), 2, 2)
            }
            // #10892 art pass: the cut-block lattice. Every interior edge where
            // this cell's soil meets another terrain cell (DIRT or STEEL — never
            // an entity, so no seam flickers around a rolling boulder) wears the
            // face treatment the exposed faces already carry (#6866): a dark bed
            // where the block overhangs its neighbour, a lit lip where it catches
            // the shaft light. The field stops reading as one flat speckled wall
            // and becomes a quarry face of discrete packed-earth blocks Rockford
            // excavates one at a time — a silhouette Dig Dug's flat field cannot
            // borrow (ART.md Rule 3, the sameness test). Structural, not tonal:
            // one earth family, the settled #5159 rules hold — no strata, no
            // two-tone camo. Renderer only: sim, rules and levels are untouched.
            // #11910 art pass: joint-aware masonry. The #10892 lattice put the
            // same 1px pair on every interior edge, so the joints read as one
            // continuous graph-paper line and the field as tile wallpaper. Now
            // each seam hashes once (jh) and carries its own lip weight, bed
            // weight, 1px offset, occasional 2px bed and occasional worn gap —
            // the lattice breaks into hand-cut blocks packed with earth. Seam
            // agreement: top/left edges key the hash on the NEIGHBOUR cell,
            // bottom/right edges on THIS cell, so the two cells sharing a seam
            // derive identical parameters. Same rules hold: one earth family,
            // dirt-family shades only. Renderer only.
            const terrainAt = (xx, yy) => {
                if (xx < 0 || xx >= W || yy < 0 || yy >= H) return false
                const tt = gs.grid[yy * W + xx]
                return tt === DIRT || tt === STEEL
            }
            // One seam = one hash; every parameter derives from it, so both
            // sides of a joint agree on offset, wear and thickness.
            const seam = (a, b) => {
                const j = jh(a, b)
                // #13030 art pass: the pair carries weight at play scale. The
                // #11910 weights (lip 0.12-0.36, bed 0.26-0.56) vanished into
                // the base tone at ~32 px/cell — the lattice read as a faint
                // line, not a hand-cut joint. Lip now 0.30-0.60, bed 0.44-0.78,
                // and the 2px deep joint is a third of seams instead of a fifth,
                // so every interior soil edge wears the declared dark bed / lit
                // lip pair the look page names as the cave's silhouette.
                return {
                    off: j < 0.3 ? 1 : 0,                        // 1px wobble off the seam
                    lip: 0.30 + jh(a + 5, b + 11) * 0.30,        // lit-lip weight
                    bed: 0.44 + jh(a + 9, b + 3) * 0.34,         // dark-bed weight
                    deep: jh(a + 2, b + 7) < 0.34,               // 2px bed/lip
                    worn: jh(a + 13, b + 1) < 0.12,              // bed nearly gone
                }
            }
            if (terrainAt(x, y - 1)) {
                const s = seam(x, y - 1)   // anchor: the cell above
                ctx.fillStyle = `rgba(164,104,46,${s.lip.toFixed(3)})`
                ctx.fillRect(px, py + s.off, TS, 1)
                if (s.deep) ctx.fillRect(px, py + s.off + 1, TS, 1)
            }
            if (terrainAt(x - 1, y)) {
                const s = seam(x - 1, y)   // anchor: the cell to the left
                ctx.fillStyle = `rgba(164,104,46,${s.lip.toFixed(3)})`
                ctx.fillRect(px + s.off, py, 1, TS)
                if (s.deep) ctx.fillRect(px + s.off + 1, py, 1, TS)
            }
            if (terrainAt(x, y + 1)) {
                const s = seam(x, y)       // anchor: this cell (the one above the seam)
                const by = py + TS - 1 - s.off
                ctx.fillStyle = `rgba(20,9,3,${(s.worn ? 0.06 : s.bed).toFixed(3)})`
                ctx.fillRect(px, by, TS, 1)
                if (s.deep && !s.worn) ctx.fillRect(px, by - 1, TS, 1)
            }
            if (terrainAt(x + 1, y)) {
                const s = seam(x, y)       // anchor: this cell (the one left of the seam)
                const bx = px + TS - 1 - s.off
                ctx.fillStyle = `rgba(20,9,3,${(s.worn ? 0.06 : s.bed).toFixed(3)})`
                ctx.fillRect(bx, py, 1, TS)
                if (s.deep && !s.worn) ctx.fillRect(bx - 1, py, 1, TS)
            }
            // #7078 art pass: the falloff reads as real shaft depth now —
            // ~0.51 alpha by the bottom row, not the flat 0.05..0.31 haze it
            // was, so deep galleries sit under the light instead of reading
            // as same-flat soil all the way down. Earth stays one tone family
            // and the settled #6529 rules hold — only the falloff deepens.
            // #11910 art pass (gap #4 of the ranked critique): the falloff on
            // its own read as a vignette — nothing in the frame said LIGHT, so
            // the look page's "light from the shaft above" stayed invisible and
            // deep galleries still sat at the top row's brightness by eye. The
            // shaft now pays for its name from both ends: a warm lip-family
            // pool (#a4682e, the declared lit-lip shade) rides the top rows —
            // the light the shaft casts onto the soil mouth — and the depth
            // shadow curves (t^1.7) so mid rows keep their tone while the
            // bottom rows fall into shadow. Smooth per row, never banded: no
            // strata, one earth family, dirt-family shades only. Renderer only.
            const tRow = y / H
            const shaftShade = 0.09 + Math.pow(tRow, 1.7) * 0.47
            ctx.fillStyle = `rgba(14,6,2,${shaftShade.toFixed(3)})`
            ctx.fillRect(px, py, TS, TS)
            // #13033 gap 2: the pool read as nothing at play scale — a 0.16 peak
            // over the 0.09 dark shade is a tint, not a light, so the frame kept
            // saying nothing about where its light came from and the top rows sat
            // at middle brightness by eye. The shaft now pays its declared bill in
            // two stacked washes, both the lip family: a wider, stronger pool
            // (peak 0.34, reach 0.52 of the field) and a brighter mouth band on
            // the top rows — the soil mouth catching the beam — so the top reads
            // LIT and the falloff reads as distance from the source. Smooth
            // quadratics, never banded; one earth family; renderer only.
            // Second pass, measured on the shot: a ^2 decay puts the pool at
            // +5/255 by the fourth row — the wash stops before the eye does.
            // The pool now reaches 0.62 of the field on a ^1.6 curve (light
            // from above is a wash over the upper half, not a stripe on the
            // first rows) and the mouth band reaches 0.22 at peak 0.5.
            if (tRow < 0.62) {
                const lift = (1 - tRow / 0.62) ** 1.6 * 0.42
                ctx.fillStyle = `rgba(164,104,46,${lift.toFixed(3)})`
                ctx.fillRect(px, py, TS, TS)
            }
            if (tRow < 0.22) {
                const mouth = (1 - tRow / 0.22) ** 2 * 0.5
                ctx.fillStyle = `rgba(205,132,62,${mouth.toFixed(3)})`
                ctx.fillRect(px, py, TS, TS)
            }
        }

        const paint = () => {
            ctx.fillStyle = '#241a12'
            ctx.fillRect(0, 0, CW, CH)

            for (let y = 0; y < H; y++) {
                for (let x = 0; x < W; x++) {
                    const t = gs.grid[y * W + x]
                    const px = x * TS, py = y * TS
                    if (t === 0) {
                        // #5159 art pass: a cave is not a dead void — a faint
                        // deterministic rock grain keeps dug chambers reading as
                        // caverns while the dirt/cave contrast stays absolute.
                        // #7078 art pass: deepen the same idea — the cavern gets
                        // a depth wash that darkens toward the bottom row (mirrors
                        // the earth falloff), plus a second grain chip at a
                        // different hash, so a chamber reads as carved rock
                        // rather than a flat void. One warm hue; sim/rules
                        // untouched.
                        // #11910 art pass: the cave joins the masonry language.
                        // The #7078/#8146 chips sat at 0.09-0.12 alpha —
                        // invisible at 1x, so chambers read as punched holes —
                        // and their modulo offsets ((x*3+y*5)%9) landed on one
                        // diagonal, dressing every chamber in the same dashed
                        // marquee. Now the grain carries a weight that reads at
                        // 1x at jh-placed offsets in three shapes (chip,
                        // bedding sliver, pebble-with-bed), and every cave-facing
                        // face hashes once per joint — bed weight, 1px wobble,
                        // 2px depth, worn gap, and a lit chip that is sometimes
                        // missing, sometimes doubled — so walls read as cut rock,
                        // never as a UI dotted line. One warm hue family; the
                        // dirt/cave contrast stays absolute. Renderer only.
                        // #11910 art pass (gap #4): the cave wash was a flat
                        // 0.06..0.22 haze — a chamber read the same brightness
                        // at every depth, so "deep galleries" never sat deep.
                        // Curved and deeper (0.05 at the mouth to ~0.35 at the
                        // floor): the wash multiplies the grain, never replaces
                        // it, so a deep chamber now reads under its own mouth
                        // while the dirt/cave contrast stays absolute. One warm
                        // hue family; renderer only.
                        // #13033 gap 3: measured on the shot — a chamber still read
                        // as a punched hole at play scale. Two causes: the interior
                        // grain sat at 0.16-0.26 alpha on 60% of cells (a tint over
                        // the wash, not grain), and the joint's only cave-side marks
                        // were dark beds (dark-on-dark, invisible against the void)
                        // plus 2-3px chips at 0.16-0.32. Now the grain carries a
                        // weight that survives the wash, and the joint's shadow slot
                        // carries the lit lip instead of a second dark row: the cut
                        // face catches the shaft like the soil side's lips do. One
                        // warm hue family; dirt/cave contrast stays absolute
                        // (chip-over-void ≈ #37240f vs soil #8d5024). Renderer only.
                        const tRow = y / H
                        const depthShade = 0.05 + Math.pow(tRow, 1.5) * 0.30
                        ctx.fillStyle = `rgba(10,6,3,${depthShade.toFixed(3)})`
                        ctx.fillRect(px, py, TS, TS)
                        const g1 = jh(x + 211, y + 57), g2 = jh(x + 13, y + 211), g3 = jh(x + 307, y + 61)
                        if (g1 < 0.52) {
                            ctx.fillStyle = 'rgba(122,69,32,0.34)'
                            ctx.fillRect(px + 2 + ((g2 * (TS - 5)) | 0), py + 2 + ((g3 * (TS - 5)) | 0), 2, 2)
                        } else if (g1 < 0.80) {
                            ctx.fillStyle = 'rgba(122,69,32,0.24)'
                            if (g2 < 0.5) ctx.fillRect(px + 2 + ((g3 * (TS - 6)) | 0), py + 3 + ((g2 * (TS - 7)) | 0), 3, 1)
                            else ctx.fillRect(px + 3 + ((g3 * (TS - 7)) | 0), py + 2 + ((g2 * (TS - 6)) | 0), 1, 3)
                        }
                        if (jh(x + 47, y + 17) < 0.12) {
                            // the #6529 pebble idiom in cave tones: bed + crown
                            const gx = px + 3 + ((g2 * (TS - 8)) | 0), gy = py + 3 + ((g3 * (TS - 8)) | 0)
                            ctx.fillStyle = 'rgba(5,3,1,0.60)'
                            ctx.fillRect(gx, gy, 4, 3)
                            ctx.fillStyle = 'rgba(164,104,46,0.36)'
                            ctx.fillRect(gx, gy, 3, 1)
                        }
                        // #8146 art pass: the cave's own side of the contract.
                        // The dirt side already wears the #6866 cliff rim; the
                        // cave side still read as holes cut in the board. Every
                        // face where open air meets solid rock now carries a
                        // dark bed hugging the face, with a sparse lit chip, so
                        // carved rooms — spawn, exit, and every tunnel the
                        // digger cuts — read as rooms. One warm hue family;
                        // the dirt/cave contrast stays absolute. Renderer only.
                        // #11910: the same face() treatment the masonry seam
                        // carries — one hash per joint, every parameter derived
                        // from it, anchors keyed on the NEIGHBOUR cell so the
                        // two cells sharing a seam agree.
                        const solidAt = (xx, yy) =>
                            xx >= 0 && xx < W && yy >= 0 && yy < H && gs.grid[yy * W + xx] !== EMPTY
                        const face = (a, b) => {
                            const j = jh(a, b)
                            return {
                                off: j < 0.3 ? 1 : 0,
                                bed: 0.34 + jh(a + 9, b + 3) * 0.30,
                                worn: jh(a + 13, b + 1) < 0.10,
                                chip: jh(a + 5, b + 11) < 0.55,
                                cw: 0.24 + jh(a + 23, b + 29) * 0.18,
                                clen: jh(a + 31, b + 37) < 0.2 ? 3 : 2,
                                twin: jh(a + 41, b + 43) < 0.15,
                                // gap 3: the lit lip in the shadow slot — the same
                                // weight band the masonry lip declares (0.30-0.60),
                                // one hash-placed worn gap per joint so the line is
                                // cut rock, not a border.
                                lip: 0.30 + jh(a + 45, b + 47) * 0.26,
                                lgap: (jh(a + 53, b + 59) * (TS - 3)) | 0,
                                lgapw: jh(a + 59, b + 61) < 0.35 ? 3 : 2,
                            }
                        }
                        // gap 3: lip pair — horizontal and vertical segments around
                        // the worn gap, drawn on the void side one px inside the bed.
                        const lipH = (lx, ly, s) => {
                            ctx.fillStyle = `rgba(164,104,46,${s.lip.toFixed(3)})`
                            ctx.fillRect(lx, ly, s.lgap, 1)
                            if (s.lgap + s.lgapw < TS) ctx.fillRect(lx + s.lgap + s.lgapw, ly, TS - s.lgap - s.lgapw, 1)
                        }
                        const lipV = (lx, ly, s) => {
                            ctx.fillStyle = `rgba(164,104,46,${s.lip.toFixed(3)})`
                            ctx.fillRect(lx, ly, 1, s.lgap)
                            if (s.lgap + s.lgapw < TS) ctx.fillRect(lx, ly + s.lgap + s.lgapw, 1, TS - s.lgap - s.lgapw)
                        }
                        if (solidAt(x, y - 1)) {
                            const s = face(x, y - 1)
                            ctx.fillStyle = `rgba(5,3,1,${(s.worn ? 0.08 : s.bed).toFixed(3)})`
                            ctx.fillRect(px, py + s.off, TS, 1)
                            if (!s.worn) lipH(px, py + s.off + 1, s)
                            if (s.chip) {
                                ctx.fillStyle = `rgba(164,104,46,${s.cw.toFixed(3)})`
                                const cl = s.clen
                                ctx.fillRect(px + 2 + ((jh(x + 67, y + 3) * (TS - 4 - cl)) | 0), py + s.off, cl, 1)
                                if (s.twin) ctx.fillRect(px + 2 + ((jh(x + 71, y + 9) * (TS - 4 - cl)) | 0), py + s.off + 1, cl - 1, 1)
                            }
                        }
                        if (solidAt(x - 1, y)) {
                            const s = face(x - 1, y)
                            ctx.fillStyle = `rgba(5,3,1,${(s.worn ? 0.08 : s.bed).toFixed(3)})`
                            ctx.fillRect(px + s.off, py, 1, TS)
                            if (!s.worn) lipV(px + s.off + 1, py, s)
                            if (s.chip) {
                                ctx.fillStyle = `rgba(164,104,46,${s.cw.toFixed(3)})`
                                const cl = s.clen
                                ctx.fillRect(px + s.off, py + 2 + ((jh(x + 3, y + 71) * (TS - 4 - cl)) | 0), 1, cl)
                                if (s.twin) ctx.fillRect(px + s.off + 1, py + 2 + ((jh(x + 5, y + 77) * (TS - 4 - cl)) | 0), 1, cl - 1)
                            }
                        }
                        if (solidAt(x + 1, y)) {
                            const s = face(x, y)
                            ctx.fillStyle = `rgba(5,3,1,${(s.worn ? 0.08 : s.bed).toFixed(3)})`
                            ctx.fillRect(px + TS - 1 - s.off, py, 1, TS)
                            if (!s.worn) lipV(px + TS - 2 - s.off, py, s)
                            if (s.chip) {
                                ctx.fillStyle = `rgba(164,104,46,${s.cw.toFixed(3)})`
                                const cl = s.clen
                                ctx.fillRect(px + TS - 1 - s.off, py + 2 + ((jh(x + 11, y + 13) * (TS - 4 - cl)) | 0), 1, cl)
                                if (s.twin) ctx.fillRect(px + TS - 2 - s.off, py + 2 + ((jh(x + 17, y + 19) * (TS - 4 - cl)) | 0), 1, cl - 1)
                            }
                        }
                        continue
                    }
                    if (t === DIRT) {
                        // #5159 art pass: the original earth is ONE uniform tone
                        // with a fine dither — the old stratified bands plus a
                        // random two-tone per cell read as camo noise. Now one
                        // earth tone, a parity-flipped dither lattice (the tile
                        // grid reads as discrete blocks, no stripes), a smooth
                        // depth falloff, and the cliff rim over open air.
                        // Renderer only — the sim, the rules and the levels are
                        // untouched.
                        paintEarth(px, py, x, y)
                        // #6866 art pass: exposed dirt faces get ONE in-language
                        // treatment. The old neon-green grass rim (#3f7d3a) was
                        // the only hue off the dirt family on the field, and
                        // green already means "living slime" here (amoeba wave,
                        // lid telegraph, door flash); the dark cliff rim alone
                        // vanished against a cave, so tunnels read as punched
                        // holes. Now every cave-facing face carries the earth
                        // family: a crumbled dark bed with lit chips on the top
                        // face, a lit lip under the cliff rim, 1px lit edges on
                        // the sides — corridors and pockets read as carved
                        // passages. Renderer only: sim, rules and levels are
                        // untouched.
                        const faceOpen = (xx, yy) =>
                            xx >= 0 && xx < W && yy >= 0 && yy < H && gs.grid[yy * W + xx] === EMPTY
                        if (faceOpen(x, y - 1)) {
                            ctx.fillStyle = '#5f3517'   // crumbled bed on the fresh face
                            ctx.fillRect(px, py, TS, 2)
                            ctx.fillStyle = '#a4682e'   // lit chips, hash-placed off the parity grid
                            ctx.fillRect(px + 1 + ((speck(x + 5, y + 9) * (TS - 4)) | 0), py, 3, 1)
                            ctx.fillRect(px + 1 + ((speck(x + 61, y + 3) * (TS - 5)) | 0), py + 1, 2, 1)
                        }
                        if (faceOpen(x, y + 1)) {
                            ctx.fillStyle = 'rgba(20,9,3,0.50)'   // cliff rim: the floor starts here
                            ctx.fillRect(px, py + TS - 2, TS, 2)
                            ctx.fillStyle = 'rgba(164,104,46,0.55)' // lit lip so the cave sees the ceiling
                            ctx.fillRect(px, py + TS - 1, TS, 1)
                        }
                        if (faceOpen(x - 1, y)) { ctx.fillStyle = 'rgba(164,104,46,0.40)'; ctx.fillRect(px, py, 1, TS) }
                        if (faceOpen(x + 1, y)) { ctx.fillStyle = 'rgba(164,104,46,0.40)'; ctx.fillRect(px + TS - 1, py, 1, TS) }
                        // #2374 readability: the dust-seam cells carry a dry gold
                        // sparkle so the bored-open door reads before it ignites.
                        if (dustSet.has(y * W + x)) {
                            ctx.fillStyle = 'rgba(255,190,80,0.22)'; ctx.fillRect(px, py, TS, TS)
                            ctx.fillStyle = '#ffe08a'
                            ctx.fillRect(px + 3, py + 4, 2, 2); ctx.fillRect(px + 9, py + 2, 2, 2); ctx.fillRect(px + 11, py + 11, 2, 2)
                        }
                        // #2417 pocket telegraph: green grains seep through the
                        // lid cells — the slime below is honest foreshadowing,
                        // painted from meta.lids (dashcheck pins them to the lid).
                        if (lidSet.has(y * W + x)) {
                            ctx.fillStyle = 'rgba(96,224,96,0.15)'; ctx.fillRect(px, py, TS, TS)
                            ctx.fillStyle = '#6fbf5a'
                            ctx.fillRect(px + 4, py + 5, 2, 2); ctx.fillRect(px + 10, py + 9, 2, 2); ctx.fillRect(px + 7, py + 12, 2, 1)
                        }
                        // #2438: the tube mouth below the harvest lane carries a
                        // cool teal seam so the climb route reads before it's dug;
                        // the fork pillar carries warm stone grain — "wrap me".
                        if (tubesSet.has(y * W + x)) {
                            ctx.fillStyle = 'rgba(120,220,255,0.2)'; ctx.fillRect(px, py, TS, TS)
                            ctx.fillStyle = '#bfeaff'
                            ctx.fillRect(px + 4, py + 3, 2, 2); ctx.fillRect(px + 10, py + 7, 2, 2); ctx.fillRect(px + 6, py + 12, 2, 2)
                        }
                        if (pillarSet.has(y * W + x)) {
                            ctx.fillStyle = 'rgba(200,170,120,0.18)'; ctx.fillRect(px, py, TS, TS)
                            ctx.fillStyle = '#c8aa78'
                            ctx.fillRect(px + 2, py + 4, 3, 2); ctx.fillRect(px + 9, py + 2, 2, 2); ctx.fillRect(px + 7, py + 10, 3, 2)
                        }
                    } else if (t === STEEL) {
                        ctx.fillStyle = '#c8d1d6'; ctx.fillRect(px, py, TS, TS)
                        // #8146 art pass: the frame gets structure at a glance —
                        // a shadow edge on the away sides, four corner rivets
                        // with a lit crown, and one brushed streak per block.
                        // Era-honest plate metal; no hue off the steel family.
                        // Renderer only: sim, rules and levels untouched.
                        // #8964 art pass: the family re-valued to the ORIGINAL's
                        // white stone — the Spectrum/C64 frame is near-white
                        // plate, not blue slate. Same structure (seam, rivets,
                        // streak), same family, white-grey values: the cave's
                        // color signature is white stone on orange dirt on black.
                        // #11910 gap 5: the frame stopped out-shouting the field.
                        // Every cell wore the identical 3px near-white lip, four
                        // rivets with white crowns and a streak, so the border
                        // read as one continuous high-contrast ribbon and the
                        // eye landed on the frame before the cave. The frame now
                        // wears the masonry joint language the dirt already
                        // speaks (gap #1): one hash per cell wobbles the plate
                        // between two white-grey values, wears the lit lip at
                        // 3/2/1px in a near-white or worn tone — or missing —
                        // and leaves rivet crowns bare or bodies off the plate.
                        // Still white stone on orange dirt on black; the
                        // ribbon breaks into hand-set plate and the field leads.
                        const h1 = jh(x, y), h2 = jh(x + 41, y + 7), h3 = jh(x + 3, y + 53)
                        const sunk = h1 < 0.30
                        if (sunk) { ctx.fillStyle = '#b9c4cb'; ctx.fillRect(px, py, TS, TS) }
                        ctx.fillStyle = sunk ? '#6e7a83' : '#78848c'
                        ctx.fillRect(px, py + TS - 2, TS, 2); ctx.fillRect(px + TS - 2, py, 2, TS)
                        if (h3 >= 0.10) {
                            const lw = h2 < 0.35 ? 3 : h2 < 0.75 ? 2 : 1
                            ctx.fillStyle = h3 < 0.30 ? '#dce4e8' : '#eef3f5'
                            ctx.fillRect(px, py, TS, lw); ctx.fillRect(px, py, lw, TS)
                        }
                        for (let i = 0; i < 4; i++) {
                            const rc = jh(x + 100 + i * 17, y + 200 + i * 29)
                            const rx = i % 2 ? px + TS - 5 : px + 3
                            const ry = i < 2 ? py + 3 : py + TS - 5
                            if (rc < 0.12) continue                       // smooth plate, no rivet
                            ctx.fillStyle = '#8b969e'
                            ctx.fillRect(rx, ry, 2, 2)
                            if (rc >= 0.45) {                             // else the crown is worn bare
                                ctx.fillStyle = '#ffffff'
                                ctx.fillRect(rx, ry, 1, 1)
                            }
                        }
                        if (speck(x * 3 + 11, y * 5 + 29) > 0.80) {
                            ctx.fillStyle = 'rgba(255,255,255,0.22)'
                            ctx.fillRect(px + 4, py + 6 + ((speck(x + 7, y + 3) * (TS - 11)) | 0), TS - 8, 1)
                        }
                    } else if (t === BOULDER || t === BOULDERMAN) {
                        // #5631 art pass: a boulder is mass, not a sticker — a
                        // shaded sphere (light from the upper-left), a
                        // deterministic crack per cell, and a contact shadow
                        // only when it rests on solid ground. Renderer only;
                        // the sim, the crush rules and the levels are untouched.
                        // #8964 art pass: same sphere, the ORIGINAL's white
                        // rock — grey rim, near-white body, white specular,
                        // near-black crack. The old blue-grey read as slate;
                        // the Spectrum/C64 boulder is a white stone.
                        // #9433: the Boulder Man shares this sphere ASLEEP —
                        // indistinguishable from a boulder, the original's
                        // trick. AWAKE he opens two dark eyes with a lit glint
                        // and leans a pixel on the CA's own cadence: same rock
                        // family, now unmistakably alive.
                        const cx = px + 8, cy = py + 8
                        const below = y + 1 < H ? gs.grid[(y + 1) * W + x] : STEEL
                        if (below !== EMPTY && below !== FIRE) {
                            ctx.fillStyle = 'rgba(10,5,2,0.42)'
                            ctx.beginPath(); ctx.ellipse(cx, py + 14.5, 6.5, 2.5, 0, 0, Math.PI * 2); ctx.fill()
                        }
                        // #11910 gap 3: mass, not a pearl. The concentric rings +
                        // white specular read as a glossy golf ball sitting on the
                        // masonry field; the stone now wears the cave's own cut
                        // language — flat facet planes lit from the shaft (upper-
                        // left), a heavy dark rim low on the body, hash-placed
                        // grain, and a stepped facet seam instead of floating crack
                        // dashes. One hash per cell (jh) splits every seam, so no
                        // two boulders wear the same cut. Renderer only: sim, crush
                        // rules and levels untouched; the asleep Boulder Man stays
                        // byte-identical to a boulder and the wake tell is unchanged.
                        // #13033 gap 1: the cut keeps the white stone's identity
                        // but pays for it with shadow. #11910's planes all sat
                        // near-white, so at play scale the stone read as a beach
                        // ball — four pale spheres in the masonry field. Now the
                        // unlit planes drop into the cave's dark grey family, the
                        // shaft-lit plane keeps the near-white, and a heavy
                        // two-row rim sits low on the body so the stone has a
                        // bottom and sits ON something. Renderer only: sim, crush
                        // rules and levels untouched; the asleep Boulder Man
                        // stays byte-identical to a boulder.
                        const s1 = jh(x, y), s2 = jh(x + 31, y + 17)
                        ctx.save()
                        ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.clip()
                        ctx.fillStyle = '#59646c'; ctx.fillRect(px, py, TS, TS)   // unlit mass
                        ctx.fillStyle = '#dfe7eb'                                 // shaft-lit plane
                        ctx.beginPath()
                        ctx.moveTo(px - 1, py - 1)
                        ctx.lineTo(px + 9 + ((s1 * 3) | 0), py - 1)
                        ctx.lineTo(px + 4 + ((s2 * 4) | 0), py + TS + 1)
                        ctx.lineTo(px - 1, py + TS + 1)
                        ctx.closePath(); ctx.fill()
                        ctx.fillStyle = '#98a4ac'                                 // mid plane at the seam
                        ctx.beginPath()
                        ctx.moveTo(px + 9 + ((s1 * 3) | 0), py - 1)
                        ctx.lineTo(px + 12 + ((s1 * 3) | 0), py - 1)
                        ctx.lineTo(px + 7 + ((s2 * 4) | 0), py + TS + 1)
                        ctx.lineTo(px + 4 + ((s2 * 4) | 0), py + TS + 1)
                        ctx.closePath(); ctx.fill()
                        // heavy dark rim low on the body — two stepped rows
                        ctx.fillStyle = '#3a444c'; ctx.fillRect(px - 1, py + 12, TS + 2, 3)
                        ctx.fillStyle = '#242c33'; ctx.fillRect(px - 1, py + 14, TS + 2, 2)
                        // hash-placed grain: dark specks on the shadow side,
                        // light specks on the lit plane
                        ctx.fillStyle = '#8b979f'
                        ctx.fillRect(px + 10 + ((s1 * 4) | 0), py + 5 + ((s2 * 6) | 0), 1, 1)
                        ctx.fillRect(px + 12 + ((s2 * 3) | 0), py + 9 + ((s1 * 4) | 0), 1, 1)
                        ctx.fillStyle = '#e9eef1'
                        ctx.fillRect(px + 2 + ((s1 * 6) | 0), py + 3 + ((s2 * 5) | 0), 1, 1)
                        ctx.fillRect(px + 4 + ((s2 * 5) | 0), py + 7 + ((s1 * 3) | 0), 1, 1)
                        // the body plane's edge, stepped 1px so the pixel language
                        // stays crisp — stone structure, not a face
                        ctx.fillStyle = '#20272d'
                        const ex0 = px + 9 + ((s1 * 3) | 0), ex1 = px + 4 + ((s2 * 4) | 0)
                        for (let r = 0; r < TS; r++) ctx.fillRect(Math.round(ex0 + ((ex1 - ex0) * r) / TS), py + r, 1, 1)
                        ctx.restore()
                        // #9433: the wake tell — asleep he is a boulder; awake,
                        // two dark sockets with a white glint, leaning a pixel
                        // on the man's own 4-tick cadence so he breathes instead
                        // of blinking. One warm-dark pair, no new hue.
                        if (t === BOULDERMAN && gs.bmAwoke.has(y * W + x)) {
                            const lean = (gs.tick >> 2) % 2 ? 1 : 0
                            ctx.fillStyle = '#1c1208'
                            ctx.fillRect(cx - 4 + lean, cy - 3, 3, 3)
                            ctx.fillRect(cx + 1 + lean, cy - 3, 3, 3)
                            ctx.fillStyle = '#ffffff'
                            ctx.fillRect(cx - 3 + lean, cy - 2, 1, 1)
                            ctx.fillRect(cx + 2 + lean, cy - 2, 1, 1)
                        }
                    } else if (t === DIAMOND) {
                        // #5159 art pass: a gem sits EMBEDDED in the earth like
                        // the original — the same soil fill + dither as a dirt
                        // cell, then the stone. The twinkle phase is per-cell so
                        // a row shimmers instead of blinking in unison.
                        // #5306: the embed is paintEarth (full dither + depth
                        // falloff), so the row no longer reads as a bright stripe.
                        // #5631: a faint embedded glow — cut stone catching the
                        // lamp light inside the soil, not a stripe over it.
                        // #13033 gap 4: a gem is cut stone with weight, not a
                        // flat cyan diamond — the boulder's mass language on the
                        // harvest row: only the shaft-lit crown plane stays
                        // near-white, a mid plane rides the girdle seam, the
                        // unlit pavilion drops to the cave's dark slate family,
                        // and a two-row stepped rim seats the stone IN the earth
                        // instead of floating pale over it. One hash per cell
                        // wears the seam step and an occasional worn gap, so no
                        // two gems wear the same cut; the shimmer rides the lit
                        // plane alone. Renderer only: sim, crush rules and
                        // levels untouched; the embed and glow stay as they were.
                        paintEarth(px, py, x, y)
                        const g = ctx
                        g.fillStyle = 'rgba(127,231,255,0.10)'
                        g.beginPath(); g.arc(px + 8, py + 8, 7, 0, Math.PI * 2); g.fill()
                        // one hash per cell: the cut (seam step + worn gap)
                        const cut = speck(x * 3 + 5, y * 5 + 2)
                        const seam = cut < 0.5 ? 8 : 9          // girdle row, stepped 1px
                        const worn = cut > 0.82                 // occasional worn seam gap
                        const beat = (gs.tick + (x * 7 + y * 13) % 20) < 10
                        // stepped dark rim: two rows under the pavilion tip so
                        // the stone has a bottom and sits ON something
                        g.fillStyle = '#0a1c26'
                        g.fillRect(px + 5, py + 14, 6, 1)
                        g.fillRect(px + 6, py + 15, 4, 1)
                        // pavilion: left mid-dark, right the unlit dark slate
                        g.fillStyle = '#2a7a9c'
                        g.beginPath(); g.moveTo(px + 3, py + 8); g.lineTo(px + 8, py + 8); g.lineTo(px + 8, py + 14); g.closePath(); g.fill()
                        g.fillStyle = '#16405a'
                        g.beginPath(); g.moveTo(px + 13, py + 8); g.lineTo(px + 8, py + 8); g.lineTo(px + 8, py + 14); g.closePath(); g.fill()
                        // crown: shaft-lit left plane near-white, mid right plane
                        g.fillStyle = beat ? '#e8fdff' : '#d8fbff'
                        g.beginPath(); g.moveTo(px + 8, py + 2); g.lineTo(px + 8, py + 8); g.lineTo(px + 3, py + 8); g.closePath(); g.fill()
                        g.fillStyle = beat ? '#8fe4f8' : '#7fd8f0'
                        g.beginPath(); g.moveTo(px + 8, py + 2); g.lineTo(px + 13, py + 8); g.lineTo(px + 8, py + 8); g.closePath(); g.fill()
                        // girdle seam: stepped dark line over the joint, worn gaps
                        g.fillStyle = '#0e2836'
                        if (worn) { g.fillRect(px + 3, py + seam, 4, 1); g.fillRect(px + 10, py + seam, 3, 1) }
                        else g.fillRect(px + 3, py + seam, 10, 1)
                        if (beat) {
                            g.fillStyle = '#ffffff'                                   // twinkle: a sparkle cross on the lit plane
                            g.fillRect(px + 6, py + 3, 1, 4); g.fillRect(px + 5, py + 4, 3, 1)
                        } else {
                            g.fillStyle = '#b8f4ff'; g.fillRect(px + 7, py + 5, 2, 2)
                        }
                    } else if (t === FIRE) {
                        // #10233 art pass: the old fire was a flat 12x10 two-tone
                        // rect that read as a gold pickup token, not a hazard —
                        // every neighbour sprite had had a pass and this was the
                        // only rectangle left in the field. Rebuilt as a living
                        // flame: three tongues (ember shoulders, amber body, hot
                        // wobbling core), per-cell hash flicker off speck() so the
                        // title stays zero-Math.random, two rising sparks, a
                        // charred ember bed with a warm rim, and heights that
                        // sink as the burn timer drains so burn-out is legible at
                        // a glance instead of a two-step color flip. Renderer
                        // only: the sim, the rules and the levels are untouched.
                        const f = gs.burn[y * W + x]
                        const life = Math.min(1, f / CFG.burn)   // 1 fresh → 0 burned out
                        const tw = gs.tick >> 2                  // flicker window, not strobe
                        const fl = (n) => speck(x + 91 + n * 41 + tw, y + 151 + n * 67)
                        // charred bed, hash-scattered cracks, warm rim under the flames
                        ctx.fillStyle = '#3a1206'; ctx.fillRect(px, py, TS, TS)
                        ctx.fillStyle = '#571c07'; ctx.fillRect(px + 1, py + 13, TS - 2, 2)
                        ctx.fillStyle = '#1f0a03'
                        ctx.fillRect(px + 2 + Math.floor(fl(1) * 4), py + 14, 2, 1)
                        ctx.fillRect(px + 9 + Math.floor(fl(2) * 4), py + 13, 2, 1)
                        // tongue heights sink with the burn timer; flicker adds 1px
                        const hc = 3 + Math.round(life * 6) + (fl(3) < 0.35 ? 1 : 0)
                        const hl = 2 + Math.round(life * 4) + (fl(4) < 0.3 ? 1 : 0)
                        const hr = 2 + Math.round(life * 4) + (fl(5) < 0.3 ? 1 : 0)
                        // ember shoulders
                        ctx.fillStyle = '#d64510'
                        ctx.fillRect(px + 3, py + 13 - hl, 3, hl)
                        ctx.fillRect(px + 10, py + 13 - hr, 3, hr)
                        if (life > 0.5) {
                            ctx.fillStyle = '#ff7a1a'
                            ctx.fillRect(px + 3, py + 13 - hl, 3, 2)
                            ctx.fillRect(px + 10, py + 13 - hr, 3, 2)
                        }
                        // amber body, deepening as the cell dies
                        ctx.fillStyle = life < 0.45 ? '#ff7a1a' : '#ff9a1f'
                        ctx.fillRect(px + 6, py + 13 - hc, 4, hc)
                        // hot core: 2px wide, sliding on the established tick%3 beat
                        const wob = gs.tick % 3
                        const ct = py + 15 - hc, ch = Math.max(2, hc - 2)
                        ctx.fillStyle = '#ffd23f'
                        ctx.fillRect(px + 7 + (wob > 1 ? 1 : 0), ct, 2, ch)
                        ctx.fillStyle = '#ffec9a'
                        ctx.fillRect(px + 7 + wob, ct, 2, 2)
                        // two rising sparks once the flame is strong enough
                        if (life > 0.4) {
                            ctx.fillStyle = '#ffd23f'
                            ctx.fillRect(px + 3 + Math.floor(fl(6) * 3), py + 11 - ((gs.tick + Math.floor(fl(7) * 8)) % 9), 1, 1)
                            ctx.fillStyle = '#ffec9a'
                            ctx.fillRect(px + 10 + Math.floor(fl(8) * 3), py + 11 - ((gs.tick + 5 + Math.floor(fl(9) * 8)) % 9), 1, 1)
                        }
                    } else if (t === AMO_HEAD) {
                        // the wave front — a bright, wobbling green blob (BD II)
                        ctx.fillStyle = '#1f8f2c'; ctx.fillRect(px, py, TS, TS)
                        const wob = (gs.tick + x + y) % 3
                        ctx.fillStyle = '#66e04a'
                        ctx.beginPath(); ctx.arc(px + 8 + wob - 1, py + 8 + (wob === 1 ? 1 : -1), 6, 0, Math.PI * 2); ctx.fill()
                        ctx.fillStyle = '#b6ff8e'; ctx.fillRect(px + 5 + wob, py + 4, 3, 3)
                        // #2417 birth flash: a head the tick it spawns lights up
                        // pale-white for a few CA ticks — the wave's direction
                        // reads as motion, not just colour, in lit corridors too.
                        const born = amoBorn.get(y * W + x)
                        if (born !== undefined && gs.tick - born <= 3) {
                            ctx.fillStyle = 'rgba(235,255,205,0.55)'; ctx.fillRect(px + 1, py + 1, TS - 2, TS - 2)
                            ctx.fillStyle = '#ffffff'; ctx.fillRect(px + 7, py + 7, 2, 2)
                        }
                        // #2438 per-variant HEAD tells — the family finally reads
                        // apart in a quiet cave (the sim stamps amoVar/amoHead;
                        // classic keeps its #2411 look untouched).
                        if (gs.amoExt) {
                            const v = gs.amoVar[y * W + x], k = gs.amoHead[y * W + x]
                            if (v === 1 && k >= 0) {        // two-phase: leading-edge notch on the heading side
                                ctx.fillStyle = '#0d4f16'
                                if (k === 0) { ctx.fillRect(px + TS - 3, py + 2, 3, TS - 4); ctx.fillStyle = '#a5f078'; ctx.fillRect(px + TS - 5, py + 7, 2, 2) }
                                else if (k === 2) { ctx.fillRect(px, py + 2, 3, TS - 4); ctx.fillStyle = '#a5f078'; ctx.fillRect(px + 3, py + 7, 2, 2) }
                                else if (k === 1) { ctx.fillRect(px + 2, py + TS - 3, TS - 4, 3); ctx.fillStyle = '#a5f078'; ctx.fillRect(px + 7, py + TS - 5, 2, 2) }
                                else { ctx.fillRect(px + 2, py, TS - 4, 3); ctx.fillStyle = '#a5f078'; ctx.fillRect(px + 7, py + 3, 2, 2) }
                            } else if (v === 2) {            // dropper: drip shading at its base — down is its offer
                                ctx.fillStyle = '#0d4f16'
                                ctx.fillRect(px + 3, py + TS - 4, 3, 4); ctx.fillRect(px + 10, py + TS - 3, 3, 3)
                                ctx.fillStyle = '#8ee06a'; ctx.fillRect(px + 2, py + TS - 2, TS - 4, 1)
                            } else if (v === 3) {            // fork: a pale cross node — this head can plant fingers
                                ctx.fillStyle = '#d9ffae'
                                ctx.fillRect(px + 7, py + 3, 2, TS - 6); ctx.fillRect(px + 3, py + 7, TS - 6, 2)
                            }
                        }
                        const tf = turnFlash.get(y * W + x)
                        if (tf !== undefined && gs.tick - tf <= 4) {   // corner one-shot: legible at a glance on a phone
                            ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2
                            ctx.strokeRect(px + 2, py + 2, TS - 4, TS - 4)
                        }
                        const ff = forkFlash.get(y * W + x)
                        if (ff !== undefined && gs.tick - ff <= 4) {   // a finger just being born
                            ctx.fillStyle = 'rgba(210,255,170,0.6)'
                            ctx.fillRect(px + 4, py + 4, TS - 8, TS - 8)
                        }
                        amoebaOutline(px, py, x, y)
                    } else if (t === AMO_BODY) {
                        ctx.fillStyle = '#187024'; ctx.fillRect(px, py, TS, TS)
                        ctx.fillStyle = '#2ea83e'
                        ctx.fillRect(px + 2, py + 3, 4, 4); ctx.fillRect(px + 9, py + 8, 4, 4)
                        ctx.fillStyle = '#0f4c18'; ctx.fillRect(px + 8, py + 2, 3, 3); ctx.fillRect(px + 3, py + 11, 3, 2)
                        amoebaOutline(px, py, x, y)
                    } else if (t === PUSHWALL) {
                        // a brick bolt: warm iron banding + rivets, unmistakable
                        // against cold steel and brown dirt at a glance.
                        ctx.fillStyle = '#8a5a26'; ctx.fillRect(px, py, TS, TS)
                        ctx.fillStyle = '#b07c38'; ctx.fillRect(px, py, TS, 3); ctx.fillRect(px, py, 3, TS)
                        ctx.fillStyle = '#5c3a14'; ctx.fillRect(px + 2, py + 8, TS - 4, 2); ctx.fillRect(px + 8, py + 2, 2, 6)
                        ctx.fillStyle = '#e0b06a'; ctx.fillRect(px + 3, py + 3, 2, 2); ctx.fillRect(px + 11, py + 3, 2, 2); ctx.fillRect(px + 3, py + 11, 2, 2); ctx.fillRect(px + 11, py + 11, 2, 2)
                        // #2417 direction cue: an embossed arrow on the side the
                        // bolt gives (meta.bolts tells the truth; dashcheck pins
                        // the marks to the grid, so the hint can never lie).
                        const bd = boltDir.get(y * W + x)
                        if (bd === 'E' || bd === 'W') {
                            const m = (a) => (bd === 'E' ? a : TS - a)   // mirror around the cell centre
                            ctx.fillStyle = '#3a2208'
                            ctx.beginPath(); ctx.moveTo(px + m(10), py + 3); ctx.lineTo(px + m(15), py + 8); ctx.lineTo(px + m(10), py + 13); ctx.closePath(); ctx.fill()
                            ctx.fillRect(px + Math.min(m(10), m(4)), py + 7, 7, 2)
                            ctx.fillStyle = '#f0c884'
                            ctx.fillRect(px + m(12), py + 7, 1, 2)        // highlight step on the arrowhead
                        }
                    }
                }
            }

            // #2438 vise telegraph: shade the AIR between two closing fronts —
            // a lane the vise is eating is a lane you must not stand in, and it
            // reads before you commit to it. Alpha rises as the gap narrows.
            for (const p of visePairs) {
                ctx.fillStyle = `rgba(96,224,96,${p.alpha.toFixed(3)})`
                for (let yy = p.y1; yy <= p.y2; yy++) {
                    for (let xx = p.x1 + 1; xx <= p.x2 - 1; xx++) {
                        if (gs.grid[yy * W + xx] === EMPTY) ctx.fillRect(xx * TS + 2, yy * TS + 2, TS - 4, TS - 4)
                    }
                }
            }

            // #2374 trail: the fly's last TRAIL_LIFE cells as a fading amber
            // comet — the patrol lane becomes readable motion, not just a sprite.
            for (const [i, s] of trail) {
                const tx = (i % W) * TS, ty = ((i - (i % W)) / W) * TS
                ctx.fillStyle = `rgba(255,214,110,${Math.min(0.3, s * 0.035).toFixed(3)})`
                ctx.fillRect(tx + 3, ty + 3, TS - 6, TS - 6)
            }
            // #2438: the butterfly's comet is COOLER than the firefly's — a
            // player learns "flaps, does not burn" from the trail colour alone.
            for (const [i, s] of trailB) {
                const tx = (i % W) * TS, ty = ((i - (i % W)) / W) * TS
                ctx.fillStyle = `rgba(150,225,255,${Math.min(0.28, s * 0.032).toFixed(3)})`
                ctx.fillRect(tx + 4, ty + 4, TS - 8, TS - 8)
            }

            // exit door + spawn marker. #2875: a NEWcomer dug straight past the
            // open door — only the tiny HUD word turned green. When the quota is
            // met the door now FLASHES on the CA's own beat (8-tick period) and
            // wears a one-cell halo, so it reads from across the cave. Attract
            // paints through the same block, so the demo teaches the door too.
            const ex = meta.exit.x * TS, ey = meta.exit.y * TS
            const open = gs.have >= meta.need
            if (open) {
                const pulse = gs.tick % 8 < 4
                ctx.fillStyle = pulse ? 'rgba(89,224,94,0.5)' : 'rgba(89,224,94,0.26)'
                ctx.fillRect(ex - TS + 4, ey - TS + 4, TS * 3 - 8, TS * 3 - 8)
                ctx.fillStyle = pulse ? '#59e05e' : '#2c5f2e'
                ctx.fillRect(ex + 2, ey + 1, TS - 4, TS - 2)
                ctx.fillStyle = pulse ? '#1d3a1d' : '#a6ffab'
                ctx.beginPath(); ctx.arc(ex + TS - 5, ey + 8, 1.6, 0, Math.PI * 2); ctx.fill()
            } else {
                // #8146 art pass: the closed door reads as a DOOR, not a hole —
                // a jamb bed around the opening, an earth-family plank door with
                // a metal band and a lit handle. Still dim: the flash is the
                // reward, the closed state only has to be identifiable as
                // "exit, shut" before the quota lands. Renderer only.
                ctx.fillStyle = '#241a10'; ctx.fillRect(ex - 1, ey, TS + 2, TS)      // jamb bed
                ctx.fillStyle = '#4a3a22'; ctx.fillRect(ex + 2, ey + 1, TS - 4, TS - 2)  // door panel
                ctx.fillStyle = '#5f4c2e'; ctx.fillRect(ex + 3, ey + 2, TS - 6, 2)   // lit top plank
                ctx.fillStyle = '#2c2010'                                            // plank seams
                ctx.fillRect(ex + 5, ey + 2, 1, TS - 3); ctx.fillRect(ex + 10, ey + 2, 1, TS - 3)
                ctx.fillStyle = '#c8d1d6'; ctx.fillRect(ex + 2, ey + 6, TS - 4, 2)   // metal band
                ctx.fillStyle = '#78848c'; ctx.fillRect(ex + 2, ey + 8, TS - 4, 1)   // band shadow
                ctx.fillStyle = '#7a6a4a'
                ctx.beginPath(); ctx.arc(ex + TS - 5, ey + 11, 1.6, 0, Math.PI * 2); ctx.fill()   // handle glint
            }

            // the flies — a bright dart trailing its glow. #2438: the butterfly
            // reads APART from the firefly — ice-blue body, a wing pair that
            // beats on a 2-frame phase, no ember nose (it does not burn).
            for (const f of gs.flies) {
                const fx = f.x * TS, fy = f.y * TS
                if (f.drift && f.digs === 0) {
                    const spread = gs.tick % 2 ? 6 : 3
                    ctx.fillStyle = 'rgba(160,230,255,0.3)'; ctx.fillRect(fx - 2, fy - 2, TS + 4, TS + 4)
                    ctx.fillStyle = '#cfeeff'                       // wings (N-S spread, flapping)
                    ctx.beginPath(); ctx.moveTo(fx + 8, fy + 8); ctx.lineTo(fx + 8 - spread, fy + 8 - spread); ctx.lineTo(fx + 8 + spread, fy + 8 - spread); ctx.closePath(); ctx.fill()
                    ctx.beginPath(); ctx.moveTo(fx + 8, fy + 8); ctx.lineTo(fx + 8 - spread, fy + 8 + spread); ctx.lineTo(fx + 8 + spread, fy + 8 + spread); ctx.closePath(); ctx.fill()
                    ctx.fillStyle = '#7fd4f0'; ctx.beginPath(); ctx.arc(fx + 8, fy + 8, 3, 0, Math.PI * 2); ctx.fill()
                } else {
                    ctx.fillStyle = 'rgba(255,240,120,0.35)'; ctx.fillRect(fx - 2, fy - 2, TS + 4, TS + 4)
                    ctx.fillStyle = '#fff27a'; ctx.beginPath(); ctx.arc(fx + 8, fy + 8, 4, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = '#ff8a00'; ctx.fillRect(fx + (f.dir === 1 ? 11 : 2), fy + 7, 3, 2)
                }
                // #2463: a burdened transport visibly carries — a diamond clutched
                // under the body. The load is the mechanic; the player must see it.
                if (f.carry) {
                    ctx.fillStyle = '#bffcff'
                    ctx.beginPath(); ctx.moveTo(fx + 8, fy + 11); ctx.lineTo(fx + 5.5, fy + 13.5); ctx.lineTo(fx + 8, fy + 16); ctx.lineTo(fx + 10.5, fy + 13.5); ctx.closePath(); ctx.fill()
                    ctx.fillStyle = '#4aa8d8'; ctx.fillRect(fx + 7, fy + 12.5, 2, 2)
                }
            }

            // #9672: Volman and Milo — the originals' bouncing balls. Iron
            // spheres with a live core: Volman burns amber, Milo burns ice.
            // The core is the tell — in the dark a ball reads as a pair of
            // eyes watching you, because that is what it is.
            for (const b of gs.balls) {
                const bx = b.x * TS, by = b.y * TS
                const warm = b.id === 0
                ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(bx - 1, by - 1, TS + 2, TS + 2)
                ctx.fillStyle = '#3a3f4a'; ctx.beginPath(); ctx.arc(bx + 8, by + 8, 6, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#5a616e'; ctx.beginPath(); ctx.arc(bx + 7, by + 7, 4.5, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = warm ? '#ffb347' : '#7fd8ff'
                ctx.beginPath(); ctx.arc(bx + 8, by + 8, 2.5, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = warm ? '#fff2d0' : '#e8fbff'
                ctx.beginPath(); ctx.arc(bx + 6.5, by + 6.5, 1.2, 0, Math.PI * 2); ctx.fill()
            }

            // the digger — #3599 art pass: a 1984 miner, not a colour stack.
            // Shaded overalls with straps, a face that looks where you walk, a
            // pick that swings when soil breaks, and a two-frame step earned by
            // real cell changes — feet stay planted when the cave holds still.
            const p = gs.player
            if (p.alive) {
                const px = p.x * TS, py = p.y * TS
                const f = pFace
                const moving = gs.tick <= pMoveUntil
                const swinging = gs.tick <= pDigUntil
                // #8140 art pass: the neckerchief — ART.md Rule 2's trailing
                // element for the hero. The tail streams opposite the facing
                // while the step runs and waves with the stride, then damps
                // over 14 CA ticks (measured from pMoveUntil) into a hang.
                // Renderer-only: derived from existing shell state, no new
                // state, sim and stateHash untouched.
                const since = gs.tick - pMoveUntil
                const nx = f > 0 ? px + 3 : px + 12
                const ny = py + 7
                for (let i = 1; i <= 3; i++) {
                    let off, tx
                    if (moving) {
                        off = (gs.tick % 2 === 0 ? 1 : -1) * (i === 2 ? 0 : 1)
                        tx = f > 0 ? nx - i * 2 + 1 : nx + i * 2 - 2
                    } else if (since >= 14) {
                        off = i
                        tx = f > 0 ? nx - 1 : nx + 1
                    } else {
                        const amp = (14 - since) / 14
                        off = Math.round(amp * Math.sin(since * 0.8 + i) * 2)
                        tx = f > 0 ? nx - i * 2 + 1 : nx + i * 2 - 2
                    }
                    ctx.fillStyle = i === 3 ? '#7e2c1c' : '#b0402a'
                    ctx.fillRect(tx, ny + off, 2, 2)
                }
                ctx.fillStyle = '#8a5c1a'; ctx.fillRect(px + 3, py + 1, 10, 2)             // brim
                ctx.fillStyle = '#d99b35'; ctx.fillRect(px + 4, py, 8, 2)                  // crown
                ctx.fillStyle = '#ffd9a0'; ctx.fillRect(px + 4, py + 2, 8, 5)              // head
                ctx.fillStyle = '#3a2a1a'; ctx.fillRect(px + (f > 0 ? 9 : 6), py + 4, 1, 1)   // eye
                ctx.fillStyle = '#d8c08a'; ctx.fillRect(px + 3, py + 7, 10, 2)            // shirt
                ctx.fillStyle = '#2a5f9e'; ctx.fillRect(px + 4, py + 8, 8, 5)             // overalls
                ctx.fillStyle = f > 0 ? '#1d4573' : '#3d7ac2'                              // far side shade, near side light
                ctx.fillRect(px + (f > 0 ? 4 : 11), py + 8, 1, 5)
                ctx.fillStyle = '#2a5f9e'; ctx.fillRect(px + 5, py + 7, 1, 1); ctx.fillRect(px + 10, py + 7, 1, 1)  // straps
                ctx.fillStyle = '#b0402a'; ctx.fillRect(px + 7, py + 7, 2, 2)              // #8140: kerchief knot at the neck
                const ax = px + (f > 0 ? 12 : 3)                                           // arm column
                ctx.fillStyle = '#ffd9a0'
                if (swinging) {
                    const up = gs.tick % 2 === 0
                    ctx.fillRect(ax, py + (up ? 6 : 8), 2, 3)                             // arm up / strike
                    ctx.fillStyle = '#8a5c1a'; ctx.fillRect(ax + (f > 0 ? 1 : -1), py + (up ? 3 : 5), 1, 4)   // handle
                    ctx.fillStyle = '#9aa7b2'; ctx.fillRect(ax + (f > 0 ? 1 : -2), py + (up ? 2 : 4), 3, 2)   // steel head
                    ctx.fillStyle = '#c8d2da'; ctx.fillRect(ax + (f > 0 ? 3 : -2), py + (up ? 2 : 4), 1, 2)   // glint
                } else {
                    ctx.fillRect(ax, py + 9, 2, 3)                                        // arm at rest
                }
                ctx.fillStyle = '#1d4573'
                if (moving) {
                    const step = gs.tick % 2
                    ctx.fillRect(px + 4, py + 13, 3, 2 + step); ctx.fillRect(px + 9, py + 13, 3, 3 - step)     // stride
                    ctx.fillStyle = '#4a3018'
                    ctx.fillRect(px + 4, py + 14 + step, 3, 1); ctx.fillRect(px + 9, py + 15 - step, 3, 1)     // boots
                } else {
                    ctx.fillRect(px + 4, py + 13, 3, 3); ctx.fillRect(px + 9, py + 13, 3, 3)                   // planted
                    ctx.fillStyle = '#4a3018'
                    ctx.fillRect(px + 4, py + 15, 3, 1); ctx.fillRect(px + 9, py + 15, 3, 1)
                }
            }
        }

        const hud = hudRef.current
        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 90) return
            lastHud = now
            if (hud.time) hud.time.style.width = `${Math.max(0, 100 * (1 - gs.tick / meta.timeTicks))}%`
            if (hud.timeSec) hud.timeSec.textContent = String(Math.max(0, Math.ceil((meta.timeTicks - gs.tick) / CFG.caHz)))
            if (hud.gems) hud.gems.textContent = `${gs.have}/${meta.need}`
            if (hud.score) hud.score.textContent = String(gs.score).padStart(6, '0')
            if (hud.lvlNo) hud.lvlNo.textContent = `${levelIdx + 1}.`
            if (hud.lvlName) hud.lvlName.textContent = meta.name
            if (hud.exit) hud.exit.style.color = gs.have >= meta.need ? '#59e05e' : '#c9a24a'
        }

        // ---------- input ----------
        const startPlay = () => {
            loadLevel(0, true)
            setMode('play')
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }
        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') {
                pausedRef.current = !pausedRef.current
                setPaused(pausedRef.current)
                return
            }
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (pausedRef.current) return
            // #1637 WATCH: Y seats the proven digger (planStep drives the real
            // playerMove on the CA's own cadence); any driving key hands the
            // wheel back and the player continues from exactly there.
            if (isWatchKey(e)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (ARROWS.includes(e.code)) {
                if (!held.includes(e.code)) held.push(e.code)
                movePlayer(e.code)                            // instant first step on a tap
            }
        }
        const onUp = (e) => { const i = held.indexOf(e.code); if (i >= 0) held.splice(i, 1) }
        const onBlur = () => held.length = 0
        const onPointer = (e) => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            // #9537: the phone-portrait stage is a letterboxed band — the black
            // above and below it used to be dead glass, so the floating stick
            // was the only full-screen control. A tap anywhere on the stage now
            // drives the cave: the point is clamped into the grid, so tapping
            // the band below the rock steps the digger down and the band above
            // steps up. Controls (data-vc zones), chrome buttons and the pause
            // overlay keep their own taps.
            if (sc === 'play' && !pausedRef.current && !e.target?.closest?.('[data-vc],button')) {
                // #1637 WATCH: a tap on the cave is the player digging — the
                // seat hands back before the tap drives.
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                const r = canvas.getBoundingClientRect()
                const tx = Math.min(W - 0.001, Math.max(0, (e.clientX - r.left) / r.width * W))
                const ty = Math.min(H - 0.001, Math.max(0, (e.clientY - r.top) / r.height * H))
                const dx = tx - (gs.player.x + 0.5), dy = ty - (gs.player.y + 0.5)
                if (Math.abs(dx) > Math.abs(dy)) movePlayer(dx > 0 ? 'ArrowRight' : 'ArrowLeft')
                else movePlayer(dy > 0 ? 'ArrowDown' : 'ArrowUp')
            }
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('blur', onBlur)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const sc = Math.min(r.width / CW, r.height / CH)
            canvas.style.width = `${CW * sc}px`
            canvas.style.height = `${CH * sc}px`
        }
        // #5160: observe the STAGE, not the window. The root now insets against
        // --rail-w at the 1200px line, and the boards' var lands on a React
        // commit AFTER the window resize event fires — a window-only listener
        // re-fits the canvas to the stale width across the breakpoint and the
        // rails clip the wall columns back in. The stage box reflows when the
        // var changes, so watching it catches both causes in one hook.
        const stageRO = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
        stageRO?.observe(wrap)
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)

        // ---------- DEV hook: read-only probe + planner hint ----------
        if (import.meta.env.DEV) {
            window.__dashTest = {
                probe: () => {
                    let boulders = 0, gems = 0, fires = 0, slime = 0, bolts = 0, heads = 0, men = 0
                    const headDirs = new Set()
                    const kinds = [0, 0, 0, 0]
                    const boltAt = []
                    for (let i = 0; i < gs.grid.length; i++) {
                        if (gs.grid[i] === BOULDER) boulders++
                        else if (gs.grid[i] === BOULDERMAN) men++
                        else if (gs.grid[i] === DIAMOND) gems++
                        else if (gs.grid[i] === FIRE) fires++
                        else if (gs.grid[i] === AMO_HEAD || gs.grid[i] === AMO_BODY) slime++
                        else if (gs.grid[i] === PUSHWALL) { bolts++; boltAt.push([i % W, (i - (i % W)) / W]) }
                        if (gs.grid[i] === AMO_HEAD) { heads++; headDirs.add(gs.amoHead[i]); kinds[gs.amoExt ? gs.amoVar[i] : 0]++ }
                    }
                    return {
                        screen: screenRef.current, tick: gs.tick, t: gs.tick / CFG.caHz, level: levelIdx, name: meta.name,
                        player: { ...gs.player }, have: gs.have, need: meta.need, score: gs.score,
                        end: gs.end, win: gs.win, hash: stateHash(gs), moves: runMoves,
                        exit: { ...gs.exit, open: gs.have >= meta.need },
                        boulders, gems, fires, slime, bolts, boltAt, flies: gs.flies.map(f => ({ ...f })), board: board(),
                        // #2374 polish observability (DEV-only): comet length and
                        // whether the corridor-entry chirp has fired this level.
                        trail: trail.size, alarmed,
                        // #2444 the forking blob, live: front count + heading spread.
                        heads, headDirs: [...headDirs],
                        // #2453 the butterfly, live: flap count + is-it-a-butterfly.
                        flaps: gs.flies.reduce((n, f) => n + (f.flaps || 0), 0),
                        butterfly: gs.flies.some((f) => f.drift === 1 && f.digs === 0),
                        // #2463 the transports, live: cargo aloft, deliveries landed.
                        carries: gs.flies.reduce((n, f) => n + (f.carry || 0), 0),
                        ferryDrops: ferrySeen, transportsDone: doneSeen,
                        // #2438 polish observability (DEV-only): the juice the sim
                        // cannot see — telegraph state, sfx receipts (cumulative, so
                        // a one-shot tone observed at any later tick still counts)
                        // and the live head counts per variant the family tells key on.
                        viseHot, viseLanes: visePairs.length,
                        turnBlips: turnSeen, forkBlips: forkSeen, dropThunks: dropHeard, flapToots: flapHeard, drones: dronesHeard,
                        coolTrail: trailB.size, wingPhase: gs.tick % 2,
                        tubes: tubesSet.size, pillar: pillarSet.size,
                        amoKinds: kinds,
                        // #2468 the slide, live: rumble receipts + which walls
                        // still carry momentum ([x, y, dir, live]).
                        slides: slideSeen,
                        mom: [...gs.wallMom.entries()].map(([i, m]) => [i % W, (i - (i % W)) / W, m.dir, m.live ? 1 : 0]),
                        // #9433 the hunting boulder, live: how many rocks wear
                        // the man's cell, which of them are awake and where,
                        // and the rumble receipts.
                        men, menAwake: [...gs.bmAwoke].map((i) => [i % W, (i - (i % W)) / W]),
                        menAt: (() => { for (let i = 0; i < gs.grid.length; i++) if (gs.grid[i] === BOULDERMAN) return [i % W, (i - (i % W)) / W]; return null })(),
                        bmExt: gs.bmExt, bmRumbles: bmHeard,
                        // #9672 the pair, live: where Volman and Milo are right
                        // now, whether this cave declares them, ping receipts.
                        balls: gs.balls.map((b) => [b.x, b.y]),
                        ballExt: gs.ballExt, bounces: bounceHeard,
                    }
                },
                // the next arrow the PROVEN planner would press from here — the
                // driver still has to press a real arrow to make it happen.
                hint: () => planStep(gs) || null,
                // #1637 WATCH probes: is the prover digging, did it blip.
                watching: () => watchingRef.current && screenRef.current === 'play',
                watchSfx: watchSfxLog,
                // DEV-only rig for the death test: it only LOOSENS a boulder two
                // tiles overhead (like Lemmings' __marioTest.teleport positions a
                // body). The crush itself is computed by the real gravity CA on
                // the real loop — the driver then restarts with a real key.
                crush: () => {
                    if (!gs || screenRef.current !== 'play' || gs.player.y - 2 < 1) return false
                    gs.grid[(gs.player.y - 2) * W + gs.player.x] = BOULDER
                    gs.grid[(gs.player.y - 1) * W + gs.player.x] = EMPTY
                    return true
                },
                start: startPlay,
            }
            // AGENTS.md rule 4: the DEV-only F1 surgery kit. Live state lines +
            // the planner's prognosis re-run against the MUTATED cave: "can this
            // still be brought home from here?" — the puzzle-game diagnosis.
            mountDbg({
                title: 'BOULDER DASH',
                getState: () => {
                    const p = window.__dashTest.probe()
                    const hint = planStep(gs) || 'no route!'
                    return [
                        `cave ${levelIdx + 1} ${meta.name} tick ${p.tick} have ${p.have}/${p.need} score ${p.score}`,
                        `player ${p.player.x},${p.player.y} alive=${p.player.alive} end=${p.end || '-'}`,
                        `grid: slime=${p.slime} bolts=${p.bolts} boulders=${p.boulders} gems=${p.gems} fire=${p.fires}`,
                        `planner prognosis: ${hint}`,
                    ]
                },
                actions: [
                    { label: 'loosen a rock overhead', run: () => { window.__dashTest.crush() } },
                ],
            })
            exposeGame({
                id: 'boulder-dash',
                buttons: ['left', 'right', 'up', 'down', 'a'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    loadLevel(contractSeed % LEVELS.length, true)
                    setMode('play')
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; return }
                    const heldDirs = [[pad.up, 'ArrowUp'], [pad.down, 'ArrowDown'], [pad.left, 'ArrowLeft'], [pad.right, 'ArrowRight']].filter((d) => d[0])
                    if (heldDirs.length && gs.tick - lastMoveTick >= MOVE_STEP) movePlayer(heldDirs[heldDirs.length - 1][1])
                    handleEvents(step(gs).events)
                    trailAndCue()
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: gs.end !== null,
                    seed: contractSeed, level: levelIdx, have: gs.have, win: gs.win,
                    player: { x: gs.player.x, y: gs.player.y, alive: gs.player.alive },
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => structuredClone(gs),
                restore: (s) => { gs = s },
            })
        }

        // #1473: production-safe feedback state, every build. BoulderDash caves are
        // hand-authored grids and the sim states it plainly ("There is no RNG") —
        // zero Math.random in the whole title — so no per-run seed exists:
        // {tick,score,done,gold}.
        exposeFeedbackState(() => ({ tick: gs ? gs.tick : 0, score: gs ? gs.score : 0, done: !!gs && gs.end != null, gold: gs ? gs.have : 0 }))

        return () => {
            unmountDbg()
            unexposeFeedbackState()
            if (import.meta.env.DEV) { delete window.__dashTest; unexposeGame() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            stageRO?.disconnect()
            if (musicOnRef.current) { audioController.stopMusic(); musicOnRef.current = false } // #12310 — the cabinet leaves, the song leaves with it
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [setMode])

    const handleResume = useCallback(() => {
        setPaused(false)
        pausedRef.current = false
    }, [])

    const play = screen === 'play'
    return (
        // #5160 — the stage was viewport-wide, so SideRails (#4688) painted over
        // the cave's outer wall columns and the level-name strip at ≥1200px
        // ("FIRST CUT" shipped as "IRST CUT"). A `fixed` root escapes ancestor
        // padding, so it insets against the published rail width itself; the
        // stage/resize fit (wrap clientWidth) then lands between the boards.
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* #2875: the strip used to span the viewport — the fixed ARCADE
                    button sat on the level name and PAUSE covered the score.
                    The HUD now starts clear of the chrome cluster (ARCADE ends
                    ≈4.25rem; PAUSE+mute end ≈7.75rem) so no button ever lands
                    on HUD text at any aspect ratio. */}
                {/* #5159: the HUD was one wrapping flex line — at laptop widths
                    the cave name folded to three lines into the FEEDBACK pill and
                    the score slid under PAUSE. Now one nowrap dock: every item
                    shrink-0, the two expendable labels hide below sm, and the
                    score keeps ml-auto so it never meets the chrome cluster.
                    #5880: at ≤700px the dock never collapses — EXIT hides under lg
                    and the cave-name suffix ("FIRST CUT") folds away below lg,
                    leaving level-number + clock + bar + gems + score, so the
                    score never meets the EXIT label, the mute icon or PAUSE. */}
                {/* #5159: at >=1200px the shell's SideRails (#4688, 124px woodgrain
                    boards at z-45) ride over the canvas edge; the 5.5rem inset put
                    the cave name under the left board. The right inset (8.25rem)
                    already clears the right one. */}
                <div className="absolute top-2 left-[calc(4.75rem+var(--sal,0px))] sm:left-[calc(5.5rem+var(--sal,0px))] min-[1200px]:left-[8.5rem] right-[calc(7.75rem+var(--sar,0px))] sm:right-[calc(8.25rem+var(--sar,0px))] flex flex-col sm:flex-row sm:flex-nowrap items-stretch sm:items-center gap-1 sm:gap-3 text-amber-50 font-mono text-xs whitespace-nowrap">
                    {/* #9537: below sm the one nowrap dock overflowed its inset box
                        at 390 px — the score landed under the mute glyph and PAUSE.
                        Now two stacked rows (level+clock / gems+score); the groups
                        dissolve with `sm:contents` so sm-and-up is the SAME single
                        row as before, and the insets tighten to the phone chrome. */}
                    <div className="flex flex-nowrap items-center gap-2 sm:contents">
                        <span id="dash-lvl" ref={setHud('lvlNo')} className="shrink-0 font-bold tracking-widest text-sm">1.</span>
                        <span ref={setHud('lvlName')} className="hidden lg:inline shrink-0 font-bold tracking-widest text-sm" />
                        <span className="hidden sm:inline shrink-0 font-bold tracking-widest text-[10px] opacity-80">TIME</span>
                        <div className="w-12 sm:w-28 h-2.5 shrink-0 bg-black/50 rounded overflow-hidden border border-black/50">
                            <div ref={setHud('time')} className="h-full" style={{ background: 'linear-gradient(90deg,#59e05e,#ffd83d,#e23b3b)', width: '100%' }} />
                        </div>
                        {/* #2875: the bar had no label and no number — a newcomer
                            couldn't tell it was a countdown until it ran out. */}
                        <span ref={setHud('timeSec')} className="shrink-0 font-bold tabular-nums -ml-1" />
                    </div>
                    <div className="flex flex-nowrap items-center gap-2 w-full sm:contents">
                        <span className="shrink-0">GEMS <span ref={setHud('gems')} className="font-bold text-cyan-300" /></span>
                        <span ref={setHud('exit')} className="hidden lg:inline shrink-0">EXIT</span>
                        <span className="ml-auto shrink-0 text-lg sm:text-xl font-bold" style={{ textShadow: '0 2px 5px #000' }}>
                            <span ref={setHud('score')}>000000</span>
                        </span>
                    </div>
                </div>
            </div>

            {screen === 'attract' && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-end pb-24 text-center px-6 pointer-events-none">
                    <h1 className="text-4xl sm:text-5xl font-black text-amber-300" style={{ textShadow: '0 4px 0 #7a3b12, 0 10px 24px #000' }}>BOULDER DASH</h1>
                    <AttractMessage className="mt-2 text-amber-100/80" messages={MESSAGES} />
                    <p className="mt-2 text-base font-mono font-bold animate-pulse text-white">{PRESS}</p>
                    {/* #1654 + #1656: the discoverable WATCH line rides the
                        copy stack — flow pb clears the bottom edge (#4561). */}
                    <span className="block mt-2 text-amber-100/60 font-mono text-[11px] tracking-widest">{WATCH_ATTRACT_HINT}</span>
                    {/* #4564 watch-in-flow — the pill rides the copy stack, a
                        flow sibling that cannot cross the copy at any viewport. */}
                    {screen === 'attract' && <AttractWatchButton className="mt-2" />}
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className="text-4xl font-black mb-1">{end.cause}</h2>
                    {/* #12290: the ledger scores the DESCENT — total gems banked
                        along the way, and where the run ended (cave N/10). */}
                    <p className="text-lg mb-1">{end.score} pts · {end.gems} gems{end.last ? ' · EVERY CAVE CRACKED' : ''}</p>
                    <p className="text-sm text-amber-100/80 mb-4">reached {end.caveNo}/{LEVELS.length} {end.cave}</p>
                    <div className="bg-black/50 border border-amber-500/40 rounded-lg p-4 w-80 max-w-full text-sm">
                        <div className="text-cyan-300 font-bold mb-1 tracking-widest">DEEP DIGGERS</div>
                        {board().map((r, i) => (
                            <div key={i} className="flex justify-between gap-2">
                                {/* #12290: a long cave name TRUNCATES — the board
                                    is a fixed plaque, not a wrapping list. */}
                                <span className="truncate min-w-0">{i + 1}. {r.level}</span><span className="shrink-0">{r.gems} gems · {r.score}</span><span className="opacity-60 shrink-0">{r.date}</span>
                            </div>
                        ))}
                    </div>
                    <p className="mt-5 animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'BOULDER DASH')} onResume={handleResume} />}
            {/* #1637 WATCH — the proven digger clears the cave. */}
            {screen === 'play' && watching && <WatchToast className="absolute z-50" />}
            {/* #2875 — the in-play pill covered the start chamber (bottom-left
                sat right on the spawn cells) for the whole run. It now HIDES
                while a human drives: seating is the attract pill, the PAUSE
                overlay's WATCH row (#1656 paths), or Y; the pill reappears
                docked at the fleet chrome convention (4.75rem under PAUSE — #4048:
                the column's PADS pill owns 2.75rem, so the pill docks clear of it)
                as the ◼ TAKE switch while the prover digs. */}
            {screen === 'play' && !paused && watching && (
                <div className="absolute pointer-events-auto z-50" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on />
                </div>
            )}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default DashGame
