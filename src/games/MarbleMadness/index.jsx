import React, { useEffect, useRef } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, NO_GUIDE, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { GAMES } from '../../config/games'
import { mountDbg } from '../../utils/DebugKit'
import { makeGame, step, CFG, seatRival } from './sim.js'
import { RACES, GRID, W, H, TW, TH, TZ, PAIRS, SKY_TOP, SKY_BOT, SIDE1, SIDE2, tileTint, bedFor, musicStepFor } from './levels.js'
import { dynamicsFor } from './dynamics.js'
import { wobbleAt, knockVibrato, WOBBLE_TICKS } from './wobble.js'
import { ZOOM_BASE, ZOOM_SMOOTH, targetZoom, goalCompass, portraitZoom } from './camera.js'
import { plan, bfsPath, press, decide } from './planner.js'
import { padState } from '../../utils/padState'
import { exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'

// MARBLE MADNESS (Atari 1984) — iso heightmap course, inertial trackball.
// All physics/rules live in sim.js (pure, deterministic); this file is painter
// + HUD + input. Attract mode replays a scripted winning run of all six races.

// #12384 scout round 2: the cabinet's NVRAM law — a run is worth beating.
// The 1984 machine kept its high score in non-volatile RAM and named it on the
// attract card; this port answered a reload with an empty localStorage and
// SCORE 0 after an 813900 campaign, so no run ever meant anything. Pure
// persistence, painter-side: the sim and the state hashes never see it. The
// gate (who may write) lives at the end beat in the loop — the attract demo
// and a pure WATCH seat are not player runs.
const HI_KEY = 'marble.hiscore'
const loadHi = () => {
    try {
        const n = parseInt(localStorage.getItem(HI_KEY) || '0', 10)
        return Number.isFinite(n) && n > 0 ? n : 0
    } catch { return 0 }
}
const saveHi = (n) => {
    if (n <= loadHi()) return false
    try { localStorage.setItem(HI_KEY, String(n)); return true } catch { return false }
}

const OX = W / 2
const OY = 118

const isoX = (x, y) => OX + (x - y) * (TW / 2)
const isoY = (x, y, z) => OY + (x + y) * (TH / 2) - z * TZ

// Follow camera (#265): the course is drawn at a zoom and the marble is held at
// ANCHOR, so each race scrolls several screens and the course runs off every
// edge — the cabinet's long downhill run, not a diorama. #1758 item 5 adds the
// cabinet's per-section push-in: `camZoom` eases toward `camera.js`'s target,
// tightening on the narrow sky bridges and pulling back over open aprons. All of
// it is painter-side only; the deterministic sim in sim.js never sees it.
// #9520 gap 2: the anchor X is scale-invariant (the world pass fits the design
// width to the CSS width, so k*ANCHOR_X is always the frame's centre); the
// anchor Y is set by resize() — 40% of the frame whatever its shape — so a tall
// phone cabinet sees more course instead of letterboxing it.
// #12064: on a TALL frame that "more course" read as a thin band and a
// glance-dot marble, so resize() also sets `pz` — portraitZoom's push-in
// factor, 1 on every shape at or below 1.5 aspect (desktop, harness viewports)
// and up to 1.8 on the capped 1:2 phone box. It multiplies camZoom at the world
// pass and the anchor maths only: the section law (targetZoom) and the sim are
// untouched, and the compass/rival markers ride toScreen, so they follow.
let camZoom = ZOOM_BASE
const ANCHOR_X = W / 2

// #5375 art pass — skirts are texture, not flat fills (ART.md bar 3): each
// skirt quad gets a vertical shade gradient (light at the top seam, dark into
// the void) plus one 1px stratum line, so the island's underside reads as cut
// stone under the #3895 grain. #10298: the courses stagger column to column
// (hashed depths) and the void falloff deepens, so the largest surface in the
// frame reads as cliff strata at play scale instead of corduroy.
// Painter-only; the sim never sees it.
const shade = (hex, f) => {
    const n = parseInt(hex.slice(1), 16)
    const ch = (v) => Math.max(0, Math.min(255, Math.round(v * f)))
    return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`
}
const SIDE1_HI = shade(SIDE1, 1.22)
const SIDE1_MID = shade(SIDE1, 0.78)
const SIDE1_LO = shade(SIDE1, 0.36)
const SIDE2_HI = shade(SIDE2, 1.22)
const SIDE2_MID = shade(SIDE2, 0.78)
const SIDE2_LO = shade(SIDE2, 0.36)

// #8236 art pass — the tops join the skirts' language: eight spot offsets
// inside the diamond (|du|+|dv| <= 0.2 from the centre) for the hashed grain
// speckles, so a tile's grain never repeats across the board.
const TOP_SPECK = [
    [0.3, 0.5], [0.5, 0.3], [0.7, 0.5], [0.5, 0.7],
    [0.4, 0.4], [0.6, 0.6], [0.4, 0.6], [0.6, 0.4],
]


let attractPlan = null
const attractScript = () => {
    if (!attractPlan) attractPlan = plan(0, { maxTicks: 60 * 60 * 9 }).script
    return attractPlan
}

const MarbleMadnessGame = () => {
    const canvasRef = useRef(null)
    const boxRef = useRef(null) // #9520 gap 2: the measured stage (cabinet box)
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)
    const [watching, setWatching] = React.useState(false) // #1637 WATCH: marblecheck's autopilot runs the course
    const watchingRef = useRef(false)
    // #9520 gap 5: WATCH seating honesty. The proven route is decide()'s BFS
    // arc-steer from tick zero with zero input — on a fresh unsteered run the
    // live marble is still exactly on plan()'s own trajectory (sim.js is pure:
    // same seed, same zero input, bit-identical state), so the seat continues
    // it. One steer and the marble left that line: no guide exists from here,
    // and Y declines with the shared no-guide copy instead of re-planning a
    // fake route from the live marble. droveRef gates the seat; canSeat
    // mirrors it for the pill's disabled state.
    const droveRef = useRef(false)
    const [canSeat, setCanSeat] = React.useState(true)
    const [noGuide, setNoGuide] = React.useState(false)
    const [screen, setScreen] = React.useState('attract') // #1637 mirror of the effect's mode for the WATCH chrome
    const screenRef = useRef('attract')
    const hudRef = useRef(null) // #12063: the HUD layout the painter last chose (DEV spy)

    const handleResume = () => {
        setPaused(false)
        pausedRef.current = false
        canvasRef.current?.focus()
    }

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        canvas.width = W
        canvas.height = H
        ctx.imageSmoothingEnabled = false

        // #9520 gap 2 — the measured stage. The old box was `w-full
        // max-w-[720px] aspect-[4/3]`: on a 390×844 phone the 512×384 canvas
        // landed as 354×265 CSS between black bands (a third of the viewport),
        // the 11px HUD strip rendered at ~7.7px, and the drag zone floated far
        // above the pad chrome. resize() fits the box to the viewport (Asteroids'
        // #3460 shape): 4:3 when it fits, height-fit on short landscape (the
        // latent 640×426 overflow dies with it), and on TALL viewports the box
        // fills the height (aspect capped 1:2) so the cabinet reaches the pad.
        // The canvas then renders 1:1 CSS×dpr — no downscale — and the painter
        // splits: the WORLD pass scales by k = cssW/512 (design space, marble
        // anchored at 40% of whatever frame), the CHROME pass (HUD, banners,
        // attract card, GAME OVER, compass) draws at cs = max(1, k) so text
        // never renders below its designed px. Desktop answers cw×ch = 512×384
        // and anchor 154 — the present layout, unchanged to the pixel.
        let cssW = W
        let cssH = H
        let k = 1
        let cs = 1
        let cw = W
        let ch = H
        let dpr = 1
        let anchorY = Math.round(H * 0.40)
        let pz = 1 // #12064: the tall-phone push-in (portraitZoom of the frame)
        const resize = () => {
            const box = boxRef.current
            const parent = box?.parentElement
            if (!box || !parent || !canvas) return
            const availW = parent.clientWidth - 32 // the p-4 shell
            const availH = parent.clientHeight - 32
            if (availW <= 0 || availH <= 0) return
            const capW = Math.min(720, availW)
            let boxW
            let boxH
            // the border-2 box is border-box: size it so the CONTENT (what the
            // canvas fills) is the exact ratio — desktop then answers
            // cw×ch = 512×384 and anchor 154, the present layout to the pixel.
            if (availH > availW * 2) {
                // tall portrait: fill the height, aspect capped 1:2
                boxW = capW
                boxH = Math.min(availH, capW * 2)
            } else if ((capW - 4) * 3 / 4 + 4 <= availH) {
                // 4:3 fits — the present behaviour
                boxW = capW
                boxH = Math.round((boxW - 4) * 3 / 4) + 4
            } else {
                // short landscape: height-fit (#3460 — the stage fits the
                // viewport, not just the width cap)
                boxH = availH
                boxW = Math.min(720, Math.round((boxH - 4) * 4 / 3) + 4)
            }
            box.style.width = `${boxW}px`
            box.style.height = `${boxH}px`
            const rect = canvas.getBoundingClientRect() // content box, CSS px
            if (rect.width <= 0 || rect.height <= 0) return
            dpr = window.devicePixelRatio || 1
            canvas.width = Math.max(1, Math.round(rect.width * dpr))
            canvas.height = Math.max(1, Math.round(rect.height * dpr))
            ctx.imageSmoothingEnabled = false // a canvas.width write resets it
            cssW = rect.width
            cssH = rect.height
            k = cssW / W
            cs = Math.max(1, k)
            cw = cssW / cs
            ch = cssH / cs
            anchorY = Math.round((cssH * 0.40) / k)
            pz = portraitZoom(cssW, cssH) // #12064: 1 everywhere but tall portrait
        }
        window.addEventListener('resize', resize)
        resize()

        let mode = 'attract'
        // #9520 gap 6: the second seat — 'solo' | 'cpu' | 'p2'. Painter-side
        // only: the sim learns the seat from gs.rival (seatRival), and the loop
        // feeds the rival's input (CPU BFS with a reaction lag, or P2's WASD).
        let seat = 'solo'
        let cpuInp = null // the CPU's held input between re-decides (reaction lag)
        const CPU_LAG = 12 // ticks between CPU re-decides — an opponent, not a mirror
        const keysP2 = { up: false, left: false, down: false, right: false }
        // #1637 mirror the mode for the shared WATCH chrome (toast/pill/hint)
        const screenState = (m) => { if (screenRef.current !== m) { screenRef.current = m; setScreen(m) } }
        let gs = null
        // #12384: the cabinet's NVRAM, mirrored painter-side. hiScore is the
        // persisted record; hiNew flags THIS run's card flash; hiSaved gates
        // the end-beat write to once per run (startRun re-arms both).
        let hiScore = loadHi()
        let hiNew = false
        let hiSaved = false
        let script = null
        let scriptT = 0
        let unmountDbg = null
        const keys = { ArrowLeft: false, ArrowRight: false, ArrowUp: false, ArrowDown: false }
        // The arrows are the digital read; padState.engaged means the floating
        // stick or a gamepad stick is pushed, and its vector is the trackball.
        const inp = () => {
            const o = { left: keys.ArrowLeft, right: keys.ArrowRight, up: keys.ArrowUp, down: keys.ArrowDown }
            if (padState.engaged) o.analog = { x: padState.x, y: padState.y }
            return o
        }

        let particles = []
        let banner = null
        let shake = 0
        // #1758 item 4 — spin/rock left after a steely knock (painter-side;
        // counts down per world tick, never in the sim, hashes untouched).
        let wob = 0
        let demoTicks = 0
        // follow-camera state: smoothed marble position in tile space + the iso
        // center it currently maps to the anchor. Painter-side, never in the sim.
        const cam = { wx: 0, wy: 0, z: 0, init: false }
        let camIsoX = 0
        let camIsoY = 0
        // #12008 art pass — the rolling marble. The cabinet's ball never slid:
        // its surface swept across the face in the direction of travel and
        // wrapped the back. Each marble keeps a painter-side roll accumulator
        // (screen travel per frame -> phase + smoothed axis); the sim never
        // sees any of it. The gloss stays pinned — a light source does not
        // roll with the ball.
        const rollOf = () => ({ a: 0, ax: 1, ay: 0, px: null, py: null })
        const rollP = rollOf()
        const rollR = rollOf()
        const resetCam = () => { cam.wx = gs.m.x; cam.wy = gs.m.y; cam.z = gs.m.z; cam.init = true; camZoom = ZOOM_BASE; rollP.px = null; rollR.px = null }
        const toScreen = (x, y, z) => [ANCHOR_X + camZoom * pz * (isoX(x, y) - camIsoX), anchorY + camZoom * pz * (isoY(x, y, z) - camIsoY)]
        // advance one marble's roll: phase from screen travel, axis smoothed so
        // a reversal sweeps the surface instead of snapping it across the face
        const stepRoll = (r, x, y) => {
            if (r.px != null) {
                const s0 = toScreen(r.px, r.py, 0)
                const s1 = toScreen(x, y, 0)
                const dx = s1[0] - s0[0]
                const dy = s1[1] - s0[1]
                const d = Math.hypot(dx, dy)
                if (d > 0.02) {
                    r.a += d
                    const tx = dx / d
                    const ty = dy / d
                    r.ax += (tx - r.ax) * 0.2
                    r.ay += (ty - r.ay) * 0.2
                    const n = Math.hypot(r.ax, r.ay) || 1
                    r.ax /= n
                    r.ay /= n
                }
            }
            r.px = x
            r.py = y
        }
        const marblePx = () => { const mm = gs.m; const s = toScreen(mm.x, mm.y, mm.z); return { x: s[0], y: s[1] - 5 * camZoom * pz } }
        // Background depth pass (#4884 art & fidelity): the old starfield was
        // seeded `% 100`, so all seventy stars sat in a 100px band up top and
        // read as one diagonal clump — everything under the course was the bare
        // sky gradient, half the frame with no texture and no motion (ART.md
        // bar 3). Now three layers, all painter-only, sim never sees them: a
        // twinkling tier spread over the WHOLE sky, a fainter static deep tier,
        // and slow drifting dust motes over the void so the space under the
        // course reads as depth. The vignette below darkens the void toward the
        // bottom edge; the course paints over it and stays bright.
        // #9520 gap 2: the sky seeds are NORMALIZED (0..1) and stretched to the
        // frame at draw time — stable across resizes (no re-seed jump when a
        // phone's chrome slides), and the tall cabinet's void keeps the same
        // three-tier texture the #4884 pass built.
        const stars = []
        for (let i = 0; i < 70; i++) stars.push([((i * 173) % 997) / 997, ((i * 97) % 991) / 991, (i * 37) % 3])
        const deep = []
        for (let i = 0; i < 60; i++) deep.push([((i * 211 + 53) % 997) / 997, ((i * 149 + 29) % 991) / 991])
        const dust = []
        for (let i = 0; i < 26; i++) dust.push([((i * 211) % 997) / 997, 0.39 + 0.61 * (((i * 137) % 991) / 991), 0.10 + (i % 4) * 0.04, 0.08 + (i % 3) * 0.06])

        // ---- audio -----------------------------------------------------------
        // #1752: the races finally sing. A continuous virtuosic bed (original,
        // Marsyas idiom — see AudioController) runs from the first race, walks
        // faster each race, switches to the variation-up for SILLY/ULTIMATE,
        // ducks under the big hits, and stops only when the run ends. During
        // attract the bed rides the demo the way the cabinet's attract played
        // through (the AudioContext stays locked until the first tap anyway).
        const sfx = (ev) => {
            switch (ev.type) {
                case 'tickBeep': audioController.playTone(ev.secs <= 3 ? 1100 : 800, 0.06, 'square', 0.12); break
                case 'steelieHit': audioController.playTone(180, 0.12, 'square', 0.2); audioController.playNoise(0.1, 0.18); audioController.duckMusic(0.75, 0.35); break
                case 'shatter': audioController.playNoise(0.25, 0.3); audioController.playSweep(900, 120, 0.3, 'sawtooth', 0.18); audioController.duckMusic(0.55, 0.5); break
                case 'void': audioController.playSweep(700, 90, 0.45, 'sine', 0.18); audioController.duckMusic(0.55, 0.5); break
                case 'munch': audioController.playSweep(500, 90, 0.2, 'square', 0.2); audioController.duckMusic(0.55, 0.5); break
                // #9520 gap 1: the clock running out was the quietest death in
                // the game — no sfx case at all. The cabinet's answer is a
                // buzzer: a low square saw-down under a noise bed, music ducked.
                case 'timeUp': audioController.playSweep(320, 55, 0.55, 'square', 0.2); audioController.playNoise(0.2, 0.22); audioController.duckMusic(0.5, 0.55); break
                case 'acid': audioController.playSweep(300, 80, 0.35, 'sawtooth', 0.18); break
                case 'bounce': audioController.playSweep(250, 700, 0.15, 'sine', 0.16); break
                case 'throw': audioController.playSweep(200, 900, 0.2, 'triangle', 0.15); break
                case 'land': audioController.playTone(120, 0.05, 'triangle', 0.1); break
                case 'respawn': audioController.playSweep(400, 900, 0.2, 'sine', 0.12); break
                case 'practiceRestart': audioController.playTone(300, 0.15, 'triangle', 0.15); audioController.setMusicStep(musicStepFor(ev.race ?? 0)); break
                case 'raceStart': {
                    audioController.playTone(600, 0.09, 'square', 0.12)
                    const bed = bedFor(ev.race)
                    audioController.startMusic(bed)
                    audioController.setMusicStep(musicStepFor(ev.race))
                    break
                }
                case 'raceClear':
                    audioController.duckMusic(0.6, 0.6);
                    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => audioController.playTone(f, 0.12, 'square', 0.14), i * 90))
                    break
                // #9520 gap 6: the rival reaching the goal — a square saw-down
                // (the race slipping away), music ducked, no shatter bed: the
                // player's marble is untouched.
                case 'rivalWon': audioController.playSweep(520, 130, 0.5, 'square', 0.2); audioController.duckMusic(0.6, 0.5); break
                case '1up': [784, 1047, 1319].forEach((f, i) => setTimeout(() => audioController.playTone(f, 0.1, 'square', 0.14), i * 80)); break
                case 'win': audioController.stopMusic(); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => setTimeout(() => audioController.playTone(f, 0.14, 'square', 0.16), i * 110)); break
                case 'over': audioController.stopMusic(); audioController.playSweep(400, 60, 0.8, 'sawtooth', 0.2); break
            }
        }

        const consumeEvents = () => {
            for (const ev of gs.events) {
                sfx(ev)
                // the race banners are gameplay text — they never stack onto
                // the attract screen (ART.md rule 6)
                if (mode !== 'attract') {
                    if (ev.type === 'raceStart') banner = { text: RACES[ev.race].name + (ev.carry ? `  +${Math.round(ev.carry / 60)}s CARRY` : ''), t: 110, big: true }
                    if (ev.type === 'raceClear') banner = { text: `RACE CLEAR  +${ev.pts}`, t: 120, big: true }
                    if (ev.type === '1up') banner = { text: '1UP!', t: 90, big: true }
                    if (ev.type === 'win') banner = { text: 'COURSE COMPLETE!', t: 240, big: true }
                    // #9520 gap 1: TIME UP! — t tied to the dying beat
                    // (CFG.deathT 90): the banner clears exactly when the GAME
                    // OVER card lands, never stacking onto it.
                    if (ev.type === 'timeUp') banner = { text: 'TIME UP!', t: 88, big: true }
                    // #9520 gap 6: the rival's goal costs a life — the dying
                    // beat already owns the freeze, the banner tells who won.
                    if (ev.type === 'rivalWon') banner = { text: 'RIVAL TAKES THE RACE  −1 LIFE', t: CFG.deathT, big: true }
                }
                // #9520 gap 1: timeUp joins the death branch — the burst lands on
                // the marble's own tile. The sim event carries no coordinates
                // (sim.js stays untouched: hashes and the attract replay stay
                // bit-identical), and consumeEvents runs the tick the event
                // fired, so gs.m IS the spot the clock ran out on.
                // #9520 gap 6: a rival shatter (who:'rival') wears cold blue and
                // shakes half as hard — it's the rival's news, not yours.
                if (ev.type === 'shatter' || ev.type === 'void' || ev.type === 'munch' || ev.type === 'timeUp') {
                    shake = ev.who === 'rival' ? 6 : 12
                    const ex = ev.x ?? gs.m.x, ey = ev.y ?? gs.m.y
                    for (let i = 0; i < 16; i++) particles.push({
                        x: isoX(ex, ey), y: isoY(ex, ey, ev.z ?? gs.m.z),
                        vx: (Math.random() - 0.5) * 3.4, vy: -Math.random() * 3 - 0.4, life: 46,
                        c: ev.who === 'rival'
                            ? ['#60b0ff', '#a0d8ff', '#fff', '#2060d0'][i % 4]
                            : ['#ff5060', '#ffb060', '#fff', '#d03040'][i % 4],
                    })
                }
                if (ev.type === 'steelieHit') {
                    shake = ev.who === 'rival' ? 3 : 6
                    // #9520 gap 6: only the player's marble leaves a hit spinning
                    if (ev.who !== 'rival') wob = WOBBLE_TICKS // the marble leaves the hit spinning (item 4)
                    for (let i = 0; i < 8; i++) particles.push({
                        x: isoX(ev.x, ev.y), y: isoY(ev.x, ev.y, ev.z ?? gs.m.z),
                        vx: (Math.random() - 0.5) * 2, vy: -Math.random() * 2, life: 26, c: '#ffe28a',
                    })
                }
            }
            gs.events.length = 0
        }

        // #9520 gap 5: the no-guide chip — the shared decline copy plus a
        // ~1.5 s fuse (#1663 law, RobotLab's polish). Cleared on every fresh
        // bench so a new run never inherits the last one's refusal.
        let ngTimer = 0
        const clearNoGuide = () => { clearTimeout(ngTimer); setNoGuide(false) }

        const startRun = (seatMode = 'solo') => {
            const pin = seedFromQuery()
            gs = makeGame(pin != null ? pin >>> 0 : 0)
            // #9520 gap 6: seat the second marble for the rival modes. Solo never
            // touches gs.rival — the attract replay and the pinned hashes are the
            // one-marble build, bit for bit.
            seat = seatMode
            cpuInp = null
            if (seatMode !== 'solo') seatRival(gs)
            mode = 'play'
            screenState('play')
            watchingRef.current = false; setWatching(false) // #1637 a new run starts in your hands
            hiNew = false; hiSaved = false // #12384 the NVRAM write re-arms for the new run
            // #9520 gap 5: a fresh bench seats again. #9520 gap 6: except a
            // rival run — no proven tick-0 route exists once a second marble
            // races you, so the bench starts "driven" and Y declines honestly.
            droveRef.current = seatMode !== 'solo'; setCanSeat(seatMode === 'solo')
            clearNoGuide()
            script = null
            particles = []
            resetCam()
            banner = { text: seatMode === 'cpu' ? 'VS CPU — FIRST TO THE GOAL TAKES THE RACE'
                : seatMode === 'p2' ? '2P — P1 ARROWS · P2 WASD'
                    : RACES[0].name, t: seatMode === 'solo' ? 110 : 130, big: true }
            // race 1 has no raceStart event (makeGame loads it silently) —
            // the bed starts here instead; the key/tap that gets here IS the
            // user gesture, so the AudioContext is already unlocked.
            audioController.startMusic(bedFor(0))
            audioController.setMusicStep(musicStepFor(0))
            bedLvl = 1
            bedVib = 0 // fresh bank — the loop re-applies the swell from tick one
            wob = 0
        }

        const startAttract = () => {
            gs = makeGame(0)
            script = attractScript()
            scriptT = 0
            demoTicks = 0
            mode = 'attract'
            seat = 'solo'; cpuInp = null // #9520 gap 6: the demo is the solo build
            keysP2.up = keysP2.left = keysP2.down = keysP2.right = false
            screenState('attract')
            watchingRef.current = false; setWatching(false) // #1637 watch never lingers
            droveRef.current = false; setCanSeat(true) // #9520 gap 5: the bench resets with the demo
            clearNoGuide()
            particles = []
            resetCam()
            banner = null
            wob = 0
        }

        // ---- painter ---------------------------------------------------------
        // #6558 art pass — the skirt speaks the top's language: bed lines at
        // three depths (the 0.55 stratum stays, 0.3 reads light, 0.8 dark),
        // hashed vertical grain columns and a lit top lip where the rock
        // catches the sky. Deterministic per tile (h), painter-only — the sim
        // never sees it and nothing here draws twice per frame edge.
        const skirtFace = (c0, r0, c1, r1, z, d, h) => {
            const x0 = isoX(c0, r0), x1 = isoX(c1, r1)
            const y0 = isoY(c0, r0, z), y1 = isoY(c1, r1, z)
            const yd = isoY(c0, r0, z - d) - y0
            ctx.lineWidth = 1
            // #10298: one quiet seam splits the column. The old three
            // hairlines per column blurred into corduroy at play scale —
            // the largest surface in the frame read as a curtain, not stone.
            const sx = x0 + (x1 - x0) * 0.5
            const sy = y0 + (y1 - y0) * 0.5
            ctx.strokeStyle = 'rgba(6,8,24,0.16)'
            ctx.beginPath()
            ctx.moveTo(sx, sy + 1)
            ctx.lineTo(sx, sy + yd - 1)
            ctx.stroke()
            // cut-stone courses: two strata per column at hashed depths, so
            // the cut lines break column to column instead of ringing the
            // island; a faint chisel-light rides above each dark cut.
            for (let i = 0; i < 2; i++) {
                const f = Math.max(0.12, Math.min(0.88, 0.3 + 0.42 * i + (((h >> (i * 2)) & 3) - 1.5) * 0.07))
                const yb0 = isoY(c0, r0, z - d * f), yb1 = isoY(c1, r1, z - d * f)
                ctx.strokeStyle = 'rgba(6,8,24,0.30)'
                ctx.beginPath()
                ctx.moveTo(x0, yb0)
                ctx.lineTo(x1, yb1)
                ctx.stroke()
                ctx.strokeStyle = 'rgba(255,255,255,0.07)'
                ctx.beginPath()
                ctx.moveTo(x0, yb0 - 1)
                ctx.lineTo(x1, yb1 - 1)
                ctx.stroke()
            }
            // sky-light lip on the top seam
            ctx.strokeStyle = 'rgba(190,235,255,0.20)'
            ctx.beginPath()
            ctx.moveTo(x0, y0 + 1.5)
            ctx.lineTo(x1, y1 + 1.5)
            ctx.stroke()
        }

        const diamond = (c, r, z, fill) => {
            ctx.fillStyle = fill
            ctx.beginPath()
            ctx.moveTo(isoX(c, r), isoY(c, r, z))
            ctx.lineTo(isoX(c + 1, r, z), isoY(c + 1, r, z))
            ctx.lineTo(isoX(c + 1, r + 1, z), isoY(c + 1, r + 1, z))
            ctx.lineTo(isoX(c, r + 1, z), isoY(c, r + 1, z))
            ctx.closePath()
            ctx.fill()
        }

        const draw = () => {
            // #9520 gap 2: one canvas pixel-pair per CSS pixel×dpr — the base
            // transform is reset every frame; the world pass then scales by k
            // and the chrome pass by cs (both see design-fitted coordinates).
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            // #11005 art pass — "island over the abyss". The old bottom vignette
            // started at 0.55H and landed as a hard horizontal seam across the
            // stars; the field read as flat navy + frozen specks (the seven-games
            // -have-it void, ART.md Rule 1). Now one smooth full-height depth
            // rating (no band edge), an electric-blue glow pooling under the
            // island so the course has a reason to hover and the bright tiles pop
            // off a darker rated void, and a slow parallax drift on the deep star
            // tier so the void moves. Painter-only; the sim never sees any of it.
            const sky = ctx.createLinearGradient(0, 0, 0, cssH)
            sky.addColorStop(0, SKY_TOP)
            sky.addColorStop(0.62, SKY_BOT)
            sky.addColorStop(1, '#03040c')
            ctx.fillStyle = sky
            ctx.fillRect(0, 0, cssW, cssH)
            // depth glow: the cliff's own blue, centred low where the island mass
            // sits — reads as light pooling in the abyss beneath it, so the bright
            // tiles pop off the rated void.
            const glow = ctx.createRadialGradient(cssW * 0.5, cssH * 0.66, 10, cssW * 0.5, cssH * 0.66, cssW * 0.6)
            glow.addColorStop(0, 'rgba(15,140,224,0.24)')
            glow.addColorStop(0.5, 'rgba(10,86,168,0.10)')
            glow.addColorStop(1, 'rgba(10,86,168,0)')
            ctx.fillStyle = glow
            ctx.fillRect(0, 0, cssW, cssH)
            // the twinkle tier keeps its pinned normalized positions (the marblecheck
            // source-pin); motion comes from the deep tier drifting slower than the
            // dust motes — a two-speed parallax over the void.
            ctx.fillStyle = 'rgba(255,255,255,0.7)'
            for (const [su, sv, tw] of stars) {
                if ((gs.tick >> 4) % 3 === tw % 3) continue
                ctx.fillRect(su * cssW, sv * cssH, 1, 1)
            }
            ctx.fillStyle = 'rgba(190,205,255,0.30)'
            for (const [su, sv] of deep) ctx.fillRect((su * cssW + gs.tick * 0.03) % cssW, sv * cssH, 1, 1)
            for (const [su, sv, al, sp] of dust) {
                ctx.fillStyle = `rgba(200,214,255,${al})`
                ctx.fillRect((su * cssW + gs.tick * sp) % cssW, sv * cssH, 1, 1)
            }

            ctx.save()
            ctx.scale(k, k) // #9520 gap 2: the world pass — design space, fitted to the CSS width
            if (shake > 0) {
                shake--
                ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4)
            }

            // follow camera: smooth the marble's position, hold it at ANCHOR so
            // the course scrolls under it and runs off every screen edge
            const cm = gs.m
            if (!cam.init) { cam.wx = cm.x; cam.wy = cm.y; cam.z = cm.z; cam.init = true }
            cam.wx += (cm.x - cam.wx) * 0.28
            cam.wy += (cm.y - cam.wy) * 0.28
            cam.z += (cm.z - cam.z) * 0.34
            camIsoX = isoX(cam.wx, cam.wy)
            camIsoY = isoY(cam.wx, cam.wy, cam.z)
            // #1758 item 5 — push in over the narrow bridges: ease the zoom toward
            // this cell's corridor width (painter-side; the sim never sees it).
            camZoom += (targetZoom(gs.heights, GRID, Math.floor(cm.y), Math.floor(cm.x)) - camZoom) * ZOOM_SMOOTH
            ctx.translate(ANCHOR_X, anchorY)
            ctx.scale(camZoom * pz, camZoom * pz) // #12064: pz pushes the tall-phone world toward the ball
            ctx.translate(-camIsoX, -camIsoY)

            const pairIdx = gs.race.pairs % PAIRS.length
            const minZ = gs.heights.flat().reduce((a, b) => Math.min(a, b), 99)
            for (let s = 0; s <= 2 * (GRID - 1); s++) {
                for (let r = Math.max(0, s - GRID + 1); r <= Math.min(GRID - 1, s); r++) {
                    const c = s - r
                    const z = gs.heights[r][c]
                    if (z < 0) continue
                    // side skirts toward lower/void neighbors (south then east)
                    const zr = r + 1 < GRID ? gs.heights[r + 1][c] : -1
                    const zc = c + 1 < GRID ? gs.heights[r][c + 1] : -1
                    const zn = r > 0 ? gs.heights[r - 1][c] : -1
                    const zw = c > 0 ? gs.heights[r][c - 1] : -1
                    const dS = z - (zr >= 0 ? Math.min(zr, z) : minZ)
                    const dE = z - (zc >= 0 ? Math.min(zc, z) : minZ)
                    // #12301 art pass — the island finally has a key light. The
                    // skirt tables were assigned key-from-upper-RIGHT (the bright
                    // electric table on the east/right face), against the shelf's
                    // NW-light language (sandstorm's NW ridges, emberwood's sun):
                    // every face read evenly self-lit, a flat blue sheet. Now the
                    // LIGHT table (SIDE1_*, electric) sits on the screen-LEFT
                    // (south) face and the SHADE table (SIDE2_*, deep blue) on the
                    // RIGHT (east) face — same hues, same cabinet identity, but the
                    // island carries volume and a light direction. Painter-side
                    // only: the sim never sees the skirts.
                    if (dS > 0) {
                        const yT = Math.min(isoY(c, r + 1, z), isoY(c + 1, r + 1, z))
                        const yB = Math.max(isoY(c, r + 1, z - dS), isoY(c + 1, r + 1, z - dS))
                        const sg = ctx.createLinearGradient(0, yT, 0, yB)
                        sg.addColorStop(0, SIDE1_HI)
                        sg.addColorStop(0.45, SIDE1_MID)
                        sg.addColorStop(1, SIDE1_LO)
                        ctx.fillStyle = sg
                        ctx.beginPath()
                        ctx.moveTo(isoX(c, r + 1), isoY(c, r + 1, z))
                        ctx.lineTo(isoX(c + 1, r + 1), isoY(c + 1, r + 1, z))
                        ctx.lineTo(isoX(c + 1, r + 1), isoY(c + 1, r + 1, z - dS))
                        ctx.lineTo(isoX(c, r + 1), isoY(c, r + 1, z - dS))
                        ctx.closePath()
                        ctx.fill()
                        skirtFace(c, r + 1, c + 1, r + 1, z, dS,
                            (((c * 73856093) ^ (r * 19349663) ^ 0x2f6b) >>> 8) & 3)
                    }
                    if (dE > 0) {
                        const yT = Math.min(isoY(c + 1, r, z), isoY(c + 1, r + 1, z))
                        const yB = Math.max(isoY(c + 1, r, z - dE), isoY(c + 1, r + 1, z - dE))
                        const sg = ctx.createLinearGradient(0, yT, 0, yB)
                        sg.addColorStop(0, SIDE2_HI)
                        sg.addColorStop(0.45, SIDE2_MID)
                        sg.addColorStop(1, SIDE2_LO)
                        ctx.fillStyle = sg
                        ctx.beginPath()
                        ctx.moveTo(isoX(c + 1, r), isoY(c + 1, r, z))
                        ctx.lineTo(isoX(c + 1, r + 1), isoY(c + 1, r + 1, z))
                        ctx.lineTo(isoX(c + 1, r + 1), isoY(c + 1, r + 1, z - dE))
                        ctx.lineTo(isoX(c + 1, r), isoY(c + 1, r, z - dE))
                        ctx.closePath()
                        ctx.fill()
                        skirtFace(c + 1, r, c + 1, r + 1, z, dE,
                            (((c * 83492791) ^ (r * 63856093) ^ 0x51ab) >>> 8) & 3)
                    }
                    const zt = z + (gs.waves.length && c >= gs.waves[0].x0 && c <= gs.waves[0].x1 && r >= gs.waves[0].y0 && r <= gs.waves[0].y1
                        ? Math.max(0, Math.sin((c + 0.5 - gs.tick * gs.waves[0].speed * 2) * 0.55) * gs.waves[0].amp)
                        : 0)
                    // #3895 art pass — stone grain + slab edges: every tile top
                    // takes a stable dither tint; the board's rim lights on the
                    // two seams that face away from lower/void ground (N/W) and
                    // darkens where it drops into a skirt (S/E). One 1px stroke
                    // language for the whole world; painter-only, sim never sees it.
                    diamond(c, r, zt, tileTint(c, r, pairIdx, (c + r) & 1))
                    // #8236 art pass — the top speaks the skirt's language
                    // (ART.md bar 3): a vertical light gradient per tile (the
                    // sky catches the north vertex, the south vertex falls into
                    // shade), two hashed grain speckles in the skirts' alpha
                    // language, and the cabinet's tile seam as a 1px dark
                    // outline UNDER the #3895 rim lights. Painter-only: the
                    // sim never sees it and tileTint keeps its grain register.
                    const yTopN = isoY(c, r, zt), yTopS = isoY(c + 1, r + 1, zt)
                    const tg = ctx.createLinearGradient(0, yTopN, 0, yTopS)
                    tg.addColorStop(0, 'rgba(255,255,255,0.055)')
                    tg.addColorStop(0.55, 'rgba(255,255,255,0)')
                    tg.addColorStop(1, 'rgba(6,8,24,0.10)')
                    ctx.fillStyle = tg
                    ctx.beginPath()
                    ctx.moveTo(isoX(c, r), yTopN)
                    ctx.lineTo(isoX(c + 1, r), isoY(c + 1, r, zt))
                    ctx.lineTo(isoX(c + 1, r + 1), yTopS)
                    ctx.lineTo(isoX(c, r + 1), isoY(c, r + 1, zt))
                    ctx.closePath()
                    ctx.fill()
                    ctx.strokeStyle = 'rgba(6,8,24,0.12)'
                    ctx.lineWidth = 1
                    ctx.stroke()
                    const th = (((c * 73856093) ^ (r * 19349663)) >>> 8) & 0x3f
                    for (let i = 0; i < 2; i++) {
                        const su = TOP_SPECK[(th >> (i * 3)) & 7]
                        ctx.fillStyle = (th >> (i * 3 + 2)) & 1 ? 'rgba(255,255,255,0.10)' : 'rgba(6,8,24,0.16)'
                        ctx.fillRect(isoX(c + su[0], r + su[1]) | 0, isoY(c + su[0], r + su[1], zt) | 0, 1, 1)
                    }
                    const litN = z - (zn >= 0 ? Math.min(zn, z) : minZ) > 0
                    const litW = z - (zw >= 0 ? Math.min(zw, z) : minZ) > 0
                    if (litN || litW) {
                        ctx.strokeStyle = 'rgba(255,255,255,0.16)'
                        ctx.lineWidth = 1
                        ctx.beginPath()
                        if (litN) { ctx.moveTo(isoX(c, r), isoY(c, r, zt)); ctx.lineTo(isoX(c + 1, r), isoY(c + 1, r, zt)) }
                        if (litW) { ctx.moveTo(isoX(c, r), isoY(c, r, zt)); ctx.lineTo(isoX(c, r + 1), isoY(c, r + 1, zt)) }
                        ctx.stroke()
                    }
                    if (dS > 0 || dE > 0) {
                        ctx.strokeStyle = 'rgba(12,14,34,0.5)'
                        ctx.lineWidth = 1
                        ctx.beginPath()
                        if (dS > 0) { ctx.moveTo(isoX(c, r + 1), isoY(c, r + 1, zt)); ctx.lineTo(isoX(c + 1, r + 1), isoY(c + 1, r + 1, zt)) }
                        if (dE > 0) { ctx.moveTo(isoX(c + 1, r), isoY(c + 1, r, zt)); ctx.lineTo(isoX(c + 1, r + 1), isoY(c + 1, r + 1, zt)) }
                        ctx.stroke()
                    }
                }
            }

            // goal ring
            const g = gs.race.goal
            ctx.strokeStyle = '#ffd75e'
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.ellipse(isoX(g.c + 0.5, g.r + 0.5), isoY(g.c + 0.5, g.r + 0.5, gs.heights[g.r][g.c]) - 8 - Math.sin(gs.tick * 0.1) * 2, 9, 5, 0, 0, Math.PI * 2)
            ctx.stroke()
            ctx.fillStyle = '#ffd75e'
            ctx.fillRect(isoX(g.c + 0.5, g.r + 0.5) - 1, isoY(g.c + 0.5, g.r + 0.5, gs.heights[g.r][g.c]) - 8, 2, 8)

            // slinkies, munchers, hammers, steelies (rough painter order)
            // #5738 art pass — the hazard roster joins the world's shaded
            // language: every prop grounds itself with a contact-shadow
            // ellipse (like the marble and steelies), bodies take a lit top
            // face + dark underside + 1px dark rim, so the frame keeps ONE
            // pixel/stroke language instead of flat fillRect stickers.
            // Painter-only; the sim never sees any of it.
            const contact = (px, py, rx, ry) => {
                ctx.fillStyle = 'rgba(0,0,0,0.35)'
                ctx.beginPath(); ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2); ctx.fill()
            }
            for (const sl of gs.slinkies) {
                const z = gs.heights[sl.r]?.[sl.c]
                if (z == null || z < 0) continue
                const px = isoX(sl.c + 0.5, sl.r + 0.5), py = isoY(sl.c + 0.5, sl.r + 0.5, z)
                contact(px, py, 6.5, 3)
                const lit = sl.acid ? '#7dff5e' : '#7de0ff'
                const dark = sl.acid ? '#2e7a20' : '#2a6d8a'
                for (let i = 0; i < 4; i++) {
                    ctx.strokeStyle = dark
                    ctx.lineWidth = 2
                    ctx.beginPath()
                    ctx.ellipse(px, py - 2.2 - i * 2.4, 5 - i * 0.6, 2.4 - i * 0.3, 0, 0, Math.PI * 2)
                    ctx.stroke()
                    ctx.strokeStyle = lit
                    ctx.lineWidth = 1.4
                    ctx.beginPath()
                    ctx.ellipse(px, py - 3 - i * 2.4, 5 - i * 0.6, 2.4 - i * 0.3, 0, 0, Math.PI * 2)
                    ctx.stroke()
                }
                if (sl.acid) { ctx.fillStyle = 'rgba(125,255,94,0.35)'; ctx.beginPath(); ctx.ellipse(px, py, 7, 3.4, 0, 0, Math.PI * 2); ctx.fill() }
            }
            for (const mo of gs.munchers) {
                const z = gs.heights[mo.r]?.[mo.c]
                if (z == null || z < 0) continue
                const px = isoX(mo.c + 0.5, mo.r + 0.5), py = isoY(mo.c + 0.5, mo.r + 0.5, z)
                const open = mo.open ? 0.6 : 0.08
                contact(px, py, 7, 3.2)
                for (const sgn of [-1, 1]) {
                    ctx.fillStyle = '#ff7ab0'
                    ctx.beginPath()
                    ctx.ellipse(px, py - 5, 6, 4.4, sgn * open, 0, Math.PI * 2)
                    ctx.fill()
                    ctx.fillStyle = shade('#ff7ab0', 0.55)
                    ctx.beginPath()
                    ctx.ellipse(px, py - 3.8, 5, 2.4, sgn * open, 0, Math.PI)
                    ctx.fill()
                    ctx.strokeStyle = 'rgba(12,14,34,0.45)'
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    ctx.ellipse(px, py - 5, 6, 4.4, sgn * open, 0, Math.PI * 2)
                    ctx.stroke()
                }
                ctx.fillStyle = '#fff'
                ctx.beginPath(); ctx.arc(px - 2, py - 6, 1.3, 0, Math.PI * 2); ctx.arc(px + 2, py - 6, 1.3, 0, Math.PI * 2); ctx.fill()
            }
            for (const h of gs.hammers) {
                const z = gs.heights[h.r]?.[h.c]
                if (z == null || z < 0) continue
                const bx = isoX(h.c + 0.5, h.r + 0.5), by = isoY(h.c + 0.5, h.r + 0.5, z)
                contact(bx, by, 4.5, 2)
                // #13173 art pass — the rest head was achromatic gray on the
                // silver checker: the quietest thing in the frame on the race
                // the player starts on, against the look page's "hazards own
                // the corridors". It joins the steelies' dark-chrome read (the
                // silhouette proves dark owns every checker pair) while the
                // block shape + bevel keep it the hammer, not a second steelie;
                // the strike red stays the escalation. Painter-only.
                const head = h.low ? '#e84a5a' : '#3f3f54'
                if (h.hx != null) {
                    const hx = isoX(h.hx, h.hy), hy = isoY(h.hx, h.hy, z + (h.low ? 1.1 : 1.7))
                    contact(hx, isoY(h.hx, h.hy, z), 5, 2.2)
                    // the arm is a rod with mass: dark outline pass, metal core,
                    // lit top edge — a 2px hairline read as a sticker, not a swing
                    const ax = bx, ay = by - 11, tx = hx, ty = hy - 6
                    ctx.strokeStyle = 'rgba(12,14,34,0.6)'
                    ctx.lineWidth = 4
                    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(tx, ty); ctx.stroke()
                    ctx.strokeStyle = '#9a9ab2'
                    ctx.lineWidth = 2
                    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(tx, ty); ctx.stroke()
                    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
                    ctx.lineWidth = 1
                    ctx.beginPath(); ctx.moveTo(ax, ay - 0.5); ctx.lineTo(tx, ty - 0.5); ctx.stroke()
                    // mallet head in the roster's shaded language — but a BLOCK
                    // with mass, not a sticker: an extruded far face peeks
                    // down-right, a bevelled top panel catches the light, the
                    // shaft lands in a collar + bolt on the post side, then the
                    // rim and glint. Same 11x11 silhouette, so readability is
                    // untouched; the head now reads "heavy, swinging".
                    const hw = 5.5
                    const hy0 = hy - 11.5
                    ctx.fillStyle = shade(head, 0.5)
                    ctx.beginPath(); ctx.roundRect(hx - hw + 1.5, hy0 + 1.5, hw * 2, 11, 2.5); ctx.fill()
                    ctx.fillStyle = head
                    ctx.beginPath(); ctx.roundRect(hx - hw, hy0, hw * 2, 11, 2.5); ctx.fill()
                    ctx.fillStyle = 'rgba(255,255,255,0.28)'
                    ctx.beginPath(); ctx.roundRect(hx - hw + 1.2, hy0 + 1.2, hw * 2 - 2.4, 4.2, 1.6); ctx.fill()
                    ctx.fillStyle = 'rgba(0,0,0,0.3)'
                    ctx.beginPath(); ctx.roundRect(hx - hw + 1.2, hy0 + 6.6, hw * 2 - 2.4, 3.2, 1.6); ctx.fill()
                    const hg = ctx.createLinearGradient(0, hy0, 0, hy0 + 11)
                    hg.addColorStop(0, 'rgba(255,255,255,0.35)')
                    hg.addColorStop(0.35, 'rgba(255,255,255,0)')
                    hg.addColorStop(1, 'rgba(0,0,0,0.35)')
                    ctx.fillStyle = hg
                    ctx.beginPath(); ctx.roundRect(hx - hw, hy0, hw * 2, 11, 2.5); ctx.fill()
                    ctx.strokeStyle = 'rgba(12,14,34,0.55)'
                    ctx.lineWidth = 1
                    ctx.beginPath(); ctx.roundRect(hx - hw, hy0, hw * 2, 11, 2.5); ctx.stroke()
                    // shaft joint: the rod's collar + bolt on the side it comes
                    // from, so the swing's force path is visible on the head
                    const side = bx < hx ? -1 : 1
                    const cx = hx + side * hw
                    ctx.fillStyle = 'rgba(12,14,34,0.6)'
                    ctx.fillRect(side < 0 ? cx : cx - 2, hy - 8.5, 2, 5)
                    ctx.fillStyle = '#20242e'
                    ctx.beginPath(); ctx.arc(cx + side * 1.2, hy - 6, 1.6, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = 'rgba(255,255,255,0.5)'
                    ctx.beginPath(); ctx.arc(cx + side * 1.2 - 0.5, hy - 6.5, 0.6, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = 'rgba(255,255,255,0.85)'
                    ctx.beginPath(); ctx.arc(hx - 2.6, hy0 + 2.6, 1.1, 0, Math.PI * 2); ctx.fill()
                }
                // post + pivot hub: the swing's axis reads as a joint, not a post
                ctx.fillStyle = '#555568'
                ctx.fillRect(bx - 2, by - 12, 4, 12)
                ctx.fillStyle = 'rgba(255,255,255,0.22)'
                ctx.fillRect(bx - 2, by - 12, 1, 12)
                ctx.fillStyle = '#3a3a4c'
                ctx.beginPath(); ctx.arc(bx, by - 11, 2.6, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = 'rgba(255,255,255,0.5)'
                ctx.beginPath(); ctx.arc(bx - 0.8, by - 11.8, 0.9, 0, Math.PI * 2); ctx.fill()
            }
            for (const st of gs.steelies) {
                const z = gs.heights[Math.floor(st.y)]?.[Math.floor(st.x)]
                const zz = z == null ? gs.m.z : z
                const sx = isoX(st.x, st.y), sy = isoY(st.x, st.y, zz)
                // the steelie wears dark chrome, not placeholder black: one
                // radial lit from the marble's side falling to near-black at
                // the rim (the silhouette keeps its weight), a 1px chrome edge
                // on the lit side, two seeded nicks so the chrome reads used,
                // and a softened glint where the old sticker dot sat.
                // Painter-only; the sim never sees any of it.
                ctx.fillStyle = 'rgba(0,0,0,0.45)'
                ctx.beginPath(); ctx.ellipse(sx, sy, 4.8, 2.2, 0, 0, Math.PI * 2); ctx.fill()
                const bg = ctx.createRadialGradient(sx - 2, sy - 7.5, 1, sx, sy - 5, 6.5)
                bg.addColorStop(0, '#8b96ac')
                bg.addColorStop(0.35, '#3a4152')
                bg.addColorStop(0.75, '#171a24')
                bg.addColorStop(1, '#0a0c12')
                ctx.fillStyle = bg
                ctx.beginPath(); ctx.arc(sx, sy - 5, 5.5, 0, Math.PI * 2); ctx.fill()
                ctx.strokeStyle = 'rgba(196,210,232,0.6)'
                ctx.lineWidth = 1
                ctx.beginPath(); ctx.arc(sx, sy - 5, 5, Math.PI, Math.PI * 1.6); ctx.stroke()
                const wear = (st.hx * 7 + st.hy * 13) % 4
                ctx.fillStyle = 'rgba(0,0,0,0.5)'
                ctx.beginPath(); ctx.arc(sx + 1.5 + (wear % 2), sy - 3.4, 0.9, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.arc(sx - 2.6, sy - 6.6 + (wear > 1 ? 1 : 0), 0.7, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = 'rgba(235,242,252,0.9)'
                ctx.beginPath(); ctx.arc(sx - 2, sy - 7.2, 1.2, 0, Math.PI * 2); ctx.fill()
            }

            // marble + shadow
            const m = gs.m
            const gz = gs.heights[Math.floor(m.y)]?.[Math.floor(m.x)]
            if (gs.phase !== 'dying') {
                if (gz != null && gz >= 0) {
                    const shrink = Math.max(0.4, 1 - (m.z - gz) * 0.08)
                    ctx.fillStyle = 'rgba(0,0,0,0.35)'
                    ctx.beginPath(); ctx.ellipse(isoX(m.x, m.y), isoY(m.x, m.y, gz), 5 * shrink, 2.4 * shrink, 0, 0, Math.PI * 2); ctx.fill()
                }
                const mx = isoX(m.x, m.y), my = isoY(m.x, m.y, m.z) - 5
                const blink = gs.invulnT > 0 && (gs.tick >> 2) % 2 === 0
                stepRoll(rollP, m.x, m.y)
                if (!blink) {
                    // item 4: after a steely knock the marble rocks (tilt) and
                    // the gloss + a dark vein orbit the spin — spin the eye sees.
                    const kb = wobbleAt(wob)
                    if (kb) { ctx.save(); ctx.translate(mx, my); ctx.rotate(kb.tilt) }
                    const bx = kb ? 0 : mx, by = kb ? 0 : my
                    const grad = ctx.createRadialGradient(bx - 2, by - 2, 1, bx, by, 6)
                    grad.addColorStop(0, '#ffd0d8')
                    grad.addColorStop(0.4, '#ff4050')
                    grad.addColorStop(1, '#900818')
                    ctx.fillStyle = grad
                    ctx.beginPath(); ctx.arc(bx, by, 5.5, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = 'rgba(255,255,255,0.9)'
                    ctx.beginPath(); ctx.arc(bx - 2, by - 2.4, 1.5, 0, Math.PI * 2); ctx.fill()
                    // #12008 art pass — the roll read: three surface marks (two
                    // dark veins, one bright speck) cross the face along the
                    // travel axis and wrap the back. The edge fade makes the
                    // wrap invisible and the clip keeps nothing bleeding onto
                    // the tile; the pinned gloss above is the light, so it
                    // never travels. Painter-only; the sim never sees it.
                    ctx.save()
                    ctx.beginPath(); ctx.arc(bx, by, 4.9, 0, Math.PI * 2); ctx.clip()
                    const qx = -rollP.ay, qy = rollP.ax
                    for (let k = 0; k < 3; k++) {
                        const t = (rollP.a / 48 + k / 3) % 1
                        const fx = (t * 2 - 1) * 4.4
                        const lane = (k - 1) * 1.6
                        const vx = bx + rollP.ax * fx + qx * lane
                        const vy = by + rollP.ay * fx + qy * lane
                        const fade = Math.max(0, 1 - (fx / 4.8) * (fx / 4.8))
                        if (fade <= 0.03) continue
                        if (k === 2) {
                            ctx.fillStyle = `rgba(255,235,240,${0.55 * fade})`
                            ctx.beginPath(); ctx.arc(vx, vy, 0.9, 0, Math.PI * 2); ctx.fill()
                        } else {
                            ctx.strokeStyle = `rgba(44,2,10,${0.8 * fade})`
                            ctx.lineWidth = 2
                            ctx.beginPath()
                            ctx.moveTo(vx - rollP.ax * 1.7 - qx * 0.7, vy - rollP.ay * 1.7 - qy * 0.7)
                            ctx.lineTo(vx + rollP.ax * 1.7 + qx * 0.7, vy + rollP.ay * 1.7 + qy * 0.7)
                            ctx.stroke()
                        }
                    }
                    ctx.restore()
                    if (kb) {
                        ctx.fillStyle = 'rgba(255,255,255,0.75)'
                        ctx.beginPath(); ctx.arc(Math.cos(kb.angle) * 3, Math.sin(kb.angle) * 1.8 - 1, 1.2, 0, Math.PI * 2); ctx.fill()
                        ctx.fillStyle = 'rgba(90,8,24,0.85)'
                        ctx.beginPath(); ctx.arc(Math.cos(kb.angle + Math.PI) * 3, Math.sin(kb.angle + Math.PI) * 1.8 - 1, 1.0, 0, Math.PI * 2); ctx.fill()
                        ctx.restore()
                    }
                }
            }

            // #9520 gap 6: the rival marble — same body, cold blue, no wobble
            // (the rock is the player's). It rides the player's drop shadows
            // and blink rule; a dead rival is scenery (nothing drawn).
            const r = gs.rival
            if (r && !r.dead && gs.phase !== 'dying') {
                const rgz = gs.heights[Math.floor(r.y)]?.[Math.floor(r.x)]
                if (rgz != null && rgz >= 0) {
                    const shrink = Math.max(0.4, 1 - (r.z - rgz) * 0.08)
                    ctx.fillStyle = 'rgba(0,0,0,0.35)'
                    ctx.beginPath(); ctx.ellipse(isoX(r.x, r.y), isoY(r.x, r.y, rgz), 5 * shrink, 2.4 * shrink, 0, 0, Math.PI * 2); ctx.fill()
                }
                const rx = isoX(r.x, r.y), ry = isoY(r.x, r.y, r.z) - 5
                const rblink = r.invulnT > 0 && (gs.tick >> 2) % 2 === 0
                stepRoll(rollR, r.x, r.y)
                if (!rblink) {
                    const rgrad = ctx.createRadialGradient(rx - 2, ry - 2, 1, rx, ry, 6)
                    rgrad.addColorStop(0, '#d8f0ff')
                    rgrad.addColorStop(0.4, '#40a0ff')
                    rgrad.addColorStop(1, '#083090')
                    ctx.fillStyle = rgrad
                    ctx.beginPath(); ctx.arc(rx, ry, 5.5, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = 'rgba(255,255,255,0.9)'
                    ctx.beginPath(); ctx.arc(rx - 2, ry - 2.4, 1.5, 0, Math.PI * 2); ctx.fill()
                    // #12008 art pass — same roll read as the player's ball, in
                    // the rival's cold register: dark-blue veins + an ice speck
                    // cross the face along its travel axis.
                    ctx.save()
                    ctx.beginPath(); ctx.arc(rx, ry, 4.9, 0, Math.PI * 2); ctx.clip()
                    const rqx = -rollR.ay, rqy = rollR.ax
                    for (let k = 0; k < 3; k++) {
                        const t = (rollR.a / 48 + k / 3) % 1
                        const fx = (t * 2 - 1) * 4.4
                        const lane = (k - 1) * 1.6
                        const vx = rx + rollR.ax * fx + rqx * lane
                        const vy = ry + rollR.ay * fx + rqy * lane
                        const fade = Math.max(0, 1 - (fx / 4.8) * (fx / 4.8))
                        if (fade <= 0.03) continue
                        if (k === 2) {
                            ctx.fillStyle = `rgba(225,242,255,${0.55 * fade})`
                            ctx.beginPath(); ctx.arc(vx, vy, 0.9, 0, Math.PI * 2); ctx.fill()
                        } else {
                            ctx.strokeStyle = `rgba(3,13,52,${0.8 * fade})`
                            ctx.lineWidth = 2
                            ctx.beginPath()
                            ctx.moveTo(vx - rollR.ax * 1.7 - rqx * 0.7, vy - rollR.ay * 1.7 - rqy * 0.7)
                            ctx.lineTo(vx + rollR.ax * 1.7 + rqx * 0.7, vy + rollR.ay * 1.7 + rqy * 0.7)
                            ctx.stroke()
                        }
                    }
                    ctx.restore()
                }
            }

            for (const p of particles) {
                p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life--
                ctx.fillStyle = p.c
                ctx.fillRect(p.x, p.y, 2, 2)
            }
            particles = particles.filter((p) => p.life > 0)
            ctx.restore()

            // #9520 gap 2: the chrome pass — HUD, banners, attract card, GAME
            // OVER and the goal compass draw in chrome units at cs = max(1, k):
            // desktop (k>1) keeps its exact present layout (cw×ch = 512×384),
            // a phone renders the HUD at its designed 11px instead of 7.7px.
            ctx.save()
            ctx.scale(cs, cs)

            // #9437 scout round 1 — the goal compass. The push-in camera loses
            // the gold ring off-screen at race start and in every narrow
            // section (the attract diorama never had this problem — it frames
            // the whole course), so the player steered by feel. While the ring
            // is off-canvas, an edge chevron in the ring's own gold points at
            // it and a tile count names the distance. Painter-only; the sim
            // never sees it and stateHash is untouched.
            if (gs.phase === 'play' && !gs.end && gs.race) {
                const gc = gs.race.goal
                const gz = gs.heights[gc.r]?.[gc.c] ?? 0
                const [gx, gy] = toScreen(gc.c + 0.5, gc.r + 0.5, gz)
                const mp = marblePx()
                // design space -> chrome space (#9520 gap 2): the world points
                // ride k, the chrome divides by cs — desktop's k/cs is exactly 1.
                const comp = goalCompass(gx * k / cs, gy * k / cs, mp.x * k / cs, mp.y * k / cs, { w: cw, h: ch, top: 20, margin: 14, slack: 14 })
                if (comp) {
                    ctx.save()
                    ctx.globalAlpha = 0.72 + 0.28 * Math.sin(gs.tick * 0.09)
                    ctx.translate(comp.x, comp.y)
                    ctx.rotate(comp.angle)
                    // chevron in the ring's gold with the world's dark 1px rim
                    ctx.beginPath()
                    ctx.moveTo(7, 0); ctx.lineTo(-5, -6); ctx.lineTo(-2, 0); ctx.lineTo(-5, 6)
                    ctx.closePath()
                    ctx.fillStyle = '#ffd75e'
                    ctx.strokeStyle = 'rgba(6,8,24,0.8)'
                    ctx.lineWidth = 1.5
                    ctx.fill(); ctx.stroke()
                    ctx.restore()
                    // distance in tiles, gold on dark, inboard of the chevron
                    const dist = Math.max(1, Math.round(Math.hypot(gc.c + 0.5 - gs.m.x, gc.r + 0.5 - gs.m.y)))
                    // #12405 gap 1: the glyph margin law — the rival label has
                    // always carried it (#9520 gap 6), the goal's did not. The
                    // static geometry is self-protecting with the marble
                    // frame-centred, but the camera-lag regime (marble off
                    // centre mid-roll, steep goal bearing, portrait) clamps the
                    // chevron at an edge and the inboard label pushed the glyph
                    // box off-canvas (scan: up to 3.5px at 390x700). The ring
                    // and chevron stay honest; only the glyphs get the margin.
                    const tx = Math.max(26, Math.min(cw - 26, comp.x - Math.cos(comp.angle) * 17))
                    const ty = Math.max(30, Math.min(ch - 8, comp.y - Math.sin(comp.angle) * 17 + 3))
                    ctx.font = 'bold 9px monospace'
                    ctx.textAlign = 'center'
                    ctx.fillStyle = 'rgba(6,8,24,0.85)'
                    ctx.fillText(`GOAL ${dist}`, tx + 1, ty + 1)
                    ctx.fillStyle = '#ffd75e'
                    ctx.fillText(`GOAL ${dist}`, tx, ty)
                }
            }

            // #9520 gap 6: the rival compass — the follow camera is locked to
            // the player, so a CPU (or P2) ahead runs off-screen and the race
            // fired with no warning at all. Same edge-chevron machinery as the
            // goal ring, in the rival's cold blue, distance in tiles, named by
            // seat. A dead rival is scenery — no chevron for it.
            if (gs.phase === 'play' && !gs.end && gs.rival && !gs.rival.dead && gs.race) {
                const rc = gs.rival
                const rcz = gs.heights[Math.floor(rc.y)]?.[Math.floor(rc.x)] ?? 0
                const [rcx, rcy] = toScreen(rc.x, rc.y, rcz)
                const rmp = marblePx()
                const rcomp = goalCompass(rcx * k / cs, rcy * k / cs, rmp.x * k / cs, rmp.y * k / cs, { w: cw, h: ch, top: 20, margin: 14, slack: 14 })
                if (rcomp) {
                    // the rival runs the same road to the goal, so its bearing
                    // matches the goal chevron's — nudge it 14px perpendicular
                    // so the two edge badges never land on one another. The
                    // chevron still POINTS the rival's true bearing.
                    const ox = -Math.sin(rcomp.angle) * 14, oy = Math.cos(rcomp.angle) * 14
                    ctx.save()
                    ctx.globalAlpha = 0.72 + 0.28 * Math.sin(gs.tick * 0.09 + 2.1)
                    ctx.translate(rcomp.x + ox, rcomp.y + oy)
                    ctx.rotate(rcomp.angle)
                    ctx.beginPath()
                    ctx.moveTo(7, 0); ctx.lineTo(-5, -6); ctx.lineTo(-2, 0); ctx.lineTo(-5, 6)
                    ctx.closePath()
                    ctx.fillStyle = '#40a0ff'
                    ctx.strokeStyle = 'rgba(6,8,24,0.8)'
                    ctx.lineWidth = 1.5
                    ctx.fill(); ctx.stroke()
                    ctx.restore()
                    const rdist = Math.max(1, Math.round(Math.hypot(rc.x - gs.m.x, rc.y - gs.m.y)))
                    const rlabel = seat === 'p2' ? `P2 ${rdist}` : `CPU ${rdist}`
                    // label OUTWARD of the chevron (the goal's rides inward):
                    // same-bearing races would stack the two texts on one spot
                    // otherwise.
                    const rtx = Math.max(26, Math.min(cw - 26, rcomp.x + ox + Math.cos(rcomp.angle) * 16))
                    const rty = Math.max(30, Math.min(ch - 8, rcomp.y + oy + Math.sin(rcomp.angle) * 16 + 3))
                    ctx.font = 'bold 9px monospace'
                    ctx.textAlign = 'center'
                    ctx.fillStyle = 'rgba(6,8,24,0.85)'
                    ctx.fillText(rlabel, rtx + 1, rty + 1)
                    ctx.fillStyle = '#40a0ff'
                    ctx.fillText(rlabel, rtx, rty)
                }
            }

            // ---- HUD (drawn in every mode: the cabinet's attract bled the live
            // race/timer/score of the demo — #1758 item 3. The attract card starts
            // at y=60, clear of this 20px band, so ART.md rule 6 still holds, and
            // race banners stay attract-suppressed in consumeEvents.)
            {
                ctx.fillStyle = 'rgba(8,8,24,0.85)'
                ctx.fillRect(0, 0, cw, 20)
                ctx.font = 'bold 11px monospace'
                ctx.fillStyle = '#8fd8c8'
                // #12063: re-layout, not shrink — #9520's chrome law keeps the
                // designed 11px font. The three groups at full length need ~330
                // design-px of span; the #9520 cabinet answers ~372 CSS px on a
                // 390 phone, so `RACE 2/6 BEGINNER` + `TIME 116 (+56 CARRY)` +
                // `SCORE 5600` overlapped into one garble. Measure the real
                // strings and fall through tiers until the left/center/right
                // spans clear by >= 8px: full, short race (`RACE n`), short time
                // (no carry parenthetical). Desktop (512) always takes the full
                // tier — the present layout, unchanged to the pixel.
                const secs = Math.max(0, Math.ceil(gs.timeT / 60))
                const hudScore = `SCORE ${gs.score}`
                const wScore = ctx.measureText(hudScore).width
                const carry = gs.carry ? ` (+${Math.round(gs.carry / 60)} CARRY)` : ''
                const tiers = [
                    [`RACE ${gs.raceIdx + 1}/6 ${gs.race.name}`, `TIME ${secs}${carry}`],
                    [`RACE ${gs.raceIdx + 1}`, `TIME ${secs}${carry}`],
                    [`RACE ${gs.raceIdx + 1}`, `TIME ${secs}`],
                ]
                let hudRace = tiers[2][0]
                let hudTime = tiers[2][1]
                for (const [tr, tt] of tiers) {
                    const wr = ctx.measureText(tr).width
                    const wt = ctx.measureText(tt).width
                    if (6 + wr + 8 <= cw / 2 - wt / 2 && cw / 2 + wt / 2 + 8 <= cw - 60 - wScore) {
                        hudRace = tr
                        hudTime = tt
                        break
                    }
                }
                const wRace = ctx.measureText(hudRace).width
                const wTime = ctx.measureText(hudTime).width
                ctx.textAlign = 'left'
                ctx.fillText(hudRace, 6, 14)
                ctx.textAlign = 'center'
                ctx.fillStyle = secs <= 10 ? (secs & 1 ? '#ff4050' : '#ffd75e') : '#ffffff'
                ctx.fillText(hudTime, cw / 2, 14)
                ctx.textAlign = 'right'
                ctx.fillStyle = '#ffffff'
                ctx.fillText(hudScore, cw - 60, 14)
                hudRef.current = {
                    cw, font: 11,
                    race: { text: hudRace, x0: 6, x1: 6 + wRace },
                    time: { text: hudTime, x0: cw / 2 - wTime / 2, x1: cw / 2 + wTime / 2 },
                    score: { text: hudScore, x0: cw - 60 - wScore, x1: cw - 60 },
                }
                for (let i = 0; i < gs.lives; i++) {
                    ctx.fillStyle = '#ff4050'
                    ctx.beginPath(); ctx.arc(cw - 44 + i * 11, 10, 4, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = 'rgba(255,255,255,0.7)'
                    ctx.beginPath(); ctx.arc(cw - 45 + i * 11, 9, 1.2, 0, Math.PI * 2); ctx.fill()
                }
            }

            if (banner && banner.t > 0) {
                banner.t--
                ctx.textAlign = 'center'
                ctx.font = 'bold 22px monospace'
                ctx.fillStyle = 'rgba(0,0,0,0.55)'
                ctx.fillRect(0, ch / 2 - 34, cw, 40)
                ctx.fillStyle = '#ffd75e'
                ctx.fillText(banner.text, cw / 2, ch / 2 - 6)
            }

            if (mode === 'attract') {
                // #9520 gap 2: the card keeps its 60px desktop offset (clear of
                // the 20px HUD band — #1758 item 3, ART.md rule 6) and rides the
                // frame's centre on a tall cabinet, so the pin below reads the
                // same law at any shape.
                const cardTop = Math.max(60, Math.round(ch / 2 - 142))
                ctx.fillStyle = 'rgba(5,5,20,0.55)'
                ctx.fillRect(0, cardTop, cw, 156)
                ctx.textAlign = 'center'
                ctx.font = 'bold 34px monospace'
                ctx.fillStyle = '#ff4050'
                ctx.fillText('MARBLE', cw / 2 + 2, cardTop + 44)
                ctx.fillStyle = '#ffd75e'
                ctx.fillText('MADNESS', cw / 2 + 2, cardTop + 78)
                ctx.fillStyle = '#8fd8c8'
                ctx.font = 'bold 34px monospace'
                ctx.fillText('MARBLE', cw / 2, cardTop + 42)
                ctx.fillStyle = '#fff'
                ctx.fillText('MADNESS', cw / 2, cardTop + 76)
                // #12384: the 1984 cabinet named its NVRAM high score right
                // under the title — the port's score arc had nowhere to point.
                ctx.font = 'bold 13px monospace'
                ctx.fillStyle = '#ffd75e'
                ctx.fillText(`HIGH SCORE ${hiScore}`, cw / 2, cardTop + 98)
                if ((gs.tick >> 5) % 2 === 0) {
                    ctx.font = 'bold 13px monospace'
                    ctx.fillStyle = '#ffffff'
                    ctx.fillText('PRESS ANY KEY TO START', cw / 2, cardTop + 120)
                }
                ctx.font = '10px monospace'
                ctx.fillStyle = '#a8c8e8'
                ctx.fillText('ATTRACT MODE — DEMO PILOT RUNS THE SIX RACES', cw / 2, cardTop + 140)
            }

            // #12384: one end card for both ends — the score arc's end,
            // compared against the cabinet's NVRAM. GAME OVER (red) and the
            // new COURSE COMPLETE! card (gold) share the law: FINAL SCORE,
            // HIGH SCORE, the record flash, PRESS ANY KEY.
            const endCard = (title, color) => {
                ctx.fillStyle = 'rgba(5,5,20,0.7)'
                ctx.fillRect(0, ch / 2 - 64, cw, 128)
                ctx.textAlign = 'center'
                ctx.font = 'bold 26px monospace'
                ctx.fillStyle = color
                ctx.fillText(title, cw / 2, ch / 2 - 38)
                ctx.font = 'bold 12px monospace'
                ctx.fillStyle = '#ffffff'
                ctx.fillText(`FINAL SCORE ${gs.score}`, cw / 2, ch / 2 - 12)
                ctx.fillStyle = '#ffd75e'
                ctx.fillText(`HIGH SCORE ${hiScore}`, cw / 2, ch / 2 + 6)
                if (hiNew && (gs.tick >> 4) % 2 === 0) {
                    ctx.font = 'bold 13px monospace'
                    ctx.fillStyle = '#ffd75e'
                    ctx.fillText('NEW HIGH SCORE!', cw / 2, ch / 2 + 26)
                }
                if ((gs.tick >> 5) % 2 === 0) {
                    ctx.font = 'bold 12px monospace'
                    ctx.fillStyle = '#ffffff'
                    ctx.fillText(gs.end === 'win' ? 'PRESS ANY KEY' : 'PRESS ANY KEY TO TRY AGAIN',
                        cw / 2, ch / 2 + (hiNew ? 46 : 28))
                }
            }

            if (gs.end === 'over') endCard('GAME OVER', '#ff4050')
            // #12384: the campaign's last beat is a card, not a fading banner —
            // the COURSE COMPLETE! banner (4 s) yields to it, then it persists
            // until any key seats a new run.
            if (gs.end === 'win' && (!banner || banner.t <= 0)) endCard('COURSE COMPLETE!', '#ffd75e')
            ctx.restore() // #9520 gap 2: close the chrome pass
        }

        // ---- loop ------------------------------------------------------------
        let raf = 0
        // #1758 item 2 — piano dynamics: the bed rides the carry bank and the
        // lead takes a slow vibrato in the time-warning band (dynamics.js is
        // the pure law; this is the seam). Quantized: call at transitions, not
        // 60x/s — the bus holds through ducks via setMusicLevel's stored scale.
        let bedLvl = 1
        let bedVib = 0
        const applyDynamics = () => {
            if (mode !== 'play' || gs.end) return
            const dyn = dynamicsFor(gs)
            const lvl = Math.round(dyn.level * 50) / 50
            // item 4: a steely knock bends the bed itself — a fast 38-cent
            // detune sweep that releases back to the sung warning vibrato.
            const vib = wob > 0 ? knockVibrato(wob) : dyn.vib
            const vibKey = vib ? `${vib.hz}:${Math.round(vib.cents / 2) * 2}` : 0
            if (lvl !== bedLvl) { audioController.setMusicLevel(lvl); bedLvl = lvl }
            if (vibKey !== bedVib) { audioController.setMusicVibrato(vib); bedVib = vibKey }
        }

        let last = 0
        let acc = 0
        const FIXED_DT = 1000 / 60
        const loop = (ts) => {
            raf = requestAnimationFrame(loop)
            if (!last) last = ts
            const frame = Math.min(ts - last, 250)
            last = ts
            if (pausedRef.current || !gs) return
            acc += frame
            while (acc >= FIXED_DT) {
                acc -= FIXED_DT
                const gi = mode === 'play'
                    // #1637 WATCH: decide() is the same BFS arc-steer that
                    // generates the attract script and marblecheck grades — it
                    // re-decides from the live marble every tick. #9520 gap 5:
                    // seating is gated to a fresh unsteered bench at the key,
                    // so this re-plan always continues plan()'s own trajectory
                    // — never a fake route re-planned from a steered marble.
                    ? (watchingRef.current ? decide(gs) : inp())
                    : (script && scriptT < script.length ? script[scriptT++] : { left: false, right: false, up: false, down: false })
                if (mode === 'play') {
                    // #9520 gap 6: the rival's input rides the same input object
                    // (sim.js never imports the planner — that cycle is why the
                    // brain lives in the shell). CPU re-decides every CPU_LAG
                    // ticks: two identical BFS drivers from the same cell race in
                    // perfect sync and make a mirror, not an opponent — the lag
                    // is what makes it an opponent. P2 rides WASD.
                    let ri = gi
                    if (gs.rival && seat === 'cpu') {
                        if (!cpuInp || gs.tick % CPU_LAG === 0) cpuInp = decide(gs, gs.rival, gs.rival)
                        ri = { ...gi, rival: cpuInp }
                    } else if (gs.rival && seat === 'p2') {
                        ri = { ...gi, rival: { left: keysP2.left, right: keysP2.right, up: keysP2.up, down: keysP2.down } }
                    }
                    step(gs, ri)
                    // #12384: the cabinet's NVRAM law, written at the end beat —
                    // once per run, and only for player runs. The gate reads
                    // watchingRef BEFORE the #1637 clear below: a pure WATCH
                    // seat is the proven route (the same campaign every time,
                    // never a player's score) and never writes; the attract
                    // demo never reaches this branch. saveHi() keeps the
                    // record unless this run beat it.
                    if (gs.end && !hiSaved) {
                        hiSaved = true
                        if (!watchingRef.current) { hiNew = saveHi(gs.score); if (hiNew) hiScore = gs.score }
                    }
                    if (gs.end && watchingRef.current) {
                        watchingRef.current = false; setWatching(false) // #1637 the run ends in your hands
                    }
                    screenState(gs.end ? 'over' : 'play')
                }
                else if (mode === 'attract') {
                    step(gs, gi)
                    demoTicks++
                    if (gs.end || scriptT >= script.length || demoTicks > 9 * 60 * 60) startAttract()
                } else {
                    step(gs, { left: false, right: false, up: false, down: false })
                    if (gs.end) startAttract()
                }
                consumeEvents()
                applyDynamics()
                if (wob > 0) wob-- // the spin decays on world ticks, not frames
            }
            draw()
        }

        // ---- input -----------------------------------------------------------
        const onKeyDown = (e) => {
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                pausedRef.current = !pausedRef.current
                setPaused(pausedRef.current)
                return
            }
            if (pausedRef.current) return
            if (mode === 'attract' || gs.end) {
                // #9520 gap 6: on the attract screen C seats the CPU rival and P
                // seats desktop two-player; every other key/tap starts solo (Jon:
                // CPU is the default opponent — it works on phones and gives the
                // harness an autopilot). The pills in the attract column fire
                // the same two seats by tap.
                if (mode === 'attract' && !gs.end && e.code === 'KeyC') { startRun('cpu'); audioController.unlock?.(); return }
                if (mode === 'attract' && !gs.end && e.code === 'KeyP') { startRun('p2'); audioController.unlock?.(); return }
                startRun()
                audioController.unlock?.()
                // #9520 gap 4: the attract hint promises "Y — WATCH THE PROVEN
                // ROUTE" — but Y used to fall through this branch and start a
                // plain run like any key. Y here now seats the autopilot into
                // the run it just started (startRun clears the seat by design,
                // #1637 — seat AFTER), so the hint tells the truth, and the
                // tick-0 seat IS the proven route (the scout's trial: the
                // tick-0 seat wins COURSE COMPLETE 731700). Every other
                // attract key still starts a plain run.
                if (isWatchKey(e)) { watchingRef.current = true; setWatching(true); playWatchStart() }
                return
            }
            // #1637/#9520 gap 5 WATCH: Y seats the BFS autopilot — but only on
            // a run that never left the proven line (no steer since startRun;
            // there the live marble IS plan()'s own trajectory, so decide()'s
            // every-tick re-plan continues the proven route bit for bit). Once
            // steered, the marble is off that line and no guide exists from
            // here: Y declines with the shared no-guide copy, silently — a
            // declined guide that blipped is a red check. Any input takes over.
            if (isWatchKey(e)) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else if (!gs.end && !droveRef.current) { watchingRef.current = true; setWatching(true); playWatchStart(); clearNoGuide() }
                else if (!gs.end) { setNoGuide(true); clearTimeout(ngTimer); ngTimer = setTimeout(() => setNoGuide(false), 1500) } // #1663 ~1.5 s fuse
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (e.code === 'ArrowLeft') keys.ArrowLeft = true
            if (e.code === 'ArrowRight') keys.ArrowRight = true
            if (e.code === 'ArrowUp') keys.ArrowUp = true
            if (e.code === 'ArrowDown') keys.ArrowDown = true
            // #9520 gap 6: P2's WASD (desktop 2P only — no second touchpad)
            if (e.code === 'KeyW') keysP2.up = true
            if (e.code === 'KeyS') keysP2.down = true
            if (e.code === 'KeyA') keysP2.left = true
            if (e.code === 'KeyD') keysP2.right = true
            // #9520 gap 5: steering takes the marble off the proven line — from
            // here the tick-0 seat no longer applies, and the pill dims itself.
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
                droveRef.current = true
                setCanSeat(false)
                e.preventDefault()
            }
        }
        const onKeyUp = (e) => {
            if (e.code === 'ArrowLeft') keys.ArrowLeft = false
            if (e.code === 'ArrowRight') keys.ArrowRight = false
            if (e.code === 'ArrowUp') keys.ArrowUp = false
            if (e.code === 'ArrowDown') keys.ArrowDown = false
            if (e.code === 'KeyW') keysP2.up = false
            if (e.code === 'KeyS') keysP2.down = false
            if (e.code === 'KeyA') keysP2.left = false
            if (e.code === 'KeyD') keysP2.right = false
        }

        // drag-anywhere trackball: screen delta -> world vector -> arrow keys
        const drag = { id: null, x: 0, y: 0 }
        const applyDrag = (dx, dy) => {
            const wx = dx / 12 + dy / 6
            const wy = dy / 6 - dx / 12
            const k = press(wx, wy)
            keys.ArrowLeft = k.left; keys.ArrowRight = k.right
            keys.ArrowUp = k.up; keys.ArrowDown = k.down
            // #9520 gap 5: a drag that actually steers has left the proven line.
            if (k.left || k.right || k.up || k.down) { droveRef.current = true; setCanSeat(false) }
        }
        const onPointerDown = (e) => {
            if (pausedRef.current) return
            if (mode === 'attract' || gs.end) { startRun(); return }
            // #1637 a touch on the course means you want the wheel (the WATCH
            // pill stopPropagations its press; the drag steers from here on).
            if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
            drag.id = e.pointerId
            drag.x = e.clientX; drag.y = e.clientY
        }
        const onPointerMove = (e) => {
            if (drag.id !== e.pointerId) return
            applyDrag(e.clientX - drag.x, e.clientY - drag.y)
        }
        const onPointerUp = (e) => {
            if (drag.id !== e.pointerId) return
            drag.id = null
            keys.ArrowLeft = keys.ArrowRight = keys.ArrowUp = keys.ArrowDown = false
        }

        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        canvas.addEventListener('pointerdown', onPointerDown)
        window.addEventListener('pointermove', onPointerMove)
        window.addEventListener('pointerup', onPointerUp)

        unmountDbg = mountDbg({
            title: 'MARBLE MADNESS',
            getState: () => [
                `race ${gs.raceIdx + 1}/6 ${gs.race.name}  phase ${gs.phase} end ${gs.end || '-'}`,
                `pos ${gs.m.x.toFixed(2)},${gs.m.y.toFixed(2)} z ${gs.m.z.toFixed(2)} v ${Math.hypot(gs.m.vx, gs.m.vy).toFixed(3)} air ${gs.m.air}`,
                `time ${Math.ceil(gs.timeT / 60)}s  score ${gs.score}  lives ${gs.lives}  clears ${gs.clears}`,
                `brake ${!!gs._brake}  path ${gs._path ? gs._path.length : 'none'}`,
            ],
            actions: [
                { label: 'skip race', run: () => { gs.m.x = gs.race.goal.c + 0.5; gs.m.y = gs.race.goal.r + 0.5; gs.m.vx = gs.m.vy = 0 } },
                { label: 'hop', run: () => { gs.m.air = true; gs.m.zFrom = gs.m.z; gs.m.vz = 0.25 } },
                { label: '+60s', run: () => { gs.timeT += 60 * 60 } },
                { label: 'PROGNOSIS', run: () => (bfsPath(gs, Math.floor(gs.m.y), Math.floor(gs.m.x), gs.race.goal.r, gs.race.goal.c, false, 1).length || bfsPath(gs, Math.floor(gs.m.y), Math.floor(gs.m.x), gs.race.goal.r, gs.race.goal.c, false, 2).length) ? 'WINNABLE' : 'DEAD END' },
            ],
        })
        window.__marble = { CFG, getGs: () => gs, mode: () => mode, hudSpy: () => hudRef.current, toScreen, marblePx, musicSpy: () => audioController._musicState(), musicPeak: () => audioController._peak(), wobbleSpy: () => ({ t: wob, kb: wobbleAt(wob) }),
            // #9520 gap 2: the measured stage — marbleplay's phone/landscape/
            // desktop legs read the fit (box, world scale k, chrome scale cs,
            // chrome space cw×ch, anchor) straight off the live painter.
            layout: () => ({ cssW, cssH, k, cs, cw, ch, anchorY, dpr, canvasW: canvas.width, canvasH: canvas.height }),
            // #1637 watchcheck pilot drives these. #9520 gap 5: probe carries
            // the steer flag (the honest-decline family reads it); restart
            // hands the harness a fresh bench to re-seat on.
            watching: () => watchingRef.current, watchSfx: watchSfxLog,
            // #9520 gap 6: the harness can seat a rival run (restart('cpu') /
            // restart('p2')) and read the second marble + the seat.
            restart: (s) => startRun(s || 'solo'),
            probe: () => ({ screen: mode === 'play' ? (gs.end ? 'over' : 'play') : mode, score: gs.score, clears: gs.clears, deaths: gs.deaths, lives: gs.lives, end: gs.end, x: gs.m.x, y: gs.m.y, race: gs.raceIdx, drove: droveRef.current, seat, rival: gs.rival ? { x: gs.rival.x, y: gs.rival.y, dead: gs.rival.dead, invulnT: gs.rival.invulnT } : null }),
            camSpy: () => { const mm = gs && gs.m; return { zoom: camZoom, pz, target: mm ? targetZoom(gs.heights, GRID, Math.floor(mm.y), Math.floor(mm.x)) : ZOOM_BASE, cell: mm ? [Math.floor(mm.x), Math.floor(mm.y)] : null } },
            // #9520 gap 1: the death landing is painter-side — the live gate
            // reads the banner/burst/shake the events actually produced.
            deathSpy: () => ({ shake, particles: particles.length, banner: banner ? banner.text : null }),
            // #12384: the NVRAM mirror — QA reads the record + this-run flash
            // without touching localStorage directly.
            hiscore: () => ({ hi: hiScore, isNew: hiNew }) }

        // #1473 seedpin: report the run seed every build (hazard waves are pure
        // tick functions; seed travels with the state for exact replays).
        exposeFeedbackState(() => ({
            tick: gs.tick, score: gs.score, done: gs.end !== null,
            seed: gs.seed, race: gs.raceIdx, lives: gs.lives,
        }))

        startAttract()
        raf = requestAnimationFrame(loop)

        return () => {
            unexposeFeedbackState()
            window.removeEventListener('resize', resize)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            canvas.removeEventListener('pointerdown', onPointerDown)
            window.removeEventListener('pointermove', onPointerMove)
            window.removeEventListener('pointerup', onPointerUp)
            cancelAnimationFrame(raf)
            if (unmountDbg) unmountDbg()
            audioController.stopMusic() // the bed belongs to this screen; never outlive it
            delete window.__marble
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4">
            <div ref={boxRef} className="relative w-full max-w-[720px] aspect-[4/3] border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black">
                <canvas ref={canvasRef} className="block w-full h-full" />
                {/* #1637 WATCH — the autopilot runs the course; any input takes over.
                    (pill first in the DOM: the phone contract reads the pill's
                    window clean of the attract block's bottom anchor; z keeps look) */}
                {screen === 'play' && watching && <WatchToast className="absolute z-50" />}
                {/* #9520 gap 5: the honest decline — the shared no-guide copy
                    plus WHEN the guide is available (#1663 teach law), in the
                    same 8rem lane as WatchToast (the two never show at once:
                    the decline rides !watching). */}
                {screen === 'play' && noGuide && !watching && (
                    <div data-marble-decline="1" className="absolute z-50 left-1/2 -translate-x-1/2 max-w-[94vw] bg-black/85 border border-amber-500 text-amber-100 font-mono text-[11px] font-bold tracking-widest px-3 py-1 rounded-full shadow-lg pointer-events-none text-center uppercase" style={{ top: 'calc(8rem + var(--sat, 0px))' }}>
                        {NO_GUIDE}
                        <div className="mt-1 text-[10px] tracking-wider text-amber-200/90 normal-case">THE PROVEN ROUTE STARTS AT TICK ZERO — Y SEATS ONLY AN UNSTEERED RUN</div>
                    </div>
                )}
                {(screen === 'play' || screen === 'over') && !paused && (
                    <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                        <WatchButton on={watching} disabled={!watching && !canSeat} />
                    </div>
                )}
                {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button.
                    #4402: pill and hint share one bottom-anchored column — the hint used
                    to sit at top:72% while the pill rode bottom:24%, so on every 4:3
                    canvas the pill wrote through it (ART.md rule 6). Pill stays first in
                    the DOM (phone contract reads the pill window clean of the attract
                    block's bottom anchor); the hint docks below it, clear of the chip.
                    The column keeps the shared 24% anchor (watchphonecheck's clear band
                    above the pad zone) — docking below lifts the pill, never lowers it. */}
                {screen === 'attract' && (
                    <div className="absolute inset-x-0 z-[70] flex flex-col items-center gap-2 pointer-events-none" style={{ bottom: '24%' }}>
                        <AttractWatchButton />
                        {/* #9520 gap 6 — the second-seat pills: one tap fires the
                            SAME KeyC/KeyP keydown the attract keyboard listens
                            for (the WatchButton law: pill and key can't drift),
                            stopPropagation so the canvas tap-to-start doesn't
                            fire a solo run underneath. C = VS CPU (Jon: the
                            default opponent — works on phones, autopilots for
                            the harness); P = desktop 2P, WASD on P2 (no second
                            touchpad). */}
                        <div className="flex gap-2">
                            <button
                                data-marble-cpu="1"
                                title="race the CPU rival — first to the goal takes it"
                                className="pointer-events-auto select-none rounded-full border-2 font-bold tracking-wider bg-sky-500 border-sky-200 text-white shadow-xl transition-all"
                                style={{ minWidth: 96, height: 44, fontSize: 12, padding: '0 14px', touchAction: 'none' }}
                                onPointerDown={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }))
                                    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'c', bubbles: true }))
                                }}
                            >
                                ◉ VS CPU
                            </button>
                            <button
                                data-marble-p2="1"
                                title="two players — P1 arrows, P2 WASD (desktop keyboard)"
                                className="pointer-events-auto select-none rounded-full border-2 font-bold tracking-wider bg-sky-700 border-sky-400 text-white shadow-xl transition-all"
                                style={{ minWidth: 96, height: 44, fontSize: 12, padding: '0 14px', touchAction: 'none' }}
                                onPointerDown={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', key: 'p', bubbles: true }))
                                    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyP', key: 'p', bubbles: true }))
                                }}
                            >
                                ⌸ 2P (KEYS)
                            </button>
                        </div>
                        {/* #12065 — the hint rides a fixed y while the diorama's lit
                            checker band sweeps behind it; emerald-on-lit-tiles read
                            ~1.5:1. Dark backing pill (the decline chip's pattern):
                            legible over whatever the course draws under it. */}
                        <p data-attract-hint className="text-center font-mono text-[11px] tracking-widest text-emerald-300/90 bg-black/80 border border-emerald-500/40 rounded-full px-3 py-1 shadow-lg">{WATCH_ATTRACT_HINT}</p>
                    </div>
                )}
                {paused && <PauseOverlay game={GAMES.find(g => g.label === 'MARBLE MADNESS')} onResume={handleResume} />}
            </div>
            <VirtualControls />
        </div>
    )
}

export default MarbleMadnessGame
