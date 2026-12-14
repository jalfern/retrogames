import React, { useEffect, useRef } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { mountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { makeGame, step, cloneGame, clockText, stateHash, CFG } from './sim.js'
import { makeAnim, stepAnim } from './anim.js'
import { makeDemo, demoInput } from './planner.js'
import { drawScene, VW, VH, fitAttractFont } from './art.js'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, WATCH_ATTRACT_HINT } from '../../utils/watch'

const LITE = typeof window !== 'undefined' && /[?&]lite=/.test(window.location.search)

const ATTRACT_MSGS = [
    'PRINCE OF PERSIA EX',
    'TWO COURTS — ONE HOUR, NO LIVES',
    'THE LEDGE IS CAUGHT AS YOU FALL — ↑ CLIMBS OVER',
    'FALLS ARE MEASURED IN FLOORS: TWO HURTS, THREE KILLS',
    'THE FLOOR HOLES ARE BOTTOMLESS — THE SPIKES DO NOT BLUFF',
    'PRESS ANY KEY TO START',
]

const DEATH_WHY = {
    fall: 'A BAD LANDING',
    time: 'THE SANDS RUN OUT',
    void: 'THE SHAFT IS BOTTOMLESS',
    spike: 'IMPALED ON THE SPIKES',
}

