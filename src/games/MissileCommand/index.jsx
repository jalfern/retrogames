import React, { useEffect, useRef } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { GAMES } from '../../config/games'
import { attractFrame, DIM } from './attract.js'
import { makeRun, tickMc, gunnerStep, fireAt, fireBattery, startWave, citiesAlive, attractFerry, attractSmart, winner, addScore, runBest, CITY_EVERY, REVIVE_FX_TICKS, SCREEN_WIDTH, SCREEN_HEIGHT, GROUND_Y, TABLE_LEN, NAME_LEN, NAME_HOLD, BOARD_HOLD, NAME_DEFAULT, initialsOk, cycleLetter, qualifies, insertScore, rankOf } from './sim.js'
import { exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'

// #4166 art pass — the sky is a seeded night, not a flat void (ART.md rule 3:
// "skies have gradients"; exemplars civ-v #4096, rally-codriver #4083,
// arena-archery #3875). Pure render layer: SKY_SEED is FIXED — never gs.rand,
// never Math.random — so every reload and every gameplay seed paints the same
// sky, and the sim's dice streams and byte pins are untouched. Stars keep the
// era's single-pixel language (1–2 px blocks) and breathe with a slow twinkle
// (rule 2: everything that moves animates). The grade stays deep enough that
// the pure-RGB arcade trails hold full contrast; the outer letterbox stays
// true black. Stars dodge the SCORE/WAVE rows (top-centre) and the skyline
// band, so nothing twinkles behind text or furniture.
// #5982 art pass — the sky now carries its depth instead of reading as a flat
// black void: the grade lifts toward the horizon (light source at the city
// line), a dim warm haze band hugs the ground line (city light), and the
// starfield is ~1.6x denser and brighter so every star survives the DIM 0.55
// attract overlay. All paint-only, seeded — same discipline as #4166.
const SKY_SEED = 0x19800617
const STAR_MIN_A = 0.55 // #3638 lesson: sub-0.3 alpha smears at the phone letterbox
const SKY_TOP = '#101736'
const SKY_MID = '#0a0f26'
const SKY_HORIZON = '#131c30' // slight lift toward the horizon — the light source
const skyStars = (() => {
    let s = SKY_SEED >>> 0
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
    const stars = []
    for (let i = 0; i < 150; i++) {
        const x = 4 + Math.round(rnd() * (SCREEN_WIDTH - 8))
        const y = 8 + Math.round(rnd() * (GROUND_Y - 72)) // leave the skyline band bare
        if (x > 240 && x < 560 && y < 70) continue // SCORE / WAVE rows stay clean
        const tint = rnd()
        const hot = rnd() > 0.85
        stars.push({
            x, y,
            r: hot ? 2 : 1,
            a: STAR_MIN_A + rnd() * 0.45,
            p: rnd() * Math.PI * 2,
            w: 0.05 + rnd() * 0.1,
            c: tint < 0.1 ? '#9fd0ff' : tint < 0.16 ? '#ffd9a8' : '#ffffff',
        })
    }
    return stars
})()

// The dim warm haze hugging the horizon line — city light, not a sunset. A
// low-alpha gradient so the sky reads as depth without touching the arcade
// trails' contrast (they paint on top) and without breaking the black
// letterbox below. Seeded palette, paint-only.
let horizonGrad = null
const horizonGlow = (ctx) => {
    if (!horizonGrad) {
        horizonGrad = ctx.createLinearGradient(0, GROUND_Y - 150, 0, GROUND_Y)
        horizonGrad.addColorStop(0, 'rgba(226,190,120,0)')
        horizonGrad.addColorStop(0.72, 'rgba(226,190,120,0.16)')
        horizonGrad.addColorStop(1, 'rgba(226,190,120,0.30)')
    }
    return horizonGrad
}

// #5393 art pass — the ground is texture too (rule 3). GROUND_SPECK is seeded
// once at module load (same discipline as skyStars): the band beneath the
// yellow line must not read as a pure black void, and the sky above it must
// not be re-randomized. Pure render — no dice, no sim state.
const GROUND_SEED = 0x2b1d7e19
const groundSpecks = (() => {
    let s = GROUND_SEED >>> 0
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
    const arr = []
    for (let i = 0; i < 150; i++) {
        arr.push({
            x: Math.round(rnd() * SCREEN_WIDTH),
            y: GROUND_Y + 3 + Math.round(rnd() * 40),
            w: rnd() < 0.55 ? 2 : rnd() < 0.30 ? 3 : 5,
            a: 0.22 + rnd() * 0.30,
            // #10759 — grain in earth tones, not cool grey: the band reads as
            // soil under the strata, not dust on a void.
            c: rnd() < 0.6 ? '#6a5a48' : '#8a7a5e',
        })
    }
    return arr
})()

// #10759 art pass — sediment strata for the earth band. The band under the
// yellow lip was #5393's grain over a flat near-black fill: a speckled void,
// and the screen's identity band (six towns, three batteries) stood on a
// wire. Earth now reads as earth — a warm dark base with seeded horizontal
// sediment bands in the era's brown/umber family, no new hue. Seeded once at
// module load, same discipline as skyStars/groundSpecks: paint-only, no dice,
// the hit law and the #5749 footprint boxes untouched.
const groundStrata = (() => {
    let s = 0x517a9e21 >>> 0
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
    const tones = ['#1d1712', '#241c15', '#191410', '#2a2118', '#1f1813']
    const arr = []
    let y = GROUND_Y + 9
    let i = 0
    while (y < SCREEN_HEIGHT) {
        const h = 3 + Math.round(rnd() * 6)
        arr.push({ y, h, c: tones[i % tones.length] })
        y += h
        i++
    }
    return arr
})()
let skyGrad = null
const skyGradient = (ctx) => {
    if (!skyGrad) {
        skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y)
        skyGrad.addColorStop(0, SKY_TOP)
        skyGrad.addColorStop(0.55, SKY_MID)
        skyGrad.addColorStop(0.85, SKY_HORIZON)
        skyGrad.addColorStop(1, '#0a0e1e')
    }
    return skyGrad
}

// #8376 art pass — the city row was one stamp repeated six times, and a
// burned city painted NOTHING: the skyline got an empty gap exactly where a
// wave took something. Two fixes, both paint-only (the sim hits an anchor
// radius and never sees these pixels — same law as #5749):
//   * CITY_PROFILES — six deterministic skylines. Tower heights, widths, mast
//     height and the mid tower's window columns differ per city, so the row
//     reads as six towns. Every profile stays inside the #5749 32×26
//     footprint box, so board density and the hit law are untouched.
//   * drawRuins — a dead city leaves a wasteland: charred slab, tilted broken
//     stumps, a snapped mast, slow embers. Destruction keeps red/white/charcoal
//     (#3753's language rule: construction is cyan). The sim still counts the
//     city dead and never targets it; the revive FX (#3753) rises over it.
const CITY_PROFILES = [
    { lh: 12, lw: 10, mh: 18, mw: 14, rh: 9, rw: 12, mast: 7, cols: 1 },
    { lh: 14, lw: 11, mh: 17, mw: 13, rh: 8, rw: 11, mast: 6, cols: 2 },
    { lh: 10, lw: 9, mh: 19, mw: 15, rh: 12, rw: 10, mast: 8, cols: 1 },
    { lh: 15, lw: 11, mh: 16, mw: 14, rh: 10, rw: 11, mast: 5, cols: 2 },
    { lh: 11, lw: 10, mh: 18, mw: 13, rh: 13, rw: 12, mast: 7, cols: 1 },
    { lh: 13, lw: 11, mh: 17, mw: 15, rh: 9, rw: 10, mast: 8, cols: 2 },
]

// #9203 art pass — the band was drawn at half the original's presence: a
// 32x26 town under the 0.7 letterbox is ~18px of pixel trim, and the six
// cities + three bases ARE the screen's identity band. Profiles grow to a
// 44x40 box (slab 8 tall, towers 8-19, mast to 8) so a town reads as a town
// at phone scale too. Paint-only: the sim still hits an anchor radius and
// never sees these pixels (#5749 law), and the row spacing (78px city to
// city, 120px city to silo) keeps the wider footprints clear of each other.
// Towers sit on the base slab (bottom at G-8); heights/widths come from the
// profile. Windows step up each tower from the slab line — deterministic, no
// dice, same discipline as #5393's lit windows.
const drawTown = (ctx, x, i, G, beaconOn) => {
    const P = CITY_PROFILES[i % CITY_PROFILES.length]
    const lx = x - 20
    const mx = x - 7
    const rx = x + 9
    ctx.fillStyle = '#0000ff'
    ctx.fillRect(x - 22, G - 8, 44, 8) // base slab
    ctx.fillRect(lx, G - 8 - P.lh, P.lw, P.lh) // left tower
    ctx.fillRect(mx, G - 8 - P.mh, P.mw, P.mh) // mid tower
    ctx.fillRect(rx, G - 8 - P.rh, P.rw, P.rh) // right tower
    ctx.fillStyle = '#0000a8' // shaded right faces give the masses volume
    ctx.fillRect(lx + P.lw - 4, G - 8 - P.lh, 4, P.lh)
    ctx.fillRect(mx + P.mw - 4, G - 8 - P.mh, 4, P.mh)
    ctx.fillRect(rx + P.rw - 4, G - 8 - P.rh, 4, P.rh)
    ctx.fillStyle = '#4d4dff' // rooflight edges
    ctx.fillRect(lx, G - 9 - P.lh, P.lw, 1)
    ctx.fillRect(mx, G - 9 - P.mh, P.mw, 1)
    ctx.fillRect(rx, G - 9 - P.rh, P.rw, 1)
    // mast + beacon on the mid tower; the profile's mast length varies the
    // skyline's top edge town by town. The crossbar is one stroke — at 40px
    // tall the mast carries it the way a real rooftop does.
    const mcx = mx + Math.floor(P.mw / 2)
    const mt = G - 8 - P.mh - 1
    ctx.strokeStyle = '#0000ff'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(mcx, mt)
    ctx.lineTo(mcx, mt - P.mast)
    ctx.moveTo(mcx - 2, mt - P.mast + 3)
    ctx.lineTo(mcx + 3, mt - P.mast + 3)
    ctx.stroke()
    ctx.fillStyle = beaconOn ? '#ff4040' : '#7a1010'
    ctx.fillRect(mcx - 1, mt - P.mast - 2, 2, 2)
    // lit windows: hearth rows step up each tower; `cols` adds a second
    // column to the mid tower when it is wide enough to carry one.
    ctx.fillStyle = '#ffd23d'
    for (let wy = G - 11; wy >= G - 7 - P.lh; wy -= 4) ctx.fillRect(lx + 2, wy, 3, 2)
    for (let wy = G - 11; wy >= G - 7 - P.mh; wy -= 4) {
        ctx.fillRect(mx + 2, wy, 3, 2)
        if (P.cols === 2 && P.mw >= 12) ctx.fillRect(mx + P.mw - 6, wy, 3, 2)
    }
    for (let wy = G - 11; wy >= G - 7 - P.rh; wy -= 4) ctx.fillRect(rx + 2, wy, 3, 2)
    ctx.fillStyle = '#9fd0ff' // one cool spire window on the mid tower
    ctx.fillRect(mx + 2, G - 7 - P.mh, 3, 2)
    // slab door light: one warm pixel pair at street level so the mass
    // meets the ground line with a hearth, not a cut edge.
    ctx.fillStyle = '#ffd23d'
    ctx.fillRect(mx + Math.floor(P.mw / 2) - 1, G - 4, 3, 3)
}

