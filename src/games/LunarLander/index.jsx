// LUNAR LANDER — the cabinet shell. Atari's 1979 vector classic: fly the gold
// lander down with axis thrust and a stick, set it on a lit pad at walking pace,
// relight and catch the orbiter to refuel, and take the next terrain with a
// bigger multiplier. All art and audio are synthesized at runtime — see art.js /
// AudioController — there are no assets.
//
// Layout: 1. setup 2. events/juice 3. render 4. loop 5. input 6. DEV hook
// + DebugKit 7. React.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { makeGame, step, stateHash, CFG, ORBIT_Y, TARGET_CYCLES, W, H, padSpan, snapshotGame, restoreGame } from './sim.js'
import { attractFrame, DIM } from './attract.js'
import { terrainY, WORLD_W, PAD_SLOTS, STEP } from './terrain.js'
import { plan, decide } from './planner.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { policyProbs, mulberry32, sampleAction, obsFrom, actionVector, ACTION_VECS,
    HEAT_XS, HEAT_VXS, HEAT_EPISODES } from './policy.js'
import { makeStars, makeCam, drawStars, drawTerrain, drawLander, drawOrbiter, drawGlyphText, glyphWidth } from './art.js'

const SIM_MS = 1000 / 60
const REPLAY_PATH = 'replays/lander-ppo.json'
const POLICIES = ['v3', 'v2', 'dagger6', 'bc1k', 'clone1k', 'clone1k-noisy']
const policyName = () => {
    const p = new URLSearchParams(window.location.search).get('policy')
    return POLICIES.includes(p) ? p : 'v3'
}
const policyPath = (name) => `replays/lander-policy-${name}.json`
const gravityScale = () => {
    const g = parseFloat(new URLSearchParams(window.location.search).get('gravity'))
    return Number.isFinite(g) && g > 0 ? g : 1
}
const GRAV_BASE = CFG.gravity
const replayRequested = () => new URLSearchParams(window.location.search).get('replay') === '1'
const labRequested = () => new URLSearchParams(window.location.search).get('lab') === '1'
const PAD_MARKS = PAD_SLOTS.map((s) => ({ cx: s.i * STEP, val: s.val }))
const PAD_COL = HEAT_XS.map((x) => PAD_MARKS.find((p) => Math.abs(x - p.cx) <= 15) || null)
const heatColor = (t) => `rgb(${Math.round(255 - 198 * t)},${Math.round(93 + 118 * t)},${Math.round(93 - 10 * t)})`
const LAB_CYCLE = [[96, 0], [272, -15], [512, 20], [752, -30], [928, 10], [200, 35],
                  [650, -40], [350, 5], [850, 25], [512, -40]]
let cachedRun = null
const provenRun = () => { if (!cachedRun) cachedRun = plan({ seed: 0 }); return cachedRun }

