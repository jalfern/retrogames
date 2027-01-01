// BLOB BATTLE — the cabinet. Rules live in ./sim.js (pure, audited by
// `npm run blobcheck`), the CPU in ./planner.js, the online semantics in
// ./net.js. 368x240 arcade frame: two glossy wells side by side, the VS
// column between them carrying rounds, incoming-attack queues and chain
// counters. Modes: 1P vs CPU (default, phone-playable), local 2P (desktop
// keyboard, P1 arrows / P2 WASD+F), and online 2P over room codes
// (?net=host / ?net=join&room=CODE) — lockstep pads on the shared seed, the
// #531 law: both boxes run the SAME sim and hash-check every 30 ticks.

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import Lobby from '../../components/Lobby'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { useRotateHint } from '../../components/useRotateHint'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, recordLiveTick, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { fitFill } from '../../utils/fitCanvas'
import { createLobby, lobbyRole, relayFromQuery, seatModel } from '../../utils/lobby.js'
import { createLockStep } from '../../utils/lockstep.js'
import { newGame, step, pairCells, fits, ROWS, COLS, GARBAGE, FIXED_DT, POP_FRAMES, DROP_BEAT, LAND_FRAMES, stateHash, idx, winPresentation } from './sim.js'
import { makeCpu, choosePlacement, cycleTier, TIER_ORDER } from './planner.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { CANVAS, PALETTE, ORB_COLORS, orbSprite, championOrb, text, textWidth, stage, wellFrame, centerPanel, seatPlate } from './art.js'
import { SEATS, PAD_DELAY, HASH_EVERY, toWire, assemblePads, hostSeed } from './net.js'

const W = CANVAS.W, H = CANVAS.H
const SIM_MS = FIXED_DT
const CELL = 16
const WELL_Y = 26
const WELL_X0 = 24
const WELL_X1 = W - 24 - COLS * CELL
// #9223 — the centre spine panel: the void column between the well frames,
// inset by the shared chrome slab's 5px reach so its outline lands flush with
// the wells' own outlines (cols 125..242, rows 21..222). Same y and height as
// the well interiors — the three enamel plates read as one cabinet face.
const SPINE_X = WELL_X0 + COLS * CELL + 10
const SPINE_W = WELL_X1 - WELL_X0 - COLS * CELL - 20
// #11560 — the portrait reflow: on a portrait phone the same cabinet stands
// up — two wells stacked on one 240px well axis, the vertical spine HUD
// redistributed into horizontal bands (title + NEXT plates + VS/pips on top,
// a score plate under each well, ROUND/tier/ROOM at the foot). The board's
// native resolution follows the device: 368x240 landscape (untouched, the
// draw sequence stays byte-identical) or 240x528 portrait. The wells keep
// their 96x192 interiors and the sim never sees the difference — this is
// layout only, per ART.md rule 1.
const PW = 240, PH = 528
const P_WELL_X = (PW - COLS * CELL) / 2 // 72 — the stacked well axis, centred
const P_WELL_Y0 = 58, P_WELL_Y1 = 280 // interior tops: top band ends ~53, the
// foot band (ROUND 500 / tag 512) clears the second plate (479..493)
const MESSAGES = [
    'CHAIN POPS SEND GARBAGE',
    'CLEAR WHILE INCOMING TO COUNTER',
    '4+ SAME COLOR CONNECTS',
    'HARD DROP SLAMS THE STACK',
    'FIRST TO 2 ROUNDS WINS',
]
// The attract overlay splits its mode hint into two lines on purpose: one
// long line wrapped mid-phrase across the wells on a 440px viewport (#3843).
const CHAIN_SCALE = [0, 4, 7, 12, 16, 19, 24, 28, 31, 36]
const GO_FRAMES = 180 // 3 s of 3-2-1: both online boxes see the countdown before the board moves
// #12486 — the lock rim flash. Shorter than every beat that can move the
// board (pop 24, land 30, drop 6 -> stationary fall), so the two rimmed
// cells can never shift out from under the flash.
const LOCK_FRAMES = 6

// #4979 — the rung picker's juice + memory. The cycle tick climbs with the rung
// (G4/C5/E5 as you walk EASY->NORMAL->HARD); the pick persists across reloads so
// a phone player who lives on HARD never re-picks. Module scope so the sim
// closure and the attract chip share one source of truth.
const TIER_KEY = 'blobbattle.tier'
const TIER_TICK_HZ = { easy: 392, normal: 523, hard: 659 }
const loadTier = () => {
    try {
        const v = localStorage.getItem(TIER_KEY)
        if (v && TIER_ORDER.includes(v)) return v
    } catch { /* private mode / storage disabled — fall through to the default */ }
    return 'normal'
}
const saveTier = (t) => { try { localStorage.setItem(TIER_KEY, t) } catch { /* memory only */ } }

