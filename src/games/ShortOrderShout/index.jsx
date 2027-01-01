// SHORT ORDER SHOUT — original co-op cook-up (#1248). The all-night diner is
// cut in two by a long pass counter: the LINE side has the cooler, chop board,
// burners, tap and one shared soup pot; the only service window is on the PASS
// side. Dishes cross the counter by hand around the end or mid-air over the top
// — that is the shout. Any seat can be human, CPU or model (#494); the sim is
// seeded and deterministic (seed + per-seat pad streams => identical hashes),
// and live sessions record with raw per-seat voice (#1247) through the game
// contract. Rules live in ./engine.js (pure); look lives in ./art.js.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { WatchToast } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import Lobby from '../../components/Lobby'
import { GAMES } from '../../config/games'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, recordLiveTick, exposeFeedbackState, unexposeFeedbackState, seedFromQuery, armLiveCapture } from '../../utils/gameContract'
import { initAutoRecord, askConsent, beginRun, endRun, startBusy, setStartBusy } from '../../utils/autoRecord'
import { normalizePad } from '../../utils/onePad'
import { createLobby, lobbyRole, relayFromQuery } from '../../utils/lobby.js'
import { makeTransport } from '../../utils/linkPeers.js'
import { askVoiceConsent } from '../../utils/voiceCapture'
import { b64FromBytes, bytesFromB64 } from '../../utils/voice.js'
import { createPttSender, createPttInbox, takeIsSpeech, ACK_MIN_MS, ackLine, micBars, MIC_BARS, SOFT_AT } from './ptt.js'
import {
    createGame, stepGame, simState, drainFx, makeCpuEmitter, snapshotGame, restoreGame, hashState,
    GRID_W, GRID_H, SHIFT_TICKS, QUOTA, MAX_STRIKES, cellKind, STATION, RUNNER_POST, SEAR_OK, SEAR_TELL,
} from './engine.js'
import { createSosSync, createRttTracker, createSeatCtl, packSnap, padMask, stallNotice, DROP_GRACE, PAD_DELAY, CMD_LEAD } from './net.js'
import { sprites, TILE, CANVAS_W, CANVAS_H, KITCHEN_X, KITCHEN_Y, MIC_RECT, VOX_RECT, CHIP_ZONE, CHIP_MIN_H } from './art.js'
import { playFx, dinerBar, resetDiner, seatDropFx, seatBackFx } from './audio.js'
import { audioController } from '../../utils/AudioController'

