// PICK RUSH — the arcade shell and painter. The rules live in ./sim.js (pure,
// seeded); this file only draws it and wires input, audio, the pad, the pause
// screen and the harness hooks. Look: a night-shift sorting warehouse at the
// original's 426×240, `imageSmoothingEnabled = false` — hazard stripes, caged
// lamps, a rubber tread belt, sheet-metal bins and two gantry cranes.
//
// The renderer's ONLY spatial contract is `screen = world` (no camera): every
// sim coordinate lands on the canvas at the same number, which is what
// pickcheck samples to prove the drawn claw and cargo sit where the physics
// says they are, after every real keystroke.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { AMB_ZONES, zoneForShift, fireAt } from './ambience'
import { BIN_VIS, makeBinVis, stepBinVis, pushBinKind, dropVoice, makeWhip, stepWhip, whipTarget, makeCraneVis, stepCrane, makeFeatherCue, stepFeatherCue, catchRing, slamTell, travelTell, jawWarn, craneAim, ringClaim, RING_OK, RING_OFF, BARREL_CORE, bestTakeWindow, raceChipRead, cardRaceRead, quotaRead } from './visuals'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { createEpisode, saveEpisode, episodeStats } from '../../utils/robot/episode.js'
import { decodePad } from '../../utils/recording.js'
import {
    makeGame, step, autopilot,
    VIEW_W, VIEW_H, RAIL_Y, BELT_Y, BELT_END,
    BIN_TOP, FLOOR_Y, SHIFT_TICKS, FUSES, GRAB_DX,
    BINS, KINDS, SHIFTS, WAVES,
} from './sim.js'

const SIM_MS = 1000 / 60

// signature paint per kind — body cores are all mutually distinct so the
// harness can prove each cargo type is painted exactly where the sim puts it
const CORE = {
    crate: '#a06a34', can: '#e0a030', barrel: BARREL_CORE,
    bottle: '#ff5ce0', coil: '#43d67c', scrap: '#8b8f98',
}
const TAG = { crate: '#3fd8ff', can: '#ffb03a', barrel: '#ffb03a', bottle: '#ff4fd8', coil: '#5dff8f', scrap: '#ff5a4f' }
const BIN_TAG = ['#3fd8ff', '#ffb03a', '#ff4fd8', '#5dff8f', '#ff5a4f']
// I-beam upright centres on the bin-gap lines (#10025): the rack painter and
// the lamp-light pass both need them, so they live here once.
const RACK_COLS = [33, 105, 177, 249, 321, 393]
const ARM_SKIN = ['#7ec8ff', '#ffb347']
const ARM_DARK = ['#173042', '#3a2408']
const CABLE = '#cfd8e3'

const srand = (seed) => {
    let s = seed >>> 0
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
}
const circle = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2) }
// pre-generated backdrop columns (deterministic; zero RNG at draw time)
const bgCache = {}
const bgSet = (key, count, fn) => {
    if (bgCache[key]) return bgCache[key]
    const out = []
    const rnd = srand(7717)
    for (let i = 0; i < count; i++) out.push(fn(rnd, i))
    return (bgCache[key] = out)
}

// #10025 gap 2: the lamp story reaches the cargo itself. Same law as the
// upright rim in paintLamps (gap 1) — the nearest of the three caged lamps,
// a warm edge on the facing side, gone past ~56 px — so a piece riding the
// line visibly carries the hall light instead of reading as a flat stamp.
// Paint-only: the sim, the state hash and every gate never see it (#1142).
const lampRim = (x, tick) => {
    let best = null
    for (const L of bgSet('lamp', 3, (r) => [50 + Math.floor(r() * 320), r()])) {
        const d = L[0] + Math.sin(tick * 0.012 + L[1] * 9) * 2.4 - x
        if (Math.abs(d) > 56 || (best && Math.abs(d) >= Math.abs(best.d))) continue
        best = { d, L }
    }
    if (!best) return null
    const flick = 0.75 + 0.25 * Math.abs(Math.sin(tick * 0.11 + best.L[1] * 20))
    return { dir: best.d > 0 ? 1 : -1, a: (1 - Math.abs(best.d) / 56) * 0.2 * flick }
}

// one item sprite, centered on (x, y). seed > 0 adds per-piece shading
// (deterministic from the piece id, zero RNG at draw time); rim is a lampRim
// verdict painted last so the edge facing the lamp catches the hall light.
const drawItem = (ctx, kind, x, y, rot, tiny = false, squashY = 1, seed = 0, rim = null) => {
    const s = tiny ? 0.5 : 1
    const shade = !tiny && seed > 0
    const r = shade ? srand((seed * 2654435761) >>> 0) : null
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s * squashY)
    if (kind === 'crate') {
        ctx.fillStyle = '#6e4a26'; ctx.fillRect(-7, -6, 14, 12)
        ctx.fillStyle = CORE.crate; ctx.fillRect(-6, -5, 12, 10)
        ctx.strokeStyle = '#54371b'; ctx.lineWidth = 1
        ctx.beginPath(); ctx.moveTo(-6, -5); ctx.lineTo(6, 5); ctx.moveTo(6, -5); ctx.lineTo(-6, 5); ctx.stroke()
        if (shade) {
            // per-piece grain: one or two plank seams across the core, a
            // chipped corner and a lit top inner edge — no two crates alike
            ctx.fillStyle = 'rgba(84,55,27,0.5)'
            const gy = -4 + Math.floor(r() * 8)
            ctx.fillRect(-6, gy, 12, 1)
            if (r() < 0.5) ctx.fillRect(-6, gy < 0 ? gy + 3 : gy - 3, 12, 1)
            ctx.fillStyle = '#0a1622'
            ctx.fillRect(r() < 0.5 ? -7 : 5, r() < 0.5 ? -6 : 4, 2, 2)
            ctx.fillStyle = 'rgba(255,235,190,0.16)'; ctx.fillRect(-6, -5, 12, 1)
        }
        ctx.fillStyle = TAG.crate; ctx.fillRect(-2.5, -2.5, 5, 5)
        ctx.fillStyle = '#0a1622'; ctx.fillRect(-1.5, -1.5, 3, 3)
        if (rim) {
            ctx.fillStyle = `rgba(255,214,130,${rim.a})`
            ctx.fillRect(rim.dir > 0 ? 6 : -7, -6, 1, 12)
            ctx.fillStyle = `rgba(255,214,130,${rim.a * 0.45})`
            ctx.fillRect(rim.dir > 0 ? 4 : -6, -6, 2, 12)
            ctx.fillStyle = `rgba(255,214,130,${rim.a * 0.7})`
            ctx.fillRect(rim.dir > 0 ? 0 : -7, -6, 7, 1)
        }
    } else if (kind === 'can') {
        ctx.fillStyle = '#8a6216'; ctx.fillRect(-5, -8, 10, 16)
        ctx.fillStyle = CORE.can; ctx.fillRect(-4.5, -7, 9, 14)
        ctx.fillStyle = 'rgba(255,235,190,0.5)'; ctx.fillRect(-4.5, -7, 2.5, 14)
        ctx.fillStyle = '#8a6216'; ctx.fillRect(-5, -4, 10, 2); ctx.fillRect(-5, 3, 10, 2)
        ctx.fillStyle = '#3a2808'; ctx.fillRect(-2, -8, 4, 1.5)
        if (shade) {
            // a rolled seam at a seeded station and one shoulder dent
            ctx.fillStyle = 'rgba(58,40,8,0.45)'
            ctx.fillRect(-3 + Math.floor(r() * 7), -7, 1, 14)
            ctx.fillStyle = 'rgba(58,40,8,0.5)'
            ctx.fillRect(r() < 0.5 ? -4.5 : 3, -6 + Math.floor(r() * 4), 1.5, 2)
        }
        if (rim) {
            ctx.fillStyle = `rgba(255,214,130,${rim.a})`
            ctx.fillRect(rim.dir > 0 ? 4 : -5, -8, 1, 16)
            ctx.fillStyle = `rgba(255,214,130,${rim.a * 0.45})`
            ctx.fillRect(rim.dir > 0 ? 2 : -4, -8, 2, 16)
        }
    } else if (kind === 'barrel') {
        ctx.rotate(rot || 0)
        ctx.fillStyle = '#7c5a1c'; circle(ctx, 0, 0, 7.5); ctx.fill()
        ctx.fillStyle = CORE.barrel; circle(ctx, 0, 0, 6.5); ctx.fill()
        ctx.strokeStyle = 'rgba(60,42,12,0.9)'; ctx.lineWidth = 2
        ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.stroke()
        ctx.fillStyle = '#3a2808'
        for (let i = 0; i < 4; i++) {
            const a = i * Math.PI / 2
            ctx.fillRect(Math.cos(a) * 5.5 - 1, Math.sin(a) * 5.5 - 1, 2, 2)
        }
        if (shade) {
            // stave seams at seeded angles — part of the barrel, so they
            // turn with it like the rivets do
            ctx.strokeStyle = 'rgba(60,42,12,0.5)'; ctx.lineWidth = 1
            for (let i = 0; i < 3; i++) {
                const a = r() * Math.PI * 2
                ctx.beginPath()
                ctx.moveTo(Math.cos(a) * 4.8, Math.sin(a) * 4.8)
                ctx.lineTo(Math.cos(a) * 6.6, Math.sin(a) * 6.6)
                ctx.stroke()
            }
        }
        ctx.fillStyle = TAG.barrel; ctx.fillRect(-1.5, -1.5, 3, 3)
        if (rim) {
            // the rim is world-space: undo the roll so the lamp side stays lit
            ctx.save(); ctx.rotate(-(rot || 0))
            const c = rim.dir > 0 ? 0 : Math.PI
            ctx.strokeStyle = `rgba(255,214,130,${rim.a})`; ctx.lineWidth = 1.4
            ctx.beginPath(); ctx.arc(0, 0, 6.9, c - 1.1, c + 1.1); ctx.stroke()
            ctx.strokeStyle = `rgba(255,214,130,${rim.a * 0.45})`; ctx.lineWidth = 2
            ctx.beginPath(); ctx.arc(0, 0, 5.4, c - 0.8, c + 0.8); ctx.stroke()
            ctx.restore()
        }
    } else if (kind === 'bottle') {
        ctx.fillStyle = '#8a2470'; ctx.fillRect(-3.5, -4, 7, 13)
        ctx.fillStyle = CORE.bottle; ctx.fillRect(-3, -3, 6, 11)
        ctx.fillStyle = '#8a2470'; ctx.fillRect(-1.5, -9, 3, 6)
        ctx.fillStyle = CORE.bottle; ctx.fillRect(-1, -8.5, 2, 5)
        ctx.fillStyle = '#e8d8b0'; ctx.fillRect(-1.5, -10, 3, 2)
        ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-2.4, -1.5, 1.4, 7)
        ctx.fillStyle = '#fff'; ctx.fillRect(-3, 1, 6, 3)
        ctx.fillStyle = '#701858'; ctx.fillRect(-2, 2, 4, 1)
        if (shade) {
            // a seeded fill line above the label — the glass carries its own level
            ctx.fillStyle = 'rgba(112,24,88,0.55)'
            ctx.fillRect(-3, -2 + Math.floor(r() * 3), 6, 1)
        }
        if (rim) {
            ctx.fillStyle = `rgba(255,214,130,${rim.a})`
            ctx.fillRect(rim.dir > 0 ? 2.5 : -3.5, -4, 1, 13)
            ctx.fillStyle = `rgba(255,214,130,${rim.a * 0.45})`
            ctx.fillRect(rim.dir > 0 ? 0.5 : -2.5, -4, 2, 13)
        }
    } else if (kind === 'coil') {
        ctx.strokeStyle = '#1d6b3c'; ctx.lineWidth = 5
        circle(ctx, 0, 0, 5.5); ctx.stroke()
        ctx.strokeStyle = CORE.coil; ctx.lineWidth = 3.4
        circle(ctx, 0, 0, 5.5); ctx.stroke()
        ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1
        circle(ctx, 0, 0, 6.4); ctx.stroke()
        ctx.fillStyle = '#0c2415'; circle(ctx, 0, 0, 3); ctx.fill()
        ctx.fillStyle = TAG.coil; ctx.fillRect(-1.4, -7, 2.8, 2.4)
        if (shade) {
            // one darker winding gap at a seeded angle on the coil
            const a = r() * Math.PI * 2
            ctx.strokeStyle = 'rgba(12,36,21,0.65)'; ctx.lineWidth = 3.4
            ctx.beginPath(); ctx.arc(0, 0, 5.5, a, a + 0.45); ctx.stroke()
        }
        if (rim) {
            const c = rim.dir > 0 ? 0 : Math.PI
            ctx.strokeStyle = `rgba(255,214,130,${rim.a})`; ctx.lineWidth = 1.6
            ctx.beginPath(); ctx.arc(0, 0, 6.2, c - 1.1, c + 1.1); ctx.stroke()
        }
    } else {
        ctx.fillStyle = '#5c6068'; circle(ctx, 0, 0, 6.5); ctx.fill()
        ctx.fillStyle = CORE.scrap; circle(ctx, 0, 0, 5); ctx.fill()
        ctx.fillStyle = '#3a3d44'
        for (let i = 0; i < 6; i++) {
            ctx.save(); ctx.rotate(i * Math.PI / 3)
            ctx.fillRect(-1.6, -8, 3.2, shade ? 2 + Math.round(r() * 1.6) : 3)
            ctx.restore()
        }
        if (shade) {
            // one rust freckle at a seeded station
            ctx.fillStyle = 'rgba(122,74,38,0.5)'
            circle(ctx, -2 + r() * 4, -2 + r() * 4, 1.2); ctx.fill()
        }
        ctx.fillStyle = '#22242a'; circle(ctx, 0, 0, 1.8); ctx.fill()
        if (rim) {
            const c = rim.dir > 0 ? 0 : Math.PI
            ctx.strokeStyle = `rgba(255,214,130,${rim.a})`; ctx.lineWidth = 1.4
            ctx.beginPath(); ctx.arc(0, 0, 6.2, c - 1.1, c + 1.1); ctx.stroke()
        }
        ctx.fillStyle = 'rgba(150,90,40,0.6)'; ctx.fillRect(1, -3, 2.6, 2.2)
    }
    ctx.restore()
}

// #6050 contact shadow: belt-seated pieces rode the 1px top lip with nothing
// under them — the #5567 shelf columns got per-column seating shadows and the
// belt got none, so cargo floated in a still. A seeded dark band seats each
// belt-riding piece on the tread: a 1px contact row at the footprint plus a
// 1px spill row a seeded pixel wider, in the belt's own 1px-band language
// (hard edges, no blur). Seeded per piece id through srand (zero RNG at draw
// time) so a piece keeps its shadow shape all ride and never flickers.
// Painter-only: sim, cadence, state hashes untouched.
const contactShadow = (ctx, it) => {
    const K = KINDS[it.kind]
    const px = Math.round(it.x), bottom = Math.round(it.y) + K.h / 2 // same anchor drawItem seats on
    const r = srand(it.id * 31 + 7)
    const j = Math.floor(r() * 2) // 0..1 seeded spill jitter, stable per piece
    ctx.fillStyle = 'rgba(0,0,0,0.70)'
    ctx.fillRect(px - K.w / 2 + 1, bottom, K.w - 2, 1)
    ctx.fillStyle = 'rgba(0,0,0,0.45)'
    ctx.fillRect(px - K.w / 2 - 1 + j, bottom + 1, K.w + 1, 1)
    // #11485 — warm bounce: the lit tread under a seated piece returns a hair
    // of amber, so cargo sits IN the lamp light on the line instead of on black
    ctx.fillStyle = 'rgba(255,190,90,0.14)'
    ctx.fillRect(px - K.w / 2 + 2, bottom + 2, K.w - 4, 1)
}

const PICK_ATTRACT = [
    'CONVEYOR LIVE — SORT EVERY PIECE BEFORE THE WHISTLE',
    'A LOWERS THE CLAW — GRAB, HOIST, DROP IT IN ITS BIN',
    'ARROWS DRIVE THE GANTRY · DOWN FEATHERS A CARGO DROP',
    'GLASS BOTTLES ARE FRAGILE — SLAM DROPS SMASH THEM',
    'BARRELS ROLL — GRAB ONE OFF-AXIS AND THE CLAW SLIPS',
    'MISS THE END OF THE LINE: −50 AND YOUR COMBO DIES',
    'CLEAR THE QUOTA BEFORE THE SHIFT CLOCK RUNS DRY',
    'THREE BAD PLACES ON THE FLOOR AND YOU ARE FIRED',
    'P: TWO HUMANS ON ONE BELT · C: RACE THE FOREMAN (CPU)',
]

const PickRushGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    // #6048: on attract the shift-clear announcement cycles as its own message
    // in the attract card stack instead of painting a canvas plate + toast that
    // crowd the sign. demoRewind resets the cycle on every demo run.
    const [attractMsgs, setAttractMsgs] = useState(PICK_ATTRACT)
    const [watching, setWatching] = useState(false) // #1637 WATCH: pickcheck's autopilot runs seat 1
    const watchingRef = useRef(false)
    const [canWatch, setCanWatch] = useState(false) // #2764 over card: a banked take exists → offer the reel
    const watchRef = useRef(null) // bridges the pill to the loop's watchTake
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const humanSeat2Ref = useRef(false)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.pickrushStage = '1'
        canvas.width = VIEW_W * 2; canvas.height = VIEW_H * 2
        canvas.className = 'block w-full h-full'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false
        ctx.scale(2, 2)

        let gs = makeGame(1337, 2)
        let raf = 0, last = 0, acc = 0
        let demoAt = 0
        let demoSpin = 0 // #2755 attract repertoire: a curated seed rotation, not a counter
        let shake = 0, flash = 0
        let musicZone = 0
        let contractSeed = 4242
        const parts = []
        const landings = []
        const waveCues = [] // #2223 wave-cue ledger {name, fam, wi, step, tick} for the gate
        const binVis = makeBinVis(BINS.length) // #2678 per-bin fill meter + full lamp (render-only)
        const whips = [makeWhip(), makeWhip()] // #2678 cable whip spring, one per seat
        const craneVis = [makeCraneVis(), makeCraneVis()] // #2755 carriage inertia, render-only
        const featherVis = makeFeatherCue() // #2755 first-shift feather lesson, render-only
        let boost = 0
        let attractAt = 0
        const keys = { left: false, right: false, down: false }
        const keys2 = { left: false, right: false, down: false }
        let edgeA = false, edgeB = false, edge2A = false
        const evLog = []
        const perfectRun = { n: 0, list: [] } // #2742 — PERFECT shifts banked this run (over-card tally + gate eye)
        let overAt = 0

        // #2734 Plaicraft episode recorder — every played shift banks as a
        // labelled grasp-and-place episode through the #1141 kit: seed, one
        // pad per seat per tick, checkpoint hashes, and the label track (the
        // sim's own judging verdict per drop). Recording sits OUTSIDE the sim
        // (same law as the #2678 whip spring): hashes untouched, attract never
        // records, storage failure degrades to silence (episode = null).
        let episode = null
        let epHits = 0, epMisses = 0, lastBank = null
        const LABEL_OK = { drop: true, wrong: false, shatter: false, slip: false } // the sim's judging law: drop = tagged bin
        const beginEpisode = () => {
            try {
                episode = createEpisode({
                    gameId: 'pick-rush', method: 'dpad', seed: gs.seed >>> 0, players: gs.players,
                    // resolved at STOP (seats flip mid-run): seat 0 is your claw
                    // unless the proven brain still holds it; seat 1 is a partner
                    // only if P opened it for a human.
                    sources: () => [
                        { kind: watchingRef.current ? 'model' : 'human' },
                        { kind: humanSeat2Ref.current ? 'human' : 'cpu' },
                    ],
                    task: 'pick-rush-shift',
                })
            } catch { episode = null }
            epHits = 0; epMisses = 0
        }
        const recordTick = (pads) => {
            if (!episode) return
            try {
                const labels = []
                for (const e of gs.ev) {
                    const ok = LABEL_OK[e.type]
                    if (ok === undefined) continue
                    const l = { ok, why: e.type } // why: drop|wrong|shatter|slip
                    if (e.kind !== undefined) l.kind = e.kind
                    if (typeof e.seat === 'number' && e.seat >= 0) l.seat = e.seat
                    if (e.bin !== undefined) l.bin = e.bin
                    if (e.pts !== undefined) l.pts = e.pts
                    labels.push(l)
                    if (ok) epHits++; else epMisses++
                }
                // hash rides the post-step state (gs.hash is stamped by step
                // itself) — checkpoint t must hold what replay sees after t pads
                episode.addTick(pads, null, gs.hash, null, null, labels)
            } catch { episode = null }
        }
        const closeEpisode = (won) => {
            if (!episode) return
            try {
                const file = episode.finish({ success: won, score: gs.score, finalHash: gs.hash })
                lastBank = { ticks: file.ticks, hits: epHits, misses: epMisses, file }
                saveEpisode(file)
            } catch { /* storage full — the take rides on localStorage policy */ }
            episode = null
        }

        // #2764 brag reel — the over card offers the take's best 10 s back.
        // The sim is seed+pads deterministic (#1142/#2734), so a replay is a
        // RE-RUN of the file's own world: makeGame(seed), instant pre-roll on
        // the file's pads to the window start, then the normal painter steps
        // one tick per frame to the window end. Outside the sim's book: no
        // recorder, no store, no hash — same law as the #2678 whip spring.
        let rp = null // { file, start, end, focus, pts, at } while the reel rolls
        const watchTake = (file) => {
            const win = bestTakeWindow(file)
            if (!win) return false
            try {
                gs = makeGame(file.seed >>> 0, file.players || 1)
                const padsAt = (t) => file.slots.map((sl) => decodePad(sl.pads[t], file.method))
                for (let t = 0; t < win.start - 1; t++) step(gs, padsAt(t))
                parts.length = 0; landings.length = 0; boost = 0 // the reel starts clean
                gs.ev.length = 0 // the pre-roll paints nothing (the #2755 law)
                rp = { file, ...win, at: 0 }
                setMode('replay')
                audioController.playTone(880, 0.08, 'square', 0.05)
                audioController.playTone(1320, 0.1, 'square', 0.05, 0.09)
                return true
            } catch { rp = null; return false }
        }
        watchRef.current = () => !!(lastBank && watchTake(lastBank.file)) // #2764 the pill's hand

        const say = (msg, col = '#ffd23f') => {
            hudRef.current.toast && (hudRef.current.toast.textContent = msg)
            hudRef.current.toast && (hudRef.current.toast.style.color = col)
            hudRef.current.toastT = 90
        }

        // belt motor: one quiet band-passed noise loop whose pitch tracks belt
        // speed — the factory floor hum under everything else. #2234 adds a
        // sub-harmonic sine that only the later zones wake, and per-shift
        // depth: the same room hums LOUDER as the night wears on.
        const hum = { src: null, gain: null, filter: null, sub: null, subGain: null }
        const ensureHum = () => {
            if (hum.src || !audioController.ctx || audioController.muted) return
            const actx = audioController.ctx, sr = actx.sampleRate
            const buf = actx.createBuffer(1, sr, sr)
            const d = buf.getChannelData(0)
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
            const src = actx.createBufferSource(); src.buffer = buf; src.loop = true
            const filter = actx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 160
            const gain = actx.createGain(); gain.gain.value = 0
            src.connect(filter); filter.connect(gain); gain.connect(actx.destination)
            src.start()
            const sub = actx.createOscillator(); sub.type = 'sine'; sub.frequency.value = 46
            const subGain = actx.createGain(); subGain.gain.value = 0
            sub.connect(subGain); subGain.connect(actx.destination)
            sub.start()
            hum.src = src; hum.gain = gain; hum.filter = filter; hum.sub = sub; hum.subGain = subGain
        }
        const setHum = (on, spd, zone = 0) => {
            if (!hum.gain) return
            const t = audioController.ctx.currentTime
            const z = AMB_ZONES[Math.min(zone, AMB_ZONES.length - 1)]
            hum.gain.gain.setTargetAtTime(on && !audioController.muted ? z.hum : 0, t, 0.12)
            hum.subGain.gain.setTargetAtTime(on && !audioController.muted ? z.sub : 0, t, 0.18)
            hum.sub.frequency.setTargetAtTime(42 + spd * 12, t, 0.2)
            hum.filter.frequency.setTargetAtTime(120 + spd * 110, t, 0.12)
        }

        // ambience cue player (#2234): named scheduled events from ambience.js,
        // mixed LOW — the floor is always quieter than the crane.
        const ambFired = []
        const playAmb = (cue) => {
            if (cue === 'beep') {
                audioController.playTone(880, 0.06, 'sine', 0.016)
                audioController.playTone(830, 0.06, 'sine', 0.014, 0.16) // detuned = distance
            } else if (cue === 'roll') {
                audioController.playNoise(0.09, 0.018)
                audioController.playTone(70, 0.13, 'sine', 0.028, 0.03)   // far metal thud
            } else if (cue === 'hiss') {
                audioController.playSweep(1600, 900, 0.18, 'triangle', 0.022)
                audioController.playNoise(0.14, 0.016, null)
            } else if (cue === 'chatter') {
                audioController.playTone(220, 0.02, 'square', 0.018)
                audioController.playTone(220, 0.02, 'square', 0.018, 0.05)
                audioController.playTone(180, 0.02, 'square', 0.018, 0.1)
            }
            if (ambFired.length < 48) ambFired.push({ cue, tick: gs.tick, shift: gs.shift })
        }

        const burst = (x, y, n, col, spd = 3, up = -1) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2, sp = 0.5 + Math.random() * spd
                parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + up, t: 0, col, g: 0.14 })
            }
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 240) evLog.splice(0, evLog.length - 240)
            for (const e of evts) {
                if (e.type === 'grab') {
                    audioController.playSweep(420, 760, 0.09, 'square', 0.05); burst(e.x, e.y ?? BELT_Y - 8, 3, '#cfd8e3', 1.4)
                    if (e.seat === 1) { audioController.playTone(880, 0.05, 'square', 0.035); audioController.playTone(560, 0.07, 'square', 0.035, 0.05) }
                }
                else if (e.type === 'release') audioController.playNoise(0.07, 0.05)
                else if (e.type === 'drop') {
                    audioController.playTone(660 + Math.min(6, e.combo) * 90, 0.07, 'square', 0.06)
                    audioController.playTone(990 + Math.min(6, e.combo) * 90, 0.12, 'square', 0.05, 0.07)
                    // the sheet-metal thud (#2214) now rings PER BIN (#2739):
                    // dropVoice picks the bin's own note + gain, and combo ≥ 4
                    // adds a bright double-tink so the streak is audible too.
                    const bi = e.bin ?? BINS.findIndex((bn) => e.x >= bn.x && e.x <= bn.x + bn.w)
                    const dv = dropVoice(bi, e.combo)
                    audioController.playTone(dv.hz, 0.06, 'square', dv.gain)
                    if (dv.double) {
                        audioController.playTone(2093, 0.05, 'sine', 0.03)
                        audioController.playTone(2637, 0.05, 'sine', 0.022, 0.06)
                    }
                    burst(e.x, BIN_TOP, 5, TAG[e.kind], 2)
                    if (bi >= 0) pushBinKind(binVis[bi], e.kind) // what landed, remembered (#2739)
                    if (landings.length < 8) landings.push({ kind: e.kind, x: e.x, t: 0, bin: bi })
                    shake = Math.max(shake, 1.6)
                    if (e.combo >= 4) say(`COMBO ×${e.combo}`, '#ffd23f')
                }
                else if (e.type === 'miss') { audioController.playSweep(240, 120, 0.2, 'sawtooth', 0.06); shake = 4 }
                else if (e.type === 'wrong') { audioController.playTone(180, 0.12, 'square', 0.08); audioController.playTone(140, 0.18, 'square', 0.08, 0.1); shake = 6; flash = 8; burst(e.x, BIN_TOP, 8, '#ff5a4f', 2.4) }
                else if (e.type === 'break') {
                    audioController.playNoise(0.18, 0.09); audioController.playSweep(1600, 300, 0.22, 'triangle', 0.06)
                    // shards ring after the crash (#2214) — three bright after-tinkles
                    audioController.playTone(2637, 0.08, 'sine', 0.03, 0.06)
                    audioController.playTone(3520, 0.07, 'sine', 0.022, 0.11)
                    audioController.playTone(4186, 0.09, 'sine', 0.018, 0.17)
                    shake = 7; flash = 10
                    for (let i = 0; i < 14; i++) {
                        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, sp = 1 + Math.random() * 3.4
                        parts.push({ x: e.x, y: BIN_TOP, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, col: '#ff9dec', g: 0.2 })
                    }
                }
                else if (e.type === 'slip') { audioController.playSweep(900, 500, 0.1, 'sawtooth', 0.05); burst(e.x, e.y, 3, '#9aa4b0', 1.2) }
                else if (e.type === 'wave') {
                    // the line changes character — the cue's VOICE changes with it
                    // (#2214): glass shimmers high, heavies knock low, scrap gets
                    // grit, steady keeps the bright two-note twinkle.
                    // #2223: the cue's PITCH rides the line position too — each
                    // later wave in the shift's cycle steps a whole tone up, so
                    // the number of waves already rung is audible as well as
                    // visible, and the motif resets when the line wraps.
                    const fam = e.family || 'steady'
                    const wi = Math.min(2, Math.max(0, e.wi | 0))
                    const stepHz = Math.pow(2, (wi * 2) / 12)
                    if (waveCues.length < 24) waveCues.push({ name: e.name, fam, wi, step: Math.round(stepHz * 1000) / 1000, tick: gs.tick })
                    if (fam === 'glass') {
                        audioController.playTone(1568 * stepHz, 0.05, 'sine', 0.035)
                        audioController.playTone(2093 * stepHz, 0.06, 'sine', 0.03, 0.05)
                        audioController.playTone(2637 * stepHz, 0.09, 'sine', 0.025, 0.1)
                    } else if (fam === 'heavy') {
                        audioController.playTone(196 * stepHz, 0.09, 'square', 0.06)
                        audioController.playTone(147 * stepHz, 0.13, 'square', 0.06, 0.09)
                        audioController.playNoise(0.05, 0.04)
                    } else if (fam === 'grim') {
                        audioController.playNoise(0.06, 0.045)
                        audioController.playSweep(320 * stepHz, 480 * stepHz, 0.08, 'sawtooth', 0.045, null, 0.07)
                    } else {
                        audioController.playTone(784 * stepHz, 0.05, 'triangle', 0.04)
                        audioController.playTone(1175 * stepHz, 0.07, 'triangle', 0.035, 0.06)
                    }
                }
                else if (e.type === 'perfect') {
                    // #2742 — mastery pays: a rising triangle sparkle that sits
                    // ON TOP of the whistle (which the 'shift' event rings in the
                    // same tick), so the clean sheet reads as extra, not instead.
                    audioController.playTone(1046, 0.07, 'triangle', 0.05)
                    audioController.playTone(1318, 0.07, 'triangle', 0.05, 0.08)
                    audioController.playTone(1568, 0.07, 'triangle', 0.05, 0.16)
                    audioController.playTone(2093, 0.16, 'triangle', 0.045, 0.26)
                    perfectRun.n++
                    perfectRun.list.push({ seat: e.seat, shift: e.shift, pts: e.pts, tick: gs.tick })
                    shake = Math.max(shake, 3)
                    for (let i = 0; i < 14; i++) {
                        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.8, sp = 1 + Math.random() * 2.6
                        parts.push({ x: e.x ?? VIEW_W / 2, y: VIEW_H / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6, t: 0, col: i % 3 ? '#ffd23f' : '#fff3c4', g: 0.1 })
                    }
                }
                else if (e.type === 'shift') {
                    // #2234: the bed steps with the night — an air-brake whoosh
                    // under the whistle as the line gears up.
                    audioController.playNoise(0.2, 0.04)
                    audioController.playSweep(620, 150, 0.3, 'sawtooth', 0.022)
                    audioController.playSweep(940, 1180, 0.16, 'triangle', 0.07)
                    audioController.playSweep(1180, 920, 0.2, 'triangle', 0.07, 0.2)
                    audioController.playTone(523, 0.1, 'square', 0.07)
                    audioController.playTone(659, 0.1, 'square', 0.07, 0.32)
                    audioController.playTone(784, 0.2, 'square', 0.07, 0.43)
                    // #6048: on attract the demo's shift clear rides the attract
                    // cycle as its own message — the canvas plate and the toast
                    // are the play-screen channels and would crowd the sign.
                    if (screenRef.current === 'attract') {
                        const line = `SHIFT ${e.shift + 1} CLEAR — LINE SPEED UP`
                        setAttractMsgs((ms) => (ms.includes(line) ? ms : [...ms, line]))
                    } else {
                        say(`SHIFT ${e.shift + 1} CLEAR — LINE SPEED UP`, '#5dff8f')
                    }
                    boost = 52
                }
                else if (e.type === 'fire') { audioController.playDeath(); shake = 9; flash = 12 }
                else if (e.type === 'win') { audioController.playFanfare(); say('CONTRACT COMPLETED!', '#ffd23f') }
            }
        }

        const finish = () => {
            const won = gs.end === 'win'
            overAt = performance.now()
            closeEpisode(won) // #2734 bank the take before the card paints
            setCanWatch(!!lastBank) // #2764 the reel offer appears with a banked take
            setEnd({
                won,
                score: gs.score,
                best: gs.bestCombo,
                shift: gs.shift + 1,
                reason: gs.endReason,
            })
            const board = (() => { try { return JSON.parse(localStorage.getItem('pickrush.board') || '[]') } catch { return [] } })()
            if (gs.score > 0) localStorage.setItem('pickrush.board', JSON.stringify([...board, { score: gs.score, shift: gs.shift + 1, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            watchingRef.current = false; setWatching(false) // #1637 the shift ends in your hands
            setMode('over')
        }

        const livePads = () => {
            // #1637 WATCH: seat 1 takes pickcheck's shift-clearing brain — the
            // same call the attract demo drives and autopilot(gs, 0) proves with,
            // re-deciding from live state every tick. Seat 2 keeps what it had
            // (a human partner, or the rival's own autopilot).
            const p1 = watchingRef.current
                ? autopilot(gs, 0)
                : { left: keys.left, right: keys.right, down: keys.down, a: edgeA, b: edgeB }
            const pads = [p1]
            if (gs.players > 1) {
                pads.push(humanSeat2Ref.current
                    ? { left: keys2.left, right: keys2.right, down: keys2.down, a: edge2A, b: false }
                    : autopilot(gs, 1))
            }
            return pads
        }

        const whipSim = () => {
            for (let s = 0; s < gs.arms.length; s++) {
                stepWhip(whips[s], whipTarget(gs.arms[s].vx))
                stepCrane(craneVis[s], gs.arms[s].vx) // #2755 carriage inertia, same sim clock as the whip
            }
        }

        // #2755 attract repertoire. The old rotation (1337 + n%97) opened every
        // demo at shift 1: the three risk laws — feathered glass landings,
        // barrel slips, upright barrel catches — arrive 2–2.5 minutes later and
        // nobody watches attract that long. Spin through MEASURED seeds instead
        // and pre-roll each straight into the busy era, so five seconds of the
        // demo shows all three laws playing out (#2724's FloorBoss re-measure
        // spirit). Evidence re-measured by pickcheck §DEMO-REP, ticks are
        // post-preroll: seeds show slips + barrel catches + glass drops and
        // every one still clears the whole contract. Attract-only staging —
        // play always starts at shift 1 like the rules say.
        const DEMO_SEEDS = [1427, 1766, 1873]
        const DEMO_PREROLL = 8350
        const demoRewind = () => {
            gs = makeGame(DEMO_SEEDS[demoSpin++ % DEMO_SEEDS.length], 2)
            while (gs.tick < DEMO_PREROLL && !gs.end) step(gs, [autopilot(gs, 0), autopilot(gs, 1)])
            gs.ev.length = 0 // the pre-roll paints nothing — the laws are ahead, not behind
            setAttractMsgs(PICK_ATTRACT) // #6048: the cycle restarts with each demo run
        }
        demoRewind() // the floor opens mid-shift so a load-time viewer learns at once

        // #2764 cutting the reel lands on the demo loop, fresh and mid-shift.
        const stopReplay = () => { rp = null; demoRewind(); setMode('attract') }

        const doSim = () => {
            ensureHum()
            const sc = screenRef.current
            if (sc === 'attract') {
                if (demoAt > 90 && gs.end) { demoRewind(); demoAt = 0 }
                step(gs, [autopilot(gs, 0), autopilot(gs, 1)])
                whipSim()
                handleEvents(gs.ev)
                demoAt++
                return
            }
            if (sc === 'replay') { // #2764 the brag reel: re-run the take's best 10 s
                if (!rp) { stopReplay(); return }
                const t = rp.start - 1 + rp.at // pad index for the tick about to run
                step(gs, rp.file.slots.map((sl) => decodePad(sl.pads[t], rp.file.method)))
                whipSim() // the cable and carriage lean exactly like they did live
                handleEvents(gs.ev) // the take's own sounds ride the reel
                rp.at++
                if (rp.at >= rp.end - rp.start + 1 || gs.end) stopReplay()
                return
            }
            if (sc !== 'play') return
            const pads = livePads()
            step(gs, pads)
            whipSim() // #2678 cable spring rides the sim clock, not paint rate — steady at any fps
            edgeA = false; edgeB = false; edge2A = false
            recordTick(pads) // #2734 the pads THAT tick + this tick's judging labels
            stepFeatherCue(featherVis, gs, 0) // #2755 the lesson arms at the claw, play only
            handleEvents(gs.ev)
            // #2234: scheduled ambience — the floor's era follows the shift.
            for (const cue of fireAt(zoneForShift(gs.shift), gs.tick, true)) playAmb(cue)
            if (gs.end) finish()
        }

        // ---------------- painter ----------------
        const paintBack = (tick) => {
            const g = ctx.createLinearGradient(0, 0, 0, VIEW_H)
            g.addColorStop(0, '#0b1016'); g.addColorStop(0.55, '#17202b'); g.addColorStop(1, '#0d131b')
            ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H)

            // far wall: riveted panels
            ctx.strokeStyle = 'rgba(70,88,110,0.16)'; ctx.lineWidth = 1
            for (let x = 0; x < VIEW_W; x += 42) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, BELT_Y - 14); ctx.stroke() }
            ctx.fillStyle = 'rgba(160,180,205,0.10)'
            for (const p of bgSet('rivets', 44, (r) => [Math.floor(r() * VIEW_W), Math.floor(r() * (BELT_Y - 20))])) ctx.fillRect(p[0], p[1], 1.5, 1.5)

            // distant shelving with silhouetted stock
            for (const sh of bgSet('shelf', 3, (r) => [20 + Math.floor(r() * 340), 34 + Math.floor(r() * 26), 4 + Math.floor(r() * 4)])) {
                ctx.fillStyle = '#1a222e'; ctx.fillRect(sh[0], sh[1], sh[2] * 12, sh[3] > 5 ? 14 : 12)
                for (let k = 0; k < sh[2]; k++) {
                    const boxH = 5 + ((k * 7 + sh[0]) % 4)
                    const cx = sh[0] + 2 + k * 12
                    const cy = sh[1] - boxH + 2
                    ctx.fillStyle = ['#22303f', '#2a2a1e', '#1e2c26'][k % 3]
                    ctx.fillRect(cx, cy, 9, boxH)
                    // 1px rim — the lamps' glow catches the top edge, the side
                    // catches cool slate; silhouettes read deep against the void
                    ctx.fillStyle = 'rgba(255,214,130,0.34)'; ctx.fillRect(cx, cy, 9, 1)
                    ctx.fillStyle = 'rgba(150,180,205,0.22)'; ctx.fillRect(cx, cy, 1, boxH)
                }
                ctx.fillStyle = '#232e3c'; ctx.fillRect(sh[0], sh[1] + 3, sh[2] * 12, 2)
            }

            // #13196 — the hall's dead band. The upper half read as three
            // floating strips (rail / belt / bins): the gantry rail had no
            // visible support and the only columns in the hall stood below the
            // belt. The RACK_COLS uprights now continue upward as gantry
            // columns from the rail band to the belt frame — the same I-beam
            // language as paintRacks', one value step darker to sit in the
            // recessed upper wall — so one structural frame holds the hall.
            // A seeded duct run crosses the band between shelf and belt. All
            // values stay under the belt lip's #3d4c5c so cargo never
            // competes; painter-only, sim/hash/gates never see it (#1142).
            for (const [dx, dy, dw] of bgSet('duct', 1, (r) => [24 + Math.floor(r() * 90), 76 + Math.floor(r() * 8), 210 + Math.floor(r() * 160)])) {
                ctx.fillStyle = '#1e2836'; ctx.fillRect(dx, dy, dw, 7)
                ctx.fillStyle = 'rgba(150,180,205,0.14)'; ctx.fillRect(dx, dy, dw, 1)   // lit top edge
                ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(dx, dy + 6, dw, 1)     // shadow bottom
                ctx.fillStyle = 'rgba(6,10,15,0.6)'; ctx.fillRect(dx, dy, 1, 7); ctx.fillRect(dx + dw - 1, dy, 1, 7) // end caps
                ctx.fillStyle = 'rgba(0,0,0,0.30)'
                for (let x = dx + 26; x < dx + dw - 2; x += 26) ctx.fillRect(x, dy + 1, 1, 5) // segment seams
                ctx.fillStyle = 'rgba(160,180,205,0.16)'
                for (let x = dx + 13; x < dx + dw - 2; x += 26) ctx.fillRect(x, dy + 3, 1.5, 1.5) // seam rivets
            }
            for (const cx of RACK_COLS) {
                const top = RAIL_Y - 12 // tucked behind the rail band
                const bot = BELT_Y - 3  // capped by the belt frame
                const h = bot - top
                // occlusion cast, same as the lower uprights: the column
                // shadows the far wall both ways so the shelving reads behind it
                const cast = ctx.createLinearGradient(cx + 5, 0, cx + 16, 0)
                cast.addColorStop(0, 'rgba(0,0,0,0.30)'); cast.addColorStop(1, 'rgba(0,0,0,0)')
                ctx.fillStyle = cast; ctx.fillRect(cx + 5, top, 11, h)
                const cast2 = ctx.createLinearGradient(cx - 5, 0, cx - 16, 0)
                cast2.addColorStop(0, 'rgba(0,0,0,0.30)'); cast2.addColorStop(1, 'rgba(0,0,0,0)')
                ctx.fillStyle = cast2; ctx.fillRect(cx - 16, top, 11, h)
                ctx.fillStyle = 'rgba(6,10,15,0.55)'; ctx.fillRect(cx - 5, top, 1, h); ctx.fillRect(cx + 4, top, 1, h)
                ctx.fillStyle = '#232e3c'; ctx.fillRect(cx - 4, top, 8, h) // web, a step under the lower uprights
                ctx.fillStyle = '#2b3947'; ctx.fillRect(cx - 3, top, 6, h)
                ctx.fillStyle = 'rgba(150,180,205,0.20)'; ctx.fillRect(cx - 3, top, 1, h) // lit web edge
                ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.fillRect(cx + 2, top, 1, h)       // shadow edge
                ctx.fillStyle = 'rgba(160,180,205,0.20)'                                  // flange rivets down the web
                for (let y = top + 9; y < bot - 6; y += 14) { ctx.fillRect(cx - 2, y, 1.5, 1.5); ctx.fillRect(cx + 1, y, 1.5, 1.5) }
            }

            // pipes with valves and a periodic steam puff
            ctx.strokeStyle = '#37475a'; ctx.lineWidth = 5
            ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(VIEW_W, 18); ctx.stroke()
            ctx.strokeStyle = '#2b3947'; ctx.lineWidth = 3
            ctx.beginPath(); ctx.moveTo(0, 24); ctx.lineTo(300, 24); ctx.stroke()
            for (const v of bgSet('valve', 4, (r) => [Math.floor(r() * VIEW_W), r()])) {
                ctx.fillStyle = '#3a4c60'; ctx.fillRect(v[0], 15, 5, 11)
                ctx.fillStyle = v[1] > 0.5 ? '#c8543c' : '#54b0c8'; circle(ctx, v[0] + 2.5, 14, 2.6); ctx.fill()
            }
            const steam = (tick * 0.7) % 260
            if (steam < 90) {
                ctx.globalAlpha = 0.16 * (1 - steam / 90)
                ctx.fillStyle = '#cfe0ee'
                for (let k = 0; k < 4; k++) circle(ctx, 300 + Math.sin(k * 2 + tick * 0.05) * 3, 12 - steam * 0.18 - k * 6, 3 + k * 2.4), ctx.fill()
                ctx.globalAlpha = 1
            }

            // caged lamps that sway and pool light onto the floor
            for (const L of bgSet('lamp', 3, (r) => [50 + Math.floor(r() * 320), r()])) {
                const sway = Math.sin(tick * 0.012 + L[1] * 9) * 2.4
                const lx = L[0] + sway, ly = 30
                ctx.strokeStyle = '#3a4c60'; ctx.lineWidth = 1
                ctx.beginPath(); ctx.moveTo(L[0], 0); ctx.lineTo(lx, ly); ctx.stroke()
                // #10025: the cone's falloff used to die at r=64 — the shaft
                // faded against the wall a hand's width below the bulb. The
                // radius now runs the full cone (bulb y=36 to its foot at
                // BELT_Y+60), so the light story is visible air, not just a
                // patch near the lamp (#10015 gap 1: "cones fade at the wall").
                const pool = ctx.createRadialGradient(lx, ly + 6, 2, lx, ly + 6, 122)
                pool.addColorStop(0, 'rgba(255,214,130,0.26)'); pool.addColorStop(1, 'rgba(255,214,130,0)')
                ctx.fillStyle = pool
                ctx.beginPath(); ctx.moveTo(lx - 22, BELT_Y + 60); ctx.lineTo(lx - 6, ly + 8); ctx.lineTo(lx + 6, ly + 8); ctx.lineTo(lx + 22, BELT_Y + 60); ctx.closePath(); ctx.fill()
                ctx.fillStyle = '#1c2634'; ctx.beginPath(); ctx.moveTo(lx - 7, ly); ctx.lineTo(lx + 7, ly); ctx.lineTo(lx + 4, ly + 6); ctx.lineTo(lx - 4, ly + 6); ctx.closePath(); ctx.fill()
                const flick = 0.75 + 0.25 * Math.abs(Math.sin(tick * 0.11 + L[1] * 20))
                ctx.fillStyle = `rgba(255,216,140,${flick})`; circle(ctx, lx, ly + 6, 2.4); ctx.fill()
                // cage bars over the bulb — the look page's "caged lamps" (#8838)
                ctx.strokeStyle = '#141c26'; ctx.lineWidth = 1
                ctx.beginPath(); ctx.moveTo(lx - 2.5, ly + 3.5); ctx.lineTo(lx - 2.5, ly + 9); ctx.moveTo(lx + 2.5, ly + 3.5); ctx.lineTo(lx + 2.5, ly + 9); ctx.stroke()
            }
        }

        const paintFloor = () => {
            ctx.fillStyle = '#141a22'; ctx.fillRect(0, BIN_TOP + 40, VIEW_W, VIEW_H - BIN_TOP - 40)
            ctx.fillStyle = '#1a222c'; ctx.fillRect(0, FLOOR_Y, VIEW_W, VIEW_H - FLOOR_Y)
            // hazard stripe — flat fills read as slabs; outline every slab in the
            // house 1px hairline (the same stroke language the bins, tag plates
            // and REPLAY wire use) so the band reads as part of the frame.
            for (let x = -16; x < VIEW_W + 16; x += 12) {
                ctx.beginPath(); ctx.moveTo(x, FLOOR_Y); ctx.lineTo(x + 6, FLOOR_Y); ctx.lineTo(x + 12, VIEW_H); ctx.lineTo(x + 6, VIEW_H); ctx.closePath()
                ctx.fillStyle = '#c8a11c'; ctx.fill()
            }
            // soft top-light on the slabs: a gradient shade that darkens toward
            // the bottom edge so the flat band reads as a bevelled strip, not
            // a flat fill (#5201 — the RETRO bar's "texture, not flat fills").
            const floorShade = ctx.createLinearGradient(0, FLOOR_Y, 0, VIEW_H)
            floorShade.addColorStop(0, 'rgba(10,14,20,0.30)')
            floorShade.addColorStop(1, 'rgba(10,14,20,0.78)')
            ctx.fillStyle = floorShade; ctx.fillRect(0, FLOOR_Y + 3, VIEW_W, VIEW_H - FLOOR_Y - 3)
            ctx.fillStyle = 'rgba(255,222,130,0.14)'; ctx.fillRect(0, FLOOR_Y + 1, VIEW_W, 1)
            for (let x = -16; x < VIEW_W + 16; x += 12) {
                ctx.beginPath(); ctx.moveTo(x, FLOOR_Y); ctx.lineTo(x + 6, FLOOR_Y); ctx.lineTo(x + 12, VIEW_H); ctx.lineTo(x + 6, VIEW_H); ctx.closePath()
                ctx.strokeStyle = '#0d131b'; ctx.lineWidth = 1; ctx.stroke()
            }
            // the belt/stripe seam: a 1px wire across the band's top edge with a
            // rivet every 36px — the far wall's riveted-panel hairline, echoed.
            ctx.strokeStyle = 'rgba(120,146,176,0.5)'; ctx.lineWidth = 1
            ctx.beginPath(); ctx.moveTo(0, FLOOR_Y); ctx.lineTo(VIEW_W, FLOOR_Y); ctx.stroke()
            ctx.fillStyle = 'rgba(160,180,205,0.8)'
            for (let x = 18; x < VIEW_W; x += 36) ctx.fillRect(x, FLOOR_Y - 1.5, 2, 2)
        }

        const paintBelt = (tick) => {
            // legs
            ctx.fillStyle = '#2b3947'
            for (const lx of [40, 200, 360]) ctx.fillRect(lx, BELT_Y + 12, 7, BIN_TOP + 34 - BELT_Y)
            // frame
            ctx.fillStyle = '#3d4c5c'; ctx.fillRect(-4, BELT_Y - 3, BELT_END + 8, 4)
            // rubber tread — value-stepped top to bottom so the band reads as a
            // running cylinder of rubber-steel (lit crown, falling underside)
            // instead of one flat stripe: the #11485 critique heard the game's
            // signature stage as the flattest surface in the frame.
            const tread = ctx.createLinearGradient(0, BELT_Y, 0, BELT_Y + 12)
            tread.addColorStop(0, '#2e3947'); tread.addColorStop(0.45, '#232c38'); tread.addColorStop(1, '#151c26')
            ctx.fillStyle = tread; ctx.fillRect(-4, BELT_Y, BELT_END + 8, 12)
            ctx.save(); ctx.beginPath(); ctx.rect(-4, BELT_Y, BELT_END + 8, 12); ctx.clip()
            ctx.strokeStyle = '#46586c'; ctx.lineWidth = 4
            const off = gs.beltPos
            for (let x = -20; x < BELT_END + 20; x += 14) {
                ctx.beginPath(); ctx.moveTo(x + off, BELT_Y); ctx.lineTo(x + off + 7, BELT_Y + 12); ctx.stroke()
            }
            // #11485 — section links: the tread is built from 16 px belt
            // sections, each with a dark joint seam, a lit edge and two rivets.
            // Unseeded and on-period (16 is exactly the period gs.beltPos wraps
            // on, sim.js), so the links ride the belt without snapping at the
            // modulo and without re-rolling their look — a manufactured line,
            // not one repeated tile.
            for (let x = -16 + off; x < BELT_END + 16; x += 16) {
                ctx.fillStyle = 'rgba(8,14,22,0.55)'; ctx.fillRect(x, BELT_Y, 1, 12)
                ctx.fillStyle = 'rgba(170,195,220,0.10)'; ctx.fillRect(x + 1, BELT_Y, 1, 12)
                ctx.fillStyle = 'rgba(8,14,22,0.8)'
                ctx.fillRect(x + 4, BELT_Y + 2, 1.5, 1.5)
                ctx.fillRect(x + 10, BELT_Y + 8, 1.5, 1.5)
            }
            ctx.restore()
            // side rails: lit top lip + shadow cast onto the tread
            ctx.fillStyle = '#54687e'; ctx.fillRect(-4, BELT_Y - 2, BELT_END + 8, 2)
            ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(-4, BELT_Y, BELT_END + 8, 1.5)
            ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(-4, BELT_Y + 1.5, BELT_END + 8, 2)
            ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-4, BELT_Y + 10, BELT_END + 8, 2)
            // end rollers, spinning with the real belt speed
            for (const rx of [-1, BELT_END + 3]) {
                ctx.fillStyle = '#3a4c60'; circle(ctx, rx + 2, BELT_Y + 6, 7); ctx.fill()
                ctx.strokeStyle = '#2b3947'; ctx.lineWidth = 2
                const ra = gs.beltPos * 0.32
                ctx.beginPath(); ctx.moveTo(rx + 2 - Math.cos(ra) * 5, BELT_Y + 6 - Math.sin(ra) * 5); ctx.lineTo(rx + 2 + Math.cos(ra) * 5, BELT_Y + 6 + Math.sin(ra) * 5); ctx.stroke()
                ctx.beginPath(); ctx.moveTo(rx + 2 - Math.sin(ra) * 5, BELT_Y + 6 + Math.cos(ra) * 5); ctx.lineTo(rx + 2 + Math.sin(ra) * 5, BELT_Y + 6 - Math.cos(ra) * 5); ctx.stroke()
            }
            // end-of-line warning: strobe board + flags
            const danger = gs.items.some((it) => it.onBelt && it.carriedBy === -1 && it.x > 350)
            if (danger && tick % 30 < 15) {
                ctx.fillStyle = '#ffcf3f'
                for (let y = BELT_Y - 18; y < BELT_Y - 6; y += 4) ctx.fillRect(424, y, 3, 3)
            }
            ctx.fillStyle = danger ? (tick % 20 < 10 ? '#ff5a4f' : '#7c2f28') : '#33404e'
            ctx.fillRect(420, BELT_Y - 22, 6, 16)
            ctx.fillStyle = '#0d131b'; ctx.fillRect(421, BELT_Y - 20, 4, 5)
        }

        // #4624 — lower-wall racking. The far wall's riveted-panel language stops
        // at the belt, so the whole mid-wall and the channels between the bins
        // read as one flat navy void next to the detailed top half. Continue the
        // panels below the belt and set the bins into a frame of I-beam uprights
        // on the gap centres, so the lower half is the same riveted industrial
        // structure the top is (docs/ART.md rule 3 — texture, not flat fills —
        // and one consistent stroke language across the frame). Painted between
        // paintFloor and paintBelt so a column runs unbroken down to the floor;
        // the bins (drawn later) sit in front, leaving the uprights visible above
        // them and in the channels. Painter-only: sim, bins, HUD and every state
        // hash are untouched. Original detail, within the RETRO bar.
        const paintRacks = () => {
            // belt-cast shadow: a soft band under the belt so the mid-wall
            // reads as recessed behind the frame, not as a flat void (#5201).
            const underShadow = ctx.createLinearGradient(0, BELT_Y + 14, 0, BELT_Y + 46)
            underShadow.addColorStop(0, 'rgba(0,0,0,0.46)'); underShadow.addColorStop(1, 'rgba(0,0,0,0)')
            ctx.fillStyle = underShadow; ctx.fillRect(0, BELT_Y + 14, VIEW_W, 32)
            // #10025 (round 2, gap 3) — the hall gets its depth back. The critique
            // heard dark-on-dark noise: every wall/rack stroke sat in the same navy
            // value band, so detail read as speckle instead of structure. Now the
            // wall behind the racks is recessed a step darker (atmospheric
            // perspective — the bay interiors fall away under the belt), the
            // speckle (rivets/scuffs/grime) drops under the perceptual floor, and
            // the structure — seams, rails, uprights — is lifted above it with
            // occlusion edges. Paint-only: sim, state hash and gates never see it.
            const recess = ctx.createLinearGradient(0, BELT_Y + 8, 0, FLOOR_Y)
            recess.addColorStop(0, 'rgba(5,8,13,0.50)'); recess.addColorStop(0.75, 'rgba(5,8,13,0.16)'); recess.addColorStop(1, 'rgba(5,8,13,0.10)')
            ctx.fillStyle = recess; ctx.fillRect(0, BELT_Y + 8, VIEW_W, FLOOR_Y - BELT_Y - 8)
            // riveted-panel seams continued down the lower wall (echo of 542)
            ctx.strokeStyle = 'rgba(70,88,110,0.20)'; ctx.lineWidth = 1
            // per-panel bevel: 1px lit left edge + 1px dark right edge per panel,
            // so the wall reads as framed panels, not a flat fill (#5201).
            for (let x = 21; x < VIEW_W; x += 42) {
                ctx.strokeStyle = 'rgba(70,88,110,0.20)'
                ctx.beginPath(); ctx.moveTo(x, BELT_Y + 14); ctx.lineTo(x, FLOOR_Y); ctx.stroke()
                ctx.strokeStyle = 'rgba(150,180,205,0.10)'
                ctx.beginPath(); ctx.moveTo(x + 1, BELT_Y + 14); ctx.lineTo(x + 1, FLOOR_Y); ctx.stroke()
                ctx.strokeStyle = 'rgba(0,0,0,0.30)'
                ctx.beginPath(); ctx.moveTo(x + 42 - 1, BELT_Y + 14); ctx.lineTo(x + 42 - 1, FLOOR_Y); ctx.stroke()
            }
            for (const hy of [132, 176]) {
                ctx.beginPath(); ctx.moveTo(0, hy); ctx.lineTo(VIEW_W, hy); ctx.stroke()
                ctx.fillStyle = 'rgba(150,180,205,0.10)'; ctx.fillRect(0, hy - 1, VIEW_W, 1) // lit ledge top
            }
            // faint rivets scatter the mid-wall, echoing the far wall's rivets
            ctx.fillStyle = 'rgba(160,180,205,0.06)'
            for (const p of bgSet('rivets-lower', 40, (r) => [Math.floor(r() * VIEW_W), BELT_Y + 16 + Math.floor(r() * 34)])) ctx.fillRect(p[0], p[1], 1.5, 1.5)
            // #6049 — seeded sheet-metal language on the mid band. The critique's
            // flat field (the only large untextured area between belt and bay
            // mouths) gets patched plates in the far wall's own riveted-panel
            // language at band scale — seeded size/place, 1px lit-top/dark-bottom
            // bevel, four corner rivets — plus grime blotches and scuff dashes.
            // All seeded through bgSet (zero RNG at draw time), painter-only.
            for (const p of bgSet('plate-mid', 4, (r) => [24 + Math.floor(r() * (VIEW_W - 96)), BELT_Y + 16 + Math.floor(r() * 14), 26 + Math.floor(r() * 20), 13 + Math.floor(r() * 9)])) {
                const [px, py, pw, ph] = p
                ctx.fillStyle = 'rgba(48,62,78,0.68)'; ctx.fillRect(px, py, pw, ph)
                ctx.fillStyle = 'rgba(150,180,205,0.10)'; ctx.fillRect(px, py, pw, 1); ctx.fillRect(px, py, 1, ph)
                ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(px, py + ph - 1, pw, 1); ctx.fillRect(px + pw - 1, py, 1, ph)
                ctx.fillStyle = 'rgba(160,180,205,0.26)'
                ctx.fillRect(px + 2, py + 2, 1.5, 1.5); ctx.fillRect(px + pw - 3.5, py + 2, 1.5, 1.5)
                ctx.fillRect(px + 2, py + ph - 3.5, 1.5, 1.5); ctx.fillRect(px + pw - 3.5, py + ph - 3.5, 1.5, 1.5)
            }
            ctx.fillStyle = 'rgba(0,0,0,0.13)'
            for (const gr of bgSet('grime-mid', 8, (r) => [Math.floor(r() * VIEW_W), BELT_Y + 16 + Math.floor(r() * 30), 8 + Math.floor(r() * 16), 4 + Math.floor(r() * 6)])) ctx.fillRect(gr[0], gr[1], gr[2], gr[3])
            ctx.fillStyle = 'rgba(150,180,205,0.05)'
            for (const sc of bgSet('scuff-mid', 14, (r) => [Math.floor(r() * VIEW_W), BELT_Y + 16 + Math.floor(r() * 34), 5 + Math.floor(r() * 10)])) ctx.fillRect(sc[0], sc[1], sc[2], 1)
            // I-beam uprights on the bin-gap centres, plus two posts framing the rack
            for (const cx of RACK_COLS) {
                const top = BELT_Y + 8
                // occlusion cast: the upright shadows the recessed wall both ways,
                // so every bay edge falls away and the bays read as compartments
                // cut into depth, not paint on a flat field (#10025 gap 3)
                const cast = ctx.createLinearGradient(cx + 5, 0, cx + 16, 0)
                cast.addColorStop(0, 'rgba(0,0,0,0.34)'); cast.addColorStop(1, 'rgba(0,0,0,0)')
                ctx.fillStyle = cast; ctx.fillRect(cx + 5, top, 11, FLOOR_Y - top)
                const cast2 = ctx.createLinearGradient(cx - 5, 0, cx - 16, 0)
                cast2.addColorStop(0, 'rgba(0,0,0,0.34)'); cast2.addColorStop(1, 'rgba(0,0,0,0)')
                ctx.fillStyle = cast2; ctx.fillRect(cx - 16, top, 11, FLOOR_Y - top)
                ctx.fillStyle = 'rgba(6,10,15,0.55)'; ctx.fillRect(cx - 5, top, 1, FLOOR_Y - top); ctx.fillRect(cx + 4, top, 1, FLOOR_Y - top)
                ctx.fillStyle = '#2b3947'; ctx.fillRect(cx - 4, top, 8, FLOOR_Y - top)
                ctx.fillStyle = '#37475a'; ctx.fillRect(cx - 3, top, 6, FLOOR_Y - top)
                ctx.fillStyle = 'rgba(150,180,205,0.26)'; ctx.fillRect(cx - 3, top, 1, FLOOR_Y - top) // lit web edge
                ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.fillRect(cx + 2, top, 1, FLOOR_Y - top)         // shadow edge
                ctx.fillStyle = '#3d4c5c'; ctx.fillRect(cx - 5, top, 10, 3)          // cap plate under the belt
                ctx.fillStyle = 'rgba(0,0,0,0.40)'; ctx.fillRect(cx - 3, top + 3, 6, 2) // cap shadow on the web
                ctx.fillStyle = '#161d26'; ctx.fillRect(cx - 5, FLOOR_Y - 2, 10, 2)  // base foot on the floor
                ctx.fillStyle = 'rgba(160,180,205,0.20)'                             // flange rivets down the web
                for (let y = top + 9; y < FLOOR_Y - 6; y += 14) { ctx.fillRect(cx - 2, y, 1.5, 1.5); ctx.fillRect(cx + 1, y, 1.5, 1.5) }
            }
        }

        // #2684 grab-read telegraphs — pure reads from visuals.js; the painter
        // only decides what they look like. The catch ring mirrors the jaw law
        // on the belt; the fragile glint teaches the slam risk before the grab.
        const paintTell = (it, tick) => {
            const x = Math.round(it.x), y = Math.round(it.y)
            const ring = catchRing(it)
            if (ring) {
                // #2690 ownership split: mine fast (8), rival slow (16) — when
                // two cranes converge on one barrel the ring says who's first.
                const claim = ringClaim(gs, it, 0)
                const period = claim === 'mine' ? 8 : claim === 'rival' ? 16 : 0
                ctx.lineWidth = ring === 'ok' ? 1.6 : 1
                ctx.strokeStyle = ring === 'ok' ? RING_OK : RING_OFF
                ctx.globalAlpha = ring === 'ok' ? (period && tick % period >= period / 2 ? 0.35 : 0.85) : 0.45
                circle(ctx, x, y, 8.8); ctx.stroke()
                ctx.globalAlpha = 1
            } else if (it.fragile) {
                // #2694: the two-pixel twinkle grew into a crack-spark — a hot
                // core with four short arms, trading shoulders so it reads as a
                // distinct sparkle at 2× (docs/ART.md), plus the old heel glint.
                const ph = tick % 24
                const sx = x + (ph < 8 ? 1 : ph < 16 ? -2 : 1)
                const sy = y - (ph < 8 ? 7 : ph < 16 ? 3 : -1)
                ctx.fillStyle = 'rgba(255,255,255,0.85)'
                ctx.fillRect(sx, sy, 1.5, 1.5)              // hot core
                ctx.fillRect(sx - 1.5, sy + 0.5, 1.2, 1)   // west arm
                ctx.fillRect(sx + 1.5, sy + 0.5, 1.2, 1)   // east arm
                ctx.fillRect(sx + 0.25, sy - 1.5, 1, 1.2)  // north arm
                ctx.fillRect(sx + 0.25, sy + 1.5, 1, 1.2)  // south arm
                ctx.globalAlpha = 0.5
                ctx.fillStyle = '#ff9dec'
                ctx.fillRect(x - 3, y + 2, 1.5, 1.5)
                ctx.globalAlpha = 1
            }
        }

        const paintBins = (tick) => {
            for (let i = 0; i < BINS.length; i++) {
                const b = BINS[i]
                const y = BIN_TOP
                // body — bevelled, with faint corrugation so the sides read as
                // sheet metal rather than flat fills (#5201)
                const bodyGrad = ctx.createLinearGradient(0, y, 0, FLOOR_Y)
                bodyGrad.addColorStop(0, '#384554'); bodyGrad.addColorStop(1, '#27313d')
                ctx.fillStyle = bodyGrad; ctx.fillRect(b.x, y, b.w, FLOOR_Y - y + 2)
                // #5567 interior depth, #6041 material lift: the cutaway back wall
                // grades from lamp-lit at the mouth to a shadowed floor, with a lit
                // left jamb and a shadowed right jamb. The #5567 pass put that grade
                // under the perceptual floor at 426×240 (≈10 luminance levels, all
                // near-black; seams at alpha 0.05–0.18) so the bays — where every
                // drop lands — still read as voids. This lifts the same grade one
                // notch and gives the interior the far wall's own material language:
                // two-tone panel divisions, a bevelled mid rail, seeded grain (a
                // stable hash per cell, never per-frame rng — the frame must not
                // shimmer) and visible corrugation ribs. Paint-only: the sim and
                // the state hash never see any of it (#1142).
                const innerGrad = ctx.createLinearGradient(0, y + 6, 0, FLOOR_Y)
                innerGrad.addColorStop(0, '#435264'); innerGrad.addColorStop(0.55, '#354252'); innerGrad.addColorStop(1, '#222c39')
                ctx.fillStyle = innerGrad; ctx.fillRect(b.x + 3, y + 6, b.w - 6, FLOOR_Y - y - 4)
                ctx.fillStyle = 'rgba(160,190,215,0.26)'; ctx.fillRect(b.x + 3, y + 6, 2, FLOOR_Y - y - 6)
                ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.fillRect(b.x + b.w - 7, y + 6, 4, FLOOR_Y - y - 6)
                // panel divisions: dark line + light line bevel, the far wall's
                // column language at bay scale; plus a bevelled mid rail
                ctx.lineWidth = 1
                for (const px of [b.x + Math.round(b.w / 3), b.x + Math.round((2 * b.w) / 3)]) {
                    ctx.strokeStyle = 'rgba(10,14,20,0.55)'; ctx.beginPath(); ctx.moveTo(px + 0.5, y + 7); ctx.lineTo(px + 0.5, FLOOR_Y - 4); ctx.stroke()
                    ctx.strokeStyle = 'rgba(150,180,205,0.14)'; ctx.beginPath(); ctx.moveTo(px + 1.5, y + 7); ctx.lineTo(px + 1.5, FLOOR_Y - 4); ctx.stroke()
                }
                ctx.strokeStyle = 'rgba(10,14,20,0.5)'; ctx.beginPath(); ctx.moveTo(b.x + 5, y + 20.5); ctx.lineTo(b.x + b.w - 9, y + 20.5); ctx.stroke()
                ctx.strokeStyle = 'rgba(150,180,205,0.16)'; ctx.beginPath(); ctx.moveTo(b.x + 5, y + 21.5); ctx.lineTo(b.x + b.w - 9, y + 21.5); ctx.stroke()
                ctx.fillStyle = 'rgba(160,180,205,0.22)'
                ctx.fillRect(b.x + 5, y + 9, 1.5, 1.5); ctx.fillRect(b.x + b.w - 8, y + 9, 1.5, 1.5)
                // seeded grain: stable per-cell hash, two speckle tones at the
                // metal's own values — texture without shimmer (#6041)
                for (let cy = y + 8; cy < FLOOR_Y - 6; cy += 6) {
                    for (let cx = b.x + 5; cx < b.x + b.w - 7; cx += 6) {
                        const h = (cx * 73 + cy * 151 + i * 977) % 61
                        if (h < 7) { ctx.fillStyle = 'rgba(170,200,225,0.10)'; ctx.fillRect(cx + (h % 3), cy + (h % 4), 1, 1) }
                        else if (h < 12) { ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(cx + (h % 4), cy + (h % 3), 1, 1) }
                    }
                }
                // corrugation ribs at a visible amplitude: light/dark 1px pair
                // every 8px — the sheet-metal read #5201 asked for, above the floor
                for (let cx = b.x + 8; cx < b.x + b.w - 6; cx += 8) {
                    ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.beginPath(); ctx.moveTo(cx, y + 7); ctx.lineTo(cx, FLOOR_Y - 3); ctx.stroke()
                    ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.moveTo(cx + 1, y + 7); ctx.lineTo(cx + 1, FLOOR_Y - 3); ctx.stroke()
                }
                // #6041 tag spill: the bay's own ink lights the floor it feeds —
                // a faint gradient from the shelf up, so the tag plate and the
                // interior read as one object. Alpha stays under the meter's read.
                const spill = ctx.createLinearGradient(0, FLOOR_Y - 19, 0, FLOOR_Y - 5)
                spill.addColorStop(0, 'rgba(0,0,0,0)'); spill.addColorStop(1, BIN_TAG[i])
                ctx.globalAlpha = 0.12
                ctx.fillStyle = spill; ctx.fillRect(b.x + 4, FLOOR_Y - 19, b.w - 8, 14)
                ctx.globalAlpha = 1
                ctx.fillStyle = '#2e3c4c'; ctx.fillRect(b.x, y, b.w, 4)
                ctx.fillStyle = 'rgba(255,255,255,0.30)'; ctx.fillRect(b.x, y, b.w, 1) // rim lip
                ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(b.x, y + 4, b.w, 1)    // lip under-line
                ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(b.x, y, 2, FLOOR_Y - y)
                // open mouth — gradient depth instead of a flat dark band
                const mouthGrad = ctx.createLinearGradient(0, y + 1, 0, y + 4)
                mouthGrad.addColorStop(0, '#04070c'); mouthGrad.addColorStop(1, '#0b1119')
                ctx.fillStyle = mouthGrad; ctx.fillRect(b.x + 4, y + 1, b.w - 8, 3)
                // #10015 art pass — the destination row wears its light. A caged
                // task lamp sits on each rim corner — outside the mouth opening, so
                // no fall path ever crosses a bulb — and its pool lands in the bay
                // and down onto the tag plate: the look page's caged-lamp language
                // finally reaches the row where every drop lands. The bay mouth
                // carries a warm lamp-hit band so a piece falls into visible space,
                // not a void. Paint-only: sim and state hash never see it (#1142).
                const flick = 0.75 + 0.25 * Math.abs(Math.sin(tick * 0.11 + i * 2.3))
                const mouthLight = ctx.createLinearGradient(0, y + 5, 0, y + 22)
                mouthLight.addColorStop(0, `rgba(255,214,130,${0.16 * flick})`)
                mouthLight.addColorStop(1, 'rgba(255,214,130,0)')
                ctx.fillStyle = mouthLight; ctx.fillRect(b.x + 4, y + 5, b.w - 8, 17)
                ctx.save()
                ctx.globalCompositeOperation = 'lighter'
                for (const cx of [b.x + 4, b.x + b.w - 5]) {
                    ctx.save(); ctx.translate(cx, y + 13); ctx.scale(1, 0.75)
                    const lp = ctx.createRadialGradient(0, 0, 1, 0, 0, 15)
                    lp.addColorStop(0, `rgba(255,214,130,${0.17 * flick})`); lp.addColorStop(1, 'rgba(255,214,130,0)')
                    ctx.fillStyle = lp; ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill()
                    ctx.restore()
                }
                ctx.restore()
                // caged bulbs on the rim corners: hood, 2px amber core, 1px cage bars
                for (const cx of [b.x + 2, b.x + b.w - 4]) {
                    ctx.fillStyle = '#1a222c'; ctx.fillRect(cx - 1, y, 4, 1)
                    ctx.fillStyle = `rgba(255,214,130,${0.55 + 0.45 * flick})`; ctx.fillRect(cx, y + 1, 2, 2)
                    ctx.fillStyle = '#1a222c'; ctx.fillRect(cx - 1, y + 1, 1, 2); ctx.fillRect(cx + 2, y + 1, 1, 2)
                }
                // #2678 the bin steps its own visual counter: fills to the cap,
                // thunks, wraps. Read-only over gs.binFill — sim/hash untouched.
                const vis = binVis[i]
                if (stepBinVis(vis, gs.binFill[i])) {
                    audioController.playTone(72, 0.14, 'sine', 0.03) // full-pallet thunk
                    audioController.playNoise(0.09, 0.02)
                }
                // landed stock: real silhouettes of WHAT landed here (#2739) —
                // the CAN bin shows barrels among the cans, the top row squashes
                // as pieces settle, and a thunked full pallet compresses into a
                // ghost pancake for `settle` ticks. Kinds ride vis.stack (pushed
                // beside the same drop that climbed the meter); paint-only.
                const fill = vis.fill // hoisted: squash reads it, and const-TDZ once crashed paintBins here (main since #2739)
                // #5567 stock shelf: a steel ledge with per-column contact shadows.
                // The pieces used to hover over flat fill with nothing under them;
                // the shelf grounds the stack and the shadows seat each column.
                const shelfY = FLOOR_Y - 5
                ctx.fillStyle = '#10161e'; ctx.fillRect(b.x + 8, shelfY, b.w - 16, 4)
                ctx.fillStyle = 'rgba(150,180,205,0.16)'; ctx.fillRect(b.x + 8, shelfY, b.w - 16, 1) // lit top edge
                ctx.fillStyle = 'rgba(0,0,0,0.40)'
                for (let c = 0; c < 3; c++) ctx.fillRect(b.x + 13 + c * 16 - 5, shelfY - 1, 11, 2)
                for (let k = 0; k < vis.fill; k++) {
                    const col = k % 3, row = Math.floor(k / 3)
                    const bxp = b.x + 13 + col * 16
                    const byp = FLOOR_Y - 9 - row * 8
                    if (byp <= y + 10) continue
                    const squash = k >= fill - 3 ? 0.78 : 1
                    ctx.globalAlpha = 0.88
                    drawItem(ctx, vis.stack[k] || b.kind, bxp, byp, ((k * 7) % 5 - 2) * 0.14, true, squash)
                    ctx.globalAlpha = 1
                }
                // the full-pallet settle: the emptied pallet ghosts down, squashed
                if (vis.settle > 0 && vis.ghost.length > 0) {
                    const q = vis.settle / 14
                    ctx.globalAlpha = 0.55 * q
                    for (let k = 0; k < vis.ghost.length; k++) {
                        const col = k % 3, row = Math.floor(k / 3)
                        drawItem(ctx, vis.ghost[k], b.x + 13 + col * 16, FLOOR_Y - 6 - row * 8 * 0.42, 0, true, 0.32 + 0.24 * q)
                    }
                    ctx.globalAlpha = 1
                }
                // #2678 fill meter, #5567 legibility pass: a 6px gauge well with
                // quarter ticks and a bright ink meniscus — the old 2px sliver on
                // a 4px column was invisible at 1×. Same read: fill/cap, tag ink.
                const tag = BIN_TAG[i]
                const mTop = y + 10, mBot = FLOOR_Y - 3, mx = b.x + b.w - 8
                ctx.fillStyle = '#05080d'; ctx.fillRect(mx - 1, mTop - 1, 7, mBot - mTop + 2) // well + hairline
                ctx.fillStyle = '#0a0f16'; ctx.fillRect(mx, mTop, 5, mBot - mTop)
                ctx.fillStyle = 'rgba(160,180,205,0.30)' // quarter ticks (3 of 12 pieces)
                for (let q = 1; q <= 3; q++) ctx.fillRect(mx - 1, mBot - 1 - Math.round((mBot - mTop - 2) * q / 4), 2, 1)
                const inkH = Math.round((mBot - mTop - 2) * (fill / BIN_VIS.cap))
                if (inkH > 0) {
                    ctx.globalAlpha = 0.85
                    ctx.fillStyle = tag
                    ctx.fillRect(mx + 1, mBot - 1 - inkH, 3, inkH)
                    ctx.globalAlpha = 1
                    ctx.fillStyle = 'rgba(255,255,255,0.55)' // meniscus line on the ink top
                    ctx.fillRect(mx + 1, mBot - 1 - inkH, 3, 1)
                }
                if (vis.flash > 0) {
                    ctx.globalAlpha = Math.min(1, vis.flash / 18)
                    ctx.strokeStyle = tag; ctx.lineWidth = 1
                    ctx.strokeRect(b.x + 1.5, y + 1.5, b.w - 3, FLOOR_Y - y - 2)
                    ctx.globalAlpha = 1
                }
                // grounded: 1px shadow line on the floor at the bin's foot (#5201)
                ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(b.x - 1, FLOOR_Y + 1, b.w + 2, 1)
                // tag plate — backlit enamel: an ink-tinted face under the ink
                // border, a lit top hairline, and a dark halo under the label so
                // the ink reads on its own tint instead of floating on a void
                ctx.fillStyle = '#0d141d'; ctx.fillRect(b.x + 8, y + 24, b.w - 16, 12)
                ctx.globalAlpha = 0.20; ctx.fillStyle = BIN_TAG[i]; ctx.fillRect(b.x + 9, y + 25, b.w - 18, 10); ctx.globalAlpha = 1
                ctx.strokeStyle = BIN_TAG[i]; ctx.lineWidth = 1; ctx.strokeRect(b.x + 8.5, y + 24.5, b.w - 17, 11)
                ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(b.x + 9, y + 25, b.w - 18, 1)
                ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center'
                ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillText(b.label, b.x + b.w / 2 + 1, y + 34)
                ctx.fillStyle = BIN_TAG[i]; ctx.fillText(b.label, b.x + b.w / 2, y + 33)
                // corner bolts
                ctx.fillStyle = '#48586c'
                ctx.fillRect(b.x + 2, y + 6, 2, 2); ctx.fillRect(b.x + b.w - 4, y + 6, 2, 2)
            }
            ctx.textAlign = 'left'
            void tick
        }

        // #8838 art pass — the lamp pools land. The caged lamps hang in
        // paintBack and their air cones stop at the wall, so the look page's
        // "steel lit by lamp light" never reached the floor or the line: the
        // hall read as a flat dark field (sameness test, #8838). This pass
        // paints what the cones promised — a squashed amber pool on the hazard
        // floor and a catching glow on the tread under every lamp, swaying and
        // flickering on the bulb's own seeds so pool and lamp move as one.
        // Additive warm amber, drawn under the rail and the arms so the crane
        // stays the crispest object in the frame. Paint-only: the sim, the
        // state hash and every gate never see it (#1142).
        //
        // #10025 (round 2, gap 1) — the light story reaches the steel. The
        // #8838 pools sat at alpha .11-.16 and the cones faded at the wall, so
        // the declared amber never touched the racks, the rails or the
        // mid-ground steel (#10015's fix lit only the destination row). The
        // pools now land visibly, and three new catches complete the story:
        // a warm wash down the mid-wall column (uprights, patch plates and
        // seams catch amber under every lamp), a tight pool on the belt's lit
        // rail lip, and a 1px rim on the upright web edge facing each lamp —
        // the look page's rim-light language, in the house flat-fill stroke.
        const paintLamps = (tick) => {
            ctx.save()
            ctx.globalCompositeOperation = 'lighter'
            for (const L of bgSet('lamp', 3, (r) => [50 + Math.floor(r() * 320), r()])) {
                const sway = Math.sin(tick * 0.012 + L[1] * 9) * 2.4
                const lx = L[0] + sway
                const flick = 0.75 + 0.25 * Math.abs(Math.sin(tick * 0.11 + L[1] * 20))
                // floor pool — the lamp's true landing, on the hazard band
                ctx.save()
                ctx.translate(lx, FLOOR_Y + 13); ctx.scale(1, 0.3)
                const fp = ctx.createRadialGradient(0, 0, 2, 0, 0, 44)
                fp.addColorStop(0, `rgba(255,214,130,${0.24 * flick})`); fp.addColorStop(1, 'rgba(255,214,130,0)')
                ctx.fillStyle = fp; ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill()
                ctx.restore()
                // tread pool — the belt catches its lamp where the cargo rides.
                // #11485: at α 0.17 the pool never registered against the tread;
                // the line now visibly stands lit under each lamp.
                ctx.save()
                ctx.translate(lx, BELT_Y + 5); ctx.scale(1, 0.26)
                const bp = ctx.createRadialGradient(0, 0, 1, 0, 0, 34)
                bp.addColorStop(0, `rgba(255,214,130,${0.26 * flick})`); bp.addColorStop(1, 'rgba(255,214,130,0)')
                ctx.fillStyle = bp; ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill()
                ctx.restore()
                // mid-wall wash — the column of air between bulb and floor.
                // Additive, so every steel surface it crosses warms: the
                // I-beam uprights, the patch plates and the panel seams stop
                // reading as a flat navy void under each lamp (#10025).
                ctx.save()
                ctx.translate(lx, (BELT_Y + 14 + FLOOR_Y) / 2); ctx.scale(1, 1.6)
                const mw = ctx.createRadialGradient(0, 0, 4, 0, 0, 40)
                mw.addColorStop(0, `rgba(255,214,130,${0.08 * flick})`); mw.addColorStop(1, 'rgba(255,214,130,0)')
                ctx.fillStyle = mw; ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill()
                ctx.restore()
                // rail-lip catch — the belt's lit top lip is bare steel; a
                // tight warm pool so the rail reads lit where a lamp stands
                // over it instead of one uniform cold highlight.
                ctx.save()
                ctx.translate(lx, BELT_Y - 1); ctx.scale(1, 0.35)
                const rp = ctx.createRadialGradient(0, 0, 1, 0, 0, 18)
                rp.addColorStop(0, `rgba(255,214,130,${0.19 * flick})`); rp.addColorStop(1, 'rgba(255,214,130,0)')
                ctx.fillStyle = rp; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill()
                ctx.restore()
                // upright rim — the web edge of each I-beam facing the lamp
                // catches a 1px amber line, brightest on the nearest post and
                // gone past ~56 px: the steel visibly carries the lamp light.
                for (const cx of RACK_COLS) {
                    const d = Math.abs(cx - lx)
                    if (d > 56) continue
                    const a = (1 - d / 56) * 0.22 * flick
                    const edge = cx < lx ? cx + 2 : cx - 3
                    ctx.fillStyle = `rgba(255,214,130,${a})`
                    ctx.fillRect(edge, BELT_Y + 11, 1, FLOOR_Y - BELT_Y - 14)
                }
            }
            ctx.restore()
        }

        const paintArm = (seat, tick) => {
            const arm = gs.arms[seat]
            const skin = ARM_SKIN[seat], dark = ARM_DARK[seat]
            const ry = seat === 0 ? RAIL_Y : RAIL_Y + 9
            // #2755 carriage inertia: the paint rides the heavy ease, so the
            // gantry eases in when the pad bites and glides out (with a hair of
            // rail-flex rebound) before landing EXACTLY on the sim position.
            const x = Math.round(arm.x + craneVis[seat].off)
            // cable on a whip spring (#2678), stepped in doSim at sim rate; the
            // painter just reads where the head hangs this frame
            const whip = whips[seat].y
            ctx.strokeStyle = seat === 0 ? CABLE : 'rgba(159,174,190,0.8)'; ctx.lineWidth = 1.6
            ctx.beginPath(); ctx.moveTo(x, ry + 4); ctx.quadraticCurveTo(x + whip, (ry + arm.tip) / 2, x, arm.tip - 8); ctx.stroke()
            // claw head + jaws
            const open = arm.held !== null || arm.clamp > 0 ? 1.6 : 5.2
            const wob = arm.mode === 'lowering' && gs.tick % 8 < 4 ? 0.8 : 0
            ctx.fillStyle = dark; ctx.fillRect(x - 4, arm.tip - 9, 8, 5)
            ctx.fillStyle = skin; ctx.fillRect(x - 3.4, arm.tip - 8, 6.8, 2)
            ctx.strokeStyle = skin; ctx.lineWidth = 2.4
            ctx.beginPath(); ctx.moveTo(x - 3, arm.tip - 4); ctx.lineTo(x - open - wob, arm.tip + 2); ctx.lineTo(x - open + 1, arm.tip + 7); ctx.stroke()
            ctx.beginPath(); ctx.moveTo(x + 3, arm.tip - 4); ctx.lineTo(x + open + wob, arm.tip + 2); ctx.lineTo(x + open - 1, arm.tip + 7); ctx.stroke()
            // carried cargo hangs in the jaws
            if (arm.held !== null) {
                const it = gs.items.find((i2) => i2.id === arm.held)
                if (it) drawItem(ctx, it.kind, x, arm.tip + 9, it.rot, false, 1, it.id, lampRim(x, tick))
            }
            // #2684 slam meter: fragile cargo over a bin column paints its
            // projected fall — red pips while the landing would smash it,
            // green once feathered into the safe zone. Feather visibly and the
            // drop turns safe under your thumb.
            const slam = slamTell(gs, seat)
            // #2755 first-shift feather lesson: the first bottle of shift 2 wears
            // a one-time chevron + FEATHER under the carriage — the moment the
            // glass law can bite. Fades on its own clock; shift 3 never arms it.
            if (seat === 0 && featherVis.t > 0 && arm.held !== null) {
                const fade = Math.min(1, featherVis.t / 30)
                ctx.globalAlpha = fade * (tick % 24 < 14 ? 0.95 : 0.6)
                ctx.fillStyle = '#ffd257'
                ctx.beginPath(); ctx.moveTo(x - 4, ry + 12); ctx.lineTo(x + 4, ry + 12); ctx.lineTo(x, ry + 17); ctx.closePath(); ctx.fill()
                ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center'
                ctx.fillText('FEATHER', x, ry + 25)
                ctx.textAlign = 'left'; ctx.globalAlpha = 1
            }
            if (slam) {
                ctx.fillStyle = slam.safe ? RING_OK : RING_OFF
                ctx.globalAlpha = slam.safe ? 0.95 : 0.85
                for (let py = arm.tip + 21; py < BIN_TOP - 2; py += 6) ctx.fillRect(x - 1, py, 2, 3)
                ctx.globalAlpha = 1
            }
            // #2694 travel hint: glass in the air with no bin under it paints a
            // dim ghost column at its tagged home bin — the destination keeps
            // talking while the carriage crosses the gaps between bins.
            const travel = slam ? null : travelTell(gs, seat)
            if (travel) {
                const hb = BINS[travel.bin]
                const gx = Math.round(hb.x + hb.w / 2)
                ctx.fillStyle = travel.safe ? RING_OK : RING_OFF
                ctx.globalAlpha = 0.32 + 0.1 * (((tick >> 3) % 2))
                for (let py = Math.max(arm.tip + 21, BIN_TOP - 60); py < BIN_TOP - 2; py += 6) ctx.fillRect(gx - 1, py, 2, 3)
                ctx.fillRect(gx - 4, BIN_TOP - 1, 9, 2) // ghost lip over the home mouth
                ctx.globalAlpha = 1
            }
            // #2684 jaw warn: this descent lands on an off-axis barrel — the
            // slip is already decided, say it before the jaws bounce
            if (jawWarn(gs, seat)) {
                ctx.strokeStyle = '#ff5a4f'; ctx.lineWidth = 1.4
                ctx.globalAlpha = tick % 8 < 4 ? 0.9 : 0.5
                ctx.beginPath(); ctx.arc(x, arm.tip, 8.5, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke()
                ctx.globalAlpha = 1
            }
            // carriage on the rail: hazard-striped box with a beacon
            ctx.fillStyle = dark; ctx.fillRect(x - 11, ry - 8, 22, 13)
            ctx.fillStyle = skin; ctx.fillRect(x - 10, ry - 7, 20, 3)
            ctx.fillStyle = '#c8a11c'
            for (let sx = x - 9; sx < x + 9; sx += 6) ctx.fillRect(sx, ry - 2, 3, 5)
            const blink = (tick + seat * 17) % 40 < 20
            // #2690 rival intent: while his target memory is locked on a live
            // piece, his beacon stops blinking identity and burns steady under a
            // tag-coloured halo, and a marching dashed lead line runs to the
            // piece he's hunting. The memory is only ever written by the brain,
            // so a human at seat 2 carries no aim and paints nothing; and a
            // harness driving seat 1 through the contract paints, which is what
            // pickcheck's gates prove. Render-only — craneAim reads un-hashed
            // motion-carrier state (#1184 family).
            const aim = seat === 1 ? craneAim(gs, 1) : null
            const tag = aim ? TAG[aim.kind] : null
            ctx.fillStyle = aim ? skin : (blink ? skin : dark); circle(ctx, x, ry - 10, 2); ctx.fill()
            if (aim) {
                ctx.globalAlpha = tick % 24 < 12 ? 0.75 : 0.55
                ctx.fillStyle = tag; circle(ctx, x, ry - 10, 3.4); ctx.fill()
                const tx = Math.round(aim.x)
                ctx.globalAlpha = 0.85
                ctx.strokeStyle = tag; ctx.lineWidth = 1
                ctx.setLineDash([3, 5]); ctx.lineDashOffset = -(tick % 8)
                ctx.beginPath(); ctx.moveTo(x, ry - 14); ctx.lineTo(tx, BELT_Y - 5); ctx.stroke()
                ctx.setLineDash([])
                ctx.globalAlpha = 1
            }
            // wheels
            ctx.fillStyle = '#0d131b'; ctx.fillRect(x - 12, ry + 4, 5, 3); ctx.fillRect(x + 7, ry + 4, 5, 3)
        }

        const paintRail = () => {
            for (const [ry, shade] of [[RAIL_Y, '#3d4c5c'], [RAIL_Y + 9, '#2a3746']]) {
                ctx.fillStyle = '#2b3947'; ctx.fillRect(0, ry - 12, VIEW_W, 4)
                ctx.fillStyle = shade; ctx.fillRect(0, ry - 8, VIEW_W, 8)
                ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, ry + 2, VIEW_W, 3)
                ctx.fillStyle = '#1a2634'
                for (let x = 8; x < VIEW_W; x += 26) ctx.fillRect(x, ry - 7, 2, 6)
                ctx.fillStyle = '#48586c'
                for (let x = 20; x < VIEW_W; x += 78) { ctx.fillRect(x, ry - 11, 3, 3) }
            }
        }

        const paintFx = () => {
            for (let i = parts.length - 1; i >= 0; i--) {
                const p = parts[i]; p.t++; p.x += p.vx; p.y += p.vy; p.vy += p.g
                if (p.t > 26) { parts.splice(i, 1); continue }
                ctx.globalAlpha = 1 - p.t / 26; ctx.fillStyle = p.col
                ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2)
            }
            ctx.globalAlpha = 1
            // floating verdict labels
            for (let i = gs.fx.length - 1; i >= 0; i--) {
                const f = gs.fx[i]
                // #6048: on attract the shift clear + its clean-sheet subline
                // are one celebration unit and both ride the attract cycle as
                // their own message (see handleEvents) — painting them here
                // stacked them between the sign and the subtitle. The fx still
                // age in sim.js, so a skipped paint splices out at k > 46.
                if (screenRef.current === 'attract' && (f.t === 'shift' || f.t === 'perfect')) continue
                if (f.k > 46) { gs.fx.splice(i, 1); continue }
                ctx.globalAlpha = Math.max(0, 1 - f.k / 46)
                ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'
                const col = f.t === 'ok' ? '#5dff8f' : f.t === 'shift' ? '#ffd23f' : f.t === 'wave' ? '#7fd4ff' : '#ff5a4f'
                const yy = f.y - f.k * 0.4
                if (f.t === 'shift') {
                    ctx.globalAlpha = Math.min(1, f.k / 8)
                    ctx.fillStyle = 'rgba(10,14,20,0.8)'; ctx.fillRect(VIEW_W / 2 - 90, VIEW_H / 2 - 26, 180, 20)
                    ctx.fillStyle = col; ctx.font = 'bold 13px monospace'
                    ctx.fillText(f.msg, VIEW_W / 2, VIEW_H / 2 - 12)
                } else if (f.t === 'perfect') {
                    // #2742 — the gold sub-line rides the CLEAR card: same
                    // center column, just under the plate, fading with it.
                    ctx.globalAlpha = Math.min(1, f.k / 6) * Math.max(0, 1 - f.k / 46)
                    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 11px monospace'
                    ctx.fillText(f.msg, f.x, f.y)
                    ctx.fillStyle = '#fff3c4'; ctx.font = 'bold 7px monospace'
                    ctx.fillText('CLEAN SHEET', f.x, f.y + 9)
                } else if (f.t === 'wave') {
                    // marquee (#2214): the incoming wave is announced as a lit
                    // banner over the belt mouth — plate, corner lamps and a
                    // light sweep — not a 9px whisper that hides behind the crane.
                    if (f.k <= 40) {
                        const a = f.k < 5 ? f.k / 5 : f.k > 32 ? Math.max(0, (40 - f.k) / 8) : 1
                        ctx.globalAlpha = a
                        const bw = 176, bx = VIEW_W / 2 - bw / 2, by = BELT_Y - 40
                        ctx.fillStyle = 'rgba(10,14,20,0.88)'; ctx.fillRect(bx, by, bw, 18)
                        ctx.strokeStyle = '#c8a11c'; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, 17)
                        ctx.save(); ctx.beginPath(); ctx.rect(bx, by, bw, 18); ctx.clip()
                        const sw = (f.k / 40) * (bw + 30) - 15
                        ctx.fillStyle = 'rgba(255,235,190,0.13)'
                        ctx.beginPath(); ctx.moveTo(bx + sw - 14, by); ctx.lineTo(bx + sw, by); ctx.lineTo(bx + sw - 6, by + 18); ctx.lineTo(bx + sw - 20, by + 18); ctx.closePath(); ctx.fill()
                        ctx.restore()
                        ctx.fillStyle = '#7fd4ff'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center'
                        ctx.fillText(f.msg, VIEW_W / 2, by + 12)
                        const lamp = f.k % 12 < 6
                        ctx.fillStyle = lamp ? '#ffd23f' : '#7c5a1c'
                        ctx.fillRect(bx + 3, by + 7, 3, 3); ctx.fillRect(bx + bw - 6, by + 7, 3, 3)
                    }
                } else {
                    ctx.fillStyle = col; ctx.fillText(f.msg, f.x, yy)
                }
                ctx.globalAlpha = 1
            }
            ctx.textAlign = 'left'
        }

        const paintHud = (tick) => {
            ctx.fillStyle = 'rgba(8,12,18,0.72)'; ctx.fillRect(0, 0, VIEW_W, RAIL_Y - 12)
            // #6707 art pass — the score readout used to own the top-left
            // corner at (8,10)/(8,22), exactly where the shell chrome pins its
            // ARCADE/FEEDBACK pills: two text systems interleaved in one column
            // at every viewport scale (the #4042/#4268 lesson, at the canvas's
            // own scale — the pills are rem-fixed, the canvas is not). The
            // chrome-free, claw-free corner is the bottom centre, under the
            // bins and over the hazard stripe, so the score docks there as
            // mounted hardware: same dark-chip language as the fuse box and
            // the wave pip row, completing the HUD's vertical spine — shift /
            // quota / fuses above, score at its foot. Painter-only: sim,
            // cadence and semantics unchanged.
            // shift + clock
            ctx.textAlign = 'center'
            ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 10px monospace'
            ctx.fillText(`SHIFT ${gs.shift + 1}`, VIEW_W / 2, 9)
            const left = 1 - gs.shiftTick / SHIFT_TICKS
            ctx.fillStyle = '#2b3947'; ctx.fillRect(VIEW_W / 2 - 60, 12, 120, 4)
            ctx.fillStyle = left < 0.18 ? (tick % 20 < 10 ? '#ff5a4f' : '#7c2f28') : '#5dff8f'
            ctx.fillRect(VIEW_W / 2 - 60, 12, 120 * Math.max(0, left), 4)
            // quota gauge — amber pulse when one pick stands between here and the whistle;
            // #12135 gap 0 (scout round 1, #11943): past the quota the read RESTYLES
            // (`QUOTA CLEARED`, then `QUOTA CLEARED +n` as surplus banks) in the
            // clock's green instead of overflowing the target with a "QUOTA 43/18".
            // Painter-only: quotaRead is the same pure law the gates pin — sim,
            // cadence and semantics unchanged, the shift still runs to its whistle.
            const g = quotaRead(gs)
            ctx.fillStyle = g.cleared ? '#5dff8f' : (g.near && tick % 16 < 8 ? '#ffd23f' : '#8fa8c0')
            ctx.font = `bold ${g.near ? 9 : 8}px monospace`
            ctx.fillText(g.text, VIEW_W / 2, 24)
            // #4042 — the fuse box docks CENTRE below QUOTA, not in the top-right
            // corner: the docked WATCH pill hangs over exactly that viewport column
            // at mid-size windows and buried the FUSES label there (the LL #3566
            // lesson — a centred row can never reach the right-anchored pill at
            // any viewport). Same dark-chip language as the wave-pip row; the
            // #2734 REC beacon rides along, so only chrome sits under the pill's
            // column now. Painter-only: sim, cadence and semantics unchanged.
            // #6051 — the REC beacon got its own row INSIDE the chip instead of
            // squeezing beside the fuse dots: the single-row chip had to widen to
            // half 42 to hold 'REC', which pushed the chip's right edge into the
            // WATCH-pill column at 320x240. The chip keeps half 31 and grows
            // DOWN (13 -> 22) when recording; the beacon dot + 'REC' sit centred
            // on row two under a hairline divider. Colours and blink cadence
            // (#2734) unchanged; nothing else paints in the centre column until
            // the claw tip stows at y52.
            {
                const rec = Boolean(episode)
                const half = 31 // half chip width, canvas px — one width, both states (pinned by watchpillcheck)
                const cx = VIEW_W / 2
                const ch = rec ? 22 : 13 // chip height: row two only exists while recording
                ctx.fillStyle = 'rgba(8,12,18,0.72)'; ctx.fillRect(cx - half, 27, half * 2, ch)
                ctx.strokeStyle = 'rgba(96,120,145,0.35)'; ctx.lineWidth = 1
                ctx.strokeRect(cx - half + 0.5, 27.5, half * 2 - 1, ch - 1)
                ctx.textAlign = 'right'; ctx.fillStyle = '#8fa8c0'; ctx.font = 'bold 7px monospace'
                ctx.fillText('FUSES', cx - 5, 36)
                for (let i = 0; i < FUSES; i++) {
                    const alive = i >= gs.warnings
                    const fx = cx + 2 + i * 8
                    ctx.fillStyle = alive ? (gs.warnings === FUSES - 1 && tick % 24 < 12 ? '#ff9d4f' : '#5dff8f') : '#3a2020'
                    circle(ctx, fx, 33.5, 2.9); ctx.fill()
                    ctx.strokeStyle = '#0d131b'; ctx.lineWidth = 1; circle(ctx, fx, 33.5, 2.9); ctx.stroke()
                    if (!alive) { ctx.strokeStyle = '#5c3030'; ctx.beginPath(); ctx.moveTo(fx - 2.1, 31.7); ctx.lineTo(fx + 2.1, 35.3); ctx.stroke() }
                }
                if (rec) {
                    // #6051 row two: hairline divider, then the beacon centred on
                    // its own line — dot + 'REC' as one unit, never touching the
                    // chip border or the fuse-dot column above.
                    ctx.strokeStyle = 'rgba(96,120,145,0.22)'; ctx.lineWidth = 1
                    ctx.beginPath(); ctx.moveTo(cx - half + 3, 40.5); ctx.lineTo(cx + half - 3, 40.5); ctx.stroke()
                    const lit = tick % 40 < 24
                    ctx.fillStyle = lit ? '#ff5a4f' : '#5c2622'
                    circle(ctx, cx - 8, 44.5, 2.6); ctx.fill()
                    ctx.textAlign = 'left'; ctx.fillStyle = lit ? '#e8a49a' : '#7a4a44'
                    ctx.font = 'bold 7px monospace'
                    ctx.fillText('REC', cx - 2, 47)
                }
            }
            // #6707 — score + combo docked bottom-centre (see the note up top):
            // one line on a mounted plate, label grey / digits white / combo
            // amber, bolt heads and a drop shadow in the #6049 hardware idiom
            // so the plate reads bolted to the stripe, not pasted on it.
            let scoreHalf = 0
            {
                const digits = String(gs.score).padStart(6, '0')
                const combo = gs.combo >= 2 ? `×${gs.combo}` : null
                ctx.font = 'bold 7px monospace'
                const lw = ctx.measureText('SCORE').width
                ctx.font = 'bold 11px monospace'
                const dw = ctx.measureText(digits).width
                ctx.font = 'bold 10px monospace'
                const cw = combo ? ctx.measureText(combo).width : 0
                const half = Math.ceil((lw + 6 + dw + (combo ? 6 + cw : 0)) / 2) + 6
                scoreHalf = half
                const cy = 214
                const cx = VIEW_W / 2
                ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(cx - half, cy + 17, half * 2, 1)
                ctx.fillStyle = 'rgba(8,12,18,0.85)'; ctx.fillRect(cx - half, cy, half * 2, 16)
                ctx.strokeStyle = 'rgba(96,120,145,0.35)'; ctx.lineWidth = 1
                ctx.strokeRect(cx - half + 0.5, cy + 0.5, half * 2 - 1, 15)
                ctx.fillStyle = 'rgba(160,180,205,0.8)'
                ctx.fillRect(cx - half + 2, cy + 7, 2, 2); ctx.fillRect(cx + half - 4, cy + 7, 2, 2)
                let x = cx - half + 7
                ctx.textAlign = 'left'; ctx.fillStyle = '#8fa8c0'; ctx.font = 'bold 7px monospace'
                ctx.fillText('SCORE', x, cy + 11); x += lw + 6
                ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px monospace'
                ctx.fillText(digits, x, cy + 11.5); x += dw + 6
                if (combo) { ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 10px monospace'; ctx.fillText(combo, x, cy + 11) }
            }
            // Scout round 1 (#11943) — THE RACE READ. The marquee promises
            // RACE THE FOREMAN, but the only score on the floor was the SHARED
            // line total; the per-seat banks (the race itself) first appeared
            // on the over card and there only the rival's half — a player could
            // not tell at any moment whether they were winning the race. This
            // chip docks beside the score plate on the same stripe, in the same
            // mounted-hardware idiom (#6049/#6707: dark plate, hairline, bolt
            // heads, drop shadow), and reads the sim's own banks live: YOU in
            // seat one's rail skin, the rival in seat two's, the rival's label
            // FOREMAN or P2 as the seat law says. Painter-only: the banks are
            // sim state the chip merely reads — sim, pads and every state hash
            // are untouched (#1142 law). The read itself lives in visuals.js
            // (raceChipRead) so the `race` mutant can kill it at its root, the
            // TAKE/BIN_VIS law — and the painter draws exactly what it returns.
            const race = raceChipRead(gs, humanSeat2Ref.current)
            if (race) {
                const { you, rival, labelRival: rivalLabel } = race
                ctx.font = 'bold 7px monospace'
                const yw = ctx.measureText('YOU').width
                const rw = ctx.measureText(rivalLabel).width
                ctx.font = 'bold 8px monospace'
                const bw = Math.max(ctx.measureText(you).width, ctx.measureText(rival).width)
                const chipW = 7 + yw + 3 + bw + 5 + 1 + 5 + rw + 3 + bw + 7
                const x0 = VIEW_W / 2 + scoreHalf + 6
                const cy = 214
                ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x0, cy + 17, chipW, 1)
                ctx.fillStyle = 'rgba(8,12,18,0.85)'; ctx.fillRect(x0, cy, chipW, 16)
                ctx.strokeStyle = 'rgba(96,120,145,0.35)'; ctx.lineWidth = 1
                ctx.strokeRect(x0 + 0.5, cy + 0.5, chipW - 1, 15)
                ctx.fillStyle = 'rgba(160,180,205,0.8)'
                ctx.fillRect(x0 + 2, cy + 7, 2, 2); ctx.fillRect(x0 + chipW - 4, cy + 7, 2, 2)
                let x = x0 + 7
                ctx.textAlign = 'left'
                ctx.font = 'bold 7px monospace'; ctx.fillStyle = '#8fa8c0'
                ctx.fillText('YOU', x, cy + 11); x += yw + 3
                ctx.font = 'bold 8px monospace'; ctx.fillStyle = ARM_SKIN[0]
                ctx.fillText(you, x, cy + 11.5); x += bw + 5
                ctx.font = 'bold 7px monospace'; ctx.fillStyle = '#5a6b7d'
                ctx.fillText('·', x, cy + 11); x += 6
                ctx.font = 'bold 7px monospace'; ctx.fillStyle = '#8fa8c0'
                ctx.fillText(rivalLabel, x, cy + 11); x += rw + 3
                ctx.font = 'bold 8px monospace'; ctx.fillStyle = ARM_SKIN[1]
                ctx.fillText(rival, x, cy + 11.5)
            }
            // #2734 REC beacon — moved Centre with the fuse box in #4042 (above);
            // its blink still rides the house fuse-pulse cadence, dark phase
            // ember-dim, and it still only burns while an episode records.
            // wave-progress pips (#2223): one lamp per piece in the wave on the
            // line — still-coming pieces glow ice-blue, pieces that have ridden
            // in go dark, so the burst can be counted before it lands. The row
            // sits on the wall between belt and bins where nothing else paints
            // (over the belt-leg crossbar), and previews the next wave, full
            // and lit, through the breather.
            {
                const wv = WAVES[Math.min(gs.shift, WAVES.length - 1)][gs.wave.wi]
                const pipW = wv.kinds.length * 8 - 4
                const px0 = Math.round(VIEW_W / 2 - pipW / 2)
                // #6049 — anchor the row to the wall: two hang stems from the
                // belt frame's underside, corner bolt heads and a 1px drop
                // shadow, so the chip reads as mounted hardware instead of a
                // rectangle pasted on the mid band (the wire + bolt-head
                // language the belt/stripe seam and the uprights already use).
                ctx.strokeStyle = 'rgba(120,146,176,0.5)'; ctx.lineWidth = 1
                ctx.beginPath(); ctx.moveTo(px0 - 2, 112); ctx.lineTo(px0 - 2, 121); ctx.moveTo(px0 + pipW + 2, 112); ctx.lineTo(px0 + pipW + 2, 121); ctx.stroke()
                ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(px0 - 4, 134, pipW + 8, 1)
                ctx.fillStyle = 'rgba(8,12,18,0.72)'; ctx.fillRect(px0 - 5, 121, pipW + 10, 12)
                ctx.strokeStyle = 'rgba(96,120,145,0.35)'; ctx.lineWidth = 1
                ctx.strokeRect(px0 - 4.5, 121.5, pipW + 9, 11)
                ctx.fillStyle = 'rgba(160,180,205,0.8)'
                ctx.fillRect(px0 - 3, 123, 2, 2); ctx.fillRect(px0 + pipW + 1, 123, 2, 2)
                for (let i = 0; i < wv.kinds.length; i++) {
                    const coming = i >= gs.wave.ki
                    ctx.fillStyle = coming ? '#7fd4ff' : '#243140'
                    circle(ctx, px0 + i * 8 + 2, 127, 2.2); ctx.fill()
                    if (coming) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(px0 + i * 8 + 1, 125, 1, 1) }
                }
            }
            ctx.textAlign = 'left'
            void musicZone
        }

        const paintAttract = (tick) => {
            ctx.fillStyle = 'rgba(8,10,16,0.62)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H)
            ctx.textAlign = 'center'
            const beat = Math.min(1, attractAt / 34), ease = beat < 1 ? 1 - (1 - beat) * (1 - beat) : 1
            const bob = Math.sin(tick * 0.05) * 2 + (1 - ease) * 10
            ctx.globalAlpha = ease
            // sign box
            ctx.fillStyle = 'rgba(10,14,20,0.85)'; ctx.fillRect(VIEW_W / 2 - 120, 58 + bob, 240, 44)
            ctx.strokeStyle = '#c8a11c'; ctx.lineWidth = 2; ctx.strokeRect(VIEW_W / 2 - 120, 58 + bob, 240, 44)
            ctx.font = 'bold 26px monospace'
            // neon tubes: one buzzes dark every so often, warm glow behind both
            const flick1 = (tick % 181 < 3 || tick % 97 < 2) ? 0.3 : 1
            const flick2 = (tick % 157 < 2 || tick % 113 < 3) ? 0.35 : 1
            ctx.shadowColor = '#ff8c1a'; ctx.shadowBlur = 6
            ctx.globalAlpha = ease * flick1; ctx.fillStyle = '#ff8c1a'; ctx.fillText('PICK', VIEW_W / 2 - 34, 90 + bob)
            ctx.shadowColor = '#5dff8f'
            ctx.globalAlpha = ease * flick2; ctx.fillStyle = '#5dff8f'; ctx.fillText('RUSH', VIEW_W / 2 + 38, 90 + bob)
            ctx.shadowBlur = 0; ctx.globalAlpha = ease
            ctx.font = 'bold 8px monospace'; ctx.fillStyle = '#8fa8c0'
            ctx.fillText('NIGHT SHIFT SORTING CO. — EST. 19XX', VIEW_W / 2, 116 + bob)
            ctx.globalAlpha = 1
            // #4038 ticket panel: the three lower attract lines rode the bin row with no
            // backing — the blue seats line sat on the lit CRATE/CAN/COIL tag plates.
            // Back the stack in the sign's own language (dark plate, dim wire border);
            // painter-only, the demo still runs behind and beside it.
            ctx.fillStyle = 'rgba(10,14,20,0.88)'; ctx.fillRect(VIEW_W / 2 - 152, 139, 304, 54)
            ctx.strokeStyle = '#3a4c60'; ctx.lineWidth = 1
            ctx.strokeRect(VIEW_W / 2 - 151.5, 139.5, 303, 53)
            if (tick % 60 < 40) {
                ctx.font = 'bold 11px monospace'; ctx.fillStyle = '#ffffff'
                ctx.fillText('PRESS ANY KEY / TAP TO CLOCK IN', VIEW_W / 2, 150)
            }
            ctx.font = '9px monospace'; ctx.fillStyle = '#7ec8ff'
            const seats = humanSeat2Ref.current ? '2 HUMANS — ONE BELT' : 'RACE THE FOREMAN (CPU)'
            ctx.fillText(seats + ' — P / C ON THIS SCREEN', VIEW_W / 2, 168)
            const board = (() => { try { return JSON.parse(localStorage.getItem('pickrush.board') || '[]') } catch { return [] } })()
            if (board.length) {
                ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 9px monospace'
                ctx.fillText(`BEST SORT: ${board[0].score}`, VIEW_W / 2, 186)
            }
            ctx.textAlign = 'left'
        }

        const paintOver = (tick) => {
            ctx.fillStyle = 'rgba(8,10,16,0.78)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H)
            ctx.textAlign = 'center'
            const won = gs.end === 'win'
            ctx.font = 'bold 22px monospace'
            ctx.fillStyle = won ? '#5dff8f' : '#ff5a4f'
            ctx.fillText(won ? 'CONTRACT COMPLETED' : "YOU'RE FIRED", VIEW_W / 2, 92)
            ctx.font = '10px monospace'; ctx.fillStyle = '#8fa8c0'
            ctx.fillText(gs.endReason, VIEW_W / 2, 110)
            ctx.font = 'bold 14px monospace'; ctx.fillStyle = '#ffffff'
            ctx.fillText(`SCORE ${gs.score}`, VIEW_W / 2, 136)
            ctx.font = '9px monospace'; ctx.fillStyle = '#8fa8c0'
            // #2742 — the run's PERFECT count rides the detail line, gold when earned.
            ctx.fillText(`BEST COMBO ×${gs.bestCombo} — SHIFT ${gs.shift + 1} — PIECES ${gs.binFill.reduce((a, b) => a + b, 0)}`, VIEW_W / 2, 152)
            if (perfectRun.n > 0) {
                ctx.font = 'bold 10px monospace'; ctx.fillStyle = '#ffd23f'
                ctx.fillText(`PERFECT SHIFTS ×${perfectRun.n} (+${perfectRun.list.reduce((a, p) => a + p.pts, 0)})`, VIEW_W / 2, 126)
                ctx.font = '9px monospace'; ctx.fillStyle = '#8fa8c0'
            }
            if (gs.players > 1) {
                if (humanSeat2Ref.current) {
                    // #12246 — the 2P over card gets the verdict treatment the
                    // CPU card got in #12243: the banks read in their own seat
                    // skins and the verdict the difference says rides the line
                    // in headline ink — no arithmetic for the players.
                    // Painter-only: cardRaceRead (visuals.js, pure) is the
                    // source; sim, pads and every state hash are untouched
                    // (#1142 law), and `PICK_MUT=race` reverts the line to its
                    // bare shape at the same root as the CPU card's.
                    const read = cardRaceRead(gs)
                    ctx.font = 'bold 9px monospace'
                    const segs = read ? [
                        ['LINE CHIEF: ', '#8fa8c0'], [read.you, ARM_SKIN[0]],
                        [' — TRAINEE: ', '#8fa8c0'], [read.rival, ARM_SKIN[1]],
                        [' — ', '#5a6b7d'], [read.verdict2p, '#ffffff'],
                    ] : [
                        [`LINE CHIEF: ${gs.arms[0].score || 0} — TRAINEE: ${gs.arms[1].score || 0}`, ARM_SKIN[1]],
                    ]
                    let total = 0
                    for (const [t] of segs) total += ctx.measureText(t).width
                    let x = VIEW_W / 2 - total / 2
                    ctx.textAlign = 'left'
                    for (const [t, c] of segs) { ctx.fillStyle = c; ctx.fillText(t, x, 168); x += ctx.measureText(t).width }
                    ctx.textAlign = 'center'
                } else {
                    // #12243 — THE CARD'S RACE READ: the card named the rival's
                    // bank and the shared total but never the player's own — the
                    // race's outcome was unreadable here even though the chip
                    // told it live (#11943's gap). The card now mirrors the
                    // chip's readout: your bank in seat one's skin, the rival's
                    // in seat two's, and the verdict the bank difference says —
                    // white, the card's own headline ink. Painter-only:
                    // cardRaceRead (visuals.js, pure) is the source; sim, pads
                    // and every state hash are untouched (#1142 law), and
                    // `PICK_MUT=race` reverts the line at its root.
                    const read = cardRaceRead(gs)
                    if (read) {
                        ctx.font = 'bold 9px monospace'
                        const segs = [
                            ['YOU ', '#8fa8c0'], [read.you, ARM_SKIN[0]],
                            [' · ', '#5a6b7d'], ['FOREMAN ', '#8fa8c0'], [read.rival, ARM_SKIN[1]],
                            [' — ', '#5a6b7d'], [read.text, '#ffffff'],
                        ]
                        let total = 0
                        for (const [t] of segs) total += ctx.measureText(t).width
                        let x = VIEW_W / 2 - total / 2
                        ctx.textAlign = 'left'
                        for (const [t, c] of segs) { ctx.fillStyle = c; ctx.fillText(t, x, 168); x += ctx.measureText(t).width }
                        ctx.textAlign = 'center'
                    }
                }
            }
            // #2734 the take was banked as a labelled Plaicraft episode — the
            // card says so: your drops, labelled by the same law that scored them.
            if (lastBank) {
                ctx.font = 'bold 8px monospace'; ctx.fillStyle = '#9fc0d8'
                ctx.fillText(`TAKE BANKED — HITS ${lastBank.hits} · MISSES ${lastBank.misses} · EPISODES STORED ${episodeStats().saved}`, VIEW_W / 2, 182)
                ctx.font = 'bold 9px monospace'; ctx.fillStyle = '#5dff8f'
                ctx.fillText('R — SEE YOUR BEST 10s', VIEW_W / 2, 210) // #2764 the brag offer
            }
            if (tick % 60 < 40) {
                ctx.font = 'bold 11px monospace'; ctx.fillStyle = '#ffffff'
                ctx.fillText('PRESS ANY KEY TO CLOCK BACK IN', VIEW_W / 2, 196)
            }
            ctx.textAlign = 'left'
        }

        // #2764 — the reel paints over the re-run world: a dashcam badge (red
        // REC dot, house fuse-pulse cadence), a progress line along the bezel,
        // and the moment's caption fading in over the first two seconds.
        const paintReplay = (tick) => {
            ctx.fillStyle = 'rgba(8,10,16,0.72)'; ctx.fillRect(6, 6, 86, 15)
            ctx.strokeStyle = '#3a4c60'; ctx.lineWidth = 1; ctx.strokeRect(6.5, 6.5, 85, 14)
            if (tick % 40 < 26) { ctx.fillStyle = '#ff5a4f'; circle(ctx, 14, 13.5, 3); ctx.fill() }
            ctx.textAlign = 'left'; ctx.font = 'bold 9px monospace'; ctx.fillStyle = '#ffffff'
            ctx.fillText('REPLAY', 21, 17)
            const span = Math.max(1, rp.end - rp.start + 1)
            ctx.fillStyle = '#37475a'; ctx.fillRect(8, VIEW_H - 9, VIEW_W - 16, 2)
            ctx.fillStyle = '#ffd23f'; ctx.fillRect(8, VIEW_H - 9, Math.round((VIEW_W - 16) * rp.at / span), 2)
            if (rp.at < 150) {
                ctx.save()
                ctx.globalAlpha = Math.min(1, (150 - rp.at) / 45)
                ctx.textAlign = 'center'; ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#ffd23f'
                ctx.fillText(rp.pts > 0 ? `BEST SAVE +${rp.pts}` : 'FINAL SECONDS', VIEW_W / 2, 58)
                ctx.restore()
            }
        }

        const paint = () => {
            const tick = gs.tick
            const sx = shake > 0 ? Math.round((Math.random() - 0.5) * shake) : 0
            const sy = shake > 0 ? Math.round((Math.random() - 0.5) * shake) : 0
            if (shake > 0) shake *= 0.84
            if (shake < 0.3) shake = 0
            ctx.save(); ctx.translate(sx, sy)
            paintBack(tick)
            paintFloor()
            paintRacks()
            paintBelt(tick)
            if (boost > 0) {
                ctx.globalAlpha = (boost / 52) * 0.4
                ctx.strokeStyle = '#9fb8d0'; ctx.lineWidth = 1
                const bo = (tick * 6) % 26
                for (let x = -26 + bo; x < VIEW_W; x += 26) {
                    ctx.beginPath(); ctx.moveTo(x, BELT_Y + 3); ctx.lineTo(x + 12, BELT_Y + 3); ctx.stroke()
                    ctx.beginPath(); ctx.moveTo(x + 13, BELT_Y + 8); ctx.lineTo(x + 25, BELT_Y + 8); ctx.stroke()
                }
                ctx.globalAlpha = 1
                boost--
            }
            // items behind the claw? cargo under the belt line draws over bins
            for (const it of gs.items) {
                if (it.carriedBy !== -1) continue
                if (it.onBelt) contactShadow(ctx, it) // #6050 seat the piece on the tread
                drawItem(ctx, it.kind, Math.round(it.x), Math.round(it.y), it.rot, false, 1, it.id, lampRim(it.x, tick))
                paintTell(it, tick) // #2684 catch ring / fragile glint
            }
            paintBins(tick)
            for (let i = landings.length - 1; i >= 0; i--) {
                const l = landings[i]; l.t++
                if (l.t > 10) { landings.splice(i, 1); continue }
                // deeper first-frame squash, quick recovery — the load lands HEAVY (#2214)
                // seed off the landing's fixed x/bin (no id on the drop event —
                // the sim stays untouched, #1142); a 10-frame squash, so the
                // shade only ever reads for an instant under the bin lip
                drawItem(ctx, l.kind, Math.round(l.x), BIN_TOP + 4, 0, false, 0.32 + 0.68 * Math.min(1, l.t / 8),
                    (((l.x * 131) | 0) * 31 + (l.bin + 2) * 7) >>> 0, lampRim(l.x, tick))
                if (l.bin >= 0 && l.bin < BINS.length && l.t <= 4) {
                    const b = BINS[l.bin]
                    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(b.x + 4, BIN_TOP + 1 + (4 - l.t) * 0.6, b.w - 8, 2)
                }
            }
            paintLamps(tick)
            paintRail()
            for (let s = 0; s < gs.arms.length; s++) paintArm(s, tick)
            paintFx()
            ctx.restore()
            paintHud(tick)
            if (flash > 0) { ctx.fillStyle = `rgba(255,60,50,${flash / 40})`; ctx.fillRect(0, 0, VIEW_W, VIEW_H); flash-- }
            if (screenRef.current === 'attract') { paintAttract(tick); attractAt++ } else attractAt = 0
            if (screenRef.current === 'over') paintOver(tick)
            if (screenRef.current === 'replay' && rp) paintReplay(tick) // #2764 dashcam badge + progress + moment caption
            // toast
            if (hudRef.current.toastT > 0) { hudRef.current.toastT--; if (hudRef.current.toastT === 0 && hudRef.current.toast) hudRef.current.toast.textContent = '' }
            setHum(screenRef.current === 'play' || screenRef.current === 'attract', SHIFTS[Math.min(gs.shift, SHIFTS.length - 1)].speed, screenRef.current === 'play' ? zoneForShift(gs.shift) : 0)
            // live HUD text
            if (hudRef.current.seats) hudRef.current.seats.textContent = gs.players > 1 ? (humanSeat2Ref.current ? 'P1 vs P2' : 'P1 vs FOREMAN') : 'SOLO LINE'
            if (hudRef.current.speedTag) hudRef.current.speedTag.textContent = `×${SHIFTS[Math.min(gs.shift, SHIFTS.length - 1)].speed.toFixed(2)}`
        }

        const loop = (now) => {
            raf = requestAnimationFrame(loop)
            if (!last) last = now
            let dt = now - last
            last = now
            if (dt > 250) dt = 250
            acc += dt
            let n = 0
            while (acc >= SIM_MS && n < 8) {
                acc -= SIM_MS; n++
                if (!pausedRef.current && !contractHoldsLoop()) doSim()
            }
            paint()
        }

        const startPlay = () => {
            // #737: honor ?seed=N so a filed feedback report's seed replays this exact world.
            gs = makeGame(seedFromQuery() ?? ((Math.random() * 2 ** 31) | 0), 2)
            parts.length = 0; gs.fx.length = 0; landings.length = 0; boost = 0
            ambFired.length = 0 // #2234 a new contract starts on the quiet early floor
            waveCues.length = 0 // #2223 the line's rhythm restarts with it
            perfectRun.n = 0; perfectRun.list.length = 0 // #2742 clean sheets start with the contract
            watchingRef.current = false; setWatching(false) // #1637 a new shift starts in your hands
            setCanWatch(false) // #2764 the reel offer belongs to the shift you just finished
            setEnd(null)
            beginEpisode() // #2734 the shift you're about to play gets banked
            setMode('play')
            audioController.playTone(220, 0.08, 'square', 0.06)
            audioController.playTone(330, 0.12, 'square', 0.06, 0.09)
        }

        const onKeyDown = (e) => {
            if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
            if (e.code === 'Escape' || e.code === 'Backquote') {
                if (screenRef.current === 'play') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current) }
                return
            }
            if (pausedRef.current) return
            if (screenRef.current === 'attract') {
                if (e.code === 'KeyP') { humanSeat2Ref.current = true; return }
                if (e.code === 'KeyC') { humanSeat2Ref.current = false; return }
                startPlay()
                return
            }
            if (screenRef.current === 'replay') { rp = null; demoRewind(); setMode('attract'); return } // any key cuts the reel (#2764)
            if (screenRef.current === 'over') {
                if (performance.now() - overAt < 600) return
                if (e.code === 'KeyR' && lastBank && watchTake(lastBank.file)) return // #2764 R — watch the best 10 s
                setMode('attract')
                gs = makeGame(1337, 2)
                return
            }
            // #1637 WATCH: Y seats the proven brain at seat 1 from any live belt
            // state; seat-1 keys take it back — seat-2 keys never unseat it
            // (your partner keeps their seat).
            if (isWatchKey(e)) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else if (!gs.end) { watchingRef.current = true; setWatching(true); playWatchStart() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e) && !(humanSeat2Ref.current && ['KeyA', 'KeyD', 'KeyS', 'KeyF'].includes(e.code))) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (e.code === 'ArrowLeft') keys.left = true
            if (e.code === 'ArrowRight') keys.right = true
            if (e.code === 'ArrowDown') keys.down = true
            if (e.code === 'Space' || e.code === 'KeyZ') { if (!e.repeat) edgeA = true }
            if (e.code === 'KeyB') { if (!e.repeat) edgeB = true }
            if (humanSeat2Ref.current) {
                if (e.code === 'KeyA') keys2.left = true
                if (e.code === 'KeyD') keys2.right = true
                if (e.code === 'KeyS') keys2.down = true
                if (e.code === 'KeyF' && !e.repeat) edge2A = true
            }
        }
        const onKeyUp = (e) => {
            if (e.code === 'ArrowLeft') keys.left = false
            if (e.code === 'ArrowRight') keys.right = false
            if (e.code === 'ArrowDown') keys.down = false
            if (e.code === 'KeyA') keys2.left = false
            if (e.code === 'KeyD') keys2.right = false
            if (e.code === 'KeyS') keys2.down = false
        }
        const onPointerDown = () => {
            if (screenRef.current === 'attract') startPlay()
            else if (screenRef.current === 'replay') { rp = null; demoRewind(); setMode('attract') } // #2764 a tap cuts the reel
            else if (screenRef.current === 'over' && performance.now() - overAt > 600) { setMode('attract'); demoRewind() }
            // #1637 WATCH: a touch on the belt means you want the claw — hand back.
            // (The WATCH pill stopPropagations its press; the pad's own keydowns
            // already take over.)
            else if (screenRef.current === 'play' && watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
        }

        // ---- contract (QA bots / replays / RL) ----
        const simState = () => ({
            tick: gs.tick,
            score: gs.score,
            done: !!gs.end,
            players: gs.players,
            seed: gs.seed,
            hash: gs.hash,
            shift: gs.shift,
            quota: SHIFTS[Math.min(gs.shift, SHIFTS.length - 1)].quota,
            correct: gs.correct,
            quotaNear: !gs.end && gs.correct > 0 && SHIFTS[Math.min(gs.shift, SHIFTS.length - 1)].quota - gs.correct === 1,
            quotaOver: gs.correct - SHIFTS[Math.min(gs.shift, SHIFTS.length - 1)].quota, // #12135 gap 0: surplus past the quota (<0 = still short)
            combo: gs.combo,
            fusesLeft: FUSES - gs.warnings,
            beltV: Math.round(1.05 * SHIFTS[Math.min(gs.shift, SHIFTS.length - 1)].speed * 1000) / 1000,
            waveName: WAVES[Math.min(gs.shift, WAVES.length - 1)][gs.wave.wi].name,
            waveTotal: WAVES[Math.min(gs.shift, WAVES.length - 1)][gs.wave.wi].kinds.length, // #2223 pips
            waveSpawned: gs.wave.ki,                                                        // #2223 pips dimmed
            binVis: binVis.map((v) => v.fill), // #2678 fill-meter columns (render-only)
            binLamp: binVis.map((v) => v.flash > 0), // #2678 full-bin lamps lit now
            whip: Math.round(whips[0].y * 100) / 100, // #2678 cable head offset, world px
            ease: Math.round(craneVis[0].off * 100) / 100, // #2755 carriage paint lag behind the sim, world px
            feather: featherVis.t, // #2755 feather-lesson timer (>0 while lit, shift-2 carry only)
            barrelTell: gs.items.reduce((acc, it) => {
                const r = it.onBelt && it.carriedBy === -1 ? catchRing(it) : null
                if (r) acc.push([it.id, r, Math.round(it.x)])
                return acc
            }, []), // #2684 catch-ring truth per rolling piece on the belt
            slamTell: (() => { const t = slamTell(gs, 0); return t ? [t.impact, t.safe ? 1 : 0, t.dy] : null })(), // #2684 projected landing of carried glass
            travelTell: (() => { const t = travelTell(gs, 0); return t ? [t.impact, t.safe ? 1 : 0, t.bin, t.dx] : null })(), // #2694 ghost hint: home bin + fall verdict while between bins
            jawWarn: gs.arms.map((a, s2) => jawWarn(gs, s2)), // #2684 descent aimed at off-axis cargo
            rivalAim: (() => { const a = craneAim(gs, 1); return a ? [a.id, Math.round(a.x * 10) / 10, a.bin] : null })(), // #2690 the piece the foreman crane is hunting
            ringClaim: gs.items.reduce((acc, it) => { const c = it.onBelt && it.carriedBy === -1 && KINDS[it.kind].roll ? ringClaim(gs, it, 0) : null; if (c) acc.push([it.id, c]); return acc }, []), // #2690 whose claw is converging on each barrel
            ambZone: zoneForShift(gs.shift), // #2234 era the floor sounds like
            pos: Math.round(gs.arms[0].x * 10) / 10,
            clawY: Math.round(gs.arms[0].tip * 10) / 10,
            carried: gs.arms[0].held !== null ? gs.items.find((i2) => i2.id === gs.arms[0].held)?.kind || 'x' : '',
            arm2Pos: gs.arms[1] ? Math.round(gs.arms[1].x * 10) / 10 : null,
            items: gs.items.map((it) => [it.kind, Math.round(it.x), Math.round(it.y), it.carriedBy, it.onBelt ? 1 : 0]),
            endReason: gs.endReason,
        })
        const testState = () => ({ ...simState(), mode: screenRef.current })
        exposeGame({
            id: 'pick-rush',
            method: 'dpad',
            buttons: ['left', 'right', 'down', 'a', 'b'],
            players: 2,
            reset: (seed, players) => {
                contractSeed = seed >>> 0
                gs = makeGame(contractSeed, players || 1)
                parts.length = 0
                landings.length = 0; boost = 0
                waveCues.length = 0
                perfectRun.n = 0; perfectRun.list.length = 0 // #2742 harness resets start on a clean sheet
                binVis.forEach((v) => { v.base = 0; v.fill = 0; v.flash = 0 }) // #2678 counters step only on PAINT frames, so a frame painted between two contractcheck DRIVEs leaks a stale fill into the final-JSON equality; the rig zeroing them makes drives agree at any paint timing
                craneVis.forEach((c) => { c.off = 0; c.v = 0 }) // #2755 same paint-timing law: the ease is rig-zeroed so DRIVE bursts agree at any paint timing
                featherVis.t = 0; featherVis.shown = false // #2755 the lesson restarts unshown
                humanSeat2Ref.current = false
                episode = null // #2734 a harness-driven shift is a test rig, not a take — never bank it
                setEnd(null)
                setMode('play')
            },
            tick: (pad, pads) => {
                if (screenRef.current !== 'play') {
                    screenRef.current = 'play'
                    setMode('play')
                }
                step(gs, pads && pads.length ? pads : [pad])
                whipSim()
                stepFeatherCue(featherVis, gs, 0) // #2755 rig ticks arm the lesson too, so gates see the same law thumbs get
                handleEvents(gs.ev)
                if (gs.end && screenRef.current === 'play') finish()
            },
            state: simState,
            canvas: () => canvas,
            sources: () => [
                { kind: 'human' },
                { kind: humanSeat2Ref.current ? 'human' : 'cpu' },
            ],
        })

        // DEV hook
        // #1200: production-safe feedback state (seed for replay), every build.
        // #1473: inline the object so the seedpin law's counter sees the seed
        // PickRush has pinned since #1472 — a function reference was invisible
        // to the static scan. simState stays as-is for the DEV contract.
        exposeFeedbackState(() => ({
            tick: gs.tick,
            score: gs.score,
            done: !!gs.end,
            seed: gs.seed,
            players: gs.players,
            shift: gs.shift,
            quota: SHIFTS[Math.min(gs.shift, SHIFTS.length - 1)].quota,
            correct: gs.correct,
            combo: gs.combo,
            fusesLeft: FUSES - gs.warnings,
        }))

        if (import.meta.env.DEV) {
            window.__pickrushTest = {
                state: testState,
                // #1637 watchcheck pilot drives these.
                probe: () => ({
                    screen: screenRef.current, tick: gs.tick, score: gs.score, correct: gs.correct,
                    shift: gs.shift, x: gs.arms[0].x, tip: gs.arms[0].tip, end: gs.end,
                    warnings: gs.warnings,
                }),
                watching: () => watchingRef.current,
                watchSfx: watchSfxLog,
                // #2234 per-shift ambience: zone the floor is in + the cues it
                // has fired this run ({cue, tick, shift}). Gates read this.
                ambience: () => ({ zone: zoneForShift(gs.shift), shift: gs.shift, fired: ambFired.slice() }),
                ambZones: AMB_ZONES,
                // #2755 carriage inertia: the paint offset the gantry is riding
                // this frame (world px behind the sim position). Gates read it to
                // prove the ease eases in, eases out and lands exactly on the sim.
                ease: () => ({ off: craneVis[0].off, v: craneVis[0].v, simX: gs.arms[0].x, paintX: Math.round(gs.arms[0].x + craneVis[0].off) }),
                // #2755 attract repertoire: the seeds the demo cycles and the
                // tick each law shows at, per seed, measured live here.
                demoRep: () => DEMO_SEEDS.map((seed) => {
                    const g = makeGame(seed, 2)
                    let slip = 0, bottle = 0, catchB = 0, tSlip = -1, tBottle = -1, tCatch = -1
                    for (let i = 0; i < 30000 && !g.end; i++) {
                        step(g, [autopilot(g, 0), autopilot(g, 1)])
                        if (g.tick <= DEMO_PREROLL) continue
                        for (const e of g.ev) {
                            if (e.type === 'slip') { slip++; if (tSlip < 0) tSlip = g.tick - DEMO_PREROLL }
                            else if (e.type === 'drop' && e.kind === 'bottle') { bottle++; if (tBottle < 0) tBottle = g.tick - DEMO_PREROLL }
                            else if (e.type === 'drop' && e.kind === 'barrel') { catchB++; if (tCatch < 0) tCatch = g.tick - DEMO_PREROLL }
                        }
                    }
                    return { seed, slip, bottle, catchB, tSlip, tBottle, tCatch, cleared: g.endReason === 'ALL SHIFTS CLEARED' }
                }),
                // #2742 clean sheets: each seat's live PERFECT flag + every
                // PERFECT banked this run ({seat, shift, pts, tick}).
                perfects: () => ({
                    clean: gs.arms.map((a) => a.clean),
                    n: perfectRun.n,
                    banked: perfectRun.list.slice(),
                }),
                // #2223 per-wave pitch step: the cue ledger the gate reads
                waveCues: () => waveCues.slice(),
                // #2684 ring-truth eye: every rolling piece's ring state next to
                // an upright verdict written INLINE here (the 0.42 window spelled
                // out again, independent of the helper) so a gate can catch the
                // tell lying, not just missing.
                tells: () => gs.items
                    .filter((it) => it.onBelt && it.carriedBy === -1 && it.kind === 'barrel')
                    .map((it) => {
                        const r = ((it.rot % Math.PI) + Math.PI) % Math.PI
                        // #2690 claim written INLINE (the 11 px window spelled out
                        // again) so a gate can catch the ownership tell lying too.
                        const n = (a) => !!a && a.held === null && a.mode === 'lowering' && Math.abs(a.x - it.x) <= 11
                        return { id: it.id, x: Math.round(it.x), y: Math.round(it.y), ring: catchRing(it), upright: r < 0.42 || r > Math.PI - 0.42, claim: n(gs.arms[0]) ? 'mine' : n(gs.arms[1]) ? 'rival' : null }
                    }),
                // #2690 intent eye: the foreman's aim next to a live/parity
                // verdict written inline, so a gate checks the tell against the
                // sim, not against itself.
                aimEye: () => {
                    const arm = gs.arms[1]
                    const it = arm ? gs.items.find((i2) => i2.id === arm.target) : null
                    const live = !!(it && it.onBelt && it.carriedBy === -1 && it.x <= BELT_END - 24)
                    const a = craneAim(gs, 1)
                    return { tick: gs.tick, held: arm ? arm.held !== null : false, live, parity: it ? (it.n ?? 0) % 2 : -1, aim: a, tag: a ? TAG[a.kind] : null }
                },
                hash: () => gs.hash,
                // #11943 scout round 1: the race chip's read — the SAME pure
                // visuals law the painter draws from (null when the chip is
                // off: solo line or the `race` mutant), so gates check the
                // paint against the source of truth, not against itself.
                raceChip: () => raceChipRead(gs, humanSeat2Ref.current),
                // #12243: the over card's race read — the SAME pure visuals law
                // the card paints from (null when the `race` mutant reverts it
                // at its root), so gates check the paint against the source of
                // truth, not against itself.
                cardRace: () => cardRaceRead(gs),
                // #12135 gap 0: the quota gauge's read — the SAME pure visuals law
                // the painter draws from (the `gauge` mutant restores the
                // overflowing paint at its root), so gates check the paint against
                // the source of truth, not against itself.
                quotaGauge: () => quotaRead(gs),
                // #2734 episode eyes: the live recorder's tally, and the last
                // banked file (full recording + episode block) for gates that
                // validate and recount labels against the sim's own events.
                epRun: () => ({ recording: !!episode, ticks: episode ? episode.ticks : 0, hits: epHits, misses: epMisses }),
                epLast: () => lastBank,
                epStats: () => episodeStats(),
                // #2764 brag-reel eyes: the window law over the banked take and
                // the live reel state (null when nothing is rolling). watchTake()
                // starts the reel from the last banked file, exactly like R.
                replayWin: () => (lastBank ? bestTakeWindow(lastBank.file) : null),
                replayState: () => (rp ? { start: rp.start, end: rp.end, focus: rp.focus, pts: rp.pts, at: rp.at, tick: gs.tick, score: gs.score } : null),
                watchTake: () => !!(lastBank && watchTake(lastBank.file)),
                canvas: () => canvas,
                sim: () => gs,
                step: (n = 1, pad = {}, pads = null) => { for (let i = 0; i < n; i++) step(gs, pads || [pad]) },
                // #2690: gates drive the rival with the REAL brain (its pads
                // are the only writer of the intent memory the beacon reads).
                auto: (seat = 1) => autopilot(gs, seat),
                press: (code) => onKeyDown({ code, preventDefault() {}, repeat: false }),
                release: (code) => onKeyUp({ code }),
                CORE, BELT_Y, BIN_TOP, RAIL_Y, FLOOR_Y,
            }
            mountDbg({
                title: 'PICK RUSH',
                getState: () => [
                    `tick ${gs.tick} shift ${gs.shift} | score ${gs.score} quota ${gs.correct}/${SHIFTS[Math.min(gs.shift, SHIFTS.length - 1)].quota}`,
                    `arm ${Math.round(gs.arms[0].x)} tip ${Math.round(gs.arms[0].tip)} held ${gs.arms[0].held} combo ×${gs.combo} fuses ${FUSES - gs.warnings}`,
                    `items ${gs.items.length} | ${gs.end || 'running'} ${gs.endReason}`,
                ],
                actions: [
                    { label: 'spawn can', run: () => { gs.items.push({ id: 9000 + gs.tick, kind: 'can', x: 200, y: BELT_Y - 8, vx: 0, vy: 0, rot: 0, onBelt: true, carriedBy: -1, fragile: false }); return 'can @200' } },
                    { label: 'spawn bottle', run: () => { gs.items.push({ id: 9000 + gs.tick, kind: 'bottle', x: 200, y: BELT_Y - 9, vx: 0, vy: 0, rot: 0, onBelt: true, carriedBy: -1, fragile: true }); return 'bottle @200' } },
                    { label: 'spawn barrel', run: () => { gs.items.push({ id: 9000 + gs.tick, kind: 'barrel', x: 250, y: BELT_Y - 8, vx: 0, vy: 0, rot: 1.1, onBelt: true, carriedBy: -1, fragile: false }); return 'barrel @250 off-axis' } },
                    { label: 'drop into BIN[1]', run: () => { gs.arms[0].x = 141; return 'arm -> CAN bin' } },
                    { label: 'force win', run: () => { gs.correct = 99; gs.shiftTick = SHIFT_TICKS - 1; gs.shift = SHIFTS.length - 1; return 'quota armed' } },
                    { label: 'reset', run: () => { gs = makeGame(1337, 2); episode = null; setMode('attract'); return 'rebooted' } },
                ],
            })
        }

        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        canvas.addEventListener('pointerdown', onPointerDown)
        raf = requestAnimationFrame(loop)

        return () => {
            cancelAnimationFrame(raf)
            unexposeFeedbackState()
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            canvas.removeEventListener('pointerdown', onPointerDown)
            if (hum.src) { try { hum.src.stop() } catch { /* already dead */ } }
            if (hum.sub) { try { hum.sub.stop() } catch { /* already dead */ } }
            unexposeGame()
            unmountDbg()
            canvas.remove()
            delete window.__pickrushTest
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const handleResume = () => { pausedRef.current = false; setPaused(false) }

    return (
        <div className="relative w-full h-full flex flex-col items-center justify-center bg-black select-none">
            {/* #12196 gap 0 (scout round 1, #11943): phone landscape (844×390)
                cropped the top of the stage off-screen — the SHIFT/quota/fuses
                header paints INSIDE the canvas, and the width-only cap made the
                426×240 stage 476 px tall inside a 390 px shell (centered at
                y≈−43), so the header left the viewport. The stage now carries
                TidyBot's --shell-h cap — the family the GravelYard #12007 fix
                named — with no chrome deduction: PickRush paints nothing outside
                the canvas, so the whole stage fits the shell height. Landscape
                scales the canvas to the shell; portrait and desktop keep their
                widths (the cap never binds there). */}
            <div ref={stageRef} className="relative aspect-[426/240]" style={{ imageRendering: 'pixelated', width: 'min(100%, 900px, calc(var(--shell-h) * 426 / 240))' }} />
            <div className="absolute top-2 left-1/2 -translate-x-1/2 pointer-events-none font-mono text-[11px] tracking-widest" ref={setHud('toast')} style={{ color: '#ffd23f', textShadow: '0 1px 0 #000' }} />
            {/* #5160 law: the shell publishes --rail-w — the wood cheek boards'
                width (124 px at >=1200 px, 0 px elsewhere — #4688 boards,
                #5160 publish). An
                edge-pinned HUD must inset by it or it lands on the wood
                (scout round 2, #13507: at 1280x720 the left board buried this
                strip down to its ×1.28 tail). data-q is the pickcheck
                RAIL-CLEAR/RAIL-RELEASE geometry pin. */}
            <div data-q="seatspeed" className="absolute bottom-1 font-mono text-[10px] text-cyan-200/60 pointer-events-none" style={{ left: 'calc(0.5rem + var(--rail-w, 0px))' }}>
                <span ref={setHud('seats')}>P1 vs FOREMAN</span> · LINE <span ref={setHud('speedTag')}>×1.00</span>
            </div>
            {screen === 'attract' && (
                <div className="absolute bottom-8 inset-x-0 flex flex-col items-center gap-2 pointer-events-none">
                    <AttractMessage messages={attractMsgs} ms={2600} className="text-amber-200/80" />
                    <span className="font-mono font-bold tracking-wider text-amber-200/70">{WATCH_ATTRACT_HINT}</span>
                </div>
            )}
            {screen === 'over' && end && canWatch && (
                <div className="absolute inset-x-0 z-[70] flex justify-center" style={{ bottom: '26%' }}>
                    <button
                        type="button"
                        className="font-mono text-[11px] font-bold tracking-wider text-black bg-amber-300 rounded px-3 py-1"
                        onPointerDown={(ev) => ev.stopPropagation()}
                        onClick={(ev) => { ev.stopPropagation(); watchRef.current && watchRef.current() }}
                    >
                        ▶ BEST 10s
                    </button>
                </div>
            )}
            {screen === 'over' && end && (
                <div className="absolute inset-0 flex items-end justify-center pb-24 pointer-events-none">
                    <p className="font-mono text-[11px] text-white/60">{end.won ? 'Promotion papers filed.' : 'The foreman jots it down. Next shift starts now.'}</p>
                </div>
            )}
            {/* #1637 WATCH — the prover works seat 1; any seat-1 input takes over. */}
            {screen === 'play' && watching && <WatchToast className="absolute z-50" />}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {screen === 'play' && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls secondAction={{ label: 'DROP', code: 'KeyB' }} visible={screen === 'play' && !paused} />
            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'PICK RUSH')} onResume={handleResume} />}
        </div>
    )
}

export default PickRushGame
