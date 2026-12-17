// THE AUTOBATTLE — the arcade shell over ./sim.js (the pure, audited duel:
// the world map, the snap, the knight-jump dogfight, the clash contract),
// ./bot.js (the attract autopilot that IS the win proof), ./art.js (the
// 320x224 two-planes look) and ./sounds.js (the synthesized cabinet).
// Keyboard and touch share one code path; the sim owns the duel, the loop's
// gate and the resolution — this file only paints, listens and rumbles.
// Verify with `npm run autobattlecheck` (Node, no browser).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { useRotateHint } from '../../components/useRotateHint'
import { rumble } from '../../components/gamepadMap'
import { MESSAGES, PRESS } from './attract.js'
import { GAMES } from '../../config/games'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { fitFill } from '../../utils/fitCanvas'
import { makeGame, step, stateHash, W, H, FIXED_DT, SNAP_TICKS, JUMP_TICKS, ARENA } from './sim.js'
import { plan } from './bot.js'
import { playWorldStep, playSnap, playJump, playLand, playClash, playBlow, playPossess, playOver, playToggle } from './sounds.js'
import {
  PAL, paintWorldBoard, paintArenaBoard, paintSnap, paintHud,
  worldCell, arenaCell, drawKnight, text3, textWidth,
} from './art.js'

const SIM_MS = FIXED_DT