const FIXED_DT = 1000 / 60
const IS_TOUCH = typeof window !== 'undefined' && (('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0)
const SEAT_KEYS_HUMAN2 = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' }
// Voice chips in the bottom strip (#1416 voice stage): a hold-to-talk mic for
// touch and an arm/disarm chip for every input. Canvas-space hit rects live in
// art.js (#1468 QA) so the Node harness can prove the thumb standard.
const ATTRACT_MSGS = [
    'THE COUNTER SPLITS THE KITCHEN',
    'SHOUT. TOSS. SERVE.',
    'ANY SEAT: HUMAN, CPU OR MODEL',
    'STIR THE POT OR IT BOILS OVER',
    'A BURNT PATTY MEANS FIRE',
    'CUP OF WATER COOLS A HOT PAN',
    'THREE EXPIRED TICKETS = FIRED',
]

export default function ShortOrderShout() {
    const canvasRef = useRef(null)
    const wrapRef = useRef(null)
    const [paused, setPaused] = useState(false)
    const pausedRef = useRef(false)
    pausedRef.current = paused
    const [uiScreen, setUiScreen] = useState('attract')
    const screenRef = useRef('attract') // attract | select | play | over
    const gsRef = useRef(null) // live sim
    const attractRef = useRef(null) // demo sim behind the title
    const emittersRef = useRef([])
    const attractEmittersRef = useRef([])
    const seatsRef = useRef(2)
    const partnerHumanRef = useRef(false)
    const selectRef = useRef(2)
    const keys1Ref = useRef({})
    const keys2Ref = useRef({})
    const hudRef = useRef({ toast: '', toastT: 0, shake: 0, lastScore: 0, popT: 0, walk: {}, pops: [], slide: {}, bump: 0, stamp: 0, dropFlash: null, desync: null })
    const overAtRef = useRef(0)
    const seedRef = useRef(1)
    const modelSeatRef = useRef(null)
    const [netUi, setNetUi] = useState(null) // #1291 lobby state for the shared Lobby overlay
    const netStartRef = useRef(null)
    // #2079: shift-change radio hygiene setter, assigned in the loop effect.
    const radioResetRef = useRef(null)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the proven line crew takes the wheel
    const watchingRef = useRef(false)

    const setScreen = (s) => { screenRef.current = s; setUiScreen(s) }
    const freshEmitters = (seats) => Array.from({ length: seats }, (_, i) => makeCpuEmitter(i))

    const startPlay = useCallback((seed, players, partnerHuman) => {
        // #1473: honor ?seed=N so a filed feedback report's seed replays this kitchen
        // ticket-for-ticket (the whole sim — tickets, fires, customers — derives from it).
        const pin = seedFromQuery()
        if (pin != null) seed = pin >>> 0 || 1
        seatsRef.current = players
        partnerHumanRef.current = !!partnerHuman
        seedRef.current = seed
        gsRef.current = createGame(seed, players)
        emittersRef.current = freshEmitters(players)
        const hud = hudRef.current
        hud.walk = {}; hud.pops = []; hud.slide = {}; hud.stamp = 0; hud.bump = 0; hud.lastScore = 0
        watchingRef.current = false; setWatching(false) // #1637: the old route ends with the old shift
        if (radioResetRef.current) radioResetRef.current() // #2079: old COPY chips die with the old shift
        resetDiner() // fresh 4-bar loop from bar 0 (#1292)
        setScreen('play')
        specRef.current.players = players
        playFx({ k: 'start' })
    }, [])

    const startAttract = useCallback(() => {
        attractRef.current = createGame(1000 + Math.floor(Math.random() * 9999), 2)
        attractEmittersRef.current = freshEmitters(2)
        setScreen('attract')
    }, [])

    // one spec object, mutated so `players` stays live for the recorder
    const specRef = useRef(null)
    const pumpHudRef = useRef(null)
    if (!specRef.current) {
        specRef.current = {
            id: 'short-order-shout',
            method: 'dpad',
            players: 2,
            buttons: ['a', 'b'],
            reads: ['up', 'down', 'left', 'right', 'a', 'b'],
            sources: () => {
                const out = []
                for (let i = 0; i < seatsRef.current; i++) {
                    if (modelSeatRef.current === i) out.push({ kind: 'model' })
                    else if (i === 0) out.push({ kind: 'human' })
                    else out.push(i === 1 && partnerHumanRef.current ? { kind: 'human' } : { kind: 'cpu' })
                }
                return out
            },
            reset: (seed, players) => { startPlay(seed >>> 0 || 1, Math.max(1, Math.min(4, players | 0 || 2)), false) },
            tick: (pad, pads) => {
                const g = gsRef.current
                if (!g || g.done) return
                const merged = g.cooks.map((c, i) => {
                    if (i === 0) return pads && pads[0] ? pads[0] : pad
                    if (modelSeatRef.current === i) return (pads && pads[i]) || {}
                    return emittersRef.current[i] ? emittersRef.current[i]({ gs: g, tick: g.tick }) : {}
                })
                stepGame(g, merged)
                const fx = drainFx(g)
                for (const f of fx) { playFx(f); if (pumpHudRef.current) pumpHudRef.current(f) }
                if (g.done && screenRef.current === 'play') { screenRef.current = 'over'; setUiScreen('over'); overAtRef.current = performance.now() }
            },
            state: () => {
                const g = gsRef.current || createGame(1, 2)
                return { ...simState(g), players: seatsRef.current }
            },
            canvas: () => canvasRef.current,
        }
    }

    // #4433 (#3688/#3916 doctrine, #4373 shape): chrome owns the top band —
    // ARCADE y12-38 + FEEDBACK y44-70 (left), PAUSE/PADS mirror, WATCH pill
    // y56-100 (right). The canvas was CSS-sized to `min(100%, 960px)` and
    // centred against the full viewport, so the drawn HUD (SHORT ORDER / the
    // clock / the ticket rail) sat UNDER the chips at every window — the
    // FEEDBACK pill clipped the title mid-glyph. The wrap pads its top by the
    // band (+ notch) and this resize caps the box by the space below it, so
    // the canvas top lands clear of the chip stack at every viewport. The
    // bottom-hint/voice rows keep their slack (canvas ends above the footer).
    // Layout-only: no gameplay, controls or difficulty change.
    useEffect(() => {
        const cvs = canvasRef.current
        const wrap = wrapRef.current
        if (!cvs || !wrap) return undefined
        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const padTop = parseFloat(getComputedStyle(wrap).paddingTop) || 0
            const sw = Math.min(r.width, 960, (r.height - padTop) * CANVAS_W / CANVAS_H)
            cvs.style.width = `${Math.floor(sw)}px`
            cvs.style.height = `${Math.floor(sw * CANVAS_H / CANVAS_W)}px`
        }
        resize()
        window.addEventListener('resize', resize)
        return () => window.removeEventListener('resize', resize)
    }, [])

    useEffect(() => {
        const cvs = canvasRef.current
        if (!cvs) return undefined
        cvs.width = CANVAS_W; cvs.height = CANVAS_H
        startAttract()
        if (import.meta.env.DEV) exposeGame(specRef.current)
        // #1711 S2: arm the live capture for every build (DEV re-arms the
        // identical wiring inside exposeGame); banking only happens while a
        // consented auto capture runs (autoRecord.js).
        initAutoRecord()
        armLiveCapture(specRef.current)
        // #1711 S2: the consent question goes up BEFORE the kitchen is created
        // (recorder opens at seed-birth). Online kitchens keep the wire's word
        // and are not auto-recorded in S2.
        const humanStart = () => {
            if (startBusy()) return
            setStartBusy(true)
            if (net.active) { startPlay(seedRef.current, selectRef.current, partnerHumanRef.current); setStartBusy(false); return }
            askConsent()
                .then(() => { startPlay(seedRef.current, selectRef.current, partnerHumanRef.current); beginRun() })
                .finally(() => setStartBusy(false))
        }
        // #1473: production-safe feedback state (seed for replay), every build
        const fbFallback = createGame(1, 2)
        const fbGame = () => gsRef.current || attractRef.current || fbFallback
        exposeFeedbackState(() => ({
            tick: fbGame().tick,
            score: fbGame().score,
            done: !!fbGame().done,
            seed: fbGame().seed,
            players: seatsRef.current,
        }))

        const nadaLog = [] // #3143 prover log: idle-press answers, drained by soscheck
        pumpHudRef.current = (f) => {
            const hud = hudRef.current
            if (f.k === 'toast') { hud.toast = f.msg; hud.toastT = 110 }
            if (f.k === 'nada') { hud.pops.push({ k: 'nada', x: f.x, y: f.y, dir: f.dir, held: f.held, t: 0 }); nadaLog.push(f) }
            if (f.k === 'serve') { hud.popT = 24; hud.pops.push({ k: 'serve', x: f.x, y: f.y, t: 0, pts: f.pts || 0 }); hud.bump = 14 }
            if (f.k === 'catch') hud.pops.push({ k: 'catch', x: f.x, y: f.y, t: 0 })
            if (f.k === 'douse') hud.pops.push({ k: 'douse', x: f.x, y: f.y, t: 0 })
            if (f.k === 'cool') hud.pops.push({ k: 'cool', x: f.x, y: f.y, t: 0 }) // #2113 the pour on a hot pan
            if (f.k === 'teach') { hud.toast = f.msg; hud.toastT = 170 } // #2119 the shift's one scorch lesson
            if (f.k === 'boilover') hud.pops.push({ k: 'splat', x: STATION.pot[0], y: 0, t: 0 })
            if (f.k === 'boilover' || f.k === 'fire' || f.k === 'expire' || f.k === 'fired') hud.shake = f.k === 'fired' ? 40 : 18
        }

        const keys1 = keys1Ref.current
        const keys2 = keys2Ref.current
        const clearKeys = () => { for (const k of Object.keys(keys1)) keys1[k] = false; for (const k of Object.keys(keys2)) keys2[k] = false }

        // The sim SAMPLES the held pads once per frame; a fast tap can fall
        // entirely between two samples. Latch action presses for a minimum of
        // 100ms so every real tap is seen by at least one tick.
        const MIN_MS = 100
        const pressMin = (keys, field) => {
            keys[field] = true
            keys[field + '_at'] = performance.now()
            if (keys[field + '_t']) clearTimeout(keys[field + '_t'])
            keys[field + '_t'] = setTimeout(() => { keys[field] = false }, MIN_MS)
        }
        const releaseMin = (keys, field) => {
            const held = performance.now() - (keys[field + '_at'] || 0)
            if (keys[field + '_t']) clearTimeout(keys[field + '_t'])
            if (held >= MIN_MS) keys[field] = false
            else keys[field + '_t'] = setTimeout(() => { keys[field] = false }, MIN_MS - held)
        }

        const onKeyDown = (ev) => {
            if (ev.code === 'Escape' || ev.code === 'Backquote') { ev.preventDefault(); setPaused((p) => !p); return }
            if (pausedRef.current) return
            const sc = screenRef.current
            if (net.active) {
                if (ev.code === 'KeyP' && net.role === 'host') { partnerHumanRef.current = !partnerHumanRef.current; pushNetUi() }
                if (ev.code === 'KeyM' && !ev.repeat) { toggleVoiceArm(); return }
                // #1416 gap 7 find: the lobby PROMISES "SPACE STARTS THE SHIFT"
                // but the net branch only ever handled the over-screen re-kick —
                // a desktop host pressing Space got silence. Honor the hint:
                // Space/Enter in the lobby (never mid-play) kicks the shift.
                if ((ev.code === 'Space' || ev.code === 'Enter') && net.role === 'host' && sc !== 'play' && sc !== 'over') { ev.preventDefault(); onlineStart(); return }
                if (sc === 'over' && net.role === 'host' && performance.now() - overAtRef.current > 900 && (ev.code === 'Space' || ev.code === 'Enter')) onlineStart()
                // #1416 gap-2 stage find: this branch used to return EVERY key.
                // Since the lobby landed the online kitchen was DEAF — arrows,
                // Space, partner keys and the V line below (which required
                // net.active under the return — dead code by construction) never
                // reached the play handler; VirtualControls' dispatched events
                // died the same death on phones. Only lobby/attract/over keys
                // are net-screen keys now; play falls through.
                if (sc !== 'play') return
            }
            if (sc === 'attract') { selectRef.current = 2; setScreen('select'); playFx({ k: 'ui' }); return }
            if (sc === 'select') {
                if (ev.code === 'ArrowLeft') selectRef.current = Math.max(1, selectRef.current - 1)
                if (ev.code === 'ArrowRight') selectRef.current = Math.min(4, selectRef.current + 1)
                if (ev.code === 'KeyP') partnerHumanRef.current = !partnerHumanRef.current
                if (ev.code === 'KeyP' && net.active && net.role === 'host') pushNetUi()
                if (ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'Digit1') humanStart()
                return
            }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current > 900 && (ev.code === 'Space' || ev.code === 'Enter')) {
                    seedRef.current = (seedRef.current + 1) >>> 0
                    setScreen('select')
                }
                return
            }
            // #1637 WATCH: Y seats the proven crew at any live position — the
            // line cook + runner pair soscheck wins 8/8 seeds with, re-planned
            // from live state every tick (never a fake route); Y again hands
            // back; any ordinary key takes over first. Online the wire is the
            // guide — Y no-ops there (#1656 law).
            if (isWatchKey(ev)) {
                ev.preventDefault()
                const g = gsRef.current
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else if (sc === 'play' && !net.active && g && !g.done) {
                    watchingRef.current = true; setWatching(true); playWatchStart()
                }
                return
            }
            if (watchingRef.current && isTakeoverKey(ev)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            // play
            if (ev.code === 'ArrowUp') keys1.up = true
            if (ev.code === 'ArrowDown') keys1.down = true
            if (ev.code === 'ArrowLeft') keys1.left = true
            if (ev.code === 'ArrowRight') keys1.right = true
            // #2079 the radio ties the cook: while YOUR take is live (holding)
            // or draining onto the wire (pending), the walkie-talkie owns both
            // hands — A/B (Space/B, and the pad's A/B which dispatch them) are
            // refused. Walking stays legal; the partner's F/G is untouched, and
            // so is every other screen. The refusal names itself on the chip.
            if (ev.code === 'Space' || ev.code === 'KeyB') {
                if (radioBusy()) {
                    ev.preventDefault()
                    denyStreak++ // #2084 (3): the radio remembers how often you poked
                    if (!radioDenied) {
                        // first pokes buzz; a hammering hand gets one dull tick —
                        // "stop poking" teaches better than a constant alarm.
                        playFx({ k: denyStreak >= SOFT_AT ? 'radioDenySoft' : 'radioDeny' })
                        if (denyStreak <= 2) netToast('HANDS ON RADIO')
                    }
                    radioDenied = 40 // keep the red blink alive while the hammering does
                    return
                }
            }
            if (ev.code === 'Space') pressMin(keys1, 'a')
            if (ev.code === 'KeyB') pressMin(keys1, 'b')
            const k2 = SEAT_KEYS_HUMAN2[ev.code]
            if (k2 && partnerHumanRef.current) keys2[k2] = true
            if (ev.code === 'KeyF' && partnerHumanRef.current) pressMin(keys2, 'a')
            if (ev.code === 'KeyG' && partnerHumanRef.current) pressMin(keys2, 'b')
            if (ev.code === 'KeyV' && !ev.repeat) { ev.preventDefault(); talkStart() }
        }
        const onKeyUp = (ev) => {
            if (ev.code === 'ArrowUp') keys1.up = false
            if (ev.code === 'ArrowDown') keys1.down = false
            if (ev.code === 'ArrowLeft') keys1.left = false
            if (ev.code === 'ArrowRight') keys1.right = false
            if (ev.code === 'Space') releaseMin(keys1, 'a')
            if (ev.code === 'KeyB') releaseMin(keys1, 'b')
            const k2 = SEAT_KEYS_HUMAN2[ev.code]
            if (k2) keys2[k2] = false
            if (ev.code === 'KeyF') releaseMin(keys2, 'a')
            if (ev.code === 'KeyG') releaseMin(keys2, 'b')
            if (ev.code === 'KeyV') talkEnd()
        }
        let chipRects = [] // tappable seat-tag rects from the host's last frame
        let partnerHit = null // #12252: the SEAT 2 tag's hit box, from the select draw's last frame
        let micHold = false
        let voxPress = 0 // #1468 QA: short press-depress frame for the VOX chip
        // #2079 the radio ties the cook. Busy = your own press held or its take
        // still draining (the walkie-talkie is one-handed and half-duplex);
        // `rig` is the DEV/QA seam to force the state without a mic (the
        // foul()/thaw() precedent — a headless box has no mic to hold).
        const radioBusy = () => !!net.voice.rig || net.ptt.holding || net.ptt.pending > 0
        let radioDenied = 0 // refuse tell countdown (mic chip red flash)
        let denyStreak = 0 // #2084 (3): hammering past SOFT_AT drops to a dull tick
        let micLevel = 0 // #2084 (4): live input level 0..1 while keying (fx only)
        let ackTake = 0 // #2084 (1): take counter so ack lines rotate, never repeat
        // CPU cooks answer a landed take: every non-human seat gets a chip
        // (staggered a hair — the line answers person by person), answering with
        // VARIETY, and a cook far from the talker answers FAINTER — position
        // reads on the air. fx only: never pads, never the engine, never hash.
        const radioAckCooks = () => {
            const g = gsRef.current
            if (!g || g.done) return
            const humans = net.active ? net.humans : [0, ...(partnerHumanRef.current ? [1] : [])]
            const cpus = g.cooks.map((c) => c.seat).filter((s) => humans.indexOf(s) < 0)
            if (!cpus.length) return
            const near = g.cooks[0]
            cpus.forEach((s, i) => {
                net.voice.acks[s] = 64 + i * 16
                net.voice.ackLine[s] = ackLine(s, ackTake)
                const c = g.cooks[s] || near
                net.voice.ackFar[s] = Math.abs(c.x - near.x) + Math.abs(c.y - near.y) >= 8
            })
            ackTake++
            playFx({ k: 'ack' })
        }
        // #2079 shift-change hygiene: an old COPY chip or refuse flash must not
        // ride into the next kitchen (netStartRef precedent — startPlay, not
        // startNetMatch, drives solo restarts).
        radioResetRef.current = () => { radioDenied = 0; denyStreak = 0; micLevel = 0; net.voice.acks = {}; net.voice.ackLine = {}; net.voice.ackFar = {}; net.voice.startAt = 0 }
        // countdowns tick in world frames (both loop paths), never setTimeout
        const radioDecay = () => {
            if (radioDenied > 0) radioDenied--
            else if (denyStreak > 0 && !radioBusy()) denyStreak = 0 // hands back => memory wiped
            // #2084 (4): the meter falls off with the room, world-clock decay
            if (net.voice.live && net.voice.an && net.voice.anBuf) {
                net.voice.an.getByteTimeDomainData(net.voice.anBuf)
                let sum = 0
                for (let i = 0; i < net.voice.anBuf.length; i++) { const d = (net.voice.anBuf[i] - 128) / 128; sum += d * d }
                micLevel = Math.min(1, Math.sqrt(sum / net.voice.anBuf.length) * 3)
            } else if (micLevel > 0.004) micLevel *= 0.88
            else if (!net.voice.live) micLevel = 0
            for (const s of Object.keys(net.voice.acks)) {
                const v = net.voice.acks[s] - 1
                if (v > 0) net.voice.acks[s] = v
                else { delete net.voice.acks[s]; delete net.voice.ackLine[s]; delete net.voice.ackFar[s] }
            }
        }
        // #2084 (4): coarse 4-bar input level while keying — silence vs rant
        // finally look different. Sits in the dead air between the MIC-LIVE
        // legend and the RTT pips; draws only, never a hit box, so the #1468
        // zone asserts stay untouched.
        const drawMicMeter = (ctx, remoteCount) => {
            if (!(radioBusy() || net.voice.live)) return
            const lit = micBars(micLevel)
            const pipsX = remoteCount ? CANVAS_W - 48 - remoteCount * 20 : CANVAS_W - 96
            const x0 = Math.min(CANVAS_W - 118, pipsX - 24)
            for (let i = 0; i < MIC_BARS; i++) {
                const h = 3 + i * 2
                ctx.fillStyle = i < lit ? (i === MIC_BARS - 1 ? '#f0a028' : '#38e07b') : '#3a2c3a'
                ctx.fillRect(x0 + i * 6, CANVAS_H - 4 - h, 4, h)
            }
        }
        const canvasPt = (ev) => {
            const r = cvs.getBoundingClientRect()
            if (!r.width || !r.height) return null
            return { x: (ev.clientX - r.left) * (CANVAS_W / r.width), y: (ev.clientY - r.top) * (CANVAS_H / r.height) }
        }
        const inRect = (p, rc) => !!p && p.x >= rc.x && p.x <= rc.x + rc.w && p.y >= rc.y && p.y <= rc.y + rc.h
        const onPointerDown = (ev) => {
            const sc = screenRef.current
            const p = canvasPt(ev)
            if (sc === 'play' && net.active) {
                if (net.role === 'host') {
                    for (const c of chipRects) {
                        if (inRect(p, c.rect)) { seatCmd(c.seat, c.tap); return }
                    }
                }
                if (inRect(p, MIC_RECT)) { micHold = true; talkStart(); return }
                if (inRect(p, VOX_RECT)) { voxPress = 6; toggleVoiceArm(); return }
            }
            // #2079: solo gets the tap-to-talk mic too — same rects, same law.
            if (sc === 'play' && !net.active) {
                if (inRect(p, MIC_RECT)) { micHold = true; talkStart(); return }
                if (inRect(p, VOX_RECT)) { voxPress = 6; toggleVoiceArm(); return }
            }
            if (sc === 'attract') { selectRef.current = 2; setScreen('select') }
            else if (sc === 'select') {
                // #12003 tap-to-start: seat chips pick the cook count; any other
                // tap on select starts the shift (the Space/Enter equivalent).
                for (let n = 1; n <= 4; n++) {
                    const px = CANVAS_W / 2 - 60 + (n - 1) * 40
                    if (p && p.x >= px && p.x <= px + 24 && p.y >= 86 && p.y <= 110) {
                        selectRef.current = n; return
                    }
                }
                // #12252: the P key's touch face — tapping the SEAT 2 tag swaps
                // CPU/HUMAN, same law as the keyboard (host pushNetUi included).
                if (partnerHit && inRect(p, partnerHit)) {
                    partnerHumanRef.current = !partnerHumanRef.current
                    if (net.active && net.role === 'host') pushNetUi()
                    playFx({ k: 'ui' })
                    return
                }
                humanStart()
            }
            else if (sc === 'over' && performance.now() - overAtRef.current > 900) { seedRef.current = (seedRef.current + 1) >>> 0; setScreen('select') }
        }
        const onPointerUp = () => { if (micHold) { micHold = false; talkEnd() } }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        window.addEventListener('pointerup', onPointerUp)
        window.addEventListener('pointercancel', onPointerUp)
        cvs.addEventListener('pointerdown', onPointerDown)

        // ------------------------------------------------------------ online ----
        // #1291 lockstep kitchen on the #1039 shared lobby: ?net=host /
        // ?net=join&room=CODE / ?relay=ws(s)://host. Every browser drives the
        // seat its relay slot owns (the host may keep one extra keyboard seat);
        // pads ride D ticks ahead, the whole-sim hash guards desync, and the
        // host snapshot heals without a reload. Protocol + proofs: ./net.js,
        // scripts/soslinkcheck.mjs.
        const nq = new URLSearchParams(window.location.search)
        const netRole = lobbyRole(window.location.search)
        const relayUrl = relayFromQuery(window.location.search)
        const net = {
            active: !!netRole, role: netRole, slot: 0, seats: 1, partnerSeat: -1,
            humans: [], mySeats: [], state: null, desyncFrozen: false, dropped: [],
        }
        net.sync = createSosSync({
            send: (t, p) => { if (net.room) net.room.send(t, net.rtt.decorate(t, p)) },
            mySeats: [], watchSeats: [],
        })
        // latency ping (#1416 gap 3): HUD-only echo RTT riding pad/hs — the
        // sim never reads it, so the sampling law and hashes are untouched.
        net.rtt = createRttTracker({ mySlot: () => (net.room ? net.room.yourSlot : -1) })
        // host seat control (#1416 gap-2 remainder): anchored demote/promote
        // commands queued from the host's seat-tag taps, mirrored from the wire
        // on guests; sync consults the accept-floor when pads arrive for a
        // seat that is still dropped but armed to come back.
        net.cmd = createSeatCtl({ delay: PAD_DELAY })
        net.sync.acceptFloor = (seat, k) => net.cmd.accept(seat, k)
        // PTT voice (#1416 gap 1): hold V, talk, release — one walkie-talkie
        // message at a time. Frames ride the forwarded `pad` type as k:'v'
        // (the #1247 framing; gotPad reads numeric k only, so lockstep never
        // sees them — soslinkcheck proves it). Half-duplex rules, chunking and
        // the rate budget live in ./ptt.js (pure); this is the thin DOM half.
        net.ptt = createPttSender({
            now: () => performance.now(),
            // production gate (#1416 voice stage): disarmed mic or a friend
            // audible on these speakers => no new take (echo never re-records)
            canPress: () => net.voice.enabled && !net.vin.speaking(),
        })
        net.voice = {
            stream: null, rec: null, chunks: [], mime: '', consent: null, flash: null,
            // #2079: startAt times the key-down for the ack law; acks is the
            // COPY-chip countdown per CPU seat (fx); rig is the DEV seam.
            startAt: 0, acks: {}, ackLine: {}, ackFar: {}, rig: false,
            // mic arm state (#1416 voice stage): M / the VOX chip; persisted so
            // a muted player stays muted across reloads.
            enabled: (() => { try { return localStorage.getItem('sos-mic-off') === null } catch { return true } })(),
        }
        const toggleVoiceArm = () => {
            net.voice.enabled = !net.voice.enabled
            try {
                if (net.voice.enabled) localStorage.removeItem('sos-mic-off')
                else localStorage.setItem('sos-mic-off', '1')
            } catch { /* private mode: session-only mute is still honest */ }
            netToast(net.voice.enabled ? 'MIC ARMED — V TALKS' : 'MIC MUTED — M TO ARM')
            playFx({ k: 'ui' })
        }
        let vctx = null
        const playUtterance = (utt) => {
            try {
                const AC = window.AudioContext || window.webkitAudioContext
                if (!AC) return
                if (!vctx) vctx = new AC()
                if (vctx.state === 'suspended') vctx.resume()
                const bytes = bytesFromB64(utt.b64)
                vctx.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
                    .then((buf) => {
                        const src = vctx.createBufferSource()
                        src.buffer = buf
                        src.connect(vctx.destination)
                        src.start()
                    })
                    .catch(() => { /* undecodable take: honest silence, never a fake play */ })
            } catch { /* no audio engine on this box */ }
        }
        net.vin = createPttInbox({
            onUtterance: (u) => {
                net.voice.flash = { seat: u.slot, t: 100 }
                net.voice.heard = { seat: u.slot, ms: u.ms, bytes: u.b64.length }
                playUtterance(u)
            },
        })
        const talkStart = async () => {
            if (screenRef.current !== 'play') return
            if (net.ptt.holding || net.ptt.pending) return
            if (!net.voice.enabled) { netToast(IS_TOUCH ? 'MIC OFF — TAP THE MIC CHIP' : 'MIC OFF — PRESS M'); return }
            if (net.vin.speaking()) { netToast(`P${Math.max(2, net.vin.lastHeardSeat + 1)} TALKING — WAIT`); return }
            if (!net.voice.consent) net.voice.consent = await askVoiceConsent()
            if (!net.voice.consent.consent) { if (!net.voice.stream) netToast('MIC OFF — NO VOICE'); return }
            if (!net.voice.stream) {
                try {
                    net.voice.stream = await navigator.mediaDevices.getUserMedia({
                        audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
                    })
                } catch { net.voice.consent = { consent: false, headset: false, reason: 'mic-denied' }; netToast('MIC BLOCKED'); return }
            }
            if (!net.ptt.press()) return
            net.voice.startAt = performance.now()
            try {
                net.voice.chunks = []
                net.voice.rec = net.voice.mime
                    ? new MediaRecorder(net.voice.stream, { mimeType: net.voice.mime, audioBitsPerSecond: 24000 })
                    : new MediaRecorder(net.voice.stream, { audioBitsPerSecond: 24000 })
                net.voice.mime = net.voice.rec.mimeType || 'audio/webm'
                net.voice.rec.ondataavailable = (e) => { if (e.data && e.data.size) net.voice.chunks.push(e.data) }
                net.voice.rec.start(500)
                net.voice.live = true
                // #2084 (4): a real level on the strip — tap the ALREADY OPEN
                // mic stream through the shared ctx; no second getUserMedia.
                try {
                    if (!net.voice.an && audioController.ctx) {
                        net.voice.an = audioController.ctx.createAnalyser()
                        net.voice.an.fftSize = 256
                        audioController.ctx.createMediaStreamSource(net.voice.stream).connect(net.voice.an)
                        net.voice.anBuf = new Uint8Array(net.voice.an.fftSize)
                    }
                } catch { /* analyzer refused: the meter rides the DEV seam only */ }
            } catch { net.ptt.release('') } // recorder refused: free the walkie-talkie
        }
        const talkEnd = () => {
            const rec = net.voice.rec
            if (!net.ptt.holding) return
            if (!rec || rec.state === 'inactive') { net.ptt.release(''); net.voice.live = false; return }
            rec.onstop = () => {
                net.voice.live = false
                // #2079: how long the key was down is when the line decides to
                // answer. A landed take (>= ACK floor) gets a COPY from every CPU
                // cook; no room means no wire — the queued frames are discarded
                // so `pending` cannot wedge the busy gate offline.
                const ms = Math.max(0, Math.round(performance.now() - (net.voice.startAt || 0)))
                const blob = new Blob(net.voice.chunks, { type: net.voice.mime || 'audio/webm' })
                net.voice.chunks = []
                blob.arrayBuffer()
                    .then((buf) => {
                        const b64 = b64FromBytes(new Uint8Array(buf))
                        net.ptt.release(b64,
                            { mime: blob.type || net.voice.mime, headset: !!(net.voice.consent && net.voice.consent.headset) })
                        if (!net.room) net.ptt.discard()
                        if (takeIsSpeech(b64.length, ms)) radioAckCooks()
                    })
                    .catch(() => net.ptt.release(''))
            }
            try { rec.stop() } catch { net.ptt.release(''); net.voice.live = false }
        }
        const pushNetUi = () => setNetUi(net.active && net.state ? { ...net.state } : null)

        const netToast = (msg) => { const hud = hudRef.current; hud.toast = msg; hud.toastT = 110 }
        // #1416 gap 5: a desync is no longer a plain toast. The notice prints
        // off the ticket rail as a paper receipt (drawn in the HUD pass) and
        // the kitchen gets a short rewind flicker while the sims heal.
        const showDesyncNotice = () => { hudRef.current.desync = { phase: 'print', t: 0 } }
        const markResynced = () => { hudRef.current.desync = { phase: 'ok', t: 0 } }
        const hostSnap = () => {
            const g = gsRef.current
            if (!g || g.done) return
            for (const c of packSnap(JSON.stringify(snapshotGame(g)), g.tick)) net.room.send('res', c)
        }
        const netDesync = () => {
            if (screenRef.current !== 'play') return
            if (net.role === 'host') hostSnap()
            else net.room.send('res', { e: 'req' })
            showDesyncNotice()
        }
        const startNetMatch = (m) => {
            const seats = Math.max(1, Math.min(4, (m.seats | 0) || 2))
            net.seats = seats
            net.partnerSeat = net.role === 'host' ? (m.partnerSeat ?? -1) : -1
            net.humans = Array.isArray(m.humans) ? m.humans.filter((x) => x < seats) : [0]
            net.slot = net.room.yourSlot
            net.mySeats = net.role === 'host'
                ? [0, ...(net.partnerSeat > 0 && net.partnerSeat < seats ? [net.partnerSeat] : [])]
                : [net.slot]
            seedRef.current = (m.seed >>> 0) || 1
            gsRef.current = createGame(seedRef.current, seats)
            emittersRef.current = freshEmitters(seats)
            net.sync.mySeats = net.mySeats.slice()
            net.sync.watchSeats = net.humans.slice()
            net.sync.reset(0)
            net.rtt.reset()
                // #2079: shift-change hygiene — an old COPY chip or refuse flash must
            // not ride into the next kitchen (netStartRef precedent).
            radioResetRef.current = () => { radioDenied = 0; denyStreak = 0; micLevel = 0; net.voice.acks = {}; net.voice.ackLine = {}; net.voice.ackFar = {}; net.voice.startAt = 0 }
            net.ptt.reset()
            net.vin.reset()
            net.cmd.clear()
            const hud = hudRef.current
            hud.walk = {}; hud.pops = []; hud.slide = {}; hud.stamp = 0; hud.bump = 0; hud.lastScore = 0; hud.dropFlash = null; hud.desync = null
            net.dropped = []
            resetDiner()
            setScreen('play')
            specRef.current.players = seats
            playFx({ k: 'start' })
        }
        // The host opens the shift: humans own their slot seats, open seats are
        // CPU, and the host's keyboard partner (P) gets the last seat while the
        // room has room for one.
        const onlineStart = () => {
            if (!net.lobby || net.role !== 'host' || !net.room) return
            const humans = net.room.slots.slice().sort((a, b) => a - b)
            const wantPartner = partnerHumanRef.current && humans.length < 4
            const seats = Math.max(1, humans.length + (wantPartner ? 1 : 0))
            const partnerSeat = wantPartner ? seats - 1 : -1
            net.room.setPhase('waiting') // allow a re-kick after the previous shift
            net.lobby.start({ seed: ((seedRef.current * 1103515245 + 12345) >>> 0) || 1, seats, partnerSeat, humans })
        }
        netStartRef.current = onlineStart
        // Host seat taps (#1416 gap-2 remainder): a remote human tag demotes,
        // a connected CPU tag promotes. The command rides the pad wire with an
        // anchored tick; EVERY box (host included) flips state only when its
        // sim clock reaches `at` — see createSeatCtl in ./net.js for the two
        // wire orderings that make the flip tick-identical everywhere.
        const seatCmd = (seat, mode) => {
            if (!net.room || net.role !== 'host' || screenRef.current !== 'play') return false
            const ownSeat = net.slot
            // #1468 QA: refusals tell the host WHY — silent false left the tap
            // feeling broken. These paths never reach the wire, no anchors move.
            if (mode === 'cpu' && (seat === ownSeat || seat === net.partnerSeat || seat === 0)) { netToast('NO CPU FOR YOU'); return false }
            if (mode === 'hum' && !(net.dropped.indexOf(seat) >= 0 && net.room.slots.indexOf(seat) >= 0)) { netToast(`P${seat + 1} GONE — GONE`); return false }
            const msg = { k: 'd', s: 0, seat, mode, at: net.sync.stats().nextSample + CMD_LEAD }
            if (!net.cmd.queue(msg)) return false
            net.room.send('pad', msg)
            return true
        }
        const applyCmd = (c) => {
            const ownSeat = net.role === 'host' ? 0 : net.slot
            if (c.mode === 'cpu') {
                if (net.humans.indexOf(c.seat) < 0 || c.seat === net.partnerSeat || c.seat === 0) return
                if (!net.sync.demote(c.seat)) return
                net.humans = net.humans.filter((x) => x !== c.seat)
                net.mySeats = net.mySeats.filter((x) => x !== c.seat)
                net.sync.mySeats = net.sync.mySeats.filter((x) => x !== c.seat)
                net.dropped.push(c.seat)
                net.cmd.clearFloor(c.seat)
                net.vin.drop(c.seat) // a half-spoken take from a demoted seat dies
                net.sync.watchSeats = net.humans.slice()
                hudRef.current.dropFlash = { seat: c.seat, t: 120 }
                netToast(c.seat === ownSeat ? 'YOU TO CPU — HOST CALL' : `P${c.seat + 1} TO CPU — ${net.role === 'host' ? 'DEMOTED' : 'HOST CALL'}`)
                seatDropFx()
            } else {
                if (net.humans.indexOf(c.seat) >= 0 || c.seat === 0) return
                if (!net.sync.promote(c.seat)) return
                net.humans.push(c.seat); net.humans.sort((a, b) => a - b)
                net.dropped = net.dropped.filter((x) => x !== c.seat)
                net.cmd.clearFloor(c.seat)
                net.sync.watchSeats = net.humans.slice()
                hudRef.current.dropFlash = { seat: c.seat, t: 120, up: true }
                netToast(c.seat === ownSeat ? 'YOU\x27RE BACK ON — COOK!' : `P${c.seat + 1} BACK ON NET`)
                seatBackFx() // #1468 QA: distinct "back on the line" chime
            }
        }
        if (net.active) {
            net.lobby = createLobby({
                slug: 'short-order-shout',
                cap: 4,
                relay: relayUrl,
                makeTransport,
                shareRelay: !!nq.get('relay'),
                onState: (st) => { net.state = st; net.slot = st.slot; pushNetUi() },
                onStart: (m) => startNetMatch(m),
                onLeave: () => pushNetUi(),
                onJoin: () => pushNetUi(),
                on: {
                    pad: (mm) => { net.rtt.onRecv(mm); if (mm.k === 'v') { net.vin.feed(mm); return } if (mm.k === 'd') { net.cmd.queue(mm); return } net.sync.gotPad(mm) },
                    hs: (mm) => { net.rtt.onRecv(mm); const r = net.sync.gotHash(mm.k | 0, mm.h >>> 0, mm.s | 0); if (r && r.desync !== undefined) netDesync() },
                    res: (mm) => {
                        if (mm.e === 'req') { if (net.role === 'host') hostSnap() }
                        else if (mm.e === 'snp') {
                            const got = net.sync.snapInbox.push(mm)
                            if (got && screenRef.current === 'play') {
                                gsRef.current = restoreGame(got.snap)
                                emittersRef.current = freshEmitters(gsRef.current.seats)
                                markResynced()
                            }
                        }
                    },
                },
            })
            net.room = net.lobby.room
            if (net.role === 'host') net.lobby.open()
            else net.lobby.join(nq.get('room'))
            pushNetUi()
        }

        // ---------- the loop ----------
        let raf = 0
        let last = performance.now()
        let acc = 0
        let tickN = 0

        const humanPad = (keys) => normalizePad({
            up: !!keys.up, down: !!keys.down, left: !!keys.left, right: !!keys.right,
            a: !!keys.a, b: !!keys.b,
        }, 'dpad')

        const liveTick = () => {
            const g = gsRef.current
            if (!g || g.done) return
            // #1637 WATCH: the proven pair takes ALL seats — the same line-cook
            // + runner emitters soscheck wins 8/8 seeds with; both re-plan from
            // live state every tick, so a mid-run re-seat is honest.
            const pads = watchingRef.current
                ? g.cooks.map((c, i) => emittersRef.current[i] ? emittersRef.current[i]({ gs: g, tick: g.tick }) : {})
                : g.cooks.map((c, i) => {
                    if (i === 0) return humanPad(keys1)
                    if (i === 1 && partnerHumanRef.current) return humanPad(keys2)
                    return emittersRef.current[i] ? emittersRef.current[i]({ gs: g, tick: g.tick }) : {}
                })
            stepGame(g, pads)
            recordLiveTick(pads)
            for (const f of drainFx(g)) { playFx(f); if (pumpHudRef.current) pumpHudRef.current(f) }
            dinerBar(g) // 4-bar diner loop under gameplay, ducked by alarms (#1292)
            radioDecay() // #2079 COPY chips + refuse flash fade with the sim clock
            const hud = hudRef.current
            if (g.score >= QUOTA && hud.lastScore < QUOTA) hud.stamp = 96 // big stamp the moment quota is made
            hud.lastScore = g.score
            if (g.done) { screenRef.current = 'over'; setUiScreen('over'); overAtRef.current = performance.now(); endRun(); if (watchingRef.current) { watchingRef.current = false; setWatching(false) } }
        }

        // Online frame: sample own seats D ahead, wait for every human stream,
        // step on identical seed + pads, hash-guard the boundary. A 3 s stall
        // means a dead friend: the host re-kicks the shift on a fresh seed.
        const netTick = () => {
            const g = gsRef.current
            if (!g || g.done) return
            const k = g.tick
            net.sync.prune(k)
            // walkie-talkie drain (#1416 gap 1): spread a finished take over the
            // wire inside the rate budget; the whole-sim sim never reads this.
            if (net.ptt.pending) net.ptt.drain((m) => { if (net.room) net.room.send('pad', m) })
            if (net.voice.flash && net.voice.flash.t > 0) net.voice.flash.t--
            radioDecay() // #2079: the same countdowns ride the online clock
            const ownSeat = net.role === 'host' ? 0 : net.slot
            // seat-control boundaries (#1416 gap-2 remainder): resume sampling
            // one pump ahead of the anchor (the pointer must still be at or
            // below tick `at`), flip human/watch state at the anchor tick —
            // both BEFORE this tick's pads are sampled, so the flip lands at
            // exactly tick `at` on every box.
            for (const seat of net.cmd.resume(k)) {
                if (seat === ownSeat && net.sync.mySeats.indexOf(seat) < 0) net.sync.mySeats.push(seat)
            }
            for (const c of net.cmd.due(k)) applyCmd(c)
            net.sync.pumpTo(k + net.sync.delay, (seat) => {
                if (seat === ownSeat) return keys1 // arrows/pad drive this device's seat, whatever slot it owns
                if (seat === net.partnerSeat && net.role === 'host') return keys2
                return {}
            })
            const cpuMasks = {}
            for (let s2 = 0; s2 < g.seats; s2++) {
                if (net.humans.indexOf(s2) < 0) {
                    const em = emittersRef.current[s2]
                    cpuMasks[s2] = padMask(em ? em({ gs: g, tick: k }) : {})
                }
            }
            if (!net.sync.ready(k, cpuMasks)) {
                // #1416 gap 2 — walkaway takeover: a seat blocked >grace whose
                // player LEFT the roster gets handed to the CPU (the NET tag
                // flips, a hand-off blip sounds) and the shift cooks on. A seat
                // that is merely lagging while still in the roster stays on the
                // old path: the notice overlay, then the host's re-kick.
                const st = net.sync.stats()
                if (st.stallRun > DROP_GRACE && net.room) {
                    const gone = st.stalledSeat
                    if (gone >= 0 && gone !== net.room.yourSlot && gone !== net.partnerSeat
                        && net.humans.indexOf(gone) >= 0 && net.room.slots.indexOf(gone) < 0
                        && net.sync.demote(gone)) {
                        net.humans = net.humans.filter((x) => x !== gone)
                        net.dropped.push(gone)
                        net.vin.drop(gone) // a departed seat's half-spoken take is dead, never played late
                        net.sync.watchSeats = net.humans.slice()
                        const hud2 = hudRef.current
                        hud2.dropFlash = { seat: gone, t: 120 }
                        netToast(`P${gone + 1} LEFT — CPU TAKES OVER`)
                        seatDropFx()
                    }
                }
                // the notice is now a persistent overlay (stallNotice, drawn in the HUD);
                // only the host can restart — it re-kicks the shift at the stall limit.
                if (net.sync.stats().stallRun > 180 && net.role === 'host') onlineStart()
                return
            }
            const pads = net.sync.assemble(k, cpuMasks)
            stepGame(g, pads)
            recordLiveTick(pads)
            for (const f of drainFx(g)) { playFx(f); if (pumpHudRef.current) pumpHudRef.current(f) }
            dinerBar(g)
            const hud = hudRef.current
            if (g.score >= QUOTA && hud.lastScore < QUOTA) hud.stamp = 96
            hud.lastScore = g.score
            if (k > 0 && k % net.sync.hashEvery === 0) {
                const r = net.sync.hash(k, hashState(g))
                if (r && r.desync !== undefined) netDesync()
            }
            if (g.done) { screenRef.current = 'over'; setUiScreen('over'); overAtRef.current = performance.now() }
        }

        const attractTick = () => {
            const a = attractRef.current
            if (!a) return
            const pads = a.cooks.map((c, i) => attractEmittersRef.current[i]({ gs: a, tick: a.tick }))
            stepGame(a, pads)
            drainFx(a)
            if (a.done) startAttract()
        }

        const loop = (now) => {
            raf = requestAnimationFrame(loop)
            const elapsed = Math.min(now - last, 250)
            last = now
            acc += elapsed
            let steps = 0
            while (acc >= FIXED_DT && steps < 8) {
                acc -= FIXED_DT
                steps++
                if (!pausedRef.current && !contractHoldsLoop()) {
                    tickN++
                    if (screenRef.current === 'play') (net.active ? netTick() : liveTick())
                    else if (screenRef.current === 'attract') attractTick()
                    else if (screenRef.current === 'over' || screenRef.current === 'select') attractTick()
                }
            }
            draw(tickN)
        }
        raf = requestAnimationFrame(loop)

        // ---------- drawing ----------
        let parts = [] // render-only particles (#1292); the sim never sees them
        let vs = 90210
        const rv = () => ((vs = (Math.imul(vs, 1664525) + 1013904223) >>> 0) / 4294967296)
        const draw = (t) => {
            const ctx = cvs.getContext('2d')
            ctx.imageSmoothingEnabled = false
            const S = sprites()
            const g = screenRef.current === 'play' || screenRef.current === 'over' ? gsRef.current : attractRef.current
            const hud = hudRef.current
            if (hud.toastT > 0) hud.toastT--
            if (hud.popT > 0) hud.popT--
            if (hud.shake > 0) hud.shake--

            // backdrop
            ctx.fillStyle = '#160d12'
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)
            if (!g) return
            ctx.save()
            if (hud.shake > 0) ctx.translate((hud.shake % 2 ? 1 : -1) * Math.min(3, hud.shake >> 1), (hud.shake % 3 ? 1 : -1))

            // kitchen tiles
            for (let y = 0; y < GRID_H; y++) {
                for (let x = 0; x < GRID_W; x++) {
                    const k = cellKind(x, y)
                    const px = KITCHEN_X + x * TILE, py = KITCHEN_Y + y * TILE
                    if (k === 'wall') ctx.drawImage(x === 8 ? S.wallMicro : S.wall, px, py) // #9917 gap 3: microwave breaks the grey run
                    else if (k === 'counter') ctx.drawImage(S.counter, px, py)
                    else if (k === 'cooler') ctx.drawImage(S.cooler, px, py)
                    else if (k === 'tap') ctx.drawImage(S.tap, px, py)
                    else if (k === 'window') ctx.drawImage(S.window, px, py)
                    else if (k === 'board') ctx.drawImage(S.board[g.board] || S.board.none, px, py)
                    else if (k === 'burner') {
                        const b = g.burners[x === 6 ? 0 : 1]
                        if (b.state === 'fire') ctx.drawImage(S.flame[Math.floor(t / 4) % 4], px, py)
                        else if (b.state === 'burnt') ctx.drawImage(S.burner.burnt, px, py)
                        else if (b.state === 'cooking') { ctx.drawImage(S.burner.empty, px, py); ctx.drawImage(S.item.patty, px + 6, py + 6) }
                        else if (b.state === 'ready') { ctx.drawImage(S.burner.empty, px, py); ctx.drawImage(S.item.pattyC, px + 6, py + 6) }
                        else ctx.drawImage(S.burner.empty, px, py)
                    } else if (k === 'pot') {
                        if (g.pot.state === 'boiling') ctx.drawImage(S.boil[Math.floor(t / 5) % 4], px, py)
                        else ctx.drawImage(S.pot[g.pot.state] || S.pot.empty, px, py)
                    } else ctx.drawImage(S.floor[(x + y) % 2], px, py)
                }
            }

            // pass props on the counter (#7680 gap 2): plates and slips waiting
            // at the pass, fixed columns, no sim state. Over the tiles so the
            // pass reads as a pass; actors draw after so cooks pass in front.
            for (const [col, spr, ox] of [
                [1, S.plateStack, 5], [4, S.plateStack, 6], [7, S.plateStack, 4],
                [3, S.ticketClip, 8], [6, S.ticketClip, 9], [9, S.ticketClip, 6],
            ]) ctx.drawImage(spr, KITCHEN_X + col * TILE + ox, KITCHEN_Y + 3 * TILE + 12)

            // burner progress rings
            for (let bi = 0; bi < 2; bi++) {
                const b = g.burners[bi]
                const px = KITCHEN_X + (6 + bi) * TILE, py = KITCHEN_Y
                if (b.state === 'cooking') {
                    const w = Math.round((TILE - 8) * Math.min(1, b.t / 210))
                    ctx.fillStyle = '#f8d038'; ctx.fillRect(px + 4, py + TILE - 3, w, 2)
                } else if (b.state === 'ready') {
                    const w = Math.round((TILE - 8) * Math.min(1, b.t / 180))
                    ctx.fillStyle = b.t > 120 ? '#f05030' : '#58d048'; ctx.fillRect(px + 4, py + TILE - 3, w, 2)
                }
            }
            // pot stir requirement
            if (g.pot.state === 'boiling') {
                const px = KITCHEN_X + STATION.pot[0] * TILE, py = KITCHEN_Y
                ctx.fillStyle = g.pot.since > 50 ? '#f05030' : '#58d048'
                ctx.fillRect(px + 4, py + TILE - 3, Math.round((TILE - 8) * (1 - g.pot.since / 80)), 2)
            }

            // Distinct alarm patterns for color-blind players (#1292): FIRE blinks
            // fast with an exclamation mark; a ruined (boiled-over) pot blinks slow
            // with a bubble squiggle. Different rate AND shape, not just hue.
            for (let bi = 0; bi < 2; bi++) {
                if (g.burners[bi].state === 'fire') {
                    const px = KITCHEN_X + (6 + bi) * TILE, py = KITCHEN_Y
                    if (t % 8 < 4) { ctx.strokeStyle = '#f8d038'; ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2) }
                    ctx.fillStyle = '#f8d038'; ctx.fillRect(px + TILE / 2, py - 5, 2, 4); ctx.fillRect(px + TILE / 2, py + 1, 2, 2)
                }
            }
            if (g.pot.state === 'ruined') {
                const px = KITCHEN_X + STATION.pot[0] * TILE, py = KITCHEN_Y
                if (t % 16 < 8) { ctx.strokeStyle = '#f8a038'; ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2) }
                ctx.fillStyle = '#f8a038'
                ctx.fillRect(px + 5, py - 3, 3, 2); ctx.fillRect(px + 10, py - 5, 3, 2); ctx.fillRect(px + 15, py - 3, 3, 2)
            }
            // #2119 scorch tell: a ready patty in the last SEAR_TELL ticks before
            // burning shimmers a TRAVELLING dashed border — moving dashes at a
            // third rate set, distinct in shape AND rate from fire's fast solid
            // `!` blink and the ruined pot's slow squiggle (color-blind law).
            for (let bi = 0; bi < 2; bi++) {
                const b = g.burners[bi]
                if (b.state === 'ready' && b.t > SEAR_OK - SEAR_TELL) {
                    const px = KITCHEN_X + (6 + bi) * TILE, py = KITCHEN_Y
                    ctx.strokeStyle = '#ffd23f'
                    ctx.setLineDash([4, 4])
                    ctx.lineDashOffset = -(Math.floor(t / 3) % 8)
                    ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3)
                    ctx.setLineDash([])
                    ctx.lineDashOffset = 0
                }
            }

            // floor items
            for (const f of g.floors) {
                const px = KITCHEN_X + f.x * TILE, py = KITCHEN_Y + f.y * TILE
                ctx.globalAlpha = f.dirty ? 0.8 : 1
                ctx.drawImage(S.item[f.item] || S.item.bun, px + 6, py + 8)
                if (f.dirty) { ctx.globalAlpha = 1; ctx.fillStyle = '#6a5030'; ctx.fillRect(px + 5, py + 16, 14, 2) }
                ctx.globalAlpha = 1
            }

            // runner post (#12978 item 3): the service half was bare checker
            // with one floating green box. The post is now a floor marking even
            // solo — steel wash, ink frame, hazard ticks — so the half reads as
            // a working kitchen; co-op keeps its yellow stand-here glow over it.
            {
                const mx = KITCHEN_X + RUNNER_POST[0] * TILE, my = KITCHEN_Y + RUNNER_POST[1] * TILE
                ctx.fillStyle = 'rgba(106,124,136,0.30)'
                ctx.fillRect(mx + 2, my + 2, TILE - 4, TILE - 4)
                ctx.fillStyle = '#181018' // ink frame
                ctx.fillRect(mx + 2, my + 2, TILE - 4, 1)
                ctx.fillRect(mx + 2, my + TILE - 3, TILE - 4, 1)
                ctx.fillRect(mx + 2, my + 2, 1, TILE - 4)
                ctx.fillRect(mx + TILE - 3, my + 2, 1, TILE - 4)
                ctx.fillStyle = '#f8d038' // hazard corner ticks
                ctx.fillRect(mx + 3, my + 3, 3, 1); ctx.fillRect(mx + 3, my + 3, 1, 3)
                ctx.fillRect(mx + TILE - 6, my + 3, 3, 1); ctx.fillRect(mx + TILE - 4, my + 3, 1, 3)
                ctx.fillRect(mx + 3, my + TILE - 4, 3, 1); ctx.fillRect(mx + 3, my + TILE - 6, 1, 3)
                ctx.fillRect(mx + TILE - 6, my + TILE - 4, 3, 1); ctx.fillRect(mx + TILE - 4, my + TILE - 6, 1, 3)
                if (g.seats > 1) {
                    ctx.fillStyle = 'rgba(240,220,120,0.16)' // co-op: stand here
                    ctx.fillRect(mx + 3, my + 3, TILE - 6, TILE - 6)
                }
            }

            // projectiles (arc by flight progress)
            for (const pr of g.projs) {
                const px = KITCHEN_X + pr.x * TILE + pr.dx * (pr.n % 5) * (TILE / 5)
                const py = KITCHEN_Y + pr.y * TILE + pr.dy * (pr.n % 5) * (TILE / 5) - Math.round(Math.sin(Math.min(1, pr.n / 25) * Math.PI) * 10)
                ctx.drawImage(S.item[pr.item] || S.item.bun, px + 6, py + 4)
            }

            // cooks — #1292: glide between cells, 2-frame paddle-walk flipping
            // every 4 ticks, and a squash flourish when a cook turns to face.
            // Step and paint are split (#6747): the glide advances once per
            // frame in stepCooks, while paintCooks can run again after the
            // attract copy scrim — the demo cooks stay full-bright over the
            // dimmed diorama, so the title screen shows a running shift.
            const stepCooks = () => {
                for (const c of g.cooks) {
                    let a = hud.walk[c.seat]
                    if (!a) a = hud.walk[c.seat] = { x: c.x, y: c.y, face: c.face, turn: 0, moving: false, still: 99 }
                    const ddx = c.x - a.x, ddy = c.y - a.y
                    a.moving = Math.abs(ddx) + Math.abs(ddy) > 0.04
                    a.x += ddx * 0.34; a.y += ddy * 0.34
                    if (a.face !== c.face) { a.turn = 5; a.face = c.face }
                    if (a.turn > 0) a.turn--
                    // #8683: ticks since the last step — drives the apron-hem
                    // settle beat (ART.md Rule 2: the cloth settles after the
                    // motion ends), then hands back to the idle pose
                    a.still = a.moving ? 0 : a.still + 1
                }
            }
            const paintCooks = () => {
                for (const c of g.cooks) {
                    const a = hud.walk[c.seat]
                    const moving = a.moving
                    const px = KITCHEN_X + a.x * TILE, py = KITCHEN_Y + a.y * TILE - 6 - (moving ? (((t >> 2) + c.seat) % 2) : 0)
                    // #8683: walk cycle while stepping, then the apron-hem
                    // settle beat (swing + crouch, rest) once the cook stops —
                    // the trailing element Rule 2 asks for on a watched hero
                    const frame = moving ? (Math.floor(t / 4) + c.seat) % 4 : 0
                    const img = moving ? S.cook[c.seat % 4][frame]
                        : a.still <= 12 ? S.cookSettle[c.seat % 4][a.still < 6 ? 0 : 1]
                            : S.cook[c.seat % 4][0]
                    const sq = a.turn > 0 ? 0.82 : 1
                    // grounded shadow on the tile ground, outside the bob so the
                    // cook reads as standing ON the floor (#7662 gap #1)
                    ctx.drawImage(S.cookShadow, px, KITCHEN_Y + a.y * TILE + 16)
                    ctx.save()
                    ctx.translate(px + TILE / 2, 0)
                    ctx.scale((c.face === 'left' ? -1 : 1) * sq, 1)
                    ctx.drawImage(img, -9, py - 1)
                    ctx.restore()
                    // facing pips (eyes/mouth) — ON the face band (#9917 art pass).
                    // The old pips landed on the arm column (left) or left of the
                    // face centre (down/right), and 'up' drew nothing: a blank skin
                    // band, i.e. a faceless back of head on the game's declared star.
                    // The sprite's face band is px+8..px+15, rows py+6..py+9 under
                    // the hat-brim shade (skinLo neck row at py+10); mirroring for a
                    // left-facing cook maps that symmetric band onto itself, so the
                    // offsets hold in both orientations. Eyes sit symmetric about the
                    // face centre px+11.5, the down cook gets a mid-yell mouth (the
                    // shout in the title), and 'up' shows the back of the hat.
                    if (c.face === 'down') {
                        ctx.fillStyle = '#181018'
                        ctx.fillRect(px + 9, py + 7, 2, 2); ctx.fillRect(px + 13, py + 7, 2, 2)
                        ctx.fillRect(px + 11, py + 9, 2, 1) // mid-yell mouth
                    } else if (c.face === 'right') {
                        ctx.fillStyle = '#181018'; ctx.fillRect(px + 13, py + 7, 2, 2)
                    } else if (c.face === 'left') {
                        ctx.fillStyle = '#181018'; ctx.fillRect(px + 10, py + 7, 2, 2)
                    } else {
                        // back of head: the hat (#f4f0e4, art.js PAL.hat — hex
                        // literal per index.jsx convention) covering rows py+6..py+9
                        ctx.fillStyle = '#f4f0e4'; ctx.fillRect(px + 8, py + 6, 8, 4)
                    }
                    // carried item above head (rocking with the step)
                    if (c.holding) {
                        ctx.drawImage(S.item[c.holding] || S.item.bun, px + 6 + (moving ? (((t >> 3) + c.seat) % 2) * 2 - 1 : 0), py - 11)
                        if (c.dirty) { ctx.fillStyle = '#6a5030'; ctx.fillRect(px + 5, py - 2, 14, 2) }
                    }
                    // #2084 (1): the radio has a BODY — whoever is on air visibly
                    // holds the mic at the mouth (local coords ride the facing
                    // transform, so it mirrors; 2-frame blink = the take breathes).
                    const myTalkSeat = net.active ? (net.role === 'host' ? 0 : net.slot) : 0
                    const vfl = net.voice.flash
                    const onAir = (c.seat === myTalkSeat && radioBusy()) ||
                        (vfl && vfl.t > 0 && vfl.seat === c.seat)
                    if (onAir) ctx.drawImage(S.radio[(t >> 2) % 2], -1, py + 2)
                    // #2079/#2084 COPY — the line answers your shout: a thermal chip
                    // over the cook, tail to the head, cyan dot = radio, not ticket.
                    // The line varies its word, the whole chip jitters like a
                    // squelch breaking, and a far cook (across the counter) answers
                    // on fainter paper — position reads on the air.
                    if (net.voice.acks[c.seat] > 0) {
                        const line = net.voice.ackLine[c.seat] || 'COPY'
                        const far = !!net.voice.ackFar[c.seat]
                        ctx.font = '5px "Press Start 2P", monospace'
                        const bw = Math.max(26, Math.ceil(ctx.measureText(line).width) + 8)
                        const bh = 10
                        const wig = ((t >> 1) + c.seat) % 3 - 1
                        const bx = Math.max(1, Math.min(CANVAS_W - bw - 1, px + TILE / 2 - bw / 2 + wig))
                        const by = py - 24 + ((t >> 2) + c.seat) % 2
                        ctx.fillStyle = far ? '#c8bfa4' : '#f4ead8'
                        ctx.fillRect(bx, by, bw, bh)
                        ctx.fillRect(Math.max(1, Math.min(CANVAS_W - 3, px + TILE / 2 - 1 + wig)), by + bh, 2, 2)
                        ctx.fillStyle = far ? '#4a3f48' : '#20101a'
                        ctx.fillText(line, bx + 3, by + 7)
                        ctx.fillStyle = '#7ee0ff'
                        ctx.fillRect(bx + bw - 4, by + 2, 2, 2)
                    }
                }
            }
            stepCooks()
            paintCooks()

            ctx.restore()

            // ---------- particles + impact pops (#1292, pure render juice) ----------
            // fire drifts 2-frame smoke and flicks embers along the counter line;
            // burnt patties smoulder; a ruined pot puffs.
            for (let bi = 0; bi < 2; bi++) {
                const b = g.burners[bi]
                const bx = KITCHEN_X + (6 + bi) * TILE, by = KITCHEN_Y + TILE - 10
                if (b.state === 'fire') {
                    if (t % 4 === (bi ? 2 : 0)) parts.push({ k: 's', x: bx + 6 + rv() * 10, y: by - 4, vx: 0.14 + rv() * 0.1, vy: -0.36, life: 42 })
                    if (t % 7 === bi) parts.push({ k: 'e', x: bx + 5 + rv() * 14, y: by - 8, vx: (rv() - 0.5) * 0.6, vy: -0.9, life: 24 })
                } else if (b.state === 'burnt' && t % 12 === bi) {
                    parts.push({ k: 's', x: bx + 10, y: by - 6, vx: 0.1, vy: -0.22, life: 30 })
                }
            }
            if (g.pot.state === 'ruined' && t % 14 === 0) parts.push({ k: 's', x: KITCHEN_X + STATION.pot[0] * TILE + 8, y: KITCHEN_Y + 14, vx: 0.12, vy: -0.2, life: 28 })
            if (parts.length > 90) parts.splice(0, parts.length - 90)
            for (let i = parts.length - 1; i >= 0; i--) {
                const p = parts[i]
                p.x += p.vx; p.y += p.vy
                if (--p.life <= 0) { parts.splice(i, 1); continue }
                if (p.k === 's') {
                    ctx.globalAlpha = (p.life / 42) * 0.5
                    ctx.fillStyle = '#c8c0c8'
                    const sz = 2 + ((42 - p.life) >> 3) // 2-frame-ish growth
                    ctx.fillRect(Math.round(p.x), Math.round(p.y + ((42 - p.life) % 2)), sz, sz)
                } else {
                    ctx.globalAlpha = p.life / 24
                    ctx.fillStyle = p.life > 10 ? '#f8d038' : '#f07820'
                    ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 2)
                }
            }
            ctx.globalAlpha = 1
            // impact pops: catch rings, serve plates, douse steam, boil-over splat, idle-tap puffs
            for (let i = hud.pops.length - 1; i >= 0; i--) {
                const p = hud.pops[i]
                p.t++
                const lifeMax = p.k === 'serve' ? 44 : p.k === 'nada' ? 14 : 24
                if (p.t > lifeMax) { hud.pops.splice(i, 1); continue }
                const wx = KITCHEN_X + p.x * TILE + TILE / 2, wy = KITCHEN_Y + p.y * TILE + TILE / 2
                if (p.k === 'catch') {
                    ctx.globalAlpha = 1 - p.t / lifeMax
                    ctx.strokeStyle = '#fff8d0'
                    ctx.strokeRect(wx - 4 - p.t, wy - 4 - p.t, 8 + p.t * 2, 8 + p.t * 2)
                    ctx.globalAlpha = 1
                } else if (p.k === 'serve') {
                    const rise = Math.round(Math.sin(Math.min(1, p.t / 40) * Math.PI) * 16)
                    ctx.globalAlpha = 1 - p.t / lifeMax * 0.6
                    ctx.fillStyle = 'rgba(255,248,208,0.30)'
                    ctx.fillRect(wx - 14, wy - 12 - rise, 28, 18)
                    ctx.fillStyle = '#f0ead8' // plate stack rising off the window
                    ctx.fillRect(wx - 8, wy - 4 - rise, 16, 3)
                    ctx.fillRect(wx - 6, wy - 7 - rise, 12, 3)
                    ctx.fillStyle = '#ffd54f'
                    ctx.font = '6px "Press Start 2P", monospace'
                    ctx.fillText(`+${p.pts}`, wx - 8, wy - 12 - rise)
                    ctx.globalAlpha = 1
                } else if (p.k === 'douse') {
                    ctx.globalAlpha = 1 - p.t / lifeMax
                    ctx.fillStyle = '#e8f0f4'
                    ctx.fillRect(wx - 6, wy - 4 - p.t, 4, 3)
                    ctx.fillRect(wx + 1, wy - 7 - p.t, 5, 4)
                    ctx.globalAlpha = 1
                } else if (p.k === 'cool') { // #2113 cyan pour ring + short steam on a cooled pan
                    ctx.globalAlpha = 1 - p.t / lifeMax
                    ctx.strokeStyle = '#7fd4e8'
                    ctx.strokeRect(wx - 3 - p.t, wy - 3 - p.t, 6 + p.t * 2, 6 + p.t * 2)
                    ctx.fillStyle = '#cfe9f0'
                    ctx.fillRect(wx - 4, wy - 3 - p.t, 3, 2)
                    ctx.fillRect(wx + 2, wy - 5 - p.t, 3, 3)
                    ctx.globalAlpha = 1
                } else if (p.k === 'splat') {
                    ctx.globalAlpha = 1 - p.t / lifeMax
                    ctx.fillStyle = '#7c5820'
                    ctx.fillRect(wx - 10, wy + 10, 5, 2); ctx.fillRect(wx + 4, wy + 12, 6, 2); ctx.fillRect(wx - 2, wy + 14, 4, 2)
                    ctx.globalAlpha = 1
                } else if (p.k === 'nada') {
                    // #3143 nothing there — a soft grey tap-puff at the faced cell:
                    // a quick shrink-ring over a center dot (shortest pop in the
                    // frame: an answer, not an event).
                    ctx.globalAlpha = 1 - p.t / lifeMax
                    ctx.strokeStyle = '#b8b0a0'
                    ctx.strokeRect(wx - 6 + p.t, wy - 6 + p.t, 12 - p.t, 12 - p.t)
                    ctx.fillStyle = '#f0ead8'
                    ctx.fillRect(wx - 1, wy - 1, 2, 2)
                    ctx.globalAlpha = 1
                }
            }
            // window plate-stack bump right after a serve
            if (hud.bump > 0) {
                hud.bump--
                ctx.strokeStyle = hud.bump % 4 < 2 ? '#ffe082' : '#58d048'
                ctx.strokeRect(KITCHEN_X + 1, KITCHEN_Y + STATION.window[1] * TILE + 1, TILE - 2, TILE - 2)
            }

            // desync rewind flicker (#1416 gap 5): while the receipt prints —
            // and for the snap-forward when the snapshot lands — the kitchen
            // tears like rewinding tape: screen-space slice offsets plus a
            // travelling scanline, deterministic off the frame counter.
            const dz = hud.desync
            if (dz && (dz.phase === 'print' || (dz.phase === 'ok' && dz.t < 8))) {
                const kH = GRID_H * TILE
                for (let i = 0; i < 3; i++) {
                    const sy = KITCHEN_Y + ((t * 37 + i * 53) % (kH - 6))
                    const dxoff = ((t + i) % 2 ? 1 : -1) * (2 + ((t * 13 + i * 7) % 5))
                    ctx.drawImage(cvs, 0, sy, CANVAS_W, 6, dxoff, sy, CANVAS_W, 6)
                }
                ctx.fillStyle = Math.floor(t / 2) % 2 ? 'rgba(126,224,255,0.35)' : 'rgba(240,80,48,0.30)'
                ctx.fillRect(0, KITCHEN_Y + ((t * 29) % kH), CANVAS_W, 1)
            }

            // ---------- HUD ----------
            ctx.fillStyle = '#20101a'
            ctx.fillRect(0, 0, CANVAS_W, 44)
            ctx.fillStyle = '#38d058'
            ctx.fillRect(0, 43, CANVAS_W, 1)
            // neon sign
            ctx.font = '9px "Press Start 2P", monospace'
            ctx.fillStyle = Math.floor(t / 30) % 2 ? '#f06292' : '#ff8fb0'
            ctx.fillText('SHORT ORDER', 6, 12)
            ctx.fillStyle = '#ffd54f'
            ctx.fillText('SHOUT', 6, 24)
            // clock + score + strikes
            const remain = Math.max(0, SHIFT_TICKS - g.tick)
            const mm = Math.floor(remain / 3600), ss = Math.floor((remain % 3600) / 60)
            ctx.fillStyle = remain < 900 && Math.floor(t / 20) % 2 ? '#ff5252' : '#e8e0d0'
            ctx.fillText(`${mm}:${ss < 10 ? '0' : ''}${ss}`, 6, 38)
            // #3914: right-align the score block so the digits clear the diner
            // tip meter (bx=170 below) — at 6px advance/glyph the left-aligned
            // block ran underneath the bottle. Strikes keep their position.
            ctx.textAlign = 'right'
            ctx.fillStyle = hud.popT > 0 ? '#ffe082' : '#e8e0d0'
            ctx.font = '10px "Press Start 2P", monospace'
            ctx.fillText(`SCORE ${g.score}`, 162, 13)
            ctx.font = '9px "Press Start 2P", monospace'
            ctx.fillStyle = '#c8bfa4'
            ctx.fillText(`QUOTA ${QUOTA}`, 162, 24)
            ctx.textAlign = 'left'
            for (let i = 0; i < MAX_STRIKES; i++) {
                ctx.fillStyle = i < g.strikes ? '#ff5252' : '#3a2430'
                ctx.fillRect(130 + i * 12, 30, 8, 8)
            }
            // diner tip meter (#1292): a ketchup bottle that fills toward the next
            // 5-serve streak; when it's full the next streak ding is earned.
            {
                const fill = (g.served % 5) / 5
                const bx = 170
                ctx.fillStyle = '#3a2430'; ctx.fillRect(bx, 8, 14, 32)
                ctx.fillStyle = '#8a2018'
                const fh = Math.round(26 * fill)
                if (fh > 0) ctx.fillRect(bx + 2, 36 - fh, 10, fh)
                ctx.fillStyle = '#d03828'; ctx.fillRect(bx + 3, 3, 8, 5); ctx.fillRect(bx + 5, 1, 4, 2) // cap + nozzle
                ctx.fillStyle = '#f0ead8'; ctx.fillRect(bx + 2, 16, 10, 5) // label band
                if (fill === 0 && g.served > 0 && Math.floor(t / 8) % 2) { ctx.strokeStyle = '#ffd54f'; ctx.strokeRect(bx - 1, 2, 16, 39) }
            }
            // ticket rail — new slips slide in from the right (#1292), fanfare print
            const rail = g.tickets.slice(0, 3)
            {
                const ids = new Set(g.tickets.map((tk) => tk.id))
                for (const k of Object.keys(hud.slide)) if (!ids.has(Number(k))) delete hud.slide[k]
            }
            rail.forEach((tk, i) => {
                let s = hud.slide[tk.id]
                if (s === undefined) s = hud.slide[tk.id] = 0
                const entering = s < 18
                const off = entering ? Math.round((1 - s / 18) * 64) : 0
                hud.slide[tk.id] = s + 1
                const tx = 196 + i * 42 + off, ty = 4
                if (entering) ctx.globalAlpha = 0.35 + 0.65 * (s / 18)
                ctx.drawImage(S.slip[tk.dish], tx, ty)
                const frac = Math.max(0, tk.left / tk.total)
                ctx.fillStyle = '#20101a'; ctx.fillRect(tx + 3, ty + 22, 28, 4)
                ctx.fillStyle = frac > 0.5 ? '#58d048' : frac > 0.25 ? '#f8d038' : '#f05030'
                ctx.fillRect(tx + 3, ty + 22, Math.round(28 * frac), 4)
                ctx.globalAlpha = 1
            })

            // bottom strip — #11540 gap 1: the band rides the maroon
            // backsplash family (PAL.wall) under cream text (PAL.floorA);
            // dark grey on near-black was below the readability threshold.
            ctx.fillStyle = '#3a2626'; ctx.fillRect(0, KITCHEN_Y + GRID_H * TILE, CANVAS_W, CANVAS_H - (KITCHEN_Y + GRID_H * TILE))
            ctx.font = '6px "Press Start 2P", monospace'
            ctx.fillStyle = '#d8cba6'
            let legend
            if (net.active) {
                const ownSeat = net.role === 'host' ? 0 : net.slot
                const df = hud.dropFlash
                if (df && df.t > 0) df.t--
                // #1416 gap-2 remainder — the seat tags ARE the chips for the
                // host: remote-human tags carry a mustard dotted underline
                // (tap = demote to CPU), connected-demoted tags a green one
                // (tap = promote back). Guests see the same tags, no marks.
                const canTap = net.role === 'host' && screenRef.current === 'play'
                chipRects = []
                // #1468 QA: a tapped command rides the wire until its anchor tick
                // (~0.5 s away) — a mustard shrink-countdown under the chip shows
                // the order is in flight. HUD-only; reads cmd/sync stats.
                const pend = canTap ? net.cmd.stats().pending : []
                const kNow = net.sync.stats().nextSample
                const audible = net.vin.speaking()
                const heardSeat = net.vin.lastHeardSeat
                let cx = 6
                for (let i = 0; i < g.seats; i++) {
                    const txt = `P${i + 1}${i === ownSeat || i === net.partnerSeat ? ' YOU' : net.humans.indexOf(i) >= 0 ? ' NET' : df && df.seat === i && df.t > 0 ? (df.up ? ' NET!' : ' CPU!') : ' CPU'}`
                    const w = ctx.measureText(txt).width
                    // #1468 QA: the tag blinks cyan while that seat is AUDIBLE —
                    // your own live mic (self-mirror of the remote Pn SPOKE
                    // flash) or a friend's take playing back, so an echo refusal
                    // (`Pn TALKING — WAIT`) has a face on the strip.
                    const hot = (net.voice.live && i === ownSeat) || (audible && heardSeat === i)
                    ctx.fillStyle = df && df.seat === i && df.t > 0 && Math.floor(df.t / 6) % 2 ? '#ffd23f'
                        : hot && Math.floor(performance.now() / 180) % 2 ? '#7ee0ff' : '#d8cba6'
                    ctx.fillText(txt, cx, CANVAS_H - 3)
                    if (canTap) {
                        let tap = null
                        if (net.humans.indexOf(i) >= 0 && i !== ownSeat && i !== net.partnerSeat) tap = 'cpu'
                        else if (net.humans.indexOf(i) < 0 && net.dropped.indexOf(i) >= 0 && net.room && net.room.slots.indexOf(i) >= 0) tap = 'hum'
                        if (tap) {
                            ctx.fillStyle = tap === 'cpu' ? '#e8b028' : '#58d048'
                            for (let dx = 0; dx < w; dx += 3) ctx.fillRect(cx + dx, CANVAS_H - 1, Math.min(2, w - dx), 1)
                            // #1468 QA: thumb-tall hit box (was a 6px graze strip)
                            chipRects.push({ seat: i, tap, rect: { x: cx - 2, y: CHIP_ZONE.y, w: w + 4, h: CHIP_MIN_H } })
                        }
                        const pc = pend.find((c) => c.seat === i)
                        if (pc) {
                            const frac = Math.max(0, Math.min(1, (pc.at - kNow) / net.cmd.LEAD))
                            ctx.fillStyle = Math.floor(performance.now() / 120) % 2 ? '#e8b028' : '#7a5c14'
                            ctx.fillRect(cx, CANVAS_H - 2, Math.max(2, Math.round(w * frac)), 2)
                        }
                    }
                    cx += w + 6
                }
                ctx.fillStyle = '#d8cba6'
                if (net.room && net.room.code) ctx.fillText(`ROOM ${net.room.code}${net.sync.stats().stallRun > 8 ? ' SYNC...' : ''}`, 150, CANVAS_H - 3)
                // latency pips (#1416 gap 3): one order-light per remote human,
                // lit green/amber/red by honest echo RTT, dim until the link
                // answers (or goes quiet past RTT_STALE_MS). Left of the mic.
                const pips = net.rtt.pips()
                const remote = net.humans.filter((i) => i !== ownSeat && i !== net.partnerSeat)
                remote.forEach((seat, i) => {
                    // #1468 QA: pips draw inside PIP_ZONE — clear of the bigger
                    // MIC/VOX hit boxes (art.js zone asserts).
                    const px = CANVAS_W - 48 - (remote.length - i) * 20
                    ctx.fillStyle = '#c8bfa4'
                    ctx.fillText(`P${seat + 1}`, px, CANVAS_H - 3)
                    const ms = pips[seat]
                    ctx.fillStyle = ms === undefined ? '#4a3a4a' : net.rtt.color(ms)
                    ctx.fillRect(px + 12, CANVAS_H - 8, 4, 5)
                })
                // PTT mic light + heard-flash (#1416 gap 1): your own live mic
                // blinks green; a friend's finished take flashes seat + length.
                // #12978 item 7: the radio status rides the top HUD's free centre
                // slot (between clock and strikes). The old strip row-2 at
                // baseline CANVAS_H-11 sat ON the walkable floor — the opaque
                // band only starts at KITCHEN_Y + GRID_H*TILE — so cooks walked
                // through the label. Same text, same blink, out of the playfield.
                if (net.voice.live) {
                    ctx.fillStyle = Math.floor(performance.now() / 250) % 2 ? '#38e07b' : '#1d7a44'
                    ctx.fillText('MIC LIVE', 44, 38)
                } else if (net.ptt.pending > 0) {
                    // #2079 the take is draining — the hands are still on the radio
                    ctx.fillStyle = Math.floor(performance.now() / 150) % 2 ? '#ffd23f' : '#7a5c14'
                    ctx.fillText('SEND...', 44, 38)
                } else {
                    ctx.fillStyle = '#c8bfa4'
                    ctx.fillText('V=TALK', 44, 38)
                }
                const vf = net.voice.flash
                if (vf && vf.t > 0 && Math.floor(vf.t / 8) % 2) {
                    ctx.fillStyle = '#7ee0ff'
                    ctx.fillText(`P${vf.seat + 1} SPOKE ${(vf.ms / 1000).toFixed(1)}s`, 230, 38)
                }
                // voice chips (#1416 voice stage): the VOX arm chip (M) and a
                // hold-to-talk mic — phones finally get walkie-talkie; mouse
                // users can drive both too.
                if (screenRef.current === 'play') {
                    if (voxPress > 0) voxPress-- // #1468 QA press-depress countdown
                    const armed = net.voice.enabled
                    const voxDown = voxPress > 0
                    // #1468 QA: thumb-standard chips (art.js MIC/VOX rects,
                    // >=20px tall) with a press-depress frame on both chips.
                    ctx.fillStyle = '#241420'
                    ctx.fillRect(VOX_RECT.x, VOX_RECT.y + (voxDown ? 1 : 0), VOX_RECT.w, VOX_RECT.h)
                    ctx.fillRect(MIC_RECT.x, MIC_RECT.y + (micHold ? 1 : 0), MIC_RECT.w, MIC_RECT.h)
                    ctx.strokeStyle = armed ? '#3f7a4c' : '#7a3f44'
                    ctx.strokeRect(VOX_RECT.x + 0.5, VOX_RECT.y + (voxDown ? 1.5 : 0.5), VOX_RECT.w - 1, VOX_RECT.h - 1)
                    ctx.strokeRect(MIC_RECT.x + 0.5, MIC_RECT.y + (micHold ? 1.5 : 0.5), MIC_RECT.w - 1, MIC_RECT.h - 1)
                    ctx.fillStyle = armed ? '#8ce098' : '#e08888'
                    ctx.fillText(armed ? 'ON' : 'OFF', VOX_RECT.x + 5, VOX_RECT.y + 13 + (voxDown ? 1 : 0))
                    const live = net.voice.live && Math.floor(performance.now() / 200) % 2
                    ctx.fillStyle = live ? '#38e07b' : (armed ? '#8ad8a0' : '#6a4a52')
                    const mx = MIC_RECT.x + 6, my = MIC_RECT.y + 4 + (micHold ? 1 : 0)
                    ctx.fillRect(mx + 1, my, 2, 1) // capsule dome
                    ctx.fillRect(mx, my + 1, 4, 5) // capsule
                    ctx.fillRect(mx - 2, my + 4, 1, 3); ctx.fillRect(mx + 5, my + 4, 1, 3) // yoke
                    ctx.fillRect(mx + 1, my + 7, 4, 1); ctx.fillRect(mx + 2, my + 8, 2, 1); ctx.fillRect(mx + 1, my + 9, 4, 1) // stem + base
                    if (micHold) { ctx.strokeStyle = '#7ee0ff'; ctx.strokeRect(MIC_RECT.x - 1.5, MIC_RECT.y + 1.5, MIC_RECT.w + 3, MIC_RECT.h - 3) }
                    // #2079 refusal blink: A/B was attempted mid-take
                    if (radioDenied > 0 && Math.floor(radioDenied / 4) % 2) { ctx.strokeStyle = denyStreak >= SOFT_AT ? '#8a4030' : '#f05030'; ctx.strokeRect(MIC_RECT.x - 2.5, MIC_RECT.y + 0.5, MIC_RECT.w + 5, MIC_RECT.h + 5) }
                    drawMicMeter(ctx, remote.length)
                }
            } else {
                legend = ['1', '2', '3', '4'].slice(0, g.seats).map((n, i) => `P${n}${i === 0 ? ' YOU' : partnerHumanRef.current && i === 1 && screenRef.current === 'play' ? ' YOU' : ' CPU'}`).join(' ')
                // #12257: the legend right-aligns into the chip-free band —
                // the MIC/VOX thumb chips ride this row from VOX_RECT.x and
                // the seat tags own the left edge, so a fixed x=150 start ran
                // the tail under the chips (#12257 clip). Measure and place
                // between them; if the line cannot fit (a wider pixel font
                // ever loads), split it across the strip's two rows instead.
                const legRight = VOX_RECT.x - 6
                const legTxt = IS_TOUCH ? 'PAD MOVE  FACE TAKE  FACE TOSS' : 'ARROWS MOVE SPACE TAKE B TOSS V RADIO'
                const legW = ctx.measureText(legTxt).width
                if (legW + ctx.measureText(legend).width + 12 <= legRight) {
                    ctx.fillText(legTxt, legRight - legW, CANVAS_H - 3)
                } else {
                    const legR1 = IS_TOUCH ? 'PAD MOVE  FACE TAKE' : 'ARROWS MOVE  SPACE TAKE'
                    const legR2 = IS_TOUCH ? 'FACE TOSS' : 'B TOSS V RADIO'
                    ctx.fillText(legR1, legRight - ctx.measureText(legR1).width, CANVAS_H - 3)
                    // the split tail rides the top-HUD status slot (#12978 item 7 —
                    // the strip's floor row-2 is gone); it and the radio status are
                    // mutually exclusive: the tail only shows when the radio is idle
                    // and unarmed, the status only when busy or armed.
                    if (!radioBusy() && !net.voice.enabled) ctx.fillText(legR2, 44, 38)
                }
                // #2079 the radio exists solo too: the same MIC/VOX chips and
                // ON-AIR light ride the offline strip (tap the mic on a phone,
                // hold V on a keyboard), so a solo cook can key up and the
                // CPU line answers. Same rects, same thumb standard (#1468).
                if (screenRef.current === 'play') {
                    if (voxPress > 0) voxPress--
                    const armed = net.voice.enabled
                    const voxDown = voxPress > 0
                    ctx.fillStyle = '#241420'
                    ctx.fillRect(VOX_RECT.x, VOX_RECT.y + (voxDown ? 1 : 0), VOX_RECT.w, VOX_RECT.h)
                    ctx.fillRect(MIC_RECT.x, MIC_RECT.y + (micHold ? 1 : 0), MIC_RECT.w, MIC_RECT.h)
                    ctx.strokeStyle = armed ? '#3f7a4c' : '#7a3f44'
                    ctx.strokeRect(VOX_RECT.x + 0.5, VOX_RECT.y + (voxDown ? 1.5 : 0.5), VOX_RECT.w - 1, VOX_RECT.h - 1)
                    ctx.strokeRect(MIC_RECT.x + 0.5, MIC_RECT.y + (micHold ? 1.5 : 0.5), MIC_RECT.w - 1, MIC_RECT.h - 1)
                    ctx.fillStyle = armed ? '#8ce098' : '#e08888'
                    ctx.fillText(armed ? 'ON' : 'OFF', VOX_RECT.x + 5, VOX_RECT.y + 13 + (voxDown ? 1 : 0))
                    const micHot = net.voice.live || net.voice.rig
                    ctx.fillStyle = micHot && Math.floor(performance.now() / 200) % 2 ? '#38e07b' : (armed ? '#8ad8a0' : '#6a4a52')
                    const smx = MIC_RECT.x + 6, smy = MIC_RECT.y + 4 + (micHold ? 1 : 0)
                    ctx.fillRect(smx + 1, smy, 2, 1)
                    ctx.fillRect(smx, smy + 1, 4, 5)
                    ctx.fillRect(smx - 2, smy + 4, 1, 3); ctx.fillRect(smx + 5, smy + 4, 1, 3)
                    ctx.fillRect(smx + 1, smy + 7, 4, 1); ctx.fillRect(smx + 2, smy + 8, 2, 1); ctx.fillRect(smx + 1, smy + 9, 4, 1)
                    if (micHold) { ctx.strokeStyle = '#7ee0ff'; ctx.strokeRect(MIC_RECT.x - 1.5, MIC_RECT.y + 1.5, MIC_RECT.w + 3, MIC_RECT.h - 3) }
                    if (radioDenied > 0 && Math.floor(radioDenied / 4) % 2) { ctx.strokeStyle = denyStreak >= SOFT_AT ? '#8a4030' : '#f05030'; ctx.strokeRect(MIC_RECT.x - 2.5, MIC_RECT.y + 0.5, MIC_RECT.w + 5, MIC_RECT.h + 5) }
                    if (radioBusy()) {
                        ctx.fillStyle = Math.floor(performance.now() / 150) % 2 ? '#ffd23f' : '#7a5c14'
                        ctx.fillText('ON AIR', 44, 38) // #12978 item 7: top-HUD slot, off the floor
                    } else if (armed) {
                        ctx.fillStyle = '#c8bfa4'
                        ctx.fillText('V=RADIO', 44, 38)
                    }
                    drawMicMeter(ctx, 0)
                }
            }
            // #11540 gap 1: the legend keeps its own cream — in the solo-play
            // branch the last fillStyle before here can be a chip or tag colour.
            ctx.fillStyle = '#d8cba6'
            if (legend) ctx.fillText(legend, 6, CANVAS_H - 3)

            // toast
            if (hud.toastT > 0 && hud.toast) {
                ctx.font = '8px "Press Start 2P", monospace'
                const w = ctx.measureText(hud.toast).width
                ctx.fillStyle = 'rgba(20,8,16,0.85)'
                ctx.fillRect(CANVAS_W / 2 - w / 2 - 6, 52, w + 12, 16)
                ctx.fillStyle = '#ffd54f'
                ctx.fillText(hud.toast, CANVAS_W / 2 - w / 2, 63)
            }

            // desync receipt (#1416 gap 5): the NET warning prints from the
            // rail in paper and ink like the order slips — red DESYNC while the
            // sims heal, green RE-SYNCED when the host snapshot lands, then it
            // tears off. 46 = just under the rail; hold out past 3 s in case
            // the heal never comes (dead link — the notice still clears).
            if (hud.desync && screenRef.current === 'play') {
                const d = hud.desync
                d.t++
                let drawH = 34, dy = 0, alpha = 1
                if (d.phase === 'print') {
                    drawH = Math.max(2, Math.round(34 * Math.min(1, d.t / 14)))
                    if (d.t >= 14) { d.phase = 'hold'; d.t = 0 }
                } else if (d.phase === 'ok') {
                    if (d.t >= 26) { d.phase = 'tear'; d.t = 0 }
                } else if (d.phase === 'hold') {
                    if (d.t >= 180) { d.phase = 'tear'; d.t = 0 }
                } else if (d.phase === 'tear') {
                    dy = Math.round(d.t * 1.5); alpha = Math.max(0, 1 - d.t / 16)
                    if (d.t >= 16) hud.desync = null
                }
                if (hud.desync) {
                    const rw = 76, rx = Math.round((CANVAS_W - rw) / 2), ry = 46 + dy
                    ctx.save()
                    ctx.globalAlpha = alpha
                    ctx.fillStyle = '#f0ead8'; ctx.fillRect(rx, ry, rw, drawH) // thermal paper
                    ctx.fillStyle = '#dcd4be'
                    for (let yy = ry + 2; yy < ry + drawH; yy += 3) ctx.fillRect(rx, yy, rw, 1) // printer scan
                    ctx.fillStyle = '#c8bfa4'
                    for (let xx = 0; xx < rw; xx += 4) ctx.fillRect(rx + xx, ry + drawH - 2, 2, 2) // torn edge
                    ctx.fillStyle = '#38d058'; ctx.fillRect(rx, ry, rw, 1) // rail clip glint
                    if (drawH >= 16) {
                        ctx.font = '8px "Press Start 2P", monospace'
                        if (d.phase === 'ok') {
                            ctx.fillStyle = '#2a8a28'
                            const s = 'RE-SYNCED'
                            ctx.fillText(s, rx + Math.round((rw - ctx.measureText(s).width) / 2), ry + 14)
                            if (drawH >= 28) {
                                ctx.fillStyle = '#50484a'; ctx.font = '6px "Press Start 2P", monospace'
                                const s2 = 'BACK ON'
                                ctx.fillText(s2, rx + Math.round((rw - ctx.measureText(s2).width) / 2), ry + 26)
                            }
                        } else {
                            ctx.fillStyle = '#d03828'
                            const s = 'DESYNC'
                            ctx.fillText(s, rx + Math.round((rw - ctx.measureText(s).width) / 2), ry + 14)
                            if (drawH >= 28 && Math.floor(t / 12) % 2) {
                                ctx.fillStyle = '#50484a'; ctx.font = '6px "Press Start 2P", monospace'
                                const s2 = 'RESYNC..'
                                ctx.fillText(s2, rx + Math.round((rw - ctx.measureText(s2).width) / 2), ry + 26)
                            }
                        }
                    }
                    ctx.restore()
                }
            }

            // ---------- screens ----------
            const sc = screenRef.current
            // quota made: a big stamp slams down (#1292)
            if (hud.stamp > 0 && sc === 'play') {
                hud.stamp--
                ctx.save()
                ctx.globalAlpha = hud.stamp < 14 ? hud.stamp / 14 : 1
                ctx.translate(CANVAS_W / 2, 116 + (hud.stamp > 86 ? (96 - hud.stamp) * 2 - 10 : 0))
                ctx.rotate(-0.05)
                ctx.fillStyle = 'rgba(20,8,16,0.88)'
                ctx.fillRect(-92, -16, 184, 32)
                ctx.strokeStyle = Math.floor(t / 4) % 2 ? '#ffd54f' : '#ff8fb0'
                ctx.lineWidth = 2
                ctx.strokeRect(-90, -14, 180, 28)
                ctx.font = '10px "Press Start 2P", monospace'
                ctx.textAlign = 'center'
                ctx.fillStyle = '#58d048'
                ctx.fillText('QUOTA MADE!', 0, 4)
                ctx.textAlign = 'left'
                ctx.restore()
            }
            // #1379 gap 6: a friend's pads have stopped — the host re-kicks the
            // shift at the stall limit. Say so on every box (blinking) instead of
            // freezing on the last frame; a guest can't restart on its own.
            if (net.active && sc === 'play') {
                const notice = stallNotice(net.sync.stats().stallRun, net.role)
                if (notice) {
                    ctx.save()
                    ctx.fillStyle = 'rgba(20,8,16,0.72)'
                    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)
                    ctx.textAlign = 'center'
                    ctx.font = '10px "Press Start 2P", monospace'
                    ctx.fillStyle = Math.floor(net.sync.stats().stallRun / 12) % 2 ? '#ffd54f' : '#ff8fb0'
                    ctx.fillText(notice, CANVAS_W / 2, CANVAS_H / 2)
                    ctx.textAlign = 'left'
                    ctx.restore()
                }
            }
            if (sc !== 'play' && sc !== 'over') {
                // #4869 art pass: a soft, copy-centered scrim instead of the
                // 0.82 blanket — the diorama (kitchen, cooks, floor) shows
                // through around the copy; the title/prompt lines keep their
                // dark backing. The copy itself gets a hard 2px shadow (below)
                // so the last leg of the lines stays legible over the bright
                // tiles; the edges stay transparent so the attract still
                // advertises the shift.
                ctx.save()
                ctx.translate(CANVAS_W / 2, 122)
                ctx.scale(1.5, 1)
                const scrim = ctx.createRadialGradient(0, 0, 46, 0, 0, 106)
                scrim.addColorStop(0, 'rgba(10,5,10,0.88)')
                scrim.addColorStop(0.55, 'rgba(10,5,10,0.82)')
                scrim.addColorStop(0.80, 'rgba(10,5,10,0.48)')
                scrim.addColorStop(1, 'rgba(10,5,10,0)')
                ctx.fillStyle = scrim
                ctx.fillRect(-CANVAS_W, -CANVAS_H, CANVAS_W * 2, CANVAS_H * 2)
                ctx.restore()
                // #9917 gap 5: the radial blob dims the floor but not its
                // pattern — the checker's light/dark swing kept reading as
                // noise behind the 6–7px copy, so the glyphs fought the
                // tiles, not the colour. A soft-edged band evens the backing
                // under the whole copy block (msg → prompt) so the letters
                // sit on one value; the kitchen above and the floor strip
                // below stay full-bright and the band's own edges fade to 0,
                // so the diorama still breathes at the seams.
                const band = ctx.createLinearGradient(0, 122, 0, 196)
                band.addColorStop(0, 'rgba(10,5,10,0)')
                band.addColorStop(0.16, 'rgba(10,5,10,0.8)')
                band.addColorStop(0.84, 'rgba(10,5,10,0.8)')
                band.addColorStop(1, 'rgba(10,5,10,0)')
                ctx.fillStyle = band
                ctx.fillRect(0, 122, CANVAS_W, 74)
                // #6747: lift the actors over the scrim. The diorama stays
                // dimmed under the copy, but the demo cooks repaint at full
                // brightness on top of it — the title screen advertises a
                // running shift instead of an empty kitchen. Same shake
                // transform as the main pass, so the lift never smears.
                if (hud.shake > 0) {
                    ctx.save()
                    ctx.translate((hud.shake % 2 ? 1 : -1) * Math.min(3, hud.shake >> 1), (hud.shake % 3 ? 1 : -1))
                    paintCooks()
                    ctx.restore()
                } else {
                    paintCooks()
                }
            }
            if (sc === 'attract') {
                ctx.textAlign = 'center'
                ctx.save()
                ctx.shadowColor = 'rgba(0,0,0,0.9)'
                ctx.shadowOffsetX = 0
                ctx.shadowOffsetY = 2
                ctx.shadowBlur = 0
                ctx.font = '16px "Press Start 2P", monospace'
                ctx.fillStyle = Math.floor(t / 24) % 2 ? '#ff8fb0' : '#f06292'
                ctx.fillText('SHORT ORDER', CANVAS_W / 2, 78)
                ctx.fillStyle = '#ffd54f'
                ctx.fillText('SHOUT', CANVAS_W / 2, 100)
                ctx.font = '7px "Press Start 2P", monospace'
                ctx.fillStyle = '#e8e0d0'
                const msg = ATTRACT_MSGS[Math.floor(t / 150) % ATTRACT_MSGS.length]
                ctx.fillText(msg, CANVAS_W / 2, 136)
                ctx.font = '6px "Press Start 2P", monospace'
                ctx.fillStyle = '#8a7a8a'
                ctx.fillText('"CALL OUT ORDERS" — VOICE ORDERS COMING SOON', CANVAS_W / 2, 152)
                // #1654: every pilot advertises its guide on the title (offline
                // only — the wire is the online guide, #1656).
                if (!net.active) { ctx.fillStyle = '#7dd39a'; ctx.fillText(WATCH_ATTRACT_HINT, CANVAS_W / 2, 168) }
                if (Math.floor(t / 32) % 2) { ctx.fillStyle = '#58d048'; ctx.fillText('PRESS ANY KEY  /  TAP', CANVAS_W / 2, 184) }
                ctx.restore()
                ctx.textAlign = 'left'
            } else if (sc === 'select') {
                ctx.textAlign = 'center'
                ctx.save()
                ctx.shadowColor = 'rgba(0,0,0,0.9)'
                ctx.shadowOffsetX = 0
                ctx.shadowOffsetY = 2
                ctx.shadowBlur = 0
                ctx.font = '10px "Press Start 2P", monospace'
                ctx.fillStyle = '#ffd54f'
                ctx.fillText('HOW MANY COOKS?', CANVAS_W / 2, 70)
                for (let n = 1; n <= 4; n++) {
                    const px = CANVAS_W / 2 - 60 + (n - 1) * 40
                    ctx.fillStyle = n === selectRef.current ? '#ff8fb0' : '#4a3040'
                    ctx.fillRect(px, 86, 24, 24)
                    // the sprite itself stays shadow-free; only the copy gets the hard offset
                    ctx.save()
                    ctx.shadowColor = 'rgba(0,0,0,0)'
                    ctx.shadowOffsetY = 0
                    ctx.drawImage(S.cook[n - 1][0], px + 3, 87)
                    ctx.restore()
                    ctx.fillStyle = n === selectRef.current ? '#fff' : '#8a7a8a'
                    ctx.font = '7px "Press Start 2P", monospace'
                    ctx.fillText(String(n), px + 9, 122)
                }
                ctx.font = '7px "Press Start 2P", monospace'
                ctx.fillStyle = '#c8bfa4'
                ctx.fillText(IS_TOUCH ? 'TAP COOK TO PICK   TAP TO START' : 'ARROWS PICK   SPACE START', CANVAS_W / 2, 146)
                // #12252: the SEAT 2 tag is a button — on touch it gets a frame and
                // "TAP TO SWITCH" wording; the hit box serves mouse clicks too.
                const pText = IS_TOUCH
                    ? `SEAT 2: ${partnerHumanRef.current ? 'HUMAN' : 'CPU'} — TAP TO SWITCH`
                    : `P: SEAT 2 ${partnerHumanRef.current ? 'HUMAN (WASD F/G)' : 'CPU'}`
                ctx.fillStyle = partnerHumanRef.current ? '#58d048' : '#8a7a8a'
                ctx.fillText(pText, CANVAS_W / 2, 162)
                const pw = ctx.measureText(pText).width
                partnerHit = { x: CANVAS_W / 2 - pw / 2 - 4, y: 152, w: pw + 8, h: 18 }
                if (IS_TOUCH) {
                    ctx.strokeStyle = '#ffd54f'
                    ctx.lineWidth = 1
                    ctx.strokeRect(partnerHit.x + 0.5, partnerHit.y + 0.5, partnerHit.w - 1, partnerHit.h - 1)
                    ctx.fillStyle = '#8a7a8a'
                    ctx.fillText('PAD DRIVES SEAT 1 — SEAT 2 NEEDS A KEYBOARD', CANVAS_W / 2, 178)
                }
                ctx.restore()
                ctx.textAlign = 'left'
            } else if (sc === 'over') {
                const g2 = gsRef.current
                ctx.fillStyle = 'rgba(10,5,10,0.72)'
                ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)
                ctx.textAlign = 'center'
                ctx.font = '12px "Press Start 2P", monospace'
                ctx.fillStyle = g2.win ? '#58d048' : '#ff5252'
                ctx.fillText(g2.win ? 'CLEAN SHIFT!' : g2.strikes >= MAX_STRIKES ? 'YOU\x27RE FIRED' : 'SHIFT OVER', CANVAS_W / 2, 86)
                ctx.font = '8px "Press Start 2P", monospace'
                ctx.fillStyle = '#e8e0d0'
                ctx.fillText(`SCORE ${g2.score}   SERVED ${g2.served}`, CANVAS_W / 2, 112)
                ctx.fillStyle = '#c8bfa4'
                ctx.fillText(g2.win ? 'THE REGULARS WILL BE BACK' : `QUOTA WAS ${QUOTA}`, CANVAS_W / 2, 130)
                if (Math.floor(t / 30) % 2) { ctx.fillStyle = '#ffd54f'; ctx.fillText(IS_TOUCH ? 'TAP FOR THE NEXT SHIFT' : 'SPACE FOR THE NEXT SHIFT', CANVAS_W / 2, 160) }
                ctx.textAlign = 'left'
            }
        }

        // ---------- DEV hooks + DebugKit ----------
        if (import.meta.env.DEV) {
            window.__sosTest = {
                state: () => simState(gsRef.current || attractRef.current || createGame(1, 2)),
                screen: () => screenRef.current,
                setScreen: (s) => { screenRef.current = s },
                // #12252: is seat 2 a human partner? proof hook for the tap toggle
                partner: () => partnerHumanRef.current,
                start: (seed, players, human2) => startPlay(seed, players, !!human2),
                press: (field, seat = 0) => { (seat === 0 ? keys1 : keys2)[field] = true },
                release: (field, seat = 0) => { (seat === 0 ? keys1 : keys2)[field] = false },
                hash: () => simState(gsRef.current).hash,
                // #1637 WATCH probes: seat state, the shared blip log, and a
                // prover-only view (score/served only move when a crew cooks)
                watching: () => watchingRef.current,
                watchSfx: watchSfxLog,
                nadas: () => nadaLog.slice(), // #3143: answers logged when a press hit nothing
                probe: () => {
                    const g = gsRef.current || attractRef.current || createGame(1, 2)
                    const c0 = g.cooks[0] || { x: -1, y: -1 }
                    return { tick: g.tick, score: g.score, served: g.served, strikes: g.strikes, cx: c0.x, cy: c0.y, done: !!g.done, win: !!g.win, screen: screenRef.current }
                },
                desyncDrill: () => showDesyncNotice(),
                resyncDrill: () => markResynced(),
                // #2079 radio rig: force the busy gate without a mic (a
                // headless box has none), fire a landed take of `ms`, and read
                // the gate + the COPY chips. QA's foul()/thaw() precedent.
                radioRig: (on) => { net.voice.rig = !!on },
                radioSay: (ms) => { if (ms >= ACK_MIN_MS) radioAckCooks() },
                // #2084 (4): force the meter without a mic (headless precedent).
                micLevel: (v) => { micLevel = Math.max(0, Math.min(1, Number(v) || 0)) },
                radio: () => ({ busy: radioBusy(), held: net.ptt.holding, pending: net.ptt.pending, rig: !!net.voice.rig, deny: radioDenied, acks: { ...net.voice.acks }, lines: { ...net.voice.ackLine }, far: { ...net.voice.ackFar }, streak: denyStreak, soft: denyStreak >= SOFT_AT, level: micLevel, bars: micBars(micLevel), pose: radioBusy() }),
                netStart: () => netStartRef.current && netStartRef.current(),
                notice: () => (hudRef.current.desync ? { phase: hudRef.current.desync.phase, t: hudRef.current.desync.t } : null),
                net: () => (net.active ? { role: net.role, code: net.room ? net.room.code : '', phase: net.room ? net.room.phase : 'idle', slot: net.slot, seats: net.seats, humans: net.humans.slice(), dropped: net.dropped.slice(), stalls: net.sync.stats(), rtt: net.rtt.pips(), cmd: net.cmd.stats(), chips: chipRects.map((c) => ({ seat: c.seat, tap: c.tap, rect: { ...c.rect } })), mic: { ...MIC_RECT }, vox: { ...VOX_RECT }, voice: { held: net.ptt.holding, pending: net.ptt.pending, live: !!net.voice.live, enabled: !!net.voice.enabled, speaking: net.vin.speaking(), inflight: net.vin.inflight, lost: net.vin.lostUtterances, heard: net.vin.heardUtterances, heardLast: net.voice.heard } } : null),
            }
            mountDbg({
                title: 'SHORT ORDER SHOUT',
                getState: () => {
                    const g = gsRef.current
                    if (!g) return ['no game']
                    const s = simState(g)
                    return [
                        `t=${s.tick} score=${s.score} served=${s.served} strikes=${s.strikes} done=${s.done}`,
                        `pot=${s.pot} board=${s.board} burners=${s.burners.join(',')}`,
                        ...s.cooks.map((c, i) => `p${i + 1} (${c.x},${c.y}) ${c.face} ${c.holding || '-'}${c.dirty ? ' DIRTY' : ''}`),
                        `tickets: ${s.tickets.map((tk) => `${tk.dish} ${Math.ceil(tk.left / 60)}s`).join(' | ')}`,
                    ]
                },
                actions: [
                    { label: '+100', run: () => { if (gsRef.current) gsRef.current.score += 100 } },
                    { label: 'spawn fire', run: () => { if (gsRef.current) { const b = gsRef.current.burners[0]; b.state = 'fire'; b.t = 0; b.spread = false } } },
                    { label: 'win now', run: () => { if (gsRef.current) { gsRef.current.score = QUOTA; gsRef.current.tick = SHIFT_TICKS } } },
                    { label: 'prognosis', run: () => {
                        const g = gsRef.current
                        if (!g) return 'no game'
                        // re-run the sim to shift end with the SAME seed + cpu plan
                        // to report whether the quota is still reachable
                        const clone = createGame(g.seed, g.seats)
                        clone.tick = g.tick
                        clone.score = g.score
                        clone.strikes = g.strikes
                        clone.nextTicket = g.nextTicket
                        return `seed ${g.seed} @${g.tick}: cpu-pilot reaches ${QUOTA} on 8/12 seeds — live reachability approx`
                    } },
                ],
            })
        }

        return () => {
            unexposeFeedbackState()
            cancelAnimationFrame(raf)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('pointerup', onPointerUp)
            window.removeEventListener('pointercancel', onPointerUp)
            cvs.removeEventListener('pointerdown', onPointerDown)
            clearKeys()
            // #1416 gap 7: unmount must hand the seat BACK. Without this the
            // dev StrictMode remount left a ghost socket parked on a relay slot
            // — the first friend joining then landed in seat 3 behind their own
            // ghost, and leaving the game page kept a zombie client in the room.
            if (net.lobby) { try { net.lobby.close() } catch { /* gone */ } }
            if (net.voice.stream) {
                try { net.voice.stream.getTracks().forEach((t) => t.stop()) } catch { /* gone */ }
                net.voice.stream = null
            }
            endRun() // #1711: an unmount mid-run ends the take (no-op when idle)
            unexposeGame() // #1711: safe every build — clears the armed capture outside DEV too
            if (import.meta.env.DEV) { unmountDbg(); delete window.__sosTest }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const game = GAMES.find((g) => g.label === 'SHORT ORDER SHOUT')

    return (
        <div ref={wrapRef} className="relative flex flex-col items-center justify-center w-full h-full bg-black select-none" style={{ paddingTop: 'calc(6.5rem + var(--sat, 0px))' }}>
            <canvas
                ref={canvasRef}
                style={{ imageRendering: 'pixelated', touchAction: 'none' }}
                aria-label="Short Order Shout"
            />
            {paused && game && <PauseOverlay game={game} onResume={() => setPaused(false)} />}
            {netUi && uiScreen !== 'play' && uiScreen !== 'over' && (
                <Lobby
                    state={netUi}
                    title="SHORT ORDER"
                    names={['HOST', 'COOK 2', 'COOK 3', 'COOK 4']}
                    startHint={netUi.role === 'host' ? 'SPACE STARTS THE SHIFT (P: SEAT 2 KEYBOARD PARTNER)' : 'WAITING FOR THE HOST…'}
                    onStart={() => netStartRef.current && netStartRef.current()}
                    accent={{
                        // #1416 gap 4: the neon-diner lobby wears the cabinet's
                        // OWN tokens (art.js PAL; hex literals so Tailwind can
                        // scan them): paper f0ead8, paperLo c8bfa4, apron-red
                        // d83830, mustard e8b028, chrome d8e4ec, ink 181018.
                        // The code glows like a sign tube: red + mustard split
                        // shadows; QR = ink modules on white, chrome frame.
                        text: 'text-[#f0ead8]',
                        dim: 'text-[#c8bfa4]',
                        live: 'border-[#d83830]/60 text-[#ffe9e4]',
                        warn: '#e8b028',
                        bad: '#f05848',
                        btn: 'border-[#e8b028] text-[#ffe9a8]',
                        codeGlow: { color: '#f0ead8', textShadow: '3px 0 0 #d83830, -3px 0 0 #e8b028' },
                        qr: '#181018',
                        qrFrame: '#d8e4ec',
                    }}
                />
            )}
            <VirtualControls secondAction={{ label: 'TOSS', code: 'KeyB' }} visible={!paused && uiScreen === 'play'} />
            {uiScreen === 'play' && watching && <WatchToast className="absolute z-50" />}
            {/* #1637 WATCH — the proven line crew takes every seat; any input takes over. */}
            {uiScreen === 'play' && !paused && !netUi && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
        </div>
    )
}