// The wasteland a burned city leaves. Stump heights follow the profile that
// owned the site, so a rebuilt town rises with the same silhouette it lost;
// the lean alternates sign per city. Embers beat slowly (tick/40) — a burn
// site glows, it does not blink.
const drawRuins = (ctx, x, i, G, tick) => {
    const P = CITY_PROFILES[i % CITY_PROFILES.length]
    const lean = [-0.18, 0.22, -0.3, 0.16, -0.24, 0.28][i % 6]
    ctx.fillStyle = '#26262e' // charred foundation slab
    ctx.fillRect(x - 18, G - 4, 36, 4)
    ctx.save()
    ctx.translate(x - 12, G - 4)
    ctx.rotate(lean)
    ctx.fillStyle = '#3f3f4a'
    ctx.fillRect(0, -Math.max(6, P.lh - 6), 6, Math.max(6, P.lh - 6))
    ctx.restore()
    ctx.save()
    ctx.translate(x + 1, G - 4)
    ctx.rotate(-lean * 0.8)
    ctx.fillStyle = '#33333c'
    ctx.fillRect(0, -Math.max(5, P.mh - 9), 7, Math.max(5, P.mh - 9))
    ctx.restore()
    ctx.save()
    ctx.translate(x + 10, G - 4)
    ctx.rotate(lean * 0.6)
    ctx.fillStyle = '#4a4a55'
    ctx.fillRect(0, -Math.max(4, P.rh - 5), 5, Math.max(4, P.rh - 5))
    ctx.restore()
    ctx.strokeStyle = '#55555f' // snapped mast lying across the slab
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x - 16, G - 4)
    ctx.lineTo(x - 4, G - 9)
    ctx.stroke()
    const beat = Math.floor(tick / 40) % 2 === 0
    ctx.fillStyle = beat ? '#ff4040' : '#7a1010' // slow ember, red family
    ctx.fillRect(x - 6, G - 7, 2, 2)
    ctx.fillStyle = beat ? '#ffffff' : '#aaaaaa' // and a white-hot coal
    ctx.fillRect(x + 6, G - 5, 2, 2)
    ctx.fillStyle = '#4a4a55' // scattered debris grain
    ctx.fillRect(x - 17, G - 2, 2, 1)
    ctx.fillRect(x + 14, G - 3, 2, 1)
    ctx.fillRect(x + 3, G - 2, 1, 1)
}

