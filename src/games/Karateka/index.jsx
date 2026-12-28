// KARATEKA — the arcade shell over ./sim.js (the pure, audited simulation)
// and ./planner.js (the autopilot that scripts the attract demo). 320x180,
// Boyd-arcade palette: dusk over the desert, the fortress on the far ridge,
// the collapsing bridge over the gorge. Keyboard and touch share one code
// path; the sim owns the duel, the bridge discipline and the score — this
// file only paints and listens.
// Verify with `npm run karatekacheck` (Node, no browser).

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
import { makeGame, step, stateHash, W, H, FIXED_DT } from './sim.js'
import { plan } from './planner.js'
import { SFX } from './sounds.js'
import { paintWorld, paintHud, text5, textWidth } from './art.js'

const SIM_MS = FIXED_DT

const KaratekaGame = () => {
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
        canvas.dataset.karatekaStage = '1'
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
        let keys = { l: false, r: false, down: false, punch: false, kick: false, throw: false }
        let shake = 0
        let flash = 0
        let popups = []
        let parts = []
        let topScore = 0
        try { topScore = Number(localStorage.getItem('arcade.karateka.top') || 0) || 0 } catch { /* private mode */ }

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

        const say = (m, c = '#f8d800') => { popups.push({ x: W / 2, y: 66, msg: m, ttl: 70, col: c }) }

        const burst = (x, y, col, n = 10) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2
                parts.push({ x, y, vx: Math.cos(a) * (0.8 + (i % 3) * 0.4), vy: Math.sin(a) * (0.8 + (i % 3) * 0.4) - 0.5, ttl: 22 + (i % 3) * 6, col })
            }
        }

        const handleEvents = (s, audible) => {
            while (s.events.length) {
                const e = s.events.shift()
                if (e.t === 'hit') {
                    const ex = s.enemy.x
                    burst(ex - 4, 102, '#f8a800', 8)
                    shake = 6
                    const sfx = e.how === 'kick' ? 'kick' : e.how === 'throw' ? 'throw' : 'punch'
                    if (audible) playSfx(sfx)
                } else if (e.t === 'whiff') {
                    if (audible) playSfx('whiff')
                } else if (e.t === 'ko') {
                    burst(s.enemy.x, 104, '#f8d800', 16)
                    shake = 12
                    flash = 8
                    rumble(300, 1)
                    if (audible) playSfx('ko')
                } else if (e.t === 'hurt') {
                    burst(s.player.x, 104, '#e84a2e', 8)
                    shake = 10
                    flash = 6
                    if (audible) playSfx('hurt')
                } else if (e.t === 'blocked') {
                    burst(s.player.x, 100, '#c8c0ac', 5)
                    if (audible) playSfx('block')
                } else if (e.t === 'won') {
                    if (audible) playSfx('win')
                    say('THE FAR LEDGE', '#58f878')
                } else if (e.t === 'fell') {
                    if (audible) playSfx('fall')
                } else if (e.t === 'lost') {
                    // the duel lost: the death dirge rings under the over card
                    // instead of silence after the fatal thud (#12075)
                    if (audible) playSfx('lose')
                } else if (e.t === 'bodyfall') {
                    // the body goes with the bridge: the crumble rumble (#12075)
                    if (audible) playSfx('fall')
                }
            }
        }

        const finish = (s) => {
            if (!s.end) return
            if (s.score > topScore) {
                topScore = s.score
                try { localStorage.setItem('arcade.karateka.top', String(topScore)) } catch { /* private mode */ }
            }
            overAtRef.current = performance.now()
            setFinalInfo({ score: s.score, win: s.phase === 'won', reason: s.end.reason, top: topScore })
            setSc('over')
        }

        const startPlay = () => {
            gs = makeGame({})
            parts = []
            popups = []
            shake = 0
            flash = 0
            setFinalInfo(null)
            setSc('play')
        }

        const buildDemo = () => { demo = makeGame({}) }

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
                text5(ctx, p.msg, p.x - textWidth(p.msg, 2) / 2, p.y, p.ttl > 30 ? p.col : '#787878', 2)
            }
            if (flash > 0) {
                ctx.fillStyle = `rgba(248,56,0,${flash / 26})`
                ctx.fillRect(0, 0, W, H)
                flash--
            }
            if (screenRef.current === 'play' && s.phase === 'banner') {
                // Two centered lines at scale 3: 22 chars on one line advance
                // 393px on a 320px canvas, so the card read clipped (#9365).
                text5(ctx, 'THE COLLAPSING', W / 2 - textWidth('THE COLLAPSING', 3) / 2, 62, '#f8d800', 3)
                text5(ctx, 'BRIDGE', W / 2 - textWidth('BRIDGE', 3) / 2, 81, '#f8d800', 3)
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
                        step(gs, {
                            left: keys.l, right: keys.r, block: keys.down,
                            punch: keys.punch, kick: keys.kick, throw: keys.throw,
                        })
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
            if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'Space'].includes(code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                startPlay()
                return
            }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                // The card promises ANY KEY — so any key runs it back (#12075).
                // Only the 800ms guard stands between the fatal press and the
                // rematch; '?' returned above (it is the pause key, not play).
                startPlay()
                return
            }
            if (pausedRef.current) return
            if (code === 'ArrowLeft') keys.l = true
            else if (code === 'ArrowRight') keys.r = true
            else if (code === 'ArrowDown') keys.down = true
            else if (code === 'Space') keys.punch = true
            else if (code === 'KeyX') keys.kick = true
            else if (code === 'KeyZ') keys.throw = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            else if (e.code === 'ArrowRight') keys.r = false
            else if (e.code === 'ArrowDown') keys.down = false
            else if (e.code === 'Space') keys.punch = false
            else if (e.code === 'KeyX') keys.kick = false
            else if (e.code === 'KeyZ') keys.throw = false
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
            window.__karatekaTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    return {
                        screen: screenRef.current,
                        tick: s.tick, phase: s.phase, end: s.end || null,
                        playerX: Math.round(s.player.x), playerHp: s.player.hp,
                        enemyX: Math.round(s.enemy.x), enemyHp: s.enemy.hp,
                        gapX: Math.round(s.gapX), score: s.score,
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
                id: 'karateka',
                buttons: ['left', 'right', 'down', 'a', 'b'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame({})
                    parts = []; popups = []; shake = 0; flash = 0
                    keys = { l: false, r: false, down: false, punch: false, kick: false, throw: false }
                    setSc('play')
                },
                tick: (pad) => {
                    // #10829: no `gs.end` gate here. The contract owns the clock
                    // while it drives step(); sim.js keeps the tick running after
                    // won/lost (step() does `tick++; return` once phase is won/lost),
                    // and that is the only path that can reach that line — the rAF
                    // loop above gates on `!gs.end` itself, so real play still
                    // freezes on the death frame. Gating spec.tick on gs.end froze
                    // the contract tick at the death tick and failed `run survives
                    // all 600 ticks`. handleEvents drains its queue, so it is inert
                    // once the end event has been consumed.
                    if (!gs) return
                    step(gs, { left: !!pad.left, right: !!pad.right, block: !!pad.down, punch: !!pad.a, kick: !!pad.b, throw: false })
                    handleEvents(gs, false)
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.end,
                    seed: contractSeed, phase: gs.phase,
                    playerX: Math.round(gs.player.x), playerHp: gs.player.hp,
                    enemyX: Math.round(gs.enemy.x), enemyHp: gs.enemy.hp,
                    gapX: Math.round(gs.gapX),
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
            if (import.meta.env.DEV) { if (window.__karatekaTest) delete window.__karatekaTest; unexposeGame() }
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
        // #8925: the rails are real at >=1200px (GameChrome #5160 publishes
        // --rail-w), and a full-bleed stage lands its edge-pinned HUD on the
        // wood — "AKIRA" read as "RA", the enforcer's name and TOP score ran
        // off. Inset the whole surface between the boards like the 58 titles
        // that already do; the stage then measures the visible box and centers
        // the canvas inside it.
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {screen === 'attract' && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-yellow-300">{PRESS}</p>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <h2 className={`text-4xl font-black mb-2 ${finalInfo.win ? 'text-yellow-300' : 'text-red-400'}`} style={{ textShadow: '3px 3px 0 #000' }}>{finalInfo.win ? 'THE FAR LEDGE' : finalInfo.reason === 'fell' ? 'YOU FELL' : 'KNOCKED DOWN'}</h2>
                    <p className="text-lg">{String(finalInfo.score).padStart(6, '0')}</p>
                    <p className="text-sm text-cyan-300/80 mb-4">TOP {String(finalInfo.top).padStart(6, '0')} &middot; {finalInfo.win ? 'the gate is open' : finalInfo.reason === 'fell' ? 'the bridge claimed you' : 'the enforcer knocked you down'}</p>
                    <p className="text-sm text-cyan-100/80 mb-2">ANY KEY runs it back</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'KARATEKA')} onResume={handleResume} />}
            <VirtualControls
                visible={play && !paused}
                secondAction={{ label: 'KICK', code: 'KeyX' }}
                thirdAction={{ label: 'THROW', code: 'KeyZ' }}
            />
        </div>
    )
}

export default KaratekaGame
