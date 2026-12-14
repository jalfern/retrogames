// THE SMILEY WALL — the arcade shell over ./sim.js (the pure, audited
// simulation), ./planner.js (the autopilot the attract demo flies and the
// check graduates on), ./art.js (the vector look) and ./sounds.js (the
// synthesized cabinet and its square-wave voice). Keyboard and touch share one
// code path; the sim owns the maze, the one-shot gate and the Grin — this
// file only paints, listens and rumbles.
// Verify with `npm run smileywallcheck` (Node, no browser).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { rumble } from '../../components/gamepadMap'
import { MESSAGES, PRESS } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { makeGame, step, stateHash, cellOf, debugSpawn, W, H, FIXED_DT } from './sim.js'
import { plan } from './planner.js'
import { SFX, VOICES, VOICE_TEXT } from './sounds.js'
import { paintWorld, paintHud, drawText, textWidth } from './art.js'

const SIM_MS = FIXED_DT

const SmileyWallGame = () => {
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
        canvas.dataset.smileywallStage = '1'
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
        let popups = []
        let parts = []
        let topScore = 0
        let lastVoice = {}
        try { topScore = Number(localStorage.getItem('arcade.smileywall.top') || 0) || 0 } catch { /* private mode */ }

        const playSfx = (id) => {
            const recipe = SFX[id]
            if (!recipe) return
            for (const v of recipe) {
                if (v.k === 'tone') { if (v.f > 0) audioController.playTone(v.f, v.d, v.w, v.v, v.delay) }
                else if (v.k === 'sweep') audioController.playSweep(v.f0, v.f1, v.d, v.w, v.v, undefined, v.delay)
                else if (v.k === 'noise') audioController.playNoise(v.d, v.v)
                else if (v.k === 'fanfare') audioController.playFanfare()
                else if (v.k === 'death') audioController.playDeath()
            }
        }

        const sayVoice = (id) => {
            const text = VOICE_TEXT[id]
            if (text) popups = [{ msg: text, ttl: 110, col: '#f8f0a0' }] // one voice at a time
            const now = performance.now()
            if (lastVoice[id] && now - lastVoice[id] < 2500) return
            lastVoice[id] = now
            for (const v of VOICES[id] || []) {
                if (v.f > 0) audioController.playTone(v.f, v.d, v.w, v.v, v.delay)
            }
        }

        const burst = (x, y, col, n = 10) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2
                parts.push({ x, y, vx: Math.cos(a) * (0.9 + (i % 3) * 0.5), vy: Math.sin(a) * (0.9 + (i % 3) * 0.5), ttl: 20 + (i % 3) * 7, col })
            }
        }

        const handleEvents = (s, audible) => {
            while (s.events.length) {
                const e = s.events.shift()
                if (e.t === 'shot') {
                    if (audible) playSfx('shot')
                } else if (e.t === 'wallBreak') {
                    burst(e.x, e.y, '#7fe8f8', 8)
                    if (audible) playSfx('wallBreak')
                } else if (e.t === 'robotDie') {
                    burst(e.x, e.y, e.type === 'chaser' ? '#f85060' : e.type === 'shooter' ? '#f8b040' : '#48f070', 12)
                    shake = Math.max(shake, 3)
                    if (audible) playSfx('robotDie')
                } else if (e.t === 'spawn') {
                    burst(e.x, e.y, '#9fe8f8', 6)
                    if (audible) playSfx('spawn')
                } else if (e.t === 'eshot') {
                    if (audible) playSfx('eshot')
                } else if (e.t === 'grinSpawn') {
                    shake = 10
                    flash = 6
                    rumble(250, 1)
                    if (audible) playSfx('grinSpawn')
                } else if (e.t === 'voice') {
                    if (audible) sayVoice(e.id)
                    else {
                        const text = VOICE_TEXT[e.id]
                        if (text) popups = [{ msg: text, ttl: 110, col: '#f8f0a0' }]
                    }
                } else if (e.t === 'death') {
                    burst(e.x, e.y, '#e8f8ff', 16)
                    burst(e.x, e.y, '#f85060', 10)
                    shake = 12
                    flash = 8
                    rumble(300, 1)
                    if (audible) playSfx('death')
                } else if (e.t === 'mazeClear') {
                    burst(e.x, e.y, '#40f878', 14)
                    popups = [{ msg: 'MAZE CLEAR  +250', ttl: 90, col: '#40f878' }]
                    if (audible) playSfx('mazeClear')
                } else if (e.t === 'gameOver') {
                    if (audible) playSfx('gameOver')
                }
            }
        }

        const finish = (s) => {
            if (s.phase !== 'over') return
            if (s.score > topScore) {
                topScore = s.score
                try { localStorage.setItem('arcade.smileywall.top', String(topScore)) } catch { /* private mode */ }
            }
            overAtRef.current = performance.now()
            setFinalInfo({ score: s.score, mazes: s.stats.mazes, kills: s.stats.kills, grin: s.stats.grinSpawns, top: topScore })
            setSc('over')
        }

        const startPlay = () => {
            gs = makeGame({ seed: (Date.now() % 0xffffffff) >>> 0 })
            parts = []
            popups = []
            shake = 0
            flash = 0
            setFinalInfo(null)
            setSc('play')
        }

        // the attract demo is the planner's proof run: seed 1, deterministic —
        // the same autopilot smileywallcheck graduates on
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
            paintWorld(ctx, s, s.tick)
            paintHud(ctx, s, topScore)
            parts = parts.filter((p) => p.ttl > 0)
            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.ttl--
                ctx.globalAlpha = Math.min(1, p.ttl / 12)
                ctx.fillStyle = p.col
                ctx.fillRect(Math.round(p.x - 1.5), Math.round(p.y - 1.5), 3, 3)
            }
            ctx.globalAlpha = 1
            popups = popups.filter((p) => p.ttl > 0)
            for (const p of popups) {
                p.ttl--
                ctx.globalAlpha = p.ttl > 25 ? 1 : p.ttl / 25
                drawText(ctx, p.msg, W / 2 - textWidth(p.msg, 2) / 2, 40, 2, p.col)
            }
            ctx.globalAlpha = 1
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
                        handleEvents(demo, false)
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
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                startPlay()
            }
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
            window.__smileywallTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    return {
                        screen: screenRef.current,
                        tick: s.tick, phase: s.phase,
                        playerX: Math.round(s.player.x), playerY: Math.round(s.player.y),
                        robots: s.robots.length, grin: !!s.grin,
                        score: s.score, lives: s.lives, level: s.level,
                        kills: s.stats.kills, mazes: s.stats.mazes,
                        hash: stateHash(s),
                    }
                },
                start: () => startPlay(),
                // the browser drive's deterministic death: a chaser on the
                // player's cell, one tick — the same contact law the sim laws pin
                hurt: () => {
                    if (!gs || gs.phase !== 'play' || gs.spawnGrace > 0) return false
                    const [c, r] = cellOf(gs.player.x, gs.player.y)
                    debugSpawn(gs, 'chaser', c, r)
                    step(gs, {})
                    return gs.phase === 'dying'
                },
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
                id: 'smiley-wall',
                buttons: ['left', 'right', 'up', 'down', 'a'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame({ seed: contractSeed })
                    parts = []; popups = []; shake = 0; flash = 0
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
                    lives: gs.lives, level: gs.level, phase: gs.phase,
                    seed: contractSeed,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
        }

        exposeFeedbackState(() => ({ tick: gs ? gs.tick : 0, score: gs ? gs.score : 0, done: !!gs && gs.phase === 'over', phase: gs ? gs.phase : 'attract' }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__smileywallTest) delete window.__smileywallTest; unexposeGame() }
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

            {screen === 'attract' && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <AttractMessage className="mb-6 text-cyan-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-cyan-300">{PRESS}</p>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <h2 className="text-4xl font-black mb-2 text-red-400" style={{ textShadow: '3px 3px 0 #000' }}>THE WALL HELD</h2>
                    <p className="text-lg">{String(finalInfo.score).padStart(6, '0')}</p>
                    <p className="text-sm text-cyan-300/80 mb-4">TOP {String(finalInfo.top).padStart(6, '0')} &middot; {finalInfo.mazes} maze{finalInfo.mazes === 1 ? '' : 's'} cleared &middot; {finalInfo.kills} robots &middot; The Grin came {finalInfo.grin} time{finalInfo.grin === 1 ? '' : 's'}</p>
                    <p className="text-sm text-cyan-100/80 mb-2">ENTER / R runs it back</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'THE SMILEY WALL')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default SmileyWallGame