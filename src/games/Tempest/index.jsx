// TEMPEST — the cabinet shell. Atari's 1981 vector tube shooter: slide along the
// glowing rim, fire down the faces, and stop everything before it reaches you.
// All art and audio are synthesized at runtime — see art.js / AudioController.
//
// Layout: 1. setup 2. events/juice 3. render 4. loop 5. input 6. DEV hook
// + DebugKit 7. React.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { makeGame, step, stateHash, TARGET_WAVES, LEVELS, CFG } from './sim.js'
import { plan, decide } from './planner.js' // decide = #1637 WATCH: the rim defender, live
import { W, H, CX, CY, makeStars, drawStars, drawTube, drawPlayer, drawEnemies, drawBullets, drawZaps, drawRimWarn, posAt } from './art.js'
import { attractFrame, DIM } from './attract.js'

const SIM_MS = 1000 / 60
const TUBE_HUES = ['#3ae0ff', '#59ffb6', '#ffd053', '#ff7ce6']
const hueOf = (lvl) => TUBE_HUES[Math.max(0, lvl - 1) % 4]
// #7003 — every entrance is heard: a faint descending blip pitched by enemy
// type (the cabinet gave each type its own voice), panned to the longitude the
// enemy materializes at. Render-only: the sim's spawn event already exists and
// nothing here touches the seeded stream. No waveClear suppression is needed —
// the sim's law makes the two mutually exclusive (a spawn needs spawned <
// waveSize; a clear needs spawned >= waveSize AND zero enemies alive, and the
// enemy that just spawned is alive).
const SPAWN_BLIP = { pulse: [1320, 880], flip: [990, 660], spin: [760, 480] }
let cachedRun = null
const provenRun = () => { if (!cachedRun) cachedRun = plan(0); return cachedRun }

const TempestGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the prover guards the rim
    const watchingRef = useRef(false)
    const watchMem = useRef({ id: null }) // the pilot's target commitment, fresh per watch
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hud = useRef({})
    const setHud = (k) => (el) => { hud.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('tempest.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.tempestStage = '1'
        canvas.width = W; canvas.height = H
        canvas.className = 'block w-full h-full object-contain'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = makeGame(0)
        let stars = makeStars(0)
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, toast = 0, toastMsg = '', shake = 0, flash = 0, slide = 0
        const held = new Set()
        const evLog = []
        const parts = []
        const zaps = []
        let fade = null
        let warnA = -1
        let alarmT = 0
        let sustainT = 0
        let hue = 0

        const say = (m) => { toastMsg = m; toast = 150 }

        const burst = (x, y, n, col, speed, life) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2
                const v = speed * (0.3 + Math.random())
                parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.5 + Math.random()), col })
            }
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 260) evLog.splice(0, evLog.length - 260)
            for (const e of evts) {
                if (e.kind === 'fire') {
                    audioController.playSweep(1200, 480, 0.07, 'square', 0.045)
                } else if (e.kind === 'super') {
                    audioController.playSweep(1700, 220, 0.16, 'sawtooth', 0.06)
                    zaps.push({ A: Math.round(gs.faces + e.A) % gs.faces, life: 12 })
                } else if (e.kind === 'superzap') {
                    // #13386 — the cabinet flashed the playfield when the SuperZapper
                    // fired; the wipe is a flash, a shake and a rising saw, not a bark.
                    audioController.playSweep(240, 1900, 0.22, 'sawtooth', 0.09)
                    audioController.playNoise(0.3, 0.07)
                    flash = 20; shake = 9
                    say(e.second ? 'SUPERZAP — ONE DOWN' : `SUPERZAP — ${e.kills} ZAPPED`)
                } else if (e.kind === 'kill') {
                    const p = posAt(gs, e.A, e.t)
                    audioController.playNoise(0.1, 0.045)
                    audioController.playTone(e.type === 'flip' ? 300 : e.type === 'spin' ? 220 : 520 + (e.t < 0.5 ? 120 : 0), 0.09, 'square', 0.05)
                    if (e.super) audioController.playTone(980, 0.12, 'square', 0.05)
                    if (e.zap) audioController.playTone(1500, 0.07, 'square', 0.04)
                    burst(p.x, p.y, e.super ? 26 : 14, e.zap ? '#aef4ff' : e.super ? '#fff2a0' : '#ffb050', 40, 26)
                } else if (e.kind === 'death') {
                    audioController.playDeath()
                    audioController.playNoise(0.55, 0.12)
                    shake = 16; flash = 12
                    const p = posAt(gs, e.A, 1)
                    burst(p.x, p.y, 42, '#ff5030', 70, 40)
                    burst(p.x, p.y, 20, '#ffd76b', 46, 30)
                    say(`SHIP DOWN — WAVE ${gs.level}`)
                } else if (e.kind === 'waveClear') {
                    audioController.playFanfare(); flash = 14
                    fade = { from: hueOf(e.level), to: hueOf(gs.level), life: 60 }
                    say(`WAVE ${e.level} CLEARED — +${1000 * e.level}`)
                } else if (e.kind === 'bonusLife') {
                    audioController.playTone(660, 0.1, 'square', 0.07)
                    audioController.playTone(880, 0.14, 'square', 0.07)
                    say('EXTRA SHIP')
                } else if (e.kind === 'spawn') {
                    // #7003 — the entrance is heard: a faint swept blip from the
                    // far end, pitched by type, placed at the entrance longitude.
                    const [f0, f1] = SPAWN_BLIP[e.type] || SPAWN_BLIP.flip
                    const pan = Math.max(-1, Math.min(1, (posAt(gs, e.A, 0.12).x / W) * 2 - 1))
                    audioController.playSweep(f0, f1, e.type === 'spin' ? 0.08 : 0.06, 'triangle', 0.035, pan)
                } else if (e.kind === 'win') { audioController.playFanfare(); flash = 18 } else if (e.kind === 'over') { audioController.playDeath() }
            }
        }

        const finish = () => {
            const sc = Math.round(gs.score)
            const b = board()
            localStorage.setItem('tempest.board', JSON.stringify([...b, { score: sc, date: new Date().toISOString().slice(2, 10) }].sort((a, b2) => b2.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            setMode('over')
        }

        const doSim = (inp) => {
            // render-only: hull bank eases toward the slide direction (play,
            // attract demo and DEV hooks all flow through here)
            slide += ((inp.right ? 1 : 0) - (inp.left ? 1 : 0) - slide) * 0.25
            step(gs, inp)
            handleEvents(gs.events.splice(0))
            if (gs.end) finish()
        }

        const tickDemo = () => {
            const run = provenRun()
            if (demoAt >= run.script.length) { gs = makeGame(0); demoAt = 0 }
            doSim(run.script[demoAt++])
            if (gs.end) { gs = makeGame(0); demoAt = 0 }
        }

        const computeInput = () => ({
            left: held.has('ArrowLeft') || held.has('KeyA'),
            right: held.has('ArrowRight') || held.has('KeyD'),
            fire: held.has('Space') || held.has('KeyZ') || held.has('ArrowUp'),
            zap: held.has('KeyX'), // #13386 — the SuperZapper on the cabinet's panic key
        })

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            // #1637 WATCH: the slack-scheduled pilot works the tube from your rim —
            // the same decide() the harness audits, reading live state every tick.
            if (watchingRef.current) doSim(decide(gs, watchMem.current))
            else doSim(computeInput())
            let tmax = 0, tA = -1
            for (const e of gs.enemies) if (e.t > 0.8 && e.t > tmax) { tmax = e.t; tA = e.A }
            if (tA >= 0) {
                warnA = tA
                if (alarmT <= 0) { audioController.playTone(200 + 420 * tmax, 0.09, 'square', 0.05); alarmT = 5 }
                alarmT--
            } else warnA = -1
            // #7033 — the tube hears them move: a faint per-type warble gives
            // each species a continuous voice while it crosses mid-tube (the
            // alarm above owns the rim ward). Render-only — reads sim state,
            // writes nothing back; the seeded streams stay bit-exact.
            if (--sustainT <= 0) {
                sustainT = 18
                let lead = null
                for (const e of gs.enemies) if (e.t <= 0.85 && (!lead || e.t > lead.t)) lead = e
                if (lead) {
                    const pan = Math.max(-1, Math.min(1, (posAt(gs, lead.A, lead.t).x / W) * 2 - 1))
                    if (lead.type === 'flip') {
                        // flippers click one of two notes, alternating with their flip direction
                        audioController.playTone(lead.flipDir > 0 ? 150 : 186, 0.05, 'square', 0.012, 0, pan)
                    } else if (lead.type === 'pulse') {
                        // pulses climb a step per stage, wobbling as they travel
                        audioController.playTone(200 + lead.stage * 70 + Math.sin(gs.tick * 0.2) * 12, 0.06, 'triangle', 0.012, 0, pan)
                    } else {
                        // spinners drone; a dive drops them low and long
                        audioController.playTone(lead.diving ? 74 : 118, lead.diving ? 0.07 : 0.05, 'sawtooth', lead.diving ? 0.014 : 0.011, 0, pan)
                    }
                }
            }
        }

        // ------------------------------------------------------------- render ----
        // #11512 scout round 1 — phone legibility: the 1024-wide canvas displays at
        // ~390 px on a phone, so an 11–12 px face lands as a 4 px noise line and the
        // canvas readouts (WAVE / FACES, toasts, the result card) carry nothing. Below
        // 700 px of canvas width the canvas-drawn text draws ~1.9x so it lands
        // legible; a desktop stage (≈900 px) is untouched. Render-only: no sim state.
        const uiScale = () => (canvas.clientWidth > 0 && canvas.clientWidth < 700 ? 1.9 : 1)
        const text = (s, x, y, size, col, glow = 0, align = 'center') => {
            ctx.font = `bold ${size}px monospace`; ctx.textAlign = align
            if (glow) { ctx.shadowColor = col; ctx.shadowBlur = glow }
            ctx.fillStyle = col; ctx.fillText(s, x, y); ctx.shadowBlur = 0
        }

        const drawWorld = () => {
            ctx.save()
            if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake -= 0.8 }
            drawStars(ctx, stars, gs.tick)
            drawTube(ctx, gs, gs.tick)
            if (fade) {
                drawTube(ctx, gs, gs.tick, { hue: fade.from, alpha: fade.life / 60 })
                if (--fade.life <= 0) fade = null
            }
            drawZaps(ctx, gs, zaps)
            for (let i = zaps.length - 1; i >= 0; i--) if (--zaps[i].life <= 0) zaps.splice(i, 1)
            if (screenRef.current === 'play') drawRimWarn(ctx, gs, warnA, gs.tick)
            drawBullets(ctx, gs)
            drawEnemies(ctx, gs, gs.tick)
            hue = (hue + Math.max(4, Math.min(12, 12 - (gs.level - 1) - Math.floor(gs.score / 8000)))) % 360
            drawPlayer(ctx, gs, gs.tick, gs.end === 'over', hue, slide)
            for (let i = parts.length - 1; i >= 0; i--) {
                const p = parts[i]
                p.x += p.vx / 60; p.y += p.vy / 60; p.life--
                if (p.life <= 0) { parts.splice(i, 1); continue }
                ctx.globalAlpha = Math.min(1, p.life / 22)
                ctx.fillStyle = p.col
                ctx.fillRect(p.x - 1, p.y - 1, 2, 2)
                ctx.globalAlpha = 1
            }
            ctx.restore()
            if (flash > 0) { ctx.fillStyle = `rgba(255,230,160,${flash * 0.014})`; ctx.fillRect(0, 0, W, H); flash -= 0.6 }
        }

        const drawHud = () => {
            const u = uiScale() // #11512 scout round 1 — phone legibility
            text(`SCORE ${String(Math.round(gs.score)).padStart(6, '0')}`, 12, 22, 12 * u, '#e9f7ff', 2, 'left')
            const cfg = LEVELS[Math.max(0, gs.level - 1) % LEVELS.length]
            text(`WAVE ${gs.level}/${TARGET_WAVES}`, W - 12, 22, 12 * u, '#ffd76b', 3, 'right')
            text(`${cfg.faces} FACES`, W - 12, 40, 11 * u, '#8fa3d8', 0, 'right')
            // #13386 — the SuperZapper bank: two pips under FACES, lit while a
            // charge stays in the bank. The cabinet drew no HUD for the zap, but
            // a panic button the player cannot see is a missing mechanic.
            text('ZAP', W - 12, 60, 10 * u, gs.zapCharges > 0 ? '#aef4ff' : '#3a4664', 0, 'right')
            for (let i = 0; i < CFG.zapUses; i++) {
                const x = W - 46 + i * 15
                ctx.beginPath()
                ctx.moveTo(x, 52); ctx.lineTo(x + 5, 57); ctx.lineTo(x, 62); ctx.lineTo(x - 5, 57)
                ctx.closePath()
                if (i < gs.zapCharges) { ctx.fillStyle = '#aef4ff'; ctx.fill() } else { ctx.strokeStyle = '#3a4664'; ctx.lineWidth = 1; ctx.stroke() }
            }
            for (let i = 0; i < gs.lives; i++) {
                ctx.fillStyle = '#7df0ff'
                ctx.beginPath()
                ctx.moveTo(14 + i * 14, H - 12); ctx.lineTo(10 + i * 14, H - 6); ctx.lineTo(18 + i * 14, H - 6)
                ctx.closePath(); ctx.fill()
            }
        }

        // subtle center-fade vignette: the far ring glows from the middle of the
        // screen out to the deep-navy corners — the void gets depth, not a flat fill.
        // Cached once: the canvas is fixed-size, so this gradient is static.
        let bgGrad = null
        const draw = () => {
            if (!bgGrad) {
                bgGrad = ctx.createRadialGradient(CX, CY, 30, CX, CY, Math.max(W, H) * 0.72)
                bgGrad.addColorStop(0, '#0b1322')
                bgGrad.addColorStop(0.5, '#060b18')
                bgGrad.addColorStop(1, '#04060c')
            }
            ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, W, H)
            const sc = screenRef.current
            drawWorld()
            // #4767 — attract owns its title/copy over the dimmed demo: skip the
            // play-mode strip there (stub score/wave/lives ghosting the copy).
            if (sc !== 'attract') drawHud()
            if (toast > 0) { text(toastMsg, W / 2, H - 44, 11 * uiScale(), '#ffd76b', 6); toast-- }

            if (sc === 'attract') {
                ctx.fillStyle = DIM; ctx.fillRect(0, 0, W, H)
                const b = board()[0]
                for (const l of attractFrame(gs.tick, W, H, b ? b.score : 0)) {
                    text(l.text, l.x, l.y, l.size, l.col, l.glow || 0)
                }
            } else if (sc === 'over') {
                const u = uiScale() // #11512 scout round 1 — phone legibility
                ctx.fillStyle = 'rgba(3,4,12,0.78)'; ctx.fillRect(0, 0, W, H)
                text(gs.end === 'win' ? 'ALL WAVES CLEARED' : 'OUT OF SHIPS', W / 2, 110, 22 * u, gs.end === 'win' ? '#8fff9f' : '#ff5d5d', 12)
                // #5309 legibility floor: 10/9px sublines read as noise at canvas
                // scale — 13/11 keeps them under the 22px title but over the floor.
                text(`SCORE ${String(Math.round(gs.score)).padStart(6, '0')}   WAVE ${gs.level}/${TARGET_WAVES}`, W / 2, 140, 13 * u, '#ffd76b', 4)
                text(`${gs.superKills} kills by super bullet`, W / 2, 162, 11 * u, '#8fa3d8')
                // #11512 scout round 1 — the blink rides the wall clock, not gs.tick:
                // the sim stops ticking the run ends, and a run frozen on the off
                // phase sat on a result screen with no visible way back (a player's
                // first read was "the game hung"). Any key still returns; now the
                // invitation is always on the screen half the time, on every phone.
                if (Math.floor(performance.now() / 480) % 2 === 0) text('PRESS ANY KEY', W / 2, 204 * u, 11 * u, '#e9f7ff', 4)
            }
            ctx.fillStyle = 'rgba(0,0,0,0.10)'; for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1)
        }

        // --------------------------------------------------------------- loop ----
        const frame = (now) => {
            raf = requestAnimationFrame(frame)
            const dt = Math.min(now - last, 250); last = now
            if (pausedRef.current) return
            if (contractHoldsLoop()) { acc = 0 }
            else { acc += dt; while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS } }
            draw()
            const hh = hud.current
            if (hh.score) hh.score.textContent = String(Math.round(gs.score))
            if (hh.wave) hh.wave.textContent = `${gs.level}/${TARGET_WAVES}`
            if (hh.lives) hh.lives.textContent = String(gs.lives)
        }

        // ------------------------------------------------------------- input ----
        const goPlay = () => {
            // #1473: honor ?seed=N so a filed feedback report's seed replays this exact
            // wave set (vortex layouts, stars and enemy AI all derive from it).
            const pin = seedFromQuery()
            gs = makeGame(pin != null ? pin >>> 0 : Math.floor(Math.random() * 1e9) + 1)
            demoAt = 0
            stars = makeStars(gs.seed)
            parts.length = 0
            zaps.length = 0
            fade = null; warnA = -1; alarmT = 0; hue = 0
            shake = 0; flash = 0; slide = 0
            watchingRef.current = false // #1637 a new run starts with the stick in your hand
            setWatching(false)
            setMode('play')
        }
        const onKeyDown = (ev) => {
            if (ev.key === '?' || ev.code === 'Escape' || ev.code === 'Backquote') { ev.preventDefault(); setPaused((p) => !p); return }
            const sc = screenRef.current
            if (sc === 'attract') { goPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            // #1637 WATCH: Y hands the rim to the prover; any driving key takes it back.
            if (isWatchKey(ev)) {
                const on = !watchingRef.current
                watchingRef.current = on
                if (on) watchMem.current = { id: null }
                setWatching(on)
                if (on) playWatchStart(); else playWatchStop() // #1654 shared handoff blip
                return
            }
            if (watchingRef.current && isTakeoverKey(ev)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(ev.code)) ev.preventDefault()
            held.add(ev.code)
        }
        const onKeyUp = (ev) => { held.delete(ev.code) }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { goPlay(); return }
            if (sc === 'over' && performance.now() - overAtRef.current > 900) { setMode('attract'); return }
            if (watchingRef.current) { watchingRef.current = false; setWatching(false) } // #1637 a tap takes the rim back
        }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        canvas.addEventListener('pointerdown', onPointer)

        // --------------------------------------------------------- DEV hook ----
        if (import.meta.env.DEV) {
            window.__tempestTest = {
                state: () => gs,
                hash: () => stateHash(gs),
                step: (n = 1) => { for (let i = 0; i < n; i++) doSim({ left: false, right: false, fire: false }) },
                stepWith: (inp) => doSim(inp),
                press: (codes) => { for (const c of codes) held.add(c) },
                release: (codes) => { for (const c of codes) held.delete(c) },
                start: () => goPlay(),
                watching: () => watchingRef.current, // #1637 watchcheck: is the prover defending?
                plan: (seed) => plan(seed ?? 0),
                events: () => evLog,
                probe: () => ({
                    tick: gs.tick, screen: screenRef.current,
                    score: Math.round(gs.score), lives: gs.lives, level: gs.level,
                    faces: gs.faces, p: +gs.p.toFixed(2), enemies: gs.enemies.length,
                    bullets: gs.bullets.length, zap: gs.zapCharges, end: gs.end, hash: stateHash(gs),
                }),
                gameTime: () => gs.tick / 60,
            }
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'tempest',
                buttons: ['left', 'right', 'up', 'a'],
                reset: (seed) => {
                    gs = makeGame(seed)
                    stars = makeStars(seed)
                    parts.length = 0
                    zaps.length = 0
                    fade = null; warnA = -1; alarmT = 0; hue = 0
                    shake = 0; flash = 0; slide = 0
                    demoAt = 0
                    setMode('play')
                },
                tick: (pad) => doSim({ left: !!pad.left, right: !!pad.right, fire: !!(pad.a || pad.up) }),
                state: () => ({
                    tick: gs.tick, score: gs.score, done: gs.end !== null,
                    level: gs.level, loop: gs.loop, lives: gs.lives, faces: gs.faces, p: gs.p,
                    enemies: gs.enemies.length, bullets: gs.bullets.length, spawned: gs.spawned,
                    superKills: gs.superKills, zap: gs.zapCharges, seed: gs.seed, hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
            mountDbg({
                title: 'TEMPEST',
                getState: () => [
                    `WAVE ${gs.level}/${TARGET_WAVES}  ${gs.faces} faces  ships ${gs.lives}  score ${Math.round(gs.score)}`,
                    `p ${gs.p.toFixed(1)}  enemies ${gs.enemies.length}  bullets ${gs.bullets.length}  spawned ${gs.spawned}`,
                    `kills ${gs.killsThisWave}  supers ${gs.superKills}  next life ${gs.nextLife}`,
                ],
                actions: [
                    { label: 'PROGNOSIS', run: () => { const r = plan(gs.seed); return r.won && r.deaths === 0 ? `route still winnable deathless (${(r.ticks / 60).toFixed(0)}s)` : `NOT deathless: deaths ${r.deaths} won ${r.won}` } },
                    { label: '+1 ship', run: () => { gs.lives += 1; return 'ships +1 (cheat)' } },
                    { label: 'clear wave', run: () => { gs.enemies = []; gs.spawned = 0; return 'wave emptied (cheat)' } },
                ],
            })
        }

        last = performance.now()
        raf = requestAnimationFrame(frame)
        // #1473: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: !!gs.end, seed: gs.seed, level: gs.level }))

        return () => {
            unexposeFeedbackState()
            cancelAnimationFrame(raf)
            if (canvas.parentNode === wrap) wrap.removeChild(canvas)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            if (import.meta.env.DEV) { unmountDbg(); unexposeGame(); delete window.__tempestTest }
        }
    }, [setMode])

    useEffect(() => { pausedRef.current = paused }, [paused])

    const entry = GAMES.find((g) => g.label === 'TEMPEST')

    return (
        <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#05070d] select-none">
            <div ref={stageRef} className="relative w-full max-w-[900px] aspect-[4/3] shadow-[0_0_44px_rgba(125,240,255,0.18)]" />
            {/* #11512 scout round 1 — #4767 silenced the canvas HUD over the attract
                demo, but this DOM strip kept ghosting the demo's run into the title
                screen (SCORE/WAVE/SHIPS ticking behind the copy, reading as a game
                already in progress). The strip belongs to a live run only. */}
            {screen !== 'attract' && (
                <div className="flex gap-6 mt-2 text-[11px] font-mono tracking-widest text-[#8fa3d8]">
                    <span>SCORE <span ref={setHud('score')} className="text-[#e9f7ff]">000000</span></span>
                    <span>WAVE <span ref={setHud('wave')} className="text-[#ffd76b]">1/4</span></span>
                    <span>SHIPS <span ref={setHud('lives')} className="text-[#7df0ff]">4</span></span>
                </div>
            )}
            {/* #1637 WATCH — the prover works the tube; any key or tap takes over. */}
            {screen === 'play' && watching && (
                <WatchToast className="absolute z-50" />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {screen === 'play' && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls visible={screen === 'play' && !paused} />
            {paused && <PauseOverlay game={entry} onResume={() => setPaused(false)} />}
        </div>
    )
}

export default TempestGame
