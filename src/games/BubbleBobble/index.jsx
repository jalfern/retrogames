// BUBBLE BOBBLE — the arcade shell. Everything visible is drawn at runtime
// from the pure sim in ./sim.js at 1:1 on a 256x224 canvas: themed caves
// boxed in by thick side walls, one-way platforms (no ladders — the arcade
// has none), shallows, the dragons, and the attract demo is
// planner.js's OWN proven run replayed tick-for-tick through real step().
//
// Layout: 1. painters 2. fixed-timestep loop (250ms catch-up — the heist
// lesson) 3. input (arrows + SPACE = blow; UP = jump;
// 1 = solo, 2 = solo + CPU partner Bob, 3 = two-player keyboard)
// 4. DEV hook + DebugKit 5. React + HUD.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import { fitStage } from '../../utils/fitCanvas'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { CELL, COLS, W, H, FIELD_Y0, FLOOR_ROW, LETTERS, fruitStage } from './levels.js'
import { makeGame, step, stateHash, CFG, SHOP_ITEMS, zap } from './sim.js'
import { plan, decide } from './planner.js'
import { makeSlot, setSlotKind, padFor } from '../../utils/slotSources'
import { slotPad } from '../../utils/onePad'

const SIM_MS = 1000 / 60
// #7140: the attract must read as an attract, not a cabinet mid-run. The full
// proven seed-0 run is ~29.5k ticks (~8 min) and ends on a dead screen at
// level 4 — a stuck-looking loop. Cut it at the clean clear of cave 3 (level 2:
// 4704 ticks, ~78 s, zero deaths, levelPhase 'clear'), so the loop closes on a
// legible clear and restarts. The watch button (#1637) drives the live
// prover via decide(), not this script, so this cut only shapes the attract.
const ATTRACT_LEVEL_CUT = 2
let attract = null
const attractRun = () => { if (!attract) attract = plan(0, { stopAtLevel: ATTRACT_LEVEL_CUT }); return attract }

