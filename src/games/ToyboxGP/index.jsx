// TOYBOX GP — the arcade shell over ./sim.js (the pure, audited simulation)
// and ./planner.js (the autopilot that scripts the attract demo). 320x200,
// the kitchen table at dusk: wood, a tile runner, and two little cars.
// Keyboard and touch share one code path; the sim owns the track, the clock
// and the score — this file only paints and listens.
// Verify with `npm run toyboxcheck` (Node, no browser).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { rumble } from '../../components/gamepadMap'
import { MESSAGES, PRESS } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { fitFill } from '../../utils/fitCanvas'
import { makeGame, step, stateHash, LAPS, W, H, FIXED_DT } from './sim.js'
import { plan } from './planner.js'
import { SFX } from './sounds.js'
import { paintWorld, paintHud, text3, textWidth3 } from './art.js'

const SIM_MS = FIXED_DT

const randSeed = () => (Math.floor(Math.random() * 0x7fffffff) >>> 0)

const ToyboxGPGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [finalInfo, setFinalInfo] = useState(null)
    const [contLeft, setContLeft] = useState(0)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const finalInfoRef = useRef(null)
    const retryRef = useRef(null)      // over-screen retry: run it back
    const toAttractRef = useRef(null)  // back to the attract demo

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const setSc = (s) => { screenRef.current = s; setScreen(s) }

        const canvas = document.createElement('canvas')
        canvas.dataset.toyboxStage = '1'
        canvas.width = W
        canvas.height = H
        canvas.className = 'block'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = null
        let demo = null
        let contractSeed = 0
        let raf = 0, last = 0, acc = 0
        let keys = { l: false, r: false, up: false, down: false, a: false }
        let shake = 0
        let flash = 0
        let popups = []
        let parts = []
        let skids = []
        let scrapeCd = 0
        let driftCd = 0
        let topScore = 0
        try { topScore = Number(localStorage.getItem('arcade.toybox-gp.top') || 0) || 0 } catch { /* private mode */ }

        const playSfx = (id) => {
            const recipe = SFX[id]
            if (!recipe) return
            for (const v of recipe) {
                if (v.k === 'tone') audioController.playTone(v.f, v.d, v.w, v.v)
                else if (v.k === 'sweep') audioController.playSweep(v.f0, v.f1, v.d, v.w, v.v)
                else if (v.k === 'noise') audioController.playNoise(v.d, v.v)
                else if (v.k === 'fanfare') audioController.playFanfare()
                else if (v.k === 'death') audioController.playDeath()
            }
        }

        const say = (m, c = '#f8d800') => { popups.push({ x: W / 2, y: 60, msg: m, ttl: 70, col: c }) }

        const burst = (x, y, col, n = 10) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2
                parts.push({ x, y, vx: Math.cos(a) * (0.8 + (i % 3) * 0.4), vy: Math.sin(a) * (0.8 + (i % 3) * 0.4) - 0.5, ttl: 22 + (i % 3) * 6, col })
            }
        }

        const handleEvents = (s, audible) => {
            while (s.events.length) {
                const e = s.events.shift()
                if (e.t === 'count') {
                    if (audible) playSfx(e.n === 3 ? 'beep3' : e.n === 2 ? 'beep2' : 'beep1')
                } else if (e.t === 'go') {
                    if (audible) playSfx('go')
                    say('GO!', '#48e070')
                } else if (e.t === 'lap') {
                    if (audible) playSfx('lap')
                    if (e.lap >= LAPS) { /* the win speaks for itself */ }
                    else if (e.lap === LAPS - 1) say('FINAL LAP', '#f8d800')
                    else say(`LAP ${e.lap + 1}`, '#f0e8d0')
                } else if (e.t === 'rlap') {
                    if (audible) playSfx('rlap')
                } else if (e.t === 'turbo') {
                    burst(e.x, e.y, '#f8d800', 12)
                    if (e.who === 'player') {
                        say('TURBO +100', '#f8d800')
                        flash = 5
                    }
                    if (audible) playSfx('turbo')
                } else if (e.t === 'turboBack') {
                    if (audible) playSfx('turboback')
                } else if (e.t === 'scrape') {
                    burst(e.x, e.y, '#c8b088', 5)
                    shake = Math.max(shake, 3)
                    if (audible && scrapeCd <= 0) { playSfx('scrape'); scrapeCd = 8 }
                } else if (e.t === 'bump') {
                    burst(e.x, e.y, '#f0e8d0', 8)
                    burst(e.x, e.y, '#f83600', 5)
                    shake = 8
                    rumble(200, 1)
                    if (audible) playSfx('bump')
                } else if (e.t === 'drift') {
                    if (audible && driftCd <= 0) { playSfx('drift'); driftCd = 14 }
                } else if (e.t === 'end') {
                    if (e.reason === 'win') {
                        if (audible) playSfx('win')
                        flash = 8
                        rumble(400, 1)
                    } else if (audible) playSfx('lose')
                }
            }
        }

        const finish = (s) => {
            if (!s.end) return
            audioController.stopMusic()
            if (s.score > topScore) {
                topScore = s.score
                try { localStorage.setItem('arcade.toybox-gp.top', String(topScore)) } catch { /* private mode */ }
            }
            overAtRef.current = performance.now()
            const info = { score: s.score, win: s.end.reason === 'win', reason: s.end.reason, place: s.end.place, top: topScore }
            finalInfoRef.current = info
            setFinalInfo(info)
            setContLeft(info.win ? 0 : 12)
            setSc('over')
        }

        // over-screen retry: the race runs it back from the grid — a fresh
        // field, a fresh seed (the rival's mood is the seed's)
        const retry = () => { startPlay() }
        retryRef.current = retry
        toAttractRef.current = () => { setSc('attract'); buildDemo() }

        const startPlay = () => {
            gs = makeGame(randSeed())
            parts = []
            popups = []
            skids = []
            shake = 0
            flash = 0
            scrapeCd = 0
            driftCd = 0
            setFinalInfo(null)
            setSc('play')
            audioController.startMusic('ssxDay')
        }

        const buildDemo = () => {
            demo = makeGame(randSeed())
            // open mid-race: the attract shows cars racing the table, not an
            // empty grid behind a countdown — the race IS the demo
            for (let i = 0; i < 480 && !demo.end; i++) { demo.events.length = 0; step(demo, plan(demo, demo.player)) }
        }

        // skid marks: laid under a sliding car, worn away over ~100 ticks
        const laySkids = (s) => {
            for (const c of [s.player, s.rival]) {
                if (c.slide > 0.9) {
                    skids.push({ x: c.x - Math.cos(c.hdg) * 3, y: c.y - Math.sin(c.hdg) * 3, ttl: 100 })
                    if (skids.length > 220) skids.shift()
                }
            }
            skids = skids.filter((k) => { k.ttl--; return k.ttl > 0 })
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
            paintWorld(ctx, s, s.tick, { skids })
            paintHud(ctx, s)
            // particles
            parts = parts.filter((p) => p.ttl > 0)
            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.ttl--
                ctx.fillStyle = p.col
                ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2)
            }
            // popups
            popups = popups.filter((p) => p.ttl > 0)
            for (const p of popups) {
                p.y -= 0.25; p.ttl--
                text3(ctx, p.msg, p.x - textWidth3(p.msg, 2) / 2, p.y, p.ttl > 30 ? p.col : '#787878', 2)
            }
            if (flash > 0) {
                ctx.fillStyle = `rgba(248,216,0,${flash / 26})`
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
                    if (scrapeCd > 0) scrapeCd--
                    if (driftCd > 0) driftCd--
                    if (screenRef.current === 'attract' && demo) {
                        step(demo, plan(demo, demo.player))
                        handleEvents(demo, false)
                        laySkids(demo)
                        if (demo.end) buildDemo()
                    } else if (screenRef.current === 'play' && gs) {
                        if (!gs.end) {
                            step(gs, { left: keys.l, right: keys.r, up: keys.up, down: keys.down, a: keys.a })
                            handleEvents(gs, true)
                            laySkids(gs)
                        }
                        finish(gs)   // also catches an end set outside the loop (contract step)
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
            if (sc === 'attract') {
                startPlay()
                return
            }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                if (code === 'Enter' || code === 'KeyR' || code === 'Space') { retry(); return }
                setSc('attract'); buildDemo(); return
            }
            if (pausedRef.current) return
            if (code === 'ArrowLeft') keys.l = true
            else if (code === 'ArrowRight') keys.r = true
            else if (code === 'ArrowUp') keys.up = true
            else if (code === 'ArrowDown') keys.down = true
            else if (code === 'Space') keys.a = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            else if (e.code === 'ArrowRight') keys.r = false
            else if (e.code === 'ArrowUp') keys.up = false
            else if (e.code === 'ArrowDown') keys.down = false
            else if (e.code === 'Space') keys.a = false
        }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                retry()
                return
            }
        }

        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const s = fitFill(W, H, r.width - 8, r.height - 60)
            canvas.style.width = `${W * s}px`
            canvas.style.height = `${H * s}px`
        }
        window.addEventListener('resize', resize)

        buildDemo()
        resize()
        raf = requestAnimationFrame(frame)

        // ---------------------------------------------------- DEV ----
        if (import.meta.env.DEV) {
            window.__toyboxTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    return {
                        screen: screenRef.current,
                        tick: s.tick, phase: s.phase, end: s.end || null,
                        playerX: Math.round(s.player.x), playerY: Math.round(s.player.y),
                        playerSpeed: Math.hypot(s.player.vx, s.player.vy).toFixed(2),
                        laps: s.player.laps, rivalLaps: s.rival.laps, place: s.place,
                        clock: s.clock, score: s.score, turbos: s.turbos,
                        turboAlive: s.turbo.alive,
                        hash: stateHash(s),
                    }
                },
                start: () => startPlay(),
                hash: () => (gs ? stateHash(gs) : 0),
                gameTime: () => (gs ? gs.tick / 60 : 0),
                simSleep: (secs) => new Promise((res) => {
                    const target = gs ? gs.tick + Math.round(secs * 60) : 0
                    const iv = setInterval(() => {
                        if (!gs || gs.tick >= target || screenRef.current !== 'play') { clearInterval(iv); res() }
                    }, 16)
                }),
            }
            exposeGame({
                id: 'toybox-gp',
                buttons: ['left', 'right', 'up', 'down', 'a'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame(contractSeed)
                    parts = []; popups = []; skids = []; shake = 0; flash = 0
                    scrapeCd = 0; driftCd = 0
                    keys = { l: false, r: false, up: false, down: false, a: false }
                    setSc('play')
                },
                tick: (pad) => {
                    if (!gs || gs.end) return
                    step(gs, { left: !!pad.left, right: !!pad.right, up: !!pad.up, down: !!pad.down, a: !!pad.a })
                    handleEvents(gs, false)
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.end,
                    seed: contractSeed, phase: gs.phase,
                    playerX: Math.round(gs.player.x), playerY: Math.round(gs.player.y),
                    laps: gs.player.laps, rivalLaps: gs.rival.laps, place: gs.place,
                    clock: gs.clock, turbos: gs.turbos, turboAlive: gs.turbo.alive,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
        }

        exposeFeedbackState(() => ({ tick: gs ? gs.tick : 0, score: gs ? gs.score : 0, done: !!gs && gs.end != null, phase: gs ? gs.phase : 'attract' }))

        return () => {
            unexposeFeedbackState()
            audioController.stopMusic()
            if (import.meta.env.DEV) { if (window.__toyboxTest) delete window.__toyboxTest; unexposeGame() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [])

    // the over screen: twelve seconds, then the attract demo takes the table
    // back — a win runs the same countdown (the race is over either way)
    useEffect(() => {
        if (screen !== 'over' || !finalInfo) return undefined
        let n = 12
        setContLeft(n)
        const iv = setInterval(() => {
            n -= 1
            if (n <= 0) { clearInterval(iv); toAttractRef.current?.(); return }
            setContLeft(n)
        }, 1000)
        return () => clearInterval(iv)
    }, [screen, finalInfo])

    const handleResume = () => { setPaused(false); pausedRef.current = false }
    const play = screen === 'play'

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {screen === 'attract' && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-yellow-300">{PRESS}</p>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <h2 className={`text-4xl font-black mb-2 ${finalInfo.win ? 'text-yellow-300' : 'text-red-400'}`} style={{ textShadow: '3px 3px 0 #000' }}>{finalInfo.win ? 'CHEQUERED FLAG' : finalInfo.reason === 'clock' ? 'THE CLOCK DIED' : 'THE RIVAL TOOK THE FLAG'}</h2>
                    <p className="text-lg">{String(finalInfo.score).padStart(6, '0')}</p>
                    <p className="text-sm text-cyan-300/80 mb-4">TOP {String(finalInfo.top).padStart(6, '0')} &middot; {finalInfo.win ? `place 1 — the table is yours` : finalInfo.reason === 'clock' ? 'the lap clock ran out before the line' : `place ${finalInfo.place} — the rival crossed first`}</p>
                    {finalInfo.win && <p className="text-sm text-cyan-100/80 mb-2">ENTER / R runs it back</p>}
                    <p className="text-sm text-yellow-300 font-bold mb-2 animate-pulse">RACE AGAIN? {contLeft} &middot; ENTER / R / TAP</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'TOYBOX GP')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default ToyboxGPGame