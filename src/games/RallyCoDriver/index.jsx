// RALLY CO-DRIVER (#1251) — an original 2P night rally: the road hides itself
// behind crests, and the co-driver's pace notes are the only thing that tells
// you what is over the top. The sim (sim.js/stage.js/calls.js) is pure and
// node-audited (rallycheck); this file is the shell: the loop, the night
// render, the three co-driver sources (CPU / note keys / voice), the HUD.
//
// Seating (#494): seat 1 = the driver (arrows + A), seat 2 = the co-driver —
// CPU by default, the QWE/ASD/Z note keys on desktop, or V for spoken notes
// (#1247 consent + #1249-style speechListen). Lobby seats are stage 2.

import { useCallback, useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import Lobby from '../../components/Lobby'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { exposeGame, unexposeGame, contractHoldsLoop, isRecording, recordLiveTick, exposeFeedbackState, unexposeFeedbackState, seedFromQuery, armLiveCapture } from '../../utils/gameContract'
import { initAutoRecord, askConsent, beginRun, endRun, startBusy, setStartBusy } from '../../utils/autoRecord'
import { askVoiceConsent, acquireListenBadge, startLevelMeter } from '../../utils/voiceCapture'
import { startSpeechListen, speechSupported } from '../../utils/speechListen'
import { createLobby, lobbyRole, relayFromQuery } from '../../utils/lobby.js'
import { makeTransport } from '../../utils/linkPeers.js'
import {
    createSim, tickSim, state, stateHash, cpuDriverPad, cpuCoDriverPad,
    stageAt, distAhead, slopeAt, gearOf, mulberry32, postsFor, groundFor,
    ROAD_HALF, SHOULDER, FOG_RANGE, VMAX, STAGE_L,
    WEATHERS, WEATHER_ORDER, CURATED,
} from './sim.js'
import { parseCoCall, applyCallEvent, callLabel } from './calls.js'
import { playWatchStart, playWatchStop, watchSfxLog, WATCH_KEY, NO_GUIDE } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import {
    createRallySync, cpuSeatPad, snapshotGame, restoreGame, packSnap,
    DROP_GRACE, SEATS,
} from './net.js'
import { senseRally } from './sensors/pacecard.js'
import { createPaceBrain, modelSeatPad } from './agent/pacebrain.js'

const SIM_MS = 1000 / 60
const W = 480
const H = 270
const SC = 1.1            // world units -> px
const CY = H * 0.62       // the car's screen row
const KM_PER_UNIT = 0.15 * 3.6 * 60 // v (units/tick) -> km/h at 60 Hz

// #4083 night depth — the void is a graded dusk, not a flat fill, and the
// roadside scenery catches the headlights within reach. All screen-space
// presentation; sim.js is never touched here.
const NIGHT_SKY = ['#04060c', '#070d18', '#101c33'] // zenith -> horizon: dusk stacks dark-over-lit (#7412)
const HORIZON_GLOW = 'rgba(96,118,158,0.26)' // dusk band sitting ON the horizon seam (#7412)
const STAR_MIN_A = 0.3 // low-contrast screens must still read the stars
const LIT_TREE = '#33425e' // moon/headlight rim on the road-facing flank (#9937: lifted with the canopy so the rim still reads)
// night-pine tones (#4737 art pass) — one flat pine cutout repeated 130× read
// as wallpaper; the forest varies tree-to-tree inside the same night key.
// Moonlit-slate night key (#9937 art pass): the old blue-blacks sat within a
// few luminance levels of the olive ground plane, so the look page's shoulder
// pines never read — a silhouette only separates if it differs in HUE too.
const PINE_TONES = ['#223047', '#283650', '#1e2a3e', '#2b3952']
// Moon-rim (#10902): the tones above still sat inside a few luminance levels
// of the olive ground once the headlights fell short (HEADLIGHT_RANGE=110), so
// the look page's "night of pines hugging the road edges" read only as two
// lit triangles in an empty field. The moon is ambient and static — the only
// light that MOVES stays the headlights — so a fixed cool sliver on each
// canopy tier's moon-side edge lets the forest silhouette itself without
// brightening the night key: rim stays under LIT_TREE, the road still owns
// the frame's light.
const MOON_RIM = 'rgba(148,170,208,0.38)'
const LIT_ROCK = '#202938'
const SPEC_CHEVRON = 'rgba(255,244,214,0.85)' // reflective tip on the corner boards
const POST_CORE = 'rgba(255,255,255,0.85)' // hot core in a lit reflector post
const POST_POLE = '#333c4e' // the stake under a reflector head (#13303 gap 4): cool slate,
// darker than the lit flank but off the olive ground hue, so a post reads as
// hardware standing on the shoulder instead of a floating square
const HEADLIGHT_RANGE = 110 // world units the cones genuinely reach
const TAIL_FADE_NEAR = 14   // the ribbon stays solid this far behind the car…
const TAIL_FADE_FAR = 80    // …and dissolves into the ground by its tail (#6713)
const headLit = (d) => (d <= 0 ? 1 : Math.max(0, 1 - d / HEADLIGHT_RANGE))

const G = GAMES.find((g) => g.label === 'RALLY CO-DRIVER')

const ATTRACT_MSGS = [
    'NIGHT. FOG. BLIND CRESTS.',
    'THE CO-DRIVER SEES WHAT YOU CANNOT',
    'EVERY CORNER IS CALLED BEFORE THE HILL',
    'LISTEN FOR “LEFT 2, THEN RIGHT 3”',
    'C: CO-DRIVER KEYS · V: SPEAK THE NOTES',
]

// desktop 2P: the co-driver's note keys. QWE = LEFT 1/2/3, ASD = RIGHT 1/2/3,
// Z = STRAIGHT. A note is a moment (a tap), not a hold.
const CO_KEYS = {
    KeyQ: { dir: -1, sev: 1 }, KeyW: { dir: -1, sev: 2 }, KeyE: { dir: -1, sev: 3 },
    KeyA: { dir: 1, sev: 1 }, KeyS: { dir: 1, sev: 2 }, KeyD: { dir: 1, sev: 3 },
    KeyZ: { dir: 0, sev: 1 },
}

function fmtTime(ms) {
    const m = Math.floor(ms / 60000)
    const s = Math.floor(ms / 1000) % 60
    const c = Math.floor(ms / 10) % 100
    return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`
}

// world -> screen for a stage-following camera (north-up; the ribbon meanders)
function worldToScreen(ctx2, cx, cy, wx, wy) {
    return [ (wx - cx) * SC + W / 2, (wy - cy) * SC + CY ]
}

// Deterministic grain hash (0..1) for road speckle: pinned to road distance
// so the grain scrolls with the world and never shimmers (ART.md bar 3).
function grainHash(s, k) {
    let h = (Math.round(s) * 374761393 + k * 668265263) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export default function RallyCoDriver() {
    const wrapRef = useRef(null)
    const canvasRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [watching, setWatching] = useState(false) // #1637 WATCH (watchSeat is the sim-side truth)
    // #1663 honesty: Y on the wire declines with the shared amber chip, not silence.
    const [noGuide, setNoGuide] = useState(false)
    const pausedRef = useRef(false) // shared by the loop (sim gate) and PauseOverlay resume
    const [voiceUi, setVoiceUi] = useState(null) // { on, said, ok, label }
    const [netUi, setNetUi] = useState(null) // #1448 lobby state for the shared Lobby overlay
    const [pillBox, setPillBox] = useState(null) // { left, width, bottom } (px) of the attract WATCH pill in the shell
    const netEntryRef = useRef(null) // guest code entry -> lobby.join (set in the effect)
    const wrapTapRef = useRef(null) // host tap-to-start over the lobby (set in the effect)

    useEffect(() => {
        const wrap = wrapRef.current
        if (!wrap) return undefined
        const LITE = new URLSearchParams(location.search).has('lite')
        const canvas = document.createElement('canvas')
        canvas.width = W
        canvas.height = H
        canvas.className = 'block'
        // #11980 round 3 (scout bullet 4): the width carries the TidyBot/
        // GravelYard --shell-h cap, so a short landscape shell letterboxes
        // the 480x270 stage instead of cover-cropping it — at 844x390 the
        // whole frame is visible, the right-column HUD cluster clears the
        // PAUSE/PADS/WATCH chrome column, and the speed line stays on screen.
        // Portrait and desktop keep their widths (the cap never bites).
        canvas.style.width = 'min(100%, calc((var(--shell-h) - 80px) * 480 / 270))'
        canvas.style.aspectRatio = `${W}/${H}`
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        canvasRef.current = canvas
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        const screenRef = { cur: 'attract' }
        const setScreenBoth = (s) => { screenRef.cur = s; setScreen(s) }

        let seedRef = { cur: 1 }
        // Stage variety (#1407): the player picks a curated stage (seed) and a
        // weather preset from the attract (R cycles the stage, T the weather).
        // A shared URL can land on a named stage in the rain: ?stage=PINE&wx=rain
        const qs = new URLSearchParams(location.search)
        let wxIdx = WEATHER_ORDER.indexOf(qs.get('wx'))
        if (wxIdx < 0) wxIdx = 0
        let stageIdx = CURATED.findIndex((c) => c.name.toLowerCase() === String(qs.get('stage') || '').toLowerCase())
        if (stageIdx < 0) stageIdx = 0
        const selectedWeather = () => WEATHER_ORDER[wxIdx]
        const selectedSeed = () => CURATED[stageIdx].seed
        const play = { g: createSim(selectedSeed(), 2, selectedWeather()) }
        const attract = { g: createSim(selectedSeed(), 2, selectedWeather()) }
        const best = { t: null }
        const hintUntil = { t: 0 }
        const overAt = { t: 0 } // over-screen re-kick debounce (net mode)

        // ---- juice state (shell-side: lights, banners, gravel, feel) --------
        const cd = { t: 0 } // 3-2-1-GO in sim ticks (4 s); reset()/contract skip it
        const banner = { until: 0, main: '', sub: '' } // lap-line banner + split
        const spray = [] // gravel particles, screen space { x, y, vx, vy, life }
        const rainDrops = [] // rain streaks, screen space (the rain preset, #1407)
        const fxRng = mulberry32(0xb10cf1e5) // screen fx only — never the sim's rng
        let crestArmed = true

        // driver input: held keys (keyboard + VirtualControls dispatch the
        // same keydown events, so phones and keys share one path)
        const keys = { up: false, down: false, left: false, right: false, a: false }

        const voice = { on: false, listen: null, badge: null, vu: null }
        const pushVoice = () => setVoiceUi(voice.on ? { on: true, said: voice.said, ok: voice.ok, label: voice.label } : null)

        const startRace = () => {
            // #1473: honor ?seed=N at the offline human-start (keys and taps all
            // land here — every online path starts via onlineStart/startNetMatch),
            // so a filed report replays this exact stage + weather. The lobby
            // seed keeps authority online (Outpost precedent); seedRef.cur is
            // what the feedback report carries, in both modes.
            const pin = seedFromQuery()
            seedRef.cur = pin != null ? (pin >>> 0) || 1 : selectedSeed()
            play.g = createSim(seedRef.cur, 2, selectedWeather())
            play.g.co.kind = 'cpu'
            watchSeat.on = false; setWatching(false) // #1637 a new stage starts in your hands
            voice.said = ''; voice.ok = false; voice.label = ''
            pushVoice()
            hintUntil.t = play.g.tick + 420
            cd.t = 240 // the lights hold the car: 3 — 2 — 1 — GO
            spray.length = 0
            banner.until = 0
            crestArmed = true
            setScreenBoth('play')
        }

        // model seat (#1427): ?seat=model hands seat 1 to the docs/AI.md spine
        // (pace-card sensor → pace brain → pad keys) instead of fingers — the
        // seam nightly/RL soak beyond cpuDriverPad. The sim owns the clock;
        // the brain only answers for the pad each tick.
        const modelSeat = { on: qs.get('seat') === 'model', brain: null }
        // #1637 WATCH: Y seats the pace brain in seat 1 — the same spine rallycheck
        // finishes two laps with on five seeds — and the co seat stays the proven
        // cpuCoDriverPad. The driver's own fingers hand the wheel back immediately.
        // Offline only: online, the wire owns both seats (C/V precedent).
        const watchSeat = { on: false }
        let ngTimer = null // #1663 net-decline chip lifetime
        const setWatch = (v) => { watchSeat.on = v; setWatching(v) }
        const watchOff = () => { if (watchSeat.on) { setWatch(false); playWatchStop() } }
        const modelPad = (g) => {
            if (!modelSeat.brain || modelSeat.brain.gs !== g) {
                modelSeat.brain = Object.assign(createPaceBrain(g), { gs: g })
            }
            return modelSeatPad(g, modelSeat.brain)
        }

        const driverPad = () => (modelSeat.on || watchSeat.on ? modelPad(play.g) : {
            up: keys.up, down: keys.down, left: keys.left, right: keys.right, a: keys.a,
        })

        const coPad = (g) => (g.co.kind === 'cpu' ? cpuCoDriverPad(g) : {})

        // ---- voice (V) — spoken notes into the cpu co-driver seat -----------
        const voiceStop = () => {
            voice.on = false
            if (voice.listen) { voice.listen.stop(); voice.listen = null }
            if (voice.badge) { voice.badge(); voice.badge = null } // #1263 parity: the LISTEN dot leaves with the mic
            if (voice.vu) { voice.vu.stop(); voice.vu = null } // #1448: the live meter leaves with the mic
            pushVoice()
        }
        const voiceOn = async () => {
            if (screenRef.cur !== 'play') return
            if (play.g.co.kind === 'human') { say('THE KEYS HOLD SEAT 2 — PRESS C') }
            if (voice.on) { voiceStop(); return }
            if (!speechSupported()) { say('NO SPEECH ENGINE ON THIS DEVICE') }
            const consent = await askVoiceConsent()
            if (!consent.consent) { say('NO MIC, NO NOTES'); return }
            voice.on = true
            voice.label = 'LISTENING'
            voice.badge = acquireListenBadge() // #1263 parity: mic-live must be visible
            // #1448: mid-race proof the mic hears you. speechListen exposes no
            // stream of its own, so open one alongside recognition (Chrome
            // shares the mic) and drive the shared #vc-vu bar. Level only —
            // nothing is recorded here; the badge stays LISTEN, not REC.
            // Gated on the engine: no recognizer = no notes = no reason to
            // hold a second mic open.
            if (speechSupported()) voice.vu = startLevelMeter()
            voice.listen = startSpeechListen({
                onPhrase: (p) => {
                    if (screenRef.cur !== 'play') return
                    const call = parseCoCall(p)
                    voice.said = p.length > 22 ? `${p.slice(0, 22)}…` : p
                    voice.ok = !!call
                    voice.label = call ? callLabel(call) : 'NO NOTE'
                    if (call) {
                        // online guest: the note rides the co pad stream (both
                        // boxes register the call through the same sim edge);
                        // local/solo: inject it straight into this box's sim
                        if (net.active && net.role === 'guest') coNotePad(call)
                        else applyCallEvent(play.g, call, 'voice')
                        if (call.crest) {
                            // caution: a low double beat — warning, not a corner ping
                            audioController.playTone(330, 0.07, 'square', 0.05)
                            audioController.playTone(262, 0.09, 'square', 0.05, 0.09)
                        } else {
                            audioController.playTone(880, 0.06, 'square', 0.05)
                            audioController.playTone(1318, 0.08, 'square', 0.04, 0.06)
                        }
                    } else audioController.playTone(233, 0.1, 'sawtooth', 0.04)
                    pushVoice()
                },
                onError: () => { /* the badge already tells the truth */ },
            })
            pushVoice()
        }

        // a short centered line, one at a time (ART rule)
        let sayUntil = 0
        let sayText = ''
        const say = (t) => { sayText = t; sayUntil = performance.now() + 1800 }

        // ---- online (#1448): the 2-seat lockstep over the shared lobby -------
        // ?net=host / ?net=join&room=CODE / ?relay=wss://host. Host = the
        // driver (seat 0), guest = the co-driver (seat 1); both boxes run the
        // SAME sim from the 'go' seed + weather and sample each other's pads
        // D ticks ahead (the sampling law, #531). The protocol is pure and
        // node-proven end to end: ./net.js + scripts/rallylinkcheck.mjs.
        const nq = new URLSearchParams(location.search)
        const netRole = lobbyRole(location.search)
        const net = {
            active: !!netRole, role: netRole, state: null, room: null, lobby: null,
            roomGiven: !!nq.get('room'), desyncFrozen: false,
        }
        const sync = createRallySync({
            mySeat: netRole === 'host' ? 0 : 1,
            watchSeats: netRole === 'host' ? [1] : [0],
            send: (t, p) => { if (net.room) net.room.send(t, p) },
        })
        // the guest's co notes as a pad stream: a note is a TAP — one sample
        // tick high, exactly like the CPU co ('one tick high, next tick low';
        // the coCallFromPad edge IS the call). Taps queue until the next
        // sample tick consumes them (~180 ms after the finger lifts).
        const coQueue = []
        const netMod = { a: false, b: false } // guest touch severity modifiers
        const coNotePad = (call) => {
            const p = {}
            if (call.dir < 0) p.left = true
            else if (call.dir > 0) p.right = true
            else p.up = true
            if (call.sev >= 3) p.b = true
            else if (call.sev === 2) p.a = true
            if (coQueue.length >= 8) coQueue.shift()
            coQueue.push(p)
        }
        const coQueueRead = () => (coQueue.length ? coQueue.shift() : {})
        let netMiss = 0
        const pushNetUi = () => setNetUi(net.active && net.state ? { ...net.state } : null)
        const hostSnap = () => {
            if (!net.room || screenRef.cur !== 'play') return
            // the authority's truth, chunked <=380 chars (the relay's 512B budget)
            for (const c of packSnap(JSON.stringify(snapshotGame(play.g)), play.g.tick)) net.room.send('res', c)
        }
        const netDesync = () => {
            if (screenRef.cur !== 'play') return
            if (net.role === 'host') hostSnap()
            else { net.desyncFrozen = true; net.room.send('res', { e: 'req' }) }
            say('LINK DESYNC — RESYNCING')
        }
        const startNetMatch = (m) => {
            const seed = (m.seed >>> 0) || 1
            const wx = WEATHER_ORDER.indexOf(m.wx) >= 0 ? m.wx : WEATHER_ORDER[0]
            seedRef.cur = seed
            play.g = createSim(seed, 2, wx)
            play.g.co.kind = 'cpu' // the wire (or the CPU after a walkaway) feeds the co pad
            voice.said = ''; voice.ok = false; voice.label = ''
            pushVoice()
            hintUntil.t = play.g.tick + (netRole === 'guest' ? 2400 : 420)
            cd.t = 0 // no light-hold online: the ready gate IS the sync buffer
            spray.length = 0
            banner.until = 0
            crestArmed = true
            offWas = false
            offCall.t = -999
            overAt.t = 0
            coQueue.length = 0
            netMod.a = false
            netMod.b = false
            netMiss = 0
            net.desyncFrozen = false
            const mySeat = netRole === 'host' ? 0 : 1
            const humans = (net.room && net.room.slots) ? net.room.slots.slice() : [mySeat]
            sync.watchSeats = humans.filter((s) => s !== mySeat).sort((a, b) => a - b)
            sync.reset(0)
            setScreenBoth('play')
        }
        const onlineStart = () => {
            if (!net.lobby || netRole !== 'host' || !net.room) return
            if (net.room.phase !== 'waiting') net.room.setPhase('waiting') // re-kick after the previous stage
            net.lobby.start({ seed: selectedSeed(), wx: selectedWeather() })
        }
        if (net.active) {
            net.lobby = createLobby({
                slug: 'rally-co-driver',
                cap: 2,
                relay: relayFromQuery(location.search),
                makeTransport,
                shareRelay: !!nq.get('relay'),
                onState: (st) => {
                    net.state = st
                    // a bare ?net=join with no code gets the shared entry card
                    if (netRole === 'guest' && !net.roomGiven && st.phase === 'idle' && !st.code) st.phase = 'entry'
                    pushNetUi()
                },
                onStart: (m) => startNetMatch(m),
                onJoin: () => pushNetUi(),
                onLeave: () => {
                    pushNetUi()
                    // the peer is gone: a pending resync could wait forever —
                    // drive on; the seat demotes through the stall law below
                    net.desyncFrozen = false
                },
                on: {
                    pad: (mm) => sync.gotPad(mm),
                    hs: (mm) => { const d = sync.gotHash(mm.k | 0, mm.h >>> 0); if (d) netDesync() },
                    res: (mm) => {
                        if (mm.e === 'req') { if (netRole === 'host') hostSnap() }
                        else if (mm.e === 'snp') {
                            const got = sync.snapInbox.push(mm)
                            if (got && netRole === 'guest' && net.desyncFrozen) {
                                // restore at the host's tick; the pad streams are
                                // PRESERVED (the sampling law) — no sync.reset
                                play.g = restoreGame(got.snap)
                                net.desyncFrozen = false
                            }
                        }
                    },
                },
            })
            net.room = net.lobby.room
            netEntryRef.current = (code) => { net.lobby.join(code) }
            wrapTapRef.current = (e) => {
                if (netRole !== 'host' || screenRef.cur === 'play' || screenRef.cur === 'over') return
                const t = e.target
                if (t && (t.tagName === 'INPUT' || t.tagName === 'BUTTON' || (t.closest && t.closest('[role="button"]')))) return
                onlineStart()
            }
            if (netRole === 'host') net.lobby.open()
            else net.lobby.join(nq.get('room'))
            pushNetUi()
        }

        const onKey = (e, down) => {
            if (down && e.repeat) return
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault()
            if (code === 'Question' || code === 'Escape' || code === 'Backquote') {
                if (down && screenRef.cur !== 'attract') {
                    pausedRef.current = !pausedRef.current
                    setPaused(pausedRef.current)
                    if (pausedRef.current) voiceStop()
                }
                return
            }
            if (pausedRef.current) return
            if (screenRef.cur === 'attract') {
                if (down) {
                    if (net.active) {
                        // the lobby owns the attract: the host curates (R the
                        // stage, T the weather) and kicks (Space/Enter); the
                        // guest just waits for the 'go'
                        if (net.role === 'host') {
                            if (code === 'KeyR') { stageIdx = (stageIdx + 1) % CURATED.length; attract.g = createSim(selectedSeed(), 2, selectedWeather()); return }
                            if (code === 'KeyT') { wxIdx = (wxIdx + 1) % WEATHER_ORDER.length; attract.g = createSim(selectedSeed(), 2, selectedWeather()); return }
                            if (code === 'Space' || code === 'Enter') onlineStart()
                        }
                        return
                    }
                    // R cycles the curated stage, T the weather preset; any other
                    // key starts the race on the current selection
                    if (code === 'KeyR') { stageIdx = (stageIdx + 1) % CURATED.length; attract.g = createSim(selectedSeed(), 2, selectedWeather()); return }
                    if (code === 'KeyT') { wxIdx = (wxIdx + 1) % WEATHER_ORDER.length; attract.g = createSim(selectedSeed(), 2, selectedWeather()); return }
                    humanStart()
                }
                return
            }
            if (screenRef.cur === 'over') {
                if (net.active) {
                    // the host (re-)kicks the room; the guest's over screen waits
                    // for it — one shared stage, chosen by the driver
                    if (down && (code === 'Space' || code === 'Enter') && net.role === 'host'
                        && overAt.t > 0 && performance.now() - overAt.t > 500) onlineStart()
                    if (down && code === 'KeyB' && net.role === 'host') {
                        setScreenBoth('attract'); attract.g = createSim(selectedSeed(), 2, selectedWeather()); return
                    }
                    return
                }
                if (down && (code === 'Space' || code === 'Enter')) { humanStart(); return }
                if (down && code === 'KeyB') { setScreenBoth('attract'); attract.g = createSim(selectedSeed(), 2, selectedWeather()); voiceStop(); return }
                return
            }
            // play
            if (code === 'KeyC' && down) {
                if (net.active) return // online: the co seat is the wire, not a toggle
                if (voice.on) voiceStop()
                play.g.co.kind = play.g.co.kind === 'cpu' ? 'human' : 'cpu'
                say(play.g.co.kind === 'human' ? 'SEAT 2: QWE LEFT · ASD RIGHT · Z STRAIGHT' : 'SEAT 2: CO-D CPU')
                return
            }
            if (code === 'KeyV' && down) {
                if (net.active && net.role === 'host') return // the host's co seat is the guest
                voiceOn(); return
            }
            // #1637 WATCH: Y seats the pace brain in the driver's seat (offline play).
            if (code === WATCH_KEY && down) {
                if (net.active) { // the wire owns the seats — never a fake route online.
                    // #1663: decline out loud — the same amber chip family, ~1.5s, no sound.
                    setNoGuide(true)
                    clearTimeout(ngTimer)
                    ngTimer = setTimeout(() => setNoGuide(false), 1500)
                    return
                }
                if (watchSeat.on) watchOff()
                else if (screenRef.cur === 'play' && !play.g.done) { setWatch(true); playWatchStart() }
                return
            }
            if (watchSeat.on && down && !net.active) watchOff() // any other driving key takes the wheel
            // the driver's held keys are the host seat's (or the solo player's);
            // the guest's own fingers drive only the co notes below
            if (!net.active || net.role === 'host') {
                if (code === 'ArrowUp') keys.up = down
                if (code === 'ArrowDown') keys.down = down
                if (code === 'ArrowLeft') keys.left = down
                if (code === 'ArrowRight') keys.right = down
                if (code === 'Space') keys.a = down
            }
            // guest on a phone (VirtualControls): Arrow taps are notes —
            // dir from the tap, severity from the held modifier (A = 2,
            // B = 3). The same taps the desktop QWE/ASD/Z keys make,
            // arriving as the pad codes the pad emits instead.
            if (net.active && net.role === 'guest') {
                if (code === 'Space') netMod.a = down
                if (code === 'KeyB') netMod.b = down
                if (down && (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'ArrowUp')) {
                    const call = {
                        dir: code === 'ArrowLeft' ? -1 : code === 'ArrowRight' ? 1 : 0,
                        sev: netMod.b ? 3 : netMod.a ? 2 : 1,
                    }
                    coNotePad(call)
                    audioController.playTone(call.dir === 0 ? 520 : 620 + call.sev * 90, 0.05, 'square', 0.05)
                    return
                }
            }
            // a co note is a tap: online guest -> the pad stream over the wire;
            // local human co -> a direct call into this box's sim
            if (down && CO_KEYS[code]) {
                if (net.active && net.role === 'guest') {
                    const call = CO_KEYS[code]
                    coNotePad(call)
                    audioController.playTone(call.dir === 0 ? 520 : 620 + call.sev * 90, 0.05, 'square', 0.05)
                } else if (!net.active && play.g.co.kind === 'human') {
                    const call = CO_KEYS[code]
                    applyCallEvent(play.g, call, 'human')
                    audioController.playTone(call.dir === 0 ? 520 : 620 + call.sev * 90, 0.05, 'square', 0.05)
                }
            }
        }
        const kd = (e) => onKey(e, true)
        const ku = (e) => onKey(e, false)
        // #1711 S2: offline human start — consent goes up BEFORE the stage is
        // created so the recorder opens at seed-birth (the file replay-verifies
        // from tick 1). Online stages keep the wire's word and are not
        // auto-recorded in S2.
        const humanStart = () => {
            if (startBusy()) return
            setStartBusy(true)
            if (net.active) { startRace(); setStartBusy(false); return }
            askConsent()
                .then(() => {
                    startRace()
                    // honest seat labels at stop time (WATCH/M may own seat 1).
                    // #2058: opt out of autoStart's seat-0 human stamp — this
                    // game already labels seat 0 honestly (watch/model seats
                    // are NOT the thumb).
                    beginRun({ sources: () => [{ kind: watchSeat.on || modelSeat.on ? 'model' : 'human' }, { kind: play.g.co.kind }], humanSeats: false })
                })
                .finally(() => setStartBusy(false))
        }
        const tap = () => {
            if (pausedRef.current) return
            if (net.active) {
                if (net.role === 'host' && screenRef.cur !== 'play') onlineStart()
                return
            }
            if (screenRef.cur === 'attract') humanStart()
            else if (screenRef.cur === 'over') humanStart()
            else watchOff() // #1637: a touch on the stage hands the wheel back
        }
        window.addEventListener('keydown', kd)
        window.addEventListener('keyup', ku)
        canvas.addEventListener('pointerdown', tap)

        // ---- juice from sim events ------------------------------------------
        const juice = (g) => {
            for (const e of g.events) {
                if (e.kind === 'note') {
                    audioController.playTone(660, 0.05, 'square', 0.04)
                    audioController.playTone(990, 0.07, 'square', 0.03, 0.05)
                } else if (e.kind === 'noisecall') {
                    audioController.playTone(220, 0.1, 'sawtooth', 0.04)
                } else if (e.kind === 'lap') {
                    banner.main = e.laps >= g.LAPS ? 'FINAL PASS' : `LAP ${e.laps + 1}/${g.LAPS}`
                    banner.sub = e.split != null ? fmtTime(e.split) : ''
                    banner.until = g.tick + 200
                    audioController.playTone(523, 0.08, 'square', 0.06)
                    audioController.playTone(784, 0.1, 'square', 0.06, 0.09)
                } else if (e.kind === 'control') {
                    // time-control crossing (#1427): the S-split stamps on the card
                    banner.main = `S${g.controlMs.length}`
                    banner.sub = fmtTime(e.ms)
                    banner.until = g.tick + 150
                    audioController.playTone(880, 0.06, 'square', 0.05)
                    audioController.playTone(1174, 0.07, 'square', 0.04, 0.07)
                } else if (e.kind === 'finish') {
                    audioController.playTone(523, 0.09, 'square', 0.07)
                    audioController.playTone(659, 0.09, 'square', 0.07, 0.1)
                    audioController.playTone(784, 0.09, 'square', 0.07, 0.2)
                    audioController.playTone(1046, 0.16, 'square', 0.07, 0.3)
                }
            }
            g.events.length = 0
            // stepped-RPM engine: pitch snaps between gear ratios instead of
            // one continuous sweep (gearOf is pure — rallycheck pins it)
            if (g.tick % 5 === 0 && g.car.v > 0.4 && screenRef.cur === 'play') {
                const { gear, frac } = gearOf(g.car.v)
                audioController.playTone(34 + gear * 13 + frac * 26, 0.045, 'sawtooth', 0.012)
                if (frac > 0.92 && gear < 3) audioController.playTone(34 + (gear + 1) * 13 + 26, 0.02, 'square', 0.005)
            }
        }

        // ---- the loop (one driver, fixed timestep, contract can hold it) ----
        let raf = 0
        let last = performance.now()
        let acc = 0
        let offWas = false
        const offCall = { t: -999 } // co-driver call on the excursion edge (#11980)

        const simStep = () => {
            if (pausedRef.current) return
            if (screenRef.cur === 'attract') {
                const g = attract.g
                tickSim(g, [cpuDriverPad(g), cpuCoDriverPad(g)])
                if (g.done) {
                    // loop the selected stage + weather (the attract is a preview
                    // of exactly what the player will start)
                    attract.g = createSim(selectedSeed(), 2, selectedWeather())
                }
                return
            }
            if (screenRef.cur !== 'play') return
            const g = play.g
            // the lights: physics holds until GO (pause holds the lights too)
            if (cd.t > 0) {
                const t0 = cd.t
                cd.t--
                if (t0 > 180 && cd.t <= 180) audioController.playTone(330, 0.09, 'square', 0.06)
                if (t0 > 120 && cd.t <= 120) audioController.playTone(330, 0.09, 'square', 0.06)
                if (t0 > 60 && cd.t <= 60) audioController.playTone(880, 0.16, 'square', 0.07)
                return
            }
            // crest landing: the slope falls from climb to drop across a
            // 48-unit window (rallycheck pins that every seed has these)
            const slope = slopeAt(g.stage, g.car.s)
            const over = slopeAt(g.stage, g.car.s - 48) > 0.015 && slope < -0.015
            if (over && crestArmed && g.car.v > 1.5) {
                crestArmed = false
                audioController.playNoise(0.14, 0.04)
                audioController.playTone(52, 0.09, 'triangle', 0.05)
            }
            if (!over) crestArmed = true
            // tyre chatter near the grip limit (big slip angle at speed, on road)
            if (!g.car.off && g.car.v > 2.4 && Math.abs(g.car.align) > 0.5 && g.tick % 4 === 0) {
                audioController.playNoise(0.06, 0.016)
            }
            if (g.car.off && !offWas) {
                audioController.playNoise(0.12, 0.03)
                // the co-driver names the excursion (#11980): silent gravel
                // taught nobody — one call per 5 s window, never spammy
                if (g.tick - offCall.t > 300) { offCall.t = g.tick; say('OFF THE ROAD — BRING IT BACK') }
            }
            offWas = g.car.off
            // gravel rattle while off: the shoulder is not asphalt, and the
            // rattle is the sound of the speed bleeding away
            if (g.car.off && g.car.v > 0.6 && g.tick % 7 === 0) audioController.playNoise(0.05, 0.014)
            // rain: a soft near-continuous hiss under the engine (preset #1407)
            if (g.weather === 'rain' && g.tick % 18 === 0) audioController.playNoise(0.15, 0.016)
            if (net.active) {
                // THE TICK CONTRACT (rallylinkcheck pins it box by box):
                // sample own seat D ahead -> ready gate -> assemble -> tick ->
                // hash-guard the boundary. Solo mode ticks the two local pads.
                if (net.desyncFrozen) return // hold for the host's truth
                const k = g.tick + 1
                sync.pumpTo(k + sync.delay, net.role === 'host' ? driverPad : coQueueRead)
                // CPU masks ONLY for seats no one watches: a watched seat must
                // present its real wire pad for k or the box stalls — stalling
                // (not guessing) is the protocol's law under lag.
                const cpuMasks = {}
                for (let seat = 0; seat < SEATS; seat++) {
                    if (sync.watchSeats.indexOf(seat) < 0) cpuMasks[seat] = cpuSeatPad(g, seat)
                }
                if (!sync.ready(k, cpuMasks)) {
                    // the walkaway law (#1416 gap 2): DROP_GRACE stalled ticks
                    // in a row => the missing seat is CPU, on EVERY box at the
                    // SAME tick (the relay FIFO'd its last batch before the
                    // roster change) — a lost link degrades to the solo demo
                    netMiss++
                    if (netMiss >= DROP_GRACE) {
                        const seat = sync.stats().stalledSeat
                        if (seat >= 0 && sync.demote(seat)) {
                            netMiss = 0
                            say(seat === 1 ? 'CO LOST — CPU CO TAKES OVER' : 'HOST LOST — CPU DRIVES ON')
                        }
                    }
                    return
                }
                netMiss = 0
                tickSim(g, sync.assemble(k, cpuMasks))
                sync.prune(g.tick)
                if (g.tick % sync.hashEvery === 0 && sync.hash(g.tick, stateHash(g))) netDesync()
            } else {
                const pads = [driverPad(), coPad(g)]
                tickSim(g, pads)
                // #527 funnel, #1711 S2: bank this rAF tick (only banks while a
                // recorder is open; the loop-lock keeps the contract step the
                // single writer when the harness drives)
                if (isRecording() && !contractHoldsLoop()) recordLiveTick(pads)
            }
            juice(g)
            // gravel spray: roost off the rear wheels while on the shoulder
            if (!LITE && g.car.off && g.car.v > 0.4 && spray.length < 90) {
                const ang = stageAt(g.stage, g.car.s).heading + g.car.align
                const bx = -Math.cos(ang), by = -Math.sin(ang) // travel-backwards
                for (let i = 0; i < 2; i++) {
                    const side = i === 0 ? -1 : 1
                    spray.push({
                        x: W / 2 + g.car.lat * SC + bx * 6 + Math.sin(ang) * side * 4,
                        y: CY + by * 6 - Math.cos(ang) * side * 4 + (fxRng() - 0.5) * 2,
                        vx: bx * (0.5 + fxRng() * 1.4) * g.car.v + (fxRng() - 0.5) * 0.6,
                        vy: by * (0.5 + fxRng() * 1.4) * g.car.v + (fxRng() - 0.5) * 0.6,
                        life: 12 + Math.floor(fxRng() * 14),
                    })
                }
            }
            if (g.done) {
                const t = state(g).score
                watchOff() // #1637 the stage is over — the next one starts in your hands
                if (best.t == null || t < best.t) best.t = t
                overAt.t = performance.now()
                setScreenBoth('over')
                voiceStop()
                endRun() // #1711: the take ends with the stage (no-op when idle)
            }
        }

        // ---- the night render -------------------------------------------------
        const roadPts = (g) => {
            // samples behind the car (always visible) and ahead to the fog cut
            const car = g.car
            const out = []
            const step = LITE ? 8 : 6
            for (let d = -80; d <= g.vis + 8; d += step) {
                const s = car.s + d
                const p = stageAt(g.stage, s)
                const nx = -Math.sin(p.heading), ny = Math.cos(p.heading) // right vector
                out.push({
                    d,
                    ux: nx, uy: ny, // outward unit normal — rough grain hangs off it
                    lx: p.x + nx * (ROAD_HALF + SHOULDER), ly: p.y + ny * (ROAD_HALF + SHOULDER),
                    rx: p.x - nx * (ROAD_HALF + SHOULDER), ry: p.y - ny * (ROAD_HALF + SHOULDER),
                    cx: p.x, cy: p.y,
                    cxL: p.x + nx * -ROAD_HALF, cyL: p.y + ny * -ROAD_HALF,
                    cxR: p.x + nx * ROAD_HALF, cyR: p.y + ny * ROAD_HALF,
                })
            }
            return out
        }

        // Seam fade (#10906 gap 2): the ground plane and the deco are culled
        // at the horizon seam, but the top-down road ribbon has no true ground
        // plane — its far samples projected up into the sky band, so the
        // ribbon crossed the seam while the pines stopped at it. The seam is
        // where the fog is cut, so world pixels dissolve into the horizon haze
        // over the few px below it instead of crossing: at or above the seam
        // nothing exists, the same honesty as the fog cut. The band spans ~2
        // road samples so the dissolve reads as a fade, not a step.
        const SEAM_FADE = 12
        const seamFade = (sy) => {
            const hor = H * 0.44 // the same seam drawWorld paints its horizon band on
            return sy >= hor + SEAM_FADE ? 1 : sy <= hor ? 0 : (sy - hor) / SEAM_FADE
        }
        const fogAlpha = (d, vis, sy) => {
            // solid near the car, gone at the fog cut — the road literally
            // stops existing where the hill or the fog eats it. Behind the car
            // the ribbon dissolves into the ground over the tail stretch
            // instead of ending on a hard cut edge (#6713 critique 1).
            // With sy, the seam fade rides on top of the fog curve.
            let a
            if (d < 0) a = d > -TAIL_FADE_NEAR ? 1 : Math.max(0, (d + TAIL_FADE_FAR) / (TAIL_FADE_FAR - TAIL_FADE_NEAR))
            else if (d >= vis) a = 0
            else if (d < vis * 0.65) a = 1
            else a = (vis - d) / (vis * 0.35)
            return sy == null ? a : a * seamFade(sy)
        }

        // one road segment between two adjacent samples: a quad between the
        // named edges of p and q, filled at the fog alphas of its two samples
        // (a0 at p, a1 at q). Per-sample quads (instead of chunked bands) so
        // the ribbon has no periodic seam: adjacent quads share their edge
        // exactly, so at full alpha they tile with no AA line, and in the
        // fade zone the residual edge contrast scales with the alpha and dies
        // with the fog (#7433 critique 1). When a0 and a1 differ the fill is
        // a linear gradient along the segment whose stops sit exactly on each
        // sample's fog alpha — adjacent quads then meet with the SAME tone at
        // their shared edge and the fade curve stays continuous. The old flat
        // midpoint alpha quantised that curve into per-sample steps (~9% of
        // alpha per segment through the tail fade, ~4% through the fog
        // fade), which read as a tile lattice stepping across the ribbon at
        // close range (#13303 gap 3 — #7433's seam cure completed).
        const rgbCache = new Map()
        const rgbaOf = (hex, a) => {
            let rgb = rgbCache.get(hex)
            if (!rgb) {
                rgb = `${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)}`
                rgbCache.set(hex, rgb)
            }
            return `rgba(${rgb},${a < 0 ? 0 : a > 1 ? 1 : a})`
        }
        const quad = (p, q, ka, kb, la, lb, fill, a0, a1) => {
            const [x0, y0] = worldToScreen(ctx, cam.x, cam.y, p[ka], p[kb])
            const [x1, y1] = worldToScreen(ctx, cam.x, cam.y, p[la], p[lb])
            const [x2, y2] = worldToScreen(ctx, cam.x, cam.y, q[la], q[lb])
            const [x3, y3] = worldToScreen(ctx, cam.x, cam.y, q[ka], q[kb])
            ctx.beginPath()
            ctx.moveTo(x0, y0)
            ctx.lineTo(x1, y1)
            ctx.lineTo(x2, y2)
            ctx.lineTo(x3, y3)
            ctx.closePath()
            // seam fade on the topmost edge (#10906 gap 2): a quad reaching
            // into the sky band dissolves into the haze instead of crossing
            const fade = seamFade(Math.min(y0, y1, y2, y3))
            if (Math.abs(a1 - a0) < 0.004) {
                // flat stretch (solid near the car, or past the cut): the
                // old path, byte-identical tone
                ctx.globalAlpha = a0 * fade
                ctx.fillStyle = fill
            } else {
                // gradient from the p edge midpoint to the q edge midpoint —
                // the fade runs ALONG the segment, across its whole width
                ctx.globalAlpha = fade
                ctx.fillStyle = ctx.createLinearGradient(
                    (x0 + x1) / 2, (y0 + y1) / 2, (x2 + x3) / 2, (y2 + y3) / 2)
                ctx.fillStyle.addColorStop(0, rgbaOf(fill, a0))
                ctx.fillStyle.addColorStop(1, rgbaOf(fill, a1))
            }
            ctx.fill()
        }

        let cam = { x: 0, y: 0 }

        // seeded roadside silhouettes (trees/rocks/bushes) — screen fx only,
        // built once per seed and cached; the sim's rng is never touched here
        const decoCache = new Map()
        const decoFor = (seed) => {
            let d = decoCache.get(seed)
            if (!d) {
                const rng = mulberry32((seed ^ 0x51dea7) | 0)
                d = []
                for (let i = 0; i < 130; i++) {
                    const r = rng()
                    d.push({
                        s: rng() * STAGE_L,
                        side: rng() < 0.5 ? -1 : 1,
                        kind: r < 0.45 ? 'tree' : r < 0.75 ? 'rock' : 'bush',
                        off: ROAD_HALF + SHOULDER + 5 + rng() * 24,
                        size: 0.6 + rng() * 0.9,
                    })
                }
                decoCache.set(seed, d)
            }
            return d
        }

        // The look page's signature is a night of pines hugging the road edges,
        // but the byte-frozen scatter above (#4737: its layout must never
        // change) puts less than one item on screen per frame — the camera
        // window is only about 436×245 world units while the scatter spans
        // 9000. This is the companion layer: pines only, shoulder-hugging,
        // seeded like the scatter, drawn through the same worldToScreen
        // projection + screen-space culling as the road (#9937). Layout only —
        // all drawing stays in the render loop.
        const pineCache = new Map()
        const shoulderPines = (seed) => {
            let d = pineCache.get(seed)
            if (!d) {
                const rng = mulberry32((seed ^ 0x9e4d5c) | 0)
                d = []
                for (let i = 0; i < 700; i++) {
                    d.push({
                        s: rng() * STAGE_L,
                        side: rng() < 0.5 ? -1 : 1,
                        kind: 'tree',
                        off: ROAD_HALF + SHOULDER + 1 + rng() * 9,
                        size: 0.6 + rng() * 0.9,
                        tone: rng(),
                    })
                }
                pineCache.set(seed, d)
            }
            return d
        }

        // #13303 gap 2: the shoulder pines above hug the road at ≤13px of
        // canopy — at play scale they read as a few confetti triangles, not
        // the look page's "night pines", and the field between them stays
        // void. This is the companion grove: a second seeded layer just
        // beyond the shoulder band with canopies 2-3x the height, so the
        // forest STANDS in frame. Layout only — all drawing stays in the
        // render loop, through the same projection + culling as the rest.
        const groveCache = new Map()
        const groveFor = (seed) => {
            let d = groveCache.get(seed)
            if (!d) {
                const rng = mulberry32((seed ^ 0x3c7f11) | 0)
                d = []
                for (let i = 0; i < 1200; i++) {
                    d.push({
                        s: rng() * STAGE_L,
                        side: rng() < 0.5 ? -1 : 1,
                        kind: 'tree',
                        off: ROAD_HALF + SHOULDER + 2 + rng() * 16,
                        size: 1.5 + rng() * 1.7,
                        tone: rng(),
                    })
                }
                groveCache.set(seed, d)
            }
            return d
        }

        // the horizon mass: seeded jagged silhouette peaks, stable per stage,
        // never the sim's rng. Atmosphere, not set-dressing.
        const ridgeCache = new Map()
        const ridgeFor = (seed) => {
            let r = ridgeCache.get(seed)
            if (!r) {
                const rng = mulberry32((seed ^ 0x77e19) | 0)
                r = []
                for (let i = 0; i < 13; i++) {
                    r.push({ x: (i / 12) * W + (rng() - 0.5) * 24, h: 8 + rng() * 22 })
                }
                ridgeCache.set(seed, r)
            }
            return r
        }

        // the sky over a stage: seeded, so the stars are the same stars all
        // stage (and every replay). Kept to the top band, where the glow reads
        // as a distant horizon; size and alpha give them a little hierarchy.
        const starsCache = new Map()
        const starsFor = (seed) => {
            let s = starsCache.get(seed)
            if (!s) {
                const rng = mulberry32((seed ^ 0xa17c5) | 0)
                s = []
                for (let i = 0; i < 30; i++) {
                    const big = rng()
                    s.push({
                        x: Math.floor(rng() * W),
                        y: Math.floor(2 + rng() * rng() * (H * 0.36)),
                        s: big > 0.88 ? 2 : 1,
                        a: STAR_MIN_A + rng() * 0.5,
                    })
                }
                starsCache.set(seed, s)
            }
            return s
        }

        // moon + cloud bands (#7412 critique 1): seeded like the stars, so every
        // replay sees the same night. The moon stays above the ridge's tallest
        // peak (ridge h <= 30, ridge top >= H*0.44 - 30).
        const moonCache = new Map()
        const moonFor = (seed) => {
            let m = moonCache.get(seed)
            if (!m) {
                const rng = mulberry32((seed ^ 0x3d2b1) | 0)
                const r = 5 + Math.floor(rng() * 3)
                const craters = []
                for (let i = 0; i < 3; i++) {
                    const a = rng() * Math.PI * 2
                    const d = rng() * (r - 2)
                    craters.push({ x: Math.round(Math.cos(a) * d), y: Math.round(Math.sin(a) * d) })
                }
                m = { x: Math.round(W * (0.16 + rng() * 0.68)), y: Math.round(H * (0.09 + rng() * 0.13)), r, craters }
                moonCache.set(seed, m)
            }
            return m
        }
        const cloudCache = new Map()
        const cloudsFor = (seed) => {
            let c = cloudCache.get(seed)
            if (!c) {
                const rng = mulberry32((seed ^ 0x5c10d) | 0)
                c = []
                for (let i = 0; i < 3; i++) {
                    c.push({
                        x: Math.floor(rng() * W),
                        y: Math.floor(H * (0.12 + rng() * 0.22)),
                        w: 50 + Math.floor(rng() * 90),
                        h: 2 + Math.floor(rng() * 3),
                        a: 0.10 + rng() * 0.08,
                        v: 0.015 + rng() * 0.03,
                    })
                }
                cloudCache.set(seed, c)
            }
            return c
        }

        const drawWorld = (g, brake = false) => {
            const car = g.car
            const p0 = stageAt(g.stage, car.s)
            const nx0 = -Math.sin(p0.heading), ny0 = Math.cos(p0.heading)
            cam = { x: p0.x + nx0 * car.lat, y: p0.y + ny0 * car.lat }

            // night sky (#7412 critique 1): dusk stacks dark-over-lit — the
            // zenith is the darkest stop and the light pools ON the horizon
            // seam, the way the classics stack a night sky. A seeded moon and
            // slow cloud bands give the void something to be a sky over; the
            // whole layer dims with the weather's fog so mist/rain swallow it.
            const skyL = Math.max(0.35, Math.min(1, (g.w && g.w.fog) || 1))
            const HOR = H * 0.44
            const gsky = ctx.createLinearGradient(0, 0, 0, HOR)
            gsky.addColorStop(0, NIGHT_SKY[0])
            gsky.addColorStop(0.55, NIGHT_SKY[1])
            gsky.addColorStop(1, NIGHT_SKY[2])
            ctx.fillStyle = gsky
            ctx.fillRect(0, 0, W, HOR + 1)
            // the dusk band sits on the seam, fading up into the gradient
            const glow = ctx.createLinearGradient(0, HOR - 40, 0, HOR)
            glow.addColorStop(0, 'rgba(96,118,158,0)')
            glow.addColorStop(1, HORIZON_GLOW)
            ctx.globalAlpha = skyL
            ctx.fillStyle = glow
            ctx.fillRect(0, HOR - 40, W, 40)
            // seeded stars with a slow twinkle on the sim clock
            for (const st of starsFor(g.seed)) {
                const tw = 0.72 + 0.28 * Math.sin(g.tick * 0.045 + st.x * 1.7)
                ctx.globalAlpha = st.a * tw * skyL
                ctx.fillStyle = '#cfd9ee'
                ctx.fillRect(st.x, st.y, st.s, st.s)
            }
            // cloud bands: thin seeded slabs drifting with the road, wrapping
            const clouds = cloudsFor(g.seed)
            for (const c of clouds) {
                const cx = ((c.x + g.tick * c.v) % (W + c.w)) - c.w
                ctx.globalAlpha = c.a * skyL
                ctx.fillStyle = '#1a2438'
                ctx.fillRect(cx, c.y, c.w, c.h)
            }
            // the moon: halo, disc, crater pixels — above every ridge peak
            const moon = moonFor(g.seed)
            const halo = ctx.createRadialGradient(moon.x, moon.y, 1, moon.x, moon.y, moon.r * 3.2)
            halo.addColorStop(0, 'rgba(208,218,238,0.30)')
            halo.addColorStop(1, 'rgba(208,218,238,0)')
            ctx.globalAlpha = skyL
            ctx.fillStyle = halo
            ctx.fillRect(moon.x - moon.r * 3.2, moon.y - moon.r * 3.2, moon.r * 6.4, moon.r * 6.4)
            ctx.fillStyle = '#c9d2e6'
            ctx.beginPath()
            ctx.arc(moon.x, moon.y, moon.r, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = 'rgba(120,132,158,0.55)'
            for (const cr of moon.craters) ctx.fillRect(moon.x + cr.x, moon.y + cr.y, 1, 1)
            ctx.globalAlpha = 1
            // far ridge along the horizon: a jagged dark mass against the lit
            // seam; stars draw behind the silhouette, never over it
            const ridge = ridgeFor(g.seed)
            ctx.globalAlpha = skyL * 0.92
            ctx.fillStyle = '#05080f'
            ctx.beginPath()
            ctx.moveTo(0, HOR)
            for (const p of ridge) ctx.lineTo(p.x, HOR - p.h)
            ctx.lineTo(W, HOR)
            ctx.closePath()
            ctx.fill()
            // a cool rim on the ridge edge, so the mass reads as land, not void
            ctx.globalAlpha = skyL * 0.55
            ctx.strokeStyle = 'rgba(148,168,200,0.6)'
            ctx.lineWidth = 1
            ctx.beginPath()
            for (let i = 0; i < ridge.length; i++) {
                const p = ridge[i]
                const ry = HOR - p.h
                if (i === 0) ctx.moveTo(0, ry)
                else ctx.lineTo(p.x, ry)
            }
            ctx.stroke()
            ctx.globalAlpha = 1

            // ground plane (#6713 critique 1): below the ridge the night needs
            // earth, not more sky — a graded dirt/rough tone in its own hue, so
            // ground/road/sky layer the way the classics stack them, plus a cool
            // haze at the seam so the horizon is a place, not a cut.
            const gnd = ctx.createLinearGradient(0, HOR, 0, H)
            gnd.addColorStop(0, '#151b12')
            gnd.addColorStop(0.45, '#0e120c')
            gnd.addColorStop(1, '#080a07')
            ctx.fillStyle = gnd
            ctx.fillRect(0, HOR, W, H - HOR)
            const haze = ctx.createLinearGradient(0, HOR, 0, HOR + 20)
            haze.addColorStop(0, 'rgba(96,118,158,0.12)')
            haze.addColorStop(1, 'rgba(96,118,158,0)')
            ctx.globalAlpha = skyL
            ctx.fillStyle = haze
            ctx.fillRect(0, HOR, W, 20)
            ctx.globalAlpha = 1

            const pts = roadPts(g)
            // fog cut: everything past it simply does not exist
            const vis = g.vis
            const visCut = LITE ? Math.ceil(vis / 8) * 8 : vis
            const visIdx = Math.max(1, Math.floor((visCut + 80) / (LITE ? 8 : 6)))

            // ground mottling (#8596 art pass): seeded dirt/scrub blotches on
            // the ground plane, world-pinned via groundFor (pure law in stage.js,
            // rallycheck-pinned), drawn UNDER the ribbon so the road always
            // occludes them. Same fog/tail fade as the verge grain.
            {
                const grounds = g._ground || (g._ground = groundFor(g.stage))
                ctx.save()
                for (const b of grounds) {
                    let d = b.s - car.s
                    d = ((d % STAGE_L) + STAGE_L + STAGE_L / 2) % STAGE_L - STAGE_L / 2
                    // #12358 art pass round 2: the ribbon's tail law (#6713) cut
                    // ground mottling at TAIL_FADE_NEAR, so the whole field
                    // behind the car was void and the seam left only ~10
                    // blotches ahead. The tail law governs the ROAD; the ground
                    // gets its own longer clock, dissolving by its own tail so
                    // the plane stays dark but never empty (look page).
                    const GROUND_TAIL = 90
                    if (d < -GROUND_TAIL || d >= vis) continue
                    let a = fogAlpha(d, vis)
                    if (d < 0) a *= Math.max(0, (d + GROUND_TAIL) / GROUND_TAIL)
                    if (a <= 0.05) continue
                    // world position: the road's centerline at distance d (the
                    // same outward normal the verge grain hangs off), pushed off
                    // laterally past the shoulder
                    const iD = Math.max(0, Math.min(pts.length - 1, Math.round((d + 80) / (LITE ? 8 : 6))))
                    const p0 = pts[iD]
                    if (!p0) continue
                    const wx = p0.cx + p0.ux * b.off * b.side, wy = p0.cy + p0.uy * b.off * b.side
                    const [sx, sy] = worldToScreen(ctx, cam.x, cam.y, wx, wy)
                    if (sx < -20 || sx > W + 20 || sy < HOR || sy > H + 4) continue
                    // #9937: the mottle law (#8596) was right, the key wasn't —
                    // scrub sat one level under the ground fill, so the plane
                    // read as void. Cool-green scrub / warm dirt separate in
                    // hue from the olive ground at a readable alpha.
                    // #12358 art pass: the probe (#12358) showed ~10 blotches
                    // per frame drawn at alpha 0.78 with hue deltas of 12-25 —
                    // on-screen but under the perception floor. Raise both the
                    // key and the alpha; the dusk law holds (no channel above
                    // 0x3b, the field stays near-black).
                    ctx.globalAlpha = a * (b.tone === 2 ? 0.5 : 0.95)
                    ctx.fillStyle = b.tone === 0 ? '#25311e' : b.tone === 1 ? '#3b3220' : '#070a0f'
                    ctx.fillStyle = b.tone === 0 ? '#1d2818' : b.tone === 1 ? '#2e2617' : '#070a0f'
                    ctx.beginPath()
                    ctx.ellipse(sx, sy, Math.max(1, b.w * SC), Math.max(1, b.h * SC * 0.55), 0, 0, Math.PI * 2)
                    ctx.fill()
                }
                ctx.restore()
            }

            // rough grain beside the ribbon (#6713 critique 1): one seeded tuft
            // or dirt patch per side per sample, pinned to road distance so it
            // scrolls with the world and never shimmers (ART.md bar 3). Fades on
            // the same fog/tail curve as the road, so the rough dissolves with it.
            // #12358 art pass: every sample (not every other) at a readable
            // alpha — the verge was grain-in-name-only at play scale.
            for (let i = 0; i < visIdx; i += 1) {
                const a = fogAlpha(pts[i].d, vis)
                if (a <= 0.05) continue
                const s = car.s + pts[i].d
                for (const side of [-1, 1]) {
                    const h = grainHash(s, side > 0 ? 7 : 3)
                    const h2 = grainHash(s + 5, side > 0 ? 11 : 13)
                    const off = ROAD_HALF + SHOULDER + 3 + h * 26
                    const [sx, sy] = worldToScreen(ctx, cam.x, cam.y,
                        pts[i].cx + pts[i].ux * side * off, pts[i].cy + pts[i].uy * side * off)
                    // #13303 gap 2: 1px marks at alpha ≤0.32 read as nothing at
                    // play scale — the look page's "dark but never empty" ground
                    // needs marks that survive the upscale. Bigger specks, a
                    // higher alpha floor, and a two-blade tuft on the densest
                    // hashes; the dusk law holds (channels stay as they were).
                    ctx.globalAlpha = a * (0.22 + h2 * 0.22) * seamFade(sy)
                    ctx.fillStyle = h2 > 0.62 ? 'rgba(74,62,44,1)' : 'rgba(88,102,64,1)'
                    ctx.fillRect(sx, sy, h2 > 0.62 ? 3 : 2, h2 > 0.84 ? 2 : 1)
                    if (h2 > 0.84) {
                        ctx.fillRect(sx + 1, sy - 2, 1, 2)
                        ctx.fillRect(sx + 2, sy - 1, 1, 1)
                    }
                }
            }
            ctx.globalAlpha = 1

            // shoulders (gravel) and asphalt: stride-1 quads with the smooth
            // fog alpha — per-sample endpoint alphas, so the fade stays one
            // continuous curve instead of stepping per segment (#13303 gap 3).
            // The old chunked bands were per-chunk polygons with a mid-chunk
            // alpha — adjacent chunks stepped in tone and their AA'd shared
            // edges double-covered, which read as regular tick seams across
            // the road (#7433 critique 1). Stride-1 also removes the old
            // 1-sample chunk overlap behind the car.
            for (let i = 0; i < visIdx - 1; i++) {
                const p = pts[i], q = pts[i + 1]
                const a0 = fogAlpha(p.d, vis)
                const a1 = fogAlpha(q.d, vis)
                if (Math.max(a0, a1) <= 0.02) continue
                quad(p, q, 'lx', 'ly', 'cxL', 'cyL', '#1c1811', a0, a1)
                quad(p, q, 'cxR', 'cyR', 'rx', 'ry', '#1c1811', a0, a1)
                quad(p, q, 'cxL', 'cyL', 'cxR', 'cyR', '#252932', a0, a1)
            }
            ctx.globalAlpha = 1
            // grain on the asphalt and the gravel (ART.md bar 3 — texture, not
            // flat fills): seeded speckle pinned to road distance scrolls with
            // the world and never shimmers. Two worn tyre lanes run darker down
            // the asphalt, a faint white edge line binds asphalt to gravel, and
            // each shoulder carries lighter gravel speckle.
            // stride 1: every sample gets its own segment, so the tyre lanes and
            // the edge seam are continuous ribbons — a stride-2 loop stroked
            // 1-sample segments and left a gap every other sample, which read
            // as dashes, not as worn lanes (#6228 critique 1)
            for (let i = 0; i < visIdx - 1; i += 1) {
                const a = fogAlpha(pts[i].d, vis)
                if (a <= 0.06) continue
                const s = car.s + pts[i].d
                const q = pts[i + 1]
                // worn tyre lanes: darker strokes at 35% and 65% of the width
                ctx.lineWidth = 2
                ctx.strokeStyle = 'rgba(10,12,16,0.45)'
                for (const t of [0.35, 0.65]) {
                    const [x1, y1] = worldToScreen(ctx, cam.x, cam.y,
                        pts[i].cxL + (pts[i].cxR - pts[i].cxL) * t, pts[i].cyL + (pts[i].cyR - pts[i].cyL) * t)
                    const [x2, y2] = worldToScreen(ctx, cam.x, cam.y,
                        q.cxL + (q.cxR - q.cxL) * t, q.cyL + (q.cyR - q.cyL) * t)
                    ctx.globalAlpha = a * seamFade(Math.min(y1, y2))
                    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
                }
                // edge lines: faint white binding asphalt to gravel — a
                // continuous seam along each boundary curve, not radial ticks
                ctx.lineWidth = 1
                ctx.strokeStyle = 'rgba(220,216,204,0.5)'
                ctx.beginPath()
                let eMinY = Infinity
                for (const [ka, kb] of [['cxL', 'cyL'], ['cxR', 'cyR']]) {
                    const [x1, y1] = worldToScreen(ctx, cam.x, cam.y, pts[i][ka], pts[i][kb])
                    const [x2, y2] = worldToScreen(ctx, cam.x, cam.y, q[ka], q[kb])
                    if (y1 < eMinY) eMinY = y1
                    if (y2 < eMinY) eMinY = y2
                    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2)
                }
                ctx.globalAlpha = a * 0.5 * seamFade(eMinY)
                ctx.stroke()
                // speckle: two grain dots on the asphalt, one per gravel shoulder
                for (let k = 0; k < 4; k++) {
                    const h = grainHash(s, k)
                    const h2 = grainHash(s + 3, k)
                    let wx, wy, col
                    if (k < 2) {
                        const t = 0.08 + 0.84 * h
                        const dx = pts[i].cxR - pts[i].cxL, dy = pts[i].cyR - pts[i].cyL
                        wx = pts[i].cxL + dx * t + (q.cxL - pts[i].cxL) * h2
                        wy = pts[i].cyL + dy * t + (q.cyL - pts[i].cyL) * h2
                        col = k === 0 ? 'rgba(210,220,235,0.16)' : 'rgba(0,0,0,0.40)'
                    } else {
                        const side = k === 2 ? 0 : 1
                        const t = 0.15 + 0.7 * h
                        const ax = side ? pts[i].cxR : pts[i].cxL
                        const ay = side ? pts[i].cyR : pts[i].cyL
                        const bx = side ? pts[i].rx : pts[i].lx
                        const by = side ? pts[i].ry : pts[i].ly
                        wx = ax + (bx - ax) * t
                        wy = ay + (by - ay) * t
                        col = 'rgba(126,110,84,0.50)'
                    }
                    const [sx, sy] = worldToScreen(ctx, cam.x, cam.y, wx, wy)
                    ctx.globalAlpha = a * seamFade(sy)
                    ctx.fillStyle = col
                    ctx.fillRect(sx, sy, 1, 1)
                }
            }
            ctx.globalAlpha = 1
            // center dashes
            ctx.lineWidth = 1
            for (let i = 0; i < visIdx - 1; i++) {
                const a = fogAlpha(pts[i].d, vis)
                if (a <= 0.02) continue
                if (Math.floor((car.s + pts[i].d) / 26) % 2 === 0) continue
                const [x1, y1] = worldToScreen(ctx, cam.x, cam.y, pts[i].cx, pts[i].cy)
                const [x2, y2] = worldToScreen(ctx, cam.x, cam.y, pts[i + 1].cx, pts[i + 1].cy)
                ctx.globalAlpha = a * 0.5 * seamFade(Math.min(y1, y2))
                ctx.strokeStyle = '#a7adb8'
                ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
            }
            // reflector studs, alternating white/red every 50 units
            for (let i = 0; i < visIdx; i++) {
                const s = car.s + pts[i].d
                const a = fogAlpha(pts[i].d, vis)
                if (a <= 0.02) continue
                const band = Math.floor(s / 50) % 2
                ctx.fillStyle = band ? '#c23b31' : '#dcd8cc'
                for (const side of [-1, 1]) {
                    const p = stageAt(g.stage, s)
                    const nx = -Math.sin(p.heading), ny = Math.cos(p.heading)
                    const [sx, sy] = worldToScreen(ctx, cam.x, cam.y, p.x + nx * side * (ROAD_HALF + 4), p.y + ny * side * (ROAD_HALF + 4))
                    ctx.globalAlpha = a * seamFade(sy)
                    ctx.fillRect(sx - 1, sy - 1, 2, 2)
                }
            }
            // corner chevrons on the outside, a beat before the corner;
            // they pop in — scale up over the first ~36 units they become visible
            for (const c of g.stage.corners) {
                const d = distAhead(g.stage, car.s, c.s)
                if (d > vis || d < -20) continue
                const a = fogAlpha(Math.max(0, d), vis)
                if (a <= 0.03) continue
                const pop = 0.6 + 0.5 * Math.min(1, Math.max(0, (vis + 10 - d) / 36))
                for (let k = 0; k < 3; k++) {
                    const cs = c.s - 70 + k * 26
                    const cd = distAhead(g.stage, car.s, cs)
                    if (cd > vis) continue
                    const p = stageAt(g.stage, cs)
                    const nx = -Math.sin(p.heading), ny = Math.cos(p.heading)
                    const ox = p.x + nx * -c.dir * (ROAD_HALF + 8)
                    const oy = p.y + ny * -c.dir * (ROAD_HALF + 8)
                    const [sx, sy] = worldToScreen(ctx, cam.x, cam.y, ox, oy)
                    ctx.globalAlpha = fogAlpha(cd, vis) * seamFade(sy)
                    ctx.fillStyle = k % 2 ? '#dcd8cc' : '#c23b31'
                    const dirx = -Math.sin(p.heading + Math.PI / 2 * c.dir)
                    const diry = Math.cos(p.heading + Math.PI / 2 * c.dir)
                    const q = pop * (k === 1 ? 1.15 : 1) // middle chevron leads
                    ctx.beginPath()
                    ctx.moveTo(sx + dirx * 3 * q, sy + diry * 3 * q)
                    ctx.lineTo(sx - dirx * 2 * q - ny * 3 * q * c.dir, sy - diry * 2 * q - nx * 3 * q * c.dir)
                    ctx.lineTo(sx - dirx * 2 * q + ny * 3 * q * c.dir, sy - diry * 2 * q + nx * 3 * q * c.dir)
                    ctx.closePath()
                    ctx.fill()
                    const hlc = headLit(cd)
                    if (hlc > 0.08) { // reflective tips burn when the lights reach them
                        ctx.globalAlpha = fogAlpha(cd, vis) * hlc * seamFade(sy)
                        ctx.fillStyle = SPEC_CHEVRON
                        ctx.fillRect(Math.round(sx + dirx * 2.4 * q), Math.round(sy + diry * 2.4 * q), 1, 1)
                    }
                }
            }
            // reflector posts (#1427): severity-scaled amber mouth warns,
            // exit count-markers past the apex, and matched pairs at true crests.
            // Pure data (postsFor, rallycheck-pinned); fog decides what exists.
            // #13303 gap 4: the 2×2 square read as confetti — the same family as
            // the edge studs, so the hardware meant to scale a corner never
            // scaled anything on screen. Each post is now a stake standing on
            // the shoulder with its reflector head on top, drawn up-from-the-
            // ground like the pines (#4737), and the head is scaled by severity:
            // a sev-3 mouth runs taller and wears a wider head than a sev-2.
            if (!g._posts) g._posts = postsFor(g.stage)
            for (const p of g._posts) {
                const pd = distAhead(g.stage, car.s, p.s)
                if (pd > vis || pd < -20) continue
                const a = fogAlpha(Math.max(0, pd), vis)
                if (a <= 0.03) continue
                const p2 = stageAt(g.stage, p.s)
                const nx = -Math.sin(p2.heading), ny = Math.cos(p2.heading)
                const col = p.kind === 'amber' ? '#ffb03a' : p.kind === 'exit' ? '#dcd8cc' : '#8f9aab'
                const h = p.kind === 'amber' ? 5 + 2.5 * p.sev : p.kind === 'exit' ? 3 + 1.5 * p.sev : 6
                const hw = p.kind === 'amber' && p.sev >= 3 ? 3 : 2
                const hlp = headLit(pd)
                for (const sd of (p.side === 0 ? [-1, 1] : [p.side])) {
                    const [sx, sy] = worldToScreen(ctx, cam.x, cam.y, p2.x + nx * sd * (ROAD_HALF + 4), p2.y + ny * sd * (ROAD_HALF + 4))
                    const sa = a * seamFade(sy)
                    ctx.globalAlpha = sa
                    ctx.fillStyle = POST_POLE
                    ctx.fillRect(sx - 0.5, sy - h, 1, h)             // stake off the ground plane
                    ctx.fillStyle = col
                    ctx.fillRect(sx - hw / 2, sy - h - hw, hw, hw)   // reflector head rides the top
                    if (hlp > 0.08) { // the reflector burns a hot core up close
                        ctx.globalAlpha = sa * hlp
                        ctx.fillStyle = POST_CORE
                        ctx.fillRect(sx - 0.5, sy - h - hw / 2 - 0.5, 1, 1)
                    }
                    ctx.globalAlpha = sa
                }
            }
            ctx.globalAlpha = 1

            // roadside silhouettes + the start-line grandstand (LITE drops them)
            if (!LITE) {
                // The camera window is only ~436×245 world units, but the old
                // road-distance culling (up to vis ≈ 428 ahead) let items through
                // that projected far off the 480×270 canvas — the pines drew above
                // the horizon band or off-screen entirely, so the look page's
                // "night pines" never appeared (#9937). Cull in screen space
                // against the horizon instead, and fade with the road's own fog
                // (fogAlpha needs its vis argument — one arg returned NaN, the
                // canvas ignored it, and the fade-skip never fired).
                const drawDeco = (it) => {
                    const d = distAhead(g.stage, car.s, it.s)
                    const a = fogAlpha(Math.max(0, d), vis) * 0.95
                    if (a <= 0.03) return
                    const p = stageAt(g.stage, it.s)
                    const nx = -Math.sin(p.heading), ny = Math.cos(p.heading)
                    const [sx, sy] = worldToScreen(ctx, cam.x, cam.y, p.x + nx * it.side * it.off, p.y + ny * it.side * it.off)
                    if (sx < -10 || sx > W + 10 || sy < HOR || sy > H + 10) return
                    ctx.globalAlpha = a * seamFade(sy) // same seam band as the ribbon (#10906)
                    const k = it.size
                    // which way the car (and its headlights) sit from this prop
                    const lit = Math.sign(worldToScreen(ctx, cam.x, cam.y, p.x, p.y)[0] - sx) || 1
                    const hl = headLit(d)
                    if (it.kind === 'tree') {
                        // pine silhouette (#4737 art pass): trunk + 2–3 stacked
                        // canopy tiers in a seeded tone — the one flat triangle
                        // made every tree the same cutout. Variety is hashed from
                        // the item's own seed fields (no extra rng draws: the deco
                        // layout must stay byte-identical, only its rendering
                        // gains detail). Total height/base stay 9k × 5k.
                        const hsh = Math.round(it.s * 7 + it.off * 31)
                        const pine = it.tone !== undefined
                            ? PINE_TONES[(it.tone * PINE_TONES.length) | 0]
                            : PINE_TONES[Math.abs(hsh) % PINE_TONES.length]
                        const tiers = 9 * k < 6 ? 1 : 2 + (Math.abs(hsh >> 2) % 2) // tiers vanish below ~6 px
                        const trunk = Math.max(0.8, 1.5 * k)
                        const cw = 2.5 * k
                        const ch = 9 * k - trunk // canopy height above the trunk
                        ctx.fillStyle = '#080c12'
                        ctx.fillRect(sx - 0.5 * k, sy - trunk, k, trunk)
                        for (let t = 0; t < tiers; t++) {
                            const y0 = sy - trunk - ch * (t / tiers)   // this tier's base
                            const yt = y0 - ch * (tiers === 1 ? 1 : 0.68) // apex overshoots into the tier above
                            const w = cw * (1 - 0.3 * t)
                            ctx.fillStyle = pine
                            ctx.beginPath()
                            ctx.moveTo(sx, yt); ctx.lineTo(sx - w, y0); ctx.lineTo(sx + w, y0)
                            ctx.closePath(); ctx.fill()
                            if (ch / tiers >= 2.5) { // moon-side edge sliver (#10902): the canopy silhouettes itself past headlight reach; inherits the fog alpha
                                ctx.fillStyle = MOON_RIM
                                ctx.beginPath()
                                ctx.moveTo(sx, yt); ctx.lineTo(sx - w, y0); ctx.lineTo(sx - w * 0.62, y0)
                                ctx.closePath(); ctx.fill()
                            }
                            if (hl > 0.05) { // road-facing flank catches the lights
                                ctx.globalAlpha = a * hl
                                ctx.fillStyle = LIT_TREE
                                ctx.beginPath()
                                ctx.moveTo(sx + lit * w * 0.3, yt + (y0 - yt) * 0.2)
                                ctx.lineTo(sx + lit * w, y0); ctx.lineTo(sx + lit * w * 0.44, y0)
                                ctx.closePath(); ctx.fill()
                                ctx.globalAlpha = a
                            }
                        }
                    } else if (it.kind === 'rock') {
                        ctx.fillStyle = '#10151f'
                        ctx.fillRect(sx - 2 * k, sy - 1.5 * k, 4 * k, 3 * k)
                        if (hl > 0.05) { // lit crown toward the road
                            ctx.globalAlpha = a * hl
                            ctx.fillStyle = LIT_ROCK
                            ctx.fillRect(lit > 0 ? sx : sx - 2 * k, sy - 1.5 * k, 2 * k, 1.5 * k)
                            ctx.globalAlpha = a
                        }
                    } else {
                        ctx.fillStyle = '#0e1420'
                        ctx.fillRect(sx - k, sy - k, 2.2 * k, 1.8 * k)
                    }
                    ctx.globalAlpha = 1
                }
                // pines first (they hug the shoulder), the byte-frozen scatter over them
                for (const it of groveFor(g.seed)) drawDeco(it)
                for (const it of shoulderPines(g.seed)) drawDeco(it)
                for (const it of decoFor(g.seed)) drawDeco(it)
                // grandstand patch beside the start line + a beacon gantry across it
                const d0 = distAhead(g.stage, car.s, 0)
                if (d0 <= vis + 16) {
                    for (let ri = 0; ri < 6; ri++) {
                        for (let ci = 0; ci < 5; ci++) {
                            const ss = 4 + ri * 8 + ci * 2.2
                            const dd = distAhead(g.stage, car.s, ss)
                            const a = fogAlpha(Math.min(dd, vis), vis) * 0.9
                            if (a <= 0.03) continue
                            const p = stageAt(g.stage, ss)
                            const nx = -Math.sin(p.heading), ny = Math.cos(p.heading)
                            const off = ROAD_HALF + SHOULDER + 5 + ri * 2.4
                            const [sx, sy] = worldToScreen(ctx, cam.x, cam.y, p.x + nx * off, p.y + ny * off)
                            ctx.globalAlpha = a * seamFade(sy)
                            ctx.fillStyle = (ri + ci) % 4 === 0 ? '#ffd27e' : '#39415a'
                            ctx.fillRect(sx - 1, sy - 1, 2, 2)
                        }
                    }
                    const pa = fogAlpha(Math.min(d0, vis), vis) * 0.8
                    if (pa > 0.03) {
                        const p = stageAt(g.stage, 1)
                        const nx = -Math.sin(p.heading), ny = Math.cos(p.heading)
                        ctx.globalAlpha = pa
                        ctx.fillStyle = '#dcd8cc'
                        for (let off = -ROAD_HALF; off <= ROAD_HALF; off += 9) {
                            const [sx, sy] = worldToScreen(ctx, cam.x, cam.y, p.x + nx * off, p.y + ny * off)
                            ctx.globalAlpha = pa * seamFade(sy)
                            ctx.fillRect(sx - 0.5, sy - 0.5, 1.5, 1.5)
                        }
                    }
                }
            }
            ctx.globalAlpha = 1

            // the fog wall where the road ends (a crest, not just distance)
            if (vis < FOG_RANGE - 2) {
                const end = pts[Math.min(visIdx, pts.length - 1)]
                const [ex, ey] = worldToScreen(ctx, cam.x, cam.y, end.cx, end.cy)
                const grad = ctx.createRadialGradient(ex, ey, 6, ex, ey, 90)
                grad.addColorStop(0, 'rgba(13,20,36,0.88)') // the wall matches the dusk, so the road dissolves into haze, not under a dark curtain
                grad.addColorStop(1, 'rgba(13,20,36,0)')
                ctx.fillStyle = grad
                ctx.fillRect(ex - 90, ey - 90, 180, 180)
            }

            // the car (screen-anchored: it IS the camera subject)
            const carSx = W / 2 + car.lat * SC
            const carSy = CY + (car.off ? Math.sin(g.tick * 0.9) * 0.7 : 0)
            const angle = p0.heading + car.align
            // headlight beams (before the car, additive); the light spills
            // farther when the road tips downhill — the bloom over a crest
            ctx.save()
            // beams are light ON the ground: never above the horizon seam
            // (safety clip; the foreshortening below does the real work)
            ctx.beginPath()
            ctx.rect(0, HOR, W, H - HOR)
            ctx.clip()
            ctx.translate(carSx, carSy)
            ctx.rotate(angle)
            ctx.globalCompositeOperation = 'lighter'
            if (!LITE) {
                const down = Math.max(0, -slopeAt(g.stage, car.s))
                let reach = Math.min(260, 130 + down * 900)
                // Foreshortening (#7433 gap 3): a wedge aimed at the horizon
                // read as a searchlight from above. The beam lies on the ground
                // plane, so compress the reach until the far corner of the
                // widest cone (half-width ~0.7 * r) stays below the seam; a
                // beam pointed down the road keeps its full length.
                const sinA = Math.sin(angle)
                if (sinA < -0.05) {
                    const rMax = (carSy - HOR - 2) / (-sinA + 0.7 * Math.abs(Math.cos(angle)))
                    reach = Math.min(reach, Math.max(46, rMax))
                }
                // Two beams (#10906 gap 3, look page: "two beams on wet asphalt"):
                // one centered wedge read as a searchlight. The lamps sit at the
                // front corners (the #ffe9b0 rects at 5.5, ±1.8), so each beam
                // starts under its own lamp and yaws sy * 0.12 rad outward — a
                // parallel pair 3.6 px apart merges into one fan at any usable
                // cone width, but a slight V separates the ribbons more the
                // farther they run (real headlight spread), and the split still
                // follows the car's yaw because the rotation happens in car
                // space. The crest bloom (reach += down * 900) grows both. Per
                // beam the layered ladder is kept (#5579: wide/dim halo to
                // narrow/bright core, each fading along its own length) at
                // reduced alpha, so the combined read stays a pool of light, not
                // a searchlight: the dim halos may wash across the middle, but
                // the bright cores stay two ribbons with dark gravel between
                // them. Weather scatters it (rain/mist widen, cool and dim the
                // cones), a barely-there shimmer keeps the lamps alive, and a
                // hot pool sits mid-reach under each ribbon. Reach/lit data
                // untouched: visual only, no gameplay change.
                const wet = g.weather === 'rain' ? 0.35 : g.weather === 'mist' ? 0.7 : 0
                const spread = 1 + 0.22 * wet
                const fl = 0.94 + 0.06 * Math.sin(g.tick * 0.31)
                const cr = Math.round(255 - 25 * wet), cg = Math.round(236 - 14 * wet), cb = Math.round(180 + 30 * wet)
                // #8722 art pass: the cones read as a smudge at play size — the
                // look page's "only moving light" was invisible on already-lit
                // asphalt. Base alpha roughly doubles (still a pool of light,
                // not a searchlight); reach/lit gameplay data untouched.
                // #13210 art pass: measured on a 149 km/h frame the ladder still
                // peaked near alpha 0.09 additive over #252932 asphalt — the
                // look page's remembered image ("two beams on wet asphalt") was
                // the flattest thing on screen. Base and the core rung rise again
                // so the wedge reads as light ON the road while the halos keep
                // washing; reach/lit gameplay data untouched.
                const base = (0.19 + Math.min(0.14, down * 0.7)) * fl
                // per-beam ladder, widest dimmest: every side-edge step scales with
                // its own alpha, so the outermost halos the beam instead of drawing
                // a hard line. Spread is narrower than the old single wedge's so the
                // two ribbons read side by side; the bright cores stay distinct out
                // to mid-reach, then the washes merge into one pool (light does that
                // at distance).
                const layers = [[2.0, 0.14, 1], [1.1, 0.32, 0.85], [0.34, 0.72, 0.6]]
                for (const sy of [-1, 1]) {
                    ctx.save()
                    ctx.translate(5.5, sy * 1.8)
                    ctx.rotate(sy * 0.12) // outward V: the ribbons separate with reach
                    for (const [w, a0, len] of layers) {
                        const r = reach * len
                        const sp = 17 * spread * (reach / 130) * w
                        const grad = ctx.createLinearGradient(0, 0, r, 0)
                        grad.addColorStop(0, `rgba(${cr},${cg},${cb},${(base * a0).toFixed(3)})`)
                        grad.addColorStop(0.5, `rgba(${cr},${cg},${cb},${(base * a0 * 0.55).toFixed(3)})`)
                        grad.addColorStop(1, `rgba(${cr},${cg},${cb},0)`)
                        ctx.fillStyle = grad
                        ctx.beginPath()
                        ctx.moveTo(0, -2.5 * w); ctx.lineTo(r, -sp); ctx.lineTo(r, sp); ctx.lineTo(0, 2.5 * w)
                        ctx.closePath(); ctx.fill()
                    }
                    // #13210 art pass: wet-asphalt specular — hairline streaks of
                    // the lamp's own colour ride inside each cone and diverge with
                    // it, so the ribbon reads as light lying ON wet asphalt instead
                    // of a wash over dry grey. Three per beam, fading on the same
                    // ladder as the cones; visual only, reach/lit untouched.
                    const rN = reach * 0.1, rF = reach * 0.88
                    const spF = 17 * spread * (reach / 130) * 0.34
                    for (const f of [-0.5, 0.05, 0.6]) {
                        const oN = f * 1.1, oF = f * spF
                        const sg = ctx.createLinearGradient(rN, 0, rF, 0)
                        sg.addColorStop(0, `rgba(${cr},${cg},${cb},${(base * 0.55).toFixed(3)})`)
                        sg.addColorStop(0.55, `rgba(${cr},${cg},${cb},${(base * 0.3).toFixed(3)})`)
                        sg.addColorStop(1, `rgba(${cr},${cg},${cb},0)`)
                        ctx.fillStyle = sg
                        ctx.beginPath()
                        ctx.moveTo(rN, oN - 0.7); ctx.lineTo(rF, oF - 0.45)
                        ctx.lineTo(rF, oF + 0.45); ctx.lineTo(rN, oN + 0.7)
                        ctx.closePath(); ctx.fill()
                    }
                    // hot pool mid-reach: two distinct pools with dark gravel
                    // between them is the read that says "two beams"
                    const px = reach * 0.5
                    const pool = ctx.createRadialGradient(px, 0, 2, px, 0, 15)
                    pool.addColorStop(0, `rgba(${cr},${cg},${cb},${(base * 0.55).toFixed(3)})`)
                    pool.addColorStop(1, `rgba(${cr},${cg},${cb},0)`)
                    ctx.fillStyle = pool
                    ctx.beginPath(); ctx.ellipse(px, 0, 15, 7, 0, 0, Math.PI * 2); ctx.fill()
                    ctx.restore()
                }
            }
            ctx.restore()
            ctx.save()
            ctx.translate(carSx, carSy)
            ctx.rotate(angle)
            ctx.fillStyle = 'rgba(0,0,0,0.45)'
            ctx.fillRect(-5.5, -2.5, 12, 6)
            ctx.fillStyle = '#0b0d12'
            ctx.fillRect(-4.5, -4.2, 3.4, 2); ctx.fillRect(1.4, -4.2, 3.4, 2)
            ctx.fillRect(-4.5, 2.2, 3.4, 2); ctx.fillRect(1.4, 2.2, 3.4, 2)
            // lean: the body rolls toward the outside of the turn (wheels planted)
            ctx.translate(0, -Math.max(-1.2, Math.min(1.2, car.align * 1.1 * (car.v / VMAX))))
            ctx.fillStyle = '#2f5fc4'
            ctx.fillRect(-6, -3, 12, 6)
            ctx.fillStyle = '#27488f'
            ctx.fillRect(-6.6, -3, 1.4, 6)
            ctx.fillStyle = '#dfe4ee'
            ctx.fillRect(-2.6, -2, 5.2, 4)
            ctx.fillStyle = '#ffe9b0'
            ctx.fillRect(4.8, -2.6, 1.4, 1.6); ctx.fillRect(4.8, 1, 1.4, 1.6)
            ctx.fillStyle = '#c23b31'
            ctx.fillRect(-6.4, -2.4, 1, 1.6); ctx.fillRect(-6.4, 0.8, 1, 1.6)
            if (brake) { // brake flare: hot tails + a red wash behind the bumper
                ctx.fillStyle = '#ff7a66'
                ctx.fillRect(-6.6, -2.6, 1.4, 2); ctx.fillRect(-6.6, 0.6, 1.4, 2)
                ctx.globalCompositeOperation = 'lighter'
                ctx.fillStyle = 'rgba(255,70,45,0.22)'
                ctx.fillRect(-11, -3.2, 4.4, 6.4)
                ctx.globalCompositeOperation = 'source-over'
            }
            ctx.restore()

            // gravel roost behind the wheels (screen space, dies in ~0.5 s)
            for (let i = spray.length - 1; i >= 0; i--) {
                const p = spray[i]
                p.x += p.vx; p.y += p.vy; p.vx *= 0.92; p.vy *= 0.92
                if (--p.life <= 0 || p.x < -4 || p.x > W + 4 || p.y < -4 || p.y > H + 4) { spray.splice(i, 1); continue }
                ctx.globalAlpha = Math.min(1, p.life / 14) * 0.9
                ctx.fillStyle = p.life % 3 ? '#6a5a3d' : '#4a3f2c'
                ctx.fillRect(p.x - 1, p.y - 1, 2, 2)
            }
            ctx.globalAlpha = 1

            // weather (preset #1407): rain = slanted streaks; mist = a cold
            // wash over the frame (the shortened fog wall does the depth work)
            if (g.weather === 'rain' && !LITE) {
                if (rainDrops.length === 0) {
                    for (let i = 0; i < 42; i++) {
                        rainDrops.push({ x: fxRng() * W, y: fxRng() * H, len: 4 + fxRng() * 6, spd: 7 + fxRng() * 6 })
                    }
                }
                ctx.strokeStyle = '#96aecd'
                ctx.lineWidth = 1
                for (const d of rainDrops) {
                    d.y += d.spd; d.x -= d.spd * 0.35
                    if (d.y > H) { d.y = -d.len; d.x = fxRng() * W }
                    if (d.x < -8) { d.x = W + 4; d.y = fxRng() * H }
                    ctx.globalAlpha = 0.26
                    ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.len * 0.35, d.y - d.len); ctx.stroke()
                }
                ctx.globalAlpha = 1
            }
            if (g.weather === 'mist') {
                ctx.fillStyle = 'rgba(120,140,175,0.10)'
                ctx.fillRect(0, 0, W, H)
            }
        }

        // ---- HUD ---------------------------------------------------------------
        const drawHud = (g) => {
            const st = state(g)
            // pace card: the ONLY thing the driver knows about corners
            const cardH = 14 + Math.min(4, g.card.length) * 13
            ctx.fillStyle = 'rgba(4,7,13,0.72)'
            // chrome clearance (#4077): the ARCADE + FEEDBACK pills overlay the
            // canvas top-left (y 5–27 at fit) — the card starts below that band
            ctx.fillRect(6, 32, 118, cardH + 9)
            ctx.font = 'bold 8px monospace'
            ctx.fillStyle = '#8b93a3'
            ctx.textAlign = 'left'
            ctx.fillText('NOTES', 12, 41)
            g.card.slice(-4).forEach((n, i) => {
                const age = g.tick - n.t
                const a = Math.max(0.25, Math.min(1, 1.4 - age / 500))
                // 1 unit = 0.15 m (the same conversion as the km/h readout)
                const d = n.atS == null ? null : Math.round(distAhead(g.stage, g.car.s, n.atS) * 0.15)
                const label = callLabel({ dir: n.dir, sev: n.sev })
                ctx.globalAlpha = a
                ctx.fillStyle = n.crest ? '#ffb03a' : n.dir < 0 ? '#7ec8ff' : n.dir > 0 ? '#ffd27e' : '#dcd8cc'
                ctx.font = 'bold 10px monospace'
                ctx.fillText(label, 12, 54 + i * 13)
                ctx.fillStyle = '#8b93a3'
                ctx.font = '9px monospace'
                if (d != null) ctx.fillText(`${Math.max(0, Math.round(d))}m`, 62, 54 + i * 13)
                if (n.via === 'voice') { ctx.fillStyle = '#7ee0a3'; ctx.fillText('♪', 96, 54 + i * 13) }
            })
            ctx.globalAlpha = 1
            // lap-progress strip (#1407): the corners already driven, colored by
            // dir; the rest stay dim — the strip shows progress, never what's ahead
            const prog = st.progress
            if (prog && prog.total > 0) {
                const tickW = 3, gap = 1
                const stripY = 32 + cardH + 3
                for (let i = 0; i < prog.total; i++) {
                    if (i < prog.done.length) {
                        const d = prog.done[i].dir
                        ctx.fillStyle = d < 0 ? '#7ec8ff' : '#ffd27e'
                    } else {
                        ctx.fillStyle = '#262c3a'
                    }
                    ctx.fillRect(12 + i * (tickW + gap), stripY, tickW, 4)
                }
            }
            // stage + weather chip (#1407): the player can always see what they're in
            {
                const stName = (CURATED.find((c) => c.seed === g.seed) || {}).name || `SEED ${g.seed}`
                ctx.textAlign = 'center'
                ctx.font = 'bold 10px monospace'
                ctx.fillStyle = g.weather === 'rain' ? '#7ec8ff' : g.weather === 'mist' ? '#b9c9e8' : '#a3afbe'
                ctx.fillText(`${stName} · ${g.weather.toUpperCase()}`, W / 2, 15)
            }
            // lap + time — chrome clearance (#4077): PAUSE/PADS ride y 5–27 and
            // the docked WATCH pill y≈28–45 on the right column — the whole
            // cluster starts under them
            ctx.textAlign = 'right'
            // #11980 round 4: the right column dodges the docked WATCH pill —
            // on the narrowest landscape the letterbox margin is narrower than
            // the chrome column and the LAP/clock tail drew under the pill
            const rx = W - 10 - hudInsetRef.current.top
            ctx.font = 'bold 10px monospace'
            ctx.fillStyle = '#dcd8cc'
            ctx.fillText(`LAP ${Math.min(g.lapsDone + 1, g.LAPS)}/${g.LAPS}`, rx, 58)
            ctx.font = 'bold 12px monospace'
            ctx.fillText(fmtTime(st.score), rx, 72)
            if (best.t != null) {
                ctx.font = '9px monospace'
                ctx.fillStyle = '#8b93a3'
                ctx.fillText(`BEST ${fmtTime(best.t)}`, rx, 84)
            }
            // next time-control countdown (#1427): the honest distance to the
            // flyspeaker — road position, not hidden stage truth
            if (g.controlMs.length < g.LAPS) {
                const dCtl = Math.round(distAhead(g.stage, g.car.s, g.control))
                ctx.font = '9px monospace'
                ctx.fillStyle = '#6f7a8c'
                ctx.fillText(`S${g.controlMs.length + 1} IN ${dCtl}`, rx, best.t != null ? 96 : 84)
            }
            // lap-line banner: the crossing + the split of the lap just done
            if (banner.until > g.tick) {
                const flash = (g.tick % 20) < 13
                ctx.fillStyle = 'rgba(4,7,13,0.78)'
                ctx.fillRect(W / 2 - 62, 60, 124, 26)
                ctx.textAlign = 'center'
                ctx.font = 'bold 12px monospace'
                ctx.fillStyle = '#ffd27e'
                ctx.fillText(banner.main, W / 2, 72)
                ctx.font = 'bold 10px monospace'
                ctx.fillStyle = flash ? '#7ec8ff' : '#4f85b8'
                ctx.fillText(banner.sub, W / 2, 82)
                ctx.textAlign = 'right'
            }
            // off-track callout (#11980 gap 2): the gravel used to stay
            // silent until the stage report — name the excursion while it
            // happens, with the streak, so the cost of the drift is visible
            // in-run (center, under the lap-banner band; existing palette)
            if (g.car.off) {
                const flash = (g.tick % 16) < 10
                ctx.fillStyle = 'rgba(4,7,13,0.78)'
                ctx.fillRect(W / 2 - 66, 96, 132, 24)
                ctx.fillStyle = flash ? '#c23b31' : 'rgba(194,59,49,0.5)'
                ctx.fillRect(W / 2 - 66, 96, 132, 2)
                ctx.textAlign = 'center'
                ctx.font = 'bold 11px monospace'
                ctx.fillStyle = flash ? '#ff5d5d' : '#c23b31'
                ctx.fillText('OFF-TRACK', W / 2, 106)
                ctx.font = 'bold 9px monospace'
                ctx.fillStyle = '#ffd27e'
                ctx.fillText(`${((g.car.offFor || 0) / 60).toFixed(1)}s · SPEED BLED`, W / 2, 116)
                ctx.textAlign = 'left'
            }
            // speed
            ctx.textAlign = 'right'
            // #11980 round 4: the speed row dodges the pad's A face the same way
            // the cluster dodges the WATCH pill — the bar, the number and the
            // unit move together so the row keeps its shape
            const bx = W - 10 - hudInsetRef.current.bot
            ctx.font = 'bold 14px monospace'
            ctx.fillStyle = '#dcd8cc'
            const kmh = Math.round(g.car.v * KM_PER_UNIT)
            ctx.fillText(`${kmh}`, bx - 24, H - 12)
            ctx.font = '8px monospace'
            ctx.fillStyle = '#8b93a3'
            ctx.fillText('km/h', bx, H - 12)
            // speed bar
            ctx.fillStyle = 'rgba(4,7,13,0.72)'
            ctx.fillRect(bx - 98, H - 30, 64, 6)
            ctx.fillStyle = g.car.v > VMAX * 0.85 ? '#c23b31' : '#7ec8ff'
            ctx.fillRect(bx - 97, H - 29, 62 * (g.car.v / VMAX), 4)
            // co-driver chip (online: the link state IS the chip, #1448)
            ctx.textAlign = 'left'
            ctx.font = '9px monospace'
            let coLabel
            if (net.active && net.role === 'host') {
                coLabel = sync.watchSeats.indexOf(1) >= 0 ? 'CO-D: LINKED' : 'CO-D: CPU'
            } else if (net.active) {
                coLabel = voice.on ? 'CO-D: VOICE' : 'CO-D: YOU'
            } else {
                coLabel = voice.on ? 'CO-D: VOICE' : g.co.kind === 'human' ? 'CO-D: KEYS' : 'CO-D: CPU'
            }
            ctx.fillStyle = 'rgba(4,7,13,0.72)'
            ctx.fillRect(6, H - 24, 86, 18)
            ctx.fillStyle = coLabel === 'CO-D: LINKED' ? '#7ec8ff' : coLabel === 'CO-D: CPU' && net.active ? '#c23b31' : '#8b93a3'
            ctx.fillText(coLabel, 11, H - 15)
            // #1663 seat clarity: while the pace brain drives, say who is —
            // the pad must never imply the player's fingers move the car.
            if (watchSeat.on && !net.active) {
                ctx.fillStyle = 'rgba(4,7,13,0.72)'
                ctx.fillRect(6, H - 44, 86, 18)
                ctx.fillStyle = '#7ee0a3'
                ctx.fillText('DRIVER: BRAIN', 11, H - 35)
            }
            if (voice.on) {
                ctx.fillStyle = voice.ok ? '#7ee0a3' : '#c23b31'
                ctx.fillText(voice.said ? voice.said.slice(0, 12) : 'listening…', 11, H - 8)
            }
            // hint, first seconds only (the guest's co keys stay up longer —
            // a first-time co-driver needs the map while the stage is young)
            if (g.tick < hintUntil.t) {
                const hint = net.active && net.role === 'guest'
                    ? 'QWE/ASD/Z or TAP ARROWS · HOLD A/B FOR SEV 2/3 · V VOICE'
                    : net.active
                        ? 'CO-D LINKED · ? HELP'
                        : 'C: co-driver keys · V: voice · ? help'
                ctx.textAlign = 'center'
                ctx.font = '9px monospace'
                ctx.fillStyle = 'rgba(220,216,204,0.75)'
                ctx.fillText(hint, W / 2, H - 35)
            }
            // the say() line: one message, never over the HUD corners
            if (performance.now() < sayUntil) {
                ctx.textAlign = 'center'
                ctx.font = 'bold 10px monospace'
                ctx.fillStyle = '#ffd27e'
                ctx.fillText(sayText, W / 2, 52)
            }
            ctx.textAlign = 'left'
        }

        const drawAttract = (g) => {
            drawWorld(g)
            // dim the world so the title owns the frame
            ctx.fillStyle = 'rgba(4,6,12,0.72)'
            ctx.fillRect(0, 0, W, H)
            // poster scrim: the stacked title owns the middle band — the
            // ghosted scene peeks above and below it (ART: text never sits on the scene)
            ctx.beginPath()
            if (ctx.roundRect) ctx.roundRect(6, 68, W - 12, 174, 8)
            else ctx.rect(6, 68, W - 12, 174)
            ctx.fillStyle = 'rgba(4,7,13,0.84)'
            ctx.fill()
            ctx.strokeStyle = 'rgba(255,244,214,0.14)'
            ctx.lineWidth = 1
            ctx.stroke()
            ctx.textAlign = 'center'
            ctx.font = 'bold 26px monospace'
            ctx.fillStyle = '#dcd8cc'
            ctx.fillText('RALLY CO-DRIVER', W / 2, 96)
            ctx.font = 'bold 10px monospace'
            ctx.fillStyle = '#7ec8ff'
            ctx.fillText('AN ORIGINAL NIGHT RALLY · 2 SEATS · 1 PAIR OF EARS', W / 2, 116)
            // the selection: what you see is what you start (#1407 stage variety)
            ctx.font = 'bold 13px monospace'
            ctx.fillStyle = '#ffd27e'
            ctx.fillText(`STAGE ${CURATED[stageIdx].name}  ·  ${WEATHER_ORDER[wxIdx].toUpperCase()}`, W / 2, 140)
            ctx.font = '9px monospace'
            ctx.fillStyle = '#8b93a3'
            ctx.fillText('R: STAGE    T: WEATHER', W / 2, 154)
            // one message at a time (ART rule), cycling
            const msg = ATTRACT_MSGS[Math.floor(performance.now() / 2600) % ATTRACT_MSGS.length]
            ctx.font = 'bold 11px monospace'
            ctx.fillStyle = '#ffd27e'
            ctx.fillText(msg, W / 2, 178)
            ctx.font = '10px monospace'
            ctx.fillStyle = 'rgba(220,216,204,0.8)'
            // the lobby overlay owns the net attract; the line under it says
            // what THIS seat can do there (solo: the classic any-key start)
            const startLine = net.active
                ? (net.role === 'host' ? 'HOST: R STAGE · T WEATHER · SPACE KICKS' : 'GUEST: WAITING FOR THE HOST TO KICK…')
                : 'PRESS ANY KEY · TAP TO START'
            ctx.fillText(startLine, W / 2, 222)
            // #1663 discoverability (solo only — the wire owns the seats online).
            if (!net.active) {
                ctx.font = '9px monospace'
                ctx.fillStyle = 'rgba(126,200,255,0.75)'
                ctx.fillText('Y: WATCH THE PACENOTE ROUTE', W / 2, 235)
            }
            ctx.textAlign = 'left'
        }

        const drawOver = (g) => {
            drawWorld(g)
            ctx.fillStyle = 'rgba(4,6,12,0.7)'
            ctx.fillRect(0, 0, W, H)
            const st = state(g)
            ctx.textAlign = 'center'
            ctx.font = 'bold 22px monospace'
            ctx.fillStyle = '#dcd8cc'
            ctx.fillText('STAGE COMPLETE', W / 2, 74)
            ctx.font = 'bold 18px monospace'
            ctx.fillStyle = '#7ec8ff'
            ctx.fillText(fmtTime(st.score), W / 2, 104)
            if (best.t != null && best.t === st.score) {
                ctx.font = 'bold 10px monospace'
                ctx.fillStyle = '#ffd27e'
                ctx.fillText('NEW BEST', W / 2, 120)
            }
            const s = st.stats
            ctx.font = '11px monospace'
            ctx.fillStyle = '#dcd8cc'
            ctx.fillText(`NOTES ${s.called} · OK ${s.correct} · LATE ${s.late} · MISSED ${s.missed}`, W / 2, 148)
            ctx.fillText(`OFF-TRACK ${Math.round(s.offTicks / 60)}s`, W / 2, 166)
            if (st.controls.length) {
                // the checkpoint clock readout (#1427): S-splits beside the total
                ctx.fillStyle = '#6f7a8c'
                ctx.fillText(st.controls.map((t, i) => `S${i + 1} ${fmtTime(t)}`).join('  ·  '), W / 2, 182)
            }
            ctx.font = '10px monospace'
            ctx.fillStyle = 'rgba(220,216,204,0.8)'
            // online: one shared stage, re-kicked by the host (the guest's
            // over screen simply waits); solo: the classic restart line
            const overLine = net.active
                ? (net.role === 'host' ? 'SPACE: NEXT RALLY (HOST KICKS) · B: STAGE SELECT' : 'WAITING FOR THE HOST TO KICK THE NEXT RALLY…')
                : 'SPACE: AGAIN · B: STAGE SELECT'
            ctx.fillText(overLine, W / 2, 204)
            ctx.textAlign = 'left'
        }

        // 3-2-1-GO start lights: three lamps fill, GO flashes green
        const drawStartLights = () => {
            const n = cd.t > 180 ? 3 : cd.t > 120 ? 2 : cd.t > 60 ? 1 : 0
            ctx.fillStyle = 'rgba(4,7,13,0.78)'
            ctx.fillRect(W / 2 - 40, 22, 80, 44)
            for (let i = 0; i < 3; i++) {
                ctx.fillStyle = n === 0 ? '#41d98a' : i < n ? '#c23b31' : 'rgba(194,59,49,0.22)'
                ctx.beginPath()
                ctx.arc(W / 2 - 16 + i * 16, 36, 4.5, 0, Math.PI * 2)
                ctx.fill()
            }
            ctx.textAlign = 'center'
            ctx.font = 'bold 20px monospace'
            ctx.fillStyle = n === 0 ? '#41d98a' : '#dcd8cc'
            ctx.fillText(n === 0 ? 'GO' : String(n), W / 2, 60)
            ctx.textAlign = 'left'
        }

        const drawAll = () => {
            if (screenRef.cur === 'attract') drawAttract(attract.g)
            else if (screenRef.cur === 'over') drawOver(play.g)
            else {
                drawWorld(play.g, keys.down || keys.a || cd.t > 0)
                drawHud(play.g)
                if (cd.t > 0) drawStartLights()
            }
        }

        const loop = (now) => {
            raf = requestAnimationFrame(loop)
            const dt = now - last
            last = now
            if (contractHoldsLoop()) { acc = 0; drawAll(); return }
            acc += Math.min(dt, 250)
            while (acc >= SIM_MS) { acc -= SIM_MS; simStep() }
            drawAll()
        }
        raf = requestAnimationFrame(loop)

        // ---- the contract -------------------------------------------------------
        // #1473: production-safe feedback state — the seed IS the stage (rnd=0:
        // createSim drives every curve, pack and grip call from it), and the only
        // score is the clock (ms), so {tick,score,done,seed} pinpoints a run.
        exposeFeedbackState(() => ({ tick: play.g.tick, score: Math.round(play.g.timeMs), done: !!play.g.done, seed: seedRef.cur, lap: play.g.lapsDone })) // #2167: gs counts laps in lapsDone

        // #1711 S2: arm the live capture for every build. Banking only runs
        // while a consented auto capture is open (autoRecord.js); the honest
        // seat labels follow WATCH/M at stop time.
        initAutoRecord()
        armLiveCapture({
            id: 'rally-co-driver',
            players: 2,
            method: 'dpad',
            sources: () => [{ kind: watchSeat.on || modelSeat.on ? 'model' : 'human' }, { kind: play.g.co.kind }],
            state: () => state(play.g),
            // #1711 S3: weather is picked in the attract (T), NOT derived from
            // the seed — so the seed alone can't regenerate the stage physics.
            // Stamp it in the file so stored sessions replay-verify exactly.
            rules: () => ({ weather: play.g.weather }),
        })

        exposeGame({
            id: 'rally-co-driver',
            players: 2,
            method: 'dpad',
            buttons: ['up', 'down', 'left', 'right', 'a'],
            reads: ['up', 'down', 'left', 'right', 'a'],
            sources: () => [{ kind: 'model' }, { kind: play.g.co.kind }],
            reset: (seed, players = 2) => {
                seedRef.cur = ((seed ?? 1) >>> 0) % 997 || 1
                play.g = createSim(seedRef.cur, players, selectedWeather())
                play.g.co.kind = players >= 2 ? 'cpu' : 'off'
                watchSeat.on = false; setWatching(false) // #1637 a harness run starts on pads
                voiceStop()
                keys.up = keys.down = keys.left = keys.right = keys.a = false
                offWas = false
                offCall.t = -999
                cd.t = 0 // harness starts under the lights already green
                spray.length = 0
                banner.until = 0
                crestArmed = true
                setScreenBoth('play')
            },
            tick: (pad, pads) => {
                const g = play.g
                const d = { up: !!pad.up, down: !!pad.down, left: !!pad.left, right: !!pad.right, a: !!pad.a }
                const c = pads && pads[1] != null ? pads[1] : coPad(g)
                tickSim(g, [d, c])
            },
            state: () => state(play.g),
            canvas: () => canvas,
        })
        window.__rallyTest = {
            screen: () => screenRef.cur,
            state: () => state(play.g),
            hash: () => stateHash(play.g),
            weather: () => play.g.weather,
            gs: () => play.g,
            start: () => startRace(),
            // model seat (#1427): the spine exposed for nightly/RL — sense()
            // returns the honest Percept, drive(on) toggles the seat,
            // modelPad() is the next spine decision (for step-through soak).
            modelSeat: (on = true) => { modelSeat.on = !!on; if (!on) modelSeat.brain = null; return modelSeat.on },
            sense: () => senseRally(play.g),
            modelPad: () => modelPad(play.g),
            // headless voice: the same path speechListen feeds (#1287's law —
            // CI has no speech engine, the downstream of the words is proven)
            voiceCall: (text) => {
                const call = parseCoCall(text)
                if (call) applyCallEvent(play.g, call, 'voice')
                return call
            },
            // #1263 parity: the shared mic badge's state ('rec'|'listen'|'off'|null)
            micBadge: () => (typeof document !== 'undefined' ? document.querySelector('[data-voice-mic]')?.getAttribute('data-state') ?? null : null),
            // #1448: the live VU meter — whether the bar is on screen mid-race
            // and the peak level (#1257 convention) the analyser has seen.
            vuBar: () => (typeof document !== 'undefined' ? !!document.querySelector('#vc-vu') : false),
            vuLevel: () => (typeof window !== 'undefined' ? window.__voiceVu ?? null : null),
            coCall: (call) => applyCallEvent(play.g, call, 'human'),
            // #1637 watchcheck pilot drives these.
            watching: () => watchSeat.on,
            // #2167: the contract state says `laps` and progress is {total,done};
            // watchcheck's note wants the lap integer and a numeric fraction —
            // map honestly here or its note prints "lap NaN/2, progress NaN%".
            probe: () => { const s = state(play.g); const total = s.progress.total || 0; return { tick: s.tick, speed: s.speed, lap: s.laps, progress: total ? Math.min(1, s.progress.done.length / total) : 0, done: !!s.done } },
            watchSfx: watchSfxLog,
        }

        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener('keydown', kd)
            window.removeEventListener('keyup', ku)
            canvas.removeEventListener('pointerdown', tap)
            if (net.lobby) net.lobby.close() // #1448: don't leave the relay socket open
            voiceStop()
            endRun() // #1711: an unmount mid-stage ends the take (no-op when idle)
            unexposeGame()
            unexposeFeedbackState()
            delete window.__rallyTest
            canvas.remove()
        }
    }, [])

    // #11980 round 4: the chrome-dodge insets (stage px). The --shell-h cap
    // letterboxes the stage, but on the narrowest landscape (667x375) the
    // letterbox margin is narrower than the chrome columns: the docked WATCH
    // pill (top right) and the pad's A face (bottom right) sit over the canvas
    // edge and the LAP/clock tail + the km/h label drew under them. measure()
    // converts each chrome overlap into stage pixels; drawHud anchors the right
    // column and the speed row inside the clearance. Zero when the chrome
    // clears the canvas (844x390 and up, portrait, desktop).
    const hudInsetRef = useRef({ top: 0, bot: 0 })
    const updateHudInset = useCallback(() => {
        const c = canvasRef.current
        const wrap = wrapRef.current
        if (!c || !wrap) return
        const r = c.getBoundingClientRect()
        if (!r.width) return
        const sx = 480 / r.width
        const sy = 270 / r.height
        // the chrome element's band must vertically cross the HUD band it would
        // cover, else the overlap is beside it, not under it
        const inset = (sel, bandTop, bandBot) => {
            const e = wrap.querySelector(sel)?.getBoundingClientRect()
            if (!e || e.top >= r.top + bandBot * sy || e.bottom <= r.top + bandTop * sy) return 0
            return Math.max(0, Math.min(160, (r.right - (e.left - 8)) * sx))
        }
        // cluster band: LAP (y58) .. S#IN (y96); speed row: bar (y240) .. km/h (y258)
        hudInsetRef.current = { top: inset('[data-watch-toggle]', 46, 100), bot: inset('[data-vc="a"]', 238, 262) }
    }, [])

    // The attract WATCH pill anchors to the measured canvas box, not the viewport:
    // the 480x270 canvas letterboxes inside the inset-0 shell, so a shell-%
    // bottom lands on the poster copy at most letterboxes (measured pill-on-start-line).
    useEffect(() => {
        const el = wrapRef.current
        if (!el) return undefined
        const measure = () => {
            const c = canvasRef.current
            if (!c) return
            const r = c.getBoundingClientRect()
            const p = el.getBoundingClientRect()
            setPillBox({
                left: r.left - p.left,
                width: r.width,
                bottom: p.height - (r.bottom - p.top) + 0.24 * r.height,
            })
            updateHudInset()
        }
        measure()
        const ro = new ResizeObserver(measure)
        ro.observe(el)
        window.addEventListener('resize', measure)
        return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
    }, [updateHudInset])

    // #11980 round 4: the WATCH pill and the pad A face mount and unmount with
    // the screen (play only), so the insets re-measure on those transitions
    // too — a resize alone would leave a stale inset behind.
    useEffect(() => { updateHudInset() }, [screen, paused, updateHudInset])

    return (
        <div
            ref={wrapRef}
            className="absolute inset-0 flex items-center justify-center bg-black"
            style={{ left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}
            onPointerDown={(e) => { if (wrapTapRef.current) wrapTapRef.current(e) }}
        >
            {screen === 'play' && !paused && (
                <VirtualControls
                    visible
                    secondAction={netUi && netUi.role === 'guest' ? { label: '3', code: 'KeyB' } : undefined}
                />
            )}
            {/* #1624 WATCH — the pace brain drives the stage (online keeps the wire). */}
            {screen === 'play' && watching && <WatchToast className="absolute z-50" />}
            {noGuide && (
                <div className="absolute left-1/2 -translate-x-1/2 bg-black/85 border border-amber-500 text-amber-100 font-mono text-xs tracking-widest px-4 py-2 rounded pointer-events-none z-50 uppercase text-center"
                     style={{ top: 'calc(6.25rem + var(--sat, 0px))' }}>
                    {NO_GUIDE}
                    <div className="mt-1 text-[10px] tracking-wider text-amber-200/90">THE WIRE OWNS THE SEATS · SOLO ONLY</div>
                </div>
            )}
            {/* #1656 measured canvas-box pill */}
            {screen === 'attract' && !netUi && pillBox && (
              <div className="absolute z-[70] flex justify-center pointer-events-none" style={{ left: pillBox.left, width: pillBox.width, bottom: pillBox.bottom }}>
                <AttractWatchButton />
              </div>
            )}
            {screen === 'play' && !paused && (
                <div className="absolute pointer-events-auto z-50" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} disabled={!!netUi} />
                </div>
            )}
            {paused && <PauseOverlay game={G} onResume={() => { pausedRef.current = false; setPaused(false) }} />}
            {netUi && screen === 'attract' && (
                <Lobby
                    state={netUi}
                    title="RALLY"
                    names={['DRIVER', 'CO-DRIVER']}
                    waitHint="WAITING FOR THE DRIVER TO KICK…"
                    startHint="R STAGE · T WEATHER · SPACE/TAP KICKS"
                    onEntry={(c) => netEntryRef.current && netEntryRef.current(c)}
                    accent={{
                        text: 'text-amber-50',
                        dim: 'text-amber-200/70',
                        live: 'border-amber-300/40 text-amber-100',
                        warn: '#ffd23f',
                        bad: '#ff5d5d',
                        btn: 'border-amber-300/60 text-amber-100',
                        qr: '#1a1206',
                        qrFrame: '#ffd23f88',
                        codeGlow: { textShadow: '3px 0 0 #d97b1f, -3px 0 0 #bfe3ff' },
                    }}
                />
            )}
            {voiceUi && (
                <div className="absolute top-2 right-2 rounded bg-black/70 px-2 py-1 text-[10px] font-mono">
                    <span className={voiceUi.ok ? 'text-emerald-300' : 'text-red-400'}>
                        MIC {voiceUi.on ? 'ON' : 'OFF'}{voiceUi.label ? ` · ${voiceUi.label}` : ''}
                    </span>
                </div>
            )}
        </div>
    )
}
