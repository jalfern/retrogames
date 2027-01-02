// GAUNTLET — the overhead cabinet: a scrolling top-down view that follows the
// hero across four pillar-hall mazes, built on the SHARED engine
// (../Gauntlet/sim.js et al — camera-agnostic; FOUR HALLS uses the same sim
// in first person). 8-way stick: each arrow sets facing AND moves; the sword
// sweeps the arc you face, arrows fly down it. Swarms pour from generators,
// food is the economy, keys open the exit, and when the timer dies so does
// DEATH. All art and audio synthesized at runtime.
//
// Layout: 1. setup 2. overhead render 3. panel/HUD 4. loop
// 5. input 6. DEV hook + DebugKit 7. React.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import Lobby from '../../components/Lobby'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { LEVELS, W, H, HEROES, HERO_ORDER } from './levels.js'
import { makeGame, step, stateHash, CFG, doorAt, visualChar, loadLevel } from './sim.js'
import { plan, decide, partnerPad, applyCall } from './planner.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import WatchButton, { WatchToast } from '../../components/WatchButton'
import { createModelPolicy, seatSources } from './model.js'
import { createNetDemo } from './netdemo.js'
import { parseCall, intentLabel } from './voicecalls.js'
import { buildSprites, MATERIALS } from './art.js'
import { buzz, narratorKind, STAIRS_FANFARE, DEMO_STING } from './sound.js'
import { VW, VH, PX, MAP_CELL, MAP_MARGIN, viewRect, netPull, mapMonsters, stairsPulse } from './minimap.js'
import { selfHero, otherHero } from './seat.js'
import { lowHpPulse, swordTrail, isDraining, deathTint } from './juice.js'
import { warpGlow, nearArch, trapWarn, stunStars, teleColor, teleSpin, revealFade, debrisVel, DEBRIS_N, FX_TONES } from './fx.js'
import { walkFrame, hitFlashAlpha, deathProgress } from './hero.js'
import { torch, litColor, mortarTones, css, floorTones, floorGrain, FLOOR_AMBIENT, bondFor, TORCH_REACH } from './walls.js'
import { cardRect, heroAt, CARD_LAYOUT } from './select.js'
import { attractFrame, DIM, INFO_MSGS, NET_MSGS } from './attract.js'
import { p2From } from './p2input.js'
import { slotPad, connectedSlots } from '../../utils/onePad'
import { makeSlot, setSlotKind } from '../../utils/slotSources'
import { createLockStep } from '../../utils/lockstep'
import { createLobby, lobbyRole, relayFromQuery, decodeCode, seatModel } from '../../utils/lobby.js'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, recordLiveTick, recordVoiceCmd, isRecording, seedFromQuery, armLiveCapture } from '../../utils/gameContract'
import { initAutoRecord, askConsent, beginRun, endRun, startBusy, setStartBusy } from '../../utils/autoRecord'
import { makeVoiceInbox, packVoiceAudio } from '../../utils/voice'
import { createVoiceSession, askVoiceConsent } from '../../utils/voiceCapture'
import { startSpeechListen, speechSupported } from '../../utils/speechListen'

const PW = 64, HT = 40
const CW = VW + PW, CH = VH + HT
const SIM_MS = 1000 / 60
let proven = null
const provenRun = () => { if (!proven) proven = plan(2, { topDown: true, maxTicks: 60000 }); return proven }

const hash2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

// #6984 — the overhead pool leads the eye: the cabinet's reach (11 cells)
// spread the torch gradient over the whole ~16x12.5-cell view, so the maze
// read evenly lit with no place for the eye to land. Overhead, the per-cell
// reach tightens to 6.5 and the pool's peak burns warm toward ember over the
// cool ambient stone. Renderer-only: walls.js decisions (reach, ambients,
// monotonicity) are untouched, and a non-topDown view keeps the cabinet light.
const OVERHEAD_REACH = 6.5
const EMBER = [255, 186, 110]
const poolReach = (gs) => (gs.topDown ? OVERHEAD_REACH : TORCH_REACH)
// the pool's warmth at light level L: 0 at the ambient edge, 0.28 at the hero's cell
const poolWarm = (L, gs) => (gs.topDown ? Math.max(0, (L - 0.55) / 0.45) * 0.28 : 0)
// blend a lit colour toward the ember peak by k
const ember = (c, k) => (k <= 0 ? c : [
    Math.round(c[0] + (EMBER[0] - c[0]) * k),
    Math.round(c[1] + (EMBER[1] - c[1]) * k),
    Math.round(c[2] + (EMBER[2] - c[2]) * k),
])

const GauntletGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [netUi, setNetUi] = useState({ phase: 'idle', code: '', info: '', role: null })
    const [voiceUi, setVoiceUi] = useState(null)
    const [voiceHints, setVoiceHints] = useState(false)
    const voiceToggleRef = useRef(null)
    // #1287: phones have no V key — the MIC pill becomes the toggle on
    // touch devices (a tap, not a second stick). Coarse-pointer detection
    // keeps the desktop HUD exactly as shipped.
    const touchUi = typeof window !== 'undefined' && !!((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints || 0) > 0)
    const netJoinRef = useRef(null)
    const screenRef = useRef('attract')
    const [watching, setWatching] = useState(false) // #1637 WATCH: the proven maze brain walks the hero
    const watchingRef = useRef(false)
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('gauntlet.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const SP = buildSprites()
        const canvas = document.createElement('canvas')
        canvas.dataset.gauntletStage = '1'
        canvas.width = CW; canvas.height = CH
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        // #1641: the attract demo the TRAINED NET plays — plaicraft-bc/v2
        // drives seat 2 live beside the reactive expert pilot (netdemo.js).
        const netDemo = createNetDemo()
        let demoWin = 0 // ticks left showing NET CLEARS THE QUEST! on a frozen board
        let gs = netDemo.newGame()
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, toast = 0, toastMsg = '', shake = 0, flash = 0, wflash = 0, naPrev = false, selectHero = 0, selectHero2 = 1
        let demoBrainDropped = false // #1655: attract→select gave up the demo's brain seat — explain it once
        const keys = { l: false, r: false, u: false, d: false, swordEdge: false, arrowEdge: false }
        const p2 = { l: false, r: false, u: false, d: false, swordEdge: false }
        const evLog = []
        const parts = []
        const debris = []
        const revealAt = new Map()

        // #1249 spoken co-op state — declared early so finish() can hand the
        // mic back on death/win; the verbs live beside the seat below, and
        // offNow is wired there (property call, never a TDZ dance).
        const voiceCtl = { on: false, listen: null, said: '', label: '', ok: false, why: '', okT: 0, animT: 0, pulseT: 0, offNow: null }

        // ------------------------------------------------------------ online ----
        // #531 pilot, riding the #1039 shared lobby: ?net=host /
        // ?net=join&room=CODE / ?relay=ws(s)://host. The join flow, the waiting
        // room and the reconnect ladder are the shared ones (src/utils/lobby.js)
        // — identical words and layout in SSX and Blob Battle. Gauntlet keeps
        // its own lockstep pad/hash lock (the #531 determinism law) and the
        // hero payload the host broadcasts at kickoff.
        // Canonical seats on BOTH boxes: hero = host's entity, partner = the
        // guest's — so both sims consume the identical pad streams and their
        // stateHashes must agree. The guest's camera/HUD follow gs.partner so
        // each player watches their own hero.
        const q = new URLSearchParams(window.location.search)
        const netRole = lobbyRole(window.location.search)
        const netRelay = relayFromQuery(window.location.search)
        let netVoiceIn = null // hoisted above netPush (#1257 pill); assigned below
        const net = {
            phase: netRole === 'host' ? 'connecting' : netRole === 'guest' ? (decodeCode(q.get('room')) ? 'connecting' : 'entry') : 'idle',
            role: netRole,
            code: netRole === 'host' ? '' : decodeCode(q.get('room')),
            peer: false,
            lock: null,
            tamper: false,
            desyncTick: 0,
            lastHash: '',
            info: '',
            joinHref: '',
            room: null,
            lobby: null,
        }
        const netPush = () => setNetUi({
            phase: net.phase, code: net.code, role: net.role, joinHref: net.joinHref,
            info: net.desyncTick ? `tick ${net.desyncTick}` : (net.info || ''),
            seats: net.role ? seatModel(2, net.room ? net.room.slots : (net.role === 'host' ? [0] : [])) : null,
            // #1257: the host sees whether the friend's mic is in — consent
            // must be visible on the host, not just buried in the file.
            voice: net.role === 'host' && netVoiceIn ? netVoiceIn.voiceState(1) : null,
        })
        if (netRole) netPush()

        const makeTransport = (url) => {
            const ws = new WebSocket(url)
            return {
                send: (s) => { try { if (ws && ws.readyState === 1) ws.send(s) } catch { /* gone */ } },
                onMessage: (cb) => { ws.onmessage = (ev) => cb(ev.data) },
                onClose: (cb) => { ws.onclose = () => cb() },
                close: () => { try { if (ws) ws.close() } catch { /* gone */ } },
            }
        }

        const netEnd = (phase) => {
            net.phase = phase
            netVoiceEnd() // #1247: stop + release the guest mic when the race ends
            netPush()
        }

        net.lobby = netRole ? createLobby({
            slug: 'gauntlet',
            cap: 2,
            relay: netRelay,
            shareRelay: !!q.get('relay'),
            makeTransport,
            onState: (s) => { net.code = s.code || net.code; net.joinHref = s.joinHref; net.info = s.info; if (s.phase !== 'racing') net.phase = s.phase; else if (net.role === 'guest') net.phase = 'play'; netPush() },
            onRoster: ({ slots }) => {
                net.peer = slots.length >= 2
                if (net.peer && (net.phase === 'gone' || net.phase === 'offline')) { net.phase = 'waiting'; net.info = '' }
                netPush()
            },
            on: {
                gone: () => {
                    if (net.phase === 'play' || net.phase === 'waiting') { net.phase = 'gone'; netVoiceEnd(); netPush() }
                    audioController.playSweep(660, 180, 0.25, 'square', 0.07)
                },
                hs: (m) => {
                    const r = net.lock && net.lock.gotHash(m.k, m.h)
                    if (r && r.desync !== undefined) netDesync(r.desync)
                },
                pad: (m) => {
                    if (m && m.k === 'v') { if (net.role === 'host') { const was = netVoiceIn.voiceState(1); netVoiceIn.feed(m); if (netVoiceIn.voiceState(1) !== was) netPush() } return } // #1247 voice, not a pad
                    if (net.lock) net.lock.gotPad(m.k, m.p)
                },
            },
            onStart: (m) => { if (net.role === 'guest') netBegin(m.seed | 0, m.hero || 'warrior', m.peerHero || 'valkyrie') },
        }) : null
        net.room = net.lobby ? net.lobby.room : null

        const netDesync = (k) => {
            net.desyncTick = k
            net.phase = 'desync'
            audioController.playNoise(0.4, 0.12)
            netPush()
        }

        const netStartLock = () => {
            net.lock = createLockStep({ send: (m) => { if (net.room) net.room.send(m.t, m) } })
            keys.l = keys.r = keys.u = keys.d = false
            keys.swordEdge = false; keys.arrowEdge = false
            seatPrev.a = false
            setSlotKind(p2slot, 'remote')
            if (netRole === 'host') netVoiceIn.reset() // fresh race, fresh remote tracks
        }

        // #1247 VOICE on the wire: the guest's device records its own player
        // (consent asked at race start, cached) and streams raw opus chunks to
        // the host riding the relay's already-forwarded `pad` type as a k:'v'
        // subkind (sig-style framing, no relay redeploy). The host assembles
        // every remote track with a voice.js inbox and the contract merges them
        // into its recording via spec.voiceExtra — plus the host's own local
        // track (contract capture, narrowed to slot 0 in net play: the phones
        // of link-pad players are separate devices, see README honest gaps).
        netVoiceIn = makeVoiceInbox()
        let guestVoice = null

        const netVoiceSend = (m) => { try { if (net.room) net.room.send('pad', m) } catch { /* gone */ } }

        const netVoiceBegin = () => {
            if (netRole !== 'guest' || guestVoice) return
            guestVoice = createVoiceSession({
                slots: [1],
                onData: (b64) => { for (const m of packVoiceAudio(1, b64)) netVoiceSend(m) },
            })
            guestVoice.ready.then(() => {
                if (!guestVoice) return
                if (guestVoice.phase === 'recording') netVoiceSend({ t: 'pad', k: 'v', s: 1, m: 'i', x: JSON.stringify(guestVoice.intro()) })
                else if (guestVoice.phase === 'declined') netVoiceSend({ t: 'pad', k: 'v', s: 1, m: 'x' })
            })
        }

        const netVoiceTick = () => {
            if (!guestVoice || guestVoice.phase !== 'recording') return
            guestVoice.onTick(gs.tick)
            for (const c of guestVoice.drainClock()) netVoiceSend({ t: 'pad', k: 'v', s: 1, m: 'c', a: c.t, b: c.ms })
        }

        const netVoiceEnd = () => {
            if (!guestVoice) return
            const sv = guestVoice
            guestVoice = null
            sv.finalize().then((track) => {
                if (track) netVoiceSend({ t: 'pad', k: 'v', s: 1, m: 'e', a: track.ms })
                else if (sv.consent.consent === false && sv.consent.reason === 'declined') netVoiceSend({ t: 'pad', k: 'v', s: 1, m: 'x' })
            })
        }

        const netBegin = (seed, hero, peerHero) => {
            gs = makeGame(seed, hero, { partner: true, topDown: true, partnerKey: peerHero })
            gs.partnerOn = true
            gs.partnerMode = 'human'
            gs.partnerHuman = false
            demoAt = 0
            netStartLock()
            netVoiceBegin()
            net.phase = 'play'
            netPush()
            setMode('play')
        }

        const netLocalPad = () => ({ l: keys.l, r: keys.r, u: keys.u, d: keys.d, s: keys.swordEdge, a: keys.arrowEdge })
        const selfEnt = () => selfHero(gs, net.role)
        const selfKey = () => (net.role === 'guest' && gs.partnerKey ? gs.partnerKey : gs.heroKey)
        // the OTHER player's hero on this screen: the host sees the guest (partner),
        // the guest sees the host (hero) — both boxes must draw whoever isn't self (#554)
        const otherEnt = () => otherHero(gs, net.role)

        const netTick = () => {
            const k = gs.tick
            net.lock.pumpTo(k + net.lock.delay, () => {
                const p = netLocalPad()
                if (net.tamper) { p.l = !p.l; p.r = p.l ? false : p.r; net.tamper = false }
                if (p.s) keys.swordEdge = false
                if (p.a) keys.arrowEdge = false
                return p
            })
            if (!net.lock.ready(k)) {
                net.lock.stall()
                acc = 0
                return
            }
            const [lp, rp] = net.lock.pads(k)
            const heroPad = net.role === 'host' ? lp : rp
            const partnerPad = net.role === 'host' ? rp : lp
            const partnerAlive = gs.partner && !gs.partner.down
            const pInp = partnerAlive ? { left: partnerPad.l, right: partnerPad.r, fwd: partnerPad.u, back: partnerPad.d, sword: partnerPad.s } : null
            doSim(
                { left: heroPad.l, right: heroPad.r, fwd: heroPad.u, back: heroPad.d, sword: heroPad.s, arrow: heroPad.a },
                pInp
            )
            if (gs.tick % net.lock.hashEvery === 0) {
                const r = net.lock.hash(gs.tick, stateHash(gs))
                if (r && r.desync !== undefined) netDesync(r.desync)
            }
            netVoiceTick()
            net.lock.prune(k)
        }

        const say = (m, kind) => {
            toastMsg = m; toast = 150
            const sig = buzz(kind || narratorKind(m))
            sig.notes.forEach((f, i) => audioController.playTone(f, 0.08, sig.wave, 0.05, i * 0.07))
        }
        const burst = (px, py, n, col) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2, sp = 0.5 + Math.random() * 2.2
                parts.push({ x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, col })
            }
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 240) evLog.splice(0, evLog.length - 240)
            for (const e of evts) {
                if (e.type === 'say') say(e.text)
                else if (e.type === 'sword') { audioController.playSweep(e.hit ? 180 : 320, e.hit ? 90 : 180, 0.07, 'sawtooth', 0.05) }
                else if (e.type === 'shoot') audioController.playSweep(880, 1500, 0.06, 'square', 0.04)
                else if (e.type === 'monsterHit') { audioController.playNoise(0.04, 0.05); burst(VW / 2, VH / 2, 4, '#ffd23f') }
                else if (e.type === 'kill') { audioController.playSweep(520, 120, 0.18, 'square', 0.07); burst(VW / 2, VH / 2, 8, e.potion ? '#8fb0ff' : '#ff8a5d') }
                else if (e.type === 'hit') { audioController.playNoise(0.09, 0.09); audioController.playTone(120, 0.1, 'square', 0.08); shake = 5; flash = 6 }
                else if (e.type === 'cast') audioController.playSweep(240, 480, 0.14, 'sawtooth', 0.05)
                else if (e.type === 'drain') { audioController.playTone(70 + (gs.tick % 3) * 10, 0.05, 'triangle', 0.05); flash = 3 }
                else if (e.type === 'pickup') {
                    if (e.t === 'food') audioController.playSweep(330, 660, 0.18, 'square', 0.07)
                    else if (e.t === 'key') { audioController.playTone(1320, 0.08, 'square', 0.06); audioController.playTone(1760, 0.1, 'square', 0.05) }
                    else if (e.t === 'potion') { audioController.playSweep(440, 1760, 0.35, 'square', 0.08); flash = 10 }
                    else if (e.t === 'gold') audioController.playTone(990 + (e.v || 0), 0.06, 'square', 0.05)
                }
                else if (e.type === 'keyUsed') audioController.playSweep(660, 990, 0.12, 'triangle', 0.06)
                else if (e.type === 'doorOpen') audioController.playSweep(160, 90, 0.12, 'sawtooth', 0.05)
                else if (e.type === 'wallHit') audioController.playTone(150, 0.04, 'square', 0.05)
                else if (e.type === 'wallBreak') { audioController.playNoise(0.2, 0.09); FX_TONES.debris.notes.forEach((f, i) => audioController.playTone(f, 0.07, 'triangle', 0.05, i * 0.05)); shake = 5; for (let i = 0; i < DEBRIS_N; i++) { const v = debrisVel(i); debris.push({ x: e.x + 0.5, y: e.y + 0.5, vx: v.vx * 0.05, vy: v.vy * 0.05, g: v.g * 0.05, t: 0 }) } }
                else if (e.type === 'trapClose') { audioController.playTone(80, 0.14, 'square', 0.09); shake = 4 }
                else if (e.type === 'trapOpen') audioController.playSweep(90, 160, 0.12, 'triangle', 0.04)
                else if (e.type === 'teleport') { audioController.playSweep(300, 1500, 0.22, 'sine', 0.07); wflash = 5 }
                else if (e.type === 'stun') audioController.playSweep(220, 90, 0.2, 'sawtooth', 0.06)
                else if (e.type === 'slam') { audioController.playTone(70, 0.16, 'square', 0.1); shake = 6 }
                else if (e.type === 'genHit') audioController.playTone(200, 0.05, 'square', 0.05)
                else if (e.type === 'genKill') { audioController.playNoise(0.25, 0.1); audioController.playSweep(300, 80, 0.3, 'sawtooth', 0.08); shake = 8 }
                else if (e.type === 'spawn') audioController.playSweep(80, 220, 0.14, 'triangle', 0.04)
                else if (e.type === 'deathSpawn') { audioController.playSweep(220, 55, 0.8, 'sawtooth', 0.09) }
                else if (e.type === 'death') { audioController.playDeath(); shake = 9; flash = 14 }
                else if (e.type === 'levelClear') { if (e.warp != null) { FX_TONES.warpTake.notes.forEach((f, i) => audioController.playTone(f, 0.1, 'sine', 0.07, i * 0.06)); burst(VW / 2, VH / 2, 14, '#5dff8f'); wflash = 6 } STAIRS_FANFARE.forEach((f, i) => audioController.playTone(f, 0.13, 'square', 0.08, i * 0.11)); say(LEVELS[e.level].name.replace(/^LEVEL \d+ · /, '') + ' CLEARED') }
                else if (e.type === 'level') audioController.playSweep(220, 440, 0.3, 'triangle', 0.07)
                else if (e.type === '1up') audioController.playSweep(440, 1760, 0.5, 'square', 0.08)
                else if (e.type === 'respawn') audioController.playSweep(110, 330, 0.3, 'triangle', 0.06)
                else if (e.type === 'win') { audioController.playSweep(220, 1760, 0.9, 'square', 0.1); shake = 10 }
            }
        }

        const finish = (win) => {
            // #1641: a DEMO ending is not a player ending — an attract/select
            // gs.end never banks a hi-score and never flips the screen (the old
            // script replay could bank a fake score after a long stare).
            const scr = screenRef.current
            if (scr === 'attract' || scr === 'select') return
            const sc = gs.score
            if (win) localStorage.setItem('gauntlet.board', JSON.stringify([...board(), { score: sc, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            if (voiceCtl.on && voiceCtl.offNow) voiceCtl.offNow() // #1249: never leave the mic hot on the GAME OVER screen
            if (net.role && net.phase === 'play') netEnd('over')
            setMode('over')
            if (!net.role) endRun() // #1711: the take ends with the run — consent re-checked at upload
        }

        const doSim = (inp, pInp = null) => {
            step(gs, inp, pInp)
            handleEvents(gs.events.splice(0))
            // #527 live capture, wired at last: every loop-owned sim tick banks
            // its consumed inputs (pad.a = sword, pad.b = arrow, seat 2 = the
            // partner's consumed input). The contract's own step() banks via the
            // loop lock, so exactly one path writes per tick — never both.
            if (isRecording() && !contractHoldsLoop()) recordLiveTick([
                { left: !!inp.left, right: !!inp.right, up: !!inp.fwd, down: !!inp.back, a: !!inp.sword, b: !!inp.arrow },
                pInp ? { left: !!pInp.left, right: !!pInp.right, up: !!pInp.fwd, down: !!pInp.back, a: !!pInp.sword, b: !!pInp.arrow } : {},
            ])
            const na = nearArch(gs)
            if (na && !naPrev) FX_TONES.warpNear.notes.forEach((f, i) => audioController.playTone(f, 0.09, 'triangle', 0.05, i * 0.07))
            naPrev = na
            if (gs.end) finish(gs.end === 'win')
        }

        // The primary attract route is the net demo; the planner-script replay
        // stays only as the broken-net fallback (#1641), and only then does the
        // demo pay for provenRun()'s plan-time precompute.
        const tickDemo = () => {
            if (!netDemo.broken) {
                if (gs.end) {
                    if (demoWin > 0) { demoWin--; if (demoWin === 0) gs = netDemo.newGame(); return }
                    if (gs.end === 'win') {
                        demoWin = 240 // hold the frozen victory board ~4 s
                        // #1655: the net's win gets its own sting — distinct from
                        // the stairs fanfare, so demo ≠ game even with eyes closed.
                        DEMO_STING.forEach((f, i) => audioController.playTone(f, 0.12, 'triangle', 0.06, i * 0.07))
                        return
                    }
                    gs = netDemo.newGame(); return
                }
                const d = netDemo.advance(gs)
                if (d) { doSim(d.inp, d.pInp); return }
                gs = makeGame(2, 'warrior', { topDown: true }); demoAt = 0 // the net failed: planner replay takes over
            }
            const run = provenRun()
            if (demoAt >= run.script.length) { gs = makeGame(2, 'warrior', { topDown: true }); demoAt = 0; return }
            doSim(run.script[demoAt++])
            if (gs.end) { gs = makeGame(2, 'warrior', { topDown: true }); demoAt = 0 }
        }

        const p2Prev = { a: false, b: false }
        const p2Sel = { l: false, r: false, a: false }
        // #494 seat 2 is a SLOT: off / human / cpu, model via the contract.
        // doFrameSim asks the slot for its pad each tick and folds it into the
        // partner input with the same edge rules a gamepad gets — human, cpu
        // and a driven model all arrive as THE one pad and are treated alike.
        const p2slot = makeSlot('off', { padIndex: 2 })
        const seatPrev = { a: false }
        let modelP2 = null
        // #1625 PLAICRAFT: the trained BC net can hold this seat (M). It emits
        // THE one pad like every other source; the sim cannot tell it apart.
        const bcModel = createModelPolicy()
        const syncSeat = () => setSlotKind(p2slot, gs.partnerHuman ? 'human' : gs.partnerOn ? (gs.partnerMode === 'model' ? 'model' : 'cpu') : 'off')
        const padToInp = (pad, prev) => ({
            left: !!pad.left, right: !!pad.right, fwd: !!pad.up, back: !!pad.down,
            sword: !!pad.a && !prev.a,
        })
        // P2 on the second pad at the hero screen: left/right pick the hero,
        // A claims the slot (flips the partner to human) — mirrors WASD+F.
        const pollP2Select = () => {
            const s = slotPad(2, 'stick')
            if (s.left && !p2Sel.l) selectHero2 = (selectHero2 + 3) % 4
            if (s.right && !p2Sel.r) selectHero2 = (selectHero2 + 1) % 4
            if (s.a && !p2Sel.a && gs.partnerMode !== 'human') gs.partnerMode = 'human'
            p2Sel.l = s.left; p2Sel.r = s.right; p2Sel.a = s.a
        }

        // VOICE CO-OP (#1249): shout at the maze, the seat obeys. Mic →
        // speechListen → parseCall → applyCall freezes a goal → partnerPad
        // steers it INSIDE the seat — the whole path ends in pads, so the sim
        // never learns a voice exists (the issue's law: "the seat still only
        // emits pads, like any slot"). V toggles; mic consent is the #1247
        // ask (never auto-asked). The heard call flashes on the HUD so the
        // player knows what was understood, and every call banks into the
        // recording as `voiceCmd`. A trained model (Frank's lab) drops in by
        // emitting the same intents voicecalls.parseCall returns.
        const voicePush = () => setVoiceUi(voiceCtl.on ? { label: voiceCtl.label || 'LISTENING' } : null)
        const voiceHeard = (raw, res) => {
            voiceCtl.said = raw.length > 28 ? `${raw.slice(0, 28)}…` : raw
            voiceCtl.ok = !!res.ok
            if (res.ok) voiceCtl.label = intentLabel(res.intent)
            voiceCtl.why = res.ok ? '' : res.why || 'NO CALL'
            voiceCtl.okT = 200
            voiceCtl.animT = 0 // #1287: the banner rises + settles on arrival
            recordVoiceCmd({
                said: raw.slice(0, 80),
                intent: res.ok ? res.intent.kind : null,
                ok: !!res.ok,
                ...(res.ok && res.intent.kind === 'goto' ? { dir: res.intent.dir } : {}),
                ...(res.ok ? {} : { why: voiceCtl.why }),
            })
            if (res.ok) { audioController.playTone(880, 0.07, 'square', 0.06); audioController.playTone(1318, 0.09, 'square', 0.05, 0.07) }
            else audioController.playTone(233, 0.12, 'sawtooth', 0.05)
            voicePush()
        }
        const voiceCall = (raw) => {
            const text = String(raw || '').trim()
            if (!text) return null
            const intent = parseCall(text)
            const res = intent ? applyCall(gs, intent) : { ok: false, why: 'NOT SURE' }
            voiceHeard(text, { ...res, intent })
            return res
        }
        const voiceOn = async () => {
            if (net.phase === 'play') { say('VOICE ORDERS WAIT FOR THE SOLO HALLS'); return }
            if (gs.partnerHuman) { say('SOMEONE ALREADY HOLDS SEAT 2'); return }
            const wasBrain = gs.partnerMode === 'model' // #1636
            if (!gs.partnerOn) { gs.partnerOn = true; gs.partnerMode = 'cpu'; syncSeat() }
            else if (gs.partnerMode !== 'cpu') gs.partnerMode = 'cpu'
            // #1636: honesty — voice commands are answered by the scripted CPU,
            // never the trained net; say so when the seat was BRAIN before V.
            if (wasBrain) say('ORDERS SERVE THE CPU SEAT')
            const consent = await askVoiceConsent()
            if (!consent.consent) { say('NO MIC, NO ORDERS'); voiceCtl.on = false; voicePush(); return }
            voiceCtl.on = true
            voiceCtl.label = 'FOLLOW'
            voiceCtl.listen = startSpeechListen({
                onPhrase: (p) => voiceCall(p),
                onHeard: () => { voiceCtl.pulseT = 8 }, // word-level flicker (#1287)
                onError: () => { /* the badge already tells the truth */ },
            })
            // #1287: a player who YES'd the mic but never read the manual still
            // knows what to shout — one-time card, exact words, tap to dismiss.
            let seen = ''
            try { seen = localStorage.getItem('retrogames:gauntlet-voice-hints') || '' } catch { /* private mode */ }
            if (!seen) { try { localStorage.setItem('retrogames:gauntlet-voice-hints', '1') } catch { /* private mode */ } setVoiceHints(true) }
            voicePush()
        }
        const voiceOff = () => {
            voiceCtl.on = false
            if (voiceCtl.listen) { voiceCtl.listen.stop(); voiceCtl.listen = null }
            voiceCtl.okT = 0
            gs._vCmd = null
            voicePush()
        }
        voiceCtl.offNow = voiceOff
        voiceToggleRef.current = () => { if (voiceCtl.on) voiceOff(); else voiceOn() }

        const doFrameSim = () => {
            if (net.phase === 'play') { netTick(); return }
            const sc = screenRef.current
            if (sc === 'attract' || sc === 'select') { if (sc === 'select') pollP2Select(); tickDemo(); return }
            if (sc !== 'play') return
            let pInp = null
            if (gs.partnerOn && gs.partner && !gs.partner.down) {
                syncSeat()
                if (modelP2) {
                    pInp = padToInp(modelP2, seatPrev)
                    seatPrev.a = !!modelP2.a
                } else if (p2slot.kind === 'cpu' || p2slot.kind === 'model') {
                    const raw = p2slot.kind === 'model' ? bcModel.decide(gs) : partnerPad(gs, seatPrev.a, gs._vCmd)
                    pInp = { left: raw.left, right: raw.right, fwd: raw.up, back: raw.down, sword: raw.a }
                    seatPrev.a = raw.a
                } else {
                    const m = p2From(p2, slotPad(2, 'stick'), p2Prev)
                    p2Prev.a = m.a; p2Prev.b = m.b
                    pInp = { left: m.left, right: m.right, fwd: m.fwd, back: m.back, sword: m.sword }
                    seatPrev.a = false
                }
            }
            // #1637 WATCH: seat 1 walks gauntletcheck's own BFS brain (keys <
            // locks → key, else stairs, swing what stands ahead); seat 2 keeps its partner.
            const inp = watchingRef.current ? decide(gs) : { left: keys.l, right: keys.r, fwd: keys.u, back: keys.d, sword: keys.swordEdge, arrow: keys.arrowEdge }
            doSim(inp, pInp)
            keys.swordEdge = false
            keys.arrowEdge = false
            p2.swordEdge = false
        }

        // ---------------------------------------------------------------- render ----
        const text = (s, x, y, size, col, glow, align = 'center') => {
            ctx.font = `bold ${size}px monospace`
            ctx.textAlign = align
            if (glow) { ctx.shadowColor = col; ctx.shadowBlur = glow }
            ctx.fillStyle = col
            ctx.fillText(s, x, y)
            ctx.shadowBlur = 0
        }

        const cell = (c, r) => visualChar(gs, c, r)

        const sprite = (name, wx, wy, size, wob = true, frame = -1, white = false) => {
            const frames = white ? (SP.__flash && SP.__flash[name]) : SP[name]
            if (!frames || !frames.length) return
            const img = frame >= 0 ? frames[frame] : frames[wob ? (gs.tick >> 3) % frames.length : 0]
            const s = size / img.height
            ctx.drawImage(img, Math.round(wx - (img.width * s) / 2), Math.round(wy - (img.height * s) / 2), Math.round(img.width * s), Math.round(img.height * s))
        }

        // #1655 attract focus: while the net demo drives, the camera pulls
        // toward seat 2 (the net) on a slow cycle so it is obvious WHO the
        // demo is about. Only the net demo in attract gets a pull > 0 — play,
        // the broken-net fallback and the planner replay keep the exact old
        // camera. Drawn from one helper so view and side-map never drift.
        const demoFocus = () => (screenRef.current === 'attract' && !net.role && !netDemo.broken
            ? netPull(gs.tick, gs.partner ? gs.partner.x - gs.hero.x : 0, gs.partner ? gs.partner.y - gs.hero.y : 0)
            : 0)

        const drawView = () => {
            const h = selfEnt()
            const mat = MATERIALS[gs.levelData.material]
            // #524 — the shared cabinet frames BOTH heroes, so the drawn edge is
            // the same window the sim walls players into (host and guest agree).
            const { camX, camY } = gs.topDown ? viewRect(gs.hero, gs.partner, demoFocus()) : viewRect(h)
            ctx.fillStyle = '#05050c'
            ctx.fillRect(0, 0, VW, VH)
            const c0 = Math.floor(camX / PX), r0 = Math.floor(camY / PX)
            const c1 = Math.min(W - 1, c0 + Math.ceil(VW / PX) + 1), r1 = Math.min(H - 1, r0 + Math.ceil(VH / PX) + 1)
            const gx = h.x, gy = h.y // the torch anchor (walls and floor share it)
            const ft = floorTones(mat) // #4293: the ground wears the world's material
            const g = floorGrain(gs.levelData.material) // #5187: and its world's grain
            // #9273 art pass: the masonry LATTICE keeps a light floor. Past the
            // torch's reach the cap, the bevel shelf and the floor seam all
            // multiplied into one dark-maroon band and the maze read only inside
            // the pool; carrying the lattice at this light is the value separation
            // that makes raised courses and laid slabs read screen-wide. The wall
            // BODIES and the torch pool stay torch-driven — this is not a second
            // light, it is the cabinet's uniformly-lit stone under the pool.
            const LATTICE_L = 0.35
            // floor first, then wall blocks on top (raised by 2px face + shadow)
            for (let r = r0; r <= r1; r++) {
                for (let c = c0; c <= c1; c++) {
                    const ch = cell(c, r)
                    if (ch === '#') continue
                    const x = Math.round(c * PX - camX), y = Math.round(r * PX - camY)
                    const n = hash2(c, r)
                    const L = torch(c + 0.5 - gx, r + 0.5 - gy, poolReach(gs))
                    const w = poolWarm(L, gs)
                    ctx.fillStyle = css(ember(litColor((c + r) % 2 === 0 ? ft.a : ft.b, L, FLOOR_AMBIENT), w))
                    ctx.fillRect(x, y, PX, PX)
                    // #4293 — a lit mortar seam along each slab so corridors read
                    // as laid stone; the grain speckle stays above it. #9273: the
                    // seam rides the lattice light so it reads past the pool too.
                    ctx.fillStyle = css(ember(litColor(ft.seam, Math.max(L, LATTICE_L), FLOOR_AMBIENT), w))
                    ctx.fillRect(x, y + PX - 1, PX, 1)
                    ctx.fillStyle = 'rgba(255,255,255,0.035)'
                    ctx.fillRect(x + 2, y + 2, PX - 4, 1)
                    // #5187 — grain: the slab wears its world's marks (ash flecks,
                    // grit, scuff lines, chips) so the ground reads as cut stone,
                    // not a void. Mark positions come from the cell hash — stable
                    // under the torch and the camera, never shimmering. The catch
                    // flecks take the light so the grain moves with the hero.
                    for (let s = 0; s < g.flecks; s++) {
                        const fx = x + 2 + Math.floor(hash2(c * 3 + s * 41, r * 5 + s * 17) * (PX - 4))
                        const fy = y + 2 + Math.floor(hash2(c * 7 + s * 13, r * 11 + s * 29) * (PX - 4))
                        ctx.fillStyle = 'rgba(0,0,0,0.4)'
                        ctx.fillRect(fx, fy, 1 + (n > 0.5 + s * 0.15 ? 1 : 0), 1)
                    }
                    for (let s = 0; s < g.catch; s++) {
                        const fx = x + 2 + Math.floor(hash2(c * 17 + s * 53, r * 19 + s * 7) * (PX - 4))
                        const fy = y + 3 + Math.floor(hash2(c * 23 + s * 11, r * 29 + s * 37) * (PX - 6))
                        ctx.fillStyle = `rgba(255,255,255,${0.05 + 0.07 * L})`
                        ctx.fillRect(fx, fy, 1, 1)
                    }
                    for (let s = 0; s < g.scratch; s++) {
                        const fx = x + 2 + Math.floor(hash2(c * 31 + s * 71, r * 37 + s * 19) * (PX - 8))
                        const fy = y + 3 + Math.floor(hash2(c * 41 + s * 23, r * 43 + s * 13) * (PX - 6))
                        ctx.fillStyle = 'rgba(0,0,0,0.35)'
                        ctx.fillRect(fx, fy, 3 + Math.floor(hash2(c + s * 3, r - s) * 3), 1)
                    }
                    if (g.chip) {
                        const kx = x + 3 + Math.floor(n * (PX - 8))
                        const ky = y + 3 + Math.floor(hash2(r * 3, c * 5) * (PX - 8))
                        ctx.fillStyle = 'rgba(0,0,0,0.5)'
                        ctx.fillRect(kx, ky, 2, 2)
                        ctx.fillStyle = `rgba(255,255,255,${0.04 + 0.06 * L})`
                        ctx.fillRect(kx, ky + 2, 2, 1)
                    }
                    if (gs.levelData.grid[r][c] === 'h' && gs.revealed.has(r * W + c)) {
                        // a revealed false wall grinds open over a few frames, with
                        // a low stone-on-stone grind below the door tone (#973)
                        const rk = gs.level * W * H + r * W + c
                        if (!revealAt.has(rk)) {
                            revealAt.set(rk, gs.tick)
                            FX_TONES.grind.notes.forEach((f, i) => audioController.playTone(f, 0.12, 'square', 0.05, i * 0.06))
                        }
                        const op = revealFade(revealAt.get(rk), gs.tick)
                        if (op > 0) {
                            const L = torch(c + 0.5 - h.x, r + 0.5 - h.y, poolReach(gs))
                            const w = poolWarm(L, gs)
                            ctx.globalAlpha = op
                            ctx.fillStyle = css(ember(litColor((c + r) % 2 === 0 ? mat.dark : mat.base, L), w))
                            ctx.fillRect(x, y, PX, PX)
                            ctx.fillStyle = css(ember(litColor(mat.mortar, L), w))
                            ctx.fillRect(x, y + 8, PX, 1)
                            ctx.globalAlpha = 1
                        }
                    }
                    if (ch === 'X') {
                        ctx.fillStyle = '#0e2e42'
                        ctx.fillRect(x + 2, y + 2, PX - 4, PX - 4)
                        for (let st = 0; st < 3; st++) {
                            ctx.fillStyle = st === ((gs.tick >> 3) % 3) ? '#54c8ff' : '#1d5a7d'
                            ctx.fillRect(x + 3 + st * 3, y + PX - 5 - st * 4, PX - 6 - st * 2, 3)
                        }
                    }
                    if (ch === 'W') {
                        // warp arch: the jump is painted on the floor; a dead arch
                        // (target beyond the quest) shows bricked and dark; a live
                        // one breathes green on a slow pulse (#973)
                        const wd = (gs.levelData.warps || []).find((v) => v.x === c && v.y === r)
                        const live = wd && wd.to < gs.levelCount
                        const glow = warpGlow(gs.tick)
                        ctx.fillStyle = live ? '#123528' : '#241d12'
                        ctx.fillRect(x + 1, y + 1, PX - 2, PX - 2)
                        ctx.fillStyle = live ? '#2f9d5f' : '#4a3f2a'
                        ctx.fillRect(x + 2, y + 2, PX - 4, 2)
                        ctx.fillRect(x + 2, y + 2, 2, PX - 4); ctx.fillRect(x + PX - 4, y + 2, 2, PX - 4)
                        if (live) {
                            ctx.fillStyle = '#05150c'
                            ctx.fillRect(x + 4, y + 5, PX - 8, PX - 8)
                            ctx.fillStyle = `rgba(93,255,143,${0.2 + glow * 0.5})`
                            ctx.fillRect(x + 4, y + 5, PX - 8, PX - 8)
                            ctx.fillStyle = '#5dff8f'
                            ctx.fillRect(x + 6, y + 7 + ((gs.tick >> 3) % 2), PX - 12, 2)
                        }
                        if (wd && live) text(`${wd.to + 1}`, x + PX / 2, y - 2, 6, glow > 0.5 ? '#aaffc8' : '#5dff8f', 3)
                    }
                    if (ch === 'P' || ch === 'p') {
                        // the swirl turns; the exit pad wears a paler tint of the
                        // entrance's hue so the destination reads as related (#973)
                        const q = teleSpin(gs.tick)
                        const col = teleColor(ch)
                        ctx.save()
                        ctx.shadowColor = col; ctx.shadowBlur = 4
                        for (let k = 0; k < 4; k++) {
                            const a = (q + k * 2) * Math.PI / 4
                            ctx.fillStyle = k % 2 ? col : '#7a3fb0'
                            ctx.fillRect(x + PX / 2 + Math.round(Math.cos(a) * 4) - 1, y + PX / 2 + Math.round(Math.sin(a) * 4) - 1, 2, 2)
                        }
                        ctx.restore()
                    }
                    if (ch === 'S') {
                        ctx.fillStyle = (gs.tick >> 3) % 2 ? '#ffe27a' : '#b08a20'
                        ctx.fillRect(x + 3, y + 3, 2, 2); ctx.fillRect(x + PX - 5, y + 4, 2, 2)
                        ctx.fillRect(x + 5, y + PX - 5, 2, 2); ctx.fillRect(x + PX - 7, y + PX - 7, 2, 2)
                        ctx.fillStyle = 'rgba(255,226,122,0.25)'
                        ctx.fillRect(x + 2, y + 2, PX - 4, PX - 4)
                    }
                    if (ch === 't') {
                        // an open trap floor blinks the whole cell in the last
                        // slice of its open window, before it solidifies (#973)
                        if (trapWarn(gs, gs.tick)) { ctx.fillStyle = 'rgba(255,150,70,0.4)'; ctx.fillRect(x, y, PX, PX) }
                        ctx.strokeStyle = 'rgba(255,150,70,0.5)'
                        ctx.strokeRect(x + 1.5, y + 1.5, PX - 3, PX - 3)
                    }
                    if (ch === 'D' || ch === 'L') {
                        const d = doorAt(gs, c, r)
                        if (d && d.broken) {
                            ctx.fillStyle = '#3d2a12'
                            for (let k = 0; k < 5; k++) ctx.fillRect(x + 2 + (k * 5) % 12, y + PX - 4 - (k % 2) * 2, 4, 3)
                        } else if (d && d.open) {
                            ctx.fillStyle = 'rgba(107,74,34,0.9)'
                            ctx.fillRect(x, y, PX, 2)
                            ctx.fillRect(x, y, 2, PX); ctx.fillRect(x + PX - 2, y, 2, PX)
                        } else {
                            ctx.fillStyle = '#6b4a22'
                            ctx.fillRect(x + 1, y + 1, PX - 2, PX - 2)
                            ctx.fillStyle = '#9c7038'
                            ctx.fillRect(x + 1, y + 1, PX - 2, 2)
                            ctx.fillStyle = '#3d2a12'
                            for (let my = y + 4; my < y + PX - 2; my += 3) ctx.fillRect(x + 2, my, PX - 4, 1)
                            if (ch === 'L') {
                                ctx.fillStyle = '#ffd23f'
                                ctx.fillRect(x + PX / 2 - 2, y + PX / 2 - 2, 4, 4)
                            } else {
                                ctx.fillStyle = '#20180e'
                                ctx.fillRect(x + PX / 2 - 1, y + 3, 2, 3); ctx.fillRect(x + PX / 2 - 1, y + PX - 6, 2, 3)
                            }
                        }
                    }
                }
            }
            // the torch: the hero's light — bright around him, falling to the
            // dim ambient at the screen's edge. Every wall colour is lit by it.
            const { recess, bevel } = mortarTones(mat)
            const bond = bondFor(gs.levelData.material) // #4628: this world's own masonry
            for (let r = r0; r <= r1; r++) {
                for (let c = c0; c <= c1; c++) {
                    if (cell(c, r) !== '#') continue
                    const wb = gs.levelData.grid[r][c]
                    const x = Math.round(c * PX - camX), y = Math.round(r * PX - camY)
                    const L = torch(c + 0.5 - gx, r + 0.5 - gy, poolReach(gs))
                    const w = poolWarm(L, gs)
                    const rec = css(ember(litColor(recess, L), w))
                    // #9273: cap + bevel shelf ride the lattice light — the raised
                    // course and its laid joint read screen-wide, not only in the pool
                    const bev = css(ember(litColor(bevel, Math.max(L, LATTICE_L)), w))
                    const body = css(ember(litColor((c + r) % 2 === 0 ? mat.dark : mat.base, L), w))
                    const cap = css(ember(litColor(mat.lite, Math.max(L, LATTICE_L)), w))
                    // drop shadow (unlit stone)
                    ctx.fillStyle = 'rgba(0,0,0,0.55)'
                    ctx.fillRect(x + 2, y + 3, PX, PX)
                    // raised top face, then the two brick courses (running bond)
                    ctx.fillStyle = cap
                    ctx.fillRect(x, y, PX, 2)
                    ctx.fillStyle = body
                    ctx.fillRect(x, y + 2, PX, PX - 2)
                    // #4628: the world's bond — courses ride two-toned lines (dark
                    // recess + light bevel shelf catching the torch) and the vertical
                    // joints stagger per course, so each world is laid differently.
                    let oy = y + 2
                    for (let ci = 0; ci < bond.courses.length; ci++) {
                        if (ci > 0) {
                            ctx.fillStyle = rec
                            ctx.fillRect(x, oy, PX, 1)
                            ctx.fillStyle = bev
                            ctx.fillRect(x, oy + 1, PX, 1)
                            oy += 2
                        }
                        const br = bond.breaks[ci]
                        ctx.fillStyle = rec
                        for (let bi = 0; bi < br.length; bi++) ctx.fillRect(x + br[bi], oy, 1, bond.courses[ci])
                        oy += bond.courses[ci]
                    }
                    if (wb === 'B') {
                        ctx.fillStyle = 'rgba(0,0,0,0.6)'
                        ctx.fillRect(x + 3, y + 4, 1, 5); ctx.fillRect(x + 4, y + 9, 1, 4)
                        ctx.fillRect(x + 11, y + 2, 1, 4); ctx.fillRect(x + 10, y + 6, 1, 6)
                        ctx.fillStyle = 'rgba(255,255,255,0.14)'
                        ctx.fillRect(x + 3, y + 3, 6, 1)
                    }
                    if (wb === 'T') {
                        ctx.fillStyle = (gs.tick >> 4) % 2 ? '#ff8a3f' : '#7d3d14'
                        ctx.fillRect(x + PX / 2 - 3, y + PX / 2 - 1, 6, 2)
                        ctx.fillRect(x + PX / 2 - 1, y + PX / 2 - 3, 2, 6)
                    }
                }
            }
            const sx = (wx) => Math.round(wx * PX - camX), sy = (wy) => Math.round(wy * PX - camY)
            for (const it of gs.items) {
                if (it.taken) continue
                const bob = Math.sin(gs.tick / 9 + it.x) * 1.5
                ctx.save()
                if (it.t === 'key') { ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 5 }
                sprite(it.t === 'gold' ? 'gold' : it.t, sx(it.x), sy(it.y) + bob, it.t === 'food' ? 10 : 9, false)
                ctx.restore()
            }
            for (const g of gs.gens) {
                if (!g.alive) continue
                // the spout winds up before it belches: it grows and sways as the
                // charge empties, and a warm flash blooms over the last third.
                const p = g.charge > 0 ? 1 - g.charge / CFG.genPulse : 0
                const pulse = 1 + 0.5 * p + Math.sin(gs.tick / 2) * 0.25 * p
                ctx.save()
                ctx.shadowColor = p > 0.66 ? '#ffb03f' : '#ff4f4f'
                ctx.shadowBlur = 6 + Math.sin(gs.tick / 6) * 3 + p * (10 + Math.sin(gs.tick / 2) * 5)
                if (p > 0.5) {
                    ctx.fillStyle = `rgba(255,160,70,${(p - 0.5) * 0.7})`
                    ctx.beginPath()
                    ctx.arc(sx(g.x), sy(g.y), 7 + p * 7, 0, Math.PI * 2)
                    ctx.fill()
                }
                sprite('gen', sx(g.x), sy(g.y), 12 * pulse, false)
                ctx.restore()
            }
            for (const s of gs.shots) {
                ctx.save()
                ctx.shadowColor = s.kind === 'arrow' ? '#e8eef8' : s.kind === 'fire' ? '#ff8a3f' : '#8d99b5'
                ctx.shadowBlur = 5
                ctx.fillStyle = s.kind === 'arrow' ? '#e8eef8' : s.kind === 'fire' ? '#ff8a3f' : '#8d99b5'
                const px = sx(s.x), py = sy(s.y)
                ctx.fillRect(px - Math.round(s.dx * 3) - 1, py - Math.round(s.dy * 3) - 1, 3, 3)
                ctx.fillRect(px - Math.round(s.dx * 5) - 1, py - Math.round(s.dy * 5) - 1, 2, 2)
                ctx.restore()
            }
            const mons = [...gs.monsters].sort((a, b) => a.y - b.y)
            for (const m of mons) {
                const big = m.kind === 'death' ? 15 : m.kind === 'demon' ? 13 : 11
                if (m.kind === 'death') { ctx.save(); ctx.shadowColor = '#8fff9f'; ctx.shadowBlur = 8 }
                // #12814 art pass: a monster wears the torch like the stone does.
                // Past the pool the sprite used to stay at full saturation over
                // ambient-dark floor — two lighting models in one frame, and the
                // actors read as stickers pasted on a void. Same torch field as
                // the walls (#6984 reach); a 0.45 floor keeps threats readable
                // screen-wide, the pool still burns them to full colour.
                ctx.globalAlpha = 0.45 + 0.55 * torch(m.x - gx, m.y - gy, poolReach(gs))
                sprite(m.kind, sx(m.x), sy(m.y), big)
                ctx.globalAlpha = 1
                if (m.kind === 'death') ctx.restore()
            }
            const other = otherEnt()
            if (other && !other.down) {
                // #12814: the partner is flesh like every actor — same torch field
                ctx.globalAlpha = 0.45 + 0.55 * torch(other.x - gx, other.y - gy, poolReach(gs))
                sprite(other.name.toLowerCase(), sx(other.x), sy(other.y), 11)
                ctx.globalAlpha = 1
                // #1636: the trained net wears a face — a faint cyan veil rim
                // and a BC-1 tag, so players know who they are riding with.
                if (gs.partnerMode === 'model' && !modelP2 && gs.partnerOn) {
                    ctx.save()
                    ctx.shadowColor = '#7de8ff'; ctx.shadowBlur = 6
                    ctx.strokeStyle = 'rgba(125,232,255,0.55)'
                    ctx.strokeRect(Math.round(sx(other.x)) - 7, Math.round(sy(other.y)) - 8, 15, 17)
                    ctx.restore()
                    text('BC-1', sx(other.x), sy(other.y) - 11, 5, '#7de8ff', 2)
                }
            }
            // facing dagger: the sword arc, rendered honestly
            const hx = sx(h.x), hy = sy(h.y)
            ctx.strokeStyle = 'rgba(232,238,248,0.35)'
            ctx.beginPath()
            ctx.moveTo(hx + Math.cos(h.a) * 5, hy + Math.sin(h.a) * 5)
            ctx.lineTo(hx + Math.cos(h.a) * 10, hy + Math.sin(h.a) * 10)
            ctx.stroke()
            const trail = swordTrail(h.atkAnim)
            if (trail) {
                // a glowing light-arc trail: the fresh lead streak is brightest,
                // two ghost streaks trail behind; it fades as the swing settles
                ctx.save()
                ctx.shadowColor = '#dfeeff'
                for (let k = 0; k < 3; k++) {
                    const aa = Math.max(0, trail.alpha - k * 0.25)
                    ctx.strokeStyle = `rgba(223,238,255,${aa})`
                    ctx.shadowBlur = 12 * aa
                    ctx.lineWidth = Math.max(1, 2.6 - k)
                    ctx.beginPath()
                    ctx.arc(hx, hy, trail.reach, h.a + trail.lead - k * 0.14 - 0.32, h.a + trail.lead - k * 0.14 + 0.32)
                    ctx.stroke()
                }
                ctx.restore()
                ctx.lineWidth = 1
            }
            if (h.deadT > 0) {
                // the hero spins a full turn and collapses as he dies (issue #302)
                const dp = deathProgress(h.deadT)
                ctx.save()
                ctx.translate(hx, hy)
                ctx.rotate(dp * Math.PI * 2)
                ctx.scale(Math.max(0.05, 1 - dp), Math.max(0.05, 1 - dp))
                sprite(selfKey(), 0, 0, 12, false, 0)
                ctx.restore()
            } else {
                // the hero steps only while he walks (issue #302), and flashes
                // white the moment he is struck
                const wf = walkFrame(h.walk, SP[selfKey()].length)
                sprite(selfKey(), hx, hy, 12, true, wf)
                const fa = hitFlashAlpha(h.hitT)
                if (fa > 0) {
                    ctx.save()
                    ctx.globalAlpha = fa
                    ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 10
                    sprite(selfKey(), hx, hy, 12, true, wf, true)
                    ctx.restore()
                }
            }
            const stars = stunStars(h.stunT, gs.tick)
            if (stars && stars.on) {
                // stunned legs wear a flicker of yellow stars orbiting the head (#973)
                ctx.save()
                ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 4
                ctx.fillStyle = '#ffe27a'
                for (let k = 0; k < stars.n; k++) {
                    const a = stars.spin + (k * Math.PI * 2) / stars.n
                    ctx.fillRect(hx + Math.round(Math.cos(a) * 6) - 1, hy - 7 + Math.round(Math.sin(a) * 2), 2, 2)
                }
                ctx.restore()
            }
            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.t++
                if (p.t < 18) { ctx.fillStyle = p.col; ctx.globalAlpha = 1 - p.t / 18; ctx.fillRect(VW / 2 + p.x, VH / 2 + p.y, 2, 2); ctx.globalAlpha = 1 }
            }
            while (parts.length && parts[0].t >= 18) parts.shift()
            for (const d of debris) {
                // rubble chips tumble down from a crumbled breakable (#973)
                d.x += d.vx; d.y += d.vy; d.vy += d.g; d.t++
                if (d.t < 18) { ctx.globalAlpha = 1 - d.t / 18; ctx.fillStyle = d.t % 2 ? '#9a94a8' : '#6f6a80'; ctx.fillRect(sx(d.x), sy(d.y), 2, 2); ctx.globalAlpha = 1 }
            }
            while (debris.length && debris[0].t >= 18) debris.shift()
            // the torch's pool: a soft additive warm glow centered on the
            // hero. Per-cell wall/floor brightness alone reads as a dark void
            // with one lit brick — the pool makes the flame read as a flame.
            // Drawn over the world and the entities, under the vignette.
            const pool = ctx.createRadialGradient(hx, hy, 6, hx, hy, 118)
            pool.addColorStop(0, 'rgba(255,205,130,0.38)')
            pool.addColorStop(0.45, 'rgba(255,150,70,0.16)')
            pool.addColorStop(1, 'rgba(255,110,50,0)')
            ctx.save()
            ctx.globalCompositeOperation = 'lighter'
            ctx.fillStyle = pool
            ctx.fillRect(0, 0, VW, VH)
            ctx.restore()
            const vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.34, VW / 2, VH / 2, VH * 0.72)
            vg.addColorStop(0, 'rgba(0,0,0,0)')
            vg.addColorStop(1, 'rgba(0,0,0,0.62)')
            ctx.fillStyle = vg
            ctx.fillRect(0, 0, VW, VH)
            // juice: the view breathes — a red edge throb under 30% health, and a
            // green flush while Death is draining you (issue #275 item 4)
            const low = lowHpPulse(h.hp, h.maxHp, gs.tick)
            if (low > 0) {
                const rg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.30, VW / 2, VH / 2, VH * 0.80)
                rg.addColorStop(0, 'rgba(120,0,0,0)')
                rg.addColorStop(1, `rgba(150,10,10,${low * 0.5})`)
                ctx.fillStyle = rg
                ctx.fillRect(0, 0, VW, VH)
            }
            const gt = deathTint(isDraining(gs), gs.tick)
            if (gt > 0) {
                ctx.fillStyle = `rgba(60,190,95,${gt * 0.20})`
                ctx.fillRect(0, 0, VW, VH)
            }
        }

        const drawPanel = () => {
            ctx.fillStyle = '#0b0e18'
            ctx.fillRect(VW, 0, PW, VH)
            ctx.strokeStyle = '#2b3348'
            ctx.strokeRect(VW + 0.5, 0.5, PW - 1, VH - 1)
            const px = VW + MAP_MARGIN, py = MAP_MARGIN, s = MAP_CELL
            ctx.fillStyle = '#05050c'
            ctx.fillRect(px - 2, py - 2, W * s + 4, H * s + 4)
            // #4298: the map wears its own frame — a crisp slate border makes the
            // instrument read at a glance instead of melting into the column.
            ctx.strokeStyle = '#3d4961'
            ctx.strokeRect(px - 2.5, py - 2.5, W * s + 5, H * s + 5)
            const h = selfEnt()
            const map = gs.explored[gs.level]
            for (let r = 0; r < H; r++) {
                for (let c = 0; c < W; c++) {
                    if (!map[r * W + c]) continue
                    const ch = gs.levelData.grid[r][c]
                    const pulse = ch === 'X' ? stairsPulse(gs.keys, gs.tick) : null
                    if (pulse !== null) {
                        // keys held: the stairs pulse gold, ringing past the cell at the peak
                        if (pulse > 0.75) { ctx.fillStyle = 'rgba(255,210,63,0.55)'; ctx.fillRect(px + c * s - 1, py + r * s - 1, s + 2, s + 2) }
                        ctx.fillStyle = pulse > 0.75 ? '#fff2b0' : pulse > 0.25 ? '#ffd23f' : '#8a5f16'
                    } else {
                        ctx.fillStyle = ch === '#' ? '#4a5568'
                            : ch === 'X' ? ((gs.tick >> 3) % 2 === 0 ? '#54c8ff' : '#1d5a7d')
                                : ch === 'W' ? ((gs.tick >> 3) % 2 === 0 ? '#5dff8f' : '#2f7d4f')
                                    : ch === 'D' ? '#c96a3a'
                                        : ch === 'L' ? '#ffd23f'
                                            : ch === 'P' || ch === 'p' ? '#e08fff'
                                                : ch === 'S' ? '#ffe27a'
                                                    // #4298: explored floor lifted off the ink — walked
                                                    // passages read as open space, walls stay the lit rails
                                                    : ch === 't' ? '#7d5233' : '#26374f'
                    }
                    ctx.fillRect(px + c * s, py + r * s, s, s)
                }
            }
            // the beasts the view shows: red roamers, Death in his green
            // (#524: the side map admits what the SHARED screen shows, both heroes framed)
            for (const m of mapMonsters(gs, gs.topDown ? viewRect(gs.hero, gs.partner, demoFocus()) : viewRect(h))) {
                ctx.fillStyle = m.kind === 'death' ? '#8fff9f' : '#ff5d5d'
                ctx.fillRect(px + m.x * s - 1, py + m.y * s - 1, s, s)
            }
            ctx.fillStyle = '#ff5d5d'
            ctx.fillRect(px + h.x * s - 1, py + h.y * s - 1, 2, 2)
            const mo = otherEnt()
            if (mo && !mo.down) { ctx.fillStyle = '#54c8ff'; ctx.fillRect(px + mo.x * s - 1, py + mo.y * s - 1, 2, 2) }
            // #11567: the column breathes. The hall plate and the treasure timer
            // restack into the space between map and portrait, so the dead void is
            // gone and the maze's one clock — the rule that summons Death — is
            // finally visible. Pure draw: the sim is untouched.
            const mat = MATERIALS[gs.levelData.material]
            const bare = gs.levelData.name.replace(/^LEVEL \d+ · /, '')
            const nameLines = []
            let cur = ''
            for (const wd of bare.split(' ')) {
                if (cur && (cur + ' ' + wd).length > 13) { nameLines.push(cur); cur = wd } else cur = cur ? `${cur} ${wd}` : wd
            }
            if (cur) nameLines.push(cur)
            const plateH = nameLines.length * 8 + 14
            const hudOther = otherEnt()
            const two = hudOther && !hudOther.down && (gs.partnerHuman || net.role)
            const mapBottom = MAP_MARGIN + H * MAP_CELL + 6
            const hy = VH - 58
            const plateTop = two ? mapBottom
                : mapBottom + Math.max(0, Math.floor((hy - 16 - mapBottom - plateH) / 2))
            nameLines.forEach((ln, i) => text(ln, VW + PW / 2, plateTop + 4 + i * 8, 6, mat.accent, 2))
            const ty = plateTop + nameLines.length * 8 + 2
            const frac = Math.max(0, 1 - gs.playT / gs.levelData.deathAt)
            ctx.fillStyle = '#301010'
            ctx.fillRect(VW + 8, ty, PW - 16, 4)
            ctx.fillStyle = frac > 0.5 ? '#ffd23f' : frac > 0.25 ? '#ff8a5d' : '#ff5d5d'
            ctx.fillRect(VW + 8, ty, (PW - 16) * frac, 4)
            if (gs.deathSpawned) { if ((gs.tick >> 4) % 2 === 0) text('DEATH WALKS', VW + PW / 2, ty + 11, 5, '#ff5d5d', 3) }
            else text('TREASURE', VW + PW / 2, ty + 11, 5, '#8fa3d8')
            sprite(selfKey(), VW + PW / 2, hy, 20, false)
            text(HEROES[selfKey()].name, VW + PW / 2, hy + 16, 6, '#ffd23f', 2)
            ctx.fillStyle = '#301010'
            ctx.fillRect(VW + 8, hy + 22, PW - 16, 5)
            ctx.fillStyle = h.hp > h.maxHp * 0.3 ? '#e83a3a' : (gs.tick >> 2) % 2 ? '#ff8a5d' : '#7d1414'
            ctx.fillRect(VW + 8, hy + 22, (PW - 16) * Math.max(0, h.hp / h.maxHp), 5)
            text('HEALTH', VW + PW / 2, hy + 35, 5, '#8fa3d8') // #4300: 3px clear of the bar, KEYS rhythm (9px) kept
            text(`KEYS ${gs.keys}`, VW + PW / 2, hy + 44, 7, '#ffd23f', 2)
            text(`GOLD ${gs.gold}`, VW + PW / 2, hy + 53, 7, '#c9d4ea')
            if (two) {
                // the other player's portrait flows under the plate (#11567 restack:
                // P2, or the peer online #554, keeps its own read in the column)
                const pk = hudOther.name.toLowerCase()
                text('2P', VW + PW / 2, plateTop + plateH + 8, 6, '#ff5d5d', 2)
                sprite(pk, VW + PW / 2, plateTop + plateH + 24, 14, false)
                ctx.fillStyle = '#301010'; ctx.fillRect(VW + 10, plateTop + plateH + 32, PW - 20, 3)
                ctx.fillStyle = hudOther.hp > hudOther.maxHp * 0.3 ? '#e83a3a' : (gs.tick >> 2) % 2 ? '#ff8a5d' : '#7d1414'
                ctx.fillRect(VW + 10, plateTop + plateH + 32, (PW - 20) * Math.max(0, hudOther.hp / hudOther.maxHp), 3)
            }
        }

        const draw = () => {
            ctx.fillStyle = '#05050c'
            ctx.fillRect(0, 0, CW, CH)
            ctx.save()
            if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake -= 0.5 }
            drawView()
            ctx.restore()
            if (flash > 0) { ctx.fillStyle = `rgba(255,40,40,${flash * 0.03})`; ctx.fillRect(0, 0, VW, VH); flash -= 0.5 }
            if (wflash > 0) { ctx.fillStyle = `rgba(255,255,255,${wflash * 0.028})`; ctx.fillRect(0, 0, VW, VH); wflash -= 0.5 }
            drawPanel()

            ctx.fillStyle = '#07070f'
            ctx.fillRect(0, VH, CW, HT)
            ctx.strokeStyle = '#2b3348'
            ctx.strokeRect(0.5, VH + 0.5, CW - 1, HT - 1)
            // Row 1: 1UP left, HI right, and the level name centered in the
            // free zone between them (shrunk to fit) — the fixed 7px name ran
            // over the HI readout in every live frame.
            const oneUp = `1UP ${String(gs.score).padStart(6, '0')}`
            const hi = `HI ${String(Math.max(gs.score, board()[0]?.score || 0)).padStart(6, '0')}`
            ctx.font = 'bold 8px monospace'
            const leftEdge = 12 + ctx.measureText(oneUp).width + 8
            ctx.font = 'bold 7px monospace'
            const rightEdge = CW - PW - 12 - ctx.measureText(hi).width - 8
            let lvlSize = 7
            ctx.font = `bold ${lvlSize}px monospace`
            while (lvlSize > 4 && ctx.measureText(LEVELS[gs.level].name).width > rightEdge - leftEdge) {
                lvlSize--
                ctx.font = `bold ${lvlSize}px monospace`
            }
            text(oneUp, 12, VH + 12, 8, '#ff5d5d', 3, 'left')
            text(hi, CW - PW - 12, VH + 11, 7, '#ffd23f', 3, 'right')
            text(LEVELS[gs.level].name, (leftEdge + rightEdge) / 2, VH + 12, lvlSize, '#8fa3d8')
            // Row 2: lives left, level counter right — no shared zone.
            for (let i = 0; i < gs.lives; i++) {
                ctx.fillStyle = '#ff5d5d'
                ctx.beginPath(); ctx.arc(12 + i * 11, VH + 27, 3.5, 0, Math.PI * 2); ctx.fill()
            }
            text(`LVL ${gs.level + 1}/${gs.levelCount}`, CW - PW - 12, VH + 27, 7, '#8fb0ff', 2, 'right')
            // The narrator toast rides the bottom of the maze view — the same
            // law the voice banner follows (#1249): never over the HUD band.
            if (toast > 0) {
                toast--
                if (!(voiceCtl.on && voiceCtl.okT > 0)) {
                    const flash = '#e9f7ff'
                    ctx.font = 'bold 9px monospace'
                    const bw = ctx.measureText(toastMsg).width + 18
                    const bh = 13
                    const bx = (VW - bw) / 2, by = VH - 16
                    ctx.fillStyle = 'rgba(5,5,14,0.92)'
                    ctx.fillRect(bx, by, bw, bh)
                    ctx.strokeStyle = '#2b3348'
                    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1)
                    text(toastMsg, VW / 2, by + 9, 9, flash, 6)
                }
            }

            // #1249 heard-call banner + listening dot. The banner rides the
            // bottom of the maze view (never over the HUD band): the words,
            // then what the seat understood — green when it obeyed, red when
            // it refused, so a misheard "corner" never reads as an order lost.
            if (voiceCtl.on && screenRef.current === 'play') {
                if (voiceCtl.pulseT > 0) voiceCtl.pulseT--
                if ((gs.tick >> 4) % 2 === 0 || voiceCtl.pulseT > 0) {
                    // #1287: word-level flicker — the dot swells while words
                    // are in flight (interim recognition) or the #1257 page VU
                    // meter (__voiceVu) is hot, and blinks plainly otherwise.
                    const vu = Math.max(voiceCtl.pulseT > 0 ? 0.5 : 0, Math.min(1, (window.__voiceVu || 0) * 2))
                    ctx.fillStyle = vu > 0.4 ? '#b6ffce' : '#38e07b'
                    ctx.beginPath(); ctx.arc(10, 10, 3 + vu * 2.5, 0, Math.PI * 2); ctx.fill()
                    text('VOICE', 17, 12, 7, '#38e07b', 4, 'left')
                }
            }
            if (voiceCtl.okT > 0) {
                voiceCtl.okT--
                voiceCtl.animT++
                if (screenRef.current === 'play') {
                    const line = voiceCtl.ok
                        ? `"${voiceCtl.said}" -> ${voiceCtl.label}`
                        : `"${voiceCtl.said}" ? ${voiceCtl.why}`
                    ctx.font = 'bold 8px monospace'
                    const bw = Math.min(CW - 8, ctx.measureText(line).width + 14)
                    // #1287: rise + two-frame settle instead of popping in flat.
                    const yo = voiceCtl.animT <= 1 ? 5 : voiceCtl.animT === 2 ? 2 : 0
                    const bx = (VW - bw) / 2, by = VH - 17 + yo
                    ctx.fillStyle = 'rgba(5,5,14,0.92)'
                    ctx.fillRect(bx, by, bw, 13)
                    ctx.strokeStyle = voiceCtl.ok ? '#2c9156' : '#8a3a3a'
                    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, 12)
                    text(line, bx + bw / 2, by + 9, 8, voiceCtl.ok ? '#5dff8f' : '#ffb0a3', 4)
                }
            }

            const sc = screenRef.current
            if (sc === 'attract' || sc === 'select') {
                // #1055: while the shared room is up, the attract demo keeps
                // running and its maze scene rides under the Lobby scrim — drop
                // our own DIM/title/prompts so the passthrough matches SSX and
                // Blob Battle (the Lobby owns the wording then; the host's hero
                // cards stay — the Lobby tells them to pick).
                const roomUp = !!net.role
                if (!roomUp) {
                    ctx.fillStyle = sc === 'select' ? '#05050c' : DIM
                    ctx.fillRect(0, 0, CW, CH)
                    text('GAUNTLET', CW / 2, 58, 30, '#ffd23f', 14)
                    text('ATARI 1985 · TEN MAZES · WARPS · OVERHEAD', CW / 2, 78, 8, '#8fa3d8')
                }
                if (sc === 'attract') {
                    if (!roomUp) {
                        const b = board()[0]
                        // the brain lines join the ticker only while the net really drives (#1641)
                        const msgs = netDemo.broken ? INFO_MSGS : NET_MSGS
                        for (const l of attractFrame(gs.tick, CW, CH, HT, b ? b.score : 0, msgs)) {
                            // #1655: the win banner owns the top while it is up — pause
                            // the cycling line (rule #365, one message at a time); the
                            // PRESS prompt and HI readout stay.
                            if (demoWin > 0 && !l.blink && !l.text.startsWith('HI-SCORE')) continue
                            text(l.text, l.x, l.y, l.size, l.col, l.glow)
                        }
                        if (demoWin > 0) {
                            if (Math.floor(demoWin / 16) % 2 === 0) text('NET CLEARS THE QUEST!', CW / 2, 34, 12, '#5dff8f', 8)
                            // #1655: name the board and the brain — the research crowd
                            // reads boards, and this ties the attract to /research.
                            text(`SEED ${netDemo.seed} · ${gs.tick.toLocaleString('en-US')} TICKS · ${bcModel.name}`, CW / 2, 88, 8, '#8fa3d8', 2)
                        }
                    }
                } else {
                    if (!roomUp) text('CHOOSE YOUR HERO', CW / 2, 96, 10, '#5dff8f', 4)
                    // #1655: the demo's brain seat does not ride along to select —
                    // say it in one line instead of silently changing behaviour.
                    if (!roomUp && demoBrainDropped && (gs.partnerMode || 'off') !== 'model') text('DEMO BRAIN UNSEATS AT HERO SELECT · PRESS M TO SEAT IT', CW / 2, 86, 7, '#5d7094')
                    HERO_ORDER.forEach((hk, i) => {
                        const hd = HEROES[hk]
                        const L = CARD_LAYOUT
                        // pixels a finger hits and pixels on screen are cardRect's;
                        // the card body is drawn from it, never magic numbers (#403, #4299)
                        const r = cardRect(i)
                        const cx = r.x + r.w / 2
                        const sel = i === selectHero
                        ctx.fillStyle = '#0b0e18'
                        ctx.fillRect(r.x, r.y, r.w, r.h)
                        ctx.strokeStyle = sel ? '#ffd23f' : '#3d4a66'
                        ctx.lineWidth = sel ? 2 : 1
                        ctx.strokeRect(r.x, r.y, r.w, r.h)
                        ctx.lineWidth = 1
                        sprite(hk, cx, L.artY, L.artSize, false)
                        text(hd.name, cx, L.plateY, L.plateSize, sel ? '#ffd23f' : '#cfd8ff', sel ? 4 : 0)
                        text(`${i + 1}`, cx - 22, L.digitY, 8, '#8fa3d8')
                        const bars = [
                            { frac: hd.hp / 170, row: L.barYs[0], col: '#e83a3a', bg: '#301010' },
                            { frac: hd.speed / 1.12, row: L.barYs[1], col: '#5dc8ff', bg: '#101a33' },
                            { frac: hd.arrow / 18, row: L.barYs[2], col: '#5dff8f', bg: '#12261a' },
                            // scout round 2 (#13235): the fourth stat the fight
                            // actually runs on — sword damage power+1, generator
                            // smash power+2. The card used to hide it.
                            { frac: hd.power / 4, row: L.barYs[3], col: '#ffb03a', bg: '#2a1a08' },
                        ]
                        for (const { frac, row, col, bg } of bars) {
                            ctx.fillStyle = bg
                            ctx.fillRect(cx + L.barDX, row, L.barW, L.barH)
                            ctx.fillStyle = col
                            ctx.fillRect(cx + L.barDX, row, L.barW * frac, L.barH)
                        }
                    })
                    const pm = gs.partnerMode || 'off'
                    if (!roomUp) {
                        text(pm === 'human' ? 'ARROWS P1 PICK · A/D P2 PICK · WASD+F P2 · PAD 2 = P2 · SPACE START' : 'ARROWS OR TAP PICK · SPACE OR TAP AGAIN START', CW / 2, 202, pm === 'human' ? 7 : 8, '#8fa3d8')
                        text('C PARTNER ' + (pm === 'cpu' ? 'ON' : pm === 'model' ? 'BRAIN' : 'OFF') + ' · M TRAINED NET · P 2-PLAYER ' + (pm === 'human' ? 'ON' : 'OFF') + ' · HP SPEED RANGE POWER', CW / 2, 214, 7, '#5d7094')
                    }
                    if (pm === 'human') {
                        // the second portrait: P2's chosen hero, up in the panel
                        const hk2 = HERO_ORDER[selectHero2]
                        text('2P', VW + PW / 2, 72, 7, '#ff5d5d', 2)
                        sprite(hk2, VW + PW / 2, 98, 20, false)
                        text(HEROES[hk2].name, VW + PW / 2, 114, 6, '#ffd23f', 2)
                    }
                }
            }
            if (sc === 'over') {
                ctx.fillStyle = 'rgba(3,3,12,0.82)'
                ctx.fillRect(0, 0, CW, CH)
                text(gs.end === 'win' ? 'THE GAUNTLET IS DONE!' : 'THE MAZE CLAIMS YOU', CW / 2, 96, 18, gs.end === 'win' ? '#5dff8f' : '#ff5d5d', 10)
                text(`SCORE ${String(gs.score).padStart(6, '0')}  GOLD ${gs.gold}`, CW / 2, 122, 10, '#ffd23f', 4)
                text(gs.end === 'win' ? `${HEROES[gs.heroKey].who} SURVIVES ALL TEN MAZES` : `${HEROES[gs.heroKey].who} IS DEAD`, CW / 2, 140, 8, '#8fa3d8')
                // #13277: the way back never blinks dark. A hard 50% blink let a
                // still frame of THE MAZE CLAIMS YOU land with no visible prompt —
                // a dead screen. The pulse now breathes between 70% and full
                // brightness: alive for the motion bar, never gone for the
                // readability bar. gs.tick keeps counting on the over screen
                // (step() increments before its end guard), so it never freezes.
                ctx.globalAlpha = 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(gs.tick / 20))
                text('PRESS ANY KEY', CW / 2, 168, 9, '#e9f7ff', 4)
                ctx.globalAlpha = 1
            }
            ctx.fillStyle = 'rgba(0,0,0,0.12)'
            for (let y = 0; y < CH; y += 3) ctx.fillRect(0, y, CW, 1)
        }

        // ---------------------------------------------------------------- loop ----
        const frame = (now) => {
            raf = requestAnimationFrame(frame)
            const dt = Math.min(now - last, 250)
            last = now
            if (pausedRef.current) return
            if (contractHoldsLoop()) { acc = 0 }
            else {
                acc += dt
                while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
            }
            draw()
            const hud = hudRef.current
            if (hud.score) hud.score.textContent = String(gs.score).padStart(6, '0')
            if (hud.lives) hud.lives.textContent = String(gs.lives)
            if (hud.level) hud.level.textContent = `${gs.level + 1}/${gs.levelCount}`
            // #546 item 1: one-way pad age + live stall count so a laggy
            // friend reads on-screen instead of "the game froze".
            if (hud.age && net.phase === 'play' && net.lock && gs.tick % 10 === 0) {
                const a = net.lock.padAge(performance.now())
                hud.age.textContent = a < 0 ? '--' : `${Math.round(a)}MS`
                if (hud.stall) hud.stall.textContent = net.lock.stats().stallRun > 0 ? ` STALL ${net.lock.stats().stallRun}` : ''
            }
        }

        // ---------------------------------------------------------------- input ----
        const startSelect = () => {
            let pm = gs.partnerMode || 'off'
            // #1641: the attract demo's BRAIN seat belongs to the DEMO — walking
            // off attract must never hand the player a seat they never chose.
            // #1655: keep dropping it (seats follow choices, never the demo),
            // but say so on the select screen instead of changing silently.
            if (screenRef.current === 'attract' && pm === 'model') { pm = 'off'; demoBrainDropped = true }
            if (connectedSlots() >= 2) pm = 'human'
            gs = makeGame(0, 'warrior', { topDown: true })
            gs.partnerOn = false
            gs.partnerMode = pm
            setMode('select')
        }
        const startPlay = (hk) => {
            demoBrainDropped = false // #1655: the player has chosen — the select note is spent
            if (net.role === 'guest' && net.phase !== 'play') return false
            let pm = gs.partnerMode || 'off'
            if (pm === 'off' && connectedSlots() >= 2) pm = 'human'
            const two = pm === 'human'
            const pOn = pm === 'cpu' || pm === 'model'
            const online = net.role === 'host' && net.peer && net.phase === 'waiting'
            if (net.role === 'host' && !online) {
                net.info = 'waiting for friend'
                netPush()
                return false
            }
            const peerHero = online ? HERO_ORDER[(selectHero + 1) % 4] : undefined
            // #737: honor ?seed=N so a filed feedback report's seed replays this exact world.
            const pin = seedFromQuery()
            gs = makeGame(pin != null ? pin % 97 : Math.floor(Math.random() * 1000) % 97, hk, { partner: pOn || two || online, topDown: true, partnerKey: online ? peerHero : (two ? HERO_ORDER[selectHero2] : undefined) })
            gs.partnerOn = pOn || two || online
            gs.partnerMode = pm
            gs.partnerHuman = two
            if (online) {
                gs.partnerMode = 'human'
                gs.partnerHuman = false
                if (net.lobby) net.lobby.start({ seed: gs.seed, hero: hk, peerHero })
                netStartLock()
                net.phase = 'play'
                netPush()
            }
            setMode('play')
            watchingRef.current = false; setWatching(false) // #1637 a new quest starts in your hands
            say(`${HEROES[hk].who} ENTERS THE ${LEVELS[0].name.replace(/^LEVEL 1 · THE /, '')}`)
            audioController.playSweep(330, 660, 0.25, 'square', 0.07)
            return true
        }
        // #1711 S2: consent BEFORE seed-birth. The question goes up first; the
        // game object is only created after the answer, so the recorder opens at
        // tick 0 of the run it records and the stored file replay-verifies.
        // Offline runs only (online: the wire owns the seats — honest gap).
        const humanStart = (hk) => {
            if (net.role || startBusy()) return
            setStartBusy(true)
            askConsent()
                .then(() => { if (startPlay(hk)) beginRun() })
                .finally(() => setStartBusy(false))
        }
        const onKeyDown = (ev) => {
            // The catalog pause dialect (#437, utils/pauseEvent.js): the chrome
            // PAUSE button dispatches a synthetic '?', and on a phone that
            // button is the ONLY pause surface. Gauntlet answered Escape and
            // Backquote alone, so the PAUSE button did nothing here — scout r1
            // (#11657). '?' now pauses exactly where Escape does.
            if (ev.code === 'Escape' || ev.code === 'Backquote' || ev.key === '?' || (ev.shiftKey && ev.code === 'Slash')) { ev.preventDefault(); setPaused((p) => !p); return }
            if (net.role && ev.target && ev.target.tagName === 'INPUT') return
            if (net.role === 'guest' && net.phase !== 'play') return
            // #1637 WATCH: Y seats the proven maze brain in seat 1 (never online —
            // the lockstep wire owns those pads). Any seat-1 input takes it back;
            // seat-2 keys (W/A/S/D, F with a human there) keep your partner seated.
            if (isWatchKey(ev) && !net.role) {
                if (screenRef.current === 'play') { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop() }
                return
            }
            if (watchingRef.current && !net.role && isTakeoverKey(ev)) {
                const p2key = ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(ev.code) || (ev.code === 'KeyF' && gs.partnerHuman)
                if (!p2key) { watchingRef.current = false; setWatching(false); playWatchStop() }
            }
            // #1249: V summons (or dismisses) the voice seat — from the hero
            // select screen or mid-run. Mic permission is never auto-asked.
            if (ev.code === 'KeyV' && (screenRef.current === 'play' || screenRef.current === 'select')) {
                if (voiceCtl.on) voiceOff(); else voiceOn()
                return
            }
            const sc = screenRef.current
            if (sc === 'attract') { startSelect(); return }
            if (sc === 'select') {
                if (ev.code === 'ArrowLeft') selectHero = (selectHero + 3) % 4
                if (ev.code === 'ArrowRight') selectHero = (selectHero + 1) % 4
                if (ev.code === 'KeyC') { gs.partnerMode = gs.partnerMode === 'cpu' ? 'off' : 'cpu'; if (!gs.partnerHuman) setSlotKind(p2slot, gs.partnerMode === 'cpu' ? 'cpu' : 'off') }
                if (ev.code === 'KeyM' && !gs.partnerHuman) {
                    // #1625: seat the trained net. M toggles BRAIN; C/P still win.
                    if (gs.partnerMode === 'model') gs.partnerMode = 'off'
                    else gs.partnerMode = 'model'
                    bcModel.reset()
                    if (gs.partnerMode === 'model') demoBrainDropped = false // #1655: choice made — the note is spent
                    setSlotKind(p2slot, gs.partnerMode === 'model' ? 'model' : 'off')
                }
                if (ev.code === 'KeyP') { gs.partnerMode = gs.partnerMode === 'human' ? 'off' : 'human'; if (gs.partnerMode === 'human') setSlotKind(p2slot, 'human') }
                if (gs.partnerMode === 'human') {
                    if (ev.code === 'KeyA') selectHero2 = (selectHero2 + 3) % 4
                    if (ev.code === 'KeyD') selectHero2 = (selectHero2 + 1) % 4
                }
                if (ev.code === 'Digit1' || ev.code === 'Space' || ev.code === 'Enter') humanStart(HERO_ORDER[selectHero])
                if (ev.code === 'Digit2') humanStart('valkyrie')
                if (ev.code === 'Digit3') humanStart('wizard')
                if (ev.code === 'Digit4') humanStart('elf')
                return
            }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) startSelect(); return }
            if (ev.code === 'ArrowLeft') keys.l = true
            if (ev.code === 'ArrowRight') keys.r = true
            if (ev.code === 'ArrowUp') keys.u = true
            if (ev.code === 'ArrowDown') keys.d = true
            if (ev.code === 'Space') keys.swordEdge = true
            if (ev.code === 'KeyX') keys.arrowEdge = true
            if (ev.code === 'KeyW') p2.u = true
            if (ev.code === 'KeyS') p2.d = true
            if (ev.code === 'KeyA') p2.l = true
            if (ev.code === 'KeyD') p2.r = true
            if (ev.code === 'KeyF') { if (gs.partnerHuman) p2.swordEdge = true; else keys.arrowEdge = true }
        }
        const onKeyUp = (ev) => {
            if (ev.code === 'ArrowLeft') keys.l = false
            if (ev.code === 'ArrowRight') keys.r = false
            if (ev.code === 'ArrowUp') keys.u = false
            if (ev.code === 'ArrowDown') keys.d = false
            if (ev.code === 'KeyW') p2.u = false
            if (ev.code === 'KeyS') p2.d = false
            if (ev.code === 'KeyA') p2.l = false
            if (ev.code === 'KeyD') p2.r = false
        }
        const onPad = (ev) => {
            const d = ev.detail
            if (!d) return
            // #1637 WATCH: the pad is seat 1 driving — hand back first.
            if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
            keys.l = !!d.left; keys.r = !!d.right; keys.u = !!d.up; keys.d = !!d.down
            if (d.action) keys.swordEdge = true
            if (d.second) keys.arrowEdge = true
        }
        const onPointer = (ev) => {
            const sc = screenRef.current
            if (net.role === 'guest' && net.phase !== 'play') return
            if (sc === 'attract') { startSelect(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) startSelect(); return }
            if (sc === 'select') {
                const r = canvas.getBoundingClientRect()
                const x = (ev.clientX - r.left) / r.width * CW
                const y = (ev.clientY - r.top) / r.height * CH
                const hit = heroAt(x, y)
                if (hit !== null) {
                    if (hit === selectHero) humanStart(HERO_ORDER[hit])
                    else selectHero = hit
                    return
                }
                // #1636: touch path to seat the trained net — the BRAIN chip
                // sits in the banner strip at bottom-center and mirrors the M
                // key; the C/BRAIN word in that line is the live readout.
                if (y > CH - 22 && Math.abs(x - CW / 2) < 64) {
                    gs.partnerMode = gs.partnerMode === 'model' ? 'off' : 'model'
                    bcModel.reset()
                    setSlotKind(p2slot, gs.partnerMode === 'model' ? 'model' : 'off')
                    return
                }
                if (x > VW + 40) humanStart(HERO_ORDER[selectHero])
            }
        }
        const onPads = (ev) => {
            const c = ev.detail && ev.detail.count
            if (c >= 2 && gs.partnerMode !== 'human' && (screenRef.current === 'attract' || screenRef.current === 'select')) gs.partnerMode = 'human'
        }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        window.addEventListener('virtualcontrols', onPad)
        window.addEventListener('retrogames:pads', onPads)
        canvas.addEventListener('pointerdown', onPointer)

        // ------------------------------------------------------------- DEV hook ----
        // #1200: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: !!gs.end, seed: gs.seed, x: +gs.hero.x.toFixed(2), y: +gs.hero.y.toFixed(2) }))

        // #1711 S2: arm the live capture for EVERY build (the DEV contract
        // wires the same plumbing inside exposeGame). Banking only happens
        // while a consented auto capture runs — see autoRecord.js.
        initAutoRecord()
        armLiveCapture({
            id: 'gauntlet',
            players: 2,
            method: 'stick',
            sources: () => seatSources({
                seat2Kind: modelP2 ? 'model' : p2slot.kind,
                brainSeated: !modelP2 && gs.partnerMode === 'model',
                brainName: bcModel.name,
            }),
            state: () => ({ seed: gs.seed, hash: stateHash(gs) }),
            // #1711 S6: the hero is picked in the select screen — the seed does
            // NOT fix it (same rule-knob class as Rally's weather, #1711 S3).
            // Without the stamp a replay rebuilds the default warrior and the
            // hashes diverge at the first fight a stat difference touches.
            rules: () => (gs && gs.heroKey
                ? (gs.partnerKey ? { hero: String(gs.heroKey), partnerKey: String(gs.partnerKey) } : { hero: String(gs.heroKey) })
                : { hero: 'warrior' }),
            ...(netRole === 'host' ? { voice: { slots: [0] }, voiceExtra: () => netVoiceIn.voiceSection() } : {}),
        })

        if (import.meta.env.DEV) {
            let cPrev = { a: false, b: false }
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'gauntlet',
                players: 2,
                method: 'stick',
                buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
                reads: ['up', 'down', 'left', 'right', 'a', 'b'],
                // #495: who fills each seat right now, stamped into recordings
                // at record-stop. Seat 1 arrives via the contract (external pad
                // stream = model); seat 2 is model while the contract drives it.
                sources: () => seatSources({
                    seat2Kind: modelP2 ? 'model' : p2slot.kind,
                    brainSeated: !modelP2 && gs.partnerMode === 'model',
                    brainName: bcModel.name,
                }),
                // #1247: online host — this device's mic covers seat 0 only,
                // and the guest's relayed track joins every recording.
                ...(netRole === 'host' ? { voice: { slots: [0] }, voiceExtra: () => netVoiceIn.voiceSection() } : {}),
                reset: (seed, players = 1, rec = null) => {
                    // #1793: a replay passes the take along — seat 2's SOURCE is
                    // the truth about who stood there (kind 'off' = nobody). A
                    // ghost CPU partner seated from `players` alone would swing
                    // at monsters the recording never fought and desync hashes.
                    const two = rec && rec.slots && rec.slots[1] ? rec.slots[1].source.kind !== 'off' : players >= 2
                    gs = makeGame(((seed >>> 0) % 97) | 0, 'warrior', two ? { topDown: true, partner: true, partnerKey: 'elf' } : { topDown: true })
                    gs.partnerOn = two; gs.partnerMode = two ? 'cpu' : 'off'; gs.partnerHuman = false
                    demoAt = 0; netDemo.reset(); demoWin = 0; demoBrainDropped = false
                    keys.l = keys.r = keys.u = keys.d = false
                    keys.swordEdge = false; keys.arrowEdge = false
                    p2.l = p2.r = p2.u = p2.d = false; p2.swordEdge = false
                    cPrev = { a: false, b: false }
                    modelP2 = null; seatPrev.a = false; setSlotKind(p2slot, 'off'); bcModel.reset()
                    setMode('play')
                },
                tick: (pad, pads) => {
                    keys.l = !!pad.left; keys.r = !!pad.right; keys.u = !!pad.up; keys.d = !!pad.down
                    keys.swordEdge = !!pad.a && !cPrev.a
                    keys.arrowEdge = !!pad.b && !cPrev.b
                    cPrev = { a: !!pad.a, b: !!pad.b }
                    modelP2 = pads && pads.length > 1 ? pads[1] : null
                    doFrameSim()
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.end,
                    seed: gs.seed,
                    lives: gs.lives, level: gs.level, levelCount: gs.levelCount, keys: gs.keys, gold: gs.gold,
                    hp: gs.hero.hp, x: +gs.hero.x.toFixed(2), y: +gs.hero.y.toFixed(2),
                    partner: gs.partner ? { x: +gs.partner.x.toFixed(2), y: +gs.partner.y.toFixed(2), hp: gs.partner.hp } : null,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
            })
            window.__gauntletTest = {
                state: () => gs,
                hash: () => stateHash(gs),
                // #1637 WATCH hook: is the prover driving seat 1? (probe lives below)
                watching: () => watchingRef.current,
                step: (n = 1) => { for (let i = 0; i < n; i++) doSim({ left: false, right: false, fwd: false, back: false, sword: false, arrow: false }) },
                stepWith: (inp, pInp) => doSim(inp, pInp),
                frame: () => doFrameSim(),
                setKeys: (k) => { keys.l = !!k.l; keys.r = !!k.r; keys.u = !!k.u; keys.d = !!k.d; if (k.s) keys.swordEdge = true; if (k.a) keys.arrowEdge = true },
                setP2: (k) => { p2.l = !!k.l; p2.r = !!k.r; p2.u = !!k.u; p2.d = !!k.d; if (k.s) p2.swordEdge = true },
                start2P: (hk1 = 'warrior', hk2 = 'elf') => { const r = Math.floor(Math.random() * 1000) % 97; gs = makeGame(r, hk1, { partner: true, topDown: true, partnerKey: hk2 }); gs.partnerOn = true; gs.partnerMode = 'human'; gs.partnerHuman = true; setMode('play') },
                plan: (seed = 0, opts) => plan(seed, { topDown: true, ...opts }),
                // #1625: QA path to seat/unseat the trained net (M key does the
                // same for a human on the select screen).
                seatBrain: (on = true) => {
                    gs.partnerMode = on ? 'model' : 'off'
                    gs.partnerOn = !!on
                    gs.partnerHuman = false
                    if (on) demoBrainDropped = false // #1655: seat taken by request — note spent
                    bcModel.reset()
                    setSlotKind(p2slot, on ? 'model' : 'off')
                },
                brainName: () => bcModel.name,
                // #1641: the net-driven attract demo — probe + harness entry.
                netDemoProbe: () => ({ broken: netDemo.broken, seed: netDemo.seed, winBanner: demoWin, screen: screenRef.current, seat: gs.partnerMode, focus: demoFocus() }),
                demoSeed: (seed) => { demoWin = 0; gs = netDemo.newGame(seed != null ? seed >>> 0 : undefined) },
                demoTick: () => tickDemo(),
                decide: (s) => decide(s || gs),
                restart: () => { gs = makeGame(0, 'warrior', { topDown: true }) },
                startHero: (hk) => startPlay(hk),
                // #4628 QA: jump the live game to a world for art-pass shots
                setLevel: (i) => loadLevel(gs, i),
                events: () => evLog,
                voiceGuest: () => (netVoiceIn ? netVoiceIn.voiceState(1) : null), // #1257 host view of the guest mic
                probe: () => ({
                    tick: gs.tick, screen: screenRef.current, select: selectHero, select2: selectHero2, partnerHuman: gs.partnerHuman, seat: p2slot.kind, score: gs.score, lives: gs.lives, level: gs.level, keys: gs.keys, gold: gs.gold,
                    hash: stateHash(gs),
                    hero: { x: gs.hero.x, y: gs.hero.y, a: gs.hero.a, hp: gs.hero.hp, deadT: gs.hero.deadT },
                    p2: gs.partner ? { x: gs.partner.x, y: gs.partner.y, a: gs.partner.a, hp: gs.partner.hp, name: gs.partner.name, down: gs.partner.down } : null,
                    monsters: gs.monsters.map((m) => ({ kind: m.kind, x: m.x, y: m.y, hp: m.hp })),
                    gens: gs.gens.map((g) => ({ alive: g.alive, hp: g.hp })),
                    items: gs.items.filter((i) => !i.taken).map((i) => i.t),
                    deathSpawned: gs.deathSpawned, end: gs.end,
                }),
                gameTime: () => gs.tick / 60,
                // #1249: harness path — a spoken call without a speech engine.
                // Downstream of the words this IS the mic path (same parse →
                // apply → banner → record), so headless CI drives real logic.
                voiceCall: (text) => {
                    const res = voiceCall(text)
                    return { said: voiceCtl.said, label: voiceCtl.label, ok: voiceCtl.ok, why: voiceCtl.why, cmd: gs._vCmd ? { kind: gs._vCmd.kind, goal: gs._vCmd.goal || null } : null, applied: res }
                },
                voiceMode: () => ({ on: voiceCtl.on, supported: speechSupported(), cmd: gs._vCmd ? gs._vCmd.kind : null, listening: !!voiceCtl.listen && voiceCtl.listen.active }),
                setVoiceMode: (on) => {
                    if (on) {
                        if (!gs.partnerOn) { gs.partnerOn = true; gs.partnerMode = 'cpu'; syncSeat() }
                        voiceCtl.on = true; voiceCtl.label = 'FOLLOW'; voicePush()
                    } else voiceOff()
                },
                netProbe: () => ({
                    phase: net.phase, role: net.role, code: net.code, peer: net.peer,
                    tick: gs.tick, seed: gs.seed, hash: stateHash(gs),
                    stalls: net.lock ? net.lock.stats().stalls : 0,
                    stallRun: net.lock ? net.lock.stats().stallRun : 0,
                    padAge: net.lock ? net.lock.padAge(performance.now()) : -1,
                    attempt: net.room ? net.room.attempt : 0,
                    maxRetry: 6,
                    desyncTick: net.desyncTick,
                }),
                netTamper: () => { net.tamper = true },
                netKill: () => { if (net.room && net.room.ws) { try { net.room.ws.close() } catch { /* gone */ } } },
                netJoin: (code) => netJoinRef.current && netJoinRef.current(code),
            }
            mountDbg({
                title: 'GAUNTLET',
                getState: () => [
                    `${gs.levelData.name} hp ${gs.hero.hp}/${gs.hero.maxHp} lives ${gs.lives} keys ${gs.keys} gold ${gs.gold} score ${gs.score}`,
                    `hero ${gs.hero.x.toFixed(2)},${gs.hero.y.toFixed(2)} a ${gs.hero.a.toFixed(2)} deadT ${gs.hero.deadT} death ${gs.deathSpawned ? 'walks' : 'sleeps'}`,
                    gs.monsters.map((m) => `${m.kind}@${m.x.toFixed(1)},${m.y.toFixed(1)} h${m.hp}`).join('\n') || 'halls are quiet',
                    gs.gens.map((g) => `gen ${g.alive ? (g.charge > 0 ? `charging ${g.charge}` : 'spawning') : 'dead'} hp${g.hp}`).join(' '),
                ],
                actions: [
                    { label: 'PROGNOSIS', run: () => { const r = plan(gs.seed, { hero: gs.heroKey, topDown: true, maxTicks: 40000 }); return r.won ? `fresh sim still winnable (deaths ${r.deaths})` : 'fresh sim NOT winnable' } },
                    { label: 'kill all', run: () => { gs.monsters = []; return 'cleared (cheat)' } },
                    { label: 'give key', run: () => { gs.keys++; return `keys ${gs.keys}` } },
                    { label: 'summon death', run: () => { gs.deathSpawned = true; gs.monsters.push({ id: gs._nextId++, kind: 'death', x: gs.hero.x + 4, y: gs.hero.y, hp: 24, atkT: 0, castT: 0, path: [], repathT: 0, drainT: 0 }); return 'DEATH WALKS' } },
                ],
            })
        }

        netJoinRef.current = (code) => net.lobby && net.lobby.join(code)
        if (net.role === 'host') net.lobby.open()
        if (net.role === 'guest' && net.code) net.lobby.join(net.code)
        last = performance.now()
        raf = requestAnimationFrame(frame)
        return () => {
            cancelAnimationFrame(raf)
            unexposeFeedbackState()
            netVoiceEnd() // #1247: never leave the mic hot after unmount
            if (voiceCtl.listen) { voiceCtl.listen.stop(); voiceCtl.listen = null } // #1249: same law for the speech mic
            if (net.room) { try { net.room.clearRetry(); net.room.reset() } catch { /* gone */ } }
            if (canvas.parentNode === wrap) wrap.removeChild(canvas)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('virtualcontrols', onPad)
            window.removeEventListener('retrogames:pads', onPads)
            endRun() // #1711: an unmount mid-run ends the take (no-op when idle)
            unexposeGame() // #1711: safe every build — clears the armed capture outside DEV too
            if (import.meta.env.DEV) { unmountDbg(); delete window.__gauntletTest }
        }
    }, [setMode])

    useEffect(() => { pausedRef.current = paused }, [paused])

    const entry = GAMES.find((g) => g.label === 'GAUNTLET')
    const netPhase = netUi.phase
    const bespoke = (text, col = '#8fa3d8', size = 'text-[11px]') => (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[rgba(5,5,12,0.88)] font-mono tracking-widest" style={{ color: col }}>
            <div className={size}>{text}</div>
        </div>
    )
    const netOverlay = netPhase === 'idle' || netPhase === 'play' ? null :
        netPhase === 'gone' ? bespoke('FRIEND LEFT — RELOAD TO ROOM AGAIN', '#ff5d5d') :
            netPhase === 'over' ? bespoke('RELOAD TO PLAY ONLINE AGAIN') :
                netPhase === 'desync' ? bespoke(`NET DESYNC ${String(netUi.info || '').toUpperCase()} — SIMS DIVERGED`, '#ff5d5d', 'text-[13px]') :
                    <Lobby
                        state={netUi}
                        title="QUEST"
                        names={['HOST', 'FRIEND']}
                        waitHint="WAITING FOR THE HOST TO PICK A HERO…"
                        startHint="PICK A HERO — SPACE SENDS THE PARTY"
                        onEntry={(c) => netJoinRef.current && netJoinRef.current(c)}
                        accent={{
                            text: 'text-[#8fa3d8]',
                            dim: 'text-[#8fa3d8]',
                            live: 'border-[#3d4a6b] text-[#e9f7ff]',
                            warn: '#ffd23f',
                            bad: '#ff5d5d',
                            btn: 'border-[#ffd23f] text-[#ffd23f]',
                            codeGlow: { color: '#ffd23f' },
                            qr: '#1b2540',
                            qrFrame: '#8fa3d8',
                        }}
                    />

    return (
        <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#05050c] select-none">
            <div className="relative w-full max-w-[720px] aspect-[320/240]">
                <div ref={stageRef} className="absolute inset-0 shadow-[0_0_40px_rgba(224,58,58,0.25)]" />
                {netOverlay}
            </div>
            <div className="flex gap-6 mt-2 text-[11px] font-mono tracking-widest text-[#8fa3d8]">
                <span>SCORE <span ref={setHud('score')} className="text-[#ffd23f]">000000</span></span>
                <span>MAZE <span ref={setHud('level')} className="text-[#e9f7ff]">1/10</span></span>
                <span>LIVES <span ref={setHud('lives')} className="text-[#ff5d5d]">3</span></span>
                {netPhase === 'play' && (
                    <span>AGE <span ref={setHud('age')} className="text-[#e9f7ff]">--</span>
                        <span ref={setHud('stall')} className="text-[#ff5d5d]"></span>
                    </span>
                )}
            </div>
            <VirtualControls
                visible={screen === 'play' && !paused && (netPhase === 'idle' || netPhase === 'play')}
            />
            {/* #1257: the host's view of the friend's consent — green when the
                guest's mic stream is in, grey when they said no. Bottom-left,
                clear of the pad and the local mic badge. */}
            {netPhase === 'play' && netUi.voice && (
                <div
                    data-voice-guest={netUi.voice}
                    className="fixed z-[61] bottom-3 left-3 font-mono text-[10px] tracking-[0.25em] px-2 py-1 border rounded"
                    style={{ color: netUi.voice === 'rec' ? '#38e07b' : '#8b8b98', borderColor: 'rgba(255,255,255,0.3)', background: 'rgba(0,0,0,0.35)' }}
                >
                    voice: P2 {netUi.voice === 'rec' ? '✓' : '✗'}
                </div>
            )}
            {/* #1249: the voice seat's badge — listening, and the order it is
                under. Bottom-right, mirror of the guest-mic pill. #1287: the
                pill IS the toggle — phones have no V key, so tapping it turns
                voice co-op on (consent flow and all) or off. On touch devices
                the pill stands ready (dimmed, "MIC · TAP") even while off. */}
            {(voiceUi || touchUi) && (screen === 'play' || screen === 'select') && !paused && (
                <button
                    type="button"
                    data-voice-coop={voiceUi ? 'on' : 'off'}
                    {...(voiceUi ? { 'data-voice-order': voiceUi.label } : {})}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); voiceToggleRef.current?.() }}
                    className="fixed z-[62] bottom-3 right-3 font-mono text-[10px] tracking-[0.25em] px-2 py-1 border rounded"
                    style={voiceUi
                        ? { color: '#ffd23f', borderColor: 'rgba(255,210,63,0.55)', background: 'rgba(0,0,0,0.35)', cursor: 'pointer' }
                        : { color: '#8b8b98', borderColor: 'rgba(255,255,255,0.3)', background: 'rgba(0,0,0,0.35)', cursor: 'pointer' }}
                >
                    {voiceUi ? `MIC ON · ${voiceUi.label}` : 'MIC · TAP'}
                </button>
            )}
            {/* #1287: one-time phrase card the moment the mic is YES'd — the
                calls in the exact words, so a player who never reads the
                manual still knows what to shout. Tap to dismiss. */}
            {voiceHints && (
                <div
                    data-voice-hints="on"
                    className="fixed inset-0 z-[70] flex items-center justify-center"
                    style={{ background: 'rgba(6,4,16,0.86)', fontFamily: '"Press Start 2P", monospace', color: '#e8e0ff', textAlign: 'center' }}
                    onClick={() => setVoiceHints(false)}
                >
                    <div style={{ maxWidth: 430, padding: '24px 22px', border: '3px solid #ffd23f', background: '#141021', borderRadius: 8, lineHeight: 2 }}>
                        <div style={{ fontSize: 13, color: '#ffd23f', marginBottom: 12 }}>SPEAK TO YOUR PARTNER</div>
                        {[
                            ['TAKE THE UPPER RIGHT', 'scout that corner'],
                            ['GRAB THE KEY', 'fetch the key'],
                            ['ATTACK THAT GUY', 'chase down a beast'],
                            ['FOLLOW ME', 'rejoin your side'],
                            ['HOLD HERE', 'guard and swing'],
                        ].map(([call, what]) => (
                            <div key={call} style={{ fontSize: 9, marginBottom: 6 }}>
                                <span style={{ color: '#5dff8f' }}>“{call}”</span>
                                <span style={{ color: '#8fa3d8' }}> — {what}</span>
                            </div>
                        ))}
                        <div style={{ fontSize: 8, color: '#8fa3d8', marginTop: 10 }}>V or tap the MIC pill to switch it on and off</div>
                        <button
                            type="button"
                            data-voice-hints-ok
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setVoiceHints(false) }}
                            style={{ marginTop: 14, fontFamily: 'inherit', fontSize: 10, padding: '10px 16px', background: '#ffd23f', color: '#141021', border: 0, borderRadius: 4, cursor: 'pointer' }}
                        >
                            GOT IT
                        </button>
                    </div>
                </div>
            )}
            {paused && <PauseOverlay game={entry} onResume={() => setPaused(false)} />}
            {/* #1637 WATCH — the proven maze brain walks the hero; any seat-1 input takes over. */}
            {screen === 'play' && watching && (
                <WatchToast className="z-50" />
            )}
            {screen === 'play' && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} /> {/* online play keeps the wire in charge — the Y press no-ops there */}
                </div>
            )}
        </div>
    )
}

export default GauntletGame
