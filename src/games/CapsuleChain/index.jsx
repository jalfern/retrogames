// CAPSULE CHAIN — the arcade shell over ./sim.js (the pure, audited
// simulation) and ./planner.js (the autopilot that scripts the attract demo).
// 256x240 at cabinet scale: THE AMBER REACH at dusk — violet sky over cinder
// mesas, two glowing capsules, one wayshrine on its pillar, and the SKYLARK
// riding the speed bar's notches with its escort train of pods behind it.
// Keyboard and touch share one code path; the
// sim owns the scroll, the chain and the death law — this file only paints
// and listens. Verify with `npm run capsulechaincheck` (Node, no browser).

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
import { makeGame, step, stateHash, attachPods, W, H, FIXED_DT, GOAL_X, CHAIN } from './sim.js'
import { plan } from './planner.js'
import { SFX } from './sounds.js'
import { paintWorld, paintHud, camXOf } from './art.js'

const SIM_MS = FIXED_DT

const capsuleCount = (...caps) => {
    const n = caps.filter((c) => c.taken).length
    return n === 0 ? 'whole' : n === caps.length ? 'all taken' : `${n} taken`
}

const CapsuleChainGame = () => {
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
        canvas.dataset.capsuleChainStage = '1'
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
        let keys = { up: false, down: false, left: false, right: false, a: false, b: false, c: false }
        // the speed tap and the bomb tap are EDGES — a quick tap can land
        // between two sim steps (a slow box runs long frames); latch one
        // pending tap so the step always sees it. Held keys ride keys.b/c.
        let pendingB = 0
        let pendingC = 0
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
                    const cols = e.kind === 'missile' ? ['#f8f8f8', '#f8a800']
                        : e.kind === 'beam' ? ['#f8f8f8', '#3ce8f8']
                        : ['#f8d800', '#f8f8f8']
                    burst(e.x + 11, e.y, cols, 3, 0.6)
                    // the train fires with the ship — a spark at every pod muzzle
                    if (e.pods) {
                        for (const [px, py] of e.pods) burst(px + 5, py, ['#3ce8f8', '#f8f8f8'], 2, 0.5)
                    }
                    if (audible) playSfx(e.kind === 'missile' ? 'missile' : e.kind === 'beam' ? 'beamFire' : 'fire')
                } else if (e.t === 'speed') {
                    if (audible) playSfx(`speed${e.notch}`)
                } else if (e.t === 'upgrade') {
                    burst(e.x, e.y, ['#f8d800', '#f8a800', '#f8f8f8', '#ffb020'], 22, 1.5)
                    flash = Math.max(flash, 6)
                    if (e.rung === 'pods') {
                        say('ESCORT PODS ONLINE', '#3ce8f8')
                        if (audible) playSfx('podsOn')
                    } else if (e.rung === 'shield') {
                        say('SHIELD ONLINE — ONE HIT FOR THE CHAIN', '#3ce8f8')
                        if (audible) playSfx('shieldOn')
                    } else if (e.rung === 'beam') {
                        say('BEAM ONLINE — TWO BOLTS, ONE SWATH', '#f8f8f8')
                        if (audible) playSfx('beamOn')
                    } else {
                        say('MISSILE ONLINE', '#ffb020')
                        if (audible) playSfx('upgrade')
                    }
                } else if (e.t === 'shieldPop') {
                    // the bubble takes the hit — a ring of cyan shards, the
                    // chain steps back, the ship rides on
                    burst(e.x, e.y, ['#3ce8f8', '#f8f8f8', '#78d8e8'], 18, 1.4)
                    shake = Math.max(shake, 6)
                    flash = Math.max(flash, 4)
                    rumble(200, 0.7)
                    say('SHIELD POPPED — CHAIN BACK TO THE TRAIN', '#3ce8f8')
                    if (audible) playSfx('shieldPop')
                } else if (e.t === 'bomb') {
                    // the wipe — a wide white-out ring, the screen shakes, and
                    // the sim's bombFlash paints the flash itself
                    burst(e.x, e.y, ['#f8f8f8', '#f8d800', '#ffb020', '#3ce8f8'], 30, 2.2)
                    shake = Math.max(shake, 12)
                    rumble(360, 1)
                    say('BOMB AWAY', '#f8f8f8')
                    if (audible) playSfx('bomb')
                } else if (e.t === 'dud') {
                    burst(e.x, e.y, ['#785878', '#f8d800'], 8, 0.8)
                    if (audible) playSfx('dud')
                } else if (e.t === 'tell') {
                    burst(e.x, e.y, ['#f8f8f8'], 5, 0.7)
                    if (audible) playSfx('tell')
                } else if (e.t === 'shrine-open') {
                    burst(e.x - 8, e.y, ['#ffb020', '#f8a800'], 10, 1)
                    shake = Math.max(shake, 3)
                    if (audible) playSfx('shrineOpen')
                } else if (e.t === 'shrine-shot') {
                    burst(e.x, e.y, ['#f8a800', '#f8d800'], 6, 0.9)
                    if (audible) playSfx('shrineShot')
                } else if (e.t === 'shrine-hit') {
                    burst(e.x, e.y, ['#f8f8f8', '#f8d800'], 6, 0.9)
                    shake = Math.max(shake, 3)
                    if (audible) playSfx('shrineHit')
                } else if (e.t === 'shrine-boom') {
                    burst(e.x, e.y, ['#5d4463', '#c86810', '#f83800', '#f8d800'], 20, 1.5)
                    shake = Math.max(shake, 10)
                    flash = Math.max(flash, 6)
                    rumble(240, 1)
                    say('+300')
                    if (audible) playSfx('shrineBoom')
                } else if (e.t === 'death') {
                    // the ship scatters — pale hull fragments wide
                    burst(e.x, e.y, ['#b8c8d8', '#f8a800', '#f8d800', '#f8f8f8'], 26, 1.8)
                    shake = Math.max(shake, 14)
                    flash = Math.max(flash, 10)
                    rumble(420, 1)
                    if (e.chain === 'pods') say('THE PODS ARE LOST', '#3ce8f8')
                    else if (e.chain === 'shield') say('THE BUBBLE IS LOST', '#3ce8f8')
                    else if (e.chain === 'beam') say('THE BEAM IS LOST', '#f8f8f8')
                    if (audible) playSfx('death')
                } else if (e.t === 'respawn') {
                    burst(e.x, e.y, ['#3ce8f8', '#f8f8f8'], 10, 1)
                    say('CHAIN STRIPPED — GUN', '#b8c8d8')
                    if (audible) playSfx('respawn')
                } else if (e.t === 'gate') {
                    burst(e.x, 120, ['#f8d800', '#f8f8f8', '#ffb020'], 20, 1.3)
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
            pendingB = 0
            pendingC = 0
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
            // particles live in world space (bursts spawn at sim coordinates),
            // so the camera comes off before the ink — drawing them raw
            // detaches every flash from its cause by +camX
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
                ctx.fillStyle = q.ttl > 25 ? q.col : '#785878'
                ctx.fillText(q.msg, Math.round(q.x - q.msg.length * 2.4), Math.round(q.y))
            }
            if (flash > 0) {
                ctx.fillStyle = `rgba(248,216,0,${flash / 30})`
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
                        if (demo.end) buildDemo()
                    } else if (screenRef.current === 'play' && gs && !gs.end) {
                        step(gs, {
                            up: keys.up, down: keys.down, left: keys.left, right: keys.right,
                            a: keys.a, b: keys.b || pendingB > 0, c: keys.c || pendingC > 0,
                        })
                        if (pendingB > 0) pendingB--
                        if (pendingC > 0) pendingC--
                        handleEvents(gs, true)
                        // the train's hum — a quiet bed while the pods ride
                        if (gs.player.pods.length && gs.tick % 45 === 0) playSfx('podhum')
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
            if (code === 'ArrowUp') keys.up = true
            else if (code === 'ArrowDown') keys.down = true
            else if (code === 'ArrowLeft') keys.left = true
            else if (code === 'ArrowRight') keys.right = true
            else if (code === 'Space') keys.a = true
            else if (code === 'KeyX') { keys.b = true; pendingB++ }
            else if (code === 'KeyC') { keys.c = true; pendingC++ }
        }
        const onUp = (e) => {
            if (e.code === 'ArrowUp') keys.up = false
            else if (e.code === 'ArrowDown') keys.down = false
            else if (e.code === 'ArrowLeft') keys.left = false
            else if (e.code === 'ArrowRight') keys.right = false
            else if (e.code === 'Space') keys.a = false
            else if (e.code === 'KeyX') keys.b = false
            else if (e.code === 'KeyC') keys.c = false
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
            window.__capsulechainTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    return {
                        screen: screenRef.current,
                        tick: s.tick, phase: s.phase, end: s.end || null,
                        x: Math.round(s.player.x), y: Math.round(s.player.y),
                        chain: CHAIN[s.player.chain], pods: s.player.pods.length, notch: s.speedNotch,
                        deaths: s.deaths, score: s.score,
                        capsule: s.capsule.taken, capsule2: s.capsule2.taken,
                        capsule3: s.capsule3.taken, capsule4: s.capsule4.taken,
                        shield: s.shield, bombs: s.bombs, shrine: s.shrine.alive,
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
                id: 'capsule-chain',
                buttons: ['up', 'down', 'left', 'right', 'a', 'b', 'c'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame()
                    parts = []; popups = []; shake = 0; flash = 0
                    keys = { up: false, down: false, left: false, right: false, a: false, b: false, c: false }
                    pendingB = 0
                    pendingC = 0
                    setSc('play')
                },
                tick: (pad) => {
                    if (!gs || gs.end) return
                    step(gs, {
                        up: !!pad.up, down: !!pad.down, left: !!pad.left, right: !!pad.right,
                        a: !!pad.a, b: !!pad.b, c: !!pad.c,
                    })
                    handleEvents(gs, false)
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.end,
                    seed: contractSeed, phase: gs.phase, deaths: gs.deaths,
                    chain: gs.player.chain, pods: gs.player.pods.length, notch: gs.speedNotch,
                    x: Math.round(gs.player.x), y: Math.round(gs.player.y),
                    capsule: gs.capsule.taken, capsule2: gs.capsule2.taken,
                    capsule3: gs.capsule3.taken, capsule4: gs.capsule4.taken,
                    shield: gs.shield, bombs: gs.bombs, shrine: gs.shrine.alive,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
            mountDbg({
                title: 'CAPSULE CHAIN',
                getState: () => {
                    const s = gs || demo
                    if (!s) return ['no state']
                    return [
                        `screen ${screenRef.current} · phase ${s.phase} · tick ${s.tick}`,
                        `x ${Math.round(s.player.x)} y ${Math.round(s.player.y)} · chain ${CHAIN[s.player.chain]} · pods ${s.player.pods.length} · notch ${s.speedNotch}`,
                        `shield ${s.shield ? 'up' : 'down'} · bombs ${s.bombs}`,
                        `deaths ${s.deaths} · score ${s.score} · capsules ${capsuleCount(s.capsule, s.capsule2, s.capsule3, s.capsule4)} · shrine ${s.shrine.alive ? `alive (${s.shrine.state})` : 'rubble'}`,
                        `shots ${s.shots.length} · bolts ${s.bolts.length}`,
                    ]
                },
                actions: [
                    { label: 'UPGRADE: MISSILE', run: () => { if (gs) { gs.player.chain = 1; gs.player.pods = []; gs.shield = false; return 'chain: missile' } return 'no run' } },
                    { label: 'ATTACH: PODS', run: () => { if (gs) { gs.player.chain = 2; attachPods(gs); return 'train: 2 pods' } return 'no run' } },
                    { label: 'RAISE: SHIELD', run: () => { if (gs) { gs.player.chain = 3; gs.shield = true; return 'bubble: up' } return 'no run' } },
                    { label: 'ARM: BEAM', run: () => { if (gs) { gs.player.chain = 4; gs.shield = false; return 'weapon: beam' } return 'no run' } },
                    { label: 'WARP: GATE', run: () => { if (gs) { gs.player.x = GOAL_X - 8; gs.camX = 3072 - 256; return 'at the gate' } return 'no run' } },
                    { label: 'KILL SHRINE', run: () => { if (gs && gs.shrine.alive) { gs.shrine.alive = false; gs.shrine.hp = 0; gs.score += 300; return 'rubble' } return 'no run' } },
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
                if (window.__capsulechainTest) delete window.__capsulechainTest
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
                    <h2 className="text-4xl font-black mb-2 text-yellow-300" style={{ textShadow: '3px 3px 0 #000' }}>REACH CLEAR</h2>
                    <p className="text-lg">{String(finalInfo.score).padStart(6, '0')}</p>
                    <p className="text-sm text-cyan-300/80 mb-4">{finalInfo.deaths === 0 ? 'not once stripped' : `the reach took you ${finalInfo.deaths} time${finalInfo.deaths === 1 ? '' : 's'}`}</p>
                    <p className="text-sm text-cyan-100/80 mb-2">the reach holds more — bomb, bubble, beam</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'CAPSULE CHAIN')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} thirdAction={{ code: 'KeyC', label: 'BOMB' }} />
        </div>
    )
}

export default CapsuleChainGame