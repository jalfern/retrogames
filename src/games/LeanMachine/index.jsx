// LEAN MACHINE — the arcade shell over ./sim.js (the pure, audited
// simulation) and ./art.js (the dusk-ribbon look). Keyboard and touch share
// one code path; the sim owns the road, the lean, the traffic and the clock —
// this file only paints, listens and rumbles. The attract demo is the same
// autopilot leanmachinecheck graduates on: a plan() run that reaches the
// gates is the winnability proof.
// Verify with `npm run leanmachinecheck` (Node, no browser).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { rumble } from '../../components/gamepadMap'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { makeGame, step, stateHash, plan, W, H, FIXED_DT } from './sim.js'
import { paintWorld, paintHud } from './art.js'

const SIM_MS = FIXED_DT

const MESSAGES = [
    'LEAN IS THE STEERING — the bike banks with you',
    'UP is throttle, DOWN is the brake',
    'Weave the traffic — passing it scores',
    'Gates buy time: +12s on the clock',
    'The stage hops as you ride — traffic thickens, speeds climb',
    'Thirty seconds. Ride the curve, hold the line',
]
const PRESS = 'PRESS SPACE / TAP TO RIDE'

const LeanMachineGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [finalInfo, setFinalInfo] = useState(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const setSc = (s) => { screenRef.current = s; setScreen(s) }

        const canvas = document.createElement('canvas')
        canvas.dataset.leanmachineStage = '1'
        canvas.width = W
        canvas.height = H
        canvas.className = 'block'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')

        let gs = null
        let demo = null
        let contractSeed = 0
        let raf = 0, last = 0, acc = 0
        let keys = { l: false, r: false, u: false, d: false, a: false }
        let shake = 0
        let flash = 0
        let prevWipe = 0
        let prevOverrun = false
        let prev = { crashes: 0, overtimes: 0, checks: 0, stage: 1, shifts: 0, notches: 0 }
        let topScore = 0
        try { topScore = Number(localStorage.getItem('arcade.leanmachine.top') || 0) || 0 } catch { /* private mode */ }

        const startPlay = () => {
            gs = makeGame({ seed: (Date.now() % 0xffffffff) >>> 0 })
            prev = { crashes: 0, overtimes: 0, checks: 0, stage: 1, shifts: 0, notches: 0 }
            shake = 0; flash = 0; prevWipe = 0; prevOverrun = false
            setFinalInfo(null)
            setSc('play')
        }

        // the attract demo is the proof run: seed 1, deterministic
        const buildDemo = () => { demo = makeGame({ seed: 1 }) }

        const finish = (s) => {
            if (s.phase !== 'over') return
            topScore = Math.max(topScore, s.score)
            try { localStorage.setItem('arcade.leanmachine.top', String(topScore)) } catch { /* private mode */ }
            overAtRef.current = performance.now()
            setFinalInfo({
                score: s.score, top: topScore,
                gates: s.checks, over: s.stats.overtimes, crashes: s.stats.crashes, stage: s.stage,
            })
            setSc('over')
            audioController.playDeath()
        }

        // events: sound and juice on every action (ART.md bar 4)
        const handleEvents = (s, live) => {
            if (s.stats.crashes > prev.crashes) {
                prev.crashes = s.stats.crashes
                flash = 18; shake = Math.max(shake, s.shake)
                audioController.playNoise(0.25, 0.22)
                audioController.playSweep(320, 60, 0.3, 'sawtooth', 0.16)
                if (live) rumble(300, 1)
            }
            // the recovery beat: the wipeout ends, the bars come back
            if (s.wipe === 0 && prevWipe > 0) {
                audioController.playTone(392, 0.06, 'square', 0.07)
                audioController.playTone(587, 0.09, 'square', 0.07, 0.06)
            }
            prevWipe = s.wipe
            if (s.stats.overtimes > prev.overtimes) {
                prev.overtimes = s.stats.overtimes
                audioController.playTone(880, 0.05, 'square', 0.05)
            }
            if (s.checks > prev.checks) {
                prev.checks = s.checks
                audioController.playTone(660, 0.09, 'square', 0.09)
                audioController.playTone(990, 0.12, 'square', 0.09, 0.09)
                if (live) rumble(150, 1)
            }
            if (s.stage > prev.stage) {
                prev.stage = s.stage
                audioController.playTone(520, 0.08, 'square', 0.08)
                audioController.playTone(780, 0.09, 'square', 0.08, 0.08)
                audioController.playTone(1040, 0.14, 'square', 0.09, 0.16)
                if (live) rumble(120, 1)
            }
            // the shift blip: a gear change reads as a two-note click — up
            // climbs, down drops (gated to live play; the contract drive is silent)
            if (live && s.shifts > prev.shifts) {
                prev.shifts = s.shifts
                if (s.shiftDir > 0) {
                    audioController.playTone(240, 0.04, 'square', 0.05)
                    audioController.playTone(360, 0.05, 'square', 0.05, 0.03)
                } else {
                    audioController.playTone(360, 0.04, 'square', 0.05)
                    audioController.playTone(240, 0.05, 'square', 0.05, 0.03)
                }
            }
            // the notch chime: each crossing of a speed-bar notch (the
            // gear-band edges at 1500/3000/4500 u/s) ticks once, either way
            // — crisper and quieter than the gate chime, distinct from the
            // shift blip (gated to live play, like it)
            if (live && s.notches > prev.notches) {
                prev.notches = s.notches
                audioController.playTone(1320, 0.05, 'square', 0.045)
            }
            // the overrun crackle: roll off the throttle above the crackle
            // speed and the cylinders pop — one pop on the edge, then a
            // sparse tick while it lasts
            if (live && s.overrun && !prevOverrun) {
                audioController.playNoise(0.06, 0.07)
            }
            prevOverrun = s.overrun
            if (live && s.overrun && s.tick % 5 === 0) {
                audioController.playNoise(0.03, 0.03)
            }
            // the engine note chugs and rises with the REVS, not the speed:
            // the gear band sets the note, the revs its climb, and every gear
            // up sits a shade deeper — the load layer (#7486 gap 2)
            if (live && s.tick % 6 === 0 && s.speed > 200) {
                audioController.playTone(40 + s.revs * 118 - (s.gear - 1) * 6, 0.05, 'square', 0.035)
            }
        }

        // ---------------------------------------------------- paint ----
        const paint = () => {
            ctx.save()
            if (shake > 0) {
                ctx.translate(((shake * 7919) % 5) - 2, ((shake * 104729) % 5) - 2)
                shake--
            }
            ctx.fillStyle = '#000'
            ctx.fillRect(-4, -4, W + 8, H + 8)
            const s = screenRef.current === 'attract' ? demo : gs
            if (!s) { ctx.restore(); return }
            paintWorld(ctx, s, s.tick)
            paintHud(ctx, s)
            if (flash > 0) {
                ctx.fillStyle = `rgba(248,248,255,${flash / 30})`
                ctx.fillRect(0, 0, W, H)
                flash--
            }
            ctx.restore()
        }

        // ---------------------------------------------------- frame ----
        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (pausedRef.current) return
            if (contractHoldsLoop()) acc = 0
            else {
                acc += ft
                while (acc >= SIM_MS) {
                    acc -= SIM_MS
                    if (screenRef.current === 'attract' && demo) {
                        step(demo, plan(demo))
                        if (demo.phase === 'over') buildDemo()
                    } else if (screenRef.current === 'play' && gs && gs.phase !== 'over') {
                        step(gs, { left: keys.l, right: keys.r, up: keys.u, down: keys.d, a: keys.a })
                        handleEvents(gs, true)
                        finish(gs)
                    }
                }
            }
            paint()
        }

        // ---------------------------------------------------- input ----
        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') {
                if (screenRef.current === 'play') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current) }
                return
            }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                startPlay(); return
            }
            if (code === 'ArrowLeft') keys.l = true
            else if (code === 'ArrowRight') keys.r = true
            else if (code === 'ArrowUp') keys.u = true
            else if (code === 'ArrowDown') keys.d = true
            else if (code === 'Space') keys.a = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            else if (e.code === 'ArrowRight') keys.r = false
            else if (e.code === 'ArrowUp') keys.u = false
            else if (e.code === 'ArrowDown') keys.d = false
            else if (e.code === 'Space') keys.a = false
        }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over' && performance.now() - overAtRef.current >= 800) startPlay()
        }

        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            // a vector title has no pixel grid to protect — continuous
            // contain scaling is exact (fitFill's floor-at-1x would spill a
            // 640-wide frame off a phone)
            const sc = Math.min((r.width - 8) / W, (r.height - 60) / H)
            canvas.style.width = `${W * sc}px`
            canvas.style.height = `${H * sc}px`
        }
        window.addEventListener('resize', resize)

        buildDemo()
        resize()
        raf = requestAnimationFrame(frame)

        // ---------------------------------------------------- DEV ----
        if (import.meta.env.DEV) {
            window.__leanmachineTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    return s ? {
                        screen: screenRef.current,
                        tick: s.tick, phase: s.phase,
                        speed: Math.round(s.speed), x: Math.round(s.x * 100) / 100,
                        lean: Math.round(s.lean * 100) / 100,
                        checks: s.checks, score: s.score, stage: s.stage,
                        crashes: s.stats.crashes, overtimes: s.stats.overtimes,
                        timeLeft: Math.round(s.timeLeft * 10) / 10,
                        hash: stateHash(s),
                    } : { screen: screenRef.current }
                },
                start: () => startPlay(),
            }
        }

        // ---------------------------------------------------- contract ----
        exposeGame({
            id: 'lean-machine',
            buttons: ['left', 'right', 'up', 'down', 'a'],
            reset: (seed) => {
                contractSeed = seed >>> 0
                gs = makeGame({ seed: contractSeed })
                prev = { crashes: 0, overtimes: 0, checks: 0, stage: 1, shifts: 0, notches: 0 }
                prevWipe = 0
                prevOverrun = false
                keys = { l: false, r: false, u: false, d: false, a: false }
                setSc('play')
            },
            tick: (pad) => {
                if (!gs || gs.phase === 'over') return
                step(gs, { left: !!pad.left, right: !!pad.right, up: !!pad.up, down: !!pad.down, a: !!pad.a })
                handleEvents(gs, false)
            },
            state: () => ({
                tick: gs.tick, score: gs.score, done: gs.phase === 'over',
                speed: gs.speed, x: gs.x, lean: gs.lean,
                checks: gs.checks, timeLeft: gs.timeLeft, phase: gs.phase, stage: gs.stage,
                seed: contractSeed,
                hash: stateHash(gs),
            }),
            canvas: () => canvas,
            snapshot: () => JSON.parse(JSON.stringify(gs)),
            restore: (s) => { gs = s },
        })

        exposeFeedbackState(() => ({ tick: gs ? gs.tick : 0, score: gs ? gs.score : 0, done: !!gs && gs.phase === 'over', phase: gs ? gs.phase : 'attract' }))

        return () => {
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__leanmachineTest) delete window.__leanmachineTest; unexposeGame() }
        }
    }, [])

    const handleResume = () => { setPaused(false); pausedRef.current = false }
    const play = screen === 'play'

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />
            {screen === 'attract' && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <h1 className="text-5xl font-black mb-1 text-cyan-300" style={{ textShadow: '4px 4px 0 #ff3b6b' }}>LEAN MACHINE</h1>
                    <p className="text-sm font-mono text-fuchsia-300/80 mb-6">one road &middot; thirty seconds &middot; the lean is the steering</p>
                    <AttractMessage className="mb-6 text-cyan-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-cyan-300">{PRESS}</p>
                </div>
            )}
            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <h2 className="text-4xl font-black mb-2 text-red-400" style={{ textShadow: '3px 3px 0 #000' }}>THE CLOCK RAN OUT</h2>
                    <p className="text-lg">{String(finalInfo.score).padStart(7, '0')}</p>
                    <p className="text-sm text-cyan-300/80 mb-4">TOP {String(finalInfo.top).padStart(7, '0')} &middot; {finalInfo.gates} gate{finalInfo.gates === 1 ? '' : 's'} &middot; {finalInfo.over} passed &middot; {finalInfo.crashes} crash{finalInfo.crashes === 1 ? '' : 'es'} &middot; stage {finalInfo.stage}</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}
            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'LEAN MACHINE')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default LeanMachineGame