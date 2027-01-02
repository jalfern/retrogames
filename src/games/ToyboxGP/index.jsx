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
import { makeGame, step, stateHash, TRACKS, LAPS, W, H, FIXED_DT } from './sim.js'
import { plan } from './planner.js'
import { SFX } from './sounds.js'
import { paintWorld, paintHud, text3, textWidth3 } from './art.js'

const SIM_MS = FIXED_DT

const randSeed = () => (Math.floor(Math.random() * 0x7fffffff) >>> 0)

// ?track=bathroom|1 pre-highlights the card on the select screen (QA and
// screenshots use it; the flow itself is attract → select → grid)
const initialTrackIdx = () => {
    try {
        const q = new URLSearchParams(window.location.search).get('track')
        return q === 'bathroom' || q === '1' ? 1 : 0
    } catch { return 0 }
}

// the select card's mini map: the circuit's own centerline, start band dot
// included — the room shown as the line it drives
const TrackPreview = ({ track, active }) => {
    const ref = useRef(null)
    useEffect(() => {
        const c = ref.current
        if (!c) return
        const ctx = c.getContext('2d')
        ctx.clearRect(0, 0, c.width, c.height)
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
        for (const p of track.pts) {
            if (p.x < minX) minX = p.x
            if (p.x > maxX) maxX = p.x
            if (p.y < minY) minY = p.y
            if (p.y > maxY) maxY = p.y
        }
        const s = Math.min((c.width - 10) / (maxX - minX), (c.height - 10) / (maxY - minY))
        const ox = (c.width - (maxX - minX) * s) / 2 - minX * s
        const oy = (c.height - (maxY - minY) * s) / 2 - minY * s
        ctx.lineJoin = 'round'
        ctx.strokeStyle = 'rgba(0,0,0,0.5)'
        ctx.lineWidth = 5
        ctx.beginPath()
        track.pts.forEach((p, i) => { const x = p.x * s + ox, y = p.y * s + oy; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y) })
        ctx.closePath()
        ctx.stroke()
        ctx.strokeStyle = active ? '#f8d800' : '#8aa4ae'
        ctx.lineWidth = 3
        ctx.stroke()
        const p0 = track.pts[0]
        ctx.fillStyle = '#f0e8d0'
        ctx.fillRect(p0.x * s + ox - 1.5, p0.y * s + oy - 1.5, 3, 3)
    }, [track, active])
    return <canvas ref={ref} width={112} height={66} className="block" style={{ imageRendering: 'pixelated' }} />
}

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
    const [selectIdx, setSelectIdx] = useState(initialTrackIdx)
    const selectRef = useRef(initialTrackIdx())
    const lastTrackRef = useRef(0)     // the circuit the over-screen retry runs back
    const selectGoRef = useRef(null)   // card tap: pick the room, take the grid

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
        let selDemo = null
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
            const info = { score: s.score, win: s.end.reason === 'win', reason: s.end.reason, place: s.end.place, top: topScore, track: s.trackIdx || 0 }
            finalInfoRef.current = info
            setFinalInfo(info)
            setContLeft(info.win ? 0 : 12)
            setSc('over')
        }

        // over-screen retry: the race runs it back on the SAME circuit — a
        // fresh field, a fresh seed (the rival's mood is the seed's)
        const retry = () => { startPlay(lastTrackRef.current) }
        retryRef.current = retry
        toAttractRef.current = () => { setSc('attract'); buildDemo() }

        const startPlay = (trackIdx = 0) => {
            lastTrackRef.current = trackIdx
            gs = makeGame(randSeed(), trackIdx)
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

        // the select backdrop: a live mid-race diorama of the HIGHLIGHTED room
        // (#13290 gap 1) — the first screen a player sees must show the room
        // that is the game's whole promise, behind the dimmed cards
        const buildSelDemo = () => {
            selDemo = makeGame(randSeed(), selectRef.current)
            for (let i = 0; i < 480 && !selDemo.end; i++) { selDemo.events.length = 0; step(selDemo, plan(selDemo, selDemo.player)) }
        }

        // the select screen: the cards move on a tick, the confirm chirps
        // and takes the grid on the picked circuit
        const moveSelect = (dir) => {
            selectRef.current = (selectRef.current + dir + TRACKS.length) % TRACKS.length
            setSelectIdx(selectRef.current)
            buildSelDemo()   // the backdrop is the highlighted room's diorama
            playSfx('pick')
        }
        const confirmSelect = () => { playSfx('select'); startPlay(selectRef.current) }
        selectGoRef.current = (i) => { selectRef.current = i; setSelectIdx(i); playSfx('select'); startPlay(i) }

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
            const s = screenRef.current === 'attract' ? demo
                : screenRef.current === 'select' ? selDemo : gs
            if (!s) { ctx.restore(); return }
            paintWorld(ctx, s, s.tick, { skids })
            // select is a menu: the preview race is ambience, not a race —
            // its lap counter and score would be noise behind the cards
            if (screenRef.current !== 'select') paintHud(ctx, s)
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
                    } else if (screenRef.current === 'select' && selDemo) {
                        // the backdrop keeps racing, silently — events are
                        // dropped, never handled (no sounds behind a menu)
                        if (!selDemo.end) {
                            step(selDemo, plan(selDemo, selDemo.player))
                            selDemo.events.length = 0
                            laySkids(selDemo)
                        } else buildSelDemo()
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
                setSc('select')
                buildSelDemo()
                return
            }
            if (sc === 'select') {
                if (code === 'ArrowUp' || code === 'ArrowLeft') { moveSelect(-1); return }
                if (code === 'ArrowDown' || code === 'ArrowRight') { moveSelect(1); return }
                if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') { confirmSelect(); return }
                if (code === 'Escape') { setSc('attract'); buildDemo(); return }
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
            if (sc === 'attract') { setSc('select'); buildSelDemo(); return }
            if (sc === 'select') return   // the cards take their own taps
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
                        trackIdx: s.trackIdx || 0,
                        hash: stateHash(s),
                    }
                },
                start: (trackIdx) => startPlay(trackIdx == null ? 0 : trackIdx),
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
                reset: (seed, trackIdx = 0) => {
                    contractSeed = seed >>> 0
                    gs = makeGame(contractSeed, trackIdx)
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
                    track: gs.trackIdx || 0,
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

            {screen === 'select' && (
                <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center text-center px-4 font-mono">
                    <h2 className="text-2xl font-black text-yellow-300 mb-1" style={{ textShadow: '3px 3px 0 #000' }}>PICK YOUR CIRCUIT</h2>
                    <p className="text-xs text-cyan-300/80 mb-4">ARROWS MOVE &middot; ENTER OR TAP TO RACE</p>
                    <div className="flex gap-4">
                        {TRACKS.map((t, i) => (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => selectGoRef.current && selectGoRef.current(i)}
                                className={`flex flex-col items-center gap-2 px-4 py-3 rounded-lg border-2 transition-transform ${selectIdx === i ? 'border-yellow-300 bg-black/60 scale-105' : 'border-slate-500/60 bg-black/40'}`}
                            >
                                <TrackPreview track={t} active={selectIdx === i} />
                                <span className={`text-sm font-bold ${selectIdx === i ? 'text-yellow-300' : 'text-slate-300'}`}>{t.name}</span>
                                <span className="text-[10px] text-cyan-200/70">{i === 0 ? 'WOOD, A TILE RUNNER, THE CLUTTER' : 'TILE, A MAT RUNNER, THE TUB'}</span>
                            </button>
                        ))}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-4">ESC &mdash; BACK TO THE ATTRACT</p>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <h2 className={`text-4xl font-black mb-2 ${finalInfo.win ? 'text-yellow-300' : 'text-red-400'}`} style={{ textShadow: '3px 3px 0 #000' }}>{finalInfo.win ? 'CHEQUERED FLAG' : finalInfo.reason === 'clock' ? 'THE CLOCK DIED' : 'THE RIVAL TOOK THE FLAG'}</h2>
                    <p className="text-lg">{String(finalInfo.score).padStart(6, '0')}</p>
                    <p className="text-sm text-cyan-300/80 mb-4">TOP {String(finalInfo.top).padStart(6, '0')} &middot; {finalInfo.win ? `place 1 — ${finalInfo.track === 1 ? 'the tub is yours' : 'the table is yours'}` : finalInfo.reason === 'clock' ? 'the lap clock ran out before the line' : `place ${finalInfo.place} — the rival crossed first`}</p>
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