// GARDEN GUARD — the arcade shell over ./sim.js (rules) and ./art.js (look).
//
// An original lane-defense game in the lineage of Plants vs. Zombies (PC, 2009):
// bank acorns, tap a card then a tile to plant defenders, hold five lanes against
// goblin waves that build to a big final wave; clearing a level unlocks a new
// defender. Pointer/touch first (tap a card, tap a tile), with a d-pad + A/B and
// keyboard as equivalent paths — all three funnel through the same sim actions.
//
// One useEffect owns the fixed-timestep loop. The contract (docs/GAME-SHELL.md)
// hands the clock to a driver while it holds it; the attract autopilot reuses the
// sim's own bot, so the demo can never show a play the harness couldn't replay.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import {
    FIXED_DT, W, H, ROWS, TRAY_H, GLY, rowY, colX, HOUSE_X,
    tileOf, PLANTS,
    newRun, replantRun, advance, autoStep, moveCursor, selectCard, cycleCard, toggleTrowel, actAt, bankTap,
    waveProgress, bigWaveUp, bigWaveWarn, stateHash, bot, seedSpectacle, SPECTACLE_EVERY,
} from './sim.js'
import {
    drawBackground, drawCottage, drawLawn, drawTray, drawPlant, drawEnemy, drawProj,
    drawAcornDrop, drawAcornIcon, drawMower, drawCursor, drawHud, drawClearCeremony,
} from './art.js'
import { BED, endCue } from './sound.js'

const SIM_MS = FIXED_DT
const MESSAGES = [
    'Goblins raid the orchard at dusk — line the five lanes.',
    'Tap a card, then a tile to plant. Tap falling acorns (or wait — they bank).',
    'Daisies make acorns, Squirrels shoot, Hedgerows stall, Chili bombs pop clusters.',
    'Each cleared level unlocks a new defender; the Warlord comes last.',
]
const PRESS = 'TAP / PRESS ANY KEY TO PLANT'

