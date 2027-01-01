// ARKANOID — the arcade shell. Everything visible is drawn at runtime from
// the pure sim in ./sim.js at 1:1 on a 256x224 canvas: bricks are the grid
// rounds.js says they are, the paddle bounce follows the sim's offset formula
// the harness pins, capsules fall on the timers the sim owns, and the attract
// demo is planner.js's OWN proven full-clear replayed tick for tick through
// the real step() — the same run arkanoidcheck grades (win, 3 phases, 0 deaths).
//
// Layout: 1. palette + painters 2. fixed-timestep loop (250 ms catch-up cap —
// the heist lesson) 3. input 4. DEV hook + DebugKit 5. React + HUD.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import { fitStage } from '../../utils/fitCanvas'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { GAMES } from '../../config/games'
import { audioController, MUSIC } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { W, H, CFG, makeGame, step, stateHash, speedOf } from './sim.js'
import { plan, decide } from './planner.js' // decide = #1637 WATCH: the paddle pilot, live
import { ROUNDS } from './rounds.js'
import { attractFrame } from './attract.js'

const SIM_MS = 1000 / 60

let proven = null
const provenRun = () => {
    if (!proven) proven = plan(0)
    return proven
}

const ROWCOL = ['#ff5d5d', '#ff9d3f', '#ffd23f', '#5dff8f', '#5dc8ff', '#b08cff']
const CAPCOL = { L: '#5dff8f', S: '#5dc8ff', D: '#ff9d3f', C: '#b08cff', B: '#ff5d5d', E: '#ffd23f', '+': '#ffffff' }

// #12905 — the cabinet spoke in bitmap pixels, not anti-aliased type. The
// canvas is 256x224 upscaled pixelated, so a fillText glyph arrives as a
// blurred smear; one 5x7 glyph set drawn as whole rects keeps every string on
// the machine's pixel voice. Unknown chars draw nothing (a stray glyph can
// never smear the frame).
const GLYPHS = {
    A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
    C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
    D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
    G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
    H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
    I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
    J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
    K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
    L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
    M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
    N: ['10001', '11001', '10101', '10101', '10011', '10001', '10001'],
    O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
    Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
    R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
    S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
    T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
    W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
    X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
    Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
    Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
    '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
    '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
    '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
    '—': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
    '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
}
// 3x5 companion set for the capsule shell (only 6 px tall — the 5x7 set
// overflows it). Same authorship as GLYPHS: drawn here, not lifted.
const CAPGLYPHS = {
    L: ['100', '100', '100', '100', '111'],
    S: ['011', '100', '010', '001', '110'],
    D: ['110', '101', '101', '101', '110'],
    C: ['011', '100', '100', '100', '011'],
    B: ['110', '101', '110', '101', '110'],
    E: ['111', '100', '110', '100', '111'],
    '+': ['000', '010', '111', '010', '000'],
    '2': ['110', '001', '010', '100', '111'],
    P: ['110', '101', '110', '100', '100'],
}

// #7892 — the bed's tempo IS the round story: 3% faster per round, top
// speed on DOH (the last round index). Derived from the MUSIC book itself,
// so there is no mirror constant to drift.
const bedStepForRound = (r) => MUSIC.arkanoid.step * (1 - 0.03 * Math.min(r, ROUNDS.length - 1))

const ArkanoidGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the prover clears the wall
    const watchingRef = useRef(false)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    // #7877 — the mode select: 1P, or the cabinet's alternating two-player.
    // The ref is what the sim closure reads; the state is what the pills paint.
    const [modeSel, setModeSel] = useState(1)
    const modeSelRef = useRef(1)
    const pickMode = useCallback((m) => { modeSelRef.current = m; setModeSel(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('arkanoid.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.arkanoidStage = '1'
        canvas.width = W; canvas.height = H
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        // Baked layers (ART.md #3 — no flat fills, and no per-frame gradients):
        // bg = base gradient + a deterministic starfield, static per position so the
        // mid-field reads as depth instead of a void; fx = vignette + scanlines.
        // Both are 1:1 with the stage, so one drawImage each replaces the fills.
        const bgLayer = document.createElement('canvas')
        bgLayer.width = W; bgLayer.height = H
        {
            const b = bgLayer.getContext('2d')
            b.fillStyle = '#050510'
            b.fillRect(0, 0, W, H)
            const g = b.createLinearGradient(0, 0, 0, H)
            g.addColorStop(0, '#0d0d28'); g.addColorStop(0.5, '#09091e'); g.addColorStop(0.8, '#050510'); g.addColorStop(1, '#03030a')
            b.fillStyle = g
            b.fillRect(0, 0, W, H)
            // Graded starfield — same language as the floor grain, kept faint so
            // bricks and ball stay the brightest things on the field. Three tiers:
            // dust, mid, and a few bright ones with a 1px cross halo; cool-dominant
            // with the occasional warm gold so the well reads as depth, not void.
            let seed = 0x5eed1
            const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
            const cols = ['233,247,255', '143,163,216', '93,200,255', '255,210,63']
            for (let i = 0; i < 190; i++) {
                const x = CFG.wallX + 3 + Math.floor(rnd() * (W - 2 * CFG.wallX - 7))
                const y = CFG.ceilY + 3 + Math.floor(rnd() * (186 - CFG.ceilY - 3))
                const roll = rnd()
                const warm = roll > 0.86 // ~14% warm gold, the rest cool
                const col = warm ? cols[3] : cols[Math.floor(rnd() * 3)]
                const a = roll < 0.55 ? 0.06 + rnd() * 0.09 : roll < 0.86 ? 0.16 + rnd() * 0.14 : 0.34 + rnd() * 0.2
                b.fillStyle = `rgba(${col},${a.toFixed(2)})`
                b.fillRect(x, y, 1, 1)
                if (roll >= 0.86) { // bright stars get a 1px cross halo
                    b.fillStyle = `rgba(${col},0.08)`
                    b.fillRect(x - 1, y, 3, 1); b.fillRect(x, y - 1, 1, 3)
                }
            }
        }
        const fxLayer = document.createElement('canvas')
        fxLayer.width = W; fxLayer.height = H
        {
            const f = fxLayer.getContext('2d')
            const v = f.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.45, H * 0.95)
            v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.4)')
            f.fillStyle = v
            f.fillRect(0, 0, W, H)
            f.fillStyle = 'rgba(0,0,0,0.16)'
            for (let y = 0; y < H; y += 3) f.fillRect(0, y, W, 1)
        }
        // baked ball glow — #11616: a *tight* hot halo, drawn additively under the core
        // disc. The old 24 px soft-blue sprite read as a comet smear at play scale; the
        // look page's line is "a white ball burning holes", so the halo stays compact
        // (7 px) and burns additively instead of painting a milky disc over the field.
        const GLOW_R = 7
        const glowLayer = document.createElement('canvas')
        glowLayer.width = glowLayer.height = GLOW_R * 2
        {
            const g = glowLayer.getContext('2d')
            const rg = g.createRadialGradient(GLOW_R, GLOW_R, 0, GLOW_R, GLOW_R, GLOW_R)
            rg.addColorStop(0, 'rgba(255,255,255,0.6)')
            rg.addColorStop(0.35, 'rgba(190,235,255,0.28)')
            rg.addColorStop(1, 'rgba(150,215,255,0)')
            g.fillStyle = rg
            g.fillRect(0, 0, GLOW_R * 2, GLOW_R * 2)
        }

        // Live twinkle: a few stars pulse on a slow sine keyed to sim tick, so they
        // pause with the game. Deterministic seed, draw-only — the sim is untouched.
        const twinkles = (() => {
            let s = 0x7a111
            const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
            const out = []
            for (let i = 0; i < 18; i++) {
                out.push({
                    x: CFG.wallX + 4 + Math.floor(rnd() * (W - 2 * CFG.wallX - 9)),
                    y: CFG.ceilY + 4 + Math.floor(rnd() * (182 - CFG.ceilY)),
                    warm: rnd() < 0.25,
                    speed: 0.02 + rnd() * 0.035,
                    phase: rnd() * Math.PI * 2,
                    big: rnd() < 0.3,
                })
            }
            return out
        })()

        // #7674 gap 5: the mid-field was a static void between the twinkling stars
        // and the wall. Dust motes drift through it — two parallax depths (far:
        // dimmer + slower), 1px, barely-there cool white. Positions/seeds are
        // deterministic (own LCG seed); motion keys to gs.tick so pause freezes
        // them like the twinkles. The sim never sees them.
        const motes = (() => {
            let s = 0x3c9f7
            const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
            const out = []
            for (let i = 0; i < 16; i++) {
                const far = rnd() < 0.5
                out.push({
                    x: rnd() * (W - 2 * CFG.wallX - 8),
                    y: CFG.ceilY + 10 + Math.floor(rnd() * (178 - CFG.ceilY - 10)),
                    sp: far ? 0.014 + rnd() * 0.016 : 0.038 + rnd() * 0.03,
                    ph: rnd() * Math.PI * 2,
                    far,
                })
            }
            return out
        })()

        let gs = makeGame(0)
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, toast = 0, toastMsg = '', shake = 0
        const keys = { l: false, r: false, f: false, fEdge: false }
        const evLog = []
        const parts = []
        const trail = []
        const rings = []

        const say = (m) => { toastMsg = m; toast = 110 }
        // #10411 — the break pays out in the wall's own colour language: n motes,
        // of which the first `shard` are chunky chips (lit top edge) that carry the
        // brick's colour as debris; gravity + fade live in the draw pass.
        const burst = (cx, cy, n, col, shard = 0) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.4
                parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, col, big: i < shard })
            }
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 240) evLog.splice(0, evLog.length - 240)
            for (const e of evts) {
                if (e.type === 'brick') {
                    audioController.playTone(420 + (7 - Math.min(e.row ?? 3, 7)) * 60, 0.05, 'square', 0.05)
                    // #8736 — the wall's colour language died at the moment of
                    // destruction: the break event carries no colour, so every
                    // burst was orange, red rows included. The dead brick stays
                    // in gs.bricks (alive=false), so look it up by its own centre
                    // and let the burst speak the row's colour (silver, silver).
                    const br = gs.bricks.find(b => !b.alive && e.x >= b.x && e.x < b.x + CFG.colW && e.y >= b.y && e.y < b.y + CFG.rowH)
                    const bc = br ? brickCol(br) : '#ff9d3f'
                    // #10411 — the look page names the break the vault's centrepiece:
                    // 8 motes, 3 of them chips of the brick's own colour, and a ring
                    // stamped in that colour on the dead brick's cell.
                    burst(e.x + CFG.colW / 2, e.y + CFG.rowH / 2, 8, bc, 3)
                    rings.push({ x: e.x + CFG.colW / 2, y: e.y + CFG.rowH / 2, t: 0, rgb: rgbOf(bc), a0: 0.85 })
                }
                else if (e.type === 'silverHit') { audioController.playNoise(0.04, 0.06); burst(e.x, e.y, 3, '#cfd8ff') }
                // #6992 — the gold wall answers: a low short triangle clank (below
                // the paddle's 220, softer than silver's hiss — gold is a dead
                // wall, not a dent) plus sparks in the brick's own #f8dd8c (the
                // #12905 specular tone of the #f0b400 plate). The
                // clank stream is also the cue for the dry>=60 re-aim: the grind
                // is audible, so being shaken loose reads as the game, not a ghost.
                else if (e.type === 'goldHit') { audioController.playTone(160, 0.04, 'triangle', 0.06); burst(e.x + 8, e.y + 4, 3, '#f8dd8c') }
                // #7892 — the launch is the bed's resume seam: death (playDeath)
                // and the fanfare stop it, so the next launch restarts it. Gated
                // on 'play' — handleEvents has no screen gate, and the attract
                // demo runs the same sim (the #3018 autoplay law keeps attract
                // silent). startMusic is idempotent, so a repeated launch is a
                // no-op, not a restart.
                else if (e.type === 'launch') { audioController.playSweep(360, 620, 0.12, 'square', 0.05); if (screenRef.current === 'play') audioController.startMusic('arkanoid') }
                else if (e.type === 'caught') { audioController.playTone(180, 0.08, 'triangle', 0.05) }
                // #12231 — the catch's moment runs out: a soft down-sweep, the
                // ball leaving on its own (launch's answer above is the up-sweep).
                else if (e.type === 'catchRelease') { audioController.playSweep(520, 300, 0.09, 'triangle', 0.04) }
                else if (e.type === 'capsuleDrop') { audioController.playTone(700, 0.05, 'triangle', 0.05) }
                else if (e.type === 'ballLost') { audioController.playSweep(320, 140, 0.2, 'square', 0.06) }
                else if (e.type === 'enemySpawn') { audioController.playSweep(820, 240, 0.18, 'sawtooth', 0.04) }
                else if (e.type === 'enemyTouch') { audioController.playNoise(0.12, 0.07) }
                else if (e.type === 'salvage') { audioController.playTone(520, 0.07, 'triangle', 0.05) }
                // #12317 — the Break door: B opens the exit (a rising sweep +
                // a ring stamped on the doorway), and the ball leaving through
                // it answers with the breakout sting — brighter and louder than
                // the round change's own sweep, because the 10,000 rides with
                // it. The toast lives on the 'round' event below (the same
                // tick would otherwise overwrite it).
                else if (e.type === 'doorOpen') { say('BREAK DOOR OPEN'); audioController.playSweep(300, 760, 0.3, 'square', 0.06); rings.push({ x: W - CFG.wallX, y: (e.y0 + e.y1) / 2, t: 0 }) }
                else if (e.type === 'doorExit') { audioController.playSweep(520, 1560, 0.35, 'square', 0.08); shake = 5; burst(W - CFG.wallX, e.y, 10, '#5dc8ff') }
                else if (e.type === 'door') { audioController.playTone(880, 0.09, 'triangle', 0.06) }
                else if (e.type === 'clear') { audioController.playSweep(520, 1040, 0.28, 'square', 0.07) }
                else if (e.type === 'win') { audioController.playFanfare() }
                else if (e.type === 'capsule') { say(`CAPSULE ${e.kind === '+' ? 'EXTRA LIFE' : e.kind}`); audioController.playSweep(440, 880, 0.25, 'square', 0.07) }
                else if (e.type === 'oneUp') { say('1UP'); audioController.playSweep(660, 1320, 0.22, 'square', 0.06) }
                else if (e.type === 'enemy') { audioController.playNoise(0.05, 0.05); burst(e.x, e.y, 6, '#ff5d5d') }
                else if (e.type === 'laser') audioController.playTone(960, 0.03, 'square', 0.03)
                else if (e.type === 'death') { say('LOST!'); audioController.playDeath(); shake = 8 }
                // #7877 — the seat handoff: P2 takes the Vaus on the board P1
                // left. The toast carries the seat change; the sweep is the
                // cabinet's "your turn" — brighter than the death sting under it.
                else if (e.type === 'handoff') { say(`PLAYER ${e.to + 1} — TAKE THE VAUS`); audioController.playSweep(392, 784, 0.45, 'square', 0.07); shake = 4 }
                // #7892 — 'round' fires after gs.round++, so this reads the new
                // round; the gate keeps the attract demo from staging a step
                // (setMusicStep on a stopped bed parks pendingStep, which
                // stopMusic does NOT clear — a staged step would leak into the
                // next startMusic of ANY track).
                else if (e.type === 'round') { say(e.by === 'door' ? `BREAK-OUT! ${ROUNDS[gs.round].name}` : `${ROUNDS[gs.round].name}`); audioController.playSweep(330, 660, 0.3, 'square', 0.07); if (screenRef.current === 'play') audioController.setMusicStep(bedStepForRound(gs.round)) }
                else if (e.type === 'bossEye') { audioController.playNoise(0.07, 0.07); burst(e.x, e.y, 8, '#ff5d5d'); shake = 3 }
                else if (e.type === 'bossPhase') { say('DOH FLINCHES!'); audioController.playSweep(220, 660, 0.5, 'sawtooth', 0.08) }
                else if (e.type === 'bossShoot') audioController.playTone(300, 0.05, 'sawtooth', 0.04)
                else if (e.type === 'bossThud') audioController.playTone(160, 0.06, 'square', 0.05)
                else if (e.type === 'bossDead') { say('DOH IS NO MORE!'); audioController.playSweep(200, 1400, 0.8, 'square', 0.1); shake = 10 }
                else if (e.type === 'go') audioController.playTone(520, 0.12, 'square', 0.05)
                // #12161 — the grip tightening: a rising blip brighter than the
                // brick's own tone, plus a ring on the ball. The ramp is the
                // round's tension — the player should hear it, not just feel it
                // at the paddle. The sim fires this ONLY when the step truly
                // tightened the speed (a capped step is silent), so the cue
                // never lies.
                else if (e.type === 'ramp') { audioController.playSweep(500, 900, 0.14, 'square', 0.05); const rb = gs.balls.find((x) => !x.stuck); if (rb) rings.push({ x: rb.x, y: rb.y, t: 0 }) }
                else if (e.type === 'paddle' || e.type === 'ceiling') {
                    // impact ring + low blip at the contact point — the sim events carry
                    // no coords, and the ball is within a tick of the bounce, close enough
                    audioController.playTone(e.type === 'paddle' ? 220 : 330, 0.04, 'square', 0.04)
                    const b = gs.balls[0]
                    if (b) rings.push({ x: b.x, y: b.y, t: 0 })
                }
            }
        }

        const finish = (win) => {
            const sc = gs.score
            if (win) localStorage.setItem('arkanoid.board', JSON.stringify([...board(), { score: sc, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            // #7892 — the win fanfare / death sting already stop the bed, but the
            // end-of-run seam owns the invariant: the bed belongs to the run, not
            // to the screen it ends on (#3047's law, Contra).
            audioController.stopMusic()
            overAtRef.current = performance.now()
            setMode('over')
        }

        const doSim = (inp) => {
            step(gs, inp)
            handleEvents(gs.events.splice(0))
            if (gs.end) finish(gs.end === 'win')
        }

        const tickDemo = () => {
            const run = provenRun()
            if (demoAt >= run.script.length) { gs = makeGame(0); demoAt = 0; return }
            doSim(run.script[demoAt++])
            if (gs.end) { gs = makeGame(0); demoAt = 0 }
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            // #1637 WATCH: the paddle pilot works the wall from your paddle — the
            // same decide() arkcheck grades, reading the live ball every tick.
            if (watchingRef.current) doSim(decide(gs))
            else doSim({ l: keys.l, r: keys.r, fire: keys.fEdge })
            keys.fEdge = false
        }

        // ---------------------------------------------------------------- paint ----
        // Molded-tile palettes: every brick is beveled like pressed plastic —
        // lit top/left edge, shadowed bottom/right, dimmed inner face — so the
        // field reads as tiles with mortar, not flat color bars (ART.md bar 3).
        // shade() blends toward white (f>0) or black (f<0); cached, deterministic.
        const shadeCache = new Map()
        const shade = (hex, f) => {
            const key = hex + '|' + f
            let c = shadeCache.get(key)
            if (!c) {
                const n = parseInt(hex.slice(1), 16)
                const m = (v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f))))
                c = `rgb(${m((n >> 16) & 255)},${m((n >> 8) & 255)},${m(n & 255)})`
                shadeCache.set(key, c)
            }
            return c
        }
        const brickCol = (b) => {
            if (b.kind === 'gold') return '#f0b400'
            if (b.kind === 'silver') return '#a8b6cf'
            return ROWCOL[b.row % ROWCOL.length]
        }
        // #10411 — hex → "r,g,b" so a ring stroke can tint in the brick's own colour.
        const rgbOf = (hex) => {
            const n = parseInt(hex.slice(1), 16)
            return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`
        }
        const drawBrick = (b) => {
            const main = brickCol(b)
            const x = b.x, y = b.y
            const w = CFG.colW - 1, h = CFG.rowH - 1
            ctx.fillStyle = main
            ctx.fillRect(x, y, w, h)
            // bevel: lit top + left, shadowed bottom + right
            ctx.fillStyle = shade(main, 0.5)
            ctx.fillRect(x, y, w, 1)
            ctx.fillRect(x, y + 1, 1, h - 1)
            ctx.fillStyle = shade(main, -0.42)
            ctx.fillRect(x, y + h - 1, w, 1)
            ctx.fillRect(x + w - 1, y + 1, 1, h - 2)
            // inner face: lit inner row under the bevel, dimmed body below it
            ctx.fillStyle = shade(main, 0.2)
            ctx.fillRect(x + 1, y + 1, w - 2, 1)
            ctx.fillStyle = shade(main, -0.16)
            ctx.fillRect(x + 1, y + 3, w - 2, h - 4)
            if (b.kind === 'silver') {
                // #7674 gap 4: silver read as a grey crate — flat, horizontal, and
                // the same bright value as the capsules it must be told apart from.
                // Now a machined plate: a dark groove rim insets the face and a
                // diagonal brushed sheen crosses it. Capsules are bright axis-aligned
                // bands with letters, gold is a warm horizontal streak; only silver
                // carries diagonals, so breakable-vs-pickup reads instantly. The body
                // drops one value step (#c9d4e8 -> #a8b6cf) to keep the ball and
                // capsules the brightest things on screen. Render-only; sim untouched.
                ctx.fillStyle = shade(main, -0.55)
                ctx.fillRect(x + 1, y + 1, w - 2, 1)
                ctx.fillRect(x + 1, y + h - 2, w - 2, 1)
                ctx.fillRect(x + 1, y + 2, 1, h - 4)
                ctx.fillRect(x + w - 2, y + 2, 1, h - 4)
                // brushed diagonals — stepped 45° streaks inside the groove
                ctx.fillStyle = shade(main, 0.5)
                ctx.fillRect(x + 3, y + 2, 1, 1); ctx.fillRect(x + 4, y + 3, 1, 1); ctx.fillRect(x + 5, y + 4, 1, 1)
                ctx.fillStyle = shade(main, 0.3)
                ctx.fillRect(x + 7, y + 2, 1, 1); ctx.fillRect(x + 8, y + 3, 1, 1); ctx.fillRect(x + 9, y + 4, 1, 1)
                ctx.fillStyle = shade(main, 0.5)
                ctx.fillRect(x + 11, y + 2, 1, 1); ctx.fillRect(x + 12, y + 3, 1, 1)
                // scratches that track remaining hp
                ctx.fillStyle = '#5a6884'
                if (b.hp <= 2) { ctx.fillRect(x + 4, y + 2, 1, 2); ctx.fillRect(x + 5, y + 3, 1, 1); ctx.fillRect(x + 6, y + 2, 1, 1) }
                if (b.hp <= 1) { ctx.fillRect(x + 9, y + 4, 1, 1); ctx.fillRect(x + 10, y + 3, 1, 2); ctx.fillRect(x + 11, y + 4, 1, 1) }
            } else if (b.kind === 'gold') {
                // #12905 — a riveted gold plate, not a pale brick with a scratch
                // on it. The old top-left gloss was two near-white dashes that
                // read as damage at a glance and the pale base sat on the yellow
                // row's hue. Now the face carries ONE coherent full-width
                // specular band with a shadow ridge beneath it — a polished metal
                // line catching the cabinet lights, warm (never white) — with the
                // rivets pinned above and below the band. Horizontal grammar kept:
                // only silver carries diagonals, so breakable-vs-pickup still
                // reads instantly. Render-only; sim untouched.
                ctx.fillStyle = shade(main, 0.55)
                ctx.fillRect(x + 1, y + 2, w - 2, 1)
                ctx.fillStyle = shade(main, -0.45)
                ctx.fillRect(x + 1, y + 3, w - 2, 1)
                ctx.fillStyle = shade(main, -0.5)
                ctx.fillRect(x + 2, y + 1, 1, 1)
                ctx.fillRect(x + w - 3, y + 1, 1, 1)
                ctx.fillRect(x + 2, y + 4, 1, 1)
                ctx.fillRect(x + w - 3, y + 4, 1, 1)
            }
        }
        let lastPaddleX = null
        const drawPaddle = (P) => {
            const x0 = P.x - P.w / 2
            const y0 = CFG.paddleY
            const h = CFG.paddleH
            // plated hull: lit deck plate over a darker waterline. The deck rides
            // two steps brighter than the old #16405f (#7674 gap 3): the Vaus is
            // the one object you steer, so it must read as a hero craft against
            // the plank band, not furniture — molded grammar kept (dark rim,
            // lit crown, dim face) and the ball > bricks > Vaus value order kept.
            ctx.fillStyle = '#12395c'
            ctx.fillRect(x0, y0, P.w, h)
            ctx.fillStyle = '#2f6e9e'
            ctx.fillRect(x0, y0, P.w, h - 2)
            ctx.fillStyle = '#245a83'
            ctx.fillRect(x0 + 2, y0 + h - 3, P.w - 4, 2)
            // lit rail along the top edge, brighter toward midship
            ctx.fillStyle = '#9fe0ff'
            ctx.fillRect(x0, y0, P.w, 2)
            ctx.fillStyle = '#e9f7ff'
            ctx.fillRect(x0 + 4, y0, P.w - 8, 1)
            // pink flare caps with lit tips — the Vaus side identity
            ctx.fillStyle = '#ff5db0'
            ctx.fillRect(x0, y0, 3, h)
            ctx.fillRect(x0 + P.w - 3, y0, 3, h)
            ctx.fillStyle = '#ffffff'
            ctx.fillRect(x0, y0, 3, 1)
            ctx.fillRect(x0 + P.w - 3, y0, 3, 1)
            // cockpit pod: canopy pulses on a two-frame cycle keyed to the sim tick
            ctx.fillStyle = '#12395c'
            ctx.fillRect(P.x - 5, y0 + 1, 10, h - 2)
            ctx.fillStyle = Math.floor(gs.tick / 20) % 2 === 0 ? '#e9f7ff' : '#ffffff'
            ctx.fillRect(P.x - 4, y0 + 2, 8, 2)
            ctx.fillStyle = 'rgba(93,200,255,0.7)'
            ctx.fillRect(P.x - 3, y0 + 4, 6, 1)
            // directional thruster flicker: plume trails the side the hull moves away from
            const dx = lastPaddleX === null ? 0 : P.x - lastPaddleX
            lastPaddleX = P.x
            if (dx !== 0) {
                const len = Math.floor(gs.tick / 3) % 2 === 0 ? 6 : 4
                if (dx > 0) {
                    ctx.fillStyle = 'rgba(93,200,255,0.5)'
                    ctx.fillRect(x0 - 3, y0 + 2, 3, 3)
                    ctx.fillStyle = 'rgba(93,200,255,0.25)'
                    ctx.fillRect(x0 - len, y0 + 3, len - 3, 2)
                } else {
                    ctx.fillStyle = 'rgba(93,200,255,0.5)'
                    ctx.fillRect(x0 + P.w, y0 + 2, 3, 3)
                    ctx.fillStyle = 'rgba(93,200,255,0.25)'
                    ctx.fillRect(x0 + P.w + 3, y0 + 3, len - 3, 2)
                }
            }
            // contact shadow with a cyan floor sheen — the Vaus hovers above the floor
            ctx.fillStyle = 'rgba(0,0,0,0.5)'
            ctx.fillRect(x0, y0 + h + 1, P.w, 2)
            ctx.fillStyle = 'rgba(93,200,255,0.3)'
            ctx.fillRect(x0 + 2, y0 + h + 1, P.w - 4, 1)
        }
        const drawCapsule = (c) => {
            ctx.fillStyle = CAPCOL[c.kind] || '#fff'
            ctx.fillRect(c.x - 7, c.y - 3, 14, 6)
            // bar 2 (#6800): a falling capsule is motion — a specular glint walks the
            // shell on the same 2-frame tick cycle the enemies scuttle on, so it reads
            // as a powered unit, not a dead rect. Render-only: sim never reads this.
            const frame = Math.floor(gs.tick / 8) % 2
            ctx.fillStyle = 'rgba(255,255,255,0.5)'
            ctx.fillRect(c.x - 5 + frame * 8, c.y - 2, 2, 4)
            ctx.strokeStyle = '#06121f'
            ctx.lineWidth = 1
            ctx.strokeRect(c.x - 7.5, c.y - 3.5, 14, 6)
            // #12905: the capsule's letter is a bitmap glyph too, not a 6px
            // fillText smear — 3x5 set, whole rects, integer pixels.
            const kind = c.kind === '+' ? '2P' : c.kind
            const gw = kind.length * 4 - 1
            const gx = Math.round(c.x - gw / 2)
            const gy = Math.round(c.y - 2)
            ctx.fillStyle = '#06121f'
            for (let i = 0; i < kind.length; i++) {
                const g = CAPGLYPHS[kind[i]]
                if (!g) continue
                for (let r = 0; r < 5; r++) for (let cc = 0; cc < 3; cc++) {
                    if (g[r][cc] === '1') ctx.fillRect(gx + i * 4 + cc, gy + r, 1, 1)
                }
            }
        }
        // Enemies get the same pressed-plastic grammar as the bricks — dark rim,
        // lit crown, dimmed face — so they read as molded units of the field,
        // not floating rects. Two-frame cycle keyed to the fixed tick: crab
        // scuttles its pincers/legs, sphere swaps its fins; diving ones trail an
        // ember. Render-only: physics and stateHash never read this.
        const drawEnemy = (e) => {
            const frame = Math.floor(gs.tick / 8) % 2
            const x = Math.round(e.x), y = Math.round(e.y)
            const diving = e.state === 'dive'
            if (e.kind === 'crab') {
                const main = '#ff8a5d'
                ctx.fillStyle = shade(main, -0.55)
                ctx.fillRect(x - 6, y - 5, 12, 10)
                ctx.fillStyle = main
                ctx.fillRect(x - 5, y - 4, 10, 6)
                ctx.fillStyle = shade(main, 0.45)
                ctx.fillRect(x - 5, y - 4, 10, 1)
                ctx.fillRect(x - 5, y - 3, 1, 5)
                ctx.fillStyle = shade(main, -0.4)
                ctx.fillRect(x - 5, y + 1, 10, 1)
                ctx.fillStyle = '#06121f'
                ctx.fillRect(x - 3, y - 2, 2, 2); ctx.fillRect(x + 1, y - 2, 2, 2)
                ctx.fillStyle = '#ffd23f'
                ctx.fillRect(x - 3, y - 2, 1, 1); ctx.fillRect(x + 1, y - 2, 1, 1)
                // pincers: alternating reach
                ctx.fillStyle = '#ffd23f'
                if (frame === 0) { ctx.fillRect(x - 8, y - 4, 3, 2); ctx.fillRect(x + 5, y - 4, 3, 2) }
                else { ctx.fillRect(x - 7, y - 1, 2, 2); ctx.fillRect(x + 5, y - 1, 2, 2) }
                // legs: three per side, shifting with the frame
                ctx.fillStyle = shade(main, -0.3)
                if (frame === 0) { ctx.fillRect(x - 4, y + 5, 1, 2); ctx.fillRect(x - 1, y + 5, 1, 2); ctx.fillRect(x + 2, y + 5, 1, 2) }
                else { ctx.fillRect(x - 3, y + 5, 1, 2); ctx.fillRect(x, y + 5, 1, 2); ctx.fillRect(x + 3, y + 5, 1, 2) }
                if (diving) {
                    ctx.fillStyle = frame === 0 ? '#ffd23f' : '#ff8a5d'
                    ctx.fillRect(x - 1, y + 7, 2, frame === 0 ? 3 : 2)
                }
            } else {
                const main = '#b08cff'
                ctx.fillStyle = shade(main, -0.55)
                ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = main
                ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = shade(main, 0.4)
                ctx.beginPath(); ctx.arc(x - 1.5, y - 1.5, 2, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#06121f'
                ctx.fillRect(x - 4, y - 1, 8, 2)
                ctx.fillStyle = '#e9f7ff'
                ctx.fillRect(x - 3, y - 1, 2, 1)
                // fins: swap up/down each frame
                ctx.fillStyle = shade(main, -0.35)
                if (frame === 0) { ctx.fillRect(x - 7, y + 1, 2, 3); ctx.fillRect(x + 5, y + 1, 2, 3) }
                else { ctx.fillRect(x - 7, y - 2, 2, 3); ctx.fillRect(x + 5, y - 2, 2, 3) }
                if (diving) {
                    ctx.fillStyle = frame === 0 ? '#e9f7ff' : '#b08cff'
                    ctx.fillRect(x - 1, y + 7, 2, frame === 0 ? 3 : 2)
                }
            }
        }
        const drawBoss = (bo) => {
            const x = bo.x, y = bo.y
            ctx.fillStyle = '#0a2013'
            ctx.fillRect(x - 42, y + 40, 84, 3)
            ctx.fillStyle = '#1d5c33'
            ctx.fillRect(x - 40, y + 8, 80, 32)
            ctx.beginPath(); ctx.arc(x, y + 20, 40, Math.PI, 0); ctx.fill()
            ctx.strokeStyle = 'rgba(255,255,255,0.25)'
            ctx.lineWidth = 2
            ctx.beginPath(); ctx.arc(x, y + 22, 33, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke()
            ctx.fillStyle = '#2f8f4e'
            ctx.fillRect(x - 34, y + 12, 68, 8)
            ctx.fillStyle = '#0a2013'
            ctx.fillRect(x - 26, y + 34, 52, 5)
            for (const e of bo.eyes) {
                const ex = x + e.dx, ey = y + CFG.bossH
                ctx.fillStyle = e.alive ? '#fff' : '#555'
                ctx.beginPath(); ctx.arc(ex, ey - 3, CFG.bossEyeR, 0, Math.PI * 2); ctx.fill()
                if (e.alive) { ctx.fillStyle = '#c0182a'; ctx.beginPath(); ctx.arc(ex + Math.sin(gs.tick / 30 + e.dx) * 2, ey - 3, 2.4, 0, Math.PI * 2); ctx.fill() }
                else { ctx.strokeStyle = '#900'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(ex - 3, ey - 6); ctx.lineTo(ex + 3, ey); ctx.moveTo(ex + 3, ey - 6); ctx.lineTo(ex - 3, ey); ctx.stroke() }
            }
        }
        // #12905: bitmap text on the machine's pixel voice (see GLYPHS).
        // `size` keeps its old role — nominal pixel size, scale = size/8 — so
        // every call site keeps its footprint. x stays a center anchor, y the
        // top of the glyph box. `glow` becomes a 1px drop shadow: arcade text
        // reads raised, not blurred — shadowBlur was anti-aliasing the frame
        // through the pixelated upscale (256x224 canvas).
        const text = (s, x, y, size, col, glow) => {
            // integer unit: fractional fillRect edges would re-introduce the
            // anti-aliasing this fix removes (size 8/9/7 -> 1, 26 -> 3)
            const u = Math.max(1, Math.round(size / 8))
            const str = String(s).toUpperCase()
            const wAll = (str.length * 6 - 1) * u
            const py = Math.round(y)
            const px = Math.round(x - wAll / 2)
            // drop shadow first so the face sits on top of it
            if (glow) {
                ctx.fillStyle = 'rgba(0,0,0,0.45)'
                for (let i = 0; i < str.length; i++) {
                    const g = GLYPHS[str[i]]
                    if (!g) continue
                    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
                        if (g[r][c] === '1') ctx.fillRect(px + i * 6 * u + c * u + u, py + r * u + u, u, u)
                    }
                }
            }
            ctx.fillStyle = col
            for (let i = 0; i < str.length; i++) {
                const g = GLYPHS[str[i]]
                if (!g) continue
                for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
                    if (g[r][c] === '1') ctx.fillRect(px + i * 6 * u + c * u, py + r * u, u, u)
                }
            }
        }

        const draw = () => {
            ctx.drawImage(bgLayer, 0, 0)
            // Twinkling stars — slow sine keyed to sim tick, so they freeze with pause
            for (let i = 0; i < twinkles.length; i++) {
                const t = twinkles[i]
                const a = 0.1 + 0.34 * (0.5 + 0.5 * Math.sin(gs.tick * t.speed + t.phase))
                ctx.fillStyle = t.warm ? `rgba(255,210,63,${a.toFixed(2)})` : `rgba(233,247,255,${a.toFixed(2)})`
                ctx.fillRect(t.x, t.y, t.big ? 2 : 1, t.big ? 2 : 1)
            }
            ctx.save()
            if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake -= 0.5 }

            // Top rail — the ceiling bounce is as real as the side-wall bounces, so
            // the frame says so (art pass #7667, gap 1): same gradient family as the
            // pillars, lit cap on the inner edge, notched ridges, soft drop shadow
            // into the field. Drawn BEFORE the pillars so their caps run through the
            // corners and the four rails join into one enclosure; the in-canvas score
            // and round tag seat on it like a machine's status bar below.
            // #7674 gap 2: the whole enclosure was toned one stop down (linear-light
            // halved per channel, back to sRGB — #7a1f4f→#5a1b3b, #241236→#1e122a,
            // #b34a7d→#82375b) so bricks out-read the frame and the ball stays the
            // brightest thing on screen; HUD text keeps its contrast on the rail.
            const cg = ctx.createLinearGradient(0, 0, 0, CFG.ceilY)
            cg.addColorStop(0, '#5a1b3b'); cg.addColorStop(1, '#1e122a')
            ctx.fillStyle = cg
            ctx.fillRect(0, 0, W, CFG.ceilY)
            // rail plate joints (#9589 gap 1): dark seam + mid-lit offset every 16px,
            // so the rail reads as riveted plate and not a bare band; the seams sit
            // under the in-canvas score/round tags, which draw after and keep contrast
            ctx.fillStyle = 'rgba(0,0,0,0.5)'
            for (let x = 8; x < W - 4; x += 16) ctx.fillRect(x, 1, 1, 5)
            ctx.fillStyle = 'rgba(130,55,91,0.35)'
            for (let x = 9; x < W - 3; x += 16) ctx.fillRect(x, 1, 1, 5)
            ctx.fillStyle = '#82375b'
            ctx.fillRect(0, CFG.ceilY - 2, W, 2)
            ctx.fillStyle = 'rgba(0,0,0,0.45)'
            ctx.fillRect(0, CFG.ceilY, W, 2)

            const wg = ctx.createLinearGradient(0, 0, CFG.wallX, 0)
            wg.addColorStop(0, '#5a1b3b'); wg.addColorStop(1, '#1e122a')
            ctx.fillStyle = wg
            ctx.fillRect(0, 0, CFG.wallX, H)
            // column plate architecture (#9589 gap 1): horizontal plate seams with a
            // mid-lit offset below, a rivet row with a lit head pixel on the inner
            // face, dark seam before the lit cap — structure inside the toned family,
            // not brightness (#7674's stop-down stands: bricks still out-read the frame)
            ctx.fillStyle = 'rgba(0,0,0,0.45)'
            for (let y = 12; y < H; y += 16) ctx.fillRect(1, y, 5, 1)
            ctx.fillStyle = 'rgba(130,55,91,0.35)'
            for (let y = 13; y < H; y += 16) ctx.fillRect(1, y, 5, 1)
            ctx.fillStyle = '#71294c'
            for (let y = 18; y < H - 2; y += 16) ctx.fillRect(2, y, 2, 2)
            ctx.fillStyle = '#82375b'
            for (let y = 18; y < H - 2; y += 16) ctx.fillRect(2, y, 1, 1)
            // ridged inner edge: a lit cap + dark seam, inside edge of the column
            ctx.fillStyle = '#82375b'
            ctx.fillRect(CFG.wallX - 2, 0, 2, H)
            ctx.fillStyle = 'rgba(0,0,0,0.4)'
            ctx.fillRect(CFG.wallX - 3, 0, 1, H)
            const wg2 = ctx.createLinearGradient(W - CFG.wallX, 0, W, 0)
            wg2.addColorStop(0, '#1e122a'); wg2.addColorStop(1, '#5a1b3b')
            ctx.fillStyle = wg2
            ctx.fillRect(W - CFG.wallX, 0, CFG.wallX, H)
            ctx.fillStyle = 'rgba(0,0,0,0.45)'
            for (let y = 12; y < H; y += 16) ctx.fillRect(W - 6, y, 5, 1)
            ctx.fillStyle = 'rgba(130,55,91,0.35)'
            for (let y = 13; y < H; y += 16) ctx.fillRect(W - 6, y, 5, 1)
            ctx.fillStyle = '#71294c'
            for (let y = 18; y < H - 2; y += 16) ctx.fillRect(W - 4, y, 2, 2)
            ctx.fillStyle = '#82375b'
            for (let y = 18; y < H - 2; y += 16) ctx.fillRect(W - 3, y, 1, 1)
            ctx.fillStyle = '#82375b'
            ctx.fillRect(W - CFG.wallX, 0, 2, H)
            ctx.fillStyle = 'rgba(0,0,0,0.4)'
            ctx.fillRect(W - CFG.wallX + 2, 0, 1, H)
            // corner gussets: bolted brackets where the four rails meet, lit on their
            // inner edges, so the enclosure joins as one steel frame instead of four
            // gradients mitering into quiet corners
            ctx.fillStyle = '#6e2848'
            ctx.fillRect(0, 0, 5, 5); ctx.fillRect(W - 5, 0, 5, 5)
            ctx.fillRect(0, H - 5, 5, 5); ctx.fillRect(W - 5, H - 5, 5, 5)
            ctx.fillStyle = '#82375b'
            ctx.fillRect(4, 0, 1, 5); ctx.fillRect(0, 4, 5, 1)
            ctx.fillRect(W - 5, 0, 1, 5); ctx.fillRect(W - 5, 4, 5, 1)
            ctx.fillRect(4, H - 5, 1, 5); ctx.fillRect(0, H - 5, 5, 1)
            ctx.fillRect(W - 5, H - 5, 1, 5); ctx.fillRect(W - 5, H - 5, 5, 1)

            // floor — a lit teal plank under the field, echoing the ceiling's cap +
            // shadow so the bottom reads as a lit floor/void stop, not empty space
            const FLOOR_Y = 190, FLOOR_LIP = 'rgba(93,200,255,0.55)'
            const haze = ctx.createLinearGradient(0, 150, 0, FLOOR_Y)
            haze.addColorStop(0, 'rgba(10,26,38,0)')
            haze.addColorStop(1, 'rgba(10,26,38,0.5)')
            ctx.fillStyle = haze
            ctx.fillRect(0, 150, W, FLOOR_Y - 150)
            const plank = ctx.createLinearGradient(0, FLOOR_Y, 0, H)
            plank.addColorStop(0, '#0e2230')
            plank.addColorStop(0.35, '#0a1826')
            plank.addColorStop(1, '#04080e')
            ctx.fillStyle = plank
            ctx.fillRect(CFG.wallX, FLOOR_Y, W - 2 * CFG.wallX, H - FLOOR_Y)
            ctx.fillStyle = FLOOR_LIP
            ctx.fillRect(CFG.wallX, FLOOR_Y, W - 2 * CFG.wallX, 1)
            ctx.fillStyle = 'rgba(0,0,0,0.55)'
            ctx.fillRect(CFG.wallX, FLOOR_Y + 1, W - 2 * CFG.wallX, 2)
            // plank seams — two dim horizontals, static, so the plank reads as floor
            ctx.fillStyle = 'rgba(0,0,0,0.38)'
            ctx.fillRect(CFG.wallX, FLOOR_Y + 11, W - 2 * CFG.wallX, 1)
            ctx.fillRect(CFG.wallX, FLOOR_Y + 19, W - 2 * CFG.wallX, 1)
            // deterministic grain — sparse dim speckles, static per position (no shimmer)
            for (let gy = FLOOR_Y + 6; gy < H - 1; gy += 5) {
                for (let gx = CFG.wallX + 2; gx < W - CFG.wallX - 1; gx += 7) {
                    const h = (gx * 13 + gy * 7) % 23
                    if (h < 2) {
                        ctx.fillStyle = 'rgba(93,200,255,0.16)'
                        ctx.fillRect(gx + (h * 2) % 4, gy + (h * 3) % 3, 1, 1)
                    }
                }
            }
            // bolts where the plank meets the walls
            ctx.fillStyle = '#82375b'
            ctx.fillRect(CFG.wallX, FLOOR_Y + 7, 2, 2)
            ctx.fillRect(W - CFG.wallX - 2, FLOOR_Y + 7, 2, 2)

            // #12317 — the Break door: while the B exit is up the right wall
            // carries an opening — a void through the column, lit jambs in the
            // wall's own cap colour, and a pixel arrow pointing out that
            // pulses with the tick (render-only; the sim's band is the law).
            // Drawn after the floor haze so the doorway stays crisp, and the
            // ball draws over it — the flight out reads as the ball leaving.
            if (gs.door) {
                const dy0 = gs.door.y0, dy1 = gs.door.y1
                ctx.fillStyle = '#04080e'
                ctx.fillRect(W - CFG.wallX, dy0, CFG.wallX, dy1 - dy0)
                ctx.fillStyle = 'rgba(0,0,0,0.5)'
                ctx.fillRect(W - CFG.wallX, dy0, CFG.wallX, 1)
                ctx.fillRect(W - CFG.wallX, dy1 - 1, CFG.wallX, 1)
                ctx.fillStyle = '#82375b'
                ctx.fillRect(W - CFG.wallX - 1, dy0 - 2, CFG.wallX + 1, 2)
                ctx.fillRect(W - CFG.wallX - 1, dy1, CFG.wallX + 1, 2)
                const pulse = 0.4 + 0.35 * ((gs.tick % 36) / 36)
                ctx.fillStyle = `rgba(93,200,255,${pulse.toFixed(3)})`
                const cy = (dy0 + dy1) >> 1
                const hs = [14, 10, 6, 2] // a pixel arrow: four columns of falling height, pointing out
                for (let i = 0; i < 4; i++) ctx.fillRect(W - CFG.wallX + 1 + i, cy - (hs[i] >> 1), 1, hs[i])
            }

            // Dust motes (#7674 gap 5) — the void breathes: a slow drift with a
            // slight bob, wrapping at the walls. Far layer dimmer and slower so
            // the field has depth without a single busy pixel. Frozen by pause
            // (gs.tick stops), alive during attract (the demo sim ticks).
            const mSpan = W - 2 * CFG.wallX - 8
            for (let i = 0; i < motes.length; i++) {
                const m = motes[i]
                const mx = CFG.wallX + 4 + ((m.x + gs.tick * m.sp) % mSpan)
                const my = m.y + Math.sin(gs.tick * 0.006 + m.ph) * 2.5
                ctx.fillStyle = m.far ? 'rgba(157,184,216,0.10)' : 'rgba(207,224,255,0.17)'
                ctx.fillRect(mx | 0, my | 0, 1, 1)
            }

            if (gs.boss) drawBoss(gs.boss)
            for (const b of gs.bricks) if (b.alive) drawBrick(b)
            for (const c of gs.capsules) drawCapsule(c)
            for (const e of gs.enemies) if (e.state !== 'dead') drawEnemy(e)
            for (const u of gs.bullets) {
                ctx.fillStyle = '#ffd23f'
                ctx.fillRect(u.x - 1, u.y - 3, 2, 6)
                ctx.fillStyle = '#fff8d8'
                ctx.fillRect(u.x, u.y - 2, 1, 4)
            }

            trail.push(gs.balls.map((b) => [b.x, b.y]))
            if (trail.length > 6) trail.shift()
            // #11616 — afterimages stay motion cues, not tails: small radius, low alpha
            trail.forEach((fr, i) => {
                const a = (i + 1) / trail.length
                for (const [bx, by] of fr) { ctx.fillStyle = `rgba(233,247,255,${(0.22 * a).toFixed(2)})`; ctx.beginPath(); ctx.arc(bx, by, CFG.ballR * (0.22 + 0.38 * a), 0, Math.PI * 2); ctx.fill() }
            })
            for (const r of rings) {
                r.t++
                const a = 1 - r.t / 9
                if (a <= 0) continue
                // #10411 — rings carry their source colour: a brick break tints in the
                // row's own hue at a stronger base alpha (the navy field eats 0.55);
                // paddle/ceiling rings carry no rgb and keep the white default.
                ctx.strokeStyle = `rgba(${r.rgb || '233,247,255'},${((r.a0 || 0.55) * a).toFixed(2)})`
                ctx.lineWidth = 1
                ctx.beginPath(); ctx.arc(r.x, r.y, 2 + r.t, 0, Math.PI * 2); ctx.stroke()
            }
            while (rings.length && rings[0].t >= 9) rings.shift()
            for (const b of gs.balls) {
                ctx.globalCompositeOperation = 'lighter'
                ctx.drawImage(glowLayer, b.x - GLOW_R, b.y - GLOW_R)
                ctx.globalCompositeOperation = 'source-over'
                ctx.fillStyle = '#e9f7ff'
                ctx.beginPath(); ctx.arc(b.x, b.y, CFG.ballR, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#fff'
                ctx.fillRect(b.x - 1, b.y - CFG.ballR, 2, 2)
            }
            const P = gs.paddle
            drawPaddle(P)
            // soft cyan reflection where the paddle meets the plank
            ctx.fillStyle = 'rgba(93,200,255,0.12)'
            ctx.fillRect(P.x - P.w / 2, CFG.paddleY + CFG.paddleH + 3, P.w, 5)

            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.t++; p.vy += 0.09
                // #10411 — debris falls and fades over the last 8 ticks instead of a
                // hard pop, and snaps to whole pixels: fractional fillRect antialiases
                // into a smudge on the field's pixel-snapped grid.
                ctx.globalAlpha = Math.max(0, p.t < 10 ? 1 : 1 - (p.t - 10) / 8)
                const px = p.x | 0, py = p.y | 0
                if (p.big) {
                    ctx.fillStyle = p.col; ctx.fillRect(px, py, 3, 2)
                    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(px, py, 3, 1)
                } else { ctx.fillStyle = p.col; ctx.fillRect(px, py, 2, 2) }
            }
            ctx.globalAlpha = 1
            while (parts.length && parts[0].t >= 18) parts.shift()
            ctx.restore()

            // soft vignette + scanlines, baked — the field reads as a lit panel, not a void
            ctx.drawImage(fxLayer, 0, 0)

            if (gs.mode === 2) {
                // #7877 — two ledgers on the rail: the seated pilot's score lit
                // gold, the other dimmed until it takes the seat. P2's ledger
                // reads 000000 until the handoff banks P1's final score.
                const s1 = gs.seat === 0 ? gs.score : gs.bench.score
                const s2 = gs.seat === 1 ? gs.score : 0
                text(`P1 ${String(s1).padStart(6, '0')}`, 40, 10, 8, gs.seat === 0 ? '#ffd23f' : '#8fa3d8', gs.seat === 0 ? 4 : 0)
                text(`P2 ${String(s2).padStart(6, '0')}`, W - 40, 10, 8, gs.seat === 1 ? '#ffd23f' : '#8fa3d8', gs.seat === 1 ? 4 : 0)
            } else {
                text(String(gs.score).padStart(6, '0'), 34, 10, 9, '#ffd23f', 4)
            }
            // lives as mini-Vaus glyphs — same palette as the paddle (pink caps, lit
            // cyan edge, toned hull, white cockpit), so the HUD speaks the field's language
            for (let i = 0; i < gs.lives; i++) {
                const x = 2 + i * 9, y = H - 9
                ctx.fillStyle = '#e9f7ff'; ctx.fillRect(x + 2, y, 3, 1)
                ctx.fillStyle = '#ff5db0'; ctx.fillRect(x, y + 1, 1, 3); ctx.fillRect(x + 6, y + 1, 1, 3)
                ctx.fillStyle = '#5dc8ff'; ctx.fillRect(x + 1, y + 1, 5, 1)
                ctx.fillStyle = '#2a5a7a'; ctx.fillRect(x + 1, y + 2, 5, 2)
            }
            // #7877 — the seat tag rides the lives glyphs: whose Vaus they are
            if (gs.mode === 2) text(`P${gs.seat + 1}`, 2 + gs.lives * 9 + 10, H - 3, 7, '#5dc8ff', 2)
            if (!ROUNDS[gs.round].boss) text(`${gs.round + 1}-${ROUNDS[gs.round].name.replace('ROUND ', '')}`, W / 2, 10, 8, '#dfe9ff', 3)
            else text('DOH', W / 2, 10, 9, '#ff5d5d', 5)
            // #7877 — in 2P the P2 ledger owns the top-right corner, so the power
            // tags stack below it; 1P keeps its original places.
            const pwY = gs.mode === 2 ? 20 : 10
            if (gs.power.laser === 1) text('LASER', W - 30, pwY, 7, '#ff5db0', 3)
            // #7892 — re-pointed at the live sim state: the sim never sets
            // `power.sticky`/`power.multi` (the real fields are `power.catch`,
            // and multiball IS `gs.balls.length`), so these tags were dead reads
            // that could never light. Catch = the C capsule's hold; the ball tag
            // now counts actual balls.
            if (gs.power.catch === 1) text('CATCH', W - 30, pwY, 7, '#5dff8f', 3)
            if (gs.balls.length > 1) text(`${gs.balls.length}x BALL`, W - 32, pwY + 8, 7, '#ffd23f', 3)
            if (toast > 0) { text(toastMsg, W / 2, H / 2 - 20, 10, '#e9f7ff', 6); toast-- }

            const sc = screenRef.current
            if (sc === 'attract') {
                ctx.fillStyle = 'rgba(3,3,12,0.62)'
                ctx.fillRect(0, 0, W, H)
                for (const l of attractFrame(gs.tick)) text(l.text, l.x, l.y, l.size, l.col, l.glow)
                // #7877 — the seated mode, read back on the cabinet screen. Its
                // own line above the title: never stacked into the info band, so
                // rule 6's audit (attract.js) stays the whole story down there.
                if (modeSelRef.current === 2) text('TWO PLAYERS — ALTERNATING SEATS', W / 2, 24, 8, '#5dc8ff', 4)
            }
            if (sc === 'over') {
                ctx.fillStyle = 'rgba(3,3,12,0.72)'
                ctx.fillRect(0, 0, W, H)
                const won = gs.end === 'win'
                const twoP = gs.mode === 2
                text(won ? 'DOH IS NO MORE' : 'GAME OVER', W / 2, won && twoP ? 80 : 88, won && twoP ? 14 : 16, won ? '#5dff8f' : '#ff5d5d', 10)
                if (twoP) {
                    // #7877 — the reckoning: both ledgers side by side, the
                    // higher one named. A tie is a dead heat, not a shared win.
                    const s1 = gs.seat === 0 ? gs.score : gs.bench.score
                    const s2 = gs.seat === 1 ? gs.score : 0
                    text(`P1 ${String(s1).padStart(6, '0')}  P2 ${String(s2).padStart(6, '0')}`, W / 2, 106, 9, '#e9f7ff', 3)
                    const tie = s1 === s2
                    text(tie ? 'DEAD HEAT' : `PLAYER ${s1 > s2 ? 1 : 2} WINS`, W / 2, 126, 11, tie ? '#8fa3d8' : '#ffd23f', 5)
                } else {
                    text(`SCORE ${String(gs.score).padStart(6, '0')}`, W / 2, 112, 10, '#ffd23f', 4)
                }
                if (Math.floor(gs.tick / 24) % 2 === 0) text('PRESS ANY KEY', W / 2, twoP ? 150 : 140, 9, '#e9f7ff', 4)
            }
        }

        // ---------------------------------------------------------------- loop ----
        const frame = (now) => {
            raf = requestAnimationFrame(frame)
            const dt = Math.min(now - last, 250)
            last = now
            if (pausedRef.current) return
            if (contractHoldsLoop()) { acc = 0 }
            else {
                acc += dt
                while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
            }
            draw()
            const h = hudRef.current
            // #7877 — the strip names the seated pilot in 2P; 1P is untouched.
            if (h.score) h.score.textContent = (gs.mode === 2 ? `P${gs.seat + 1} ` : '') + String(gs.score).padStart(6, '0')
            if (h.lives) h.lives.textContent = String(gs.lives)
            if (h.round) h.round.textContent = ROUNDS[gs.round].name
        }

        // ---------------------------------------------------------------- input ----
        const startPlay = () => {
            const pin = seedFromQuery()
            // #7877: the attract select seats the mode — 1P, or alternating 2P.
            gs = makeGame(pin != null ? pin >>> 0 : 0, modeSelRef.current)
            watchingRef.current = false // #1637 a new run starts with the paddle in your hand
            setWatching(false)
            setMode('play')
            // #7892 — Escape toggles `paused` ungated (any screen), so a pause
            // parked on the attract/over screen would ride into the fresh run
            // with the bed ducked under the overlay. A run always starts awake.
            setPaused(false)
            say(modeSelRef.current === 2 ? 'PLAYER 1 — BREAK THE WALLS' : ROUNDS[0].name)
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
            // #7892 — the bed starts with the run (the press that starts it has
            // already unlocked the audio — #3018). The explicit step overwrites
            // any pendingStep leaked by a stopped-bed setMusicStep, so round 1
            // always plays at base tempo.
            audioController.startMusic('arkanoid')
            audioController.setMusicStep(bedStepForRound(0))
        }
        const onKeyDown = (ev) => {
            if (ev.code === 'ArrowLeft') keys.l = true
            if (ev.code === 'ArrowRight') keys.r = true
            if (ev.code === 'Space') { keys.f = true; keys.fEdge = true }
            if (ev.code === 'Escape' || ev.code === 'Backquote') { ev.preventDefault(); setPaused((p) => !p) }
            if (screenRef.current === 'attract') {
                // #7877 — 1/2 seat the mode at attract instead of starting; any
                // other key starts with the seated mode (pills mirror this on touch).
                if (ev.code === 'Digit1' || ev.code === 'Numpad1') { pickMode(1); return }
                if (ev.code === 'Digit2' || ev.code === 'Numpad2') { pickMode(2); return }
                startPlay(); return
            }
            if (screenRef.current === 'over' && performance.now() - overAtRef.current > 900) { startPlay(); return }
            // #1637 WATCH: Y hands the wall to the prover; any driving key takes it back.
            if (isWatchKey(ev)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(ev)) { watchingRef.current = false; setWatching(false); playWatchStop() }
        }
        const onKeyUp = (ev) => {
            if (ev.code === 'ArrowLeft') keys.l = false
            if (ev.code === 'ArrowRight') keys.r = false
            if (ev.code === 'Space') keys.f = false
        }
        const onPad = (ev) => {
            const d = ev.detail
            if (!d) return
            keys.l = !!d.left; keys.r = !!d.right
            if (d.action) keys.fEdge = true
            if (screenRef.current === 'attract') startPlay()
        }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        window.addEventListener('virtualcontrols', onPad)

        // ------------------------------------------------------------- DEV hook ----
        if (import.meta.env.DEV) {
            window.__arkTest = {
                state: () => gs,
                hash: () => stateHash(gs),
                step: (n = 1) => { for (let i = 0; i < n; i++) doSim({ l: false, r: false, fire: false }) },
                stepWith: (inp) => doSim(inp),
                watching: () => watchingRef.current, // #1637 watchcheck: is the prover clearing?
                setKeys: (k) => { keys.l = !!k.l; keys.r = !!k.r; if (k.f) keys.fEdge = true },
                plan: (seed = 0, opts) => plan(seed, opts),
                restart: (mode = 1) => { gs = makeGame(0, mode) }, // #7877: mode 2 seats the alternation
                setRound: (n) => { gs.round = n; gs.clearAt = 0; gs.bricks = []; const R = ROUNDS[n]; if (!R.boss) { let id = 0; for (let r = 0; r < R.rows.length; r++) for (let c = 0; c < R.rows[r].length; c++) { const ch = R.rows[r][c]; if (ch === '.') continue; gs.bricks.push({ id: id++, col: c, row: r, x: CFG.wallX + c * CFG.colW, y: CFG.ceilY + r * CFG.rowH, kind: ch === 'g' ? 'gold' : ch === 's' ? 'silver' : 'normal', hp: ch === 's' ? 3 : 1, alive: true, capsule: 'LSDCB+E'.includes(ch) ? ch : null }) } } },
                events: () => evLog,
                probe: () => ({
                    tick: gs.tick, screen: screenRef.current, score: gs.score, lives: gs.lives, round: gs.round,
                    mode: gs.mode, seat: gs.seat, benchScore: gs.bench ? gs.bench.score : null, // #7877
                    modeSel: modeSelRef.current, // #7877: the attract select, before a run seats it
                    speed: speedOf(gs), // #12161: the grip the ball answers to right now
                    door: gs.door ? gs.door.y0 : null, // #12317: the Break exit's band top, or null
                    hash: stateHash(gs), paddle: gs.paddle.x,
                    ball: gs.balls[0] ? { x: gs.balls[0].x, y: gs.balls[0].y, vx: gs.balls[0].vx, vy: gs.balls[0].vy, stuck: !!gs.balls[0].stuck } : null,
                }),
                gameTime: () => gs.tick / 60,
            }
            mountDbg('arkanoid')
            let prevA = false
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'arkanoid',
                buttons: ['left', 'right', 'a'],
                reset: (seed, mode = 1) => { // #7877: mode 2 seats the alternation for QA drivers
                    gs = makeGame(seed >>> 0, mode)
                    evLog.length = 0; parts.length = 0
                    keys.l = keys.r = keys.f = keys.fEdge = false
                    prevA = false; demoAt = 0
                    setMode('play')
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; return }
                    const fire = !!pad.a && !prevA
                    prevA = !!pad.a
                    doSim({ l: !!pad.left, r: !!pad.right, fire })
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: gs.end !== null,
                    seed: gs.seed, lives: gs.lives, round: gs.round,
                    mode: gs.mode, seat: gs.seat, // #7877 — additive; the contract reads tick/score/done/hash
                    speed: speedOf(gs), // #12161 — additive, like mode/seat: the QA drivers can read the grip
                    door: gs.door ? gs.door.y0 : null, // #12317 — additive: the QA drivers can read the open exit
                    paddle: gs.paddle.x, hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
        }

        // #1473 seedpin: every build reports the run's seed so a filed feedback
        // note replays the exact board; the sim is pure, so seedFromQuery at
        // startPlay reproduces it tick for tick.
        exposeFeedbackState(() => ({
            tick: gs.tick, score: gs.score, done: gs.end !== null,
            seed: gs.seed, lives: gs.lives, round: gs.round,
        }))

        last = performance.now()
        raf = requestAnimationFrame(frame)
        return () => {
            cancelAnimationFrame(raf)
            audioController.stopMusic() // #7892 — the bed belongs to the run; leaving the title stops it (#2336)
            unexposeFeedbackState()
            if (canvas.parentNode === wrap) wrap.removeChild(canvas)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('virtualcontrols', onPad)
            if (import.meta.env.DEV) { unmountDbg('arkanoid'); unexposeGame(); delete window.__arkTest }
        }
    }, [setMode, pickMode])

    // #4368 — the stage fits the viewport, not just the width cap (the #3460
    // doctrine, same shape as Smash TV): the bare max-w chain caps WIDTH only,
    // so short landscape windows spill the canvas past top and bottom and push
    // the SCORE/ROUND/LIVES strip below the fold. fitStage answers the widest
    // box that fits BOTH axes. Width passes raw (this root has no p-4 band like
    // Asteroids') so portrait phones answer w-full's old number unchanged;
    // height gives 32px — the HUD strip row plus headroom.
    useEffect(() => {
        const fit = () => {
            const wrap = stageRef.current
            const parent = wrap?.parentElement
            if (!parent) return
            const sw = fitStage(parent.clientWidth, parent.clientHeight - 32, 256 / 224, 640)
            if (sw > 0) {
                wrap.style.width = `${sw}px`
                wrap.style.height = `${sw * 224 / 256}px`
            }
        }
        fit()
        window.addEventListener('resize', fit)
        return () => window.removeEventListener('resize', fit)
    }, [])

    useEffect(() => { pausedRef.current = paused }, [paused])

    // #7892 — pause DUCKS the bed, never stops it: resume rides the launch
    // seam untouched. One effect covers both pause paths (the ungated Escape
    // toggle and the overlay's onResume) because both flip `paused`. The
    // screenRef gate keeps it off the attract/over beds (there is none there —
    // but the duck must not stage a level change into a stopped engine), and
    // setMusicLevel clamps and tolerates a null context.
    useEffect(() => {
        if (screenRef.current === 'play') audioController.setMusicLevel(paused ? 0.15 : 1)
    }, [paused])

    const entry = GAMES.find((g) => g.label === 'ARKANOID')

    return (
        <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#050510] select-none">
            <div ref={stageRef} className="relative w-full max-w-[640px] aspect-[256/224] shadow-[0_0_40px_rgba(122,31,79,0.35)]" />
            <div className="flex gap-6 mt-2 text-[11px] font-mono tracking-widest text-[#8fa3d8]">
                <span>SCORE <span ref={setHud('score')} className="text-[#ffd23f]">000000</span></span>
                <span><span ref={setHud('round')} className="text-[#e9f7ff]">ROUND 1</span></span>
                <span>LIVES <span ref={setHud('lives')} className="text-[#5dc8ff]">3</span></span>
            </div>
            {/* #1637 WATCH — the prover clears the wall; any key takes over. */}
            {screen === 'play' && watching && (
                <WatchToast className="absolute z-50" />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button.
                #7877 — the mode select rides in the same row: two pills seat 1P or
                the alternating 2P (tap seats, it never starts — buttons keep their
                own semantics under #430 tap-to-start, and the start tap then uses
                the seated mode). One row keeps the cluster's footprint, so the
                attract prompt above stays unstacked on a phone. */}
            {/* #7877 — the mode select rides the WATCH row (tap seats, never
                starts); WATCH stays the row's first child so the watchphone
                gate's window above the attract button keeps its anchors. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex flex-col items-center gap-2 pointer-events-none" style={{ bottom: '24%' }}>
                    <span className="text-emerald-200/70 font-mono text-[11px] tracking-widest">{WATCH_ATTRACT_HINT}</span>
                    <div className="flex items-center gap-2 pointer-events-auto">
                        <AttractWatchButton />
                        {[1, 2].map((m) => (
                            <button
                                key={m}
                                data-mode-pill={m}
                                title={m === 1 ? 'one pilot' : 'two pilots, alternating seats'}
                                className={`select-none rounded-full border-2 font-mono font-bold tracking-widest transition-all ${modeSel === m ? 'bg-cyan-400 border-cyan-100 text-cyan-950 shadow-lg' : 'bg-white/10 border-white/30 text-slate-200'}`}
                                style={{ minWidth: 56, height: 44, fontSize: 13, padding: '0 12px', touchAction: 'none' }}
                                onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); pickMode(m) }}
                            >
                                {m === 1 ? '1P' : '2P'}
                            </button>
                        ))}
                        <AttractWatchButton />
                    </div>
                </div>
            )}
            {screen === 'play' && !paused && (<div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}><WatchButton on={watching} /></div>)}
            <VirtualControls visible={screen === 'play' && !paused} />
            {paused && <PauseOverlay game={entry} onResume={() => setPaused(false)} />}
        </div>
    )
}

export default ArkanoidGame
