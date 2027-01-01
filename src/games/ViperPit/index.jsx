// VIPER PIT — the cabinet (#1096). Rules live in the shared fighting core
// (`src/engine/fighting.js`) with the #1096 options on: `guardButton` (a
// dedicated GUARD verb — back-walking never blocks) and qcbf finishers
// (↓←↓→ + punch at a full bar; drops a wounded opponent with FINISH!).
// Attract runs a CPU-vs-CPU bout; select a fighter; best-of-3 against a
// 5-opponent arcade ladder (easy→insane). Modes: 1P ladder (default, phone:
// pad + A punch + B kick + GUARD button), local 2P (P1 arrows+JKUI+O,
// P2 WASD+FGBV+H) and head-to-head over the #1039 shared lobby
// (?net=host / ?net=join&room=CODE): pads on one seed with an 8-frame input
// delay, hash-checked every 30 ticks — the engine is pure and seeded, so both
// boxes run identical fights (#531 law).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import Lobby from '../../components/Lobby'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { WatchToast } from '../../components/WatchButton'
import { GAMES } from '../../config/games.js'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { isWatchKey, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import { createLobby, lobbyRole, relayFromQuery, seatModel } from '../../utils/lobby.js'
import { createMatch, step, emptyPad, matchHash, fightersState, forceKO, forceDropLoot, propsState, FIXED_DT } from '../../engine/fighting.js'
import { ROSTER, BY_ID, LADDER, introQuotes, koQuotes, voiceNotes } from './fighters.js'
import { createHostSelect, gateLines, awaitingPulse, attractTag, cardRim, arrivalCue } from './netselect.js'
import { createScene, buildFighter, buildStage, createPortraitRenderer, guardShimmer, guardShatter, SHIMMER_FRAMES, SHATTER_FRAMES } from './render.js'
import { STAGES, LADDER_ARENAS } from './stages.js'

const SIM_MS = FIXED_DT
const SEATS = 2
const PAD_DELAY = 8
const HASH_EVERY = 30

// #11853 — the pit follows the ladder: in the 1P climb the arena is a pure
// function of the rung (LADDER_ARENAS), so every match gets its own pit, the
// climb escalates spatially, and a rematch on the same rung keeps the same
// arena. Ids, not indices — the stage list may reorder, the climb may not.
// Fail-open to the seed arena if the map ever outruns the stage list.
const ladderArena = (rung) => {
    const id = LADDER_ARENAS[rung]
    return STAGES.find((s) => s.id === id) || STAGES[Math.abs(rung) % STAGES.length]
}

const wirePad = (p) => ({ l: !!p.left, r: !!p.right, u: !!p.up, d: !!p.down, lp: !!p.lp, hp: !!p.hp, lk: !!p.lk, hk: !!p.hk, bk: !!p.bk })
const fromWire = (p) => ({ left: !!(p && p.l), right: !!(p && p.r), up: !!(p && p.u), down: !!(p && p.d), lp: !!(p && p.lp), hp: !!(p && p.hp), lk: !!(p && p.lk), hk: !!(p && p.hk), bk: !!(p && p.bk) })
const padFromContract = (pad) => ({
    left: !!(pad && pad.left), right: !!(pad && pad.right), up: !!(pad && pad.up), down: !!(pad && pad.down),
    lp: !!(pad && pad.a), hp: false, lk: !!(pad && pad.b), hk: false, bk: false,
})

const KEY_P1 = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    KeyJ: 'lp', KeyK: 'hp', KeyU: 'lk', KeyI: 'hk', Space: 'lp', KeyZ: 'lk', KeyO: 'bk',
}
const KEY_P2 = {
    KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
    KeyF: 'lp', KeyG: 'hp', KeyV: 'lk', KeyB: 'hk', KeyH: 'bk',
}
const MESSAGES = [
    'HOLD GUARD TO BLOCK · GUARD+DOWN BLOCKS LOWS',
    'BACK-WALKING WILL NOT SAVE YOU',
    'UPPERCUT: FORWARD-DOWN-UP + PUNCH — THEY LAUNCH',
    'FULL BAR + DOWN-BACK-DOWN-FORWARD = FINISHING MOVE',
    'A FINISHING MOVE ENDS A WOUNDED FOE IN STYLE',
    'LIGHT INTO HEAVY INTO SPECIAL = COMBO',
    'FIRST TO 2 ROUNDS',
]

