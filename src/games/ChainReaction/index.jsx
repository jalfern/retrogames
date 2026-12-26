// CHAIN REACTION — the arcade shell over ./sim.js (the pure, audited
// simulation). 320x256 at cabinet scale: two jelly wells side by side on a
// deep indigo night, four invented jelly-sprite colors, and the chain
// callout scaling up over the center rail. Keyboard and touch share one code
// path; the sim owns the pairs, the pops, the gravity and the CPU — this file
// only paints and listens. Verify with `npm run chainreactioncheck` (Node).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { fitFill } from '../../utils/fitCanvas'
import { makeGame, makeDemo, step, stateHash, W, H, FIXED_DT, DEMO_ROWS } from './sim.js'
import { MESSAGES, PRESS } from './attract.js'
import { SFX } from './sounds.js'
import { makeFx, fxEvent, tickFx, paintWorld } from './art.js'

const SIM_MS = FIXED_DT

const ChainReactionGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [finalInfo, setFinalInfo] = useState(null)
    // #11597: the controls strip rides the letterbox under the wells until the
    // player's first two pairs have landed — then it gets out of the way.
    // Touch screens get the pad instead: the strip names keyboard keys, and the
    // pad band owns the bottom of a phone.
    const [hintPairs, setHintPairs] = useState(0)
    const [touchy] = useState(() => window.matchMedia?.('(pointer: coarse)')?.matches === true)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const setSc = (s) => { screenRef.current = s; setScreen(s) }

        const canvas = document.createElement('canvas')
        canvas.dataset.chainReactionStage = '1'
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
        let keys = { up: false, down: false, left: false, right: false, a: false, b: false }
        let fx = makeFx()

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

        // The events the sim speaks — every one has a voice and a visible mark.
        const handleEvents = (s, audible) => {
            while (s.events.length) {
                const e = s.events.shift()
                fxEvent(fx, e)
                if (!audible) continue
                if (e.t === 'land') {
                    playSfx('land')
                    // the controls strip counts the player's landed pairs (#11597)
                    if (e.side === 'p') setHintPairs((n) => n + 1)
                }
                else if (e.t === 'pop') {
                    playSfx(`pop${Math.min(e.chain, 6)}`)
                    if (e.chain >= 2) playSfx('chain')
                    if (e.chain >= 4) playSfx('bigchain')
                } else if (e.t === 'hold') playSfx('hold')
                else if (e.t === 'garbage') playSfx('send')
                else if (e.t === 'rise') playSfx('stone')
                else if (e.t === 'topout') playSfx('topout')
            }
        }

        const finish = (s) => {
            if (!s.end || s.end === 'demo') return
            overAtRef.current = performance.now()
            setFinalInfo({ pScore: s.p.score, cScore: s.c.score, winner: s.winner, bestChain: Math.max(s.p.bestChain, s.c.bestChain) })
            setSc('over')
            playSfx(s.winner === 'p' ? 'win' : 'lose')
        }

        const startPlay = () => {
            gs = makeGame()
            fx = makeFx()
            keys = { up: false, down: false, left: false, right: false, a: false, b: false }
            setFinalInfo(null)
            setHintPairs(0)
            setSc('play')
        }

        const buildDemo = () => { demo = makeDemo(); fx = makeFx() }

        // ---------------------------------------------------- paint ----
        const paint = () => {
            tickFx(fx)
            const s = screenRef.current === 'attract' ? demo : gs
            if (!s) return
            paintWorld(ctx, s, fx)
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
                        step(demo)
                        handleEvents(demo, false)
                        if (demo.end) buildDemo()
                    } else if (screenRef.current === 'play' && gs && !gs.end) {
                        step(gs, keys)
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
                if (code === 'Enter' || code === 'KeyR' || code === 'Space') { startPlay(); return }
                setSc('attract'); buildDemo(); return
            }
            if (pausedRef.current) return
            if (code === 'ArrowUp') keys.up = true
            else if (code === 'ArrowDown') keys.down = true
            else if (code === 'ArrowLeft') keys.left = true
            else if (code === 'ArrowRight') keys.right = true
            else if (code === 'Space') keys.a = true
            else if (code === 'KeyB') keys.b = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowUp') keys.up = false
            else if (e.code === 'ArrowDown') keys.down = false
            else if (e.code === 'ArrowLeft') keys.left = false
            else if (e.code === 'ArrowRight') keys.right = false
            else if (e.code === 'Space') keys.a = false
            else if (e.code === 'KeyB') keys.b = false
        }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                startPlay(); return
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
            window.__chainreactionTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    return s ? {
                        screen: screenRef.current, tick: s.tick, end: s.end || null, winner: s.winner,
                        pScore: s.p.score, cScore: s.c.score, phase: s.p.phase,
                        bestChain: s.p.bestChain, hash: stateHash(s),
                        pIncoming: s.p.incoming, cIncoming: s.c.incoming, pSent: s.p.sent, cSent: s.c.sent,
                    } : { screen: screenRef.current }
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
                id: 'chain-reaction',
                buttons: ['up', 'down', 'left', 'right', 'a', 'b'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame(contractSeed || undefined)
                    fx = makeFx()
                    keys = { up: false, down: false, left: false, right: false, a: false, b: false }
                    setHintPairs(0)
                    setSc('play')
                },
                tick: (pad) => {
                    if (!gs || gs.end) return
                    step(gs, {
                        up: !!pad.up, down: !!pad.down, left: !!pad.left, right: !!pad.right,
                        a: !!pad.a, b: !!pad.b,
                    })
                    handleEvents(gs, false)
                },
                state: () => ({
                    tick: gs.tick, score: gs.p.score, done: !!gs.end && gs.end !== 'demo',
                    seed: contractSeed, winner: gs.winner, cpuScore: gs.c.score,
                    bestChain: gs.p.bestChain, hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
            mountDbg({
                title: 'CHAIN REACTION',
                getState: () => {
                    const s = gs || demo
                    if (!s) return ['no state']
                    return [
                        `screen ${screenRef.current} · tick ${s.tick} · phase p:${s.p.phase} c:${s.c.phase}`,
                        `score YOU ${s.p.score} — CPU ${s.c.score} · best chain ${s.p.bestChain}/${s.c.bestChain}`,
                        `end ${s.end || '—'} · winner ${s.winner || '—'}`,
                    ]
                },
                actions: [
                    { label: 'LOAD: DEMO WELL', run: () => { if (!gs) return 'no run'; for (const side of [gs.p, gs.c]) { side.grid = DEMO_ROWS.map((row) => row.split('').map((ch) => (ch === '.' ? 0 : Number(ch)))) } return 'demo well loaded' } },
                    { label: 'SEND: 6 STONES TO CPU', run: () => { if (!gs) return 'no run'; gs.c.incoming += 6; return '6 stones banked under the CPU floor' } },
                    { label: 'WIN: TOP THE CPU', run: () => { if (!gs) return 'no run'; gs.end = 'topout'; gs.winner = 'p'; return 'p wins' } },
                ],
            })
        }

        exposeFeedbackState(() => ({
            tick: gs ? gs.tick : 0, score: gs ? gs.p.score : 0,
            done: !!gs && gs.end != null && gs.end !== 'demo', phase: screenRef.current,
        }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) {
                if (window.__chainreactionTest) delete window.__chainreactionTest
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
                    <AttractMessage className="mb-6 text-indigo-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-yellow-300">{PRESS}</p>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <h2 className="text-4xl font-black mb-2 text-yellow-300" style={{ textShadow: '3px 3px 0 #000' }}>
                        {finalInfo.winner === 'p' ? 'YOU OUTLAST THE CPU' : 'THE CPU OUTLASTS YOU'}
                    </h2>
                    <p className="text-lg text-indigo-100">{String(finalInfo.pScore).padStart(7, '0')} — {String(finalInfo.cScore).padStart(7, '0')}</p>
                    <p className="text-sm text-cyan-300/90 mb-4">best chain ×{finalInfo.bestChain}</p>
                    <p className="text-sm text-indigo-100/90 mb-2">the stone rose where the chains landed</p>
                    <p className="animate-pulse font-bold text-yellow-300">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'CHAIN REACTION')} onResume={handleResume} />}
            {/* #11597: one line of controls in the letterbox under the wells,
                for the first two pairs — the touch pad speaks for itself after */}
            {play && !paused && !touchy && hintPairs < 2 && (
                <p className="absolute inset-x-0 bottom-1 text-center font-mono text-[11px] tracking-wide text-indigo-200/80 pointer-events-none">
                    ← → SLIDE · ↑ TURN · ↓ DROP · B HOLD
                </p>
            )}
            <VirtualControls visible={play && !paused} secondAction={{ label: 'HOLD', code: 'KeyB' }} />
        </div>
    )
}

export default ChainReactionGame
