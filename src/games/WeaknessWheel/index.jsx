// WEAKNESS WHEEL — the arcade shell over ./sim.js (the pure, audited
// simulation) and ./planner.js (the autopilot that scripts the attract demo).
// 256x240 at NES scale: the scrapyard line at dusk — rust decks, riveted
// girders, hazard-striped pits, and VOLT-9 running it with a finite-ammo bolt
// cannon. Keyboard and touch share one code path; the sim owns the body, the
// damage table and the stage-death law — this file only paints and listens.
// Verify with `npm run weaknesswheelcheck` (Node, no browser).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { rumble } from '../../components/gamepadMap'
import { MESSAGES, PRESS } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { fitFill } from '../../utils/fitCanvas'
import { makeGame, step, stateHash, W, H, FIXED_DT, GOAL_X, MAX_AMMO } from './sim.js'
import { plan } from './planner.js'
import { SFX } from './sounds.js'
import { paintWorld, paintHud, camXOf } from './art.js'

const SIM_MS = FIXED_DT

const WeaknessWheelGame = () => {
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
        canvas.dataset.weaknessWheelStage = '1'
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
        // the demo's exit from a cleared line: a hold at the gate, a fade to
        // black, a fade in on the next run — no hard cut (#7448 item 3)
        let demoHold = 0, demoFade = 0, demoIn = 0
        let contractSeed = 0
        let raf = 0, last = 0, acc = 0
        let keys = { l: false, r: false, down: false, a: false, b: false }
        let shake = 0
        let flash = 0
        let popups = []
        let parts = []

        const playSfx = (id) => {
            const recipe = SFX[id]
            if (!recipe) return
            for (const v of recipe) {
                if (v.k === 'tone') audioController.playTone(v.f, v.d, v.w, v.v)
                else if (v.k === 'sweep') audioController.playSweep(v.f0, v.f1, v.d, v.w, v.v)
                else if (v.k === 'noise') audioController.playNoise(v.d, v.v)
                else if (v.k === 'fanfare') audioController.playFanfare()
            }
        }

        const burst = (x, y, cols, n = 10, spd = 1) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2 + Math.random() * 0.5
                const s = (0.6 + Math.random() * 0.8) * spd
                parts.push({
                    x, y,
                    vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.4 * spd,
                    ttl: 18 + Math.floor(Math.random() * 14),
                    col: cols[i % cols.length],
                    g: 0.06,
                })
            }
        }

        const say = (msg, col = '#f8d800') => { popups.push({ x: W / 2, y: 70, msg, ttl: 60, col }) }

        // The events the sim speaks — every one has a voice and a visible mark.
        const handleEvents = (s, audible) => {
            while (s.events.length) {
                const e = s.events.shift()
                if (e.t === 'fire') {
                    burst(e.x + 12, e.y, ['#f8d800', '#f8f8f8'], 3, 0.6)
                    if (audible) playSfx('fire')
                } else if (e.t === 'empty') {
                    if (audible) playSfx('empty')
                } else if (e.t === 'jump') {
                    if (audible) playSfx('jump')
                } else if (e.t === 'land') {
                    burst(s.player.x + 10, s.player.y, ['#8c4a2c', '#c87838'], 4, 0.5)
                    if (audible) playSfx('land')
                } else if (e.t === 'slide') {
                    if (audible) playSfx('slide')
                } else if (e.t === 'hit') {
                    burst(e.x, e.y, ['#f8f8f8', '#f8d800'], 6, 0.9)
                    shake = Math.max(shake, 3)
                    if (audible) playSfx('hit')
                } else if (e.t === 'boom') {
                    burst(e.x, e.y, ['#789038', '#4c5c24', '#f83800', '#f8d800'], 18, 1.4)
                    shake = Math.max(shake, 10)
                    flash = Math.max(flash, 6)
                    rumble(240, 1)
                    say('+200')
                    if (audible) playSfx('boom')
                } else if (e.t === 'hurt') {
                    burst(e.x, e.y, ['#e84a2e', '#f8a800'], 8, 1)
                    shake = Math.max(shake, 8)
                    flash = Math.max(flash, 4)
                    if (audible) playSfx('hurt')
                } else if (e.t === 'death') {
                    // the death explosion that scatters — amber fragments wide
                    burst(e.x, e.y, ['#f8a800', '#f8d800', '#f8f8f8', '#c86810'], 26, 1.8)
                    shake = Math.max(shake, 14)
                    flash = Math.max(flash, 10)
                    rumble(420, 1)
                    if (audible) playSfx('death')
                } else if (e.t === 'pickup') {
                    burst(e.x, e.y, ['#3ce8f8', '#f8f8f8'], 8, 0.8)
                    if (audible) playSfx('pickup')
                } else if (e.t === 'respawn') {
                    burst(s.player.x + 10, s.player.y - 12, ['#3ce8f8', '#f8f8f8'], 10, 1)
                    if (audible) playSfx('respawn')
                } else if (e.t === 'gate') {
                    burst(e.x, 160, ['#f8d800', '#f8f8f8', '#3ce8f8'], 20, 1.3)
                    shake = Math.max(shake, 6)
                    if (audible) playSfx('gate')
                }
            }
        }

        const finish = (s) => {
            if (!s.end) return
            overAtRef.current = performance.now()
            setFinalInfo({ score: s.score, deaths: s.deaths })
            setSc('over')
        }

        const startPlay = () => {
            gs = makeGame()
            parts = []
            popups = []
            shake = 0
            flash = 0
            demoHold = 0; demoFade = 0; demoIn = 0
            setFinalInfo(null)
            setSc('play')
        }

        const buildDemo = () => { demo = makeGame() }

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
            paintWorld(ctx, s)
            paintHud(ctx, s)
            // the slide's spark trail — the feel the issue names
            const p = s.player
            if (p.state === 'slide' && screenRef.current !== 'attract') {
                // a roost at the heels, not a scattered line (#7439 item 1):
                // three sparks a frame in a tight cluster, kicked UP and
                // short-lived, so the wake stays under the slide instead of
                // stretching into a thin dotted trail behind it
                for (let i = 0; i < 3; i++) {
                    parts.push({
                        x: p.x + 10 - p.face * 7 + Math.random() * 3 - 1.5, y: p.y - 1,
                        vx: -p.face * (0.2 + Math.random() * 0.5), vy: -(0.6 + Math.random() * 1.4),
                        ttl: 8 + Math.floor(Math.random() * 4),
                        col: i === 0 ? '#f8a800' : (Math.random() < 0.5 ? '#f8d800' : '#f8f8f8'),
                        g: 0.09,
                    })
                }
            }
            // particles — they live in world space (bursts spawn at sim
            // coordinates), so the camera comes off before the ink; drawing
            // them raw detaches every flash from its cause by +camX
            const camX = camXOf(s)
            parts = parts.filter((q) => q.ttl > 0)
            for (const q of parts) {
                q.x += q.vx; q.y += q.vy; q.vy += q.g; q.ttl--
                ctx.fillStyle = q.col
                ctx.fillRect(Math.round(q.x - camX), Math.round(q.y), 2, 2)
            }
            // popups
            popups = popups.filter((q) => q.ttl > 0)
            for (const q of popups) {
                q.y -= 0.3; q.ttl--
                ctx.font = 'bold 8px "Courier New", monospace'
                ctx.textBaseline = 'top'
                ctx.fillStyle = q.ttl > 25 ? q.col : '#787878'
                ctx.fillText(q.msg, Math.round(q.x - q.msg.length * 2.4), Math.round(q.y))
            }
            if (flash > 0) {
                ctx.fillStyle = `rgba(248,216,0,${flash / 30})`
                ctx.fillRect(0, 0, W, H)
                flash--
            }
            // the demo's exit veil — fade out on the cleared line, fade in on
            // the next run; both ends of one continuous black (#7448 item 3)
            const veil = screenRef.current === 'attract' && demo
                ? (demoFade > 0 ? (12 - demoFade) / 12 : demoIn > 0 ? demoIn / 12 : 0)
                : 0
            if (veil > 0) {
                ctx.fillStyle = `rgba(0,0,0,${veil})`
                ctx.fillRect(-4, -4, W + 8, H + 8)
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
                        if (demo.end) {
                            // the cleared line rests at the gate for half a
                            // second, fades to black, and the next run fades
                            // in — the demo never hard-cuts (#7448 item 3)
                            if (demoFade > 0) { if (--demoFade === 0) { buildDemo(); demoIn = 12 } }
                            else if (demoHold > 0) { if (--demoHold === 0) demoFade = 12 }
                            else demoHold = 30
                        } else {
                            if (demoIn > 0) demoIn--
                            step(demo, plan(demo))
                            handleEvents(demo, false)
                        }
                    } else if (screenRef.current === 'play' && gs && !gs.end) {
                        step(gs, {
                            left: keys.l, right: keys.r, down: keys.down,
                            a: keys.a, b: keys.b,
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
                if (code === 'Enter' || code === 'KeyR' || code === 'Space') { startPlay(); return }
                setSc('attract'); return
            }
            if (pausedRef.current) return
            if (code === 'ArrowLeft') keys.l = true
            else if (code === 'ArrowRight') keys.r = true
            else if (code === 'ArrowDown') keys.down = true
            else if (code === 'Space') keys.a = true
            else if (code === 'KeyX') keys.b = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            else if (e.code === 'ArrowRight') keys.r = false
            else if (e.code === 'ArrowDown') keys.down = false
            else if (e.code === 'Space') keys.a = false
            else if (e.code === 'KeyX') keys.b = false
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
            window.__weaknesswheelTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    return {
                        screen: screenRef.current,
                        tick: s.tick, phase: s.phase, end: s.end || null,
                        x: Math.round(s.player.x), y: Math.round(s.player.y),
                        hp: s.player.hp, ammo: s.player.ammo, state: s.player.state,
                        deaths: s.deaths, score: s.score,
                        walkers: s.walkers.filter((w) => w.alive).length,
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
                id: 'weakness-wheel',
                buttons: ['left', 'right', 'down', 'a', 'b'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame()
                    parts = []; popups = []; shake = 0; flash = 0
                    keys = { l: false, r: false, down: false, a: false, b: false }
                    setSc('play')
                },
                tick: (pad) => {
                    if (!gs || gs.end) return
                    step(gs, {
                        left: !!pad.left, right: !!pad.right, down: !!pad.down,
                        a: !!pad.a, b: !!pad.b,
                    })
                    handleEvents(gs, false)
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.end,
                    seed: contractSeed, phase: gs.phase, deaths: gs.deaths,
                    hp: gs.player.hp, ammo: gs.player.ammo,
                    x: Math.round(gs.player.x), y: Math.round(gs.player.y),
                    walkers: gs.walkers.filter((w) => w.alive).length,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
            mountDbg({
                title: 'WEAKNESS WHEEL',
                getState: () => {
                    const s = gs || demo
                    if (!s) return ['no state']
                    return [
                        `screen ${screenRef.current} · phase ${s.phase} · tick ${s.tick}`,
                        `x ${Math.round(s.player.x)} y ${Math.round(s.player.y)} · ${s.player.state}`,
                        `hp ${s.player.hp}/16 · ammo ${s.player.ammo}/16 · deaths ${s.deaths} · score ${s.score}`,
                        `walkers alive ${s.walkers.filter((w) => w.alive).length}/3 · bolts ${s.bolts.length}`,
                    ]
                },
                actions: [
                    { label: 'REFILL AMMO', run: () => { if (gs) { gs.player.ammo = MAX_AMMO; return 'barrel full' } return 'no run' } },
                    { label: 'WARP: GATE', run: () => { if (gs) { gs.player.x = GOAL_X - 8; gs.player.y = 196; return 'at the gate' } return 'no run' } },
                    { label: 'KILL WALKERS', run: () => { if (gs) { let n = 0; for (const w of gs.walkers) if (w.alive) { w.alive = false; w.hp = 0; gs.score += 200; n++ } return `${n} burst` } return 'no run' } },
                ],
            })
        }

        exposeFeedbackState(() => ({
            tick: gs ? gs.tick : 0, score: gs ? gs.score : 0,
            done: !!gs && gs.end != null, phase: gs ? gs.phase : 'attract',
        }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) {
                if (window.__weaknesswheelTest) delete window.__weaknesswheelTest
                unmountDbg()
                unexposeGame()
            }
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
                    <AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-yellow-300">{PRESS}</p>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <h2 className="text-4xl font-black mb-2 text-yellow-300" style={{ textShadow: '3px 3px 0 #000' }}>LINE CLEAR</h2>
                    <p className="text-lg">{String(finalInfo.score).padStart(6, '0')}</p>
                    <p className="text-sm text-cyan-300/80 mb-4">{finalInfo.deaths === 0 ? 'not once knocked down' : `the line took you ${finalInfo.deaths} time${finalInfo.deaths === 1 ? '' : 's'}`}</p>
                    <p className="text-sm text-cyan-100/80 mb-2">the wheel comes next — every boss a key</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'WEAKNESS WHEEL')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default WeaknessWheelGame