const BlobBattleGame = () => {
    const stageRef = useRef(null)
    // #11560 — orientation lives in a ref, not state: the canvas backing
    // store swaps between the 368x240 cabinet and the 240x528 stacked board
    // in place (the JSX below is orientation-independent, so no re-render).
    const portraitRef = useRef(typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(orientation: portrait)').matches)
    const [screen, setScreen] = useState('attract')
    // #5010 (#2187 rule): the rotate card's dismiss button is chrome — the
    // centered attract column ("TAP CPU · ARROWS PICK THE OPPONENT") landed on
    // it at phone-portrait and failed the #1099 sweep. Attract copy gets out
    // of the card's way while the hint is published.
    const rotHint = useRotateHint()
    const [paused, setPaused] = useState(false)
    const [netUi, setNetUi] = useState(null)
    const [desync, setDesync] = useState(false)
    const desyncRef = useRef(false)
    const [rivalGone, setRivalGone] = useState(false)
    const rivalGoneRef = useRef(false)
    const screenRef = useRef('attract')
    const [watching, setWatching] = useState(false) // #1637 WATCH: the proven CPU brain stacks your well
    const watchingRef = useRef(false)
    // #4971 — thumb-reachable CPU rung picker. The choice lives in a ref (the
    // sim closure reads it at every start) mirrored to state (the attract chip
    // draws it). Default `normal` = the pre-#4971 phone behaviour. #4979: the
    // pick now persists (loadTier restores it) and every cycle ticks + pops.
    const tierRef = useRef(null)
    if (tierRef.current === null) tierRef.current = loadTier() // lazy: read storage once per mount
    const [tier, setTier] = useState(tierRef.current)
    const [pressed, setPressed] = useState(false) // #4979 — the brief scale-pop on a cycle
    const pressTRef = useRef(0)
    const popChip = () => { setPressed(true); clearTimeout(pressTRef.current); pressTRef.current = setTimeout(() => setPressed(false), 140) }
    const nudgeTier = (dir) => {
        tierRef.current = cycleTier(tierRef.current, dir)
        setTier(tierRef.current)
        saveTier(tierRef.current) // #4979 — the cabinet remembers the last CPU setting
        audioController.playTone(TIER_TICK_HZ[tierRef.current] ?? 523, 0.04, 'square', 0.05) // #4979 — the tick climbs with the rung
        popChip() // #4979 — the tap feels physical
    }
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const setSc = (s) => { screenRef.current = s; setScreen(s) }

        const canvas = document.createElement('canvas')
        canvas.dataset.blobbattleStage = '1'
        // #11560 — the backing store follows the device: landscape keeps the
        // 368x240 cabinet byte-identical, portrait stands the board up at
        // 240x528 (wells stacked, HUD in horizontal bands).
        canvas.width = portraitRef.current ? PW : W
        canvas.height = portraitRef.current ? PH : H
        canvas.className = 'block'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = null, demo = null
        let mode = 'cpu'                      // cpu | local | online
        // #4971: the rung now rides tierRef (component scope, shared with the
        // attract picker chip); cpuTier was the old name inside this closure.
        let mySeat = 0
        let raf = 0, last = 0, acc = 0
        let seedCounter = (Date.now() >>> 0) ^ 0xb0b5
        const keys1 = { left: false, right: false, down: false, rot: false, drop: false, ccw: false }
        const keys2 = { left: false, right: false, down: false, rot: false, drop: false, ccw: false }
        let shake = 0, flash = 0, toast = 0, toastMsg = '', toastCol = PALETTE.gold
        // #4965 — the round-result banner beat ({ winner, t }): a round end has
        // a visual moment now, not just two notes and a pip nudge
        let roundFx = null
        const chainFx = [0, 0]
        // #12486 — per-seat lock rim flash ({ cells, t }), set by the lock
        // event and faded inside paintWell like chainFx
        const lockFx = [null, null]
        const say = (m, col) => { toastMsg = m; toastCol = col || PALETTE.gold; toast = 110 }

        // ------------------------------------------------------------ online ----
        // #840 lockstep battle on the #1039 shared lobby: ?net=host /
        // ?net=join&room=CODE / ?relay=ws(s)://host — the same join flow, code
        // and waiting room every multiplayer game uses.
        const nq = new URLSearchParams(window.location.search)
        const netRole = lobbyRole(window.location.search)
        const relayUrl = relayFromQuery(window.location.search)
        const net = { active: !!netRole, role: netRole, phase: netRole ? 'idle' : 'off', slot: netRole === 'host' ? 0 : 1, code: '', seats: [0, 1].slice(0, netRole ? 1 : 0), joinHref: '' }
        let ws = null
        const makeTransport = (url) => {
            ws = new WebSocket(url)
            return {
                send: (s) => { try { if (ws && ws.readyState === 1) ws.send(s) } catch { /* gone */ } },
                onMessage: (cb) => { ws.onmessage = (ev) => cb(ev.data) },
                onClose: (cb) => { ws.onclose = () => cb() },
                close: () => { try { if (ws) ws.close() } catch { /* gone */ } },
            }
        }
        // mirrors of the two pad streams keyed by tick — lockstep owns the wire
        // law (sample once, D ahead, never resample); these hold EXACTLY the
        // bytes each seat sent, so both boxes apply identical pads per well.
        const padMirror = [new Map(), new Map()]
        const ls = createLockStep({
            delay: PAD_DELAY,
            hashEvery: HASH_EVERY,
            send: (m) => {
                if (m.t === 'pad') padMirror[mySeat].set(m.k, m.p)
                if (net.room) net.room.send(m.t, m)
            },
        })
        let stalledTicks = 0
        let countdown = 0 // 3-2-1 go gate (online only): sim frames still counting
        const pushNetUi = () => setNetUi(net.active ? {
            role: net.role, phase: net.phase, code: net.code, slot: net.slot,
            seats: seatModel(SEATS, net.room ? net.room.slots : [net.slot]),
            joinHref: net.joinHref,
            names: ['HOST', 'CHALLENGER'],
        } : null)

        // rival left (#863): the rival's stream dies mid-match. Freeze the
        // board and offer a Return — never a silent stall. The host learns via
        // the roster delta / the relay's 'gone'; the guest whose HOST left only
        // ever sees the socket close, so the transport close is wired too.
        const rivalLeft = () => {
            if (!net.active || screenRef.current !== 'play' || rivalGoneRef.current) return
            rivalGoneRef.current = true
            setRivalGone(true)
            pausedRef.current = true
            pushNetUi()
        }

        const returnToTitle = () => {
            if (!rivalGoneRef.current) return
            rivalGoneRef.current = false
            setRivalGone(false)
            pausedRef.current = false
            setPaused(false)
            countdown = 0
            gs = null
            if (net.role === 'host') {
                // the room lives on: re-open it so a new challenger can join
                if (net.room) net.room.setPhase('waiting')
            } else {
                // the host took the room with them: drop the net, back to the
                // solo cabinet
                net.active = false
                if (net.room) { try { net.room.reset() } catch { /* gone */ } }
                pushNetUi()
            }
            setSc('attract')
        }

        function buildDemo() {
            demo = newGame(0xa11ce, 2)
            demo._cpu1 = makeCpu(0xa11ce)
            demo._cpu2 = makeCpu(0x51d3)
            lockFx[0] = lockFx[1] = null // a fresh demo never inherits the last rim
        }

        const handleEvents = (s, audible) => {
            while (s.events.length) {
                const e = s.events.shift()
                if (e.t === 'lock') {
                    // #12486 — the lock used to be audio-only: every other
                    // impact has a face (pop ring, slam + shake, top-out flash)
                    // but a pair settling into the stack was heard, never seen.
                    // The rim flash is the landing's face. Recorded even when
                    // silent, so the attract demo shows it too (ART.md rule 6:
                    // the attract shows the game off) — the tone stays gated.
                    lockFx[e.seat] = { cells: e.cells, t: LOCK_FRAMES }
                    if (audible) audioController.playTone(150, 0.03, 'square', 0.05)
                    continue
                }
                if (!audible) continue
                if (e.t === 'rot') audioController.playTone(560, 0.03, 'square', 0.04)
                else if (e.t === 'rotccw') audioController.playTone(500, 0.03, 'square', 0.04) // the other way round reads a step lower
                else if (e.t === 'harddrop') audioController.playNoise(0.05, 0.12)
                else if (e.t === 'pop') {
                    // the original walks the pitch UP per chain step: one rising
                    // note per rung of the ladder, not one flat sweep
                    const semi = CHAIN_SCALE[Math.min(e.chain - 1, CHAIN_SCALE.length - 1)]
                    const f = 240 * Math.pow(2, semi / 12)
                    audioController.playSweep(f, f * 1.22, 0.09, 'square', 0.09)
                    chainFx[e.seat] = 40
                } else if (e.t === 'send') {
                    audioController.playSweep(700, 240, 0.18, 'sawtooth', 0.07)
                } else if (e.t === 'counter') {
                    audioController.playTone(660, 0.06, 'square', 0.08)
                    setTimeout(() => audioController.playTone(880, 0.06, 'square', 0.08), 70)
                    setTimeout(() => audioController.playTone(1320, 0.1, 'square', 0.08), 140)
                    say('COUNTER!', PALETTE.good)
                } else if (e.t === 'garbage') {
                    audioController.playNoise(0.12, 0.22)
                    shake = 10
                } else if (e.t === 'chip') {
                    // the defender's dig: a dry crunch under the pop's rise —
                    // grey coming off the well reads as relief, not impact
                    audioController.playNoise(0.04, 0.1)
                } else if (e.t === 'topout') {
                    audioController.playNoise(0.3, 0.25)
                    flash = 20
                } else if (e.t === 'round') {
                    audioController.playTone(523, 0.09, 'square', 0.09)
                    setTimeout(() => audioController.playTone(784, 0.14, 'square', 0.09), 100)
                    // #4965 — the beat gets a face: name the round's winner
                    roundFx = { winner: e.winner, t: 130 }
                } else if (e.t === 'match') {
                    [0, 4, 7, 12].forEach((semi, i) => setTimeout(() => audioController.playTone(523 * Math.pow(2, semi / 12), 0.16, 'square', 0.1), i * 110))
                } else if (e.t === 'gravity') {
                    // gravity tightened for the next round — a quick, quiet tick
                    // so the mounting pressure is felt, not just read
                    audioController.playTone(1180, 0.03, 'square', 0.05)
                }
            }
        }

        const finish = (s) => {
            if (!s.over) return
            overAtRef.current = performance.now()
            setSc('over')
        }

        const startPlay = (m, seed, tierName) => {
            mode = m
            if (tierName) { tierRef.current = tierName; setTier(tierName) }
            mySeat = net.active ? net.slot : 0
            seedCounter = (seedCounter * 1103515245 + 12345) >>> 0
            // #1473: offline starts honor ?seed=N so a filed report replays the
            // same garbage order. Online matches keep the lobby seed — overriding
            // a live seat would desync (the SSX rule, #1473 batch 1).
            let sd = seed
            if (sd === undefined && m !== 'online') {
                const pin = seedFromQuery()
                if (pin != null) sd = pin >>> 0
            }
            gs = newGame(sd === undefined ? seedCounter : sd >>> 0, m === 'local' ? 2 : 1)
            gs._cpu1 = makeCpu(gs.seed)
            gs._cpu2 = makeCpu(gs.seed ^ 0xbeef, tierRef.current)
            ls.reset()
            padMirror[0].clear(); padMirror[1].clear()
            stalledTicks = 0
            desyncRef.current = false
            setDesync(false)
            // a fresh start must clear the desync freeze, or a re-joined match
            // sits on the board forever (#863 re-join wedge)
            pausedRef.current = false
            setPaused(false)
            countdown = m === 'online' ? GO_FRAMES : 0
            roundFx = null // #4965 — a fresh match never inherits the last banner
            lockFx[0] = lockFx[1] = null // #12486 — nor the last lock rim
            watchingRef.current = false; setWatching(false) // #1637 a new match starts in your hands
            keys1.left = keys1.right = keys1.down = keys1.rot = keys1.drop = keys1.ccw = false
            keys2.left = keys2.right = keys2.down = keys2.rot = keys2.drop = keys2.ccw = false
            setSc('play')
        }

        if (net.active) {
            const lobby = createLobby({
                slug: 'blob-battle',
                cap: SEATS,
                relay: relayUrl,
                makeTransport,
                shareRelay: !!nq.get('relay'),
                onState: (s) => { net.phase = s.phase; net.code = s.code; net.joinHref = s.joinHref; pushNetUi() },
                onRoster: ({ slots }) => { net.seats = slots.slice(); pushNetUi() },
                onJoin: () => pushNetUi(),
                onLeave: () => { rivalLeft(); pushNetUi() },
                onStart: (m) => { startPlay('online', m.seed >>> 0) },
                on: {
                    pad: (m) => {
                        ls.gotPad(m.k | 0, m.p)
                        padMirror[m.s | 0] && padMirror[m.s | 0].set(m.k | 0, m.p)
                    },
                    hs: (m) => {
                        const r = ls.gotHash(m.k | 0, m.h >>> 0)
                        if (r && r.desync !== undefined) { desyncRef.current = true; setDesync(true); pausedRef.current = true }
                    },
                    gone: () => { rivalLeft() },
                },
            })
            net.lobby = lobby
            net.room = lobby.room
            if (net.role === 'host') lobby.open()
            else lobby.join(nq.get('room'))
            pushNetUi()
        }

        const onlineStart = () => {
            if (!net.lobby) return
            net.lobby.start({ seed: hostSeed() })
        }

        // re-join (#863): a desync froze the match; the host re-rolls the seed
        // and re-kicks the pair. Both boxes restart clean on the fresh seed —
        // the guest rides the existing 'go' handler — so a frozen online match
        // no longer means "refresh to replay".
        const rejoin = () => {
            if (!net.room || net.role !== 'host') return
            const seed = hostSeed()
            net.room.send('go', { seed })
            net.phase = 'racing'
            pushNetUi()
            startPlay('online', seed)
        }

        // per-tick pads for both wells, whatever the mode
        const livePads = () => {
            if (mode === 'online') {
                const k = gs.tick
                ls.pumpTo(k + PAD_DELAY, () => toWire(mySeat === 0 ? keys1 : keys2))
                if (!ls.ready(k)) { stalledTicks++; return null }
                stalledTicks = 0
                const pads = assemblePads(padMirror[0], padMirror[1], k)
                if (gs.tick % 120 === 0) { padMirror[0].forEach((_, t) => { if (t < gs.tick - 60) padMirror[0].delete(t) }); padMirror[1].forEach((_, t) => { if (t < gs.tick - 60) padMirror[1].delete(t) }) }
                return pads
            }
            if (mode === 'local') return [(watchingRef.current ? gs._cpu1(gs.wells[0]) : { ...keys1 }), { ...keys2 }] // #1637 seat 1 only — P2 keeps its keys
            // #1637 WATCH: seat 1 runs the same seeded CPU planner blobcheck grades.
            return [(watchingRef.current ? gs._cpu1(gs.wells[0]) : { ...keys1 }), gs._cpu2(gs.wells[1])]
        }

        // ------------------------------------------------------------- paint ----
        const orbs = orbSprite(CELL)
        const orbsSmall = orbSprite(8)
        const champ = championOrb(34)

        // #11560 — `y` is the well's interior top (landscape: WELL_Y for both
        // wells; portrait: two stacked wells on one column). Every row/orb/
        // slab/ghost draw rides it, so the well body is orientation-agnostic.
        const paintWell = (s, w, x, y, seat) => {
            wellFrame(ctx, x, y, COLS, ROWS, CELL)
            const slide = w.phase === 'drop' && w.slide.length
                ? new Map(w.slide.map((e) => [idx(e.r, e.c), e.dy * (w.phaseT / DROP_BEAT)]))
                : null
            for (let r = 0; r < ROWS; r++) {
                for (let c = 0; c < COLS; c++) {
                    const v = w.board[idx(r, c)]
                    if (!v) continue
                    let sc = 1, alpha = 1
                    if (w.popping && w.popping.some(([pr, pc]) => pr === r && pc === c)) {
                        const p = 1 - w.phaseT / POP_FRAMES
                        sc = 1 + Math.sin(p * Math.PI) * 0.18
                        alpha = p > 0.55 ? 1 - (p - 0.55) / 0.45 : 1
                        ctx.strokeStyle = `rgba(255,255,255,${(0.85 * (1 - p)).toFixed(3)})`
                        ctx.lineWidth = 2
                        ctx.beginPath()
                        ctx.arc(x + c * CELL + CELL / 2, y + r * CELL + CELL / 2, CELL * 0.5 + p * CELL * 0.9, 0, Math.PI * 2)
                        ctx.stroke()
                        ctx.lineWidth = 1
                    }
                    const off = slide ? slide.get(idx(r, c)) : undefined
                    if (off !== undefined && off !== 0) {
                        // falling trail: the orb sits in its new cell while a ghost
                        // slides off the old one — collapse reads as motion, pixels stay aligned
                        ctx.globalAlpha = 0.5 * (w.phaseT / DROP_BEAT)
                        ctx.drawImage(orbs[v], x + c * CELL, y + (r + off) * CELL, CELL, CELL)
                    }
                    ctx.globalAlpha = Math.max(0, alpha)
                    const sz = CELL * sc
                    ctx.drawImage(orbs[v], x + c * CELL - (sz - CELL) / 2, y + r * CELL - (sz - CELL) / 2, sz, sz)
                    ctx.globalAlpha = 1
                }
            }
            if (w.pending > 0) {
                // ghost slabs hover at the lip and slam home as the warning beat ends
                const n = Math.min(w.pending, ROWS)
                const slam = w.phase === 'land' ? 1 - w.phaseT / LAND_FRAMES : 0
                const bob = w.phase === 'land' ? 0 : Math.sin(s.tick / 5) * 1.5
                const a = w.phase === 'land' ? 0.35 + 0.4 * slam : (Math.floor(s.tick / 8) % 2 ? 0.5 : 0.3)
                ctx.globalAlpha = a
                for (let rr = 0; rr < n; rr++) {
                    const sly = y + rr * CELL - n * CELL - bob + slam * n * CELL
                    const holeCol = w.holes[n - 1 - rr]
                    for (let c = 0; c < COLS; c++) {
                        if (slam > 0 && c === holeCol) continue
                        ctx.drawImage(orbs[GARBAGE], x + c * CELL, sly, CELL, CELL)
                    }
                }
                ctx.globalAlpha = 1
            }
            if (w.pending > 0 && Math.floor(s.tick / 8) % 2 === 0 && w.phase !== 'land') {
                // #9223 — the counter used to hang off the well's right edge,
                // into the centre spine's chrome (the left one would have been
                // covered by the new panel). Right-aligned inside the well's own
                // interior instead: the counter rides its well, like its score.
                const lbl = '<' + w.pending
                text(ctx, lbl, x + COLS * CELL - 3 - textWidth(lbl, 2), y + ROWS * CELL - 16, PALETTE.bad, 2)
            }
            if (w.cur && !w.over) {
                // landing ghost for the hard-drop feel. #4965: plain white at
                // 0.22 read as the SAME grey as the garbage slab on the dark
                // plate — newcomers thought the well had already filled.
                // #5684: the ghost now speaks the orb's own language — the
                // falling pair's sprite at landing alpha with a slow breathe,
                // rimmed by a circle (the orb's silhouette). The old flat fill
                // + hard square stroke was the only square-stroke language on
                // the board and read as placeholder chrome.
                let gy = w.cur.y
                while (fits(w, w.cur.x, gy + 1, w.cur.rot)) gy++
                if (gy !== w.cur.y) {
                    const gcells = pairCells(w.cur.x, gy, w.cur.rot)
                    const breathe = 0.26 + 0.09 * (0.5 + 0.5 * Math.sin(s.tick / 6))
                    for (let i = 0; i < gcells.length; i++) {
                        const [r, c] = gcells[i]
                        if (r < 0 || r >= ROWS) continue
                        const col = i === 0 ? w.cur.c1 : w.cur.c2
                        const gxp = x + c * CELL, gyp = y + r * CELL
                        ctx.globalAlpha = breathe
                        ctx.drawImage(orbs[col], gxp, gyp, CELL, CELL)
                        ctx.globalAlpha = Math.min(1, breathe + 0.28)
                        ctx.strokeStyle = ORB_COLORS[col].mid
                        ctx.beginPath()
                        ctx.arc(gxp + CELL / 2, gyp + CELL / 2, CELL / 2 - 2.5, 0, Math.PI * 2)
                        ctx.stroke()
                    }
                    ctx.globalAlpha = 1
                }
                const cells = pairCells(w.cur.x, w.cur.y, w.cur.rot)
                ctx.drawImage(orbs[w.cur.c1], x + cells[0][1] * CELL, y + cells[0][0] * CELL, CELL, CELL)
                ctx.drawImage(orbs[w.cur.c2], x + cells[1][1] * CELL, y + cells[1][0] * CELL, CELL, CELL)
            }
            if (lockFx[seat] && lockFx[seat].t > 0) {
                // #12486 — lock rim: a tight static white arc on each settled
                // orb, fading over LOCK_FRAMES. The expanding ring is the pop's
                // language; the lock's is a strike-and-fade rim in the same 2px
                // stroke — landing reads as landing, not as a chain.
                const a = lockFx[seat].t / LOCK_FRAMES
                ctx.strokeStyle = `rgba(255,255,255,${(0.85 * a).toFixed(3)})`
                ctx.lineWidth = 2
                for (const [r, c] of lockFx[seat].cells) {
                    if (r < 0 || r >= ROWS) continue
                    ctx.beginPath()
                    ctx.arc(x + c * CELL + CELL / 2, y + r * CELL + CELL / 2, CELL / 2 - 1.5, 0, Math.PI * 2)
                    ctx.stroke()
                }
                ctx.lineWidth = 1
                lockFx[seat].t--
            }
            if (chainFx[seat] > 0) {
                if (w.chain >= 2) {
                    const t = String(w.chain)
                    const big = chainFx[seat] > 32
                    const sc = big ? 5 : 4
                    const cx = x + (COLS * CELL) / 2 - textWidth(t, sc) / 2
                    text(ctx, t, cx, y + 60 - (big ? 4 : 0), seat === 0 ? PALETTE.gold : PALETTE.good, sc)
                    text(ctx, 'CHAIN', x + (COLS * CELL) / 2 - textWidth('CHAIN', 2) / 2, y + 60 + sc * 5 + 4, seat === 0 ? PALETTE.gold : PALETTE.good, 2)
                }
                chainFx[seat]--
            }
        }

        // #4965 — one source of truth for the seat labels: the centre column and
        // the round banner both name seats through this (online follows mySeat).
        const seatNames = () => (mode === 'online'
            ? (mySeat === 0 ? ['YOU', 'RIVAL'] : ['RIVAL', 'YOU'])
            : mode === 'local' ? ['P1', 'P2'] : ['YOU', 'CPU'])

        const paintCenter = (s) => {
            // #11560 — the vertical spine has no column to ride in a stacked
            // board, so its HUD splits into horizontal bands: title + the two
            // NEXT plates flanking the well axis + VS and round pips on top,
            // a score plate under each well, ROUND / rung tag / ROOM at the
            // foot. Same glyphs, scales and hues as the landscape slab — the
            // cabinet standing up, not being redrawn.
            if (portraitRef.current) {
                text(ctx, 'BLOB BATTLE', (PW - textWidth('BLOB BATTLE', 3)) / 2, 4, PALETTE.ink, 3)
                for (let i = 0; i < 2; i++) {
                    const w = s.wells[i]
                    if (!w.next || w.over) continue
                    const hue = i === 0 ? PALETTE.gold : PALETTE.good
                    const pw = 36 // 'NEXT' at scale 2 = 30px + 3px margins
                    const px = i === 0 ? P_WELL_X - 40 : P_WELL_X + COLS * CELL + 4
                    const py = 22
                    seatPlate(ctx, px, py, pw, 26, hue)
                    text(ctx, 'NEXT', px + 3, py + 3, hue, 2)
                    ctx.drawImage(orbsSmall[w.next[0]], px + 9, py + 15, 8, 8)
                    ctx.drawImage(orbsSmall[w.next[1]], px + 18, py + 15, 8, 8)
                }
                if (!roundFx) text(ctx, 'VS', PW / 2 - textWidth('VS', 4) / 2, 24, Math.floor(s.tick / 20) % 2 ? PALETTE.gold : PALETTE.bad, 4)
                // round pips: best of 3 — flanking VS on the same row
                for (let i = 0; i < 2; i++) {
                    const px = i === 0 ? 76 : 152
                    for (let k = 0; k < 2; k++) {
                        ctx.fillStyle = s.wells[i].rounds > k ? PALETTE.gold : 'rgba(125,134,173,0.4)'
                        ctx.beginPath()
                        ctx.arc(px + k * 10, 34, 3.5, 0, Math.PI * 2)
                        ctx.fill()
                    }
                }
                // #11154 — each well's score plate rides under its own lip.
                // #11560 — portrait attract: the DOM menu column stands centred
                // on the between-wells band, so the plates (zeros in attract)
                // step aside instead of reading as text-over-text.
                if (screenRef.current !== 'attract') {
                    const names = seatNames()
                    for (let i = 0; i < 2; i++) {
                        const hue = i === 0 ? PALETTE.gold : PALETTE.good
                        const wy = i === 0 ? P_WELL_Y0 : P_WELL_Y1
                        const px = P_WELL_X - 4
                        const pw = COLS * CELL + 8
                        const plateY = wy + ROWS * CELL + 7
                        seatPlate(ctx, px, plateY, pw, 14, hue)
                        text(ctx, names[i], px + 3, plateY + 2, hue, 2)
                        const sc = String(s.wells[i].score).padStart(6, '0')
                        text(ctx, sc, px + pw - 3 - textWidth(sc, 2), plateY + 2, PALETTE.ink, 2)
                    }
                }
                if (screenRef.current !== 'attract') {
                    text(ctx, 'ROUND ' + s.round, (PW - textWidth('ROUND ' + s.round, 2)) / 2, 500, PALETTE.dim, 2)
                }
                // #4979 — the rung tag / room code share the foot's second
                // row; a net stall swaps ROOM for SYNC (one message per slot —
                // the bands have no room for both, and the stall is transient).
                if (mode === 'cpu' && screenRef.current === 'play') {
                    const tag = 'CPU ' + (tierRef.current || 'normal').toUpperCase()
                    text(ctx, tag, (PW - textWidth(tag, 2)) / 2, 513, PALETTE.dim, 2)
                }
                if (mode === 'online') {
                    if (stalledTicks > 30) text(ctx, 'SYNC...', (PW - textWidth('SYNC...', 2)) / 2, 513, PALETTE.bad, 2)
                    else text(ctx, 'ROOM ' + net.code, (PW - textWidth('ROOM ' + net.code, 2)) / 2, 513, PALETTE.dim, 2)
                }
                return
            }
            const cx = W / 2
            // #9223 — the spine slab goes down before any glyph: it fills the
            // void column flush with both well frames, and the HUD (NEXT, VS,
            // pips, ROUND/tier) rides its enamel like the scores ride their
            // wells. The round banner still owns this slot while it plays.
            centerPanel(ctx, SPINE_X, WELL_Y, SPINE_W, ROWS * CELL)
            text(ctx, 'BLOB BATTLE', (W - textWidth('BLOB BATTLE', 3)) / 2, 6, PALETTE.ink, 3)
            // #4965 — NEXT previews live INSIDE the play area. The old side
            // gutter (well x-20 / well edge+4) sat ~4px from the canvas edge and
            // the cabinet's side panels covered it on both seats: a newcomer
            // saw a stray "T" and half an orb, so the pair coming was
            // unplannable. Each seat's preview now rides its own edge of the
            // centre column, above VS — label at the well-side edge, the 8px
            // pair under it.
            for (let i = 0; i < 2; i++) {
                const w = s.wells[i]
                if (!w.next || w.over) continue
                // #11166 item 1 — the previews ride the #11154 lit-plate
                // language: a small seat-hue plate inside each spine edge,
                // 'NEXT' at scale 2 (the #4345 lesson — scale-1 HUD labels are
                // illegible mush once the board upscales; the dim PALETTE.wall
                // label on the bare slab was the darest information left in
                // play), the 8px pair under it at full alpha on the lit enamel.
                // #9223 — the plate stays 2px inside the spine panel's chrome
                // (old block px 127 / 224 rode the bare chrome edges) and
                // clear of the wells' outlines; plate 36x26 clears VS (y+40).
                const hue = i === 0 ? PALETTE.gold : PALETTE.good
                const pw = 36 // 'NEXT' at scale 2 = 30px + 3px margins
                const px = i === 0 ? SPINE_X + 2 : SPINE_X + SPINE_W - 2 - pw
                const py = WELL_Y + 2
                seatPlate(ctx, px, py, pw, 26, hue)
                text(ctx, 'NEXT', px + 3, py + 3, hue, 2)
                ctx.drawImage(orbsSmall[w.next[0]], px + 9, py + 15, 8, 8)
                ctx.drawImage(orbsSmall[w.next[1]], px + 18, py + 15, 8, 8)
            }
            // #7126 — the round banner owns this slot while it plays: its 92 %
            // panel sat over the live glyphs and VS ghosted through every round
            // end (ART.md rule 6 — text never drawn over another message).
            if (!roundFx) text(ctx, 'VS', cx - textWidth('VS', 4) / 2, WELL_Y + 40, Math.floor(s.tick / 20) % 2 ? PALETTE.gold : PALETTE.bad, 4)
            // round pips: best of 3
            for (let i = 0; i < 2; i++) {
                const px = cx + (i === 0 ? -26 : 12)
                for (let k = 0; k < 2; k++) {
                    ctx.fillStyle = s.wells[i].rounds > k ? PALETTE.gold : 'rgba(125,134,173,0.4)'
                    ctx.beginPath()
                    ctx.arc(px + k * 10, WELL_Y + 80, 3.5, 0, Math.PI * 2)
                    ctx.fill()
                }
            }
            // #11154 — the ownership row rides its own lit plate under each
            // well's bottom rail. The bare scale-1 labels in the stage dither
            // were the dimmest, least legible text in play, half a line from
            // the shell footer. Label at scale 2 in the seat's orb hue — the
            // chain's own gold/green language — score in ink right-aligned to
            // the plate's right edge (the #5336 mirror, now per plate). The
            // plate outline lands flush on the well chrome's outer edge
            // (cols 19/125 and 243/349) and stays clear of the centred footer.
            const names = seatNames()
            const plateY = WELL_Y + ROWS * CELL + 7
            const plateH = 14
            for (let i = 0; i < 2; i++) {
                const hue = i === 0 ? PALETTE.gold : PALETTE.good
                const px = (i === 0 ? WELL_X0 : WELL_X1) - 4
                const pw = COLS * CELL + 8
                seatPlate(ctx, px, plateY, pw, plateH, hue)
                text(ctx, names[i], px + 3, plateY + 2, hue, 2)
                const sc = String(s.wells[i].score).padStart(6, '0')
                text(ctx, sc, px + pw - 3 - textWidth(sc, 2), plateY + 2, PALETTE.ink, 2)
            }
            // #4345: centred HUD labels at scale 1 were illegible mush when the
            // 368x240 board upscaled — the centre column (128px wide) fits scale 2.
            // #4965 — the attract DOM prompt ("PRESS ANY KEY" + the mode lines)
            // sits dead-centre over the canvas and smeared the ROUND glyphs
            // under it. The demo board has no match to count — the label rides
            // the non-attract screens only (same gate shape as the rung tag).
            if (screenRef.current !== 'attract') {
                text(ctx, 'ROUND ' + s.round, cx - textWidth('ROUND ' + s.round, 2) / 2, WELL_Y + 94, PALETTE.dim, 2)
            }
            // #4979 — in-match rung confirmation: the picked CPU tier rides the centre
            // column under ROUND so a player can see who they're up against. Dim, cpu
            // mode only (local/online have no CPU rung), play screen only (the attract
            // demo board stays clean — the #4965 crowding verdict). Scale 2, not 1:
            // the #4345 lesson — scale-1 HUD labels are illegible mush once the board
            // upscales. "CPU NORMAL" is 78px at scale 2, inside the 128px centre
            // column; rows 142–151 clear ROUND (120–129) above and the wells (218).
            if (mode === 'cpu' && screenRef.current === 'play') {
                const tag = 'CPU ' + (tierRef.current || 'normal').toUpperCase()
                text(ctx, tag, cx - textWidth(tag, 2) / 2, WELL_Y + 116, PALETTE.dim, 2)
            }
            if (mode === 'online') {
                text(ctx, 'ROOM ' + net.code, cx - textWidth('ROOM ' + net.code, 2) / 2, H - 14, PALETTE.dim, 2)
                if (stalledTicks > 30) text(ctx, 'SYNC...', cx - textWidth('SYNC...', 2) / 2, WELL_Y + 116, PALETTE.bad, 2)
            }
        }

        // the result podium (#863): the frozen board dims, the crowned winner
        // rises on a gold block, the loser's well tips and spills garbage.
        const paintWin = (s) => {
            const p = winPresentation(s, mode, mySeat)
            // #11560 — every anchor rides the panel top (`py0`) and the canvas
            // centre (`cx`), so the stacked board just centers the same podium
            // (panel 136x202 at (PW-136)/2, (PH-202)/2) instead of hard-coding
            // the 368x240 offsets. Landscape numbers are unchanged.
            const P = portraitRef.current
            const CW = P ? PW : W
            const CH = P ? PH : H
            ctx.fillStyle = 'rgba(6,6,20,0.82)'
            ctx.fillRect(0, 0, CW, CH)
            // a clean panel behind the podium: the center (VS column) reads, the
            // side wells stay visible as the final board
            const px0 = P ? (PW - 136) / 2 : 116
            const py0 = P ? (PH - 202) / 2 : 20
            ctx.fillStyle = 'rgba(8,8,24,0.9)'
            ctx.fillRect(px0, py0, 136, 202)
            const cx = CW / 2
            // winner: gold podium block, center; the crowned champion orb on top
            const bw = 44, bh = 60, by = py0 + 98
            const bx = cx - bw / 2
            ctx.fillStyle = 'rgba(255,210,60,0.18)'
            ctx.fillRect(bx, by, bw, bh)
            ctx.strokeStyle = PALETTE.gold
            ctx.lineWidth = 2
            ctx.strokeRect(bx, by, bw, bh)
            ctx.lineWidth = 1
            text(ctx, '1', cx - textWidth('1', 2) / 2, by + 34, PALETTE.gold, 2)
            ctx.drawImage(champ, cx - champ.width / 2, py0 + 55, champ.width, champ.height)
            // loser: short block on their own side, tipped, the well spilled.
            // #11560 — portrait has no left/right side: the loser's side is
            // their well, so the card tips on the well axis just past the panel
            // edge on the loser's end, and the orbs spill toward the podium.
            const lbw = 40, lbh = 42
            const loserLeft = p.loser === 0
            const lbx = P ? cx - lbw / 2 : (loserLeft ? cx - bw - 8 - lbw : cx + bw + 8)
            const lby = P ? (loserLeft ? py0 - lbh - 6 : py0 + 202 + 6) : py0 + 116
            ctx.save()
            ctx.translate(lbx + lbw / 2, lby + lbh / 2)
            ctx.rotate(loserLeft ? 0.12 : -0.12)
            ctx.fillStyle = 'rgba(90,100,120,0.22)'
            ctx.fillRect(-lbw / 2, -lbh / 2, lbw, lbh)
            ctx.strokeStyle = PALETTE.dim
            ctx.strokeRect(-lbw / 2, -lbh / 2, lbw, lbh)
            text(ctx, '2', -textWidth('2', 2) / 2, -lbh / 2 + 7, PALETTE.dim, 2)
            ctx.restore()
            // the spilled well: grey garbage orbs rolling out at the loser's base
            // #11560 — portrait: the spill leaves the card's podium-facing edge.
            const sx0 = P ? cx - 20 : (loserLeft ? lbx - 2 : lbx + lbw - 26)
            const soy = P ? (loserLeft ? lby + lbh - 4 : lby - 12) : py0 + 162
            for (let i = 0; i < 4; i++) ctx.drawImage(orbs[GARBAGE], sx0 + i * 9, soy + (i % 2 ? 4 : 0), 14, 14)
            // headline + the podium stats, in the house font
            const col = p.youWin ? PALETTE.good : PALETTE.bad
            text(ctx, p.title, cx - textWidth(p.title, 4) / 2, py0 + 14, col, 4)
            const rr = `ROUNDS ${p.rounds[0]}-${p.rounds[1]}`
            // #13128 — portrait reads the two dim lines at scale 2: the tall
            // cabinet keeps the same hierarchy (dim stays dim, ink stays ink),
            // just legible on the 240-wide canvas. Landscape is byte-identical.
            // REMATCH climbs 4px so the taller line clears TAP / ANY KEY.
            text(ctx, rr, cx - textWidth(rr, P ? 2 : 1) / 2, py0 + 40, PALETTE.dim, P ? 2 : 1)
            text(ctx, 'ENTER / R REMATCH', cx - textWidth('ENTER / R REMATCH', P ? 2 : 1) / 2, py0 + (P ? 160 : 164), PALETTE.dim, P ? 2 : 1)
            if (Math.floor(performance.now() / 420) % 2 === 0) text(ctx, 'TAP / ANY KEY', cx - textWidth('TAP / ANY KEY', 2) / 2, py0 + 174, PALETTE.ink, 2)
        }

        const paint = () => {
            // #11560 — one paint, two cabinets: the landscape path below is
            // byte-identical to the old 368x240 draw; the portrait path
            // stacks the wells on the 240-wide axis and re-slots the banner /
            // toast / countdown / flash into the horizontal bands.
            const P = portraitRef.current
            const CW = P ? PW : W
            const CH = P ? PH : H
            ctx.save()
            if (shake > 0) { ctx.translate((Math.random() * 2 - 1) * shake * 0.6, (Math.random() * 2 - 1) * shake * 0.6); shake-- }
            // the stage's lamp pools sit over the well columns (#10253) — the
            // layout lives here, the art consumes the centers. Portrait has
            // one well axis, so one lamp crowns the board (art.js `dims`).
            if (P) ctx.drawImage(stage([PW / 2], { W: PW, H: PH, cx: PW / 2, cy: PH / 2, rad: 200, lampY: 34 }), 0, 0)
            else ctx.drawImage(stage([WELL_X0 + (COLS * CELL) / 2, WELL_X1 + (COLS * CELL) / 2]), 0, 0)
            const s = screenRef.current === 'attract' ? demo : gs
            if (s) {
                if (P) {
                    paintWell(s, s.wells[0], P_WELL_X, P_WELL_Y0, 0)
                    paintWell(s, s.wells[1], P_WELL_X, P_WELL_Y1, 1)
                } else {
                    paintWell(s, s.wells[0], WELL_X0, WELL_Y, 0)
                    paintWell(s, s.wells[1], WELL_X1, WELL_Y, 1)
                }
                paintCenter(s)
                if (roundFx && screenRef.current === 'play') {
                    // #4965 — the round used to end with two notes and a pip
                    // nudge: newcomers could not tell who took it. The banner
                    // names the winner over the centre column — the scoreboard
                    // strip (VS/pips/ROUND live here) — so it never covers a
                    // well the next round is already filling. Fade in, hold,
                    // fade out; gold for a human winner, red for the CPU.
                    // #11560 — portrait has no centre column: the banner owns
                    // the between-wells band (score plate 1 rides under it for
                    // the banner's ~2 s, the same trade the landscape spine
                    // makes), centered on the well axis.
                    const t = roundFx.t
                    const a = t > 118 ? (130 - t) / 12 : t < 24 ? t / 24 : 1
                    const winner = seatNames()[roundFx.winner]
                    const msg = winner === 'YOU' ? 'YOU WIN' : winner + ' WINS'
                    const col = winner === 'YOU' || mode === 'local' ? PALETTE.gold : PALETTE.bad
                    const bx = P ? (PW - 128) / 2 : 120
                    const byy = P ? P_WELL_Y0 + ROWS * CELL + 1 : WELL_Y + 34
                    ctx.globalAlpha = 0.9 * a
                    ctx.fillStyle = 'rgba(6,6,20,0.92)'
                    ctx.fillRect(bx, byy, 128, 26)
                    ctx.strokeStyle = col
                    ctx.strokeRect(bx + 0.5, byy + 0.5, 127, 25)
                    ctx.globalAlpha = a
                    text(ctx, msg, CW / 2 - textWidth(msg, 2) / 2, byy + 8, col, 2)
                    ctx.globalAlpha = 1
                    roundFx.t--
                }
                if (screenRef.current === 'over' && gs) paintWin(gs)
            }
            if (toast > 0) {
                const a = Math.min(1, toast / 40)
                ctx.globalAlpha = a
                // #7126 — rows 160–175, the empty band between the rung tag
                // (ends 151) and the wells (218): the old WELL_Y+100 line drew
                // COUNTER! straight through ROUND n (120–129). #11560 —
                // portrait rides the same law: the band under well 2's lip
                // (interior top + 12) is the cabinet's centre strip, clear of
                // the round banner (between the wells) and both score plates.
                text(ctx, toastMsg, (CW - textWidth(toastMsg, 3)) / 2, P ? P_WELL_Y1 + 12 : WELL_Y + 134, toastCol, 3)
                ctx.globalAlpha = 1
                toast--
            }
            if (screenRef.current === 'play' && countdown > 0) {
                // 3-2-1 on both boxes before the first blob moves (#863)
                const n = String(Math.ceil(countdown / 60))
                // #11560 — portrait: the digit owns the between-wells band
                // (the round banner's slot — the two never share a frame: the
                // banner ends the round, the countdown opens the next).
                text(ctx, n, (CW - textWidth(n, 6)) / 2, P ? P_WELL_Y0 + ROWS * CELL + 2 : WELL_Y + 58, PALETTE.gold, 6)
            }
            if (flash > 0) {
                ctx.fillStyle = `rgba(255,80,110,${(flash / 20) * 0.35})`
                ctx.fillRect(0, 0, CW, CH)
                flash--
            }
            ctx.restore()
        }

        // ------------------------------------------------------------- frame ----
        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (pausedRef.current) return
            if (contractHoldsLoop()) { acc = 0 } else {
                acc += ft
                while (acc >= SIM_MS) {
                    acc -= SIM_MS
                    if (screenRef.current === 'attract' && demo) {
                        step(demo, [demo._cpu1(demo.wells[0]), demo._cpu2(demo.wells[1])])
                        handleEvents(demo, false)
                        if (demo.over) buildDemo()
                    } else if (screenRef.current === 'play' && gs && !gs.over) {
                        if (countdown > 0) {
                            countdown--
                        } else {
                            const pads = livePads()
                            if (pads) {
                                step(gs, pads)
                                recordLiveTick([{ left: pads[0].left, right: pads[0].right, down: pads[0].down, a: pads[0].rot, b: pads[0].drop },
                                    { left: pads[1].left, right: pads[1].right, down: pads[1].down, a: pads[1].rot, b: pads[1].drop }])
                                if (mode === 'online') {
                                    if (gs.tick % HASH_EVERY === 0) {
                                        const r = ls.hash(gs.tick, stateHash(gs))
                                        if (r && r.desync !== undefined) { desyncRef.current = true; setDesync(true); pausedRef.current = true }
                                    }
                                    ls.prune(gs.tick)
                                }
                                handleEvents(gs, true)
                                finish(gs)
                            }
                        }
                    }
                }
            }
            paint()
        }

        // ------------------------------------------------------------- input ----
        const ROT_KEYS = new Set(['ArrowUp', 'KeyX', 'Space'])
        // #13098 scout r2 — the cabinet turns BOTH ways (Puyo Nexus "Basic
        // rules": clockwise OR anticlockwise): Z is the anticlockwise face.
        const CCW_KEYS = new Set(['KeyZ'])
        const DROP_KEYS = new Set(['KeyB', 'KeyC'])
        const P2 = { KeyA: 'left', KeyD: 'right', KeyS: 'down', KeyW: 'rot', KeyF: 'drop', KeyQ: 'ccw' }

        const startKey = (code) => {
            if (net.active) {
                if (net.role === 'host' && net.phase === 'waiting') onlineStart()
                return
            }
            if (code === 'Digit2') { startPlay('local'); return }
            // #4971 — on the attract screen the D-pad cycles the CPU rung
            // instead of dropping into a match (the chip below shows the pick);
            // every other key still starts, and 1/3 quick-pick as before.
            if (code === 'ArrowLeft') { nudgeTier(-1); return }
            if (code === 'ArrowRight') { nudgeTier(1); return }
            startPlay('cpu', undefined, code === 'Digit1' ? 'easy' : code === 'Digit3' ? 'hard' : tierRef.current)
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            // #4979 — a focused rung chip owns Enter/Space (it cycles the CPU tier);
            // swallow those here so the global start gesture doesn't fire underneath.
            if ((code === 'Enter' || code === 'NumpadEnter' || code === 'Space') &&
                e.target instanceof HTMLElement && e.target.closest('[data-tier-chip]')) return
            if (code === 'Question') {
                if (screenRef.current === 'play') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current) }
                return
            }
            if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space'].includes(e.code)) e.preventDefault()
            if (P2[e.code] && screenRef.current === 'play' && mode === 'local') keys2[P2[e.code]] = true
            const sc = screenRef.current
            if (sc === 'attract') { startKey(code); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                if (code === 'Enter' || code === 'KeyR' || code === 'Space') {
                    if (net.active) { if (net.role === 'host') onlineStart(); return }
                    startPlay(mode === 'local' ? 'local' : 'cpu')
                    return
                }
                setSc('attract'); return
            }
            if (desyncRef.current && net.active && net.role === 'host' && (code === 'Space' || code === 'Enter')) { rejoin(); return }
            if (rivalGoneRef.current && net.active && (code === 'Space' || code === 'Enter')) { returnToTitle(); return }
            if (pausedRef.current || desyncRef.current) return
            // #1637 WATCH: Y seats the seeded CPU planner in seat 1 (never online —
            // the wire owns those pads). Any seat-1 key takes it back; in local play
            // the P2 keys (WASD + F) keep your partner seated.
            if (isWatchKey(e)) {
                if (mode !== 'online') { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) {
                if (!(mode === 'local' && P2[e.code])) { watchingRef.current = false; setWatching(false); playWatchStop() }
            }
            if (code === 'ArrowLeft') keys1.left = true
            else if (code === 'ArrowRight') keys1.right = true
            else if (code === 'ArrowDown') keys1.down = true
            else if (ROT_KEYS.has(code)) keys1.rot = true
            else if (CCW_KEYS.has(code)) keys1.ccw = true
            else if (DROP_KEYS.has(code)) keys1.drop = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys1.left = false
            else if (e.code === 'ArrowRight') keys1.right = false
            else if (e.code === 'ArrowDown') keys1.down = false
            else if (ROT_KEYS.has(e.code)) keys1.rot = false
            else if (CCW_KEYS.has(e.code)) keys1.ccw = false
            else if (DROP_KEYS.has(e.code)) keys1.drop = false
            if (P2[e.code]) keys2[P2[e.code]] = false
        }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { if (!net.active) startPlay('cpu'); else if (net.role === 'host' && net.phase === 'waiting') onlineStart(); return }
            if (sc === 'play' && desyncRef.current && net.active && net.role === 'host') { rejoin(); return }
            if (sc === 'play' && rivalGoneRef.current && net.active) { returnToTitle(); return }
            if (sc === 'over' && performance.now() - overAtRef.current >= 800) startPlay(mode === 'online' ? 'cpu' : mode)
        }

        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            // #11560 — portrait stands the 240x528 board up: fit against the
            // stage minus the VirtualControls pad (--vcpad-h lands ~1 rAF after
            // mount, hence the ResizeObserver below) and the same 60px chrome
            // margin the landscape fit keeps. The landscape branch is untouched.
            if (portraitRef.current) {
                const pad = parseFloat(getComputedStyle(wrap).paddingBottom) || 0
                const z = fitFill(PW, PH, r.width - 8, r.height - pad - 60)
                canvas.style.width = `${PW * z}px`
                canvas.style.height = `${PH * z}px`
            } else {
                const z = fitFill(W, H, r.width - 8, r.height - 60)
                canvas.style.width = `${W * z}px`
                canvas.style.height = `${H * z}px`
            }
        }
        window.addEventListener('resize', resize)
        // #11560 — orientation swaps the backing store in place (the JSX is
        // orientation-independent, so no React re-render): matchMedia drives
        // canvas.width/height, re-asserts the ctx state a backing-store resize
        // resets (imageSmoothingEnabled), and re-fits the CSS box.
        const mq = window.matchMedia('(orientation: portrait)')
        const onOrient = () => {
            portraitRef.current = mq.matches
            canvas.width = mq.matches ? PW : W
            canvas.height = mq.matches ? PH : H
            ctx.imageSmoothingEnabled = false
            resize()
        }
        mq.addEventListener('change', onOrient)
        // #11560 — watch the stage box itself: --vcpad-h and window chrome
        // changes re-fire resize without a window 'resize' event.
        const ro = new ResizeObserver(resize)
        ro.observe(wrap)

        buildDemo()
        resize()
        raf = requestAnimationFrame(frame)

        // ---------------------------------------------------------- DEV hook ----
        if (import.meta.env.DEV) {
            window.__blobbattleTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    return {
                        screen: screenRef.current, mode, cpuTier: tierRef.current, over: s.over, winner: s.winner,
                        tick: s.tick, round: s.round, rounds: [s.wells[0].rounds, s.wells[1].rounds],
                        scores: [s.wells[0].score, s.wells[1].score],
                        chains: [s.wells[0].chain, s.wells[1].chain],
                        pending: [s.wells[0].pending, s.wells[1].pending],
                        cur: s.wells[0].cur ? { x: s.wells[0].cur.x, y: s.wells[0].cur.y, rot: s.wells[0].cur.rot } : null,
                        next: [s.wells[0].next, s.wells[1].next],
                        locks0: s.wells[0].locks, locks1: s.wells[1].locks,
                        hash: stateHash(s),
                        countdown,
                        desync: desyncRef.current,
                        rivalGone: rivalGoneRef.current,
                        netPhase: net.active ? net.phase : 'off',
                        netCode: net.active ? net.code : '',
                        seats: net.active && net.room ? net.room.slots.slice() : [],
                    }
                },
                start: (m = 'cpu', sd, tier) => startPlay(m, sd, tier),
                watching: () => watchingRef.current && screenRef.current === 'play' && !(gs && gs.over), // #1637 watchcheck: is the prover stacking seat 1? // #2036 never lingers at a terminal state (#1656 law, Defender's shape): a finished match has nothing to drive, so the seat reports itself released — that is what the resume/release gates read when a throttled box lets the prover finish mid-window. The flag itself still clears at startPlay.
                board: (seat) => Array.from((screenRef.current === 'attract' ? demo : gs).wells[seat].board),
                hash: () => (gs ? stateHash(gs) : 0),
                // desync drill seam (blobnet): flip this box's well-0 board so
                // the next hash checkpoint catches the divergence
                corrupt: () => {
                    if (gs && !gs.over) { gs.wells[0].board.fill(1); return 'well 0 flipped' }
                    return 'no game'
                },
                // win-screen seam (#863): force a seat to have taken the match so
                // the result podium (crowned winner, spilled loser) can be
                // photographed / drilled on demand
                finish: (seat) => {
                    if (!gs) return 'no game'
                    seat = seat === 0 ? 0 : 1
                    gs.over = true
                    gs.winner = seat
                    gs.wells[seat].rounds = 2
                    overAtRef.current = performance.now()
                    setSc('over')
                    return 'forced seat ' + seat + ' to take the match'
                },
            }
            mountDbg({
                title: 'BLOB BATTLE',
                getState: () => gs ? [
                    `mode=${mode} round=${gs.round} rounds=${gs.wells[0].rounds}-${gs.wells[1].rounds} tick=${gs.tick} over=${gs.over}`,
                    `p1 ${gs.wells[0].score} chain=${gs.wells[0].chain} in=${gs.wells[0].pending} | p2 ${gs.wells[1].score} chain=${gs.wells[1].chain} in=${gs.wells[1].pending}`,
                ] : ['no game'],
                actions: [
                    { label: 'GARBAGE +2 P1', run: () => { if (!gs) return 'no game'; gs.wells[0].pending += 2; gs.wells[0].holes.push(0, 1); return 'two rows queued against P1' } },
                    { label: 'SEED POP P1', run: () => {
                        if (!gs) return 'no game'
                        const w = gs.wells[0]
                        for (let c = 0; c < 4; c++) w.board[idx(ROWS - 1, c)] = 3
                        return 'a four-pop seeded on the P1 floor'
                    } },
                    { label: 'PLAN P1', run: () => { if (!gs) return 'no game'; const p = choosePlacement(gs.wells[0]); return p ? `best: rot${p.rot} col${p.x} score ${Math.round(p.score)}` : 'no plan' } },
                ],
            })
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'blob-battle',
                players: 2,
                buttons: ['left', 'right', 'down', 'a', 'b'],
                reset: (seed, players) => {
                    startPlay(players > 1 ? 'local' : 'cpu', seed >>> 0)
                    if (import.meta.env.DEV) keys1.left = keys1.right = keys1.down = keys1.rot = keys1.drop = keys1.ccw = false
                },
                tick: (pad, pads) => {
                    if (gs.over) { gs.tick += 1; return }
                    const p1 = pads && pads[0] || pad || {}
                    const p2 = pads && pads[1] || (mode === 'cpu' ? gs._cpu2(gs.wells[1]) : {})
                    step(gs, [
                        { left: !!p1.left, right: !!p1.right, down: !!p1.down, rot: !!p1.a, drop: !!p1.b, ccw: !!p1.c },
                        { left: !!p2.left, right: !!p2.right, down: !!p2.down, rot: !!p2.a, drop: !!p2.b, ccw: !!p2.c },
                    ])
                    handleEvents(gs, false)
                },
                state: () => ({
                    tick: gs.tick, score: gs.wells[0].score, done: !!gs.over,
                    seed: gs.seed, round: gs.round, players: mode === 'local' ? 2 : 1,
                    cpuTier: tierRef.current,
                    countdown,
                    winner: gs.winner, rounds: [gs.wells[0].rounds, gs.wells[1].rounds],
                    scores: [gs.wells[0].score, gs.wells[1].score],
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
            })
        }

        // #1473: production-safe feedback state (seed for replay), every build.
        // Score is the match total across both wells; attract has no match yet.
        exposeFeedbackState(() => ({
            tick: gs ? gs.tick : 0,
            score: gs ? gs.wells[0].score + gs.wells[1].score : 0,
            done: gs ? gs.over : false,
            seed: gs ? gs.seed : 0,
            round: gs ? gs.round : 0,
        }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__blobbattleTest) delete window.__blobbattleTest; unmountDbg(); unexposeGame() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            // #11560 — orientation listener + stage observer die with the game.
            mq.removeEventListener('change', onOrient)
            ro.disconnect()
            cancelAnimationFrame(raf)
            if (net.room) { try { net.room.reset() } catch { /* gone */ } }
            audioController.stopMusic()
            canvas.remove()
        }
    }, [])

    const handleResume = () => { setPaused(false); pausedRef.current = false }
    const play = screen === 'play'

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" style={{ paddingBottom: 'var(--vcpad-h, 0px)' }} />

            {screen === 'attract' && !netUi && !rotHint && (
                <div className="absolute inset-0 bg-black/55 portrait:bg-black/80 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <AttractMessage className="mb-6 text-pink-200/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-pink-300">PRESS ANY KEY</p>
                    {/* #4971 — thumb-reachable rung picker: tapping the chip cycles
                        EASY→NORMAL→HARD and swallows the tap (stopPropagation) so the
                        cabinet's window-level tap-to-start stays a start-only gesture;
                        ← / → on a keyboard do the same. */}
                    <div
                        className={`pointer-events-auto mt-3 flex items-center gap-1.5 font-mono font-black tracking-widest transition-transform duration-100 ${pressed ? 'scale-110' : ''} focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-300/80`}
                        role="button"
                        tabIndex={0}
                        data-tier-chip
                        aria-label={`CPU difficulty: ${tier}`}
                        onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); nudgeTier(1) }}
                        onKeyDown={(e) => {
                            // #4979 — keyboard parity: a focused chip cycles the rung on
                            // Enter/Space. The window-level start gesture ignores these keys
                            // while the chip is the target (the data-tier-chip guard in onDown),
                            // so this is the chip's only action — no double-start.
                            if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { e.preventDefault(); nudgeTier(1) }
                        }}
                    >
                        <span className="text-sm text-pink-300/70">&#9664;</span>
                        {TIER_ORDER.map((t) => (
                            <span key={t} className={`px-2 py-0.5 text-[11px] border ${tier === t ? 'border-pink-300 bg-pink-500/25 text-pink-100' : 'border-white/15 text-white/35'}`}>{t.toUpperCase()}</span>
                        ))}
                        <span className="text-sm text-pink-300/70">&#9654;</span>
                    </div>
                    <p className="mt-1.5 text-[10px] font-mono font-bold tracking-widest text-pink-200/60">TAP CPU &middot; ARROWS PICK THE OPPONENT</p>
                    <p className="mt-1 text-[10px] font-mono font-bold tracking-widest text-pink-200/45">2 LOCAL 2P &middot; 1/3 QUICK-PICK</p>
                    <span className="block mt-2 text-xs text-white/50 tracking-widest">{WATCH_ATTRACT_HINT}</span>
                </div>
            )}

            {netUi && netUi.phase !== 'racing' && screen === 'attract' && (
                <Lobby
                    state={netUi}
                    title="CHALLENGE"
                    names={netUi.names}
                    startHint="PRESS SPACE TO DROP THE FIRST BLOB"
                    accent={{
                        text: 'text-pink-100',
                        dim: 'text-pink-300/70',
                        live: 'border-pink-300/50 text-pink-100',
                        warn: '#ffd23f',
                        codeGlow: { textShadow: '3px 3px 0 #000' },
                        btn: 'border-pink-300/60 text-pink-100',
                        qr: '#4d0021',
                        qrFrame: '#f9a8d4',
                    }}
                />
            )}

            {desync && (
                <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center text-red-400 font-mono font-black text-3xl text-center px-6">
                    DESYNC &mdash; SIMS DISAGREED
                    {netUi && netUi.role === 'host' ? (
                        <p className="text-sm font-normal text-red-200/80 mt-3 leading-relaxed">
                            a hash mismatch froze the match.<br />
                            <span className="text-base text-pink-200 animate-pulse">PRESS SPACE / TAP TO REJOIN &mdash; YOUR RIVAL FOLLOWS</span>
                        </p>
                    ) : netUi ? (
                        <p className="text-sm font-normal text-red-200/80 mt-3 animate-pulse">WAITING FOR THE HOST TO REJOIN&hellip;</p>
                    ) : (
                        <p className="text-sm font-normal text-red-200/70 mt-2">a hash mismatch froze the match; refresh to replay</p>
                    )}
                </div>
            )}

            {rivalGone && (
                <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center text-red-400 font-mono font-black text-3xl text-center px-6">
                    RIVAL LEFT
                    <p className="text-sm font-normal text-red-200/80 mt-3 leading-relaxed">
                        the board is frozen mid-match.<br />
                        <span className="text-base text-pink-200 animate-pulse">PRESS SPACE / TAP TO RETURN</span>
                    </p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'BLOB BATTLE')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused && !netUi} secondAction={{ label: 'DROP', code: 'KeyB' }} thirdAction={{ label: 'CCW', code: 'KeyZ' }} />
            {/* #1637 WATCH — the seeded CPU planner stacks your well; any seat-1 key takes over. */}
            {play && watching && (
                <WatchToast className="z-50" />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && !netUi && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {/* #11166 item 3 — the pill leaves the play field on hover boxes. At
                narrow viewports (880x840) the 4.75rem top sat over the right
                well's top chrome and spawn rows while the match ran; the
                Adventure seat already settled this law — invisible until the
                pointer or tab lands on it, and always on for touch (the thumb
                rule keeps the pill findable there, and a phone's letterbox
                puts it clear of the canvas anyway). The Y key, the attract
                stack and the pause card's WATCH keep it discoverable without
                it riding the wells. */}
            {play && !paused && !netUi && (
                <div className="absolute z-50 pointer-events-auto opacity-0 transition-opacity duration-200 hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
        </div>
    )
}

export default BlobBattleGame