const LunarLanderGame = () => {
    const stageRef = useRef(null)
    const rootRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the proven pilot flies the legs
    const watchingRef = useRef(false)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hud = useRef({})
    const setHud = (k) => (el) => { hud.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('lander.board') || '[]') } catch { return [] } }

    const labMode = labRequested()
    const [labInfo, setLabInfo] = useState(null)
    const [labX, setLabX] = useState(512)
    const [labVx, setLabVx] = useState(0)
    const [labCycle, setLabCycle] = useState(-1)
    const [heatRows, setHeatRows] = useState(null)
    const labCfgRef = useRef({ x: 512, vx: 0, seed: 7, restart: 0 })
    const fly = (x, vx) => {
        setLabX(Math.round(x)); setLabVx(Math.round(vx))
        const c = labCfgRef.current
        labCfgRef.current = { ...c, x, vx, restart: c.restart + 1 }
    }
    const cycle = () => {
        const i = (labCycle + 1) % LAB_CYCLE.length
        setLabCycle(i)
        fly(...LAB_CYCLE[i])
    }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.lunarLanderStage = '1'
        canvas.width = W; canvas.height = H
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        // #3572 — CRT phosphor dressing (visual only, no sim change): a quarter-res
        // buffer for cheap additive bloom, and a cached vignette gradient. The 1979
        // cabinet's vector tube bloomed, darkened at the corners and ran scanlines.
        const bloom = document.createElement('canvas')
        bloom.width = Math.max(1, W >> 2); bloom.height = Math.max(1, H >> 2)
        const bctx = bloom.getContext('2d')
        const vignette = ctx.createRadialGradient(
            W / 2, H / 2, Math.min(W, H) * 0.38, W / 2, H / 2, Math.max(W, H) * 0.72)
        vignette.addColorStop(0, 'rgba(0,0,0,0)')
        vignette.addColorStop(1, 'rgba(0,0,0,0.55)')
        // #5190 — the sky is a gradient, not a flat void: near-black zenith,
        // thickening toward the horizon lift just above the ridge. Cached once
        // per mount. Kept darker in the corners — the CRT vignette gate measures
        // corner/centre luminance and the corners must stay darker.
        const skyGrad = ctx.createLinearGradient(0, 0, 0, H)
        skyGrad.addColorStop(0, '#060a16')
        skyGrad.addColorStop(0.55, '#0a0e20')
        skyGrad.addColorStop(0.82, '#0c1124')
        skyGrad.addColorStop(1, '#05070d')
        // Earthrise: the game stands ON the moon, so the sky gets our home planet —
        // a small blue marble, not a second moon (art pass #6766). Lit from the
        // upper left, two cloud swirls, a thin air rim on the limb. Peak brightness
        // stays below the old moon disc's (242,247,255) so the CRT vignette gate
        // (corner and centre luminance) is untouched.
        const earthX = W * 0.72, earthY = H * 0.30
        const earthGlow = ctx.createRadialGradient(earthX, earthY, 0, earthX, earthY, 19)
        earthGlow.addColorStop(0, 'rgba(110,160,235,0.30)')
        earthGlow.addColorStop(0.55, 'rgba(90,140,215,0.10)')
        earthGlow.addColorStop(1, 'rgba(70,120,200,0)')
        const earthDisc = ctx.createRadialGradient(earthX - 3, earthY - 3, 0, earthX, earthY, 10)
        earthDisc.addColorStop(0, '#cfe6ff')
        earthDisc.addColorStop(0.45, '#5f9be0')
        earthDisc.addColorStop(0.78, '#2c5da8')
        earthDisc.addColorStop(1, '#122f5c')

        const gsScale = gravityScale()
        const scaledLab = (labRequested() || replayRequested()) && gsScale !== 1
        if (scaledLab) CFG.gravity = GRAV_BASE * gsScale

        let gs = makeGame(0)
        let stars = makeStars(0)
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, toast = 0, toastMsg = '', shake = 0, flash = 0
        let finishedGs = null // #11501 — finish() fires once per run object; batched
        //  step() (the DEV hook, QA bots) must not re-write the board per leftover step.
        //  Every restart does `gs = makeGame(...)`, so a new object resets the guard.
        let zoom = false
        let engineTick = 0
        const held = new Set()
        const evLog = []
        const parts = []
        let thrustVis = false

        const replayOn = replayRequested()
        let replay = null, replayIdx = 0, replayFailed = false
        if (replayOn) {
            fetch(`${import.meta.env.BASE_URL}${REPLAY_PATH}`)
                .then((r) => { if (!r.ok) throw new Error(`replay http ${r.status}`); return r.json() })
                .then((rec) => {
                    replay = rec; replayIdx = 0
                    gs = makeGame(rec.seed)
                    stars = makeStars(rec.seed)
                    parts.length = 0
                    setMode('play')
                })
                .catch(() => { replayFailed = true })
        }

        const labOn = labRequested()
        let labPolicy = null, labFailed = false, labRng = mulberry32(7), labHold = 0, labRestart = -1
        let heatWorker = null

        const startLabFlight = () => {
            const c = labCfgRef.current
            gs = makeGame(c.seed)
            gs.x = Math.max(20, Math.min(WORLD_W - 20, c.x))
            gs.vx = c.vx
            stars = makeStars(c.seed)
            parts.length = 0
            shake = 0; flash = 0; zoom = false
            labRng = mulberry32((c.seed ^ Math.imul(Math.round(gs.x), 7919)
                ^ Math.imul(Math.round(c.vx * 97) + 4096, 104729)) >>> 0)
            labHold = 0
            if (screenRef.current !== 'play') setMode('play')
        }

        if (labOn) {
            const applyHeat = (h) => setHeatRows(h.vxs.map((v, vi) => ({
                v,
                cells: h.xs.map((x, xi) => ({ x, pads: h.grid[vi][xi],
                    col: heatColor(h.grid[vi][xi] / HEAT_EPISODES) })),
            })))
            const runHeatWorker = (pol) => {
                setHeatRows(HEAT_VXS.map((v) => ({
                    v, cells: HEAT_XS.map((x) => ({ x, pads: null, col: '#141b2b' })),
                })))
                heatWorker = new Worker(new URL('./heatWorker.js', import.meta.url), { type: 'module' })
                heatWorker.onmessage = (e) => {
                    const d = e.data
                    if (d.done) { heatWorker.terminate(); heatWorker = null; return }
                    setHeatRows((rows) => rows && rows.map((row, vi) => vi !== d.vi ? row : ({
                        v: row.v,
                        cells: row.cells.map((c, xi) => xi !== d.xi ? c
                            : { x: c.x, pads: d.pads, col: heatColor(d.pads / HEAT_EPISODES) }),
                    })))
                }
                heatWorker.postMessage({ policy: pol, gravity: gsScale,
                    xs: HEAT_XS, vxs: HEAT_VXS, episodes: HEAT_EPISODES })
            }
            fetch(`${import.meta.env.BASE_URL}${policyPath(policyName())}`)
                .then((r) => { if (!r.ok) throw new Error(`policy http ${r.status}`); return r.json() })
                .then((pol) => {
                    labPolicy = pol
                    setLabInfo({ name: pol.name || policyName(), pad_rate: pol.pad_rate })
                    startLabFlight()
                    if (gsScale === 1) {
                        fetch(`${import.meta.env.BASE_URL}replays/lander-heat-${pol.name}.json`)
                            .then((r) => { if (!r.ok) throw new Error(`heat http ${r.status}`); return r.json() })
                            .then(applyHeat)
                            .catch(() => runHeatWorker(pol))
                    } else {
                        runHeatWorker(pol)
                    }
                })
                .catch(() => { labFailed = true })
        }

        const say = (m) => { toastMsg = m; toast = 160 }

        const burst = (x, y, n, col, speed, life) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2
                const v = speed * (0.3 + Math.random())
                parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.5 + Math.random()), col })
            }
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 260) evLog.splice(0, evLog.length - 260)
            for (const e of evts) {
                if (e.type === 'land') {
                    audioController.playSweep(440, 660, 0.18, 'square', 0.08)
                    audioController.playTone(880, 0.14, 'square', 0.07)
                    say(e.pad ? `TOUCHDOWN ${e.pad} PAD  +${e.pts}` : 'TOUCHDOWN  +POINTS')
                    burst(gs.x, gs.y - 10, 14, '#c9b06a', 26, 28)
                } else if (e.type === 'launch') {
                    audioController.playNoise(0.5, 0.07)
                } else if (e.type === 'dock') {
                    audioController.playFanfare(); flash = 14
                    say(`DOCKED — +${200 * (e.mult - 1)} · MULTIPLIER ×${e.mult}`)
                } else if (e.type === 'crash') {
                    audioController.playNoise(0.4, 0.13)
                    audioController.playSweep(200, 55, 0.5, 'sawtooth', 0.1)
                    shake = 14; flash = 10
                    say(e.why === 'slope' ? 'CRASH — SLOPE' : e.why === 'impact' ? 'CRASH — TOO FAST' : e.why === 'tilt' ? 'CRASH — TIPPED' : e.why === 'climb' ? 'CRASH — CLIPPED' : 'CRASH — DRIFT')
                    burst(e.x, e.y, 46, '#ffb050', 60, 42)
                    burst(e.x, e.y, 22, '#ff5030', 34, 30)
                } else if (e.type === 'fuelout') {
                    audioController.playTone(220, 0.25, 'square', 0.09)
                    say('FUEL EMPTY')
                } else if (e.type === 'respawn') {
                    stars = makeStars(gs.seed + gs.terrainIdx)
                } else if (e.type === 'stranded') {
                    audioController.playDeath(); say('STRANDED — NO FUEL TO LEAVE ORBIT')
                } else if (e.type === 'win') { audioController.playFanfare(); flash = 18 }
                else if (e.type === 'over' && !e.win) audioController.playDeath()
            }
        }

        const finish = () => {
            if (finishedGs === gs) return
            finishedGs = gs
            const sc = Math.round(gs.score)
            // #11501 — the cabinet remembers every player run, not just wins:
            // a stranded pilot who banked 1200 still earned a slot. Machine
            // modes never write — the attract demo loops the planner's scripted
            // win every few minutes and would own the board, and replays/RL
            // lab flights aren't the player's score either. Zero-point runs
            // (instant crash) are noise, not a score.
            const machine = screenRef.current === 'attract' || labOn || (replayOn && !replayFailed)
            // #13208 scout r2 — the demo actually loops now. finish() used to
            // flip the mode to 'over' even for the attract demo, which made
            // tickDemo's reset unreachable (the rAF loop stops calling it the
            // moment the mode leaves 'attract'): leave the cabinet alone and
            // the planner's campaign won around the 2-minute mark, then the
            // demo died on a SCORE 000000 end card until a key touched it.
            // In attract the ended game is reset here and the demo keeps
            // flying — the win fanfare already rang through handleEvents.
            if (screenRef.current === 'attract') {
                gs = makeGame(0); demoAt = 0; stars = makeStars(0)
                return
            }
            if (!machine && sc > 0) localStorage.setItem('lander.board', JSON.stringify([...board(), { score: sc, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            setMode('over')
        }

        const doSim = (inp) => {
            step(gs, inp)
            handleEvents(gs.events.splice(0))
            if (gs.end) finish()
        }

        const tickDemo = () => {
            const run = provenRun()
            if (demoAt >= run.script.length) { gs = makeGame(0); demoAt = 0; stars = makeStars(0) }
            doSim(run.script[demoAt++])
            if (gs.end) { gs = makeGame(0); demoAt = 0; stars = makeStars(0) }
            thrustVis = !!run.script[demoAt - 1]?.thrust && gs.fuel > 0
        }

        const computeInput = () => {
            const rot = (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0)
            const thrust = held.has('ArrowUp') || held.has('Space') || held.has('KeyZ')
            thrustVis = thrust && gs.fuel > 0 && gs.phase !== 'crashed'
            if (thrustVis && gs.fuel > 0 && (gs.phase === 'descent' || gs.phase === 'ascent')) {
                engineTick++
                if (engineTick % 5 === 0) audioController.playNoise(0.09, 0.028)
            }
            return { rot, thrust }
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (labOn && !labFailed) {
                if (!labPolicy) return
                if (labCfgRef.current.restart !== labRestart) { labRestart = labCfgRef.current.restart; startLabFlight() }
                if (gs.phase === 'landed' || gs.phase === 'crashed') {
                    labHold++
                    if (labHold > 90) startLabFlight()
                    return
                }
                const probs = policyProbs(labPolicy, obsFrom(gs))
                const [rot, thrust] = actionVector(labPolicy, sampleAction(probs, labRng))
                thrustVis = thrust && gs.fuel > 0 && gs.phase !== 'crashed'
                doSim({ rot, thrust })
                return
            }
            if (replayOn && !replayFailed) {
                if (sc !== 'play' || !replay) return
                const [rot, thrust] = ACTION_VECS[replay.actions[replayIdx]] || [0, false]
                if (replayIdx < replay.actions.length) replayIdx++
                thrustVis = thrust && gs.fuel > 0 && gs.phase !== 'crashed'
                doSim({ rot, thrust })
                return
            }
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            // #1637 WATCH: planner.decide(gs) — the same pilot landercheck lands
            // the five-mission chain with, reading the live altitude every tick.
            if (watchingRef.current) {
                const inp = decide(gs)
                thrustVis = inp.thrust && gs.fuel > 0 && gs.phase !== 'crashed'
                doSim(inp)
            } else doSim(computeInput())
        }

        // ------------------------------------------------------------- render ----
        // #8879 art pass — one stroke language, finished: every player-facing
        // surface (attract title, cycling rules, touchdown/crash toasts,
        // end-of-run stats) rides the beam glyph now, the same tube that drew
        // the HUD in #7902 and the terrain before it. y is the glyph top, as
        // drawGlyphText and the attractcheck clip audit read it.
        const text = (s, x, y, size, col, glow = 0, align = 'center') =>
            drawGlyphText(ctx, s, x, y, size, col, glow, align)

        // the RL-lab / replay instrumentation keeps system type: policy names
        // are arbitrary strings the charset can't promise, and this chrome
        // belongs to the harness, not the cabinet.
        const chromeText = (s, x, y, size, col, glow = 0) => {
            ctx.font = `bold ${size}px monospace`; ctx.textAlign = 'center'
            if (glow) { ctx.shadowColor = col; ctx.shadowBlur = glow }
            ctx.fillStyle = col; ctx.fillText(s, x, y); ctx.shadowBlur = 0
        }



        const drawWorld = () => {
            const cam = makeCam(zoom && screenRef.current === 'play')
            const camX = cam.clampX(gs.x)
            const camY = cam.clampY(Math.min(gs.y, 200))
            ctx.save()
            if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake -= 0.7 }
            drawStars(ctx, stars, camX, gs.tick)
            // faint horizon atmosphere — a soft band of light just above the
            // ridge, so the sky thickens with distance instead of snapping to the
            // black void. Anchored to the mean terrain height, drawn behind the
            // line work (visual only — the sim owns the rules).
            {
                let rs = 0; const tp = gs.terrain.pts
                for (let i = 0; i < tp.length; i++) rs += tp[i]
                const ridgeY = rs / tp.length
                const top = cam.py(ridgeY + 120, camY), bot = cam.py(ridgeY - 4, camY)
                // #6769 — the band is cosmetic; it must never be able to kill a
                // frame. Refuse to build the gradient unless both edges are finite
                // (a corrupted heightmap yields NaN here, not a throw).
                if (Number.isFinite(top) && Number.isFinite(bot)) {
                    const hz = ctx.createLinearGradient(0, top, 0, bot)
                    hz.addColorStop(0, 'rgba(110,170,255,0)')
                    hz.addColorStop(0.65, 'rgba(120,180,255,0.11)')
                    hz.addColorStop(1, 'rgba(110,170,255,0)')
                    ctx.fillStyle = hz
                    ctx.fillRect(0, top, W, bot - top)
                }
            }
            // the orbit line: a faint dashed rail where the orbiter runs
            ctx.strokeStyle = 'rgba(140,170,230,0.25)'
            ctx.setLineDash([4, 6])
            ctx.beginPath(); ctx.moveTo(0, cam.py(ORBIT_Y, camY)); ctx.lineTo(W, cam.py(ORBIT_Y, camY)); ctx.stroke()
            ctx.setLineDash([])
            // #3571 — pad latch: while the descent holds all three feet over
            // one pad, that pad answers (hot bar + pulsing tag). Mirrors the
            // sim's own predicate via padSpan — visual only, zero rules.
            drawTerrain(ctx, gs.terrain, cam, camX, camY,
                gs.phase === 'descent' ? padSpan(gs) : null, gs.tick)
            drawOrbiter(ctx, gs, cam, camX, camY)
            if (gs.phase !== 'crashed' && gs.phase !== 'landed') drawLander(ctx, gs, cam, camX, camY, thrustVis, gs.tick)
            if (gs.phase === 'landed') drawLander(ctx, gs, cam, camX, camY, thrustVis, gs.tick)
            // particles (visual juice only — the sim owns the rules)
            for (let i = parts.length - 1; i >= 0; i--) {
                const p = parts[i]
                p.x += p.vx / 60; p.y += p.vy / 60; p.vy -= CFG.gravity * 0.35 / 60; p.life--
                if (p.life <= 0) { parts.splice(i, 1); continue }
                ctx.fillStyle = p.col
                ctx.globalAlpha = Math.min(1, p.life / 24)
                ctx.fillRect(cam.px(p.x, camX) - 1, cam.py(p.y, camY) - 1, 2, 2)
                ctx.globalAlpha = 1
            }
            ctx.restore()
            if (flash > 0) { ctx.fillStyle = `rgba(255,220,140,${flash * 0.016})`; ctx.fillRect(0, 0, W, H); flash -= 0.6 }
        }

        const drawHud = () => {
            // #3566's one-line rule for attract: the demo lives in the frame, the
            // title owns the band — the live SCORE/LEM readouts of a demo nobody
            // steers stay home in play mode, where the real score lives.
            if (screenRef.current !== 'attract') {
                // #7902 — beam glyphs, not system type: the cabinet drew its
                // numerals with the same beam as the terrain, and so do we
                drawGlyphText(ctx, `SCORE ${String(Math.round(gs.score)).padStart(6, '0')}`, W / 2, 5, 10, '#e9f7ff', 2, 'center')
                drawGlyphText(ctx, `×${gs.mult}  LEM ${gs.cycle}/${TARGET_CYCLES}`, W / 2, 19, 8, '#8fa3d8', 0, 'center')
            }
            // #3566 — the landing gauges ride the centred banner, not the corners:
            // the FEEDBACK/PADS chrome covers the corner zones at every viewport,
            // and the corner readouts were exactly the numbers that matter at
            // touchdown. One measured token row under the score line; the centre
            // column is chrome-free. Attract shows the title, not live gauges of
            // a demo nobody steers.
            if (screenRef.current === 'play') {
                const alt = Math.max(0, Math.round(gs.y - 10 - terrainY(gs.terrain.pts, gs.x)))
                const hz = Math.round(gs.vx)
                const vt = Math.round(gs.vy)
                const tokens = [
                    [`FUEL ${String(Math.round(gs.fuel)).padStart(3, '0')}`, gs.fuel < 25 ? ((gs.tick >> 3) % 2 ? '#ff5d5d' : '#ffd76b') : '#ffd76b'],
                    [`ALT ${String(alt).padStart(3, '0')}`, '#e9f7ff'],
                    // #10970 — the row is beam glyphs that redden on a failed gate
                    // (look page): the OK state sits in the same beam white as ALT,
                    // not a mint green the cabinet's palette never declares.
                    [`VERT ${vt > 0 ? '+' : ''}${vt}`, Math.abs(vt) > CFG.softVert ? '#ff5d5d' : '#e9f7ff'],
                    [`HORIZ ${hz > 0 ? 'R' : hz < 0 ? 'L' : '-'} ${Math.abs(hz)}`, Math.abs(hz) > CFG.softHoriz ? '#ff5d5d' : '#e9f7ff'],
                ]
                const gap = 14
                // #10030 — the WATCH pill owns the top-right band at play viewports:
                // a single centred row is wider than the chrome-free centre at every
                // viewport the stage scales to, so its HORIZ token slides under the
                // pill and hides the drift gate. The row is two centred sub-rows
                // (FUEL+ALT / VERT+HORIZ) so every gate readout stays legible.
                const rows = [tokens.slice(0, 2), tokens.slice(2)]
                let y = 38
                for (const row of rows) {
                    const rw = row.reduce((a, [s]) => a + glyphWidth(s, 9), 0)
                    let x = (W - (rw + gap * (row.length - 1))) / 2
                    for (const [s, col] of row) {
                        drawGlyphText(ctx, s, x, y, 9, col, 0, 'left')
                        x += glyphWidth(s, 9) + gap
                    }
                    y += 12
                }
            }
            for (let i = 0; i < gs.landers; i++) {
                ctx.fillStyle = '#e8b64a'
                ctx.beginPath(); ctx.moveTo(12 + i * 12, H - 10); ctx.lineTo(9 + i * 12, H - 14); ctx.lineTo(15 + i * 12, H - 14); ctx.closePath(); ctx.fill()
            }
        }

        const draw = () => {
            ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, W, H)
            ctx.fillStyle = earthGlow; ctx.fillRect(earthX - 19, earthY - 19, 38, 38)
            ctx.fillStyle = earthDisc
            ctx.beginPath(); ctx.arc(earthX, earthY, 10, 0, Math.PI * 2); ctx.fill()
            // cloud swirls clipped to the disc, then a thin air rim on the limb
            ctx.save()
            ctx.beginPath(); ctx.arc(earthX, earthY, 10, 0, Math.PI * 2); ctx.clip()
            ctx.strokeStyle = 'rgba(235,244,255,0.5)'
            ctx.lineWidth = 1.6
            ctx.beginPath(); ctx.arc(earthX - 2.5, earthY - 3, 6.5, Math.PI * 0.65, Math.PI * 1.55); ctx.stroke()
            ctx.beginPath(); ctx.arc(earthX + 3, earthY + 3.5, 5.5, Math.PI * 1.75, Math.PI * 0.75); ctx.stroke()
            ctx.restore()
            ctx.strokeStyle = 'rgba(150,195,255,0.28)'
            ctx.lineWidth = 1
            ctx.beginPath(); ctx.arc(earthX, earthY, 10, 0, Math.PI * 2); ctx.stroke()
            drawWorld()
            drawHud()
            if (replayOn && replay && !replayFailed) {
                chromeText('POLICY · REPLAY', W / 2, H - 12, 10, '#8fff9f', 6)
                if (scaledLab) chromeText(`GRAVITY ×${gsScale}`, W / 2, H - 24, 8, '#8fa3d8')
            }
            if (labOn && labPolicy && !labFailed) {
                const pad = labPolicy.pad_rate != null ? ` · ${labPolicy.pad_rate}% PADS /500·HO` : ''
                chromeText(`${(labPolicy.name || 'PPO').toUpperCase()} · LAB${pad}`, W / 2, H - 12, 10, '#8fff9f', 6)
                chromeText(`START x ${Math.round(labCfgRef.current.x)} · SIDEWAYS ${labCfgRef.current.vx > 0 ? '+' : ''}${Math.round(labCfgRef.current.vx)}`
                    + (scaledLab ? ` · GRAVITY ×${gsScale}` : ''),
                    W / 2, H - 24, 8, '#8fa3d8')
            }
            // #10030 — the shell footer mark (JALFERN.COM, bottom 2rem) owns the
            // bottom band: a caption drawn at H-34 lands text-over-text on it. The
            // empty sky mid-frame is the cabinet's own message place — and the
            // look page's emptiness is the point, so the caption gets the void.
            if (toast > 0) { text(toastMsg, W / 2, Math.round(H * 0.4), 11, '#ffd76b', 6); toast-- }

            const sc = screenRef.current
            if (sc === 'attract') {
                ctx.fillStyle = DIM; ctx.fillRect(0, 0, W, H)
                const b = board()[0]
                for (const l of attractFrame(gs.tick, W, H, b ? b.score : 0)) {
                    text(l.text, l.x, l.y, l.size, l.col, l.glow || 0)
                }
            } else if (sc === 'over') {
                ctx.fillStyle = 'rgba(3,4,12,0.78)'; ctx.fillRect(0, 0, W, H)
                text(gs.win ? 'MISSION COMPLETE — FIVE DOCKS' : 'OUT OF LANDERS', W / 2, 96, 20, gs.win ? '#8fff9f' : '#ff5d5d', 12)
                text(`SCORE ${String(Math.round(gs.score)).padStart(6, '0')}   MISSIONS ${gs.cycle}/${TARGET_CYCLES}   BEST ×${gs.mult}`, W / 2, 126, 10, '#ffd76b', 4)
                text(`${gs.crashes} LANDER${gs.crashes === 1 ? '' : 'S'} LOST ON THE WAY`, W / 2, 148, 9, '#8fa3d8')
                if (Math.floor(gs.tick / 24) % 2 === 0) text('PRESS ANY KEY', W / 2, 190, 11, '#e9f7ff', 4)
            }
            // #3572 — phosphor tube over the whole frame: glyph bloom (additive
            // blurred copy), corner vignette, scanline veil. Readability first: the
            // bloom is subtle and the veil keeps the original period; terrain strokes
            // stay the brightest thing on screen (landerplay gates the veil + vignette).
            bctx.clearRect(0, 0, bloom.width, bloom.height)
            bctx.drawImage(canvas, 0, 0, bloom.width, bloom.height)
            ctx.imageSmoothingEnabled = true
            ctx.globalCompositeOperation = 'lighter'
            ctx.globalAlpha = 0.16
            ctx.drawImage(bloom, 0, 0, W, H)
            ctx.globalAlpha = 1
            ctx.globalCompositeOperation = 'source-over'
            ctx.imageSmoothingEnabled = false
            ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H)
            ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1)
        }

        // --------------------------------------------------------------- loop ----
        const frame = (now) => {
            raf = requestAnimationFrame(frame)
            const dt = Math.min(now - last, 250); last = now
            if (pausedRef.current) return
            if (contractHoldsLoop()) { acc = 0 }
            else { acc += dt; while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS } }
            draw()
            const hh = hud.current
            if (hh.alt) hh.alt.textContent = String(Math.max(0, Math.round(gs.y - 10 - terrainY(gs.terrain.pts, gs.x))))
            if (hh.fuel) hh.fuel.textContent = String(Math.round(gs.fuel))
            if (hh.mult) hh.mult.textContent = `×${gs.mult}`
        }

        // ------------------------------------------------------------- input ----
        const goPlay = () => {
            // #1473: honor ?seed=N so a filed feedback report's seed replays this exact
            // terrain set (genTerrain derives every pad from seed + level index).
            const pin = seedFromQuery()
            const gseed = pin != null ? pin >>> 0 : 0
            gs = makeGame(gseed); demoAt = 0
            watchingRef.current = false; setWatching(false) // #1637 a new run starts with the stick in your hand
            stars = makeStars(gseed)
            parts.length = 0
            shake = 0; flash = 0; zoom = false
            setMode('play')
        }
        const onKeyDown = (ev) => {
            if (ev.key === '?' || ev.code === 'Escape' || ev.code === 'Backquote') { ev.preventDefault(); setPaused((p) => !p); return }
            if (replayOn && !replayFailed) { ev.preventDefault(); return }
            if (labOn && !labFailed) { ev.preventDefault(); return }
            const sc = screenRef.current
            if (sc === 'attract') { goPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            // #1637 WATCH: Y hands the sky to the proven pilot; any driving key takes it back.
            if (isWatchKey(ev)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(ev)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (ev.code === 'KeyX' || ev.code === 'KeyL') zoom = !zoom
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(ev.code)) ev.preventDefault()
            held.add(ev.code)
        }
        const onKeyUp = (ev) => { held.delete(ev.code) }
        const onPointer = () => {
            if ((replayOn && !replayFailed) || (labOn && !labFailed)) return
            const sc = screenRef.current
            if (sc === 'attract') goPlay()
            else if (sc === 'over' && performance.now() - overAtRef.current > 900) setMode('attract')
        }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        canvas.addEventListener('pointerdown', onPointer)

        // --------------------------------------------------------- DEV hook ----
        if (import.meta.env.DEV) {
            window.__landerTest = {
                state: () => gs,
                hash: () => stateHash(gs),
                step: (n = 1) => { for (let i = 0; i < n; i++) doSim({ rot: 0, thrust: false }) },
                stepWith: (inp) => doSim(inp),
                press: (codes) => { for (const c of codes) held.add(c) },
                release: (codes) => { for (const c of codes) held.delete(c) },
                start: () => goPlay(),
                watching: () => watchingRef.current, // #1637 watchcheck: is the pilot flying?
                zoom: () => { zoom = !zoom },
                plan: (opts) => plan(opts),
                events: () => evLog,
                probe: () => ({
                    tick: gs.tick, screen: screenRef.current, phase: gs.phase,
                    alt: Math.round(gs.y - 10 - terrainY(gs.terrain.pts, gs.x)),
                    vy: +gs.vy.toFixed(1), vx: +gs.vx.toFixed(1), rot: +gs.rot.toFixed(2),
                    fuel: Math.round(gs.fuel), mult: gs.mult, score: Math.round(gs.score),
                    landers: gs.landers, crashes: gs.crashes, cycle: gs.cycle,
                    zoom, end: gs.end, hash: stateHash(gs),
                }),
                gameTime: () => gs.tick / 60,
                // #3571 — the latch, and where every pad lands on screen under
                // the same cam drawWorld builds (CSS px; harness multiplies by
                // the canvas backing ratio). The gates park the lander and then
                // read the painted tag pixels through these.
                span: () => (gs.phase === 'descent' ? (padSpan(gs) || {}).val ?? null : null),
                padPix: () => {
                    const cam = makeCam(zoom && screenRef.current === 'play')
                    const camX = cam.clampX(gs.x), camY = cam.clampY(Math.min(gs.y, 200))
                    return gs.terrain.pads.map((p) => ({
                        val: p.val,
                        cx: (cam.px(p.i0 * STEP, camX) + cam.px(p.i1 * STEP, camX)) / 2,
                        y: cam.py(p.y, camY),
                        tags: true, // #11501 — value tags paint at any zoom now
                    }))
                },
                replay: () => ({ on: replayOn, failed: replayFailed, idx: replayIdx, seed: replay ? replay.seed : null }),
            }
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'lunar-lander',
                buttons: ['left', 'right', 'up', 'a', 'x'],
                reset: (seed) => {
                    gs = makeGame(seed)
                    stars = makeStars(seed)
                    parts.length = 0
                    shake = 0; flash = 0; zoom = false
                    demoAt = 0
                    setMode('play')
                },
                tick: (pad) => doSim({
                    rot: typeof pad.x === 'number' && pad.x !== 0
                        ? Math.max(-1, Math.min(1, pad.x))
                        : (pad.right ? 1 : 0) - (pad.left ? 1 : 0),
                    thrust: !!(pad.a || pad.up),
                }),
                state: () => ({
                    tick: gs.tick, score: gs.score, done: gs.end !== null,
                    phase: gs.phase, x: gs.x, y: gs.y, vx: gs.vx, vy: gs.vy, rot: gs.rot,
                    fuel: gs.fuel, mult: gs.mult, cycle: gs.cycle, landers: gs.landers,
                    crashes: gs.crashes, terrainIdx: gs.terrainIdx,
                    orbX: gs.orb.x, orbVx: gs.orb.vx, seed: gs.seed, hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => snapshotGame(gs),
                restore: (s) => { gs = restoreGame(s) },
            })
            mountDbg({
                title: 'LUNAR LANDER',
                getState: () => [
                    `${gs.phase}  ALT ${Math.round(gs.y - terrainY(gs.terrain.pts, gs.x))} VERT ${gs.vy.toFixed(1)} HORIZ ${gs.vx.toFixed(1)} rot ${(gs.rot * 57.3).toFixed(0)}deg`,
                    `FUEL ${gs.fuel.toFixed(1)}  ×${gs.mult}  LEM ${gs.cycle}/${TARGET_CYCLES}  landers ${gs.landers}  score ${Math.round(gs.score)}`,
                    `orb x ${gs.orb.x.toFixed(0)} vx ${gs.orb.vx}  terrain ${gs.terrainIdx}  zoom ${zoom ? 'in' : 'out'}`,
                ],
                actions: [
                    { label: 'PROGNOSIS', run: () => { const r = plan({ seed: gs.seed }); return r.won && r.crashes === 0 ? `route still winnable deathless (${(r.ticks / 60).toFixed(0)}s)` : `NOT deathless: crashes ${r.crashes} won ${r.won}` } },
                    { label: '+50 fuel', run: () => { gs.fuel = Math.min(CFG.startFuel, gs.fuel + 50); return 'fuel +50 (cheat)' } },
                    { label: 'free dock', run: () => { if (gs.phase === 'landed') { gs.y = ORBIT_Y; gs.x = gs.orb.x; gs.vy = 0 } else { gs.phase = 'ascent'; gs.y = ORBIT_Y - 4; gs.x = gs.orb.x; gs.vy = 4 } return 'nudged into the band (cheat)' } },
                    { label: 'spare landers', run: () => { gs.landers = 8; return 'landers 8 (cheat)' } },
                ],
            })
        }

        last = performance.now()
        raf = requestAnimationFrame(frame)
        // #1473: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: !!gs.end, seed: gs.seed, cycle: gs.cycle }))

        return () => {
            unexposeFeedbackState()
            cancelAnimationFrame(raf)
            if (heatWorker) heatWorker.terminate()
            if (canvas.parentNode === wrap) wrap.removeChild(canvas)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            if (scaledLab) CFG.gravity = GRAV_BASE
            if (import.meta.env.DEV) { unmountDbg(); unexposeGame(); delete window.__landerTest }
        }
    }, [setMode])

    useEffect(() => { pausedRef.current = paused }, [paused])

    // #11496 scout r1 — the stage must FIT the play area in every posture
    // (GAME-SHELL's scaling law: native resolution, CSS-scaled to fit). A
    // width-driven aspect box overflows a landscape phone 121 px top and
    // bottom — the whole instrument row cropped off-screen (measured: canvas
    // 0,−121 844×633 in an 844×390 viewport) — and a height-driven box
    // breaks portrait. Measure the root and set both dimensions; the canvas
    // rides inset-0 inside the stage and the sim keeps its 512×384 backing.
    // Lab mode keeps its tuned width-driven box: the lab page is sized for
    // its own 1440×900 contract and its panel rides below the stage in flow.
    useEffect(() => {
        if (labMode) return
        const root = rootRef.current, stage = stageRef.current
        if (!root || !stage) return
        const fit = () => {
            const r = root.getBoundingClientRect()
            const w = Math.max(240, Math.min(r.width, 900, (r.height * W) / H))
            stage.style.width = `${Math.round(w)}px`
            stage.style.height = `${Math.round((w * H) / W)}px`
        }
        fit()
        const ro = new ResizeObserver(fit)
        ro.observe(root)
        return () => ro.disconnect()
    }, [labMode])

    const entry = GAMES.find((g) => g.label === 'LUNAR LANDER')
    const replayMode = replayRequested()

    return (
        <div ref={rootRef} className={`relative w-full h-full flex flex-col items-center justify-center bg-[#05070d] select-none ${labMode ? 'pb-24' : ''}`}>
            <div ref={stageRef} className={`relative w-full ${labMode ? 'max-w-[640px]' : 'max-w-[900px]'} aspect-[512/384] shadow-[0_0_44px_rgba(255,215,107,0.18)]`} />
            {/* #3566 — the visible gauges live in the canvas banner (the corner
                chrome buried the old corner readouts, and this strip overlapped
                the site footer band at 900×800). Keep a screen-reader mirror:
                the numbers stay announced, and landerplay's HUD-mirrors-sim
                pin still reads them. */}
            <div aria-live="polite" className="sr-only">
                <span>ALT <span ref={setHud('alt')}>---</span></span>
                <span>FUEL <span ref={setHud('fuel')}>100</span></span>
                <span>MULT <span ref={setHud('mult')}>×1</span></span>
            </div>
            {/* #1637 WATCH — the proven pilot lands the legs; any input takes over. */}
            {screen === 'play' && watching && (
                <WatchToast className="absolute z-50 top-[calc(8rem + var(--sat, 0px))]" />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {screen === 'play' && !paused && !replayMode && !labMode && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {/* #11501 stickWell — the stick zone is invisible on the black sky;
                the floor gives a resting thumb an anchor (house opt-in, #894). */}
            <VirtualControls stickWell visible={screen === 'play' && !paused && !replayMode && !labMode} />
            {paused && <PauseOverlay game={entry} onResume={() => setPaused(false)} />}
            {labMode && (
                <div className="mt-2 flex items-center gap-5 font-mono text-[11px] tracking-widest text-[#8fa3d8]">
                    <span className="text-[#8fff9f]">
                        POLICY {labInfo ? labInfo.name.toUpperCase() : policyName().toUpperCase()}
                        {labInfo && labInfo.pad_rate != null ? ` · ${labInfo.pad_rate}% PADS / 500 HELD-OUT SEEDS` : ''}
                        {gravityScale() !== 1 ? ` · GRAVITY ×${gravityScale()}` : ''}
                    </span>
                    <label className="flex items-center gap-2">START X
                        <input type="range" min={32} max={992} step={4} value={labX}
                            onChange={(e) => fly(+e.target.value, labVx)} className="accent-[#ffd76b]" />
                        <span className="w-8 text-[#e9f7ff]">{labX}</span>
                    </label>
                    <label className="flex items-center gap-2">SIDEWAYS
                        <input type="range" min={-40} max={40} step={1} value={labVx}
                            onChange={(e) => fly(labX, +e.target.value)} className="accent-[#ffd76b]" />
                        <span className="w-8 text-[#e9f7ff]">{labVx}</span>
                    </label>
                    <button type="button" onClick={cycle}
                        className="border border-[#5d7094] px-3 py-1 hover:border-[#ffd76b] hover:text-[#ffd76b] cursor-pointer">
                        CYCLE START
                    </button>
                </div>
            )}
            {labMode && heatRows && (
                <div className="mt-2 flex flex-col items-center font-mono text-[9px] tracking-widest text-[#8fa3d8]">
                    <div className="mb-[3px]">PAD-LANDING RATE — START X × SIDEWAYS V ({HEAT_EPISODES} EPISODES PER CELL) · CLICK TO FLY</div>
                    {heatRows.map((row) => (
                        <div key={row.v} className="flex items-center">
                            <span className="w-9 pr-1 text-right">{row.v > 0 ? `+${row.v}` : row.v}</span>
                            {row.cells.map((c) => (
                                <button key={c.x} type="button" title={c.pads == null ? `x ${c.x} v ${row.v} → …`
                                    : `x ${c.x} v ${row.v} → ${c.pads}/${HEAT_EPISODES} pads`}
                                    onClick={() => fly(c.x, row.v)} aria-label={`fly x ${c.x} vx ${row.v}${c.pads == null ? '' : ` rate ${c.pads} of ${HEAT_EPISODES}`}`}
                                    style={{ background: c.col }}
                                    className="w-[13px] h-[6px] m-[1px] border-0 cursor-pointer hover:outline hover:outline-1 hover:outline-white" />
                            ))}
                        </div>
                    ))}
                    <div className="flex items-center">
                        <span className="w-9 pr-1 text-right text-[7px]">x</span>
                        {PAD_COL.map((p, i) => (
                            <span key={i} className="w-[13px] m-[1px] text-center text-[8px] leading-[10px] text-[#ffd76b]">
                                {p ? p.val : ''}
                            </span>
                        ))}
                    </div>
                    <div className="mt-[3px] flex items-center gap-2">
                        <span>0/8</span>
                        <span style={{ background: heatColor(0) }} className="inline-block w-8 h-[8px]" />
                        <span style={{ background: heatColor(0.5) }} className="inline-block w-8 h-[8px]" />
                        <span style={{ background: heatColor(1) }} className="inline-block w-8 h-[8px]" />
                        <span>8/8 pads</span>
                        <span className="ml-3">numbers below axis = pad positions × value</span>
                    </div>
                </div>
            )}
        </div>
    )
}

export default LunarLanderGame
