// SANDSTORM SORTIE — the shell over ./sim.js (the pure simulation: the
// inertia flight, the fuel economy, the rack, the mast), ./planner.js (the
// autopilot the attract demo flies and sandstormcheck graduates on), ./art.js
// (the Zeref Basin pixel look) and ./sounds.js (the synthesized cabinet
// voice). The sim owns the helicopter, the fuel and the mast; this file
// paints, listens, rumbles and wires the harness.
// Verify with `npm run sandstormcheck` (Node, no browser).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { rumble } from '../../components/gamepadMap'
import { MESSAGES, PRESS, CHATTER } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { fitFill } from '../../utils/fitCanvas'
import { makeGame, step, stateHash, publicState, CFG, W, H, FIXED_DT, MAP } from './sim.js'
import { plan } from './planner.js'
import { SFX } from './sounds.js'
import { buildTerrain, paintWorld, paintHud, paintObjectiveArrow, drawText, textWidth } from './art.js'

const SIM_MS = FIXED_DT

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

const SandstormSortieGame = () => {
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
        canvas.dataset.sandstormStage = '1'
        canvas.width = W
        canvas.height = H
        canvas.className = 'block'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false // a pixel title keeps its grid

        let gs = null
        let demo = null
        let terrain = null
        let contractSeed = 0
        let raf = 0, last = 0, acc = 0
        let keys = { l: false, r: false, u: false, d: false, a: false }
        let shake = 0
        let flash = 0
        let popups = []
        let parts = []
        let rings = []
        let ticker = null
        let lastRotor = -1
        let topScore = 0
        try { topScore = Number(localStorage.getItem('arcade.sandstormsortie.top') || 0) || 0 } catch { /* private mode */ }

        const playSfx = (id) => {
            const recipe = SFX[id]
            if (!recipe) return
            for (const v of recipe) {
                if (v.k === 'tone') { if (v.f > 0) audioController.playTone(v.f, v.d, v.w, v.v, v.delay) }
                else if (v.k === 'sweep') audioController.playSweep(v.f0, v.f1, v.d, v.w, v.v, undefined, v.delay)
                else if (v.k === 'noise') audioController.playNoise(v.d, v.v)
                else if (v.k === 'fnoise') audioController.playFilteredNoise(v.d, v.v, v.freq, v.delay)
                else if (v.k === 'fanfare') audioController.playFanfare()
                else if (v.k === 'death') audioController.playDeath()
            }
        }

        // particles live in WORLD coordinates; the camera comes off before
        // the ink or every flash detaches from its cause
        const burst = (x, y, col, n = 8, spd = 1) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2
                parts.push({ x, y, vx: Math.cos(a) * (0.8 + (i % 3) * 0.5) * spd, vy: Math.sin(a) * (0.8 + (i % 3) * 0.5) * spd, ttl: 18 + (i % 3) * 8, col, r: 0 })
            }
        }
        const ring = (x, y, col) => rings.push({ x, y, r: 4, ttl: 22, col })

        // the rotor wash: dust off the dunes under the ship, more of it the
        // faster she moves — juice only, Math.random, never into state()
        const wash = (s) => {
            const h = s.heli
            const sp = Math.hypot(h.vx, h.vy)
            const n = sp > 1.2 ? 2 : 1
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2
                parts.push({
                    x: h.x + (Math.random() - 0.5) * 12, y: h.y + (Math.random() - 0.5) * 12,
                    vx: Math.cos(a) * (0.3 + sp * 0.22), vy: Math.sin(a) * (0.3 + sp * 0.22),
                    ttl: 16 + Math.random() * 14, col: Math.random() < 0.5 ? '#c9a05c' : '#b98d4f', r: 0,
                })
            }
            if (s.phase === 'crash' && s.tick % 3 === 0) {
                parts.push({ x: h.x, y: h.y, vx: (Math.random() - 0.5) * 0.4, vy: -0.3 - Math.random() * 0.3, ttl: 34, col: '#4a3c30', r: 0 })
            }
        }

        const handleEvents = (s, audible) => {
            while (s.fx.length) {
                const e = s.fx.shift()
                if (e.t === 'shot') {
                    burst(e.x, e.y, '#f8d048', 4, 0.7)
                    shake = Math.max(shake, 1)
                    if (audible) playSfx('shot')
                } else if (e.t === 'hit') {
                    burst(e.x, e.y, '#f08020', 7, 1)
                    burst(e.x, e.y, '#f8d048', 4, 0.8)
                    shake = Math.max(shake, 2.5)
                    if (audible) playSfx('hit')
                } else if (e.t === 'kill') {
                    burst(e.x, e.y, '#f8d048', 16, 1.4)
                    burst(e.x, e.y, '#f08020', 12, 1.2)
                    burst(e.x, e.y, '#c83838', 8, 1)
                    ring(e.x, e.y, '#f8d048')
                    ring(e.x, e.y, '#f08020')
                    shake = 8
                    flash = 5
                    rumble(240, 1)
                    // the graph's primaries share the fanfare (slice 3): the
                    // popup names what fell, and the bunker's is heavier
                    popups = [{ msg: e.id === 'BUNKER' ? 'BUNKER IS DUST' : 'MAST IS DUST', ttl: 90, col: '#f8d048' }]
                    if (audible) playSfx(e.id === 'BUNKER' ? 'bunkerkill' : 'kill')
                } else if (e.t === 'dumpkill') {
                    // the bonus cooks off — amber, and a lighter weight than
                    // a primary: it was a choice, and the screen says so
                    burst(e.x, e.y, '#f8d048', 14, 1.3)
                    burst(e.x, e.y, '#f08020', 10, 1.1)
                    burst(e.x, e.y, '#b03a2a', 8, 1)
                    ring(e.x, e.y, '#f08020')
                    shake = 6
                    flash = 3
                    rumble(160, 0.7)
                    popups = [{ msg: 'DUMP COOKED OFF', ttl: 80, col: '#f0a020' }]
                    if (audible) playSfx('dumpkill')
                } else if (e.t === 'crashstart') {
                    if (audible) playSfx('crashstart')
                } else if (e.t === 'explode') {
                    burst(e.x, e.y, '#f8d048', 18, 1.5)
                    burst(e.x, e.y, '#f08020', 14, 1.3)
                    burst(e.x, e.y, '#c83838', 10, 1.1)
                    ring(e.x, e.y, '#f08020')
                    shake = 10
                    flash = 7
                    rumble(300, 1)
                    if (audible) playSfx('explode')
                } else if (e.t === 'refuel') {
                    burst(MAP.depot.x, MAP.depot.y, '#f0a020', 6, 0.6)
                    if (audible) playSfx('refuel')
                } else if (e.t === 'refuelpulse') {
                    if (audible) playSfx('refuelpulse')
                } else if (e.t === 'dryfire') {
                    if (audible) playSfx('dryfire')
                } else if (e.t === 'samlaunch') {
                    // a picket's sky-fire: dust ring at the pad, the crack rides
                    ring(e.x, e.y, '#f03030')
                    burst(e.x, e.y, '#f8d048', 6, 0.8)
                    shake = Math.max(shake, 3)
                    if (audible) playSfx('samlaunch')
                } else if (e.t === 'samkill') {
                    // the picket goes up: brighter than a mast hit, no fanfare
                    burst(e.x, e.y, '#f8d048', 14, 1.3)
                    burst(e.x, e.y, '#f08020', 10, 1.1)
                    burst(e.x, e.y, '#6e6e60', 6, 0.9)
                    ring(e.x, e.y, '#f08020')
                    shake = 6
                    if (audible) playSfx('samkill')
                } else if (e.t === 'missilehit') {
                    // the ship took one: same weight as a mast kill, and the
                    // screen knows it — flash, rumble, the ticker screams
                    burst(e.x, e.y, '#f8d048', 16, 1.4)
                    burst(e.x, e.y, '#c83838', 12, 1.2)
                    ring(e.x, e.y, '#c83838')
                    shake = 9
                    flash = 6
                    rumble(320, 1)
                    if (audible) playSfx('missilehit')
                } else if (e.t === 'chatter') {
                    const msg = CHATTER[e.key]
                    if (msg) ticker = { msg, ttl: 300 }
                    if (audible) {
                        playSfx('chatter')
                        if (e.key === 'lowfuel') playSfx('lowfuel')
                    }
                }
            }
        }

        const finish = (s) => {
            if (s.phase !== 'over') return
            if (s.score > topScore) {
                topScore = s.score
                try { localStorage.setItem('arcade.sandstormsortie.top', String(topScore)) } catch { /* private mode */ }
            }
            overAtRef.current = performance.now()
            setFinalInfo({
                score: s.score, top: topScore, result: s.result,
                fuel: Math.max(0, Math.round(s.fuel)), rack: s.rack,
                secs: Math.round(s.tick / 60),
            })
            setSc('over')
            playSfx(s.result === 'complete' ? 'clear' : 'over')
        }

        const startPlay = () => {
            gs = makeGame({ seed: (Date.now() % 0xffffffff) >>> 0 })
            parts = []
            rings = []
            popups = []
            ticker = null
            shake = 0
            flash = 0
            lastRotor = -1
            keys = { l: false, r: false, u: false, d: false, a: false }
            setFinalInfo(null)
            setSc('play')
            playSfx('start')
        }

        // the attract demo is the planner's proof run: seed 1, deterministic —
        // the same autopilot sandstormcheck graduates on (depot route, kill
        // with fuel to spare)
        const buildDemo = () => { demo = makeGame({ seed: 1 }) }

        const camOf = (s) => ({
            x: clamp(s.heli.x - W / 2, 0, CFG.WORLD_W - W),
            y: clamp(s.heli.y - H / 2, 0, CFG.WORLD_H - H),
        })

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
            if (!s || !terrain) { ctx.restore(); return }
            const cam = camOf(s)
            wash(s)
            paintWorld(ctx, s, s.tick, cam, terrain)
            // particles (world coords — the camera comes off before the ink)
            parts = parts.filter((p) => p.ttl > 0)
            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.ttl--
                ctx.globalAlpha = Math.min(1, p.ttl / 12)
                ctx.fillStyle = p.col
                ctx.fillRect(Math.round(p.x - cam.x - 1.5), Math.round(p.y - cam.y - 1.5), 3, 3)
            }
            ctx.globalAlpha = 1
            rings = rings.filter((r) => r.ttl > 0)
            for (const r of rings) {
                r.r += 2.4; r.ttl--
                ctx.globalAlpha = r.ttl / 22
                ctx.strokeStyle = r.col
                ctx.lineWidth = 2
                ctx.beginPath()
                ctx.arc(r.x - cam.x, r.y - cam.y, r.r, 0, Math.PI * 2)
                ctx.stroke()
            }
            ctx.globalAlpha = 1
            popups = popups.filter((p) => p.ttl > 0)
            for (const p of popups) {
                p.ttl--
                ctx.globalAlpha = p.ttl > 25 ? 1 : p.ttl / 25
                drawText(ctx, p.msg, W / 2 - textWidth(p.msg, 2) / 2 + 2, 58, 2, 'rgba(10,8,4,0.8)')
                drawText(ctx, p.msg, W / 2 - textWidth(p.msg, 2) / 2, 56, 2, p.col)
            }
            ctx.globalAlpha = 1
            if (flash > 0) {
                ctx.fillStyle = `rgba(248,248,255,${flash / 30})`
                ctx.fillRect(0, 0, W, H)
                flash--
            }
            paintObjectiveArrow(ctx, s, cam)
            ctx.restore()
            if (ticker) { ticker.ttl--; if (ticker.ttl <= 0) ticker = null }
            paintHud(ctx, s, ticker)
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
                        if (gs.tick % 16 === 0 && gs.tick !== lastRotor) { lastRotor = gs.tick; playSfx('rotor') }
                        // the RWR beeps while any picket has us on radar —
                        // one steady tick, the way the real thing sounds
                        if (gs.rwr && gs.tick % 18 === 0) playSfx('rwr')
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
            else if (code === 'Space') keys.a = true // the cannon is the action button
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
            const s = fitFill(W, H, r.width - 8, r.height - 60)
            canvas.style.width = `${W * s}px`
            canvas.style.height = `${H * s}px`
        }
        window.addEventListener('resize', resize)

        terrain = buildTerrain()
        buildDemo()
        resize()
        raf = requestAnimationFrame(frame)

        // ---------------------------------------------------- DEV ----
        if (import.meta.env.DEV) {
            window.__sandstormTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    if (!s) return { screen: screenRef.current }
                    return {
                        screen: screenRef.current,
                        tick: s.tick, phase: s.phase, result: s.result,
                        x: Math.round(s.heli.x), y: Math.round(s.heli.y),
                        vx: +s.heli.vx.toFixed(3), vy: +s.heli.vy.toFixed(3),
                        fuel: +s.fuel.toFixed(2), rack: s.rack,
                        mastHp: s.mast.hp, mastAlive: s.mast.alive,
                        shells: s.shells.length, score: s.score,
                        rwr: s.rwr, samLaunches: s.samLaunches,
                        sams: s.sams.map((x) => ({ id: x.id, alive: x.alive, hp: x.hp })),
                        missiles: s.missiles.length,
                        hash: stateHash(s),
                    }
                },
                start: () => startPlay(),
                // the DebugKit's cheats, on the hook too: a QA bot needs to
                // see the depot glow and the crash without flying the basin
                warp: (where) => {
                    if (!gs || gs.phase !== 'play') return false
                    const p = where === 'depot' ? MAP.depot
                        : where === 'mast' ? { x: MAP.mast.x, y: MAP.mast.y + 150 }
                        : where === 'bunker' ? { x: MAP.objectives[0].x, y: MAP.objectives[0].y + 100 }
                        : where === 'dump' ? { x: MAP.objectives[1].x, y: MAP.objectives[1].y + 100 }
                        : where === 'sam' ? { x: MAP.sams[0].x + 50, y: MAP.sams[0].y } // inside PICKET-1's envelope
                        : MAP.start
                    gs.heli.x = p.x; gs.heli.y = p.y; gs.heli.vx = 0; gs.heli.vy = 0
                    if (where === 'mast' || where === 'bunker' || where === 'dump') gs.heli.face = -Math.PI / 2
                    return true
                },
                dry: () => { if (gs && gs.phase === 'play') { gs.fuel = 2; return true } return false },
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
                id: 'sandstorm-sortie',
                buttons: ['left', 'right', 'up', 'down', 'a'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame({ seed: contractSeed })
                    parts = []; rings = []; popups = []; ticker = null
                    shake = 0; flash = 0; lastRotor = -1
                    keys = { l: false, r: false, u: false, d: false, a: false }
                    setSc('play')
                },
                tick: (pad) => {
                    if (!gs || gs.phase === 'over') return
                    step(gs, { left: !!pad.left, right: !!pad.right, up: !!pad.up, down: !!pad.down, a: !!pad.a })
                    handleEvents(gs, false)
                },
                state: () => publicState(gs),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
            mountDbg({
                title: 'SANDSTORM SORTIE',
                getState: () => {
                    const s = gs || demo
                    if (!s) return ['no state']
                    return [
                        `screen ${screenRef.current} · phase ${s.phase}${s.result ? ` · ${s.result}` : ''} · tick ${s.tick}`,
                        `x ${Math.round(s.heli.x)} y ${Math.round(s.heli.y)} · v ${Math.hypot(s.heli.vx, s.heli.vy).toFixed(2)} · face ${(s.heli.face * 57.3).toFixed(0)}°`,
                        `fuel ${s.fuel.toFixed(1)}/100 · rack ${s.rack}/18 · score ${s.score}`,
                        `mast ${s.mast.alive ? `${s.mast.hp}/9 hp` : 'DOWN'} · shells ${s.shells.length}`,
                        `sams ${s.sams.map((x) => `${x.id.slice(-1)}:${x.alive ? x.hp + 'hp' : 'dead'}${x.lock ? '/LOCK' : ''}`).join(' ')} · rwr ${s.rwr ? 'LIT' : '—'} · msl ${s.missiles.length} · launches ${s.samLaunches}`,
                        `hash ${(stateHash(s) >>> 0).toString(16)}`,
                    ]
                },
                actions: [
                    { label: 'DRY TANK', run: () => { if (gs) { gs.fuel = 2; return 'on the fumes' } return 'no run' } },
                    { label: 'REFILL', run: () => { if (gs) { gs.fuel = 100; return 'tank full' } return 'no run' } },
                    { label: 'WARP: DEPOT F1', run: () => { if (gs) { gs.heli.x = MAP.depot.x; gs.heli.y = MAP.depot.y; gs.heli.vx = 0; gs.heli.vy = 0; return 'on the pad' } return 'no run' } },
                    { label: 'WARP: MAST', run: () => { if (gs) { gs.heli.x = MAP.mast.x; gs.heli.y = MAP.mast.y + 150; gs.heli.vx = 0; gs.heli.vy = 0; gs.heli.face = -Math.PI / 2; return 'in the firing position' } return 'no run' } },
                    { label: 'WARP: PICKET-1', run: () => { if (gs) { gs.heli.x = MAP.sams[0].x + 50; gs.heli.y = MAP.sams[0].y; gs.heli.vx = 0; gs.heli.vy = 0; return 'inside the envelope — it will paint you in ~60 ticks' } return 'no run' } },
                    { label: 'MAST -1 HP', run: () => { if (gs && gs.mast.alive) { gs.mast.hp--; if (gs.mast.hp <= 0) { gs.mast.alive = false; gs.score += 500 } return `hp ${gs.mast.hp}` } return 'no run' } },
                    { label: 'PLANNER ×60', run: () => { if (!gs) return 'no run'; for (let i = 0; i < 60; i++) step(gs, plan(gs)); return `tick ${gs.tick}` } },
                ],
            })
        }

        exposeFeedbackState(() => ({
            tick: gs ? gs.tick : 0, score: gs ? gs.score : 0,
            done: !!gs && gs.phase === 'over', phase: gs ? gs.phase : 'attract',
            result: gs ? gs.result : null,
        }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) {
                if (window.__sandstormTest) delete window.__sandstormTest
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
                    <p className="text-lg font-mono font-bold animate-pulse text-amber-300">{PRESS}</p>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    {finalInfo.result === 'complete' ? (
                        <h2 className="text-4xl font-black mb-2 text-amber-300" style={{ textShadow: '3px 3px 0 #000' }}>MISSION COMPLETE</h2>
                    ) : (
                        <h2 className="text-4xl font-black mb-2 text-red-400" style={{ textShadow: '3px 3px 0 #000' }}>OUT OF FUEL. OUT OF MISSION.</h2>
                    )}
                    <p className="text-lg">{String(finalInfo.score).padStart(6, '0')}</p>
                    <p className="text-sm text-amber-300/80 mb-4">
                        TOP {String(finalInfo.top).padStart(6, '0')} &middot; FUEL {finalInfo.fuel} &middot; RACK {finalInfo.rack} &middot; {finalInfo.secs}s
                    </p>
                    {finalInfo.result !== 'complete' && (
                        <p className="text-sm text-amber-100/70 mb-2 max-w-md">The direct route is a crash — DEPOT F1 is the mission. Follow the amber chevron.</p>
                    )}
                    <p className="text-sm text-amber-100/80 mb-2">ENTER / R flies it again</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'SANDSTORM SORTIE')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default SandstormSortieGame