// GRAVEL YARD — original co-op heavy-metal sandbox (#1253). A gravel pile, a
// shaker screen and a customer gate: three machines, three seats, and the
// information cut three ways — the DIGGER sees the wet seams in the pile, the
// SCREEN wears the grade chart, the TRUCK owns the order board. Nobody alone
// knows the whole job, so the crew SHOUTS on the radio. Any seat can be you:
// seat 1 digger, seat 2 truck (optionally WASD + F/G on a second set of hands),
// seat 3 the screen operator; unfilled seats run CPU emitters that emit only
// pads (#494), ready for a model seat later. Rules live in ./engine.js (pure);
// look lives in ./art.js.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import Lobby from '../../components/Lobby'
import WatchButton, { WatchToast } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { GAMES } from '../../config/games'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, recordLiveTick, exposeFeedbackState, unexposeFeedbackState, seedFromQuery, recordVoiceCmd } from '../../utils/gameContract'
import { askVoiceConsent } from '../../utils/voiceCapture'
import { startSpeechListen, speechSupported } from '../../utils/speechListen'
import { parseOrder, orderLabel } from './voiceorders'
import { createLobby, lobbyRole, relayFromQuery, seatModel } from '../../utils/lobby.js'
import { createLockStep } from '../../utils/lockstep.js'
import { SEATS, PAD_DELAY, HASH_EVERY, wirePad, padsAt, seatOf, seatKinds, hostSeed } from './net'
import { normalizePad } from '../../utils/onePad'
import {
    createGame, stepGame, simState, drainFx, makeCpuEmitter, simulate, hashState, submitVoice,
    GRID_W, GRID_H, SHIFT_TICKS, QUOTA, MAX_STRIKES, BAY_CAP, BED_CAP, cellKind,
    HOPPER_FRONT, CONSOLE_FRONT, HOPPER_STAND, CONSOLE_STAND, BAY, BAY_LOAD,
    DOCK_SPOTS, BOARD, PILE, digSwingFrame, tipSeqFrame, TIP_TICKS,
} from './engine.js'
import { sprites, TILE, CANVAS_W, CANVAS_H, WORLD_X, WORLD_Y } from './art.js'
import { playFx } from './audio.js'
import { audioController } from '../../utils/AudioController'

const FIXED_DT = 1000 / 60
const SEAT_KEYS_HUMAN2 = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' }
const ATTRACT_MSGS = [
    'ONE SEES THE PILE. ONE THE CHART. ONE THE ORDERS.',
    'DIG. SHAKE. HAUL. SHOUT.',
    'WET GRAVEL JAMS THE SCREEN - JOG IT',
    'GATE WIDE = COARSE. GATE NARROW = FINES',
    'WRONG GRADE AT THE GATE = STRIKE',
    'PIN AN ORDER AT THE BOARD - TRUCK A',
    'SHOUT ORDERS - PRESS V (MIC)',
    'ANY SEAT: HUMAN, CPU OR MODEL',
]
const GRADE_COLOR = { coarse: '#c8a880', fines: '#f0d8a0' }

// #6308 ground material pass: the yard's material structure baked once into a
// static world-space overlay — compacted work pads where machines stand and
// turn, haul ruts with depth (sunken grooves, sunlit shoulders, stones thrown
// from the edges), loose fines spill off the pile face and drifts in the
// undisturbed corners, and drainage runs off the berm. Blitted per open cell
// in draw() so stations keep their own sprites on top. Surface only: no
// gameplay, control or difficulty touch; all values stay in the earth palette.
let groundOv = null
function groundOverlay() {
    if (groundOv) return groundOv
    const c = document.createElement('canvas')
    c.width = GRID_W * TILE
    c.height = GRID_H * TILE
    const g = c.getContext('2d')
    g.imageSmoothingEnabled = false
    let s = 0x6308
    const rnd = () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0; return (s >>> 8) / 16777216 }
    const P = (v) => v * TILE
    // compacted apron: a dark smooth slab with nicked edges and pressed stones
    const pad = (x0, y0, x1, y1, a) => {
        g.fillStyle = `rgba(66,44,26,${a})`
        g.fillRect(P(x0), P(y0), (x1 - x0 + 1) * TILE, (y1 - y0 + 1) * TILE)
        for (let i = 0; i < 12; i++) { // nick the rim so it reads worn, not stamped
            const ex = x0 + Math.floor(rnd() * (x1 - x0 + 1))
            const ey = rnd() < 0.5 ? y0 : y1
            g.clearRect(P(ex) + Math.floor(rnd() * TILE), P(ey) + (ey === y0 ? 0 : TILE - 2), 2 + Math.floor(rnd() * 3), 2)
        }
        g.fillStyle = 'rgba(40,26,14,0.22)'
        for (let i = 0; i < 10; i++) {
            g.fillRect(P(x0) + Math.floor(rnd() * (x1 - x0 + 1) * TILE), P(y0) + Math.floor(rnd() * (y1 - y0 + 1) * TILE), 2, 1)
        }
    }
    // haul rut: a sunken groove in wheel slaps, sunlit shoulder on both sides,
    // stones thrown from the groove edges (the #5396 belts, given depth)
    // #10386 art pass: the belt read as floating dashes at play scale — the
    // look page's one cared-for element was the weakest thing in the frame.
    // The groove is now a CONTINUOUS worn band with its own seeded grain, a
    // sunken edge (dark lip on the sun side, lit lip on the shade side) and a
    // 2px sunlit shoulder outside it; the thrown clasts wear the dirt tile's
    // crown/foot language instead of 1px specks. Surface only: no gameplay,
    // control or difficulty touch; same earth palette, same seeded stream.
    const ruts = (x0, y0, len, horiz) => {
        for (const off of [8, 15]) {
            // continuous sunken groove: worn band + darker core
            g.fillStyle = 'rgba(58,38,22,0.46)'
            if (horiz) g.fillRect(P(x0), P(y0) + off, len, 4)
            else g.fillRect(P(x0) + off, P(y0), 4, len)
            g.fillStyle = 'rgba(30,20,12,0.38)'
            if (horiz) g.fillRect(P(x0), P(y0) + off + 1, len, 2)
            else g.fillRect(P(x0) + off + 1, P(y0), 2, len)
            // sunken edges: dark lip where the sun rakes in, lit lip in its shade
            g.fillStyle = 'rgba(24,16,10,0.42)'
            if (horiz) g.fillRect(P(x0), P(y0) + off, len, 1)
            else g.fillRect(P(x0) + off, P(y0), 1, len)
            g.fillStyle = 'rgba(236,209,152,0.30)'
            if (horiz) g.fillRect(P(x0), P(y0) + off + 3, len, 1)
            else g.fillRect(P(x0) + off + 3, P(y0), 1, len)
            // grain inside the groove so the band never reads as a flat stripe
            for (let d = 0; d < len; d += 3) {
                if (rnd() < 0.55) continue
                g.fillStyle = rnd() < 0.5 ? 'rgba(24,16,10,0.35)' : 'rgba(216,168,120,0.40)'
                if (horiz) g.fillRect(P(x0) + d, P(y0) + off + 1 + Math.floor(rnd() * 2), 1, 1)
                else g.fillRect(P(x0) + off + 1 + Math.floor(rnd() * 2), P(y0) + d, 1, 1)
            }
            // sunlit shoulders outside each groove (the ridge between the two
            // slaps reads sunlit too — that is the haul lane's whole look).
            // #11647 art pass: one 2px band at alpha 0.30 vanished at play
            // scale — the lane's edge is now a lit lip (1px, .50) hugging the
            // groove with a soft shoulder (2px, .22) beyond it, so the rake
            // catches the lane edge the way the look page promises.
            for (const [lip, sh] of [[-1, -3], [4, 5]]) {
                if (horiz) {
                    g.fillStyle = 'rgba(236,209,152,0.50)'
                    g.fillRect(P(x0), P(y0) + off + lip, len, 1)
                    g.fillStyle = 'rgba(236,209,152,0.22)'
                    g.fillRect(P(x0), P(y0) + off + sh, len, 2)
                } else {
                    g.fillStyle = 'rgba(236,209,152,0.50)'
                    g.fillRect(P(x0) + off + lip, P(y0), 1, len)
                    g.fillStyle = 'rgba(236,209,152,0.22)'
                    g.fillRect(P(x0) + off + sh, P(y0), 2, len)
                }
            }
            // stones thrown from the groove edges: crown/foot clasts, denser
            for (let d = 2; d < len; d += 3 + Math.floor(rnd() * 4)) {
                const t = off + (rnd() < 0.5 ? -4 : 6)
                g.fillStyle = rnd() < 0.5 ? '#8a6038' : '#d8a878'
                if (horiz) {
                    g.fillRect(P(x0) + d, P(y0) + t, 2, 1)
                    g.fillStyle = '#6e4a28'
                    g.fillRect(P(x0) + d, P(y0) + t + 1, 2, 1)
                } else {
                    g.fillRect(P(x0) + t, P(y0) + d, 1, 2)
                    g.fillStyle = '#6e4a28'
                    g.fillRect(P(x0) + t + 1, P(y0) + d, 1, 2)
                }
            }
        }
    }
    // #12094 art pass: the haul lane is the look page's one cared-for element,
    // but at play scale it read as two thin rails on flat tan — the grooves
    // carry depth (#11647) while the packed band beneath them was baked at
    // alpha 0.06, invisible. The lane now carries its own trackbed: a broad
    // worn band of packed earth, nicked edges so it never reads stamped, a
    // sunlit shoulder along each border and a soft shade cast outside the
    // lower one, thrown clasts sized to survive the upscale. Surface only:
    // same seeded stream, same earth palette, no gameplay/control/difficulty
    // touch.
    const laneBand = (x0, y0, len, horiz) => {
        const T = 24 // trackbed thickness: ~2/3 of a cell, centered on the ruts
        const bx = horiz ? P(x0) : P(x0) + 2
        const by = horiz ? P(y0) + 2 : P(y0)
        const bw = horiz ? len : T
        const bh = horiz ? T : len
        // packed earth: darker and warmer than the field, so the lane reads as
        // a trackbed before any groove detail lands. #12094 second read: at
        // 0.28 the bed still washed out under the lane's light pool — the
        // alphas carry now, the pool rakes instead of flooding.
        g.fillStyle = 'rgba(110,72,42,0.42)'
        g.fillRect(bx, by, bw, bh)
        // worn center: where the wheels polish, the band dips a touch darker
        g.fillStyle = 'rgba(88,56,32,0.22)'
        if (horiz) g.fillRect(bx, by + 5, bw, bh - 10)
        else g.fillRect(bx + 5, by, bw - 10, bh)
        // nicked borders: small clearRect bites so the band never reads stamped
        for (let i = 0; i < 26; i++) {
            const d = Math.floor(rnd() * len)
            const top = rnd() < 0.5
            if (horiz) g.clearRect(bx + d, top ? by : by + bh - 2, 2 + Math.floor(rnd() * 3), 2)
            else g.clearRect(top ? bx : bx + bw - 2, by + d, 2, 2 + Math.floor(rnd() * 3))
        }
        // sunlit shoulders on both borders; the lower edge also takes a soft
        // shade cast just outside it, seating the band in the ground
        if (horiz) {
            g.fillStyle = 'rgba(236,209,152,0.30)'
            g.fillRect(bx, by - 2, bw, 2)
            g.fillStyle = 'rgba(236,209,152,0.22)'
            g.fillRect(bx, by + bh, bw, 2)
            g.fillStyle = 'rgba(40,26,14,0.18)'
            g.fillRect(bx, by + bh + 2, bw, 2)
        } else {
            g.fillStyle = 'rgba(236,209,152,0.30)'
            g.fillRect(bx - 2, by, 2, bh)
            g.fillStyle = 'rgba(236,209,152,0.22)'
            g.fillRect(bx + bw, by, 2, bh)
            g.fillStyle = 'rgba(40,26,14,0.18)'
            g.fillRect(bx + bw + 2, by, 2, bh)
        }
        // stones thrown from the band edges: 3px crown/foot clasts, denser
        // than the groove specks so they survive the 2.5x upscale
        for (let d = 3; d < len; d += 4 + Math.floor(rnd() * 6)) {
            const t = rnd() < 0.5 ? -6 : T + 5
            g.fillStyle = rnd() < 0.5 ? '#d8a878' : '#ecd198'
            if (horiz) {
                g.fillRect(bx + d, by + t, 3, 2)
                g.fillStyle = '#6e4a28'
                g.fillRect(bx + d, by + t + 2, 3, 1)
            } else {
                g.fillRect(bx + t, by + d, 2, 3)
                g.fillStyle = '#6e4a28'
                g.fillRect(bx + t + 2, by + d, 1, 3)
            }
        }
    }
    // loose drift: rough bright spill where nothing has packed it down
    const drift = (x0, y0, x1, y1) => {
        for (let i = 0; i < 26; i++) {
            const dx = P(x0) + Math.floor(rnd() * (x1 - x0 + 1) * TILE)
            const dy = P(y0) + Math.floor(rnd() * (y1 - y0 + 1) * TILE)
            g.fillStyle = rnd() < 0.6 ? '#d8a878' : '#ecd198'
            g.fillRect(dx, dy, 1 + Math.floor(rnd() * 2), 1)
            if (rnd() < 0.25) { g.fillStyle = '#8a6038'; g.fillRect(dx, dy + 1, 1, 1) } // pebble shadow
        }
    }
    // drainage: a damp run off the berm with a seep glint at its foot
    const damp = (x, y0, len) => {
        for (let d = 0; d < len; d += 3) {
            g.fillStyle = 'rgba(70,52,36,0.20)'
            g.fillRect(P(x) + 14, P(y0) + d, 2, 2)
        }
        g.fillStyle = 'rgba(212,179,132,0.35)'
        g.fillRect(P(x) + 14, P(y0) + len - 2, 1, 1)
    }
    // #6308 light pool: sun through the haze on open gravel — a dithered warm
    // speckle in the pixel language (seeded, so the yard never shimmers),
    // baked into the overlay so it lands only on open cells and stays under props
    const lightPool = (cx, cy, rx, ry, a, n, body = 1) => {
        g.save()
        // #11647 art pass: a pool is sun, so it needs a body, not just specks.
        // Three nested dither-rings lay a warm wash that steps down core-to-rim
        // (each step <= ~0.14 alpha, so the edge reads as dither, not a stamp),
        // then the speckle dither falls off with radius instead of spreading
        // area-uniform — the old uniform dither read as confetti beside the
        // bed grain. Same seeded stream, same pixel language.
        // #13159 art pass: pixel probe — the ring body sat within ~10 rgb of
        // the washed ground, so the pools did not read at play scale and the
        // wash carried the light alone. The body now rides a paler sun-bleach
        // tint and a `body` multiplier so open-gravel pools lift clear of the
        // wash; four rings step 0.14 -> 0.24 so the core composite lands near
        // 0.5 (probe: pool centre lifts ~20 rgb over the wash, not ~5). The
        // lane rake keeps body 0.5 so its composite stays near the pre-pass
        // read — the sunken trackbed (#12094) holds, a narrow centre strip.
        for (const [k, al] of [[0.9, 0.14], [0.65, 0.17], [0.4, 0.20], [0.22, 0.24]]) {
            g.globalAlpha = a * al * body
            g.fillStyle = '#f2e0ac'
            g.beginPath(); g.ellipse(cx, cy, rx * k, ry * k, 0, 0, Math.PI * 2); g.fill()
        }
        g.globalAlpha = a
        for (let i = 0; i < n; i++) {
            const t = rnd() * Math.PI * 2
            const r = Math.sqrt(rnd())
            if (rnd() > 1.15 - r) continue // density falls off from core to rim
            g.fillStyle = rnd() < 0.72 ? '#ecd198' : '#d8a878'
            g.fillRect(Math.round(cx + Math.cos(t) * r * rx), Math.round(cy + Math.sin(t) * r * ry), 1, 1)
        }
        g.restore()
    }

    // compacted pads: where machines stand, load and turn, the dirt is packed
    pad(7, 3, 9, 4, 0.10)  // plant apron: hopper feed, console, the two stands
    pad(13, 6, 15, 7, 0.12) // dock pad: trailer and dock spots
    pad(12, 1, 12, 2, 0.10) // bay-load apron: the truck waits west of the bays
    pad(2, 3, 4, 3, 0.12)  // pile face: the digger's working line
    pad(5, 3, 6, 4, 0.08)  // turn apron where the haul lane leaves the pile
    pad(1, 4, 14, 6, 0.06) // the row-5 lane, packed by every haul
    pad(12, 3, 14, 7, 0.06) // the column-13 lane down to the dock
    // #12094: the trackbed first, so the grooves sit in packed earth
    laneBand(1, 5, 14 * TILE, true)
    laneBand(13, 3, 5 * TILE, false)
    // the same lanes, now with depth
    ruts(1, 5, 14 * TILE, true)
    ruts(13, 3, 5 * TILE, false)
    // fines spill: a drift of loose clasts along the pile working line
    const faceXs = [...new Set(PILE.map(([x]) => x))]
    for (const fx of faceXs) {
        for (let i = 0; i < 8; i++) {
            g.fillStyle = rnd() < 0.5 ? '#d8a878' : '#ecd198'
            g.fillRect(P(fx) + Math.floor(rnd() * TILE), P(3) + Math.floor(rnd() * TILE), 1, 1)
        }
    }
    drift(14, 1, 15, 3) // undisturbed east corner
    drift(1, 6, 2, 7)   // undisturbed west corner below the lane
    // drainage and oil: berm runs, a leak under the shaker stack
    damp(5, 1, 3)
    damp(10, 1, 3)
    // #6308 light pools: the yard is lit, not flat — sun patches where the
    // ground is open, kept off the lane control strip and the plant's leg gap
    // #9306 art pass: alpha raised with the wash so the pools read at play
    // scale — same seeded speckle, now actual sun on open gravel
    // #10397 art pass: at 1x the pools were faint speckle (speckle tints sit
    // within a hair of the ground tan), so the alphas carry now — the pools
    // read as sun-fleck on open gravel, still the same seeded dither language
    // #13159: the three open-ground pools carry a pale body pass so the sun
    // reads at play scale; the lane pool stays near 1 to hold the sunken read
    lightPool(P(2.5), P(6.5), 44, 20, 0.62, 700, 1.7) // west of the haul lane, by the pile face
    lightPool(P(10), P(3) + 16, 34, 20, 0.52, 500, 1.5) // east of the plant, around its stands
    lightPool(P(14), P(2), 24, 24, 0.55, 450, 1.6)   // the undisturbed east corner
    // #12094: rakes the trackbed's centre line now that the bed carries its own
    // value — at 0.72 across the full bed it flooded the sunken read away
    lightPool(P(8), P(5) + 16, 60, 10, 0.45, 1400, 0.5) // the haul lane, raked bright
    g.fillStyle = 'rgba(52,36,22,0.15)'
    g.fillRect(P(7), P(4), 2 * TILE, TILE)
    for (let i = 0; i < 4; i++) {
        g.fillStyle = 'rgba(212,179,132,0.30)'
        g.fillRect(P(7) + Math.floor(rnd() * 2 * TILE), P(4) + Math.floor(rnd() * TILE), 1, 1)
    }
    groundOv = c
    return c
}
// #8266 golden-hour light: the sun sits low in the west over the pile face,
// so every standing object throws a long skewed shadow east across the ground
// plane. Drawn under the sprite, never over it: the yard gets a light
// direction instead of flat noon fill.
function sunCast(ctx, x, y, w, len, a = 0.28) {
    ctx.fillStyle = `rgba(30,16,8,${a})`
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + w, y)
    ctx.lineTo(x + w + len, y + len * 0.35 + 2)
    ctx.lineTo(x + len, y + len * 0.35 + 2)
    ctx.closePath()
    ctx.fill()
}
const PAL_DECK_A = '#b08e60' // deck stones, two gravel tints (#1390)
const PAL_DECK_B = '#ecd198'

