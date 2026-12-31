// SONAR ABYSS — the arcade shell: the DEFERRED-REVEAL RENDERER the issue asked
// for. Its one law: the paint() function may draw knowledge, never truth. Every
// wall, pearl, vent and eel on screen is gated through known()/eelContacts()
// against sim.js's mem/blips — an unseen eel cannot be drawn because the code
// to draw it only ever receives blips, and an unlit cell cannot be drawn
// because there is nothing to sample. `scripts/sonarcheck.mjs` audits exactly
// that seam in Node; the attract demo is the planner's own proven replay, so
// every wall it lights was lit honestly.
//
// Input: arrows (pad D-pad) swim one cell every CFG.moveEvery ticks; Space
// (pad A) is the ping, gated by the sim's own cooldown. Layout: 1. plan cache
// 2. painter 3. fixed-timestep loop 4. input 5. DEV hook 6. React + HUD.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { MESSAGES, PRESS } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import {
    CFG, W, H, ROCK, DIRS, idx, cx, cy,
    genCave, makeGame, planRun, planStep, playerMove, ping, step, stateHash, known, eelContacts, eelCell, contactHeat, ventSignal, pearlSignal, attractJoinAt, replay, nextDepth,
} from './sim.js'

const TS = 16
const CW = W * TS
const CH = H * TS
const SIM_MS = 50                                  // CFG tick = 1/20 s
const RING_TRAIL = 3                             // #2367: trailing echoes behind each live ping ring
const DEMO_SEED = 0xC0FFEE
const ARROWS = Object.keys(DIRS)

const planCache = new Map()
const planFor = (seed, depth) => {
    const k = `${seed}/${depth}`
    if (!planCache.has(k)) planCache.set(k, planRun(genCave(seed, depth)).cmds)
    return planCache.get(k)
}

const speck = (x, y) => ((x * 7349 + y * 8453 + x * y * 31) % 11) / 11

const SonarGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    // #2601 items 4+5: the seed ledger made actionable — `end`'s seed mirrored
    // in a ref so the keyboard path (outside React render) can replay it, and
    // the ?seed= pin mirrored so U can pull it without a URL edit.
    const endRef = useRef(null)
    const pinRef = useRef(null)
    const [pin, setPin] = useState(null)
    const [watching, setWatching] = useState(false) // #1637 WATCH: mirrors the seat flag for the chrome
    const watchingRef = useRef(false)

    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('sonar.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.sonarStage = '1'
        canvas.width = CW; canvas.height = CH
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        // #12819: loss must be SEEN, not just heard. A bite and a death get
        // shell-level feedback that never touches the canvas bitmap the pixel
        // checks baseline: the flash disc and the dim plate are DOM siblings of
        // the canvas, the shake is a CSS transform on it. The painter's own
        // share (hurt ring, sink) adds light or moves the sprite — it never
        // darkens a cell the checks sample.
        let hurtAt = 0, fxAt = 0, dieAt = 0, shook = false
        const fx = document.createElement('div')
        fx.style.cssText = 'position:absolute;pointer-events:none;opacity:0;border-radius:50%;background:radial-gradient(circle,rgba(255,96,64,0.55) 0%,rgba(255,96,64,0.28) 45%,rgba(255,96,64,0) 72%)'
        const dim = document.createElement('div')
        dim.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;background:#000'
        wrap.appendChild(fx)
        wrap.appendChild(dim)

        // ---------- world / loop state ----------
        let seed = DEMO_SEED
        let depth = 1
        let cave = null, gs = null
        let byTick = null
        let raf = 0, last = 0, acc = 0
        let tickBase = 0
        let toast = 0, bonusToast = 0
        let runScore = 0, livesCarry = CFG.lives
        const held = []
        // #6148 render-only facing/kick — the diver's self-knowledge from the last
        // successful stroke. Never sim state: paint reads these, playerMove writes.
        let face = 1        // 1 right, -1 left (mirror the sprite)
        let moveT = -99     // gs.tick of the last landing move (drives the kick)
        // ART.md Rule 2's trailing element: the diver's own bubble wake —
        // render-only exhaust (#6148 category), never sim state. Spawn rides
        // the diver's own cell; the rise is capped near 3 cells so no bubble
        // ever drifts into the unprobed dark — sonarplay's fog floor samples
        // ±6 cells and a bubble's whole life stays inside ~3, so alpha is set
        // for cabinet-scale legibility, not fog safety.
        const bubbles = []  // {x, y, r, vy, ph, life, max} — canvas px / ms
        let bubbleAt = 0    // performance.now() of the last spawn
        // #2601 item 5: read the ?seed= pin ONCE at mount (startPlay used to
        // re-read the query on every start — the #1473 pin held forever with no
        // escape but editing the URL). U pulls it; see onDown.
        const qPin = seedFromQuery()
        if (qPin != null) { pinRef.current = qPin >>> 0; setPin(qPin >>> 0) }
        let overHoldAt = 0   // #2601 item 4: pointer-hold timer on the over screen

        // #2383 haptics. The arcade pattern (navigator.vibrate, try/caught),
        // gated so harness runs stay silent: the __game contract handle is the
        // harness's signature — where it exists, motors stay quiet but every
        // intended pulse lands in hapticLog, so sonarplay can still prove the
        // rule fired. Production (no __game) gets the real buzz.
        const hapticLog = []
        const buzz = (ms) => {
            const key = Array.isArray(ms) ? ms.join(',') : String(ms)
            hapticLog.push(`${tickBase + gs.tick}:${key}`)
            if (hapticLog.length > 48) hapticLog.shift()
            if (typeof window !== 'undefined' && window.__game) return
            try { if (navigator.vibrate) navigator.vibrate(ms) } catch { /* no haptics */ }
        }

        const indexCmds = (cmds) => {
            const m = new Map()
            for (const c of cmds) { if (!m.has(c.tick)) m.set(c.tick, []); m.get(c.tick).push(c) }
            return m
        }
        const loadDepth = (d, resetRun) => {
            depth = d
            cave = genCave(seed, depth)
            gs = makeGame(cave, resetRun ? {} : { score: gs ? runScore : 0, lives: livesCarry })
            if (resetRun) { runScore = 0; livesCarry = CFG.lives }
            if (screenRef.current === 'attract') {
                const cmds = planFor(DEMO_SEED, depth)
                // #2383 attract showcase: join the proven replay ~3 s before its
                // first NEAR contact so the hot mark sells itself inside five
                // seconds. The join runs the script itself (replay's machinery),
                // silently — every lit cell at the join is a real wavefront
                // arrival; the contact ahead lands on the plan's own ping.
                const join = attractJoinAt(cave, cmds)
                if (join > 0) gs = replay(cave, cmds, { maxTicks: join })
                byTick = indexCmds(cmds)
            } else byTick = null
            held.length = 0
            // #6148: fresh cave, fresh stroke — diver faces right and glides.
            face = 1; moveT = -99; bubbles.length = 0; bubbleAt = 0
            // #12819: every fresh cave clears the loss feedback — no bleed of
            // the last dive's flash, shake or dim into the next one.
            hurtAt = 0; fxAt = 0; dieAt = 0
            fx.style.opacity = '0'; dim.style.opacity = '0'; canvas.style.transform = ''; shook = false
        }
        loadDepth(1, true)

        // #12819: the flash disc sits over the diver's own cell — the cell the
        // eel touched is knowledge the player already has (the contact blip
        // records it), so the flash reveals no truth the ping did not earn.
        const placeFlash = () => {
            const sx = canvas.clientWidth / CW, sy = canvas.clientHeight / CH
            fx.style.left = `${canvas.offsetLeft + (cx(gs.player.c) * TS - TS) * sx}px`
            fx.style.top = `${canvas.offsetTop + (cy(gs.player.c) * TS - TS) * sy}px`
            fx.style.width = `${TS * 3 * sx}px`
            fx.style.height = `${TS * 3 * sy}px`
        }

        const handleEvents = (evts) => {
            // #2365: sonar RETURNS. A contact rings back the instant the
            // wavefront touches — nearer returns read lower and harder (two
            // stacked ticks), far ones a thin high blip. The ring is the
            // wavefront delay recorded in the sim; nothing here sees an eel.
            let nearestRing = -1
            for (const e of evts) {
                if (e.type === 'ping') audioController.playSweep(1050, 240, 0.5, 'sine', 0.07)
                else if (e.type === 'pearl') { audioController.playSweep(880, 1760, 0.14, 'square', 0.07); audioController.playTone(2093, 0.08, 'square', 0.03) }
                else if (e.type === 'hit') { audioController.playNoise(0.18, 0.1); audioController.playSweep(300, 90, 0.3, 'sawtooth', 0.08); buzz([90, 40, 90]); hurtAt = performance.now(); fxAt = hurtAt; placeFlash() }   // #2383: the long one — you got touched; #12819: and the bite is SEEN
                else if (e.type === 'die') audioController.playDeath()
                else if (e.type === 'pearlEcho') audioController.playTone(155, 0.18, 'sine', 0.06)   // #2601: the ghost's revival — low, flat, below every live sound
                else if (e.type === 'pearlBonus') { audioController.playSweep(523, 1568, 0.35, 'triangle', 0.08); audioController.playTone(1046, 0.22, 'sine', 0.05); bonusToast = 70 }   // #10749: the cave-clear bonus — rising sweep under a sustained tone, plus its own toast; never a silent jump again
                else if (e.type === 'descend') { audioController.playSweep(220, 880, 0.5, 'triangle', 0.08); toast = 40 }   // #2601 item 2: the beat's toast text teaches the per-cave memory reset
                else if (e.type === 'contact') nearestRing = nearestRing < 0 ? e.ring : Math.min(nearestRing, e.ring)
            }
            if (nearestRing >= 0) {
                const h = contactHeat(nearestRing)
                const f = Math.round(170 + (1 - h) * 730)          // near ≈170 Hz → far ≈900 Hz
                audioController.playTone(f, 0.07, 'sine', 0.03 + h * 0.05)
                if (h > 0.55) audioController.playTone(Math.round(f * 0.72), 0.09, 'sine', 0.02 + h * 0.045)
                if (h > 0.55) buzz(30)                             // #2383: short pulse on a HOT contact
            }
        }

        const finish = () => {
            const cause = gs.end === 'dead' ? 'TAKEN IN THE DARK' : 'ASCENDED'
            setEnd({ score: runScore + gs.score, depth, seed, won: gs.win, cause })
            endRef.current = seed >>> 0   // #2601 item 4: the ledger row the player may re-swim
            if (runScore + gs.score > 0) localStorage.setItem('sonar.board', JSON.stringify([...board(), { score: runScore + gs.score, depth, seed, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            // #1637 WATCH: the light at the end of the dive IS the end of the
            // route — the seat releases silently, like the racer's finish flag.
            if (watchingRef.current) { watchingRef.current = false; setWatching(false) }
            setMode('over')
        }

        const movePlayer = (dir) => {
            const before = gs.events.length
            const okd = playerMove(gs, dir)
            if (okd) {
                // #6148: remember the last landing stroke so paint can face the
                // diver the way it swam and ride the kick to this cadence.
                moveT = gs.tick
                if (dir === 'ArrowLeft') face = -1
                else if (dir === 'ArrowRight') face = 1
            }
            handleEvents(gs.events.slice(before))
            return okd
        }

        const doSim = () => {
            const prevTick = gs.tick
            const sc = screenRef.current
            if (sc === 'attract' || sc === 'play') {
                const todo = sc === 'attract' && byTick ? byTick.get(gs.tick) : null
                if (todo) for (const c of todo) {
                    if (c.action === 'ping') ping(gs, { noCd: true })
                    else movePlayer(c.dir)
                }
            }
            if (sc === 'play') {
                if (watchingRef.current) {
                    // #1637 WATCH: the prover is at the controls — planStep is
                    // reactive against live state (honest from any position),
                    // casting pings on the sim's own cooldown and moving on
                    // the planner's own CFG.moveEvery cadence. Same witness
                    // sonarcheck races to every vent with.
                    if (gs.tick - gs.lastPing >= CFG.pingCd) {
                        const before = gs.events.length
                        ping(gs)
                        handleEvents(gs.events.slice(before))
                    }
                    if (gs.tick % CFG.moveEvery === 0) {
                        const d = planStep(gs)
                        if (d) movePlayer(d)
                    }
                } else if (gs.tick % CFG.moveEvery === 0 && held.length) movePlayer(held[held.length - 1])
            }
            if (!gs.end) handleEvents(step(gs).events)
            if (gs.end) {
                if (sc === 'attract') {
                    if (gs.end === 'descend') loadDepth(nextDepth(depth), true)
                    else loadDepth(1, true)
                } else if (sc === 'play') {
                    if (gs.end === 'descend') {
                        runScore += gs.score; livesCarry = gs.lives
                        loadDepth(nextDepth(depth), false)
                    } else {
                        // #12819: the death gets a beat — the tableau holds (the
                        // sim is frozen once gs.end is set) while the water dims
                        // and the diver sinks, THEN the card. 700 ms: long enough
                        // to read as a death, short enough not to stall a run.
                        if (!dieAt) { dieAt = performance.now(); bubbleBurst() }
                        if (performance.now() - dieAt >= 700) finish()
                    }
                }
            }
            if (gs.tick < prevTick) tickBase += prevTick + 1
        }

        // Bubble wake step (render-only, real time): a regulator bubble every
        // ~170 ms while the fins kick, one slow breath every ~900 ms at idle —
        // the diver is always breathing. Bubbles rise, wobble and fade, so the
        // wake keeps settling after the last stroke ends (ART.md Rule 2).
        const stepBubbles = (dt) => {
            const kicking = gs.tick - moveT < 8
            const now = performance.now()
            if (now - bubbleAt >= (kicking ? 120 : 700)) {
                bubbleAt = now
                bubbles.push({
                    x: cx(gs.player.c) * TS + 8 + face * 3 + (Math.random() * 3 - 1.5),
                    y: cy(gs.player.c) * TS + 4,
                    r: 1.0 + Math.random() * 0.6,
                    vy: 20 + Math.random() * 6,          // px/s — ≤ ~52 px per life
                    ph: Math.random() * Math.PI * 2,
                    life: 0, max: 1500 + Math.random() * 500,
                })
                if (bubbles.length > 26) bubbles.shift()
            }
            for (let i = bubbles.length - 1; i >= 0; i--) {
                const b = bubbles[i]
                b.life += dt
                if (b.life >= b.max) { bubbles.splice(i, 1); continue }
                b.y -= b.vy * dt / 1000
                b.x += Math.sin(b.ph + b.life / 240) * 10 * dt / 1000
                b.r += 0.6 * dt / 1000                   // pressure release: it grows
            }
        }

        // #12819: the regulator lets go — a burst of bubbles on the death beat
        // so the frozen tableau still moves (ART.md Rule 2's trailing element).
        const bubbleBurst = () => {
            const bx = cx(gs.player.c) * TS + 8, by = cy(gs.player.c) * TS + 8
            for (let i = 0; i < 12; i++) bubbles.push({
                x: bx + (Math.random() * 8 - 4), y: by + (Math.random() * 6 - 3),
                r: 0.8 + Math.random() * 1.2, vy: 26 + Math.random() * 14,
                ph: Math.random() * Math.PI * 2, life: 0, max: 1200 + Math.random() * 600,
            })
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (!pausedRef.current) {
                if (contractHoldsLoop()) { acc = 0 }
                else {
                    acc += ft
                    while (acc >= SIM_MS) { doSim(); acc -= SIM_MS }
                }
                stepBubbles(ft)
            }
            // #12819: loss feedback, render-only — flash disc, dim plate, shake.
            // None of it touches the canvas bitmap, so the pixel baselines keep
            // reading the same pixels; the player's eyes get the impact.
            const nowFx = performance.now()
            if (fxAt) {
                const k = (nowFx - fxAt) / 430
                if (k < 1) {
                    fx.style.opacity = (0.95 * (1 - k)).toFixed(3)
                    fx.style.transform = `scale(${(0.35 + 1.15 * k).toFixed(3)})`
                } else { fx.style.opacity = '0'; fxAt = 0 }
            }
            dim.style.opacity = dieAt ? Math.min(0.55, ((nowFx - dieAt) / 620) * 0.55).toFixed(3) : '0'
            if (hurtAt && nowFx - hurtAt < 320) {
                const amp = 5 * (1 - (nowFx - hurtAt) / 320) ** 2
                canvas.style.transform = `translate(${((Math.random() * 2 - 1) * amp).toFixed(2)}px, ${((Math.random() * 2 - 1) * amp).toFixed(2)}px)`
                shook = true
            } else if (shook) { canvas.style.transform = ''; shook = false }
            paint()
            syncHud()
        }

        // ---------- painter: knowledge only, never truth ----------
        const paint = () => {
            ctx.fillStyle = '#020509'
            ctx.fillRect(0, 0, CW, CH)
            const t = gs.tick
            for (let i = 0; i < W * H; i++) {
                if (!known(gs, i)) continue
                const age = gs.mem[i] < 0 ? 999 : t - gs.mem[i]
                // #3693 item 2: a linear fade put every cell a ping had lit within
                // ~13 % of each other mid-reveal — the signature read flat. A
                // perceptual power curve keeps the lit end LIT while the tail sinks,
                // and a fresh shell (cells the front touched ≈0.35 s ago) rides the
                // wavefront so "light radiates, the map forgets" is visible at a
                // glance. Knowledge-only: both terms read mem arrival age, never truth.
                const inten = age > CFG.fade ? 0 : Math.pow(1 - age / CFG.fade, 1.9)
                const fr = age <= CFG.frontFresh ? 1 - age / CFG.frontFresh : 0
                const x = i % W, y = (i - x) / W
                const px = x * TS, py = y * TS
                if (gs.grid[i] === ROCK) {
                    // #3693 item 3: one 2-dot stamp repeated on every cell read as a
                    // grid of identical tiles. Offsets and brightness now ride the
                    // speck hash, so each rock face carries its own grain.
                    const sp = speck(x, y)
                    const sp2 = speck(y + 5, x + 3)
                    const sp3 = speck(x * 3 + 1, y * 5 + 7)
                    const base = 40 + Math.floor(inten * 70 + fr * 40 + sp * 10)
                    ctx.fillStyle = `rgb(${Math.floor(base * 0.5)},${Math.floor(base * 0.8)},${base})`
                    ctx.fillRect(px, py, TS, TS)
                    ctx.fillStyle = `rgba(120,180,220,${(inten * 0.25 + fr * 0.4).toFixed(3)})`
                    ctx.fillRect(px + 1 + Math.floor(sp2 * (TS - 5)), py + 1 + Math.floor(sp3 * (TS - 4)), 3, 2)
                    ctx.fillRect(px + 1 + Math.floor(sp3 * (TS - 4)), py + 2 + Math.floor(sp2 * (TS - 6)), 2, 2)
                    // QA #5971 gap 1 (ART.md bar 3 "texture, not flat fills"):
                    // the two stamps above sit at α ≈ 0.05–0.12 once settled —
                    // under the perceptual floor, so a settled wall read as a
                    // flat slate slab beside the grained water (#3713 fixed
                    // water; rock kept grain no eye could see). Cut strata into
                    // the face: two seeded grooves per cell at seeded offsets
                    // and lengths (never full-width, so the 16 px tile never
                    // repeats as a pattern), plus a lit top lip and shaded
                    // bottom lip on a seeded SUBSET of cells — irregular
                    // masonry, not a grid. Every alpha rides the same inten/fr
                    // knowledge terms as the specks: the texture is only as
                    // loud as the sound that lit the cell, and the draw path
                    // still sees no live truth.
                    const groove = Math.min(0.5, 0.22 + inten * 0.5 + fr * 0.3)
                    // #3693's strata were horizontal 1px courses, and beside the
                    // full-width lips below they read at a glance as brick coursing —
                    // masonry, not the sea cave the look page promises. Same two seeded
                    // grooves, now FRACTURED: each steps diagonally in 1px chips at a
                    // seeded slope, so the face reads as split stone. No straight course
                    // survives; every alpha still rides the same inten/fr knowledge terms.
                    for (let g = 0; g < 2; g++) {
                        const slope = speck(x + g * 13, y * 3 + 11) > 0.5 ? 1 : -1
                        const gy0 = py + 4 + Math.floor(speck(x + g * 13, y * 3 + 11) * (TS - 9))
                        const gx0 = px + 2 + Math.floor(speck(y + g * 7, x + 5) * (TS - 8))
                        const run = 3 + Math.floor(speck(x * 5 + g, y + 2) * 3)
                        ctx.fillStyle = `rgba(4,10,20,${groove.toFixed(3)})`
                        for (let s = 0; s < run; s++) ctx.fillRect(gx0 + s, gy0 + s * slope, 1, 1)
                    }
                    // One erosion pocket per face: a seeded dark bite (2x1, with a 1x1
                    // step when the hash runs deep) — a hollow the water chewed out.
                    const ex = px + 2 + Math.floor(sp * (TS - 6))
                    const ey = py + 2 + Math.floor(sp3 * (TS - 6))
                    ctx.fillStyle = `rgba(2,8,16,${Math.min(0.5, 0.16 + inten * 0.34 + fr * 0.2).toFixed(3)})`
                    ctx.fillRect(ex, ey, 2, 1)
                    if (sp2 > 0.7) ctx.fillRect(ex + 1, ey + 1, 1, 1)
                    if (sp2 > 0.45) {
                        // The lips break too: a seeded partial segment with a 1px step
                        // at its end (top rim light) and a gap mid-run (bottom shade) —
                        // relief on split stone, never a course line across the band.
                        const lx = px + 1 + Math.floor(sp3 * 3)
                        const w2 = TS - 2 - (lx - px)
                        const lm = Math.max(3, w2 - 6)
                        ctx.fillStyle = `rgba(150,210,240,${(0.10 + inten * 0.30 + fr * 0.35).toFixed(3)})`
                        ctx.fillRect(lx, py + 1, lm, 1)
                        ctx.fillRect(lx + lm, py + 2, Math.min(3, w2 - lm), 1)
                        const bx = px + 1 + Math.floor(sp * 3)
                        const wb = TS - 2 - (bx - px)
                        const la = Math.max(3, Math.floor(wb * 0.55))
                        const lb = wb - la - 2
                        ctx.fillStyle = `rgba(2,6,12,${Math.min(0.55, 0.18 + inten * 0.4 + fr * 0.3).toFixed(3)})`
                        ctx.fillRect(bx, py + TS - 2, la, 2)
                        if (lb >= 2) ctx.fillRect(bx + la + 2, py + TS - 2, lb, 2)
                    }
                } else {
                    // #3713 item 4: open water was ONE flat fill — beside the grained
                    // rock faces it read like poster board. Same speck family as the
                    // rock branch: a per-cell tonal drift (every cell sits on its own
                    // patch of seabed), two dim silt specks while the cell is known,
                    // and a bright drift fleck that rides ONLY the fresh shell — the
                    // wavefront carries a little glitter through the water, gone once
                    // the memory settles. Knowledge-only: positions are per-cell
                    // constants, brightness reads mem age (inten/fr), never truth.
                    const sp = speck(x, y)
                    const sp2 = speck(y + 11, x + 7)
                    const sp3 = speck(x * 7 + 3, y * 2 + 1)
                    ctx.fillStyle = `rgba(20,${60 + Math.floor(inten * 60 + fr * 30 - sp * 8)},${90 + Math.floor(inten * 70 + fr * 40 - sp * 10)},${(0.16 + inten * 0.4 + fr * 0.15).toFixed(3)})`
                    // #5171 fix #1: fill the full cell — a 2px frame of pure
                    // black around every known-water cell tiled the lit cave like
                    // a dungeon board. Rock cells already fill the full cell; the
                    // water field should read as one continuous membrane.
                    ctx.fillRect(px, py, TS, TS)
                    ctx.fillStyle = `rgba(0,6,14,${(0.14 + sp * 0.12).toFixed(3)})`
                    ctx.fillRect(px + 2 + Math.floor(sp2 * (TS - 7)), py + 2 + Math.floor(sp3 * (TS - 7)), 3, 2)
                    ctx.fillStyle = `rgba(0,11,20,${(0.14 + sp * 0.12).toFixed(3)})`
                    ctx.fillRect(px + 2 + Math.floor(sp3 * (TS - 6)), py + 3 + Math.floor(sp2 * (TS - 8)), 2, 2)
                    // #12668 gap 5 (ART.md bar 3 "texture, not flat fills"): the tonal
                    // drift above rides the base fill and the two silt specks sit at
                    // α ≈ 0.14–0.26 — once a room settles (base α ≈ 0.16–0.25) both
                    // compress to ~2 green bytes, so large rooms read as ONE flat
                    // mid-teal field at a glance beside the fractured rock (#12662).
                    // The lesson #5971 taught the rock faces applies here: structure
                    // must carry its OWN alpha floor, not ride the base's. Two stamps,
                    // both knowledge-only (per-cell constants, no truth) and inside the
                    // existing silt palette — no new hues:
                    //  - a room-scale depth patch: two interfering sinusoids over board
                    //    coords (no axis, no 4x4 grid) lift or sink a full-cell tonal
                    //    step at its own small floor — water with depth, not poster;
                    //  - a settled silt wisp: a seeded 1px step-run on a seeded subset,
                    //    dark at its own floor — sediment hanging in the water column.
                    const drift = Math.sin(x * 0.55 + y * 0.23) * 0.6 + Math.sin(x * 0.19 - y * 0.43) * 0.4
                    if (drift > 0.12) {
                        ctx.fillStyle = `rgba(70,150,190,${(0.06 + drift * 0.05).toFixed(3)})`
                        ctx.fillRect(px, py, TS, TS)
                    } else if (drift < -0.12) {
                        ctx.fillStyle = `rgba(0,7,14,${(0.06 - drift * 0.05).toFixed(3)})`
                        ctx.fillRect(px, py, TS, TS)
                    }
                    if (sp2 > 0.55) {
                        const wx = px + 2 + Math.floor(sp * (TS - 9))
                        const wy = py + 3 + Math.floor(sp3 * (TS - 7))
                        const run = 2 + Math.floor(sp * 3)
                        ctx.fillStyle = `rgba(0,9,17,${Math.min(0.34, 0.16 + inten * 0.3 + fr * 0.2).toFixed(3)})`
                        for (let s = 0; s < run; s++) ctx.fillRect(wx + s, wy + (s === run - 1 && sp3 > 0.75 ? 1 : 0), 1, 1)
                    }
                    if (fr > 0) {
                        ctx.fillStyle = `rgba(80,170,210,${(fr * 0.2 + sp * 0.05).toFixed(3)})`
                        ctx.fillRect(px + 3 + Math.floor(sp2 * (TS - 8)), py + 4 + Math.floor(sp3 * (TS - 9)), 2, 1)
                    }
                }
                if (fr > 0) {                                     // the frontier itself
                    // #5564 killed the full-cell square STROKE (dark seams → debug
                    // tileboard). #11695 (QA rung 7) kills its replacement too: the
                    // per-cell radial glow summed adjacent TS*1.8 gradient boxes into
                    // a soft, square-notched fog bank — the frame's brightest element
                    // read as a lighting blob beside the hard pixel grain, against the
                    // look page's own law (hard-edged pixel shapes, fillRect stamps,
                    // no soft blur) and a third drawing language in one frame. The
                    // shell is now three quantized full-cell alpha steps: a hard-edged
                    // pixel banding contour that rides the front, seam-free (full-cell
                    // fills touch edge to edge), and dies with the fresh shell. The
                    // ping band's crest arc keeps the wave's edge. Knowledge-only:
                    // every alpha rides fr (mem arrival age), never truth.
                    const step = fr > 0.62 ? 2 : fr > 0.31 ? 1 : 0
                    if (step > 0) {
                        ctx.fillStyle = step === 2
                            ? 'rgba(150,235,255,0.34)'
                            : 'rgba(140,230,255,0.17)'
                        ctx.fillRect(px, py, TS, TS)
                    }
                }
            }
            // #2367: the wavefront as a SHAPE. It expands from every live ping at
            // the sim's own wave speed, closing when its last bucket lands. It
            // teaches the ring→distance mapping the #2365 heat cue leans on: the
            // wave is out there, the walls answer when it gets back.
            // #7373 rank 1: the front and its trail used to be four thin stroke
            // circles — over open water they read as isolated blue dashes adrift
            // from the light they announce. Now ONE soft band rides the front: a
            // radial gradient whose crest sits at the wave radius, the trail
            // folded into an asymmetric wake behind it (long lift, quick fall),
            // drawn additive so it glows across black water and adds to lit
            // ground alike. One expanding wavefront, not a wireframe. Decorative
            // — cells still light solely by BFS arrival in sim.js; this is drawn
            // from gs.pings (the fact that YOU made a sound), never from eel truth.
            for (const p of gs.pings) {
                const k = t - p.t0
                if (k < 0 || k > p.maxK + RING_TRAIL) continue
                const fade = 1 - k / (p.maxK + RING_TRAIL + 1)
                const sx = cx(p.src) * TS + 8, sy = cy(p.src) * TS + 8
                const lead = Math.min(k, p.maxK) * CFG.waveSpeed * TS
                const tail = RING_TRAIL * 0.7 * CFG.waveSpeed * TS
                const r0 = lead + TS * 0.7
                const r1 = Math.max(1, lead - tail)
                const g = ctx.createRadialGradient(sx, sy, r1, sx, sy, r0)
                g.addColorStop(0, 'rgba(140,230,255,0)')
                g.addColorStop(0.5, `rgba(120,210,250,${(0.05 * fade).toFixed(3)})`)
                g.addColorStop(0.86, `rgba(150,235,255,${(0.42 * fade).toFixed(3)})`)
                g.addColorStop(1, 'rgba(140,230,255,0)')
                ctx.save()
                ctx.globalCompositeOperation = 'lighter'
                ctx.fillStyle = g
                ctx.beginPath(); ctx.arc(sx, sy, r0, 0, Math.PI * 2); ctx.fill()
                // the crest: a thin bright rim so the front keeps an edge
                ctx.strokeStyle = `rgba(170,240,255,${(0.55 * fade).toFixed(3)})`
                ctx.lineWidth = 1.5
                ctx.beginPath(); ctx.arc(sx, sy, lead, 0, Math.PI * 2); ctx.stroke()
                ctx.restore()
            }
            // vent: a swirl the sonar actually touched. #2367: it RIPPLES only
            // while the knowledge is fresh — a front arrived within CFG.swirlFresh
            // ticks, so sound just confirmed the exit. Older knowledge stays on
            // the canvas as a dim ghost: remembered, not re-confirmed. Both
            // states ride ventSignal(), which is gated on known() — remembering a
            // fixed feature is the game's own memory law, never truth.
            const sig = ventSignal(gs)
            if (sig) {
                const vx = cx(gs.vent) * TS, vy = cy(gs.vent) * TS
                // #12677 gap 3: the swirl was the smallest mark in the frame — a
                // bare teal arc on teal water sinks into the base fill. Pearl/eel
                // glyph vocabulary: a dark rim ring (the file's water-shadow ink,
                // same family as the rock grooves) gives every state a silhouette,
                // and the fresh ripple gains a second structural step — an inner
                // counter-sweep ring — so "sound just confirmed the exit" reads at
                // a glance. Still one 16px cell, same teal, hard edges.
                ctx.strokeStyle = 'rgba(2,8,16,0.8)'; ctx.lineWidth = 3.5
                ctx.beginPath(); ctx.arc(vx + 8, vy + 8, 5, 0, Math.PI * 2); ctx.stroke()
                if (sig === 2) {
                    const a = 0.5 + 0.4 * Math.sin(t / 4)
                    ctx.strokeStyle = `rgba(90,240,200,${a.toFixed(2)})`; ctx.lineWidth = 2
                    ctx.beginPath(); ctx.arc(vx + 8, vy + 8, 5 + (t % 12) * 0.4, 0, Math.PI * 1.6); ctx.stroke()
                    ctx.strokeStyle = `rgba(90,240,200,${(a * 0.9).toFixed(2)})`; ctx.lineWidth = 1
                    ctx.beginPath(); ctx.arc(vx + 8, vy + 8, 2.5, Math.PI, Math.PI * 2.2); ctx.stroke()
                    ctx.fillStyle = 'rgba(90,240,200,0.8)'
                } else {
                    ctx.strokeStyle = 'rgba(90,240,200,0.22)'; ctx.lineWidth = 1
                    ctx.beginPath(); ctx.arc(vx + 8, vy + 8, 5, 0, Math.PI * 1.6); ctx.stroke()
                    ctx.fillStyle = 'rgba(90,240,200,0.4)'
                }
                ctx.fillRect(vx + 7, vy + 7, 2, 2)
            }
            // pearls: fresh knowledge paints bright; #2594 — remembered knowledge
            // keeps a glint. The vent doctrine (#2367): fixed geometry is
            // rememberable, so a pearl a wavefront once touched stays on the
            // canvas as a dim static dot past the fade until taken. Never-heard
            // pearls stay dark: the ghost reads mem (knowledge), never truth.
            for (let i = 0; i < gs.pearls.length; i++) {
                const sig = pearlSignal(gs, i)
                if (!sig) continue
                const c = gs.pearls[i]
                const px = cx(c) * TS, py = cy(c) * TS
                if (sig === 2) {
                    // #7373 rank 2: lustre. A flat alpha dot had no sphere read —
                    // now a radial body (white core → rose → deep shadow rim), a
                    // cool counter-light arc on the shadow side so the bead reads
                    // as LIT by the sonar flash rather than self-emitting, and the
                    // old glint kept. Iridescence stays inside the pearl palette
                    // (pink/white/ice): no new hues.
                    // #10415: at 16px the body read as a near-flat pink smear —
                    // the sub-1 alphas let the rose and shadow stops melt into
                    // the abyss, and a soft gradient edge has no boundary. The
                    // stops now ride at full alpha and a 1px full-alpha deep-rose
                    // rim closes the circle: the hard edge is the glyph
                    // vocabulary's answer (terrain never draws an outline, marks
                    // do), and the dark rim is the counterweight that makes the
                    // white core read bright at play scale. Same palette, same
                    // declared white→rose→shadow core — now actually visible.
                    const bx = px + 8, by = py + 8
                    const body = ctx.createRadialGradient(bx - 1.2, by - 1.4, 0.4, bx, by, 3.8)
                    body.addColorStop(0, 'rgba(255,255,255,1)')
                    body.addColorStop(0.45, 'rgba(255,214,236,1)')
                    body.addColorStop(0.85, 'rgba(228,150,196,1)')
                    body.addColorStop(1, 'rgba(150,90,140,0.9)')
                    ctx.fillStyle = body
                    ctx.beginPath(); ctx.arc(bx, by, 3.8, 0, Math.PI * 2); ctx.fill()
                    ctx.strokeStyle = 'rgba(150,90,140,0.95)'
                    ctx.lineWidth = 1
                    ctx.beginPath(); ctx.arc(bx, by, 4.3, 0, Math.PI * 2); ctx.stroke()
                    ctx.strokeStyle = 'rgba(160,220,255,0.5)'
                    ctx.lineWidth = 1
                    ctx.beginPath(); ctx.arc(bx, by, 3.4, Math.PI * 0.15, Math.PI * 0.75); ctx.stroke()
                    ctx.fillStyle = '#fff'
                    ctx.fillRect(px + 6, py + 5, 2, 2)
                } else {
                    // #2601 item 1: the remembered pearl must read unmistakably NOT
                    // terrain. The static 2×2 dot at α 0.34 sat at the noise floor of
                    // a dim rock face. Terrain never draws as an outline — the glyph
                    // vocabulary of this game reserves arcs for marks — so the ghost
                    // is a hollow ring with a very slow 2-phase shimmer: the low phase
                    // says "remembered", the rise says "still here" (the vent ghost's
                    // readability, the issue's own reference). Hollow also keeps the
                    // solid-vs-hollow hierarchy against the fresh bead.
                    // #10415: on the fade frame the ring never read — the low shimmer
                    // phase AND a mid-grey strata ground both swallowed a bare 1.5px
                    // stroke. A 1px deep-shadow halo under the band gives the glyph a
                    // hard edge on ANY ground (the eel rings' own trick) without
                    // adding light: the halo composites below the dim window's green
                    // floor, so it can never be counted. The band itself rides
                    // 0.42–0.62: composited on black that stays inside sonarplay's
                    // dim window (R≤170 → α≤0.667) and far below the bright floor
                    // (α 0.745), so a ghost can never read fresh — the halo lifts
                    // legibility, the ceiling keeps the doctrine.
                    const ph = (Math.sin(t * 0.045) + 1) / 2      // ~70-tick slow cycle
                    ctx.strokeStyle = 'rgba(80,30,60,0.85)'
                    ctx.lineWidth = 3
                    ctx.beginPath(); ctx.arc(px + 8, py + 8, 4.5, 0, Math.PI * 2); ctx.stroke()
                    ctx.strokeStyle = `rgba(255,190,225,${(0.42 + 0.2 * ph * ph).toFixed(3)})`
                    ctx.lineWidth = 1.5
                    ctx.beginPath(); ctx.arc(px + 8, py + 8, 4.5, 0, Math.PI * 2); ctx.stroke()
                }
            }
            // eels: contact blips at the cell where a wavefront TOUCHED them —
            // this loop literally has no access to a live eel position. #2365:
            // the mark's heat reads the ring that lit it (knowledge) — a near
            // touch burns red, thick and fast-pulsing with a warning halo; a
            // far one sits cold violet-blue, thin and slow. Same glyph, threat
            // distance now readable at a glance; the sim's eel cells are still
            // nowhere in reach of this code path.
            for (const b of eelContacts(gs)) {
                const a = 1 - (gs.tick - b.t) / CFG.fade
                const h = contactHeat(b.ring)
                const ex = b.x * TS, ey = b.y * TS
                const cr = Math.round(110 + h * 145)
                const cg = Math.round(140 - h * 70)
                const cb = Math.round(255 - h * 200)
                if (h > 0.55) {                                    // danger halo, fast heartbeat when near
                    const puls = 0.55 + 0.45 * Math.sin(t * (h > 0.8 ? 0.9 : 0.45))
                    ctx.strokeStyle = `rgba(255,80,60,${(a * 0.35 * puls).toFixed(3)})`; ctx.lineWidth = 1.5
                    ctx.beginPath(); ctx.arc(ex + 8, ey + 8, 9 + h * 5, 0, Math.PI * 2); ctx.stroke()
                }
                ctx.strokeStyle = `rgba(${cr},${cg},${cb},${(0.3 + a * 0.6).toFixed(2)})`
                ctx.lineWidth = 2 + h * 1.5
                ctx.beginPath()
                ctx.moveTo(ex + 1, ey + 5)
                ctx.quadraticCurveTo(ex + 8, ey + 1 + (b.t % 3) * 3, ex + 15, ey + 9)
                ctx.stroke()
                // #2383 colourblind SHAPE cue: a HOT mark grows a second stroke —
                // a chevron under the body, fully below row 10 of the cell, while
                // cold marks stay single. Near/far then reads from SHAPE alone, no
                // hue needed (the arc/hatch distinction docs/ART.md asks for).
                if (h > 0.55) {
                    ctx.beginPath()
                    ctx.moveTo(ex + 4, ey + 11)
                    ctx.lineTo(ex + 8, ey + 15)
                    ctx.lineTo(ex + 12, ey + 11)
                    ctx.stroke()
                }
                ctx.fillStyle = `rgba(${Math.min(255, cr + 60)},${Math.min(255, cg + 80)},${cb},${a.toFixed(2)})`
                ctx.fillRect(ex + 12, ey + 7, 2, 2)
            }
            // the diver's own exhaust: ring + glint in the game's hard pixel
            // language (no soft blur, #6473). Fades in fast, out slow; drawn
            // behind the sprite so the diver stays on top of its own wake.
            for (const b of bubbles) {
                const k = b.life / b.max
                const a = (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85) * 0.8
                if (a <= 0.01) continue
                ctx.strokeStyle = `rgba(170,235,255,${a.toFixed(3)})`
                ctx.lineWidth = 1
                ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke()
                ctx.fillStyle = `rgba(220,248,255,${(a * 0.9).toFixed(3)})`
                ctx.fillRect(Math.round(b.x - b.r * 0.6), Math.round(b.y - b.r * 0.7), 1, 1)
            }
            // the diver — you always know your own lungs
            const pxp = cx(gs.player.c) * TS, pyp = cy(gs.player.c) * TS
            // #7371: own-light as falloff, not a token. The old pair of flat
            // alpha discs (0.16 halo + 0.10 core) stepped to black at a hard
            // rim and read as a pasted highlight circle on the busiest board;
            // one radial gradient from the chest to nothing at the cell rim
            // reads as light thrown into water. Same footprint as the old halo
            // (radius TS), same cyan family, brighter core so sonarplay's
            // pp>30 mean at the player only grows, and the rim fades instead
            // of stepping — the neighbour pixels it used to flat-fill lose
            // light, never gain it.
            // #12819: the death beat starts at the lamp — the sink, fade and
            // the pool going dark together read on a DARK board, where a dim
            // plate over black water would be invisible.
            const sink = dieAt ? Math.min(1, (performance.now() - dieAt) / 650) : 0
            const fade = 1 - sink * 0.85
            const pool = ctx.createRadialGradient(pxp + 8, pyp + 8, 1, pxp + 8, pyp + 8, TS)
            pool.addColorStop(0, 'rgba(150,232,255,0.26)')
            pool.addColorStop(0.5, 'rgba(120,220,255,0.13)')
            pool.addColorStop(0.85, 'rgba(120,220,255,0.04)')
            pool.addColorStop(1, 'rgba(120,220,255,0)')
            ctx.save()
            ctx.globalAlpha = fade
            ctx.fillStyle = pool
            ctx.beginPath(); ctx.arc(pxp + 8, pyp + 8, TS, 0, Math.PI * 2); ctx.fill()
            ctx.restore()
            // #6148: facing + kick are RENDER-ONLY (face/moveT written in
            // movePlayer, reset in loadDepth). A landing stroke kicks the fins
            // for a few ticks, then the diver glides; idle adds a slow 1px
            // breath-bob. Mirrored around the tile centre when swimming left.
            const since = Math.max(0, t - moveT)
            const kicking = since < 8
            const stroke = Math.floor(since / 2) % 2          // 0/1 fin sweep phase
            const bob = kicking ? 0 : Math.floor(t / 40) % 2  // idle breath (slow)
            ctx.save()
            ctx.translate(0, bob)
            // #12819: the sprite sinks and fades over the frozen tableau; the
            // sim is already over, so this is paint only.
            if (sink > 0) { ctx.translate(0, sink * 6); ctx.globalAlpha = fade }
            if (face < 0) { ctx.translate(pxp + 8, 0); ctx.scale(-1, 1); ctx.translate(-(pxp + 8), 0) }
            // #6473: 1px-down drop silhouette in the game's hard pixel language
            // (no soft blur): lifts the suit off fresh lit water, and on dark
            // water dark-on-dark stays invisible. Every shape stays inside the
            // diver's own cell.
            ctx.fillStyle = 'rgba(3,14,24,0.75)'
            ctx.fillRect(pxp + 1, pyp + 5, 4, 7)
            ctx.fillRect(pxp + 4, pyp + 8, 9, 6)
            ctx.beginPath(); ctx.arc(pxp + 10, pyp + 7, 3.5, 0, Math.PI * 2); ctx.fill()
            if (kicking && stroke === 0) {          // mirrors the fin phases below
                ctx.fillRect(pxp + 1, pyp + 11, 4, 3); ctx.fillRect(pxp + 2, pyp + 13, 3, 2)
            } else if (kicking) {
                ctx.fillRect(pxp + 1, pyp + 9, 4, 2); ctx.fillRect(pxp + 1, pyp + 14, 4, 1)
            } else {
                ctx.fillRect(pxp + 1, pyp + 12, 4, 2); ctx.fillRect(pxp + 2, pyp + 14, 3, 1)
            }
            // air tank on the back (upper-left when facing right) + cap + strap
            ctx.fillStyle = '#0e4a66'; ctx.fillRect(pxp + 2, pyp + 4, 3, 6)
            ctx.fillStyle = '#0a3a50'; ctx.fillRect(pxp + 2, pyp + 3, 3, 1)
            ctx.fillStyle = '#0e4a66'; ctx.fillRect(pxp + 5, pyp + 7, 1, 3)
            // suit torso + underside shade + leading arm
            ctx.fillStyle = '#1f7fa8'; ctx.fillRect(pxp + 4, pyp + 7, 7, 4)
            ctx.fillStyle = '#155f80'; ctx.fillRect(pxp + 4, pyp + 10, 7, 1)
            ctx.fillStyle = '#1f7fa8'; ctx.fillRect(pxp + 10, pyp + 9, 3, 2)
            // #7371: 1px rim-light along the suit's top edge — the same cyan
            // family as the mask glint — so the figure reads at cabinet scale
            // against both the pool core and dark water. Inside the cell.
            ctx.fillStyle = 'rgba(191,244,255,0.85)'; ctx.fillRect(pxp + 4, pyp + 7, 7, 1)
            // helmet (skin) + dark mask + glint + forehead lamp
            ctx.fillStyle = '#ffd9a0'; ctx.beginPath(); ctx.arc(pxp + 10, pyp + 6, 3, 0, Math.PI * 2); ctx.fill()
            // #10410: 1px helmet rim on the same cyan family — the head is the
            // first thing the eye looks for, and a bare skin circle vanished
            // against lit rock at cabinet scale.
            ctx.fillStyle = 'rgba(191,244,255,0.7)'; ctx.fillRect(pxp + 8, pyp + 4, 4, 1)
            ctx.fillStyle = '#0b2e44'; ctx.fillRect(pxp + 10, pyp + 5, 3, 3)
            ctx.fillStyle = '#bff4ff'; ctx.fillRect(pxp + 11, pyp + 5, 1, 1)
            ctx.fillStyle = '#ffdd55'; ctx.fillRect(pxp + 10, pyp + 2, 2, 2)
            // #6473: lamp throw — a 4px warm cone from the forehead lamp so the
            // facing reads at a glance; mirrored with the sprite when swimming
            // left, and kept inside the cell so neighbour pixels stay untouched.
            // #10410: 0.18 → 0.30 — at cabinet scale the old alpha died and the
            // facing read only from the lamp dot, never from the throw.
            ctx.fillStyle = 'rgba(255,221,85,0.30)'
            ctx.beginPath()
            ctx.moveTo(pxp + 12, pyp + 2)
            ctx.lineTo(pxp + 16, pyp + 0)
            ctx.lineTo(pxp + 16, pyp + 6)
            ctx.lineTo(pxp + 12, pyp + 4)
            ctx.closePath(); ctx.fill()
            // fins trail behind (lower-left), sweeping together on the stroke
            ctx.fillStyle = '#155f80'
            if (kicking && stroke === 0) {          // power stroke: fins swept down/back
                ctx.fillRect(pxp + 1, pyp + 10, 4, 2); ctx.fillRect(pxp + 2, pyp + 12, 3, 2)
            } else if (kicking) {                   // recovery: fins lifted apart
                ctx.fillRect(pxp + 1, pyp + 8, 4, 2); ctx.fillRect(pxp + 1, pyp + 13, 4, 1)
            } else {                                // glide: fins trailing, together
                ctx.fillRect(pxp + 1, pyp + 11, 4, 2); ctx.fillRect(pxp + 2, pyp + 13, 3, 1)
            }
            ctx.restore()
            // #12819: the hurt ring — light, never darkness: a warm 1px square
            // around the diver's own cell pulses while the grace window from the
            // last bite is open. It only ADDS light at the player cell, so the
            // painted-player baseline keeps passing in both directions.
            if (hurtAt) {
                const hk = 1 - (performance.now() - hurtAt) / 3800
                if (hk > 0 && Math.floor((performance.now() - hurtAt) / 170) % 2 === 0) {
                    ctx.strokeStyle = `rgba(255,120,90,${(0.55 * hk).toFixed(2)})`
                    ctx.lineWidth = 1
                    ctx.strokeRect(pxp + 0.5, pyp + 0.5, TS - 1, TS - 1)
                }
            }
        }

        const hud = hudRef.current
        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 90) return
            lastHud = now
            const cd = Math.max(0, Math.min(1, (gs.tick - gs.lastPing) / CFG.pingCd))
            if (hud.ping) hud.ping.style.width = `${cd * 100}%`
            if (hud.lives) hud.lives.textContent = '\u2665'.repeat(Math.max(0, gs.lives))
            if (hud.pearls) hud.pearls.textContent = `${gs.have}/${gs.pearls.length}`
            if (hud.score) hud.score.textContent = String(runScore + gs.score).padStart(6, '0')
            if (hud.depth) hud.depth.textContent = `DEPTH ${depth}`
            if (hud.toast) hud.toast.style.opacity = toast > 0 ? '1' : '0'
            if (toast > 0 && !pausedRef.current) toast--
            if (hud.bonusToast) hud.bonusToast.style.opacity = bonusToast > 0 ? '1' : '0'
            if (bonusToast > 0 && !pausedRef.current) bonusToast--
        }

        // ---------- input ----------
        const startPlay = (replaySeed = null) => {
            // #1473: honor ?seed=N so a filed feedback report's seed replays this exact
            // cave set (caves are pure functions of seed + depth). #2601 item 4:
            // replaySeed (E / hold on the over screen) outranks it — the ledger's
            // own seed. #2601 item 5: pinRef is the pin after U pulled it (null),
            // so the escape hatch needs no URL edit.
            const pin = replaySeed != null ? replaySeed : pinRef.current
            seed = pin != null ? pin >>> 0 : (Date.now() ^ (Math.floor(performance.now() * 1000) << 8)) >>> 0
            runScore = 0; livesCarry = CFG.lives
            // #2594 order law: setMode BEFORE loadDepth. loadDepth decides the
            // attract replay join by reading screenRef — called while the ref
            // still says 'attract', a fresh start inherits the mid-replay demo
            // state on seeds shaped like the fixed fallback layout (pre-lit
            // map, script-ping ticks, gs.tick ≈150+). That was #2589's
            // "reset(seed) started at tick 152" — seed roulette, not a flake.
            setMode('play')
            loadDepth(1, true)
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }
        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') {
                pausedRef.current = !pausedRef.current
                setPaused(pausedRef.current)
                return
            }
            if (ARROWS.includes(e.code) || e.code === 'Space') e.preventDefault()
            const sc = screenRef.current
            // #2601 item 5: U pulls the ?seed= pin wherever it is felt. Any key
            // on attract would otherwise START the pinned dive — the tester had
            // no way back to random caves but editing the URL. Copy announces it.
            if (e.code === 'KeyU' && pinRef.current != null) {
                pinRef.current = null
                setPin(null)
                audioController.playSweep(660, 220, 0.18, 'triangle', 0.06)   // the pin comes out
                return
            }
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current > 900) {
                    // #2601 item 4: E swims the run's seed again — the seed the
                    // DEEP LOG row just printed, replayable without the URL.
                    if (e.code === 'KeyE' && endRef.current != null) { startPlay(endRef.current); return }
                    setMode('attract')
                }
                return
            }
            if (pausedRef.current) return
            // #1637 WATCH: Y seats the proven diver (planStep drives the real
            // playerMove/ping on the sim's own cadence); any driving key hands
            // the wheel back and the player continues from exactly there.
            if (isWatchKey(e)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (ARROWS.includes(e.code)) {
                if (!held.includes(e.code)) held.push(e.code)
            }
            if (e.code === 'Space') {
                const before = gs.events.length
                ping(gs)
                handleEvents(gs.events.slice(before))
            }
        }
        const onUp = (e) => { const i = held.indexOf(e.code); if (i >= 0) held.splice(i, 1) }
        const onBlur = () => held.length = 0
        const onPointer = (e) => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                // #2601 item 4: on touch there is no E key — the decision moves
                // to pointerup: a hold ≥600 ms re-swims the just-shown seed, a
                // tap keeps the old any-tap-to-attract law.
                if (performance.now() - overAtRef.current > 900) overHoldAt = performance.now()
                return
            }
            if (sc === 'play' && e.target === canvas) {
                // #1637 WATCH: a tap on the water is the player pinging — the
                // seat hands back before the ping drives.
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                const before = gs.events.length
                ping(gs)
                handleEvents(gs.events.slice(before))
            }
        }
        const onPointerUp = () => {
            if (!overHoldAt) return
            const heldFor = performance.now() - overHoldAt
            overHoldAt = 0
            if (screenRef.current !== 'over') return
            if (heldFor >= 600 && endRef.current != null) startPlay(endRef.current)
            else setMode('attract')
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('blur', onBlur)
        window.addEventListener('pointerdown', onPointer)
        window.addEventListener('pointerup', onPointerUp)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const sc = Math.min(r.width / CW, r.height / CH)
            canvas.style.width = `${CW * sc}px`
            canvas.style.height = `${CH * sc}px`
        }
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)
        // #1473: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: tickBase + gs.tick, score: runScore + gs.score, done: !!gs.end, seed: seed, depth, lives: gs.lives }))

        // ---------- DEV hook: read-only probe + planner hint ----------
        if (import.meta.env.DEV) {
            window.__sonarTest = {
                probe: () => {
                    let litOpen = 0, litRock = 0
                    for (let i = 0; i < W * H; i++) {
                        if (!known(gs, i)) continue
                        if (gs.grid[i] === ROCK) litRock++; else litOpen++
                    }
                    const contacts = eelContacts(gs)
                    const contactCells = new Set(contacts.map(b => idx(b.x, b.y)))
                    let hiddenEels = 0
                    for (const e of gs.eels) if (!contactCells.has(eelCell(e))) hiddenEels++
                    return {
                        screen: screenRef.current, tick: gs.tick, t: gs.tick / 20, depth, seed,
                        player: { x: cx(gs.player.c), y: cy(gs.player.c) },
                        lives: gs.lives, have: gs.have, pearls: gs.pearls.length, score: runScore + gs.score,
                        end: gs.end, hash: stateHash(gs),
                        cooldown: Math.max(0, CFG.pingCd - (gs.tick - gs.lastPing)),
                        litOpen, litRock, contacts: contacts.length, hiddenEels,
                        contactMarks: contacts.map(b => ({ x: b.x, y: b.y, ring: (b.ring == null ? -1 : b.ring), age: gs.tick - b.t })),
                        eels: gs.eels.map(e => ({ x: cx(eelCell(e)), y: cy(eelCell(e)) })),
                        ventKnown: known(gs, gs.vent),
                        ventSignal: ventSignal(gs),
                        // #2594: per-pearl painter state (0 dark / 1 ghost / 2 fresh);
                        // cells are truth for the harness's eyes only, like `eels` above.
                        pearlSignals: gs.pearls.map((c, k) => pearlSignal(gs, k)),
                        pearlCells: gs.pearls.map((c, k) => ({ x: cx(c), y: cy(c), taken: gs.taken[k] })),
                        vent: { x: cx(gs.vent), y: cy(gs.vent) },
                        board: board(),
                    }
                },
                knownAt: (x, y) => known(gs, idx(x, y)),
                // truth for the harness's eyes only, like `eels`/`pearlCells`: the
                // #3713 grain gate must pick WATER cells (the flat-fill bug is a
                // water-branch bug; rock must not prove it).
                openAt: (x, y) => gs.grid[idx(x, y)] !== ROCK,
                // knowledge (mem arrival age in ticks, −1 never-lit) — same family
                // as knownAt; the #3713 grain gate needs *when* a cell lit to
                // sample it settled (past stroke/fresh-shell/trail, before fade).
                memAge: (x, y) => (gs.mem[idx(x, y)] < 0 ? -1 : gs.tick - gs.mem[idx(x, y)]),
                // #2383: every intended haptic pulse, "tick:ms" — motors stay
                // silent under the harness (window.__game); the intent is logged
                // so sonarplay can still prove the rule fired.
                haptics: () => hapticLog.slice(-12),
                // #1637 WATCH probes: is the prover driving, did it blip.
                watching: () => watchingRef.current && screenRef.current === 'play',
                watchSfx: watchSfxLog,
                // next move the proven planner would make, or 'PING' if its
                // cooldown is up — the driver still presses the real keys.
                hint: () => (gs.tick - gs.lastPing >= CFG.pingCd ? 'PING' : planStep(gs)),
                // DEV rig for the death test: re-seeds ONE eel's route so it
                // swims toward the standing player. It relocates TRUTH only —
                // knowledge stays dark until the loop's own collision fires
                // (the dashcheck `crush` lesson: rig the setup, never the hit).
                trailEel: () => {
                    if (!gs || screenRef.current !== 'play' || !gs.eels.length) return false
                    const e = gs.eels[0]
                    const from = e.route[e.pos]
                    const d = new Int16Array(W * H).fill(-1)
                    const q = [gs.player.c]; d[gs.player.c] = 0
                    while (q.length) {
                        const i = q.shift(), x = i % W, y = (i - x) / W
                        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
                            const j = (y + dy) * W + (x + dx)
                            if (x + dx < 0 || x + dx >= W || y + dy < 0 || y + dy >= H) continue
                            if (gs.grid[j] === ROCK || d[j] >= 0) continue
                            d[j] = d[i] + 1; q.push(j)
                        }
                    }
                    if (d[from] < 0) return false
                    const route = [from]
                    let c = from
                    while (d[c] > 0) {
                        const x = c % W, y = (c - x) / W
                        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
                            const j = (y + dy) * W + (x + dx)
                            if (x + dx < 0 || x + dx >= W || y + dy < 0 || y + dy >= H) continue
                            if (gs.grid[j] !== ROCK && d[j] === d[c] - 1) { route.push(j); c = j; break }
                        }
                    }
                    e.route = route; e.pos = 0; e.dir = 1; e.every = 4
                    return route.length
                },
                start: startPlay,
                // #2601: the active ?seed= pin (null = the next dive is random).
                pin: () => pinRef.current,
                // DEV rig for the ledger test: the run ends, but ONLY as the sim
                // ends it — set the death state and the live loop calls finish()
                // itself (the dashcheck law: rig the setup, never the outcome).
                forceOver: () => {
                    if (!gs || screenRef.current !== 'play' || gs.end) return false
                    gs.lives = 0; gs.end = 'dead'; gs.win = false
                    return true
                },
            }
            exposeGame({
                id: 'sonar',
                buttons: ['left', 'right', 'up', 'down', 'a'],
                reset: (s) => {
                    tickBase = 0
                    seed = s >>> 0
                    runScore = 0; livesCarry = CFG.lives
                    // #2589/#2594: mode BEFORE depth — see startPlay's order law.
                    setMode('play')
                    loadDepth(1, true)
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; return }
                    held.length = 0
                    if (pad.left) held.push('ArrowLeft')
                    if (pad.right) held.push('ArrowRight')
                    if (pad.up) held.push('ArrowUp')
                    if (pad.down) held.push('ArrowDown')
                    if (pad.a) { const before = gs.events.length; ping(gs); handleEvents(gs.events.slice(before)) }
                    doSim()
                },
                state: () => ({
                    tick: tickBase + gs.tick, score: runScore + gs.score, done: !!gs.end,
                    seed, depth, lives: gs.lives, have: gs.have, pearls: gs.pearls.length, cell: gs.player.c,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
            })
        }

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV && window.__sonarTest) delete window.__sonarTest
            if (import.meta.env.DEV) unexposeGame()
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('pointerup', onPointerUp)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
            fx.remove()
            dim.remove()
        }
    }, [setMode])

    const handleResume = useCallback(() => {
        setPaused(false)
        pausedRef.current = false
    }, [])

    const play = screen === 'play'
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* chrome (GameChrome #437) keeps ARCADE/FEEDBACK (left) and
                    PAUSE/PADS (right) always on at the corners — top-2 wrote
                    DEPTH over ARCADE and the score over PAUSE (QA #3688 #1).
                    Drop the row below the button stack; the dark band above
                    the cave fits it on desktop AND phone landscape.
                    #10745: at phone portrait the row's natural width exceeded
                    the box and DEPTH/PEARLS shrank and wrapped mid-label with
                    the value stranded under the label. The phone base is
                    compact (tighter gap, no wide tracking, smaller score,
                    shorter meter), every label is nowrap, and the meter is the
                    only shrink target — the worst-case row holds one line down
                    to 360 px. sm: restores the desktop row exactly. */}
                <div className="absolute left-3 right-3 flex items-center gap-2 text-cyan-50 font-mono text-xs sm:gap-3" style={{ top: 'calc(4.9rem + var(--sat, 0px))' }}>
                    <span ref={setHud('depth')} className="whitespace-nowrap font-bold sm:tracking-widest sm:text-sm" />
                    <span ref={setHud('lives')} className="whitespace-nowrap text-red-400 sm:text-sm" />
                    <span className="whitespace-nowrap">PEARLS <span ref={setHud('pearls')} className="font-bold text-fuchsia-300" /></span>
                    <div className="w-16 h-2.5 bg-black/50 rounded overflow-hidden border border-cyan-800/60 sm:w-24">
                        <div ref={setHud('ping')} className="h-full bg-cyan-300" style={{ width: '100%' }} />
                    </div>
                    <span className="ml-auto whitespace-nowrap text-base font-bold sm:text-xl" style={{ textShadow: '0 2px 5px #000' }}>
                        <span ref={setHud('score')}>000000</span>
                    </span>
                </div>
                <div ref={setHud('toast')} className="absolute inset-x-0 top-1/3 text-center text-teal-300 font-mono font-bold text-2xl transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 12px #0ff' }}>
                    THE MAP FORGETS
                </div>
                {/* #10749: the cave-clear bonus gets its own voice — a second
                    toast under the descent one, amber = prize. The main toast's
                    text is JSX-static (THE MAP FORGETS), so the bonus cannot
                    reuse it without a text race on re-render. */}
                <div ref={setHud('bonusToast')} className="absolute inset-x-0 top-1/2 text-center text-amber-300 font-mono font-bold text-xl transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 12px #fa0' }}>
                    CAVE CLEARED +150
                </div>
            </div>

            {screen === 'attract' && (
                // #... art pass: the title band needs a dark plate to read, but the
                // cave is the cover art — never let the scrim swallow it. The
                // radial keeps the one line + PRESS + WATCH clean in the middle
                // while the edges stay lit, so the attract screen shows the game
                // actually off behind the copy.
                <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center text-center px-6 pointer-events-none pb-[140px]">
                    <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 92% 74% at 50% 44%, rgba(2,5,9,0.82) 0%, rgba(2,5,9,0.58) 48%, rgba(2,5,9,0.26) 72%, rgba(2,5,9,0.14) 100%)' }} />
                    <h1 className="relative text-5xl font-black text-cyan-300 mb-4" style={{ textShadow: '0 4px 0 #0a3a5a, 0 10px 24px #000' }}>SONAR ABYSS</h1>
                    <AttractMessage className="relative mb-4 text-cyan-100/85" messages={MESSAGES} />
                    <p className="relative text-white font-mono font-bold animate-pulse">{PRESS}</p>
                    {/* #2601 item 5: the pin is invisible until it is announced —
                        and un-announced pins made ?seed= reports impossible to
                        leave. U pulls it; the dive after that is random. */}
                    {pin != null && (
                        <div className="mt-2 text-teal-300/90 font-mono text-xs tracking-widest">SEED {(pin >>> 0).toString(16)} PINNED — U UNPINS</div>
                    )}
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-cyan-50 font-mono px-6">
                    <h2 className="text-4xl font-black mb-1">{end.cause}</h2>
                    <p className="text-lg mb-4">{end.score} pts · depth {end.depth} · seed {end.seed.toString(16)}</p>
                    <div className="bg-black/50 border border-cyan-500/40 rounded-lg p-4 w-80 max-w-full text-sm">
                        <div className="text-fuchsia-300 font-bold mb-1 tracking-widest">DEEP LOG</div>
                        {board().map((r, i) => (
                            <div key={i} className="flex justify-between gap-2">
                                <span>{i + 1}. depth {r.depth}</span><span>seed {r.seed?.toString(16)}</span><span>{r.score}</span>
                            </div>
                        ))}
                        {/* #10749: a first death at zero points used to render
                            this frame bare — the board only logs scores > 0, so
                            the empty state said nothing. Now it says why. */}
                        {board().length === 0 && (
                            <div className="text-cyan-50/70">no dives logged — score a pearl (50) to earn a row</div>
                        )}
                    </div>
                    {/* #2601 item 4: the seed printed above is now a verb — E (or
                        holding the water on touch) swims THIS cave again. */}
                    <p className="mt-5 animate-pulse font-bold">ANY KEY — NEW DIVE</p>
                    {end.seed != null && (
                        <p className="mt-1 text-xs text-cyan-300/80 tracking-widest">E / HOLD — SWIM seed {end.seed.toString(16)} AGAIN{pin != null ? ' · U UNPINS' : ''}</p>
                    )}
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'SONAR ABYSS')} onResume={handleResume} />}
            {/* #1637 WATCH — the proven diver swims the dark. */}
            {screen === 'play' && watching && <WatchToast className="absolute z-50" />}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex flex-col items-center gap-2 pointer-events-none" style={{ bottom: '24%' }}>
                    {/* #1654: the discoverable WATCH line, stacked over the pill */}
                    <span className="text-cyan-100/60 font-mono text-xs tracking-widest">{WATCH_ATTRACT_HINT}</span>
                    <AttractWatchButton />
                </div>
            )}
            {/* #10415-2: chrome recedes while a dive is live — dim the emerald pill
                at rest; hover/focus/press and the seated TAKE state bring it back. */}
            {screen === 'play' && !paused && (
                <div className={`absolute pointer-events-auto z-50 transition-opacity duration-200 ${watching ? 'opacity-100' : 'opacity-40 hover:opacity-100 focus-within:opacity-100 active:opacity-100'}`} style={{ bottom: 'calc(12.5rem + var(--sab, 0px))', left: 'calc(0.75rem + var(--sal, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default SonarGame