const AutobattleGame = () => {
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
        canvas.dataset.autobattleStage = '1'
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
        let raf = 0, last = 0, acc = 0
        const keys = { up: false, down: false, left: false, right: false, toggle: false }
        let shake = 0
        let flash = 0
        let popups = []
        let parts = []
        let topScore = 0
        try { topScore = Number(localStorage.getItem('arcade.autobattle.top') || 0) || 0 } catch { /* private mode */ }

        const say = (m, c = '#f8d030') => { popups.push({ x: W / 2, y: 56, msg: m, ttl: 80, col: c }) }

        const burst = (x, y, col, n = 10, spd = 1) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2
                parts.push({ x, y, vx: Math.cos(a) * (0.6 + (i % 3) * 0.5) * spd, vy: Math.sin(a) * (0.6 + (i % 3) * 0.5) * spd, ttl: 20 + (i % 3) * 7, col })
            }
        }

        const handleEvents = (s, audible) => {
            while (s.events.length) {
                const e = s.events.shift()
                if (e.t === 'step') {
                    if (audible) playWorldStep()
                } else if (e.t === 'toggle') {
                    say(e.to === 'rook' ? 'THE ROOK ANSWERS' : 'THE KNIGHT RETURNS', '#fff6d8')
                    if (audible) playToggle(e.to === 'rook')
                } else if (e.t === 'snap') {
                    say('THE PLANES SNAP', '#fff6d8')
                    shake = 6
                    if (audible) playSnap()
                } else if (e.t === 'arenaIn') {
                    if (audible) playLand()
                } else if (e.t === 'jump') {
                    if (audible) playJump()
                } else if (e.t === 'clash') {
                    shake = Math.max(shake, 4)
                    if (audible) playClash(e.first)
                } else if (e.t === 'blow') {
                    const p = arenaCell(e.x, e.y)
                    burst(p.x, p.y - 8, e.side === 'light' ? PAL.light.glow : PAL.dark.glow, 8)
                    shake = Math.max(shake, 6)
                    say(e.hp === 0 ? 'DOWN' : '-1', e.side === 'light' ? PAL.dark.glow : PAL.light.glow)
                    if (audible) playBlow(e.side)
                } else if (e.t === 'possess') {
                    flash = 20
                    shake = 10
                    rumble(300, 1)
                    if (s.arena) {
                        const p = arenaCell(s.arena.dark.c, s.arena.dark.r)
                        burst(p.x, p.y - 8, PAL.light.glow, 16, 1.4)
                    }
                    say('POSSESSION +1000', '#fff6d8')
                    if (audible) playPossess()
                } else if (e.t === 'defeat') {
                    flash = 10
                    shake = 8
                    if (audible) playOver()
                }
            }
        }

        const finished = (s) => s.phase === 'won' || s.phase === 'over'

        const finish = (s) => {
            if (!finished(s)) return
            if (s.score > topScore) {
                topScore = s.score
                try { localStorage.setItem('arcade.autobattle.top', String(topScore)) } catch { /* private mode */ }
            }
            overAtRef.current = performance.now()
            setFinalInfo({ score: s.score, won: s.phase === 'won', top: topScore, clashes: s.stats.clashes, jumps: s.stats.jumps })
            setSc('over')
        }

        const startPlay = () => {
            // human runs get a fresh seed — the duel is deterministic per
            // (seed, pads), and the contract hands us the exact seed
            gs = makeGame({ seed: (Date.now() % 0xffffffff) >>> 0 })
            parts = []
            popups = []
            shake = 0
            flash = 0
            keys.up = keys.down = keys.left = keys.right = keys.toggle = false
            setFinalInfo(null)
            setSc('play')
        }

        // the attract demo is the win proof run: seed 1, the bot duels — the
        // dark bishop falls, the demo rebuilds
        const buildDemo = () => { demo = makeGame({ seed: 1 }) }

        // ---------------------------------------------------- paint ----
        const drawPiece = (s, side, p, alpha = 1) => {
            // world phase: the piece on its marble square; arena: with the arc
            if (s.phase === 'world' || s.phase === 'snap') {
                const cell = worldCell(p.c, p.r)
                drawKnight(ctx, cell.x, cell.y + 10, side, s.tick, { bob: Math.sin(s.tick * 0.08 + (side === 'dark' ? 2 : 0)), form: p.form, alpha })
                return
            }
            const a = s.arena
            if (!a) return
            let cx, by, arc = 0, squash = 0
            if (p.jump) {
                const pr = p.jump.t / JUMP_TICKS
                const from = arenaCell(p.jump.fc, p.jump.fr)
                const to = arenaCell(p.jump.tc, p.jump.tr)
                cx = from.x + (to.x - from.x) * pr
                by = from.y + (to.y - from.y) * pr + 12
                arc = Math.sin(Math.PI * pr) * 22
            } else {
                const cell = arenaCell(p.c, p.r)
                cx = cell.x
                by = cell.y + 12
                if (p.landedTick >= 0 && s.tick - p.landedTick < 4) squash = 1 - (s.tick - p.landedTick) / 4
            }
            // the lock: both knights lean face to face while the clash runs
            let lean = 0
            const cl = a.clash
            if (cl && !p.jump) {
                const other = a[side === 'light' ? 'dark' : 'light']
                lean = (Math.sign(other.c - p.c) || 1) * (cl.t < cl.nextBlow ? 0.6 : -0.4)
            }
            const glow = s.phase === 'won' && side === 'dark' ? 1 : 0
            drawKnight(ctx, cx, by, side, s.tick, { arc, squash, lean, glow, form: p.form })
        }

        const paint = () => {
            ctx.save()
            if (shake > 0) {
                ctx.translate(((shake * 7919) % 5) - 2, ((shake * 104729) % 5) - 2)
                shake--
            }
            const s = screenRef.current === 'attract' ? demo : gs
            if (!s) { ctx.restore(); return }
            if (s.phase === 'snap') {
                paintSnap(ctx, s, { t: 1 - s.snapT / SNAP_TICKS })
            } else if (s.phase === 'world') {
                paintWorldBoard(ctx, s.tick)
            } else {
                paintArenaBoard(ctx, s.tick)
            }
            if (s.phase !== 'snap') {
                const inWorld = s.phase === 'world' || s.phase === 'snap'
                // the rook rides the world map too — dim while it sleeps,
                // solid once deployed (slice 3)
                if (inWorld) drawPiece(s, 'light', s.world.rook, s.world.rookDeployed ? 1 : 0.35)
                drawPiece(s, 'light', inWorld ? s.world.light : s.arena.light)
                drawPiece(s, 'dark', inWorld ? s.world.dark : s.arena.dark)
            }
            // the lock ring: a pulsing frame around the two knights
            if (s.arena && s.arena.clash && s.phase === 'arena') {
                const cl = s.arena.clash
                const lp = arenaCell(s.arena.light.c, s.arena.light.r)
                const dp = arenaCell(s.arena.dark.c, s.arena.dark.r)
                const mx = (lp.x + dp.x) / 2, my = (lp.y + dp.y) / 2 - 6
                const pulse = cl.t < cl.nextBlow ? cl.t / cl.nextBlow : 1
                ctx.strokeStyle = pulse > 0.7 ? '#fff6d8' : PAL.gridHot
                ctx.lineWidth = 1
                ctx.strokeRect(Math.min(lp.x, dp.x) - 12, my - 14, Math.abs(dp.x - lp.x) + 24, 28)
                if (pulse > 0.7) text3(ctx, '!', mx - 1, my - 24, '#fff6d8', 1)
            }
            // particles + popups
            parts = parts.filter((p) => p.ttl > 0)
            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.ttl--
                ctx.fillStyle = p.col
                ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2)
            }
            popups = popups.filter((p) => p.ttl > 0)
            for (const p of popups) {
                p.y -= 0.2; p.ttl--
                text3(ctx, p.msg, p.x - textWidth(p.msg) / 2, p.y, p.ttl > 34 ? p.col : '#787878', 1)
            }
            paintHud(ctx, s)
            if (flash > 0) {
                ctx.fillStyle = `rgba(248,248,255,${(flash / 26).toFixed(3)})`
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
                        if (finished(demo)) buildDemo()
                    } else if (screenRef.current === 'play' && gs && !finished(gs)) {
                        step(gs, keys)
                        keys.toggle = false // the toggle is a one-shot edge, never a hold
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
            if (code === 'ArrowLeft') keys.left = true
            else if (code === 'ArrowRight') keys.right = true
            else if (code === 'ArrowUp') keys.up = true
            else if (code === 'ArrowDown') keys.down = true
            else if (code === 'Space' && !e.repeat) keys.toggle = true // the rook answers — a rising edge
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.left = false
            else if (e.code === 'ArrowRight') keys.right = false
            else if (e.code === 'ArrowUp') keys.up = false
            else if (e.code === 'ArrowDown') keys.down = false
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
            window.__autobattleTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    return {
                        screen: screenRef.current,
                        tick: s.tick, phase: s.phase, winner: s.winner,
                        score: s.score,
                        light: s.phase === 'world' || s.phase === 'snap'
                            ? { c: s.world.light.c, r: s.world.light.r }
                            : { c: s.arena.light.c, r: s.arena.light.r, hp: s.arena.light.hp, form: s.arena.light.form },
                        engaged: s.engaged,
                        rook: s.phase === 'world' || s.phase === 'snap'
                            ? { c: s.world.rook.c, r: s.world.rook.r, active: s.world.rookActive, deployed: s.world.rookDeployed }
                            : null,
                        dark: s.phase === 'world' || s.phase === 'snap'
                            ? { c: s.world.dark.c, r: s.world.dark.r }
                            : { c: s.arena.dark.c, r: s.arena.dark.r, hp: s.arena.dark.hp },
                        clashes: s.stats.clashes, jumps: s.stats.jumps,
                        hash: stateHash(s),
                    }
                },
                start: () => startPlay(),
                hash: () => (gs ? stateHash(gs) : 0),
                // the brain plays out: a synchronous fast-forward through the
                // bot's plan (single-threaded — the rAF loop cannot interleave;
                // the hexwardens auto precedent). DEV-only visual/replay proof.
                auto: () => {
                    if (!gs || finished(gs)) return 'auto: idle'
                    let n = 0
                    while (!finished(gs) && n++ < 20000) {
                        step(gs, plan(gs))
                        handleEvents(gs, false)
                    }
                    finish(gs)
                    return `auto: tick ${gs.tick} phase=${gs.phase} winner=${gs.winner || '-'}`
                },
                gameTime: () => (gs ? gs.tick / 60 : 0),
                simSleep: (secs) => new Promise((res) => {
                    const target = gs ? gs.tick + Math.round(secs * 60) : 0
                    const iv = setInterval(() => {
                        if (!gs || gs.tick >= target || screenRef.current !== 'play') { clearInterval(iv); res() }
                    }, 16)
                }),
            }
            exposeGame({
                id: 'autobattle',
                buttons: ['up', 'down', 'left', 'right', 'a'], // 'a' = Space/A: starts, restarts, and toggles the rook on the world map
                reset: (seed) => {
                    gs = makeGame({ seed: seed >>> 0 })
                    parts = []; popups = []; shake = 0; flash = 0
                    keys.up = keys.down = keys.left = keys.right = keys.toggle = false
                    setSc('play')
                },
                tick: (pad) => {
                    if (!gs || finished(gs)) return
                    step(gs, { up: !!pad.up, down: !!pad.down, left: !!pad.left, right: !!pad.right })
                    handleEvents(gs, false)
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: finished(gs),
                    seed: gs.seed,
                    phase: gs.phase, winner: gs.winner,
                    lightHp: gs.arena ? gs.arena.light.hp : null,
                    darkHp: gs.arena ? gs.arena.dark.hp : null,
                    clashes: gs.stats.clashes, jumps: gs.stats.jumps,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                // no snapshot/restore: the sim state holds nothing JSON can't
                // copy, but the contract never needs it here (#391 precedent)
            })
        }

        exposeFeedbackState(() => ({ tick: gs ? gs.tick : 0, score: gs ? gs.score : 0, done: !!gs && finished(gs), phase: gs ? gs.phase : 'attract' }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__autobattleTest) delete window.__autobattleTest; unexposeGame() }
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
                    <AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-violet-300">{PRESS}</p>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <h2 className={`text-4xl font-black mb-2 ${finalInfo.won ? 'text-amber-300' : 'text-violet-400'}`} style={{ textShadow: '3px 3px 0 #000' }}>{finalInfo.won ? 'POSSESSION' : 'THE DARK HOLDS'}</h2>
                    <p className="text-lg">{String(finalInfo.score).padStart(6, '0')}</p>
                    <p className="text-sm text-amber-300/80 mb-4">TOP {String(finalInfo.top).padStart(6, '0')} &middot; {finalInfo.jumps} JUMPS &middot; {finalInfo.clashes} CLASHES</p>
                    <p className="text-sm text-amber-100/80 mb-2">ENTER / R duels again</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'THE AUTOBATTLE')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default AutobattleGame