const Bob = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the prover bubbles the tower
    const watchingRef = useRef(false)
    const modeRef = useRef(1)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('bobubble.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.bobubbleStage = '1'
        canvas.width = W; canvas.height = H
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = makeGame(0, { players: 1 })
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, toast = 0, toastMsg = '', shake = 0, musicT = 0
        const keys = { l: false, r: false, u: false, d: false, fEdge: false }
        const p2keys = { l: false, r: false, u: false, d: false, fEdge: false }
        // #494 seat 2 is a SLOT: cpu (planner Bob), human (keys / pad 2) or a
        // driven model via the contract — every source answers with THE one pad
        // and the sim folds them alike.
        const p2slot = makeSlot('off', {
            padIndex: 2,
            emit: () => { const d = decide(gs, 1); return { left: d.left, right: d.right, up: d.up, down: d.down, a: d.fire } },
        })
        let modelP2 = null
        const padToBob = (pad) => ({ left: !!pad.left, right: !!pad.right, up: !!pad.up, down: !!pad.down, fire: !!pad.a })
        const evLog = []
        const parts = []

        // toasts are gameplay text — never over the attract screen (ART.md rule 6).
        // #9484 bullet 2: the toast row has a voice hierarchy — a live headline
        // (prio 5+: the lightning volley's own readout) holds the row against
        // lesser toasts, same frame or later, so a full-roster volley that
        // empties the cave reads as a volley landing and not as DOOR OPEN!.
        let toastPrio = 0
        const say = (m, p = 1) => {
            if (screenRef.current === 'attract') return
            if (toast > 0 && p < toastPrio) return
            toastMsg = m; toast = 110; toastPrio = p
        }
        const burst = (px, py, n, col) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.4
                parts.push({ x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, col })
            }
        }
        // #7378 bullet 5: impact rings — one expanding stroke per hard hit,
        // the arcade's "the screen felt that" beat between the burst and the shake
        const rings = []
        const ring = (px, py, col) => rings.push({ x: px, y: py, t: 0, col })

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 260) evLog.splice(0, evLog.length - 260)
            // #9456: the lightning volley lands as ONE readout and ONE crackle,
            // never seven toasts in one frame — count the zapKills up front so
            // the LIGHTNING! branch can carry the volley total in its own toast
            const zapN = evts.reduce((n, e) => n + (e.type === 'zapKill' ? 1 : 0), 0)
            let zapRings = 0
            for (const e of evts) {
                if (e.type === 'blow') audioController.playSweep(300, 520, 0.08, 'sine', 0.05)
                else if (e.type === 'trap') { say('TRAPPED!'); audioController.playSweep(620, 300, 0.14, 'sine', 0.07); burst(e.x, e.y, 5, '#cfe8ff'); ring(e.x, e.y, '#bfe0ff') }
                else if (e.type === 'pop') { say(`x${e.chain} +${e.pts}`); audioController.playNoise(0.06, 0.07); audioController.playSweep(400 + e.chain * 90, 1200 + e.chain * 120, 0.16, 'square', 0.08); burst(e.x, e.y, 9, '#9fd8ff'); ring(e.x, e.y, '#dff0ff'); shake = Math.min(2 + e.chain, 7) }
                else if (e.type === 'hatch') { say('HATCHED!'); audioController.playSweep(480, 920, 0.1, 'sine', 0.05); burst(e.x, e.y, 6, '#ffe9a0') }
                else if (e.type === 'babyPop') { say(`BABY +${e.pts}`); audioController.playNoise(0.05, 0.06); audioController.playSweep(720 + e.chain * 70, 1500, 0.14, 'square', 0.07); burst(e.x, e.y, 8, '#ffd9a0'); ring(e.x, e.y, '#fff0c0'); shake = Math.min(2 + e.chain, 6) }
                else if (e.type === 'popFree') audioController.playSweep(500, 700, 0.06, 'sine', 0.04)
                else if (e.type === 'escape') { say('IT ESCAPED!'); audioController.playSweep(320, 180, 0.2, 'sawtooth', 0.06) }
                else if (e.type === 'calm') { say('COOLED OFF'); audioController.playSweep(260, 130, 0.22, 'sine', 0.05); burst(e.x, e.y, 5, '#ffd9a0') }
                else if (e.type === 'fruit') { say(`${e.fruit.toUpperCase()} +${e.pts}`); audioController.playSweep(660 + (e.pts % 300), 1320, 0.18, 'square', 0.07); burst(e.x, e.y, 7, '#ffe08f'); ring(e.x, e.y, '#fff2b0') }
                else if (e.type === 'letter') { say(e.ch); audioController.playTone(880, 0.09, 'square', 0.07) }
                else if (e.type === 'extend') { say('EXTEND! 1UP', 6); audioController.playSweep(440, 1760, 0.5, 'square', 0.09) }
                else if (e.type === 'power') { say('POWER-UP!'); audioController.playSweep(330, 880, 0.3, 'triangle', 0.08) }
                else if (e.type === 'lightning') { say(zapN ? `LIGHTNING! ZAP +${zapN * 100}` : 'LIGHTNING!', 5); audioController.playNoise(0.25, 0.1); audioController.playSweep(2000, 200, 0.35, 'sawtooth', 0.08); shake = 8 }
                // #9456: each zapped enemy pops where it stood — burst on every
                // kill, ring on the first four so a full-roster volley stays
                // readable; the volley's own voice is one sweep below the loop
                else if (e.type === 'zapKill') { burst(e.x, e.y, 5, '#bfe8ff'); if (zapRings < 4) { ring(e.x, e.y, '#dff0ff'); zapRings++ } }
                else if (e.type === 'flame') audioController.playNoise(0.08, 0.05)
                else if (e.type === 'flameKill') { say(`+${e.pts}`); burst(e.x, e.y, 8, '#ff9f3f') }
                else if (e.type === 'snail') say('SPLASH! SNAIL')
                else if (e.type === 'monstaToggle') { if (e.hot) audioController.playSweep(300, 540, 0.09, 'square', 0.045); else audioController.playSweep(540, 300, 0.09, 'square', 0.04) }
                else if (e.type === 'blubbaWarn') { say('HURRY UP!'); audioController.playTone(990, 0.08, 'square', 0.08); audioController.playTone(990, 0.08, 'square', 0.06, 0.1) }
                else if (e.type === 'blubba') { say('BARON VON BLUBBA!', 6); audioController.playSweep(160, 90, 0.5, 'sawtooth', 0.09); shake = 6 }
                else if (e.type === 'blubbaHeat') audioController.playSweep(240, 660, 0.35, 'sawtooth', 0.045)
                else if (e.type === 'bossHit') { audioController.playNoise(0.08, 0.07); burst(e.x, e.y, 8, '#e08fff') }
                else if (e.type === 'bossKill') { say('BOSS DOWN +' + e.pts, 6); audioController.playSweep(220, 1400, 0.5, 'square', 0.1); shake = 10 }
                else if (e.type === 'doorOpen') { say('DOOR OPEN!'); audioController.playSweep(520, 1040, 0.3, 'triangle', 0.07) }
                else if (e.type === 'levelClear') { say(`LEVEL ${e.level} CLEAR`, 6); audioController.playSweep(330, 990, 0.4, 'square', 0.08) }
                else if (e.type === 'level') say(`LEVEL ${e.level} — ${gs.lv.theme.name}`, 6)
                else if (e.type === 'death') { say('OOPS!', 6); audioController.playDeath(); shake = 8; const dp = gs.players.find((p) => p.deadT > 0); if (dp) { burst(dp.x, dp.y, 12, '#ffd0d0'); ring(dp.x, dp.y, '#ffffff') } }
                else if (e.type === '1up') { say('1UP!', 6); audioController.playSweep(440, 1760, 0.5, 'square', 0.08) }
                else if (e.type === 'win') { say('YOU RESCUED EVERYONE!', 6); audioController.playSweep(220, 1760, 0.9, 'square', 0.1); shake = 10 }
                // the shop (#7378 bullet 1)
                else if (e.type === 'shop') { say('ITEM SHOP'); audioController.playSweep(392, 784, 0.25, 'triangle', 0.07) }
                else if (e.type === 'coinsEarn') audioController.playTone(1320, 0.06, 'square', 0.045)
                else if (e.type === 'shopBuy') { say(`${e.item.toUpperCase()} — NEXT CAVE`); audioController.playSweep(523, 1046, 0.22, 'square', 0.08) }
                else if (e.type === 'shopDeny') { say('NO!'); audioController.playSweep(180, 110, 0.18, 'sawtooth', 0.06) }
                else if (e.type === 'shieldBreak') { say('SHIELD DOWN'); audioController.playNoise(0.1, 0.08); audioController.playSweep(900, 280, 0.25, 'triangle', 0.08); shake = 5 }
            }
            if (zapN) {
                // one descending crackle under the whole volley; the toast
                // already rode the LIGHTNING! branch when the flash is in the
                // same batch (it always is — sim.js pushes them together)
                audioController.playSweep(1600, 180, 0.28, 'sawtooth', 0.07)
                if (!evts.some((e) => e.type === 'lightning')) say(`ZAP +${zapN * 100}`, 5)
            }
        }

        const finish = (win) => {
            const sc = gs.score
            if (win) localStorage.setItem('bobubble.board', JSON.stringify([...board(), { score: sc, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            setMode('over')
        }

        const doSim = (inputs) => {
            step(gs, inputs)
            handleEvents(gs.events.splice(0))
            if (gs.end) finish(gs.end === 'win')
        }

        const tickDemo = () => {
            const run = attractRun()
            if (demoAt >= run.script.length) { gs = makeGame(0, { players: 1 }); demoAt = 0; return }
            doSim([run.script[demoAt++]])
            if (gs.end) { gs = makeGame(0, { players: 1 }); demoAt = 0 }
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            // #1637 WATCH: the graph-riding prover works seat 1 — the same decide()
            // bobcheck grades, reading the live tower every tick. Friends keep their seats.
            const inputs = [watchingRef.current ? decide(gs, 0) : { left: keys.l, right: keys.r, up: keys.u, down: keys.d, fire: keys.fEdge }]
            if (gs.players.length > 1) {
                let pad = null
                if (modelP2) pad = modelP2
                else if (p2slot.kind === 'cpu') pad = padFor(p2slot, { method: 'dpad', tick: gs.tick })
                else {
                    const s = slotPad(2, 'dpad')
                    pad = { left: p2keys.l || s.left, right: p2keys.r || s.right, up: p2keys.u || s.up, down: p2keys.d || s.down, a: p2keys.fEdge || s.a }
                }
                inputs.push(padToBob(pad))
            }
            doSim(inputs)
            keys.fEdge = false
            p2keys.fEdge = false
        }

        // ---------------------------------------------------------------- paint ----
        const text = (s, x, y, size, col, glow) => {
            ctx.font = `bold ${size}px monospace`
            ctx.textAlign = 'center'
            if (glow) { ctx.shadowColor = col; ctx.shadowBlur = glow }
            ctx.fillStyle = col
            ctx.fillText(s, x, y)
            ctx.shadowBlur = 0
        }
        const hash2 = (a, b) => {
            let h = (a * 374761393 + b * 668265263) >>> 0
            h = ((h ^ (h >>> 13)) * 1274126177) >>> 0
            return (h ^ (h >>> 16)) >>> 0
        }
        const shade = (hex, f) => {
            const n = parseInt(hex.slice(1), 16)
            const r = Math.min(255, Math.round(((n >> 16) & 255) * f))
            const g = Math.min(255, Math.round(((n >> 8) & 255) * f))
            const b = Math.min(255, Math.round((n & 255) * f))
            return `rgb(${r},${g},${b})`
        }
        const drawBackdrop = (t) => {
            const sky = ctx.createLinearGradient(0, 0, 0, H)
            sky.addColorStop(0, t.sky[0]); sky.addColorStop(1, t.sky[1])
            ctx.fillStyle = sky
            ctx.fillRect(0, 0, W, H)
            // The field carries rock the way the walls and platforms carry brick:
            // seeded strata seams, grain chips and sparse outcrops in the theme's
            // own plat tones, plus stalactite silhouettes on the ceiling line.
            // Deterministic (hash2, no RNG), visible at a glance but still under
            // the actors (docs/ART.md bar 3: texture, not flat fills).
            // Strata seams: carved rock bands — a dark groove, a lit lower lip and
            // a faint upper highlight, in the walls' own tone. Five bands so the
            // field carries sedimentary mass at a glance (ART.md bar 3), still
            // under the actors and inside the unlit-cave model.
            for (let k = 0; k < 5; k++) {
                const y = FIELD_Y0 + 16 + k * 40 + (hash2(k, 5) % 10)
                for (let x = 8; x < W - 10; x += 5) {
                    const h = hash2(x, 40 + k)
                    if (h % 4 === 0) continue
                    const wSeg = 4 + (h % 4)
                    ctx.fillStyle = 'rgba(0,0,0,0.5)'
                    ctx.fillRect(x, y, wSeg, 2)
                    ctx.globalAlpha = 0.5
                    ctx.fillStyle = t.platDark
                    ctx.fillRect(x, y + 2, wSeg, 1)
                    ctx.globalAlpha = 0.18
                    ctx.fillStyle = t.platLite
                    ctx.fillRect(x, y - 1, wSeg, 1)
                    ctx.globalAlpha = 1
                }
            }
            // Grain: dark chips and lit specks on a coarse seeded grid — chips
            // grow to 2px so the rock reads at play scale, not only up close.
            for (let gx = 10; gx < W - 10; gx += 9) {
                for (let gy = FIELD_Y0 + 4; gy < H - 8; gy += 9) {
                    const h = hash2(gx * 7 + 1, gy * 3 + 2)
                    const x = gx + ((h >> 4) % 6), y = gy + ((h >> 10) % 6)
                    const v = h % 23
                    if (v < 6) {
                        ctx.globalAlpha = 0.4
                        ctx.fillStyle = t.platDark
                        ctx.fillRect(x, y, 2 + ((h >> 6) % 2), 2)
                        ctx.fillRect(x + 1, y + 2, 1, 1 + ((h >> 8) % 2))
                        ctx.globalAlpha = 1
                    } else if (v < 9) {
                        ctx.globalAlpha = 0.2
                        ctx.fillStyle = t.platLite
                        ctx.fillRect(x, y, 1 + ((h >> 6) % 2), 1)
                        ctx.globalAlpha = 1
                    }
                }
            }
            // Sparse outcrops: slightly larger lit-topped rock chips — anchors for
            // the eye that never compete with an actor.
            for (let i = 0; i < 12; i++) {
                const h = hash2(i * 31 + 7, 991)
                const x = 14 + (h % (W - 28)), y = FIELD_Y0 + 12 + ((h >> 8) % (H - FIELD_Y0 - 26))
                const mw = 5 + (h % 3)
                ctx.globalAlpha = 0.5
                ctx.fillStyle = t.platDark
                ctx.fillRect(x, y, mw, 3)
                ctx.fillRect(x + 1, y - 1, mw - 2, 1)
                ctx.globalAlpha = 0.65
                ctx.fillStyle = t.platLite
                ctx.fillRect(x + 1, y - 1, mw - 2, 1)
                ctx.globalAlpha = 1
            }
            ctx.fillStyle = t.platDark
            for (let x = 12; x < W - 14; x += 16) {
                const h = hash2(x, 913)
                if (h % 3 === 0) continue
                const len = 3 + ((h >> 5) % 6)
                ctx.beginPath()
                ctx.moveTo(x, FIELD_Y0)
                ctx.lineTo(x + 5, FIELD_Y0)
                ctx.lineTo(x + 2 + ((h >> 9) % 2), FIELD_Y0 + len)
                ctx.closePath()
                ctx.fill()
            }
            for (let i = 0; i < 26; i++) {
                const hh = hash2(i, 77)
                const x = hh % W, y = FIELD_Y0 + ((hh >> 8) % (H - FIELD_Y0))
                ctx.fillStyle = i + (gs.tick >> 5) % 3 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.045)'
                ctx.fillRect(x, y, 1, 1)
            }
        }
        // Platforms and floor read as rock, not flat strips: mortar courses,
        // staggered joints and sparse grain, in the theme's own three tones
        // (platLite / plat / platDark). Deterministic per platform (no RNG).
        const drawPlatforms = (t) => {
            // Rung-7 pass (#8824): the original's ledges are smooth rounded rock
            // slabs — light top lip, solid body, dark under-lip, round ends. The
            // old mortar + staggered joints + grain read as nailed scaffolding
            // planks (DONKEY KONG country), not Taito's cave. The slab is the one
            // surface every footstep, bubble and chase reads from, so it gets the
            // care (README look page). Geometry is untouched — rows/cols/surf are
            // the sim's; only the paint changes, feet still land on the row top.
            const slab = (x, y, w, h) => {
                const r = Math.min(3, h / 2, w / 2)
                ctx.save()
                ctx.beginPath()
                ctx.moveTo(x + r, y)
                ctx.arcTo(x + w, y, x + w, y + h, r)
                ctx.arcTo(x + w, y + h, x, y + h, r)
                ctx.arcTo(x, y + h, x, y, r)
                ctx.arcTo(x, y, x + w, y, r)
                ctx.closePath()
                ctx.clip()
                // body: a 2-stop gradient so the slab carries volume — rounded
                // rock lit from above, not a flat strip (the look page's one
                // cared-for surface; the flat fill read as a nailed plank)
                const g = ctx.createLinearGradient(0, y, 0, y + h)
                g.addColorStop(0, t.plat)
                g.addColorStop(0.55, t.plat)
                g.addColorStop(1, t.platDark)
                ctx.fillStyle = g
                ctx.fillRect(x, y, w, h)
                // lit top lip — the cave is unlit, so the slab's own lip is the
                // only light a footstep reads from (look page)
                ctx.fillStyle = t.platLite
                ctx.fillRect(x, y, w, 2)
                ctx.fillStyle = 'rgba(255,255,255,0.38)'
                ctx.fillRect(x + r, y, w - 2 * r, 1)
                // 1px dark edge under the lit lip (#12106 item 2): the house rim
                // language — the lip reads as a lifted plane in the dim cave
                // instead of fading into the slab body
                ctx.fillStyle = 'rgba(0,0,0,0.32)'
                ctx.fillRect(x + r, y + 2, w - 2 * r, 1)
                // dark under-lip: the slab's shadowed underside
                ctx.fillStyle = t.platDark
                ctx.fillRect(x, y + h - 2, w, 2)
                ctx.restore()
            }
            for (const p of gs.lv.platforms) {
                const y = FIELD_Y0 + p.row * CELL
                const x = p.c0 * CELL
                const w = (p.c1 - p.c0 + 1) * CELL
                slab(x, y, w, 7)
            }
            // the floor is the same slab language, full width
            slab(0, H - 4, W, 4)
        }
        const drawWalls = (t) => {
            // the cave is boxed in: CARVED strata walls on both sides — soft
            // vertical rock bands, sparse seam ticks, a lit inner rim. The old
            // brick courses + rungs read as ladders / scaffolding (DONKEY KONG
            // country — forbidden by the look page); strata read as carved cave.
            for (const x0 of [0, W - 8]) {
                ctx.fillStyle = t.platDark
                ctx.fillRect(x0, 0, 8, H)
                for (let y = 0; y < H; y += 12) {
                    const h = hash2(x0 + 3, y)
                    // vertical band: a soft lit column inside the dark shell
                    ctx.globalAlpha = 0.35
                    ctx.fillStyle = t.plat
                    ctx.fillRect(x0 + 1 + (h % 3), y + 1, 3, 9)
                    ctx.globalAlpha = 1
                    // sparse horizontal seam tick — strata, not a course
                    if (h % 4 !== 0) {
                        ctx.fillStyle = 'rgba(0,0,0,0.4)'
                        ctx.fillRect(x0 + 1, y + 10, 6, 1)
                    }
                    if (h % 7 === 0) {
                        ctx.globalAlpha = 0.5
                        ctx.fillStyle = t.platLite
                        ctx.fillRect(x0 + 2 + (h % 4), y + 3, 1, 2)
                        ctx.globalAlpha = 1
                    }
                }
                ctx.fillStyle = t.platLite
                ctx.fillRect(x0 === 0 ? 7 : x0, 0, 1, H)
            }
        }

        const drawWater = () => {
            if (!gs.lv.water) return
            const y = H - CELL
            const g = ctx.createLinearGradient(0, y, 0, H)
            g.addColorStop(0, 'rgba(80,160,255,0.55)'); g.addColorStop(1, 'rgba(20,60,160,0.75)')
            ctx.fillStyle = g
            ctx.fillRect(0, y, W, CELL)
            ctx.fillStyle = 'rgba(220,240,255,0.5)'
            for (let x = 0; x < W; x += 8) ctx.fillRect(x, y + 1 + Math.round(Math.sin((gs.tick + x * 2) / 22) * 1.4), 4, 1)
        }
        const drawDoor = () => {
            const d = gs.door
            ctx.fillStyle = '#241a10'
            ctx.fillRect(d.x - 8, d.y - 8, 16, 22)
            ctx.fillStyle = d.open ? (gs.tick >> 3) % 2 === 0 ? '#ffd76b' : '#ffb03f' : '#4a3c2a'
            ctx.fillRect(d.x - 6, d.y - 6, 12, 20)
            if (d.open) { ctx.fillStyle = 'rgba(255,220,120,0.25)'; ctx.beginPath(); ctx.arc(d.x, d.y + 2, 16, 0, Math.PI * 2); ctx.fill() }
        }
        const drawDragon = (p, i) => {
            if (p.deadT > 0) {
                // #7378 bullet 5: the death is an animation, not a fade — the
                // dragon spins, rises and flashes out over the respawn window
                const t = 1 - p.deadT / CFG.respawn
                ctx.save()
                ctx.translate(p.x, p.y - t * 10)
                ctx.rotate(t * 7)
                ctx.globalAlpha = 1 - t
                const dh = i === 0
                ctx.fillStyle = dh ? '#4fd24f' : '#4f9fef'
                ctx.beginPath(); ctx.ellipse(0, 0, 7, 7.6, 0, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.arc(2, -6, 5, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = (1 - t) * 0.4
                ctx.fillStyle = '#ffffff'
                ctx.beginPath(); ctx.arc(0, 0, 8 + t * 8, 0, Math.PI * 2); ctx.fill()
                ctx.restore()
                return
            }
            if (p.invuln > 0 && (gs.tick >> 2) % 2 === 0) return
            const hero = i === 0
            const body = hero ? '#4fd24f' : '#4f9fef'
            const belly = hero ? '#c9f5a8' : '#c8ecff'
            const dark = hero ? '#1e5c22' : '#1e4a78'
            const darkMid = hero ? '#2a7a2f' : '#2c6fb8'
            const crest = hero ? '#b7f79a' : '#a8dcff'
            const stepF = p.moving ? Math.floor(gs.tick / 6) % 2 : 0
            const fly = !p.onGround
            const dir = p.dir
            const hx = p.x + dir * 2
            const hy = p.y - 6
            // dark contour (#4705): inflate each mass 1 px in the body's own
            // darkened hue so the hero lifts off the stage and every actor
            // shares one stroke language (docs/ART.md rubric 1 + 4)
            ctx.fillStyle = dark
            ctx.beginPath(); ctx.ellipse(p.x, p.y, 7.4, 8, 0, 0, Math.PI * 2); ctx.fill()
            ctx.beginPath(); ctx.arc(hx, hy, 5.6, 0, Math.PI * 2); ctx.fill()
            // folded wing rest (grounded): a mid-tone wedge peeking from the back
            // of the body + a feather line. The wedge carries darkMid, not dark:
            // a dark-on-dark wedge vanished into the contour and the wing read
            // as nothing (QA #11966 — the hero's back plane was missing).
            if (!fly) {
                const bTip = p.x - dir * 8.8
                ctx.fillStyle = darkMid
                ctx.beginPath()
                ctx.moveTo(p.x - dir * 4.6, p.y - 5.2)
                ctx.lineTo(bTip, p.y + 0.8)
                ctx.lineTo(p.x - dir * 4.4, p.y + 2.6)
                ctx.closePath(); ctx.fill()
                ctx.strokeStyle = dark
                ctx.lineWidth = 0.9
                ctx.beginPath()
                ctx.moveTo(p.x - dir * 5.6, p.y - 3.2)
                ctx.lineTo(bTip + dir * 0.9, p.y + 0.5)
                ctx.stroke()
            }
            // crest: three spikes on the head, bases hidden under the mass
            ctx.fillStyle = crest
            for (let s = -1; s <= 1; s++) {
                const bx = hx + s * 2.7
                ctx.beginPath()
                ctx.moveTo(bx - 1.5, hy - 3.0)
                ctx.lineTo(bx + 0.2, hy - 7.6)
                ctx.lineTo(bx + 1.7, hy - 3.0)
                ctx.closePath(); ctx.fill()
            }
            ctx.fillStyle = body
            ctx.beginPath(); ctx.ellipse(p.x, p.y, 6.4, 7, 0, 0, Math.PI * 2); ctx.fill()
            // body planes (QA #11966): the mass gets the slabs' own language —
            // a darkMid shadowed underside and a crest top-light — so the hero
            // is a lit body, not a flat sticker on the stage
            ctx.fillStyle = darkMid
            ctx.beginPath(); ctx.ellipse(p.x, p.y + 2.8, 5.9, 4.4, 0, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = crest
            ctx.globalAlpha = 0.45
            ctx.beginPath(); ctx.ellipse(p.x - dir * 1.6, p.y - 3.6, 3.4, 1.8, 0, 0, Math.PI * 2); ctx.fill()
            ctx.globalAlpha = 1
            // snout: facing-side muzzle extension + power-colored nose tip
            const snoutStart = hx + dir * 2.6
            const snoutEnd = hx + dir * 7.4
            const sRx = Math.min(snoutStart, snoutEnd) - 0.6
            const sRw = Math.abs(snoutEnd - snoutStart) + 1.2
            ctx.fillStyle = dark
            ctx.fillRect(sRx, hy + 0.4 - 0.7, sRw, 2.6 + 1.4)
            ctx.fillStyle = body
            ctx.fillRect(sRx + 0.6, hy + 0.4, sRw - 1.2, 2.6)
            ctx.fillStyle = belly
            ctx.beginPath(); ctx.ellipse(p.x + dir * 1.5, p.y + 1.6, 3.6, 4, 0, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = body
            ctx.beginPath(); ctx.arc(hx, hy, 4.6, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = p.power === 'red' ? '#ff5d2f' : '#ffd23f'
            if (dir > 0) ctx.fillRect(snoutEnd - 2.2, hy + 0.5, 2.6, 2.2)
            else ctx.fillRect(snoutEnd - 0.4, hy + 0.5, 2.6, 2.2)
            ctx.fillStyle = '#ffffff'
            ctx.fillRect(hx - 1, hy - 2.4, 2, 2.4)
            ctx.fillStyle = '#0b0b1c'
            ctx.fillRect(hx + (dir > 0 ? 0.4 : -1.6), hy - 2.0, 1.4, 1.6)
            ctx.fillStyle = body
            if (fly) {
                // airborne: the flap reads as crest-light wings beating off the
                // contour, two ticks apart
                ctx.fillStyle = crest
                ctx.fillRect(p.x - 7, p.y - 3 - ((gs.tick >> 2) % 2), 3, 4)
                ctx.fillRect(p.x + 4, p.y - 3 - ((gs.tick >> 2) % 2), 3, 4)
            } else {
                // grounded feet in the contour hue: body-hue feet vanished into
                // the body mass they stood on (QA #11966)
                ctx.fillStyle = dark
                ctx.fillRect(p.x - 6, p.y + (stepF === 0 ? 5 : 6), 3, 2)
                ctx.fillRect(p.x + 3, p.y + (stepF === 0 ? 6 : 5), 3, 2)
            }
            if (p.power && p.power !== 'red') {
                ctx.fillStyle = { cyan: '#7fe8ff', green: '#9fff7f', pink: '#ffb0e0' }[p.power] || '#fff'
                ctx.globalAlpha = 0.35 + 0.2 * Math.sin(gs.tick / 6)
                ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = 1
            }
        }
        const drawBubble = (b) => {
            const rgb = b.kind === 'water' ? '120,190,255' : '170,225,255'
            const g = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, 1, b.x, b.y, b.r)
            g.addColorStop(0, `rgba(255,255,255,0.85)`)
            g.addColorStop(0.35, `rgba(${rgb},0.55)`)
            g.addColorStop(1, `rgba(${rgb},0.16)`)
            ctx.fillStyle = g
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill()
            ctx.strokeStyle = `rgba(${rgb},0.8)`
            ctx.lineWidth = 1
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke()
            if (b.letter) {
                ctx.fillStyle = '#fff2b0'
                ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center'
                ctx.fillText(b.letter, b.x, b.y + b.r - 2)
            }
        }
        const drawEnemy = (e) => {
            if (e.state === 'trap') return
            if (e.baby) {
                // The baby (#9484): the species' own body at 62% — the hop
                // ride is the sim's (e.y bounces), the frame only scales.
                // The hatch grace flashes (#9484): the window where the baby
                // is not yet deadly is VISIBLE, never hidden.
                ctx.save()
                if (e.grace > 0 && (gs.tick >> 2) % 2 === 1) ctx.globalAlpha = 0.35
                ctx.translate(e.x, e.y)
                ctx.scale(0.62, 0.62)
                ctx.translate(-e.x, -e.y)
                drawEnemyBody(e)
                ctx.restore()
                return
            }
            drawEnemyBody(e)
        }
        const drawEnemyBody = (e) => {
            const blinkA = e.angry && (gs.tick >> 2) % 2 === 0
            if (e.state === 'trap') return
            if (e.kind === 'boss') {
                ctx.fillStyle = '#3a1f56'
                ctx.beginPath(); ctx.ellipse(e.x, e.y, 16, 14, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = blinkA ? '#ff7fd0' : '#8f4fc8'
                ctx.beginPath(); ctx.ellipse(e.x, e.y, 15, 13, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#5f2f90'
                ctx.beginPath(); ctx.ellipse(e.x, e.y + 4, 10, 7, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#ffd23f'
                ctx.fillRect(e.x - 8, e.y - 16, 4, 5); ctx.fillRect(e.x - 1, e.y - 18, 4, 7); ctx.fillRect(e.x + 6, e.y - 16, 4, 5)
                ctx.fillStyle = '#fff'
                ctx.beginPath(); ctx.arc(e.x - 5, e.y - 4, 3.4, 0, Math.PI * 2); ctx.arc(e.x + 5, e.y - 4, 3.4, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#0b0b1c'
                ctx.fillRect(e.x - 5.6 + (gs.players[0].x > e.x ? 1.4 : -0.6), e.y - 5, 1.8, 2)
                ctx.fillRect(e.x + 4.4 + (gs.players[0].x > e.x ? 1.4 : -0.6), e.y - 5, 1.8, 2)
                ctx.fillStyle = '#ffd7e8'
                ctx.fillRect(e.x - 6, e.y + 5, 12, 2)
                return
            }
            if (e.snail) {
                // #8737: the angry read was missing here — every other kind
                // flashes a lighter body tone while angry (blinkA), the snail
                // drew the same green head calm or hot, so a freed snail was
                // indistinguishable from a calm one. Head + antenna now flash
                // the hotter tone and a small anger spark rides above the
                // shell, so the freed snail reads dangerous at a glance.
                const headC = blinkA ? '#eaffb0' : '#8fe07f'
                ctx.fillStyle = '#5a4a1e'
                ctx.beginPath(); ctx.arc(e.x, e.y, 8, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = blinkA ? '#f2dfa0' : '#e0c878'
                ctx.beginPath(); ctx.arc(e.x, e.y, 7, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#a8842f'
                ctx.beginPath(); ctx.arc(e.x + 1, e.y, 4, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = headC
                ctx.fillRect(e.x + e.dir * 6 - 2, e.y + 2, 4, 4)
                ctx.fillStyle = '#0b0b1c'
                ctx.fillRect(e.x + e.dir * 6, e.y + 3, 1.4, 1.4)
                ctx.strokeStyle = headC; ctx.beginPath(); ctx.moveTo(e.x + e.dir * 6, e.y + 1); ctx.lineTo(e.x + e.dir * 8, e.y - 3); ctx.stroke()
                if (e.angry) {
                    ctx.fillStyle = '#ff6f4f'
                    ctx.globalAlpha = 0.55 + 0.45 * ((gs.tick >> 3) % 2)
                    ctx.fillRect(e.x - 1, e.y - 16, 2, 4)
                    ctx.fillRect(e.x - 1, e.y - 10.5, 2, 1.6)
                    ctx.globalAlpha = 1
                }
                return
            }
            if (e.kind === 'pulppul') {
                ctx.fillStyle = '#9c3f72'
                ctx.beginPath(); ctx.arc(e.x, e.y, 7, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = blinkA ? '#ffd0e8' : '#ff8fc8'
                ctx.beginPath(); ctx.arc(e.x, e.y, 6, 0, Math.PI * 2); ctx.fill()
                // body planes (QA #12106): shadowed underside + top-light — the
                // hero's body language, so the blob sits on the slab, not on it
                ctx.fillStyle = shade('#ff8fc8', 0.58)
                ctx.beginPath(); ctx.ellipse(e.x, e.y + 2.6, 4.6, 2.9, 0, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = 0.45
                ctx.fillStyle = '#ffd0e8'
                ctx.beginPath(); ctx.ellipse(e.x - 1.4, e.y - 2.8, 3.2, 1.9, 0, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = 1
                ctx.fillStyle = 'rgba(255,255,255,0.7)'
                const wf = Math.sin(gs.tick / 4) * 2
                ctx.beginPath(); ctx.ellipse(e.x - 7, e.y - 2 + wf * 0.4, 4, 2.4, -0.5, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.ellipse(e.x + 7, e.y - 2 + wf * 0.4, 4, 2.4, 0.5, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#fff'
                ctx.beginPath(); ctx.arc(e.x - 2, e.y - 1, 1.8, 0, Math.PI * 2); ctx.arc(e.x + 2, e.y - 1, 1.8, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#0b0b1c'
                ctx.fillRect(e.x - 2.4, e.y - 1.6, 1.2, 1.4); ctx.fillRect(e.x + 1.4, e.y - 1.6, 1.2, 1.4)
                return
            }
            if (e.kind === 'tongling') {
                ctx.fillStyle = '#1d3f6e'
                ctx.beginPath(); ctx.ellipse(e.x, e.y, 9, 6.6, 0, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.arc(e.x + e.dir * 7, e.y - 2, 5, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = blinkA ? '#8fc8ff' : '#3f7fd0'
                ctx.beginPath(); ctx.ellipse(e.x, e.y, 8, 5.6, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = blinkA ? '#8fc8ff' : '#3f7fd0'
                ctx.beginPath(); ctx.arc(e.x + e.dir * 7, e.y - 2, 4, 0, 0, Math.PI * 2); ctx.fill()
                // body planes (QA #12106): shadowed underside + top-light
                ctx.fillStyle = shade('#3f7fd0', 0.6)
                ctx.beginPath(); ctx.ellipse(e.x, e.y + 2.2, 6.4, 3, 0, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = 0.45
                ctx.fillStyle = '#8fc8ff'
                ctx.beginPath(); ctx.ellipse(e.x - e.dir * 1.6, e.y - 2.6, 4, 2, 0, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = 1
                ctx.fillStyle = '#dfe8ff'
                ctx.fillRect(e.x + e.dir * 9 - 1, e.y - 2, 3, 1.6)
                ctx.fillStyle = '#fff'
                ctx.beginPath(); ctx.arc(e.x + e.dir * 6, e.y - 3.4, 1.8, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#0b0b1c'
                ctx.fillRect(e.x + e.dir * 6 + e.dir * 0.4, e.y - 4, 1.2, 1.4)
                const wf2 = Math.floor(gs.tick / 5) % 2
                ctx.fillStyle = '#2a5aa0'
                ctx.fillRect(e.x - 5, e.y + (wf2 ? 4 : 5), 2.6, 2)
                ctx.fillRect(e.x + 3, e.y + (wf2 ? 5 : 4), 2.6, 2)
                return
            }
            if (e.kind === 'zenchan') {
                // the round-1 wind-up toy: big round head, huge eyes, stubby
                // body, waddling feet, and a key that keeps winding on the side
                const stepF = Math.floor(gs.tick / 6 + e.id) % 2
                const bobY = Math.sin(gs.tick / 6 + e.id) * 0.6
                ctx.fillStyle = '#7a4520'
                ctx.beginPath(); ctx.ellipse(e.x, e.y + 3 + bobY * 0.4, 5.6, 4.4, 0, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.arc(e.x, e.y - 3.4 + bobY, 6.4, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = blinkA ? '#ffc870' : '#e0954c'
                ctx.beginPath(); ctx.ellipse(e.x, e.y + 3 + bobY * 0.4, 4.6, 3.4, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = blinkA ? '#ffe3a0' : '#f2cd7a'
                ctx.beginPath(); ctx.arc(e.x, e.y - 3.4 + bobY, 5.4, 0, Math.PI * 2); ctx.fill()
                // body planes (QA #12106): shadow under the stubby body, top-light
                // on the head — the hero's planes, in the toy's own tan palette
                ctx.fillStyle = shade(blinkA ? '#f2cd7a' : '#e0954c', 0.62)
                ctx.beginPath(); ctx.ellipse(e.x, e.y + 4 + bobY * 0.4, 4, 2.4, 0, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = 0.45
                ctx.fillStyle = '#ffe3a0'
                ctx.beginPath(); ctx.ellipse(e.x - e.dir * 1.2, e.y - 5.2 + bobY, 3.2, 1.9, 0, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = 1
                ctx.fillStyle = '#fff'
                ctx.beginPath(); ctx.arc(e.x - 2.2, e.y - 4 + bobY, 2.4, 0, Math.PI * 2); ctx.arc(e.x + 2.2, e.y - 4 + bobY, 2.4, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#0b0b1c'
                ctx.fillRect(e.x - 2.6 + (e.dir > 0 ? 0.8 : -0.4), e.y - 4.6 + bobY, 1.3, 1.6)
                ctx.fillRect(e.x + 1.4 + (e.dir > 0 ? 0.8 : -0.4), e.y - 4.6 + bobY, 1.3, 1.6)
                ctx.fillStyle = '#6b4a22'
                ctx.fillRect(e.x - 4 + (stepF ? 0.9 : 0), e.y + 6.4 - (stepF ? 0.9 : 0), 2.4, 1.8)
                ctx.fillRect(e.x + 1.6 - (stepF ? 0.9 : 0), e.y + 6.4 - (stepF ? 0 : 0.9), 2.4, 1.8)
                const kx = e.x - e.dir * 5.6, ky = e.y + 2.2 + bobY * 0.4
                const tw = Math.abs(Math.cos(gs.tick / 4 + e.id)) * 2.6 + 0.4
                ctx.fillStyle = '#e8c85f'
                ctx.fillRect(kx - 0.6, ky - 1.3, 1.2, 2.6)
                ctx.fillRect(kx - tw, ky - 0.6, tw * 2, 1.2)
                return
            }
            if (e.kind === 'monsta') {
                // the switcher (#7605): green wanders its floor, red closes on
                // the player. The flip reads at a glance — body colour, wide
                // locked eyes and brows when hot, half-lidded when cold — and
                // the toggle tick flashes a fading ring so the change of mind
                // is never silent on screen.
                const hot = e.hot
                const stepF = Math.floor(gs.tick / 6 + e.id) % 2
                const bobY = Math.sin(gs.tick / 6 + e.id) * 0.6
                const dark = hot ? '#6e1f1f' : '#1d5c32'
                const body = blinkA ? (hot ? '#ff8f7f' : '#a8f0b0') : (hot ? '#d04545' : '#3faf5f')
                const belly = blinkA ? '#ffd0c8' : (hot ? '#ff9f8f' : '#8fe07f')
                ctx.fillStyle = dark
                ctx.beginPath()
                ctx.moveTo(e.x - e.dir * 6, e.y + 2 + bobY * 0.4)
                ctx.lineTo(e.x - e.dir * 11, e.y - 2 + bobY * 0.4)
                ctx.lineTo(e.x - e.dir * 6, e.y - 3.4 + bobY * 0.4)
                ctx.closePath(); ctx.fill()
                ctx.fillStyle = dark
                ctx.beginPath(); ctx.ellipse(e.x, e.y + bobY * 0.4, 7.4, 6.6, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = body
                ctx.beginPath(); ctx.ellipse(e.x, e.y + bobY * 0.4, 6.4, 5.6, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = belly
                ctx.beginPath(); ctx.ellipse(e.x, e.y + 2.2 + bobY * 0.4, 4.2, 3, 0, 0, Math.PI * 2); ctx.fill()
                // body planes (QA #12106): shadowed underside + top-light, in
                // whichever body the switcher is wearing right now
                ctx.fillStyle = shade(body, 0.6)
                ctx.beginPath(); ctx.ellipse(e.x, e.y + 2.6 + bobY * 0.4, 5, 2.9, 0, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = 0.45
                ctx.fillStyle = shade(belly, 1.08)
                ctx.beginPath(); ctx.ellipse(e.x - e.dir * 1.4, e.y - 3 + bobY * 0.4, 3.6, 2, 0, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = 1
                ctx.fillStyle = dark
                ctx.fillRect(e.x - 4, e.y - 7.6 + bobY, 1.8, 3.2)
                ctx.fillRect(e.x + 2.2, e.y - 7.6 + bobY, 1.8, 3.2)
                ctx.fillRect(e.x - 4 + (stepF ? 0.9 : 0), e.y + 5.6 - (stepF ? 0.9 : 0), 2.4, 1.8)
                ctx.fillRect(e.x + 1.6 - (stepF ? 0.9 : 0), e.y + 5.6 - (stepF ? 0 : 0.9), 2.4, 1.8)
                ctx.fillStyle = '#fff'
                ctx.beginPath(); ctx.arc(e.x - 2.2, e.y - 2 + bobY, 2.2, 0, Math.PI * 2); ctx.arc(e.x + 2.2, e.y - 2 + bobY, 2.2, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#0b0b1c'
                const look = hot ? e.dir * 0.9 : 0
                ctx.fillRect(e.x - 2.6 + look, e.y - 2.6 + bobY, 1.4, hot ? 1.8 : 1.2)
                ctx.fillRect(e.x + 1.8 + look, e.y - 2.6 + bobY, 1.4, hot ? 1.8 : 1.2)
                if (hot) {
                    ctx.strokeStyle = '#0b0b1c'; ctx.beginPath()
                    ctx.moveTo(e.x - 4.2, e.y - 5.6 + bobY); ctx.lineTo(e.x - 0.8, e.y - 4.2 + bobY)
                    ctx.moveTo(e.x + 4.2, e.y - 5.6 + bobY); ctx.lineTo(e.x + 0.8, e.y - 4.2 + bobY)
                    ctx.stroke()
                } else {
                    ctx.fillStyle = body
                    ctx.fillRect(e.x - 4.6, e.y - 4.6 + bobY, 9.2, 1.8)
                }
                const flashT = gs.levelT - e.hotSince
                if (flashT >= 0 && flashT < 18) {
                    ctx.strokeStyle = `rgba(255,255,255,${(18 - flashT) / 18})`
                    ctx.beginPath(); ctx.arc(e.x, e.y, 11, 0, Math.PI * 2); ctx.stroke()
                }
                return
            }
            if (e.kind === 'gouyu') {
                // the water-fish homage (#8713): the walker the water never
                // slows. Teal body over a gold belly, a tail fin trailing the
                // walk direction, fin feet instead of the waddle — and in a
                // wet cave it is the one enemy that keeps its full patrol.
                const stepF = Math.floor(gs.tick / 6 + e.id) % 2
                const bobY = Math.sin(gs.tick / 6 + e.id) * 0.6
                // #8737 audit: the wet-cave twist has to read without the
                // README. In the shallows the gouyu keeps its full 0.55
                // patrol while every other walker snails to 0.3 — but a
                // still frame only shows "shell-less", not "doesn't slow".
                // The wake shimmer is the honest motion tell: cut streaks
                // trailing past the fin tip and a foam flick kicked up
                // behind the back — the water the snails snag on that this
                // one slices. Draw-only; the law never moves. Streaks ride
                // beyond dx 12 (the fin reaches e.x±12) so the fish's own
                // body never paints over them.
                if (gs.lv.water && e.y + 8 > H - CELL) {
                    const wk = (gs.tick >> 2) % 4
                    ctx.fillStyle = '#e8f8ff'
                    ctx.globalAlpha = 0.85
                    ctx.fillRect(e.x - e.dir * (14 + wk), e.y + 4.6, 4.5, 1.3)
                    ctx.globalAlpha = 0.75
                    ctx.fillRect(e.x - e.dir * (19 + ((wk + 2) % 4)), e.y + 1.6, 3, 1.1)
                    ctx.globalAlpha = 0.8
                    ctx.fillRect(e.x - e.dir * (9 + wk), e.y - 4.4 - (wk % 2), 1.4, 1.4)
                    ctx.globalAlpha = 1
                }
                ctx.fillStyle = '#0e4a44'
                ctx.beginPath()
                ctx.moveTo(e.x - e.dir * 6, e.y + 1 + bobY * 0.4)
                ctx.lineTo(e.x - e.dir * 12, e.y - 3.4 + bobY * 0.4)
                ctx.lineTo(e.x - e.dir * 11.4, e.y + 4.6 + bobY * 0.4)
                ctx.closePath(); ctx.fill()
                ctx.fillStyle = '#0e4a44'
                ctx.beginPath(); ctx.ellipse(e.x, e.y + 2.6 + bobY * 0.4, 7.6, 6, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = blinkA ? '#7fe8d8' : '#2fa89a'
                ctx.beginPath(); ctx.ellipse(e.x, e.y + 2.6 + bobY * 0.4, 6.6, 5, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = blinkA ? '#ffe9a0' : '#e8c85f'
                ctx.beginPath(); ctx.ellipse(e.x, e.y + 4.6 + bobY * 0.4, 4.4, 2.8, 0, 0, Math.PI * 2); ctx.fill()
                // body planes (QA #12106): shadowed underside + top-light —
                // the fish gets the slabs' language too, over its gold belly
                ctx.fillStyle = shade('#2fa89a', 0.58)
                ctx.beginPath(); ctx.ellipse(e.x, e.y + 4.4 + bobY * 0.4, 5, 2.4, 0, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = 0.45
                ctx.fillStyle = '#7fe8d8'
                ctx.beginPath(); ctx.ellipse(e.x - e.dir * 1.4, e.y - 1.2 + bobY, 3.8, 2, 0, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = 1
                ctx.fillStyle = blinkA ? '#7fe8d8' : '#2fa89a'
                ctx.beginPath()
                ctx.moveTo(e.x - 3, e.y - 2 + bobY)
                ctx.lineTo(e.x, e.y - 7.4 + bobY)
                ctx.lineTo(e.x + 3, e.y - 2 + bobY)
                ctx.closePath(); ctx.fill()
                ctx.fillStyle = '#0e4a44'
                ctx.fillRect(e.x - 4.4 + (stepF ? 0.8 : 0), e.y + 6.2 - (stepF ? 0.8 : 0), 3, 1.8)
                ctx.fillRect(e.x + 1.4 - (stepF ? 0 : 0.8), e.y + 6.2 - (stepF ? 0 : 0.8), 3, 1.8)
                ctx.fillStyle = '#fff'
                ctx.beginPath(); ctx.arc(e.x - 2.4, e.y - 1.6 + bobY, 2.3, 0, Math.PI * 2); ctx.arc(e.x + 2.4, e.y - 1.6 + bobY, 2.3, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#0b0b1c'
                ctx.fillRect(e.x - 2.8 + (e.dir > 0 ? 0.8 : -0.4), e.y - 2.2 + bobY, 1.3, 1.6)
                ctx.fillRect(e.x + 1.6 + (e.dir > 0 ? 0.8 : -0.4), e.y - 2.2 + bobY, 1.3, 1.6)
                ctx.strokeStyle = '#0b0b1c'
                ctx.beginPath(); ctx.moveTo(e.x - 1.6, e.y + 2.4 + bobY); ctx.lineTo(e.x + 1.6, e.y + 2.4 + bobY); ctx.stroke()
                return
            }
            ctx.fillStyle = '#165c32'
            ctx.beginPath(); ctx.ellipse(e.x, e.y, 8, 7, 0, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = blinkA ? '#8fe07f' : '#3faf5f'
            ctx.beginPath(); ctx.ellipse(e.x, e.y, 7, 6, 0, 0, Math.PI * 2); ctx.fill()
            // body planes (QA #12106): shadowed underside + top-light
            ctx.fillStyle = shade('#3faf5f', 0.58)
            ctx.beginPath(); ctx.ellipse(e.x, e.y + 2.6, 5.4, 3, 0, 0, Math.PI * 2); ctx.fill()
            ctx.globalAlpha = 0.45
            ctx.fillStyle = '#8fe07f'
            ctx.beginPath(); ctx.ellipse(e.x - e.dir * 1.4, e.y - 2.8, 3.6, 2, 0, 0, Math.PI * 2); ctx.fill()
            ctx.globalAlpha = 1
            ctx.fillStyle = '#fff'
            ctx.beginPath(); ctx.arc(e.x - 2.6, e.y - 1.4, 2.4, 0, Math.PI * 2); ctx.arc(e.x + 2.6, e.y - 1.4, 2.4, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = '#0b0b1c'
            ctx.fillRect(e.x - 3 + (e.dir > 0 ? 1 : -0.2), e.y - 2, 1.4, 1.6)
            ctx.fillRect(e.x + 2 + (e.dir > 0 ? 1 : -0.2), e.y - 2, 1.4, 1.6)
            ctx.fillStyle = '#2c7d41'
            ctx.beginPath(); ctx.moveTo(e.x - 5, e.y - 5); ctx.lineTo(e.x - 2, e.y - 8); ctx.lineTo(e.x, e.y - 5); ctx.fill()
            ctx.beginPath(); ctx.moveTo(e.x, e.y - 5); ctx.lineTo(e.x + 2, e.y - 8); ctx.lineTo(e.x + 5, e.y - 5); ctx.fill()
        }
        const drawItem = (it) => {
            const bob = Math.sin((gs.tick + it.id * 13) / 10)
            if (it.life < 90 && (gs.tick >> 2) % 2 === 0) return
            if (it.kind === 'fruit') {
                const cols = ['#ff4f4f', '#ffa03f', '#c06fff', '#ffe04f', '#8fe07f', '#ff9fd0', '#fff0d0', '#d8a060', '#f0f5ff', '#ffb0d8']
                const c = cols[it.fruit % cols.length]
                const fy = it.y + bob * 0.4
                // The decay tell (#7378 bullet 2): the fruit shrinks and
                // darkens as its bonus steps down — stage 0 full size and
                // colour, stage 1 smaller and dimmer, stage 2 smallest and
                // dimmest. The life < 90 blink above is the expiry tell, not
                // the decay tell; a stage-2 fruit that has stopped blinking
                // still reads as half-gone before it vanishes.
                const st = fruitStage(it.life, CFG.fruitLife)
                const k = [1, 0.82, 0.66][st]
                const body = st === 0 ? c : shade(c, st === 1 ? 0.85 : 0.7)
                // contour ring + body + bottom shadow + lip light (flat
                // single-tone discs read as bubbles, not produce)
                ctx.fillStyle = shade(body, 0.5)
                ctx.beginPath(); ctx.arc(it.x, fy, 5.2 * k, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = body
                ctx.beginPath(); ctx.arc(it.x, fy, 4.4 * k, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = shade(body, 0.62)
                ctx.beginPath(); ctx.ellipse(it.x, fy + 2.6 * k, 3.2 * k, 1.8 * k, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = shade(body, 1.35)
                ctx.beginPath(); ctx.ellipse(it.x - 1.4 * k, fy - 1.6 * k, 1.6 * k, 1.2 * k, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#5dff8f'
                ctx.fillRect(it.x - k, fy - 6 * k, 2 * k, 2 * k)
                return
            }
            if (it.kind === 'letter') {
                ctx.fillStyle = '#fff'
                ctx.fillRect(it.x - 5, it.y - 5, 10, 10)
                ctx.fillStyle = '#1a1a4f'
                ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'
                ctx.fillText(it.ch, it.x, it.y + 3.5)
                return
            }
            if (it.kind === 'power') {
                const c = { red: '#ff4f2f', cyan: '#5fd8ff', green: '#7fff5f', pink: '#ff9fd8' }[it.power]
                ctx.fillStyle = c
                ctx.beginPath(); ctx.arc(it.x, it.y + bob * 0.4, 5, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = 'rgba(255,255,255,0.8)'
                ctx.fillRect(it.x - 1, it.y - 3 + bob * 0.4, 2, 2)
                return
            }
            ctx.fillStyle = '#fff23f'
            ctx.beginPath()
            ctx.moveTo(it.x + 2, it.y - 7); ctx.lineTo(it.x - 3, it.y + 1); ctx.lineTo(it.x, it.y + 1); ctx.lineTo(it.x - 2, it.y + 7); ctx.lineTo(it.x + 3, it.y - 1); ctx.lineTo(it.x, it.y - 1)
            ctx.closePath(); ctx.fill()
        }
        // The pressure tell (#7382): the sim owns b.spd — the frame only
        // reads it. heat 0 = the pinned entry speed (cool blue); heat 1 =
        // the ramp cap (the game's own flame tone), speed lines against the
        // heading, wings at double time. A hand-placed Blubba (test rigs)
        // has no spd yet — ?? keeps it cool until the first step sets it.
        const mixHex = (a, b, t) => {
            const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16)
            const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t)
            const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t)
            const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t)
            return `rgb(${r},${g},${bl})`
        }
        const drawBlubba = (b) => {
            const heat = Math.min(1, Math.max(0,
                ((b.spd ?? CFG.blubbaSpd) - CFG.blubbaSpd) / (CFG.blubbaRampCap - CFG.blubbaSpd)))
            if (heat > 0.04) {
                ctx.strokeStyle = `rgba(159,196,255,${(0.2 + 0.5 * heat).toFixed(2)})`
                ctx.lineWidth = 2
                const len = 6 + 10 * heat
                for (const off of [-4, 0, 4]) {
                    ctx.beginPath()
                    ctx.moveTo(b.x - b.dx * 12 - b.dy * off, b.y - b.dy * 12 + b.dx * off)
                    ctx.lineTo(b.x - b.dx * (12 + len) - b.dy * off, b.y - b.dy * (12 + len) + b.dx * off)
                    ctx.stroke()
                }
                ctx.lineWidth = 1
            }
            ctx.fillStyle = '#141f4d'
            ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, Math.PI * 2); ctx.fill()
            const pulse = (gs.tick >> 3) % 2 === 0 ? '#5f8fff' : '#3f5fd0'
            ctx.fillStyle = heat > 0 ? mixHex(pulse, '#ff5d2f', heat) : pulse
            ctx.beginPath(); ctx.arc(b.x, b.y, 9, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = heat > 0.5 ? 'rgba(255,93,47,0.5)' : 'rgba(63,95,208,0.6)'
            const wf = (gs.tick >> (heat >= 0.5 ? 1 : 2)) % 2
            ctx.beginPath(); ctx.ellipse(b.x - 11, b.y - 2 + wf, 5, 3, -0.6, 0, Math.PI * 2); ctx.fill()
            ctx.beginPath(); ctx.ellipse(b.x + 11, b.y - 2 + wf, 5, 3, 0.6, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = '#fff'
            ctx.beginPath(); ctx.arc(b.x - 3, b.y - 2, 2.4, 0, Math.PI * 2); ctx.arc(b.x + 3, b.y - 2, 2.4, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = '#0b0b1c'
            ctx.fillRect(b.x - 3.6, b.y - 2.6, 1.4, 1.6); ctx.fillRect(b.x + 2.2, b.y - 2.6, 1.4, 1.6)
            ctx.fillStyle = heat > 0.5 ? '#3d0b0b' : '#1a1a3f'
            ctx.beginPath(); ctx.arc(b.x, b.y + 3, 3, 0, Math.PI); ctx.fill()
        }

        const draw = () => {
            const t = gs.lv.theme
            ctx.fillStyle = '#050510'
            ctx.fillRect(0, 0, W, H)
            ctx.save()
            if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake -= 0.5 }
            drawBackdrop(t)
            drawDoor()
            drawPlatforms(t)
            drawWater()
            drawWalls(t)
            for (const it of gs.items) drawItem(it)
            for (const e of gs.enemies) drawEnemy(e)
            for (const b of gs.bubbles) drawBubble(b)
            for (const e of gs.enemies) if (e.state === 'trap') {
                const b = gs.bubbles.find((x) => x.trapped === e.id)
                if (b) {
                    ctx.globalAlpha = 0.6
                    const ge = { ...e, x: b.x, y: b.y }
                    drawEnemy(ge)
                    ctx.globalAlpha = 1
                }
            }
            for (const bb of gs.blubbas) drawBlubba(bb)
            for (let i = 0; i < gs.players.length; i++) drawDragon(gs.players[i], i)
            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.vy += 0.04; p.t++
                ctx.fillStyle = p.col
                if (p.t < 22) ctx.fillRect(p.x, p.y, 2, 2)
            }
            while (parts.length && parts[0].t >= 22) parts.shift()
            for (const r of rings) {
                r.t++
                ctx.globalAlpha = Math.max(0, 1 - r.t / 16)
                ctx.strokeStyle = r.col
                ctx.lineWidth = 1.5
                ctx.beginPath(); ctx.arc(r.x, r.y, 3 + r.t * 1.7, 0, Math.PI * 2); ctx.stroke()
            }
            ctx.globalAlpha = 1
            while (rings.length && rings[0].t >= 16) rings.shift()
            ctx.restore()

            ctx.fillStyle = 'rgba(0,0,0,0.14)'
            for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1)

            ctx.fillStyle = 'rgba(0,0,0,0.55)'
            ctx.fillRect(0, 0, W, FIELD_Y0 - 2)
            // the HUD band carries every readout — nothing sits on the play floor
            text(`1UP ${String(gs.score).padStart(6, '0')}`, 42, 8, 8, '#ff5d5d', 3)
            text(`HI ${String(Math.max(gs.score, board()[0]?.score || 0)).padStart(6, '0')}`, W - 42, 8, 8, '#ffd23f', 3)
            // #12106 item 3 — the counter left the left column: the fixed ARCADE
            // pill anchors over that corner, and "N left" there read as one
            // clump with it. The first row's center slot was empty; the counter
            // now sits between 1UP and HI, clear of both corner pills.
            text(`${gs.enemies.length} left`, W / 2, 8, 7, gs.enemies.length ? '#b9cff2' : '#5dff8f', gs.enemies.length ? 0 : 3)
            text(`${gs.lv.theme.name} ${gs.lv.number}`, W / 2, 15, 8, '#d6e6ff', 2)
            for (let i = 0; i < LETTERS.length; i++) {
                ctx.fillStyle = i < gs.letterProg ? '#fff2b0' : 'rgba(255,255,255,0.32)'
                ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center'
                ctx.fillText(LETTERS[i], W - 40 - 17.5 + i * 7, 15)
            }
            // The pips name the dragons that own this run (#9484 scout): in a
            // solo run the whole row is Bob's green — blue pips with no blue
            // dragon on screen read as a second seat. Two seats keep the
            // green/blue echo, which at least names both dragons in play.
            // #12553 — the row left the cave floor: on the floor row beside the
            // actors, a row of green blobs read as enemies or pickups, and the
            // band's own law is "the HUD band carries every readout — nothing
            // sits on the play floor". The row now sits in the band's left
            // column under the 1UP score — the classic lives slot — starting
            // clear of the cave's left wall (x 0..8) and fully inside row 0
            // (y 12 ± 3.4 = 8.6..15.4), where no actor reaches: dragons clamp
            // at y 24, enemies at 28, bubbles at 34.
            for (let i = 0; i < gs.lives; i++) {
                ctx.fillStyle = gs.playersN > 1 && i > 0 ? '#4f9fef' : '#4fd24f'
                ctx.beginPath(); ctx.arc(13 + i * 10, 12, 3.4, 0, Math.PI * 2); ctx.fill()
            }
            // The item shop (#7378 bullet 1): a full-screen panel between
            // caves. The sim owns the countdown and auto-advances — this is
            // a window onto gs, never a second clock.
            if (gs.levelPhase === 'shop') {
                ctx.fillStyle = 'rgba(6,8,22,0.88)'
                ctx.fillRect(0, 0, W, H)
                text('ITEM SHOP', W / 2, 44, 13, '#ffd23f', 4)
                text(`COINS ${gs.coins}`, W / 2, 62, 9, '#9fd8ff', 2)
                if (gs.pendingPower || gs.pendingShield) {
                    const owned = [gs.pendingPower === 'green' ? 'SPEED' : gs.pendingPower === 'red' ? 'FLAME' : null, gs.pendingShield ? 'SHIELD' : null].filter(Boolean).join(' + ')
                    text(`NEXT CAVE: ${owned}`, W / 2, 76, 7, '#5dff8f', 2)
                }
                for (let i = 0; i < SHOP_ITEMS.length; i++) {
                    const it = SHOP_ITEMS[i]
                    const y = 102 + i * 30
                    const sel = i === gs.shopCursor
                    const afford = gs.coins >= it.cost
                    if (sel) text('>', W / 2 - 66, y, 10, '#fff2b0', 3)
                    text(it.label, W / 2, y, 10, sel ? '#fff2b0' : afford ? '#b9cff2' : '#5a6a8c', sel ? 3 : 0)
                    text(`${it.cost}`, W / 2 + 66, y, 9, afford ? '#ffd23f' : '#5a6a8c', 0)
                    text(it.desc, W / 2, y + 12, 6, sel ? '#8fa3c8' : '#46567a', 0)
                }
                text('UP/DOWN SELECT   A BUY', W / 2, H - 36, 7, '#8fa3c8', 0)
                text(`NEXT CAVE IN ${Math.max(0, Math.ceil(gs.phaseT / 60))}`, W / 2, H - 22, 7, '#5a6a8c', 0)
            }

            // #12546 — the toast never shares pixels with the shop card. The
            // card owns the centre column (header, COINS, items, footer), and
            // the clear/shop toasts used to ride the canvas centre at the
            // card's own rows — under the 0.88 scrim they read as a ghost
            // column inside "ITEM SHOP / COINS / …" (README gap 6). The toast
            // now draws AFTER the card, and inside the shop it takes its own
            // band under the footer line, at full strength. Outside the shop
            // it keeps the centre-column spot — and still sits under the
            // attract scrim (ART.md rule 6: gameplay text never over attract).
            if (toast > 0) {
                if (gs.levelPhase === 'shop') text(toastMsg, W / 2, H - 8, 7, '#e9f7ff', 3)
                else text(toastMsg, W / 2, H / 2 - 26, 10, '#e9f7ff', 6)
                toast--
            }

            const sc = screenRef.current
            if (sc === 'attract') {
                // light enough that the live proven-run scene reads at
                // a glance (ART.md bar 6) while the scrim keeps the title
                // and the cycling message separable (#5804): text sits on
                // its own band, never on the scene
                ctx.fillStyle = 'rgba(3,3,12,0.55)'
                ctx.fillRect(0, 0, W, H)
                text('BUBBLE', W / 2, 70, 28, '#7fe8ff', 12)
                text('BOBBLE', W / 2, 96, 28, '#ff9fd8', 12)
                // one message at a time, cycling (ART.md rule 6); the glow
                // separates the line from whatever drifts behind it
                const msg = Math.floor(gs.tick / 120) % 3
                if (msg === 0) text('TRAP • POP • CHAIN — 100 CAVES', W / 2, 118, 8, '#aecbff', 3)
                else if (msg === 1) text('1 SOLO   2 +CPU BOB   3 TWO PLAYERS', W / 2, 118, 8, '#e9f7ff', 3)
                else text('DEMO PLAYS THE PROVEN RUN', W / 2, 118, 7, '#8ea6cf', 2)
                if (Math.floor(gs.tick / 24) % 2 === 0) text('PRESS ANY KEY TO START', W / 2, 140, 9, '#ffd23f', 5)
                const b = board()[0]
                if (b) text(`HI-SCORE ${String(b.score).padStart(6, '0')}`, W / 2, 158, 8, '#5dc8ff', 3)
            }
            if (sc === 'over') {
                ctx.fillStyle = 'rgba(3,3,12,0.72)'
                ctx.fillRect(0, 0, W, H)
                text(gs.end === 'win' ? 'CAVES CLEARED!' : 'GAME OVER', W / 2, 84, 15, gs.end === 'win' ? '#5dff8f' : '#ff5d5d', 10)
                text(`SCORE ${String(gs.score).padStart(6, '0')}`, W / 2, 108, 10, '#ffd23f', 4)
                text(`LEVEL REACHED ${gs.level + 1}`, W / 2, 124, 9, '#a9c0ee', 0)
                if (Math.floor(gs.tick / 24) % 2 === 0) text('PRESS ANY KEY', W / 2, 150, 9, '#e9f7ff', 4)
            }
        }

        // ---------------------------------------------------------------- loop ----
        const RIFF = [0, 0, 7, 7, 5, 5, 3, 1]
        const frame = (now) => {
            raf = requestAnimationFrame(frame)
            const dt = Math.min(now - last, 250)
            last = now
            if (pausedRef.current) return
            if (contractHoldsLoop()) { acc = 0 }
            else { acc += dt; while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS } }
            draw()
            if (screenRef.current === 'play' && gs.levelPhase === 'play' && gs.players.every((p) => p.deadT === 0)) {
                musicT++
                if (musicT % 6 === 0) {
                    const n = RIFF[Math.floor(musicT / 6) % RIFF.length]
                    audioController.playTone(147 * Math.pow(2, n / 12), 0.09, 'square', 0.028)
                    if (musicT % 48 === 0) audioController.playTone(98, 0.3, 'triangle', 0.04)
                }
            } else musicT = 0
            const h = hudRef.current
            if (h.score) h.score.textContent = String(gs.score).padStart(6, '0')
            if (h.lives) h.lives.textContent = String(gs.lives)
            if (h.level) h.level.textContent = `LV ${gs.level + 1}`
            if (h.coins) h.coins.textContent = String(gs.coins)
        }

        // ---------------------------------------------------------------- input ----
        const startPlay = (mode) => {
            modeRef.current = mode
            setSlotKind(p2slot, mode === 2 ? 'cpu' : mode === 3 ? 'human' : 'off')
            const pin = seedFromQuery()
            gs = makeGame(pin != null ? pin >>> 0 : 0, { players: mode === 1 || mode === 2 ? mode : 2 })
            watchingRef.current = false // #1637 a new run starts with the stick in your hand
            setWatching(false)
            setMode('play')
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }
        const onKeyDown = (ev) => {
            if (ev.code === 'ArrowLeft') keys.l = true
            if (ev.code === 'ArrowRight') keys.r = true
            if (ev.code === 'ArrowUp') keys.u = true
            if (ev.code === 'ArrowDown') keys.d = true
            if (ev.code === 'Space' || ev.code === 'KeyB') keys.fEdge = true
            if (ev.code === 'KeyA') p2keys.l = true
            if (ev.code === 'KeyD') p2keys.r = true
            if (ev.code === 'KeyW') p2keys.u = true
            if (ev.code === 'KeyS') p2keys.d = true
            if (ev.code === 'KeyF') p2keys.fEdge = true
            if (ev.code === 'Escape' || ev.code === 'Backquote' || ev.code === 'Slash') { ev.preventDefault(); setPaused((p) => !p) }
            if (screenRef.current === 'attract') {
                startPlay(ev.code === 'Digit2' ? 2 : ev.code === 'Digit3' ? 3 : 1)
                return
            }
            if (screenRef.current === 'over' && performance.now() - overAtRef.current > 900) { startPlay(1); return }
            // #1637 WATCH: Y hands the tower to the prover; any driving key takes it back.
            if (isWatchKey(ev)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(ev)) { watchingRef.current = false; setWatching(false); playWatchStop() }
        }
        const onKeyUp = (ev) => {
            if (ev.code === 'ArrowLeft') keys.l = false
            if (ev.code === 'ArrowRight') keys.r = false
            if (ev.code === 'ArrowUp') keys.u = false
            if (ev.code === 'ArrowDown') keys.d = false
            if (ev.code === 'KeyA') p2keys.l = false
            if (ev.code === 'KeyD') p2keys.r = false
            if (ev.code === 'KeyW') p2keys.u = false
            if (ev.code === 'KeyS') p2keys.d = false
        }
        const onPad = (ev) => {
            const d = ev.detail
            if (!d) return
            keys.l = !!d.left; keys.r = !!d.right; keys.u = !!d.up; keys.d = !!d.down
            if (d.action || d.second) keys.fEdge = true
            if (screenRef.current === 'attract') startPlay(1)
        }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        window.addEventListener('virtualcontrols', onPad)

        // ------------------------------------------------------------- DEV hook ----
        if (import.meta.env.DEV) {
            window.__bobTest = {
                state: () => gs,
                hash: () => stateHash(gs),
                step: (n = 1) => { for (let i = 0; i < n; i++) doSim(gs.players.map(() => ({ left: false, right: false, up: false, down: false, fire: false }))) },
                stepWith: (inputs) => doSim(inputs),
                watching: () => watchingRef.current, // #1637 watchcheck: is the prover bubbling?
                setKeys: (k) => { keys.l = !!k.l; keys.r = !!k.r; keys.u = !!k.u; keys.d = !!k.d; if (k.f) keys.fEdge = true },
                plan: (seed = 0, opts) => plan(seed, opts),
                decide: (i = 0) => decide(gs, i),
                zapNow: () => zap(gs), // #9456 DEV proof: drive the real zap path for the feedback shot
                restart: () => { gs = makeGame(0, { players: modeRef.current === 3 ? 2 : modeRef.current === 2 ? 2 : 1 }) },
                events: () => evLog,
                probe: () => ({
                    tick: gs.tick, screen: screenRef.current, score: gs.score, lives: gs.lives, level: gs.level + 1,
                    enemies: gs.enemies.length, hash: stateHash(gs),
                    player: { x: gs.players[0]?.x, y: gs.players[0]?.y, onGround: gs.players[0]?.onGround, deadT: gs.players[0]?.deadT },
                    door: gs.door, end: gs.end,
                }),
                gameTime: () => gs.tick / 60,
            }
            mountDbg({
                title: 'BUBBLE BOBBLE',
                getState: () => [
                    `lv ${gs.level + 1} ${gs.lv.name} score ${gs.score} lives ${gs.lives} chain ${gs.chain} letters ${gs.letterProg}/6`,
                    `player ${gs.players.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)}${p.power || ''}${p.deadT ? ' DEAD' : ''}`).join(' | ')}`,
                    `bubbles ${gs.bubbles.map((b) => `${b.kind}${b.trapped ? '(trap)' : ''}${b.letter || ''}`).join(',') || 'none'} door ${gs.door.open ? 'OPEN' : 'shut'} blubbas ${gs.blubbas.length} linger ${gs.lingerT}`,
                    gs.enemies.map((e) => `${e.kind} ${e.state}${e.angry ? '!' : ''}${e.snail ? '~' : ''}${e.baby ? 'b' : ''}${e.falling ? 'v' : ''}@${e.x.toFixed(0)},${e.y.toFixed(0)}`).join('\n') || 'no enemies',
                ],
                actions: [
                    { label: 'PROGNOSIS', run: () => { const r = plan(0, { maxTicks: 60000 }); return `pilot on seed 0 reaches level ${r.levelsCleared + 1} (deaths ${r.deaths})` } },
                    { label: 'kill all', run: () => { gs.enemies = []; return `roster cleared (cheat) — door opens next step` } },
                    { label: 'blubba now', run: () => { gs.lingerT = gs.lv.blubbaAt; return 'timer set' } },
                ],
            })
            let prevA = false
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'bubble-bobble',
                players: 2,
                method: 'dpad',
                buttons: ['left', 'right', 'up', 'down', 'a'],
                reset: (seed, players = 1) => {
                    modeRef.current = players > 1 ? 3 : 1
                    setSlotKind(p2slot, 'off')
                    gs = makeGame(seed >>> 0, { players: players > 1 ? 2 : 1 })
                    evLog.length = 0; parts.length = 0; rings.length = 0
                    demoAt = 0; musicT = 0; shake = 0
                    modelP2 = null
                    for (const k of [keys, p2keys]) { k.l = k.r = k.u = k.d = false; k.fEdge = false }
                    prevA = false
                    setMode('play')
                },
                tick: (pad, pads) => {
                    if (gs.end) { gs.tick += 1; return }
                    const fire = !!pad.a && !prevA
                    prevA = !!pad.a
                    const row = [{ left: !!pad.left, right: !!pad.right, up: !!pad.up, down: !!pad.down, fire }]
                    // #494: step([p1, p2]) drives seat 2 too — reset(seed, 2)
                    // seats Bob first; an empty seat ignores its pad.
                    modelP2 = pads && pads.length > 1 && gs.players.length > 1 ? pads[1] : null
                    if (modelP2) row.push(padToBob(modelP2))
                    doSim(row)
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.end,
                    seed: gs.seed, lives: gs.lives, level: gs.level, chain: gs.chain,
                    enemies: gs.enemies.length, door: !!gs.door.open,
                    coins: gs.coins, shop: gs.levelPhase === 'shop',
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
        }

        // #1473 seedpin: all modes are local-sim (dino direction derives from
        // the seed), so the pin replays every mode; reports carry it.
        exposeFeedbackState(() => ({
            tick: gs.tick, score: gs.score, done: gs.end !== null,
            seed: gs.seed, lives: gs.lives, level: gs.level, players: gs.playersN,
        }))

        last = performance.now()
        raf = requestAnimationFrame(frame)
        return () => {
            cancelAnimationFrame(raf)
            unexposeFeedbackState()
            if (canvas.parentNode === wrap) wrap.removeChild(canvas)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('virtualcontrols', onPad)
            if (import.meta.env.DEV) { unmountDbg(); delete window.__bobTest; unexposeGame() }
        }
    }, [setMode])

    // #4368 — the stage fits the viewport, not just the width cap (the #3460
    // doctrine, same shape as Smash TV): the bare max-w chain caps WIDTH only,
    // so short landscape windows spill the canvas past top and bottom and push
    // the SCORE/LEVEL/LIVES strip below the fold. fitStage answers the widest
    // box that fits BOTH axes. Width passes raw (this root has no p-4 band like
    // Asteroids') so portrait phones answer w-full's old number unchanged;
    // height gives 32px — the HUD strip row plus headroom.
    useEffect(() => {
        const fit = () => {
            const wrap = stageRef.current
            const parent = wrap?.parentElement
            if (!parent) return
            const sw = fitStage(parent.clientWidth, parent.clientHeight - 32, 256 / 224, 640)
            if (sw > 0) {
                wrap.style.width = `${sw}px`
                wrap.style.height = `${sw * 224 / 256}px`
            }
        }
        fit()
        window.addEventListener('resize', fit)
        return () => window.removeEventListener('resize', fit)
    }, [])

    useEffect(() => { pausedRef.current = paused }, [paused])

    const entry = GAMES.find((g) => g.label === 'BUBBLE BOBBLE')

    return (
        <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#050510] select-none">
            <div ref={stageRef} className="relative w-full max-w-[640px] aspect-[256/224] shadow-[0_0_40px_rgba(127,232,255,0.28)]" />
            <div className="flex gap-6 mt-2 text-[11px] font-mono tracking-widest text-[#8fa3d8]">
                <span>SCORE <span ref={setHud('score')} className="text-[#ffd23f]">000000</span></span>
                <span>LEVEL <span ref={setHud('level')} className="text-[#e9f7ff]">LV 1</span></span>
                <span>COINS <span ref={setHud('coins')} className="text-[#9fd8ff]">0</span></span>
                <span>LIVES <span ref={setHud('lives')} className="text-[#5dff8f]">3</span></span>
            </div>
            {/* #1637 WATCH — the prover bubbles the tower; any key takes over. */}
            {screen === 'play' && watching && (
                <WatchToast className="absolute z-50" />
            )}
            {/* #1656 — one tap: start+watch */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex flex-col items-center gap-2 pointer-events-none" style={{ bottom: '24%' }}><span className="text-emerald-200/70 font-mono text-[11px] tracking-widest">{WATCH_ATTRACT_HINT}</span><AttractWatchButton /></div>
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

export default Bob
