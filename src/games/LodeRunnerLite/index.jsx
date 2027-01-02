// LODE RUNNER-LITE — the arcade shell, 1983 rules. The vault is the pure sim
// in ./sim.js and the three hand-carved maps are ./levels.js; this file only
// paints, listens, and proves the classic contract on screen:
//
//   - destructible floors  → a dig opens a hole, the sim's `refill` event
//     grows the brick back after the fuse; the terrain layer is dirty-flagged
//     from events, never guessed,
//   - pathfinding guards   → they move because guardAct says so; they fall in
//     your holes, climb out, and lift gold; the harness pins the `pursued`
//     receipts, the screen just shows them,
//   - the hidden ladder    → the exit ladder is concealed until every gold is
//     in hand, then it reveals at the top of the screen; no clock,
//   - ghost replay         → your LAST run on this vault (cmds stamped
//     tick-for-tick) is replayed by a second sim instance while you play
//     again: the dim @,
//   - determinism          → attract mode IS the solver's proven witness fed
//     back through the real applyAction+step, and the DEV hook re-replays
//     your own stream in the page and compares state hashes.
//
// Layout: 1. demo cache (the solver runs once per vault) 2. pixel painters
// (cached terrain tiles from ./art.js + live sprite layers, runtime-generated)
// 3. fixed 15 Hz timestep with the 250 ms catch-up cap (the heist lesson)
// 4. input (held-key stack, one action every CFG.moveEvery ticks — the same
// phase planRun uses) 5. DEV hook + DebugKit 6. React + HUD.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { GAMES } from '../../config/games'
import { PRESS, MESSAGES } from './attract.js'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import {
    CFG, W, H, EMPTY, SOLID, BRICK, ROPE, LADDER, GOLD,
    makeGame, applyAction, step, planRun, planStep, stateHash, replay,
} from './sim.js'
import { LEVELS, buildLevel } from './levels.js'
import { buildArt, CW, CH } from './art.js'
import { exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'

// The gold glint path (#11733): the white-hot sparkle walks the nugget's
// D-shadow facet (rows 15–18, cols 11–13 — the tile is bottom-anchored,
// offY = CH - NUGGET.length - 1 = 12). White-on-shadow reads in BOTH blink
// phases; on the bright frame's pale H crown it would vanish. Indexed by
// tick + cell — deterministic scatter, the #1949 dust doctrine.
const GOLD_GLINT = [[12, 15], [13, 15], [11, 16], [13, 17], [12, 18], [13, 18]]
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'

const SIM_MS = 1000 / 15
const PXW = W * CW
const PXH = H * CH

const byTickOf = (cmds) => {
    const m = new Map()
    for (const c of cmds) {
        if (!m.has(c.tick)) m.set(c.tick, [])
        m.get(c.tick).push(c)
    }
    return m
}

const demoCache = new Map()
const demoFor = (i) => {
    if (!demoCache.has(i)) {
        const b = buildLevel(i % LEVELS.length)
        demoCache.set(i, planRun(makeGame(b.meta, b.grid)).cmds)
    }
    return demoCache.get(i)
}

const LodeRunnerLiteGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const [watching, setWatching] = useState(false) // #1637 WATCH: lodecheck's autopilot runs the vault
    const watchingRef = useRef(false)
    const padRefs = useRef([]) // #2063: the tappable vault-select pads on the marquee
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.lodeStage = '1'
        canvas.width = PXW; canvas.height = PXH
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        const bg = document.createElement('canvas')
        bg.width = PXW; bg.height = PXH
        const bgx = bg.getContext('2d')
        let bgDirty = true

        const art = buildArt()                    // every sprite/tile, runtime-generated
        let vignette = null                         // lazy, paint-time only
        const ANIM_MS = 450                        // crumble/refill cosmetic window
        const animAt = new Map()                   // cell index -> { kind, t0 }
        const movedT = new WeakMap()               // entity -> { x, y, t } for run frames
        const popups = []                          // { x, y, text, t0 } — pay drifting up from a grave (#1959)
        const dust = []                            // { x, y, vx, vy, life, color, t0 } — debris puffs (#1949)
        const fallAnim = new WeakMap()             // entity -> { y0, t0 } — the cosmetic slide into a pit (#1949)
        let doomed = null                          // { x, y, t0 } — the runner flashing in a closing grave (#1949)
        // #2067 — the Apple II froze the screen on its error card when it took
        // a runner. The shell freezes the CLOCK (not the sim: no ticks run and
        // none bank — replay streams and state hashes are untouched) and paints
        // a full-screen card — cause, vault, lives — before the respawn reads.
        let deathBeat = null                       // { why, lives, t0 }
        const DEATH_BEAT_MS = 1100
        // #2067 — the moment the machine cheered: the revealed exit run pulses
        // aqua for a beat. Paint-only, deterministic like the #1949 cosmetics.
        let ladderFlash = null                     // { t0 }
        const LADDER_FLASH_MS = 900
        // ART.md bar 5 — the impact you feel: a pit landing or a buried
        // guard kicks the whole vault a couple of px for a beat. Paint-only
        // and deterministic like the #1949 kit: the wobble is a fixed
        // sequence indexed by age, scaled by linear decay — same every run,
        // no Math.random. The death card rides OUTSIDE the shake (the card
        // is the machine, not the world), and the sim never sees it.
        let shake = null                           // { t0, mag }
        const SHAKE_MS = 300
        const SHAKE_SEQ = [[1, 0], [-1, 1], [0, -1], [-1, 0], [1, 1], [0, 1], [-1, -1], [1, -1], [0, 0]]
        const DUST_LIFE = 420                      // ms a debris puff lives
        const spawnDust = (cx, cy, n, kind) => {
            // deterministic puffs: no Math.random in this engine, so the fan
            // comes from tick parity and index — enough scatter, same every run
            const parity = gs.tick & 3
            for (let k = 0; k < n; k++) {
                const spread = ((k * 5 + parity) % 4) - 1.5
                const rise = -(0.5 + ((k * 7 + parity) % 5) / 6)
                dust.push({
                    x: cx * CW + CW / 2 + spread * 3, y: cy * CH + CH - 4,
                    vx: spread * (kind === 'burial' ? 0.035 : 0.022), vy: rise * 0.03,
                    life: DUST_LIFE - ((k * 53 + parity * 17) % 90),
                    color: kind === 'burial' ? '#8a6a3c' : (kind === 'impact' ? '#b08456' : '#d8b078'),
                    t0: performance.now(),
                })
            }
            if (dust.length > 90) dust.splice(0, dust.length - 90)
        }

        let levelIdx = 0
        let b0 = buildLevel(0)
        let gs = makeGame(b0.meta, b0.grid)
        let ghost = null                 // { g, byTick } — the last run of THIS vault
        let lastRun = null               // { level, cmds } — becomes the ghost on a retry
        let demoIdx = 0
        let demoG = null, demoBy = null
        let raf = 0, last = 0, acc = 0
        let toast = 0, toastMsg = ''
        const held = []                  // keydown stack, most recent last
        const evLog = []

        const say = (m) => { toastMsg = m; toast = 160 }

        const buildDemo = (i) => {
            demoIdx = i
            const b = buildLevel(i % LEVELS.length)
            demoG = makeGame(b.meta, b.grid)
            demoBy = byTickOf(demoFor(i))
            bgDirty = true
            animAt.clear()
            ladderFlash = null
            shake = null
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 300) evLog.splice(0, evLog.length - 300)
            for (const e of evts) {
                if (e.type === 'dig') {
                    bgDirty = true; animAt.set(e.y * W + e.x, { kind: 'dig', t0: performance.now() })
                    spawnDust(e.x, e.y, 4, 'dig')                                   // the crumble throws grit (#1949)
                    audioController.playNoise(0.05, 0.04)
                    // the deeper the bite, the lower the thud — the ear reads the stratum (#1959)
                    if (e.depth > 1) audioController.playFilteredNoise(0.09, 0.055, 240 / e.depth)
                    else audioController.playFilteredNoise(0.07, 0.045, 500)      // surface bite gets its own low rumble under the crack (#1949)
                }
                else if (e.type === 'refill') {
                    bgDirty = true; animAt.set(e.y * W + e.x, { kind: 'refill', t0: performance.now() })
                    spawnDust(e.x, e.y, 3, 'impact')                               // the closing brick puffs (#1949)
                    audioController.playTone(140 / Math.max(1, e.depth || 1), 0.08, 'square', 0.05)
                    audioController.playTone(620, 0.025, 'square', 0.05, 0.05)    // the refill's distinct pop, on top of the thud (#1949)
                }
                else if (e.type === 'gold') { say(`GOLD ${e.have}/${gs.need}`); audioController.playTone(880, 0.07, 'square', 0.06) }
                else if (e.type === 'unlock') { bgDirty = true; ladderFlash = { t0: performance.now() }; say('THE LADDER APPEARS'); audioController.playSweep(300, 700, 0.4, 'square', 0.07) }
                else if (e.type === 'guardBuried') {
                    say(e.n > 1 ? `${e.n} GUARDS BURIED +${e.pay}` : `A GUARD IS BURIED +${e.pay}`)
                    if (e.x != null) spawnDust(e.x, e.y, 8, 'burial')            // the grave kicks a cloud (#1949)
                    shake = { t0: performance.now(), mag: 3 }                    // ART.md bar 5: the thud you feel
                    audioController.playSweep(300 / Math.max(1, e.depth || 1), 60, 0.5, 'sawtooth', 0.08)
                    if (e.n > 1) audioController.playTone(520, 0.07, 'square', 0.06, 0.12)   // the chain ladder gets its own high accent
                    if (e.x != null) popups.push({ x: e.x, y: e.y, text: `+${e.pay}`, t0: performance.now() })
                }
                else if (e.type === 'goldPickup') { say('A GUARD LIFTED GOLD'); audioController.playTone(220, 0.06, 'square', 0.05) }
                else if (e.type === 'capture') {
                    say('CAUGHT!'); audioController.playSweep(240, 50, 0.6, 'sawtooth', 0.1)
                    // #2067: a non-final death freezes the shell on its card
                    // (the original stopped the world on its error screen).
                    if (gs.lives > 0 && !gs.end) deathBeat = { why: 'CAUGHT!', lives: gs.lives, t0: performance.now() }
                }
                else if (e.type === 'life') audioController.playSweep(200, 80, 0.4, 'sawtooth', 0.06)
                else if (e.type === 'grab') audioController.playTone(520, 0.04, 'triangle', 0.04)
                else if (e.type === 'fallInto') {
                    bgDirty = true
                    // whose drop was it? the sim stamps the landing cell — match
                    // the live entity so both the runner AND a guard get the
                    // cosmetic slide + impact grit (#1949)
                    const gsrc = screenRef.current === 'attract' && demoG ? demoG : gs
                    const fallen = [gsrc.player, ...gsrc.guards].find((q) => q.alive && q.mode === 'air' && q.x === e.x && q.y === e.y)
                    if (fallen) fallAnim.set(fallen, { y0: e.y - 1, t0: performance.now() })
                    spawnDust(e.x, e.y, 5, 'impact')
                    shake = { t0: performance.now(), mag: 2 }                    // ART.md bar 5: the landing thud
                    say('DOWN THE SHAFT')
                    audioController.playSweep(180, 60, 0.22, 'square', 0.06)
                }
                else if (e.type === 'refillDeath') {
                    // the original flashes the doomed runner before the reset —
                    // paint the last pose at the closing brick while the shell
                    // respawns it (the sim has already moved the body home)
                    doomed = { x: e.x, y: e.y, t0: performance.now() }
                    spawnDust(e.x, e.y, 8, 'burial')
                    if (gs.lives > 0 && !gs.end) deathBeat = { why: 'BURIED!', lives: gs.lives, t0: performance.now() }   // #2067
                }
                else if (e.type === 'pitClimb') audioController.playTone(340, 0.05, 'triangle', 0.05)
                // #11255 gap 2 — the rung tick: the original clicked away as the
                // runner climbed. One dry 700 Hz square per cell (the sim emits
                // per vertical ladder move, ~7/s at held pace); distinct from
                // the pit clamber (340 triangle) and the rope grab (520).
                else if (e.type === 'climb') audioController.playTone(700, 0.03, 'square', 0.045)
                // #11255 gap 4 — the guard's climb-out gets its own beat: a low
                // 175 Hz triangle haul tick (the runner's pit clamber is 340,
                // the rung climb 700 — the heavier body reads lower), plus grit
                // at the lip as it pulls itself up out of the hole.
                else if (e.type === 'climbOut') {
                    audioController.playTone(175, 0.05, 'triangle', 0.05)
                    const gsrc = screenRef.current === 'attract' && demoG ? demoG : gs
                    const gd = gsrc.guards.find((q) => q.id === e.id)
                    if (gd) spawnDust(gd.x, gd.y + 1, 3, 'impact')
                }
                else if (e.type === 'win') audioController.playSweep(400, 1600, 0.9, 'square', 0.09)
                else if (e.type === 'die') audioController.playSweep(300, 40, 1.1, 'sawtooth', 0.1)
            }
        }

        const gameOver = (win, why) => {
            watchingRef.current = false; setWatching(false) // #1637 the vault ends in your hands
            deathBeat = null; ladderFlash = null; shake = null   // #2067 the over screen IS the card on a final death
            setEnd({ win, why, level: levelIdx, score: gs.score })
            if (win) {
                const best = JSON.parse(localStorage.getItem('lode.best') || '{}')
                if (!best.score || gs.score > best.score) localStorage.setItem('lode.best', JSON.stringify({ score: gs.score }))
            }
            overAtRef.current = performance.now()
            setMode('over')
        }

        const startPlay = (idx = 0, opts = {}) => {
            if (!opts.keepWatch) { watchingRef.current = false; setWatching(false) } // #1637 a new run starts in your hands (a vault the solver just cleared keeps the guide)
            const b = buildLevel(idx)
            levelIdx = idx
            gs = makeGame(b.meta, b.grid)
            gs.score = opts.carry || 0
            if (opts.lives) gs.lives = opts.lives
            evLog.length = 0
            held.length = 0
            ghost = null
            // the ghost haunts only the vault it ran: a level-tagged stream
            if (lastRun && lastRun.level === idx) {
                ghost = { g: makeGame(b.meta, b.grid), byTick: byTickOf(lastRun.cmds) }
            }
            bgDirty = true
            animAt.clear()
            popups.length = 0
            dust.length = 0
            doomed = null
            deathBeat = null; ladderFlash = null; shake = null   // #2067
            setMode('play')
            say(b.meta.name)
            audioController.playSweep(220, 440, 0.25, 'square', 0.07)
        }

        // the run that just ended becomes this vault's next ghost
        const finishRun = () => {
            lastRun = { level: levelIdx, cmds: gs.cmds.map((c) => ({ ...c })) }
        }

        const vaultCleared = () => {
            finishRun()
            if (levelIdx + 1 >= LEVELS.length) { gameOver(true, 'CLEARED'); return }
            say('VAULT CLEARED')
            // #1637 keep the guide seated across the carry — lodecheck proves
            // every vault from its fresh start state, and the solver re-plans
            // from live state anyway; only the player's own start hands back.
            startPlay(levelIdx + 1, { carry: gs.score, lives: gs.lives, keepWatch: true })
        }

        const doSim = (cands) => {
            // applyAction pushes its events (dig/jump/swing) BEFORE step()
            // runs — and step() clears g.events at the top of the tick. So
            // the action-stage events must be spliced first or the terrain
            // repaint and the audio for a dig are silently swallowed.
            if (cands) {
                for (const act of cands) {
                    if (applyAction(gs, gs.player, act)) {
                        gs.cmds.push({ tick: gs.tick, act })
                        break
                    }
                }
            }
            handleEvents(gs.events.splice(0))
            if (ghost && !ghost.g.end) {
                const todo = ghost.byTick.get(ghost.g.tick)
                if (todo) for (const c of todo) applyAction(ghost.g, ghost.g.player, c.act)
                ghost.g.events.length = 0
                step(ghost.g)
            }
            step(gs)
            handleEvents(gs.events.splice(0))
            if (gs.end === 'clear') vaultCleared()
            else if (gs.end) { finishRun(); gameOver(false, 'THE VAULT TOOK YOU') }
        }

        // the attract demo is a separate sim: its terrain changes still dirty
        // the cached background, and its dig/refill events get the same
        // cosmetic animation as live play
        const demoEvents = (evts) => {
            for (const e of evts) {
                if (e.type === 'dig' || e.type === 'refill') {
                    bgDirty = true
                    animAt.set(e.y * W + e.x, { kind: e.type, t0: performance.now() })
                    spawnDust(e.x, e.y, e.type === 'dig' ? 4 : 3, e.type === 'dig' ? 'dig' : 'impact')
                } else if (e.type === 'unlock') { bgDirty = true; ladderFlash = { t0: performance.now() } }   // #2067 — the marquee demo flashes its reveal too
                else if (e.type === 'fallInto' && demoG) {
                    // the attract ghost eases into the pit like the live runner (#1949)
                    const dp = demoG.player
                    if (dp.alive && dp.mode === 'air' && dp.x === e.x && dp.y === e.y) fallAnim.set(dp, { y0: e.y - 1, t0: performance.now() })
                    spawnDust(e.x, e.y, 5, 'impact')
                }
                else if (e.type === 'refillDeath' && demoG) doomed = { x: e.x, y: e.y, t0: performance.now() }
                else if (e.type === 'climbOut' && demoG) {
                    // the demo's guard hauls out with the same lip grit — the
                    // fidget/telegraph frames ride frameOf, sound stays live-only
                    const gd = demoG.guards.find((q) => q.id === e.id)
                    if (gd) spawnDust(gd.x, gd.y + 1, 3, 'impact')
                }
            }
            evts.length = 0
        }

        const tickDemo = () => {
            if (!demoG || demoG.end) { buildDemo(demoIdx + (demoG ? 1 : 0)); return }
            const todo = demoBy.get(demoG.tick)
            if (todo) for (const c of todo) applyAction(demoG, demoG.player, c.act)
            demoEvents(demoG.events)
            step(demoG)
            demoEvents(demoG.events)
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play' || gs.end) return
            let act = null
            if (gs.tick % CFG.moveEvery === 0) {
                const cands = []
                if (watchingRef.current) {
                    // #1637 WATCH: seat lodecheck's autopilot — planStep re-plans
                    // from the live state every move, and the solver's route never
                    // digs, so a watched vault is never trashed.
                    const a = planStep(gs)
                    if (a) cands.push(a)
                } else {
                    for (let i = held.length - 1; i >= 0; i--) {
                        const c = held[i]
                        if (c === 'ArrowLeft' || c === 'ArrowRight' || c === 'ArrowUp' || c === 'ArrowDown') cands.push(c)
                    }
                }
                act = cands.length ? cands : null
            }
            doSim(act)
        }

        // ---------------------------------------------------------------- paint ----
        const paintBg = () => {
            bgx.fillStyle = art.wallPattern || (art.wallPattern = bgx.createPattern(art.wall, 'repeat'))   // #4022: dark masonry, not a flat fill
            bgx.fillRect(0, 0, PXW, PXH)
            // a subtle bottom-dark vignette over the hall: the vault deepens
            // toward the floor (paint-only, no sim). Every pixel stays ≤ the
            // navy's sum and the hue stays blue-dominant.
            if (!vignette) {
                vignette = bgx.createLinearGradient(0, 0, 0, PXH)
                vignette.addColorStop(0.5, 'rgba(5, 7, 15, 0)')
                vignette.addColorStop(1, 'rgba(5, 7, 15, 0.55)')
            }
            bgx.fillStyle = vignette
            bgx.fillRect(0, 0, PXW, PXH)
            const src = screenRef.current === 'attract' && demoG ? demoG : gs
            const now = performance.now()
            for (let y = 0; y < H; y++) {
                for (let x = 0; x < W; x++) {
                    const i = y * W + x
                    const t = src.grid[i]
                    let tile = null
                    if (t === SOLID) tile = art.solid
                    else if (t === BRICK) tile = art.bricks[Math.min(3, Math.max(1, y - (src.ground?.[x] ?? y) + 1)) - 1]   // deeper strata paint darker/coarser (#1959)
                    else if (t === ROPE) tile = art.rope
                    else if (t === LADDER) tile = art.ladder
                    else if (t === EMPTY && src.holeAge[i] > 0) tile = art.hole   // a live hole: it will refill
                    if (tile) bgx.drawImage(tile, x * CW, y * CH)
                    const anim = animAt.get(i)
                    if (anim) {
                        const age = now - anim.t0
                        if (age >= ANIM_MS) animAt.delete(i)
                        else {
                            const stage = Math.min(2, Math.floor(age / (ANIM_MS / 3)))
                            const stratum = Math.min(3, Math.max(1, y - (src.ground?.[x] ?? y) + 1))
                            bgx.drawImage((anim.kind === 'dig' ? art.crumble[stratum - 1] : art.rebuild[stratum - 1])[stage], x * CW, y * CH)
                        }
                    }
                }
            }
            bgDirty = false
        }

        // the run cycle belongs to motion, not mode: a body is "running" for a
        // couple of hundred ms after its last cell change. The frame clock is
        // real paint time — a cosmetic, never sim state.
        const frameOf = (set, e, now) => {
            if (e.onLip && e.mode === 'stand') return now % 160 < 80 ? set.climbA : set.climbB   // #2004 lip cling
            // #11255 gap 4 — the sit-it-out is not furniture: a guard trapped
            // in a hole rocks between stand and the grip frame on a slow ~1.1 s
            // clock (the lip cling's 160 ms cycle is 7x faster — this reads as
            // waiting, not working), phase-offset per id so a pair never rocks
            // in unison. In the last 15 ticks of the trap clock it HOLDS the
            // grip frame — the telegraph the climb-out beat answers.
            if (e.isGuard && e.mode === 'stand' && e.trapCount > 0) {
                if (e.trapCount >= CFG.guardTrap - 15) return set.climbA
                const ph = (e.id * 367) % 1100
                return (now + ph) % 1100 < 550 ? set.stand : set.climbA
            }
            if (e.mode === 'hang') return set.hang
            if (e.mode === 'air') return set.fall
            if (e.mode === 'climb') return now % 160 < 80 ? set.climbA : set.climbB
            const rec = movedT.get(e)
            if (rec && now - rec.t < 220) return now % 140 < 70 ? set.runA : set.runB
            return set.stand
        }

        const trackMove = (e, now) => {
            const prev = movedT.get(e)
            if (!prev || prev.x !== e.x || prev.y !== e.y) movedT.set(e, { x: e.x, y: e.y, t: now })
        }

        const drawEnt = (c, set, e, now, alpha = 1, pose = null) => {
            c.save()
            if (alpha < 1) c.globalAlpha = alpha
            // #8197: a pose override paints a named frame over the action
            // frame — the death beat uses it for the die frames (bar 2).
            const img = pose ? set[pose] : frameOf(set, e, now)
            // #2004: a lip-clinging body hangs INTO the pit — sink the sprite
            // so hands grip the lip line and legs paint inside the hole below.
            let dy = e.onLip && e.mode === 'stand' ? Math.round(CH * 0.45) : 0
            // #1949: nobody teleports one cell down — a body that just dropped
            // slides into the pit over a couple of frames. Paint-time only;
            // the sim already put it at the bottom.
            const fa = fallAnim.get(e)
            if (fa) {
                if (e.mode !== 'air') fallAnim.delete(e)
                else {
                    const k = Math.min(1, (now - fa.t0) / 130)
                    dy = Math.max(dy, Math.round((e.y - fa.y0) * CH * k * k))   // ease-in: gravity-ish
                }
            }
            if (e.face === -1) {
                c.translate(e.x * CW + CW, e.y * CH + dy)
                c.scale(-1, 1)
                c.drawImage(img, 0, 0)
            } else {
                c.drawImage(img, e.x * CW, e.y * CH + dy)
            }
            c.restore()
        }

        const paint = () => {
            if (bgDirty || animAt.size) paintBg()
            const now = performance.now()
            // IMPACT SHAKE (ART.md bar 5): the world layer takes the offset
            // and the exposed strip wears the vault's own navy; the death
            // card below paints after the restore — the card does not shake.
            let sx = 0, sy = 0
            if (shake) {
                const age = now - shake.t0
                if (age >= SHAKE_MS) shake = null
                else {
                    const k = shake.mag * (1 - age / SHAKE_MS)
                    const u = SHAKE_SEQ[Math.floor(age / 37) % SHAKE_SEQ.length]
                    sx = Math.round(u[0] * k); sy = Math.round(u[1] * k)
                }
            }
            ctx.clearRect(0, 0, PXW, PXH)
            if (sx || sy) { ctx.fillStyle = '#0a0e24'; ctx.fillRect(0, 0, PXW, PXH) }
            ctx.save()
            ctx.translate(sx, sy)
            ctx.drawImage(bg, 0, 0)
            const live = screenRef.current === 'play'
            const g = screenRef.current === 'attract' && demoG ? demoG : gs
            // FUSE TELL (#1959): a hole whose brick will grow back in under a
            // second blinks its lip amber — the closing grave warns before it
            // closes, so the first-time player learns the fuse instead of
            // walking into it.
            for (let y = 0; y < H; y++) {
                for (let x = 0; x < W; x++) {
                    const rem = CFG.refill - g.holeAge[y * W + x]
                    if (g.holeAge[y * W + x] > 0 && rem > 0 && rem < 15 && g.tick % 4 < 2) {   // <1 s of fuse left (15 Hz)
                        ctx.fillStyle = '#ffb03e'
                        ctx.fillRect(x * CW, y * CH, CW, 2)
                        ctx.fillRect(x * CW, y * CH + 2, 2, 3)
                        ctx.fillRect(x * CW + CW - 2, y * CH + 2, 2, 3)
                    }
                }
            }
            // DIG AFFORDANCE (#1959): at 20px cells the diggable brick below
            // the runner is invisible until tried. Corner-tick the one Down
            // would carve — the diagonal below-fore at the surface, straight
            // below at a pit bottom — a suggestion, never a wall of text.
            const ap = g.player
            if (ap.alive && !g.end && ap.mode === 'stand') {
                const inPit = g.holeAge[ap.y * W + ap.x] > 0
                const tx = inPit ? ap.x : ap.x + ap.face
                const ty = ap.y + 1
                if (tx >= 0 && tx < W && ty < H && g.grid[ty * W + tx] === BRICK && now % 520 < 320) {
                    ctx.fillStyle = 'rgba(255, 210, 62, 0.75)'
                    const px = tx * CW, py = ty * CH
                    for (const [cx, cy, dw, dh] of [[0, 0, 5, 1], [0, 0, 1, 5], [CW - 5, 0, 5, 1], [CW - 1, 0, 1, 5], [0, CH - 1, 5, 1], [0, CH - 5, 1, 5], [CW - 5, CH - 1, 5, 1], [CW - 1, CH - 5, 1, 5]]) {
                        ctx.fillRect(px + cx, py + cy, dw, dh)
                    }
                }
            }
            // PAY POPUP (#1959): the score the machine made famous drifts up
            // out of the fresh grave.
            for (let k = popups.length - 1; k >= 0; k--) {
                const pp = popups[k]
                const age = now - pp.t0
                if (age >= 900) { popups.splice(k, 1); continue }
                const rise = (age / 900) * 14
                ctx.font = 'bold 11px monospace'
                ctx.textAlign = 'center'
                ctx.globalAlpha = 1 - age / 1000
                ctx.fillStyle = '#0a0e24'
                ctx.fillText(pp.text, pp.x * CW + CW / 2 + 1, pp.y * CH + 10 - rise + 1)
                ctx.fillStyle = '#ffd23e'
                ctx.fillText(pp.text, pp.x * CW + CW / 2, pp.y * CH + 10 - rise)
                ctx.globalAlpha = 1
            }
            // DEBRIT (#1949): grit kicked by a dig, an impact or a burial —
            // one or two px, drifting out and up, fading on its own clock.
            for (let k = dust.length - 1; k >= 0; k--) {
                const p = dust[k]
                const age = now - p.t0
                if (age >= p.life) { dust.splice(k, 1); continue }
                ctx.globalAlpha = 1 - age / p.life
                ctx.fillStyle = p.color
                ctx.fillRect(p.x + p.vx * age, p.y + p.vy * age, age % 3 === 0 ? 2 : 1, 1)
                ctx.globalAlpha = 1
            }
            // DOOMED FLASH (#1949): the runner the closing brick caught blinks
            // at the grave for a beat before the respawned body reads.
            if (doomed) {
                if (now - doomed.t0 >= 650) doomed = null
                else if ((now - doomed.t0) % 130 < 75) {
                    ctx.globalAlpha = 0.85
                    drawEnt(ctx, art.runner, { x: doomed.x, y: doomed.y, mode: 'stand', face: 1 }, now, 1, 'dieB')
                    ctx.globalAlpha = 1
                }
            }
            // UNLOCK FLASH (#2067): the hidden exit run the vault just gave
            // back pulses aqua — the moment the original cheered got a face.
            // Paint-only, on the cosmetic clock like the #1949 kit.
            if (ladderFlash) {
                const age = now - ladderFlash.t0
                if (age >= LADDER_FLASH_MS) ladderFlash = null
                else if (g.exitLadder && g.exitLadder.length) {
                    ctx.globalAlpha = age % 200 < 100 ? 0.8 : 0.35
                    ctx.fillStyle = '#4ad7ff'                                   // the runner's own aqua — the vault's hero colour cheers the exit
                    for (const i of g.exitLadder) ctx.fillRect((i % W) * CW, Math.floor(i / W) * CH, CW, CH)
                    ctx.globalAlpha = 1
                }
            }
            // gold rides the dynamic layer (collecting is a state change,
            // never a repaint guess); the nugget keeps the original's blink
            const gold = g.tick % 30 < 18 ? art.gold[0] : art.gold[1]
            for (let y = 0; y < H; y++) {
                for (let x = 0; x < W; x++) {
                    if (g.grid[y * W + x] !== GOLD) continue
                    // #10463: gold that hangs from a line gets its hanging cord —
                    // the nugget tile is bottom-anchored, so a rope one row above
                    // otherwise reads detached from its gold. Paint-only: two
                    // rope-tone pixels from the rope band's underside (the cell
                    // top edge) to the nugget crown (row 12), inside the cell.
                    // No sim, replay-hash or grader-window read changes: grey is
                    // neither warm-yellow (the gold count) nor lit-density-checked.
                    if (y > 0 && g.grid[(y - 1) * W + x] === ROPE) {
                        ctx.fillStyle = '#c9c9d4'
                        ctx.fillRect(x * CW + 9, y * CH, 1, 12)
                        ctx.fillStyle = '#8f8fa6'
                        ctx.fillRect(x * CW + 10, y * CH, 1, 12)
                    }
                    ctx.drawImage(gold, x * CW, y * CH)
                    // ART.md bar 1/5 — the objective is the brightest thing on
                    // the screen: a white-hot glint walks the nugget's D-shadow
                    // facet in BOTH blink phases (white-on-shadow reads in each;
                    // on the bright frame's pale crown it would vanish), so the
                    // gold never sinks into the brick it sits on. Paint-only and
                    // deterministic like the #1949 dust: the step comes from tick
                    // + cell index, no Math.random. White-hot like the old H/G
                    // exception (#5209) — silhouette and every body/shadow tone
                    // untouched, so the warm-yellow window and the replay hash
                    // read exactly as before.
                    const gp = GOLD_GLINT[(x * 5 + y * 3 + (g.tick >> 2)) % GOLD_GLINT.length]
                    ctx.fillStyle = '#fff6c8'
                    ctx.fillRect(x * CW + gp[0], y * CH + gp[1], 1, 1)
                }
            }
            for (const gd of g.guards) {
                if (!gd.alive) continue
                trackMove(gd, now)
                // #1949: the wing guard (#1991 pair) wears the deeper red-orange
                // kit so two hunters read apart at phone scale
                drawEnt(ctx, gd.id % 2 ? art.guard2 : art.guard, gd, now)
            }
            if (live && ghost && ghost.g.player.alive && !ghost.g.end) {
                trackMove(ghost.g.player, now)
                drawEnt(ctx, art.ghost, ghost.g.player, now, 0.45)
            }
            if (g.player.alive && !g.end) {
                trackMove(g.player, now)
                // #8197 bar 2: the death beat paints the crumple, then the flat
                // body, under the card — death animates instead of freezing.
                drawEnt(ctx, art.runner, g.player, now, 1,
                    deathBeat ? (now - deathBeat.t0 < DEATH_BEAT_MS / 2 ? 'dieA' : 'dieB') : null)
            }
            ctx.restore()   // end the world layer — everything above shook, the card does not
            // DEATH CARD (#2067): the frozen scene dips under the vault's navy
            // and the error card states the facts — cause, place, cost. The
            // original's cryptic "CHK! DYK?" footer rides along for period.
            if (deathBeat && screenRef.current === 'play') {
                ctx.fillStyle = 'rgba(10, 14, 36, 0.92)'
                ctx.fillRect(0, 0, PXW, PXH)
                ctx.strokeStyle = 'rgba(255, 210, 62, 0.8)'; ctx.lineWidth = 2
                ctx.strokeRect(14, 14, PXW - 28, PXH - 28)
                ctx.textAlign = 'center'
                ctx.font = 'bold 30px monospace'
                ctx.fillStyle = deathBeat.why === 'BURIED!' ? '#ffb03e' : '#ff5a52'
                ctx.fillText(deathBeat.why, PXW / 2, PXH / 2 - 26)
                ctx.font = 'bold 13px monospace'
                ctx.fillStyle = '#ffd23e'
                ctx.fillText(`VAULT ${levelIdx + 1} · ${gs.meta.name}`, PXW / 2, PXH / 2 + 4)
                ctx.fillStyle = '#e8e0c8'
                ctx.fillText(`LIVES LEFT ${deathBeat.lives}`, PXW / 2, PXH / 2 + 26)
                ctx.font = 'bold 10px monospace'
                ctx.fillStyle = 'rgba(232, 224, 200, 0.55)'
                ctx.fillText('CHK! DYK?', PXW / 2, PXH - 34)
            }
        }

        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 90) return
            lastHud = now
            const h = hudRef.current
            if (h.vault) h.vault.textContent = `VAULT ${levelIdx + 1}/${LEVELS.length} ${gs.meta.name}`
            if (h.gold) h.gold.textContent = `GOLD ${gs.have}/${gs.need}`
            if (h.lives) h.lives.textContent = `LIVES ${gs.lives}`
            if (h.score) h.score.textContent = `SCORE ${gs.score}`
            if (h.exit) h.exit.textContent = gs.unlocked ? 'LADDER UP' : 'HIDDEN LADDER'
            if (h.toastMsg) h.toastMsg.textContent = toastMsg
            if (h.toast) h.toast.style.opacity = toast > 0 ? '1' : '0'
            if (toast > 0 && !pausedRef.current) toast--
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)   // world-second catch-up cap
            last = ts
            if (!pausedRef.current) {
                // #2067 — the death card freezes the CLOCK: frozen wall-time is
                // dropped (acc zeroed), never banked, so the world does not
                // catch-up-dog after the card lifts. No ticks run = no sim and
                // no replay drift; the tick counter simply stands still.
                if (deathBeat && performance.now() - deathBeat.t0 >= DEATH_BEAT_MS) deathBeat = null
                if (deathBeat) acc = 0
                else { acc += ft; while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS } }
            }
            paint()
            syncHud()
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                // #11255 gap 3: vault select follows the shelf — Digit1..N for
                // every vault on it, never a hardcoded three.
                for (let i = 0; i < LEVELS.length; i++) {
                    if (e.code === `Digit${i + 1}`) return startPlay(i)
                }
                startPlay(0); return
            }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 900) return
                if (e.code === 'Enter' || e.code === 'KeyR') { startPlay(levelIdx); return }
                setMode('attract'); return
            }
            if (pausedRef.current) return
            // #1637 WATCH: Y seats lodecheck's autopilot at any vault state
            // (planStep re-plans from live); any driving key takes the runner back.
            if (isWatchKey(e)) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else if (!gs.end) { watchingRef.current = true; setWatching(true); playWatchStart() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code) && !held.includes(e.code)) held.push(e.code)
        }
        const onUp = (e) => {
            const i = held.indexOf(e.code)
            if (i >= 0) held.splice(i, 1)
        }
        const onPointer = (e) => {
            // #2063: a tap on a vault-select pad belongs to that pad (its own
            // click dispatches the Digit key) — never also the tap-anywhere start.
            if (e?.target instanceof Element && e.target.closest('button')) return
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(0); return }
            if (sc === 'over' && performance.now() - overAtRef.current > 900) setMode('attract')
        }
        // #1637 WATCH: a touch on the vault means you want the runner — hand back.
        // (Canvas-level, SmashTV style: the pad's own keydowns already take over,
        // and the WATCH pill stopPropagations its press.)
        const onStagePointer = () => {
            if (screenRef.current === 'play' && watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('pointerdown', onPointer)
        canvas.addEventListener('pointerdown', onStagePointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const s = Math.min(r.width / PXW, r.height / PXH)
            canvas.style.width = `${PXW * s}px`
            canvas.style.height = `${PXH * s}px`
        }
        window.addEventListener('resize', resize)
        resize()
        buildDemo(0)
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__lodeTest = {
                probe: () => ({
                    screen: screenRef.current, level: levelIdx, tick: gs.tick,
                    have: gs.have, need: gs.need, lives: gs.lives, score: gs.score,
                    unlocked: gs.unlocked, end: gs.end,
                    player: { x: gs.player.x, y: gs.player.y, mode: gs.player.mode, alive: gs.player.alive, lip: !!gs.player.onLip },
                    guards: gs.guards.map((gd) => ({ id: gd.id, x: gd.x, y: gd.y, mode: gd.mode, alive: gd.alive, lip: !!gd.onLip })),
                    cellAt: (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? gs.grid[y * W + x] : SOLID),
                    holeAt: (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? gs.holeAge[y * W + x] : 0),
                    exit: { ...gs.exit },
                    cmds: gs.cmds.length,
                    // the attract demo is a separate sim instance — the
                    // harness grades THAT moving, not the idle gs
                    demo: demoG ? { idx: demoIdx, tick: demoG.tick, end: demoG.end, player: { x: demoG.player.x, y: demoG.player.y, mode: demoG.player.mode, lip: !!demoG.player.onLip }, have: demoG.have } : null,
                    ghost: ghost ? { tick: ghost.g.tick, alive: ghost.g.player.alive } : null,
                    // #2067 harness surface: the frozen death card and the
                    // unlock flash, and the marquee chrome geometry (phone).
                    death: deathBeat ? { why: deathBeat.why, lives: deathBeat.lives, msLeft: Math.max(0, Math.round(DEATH_BEAT_MS - (performance.now() - deathBeat.t0))) } : null,
                    flash: !!ladderFlash,
                    chrome: () => {
                        const q = (sel) => {
                            const el = document.querySelector(sel)
                            if (!el) return null
                            const r = el.getBoundingClientRect()
                            return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }
                        }
                        return { vw: window.innerWidth, vh: window.innerHeight, watchPill: q('[data-watch-attract]') }
                    },
                    evLog: evLog.slice(-140),
                }),
                start: startPlay,
                toAttract: () => setMode('attract'), // #2063: the tap loop returns to the marquee between pad taps
                // #2063: harness gate — the marquee's tappable vault pads. Live
                // geometry (CSS px, viewport coords) so lodeplay can tap the REAL
                // centre of each pad with real pointer events.
                vaultPads: () => padRefs.current.slice(0, LEVELS.length).map((el) => {
                    if (!el) return null
                    const r = el.getBoundingClientRect()
                    return {
                        label: el.textContent,
                        w: Math.round(r.width), h: Math.round(r.height),
                        cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2),
                    }
                }),
                hash: () => stateHash(gs),
                // #1637 watchcheck pilot drives these.
                watching: () => watchingRef.current,
                watchSfx: watchSfxLog,
                drive: (n) => {
                    for (let k = 0; k < n && !gs.end; k++) {
                        if (gs.tick % CFG.moveEvery === 0) {
                            const act = planStep(gs)
                            if (act && applyAction(gs, gs.player, act)) gs.cmds.push({ tick: gs.tick, act })
                        }
                        handleEvents(gs.events.splice(0))
                        step(gs)
                        handleEvents(gs.events.splice(0))
                    }
                    if (gs.end === 'clear') vaultCleared()
                    else if (gs.end) { finishRun(); gameOver(false, 'driven to ' + gs.end) }
                },
                // the determinism receipt the issue asked for: re-replay the
                // live stream in the page and compare final state hashes.
                replayCheck: () => {
                    const b = buildLevel(levelIdx)
                    // run the twin to EXACTLY the live tick — and if the
                    // live vault already ended on its last command, one tick
                    // later so the twin gets to fire the same winning step
                    // instead of comparing a cleared vault to an un-cleared
                    // one. Measuring two clocks is not determinism.
                    const tail = gs.cmds.length && gs.cmds[gs.cmds.length - 1].tick >= gs.tick ? 1 : 0
                    const g2 = replay(b.meta, b.grid, gs.cmds.map((c) => ({ ...c })), { maxTicks: gs.tick + tail })
                    const liveHash = stateHash(gs)
                    const replayHash = stateHash(g2)
                    return { liveHash, replayHash, match: liveHash === replayHash, cmds: gs.cmds.length, end: g2.end }
                },
            }
            mountDbg({
                title: 'LODE RUNNER-LITE',
                getState: () => [
                    `vault ${levelIdx + 1}/${LEVELS.length} ${gs.meta.name}  tick ${gs.tick}  end ${gs.end || '-'}`,
                    `gold ${gs.have}/${gs.need}  lives ${gs.lives}  score ${gs.score}  unlocked ${gs.unlocked ? 'YES' : 'no'}`,
                    `runner ${gs.player.x},${gs.player.y} mode=${gs.player.mode}  cmds=${gs.cmds.length}  ghost=${ghost ? ghost.g.tick : '-'}`,
                    gs.guards.map((gd) => `  guard ${gd.id} ${gd.alive ? `${gd.x},${gd.y} ${gd.mode}` : 'BURIED'}`).join('\n'),
                ],
                actions: [
                    {
                        label: 'PROGNOSIS', run: () => {
                            if (gs.end) return `already ${gs.end}`
                            const sim = structuredClone({ ...gs, meta: { ...gs.meta, build: undefined }, events: [] })
                            planRun(sim)
                            return sim.win
                                ? `WINNABLE: a fresh solver drives THIS exact vault from tick ${gs.tick} to the gate at tick ${sim.tick} (gold ${sim.have}/${sim.need})`
                                : `NOT WINNABLE from here: ${sim.end || 'stalled'} at tick ${sim.tick}`
                        },
                    },
                    {
                        label: 'DIG HERE', run: () => {
                            const px = gs.player.x, py = gs.player.y
                            if (gs.holeAge[py * W + px] > 0 && py + 1 < H && gs.grid[(py + 1) * W + px] === BRICK) {
                                gs.grid[(py + 1) * W + px] = EMPTY; gs.holeAge[(py + 1) * W + px] = 1; bgDirty = true
                                animAt.set((py + 1) * W + px, { kind: 'dig', t0: performance.now() })
                                return 'the shaft deepens straight below you — pit-bottom dig (three strata down; it refills in 5s)'
                            }
                            const x = px + 1, y = py + 1
                            if (x < 0 || x >= W || y < 0 || y >= H || gs.grid[y * W + x] !== BRICK) return 'no diagonal brick below-right of the runner (or no pit bottom to deepen)'
                            gs.grid[y * W + x] = EMPTY; gs.holeAge[y * W + x] = 1; bgDirty = true
                            animAt.set(y * W + x, { kind: 'dig', t0: performance.now() })
                            return 'a hole opens diagonally below-right (it refills in 5s)'
                        },
                    },
                    { label: '+1 LIFE', run: () => { gs.lives++; return `lives ${gs.lives} — extra slack the solver is NOT allowed to assume` } },
                ],
            })
        }

        // #1473: production-safe feedback state, every build. Every vault is a
        // hand-authored grid (levels.js) and guard routing is deterministic — the
        // whole engine contains zero Math.random — so there is no per-run seed to
        // report: {tick,score,done,level,gold} only.
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: gs.end != null, level: levelIdx, gold: gs.have }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__lodeTest) delete window.__lodeTest; unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onPointer)
            canvas.removeEventListener('pointerdown', onStagePointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
            bg.width = 0; bg.height = 0
        }
    }, [setMode])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    const play = screen === 'play'
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* #4872 QA art pass: at cabinet scale (≥1200px) GameChrome's
                    woodgrain side rails (z-[45], 124px each) sat ON TOP of this
                    left-packed strip — the vault badge vanished under the left
                    board. The strip is ~400px; centering it keeps every stat
                    clear of both rails at every width. */}
                {/* #5435 art pass: below sm the full strip ran under the docked
                    WATCH pill — at 375px the pill (l251-363) sat on SCORE and
                    HIDDEN LADDER (text-over-text, ART rule 6). House compression
                    (BoulderDash hides TIME/EXIT, SpyHunter hides HEAT): the two
                    advisory readouts drop — score is decorative (the end screen
                    reports it) and the exit flag duplicates on-canvas state (the
                    ladder is visible; unlocking it toasts). The remaining
                    vault/gold/lives center in a pill-width-reserved column
                    (GrindCity's pr…sm:pr-0 shape). #6205 e″ pass: the same
                    collision survives at 640-727px — from sm: up the strip
                    centers on the FULL width and its right edge reaches the
                    docked pill (HIDDEN LADDER cut mid-word, rule 6 text-over-
                    text). So the breakpoint moves sm → md: below 768px the
                    compression applies; at ≥md the centered strip clears the
                    pill with ~20px to spare. */}
                <div className="absolute top-20 left-3 right-3 flex items-center justify-center gap-3 text-white font-mono text-xs max-md:pr-[8rem]">
                    <span ref={setHud('vault')} className="border border-orange-300/60 text-orange-200 px-2 py-0.5 rounded bg-black/40">VAULT 1/{LEVELS.length}</span>
                    <span ref={setHud('gold')} className="text-yellow-300">GOLD 0/5</span>
                    <span ref={setHud('lives')} className="text-red-300/90">LIVES 3</span>
                    <span ref={setHud('score')} className="hidden md:inline text-amber-200">SCORE 0</span>
                    <span ref={setHud('exit')} className="hidden md:inline text-emerald-300/90">HIDDEN LADDER</span>
                </div>
                {/* #5435: top-1/4 drops under the 80-118px HUD band on short
                    viewports (landscape phones: 25% of 375-471px < 118). The
                    max() floor clears it everywhere; tall viewports keep 25%. */}
                {/* #9331 art pass — the toast was the one glow in a room whose
                    Look bar says "no scanlines, no glow, no gradients". It joins
                    the vault plate: flat amber on black, the plate's 1px warm
                    border, same stroke language as the HUD, no halo. */}
                <div ref={setHud('toast')} className="absolute inset-x-0 top-[max(25%,8rem)] flex justify-center transition-opacity duration-500" style={{ opacity: 0 }}>
                    <span ref={setHud('toastMsg')} className="border border-orange-300/60 bg-black text-amber-100 font-mono font-bold text-xl px-3 py-1 rounded" />
                </div>
            </div>

            {screen === 'attract' && (
                <>
                    <div className="absolute inset-x-0 top-0 h-3/5 bg-gradient-to-b from-black/75 via-black/35 to-transparent pointer-events-none" />
                    <div className="absolute inset-x-0 top-16 text-center pointer-events-none">
                        <h1 className="text-4xl font-black" style={{ color: '#ffd23e', textShadow: '3px 0 0 #b06a3f, -3px 0 0 #4ad7ff, 0 10px 24px #000' }}>LODE RUNNER-LITE</h1>
                        <p className="text-white font-mono font-bold mt-6 animate-pulse">{PRESS}</p>
                        <AttractMessage className="text-amber-100/80 mt-2 px-8" messages={MESSAGES} />
                        {/* #12597 gap 3 (ART.md rule 6): the watch hint rode here as
                            a static span STACKED over the cycle — it rides MESSAGES
                            now (attract.js), and the vault caption below the pads is
                            retired: the tappable pads, the press prompt and the
                            '1 · 2 · 3 PICK A VAULT' cycle line already say it. One
                            message at a time, cycling; the pads and the WATCH pill
                            are controls, not copy. */}
                        {/* #2063: phone parity for the keyboard's 1/2/3 vault skip —
                            pads withdraw on menus, so the marquee carries its own
                            tappable select. Each pad dispatches the SAME Digit key
                            the keyboard path consumes; the window tap-to-start skips
                            `button` targets, so a pad tap can never also fire the
                            vault-1 start underneath (Emberwood #965 house pattern).
                            #2067: the row wraps and carries side padding so a 320px
                            phone puts the third pad on a second line instead of off
                            the screen; the ≥44x28 floor holds at every width. */}
                        <div className="mt-6 flex flex-wrap justify-center gap-x-3 gap-y-2 px-4">
                            {LEVELS.map((lv, i) => (
                                <button
                                    key={lv.name}
                                    data-vc={`vault${i + 1}`}
                                    ref={(el) => { padRefs.current[i] = el }}
                                    title={lv.name}
                                    className="pointer-events-auto rounded border border-orange-300/70 bg-orange-500/15 px-4 py-2 text-orange-100 font-mono text-sm font-bold tracking-widest backdrop-blur-sm transition-transform active:scale-95"
                                    onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { code: `Digit${i + 1}`, key: String(i + 1), bubbles: true }))}
                                >VAULT {i + 1}</button>
                            ))}
                        </div>
                    </div>
                </>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${end.win ? 'text-yellow-300' : 'text-red-400'}`}>{end.win ? 'EVERY VAULT CLEANED' : end.why}</h2>
                    <p className="text-lg mb-1">{end.win ? `all ${LEVELS.length} vaults, ghosts all the way down` : `fell in vault ${end.level + 1}`}</p>
                    <p className="text-sm text-amber-200/80 mb-2">score {end.score} &middot; the floor you dug has already grown back &middot; the replay reproduces your run hash-for-hash</p>
                    <p className="text-sm text-amber-100/80 mb-4">R replays this vault with your ghost &middot; any other key returns to the marquee</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {/* #1637 WATCH — the prover runs the proven vault; any input takes over. */}
            {screen === 'play' && watching && <WatchToast className="absolute z-50" />}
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
            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'LODE RUNNER-LITE')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} stickWell /> {/* #13321: the shared stick-well opt-in (#11144) — the phone float-stick zone floors at the thumb's rest anchor, so the run verb has a visible well on a game whose steering is a held direction */}
        </div>
    )
}

export default LodeRunnerLiteGame