const CUR = { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'], u: ['ArrowUp', 'KeyW'], d: ['ArrowDown', 'KeyS'] }
const MOVE_KEYS = new Set([...CUR.l, ...CUR.r, ...CUR.u, ...CUR.d])
const ACTION_KEYS = new Set(['Space', 'Enter', 'NumpadEnter'])
const CYCLE_KEYS = new Set(['KeyB', 'ShiftLeft', 'ShiftRight', 'Tab'])
const TROWEL_KEYS = new Set(['KeyT', 'KeyE'])
const KEY_SET = new Set([...MOVE_KEYS, ...ACTION_KEYS, ...CYCLE_KEYS, ...TROWEL_KEYS, ...'123456'])

const CARD_W = 64, CARD_GAP = 8, CARD_X0 = 218
const nextSeed = (s) => (Math.imul(s, 1664525) + 1013904223) >>> 0

const GardenGuardGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [endInfo, setEndInfo] = useState(null)
    const [watching, setWatching] = useState(false) // #1637 WATCH: gardencheck's bot defends the lawn
    const watchingRef = useRef(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    // #11539: the over screen's RE-PLANT button reaches the effect's retry
    // through this ref (gs/seed live in the loop's closure).
    const retryRef = useRef(null)

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const setSc = (s) => { screenRef.current = s; setScreen(s) }

        let canvas = null, ctx = null
        let raf = 0, last = 0, acc = 0
        let gs = null, demoG = null
        let seed = 20261023
        let particles = [], shake = 0
        let toastMsg = '', toast = 0
        // #10224: banners stack from a shared cursor — reset each frame at the
        // top of the banner section, advanced by banner() below its own band.
        let bannerY = 0
        // #2336 gap 2: the attract shows the game's signature moments — a chili
        // nuke and a scarecrow-mower sweep — seeded into the demo lawn on its own
        // clock so they alternate every few seconds (scheduled on demoG.tick,
        // which, unlike demoG.sec, never resets when the demo clears a level).
        // demoFlash marks the blast.
        let demoSpecNext = 180, demoSpecFlip = false
        let demoFlash = { x: 0, y: 0, k: 0 }
        // #2336 gap 2: live proof hooks — did the marquee actually boom and sweep?
        const demoSeen = { booms: 0, mows: 0 }
        // #1832: a refused plant rattles its card (k decays 1 -> 0 per tick)
        let shakeCard = { i: -1, k: 0 }
        // #1832: the planter's ghost defender only shows once the keyboard
        // cursor is actually in use — a mouse player sees a bare outline.
        let kbGhost = false
        const prev = { left: false, right: false, up: false, down: false, a: false, b: false, pdown: false }
        const heldKeys = { left: false, right: false, up: false, down: false }
        let actQueued = false, cycleQueued = false, trowelQueued = false
        let digitPick = -1
        const say = (m) => { toastMsg = m; toast = 110 }

        const buildCanvas = () => {
            if (canvas) canvas.remove()
            canvas = document.createElement('canvas')
            canvas.width = W; canvas.height = H
            canvas.className = 'block'
            canvas.style.imageRendering = 'pixelated'
            canvas.style.touchAction = 'none'
            wrap.appendChild(canvas)
            ctx = canvas.getContext('2d')
            ctx.imageSmoothingEnabled = false
            resize()
        }

        // --------------------------------------------------------- juice ----
        const burst = (x, y, n, col, spd = 3, kind = 'dot') => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * 6.28, s = spd * (0.4 + Math.random())
                particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 24 + Math.random() * 16, max: 40, col, size: 2 + Math.random() * 3, kind })
            }
        }

        const handleEvents = (s, live) => {
            while (s.events.length) {
                const e = s.events.shift()
                switch (e.t) {
                    case 'plant': audioController.playSweep(240, 540, 0.12, 'square', 0.05); if (live) burst(colX(e.c), rowY(e.r) + 16, 6, '#6b4a2a', 2.4, 'soil'); break
                    case 'refuse': {
                        // #1832: a refused plant used to be a silent no-op — toast +
                        // buzz + card shake say WHY (the sim's single canonical path
                        // emits this for every player-initiated failure; the bot's
                        // pre-checks mean the attract demo never toasts).
                        if (!live) break
                        const def = PLANTS[e.id]
                        say(e.why === 'cooldown' ? `${def.name.toUpperCase()} RECHARGING`
                            : e.why === 'cost' ? `NEEDS ${def.cost} ACORNS`
                                : e.why === 'occupied' ? 'TILE ALREADY PLANTED'
                                    : 'LOCKED — CLEAR MORE LEVELS')
                        audioController.playTone(150, 0.09, 'square', 0.055)
                        const i = e.id ? s.unlocked.indexOf(e.id) : -1
                        if (i >= 0) { shakeCard.i = i; shakeCard.k = 1 }
                        break
                    }
                    case 'dig': audioController.playSweep(420, 170, 0.12, 'square', 0.05); if (live && e.r != null) burst(colX(e.c), rowY(e.r) + 16, 10, '#6b4a2a', 3, 'soil'); break
                    case 'make': audioController.playTone(720, 0.05, 'triangle', 0.04); break
                    case 'sky': audioController.playTone(600, 0.05, 'triangle', 0.035); break
                    case 'bank': audioController.playSweep(680, 900, 0.08, 'triangle', 0.05); if (live && e.x != null) particles.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 26, max: 26, col: '#c98a4b', size: 6, kind: 'fly', tx: 167, ty: 40 }); break
                    case 'shoot': audioController.playTone(540, 0.04, 'square', 0.035); audioController.playTone(810, 0.03, 'triangle', 0.02); if (live) burst(e.x, e.y, 4, '#ffe6a8', 2.2, 'flash'); break
                    case 'hit': audioController.playTone(300, 0.03, 'square', 0.025); if (live) burst(e.x, e.y, 3, '#d8b98c', 2); break
                    case 'frostshot': audioController.playSweep(760, 1050, 0.08, 'triangle', 0.04); if (live) burst(e.x, e.y, 4, '#bff0ff', 2, 'flash'); break
                    case 'frosthit': audioController.playTone(980, 0.05, 'triangle', 0.035); if (live) burst(e.x, e.y, 6, '#bff0ff', 2.4); break
                    case 'lob': audioController.playSweep(200, 360, 0.14, 'triangle', 0.05); if (live) burst(e.x, e.y, 3, '#e0a24b', 2, 'flash'); break
                    case 'splat': audioController.playNoise(0.12, 0.06); if (live) burst(e.x, e.y, 10, '#e0822b', 3); break
                    case 'boom': audioController.playNoise(0.42, 0.16); shake = 10; if (live) burst(e.x, e.y, 26, '#ff8a3a', 5); break
                    case 'mow': audioController.playNoise(0.5, 0.14); audioController.playSweep(160, 120, 0.4, 'sawtooth', 0.08); shake = 8; if (live) burst(HOUSE_X + 130, rowY(e.r), 14, '#c9c9d2', 4); break
                    case 'breach': audioController.playSweep(320, 80, 0.5, 'sawtooth', 0.12); shake = 12; if (live) burst(HOUSE_X + 10, rowY(e.r), 22, '#e23b2e', 4); break
                    // #4045: the giant's verbs. The smash is heavier than any
                    // bite — a thud you feel in the chest, splintered green, and
                    // the whole screen dips.
                    case 'smash':
                        audioController.playNoise(0.28, 0.16); audioController.playTone(85, 0.2, 'square', 0.14)
                        shake = Math.max(shake, 9)
                        if (live) { burst(e.x, e.y, 12, '#5f8f3f', 3.6); burst(e.x, e.y + 10, 8, '#6b4a2a', 3, 'soil') }
                        break
                    case 'throw': // the runt leaves the shoulder with a whoop of air
                        audioController.playSweep(220, 560, 0.3, 'triangle', 0.09)
                        if (live) burst(e.x, e.y, 8, '#c9d94a', 3)
                        break
                    case 'land':
                        audioController.playTone(150, 0.08, 'triangle', 0.08)
                        if (live) burst(e.x, e.y + 14, 6, '#8a6a3a', 2.2, 'soil')
                        break
                    case 'warn': // #4052: the horde clears its throat three seconds out — low rumble, distant thunder.
                        // No toast: the state-driven ribbon owns the centre for the whole lead, and a
                        // same-word toast under it just doubles the text (seen in the #4052 capture).
                        audioController.playSweep(140, 92, 0.85, 'sawtooth', 0.09); audioController.playNoise(0.7, 0.04); break
                    case 'wave': audioController.playSweep(300, 520, 0.22, 'square', 0.06); if (live) say(`WAVE ${e.n}`); break
                    case 'bigwave': audioController.playSweep(220, 120, 0.5, 'sawtooth', 0.1); audioController.playNoise(0.5, 0.12); shake = 14; break // ribbon, not toast — see 'warn'
                    case 'level': if (live && e.level > 1) say(`LEVEL ${e.level} — the raid deepens`); break
                    case 'clear': {
                        audioController.playSweep(440, 940, 0.5, 'square', 0.08)
                        if (live) {
                            const nid = e.next != null ? Object.keys(PLANTS).find((k) => PLANTS[k].unlock === e.next) : null
                            if (nid) {
                                say(`NEW DEFENDER: ${PLANTS[nid].name.toUpperCase()}`)
                                audioController.playSweep(520, 1180, 0.4, 'triangle', 0.07)
                                burst(127, 40, 16, '#fff3cf', 4, 'flash')
                            } else say('LANE HELD!')
                        }
                        break
                    }
                    case 'shower': // #2336 gap 4 — the acorn rain rings as it starts
                        audioController.playSweep(620, 1240, 0.35, 'triangle', 0.05)
                        audioController.playTone(980, 0.06, 'triangle', 0.03)
                        break
                    case 'kill': {
                        const gruntBase = { grunt: 220, sprinter: 300, pup: 360, brute: 120, warlord: 90, imp: 480 }[e.id] || 240
                        audioController.playSweep(gruntBase, gruntBase * 0.5, 0.16, 'sawtooth', 0.05)
                        if (live) burst(e.x, e.y, 9, '#8fce5a', 3)
                        break
                    }
                    default: break
                }
            }
        }

        const finish = (s) => {
            if (s.done !== 'win' && s.done !== 'lose') return
            overAtRef.current = performance.now()
            watchingRef.current = false; setWatching(false) // #1637 the lawn ends in your hands
            // #2336 the orchard held or it fell — the fleet's law: the end of a
            // run gets its sting, not silence. endCue's mapping is gardencheck's
            // §6 (real won/lost runs through a recorder).
            audioController.stopMusic()
            endCue(s.done, audioController)
            setEndInfo({ end: s.done, why: s.endMsg, score: s.score, level: s.level })
            setSc('over')
        }

        // --------------------------------------------------- pointer/tap ----
        const findAcorn = (px, py) => {
            let best = null, bd = 34
            for (const d of gs.acornDrops) { const dd = Math.hypot(d.x - px, d.y - py); if (dd < bd) { bd = dd; best = d } }
            return best
        }
        const pointerPx = (px, py) => {
            if (!gs || gs.done || screenRef.current !== 'play' || pausedRef.current) return
            // #1637 WATCH: a tap on the lawn means you want the trowel — hand
            // back, and let the tap place what it aimed at (the click below is
            // the takeover AND the action).
            if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (py < TRAY_H) {
                // card tray: pick a card / trowel
                if (px >= CARD_X0) {
                    const idx = Math.floor((px - CARD_X0) / (CARD_W + CARD_GAP))
                    const within = (px - CARD_X0) % (CARD_W + CARD_GAP)
                    if (within <= CARD_W) {
                        if (idx < gs.unlocked.length) selectCard(gs, idx)
                        else if (idx === gs.unlocked.length) toggleTrowel(gs)
                        audioController.playTone(660, 0.04, 'square', 0.04)
                    }
                }
                return
            }
            const ac = findAcorn(px, py)
            if (ac) { kbGhost = false; bankTap(gs, ac); audioController.playSweep(680, 980, 0.08, 'triangle', 0.05); return }
            const t = tileOf(px, py)
            if (t) { kbGhost = false; actAt(gs, t.r, t.c) }
        }

        // one tick of player input: pad edges + queued taps -> sim actions.
        const drivePad = (pad) => {
            if (!gs || gs.done) { prev.left = pad.left; prev.right = pad.right; prev.up = pad.up; prev.down = pad.down; prev.a = pad.a; prev.b = pad.b; prev.pdown = !!(pad.pointer && pad.pointer.down); return }
            if (pad.left && !prev.left) { moveCursor(gs, 0, -1); kbGhost = true }
            if (pad.right && !prev.right) { moveCursor(gs, 0, 1); kbGhost = true }
            if (pad.up && !prev.up) { moveCursor(gs, -1, 0); kbGhost = true }
            if (pad.down && !prev.down) { moveCursor(gs, 1, 0); kbGhost = true }
            if (pad.b && !prev.b) { cycleCard(gs, 1); audioController.playTone(500, 0.03, 'square', 0.03) }
            const pdown = !!(pad.pointer && pad.pointer.down)
            if (pdown && !prev.pdown) pointerPx(pad.pointer.x * W, pad.pointer.y * H)
            if (pad.a && !prev.a) actAt(gs, gs.cursor.r, gs.cursor.c)
            if (digitPick >= 0) { selectCard(gs, digitPick); digitPick = -1; audioController.playTone(620, 0.04, 'square', 0.04) }
            if (trowelQueued) { toggleTrowel(gs); trowelQueued = false }
            prev.left = pad.left; prev.right = pad.right; prev.up = pad.up; prev.down = pad.down; prev.a = pad.a; prev.b = pad.b; prev.pdown = pdown
        }

        // --------------------------------------------------------- paint ----
        const paintScene = (g, live) => {
            ctx.clearRect(0, 0, W, H)
            const sx = shake ? (Math.random() - 0.5) * shake : 0
            const sy = shake ? (Math.random() - 0.5) * shake : 0
            ctx.save(); ctx.translate(sx, sy)
            drawBackground(ctx, g.sec)
            drawLawn(ctx, g)
            drawCottage(ctx)
            for (let r = 0; r < ROWS; r++) drawMower(ctx, r, g.mowerRun[r], g.mowers[r], g.sec)
            const t = g.sec
            // plants back-to-front by row
            const sorted = [...g.plants].sort((a, b) => a.r - b.r)
            for (const p of sorted) drawPlant(ctx, p, t)
            // acorn drops behind enemies
            for (const d of g.acornDrops) drawAcornDrop(ctx, d, t)
            // enemies front-most
            const es = [...g.enemies].sort((a, b) => a.x - b.x)
            for (const e of es) drawEnemy(ctx, e, t)
            for (const pr of g.projs) drawProj(ctx, pr)
            // particles
            for (const p of particles) {
                ctx.globalAlpha = Math.max(0, p.life / p.max)
                if (p.kind === 'fly') { drawAcornIcon(ctx, p.x, p.y, p.size * 2.2); continue }
                ctx.fillStyle = p.col
                ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill()
            }
            ctx.globalAlpha = 1
            if (live && !g.done) drawCursor(ctx, g, kbGhost)
            ctx.restore()
            // #2336 gap 4: the dance moment — gold wash, sparkle rain and the
            // new-defender card fill the level-clear window on the lawn itself.
            drawClearCeremony(ctx, g)
            // #4052: the red dread-pulse starts WITH the warning (softer lead)
            // and hardens when the horde actually arrives.
            if (!g.done && (bigWaveUp(g) || bigWaveWarn(g))) { const a = (bigWaveUp(g) ? 0.1 : 0.055) + Math.sin(g.sec * 6) * 0.045; ctx.fillStyle = `rgba(180,28,18,${a.toFixed(3)})`; ctx.fillRect(0, 0, W, H) }
            drawTray(ctx, g, null, shakeCard.k > 0 ? shakeCard : null)
            drawHud(ctx, g, bigWaveUp(g))
            // banners — #10224: stacked from a shared cursor so the wave toast
            // and the first-lawn how-to line (live together at wave 1) no longer
            // paint on one anchor into unreadable mush.
            bannerY = GLY + 40
            if (g.levelClearAt > 0 && !g.done) banner(ctx, g.level >= 4 ? 'ORCHARD HELD!' : 'LANE HELD — new defender next level', '#fff3cf')
            else if (bigWaveUp(g)) banner(ctx, 'THE FINAL WAVE', '#ffd2c4')
            else if (bigWaveWarn(g)) banner(ctx, 'A HUGE WAVE IS COMING', '#ffd2c4')
            // #1832: the first-wave how-to line — the attract goal line is easy to
            // miss, so a fresh lawn (each level wipes it) says it until you plant.
            if (live && !g.done && g.levelClearAt <= 0 && g.plants.length === 0 && g.sec < 25) banner(ctx, 'TAP A CARD, THEN TAP A TILE TO PLANT', 'rgba(255,243,214,0.92)', true)
            if (toast > 0 && live) banner(ctx, toastMsg, 'rgba(255,243,214,0.92)', true)
        }

        const banner = (c, text, col, small = false) => {
            c.textAlign = 'center'; c.textBaseline = 'middle'
            const y = bannerY
            c.font = `bold ${small ? 16 : 26}px system-ui, sans-serif`
            const w = c.measureText(text).width + 36
            c.fillStyle = 'rgba(40,24,12,0.72)'; c.beginPath()
            c.moveTo(W / 2 - w / 2, y); c.lineTo(W / 2 + w / 2, y); c.lineTo(W / 2 + w / 2 - 12, y + (small ? 26 : 36)); c.lineTo(W / 2 - w / 2 + 12, y + (small ? 26 : 36)); c.closePath(); c.fill()
            c.fillStyle = col; c.fillText(text, W / 2, y + (small ? 13 : 18))
            bannerY = y + (small ? 26 : 36) + 6
        }

        const paintAttract = () => {
            if (!canvas) return
            ctx.clearRect(0, 0, W, H)
            drawBackground(ctx, Date.now() / 1000)
            drawLawn(ctx, demoG)
            drawCottage(ctx)
            // #2336 gap 2: pass the real mower run (was hardwired 0 — the
            // scarecrow sweep never actually painted on the marquee).
            for (let r = 0; r < ROWS; r++) drawMower(ctx, r, demoG.mowerRun[r], demoG.mowers[r], demoG.sec)
            for (const p of demoG.plants) drawPlant(ctx, p, demoG.sec)
            for (const e of [...demoG.enemies].sort((a, b) => a.x - b.x)) drawEnemy(ctx, e, demoG.sec)
            for (const pr of demoG.projs) drawProj(ctx, pr)
            for (const d of demoG.acornDrops) drawAcornDrop(ctx, d, demoG.sec)
            // the nuke reads on the marquee: white core + expanding ember ring,
            // faded by the tick-decayed k (deterministic — no Math.random).
            if (demoFlash.k > 0) {
                const u = 1 - demoFlash.k / 22
                ctx.globalAlpha = (1 - u) * 0.9
                ctx.fillStyle = '#ff9a3a'
                ctx.beginPath(); ctx.arc(demoFlash.x, demoFlash.y, 16 + u * 80, 0, 7); ctx.fill()
                ctx.fillStyle = '#fff6c9'
                ctx.beginPath(); ctx.arc(demoFlash.x, demoFlash.y, 7 + u * 30, 0, 7); ctx.fill()
                ctx.globalAlpha = 1
            }
            drawTray(ctx, demoG, null)
            drawHud(ctx, demoG, bigWaveUp(demoG))
            // #2336 gap 4 (+ gap 2): the attract shows the game's best moment too —
            // when the demo lawn clears, the ceremony rains on the marquee board.
            drawClearCeremony(ctx, demoG)
        }

        // ------------------------------------------------------------ loop ----
        const stepParticles = () => {
            for (const p of particles) {
                if (p.kind === 'fly') {
                    p.x += (p.tx - p.x) * 0.22; p.y += (p.ty - p.y) * 0.22 - 0.6
                    p.size = Math.max(2, 6 * (p.life / p.max))
                } else {
                    p.x += p.vx; p.y += p.vy
                    p.vy += p.kind === 'flash' ? 0.02 : p.kind === 'soil' ? 0.34 : 0.12
                }
                p.life--
            }
            particles = particles.filter((p) => p.life > 0)
            if (shake > 0) shake = Math.max(0, shake - 0.6)
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (pausedRef.current) return
            acc += ft
            while (acc >= SIM_MS) {
                acc -= SIM_MS
                if (screenRef.current === 'attract') {
                    autoStep(demoG, SIM_MS / 1000)
                    // #2336 gap 2: seed the marquee toward spectacle — every
                    // SPECTACLE_EVERY seconds the demo gets a chili nuke, then a
                    // mower sweep, then a nuke… Both use the sim's own mechanics
                    // (seedSpectacle), so nothing on show is a play the harness
                    // couldn't replay. A boom leaves a flash (deterministic k).
                    for (const ev of demoG.events) {
                        if (ev.t === 'boom') { demoFlash = { x: ev.x, y: ev.y, k: 22 }; demoSeen.booms++ }
                        if (ev.t === 'mow') demoSeen.mows++
                    }
                    if (demoG.tick >= demoSpecNext) {
                        seedSpectacle(demoG, demoSpecFlip ? 'mow' : 'bomb')
                        demoSpecFlip = !demoSpecFlip
                        demoSpecNext = demoG.tick + SPECTACLE_EVERY * 60
                    }
                    handleEvents(demoG, false)
                    if (demoG.done) { demoG = newRun((Date.now() >>> 5) ^ 0xbeef); demoSpecNext = demoG.tick + 180; demoSpecFlip = false }
                } else if (screenRef.current === 'play' && gs && !gs.done) {
                    if (!contractHoldsLoop()) {
                        if (watchingRef.current) {
                            // #1637 WATCH: seat gardencheck's bot — the exact
                            // autoStep (bot + advance) the attract demo runs and
                            // gardencheck clears five levels with, re-deciding
                            // from live state every tick.
                            autoStep(gs, SIM_MS / 1000)
                        } else {
                            const pad = { left: heldKeys.left, right: heldKeys.right, up: heldKeys.up, down: heldKeys.down, a: actQueued, b: cycleQueued }
                            drivePad(pad)
                            actQueued = false; cycleQueued = false
                            advance(gs, SIM_MS / 1000)
                        }
                        handleEvents(gs, true)
                        finish(gs)
                    }
                }
                if (toast > 0) toast--
                if (shakeCard.k > 0) shakeCard.k = Math.max(0, shakeCard.k - 1 / 12)
                if (demoFlash.k > 0) demoFlash.k--
                stepParticles()
            }
            if (screenRef.current === 'attract') paintAttract()
            else if (gs) paintScene(gs, screenRef.current === 'play')
        }

        // ---------------------------------------------------------- start ----
        const startPlay = (sd, prebuilt) => {
            if (sd !== undefined) seed = sd >>> 0
            // #1473: honor ?seed=N — a filed feedback report's seed replays this exact
            // garden (the sim is deterministic from one integer; the pin outranks the
            // stored/rotated seed, an explicit harness seed still wins).
            else { const pin = seedFromQuery(); if (pin !== null) seed = pin >>> 0 }
            gs = prebuilt || newRun(seed)
            particles = []; shake = 0; toast = 0
            shakeCard = { i: -1, k: 0 }; kbGhost = false
            prev.left = prev.right = prev.up = prev.down = prev.a = prev.b = prev.pdown = false
            actQueued = cycleQueued = trowelQueued = false; digitPick = -1
            watchingRef.current = false; setWatching(false) // #1637 a new garden starts in your hands
            setEndInfo(null)
            setSc('play')
            audioController.playSweep(260, 620, 0.28, 'square', 0.07)
            audioController.startMusic(BED) // #2336 the orchard has had no bed at all
        }

        // #11539: RE-PLANT — the gate fell, but the run is not burned: the raid
        // resumes at the breached level, same seed, score carried. The button on
        // the over screen reaches this through retryRef; the R key calls it direct.
        const retryLevel = () => {
            if (!gs || gs.done !== 'lose') return
            startPlay(seed, replantRun(seed, gs.level, gs.score, gs.levelStartRs))
        }
        retryRef.current = retryLevel

        // --------------------------------------------------------- input ----
        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question' || code === 'Escape' || code === 'Backquote') {
                if (screenRef.current === 'play') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current) }
                return
            }
            if (KEY_SET.has(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                // #11539: R replants the breached level when you lost (the run's
                // score carries); on a win — or with Enter/N — it's a new raid.
                if (e.code === 'KeyR' && gs && gs.done === 'lose') retryLevel()
                else if (e.code === 'Enter' || e.code === 'KeyN' || e.code === 'KeyR') { seed = nextSeed(seed); startPlay() }
                else setSc('attract')
                return
            }
            if (pausedRef.current || sc !== 'play') return
            // #1637 WATCH: Y seats the proven bot at any live lawn state (the
            // bot re-decides from live every tick); any driving key takes back.
            if (isWatchKey(e)) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else if (!gs.done) { watchingRef.current = true; setWatching(true); playWatchStart() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (CUR.l.includes(e.code)) heldKeys.left = true
            if (CUR.r.includes(e.code)) heldKeys.right = true
            if (CUR.u.includes(e.code)) heldKeys.up = true
            if (CUR.d.includes(e.code)) heldKeys.down = true
            if (ACTION_KEYS.has(e.code)) actQueued = true
            if (CYCLE_KEYS.has(e.code)) cycleQueued = true
            if (TROWEL_KEYS.has(e.code)) trowelQueued = true
            if (/^Digit[1-9]$/.test(e.code)) digitPick = parseInt(e.code.slice(5), 10) - 1
        }
        const onUp = (e) => {
            if (CUR.l.includes(e.code)) heldKeys.left = false
            if (CUR.r.includes(e.code)) heldKeys.right = false
            if (CUR.u.includes(e.code)) heldKeys.up = false
            if (CUR.d.includes(e.code)) heldKeys.down = false
        }
        const onPointer = (e) => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                // #11539: the RE-PLANT button owns its own tap — a tap on it must
                // not also fall through to "any other key returns to the marquee".
                if (e.target instanceof Element && e.target.closest('[data-over-action]')) return
                setSc('attract'); return
            }
            if (sc !== 'play' || pausedRef.current || !canvas || e.target !== canvas) return
            const r = canvas.getBoundingClientRect()
            if (!r.width) return
            pointerPx((e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H)
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            if (!canvas) return
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const s = Math.min((r.width - 8) / W, (r.height - 8) / H)
            canvas.style.width = `${Math.max(1, Math.floor(W * s))}px`
            canvas.style.height = `${Math.max(1, Math.floor(H * s))}px`
        }
        window.addEventListener('resize', resize)

        demoG = newRun((Date.now() >>> 5) ^ 0x5eed)
        buildCanvas()
        raf = requestAnimationFrame(frame)

        // ---------------------------------------------------- DEV hooks ----
        if (import.meta.env.DEV) {
            window.__gardenTest = {
                probe: () => gs ? ({
                    screen: screenRef.current, tick: gs.tick, level: gs.level, score: gs.score, acorns: gs.acorns,
                    plants: gs.plants.length, enemies: gs.enemies.length, spawned: gs.spawned, total: gs.totalSpawns,
                    mowers: gs.mowers.filter(Boolean).length, done: gs.done, unlocked: gs.unlocked.length,
                    cursor: { ...gs.cursor }, sel: gs.sel, trowel: gs.trowel,
                    big: bigWaveUp(gs), warn: bigWaveWarn(gs), // #4052 lead-in window
                }) : { screen: screenRef.current, seed },
                start: (sd) => startPlay(sd),
                tap: (px, py) => pointerPx(px, py),
                win: () => { if (gs) { for (const e of gs.enemies) e.hp = 0; for (const w of gs.waves) { w.started = true; w.i = w.entries.length } gs.waveIdx = gs.waves.length; gs.enemies.length = 0 } },
                bot: () => { if (gs) bot(gs) },
                // #2336 gap 2: the attract director's live state (screen stays
                // 'attract' — nothing here leaves DEV).
                attract: () => (demoG ? {
                    screen: screenRef.current, tick: demoG.tick, booms: demoSeen.booms, mows: demoSeen.mows,
                    sweep: demoG.mowerRun.some((v) => v > 0), flash: demoFlash.k,
                    plants: demoG.plants.length, enemies: demoG.enemies.length, specFlip: demoSpecFlip,
                } : { screen: screenRef.current }),
                // #1637 watchcheck pilot drives these.
                watching: () => watchingRef.current,
                watchSfx: watchSfxLog,
                hash: () => (gs ? stateHash(gs) : 0),
            }
            exposeGame({
                id: 'garden-guard',
                method: 'pointer',
                buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
                reads: ['left', 'right', 'up', 'down', 'a', 'b', 'pointer'],
                reset: (sd) => { seed = (sd >>> 0) || 1; startPlay(seed); return state() },
                tick: (pad) => { if (gs && !gs.done) { drivePad(pad || {}); advance(gs, SIM_MS / 1000); handleEvents(gs, false); finish(gs) } },
                state,
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = JSON.parse(JSON.stringify(s)) },
            })
            mountDbg({
                title: 'GARDEN GUARD',
                getState: () => gs ? [
                    `L${gs.level} seed ${gs.seed} acorns=${gs.acorns} plants=${gs.plants.length} enemies=${gs.enemies.length} wave=${gs.waveIdx}/${gs.waves.length} mowers=${gs.mowers.filter(Boolean).length}`,
                    `score=${gs.score} tick=${gs.tick} done=${gs.done || '-'} sel=${gs.trowel ? 'trowel' : gs.unlocked[gs.sel] || '-'}`,
                ] : ['attract'],
                actions: [
                    { label: 'CLEAR WAVES', run: () => { window.__gardenTest.win(); return 'waves neutralised — level will clear' } },
                    { label: 'GOD DEFENSE', run: () => { if (!gs) return 'no game'; gs.acorns = 9999; for (const k of Object.keys(gs.cd)) gs.cd[k] = 0; for (let r = 0; r < ROWS; r++) { selectCard(gs, gs.unlocked.indexOf('squirrel')); actAt(gs, r, 4) } return 'squirrels on every lane' } },
                    { label: 'NEW SEED', run: () => { seed = nextSeed(seed); startPlay(); return `reseeded ${seed}` } },
                ],
            })
        }

        function state() {
            return {
                tick: gs.tick, score: gs.score, done: gs.done || false, seed: gs.seed,
                level: gs.level, acorns: gs.acorns, plants: gs.plants.length, enemies: gs.enemies.length,
                spawned: gs.spawned, total: gs.totalSpawns, mowers: gs.mowers.filter(Boolean).length,
                waveProgress: waveProgress(gs), big: bigWaveUp(gs), warn: bigWaveWarn(gs), cursor: [gs.cursor.r, gs.cursor.c], hash: stateHash(gs),
            }
        }

        // #1473: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({
            tick: gs ? gs.tick : 0,
            score: gs ? gs.score : 0,
            done: gs ? !!gs.done : false,
            seed: gs ? gs.seed : seed,
            level: gs ? gs.level : 0,
            win: gs ? gs.done === 'win' : false,
        }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__gardenTest) delete window.__gardenTest; unexposeGame(); unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            audioController.stopMusic() // #2336 the bed belongs to this mount, not to the tab
            if (canvas) canvas.remove()
        }
    }, [])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])
    const play = screen === 'play'

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {screen === 'attract' && (
                <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-black/45 flex flex-col items-center justify-end pb-24 text-center px-6 pointer-events-none">
                    <h1 className="text-5xl font-black mb-2 tracking-wide" style={{ color: '#ffd24a', textShadow: '3px 3px 0 #7a2c22, 0 8px 22px #000' }}>GARDEN GUARD</h1>
                    <p className="font-mono text-[11px] text-amber-100/70 mb-4 tracking-widest">AUTUMN ORCHARD · LANE DEFENSE</p>
                    <AttractMessage className="mb-4 text-amber-50/85" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-white">{PRESS}</p>
                    <span className="block mt-4 text-amber-200/70 font-mono font-bold tracking-wider">{WATCH_ATTRACT_HINT}</span>
                    {/* #4561 watch-in-flow — the pill rides the copy stack: the
                        absolutely-positioned 24% float sat on the rotating tip line */}
                    {screen === 'attract' && <AttractWatchButton className="mt-3" />}
                </div>
            )}

            {screen === 'over' && endInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${endInfo.end === 'win' ? 'text-yellow-300' : 'text-red-400'}`} style={{ textShadow: '2px 2px 0 #000' }}>
                        {endInfo.end === 'win' ? 'ORCHARD HELD' : 'THE GATE FELL'}
                    </h2>
                    <p className="text-base mb-1">{endInfo.end === 'win' ? 'Every goblin routed, five levels deep.' : endInfo.why}</p>
                    <p className="text-sm text-amber-200/80 mb-4">reached level {endInfo.level} · score {endInfo.score}</p>
                    {/* #11539: the lineage lets you replant the level that breached
                        you — the button is the touch path, R the keyboard path. */}
                    {endInfo.end === 'lose' && (
                        <button
                            data-over-action
                            className="mb-3 px-5 py-2 border-2 border-amber-300 bg-amber-900/60 text-amber-100 font-bold tracking-wide hover:bg-amber-800/70 active:translate-y-px"
                            style={{ textShadow: '1px 1px 0 #000', boxShadow: '3px 3px 0 #000' }}
                            onClick={() => { if (performance.now() - overAtRef.current < 800) return; if (retryRef.current) retryRef.current() }}
                        >
                            ↻ RE-PLANT LEVEL {endInfo.level}
                        </button>
                    )}
                    <p className="text-sm text-amber-100/80 mb-4">
                        {endInfo.end === 'lose'
                            ? <>R replants level {endInfo.level} · Enter runs it back on a new raid · any other key returns to the marquee</>
                            : <>R runs it back on a new raid · any other key returns to the marquee</>}
                    </p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {/* #1637 WATCH — the prover defends the lawn; any input takes over. */}
            {screen === 'play' && watching && <WatchToast className="absolute z-50" style={{ top: 'calc(8.25rem + var(--sat, 0px))' }} />}
            {screen === 'play' && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'GARDEN GUARD')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} secondAction={{ label: '↻', code: 'KeyB' }} />
        </div>
    )
}

export default GardenGuardGame