const PrinceOfPersiaExGame = () => {
    const canvasRef = useRef(null)
    const containerRef = useRef(null)
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)
    const [watching, setWatching] = React.useState(false) // #1637 WATCH: the planner drives the court
    const watchingRef = useRef(false)
    // #1656: the closure's `attract` mirrored into state so the JSX chrome
    // (attract ▶ WATCH) can scope itself to the attract screen
    const [attractUi, setAttractUi] = React.useState(true)
    // #1624 WATCH: a tap on the attract ▶ WATCH banks a pending seat that
    // startAttract seats — one tap starts the run AND watches the proven route
    const pendingWatchRef = useRef(false)

    const handleResume = () => {
        setPaused(false)
        pausedRef.current = false
        canvasRef.current?.focus()
    }

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')

        let g = makeGame(0)
        let anim = makeAnim()
        const demo = makeDemo()
        // #7243: the sim is authored — no randomness reaches state(), so the
        // feedback state carries no seed (the same argument PoP #1473 makes)
        exposeFeedbackState(() => ({ tick: g.tick, score: g.status === 'won' ? 1 : 0, done: g.status === 'won' || g.status === 'lost' }))
        let attract = true
        let attractT = 0
        let endAttract = 0
        let endSeen = false
        // the contract's seed rides through reset() and into state() — the
        // stage-1 sim is authored (nothing consumes it yet), but the recorder
        // and the determinism pins read it like every other title (#377)
        let contractSeed = 0
        const keys = { left: false, right: false, up: false, down: false, jump: false }

        const readInputs = () => ({ ...keys })

        const startAttract = () => {
            attract = false
            setAttractUi(false)
            g = makeGame(0)
            anim = makeAnim()
            Object.assign(demo, makeDemo())
            Object.keys(keys).forEach((k) => { keys[k] = false })
            // one tap still starts the run AND watches the proven route
            if (pendingWatchRef.current) { pendingWatchRef.current = false; watchingRef.current = true; setWatching(true); playWatchStart() }
            audioController.playTone(660, 0.08, 'square', 0.12)
            audioController.startMusic('keep')
        }

        const restart = () => {
            g = makeGame(0)
            anim = makeAnim()
            Object.assign(demo, makeDemo())
            endSeen = false
        }

        const handleKeyDown = (e) => {
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                const next = !pausedRef.current
                pausedRef.current = next
                setPaused(next)
                return
            }
            if (pausedRef.current) return
            if (isWatchKey(e)) {
                if (attract) { pendingWatchRef.current = true; startAttract(); return }
                // Y seats a LIVE run only — on the end card there is no route
                // left to watch, and a press must not re-seat a finished court
                if (g.status !== 'play') return
                watchingRef.current = !watchingRef.current
                setWatching(watchingRef.current)
                if (watchingRef.current) { Object.assign(demo, makeDemo()); playWatchStart() } else playWatchStop()
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (attract) startAttract()
            if (e.code === 'Space') { keys.jump = true; e.preventDefault() }
            if (e.code === 'ArrowLeft') { keys.left = true; e.preventDefault() }
            if (e.code === 'ArrowRight') { keys.right = true; e.preventDefault() }
            if (e.code === 'ArrowUp') { keys.up = true; e.preventDefault() }
            if (e.code === 'ArrowDown') { keys.down = true; e.preventDefault() }
            if (!attract && e.code === 'KeyR' && (g.status === 'won' || g.status === 'lost')) restart()
        }
        const handleKeyUp = (e) => {
            if (e.code === 'Space') keys.jump = false
            if (e.code === 'ArrowLeft') keys.left = false
            if (e.code === 'ArrowRight') keys.right = false
            if (e.code === 'ArrowUp') keys.up = false
            if (e.code === 'ArrowDown') keys.down = false
        }

        // ---- audio off sim events (ART.md: a sound on every action) --------
        const sfx = (before) => {
            const events = g.events.slice(before)
            for (const ev of events) {
                if (ev.type === 'jump') audioController.playSweep(220, 520, 0.14, 'square', 0.09)
                else if (ev.type === 'land') audioController.playNoise(0.05 + Math.min(0.08, ev.fall * 0.02), 0.05)
                else if (ev.type === 'grab') audioController.playTone(340, 0.06, 'square', 0.08)
                else if (ev.type === 'climb') audioController.playSweep(300, 460, 0.12, 'triangle', 0.07)
                else if (ev.type === 'drop') audioController.playSweep(400, 220, 0.1, 'triangle', 0.06)
                else if (ev.type === 'hurt') audioController.playSweep(300, 120, 0.22, 'sawtooth', 0.12)
                else if (ev.type === 'die') audioController.playDeath()
                else if (ev.type === 'win') audioController.playFanfare()
                else if (ev.type === 'clear') audioController.playTone(880, 0.12, 'square', 0.1)
            }
        }

        // torch ambience: a thin crackle, denser under a flame (tick arithmetic
        // keeps replays honest — the same trick PoP's ambience uses)
        const ambience = () => {
            if (attract || g.status !== 'play' || g.tick % 18 !== 0) return
            const beat = g.tick / 18
            if (beat % 7 < 3) audioController.playNoise(0.018 + ((g.tick * 13) % 5) * 0.004, 0.026)
        }

        const resize = () => {
            if (!containerRef.current) return
            const { width, height } = containerRef.current.getBoundingClientRect()
            const dpr = window.devicePixelRatio || 1
            canvas.width = Math.round(width * dpr)
            canvas.height = Math.round(height * dpr)
            canvas.style.width = `${width}px`
            canvas.style.height = `${height}px`
            ctx.setTransform(dpr * (width / VW), 0, 0, dpr * (height / VH), 0, 0)
        }

        const update = () => {
            const before = g.events.length
            if (attract) {
                attractT++
                step(g, demoInput(demo, g))
                if (g.status === 'won' || g.status === 'lost') {
                    endAttract++
                    if (endAttract > 130 || attractT > 60 * 60 * 3) { g = makeGame(0); anim = makeAnim(); Object.assign(demo, makeDemo()); attractT = 0; endAttract = 0 }
                } else endAttract = 0
            } else {
                if ((g.status === 'won' || g.status === 'lost') && !endSeen) endSeen = true
                if (endSeen && (keys.jump || keys.right || keys.left)) restart()
                step(g, watchingRef.current ? demoInput(demo, g) : readInputs())
                if (watchingRef.current && (g.status === 'won' || g.status === 'lost')) { watchingRef.current = false; setWatching(false); playWatchStop() }
            }
            stepAnim(anim, g)
            sfx(before)
            ambience()
        }

        const draw = () => {
            ctx.clearRect(0, 0, VW, VH)
            drawScene(ctx, g, anim, { attract, lite: LITE })
            ctx.textAlign = 'center'
            if (attract) {
                const msg = ATTRACT_MSGS[Math.floor(attractT / 150) % ATTRACT_MSGS.length]
                // one message at a time on a centred band — never over the HUD,
                // never touching the reserved corners, never a curtain
                const bandTop = 96
                const bandH = 58
                const bw = VW * 0.72
                ctx.fillStyle = 'rgba(6,6,14,0.82)'
                ctx.fillRect(VW / 2 - bw / 2, bandTop, bw, bandH)
                ctx.strokeStyle = 'rgba(232,208,96,0.5)'
                ctx.lineWidth = 1
                ctx.strokeRect(VW / 2 - bw / 2 + 0.5, bandTop + 0.5, bw - 1, bandH - 1)
                ctx.font = `bold ${fitAttractFont(msg, bw - 28, 20, 10)}px monospace`
                ctx.fillStyle = '#e8d060'
                ctx.fillText(msg, VW / 2, bandTop + 26)
                ctx.font = '10px monospace'
                ctx.fillStyle = '#8a8ab0'
                ctx.fillText('THE COURT DEMONSTRATES ITSELF', VW / 2, bandTop + 44)
            } else if (g.status === 'dying') {
                ctx.font = 'bold 20px monospace'
                ctx.fillStyle = '#e04040'
                ctx.fillText(DEATH_WHY[g.p.deathReason] || 'YOU PERISH', VW / 2, VH / 2 - 20)
                ctx.font = '11px monospace'
                ctx.fillStyle = '#8a8ab0'
                ctx.fillText('THE HOUR KEEPS RUNNING', VW / 2, VH / 2 + 4)
            } else if (g.status === 'won') {
                ctx.fillStyle = 'rgba(0,0,0,0.6)'
                ctx.fillRect(VW / 2 - 260, VH / 2 - 56, 520, 112)
                ctx.font = 'bold 24px monospace'
                ctx.fillStyle = '#e8d060'
                ctx.fillText('BOTH COURTS ARE CLEARED', VW / 2, VH / 2 - 18)
                ctx.font = 'bold 13px monospace'
                ctx.fillStyle = '#ffffff'
                ctx.fillText(`TIME LEFT ${clockText(g)}`, VW / 2, VH / 2 + 6)
                ctx.font = '11px monospace'
                ctx.fillStyle = '#8a8ab0'
                ctx.fillText('PRESS R OR TAP TO RUN AGAIN', VW / 2, VH / 2 + 32)
            } else if (g.status === 'lost') {
                ctx.fillStyle = 'rgba(0,0,0,0.6)'
                ctx.fillRect(VW / 2 - 220, VH / 2 - 44, 440, 88)
                ctx.font = 'bold 22px monospace'
                ctx.fillStyle = '#e04040'
                ctx.fillText('THE SANDS RUN OUT', VW / 2, VH / 2 - 8)
                ctx.font = '11px monospace'
                ctx.fillStyle = '#8a8ab0'
                ctx.fillText('PRESS R OR TAP TO TRY AGAIN', VW / 2, VH / 2 + 20)
            }
        }

        // ---- the DEV contract + QA hooks ------------------------------------
        if (import.meta.env.DEV) {
            exposeGame({
                id: 'prince-of-persia-ex',
                buttons: ['up', 'down', 'left', 'right', 'a'],
                reset: (seed) => {
                    attract = false
                    setAttractUi(false)
                    contractSeed = (seed >>> 0) || 0
                    g = makeGame(0)
                    anim = makeAnim()
                    Object.assign(demo, makeDemo())
                    endSeen = false
                    return contractState()
                },
                tick: (pad) => {
                    step(g, { left: !!pad.left, right: !!pad.right, up: !!pad.up, down: !!pad.down, jump: !!pad.a })
                    stepAnim(anim, g)
                },
                state: contractState,
                canvas: () => canvas,
            })
            window.__popexTest = {
                probe: () => ({
                    attract, status: g.status, level: g.levelIndex,
                    x: g.p.x, y: g.p.y, vx: g.p.vx, vy: g.p.vy,
                    hp: g.p.hp, state: g.p.state, onGround: g.p.onGround,
                    hang: g.p.state === 'hang', clock: g.clock,
                    events: g.events.length, clip: anim.clip,
                    deathReason: g.p.deathReason,
                }),
                hash: () => stateHash(g),
                goto: (i) => { attract = false; setAttractUi(false); g = makeGame(i); anim = makeAnim() },
                watching: () => watchingRef.current,
                // stage a fatal fall — the browser driver's death/restart pin
                // (five floors over solid ground; the sim does the rest)
                plunge: () => {
                    g.p.x = 10 * CFG.TILE + CFG.TILE / 2
                    g.p.y = 4 * CFG.TILE
                    g.p.vx = 0
                    g.p.vy = 2
                    g.p.onGround = false
                    g.p.state = 'fall'
                    g.p.fallFrom = 4 * CFG.TILE
                },
                // stage a spike contact — the hazard pin: stand the prince on
                // the first spike cell of the current court (the crown rule:
                // the tips touch the tile top, so there is no safe rim)
                spike: () => {
                    for (let i = 0; i < g.level.solid.length; i++) {
                        if (g.level.solid[i] !== 2) continue
                        const r = Math.floor(i / g.W)
                        const c = i % g.W
                        g.p.x = c * CFG.TILE + CFG.TILE / 2
                        g.p.y = r * CFG.TILE
                        g.p.vx = 0
                        g.p.vy = 0
                        g.p.onGround = true
                        g.p.state = 'idle'
                        return
                    }
                },
            }
        }

        function contractState() {
            return {
                tick: g.tick,
                seed: contractSeed,
                hash: stateHash(g),
                score: g.status === 'won' ? 1 : 0,
                done: g.status === 'won' || g.status === 'lost',
                status: g.status,
                level: g.levelIndex,
                hp: g.p.hp,
                clock: g.clock,
                x: +g.p.x.toFixed(2),
                y: +g.p.y.toFixed(2),
                vx: +g.p.vx.toFixed(2),
                vy: +g.p.vy.toFixed(2),
                state: g.p.state,
                onGround: g.p.onGround,
            }
        }

        const unmountDbg = mountDbg({
            title: 'PRINCE OF PERSIA EX',
            getState: () => [
                `status=${g.status} level=${g.levelIndex} hp=${g.p.hp}/${g.p.maxHP} clock=${clockText(g)}`,
                `pos=${g.p.x.toFixed(1)},${g.p.y.toFixed(1)} vx=${g.p.vx.toFixed(2)} vy=${g.p.vy.toFixed(2)} state=${g.p.state}`,
                `hang=${g.p.state === 'hang' ? `${g.p.hangCol},${g.p.hangRow}` : '-'} clip=${anim.clip} facing=${g.p.facing}`,
                `events=${g.events.length} attract=${attract ? 'y' : 'n'}`,
            ],
            actions: [
                { label: 'skip court', run: () => { g.status = 'clear'; g.statusT = 60 } },
                { label: 'win', run: () => { g.status = 'won' } },
                { label: 'hurt', run: () => { g.p.hp = Math.max(1, g.p.hp - 1); g.p.hurtT = 26 } },
                {
                    label: 'prognosis',
                    run: () => {
                        const c = cloneGame(g)
                        const d2 = makeDemo()
                        let t = 0
                        while (c.status === 'play' && t < 60 * 60 * 2) { step(c, demoInput(d2, c)); t++ }
                        audioController.playTone(c.status === 'won' || c.status === 'clear' ? 880 : 110, 0.18, 'square', 0.1)
                    },
                },
            ],
        })

        let lastTime = 0
        let acc = 0
        const FIXED_DT = 1000 / 60
        let raf
        const loop = (ts) => {
            if (!lastTime) lastTime = ts
            const frame = Math.min(ts - lastTime, 100)
            lastTime = ts
            if (!pausedRef.current) {
                // the contract drive owns the clock while it steps (gameContract):
                // rAF paints, never simulates (#377)
                if (contractHoldsLoop()) acc = 0
                else {
                    acc += frame
                    let n = 0
                    while (acc >= FIXED_DT && n < 6) { update(); acc -= FIXED_DT; n++ }
                    if (n === 6) acc = 0
                }
                draw()
            }
            raf = requestAnimationFrame(loop)
        }

        resize()
        window.addEventListener('resize', resize)
        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('keyup', handleKeyUp)
        canvas.focus()
        raf = requestAnimationFrame(loop)

        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener('resize', resize)
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keyup', handleKeyUp)
            unexposeGame()
            unexposeFeedbackState()
            unmountDbg()
            audioController.stopMusic()
            delete window.__popexTest
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4" style={{ left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={containerRef} className="relative w-full max-w-[960px] aspect-[16/9] border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black">
                <canvas ref={canvasRef} className="block w-full h-full outline-none" tabIndex={0} />
                {paused && <PauseOverlay game={GAMES.find((game) => game.label === 'PRINCE OF PERSIA EX')} onResume={handleResume} />}
                {/* #1624 WATCH — the proven route is the court's own brain; the
                    chip rides the flow so no % float can cross the copy (#4489) */}
                {attractUi && (
                    <div className="absolute inset-0 z-[70] flex items-end justify-center pb-24 pointer-events-none">
                        <div className="flex flex-col items-center rounded-xl border border-white/15 bg-black/60 px-4 py-2">
                            <span className="font-mono text-[10px] tracking-widest text-emerald-200/80">{WATCH_ATTRACT_HINT}</span>
                            {/* #4564 watch-in-flow — the attractUi band owns this chip */}
                            <AttractWatchButton className="mt-1" />
                        </div>
                    </div>
                )}
                {!attractUi && watching && <WatchToast className="absolute z-50" />}
                {/* the pill docks top-centre: the free chrome column between
                    ARCADE/FEEDBACK and PAUSE/PADS at every viewport (#3950) */}
                {!attractUi && !paused && (
                    <div className="absolute pointer-events-auto z-50" style={{ top: 'calc(0.75rem + var(--sat, 0px))', left: '50%', transform: 'translateX(-50%)' }}>
                        <WatchButton on={watching} />
                    </div>
                )}
            </div>
            <VirtualControls visible={!paused} />
        </div>
    )
}

export default PrinceOfPersiaExGame