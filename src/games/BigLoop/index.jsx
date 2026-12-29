// BIG LOOP — the arcade shell over ./sim.js (the pure, deterministic rail
// flight), ./planner.js (the autopilot: the harness proof AND the attract
// brain), ./art.js (320x224, everything in code) and ./sounds.js (the synth
// cabinet). Keyboard and touch share one code path; the sim owns the rail,
// the loop and THE LONG — this file only paints, listens and rumbles.
// Verify with `npm run bigloopcheck` (Node, no browser).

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
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { makeRun, tickBigLoop, stateHash, ZONES, VIEW_W as W, VIEW_H as H } from './sim.js'
import { plan } from './planner.js'
import { drawWorld, drawTitle, drawContinue } from './art.js'
import { bedFor } from './music.js'
import { audioController } from '../../utils/AudioController'
import { sfxShoot, sfxKill, sfxHurt, sfxRing, sfxPower, sfxLoop, sfxBoss, sfxClear, sfxGameover, sfxWisp, sfxAnvil, sfxEnrage } from './sounds.js'

const SIM_MS = 1000 / 60

const BigLoopGame = () => {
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
        canvas.dataset.bigloopStage = '1'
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
        let keys = { l: false, r: false, u: false, d: false, fire: false }
        let bank = 0
        let bed = '' // the music bed now playing ('' = silence) — #12340 gap 1
        let topScore = 0
        try { topScore = Number(localStorage.getItem('arcade.bigloop.top') || 0) || 0 } catch { /* private mode */ }
        // sfx edge-watch: the sim counts, the shell speaks
        const prev = { hurt: 0, kill: 0, ring: 0, orb: 0, wisp: 0, anvil: 0, enrage: 0, loopT: -1, phase: '', bullets: 0, over: false }

        const inputOf = () => ({
            x: (keys.r ? 1 : 0) - (keys.l ? 1 : 0),
            y: (keys.u ? 1 : 0) - (keys.d ? 1 : 0),
            shoot: keys.fire,
        })

        const watchSfx = (st, audible) => {
            if (st.hurtSfx === 14 && prev.hurt !== 14) {
                rumble(250, 1)
                if (audible) sfxHurt()
            }
            if (st.killSfx > 0 && prev.kill <= 0 && audible) sfxKill()
            if (st.ringSfx === 12 && prev.ring !== 12 && audible) sfxRing()
            if (st.orbSfx === 12 && prev.orb !== 12 && audible) sfxPower()
            if (st.wispSfx === 10 && prev.wisp !== 10 && audible) sfxWisp()
            if (st.anvilSfx === 12 && prev.anvil !== 12 && audible) sfxAnvil()
            if (st.enrageSfx === 14 && prev.enrage !== 14) {
                // THE LONG changes phase (#7711): the roar lands with a shake,
                // audible or not — the frame already answered with the halo.
                rumble(300, 1)
                if (audible) sfxEnrage()
            }
            if (st.loopT >= 0 && prev.loopT < 0) { if (audible) sfxLoop(); rumble(120, 1) }
            if (st.phase === 'boss' && prev.phase !== 'boss' && audible) sfxBoss()
            if (st.phase === 'clear' && prev.phase !== 'clear' && audible) sfxClear()
            if (st.bullets.length > prev.bullets && audible) sfxShoot()
            prev.hurt = st.hurtSfx; prev.kill = st.killSfx; prev.ring = st.ringSfx; prev.orb = st.orbSfx
            prev.wisp = st.wispSfx; prev.anvil = st.anvilSfx; prev.enrage = st.enrageSfx
            prev.loopT = st.loopT; prev.phase = st.phase; prev.bullets = st.bullets.length
        }

        const finish = (st) => {
            // the continue window is still open: the run is not over yet (#7670)
            if (st.phase === 'gameover' && st.contT > 0) return
            if (st.phase !== 'gameover' && st.phase !== 'won') return
            if (st.score > topScore) {
                topScore = st.score
                try { localStorage.setItem('arcade.bigloop.top', String(topScore)) } catch { /* private mode */ }
            }
            overAtRef.current = performance.now()
            setFinalInfo({ score: st.score, win: st.phase === 'won', zone: ZONES[st.zoneIdx].name, top: topScore })
            if (!prev.over) { prev.over = true; sfxGameover() }
            setSc('over')
        }

        const startPlay = () => {
            // human runs get a fresh seed — the rail layout differs per run;
            // contract runs get the exact seed the harness hands us
            gs = makeRun(0, (Date.now() % 0xffffffff) >>> 0)
            gs.phase = 'rail'
            gs.msg = ZONES[0].name; gs.msgT = 120
            prev.over = false
            prev.phase = 'rail'; prev.loopT = -1; prev.hurt = 0; prev.kill = 0; prev.ring = 0; prev.orb = 0; prev.enrage = 0; prev.bullets = 0
            keys = { l: false, r: false, u: false, d: false, fire: false }
            bank = 0
            setFinalInfo(null)
            setSc('play')
        }

        // the attract demo IS the autopilot's flight: same brain the harness
        // proof runs, so what you see is what bigloopcheck certifies
        const buildDemo = () => {
            demo = makeRun(0)
            demo.phase = 'rail'
        }

        // the bed seam (#12340 gap 1): the moment decides the bed via music.js
        // (bedFor), and the bed only ever changes when the moment does — the
        // same shape as every wired title on the shelf. Called every frame, so
        // phase flips (boss, dead, clear, over) re-voice within one frame.
        const watchMusic = () => {
            const st = screenRef.current === 'attract' ? demo : gs
            const want = bedFor({ screen: screenRef.current, phase: st ? st.phase : 'attract', zone: st ? st.zoneIdx : 0 }) || null
            if (want === bed) return
            bed = want
            if (want) audioController.startMusic(want)
            else audioController.stopMusic()
        }

        const paint = () => {
            ctx.fillStyle = '#000'
            ctx.fillRect(0, 0, W, H)
            const s = screenRef.current === 'attract' ? demo : gs
            if (!s) return
            const inp = screenRef.current === 'attract' ? plan(s) : inputOf()
            bank += ((inp.x || 0) * 1 - bank) * 0.15
            drawWorld(ctx, s, s.t, bank)
            if (screenRef.current === 'attract') drawTitle(ctx, s, s.t)
            // the continue window holds the frame open and asks (#7670)
            if (screenRef.current === 'play' && gs && gs.phase === 'gameover' && gs.contT > 0) drawContinue(ctx, gs)
        }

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
                        tickBigLoop(demo, plan(demo))
                        if (demo.phase === 'gameover' || demo.phase === 'won') buildDemo()
                    } else if (screenRef.current === 'play' && gs) {
                        tickBigLoop(gs, inputOf())
                        watchSfx(gs, true)
                        finish(gs)
                    }
                }
            }
            watchMusic()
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
            if (pausedRef.current) return
            if (code === 'ArrowLeft') keys.l = true
            else if (code === 'ArrowRight') keys.r = true
            else if (code === 'ArrowUp') keys.u = true
            else if (code === 'ArrowDown') keys.d = true
            else if (code === 'Space' || code === 'KeyX' || code === 'KeyZ') keys.fire = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            else if (e.code === 'ArrowRight') keys.r = false
            else if (e.code === 'ArrowUp') keys.u = false
            else if (e.code === 'ArrowDown') keys.d = false
            else if (e.code === 'Space' || e.code === 'KeyX' || e.code === 'KeyZ') keys.fire = false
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
            mountDbg({
                title: 'BIG LOOP',
                getState: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    if (!s) return ['no state']
                    return [
                        `screen ${screenRef.current} · phase ${s.phase}`,
                        `zone ${ZONES[s.zoneIdx].name} · d ${Math.round(s.d)}/${ZONES[s.zoneIdx].len}`,
                        `x ${s.x.toFixed(1)} y ${s.y.toFixed(1)} · roll ${(s.roll ?? 0).toFixed(2)}`,
                        `score ${s.score} · lives ${s.lives}${s.boss ? ` · BOSS hp ${s.boss.hp}/${s.boss.max}` : ''}`,
                        `hash ${stateHash(s)}`,
                    ]
                },
                actions: [
                    { label: 'START', run: () => startPlay() },
                    { label: 'TO LOOP', run: () => { if (gs) { gs.phase = 'rail'; gs.d = ZONES[gs.zoneIdx].loops[0][0] - 30 } } },
                    { label: 'TO BOSS', run: () => { if (gs) { gs.phase = 'rail'; gs.d = ZONES[gs.zoneIdx].len - 92; gs.enemies.length = 0 } } },
                    { label: 'KILL BOSS', run: () => { if (gs && gs.boss) gs.boss.hp = 1 } },
                ],
            })
            window.__bigloopTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    return s ? {
                        screen: screenRef.current, phase: s.phase, tick: s.t,
                        zone: s.zoneIdx, d: Math.round(s.d), x: Number(s.x.toFixed(2)), y: Number(s.y.toFixed(2)),
                        roll: Number(s.roll.toFixed(3)), looping: s.loopT >= 0,
                        score: s.score, lives: s.lives, bossHp: s.boss ? s.boss.hp : null,
                        hash: stateHash(s),
                    } : { screen: screenRef.current }
                },
                start: () => startPlay(),
                hash: () => (gs ? stateHash(gs) : 0),
                gameTime: () => (gs ? gs.t / 60 : 0),
                simSleep: (secs) => new Promise((res) => {
                    const target = gs ? gs.t + Math.round(secs * 60) : 0
                    const iv = setInterval(() => {
                        if (!gs || gs.t >= target || screenRef.current !== 'play') { clearInterval(iv); res() }
                    }, 16)
                }),
            }
            exposeGame({
                id: 'big-loop',
                buttons: ['left', 'right', 'up', 'down', 'a'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeRun(0, contractSeed)
                    gs.phase = 'rail'
                    gs.msg = ZONES[0].name; gs.msgT = 120
                    keys = { l: false, r: false, u: false, d: false, fire: false }
                    bank = 0
                    setSc('play')
                },
                tick: (pad) => {
                    if (!gs || gs.phase === 'gameover' || gs.phase === 'won') return
                    tickBigLoop(gs, {
                        x: (pad.right ? 1 : 0) - (pad.left ? 1 : 0),
                        y: (pad.up ? 1 : 0) - (pad.down ? 1 : 0),
                        shoot: !!pad.a,
                    })
                },
                state: () => ({
                    tick: gs ? gs.t : 0, score: gs ? gs.score : 0,
                    done: !!gs && (gs.phase === 'gameover' || gs.phase === 'won'),
                    seed: gs ? gs.seed : (contractSeed >>> 0), phase: gs ? gs.phase : 'attract',
                    zone: gs ? gs.zoneIdx : 0, d: gs ? Math.round(gs.d) : 0,
                    lives: gs ? gs.lives : 0, hash: gs ? stateHash(gs) : 0,
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
        }

        exposeFeedbackState(() => ({ tick: gs ? gs.t : 0, score: gs ? gs.score : 0, done: !!gs && (gs.phase === 'gameover' || gs.phase === 'won'), phase: gs ? gs.phase : 'attract' }))

        return () => {
            unexposeFeedbackState()
            audioController.stopMusic()
            if (import.meta.env.DEV) {
                unmountDbg()
                if (window.__bigloopTest) delete window.__bigloopTest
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

            {screen === 'attract' && !rotHint && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <AttractMessage className="mb-6 text-sky-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-cyan-300">{PRESS}</p>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <h2 className={`text-4xl font-black mb-2 ${finalInfo.win ? 'text-cyan-300' : 'text-red-400'}`} style={{ textShadow: '3px 3px 0 #000' }}>{finalInfo.win ? 'THE LOOP IS YOURS' : 'THE RUSH WINS'}</h2>
                    <p className="text-lg">{String(finalInfo.score).padStart(6, '0')}</p>
                    <p className="text-sm text-sky-300/80 mb-4">TOP {String(finalInfo.top).padStart(6, '0')} &middot; {finalInfo.win ? 'all three rings broken' : `fell on ${finalInfo.zone}`}</p>
                    <p className="text-sm text-sky-100/80 mb-2">TAP / PRESS ANY KEY runs it back</p>
                    <p className="animate-pulse font-bold">THE RAIL IS PATIENT</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'BIG LOOP')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default BigLoopGame