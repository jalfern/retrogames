// SPY HUNTER — the arcade shell. Everything drawn at runtime from the pure
// sim in ./sim.js: the road scrolls because the sim says so, every enemy is
// a scripted event from ./script.js, and the attract demo is the autopilot's
// OWN proven run replayed tick for tick through the real step() — the same
// witness huntercheck audits. The renderer's spatial contract is
// `pixel = sim unit` 1:1 on 256x224, which is exactly the transform
// scripts/hunterplay.mjs samples to prove the drawn car sits where the
// physics says it is, after every real keystroke.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import AttractMessage from '../../components/AttractMessage'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop } from '../../utils/gameContract'
import { W, H, PY, ROAD_L, ROAD_R, RIVER_X, CFG, RACKS, makeGame, step, stateHash, isRiver, inBridge, inRiver, scriptFor, rackInert } from './sim.js'
import { STAGES, stageLabel } from './script.js'
import { plan, decide } from './planner.js'
import { PRESS, MESSAGES } from './attract.js'
import { exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'

const SIM_MS = 1000 / 60

let proven = null
const provenRun = () => { if (!proven) proven = plan(); return proven }

// #7352 the attract hook: the proven script stops ON the loop transition
// tick, so a replay alone never shows the deepened road — it books the beat
// and resets to loop 0. A second plan, seeded from the proven run's END
// state with stopAtLoop 3, carries the demo through the beat into the
// deepened rosters — loop 1's and loop 2's saturated river (#7387) included:
// the proof the harness carries, the demo shows. It is built chunk by chunk
// across attract frames (a wall-clock slice, never one freeze — a monolithic
// roll would stall the tab mid-demo). plan() itself is untouched: the
// stepper below is the same decide()/step() loop plan() runs, with plan()'s
// own stop conditions.
const DEEP_BUILD_MS = 4        // wall-clock slice per frame — under the 16 ms budget,
                               // so a fast box cannot run away inside one frame
const DEEP_STOP_AT_LOOP = 3    // #7387: through loop 2's saturated river — the deep
                               // plan covers loops 1 AND 2, stopping on entering 3
const DEEP_MAX_TICKS = 40000   // plan()'s ceiling — a pathological loop cannot spin forever
let deep = null
const deepPlan = () => {
    if (!deep) {
        const seed = structuredClone(provenRun().game)
        // two clones: the builder mutates its own, the seed stays pristine
        // for the demo to splice in at the beat
        deep = { seed, game: structuredClone(seed), script: [], t: 0, done: false, mem: {} }
    }
    return deep
}
// the splice is honest only if the deepened plan actually WON (plan()'s ok,
// with stopAtLoop 3): three full passes deep, never ended
const deepReady = () => {
    const d = deep
    return !!d && d.done && !d.game.end && d.game.loop >= DEEP_STOP_AT_LOOP && d.script.length > 0
}
const tickDeepBuild = () => {
    const d = deepPlan()
    if (d.done) return
    const t0 = performance.now()
    while (!d.done && performance.now() - t0 < DEEP_BUILD_MS) {
        if (d.game.end || d.game.loop >= DEEP_STOP_AT_LOOP || d.t >= DEEP_MAX_TICKS) { d.done = true; break }
        const inp = decide(d.game, d.mem)
        d.script.push(inp)
        step(d.game, inp)
        d.game.events.length = 0
        d.t++
    }
}

// the riff: a climbing chromatic over a driving bass — pastiche of the
// arcade's mood, synthesized here note by note, no audio files anywhere.
const RIFF = [294, 311, 330, 349, 392, 349, 330, 311]
const BASS = [73, 73, 82, 82, 73, 73, 98, 98]

// deterministic 0..1 hash for texture — no Math.random, no per-frame jitter.
const texHash = (x, y) => {
    let h = (x * 374761393 + y * 668265263) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    h ^= h >>> 16
    return (h >>> 0) / 4294967295
}

// dark iridescence for the oil sheen (#4198) — all near-black-era tones, original
const OIL_SHEEN = ['#2c2c50', '#233a5c', '#3d2c55', '#1e4a4a']
// smoke-screen ink (#7242): grey puffs in the same pixel vocabulary as the slicks
const SMOKE = ['#9aa0a6', '#c3c8ce', '#7d838a', '#aeb4ba']
// the factory's pulse (#7242 stage 2): lower and mechanical — the road riff
// stops at the gate, and the press keeps time underneath it
const FAC_BASS = [62, 62, 70, 62, 55, 55, 62, 70]
// the beat's count-up window (#7334): the MISSION COMPLETE tally climbs
// 0 -> booked over these ticks, blips ride the climb, the chord lands on it
const BEAT_COUNT = 120
// the river run (#7242 stage 3): the channel is the road-side river's water,
// widened to the screen — the SAME tones, so one pixel language covers both
// (ART.md: palette coherence). The banks are the verge's earth, dried.
const RIVER_PAL = { base: '#2a5fd0', deep: '#20499c', mid: '#4d7fe0', lite: '#5d8fe8', foam: '#dce8ff' }
const BANK = { soil: '#2a3a1e', patch: '#3a4a28', mud: '#4a5a30', reed: '#1f9e3a', reedDark: '#188a30' }

const SpyHunterGame = () => {
    const stageRef = useRef(null)
    const rootRef = useRef(null)
    const hudBoxRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the prover drives the stage
    const watchingRef = useRef(false)
    const pendingRkRef = useRef(null)   // HUD chip tap -> absolute rack select, consumed by the next sim tick
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('spyhunter.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.spyStage = '1'
        canvas.width = W; canvas.height = H
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = makeGame(0)
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, demoSeg = 0, toast = 0, toastMsg = '', shake = 0
        let dryAt = null           // #11023: the rack's last dry refusal, on the world clock
        let watchMem = {}           // #7387: the WATCH autopilot's lane commitment
        let shipAt = -999          // the chute's last ship, on the world clock
        let launchAt = -999        // the car became a boat, on the world clock (#7242 stage 3)
        let fanfareAt = -999       // the MISSION COMPLETE beat's fanfare, on the world clock (#7242 stage 4)
        let fanfareNote = 0
        // the beat's tally climb (#7334): the booked score the count-up lands
        // on, the blips fired so far, and where the sting's cadence stands
        let beatScore = 0
        let beatBlip = 0
        let beatCadence = 0
        let demoReady = false
        const keys = { l: false, r: false, f: false, m: false, mEdge: false, wEdge: 0 }
        const evLog = []
        const parts = []
        // verge vegetation (#5980): a seeded field, not a wallpaper column —
        // per-instance silhouette (palm / bush / tuft), tone and spacing jitter.
        // Integer rects and texHash only: deterministic, no Math.random.
        const veg = []
        for (let i = 0; i < 16; i++) {
            const r = (n) => texHash(i * 13 + n, i * 7 + n * 3)
            veg.push({
                x: 4 + Math.floor(r(1) * (ROAD_L - 12)),
                y: (i * 17 + Math.floor(r(2) * 11)) % H,
                kind: Math.floor(r(3) * 3),
                tone: Math.floor(r(4) * 2),
                tall: r(5) < 0.4,
            })
        }
        // tonal patches: the field changes tone across its width (three greens)
        const PATCH = ['#186623', '#217c2f', '#166020']
        const patches = []
        for (let i = 0; i < 9; i++) {
            patches.push({
                x: Math.floor(texHash(i + 41, 7) * (ROAD_L - 18)),
                y: Math.floor(texHash(i + 17, 91) * H),
                w: 9 + Math.floor(texHash(i + 3, 55) * 13),
                h: 5 + Math.floor(texHash(i + 29, 13) * 8),
                t: i % 3,
            })
        }
        // asphalt patchwork (#10586): the road's mid-scale tone, in the verge's
        // language — seeded resurfaced slabs in the charcoal family, scrolling
        // with the world. Raised one step and spread across the poured zones'
        // two charcoal tones (#12005 gap 1) so a slab reads against either zone;
        // the 1px bottom seam and right catch carry the edge on top.
        const RPATCH = ['#50505a', '#45454e', '#3a3a43']
        const rpatches = []
        for (let i = 0; i < 8; i++) {
            rpatches.push({
                x: ROAD_L + 6 + Math.floor(texHash(i + 61, 3) * (ROAD_R - ROAD_L - 46)),
                y: Math.floor(texHash(i + 23, 47) * H),
                w: 18 + Math.floor(texHash(i + 5, 71) * 17),
                h: 10 + Math.floor(texHash(i + 37, 19) * 11),
                t: i % 3,
            })
        }

        const say = (m) => { toastMsg = m; toast = 120 }
        const burst = (cx, cy, n, col) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2, sp = 0.6 + (i % 3) * 0.8
                parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, col })
            }
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 220) evLog.splice(0, evLog.length - 220)
            for (const e of evts) {
                if (e.type === 'kill') { audioController.playNoise(0.08, 0.06); burst(e.x ?? 112, e.y ?? 100, 10, e.kind === 'bonus' ? '#5df75d' : '#ffb347'); shake = 4 }
                else if (e.type === 'fire') audioController.playTone(720, 0.03, 'square', 0.025)
                else if (e.type === 'missile') audioController.playSweep(240, 900, 0.4, 'sawtooth', 0.06)
                else if (e.type === 'rackdry') { dryAt = { kind: e.kind, tick: gs.tick }; audioController.playTone(150, 0.08, 'square', 0.05) }
                else if (e.type === 'spin') { say('OIL! SPINNING!'); audioController.playSweep(500, 120, 0.6, 'sawtooth', 0.08); shake = 5 }
                else if (e.type === 'push') { shake = 3 }
                else if (e.type === 'cratedrop') say('CRATE AWAY — CATCH IT!')
                else if (e.type === 'crate') {
                    audioController.playSweep(660, 1320, 0.25, 'square', 0.08)
                    say(e.kind === 'missile' ? 'MISSILES +3' : e.kind === 'gun' ? 'MACHINE GUN UPGRADE!' : e.kind === 'smoke' ? 'SMOKE +2' : e.kind === 'oil' ? 'OIL +2' : 'REPAIRED')
                } else if (e.type === 'overheat') say('GUN OVERHEAT!')
                else if (e.type === 'rack') audioController.playTone(420 + e.rack * 120, 0.05, 'square', 0.04)
                else if (e.type === 'smoke') { say('SMOKE OUT!'); audioController.playNoise(0.3, 0.05) }
                else if (e.type === 'smoked') audioController.playTone(170, 0.04, 'square', 0.03)
                else if (e.type === 'oilpop') { say('OIL AWAY — THEY SPIN!'); audioController.playSweep(300, 110, 0.25, 'sawtooth', 0.06) }
                else if (e.type === 'ospin') { say(`${(e.kind || 'CAR').toUpperCase()} SPINS!`); audioController.playSweep(520, 130, 0.4, 'sawtooth', 0.06); shake = 4 }
                else if (e.type === 'pit') { shake = 4 }   // the interceptor is pitting you — the shove is the feedback
                else if (e.type === 'death') { audioController.playNoise(0.25, 0.09); burst(112, PY, 16, '#ff6d3a'); shake = 8 }
                else if (e.type === 'stageclear') {
                    const fac = STAGES[e.stage] && STAGES[e.stage].kind === 'factory'
                    const riv = STAGES[e.stage] && STAGES[e.stage].kind === 'river'
                    // the river's clear is no longer the end of the run — the
                    // beat follows it and the mission loops (#7242 stage 4)
                    say(riv ? 'FAR BANK REACHED!' : fac ? 'INTERMISSION COMPLETE!' : `${stageLabel(e.stage)} CLEAR!`)
                    audioController.playSweep(392, 1568, 0.5, 'square', 0.08)
                }
                // the full loop (#7242 stage 4): the beat IS the achievement
                // moment — the board books here (not on a terminal win, which
                // no longer exists), and the fanfare carries it. The banner
                // (syncHud) does the talking; the attract replay stays silent.
                else if (e.type === 'missioncomplete') {
                    fanfareAt = gs.tick
                    fanfareNote = 0
                    beatScore = e.score   // the tally's target (#7334) — the score the beat booked
                    beatBlip = 0
                    beatCadence = 0
                    if (screenRef.current === 'play') {
                        localStorage.setItem('spyhunter.board', JSON.stringify([...board(), { score: e.score, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
                    }
                }
                else if (e.type === 'bonusstart') say('BONUS CAR — SHOOT IT!')
                else if (e.type === 'stage') say(e.loop > 0 ? `LOOP ${e.loop + 1} — ${stageLabel(gs.stage)}` : stageLabel(gs.stage))
                // the factory line (#7242 stage 2): a new weapon indexes onto
                // the conveyor, and a shipped one is the enemy's — not yours
                else if (e.type === 'facspawn') audioController.playTone(160, 0.04, 'square', 0.025)
                else if (e.type === 'ship') { say('A WEAPON SHIPPED!'); audioController.playSweep(220, 90, 0.35, 'sawtooth', 0.06); shake = 4; shipAt = gs.tick }
                else if (e.type === 'rumble') audioController.playNoise(0.02, 0.02)
                // intermission two (#7242 stage 3): a span falls, and the
                // launch is never silent — the scene swap is booked
                else if (e.type === 'collapse') { audioController.playNoise(0.14, 0.04); shake = 3 }
                else if (e.type === 'launch') {
                    say('BOAT MODE — REACH THE FAR BANK')
                    audioController.playSweep(180, 720, 0.5, 'sawtooth', 0.07)
                    shake = 5
                    launchAt = gs.tick
                }
                else if (e.type === 'respawn') audioController.playTone(520, 0.12, 'square', 0.05)
            }
        }

        const finish = (win) => {
            const sc = gs.score
            setEnd({ win, score: sc })
            if (win) localStorage.setItem('spyhunter.board', JSON.stringify([...board(), { score: sc, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            setMode('over')
        }

        const doSim = (inp) => {
            step(gs, inp)
            handleEvents(gs.events.splice(0))
            if (gs.end) finish(gs.end === 'win')
        }

        const tickDemo = () => {
            if (!demoReady) return
            // the run ended under us (DEV hooks, or a takeover that bled in):
            // the cycle starts over
            if (gs.end) { gs = makeGame(0); demoSeg = 0; demoAt = 0; launchAt = -999 }
            if (demoSeg === 0 && demoAt >= provenRun().script.length) {
                // #7352 the attract hook: the proven script ends on the loop
                // transition tick. Carry the proven end-state into the
                // deepened road when it is planned — the demo shows the
                // loop >= 1 roster instead of resetting — else restart.
                if (deepReady()) { gs = structuredClone(deepPlan().seed); demoSeg = 1; demoAt = 0; launchAt = -999 }
                else { gs = makeGame(0); demoAt = 0; launchAt = -999 }
            }
            if (demoSeg === 1 && demoAt >= deepPlan().script.length) { gs = makeGame(0); demoSeg = 0; demoAt = 0; launchAt = -999 }
            const script = demoSeg === 0 ? provenRun().script : deepPlan().script
            doSim(script[demoAt++])
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            // #1637 WATCH: the lane-modelling prover drives your car — the same
            // decide() huntercheck grades, reading live traffic every tick.
            if (watchingRef.current) doSim(decide(gs, watchMem))
            else doSim({ l: keys.l, r: keys.r, f: keys.f, m: keys.mEdge, w: keys.wEdge, rk: pendingRkRef.current })
            keys.mEdge = false
            keys.wEdge = 0
            pendingRkRef.current = null
        }

        // music: 8th-note riff on the sim clock, only while driving — and in
        // the factory, the lower mechanical pulse (#7242 stage 2)
        let noteAt = 0
        const music = () => {
            if (screenRef.current !== 'play' || pausedRef.current || gs.end || gs.player.dead) return
            // the beat (#7242 stage 4): the fanfare carries the moment and
            // the riff rests — four rising notes on the sim clock, one per 15
            // ticks, so pause freezes them mid-phrase
            if (gs.phase === 'mission') {
                const t = gs.tick - fanfareAt
                if (fanfareNote < 4 && t >= fanfareNote * 15) {
                    audioController.playTone([523, 659, 784, 1047][fanfareNote], 0.24, 'square', 0.06)
                    fanfareNote++
                }
                // the tally's climb carries blips (#7334): a short tick per
                // step while the number rises, pitch climbing with it — on the
                // sim clock like the rest, so pause freezes the phrase mid-climb
                if (t >= 18 && t < BEAT_COUNT && beatBlip < 17 && t >= 18 + beatBlip * 6) {
                    audioController.playTone(700 + 600 * (t / BEAT_COUNT), 0.045, 'square', 0.03)
                    beatBlip++
                }
                // the landing (#7334): a chord stab as the tally lands, then a
                // quiet two-note tease so the drift reads as a breath before
                // the loop, not dead air
                if (t >= BEAT_COUNT && beatCadence === 0) {
                    audioController.playTone(1047, 0.3, 'square', 0.05)
                    audioController.playTone(1319, 0.3, 'square', 0.04)
                    audioController.playTone(1568, 0.32, 'square', 0.035)
                    audioController.playTone(262, 0.35, 'triangle', 0.05)
                    beatCadence = 1
                } else if (t >= 240 && beatCadence === 1) {
                    audioController.playTone(392, 0.12, 'square', 0.028)
                    beatCadence = 2
                } else if (t >= 252 && beatCadence === 2) {
                    audioController.playTone(523, 0.16, 'square', 0.028)
                    beatCadence = 3
                }
                return
            }
            if (gs.tick - noteAt < 14) return
            noteAt = gs.tick
            const i = Math.floor(gs.tick / 14) % 8
            if (STAGES[gs.stage].kind === 'factory') {
                audioController.playTone(FAC_BASS[i], 0.15, 'square', 0.04)
                if (gs.tick % 28 < 14) audioController.playNoise(0.02, 0.012)
            } else {
                audioController.playTone(RIFF[i], 0.11, 'square', 0.035)
                audioController.playTone(BASS[i], 0.16, 'triangle', 0.05)
                // the river run carries a water shimmer under the riff
                // (#7242 stage 3) — quiet, on the world clock, boat act only
                if (isRiver(gs) && !inBridge(gs) && gs.tick % 28 < 14) audioController.playNoise(0.025, 0.01)
            }
        }

        // ---------------------------------------------------------------- paint ----
        const drawCar = (x, y, col, dark, wide = 0) => {
            ctx.fillStyle = col
            ctx.fillRect(x - 7 - wide, y - 13, 14 + wide * 2, 26)
            ctx.fillStyle = dark
            ctx.fillRect(x - 5 - wide, y - 9, 10 + wide * 2, 6)
            ctx.fillRect(x - 5 - wide, y + 4, 10 + wide * 2, 5)
            ctx.fillStyle = '#111'
            ctx.fillRect(x - 8 - wide, y - 11, 2, 6); ctx.fillRect(x + 6 + wide, y - 11, 2, 6)
            ctx.fillRect(x - 8 - wide, y + 6, 2, 6); ctx.fillRect(x + 6 + wide, y + 6, 2, 6)
        }
        // Traffic silhouettes (#9479 gap 1): the road's civilian cars are
        // three shapes in the same paint language — sedan (drawCar), wagon
        // (longer greenhouse + roof rack), van (taller box, flat bulkhead).
        // Purely visual: one collision box for all, so the dodge rules never
        // move. Chosen from the entity id (state-serialized → replays and the
        // autopilot see the same shape forever).
        const drawWagon = (x, y, col, dark) => {
            ctx.fillStyle = col
            ctx.fillRect(x - 7, y - 14, 14, 28)
            ctx.fillStyle = dark
            ctx.fillRect(x - 5, y - 11, 10, 12)     // long greenhouse
            ctx.fillRect(x - 5, y + 6, 10, 4)       // rear window
            ctx.fillStyle = '#c9c9c9'
            ctx.fillRect(x - 4, y - 14, 8, 2)       // roof rack
            ctx.fillStyle = '#111'
            ctx.fillRect(x - 8, y - 12, 2, 6); ctx.fillRect(x + 6, y - 12, 2, 6)
            ctx.fillRect(x - 8, y + 7, 2, 6); ctx.fillRect(x + 6, y + 7, 2, 6)
        }
        const drawVan = (x, y, col, dark) => {
            ctx.fillStyle = col
            ctx.fillRect(x - 7, y - 16, 14, 30)     // taller box, flat bulkhead
            ctx.fillStyle = dark
            ctx.fillRect(x - 5, y - 14, 10, 6)      // bulkhead glass
            ctx.fillRect(x - 5, y - 4, 10, 10)      // cargo-side window band
            ctx.fillStyle = '#111'
            ctx.fillRect(x - 8, y - 13, 2, 6); ctx.fillRect(x + 6, y - 13, 2, 6)
            ctx.fillRect(x - 8, y + 8, 2, 6); ctx.fillRect(x + 6, y + 8, 2, 6)
        }
        // Player car: assembled like the traffic cars — wheels on the sills,
        // glass bands, lights ON the body. The old version floated the
        // headlight/blink row one px above the roof and left the middle a
        // blank slab with a red stain (#5545). Gun pods ride the sills:
        // dark nubs stowed, bright with a muzzle line when gunUp.
        const drawPlayer = (x, y, tk) => {
            ctx.fillStyle = '#f2f2ff'
            ctx.fillRect(x - 7, y - 13, 14, 26)
            // Wheels — four black nubs on the sills (traffic-car language)
            ctx.fillStyle = '#101018'
            ctx.fillRect(x - 9, y - 11, 2, 6); ctx.fillRect(x + 7, y - 11, 2, 6)
            ctx.fillRect(x - 9, y + 5, 2, 6); ctx.fillRect(x + 7, y + 5, 2, 6)
            // Gun pods on the sills — stowed dark, raised bright + muzzle line
            ctx.fillStyle = gs.gunUp ? '#9aa0a8' : '#5a5f66'
            ctx.fillRect(x - 12, y - 4, 3, 8); ctx.fillRect(x + 9, y - 4, 3, 8)
            if (gs.gunUp) {
                ctx.fillStyle = '#ffd23f'
                ctx.fillRect(x - 11, y - 7, 1, 3); ctx.fillRect(x + 10, y - 7, 1, 3)
            }
            // Windshield + rear glass bands
            ctx.fillStyle = '#2a2a6a'
            ctx.fillRect(x - 5, y - 8, 10, 3); ctx.fillRect(x - 5, y + 6, 10, 3)
            // Open cockpit: dark slot, red jacket, yellow helmet (nose = up)
            ctx.fillStyle = '#1a1a2e'
            ctx.fillRect(x - 4, y - 4, 8, 9)
            ctx.fillStyle = '#c22'
            ctx.fillRect(x - 3, y - 1, 6, 5)
            ctx.fillStyle = '#ffd23f'
            ctx.fillRect(x - 2, y - 3, 4, 2)
            // Hood seam + trunk shading: front/rear separation, same palette
            ctx.fillStyle = '#c8c8d8'
            ctx.fillRect(x - 6, y - 9, 12, 1)
            ctx.fillStyle = '#dcdcec'
            ctx.fillRect(x - 6, y + 10, 12, 2)
            // Headlights + taillights ON the body corners (no floating row)
            ctx.fillStyle = '#ffd23f'
            ctx.fillRect(x - 6, y - 13, 2, 2); ctx.fillRect(x + 4, y - 13, 2, 2)
            ctx.fillStyle = '#e33'
            ctx.fillRect(x - 6, y + 11, 2, 2); ctx.fillRect(x + 4, y + 11, 2, 2)
            // Blinker: fender lamp flush with the body side, not above the roof
            if (tk % 6 < 3 && gs.tick % 4 < 2) { ctx.fillStyle = '#5df'; ctx.fillRect(x - 9, y - 13, 2, 3) }
        }

        const paintRoad = (scr) => {
            // grass
            ctx.fillStyle = '#1c7129'
            ctx.fillRect(0, 0, ROAD_L, H)
            ctx.fillStyle = '#186623'
            ctx.fillRect(ROAD_R, 0, W - ROAD_R, H)
            // verge tonal patches (#5980) — ground cover, scrolls with the world
            for (const p of patches) {
                const py = (p.y + scr) % (H + 24) - 12
                ctx.fillStyle = PATCH[p.t]
                ctx.fillRect(p.x, py, p.w, p.h)
            }
            // river: one blue family in three tonal steps, shore to far channel
            // (#9479 gap #1) — the same 2-3 tone language the road got in #9404,
            // plus a dark waterline seam so the band stops hard-cutting into the
            // rumble curb. Integer rects only, matching the 1:1 pixel contract.
            ctx.fillStyle = '#2a5fd0'
            ctx.fillRect(ROAD_R + 6, 0, W - ROAD_R - 6, H)
            ctx.fillStyle = '#2352b4'
            ctx.fillRect(ROAD_R + 40, 0, W - ROAD_R - 40, H)
            ctx.fillStyle = '#3169da'
            ctx.fillRect(ROAD_R + 6, 0, 10, H)
            ctx.fillStyle = '#173a80'
            ctx.fillRect(ROAD_R + 6, 0, 2, H)
            // road: charcoal family (#9404 gap #1) — the arcade road is dark
            // asphalt with white markings; the old #6b family read sun-bleached
            // and the pale dashes vanished at play scale. Shoulders get a darker
            // apron and rumble curbs on BOTH banks, so the road edge reads on
            // the grass side too.
            ctx.fillStyle = '#45454e'
            ctx.fillRect(ROAD_L, 0, ROAD_R - ROAD_L, H)
            ctx.fillStyle = '#383840'
            ctx.fillRect(ROAD_L, 0, 3, H)
            ctx.fillRect(ROAD_R - 3, 0, 3, H)
            // poured zones (#12005 gap 1): the road's large-scale tone. Full-width
            // stretches alternate two charcoal steps (a ~12-value spread off the
            // base), each meeting the next at a 1px dark seam with a light catch
            // below it — the surface gets a tonal hierarchy instead of reading as
            // one flat slab. Rows are a fixed 44px with the scroll offset kept
            // inside the row, so they tile cleanly at any scr; the tone is seeded
            // per world row, so a zone keeps its identity as it scrolls past.
            // Integer rects, same pixel contract as everything here.
            const rowOff = ((scr % 44) + 44) % 44
            const firstRow = Math.floor((scr - rowOff) / 44)
            for (let k = 0; k * 44 - rowOff < H + 44; k++) {
                const ry = k * 44 - rowOff
                const light = texHash(firstRow + k, 83) < 0.5
                // charcoal family widened to a ~18-value spread (#13017): the
                // old ~12 spread left the zones invisible once the continuous
                // seams were broken up, and the road read as one flat field.
                // #13017: the widened step alone carries the zone read — the old
                // 1px dark seam + light catch under it were the horizontal scan
                // lines of the tile grid (pixel probe: rows every 44px sat 10-15
                // luma under their neighbourhood). A poured patch meets its
                // neighbour as a tone step, not a ruled line.
                ctx.fillStyle = light ? '#4d4d56' : '#3b3b44'
                ctx.fillRect(ROAD_L, ry, ROAD_R - ROAD_L, 44)
            }
            // curb-edge shading (#10586): the asphalt falls away from the
            // curbs — a deepest 1px inner rim on each apron, so the road edge
            // reads as depth instead of a stripe butting the rumble strip.
            ctx.fillStyle = '#2f2f38'
            ctx.fillRect(ROAD_L + 3, 0, 1, H)
            ctx.fillRect(ROAD_R - 4, 0, 1, H)
            // asphalt patchwork (#10586): the seeded slabs, each with a 1px
            // darker bottom seam and a lighter right catch — poured, not printed.
            for (const p of rpatches) {
                const py = (p.y + scr) % (H + 24) - 12
                ctx.fillStyle = RPATCH[p.t]
                ctx.fillRect(p.x, py, p.w, p.h)
                ctx.fillStyle = '#34343d'
                ctx.fillRect(p.x, py + p.h, p.w, 1)
                ctx.fillStyle = '#3a3a43'
                ctx.fillRect(p.x + p.w, py, 1, p.h)
            }
            // dithered grain: light + dark hash passes at 2px pitch give the
            // asphalt tooth instead of flat fill (scrolls with the world)
            ctx.fillStyle = '#505059'
            for (let y = 0; y < H; y += 2) {
                for (let x = ROAD_L + 3; x < ROAD_R - 3; x += 2) {
                    if (texHash(x, y + 31) < 0.13) ctx.fillRect(x, (y + scr) % H, 1, 1)
                }
            }
            ctx.fillStyle = '#3a3a43'
            for (let y = 1; y < H; y += 2) {
                for (let x = ROAD_L + 4; x < ROAD_R - 3; x += 2) {
                    if (texHash(x + 13, y + 55) < 0.11) ctx.fillRect(x, (y + scr) % H, 1, 1)
                }
            }
            // edge lines + rumble curbs on both banks
            ctx.fillStyle = '#e8e8e8'
            ctx.fillRect(ROAD_L - 3, 0, 3, H); ctx.fillRect(ROAD_R, 0, 3, H)
            ctx.fillStyle = '#c33'
            for (let y = -20; y < H + 20; y += 16) {
                const ly = (y + scr) % (H + 20)
                ctx.fillRect(ROAD_L - 6, ly, 3, 8)
                ctx.fillRect(ROAD_R + 3, ly, 3, 8)
            }
            ctx.fillStyle = '#e8e8e8'
            for (let y = -20; y < H + 20; y += 24) {
                const ly = (y + scr % 24)
                ctx.fillRect(ROAD_L + 57, ly, 2, 10); ctx.fillRect(ROAD_L + 114, ly, 2, 10)
            }
            // === texture pass (gap #1): deterministic speckle + tonal steps —
            // grass, road and river all get a 2-3 tone treatment instead of flat fills.
            // rect ink is integer-only, matching the 1:1 pixel contract.
            ctx.fillStyle = '#2a8f38'
            for (let y = 0; y < H; y += 3) {
                for (let x = 1; x < ROAD_L; x += 3) {
                    if (texHash(x, y) < 0.28) ctx.fillRect(x, (y + scr) % H, 1, 1)
                }
            }
            ctx.fillStyle = '#0f5c1e'
            for (let y = 1; y < H; y += 4) {
                for (let x = ROAD_R; x < ROAD_R + 6; x += 2) {
                    if (texHash(x + 97, y) < 0.3) ctx.fillRect(x, (y + scr) % H, 1, 1)
                }
            }
            // slab joints: horizontal seams that stop short of the lane dashes
            // (staggered by hash) with a vertical joint tick each — poured
            // slabs, not scanlines
            ctx.fillStyle = '#34343d'
            for (let y = -20; y < H + 20; y += 44) {
                const ly = (y + scr) % (H + 20) - 10
                // short broken joints, not long runs: the long horizontal seams
                // were half of the grid that made the field read as tile.
                for (let j = 0; j < 4; j++) {
                    const jw = 5 + Math.floor(texHash(5 + j, Math.floor(y)) * 8)
                    const jx = ROAD_L + 10 + j * 40 + Math.floor(texHash(21 + j, Math.floor(y)) * 26)
                    ctx.fillRect(jx, ly, jw, 1)
                    ctx.fillRect(jx + jw, ly + 1, 1, 3)
                }
            }
            // wheel polish: two near-continuous tracks per lane a shade darker,
            // each with a 1px lighter shoulder — the polished bands cars leave.
            // 18px dashes on a 20px pitch (#10586): long enough to read as a
            // track at play scale, the old 12-on-24 read as scattered ticks.
            for (const lc of [ROAD_L + 30, ROAD_L + 86, ROAD_L + 143]) {
                for (const off of [-11, 11]) {
                    const tx = lc + off
                    for (let y = -24; y < H + 24; y += 20) {
                        const ly = (y + scr) % (H + 20) - 10
                        // #13017: worn polish, not a lane line. The pixel probe
                        // showed these six columns 12-17 luma under their
                        // neighbourhood at 90% dash coverage — with the lighter
                        // shoulder they ruled the road into a vertical grid.
                        // Now: one neutral mid step (between the two zone tones,
                        // so it reads on either), hash-dropped dashes of varied
                        // length, no shoulder.
                        if (texHash(tx, Math.floor(y)) < 0.35) continue
                        const dashH = 8 + Math.floor(texHash(tx + 7, Math.floor(y)) * 9)
                        ctx.fillStyle = '#44444d'
                        ctx.fillRect(tx, ly, 2, dashH)
                    }
                }
            }
            // cracks (#13017): one seeded walk per world row plus an occasional
            // branch — the aging tell poured asphalt carries, and another break
            // in whatever grid the seams and joints still imply.
            ctx.fillStyle = '#2c2c34'
            for (let k = 0; k * 44 - rowOff < H + 44; k++) {
                const row = firstRow + k
                const ry = k * 44 - rowOff
                let cx = ROAD_L + 12 + Math.floor(texHash(row, 211) * (ROAD_R - ROAD_L - 24))
                let cy = ry + 4 + Math.floor(texHash(row, 213) * 28)
                const len = 6 + Math.floor(texHash(row, 217) * 8)
                for (let s = 0; s < len; s++) {
                    ctx.fillRect(cx, cy, 1, 1)
                    cx += texHash(row, 221 + s) < 0.5 ? -1 : 1
                    cy += 1
                }
                if (texHash(row, 229) < 0.35) {
                    const bx = cx
                    const by = ry + 2 + Math.floor(texHash(row, 231) * 24)
                    const blen = 3 + Math.floor(texHash(row, 233) * 5)
                    for (let s = 0; s < blen; s++) ctx.fillRect(bx + s, by + (s >> 1), 1, 1)
                }
            }
            // repair patches: darker resurfaced rects with a 1px rim, hashed
            // onto the road and scrolling with it
            for (let i = 0; i < 4; i++) {
                const pw = 10 + Math.floor(texHash(i + 3, 55) * 12)
                const ph = 6 + Math.floor(texHash(i + 29, 13) * 7)
                const px = ROAD_L + 8 + Math.floor(texHash(i + 41, 7) * (ROAD_R - ROAD_L - 16 - pw))
                const wy = (Math.floor(texHash(i + 17, 91) * H) + scr) % (H + 16) - 8
                ctx.fillStyle = '#3d3d46'
                ctx.fillRect(px, wy, pw, ph)
                ctx.fillStyle = '#31313a'
                ctx.fillRect(px, wy, pw, 1)
                ctx.fillRect(px, wy + ph - 1, pw, 1)
                ctx.fillRect(px, wy, 1, ph)
                ctx.fillRect(px + pw - 1, wy, 1, ph)
            }
            // river ripples (#9479 gap #1): two deterministic layers scrolling at
            // different rates — slow wide dark seams + fast narrow light caps, on
            // different row pitches (4 vs 6) so they drift in and out of phase
            // instead of gridding. Sparse foam glints ride the fast layer.
            // texHash only, every rect integer, 1:1 pixel contract.
            for (let y = 0; y < H; y += 4) {
                const wy = Math.floor((y + scr * 0.55) % (H + 16)) - 8
                if (wy < 0 || wy >= H) continue
                if (texHash(11, y) < 0.85) {
                    const rw = 12 + Math.floor(texHash(13, y) * 11)
                    const rx = ROAD_R + 9 + Math.floor(texHash(17, y) * (W - ROAD_R - 11 - rw))
                    ctx.fillStyle = '#1d4694'
                    ctx.fillRect(rx, wy, rw, 1)
                }
            }
            for (let y = 2; y < H; y += 6) {
                const wy = Math.floor((y + scr * 1.15) % (H + 16)) - 8
                if (wy < 0 || wy >= H) continue
                if (texHash(19, y) < 0.6) {
                    const cw = 5 + Math.floor(texHash(23, y) * 7)
                    const cx = ROAD_R + 9 + Math.floor(texHash(29, y) * (W - ROAD_R - 11 - cw))
                    ctx.fillStyle = '#5d8fe8'
                    ctx.fillRect(cx, wy, cw, 1)
                    if (texHash(31, y) < 0.1 && wy > 0) {
                        ctx.fillStyle = '#cfe0ff'
                        ctx.fillRect(cx + Math.floor(cw / 2), wy - 1, 1, 1)
                    }
                }
            }
            // palms
            for (const v of veg) {
                const ty = (v.y + scr) % (H + 24) - 12
                const trunk = v.tone ? '#0e4d18' : '#123f10'
                const leaf = v.tone ? '#188a30' : '#1f9e3a'
                if (v.kind === 0) {
                    // palm: trunk height varies per instance, two frond tiers
                    ctx.fillStyle = trunk
                    ctx.fillRect(v.x - 1, ty, 3, v.tall ? 13 : 10)
                    ctx.fillStyle = leaf
                    ctx.fillRect(v.x - 5, ty - 3, 11, 4)
                    ctx.fillRect(v.x - 3, ty - 6, 7, 4)
                } else if (v.kind === 1) {
                    // bush: wider two-blob crown on a short stem
                    ctx.fillStyle = trunk
                    ctx.fillRect(v.x - 1, ty + 3, 3, 4)
                    ctx.fillStyle = leaf
                    ctx.fillRect(v.x - 5, ty - 1, 11, 5)
                    ctx.fillRect(v.x - 3, ty - 4, 7, 4)
                } else {
                    // grass tuft: three blades
                    ctx.fillStyle = leaf
                    ctx.fillRect(v.x, ty, 1, 4)
                    ctx.fillRect(v.x + 2, ty - 2, 1, 6)
                    ctx.fillRect(v.x + 4, ty, 1, 4)
                }
            }
        }

        // ------------------------------------------------------- the factory ----
        // #7242 stage 2 — the weapons factory intermission, drawn in the same
        // pixel language as the road: integer rects, texHash texture, lamps
        // and pistons on the WORLD clock (pause freezes them mid-stride).
        // No ellipses, no gradients, nothing anti-aliased (#6671 law).
        const FAC = { lite: '#9aa0a8', mid: '#6a7078', dark: '#4a5058', red: '#d33', warn: '#ffd23f' }
        // A weapon in build: parts -> frame -> finished, by line position.
        // Damage chips dark notches into the silhouette and sparks on the
        // world clock while it bleeds armor — the hp is visible, not hidden.
        const drawFactoryItem = (it) => {
            const x = Math.round(it.x), y = it.y, b = it.build
            const chips = it.maxHp - it.hp
            ctx.fillStyle = '#22222c'
            ctx.fillRect(x - 12, y + 9, 24, 3)              // the cradle on the rail
            if (b <= 0.2) {
                // raw parts — the weapon is not a weapon yet
                ctx.fillStyle = FAC.dark
                ctx.fillRect(x - 7, y + 3, 6, 5)
                ctx.fillRect(x + 1, y + 1, 5, 7)
                ctx.fillStyle = FAC.mid
                ctx.fillRect(x - 3, y + 6, 7, 2)
                ctx.fillStyle = FAC.lite
                ctx.fillRect(x - 1, y - 1, 3, 3)
            } else if (it.type === 'rocket') {
                ctx.fillStyle = FAC.mid
                ctx.fillRect(x - 10, y - 3, 20, 6)          // the tube
                if (b > 0.45) {
                    ctx.fillStyle = FAC.red
                    ctx.fillRect(x - 4, y - 3, 3, 6)        // warning bands
                    ctx.fillRect(x + 2, y - 3, 3, 6)
                }
                if (b > 0.7) {
                    ctx.fillStyle = FAC.lite
                    ctx.fillRect(x - 10, y - 3, 14, 2)
                    ctx.fillStyle = '#ff5d5d'
                    ctx.fillRect(x + 10, y - 2, 4, 4)       // the nose
                    ctx.fillStyle = FAC.dark
                    ctx.fillRect(x - 13, y - 6, 3, 12)      // tail fins
                }
            } else if (it.type === 'tank') {
                ctx.fillStyle = FAC.dark
                ctx.fillRect(x - 13, y + 4, 26, 5)          // tread bed
                if (b > 0.4) {
                    ctx.fillStyle = FAC.mid
                    ctx.fillRect(x - 11, y - 2, 22, 6)      // hull
                }
                if (b > 0.6) {
                    ctx.fillStyle = FAC.lite
                    ctx.fillRect(x - 5, y - 7, 10, 5)       // turret
                    ctx.fillStyle = FAC.dark
                    ctx.fillRect(x + 5, y - 6, 9, 2)        // barrel
                }
                if (b > 0.85) {
                    ctx.fillStyle = FAC.red
                    ctx.fillRect(x - 11, y - 2, 2, 2)       // unit mark
                    ctx.fillStyle = '#2c3138'
                    for (let i = 0; i < 5; i++) ctx.fillRect(x - 12 + i * 5 + (gs.tick % 6 < 3 ? 1 : 0), y + 5, 3, 3)
                }
            } else if (it.type === 'chopper') {
                ctx.fillStyle = FAC.mid
                ctx.fillRect(x - 8, y - 4, 14, 8)           // fuselage
                ctx.fillStyle = FAC.dark
                ctx.fillRect(x + 6, y - 2, 8, 3)            // tail boom
                ctx.fillRect(x + 12, y - 6, 2, 6)           // tail fin
                if (b > 0.45) {
                    ctx.fillStyle = '#2a2a6a'
                    ctx.fillRect(x - 6, y - 3, 5, 3)        // canopy glass
                    ctx.fillStyle = FAC.dark
                    ctx.fillRect(x - 9, y + 4, 16, 2)       // skids
                }
                if (b > 0.7) {
                    // the rotor turns on the world clock — it is ALIVE on the line
                    ctx.fillStyle = gs.tick % 4 < 2 ? '#e8e8e8' : '#5a5f66'
                    ctx.fillRect(x - 14, y - 8, 26, 2)
                    ctx.fillStyle = FAC.dark
                    ctx.fillRect(x - 1, y - 8, 2, 4)
                }
            } else {
                // speedboat: hull -> sheer line -> cabin
                ctx.fillStyle = FAC.mid
                ctx.fillRect(x - 12, y + 1, 24, 6)
                if (b > 0.45) {
                    ctx.fillStyle = FAC.lite
                    ctx.fillRect(x - 12, y + 1, 24, 2)
                    ctx.fillStyle = FAC.dark
                    ctx.fillRect(x - 12, y + 5, 24, 2)
                }
                if (b > 0.7) {
                    ctx.fillStyle = FAC.mid
                    ctx.fillRect(x - 4, y - 5, 9, 6)        // cabin
                    ctx.fillStyle = '#2a2a6a'
                    ctx.fillRect(x - 2, y - 4, 5, 3)        // glass
                    ctx.fillStyle = FAC.red
                    ctx.fillRect(x + 8, y + 2, 3, 2)        // hull mark
                }
            }
            // damage: notches chewed into the silhouette + a spark glint
            for (let i = 0; i < chips; i++) {
                ctx.fillStyle = '#14141a'
                ctx.fillRect(x - 8 + i * 6, y - 1 + (i % 2) * 3, 3, 3)
            }
            if (chips > 0 && gs.tick % 6 < 2) {
                ctx.fillStyle = FAC.warn
                ctx.fillRect(x - 2 + (chips % 2) * 4, y - 7, 2, 2)
            }
        }

        const paintFactory = () => {
            const ly = CFG.facLineY
            // back wall
            ctx.fillStyle = '#14141c'
            ctx.fillRect(0, 0, W, H)
            // wall panels
            ctx.fillStyle = '#1a1a26'
            for (let x = 2; x < W; x += 32) ctx.fillRect(x, 6, 28, 40)
            // girder columns with rivets
            for (let x = 10; x < W; x += 64) {
                ctx.fillStyle = '#22222e'
                ctx.fillRect(x, 0, 5, 52)
                ctx.fillStyle = '#33334a'
                for (let y = 6; y < 50; y += 12) ctx.fillRect(x + 2, y, 1, 1)
            }
            // pipe run under the panels, with valve bodies
            ctx.fillStyle = '#26262e'
            ctx.fillRect(0, 50, W, 4)
            ctx.fillStyle = '#30303a'
            for (let x = 16; x < W; x += 48) ctx.fillRect(x, 48, 4, 8)
            // mid-wall speckle: texture, not flat fill (ART bar 3)
            ctx.fillStyle = '#1c1c28'
            for (let y = 58; y < 146; y += 4) {
                for (let x = 1; x < W; x += 5) {
                    if (texHash(x + 13, y + 29) < 0.07) ctx.fillRect(x, y, 1, 1)
                }
            }
            // machines: bodies, pistons sliding on the world clock, lamps
            for (let m = 0; m < 3; m++) {
                const mx = 18 + m * 88
                ctx.fillStyle = '#1c1c28'
                ctx.fillRect(mx, 96, 44, 48)
                ctx.fillStyle = '#26262f'
                ctx.fillRect(mx + 4, 100, 36, 8)
                const rod = Math.floor((Math.sin((gs.tick + m * 40) / 22) + 1) * 3)
                ctx.fillStyle = '#3a3a46'
                ctx.fillRect(mx + 10, 112, 6, 16 + rod)
                ctx.fillRect(mx + 26, 116, 6, 12 - rod)
                ctx.fillStyle = (gs.tick + m * 40) % 120 < 60 ? '#ff5d5d' : '#5df75d'
                ctx.fillRect(mx + 36, 102, 3, 3)
            }
            // oil drums against the wall — factory furniture
            for (const dx of [70, 158]) {
                ctx.fillStyle = '#3a4a3a'
                ctx.fillRect(dx, 126, 12, 26)
                ctx.fillStyle = '#2a362a'
                ctx.fillRect(dx, 132, 12, 2)
                ctx.fillRect(dx, 142, 12, 2)
                ctx.fillStyle = '#4a5a4a'
                ctx.fillRect(dx + 1, 126, 10, 2)
            }
            // the conveyor: rail with a lit top edge, rollers crawling with
            // the line, posts — the machine part the whole intermission hangs on
            ctx.fillStyle = '#3a3a48'
            ctx.fillRect(0, ly + 10, W, 4)
            ctx.fillStyle = '#6a6a7c'
            ctx.fillRect(0, ly + 10, W, 1)
            ctx.fillStyle = '#55556a'
            const ro = Math.floor(gs.tick * CFG.facLineV) % 8
            for (let x = -8; x < W; x += 8) ctx.fillRect(x + ro, ly + 14, 3, 3)
            ctx.fillStyle = '#2a2a36'
            for (let x = 12; x < W; x += 48) ctx.fillRect(x, ly + 17, 4, 150 - ly - 17)
            // the chute: the hatch finished weapons drop into, at the line's end.
            // A lit mouth with a stepped ramp lip and a red ship-lamp above —
            // the payoff point has to READ as the payoff point.
            ctx.fillStyle = '#0a0a10'
            ctx.fillRect(226, ly - 16, 26, 30)
            ctx.fillStyle = '#161620'
            ctx.fillRect(229, ly - 12, 20, 22)
            ctx.fillStyle = '#2c2c3a'
            ctx.fillRect(226, ly - 16, 26, 3)
            ctx.fillRect(226, ly - 16, 3, 30)
            ctx.fillRect(249, ly - 16, 3, 30)
            ctx.fillRect(229, ly + 10, 6, 4)      // ramp lip, stepped
            ctx.fillRect(235, ly + 12, 6, 4)
            ctx.fillStyle = gs.tick % 60 < 30 ? '#ff5d5d' : '#5a1a1a'
            ctx.fillRect(236, ly - 22, 4, 4)      // the ship lamp
            // the shipped counter under the chute — the price of a missed shot
            ctx.fillStyle = '#8a8a9a'
            ctx.font = '8px monospace'
            ctx.fillText(String(gs.shipped), 236, ly + 28)
            // the ship flash: the hatch glows a few world ticks after a ship
            if (gs.tick - shipAt < 20) {
                ctx.fillStyle = gs.tick % 4 < 2 ? '#ffd23f' : '#ff9a3d'
                ctx.fillRect(230, ly - 12, 18, 3)
                ctx.fillRect(234, ly - 8, 10, 2)
            }
            // the shift clock: a light strip at the wall/floor boundary,
            // world truth — it empties as the intermission runs out
            const frac = Math.max(0, 1 - gs.stageT / STAGES[gs.stage].ticks)
            ctx.fillStyle = '#101018'
            ctx.fillRect(0, 146, W, 3)
            ctx.fillStyle = '#fde047'
            ctx.fillRect(0, 146, Math.floor(W * frac), 3)
            // factory floor: slab, hazard edge, expansion joints, seam, speckle
            ctx.fillStyle = '#2e2e36'
            ctx.fillRect(0, 150, W, H - 150)
            ctx.fillStyle = '#d8b62a'
            for (let x = 0; x < W; x += 16) ctx.fillRect(x, 150, 8, 4)
            ctx.fillStyle = '#1a1a1a'
            for (let x = 8; x < W; x += 16) ctx.fillRect(x, 150, 8, 4)
            ctx.fillStyle = '#24242c'
            for (let x = 42; x < W; x += 42) ctx.fillRect(x, 154, 2, H - 154)
            ctx.fillRect(0, 186, W, 2)
            ctx.fillStyle = '#38383f'
            for (let y = 156; y < H; y += 4) {
                for (let x = 2; x < W; x += 5) {
                    if (texHash(x, y + 7) < 0.1) ctx.fillRect(x, y, 1, 1)
                }
            }
            ctx.fillStyle = '#26262e'
            for (let y = 158; y < H; y += 5) {
                for (let x = 1; x < W; x += 6) {
                    if (texHash(x + 31, y) < 0.08) ctx.fillRect(x, y, 1, 1)
                }
            }
        }

        // ------------------------------------------------- intermission two ----
        // #7242 stage 3 — the bridge & the river run, in the same pixel
        // language as the road and the factory: integer rects, texHash
        // texture, lamps and wakes on the WORLD clock (pause freezes them
        // mid-stride). No ellipses, no gradients, nothing anti-aliased
        // (#6671 law).
        //
        // THE BRIDGE is the road's last crossing under demolition: the same
        // asphalt deck over open water — steel railings where the verge was
        // (the wall IS the water under them: the sim's rule, drawn), piers
        // standing in the current, expansion joints every slab, warning lamps
        // on the rail. Rubble is a fallen span: broken slabs, twisted
        // girders, hazard paint — solid, and the gun knows it (no chips).
        //
        // THE RIVER RUN is that water widened: the channel fills the screen
        // between dried banks, the banks clamp the hull (the sim's law,
        // drawn), and the G-6155 rides as a boat — same driver, same guns,
        // new hull, with a wake that says speed.

        // The boat: the car's own language rebuilt as a hull — pointed bow in
        // integer row spans (the slick's circle law), the same cockpit, the
        // same driver, the same gun pods on the sills.
        const drawBoat = (x, y, tk) => {
            ctx.fillStyle = '#f2f2ff'
            for (const [dy, w] of [[-13, 4], [-12, 6], [-11, 8], [-10, 10], [-9, 12]]) ctx.fillRect(x - w / 2, y + dy, w, 1)
            ctx.fillRect(x - 7, y - 8, 14, 17)            // amidships
            ctx.fillRect(x - 6, y + 9, 12, 4)             // the transom
            ctx.fillStyle = '#c8c8d8'
            ctx.fillRect(x + 5, y - 8, 2, 17)             // starboard tone step
            ctx.fillStyle = '#9aa0b0'
            ctx.fillRect(x - 7, y + 7, 14, 2)             // the chines
            // gun pods on the sills — stowed dark, raised bright (the car's law)
            ctx.fillStyle = gs.gunUp ? '#9aa0a8' : '#5a5f66'
            ctx.fillRect(x - 10, y - 3, 3, 8); ctx.fillRect(x + 7, y - 3, 3, 8)
            if (gs.gunUp) {
                ctx.fillStyle = '#ffd23f'
                ctx.fillRect(x - 9, y - 6, 1, 3); ctx.fillRect(x + 8, y - 6, 1, 3)
            }
            // cockpit: dark slot, red jacket, yellow helmet — the same driver
            ctx.fillStyle = '#1a1a2e'
            ctx.fillRect(x - 4, y - 4, 8, 9)
            ctx.fillStyle = '#c22'
            ctx.fillRect(x - 3, y - 1, 6, 5)
            ctx.fillStyle = '#ffd23f'
            ctx.fillRect(x - 2, y - 3, 4, 2)
            // nav lights flush with the bow: port red, starboard green
            ctx.fillStyle = '#e33'; ctx.fillRect(x - 6, y - 12, 1, 2)
            ctx.fillStyle = '#5df75d'; ctx.fillRect(x + 5, y - 12, 1, 2)
            // bow spray at the chines, flickering on the world clock
            ctx.fillStyle = RIVER_PAL.foam
            if (tk % 4 < 2) { ctx.fillRect(x - 8, y - 11, 2, 2); ctx.fillRect(x + 6, y - 11, 2, 2) }
            else { ctx.fillRect(x - 9, y - 9, 2, 2); ctx.fillRect(x + 7, y - 9, 2, 2) }
        }
        // The wake: two diverging foam lines + churn behind the transom.
        const drawWake = (x, y, tk) => {
            ctx.fillStyle = RIVER_PAL.foam
            for (let i = 0; i < 8; i++) {
                const wy = y + 14 + i * 3
                const spread = 3 + i
                const wob = Math.round(Math.sin((tk + i * 7) / 5))
                ctx.fillRect(Math.round(x) - spread + wob, wy, 2, 2)
                ctx.fillRect(Math.round(x) + spread - 2 - wob, wy, 2, 2)
            }
            ctx.fillStyle = '#eef4ff'
            for (let i = 0; i < 4; i++) {
                const cx = Math.round(x) - 4 + Math.floor(texHash(i * 13, Math.floor(tk / 6) + i) * 8)
                ctx.fillRect(cx, y + 13 + i * 2, 2, 2)
            }
        }
        // The launch splash: foam opens where the wheels left the deck, then
        // the river closes over it (drawn under the hull).
        const drawLaunchSplash = (x, age) => {
            if (age < 0 || age >= 14) return
            const r = 5 + age * 2
            const cx = Math.round(x)
            ctx.fillStyle = age < 7 ? RIVER_PAL.foam : '#9db8e8'
            for (let dy = -r; dy <= r; dy += 2) {
                const t = 1 - (dy * dy) / (r * r)
                if (t <= 0) continue
                const span = 2 * Math.round(Math.sqrt(t) * r)
                ctx.fillRect(cx - span / 2, PY + dy, span, 1)
            }
            ctx.fillStyle = '#ffffff'
            for (let i = 0; i < 5; i++) {
                const a = (i / 5) * Math.PI * 2 + age * 0.25
                ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(PY + Math.sin(a) * r), 2, 2)
            }
        }
        // The river's roster, drawn: SOLID things are the river itself — the
        // gun answers to threats, not to the water. You dodge logs and rocks;
        // you shoot mines and patrol boats; the raft carries the contract.
        const drawLog = (e) => {
            const x = Math.round(e.x), y = Math.round(e.y) + Math.round(Math.sin((gs.tick + e.x) / 9))
            ctx.fillStyle = '#5a3a1a'
            ctx.fillRect(x - 15, y - 4, 30, 8)            // the timber
            ctx.fillStyle = '#7a5a30'
            ctx.fillRect(x - 15, y - 4, 30, 3)            // lit top bark
            ctx.fillStyle = '#3a2a12'
            for (const off of [-10, -4, 2, 8]) ctx.fillRect(x + off, y - 4, 1, 8)   // bark seams
            ctx.fillStyle = '#c9a86a'                     // end grain, both ends
            ctx.fillRect(x - 15, y - 3, 2, 6); ctx.fillRect(x + 13, y - 3, 2, 6)
            ctx.fillStyle = RIVER_PAL.foam                // foam at the shoulders
            if (gs.tick % 6 < 3) { ctx.fillRect(x - 17, y - 2, 2, 4); ctx.fillRect(x + 15, y - 2, 2, 4) }
            else { ctx.fillRect(x - 16, y + 3, 2, 2); ctx.fillRect(x + 14, y + 3, 2, 2) }
        }
        const drawRock = (e) => {
            const x = Math.round(e.x), y = Math.round(e.y)
            const seed = parseInt(e.id.slice(e.id.indexOf('-') + 1), 10) || 0
            ctx.fillStyle = RIVER_PAL.foam                // the collar: solid in moving water
            for (let i = 0; i < 6; i++) {
                const fx = x - 9 + Math.floor(texHash(i * 11 + seed, Math.floor(gs.tick / 8)) * 18)
                if (gs.tick % 8 < 5 || i % 2) ctx.fillRect(fx, y + 5 + (i % 2), 2, 2)
            }
            ctx.fillStyle = '#3a3a44'                     // waterline shadow
            ctx.fillRect(x - 9, y + 3, 18, 3)
            ctx.fillStyle = '#6a6a72'                     // the body
            ctx.fillRect(x - 8, y - 5, 16, 9)
            ctx.fillStyle = '#7a7a84'                     // lit facets
            ctx.fillRect(x - 6, y - 7, 8, 4)
            ctx.fillRect(x + 1, y - 4, 5, 5)
            ctx.fillStyle = '#565660'                     // dark facets
            ctx.fillRect(x - 8, y + 1, 6, 3)
            ctx.fillRect(x + 4, y - 1, 4, 4)
            ctx.fillStyle = '#8a8a94'
            ctx.fillRect(x - 4 + (seed % 3), y - 8, 4, 2) // the peak
        }
        const drawMine = (e) => {
            const x = Math.round(e.x), y = Math.round(e.y)
            ctx.fillStyle = '#1a1a22'                     // horns: N/S/E/W + diagonals
            ctx.fillRect(x - 1, y - 10, 2, 4); ctx.fillRect(x - 1, y + 6, 2, 4)
            ctx.fillRect(x - 10, y - 1, 4, 2); ctx.fillRect(x + 6, y - 1, 4, 2)
            ctx.fillRect(x - 8, y - 8, 3, 3); ctx.fillRect(x + 5, y + 5, 3, 3)
            ctx.fillRect(x + 5, y - 8, 3, 3); ctx.fillRect(x - 8, y + 5, 3, 3)
            ctx.fillStyle = '#2a2a34'                     // body: row spans of a circle
            for (let dy = -6; dy <= 6; dy++) {
                const t = 1 - (dy * dy) / 49
                if (t <= 0) continue
                const span = 2 * Math.round(Math.sqrt(t) * 7)
                ctx.fillRect(x - span / 2, y + dy, span, 1)
            }
            ctx.fillStyle = '#3d3d4a'                     // the lit upper arc
            for (let dy = -5; dy <= -2; dy++) {
                const t = 1 - (dy * dy) / 49
                if (t <= 0) continue
                const span = 2 * Math.round(Math.sqrt(t) * 5)
                ctx.fillRect(x - span / 2 - 1, y + dy, Math.max(2, span - 2), 1)
            }
            ctx.fillStyle = gs.tick % 40 < 20 ? '#ff3d3d' : '#5a1a1a'   // the lamp
            ctx.fillRect(x - 1, y - 4, 2, 2)
            ctx.fillStyle = RIVER_PAL.foam                // waterline foam
            if (gs.tick % 8 < 4) { ctx.fillRect(x - 9, y + 5, 3, 2); ctx.fillRect(x + 6, y + 5, 3, 2) }
        }
        const drawPatrol = (e) => {
            const x = Math.round(e.x), y = Math.round(e.y)
            // the wake it trails UP-stream: it comes at you at 4.4 px/tick
            ctx.fillStyle = RIVER_PAL.foam
            for (let i = 0; i < 7; i++) {
                const wy = y - 14 - i * 3
                const spread = 3 + i
                ctx.fillRect(x - spread, wy, 2, 2)
                ctx.fillRect(x + spread - 2, wy, 2, 2)
            }
            ctx.fillStyle = '#8a8f9c'                     // hull — the bow points DOWN-screen
            ctx.fillRect(x - 6, y - 12, 12, 18)
            for (const [dy, w] of [[6, 10], [8, 8], [10, 6], [12, 4]]) ctx.fillRect(x - w / 2, y + dy, w, 2)
            ctx.fillStyle = '#6a7078'
            ctx.fillRect(x + 3, y - 12, 3, 18)            // starboard shade
            ctx.fillStyle = '#4a5058'                     // the cabin
            ctx.fillRect(x - 4, y - 8, 8, 7)
            ctx.fillStyle = '#2a2a6a'
            ctx.fillRect(x - 3, y - 7, 6, 3)              // glass
            ctx.fillStyle = '#d33'                        // hull marks
            ctx.fillRect(x - 6, y + 2, 2, 3); ctx.fillRect(x + 4, y + 2, 2, 3)
            ctx.fillStyle = '#eef4ff'                     // bow wave
            if (gs.tick % 4 < 2) { ctx.fillRect(x - 7, y + 10, 2, 3); ctx.fillRect(x + 5, y + 10, 2, 3) }
            else { ctx.fillRect(x - 8, y + 8, 2, 3); ctx.fillRect(x + 6, y + 8, 2, 3) }
        }
        const drawRaft = (e) => {
            // the supporter on the water: a lashed plank raft — shoot it and
            // the supply contract still answers
            const x = Math.round(e.x)
            const y = Math.round(e.y) + Math.round(Math.sin((gs.tick + e.x) / 11))
            ctx.fillStyle = '#3a2a12'
            ctx.fillRect(x - 13, y - 9, 26, 18)           // shadow under the planks
            for (let i = 0; i < 4; i++) {
                ctx.fillStyle = i % 2 ? '#7a5a30' : '#8a6a3a'
                ctx.fillRect(x - 12, y - 8 + i * 4, 24, 3)
            }
            ctx.fillStyle = '#2a1e0e'                     // lash straps
            ctx.fillRect(x - 7, y - 9, 1, 18); ctx.fillRect(x + 6, y - 9, 1, 18)
            if (e.crate) {
                ctx.fillStyle = e.crate === 'missile' ? '#ff5d5d' : e.crate === 'gun' ? '#ffd23f' : '#5df75d'
                ctx.fillRect(x - 4, y - 5, 8, 8)
                ctx.fillStyle = '#111'
                ctx.font = '7px monospace'
                ctx.fillText(e.crate[0].toUpperCase(), x - 2, y + 2)
            }
            ctx.fillStyle = RIVER_PAL.foam
            if (gs.tick % 6 < 3) { ctx.fillRect(x - 14, y + 6, 2, 3); ctx.fillRect(x + 12, y + 6, 2, 3) }
        }
        const drawRubble = (e) => {
            // the fallen span: broken slabs, twisted girders, hazard paint,
            // dust that never settles. SOLID — hp 1e9 in the sim, and the ink
            // agrees: no chips, no spark, nothing the rack can answer but a
            // change of line.
            const x = Math.round(e.x), y = Math.round(e.y)
            ctx.fillStyle = '#8a8a92'                     // dust on the world clock
            for (const [ox, oy] of [[-12, -8], [-5, -10], [2, -9], [9, -7], [14, -4]]) {
                if (gs.tick % 10 < 7) ctx.fillRect(x + ox, y + oy, 2, 2)
            }
            ctx.fillStyle = '#62626b'                     // the slab heap
            ctx.fillRect(x - 16, y - 4, 32, 12)
            ctx.fillStyle = '#7a7a84'
            ctx.fillRect(x - 12, y - 8, 14, 6)
            ctx.fillRect(x + 2, y - 6, 10, 5)
            ctx.fillStyle = '#50505a'
            ctx.fillRect(x - 16, y + 4, 10, 4)
            ctx.fillRect(x + 6, y + 3, 10, 5)
            ctx.fillStyle = FAC.dark                      // twisted girders, stepped
            ctx.fillRect(x - 14, y - 6, 8, 2); ctx.fillRect(x - 8, y - 4, 8, 2); ctx.fillRect(x - 2, y - 2, 8, 2)
            ctx.fillRect(x + 4, y - 6, 8, 2); ctx.fillRect(x - 2, y - 8, 8, 2)
            ctx.fillStyle = FAC.lite
            ctx.fillRect(x - 14, y - 6, 2, 1)             // lit girder edges
            ctx.fillStyle = '#5a4a3a'                     // rebar stubs
            ctx.fillRect(x - 10, y - 10, 1, 3); ctx.fillRect(x + 5, y - 9, 1, 3); ctx.fillRect(x + 12, y - 4, 1, 3)
            for (let i = 0; i < 5; i++) {                 // hazard paint on the near edge
                ctx.fillStyle = i % 2 ? '#1a1a1a' : '#d8b62a'
                ctx.fillRect(x - 16 + i * 3, y + 6, 3, 2)
            }
        }

        const paintBridge = (scr) => {
            // the bridge is the road's deck over open water: paint the road,
            // then take the verge away — water where the grass was, steel
            // railings at the deck's edge (the wall IS the water under them),
            // piers in the current, expansion joints every slab.
            paintRoad(scr)
            // water, both sides — over the grass and the road-side strip
            ctx.fillStyle = RIVER_PAL.base
            ctx.fillRect(0, 0, 16, H)
            ctx.fillRect(204, 0, W - 204, H)
            // the current's grain: dark speckle
            ctx.fillStyle = RIVER_PAL.deep
            for (let y = 0; y < H; y += 3) {
                for (let x = 1; x < 15; x += 3) {
                    if (texHash(x + 61, y) < 0.3) ctx.fillRect(x, (y + scr) % H, 1, 1)
                }
                for (let x = 205; x < W - 1; x += 3) {
                    if (texHash(x + 37, y) < 0.3) ctx.fillRect(x, (y + scr) % H, 1, 1)
                }
            }
            // ripple rows — the road river's own language (2px light + 1px dark)
            for (let y = 0; y < H; y += 5) {
                const wy = (y + scr * 1.15) % (H + 20) - 10
                if (wy < 0 || wy >= H) continue
                if (texHash(3, y) < 0.5) {
                    ctx.fillStyle = RIVER_PAL.mid
                    ctx.fillRect(1 + Math.floor(texHash(5, y) * 8), wy, 7, 2)
                    ctx.fillRect(208 + Math.floor(texHash(9, y) * 36), wy, 10, 2)
                } else {
                    ctx.fillStyle = RIVER_PAL.deep
                    ctx.fillRect(2 + Math.floor(texHash(11, y) * 9), wy, 8, 1)
                    ctx.fillRect(206 + Math.floor(texHash(13, y) * 40), wy, 11, 1)
                }
            }
            // piers standing in the current at the slab joints, foam at the
            // waterline — the bridge is held UP by something
            for (let y = -61; y < H + 61; y += 61) {
                const py = y + (scr % 61)
                ctx.fillStyle = '#4a4a54'
                ctx.fillRect(4, py, 12, 14)
                ctx.fillRect(206, py, 12, 14)
                ctx.fillStyle = '#5a5a66'
                ctx.fillRect(4, py, 12, 3)
                ctx.fillRect(206, py, 12, 3)
                ctx.fillStyle = RIVER_PAL.foam
                ctx.fillRect(2, py + 12, 3, 2); ctx.fillRect(15, py + 12, 3, 2)
                ctx.fillRect(204, py + 12, 3, 2); ctx.fillRect(217, py + 12, 3, 2)
            }
            // railings: factory steel where the verge was — cross ties and
            // rivets crawl with the deck. The deck's edge is x 16 and x 204,
            // exactly where the sim's wall lives: past the railing is water.
            ctx.fillStyle = FAC.dark
            ctx.fillRect(16, 0, 10, H)
            ctx.fillStyle = FAC.mid
            ctx.fillRect(24, 0, 2, H)                     // lit edge, deck side
            for (let y = -12; y < H + 12; y += 12) ctx.fillRect(17, y + (scr % 12), 7, 2)
            ctx.fillStyle = FAC.lite
            for (let y = -24; y < H + 24; y += 24) ctx.fillRect(18, y + (scr % 24), 2, 2)
            ctx.fillStyle = FAC.dark
            ctx.fillRect(198, 0, 6, H)
            ctx.fillStyle = FAC.mid
            ctx.fillRect(198, 0, 2, H)                    // lit edge, deck side
            for (let y = -12; y < H + 12; y += 12) ctx.fillRect(200, y + (scr % 12), 4, 2)
            ctx.fillStyle = FAC.lite
            for (let y = -24; y < H + 24; y += 24) ctx.fillRect(201, y + (scr % 24), 2, 2)
            // warning lamps on the railings — the demolition is announced;
            // left and right blink out of phase
            ctx.fillStyle = gs.tick % 50 < 25 ? FAC.warn : '#6a5a1a'
            for (let y = -30; y < H + 30; y += 60) ctx.fillRect(19, y + (scr % 60), 3, 3)
            ctx.fillStyle = (gs.tick + 25) % 50 < 25 ? FAC.warn : '#6a5a1a'
            for (let y = -30; y < H + 30; y += 60) ctx.fillRect(200, y + (scr % 60) + 30, 3, 3)
            // expansion joints: the deck's slabs, every 76 px of road
            for (let y = -76; y < H + 76; y += 76) {
                const jy = y + (scr % 76)
                ctx.fillStyle = '#50505a'
                ctx.fillRect(ROAD_L, jy, ROAD_R - ROAD_L, 2)
                ctx.fillStyle = '#7a7a84'
                ctx.fillRect(ROAD_L, jy + 2, ROAD_R - ROAD_L, 1)
            }
        }

        const paintRiver = (scr) => {
            // the river run: the channel fills the screen between dried banks.
            // The banks clamp the hull (the sim's law: no wall deaths out
            // here — the water's contents are the danger), so the ink agrees:
            // earth and reeds at x 0..22 and 202..256, water between.
            ctx.fillStyle = RIVER_PAL.base
            ctx.fillRect(0, 0, W, H)
            // depth: the channel is darker at the banks
            ctx.fillStyle = RIVER_PAL.deep
            ctx.fillRect(22, 0, 6, H)
            ctx.fillRect(196, 0, 6, H)
            // the current: ripple rows in the road river's own language,
            // crawling at 1.15x — the water moves relative to the hull
            for (let y = 0; y < H; y += 5) {
                const wy = (y + scr * 1.15) % (H + 20) - 10
                if (wy < 0 || wy >= H) continue
                for (const [hx, hw] of [[3, 10], [11, 8], [23, 9]]) {
                    const rx = 26 + Math.floor(texHash(hx, y) * (168 - hw))
                    ctx.fillStyle = texHash(hx + 5, y) < 0.5 ? RIVER_PAL.mid : RIVER_PAL.deep
                    ctx.fillRect(rx, wy, hw, 2)
                }
            }
            // the current's edge: foam where water meets bank
            const fo = Math.floor(scr * 1.15)
            ctx.fillStyle = RIVER_PAL.foam
            for (let y = -16; y < H + 16; y += 16) {
                const fy = (y + fo) % (H + 16) - 8
                if (fy < -2 || fy >= H) continue
                ctx.fillRect(21, fy, 2, 6)
                ctx.fillRect(201, fy + 8, 2, 6)
            }
            // drift foam: white water riding the current, a deterministic field
            ctx.fillStyle = '#eef4ff'
            for (let i = 0; i < 14; i++) {
                const fx = 28 + Math.floor(texHash(i * 13 + 5, 31) * 164)
                const fy = (Math.floor(texHash(i * 7, 97) * H) + Math.floor(scr * 1.1)) % (H + 12) - 6
                if (texHash(i, Math.floor(scr / 30)) < 0.8) ctx.fillRect(fx, fy, 2 + (i % 2), 2)
            }
            // banks: the verge's earth, dried — soil, patches, mud waterline
            ctx.fillStyle = BANK.soil
            ctx.fillRect(0, 0, 22, H)
            ctx.fillRect(202, 0, W - 202, H)
            ctx.fillStyle = BANK.patch
            for (let i = 0; i < 8; i++) {
                const bx = i % 2 ? 204 + Math.floor(texHash(i + 3, 17) * 40) : 2 + Math.floor(texHash(i + 9, 23) * 15)
                const by = (Math.floor(texHash(i + 41, 7) * H) + scr) % (H + 14) - 7
                ctx.fillRect(bx, by, 8 + (i % 3) * 3, 5)
            }
            ctx.fillStyle = BANK.mud
            ctx.fillRect(20, 0, 2, H)
            ctx.fillRect(202, 0, 2, H)
            // reeds at the waterline
            for (let i = 0; i < 10; i++) {
                const rx = i % 2 ? 205 + Math.floor(texHash(i * 11, 5) * 42) : 3 + Math.floor(texHash(i * 11, 9) * 14)
                const ry = (Math.floor(texHash(i * 19, 61) * H) + scr) % (H + 20) - 10
                ctx.fillStyle = i % 3 ? BANK.reed : BANK.reedDark
                ctx.fillRect(rx, ry, 1, 6)
                ctx.fillRect(rx + 2, ry + 2, 1, 5)
                ctx.fillRect(rx + 4, ry - 1, 1, 6)
            }
            // driftwood: grey-brown snags per bank, scrolling with the world
            for (const [dx, dy] of [[6, 40], [212, 130], [9, 200], [226, 20]]) {
                const wy = (dy + scr) % (H + 24) - 12
                ctx.fillStyle = '#6a5a44'
                ctx.fillRect(dx, wy, 12, 3)
                ctx.fillStyle = '#5a4a36'
                ctx.fillRect(dx + 3, wy - 2, 2, 2)
            }
            // bank texture: the earth's grain, scrolling
            ctx.fillStyle = '#22301a'
            for (let y = 0; y < H; y += 3) {
                for (let x = 1; x < 21; x += 3) {
                    if (texHash(x + 71, y) < 0.28) ctx.fillRect(x, (y + scr) % H, 1, 1)
                }
                for (let x = 203; x < W - 1; x += 3) {
                    if (texHash(x + 37, y) < 0.28) ctx.fillRect(x, (y + scr) % H, 1, 1)
                }
            }
        }

        const paint = () => {
            const sx = shake > 0 ? Math.sin(gs.tick * 3.1) * shake * 0.5 : 0
            const sy = shake > 0 ? Math.sin(gs.tick * 2.3) * shake * 0.4 : 0
            if (shake > 0) { shake *= 0.85; if (shake < 0.4) shake = 0 }
            if (STAGES[gs.stage].kind === 'factory') paintFactory()
            else if (STAGES[gs.stage].kind === 'river') { if (inBridge(gs)) paintBridge(gs.d % H); else paintRiver(gs.d % H) }
            else paintRoad(gs.d % H)
            ctx.save(); ctx.translate(sx, sy)
            // oil slicks — flat black read as potholes (#4198): oil gets dark
            // iridescent sheen patches + a rim glint, shimmering on WORLD ticks
            // (same law as the pacman hem #4193 — pause freezes mid-shimmer).
            for (const o of gs.oils) {
                // pixel-language slick (#6671): the silhouette AND its sheen clip are
                // integer row spans of the same ellipse — half-widths rounded to whole
                // pixels, centre snapped — so the one hazard the player must read at a
                // glance never carries an anti-aliased edge on a 1:1 pixel frame.
                // sim.js owns the collision law; everything here is ink only.
                const cx = Math.round(o.x), cy = Math.round(o.y), hw = o.w / 2
                ctx.fillStyle = '#141410'
                for (let dy = -7; dy < 7; dy++) {
                    const t = 1 - ((dy + 0.5) / 7) * ((dy + 0.5) / 7)
                    if (t <= 0) continue
                    const span = 2 * Math.round(Math.sqrt(t) * hw)
                    if (span < 2) continue
                    ctx.fillRect(cx - span / 2, cy + dy, span, 1)
                }
                ctx.save()
                ctx.beginPath()
                for (let dy = -6; dy < 6; dy++) {
                    const t = 1 - ((dy + 0.5) / 6) * ((dy + 0.5) / 6)
                    if (t <= 0) continue
                    const span = 2 * Math.round(Math.sqrt(t) * (hw - 1))
                    if (span < 2) continue
                    ctx.rect(cx - span / 2, cy + dy, span, 1)
                }
                ctx.clip()
                const drift = Math.floor(gs.tick / 9) // slow shimmer, world clock
                for (let i = 0; i < 7; i++) {
                    const px = cx - (o.w >> 1) + 2 + Math.floor(texHash(o.x + i * 31 + drift, o.y + i * 7) * (o.w - 6))
                    const py = cy - 5 + Math.floor(texHash(o.x + i * 17, o.y + drift + i * 5) * 11)
                    ctx.fillStyle = OIL_SHEEN[i % OIL_SHEEN.length]
                    ctx.fillRect(px, py, 4 + (i % 3), 2)
                }
                ctx.fillStyle = '#4a4a6a' // rim glint along the lit edge, INSIDE the clip
                ctx.fillRect(cx - (o.w >> 1) + 3, cy - 6, Math.max(4, o.w >> 2), 1)
                ctx.restore()
            }
            // smoke screen (#7242): the cloud is ink — integer grey puffs hovering
            // over the drop point, breathing on the world clock, thinning as it
            // dissipates. Same pixel language as the slicks it answers: no
            // ellipses, no gradients, no anti-aliased edges.
            for (const sm of gs.smokes) {
                const fade = Math.max(0, 1 - sm.t / CFG.smokeLife)
                const scx = Math.round(sm.x), scy = Math.round(sm.y)
                ctx.save()
                ctx.globalAlpha = 0.2 + 0.6 * fade
                for (let i = 0; i < 6; i++) {
                    const ox = Math.round((texHash(i * 31 + 5, 7) - 0.5) * sm.r * 1.7)
                    const oy = Math.round((texHash(i * 17 + 3, 11) - 0.5) * sm.r * 1.3)
                    const wob = Math.round(Math.sin((gs.tick + i * 9) / 11) * 2)
                    const s2 = 7 + (i % 3) * 3
                    ctx.fillStyle = SMOKE[i % SMOKE.length]
                    ctx.fillRect(scx + ox + wob, scy + oy, s2, Math.max(3, s2 - 2))
                }
                ctx.restore()
            }
            // boats
            if (gs.boat.state === 'run') {
                const b = gs.boat
                ctx.fillStyle = '#cfd2da'
                ctx.fillRect(RIVER_X - 12, b.y - 8, 24, 14)
                ctx.fillStyle = '#8a8f9c'
                ctx.fillRect(RIVER_X - 4, b.y - 13, 10, 6)
                ctx.fillStyle = '#ffdf6b'
                ctx.fillRect(RIVER_X + 7, b.y - 2, 3, 3)
            }
            // scripted cars
            for (const e of gs.ents) {
                if (e.state !== 'run') continue
                if (e.type === 'laker') drawCar(e.x, e.y, '#d8d24a', '#7a6d10', 1)
                else if (e.type === 'rambler') drawCar(e.x, e.y, '#a34ad8', '#4a1a66')
                else if (e.type === 'sweeper') {
                    drawCar(e.x, e.y, '#e87a2a', '#6a3008', 2)
                    ctx.fillStyle = '#c9c9c9'
                    ctx.fillRect(e.x - 13, e.y - 17, 26, 4)
                } else if (e.type === 'killer') drawCar(e.x, e.y, '#2a2a2e', '#000')
                else if (e.type === 'traffic') {
                    const v = Number(e.id.slice(e.id.lastIndexOf('-') + 1)) % 3
                    if (v === 1) drawWagon(e.x, e.y, '#4ac0d8', '#164a58')
                    else if (v === 2) drawVan(e.x, e.y, '#4ac0d8', '#164a58')
                    else drawCar(e.x, e.y, '#4ac0d8', '#164a58')
                }
                else if (e.type === 'supporter') {
                    if (inRiver(gs)) drawRaft(e)          // the raft carries the same contract
                    else {
                        drawCar(e.x, e.y, '#e8e8e8', '#888', 1)
                        if (e.crate) {
                            ctx.fillStyle = e.crate === 'missile' ? '#ff5d5d' : e.crate === 'gun' ? '#ffd23f' : '#5df75d'
                            ctx.fillRect(e.x - 4, e.y - 22, 8, 8)
                            ctx.fillStyle = '#111'
                            ctx.font = '7px monospace'
                            ctx.fillText(e.crate[0].toUpperCase(), e.x - 2, e.y - 15)
                        }
                    }
                } else if (e.type === 'heli') {
                    ctx.fillStyle = '#9aa0a8'
                    ctx.fillRect(e.x - 8, e.y - 4, 18, 8)
                    ctx.fillStyle = '#6a7078'
                    ctx.fillRect(e.x + 8, e.y - 1, 8, 3)
                    ctx.fillStyle = gs.tick % 4 < 2 ? '#e8e8e8' : '#5a5f66'
                    ctx.fillRect(e.x - 16, e.y - 8, 32, 2)
                } else if (e.type === 'log') drawLog(e)
                else if (e.type === 'rock') drawRock(e)
                else if (e.type === 'mine') drawMine(e)
                else if (e.type === 'patrol') drawPatrol(e)
                else if (e.type === 'rubble') drawRubble(e)
            }
            // the factory line (#7242 stage 2): weapons in build riding the
            // conveyor toward the chute — empty on the road, harmless there
            for (const it of gs.line) drawFactoryItem(it)
            // bonus car crossing
            if (gs.bonusT > 0 && gs.bonusAlive) {
                drawCar(gs.bonusX, 96, '#3d7df2', '#102a66')
                ctx.fillStyle = '#fff'
                ctx.font = '8px monospace'
                ctx.fillText('2000', gs.bonusX - 9, 78)
            }
            // crates
            for (const c of gs.crates) {
                if (inRiver(gs)) {                        // a crate rides the current: foam at its shoulders
                    ctx.fillStyle = RIVER_PAL.foam
                    if (gs.tick % 6 < 3) { ctx.fillRect(Math.round(c.x) - 8, Math.round(c.y) + 4, 2, 2); ctx.fillRect(Math.round(c.x) + 6, Math.round(c.y) + 4, 2, 2) }
                }
                ctx.fillStyle = c.kind === 'missile' ? '#ff5d5d' : c.kind === 'gun' ? '#ffd23f' : '#5df75d'
                ctx.fillRect(c.x - 6, c.y - 6, 12, 12)
                ctx.fillStyle = '#00000066'
                ctx.fillRect(c.x - 6, c.y + 5, 12, 1)
                ctx.fillRect(c.x - 6, c.y - 6, 1, 12)
                ctx.fillStyle = '#ffffff55'
                ctx.fillRect(c.x - 5, c.y - 5, 11, 1)
                ctx.fillRect(c.x - 5, c.y - 4, 1, 11)
                ctx.fillStyle = '#111'
                ctx.font = '8px monospace'
                ctx.fillText(c.kind[0].toUpperCase(), c.x - 2, c.y + 3)
            }
            // ordnance
            ctx.fillStyle = '#fff7c9'
            for (const s of gs.shots) ctx.fillRect(s.x - 1, s.y - 4, 2, 6)
            ctx.fillStyle = '#ff7a5c'
            for (const s of gs.eshots) ctx.fillRect(s.x - 2, s.y - 2, 4, 5)
            for (const m of gs.missilesFly) {
                ctx.fillStyle = '#f2f2f2'
                ctx.fillRect(m.x - 1, m.y - 5, 3, 10)
                ctx.fillStyle = '#ff9a3d'
                ctx.fillRect(m.x - 1, m.y + 5, 3, 3)
            }
            const p = gs.player
            if (p.dead === 0 && !(p.invuln > 0 && gs.tick % 8 < 3)) {
                if (inRiver(gs)) {
                    // the river run: the splash under the hull at the launch,
                    // the wake behind it, and the boat itself (#7242 stage 3)
                    // — on the BRIDGE it is still the car: the wheels only
                    // leave the deck at the launch
                    drawLaunchSplash(p.x, gs.tick - launchAt)
                    drawWake(p.x, PY, gs.tick)
                    drawBoat(p.x, PY, gs.tick)
                } else drawPlayer(p.x, PY, gs.tick)
            }
            ctx.restore()
            for (let i = parts.length - 1; i >= 0; i--) {
                const pa = parts[i]; pa.t++; pa.x += pa.vx; pa.y += pa.vy + 1
                if (pa.t > 24) { parts.splice(i, 1); continue }
                ctx.globalAlpha = 1 - pa.t / 24; ctx.fillStyle = pa.col
                ctx.fillRect(pa.x, pa.y, 2, 2)
            }
            ctx.globalAlpha = 1
        }

        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 80) return
            lastHud = now
            const h = hudRef.current
            if (h.score) h.score.textContent = String(gs.score).padStart(6, '0')
            if (h.hiscore) h.hiscore.textContent = String(Math.max(gs.score, ...board().map((b) => b.score), 0)).padStart(6, '0')
            if (h.stage) h.stage.textContent = String(gs.stage + 1)
            // the loop pill (#7242 stage 4): the mission's pass number, shown
            // once the credit has completed a mission and begun again
            if (h.loop) {
                h.loop.textContent = gs.loop > 0 ? `LOOP ${gs.loop + 1}` : ''
                h.loop.style.opacity = gs.loop > 0 ? '1' : '0'
            }
            // the beat banner (#7242 stage 4): MISSION COMPLETE on the world
            // clock — the tally, and the loop it feeds
            if (h.beat) {
                const on = gs.phase === 'mission' && screenRef.current === 'play'
                h.beat.style.opacity = on ? '1' : '0'
                if (on) {
                    // the tally counts up arcade-style (#7334): 0 -> the score
                    // the beat booked over the first ~2 s, ease-out landing on
                    // the chord — the number moves, the moment has a shape
                    const t = gs.tick - fanfareAt
                    const p = Math.min(1, Math.max(0, (t - 15) / (BEAT_COUNT - 15)))
                    const shown = Math.round(beatScore * (1 - (1 - p) * (1 - p)))
                    if (h.beatscore) h.beatscore.textContent = `${shown} PTS`
                    if (h.beatloop) h.beatloop.textContent = `LOOP ${gs.loop + 2} NEXT`
                }
            }
            if (h.lives) h.lives.textContent = '🚗'.repeat(Math.max(0, gs.lives))
            if (h.msl) h.msl.textContent = `MSL ${gs.missiles}${gs.gunUp ? ' ⚡' : ''}`
            if (h.heat) h.heat.style.width = `${Math.min(100, (gs.player.heat / 24) * 100)}%`
            if (h.lock) h.lock.style.opacity = gs.player.lock > 0 ? '1' : '0'
            // the rack strip (#7242): what the trigger fires, and what each
            // weapon still has in it
            const rackTxt = ['GUN', `MSL ${gs.missiles}`, `SMK ${gs.smoke}`, `OIL ${gs.oilAmmo}`]
            for (let i = 0; i < RACKS.length; i++) {
                const el = h['rack' + i]
                if (!el) continue
                // the label lives in its own span now (#11059): the chip's
                // textContent must not wipe the GUN chip's heat strip
                const lab = h['racktxt' + i]
                if (lab) lab.textContent = rackTxt[i]
                const on = gs.rack === i
                // #11023: a weapon the scene refuses wears its refusal on the
                // chip, and a dry pull flashes the chip red for a few ticks so
                // the trigger never dies in silence
                const inert = rackInert(gs, i)
                const dry = dryAt != null && dryAt.kind === RACKS[i] && gs.tick - dryAt.tick < 14
                // inert outranks the selection: a chosen weapon the scene
                // refuses still wears its refusal (a faint yellow border keeps
                // the pick readable), and a dry pull flashes it red
                el.style.borderColor = dry ? '#f87171' : inert ? (on ? 'rgba(253,224,71,0.5)' : 'rgba(255,255,255,0.12)') : on ? '#fde047' : 'rgba(255,255,255,0.3)'
                el.style.color = dry ? '#fecaca' : inert ? 'rgba(255,255,255,0.35)' : on ? '#fde047' : 'rgba(255,255,255,0.8)'
                el.style.backgroundColor = on ? 'rgba(0,0,0,0.7)' : inert ? 'rgba(0,0,0,0.25)' : 'rgba(0,0,0,0.4)'
            }
            // #11059: the phone's heat strip fills with the gun's heat and
            // reddens in the last quarter, so the cold lock has a warning at
            // phone width (desktop keeps the labeled HEAT bar above)
            const gh = h.gunheat
            if (gh) {
                const hf = Math.min(1, gs.player.heat / CFG.heatMax)
                gh.style.width = `${hf * 100}%`
                gh.style.backgroundColor = hf >= 0.75 ? '#f87171' : '#fb923c'
            }
            if (h.toast) { h.toast.textContent = toastMsg; h.toast.style.opacity = toast > 0 ? '1' : '0' }
            if (toast > 0 && !pausedRef.current) toast--
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)   // world-second catch-up cap (heist lesson)
            last = ts
            if (!pausedRef.current) {
                if (contractHoldsLoop()) { acc = 0 }
                else {
                    acc += ft
                    while (acc >= SIM_MS) { doFrameSim(); music(); acc -= SIM_MS }
                }
            }
            // #7352 the attract hook: the deepened plan is built a wall-clock
            // slice at a time, only while the demo runs — never during play
            if (!pausedRef.current && demoReady && screenRef.current === 'attract') tickDeepBuild()
            paint()
            syncHud()
        }

        const startPlay = () => {
            gs = makeGame(0)
            watchMem = {}               // #7387: a fresh run re-picks its first lane
            noteAt = gs.tick
            evLog.length = 0; parts.length = 0
            launchAt = -999
            fanfareAt = -999; fanfareNote = 0
            beatScore = 0; beatBlip = 0; beatCadence = 0
            keys.l = keys.r = keys.f = keys.m = keys.mEdge = false
            keys.wEdge = 0
            pendingRkRef.current = null
            watchingRef.current = false // #1637 a new run starts with the wheel in your hands
            setWatching(false)
            setMode('play')
            audioController.playSweep(220, 660, 0.25, 'sawtooth', 0.07)
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (pausedRef.current || e.repeat) return
            // #1637 WATCH: Y hands the road to the prover; any driving key takes it back.
            if (isWatchKey(e)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (e.code === 'ArrowLeft') keys.l = true
            if (e.code === 'ArrowRight') keys.r = true
            if (e.code === 'Space') keys.f = true
            if (e.code === 'KeyX' || e.code === 'KeyB' || e.code === 'KeyM') keys.mEdge = true
            if (e.code === 'ArrowUp') keys.wEdge = 1
            if (e.code === 'ArrowDown') keys.wEdge = -1
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            if (e.code === 'ArrowRight') keys.r = false
            if (e.code === 'Space') keys.f = false
        }
        const onBlur = () => { keys.l = keys.r = keys.f = false }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over' && performance.now() - overAtRef.current > 900) { setMode('attract'); return }
            if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() } // #1637 a tap takes the wheel back
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('blur', onBlur)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const sc = Math.min(r.width / W, r.height / H)
            canvas.style.width = `${W * sc}px`
            canvas.style.height = `${H * sc}px`
            // the HUD box is drawn over the canvas, not the page chrome
            const box = hudBoxRef.current
            const root = rootRef.current
            if (box && root) {
                const c = canvas.getBoundingClientRect()
                const rr = root.getBoundingClientRect()
                box.style.left = `${c.left - rr.left}px`
                box.style.top = `${c.top - rr.top}px`
                box.style.width = `${c.width}px`
                box.style.height = `${c.height}px`
            }
        }
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)
        // the proven run is a ~2 s roll of the real sim; compute it off the
        // first paint so opening the tab never stutters
        const t = setTimeout(() => { provenRun(); demoReady = true }, 60)

        if (import.meta.env.DEV) {
            window.__spyTest = {
                probe: () => ({
                    screen: screenRef.current, tick: gs.tick, stage: gs.stage, score: gs.score,
                    lives: gs.lives, missiles: gs.missiles, gunUp: gs.gunUp, end: gs.end, loop: gs.loop,
                    rack: gs.rack, smoke: gs.smoke, oilAmmo: gs.oilAmmo, smokes: gs.smokes.length,
                    phase: gs.phase, heat: gs.player.heat, lock: gs.player.lock,
                    player: { x: gs.player.x, spin: gs.player.spin, dead: gs.player.dead, offT: gs.player.offT, invuln: gs.player.invuln },
                    ents: gs.ents.filter((e) => e.state === 'run')
                        .map((e) => ({ kind: e.type, x: Math.round(e.x), y: Math.round(e.y), crate: e.crate ?? null })),
                    line: gs.line.map((it) => ({ kind: it.type, x: Math.round(it.x), y: it.y, hp: it.hp, build: +it.build.toFixed(2) })),
                    shipped: gs.shipped,
                    boat: { y: Math.round(gs.boat.y), state: gs.boat.state },
                    oils: gs.oils.map((o) => ({ x: Math.round(o.x), y: Math.round(o.y), mine: !!o.mine })),
                    crates: gs.crates.map((c) => ({ kind: c.kind, x: Math.round(c.x), y: Math.round(c.y) })),
                    shots: gs.shots.length, eshots: gs.eshots.length, mslFly: gs.missilesFly.length,
                    board: board(), evLog: evLog.slice(-90),
                    // #7352 the attract hook, visible to QA: which demo segment
                    // is replaying, and whether the deepened plan has landed
                    demo: { seg: demoSeg, at: demoAt, deep: deep ? { done: deep.done, len: deep.script.length } : null },
                }),
                start: startPlay,
                watching: () => watchingRef.current, // #1637 watchcheck: is the prover driving?
                hash: () => stateHash(gs),
                setup: (opts = {}) => {
                    if (screenRef.current !== 'play') return false
                    if (opts.stage !== undefined) {
                        // a stage jump is a scene swap: the road's traffic and
                        // its ordnance do not follow the car into the factory
                        gs.stage = opts.stage; gs.stageT = 0; gs.spawnIdx = 0
                        // …and the table re-resolves with the jump (#7343): a
                        // jump must never fire the previous stage's traffic
                        gs.script = scriptFor(gs.stage, gs.loop)
                        gs.ents.length = 0; gs.eshots.length = 0; gs.oils.length = 0
                        gs.smokes.length = 0; gs.crates.length = 0; gs.shots.length = 0
                        gs.missilesFly.length = 0; gs.bonusT = 0; gs.bonusAlive = false
                        gs.line.length = 0; gs.shipped = 0
                        const inter = STAGES[opts.stage] != null
                            && (STAGES[opts.stage].kind === 'factory' || STAGES[opts.stage].kind === 'river')
                        gs.boat.state = inter ? 'gone' : 'run'
                        if (!inter) { gs.boat.y = -20; gs.boat.t = 0; gs.boat.respawnAt = 0 }
                    }
                    if (opts.player) Object.assign(gs.player, opts.player)
                    if (opts.lives !== undefined) gs.lives = opts.lives
                    if (opts.missiles !== undefined) gs.missiles = opts.missiles
                    if (opts.rack !== undefined) gs.rack = opts.rack
                    if (opts.smoke !== undefined) gs.smoke = opts.smoke
                    if (opts.oilAmmo !== undefined) gs.oilAmmo = opts.oilAmmo
                    evLog.length = 0
                    return true
                },
            }
            mountDbg({
                title: 'SPY HUNTER',
                getState: () => [
                    `${stageLabel(gs.stage)}  stage ${gs.stage + 1}/${STAGES.length}${gs.loop > 0 ? `  LOOP ${gs.loop + 1}` : ''}  lives ${gs.lives}  score ${gs.score}  msl ${gs.missiles}${gs.gunUp ? '  GUN+' : ''}`,
                    `rack ${RACKS[gs.rack]}  smoke ${gs.smoke}  oil ${gs.oilAmmo}  clouds ${gs.smokes.length}`,
                    `car ${gs.player.x.toFixed(0)} spin ${gs.player.spin} offT ${gs.player.offT} heat ${gs.player.heat.toFixed(0)}${gs.player.lock ? ' LOCKED' : ''}  phase ${gs.phase}`,
                    STAGES[gs.stage].kind === 'factory'
                        ? `factory: ${gs.line.length} on the line (${gs.line.map((i) => i.type).join(',') || 'empty'}), ${gs.shipped} shipped, clock ${Math.max(0, STAGES[gs.stage].ticks - gs.stageT)}`
                        : STAGES[gs.stage].kind === 'river'
                            ? (inBridge(gs)
                                ? `bridge: ${gs.ents.filter((e) => e.state === 'run' && e.type === 'rubble').length} rubble, launch in ${Math.max(0, STAGES[gs.stage].bridgeTicks - gs.stageT)}`
                                : `river: ${gs.ents.filter((e) => e.state === 'run').length} on the water, clock ${Math.max(0, STAGES[gs.stage].ticks - gs.stageT)} to the far bank`)
                            : `road: ${gs.ents.filter((e) => e.state === 'run').length} cars, ${gs.oils.length} slicks, boat ${gs.boat.state}@${gs.boat.y.toFixed(0)}`,
                    `screen ${screenRef.current}  paused ${pausedRef.current}  end ${gs.end}`,
                ],
                actions: [
                    {
                        label: 'PROGNOSIS', run: () => {
                            if (gs.end) return `already ${gs.end}`
                            const r = decide(gs)
                            const deadCount = [-66, -44, -22, 0, 22, 44, 66].filter((o) => {
                                const t = Math.max(20, Math.min(200, gs.player.x + o))
                                const c = structuredClone(gs)
                                for (let k = 0; k < 40; k++) {
                                    const inp = { f: false }
                                    if (t > c.player.x + 1) inp.r = true
                                    else if (t < c.player.x - 1) inp.l = true
                                    step(c, inp)
                                    if (c.player.dead > 0 || c.events.some((e) => e.type === 'death')) return true
                                    c.events.length = 0
                                }
                                return false
                            }).length
                            return `decided ${JSON.stringify(r)} — ${deadCount}/7 lanes die in a 40-tick rollout; ${deadCount < 7 ? 'the road still has a living answer' : 'only pure luck survives this tick'}`
                        },
                    },
                    { label: '+1 LIFE', run: () => { gs.lives++; return `lives ${gs.lives}` } },
                    { label: '+3 MISSILES', run: () => { gs.missiles += 3; return `missiles ${gs.missiles}` } },
                    { label: 'CYCLE RACK', run: () => { gs.rack = (gs.rack + 1) % RACKS.length; return `rack ${RACKS[gs.rack]}` } },
                    { label: '+2 SMOKE', run: () => { gs.smoke += 2; return `smoke ${gs.smoke}` } },
                    { label: '+2 OIL', run: () => { gs.oilAmmo += 2; return `oil ${gs.oilAmmo}` } },
                    { label: 'GRANT GUN', run: () => { gs.gunUp = true; return 'rapid gun' } },
                    { label: 'CLEAR OIL', run: () => { gs.oils.length = 0; return 'road clean' } },
                    { label: 'SPAWN BONUS', run: () => { gs.phase = 'bonus'; gs.bonusT = 0; gs.bonusX = undefined; gs.bonusAlive = false; return 'bonus car next' } },
                ],
            })
            let prevB = false, contractSeed = 0
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'spy-hunter',
                buttons: ['left', 'right', 'a', 'b'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame(0)
                    noteAt = gs.tick
                    evLog.length = 0; parts.length = 0
                    keys.l = keys.r = keys.f = keys.m = keys.mEdge = false
                    keys.wEdge = 0
                    pendingRkRef.current = null
                    prevB = false; demoAt = 0
                    fanfareAt = -999; fanfareNote = 0
                    beatScore = 0; beatBlip = 0; beatCadence = 0
                    setMode('play')
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; return }
                    const missile = !!pad.b && !prevB
                    prevB = !!pad.b
                    doSim({ l: !!pad.left, r: !!pad.right, f: !!pad.a, m: missile })
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: gs.end !== null,
                    seed: contractSeed, stage: gs.stage, lives: gs.lives,
                    missiles: gs.missiles, gunUp: gs.gunUp, d: gs.d, hash: stateHash(gs),
                    rack: gs.rack, smoke: gs.smoke, oilAmmo: gs.oilAmmo, loop: gs.loop,
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
        }

        // #1473: production-safe feedback state, every build. SpyHunter's road is a
        // fixed stage script (sim.js: nothing here reads the clock or Math.random) —
        // no per-run seed exists: {tick,score,done,lives,stage}.
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: gs.end != null, lives: gs.lives, stage: gs.stage, loop: gs.loop }))

        return () => {
            unexposeFeedbackState()
            clearTimeout(t)
            if (import.meta.env.DEV) { if (window.__spyTest) delete window.__spyTest; unexposeGame(); unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [setMode])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    const play = screen === 'play'
    return (
        <div ref={rootRef} className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            <div ref={hudBoxRef} className={`absolute pointer-events-none overflow-hidden transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                <div className="absolute inset-x-0 top-0 flex items-center gap-2 sm:gap-3 text-white font-mono text-[10px] sm:text-xs px-2 pt-1">
                    <span ref={setHud('stage')} className="border border-yellow-300/60 text-yellow-200 px-1 sm:px-2 py-0.5 rounded bg-black/40 shrink-0">1</span>
                    <span ref={setHud('loop')} className="border border-cyan-300/60 text-cyan-200 px-1 sm:px-2 py-0.5 rounded bg-black/40 shrink-0 transition-opacity" style={{ opacity: 0 }} />
                    <span className="text-red-300 text-[10px] sm:text-sm shrink-0"><span ref={setHud('lives')}>🚗🚗</span></span>
                    <span ref={setHud('msl')} className="text-cyan-200 font-bold shrink-0">MSL 0</span>
                    <span className="hidden sm:inline text-orange-300/90 shrink-0">HEAT<span className="inline-block w-16 h-2 ml-1 border border-orange-300/60 align-middle"><span ref={setHud('heat')} className="block h-full bg-orange-400" style={{ width: '0%' }} /></span></span>
                    <span ref={setHud('lock')} className="text-red-400 font-bold transition-opacity shrink-0" style={{ opacity: 0 }}>OVERHEAT!</span>
                    <span className="ml-auto text-base sm:text-xl font-bold shrink-0" style={{ textShadow: '0 2px 5px #000' }}><span ref={setHud('score')}>000000</span></span>
                    <span className="text-yellow-200/70 shrink-0"><span ref={setHud('hiscore')}>000000</span></span>
                </div>
                {play && (
                    <div className="absolute inset-x-0 top-7 sm:top-8 flex justify-center gap-1 pointer-events-none">
                        {RACKS.map((r, i) => (
                            <span key={r} ref={setHud('rack' + i)}
                                onPointerDown={() => { pendingRkRef.current = i }}
                                className="pointer-events-auto relative overflow-hidden border px-1.5 py-0.5 rounded font-mono text-[9px] sm:text-[11px] font-bold cursor-pointer"
                                style={{ borderColor: 'rgba(255,255,255,0.3)', color: 'rgba(255,255,255,0.8)', backgroundColor: 'rgba(0,0,0,0.4)' }}>
                                <span ref={setHud('racktxt' + i)}>{r.toUpperCase()}</span>
                                {/* #11059: below 640 px the desktop HEAT bar is
                                    hidden, so the GUN chip wears the heat itself:
                                    a compact strip that fills as heat climbs and
                                    reddens before the cold lock — the phone's own
                                    warning, in the chip-wears-its-state language
                                    #11023 opened. Desktop keeps the labeled bar. */}
                                {i === 0 && <span ref={setHud('gunheat')} data-heat-strip className="sm:hidden absolute inset-x-0 bottom-0 h-[2px] bg-orange-400" style={{ width: '0%' }} />}
                            </span>
                        ))}
                    </div>
                )}
                <div ref={setHud('toast')} className="absolute inset-x-0 top-1/3 text-center text-yellow-100 font-mono font-bold text-xl transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 12px #a60' }} />
                {/* the beat (#7242 stage 4): MISSION COMPLETE — the tally and
                    the loop it feeds, over the world's slow drift */}
                <div ref={setHud('beat')} className="absolute inset-0 flex flex-col items-center justify-center text-center font-mono transition-opacity duration-300" style={{ opacity: 0 }}>
                    <div className="text-3xl sm:text-5xl font-black text-green-300 px-2" style={{ textShadow: '0 4px 0 #123, 0 10px 24px #000' }}>MISSION COMPLETE</div>
                    <div className="mt-2 text-yellow-200 font-bold text-lg sm:text-2xl" style={{ textShadow: '0 2px 5px #000' }}><span ref={setHud('beatscore')}>0 PTS</span></div>
                    <div className="mt-1 text-cyan-200/90 font-bold text-xs sm:text-base tracking-widest"><span ref={setHud('beatloop')}>LOOP 2 NEXT</span></div>
                </div>
            </div>

            {screen === 'attract' && (
                <>
                    <div className="absolute inset-0 bg-black/55 pointer-events-none" />
                    <div className="absolute inset-x-0 top-6 text-center pointer-events-none">
                        <h1 className="text-4xl font-black text-yellow-300" style={{ textShadow: '0 4px 0 #620, 0 10px 24px #000' }}>SPY HUNTER</h1>
                        <p className="text-white font-mono font-bold mt-4 animate-pulse">{PRESS}</p>
                        <span className="block mt-2 text-xs text-white/50 tracking-widest">{WATCH_ATTRACT_HINT}</span>
                        <AttractMessage className="text-cyan-100/80 mt-3 px-8" messages={MESSAGES} />
                    </div>
                </>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-yellow-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${end.win ? 'text-green-300' : 'text-red-400'}`}>{end.win ? 'MISSION COMPLETE!' : 'GAME OVER'}</h2>
                    <p className="text-lg mb-4">{end.score} pts{end.win ? ' — campaign cleared' : ''}</p>
                    <div className="bg-black/50 border border-yellow-400/40 rounded-lg p-4 w-80 max-w-full text-sm">
                        <div className="text-yellow-300 font-bold mb-1 tracking-widest">HALL OF FAME</div>
                        {board().map((r, i) => (
                            <div key={i} className="flex justify-between gap-2"><span>{i + 1}.</span><span>{r.date}</span><span>{r.score}</span></div>
                        ))}
                    </div>
                    <p className="mt-5 animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'SPY HUNTER')} onResume={handleResume} />}
            {/* #1637 WATCH — the prover drives the stage; any key or tap takes over. */}
            {play && watching && (
                <WatchToast className="fixed z-50" />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {play && !paused && (
                <div className="fixed z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + var(--rail-w, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default SpyHunterGame
