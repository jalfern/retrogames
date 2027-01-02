// OUT RUN — the cabinet shell. Original arcade driving, 1986: the red convertible
// and the couple, seen from behind, tearing a segment-projected road (curves that
// slide, hills that hide) through five branching stages against the checkpoint
// clock. LOW/HIGH gears, traffic to weave, roadside props that flip you.
//
// Attract mode drives the autopilot's OWN proven deathless run (scripts/
// outruncheck.mjs grades the same script) behind the title; then the radio pick
// offers three original synth tunes; then 3-2-1-GO. All art and audio are
// synthesized at runtime — see art.js / AudioController — there are no assets.
//
// Layout: 1. setup 2. events/juice 3. projection render 4. loop 5. input
// 6. DEV hook + DebugKit 7. React.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW, SCENES, asphaltGrain } from './road.js'
import { makeGame, step, stateHash, KMH, HIGH_TOP, LOW_TOP, TACH, W, H } from './sim.js'
import { engineVoice, ENGINE_MAX_GAIN } from './engineVoice.js'
import { squealVoice, SQUEAL_MAX_GAIN } from './squealVoice.js'
import { crashVoice } from './crashSfx.js'
import { attractFrame, DIM } from './attract.js'
import { plan, decideTick } from './planner.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { buildSprites, makeBackdrop } from './art.js'
import { padState, steerPedals, smoothSteer, STEER_PIPELINE } from '../../utils/padState'
import { exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'

const SIM_MS = 1000 / 60
const HORIZON = Math.round(H * 0.42)
// Decorative verge blooms (#4824) — visual only, the sim never sees them, so no
// collision and no difficulty change. The collidable props ride offsets 1.25+ which
// project off-screen at the bottom of the frame; these sit hugging the rumble and
// fill the near verge with the roadside life the original's seaside stage had.
const VERGE = {
    SEASIDE: ['#ffffff', '#ffd23e', '#ff5d5d'],
    DESERT: ['#e8d5a8', '#c69c5e', '#f2e6c8'],
    ALPINE: ['#9fd0b0', '#e8f4ff', '#6fae86'],
    COUNTRYSIDE: ['#ffffff', '#ffd23e', '#ff8adf'],
    'CAPITAL COAST': ['#ffffff', '#ffd23e', '#ff8a5d'],
}

const RADIOS = [
    { track: 'cruise', label: 'MAGICAL COAST' },
    { track: 'sunset', label: 'SUNSET RUN' },
    { track: 'breeze', label: 'BREEZE BOULEVARD' },
]
let cachedRun = null
const provenRun = () => { if (!cachedRun) cachedRun = plan({ seed: 0 }); return cachedRun }

const OutRunGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const gearRef = useRef(1)
    const radioRef = useRef(0)
    const overAtRef = useRef(0)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the autopilot takes the wheel
    const watchingRef = useRef(false)
    // #11605: WATCH asked for on a boot screen (title Y, radio Y, the pill's
    // Space->radio->Y) rides in here until goPlay seats it — the radio screen
    // used to eat the key and the run started unwatched, or not at all on touch.
    const watchPendingRef = useRef(false)
    const watchLaneRef = useRef(1) // the planner's committed-lane memory, live
    const engOnRef = useRef(false) // #13222: is the sustained engine voice live?
    const squealOnRef = useRef(false) // #13319: is the tyre-squeal bed live?
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hud = useRef({})
    const setHud = (k) => (el) => { hud.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('outrun.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const SP = buildSprites()
        const canvas = document.createElement('canvas')
        canvas.dataset.outrunStage = '1'
        canvas.width = W; canvas.height = H
        canvas.className = 'block w-full h-full object-contain'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = makeGame(0)
        let backdrop = makeBackdrop(gs.stage.theme)
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, countT = 0, toasts = [], shake = 0, flash = 0, bgScroll = 0, lean = 0
        let smokePhase = 0
        const held = new Set()
        const evLog = []
        let gearEdge = false
        let lastInp = { gas: 0, brake: 0, steer: 0 } // #13222: the last pedals, for the engine voice; #13319: the wheel for the squeal
        let sfxQ = [] // #13289: queued crash-voice steps, drained on the sim clock

        /* #13222: toasts QUEUE instead of overwrite. The checkpoint tick fires
           three say()s at once (stage name, CHECKPOINT +Ns, LEFT/RIGHT route
           call) and the single slot showed only the last — the bonus just
           banked and the route call were never legible (#11605 round-1 bullet,
           measured: same-tick events 1:stage 1:checkpoint 1:fork). The queue
           shows them in order, 2 s each, capped at 3 with consecutive
           duplicates dropped so crash spam cannot bury the road. */
        const say = (m) => {
            if (toasts.length && toasts[toasts.length - 1].msg === m) return
            toasts.push({ msg: m, t: 120 })
            if (toasts.length > 3) toasts.shift()
        }

        // #13289: crash voices ride the pure law in crashSfx.js — what-you-hit
        // colours them, the crash counter picks the variant, and the steps drain
        // on the SIM clock (never setTimeout: the world's clock is the only one
        // allowed here, #391). Capped like the toast queue so crash spam cannot
        // bury the ears; every run reset clears it (a stale tick's steps would
        // otherwise squat on the cap forever).
        const queueCrash = (e, flip) => {
            const now = gs.tick / 60
            for (const s of crashVoice(e.what, flip, gs.crashes % 3)) {
                if (sfxQ.length >= 24) return
                sfxQ.push({ t: now + s.at, s })
            }
        }
        const drainSfx = () => {
            const now = gs.tick / 60
            sfxQ.sort((a, b) => a.t - b.t)
            while (sfxQ.length && sfxQ[0].t <= now) {
                const { s } = sfxQ.shift()
                if (s.kind === 'noise') audioController.playNoise(s.dur, s.vol)
                else if (s.kind === 'tone') audioController.playTone(s.freq, s.dur, s.type, s.vol)
                else audioController.playSweep(s.from, s.to, s.dur, s.type, s.vol)
            }
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 260) evLog.splice(0, evLog.length - 260)
            for (const e of evts) {
                if (e.type === 'stage') {
                    backdrop = makeBackdrop(SCENES[Math.min(e.depth, SCENES.length - 1)])
                    if (e.depth > 0) { say(`${e.name}`); audioController.playSweep(330, 880, 0.35, 'square', 0.08) }
                } else if (e.type === 'checkpoint') {
                    audioController.playSweep(520, 1040, 0.28, 'square', 0.09); flash = 8; say(`CHECKPOINT +${e.bonus}s`)
                } else if (e.type === 'fork') {
                    say(e.side === 'RIGHT' ? 'RIGHT ROUTE — HARDER' : 'LEFT ROUTE — EASIER')
                    audioController.playSweep(e.side === 'RIGHT' ? 300 : 700, e.side === 'RIGHT' ? 200 : 900, 0.25, 'sawtooth', 0.07)
                } else if (e.type === 'crash') { queueCrash(e, false); shake = 8; say('CRASH!') }
                else if (e.type === 'flip') { queueCrash(e, true); shake = 16; flash = 14; say('WRECKED! THE COUPLE TUMBLES') }
                else if (e.type === 'launch') { say('REV LAUNCH!'); shake = 3; audioController.playSweep(220, 660, 0.22, 'square', 0.07) }
                else if (e.type === 'win') { audioController.playFanfare(); flash = 12; shake = 6 }
                else if (e.type === 'over') audioController.playDeath()
            }
        }

        const finish = (win) => {
            const sc = Math.round(gs.score)
            if (win) localStorage.setItem('outrun.board', JSON.stringify([...board(), { score: sc, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            audioController.stopMusic()
            setMode('over')
        }

        const doSim = (inp) => {
            if (!inp.gear) inp.gear = gearRef.current
            lastInp = inp // #13222: the engine voice reads the pedals off this
            step(gs, inp)
            handleEvents(gs.events.splice(0))
            if (gs.end) finish(gs.win)
        }

        const tickDemo = () => {
            const run = provenRun()
            if (demoAt >= run.script.length) { gs = makeGame(0); demoAt = 0; sfxQ.length = 0; backdrop = makeBackdrop(gs.stage.theme) }
            doSim(run.script[demoAt++])
            if (gs.end) { gs = makeGame(0); demoAt = 0; sfxQ.length = 0; backdrop = makeBackdrop(gs.stage.theme) }
        }

        let steerSm = 0
        const computeInput = () => {
            const steer = (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0)
            const gas = held.has('ArrowUp') || held.has('Space') || held.has('KeyZ')
            const brake = held.has('ArrowDown')
            if (gearEdge) { gearRef.current = gearRef.current ? 0 : 1; gearEdge = false }
            // Analog opt-in (#290 step 4): the stick is the wheel; the triggers
            // (or the stick's push on touch) are the pedals. #431: the wheel is
            // curve+gain mapped and smoothed R/tick; keys keep their raw ±1.
            const p = padState
            if (p.engaged || p.rt > 0.05 || p.lt > 0.05) {
                const s = steerPedals(p)
                steerSm = smoothSteer(steerSm, s.steer)
                return { steer: steerSm, gas: s.thr, brake: s.brk, gear: gearRef.current }
            }
            steerSm = 0
            return { steer, gas, brake, gear: gearRef.current }
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc === 'count') { countT--; if (countT <= 0) setMode('play'); return }
            if (sc !== 'play') return
            // #1637 WATCH: the same lane policy outruncheck grades, reading the
            // live road every tick — committed-lane memory rides in a ref.
            if (watchingRef.current) {
                const d = decideTick(gs, watchLaneRef.current)
                watchLaneRef.current = d.lane
                gearRef.current = d.gear // keep gear 0 (LOW) past doSim's falsy-refill
                doSim({ steer: d.steer, gas: d.gas, brake: d.brake, gear: d.gear })
            } else doSim(computeInput())
        }

        // ---------------------------------------------------- projection render ----
        const poly = (x1, y1, x2, y2, x3, y3, x4, y4, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4); ctx.closePath(); ctx.fill() }
        const RUMBLE_LEN = 3
        // grass verge with seeded turf speckles — the plain poly is flat two-tone
        const grassPoly = (xNearE, xFarE, yNear, yFar, col, idx, side) => {
            const xA = side === 'l' ? -10 : xNearE
            const xB = side === 'l' ? xNearE : W + 10
            const xA2 = side === 'l' ? -10 : xFarE
            const xB2 = side === 'l' ? xFarE : W + 10
            ctx.fillStyle = col
            ctx.beginPath(); ctx.moveTo(xA, yNear); ctx.lineTo(xB, yNear); ctx.lineTo(xB2, yFar); ctx.lineTo(xA2, yFar); ctx.closePath(); ctx.fill()
            ctx.save(); ctx.clip()
            let seed = ((idx >>> 0) * 2654435761 + (side === 'l' ? 40503 : 0) + 1013904223) >>> 0
            const grand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
            const spanY = yNear - yFar
            // per-strip luminance jitter so the two-tone banding isn't mechanical
            const jitter = grand()
            ctx.fillStyle = jitter < 0.5 ? `rgba(255,255,220,${0.03 + jitter * 0.09})` : `rgba(0,0,0,${0.03 + jitter * 0.09})`
            ctx.fillRect(-10, yFar, W + 20, spanY + 1)
            const sizeHint = spanY > 12 ? Math.min(4, 2 + Math.floor(spanY / 8)) : 1
            const xLo = side === 'l' ? -8 : Math.min(xNearE, xFarE) + 2
            const xHi = side === 'l' ? Math.max(xNearE, xFarE) - 2 : W + 8
            // Grain density scales with the strip's area, not just its height
            // (#12622): the old count keyed only on spanY, so a near verge —
            // hundreds of px wide, the first thing the eye lands on — wore a
            // dozen 1px speckles over a flat field (rule 3: ground has grain).
            // Far strips keep the old sparse count: small spanX, small spanY.
            const count = Math.max(2, Math.min(48, Math.round(spanY / 3) + Math.round((xHi - xLo) / 22)))
            if (xHi - xLo > 4 && spanY > 1) {
                for (let k = 0; k < count; k++) {
                    const y = yFar + grand() * spanY
                    const x = xLo + grand() * (xHi - xLo)
                    const w = sizeHint + Math.floor(grand() * 2)
                    ctx.fillStyle = (k & 1) ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,220,0.20)'
                    ctx.fillRect(Math.round(x), Math.round(y), w, 1)
                }
            }
            // seeded verge blooms hugging the rumble (#4824): dense near, gone far.
            // Purely paint — the sim keeps its own collision props untouched.
            const vc = VERGE[gs.stage.theme.name]
            if (vc && spanY >= 2 && xHi - xLo > 6) {
                const near = Math.min(1, spanY / 46)
                const nF = near > 0.08 ? 1 + Math.floor(near * 4) : 0
                const dir = side === 'l' ? -1 : 1
                for (let k = 0; k < nF; k++) {
                    const t = 0.25 + grand() * 0.75           // 0 = far edge of the strip, 1 = near
                    const fy = yFar + t * spanY
                    const bx = xFarE + (xNearE - xFarE) * t   // road edge at that depth
                    const fx = bx + dir * (2 + grand() * (8 + near * 34))
                    if (fx < xLo || fx > xHi) continue
                    const s = near > 0.45 ? 2 : 1
                    ctx.fillStyle = vc[Math.floor(grand() * vc.length)]
                    ctx.fillRect(Math.round(fx), Math.round(fy), s, s)
                }
            }
            ctx.restore()
        }
        // tarmac with the verge's treatment: band fill + per-strip luminance jitter +
        // seeded asphalt grain (dense near, gone far). A flat poly read as a static
        // sheet — the alternating rows are the signature rushing cue and the grain
        // keeps the coat from being one dead fill at speed (#6296 art pass).
        const roadPoly = (p1, p2, col, idx) => {
            ctx.fillStyle = col
            ctx.beginPath(); ctx.moveTo(p1.x - p1.w, p1.y); ctx.lineTo(p1.x + p1.w, p1.y); ctx.lineTo(p2.x + p2.w, p2.y); ctx.lineTo(p2.x - p2.w, p2.y); ctx.closePath(); ctx.fill()
            const spanY = p1.y - p2.y
            if (spanY < 1.5) return
            ctx.save(); ctx.clip()
            let seed = ((idx >>> 0) * 2246822519 + 1013904223) >>> 0
            const grand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
            // per-strip luminance jitter so the two-tone banding isn't mechanical
            const jitter = grand()
            ctx.fillStyle = jitter < 0.5 ? `rgba(255,255,255,${0.02 + jitter * 0.05})` : `rgba(0,0,0,${0.02 + jitter * 0.05})`
            ctx.fillRect(-10, p2.y, W + 20, spanY + 1)
            const xLo = Math.min(p1.x - p1.w, p2.x - p2.w) + 2
            const xHi = Math.max(p1.x + p1.w, p2.x + p2.w) - 2
            // ---- large-scale tarmac structure (#10539 art pass) --------------------
            // The grain below is 1px and sub-perceptual at play scale, and the
            // 3-segment two-tone reads as one ~300px slab near the camera: the near
            // half-frame was a dead grey field. World-fixed structure gives the coat
            // a scale at any distance — joints, wear, patches — all inside this
            // strip's clip and all seeded per segment, so they scroll with the road.
            // Paint only: the sim's collision props are untouched.
            if (idx % 4 === 0) {                       // transverse expansion joints
                const jh = Math.min(4, Math.max(1, spanY * 0.14))
                ctx.fillStyle = 'rgba(0,0,0,0.34)'
                ctx.fillRect(-10, p1.y - jh, W + 20, jh)
            }
            for (const lf of [-2 / 3, 0, 2 / 3]) {    // tyre-wear bands, one per lane
                const ww1 = p1.w * 0.085, ww2 = p2.w * 0.085
                poly(p1.x + lf * p1.w - ww1, p1.y, p1.x + lf * p1.w + ww1, p1.y, p2.x + lf * p2.w + ww2, p2.y, p2.x + lf * p2.w - ww2, p2.y, 'rgba(0,0,0,0.13)')
            }
            if (spanY > 4 && xHi - xLo > 24 && grand() < 0.2) {   // patch repairs
                const pw = (xHi - xLo) * (0.16 + grand() * 0.18)
                const px = xLo + grand() * (xHi - xLo - pw)
                const py = p2.y + spanY * (0.1 + grand() * 0.5)
                const ph = spanY * (0.3 + grand() * 0.35)
                ctx.fillStyle = grand() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.05)'
                ctx.fillRect(px, py, pw, ph)
            }
            // seeded grain, area-proportional (#6644): the count follows the strip's
            // on-screen area via asphaltGrain, so near strips carry dense speckle and
            // far strips fade to nothing — the old height-only law capped at 10 read
            // as one dead grey sheet at speed. Near strips lift their alpha too, so
            // the coat reads at device scale 1 and not only at 2 (#10539).
            const near = spanY > 18
            const count = asphaltGrain(spanY, xHi - xLo)
            for (let k = 0; k < count; k++) {
                const y = p2.y + grand() * spanY
                const x = xLo + grand() * (xHi - xLo)
                const w = 1 + Math.floor(grand() * 2)
                ctx.fillStyle = (k & 1) ? `rgba(0,0,0,${near ? 0.26 : 0.20})` : `rgba(255,255,255,${near ? 0.18 : 0.14})`
                ctx.fillRect(Math.round(x), Math.round(y), w, 1)
            }
            ctx.restore()
        }

        const drawScene = () => {
            const st = gs.stage
            const segCount = st.segCount
            const base = Math.floor(gs.position / SEG_LEN)
            const basePct = (gs.position % SEG_LEN) / SEG_LEN
            const seg0 = st.segs[base % segCount]
            const seg1 = st.segs[(base + 1) % segCount]
            const camY = seg0.y + (seg1.y - seg0.y) * basePct + CAM_H
            const camX = gs.playerX * ROAD_W
            const th = st.theme

            // sky + parallax band
            ctx.save()
            if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake -= 0.6 }
            ctx.fillStyle = th.sky[2]; ctx.fillRect(-10, -10, W + 20, HORIZON + 12)
            ctx.drawImage(backdrop.sky, 0, 0)   // static sky + sun; never scrolls
            const off = ((bgScroll % W) + W) % W
            ctx.drawImage(backdrop.canvas, -off, 0)
            ctx.drawImage(backdrop.canvas, -off + backdrop.w, 0)

            // base ground so nothing bleeds sky below the horizon
            ctx.fillStyle = th.grass[0]; ctx.fillRect(-10, HORIZON, W + 20, H - HORIZON + 10)

            // build + paint road strips
            let cx = 0
            let dcx = -(seg0.curve) * basePct
            let maxY = H
            const nodes = []
            for (let n = 0; n <= DRAW; n++) {
                const idx = (base + n) % segCount
                const seg = st.segs[idx]
                const next = st.segs[(idx + 1) % segCount]
                const nearX = cx
                dcx += seg.curve
                const farX = cx + dcx
                cx = farX
                const dz1 = (n - basePct) * SEG_LEN
                const dz2 = (n + 1 - basePct) * SEG_LEN
                const sc1 = CAM_DEPTH / (dz1 > 6 ? dz1 : 6)
                const sc2 = CAM_DEPTH / (dz2 > 6 ? dz2 : 6)
                const p1 = { x: W / 2 + sc1 * (nearX - camX) * W / 2, y: H / 2 - sc1 * (seg.y - camY) * H / 2, w: sc1 * ROAD_W * W / 2 }
                const p2 = { x: W / 2 + sc2 * (farX - camX) * W / 2, y: H / 2 - sc2 * (next.y - camY) * H / 2, w: sc2 * ROAD_W * W / 2 }
                nodes[n] = { p1, p2, seg, idx, clip: maxY }
                if (dz1 <= 6) continue
                if (p2.y >= p1.y) continue      // downhill past a crest — the hill hides it
                if (p2.y >= maxY) continue      // hidden behind a nearer crest
                const alt = Math.floor(idx / RUMBLE_LEN) % 2
                const r1 = p1.w * 0.16, r2 = p2.w * 0.16
                // grass only outside the road+rumble — never under the tarmac
                grassPoly(p1.x - p1.w - r1, p2.x - p2.w - r2, p1.y, p2.y, th.grass[alt], idx, 'l')
                grassPoly(p1.x + p1.w + r1, p2.x + p2.w + r2, p1.y, p2.y, th.grass[alt], idx, 'r')
                const rc = th.rumble[alt]
                poly(p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, rc)
                poly(p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, rc)
                roadPoly(p1, p2, th.road[alt], idx)
                // lane dividers (2 inner lines) as dashes — not inside the fork zone
                if (alt === 0 && p1.w > 12 && !(gs.depth < 4 && idx >= st.forkFrom)) {
                    const lw1 = Math.max(1, p1.w * 0.03), lw2 = Math.max(1, p2.w * 0.03)
                    for (const lf of [-1 / 3, 1 / 3]) {
                        poly(p1.x + lf * p1.w - lw1, p1.y, p1.x + lf * p1.w + lw1, p1.y, p2.x + lf * p2.w + lw2, p2.y, p2.x + lf * p2.w - lw2, p2.y, 'rgba(255,255,255,0.7)')
                    }
                }
                // the fork median island opens near a checkpoint
                if (gs.depth < 4 && idx >= st.forkFrom) {
                    const t = (idx - st.forkFrom) / (segCount - st.forkFrom)
                    const iw1 = p1.w * t * 0.34, iw2 = p2.w * t * 0.34
                    poly(p1.x - iw1, p1.y, p1.x + iw1, p1.y, p2.x + iw2, p2.y, p2.x - iw2, p2.y, th.grass[(alt + 1) % 2])
                }
                maxY = p2.y
            }

            // warm haze where the road meets the horizon — blends the harsh sky/grass seam
            const hg = ctx.createLinearGradient(0, HORIZON - 2, 0, HORIZON + 18)
            hg.addColorStop(0, 'rgba(255,214,150,0.30)'); hg.addColorStop(1, 'rgba(255,214,150,0)')
            ctx.fillStyle = hg; ctx.fillRect(-10, HORIZON - 2, W + 20, 20)

            // roadside props + goal, painter far -> near so near props overlap far ones
            for (let n = DRAW; n >= 1; n--) {
                const node = nodes[n]
                if (!node) continue
                const { p1, seg, clip } = node
                if (p1.y <= 0) continue
                const k = p1.w / 640
                // decorative verge first (far layer), collidable props over it
                for (const sp of seg.deco || []) {
                    const img = SP.props[sp.type]
                    if (!img) continue
                    // #7347 art pass: the verge is RENDER ONLY, so its scale is
                    // free — at k~0.2 a 150px palm drew as a 30px sapling and the
                    // roadside read as confetti. Verge silhouettes ride ~2.6x so
                    // near-field trees tower over the car like the cabinet's.
                    // #11711: distance-fade the verge. The old 0.15 scale floor
                    // stopped far silhouettes shrinking, so past ~n70 every prop
                    // piled into a confetti mosaic at the vanishing point. They
                    // now keep shrinking and dissolve into the horizon haze; the
                    // near field (n<=70) is untouched. Render only — collision,
                    // traffic and the sim never see this.
                    const s = Math.max(0.05, Math.min(3.6, k * 2.6))
                    const fade = n <= 70 ? 1 : n >= 160 ? 0 : 1 - (n - 70) / 90
                    const dw = img.width * s, dh = img.height * s
                    const sx = p1.x + sp.offset * p1.w - dw / 2
                    const sy = p1.y - dh
                    if (p1.y > clip + 4 && sy < clip) continue      // crest occlusion
                    if (sy > H || sy + dh < HORIZON) continue
                    ctx.globalAlpha = fade
                    ctx.drawImage(img, sx, sy, dw, dh)
                    ctx.globalAlpha = 1
                }
                // #13289 the fork signpost gantry — the cabinet's signature fork
                // frame, render-only (seg.gantry, never in seg.sprites: the sim
                // never collides with it, so the fork law is untouched). The
                // canvas posts sit at ±0.452 of the draw width, so dw = 2.88·p1.w
                // lands them just outside the rumble at ±1.3 road half-widths;
                // the post feet anchor on the tarmac at p1.y. Same crest/horizon
                // culling as the verge, no distance fade (it is a road structure,
                // like the goal gantry — #11711 is verge-only).
                if (seg.gantry && SP.fork) {
                    const img = SP.fork
                    const s = Math.max(0.04, Math.min(7, k * 4.4))
                    const dw = img.width * s, dh = img.height * s
                    const sy = p1.y - dh
                    if (!(p1.y > clip + 4 && sy < clip) && !(sy > H || sy + dh < HORIZON)) {
                        ctx.drawImage(img, p1.x - dw / 2, sy, dw, dh)
                    }
                }
                for (const sp of seg.sprites) {
                    const img = sp.type === 'goal' ? SP.goal : SP.props[sp.type]
                    if (!img) continue
                    // #7347: collidable props keep a modest lift (1.35x) — their
                    // hitboxes are the sim's, so the visual stays near the size a
                    // driver reads as "the thing beside the tarmac", not a building.
                    const s = Math.max(0.06, Math.min(3.2, k * 1.35 * (sp.big ? 1.5 : 1)))
                    const dw = img.width * s, dh = img.height * s
                    const sx = p1.x + sp.offset * p1.w - dw / 2
                    const sy = p1.y - dh
                    if (p1.y > clip + 4 && sy < clip) continue      // crest occlusion
                    if (sy > H || sy + dh < HORIZON) continue
                    ctx.drawImage(img, sx, sy, dw, dh)
                }
                // traffic cars sit in their segment's plane
                for (const c of gs.cars) {
                    const cn = Math.round(c.pos / SEG_LEN) - base
                    if (cn !== n) continue
                    if (p1.y > clip + 4) continue
                    const s = Math.max(0.06, Math.min(3.0, k * 1.05))
                    const img = SP.traffic[c.hue % SP.traffic.length]
                    const dw = img.width * s, dh = img.height * s
                    ctx.drawImage(img, p1.x + (((c.lane - 1) * 2) / 3) * p1.w - dw / 2, p1.y - dh, dw, dh)
                }
            }

            drawPlayer()
            ctx.restore()

            bgScroll += seg0.curve * (gs.speed / HIGH_TOP) * 1.2

            if (flash > 0) { ctx.fillStyle = `rgba(255,120,40,${flash * 0.02})`; ctx.fillRect(0, 0, W, H); flash -= 0.6 }
        }

        const drawPlayer = () => {
            const pw = 92, ph = 58
            let angle = lean * 0.32
            let bob = 0
            if (gs.spin > 0) { const dur = gs.flip > 0 ? 54 : 26; angle += gs.spinDir * (1 - gs.spin / dur) * Math.PI * 2; bob = Math.sin(gs.spin / 6) * 4 }
            // suspension + hair-flap frame (#5968): the bounce cycles with the
            // world tick, faster at speed; spins hold frame 1 so the tumble
            // stays readable. Visual only — the sim never sees this choice.
            const cyc = gs.speed > HIGH_TOP * 0.66 ? 4 : 7
            const img = SP.player[gs.spin > 0 ? 1 : Math.floor(gs.tick / cyc) % 3]
            // exhaust puffs while accelerating on the road
            if (gs.speed > HIGH_TOP * 0.4 && !gs.spin) {
                smokePhase += 1
                ctx.fillStyle = 'rgba(180,180,180,0.20)'
                for (let i = 0; i < 2; i++) ctx.beginPath(), ctx.arc(W / 2 - 16 + i * 32 + Math.sin((smokePhase / 4) + i) * 3, H - 11 + i, 4 + (smokePhase % 5), 0, Math.PI * 2), ctx.fill()
            }
            ctx.save()
            // keep the 58px sprite fully inside the canvas: center at H - 34 (not H - 6, which clips half the body)
            ctx.translate(W / 2, H - 34 + bob)
            ctx.rotate(angle)
            if (gs.flip > 0 && (Math.floor(gs.flip / 6) % 2 === 0)) ctx.scale(1, -1)
            ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, ph / 2 - 4, pw * 0.42, 6, 0, 0, Math.PI * 2); ctx.fill()
            ctx.drawImage(img, -pw / 2, -ph / 2, pw, ph)
            if (gs.braking) {
                // Brake lights lit (#283 item 6): a glowing cluster exactly over
                // the dim tail lights carCanvas bakes (the same 0.12/0.52 rects).
                const lw = pw * 0.12, lh = ph * 0.12
                const lx = -pw / 2 + pw * 0.12, rx = pw / 2 - pw * 0.24, ly = -ph / 2 + ph * 0.52
                ctx.fillStyle = 'rgba(255,64,52,0.40)'
                ctx.fillRect(lx - 3, ly - 3, lw + 6, lh + 6); ctx.fillRect(rx - 3, ly - 3, lw + 6, lh + 6)
                ctx.fillStyle = '#ff463c'
                ctx.fillRect(lx, ly, lw, lh); ctx.fillRect(rx, ly, lw, lh)
                ctx.fillStyle = '#ffd2cc'
                ctx.fillRect(lx + lw * 0.3, ly + lh * 0.35, lw * 0.4, lh * 0.3); ctx.fillRect(rx + lw * 0.3, ly + lh * 0.35, lw * 0.4, lh * 0.3)
            }
            ctx.restore()
        }

        const text = (s, x, y, size, col, glow = 0, align = 'center', outline = 0) => {
            ctx.font = `bold ${size}px monospace`; ctx.textAlign = align
            // Dark outline stroke FIRST, before the glow: it separates the glyph from
            // whatever sky the HUD sits on — a bright fill alone vanishes on a bright
            // sky, and a glow in the fill colour only smears that fill further.
            if (outline) { ctx.lineWidth = outline; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(5,8,20,0.85)'; ctx.strokeText(s, x, y) }
            if (glow) { ctx.shadowColor = col; ctx.shadowBlur = glow }
            ctx.fillStyle = col; ctx.fillText(s, x, y); ctx.shadowBlur = 0
        }

        const drawHud = () => {
            const tl = Math.max(0, Math.ceil(gs.timeLeft))
            ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, 26)
            text(`TIME ${String(tl).padStart(2, '0')}`, 12, 19, 18, tl <= 10 ? ((gs.tick >> 2) % 2 ? '#ff5d5d' : '#ffd23f') : '#e9f7ff', tl <= 10 ? 8 : 3, 'left')
            text(`${KMH(gs.speed)} KM/H`, W - 12, 18, 15, '#8fff9f', 3, 'right')
            // Gear readout: outlined + brightened (#7347 gap #1) — LOW/HIGH caps top
            // speed, so it must read at a glance on any of the five stage skies.
            text(gs.gear === 0 ? 'LOW' : 'HIGH', W - 12, 44, 11, gs.gear === 0 ? '#ffa04f' : '#8ce0ff', 3, 'right', 2)
            text(`STAGE ${gs.depth + 1}/5`, W / 2, 17, 10, '#ffd23f', 2)
            // SCORE sits outside the 26px bar like the gear readout, so it gets the
            // same #7347 dark-outline treatment (#9431 art pass): glow-only white
            // fill washed out against the bright DESERT / COUNTRYSIDE skies.
            text(`SCORE ${String(Math.round(gs.score)).padStart(6, '0')}`, 12, 42, 11, '#e9f7ff', 2, 'left', 2)
            // THE TACHOMETER (#13350 item 1): the cabinet's rev blocks — white,
            // green, red — rising and falling with engine pressure (gs.rpm), on
            // the left under SCORE (the right corner is the WATCH pill's perch —
            // #1656 — and the blocks must stay legible). The green band is the
            // cabinet's cue section (~160 km/h in HIGH), and at the start line it
            // is the rev-launch meter: the blocks it banks in are what the clutch
            // spends. While the engine is being wound inside the band at rest,
            // the green blocks pulse — the charge is live.
            const NB = 14, BW = 6, GAP = 2
            const tx0 = 12
            ctx.fillStyle = 'rgba(5,8,20,0.55)'
            ctx.fillRect(tx0 - 3, 53, NB * (BW + GAP) + 2, 12)
            const charging = gs.speed <= 0 && gs.rpm >= TACH.greenLo && gs.rpm <= TACH.greenHi && (gs.tick >> 3) % 2 === 0
            for (let i = 0; i < NB; i++) {
                const f = (i + 0.5) / NB
                const bx = tx0 + i * (BW + GAP)
                const green = f >= TACH.greenLo && f <= TACH.greenHi
                ctx.fillStyle = gs.rpm >= f
                    ? (green ? (charging ? '#b8ffd0' : '#43d96b') : (f > TACH.greenHi ? '#ff5d5d' : '#e9f7ff'))
                    : 'rgba(14,20,38,0.9)'
                ctx.fillRect(bx, 55, BW, 8)
            }
        }

        const draw = () => {
            ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, W, H)
            drawScene()
            drawHud()
            /* #13222: the queue head draws in the empty sky band — baseline 64,
               below the SCORE row (~42) and above the horizon (~140) — instead of
               H-40, which printed it across the car's roof where even the survivor
               was hard to read at 300 km/h (#11605 round-1 bullet, second half).
               Dark outline per the #7347 HUD law: bright yellow vanishes on the
               desert's bright sky. */
            if (toasts.length) { const top = toasts[0]; text(top.msg, W / 2, 64, 12, '#ffd23f', 6, 'center', 4); if (--top.t <= 0) toasts.shift() }

            const sc = screenRef.current
            if (sc === 'attract') {
                ctx.fillStyle = DIM; ctx.fillRect(0, 0, W, H)
                const b = board()[0]
                for (const l of attractFrame(gs.tick, W, H, b ? b.score : 0)) {
                    text(l.text, l.x, l.y, l.size, l.col, l.glow || 0)
                }
            } else if (sc === 'radio') {
                ctx.fillStyle = 'rgba(3,4,12,0.82)'; ctx.fillRect(0, 0, W, H)
                text('SELECT YOUR RADIO', W / 2, 70, 20, '#e9f7ff', 8)
                RADIOS.forEach((r, i) => text(`${i + 1}. ${r.label}`, W / 2, 118 + i * 28, 13, i === radioRef.current ? '#ff5d5d' : '#5d7094', i === radioRef.current ? 6 : 0))
                text('◀ ▶ / STICK CHOOSE   ·   A / SPACE / ↵ TO DRIVE', W / 2, 214, 9, '#8fa3d8')
            } else if (sc === 'count') {
                const n = Math.ceil(countT / 60)
                text(n > 0 ? String(n) : 'GO!', W / 2, H / 2, 60, n > 0 ? '#ffd23f' : '#8fff9f', 20)
            } else if (sc === 'over') {
                ctx.fillStyle = 'rgba(3,4,12,0.78)'; ctx.fillRect(0, 0, W, H)
                text(gs.win ? 'GOAL! YOU OUTRAN THE CLOCK' : 'TIME UP', W / 2, 96, 22, gs.win ? '#8fff9f' : '#ff5d5d', 12)
                text(`SCORE ${String(Math.round(gs.score)).padStart(6, '0')}   STAGES ${gs.stagesDone}/5   CRASHES ${gs.crashes}`, W / 2, 128, 10, '#ffd23f', 4)
                text(`${gs.distanceKm.toFixed(1)} KM CARRIED AWAY`, W / 2, 150, 9, '#8fa3d8')
                if (Math.floor(gs.tick / 24) % 2 === 0) text('PRESS ANY KEY', W / 2, 190, 11, '#e9f7ff', 4)
            }
            ctx.fillStyle = 'rgba(0,0,0,0.10)'; for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1)
        }

        // -------------------------------------------------------------- loop ----
        const frame = (now) => {
            raf = requestAnimationFrame(frame)
            const dt = Math.min(now - last, 250); last = now
            if (pausedRef.current) {
                // #13222: a pause is an engine that idles down to nothing — the
                // sustained voice stops with the world (the early return skips the
                // drive below, so the stop has to happen here).
                if (engOnRef.current) { audioController.stopLoopEngine(); engOnRef.current = false }
                if (squealOnRef.current) { audioController.stopLoopSqueal(); squealOnRef.current = false } // #13319: and the screech stops with it
                return
            }
            acc += dt
            while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
            drainSfx()
            // #13222: the sustained engine voice — the cabinet's revving howl that
            // climbs with speed and drops on the overrun. It rides the rich loop
            // engine (#3300, two detuned saws behind a load-opened lowpass); the
            // numbers are pure in engineVoice.js so outruncheck pins the law
            // without a browser. Attract / count / radio / over: the engine is off.
            if (screenRef.current === 'play') {
                const eng = engineVoice(gs.gear, gs.speed, lastInp.gas, lastInp.brake, gs.offroad, gs.tick / 60)
                audioController.startLoopEngine(eng.freq, ENGINE_MAX_GAIN)
                audioController.setLoopEngine(eng.freq, eng.gain, eng.cut, eng.cents)
                engOnRef.current = true
            } else if (engOnRef.current) {
                audioController.stopLoopEngine()
                engOnRef.current = false
            }
            // #13319: the tyre-squeal bed — the cabinet's screech under hard
            // cornering, the audio half of the centrifugal fight the sim already
            // models. It rides a bandpass noise bed (the loop-noise #3272 / wind
            // #3300 siblings, its own slot so it never yields the engine); the
            // numbers are pure in squealVoice.js — load × grip, silent offroad
            // and mid-spin — so outruncheck pins the law without a browser. Same
            // discipline as the engine: play-only, dies on pause / over / unmount.
            if (screenRef.current === 'play') {
                const sq = squealVoice(lastInp.steer, gs.speed, gs.offroad, gs.spin, gs.tick / 60)
                audioController.startLoopSqueal(SQUEAL_MAX_GAIN)
                audioController.setLoopSqueal(sq.gain, sq.freq, sq.q)
                squealOnRef.current = true
            } else if (squealOnRef.current) {
                audioController.stopLoopSqueal()
                squealOnRef.current = false
            }
            // smooth the visual lean toward the current steer/curve
            const steerVis = (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0)
            lean += ((steerVis + gs.stage.segs[Math.min(gs.stage.segCount - 1, Math.floor(gs.position / SEG_LEN))].curve * 0.12) - lean) * 0.15
            draw()
            const hh = hud.current
            if (hh.time) hh.time.textContent = String(Math.max(0, Math.ceil(gs.timeLeft))).padStart(2, '0')
            if (hh.speed) hh.speed.textContent = String(KMH(gs.speed))
            if (hh.gear) hh.gear.textContent = gs.gear === 0 ? 'LOW' : 'HIGH'
            if (hh.stage) hh.stage.textContent = `${gs.depth + 1}/5`
        }

        // ------------------------------------------------------------- input ----
        const goRadio = () => { setMode('radio'); audioController.stopMusic() }
        const goPlay = () => {
            const pin = seedFromQuery()
            gs = makeGame(pin != null ? pin >>> 0 : 0); gearRef.current = 1; demoAt = 0
            // #1637 a new run starts with the wheel in your hand — unless WATCH
            // was asked for on a boot screen (#11605), which seats the watcher.
            const w = watchPendingRef.current
            watchPendingRef.current = false
            watchingRef.current = w; setWatching(w); watchLaneRef.current = 1
            if (w) playWatchStart()
            backdrop = makeBackdrop(gs.stage.theme)
            lean = 0; shake = 0; flash = 0; toasts.length = 0; sfxQ.length = 0
            audioController.startMusic(RADIOS[radioRef.current].track)
            countT = 200
            setMode('count')
        }
        const onKeyDown = (ev) => {
            if (ev.key === '?' || ev.code === 'Escape' || ev.code === 'Backquote') { ev.preventDefault(); setPaused((p) => !p); return }
            const sc = screenRef.current
            if (sc === 'attract') { if (isWatchKey(ev)) { watchPendingRef.current = true; goPlay(); return } goRadio(); return }
            if (sc === 'radio') {
                if (isWatchKey(ev)) { watchPendingRef.current = true; goPlay(); return }
                if (ev.code === 'ArrowLeft' || ev.code === 'Digit1') { radioRef.current = 0; audioController.startMusic(RADIOS[0].track) }
                else if (ev.code === 'ArrowRight' || ev.code === 'Digit3') { radioRef.current = 2; audioController.startMusic(RADIOS[2].track) }
                else if (ev.code === 'ArrowUp' || ev.code === 'ArrowDown' || ev.code === 'Digit2') { radioRef.current = 1; audioController.startMusic(RADIOS[1].track) }
                else if (ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'KeyZ') goPlay()
                return
            }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            // #1637 WATCH: Y hands the road to the autopilot; any driving key takes it back.
            if (isWatchKey(ev)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(ev)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (ev.code === 'KeyB' || ev.code === 'ShiftLeft' || ev.code === 'ShiftRight' || ev.code === 'KeyG') gearEdge = true
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyZ'].includes(ev.code)) ev.preventDefault()
            held.add(ev.code)
        }
        const onKeyUp = (ev) => { held.delete(ev.code) }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') goRadio()
            else if (sc === 'over' && performance.now() - overAtRef.current > 900) setMode('attract')
        }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        canvas.addEventListener('pointerdown', onPointer)

        // --------------------------------------------------------- DEV hook ----
        if (import.meta.env.DEV) {
            window.__outrunTest = {
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                steer: STEER_PIPELINE,
                state: () => gs,
                hash: () => stateHash(gs),
                step: (n = 1) => { for (let i = 0; i < n; i++) doSim({ steer: 0, gas: true, brake: false, gear: gearRef.current }) },
                stepWith: (inp) => doSim(inp),
                press: (codes) => { for (const c of codes) held.add(c) },
                release: (codes) => { for (const c of codes) held.delete(c) },
                gear: () => { gearRef.current = gearRef.current ? 0 : 1 },
                watching: () => watchingRef.current, // #1637 watchcheck: is the autopilot driving?
                engineLive: () => !!audioController._engine, // #13222: is the sustained engine voice up?
                squealLive: () => !!audioController._squeal, // #13319: is the tyre-squeal bed up?
                setGear: (g) => { gearRef.current = g ? 1 : 0 },
                start: () => goPlay(),
                radio: (i) => { radioRef.current = i ? Math.min(2, Math.max(0, i)) : 0 },
                plan: (opts) => plan(opts),
                events: () => evLog,
                probe: () => ({
                    tick: gs.tick, screen: screenRef.current, depth: gs.depth, col: gs.col,
                    pos: Math.round(gs.position), speed: KMH(gs.speed), gear: gs.gear,
                    timeLeft: +gs.timeLeft.toFixed(1), score: Math.round(gs.score), crashes: gs.crashes,
                    stagesDone: gs.stagesDone, offroad: gs.offroad, spin: gs.spin, braking: gs.braking, end: gs.end,
                    rpm: +gs.rpm.toFixed(2), revHold: +gs.revHold.toFixed(2), launch: gs.launch,
                    hash: stateHash(gs),
                }),
                gameTime: () => gs.tick / 60,
            }
            mountDbg({
                title: 'OUT RUN',
                getState: () => [
                    `stage ${gs.depth + 1}/5 col ${gs.col}  ${gs.stage.theme.name}   TIME ${gs.timeLeft.toFixed(1)}s`,
                    `${KMH(gs.speed)} km/h ${gs.gear === 0 ? 'LOW' : 'HIGH'}  x=${gs.playerX.toFixed(2)}${gs.offroad ? ' OFFROAD' : ''}${gs.spin ? ' SPIN' : ''}  score ${Math.round(gs.score)}  rpm ${gs.rpm.toFixed(2)}${gs.launch > 0 ? ' REV-LAUNCH' : ''}`,
                    `cars ${gs.cars.map((c) => `${c.lane}@${Math.round(c.pos / SEG_LEN)}`).join(' ')}  crashes ${gs.crashes}`,
                ],
                actions: [
                    { label: 'PROGNOSIS', run: () => { const r = plan({ seed: 0 }); return r.won ? `route still winnable (crashes ${r.crashes}, stages ${r.stages})` : 'ROUTE NOT WINNABLE' } },
                    { label: '+30s time', run: () => { gs.timeLeft += 30; return 'time +30 (cheat)' } },
                    { label: 'high gear', run: () => { gearRef.current = 1; return 'gear HIGH' } },
                    { label: 'jump stage', run: () => { if (gs.depth < 4) { gs.position = gs.stage.length + 1 } return 'skip (cheat)' } },
                ],
            })
        }

        // #1473 seedpin: the road is a seeded LCG (sim.js) — report the seed and
        // honor ?seed=N at goPlay, so a filed note replays the exact run.
        exposeFeedbackState(() => ({
            tick: gs.tick, score: gs.score, done: !!gs.end,
            seed: gs.seed, stages: gs.stagesDone, km: Math.round(gs.distanceKm),
        }))

        last = performance.now()
        raf = requestAnimationFrame(frame)
        return () => {
            cancelAnimationFrame(raf)
            unexposeFeedbackState()
            if (canvas.parentNode === wrap) wrap.removeChild(canvas)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            audioController.stopMusic()
            audioController.stopLoopSqueal() // #13319: leave no screech ringing
            audioController.stopLoopEngine() // #13222: leave no engine idling behind
            if (import.meta.env.DEV) { unmountDbg(); delete window.__outrunTest }
        }
    }, [setMode])

    useEffect(() => { pausedRef.current = paused }, [paused])

    const entry = GAMES.find((g) => g.label === 'OUT RUN')

    return (
        <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#05070d] select-none">
            {/* The house --shell-h cap (TidyBot / PickRush #12007 family): the board
                answers the shell's HEIGHT, not only its width. Width-driven it drew
                844x475 inside a 390px landscape shell — 55px clipped off the top, so
                the TIME row (the only killer in this game) sat wholly off-screen, and
                30px under the pad at the bottom (#13222 scout r2, measured). The 900px
                desktop cap stays; the cap term only binds when the shell is short. */}
            <div ref={stageRef} className="relative w-full aspect-[512/288] shadow-[0_0_44px_rgba(216,31,38,0.28)]" style={{ width: 'min(100%, 900px, calc((var(--shell-h) - 32px) * 16 / 9))' }} />
            <div className="flex gap-6 mt-2 text-[11px] font-mono tracking-widest text-[#8fa3d8]">
                <span>TIME <span ref={setHud('time')} className="text-[#e9f7ff]">24</span></span>
                <span>SPEED <span ref={setHud('speed')} className="text-[#8fff9f]">0</span> km/h</span>
                <span>GEAR <span ref={setHud('gear')} className="text-[#5dc8ff]">HIGH</span></span>
                <span>STAGE <span ref={setHud('stage')} className="text-[#ffd23f]">1/5</span></span>
            </div>
            {/* #1637 WATCH — the autopilot drives its proven line; any input takes over. */}
            {screen === 'play' && watching && (
                <WatchToast className="absolute z-50" />
            )}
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
            {/* #11605: the pad mounts on the boot screens too — on the RADIO pick
                the d-pad/stick chooses the station and the A chip (Space) drives,
                because a touch player has no keyboard and the canvas tap is
                ignored there. Hidden by the #290 law the moment keys are used. */}
            <VirtualControls visible={(screen === 'radio' || screen === 'count' || screen === 'play') && !paused} />
            {paused && <PauseOverlay game={entry} onResume={() => setPaused(false)} />}
        </div>
    )
}

export default OutRunGame
