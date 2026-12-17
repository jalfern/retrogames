// BLUE BLUR — the arcade shell over ./sim.js (the pure, audited simulation),
// ./planner.js (the autopilot that scripts the attract proof), ./art.js
// (Headwind Hills at 320x224) and ./sounds.js (the synthesized cabinet).
// Keyboard and touch share one code path; the sim owns the momentum, the
// loop's gate and the rings — this file only paints, listens and rumbles.
// Verify with `npm run blueblurcheck` (Node, no browser).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { useRotateHint } from '../../components/useRotateHint'
import { rumble } from '../../components/gamepadMap'
import { MESSAGES, PRESS } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { fitFill } from '../../utils/fitCanvas'
import { makeGame, step, stateHash, W, H, FIXED_DT, WORLD_W } from './sim.js'
import { plan } from './planner.js'
import { SFX } from './sounds.js'
import { paintWorld, paintHud, text5, textWidth } from './art.js'

const SIM_MS = FIXED_DT

const BlueBlurGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    // #8316: attract copy steps aside while the rotate card is up — its
    // dismiss button is centered chrome the copy landed on at phone-portrait.
    const rotHint = useRotateHint()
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
        canvas.dataset.blueblurStage = '1'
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
        let keys = { l: false, r: false, a: false }
        let cam = 0
        let shake = 0
        let flash = 0
        let popups = []
        let parts = []
        let windBucket = 0
        let topScore = 0
        try { topScore = Number(localStorage.getItem('arcade.blueblur.top') || 0) || 0 } catch { /* private mode */ }

        const playSfx = (id) => {
            const recipe = SFX[id]
            if (!recipe) return
            for (const v of recipe) {
                if (v.k === 'tone') audioController.playTone(v.f, v.d, v.w, v.v, v.delay)
                else if (v.k === 'sweep') audioController.playSweep(v.f0, v.f1, v.d, v.w, v.v, undefined, v.delay)
                else if (v.k === 'noise') audioController.playNoise(v.d, v.v)
                else if (v.k === 'fanfare') audioController.playFanfare()
                else if (v.k === 'death') audioController.playDeath()
            }
        }

        const say = (m, c = '#f8d030') => { popups.push({ x: W / 2, y: 64, msg: m, ttl: 70, col: c }) }

        const burst = (x, y, col, n = 10, up = -0.5) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2
                parts.push({ x, y, vx: Math.cos(a) * (0.8 + (i % 3) * 0.4), vy: Math.sin(a) * (0.8 + (i % 3) * 0.4) + up, ttl: 22 + (i % 3) * 6, col })
            }
        }

        const handleEvents = (s, audible) => {
            while (s.events.length) {
                const e = s.events.shift()
                if (e.t === 'ring') {
                    burst(e.x, e.y, '#f8d030', 5, -0.3)
                    if (audible) playSfx('ring')
                } else if (e.t === 'hit') {
                    burst(s.player.x, s.player.y - 12, '#28a8e0', 8)
                    shake = 8
                    flash = 5
                    rumble(150, 1)
                    if (audible) playSfx('hit')
                } else if (e.t === 'stomp') {
                    burst(e.x, e.y - 8, '#b03878', 10)
                    if (audible) playSfx('stomp')
                } else if (e.t === 'jump') {
                    if (audible) playSfx('jump')
                } else if (e.t === 'land') {
                    if (audible) playSfx('land')
                } else if (e.t === 'draft') {
                    if (audible) playSfx('draft')
                } else if (e.t === 'loopEnter') {
                    if (audible) playSfx('loopEnter')
                } else if (e.t === 'loopClear') {
                    say('LOOP CLEARED', '#48e0f0')
                    burst(s.player.x, s.player.y - 12, '#48e0f0', 12)
                    if (audible) playSfx('loopClear')
                } else if (e.t === 'loopFail') {
                    say('TOO SLOW', '#f08060')
                    shake = 6
                    if (audible) playSfx('loopFail')
                } else if (e.t === 'goal') {
                    say('STAGE CLEAR', '#58f878')
                    if (audible) playSfx('goal')
                } else if (e.t === 'death') {
                    shake = 12
                    flash = 8
                    rumble(300, 1)
                    if (audible) playSfx('death')
                } else if (e.t === 'gameOver') {
                    if (audible) playSfx('gameOver')
                }
            }
        }

        const finish = (s) => {
            if (!s.end) return
            if (s.score > topScore) {
                topScore = s.score
                try { localStorage.setItem('arcade.blueblur.top', String(topScore)) } catch { /* private mode */ }
            }
            overAtRef.current = performance.now()
            setFinalInfo({ score: s.score, win: s.end.reason === 'goal', rings: s.rings, top: topScore })
            setSc('over')
        }

        const startPlay = () => {
            // human runs get a fresh seed — the scatter fans differ per run,
            // contract runs get the exact seed the harness hands us
            gs = makeGame({ seed: (Date.now() % 0xffffffff) >>> 0 })
            parts = []
            popups = []
            shake = 0
            flash = 0
            windBucket = 0
            cam = 0
            setFinalInfo(null)
            setSc('play')
        }

        // the attract demo is the pinned proof run: seed 1, planner holds the
        // legal-minimum entry — deterministic, so the attract never differs
        const buildDemo = () => { demo = makeGame({ seed: 1 }) }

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
            // camera: follow with a little lookahead, clamped to the world
            const target = Math.max(0, Math.min(WORLD_W - W, s.player.x - 120))
            cam += (target - cam) * 0.12
            if (Math.abs(target - cam) < 0.4) cam = target
            paintWorld(ctx, s, Math.round(cam), s.tick)
            paintHud(ctx, s)
            // particles
            parts = parts.filter((p) => p.ttl > 0)
            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.ttl--
                ctx.fillStyle = p.col
                ctx.fillRect(Math.round(p.x - cam), Math.round(p.y), 2, 2)
            }
            // popups
            popups = popups.filter((p) => p.ttl > 0)
            for (const p of popups) {
                p.y -= 0.25; p.ttl--
                text5(ctx, p.msg, p.x - textWidth(p.msg, 2) / 2, p.y, p.ttl > 30 ? p.col : '#787878', 2)
            }
            if (flash > 0) {
                ctx.fillStyle = `rgba(248,248,255,${flash / 26})`
                ctx.fillRect(0, 0, W, H)
                flash--
            }
            if (screenRef.current === 'play' && s.phase === 'clear') {
                const b = 'HEADWIND HILLS'
                text5(ctx, b, W / 2 - textWidth(b, 2) / 2, 52, '#f8d030', 2, 'rgba(0,0,0,0.6)')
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
                        handleEvents(demo, false)
                        if (demo.end) buildDemo()
                    } else if (screenRef.current === 'play' && gs && !gs.end) {
                        step(gs, { left: keys.l, right: keys.r, a: keys.a })
                        handleEvents(gs, true)
                        // the wind hiss: a noise tick each time speed steps up
                        const bucket = gs.player.grounded ? Math.floor(Math.abs(gs.player.vx) / 2.4) : -1
                        if (bucket > windBucket && bucket >= 1) playSfx('accel')
                        windBucket = bucket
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
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                startPlay()
                return
            }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                if (code === 'Enter' || code === 'KeyR' || code === 'Space') { startPlay(); return }
                setSc('attract'); return
            }
            if (pausedRef.current) return
            if (code === 'ArrowLeft') keys.l = true
            else if (code === 'ArrowRight') keys.r = true
            else if (code === 'Space' || code === 'ArrowUp') keys.a = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            else if (e.code === 'ArrowRight') keys.r = false
            else if (e.code === 'Space' || e.code === 'ArrowUp') keys.a = false
        }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                startPlay()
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
            window.__blueblurTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    return {
                        screen: screenRef.current,
                        tick: s.tick, phase: s.phase, end: s.end || null,
                        playerX: Math.round(s.player.x), vx: Number(s.player.vx.toFixed(2)),
                        rings: s.rings, lives: s.lives, score: s.score,
                        looping: s.player.looping,
                        loopsCleared: s.stats.loopsCleared, loopsFailed: s.stats.loopsFailed,
                        loopEntryV: Number(s.stats.loopEntryV.toFixed(3)),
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
                id: 'blue-blur',
                buttons: ['left', 'right', 'a'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame({ seed: contractSeed })
                    parts = []; popups = []; shake = 0; flash = 0; windBucket = 0; cam = 0
                    keys = { l: false, r: false, a: false }
                    setSc('play')
                },
                tick: (pad) => {
                    if (!gs || gs.end) return
                    step(gs, { left: !!pad.left, right: !!pad.right, a: !!pad.a })
                    handleEvents(gs, false)
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.end,
                    seed: contractSeed, phase: gs.phase,
                    playerX: Math.round(gs.player.x), rings: gs.rings, lives: gs.lives,
                    loopsCleared: gs.stats.loopsCleared,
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
            if (import.meta.env.DEV) { if (window.__blueblurTest) delete window.__blueblurTest; unexposeGame() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [])

    const handleResume = () => { setPaused(false); pausedRef.current = false }
    const play = screen === 'play'

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {screen === 'attract' && !rotHint && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <AttractMessage className="mb-6 text-sky-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-cyan-300">{PRESS}</p>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <h2 className={`text-4xl font-black mb-2 ${finalInfo.win ? 'text-cyan-300' : 'text-red-400'}`} style={{ textShadow: '3px 3px 0 #000' }}>{finalInfo.win ? 'HEADWIND CLEAR' : 'THE HILLS WIN'}</h2>
                    <p className="text-lg">{String(finalInfo.score).padStart(6, '0')}</p>
                    <p className="text-sm text-sky-300/80 mb-4">TOP {String(finalInfo.top).padStart(6, '0')} &middot; {finalInfo.win ? 'the gale carried you home' : 'the thistles hold the pass'}</p>
                    <p className="text-sm text-sky-100/80 mb-2">ENTER / R runs it back</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'BLUE BLUR')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default BlueBlurGame