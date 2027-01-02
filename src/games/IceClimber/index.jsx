// ICE CLIMBER CO-OP — the arcade shell. Everything is drawn at runtime from
// the pure sim in ./sim.js: the massif is painted cell by cell, the shafts
// you punch are holes in that paint, the condor flaps on a fixed clock, and
// the climbers are two parkas with fists. The renderer's only spatial
// contract is `screen = cell * 16` — no camera — which is exactly the
// transform scripts/iceplay.mjs samples to prove the drawn climber sits
// where the physics says the body is, after every real keystroke.
//
// THE SECOND INPUT PATH is the point of this title: P1 is Arrows+Space (the
// classic pad), P2 is W/A/D+F, and both key sets feed the SAME tick. On a
// phone the existing pad drives P1 and VirtualControls' optional `secondPad`
// drives P2, so the co-op survives a touchscreen.
//
// Layout: 1. proven script (attract demo = the co-op autopilot's own run)
// 2. palette + painter 3. fixed-timestep loop (250ms catch-up cap — the heist
// lesson) 4. input (TWO paths) 5. DEV hook 6. React + HUD.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { MESSAGES, PRESS } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { W, H, CELL, ICE, ROCK, PLAT, EMPTY, SLAB_H, CFG, makeGame, step, stateHash, cloneGame, startBonus, BONUS } from './sim.js'
import { buildLevel, LEVELS } from './levels.js'
import { plan, nextMountain } from './planner.js'
import { isWatchKey, isTakeoverKey, NO_GUIDE, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'

const VIEW_W = W * CELL
const VIEW_H = H * CELL
const SIM_MS = 1000 / 60

// #12901 item 5 — the three vegetables, one painter: the mountain's carrot
// and the field's scatter draw the same shapes at the same scale (the trio is
// #7294 scout r3's: the trailhead carrot, the middle peak's corn — the life —
// the eggplant crown). The bob is the caller's; the shape is law.
function paintVeg(ctx, kind, px, py) {
    if (kind === 'CORN') {
        ctx.fillStyle = '#f2c94c'
        ctx.beginPath(); ctx.ellipse(px, py, 4, 8, 0, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = '#d9a92e'; ctx.lineWidth = 1
        ctx.beginPath()
        for (let i = -1; i <= 1; i++) { ctx.moveTo(px + i * 2.4, py - 6); ctx.lineTo(px + i * 2.4, py + 6) }
        ctx.stroke()
        ctx.strokeStyle = '#54d15a'; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(px - 3, py + 6); ctx.lineTo(px - 6, py + 1); ctx.moveTo(px + 3, py + 6); ctx.lineTo(px + 6, py + 1); ctx.stroke()
    } else if (kind === 'EGGPLANT') {
        ctx.fillStyle = '#7b3fa0'
        ctx.beginPath(); ctx.ellipse(px, py + 2, 5, 7, 0, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#a06cc4'
        ctx.beginPath(); ctx.ellipse(px - 1.6, py, 1.6, 3.4, -0.4, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#54d15a'
        ctx.beginPath(); ctx.moveTo(px - 3, py - 4); ctx.lineTo(px + 3, py - 4); ctx.lineTo(px, py - 7); ctx.closePath(); ctx.fill()
        ctx.strokeStyle = '#3fa04a'; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(px, py - 6); ctx.lineTo(px + 1, py - 10); ctx.stroke()
    } else {
        ctx.fillStyle = '#ff8c1a'
        ctx.beginPath(); ctx.moveTo(px - 4, py - 5); ctx.lineTo(px + 4, py - 5); ctx.lineTo(px, py + 8); ctx.closePath(); ctx.fill()
        ctx.strokeStyle = '#54d15a'; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(px, py - 5); ctx.lineTo(px - 3, py - 11); ctx.moveTo(px, py - 5); ctx.lineTo(px + 3, py - 11); ctx.stroke()
    }
}
// #9556 stage palettes — three mountains, three skies. M1 keeps the blue
// night baseline; CONDOR PASS burns at dusk (violet-rose light, taller dark
// jags); THE STACK chills into aurora teal. The seeded micro-texture (wedge
// lips, mottle, sparkle) is shared — texture reads on any base — but every
// dominant flat fill keys off the stage, and each stage's ridge profile
// (RIDGE_PROFILES below) matches its light.
const STAGES = [
    {   // FIRST FROST — blue night, the baseline
        sky0: '#0a1030', sky1: '#1d2e63', sky2: '#2a3f7d',
        star: '#dfeaff', ridgeFar: '#1a2a55', ridgeNear: '#12204a',
        ice: [[6, [198, 222, 242]], [18, [148, 180, 224]], [29, [106, 138, 192]]],
        rock: '#3a3550', rockCap: '#cfe0ff',
        snow: '#c7d6f0', snowDeep: '#9fb2d9', crest: '#f4f9ff',
        plat: '#c9d7ef', platLip: '#7f9fd0', cutLight: '#eaf6ff',
        moon: '#eef5ff', moonShade: '#c3d2ea',
    },
    {   // CONDOR PASS — dusk violet-rose
        sky0: '#1c0b33', sky1: '#55204f', sky2: '#a34a63',
        star: '#ffe3f0', ridgeFar: '#3d1743', ridgeNear: '#2a0f33',
        ice: [[6, [236, 214, 238]], [18, [198, 158, 206]], [29, [148, 106, 164]]],
        rock: '#45283e', rockCap: '#f0cfe0',
        snow: '#dcc3dd', snowDeep: '#b191b8', crest: '#fdeef8',
        plat: '#dcc8e2', platLip: '#a87fb8', cutLight: '#fbe9f4',
        moon: '#ffe9f0', moonShade: '#e3bccd',
    },
    {   // THE STACK — aurora teal night
        sky0: '#041420', sky1: '#0a3a46', sky2: '#16665f',
        star: '#d8fff2', ridgeFar: '#0e3a3a', ridgeNear: '#092a30',
        ice: [[6, [206, 240, 228]], [18, [142, 202, 190]], [29, [94, 154, 152]]],
        rock: '#2c4a44', rockCap: '#cfeee2',
        snow: '#c0e6d8', snowDeep: '#93bfb2', crest: '#eefcf5',
        plat: '#c4e4d6', platLip: '#6fb8a4', cutLight: '#e6fbf2',
        moon: '#e6fff5', moonShade: '#bfe0d4',
    },
]
// Massif shading: crest (light) -> base (deep), lerped by row. Cell-deterministic.
// #5218 facet bands: vertical tonal columns (~26px) cycled across x, so the
// massif reads as a lit 3D column instead of one flat sheet. Draw-only.


const P1_KEYS = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', Space: 'j' }
const P2_KEYS = { KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', KeyF: 'j' }

let proven = null
const provenRun = () => {
    if (!proven) proven = plan(makeGame(buildLevel(0)))
    return proven
}

// jEdge latches a jump press for one tick: a CDP tap fires keydown+keyup in
// the same inter-frame gap, and an unheld edge would be eaten between two
// sim steps (the metroidplay cadence lesson — the engine must admit the key).
const pad = () => ({ l: false, r: false, u: false, d: false, j: false, jEdge: false })

// #13470 course height: the massif is stacked courses of ice, so every
// STRATA_COURSE rows carries a seam and its own tone — horizontal plate
// language under the diagonal fracture scratches. Deterministic.
const STRATA_COURSE = 4

// #10107 coherent strata noise: value noise on a ~3x4-cell lattice with a
// smoothstep between corners, so the massif carries patches of lighter and
// deeper ice drifting across it — large-scale form under the micro-texture,
// where a per-cell hash alone reads as isotropic snow. Deterministic.
const strata = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y)
    const xf = x - xi, yf = y - yi
    const h = (a, b) => ((a * 73 + b * 151) % 97) / 97
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

const IceGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the solver replays the three mountains
    const watchingRef = useRef(false)
    const [planning, setPlanning] = useState(false) // #1650: one "planning…" frame hides the seat-plan spike
    const planningRef = useRef(false)
    const watchRunRef = useRef(null) // plan(clone of live state) — closed-loop, resumable
    const watchAtRef = useRef(0)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    // #7714: the DOM HUD rides the canvas COLUMN, not the viewport edges. The
    // title is portrait (240x544 view), so on a desktop viewport the canvas is
    // a narrow centered column and viewport-anchored HUD floats on the
    // letterbox bars hundreds of px from the game it describes. applyColumn()
    // re-anchors the HUD row and the watch pills to that column; on phones the
    // column fills the width, so this is a no-op there.
    const hudRowRef = useRef(null)
    const watchWrapRef = useRef(null)
    const attractWrapRef = useRef(null)
    const applyColumn = useCallback(() => {
        const wrap = stageRef.current
        if (!wrap) return
        const r = wrap.getBoundingClientRect()
        if (!r.width || !r.height) return
        // #12842 — the stage reserves the pad band (--vcpad-h) as bottom
        // padding, so the column the HUD rides is the canvas INSIDE that
        // content box, not the viewport-tall box: same sc the fit uses.
        const pad = parseFloat(getComputedStyle(wrap).paddingBottom) || 0
        const sc = Math.min(r.width / VIEW_W, (r.height - pad) / VIEW_H)
        const colW = VIEW_W * sc
        const colL = (r.width - colW) / 2
        const colR = r.width - colL - colW
        const row = hudRowRef.current
        if (row) {
            const left = `calc(${colL}px + 0.75rem + var(--sal, 0px))`
            const width = `calc(${colW}px - 1.5rem - var(--sal, 0px) - var(--sar, 0px))`
            row.style.left = left
            row.style.width = width
            row.style.right = 'auto'
            // #12842 — the pad-band reserve narrowed the column and the chip
            // row wrapped INSIDE its chips (the level chip went two-line at
            // 390x844). Measure the single-line need and let the row keep it,
            // centered on the column, where the column cannot carry it: the
            // column law bends to legibility, never the reverse. The narrow
            // desktop window gets the same mercy (its wrap predates the
            // reserve). Clamped so a very narrow viewport keeps the row on
            // screen instead of centering it into the letterbox clip.
            row.style.width = 'max-content'
            const need = row.offsetWidth
            if (need > colW - 24 && need <= r.width - 8) {
                const centered = colL + (colW - need) / 2
                row.style.width = `${need}px`
                row.style.left = `calc(${centered}px + var(--sal, 0px) - var(--sar, 0px))`
            } else {
                row.style.width = width
            }
        }
        // max() so the chrome rail only pushes the pill in when the rail is
        // WIDER than the column gutter (phone); on desktop the column edge wins
        // and the pill stops short of the climber's floor.
        const right = `calc(max(${colR}px, var(--rail-w, 0px)) + 0.75rem + var(--sar, 0px))`
        if (attractWrapRef.current) { attractWrapRef.current.style.right = right; attractWrapRef.current.style.left = 'auto' }
        // the in-play pill rides the column's TOP-left: watchphonecheck forbids
        // bottom: offsets under 12rem there (the pad band), and top-right would
        // cover the summit shelf + carrot once anchored to the column. Top-left
        // clears the shelf entirely on phones (it starts right of the pill).
        // #9993: on desktop the in-column gutter IS the massif's empty left
        // tip — the pill's right edge lands on the ice corner (measured at
        // 1280×720: pill x colL+12..colL+124, the corner starts at colL+106).
        // When the letterbox gutter can carry the pill, hug it to the column's
        // left edge instead — right edge 8px clear of the column, the pill
        // still rides the column (#7714), the mountain corner stays clear.
        // Phones (colL ≈ 0) keep the in-column gutter: the static left below
        // is the same value applyColumn() writes there, and the edge
        // watchpillcheck's parser reads (#7735).
        if (watchWrapRef.current) {
            const pw = watchWrapRef.current.offsetWidth || 112
            if (colL >= pw + 20) {
                watchWrapRef.current.style.left = `calc(${colL - pw - 8}px + var(--sal, 0px))`
            } else {
                watchWrapRef.current.style.left = `calc(${colL}px + 0.75rem + var(--sal, 0px))`
            }
            watchWrapRef.current.style.right = 'auto'
        }
    }, [])
    const board = () => { try { return JSON.parse(localStorage.getItem('ice.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.iceStage = '1'
        canvas.width = VIEW_W; canvas.height = VIEW_H
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = makeGame(buildLevel(0))
        let contractSeed = 0
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, toast = 0, toastMsg = '', shake = 0
        const k1 = pad(), k2 = pad()
        const evLog = []
        const parts = []
        const lastX = [null, null] // rule 2 (#4660): x last frame, to detect a stride
        const scarfSet = [0, 0] // #11044 rule 2: scarf settle — damped sway once motion ends
        // #4664 bore walls wear their history. A punched cell is EMPTY now but
        // was ICE in the mountain as authored — buildLevel is deterministic, so
        // the renderer can tell a wall the climbers chewed from a face that was
        // always open, without the sim carrying a scrap of render state. Cache
        // keyed by level: every path that rebuilds gs (advance, setup, reset)
        // lands on one of the three authored mountains.
        let auth = { lvl: -1, g: null }
        const authored = (lvl) => { if (auth.lvl !== lvl) auth = { lvl, g: buildLevel(lvl).grid }; return auth.g }
        let starSeed = []
        for (let i = 0; i < 56; i++) starSeed.push([Math.random() * VIEW_W, Math.random() ** 1.4 * VIEW_H * 0.8, Math.random() * 6])
        // #5944: two distant ridge silhouettes on the snow horizon — the massif
        // stood in a void before; now it stands in a landscape. Seeded, flat
        // tones a step darker than the sky behind them, no texture: background,
        // never climbable geometry. #9556: one profile per stage — M1's soft
        // night teeth, M2's taller dusk jag, M3's low rounded aurora domes.
        const ridgeSet = (fs, fm, fh, ns, nm, nh) => {
            const far = [], near = []
            for (let i = 0; i <= 16; i++) {
                const s1 = ((i * fs) % fm) / fm, s2 = ((i * ns) % nm) / nm
                far.push([i * (VIEW_W / 16), VIEW_H - 32 - 24 - fh * s1])
                near.push([i * (VIEW_W / 16), VIEW_H - 32 - 8 - nh * s2])
            }
            return { far, near }
        }
        const RIDGE_PROFILES = [
            ridgeSet(73, 17, 30, 41, 13, 18),  // FIRST FROST — the baseline teeth
            ridgeSet(31, 11, 46, 59, 9, 28),   // CONDOR PASS — taller, sharper dusk jags
            ridgeSet(17, 7, 20, 23, 7, 12),    // THE STACK — low rounded domes
        ]

        const say = (m) => { toastMsg = m; toast = 100 }
        const burst = (cx, cy, n, col) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.2
                parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.4, t: 0, col })
            }
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 200) evLog.splice(0, evLog.length - 200)
            for (const e of evts) {
                if (e.type === 'dig') { audioController.playNoise(0.05, 0.045); burst((e.x + 0.5) * CELL, (e.y + 0.6) * CELL, 4, '#cfeaff') }
                else if (e.type === 'grab') audioController.playTone(300, 0.05, 'square', 0.04)
                else if (e.type === 'jump') audioController.playSweep(320, 560, 0.12, 'square', 0.05)
                else if (e.type === 'land') audioController.playNoise(0.05, 0.04)
                else if (e.type === 'down') { audioController.playSweep(500, 90, 0.4, 'sawtooth', 0.09); audioController.playDeath(); shake = 9; say(e.cause === 'condor' ? 'CLIMBER DOWN!' : e.cause === 'icicle' ? 'CRUNCHED!' : e.cause === 'nitpicker' ? 'NITPICKED!' : 'LOST!') }
                else if (e.type === 'revive') { audioController.playTone(660, 0.1, 'sine', 0.06); audioController.playTone(990, 0.16, 'sine', 0.05); say('REVIVED — STAY TOGETHER') }
                // #9983 the get-up kick answers with a scuff and snow at the
                // feet — the stagger itself is the read; the revive toast owns
                // the moment, so the kick speaks in motion and sound only.
                else if (e.type === 'kick') { audioController.playNoise(0.05, 0.05); audioController.playTone(180, 0.07, 'triangle', 0.05); burst((e.x + 0.5) * CELL, (e.y + 0.8) * CELL, 4, '#cfeaff') }
                // #12901 the bear's shove answers with a low thud and a burst of
                // snow at the carried body — the lean IS the read, so the shove
                // speaks in sound and motion only. No toast: the toasts belong
                // to deaths and prizes, and a shove is neither.
                else if (e.type === 'shove') { audioController.playNoise(0.07, 0.08); audioController.playTone(120, 0.12, 'triangle', 0.07); burst((e.x + 0.5) * CELL, (e.y + 0.8) * CELL, 6, '#cfeaff'); shake = 3 }
                else if (e.type === 'respawn') { audioController.playSweep(300, 640, 0.3, 'triangle', 0.06); say('BACK ON THE FLOOR!') }
                else if (e.type === 'carrot') {
                    audioController.playSweep(620, 1560, 0.45, 'square', 0.09)
                    if (e.veg === 'CORN') { audioController.playTone(880, 0.12, 'square', 0.07); audioController.playTone(1320, 0.16, 'square', 0.06); say('CORN! +1 CLIMBER') }
                    else if (e.veg === 'EGGPLANT') say('EGGPLANT!')
                    else say('CARROT!')
                }
                // #9940 the thief answers: the swoop whistle at the grab, the
                // banked-veg jingle or the theft screech at the landing.
                else if (e.type === 'steal') { audioController.playSweep(1400, 300, 0.5, 'sawtooth', 0.06); say('THIEF INBOUND — MOVE!') }
                // #12901 the nitpicker answers at the apex: a rising chirp as
                // the climb ends and the dive commits — the clock speaks before
                // the clock bites. In phase on CONDOR PASS the pair cries on
                // the same tick; the layering IS the formation.
                else if (e.type === 'nitpick') { audioController.playSweep(1500, 2350, 0.09, 'square', 0.05) }
                else if (e.type === 'vegSaved') { audioController.playTone(660, 0.09, 'square', 0.07); audioController.playTone(880, 0.14, 'square', 0.06); say('VEGETABLE BANKED! +1000') }
                else if (e.type === 'vegStolen') { audioController.playSweep(900, 180, 0.35, 'sawtooth', 0.08); say('STOLEN!') }
                // #9556 the hammer answers: a grab jingle, the swing's thock
                // with ice chips at the popped cell, the drop, the fade.
                else if (e.type === 'hammer') { audioController.playTone(440, 0.07, 'square', 0.07); audioController.playTone(660, 0.12, 'square', 0.06); say('HAMMER!'); burst((e.x + 0.5) * CELL, (e.y - 0.5) * CELL, 6, '#ffdc78') }
                else if (e.type === 'swing') {
                    audioController.playNoise(0.05, 0.07)
                    if (e.broke > 0) burst((e.x + 0.5) * CELL, (e.y - 2.2) * CELL, 5, '#cfeaff')
                }
                else if (e.type === 'stun') { audioController.playTone(220, 0.09, 'triangle', 0.05); burst((e.x + 0.5) * CELL, (e.y - 0.9) * CELL, 4, '#ffe97a') }
                else if (e.type === 'hammerLost') { audioController.playSweep(400, 120, 0.3, 'sawtooth', 0.06); say('HAMMER DROPPED!') }
                else if (e.type === 'hammerOut') audioController.playSweep(500, 200, 0.2, 'triangle', 0.04)
                // #3151 the verbs answer: chips while boring, a grunt into the
                // wall, a crouch/drop/dive under DOWN — all synthesized.
                else if (e.type === 'punchTick') { audioController.playNoise(0.03, 0.04); burst((e.x + 0.5) * CELL, (e.y + 0.5) * CELL, 3, '#cfeaff') }
                else if (e.type === 'push') { audioController.playTone(150, 0.05, 'triangle', 0.035); burst((e.x + 0.5) * CELL, (e.y + 0.8) * CELL, 2, '#9fb8d8') }
                else if (e.type === 'crouch') { audioController.playTone(196, 0.06, 'triangle', 0.045); burst((e.x + 0.5) * CELL, (e.y + 0.85) * CELL, 3, '#c8d8ee') }
                else if (e.type === 'drop') { audioController.playSweep(420, 150, 0.14, 'square', 0.05); burst((e.x + 0.5) * CELL, (e.y + 0.5) * CELL, 3, '#c8d8ee') }
                else if (e.type === 'dive') audioController.playSweep(620, 220, 0.16, 'sawtooth', 0.045)
                // #12901 the ceiling answers: a creak while the spike shakes
                // loose, a crack at the release, a shatter when the floor (or
                // a body) takes it — the tell is audible before it is visible,
                // and the fall never lands in silence.
                else if (e.type === 'icicleTell') { audioController.playSweep(340, 170, 0.35, 'triangle', 0.05); burst((e.x + 0.5) * CELL, (e.y + 0.3) * CELL, 3, '#eaf6ff') }
                else if (e.type === 'icicleCrack') { audioController.playNoise(0.04, 0.09); audioController.playTone(1150, 0.05, 'square', 0.045) }
                else if (e.type === 'icicleBreak') { audioController.playNoise(0.09, 0.12); burst((e.x + 0.5) * CELL, e.y * CELL, 9, '#cfeaff'); shake = 4 }
                // #12842 the summit blizzard announces itself before it lands:
                // a rising howl under a wind shove, the screen text, and the
                // gust itself crossing the frame the way the streaks lean —
                // the red chip alone was too quiet for the mountain's most
                // dangerous minute.
                else if (e.type === 'blizzard') {
                    audioController.playSweep(150, 620, 0.8, 'sawtooth', 0.08)
                    audioController.playNoise(1.1, 0.10)
                    audioController.playTone(82, 0.6, 'triangle', 0.07, 0.15)
                    shake = 8
                    say('SUMMIT BLIZZARD INBOUND!')
                    for (let i = 0; i < 24; i++) {
                        parts.push({ x: -10 - Math.random() * 30, y: Math.random() * H, vx: 5 + Math.random() * 7, vy: (Math.random() - 0.5) * 1.2, t: 0, col: '#eaf6ff' })
                    }
                }
                // #12901 item 5 — the field answers: the fanfare at the drop,
                // the pop at each vegetable (the first CORN's jingle is the
                // life), the claw's big moment, the fall-out's whistle — no
                // life spent, and the toast says so — and the last ten
                // seconds' double tick.
                else if (e.type === 'bonusStart') {
                    audioController.playSweep(392, 784, 0.35, 'square', 0.08)
                    audioController.playTone(587, 0.12, 'square', 0.06)
                    audioController.playTone(784, 0.18, 'square', 0.06)
                    say('BONUS STAGE — TAKE THE FIELD!')
                    burst(VIEW_W / 2, VIEW_H / 2, 14, '#cfeaff')
                }
                else if (e.type === 'bonusVeg') {
                    audioController.playTone(660, 0.06, 'square', 0.07)
                    burst((e.x + 0.5) * CELL, (e.y + 0.5) * CELL, 5, '#ffe97a')
                    if (e.life) {
                        audioController.playTone(880, 0.12, 'square', 0.07)
                        audioController.playTone(1320, 0.16, 'square', 0.06)
                        say('CORN! +1 CLIMBER')
                    } else say(`${e.veg}! +${e.pts}`)
                }
                else if (e.type === 'bonusClaw') {
                    audioController.playSweep(300, 1800, 0.5, 'square', 0.09)
                    audioController.playNoise(0.08, 0.06)
                    shake = 7
                    burst(e.x * CELL, e.y * CELL, 16, '#ffcf3f')
                    say(`CLAW GRAB! +${e.pts}`)
                }
                else if (e.type === 'bonusOut') {
                    audioController.playSweep(700, 120, 0.5, 'sawtooth', 0.07)
                    say('DOWN THE HOLE! NO LIFE LOST')
                }
                else if (e.type === 'bonusWarn') {
                    audioController.playTone(980, 0.07, 'square', 0.05)
                    audioController.playTone(980, 0.07, 'square', 0.05)
                    say('TEN SECONDS!')
                }
                else if (e.type === 'bonusEnd') {
                    // the claw's moment already spoke (bonusClaw); the quiet
                    // ends — the clock, the field closing — get their own note
                    if (e.way !== 'claw') {
                        audioController.playSweep(500, 240, 0.3, 'triangle', 0.05)
                        say(e.way === 'time' ? 'TIME!' : 'THE FIELD CLOSES!')
                    }
                }
            }
        }

        const finish = (win, cause) => {
            const sc = gs.score
            setEnd({ win, score: sc, cause })
            if (win) localStorage.setItem('ice.board', JSON.stringify([...board(), { score: sc, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            setMode('over')
        }

        const advance = () => {
            gs.score += 500
            nextMountain(gs)
            if (gs.end === 'win') { finish(true); return true }
            if (gs.end === 'dead') { finish(false); return true }
            return false
        }

        const doSim = (inputs) => {
            step(gs, inputs)
            // #12901 item 5 — the field is inserted at the clear gate, LIVE
            // play only. The watch replay shares this path but its script/
            // advanceAt contract is pinned by watchcheck and the planner never
            // sees the bonus; the attract demo never reaches doSim at all
            // (tickDemo drives step directly). The insertion sits between step
            // and handleEvents so the bonusStart event is consumed in the same
            // pass — and startBonus nulls end, so the clear gate below skips.
            if (!watchingRef.current && gs.end === 'clear' && !gs.bonusPlayed[gs.level]) startBonus(gs)
            handleEvents(gs.events)
            if (gs.end === 'clear') { if (advance()) return }
            // #9940: the clock reads its own cause onto the headstone — the
            // blizzard closed the pass, not a fall.
            if (gs.end === 'dead') { finish(false, gs.events.find(e => e.type === 'over')?.cause) }
        }

        const tickDemo = () => {
            const run = provenRun()
            if (demoAt >= run.script.length) {
                if (demoAt >= run.script.length + 140) { gs = makeGame(buildLevel(0)); demoAt = 0 }
                demoAt++
                return
            }
            const at = new Set(run.advanceAt)
            if (at.has(demoAt)) advance()
            const ins = run.script[demoAt++]
            step(gs, ins)
            handleEvents(gs.events)
            if (gs.end === 'dead') { gs = makeGame(buildLevel(0)); demoAt = 0 }
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            // #1637 WATCH: the solver plans the three mountains from the LIVE
            // dwarf state (its macros are closed-loop — icecheck's own PROGNOSIS
            // path) and replays the result tick-for-tick. It runs BOTH climbers:
            // the carrot stack needs a pair, and the witness proves the pair.
            if (watchingRef.current) {
                const r = watchRunRef.current
                if (r && watchAtRef.current < r.script.length) doSim(r.script[watchAtRef.current++])
                else { watchingRef.current = false; setWatching(false) }
                k1.jEdge = false; k2.jEdge = false
                return
            }
            doSim({ a: { l: k1.l, r: k1.r, u: k1.u, d: k1.d, j: k1.jEdge ? 1 : 0 }, b: { l: k2.l, r: k2.r, u: k2.u, d: k2.d, j: k2.jEdge ? 1 : 0 } })
            k1.jEdge = false; k2.jEdge = false
        }

        // ------------------------------------------------------------- painter ----
        const paint = () => {
            const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0
            const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0
            if (shake > 0) shake *= 0.86; if (shake < 0.4) shake = 0
            // #9556: every dominant flat fill keys off the stage palette —
            // gs.level is a `let` rebinding on stage change, so PAL follows.
            const PAL = STAGES[gs.level] || STAGES[0]
            const g = ctx.createLinearGradient(0, 0, 0, VIEW_H)
            g.addColorStop(0, PAL.sky0); g.addColorStop(0.55, PAL.sky1); g.addColorStop(1, PAL.sky2)
            ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H)
            for (const [x, y, ph] of starSeed) {
                ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(gs.tick / 40 + ph))
                ctx.fillStyle = PAL.star; ctx.fillRect(x, y, 1.6, 1.6)
            }
            ctx.globalAlpha = 1
            // #11988: the light the strata noise, shade wedges and flank tint
            // obey finally has a source on screen — the look page's moon, upper
            // left. Flat disc, three seeded maria in the stage's own shade tone,
            // and a soft halo in the moon's hue fading to nothing. A sky object
            // like the stars: drawn before the shake translate, so it rides the
            // sky, not the camera.
            const MX = 30, MY = 27, MR = 10
            const halo = ctx.createRadialGradient(MX, MY, MR * 0.5, MX, MY, MR * 3.4)
            halo.addColorStop(0, PAL.moon + '26')
            halo.addColorStop(1, PAL.moon + '00')
            ctx.fillStyle = halo
            ctx.fillRect(MX - MR * 3.4, MY - MR * 3.4, MR * 6.8, MR * 6.8)
            ctx.fillStyle = PAL.moon
            ctx.beginPath(); ctx.arc(MX, MY, MR, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = PAL.moonShade
            for (const [ox, oy, orr] of [[-0.32, -0.22, 0.3], [0.28, 0.34, 0.22], [0.42, -0.4, 0.15]]) {
                ctx.beginPath(); ctx.arc(MX + ox * MR, MY + oy * MR, orr * MR, 0, Math.PI * 2); ctx.fill()
            }
            ctx.save(); ctx.translate(sx, sy)
            const ridge = (pts, col) => {
                ctx.fillStyle = col
                ctx.beginPath(); ctx.moveTo(0, VIEW_H)
                for (const [rx, ry] of pts) ctx.lineTo(rx, ry)
                ctx.lineTo(VIEW_W, VIEW_H); ctx.closePath(); ctx.fill()
            }
            const rs = RIDGE_PROFILES[gs.level] || RIDGE_PROFILES[0]
            ridge(rs.far, PAL.ridgeFar); ridge(rs.near, PAL.ridgeNear)
            for (let y = 0; y < H; y++) {
                for (let x = 0; x < W; x++) {
                    const t = gs.grid[y * W + x]
                    const px = x * CELL, py = y * CELL
                    if (t === EMPTY) {
                        // #12901 item 5 — the field: open sky above the snow,
                        // and the holes read as abyss. The mountain's cut-mark
                        // and overhang logic never runs here — the field was
                        // never chewed, it wears no chewing marks.
                        if (gs.bonus) {
                            if (y >= H - 2) {
                                const deep = y > H - 2
                                ctx.fillStyle = deep ? '#020409' : '#0a0f22'
                                ctx.fillRect(px, py, CELL, CELL)
                                if (!deep) {
                                    // the snow's lip over the throat — one cool line
                                    ctx.fillStyle = 'rgba(158,200,250,0.28)'
                                    ctx.fillRect(px, py, CELL, 2)
                                }
                            }
                            continue
                        }
                        // #4664 fresh-cut marks: cells this run punched get a
                        // brighter scored face + chip facets on every ice side,
                        // so the shaft reads as chewed ice, not open sky. Same
                        // hash family as the crystal flecks — deterministic, and
                        // natural massif faces (authored EMPTY) wear no marks.
                        const au = authored(gs.level)
                        if (au[y * W + x] === ICE) {
                            const cs = ((x * 73 + y * 41) % 97) / 97
                            const L = x > 0 && gs.grid[y * W + x - 1] === ICE
                            const R = x + 1 < W && gs.grid[y * W + x + 1] === ICE
                            const U = y > 0 && gs.grid[(y - 1) * W + x] === ICE
                            const D = y + 1 < H && gs.grid[(y + 1) * W + x] === ICE
                            ctx.fillStyle = 'rgba(158,200,250,0.5)'
                            if (L) ctx.fillRect(px, py, 2, CELL)
                            if (R) ctx.fillRect(px + CELL - 2, py, 2, CELL)
                            if (U) ctx.fillRect(px + 2, py, CELL - 4, 2)
                            if (D) ctx.fillRect(px + 2, py + CELL - 2, CELL - 4, 2)
                            const n1 = 3 + Math.floor(cs * 6), n2 = 8 + Math.floor(cs * 7)
                            ctx.fillStyle = 'rgba(214,236,255,0.8)'
                            if (L) { ctx.fillRect(px + 2, py + n1, 2, 1); ctx.fillRect(px + 2, py + n2, 1, 2) }
                            if (R) { ctx.fillRect(px + CELL - 4, py + n2, 2, 1); ctx.fillRect(px + CELL - 3, py + n1, 1, 2) }
                            if (U) { ctx.fillRect(px + n1, py + 2, 1, 2); ctx.fillRect(px + n2, py + 2, 2, 1) }
                            if (D) { ctx.fillRect(px + n2, py + CELL - 4, 2, 1); ctx.fillRect(px + n1, py + CELL - 3, 1, 2) }
                        } else if (y > 0 && gs.grid[(y - 1) * W + x] === ICE) {
                            // #8692: the air corridor under the massif read as open
                            // sky — stars and the far ridge showed through the passage
                            // the climbers walk, so the mountain floated over a void.
                            // The roofed stretch now wears its own dark: an overhang
                            // shadow over the background, a faint cool lip on the ice
                            // edge above, and a seeded icicle drip from the ceiling.
                            // Authored passage only — punched shaft cells keep their
                            // cut marks, and the open flanks stay moonlit ground.
                            ctx.fillStyle = "rgba(7,11,32,0.52)"
                            ctx.fillRect(px, py, CELL, CELL)
                            ctx.fillStyle = "rgba(158,200,250,0.30)"
                            ctx.fillRect(px, py, CELL, 2)
                            const cs2 = ((x * 31 + y * 17) % 53) / 53
                            const dl = 3 + Math.floor(cs2 * 4)
                            const dx2 = 3 + Math.floor(cs2 * (CELL - 8))
                            ctx.fillStyle = "rgba(190,215,250,0.45)"
                            ctx.fillRect(px + dx2, py + 2, 2, dl)
                            ctx.fillStyle = "rgba(234,246,255,0.6)"
                            ctx.fillRect(px + dx2, py + 2 + dl, 2, 1)
                        } else {
                            // #8703: the open flank met the shadowed passage with
                            // no beat — the overhang's dark band simply ended
                            // against moonlit sky at the massif's shoulder. The
                            // passage's own cool lip now continues out past the
                            // mouth as a single rim on the flank cells at passage
                            // height, fading into open sky over one cell: one cool
                            // line that ends where the shadow ends, so the
                            // overhang's edge reads before a climber walks under it.
                            const lip = (nx) => nx >= 0 && nx < W && au[y * W + nx] !== ICE && gs.grid[(y - 1) * W + nx] === ICE
                            const d = (lip(x - 1) || lip(x + 1)) ? 0 : (lip(x - 2) || lip(x + 2)) ? 1 : -1
                            if (d >= 0) {
                                ctx.fillStyle = d === 0 ? 'rgba(158,200,250,0.34)' : 'rgba(158,200,250,0.16)'
                                ctx.fillRect(px, py, CELL, 2)
                            }
                        }
                        continue
                    }
                    if (t === ICE) {
                        // Crest light, deeper toward the base — the massif is a
                        // mountain, not a sheet. Piecewise-lerp the tint by
                        // altitude so the shade falls off smoothly.
                        let _a = PAL.ice[0], _b = PAL.ice[PAL.ice.length - 1]
                        for (let _i = 0; _i < PAL.ice.length - 1; _i++) {
                            if (y >= PAL.ice[_i][0] && y <= PAL.ice[_i + 1][0]) { _a = PAL.ice[_i]; _b = PAL.ice[_i + 1]; break }
                        }
                        const _t = (y - _a[0]) / Math.max(1, _b[0] - _a[0])
                        const seed = ((x * 73 + y * 41) % 97) / 97
                        // #5574 replaced the 26 px FACET banding with per-cell
                        // jitter because the band multiplier printed hard vertical
                        // seams; #10107 keeps the no-seams lesson but gives the
                        // jitter a body: coherent strata noise (patches of lighter
                        // and deeper ice on a ~3x4-cell lattice) under the moon
                        // light the silhouette rims already wear — left faces lit,
                        // right faces fall into shade, so the column reads as a
                        // mass with a light direction, not a quilt of equal snow.
                        const fm = (0.9 + strata(x / 3, y / 4) * 0.16) * (1.06 - 0.14 * (x / (W - 1)))
                        // #13470 per-course tone: every STRATA_COURSE-row plate
                        // carries its own ice, so the courses read one by one
                        // instead of blending into a single sheet.
                        const cf = 0.94 + (((y / STRATA_COURSE) | 0) * 37 + 11) % 23 / 23 * 0.12
                        const _r = Math.min(255, Math.round((_a[1][0] + (_b[1][0] - _a[1][0]) * _t) * fm * cf))
                        const _g = Math.min(255, Math.round((_a[1][1] + (_b[1][1] - _a[1][1]) * _t) * fm * cf))
                        const _bl = Math.min(255, Math.round((_a[1][2] + (_b[1][2] - _a[1][2]) * _t) * fm * cf))
                        ctx.fillStyle = `rgb(${_r},${_g},${_bl})`
                        ctx.fillRect(px, py, CELL, CELL)
                        // #13470 course seam: a dark groove with a lit lower lip
                        // on every course boundary — the stacked-ice read the
                        // diagonal fractures alone never gave. Same dark/lit pair
                        // the frost streaks wear, but horizontal and on the
                        // course lattice, so the plate language leads.
                        if (y % STRATA_COURSE === 0) {
                            ctx.fillStyle = 'rgba(28,48,104,0.34)'
                            ctx.fillRect(px, py, CELL, 2)
                            ctx.fillStyle = 'rgba(234,246,255,0.30)'
                            ctx.fillRect(px, py + 2, CELL, 1)
                        }
                        // #5574 interior depth: a block sealed by ice on all four
                        // sides sits in the column's core and falls a step darker;
                        // exposed faces stay bright, so the massif gains volume
                        // instead of reading as one flat sheet.
                        if (x > 0 && gs.grid[y * W + x - 1] === ICE && x + 1 < W && gs.grid[y * W + x + 1] === ICE &&
                            y > 0 && gs.grid[(y - 1) * W + x] === ICE && y + 1 < H && gs.grid[(y + 1) * W + x] === ICE) {
                            ctx.fillStyle = 'rgba(14,24,60,0.3)'
                            ctx.fillRect(px, py, CELL, CELL)
                        }
                        // #5574 fracture planes: every block is one frozen slab
                        // split corner-to-corner by a seeded diagonal — the wedge
                        // on one side of the split falls into shade while the lit
                        // side keeps a thin plane edge. Neighbouring slabs read as
                        // broken ice, not one sheet. Deterministic, era palette.
                        const s2 = ((x * 31 + y * 57) % 89) / 89
                        if (s2 < 0.72) {
                            // the wedge carries the slab language now, so most
                            // blocks fracture; the missing 28% keeps the field
                            // from reading as a quilt of equal wedges
                            const fw = 5 + Math.floor(s2 * 18)
                            // #10107: the shade wedge falls on the corners the
                            // moon cannot reach — mostly the bottom-right shadow
                            // side, a few on the left shoulder, almost never the
                            // lit top-left. One hatch direction reads as light;
                            // four random corners read as noise.
                            const s3 = ((x * 17 + y * 11) % 61) / 61
                            const fq = s3 < 0.5 ? 2 : s3 < 0.78 ? 3 : s3 < 0.93 ? 1 : 0
                            // the shade deepens toward the shadowed flank
                            ctx.fillStyle = `rgba(28,48,104,${(0.22 + 0.18 * (x / (W - 1))).toFixed(3)})`
                            ctx.beginPath()
                            if (fq === 0) { ctx.moveTo(px, py); ctx.lineTo(px + fw, py); ctx.lineTo(px, py + fw) }
                            else if (fq === 1) { ctx.moveTo(px + CELL, py); ctx.lineTo(px + CELL - fw, py); ctx.lineTo(px + CELL, py + fw) }
                            else if (fq === 2) { ctx.moveTo(px + CELL, py + CELL); ctx.lineTo(px + CELL - fw, py + CELL); ctx.lineTo(px + CELL, py + CELL - fw) }
                            else { ctx.moveTo(px, py + CELL); ctx.lineTo(px + fw, py + CELL); ctx.lineTo(px, py + CELL - fw) }
                            ctx.closePath(); ctx.fill()
                            // the split's lit lip — a whisper of moonlight on the
                            // plane; dimmed in #13470 so the course seams lead
                            ctx.strokeStyle = 'rgba(234,246,255,0.30)'
                            ctx.lineWidth = 1
                            ctx.beginPath()
                            if (fq === 0) { ctx.moveTo(px + fw, py); ctx.lineTo(px, py + fw) }
                            else if (fq === 1) { ctx.moveTo(px + CELL - fw, py); ctx.lineTo(px + CELL, py + fw) }
                            else if (fq === 2) { ctx.moveTo(px + CELL - fw, py + CELL); ctx.lineTo(px + CELL, py + CELL - fw) }
                            else { ctx.moveTo(px + fw, py + CELL); ctx.lineTo(px, py + CELL - fw) }
                            ctx.stroke()
                        }
                        if (seed < 0.35) {
                            // #5218 checker mottle — the NES ice read: a 2x2
                            // checker of a deeper tone over part of the cell,
                            // texture instead of flat fill. Deterministic.
                            ctx.fillStyle = 'rgba(52,84,150,0.09)'
                            const ox = (Math.floor(seed * 4) % 2) * 2
                            for (let dy = 0; dy < CELL; dy += 4)
                                for (let dx = ox + (dy % 8 ? 2 : 0); dx < CELL; dx += 4) ctx.fillRect(px + dx, py + dy, 2, 2)
                        }
                        if (seed < 0.3) {
                            // crystal flecks — offsets vary by cell so it's not wallpaper
                            const sx = Math.floor(seed * 8) + 2, sy = Math.floor(seed * 9) + 3
                            ctx.fillStyle = 'rgba(255,255,255,0.28)'
                            ctx.fillRect(px + sx, py + sy, 2, 2); ctx.fillRect(px + CELL - sx - 2, py + CELL - sy - 2, 2, 2)
                        }
                        if (seed > 0.85) {
                            // an isolated frost streak, wide cells only — #5218
                            // dark groove with a lit lower lip so strata read
                            ctx.fillStyle = 'rgba(40,70,140,0.30)'
                            const vy = Math.floor(seed * 3) + 8
                            ctx.fillRect(px + 4, py + vy, CELL - 8, 1)
                            ctx.fillStyle = 'rgba(234,246,255,0.45)'
                            ctx.fillRect(px + 4, py + vy + 1, CELL - 8, 1)
                        }
                        if (seed > 0.93) {
                            // #5218 glint: a few cells catch the moonlight and
                            // twinkle on a tick phase — the ice is alive
                            ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(gs.tick / 22 + seed * 50))
                            ctx.fillStyle = '#ffffff'
                            ctx.fillRect(px + 3 + Math.floor(seed * 40) % 9, py + 3 + Math.floor(seed * 60) % 9, 2, 2)
                            ctx.globalAlpha = 1
                        }
                        if (x > 0 && gs.grid[y * W + x - 1] === EMPTY) {
                            // #5218 flank outlines: lit inner lip + shadowed
                            // rim where the column meets sky, so the massif has
                            // a silhouette instead of melting into the night
                            ctx.fillStyle = 'rgba(234,246,255,0.6)'
                            ctx.fillRect(px, py, 1, CELL)
                            ctx.fillStyle = 'rgba(16,26,60,0.35)'
                            ctx.fillRect(px + 1, py, 2, CELL)
                        }
                        if (x + 1 < W && gs.grid[y * W + x + 1] === EMPTY) {
                            ctx.fillStyle = 'rgba(16,26,60,0.45)'
                            ctx.fillRect(px + CELL - 2, py, 2, CELL)
                        }
                        if (y > 0 && gs.grid[(y - 1) * W + x] === EMPTY) {
                            ctx.fillStyle = PAL.cutLight; ctx.fillRect(px, py, CELL, 3)
                            if (seed > 0.55) {
                                // #5218 icicle drip under the crest rim — the
                                // snowline is jagged, not a straight rule
                                ctx.fillRect(px + 2 + Math.floor(seed * 30) % 11, py + 3, 2, 2 + Math.floor(seed * 20) % 3)
                            }
                        }
                        // base shadow at the seam where the massif meets the floor
                        if (y + 1 < H && gs.grid[(y + 1) * W + x] !== ICE) { ctx.fillStyle = 'rgba(20,32,72,0.40)'; ctx.fillRect(px, py + CELL - 3, CELL, 3) }
                    } else if (t === ROCK) {
                        if (y >= H - 2) {
                            // #5944 snowfield: the floor is the one surface every
                            // climb starts and ends on. Packed snow with a jagged
                            // drift crest per column, grain and a moon sparkle —
                            // texture, not the flat rule + void it was.
                            ctx.fillStyle = y === H - 2 ? PAL.snow : PAL.snowDeep
                            ctx.fillRect(px, py, CELL, CELL)
                            if (y === H - 2) {
                                // #10111: the shelf's drift language at ground
                                // scale. The crest is no longer one flat rule:
                                // two seeded half-column steps (3-7px of
                                // moon-white, shade line stepping with it) so
                                // the band reads as drifted snow under the
                                // walkers' feet, packed grain sits at two
                                // depths, and the moon sparkle keeps its tick
                                // phase. Draw-only.
                                const g1 = (x * 29) % 3
                                const g2 = (g1 + 1) % 3
                                ctx.fillStyle = PAL.crest
                                ctx.fillRect(px, py, 8, 3 + 2 * g1)
                                ctx.fillRect(px + 8, py, 8, 3 + 2 * g2)
                                ctx.fillStyle = 'rgba(96,116,178,0.4)'
                                ctx.fillRect(px, py + 3 + 2 * g1, 8, 1)
                                ctx.fillRect(px + 8, py + 3 + 2 * g2, 8, 1)
                                ctx.fillStyle = 'rgba(126,146,204,0.5)'
                                ctx.fillRect(px + 2 + (x * 7) % 9, py + 9, 2, 2)
                                if ((x * 13) % 3 === 0) ctx.fillRect(px + 10 - (x * 5) % 6, py + 9, 2, 2)
                                ctx.fillRect(px + 4 + (x * 11) % 7, py + 13, 3, 1)
                                if ((x * 53) % 17 < 3) {
                                    // moon sparkle on a tick phase — the snow lives
                                    ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(gs.tick / 20 + x))
                                    ctx.fillStyle = '#ffffff'
                                    ctx.fillRect(px + 3 + (x * 11) % 10, py + 5 + (x * 3) % 6, 2, 2)
                                    ctx.globalAlpha = 1
                                }
                            } else {
                                ctx.fillStyle = 'rgba(70,90,150,0.45)'
                                ctx.fillRect(px + 1 + (x * 7) % 10, py + 4, 3, 2)
                                ctx.fillRect(px + 6 + (x * 3) % 7, py + 10, 2, 2)
                            }
                        } else {
                            ctx.fillStyle = PAL.rock; ctx.fillRect(px, py, CELL, CELL)
                            if (y > 0 && gs.grid[(y - 1) * W + x] !== ROCK) { ctx.fillStyle = PAL.rockCap; ctx.fillRect(px, py, CELL, 3) }
                            ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(px + 4, py + 6, 4, 3); ctx.fillRect(px + 10, py + 11, 3, 3)
                        }
                    } else if (t === PLAT) {
                        // #8698: the shelf is the GOAL — the flattest surface on
                        // the frame was two flat bands while the snowfield floor
                        // (#5944) wore a jagged drift crest + grain + sparkle.
                        // The shelf now speaks that language: a jagged drift
                        // crest per column (3-7px of moon-white over the packed
                        // body, with its shade line stepping per column), a grain
                        // band, a moon sparkle on a tick phase, and a shaded ice
                        // underside with a seeded drip — protruding snow, not a
                        // floating rule. Draw-only.
                        const g1 = (x * 29) % 3
                        ctx.fillStyle = PAL.plat
                        ctx.fillRect(px, py, CELL, 10)
                        ctx.fillStyle = PAL.crest
                        ctx.fillRect(px, py, CELL, 3 + 2 * g1)
                        ctx.fillStyle = 'rgba(96,116,178,0.4)'
                        ctx.fillRect(px, py + 3 + 2 * g1, CELL, 1)
                        ctx.fillStyle = 'rgba(126,146,204,0.5)'
                        ctx.fillRect(px + 2 + (x * 7) % 9, py + 8, 2, 2)
                        if ((x * 13) % 3 === 0) ctx.fillRect(px + 10 - (x * 5) % 6, py + 8, 2, 2)
                        if ((x * 53) % 17 < 3) {
                            // moon sparkle on a tick phase — the shelf snow lives
                            ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(gs.tick / 20 + x))
                            ctx.fillStyle = '#ffffff'
                            ctx.fillRect(px + 3 + (x * 11) % 10, py + 2, 2, 2)
                            ctx.globalAlpha = 1
                        }
                        ctx.fillStyle = PAL.platLip
                        ctx.fillRect(px, py + 10, CELL, 3)
                        ctx.fillStyle = 'rgba(20,32,72,0.4)'
                        ctx.fillRect(px, py + 13, CELL, 1)
                        const d1 = (x * 31) % 5
                        if (d1 < 2) {
                            // seeded icicle drip off the ledge lip
                            ctx.fillStyle = 'rgba(190,215,250,0.5)'
                            ctx.fillRect(px + 3 + d1 * 5, py + 14, 2, 1 + d1)
                        }
                    }
                }
            }
            // the condor's vegetable — three kinds rotate with the peak
            // (#7294 scout r3): the trailhead carrot, the middle peak's corn
            // (the life), the eggplant crown. Same bob, same scale, own shape.
            if (gs.carrot && !gs.carrotTaken) {
                const [cx, cy] = gs.carrot
                paintVeg(ctx, gs.veg, cx * CELL + 8, cy * CELL + 8 + Math.sin(gs.tick / 18) * 1.5)
            }
            // #12901 item 5 — the field's scatter: the peak's own vegetable,
            // taken for the taking. Same shapes, same bob; a taken vegetable
            // is gone — the sim owns the tally, the painter owns the pixels.
            if (gs.bonus) {
                for (const v of gs.bonus.veg) {
                    if (v.taken) continue
                    paintVeg(ctx, gs.veg, v.x * CELL + 8, v.y * CELL + 8 + Math.sin(gs.tick / 18) * 1.5)
                }
            }
            // the hammer post (#9556, readability #12836): the power-up waits
            // at the trailhead. The scout's read at play scale: a small pale
            // slab on a stick reads as scenery next to a walking body — no
            // edge, no motion, a halo too faint to see. It now reads as a
            // PICKUP: an ink-edged mallet raised clear of the snow band (steel
            // head, moon rim on top, wood handle), a warm halo pulse, and a
            // moon-glint racing across the head on a tick phase — the snow's
            // own sparkle language, pointed at one object. A climber inside the
            // approach band makes the glint race and the halo lean bright: the
            // post answers the body, so the grab zone teaches itself. Draw-only
            // — sim.js's grab law, fence and difficulty are untouched.
            if (CFG.hammer && gs.hammer && !gs.hammerTaken) {
                const [hx, hy] = gs.hammer
                const px = hx * CELL + 8, base = (hy + 1) * CELL
                let near = 0
                for (const c of gs.climbers) if (!c.down && Math.abs(c.x - (hx + 0.5)) < 3) near = 1
                const glow = 0.5 + 0.5 * Math.sin(gs.tick / 14)
                const halo = (near ? 0.30 : 0.18) * (0.75 + 0.25 * glow)
                const hg = ctx.createRadialGradient(px, base - 15, 2, px, base - 15, 16)
                hg.addColorStop(0, `rgba(255,220,120,${halo.toFixed(3)})`)
                hg.addColorStop(1, 'rgba(255,220,120,0)')
                ctx.fillStyle = hg
                ctx.fillRect(px - 16, base - 31, 32, 32)
                ctx.fillStyle = '#2a1d16'; ctx.fillRect(px - 2.5, base - 21, 5, 21)  // handle ink
                ctx.fillStyle = '#8a5a2e'; ctx.fillRect(px - 1.5, base - 20, 3, 20)  // handle wood
                ctx.fillStyle = '#2a2330'; ctx.fillRect(px - 8, base - 29, 16, 9)    // head ink
                ctx.fillStyle = '#8fa3cc'; ctx.fillRect(px - 7, base - 28, 14, 7)    // steel
                ctx.fillStyle = '#c3d3f2'; ctx.fillRect(px - 7, base - 28, 14, 2)    // moon rim
                ctx.fillStyle = '#5a6b94'; ctx.fillRect(px - 7, base - 22, 14, 1)    // under shade
                ctx.fillStyle = '#6a7ba6'                                            // strike faces
                ctx.fillRect(px - 6, base - 26, 1, 4); ctx.fillRect(px + 5, base - 26, 1, 4)
                const period = near ? 20 : 44
                const gp = (gs.tick % period) / period
                const gx = px - 6 + gp * 12
                ctx.globalAlpha = near ? 0.95 : 0.65
                ctx.fillStyle = '#ffffff'
                ctx.fillRect(gx, base - 26, 2, 2)
                ctx.fillRect(gx - 1, base - 24, 4, 1)
                ctx.globalAlpha = 1
                ctx.fillStyle = PAL.crest                                            // kicked snow
                ctx.fillRect(px - 4, base - 2, 8, 2)
                ctx.fillRect(px - 6, base - 1, 12, 1)
            }
            // falling icicles (#12901): the corridor ceiling answers. Hang is
            // inert scenery — an ink-edged spike with the snow's own glint
            // racing down it (the hammer post's language, pointed at one
            // object); the shake is the tell — the bear's jitter idiom plus
            // glitter falling off the tip; the fall is committed — streaks
            // above the spike the way the bear's sweep leans into its lane.
            // Same moonlit-rim-over-ink family as every hazard here, and the
            // same rule: a hazard reads as a hazard at a glance.
            if (CFG.icicle) {
                for (const ic of gs.icicles) {
                    if (ic.state === 'gone') continue
                    const jitter = ic.state === 'shake' ? (Math.floor(gs.tick / 3) % 2 ? 1 : -1) : 0
                    const px = ic.x * CELL + jitter
                    const by = ic.y * CELL                        // the root — at the ceiling until it lets go
                    const ty = by + CFG.icicleLen * CELL          // the tip
                    if (ic.state === 'fall') {
                        ctx.strokeStyle = 'rgba(195,211,242,0.5)'; ctx.lineWidth = 1.5
                        for (let s = 0; s < 3; s++) {
                            ctx.beginPath(); ctx.moveTo(px, by - 6 - s * 5); ctx.lineTo(px, by - 11 - s * 5); ctx.stroke()
                        }
                    }
                    ctx.fillStyle = '#2a2330'                                          // ink edge
                    ctx.beginPath(); ctx.moveTo(px - 3.5, by); ctx.lineTo(px + 3.5, by); ctx.lineTo(px, ty + 1.5); ctx.closePath(); ctx.fill()
                    ctx.fillStyle = ic.state === 'shake' ? '#eaf6ff' : '#cfeaff'       // glacier fill
                    ctx.beginPath(); ctx.moveTo(px - 2.5, by); ctx.lineTo(px + 2.5, by); ctx.lineTo(px, ty); ctx.closePath(); ctx.fill()
                    ctx.strokeStyle = 'rgba(195,211,242,0.75)'; ctx.lineWidth = 1      // moon rim, the lit side
                    ctx.beginPath(); ctx.moveTo(px - 2.5, by); ctx.lineTo(px, ty); ctx.stroke()
                    ctx.fillStyle = '#8a9cc9'; ctx.fillRect(px - 3.5, by - 2, 7, 2)    // the root collar
                    if (ic.state === 'hang') {
                        const gp = (gs.tick % 44) / 44
                        ctx.globalAlpha = 0.8
                        ctx.fillStyle = '#ffffff'
                        ctx.fillRect(px - 1, by + gp * (ty - by), 2, 2)                // the slow glint race
                        ctx.globalAlpha = 1
                    } else if (ic.state === 'shake') {
                        ctx.fillStyle = '#eaf6ff'
                        for (let s = 0; s < 3; s++) {
                            const ph = (gs.tick / 9 + s / 3) % 1
                            ctx.fillRect(px - 3 + ((s * 7) % 6), ty + ph * 10, 1.5, 1.5)  // glitter off the tip
                        }
                    }
                }
            }
            // condors — #4666: at patrol altitude the ink silhouette sat on the
            // night gradient (#0a1030→#1d2e63) at ~5% contrast — the hazard read
            // as a blob. A moonlit rim (pale star blue, the sky's own highlight
            // family) underlays the body and wings: draw the rim shape, ink it
            // over 1px lower/tighter, and the highlight survives only along the
            // top/leading edges. Same 2-frame flap, same era resolution.
            for (const b of gs.birds) {
                const px = b.x * CELL, py = b.y * CELL
                const flap = Math.floor(gs.tick / 8) % 2
                const wy = flap ? -6 : 4
                ctx.strokeStyle = '#c3d3f2'; ctx.lineWidth = 5
                ctx.beginPath()
                ctx.moveTo(px - 6, py); ctx.lineTo(px - 13, py + wy)
                ctx.moveTo(px + 6, py); ctx.lineTo(px + 13, py + wy)
                ctx.stroke()
                ctx.fillStyle = '#c3d3f2'
                ctx.beginPath(); ctx.ellipse(px, py - 1, 9, 5, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#2a2330'
                ctx.beginPath(); ctx.ellipse(px, py, 8, 4, 0, 0, Math.PI * 2); ctx.fill()
                ctx.strokeStyle = '#2a2330'; ctx.lineWidth = 3
                ctx.beginPath()
                ctx.moveTo(px - 6, py); ctx.lineTo(px - 13, py + wy)
                ctx.moveTo(px + 6, py); ctx.lineTo(px + 13, py + wy)
                ctx.stroke()
                // pale belly band — the underside catches the glacier light
                ctx.fillStyle = '#8a9cc9'
                ctx.beginPath(); ctx.ellipse(px, py + 2.5, 5, 1.5, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#ffcf3f'; ctx.fillRect(px + (b.dir > 0 ? 6 : -9), py - 2, 3, 2)
            }
            // ---- the nitpickers (#12901): the corridor's small swoopers. The
            // condor is the mountain's royalty — wide, moonlit, unhurried. The
            // nitpicker is the hallway wasp: half the wingspan, and the only
            // EMBER rim in a cold sky — the hazard reads by temperature before
            // silhouette. The wings answer the clock, not a separate timer:
            // swept back and pulled in through the dive (the y law's descent
            // half), spread and flapping through the climb. The body IS the
            // law; the draw just lets you read it early.
            for (const b of gs.nitpickers) {
                const px = b.x * CELL, py = b.y * CELL
                const dive = Math.cos((2 * Math.PI * b.t) / b.period + b.phase) > 0   // dy/dt of the sine: descending
                const flap = Math.floor(gs.tick / 5) % 2
                const wy = dive ? -6 : (flap ? -4 : 4)
                const wx = dive ? 7 : 9
                ctx.strokeStyle = '#f0a35e'; ctx.lineWidth = 4
                ctx.beginPath()
                ctx.moveTo(px - 4, py); ctx.lineTo(px - wx, py + wy)
                ctx.moveTo(px + 4, py); ctx.lineTo(px + wx, py + wy)
                ctx.stroke()
                ctx.fillStyle = '#f0a35e'
                ctx.beginPath(); ctx.ellipse(px, py - 1, 6, 3, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#301f28'
                ctx.beginPath(); ctx.ellipse(px, py, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill()
                ctx.strokeStyle = '#301f28'; ctx.lineWidth = 2.5
                ctx.beginPath()
                ctx.moveTo(px - 4, py); ctx.lineTo(px - wx, py + wy)
                ctx.moveTo(px + 4, py); ctx.lineTo(px + wx, py + wy)
                ctx.stroke()
                // the peck: a pale bill pixel pointed the way it flies
                ctx.fillStyle = '#ffe9c4'; ctx.fillRect(px + (b.dir > 0 ? 4 : -6), py - 1, 2, 2)
            }
            // ---- the thief itself (#9940): while the window is open the condor
            // circles over its committed column and a shadow grows in that
            // column as the countdown lands. The dive is a promise made at the
            // grab; this is the handwriting. Draw-only — the sim owns the clock,
            // the shell owns the dread. Same silhouette language as the patrolling
            // condors, one shade darker: this one is the thief.
            if (CFG.steal && gs.steal && !gs.steal.resolved) {
                const s = gs.steal
                const warn = CFG.stealWindow - s.impact
                const urgency = 1 - Math.max(0, s.t - s.impact) / warn
                const tx = s.tx * CELL
                // the promise: a shadow in the column, growing as the landing nears
                ctx.fillStyle = `rgba(20,32,72,${(0.15 + 0.30 * urgency).toFixed(3)})`
                ctx.beginPath(); ctx.ellipse(tx, (s.ty + 1) * CELL - 2, 6 + 8 * urgency, 2.5, 0, 0, Math.PI * 2); ctx.fill()
                // the bird: circling above the column, flap quickening with urgency
                const bx = tx + Math.cos(gs.tick / 9) * (14 - 8 * urgency)
                const by = s.ty * CELL - 34 + Math.sin(gs.tick / 7) * 3
                const flap = Math.floor(gs.tick / (urgency > 0.6 ? 3 : 6)) % 2
                const wy = flap ? -5 : 3
                ctx.strokeStyle = '#7d8fc0'; ctx.lineWidth = 5
                ctx.beginPath()
                ctx.moveTo(bx - 6, by); ctx.lineTo(bx - 13, by + wy)
                ctx.moveTo(bx + 6, by); ctx.lineTo(bx + 13, by + wy)
                ctx.stroke()
                ctx.fillStyle = '#7d8fc0'
                ctx.beginPath(); ctx.ellipse(bx, by - 1, 9, 5, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#1d1830'
                ctx.beginPath(); ctx.ellipse(bx, by, 8, 4, 0, 0, Math.PI * 2); ctx.fill()
                ctx.strokeStyle = '#1d1830'; ctx.lineWidth = 3
                ctx.beginPath()
                ctx.moveTo(bx - 6, by); ctx.lineTo(bx - 13, by + wy)
                ctx.moveTo(bx + 6, by); ctx.lineTo(bx + 13, by + wy)
                ctx.stroke()
                // the cargo rides above the carrier's head until it is banked
                const c = gs.climbers[s.who]
                const cx = c.x * CELL, cy = c.y * CELL - 16
                ctx.fillStyle = '#ff8a3c'
                ctx.beginPath(); ctx.moveTo(cx, cy + 4); ctx.lineTo(cx - 2, cy - 2); ctx.lineTo(cx + 2, cy - 2); ctx.closePath(); ctx.fill()
                ctx.strokeStyle = '#54d15a'; ctx.lineWidth = 1.5
                ctx.beginPath(); ctx.moveTo(cx, cy - 2); ctx.lineTo(cx - 2, cy - 5); ctx.moveTo(cx, cy - 2); ctx.lineTo(cx + 2, cy - 5); ctx.stroke()
            }
            // ground beasts (#9465): the animal owns the floor row. Same
            // moonlit-rim-over-ink language as the condors — a hazard reads as
            // a hazard at a glance — scaled to its 1-cell height (CELL 16px),
            // with a 2-frame trot riding gs.tick like the climbers' stride.
            for (const e of gs.beasts) {
                const px = e.x * CELL, py = e.y * CELL   // py = the snow line
                if (e.stun > 0) {
                    // #9556 the hammer's arc left it asleep: body slumped low,
                    // legs folded, eye shut, and three stars keep the orbit —
                    // the same moonlit-rim-over-ink language, no trot. The bear
                    // sleeps bigger (#9962): the pose is the species', not the
                    // topi's — umber ink, 1.35× the radii.
                    const sk = e.kind === 'bear' ? 1.35 : 1
                    const ink = e.kind === 'bear' ? '#3a2a20' : '#332a3a'
                    ctx.fillStyle = 'rgba(20,32,72,0.35)'
                    ctx.beginPath(); ctx.ellipse(px, py - 1, 9 * sk, 2 * sk, 0, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = '#c3d3f2'
                    ctx.beginPath(); ctx.ellipse(px, py - 4 * sk, 8 * sk, 4.5 * sk, 0, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = ink
                    ctx.beginPath(); ctx.ellipse(px, py - 3.5 * sk, 7 * sk, 3.5 * sk, 0, 0, Math.PI * 2); ctx.fill()
                    ctx.beginPath(); ctx.ellipse(px + 6 * sk, py - 6 * sk, 3.5 * sk, 2.5 * sk, 0, 0, Math.PI * 2); ctx.fill()
                    ctx.beginPath()   // ear flopped over the eye
                    ctx.moveTo(px + 4, py - 7); ctx.lineTo(px + 6.5, py - 9.5); ctx.lineTo(px + 8, py - 6)
                    ctx.closePath(); ctx.fill()
                    ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 1.5
                    ctx.beginPath(); ctx.moveTo(px + 5.5, py - 5); ctx.lineTo(px + 8.5, py - 5); ctx.stroke()
                    ctx.fillStyle = '#ffe97a'
                    for (let s = 0; s < 3; s++) {
                        const a = gs.tick / 10 + (s * Math.PI * 2) / 3
                        ctx.fillRect(px + Math.cos(a) * 8 - 1, py - 12 + Math.sin(a) * 2.5 - 1, 2, 2)
                    }
                    continue
                }
                if (e.kind === 'bear') {
                    // The bear (#9962): hunched umber over the same moonlit rim
                    // — a hazard reads as a hazard at a glance. The crouch IS
                    // the tell: body low, dust behind, eye wide; the sweep
                    // leans into its own lane with streaks; the walk is a heavy
                    // trot. 1.35 cells tall: a full jump (rise 2.1) still
                    // clears it in the open — the dodge law holds by height.
                    const face = e.dir > 0 ? 1 : -1
                    const crouch = e.tell > 0 ? 3 : 0
                    const lean = e.charge > 0 ? face * 2 : 0
                    const jitter = e.tell > 0 ? (Math.floor(gs.tick / 3) % 2 ? 1 : -1) : 0
                    ctx.fillStyle = 'rgba(20,32,72,0.35)'
                    ctx.beginPath(); ctx.ellipse(px, py - 1, 11, 2.5, 0, 0, Math.PI * 2); ctx.fill()
                    if (e.charge > 0) {
                        ctx.strokeStyle = 'rgba(195,211,242,0.5)'; ctx.lineWidth = 1.5
                        for (let s = 0; s < 3; s++) {
                            ctx.beginPath(); ctx.moveTo(px - face * (10 + s * 4), py - 6 - s * 5); ctx.lineTo(px - face * (16 + s * 4), py - 6 - s * 5); ctx.stroke()
                        }
                    }
                    if (e.tell > 0) {
                        ctx.fillStyle = 'rgba(195,211,242,0.4)'
                        ctx.beginPath(); ctx.ellipse(px - face * 10, py - 2, 4, 1.6, 0, 0, Math.PI * 2); ctx.fill()
                    }
                    const by = py - 9 + crouch
                    // #10111: the contour IS the read — hump HIGH at the rear
                    // shoulder, a saddle dip, then a LOW head and long snout.
                    // The old stack of same-hue ellipses at one height merged
                    // into a mound at play scale; hump-high/head-low is the
                    // bear at twenty pixels. Moonlit rim follows the new
                    // contour, belly and legs in the umber's own shadow, and a
                    // cool lit ridge along hump+back wears the snowfield's
                    // moonlight on the animal that walks it.
                    ctx.fillStyle = '#c3d3f2'
                    ctx.beginPath(); ctx.ellipse(px + lean + jitter, by, 11, 8, 0, 0, Math.PI * 2); ctx.fill()
                    ctx.beginPath(); ctx.ellipse(px - face * 3.5 + lean + jitter, by - 6, 6, 4.5, 0, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = '#3a2a20'
                    ctx.beginPath(); ctx.ellipse(px + lean + jitter, by + 1, 10, 7, 0, 0, Math.PI * 2); ctx.fill()
                    // the hump: raised rear shoulder
                    ctx.beginPath(); ctx.ellipse(px - face * 3.5 + lean + jitter, by - 5 + crouch * 0.5, 5.5, 4, 0, 0, Math.PI * 2); ctx.fill()
                    // saddle dip, then the low head + snout forward
                    ctx.beginPath(); ctx.ellipse(px + face * 7.5 + lean + jitter, by - 1, 4.5, 3.5, 0, 0, Math.PI * 2); ctx.fill()
                    ctx.beginPath(); ctx.ellipse(px + face * 11.5 + lean + jitter, by + 0.5, 2.6, 1.7, 0, 0, Math.PI * 2); ctx.fill()
                    // ear bump on the head crown
                    ctx.beginPath(); ctx.ellipse(px + face * 6 + lean + jitter, by - 4.5, 1.7, 1.7, 0, 0, Math.PI * 2); ctx.fill()
                    // belly shade — the packed body's own underside
                    ctx.fillStyle = '#2a1d16'
                    ctx.beginPath(); ctx.ellipse(px + lean + jitter, by + 4, 8, 3, 0, 0, Math.PI * 2); ctx.fill()
                    // cool lit ridge along hump + back
                    ctx.strokeStyle = 'rgba(195,211,242,0.45)'; ctx.lineWidth = 1.5
                    ctx.beginPath()
                    ctx.moveTo(px - face * 8 + lean + jitter, by - 3)
                    ctx.quadraticCurveTo(px - face * 3 + lean + jitter, by - 8 + crouch * 0.5, px + face * 1 + lean + jitter, by - 5)
                    ctx.stroke()
                    const stride = e.charge > 0 ? 0 : Math.floor(gs.tick / 6) % 2
                    ctx.fillStyle = '#2a1d16'
                    ctx.fillRect(px - 6 + (stride ? 1 : -1) + jitter, by + 5, 3, 5 - crouch)
                    ctx.fillRect(px + 3 + (stride ? -1 : 1) + jitter, by + 5, 3, 5 - crouch)
                    ctx.fillStyle = e.tell > 0 ? '#ffe97a' : '#c3d3f2'
                    ctx.fillRect(px + face * 9 + lean + jitter, by - 2, 1.6, 1.6)
                    continue
                }
                const trot = Math.floor(gs.tick / 6) % 2
                const face = e.dir > 0 ? 1 : -1
                // #10111: the topi is the anti-bear — long thin legs, a raised
                // chest and a narrow neck carrying the head HIGH, so the two
                // species never trade places at play scale: the bear is a low
                // humped mass, the topi a grazer on stilts. Same ink-over-
                // moonlit-rim language, new contour. Draw-only; sim untouched.
                ctx.fillStyle = 'rgba(20,32,72,0.35)'
                ctx.beginPath(); ctx.ellipse(px, py - 1, 7, 2, 0, 0, Math.PI * 2); ctx.fill()
                // moonlit rim follows the new contour: body, neck, head
                ctx.fillStyle = '#c3d3f2'
                ctx.beginPath(); ctx.ellipse(px, py - 8, 7.5, 5, 0, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.ellipse(px + face * 4.6, py - 12.5, 3.4, 5.5, face * 0.35, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.ellipse(px + face * 6.5, py - 15.5, 3.6, 2.8, 0, 0, Math.PI * 2); ctx.fill()
                // ink body over it: high chest, narrow neck, small head held high
                ctx.fillStyle = '#332a3a'
                ctx.beginPath(); ctx.ellipse(px, py - 7, 6.5, 4, 0, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.ellipse(px + face * 3, py - 9, 3.6, 4, -face * 0.3, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.ellipse(px + face * 4.6, py - 12.5, 2.2, 5, face * 0.35, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.ellipse(px + face * 6.5, py - 15, 2.8, 2.1, 0, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.ellipse(px + face * 9, py - 14.4, 1.7, 1.1, 0, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath()   // ear flick back off the crown
                ctx.moveTo(px + face * 5, py - 16.5); ctx.lineTo(px + face * 6.2, py - 18.8); ctx.lineTo(px + face * 7.6, py - 16)
                ctx.closePath(); ctx.fill()
                // mane: the darker ink crest along the neck's back edge
                ctx.fillStyle = '#2a2330'
                ctx.beginPath(); ctx.ellipse(px + face * 3.4, py - 11, 1.6, 4.2, -face * 0.35, 0, Math.PI * 2); ctx.fill()
                // belly shade — the packed body's own underside
                ctx.beginPath(); ctx.ellipse(px, py - 4.6, 4.6, 1.7, 0, 0, Math.PI * 2); ctx.fill()
                // tail flick
                ctx.strokeStyle = '#332a3a'; ctx.lineWidth = 1.6
                ctx.beginPath()
                ctx.moveTo(px - face * 6, py - 8)
                ctx.quadraticCurveTo(px - face * 9, py - 10, px - face * 8.6, py - 13)
                ctx.stroke()
                // long thin legs — the stilts; diagonal pairs swap every 6
                // ticks. Rim underlay first: the ink legs alone vanish against
                // the dark mountain silhouette behind the floor row.
                const s1 = trot ? 3 : -3, s2 = trot ? -3 : 3
                ctx.strokeStyle = '#c3d3f2'; ctx.lineWidth = 2
                ctx.beginPath()
                ctx.moveTo(px - 3.5, py - 6); ctx.lineTo(px - 3.5 + s1, py - 1)
                ctx.moveTo(px + 3.5, py - 6); ctx.lineTo(px + 3.5 + s2, py - 1)
                ctx.stroke()
                ctx.strokeStyle = '#332a3a'
                ctx.beginPath()
                ctx.moveTo(px - 3.5, py - 5); ctx.lineTo(px - 3.5 + s1, py)
                ctx.moveTo(px + 3.5, py - 5); ctx.lineTo(px + 3.5 + s2, py)
                ctx.stroke()
                // coal-spark eye, high on the head
                ctx.fillStyle = '#ffcf3f'; ctx.fillRect(px + face * 7.2, py - 15.6, 2, 2)
            }
            // ---- the summit blizzard (#9940): when the stage clock enters its
            // last quarter, the pass closes — wind streaks lean in on a fixed
            // hash-driven phase and the snow sheet thickens. DRAW ONLY: the sim's
            // countdown is the law, the snow is the mood, so a mutated clock
            // cannot hide behind pretty weather.
            if (CFG.time && gs.timeLeft <= CFG.blizzardAt && gs.timeLeft > 0) {
                const rage = 1 - gs.timeLeft / CFG.blizzardAt
                ctx.strokeStyle = `rgba(244,249,255,${(0.10 + 0.16 * rage).toFixed(3)})`
                ctx.lineWidth = 1
                const lean = 3 + 5 * rage
                for (let i = 0; i < 26; i++) {
                    const ph = (i * 2654435761) % 997
                    const sy = ((ph * 7 + gs.tick * (0.9 + 0.5 * rage)) % (H - 4)) + 2
                    const sx = (ph * 13 + gs.tick * 0.35) % (W + 20) - 10
                    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + lean, sy + 2); ctx.stroke()
                }
            }
            // #12901 item 4: the moving ice — the slab wears the shelf's own
            // PLAT language at band thickness: packed body, moon-white crest,
            // the shelf's shade line, an ice lip underneath. Four pixels of
            // shelf, floating. The sparkle rides the shelf's tick phase but
            // keys off the slab's own x, so the glint travels WITH the band
            // instead of blinking in place. Draw-only — the carry law lives
            // in the sim, and the rider is drawn over the top below.
            for (const s of gs.slabs) {
                const px = (s.x - s.hw) * CELL, py = s.y * CELL
                const pw = s.hw * 2 * CELL, ph = SLAB_H * CELL
                ctx.fillStyle = PAL.plat
                ctx.fillRect(px, py, pw, ph)
                ctx.fillStyle = PAL.crest
                ctx.fillRect(px, py, pw, 2)
                ctx.fillStyle = 'rgba(96,116,178,0.4)'
                ctx.fillRect(px, py + 2, pw, 1)
                ctx.fillStyle = PAL.platLip
                ctx.fillRect(px, py + ph - 1, pw, 1)
                ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(gs.tick / 20 + s.x * 2))
                ctx.fillStyle = PAL.cutLight
                ctx.fillRect(px + 3 + (s.id * 11) % Math.max(1, pw - 8), py, 2, 2)
                ctx.globalAlpha = 1
            }
            // climbers — retro anim (#4660, ART.md rule 2): the two heroes were
            // the only things on screen that moved without animating. Pose phase
            // rides gs.tick ONLY — a deterministic 2-frame cycle goldens can pin.
            // Stride = parka bobs a pixel, planted boot forward, trailing boot
            // lifts; hoist = legs scissor while a sleeved arm reaches the fist;
            // jump tucks the knees, fall flails. Dark leather boots under the
            // parka hem, era palette throughout.
            const COL = ['#ff4a4a', '#4ab0ff']
            const ANIM = Math.floor(gs.tick / 6) % 2
            const BOOTS = '#2f2a44'
            // #6875 parka tones: base / moonlit shoulder+hood crown / shadow
            // side. The era's sprites carry two tones and an outline; the flat
            // block read as a colour blob at play scale while every other thing
            // on the frame (ice, snow, condor) carried shading. Same hue family
            // as COL, draw-only — poses, footprint and sim untouched.
            const PARKA = [
                { base: '#ff4a4a', lit: '#ff9a86', shade: '#a92c3c' },
                { base: '#4ab0ff', lit: '#9ad6ff', shade: '#2668b4' },
            ]
            const INK = '#221c38' // plum-black outline, the boots' own family
            for (const c of gs.climbers) {
                // #12901 item 5 — a climber down a field hole is GONE (out,
                // not fallen): the painter skips them the way the mountain
                // skips the dead. No life spent, no body to draw.
                if (gs.bonus && gs.bonus.out[c.id]) continue
                const px = c.x * CELL, py = c.y * CELL
                const blink = c.invuln > 0 && gs.tick % 8 < 3
                if (blink) continue
                ctx.save(); ctx.translate(px, py)
                if (c.down) {
                    ctx.rotate(Math.PI / 2)
                    const P = PARKA[c.id]
                    ctx.fillStyle = INK; ctx.fillRect(-5, -17, 10, 6); ctx.fillRect(-7, -13, 14, 14)
                    ctx.fillStyle = P.base; ctx.fillRect(-6, -12, 12, 12)
                    ctx.fillStyle = P.shade; ctx.fillRect(3, -12, 3, 12)
                    ctx.fillStyle = '#f4c79a'; ctx.fillRect(-4, -16, 8, 5)
                    ctx.fillStyle = '#cf9a6e'; ctx.fillRect(2, -16, 2, 5)
                    ctx.restore()
                    lastX[c.id] = c.x
                    continue
                }
                const lp = lastX[c.id]
                // #12901 the carry lean: a body whose feet the mountain owns —
                // the bear's shove, or the get-up kick's mercy — leans into its
                // slide, boots braced flat, no stride bob, until it is set
                // down. The lean IS the read: this body is not running, it is
                // being carried. Draw-only: the sim's stagger law is untouched.
                const carried = c.kickT > 0
                if (carried) ctx.rotate(Math.sign(c.kickTo - c.x) * 0.18)
                const striding = !carried && c.grounded && lp != null && Math.abs(c.x - lp.x) > 0.0005
                const hoisting = c.climbing
                const rising = !c.grounded && !hoisting && c.vy < -0.02
                const flailing = !c.grounded && !hoisting && c.vy >= 0.02
                const bob = striding && ANIM ? -1 : 0
                const P = PARKA[c.id]
                // #6875 ink silhouette first (hood block + parka block, 1px
                // each), then the era stack inside it: hood with a moonlit
                // crown, shaded face, two-tone parka with a lit shoulder and
                // a shadow side, hem shade. Poses below are untouched.
                ctx.fillStyle = INK
                ctx.fillRect(-6, -22 + bob, 12, 7)
                ctx.fillRect(-7, -15 + bob, 14, 16)
                ctx.fillStyle = P.shade; ctx.fillRect(-5, -21 + bob, 10, 3)   // hood
                ctx.fillStyle = P.lit; ctx.fillRect(-5, -21 + bob, 10, 1)     // crown light
                ctx.fillStyle = '#f4c79a'; ctx.fillRect(-4, -18 + bob, 8, 5)  // face
                ctx.fillStyle = '#cf9a6e'; ctx.fillRect(2, -18 + bob, 2, 5)   // face shade
                ctx.fillStyle = '#ffffff'; ctx.fillRect(c.id ? 0 : -4, -17 + bob, 4, 2)
                ctx.fillStyle = P.base; ctx.fillRect(-6, -14 + bob, 12, 14)
                ctx.fillStyle = P.lit; ctx.fillRect(-6, -14 + bob, 12, 2)     // shoulder light
                ctx.fillStyle = P.shade; ctx.fillRect(3, -14 + bob, 3, 14)    // shadow side
                ctx.fillStyle = P.shade; ctx.fillRect(-6, -2 + bob, 12, 2)    // hem
                // #11044 rule 2 (the house bar): the scarf — the partner's
                // colour, "one rope of trust" made literal. It streams opposite
                // the direction of travel, waves on the pose phase, and settles
                // with a damped sway once the climber stops; at ease it hangs as
                // a neckerchief. Draw-only: poses, footprint and sim untouched,
                // deterministic off gs.tick so goldens can still pin it.
                const lpv = lastX[c.id]
                const mv = lpv != null ? c.x - lpv : 0
                const moving = Math.abs(mv) > 0.0005 || !c.grounded
                scarfSet[c.id] = moving ? Math.min(1, scarfSet[c.id] + 0.25) : scarfSet[c.id] * 0.9
                const settle = scarfSet[c.id]
                const dir = mv > 0.0005 ? -1 : mv < -0.0005 ? 1 : 0
                ctx.fillStyle = COL[1 - c.id]
                ctx.fillRect(dir >= 0 ? -1 : -2, -15 + bob, 3, 3)            // knot at the neck
                for (let i = 0; i < 3; i++) {
                    const wob = Math.round(Math.sin(gs.tick / 5 + i * 1.4) * (0.5 + 1.5 * settle))
                    if (dir !== 0) {
                        // the streaming tail: opposite the travel, trailing down on a rise
                        ctx.fillRect(dir * (1 + i * 3), -14 + bob + wob + (rising ? i : 0), 3, 2)
                    } else {
                        // at ease: a neckerchief on the chest, swaying as it settles
                        ctx.fillRect(i === 1 ? 2 : -1, -12 + bob + i * 2 + wob, 3, 2)
                    }
                }
                ctx.fillStyle = COL[c.id === 0 ? 1 : 0]
                ctx.fillRect(-7, -4 + bob, 3, 4); ctx.fillRect(4, -4 + bob, 3, 4)      // mittens
                ctx.fillStyle = BOOTS
                if (striding) {
                    const fwd = c.x > lp ? 1 : -1
                    ctx.fillRect(fwd > 0 ? 1 : -6, -2, 5, 2)                      // planted
                    ctx.fillRect(fwd > 0 ? -6 : 1, ANIM ? -4 : -2, 5, ANIM ? 4 : 2) // lifting
                } else if (hoisting) {
                    ctx.fillRect(-5, ANIM ? -5 : -2, 4, 3); ctx.fillRect(1, ANIM ? -2 : -5, 4, 3) // scissor
                    ctx.fillStyle = COL[c.id]
                    ctx.fillRect(ANIM ? 3 : -7, -19, 4, 7)                          // reaching sleeve
                    ctx.fillStyle = '#ffe9c9'
                    ctx.fillRect(ANIM ? 3 : -7, -22, 4, 3)                          // fist
                } else if (rising) {
                    ctx.fillRect(-5, -4, 4, 3); ctx.fillRect(1, -4, 4, 3)          // knees tucked
                } else if (flailing) {
                    ctx.fillRect(-5, -2, 4, 2); ctx.fillRect(2, -4, 4, 2)          // legs flail
                } else if (c.grounded) {
                    ctx.fillRect(-5, -2, 4, 2); ctx.fillRect(1, -2, 4, 2)          // at ease
                }
                if (c.climbing && c.punchT > 0 && (c.punchT % 4) > 1) {     // the fist
                    ctx.fillStyle = '#ffe9c9'
                    ctx.fillRect(-2 + (Math.floor(gs.tick / 4) % 2 ? 3 : -3), -26, 4, 5)
                    burst(px, py - 28, 1, '#eaf6ff')
                }
                // the carried hammer (#9556): raised overhead between swings,
                // mid-strike the tick it lands, and a thin amber bar shows the
                // window left — the power-up is borrowed time, not permanent
                if (CFG.hammer && gs.hammerT > 0 && gs.hammerWho === c.id) {
                    const justSwung = gs.swingT >= CFG.hammerSwing - 4
                    const hy2 = justSwung ? -21 : -30
                    ctx.fillStyle = '#8a5a2e'; ctx.fillRect(5, hy2, 3, 11)        // handle in the mitten
                    ctx.fillStyle = '#c3d3f2'; ctx.fillRect(1, hy2 - 5, 11, 5)    // head
                    ctx.fillStyle = '#7d8db4'; ctx.fillRect(1, hy2 - 2, 11, 2)
                    if (justSwung) {   // the strike flash, over the cell it popped
                        ctx.strokeStyle = 'rgba(234,246,255,0.9)'; ctx.lineWidth = 2
                        ctx.beginPath(); ctx.arc(0, -34, 8, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke()
                    }
                    const bw = 14 * (gs.hammerT / CFG.hammerTime)
                    ctx.fillStyle = 'rgba(20,32,72,0.6)'; ctx.fillRect(-7, -40, 14, 2)
                    ctx.fillStyle = '#ffcf3f'; ctx.fillRect(-7, -40, bw, 2)
                }
                ctx.restore()
                lastX[c.id] = c.x
            }
            // #12901 item 5 — the field's condor: the same silhouette language
            // as the patrolling and thief condors (moonlit wings over ink), but
            // here it is a PRIZE — the claw rides 1.1 cells below the body and
            // pays 10x to a rising head in the band. Drawn after the climbers
            // so the talons stay visible over a body at the apex: the claw is
            // offered, not hidden. Draw-only — the sim owns the flip clock.
            if (gs.bonus) {
                const cd = gs.bonus.condor
                const bx = cd.x * CELL, by = cd.y * CELL
                const flap = Math.floor(gs.tick / 6) % 2
                const wy = flap ? -5 : 3
                ctx.strokeStyle = '#7d8fc0'; ctx.lineWidth = 5
                ctx.beginPath()
                ctx.moveTo(bx - 6, by); ctx.lineTo(bx - 13, by + wy)
                ctx.moveTo(bx + 6, by); ctx.lineTo(bx + 13, by + wy)
                ctx.stroke()
                ctx.fillStyle = '#7d8fc0'
                ctx.beginPath(); ctx.ellipse(bx, by - 1, 9, 5, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#1d1830'
                ctx.beginPath(); ctx.ellipse(bx, by, 8, 4, 0, 0, Math.PI * 2); ctx.fill()
                ctx.strokeStyle = '#1d1830'; ctx.lineWidth = 3
                ctx.beginPath()
                ctx.moveTo(bx - 6, by); ctx.lineTo(bx - 13, by + wy)
                ctx.moveTo(bx + 6, by); ctx.lineTo(bx + 13, by + wy)
                ctx.stroke()
                // the head leans the way it flies, beak gold
                ctx.fillStyle = '#1d1830'
                ctx.beginPath(); ctx.ellipse(bx + cd.dir * 9, by - 1, 3.4, 2.6, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#ffcf3f'
                ctx.beginPath(); ctx.moveTo(bx + cd.dir * 12, by - 1.8); ctx.lineTo(bx + cd.dir * 15, by - 0.6); ctx.lineTo(bx + cd.dir * 12, by + 0.6); ctx.closePath(); ctx.fill()
                // the claw: two strokes and a hook, riding down to the band's
                // altitude — the tip IS the prize's reach (BONUS.clawY)
                const tipY = BONUS.clawY * CELL
                ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 2
                ctx.beginPath()
                ctx.moveTo(bx - 2.5, by + 3); ctx.lineTo(bx - 2.5, tipY - 3)
                ctx.moveTo(bx + 2.5, by + 3); ctx.lineTo(bx + 2.5, tipY - 3)
                ctx.stroke()
                ctx.beginPath(); ctx.arc(bx, tipY - 3, 2.5, 0, Math.PI); ctx.stroke()
            }
            ctx.restore()
            for (let i = parts.length - 1; i >= 0; i--) {
                const pa = parts[i]; pa.t++; pa.x += pa.vx; pa.y += pa.vy; pa.vy += 0.16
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
            if (h.level) h.level.textContent = gs.bonus ? 'BONUS FIELD' : (['FIRST FROST', 'CONDOR PASS', 'THE STACK'][gs.level] || '—')
            if (h.lives) h.lives.textContent = String(gs.lives).repeat(1)
            if (h.score) h.score.textContent = String(gs.score).padStart(5, '0')
            if (h.veg) h.veg.textContent = String(gs.vegTally || 0)
            if (h.vegIcon) h.vegIcon.textContent = gs.veg === 'CORN' ? '🌽' : gs.veg === 'EGGPLANT' ? '🍆' : '🥕'
            if (h.time) {
                if (gs.bonus) {
                    // #12901 item 5 — the field's own clock: seconds left on
                    // the bonus, red through the last ten. timeLeft is frozen
                    // while the field runs, so the two timers never disagree.
                    const secs = Math.max(0, Math.ceil(gs.bonus.t / 60))
                    h.time.textContent = `⏱ ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`
                    h.time.className = gs.bonus.t <= BONUS.warnAt
                        ? 'border border-red-400/70 text-red-200 px-2 py-0.5 rounded bg-black/40 animate-pulse'
                        : 'border border-sky-300/40 text-sky-100 px-2 py-0.5 rounded bg-black/40'
                } else {
                    const secs = Math.max(0, Math.ceil((gs.timeLeft ?? 0) / 60))
                    h.time.textContent = `⏱ ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`
                    // the last quarter reads as urgent — the blizzard is coming
                    h.time.className = gs.timeLeft <= CFG.blizzardAt
                        ? 'border border-red-400/70 text-red-200 px-2 py-0.5 rounded bg-black/40 animate-pulse'
                        : 'border border-sky-300/40 text-sky-100 px-2 py-0.5 rounded bg-black/40'
                }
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
                else { acc += ft; while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS } }
            }
            paint()
            syncHud()
        }

        const startPlay = () => {
            gs = makeGame(buildLevel(0))
            evLog.length = 0; parts.length = 0
            for (const k of [k1, k2]) { k.l = k.r = k.u = k.d = k.j = false; k.jEdge = false }
            watchingRef.current = false; setWatching(false); watchRunRef.current = null // #1637 a new climb starts in your hands
            setMode('play')
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }

        // #1637 WATCH seat: Y re-plans the route from where the climbers
        // actually stand — honest decline ("no guide yet") if the solver
        // can't finish from here. Any driving key takes the dwarves back.
        // #12842: extracted so the attract screen can seat too — the hint
        // "Y — WATCH THE PROVEN ROUTE" now means the same key everywhere.
        const seatWatch = () => {
            if (planningRef.current) return
            // #1650: plan() off the keypress frame — the clone+solve costs tens
            // of ms and the pill answers with a "planning…" frame instead of a dropped one.
            planningRef.current = true; setPlanning(true)
            requestAnimationFrame(() => {
                planningRef.current = false; setPlanning(false)
                if (screenRef.current !== 'play' || pausedRef.current) return
                try {
                    const r = plan(cloneGame(gs))
                    if (r.ok && r.script.length) { watchRunRef.current = r; watchAtRef.current = 0; watchingRef.current = true; setWatching(true); playWatchStart() } // #1654 the blip is honest — it fires when the route is proven
                    else say(NO_GUIDE)
                } catch { say(NO_GUIDE) }
            })
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                // #12842: the attract hint promises "Y — WATCH THE PROVEN
                // ROUTE", and the any-key start used to swallow Y before the
                // watch check ever ran — a dead key on desktop. Y now starts
                // a fresh climb AND seats the watcher (plan from tick 0 —
                // the same seat the ▶ WATCH pill fires 180 ms after Space).
                startPlay()
                if (isWatchKey(e)) seatWatch()
                return
            }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (pausedRef.current || e.repeat) return
            // #1637 WATCH: Y toggles the watcher — see seatWatch() above for
            // the seat itself (same path the attract screen uses, #12842).
            if (isWatchKey(e)) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() } // #1654
                else seatWatch()
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (P1_KEYS[e.code]) { k1[P1_KEYS[e.code]] = true; if (P1_KEYS[e.code] === 'j') k1.jEdge = true }
            if (P2_KEYS[e.code]) { k2[P2_KEYS[e.code]] = true; if (P2_KEYS[e.code] === 'j') k2.jEdge = true }
        }
        const onUp = (e) => {
            if (P1_KEYS[e.code]) k1[P1_KEYS[e.code]] = false
            if (P2_KEYS[e.code]) k2[P2_KEYS[e.code]] = false
        }
        const onBlur = () => { for (const k of [k1, k2]) { k.l = k.r = k.u = k.d = k.j = false } }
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
            // #12842 — fit against the stage MINUS the pad band (--vcpad-h,
            // published by VirtualControls #8920): the canvas floor band — the
            // strip the opening walk happens on — sits above the thumbs
            // instead of under them. The pad owns the bottom band on touch
            // phones (the #4646/#4331 family law); landscape phones release it
            // (#10073) and desktop keeps the column above the pad bar too.
            // The pad unmounts on attract/pause and the property leaves with
            // it (#8920), so the canvas reclaims the full height there;
            // --vcpad-h lands ~1 rAF after the pad mounts (#9218), hence the
            // ResizeObserver below (BlobBattle #11560).
            const pad = parseFloat(getComputedStyle(wrap).paddingBottom) || 0
            const sc = Math.min(r.width / VIEW_W, (r.height - pad) / VIEW_H)
            canvas.style.width = `${VIEW_W * sc}px`
            canvas.style.height = `${VIEW_H * sc}px`
            applyColumn()
        }
        window.addEventListener('resize', resize)
        // #12842 — the content box changes when --vcpad-h lands or leaves and
        // the wrapper's border box (inset-0) never does; ResizeObserver's
        // default box is the CONTENT box, so this re-fires the fit on pad
        // mount/unmount without a window resize event.
        const ro = new ResizeObserver(resize)
        ro.observe(wrap)
        resize()
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__iceTest = {
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                probe: () => {
                    const bore = []
                    for (let y = 6; y <= 29; y++) if (gs.grid[y * W + 8] === EMPTY) bore.push(y)
                    return {
                        screen: screenRef.current, tick: gs.tick, level: gs.level, lives: gs.lives, score: gs.score,
                        end: gs.end, carrotTaken: gs.carrotTaken, carrot: gs.carrot ? [...gs.carrot] : null,
                        climbers: gs.climbers.map(c => ({
                            x: Math.round(c.x * 100) / 100, y: Math.round(c.y * 100) / 100,
                            climbing: c.climbing, grounded: c.grounded, onPartner: c.onPartner, onSlab: c.onSlab,
                            down: c.down, downT: c.downT, digs: c.digs, jumps: c.jumps, invuln: c.invuln,
                            at: { x: Math.round(c.x * CELL), y: Math.round((c.y - 1) * CELL) },
                        })),
                        birds: gs.birds.map(b => ({ x: Math.round(b.x * 100) / 100, dir: b.dir })),
                        beasts: gs.beasts.map(e => ({ x: Math.round(e.x * 100) / 100, y: e.y, dir: e.dir, stun: e.stun, kind: e.kind, tell: e.tell, charge: e.charge })),
                        icicles: gs.icicles.map(i => ({ col: i.col, y: Math.round(i.y * 100) / 100, state: i.state, t: i.t })),
                        slabs: gs.slabs.map(s => ({ kind: s.kind, x: Math.round(s.x * 100) / 100, y: Math.round(s.y * 100) / 100, dir: s.dir, hold: s.hold })),
                        hammer: { taken: gs.hammerTaken, who: gs.hammerWho, t: gs.hammerT, swingT: gs.swingT, post: gs.hammer ? [...gs.hammer] : null },
                        // #12901 item 5 — the field's own truth for the bots
                        bonus: gs.bonus ? {
                            t: gs.bonus.t, corn: gs.bonus.corn, out: [...gs.bonus.out],
                            condor: { x: Math.round(gs.bonus.condor.x * 100) / 100, dir: gs.bonus.condor.dir },
                            veg: gs.bonus.veg.map(v => ({ x: v.x, taken: v.taken })),
                        } : null,
                        bonusPlayed: { ...gs.bonusPlayed },
                        boreRows: bore, evLog: evLog.slice(-90),
                    }
                },
                start: startPlay,
                // #12901 item 5: the field on demand — the same call the
                // BONUS NOW debug action makes (the shot rig needs it; the
                // player reaches the field through the clear gate).
                bonusNow: () => {
                    if (gs.bonus || gs.end) return false
                    startBonus(gs)
                    handleEvents(gs.events)
                    return true
                },
                // #1637 batch 7: planning IS seating — the rAF re-plan (#1650)
                // resolves within a frame; the pill already answers "planning…"
                // for this window. Honesty holds: a declined plan never raises
                // either ref, so watching() drops back to false with the route.
                watching: () => watchingRef.current || planningRef.current, // #1637 watchcheck: is the solver replaying (or planning to)?
                board: () => board(),
                hash: () => stateHash(gs),
                // SETUP rig for the browser harness ONLY: jump to a mountain and
                // place bodies. Physics, condors, the bore and the stack all
                // still run through the real step() loop.
                setup: (level, a, b) => {
                    if (screenRef.current !== 'play') return false
                    gs = makeGame(buildLevel(level))
                    gs.end = null
                    if (a) Object.assign(gs.climbers[0], a, { vy: 0, grounded: false, climbing: false })
                    if (b) Object.assign(gs.climbers[1], b, { vy: 0, grounded: false, climbing: false })
                    evLog.length = 0
                    return true
                },
            }
            mountDbg({
                title: 'ICE CLIMBER CO-OP',
                getState: () => {
                    const [a, b] = gs.climbers
                    return [
                        `${['FIRST FROST', 'CONDOR PASS', 'THE STACK'][gs.level] || 'win'}  lives ${gs.lives}  score ${gs.score}  tick ${gs.tick}`,
                        `P1 ${a.x.toFixed(1)},${a.y.toFixed(1)} ${a.climbing ? 'CLIMB' : a.grounded ? 'ground' : 'air'}${a.onPartner ? ' (on P2)' : ''}${a.down ? ' DOWN' : ''}  digs ${a.digs}`,
                        `P2 ${b.x.toFixed(1)},${b.y.toFixed(1)} ${b.climbing ? 'CLIMB' : b.grounded ? 'ground' : 'air'}${b.onPartner ? ' (on P1)' : ''}${b.down ? ' DOWN' : ''}  digs ${b.digs}`,
                        `screen ${screenRef.current}  paused ${pausedRef.current}  end ${gs.end}`,
                        ...(gs.bonus
                            ? [`BONUS FIELD  t ${(gs.bonus.t / 60).toFixed(1)}s  corn ${gs.bonus.corn ? 'taken' : 'free'}  out ${gs.bonus.out.filter(Boolean).length}/2  condor ${gs.bonus.condor.x.toFixed(1)}${gs.bonus.condor.dir > 0 ? '→' : '←'}`]
                            : []),
                        ...(CFG.hammer && gs.hammerT > 0
                            ? [`hammer: P${gs.hammerWho + 1} carries — ${(gs.hammerT / 60).toFixed(1)}s left, next swing in ${gs.swingT}t`]
                            : []),
                        ...(CFG.icicle && gs.icicles.length
                            ? [`icicles: ${gs.icicles.map(i => `col${i.col}:${i.state}${i.state === 'shake' ? `(${i.t})` : ''}`).join(' ')}`]
                            : []),
                    ]
                },
                actions: [
                    {
                        label: 'PROGNOSIS', run: () => {
                            if (gs.end) return `already ${gs.end}`
                            const p = plan(cloneGame(gs))
                            return p.ok
                                ? `WINNABLE: the autopilot finishes the range from HERE in ${p.script.length} more ticks (${p.receipts.digs} more tiles to punch)`
                                : `NOT WINNABLE from here: ${p.reason || p.end}`
                        },
                    },
                    { label: '+1 LIFE', run: () => { gs.lives++; return `lives ${gs.lives}` } },
                    {
                        // #12901 item 5 — drop straight into the field (setup rig:
                        // the same startBonus the clear gate calls). Events are
                        // handled here so the fanfare is heard, not swallowed.
                        label: 'BONUS NOW', run: () => {
                            if (gs.bonus) return 'already in the field'
                            if (gs.end) return `already ${gs.end}`
                            startBonus(gs)
                            handleEvents(gs.events)
                            return `bonus stage — ${BONUS.time / 60}s on the clock, ${gs.bonus.veg.length} vegetables`
                        },
                    },
                    {
                        label: 'DOWN P2', run: () => {
                            const b = gs.climbers[1]
                            if (b.down) return 'already down — go touch them as P1'
                            gs.lives--
                            b.down = true; b.climbing = false; b.grounded = false; b.vy = 0
                            gs.events.push({ type: 'down', who: 1, cause: 'debug' })
                            if (gs.lives <= 0) { gs.end = 'dead' }
                            return `P2 down, lives ${gs.lives} — walk P1 onto the body`
                        },
                    },
                    {
                        label: 'TELEPORT P1 → P2', run: () => {
                            const [a, b] = gs.climbers
                            a.x = b.x + 0.2; a.y = b.y
                            return 'P1 placed beside P2'
                        },
                    },
                ],
            })
            exposeGame({
                id: 'ice-climber',
                buttons: ['left', 'right', 'up', 'down', 'a'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame(buildLevel(contractSeed % LEVELS.length))
                    evLog.length = 0; parts.length = 0; demoAt = 0; shake = 0
                    for (const k of [k1, k2]) { k.l = k.r = k.u = k.d = k.j = false; k.jEdge = false }
                    setMode('play')
                },
                tick: (pad) => {
                    if (gs.end && gs.end !== 'clear') { gs.tick += 1; return }
                    const j = pad.a ? 1 : 0
                    doSim({ a: { l: !!pad.left, r: !!pad.right, u: !!pad.up, d: !!pad.down, j }, b: { l: false, r: false, u: false, j: 0 } })
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: gs.end !== null && gs.end !== 'clear',
                    seed: contractSeed, level: gs.level, lives: gs.lives, carrotTaken: !!gs.carrotTaken,
                    p1x: Math.round(gs.climbers[0].x), p1y: Math.round(gs.climbers[0].y), climbing: !!gs.climbers[0].climbing,
                    vegTally: gs.vegTally || 0, timeLeft: gs.timeLeft ?? -1,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => cloneGame(gs),
                restore: (s) => { gs = s },
            })
        }

        // #1473: production-safe feedback state, every build. IceClimber's sim
        // (sim.js/levels.js) is audited zero-Math.random — mountains come from
        // buildLevel tables and timers are fixed ticks; the only Math.random left
        // in this file is decoration that cannot reach gameplay: starfield init,
        // exhaust puff, camera shake and hammer spark. No world to re-seed, so the
        // report is seedless: {tick,score,done,level,lives}. 'clear' is transient —
        // advance() resolves it to the next mountain or win inside the same step.
        exposeFeedbackState(() => ({
            tick: gs ? gs.tick : 0, score: gs ? gs.score : 0,
            done: !!gs && (gs.end === 'win' || gs.end === 'dead'),
            level: gs ? gs.level : 0, lives: gs ? gs.lives : 0,
        }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__iceTest) delete window.__iceTest; unmountDbg(); unexposeGame() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            ro.disconnect()
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [setMode, applyColumn])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    // #7714: the watch pills mount conditionally (attract vs play, paused hides
    // the play one) — re-anchor them the moment they mount, not only on resize.
    useEffect(() => { applyColumn() }, [screen, paused, applyColumn])

    const play = screen === 'play'
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            {/* #12842 — the pad band is RESERVED, not overlaid: --vcpad-h
                (#8920) is the pad's measured height, and the flex centering
                puts the canvas inside the content box above it, so the floor
                band — the opening walk — never sits under the P1 bar or the
                P2 cluster (phone portrait measured 116px of overlap). */}
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" style={{ paddingBottom: 'var(--vcpad-h, 0px)' }} />

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                <div ref={hudRowRef} className="absolute flex items-center gap-3 text-white font-mono text-xs" style={{ top: 'calc(4.9rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <span ref={setHud('level')} className="border border-sky-300/60 text-sky-200 px-2 py-0.5 rounded bg-black/40" />
                    <span className="text-red-300 text-sm font-bold">♥ <span ref={setHud('lives')}>3</span></span>
                    {CFG.steal && <span className="text-orange-300"><span ref={setHud('vegIcon')}>🥕</span> <span ref={setHud('veg')}>0</span></span>}
                    {CFG.time && <span ref={setHud('time')} className="border border-sky-300/40 text-sky-100 px-2 py-0.5 rounded bg-black/40" />}
                    <span className="ml-auto text-xl font-bold" style={{ textShadow: '0 2px 5px #000' }}><span ref={setHud('score')}>00000</span></span>
                </div>
                <div ref={setHud('toast')} className="absolute inset-x-0 top-1/3 text-center text-sky-100 font-mono font-bold text-xl transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 12px #08f' }} />
            </div>

            {screen === 'attract' && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <h1 className="text-4xl font-black text-sky-200 mb-5" style={{ textShadow: '0 4px 0 #123, 0 10px 24px #000' }}>ICE CLIMBER CO-OP</h1>
                    <AttractMessage className="mb-5 text-sky-100/80" messages={MESSAGES} />
                    <p className="text-white font-mono font-bold animate-pulse">{PRESS}</p>
                    <span className="block mt-2 text-xs text-white/50 tracking-widest">{WATCH_ATTRACT_HINT}</span>
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-sky-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${end.win ? 'text-amber-300' : 'text-sky-400'}`}>{end.win ? 'SUMMITS CLEARED!' : 'FROZEN OUT'}</h2>
                    <p className="text-lg mb-4">{end.score} pts{end.win ? ' — both climbers, every vegetable' : end.cause === 'time' ? ' — the blizzard closed the pass' : ''}</p>
                    <div className="bg-black/50 border border-sky-500/40 rounded-lg p-4 w-80 max-w-full text-sm">
                        <div className="text-sky-300 font-bold mb-1 tracking-widest">SUMMIT LOG</div>
                        {board().map((r, i) => (
                            <div key={i} className="flex justify-between gap-2"><span>{i + 1}.</span><span>{r.date}</span><span>{r.score}</span></div>
                        ))}
                    </div>
                    <p className="mt-5 animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'ICE CLIMBER CO-OP')} onResume={handleResume} />}
            {/* #1637 WATCH — the solver replays its proven three-mountain route. */}
            {play && watching && (
                <WatchToast className="absolute z-50 top-[calc(10.75rem + var(--sat, 0px))]" />
            )}
            {play && planning && (
                <div className="absolute z-50 top-3 left-1/2 -translate-x-1/2 bg-emerald-500/60 border border-emerald-200 text-emerald-950 font-mono text-[11px] font-bold tracking-widest px-3 py-1 rounded-full shadow-lg pointer-events-none whitespace-nowrap animate-pulse">
                    PLANNING THE CLIMB…
                </div>
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button.
                #4665 — the pill rides the bottom-right gutter instead of the
                lower-center massif band: the demo route never leaves the left
                floor, the shaft band and the shelf, so the only empty floor
                is well right of the massif (measured pill-over-climber at
                390×667). */}
            {screen === 'attract' && (
                <div ref={attractWrapRef} className="absolute z-[70] bottom-3 pointer-events-none" style={{ right: 'calc(0.75rem + var(--rail-w, 0px))' }}>
                    <AttractWatchButton />
                </div>
            )}
            {/* #7714: the play WATCH pill rides the column's top-left gutter —
                watchphonecheck forbids bottom-anchored pills there (pad band),
                and top-right covered the summit shelf + carrot once
                column-anchored. applyColumn() re-anchors the horizontal edge to
                the column at mount: on phones and narrow windows it writes the
                in-column gutter (the static left below, its colL=0 default —
                the edge watchpillcheck's parser reads, #7735); on desktop the
                gutter carries the pill as a HUG outside the column's left edge
                (#9993), so the pill no longer sits on the massif's empty left
                ice tip. */}
            {play && !paused && (
                <div ref={watchWrapRef} className="absolute z-50 pointer-events-auto" style={{ top: 'calc(7.4rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls
                visible={play && !paused}
                secondPad={{ up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', action: 'KeyF' }}
            />
        </div>
    )
}

export default IceGame
