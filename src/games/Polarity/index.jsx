// POLARITY — the arcade shell. Everything is drawn at runtime from the pure
// sim in ./sim.js: the fleet sways because the sim says so, walls and storms
// are the scripted hazards the fairness scan audits, the shell over the core
// is the color the sim says it is this tick, and the attract demo is the
// autopilot's OWN proven run replayed tick for tick through the real step().
// The renderer's only spatial contract is `pixel = sim unit` at 1:1 on a
// 224x288 canvas — which is exactly the transform scripts/polarplay.mjs
// samples to prove the drawn fighter sits where the physics says it is.
//
// Layout: 1. proven script 2. palette + painters 3. fixed-timestep loop
// (250 ms catch-up cap — the heist lesson) 4. input 5. DEV hook + DebugKit
// 6. React + HUD.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { MESSAGES, PRESS } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { W, H, CFG, L, makeGame, step, stateHash } from './sim.js'
import { dartHull, spearHull } from './hulls.js'
import { plan, policy } from './planner.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'

const SIM_MS = 1000 / 60

let proven = null
const provenRun = () => {
    if (!proven) proven = plan(makeGame(0))
    return proven
}

const PolarityGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const [showAllRuns, setShowAllRuns] = useState(false) // #12551: end-screen ALL RUNS toggle
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the proven pilot works the waves
    const watchingRef = useRef(false)
    const watchStRef = useRef({ dodge: 0 }) // the policy's dodge memory, live
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('polarity.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.polarStage = '1'
        canvas.width = W; canvas.height = H
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = makeGame(0)
        let raf = 0, last = 0, acc = 0
        let contractSeed = 0
        let demoAt = 0, toast = 0, toastMsg = '', shake = 0
        let fieldMix = 1 // #8559: polarity-field hue — 1 = light pole, 0 = dark; eased per paint
        // #11870: the flip ripple — tick the carried pole last changed, and the
        // pole at the previous paint. Renderer-only; the sim never sees either.
        let rippleAt = -1e3, ripplePol = null
        const keys = { l: false, r: false, u: false, d: false, f: false, fTap: false, sEdge: false }
        const evLog = []
        const parts = []
        const tele = []
        // Deterministic sky — seeded mulberry32 (decoration only; the sim
        // never sees it). One star per cell, sized and tinted for a 224x288
        // arcade glance: a 96-star field reads as a starlit night, not a void.
        const skyRng = (() => { let seed = 0x9a31; return () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } })()
        const stars = []
        for (let i = 0; i < 96; i++) {
            const big = i < 6, mid = i >= 6 && i < 19
            stars.push({
                // #13335 leg 2: whole-pixel grid. Fractional x/size made the
                // canvas antialias each star into a grey half-tone smudge at
                // play scale — the sensor-noise read the #13332 critique named.
                x: Math.floor(skyRng() * W), y0: skyRng() * H, sp: 0.2 + skyRng() * 0.9,
                size: big || mid ? 2 : 1,
                cross: big,
                // brightness floor raised with the crisp size: a 1px point needs
                // more alpha than a smudged 1.4px square did to read as light.
                base: 0.55 + skyRng() * 0.4,
                // #7391: the dust family carried a warm cream (#ffe3c4) that went
                // muddy at low alpha over the blue-black sky. Cool it into the
                // steel family — a pale steel blue reads as starlight, not dust.
                tone: skyRng() < 0.16 ? '#b9c8ea' : skyRng() < 0.5 ? '#cfeaff' : '#ffffff',
                ph: skyRng() * Math.PI * 2, rate: 0.05 + skyRng() * 0.08,
            })
        }

        const say = (m) => { toastMsg = m; toast = 110 }
        const burst = (cx, cy, n, col) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.4
                parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, col })
            }
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 220) evLog.splice(0, evLog.length - 220)
            for (const e of evts) {
                if (e.type === 'kill') {
                    // chain juice: the pitch climbs with the chain, the burst swells —
                    // the score is going up and the player should HEAR it
                    const ch = e.chain || 1
                    audioController.playNoise(0.06, 0.05)
                    if (ch >= 2) audioController.playTone(Math.min(520 + ch * 90, 1660), 0.05, 'square', 0.04)
                    burst(e.x, e.y, 8 + Math.min(ch, 6) * 2, e.color === 'L' ? '#bfe9ff' : '#e07aff')
                    shake = 3
                }
                else if (e.type === 'fire') audioController.playTone(e.color === 'L' ? 920 : 640, 0.04, 'square', 0.03)
                else if (e.type === 'efire') audioController.playTone(e.color === 'L' ? 300 : 220, 0.03, 'triangle', 0.02)
                else if (e.type === 'absorb') { audioController.playSweep(240, 560, 0.09, 'sine', 0.04); burst(e.x, e.y, 3, '#9fe8ff') }
                else if (e.type === 'blocked') { audioController.playTone(160, 0.05, 'square', 0.05); burst(e.x, e.y, 4, '#8899bb') }
                else if (e.type === 'chit') { audioController.playSweep(500, 900, 0.08, 'square', 0.06); burst(e.x, e.y, 6, e.color === 'L' ? '#dff4ff' : '#f0a6ff'); shake = 2 }
                else if (e.type === 'flip') audioController.playTone(e.pol === 'L' ? 700 : 420, 0.05, 'sine', 0.05)
                else if (e.type === 'nova') { say('FLUX NOVA!'); audioController.playSweep(180, 1300, 0.5, 'sawtooth', 0.1); shake = 9 }
                else if (e.type === 'warn') { tele.push({ ...e, t: CFG.warnT }); audioController.playTone(e.hazard === 'storm' ? 150 : 120, 0.12, 'sawtooth', 0.04) }
                else if (e.type === 'wall') { say(`${e.color === 'L' ? 'LIGHT' : 'DARK'} WALL — GAP ${e.gap > 112 ? 'RIGHT' : 'LEFT'}`); audioController.playNoise(0.1, 0.07) }
                // #12551 stage arc: the gauntlet's name toast frames the act;
                // the per-wall toasts below carry its rhythm from there on.
                else if (e.type === 'setpiece') { say(e.name); audioController.playSweep(140, 720, 0.42, 'sawtooth', 0.05); shake = 3 }
                else if (e.type === 'storm') { say('FLUX STORM'); audioController.playNoise(0.16, 0.06) }
                // #8621: the quota tail left the toast — the CORE strip carries
                // the remaining counts persistently now, and a raw landed-count
                // "(2/5)" here only argued with it. The toast announces the flip.
                else if (e.type === 'shell') { say(`SHELL ${e.color === 'L' ? 'LIGHT' : 'DARK'} — fire ${e.color === 'L' ? 'DARK' : 'LIGHT'}`) }
                else if (e.type === 'ring') audioController.playSweep(400, 200, 0.2, 'square', 0.05)
                else if (e.type === 'dive') audioController.playSweep(660, 220, 0.3, 'sawtooth', 0.04)
                // #12551: the spear's lock — a rising whine that matches the
                // charge orb; when it completes the efire tone lands as the release
                else if (e.type === 'spearCharge') audioController.playSweep(180, 820, 0.42, 'sawtooth', 0.03)
                else if (e.type === 'death') { audioController.playDeath(); shake = 8; if (e.chainLost) say('CHAIN BROKEN') }
                else if (e.type === 'timeout') { say('CLOCK DEAD — PAY THE FIGHTER, RUN IT AGAIN'); audioController.playSweep(300, 80, 0.5, 'square', 0.08) }
                else if (e.type === 'stage') say(`STAGE ${gs.wave + 1}`)
                else if (e.type === 'go') audioController.playTone(520, 0.12, 'square', 0.05)
            }
        }

        // #12551 (gap Polarity#0): EVERY ended run goes on the board, wins and
        // losses alike — the HUD's hiscore readout promises persistence, and a
        // first GAME OVER showing an empty hall contradicted it. Storage keeps
        // the full sorted list (cap 200); the end screen shows BEST 8 by
        // default with an ALL RUNS toggle for the rest.
        const recordRun = (score, win) => {
            try {
                localStorage.setItem('polarity.board', JSON.stringify(
                    [...board(), { score, w: win ? 1 : 0, date: new Date().toISOString().slice(2, 10) }]
                        .sort((a, b) => b.score - a.score).slice(0, 200)))
            } catch { /* storage full or blocked — the run is simply not remembered */ }
        }

        const finish = (win) => {
            const sc = gs.score
            setEnd({ win, score: sc })
            recordRun(sc, win) // #12551: wins AND game-overs reach the board
            overAtRef.current = performance.now()
            setMode('over')
        }

        const doSim = (inp) => {
            step(gs, inp)
            handleEvents(gs.events.splice(0))
            if (gs.end) finish(gs.end === 'win')
        }

        const tickDemo = () => {
            if (gs.end) { gs = makeGame(0); demoAt = 0; return }
            const run = provenRun()
            if (demoAt >= run.script.length) { gs = makeGame(0); demoAt = 0; return }
            doSim(run.script[demoAt++])
            if (gs.end) { gs = makeGame(0); demoAt = 0 }
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            // #1637 WATCH: the same policy polarcheck audits — reading the live
            // board, dodging, flipping and killing on the proven line. Player
            // taps stay queued-down for the moment they take over.
            if (watchingRef.current) doSim(policy(gs, {}, watchStRef.current))
            else doSim({ l: keys.l, r: keys.r, u: keys.u, d: keys.d, f: keys.f || keys.fTap, s: keys.sEdge })
            keys.sEdge = false
            keys.fTap = false
        }

        // ---------------------------------------------------------------- paint ----
        // #5544 art pass: the fleet was the last flat-fill layer on the board —
        // one polygon in a single tone plus one blinking pixel, while sky, bolts
        // and the player hull all carry layered fills (ART.md rule 3). Now each
        // hull is faceted like the era's sprites: a shadow half, a lit half, a
        // pulsing canopy and an engine glow trailing the travel axis, and the
        // wings spread on a two-frame clock (rule 2). Renderer-only — the sim
        // never sees the painter, so every hitbox stays exactly where it was.
        // #6631 art pass: each hull also carries a deep tone of its own hue (the
        // shadow end of a body shading gradient) and a rim tone for the specular
        // on its leading edges — same families as base/lit/shade, nothing new
        // enters the palette.
        const FACET = {
            L: { base: '#cfeaff', lit: '#e6f7ff', shade: '#7fb0d6', glow: '#9fe8ff', canopy: '#ffffff', deep: '#5d8ab0', rim: '#ffffff' },
            D: { base: '#d878ff', lit: '#eeaeff', shade: '#a04fc9', glow: '#e879ff', canopy: '#ffd9ff', deep: '#7c3a9e', rim: '#ffd9ff' },
        }
        // #8613: the two poles used to share this one delta — shape carried no
        // information, so at distance the fleet was a colour mix. The outline,
        // facet split, rim, canopy and plume now come from hulls.js, the same
        // geometry the footprint gate rasterises: light keeps the tall delta,
        // dark is a wide low manta, so the formation reads by SHAPE first and
        // colour confirms. Same clock, same families, same hitboxes (the sim
        // never sees the painter).
        const drawDart = (x, y, c, f, hull) => {
            const P = FACET[c]
            // #12551: the hull can be handed in (the spear paints the same
            // facets over its own lance geometry) — darts keep dartHull.
            const H2 = hull || dartHull(c, f)
            const trace = (pts, close = true) => {
                ctx.beginPath()
                for (let i = 0; i < pts.length; i++) {
                    const [px, py] = pts[i]
                    if (i) ctx.lineTo(x + px, y + py); else ctx.moveTo(x + px, y + py)
                }
                if (close) ctx.closePath()
            }
            // #6631: body shading gradient — each facet runs from its lit tone
            // to the deep tone instead of one flat fill (ART.md bar 3), so the
            // hull reads as a shaded body, not paper cut. Endpoints per hull.
            const gShade = ctx.createLinearGradient(x + H2.gShade[0][0], y + H2.gShade[0][1], x + H2.gShade[1][0], y + H2.gShade[1][1])
            gShade.addColorStop(0, P.shade); gShade.addColorStop(1, P.deep)
            const gLit = ctx.createLinearGradient(x + H2.gLit[0][0], y + H2.gLit[0][1], x + H2.gLit[1][0], y + H2.gLit[1][1])
            gLit.addColorStop(0, P.lit); gLit.addColorStop(1, P.shade)
            ctx.fillStyle = P.base
            trace(H2.outline); ctx.fill()
            ctx.fillStyle = gShade // shadow half: the right facet
            trace(H2.shadeHalf); ctx.fill()
            ctx.fillStyle = gLit // lit half: the left facet catches the light
            trace(H2.litHalf); ctx.fill()
            // rim light: the leading edges catch a 1px specular
            ctx.strokeStyle = P.rim; ctx.lineWidth = 1; ctx.globalAlpha = 0.85
            trace(H2.rim, false); ctx.stroke()
            ctx.globalAlpha = 1
            const [cx, cy, cw, ch] = H2.canopy
            ctx.fillStyle = f % 14 < 7 ? P.canopy : P.shade // canopy pulse, two frames
            ctx.fillRect(x + cx, y + cy, cw, ch)
            const [gx, gy] = H2.glint
            ctx.fillStyle = '#ffffff' // cockpit glint: specular pixel on the canopy corner
            ctx.fillRect(x + gx, y + gy, 1, 1)
            const [px, py, pw, ph] = H2.plume
            ctx.fillStyle = f % 12 < 6 ? P.glow : P.base // engine glow trails the tail
            ctx.fillRect(x + px, y + py, pw, ph)
        }
        const drawWeaver = (x, y, c, f) => {
            const P = FACET[c]
            const w = 8 + (f % 20 < 10 ? 0 : 1) // two-frame wing pulse on the long axis
            // #6631: the two facets gradient-shade along the vertical axis — the
            // upper one brightening toward the nose, the lower one sinking into
            // the deep tone at the tail — instead of flat lit/shade fills.
            const gUp = ctx.createLinearGradient(x, y - 8, x, y)
            gUp.addColorStop(0, P.lit); gUp.addColorStop(1, P.base)
            const gDown = ctx.createLinearGradient(x, y, x, y + 8)
            gDown.addColorStop(0, P.shade); gDown.addColorStop(1, P.deep)
            ctx.fillStyle = P.base
            ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + w, y); ctx.lineTo(x, y + 8); ctx.lineTo(x - w, y); ctx.closePath(); ctx.fill()
            ctx.fillStyle = gUp // upper facet lit, lower facet in shadow
            ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + w, y); ctx.lineTo(x - w, y); ctx.closePath(); ctx.fill()
            ctx.fillStyle = gDown
            ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x, y + 8); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill()
            // rim light along the two upper (leading) edges
            ctx.strokeStyle = P.rim; ctx.lineWidth = 1; ctx.globalAlpha = 0.85
            ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x, y - 8); ctx.lineTo(x + w, y); ctx.stroke()
            ctx.globalAlpha = 1
            ctx.fillStyle = c === 'L' ? '#173a5e' : '#31104f' // the glass stays dark — it is a canopy
            ctx.fillRect(x - 3, y - 3, 6, 6)
            ctx.fillStyle = P.lit // cockpit rim catches the light on its top edge
            ctx.fillRect(x - 3, y - 3, 6, 1)
            // #7391: the glass was a flat dark square with one rim row — a hole,
            // not glass. The darts and the player hull carry a pulsing canopy
            // (#6631/#6637); the weaver gets the same breath now: an inner pane
            // that pulses between the family's shade and glow tones inside the
            // dark frame, and a specular glint that grows on the pulse peak.
            // Same families, nothing new enters the palette.
            ctx.fillStyle = f % 16 < 8 ? P.shade : P.glow
            ctx.fillRect(x - 2, y - 2, 4, 4)
            ctx.fillStyle = '#ffffff' // cockpit glint on the glass, wider at the peak
            ctx.fillRect(x - 2, y - 2, f % 16 < 8 ? 2 : 1, 1)
            ctx.fillStyle = f % 20 < 10 ? '#ffdf6e' : '#ff8a5c'
            ctx.fillRect(x - 1, y + 7, 2, 3)
            ctx.fillStyle = f % 12 < 6 ? P.glow : P.base // engine glow under the tail flame
            ctx.fillRect(x - 1, y + 10, 2, 2)
        }
        // #12551: the spear — the fleet's artillery. A static lance on the
        // high rail: the hull never flaps (it is not a wing), its animation
        // is the CHARGE. A locked aim line runs from the lance tip to where
        // the pilot WAS when the charge started, and an orb grows at the
        // tip as the count falls. The line never tracks: MOVE and it points
        // at empty space — that is the whole dodge, telegraphed 43 ticks
        // ahead. Same facet language and palette families as the darts.
        const drawSpear = (e, f) => {
            drawDart(e.x, e.y, e.color, f, spearHull(e.color))
            const P = FACET[e.color]
            const tx = e.x, ty = e.y + 12 // the lance tip, where the bolt leaves
            if (e.chargeT > 0) {
                const prog = 1 - e.chargeT / CFG.spearCharge // 0 → 1 over the charge
                // lock line: dashed, crawling toward the aim, brighter as
                // the charge completes — a wire being drawn, not a beam
                ctx.save()
                ctx.strokeStyle = e.color === 'L' ? `rgba(159,232,255,${0.22 + 0.5 * prog})` : `rgba(232,121,255,${0.22 + 0.5 * prog})`
                ctx.lineWidth = 1
                ctx.setLineDash([3, 5])
                ctx.lineDashOffset = -f * 0.9
                ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(e.aimX, e.aimY); ctx.stroke()
                ctx.restore()
                // charge orb at the tip: grows with the count, white-hot at
                // the end — the last ticks read as "it is ABOUT to leave"
                const r = 1.5 + 3 * prog * prog
                ctx.fillStyle = e.color === 'L' ? `rgba(159,232,255,${0.25 + 0.35 * prog})` : `rgba(232,121,255,${0.25 + 0.35 * prog})`
                ctx.beginPath(); ctx.arc(tx, ty, r + 2, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = P.glow
                ctx.beginPath(); ctx.arc(tx, ty, r, 0, Math.PI * 2); ctx.fill()
                if (prog > 0.8) { ctx.fillStyle = '#ffffff'; ctx.fillRect(tx - 1, ty - 1, 2, 2) }
            } else if (e.state === 'hold') {
                // loaded between volleys: a faint pip at the tip says ready
                ctx.fillStyle = f % 16 < 8 ? P.glow : P.base
                ctx.fillRect(tx - 1, ty - 1, 2, 2)
            }
        }
        const drawCore = (e, f) => {
            const { x, y } = e
            // #7385 art pass: the win-condition sprite was two flat discs while
            // every hull family carried a facet pass (#6631/#6637). Same radii,
            // same shell arc, same pip slots — now a shaded reactor body: a
            // steel family gradient (deep/lit ends of the existing #3a4166 hue,
            // nothing new enters the palette), eight panel seams, a rim-lit limb,
            // a glow-haloed shell arc so the shell colour reads at a glance, a
            // pulsing hot core in its socket and housed quota pips. Renderer-only:
            // the sim never sees the painter, so the hitbox, the shell rotation
            // and the quota law are untouched.
            const gBody = ctx.createRadialGradient(x - 5, y - 6, 2, x, y, 15)
            gBody.addColorStop(0, '#59639c'); gBody.addColorStop(0.55, '#3a4166'); gBody.addColorStop(1, '#232849')
            ctx.fillStyle = gBody
            ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill()
            ctx.strokeStyle = '#8f9ad0'; ctx.lineWidth = 1; ctx.globalAlpha = 0.8 // rim light on the upper-left limb
            ctx.beginPath(); ctx.arc(x, y, 14.5, Math.PI * 0.95, Math.PI * 1.75); ctx.stroke()
            ctx.globalAlpha = 1
            ctx.strokeStyle = '#232849'; ctx.globalAlpha = 0.9 // eight panel seams, inner ring to hull edge
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2 + Math.PI / 8
                ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9)
                ctx.lineTo(x + Math.cos(a) * 15, y + Math.sin(a) * 15); ctx.stroke()
            }
            ctx.globalAlpha = 1
            const gInner = ctx.createLinearGradient(x, y - 9, x, y + 9) // inner ring: lit top, shaded bottom
            gInner.addColorStop(0, '#6a76b4'); gInner.addColorStop(1, '#333a63')
            ctx.fillStyle = gInner
            ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill()
            const shellCol = e.shell === 'L' ? '#cfeaff' : '#c95dff'
            const ph = (gs.pt % CFG.shellPeriod) / CFG.shellPeriod
            const a0 = -Math.PI / 2 + ph * Math.PI * 4
            ctx.strokeStyle = shellCol; ctx.globalAlpha = 0.22; ctx.lineWidth = 7 // glow halo behind the arc
            ctx.beginPath(); ctx.arc(x, y, 12, a0, a0 + Math.PI); ctx.stroke()
            ctx.globalAlpha = 1; ctx.lineWidth = 4 // the shell arc itself, unchanged geometry
            ctx.beginPath(); ctx.arc(x, y, 12, a0, a0 + Math.PI); ctx.stroke()
            ctx.strokeStyle = e.shell === 'L' ? '#eaf7ff' : '#f2b8ff'; ctx.lineWidth = 1; ctx.globalAlpha = 0.9
            ctx.beginPath(); ctx.arc(x, y, 12, a0, a0 + Math.PI); ctx.stroke() // lit edge along the arc
            ctx.globalAlpha = 1
            ctx.fillStyle = '#161a33' // the core sits in a socket, not on the plate
            ctx.fillRect(x - 4, y - 4, 8, 8)
            ctx.fillStyle = f % 16 < 8 ? (e.shell === 'L' ? '#eaf7ff' : '#f2b8ff') : shellCol // hot core pulses
            ctx.fillRect(x - 3, y - 3, 6, 6)
            ctx.fillStyle = '#ffffff' // glint on the socket corner
            ctx.fillRect(x - 3, y - 3, 1, 1)
            // #8621: the pip columns flipped to REMAINING — every one of the
            // coreNeed slots is housed, filled from the bottom up with what the
            // colour still OWES, so a spent column reads as empty sockets and
            // the body itself answers "which colour still counts" without 5-minus
            // arithmetic on landed counts. Same slots, same palette, same stack:
            // renderer-only, the quota law is untouched.
            for (const [dx, q] of [[-7, e.quota.L], [7, e.quota.D]]) {
                const pip = dx < 0 ? '#bfe9ff' : '#e07aff'
                const left = Math.max(0, CFG.coreNeed - q)
                for (let i = 0; i < CFG.coreNeed; i++) {
                    ctx.fillStyle = '#232849' // housing: every slot — spent reads as an empty socket
                    ctx.fillRect(x + dx - 2, y + 17 - i * 3, 5, 4)
                    if (i < left) {
                        ctx.fillStyle = pip
                        ctx.fillRect(x + dx - 1, y + 18 - i * 3, 3, 2)
                    }
                }
            }
        }
        const drawPlayer = (x, y, pol, f) => {
            // #4650 art pass: the DARK hull (#2a123f) vanished against the night sky —
            // a bright polarity-colored outline makes the own-ship silhouette read at any
            // polarity (enemy-chevrons have the same scale), and a flickering engine
            // flame animates the one ship that never stopped moving (ART.md rule 2).
            // Same hull geometry as before: the sim hitbox is untouched.
            // #6631: the hull was one flat fill under its outline — now a nose-to-
            // tail shading gradient inside the polarity family, a rim light on the
            // two leading edges and a glint on the spine canopy. Same silhouette,
            // same hitbox: the sim never sees the painter.
            const edge = pol === 'L' ? '#54c8ff' : '#e466ff'
            const rim = pol === 'L' ? '#ffffff' : '#ff9df0'
            const gHull = ctx.createLinearGradient(x, y - 9, x, y + 6)
            if (pol === 'L') { gHull.addColorStop(0, '#ffffff'); gHull.addColorStop(1, '#bfe0f2') }
            else { gHull.addColorStop(0, '#4a2472'); gHull.addColorStop(1, '#1c0b2c') }
            ctx.fillStyle = edge
            ctx.fillRect(x - 1, y + 6, 2, 3 + (f % 6 < 3 ? 2 : 0)) // engine flame, flickers with the frame clock
            ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 7, y + 6); ctx.lineTo(x, y + 3); ctx.lineTo(x - 7, y + 6); ctx.closePath()
            ctx.fillStyle = gHull
            ctx.fill()
            ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.stroke()
            ctx.strokeStyle = rim; ctx.globalAlpha = 0.9 // rim light on the leading edges
            ctx.beginPath(); ctx.moveTo(x - 7, y + 6); ctx.lineTo(x, y - 9); ctx.lineTo(x + 7, y + 6); ctx.stroke()
            ctx.globalAlpha = 1
            ctx.fillStyle = edge
            ctx.fillRect(x - 1, y - 6, 2, 8)
            ctx.fillStyle = '#ffffff' // cockpit glint on the spine canopy
            ctx.fillRect(x - 1, y - 6, 1, 2)
            ctx.fillStyle = pol === 'L' ? '#cfeaff' : '#8d3fd4'
            ctx.fillRect(x - 8, y + 1, 3, 5); ctx.fillRect(x + 5, y + 1, 3, 5)
            if (gs.charge >= CFG.chargeMax) {
                // #7391: the ready ring was one flat translucent disc blinking
                // on/off. It is the "you can win now" readout — give it a rim
                // light and a breath pulse (continuous sine, same hue family as
                // the FLUX NOVA text): a soft inner wash that swells, a bright
                // 1px rim that holds, and a faint outer halo that breathes.
                const br = 0.5 + 0.5 * Math.sin(f / 9)
                ctx.fillStyle = `rgba(160,240,255,${0.14 + 0.2 * br})`
                ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill()
                ctx.strokeStyle = `rgba(200,248,255,${0.55 + 0.35 * br})`; ctx.lineWidth = 1
                ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.stroke()
                ctx.strokeStyle = `rgba(160,240,255,${0.12 + 0.22 * br})`; ctx.lineWidth = 2
                ctx.beginPath(); ctx.arc(x, y, 14.5, 0, Math.PI * 2); ctx.stroke()
            }
        }

        const paint = () => {
            const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0
            const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0
            if (shake > 0) shake *= 0.85; if (shake < 0.4) shake = 0
            // Sky: a deep vertical gradient with a soft aurora wash up top and
            // a faint purple pool low down — layered fills, the era's flat
            // look over black, not one flat fill.
            const sky = ctx.createLinearGradient(0, 0, 0, H)
            // #11874 item 3: sky depth — the old grade sat within a few values
            // of flat at play scale. A slightly wider grade (still night/navy,
            // the look page's palette) plus a faint galactic haze band cutting
            // the upper void diagonally gives the void something to grade
            // against. Gradients are allowed for sky; the haze stays a breath
            // of light under the stars' twinkle, never a tint.
            sky.addColorStop(0, '#111838')
            sky.addColorStop(0.5, '#0a0e24')
            sky.addColorStop(1, '#05060f')
            ctx.fillStyle = sky
            ctx.fillRect(0, 0, W, H)
            const haze = ctx.createLinearGradient(0, H * 0.16, W * 0.9, H * 0.46)
            haze.addColorStop(0, 'rgba(148,178,228,0)')
            haze.addColorStop(0.5, 'rgba(148,178,228,0.055)')
            haze.addColorStop(1, 'rgba(148,178,228,0)')
            ctx.fillStyle = haze
            ctx.fillRect(0, 0, W, H)
            const wash = ctx.createRadialGradient(W * 0.5, 30, 4, W * 0.5, 30, 165)
            wash.addColorStop(0, 'rgba(88,110,196,0.18)')
            wash.addColorStop(1, 'rgba(88,110,196,0)')
            ctx.fillStyle = wash
            ctx.fillRect(0, 0, W, H)
            const pool = ctx.createRadialGradient(W * 0.72, H * 0.94, 4, W * 0.72, H * 0.94, 130)
            pool.addColorStop(0, 'rgba(126,58,180,0.14)')
            pool.addColorStop(1, 'rgba(126,58,180,0)')
            ctx.fillStyle = pool
            ctx.fillRect(0, 0, W, H)
            const tk = gs.tick
            // #8559 art pass: the polarity field — the void answers the ship's
            // pole. A radial fog pools under the fighter, hue-lerped between the
            // light and dark families (nothing new enters the palette) and eased
            // across every flip, so the decision that names the game is legible
            // at a glance: flip, and the whole stage answers. Renderer-only —
            // the sim never sees it, so no hitbox moves.
            const polT = gs.player.pol === L ? 1 : 0
            fieldMix += (polT - fieldMix) * 0.07
            // Endpoints are the declared families: L #cfeaff (207,234,255),
            // D #d878ff (216,120,255) — nothing new enters the palette.
            // #10549 rung-7 gap-1: the endpoints were swapped against the
            // declared meaning above (fieldMix 1 = light pole), so the stage
            // answered LIGHT with the dark family and the game's differentiator
            // read backwards against the HUD chip and the hull. Swapped: 1 pools
            // the cyan family, 0 the magenta — same families, same lerp,
            // renderer-only, no hitbox moves.
            const fogR = Math.round(216 + (207 - 216) * fieldMix)
            const fogG = Math.round(120 + (234 - 120) * fieldMix)
            // #9443 rung-7 gap-1: 0.11 was a wash nobody sees — the declared
            // differentiator has to READ at a glance, so the peak lifts to 0.20
            // (still under the vignette's 0.42 edge, still a wash, not a tint).
            const br = 0.5 + 0.5 * Math.sin(tk * 0.06)
            // #11874 item 4: the breath was one 0.03 sine on a 0.20 alpha —
            // imperceptible in a still, near-imperceptible in motion. A second,
            // slower breath offset in phase rides the same wash, so "breathing
            // slow" is real on the pool AND the band. Renderer-only; peak stays
            // a wash under the vignette's 0.42 edge (#9443's law holds).
            const br2 = 0.5 + 0.5 * Math.sin(tk * 0.021 + 2.4)
            const fogA = 0.2 + 0.03 * br + 0.02 * br2
            // #11870 rung-7 gap-1: the ground answers the pole across the whole
            // stage. The look page promises fog that "pools under the ship, so
            // the stage answers the mechanic", but a hull-hugging ellipse reads
            // as a halo in a still. A low ground-fog band runs along the flight
            // band's horizon (upper void keeps its navy — #9443's law holds: no
            // tinted half-screen), hue-lerped on the same fieldMix, breathing on
            // the same sine as the pool.
            const bandTop = 176
            // #13332 rung-7 gap-1: the shelf deepens — at play scale the old
            // 0.07/0.15 stops were a hint nobody sees, and the look page's
            // "the stage answers the mechanic" read as engine wash. Same
            // families, same breath, still a wash under the vignette edge
            // (#9443's law holds: upper void keeps its navy).
            const band = ctx.createLinearGradient(0, bandTop, 0, H)
            band.addColorStop(0, `rgba(${fogR},${fogG},255,0)`)
            band.addColorStop(0.45, `rgba(${fogR},${fogG},255,${(0.1 + 0.02 * br + 0.018 * br2).toFixed(3)})`)
            band.addColorStop(1, `rgba(${fogR},${fogG},255,${(0.19 + 0.03 * br + 0.024 * br2).toFixed(3)})`)
            ctx.fillStyle = band
            ctx.fillRect(0, bandTop, W, H - bandTop)
            // Squashed ellipse anchored in the flight band (y 196–274): the
            // pool stays under the fighter's ground; widened so band and pool
            // read as one fog (#11870).
            ctx.save()
            ctx.translate(gs.player.x, gs.player.y + 22)
            ctx.scale(1, 0.55)
            const fog = ctx.createRadialGradient(0, 0, 4, 0, 0, 132)
            fog.addColorStop(0, `rgba(${fogR},${fogG},255,${fogA.toFixed(3)})`)
            fog.addColorStop(0.65, `rgba(${fogR},${fogG},255,${(fogA * 0.45).toFixed(3)})`)
            fog.addColorStop(1, `rgba(${fogR},${fogG},255,0)`)
            ctx.fillStyle = fog
            ctx.fillRect(-140, -140, 280, 280)
            // #13332 rung-7 gap-1: the field gets a SHAPE — two concentric
            // pole rings ride the pool's breathe inside the fog radius, so
            // the void answers the carried pole with a structure a stranger
            // can name in a still, not only a glow. Squashed by the same
            // scale(1, 0.55) as the pool; same families; renderer-only.
            ctx.lineWidth = 2
            ctx.strokeStyle = `rgba(${fogR},${fogG},255,${(0.06 + 0.04 * br).toFixed(3)})`
            ctx.beginPath()
            ctx.ellipse(0, 0, 62, 62, 0, 0, Math.PI * 2)
            ctx.stroke()
            ctx.strokeStyle = `rgba(${fogR},${fogG},255,${(0.04 + 0.03 * br2).toFixed(3)})`
            ctx.beginPath()
            ctx.ellipse(0, 0, 96, 96, 0, 0, Math.PI * 2)
            ctx.stroke()
            // #9443 gap-1: a brighter core pool rides directly under the
            // fighter — same families, same fieldMix lerp, renderer-only — so
            // the pole state reads on the STAGE, not only in the HUD chip.
            const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 34)
            core.addColorStop(0, `rgba(${fogR},${fogG},255,${(fogA * 1.6).toFixed(3)})`)
            core.addColorStop(1, `rgba(${fogR},${fogG},255,0)`)
            ctx.fillStyle = core
            ctx.fillRect(-40, -40, 80, 80)
            // #11870: the flip ripple — when the carried pole changes, a ring
            // runs out along the fog band for ~26 ticks, so the flip reads as an
            // event on the stage and not only as a hue swap. Renderer-only.
            if (ripplePol !== null && ripplePol !== gs.player.pol) rippleAt = tk
            ripplePol = gs.player.pol
            const rippleAge = tk - rippleAt
            if (rippleAge >= 0 && rippleAge < 26) {
                const rr = 18 + rippleAge * 5.5
                ctx.strokeStyle = `rgba(${fogR},${fogG},255,${((1 - rippleAge / 26) * 0.5).toFixed(3)})`
                ctx.lineWidth = 2
                ctx.beginPath()
                ctx.ellipse(0, 0, rr, rr * 0.55, 0, 0, Math.PI * 2)
                ctx.stroke()
            }
            ctx.restore()
            for (const st of stars) {
                // #13335 leg 2: floored to the pixel grid — a fractional y
                // antialiases the point into grey mush on the way up.
                const y = Math.floor((st.y0 + tk * st.sp * 0.35) % H)
                const tw = st.base * (0.55 + 0.45 * Math.sin(tk * st.rate + st.ph))
                ctx.globalAlpha = tw
                ctx.fillStyle = st.tone
                ctx.fillRect(st.x, y, st.size, st.size)
                if (st.cross) {
                    // the six beacons get faint 4-arm spurs so they read as
                    // stars and not as the biggest specks of dust
                    ctx.globalAlpha = tw * 0.4
                    ctx.fillRect(st.x - 2, y, 2, 1)
                    ctx.fillRect(st.x + 2, y, 2, 1)
                    ctx.fillRect(st.x, y - 2, 1, 2)
                    ctx.fillRect(st.x, y + 2, 1, 2)
                }
            }
            ctx.globalAlpha = 1
            const vign = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.5, H * 0.88)
            vign.addColorStop(0, 'rgba(0,0,0,0)')
            vign.addColorStop(1, 'rgba(0,0,0,0.42)')
            ctx.fillStyle = vign
            ctx.fillRect(0, 0, W, H)
            ctx.save(); ctx.translate(sx, sy)
            // telegraphs: the promise the script made warnT ticks ago
            for (const t of tele) {
                if (t.t <= 0) continue
                const a = 0.16 + 0.14 * Math.sin(tk / 4)
                ctx.fillStyle = t.hazard === 'storm'
                    ? `rgba(255,255,255,${a})`
                    : t.color === 'L' ? `rgba(160,220,255,${a})` : `rgba(230,120,255,${a})`
                if (t.hazard === 'storm') ctx.fillRect(t.x - CFG.stormW / 2, 196, CFG.stormW, H - 196)
                else ctx.fillRect(0, CFG.pTop - 6, W, 2), ctx.fillRect(t.gap - 17, CFG.pTop - 8, 34, 4)
            }
            // storms
            for (const s of gs.storms) {
                const a = (s.until - gs.pt) / CFG.stormT
                for (let y = 0; y < H; y += 12) {
                    const j = Math.sin((y + tk * 3 + s.x) * 0.7) * 4
                    ctx.fillStyle = `rgba(235,245,255,${0.25 + 0.5 * a * Math.random()})`
                    ctx.fillRect(s.x + j - 1, y, 2, 9)
                }
                ctx.fillStyle = `rgba(140,200,255,${0.08 + 0.06 * a})`
                ctx.fillRect(s.x - CFG.stormW / 2, 0, CFG.stormW, H)
            }
            for (const e of gs.enemies) {
                if (e.state === 'dead' || e.state === 'wait') continue
                if (e.kind === 'core') { drawCore(e, tk); continue }
                if (e.kind === 'weaver') drawWeaver(e.x, e.y, e.color, tk)
                else if (e.kind === 'spear') drawSpear(e, tk) // #12551: the lance — not a dart
                else drawDart(e.x, e.y, e.color, tk)
            }
            // #5183 art pass: bolts and orbs were flat fillRects, so the polarity
            // color — the whole mechanic — was unreadable in bullet form. Layered
            // fills, era style: soft halo, a fading trail along the travel axis,
            // and a hot tip/center. Same core geometry as before, so every
            // hitbox is untouched (the sim never sees the renderer).
            const orbPulse = (0.16 + 0.08 * Math.sin(tk * 0.3)).toFixed(3)
            for (const b of gs.shots) {
                const L = b.color === 'L'
                if (b.kind === 'pierce') {
                    // #12548: the dark gun is a LANCE — a column of light with a
                    // hot head, so a piercing shot reads as a beam cutting the
                    // column. Layered fills, same pixel language as the bolt.
                    ctx.fillStyle = L ? 'rgba(120,200,255,0.14)' : 'rgba(235,130,255,0.14)'
                    ctx.fillRect(b.x - 2, b.y - 12, 4, 26) // sheath
                    ctx.fillStyle = L ? 'rgba(150,215,255,0.40)' : 'rgba(240,150,255,0.40)'
                    ctx.fillRect(b.x - 1, b.y - 9, 2, 20) // column
                    ctx.fillStyle = '#ffffff'
                    ctx.fillRect(b.x - 1, b.y - 9, 2, 4) // head
                } else if (b.kind === 'homing') {
                    // #12548: the light gun is a MISSILE — orb plus a fading
                    // trail along its travel axis, so the curve reads as a curve.
                    const sp = Math.hypot(b.vx, b.vy) || 1
                    const ux = b.vx / sp, uy = b.vy / sp
                    ctx.fillStyle = L ? 'rgba(120,200,255,0.20)' : 'rgba(235,130,255,0.20)'
                    ctx.fillRect(b.x - 3, b.y - 4, 6, 8) // halo
                    ctx.fillStyle = L ? 'rgba(150,215,255,0.40)' : 'rgba(240,150,255,0.40)'
                    for (let i = 1; i <= 3; i++) ctx.fillRect(b.x - ux * i * 3 - 1, b.y - uy * i * 3 - 1, 2, 2)
                    ctx.fillStyle = L ? '#dff4ff' : '#f08aff'
                    ctx.fillRect(b.x - 2, b.y - 3, 4, 6) // body
                    ctx.fillStyle = '#ffffff'
                    ctx.fillRect(b.x - 1, b.y - 3, 2, 2) // hot tip
                } else {
                    ctx.fillStyle = L ? 'rgba(120,200,255,0.20)' : 'rgba(235,130,255,0.20)'
                    ctx.fillRect(b.x - 3, b.y - 8, 6, 16) // halo
                    ctx.fillStyle = L ? 'rgba(150,215,255,0.45)' : 'rgba(240,150,255,0.45)'
                    ctx.fillRect(b.x - 1, b.y + 2, 2, 7) // trail — bolts fly up
                    ctx.fillStyle = L ? '#dff4ff' : '#f08aff'
                    ctx.fillRect(b.x - 1, b.y - 5, 2, 7) // body (unchanged geometry)
                    ctx.fillStyle = '#ffffff'
                    ctx.fillRect(b.x - 1, b.y - 5, 2, 3) // hot tip
                }
            }
            for (const b of gs.enemyShots) {
                const L = b.color === 'L'
                if (b.kind === 'spear') {
                    // #12551: the spear's bolt is a heavy aimed lance — a
                    // shaft along the travel axis with a hot head, drawn
                    // slower than the darter's drop: artillery you can watch
                    // cross the room. Rotated rect on the velocity axis.
                    const ang = Math.atan2(b.vy, b.vx)
                    ctx.save()
                    ctx.translate(b.x, b.y)
                    ctx.rotate(ang)
                    ctx.fillStyle = L ? 'rgba(150,210,255,0.20)' : 'rgba(240,140,255,0.20)'
                    ctx.fillRect(-10, -2, 16, 4) // sheath halo trailing the flight
                    ctx.fillStyle = L ? '#aee0ff' : '#ff83e8'
                    ctx.fillRect(-7, -1, 11, 2) // shaft
                    ctx.fillStyle = L ? '#eaf8ff' : '#ffd9fb'
                    ctx.fillRect(3, -1, 3, 2) // hot head, leading
                    ctx.restore()
                    continue
                }
                const sp = Math.hypot(b.vx, b.vy) || 1
                const ux = b.vx / sp, uy = b.vy / sp
                const col = L ? '#aee0ff' : '#ff83e8'
                for (let i = 1; i <= 3; i++) { // trail along the travel axis, fading back
                    ctx.globalAlpha = 0.34 - i * 0.09
                    ctx.fillStyle = col
                    ctx.fillRect(b.x - ux * i * 3 - 1, b.y - uy * i * 3 - 1, 2, 2)
                }
                ctx.globalAlpha = 1
                ctx.fillStyle = L ? `rgba(150,210,255,${orbPulse})` : `rgba(240,140,255,${orbPulse})`
                ctx.fillRect(b.x - 4, b.y - 4, 8, 8) // pulsing halo
                ctx.fillStyle = col
                ctx.fillRect(b.x - 2, b.y - 2, 4, 4) // orb (unchanged geometry)
                ctx.fillStyle = L ? '#eaf8ff' : '#ffd9fb'
                ctx.fillRect(b.x - 1, b.y - 1, 2, 2) // hot center
            }
            const p = gs.player
            if (p.state === 'alive' && !(p.invuln > 0 && tk % 8 < 3)) drawPlayer(p.x, p.y, p.pol, tk)
            ctx.restore()
            for (let i = parts.length - 1; i >= 0; i--) {
                const pa = parts[i]; pa.t++; pa.x += pa.vx; pa.y += pa.vy
                if (pa.t > 22) { parts.splice(i, 1); continue }
                ctx.globalAlpha = 1 - pa.t / 22; ctx.fillStyle = pa.col
                ctx.fillRect(pa.x, pa.y, 2, 2)
            }
            ctx.globalAlpha = 1
            for (let i = tele.length - 1; i >= 0; i--) { tele[i].t--; if (tele[i].t <= 0) tele.splice(i, 1) }
        }

        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 80) return
            lastHud = now
            const h = hudRef.current
            if (h.score) h.score.textContent = String(gs.score).padStart(6, '0')
            if (h.hiscore) h.hiscore.textContent = String(Math.max(gs.score, ...board().map((b) => b.score), 0)).padStart(6, '0')
            if (h.wave) h.wave.textContent = String(gs.wave + 1)
            if (h.lives) h.lives.textContent = '★'.repeat(Math.max(0, gs.lives - 1))
            if (h.pol) {
                h.pol.textContent = gs.player.pol === 'L' ? 'LIGHT' : 'DARK'
                h.pol.style.color = gs.player.pol === 'L' ? '#bfe9ff' : '#e08aff'
            }
            // #13335 leg 1: the flux meter reads in a still — count beside the
            // segmented bar, white-hot fill + glow at full (the canvas orb's
            // language). The nova/chain chip hides entirely when both children
            // are hidden, so the left stack never shows a dead grey box.
            const fluxFull = gs.charge >= CFG.chargeMax
            if (h.charge) {
                h.charge.style.width = `${Math.round((gs.charge / CFG.chargeMax) * 100)}%`
                h.charge.style.background = fluxFull ? '#eaffff' : ''
            }
            if (h.chargeN) {
                h.chargeN.textContent = `${gs.charge}/${CFG.chargeMax}`
                h.chargeN.style.color = fluxFull ? '#eaffff' : ''
            }
            if (h.fluxChip) {
                h.fluxChip.style.boxShadow = fluxFull ? '0 0 10px rgba(125,235,255,0.65)' : 'none'
                h.fluxChip.style.borderColor = fluxFull ? 'rgba(125,235,255,0.7)' : 'rgba(255,255,255,0.1)'
            }
            if (h.nova) h.nova.style.opacity = fluxFull ? '1' : '0'
            if (h.chain) {
                const on = gs.chainN >= 2
                h.chain.style.opacity = on ? '1' : '0'
                if (on) {
                    h.chain.textContent = `CHAIN ×${Math.min(gs.chainN, CFG.chainMultCap)}`
                    const col = gs.chainColor === 'L' ? '#bfe9ff' : '#e08aff'
                    h.chain.style.color = col
                    h.chain.style.textShadow = `0 0 6px ${col}`
                }
            }
            if (h.novaChip) h.novaChip.style.opacity = (fluxFull || gs.chainN >= 2) ? '1' : '0'
            if (h.toast) { h.toast.textContent = toastMsg; h.toast.style.opacity = toast > 0 ? '1' : '0' }
            // #8621: the CORE strip — the win condition's own readout, persistent
            // instead of a 1.25 s toast: the chip wears the shell colour (the
            // body arc's language), each bar is REMAINING quota (filled = still
            // owed, empty = spent, spent side dims). Renderer-only: reads
            // gs.core, the sim never sees the painter.
            if (h.core) {
                const core = gs.core && gs.core.state !== 'dead' ? gs.core : null
                h.core.style.opacity = core ? '1' : '0'
                if (core) {
                    const need = CFG.coreNeed
                    const leftL = Math.max(0, need - core.quota.L)
                    const leftD = Math.max(0, need - core.quota.D)
                    const shellCol = core.shell === 'L' ? '#cfeaff' : '#c95dff'
                    h.coreShell.style.background = shellCol
                    h.coreShell.style.boxShadow = `0 0 6px ${shellCol}`
                    h.coreLB.style.width = `${(leftL / need) * 100}%`
                    h.coreDB.style.width = `${(leftD / need) * 100}%`
                    h.coreLN.textContent = `${leftL}/${need}`
                    h.coreDN.textContent = `${leftD}/${need}`
                    h.coreLS.style.opacity = leftL > 0 ? '1' : '0.35'
                    h.coreDS.style.opacity = leftD > 0 ? '1' : '0.35'
                }
            }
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
                    while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
                }
            }
            paint()
            syncHud()
        }

        const startPlay = () => {
            gs = makeGame(0)
            evLog.length = 0; parts.length = 0; tele.length = 0
            keys.l = keys.r = keys.u = keys.d = keys.f = keys.fTap = keys.sEdge = false
            watchingRef.current = false; setWatching(false); watchStRef.current = { dodge: 0 } // #1637 a new run starts with the stick in your hand
            setMode('play')
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (pausedRef.current || e.repeat) return
            // #1637 WATCH: Y hands the board to the pilot; any driving key takes it back.
            if (isWatchKey(e)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (e.code === 'ArrowLeft') keys.l = true
            if (e.code === 'ArrowRight') keys.r = true
            if (e.code === 'ArrowUp') keys.u = true
            if (e.code === 'ArrowDown') keys.d = true
            if (e.code === 'Space') { keys.f = true; if (!e.repeat) keys.fTap = true }
            if (e.code === 'KeyX') keys.sEdge = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            if (e.code === 'ArrowRight') keys.r = false
            if (e.code === 'ArrowUp') keys.u = false
            if (e.code === 'ArrowDown') keys.d = false
            if (e.code === 'Space') keys.f = false
        }
        const onBlur = () => { keys.l = keys.r = keys.u = keys.d = keys.f = false }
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
            const sc = Math.min(r.width / W, r.height / H)
            canvas.style.width = `${W * sc}px`
            canvas.style.height = `${H * sc}px`
        }
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__polarTest = {
                probe: () => ({
                    screen: screenRef.current, tick: gs.tick, wave: gs.wave, score: gs.score,
                    lives: gs.lives, charge: gs.charge, end: gs.end, phase: gs.phase,
                    player: { x: gs.player.x, y: gs.player.y, pol: gs.player.pol, state: gs.player.state, shots: gs.shots.length },
                    enemies: gs.enemies.filter((e) => e.state !== 'dead' && e.state !== 'wait')
                        .map((e) => ({ kind: e.kind, color: e.color, state: e.state, x: Math.round(e.x), y: Math.round(e.y), quota: e.quota ? `${e.quota.L}/${e.quota.D}` : null, shell: e.shell })),
                    shots: gs.shots.map((b) => ({ x: Math.round(b.x), y: Math.round(b.y), color: b.color })),
                    eShots: gs.enemyShots.length, storms: gs.storms.map((s) => s.x),
                    timeLeft: gs.timeLeft,
                    chain: gs.chainN, chainColor: gs.chainColor,
                    board: board(), evLog: evLog.slice(-90),
                }),
                start: startPlay,
                watching: () => watchingRef.current, // #1637 watchcheck: is the pilot driving?
                hash: () => stateHash(gs),
                setup: (opts = {}) => {
                    if (screenRef.current !== 'play') return false
                    if (opts.wave !== undefined) { gs = makeGame(opts.wave); gs.end = null }
                    if (opts.player) Object.assign(gs.player, opts.player)
                    if (opts.lives !== undefined) gs.lives = opts.lives
                    if (opts.charge !== undefined) gs.charge = opts.charge
                    if (opts.chain !== undefined) { gs.chainN = opts.chain; gs.chainColor = opts.chainColor ?? null } // #10820: pin the CHAIN readout from the browser
                    if (opts.shot) gs.enemyShots.push({ x: opts.shot.x, y: opts.shot.y, vx: 0, vy: opts.shot.vy ?? 0, color: opts.shot.color })
                    if (opts.coreQuota && gs.core) Object.assign(gs.core.quota, opts.coreQuota)
                    evLog.length = 0
                    return true
                },
            }
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'polarity',
                buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame(contractSeed % 3)
                    evLog.length = 0; parts.length = 0; tele.length = 0
                    keys.l = keys.r = keys.u = keys.d = keys.f = keys.fTap = keys.sEdge = false
                    shake = 0; toast = 0
                    setMode('play')
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; return }
                    doSim({ l: !!pad.left, r: !!pad.right, u: !!pad.up, d: !!pad.down, f: !!pad.a, s: !!pad.b })
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.end,
                    seed: contractSeed, wave: gs.wave, lives: gs.lives, charge: gs.charge,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
            })
            mountDbg({
                title: 'POLARITY',
                getState: () => [
                    `${['CALM WATERS', 'STORMFRONT', 'REACTOR'][gs.wave]}  lives ${gs.lives}  score ${gs.score}  clock ${gs.timeLeft}`,
                    `player ${gs.player.x.toFixed(0)},${gs.player.y.toFixed(0)} ${gs.player.pol}  charge ${gs.charge}/${CFG.chargeMax}  shots ${gs.shots.length}  chain ${gs.chainN}${gs.chainColor || ''}`,
                    `hostiles ${gs.enemies.filter((e) => e.state !== 'dead' && e.state !== 'wait').length}  bullets ${gs.enemyShots.length}  storms ${gs.storms.length}  volley ${gs.lastVolley ? gs.lastVolley.color : '-'}`,
                    gs.core ? `core ${gs.core.quota.L}/${gs.core.quota.D} drained, shell ${gs.core.shell}` : `core down`,
                    `screen ${screenRef.current}  paused ${pausedRef.current}  end ${gs.end}`,
                ],
                actions: [
                    {
                        label: 'PROGNOSIS', run: () => {
                            if (gs.end) return `already ${gs.end}`
                            const w = gs.wave
                            const p = plan(makeGame(w), { maxTicks: 30000 })
                            return p.ok
                                ? `WINNABLE: the autopilot clears stage ${w + 1} from a fresh start (${p.receipts.kills} kills, ${p.receipts.walls} walls walked, ${p.receipts.storms} storms). Mid-stage knots are not re-solvable — this solver starts from wave tops.`
                                : `NOT WINNABLE from a fresh stage ${w + 1}: ${p.end || 'stalled'}`
                        },
                    },
                    { label: '+1 LIFE', run: () => { gs.lives++; return `lives ${gs.lives}` } },
                    { label: 'FULL CHARGE', run: () => { gs.charge = CFG.chargeMax; return 'charge full — flip to nova' } },
                    { label: 'FLIP POLARITY', run: () => { gs.player.pol = gs.player.pol === 'L' ? 'D' : 'L'; return `polarity ${gs.player.pol}` } },
                    { label: 'DRAIN SHELL', run: () => gs.core ? (Object.assign(gs.core.quota, { L: CFG.coreNeed - 1, D: CFG.coreNeed - 1 }), `shell one hit per color from ${gs.core.shell === 'L' ? 'DARK' : 'LIGHT'} shots`) : 'no core this stage' },
                ],
            })
        }

        // #1473: production-safe feedback state, every build. Polarity's sim
        // (sim.js) is audited zero-Math.random/zero-Date — mazes are fixed tables
        // and escorts are scripted; the only Math.random left in this file is
        // decoration that cannot reach gameplay: starfield init, explosion particle
        // jitter, camera shake and aurora twinkle. No world to re-seed, so the
        // report is seedless: {tick,score,done,wave,lives}.
        exposeFeedbackState(() => ({ tick: gs ? gs.tick : 0, score: gs ? gs.score : 0, done: !!gs && gs.end != null, wave: gs ? gs.wave : 0, lives: gs ? gs.lives : 0 }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__polarTest) delete window.__polarTest; unmountDbg(); unexposeGame() }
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
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* #11874 item 1: every cluster owns a BAND — a bg+border chip in
                    one stroke language (the wave box's own border, widened) — so
                    the left stack reads as three chips and the right as two plus
                    the WATCH pill, instead of seven loose text runs floating over
                    the void. Rows are rem-anchored, never viewport-%, so the
                    geometry is identical on every screen. */}
                <div className="absolute flex items-center gap-2 bg-black/50 border border-white/10 rounded px-2 py-1 text-white font-mono text-xs" style={{ top: 'calc(4.9rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px) + var(--rail-w, 0px))' }}>
                    <span ref={setHud('wave')} className="border border-sky-300/60 text-sky-200 px-1.5 rounded bg-sky-950/60">1</span>
                    <span className="text-red-300 text-sm font-bold">★ <span ref={setHud('lives')}>★★</span></span>
                    <span ref={setHud('pol')} className="font-bold">LIGHT</span>
                </div>
                <div className="absolute flex items-baseline gap-2 bg-black/50 border border-white/10 rounded px-2 py-1 font-mono" style={{ top: 'calc(4.9rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + var(--rail-w, 0px))' }}>
                    <span className="text-xl font-bold text-white" style={{ textShadow: '0 2px 5px #000' }}><span ref={setHud('score')}>000000</span></span>
                    <span className="text-[10px] text-yellow-200/70"><span ref={setHud('hiscore')}>000000</span></span>
                </div>
                {/* #13335 leg 1: the flux meter was a bare grey track under the
                    LIGHT chip — in a still at play scale it read as dead chrome,
                    nothing said what it held or how full. It now wears the CORE
                    strip's own language (#8621): a FLUX tag, a bar segmented into
                    CFG.chargeMax cells (one cell = one absorbed bullet), and the
                    count beside it. Full = white-hot fill + cyan glow, the same
                    white-hot the charge orb wears on the canvas (#327). */}
                <div ref={setHud('fluxChip')} className="absolute flex items-center gap-1.5 bg-black/50 border border-white/10 rounded px-2 py-1 font-mono text-[10px] font-bold transition-all duration-200" style={{ top: 'calc(7rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px) + var(--rail-w, 0px))' }}>
                    <span className="text-cyan-200/70 tracking-widest">FLUX</span>
                    <span className="relative inline-block w-24 h-1.5 bg-white/15 rounded-sm overflow-hidden">
                        <span ref={setHud('charge')} className="block h-full bg-cyan-300 transition-all duration-150" style={{ width: '0%' }} />
                        <span className="absolute inset-0" style={{ background: 'repeating-linear-gradient(90deg, transparent 0, transparent calc(10% - 1px), rgba(0,0,0,0.55) calc(10% - 1px), rgba(0,0,0,0.55) 10%)' }} />
                    </span>
                    <span ref={setHud('chargeN')} className="text-cyan-200/80">0/10</span>
                </div>
                {/* #10796: the pulse rides an INNER span. A running CSS
                    animation outranks the inline opacity gate syncHud writes,
                    so with animate-pulse on this div the hint pulsed on screen
                    at charge 0/10 — the HUD claimed the nova was ready while
                    the meter sat empty. Gate the wrapper, pulse the child. */}
                {/* #13335 leg 1: the chip now owns the whole row's visibility — with
                    both children hidden it used to render as an empty grey box, the
                    second "dead track" of the critique. syncHud gates the wrapper;
                    the pulse still rides the inner span (#10796). Dropped a row
                    lower so the taller flux chip never shares its anchor. */}
                <div ref={setHud('novaChip')} className="absolute flex items-center gap-2 bg-black/50 border border-white/10 rounded px-2 py-0.5 font-mono text-[10px] font-bold transition-opacity duration-200" style={{ top: 'calc(8.6rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px) + var(--rail-w, 0px))', opacity: 0 }}>
                    <div ref={setHud('nova')} className="text-cyan-200 transition-opacity" style={{ opacity: 0 }}><span className="animate-pulse">NOVA READY — FLIP</span></div>
                    {/* CHAIN (#10820): Ikaruga's engine of mastery, made visible —
                        consecutive same-colour kills compound the score. Shown from
                        x2, wearing the chain colour (the hull language), persistent
                        until the colour or the pilot changes: no timer to race. */}
                    <div ref={setHud('chain')} className="transition-opacity" style={{ opacity: 0 }}>CHAIN ×2</div>
                </div>
                {/* #8621: the CORE strip — the win condition's readout that never
                    expires. The chip wears the shell colour (the body arc's
                    language); the two bars are REMAINING quota per colour
                    (filled = still owed, empty = spent, spent side dims), so
                    "which colour still answers" is one glance mid-fight instead
                    of a 1.25 s toast plus arithmetic on 3x2 px pips. Shown only
                    while the core lives; renderer-only — the sim never sees it. */}
                <div ref={setHud('core')} className="absolute flex items-center gap-1.5 bg-black/50 border border-white/10 rounded px-2 py-1 font-mono text-[10px] font-bold transition-opacity duration-200" style={{ top: 'calc(7rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + var(--rail-w, 0px))', opacity: 0 }}>
                    <span className="text-white/60 tracking-widest">CORE</span>
                    <span ref={setHud('coreShell')} className="inline-block w-2 h-2 rounded-full" style={{ background: '#c95dff' }} />
                    <span ref={setHud('coreLS')} className="flex items-center gap-1 transition-opacity" style={{ color: '#9fe8ff' }}>L
                        <span className="inline-block w-8 h-1 bg-white/15 rounded-sm overflow-hidden"><span ref={setHud('coreLB')} className="block h-full" style={{ background: '#9fe8ff', width: '100%' }} /></span>
                        <span ref={setHud('coreLN')}>5/5</span>
                    </span>
                    <span ref={setHud('coreDS')} className="flex items-center gap-1 transition-opacity" style={{ color: '#ff83e8' }}>D
                        <span className="inline-block w-8 h-1 bg-white/15 rounded-sm overflow-hidden"><span ref={setHud('coreDB')} className="block h-full" style={{ background: '#ff83e8', width: '100%' }} /></span>
                        <span ref={setHud('coreDN')}>5/5</span>
                    </span>
                </div>
                {/* #11874 item 1: the banner owns its own row — a rem-anchored pill
                    below every HUD band (and below the WATCH indicator), so it can
                    never share a row with a cluster on any viewport; the old
                    top-1/3 anchor dropped it into the HUD stack on short screens. */}
                <div ref={setHud('toast')} className="absolute left-1/2 -translate-x-1/2 max-w-[92%] text-center bg-black/60 border border-white/10 rounded px-3 py-1 text-cyan-100 font-mono font-bold text-xl transition-opacity duration-500" style={{ top: 'calc(14.2rem + var(--sat, 0px))', opacity: 0, textShadow: '0 0 12px #0af' }} />
            </div>

            {/* #7391: the proven-run replay has ticked since day one (#127) but the
                centered plate buried it — first paint read as a static title card.
                The card now rides the top and bottom edges and the middle of the
                screen is left to the live demo, so the attract shows the game off
                (ART.md bar 6) from the first frame. */}
            {/* #11874 item 2: the veil is a top-weighted gradient, not a flat
                bury — the title keeps its dark ground, and the veil clears to
                zero above the flight band (bandTop 176/288 = 61% of the canvas)
                so the polarity field answers in attract too: the ground fog and
                the pool under the demo hull read through, over a denser stage. */}
            {screen === 'attract' && (
                <div className="absolute inset-0 flex flex-col items-center justify-between text-center px-6 pointer-events-none" style={{ paddingTop: '8vh', paddingBottom: '36vh', background: 'linear-gradient(to bottom, rgba(0,0,0,0.66) 0%, rgba(0,0,0,0.48) 40%, rgba(0,0,0,0.24) 60%, rgba(0,0,0,0.06) 76%, rgba(0,0,0,0) 88%)' }}>
                    <h1 className="text-3xl font-black" style={{ color: '#8fd8ff', textShadow: '3px 0 0 #c05dff, -3px 0 0 #39c2ff, 0 10px 24px #000' }}>POLARITY</h1>
                    <div className="flex flex-col items-center gap-1.5">
                        <AttractMessage className="text-cyan-100/80" messages={MESSAGES} />
                        <p className="text-white font-mono font-bold animate-pulse">{PRESS}</p>
                        <span className="block text-xs text-white/50 tracking-widest">{WATCH_ATTRACT_HINT}</span>
                    </div>
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-cyan-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${end.win ? 'text-yellow-300' : 'text-red-400'}`}>{end.win ? 'REACTOR CRACKED' : 'GAME OVER'}</h2>
                    <p className="text-lg mb-4">{end.score} pts{end.win ? ' — both colors drained' : ''}</p>
                    <div className="bg-black/50 border border-cyan-400/40 rounded-lg p-4 w-80 max-w-full text-sm">
                        <div className="flex items-baseline justify-between gap-2 mb-1">
                            <div className="text-cyan-300 font-bold tracking-widest">HALL OF FAME</div>
                            {/* #12551 (gap Polarity#0): every ended run is recorded, so the
                                hall can outgrow BEST 8 — the toggle reads the full list. */}
                            {board().length > 8 && (
                                <button type="button" onClick={(e) => { e.stopPropagation(); setShowAllRuns((v) => !v) }}
                                    className="text-[10px] tracking-widest text-cyan-400/80 hover:text-cyan-200 px-1">
                                    {showAllRuns ? 'BEST 8' : `ALL RUNS ${board().length}`}
                                </button>
                            )}
                        </div>
                        <div className="max-h-44 overflow-y-auto">
                            {(showAllRuns ? board() : board().slice(0, 8)).map((r, i) => (
                                <div key={i} className="flex justify-between gap-2"><span>{i + 1}.</span><span>{r.w ? 'W ' : ''}{r.date}</span><span>{r.score}</span></div>
                            ))}
                        </div>
                    </div>
                    <p className="mt-5 animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'POLARITY')} onResume={handleResume} />}
            {/* #1637 WATCH — the proven pilot works the waves; any input takes over. */}
            {play && watching && (
                <WatchToast className="absolute z-50 top-[calc(11.6rem + var(--sat,0px))]" />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {play && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(8.6rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + var(--rail-w, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default PolarityGame