const MissileCommandGame = () => {
    const canvasRef = useRef(null)
    const containerRef = useRef(null)
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)
    // WATCH (#1637 b29): the React mirrors of gs.watch — the sim flag is truth.
    const [watching, setWatching] = React.useState(false)
    const [attractUi, setAttractUi] = React.useState(true)
    const attractUiRef = useRef(true)
    // #3630 slice 2: React mirror of gs.twoP — drives the DOM chrome (the
    // watch pill hides in hot-seat, where the CPU seat already owns seat 2).
    const [twoP, setTwoP] = React.useState(false)
    // #1748 consumer: RotateHint (portrait + wide canvas) lands its card dead
    // center — exactly where this title's attract copy sits. This 4:3 letterbox
    // is the rare attract-pill collision, so the centered block steps aside
    // while the hint is up; the pill itself anchors top-right and stays
    // reachable through it.
    const [rotHint, setRotHint] = React.useState(false)
    const rotHintRef = useRef(false)

    // #9540 item 6 — the book remembers: the personal best rides in a ref so
    // the draw loop reads it without a re-render, loaded once from localStorage
    // (the TidyBot convention — try/catch, private mode just keeps it in-run).
    const bestRef = useRef(0)
    const newBestRef = useRef(false) // this raid just set it — the card says so
    // #12480 — THE END ceremony, shell-side like Contra's NAME YOUR RANK (#3066):
    // the board and the AAA ritual never enter gs — no dice, no clock, the sim's
    // byte pins untouched. boardRef is the cabinet's table (top TABLE_LEN, sorted,
    // persisted on its own key); nameRef is the standing ask ({ letters, slot,
    // ticks }); signedRef is the signed board reading; askedRef keeps ONE ask
    // per raid — the cabinet does not ask twice for the same run.
    const boardRef = useRef([])
    const nameRef = useRef(null)
    const signedRef = useRef(null)
    const askedRef = useRef(false)

    // Resume callback
    const handleResume = () => {
        setPaused(false)
        pausedRef.current = false
        canvasRef.current?.focus()
    }

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        let animationFrameId

        // The whole world lives in sim.js now (b27-shape lift, #1637 b29):
        // makeRun/tickMc are wall-clock-free and fully seeded, so ?seed=N
        // replays the entire raid and the WATCH seat drives the SAME physics
        // the missilecmdcheck sweep certifies (waves 1-5 clean on 100 seeds).
        let gs = makeRun(Math.floor(Math.random() * 1000000))
        // #9540 item 6 — load the banked personal best once on mount.
        try { bestRef.current = Number(localStorage.getItem('missilecommand.best')) || 0 } catch { bestRef.current = 0 }
        // #12480 — the cabinet's table loads with the book: validated entries
        // only (private mode, an old shape, or a hand-edited key fall back to
        // an empty board — the ask still stands, the table just starts fresh).
        try {
            const raw = JSON.parse(localStorage.getItem('missilecommand.board') || '[]')
            boardRef.current = (Array.isArray(raw) ? raw : [])
                .filter((e) => e && initialsOk(e.initials) && Number.isFinite(e.score))
                .sort((a, b) => b.score - a.score)
                .slice(0, TABLE_LEN)
        } catch { boardRef.current = [] }
        let attractTick = 0
        let armUntil = 0 // mouse-arming grace after a seat: pill taps (and the
                         // compat mousemove a touch leaves behind) must not
                         // instantly release the watcher they just seated
        const keys = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false, Space: false }
        // #3630 slice 2 — seat 2's keyboard (the desktop two-human option,
        // AGENTS.md multiplayer law: two humans is a keyboard option, never a
        // second pad). WASD aims the shared crosshair, F fires on P2's wave.
        const keys2 = { KeyW: false, KeyA: false, KeyS: false, KeyD: false }
        const P2_CODES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF']
        const P2_AIM_SPEED = 9
        let p2Fire = false // edge-latched between keydown and the next tick
        // #3760 — seat 2's three buttons (Wikipedia §Gameplay: "pressing one of
        // three buttons to launch a counter-missile from the appropriate
        // battery"): Z/X/C name LEFT/CENTER/RIGHT for the second seat,
        // mirroring P1's 1/2/3 (#3695). Edge-latched like F; a dead or empty
        // battery is a dud, never a reroute (fireBattery keeps its gates).
        const P2_BATT = { KeyZ: 0, KeyX: 1, KeyC: 2 }
        let p2Batt = null // the battery seat 2 named since the last tick
        let joinFlashUntil = 0 // "PLAYER 2 JOINED" card, on the sim clock
        // #9540 — the dead-battery tell: a dry low click, nothing else in the
        // palette this short and this low (pew is a flat 600 triangle, the
        // threats are saw and square). A dud must not read as a missed
        // keypress — the arcade clicked; so do we.
        const dud = () => audioController.playTone(120, 0.035, 'square', 0.05)

        const seat = () => {
            if (gs.twoP) return // #3630 slice 2: watch is solo-only — in hot-seat
                                // the proven gunner already owns seat 2 outright
            if (gs.state !== 'playing' || gs.over || gs.watch || attractUiRef.current) return
            gs.watch = true
            setWatching(true)
            armUntil = gs.tick + 30
            playWatchStart()
        }
        const release = (blip = true) => {
            if (!gs.watch) return
            gs.watch = false
            setWatching(false)
            if (blip) playWatchStop()
        }

        // ---------- attract ----------
        // The attract pilot keeps its old rough-shooting personality (it is a
        // screensaver, not the proof); the proof is gunnerStep in sim.js. The
        // wander clock rides the sim tick, not Date.now (#1525 hygiene).
        const attractCmd = () => {
            if (gs.state !== 'playing') return null
            const crosshair = gs.crosshair
            // #3638: the scripted ferry is the ad — the pilot leads it like an
            // expert (ABM ~15 px/t vs ferry ~2.2, so ~30 ticks of lead) and
            // takes it with its same rough-shooter finger.
            const ferry = gs.saucers.find((s) => !s.dead)
            if (ferry) {
                const leadX = ferry.x + ferry.dir * ferry.speed * 30
                const dx = leadX - crosshair.x
                const dy = ferry.y - crosshair.y
                crosshair.x += dx * 0.12
                crosshair.y += dy * 0.12
                if (gs.rand() < 0.03 && Math.abs(dx) < 40 && Math.abs(dy) < 24) {
                    return { aimX: leadX, aimY: ferry.y }
                }
                return null
            }
            let targetMissile = null
            let minHeight = Infinity
            gs.warheads.forEach((m) => {
                if (m.y < GROUND_Y && m.y < minHeight) {
                    targetMissile = m
                    minHeight = m.y
                }
            })
            if (targetMissile) {
                const leadX = targetMissile.x + Math.cos(Math.atan2(targetMissile.targetY - targetMissile.startX, targetMissile.targetX - targetMissile.startX)) * 50
                const leadY = targetMissile.y + Math.sin(Math.atan2(targetMissile.targetY - targetMissile.startY, targetMissile.targetX - targetMissile.startX)) * 50
                const dx = leadX - crosshair.x
                const dy = leadY - crosshair.y
                crosshair.x += dx * 0.1
                crosshair.y += dy * 0.1
                if (gs.rand() < 0.05 && Math.abs(dx) < 20 && Math.abs(dy) < 20) {
                    return { aimX: crosshair.x, aimY: crosshair.y }
                }
            } else {
                crosshair.x += (Math.sin(gs.tick * 0.06) * SCREEN_WIDTH / 2 + SCREEN_WIDTH / 2 - crosshair.x) * 0.01
                crosshair.y += (SCREEN_HEIGHT / 2 - crosshair.y) * 0.01
            }
            return null
        }

        // ---------- input ----------
        // #9407 scout — the touch-then-mouse shield. A touch tap on ANY element
        // synthesizes compat mouse events ~5 ms after touchend (measured on the
        // FIRE chip: mousemove + mousedown). These window-level handlers are
        // the desktop yoke's door, so the leak reached them: a face-button tap
        // fired a second interceptor at the crosshair its own compat mousemove
        // had just teleported off-board (y≈1116 on a 600-tall board — the
        // crosshair vanished and every later shot flew void), and tap-to-start
        // spent a missile through the run it had just opened. VirtualControls
        // already shields ITS OWN dispatch with a one-second touch-then-mouse
        // window (#9337, aMD); the game handlers get the same shield. The
        // starting gesture gets its own law: a start (key, click, tap) opens
        // the raid and never fires — the gesture's mousedown is swallowed.
        let lastTouchAt = -1e9
        let startedAt = -1e9
        const markTouch = () => { lastTouchAt = performance.now() }
        const touchRecently = () => performance.now() - lastTouchAt < 1000
        const justStarted = () => performance.now() - startedAt < 300

        // #9407 — the board's own draw transform, INVERTED (draw() centers the
        // 800x600 board at 0.95 scale; this is its client→game leg). Every
        // client→game mapping must land where the player points: the old
        // handleMouseMove mapped over the FULL rect while the board draws
        // centered, so the crosshair sat at 0.95·x+20 game units — up to 20 px
        // off the pointer (measured: a click on the drawn (300,250) read back
        // (304,252)). Mouse aim and the board's tap-to-fire share this law.
        const clientToBoard = (clientX, clientY) => {
            const rect = canvas.getBoundingClientRect()
            const scale = Math.min(rect.width / SCREEN_WIDTH, rect.height / SCREEN_HEIGHT) * 0.95
            const transX = (rect.width - SCREEN_WIDTH * scale) / 2
            const transY = (rect.height - SCREEN_HEIGHT * scale) / 2
            return {
                x: Math.min(SCREEN_WIDTH, Math.max(0, (clientX - rect.left - transX) / scale)),
                y: Math.min(SCREEN_HEIGHT, Math.max(0, (clientY - rect.top - transY) / scale)),
            }
        }

        const handleMouseMove = (e) => {
            if (pausedRef.current) return
            if (touchRecently()) return // the compat echo of a touch: the touch paths own it
            if (gs.watch && gs.tick > armUntil) release() // the mouse is the yoke here
            const b = clientToBoard(e.clientX, e.clientY)
            gs.crosshair.x = b.x
            gs.crosshair.y = b.y
        }

        // phones: a tap on the board starts/restarts the raid (rule: any tap);
        // a tap DURING a watched raid hands the crosshair back; and a TOUCH tap
        // during play is the board's own fire — aim and launch at the tapped
        // point in one beat (the MissileBattle tap-path law). Touch-only: the
        // desktop mouse keeps the window mousedown law (handleClick), and the
        // shield above keeps the two from ever doubling a shot.
        const handleCanvasTap = (e) => {
            if (pausedRef.current) return
            if (attractUiRef.current || gs.over) { startRun(); return }
            if (gs.watch) release()
            if (e && e.pointerType === 'touch' && gs.state === 'playing'
                && !(gs.twoP && gs.turn === 2)) {
                const b = clientToBoard(e.clientX, e.clientY)
                gs.crosshair.x = b.x
                gs.crosshair.y = b.y
                fireAt(gs, b.x, b.y)
            }
        }

        const handleClick = () => {
            if (pausedRef.current) return
            if (touchRecently()) return // the compat echo of a touch: the touch paths own it
            if (justStarted()) return // the starting gesture's own mousedown — it started, not fired
            if (attractUiRef.current) { startRun(); return }
            if (gs.over) { startRun(); return }
            if (gs.twoP && gs.turn === 2) return // #3630 slice 2: the mouse
                // never spends seat 2's ammo — whether a human or the CPU holds
                // that seat this wave, P1's yoke is asleep until wave 3.
            if (gs.watch) release() // a click means "I'm aiming now" — then it fires
            fireAt(gs, gs.crosshair.x, gs.crosshair.y)
        }

        // #12480 — the signing: the run's best ledger enters the cabinet's table
        // and persists beside the personal best (same try/catch discipline —
        // private mode keeps the board in-session only). The count's zero and
        // the A button both land here; the signed board reads, then the card.
        const commitName = () => {
            const n = nameRef.current
            if (!n) return
            const initials = n.letters.join('')
            const score = runBest(gs)
            const table = insertScore(boardRef.current, initials, score)
            boardRef.current = table
            try { localStorage.setItem('missilecommand.board', JSON.stringify(table)) } catch { /* private mode — the board still reads this session */ }
            signedRef.current = { table, mine: rankOf(table, initials, score), ticks: 0 }
            nameRef.current = null
            // the signature climbs — the payout voice family (the wave chime's
            // own rise; nothing else in the palette climbs gently, so signing
            // never reads as a threat arrival)
            audioController.playSweep(330, 494, 0.12, 'triangle', 0.09)
            audioController.playTone(659, 0.12, 'triangle', 0.08, 0.12)
        }

        // fresh raid: new seed (?seed=N wins), whole board rebuilt — called on
        // every human start, key, click or tap (#1473). #3630 slice 2: `mode`
        // picks the hot-seat (true = two-player alternating, manual §6); null
        // keeps the mode the last run played, so restarts don't silently drop
        // a 2P game (Defender #3533 convention).
        const startRun = (mode = null) => {
            const is2P = mode === null ? gs.twoP === true : mode === true
            gs = makeRun(seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000), { twoPlayer: is2P, splitHail: true }) // #12464 gap 1 — the cabinet's hail, armed from wave 1 (ungated); the sim's bare makeRun stays the doctrine seam
            newBestRef.current = false // #9540 item 6 — a fresh raid starts without the callout
            askedRef.current = false // #12480 — a fresh raid may earn its own ask
            nameRef.current = null
            signedRef.current = null
            startedAt = performance.now() // the starting gesture never fires (#9407)
            attractUiRef.current = false
            setAttractUi(false)
            setTwoP(is2P)
            release(false) // watch never lingers — a new raid starts in your hands
            audioController.playSweep(220, 440, 0.15, 'square', 0.1)
        }

        // #3630 slice 2: seat 2 joins mid-run the moment a P2 key is pressed —
        // the CPU yields its certified gunner to a human at the keyboard.
        const joinP2 = () => {
            if (!gs.twoP || gs.p2cpu === false || gs.over || attractUiRef.current) return
            gs.p2cpu = false
            joinFlashUntil = gs.tick + 150
            audioController.playTone(523, 0.09, 'square', 0.12)
            audioController.playTone(784, 0.12, 'square', 0.12, 0.1)
        }

        const handleKeyDown = (e) => {
            // #9540 item 4 — the arcade's discrete-press law (MissileBattle's
            // keepplay law, verbatim): a held button is ONE press. The browser
            // re-delivers a held key as auto-repeat keydowns (~24 Hz), and the
            // fire paths below answer every keydown — holding Space
            // machine-gunned 13 interceptors in 0.55 s. Auto-repeat is not a
            // press; swallow it before anything else reads the event.
            if (e.repeat) return
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                const newState = !pausedRef.current
                pausedRef.current = newState
                setPaused(newState)
                return
            }
            if (pausedRef.current) return
            // #12480 — the ceremony owns the keyboard while it stands: the ask
            // eats every key (its own count commits it — the cabinet's finite-
            // count law, #3066's pattern), the signed board eats any key back
            // to the card. Nothing below reads during either — not the mode
            // keys, not the watch key, not the fire.
            if (nameRef.current) {
                e.preventDefault()
                const n = nameRef.current
                if (e.code === 'ArrowLeft') n.slot = (n.slot + NAME_LEN - 1) % NAME_LEN
                else if (e.code === 'ArrowRight') n.slot = (n.slot + 1) % NAME_LEN
                else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
                    n.letters[n.slot] = cycleLetter(n.letters[n.slot], e.code === 'ArrowUp' ? 1 : -1)
                    audioController.playTone(880, 0.03, 'triangle', 0.06) // the wheel's dry tick
                } else if (e.code === 'KeyB') { /* the pad's B button (FAST) —
                    swallowed mid-ceremony; the wheel reaches B with ArrowUp */ }
                else if (/^Key[A-Z]$/.test(e.code)) {
                    n.letters[n.slot] = e.code.slice(3) // desktop: type the letter, advance the slot
                    n.slot = (n.slot + 1) % NAME_LEN
                    audioController.playTone(880, 0.03, 'triangle', 0.06)
                } else if (e.code === 'Backspace') n.slot = (n.slot + NAME_LEN - 1) % NAME_LEN
                else if (e.code === 'Space' || e.code === 'Enter') commitName()
                return
            }
            if (signedRef.current) { e.preventDefault(); signedRef.current = null; return }
            // #3630 slice 2: the mode keys — `2` opens a two-player alternating
            // game, `1` returns to solo (Defender #3533 convention). Any other
            // start keeps the mode of the game you just left (startRun(null)).
            if ((attractUiRef.current || gs.over) && (e.code === 'Digit2' || e.code === 'Digit1')) {
                e.preventDefault()
                startRun(e.code === 'Digit2')
                return
            }
            // #3630 slice 2: seat 2's keyboard — WASD aim + F fire. Any press
            // joins the game mid-run; the keys only act on P2's own waves.
            if (gs.twoP && (P2_CODES.includes(e.code) || e.code in P2_BATT)) {
                e.preventDefault()
                joinP2()
                if (gs.turn === 2 && !gs.p2cpu && !gs.over && !attractUiRef.current) {
                    if (e.code === 'KeyF') p2Fire = true
                    else if (e.code in P2_BATT) p2Batt = P2_BATT[e.code] // #3760
                    else keys2[e.code] = true
                }
                return
            }
            if (isWatchKey(e)) {
                if (gs.watch) { e.preventDefault(); release() }
                else if (gs.over) { e.preventDefault(); startRun() } // Y is a key too — it restarts a dead board
                else if (!attractUiRef.current) { e.preventDefault(); seat() }
                return
            }
            if (gs.over) { startRun(); return }
            if (attractUiRef.current && (e.code === 'Space' || e.code === 'Enter')) { startRun(); return }
            if (gs.watch && isTakeoverKey(e)) release() // then the key drives for real below
            if (e.code in keys) keys[e.code] = true
            // #3695 — the arcade's three buttons (#3630 gap 1): `1`/`2`/`3` fire
            // the LEFT/CENTER/RIGHT battery at the crosshair no matter which
            // sector the aim sits in (Wikipedia §Gameplay, "one of three buttons
            // … from the appropriate battery"). `2` is the fast battery — the
            // arcade's own answer to a smart bomb at distance (§6: only the
            // center battery's missiles reach one). P1's seat keys, same duty
            // guard as Space: never spends ammo on the other seat's wave.
            if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'KeyB') {
                e.preventDefault()
                // At attract, 1/2 already returned as mode keys above; 3 and the
                // pad's FAST (KeyB) just sit out (the demo keeps its shells —
                // fireBattery answers only a live `playing` run of the duty seat).
                if (!attractUiRef.current && !(gs.twoP && gs.turn === 2)) {
                    const battery = e.code === 'Digit1' ? 0 : e.code === 'Digit3' ? 2 : 1
                    // #9540 — a named battery that cannot answer says so: false
                    // while the raid is live is a dead/empty dud, not a miss.
                    if (!fireBattery(gs, battery, gs.crosshair.x, gs.crosshair.y) && gs.state === 'playing') dud()
                }
                return
            }
            // #3630 slice 2: Space is P1's fire — it never spends P2's ammo on
            // P2's wave (the seat not on duty keeps its hands off the board).
            if (e.code === 'Space' && !(gs.twoP && gs.turn === 2)) fireAt(gs, gs.crosshair.x, gs.crosshair.y) // Fire
        }

        const handleKeyUp = (e) => {
            if (e.code in keys) keys[e.code] = false
            if (e.code in keys2) keys2[e.code] = false
        }

        const resize = () => {
            if (!canvas || !ctx || !containerRef.current) return
            const { width, height } = containerRef.current.getBoundingClientRect()
            const dpr = window.devicePixelRatio || 1
            canvas.width = width * dpr
            canvas.height = height * dpr
            canvas.style.width = `${width}px`
            canvas.style.height = `${height}px`
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.imageSmoothingEnabled = false
        }

        const init = () => {
            resize()
            window.addEventListener('keydown', handleKeyDown)
            window.addEventListener('keyup', handleKeyUp)
            window.addEventListener('mousemove', handleMouseMove)
            window.addEventListener('mousedown', handleClick)
            window.addEventListener('resize', resize)
            window.addEventListener('touchstart', markTouch, { passive: true })
            canvas.addEventListener('pointerdown', handleCanvasTap)
            animationFrameId = requestAnimationFrame(loop)
        }

        // ---------- one fixed tick ----------
        const update = () => {
            if (pausedRef.current) return
            // #12480 — the ceremony runs on the world clock, never setTimeout:
            // the ask's count ticks down whether or not the sim is still moving
            // (it isn't — THE END froze the board), and the signed board's hold
            // expires the same way. Fixed-timestep law: world seconds, not wall.
            if (nameRef.current && ++nameRef.current.ticks >= NAME_HOLD) commitName()
            if (signedRef.current && ++signedRef.current.ticks >= BOARD_HOLD) signedRef.current = null
            // #3630 slice 2: seat 2's own actuation — the human aims with WASD
            // and fires with F on their wave; the CPU seat drives the certified
            // gunner. Off-duty, the seat stays silent (p2Fire is swallowed).
            if (gs.twoP && !attractUiRef.current && !gs.over) {
                if (gs.turn === 2 && !gs.p2cpu) {
                    if (keys2.KeyW) gs.crosshair.y = Math.max(0, gs.crosshair.y - P2_AIM_SPEED)
                    if (keys2.KeyS) gs.crosshair.y = Math.min(SCREEN_HEIGHT, gs.crosshair.y + P2_AIM_SPEED)
                    if (keys2.KeyA) gs.crosshair.x = Math.max(0, gs.crosshair.x - P2_AIM_SPEED)
                    if (keys2.KeyD) gs.crosshair.x = Math.min(SCREEN_WIDTH, gs.crosshair.x + P2_AIM_SPEED)
                    if (p2Fire) fireAt(gs, gs.crosshair.x, gs.crosshair.y)
                    // #3760 — the named battery answers on P2's wave from any
                    // aim (the arcade's three-button law is seat 2's too);
                    // off-duty the latch is swallowed whole, never queued.
                    // #9540 — and a dead/empty answer clicks (the same dud as
                    // seat 1's; the break's false answers stay silent).
                    if (p2Batt !== null && !fireBattery(gs, p2Batt, gs.crosshair.x, gs.crosshair.y)
                        && gs.state === 'playing') dud()
                }
                p2Fire = false
                p2Batt = null
            }
            // P1/keyboard aim on the tick — the registry has advertised "Arrow
            // Keys: Aim" since the port, and the pad dispatches arrows, but the
            // keys were captured and never read. Phones get stick-to-aim now;
            // in hot-seat the arrows belong to P1 only while P1 is on duty.
            if (!attractUiRef.current && (!gs.twoP || gs.turn === 1)) {
                if (keys.ArrowUp) gs.crosshair.y = Math.max(0, gs.crosshair.y - P2_AIM_SPEED)
                if (keys.ArrowDown) gs.crosshair.y = Math.min(SCREEN_HEIGHT, gs.crosshair.y + P2_AIM_SPEED)
                if (keys.ArrowLeft) gs.crosshair.x = Math.max(0, gs.crosshair.x - P2_AIM_SPEED)
                if (keys.ArrowRight) gs.crosshair.x = Math.min(SCREEN_WIDTH, gs.crosshair.x + P2_AIM_SPEED)
            }
            const cmd = attractUiRef.current ? attractCmd()
                : gs.twoP && gs.turn === 2 && gs.p2cpu ? gunnerStep(gs) // the CPU seat
                : gs.watch ? gunnerStep(gs) : null
            const wasOver = gs.over
            tickMc(gs, cmd)
            // #3638 attract ad: after the tick so its announce event survives
            // tickMc's event reset (the warble plays on the live board).
            if (attractUiRef.current) { attractFerry(gs); attractSmart(gs) }
            // #3707 crowd-kill counter — 'multikill' events within this tick's
            // batch stack a rising arpeggio (each extra kill a higher note:
            // the sound of volume, matching the arcade's per-missile billing).
            let mkStack = 0
            for (const ev of gs.events) {
                if (ev === 'pew') audioController.playTone(600, 0.05, 'triangle')
                else if (ev === 'boom') audioController.playTone(100, 0.2, 'noise', 0.5)
                // #9540 item 3 — the loss speaks: a city falls to a long fire
                // bed under a low two-step square lament (D3 down to A2 — the
                // handoff jingle falls in a higher register and never rides a
                // noise bed; 'over' is one long saw sweep; boom is bare noise),
                // and a battery dies to a tight crack and a dry G2 fall. A loss
                // must never be mistaken for an intercept — the detonation's
                // boom is the impact; these are the eulogies on top of it.
                else if (ev === 'cityloss') {
                    audioController.playNoise(0.55, 0.45)
                    audioController.playTone(147, 0.3, 'square', 0.13)
                    audioController.playTone(110, 0.42, 'square', 0.11, 0.22)
                }
                else if (ev === 'siloloss') {
                    audioController.playNoise(0.18, 0.5)
                    audioController.playTone(196, 0.09, 'square', 0.2)
                    audioController.playTone(98, 0.16, 'square', 0.16, 0.07)
                }
                // #3638 saucer mix pass — the warble is two-part and loud enough
                // to cut the wave-6 bed (was a single 0.07 sweep, buried under
                // pew/boom); cruise launches growl below the ICBM whistle; the
                // 125 kill layers a deep thud + long burst + rising chirps so it
                // reads BIGGER than a warhead boom — the game's own hierarchy.
                else if (ev === 'saucer') {
                    audioController.playSweep(300, 900, 0.18, 'sine', 0.16)
                    audioController.playSweep(900, 520, 0.2, 'sine', 0.12, null, 0.18)
                }
                else if (ev === 'cruisefire') audioController.playTone(180, 0.09, 'sawtooth', 0.15)
                else if (ev === 'saucerkill') {
                    audioController.playNoise(0.35, 0.65)
                    audioController.playTone(70, 0.3, 'square', 0.45)
                    audioController.playTone(920, 0.12, 'square', 0.14)
                    audioController.playTone(1240, 0.14, 'square', 0.12, 0.1)
                }
                // #3630 smart bombs — a nervous double-warble announces one,
                // and its kill crunches with a high interrogation ping.
                // #3665 sound identity: the single 0.06 warble sat under the
                // wave-7 bed (boom 0.5, ferry 0.16) — you never learned the
                // threat by ear. Now two quick descending saw chirps (nothing
                // else in the palette descends twice — ferry rides up on sine,
                // cruisefire growls at 180) at a level that cuts phone
                // speakers; the kill ping tightens its 740→1180 step and
                // lifts out of the buried range.
                else if (ev === 'smart') {
                    audioController.playSweep(720, 300, 0.14, 'sawtooth', 0.12)
                    audioController.playSweep(620, 260, 0.14, 'sawtooth', 0.1, null, 0.12)
                    audioController.playTone(300, 0.05, 'square', 0.08, 0.26)
                }
                else if (ev === 'smartkill') {
                    audioController.playNoise(0.2, 0.5)
                    audioController.playTone(740, 0.1, 'square', 0.12)
                    audioController.playTone(1180, 0.08, 'square', 0.09, 0.09)
                }
                // #12464 slice 2 — the fork's voice: a dry double crack, two
                // quick high ticks a fourth apart — the sound of one trail
                // becoming two. Nothing else cracks this tight and high: the
                // smart warble DESCENDS on saw, the kill crunches ride noise
                // under a boom, and the payout climbs ride triangle.
                else if (ev === 'split') {
                    audioController.playTone(1560, 0.035, 'square', 0.09)
                    audioController.playTone(2080, 0.04, 'square', 0.08, 0.05)
                }
                // #3707 crowd kill — one ring sweeping several warheads must
                // sound like the windfall it is: a bright stacked chirp per
                // co-kill, each one higher than the last, riding under the
                // boom's 0.5 so the single-kill voice stays the baseline.
                else if (ev === 'multikill') {
                    mkStack++
                    audioController.playTone(523 + mkStack * 160, 0.07, 'square', 0.12)
                    audioController.playTone(784 + mkStack * 160, 0.09, 'square', 0.09, 0.06)
                }
                // #3630 slice 2: the handoff jingle spells who is next — P2
                // climbs (G→D, the bright right corner), P1 descends (E→C, the
                // warm left corner). The card on the draw names them again.
                else if (ev === 'turn') {
                    if (gs.turn === 2) {
                        audioController.playTone(392, 0.09, 'square', 0.11)
                        audioController.playTone(587, 0.12, 'square', 0.11, 0.1)
                    } else {
                        audioController.playTone(330, 0.09, 'square', 0.11)
                        audioController.playTone(262, 0.12, 'square', 0.11, 0.1)
                    }
                }
                // #3753 bonus city — the windfall voice: a bright climb over a
                // soft build-hum, rising because the game is putting something
                // back (everything else that sweeps up is a threat arrival —
                // the ferry's warble; nothing else climbs twice like this).
                else if (ev === 'revive') {
                    audioController.playSweep(220, 330, 0.24, 'triangle', 0.10)
                    audioController.playTone(660, 0.09, 'square', 0.12, 0.12)
                    audioController.playTone(880, 0.09, 'square', 0.12, 0.22)
                    audioController.playTone(1320, 0.14, 'square', 0.10, 0.32)
                }
                // #9540 — the wave card prints its bonus; the air confirms it:
                // a soft triangle rise (E4→B4, then E5). The palette's payout
                // voice — pew is a flat 600, every threat is saw/square/noise;
                // nothing else rises gently, so a chime is never a warning.
                else if (ev === 'wave') {
                    audioController.playSweep(330, 494, 0.14, 'triangle', 0.09)
                    audioController.playTone(659, 0.12, 'triangle', 0.08, 0.12)
                }
                // #9540 — THE END is no longer silent: the raid's last voice is
                // a long descending saw into a low square thud. The palette's
                // only long descent (smart bombs chirp twice short, the ferry
                // rides up) — the end falls and does not return.
                else if (ev === 'over') {
                    audioController.playSweep(392, 98, 0.9, 'sawtooth', 0.12)
                    audioController.playTone(98, 0.4, 'square', 0.10, 0.72)
                }
            }
            if (gs.over && !wasOver) {
                // #9540 item 6 — the book remembers: the raid's best ledger is
                // banked the moment the sky goes quiet, before the card is read.
                const run = runBest(gs)
                newBestRef.current = false
                if (run > bestRef.current) {
                    bestRef.current = run
                    newBestRef.current = true
                    try { localStorage.setItem('missilecommand.best', String(run)) } catch { /* private mode — the card still counts the run */ }
                }
                release(false) // the raid ends in your hands (#9540: the 'over' event above speaks for it)
                // #12480 — the cabinet asks: a run that made the high-score list
                // is prompted for its initials (Wikipedia §Gameplay — the arcade's
                // conclusion ritual). One ask per raid; the count commits itself
                // if the player walks away (the finite-count law, #3066's pattern).
                if (!askedRef.current && qualifies(boardRef.current, run)) {
                    askedRef.current = true
                    nameRef.current = { letters: [...NAME_DEFAULT], slot: 0, ticks: 0 }
                    audioController.playTone(523, 0.08, 'triangle', 0.09) // the ask's soft call
                }
            }
        }

        // ---------- draw (the look is the game's own, verbatim) ----------
        const draw = () => {
            const dpr = window.devicePixelRatio || 1
            const scaleX = canvas.width / dpr / SCREEN_WIDTH
            const scaleY = canvas.height / dpr / SCREEN_HEIGHT
            const scale = Math.min(scaleX, scaleY) * 0.95

            // #9540 item 8 — phone-legible HUD: on a 390 px phone the board is
            // letterboxed to ~0.46x, so the solo SCORE/WAVE rows (24 px board)
            // and the battery key wear (10 px board) fall to ~10 px / ~4 px CSS
            // — under the legibility floor. When the board draws below native
            // scale, boost the board-space HUD fonts so on-screen text keeps a
            // readable floor; paint-only (the #7318 magazine law): the sim never
            // sees these pixels, and a desktop box (scale >= 0.8) is identical.
            const hudScale = scale < 0.8 ? Math.min(2.2, 0.8 / scale) : 1

            const transX = (canvas.width / dpr - SCREEN_WIDTH * scale) / 2
            const transY = (canvas.height / dpr - SCREEN_HEIGHT * scale) / 2

            ctx.fillStyle = '#000000'
            ctx.fillRect(0, 0, canvas.width, canvas.height)

            ctx.save()
            ctx.translate(transX, transY)
            ctx.scale(scale, scale)

            ctx.beginPath()
            ctx.rect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)
            ctx.clip()

            // #4166 — graded night sky first, then the starfield beneath every
            // sprite (trails, cities and blasts all paint over it). The twinkle
            // rides gs.tick (world seconds, harness-safe); no dice touched.
            // #5982 — the grade lifts toward the horizon; a dim warm haze band
            // hugs the ground line (city light); stars glow brighter.
            ctx.fillStyle = skyGradient(ctx)
            ctx.fillRect(0, 0, SCREEN_WIDTH, GROUND_Y)
            ctx.fillStyle = horizonGlow(ctx)
            ctx.fillRect(0, GROUND_Y - 150, SCREEN_WIDTH, 150)
            for (const st of skyStars) {
                ctx.globalAlpha = Math.max(0.32, st.a * (0.78 + 0.22 * Math.sin(gs.tick * st.w + st.p)))
                ctx.fillStyle = st.c
                ctx.fillRect(st.x, st.y, st.r, st.r)
            }
            ctx.globalAlpha = 1

            // #5393 — the ground band: a recessed dark strip + sparse grain
            // under the yellow line, so the line reads as a soil lip, not a
            // scanline floating over a void.
            // 2026-12-10 QA pass (#6018): grain alpha and warm rim both
            // lifted so the lip reads as city light, not a mat finish.
            // #10759 — the stratum: warm dark earth base + seeded sediment
            // bands replace the flat near-black fill, so the identity band
            // stands on ground, not a void. Lip, warm rim and grain ride on
            // top exactly as #5393/#6018 placed them.
            ctx.fillStyle = '#171310'
            ctx.fillRect(0, GROUND_Y + 5, SCREEN_WIDTH, SCREEN_HEIGHT - GROUND_Y - 5)
            for (const st of groundStrata) {
                ctx.fillStyle = st.c
                ctx.fillRect(0, st.y, SCREEN_WIDTH, st.h)
            }
            ctx.fillStyle = '#151524'
            ctx.fillRect(0, GROUND_Y + 5, SCREEN_WIDTH, 2)
            // warm rim — a faint strip of horizon light hugging the lip so
            // the strip reads as city light at the line, not a mat finish.
            ctx.fillStyle = 'rgba(226,190,120,0.14)'
            ctx.fillRect(0, GROUND_Y + 7, SCREEN_WIDTH, 2)
            for (const sp of groundSpecks) {
                ctx.globalAlpha = sp.a
                ctx.fillStyle = sp.c
                ctx.fillRect(sp.x, sp.y, sp.w, 1)
            }
            ctx.globalAlpha = 1

            ctx.fillStyle = '#ffff00' // Yellow ground line
            ctx.fillRect(0, GROUND_Y, SCREEN_WIDTH, 5)

            // Blue cities — #8376: six towns, six skylines (drawTown's
            // per-city profile), and a burned city is a wasteland, not an
            // empty gap (drawRuins). Paint-only, sim law untouched.
            gs.cities.forEach((c, i) => {
                if (!c.alive) {
                    drawRuins(ctx, c.x, i, GROUND_Y, gs.tick)
                    return
                }
                // #3753 — the bonus city rises in over the wave break:
                // scale-up from the ground plus a cyan ring and a label.
                // The rebuild language is construction (cyan, upward);
                // destruction stays red/white.
                const fx = gs.reviveFx.find((f) => f.x === c.x)
                if (fx) {
                    const p = 1 - fx.t / REVIVE_FX_TICKS
                    ctx.save()
                    ctx.translate(c.x, GROUND_Y)
                    ctx.scale(1, Math.max(0.15, p))
                    ctx.translate(-c.x, -GROUND_Y)
                }
                // #5749 gave the town its masses; #8376 gives each town its
                // own face — profile heights/widths/mast/window columns vary
                // the silhouette town by town inside the same footprint box.
                drawTown(ctx, c.x, i, GROUND_Y, gs.tick % 60 < 30)
                if (fx) {
                    ctx.restore()
                    // #9203 — the ring rides the town's new mid-height and the
                    // label clears the taller mast + beacon.
                    const rr = 10 + fx.t * 0.7
                    ctx.globalAlpha = Math.min(1, fx.t / 20)
                    ctx.strokeStyle = '#00e5ff'
                    ctx.lineWidth = 1.5
                    ctx.beginPath()
                    ctx.arc(c.x, GROUND_Y - 20, rr, 0, Math.PI * 2)
                    ctx.stroke()
                    if (fx.t % 8 < 5) {
                        ctx.font = '9px monospace'
                        ctx.textAlign = 'center'
                        ctx.fillStyle = '#00e5ff'
                        ctx.fillText('CITY RESTORED', c.x, GROUND_Y - 48)
                    }
                    ctx.globalAlpha = 1
                }
            })

            ctx.fillStyle = '#aaaaaa'
            gs.silos.forEach((s, i) => {
                if (s.alive) {
                    // #9203 — the battery grew with the towns (56x40 vs the
                    // 40x30 tent): at the 0.7 letterbox the old pyramid was a
                    // smudge next to a city, and the base is half the screen's
                    // identity. Same anchors, same spawn point (silo.y =
                    // GROUND_Y - 20), paint-only per the #5749 law.
                    // #12235 — the plinth: every town wears a base slab, the
                    // battery wore nothing, so its half of the identity band sat
                    // lighter than the towns it guards. A 4px slab with a top
                    // highlight seats the triangle on the line like the towns
                    // do. Paint-only: silhouette, footprint, hit anchors and
                    // the spawn point are untouched.
                    ctx.fillStyle = '#43454d'
                    ctx.fillRect(s.x - 32, GROUND_Y - 4, 64, 4)
                    ctx.fillStyle = '#6a6d78'
                    ctx.fillRect(s.x - 32, GROUND_Y - 4, 64, 1)
                    ctx.beginPath()
                    ctx.moveTo(s.x - 28, GROUND_Y)
                    ctx.lineTo(s.x, GROUND_Y - 40)
                    ctx.lineTo(s.x + 28, GROUND_Y)
                    ctx.fill()
                    // #5393 — inner shade: the grey triangle reads as a
                    // volume (left face darker) rather than a flat silhouette.
                    ctx.beginPath()
                    ctx.moveTo(s.x - 28, GROUND_Y)
                    ctx.lineTo(s.x, GROUND_Y - 40)
                    ctx.lineTo(s.x, GROUND_Y)
                    ctx.closePath()
                    ctx.fillStyle = '#55565e'
                    ctx.fill()
                    // #7318 art pass — the battery, not a tent: a lit ridge on
                    // the sun side gives the pyramid volume, and a dark launch
                    // chute sits at the engine's true spawn point (silo.y =
                    // GROUND_Y - 20, sim.js fireFrom), so the white ABM trail
                    // has a visible origin instead of emerging from a flat
                    // face. Paint-only: the silhouette, footprint and hit
                    // anchors are untouched (the #5749 city lesson).
                    ctx.strokeStyle = '#d6d8e2'
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    ctx.moveTo(s.x, GROUND_Y - 40)
                    ctx.lineTo(s.x + 28, GROUND_Y)
                    ctx.stroke()
                    // #12235 art pass — the chute gains a lit frame: side walls
                    // in the ridge grey around the dark bore, so the origin of
                    // every white ABM trail reads at the 0.71 letterbox instead
                    // of vanishing into the pyramid. Paint-only; the bore still
                    // covers the spawn point (silo.y = GROUND_Y - 20).
                    ctx.fillStyle = '#101018' // launch chute at the spawn point
                    ctx.fillRect(s.x - 4, GROUND_Y - 24, 8, 8)
                    ctx.fillStyle = '#8b8f9c' // side walls frame the bore
                    ctx.fillRect(s.x - 5, GROUND_Y - 24, 1, 7)
                    ctx.fillRect(s.x + 4, GROUND_Y - 24, 1, 7)
                    ctx.fillStyle = '#e8eaf2' // the chute lip catches the sky
                    ctx.fillRect(s.x - 5, GROUND_Y - 25, 10, 1)
                    ctx.fillStyle = '#aaaaaa'

                    // #7318 — the magazine: the pips seat in a dark inset at
                    // the base of the pyramid, so ammo reads as missiles in a
                    // rack instead of snow on a slope. The bottom row centres
                    // under the two full rows; paint-only, the sim counts
                    // s.ammo and never sees these pixels. #9203: the rack grew
                    // with the pyramid (30x16 inset, 5px pips).
                    // #12235 — stock, not a checkerboard: at the 0.71 letterbox
                    // ten plain white squares blurred into a film-strip band, the
                    // loudest pixel group on the battery. Each pip is now a 3x5
                    // missile sliver (2px white body + 1px shade column) at a 6px
                    // pitch, so the rack reads as standing missiles; the inset
                    // rim light seats it in the pyramid.
                    ctx.fillStyle = '#101018'
                    ctx.fillRect(s.x - 15, GROUND_Y - 16, 30, 16)
                    ctx.fillStyle = '#2a2c33' // inset rim light
                    ctx.fillRect(s.x - 15, GROUND_Y - 16, 30, 1)
                    for (let i2 = 0; i2 < s.ammo; i2++) {
                        let row = 0
                        let col = i2
                        if (i2 > 3) { row = 1; col = i2 - 4 }
                        if (i2 > 7) { row = 2; col = i2 - 8 }
                        const px = row === 2 ? s.x - 5 + col * 6 : s.x - 11 + col * 6
                        const py = GROUND_Y - 15 + (row * 5)
                        ctx.fillStyle = '#ffffff'
                        ctx.fillRect(px, py, 2, 5)
                        ctx.fillStyle = '#8b8f9c' // shade column: volume per sliver
                        ctx.fillRect(px + 2, py, 1, 5)
                    }
                    ctx.fillStyle = '#aaaaaa'

                    // #3695 — the three-button law taught on the board itself:
                    // each battery wears its key. The center one glows FAST
                    // while smart bombs are live — it is the only launcher
                    // whose missiles outrun one (manual §6).
                    // #9540 item 8: the wear follows the HUD boost — at a
                    // phone letterbox a bare 10 px board font is ~4 px CSS.
                    ctx.font = `${Math.round(10 * hudScale)}px monospace`
                    ctx.textAlign = 'center'
                    // #7318 — the wear must be readable: #7a7a7a on the black
                    // sky was invisible, and the law this label teaches (the
                    // three-button law, #3695) is the game's core lesson.
                    ctx.fillStyle = '#d4d4de'
                    // #3760 — the wear follows the seat: batteries teach Z/X/C
                    // while a human holds seat 2, and 1/2/3 the rest of the time.
                    // #9203 — the label clears the taller apex (GROUND_Y - 40).
                    ctx.fillText(gs.twoP && gs.turn === 2 && !gs.p2cpu ? 'ZXC'[i] : String(i + 1), s.x, GROUND_Y - 44)
                    if (i === 1 && gs.smartWave) {
                        ctx.fillStyle = '#00e5ff'
                        ctx.fillText('FAST', s.x, GROUND_Y - 56)
                    }
                    ctx.textAlign = 'left'
                }
            })

            gs.abms.forEach((m) => {
                // #3698 item 1 — fairness read of the blind spot: the answer
                // to a smart bomb is the center battery (28 px/t vs the outer
                // 15), and the speed split was only in the manual. While the
                // fast law is live the center's shot wears a brighter, heavier
                // trail — its line pulls ahead of every sibling on the way up,
                // and 2 px survives the 600px phone letterbox (#3638 lesson).
                const fast = m.center && gs.smartWave
                ctx.strokeStyle = fast ? '#4d8cff' : '#0000ff' // Blue trail
                ctx.lineWidth = fast ? 2 : 1
                ctx.beginPath()
                ctx.moveTo(m.startX, m.startY)
                ctx.lineTo(m.x, m.y)
                ctx.stroke()

                ctx.fillStyle = '#ffffff'
                ctx.fillRect(m.x - 1, m.y - 1, 2, 2)

                ctx.strokeStyle = '#ffffff'
                ctx.lineWidth = 1
                const tx = m.targetX, ty = m.targetY
                ctx.beginPath()
                ctx.moveTo(tx - 3, ty - 3); ctx.lineTo(tx + 3, ty + 3)
                ctx.moveTo(tx + 3, ty - 3); ctx.lineTo(tx - 3, ty + 3)
                ctx.stroke()
            })

            gs.warheads.forEach((m) => {
                // #3665: smart bombs paint their own cyan tell below — the same
                // 1px red line here stayed visible under the bend, and a red-on-red
                // bend is exactly the story #3638 proved two reds cannot tell.
                if (m.smart) return
                // #3638: cruise launches read distinct from ICBM trails — same
                // physics, different eyes. Orange trail + warm tip survives the
                // 600px phone letterbox where two reds were one story.
                ctx.strokeStyle = m.cruise ? '#ff9d00' : '#ff0000'
                ctx.lineWidth = m.cruise ? 2 : 1 // #3638: 2 px + orange — at the
                // ~0.7 letterbox scale a 1 px AA line reads as a dim blend;
                // 2 px survives device scale 1 on a 600px phone board
                ctx.beginPath()
                ctx.moveTo(m.startX, m.startY)
                ctx.lineTo(m.x, m.y)
                ctx.stroke()

                ctx.fillStyle = m.cruise ? '#ffd23d' : '#ffffff'
                ctx.fillRect(m.x - 1, m.y - 1, 2, 2)

                // #12464 slice 2 — the fork's tell: for a few ticks the
                // sibling flashes an expanding white ring at the fork point
                // where its trail begins, so the moment one trail becomes two
                // reads even in a saturated sky (the #3638 lesson: 1-2 px
                // survives device scale 1 on the phone board). Pure render —
                // the sim never reads forkFx.
                if (m.forkFx > 0) {
                    ctx.strokeStyle = m.forkFx > 5 ? '#ffffff' : 'rgba(255,255,255,0.55)'
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    ctx.arc(m.startX, m.startY, 11 - m.forkFx, 0, Math.PI * 2)
                    ctx.stroke()
                }
            })

            // #3630 smart bombs — the arcade said you'd know one by the bend:
            // its path is a polyline of every sidestep, and the head burns a
            // white-hot cyan core that pulses — the tell that this warhead is
            // reading the sky. Same ICBM skeleton (it IS an ICBM), new paint.
            // #3665 phone legibility: at the ~0.71 letterbox the 1px bend
            // antialiased into the black and the 4px diamond sat at ~3px —
            // present but invisible next to the ABM's white head. Same
            // lesson as #3638's cruise trail: 2 px survives device scale 1.
            // A steady cyan halo ring rides the pulse so the head reads as
            // "different warhead" before the bend does.
            gs.warheads.forEach((m) => {
                if (!m.smart) return
                ctx.strokeStyle = '#ff4040'
                ctx.lineWidth = 2
                ctx.beginPath()
                ctx.moveTo(m.startX, m.startY)
                for (const [tx, ty] of m.trail) ctx.lineTo(tx, ty)
                ctx.lineTo(m.x, m.y)
                ctx.stroke()
                const pulse = Math.floor(gs.tick / 6) % 2 === 0
                ctx.strokeStyle = 'rgba(0,229,255,0.55)' // halo — the cyan identity, steady on the beat
                ctx.lineWidth = 1.5
                ctx.beginPath()
                ctx.arc(m.x, m.y, pulse ? 7 : 6, 0, Math.PI * 2)
                ctx.stroke()
                ctx.fillStyle = pulse ? '#ffffff' : '#9ff4ff' // hot core
                ctx.beginPath() // diamond head, 45° to the warhead's square
                ctx.moveTo(m.x, m.y - 4)
                ctx.lineTo(m.x + 4, m.y)
                ctx.lineTo(m.x, m.y + 4)
                ctx.lineTo(m.x - 4, m.y)
                ctx.closePath()
                ctx.fill()
                ctx.fillStyle = pulse ? '#00e5ff' : '#ff2020' // spark alternates with the pulse
                ctx.fillRect(m.x - 1, m.y - 1, 2, 2)
            })

            // #3707 knot tell — while the watch HOLDS a warhead for a crossing,
            // pulse a gold ring at the predicted meet point. The arcade taught the
            // expert habit by billboarding the multi-kill score popup after the
            // fact; ours previews it: gold = "a shell will spend here and pay for
            // many." Pure render (knotX/knotY carry no dice), so the byte pins and
            // the deep A/B replay byte-identical.
            gs.warheads.forEach((m) => {
                if (m.held !== true || !Number.isFinite(m.knotX)) return
                const beat = Math.floor(gs.tick / 6) % 2 === 0
                ctx.strokeStyle = 'rgba(255,210,61,0.7)'
                ctx.lineWidth = 1.5
                ctx.beginPath()
                ctx.arc(m.knotX, m.knotY, beat ? 9 : 7, 0, Math.PI * 2)
                ctx.stroke()
            })

            // #3629 cruise saucers — the satellite-shaped ferry (Atari 1981
            // manual §2: "look like satellites"). 4-frame hover bob, chasing
            // rim lights, flickering tail; the look is ours, the shape's era.
            // #3638 legibility pass: hull rx 18→21, dome r 6→7, lights 4×3 —
            // at the 600px letterbox (scale ≈ 0.71) the rim lights read as
            // 3px blocks instead of sub-pixel smudges.
            gs.saucers.forEach((s) => {
                const bob = [0, -1, -2, -1][s.frame]
                const sy = s.y + bob
                ctx.fillStyle = '#8f98a8' // lower hull shade
                ctx.beginPath(); ctx.ellipse(s.x, sy + 2, 21, 7, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#d8dee8' // upper hull
                ctx.beginPath(); ctx.ellipse(s.x, sy, 21, 8, 0, Math.PI, 0); ctx.fill()
                ctx.fillStyle = '#39d0ff' // dome
                ctx.beginPath(); ctx.arc(s.x, sy - 6, 7, Math.PI, 0); ctx.fill()
                ctx.fillStyle = '#083044' // dome slit
                ctx.fillRect(s.x - 1, sy - 11, 2, 4)
                for (let i = 0; i < 4; i++) { // running lights chase the rim
                    ctx.fillStyle = (i + s.frame) % 2 === 0 ? '#ffe14d' : '#ff4d4d'
                    ctx.fillRect(s.x - 16 + i * 9, sy + 1, 4, 3)
                }
                ctx.fillStyle = s.frame % 2 === 0 ? '#ff9a3d' : '#ffd23d' // tail flicker
                ctx.fillRect(s.x + (s.dir === 1 ? -25 : 22), sy + 1, 3, 3)
            })

            // #4932 art pass — the blast is the game's signature moment and it
            // must not read as a flat rendering defect: three layers, not one
            // disc. The kill envelope the sim rules on is the middle layer
            // (radius 1→40 grows/shrinks 1 px/tick), so the paint stays
            // honest; the soft rim and the white-hot core ride around it.
            gs.blasts.forEach((e) => {
                const r = e.radius
                // #6590 art pass — fire structure, not a bubble: the three
                // layers stay (the middle is the sim's kill envelope, radius
                // untouched), but the paint becomes a fireball — warm ember
                // rim, yellow fire body inside the hue, white-hot core — plus
                // radial fragment spikes riding the growth beat. The arcade's
                // detonation was a spectacle of fragments, not a flat disc.
                const red = e.color === '#ff0000'
                const rim = red ? '#8a1408' : '#ff8a3d'
                const body = red ? '#ff9d00' : '#ffd23d'
                // #12755 art pass — the burst bleeds into the sky, it does not
                // stamp a coin edge: the flat alpha rim disc becomes a radial
                // glow falloff (rim at the fireball, transparent at +11 px), so
                // the detonation's outer boundary is light, not a circle. The
                // kill envelope layer below stays at the sim's radius untouched.
                const glow = ctx.createRadialGradient(e.x, e.y, r * 0.4, e.x, e.y, r + 11)
                glow.addColorStop(0, rim + 'cc')
                glow.addColorStop(0.55, rim + '55')
                glow.addColorStop(1, rim + '00')
                ctx.globalAlpha = 1 // the gradient's stops carry the falloff
                ctx.fillStyle = glow
                ctx.beginPath()
                ctx.arc(e.x, e.y, r + 11, 0, Math.PI * 2)
                ctx.fill()
                ctx.globalAlpha = 0.85
                ctx.fillStyle = e.color
                ctx.beginPath()
                ctx.arc(e.x, e.y, r, 0, Math.PI * 2)
                ctx.fill()
                // fire body — a yellow ring inside the hue, so the disc carries
                // a temperature gradient instead of one flat fill. #12755: the
                // body rides out to 0.8 r and the white-hot core shrinks to
                // 0.34 r, so the gradient reads as red rim → orange body → hot
                // centre; at the old 0.72/0.5 the core swallowed the body ring
                // and the burst read as a white-faced coin.
                ctx.globalAlpha = 0.9
                ctx.fillStyle = body
                ctx.beginPath()
                ctx.arc(e.x, e.y, r * 0.8, 0, Math.PI * 2)
                ctx.fill()
                ctx.globalAlpha = 1
                ctx.fillStyle = '#ffffff'
                ctx.beginPath()
                ctx.arc(e.x, e.y, Math.max(1.5, r * 0.34), 0, Math.PI * 2)
                ctx.fill()
                // flame tongues — #12755: the fragments ride the rim as uneven
                // licks instead of eight equal tick rays (equal rays read as
                // clock ticks / coin notches). Length, angle jitter and alpha
                // each vary per tongue from a hash of the fixed detonation
                // point, so every burst owns its silhouette for its whole life
                // and no two blasts clone. Fading in as the fireball grows and
                // out as it collapses is unchanged; 2px so they survive the
                // phone letterbox (#3638's lesson).
                const spike = Math.min(1, r / 18) * (e.growing ? 1 : r / 40)
                if (spike > 0.05) {
                    ctx.strokeStyle = '#ffd23d'
                    ctx.lineWidth = 2
                    ctx.lineCap = 'round'
                    for (let k = 0; k < 11; k++) {
                        const h = Math.abs(Math.sin(e.x * 12.9898 + e.y * 78.233 + k * 37.719) * 43758.5453) % 1
                        const a = (k / 11) * Math.PI * 2 + h * 0.5
                        const len = r * (0.16 + 0.42 * h)
                        ctx.globalAlpha = 0.55 * spike * (0.5 + 0.5 * h)
                        ctx.beginPath()
                        ctx.moveTo(e.x + Math.cos(a) * (r - 1), e.y + Math.sin(a) * (r - 1))
                        ctx.lineTo(e.x + Math.cos(a) * (r + 2 + len), e.y + Math.sin(a) * (r + 2 + len))
                        ctx.stroke()
                    }
                    ctx.lineCap = 'butt'
                    ctx.globalAlpha = 1
                }
            })

            // #3638 kill juice — the flash is the exclamation mark on the 125,
            // the debris ticks carry the wreck down (era-correct: the original's
            // explosions were spectacles of falling fragments, not dots).
            gs.debris.forEach((d) => {
                ctx.globalAlpha = Math.max(0, Math.min(1, d.life / 22))
                ctx.fillStyle = d.color
                ctx.fillRect(d.x - 1, d.y - 1, 2, 2)
            })
            ctx.globalAlpha = 1
            if (gs.flash) {
                // #4932 art pass — kill flash, layered like the blast: soft
                // warm rim, yellow flare, white-hot core. The t-sweep and the
                // envelope radius are untouched; only the paint changed.
                const fr = 30 - gs.flash.t * 4
                const fade = gs.flash.t / 4
                ctx.globalAlpha = fade * 0.45
                ctx.fillStyle = '#ff9a3d'
                ctx.beginPath()
                ctx.arc(gs.flash.x, gs.flash.y, fr + 8, 0, Math.PI * 2)
                ctx.fill()
                ctx.globalAlpha = fade * 0.8
                ctx.fillStyle = '#ffd23d'
                ctx.beginPath()
                ctx.arc(gs.flash.x, gs.flash.y, fr, 0, Math.PI * 2)
                ctx.fill()
                ctx.globalAlpha = fade
                ctx.fillStyle = '#ffffff'
                ctx.beginPath()
                ctx.arc(gs.flash.x, gs.flash.y, Math.max(2, fr * 0.55), 0, Math.PI * 2)
                ctx.fill()
                ctx.globalAlpha = 1
            }

            // #3698 item 2 — outer-immunity clarity: when a harmless outer
            // fireball passes through a smart bomb, the contact point shimmers
            // cyan: an expanding ring with a blinking spark cross. It reads as
            // "immune" — a rule being demonstrated, not a miss — and stays
            // clear of the kill language (kills burn white, #3638's flash).
            gs.resist.forEach((r) => {
                const rr = 7 + (10 - r.t) * 1.8
                ctx.globalAlpha = r.t / 10
                ctx.strokeStyle = '#00e5ff'
                ctx.lineWidth = 1.5
                ctx.beginPath()
                ctx.arc(r.x, r.y, rr, 0, Math.PI * 2)
                ctx.stroke()
                if (r.t % 4 < 2) {
                    ctx.beginPath()
                    ctx.moveTo(r.x - rr, r.y); ctx.lineTo(r.x + rr, r.y)
                    ctx.moveTo(r.x, r.y - rr); ctx.lineTo(r.x, r.y + rr)
                    ctx.stroke()
                }
                ctx.globalAlpha = 1
            })

            // #QA-4530: the attract owns the screen — no HUD, no crosshair.
            // The live demo behind the dim is the backdrop; the marquee is the
            // only message on it (ART.md rule 6 — one message, never a score
            // or an aiming cursor layered into the marquee).
            if (!attractUiRef.current) {
            ctx.strokeStyle = '#ff00ff'
            ctx.lineWidth = 2
            const cx = gs.crosshair.x, cy = gs.crosshair.y
            ctx.beginPath()
            ctx.moveTo(cx - 10, cy); ctx.lineTo(cx + 10, cy)
            ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy + 10)
            ctx.stroke()

            ctx.font = `${Math.round(24 * hudScale)}px monospace`
            ctx.textAlign = 'center'
            if (gs.twoP) {
                // #3630 slice 2: the arcade hot-seat board — both ledgers in
                // the top corners (manual §6: both scores displayed), and the
                // on-duty player's line blinks so the hand-off is unmistakable.
                // Zero-padded fixed-width so the corner never re-flows as the
                // score grows (#3689): 28px survives the ~0.71 phone letterbox
                // at device scale 1 (~20px on a 600px board). The row sits at
                // y=62 so the fixed ARCADE/FEEDBACK/PADS chrome pills — which
                // overlay the top of the phone page — clear it.
                const blink = Math.floor(gs.tick / 30) % 2 === 0
                ctx.font = `${Math.round(28 * hudScale)}px monospace`
                ctx.textAlign = 'left'
                ctx.fillStyle = gs.turn === 1 && blink ? '#ffff00' : '#ffffff'
                ctx.fillText(`P1 · ${String(gs.score).padStart(6, '0')}`, 16, 62)
                ctx.textAlign = 'right'
                ctx.fillStyle = gs.turn === 2 && blink ? '#ffff00' : '#ffffff'
                ctx.fillText(`P2 · ${String(gs.score2).padStart(6, '0')}`, SCREEN_WIDTH - 16, 62)
                ctx.font = `${Math.round(24 * hudScale)}px monospace`
                ctx.textAlign = 'center'
                // #5810: WAVE row lightened for contrast on the navy starfield;
                // #11042: instrument white — cyan is the construction hue (the
                // rebuild ring), the HUD never wears a threat/construction hue.
                ctx.fillStyle = '#ffffff'
                // #9540 item 8: on a boosted board the corner band owns the top
                // of the sky, so the WAVE row drops below it and the two never touch.
                ctx.fillText(`WAVE: ${gs.wave}`, SCREEN_WIDTH / 2, hudScale > 1 ? 132 : 30)
            } else {
                // #9540 item 8: boosted rows carry their own baselines so the
                // ascent never clips the top edge of a letterboxed board.
                // #11042 palette law: reds carry the threat (the warhead rain),
                // so the score wears the city-light yellow instead — red "SCORE"
                // sat inside the red trails on every raid frame.
                ctx.fillStyle = '#ffd23d'
                ctx.fillText(`SCORE: ${gs.score}`, SCREEN_WIDTH / 2, hudScale > 1 ? 44 : 30)
                // #5810: WAVE row lightened for contrast on the navy starfield;
                // #11042: instrument white — cyan is the construction hue (the
                // rebuild ring), the HUD never wears a threat/construction hue.
                ctx.fillStyle = '#ffffff'
                ctx.fillText(`WAVE: ${gs.wave}`, SCREEN_WIDTH / 2, hudScale > 1 ? 96 : 60)
                // #9540 item 6 — the personal best rides under the WAVE row,
                // dim so it never competes with the live score; absent until
                // the first raid is banked. #9540 item 8: it rides the boost.
                if (bestRef.current > 0) {
                    ctx.font = `${Math.round(20 * hudScale)}px monospace`
                    ctx.fillStyle = '#999999'
                    ctx.fillText(`BEST: ${bestRef.current}`, SCREEN_WIDTH / 2, hudScale > 1 ? 140 : 90)
                    ctx.font = `${Math.round(24 * hudScale)}px monospace`
                }
            }
            }

            if (attractUiRef.current) {
                attractTick++
                ctx.fillStyle = DIM
                ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)
                ctx.textAlign = 'center'
                for (const l of attractFrame(attractTick, SCREEN_WIDTH, SCREEN_HEIGHT)) {
                    ctx.font = `${l.size}px monospace`
                    ctx.fillStyle = l.col
                    ctx.fillText(l.text, l.x, l.y)
                }
                ctx.textAlign = 'start'
            }

            if (gs.state === 'waveEnd' && !attractUiRef.current) {
                ctx.fillStyle = '#00ff00'
                ctx.font = '40px monospace'
                ctx.fillText(`WAVE COMPLETE`, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2)
                ctx.font = '20px monospace'
                ctx.fillText(`BONUS: ${gs.lastBonus}`, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 40)
                // #3630 slice 2: name the incoming defender — turn has already
                // flipped with the bonus, so gs.turn IS the next wave's seat.
                if (gs.twoP) {
                    ctx.fillStyle = '#00ffff'
                    ctx.font = '28px monospace'
                    ctx.fillText(`PLAYER ${gs.turn} — YOUR WAVE`, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 90)
                }
            }

            if (gs.state === 'gameOver' && !attractUiRef.current) {
                ctx.fillStyle = '#ff0000'
                ctx.font = '60px monospace'
                ctx.fillText(`THE END`, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2)
                // #3630 slice 2: the hot-seat verdict — winner plus both books.
                // Zero-padded like the corners (#3689) — the final tally keeps
                // its fixed width too.
                let hintY = SCREEN_HEIGHT / 2 + 105 // solo: SCORE, then BEST, then hint (#9664 steps both down)
                if (gs.twoP) {
                    const w = winner(gs)
                    ctx.font = '30px monospace'
                    ctx.fillStyle = '#00ffff'
                    ctx.fillText(w === 0 ? 'A DRAW' : `PLAYER ${w} WINS`, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 50)
                    ctx.font = '20px monospace'
                    ctx.fillStyle = '#ffffff'
                    ctx.fillText(`P1 ${String(gs.score).padStart(6, '0')}   P2 ${String(gs.score2).padStart(6, '0')}`, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 85)
                    hintY = SCREEN_HEIGHT / 2 + 145
                } else {
                    // #9664: the run's own number joins the ceremony — solo was
                    // the seat that went quiet: the score lived only in the 24 px
                    // top HUD row, which the death's own bursts can cover, and
                    // the card said only BEST. House law runs the other way —
                    // the over card carries run + record + NEW tag (the #9454
                    // family). White, in the HUD row's own voice; 2P untouched
                    // (its card already prints both books, #3630 slice 2).
                    ctx.font = '20px monospace'
                    ctx.fillStyle = '#ffffff'
                    ctx.fillText(`SCORE: ${gs.score}`, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 38)
                }
                // #9540 item 6 — the card remembers too: the run's best ledger,
                // blinking yellow when THIS raid set it. The best is banked the
                // moment the sky goes quiet, so the number on the card is always
                // this raid's when the callout rides.
                ctx.font = '20px monospace'
                const bestY = SCREEN_HEIGHT / 2 + (gs.twoP ? 115 : 70) // #9664: BEST steps down for SCORE
                if (newBestRef.current) {
                    ctx.fillStyle = Math.floor(gs.tick / 20) % 2 === 0 ? '#ffff00' : '#ffffff'
                    ctx.fillText(`NEW BEST: ${bestRef.current}`, SCREEN_WIDTH / 2, bestY)
                } else {
                    ctx.fillStyle = '#999999'
                    ctx.fillText(`BEST: ${bestRef.current}`, SCREEN_WIDTH / 2, bestY)
                }
                // #12480 — the ask stands where the rematch hint was: the
                // ceremony owns the keyboard now, so "any key — rematch" would
                // be a lie. Three slots in the card's own voice — white letters,
                // the active slot blinking yellow (the NEW BEST blink's own
                // cadence), a count that falls in world seconds. The pad's
                // arrows and A drive the same wheel (VirtualControls dispatches
                // Arrow codes + Space), so the phone gets the full ritual.
                if (nameRef.current) {
                    const n = nameRef.current
                    ctx.font = '22px monospace'
                    ctx.fillStyle = '#ffffff'
                    ctx.fillText('ENTER YOUR INITIALS', SCREEN_WIDTH / 2, hintY)
                    const blink = Math.floor(gs.tick / 15) % 2 === 0
                    const slotW = 56
                    const x0 = SCREEN_WIDTH / 2 - slotW * 1.5
                    for (let i = 0; i < NAME_LEN; i++) {
                        const x = x0 + i * slotW
                        ctx.strokeStyle = i === n.slot ? (blink ? '#ffff00' : '#808000') : '#444444'
                        ctx.strokeRect(x - 22, hintY + 16, 44, 52)
                        ctx.font = '36px monospace'
                        ctx.fillStyle = i === n.slot ? (blink ? '#ffff00' : '#ffffff') : '#ffffff'
                        ctx.fillText(n.letters[i], x, hintY + 56)
                    }
                    const secs = Math.max(0, Math.ceil((NAME_HOLD - n.ticks) / 60))
                    ctx.font = '18px monospace'
                    ctx.fillStyle = secs <= 3 ? (blink ? '#ff4040' : '#ffffff') : '#999999'
                    ctx.fillText(`NAME IN ${secs}`, SCREEN_WIDTH / 2, hintY + 96)
                    ctx.font = '14px monospace'
                    ctx.fillStyle = '#999999'
                    ctx.fillText('← → slot    ↑ ↓ letter    SPACE sign', SCREEN_WIDTH / 2, hintY + 126)
                } else {
                    // #3689: the winner screen invites a rematch — the mode keys
                    // are otherwise only in the attract cycle and PauseOverlay.
                    ctx.font = '18px monospace'
                    ctx.fillStyle = '#999999'
                    ctx.fillText('any key — rematch    1 solo    2 hot-seat', SCREEN_WIDTH / 2, hintY)
                }
            }

            // #12480 — the signed board: the table everyone at the cabinet can
            // see. It takes the whole screen (the card behind it waits), the
            // signer's row blinks yellow, and any key (or the hold) hands the
            // board back. Zero-padded scores like the corners (#3689).
            if (signedRef.current && !attractUiRef.current) {
                const s = signedRef.current
                ctx.fillStyle = '#000000'
                ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)
                ctx.font = '36px monospace'
                ctx.fillStyle = '#ffffff'
                ctx.fillText('HIGH SCORES', SCREEN_WIDTH / 2, 90)
                ctx.font = '24px monospace'
                s.table.forEach((e, i) => {
                    const mine = i === s.mine
                    ctx.fillStyle = mine ? (Math.floor(gs.tick / 15) % 2 === 0 ? '#ffff00' : '#ffffff') : '#999999'
                    ctx.fillText(`${String(i + 1).padStart(2, ' ')}.  ${e.initials}  ${String(e.score).padStart(6, '0')}`, SCREEN_WIDTH / 2, 150 + i * 38)
                })
                if (s.mine >= 0) {
                    ctx.font = '18px monospace'
                    ctx.fillStyle = '#00ff00'
                    ctx.fillText('THANKS — SIGNED', SCREEN_WIDTH / 2, 150 + s.table.length * 38 + 16)
                }
                ctx.font = '16px monospace'
                ctx.fillStyle = '#999999'
                ctx.fillText('any key — back', SCREEN_WIDTH / 2, SCREEN_HEIGHT - 24)
            }

            // #3630 slice 2: a joining human gets named on the board once —
            // the CPU seat just handed over, the player needs to see that.
            if (gs.twoP && !gs.p2cpu && gs.tick < joinFlashUntil && !attractUiRef.current && !gs.over) {
                ctx.fillStyle = Math.floor(gs.tick / 10) % 2 === 0 ? '#00ff00' : '#ffffff'
                // 30px survives the ~0.71 phone letterbox (~21px) — the card is
                // the whole point of the join moment and must clear ART.md phone legibility (#3689)
                ctx.font = '30px monospace'
                ctx.fillText('PLAYER 2 JOINED — WASD + F', SCREEN_WIDTH / 2, 120)
                // #3760 — the seat's three buttons get taught at the join moment
                ctx.font = '16px monospace'
                ctx.fillStyle = '#00e5ff'
                ctx.fillText('Z X C — fire LEFT / CENTER / RIGHT', SCREEN_WIDTH / 2, 150)
            }

            ctx.restore()
        }

        let lastTime = 0
        let accumulator = 0
        const FIXED_DT = 1000 / 60
        const loop = (timestamp) => {
            if (!lastTime) lastTime = timestamp
            const frameTime = Math.min(timestamp - lastTime, 100)
            lastTime = timestamp
            if (!pausedRef.current) {
                const rh = document.documentElement.dataset.rotateHint === '1'
                if (rh !== rotHintRef.current) { rotHintRef.current = rh; setRotHint(rh) } // #1748
                accumulator += frameTime
                while (accumulator >= FIXED_DT) {
                    update()
                    accumulator -= FIXED_DT
                }
                draw()
            }
            animationFrameId = requestAnimationFrame(loop)
        }
        init()

        // production report carries the seed (#1473)
        exposeFeedbackState(() => ({
            tick: gs.tick, score: gs.score, done: gs.state === 'gameOver', seed: gs.seed, wave: gs.wave,
            // #3630 slice 2: the hot-seat picture — score stays P1's ledger.
            twoP: gs.twoP, turn: gs.turn, p1: gs.score, p2: gs.score2, p2cpu: gs.p2cpu,
        }))

        mountDbg({
            title: 'MISSILE COMMAND',
            getState: () => [
                `score ${gs.score}  best ${bestRef.current}${newBestRef.current ? ' (new!)' : ''}  wave ${gs.wave}  state ${gs.state}`,
                `cities ${citiesAlive(gs)}/6  ammo ${gs.silos.map((s) => (s.alive ? s.ammo : 'x')).join(',')}  warheads ${gs.warheads.length}  saucers ${gs.saucers.length}`,
                `smarts ${gs.warheads.filter((m) => m.smart && !m.dead).length}  seed ${gs.seed}  tick ${gs.tick}  watch ${gs.watch}`,
                `bonus-city bank ${gs.revivePending} (next ${gs.cityNext})  rising ${gs.reviveFx.length}`,
                gs.twoP ? `2P  turn P${gs.turn}  p1 ${gs.score}  p2 ${gs.score2}  p2 ${gs.p2cpu ? 'CPU' : 'human'}` : `solo`,
            ],
            actions: [
                { label: 'Fire at crosshair', run: () => fireAt(gs, gs.crosshair.x, gs.crosshair.y) },
                { label: 'Skip to wave 6 (saucers)', run: () => { gs.wave = 6; startWave(gs) } },
                { label: 'Skip to wave 7 (smart bombs)', run: () => { gs.wave = 7; startWave(gs) } },
                // #3630 slice 2: swap seat 2 between the CPU gunner and the
                // keyboard human without leaving the panel.
                { label: 'P2 seat: CPU <-> human', run: () => { if (gs.twoP) gs.p2cpu = !gs.p2cpu } },
                { label: 'Force game over', run: () => { gs.cities.forEach((c) => { c.alive = false }); gs.over = true; gs.state = 'gameOver' } },
                // #3753 — bank a bonus city through the REAL credit path and
                // open a hole to redraw it into (the redraw still waits for
                // the wave break, the cheat only accelerates nothing).
                { label: '+10k score (bank a bonus city)', run: () => { addScore(gs, CITY_EVERY); return gs.revivePending } },
                { label: 'Burn a city (hole for the redraw)', run: () => { const c = gs.cities.find((x) => x.alive); if (c) c.alive = false; return citiesAlive(gs) } },
            ],
        })

        // #1637 b29 — the watch contract the pilot drives against (DEV-only).
        if (import.meta.env.DEV) {
            window.__mcTest = {
                watching: () => gs.watch,
                watchSfx: watchSfxLog,
                screen: () => (attractUiRef.current ? 'attract' : gs.state === 'gameOver' ? 'over' : 'play'),
                probe: () => ({
                    tick: gs.tick, score: gs.score, best: bestRef.current, wave: gs.wave, done: gs.over,
                    cities: citiesAlive(gs), silos: gs.silos.filter((s) => s.alive).length,
                    warheads: gs.warheads.length, abms: gs.abms.length, saucers: gs.saucers.length,
                    saucerAt: gs.saucers.map((s) => ({ x: Math.round(s.x), y: Math.round(s.y), dir: s.dir, speed: s.speed })),
                    cruise: gs.warheads.filter((m) => m.cruise).length, // #3638 trail probe
                    cruiseAt: gs.warheads.filter((m) => m.cruise).map((m) => ({ x: Math.round(m.x), y: Math.round(m.y), sx: Math.round(m.startX), sy: Math.round(m.startY) })),
                    juice: gs.debris.length + (gs.flash ? 1 : 0), // #3638 kill-juice probe
                    resist: gs.resist.length, // #3698 outer-immunity shimmer probe
                    reviveBank: gs.revivePending, // #3753 bonus-city bank
                    reviveFx: gs.reviveFx.length, // #3753 rise-in tell live?
                    cityNext: gs.cityNext,
                    attractSmarts: gs.attractSmarts, // #3698 scripted sighting counter
                    smarts: gs.warheads.filter((m) => m.smart && !m.dead).length,
                    smartAt: gs.warheads.filter((m) => m.smart && !m.dead)
                        .map((m) => ({ x: Math.round(m.x), y: Math.round(m.y), tx: m.targetX })),
                    abmSpeeds: gs.abms.map((a) => a.speed),
                    // #3695 — where each in-flight ABM was launched from: the
                    // three-button law seen from the outside (40 / 400 / 760).
                    origins: gs.abms.map((a) => Math.round(a.startX)),
                    smartWave: gs.smartWave,
                    // #3695 — per-silo ammo (-1 = destroyed) so the drive can
                    // watch WHICH magazine the named key spends.
                    silosAmmo: gs.silos.map((s) => (s.alive ? s.ammo : -1)),
                    ammo: gs.silos.reduce((a, s) => a + (s.alive ? s.ammo : 0), 0),
                    watching: gs.watch, seed: gs.seed,
                    // #3630 slice 2: the hot-seat view for the drive script.
                    twoP: gs.twoP, turn: gs.turn, p1: gs.score, p2: gs.score2, p2cpu: gs.p2cpu,
                    winner: gs.over ? winner(gs) : null,
                    // #12480 — the ceremony seen from outside: the standing ask
                    // (letters, slot, world ticks), the signed board (rank, rows),
                    // and the cabinet's table itself.
                    ask: nameRef.current ? { letters: nameRef.current.letters.join(''), slot: nameRef.current.slot, ticks: nameRef.current.ticks } : null,
                    signed: signedRef.current ? { mine: signedRef.current.mine, rows: signedRef.current.table.length } : null,
                    board: boardRef.current,
                    state: gs.state,
                    crosshair: [Math.round(gs.crosshair.x), Math.round(gs.crosshair.y)],
                    // #3707 — the knot hold seen from the outside: which warheads
                    // the watch is holding, and the meet point the board pulses.
                    held: gs.warheads.filter((m) => m.held === true).length,
                    knotAt: gs.warheads.filter((m) => m.held === true && Number.isFinite(m.knotX))
                        .map((m) => ({ x: Math.round(m.knotX), y: Math.round(m.knotY) })),
                }),
                // the drive flips seat 2 without a join flash: the guard and
                // actuation code paths read the flag, which is what's proven.
                p2cpu: (v) => { if (gs.twoP) gs.p2cpu = !!v; return gs.p2cpu },
                // harness-only ferry lift (same cheat DebugKit offers) so a drive
                // script doesn't sit through five waves at 60 fps
                toWave6: () => { gs.wave = 6; startWave(gs); return gs.wave },
                // ...and the smart-bomb lift (#3630)
                toWave7: () => { gs.wave = 7; startWave(gs); return gs.wave },
                // #3698: harness-only stamp of one resist record, so the browser
                // half can prove gs.resist REALLY paints the cyan immunity ring
                // (the rule itself is graded against the real engine in
                // missilecmdcheck — this hook only feeds the renderer).
                resistFx: (x = 400, y = 250) => { gs.resist.push({ x, y, t: 10 }); return gs.resist.length },
                // #3753: harness lifts for the bonus-city drive — bank through
                // the real addScore path and open a hole; the redraw itself is
                // played out for real at the next wave break (endWave above).
                score10k: () => { addScore(gs, CITY_EVERY); return gs.revivePending },
                hole: () => { const c = gs.cities.find((x) => x.alive); if (c) c.alive = false; return citiesAlive(gs) },
                // #3630 slice 2: open a hot-seat run like a player pressing 2,
                // and a harness lift that empties the sky so the wave clears on
                // the next tick (drives the turn flip without waiting minutes).
                start2: () => { startRun(true); return gs.seed },
                endWave: () => {
                    gs.missilesLeftInWave = 0; gs.spawning = false
                    gs.warheads.length = 0; gs.blasts.length = 0; gs.abms.length = 0
                    gs.saucers.length = 0; gs.saucersLeftInWave = 0
                    gs.smartLeftInWave = 0
                    return true
                },
                // #12480: the ceremony lift — a fireball over every city, and the
                // sim's OWN game-over law (#12449) fires on the next target pass.
                // No gs.over hack: the shell sees the real edge, so the drive
                // proves the ask opens off the genuine THE END, not off a flag.
                forceOver: () => {
                    for (const c of gs.cities) {
                        if (c.alive) gs.blasts.push({ x: c.x, y: c.y, radius: 6, growing: false, center: false, color: '#ffffff' })
                    }
                    return citiesAlive(gs)
                },
                // harness fallback for the seat (the pilot presses Y like a player)
                seat: () => { if (!gs.watch) { seat(); } return gs.watch },
                release: () => { release(); return gs.watch },
                start: () => { startRun(); return gs.seed },
                // #3707 — a knot on demand: the checker's proven crossing pair
                // (meet point 402,328) placed on the live board under a wave-9
                // deficit, so a screenshot can show the hold tell and a drive can
                // watch the crowd-kill moment. Harness lift, DEV-only like the rest.
                knotDemo: () => {
                    gs.wave = 9; startWave(gs, { noSmart: true })
                    gs.spawning = false
                    gs.missilesLeftInWave = 2
                    gs.saucersLeftInWave = 0; gs.saucers.length = 0
                    gs.warheads.length = 0; gs.abms.length = 0; gs.blasts.length = 0
                    gs.silos.forEach((s) => { s.ammo = 1 })
                    gs.warheads.push(
                        { id: 901, x: 300, y: 200, startX: 300, startY: 0, targetX: 500, targetY: 450, speed: 1, color: '#f00', coverUntil: 0 },
                        { id: 902, x: 500, y: 196.86, startX: 500, startY: 0, targetX: 320, targetY: 450, speed: 1, color: '#f00', coverUntil: 0 },
                    )
                    return true
                },
            }
        }

        return () => {
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keyup', handleKeyUp)
            window.removeEventListener('mousemove', handleMouseMove)
            window.removeEventListener('mousedown', handleClick)
            window.removeEventListener('resize', resize)
            window.removeEventListener('touchstart', markTouch)
            canvas.removeEventListener('pointerdown', handleCanvasTap)
            cancelAnimationFrame(animationFrameId)
            unexposeFeedbackState()
            unmountDbg()
            if (import.meta.env.DEV) { if (window.__mcTest) delete window.__mcTest }
        }
    }, [])

    return (
        <div className="mc-shell fixed inset-0 bg-black flex items-center justify-center p-4">
            {/* #12464 gap 1: the landscape band-fit (#12007 GravelYard / #12483
                IronKeep family). The stage scaled to width with no height cap,
                so a phone-landscape shell cropped the 4:3 board 60 px (canvas
                t:-28 b:422 at 844x390) and the shell footer band printed over
                the SCORE row. Measured, not guessed: the landscape chrome is the
                footer band on top (y 6..52) and the pad bar on the bottom (a
                98 px band off the viewport floor at both 844x390 and 667x375),
                so the reserve drops to ~10rem there and the shell padding seats
                the board in the free band between them. Portrait and desktop
                keep the plain 600 px shelf (the cap never binds). */}
            <style>{`
                .mc-stage { width: min(600px, 100%); }
                @media (max-height: 540px) and (orientation: landscape) {
                    .mc-stage { width: min(600px, 100%, calc((var(--shell-h) - 10rem) * 4 / 3)); }
                    .mc-shell { padding-top: 3.5rem; padding-bottom: 6.5rem; }
                }
            `}</style>
            <div ref={containerRef} className="mc-stage relative aspect-[4/3] border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black">
                <canvas ref={canvasRef} className="block w-full h-full cursor-none" />
                {paused && <PauseOverlay game={GAMES.find(g => g.label === 'MISSILE COMMAND')} onResume={handleResume} />}
                {/* #1654: the discoverable WATCH line, before the first Y press.
                    #1748 consumer: RotateHint's card lands dead-center on this 4:3
                    letterbox (its dismiss button sits exactly on the pill), so the
                    whole centered block steps aside while the hint is up — after a
                    rotate or a PLAY-IN-PORTRAIT dismissal the pill is back, reachable. */}
                {attractUi && !paused && !rotHint && (
                    <div className="absolute inset-x-0 z-[70] flex flex-col items-center gap-2 pointer-events-none" style={{ bottom: '24%' }}>
                        <div className="text-emerald-200/70 font-mono text-[11px] tracking-widest">{WATCH_ATTRACT_HINT}</div>
                        <AttractWatchButton />
                        {/* #3630 slice 2: the hot-seat entry — a tap target so a
                            phone gets two-player-vs-CPU too (AGENTS.md: the CPU
                            seat is the default; a second pad is not). */}
                        <button
                            type="button"
                            aria-label="Start two-player game versus the CPU"
                            className="pointer-events-auto mt-1 rounded border border-amber-300/50 px-3 py-1 font-mono text-[11px] tracking-widest text-amber-200/90 active:bg-amber-300/10"
                            onPointerDown={(e) => {
                                e.stopPropagation()
                                window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2', key: '2' }))
                            }}
                        >
                            2P — VS CPU (OR PRESS 2)
                        </button>
                    </div>
                )}
                {/* #1637 b29 — the proven route; any key, click, mouse or tap takes over.
                    #3630 slice 2: hidden in hot-seat — there the gunner owns seat 2. */}
                {!attractUi && watching && <WatchToast className="fixed z-50" />}
                {!attractUi && !paused && !twoP && (
                    <div className="fixed z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + var(--rail-w, 0px))' }}>
                        <WatchButton on={watching} />
                    </div>
                )}
            </div>
            {/* #3695 — the FAST button rides the registry pad declaration
                (reads a/b, button 1 KeyB): phones call the center battery at
                the tapped crosshair. KeyB (not Digit2) so at attract it is an
                inert ad — attract 2 keeps meaning "two player". */}
            <VirtualControls visible={!paused && !attractUi} />
        </div>
    )
}

export default MissileCommandGame