export default function GravelYard() {
    const canvasRef = useRef(null)
    const [paused, setPaused] = useState(false)
    const pausedRef = useRef(false)
    pausedRef.current = paused
    const [uiScreen, setUiScreen] = useState('attract')
    const [netSeatUi, setNetSeatUi] = useState(0)
    const [netUi, setNetUi] = useState(null) // #1726: the shared <Lobby> waiting room
    const [voiceUi, setVoiceUi] = useState(null) // #1771: MIC pill state
    const [voiceHints, setVoiceHints] = useState(false) // one-time phrase card
    const voiceRef = useRef({ on: false, listen: null, said: '', label: '', ok: false, why: '', okT: 0 })
    const voiceToggleRef = useRef(null)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the proven crew takes the wheel
    const watchingRef = useRef(false)
    const screenRef = useRef('attract') // attract | select | play | over
    const gsRef = useRef(null)
    const attractRef = useRef(null)
    const emittersRef = useRef([])
    const attractEmittersRef = useRef([])
    const seatsRef = useRef(1)
    const partnerHumanRef = useRef(false)
    const selectRef = useRef(1)
    const keys1Ref = useRef({})
    const keys2Ref = useRef({})
    const hudRef = useRef({ toast: '', toastT: 0, radio: null, radioT: 0, shake: 0, flash: 0, popT: 0, popCents: 0, popLossT: 0, popLossC: 0, boardShake: 0, stampT: 0, jamFlash: 0, tipT: 0, pinT: 0, jogT: 0, puffs: [], plumes: [] })
    const overAtRef = useRef(0)
    const seedRef = useRef(1)
    const modelSeatRef = useRef(null)
    // #1672 lobby seats, #1705 extends to three: seat 0 = digger = host hands,
    // seat 1 = truck = first joiner, seat 2 = operator = second joiner
    // (join order fixes the machine). A two-browser crew leaves seat 2 the CPU
    // operator. All live net state lives here so the
    // contract (sources) and the loop (liveTick) can read it without re-render.
    const netRef = useRef({ active: false, role: null, seat: 0, mode: false, phase: 'off', code: '', joinHref: '', frozen: false, stall: 0, room: null, startHost: null, live: null })
    const touchUi = typeof window !== 'undefined' && !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)

    const setScreen = (s) => { screenRef.current = s; setUiScreen(s) }
    const freshEmitters = () => [makeCpuEmitter(0), makeCpuEmitter(1), makeCpuEmitter(2)]
    const human2Active = () => partnerHumanRef.current && seatsRef.current >= 2

    const startPlay = useCallback((seed, players, partnerHuman) => {
        seatsRef.current = Math.max(1, Math.min(3, players | 0 || 1))
        partnerHumanRef.current = !!partnerHuman
        seedRef.current = seed
        gsRef.current = createGame(seed, seatsRef.current)
        emittersRef.current = freshEmitters()
        watchingRef.current = false; setWatching(false) // #1637: the old route ends with the old shift
        setScreen('play')
        specRef.current.players = seatsRef.current
        playFx({ k: 'start' })
    }, [])

    const startAttract = useCallback(() => {
        const a = createGame(1000 + Math.floor(Math.random() * 9999), 3)
        const ems = freshEmitters()
        // #1390: seed the attract sim near a pay-off — run it to the first
        // dump/tip/batch-end (then a beat more) so the marquee opens mid-chain
        // instead of standing empty. Capped so boot never lags.
        let payoff = false
        for (let i = 0; i < 4000 && !a.done; i++) {
            stepGame(a, ems.map((em) => em({ gs: a, tick: a.tick })))
            const fx = drainFx(a)
            if (!payoff && fx.some((f) => f.k === 'dump' || f.k === 'tip' || f.k === 'batchEnd')) payoff = true
            if (payoff && a.tick >= 1200) break
        }
        attractRef.current = a
        attractEmittersRef.current = ems
        setScreen('attract')
    }, [])

    const specRef = useRef(null)
    const pumpHudRef = useRef(null)
    if (!specRef.current) {
        specRef.current = {
            id: 'gravel-yard',
            method: 'dpad',
            players: 1,
            buttons: ['a', 'b'],
            reads: ['up', 'down', 'left', 'right', 'a', 'b'],
            sources: () => {
                if (netRef.current.mode) {
                    const kinds = seatKinds(netRef.current.role, netRef.current.live, netRef.current.seat)
                    if (kinds) return kinds
                }
                const out = []
                for (let i = 0; i < seatsRef.current; i++) {
                    if (modelSeatRef.current === i) out.push({ kind: 'model' })
                    else if (i === 0) out.push({ kind: 'human' })
                    else out.push(i === 1 && human2Active() ? { kind: 'human' } : { kind: 'cpu' })
                }
                return out
            },
            reset: (seed, players) => startPlay(seed >>> 0 || 1, Math.max(1, Math.min(3, players | 0 || 1)), false),
            tick: (pad, pads) => {
                const g = gsRef.current
                if (!g || g.done) return
                const merged = seatPads(g, pads && pads.length ? pads : [pad])
                stepGame(g, merged)
                const fx = drainFx(g)
                for (const f of fx) { playFx(f); if (pumpHudRef.current) pumpHudRef.current(f) }
                if (g.done && screenRef.current === 'play') { screenRef.current = 'over'; setUiScreen('over'); overAtRef.current = performance.now(); if (g.win) hudRef.current.stampT = 50 }
            },
            state: () => {
                const g = gsRef.current || createGame(1, 1)
                return { ...simState(g), players: seatsRef.current }
            },
            canvas: () => canvasRef.current,
        }
    }

    // which seats take which pad stream: humans read keys; every unfilled seat
    // (and any seat above the crew count) runs its CPU emitter
    const seatPads = (g, pads) => {
        const out = [{}, {}, {}]
        // #1637 WATCH: the proven crew takes ALL THREE seats — the same
        // emitters gravelcheck makes quota with on 8/8 seeds (simulate(s,3)).
        // They re-plan from live state every tick, so a mid-run re-seat is
        // honest; takeover keys release the seat before the play branch fires.
        if (watchingRef.current && !g.done) {
            for (let i = 0; i < 3; i++) out[i] = emittersRef.current[i] ? emittersRef.current[i]({ gs: g, tick: g.tick }) : {}
            return out
        }
        for (let i = 0; i < 3; i++) {
            if (i === 0) out[i] = pads[0] || {}
            else if (i === 1 && human2Active()) out[i] = pads[1] || pads[0] || {}
            else if (modelSeatRef.current === i) out[i] = (pads && pads[i]) || {}
            else out[i] = emittersRef.current[i] ? emittersRef.current[i]({ gs: g, tick: g.tick }) : {}
        }
        return out
    }

    useEffect(() => {
        const cvs = canvasRef.current
        if (!cvs) return undefined
        cvs.width = CANVAS_W; cvs.height = CANVAS_H
        startAttract()
        if (import.meta.env.DEV) exposeGame(specRef.current)

        pumpHudRef.current = (f) => {
            const hud = hudRef.current
            if (f.k === 'toast') { hud.toast = f.msg; hud.toastT = 110 }
            if (f.k === 'radio') { hud.radio = { who: f.who, text: f.text }; hud.radioT = 170 }
            if (f.k === 'orderDone') { hud.popT = 26; hud.popCents = f.cents || 0 }
            if (f.k === 'jam') { hud.shake = 26; hud.jamFlash = 30 }
            // #12094: the jog remedy had sound only — a real jam hit now kicks
            // the deck visibly (stones bounce + dust off the screen feet), so
            // the fix reads with the sound off. Draw-only; jog fx only fires
            // when a jam actually exists (engine jog() denies otherwise).
            if (f.k === 'jog') { hud.jogT = 22; hud.shake = Math.max(hud.shake, 6) }
            if (f.k === 'spill') { hud.shake = 16; if (f.cost) { hud.popLossT = 26; hud.popLossC = f.cost } } // #6349: the charge rides the spill fx
            if (f.k === 'refuse') hud.shake = 16
            if (f.k === 'refuse') hud.boardShake = 22 // the order board rattles on a strike
            if (f.k === 'pin') hud.pinT = 18 // #1759: fresh pin — the ticket frame flashes
            if (f.k === 'ruined') hud.shake = 40
            // #1390 mid-game juice: dust at the bite, bed-tip cycle, chute plumes
            if (f.k === 'digStart') hud.puffs.push({ x: f.x, y: f.y, t: 22 })
            if (f.k === 'tip') hud.tipT = TIP_TICKS
            if (f.k === 'batchEnd') hud.plumes.push({ c: f.c, f: f.f, t: 28 })
            if (hud.puffs.length > 8) hud.puffs.splice(0, hud.puffs.length - 8)
            if (hud.plumes.length > 2) hud.plumes.splice(0, hud.plumes.length - 2)
        }

        const keys1 = keys1Ref.current
        const keys2 = keys2Ref.current
        const clearKeys = () => { for (const k of Object.keys(keys1)) keys1[k] = false; for (const k of Object.keys(keys2)) keys2[k] = false }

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
            if (sc === 'attract') { selectRef.current = 1; setScreen('select'); playFx({ k: 'ui' }); return }
            if (sc === 'select') {
                if (ev.code === 'ArrowLeft') selectRef.current = Math.max(1, selectRef.current - 1)
                if (ev.code === 'ArrowRight') selectRef.current = Math.min(3, selectRef.current + 1)
                if (ev.code === 'KeyP') partnerHumanRef.current = !partnerHumanRef.current
                if (ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'Digit1') {
                    // #1672: online, the host starts the room (the guest rides
                    // the 'go'); a solo cabinet starts exactly as before.
                    if (net.active && net.role === 'host') { net.startHost && net.startHost(); return }
                    if (net.active && net.role === 'guest') { sayYard('THE HOST STARTS THE SHIFT'); return }
                    // #1473: honor ?seed=N so a filed report replays this exact yard
                    const pin = seedFromQuery()
                    if (pin != null) seedRef.current = pin >>> 0
                    startPlay(seedRef.current, selectRef.current, partnerHumanRef.current)
                }
                return
            }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current > 900 && (ev.code === 'Space' || ev.code === 'Enter')) {
                    seedRef.current = (seedRef.current + 1) >>> 0
                    setScreen('select')
                }
                return
            }
            // #1637 WATCH: Y seats the proven crew at any live position (the
            // digger/truck/operator emitters gravelcheck wins 8/8 seeds with,
            // re-planned from live state every tick — never a fake route);
            // Y again hands back; any ordinary key takes over first.
            // Online the wire is the guide — Y no-ops there (#1656 law).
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
            if (net.mode && net.frozen && (ev.code === 'Space' || ev.code === 'Enter')) { netReturn(); return }
            if (ev.code === 'ArrowUp') keys1.up = true
            if (ev.code === 'ArrowDown') keys1.down = true
            if (ev.code === 'ArrowLeft') keys1.left = true
            if (ev.code === 'ArrowRight') keys1.right = true
            if (ev.code === 'Space') pressMin(keys1, 'a')
            if (ev.code === 'KeyB') pressMin(keys1, 'b')
            if (ev.code === 'KeyV') { if (voiceToggleRef.current) voiceToggleRef.current(); return }
            const k2 = SEAT_KEYS_HUMAN2[ev.code]
            if (k2 && human2Active()) keys2[k2] = true
            if (ev.code === 'KeyF' && human2Active()) pressMin(keys2, 'a')
            if (ev.code === 'KeyG' && human2Active()) pressMin(keys2, 'b')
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
        }
        const onPointer = (ev) => {
            // #1726: the window owns the tap (the Lobby scrim sits over the
            // canvas while a room is open); chrome and the copy chip keep
            // their own semantics.
            if (pausedRef.current) return
            if (ev.target instanceof Element && ev.target.closest('[data-vc], [data-lobby="copy"], button, a, input, select, textarea')) return
            const sc = screenRef.current
            if (sc === 'attract') { selectRef.current = 1; setScreen('select') }
            else if (sc === 'select') {
                // #1726: phones have no keyboard at the select screen — a tap
                // is the SPACE that starts the shift (host) / the heads-up
                // (guest). Solo and net share the branch, exactly like Space.
                if (net.active && net.role === 'host') { if (net.startHost) net.startHost(); return }
                if (net.active && net.role === 'guest') { sayYard('THE HOST STARTS THE SHIFT'); return }
                const pin = seedFromQuery()
                if (pin != null) seedRef.current = pin >>> 0
                startPlay(seedRef.current, selectRef.current, partnerHumanRef.current)
            }
            else if (sc === 'over' && performance.now() - overAtRef.current > 900) { seedRef.current = (seedRef.current + 1) >>> 0; setScreen('select') }
            else if (sc === 'play' && netRef.current.mode && netRef.current.frozen) netReturn()
        }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        window.addEventListener('pointerdown', onPointer)

        // ---------- online lobby seats (#1672, three seats by #1705) ----------
        // ?net=host rolls a 4-letter room; one or two browsers join. Lockstep
        // law (sample once, D ahead, never resample) makes seed + pad streams
        // identical on every box; hashState at the boundary is the referee.
        // Join order seats the crew: host digs, first joiner drives the TRUCK,
        // second joiner works the SCREEN CONSOLE — each with the same primary
        // keys/pad their seat uses locally.
        const net = netRef.current
        // #1726: the room lives in the shared <Lobby> (code + QR + copy chip +
        // seat roster), the same waiting room as every other net title.
        const pushNetUi = () => setNetUi(net.active ? {
            role: net.role, phase: net.phase, code: net.code,
            slot: net.room && net.room.yourSlot != null ? net.room.yourSlot : (net.role === 'host' ? 0 : null),
            seats: seatModel(SEATS, net.room ? net.room.slots : []),
            joinHref: net.joinHref,
            names: ['DIGGER', 'TRUCK', 'CONSOLE'],
        } : null)
        const nq = new URLSearchParams(window.location.search)
        net.active = !!lobbyRole(window.location.search)
        net.role = lobbyRole(window.location.search)
        net.seat = net.active ? seatOf(net.role) : 0
        const mirrors = [new Map(), new Map(), new Map()]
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
        const ls = createLockStep({
            delay: PAD_DELAY,
            hashEvery: HASH_EVERY,
            send: (m) => { if (m.t === 'pad') mirrors[net.seat].set(m.k, m.p); if (net.room) net.room.send(m.t, m) },
        })
        const sayYard = (msg) => { const hud = hudRef.current; hud.toast = msg; hud.toastT = 160 }

        // ---------- shouted orders (#1771) ----------
        // V (or the MIC pill) opens the mic; words run parseOrder -> submitVoice
        // and the CPU crew obeys with PADS (the sim never learns a voice
        // exists). Solo-local law (Gauntlet #1249): net play refuses, so the
        // lockstep referee never sees an order. Consent is the #1247 ask —
        // never auto-asked; declined = polite toast, the shift plays on.
        const voiceCtl = voiceRef.current
        const voiceCall = (raw) => {
            const g = gsRef.current
            const text = String(raw || '').trim()
            if (!text || !g || g.done || screenRef.current !== 'play') return null
            const intent = parseOrder(text)
            let res
            if (!intent) res = { ok: false, why: 'NOT SURE' }
            else if (net.mode) res = { ok: false, why: 'SOLO SHIFTS ONLY' }
            else if ((intent.kind === 'pin' || intent.kind === 'unpin') && human2Active()) res = { ok: false, why: 'THE TRUCK IS YOURS' }
            else res = submitVoice(g, intent)
            voiceCtl.said = text.length > 26 ? `${text.slice(0, 26)}…` : text
            voiceCtl.ok = !!res.ok
            voiceCtl.why = res.why || ''
            voiceCtl.label = intent ? orderLabel(intent) : '?'
            voiceCtl.okT = 170
            recordVoiceCmd({
                said: text.slice(0, 80),
                intent: intent ? intent.kind : null,
                ok: !!res.ok,
                ...(intent && intent.kind === 'gate' ? { gate: intent.gate } : {}),
                ...(intent && intent.kind === 'pin' ? { grade: intent.grade } : {}),
                ...(!res.ok ? { why: voiceCtl.why } : {}),
            })
            if (res.ok && !res.why) { audioController.playTone(880, 0.07, 'square', 0.06); audioController.playTone(1318, 0.09, 'square', 0.05, 0.07) }
            else if (res.ok) audioController.playTone(740, 0.08, 'square', 0.05)
            else audioController.playTone(233, 0.12, 'sawtooth', 0.05)
            setVoiceUi(voiceCtl.on ? { label: res.ok && !res.why ? voiceCtl.label : 'LISTENING' } : null)
            return res
        }
        const voiceOn = async () => {
            if (screenRef.current !== 'play') return
            if (net.mode) { sayYard('ORDERS WAIT FOR SOLO SHIFTS'); return }
            const consent = await askVoiceConsent()
            if (!consent.consent) { sayYard('NO MIC, NO ORDERS'); return }
            voiceCtl.on = true
            voiceCtl.listen = startSpeechListen({
                onPhrase: (p) => voiceCall(p),
                onError: () => { /* the pill already tells the truth */ },
            })
            // one-time card with the exact words — the yard speaks a trade
            let seen = ''
            try { seen = localStorage.getItem('retrogames:gravel-voice-hints') || '' } catch { /* private mode */ }
            if (!seen) { try { localStorage.setItem('retrogames:gravel-voice-hints', '1') } catch { /* private mode */ } setVoiceHints(true) }
            setVoiceUi({ label: 'LISTENING' })
        }
        const voiceOff = () => {
            voiceCtl.on = false
            if (voiceCtl.listen) { voiceCtl.listen.stop(); voiceCtl.listen = null }
            voiceCtl.okT = 0
            setVoiceUi(null)
        }
        voiceToggleRef.current = () => { if (voiceCtl.on) voiceOff(); else voiceOn() }

        const beginOnline = (seed, slots) => {
            // roster frozen at kickoff: which slots are humans decides the crew
            const roster = (Array.isArray(slots) && slots.length >= 2 ? slots.slice(0, SEATS) : [0, 1]).map((s) => s | 0)
            ls.reset(); mirrors.forEach((mm) => mm.clear())
            net.live = roster
            net.seat = seatOf(net.role, net.room && net.room.yourSlot != null ? net.room.yourSlot : null)
            ls.setPeers(roster.filter((s) => s !== net.seat))
            net.mode = true; net.frozen = false; net.stall = 0
            clearKeys()
            voiceOff() // #1771: orders are solo law — an online shift closes the mic
            seatsRef.current = roster.length
            partnerHumanRef.current = false
            seedRef.current = (seed >>> 0) || 1
            gsRef.current = createGame(seedRef.current, roster.length)
            emittersRef.current = freshEmitters()
            setScreen('play')
            setNetSeatUi(net.seat)
            specRef.current.players = roster.length
            playFx({ k: 'start' })
            const machine = ['YOU HAVE THE DIGGER', 'YOU HAVE THE TRUCK', 'YOU HAVE THE CONSOLE'][net.seat]
            sayYard(roster.length >= 3 ? `3P CREW — ${machine}` : machine)
        }
        const netAbandon = (msg) => {
            if (!net.mode || net.frozen) return
            net.frozen = true
            sayYard(msg)
        }
        const netReturn = () => {
            net.mode = false; net.frozen = false; net.stall = 0; net.live = null
            setNetSeatUi(0)
            if (net.role === 'host') { if (net.room) { try { net.room.setPhase('waiting') } catch { /* gone */ } } }
            else { net.active = false; if (net.room) { try { net.room.reset() } catch { /* gone */ } } }
            pushNetUi()
            startAttract()
        }
        if (net.active) {
            const lobby = createLobby({
                slug: 'gravel-yard',
                cap: SEATS,
                relay: relayFromQuery(window.location.search),
                makeTransport,
                shareRelay: !!nq.get('relay'),
                onState: (s) => { net.phase = s.phase; net.code = s.code; net.joinHref = s.joinHref; pushNetUi() },
                onJoin: () => { if (net.role === 'host') sayYard('CREW IN — DIG IN'); pushNetUi() },
                onLeave: () => { netAbandon('PARTNER LEFT THE YARD — SPACE FOR TITLE'); pushNetUi() },
                onStart: (m) => { if (net.role === 'guest') beginOnline(m.seed >>> 0, m.slots) },
                on: {
                    pad: (m) => { const s = m.s | 0; const mm = mirrors[s]; if (mm) mm.set(m.k | 0, m.p); if (s !== net.seat) ls.gotPad(m.k | 0, m.p, s) },
                    hs: (m) => { const r = ls.gotHash(m.k | 0, m.h >>> 0, m.s | 0); if (r && r.desync !== undefined) netAbandon('SIMS DIVERGED — SPACE FOR TITLE') },
                    gone: () => netAbandon('PARTNER LEFT THE YARD — SPACE FOR TITLE'),
                },
            })
            net.room = lobby.room
            if (net.role === 'host') lobby.open()
            else lobby.join(nq.get('room'))
            net.startHost = () => {
                // never start an empty room: the marquee code is the invite,
                // a seat has to be taken before the shift can begin
                if (!(lobby.room.slots.length >= 2)) { sayYard('WAITING FOR A PARTNER — SHARE THE CODE'); return false }
                const seed = hostSeed()
                const roster = lobby.room.slots.slice(0, SEATS)
                if (!lobby.start({ seed, slots: roster })) { sayYard('WAITING FOR A PARTNER — SHARE THE CODE'); return false }
                beginOnline(seed, roster)
                return true
            }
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
            if (net.mode) {
                // #1672 online, #1705 three seats: every browser executes the
                // SAME seed + pad streams. Own pad is sampled once, D ahead,
                // onto the wire; tick k runs only when every peer's pad for k
                // is in (the lockstep law); the hash boundary referees the run.
                if (net.frozen) return
                const k = g.tick
                ls.pumpTo(k + PAD_DELAY, () => wirePad(humanPad(keys1)))
                if (!ls.ready(k)) { net.stall++; if (net.stall === 90) sayYard('PARTNER LAGGING…'); return }
                net.stall = 0
                const pads = padsAt(mirrors, k)
                if (!(net.live || [0, 1, 2]).includes(2)) pads[2] = emittersRef.current[2]({ gs: g, tick: g.tick })
                stepGame(g, pads)
                recordLiveTick(pads)
                for (const f of drainFx(g)) { playFx(f); if (pumpHudRef.current) pumpHudRef.current(f) }
                if (g.tick % HASH_EVERY === 0) {
                    const r = ls.hash(g.tick, hashState(g))
                    if (r && r.desync !== undefined) netAbandon('SIMS DIVERGED — SPACE FOR TITLE')
                }
                if (g.done) { screenRef.current = 'over'; setUiScreen('over'); overAtRef.current = performance.now(); if (g.win) hudRef.current.stampT = 50; net.mode = false; voiceOff() }
                return
            }
            const pads = [{}, {}, {}]
            if (watchingRef.current) {
                // #1637 WATCH: the crew takes all three seats until a hand arrives
                for (let i = 0; i < 3; i++) pads[i] = emittersRef.current[i] ? emittersRef.current[i]({ gs: g, tick: g.tick }) : {}
            } else {
                pads[0] = humanPad(keys1)
                if (human2Active()) pads[1] = humanPad(keys2)
                for (let i = 0; i < 3; i++) {
                    if (i !== 0 && !(i === 1 && human2Active()) && modelSeatRef.current !== i) pads[i] = emittersRef.current[i]({ gs: g, tick: g.tick })
                    else if (modelSeatRef.current === i) pads[i] = {}
                }
            }
            stepGame(g, pads)
            // seat 0 is the recording stream's human; cpu streams are banked too
            recordLiveTick(pads)
            for (const f of drainFx(g)) { playFx(f); if (pumpHudRef.current) pumpHudRef.current(f) }
            if (g.done) { screenRef.current = 'over'; setUiScreen('over'); overAtRef.current = performance.now(); if (g.win) hudRef.current.stampT = 50; voiceOff(); if (watchingRef.current) { watchingRef.current = false; setWatching(false) } }
        }

        const attractTick = () => {
            const a = attractRef.current
            if (!a) return
            const pads = attractEmittersRef.current.map((em) => em({ gs: a, tick: a.tick }))
            stepGame(a, pads)
            // marquee gets the visual juice but stays silent (no radio/toast)
            for (const f of drainFx(a)) {
                if (f.k === 'digStart' || f.k === 'tip' || f.k === 'batchEnd') pumpHudRef.current(f)
            }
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
                    if (screenRef.current === 'play') liveTick()
                    else attractTick()
                }
            }
            draw(tickN)
        }
        raf = requestAnimationFrame(loop)
        // #1473: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({
            tick: gsRef.current ? gsRef.current.tick : tickN,
            score: gsRef.current ? gsRef.current.score : 0,
            done: gsRef.current ? !!gsRef.current.done : false,
            seed: gsRef.current ? gsRef.current.seed : seedRef.current,
            strikes: gsRef.current ? gsRef.current.strikes : 0,
        }))

        // ---------- drawing ----------
        const cellPx = (x, y) => [WORLD_X + x * TILE, WORLD_Y + y * TILE]

        const draw = (t) => {
            const ctx = cvs.getContext('2d')
            ctx.imageSmoothingEnabled = false
            const S = sprites()
            const g = screenRef.current === 'play' || screenRef.current === 'over' ? gsRef.current : attractRef.current
            const hud = hudRef.current
            if (hud.toastT > 0) hud.toastT--
            if (hud.radioT > 0) hud.radioT--
            if (hud.popT > 0) hud.popT--
            if (hud.popLossT > 0) hud.popLossT--
            if (hud.boardShake > 0) hud.boardShake--
            if (hud.stampT > 0) hud.stampT--
            if (hud.shake > 0) hud.shake--
            if (hud.jamFlash > 0) hud.jamFlash--
            if (hud.tipT > 0) hud.tipT--
            if (hud.pinT > 0) hud.pinT--
            if (hud.jogT > 0) hud.jogT--
            const vCtl = voiceRef.current
            if (vCtl.okT > 0) vCtl.okT--
            for (const p of hud.puffs) p.t--
            hud.puffs = hud.puffs.filter((p) => p.t > 0)
            for (const p of hud.plumes) p.t--
            hud.plumes = hud.plumes.filter((p) => p.t > 0)

            ctx.fillStyle = '#221410'
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)
            if (!g) return
            ctx.save()
            if (hud.shake > 0) ctx.translate((hud.shake % 2 ? 1 : -1) * Math.min(3, hud.shake >> 1), (hud.shake % 3 ? 1 : -1))

            // ground + fences + stations
            // #6308: open dirt cells composite the static ground overlay
            // (compacted pads, haul ruts with depth, fines spill, drifts,
            // damp runs) over the base tile, so the yard carries material
            // structure instead of one flat value sheet. Fence/bay/pile/board
            // cells never receive the overlay — their own sprites stay clean.
            const ovBlit = (x, y, px, py) => {
                ctx.drawImage(S.dirt[(x + y) % 2], px, py)
                ctx.drawImage(groundOverlay(), x * TILE, y * TILE, TILE, TILE, px, py, TILE, TILE)
            }
            for (let y = 0; y < GRID_H; y++) {
                for (let x = 0; x < GRID_W; x++) {
                    const k = cellKind(x, y)
                    const [px, py] = cellPx(x, y)
                    if (k === 'fence') {
                        // dock gap: the row-8 fence at the trailer's columns is
                        // open — the trailer parks across it, never clipped by rails
                        if (y === 8 && x >= 14 && x <= 15) ovBlit(x, y, px, py)
                        else ctx.drawImage(S.fence, px, py)
                    }
                    else if (k === 'board') {
                        // #6308: contact shadow at the post foot, kept inside the
                        // cell — row 5 is drawn after and would erase any spill
                        ctx.fillStyle = 'rgba(20,10,4,0.30)'
                        ctx.beginPath(); ctx.ellipse(px + 16, py + 30, 6, 2, 0, 0, Math.PI * 2); ctx.fill()
                        ctx.drawImage(S.board, px, py)
                    }
                    else if (k === 'dock') ovBlit(x, y, px, py) // trailer drawn below, on top of the gap
                    else if (k === 'bay') {
                        const grade = x === BAY.coarse[0] && y === BAY.coarse[1] ? 'coarse' : 'fines'
                        ctx.drawImage(S.bay[grade][Math.min(BAY_CAP, g.bays[grade])], px, py)
                    } else if (k === 'pile') {
                        const c = g.pile.find((pc) => pc.x === x && pc.y === y)
                        const u = c ? c.units : 0
                        // #12094 item 2: the two-frame 1-bit glisten swap blinks, and
                        // at phone scale a blink is noise, not wet. Frame A stays as the
                        // seam's base texture (its #10416-raised glints keep the wet read
                        // at desktop 1x); the BLINK is gone and a sheen now TRAVELS in its
                        // place — a specular head with a dark anchor slides down the
                        // sunlit (west/left) cone face once every 1.2 s, staggered per
                        // column so the seam shimmers as a wave, not a flicker. Pile-owned
                        // light, transient and local: inside the #11647 ruling (the bed
                        // keeps its grain; the pools keep the standing light). Draw-only.
                        ctx.drawImage(c && c.wet ? S.pile.wet[u] : S.pile.dry[u], px, py)
                        if (c && c.wet && u > 0) {
                            const cyc = (t + x * 9) % 72
                            if (cyc < 26) {
                                const hgt = 4 + u * 6
                                const q = cyc / 26
                                const gx = Math.round(px + 16 - 14 * q)
                                const gy = Math.round(py + 30 - hgt + hgt * q)
                                ctx.fillStyle = 'rgba(24,14,6,0.5)'
                                ctx.fillRect(gx + 1, gy + 2, 2, 1)
                                ctx.fillStyle = 'rgba(214,236,248,0.75)'
                                ctx.fillRect(gx, gy, 2, 2)
                                ctx.fillStyle = 'rgba(214,236,248,0.4)'
                                ctx.fillRect(gx + 2, gy - 2, 1, 1)
                            }
                        }
                    } else if (k === 'hopper' || k === 'console') {
                        ovBlit(x, y, px, py) // face cells belong to the plant sprite
                    } else ovBlit(x, y, px, py)
                }
            }

            // #8266 golden-hour wash: warm rakes in from the west over the pile
            // face, shade gathers cool toward the dock. Ground plane only —
            // sprites keep their own colour, so machines stay crisp.
            // #9306 art pass: the old stops (0.13 warm / 0.13 cool, clear by
            // mid-yard) averaged into flat noon at play scale — the wash is the
            // yard's light direction, so it now carries: a stronger warm rake
            // that reaches past mid-yard before handing over to a deeper cool
            // shade at the dock. Same palette language, readable in five seconds.
            // #10397 art pass: at 1x the 0.22/0.08/0.20 stops still averaged to
            // flat midday tan — the rake now carries a saturated amber over the
            // pile face, stays warm past mid-yard, and hands over to a deep cool
            // shade at the dock, so the declared golden hour reads at play scale.
            const wash = ctx.createLinearGradient(WORLD_X, WORLD_Y, WORLD_X + GRID_W * TILE, WORLD_Y)
            wash.addColorStop(0, 'rgba(255,152,56,0.42)')
            wash.addColorStop(0.5, 'rgba(255,180,96,0.20)')
            wash.addColorStop(1, 'rgba(40,30,44,0.38)')
            ctx.fillStyle = wash
            ctx.fillRect(WORLD_X, WORLD_Y, GRID_W * TILE, GRID_H * TILE)

            // customer trailer parked across the row-8 fence gap — drawn on
            // top of the ground so no fence post or rail can slice it
            // #6308: wheel contact + a pressed pool, so the trailer sits, not floats
            const tX = WORLD_X + 14 * TILE, tY = WORLD_Y + 7 * TILE
            sunCast(ctx, tX + 2, tY + 58, 60, 26, 0.30) // #8266/#9306 long shade east of the trailer
            ctx.fillStyle = 'rgba(20,10,4,0.20)'
            ctx.fillRect(tX + 2, tY + 60, 60, 4)
            ctx.fillStyle = 'rgba(20,10,4,0.30)'
            for (const wx of [tX + 10, tX + 54]) {
                ctx.beginPath(); ctx.ellipse(wx, tY + 61, 8, 2, 0, 0, Math.PI * 2); ctx.fill()
            }
            ctx.drawImage(S.trailer, tX, tY)

            // the plant shudders while running
            const plantX = WORLD_X + 7 * TILE
            const plantY = WORLD_Y + 1 * TILE + (g.plant.running && !g.plant.jammed ? Math.floor(t / 3) % 2 : 0)
            // #6308: the plant stands on the yard — contact pool + leg blobs at a
            // FIXED base, so the shaker jitter rides above while the shadow stays put
            const baseY = WORLD_Y + 1 * TILE + 64
            ctx.fillStyle = 'rgba(20,10,4,0.16)'
            ctx.fillRect(plantX + 4, baseY - 6, 88, 8)
            ctx.fillStyle = 'rgba(20,10,4,0.30)'
            for (const lx of [plantX + 12, plantX + 44, plantX + 80]) {
                ctx.beginPath(); ctx.ellipse(lx, baseY - 1, 7, 3, 0, 0, Math.PI * 2); ctx.fill()
            }
            sunCast(ctx, plantX + 8, baseY - 4, 80, 38, 0.32) // #8266/#9306 the plant's shade across the apron
            ctx.drawImage(S.plant, plantX, plantY)
            // #1390 shaker life: stones bounce on the deck while it runs...
            if (g.plant.running && !g.plant.jammed) {
                for (let i = 0; i < 5; i++) {
                    const ph = [0, 2, 3, 1, 0][Math.floor((t + i * 4) / 3) % 5]
                    ctx.fillStyle = i % 2 ? PAL_DECK_A : PAL_DECK_B
                    ctx.fillRect(plantX + 10 + i * 15, plantY + 3 - ph, 2, 2)
                }
            }
            // ...grey smoke puffs off the stack while jammed...
            if (g.plant.jammed) {
                for (let k = 0; k < 3; k++) {
                    const age = (t + k * 8) % 24
                    ctx.globalAlpha = 0.5 - age / 60
                    ctx.fillStyle = '#9a9a9a'
                    ctx.beginPath(); ctx.arc(plantX + 12 + k + Math.floor(age / 4), plantY - 2 - age, 2 + age / 8, 0, Math.PI * 2); ctx.fill()
                }
                ctx.globalAlpha = 1
            }
            // #12094: jog kick — the shaker takes a hit: deck stones bounce out
            // of phase and dust pops off the screen feet. Same 1px pixel language
            // as the running-deck stones and the jam smoke; ~0.37 s.
            if (hud.jogT > 0) {
                for (let i = 0; i < 5; i++) {
                    const ph = [1, 3, 2, 0, 1][(Math.floor(hud.jogT / 2) + i) % 5]
                    ctx.fillStyle = i % 2 ? PAL_DECK_A : PAL_DECK_B
                    ctx.fillRect(plantX + 10 + i * 15, plantY + 2 - ph, 2, 2)
                }
                for (let i = 0; i < 2; i++) {
                    const age = 22 - hud.jogT + i * 5 // 0..22, staggered
                    if (age < 0) continue
                    ctx.globalAlpha = Math.max(0, 0.45 - age / 48)
                    ctx.fillStyle = '#b9a58a'
                    ctx.beginPath(); ctx.arc(plantX + (i ? 88 : 6) + (i ? age / 3 : -age / 4), baseY - 6 - age, 1.5 + age / 10, 0, Math.PI * 2); ctx.fill()
                }
                ctx.globalAlpha = 1
            }
            // ...and a discharge plume sized to the batch, coarse top / fines low
            for (const pl of hud.plumes) {
                const p = 1 - pl.t / 28
                for (let i = 0; i < 8; i++) {
                    const isC = i < pl.c && pl.c >= pl.f
                    if (i >= Math.max(pl.c, pl.f)) break
                    const bayC = isC ? BAY.coarse : BAY.fines
                    const [sx2, sy2] = [plantX + 90, plantY + (isC ? 26 : 42)]
                    const [tx2, ty2] = cellPx(bayC[0], bayC[1])
                    // #12094 item 2: the 2x2 grade-colored dot died at phone scale —
                    // fines #c8a878 IS the dirt bed color and coarse #8d7a60 sits in
                    // the shadow tones, so at 0.76x the whole plume read as nothing.
                    // Same 8-arc language, but each grain is now an outlined pellet in
                    // the yard's own pixel grammar: a full 1px dark outline (the gauge
                    // convention's shade side, wrapped all the way round so the grain
                    // separates from bed AND sky), the grade core, and a 1px sunlit
                    // specular top-left. The arc rides higher (10 -> 14) so the sweep
                    // reads as a plume, not a smear, inside a ~360px band. Stride 0.045
                    // (was 0.07) keeps the grains touching at mid-arc so the sweep reads
                    // as a stream, not a dotted line. Draw-only: same ticks, same cap.
                    const q = Math.min(1, p * 1.4 - i * 0.045)
                    if (q <= 0) continue
                    const ax = Math.round(sx2 + (tx2 + 14 - sx2) * q)
                    const ay = Math.round(sy2 + (ty2 + 14 - sy2) * q - Math.sin(q * Math.PI) * 14)
                    ctx.fillStyle = isC ? '#3a2c1c' : '#5c4830'
                    ctx.fillRect(ax - 1, ay - 1, 5, 5)
                    ctx.fillStyle = isC ? '#8d7a60' : '#c8a878'
                    ctx.fillRect(ax, ay, 3, 3)
                    ctx.fillStyle = isC ? '#d8c49a' : '#f4e0b4'
                    ctx.fillRect(ax, ay, 1, 1)
                }
            }
            // #7026 art pass: gauge bezel. The plant gauges were flat #120c08
            // slabs — with an empty hopper the meter read as a missing-sprite
            // hole in the dirt. Inset well + sunlit top-left rim + shaded
            // bottom-right rim + scale ticks: a gauge at rest reads as a dial.
            const gauge = (x, y, w, h, ticks = 0) => {
                ctx.fillStyle = '#3a2c20'
                ctx.fillRect(x - 2, y - 2, w + 4, h + 4)
                ctx.fillStyle = '#120c08'
                ctx.fillRect(x, y, w, h)
                ctx.fillStyle = 'rgba(255,214,140,0.30)'
                ctx.fillRect(x - 2, y - 2, w + 4, 1)
                ctx.fillRect(x - 2, y - 2, 1, h + 4)
                ctx.fillStyle = 'rgba(0,0,0,0.45)'
                ctx.fillRect(x - 2, y + h + 1, w + 4, 1)
                ctx.fillRect(x + w + 1, y - 2, 1, h + 4)
                ctx.fillStyle = 'rgba(240,232,208,0.35)'
                for (let i = 1; i <= ticks; i++) ctx.fillRect(x + Math.round((w * i) / (ticks + 1)), y + 1, 1, 1)
            }
            // gate dial on the console face
            {
                const [cx, cy] = cellPx(CONSOLE_FRONT[0], CONSOLE_FRONT[1])
                gauge(cx + 4, cy + 2, 24, 10)
                ctx.fillStyle = g.plant.gate === 'wide' ? '#58d048' : g.plant.gate === 'medium' ? '#f8d038' : '#f09030'
                ctx.font = '6px "Press Start 2P", monospace'
                ctx.fillText(g.plant.gate === 'wide' ? 'WIDE' : g.plant.gate === 'medium' ? 'MED' : 'NARO', cx + 5, cy + 9)
            }
            // hopper fill meter on the funnel face
            {
                const [hx, hy] = cellPx(HOPPER_FRONT[0], HOPPER_FRONT[1])
                gauge(hx + 4, hy + 20, 24, 8, 3)
                ctx.fillStyle = g.plant.hopperWet > 0 ? '#58a8d8' : '#c8b890'
                ctx.fillRect(hx + 5, hy + 21 + (6 - Math.min(6, g.plant.hopper)), 22, Math.min(6, g.plant.hopper))
                if (g.plant.running) {
                    const frac = Math.min(1, g.plant.t / (120 + 15 * g.plant.batch))
                    gauge(hx + 4, hy + 12, 24, 4)
                    ctx.fillStyle = '#58d048'; ctx.fillRect(hx + 5, hy + 13, Math.round(22 * frac), 2)
                }
                if (g.plant.jammed) {
                    ctx.fillStyle = hud.jamFlash > 0 && Math.floor(t / 4) % 2 ? '#ff5040' : '#c02018'
                    ctx.font = '7px "Press Start 2P", monospace'
                    ctx.fillText('JAM x' + g.plant.jamNeed, hx - 4, hy + 8)
                }
            }

            // work-spot hints (always visible; they teach the chain)
            const hint = (x, y, col) => {
                const [px, py] = cellPx(x, y)
                ctx.fillStyle = col
                ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4)
            }
            const dim = 'rgba(255,210,90,0.10)'
            hint(HOPPER_STAND[0], HOPPER_STAND[1], dim)
            hint(CONSOLE_STAND[0], CONSOLE_STAND[1], dim)
            hint(BAY_LOAD.coarse[0], BAY_LOAD.coarse[1], dim)
            hint(BAY_LOAD.fines[0], BAY_LOAD.fines[1], dim)
            for (const [dx2, dy2] of DOCK_SPOTS) hint(dx2, dy2, dim)
            hint(BOARD[0] - 1, BOARD[1], dim) // #1759: the pin stand — park here, face the board, tap A

            // dust puffs behind rolling machines (juice only)
            if (screenRef.current === 'play' && Math.random() < 0.25) {
                const m = Math.random() < 0.5 ? g.digger : g.truck
                if (m.moveCd > 2) {
                    const [px, py] = cellPx(m.x, m.y)
                    ctx.fillStyle = 'rgba(200,170,130,0.25)'
                    ctx.beginPath(); ctx.arc(px + 16 + (Math.random() * 8 - 4), py + 24 + (Math.random() * 4 - 2), 3 + Math.random() * 2, 0, Math.PI * 2); ctx.fill()
                }
            }

            // #1390 bite-dust: a puff bursts over the pile cell being dug
            for (const pf of hud.puffs) {
                const [px, py] = cellPx(pf.x, pf.y)
                const a = pf.t / 22
                ctx.globalAlpha = a * 0.5
                ctx.fillStyle = '#c8a878'
                for (let i = 0; i < 4; i++) {
                    ctx.beginPath()
                    ctx.arc(px + 16 + (i - 1.5) * 6 * (1.3 - a), py + 20 - (22 - pf.t) * 0.8 - (i % 2) * 4, 2 + (1 - a) * 2, 0, Math.PI * 2)
                    ctx.fill()
                }
                ctx.globalAlpha = 1
            }

            // machines (sprites face right; rotate to facing)
            const ROTS = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }
            const drawMachine = (m, sprite, w, h, extra) => {
                const cx = WORLD_X + m.x * TILE + TILE / 2
                const cy = WORLD_Y + m.y * TILE + TILE / 2
                // #6308: contact shadow under the tracks — drawn unrotated, so it
                // stays on the ground whatever way the machine faces
                ctx.fillStyle = 'rgba(20,10,4,0.25)'
                ctx.beginPath(); ctx.ellipse(cx, cy + h / 2 - 2, w / 2 - 3, 3.5, 0, 0, Math.PI * 2); ctx.fill()
                // #13159 art pass: len 18 barely cleared the tracks, so the
                // machines had no long east shade while the plant/trailer did —
                // now every machine throws the same low-sun skew east
                sunCast(ctx, cx - w / 2 + 5, cy + h / 2 - 5, w - 10, 26, 0.30) // #8266/#9306 sun-side shade under the tracks
                ctx.save()
                ctx.translate(cx, cy)
                ctx.rotate(ROTS[m.face] || 0)
                const wob = m.moveCd > 0 && m.job === null ? (Math.floor(t / 5) % 2) : 0
                ctx.drawImage(sprite[wob], -w / 2, -h / 2)
                if (extra) extra(ctx)
                ctx.restore()
            }
            drawMachine(g.digger, g.digger.job && g.digger.job.kind === 'dig'
                ? [S.diggerDig[digSwingFrame(g.digger.job.t)]] : S.digger, 40, 30)
            // bucket indicator above the digger (count, wet tint)
            {
                const [px, py] = cellPx(g.digger.x, g.digger.y)
                if (g.digger.bucket > 0) {
                    ctx.fillStyle = g.digger.wet > 0 ? '#58a8d8' : '#c8b890'
                    for (let i = 0; i < g.digger.bucket; i++) ctx.fillRect(px + 8 + i * 6, py - 4, 5, 5)
                }
            }
            const tipK = hud.tipT > 0 ? tipSeqFrame(TIP_TICKS - hud.tipT) : -1
            drawMachine(g.truck, tipK >= 0 ? S.truckTip : S.truck, 42, 26, (ctx) => {
                if (g.truck.bed > 0 && tipK < 1) { // load rides until the bed gets steep
                    ctx.drawImage(S.bedLoad[g.truck.bed - 1], -12, -12)
                    if (g.bedGrade === 'fines') { ctx.fillStyle = '#e0c898'; ctx.fillRect(-10, -13, 20, 2) }
                }
            })

            ctx.restore()

            // ---------- HUD top bar ----------
            ctx.fillStyle = '#2c1c12'
            ctx.fillRect(0, 0, CANVAS_W, 42)
            ctx.fillStyle = '#e8b020'
            ctx.fillRect(0, 42, CANVAS_W, 2)
            ctx.font = '9px "Press Start 2P", monospace'
            ctx.fillStyle = Math.floor(t / 40) % 2 ? '#ffd048' : '#e8b020'
            ctx.fillText('GRAVEL', 6, 12)
            ctx.fillStyle = '#e8d8b0'
            ctx.fillText('YARD', 6, 24)
            const remain = Math.max(0, SHIFT_TICKS - g.tick)
            const mm = Math.floor(remain / 3600), ss = Math.floor((remain % 3600) / 60)
            ctx.fillStyle = remain < 1800 && Math.floor(t / 20) % 2 ? '#ff5252' : '#fff4d0'
            ctx.fillText(`${mm}:${ss < 10 ? '0' : ''}${ss}`, 6, 37)
            ctx.fillStyle = hud.popT > 0 ? '#ffe082' : '#fff4d0'
            ctx.fillText(`${g.score}C`, 120, 12)
            if (hud.popT > 0 && hud.popCents > 0) { // cents ticker floats up off the score
                ctx.font = '8px "Press Start 2P", monospace'
                ctx.globalAlpha = Math.min(1, hud.popT / 12)
                ctx.fillStyle = '#7ae07a'
                ctx.fillText(`+${hud.popCents}C`, 158, 12 - (26 - hud.popT) * 0.45)
                ctx.globalAlpha = 1
                ctx.font = '9px "Press Start 2P", monospace'
            }
            if (hud.popLossT > 0 && hud.popLossC > 0) { // #6349: the yard's charge floats up in red beside the ticker
                ctx.font = '8px "Press Start 2P", monospace'
                ctx.globalAlpha = Math.min(1, hud.popLossT / 12)
                ctx.fillStyle = '#ff5252'
                let lx = 158
                if (hud.popT > 0 && hud.popCents > 0) lx += ctx.measureText(`+${hud.popCents}C`).width + 6
                ctx.fillText(`-${hud.popLossC}C`, lx, 12 - (26 - hud.popLossT) * 0.45)
                ctx.globalAlpha = 1
                ctx.font = '9px "Press Start 2P", monospace'
            }
            ctx.fillStyle = '#d8c49a'
            ctx.fillText(`GOAL ${QUOTA}C`, 120, 24)
            for (let i = 0; i < MAX_STRIKES; i++) {
                ctx.fillStyle = i < g.strikes ? '#ff5252' : '#3a281c'
                ctx.fillRect(120 + i * 12, 30, 8, 8)
            }
            // order cards (they rattle when the gate refuses a load)
            const bx = hud.boardShake > 0 ? (hud.boardShake % 2 ? 2 : -2) : 0
            g.orders.slice(0, 2).forEach((o, i) => {
                const ox = 210 + i * 78 + bx, oy = 4
                ctx.fillStyle = '#120c08'; ctx.fillRect(ox, oy, 72, 30)
                ctx.fillStyle = GRADE_COLOR[o.grade]; ctx.fillRect(ox + 2, oy + 2, 8, 8)
                ctx.fillStyle = '#fff4d0'
                ctx.font = '6px "Press Start 2P", monospace'
                ctx.fillText(o.grade === 'coarse' ? 'COARSE' : 'FINES', ox + 13, oy + 9)
                ctx.fillText(`x${o.units}`, ox + 52, oy + 9)
                const frac = Math.max(0, o.left / o.total)
                ctx.fillStyle = '#2c1c12'; ctx.fillRect(ox + 2, oy + 20, 68, 5)
                ctx.fillStyle = frac > 0.5 ? '#58d048' : frac > 0.25 ? '#f8d038' : '#f05030'
                ctx.fillRect(ox + 2, oy + 20, Math.round(68 * frac), 5)
                if (g.pin === o.id) { // #1759: pinned order — gold frame + thumbtack
                    ctx.strokeStyle = (Math.floor(t / 8) % 2 || hud.pinT > 0) ? '#ffd048' : '#8a6c18'
                    ctx.lineWidth = 1
                    ctx.strokeRect(ox + 0.5, oy + 0.5, 71, 29)
                    ctx.fillStyle = '#ffd048'
                    ctx.fillRect(ox + 62, oy + 11, 7, 3) // pin head
                    ctx.fillRect(ox + 64, oy + 14, 2, 5) // pin needle
                }
            })

            // gate-state icon (#1390): an aperture preview of the screen's gate
            {
                const gx = 396, gy = 8
                ctx.font = '6px "Press Start 2P", monospace'
                ctx.fillStyle = '#d8c49a'
                ctx.fillText('GATE', gx, gy + 4)
                ctx.fillStyle = '#e8d8b0'
                ctx.beginPath()
                ctx.moveTo(gx, gy + 8); ctx.lineTo(gx + 18, gy + 8); ctx.lineTo(gx + 12, gy + 18); ctx.lineTo(gx + 6, gy + 18)
                ctx.closePath(); ctx.fill()
                const slotW = g.plant.gate === 'wide' ? 7 : g.plant.gate === 'medium' ? 4 : 2
                ctx.fillStyle = '#120c08'; ctx.fillRect(gx + 9 - (slotW >> 1), gy + 16, slotW, 3)
                ctx.fillStyle = g.plant.running ? '#58d048' : '#3a281c'
                ctx.fillRect(gx + 9 - (slotW >> 1), gy + 17, Math.max(1, slotW - 1), 1)
                ctx.fillStyle = '#d8c49a'
                ctx.fillText(g.plant.gate === 'wide' ? 'WIDE' : g.plant.gate === 'medium' ? 'MED' : 'NARO', gx + 22, gy + 18)
            }

            // #6358: waste + what the yard took — the #6349 charge finally has a visible
            // ledger. Lives in the free pocket right of the logo: the DOM #1637 WATCH pill
            // owns the right edge of this bar (it is a DOM overlay over the canvas), so the
            // readout must not sit under it.
            ctx.font = '6px "Press Start 2P", monospace'
            ctx.fillStyle = '#d8c49a'
            ctx.fillText(`WASTE ${g.wasted}`, 46, 12)
            ctx.fillStyle = g.spillPaid > 0 ? '#ff8a70' : '#8a6c4a'
            ctx.fillText(`PAID ${g.spillPaid}C`, 46, 24)

            // radio banner
            if (hud.radioT > 0 && hud.radio) {
                ctx.font = '7px "Press Start 2P", monospace'
                const txt = `${hud.radio.who}: ${hud.radio.text}`
                const w = ctx.measureText(txt).width
                ctx.fillStyle = 'rgba(18,10,6,0.9)'
                ctx.fillRect(CANVAS_W / 2 - w / 2 - 8, CANVAS_H - 34, w + 16, 16)
                ctx.fillStyle = '#7ae07a'
                ctx.fillText(txt, CANVAS_W / 2 - w / 2, CANVAS_H - 23)
                ctx.fillStyle = hud.radioT > 140 ? '#ffd048' : 'rgba(255,208,72,0.4)'
                ctx.fillRect(CANVAS_W / 2 - w / 2 - 8, CANVAS_H - 20, (w + 16) * Math.min(1, hud.radioT / 170), 2)
            }

            // #1771 heard-order banner: what the foreman said, and whether the
            // yard took it — the ART rule's single unmistakable message.
            if (vCtl.okT > 0 && vCtl.said && (screenRef.current === 'play')) {
                ctx.font = '7px "Press Start 2P", monospace'
                const msg = `${vCtl.ok ? '“' + vCtl.said + '” → ' + vCtl.label : 'NOTED: ' + (vCtl.why || 'NO ORDER')}`
                const w2 = ctx.measureText(msg).width
                ctx.globalAlpha = Math.min(1, vCtl.okT / 40)
                ctx.fillStyle = 'rgba(18,10,6,0.9)'
                ctx.fillRect(CANVAS_W / 2 - w2 / 2 - 8, CANVAS_H - 54, w2 + 16, 16)
                ctx.fillStyle = vCtl.ok ? '#ffd048' : '#ff8a70'
                ctx.fillText(msg, CANVAS_W / 2 - w2 / 2, CANVAS_H - 43)
                ctx.globalAlpha = 1
            }

            // toast: the yard's announcements — seat intros, crew events, the
            // lag callout. #1726: these were set but never drawn, so the whole
            // crew channel was silent on every box.
            if (hud.toastT > 0 && hud.toast) {
                ctx.font = '7px "Press Start 2P", monospace'
                const tw = ctx.measureText(hud.toast).width
                ctx.globalAlpha = Math.min(1, hud.toastT / 30)
                ctx.fillStyle = 'rgba(18,10,6,0.9)'
                ctx.fillRect(CANVAS_W / 2 - tw / 2 - 8, 48, tw + 16, 16)
                ctx.fillStyle = '#ffd048'
                ctx.fillText(hud.toast, CANVAS_W / 2 - tw / 2, 59)
                ctx.globalAlpha = 1
            }

            // bottom strip
            ctx.fillStyle = '#2c1c12'
            ctx.fillRect(0, CANVAS_H - 12, CANVAS_W, 12)
            ctx.font = '6px "Press Start 2P", monospace'
            ctx.fillStyle = '#c8a878'
            const legend = ['DIG', 'TRK', 'OPR']
            const seatTags = legend.slice(0, Math.max(3, g.seats)).map((n, i) => {
                if (i === 0) return n + ' YOU'
                if (i === 1) return n + (human2Active() && screenRef.current === 'play' ? ' YOU' : ' CPU')
                return n + ' CPU'
            }).join('  ')
            ctx.fillText(seatTags, 6, CANVAS_H - 4)
            ctx.fillText('SPACE WORK  B DUMP/TIP', 340, CANVAS_H - 4)

            // ---------- screens ----------
            const sc = screenRef.current
            if (sc !== 'play' && sc !== 'over') {
                ctx.fillStyle = 'rgba(18,11,6,0.62)'
                ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)
            }
            if (sc === 'attract') {
                ctx.textAlign = 'center'
                // golden-hour glow behind the title — the yard's sun-warmth
                const glow = ctx.createRadialGradient(CANVAS_W / 2, 96, 10, CANVAS_W / 2, 96, 210)
                glow.addColorStop(0, 'rgba(255,190,90,0.28)')
                glow.addColorStop(1, 'rgba(255,190,90,0)')
                ctx.fillStyle = glow
                ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)
                // #6308 value hierarchy: every text group sits on its own sign
                // plate, so the title, the cycling message and the footer never
                // compete with the shed, the dirt or a roaming machine behind
                // them. Plates are the site's own language — flat fill, one
                // rule of lit edge — sized to the glyphs they carry.
                const plate = (w, y, h) => {
                    const x = Math.round(CANVAS_W / 2 - w / 2)
                    ctx.fillStyle = '#221409'
                    ctx.fillRect(x, y, w, h)
                    ctx.fillStyle = '#66431f'
                    ctx.fillRect(x, y, w, 1)
                    ctx.fillRect(x, y + h - 1, w, 1)
                    ctx.fillRect(x, y, 1, h)
                    ctx.fillRect(x + w - 1, y, 1, h)
                }
                ctx.font = '16px "Press Start 2P", monospace'
                plate(Math.ceil(ctx.measureText('GRAVEL').width) + 28, 62, 54)
                ctx.fillStyle = '#241608'
                ctx.fillText('GRAVEL', CANVAS_W / 2 + 1, 85)
                ctx.fillText('YARD', CANVAS_W / 2 + 1, 107)
                ctx.fillStyle = Math.floor(t / 24) % 2 ? '#ffd048' : '#eab020'
                ctx.fillText('GRAVEL', CANVAS_W / 2, 84)
                ctx.fillStyle = '#e8d8b0'
                ctx.fillText('YARD', CANVAS_W / 2, 106)
                ctx.font = '7px "Press Start 2P", monospace'
                const msg = ATTRACT_MSGS[Math.floor(t / 150) % ATTRACT_MSGS.length]
                plate(Math.ceil(ctx.measureText(msg).width) + 24, 130, 18)
                ctx.fillStyle = '#fff4d0'
                ctx.fillText(msg, CANVAS_W / 2, 142)
                // #1654: every pilot advertises its guide on the title (and the
                // crew exists offline only — the wire is the online guide).
                // #6308: hint + prompt live on one footer plate, low and clear
                // of the yard, instead of floating over whatever drives by.
                const prompt = 'PRESS ANY KEY  /  TAP'
                const footW = Math.ceil(ctx.measureText(!netRef.current.active ? WATCH_ATTRACT_HINT : prompt).width) + 28
                plate(Math.max(footW, Math.ceil(ctx.measureText(prompt).width) + 28), 298, 34)
                if (!netRef.current.active) { ctx.fillStyle = '#74c298'; ctx.fillText(WATCH_ATTRACT_HINT, CANVAS_W / 2, 312) }
                if (Math.floor(t / 32) % 2) { ctx.fillStyle = '#7ef058'; ctx.fillText(prompt, CANVAS_W / 2, 326) }
                ctx.textAlign = 'left'
            } else if (sc === 'select') {
                ctx.textAlign = 'center'
                ctx.font = '10px "Press Start 2P", monospace'
                ctx.fillStyle = '#ffd048'
                ctx.fillText('HOW MANY HANDS?', CANVAS_W / 2, 76)
                const names = ['DIGGER', '+TRUCK', '+OPER']
                for (let n = 1; n <= 3; n++) {
                    const px = CANVAS_W / 2 - 72 + (n - 1) * 52
                    ctx.fillStyle = n === selectRef.current ? '#e8b020' : '#4a3418'
                    ctx.fillRect(px, 92, 40, 28)
                    ctx.fillStyle = n === selectRef.current ? '#241812' : '#d8c49a'
                    ctx.font = '9px "Press Start 2P", monospace'
                    ctx.fillText(String(n), px + 15, 112)
                    ctx.font = '5px "Press Start 2P", monospace'
                    ctx.fillStyle = n === selectRef.current ? '#fff4d0' : '#d8c49a'
                    ctx.fillText(names[n - 1], px + 2, 132)
                }
                ctx.font = '7px "Press Start 2P", monospace'
                ctx.fillStyle = '#e8d8b0'
                ctx.fillText('ARROWS PICK   SPACE START', CANVAS_W / 2, 158)
                ctx.fillStyle = partnerHumanRef.current ? '#58d048' : '#d8c49a'
                ctx.fillText(`P: TRUCK SEAT ${partnerHumanRef.current ? 'HUMAN (WASD F/G)' : 'CPU'}`, CANVAS_W / 2, 174)
                ctx.fillStyle = '#c8a878'
                ctx.fillText('UNFILLED SEATS RUN BY THE CREW (CPU)', CANVAS_W / 2, 192)
                ctx.textAlign = 'left'
            } else if (sc === 'over') {
                const g2 = gsRef.current
                ctx.fillStyle = 'rgba(18,11,6,0.62)'
                ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)
                ctx.textAlign = 'center'
                ctx.font = '12px "Press Start 2P", monospace'
                ctx.fillStyle = g2.win ? '#58d048' : '#ff5252'
                ctx.fillText(g2.win ? 'CLEAN SHIFT!' : g2.strikes >= MAX_STRIKES ? 'YARD RUINED' : 'SHIFT OVER', CANVAS_W / 2, 92)
                ctx.font = '8px "Press Start 2P", monospace'
                ctx.fillStyle = '#fff4d0'
                ctx.fillText(`${g2.score}C OF ${QUOTA}   HAULED ${g2.delivered}`, CANVAS_W / 2, 118)
                ctx.fillStyle = '#e8d8b0'
                ctx.fillText(g2.win ? 'THE FOREMAN NODS' : `GOAL WAS ${QUOTA}C${g2.strikes >= MAX_STRIKES ? ' - THREE REFUSALS' : ''}`, CANVAS_W / 2, 136)
                if (g2.wasted > 0) { // #6358: the yard's ledger — what was dumped and what it cost
                    ctx.fillStyle = '#ff8a70'
                    ctx.fillText(`WASTED ${g2.wasted}  PAID ${g2.spillPaid}C`, CANVAS_W / 2, 152)
                }
                if (Math.floor(t / 30) % 2) { ctx.fillStyle = '#ffd048'; ctx.fillText('SPACE FOR THE NEXT SHIFT', CANVAS_W / 2, 166) }
                if (g2.win && hud.stampT > 0) { // #1306 the foreman's stamp slams in
                    const age = 50 - hud.stampT
                    const k = age < 8 ? 2.4 - 1.4 * (age / 8) : 1
                    ctx.save()
                    ctx.translate(CANVAS_W / 2 + 96, 214)
                    ctx.rotate(-0.14)
                    ctx.scale(k, k)
                    ctx.globalAlpha = age < 4 ? 0.35 + age * 0.16 : 1
                    ctx.strokeStyle = '#e04838'; ctx.lineWidth = 3
                    ctx.strokeRect(-74, -18, 148, 36)
                    ctx.lineWidth = 1.5
                    ctx.strokeRect(-69, -13, 138, 26)
                    ctx.fillStyle = '#e04838'
                    ctx.font = '12px "Press Start 2P", monospace'
                    ctx.fillText('CLEAN SHIFT', 0, 5)
                    ctx.restore()
                }
                ctx.textAlign = 'left'
            }
        }

        // ---------- DEV hooks + DebugKit ----------
        if (import.meta.env.DEV) {
            let refCache = null
            window.__gyTest = {
                state: () => simState(gsRef.current || attractRef.current || createGame(1, 1)),
                screen: () => screenRef.current,
                setScreen: (s) => { screenRef.current = s },
                start: (seed, players, human2) => startPlay(seed, players, !!human2),
                press: (field, seat = 0) => { (seat === 0 ? keys1 : keys2)[field] = true },
                release: (field, seat = 0) => { (seat === 0 ? keys1 : keys2)[field] = false },
                hash: () => simState(gsRef.current).hash,
                // #1637 WATCH probes: seat state, the shared blip log, and a
                // prover-only view (score/delivered only move when a crew works)
                watching: () => watchingRef.current,
                watchSfx: watchSfxLog,
                probe: () => {
                    const g = gsRef.current || attractRef.current || createGame(1, 1)
                    return { tick: g.tick, score: g.score, delivered: g.delivered, dx: g.digger.x, dy: g.digger.y, hopper: g.plant.hopper, done: !!g.done, win: !!g.win, screen: screenRef.current }
                },
                // #1672 online-seat probes: feed a peer pad without a relay so
                // gravelcheck can drive the lockstep path in a headless box.
                net: () => ({ active: net.active, role: net.role, seat: net.seat, mode: net.mode, frozen: net.frozen, phase: net.phase, code: net.code, stall: net.stall, slots: net.live || (net.room && net.room.slots) || [] }),
                toast: () => ({ msg: hudRef.current.toast, t: hudRef.current.toastT }),
                netReturn: () => netReturn(),
                netFeed: (seat, k, mask) => { const mm = mirrors[seat | 0]; if (mm) mm.set(k | 0, { m: mask | 0 }); if ((seat | 0) !== net.seat) ls.gotPad(k | 0, { m: mask | 0 }, seat | 0) },
                netBegin: (seed, slots) => beginOnline(seed, slots),
                netStart: () => !!(net.startHost && net.startHost()),
                // #1390 render-animation probes + deterministic staging for gravelcheck
                anim: () => {
                    const g = gsRef.current
                    if (!g) return null
                    const hud = hudRef.current
                    return {
                        boom: g.digger.job && g.digger.job.kind === 'dig' ? digSwingFrame(g.digger.job.t) : -1,
                        tip: hud.tipT > 0 ? tipSeqFrame(TIP_TICKS - hud.tipT) : -1,
                        stones: g.plant.running && !g.plant.jammed ? 1 : 0,
                        smoke: g.plant.jammed ? 1 : 0,
                        plumes: hud.plumes.length,
                        puffs: hud.puffs.length,
                    }
                },
                voice: (text) => voiceCall(text),
                voiceMode: () => ({ on: voiceCtl.on, supported: speechSupported(), q: gsRef.current ? gsRef.current.vord.length : 0, heard: voiceCtl.okT > 0 ? { said: voiceCtl.said, label: voiceCtl.label, ok: voiceCtl.ok, why: voiceCtl.why } : null }),
                // consent-free headless path: gravelcheck drives the whole
                // order chain without a microphone (voiceOn stays the real one)
                voiceOn: () => { voiceCtl.on = true; setVoiceUi({ label: 'LISTENING' }); return true },
                prime: (what) => {
                    const g = gsRef.current
                    if (!g) return false
                    if (what === 'tip') {
                        g.truck.bed = 2; g.bedGrade = 'coarse'
                        if (!g.orders.some((o) => o.grade === 'coarse')) g.orders.push({ id: 999, grade: 'coarse', units: 4, left: 1000, total: 1000 })
                        g.truck.x = DOCK_SPOTS[0][0]; g.truck.y = DOCK_SPOTS[0][1]; g.truck.face = 'left'
                        return true
                    }
                    if (what === 'batch') { g.plant.hopper = 4; g.plant.hopperWet = 0; return true }
                    if (what === 'spill') {
                        // #6349: stage the overflow charge — bays at cap, medium gate,
                        // hopper 4: the batch spills 2 coarse + 2 fines = 104C (the
                        // gravelcheck scenario). The CPU runs spill-bound batches and
                        // pays the charge — the #6349 rule, no hold.
                        g.score = 240
                        g.bays.coarse = BAY_CAP; g.bays.fines = BAY_CAP
                        g.truck.bed = BED_CAP; g.bedGrade = 'coarse' // a full bed cannot load: the bays stay at cap
                        if (!g.orders.some((o) => o.grade === 'coarse')) g.orders.push({ id: 998, grade: 'coarse', units: 6, left: 1000, total: 1000 })
                        g.plant.gate = 'medium'; g.plant.hopper = 4; g.plant.hopperWet = 0
                        return true
                    }
                    if (what === 'pin') {
                        // #1759: two same-grade orders, the YOUNGER pinned, loaded bed at
                        // the dock — a B tip must close 902 and leave 901 open.
                        g.orders = [{ id: 901, grade: 'fines', units: 4, left: 1200, total: 1200 }, { id: 902, grade: 'fines', units: 3, left: 1500, total: 1500 }]
                        g.pin = 902
                        g.truck.bed = 3; g.bedGrade = 'fines'
                        g.truck.x = DOCK_SPOTS[0][0]; g.truck.y = DOCK_SPOTS[0][1]; g.truck.face = 'left'
                        return true
                    }
                    if (what === 'cycle') {
                        // #1759: truck parked at the pin stand facing the board, two open
                        // orders, no pin — an A tap must pin 903, then 904, then clear.
                        g.orders = [{ id: 903, grade: 'coarse', units: 4, left: 1200, total: 1200 }, { id: 904, grade: 'fines', units: 3, left: 1500, total: 1500 }]
                        g.pin = null
                        g.truck.x = BOARD[0] - 1; g.truck.y = BOARD[1]; g.truck.face = 'right'
                        return true
                    }
                    if (what === 'jam') { g.plant.jammed = true; g.plant.jamNeed = 2; return true }
                    if (what === 'dig') {
                        g.digger.x = 3; g.digger.y = 3; g.digger.face = 'up'
                        const c = g.pile.find((pc) => pc.x === 3 && pc.y === 2)
                        if (c) { c.units = Math.max(1, c.units); c.wet = false }
                        return true
                    }
                    return false
                },
            }
            mountDbg({
                title: 'GRAVEL YARD',
                getState: () => {
                    const g = gsRef.current
                    if (!g) return ['no game']
                    const s = simState(g)
                    return [
                        `t=${s.tick} ${s.score}C strikes=${s.strikes} delivered=${s.delivered} done=${s.done}`,
                        `plant: gate=${s.plant.gate} hop=${s.plant.hopper}(w${s.plant.hopperWet}) run=${s.plant.running} jam=${s.plant.jammed}x${s.plant.jamNeed}`,
                        `bays C=${s.bays.coarse} F=${s.bays.fines} pile=${s.pile.map((c) => c.units).join('')}`,
                        `digger (${s.digger.x},${s.digger.y})${s.digger.face} bucket=${s.digger.bucket}(w${s.digger.wet}) ${s.digger.job || ''}`,
                        `truck (${s.truck.x},${s.truck.y})${s.truck.face} bed=${s.truck.bed}${s.truck.grade ? ' ' + s.truck.grade : ''} ${s.truck.job || ''}`,
                        `orders: ${s.orders.map((o) => `${o.grade}x${o.units} ${Math.ceil(o.left / 60)}s${o.pinned ? '[PIN]' : ''}`).join(' | ') || 'none'}`,
                    ]
                },
                actions: [
                    { label: '+100C', run: () => { if (gsRef.current) gsRef.current.score += 100 } },
                    { label: 'jam it', run: () => { if (gsRef.current) { const p = gsRef.current.plant; p.jammed = true; p.jamNeed = 2 } } },
                    { label: 'win now', run: () => { if (gsRef.current) { gsRef.current.score = QUOTA; gsRef.current.tick = SHIFT_TICKS } } },
                    { label: 'prognosis', run: () => {
                        const g = gsRef.current
                        if (!g) return 'no game'
                        if (!refCache || refCache.seed !== g.seed) refCache = { seed: g.seed, cpu: simulate(g.seed, 3) }
                        const pace = g.tick > 0 ? g.score / g.tick : 0
                        const cpuPace = refCache.cpu.score / SHIFT_TICKS
                        return `seed ${g.seed}: cpu crew finishes ${refCache.cpu.score}C; you are ${g.score}C at ${Math.round(g.tick / 60)}s — pace ${pace >= cpuPace ? 'OK' : 'BEHIND'} (need ${Math.ceil((QUOTA - g.score) / Math.max(1, (SHIFT_TICKS - g.tick) / 60))}C/min)`
                    } },
                ],
            })
        }

        return () => {
            unexposeFeedbackState()
            cancelAnimationFrame(raf)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('pointerdown', onPointer)
            if (netRef.current.room) { try { netRef.current.room.reset() } catch { /* gone */ } }
            clearKeys()
            voiceOff()
            if (import.meta.env.DEV) { unexposeGame(); unmountDbg(); delete window.__gyTest }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const game = GAMES.find((g) => g.label === 'GRAVEL YARD')

    return (
        <div className="relative flex flex-col items-center justify-center w-full h-full bg-black select-none">
            {/* #12007 scout round 1: the width-only cap letterboxed landscape
                into a 567px canvas inside a 390px shell — the HUD bar, the
                radio banner (solo's info channel) and the bottom strip all sat
                outside the viewport while the yard played. TidyBot's --shell-h
                cap (the fix lane e named for the family) scales the stage to
                the shell height too: landscape keeps the whole info layer and
                the side-layout pad frames the capped stage instead of floating
                over empty margin. Portrait and desktop keep their widths. */}
            <canvas
                ref={canvasRef}
                style={{
                    imageRendering: 'pixelated',
                    width: 'min(100%, 960px, calc((var(--shell-h) - 80px) * 512 / 344))',
                    touchAction: 'none',
                }}
                aria-label="Gravel Yard"
            />
            {paused && game && <PauseOverlay game={game} onResume={() => setPaused(false)} />}
            {/* #1726: the shared waiting room — code + QR + tap-to-copy + the
                seat roster — same look and words as every other net title. */}
            {netUi && netUi.phase !== 'racing' && (uiScreen === 'attract' || uiScreen === 'select') && (
                <Lobby
                    state={netUi}
                    title="GRAVEL YARD"
                    names={netUi.names}
                    startHint="PRESS SPACE / TAP TO START"
                    waitHint="WAITING FOR THE HOST TO START…"
                    accent={{
                        text: 'text-amber-100',
                        dim: 'text-amber-300/70',
                        live: 'border-amber-300/50 text-amber-100',
                        warn: '#ffd23f',
                        codeGlow: { textShadow: '3px 3px 0 #000' },
                        btn: 'border-amber-300/60 text-amber-100',
                        qr: '#1a120c',
                        qrFrame: '#e8b020',
                    }}
                />
            )}
            <VirtualControls secondAction={{ label: netSeatUi === 2 ? 'JOG' : 'DUMP', code: 'KeyB' }} visible={!paused && uiScreen === 'play'} />
            {uiScreen === 'play' && watching && <WatchToast className="absolute z-50" />}
            {/* #1637 WATCH — the proven crew takes all three seats; any input takes over. */}
            {uiScreen === 'play' && !paused && !netUi && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {/* #1771: the MIC pill — phones have no V key, so the pill IS the
                toggle (consent flow and all, #1287 pattern). Amber while the
                mic is open with the live order; dimmed "MIC · TAP" at rest. */}
            {(voiceUi || touchUi) && uiScreen === 'play' && !paused && (
                <button
                    type="button"
                    data-voice-coop={voiceUi ? 'on' : 'off'}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (voiceToggleRef.current) voiceToggleRef.current() }}
                    className="fixed z-[62] bottom-3 right-3 font-mono text-[10px] tracking-[0.25em] px-2 py-1 border rounded"
                    style={voiceUi
                        ? { color: '#ffd048', borderColor: 'rgba(255,208,72,0.55)', background: 'rgba(0,0,0,0.35)', cursor: 'pointer' }
                        : { color: '#a89878', borderColor: 'rgba(255,255,255,0.3)', background: 'rgba(0,0,0,0.35)', cursor: 'pointer' }}
                >
                    {voiceUi ? `MIC ON · ${voiceUi.label}` : 'MIC · TAP'}
                </button>
            )}
            {voiceHints && (
                <div
                    data-voice-hints="on"
                    className="fixed inset-0 z-[70] flex items-center justify-center"
                    style={{ background: 'rgba(12,7,4,0.9)', fontFamily: '"Press Start 2P", monospace', color: '#f0e8d0', textAlign: 'center' }}
                    onClick={() => setVoiceHints(false)}
                >
                    <div style={{ maxWidth: 440, padding: '24px 22px', border: '3px solid #e8b020', background: '#1a120c', borderRadius: 8, lineHeight: 2 }}>
                        <div style={{ fontSize: 13, color: '#ffd048', marginBottom: 12 }}>SHOUT ORDERS TO THE CREW</div>
                        {[
                            ['GATE WIDE / NARROW', 'set the screen — the chart obeys the foreman'],
                            ['RUN IT', 'start the batch on the current gate'],
                            ['JOG IT', 'knock the jam loose'],
                            ['PIN COARSE / FINES', 'the truck marks its board'],
                            ['PIN CLEAR', 'back to oldest-first'],
                        ].map(([call, what]) => (
                            <div key={call} style={{ fontSize: 9, marginBottom: 6 }}>
                                <span style={{ color: '#7ae07a' }}>“{call}”</span>
                                <span style={{ color: '#c8b890' }}> — {what}</span>
                            </div>
                        ))}
                        <div style={{ fontSize: 8, color: '#a89878', marginTop: 10 }}>V or tap the MIC pill to switch it on and off</div>
                        <button
                            type="button"
                            data-voice-hints-ok
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setVoiceHints(false) }}
                            style={{ marginTop: 14, fontFamily: 'inherit', fontSize: 10, padding: '10px 16px', background: '#e8b020', color: '#241812', border: 0, borderRadius: 4, cursor: 'pointer' }}
                        >
                            GOT IT
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