const ViperPitGame = () => {
    const wrapRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [netUi, setNetUi] = useState(null)
    const [desync, setDesync] = useState(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const desyncRef = useRef(false)
    const watchingRef = useRef(false) // #1637 b30 WATCH: the sim flag is gs.fighters[0].def.cpu — this mirrors it for chrome
    const guardRef = useRef(null)
    const [watching, setWatching] = useState(false)

    useEffect(() => {
        const wrap = wrapRef.current
        if (!wrap) return undefined
        const setSc = (s) => { screenRef.current = s; setScreen(s) }

        const gl = document.createElement('canvas')
        gl.dataset.viperpitStage = '1'
        gl.style.touchAction = 'none'
        gl.style.position = 'absolute'
        gl.style.inset = '0'
        wrap.appendChild(gl)
        const hud = document.createElement('canvas')
        hud.dataset.viperpitHud = '1'
        hud.style.position = 'absolute'
        hud.style.inset = '0'
        hud.style.pointerEvents = 'none'
        wrap.appendChild(hud)
        const hctx = hud.getContext('2d')
        // #13245 scout gap: every overlay line is sized off H, but on a
        // portrait phone W is the short side — the title clips both edges
        // and the card name/tag bands (75-90px of text on a 69px tile)
        // collide across tiles into an unreadable jumble. uiFit measures
        // the string and shrinks its font until it fits maxW; it returns
        // the size actually set so a caller can drop a line that would
        // need more shrink than the floor allows.
        const uiFit = (text, px, maxW, floor = 8) => {
            hctx.font = `bold ${px}px "Arial Black", "Courier New", monospace`
            const w = hctx.measureText(text).width
            const s = w <= maxW || w <= 0 ? px : Math.max(floor, (px * maxW) / w)
            hctx.font = `bold ${s}px "Arial Black", "Courier New", monospace`
            return s
        }

        const scene = createScene(gl)
        let stageFx = null
        let stage = STAGES[0]

        let raf = 0, last = 0, acc = 0
        let alive = true
        let seedCounter = (Date.now() >>> 0) ^ 0x7a11e5
        let gs = null
        let mode = 'cpu'
        let mySeat = 0
        let ladderIdx = 0
        let p1Char = 'riv', p2Char = 'nyx'
        let p2Picked = false
        let cursor = 3
        let portraits = null, portraitR = null, pickLine = null, cardRects = []
        // #2172 hover portrait zoom: per-card 0..1 ease, driven by the cursor
        // (arrows AND tap-to-hover), so the hovered card breathes bigger.
        const cardZoom = new Array(ROSTER.length).fill(0)
        let attractMsg = 0, attractT = 0
        let shake = 0, flashT = 0, bannerT = 0, bannerText = ''
        let finishFx = 0, finishText = ''
        let quote = null, quoteT = 0, quoteMax = 0, subFrames = 0, judgeFlash = null, koLog = []
        // #2148 — call-and-response outround replies: the loser's answer
        // reveals a beat after the winner's taunt; `finishJustLanded` hands the
        // finisher event to koQuotes so an IN STYLE judge rides the same KO.
        let quoteSubAt = null, subFired = false, finishJustLanded = false
        // #11872 — the champion payoff: after the ladder is won, each fallen
        // fighter gets an exit moment (the roll call) before the KING OF THE
        // PIT card rises. champT counts frames on the champion screen;
        // champWinner is captured before the attract demo re-seats riv/krax.
        const ROLL_BEAT = 54 // frames per fallen fighter (~0.9s at 60fps)
        const ROLL_AT = ROLL_BEAT * LADDER.length
        let champT = 0, champBeat = -1, champStung = false, champWinner = 'riv'
        // #11825 — ladder stakes: a lost ladder match is a coin-op decision
        // now. The verdict beat plays, then the CONTINUE card arms with a
        // countdown (any key/tap inserts the continue — the same fight
        // resumes on the same rung; expiry ends the run); a loss with zero
        // continues left goes straight to GAME OVER. The budget resets with
        // every new ladder run (fighter pick / harness reset).
        const CONTINUE_MS = 9000
        const CONTINUE_BUDGET = 3
        let continuesLeft = CONTINUE_BUDGET
        let continueAt = 0, continueUntil = 0, continueBeep = -1
        let koFxRound = -1
        let finishCine = null, cine = null
        let comboFx = [0, 0], comboVal = [0, 0]
        let chipFx = [0, 0]
        let shimmerFx = [0, 0], shatterFx = [0, 0]
        let koHold = null, slowFlip = false
        const KO_HOLD_MS = 1150, KO_SLOW_MS = 520
        let lagHp = [100, 100]
        let rigs = null
        let nextSend = 0
        const padMirror = [new Map(), new Map()]
        const oursH = new Map(), peerH = new Map()
        const keys1 = emptyPad()
        const keys2 = emptyPad()
        const latch1 = new Set()
        const latch2 = new Set()
        const drained = (keys, latch) => {
            const p = { ...keys }
            for (const k of latch) { p[k] = true }
            latch.clear()
            return p
        }
        // #2476: the online select-start gate as a pure state machine — the host
        // may only launch once the guest's pick has landed over the wire.
        const hostSelect = createHostSelect()
        const sentPicks = { n: 0, ok: null }
        const recvPicks = { n: 0 }
        // #2476: the challenger's confirmed pick, kept so a socket that had to
        // reconnect (the StrictMode ghost-close makes the first join race its own
        // closing socket: `room full` → retry) RE-DECLARES the choice when it
        // lands — a pick made while unseated used to evaporate, and a host that
        // pressed FIGHT in the meantime would wait forever.
        const myPick = { char: null }
        // #2482 item 2: the host's arrival cue — when a challenger's pick lands
        // while they're on select, their card lights ARRIVED and their voice
        // register announces them. Presentation only: the gate/pads/hashes are
        // the lines above, this rides beside them.
        const arrived = { char: null, t: 0 }

        // ---- net (#1039 lobby + pad lockstep; the wire carries all nine verbs) ----
        const nq = new URLSearchParams(window.location.search)
        const netRole = lobbyRole(window.location.search)
        const relayUrl = relayFromQuery(window.location.search)
        const net = { active: !!netRole, role: netRole, phase: netRole ? 'idle' : 'off', slot: netRole === 'host' ? 0 : 1, code: '', seats: [], joinHref: '' }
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
        const pushNetUi = () => setNetUi(net.active ? {
            role: net.role, phase: net.phase, code: net.code, slot: net.slot,
            seats: seatModel(SEATS, net.room ? net.room.slots : [net.slot]),
            joinHref: net.joinHref,
            names: ['HOST', 'CHALLENGER'],
        } : null)
        const netSend = (t, m) => { if (!net.room) return false; try { return net.room.send(t, m) } catch { return false } }
        // The host is the launch authority; the seed keeps host authority (#531
        // precedent), generated at the actual launch — which the #2476 gate
        // defers until the guest's pick has arrived.
        const launchNet = ({ hostChar, guestChar }) => {
            net.lobby.start({ seed: (seedCounter = (seedCounter * 1103515245 + 12345) >>> 0), hostChar, guestChar })
        }

        if (net.active) {
            const lobby = createLobby({
                slug: 'viper-pit',
                cap: SEATS,
                relay: relayUrl,
                makeTransport,
                shareRelay: !!nq.get('relay'),
                onState: (s) => { net.phase = s.phase; net.code = s.code; net.joinHref = s.joinHref; pushNetUi() },
                onRoster: ({ slots }) => {
                    net.seats = slots.slice(); pushNetUi()
                    // re-seated (or the roster just formed): re-declare the pick
                    if (net.role === 'guest' && myPick.char) netSend('pick', { char: myPick.char })
                },
                onJoin: () => {
                    // #2476: a new challenger's pick is fresh — drop anything the
                    // last occupant of seat 1 left behind.
                    if (net.role === 'host') hostSelect.reset()
                    pushNetUi()
                },
                onLeave: () => {
                    // #2476: no ghost waits — a challenger who leaves while the
                    // host awaits their pick voids the pending launch; the host
                    // presses FIGHT again and waits for the next pick.
                    if (net.role === 'host') hostSelect.reset()
                    pushNetUi()
                },
                onStart: (m) => {
                    const sd = m.seed >>> 0
                    const hostChar = m.hostChar || 'riv'
                    p1Char = hostChar
                    p2Char = m.guestChar || seededChar(sd, hostChar)
                    startFight(sd, 'online')
                },
                on: {
                    pad: (m) => { if (padMirror[m.s | 0]) padMirror[m.s | 0].set(m.k | 0, m.p) },
                    hs: (m) => {
                        const k = m.k | 0, h = m.h >>> 0
                        peerH.set(k, h)
                        if (oursH.has(k) && oursH.get(k) !== h) { desyncRef.current = true; setDesync(true) }
                    },
                    pick: (m) => {
                        // #2476: a pick that lands AFTER the host committed to
                        // FIGHT is the moment the gate releases — launch now,
                        // with the guest's real choice (never a placeholder).
                        if (net.role === 'host') {
                            recvPicks.n++
                            const r = hostSelect.onPick(m.char)
                            // #2482 item 2: ARRIVED — the rival card lights on the
                            // host's grid and the challenger's own register (a pure
                            // voiceNotes pair) sells "the other player is HERE".
                            if (screenRef.current === 'select') {
                                arrived.char = m.char
                                arrived.t = 90
                                const ad = BY_ID[m.char] || ROSTER[0]
                                const avn = voiceNotes(ad)
                                audioController.playTone(avn[0], 0.07, ad.voice.wave, 0.09)
                                audioController.playTone(avn[1], 0.13, ad.voice.wave, 0.08, 0.07)
                            }
                            if (r.start && screenRef.current === 'select') launchNet(r.start)
                        }
                    },
                    gone: () => { if (screenRef.current === 'play') { desyncRef.current = true; setDesync(true) } },
                },
            })
            net.lobby = lobby
            net.room = lobby.room
            if (net.role === 'host') lobby.open()
            else lobby.join(nq.get('room'))
            pushNetUi()
        }

        const seededChar = (sd, not) => {
            for (let i = 0; i < ROSTER.length; i++) {
                const c = ROSTER[(sd + i * 7) % ROSTER.length].id
                if (c !== not) return c
            }
            return 'nyx'
        }

        // ---- rigs / stage ---------------------------------------------------------------
        const rebuildRigs = () => {
            if (rigs) {
                for (const r of rigs) { scene.scene.remove(r.root); scene.scene.remove(r.shadow) }
            }
            const d1 = BY_ID[p1Char] || ROSTER[0]
            const d2 = BY_ID[p2Char] || ROSTER[1]
            rigs = [buildFighter(d1), buildFighter(d2)]
            for (const r of rigs) { scene.scene.add(r.root); scene.scene.add(r.shadow) }
        }
        const rebuildStage = () => {
            if (stageFx) scene.scene.remove(stageFx.grp)
            stageFx = buildStage(scene.scene, stage)
        }

        // ---- select screen (#1106) ------------------------------------------------------
        // rigs rendered to card portraits (once), a voice-register hover blip,
        // and the chosen fighter's intro line printed from pick through the
        // pre-fight intro. Presentation only — the engine never sees any of it.
        const ensurePortraits = () => {
            if (portraits) return portraits
            try {
                portraitR = createPortraitRenderer(240)
                const map = {}
                for (const d of ROSTER) map[d.id] = portraitR.render(d)
                portraits = map
            } catch { portraits = null }
            return portraits
        }
        const hoverBlip = (def) => {
            const n = voiceNotes(def)
            audioController.playTone(n[0], 0.05, def.voice.wave, 0.08)
            audioController.playTone(n[1], 0.06, def.voice.wave, 0.08, 0.055)
        }
        const pickSting = (def) => {
            const n = voiceNotes(def)
            audioController.playTone(n[2], 0.09, def.voice.wave, 0.1)
            audioController.playTone(n[1], 0.14, def.voice.wave, 0.09, 0.09)
        }
        const hoverSelect = (d) => {
            cursor = (cursor + d + ROSTER.length) % ROSTER.length
            hoverBlip(ROSTER[cursor])
        }

        // ---- flow ---------------------------------------------------------------------
        // ---- WATCH (#1637 b30) --------------------------------------------------------
        // The seat is the engine's OWN corner brain: flipping def.cpu switches seat
        // 1's pad source to cpuPad/cpuDecide in fighting.js (the same pad-emitting
        // driver the attract demo runs and viperpitcheck certifies: the idle-win law
        // plus the b30 seat sweep — own tier, live ladder foe, decisive 60/60,
        // offense on every seed). Closed loop, reads the live fight every decision,
        // so seat/release mid-round is honest. 1P ladder mode only — local 2P and
        // the net wire own their pads.
        const seatOn = () => {
            if (mode !== 'cpu' || net.active || !gs || gs.phase === 'done') return false
            watchingRef.current = true; setWatching(true); playWatchStart()
            gs.fighters[0].def.cpu = BY_ID[p1Char]?.cpu || 'normal'
            return true
        }
        const seatOff = (blip = true) => {
            if (!watchingRef.current) return
            watchingRef.current = false; setWatching(false)
            if (blip) playWatchStop()
            if (gs) gs.fighters[0].def.cpu = false
        }
        const startFight = (seed, m, stageAt) => {
            mode = m
            mySeat = net.active ? (net.role === 'host' ? 0 : 1) : 0
            seedCounter = (seedCounter * 1103515245 + 12345) >>> 0
            // #1473: offline fights honor ?seed=N so a filed report replays the
            // same matchup (the engine is pure — seed drives every roll). Online
            // matches keep the lobby seed — overriding a live seat would desync
            // (the SSX rule, #1473 batch 1).
            let sd0 = seed
            if (sd0 === undefined && m !== 'online') {
                const pin = seedFromQuery()
                if (pin != null) sd0 = pin >>> 0
            }
            const sd = (sd0 === undefined ? seedCounter : sd0) >>> 0
            // #11853 — the pit follows the ladder: the 1P climb's arena is a
            // pure function of the rung (every match its own pit, the rematch
            // keeps it, the boss his own). Netplay and local 2P keep the
            // seed arena — no ladder there, and the lobby seed keeps both
            // peers in agreement (#1473). The DEV hook names the stage
            // explicitly so a check can jump the cabinet to any pit.
            stage = stageAt != null ? STAGES[stageAt % STAGES.length]
                : m === 'cpu' ? ladderArena(ladderIdx)
                : STAGES[sd % STAGES.length]
            const d1 = BY_ID[p1Char] || ROSTER[0]
            const d2raw = BY_ID[p2Char] || ROSTER[1]
            const human2 = m !== 'cpu'
            gs = createMatch({ seed: sd, guardButton: true, juggle: true, guardCrush: true, props: true, p1: { ...d1, cpu: false }, p2: human2 ? { ...d2raw, cpu: false } : d2raw })
            lagHp = [gs.fighters[0].hp, gs.fighters[1].hp]
            comboFx = [0, 0]; comboVal = [0, 0]
            chipFx = [0, 0]; shimmerFx = [0, 0]; shatterFx = [0, 0]; koHold = null; koFxRound = 0; quote = null; quoteT = 0; quoteMax = 0; quoteSubAt = null; subFired = false; subFrames = 0; finishJustLanded = false
            finishFx = 0; finishText = ''
            continueAt = 0; continueUntil = 0; continueBeep = -1 // #11853 a new fight never inherits an armed CONTINUE card
            padMirror[0].clear(); padMirror[1].clear()
            oursH.clear(); peerH.clear()
            nextSend = 0
            desyncRef.current = false
            setDesync(false)
            pausedRef.current = false
            setPaused(false)
            rebuildRigs()
            rebuildStage()
            audioController.startMusic(stage.bed)
            // #1637 b30 WATCH across the ladder: a fight starting while the watcher
            // holds seat 1 re-seats the fighter's own proven tier immediately.
            if (watchingRef.current && gs) gs.fighters[0].def.cpu = BY_ID[p1Char]?.cpu || 'normal'
            setSc('play')
        }

        const atAttract = () => {
            seatOff(false) // #1637 the cabinet returns to the player
            pickLine = null
            continueAt = 0; continueUntil = 0; continueBeep = -1 // #11825 the cabinet never keeps an armed card
            if (net.active) { hostSelect.reset(); setSc('select'); return }
            p2Picked = false
            setSc('select')
        }

        const atSelect = () => {
            const c = ROSTER[cursor]
            pickLine = { text: `${c.name} — ${c.intro}`, t: 150 }
            pickSting(c)
            if (net.active) {
                if (net.role === 'host') {
                    // #2476: the gate — a FIGHT press before the guest has
                    // picked defers the start; onPick fires it when the pick
                    // lands, so the guest's real choice always wins.
                    const r = hostSelect.commit(c.id)
                    if (r.start) launchNet(r.start)
                } else {
                    myPick.char = c.id
                    sentPicks.ok = netSend('pick', { char: c.id })
                    sentPicks.n++
                }
                return
            }
            if (mode === 'local') {
                if (!p2Picked) { p1Char = c.id; p2Picked = true; return }
                p2Char = c.id
            } else {
                p1Char = c.id
                ladderIdx = 0
                p2Char = LADDER[0]
                continuesLeft = CONTINUE_BUDGET // #11825 a new ladder run carries a full budget
            }
            startFight(undefined, mode === 'local' ? 'local' : 'cpu')
        }

        // ---- keys ------------------------------------------------------------------------
        const onKeyDown = (e) => {
            if (e.code === 'Escape' || e.code === 'Backquote' || (e.shiftKey && e.code === 'Slash')) {
                if (screenRef.current === 'play') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current) }
                return
            }
            if (pausedRef.current) return
            const scr = screenRef.current
            if (scr === 'attract') {
                if (e.code === 'Digit2' && !net.active) mode = 'local'
                else if (e.code === 'Digit1') mode = 'cpu'
                atAttract()
                return
            }
            if (scr === 'select') {
                if (e.code === 'Digit1' && !net.active) mode = 'cpu'
                if (e.code === 'Digit2' && !net.active) mode = 'local'
                if (e.code === 'ArrowLeft' || e.code === 'KeyA') hoverSelect(-1)
                if (e.code === 'ArrowRight' || e.code === 'KeyD') hoverSelect(1)
                if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') atSelect()
                if (/^Digit[3-7]$/.test(e.code)) { cursor = Number(e.code.slice(5)) - 3; atSelect() }
                return
            }
            if (scr === 'champion') {
                // #11872 — any key first skips the roll call to the card; the
                // card exits like GAME OVER (any key returns to the cabinet).
                if (champT <= ROLL_AT) champT = ROLL_AT + 1
                else atAttract()
                return
            }
            if (scr === 'gameover') {
                atAttract() // #11825 the run is over — any key returns to the cabinet
                return
            }
            if (desyncRef.current && (e.code === 'Space' || e.code === 'Enter')) {
                desyncRef.current = false; setDesync(false); atAttract()
                return
            }
            if (scr !== 'play') return
            // #11825 — the armed CONTINUE card owns every key: any key inserts
            // the continue (the coin-op decision); nothing drives while it
            // counts down. Chrome keys (Esc/`/?) and pause returned earlier.
            if (continueAt > 0) { doContinue(); return }
            // #1637 b30 WATCH: Y hands seat 1 to the fighter's own ladder-tier
            // brain (see the seat block above); any other driving key takes the
            // corner back — and then drives for real below. Chrome keys (Esc/`/?)
            // returned earlier and never count as takeover (utils/watch law).
            if (isWatchKey(e)) {
                if (watchingRef.current) seatOff()
                else seatOn()
                return
            }
            if (watchingRef.current) seatOff()
            const k1 = KEY_P1[e.code]
            if (k1) { keys1[k1] = true; latch1.add(k1); if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault() }
            const k2 = KEY_P2[e.code]
            if (mode === 'local' && k2) { keys2[k2] = true; latch2.add(k2); e.preventDefault() }
        }
        const onKeyUp = (e) => {
            const k1 = KEY_P1[e.code]
            if (k1) keys1[k1] = false
            const k2 = KEY_P2[e.code]
            if (k2) keys2[k2] = false
        }
        // the on-screen GUARD button dispatches KeyO exactly like the pad's taps
        const guardDown = (e) => {
            e.preventDefault()
            if (screenRef.current !== 'play' || pausedRef.current) return
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyO', key: 'KeyO', bubbles: true }))
        }
        const guardUp = (e) => {
            if (e) e.preventDefault()
            window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyO', key: 'KeyO', bubbles: true }))
        }
        guardRef.current = { down: guardDown, up: guardUp }
        const onPointer = (ev) => {
            const scr = screenRef.current
            // #1637 b30 WATCH: a touch on the cabinet hands seat 1 back mid-bout.
            if (scr === 'play') {
                if (continueAt > 0) { doContinue(); return } // #11825 tap = insert the continue
                seatOff(); return
            }
            if (scr === 'attract') atAttract()
            else if (scr === 'select') {
                // #2172 tap-to-hover: tapping a card that isn't hovered walks the
                // cursor there (zoom + blip + intro line); tapping the hovered
                // card picks it — the keyboard arrow/Space pairing, on touch.
                const cv = wrap.querySelector('canvas[data-viperpit-hud]')
                const rect = cv ? cv.getBoundingClientRect() : null
                let hit = -1
                if (rect && rect.width > 0 && rect.height > 0) {
                    const px = (ev.clientX - rect.left) * (cv.width / rect.width)
                    const py = (ev.clientY - rect.top) * (cv.height / rect.height)
                    hit = cardRects.findIndex((r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h + (r.textBand || 0))
                }
                if (hit >= 0 && hit !== cursor) hoverSelect(hit - cursor)
                else atSelect()
            }
            else if (scr === 'champion') { if (champT <= ROLL_AT) champT = ROLL_AT + 1; else atAttract() } // #11872 tap skips the roll call, then exits like GAME OVER
            else if (scr === 'gameover') atAttract() // #11825 tap returns to the cabinet
        }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        wrap.addEventListener('pointerdown', onPointer)

        // ---- attract demo ------------------------------------------------------------
        const attractDemo = () => {
            seedCounter = (seedCounter + 0x9e3779b9) >>> 0
            const a = BY_ID.riv, b = BY_ID.krax
            gs = createMatch({ seed: seedCounter | 1, guardButton: true, juggle: true, guardCrush: true, props: true, p1: { ...a, cpu: true }, p2: { ...b, cpu: true } })
            stage = STAGES[seedCounter % STAGES.length]
            p1Char = 'riv'; p2Char = 'krax'
            rebuildRigs(); rebuildStage()
            audioController.startMusic(stage.bed)
            lagHp = [100, 100]
            chipFx = [0, 0]; shimmerFx = [0, 0]; shatterFx = [0, 0]; koHold = null; koFxRound = 0; quote = null; quoteT = 0; quoteMax = 0; quoteSubAt = null; subFired = false; subFrames = 0; finishJustLanded = false
        }
        attractDemo()

        // ---- pads ------------------------------------------------------------------------
        const livePads = () => {
            if (mode === 'online') {
                const k = gs.tick
                const mine = mySeat === 0 ? keys1 : keys2
                while (nextSend <= k + PAD_DELAY) {
                    const wp = wirePad(mine)
                    padMirror[mySeat].set(nextSend, wp)
                    netSend('pad', { s: mySeat, k: nextSend, p: wp })
                    nextSend++
                }
                if (!padMirror[mySeat === 0 ? 1 : 0].has(k)) return null
                const p0 = padMirror[0].has(k) ? fromWire(padMirror[0].get(k)) : emptyPad()
                const p1 = padMirror[1].has(k) ? fromWire(padMirror[1].get(k)) : emptyPad()
                if (k % 120 === 0) {
                    padMirror[0].forEach((_, t) => { if (t < k - 60) padMirror[0].delete(t) })
                    padMirror[1].forEach((_, t) => { if (t < k - 60) padMirror[1].delete(t) })
                    oursH.forEach((_, t) => { if (t < k - 240) oursH.delete(t) })
                    peerH.forEach((_, t) => { if (t < k - 240) peerH.delete(t) })
                }
                return [p0, p1]
            }
            if (mode === 'local') return [drained(keys1, latch1), drained(keys2, latch2)]
            return [drained(keys1, latch1), emptyPad()]
        }

        // ---- audio + fx ------------------------------------------------------------------
        const hearEvents = (m) => {
            while (m.events.length) {
                const e = m.events.shift()
                if (e.kind === 'hit') {
                    audioController.playNoise(0.07, 0.16)
                    audioController.playTone(e.dmg >= 9 ? 84 : 120, 0.1, 'sawtooth', 0.12)
                    const mdef = m.fighters[e.by].def.moves[e.mv]
                    if (rigs) {
                        const victim = rigs[e.by === 0 ? 1 : 0]
                        if (victim) victim.hitHint = { low: !!(mdef && mdef.low), high: !!(mdef && mdef.overhead) }
                    }
                    if (mdef && mdef.type === 'throw') {
                        // throw slam: the grunt happened at startup, the slam lands now
                        audioController.playNoise(0.22, 0.24)
                        audioController.playSweep(95, 28, 0.26, 'sawtooth', 0.16)
                        shake = Math.max(shake, 10)
                    }
                    shake = Math.max(shake, e.dmg >= 9 ? 10 : 6)
                    if (e.combo >= 2) { comboVal[e.by] = e.combo; comboFx[e.by] = 70 }
                    chipFx[e.by] = 20
                    scene.spark(m.fighters[e.by === 0 ? 1 : 0].x, 1.5, e.dmg >= 9 ? 0xffb050 : 0xffe8e0)
                } else if (e.kind === 'block') {
                    audioController.playTone(640, 0.03, 'square', 0.05)
                    scene.spark(m.fighters[e.by === 0 ? 1 : 0].x, 1.35, 0xbfd8ff)
                    const dfr = m.fighters[e.by], atk = m.fighters[e.by === 0 ? 1 : 0]
                    shimmerFx[e.by] = SHIMMER_FRAMES
                    scene.shield(dfr.x, atk.x >= dfr.x ? 1 : -1, 0x9ad8ff)
                } else if (e.kind === 'crush') {
                    // guard break — the defender's guard shatters: a hard crack,
                    // a screen jolt, and a big punish window opens.
                    shake = Math.max(shake, 14); flashT = Math.max(flashT, 12)
                    bannerText = 'GUARD BREAK'; bannerT = 80
                    audioController.playSweep(560, 84, 0.28, 'sawtooth', 0.15)
                    audioController.playNoise(0.18, 0.18)
                    audioController.playTone(70, 0.2, 'square', 0.1)
                    scene.spark(m.fighters[e.by === 0 ? 1 : 0].x, 1.3, 0x39d8c8)
                    shatterFx[e.by] = SHATTER_FRAMES
                    scene.shatter(m.fighters[e.by].x, 1.35)
                } else if (e.kind === 'finish') {
                    shake = 18; flashT = 26; finishFx = 200
                    finishText = (m.fighters[e.by].def.finish || 'FINISH').toUpperCase()
                    audioController.playSweep(160, 40, 0.8, 'sawtooth', 0.18)
                    audioController.playNoise(0.4, 0.22)
                    // per-fighter finisher sting — each signature move gets its own voice
                    const fid = m.fighters[e.by].def.id
                    if (fid === 'nyx') {
                        ;[220, 330, 440].forEach((sf, i) => audioController.playTone(sf, 0.09, 'sawtooth', 0.09, 0.1 + i * 0.09))
                    } else if (fid === 'cinder') {
                        audioController.playSweep(140, 520, 0.5, 'sawtooth', 0.1)
                        audioController.playFilteredNoise(0.5, 0.12, 900)
                    } else if (fid === 'vess') {
                        audioController.playTone(200, 0.1, 'square', 0.09, 0.1)
                        audioController.playTone(90, 0.18, 'sine', 0.14, 0.2)
                    } else if (fid === 'riv') {
                        audioController.playSweep(880, 160, 0.3, 'sawtooth', 0.09)
                        audioController.playTone(1245, 0.06, 'square', 0.07, 0.05)
                    } else {
                        audioController.playTone(82, 0.22, 'square', 0.12)
                        audioController.playSweep(300, 90, 0.24, 'square', 0.08)
                    }
                    scene.spark(m.fighters[e.by === 0 ? 1 : 0].x, 1.4, 0xff4030)
                    scene.spark(m.fighters[e.by === 0 ? 1 : 0].x, 1.8, 0xffd050)
                    const qcbf = m.fighters[e.by].def.moves.qcbf
                    finishCine = { beats: (qcbf && qcbf.beats) || ['stitch', 'stitch', 'slam'], by: e.by, startedAt: performance.now(), fired: -1 }
                    finishJustLanded = true
                } else if (e.kind === 'propbreak') {
                    // #2334 — the furniture goes down: a dry splinter crack,
                    // shards away from the hitter, a small jolt.
                    const dir = Math.sign(e.x - m.fighters[e.by].x) || 1
                    audioController.playNoise(0.14, 0.2)
                    audioController.playTone(e.prop === 'barrel' ? 98 : 74, 0.16, 'square', 0.11)
                    if (e.prop === 'barrel') audioController.playSweep(220, 60, 0.18, 'sawtooth', 0.07)
                    shake = Math.max(shake, 5)
                    scene.propBreak(e.x, e.prop, dir)
                } else if (e.kind === 'orbdrop') {
                    audioController.playTone(520, 0.05, 'triangle', 0.05)
                    audioController.playTone(780, 0.05, 'triangle', 0.05, 0.06)
                } else if (e.kind === 'orbtake') {
                    audioController.playSweep(440, 880, 0.16, 'sine', 0.1)
                    audioController.playTone(1320, 0.06, 'triangle', 0.06, 0.1)
                    scene.collectOrb(e.x)
                    scene.spark(e.x, 1.0, 0x59e8d0)
                }
            }
        }

        // swing sounds fire at move START (the hit sound plays on impact). A
        // launcher whooshes, a throw grunts; cancels re-trigger so every move
        // in a chain earns its own swing. #3144: the plain limbs answered with
        // silence (juice bar #1130 — every press an answer) — jabs snap,
        // heavies swipe, fireballs push air; whiff or hit, the swing is heard.
        const hearSwings = (m, pre) => {
            m.fighters.forEach((f, i) => {
                if (f.st === 'attack' && pre[i] !== 'attack:' + f.move) {
                    const mv = f.def.moves[f.move]
                    if (!mv) return
                    const heavy = (mv.dmg || 0) >= 9
                    if (mv.launch) {
                        audioController.playSweep(160, 640, 0.16, 'sawtooth', 0.055)
                        audioController.playFilteredNoise(0.13, 0.09, 1600)
                    } else if (mv.type === 'throw') {
                        audioController.playSweep(120, 55, 0.15, 'sawtooth', 0.1)
                        audioController.playTone(64, 0.12, 'square', 0.07)
                    } else if (mv.projectile) {
                        audioController.playSweep(heavy ? 220 : 320, heavy ? 660 : 880, 0.14, 'sine', 0.05)
                        audioController.playFilteredNoise(0.1, 0.06, heavy ? 700 : 1000)
                    } else if (mv.type === 'punch') {
                        audioController.playFilteredNoise(heavy ? 0.12 : 0.08, heavy ? 0.09 : 0.07, heavy ? 1400 : 2400)
                        if (heavy) audioController.playSweep(300, 120, 0.1, 'triangle', 0.05)
                    } else if (mv.type === 'kick') {
                        audioController.playFilteredNoise(heavy ? 0.14 : 0.1, heavy ? 0.11 : 0.08, heavy ? 900 : 1500)
                        audioController.playSweep(heavy ? 240 : 340, heavy ? 80 : 140, heavy ? 0.14 : 0.1, 'triangle', 0.05)
                    } else {
                        audioController.playFilteredNoise(0.1, 0.07, 1800)
                    }
                }
            })
        }

        // #1106 — a per-fighter blurb sting on the K.O. freeze, so each winner's
        // line lands with their own voice (the finisher sting covers the move;
        // this covers the round/match-out moment).
        const koSting = (fid) => {
            if (fid === 'nyx') { audioController.playTone(240, 0.1, 'sine', 0.09, 0.04); audioController.playTone(180, 0.14, 'sine', 0.08, 0.14) }
            else if (fid === 'cinder') audioController.playSweep(320, 620, 0.32, 'sawtooth', 0.08)
            else if (fid === 'vess') { audioController.playTone(520, 0.07, 'square', 0.07); audioController.playTone(700, 0.07, 'square', 0.06, 0.08) }
            else if (fid === 'riv') { audioController.playSweep(440, 150, 0.34, 'sawtooth', 0.09); audioController.playTone(90, 0.16, 'square', 0.1) }
            else { audioController.playTone(120, 0.18, 'square', 0.1); audioController.playSweep(240, 120, 0.2, 'square', 0.07) }
        }

        let retryTimer = null
        // #11825 — the coin-op decision. The verdict beat plays first (the
        // quote stack gets its old rematch timing, then fades as the card
        // slams in); a loss with an empty budget never sees the card — the
        // run simply ends. Expiry and out-of-budget both land on GAME OVER.
        const armContinue = () => {
            continueAt = performance.now()
            continueUntil = continueAt + CONTINUE_MS
            continueBeep = -1
            if (quote) quoteT = Math.min(quoteT, 40) // the verdict stack fades under the card
            audioController.playTone(196, 0.18, 'square', 0.13)
            audioController.playTone(147, 0.26, 'square', 0.11, 0.14)
        }
        const doContinue = () => {
            if (continuesLeft <= 0) { doGameOver(); return }
            continuesLeft--
            continueAt = 0; continueUntil = 0; continueBeep = -1
            // coin-in: the ladder-win arpeggio's rising thirds, quicker and drier
            ;[0, 4, 7, 12].forEach((semi, i) => setTimeout(() => audioController.playTone(440 * Math.pow(2, semi / 12), 0.13, 'square', 0.09), i * 85))
            startFight(undefined, 'cpu') // the same rung, the same matchup, full health
        }
        const doGameOver = () => {
            continueAt = 0; continueUntil = 0; continueBeep = -1
            audioController.playSweep(220, 55, 0.9, 'sawtooth', 0.15)
            audioController.playTone(110, 0.5, 'square', 0.12, 0.3)
            shake = Math.max(shake, 10)
            setSc('gameover')
        }
        const watchPhase = (m, prevPhase, prevRound) => {
            // dedupe by round, not by the fight→ko transition: the harness's
            // forceKO() sets the phase between ticks, so prevPhase is already
            // 'ko' and the transition test would skip the K.O. fx + quotes
            if (m.phase === 'ko' && koFxRound !== m.round) {
                koFxRound = m.round
                audioController.playSweep(200, 50, 0.7, 'sawtooth', 0.16)
                audioController.playNoise(0.32, 0.2)
                audioController.playFilteredNoise(1.1, 0.16, 480)
                shake = Math.max(shake, 14); flashT = Math.max(flashT, 18)
                bannerText = m.banner; bannerT = 130
                const q = koQuotes(m, { finish: finishJustLanded })
                if (q) {
                    quote = q; quoteT = 140; quoteMax = 140
                    quoteSubAt = performance.now() + 520; subFired = false; subFrames = 0; koLog = []
                    if (q.judge === 'PERFECT' && stageFx) stageFx.flareUntil = performance.now() + 500
                }
                finishJustLanded = false
                const wf = m.fighters.find((f) => f.st === 'win')
                if (wf) {
                    koSting(wf.def.id)
                    koHold = { startedAt: performance.now(), name: wf.def.name, tag: wf.def.tag, by: wf === m.fighters[0] ? 0 : 1, round: m.round }
                }
            } else if (m.phase === 'fight' && prevPhase === 'intro') {
                bannerText = 'FIGHT!'; bannerT = 50
                const iq = introQuotes(BY_ID[p1Char], BY_ID[p2Char])
                if (iq) { quote = iq; quoteT = 60; quoteMax = 60 }
                audioController.playTone(660, 0.12, 'square', 0.1)
                setTimeout(() => audioController.playTone(440, 0.16, 'square', 0.1), 140)
            } else if (m.phase === 'intro' && prevRound < m.round) {
                bannerText = m.banner; bannerT = 110
                quoteSubAt = null
                finishJustLanded = false
                audioController.playTone(494, 0.1, 'square', 0.08)
            }
            if (m.phase === 'done' && prevPhase !== 'done') {
                const won = m.winner === 0
                const q = koQuotes(m)
                if (q) {
                    quote = q; quoteT = 240; quoteMax = 240
                    quoteSubAt = performance.now() + 700; subFired = false; subFrames = 0; koLog = []
                }
                if (mode === 'cpu') {
                    if (won && ladderIdx < LADDER.length - 1) {
                        audioController.playTone(587, 0.12, 'square', 0.1)
                        setTimeout(() => audioController.playTone(784, 0.16, 'square', 0.1), 130)
                        retryTimer = setTimeout(() => {
                            if (screenRef.current === 'play' && gs.phase === 'done') {
                                ladderIdx++
                                p2Char = LADDER[ladderIdx]
                                startFight(undefined, 'cpu')
                            }
                        }, 2600)
                    } else if (won) {
                        seatOff(false) // #1637 the ladder is won — hands off
                        ;[0, 3, 7, 10].forEach((semi, i) => setTimeout(() => audioController.playTone(440 * Math.pow(2, semi / 12), 0.2, 'sawtooth', 0.1), i * 130))
                        // #11872 — capture the winner before the attract demo
                        // re-seats riv/krax behind the card; arm the roll call.
                        champWinner = p1Char
                        champT = 0; champBeat = -1; champStung = false
                        setSc('champion')
                        attractDemo()
                    } else {
                        // #11825 — the loss used to silently rematch at full
                        // health; now the verdict beat hands over to the
                        // stakes: the CONTINUE card (budget left) or GAME OVER
                        // (none left).
                        audioController.playSweep(360, 100, 0.5, 'sawtooth', 0.1)
                        retryTimer = setTimeout(() => {
                            if (screenRef.current !== 'play' || !gs || gs.phase !== 'done') return
                            if (continuesLeft > 0) armContinue()
                            else doGameOver()
                        }, 2600)
                    }
                } else if (mode === 'local') {
                    retryTimer = setTimeout(() => {
                        if (screenRef.current === 'play' && gs.phase === 'done') { p2Picked = false; attractDemo() }
                    }, 3400)
                }
            }
        }

        // ---- HUD ------------------------------------------------------------------------
        const hex = (n) => `#${n.toString(16).padStart(6, '0')}`
        const rgba = (n, a) => `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a.toFixed(2)})` // #11872 accent colours with an alpha envelope
        const drawHud = (W, H) => {
            hctx.clearRect(0, 0, W, H)
            if (pickLine && pickLine.t > 0) pickLine.t--
            if (arrived.t > 0) arrived.t--
            const scr = screenRef.current
            if (!gs) return
            const f = gs.fighters
            if (koHold && (performance.now() - koHold.startedAt > KO_HOLD_MS || (gs.phase !== 'ko' && gs.phase !== 'done'))) koHold = null
            const ui = (px) => { hctx.font = `bold ${px}px "Arial Black", "Courier New", monospace` }

            if (scr === 'play' || scr === 'champion' || scr === 'gameover') {
                const bw = W * 0.36, bh = Math.max(14, H * 0.04), by = H * 0.05
                for (let i = 0; i < 2; i++) {
                    const x = i === 0 ? W * 0.03 : W - W * 0.03 - bw
                    const maxHp = f[i].def.hp || 100
                    const frac = Math.max(0, f[i].hp) / maxHp
                    lagHp[i] = frac < lagHp[i] ? lagHp[i] - 0.004 : frac
                    hctx.fillStyle = '#101018'; hctx.fillRect(x - 4, by - 4, bw + 8, bh + 8)
                    hctx.strokeStyle = '#54586a'; hctx.lineWidth = 2; hctx.strokeRect(x - 4, by - 4, bw + 8, bh + 8)
                    const lagW = bw * Math.max(0, Math.min(1, lagHp[i]))
                    hctx.fillStyle = '#8a1f1f'
                    hctx.fillRect(i === 0 ? x : x + bw - lagW, by, lagW, bh)
                    const grad = hctx.createLinearGradient(0, by, 0, by + bh)
                    grad.addColorStop(0, frac > 0.3 ? '#ffd23e' : '#ff7a3c')
                    grad.addColorStop(1, frac > 0.3 ? '#e08a1e' : '#c22a1c')
                    hctx.fillStyle = grad
                    const w = bw * frac
                    hctx.fillRect(i === 0 ? x : x + bw - w, by, w, bh)
                    if (chipFx[i] > 0) {
                        chipFx[i]--
                        hctx.fillStyle = `rgba(255,240,225,${(chipFx[i] / 20 * 0.45).toFixed(2)})`
                        hctx.fillRect(x, by, bw, bh)
                    }
                    ui(Math.max(11, H * 0.024))
                    hctx.textAlign = i === 0 ? 'left' : 'right'
                    hctx.fillStyle = '#e8e6f0'
                    hctx.fillText(f[i].def.name, i === 0 ? x : x + bw, by + bh + Math.max(15, H * 0.03))
                    hctx.fillStyle = '#7a8098'
                    ui(Math.max(8, H * 0.015))
                    hctx.fillText(f[i].def.tag, i === 0 ? x : x + bw, by + bh + Math.max(28, H * 0.052))
                    const star = Math.max(5, H * 0.009)
                    for (let wn = 0; wn < gs.rounds; wn++) {
                        hctx.fillStyle = wn < f[i].wins ? '#ffd23e' : '#31364a'
                        hctx.beginPath(); hctx.arc(i === 0 ? x + bw + star * 2 + wn * star * 2.4 : x - star * 2 - wn * star * 2.4, by + star, star, 0, Math.PI * 2); hctx.fill()
                    }
                    const mw = W * 0.28, mhh = Math.max(7, H * 0.016), my = H * 0.9
                    const mx = i === 0 ? W * 0.03 : W - W * 0.03 - mw
                    hctx.fillStyle = '#141018'; hctx.fillRect(mx, my, mw, mhh)
                    hctx.fillStyle = f[i].meter >= 100 ? '#ff5a3c' : '#7a4aff'
                    hctx.fillRect(i === 0 ? mx : mx + mw - mw * (f[i].meter / 100), my, mw * (f[i].meter / 100), mhh)
                    if (f[i].meter >= 100) {
                        ui(Math.max(10, H * 0.02))
                        hctx.fillStyle = `rgba(255,90,60,${(0.55 + 0.45 * Math.sin(gs.tick * 0.22)).toFixed(2)})`
                        hctx.textAlign = i === 0 ? 'left' : 'right'
                        hctx.fillText('FINISH READY', i === 0 ? mx : mx + mw, my - 5)
                    }
                    // guard-crush gauge: a thin strip above the meter — calm teal
                    // while full, flashing red as it nears empty (guard about to
                    // break), dead-empty and red while the guard is crushed.
                    const gh = Math.max(4, H * 0.009), gy = my - gh - 5
                    const gfrac = Math.max(0, Math.min(1, f[i].guard / 100))
                    const crushed = f[i].st === 'crush'
                    hctx.fillStyle = crushed ? '#3a0f14' : '#0d1517'
                    hctx.fillRect(i === 0 ? mx : mx + mw - mw, gy, mw, gh)
                    hctx.fillStyle = crushed ? '#ff5a3c' : (gfrac < 0.28 ? (Math.sin(gs.tick * 0.5) > 0 ? '#ff5a3c' : '#c22a1c') : '#39d8c8')
                    hctx.fillRect(i === 0 ? mx : mx + mw - mw * gfrac, gy, mw * gfrac, gh)
                    if (shimmerFx[i] > 0) {
                        shimmerFx[i]--
                        const sk = guardShimmer(shimmerFx[i] / SHIMMER_FRAMES)
                        hctx.fillStyle = `rgba(150,235,255,${(sk.a * 0.5).toFixed(2)})`
                        hctx.fillRect(mx, gy, mw, gh)
                        const swx = mx + mw * sk.sweep
                        hctx.fillStyle = `rgba(235,255,250,${sk.a.toFixed(2)})`
                        hctx.fillRect(Math.min(mx + mw - 3, Math.max(mx, swx - 1.5)), gy - 1, 3, gh + 2)
                    }
                    if (shatterFx[i] > 0) {
                        shatterFx[i]--
                        const bk = guardShatter(shatterFx[i] / SHATTER_FRAMES)
                        hctx.fillStyle = `rgba(255,255,255,${bk.a.toFixed(2)})`
                        hctx.fillRect(mx, gy, mw, gh)
                        hctx.strokeStyle = `rgba(90,20,30,${bk.a.toFixed(2)})`
                        hctx.lineWidth = 1
                        for (let cr = 0; cr < bk.ticks; cr++) {
                            const cx2 = mx + mw * ((cr + 0.5) / bk.ticks)
                            hctx.beginPath(); hctx.moveTo(cx2 - 2, gy + gh + 1); hctx.lineTo(cx2 + 2, gy - 1); hctx.stroke()
                        }
                    }
                    if (comboFx[i] > 0) {
                        comboFx[i]--
                        const pop = comboFx[i] > 54 ? 1 + (comboFx[i] - 54) / 40 : 1
                        ui(Math.max(16, H * 0.034) * pop)
                        hctx.textAlign = 'center'
                        const tier = comboVal[i] >= 6 ? '#ff5a3c' : comboVal[i] >= 4 ? '#b07aff' : '#ffd23e'
                        const r = parseInt(tier.slice(1, 3), 16), g = parseInt(tier.slice(3, 5), 16), b = parseInt(tier.slice(5, 7), 16)
                        hctx.fillStyle = `rgba(${r},${g},${b},${Math.min(1, comboFx[i] / 30).toFixed(2)})`
                        hctx.fillText(`${comboVal[i]} HIT COMBO`, i === 0 ? W * 0.22 : W * 0.78, H * 0.3)
                    }
                }
                ui(Math.max(22, H * 0.05))
                hctx.textAlign = 'center'
                hctx.fillStyle = '#0b0b12'
                hctx.fillRect(W / 2 - Math.max(30, W * 0.033), by - 4, Math.max(60, W * 0.066), bh + 8)
                hctx.strokeStyle = '#54586a'; hctx.strokeRect(W / 2 - Math.max(30, W * 0.033), by - 4, Math.max(60, W * 0.066), bh + 8)
                hctx.fillStyle = gs.timer <= 600 && gs.phase === 'fight' ? '#ff5a3c' : '#fff'
                hctx.fillText(String(Math.max(0, Math.ceil(gs.timer / 60))).padStart(2, '0'), W / 2, by + bh)
                if (bannerT > 0) {
                    bannerT--
                    ui(Math.max(34, H * 0.09))
                    hctx.textAlign = 'center'
                    hctx.strokeStyle = 'rgba(10,6,10,0.9)'; hctx.lineWidth = Math.max(3, H * 0.008)
                    hctx.fillStyle = `rgba(255,240,230,${Math.min(1, bannerT / 20 + 0.4).toFixed(2)})`
                    hctx.strokeText(bannerText, W / 2, H * 0.42)
                    hctx.fillText(bannerText, W / 2, H * 0.42)
                }
                if (pickLine && pickLine.t > 0 && gs.phase === 'intro') {
                    ui(Math.max(13, H * 0.03))
                    hctx.textAlign = 'center'
                    hctx.strokeStyle = 'rgba(8,5,8,0.92)'; hctx.lineWidth = Math.max(2, H * 0.006)
                    hctx.fillStyle = `rgba(255,246,232,${Math.min(1, pickLine.t / 30 + 0.25).toFixed(2)})`
                    hctx.strokeText(pickLine.text, W / 2, H * 0.72)
                    hctx.fillText(pickLine.text, W / 2, H * 0.72)
                }
                if (finishFx > 0) {
                    finishFx--
                    ui(Math.max(20, H * 0.052))
                    hctx.textAlign = 'center'
                    hctx.fillStyle = `rgba(255,64,48,${Math.min(1, finishFx / 60).toFixed(2)})`
                    hctx.fillText(finishText, W / 2, H * 0.54)
                }
                if (koHold) {
                    const el = performance.now() - koHold.startedAt
                    const slide = Math.max(0, Math.min(1, el / 160, (KO_HOLD_MS - el) / 160))
                    const barH = H * 0.11 * slide
                    hctx.fillStyle = '#050408'
                    hctx.fillRect(0, 0, W, barH)
                    hctx.fillRect(0, H - barH, W, barH)
                    hctx.strokeStyle = `rgba(89,224,200,${(0.55 * slide).toFixed(2)})`
                    hctx.lineWidth = Math.max(1, H * 0.004)
                    hctx.beginPath(); hctx.moveTo(0, barH - 1); hctx.lineTo(W, barH - 1); hctx.stroke()
                    hctx.beginPath(); hctx.moveTo(0, H - barH + 1); hctx.lineTo(W, H - barH + 1); hctx.stroke()
                    if (slide > 0.5) {
                        ui(Math.max(17, H * 0.04))
                        hctx.textAlign = 'center'
                        hctx.strokeStyle = 'rgba(10,6,10,0.9)'; hctx.lineWidth = Math.max(3, H * 0.007)
                        const cardY = H - barH - Math.max(12, H * 0.028)
                        hctx.strokeText(`${koHold.name} WINS ROUND ${koHold.round}`, W / 2, cardY)
                        hctx.fillStyle = '#ffd23e'
                        hctx.fillText(`${koHold.name} WINS ROUND ${koHold.round}`, W / 2, cardY)
                        ui(Math.max(9, H * 0.018))
                        hctx.fillStyle = `rgba(190,195,215,${Math.min(1, slide).toFixed(2)})`
                        hctx.fillText(`"${koHold.tag}"`, W / 2, cardY + Math.max(18, H * 0.036))
                    }
                }
                if (quoteT > 0 && quote) {
                    quoteT--
                    if (quote.a) {
                        ui(Math.max(15, H * 0.034))
                        hctx.textAlign = 'center'
                        const alpha = Math.min(1, quoteT / 24 + 0.12)
                        hctx.strokeStyle = 'rgba(8,5,8,0.92)'; hctx.lineWidth = Math.max(2, H * 0.006)
                        hctx.fillStyle = `rgba(255,246,232,${alpha.toFixed(2)})`
                        hctx.strokeText(quote.a, W / 2, H * 0.59)
                        hctx.fillText(quote.a, W / 2, H * 0.59)
                    }
                    // #2148 — the judge badge: why this round was dirty.
                    // A finisher-KO already prints the move name at H*0.54, so
                    // the badge lifts above it while that cinematic holds.
                    if (quote.judge) {
                        ui(Math.max(12, H * 0.026))
                        hctx.textAlign = 'center'
                        const jcol = quote.judge === 'PERFECT' ? 'rgba(255,210,62,' : quote.judge === 'CLUTCH' ? 'rgba(255,154,60,' : 'rgba(255,64,48,'
                        const jy = finishFx > 0 ? H * 0.47 : H * 0.53
                        // #2158 — the verdict SLAMS in: 7 frames of scale-down
                        // (2.3x -> 1x, ease-out) plus a full-screen tint flash
                        // in the judge's own colour, like the arcade punch-in.
                        const jp = Math.max(0, Math.min(1, (quoteMax - quoteT) / 7))
                        const jsc = 1 + 1.3 * Math.pow(1 - jp, 2)
                        judgeFlash = { s: jsc, a: 0.16 * (1 - jp) }
                        if (judgeFlash.a > 0) { hctx.fillStyle = jcol + judgeFlash.a.toFixed(3) + ')'; hctx.fillRect(0, 0, W, H) }
                        hctx.save()
                        hctx.translate(W / 2, jy)
                        hctx.scale(jsc, jsc)
                        hctx.strokeStyle = 'rgba(8,5,8,0.9)'; hctx.lineWidth = Math.max(2, H * 0.005)
                        hctx.fillStyle = jcol + Math.min(1, quoteT / 140 + 0.25).toFixed(2) + ')'
                        hctx.strokeText(`${quote.judge}!`, 0, 0)
                        hctx.fillText(`${quote.judge}!`, 0, 0)
                        hctx.restore()
                    } else judgeFlash = null
                    // taunt-on-win: the winner's shout in their own accent,
                    // popping in just under the win line.
                    if (quote.taunt) {
                        ui(Math.max(13, H * 0.028))
                        hctx.textAlign = 'center'
                        const hex = '#' + Number(quote.accent || 0x59e0c8).toString(16).padStart(6, '0')
                        hctx.strokeStyle = 'rgba(8,5,8,0.9)'; hctx.lineWidth = Math.max(2, H * 0.005)
                        hctx.strokeText(`"${quote.taunt}"`, W / 2, H * 0.635)
                        hctx.fillStyle = hex
                        hctx.fillText(`"${quote.taunt}"`, W / 2, H * 0.635)
                    }
                    if (quote.b) {
                        ui(Math.max(15, H * 0.034))
                        hctx.textAlign = 'center'
                        hctx.strokeStyle = 'rgba(8,5,8,0.92)'; hctx.lineWidth = Math.max(2, H * 0.006)
                        hctx.fillStyle = `rgba(150,214,200,${Math.min(1, quoteT / 24 + 0.12).toFixed(2)})`
                        hctx.strokeText(quote.b, W / 2, H * 0.675)
                        hctx.fillText(quote.b, W / 2, H * 0.675)
                    }
                    // call and response — the loser's answer (rounds) or the
                    // fight-arc line (match) lands a beat after the taunt, with
                    // a low reply-sting in the loser's own register.
                    const subShow = quote.sub && quoteSubAt != null && performance.now() >= quoteSubAt
                    if (subShow && !subFired) {
                        subFired = true
                        const [r0, r1, rwave] = quote.replyVoice || [160, 120, 'square']
                        audioController.playTone(r0, 0.09, rwave, 0.07)
                        audioController.playTone(r1, 0.14, rwave, 0.06, 0.09)
                    }
                    if (subShow) {
                        ui(Math.max(12, H * 0.026))
                        hctx.textAlign = 'center'
                        hctx.strokeStyle = 'rgba(8,5,8,0.9)'; hctx.lineWidth = Math.max(2, H * 0.005)
                        hctx.fillStyle = `rgba(150,214,200,${Math.min(1, (quoteT + 40) / 40).toFixed(2)})`
                        // #2158 — the answer slides in from the left over ~11
                        // FRAMES (frame-counted, so the feel is identical at any
                        // frame rate) and an accent underline draws on under it,
                        // so the card reads as a conversation, not a stamp.
                        subFrames++
                        const rp = Math.min(1, subFrames / 11)
                        const xe = (1 - rp) * (1 - rp)
                        const sx = W / 2 - W * 0.035 * xe
                        const sy = quote.b ? H * 0.712 : H * 0.675
                        hctx.strokeText(quote.sub, sx, sy)
                        hctx.fillText(quote.sub, sx, sy)
                        const uw = Math.max(60, W * 0.16) * rp
                        const hex2 = '#' + Number(quote.accent || 0x59e0c8).toString(16).padStart(6, '0')
                        hctx.fillStyle = hex2
                        hctx.globalAlpha = 0.85 * rp
                        hctx.fillRect(sx - uw / 2, sy + Math.max(6, H * 0.012), uw, Math.max(2, H * 0.004))
                        hctx.globalAlpha = 1
                    }
                    // #2158 — DEV frame log: the card's own render-frame record
                    // of its entrance juice. CDP polling interval under box load
                    // can straddle whole animations, so the gate reads frames,
                    // not wall samples.
                    if (import.meta.env.DEV) {
                        let wk = null
                        if (rigs) for (const rg of rigs) if (rg.userData && rg.userData.lastSt === 'win' && rg.userData.winK != null) wk = +rg.userData.winK.toFixed(3)
                        koLog.push({
                            wk,
                            js: judgeFlash ? +judgeFlash.s.toFixed(3) : 1,
                            jt: judgeFlash ? +judgeFlash.a.toFixed(3) : 0,
                            fl: stageFx && stageFx.flare ? +stageFx.flare.toFixed(3) : 0,
                            rp: subFrames > 0 ? +Math.min(1, subFrames / 11).toFixed(3) : null,
                        })
                        if (koLog.length > 300) koLog.shift()
                    }
                }
                if (flashT > 0) { flashT--; hctx.fillStyle = `rgba(255,235,220,${(flashT / 60).toFixed(2)})`; hctx.fillRect(0, 0, W, H) }
                if (desync && net.active) {
                    hctx.fillStyle = 'rgba(5,5,10,0.72)'; hctx.fillRect(0, 0, W, H)
                    ui(Math.max(22, H * 0.05))
                    hctx.fillStyle = '#ff5a3c'; hctx.fillText('OUT OF SYNC', W / 2, H * 0.45)
                    ui(Math.max(12, H * 0.024))
                    hctx.fillStyle = '#fff'; hctx.fillText('PRESS SPACE', W / 2, H * 0.55)
                }
            }
            if (scr === 'attract') {
                hctx.fillStyle = 'rgba(5,4,10,0.5)'; hctx.fillRect(0, 0, W, H)
                const pulse = 0.7 + 0.3 * Math.sin(Date.now() / 320)
                uiFit('VIPER PIT', Math.max(40, H * 0.11), W * 0.92)
                hctx.textAlign = 'center'
                hctx.strokeStyle = 'rgba(30,120,110,0.9)'; hctx.lineWidth = Math.max(4, H * 0.012)
                hctx.strokeText('VIPER PIT', W / 2, H * 0.3)
                hctx.fillStyle = '#59e0c8'
                hctx.fillText('VIPER PIT', W / 2, H * 0.3)
                uiFit('NO RULES · NO MERCY · NO BACK-WALK BLOCKING', Math.max(11, H * 0.022), W * 0.94)
                hctx.fillStyle = 'rgba(220,220,235,0.75)'
                hctx.fillText('NO RULES · NO MERCY · NO BACK-WALK BLOCKING', W / 2, H * 0.37)
                ui(Math.max(12, H * 0.024))
                hctx.fillStyle = `rgba(255,255,255,${pulse.toFixed(2)})`
                hctx.fillText('PRESS ANY KEY', W / 2, H * 0.44)
                uiFit(MESSAGES[attractMsg % MESSAGES.length], Math.max(11, H * 0.022), W * 0.94)
                hctx.fillStyle = 'rgba(200,205,225,0.85)'
                hctx.fillText(MESSAGES[attractMsg % MESSAGES.length], W / 2, H * 0.85)
                ui(Math.max(10, H * 0.02))
                hctx.fillStyle = 'rgba(160,165,190,0.8)'
                hctx.fillText(net.active ? `ROOM ${net.code || '····'}` : '1 STREET LADDER     2 LOCAL 2P', W / 2, H * 0.92)
                // #2482 item 4: the marquee advertises the open room — a subtle
                // corner tag while the lobby waits for a challenger (host side).
                if (attractTag({ active: net.active, role: net.role, phase: net.phase })) {
                    ui(Math.max(9, H * 0.018))
                    hctx.textAlign = 'right'
                    hctx.fillStyle = 'rgba(89,224,200,0.8)'
                    hctx.fillText('2P ONLINE READY', W - 14, H * 0.07)
                    hctx.textAlign = 'center'
                }
                // #1637 b30: teach the watch key from the title card — offline
                // only, the wire owns its seats.
                if (!net.active) {
                    ui(Math.max(9, H * 0.018))
                    hctx.fillStyle = 'rgba(89,224,200,0.85)'
                    hctx.fillText('PRESS Y TO WATCH THE PIT', W / 2, H * 0.52)
                }
            }
            if (scr !== 'select' && cardZoom.some((v) => v !== 0)) cardZoom.fill(0)
            if (scr === 'select') {
                ensurePortraits()
                hctx.fillStyle = 'rgba(5,4,10,0.82)'; hctx.fillRect(0, 0, W, H)
                // #2482 items 1+3: the net screen's lines and the guest's locked
                // pick, answered by the pure gateLines helper (hash-safe).
                const gl = net.active
                    ? gateLines({
                        role: net.role, code: net.code, waiting: hostSelect.waiting,
                        guestId: net.role === 'guest' ? myPick.char : null,
                        guestName: net.role === 'guest' && myPick.char ? (BY_ID[myPick.char] || {}).name || null : null,
                    })
                    : null
                const lockedId = gl ? gl.lockedId : null
                const hdr = gl ? gl.header : (p2Picked ? 'PLAYER 2 — CHOOSE' : 'CHOOSE YOUR FIGHTER')
                uiFit(hdr, Math.max(20, H * 0.045), W * 0.92)
                hctx.textAlign = 'center'
                hctx.fillStyle = '#59e0c8'
                hctx.fillText(hdr, W / 2, H * 0.12)
                const total = ROSTER.length
                const cw = Math.min(H * 0.5, (W * 0.94) / (total * 1.06)), ch = cw * 0.78
                // #2172 ease every card toward its zoom target (hovered = 1)
                // every frame; the hovered card is drawn LAST so its enlarged
                // portrait rides over its neighbours instead of under them.
                ROSTER.forEach((rd, i) => {
                    const target = i === cursor ? 1 : 0
                    cardZoom[i] += (target - cardZoom[i]) * 0.22
                    if (Math.abs(cardZoom[i] - target) < 0.01) cardZoom[i] = target
                })
                const drawCard = (rd, i) => {
                    const hovered = i === cursor
                    const z = cardZoom[i]
                    // #2172 the WHOLE tile pops with its zoom — frame, art and
                    // text all scale by zc. Growing only the portrait shoved every
                    // fighter's head through the card frame at full hover (you can
                    // see it on RIV and NYX: the head above the teal border); the
                    // tile contains its portrait at every zoom now, and the hovered
                    // card still reads biggest on a phone.
                    const zc = 1 + 0.16 * z
                    const tw = cw * zc, th = ch * zc
                    const x = W / 2 - (cw * 1.06 * total) / 2 + (i % 5) * (cw * 1.06) - (tw - cw) / 2
                    const y = H * 0.24 - (th - ch) / 2 - ch * 0.02 * z
                    cardRects[i] = { id: rd.id, x, y, w: tw, h: th, textBand: Math.max(28, H * 0.055) * zc + 6 }
                    hctx.fillStyle = '#12121c'; hctx.fillRect(x, y, tw, th)
                    const pt = portraits && portraits[rd.id]
                    if (pt) {
                        // #2482 item 5: hover glow + rim wear the fighter's own accent.
                    if (hovered) { hctx.shadowColor = cardRim(true, rd) + 'bf'; hctx.shadowBlur = Math.max(10, W * 0.014) }
                        // Portrait grows with the tile (12% at full hover) but
                        // stays inside it: th - ph = 0.12*ch*zc - 0.12*ch > 0.
                        // __VIPER_SPILL__ is the harness's prove-fail flag (#2172):
                        // inflate the portrait past the tile and the warm-ink
                        // containment gate must go red.
                        const ps = (0.92 + 0.12 * z) * (globalThis.__VIPER_SPILL__ ? 1.3 : 1)
                        const pw = cw * ps, ph = ch * ps
                        hctx.drawImage(pt, x + tw * 0.5 - pw / 2, y + th * 0.5 - ph / 2 - ch * 0.02 * z, pw, ph)
                        hctx.shadowBlur = 0
                    } else {
                        hctx.fillStyle = hex(rd.color.skin); hctx.fillRect(x + tw * 0.4, y + th * 0.12, tw * 0.2, th * 0.2)
                        hctx.fillStyle = hex(rd.color.top); hctx.fillRect(x + tw * 0.32, y + th * 0.36, tw * 0.36, th * 0.28)
                        hctx.fillStyle = hex(rd.color.accent); hctx.fillRect(x + tw * 0.32, y + th * 0.36, tw * 0.36, th * 0.05)
                        hctx.fillStyle = hex(rd.color.pants); hctx.fillRect(x + tw * 0.36, y + th * 0.64, tw * 0.28, th * 0.1)
                    }
                    hctx.strokeStyle = cardRim(hovered, rd)
                    hctx.lineWidth = hovered ? 3 : 1
                    hctx.strokeRect(x, y, tw, th)
                    // #2482 item 1: the challenger's locked pick wears a double
                    // amber frame + PICKED badge — the arcade prints the choice.
                    if (lockedId === rd.id) {
                        hctx.strokeStyle = '#ffd23c'
                        hctx.lineWidth = 2
                        hctx.strokeRect(x + 3, y + 3, tw - 6, th - 6)
                        ui(Math.max(8, H * 0.015))
                        hctx.textAlign = 'left'
                        hctx.fillStyle = '#ffd23c'
                        hctx.fillText('PICKED', x + 6, y + Math.max(12, H * 0.026))
                        hctx.textAlign = 'center'
                    }
                    // #2482 item 2: the host sees the rival's card light ARRIVED
                    // (alpha fades with the cue, which decays on the frame tick).
                    const cue = arrivalCue(arrived, rd.id)
                    if (cue != null) {
                        hctx.strokeStyle = `rgba(255,255,255,${cue.toFixed(2)})`
                        hctx.lineWidth = 3
                        hctx.strokeRect(x + 2, y + 2, tw - 4, th - 4)
                        hctx.fillStyle = `rgba(255,246,232,${cue.toFixed(2)})`
                        ui(Math.max(9, H * 0.017))
                        hctx.fillText('ARRIVED', x + tw / 2, y - Math.max(6, H * 0.014))
                    }
                    uiFit(rd.name, Math.max(11, H * 0.022) * zc, tw * 0.96)
                    hctx.textAlign = 'center'
                    hctx.fillStyle = '#fff'
                    // #2172 names sit UNDER the tile, arcade-style — the fit fills
                    // the card with the fighter, so a name at 0.85 landed on their
                    // shins and read as a bug in the screenshots.
                    hctx.fillText(rd.name, x + tw / 2, y + th + Math.max(14, H * 0.03) * zc)
                    // #13245: a tag that needs sub-8px to fit the tile is noise,
                    // not text — the hovered card's intro line carries the flavour.
                    if (uiFit(rd.tag, Math.max(8, H * 0.014) * zc, tw * 0.96, 0) >= 8) {
                        hctx.fillStyle = 'rgba(190,195,215,0.85)'
                        hctx.fillText(rd.tag, x + tw / 2, y + th + Math.max(28, H * 0.055) * zc)
                    }
                }
                ROSTER.forEach((rd, i) => { if (i !== cursor) drawCard(rd, i) })
                drawCard(ROSTER[cursor], cursor)
                uiFit(`"${ROSTER[cursor].intro}"`, Math.max(10, H * 0.019), W * 0.94)
                hctx.textAlign = 'center'
                hctx.fillStyle = 'rgba(89,224,200,0.85)'
                // #2172: names/tags now sit under each tile, so the hovered
                // fighter's intro blurb drops below the whole name row.
                hctx.fillText(`"${ROSTER[cursor].intro}"`, W / 2, H * 0.24 + ch + Math.max(52, H * 0.115))
                if (pickLine && pickLine.t > 0) {
                    uiFit(pickLine.text, Math.max(13, H * 0.03), W * 0.9)
                    hctx.strokeStyle = 'rgba(8,5,8,0.92)'; hctx.lineWidth = Math.max(2, H * 0.006)
                    hctx.fillStyle = `rgba(255,246,232,${Math.min(1, pickLine.t / 30 + 0.2).toFixed(2)})`
                    hctx.strokeText(pickLine.text, W / 2, H * 0.74)
                    hctx.fillText(pickLine.text, W / 2, H * 0.74)
                }
                const modeLine = gl ? gl.bottom
                    : `MODE: ${mode === 'local' ? (p2Picked ? 'P2 PICK' : 'P1 PICK') : 'STREET LADDER'} — 1/2 SWITCH · ARROWS · SPACE`
                uiFit(modeLine, Math.max(11, H * 0.021), W * 0.94)
                hctx.textAlign = 'center'
                // #2482 item 3: the WAITING/AWAITING line breathes (the attract
                // shimmer law, slower) — presentation-only, hashes never see it.
                hctx.fillStyle = gl && gl.pulse ? `rgba(255,255,255,${awaitingPulse(Date.now()).toFixed(2)})` : 'rgba(255,255,255,0.9)'
                hctx.fillText(modeLine, W / 2, H * 0.92)
                uiFit('EACH FIGHTER OWNS A FINISHING MOVE — FULL BAR, DOWN-BACK-DOWN-FORWARD + PUNCH', Math.max(9, H * 0.017), W * 0.94)
                hctx.fillStyle = 'rgba(140,145,170,0.9)'
                hctx.fillText('EACH FIGHTER OWNS A FINISHING MOVE — FULL BAR, DOWN-BACK-DOWN-FORWARD + PUNCH', W / 2, H * 0.965)
            }
            if (scr === 'champion') {
                // #11872 — the champion payoff: the roll call first (each fallen
                // fighter gets an exit moment on their rung — name in accent,
                // lose line in their own voice register), then the KING OF THE
                // PIT card rises with the winner's win line. Any key/tap skips
                // the roll call; the card exits like GAME OVER.
                champT++
                hctx.fillStyle = 'rgba(5,4,10,0.6)'; hctx.fillRect(0, 0, W, H)
                hctx.textAlign = 'center'
                if (champT <= ROLL_AT) {
                    const bi = Math.min(LADDER.length - 1, Math.floor((champT - 1) / ROLL_BEAT))
                    const def = BY_ID[LADDER[bi]]
                    if (bi !== champBeat) {
                        champBeat = bi
                        const vn = voiceNotes(def) // the fighter's own register, like the KO replies
                        audioController.playTone(vn[0], 0.09, def.voice.wave, 0.09)
                        setTimeout(() => audioController.playTone(vn[2], 0.13, def.voice.wave, 0.08), 110)
                    }
                    const bt = champT - 1 - bi * ROLL_BEAT
                    const a = Math.max(0, Math.min(1, Math.min(bt / 10, (ROLL_BEAT - bt) / 8)))
                    uiFit(`RUNG ${bi + 1} OF ${LADDER.length}`, Math.max(12, H * 0.024), W * 0.94)
                    hctx.fillStyle = `rgba(140,145,170,${(a * 0.9).toFixed(2)})`
                    hctx.fillText(`RUNG ${bi + 1} OF ${LADDER.length}`, W / 2, H * 0.36)
                    uiFit(def.name, Math.max(24, H * 0.055), W * 0.9)
                    hctx.fillStyle = rgba(def.color.accent, a)
                    hctx.fillText(def.name, W / 2, H * 0.46)
                    uiFit(`"${def.lose}"`, Math.max(13, H * 0.027), W * 0.94)
                    hctx.fillStyle = `rgba(255,246,232,${(a * 0.92).toFixed(2)})`
                    hctx.fillText(`"${def.lose}"`, W / 2, H * 0.55)
                } else {
                    const wd = BY_ID[champWinner] || ROSTER[0]
                    if (!champStung) {
                        champStung = true
                        const vn = voiceNotes(wd) // the winner answers in their own register
                        audioController.playTone(vn[0], 0.12, wd.voice.wave, 0.1)
                        setTimeout(() => audioController.playTone(vn[1], 0.14, wd.voice.wave, 0.1), 130)
                        setTimeout(() => audioController.playTone(vn[0] * 2, 0.22, wd.voice.wave, 0.09), 270)
                    }
                    const tIn = Math.min(1, (champT - ROLL_AT) / 16)
                    const ease = 1 - Math.pow(1 - tIn, 3) // the card rises into place
                    // the title clamps to the canvas width — 15 chars of Arial
                    // Black overflow a 390px phone at the height-driven size
                    ui(Math.min(Math.max(28, H * 0.07), W * 0.078))
                    hctx.fillStyle = rgba(0x59e0c8, ease)
                    hctx.fillText('KING OF THE PIT', W / 2, H * (0.4 + 0.06 * (1 - ease)))
                    uiFit(`${wd.name} SURVIVES THE NIGHT`, Math.max(13, H * 0.026), W * 0.94)
                    hctx.fillStyle = `rgba(255,255,255,${ease.toFixed(2)})`
                    hctx.fillText(`${wd.name} SURVIVES THE NIGHT`, W / 2, H * 0.5)
                    uiFit(`"${wd.win}"`, Math.max(12, H * 0.024), W * 0.94)
                    hctx.fillStyle = rgba(wd.color.accent, ease)
                    hctx.fillText(`"${wd.win}"`, W / 2, H * 0.565)
                    ui(Math.max(10, H * 0.019))
                    hctx.fillStyle = `rgba(140,145,170,${(ease * 0.9).toFixed(2)})`
                    hctx.fillText('PRESS ANY KEY', W / 2, H * 0.66)
                }
            }
            if (scr === 'play' && continueAt > 0) {
                // #11825 — the CONTINUE card: slams in over the frozen fight
                // (the judge's scale-down law), the countdown pops each second
                // and climbs to gold in the last three. The verdict stack
                // faded out as the card armed; the budget line names the
                // coin-op decision: any key or tap inserts the continue.
                const nowMs = performance.now()
                const remainMs = Math.max(0, continueUntil - nowMs)
                const remainS = Math.max(0, Math.ceil(remainMs / 1000))
                const tIn = Math.min(1, (nowMs - continueAt) / 220)
                const zc = 1.9 - 0.9 * tIn * tIn
                hctx.fillStyle = 'rgba(5,4,10,0.55)'
                hctx.fillRect(0, 0, W, H)
                hctx.textAlign = 'center'
                hctx.strokeStyle = 'rgba(8,5,8,0.92)'
                hctx.lineWidth = Math.max(2, H * 0.006)
                const cpx = uiFit('CONTINUE?', Math.max(26, H * 0.068), W * 0.9)
                ui(cpx * zc)
                hctx.strokeText('CONTINUE?', W / 2, H * 0.27)
                hctx.fillStyle = '#ff4030'
                hctx.fillText('CONTINUE?', W / 2, H * 0.27)
                const tickPop = 1 + 0.22 * ((remainMs % 1000) / 1000)
                ui(Math.max(50, H * 0.16) * tickPop)
                hctx.strokeText(String(remainS), W / 2, H * 0.47)
                hctx.fillStyle = remainS <= 3 ? '#ffd23e' : '#fff'
                hctx.fillText(String(remainS), W / 2, H * 0.47)
                if (tIn >= 1) {
                    const bl = `${continuesLeft} CONTINUE${continuesLeft === 1 ? '' : 'S'} LEFT — ANY KEY OR TAP`
                    uiFit(bl, Math.max(11, H * 0.022), W * 0.94)
                    hctx.strokeText(bl, W / 2, H * 0.6)
                    hctx.fillStyle = 'rgba(255,246,232,0.92)'
                    hctx.fillText(bl, W / 2, H * 0.6)
                }
            }
            if (scr === 'gameover') {
                // #11825 — GAME OVER mirrors the champion card: the run's end
                // is printed as loud as its beginning, over the frozen fight.
                hctx.fillStyle = 'rgba(5,4,10,0.6)'; hctx.fillRect(0, 0, W, H)
                uiFit('GAME OVER', Math.max(28, H * 0.07), W * 0.92)
                hctx.textAlign = 'center'
                hctx.fillStyle = '#ff4030'
                hctx.fillText('GAME OVER', W / 2, H * 0.4)
                const fallLine = `${(BY_ID[p1Char] || ROSTER[0]).name} FALLS AT RUNG ${ladderIdx + 1} OF ${LADDER.length}`
                uiFit(fallLine, Math.max(13, H * 0.026), W * 0.94)
                hctx.fillStyle = '#fff'
                hctx.fillText(fallLine, W / 2, H * 0.5)
                hctx.fillText('PRESS ANY KEY', W / 2, H * 0.62)
            }
            if (paused && scr === 'play') {
                hctx.fillStyle = 'rgba(4,3,8,0.45)'; hctx.fillRect(0, 0, W, H)
            }
        }

        // ---- resize ----------------------------------------------------------------------
        const resize = () => {
            const cw = wrap.clientWidth || 960, chh = wrap.clientHeight || 540
            const dpr = Math.min(2, window.devicePixelRatio || 1)
            const w = Math.round(cw * dpr), h = Math.round(chh * dpr)
            gl.width = w; gl.height = h
            hud.width = w; hud.height = h
            gl.style.width = hud.style.width = `${cw}px`
            gl.style.height = hud.style.height = `${chh}px`
            scene.resize(w, h)
        }
        resize()
        window.addEventListener('resize', resize)

        // ---- loop --------------------------------------------------------------------------
        let dbg = null
        const loop = (now) => {
            if (!alive) return
            raf = requestAnimationFrame(loop)
            if (!last) last = now
            const dt = Math.min(120, now - last)
            last = now
            acc += dt
            let steps = 0
            const scr = screenRef.current
            attractT += dt
            if (attractT > 3000) { attractT = 0; attractMsg++ }
            // KO freeze slow-mo: the freeze steps at half speed so the finish
            // lands cinematically — the engine itself is untouched (a tick is a
            // tick; only wall-clock consumption is throttled, like the cine).
            const slow = !!(koHold && gs && gs.phase === 'ko' && now - koHold.startedAt < KO_SLOW_MS)
            if (slow && (slowFlip = !slowFlip)) acc = Math.min(acc, SIM_MS - 0.5)
            while (acc >= SIM_MS && steps < 5) {
                acc -= SIM_MS
                steps++
                if (contractHoldsLoop()) { acc = 0; break }
                if (scr === 'attract' && gs) {
                    step(gs, [emptyPad(), emptyPad()])
                    if (gs.phase === 'done') attractDemo()
                } else if (scr === 'play' && !pausedRef.current && !desyncRef.current && gs) {
                    const prevPhase = gs.phase, prevRound = gs.round
                    const pads = livePads()
                    if (pads) {
                        const preSwing = gs.fighters.map((f) => f.st + ':' + f.move)
                        step(gs, pads)
                        if (mode === 'online' && gs.tick % HASH_EVERY === 0) {
                            const h = matchHash(gs)
                            oursH.set(gs.tick, h)
                            netSend('hs', { k: gs.tick, h })
                            if (peerH.has(gs.tick) && peerH.get(gs.tick) !== h) { desyncRef.current = true; setDesync(true) }
                        }
                        hearEvents(gs)
                        hearSwings(gs, preSwing)
                        watchPhase(gs, prevPhase, prevRound)
                    }
                }
            }
            // #11825 — the CONTINUE clock: one beep per second (the last
            // three climb to gold), pause holds the deadline, zero ends the
            // run at GAME OVER. Wall-clock driven like the rest of the juice.
            if (continueAt > 0 && screenRef.current === 'play') {
                if (pausedRef.current) continueUntil += dt
                else {
                    const remainS = Math.max(0, Math.ceil((continueUntil - now) / 1000))
                    if (remainS !== continueBeep) {
                        continueBeep = remainS
                        if (remainS > 0) audioController.playTone(remainS <= 3 ? 880 : 587, 0.07, 'square', remainS <= 3 ? 0.12 : 0.07)
                    }
                    if (now >= continueUntil) doGameOver()
                }
            }
            if (shake > 0) shake *= 0.88
            // FINISH cinematic: the signature finish plays out as a multi-beat
            // sequence over the KO freeze — a camera punch-in, a per-beat blow,
            // and the loser scripted through the fighter's beats. Presentation
            // only (wall-clock driven), so the engine + netplay hashes are untouched.
            cine = null
            if (finishCine && scr === 'play') {
                const beats = finishCine.beats
                const ACTIVE0 = 140, BEAT_MS = 250
                const endAt = finishCine.startedAt + ACTIVE0 + beats.length * BEAT_MS
                if (now >= endAt) {
                    finishCine = null
                } else {
                    const t = now - finishCine.startedAt
                    if (t >= ACTIVE0) {
                        const i = Math.min(beats.length - 1, Math.floor((t - ACTIVE0) / BEAT_MS))
                        const isLast = i === beats.length - 1
                        if (finishCine.fired !== i) {
                            finishCine.fired = i
                            const v = gs.fighters[1 - finishCine.by]
                            if (i === 0) { audioController.playTone(96, 0.08, 'square', 0.13); audioController.playNoise(0.05, 0.15) }
                            else if (!isLast) { audioController.playSweep(240, 540, 0.12, 'sawtooth', 0.11); audioController.playNoise(0.06, 0.17) }
                            else { audioController.playSweep(330, 70, 0.32, 'sawtooth', 0.17); audioController.playNoise(0.28, 0.27) }
                            shake = Math.max(shake, 8 + i * 5)
                            scene.spark(v.x, 1.5, 0xff6a30)
                        }
                        const k = Math.max(0, Math.min(1, (now - (finishCine.startedAt + ACTIVE0 + i * BEAT_MS)) / BEAT_MS))
                        cine = { side: 1 - finishCine.by, kind: beats[i], k, zoom: (1.0 + i * 0.5) * Math.sin(Math.PI * k) }
                    }
                }
            }
            if (!cine && koHold && gs && gs.phase === 'ko') {
                const ke = Math.min(1, (now - koHold.startedAt) / KO_HOLD_MS)
                cine = { side: -1, kind: null, k: 0, zoom: 0.8 * Math.min(1, ke * 3) * Math.min(1, (1 - ke) * 2.5) }
            }
            if (gs && stageFx && rigs) {
                scene.sync(gs, rigs, stageFx, now / 1000, shake > 0.4 ? shake * 0.02 : 0, cine)
                scene.render()
            }
            drawHud(hud.width, hud.height)
        }

        raf = requestAnimationFrame(loop)

        // ---- dev hooks -----------------------------------------------------------------------
        if (import.meta.env.DEV) {
            window.__viperPitTest = {
                get state() { return gs ? { phase: gs.phase, tick: gs.tick, screen: screenRef.current, mode, bed: audioController.music ? audioController.music.track : null, x: gs.fighters.map((f) => +f.x.toFixed(2)), hp: gs.fighters.map((f) => f.hp), wins: gs.fighters.map((f) => f.wins), st: gs.fighters.map((f) => f.move || f.st) } : null },
                setChars(a, b) { p1Char = a; p2Char = b; startFight(7, mode === 'cpu' ? 'cpu' : mode) },
                start() { startFight(7, 'cpu') },
                koP2() { if (gs) forceKO(gs, 0) },
                // #13245 — the overlay fit law as data: the check calls this on
                // a phone viewport and proves long lines shrink to the width.
                fit(text, px, maxW, floor = 8) { return uiFit(text, px, maxW, floor) },
                finisherReady() { if (gs) { gs.fighters[0].meter = 100; gs.fighters[1].hp = Math.min(gs.fighters[1].hp, 25) } },
                stage(i) { startFight(i, 'cpu', i) },
                // #11853 — jump the ladder to any rung (QA: the climb's arena
                // law is checkable without playing four matches first).
                rung(n) {
                    ladderIdx = Math.max(0, Math.min(LADDER.length - 1, n | 0))
                    p2Char = LADDER[ladderIdx]
                    startFight(undefined, 'cpu')
                },
                // #11872 — the champion payoff beat: t counts frames on the
                // champion screen, beat is the roll-call rung, stung says the
                // card fired, winner is the captured fighter id.
                champ: () => ({ t: champT, beat: champBeat, stung: champStung, winner: champWinner }),
                // #1637 b30 watchcheck pilot drives these.
                watching: () => watchingRef.current,
                probe: () => (gs ? { phase: gs.phase, tick: gs.tick, screen: screenRef.current, x: gs.fighters.map((f) => +f.x.toFixed(2)), hp: gs.fighters.map((f) => Math.round(f.hp)), wins: gs.fighters.map((f) => f.wins), done: gs.phase === 'done' } : null),
                watchSfx: watchSfxLog,
                sweep() { if (stageFx && stageFx.sweep) stageFx.sweep.force = performance.now() / 1000 },
                selectInfo() {
                    return {
                        cursor,
                        id: ROSTER[cursor] ? ROSTER[cursor].id : null,
                        portraits: portraits ? Object.keys(portraits).length : 0,
                        line: pickLine && pickLine.t > 0 ? pickLine.text : null,
                        zoom: cardZoom[cursor] || 0,
                    }
                },
                zoomOf(i) { return cardZoom[i | 0] ?? 0 },
                hover(d) { hoverSelect(d | 0) },
                pick() { atSelect() },
                // #2476 net-select gate probe: seat characters + gate posture,
                // so the harness can watch the deferral and the release.
                netState() {
                    return {
                        role: net.role, phase: net.phase, code: net.code,
                        waiting: hostSelect.waiting,
                        chars: [p1Char, p2Char],
                        screen: screenRef.current,
                        gate: hostSelect.state,
                        rphase: net.room ? net.room.phase : '-',
                        seats: net.seats.slice(),
                        wsState: ws ? ws.readyState : -1,
                        sentPicks: sentPicks.n,
                        recvPicks: recvPicks.n,
                        lastSendOk: sentPicks.ok,
                    }
                },
                // #2482 polish probe: the same pure answers the screen renders,
                // as data — so the harness pins the lock print, the wait pulse,
                // the marquee tag, the arrival cue, and the palette rims.
                netPolish() {
                    const gId = net.active && net.role === 'guest' ? myPick.char : null
                    const gl = net.active
                        ? gateLines({
                            role: net.role, code: net.code, waiting: hostSelect.waiting,
                            guestId: gId, guestName: gId ? (BY_ID[gId] || {}).name || null : null,
                        })
                        : null
                    return {
                        locked: gl ? gl.lockedId : null,
                        header: gl ? gl.header : null,
                        bottom: gl ? gl.bottom : null,
                        pulse: gl && gl.pulse ? awaitingPulse(Date.now()) : null,
                        tag: attractTag({ active: net.active, role: net.role, phase: net.phase }),
                        arrived: arrived.t > 0 ? arrived.char : null,
                        arrivedT: arrived.t,
                        rim: cardRim(true, ROSTER[cursor] || ROSTER[0]),
                        screen: screenRef.current,
                    }
                },
                cardRects() { return cardRects.slice() },
                portraitStats() {
                    if (!portraits) return null
                    const out = {}
                    for (const [id, cv] of Object.entries(portraits)) {
                        const c2 = document.createElement('canvas')
                        c2.width = cv.width; c2.height = cv.height
                        const g2 = c2.getContext('2d')
                        g2.drawImage(cv, 0, 0)
                        const d = g2.getImageData(0, 0, c2.width, c2.height).data
                        let ink = 0, head = 0, hx = 0, hy = 0, sig = 0, top = -1, bottom = -1
                        for (let y = 0; y < c2.height; y++) {
                            for (let x = 0; x < c2.width; x++) {
                                const i = (y * c2.width + x) * 4
                                if (d[i + 3] > 24) {
                                    ink++
                                    // #2172 figure extents on the transparent portrait
                                    // canvas: alpha is exactly "is this the fighter",
                                    // so these are true head/feet rows — no border or
                                    // name text to pollute them.
                                    if (top < 0) top = y
                                    bottom = y
                                    if (y < c2.height * 0.4) { head++; hx += x; hy += y }
                                }
                                // #2172 quantised silhouette hash (FNV-1a): two
                                // cards sharing a live canvas hash IDENTICAL — the
                                // exact bug this kills.
                                const q = d[i + 3] > 24 ? ((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) >> 4) + 1 : 0
                                sig = ((sig ^ q) * 16777619) >>> 0
                            }
                        }
                        // #2172 head centroid: card poses angle and lean the head to
                        // a different spot per fighter — corroborating proof that
                        // the five portraits are five poses, not one pose five times.
                        out[id] = {
                            ink: +(ink / (c2.width * c2.height)).toFixed(3), head,
                            cx: head ? Math.round(hx / head) : -1, cy: head ? Math.round(hy / head) : -1, sig,
                            // #2172 head/feet position as a fraction of the canvas —
                            // 0 and 1 mean the framing CROPS the fighter.
                            top: +(top / c2.height).toFixed(3), bottom: +(bottom / c2.height).toFixed(3),
                            span: +((bottom - top) / c2.height).toFixed(3),
                        }
                    }
                    return out
                },
                midKick() { if (stageFx && stageFx.mid) stageFx.mid.force = 1 },
                guard() { return gs ? gs.fighters.map((f) => Math.round(f.guard)) : null },
                forceCrush() { if (gs) { const f = gs.fighters[1]; f.st = 'crush'; f.stun = 46; f.sf = 0; f.guard = 0; shatterFx[1] = SHATTER_FRAMES; if (scene) scene.shatter(f.x, 1.35) } },
                forceBlock(i) { const k = i | 0; if (gs && shimmerFx) { shimmerFx[k] = SHIMMER_FRAMES; if (scene) scene.shield(gs.fighters[k].x, gs.fighters[k === 0 ? 1 : 0].x >= gs.fighters[k].x ? 1 : -1, 0x9ad8ff) } },
                blockFx() { return shimmerFx.map((v) => v > 0) },
                breakFx() { return shatterFx.map((v) => v > 0) },
                shieldFx() { return scene ? scene.fxCount() : null },
                props() { return gs ? propsState(gs) : null },
                // #11930 — force an observable loot drop through the engine's
                // real damage path (a point-blank break is banked the same
                // tick by the meter rule; this breaks the farthest orb prop).
                loot() { return gs ? forceDropLoot(gs, 0) : null },
                cine() { return finishCine ? { active: true, by: finishCine.by, i: finishCine.fired, kind: finishCine.beats[finishCine.fired], beats: finishCine.beats } : { active: false, beats: null } },
                forceFinish() { if (gs) { const d = gs.fighters[0].def.moves.qcbf; finishCine = { beats: (d && d.beats) || ['stitch', 'stitch', 'slam'], by: 0, startedAt: performance.now(), fired: -1 } } },
                koFx() {
                    if (!koHold) return { active: false, by: -1, name: null, tag: null, round: 0, slow: false, ms: 0 }
                    const now = performance.now()
                    return {
                        active: true, by: koHold.by, name: koHold.name, tag: koHold.tag, round: koHold.round,
                        slow: !!(gs && gs.phase === 'ko' && now - koHold.startedAt < KO_SLOW_MS),
                        ms: Math.round(now - koHold.startedAt),
                    }
                },
                // #2148 — outround card probe: taunt/judge land on the KO, the
                // answer (loser reply or fight-arc line) reveals `shown` later.
                outround() {
                    if (!quote || quoteT <= 0) return { active: false, taunt: null, sub: null, reply: null, judge: null, match: false, shown: false, judgeScale: 1, judgeTint: 0, flare: 0, replySlide: null }
                    return {
                        active: true, taunt: quote.taunt || null, sub: quote.sub || null, reply: quote.b || null,
                        judge: quote.judge || null, match: !!quote.match, accent: quote.accent || null,
                        shown: !!(quoteSubAt != null && performance.now() >= quoteSubAt),
                        judgeScale: judgeFlash ? +judgeFlash.s.toFixed(3) : 1,
                        judgeTint: judgeFlash ? +judgeFlash.a.toFixed(3) : 0,
                        flare: stageFx && stageFx.flare ? +stageFx.flare.toFixed(3) : 0,
                        replySlide: subFrames > 0 ? +Math.min(1, subFrames / 11).toFixed(3) : null,
                    }
                },
                koProbe() { return koLog.slice() },
                chips() { return chipFx.map((v) => v > 0) },
                forceQcb() { if (gs) { const f = gs.fighters[0]; if (f.def.moves.qcb) { f.st = 'attack'; f.sf = 0; f.move = 'qcb'; f.phase = 'startup'; f.hitOnce = {}; f.cancelGate = false } } },
                pose(i) {
                    const f = gs && gs.fighters[i], rig = rigs && rigs[i]
                    if (!f || !rig) return null
                    return {
                        st: f.st,
                        vx: +f.vx.toFixed(3), facing: f.facing, hint: rig.hitHint || null,
                        lean: +rig.torso.rotation.x.toFixed(3),
                        head: +rig.head.rotation.x.toFixed(3),
                        hipY: +rig.body.position.y.toFixed(3),
                        armR: +rig.armR.sh.rotation.x.toFixed(3),
                        armL: +rig.armL.sh.rotation.x.toFixed(3),
                        legR: +rig.legR.hip.rotation.x.toFixed(3),
                        legL: +rig.legL.hip.rotation.x.toFixed(3),
                        kneeR: +rig.legR.kn.rotation.x.toFixed(3),
                        kneeL: +rig.legL.kn.rotation.x.toFixed(3),
                        winK: f.st === 'win' && rig.userData ? +(rig.userData.winK ?? 1).toFixed(3) : null,
                    }
                },
                forceHit(i, kind) {
                    if (!gs || !rigs) return
                    const f = gs.fighters[i]
                    f.st = 'hitstun'; f.stun = 20; f.sf = 0; f.move = null
                    chipFx[i] = 20
                    if (kind === 'back') { f.vx = 0.1 * f.facing; rigs[i].hitHint = null }
                    else { f.vx = -0.1 * f.facing; rigs[i].hitHint = kind === 'low' ? { low: true, high: false } : kind === 'over' ? { low: false, high: true } : null }
                },
                fx() {
                    if (!stageFx) return null
                    return {
                        id: stageFx.stage.id,
                        molten: stageFx.molten ? +stageFx.molten.mat.opacity.toFixed(3) : null,
                        moltenLight: stageFx.molten ? Math.round(stageFx.molten.light.intensity) : null,
                        rain: stageFx.rain ? stageFx.rain.n : null,
                        rainFallen: stageFx.rain ? +stageFx.rain.fallen.toFixed(2) : null,
                        sweep: stageFx.sweep ? +stageFx.sweep.prog.toFixed(3) : null,
                        mid: stageFx.mid ? stageFx.mid.n : null,
                        midSway: stageFx.mid ? +stageFx.mid.maxSway.toFixed(4) : null,
                    }
                },
                // #11825 loss-stakes probes: the coin-op state as data, a
                // forced loss, and a budget setter so the check can walk
                // every ending (continue / expiry / out-of-budget) fast.
                lossStakes() {
                    return {
                        left: continuesLeft,
                        pending: continueAt > 0,
                        remainMs: Math.max(0, continueUntil - performance.now()),
                        screen: screenRef.current,
                        phase: gs ? gs.phase : null,
                        ladderIdx,
                    }
                },
                forceLoss() { if (gs && gs.phase === 'fight') forceKO(gs, 1) },
                setContinues(n) { continuesLeft = Math.max(0, n | 0) },
            }
            dbg = mountDbg({
                title: 'VIPER PIT',
                state: () => (gs ? { phase: gs.phase, round: gs.round, timer: Math.ceil(gs.timer / 60), p1: `${gs.fighters[0].hp}hp ${Math.round(gs.fighters[0].meter)}m ${gs.fighters[0].st}${gs.fighters[0].move ? ':' + gs.fighters[0].move : ''}`, p2: `${gs.fighters[1].hp}hp ${Math.round(gs.fighters[1].meter)}m ${gs.fighters[1].st}${gs.fighters[1].move ? ':' + gs.fighters[1].move : ''}, p1x: +gs.fighters[0].x.toFixed(2), p1mv: gs.fighters[0].move ? (gs.fighters[0].move.key || gs.fighters[0].move.type) : ''` } : {}),
                cheats: [
                    { label: 'P2 to 1 HP', run: () => { if (gs) gs.fighters[1].hp = 1 } },
                    { label: 'Fill P1 meter', run: () => { if (gs) gs.fighters[0].meter = 100 } },
                    { label: 'Arm finisher (P2 hurt)', run: () => { if (gs) { gs.fighters[0].meter = 100; gs.fighters[1].hp = Math.min(gs.fighters[1].hp, 25) } } },
                    { label: 'K.O. round', run: () => { if (gs) { gs.fighters[1].hp = 0; step(gs, [emptyPad(), emptyPad()]); hearEvents(gs) } } },
                    { label: 'P1 loses the match', run: () => { if (gs && gs.phase === 'fight') forceKO(gs, 1) } },
                ],
            })
            exposeGame({
                id: 'viper-pit',
                buttons: ['a', 'b'],
                reset(seed, players = 1) {
                    p1Char = 'riv'
                    p2Char = players >= 2 ? 'nyx' : LADDER[0]
                    mode = players >= 2 ? 'local' : 'cpu'
                    if (mode === 'cpu') p2Char = LADDER[0]
                    continuesLeft = CONTINUE_BUDGET // #11825 a harness reset is a new run
                    ladderIdx = 0 // #11853 a harness reset is a new run — the climb restarts at rung 1
                    startFight(seed, mode)
                    return this.state()
                },
                tick(pad, pads) {
                    const p1 = padFromContract(pad)
                    const p2 = pads && pads[1] ? padFromContract(pads[1]) : emptyPad()
                    if (gs) { step(gs, [p1, p2]); hearEvents(gs) }
                    return this.state()
                },
                state() {
                    if (!gs) return { tick: 0, score: 0, done: false, hash: 0 }
                    return {
                        tick: gs.tick,
                        // #3144 — phase belongs in the contract: the juice audit's
                        // PREP walks wait-phases (intro banner!) before probing, and
                        // with phase hidden it pressed mid-intro and scored a false 0%.
                        phase: gs.phase,
                        seed: gs.seed,
                        score: gs.fighters[0].wins * 1000 + Math.round(gs.fighters[0].hp),
                        done: gs.phase === 'done',
                        hash: matchHash(gs),
                        players: mode === 'local' || net.active ? 2 : 1,
                        fighters: fightersState(gs),
                    }
                },
                canvas() { return gl },
            })
        }

        // #1473: production-safe feedback state (seed for replay), every build.
        // Score is rounds won by P1; character select has no match yet.
        exposeFeedbackState(() => ({
            tick: gs ? gs.tick : 0,
            score: gs ? gs.fighters[0].wins : 0,
            done: gs ? gs.winner != null : false,
            seed: gs ? gs.seed : 0,
            round: gs ? gs.round : 0,
        }))

        return () => {
            alive = false
            cancelAnimationFrame(raf)
            unexposeFeedbackState()
            audioController.stopMusic()
            clearTimeout(retryTimer)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('resize', resize)
            wrap.removeEventListener('pointerdown', onPointer)
            guardRef.current = null
            // StrictMode (#2476): the first mount's socket must actually close,
            // or it holds a seat the live mount can never fill (`room full`
            // forever). `net.lobby.destroy` never existed; the proven teardown
            // is room.reset() — it clears the retry and closes the ws
            // (BlobBattle precedent, the pattern six other net games use).
            if (net.room) { try { net.room.reset() } catch { /* gone */ } }
            if (import.meta.env.DEV) { unexposeGame(); unmountDbg(); delete window.__viperPitTest }
            scene.renderer.dispose()
            if (portraitR) portraitR.dispose()
            if (wrap.contains(gl)) wrap.removeChild(gl)
            if (wrap.contains(hud)) wrap.removeChild(hud)
            void dbg
        }
    }, [])

    const entry = GAMES.find((g) => g.label === 'VIPER PIT')
    return (
        <div className="absolute inset-0 bg-[#08080e]" style={{ minHeight: '100%', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={wrapRef} className="absolute inset-0" />
            {/* #11804 scout r41: the glass pad used to stop at the two light
                verbs, so a phone fighter could never throw (close + forward +
                HEAVY — the rule that beats guard) nor chain light→heavy→
                special, while the CPU throws at close range. HP/HK ride beside
                the actzone on the glass pad and as □/△ on the full diamond. */}
            <VirtualControls visible={screen === 'play' && !paused} secondAction={{ label: 'KICK', code: 'KeyZ' }} thirdAction={{ label: 'HP', code: 'KeyK' }} fourthAction={{ label: 'HK', code: 'KeyI' }} />
            {/* #1637 b30 WATCH — seat 1 fights on its fighter's own ladder tier. */}
            {screen === 'play' && watching && <WatchToast className="absolute z-50" />}
            {screen === 'play' && !paused && !desync && (
                // #11227 — top-centre, not top-right: the canvas HUD owns both
                // top corners (the fighter nameplate row), and the fleet's dock
                // sat exactly on P2's name + tagline. The #3982 centred
                // placement keeps the pill clear of PAUSE/PADS and the 8rem
                // toast, under the round timer — the one zone no corner takes.
                <div className="absolute pointer-events-auto z-50" style={{ top: 'calc(4.75rem + var(--sat, 0px))', left: '50%', transform: 'translateX(-50%)' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {screen === 'play' && !paused && (
                <div
                    data-vc="guard"
                    className="fixed z-50 select-none rounded-full ring-1 ring-cyan-200/40 bg-emerald-500/25 backdrop-blur-md text-white font-bold shadow-[inset_0_1px_2px_rgba(255,255,255,0.3),0_4px_12px_rgba(0,0,0,0.45)] active:scale-95 active:brightness-150"
                    style={{ right: 'calc(0.75rem + env(safe-area-inset-right))', bottom: 'calc(5.5rem + env(safe-area-inset-bottom))', width: 58, height: 58, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, touchAction: 'none' }}
                    onPointerDown={(e) => guardRef.current && guardRef.current.down(e)}
                    onPointerUp={(e) => guardRef.current && guardRef.current.up(e)}
                    onPointerCancel={() => guardRef.current && guardRef.current.up()}
                >GUARD</div>
            )}
            {netUi && screen !== 'play' && (
                <div className="absolute top-2 right-2 z-20 max-w-[280px]">
                    <Lobby state={netUi} title="CHALLENGE" names={netUi.names} startHint="SPACE TO FIGHT" />
                </div>
            )}
            {paused && <PauseOverlay game={entry} onResume={() => { pausedRef.current = false; setPaused(false) }} />}
        </div>
    )
}

export default ViperPitGame
