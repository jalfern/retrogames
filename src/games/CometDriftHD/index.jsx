import { useEffect, useRef, useState, useCallback } from 'react'
import * as THREE from 'three'
import { WebGPURenderer, PostProcessing } from 'three/webgpu'
import { pass, viewportSharedTexture, uniform, vec2, vec4, smoothstep, luminance, screenUV } from 'three/tsl'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { mountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { makeGame, step, decide, stateHash, fmtTime, raceClock, CFG, LAPS, TIERS, RUBBER, rivalBoostFx, rivalVoiceFx, spin, gapsOf } from '../CometDrift/sim.js'
import { bankVoices, engineRegister, crowdSwellGain, nearestStandPx, CROWD_GAIN, CROWD_PERIOD, CROWD_BURST, CROWD_FREQ } from './audio.js'
import { driftScrape, sandWhoosh, ambienceFor } from '../CometDrift/engineSfx.js'
import { TRACK, surfaceAt, wallLatAt, SCENERY, COURSE, COURSES, selectCourse, crestDust, TEX, TX, TY, rutTexel } from '../CometDrift/track.js'
import { selectorHit, cupBadgeGeom, cupBadgeHit } from '../CometDrift/selector.js'
import { CUP, CUP_RACES, makeCup, tally, standings, leaderName, cupDone } from '../CometDrift/cup.js'
import { padState, steerPedals, smoothSteer, STEER_PIPELINE, setStick } from '../../utils/padState'
import { rumble } from '../../components/gamepadMap'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import {
    S, trackGeometryStats, buildKart, makePool, makeBillboardQuadGeometry, buildArch, buildTireBars, buildSceneryItem, buildMesas, buildHills, wallTopYAt, worldAnchor, courseFloorY,
    loadBuggy, decorateBuggy, kartYaw, BUGGY_SCALE, elevAt, roadRollYAt, seatRollYAt, seatBankAt, buildDriver, buildRearArt, REAR_ART, spinBlurAt, landingSquash, makeStreakPool, plateauYAt,
    applySkyDither, makeStarDefs, twinkle, makeBlobShadow, exhaustOutlets, BRAKE_IDLE, BRAKE_ON, STEER_MAX,
    hudScale, hudTop, tintFor, envWashFor, SKY_STOPS, refOverlayStats, attractLayout, attractSelectGeom, sunShadow, PILL_DOCK, calloutRows, attractMsgs,
    buildKartGhost, GHOST, buildMesaShadows, MESA_SHADOW,
    bloomDiscs, BLOOM2D_MIN_LUMA,
    RUNOFF_SEAT, seatScale, blendForAngle, // #9866: the run-off frame laws
} from './scene.js'
import { tracksidePlan, buildTracksidePrimitives, attachShelfProps, camCullHit, landmarkCullHit, CULL_BIG_R, SCENERY_CULL_R, clampPx } from './scenery.js'
import { makeWear, stampKarts, decayWear, deformGeo, scarStats, SAND_WEAR, STAMP_PLUME, syncMarks, simStats } from './sand.js'

// =====================================================================
// COMET DRIFT HD — SUNSET GULCH, same machine, modern renderer (#465).
// The race is the unchanged CometDrift sim; this file re-draws it in real
// 3D on three.js WebGPURenderer (WebGL2 fallback on phones): extruded track
// geometry, a low sun with hemisphere fill, GPU drift-spark particles, turbo
// FOV punch, drift camera-lag. Retina-sharp at screen resolution. Retro
// sibling stays exactly as it is; both ride the same certified autopilot.
// =====================================================================

const T = TRACK
const TOUCH = typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)')?.matches === true || 'ontouchstart' in window)

// livery: same drivers, same colors — five-second recognition is the brief
const LIVERY = {
    comet: 0x20b8dc, blaze: 0xe02818, dusty: 0xd8781c, nova: 0xf0c020,
    rex: 0x28a038, zeppa: 0x9030c8, grizz: 0x6a7058,
}
const ACCENT = {
    comet: '#dff4fa', blaze: '#ffd8c8', dusty: '#ffe8cc', nova: '#fff4cc',
    rex: '#d8f0dc', zeppa: '#e8d0ff', grizz: '#e0e4d0',
}
const TIER_COL = ['#48b8ff', '#b878ff', '#ffd23c']
const SPARK_NOCOL = 0xffb040

// the deterministic jitter for juice (never sim): same law as the retro twin,
// own implementation — particle scatter must survive a replayed seed.
const jit = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v) }

// ---- canvas texture factories (browser only) --------------------------
function texCanvas(w, h) {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    return c
}
// #13353 (rung 7 art pass): the look page promises COOL GREY asphalt and the
// 2D twin's band reads (58,50,68) with its grooves legible at play scale —
// but the shipped tex was a warm-leaning #6a6678 whose grain dissolved under
// the 7° sun + plum ambient, so the frame's dominant surface measured
// ~(40,28,42) and read as a black void (#8227's failure mode, half-fixed by
// the sky-fill alone). The albedo answers the fill instead: base lifted and
// cooled to a grey-violet, grain with the contrast that survives
// minification, grooves as worn polish rather than holes, tar cracks a step
// lighter so they read as sealed, not as seams. Same material law, same
// roughness — only the paint on the canvas moved.
function asphaltTex() {
    const c = texCanvas(256, 256)
    const x = c.getContext('2d')
    x.fillStyle = '#8b8798'; x.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 3000; i++) {
        const g = 96 + jit(i * 1.7) * 64
        x.fillStyle = `rgba(${g + 6},${g + 2},${g + 22},0.55)`
        x.fillRect(jit(i * 3.1) * 256, jit(i * 5.3) * 256, 2, 2)
    }
    // a sparse bright aggregate fleck so the grain sparkles under the fill
    for (let i = 0; i < 240; i++) {
        x.fillStyle = `rgba(196,192,210,${0.25 + jit(i * 6.7) * 0.3})`
        x.fillRect(jit(i * 2.3) * 256, jit(i * 8.9) * 256, 2, 2)
    }
    // worn wheel grooves, darker and slightly polished
    x.fillStyle = 'rgba(52,48,64,0.34)'
    x.fillRect(78, 0, 20, 256); x.fillRect(158, 0, 20, 256)
    x.fillStyle = 'rgba(176,172,194,0.36)'
    x.fillRect(82, 0, 3, 256); x.fillRect(162, 0, 3, 256)
    // sealed cracks with tar lines
    x.strokeStyle = 'rgba(44,40,56,0.75)'; x.lineWidth = 1.4
    for (let k = 0; k < 7; k++) {
        x.beginPath()
        let px0 = jit(k * 7.7) * 256; let py0 = jit(k * 9.1) * 256
        x.moveTo(px0, py0)
        for (let s = 0; s < 5; s++) {
            px0 += (jit(k * 13.3 + s) - 0.5) * 46; py0 += 14 + jit(k * 3.7 + s) * 26
            x.lineTo(px0, py0)
        }
        x.stroke()
    }
    return c
}
function kerbTex() {
    const c = texCanvas(16, 64)
    const x = c.getContext('2d')
    x.fillStyle = '#d02818'; x.fillRect(0, 0, 16, 32)
    x.fillStyle = '#ece4d8'; x.fillRect(0, 32, 16, 32)
    for (let i = 0; i < 90; i++) {
        x.fillStyle = `rgba(0,0,0,${jit(i * 2.9) * 0.18})`
        x.fillRect(jit(i * 4.3) * 16, jit(i * 6.1) * 64, 2, 2)
    }
    return c
}
function sandTex() {
    const c = texCanvas(256, 256)
    const x = c.getContext('2d')
    x.fillStyle = '#8f6038'; x.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 3400; i++) {
        const r = 112 + jit(i * 1.3) * 64
        x.fillStyle = `rgba(${r},${r * 0.66},${r * 0.4},0.45)`
        x.fillRect(jit(i * 2.7) * 256, jit(i * 4.9) * 256, 2, 2)
    }
    x.strokeStyle = 'rgba(70,44,26,0.2)'; x.lineWidth = 2
    for (let k = 0; k < 9; k++) {
        x.beginPath()
        for (let px0 = 0; px0 <= 256; px0 += 16) x.lineTo(px0, k * 28 + jit(k * 5.1 + px0 * 0.01) * 10)
        x.stroke()
    }
    return c
}
function strataTex() {
    const c = texCanvas(256, 256)
    const x = c.getContext('2d')
    // Sandstone family (#6523): warm ochres and salmons with GENTLE luminance
    // steps between beds. The old near-black seam on every boundary plus the
    // full-height vertical ribs read as plank gaps at the 7u tile pitch — the
    // wall looked like a log stack, not a canyon.
    // #11094 finding #3: the pale half of that family washed to one tone under
    // the dusk wash, so the step spread widens into the rust members (ochre
    // high, oxide low) and the bed contacts get edge noise — banding that
    // reads at race speed without ever returning a near-black seam.
    const bands = ['#d8ac80', '#c08858', '#e2bc90', '#a87248', '#cf9a68', '#8f5a36', '#e8c69c', '#b07c50']
    // wrap-safe wavy offset: integer cycles per 256px so x=0 and x=256 agree
    const W1 = (Math.PI * 2) / 256, W2 = (Math.PI * 2) * 3 / 256
    const wave = (px0, ph, amp) => Math.sin(px0 * W1 + ph) * amp + Math.sin(px0 * W2 + ph * 2.7) * amp * 0.45
    const wavyStrip = (yy, ph, amp, th) => {
        x.beginPath()
        for (let px0 = 0; px0 <= 256; px0 += 8) x.lineTo(px0, yy + wave(px0, ph, amp))
        for (let px0 = 256; px0 >= 0; px0 -= 8) x.lineTo(px0, yy + th + wave(px0, ph, amp))
        x.closePath(); x.fill()
    }
    let y0 = 0; let k = 0
    while (y0 < 256) {
        const hgt = 16 + jit(k * 7.1) * 34
        x.fillStyle = bands[k % bands.length]
        x.fillRect(0, y0, 256, Math.min(hgt, 256 - y0))
        // bedding contact: a 1px cool shadow and a 2px wind-polish highlight,
        // faint enough that the bed line reads as rock, not board seam — and
        // jittered ±1px so the edge is noise, not a ruled line
        x.fillStyle = 'rgba(90,50,30,0.14)'
        wavyStrip(y0, k * 1.9, 1.1, 1)
        x.fillStyle = 'rgba(255,230,190,0.10)'
        wavyStrip(y0 + 1, k * 1.9, 1.1, 2)
        y0 += hgt; k++
    }
    // oxide streaks (#11094 finding #3): dark rust runs that cross the beds at
    // their own slight tilt — the look page's "rust" — plus three wind-bleached
    // ridges. Wavy and wrap-safe, alpha low enough to stay a streak, not a seam.
    const streaks = [
        [34, 5, 3.5, 'rgba(122,58,32,0.16)'], [78, 4, 2.5, 'rgba(96,44,24,0.14)'],
        [118, 6, 4, 'rgba(122,58,32,0.13)'], [156, 3, 2, 'rgba(96,44,24,0.16)'],
        [196, 5, 3, 'rgba(122,58,32,0.14)'], [232, 4, 2.5, 'rgba(96,44,24,0.13)'],
    ]
    for (const [sy, amp, th, col] of streaks) { x.fillStyle = col; wavyStrip(sy, sy * 0.7, amp, th) }
    for (const [sy, amp, th] of [[52, 3, 2], [140, 4, 2], [214, 3, 2]]) {
        x.fillStyle = 'rgba(255,232,190,0.10)'; wavyStrip(sy, sy * 1.3, amp, th)
    }
    // low-frequency wind-polish mottling: soft patches break the tile repeat
    for (let m = 0; m < 14; m++) {
        const mx = jit(m * 2.9) * 256, my = jit(m * 5.3) * 256, mr = 24 + jit(m * 1.7) * 40
        const gr = x.createRadialGradient(mx, my, 0, mx, my, mr)
        gr.addColorStop(0, m % 2 ? 'rgba(255,220,170,0.10)' : 'rgba(120,70,40,0.08)')
        gr.addColorStop(1, 'rgba(0,0,0,0)')
        x.fillStyle = gr
        x.fillRect(mx - mr, my - mr, mr * 2, mr * 2)
    }
    // vertical erosion ribs (#471): faint water channels, not plank seams
    for (let s = 0; s < 10; s++) {
        const rx0 = jit(s * 8.9) * 256
        const wdt = 1 + jit(s * 4.1) * 3
        x.fillStyle = s % 2 ? 'rgba(255,225,180,0.05)' : 'rgba(80,45,25,0.07)'
        x.fillRect(rx0, 0, wdt, 256)
    }
    for (let i = 0; i < 1600; i++) {
        x.fillStyle = `rgba(70,40,22,${jit(i * 3.3) * 0.10})`
        x.fillRect(jit(i * 1.9) * 256, jit(i * 5.7) * 256, 2, 1)
    }
    // fracture lines: faint, PARTIAL-height vertical cracks (full-height ones
    // repeated at the tile pitch read as board edges)
    x.strokeStyle = 'rgba(60,32,18,0.22)'; x.lineWidth = 1
    for (let s = 0; s < 8; s++) {
        x.beginPath()
        let px0 = jit(s * 8.3) * 256
        const top = jit(s * 6.7) * 96
        x.moveTo(px0, top)
        for (let yy = top; yy <= top + 96 + jit(s * 2.2) * 96; yy += 32) { px0 += (jit(s * 3.1 + yy) - 0.5) * 18; x.lineTo(px0, yy) }
        x.stroke()
    }
    // talus spall pockets: small shadow ellipses where a bed has flaked off
    for (let t = 0; t < 22; t++) {
        const nx = jit(t * 4.7) * 256, ny = jit(t * 9.1) * 256
        x.fillStyle = 'rgba(70,38,20,0.16)'
        x.beginPath()
        x.ellipse(nx, ny, 3 + jit(t * 1.1) * 5, 1.5 + jit(t * 3.7) * 2, 0, 0, Math.PI * 2)
        x.fill()
    }
    return c
}
function skyTex(stops) {
    const c = texCanvas(64, 256)
    const x = c.getContext('2d')
    const gr = x.createLinearGradient(0, 0, 0, 256)
    // sphere mapping: canvas fraction f lands at v = 1 - f, so the HORIZON
    // (v=0.5) is the CANVAS MIDDLE. The shipped sky put its dusk band at the
    // canvas bottom = under the south pole — the sun washed out invisible for
    // the whole race (#471 item 1 root cause). Orange now straddles f=0.5.
    // #502 item 1: the eight colours come from the course tint (dusk = the
    // shipped skin, stop for stop; noon runs blue-white, dawn rose-to-amber).
    const cols = stops || tintFor('dusk').sky
    SKY_STOPS.forEach((p, i) => gr.addColorStop(p, cols[i]))
    x.fillStyle = gr; x.fillRect(0, 0, 64, 256)
    // #478 item 6: deterministic dither breaks the 8-bit dusk bands that
    // stripe OLED/phone screens (same noise every boot — see scene.js).
    const id = x.getImageData(0, 0, 64, 256)
    applySkyDither(id.data, 64, 256)
    x.putImageData(id, 0, 0)
    return c
}
function glowTex() {
    const c = texCanvas(128, 128)
    const x = c.getContext('2d')
    const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64)
    gr.addColorStop(0, 'rgba(255,232,170,1)')
    gr.addColorStop(0.35, 'rgba(255,150,70,0.55)')
    gr.addColorStop(1, 'rgba(255,110,50,0)')
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128)
    return c
}
// a readable sun: crisp disc inside the ember wash (#471 item 1)
function discTex() {
    const c = texCanvas(64, 64)
    const x = c.getContext('2d')
    const gr = x.createRadialGradient(32, 32, 1, 32, 32, 30)
    gr.addColorStop(0, 'rgba(255,248,225,1)')
    gr.addColorStop(0.55, 'rgba(255,206,120,0.95)')
    gr.addColorStop(0.75, 'rgba(255,140,70,0.5)')
    gr.addColorStop(1, 'rgba(255,110,50,0)')
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
    return c
}
function dotTex() {
    const c = texCanvas(32, 32)
    const x = c.getContext('2d')
    const gr = x.createRadialGradient(16, 16, 1, 16, 16, 16)
    gr.addColorStop(0, 'rgba(255,255,255,1)')
    gr.addColorStop(0.5, 'rgba(255,255,255,0.7)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = gr; x.fillRect(0, 0, 32, 32)
    return c
}

export default function CometDriftHD() {
    const glRef = useRef(null)
    const hudRef = useRef(null)
    const [paused, setPaused] = useState(false)
    const [padOn, setPadOn] = useState(false)
    const pausedRef = useRef(false)
    const gameRef = useRef(null)
    const screenRef = useRef('attract')
    const resetToRef = useRef(null) // effect republishes: the pause sheet's way-out rides the ref (#10560)
    const [watching, setWatching] = useState(false) // #1637 WATCH: mirrors st.plan (the drive flag) for the chrome
    // #11480: the WATCH toast's seat — derived in drawHud from the contract
    // minimap rect (#7910 one-geometry law), published only when it changes.
    const [toastSeat, setToastSeat] = useState(null)
    const toastSeatRef = useRef(null)
    // The seat override: left:auto + right pins the band to the right column
    // under the minimap; translate/transform:none cancels the shared
    // component's centering (Tailwind 4's -translate-x-1/2 rides `translate`).
    const toastStyle = toastSeat && { top: `${toastSeat.top}px`, left: 'auto', right: `${toastSeat.right}px`, transform: 'none', translate: 'none' }
    const [attractUi, setAttractUi] = useState(true)
    const keysRef = useRef({})
    const tapRef = useRef(null)

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    useEffect(() => {
        let glCanvas = glRef.current
        const hud = hudRef.current
        const host = glCanvas.parentElement
        // a StrictMode remount arrives after the previous lane disposed its
        // substitute canvas — clear it and show the React-owned one again
        for (const old of host.querySelectorAll('canvas[data-hdgl]')) old.remove()
        glCanvas.style.display = ''
        const hctx = hud.getContext('2d')
        // #1016: the classic-WebGL refuge builds no TSL post chain, so the
        // gold-spark payoff goes flat there. This 2D overlay (under the HUD,
        // over the GL canvas) carries an additive glow for the bright streak
        // heads instead — cheap, readable by pixel harnesses, gone when the
        // node chain returns.
        for (const old of host.querySelectorAll('canvas[data-hdbloom]')) old.remove()
        const bloomEl = document.createElement('canvas')
        bloomEl.dataset.hdbloom = '1'
        bloomEl.className = 'block absolute inset-0 w-full h-full pointer-events-none'
        host.insertBefore(bloomEl, hud)
        const bctx = bloomEl.getContext('2d')
        const lite = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('lite')
        // WebGPU is the product default; ?gl=webgl2 pins the fallback so
        // pixel-reading harnesses (getImageData) see the frame — WebGPU
        // canvases answer black to 2D copies regardless of the flag.
        // #478: ?renderer=webgl(2) is Jon's pin name for the same fallback.
        const qs = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
        const forceGL = !!qs && (qs.get('gl') === 'webgl2' || qs.get('renderer') === 'webgl' || qs.get('renderer') === 'webgl2')
        // #478 item 9: QA pin for the three WebGPU-node-on-WebGL state — the
        // exact device condition the self-heal refuge was built for. forceWebGL
        // skips the adapter search, so backendName is deterministically 'webgl2'
        // and WEBGL_lose_context can exercise the auto-heal headlessly.
        const forceGLNode = !!qs && qs.get('gl') === 'webgl-node'
        // #530 item 4: ?ref=1 draws the traced real-map centerline over the
        // circuit (debug aid — see scene.js refOverlayStats). Off by default.
        const refOn = !!qs && qs.get('ref') === '1'

        const g = makeGame(0)
        gameRef.current = g
        const keys = keysRef.current
        const st = { screen: 'attract', endT: 0, plan: true }
        screenRef.current = 'attract'
        const selGeomRef = { current: null }
        const selPress = { dir: 0, t: -1e9 }
        // #7660: the COMET CUP x3 — HD's leg of GP's #1737 grand prix. The
        // rules live in the twin's cup.js (pure, shared, Node-audited); this
        // is the shell's state: armed?, the live cup, and the base seed leg 1
        // pinned (?seed=N) so the whole cup replays from one field law.
        let cupOn = false
        let cup = makeCup()
        let cupSeed0 = 0

        const BEST_KEY = 'arcade.cometHD.bestLap'
        const TOP_KEY = 'arcade.cometHD.topLaps'
        const readBest = () => { try { return Number(localStorage.getItem(BEST_KEY)) || 0 } catch { return 0 } }
        st.best = readBest()
        const readTop = () => {
            try {
                const t = JSON.parse(localStorage.getItem(TOP_KEY) || '[]')
                return Array.isArray(t) ? t.filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => a - b).slice(0, 3) : []
            } catch { return [] }
        }
        st.top = readTop()

        // ---- renderer + scene (async WebGPU init, WebGL2 fallback inside) ----
        let renderer = null
        let nodeGL = null
        let ready = false
        let disposed = false
        let backendName = 'pending'
        // #987: honest phone-fallback record — did the device ever advertise
        // WebGPU, and is the webglcontextlost refuge armed? A phone has
        // hadGpu=false and lands on three's getFallback -> 'webgl2'; a
        // misclassified backend silently unarms the refuge, so the harness
        // needs to see all three facts, not just backendName.
        const bootHadGpu = typeof navigator !== 'undefined' && !!navigator.gpu
        let glLostArmed = false
        const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 2)

        const scene = new THREE.Scene()
        scene.fog = new THREE.FogExp2(0x8a4a3c, 0.0072)
        const camera = new THREE.PerspectiveCamera(64, 16 / 9, 0.1, 400)

        let sunDir = new THREE.Vector3(Math.cos(-0.6), 0.12, Math.sin(-0.6)).normalize()
        const sun = new THREE.DirectionalLight(0xffc090, 3.6)
        sun.position.copy(sunDir.clone().multiplyScalar(60))
        scene.add(sun)
        const hemi = new THREE.HemisphereLight(0xd06a50, 0x553018, 1.8)
        const amb = new THREE.AmbientLight(0x6a4050, 0.95)
        // #4904 art pass: the sky-fill — the bounce a real sky dome gives every
        // horizontal surface. At the dusk sun's ~7° elevation the road and
        // run-off received ~12% of the sun and read as mud; this cool dome
        // light lifts them to legibility without touching the sun's drama.
        // Per-palette through applyCourseTint (COURSE_TINTS.fill / fillI).
        const fill = new THREE.DirectionalLight(0xa8bcd8, 0)
        fill.position.set(0, 60, 0)
        scene.add(hemi, amb, fill)

        // ---- #478 item 1: earned bloom + boost radial blur (post chain) ----
        // The node pipeline samples its own scene pass: a 21-tap donut blur is
        // the glow source, a PER-PIXEL luminance extraction lets ONLY the sun,
        // the gold flames and the gold sparks bloom (earned — the sky never
        // glows; #10320: the gate IS BLOOM2D_MIN_LUMA, so both chains share
        // one law), and a center-pull radial smear rides the boost, decaying
        // to nothing when the tank is dry. The classic WebGL2 refuge builds no
        // chain at all — #1016: it keeps the gold payoff via the 2D overlay.
        const BLOOM_STRENGTH = 0.5
        const bloomGain = uniform(BLOOM_STRENGTH)
        const radialAmt = uniform(0)
        const buildPostChain = (r) => {
            const scenePass = pass(scene, camera)
            // #10320: extract BEFORE blurring, per pixel. The old chain blurred
            // first and gated the 22-tap AVERAGE, so a dense stack of sub-law
            // sparks stacked past the gate: violet tier-1 (#b878ff, linear luma
            // 0.31) and blue tier-0 (#48b8ff, 0.43) both sit under the
            // documented gold-only law (BLOOM2D_MIN_LUMA 0.55 — the same law
            // the 2D refuge's bloomDiscs enforces, scene.js #1016), yet a
            // drift-thick cluster averaged over 0.82 and bloomed into the
            // transient violet wash over SANDBANK. A per-pixel gate makes
            // stacking mathematically unable to lift a sub-law hue: those taps
            // contribute zero no matter how many overlap, while the gold head
            // (0.68) and the sun pass on their own.
            const bright = (t) => t.mul(smoothstep(BLOOM2D_MIN_LUMA, BLOOM2D_MIN_LUMA + 0.25, luminance(t.rgb)))
            let sum = bright(scenePass)
            for (let i = 1; i <= 13; i++) {
                const ang = i * 2.39996323
                const rad = 0.0045 + 0.0075 * (i / 13)
                sum = sum.add(bright(viewportSharedTexture(screenUV.add(vec2(Math.cos(ang) * rad, Math.sin(ang) * rad)))))
            }
            for (let i = 1; i <= 8; i++) {
                const ang = i * 2.39996323 + 1.2
                const rad = 0.02 + 0.01 * (i / 8)
                sum = sum.add(bright(viewportSharedTexture(screenUV.add(vec2(Math.cos(ang) * rad, Math.sin(ang) * rad)))))
            }
            const soft = sum.div(22)
            const radDir = screenUV.sub(vec2(0.5))
            const pull = (k) => viewportSharedTexture(screenUV.add(radDir.mul(radialAmt.mul(k))))
            const radial = scenePass.add(pull(-0.02)).add(pull(-0.05)).add(pull(-0.09)).div(4)
            const post = new PostProcessing(r, vec4(radial.rgb.add(soft.rgb.mul(bloomGain)), 1))
            post.needsUpdate = true
            return post
        }
        let post = null
        let chainMode = null

        // #9613 art pass: the chase cam views the strata walls and the sand
        // run-off at grazing angles, where isotropic mip filtering melts every
        // texture into cardboard. Pool every tex() texture so the renderer's
        // real anisotropy ceiling can be applied the moment it exists (the
        // renderer inits async, after these materials are built), and again on
        // every course rebuild. WebGL clamps the value itself; the WebGPU
        // sampler takes texture.anisotropy verbatim, so query the backend.
        const texPool = new Set()
        let maxAniso = 1
        const applyAniso = (r) => {
            const cap = r?.getMaxAnisotropy?.() ?? r?.capabilities?.getMaxAnisotropy?.() ?? 0
            maxAniso = Math.max(1, Math.min(cap || 8, 16))
            for (const t of texPool) { t.anisotropy = maxAniso; t.needsUpdate = true }
        }
        const tex = (canvas, rx = 1, ry = 1) => {
            const t = new THREE.CanvasTexture(canvas)
            t.wrapS = t.wrapT = THREE.RepeatWrapping
            t.repeat.set(rx, ry)
            t.colorSpace = THREE.SRGBColorSpace
            t.anisotropy = maxAniso
            texPool.add(t)
            return t
        }

        const mat = (map, extra = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0, side: THREE.DoubleSide, ...extra })
        const kerbMat = mat(tex(kerbTex()))
        const sandMat = mat(tex(sandTex()), { vertexColors: true })
        const strataMat = mat(tex(strataTex()), { vertexColors: true })
        const plateauMat = mat(tex(sandTex()), { color: 0xd8a888 })
        // #493: the circuit itself lives in one group, so the attract-screen
        // course selector can swap geometry (and the SCENERY that lines it)
        // without touching karts, sky or lights.
        const trackGroup = new THREE.Group()
        scene.add(trackGroup)
        let wear = null
        let landmarkWheel = null // #1867: the Dry Lake windmill's wheel (null on other courses)
        let landmarkGroup = null // #10279: the course landmark group (the gantry carries a band-only skirt record)
        let landmarkTowers = [] // #10279: the gantry's two towers — each carries a band-INDEPENDENT footprint record
        let landmarkSight = [] // #10580: the Gulch arch's slab class (legs + span + key) — culled by the eye-to-kart sightline, no footprint circle
        let sandMeshes = []
        const sandHints = {}
        // #639: trackside dressing lives in its own group so it can rebuild with
        // the circuit. Primitive stand-ins paint immediately; the real shelf GLBs
        // upgrade it asynchronously. propsRev guards the async attach against a
        // course swap mid-load (a stale attach must never edit a dead group).
        let propsGroup = null
        let propsPlan = null // resolved plan (grandstand centres) for the crowd swell
        let trackCullables = [] // #10447: named trackGroup scenery (SCENERY items, tire bars) — band-only skirt, like the gantry's
        let propsRev = 0
        // #5780: the drift rubber, folded like #5776 did for the 2D bake — the
        // same g.rubber Map, the same hottest-pass-wins law, the same tread
        // dashes (rutTexel). HD keeps the pristine asphalt untouched, so the
        // marks live on their own world-space overlay: one DataTexture over
        // the whole bake grid (alpha = RUBBER.k · d · rutTexel, black,
        // transparent) plus a clone of the road band with planar UVs lifted
        // 0.03 above it. The sim never reads any of this back.
        const rubberData = new Uint8Array(TEX * TEX * 4)
        const rubberTex = new THREE.DataTexture(rubberData, TEX, TEX, THREE.RGBAFormat)
        rubberTex.magFilter = rubberTex.minFilter = THREE.NearestFilter
        rubberTex.generateMipmaps = false
        rubberTex.wrapS = rubberTex.wrapT = THREE.ClampToEdgeWrapping
        rubberTex.flipY = false
        rubberTex.unpackAlignment = 1
        rubberTex.colorSpace = THREE.NoColorSpace
        rubberTex.needsUpdate = true
        const rubberMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, map: rubberTex, depthWrite: false })
        let rubberRef = null
        const disposeProps = (g) => { if (g) g.traverse((o) => { if (o.isMesh && o.geometry && !o.userData.keepGeo) o.geometry.dispose() }) }
        const buildTrackMeshes = () => {
            disposeProps(propsGroup)
            while (trackGroup.children.length) {
                const m = trackGroup.children.pop()
                if (m.geometry) m.geometry.dispose()
            }
            propsRev++
            const M = trackGeometryStats().geos
            trackGroup.add(new THREE.Mesh(M.road, mat(tex(asphaltTex()), { roughness: 0.82, metalness: 0.05, vertexColors: true })))
            // #5780: the rubber overlay — a clone of the road band with planar
            // UVs (u = x/(S·TX), v = z/(S·TY); TEX_S·TY = TEX, so texel (tx,ty)
            // lands on pixel (tx,ty) 1:1) and a rigid +0.03 lift that hugs the
            // banked surface everywhere (the bowl rolls in y only, so a rigid
            // translation stays exactly 0.03 above the road at every vertex).
            // renderOrder -1 keeps it under sparks and streaks in the
            // transparent pass; depthWrite off lets the opaque karts occlude it.
            const rubberGeo = M.road.clone()
            const rpos = rubberGeo.attributes.position
            const ruv = new Float32Array(rpos.count * 2)
            for (let i = 0; i < rpos.count; i++) {
                ruv[i * 2] = rpos.getX(i) / (S * TX)
                ruv[i * 2 + 1] = rpos.getZ(i) / (S * TY)
            }
            rubberGeo.setAttribute('uv', new THREE.BufferAttribute(ruv, 2))
            const rubberMesh = new THREE.Mesh(rubberGeo, rubberMat)
            rubberMesh.position.y = 0.03
            rubberMesh.renderOrder = -1
            rubberMesh.name = 'rubberOverlay'
            trackGroup.add(rubberMesh)
            trackGroup.add(new THREE.Mesh(M.kerbL, kerbMat))
            trackGroup.add(new THREE.Mesh(M.kerbR, kerbMat))
            const gutL = new THREE.Mesh(M.gutterL, sandMat)
            const gutR = new THREE.Mesh(M.gutterR, sandMat)
            trackGroup.add(gutL, gutR)
            sandMeshes = [gutL, gutR]
            let bminx = Infinity; let bminz = Infinity; let bmaxx = -Infinity; let bmaxz = -Infinity
            for (const p of T.pts) {
                if (p.x < bminx) bminx = p.x; if (p.x > bmaxx) bmaxx = p.x
                if (p.y < bminz) bminz = p.y; if (p.y > bmaxz) bmaxz = p.y
            }
            wear = makeWear(bminx - 420, bminz - 420, bmaxx + 420, bmaxz + 420)
            for (const key of Object.keys(sandHints)) delete sandHints[key]
            // #10447: the naming pass — the terrain ribbons rode trackGroup
            // unnamed, so rayAt at an off-course pose could only answer
            // `Mesh | Scene/Group/Mesh` and the occlusion census had to guess
            // at attribution. Names cost nothing and the gate reads them.
            const wallLM = new THREE.Mesh(M.wallL, strataMat); wallLM.name = 'wallL'
            const wallRM = new THREE.Mesh(M.wallR, strataMat); wallRM.name = 'wallR'
            const plateLM = new THREE.Mesh(M.plateauL, plateauMat); plateLM.name = 'plateauL'
            const plateRM = new THREE.Mesh(M.plateauR, plateauMat); plateRM.name = 'plateauR'
            trackGroup.add(wallLM, wallRM, plateLM, plateRM)
            // #10580: the runoff wall/plateau is the slab class the chase camera
            // can end up inside of at an off-course stall — the #8542 note records
            // that nothing culls them. They join the sightline list; the law in
            // updateCamera culls them only while the KART is off-course, and only
            // by the eye-to-kart segment (no bbox-inside test — the terrain bbox
            // is the whole runoff, and the ground the kart stands on is a hit AT
            // the kart, inside the far margin, so it never culls). On-course
            // frames are byte-identical: the law is gated off the run-off band.
            landmarkSight = []
            for (const m of [wallLM, wallRM, plateLM, plateRM]) {
                m.userData.sightBox = new THREE.Box3().setFromObject(m)
                m.userData.sightTerrain = true
                landmarkSight.push(m)
            }
            const lm = buildArch(tex(strataTex()))
            trackGroup.add(lm)
            // #1867: Dry Lake's windmill wheel turns off g.tick — presentation
            // only, and re-fetched on every rebuild so a course swap retargets
            // it (the dune/gantry/arch have no moving parts).
            landmarkWheel = lm.getObjectByName('windmillWheel')
            landmarkGroup = lm
            // #10580: the arch's slab class carries no footprint record — its
            // legs stand at ~189px lateral, INSIDE the clamp band, so a circle
            // centred on one would pop on a clean line pass. The law is the
            // sightline itself (updateCamera): a slab between eye and kart, or
            // one the eye sits inside, culls this tick. The gantry keeps #10279's
            // records; the runoff terrain is in the sight list on every course
            // (above), so this loop only adds the Gulch arch's own slabs.
            lm.updateMatrixWorld(true)
            if (TRACK.landmark !== 'gantry') {
                for (const n of ['archLegL', 'archLegR', 'archSpan', 'archKey']) {
                    const m = lm.getObjectByName(n)
                    if (m) { m.userData.sightBox = new THREE.Box3().setFromObject(m); landmarkSight.push(m) }
                }
            }
            // #10279: SANDBANK's gantry straddles the line — towers +/-210px,
            // deck +/-228px at 4.6u — inside the run-off band the chase camera
            // escapes into. It rides trackGroup, outside the props-only cull
            // loop, so it gets the band-only landmark law: the record is
            // centred on the line and its r is the skirt the eye can reach
            // (#8542: wallLatAt + 20), so any run-off pose near the line
            // culls the gate while the line itself never pops it. The dune's
            // notch and the arch's low legs already clear the band — only the
            // gantry carries a record.
            if (TRACK.landmark === 'gantry') {
                lm.userData.cull = {
                    x: TRACK.pts[0].x, z: TRACK.pts[0].y,
                    r: Math.max(wallLatAt(0, 1), wallLatAt(0, -1)) + 20,
                }
                // #10279 second law: the towers stand at +/-210px on the
                // shoulder, INSIDE the clamp band — a clean line approach reads
                // 210px from each tower center, but a wide run-out or a wall-
                // hug at the line puts the eye 45px from one (measured: the
                // scout's seated sL-i12), and its face is the slab. Each tower
                // carries its own footprint record (r 60 = face reach, +50
                // margin) applied band-INDEPENDENT: the gate itself never pops
                // on the line (the eye passes 210px between the towers), only
                // the point-blank face culls.
                const p0 = TRACK.pts[0]
                const ux = -Math.sin(p0.a)
                const uy = Math.cos(p0.a)
                landmarkTowers = [lm.getObjectByName('gantryTowerL'), lm.getObjectByName('gantryTowerR')].filter(Boolean)
                for (const t of landmarkTowers) {
                    const s = t.name === 'gantryTowerL' ? 1 : -1
                    t.userData.cull = { x: p0.x + ux * s * 210, z: p0.y + uy * s * 210, r: 60 }
                }
            } else {
                landmarkTowers = []
            }
            if (refOn) {
                const ro = refOverlayStats()
                if (ro) {
                    const rg = new THREE.BufferGeometry()
                    rg.setAttribute('position', new THREE.Float32BufferAttribute(ro.coords, 3))
                    const refLine = new THREE.Line(rg, new THREE.LineBasicMaterial({ color: 0x00e5ff, depthTest: false, transparent: true, opacity: 0.9 }))
                    refLine.renderOrder = 999
                    refLine.name = 'refOverlay'
                    trackGroup.add(refLine)
                }
            }
            // #10447: the naming pass over the scenery builders. The tire bars
            // and the SCENERY cactus/hoodoo rode trackGroup unnamed, with no
            // footprint record — outside the #8285 props-only loop, and invisible
            // to rayAt except as `Mesh`. Each discrete item now carries a name
            // and a footprint circle; the skirt is the band-only landmark law:
            // on the line nothing pops (byte-identical no-pop), past the clamp
            // the run-off eye culls the slab it rides against instead of
            // watching it fill the frame.
            trackCullables = []
            const tireBars = buildTireBars(
                new THREE.MeshStandardMaterial({ color: 0xc8281e, roughness: 0.85 }),
                new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.8 }),
            )
            tireBars.name = 'tireBars'
            trackGroup.add(tireBars)
            for (const bar of tireBars.children) trackCullables.push(bar)
            for (const sc of SCENERY) {
                const it = buildSceneryItem(sc)
                it.name = `sc-${sc.kind}`
                it.userData.cull = { x: sc.x, z: sc.y, r: SCENERY_CULL_R[sc.kind] || 60 }
                trackCullables.push(it)
                trackGroup.add(it)
            }
            const plan = tracksidePlan()
            propsPlan = plan
            propsGroup = buildTracksidePrimitives(plan)
            trackGroup.add(propsGroup)
            const rev = propsRev
            attachShelfProps(plan, propsGroup, () => propsRev === rev).catch(() => {})
        }
        buildTrackMeshes()

        // #542: the horizon furniture used to be pinned at the old 2560px
        // course's center/radius — the grown world drives karts clean through
        // it. Floor, mesas, dome and sun now derive from the live course
        // bounds (and the mesas rebuild with every course swap).
        const horizonGroup = new THREE.Group()
        scene.add(horizonGroup)
        const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: tex(glowTex()), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0.95,
        }))
        sunGlow.scale.set(84, 84, 1)
        scene.add(sunGlow)
        const sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({
            map: tex(discTex()), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true,
        }))
        sunDisc.scale.set(24, 24, 1)
        scene.add(sunDisc)
        // #478 item 6: a few twinkling stars in the UPPER sky band only —
        // additive point sprites just inside the dome, brightness modulated
        // per tick by twinkle(); the dusk rim and the sun stay star-free.
        const starDefs = makeStarDefs()
        const starMat = new THREE.PointsMaterial({
            map: tex(dotTex()), vertexColors: true, transparent: true, opacity: 0.9,
            blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
            size: lite ? 2.4 : 3.2, sizeAttenuation: false,
        })
        let starMesh = null
        // #9952: the WebGPU quad fallback state. The backend drops Points
        // topology downstream of the material conversion (bisect e6107b6), so
        // once it resolves the pools and the star field draw camera-facing
        // MeshBasicMaterial quads at point-parity sizes instead. The star
        // material is persistent (geometry rides buildHorizon per course);
        // applyCourseTint keeps its opacity in step with starMat.
        const starQuadMat = new THREE.MeshBasicMaterial({
            map: starMat.map, vertexColors: true, transparent: true, opacity: starMat.opacity,
            blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
        })
        let starQuads = null
        let starQuadMode = false
        let starRadius = 0
        const stRight = new THREE.Vector3()
        const stUp = new THREE.Vector3()
        const twinkleStars = (tick, camera = null) => {
            if (starQuadMode) {
                if (!starQuads) return
                const c = starQuads.geometry.getAttribute('color')
                const p = starQuads.geometry.getAttribute('position')
                let rx = 1, ry = 0, rz = 0, ux = 0, uy = 1, uz = 0
                let tanH = Math.tan(60 * Math.PI / 360)
                const hCss = cssH > 2 ? cssH : 720
                if (camera && camera.quaternion) {
                    stRight.set(1, 0, 0).applyQuaternion(camera.quaternion)
                    stUp.set(0, 1, 0).applyQuaternion(camera.quaternion)
                    rx = stRight.x; ry = stRight.y; rz = stRight.z
                    ux = stUp.x; uy = stUp.y; uz = stUp.z
                    tanH = Math.tan(camera.fov * Math.PI / 360)
                }
                const ox = starQuads.position.x, oy = starQuads.position.y, oz = starQuads.position.z
                const ccx = camera ? camera.position.x : 0
                const ccy = camera ? camera.position.y : 0
                const ccz = camera ? camera.position.z : 0
                for (let i = 0; i < starDefs.length; i++) {
                    const s = twinkle(starDefs[i].phase, tick) * starDefs[i].gain
                    const dir = starDefs[i].dir
                    const lx = dir[0] * starRadius, ly = dir[1] * starRadius, lz = dir[2] * starRadius
                    // screen-constant size (#9952): the point path's
                    // sizeAttenuation:false covers size·pixelRatio device px;
                    // a quad at distance d matches for half = size·tan(fov/2)·d/cssH
                    const dd = camera ? Math.hypot(ox + lx - ccx, oy + ly - ccy, oz + lz - ccz) : starRadius
                    const half = starMat.size * tanH * dd / hCss
                    const ax = rx * half, ay = ry * half, az = rz * half
                    const bx = ux * half, by = uy * half, bz = uz * half
                    const b4 = i * 4
                    p.setXYZ(b4, lx - ax - bx, ly - ay - by, lz - az - bz)
                    p.setXYZ(b4 + 1, lx + ax - bx, ly + ay - by, lz + az - bz)
                    p.setXYZ(b4 + 2, lx + ax + bx, ly + ay + by, lz + az + bz)
                    p.setXYZ(b4 + 3, lx - ax + bx, ly - ay + by, lz - az + bz)
                    const sr = s, sg = s * 0.97, sb = s * 0.9
                    c.setXYZ(b4, sr, sg, sb); c.setXYZ(b4 + 1, sr, sg, sb)
                    c.setXYZ(b4 + 2, sr, sg, sb); c.setXYZ(b4 + 3, sr, sg, sb)
                }
                p.needsUpdate = true
                c.needsUpdate = true
                return
            }
            if (!starMesh) return
            const c = starMesh.geometry.getAttribute('color')
            for (let i = 0; i < starDefs.length; i++) {
                const s = twinkle(starDefs[i].phase, tick) * starDefs[i].gain
                c.setXYZ(i, s, s * 0.97, s * 0.9)
            }
            c.needsUpdate = true
        }
        // #471 item 4: a tiny equirect wash gives the liveries sky-glass
        // reflections without a real probe. #511 item 2: the wash rides the
        // course palette (dusk reproduces the shipped canvas stop for stop;
        // noon runs blue-white with a high sun, dawn rose-to-amber low).
        const envCanvas = texCanvas(128, 64)
        const paintEnv = (palette) => {
            const x = envCanvas.getContext('2d')
            const w = envWashFor(palette)
            const gr = x.createLinearGradient(0, 0, 0, 64)
            for (const [col, at] of w.stops) gr.addColorStop(at, col)
            x.fillStyle = gr; x.fillRect(0, 0, 128, 64)
            const sg = x.createRadialGradient(w.sunX, w.sunY, 2, w.sunX, w.sunY, w.sunR)
            sg.addColorStop(0, `rgba(${parseInt(w.sun[0].slice(1, 3), 16)},${parseInt(w.sun[0].slice(3, 5), 16)},${parseInt(w.sun[0].slice(5, 7), 16)},1)`)
            sg.addColorStop(1, `rgba(${parseInt(w.sun[1].slice(1, 3), 16)},${parseInt(w.sun[1].slice(3, 5), 16)},${parseInt(w.sun[1].slice(5, 7), 16)},0)`)
            x.fillStyle = sg; x.fillRect(w.sunX - w.sunR - 4, w.sunY - w.sunR - 4, (w.sunR + 4) * 2, (w.sunR + 4) * 2)
        }
        const envMap = new THREE.CanvasTexture(envCanvas)
        envMap.mapping = THREE.EquirectangularReflectionMapping
        envMap.colorSpace = THREE.SRGBColorSpace
        // #502 item 1: the course skin — every light, the fog, the sand floor,
        // mesas, dome and stars ride the palette of the SELECTED circuit
        // (dusk values reproduce the shipped Gulch exactly). Runs at boot and
        // on every course swap, before buildHorizon so the dome gets fresh sky.
        const applyCourseTint = () => {
            const t = tintFor(COURSE.palette)
            scene.fog = new THREE.FogExp2(t.fog, t.fogD)
            sunDir = new THREE.Vector3(Math.cos(-0.6), t.sunElev, Math.sin(-0.6)).normalize()
            sun.color.setHex(t.sun)
            sun.intensity = t.sunI
            sun.position.copy(sunDir.clone().multiplyScalar(60))
            hemi.color.setHex(t.hemiSky)
            hemi.groundColor.setHex(t.hemiGround)
            hemi.intensity = t.hemiI
            amb.color.setHex(t.amb)
            amb.intensity = t.ambI
            fill.color.setHex(t.fill)
            fill.intensity = t.fillI
            plateauMat.color.setHex(t.plateau)
            starMat.opacity = 0.9 * t.starGain
            starQuadMat.opacity = starMat.opacity
            sunGlow.material.color.setHex(t.sunWash)
            sunDisc.material.color.setHex(t.sunWash)
            paintEnv(COURSE.palette)
            envMap.needsUpdate = true
        }
        // #1002: the mesa shadow ring — one baked gradient (dark at the mesa,
        // fading out along the sun line) shared by every quad; rebuilt per
        // course by buildHorizon, the material itself lives for the session.
        const mesaShadowCanvas = texCanvas(64, 8)
        {
            const x = mesaShadowCanvas.getContext('2d')
            const gr = x.createLinearGradient(0, 0, 64, 0)
            gr.addColorStop(0, 'rgba(0,0,0,1)')
            gr.addColorStop(1, 'rgba(0,0,0,0)')
            x.fillStyle = gr
            x.fillRect(0, 0, 64, 8)
        }
        const mesaShadowTex = new THREE.CanvasTexture(mesaShadowCanvas)
        const mesaShadowMat = new THREE.MeshBasicMaterial({
            map: mesaShadowTex, transparent: true, opacity: MESA_SHADOW.opacity, depthWrite: false,
        })
        const buildHorizon = () => {
            while (horizonGroup.children.length) {
                const m = horizonGroup.children.pop()
                if (m.geometry) m.geometry.dispose()
            }
            const t = tintFor(COURSE.palette)
            const A = worldAnchor()
            const span = A.R * 2 + 320
            const floorY = courseFloorY()
            const floor = new THREE.Mesh(new THREE.PlaneGeometry(span, span), mat(tex(sandTex()), { color: t.floor }))
            floor.rotation.x = -Math.PI / 2
            floor.position.set(A.cx, floorY, A.cz)
            horizonGroup.add(floor)
            horizonGroup.add(buildMesas(t.mesa, floorY))
            horizonGroup.add(buildMesaShadows(floorY, mesaShadowMat))
            horizonGroup.add(buildHills(t.hills, floorY))
            const dome = new THREE.Mesh(
                new THREE.SphereGeometry(A.R + 130, 24, 16),
                new THREE.MeshBasicMaterial({ map: tex(skyTex(t.sky)), side: THREE.BackSide, fog: false })
            )
            dome.position.set(A.cx, 0, A.cz)
            horizonGroup.add(dome)
            const sPos = new Float32Array(starDefs.length * 3)
            const sCol = new Float32Array(starDefs.length * 3)
            for (let i = 0; i < starDefs.length; i++) {
                const d = starDefs[i]
                sPos[i * 3] = d.dir[0] * (A.R + 112)
                sPos[i * 3 + 1] = d.dir[1] * (A.R + 112)
                sPos[i * 3 + 2] = d.dir[2] * (A.R + 112)
                sCol[i * 3] = d.gain; sCol[i * 3 + 1] = d.gain * 0.97; sCol[i * 3 + 2] = d.gain * 0.9
            }
            const sGeo = new THREE.BufferGeometry()
            sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3))
            const sColAttr = new THREE.BufferAttribute(sCol, 3)
            sColAttr.setUsage(THREE.DynamicDrawUsage)
            sGeo.setAttribute('color', sColAttr)
            starMesh = new THREE.Points(sGeo, starMat)
            starMesh.frustumCulled = false
            starMesh.position.set(A.cx, 0, A.cz)
            // #9952: the quad fallback field — same dome, 4 verts per star,
            // drawn instead of starMesh once the backend resolves to WebGPU
            // (enableQuadFallback below; this rebuild runs per course swap).
            if (starQuads && !starQuads.parent) starQuads.geometry.dispose()
            starRadius = A.R + 112
            starQuads = new THREE.Mesh(makeBillboardQuadGeometry(starDefs.length).geo, starQuadMat)
            starQuads.frustumCulled = false
            starQuads.position.set(A.cx, 0, A.cz)
            horizonGroup.add(starQuadMode ? starQuads : starMesh)
            const sd = sunDir.clone().multiplyScalar((A.R + 130) * 0.82).add(new THREE.Vector3(A.cx, 2, A.cz))
            sunGlow.position.copy(sd)
            sunDisc.position.copy(sd).add(new THREE.Vector3(0, 1.5, 0))
        }
        applyCourseTint()
        buildHorizon()

        // karts + blob shadows (env canvas + map built above, before the tint)
        const kartMeshes = []
        for (const k of g.karts) {
            const m = new THREE.Group()
            m.userData.kart = k
            const view = buildKart(LIVERY[k.color] || 0xcccccc, ACCENT[k.color] || '#fff', kartMeshes.length)
            view.userData.body.envMap = envMap
            view.userData.body.envMapIntensity = 0.55
            m.add(view)
            m.userData.view = view
            m.userData.body = view.userData.body
            m.userData.brakeMat = view.userData.brakes.length ? view.userData.brakes[0].material : null
            m.userData.wheelDefs = view.userData.wheelDefs
            // #478 item 3: the driver rides the kart root, not the view — it
            // survives the GLB swap and tilts with the suspension.
            const driver = buildDriver(ACCENT[k.color] || '#fff')
            m.add(driver)
            // #8986 item 4: the rear glyph board rides the root too — the nose
            // art inside the view dies with the GLB swap, and the chase camera
            // only ever sees this tail anyway. Repositioned to the GLB anchor
            // when the authored model lands below.
            const rearArt = buildRearArt(ACCENT[k.color] || '#fff', kartMeshes.length)
            rearArt.position.set(0, REAR_ART.primitive.y, REAR_ART.primitive.z)
            m.add(rearArt)
            m.userData.rearArt = rearArt
            scene.add(m)
            // #481 item 2: an ellipse hugging the buggy footprint that steers
            // with the kart, replacing the fixed-axis disc that dwarfed it.
            const shadow = makeBlobShadow()
            scene.add(shadow)
            // #1002: the asphalt ghost — built from the primitive fallback now,
            // rebuilt when the authored GLB lands below.
            const gh = buildKartGhost(view)
            scene.add(gh.group)
            kartMeshes.push({ m, shadow, spinMats: view.userData.spinMats, ghost: gh.group, ghostMats: gh.mats })
        }
        // exhaust cones on the player's buggy (#481 item 4: aligned to the
        // model's measured chrome outlets, not eyeballed mid-air)
        const flames = []
        for (const o of exhaustOutlets()) {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(0.085, 1, 8),
                new THREE.MeshBasicMaterial({ color: 0x60c0ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }))
            // #10406: anchor the cone's BASE at the origin so the boost tier can
            // stretch it along its own axis (local Y, which rotation.x maps to
            // world -Z behind the kart) — the old centred geometry made the
            // tier scale a radial axis, thickening the flame instead of lengthening it.
            cone.geometry.translate(0, 0.5, 0)
            cone.rotation.x = -Math.PI / 2
            cone.position.set(o.x, o.y, o.z)
            cone.visible = false
            kartMeshes[0].m.add(cone)
            flames.push(cone)
        }
        // #477: swap the boxed fallback for Jon's authored dune buggy once the
        // GLB lands (cached). If it fails to load the primitives stay — the
        // race never dead-loads on a missing model.
        ;(async () => {
            const model = await loadBuggy()
            if (!model || disposed) return
            kartMeshes.forEach((km, i) => {
                const m = km.m
                const k = g.karts[i]
                const dec = decorateBuggy(model.clone(true), LIVERY[k.color] || 0xcccccc, ACCENT[k.color] || '#fff')
                if (!dec.wheels.length || !dec.body) return
                dec.group.scale.setScalar(BUGGY_SCALE)
                dec.body.envMap = envMap
                dec.body.envMapIntensity = 0.55
                m.remove(m.userData.view)
                m.add(dec.group)
                m.userData.view = dec.group
                m.userData.body = dec.body
                m.userData.brakeMat = dec.brakeMat
                m.userData.wheelDefs = dec.wheels
                km.spinMats = dec.spinMats
                // #8986 item 4: the board moves to the authored tailgate anchor.
                if (m.userData.rearArt) m.userData.rearArt.position.set(0, REAR_ART.glb.y, REAR_ART.glb.z)
                // #1002: the ghost must mirror the AUTHORED body, not the
                // primitive stand-in — rebuild it from the swapped group.
                scene.remove(km.ghost)
                const gh = buildKartGhost(dec.group)
                scene.add(gh.group)
                km.ghost = gh.group
                km.ghostMats = gh.mats
            })
        })()

        // scout #9925: the shipped sizes (0.13/0.42) rasterized as ~9px additive
        // smudges on bright sand — the drift feedback existed in the sim but
        // never read on screen. A forced 0.6 ring test proved the pools draw;
        // these sizes keep the soft-dot look and make it legible at race
        // distance on the WebGL2 path (see README Honest-gaps: the WebGPU
        // backend drops point primitives entirely — separate gap).
        const sparks = makePool(lite ? 260 : 700, lite ? 0.34 : 0.3)
        const dust = makePool(lite ? 200 : 520, lite ? 0.7 : 0.62)
        dust.points.material.map = tex(dotTex())
        sparks.points.material.map = tex(dotTex())
        dust.points.material.blending = THREE.NormalBlending
        scene.add(sparks.points)
        scene.add(dust.points)

        // #9952: flip every Points draw to its quad fallback — called once the
        // backend resolves (the WebGPU backend drops Points topology; see
        // makePool.useQuads + the star field). The heal path (buildLegacy)
        // reuses this scene and quads render on WebGL2 too, so a healed
        // session keeps the fallback look instead of snapping back.
        const enableQuadFallback = () => {
            starQuadMode = true
            for (const pool of [sparks, dust]) {
                pool.useQuads(true)
                scene.remove(pool.points)
                scene.add(pool.quads)
            }
            if (starMesh && starMesh.parent) starMesh.parent.remove(starMesh)
            if (starQuads && starQuads.parent !== horizonGroup) horizonGroup.add(starQuads)
        }

        // #478 item 4: gold sparks as camera-aligned streak quads, not tripled
        // points — the pool billboards each dash onto the camera plane.
        const streaks = makeStreakPool(lite ? 48 : 96, { width: lite ? 0.06 : 0.075 })
        scene.add(streaks.mesh)
        // #9952 probe (the scout's named repro): a plain-red 22 px Points —
        // no map, no vertexColors, no blending games — camera-attached so it
        // is in frame from the first tick on every backend. ?fxprobe=1 only;
        // window.__fxprobe reports the live backend + chain mode for the log.
        if (qs && qs.get('fxprobe')) {
            const probeGeo = new THREE.BufferGeometry()
            const probePos = new Float32Array(10 * 3)
            for (let i = 0; i < 10; i++) {
                probePos[i * 3] = (i % 5 - 2) * 0.14
                probePos[i * 3 + 1] = (Math.floor(i / 5) - 0.5) * 0.14
            }
            probeGeo.setAttribute('position', new THREE.BufferAttribute(probePos, 3))
            const probe = new THREE.Points(probeGeo, new THREE.PointsMaterial({ color: 0xff0000, size: 22, sizeAttenuation: false }))
            probe.frustumCulled = false
            probe.position.set(0, 0, -4)
            if (!camera.parent) scene.add(camera)
            camera.add(probe)
            window.__fxprobe = { get backend() { return backendName }, get chain() { return chainMode } }
        }
        let stampDustPuffs = 0

        // camera rig state (px-space chase like the retro twin, same lag law).
        // #471: the kart filled the bottom 40% of the frame — the cam sits
        // further back and higher with a long look-ahead (modern chase cam),
        // and it collides: sampling the gulch behind the kart lifts it over
        // the near lip instead of burying it in the cliff.
        let camA = g.karts[0].a
        let camLift = 0
        let shake = 0
        // #12885: peak-hold witness — the audit grades the shake the spin
        // FIRED (held from spin start), not a post-first-tick sampling
        // window: the crash shake decays x0.86/tick from 16, so a window
        // landing ~6 ticks deep reads the same real shake below any fixed
        // gate (measured on one M5 machine: 4.8 portrait vs 2.3 landscape).
        let shakePeak = 0
        // #12953: peak-hold witness for the camera's wall-band law — the eye's
        // held worst excursion past the skirt (px outside wallLatAt), measured
        // against the track vertex the clamp associated with the eye THIS tick
        // (nCam.i), held from the last seat/spin reset. The browser gate grades
        // THIS, not a per-frame re-projection of the final camera: re-projecting
        // the post-clamp eye through the kart hint lands the fresh nearest one
        // vertex into a narrowing band (wallLat 300 -> 294 -> 274 on the spin's
        // worst stretch) and reads 26.3px where the clamp's own law pins at
        // 20.3 — the flake was the second re-projection, not the law, and it
        // was pace-dependent (M5 Studio 1 hit the narrow vertex and failed, M3
        // Studio 2 always read 20.3, same tree). Clamped frames read exactly
        // 20 (the rebuild lands the eye at camCap on this vertex's normal);
        // unclamped the orbit reads ~104 -> the gate's RED (--mutate-cwall).
        let wallPeak = 0
        // #1690: LINK chain callout state (set from the sim's link event)
        // #8535: every payer counts — the field's chain pays get their own
        // sky-band readout; the twin names each pay, and unnamed the hunt is
        // invisible at ~70% the time it fires (GP's own law, #5769).
        let linkAt = -99; let linkN = 0; let linkWho = null
        let rLinkAt = -99; let rLinkN = 0; let rLinkWho = ''
        // scout round 21 (#11463): the FINAL LAP callout's clock — set on the
        // COMET lap event that opens lap LAPS/LAPS, per-run like the GO! latch.
        let finalAt = -99; let finalDrawn = false
        let linkCensP = 0; let linkCensR = 0
        let tierCens = 0
        // #7914 item 1: best-lap delta read state. paceBase re-bases whenever
        // the odometer crosses a new lap (P.lapStart changes at GO and at every
        // banked lap) or runs backwards (a fresh race swapped in under us, e.g.
        // a later cup leg) — so the delta is always "this lap so far vs the
        // best pace projected to the same fraction of the lap".
        let paceLapStart = -1; let paceBase = 0
        let bestFlashAt = -99
        let fovK = 0
        let crestK = 0
        let dipK = 0
        let prevPlace = g.karts[0].place

        const tmpF = new THREE.Vector3()
        const tmpR = new THREE.Vector3()
        const sightRc = new THREE.Raycaster() // #10580: the sightline law's probe
        const sightDir = new THREE.Vector3()
        // #10604 scout round 15: the frame-coverage fan — centre plus four
        // quadrants. The segment law keys on the eye-to-kart line alone and
        // two off-course poses still bury the frame: the point-blank stall
        // (kart pinned against the slab, so its face sits inside the far
        // margin) and the half-frame slab (wall/plateau fills one half while
        // the kart line clears it). Five rays name the slabs the eye looks
        // THROUGH at close range; the gates sample the frame, not a line.
        const FAN_NDC = [{ x: 0, y: 0 }, { x: -0.55, y: 0.35 }, { x: 0.55, y: 0.35 }, { x: -0.55, y: -0.35 }, { x: 0.55, y: -0.35 }]
        const fanRc = new THREE.Raycaster()
        // #10604: the burial law's per-frame verdicts — the sightDiag hook
        // reads them, so a gate can name WHICH half of the law culled a slab
        // (segment / fan / eye-column) instead of guessing from visibility.
        const sightFacts = { on: false, offSight: false, eyeLat: 0, kartLat: 0 }
        fanRc.far = 30
        // #13431: the rides guard's surface-contact probe — a down-ray from
        // the kart's own column; a terrain mesh rides iff it hits (the law in
        // updateCamera reads it). The bbox height band this replaces read
        // rides:true for every curved ribbon everywhere, so the fan half was
        // dead against terrain (scout round 34's census).
        const rideRc = new THREE.Raycaster()
        rideRc.far = 12
        const rideOrg = new THREE.Vector3()
        const RIDE_DOWN = new THREE.Vector3(0, -1, 0)
        const UP = new THREE.Vector3(0, 1, 0)

        let raf = 0; let acc = 0; let last = performance.now()
        let cssW = 2; let cssH = 2
        let safeTop = 0

        const readSafeTop = () => {
            try {
                const v = getComputedStyle(document.documentElement).getPropertyValue('--sat')
                return parseFloat(v) || 0
            } catch { return 0 }
        }

        const relayout = () => {
            const r = host.getBoundingClientRect()
            cssW = Math.max(2, Math.round(r.width))
            cssH = Math.max(2, Math.round(r.height))
            safeTop = readSafeTop()
            hud.width = Math.round(cssW * dpr)
            hud.height = Math.round(cssH * dpr)
            hctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            bloomEl.width = hud.width
            bloomEl.height = hud.height
            bctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            camera.aspect = cssW / cssH
            camera.updateProjectionMatrix()
            if (renderer) renderer.setSize(cssW, cssH, false)
        }
        relayout()
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => relayout()) : null
        if (ro) ro.observe(host)
        window.addEventListener('resize', relayout)

        // classic WebGL2 path: battle-tested pixel readback, and the runtime
        // refuge when a WebGPU backend dies mid-race (lost-device on some
        // drivers). The substitute goes IN FRONT of the React-owned canvas
        // (never replacing it — React re-attaches its ref on remount and
        // would silently resurrect a dead context); it becomes the first
        // canvas in the DOM, so harnesses and contract frame() see it.
        const buildLegacy = () => {
            const fresh = document.createElement('canvas')
            fresh.dataset.hdgl = '1'
            fresh.className = glCanvas.className
            fresh.style.cssText = glCanvas.style.cssText
            host.insertBefore(fresh, glCanvas)
            glCanvas.style.display = 'none'
            for (const old of host.querySelectorAll('canvas[data-hdgl]')) {
                if (old !== fresh) old.remove()
            }
            glCanvas = fresh
            if (post) { try { post.dispose() } catch { /* gone */ } }
            post = null
            // #1016: the refuge keeps its glow via the 2D additive fallback —
            // the TSL chain never comes back on this canvas.
            chainMode = 'bloom-2d'
            const r = new THREE.WebGLRenderer({ canvas: fresh, antialias: !lite, preserveDrawingBuffer: true })
            r.setPixelRatio(dpr)
            r.setSize(cssW, cssH, false)
            r.toneMapping = THREE.ACESFilmicToneMapping
            r.toneMappingExposure = 1.35
            renderer = r
            backendName = 'webgl2-legacy'
            applyAniso(r)
            ready = true
        }

        ;(async () => {
            try {
                if (forceGL) throw new Error('pinned by ?gl=webgl2')
                let attempt = 0
                for (;;) {
                    renderer = new WebGPURenderer({ canvas: glCanvas, antialias: !lite, alpha: false, preserveDrawingBuffer: true, forceWebGL: forceGLNode })
                    await renderer.init()
                    if (disposed) { renderer.dispose(); return }
                    backendName = renderer.backend && renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2'
                    if (backendName === 'webgl2') {
                        nodeGL = (renderer.getContext && renderer.getContext()) || (renderer.backend && renderer.backend.gl) || null
                        // A dev remount (StrictMode) can inherit a force-lost GL
                        // context: three's WebGLBackend.dispose() calls
                        // WEBGL_lose_context.loseContext(), and a canvas hands out
                        // its context exactly once. Swap in a fresh canvas (the
                        // refuge's trick, marked for the next mount's sweep) and
                        // re-init once — otherwise the node backend renders into a
                        // dead context and neither heartbeat nor heal can see it.
                        if (nodeGL && nodeGL.isContextLost() && attempt === 0 && glCanvas.parentNode) {
                            attempt++
                            try { renderer.dispose() } catch { /* already gone */ }
                            const fresh = document.createElement('canvas')
                            fresh.dataset.hdgl = '1'
                            fresh.className = glCanvas.className
                            fresh.style.cssText = glCanvas.style.cssText
                            glCanvas.parentNode.insertBefore(fresh, glCanvas)
                            glCanvas.style.display = 'none'
                            glCanvas = fresh
                            nodeGL = null
                            if (import.meta.env.DEV) console.warn('CometDriftHD: inherited lost GL context — retrying on a fresh canvas')
                            continue
                        }
                        if (import.meta.env.DEV && !nodeGL) console.warn('CometDriftHD: node backend up but no GL context stashed — heartbeat/heal will be blind')
                    }
                    break
                }
                if (backendName === 'webgl2') {
                    // Canonical device-loss signal: some dead contexts make
                    // readPixels throw (the heartbeat's black-frame net then
                    // never closes), but the canvas always fires webglcontextlost.
                    glCanvas.addEventListener('webglcontextlost', (e) => {
                        e.preventDefault()
                        healIfNeeded('webglcontextlost')
                    })
                    glLostArmed = true
                }
                renderer.setPixelRatio(dpr)
                renderer.setSize(cssW, cssH, false)
                renderer.toneMapping = THREE.ACESFilmicToneMapping
                renderer.toneMappingExposure = 1.35
                applyAniso(renderer)
                try {
                    // #9952 bisect: ?nopost=1 renders direct (no TSL chain) —
                    // the with/without pair names the layer that drops Points.
                    if (qs && qs.get('nopost')) { post = null; chainMode = null }
                    else {
                        post = buildPostChain(renderer)
                        chainMode = backendName === 'webgpu' ? 'bloom-tsl-webgpu' : 'bloom-tsl-webgl2'
                    }
                } catch { post = null; chainMode = null }
                // #9952: WebGPU drops Points — swap the pools + star field to
                // their quad fallbacks now that the backend is known.
                if (backendName === 'webgpu') enableQuadFallback()
                ready = true
            } catch (e) {
                if (import.meta.env.DEV) console.warn('CometDriftHD: WebGPU init failed, legacy WebGL2 takes over —', e && e.message)
                try {
                    buildLegacy()
                } catch {
                    backendName = 'none'
                }
            }
        })()

        // ---- audio -------------------------------------------------------
        const sfx = (evs, live) => {
            if (!live) return
            // #8572: the field's half of the juice bar. Rival boosts, bumps,
            // links and laps get distance-attenuated voices under the sim's
            // proximity law (the twin's #440 item 5 law) — nearest two only,
            // so a six-wide scrape never stacks into a wall of noise.
            const P0 = g.karts[0]
            const distant = []
            const rivalOf = (ev) => g.karts.find((k) => k.name === ev.who)
            for (const ev of evs) {
                if (ev.e === 'count') audioController.playTone(660, 0.12, 'square', 0.12)
                if (ev.e === 'go') { audioController.playSweep(440, 880, 0.4, 'square', 0.14); audioController.startMusic('comet'); audioController.setMusicLevel(1) }
                if (ev.e === 'boost' && ev.who === 'COMET') {
                    // each tier gets its own voice, not just a higher pitch (#471 item 7);
                    // GOLD adds a rising bell chime the lower tiers never ring (#478 item 5)
                    for (const v of bankVoices(ev.tier)) {
                        if (v.k === 'sweep') audioController.playSweep(v.a, v.b, v.d, v.t, v.g)
                        else if (v.k === 'noise') audioController.playNoise(v.d, v.g)
                        else audioController.playTone(v.f, v.d, v.t, v.g, v.delay || 0)
                    }
                    if (ev.tier === 2) audioController.duckMusic(0.55, 0.5)
                    shake = Math.max(shake, 3 + ev.tier * 2.5)
                }
                // #8572: a rival's release is the twin's distant sweep —
                // quieter, triangle when far, silent past the mute radius.
                if (ev.e === 'boost' && ev.who !== 'COMET') {
                    const K = rivalOf(ev)
                    if (K) distant.push({ kind: 'boost', fx: rivalBoostFx(Math.hypot(K.x - P0.x, K.y - P0.y), ev.tier) })
                }
                // Scout round 17 (#10895): the twin voices every drift-tier
                // CROSSING inside a held drift (sim.js's `tier` event) — HD
                // consumed the release but never the climb, so a 4-lap race
                // stepped the ladder 46 times in silence while the sparks and
                // chevrons lit. Same machine, same law: the climb is audible,
                // tier by tier, COMET-only exactly like the twin.
                if (ev.e === 'tier' && ev.who === 'COMET') {
                    tierCens++
                    audioController.playSweep(560 + ev.tier * 210, 960 + ev.tier * 280, 0.08, 'square', 0.07)
                }
                // #1690: chain chirp climbs with the link count; x3 adds a high
                // bell on top of the sweep — the same law the GP renderer rings
                if (ev.e === 'link') {
                    linkWho = ev.who
                    if (ev.who === 'COMET') {
                        audioController.playSweep(760 + ev.n * 200, 1560 + ev.n * 300, 0.1 + ev.n * 0.03, 'square', 0.085)
                        if (ev.n >= 3) audioController.playTone(1760, 0.12, 'square', 0.09, 0.05)
                        shake = Math.max(shake, 2 + ev.n * 2)
                        linkAt = g.tick; linkN = ev.n; linkCensP++
                    } else {
                        // #8535: the field's chain pay — the census counts it,
                        // the sky-band readout names it (the twin's law).
                        linkCensR++
                        rLinkAt = g.tick; rLinkN = ev.n; rLinkWho = ev.who
                        // #8572: ...and the field hears it too — the same
                        // chirp shape, attenuated by the proximity law.
                        const K = rivalOf(ev)
                        if (K) distant.push({ kind: 'link', n: ev.n, fx: rivalVoiceFx(Math.hypot(K.x - P0.x, K.y - P0.y), 0.085) })
                    }
                }
                if (ev.e === 'spin' && ev.who === 'COMET') { audioController.playNoise(0.35, 0.18); audioController.duckMusic(0.35, 0.6); shake = 16; rumble(300, 1) }
                if (ev.e === 'bump' && ev.who === 'COMET') { audioController.playNoise(0.12, 0.15); audioController.duckMusic(0.5, 0.35); shake = 7; rumble(100, 0.4) }
                // #8572: a rival-vs-rival scrape is a distant thud, not silence —
                // the field's contact still reads through the engine bed.
                if (ev.e === 'bump' && ev.who !== 'COMET') {
                    const K = rivalOf(ev)
                    if (K) distant.push({ kind: 'bump', fx: rivalVoiceFx(Math.hypot(K.x - P0.x, K.y - P0.y), 0.15) })
                }
                if (ev.e === 'lap' && ev.who === 'COMET') { audioController.playTone(880, 0.1, 'square', 0.12); audioController.playTone(1320, 0.1, 'square', 0.08) }
                // scout round 21 (#11463): the last lap gets its own voice — a
                // rising pair above the lap chime, the callout language's way of
                // saying the race is ending. Laps 1-3 ring only the chime.
                if (ev.e === 'lap' && ev.who === 'COMET' && ev.lap === LAPS - 1) {
                    finalAt = g.tick
                    audioController.playTone(1760, 0.1, 'square', 0.09, 0.14)
                    audioController.playTone(2093, 0.16, 'square', 0.07, 0.26)
                }
                // #8572: a rival crossing the line gets a quieter blip — the
                // race ledger is the field's, not just the player's.
                if (ev.e === 'lap' && ev.who !== 'COMET') {
                    const K = rivalOf(ev)
                    if (K) distant.push({ kind: 'lap', fx: rivalVoiceFx(Math.hypot(K.x - P0.x, K.y - P0.y), 0.12) })
                }
                // #7927: the lesson moment wears its own voice — a falling
                // double-blip the sand itself never makes (the crash already
                // bumps and spins); the law's words ride the panel below.
                if (ev.e === 'zigHint' && ev.who === 'COMET') { audioController.playTone(560, 0.09, 'square', 0.1); audioController.playTone(420, 0.12, 'square', 0.09, 0.1) }
                if (ev.e === 'stuckHint' && ev.who === 'COMET') { audioController.playTone(300, 0.1, 'sawtooth', 0.08); audioController.playTone(220, 0.14, 'sawtooth', 0.07, 0.08) }
                // #11164: the rescue's own voice — a rising two-note, the
                // forcelost fall's mirror: the track hands the kart back.
                if (ev.e === 'sandRescue' && ev.who === 'COMET') { audioController.playSweep(330, 660, 0.35, 'square', 0.12) }
                if (ev.e === 'end') { if (ev.place === 1) audioController.playFanfare(); else audioController.playDeath() }
            }
            // #8572: nearest two rival voices only (the twin's stacking cap,
            // #440 item 5) — a six-wide scrape never becomes a wall of noise.
            distant.sort((a, b) => b.fx.vol - a.fx.vol)
            for (const d of distant.slice(0, 2)) {
                if (d.fx.vol < 0.004) break
                const timbre = d.fx.far ? 'triangle' : 'square'
                if (d.kind === 'boost') audioController.playSweep(d.fx.lo, d.fx.hi, d.fx.dur, timbre, d.fx.vol)
                else if (d.kind === 'link') audioController.playSweep(760 + d.n * 200, 1560 + d.n * 300, 0.1 + d.n * 0.03, timbre, d.fx.vol)
                else if (d.kind === 'bump') audioController.playNoise(0.12, d.fx.vol)
                else audioController.playTone(880, 0.1, timbre, d.fx.vol)
            }
        }
        // #440 item 6 laws, shared with the GP twin: the course-driven beds
        // (drift scrape, sand whoosh, per-course ambience) come from GP's
        // engineSfx.js — same machine, same sound laws; the engine bed below
        // stays HD's own layered design (#471 item 7). Accumulators fire the
        // pops on each law's period; the laws stay pure so cometdrifthdcheck
        // can gate them without a browser or an audio device.
        let scrapeAcc = 0, whooshAcc = 0, ambAcc = 0
        const engine = (live) => {
            if (!live || g.phase !== 'race') { scrapeAcc = 0; whooshAcc = 0; ambAcc = 0; return }
            const P = g.karts[0]
            // #511 item 5: the lights have a sound — a soft pad under the bed
            // tuned by the course palette (dusk warm, noon thin, dawn cool,
            // dry-lake heat shimmer), so the circuits don't all smell of the
            // same canyon air.
            const am = ambienceFor(COURSE.palette)
            ambAcc += 1 / am.period
            if (ambAcc >= 1) { ambAcc -= 1; audioController.playTone(am.freq, (am.period / 60) * 0.9, am.type, am.vol) }
            // tyre-scrape under a held drift — a bright crackle that ages into
            // a rumble as the charge grips back — and the sand bed off-road,
            // far below the scrape floor since sand drinks the top end.
            const sc = driftScrape(P.driftT, P.v)
            if (sc) { scrapeAcc += 1 / sc.period; if (scrapeAcc >= 1) { scrapeAcc -= 1; audioController.playFilteredNoise(sc.dur, sc.vol, sc.freq) } } else scrapeAcc = 0
            const ws = sandWhoosh(P.offroad, P.v)
            if (ws) { whooshAcc += 1 / ws.period; if (whooshAcc >= 1) { whooshAcc -= 1; audioController.playFilteredNoise(ws.dur, ws.vol, ws.freq) } } else whooshAcc = 0
            if (P.v < 0.5) return
            // layered saws on a gear curve: the pitch ladder steps with speed,
            // turbo sits on top of the gear, not in place of it (#471 item 7)
            const gear = Math.min(5, Math.floor(P.v / 1.6))
            const pull = (P.v * 1.6) % 8
            const base = (44 + gear * 13 + pull * 2.6 + (P.boostT > 0 ? 30 + P.boostTier * 42 : 0)) * engineRegister(COURSE.palette)
            const period = Math.max(2, 14 - Math.round(P.v))
            if (g.tick % period === 0) {
                audioController.playTone(base, 0.03, 'sawtooth', 0.022)
                audioController.playTone(base * 1.504, 0.026, 'sawtooth', 0.012)
            }
            // #1001: the bed drives harder with the pack — a hair faster down the
            // straights, a notch quicker still on turbo (the SSX/Out Run lift seam).
            audioController.setMusicStep(0.12 * (P.boostT > 0 ? 0.86 : 1) * (1 - Math.min(0.12, Math.max(0, P.v - 6) * 0.02)))
        }
        // #675: the crowd swells as the player nears the grandstands and dies on
        // the backstretch — a lowpassed murmur bed (bursts longer than their
        // period), gated by the pure law in audio.js. The engine is untouched.
        const crowd = (live) => {
            if (!live || g.phase !== 'race' || !propsPlan) return
            const P = g.karts[0]
            const gain = crowdSwellGain(nearestStandPx(propsPlan, P.x, P.y))
            if (gain <= 0.02) return
            if (g.tick % CROWD_PERIOD !== 0) return
            if (import.meta.env.DEV) {
                const log = (window.__cometHDLog ||= [])
                log.push({ e: 'crowd', g: +gain.toFixed(3), t: g.tick })
                if (log.length > 2000) log.splice(0, log.length - 2000)
            }
            const wob = 0.85 + jit(g.tick * 1.3) * 0.3
            audioController.playFilteredNoise(CROWD_BURST, CROWD_GAIN * gain * wob, CROWD_FREQ)
        }

        // ---- particles: world-space, spawned from live sim state ----------
        const wheelWorld = (k, side, back) => {
            const fx0 = Math.cos(k.a); const fz0 = Math.sin(k.a)
            const pxu = -Math.sin(k.a) * side; const pyu = Math.cos(k.a) * side
            return {
                x: k.x * S - fx0 * back + pxu * 0.36,
                z: k.y * S - fz0 * back + pyu * 0.36,
                fx: fx0, fz: fz0,
            }
        }
        const spawnTick = () => {
            const P = g.karts[0]
            const tier = P.charge >= TIERS[2].t ? 2 : P.charge >= TIERS[1].t ? 1 : P.charge >= TIERS[0].t ? 0 : -1
            if (P.driftT > 0 && P.v > 1) {
                const col = tier >= 0 ? parseInt(TIER_COL[tier].slice(1), 16) : SPARK_NOCOL
                for (const side of [-1, 1]) {
                    const w = wheelWorld(P, side, 0.5)
                    sparks.spawn(w.x, liftAt(P) + 0.12, w.z, -w.fx * 0.05 + (jit(g.tick + side) - 0.5) * 0.02, 0.02 + jit(g.tick * 1.7 + side) * 0.02, -w.fx * 0.05 + (jit(g.tick * 2.3 + side) - 0.5) * 0.02, 14, col)
                    dust.spawn(w.x, liftAt(P) + 0.16, w.z, -w.fx * 0.015, 0.008, -w.fz * 0.015, 24, 0xb08058)
                    // gold tier paints camera-aligned streaks, not tripled
                    // dots (#471 item 6, re-cut as quads for #478 item 4)
                    if (tier === 2) {
                        streaks.spawn(w.x - w.fx * 0.35, liftAt(P) + 0.13, w.z - w.fz * 0.35, -w.fx * 0.05, 0.018, -w.fz * 0.05, 11, col, 0.34)
                        streaks.spawn(w.x - w.fx * 0.8, liftAt(P) + 0.12, w.z - w.fz * 0.8, -w.fx * 0.055, 0.012, -w.fz * 0.055, 8, col, 0.24)
                    }
                }
            } else if (P.spinT > 0) {
                for (let i = 0; i < 3; i++) {
                    const w = wheelWorld(P, i % 2 ? 1 : -1, 0.2)
                    dust.spawn(w.x, liftAt(P) + 0.18, w.z, (jit(g.tick * 3.1 + i) - 0.5) * 0.03, 0.012, (jit(g.tick * 2.1 + i) - 0.5) * 0.03, 20, 0xb08058)
                }
            }
            if (P.offroad && P.v > 2 && (g.tick & 1) === 0) {
                const w = wheelWorld(P, 1, 0.4)
                dust.spawn(w.x, liftAt(P) + 0.14, w.z, 0, 0.006, 0, 18, 0xb08058)
            }
            // #530 item 2: crest-lip dust — flying over a brow kicks a short
            // plume off the lip, so the break the #757 FOV dip implies is
            // visible in the world, not just the lens. Intensity comes from the
            // pure crestDust law (track.js), pinned by cometdrifthdcheck.
            const crestPlume = crestDust((TRACK.pts[P.hint] && TRACK.pts[P.hint].crest) || 0, P.v)
            if (crestPlume > 0.01) {
                const n = Math.round(2 + crestPlume * 5)
                for (let i = 0; i < n; i++) {
                    const w = wheelWorld(P, i % 2 ? 1 : -1, 0.6)
                    dust.spawn(w.x, liftAt(P) + 0.1, w.z,
                        -w.fx * (0.02 + crestPlume * 0.02) + (jit(g.tick * 5.1 + i) - 0.5) * 0.02,
                        0.01 + crestPlume * 0.02,
                        -w.fz * (0.02 + crestPlume * 0.02) + (jit(g.tick * 4.3 + i) - 0.5) * 0.02,
                        Math.round(18 + crestPlume * 10), 0xb08058)
                }
            }
            // the pack drifts too: rivals earn their sparks at half rate,
            // and boost leaves a smoke trail (#471 item 6)
            for (let i = 1; i < g.karts.length; i++) {
                const k = g.karts[i]
                if ((g.tick & 1) !== 0) continue
                const side = (i % 2) * 2 - 1
                if (k.driftT > 0 && k.v > 1) {
                    const kt = k.charge >= TIERS[2].t ? 2 : k.charge >= TIERS[1].t ? 1 : k.charge >= TIERS[0].t ? 0 : -1
                    const w = wheelWorld(k, side, 0.5)
                    sparks.spawn(w.x, liftAt(k) + 0.12, w.z, -w.fx * 0.04, 0.015, -w.fz * 0.04, 12, kt >= 0 ? parseInt(TIER_COL[kt].slice(1), 16) : SPARK_NOCOL)
                }
                if (k.boostT > 0 && k.v > 2) {
                    const wb = wheelWorld(k, side, 0.9)
                    dust.spawn(wb.x, liftAt(k) + 0.3, wb.z, 0, 0.012, 0, 22, 0x8a7a82)
                    // short afterburner trails off both exhaust tips (#478 item 4)
                    for (const es of [-1, 1]) {
                        const we = wheelWorld(k, es, 0.75)
                        streaks.spawn(we.x, liftAt(k) + 0.3, we.z, -we.fx * 0.085, 0.004, -we.fz * 0.085, 7, k.boostTier >= 2 ? 0xffcf50 : 0xff8a30, 0.22)
                    }
                }
            }
            sparks.step(-0.0016, liftAt(P) - 0.05, camera)
            dust.step(-0.0004, liftAt(P) - 0.12, camera)
            streaks.step(-0.001, liftAt(P) - 0.02, camera)
            twinkleStars(g.tick, camera)
        }

        // The stamp plume: a fresh rut kicks displaced sand off the plowing
        // kart's rear wheels. plumePuffs (the pure law) decides the count; this
        // maps it onto the drift dust pool so the ploughing reads in the world,
        // not just in the ribbon geometry. The player plows full, rivals half.
        const plowDust = (rep) => {
            if (!rep.karts.length) return
            const perWheel = Math.floor(STAMP_PLUME.perKart / 2)
            for (const k of rep.karts) {
                if (k !== g.karts[0] && (g.tick & 1) !== 0) continue
                for (const side of [-1, 1]) {
                    const w = wheelWorld(k, side, 0.4)
                    for (let i = 0; i < perWheel; i++) {
                        dust.spawn(w.x, liftAt(k) + 0.12, w.z,
                            -w.fx * 0.02 + (jit(g.tick * 2.7 + k.idx + side + i) - 0.5) * 0.02,
                            0.014 + i * 0.005,
                            -w.fz * 0.02 + (jit(g.tick * 1.9 + k.idx - side + i) - 0.5) * 0.02,
                            STAMP_PLUME.ttl, STAMP_PLUME.col)
                        stampDustPuffs++
                    }
                }
            }
        }

        // ---- mesh sync: drawn state is the sim state, every frame ---------
        // #518: karts sit on the height profile. Height and pitch are smoothed
        // per kart (the profile is sampled at the nearest centerline point, so
        // the raw value steps as points pass under the wheels). Pitch rides
        // local X after yaw (YXZ), so cresting lifts the nose the way the
        // road actually tilts.
        // #530: the same smoothing carries the banked roll — the surface under
        // the kart rises with its lateral offset (roadRollYAt) and the mesh
        // rolls to match the surface tilt (rotation.z), outside edge up.
        const liftAt = (k) => (k.hSm || 0) + (k.rSm || 0)
        const syncMeshes = () => {
            for (let i = 0; i < g.karts.length; i++) {
                const k = g.karts[i]
                const { m, shadow, spinMats, ghost, ghostMats } = kartMeshes[i]
                const hT = elevAt(k.idx); const pT = Math.atan(k.grade || 0)
                const rT = seatRollYAt(k.idx, k.lat || 0); const bT = seatBankAt(k.idx, k.lat || 0)
                k.hSm = k.hSm === undefined ? hT : k.hSm + (hT - k.hSm) * 0.4
                k.rSm = k.rSm === undefined ? rT : k.rSm + (rT - k.rSm) * 0.4
                k.rollSm = k.rollSm === undefined ? bT : k.rollSm + (bT - k.rollSm) * 0.3
                k.pitchSm = k.pitchSm === undefined ? pT : k.pitchSm + (pT - k.pitchSm) * 0.3
                const h = k.hSm + k.rSm
                m.position.set(k.x * S, h, k.y * S)
                m.rotation.order = 'YXZ'
                m.rotation.set(-k.pitchSm, kartYaw(k.a), (k.driftT > 0 ? (k.steerVis || 1) * 0.14 : 0) + (k.rollSm || 0))
                const rough = k.offroad && k.v > 1
                const bob = rough ? (jit(g.tick * 7.7 + i) - 0.5) * 0.05 : 0
                m.position.y = h + bob
                // #478 item 3: suspension carries LOAD at crest/landing moments,
                // not just offroad — the slope dropping away under a fast kart
                // compresses the spring, which then rebounds and settles.
                const imp = landingSquash(k.gPrev === undefined ? k.grade : k.gPrev, k.grade || 0, k.v)
                k.gPrev = k.grade || 0
                k.sq = ((k.sq || 0) + imp * 0.18) * 0.78
                if (k.sq < 1e-4) k.sq = 0
                const squash = Math.min(0.18, k.sq)
                m.scale.y = Math.max(0.8, (rough ? 0.93 + jit(g.tick * 11.3 + i) * 0.08 : 1) - squash)
                m.scale.x = m.scale.z = 1 + squash * 0.6
                shadow.position.set(k.x * S, h + 0.052, k.y * S)
                shadow.rotation.y = kartYaw(k.a)
                // #995: sun-fixed stretch — the halo holds the dusk-sun line in
                // world space, stretches along it, and dims as elevation lifts
                // the kart off its own shadow.
                const ss = sunShadow(h)
                const haloN = shadow.userData.halo
                const coreN = shadow.userData.core
                haloN.rotation.y = ss.az - kartYaw(k.a)
                haloN.scale.set(1, 1, ss.stretch)
                haloN.material.opacity = ss.halo
                coreN.material.opacity = ss.core
                // #1002: the asphalt ghost rides the kart's pose, stretches
                // along the nose with speed, and fades linearly out of range.
                const gdist = Math.hypot(k.x * S - camera.position.x, k.y * S - camera.position.z)
                ghost.visible = gdist < GHOST.range
                if (ghost.visible) {
                    ghost.position.set(k.x * S, h + GHOST.y, k.y * S)
                    ghost.rotation.set(m.rotation.x, m.rotation.y, m.rotation.z)
                    ghost.scale.set(1, GHOST.flatten, 1 + Math.min(GHOST.stretchMax, (k.v || 0) * GHOST.stretchK))
                    const gop = GHOST.base * (1 - gdist / GHOST.range)
                    for (const gm of ghostMats) gm.opacity = gop
                }
                // wheel rig (#477): steer the front pivots about vertical, roll all
                // four about their axle. baseQuat keeps the model's baked right-side
                // flip; steer/roll signs undo it so both sides turn/spin alike.
                k.rollA = (k.rollA || 0) + k.v * 0.6
                const steerV = (k.steerVis || 0) * STEER_MAX
                for (const wd of m.userData.wheelDefs) {
                    wd.node.quaternion.copy(wd.baseQuat)
                    if (wd.front) wd.node.rotateOnAxis(UP, steerV * wd.steerSign)
                    for (const mesh of wd.meshes) mesh.rotation.x = k.rollA * wd.rollSign
                }
                // #478 item 3: spokes sharpen at a standstill, dissolve into the
                // ghost streak at top speed (single uniform pair per kart).
                if (spinMats) {
                    const bl = spinBlurAt(k.v)
                    spinMats.sharp.opacity = 1 - bl * 0.75
                    spinMats.ghost.opacity = bl * 0.8
                }
                const braking = (k.pv !== undefined && k.v < k.pv - 0.08) ||
                    (i === 0 && (keys.KeyS || keys.ArrowDown))
                k.pv = k.v
                if (m.userData.brakeMat) m.userData.brakeMat.emissiveIntensity = braking && k.spinT === 0 ? BRAKE_ON : BRAKE_IDLE
            }
            const P = g.karts[0]
            for (const f of flames) f.visible = P.boostT > 0
            if (P.boostT > 0) {
                const flick = 0.7 + jit(g.tick * 2.9) * 0.6
                const len = (0.45 + P.boostTier * 0.3) * flick
                for (const f of flames) {
                    // #10406: len rides the cone's own axis (local Y) — the tier
                    // stretches the flame backward, thickness stays 0.085.
                    f.scale.set(1, len, 1)
                    f.material.color.setHex(P.boostTier >= 2 ? 0xffd860 : P.boostTier === 1 ? 0xc090ff : 0x60c0ff)
                    f.material.opacity = 0.4 + jit(g.tick) * 0.2
                }
            }
        }

        const updateCamera = () => {
            const P = g.karts[0]
            const want = P.a
            let da = want - camA
            while (da > Math.PI) da -= Math.PI * 2
            while (da < -Math.PI) da += Math.PI * 2
            camA += da * (P.driftT > 0 ? 0.062 : 0.13)
            // #530 item 2: the road's crest/dip ride the camera too. Over a brow
            // the ground drops away — punch the FOV wider and let the nose fall so
            // the far side reveals itself a beat late (the crest-lip FOV dip). In a
            // dip the view narrows and the eye sinks, so walls loom and the band
            // darkens. crestK/dipK are eased so the punch is a swell, not a snap.
            const cAt = (TRACK.pts[P.hint] && TRACK.pts[P.hint].crest) || 0
            const dAt = (TRACK.pts[P.hint] && TRACK.pts[P.hint].dip) || 0
            crestK += (cAt - crestK) * 0.12
            dipK += (dAt - dipK) * 0.12
            const fovTarget = (P.boostT > 0 ? 7 + P.boostTier * 5.5 : 0) + crestK * 6 - dipK * 3
            fovK += (fovTarget - fovK) * 0.08
            // #542: a closer, lower eye with a longer look down the road — the
            // old rig floated 2.75u over the nose and the widened courses made
            // the scenery read as a ceiling. The lift law now also clears
            // crests: heights tripled with the world, so hills ahead can hide
            // the racing line until the eye climbs over them.
            const back = 4.55 + fovK * 0.05
            const fx0 = Math.cos(camA); const fz0 = Math.sin(camA)
            const hx = P.x * S; const hz = P.y * S
            const hp = liftAt(P)
            const baseUp = 2.45 + fovK * 0.02 - dipK * 0.35
            const behind = surfaceAt((hx - fx0 * back) / S, (hz - fz0 * back) / S, P.hint)
            const needWall = behind.surf === 'sand' || behind.surf === 'wall'
                ? Math.max(0, wallTopYAt(behind.i) + 0.45 - (hp + baseUp)) : 0
            // The pin-escape crane: when BOTH the kart and the trail column
            // are past the sim's wall clamp (the run-off escape pin — scout
            // repro, straight into Gulch's first sweeper: kart lat 220, eye
            // lat 227), the eye rides over the wall tops between camera and
            // kart (+1.4u, the sightline to the kart clears the far top) so
            // the frame keeps kart and road instead of ground-at-feet and a
            // wall ridge. The certified line and every shipped seat pose
            // (the #8285 cull seat, the #8542 spin pin) keep the kart at or
            // under the clamp, so the term is the identity there.
            const nCamC = TRACK.nearest((hx - fx0 * back) / S, (hz - fz0 * back) / S, P.hint)
            let needCrane = 0
            if (Math.abs(P.lat) > clampPx + 2 && Math.abs(nCamC.lat) > clampPx + 2) {
                let top = wallTopYAt(nCamC.i)
                for (let w = 2; w <= 26; w += 2) top = Math.max(top, wallTopYAt((nCamC.i + w + TRACK.N) % TRACK.N))
                needCrane = Math.max(0, top + 1.4 - (hp + baseUp))
            }
            let crest = hp
            for (let w = 4; w <= 32; w += 4) crest = Math.max(crest, TRACK.pts[(P.hint + w + TRACK.N) % TRACK.N].h * S)
            const needCrest = Math.max(0, crest + 0.6 - (hp + baseUp))
            camLift += (Math.max(needWall, needCrest, needCrane) - camLift) * 0.18
            camera.position.set(hx - fx0 * back, hp + baseUp + camLift, hz - fz0 * back)
            // #8542: the camera's wall-band law. A spin against the wall swings
            // the trail camera ~100px outside the terrain ring — the eye ends up
            // beyond the strata and the frame keeps neither kart nor road for
            // ~1-2 s (scout repro: pin to wall, forceSpin, burst shots). The
            // clamp keeps the eye inside a 20px skirt of wallLatAt: clamp only
            // the lateral component (the along-track offset is preserved, so
            // normal driving — |lat| never nears the band — is untouched) and
            // rebuild the camera on the track normal. The skirt is 20, not 0:
            // riding just outside the band is legitimate and shipped — the
            // #8285 run-off escape and its cull gate's seat (12.7px out, eye
            // lifted over the wall top) both live there — while the spin swing
            // is the order of magnitude that puts the ring's back panel in the
            // frame. Measured: the seat reads 12.7px out (untouched at 20), the
            // spin 103.8px out (clamped to the skirt).
            const cxT = (hx - fx0 * back) / S
            const czT = (hz - fz0 * back) / S
            const nCam = TRACK.nearest(cxT, czT, P.hint)
            const camCap = wallLatAt(nCam.i, nCam.lat >= 0 ? 1 : -1) + 20
            if (Math.abs(nCam.lat) > camCap) {
                const p = TRACK.pts[nCam.i]
                const ca = Math.cos(p.a); const sa = Math.sin(p.a)
                const along = (cxT - p.x) * ca + (czT - p.y) * sa
                const lat = Math.sign(nCam.lat) * camCap
                camera.position.x = (p.x - sa * lat + ca * along) * S
                camera.position.z = (p.y + ca * lat + sa * along) * S
            }
            tmpF.set(fx0, 0, fz0)
            tmpR.crossVectors(tmpF, UP).normalize()
            if (shake > 0.05) {
                // #12885: hold the peak this tick applied — every shake source
                // (spin 16, bump 7, rival tier/link) passes through here on
                // the tick it fires, before the decay below.
                if (shake > shakePeak) shakePeak = shake
                const s = shake * 0.55
                // #9866: the aspect-scaled shake — the lateral jitter spends
                // the seat's own budget in a narrow slit (measured: shake 13.8
                // read |x| 1.72 at 390x844, out of frame); wide aspects are
                // the identity (seatScale = 1 by arithmetic). The vertical
                // term stays shipped — the vfov is pinned, so the crash dip
                // is aspect-invariant crash feel, not a seat law.
                const sLat = s * seatScale(s / 2, RUNOFF_SEAT, camera.aspect)
                camera.position.addScaledVector(tmpR, ((jit(g.tick * 1.3) - 0.5) * sLat))
                camera.position.y += (jit(g.tick * 2.7) - 0.5) * s * 0.7
                shake *= 0.86
                if (shake < 0.05) shake = 0
            }
            // #12953: the wall-band peak-hold — grade the eye against the SAME
            // track vertex the clamp associated with it this tick (nCam.i), in
            // the same normal frame nearest() measures lat in. The clamp's
            // rebuild lands the eye at exactly camCap on this vertex's normal
            // when it fires, so a clamped frame reads exactly 20 and the held
            // peak is pace-invariant: no second re-projection, no neighbour
            // vertex, no band step (the #12953 flake). Placement is after the
            // shake block on purpose — the witness is the FINAL eye position,
            // the same quantity the browser gate used to sample per frame.
            // Outside the clamped branch on purpose too: --mutate-cwall kills
            // the rebuild, and this hold must still see the raw orbit (~104px).
            {
                const wSide = nCam.lat >= 0 ? 1 : -1
                const wP = TRACK.pts[nCam.i]
                const wLat = (camera.position.x / S - wP.x) * -Math.sin(wP.a) + (camera.position.z / S - wP.y) * Math.cos(wP.a)
                const wOut = Math.abs(wLat) - wallLatAt(nCam.i, wSide)
                if (wOut > wallPeak) wallPeak = wOut
            }
            // #8285: the near-camera law — a trackside prop whose footprint
            // circle contains the chase camera plus the margin is hidden this
            // tick, so an escape into the run-off keeps the road in frame
            // instead of filling it with the structure's back panel. The look
            // everywhere else is untouched (the line never comes close).
            if (propsGroup) {
                const cx = camera.position.x / S
                const cz = camera.position.z / S
                // #8285 extension: past the sim's wall clamp the eye is in the
                // run-off (escape / spin pin), where the thin line-side family
                // is the point-blank slab, not scenery beside the line — cull
                // any footprint containing the eye there; on the line band is
                // false and the no-pop law is byte-identical.
                const nCull = TRACK.nearest(cx, cz, g.karts[0].hint)
                const band = Math.abs(nCull.lat) > clampPx + 2
                for (const ch of propsGroup.children) {
                    const c = ch.userData.cull
                    if (c) ch.visible = !camCullHit(cx, cz, c, band)
                }
                // #10279: the landmark gate — band-only (landmarkCullHit). On
                // the line the gantry is the start structure and stays; past
                // the clamp the run-off eye culls it instead of riding against
                // its steel.
                // their footprint culls the point-blank face at ANY lat, while
                // a clean approach passes 210px between them untouched.
                if (landmarkGroup && landmarkGroup.userData.cull) {
                    landmarkGroup.visible = !landmarkCullHit(cx, cz, landmarkGroup.userData.cull, band)
                }
                for (const t of landmarkTowers) t.visible = !camCullHit(cx, cz, t.userData.cull, true)
                // #10447: the trackside families — the named SCENERY items and
                // tire bars ride trackGroup, outside the props loop above; they
                // carry footprint records now, and the skirt is the same
                // band-only landmark law: on the line byte-identical, past the
                // clamp the eye culls the slab it rides against.
                for (const t of trackCullables) t.visible = !landmarkCullHit(cx, cz, t.userData.cull, band)
            }
            // #10580 scout round 14: the sightline law — the sentence #8285
            // says for a prop the eye rides against and #10279 says for a
            // gantry tower's face, for the slab class that has no footprint
            // circle: a Gulch arch leg or span standing between the eye and
            // the kart (or the eye sitting inside one) culls this tick, so a
            // stall in the run-off by the line keeps kart and road in frame
            // instead of one slab of rock. On the line the eye-to-kart segment
            // passes under the span and wide of the legs — the look is
            // byte-identical there, the seat is not.
            // #10580: gated off the run-off band — on-course the eye-to-kart
            // segment never crosses the wall/plateau or the arch legs (it runs
            // over the road, under the span), so the look is byte-identical
            // there; only a kart stalled in the run-off gets its occluders
            // culled. The occluders are the runoff terrain (README #8542: nothing
            // culls them) plus, on the Gulch, the arch slab class.
            // #10604: the gate reads the EYE's column too — the escape half. A
            // kart that runs off and drives back lets its own lat fall under the
            // clamp while the trail camera is still pinned against the run-off
            // slab (measured on the sandbank: escape samples with the eye at the
            // wall skirt, the frame one slab of rock at 60 km/h). The law stays
            // on while EITHER column is past the band; on the line both are, so
            // the look there is byte-identical.
            const eyeLat = Math.abs(nCam.lat) > camCap ? camCap : Math.abs(nCam.lat)
            const offSight = Math.abs(P.lat) > clampPx || eyeLat > clampPx
            // #10604: record the gate's own verdicts for the sightDiag hook —
            // both lat columns and whether the law ran at all this frame.
            sightFacts.on = false
            sightFacts.offSight = offSight
            sightFacts.eyeLat = eyeLat
            sightFacts.kartLat = Math.abs(P.lat)
            if (landmarkSight.length && offSight) {
                const kx = P.x * S; const ky = hp + 0.6; const kz = P.y * S
                sightDir.set(kx - camera.position.x, ky - camera.position.y, kz - camera.position.z)
                const kartDist = sightDir.length()
                if (kartDist > 0.9) {
                    sightFacts.on = true
                    sightDir.divideScalar(kartDist)
                    sightRc.set(camera.position, sightDir)
                    sightRc.far = kartDist - 0.9
                    for (const m of landmarkSight) {
                        // terrain skips the bbox-inside test (its bbox is the
                        // whole runoff); a small slab the eye sits inside culls.
                        const inside = !m.userData.sightTerrain && m.userData.sightBox.containsPoint(camera.position)
                        const seg = sightRc.intersectObject(m, false).length > 0
                        // #10604: the fan half. A mesh the kart RIDES never
                        // culls by the fan: the eye looks down past the surface
                        // the kart stands on and popping it would float the kart
                        // over a hole. A slab the eye looks through while the
                        // kart hangs beside or below it culls, so the frame
                        // keeps kart and road instead of half a cliff.
                        // #13431: "rides" is now SURFACE CONTACT, not a bbox
                        // band. The band compared the kart column against the
                        // mesh's axis-aligned world bbox — a curved wall or
                        // plateau ribbon's bbox spans most of the world, so
                        // every terrain mesh read rides:true everywhere and the
                        // fan half was dead for exactly the slab class it exists
                        // for (scout round 34's census: the pin pose culled
                        // nothing, seg:false fan:false on all four). A terrain
                        // mesh rides iff a ray cast down the kart's own column
                        // hits it — the surface the wheels actually stand on.
                        // Props keep the band test; their bboxes are tight.
                        let rides
                        if (m.userData.sightTerrain) {
                            rideOrg.set(kx, ky + 0.6, kz)
                            rideRc.set(rideOrg, RIDE_DOWN)
                            rides = rideRc.intersectObject(m, false).length > 0
                        } else {
                            const b = m.userData.sightBox
                            rides = !!b && kx >= b.min.x && kx <= b.max.x && kz >= b.min.z && kz <= b.max.z
                                && ky >= b.min.y - 1.5 && ky <= b.max.y + 1.5
                        }
                        let hit = seg
                        if (!hit && !rides) {
                            // #13431: the fan was one ray, not five — the old
                            // code primed fanRc for all FAN_NDC points in a loop
                            // BEFORE the mesh loop, so this inner loop re-tested
                            // the last point five times and the other four NDC
                            // directions never cast (dead since #10604, hidden
                            // there because the bbox-rides bug disabled the fan
                            // for terrain anyway). Set each ray where it is cast.
                            for (let i = 0; i < FAN_NDC.length && !hit; i++) {
                                fanRc.setFromCamera(FAN_NDC[i], camera)
                                hit = fanRc.intersectObject(m, false).length > 0
                            }
                        }
                        // #10604: which half decided this slab — the fan half
                        // only decides when the segment missed and the kart
                        // does not ride the mesh. The gate reads these facts,
                        // not visibility alone (escape names the seg-culled
                        // slab; stall names the rides guard).
                        m.userData.sightF = { seg, fan: !seg && !rides && hit, inside, rides }
                        m.visible = !inside && !hit
                    }
                } else {
                    for (const m of landmarkSight) { m.visible = true; m.userData.sightF = null }
                }
            } else {
                for (const m of landmarkSight) { m.visible = true; m.userData.sightF = null }
            }
            camera.up.set(0, 1, 0)
            // #9866: the clamp-displacement aim blend — the wall-band clamp's
            // reconstruction (which keeps the along-track offset) can land the
            // eye off the kart's column mid-spin-swing, and the axis aim misses
            // the kart entirely (measured: |x| 3.84 at 390x844). The blend
            // pulls the look-at toward the kart by the least fraction that
            // brings the horizontal miss under the seat's own angle — wide
            // aspects absorb it (identity by arithmetic: their seat angle is
            // wider than any miss the slit shows them). Horizontal only: the
            // vfov is pinned, so the vertical axis law is shipped, invariant.
            let lookX = hx + fx0 * 11
            let lookY = hp + 0.95 + camLift * 0.5
            let lookZ = hz + fz0 * 11
            // Round-9 scout (#10236): the lifted eye's sink law. When the eye
            // rides above the wall top (camLift engaged) and the kart is off
            // the line band — the berm / wall-ride seat — the shipped
            // look-ahead pitches the kart to the frame's bottom edge (measured
            // NDC y -0.86 mid-grind, and fully out of frame at 2.5 s of it:
            // scout frames 08-wall / 21-wall-1). Blend the look height down
            // toward the kart's own column by the lift's fraction so the
            // lifted eye looks down AT the kart instead of over it. Spin is
            // excluded (the #8542/#9866 spin seat is shipped law); on the line
            // camLift sits at zero and the term is the identity. The crest
            // law and the phone-frame hole stay untouched (#8624 waits on
            // Jon's real-device pass for those).
            if (camLift > 0.3 && P.spinT === 0 && (P.offroad || Math.abs(P.lat) > clampPx)) {
                const f = Math.min(1, camLift / 2)
                lookY += (hp + 0.55 - lookY) * f
                // #10236 extension: the look height alone is not enough — the
                // 11u look-ahead is what keeps the lifted eye aimed PAST the
                // kart even with lookY blended down (measured: worst NDC y
                // -0.87 with the height term alone vs -0.98 with the block
                // dead). Pull the look point toward the kart's own column by
                // the same fraction, keeping a 15% stub of the ahead vector so
                // the slide seat still shows a hint of the road it is crawling
                // along. The #9866 horizontal blend downstream sees an axis
                // already on the kart (cosT ~ 1) and stays the identity.
                const ahead = 11 * (1 - f * 0.85)
                lookX = hx + fx0 * ahead
                lookZ = hz + fz0 * ahead
            }
            const eyeX = camera.position.x; const eyeZ = camera.position.z
            const kx = hx - eyeX; const kz = hz - eyeZ       // the kart's column, horizontal
            const ax = lookX - eyeX; const az = lookZ - eyeZ // the axis, horizontal
            const km = Math.hypot(kx, kz); const am = Math.hypot(ax, az)
            if (km > 0.001 && am > 0.001) {
                const cosT = Math.min(1, Math.max(-1, (kx * ax + kz * az) / (km * am)))
                const f = blendForAngle(Math.acos(cosT), RUNOFF_SEAT, camera.aspect)
                if (f > 0) {
                    // unit-direction blend: the axis length stays the shipped
                    // one, only its horizontal direction turns toward the kart
                    const ux = ax / am; const uz = az / am
                    const vx = kx / km; const vz = kz / km
                    const bx = (1 - f) * ux + f * vx
                    const bz = (1 - f) * uz + f * vz
                    const bm = Math.hypot(bx, bz)
                    if (bm > 1e-6) { lookX = eyeX + (bx / bm) * am; lookZ = eyeZ + (bz / bm) * am }
                }
            }
            camera.lookAt(lookX, lookY, lookZ)
            camera.fov = 64 + fovK
            camera.updateProjectionMatrix()
        }

        // ---- HUD overlay: modern glass cluster in the sky band ------------
        const hs = () => hudScale(cssW, cssH)
        // #8535: the chain pops' seat — the sky band under the HUD row stack
        // (course name 39u, BEST 48u, zig 50u): open sky above the horizon,
        // the twin's own off-the-row law for its LINK pops. One geometry
        // law: drawHud seats here and readout() answers from here.
        // #9814 scout: the sky seat is the callout law's zero-lesson row —
        // with a lesson band on, the pay rows stack under it (scene.js
        // calloutRows), so a rival chain can never overprint a lesson.
        const skyBase = (active) => Math.round(hudTop(safeTop) + calloutRows(active).player * hs())
        // #9814: the lesson WINDOW (not the blink phase) — rows stay put while
        // a band blinks; the draw site and the readout hook read the same one.
        // #10102: the wrong-way band joins the law on the same window term —
        // k.wrongWay is the sim's lit state (hysteresis built in), never the
        // 8-tick blink phase.
        // #11630: the defend tell's per-frame state — AS DRAWN, the named
        // rival, the sim-window gap it answered, and the lit flag callActive
        // reads (set in drawHud off the sim's OWN 60-460px window).
        let defendDrawn = false
        let defendName = null
        let defendGapPx = -1
        let defendOnNow = false
        // #11630: the defend tell joins the window law on its own lit state
        // (defendOnNow, set in drawHud off the sim's own 60-460px window) —
        // the pay rows clear its bottom by the same 3u law.
        const callActive = () => ({ zig: g.zigHintT > 0, stuck: g.stuckHintT > 0, wrong: g.karts[0].wrongWay, defend: defendOnNow })
        // #7660: HD bottom-anchors the COMET CUP pill. GP's default 0.84H lane
        // runs straight through the attract WATCH button (bottom 22% - 50px,
        // 44px tall, centered); the shared geometry keeps the same size, HD
        // just re-lanes cy to 6px above the bottom edge.
        const hdBade = () => {
            const d = cupBadgeGeom(cssW, cssH, hs())
            return cupBadgeGeom(cssW, cssH, hs(), { hh: d.hh, hw: d.hw, cy: cssH - d.hh - 6 })
        }
        // #7927 (#517 law): the lesson's words are the law's own — the twin
        // teaches 'OFF-ROAD! TAP-TAP THE STEER' after the first sub-tier
        // off-road dump; HD owns the band it rides and the look around it.
        const ZIG_TEXT = 'OFF-ROAD! TAP-TAP THE STEER'
        const STUCK_TEXT = 'STALLED — S / STICK-DOWN BACKS OFF'
        // #10560 scout: the door wording — a touch kart walled onto a plateau
        // cannot back off its way home, and `?` is a keyboard-only door; while
        // it is stalled the band persists and this is what it says.
        const STUCK_TAP_TEXT = 'STALLED — TAP FOR MENU'
        // #10102: the wrong-way band's words — the genre's standing answer,
        // in the cabinet's own voice.
        const WRONG_TEXT = 'WRONG WAY!'
        // #11630: the defend tell's fit template — the longest rival name is
        // five chars, so the estimate law grades the worst case, never over.
        const DEF_TEXT = 'XXXXX DEFENDS THE INSIDE'
        const layoutOf = (u, W, H, top) => {
            const mw = Math.round(62 * u)
            // #7927: the lesson band — the corridor between the left stack
            // (right edge 68u) and the minimap lane (left edge W-64u), under
            // the LAP plate and the LINK callout row (baseline top+44u). The
            // font fits by estimate before the panel may touch a column
            // (attractLayout's name-fit law, Node-safe — no context here).
            const zc0 = 70 * u; const zc1 = W - 66 * u
            const zAvail = Math.max(40, zc1 - zc0)
            let zfs = 9
            const zest = (f) => ZIG_TEXT.length * 0.6 * f * u + 12 * u
            while (zfs > 6 && zest(zfs) > zAvail) zfs -= 0.5
            const zw = Math.min(Math.round(zest(zfs)), Math.round(zAvail))
            const zy = top + Math.round(50 * u); const zh = Math.round(16 * u)
            // #8751: the stall band's own fit — STUCK_TEXT runs longer than
            // ZIG_TEXT, so it shrinks on the same estimate law, never overflows.
            let sfs = 9
            const sest = (f) => STUCK_TEXT.length * 0.6 * f * u + 12 * u
            while (sfs > 6 && sest(sfs) > zAvail) sfs -= 0.5
            const sw = Math.min(Math.round(sest(sfs)), Math.round(zAvail))
            // #10102: the wrong-way band's fit — the same estimate law, one
            // row under the stall band (38u under the zig row: the stall
            // band's bottom is 35u under it, the 3u gap law keeps the rest).
            let wfs = 9
            const west = (f) => WRONG_TEXT.length * 0.6 * f * u + 12 * u
            while (wfs > 6 && west(wfs) > zAvail) wfs -= 0.5
            const ww = Math.min(Math.round(west(wfs)), Math.round(zAvail))
            const wy = zy + Math.round(38 * u)
            // #11630: the defend tell rides one row under the wrong-way band —
            // the same stacking law (a spin can land a wrong-way run AND a
            // defended fight in the same moment), but STEADY rather than
            // blinking: it names a live state, not an alarm. The pay rows clear
            // its bottom through calloutRows' defend term (scene.js).
            let dfs = 9
            const dest = (f) => DEF_TEXT.length * 0.6 * f * u + 12 * u
            while (dfs > 6 && dest(dfs) > zAvail) dfs -= 0.5
            const dw = Math.min(Math.round(dest(dfs)), Math.round(zAvail))
            const dy = zy + Math.round(57 * u)
            return {
                u, W, H, top,
                pos: { x: 2 * u, y: top + 2 * u, w: 40 * u, h: 30 * u },
                speed: { x: 2 * u, y: top + 35 * u, w: 66 * u, h: 30 * u },
                // #10102 gap 2: the live gap readout rides under the
                // speed/ladder column — drawn rect IS contract rect (#7910
                // law); the panel itself is race-gated, the rect never moves.
                gap: { x: 2 * u, y: top + 70 * u, w: 66 * u, h: 26 * u },
                lap: { x: Math.round((W - 92 * u) / 2), y: top + 2 * u, w: Math.round(92 * u), h: Math.round(28 * u) },
                mini: { x: Math.round(W - mw - 2 * u), y: top + PILL_DOCK, w: mw, h: mw },
                // the drawn rect IS the contract rect (#7910 law): the gate's
                // pixel samples ride this geometry, base included — it cannot drift.
                zig: { x: Math.round((zc0 + zc1) / 2 - zw / 2), y: zy, w: zw, h: zh, fs: zfs, base: zy + Math.round(zh / 2 + zfs * u * 0.36) },
                // #8751: the stall band rides one row under the zig band — the
                // two lessons can both land in one race (a drift dump then a
                // pin), so they stack instead of sharing the row.
                stuck: { x: Math.round((zc0 + zc1) / 2 - sw / 2), y: zy + Math.round(19 * u), w: sw, h: zh, fs: sfs, base: zy + Math.round(19 * u) + Math.round(zh / 2 + sfs * u * 0.36) },
                // #10102: the wrong-way band rides one row under the stall
                // band — a spin out can land a drift dump AND a backwards
                // run in the same moment, so the three bands stack.
                wrong: { x: Math.round((zc0 + zc1) / 2 - ww / 2), y: wy, w: ww, h: zh, fs: wfs, base: wy + Math.round(zh / 2 + wfs * u * 0.36) },
                // #11630: the defend tell's drawn rect IS the contract rect
                // (#7910 law) — the gate samples this geometry, base included.
                defend: { x: Math.round((zc0 + zc1) / 2 - dw / 2), y: dy, w: dw, h: zh, fs: dfs, base: dy + Math.round(zh / 2 + dfs * u * 0.36) },
            }
        }
        let hudRects = layoutOf(hs(), cssW, cssH, hudTop(safeTop))
        let zigDrawn = false // #7927: the lesson AS DRAWN this frame — the contract the gates sample
        let stuckDrawn = false // #8751: same contract for the stall band
        let wrongDrawn = false // #10102: same contract for the wrong-way band
        let gapDrawn = false // #10102: same contract for the gap readout
        let goDrawn = false // scout 2026-12-18: GO!/countdown AS DRAWN this frame
        let goOff = false // scout 2026-12-18: an off-race frame that WANTED the callout (latched)
        let goWent = false // scout round 7 (#10184): the window DID open this run — the non-vacuity witness under the lap gate
        let prevDrawn = false // scout 2026-12-20 (#9347): the attract preview seat AS DRAWN this frame
        let prevRect = null // scout 2026-12-20 (#9347): the drawn seat rect (the gates sample it, #7910 law)
        const round = (x, y, w, h, r) => {
            hctx.beginPath()
            hctx.moveTo(x + r, y)
            hctx.arcTo(x + w, y, x + w, y + h, r)
            hctx.arcTo(x + w, y + h, x, y + h, r)
            hctx.arcTo(x, y + h, x, y, r)
            hctx.arcTo(x, y, x + w, y, r)
            hctx.closePath()
        }
        const panel = (x, y, w, h, stroke) => {
            round(x, y, w, h, 6 * hs())
            hctx.fillStyle = 'rgba(10,16,26,0.62)'
            hctx.fill()
            // #7914 item 1: optional stroke override (the lap plate tints while
            // the driver is ahead of best pace); every other panel keeps the
            // stock cyan.
            hctx.strokeStyle = stroke || 'rgba(80,200,230,0.4)'
            hctx.lineWidth = 1
            hctx.stroke()
        }
        const fu = (sz) => `bold ${Math.max(1, Math.round(sz * hs()))}px monospace`

        // #502 item 5: the normaliser is REBUILT when the selector swaps the
        // course — the circuits' bounding boxes differ by nearly 2x, and a
        // frozen Gulch box clipped Sandbank/Corkscomb off the minimap. Cached
        // by TRACK.id, rebuilt on the fly (course switches are rare).
        const makeMapNorm = () => {
            let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity
            for (const p of T.pts) {
                minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x)
                minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y)
            }
            const padF = 0.08
            const sx = (1 - padF * 2) / (maxX - minX)
            const sy = (1 - padF * 2) / (maxY - minY)
            const sc = Math.min(sx, sy)
            return (x, y) => [padF + (x - minX) * sc + ((1 - padF * 2) - (maxX - minX) * sc) / 2, padF + (y - minY) * sc + ((1 - padF * 2) - (maxY - minY) * sc) / 2]
        }
        let mapId = T.id
        let MAP = makeMapNorm()
        const mapNow = () => {
            if (mapId !== T.id) { mapId = T.id; MAP = makeMapNorm() }
            return MAP
        }

        const tierReached = (charge) => {
            let t = -1
            for (let i = 0; i < TIERS.length; i++) if (charge >= TIERS[i].t) t = i
            return t
        }

        // #10187: the LAP plate AS DRAWN — the one source for drawHud and the
        // test hook's `plate()` (#7910 law: what draws is what the check proves).
        // The clock is the race's own law: the running difference from lapStart
        // while the lap is live, and — the instant the player crosses the flag —
        // the last banked lap (the sim pushes lapTimes at the crossing and sets
        // finished, sim.js:786-794). The contract's tick keeps advancing after
        // g.end (the sim needs its clock for hint timers and decay), so a
        // running difference on the end screen reads the race clock that just
        // finished as still running — behind the frozen results, on the one
        // screen the player reads longest.
        const plateOf = () => {
            const P = g.karts[0]
            const clock = P.finished && P.lapTimes.length ? P.lapTimes[P.lapTimes.length - 1] : Math.max(0, g.tick - P.lapStart)
            return { lap: `${Math.min(P.lap + 1, LAPS)}/${LAPS}`, clock: fmtTime(clock) }
        }

        const drawHud = () => {
            const P = g.karts[0]
            const u = hs()
            const W = cssW; const H = cssH
            // the app's #437 corner chrome floats over full-bleed canvases;
            // drop the instrument row below it (and below the notch inset the
            // chrome itself rides) so nothing writes over nothing
            const TOP = hudTop(safeTop)
            hudRects = layoutOf(u, W, H, TOP)
            // #11480: the WATCH toast's seat rides the contract rect. The
            // shared toast's default dock (8rem — the #1653 8px gap over the
            // WATCH pill) is exactly where this game's course-name row (39u)
            // and BEST row (48u) live, so the emerald band covered the
            // circuit's name for its whole hold on every watch seat (scout
            // round 21: desktop 1280x720, phone 390x844 + 844x390). The seat
            // continues the #7910 right-column dock chain — pill (76..120),
            // minimap (top+PILL_DOCK .. +62u), toast — under the same 8px gap
            // law (#1653): below the minimap's own bottom, right-aligned to
            // the minimap's inset, over bare scene on every viewport. The
            // center column (lesson bands, LINK callouts) keeps its blind
            // spot; the seat reads the SAME rect the gates measure, so it
            // cannot drift (#7910). Published only on change.
            const seatTop = hudRects.mini.y + hudRects.mini.h + 8
            const seatRight = Math.round(W - hudRects.mini.x - hudRects.mini.w)
            if (!toastSeatRef.current || toastSeatRef.current.top !== seatTop || toastSeatRef.current.right !== seatRight) {
                toastSeatRef.current = { top: seatTop, right: seatRight }
                setToastSeat(toastSeatRef.current)
            }
            hctx.clearRect(0, 0, W, H)
            // #8047: the title rides a clean demo race — the GP twin's law
            // (`if (st.screen !== 'attract') drawHud()`): no POS / speed / LAP /
            // minimap panels over the attract, where the demo's own state (0 KM/H
            // through its countdown, a ticking LAP clock, POS 7th) read as a
            // stale/broken race HUD around the menu. The layout and the wipe still
            // run every frame: hudRects IS the contract rect (#7910 — one geometry,
            // it cannot drift, and the test probes read it on any screen), and
            // drawAttract stacks on this canvas without clearing it, so the wipe
            // is load-bearing on attract too. zigDrawn answers false here exactly
            // as the full path would (#7927: zigOn is attract-gated).
            if (st.screen === 'attract') { zigDrawn = false; stuckDrawn = false; goDrawn = false; gapDrawn = false; finalDrawn = false; defendDrawn = false; defendName = null; defendOnNow = false; defendGapPx = -1; return }
            // speed streaks at the frame edges: density + tint ride v and boost
            if (P.boostT > 0 || P.v > 7.9) {
                const boost = P.boostT > 0
                const n = boost ? 14 : 7
                hctx.save()
                for (let i = 0; i < n; i++) {
                    const side = i % 2 ? 1 : -1
                    const edge = W * (0.42 + jit(i * 7.3 + (g.tick >> 2)) * 0.1)
                    const x0 = W / 2 + side * edge
                    const y0 = H * (0.35 + jit(i * 3.1 + g.tick) * 0.6)
                    const len = (20 + (boost ? 40 : 12) + jit(i + g.tick * 0.7) * 16) * u
                    hctx.globalAlpha = 0.08 + 0.14 * jit(i + g.tick * 0.5)
                    hctx.strokeStyle = boost && P.boostTier >= 1 ? '#ffe8c0' : '#d8e0f0'
                    hctx.lineWidth = Math.max(1, u * 1.2)
                    hctx.beginPath()
                    hctx.moveTo(x0, y0)
                    hctx.lineTo(x0 + side * len * 0.28, y0 + len)
                    hctx.stroke()
                }
                if (boost) {
                    hctx.globalAlpha = 0.12 + P.boostTier * 0.06
                    const gr = hctx.createLinearGradient(0, 0, W, 0)
                    gr.addColorStop(0, P.boostTier >= 2 ? '#7a4010' : '#20305a')
                    gr.addColorStop(0.5, 'rgba(0,0,0,0)')
                    gr.addColorStop(1, P.boostTier >= 2 ? '#7a4010' : '#20305a')
                    hctx.fillStyle = gr
                    hctx.fillRect(0, 0, W, H)
                }
                hctx.restore()
            }
            hctx.globalAlpha = 1
            // POS
            const POSR = { x: 2 * u, y: TOP + 2 * u, w: 40 * u, h: 30 * u }
            panel(POSR.x, POSR.y, POSR.w, POSR.h)
            hctx.fillStyle = '#78a0c0'; hctx.font = fu(8)
            hctx.fillText('POS', Math.round(6 * u), Math.round(TOP + 12 * u))
            const suff = ['st', 'nd', 'rd', 'th', 'th', 'th', 'th'][P.place - 1]
            hctx.fillStyle = P.place === 1 ? '#ffd840' : '#e8f0fa'
            hctx.font = fu(18)
            hctx.fillText(`${P.place}${suff}`, Math.round(6 * u), Math.round(TOP + 28 * u))
            // speed + ladder
            panel(2 * u, TOP + 35 * u, 66 * u, 30 * u)
            hctx.fillStyle = '#e8f0fa'; hctx.font = fu(9)
            hctx.fillText(`${Math.round(P.v * 19.5)} KM/H`, Math.round(6 * u), Math.round(TOP + 45 * u))
            hctx.fillStyle = 'rgba(120,160,200,0.25)'
            round(Math.round(6 * u), Math.round(TOP + 49 * u), Math.round(58 * u), Math.round(6 * u), 3 * u); hctx.fill()
            const barW = Math.min(Math.round(58 * u), Math.round(P.v / (CFG.top + TIERS[Math.max(P.boostTier, 0)].over) * 58 * u))
            const bg = hctx.createLinearGradient(0, 0, Math.round(58 * u), 0)
            if (P.boostT > 0) { bg.addColorStop(0, '#4060ff'); bg.addColorStop(1, '#ffd840') } else if (P.offroad) { bg.addColorStop(0, '#f85820'); bg.addColorStop(1, '#f8a040') } else { bg.addColorStop(0, '#18c890'); bg.addColorStop(1, '#70f0c8') }
            if (barW > 1) { round(Math.round(6 * u), Math.round(TOP + 49 * u), barW, Math.round(6 * u), 3 * u); hctx.fillStyle = bg; hctx.fill() }
            // #7914 item 3: the drift ladder at portrait scale is sub-thumb as
            // chevrons, so below u 1.4 the three pips become a three-segment
            // fill bar under the KM/H bar — same law: lit when the tier is
            // reached mid-drift, newest lit tier pulses.
            const tierLit = P.driftT > 0 ? tierReached(P.charge) : -1
            if (u < 1.4) {
                const bw = Math.round(18 * u); const bgap = Math.round(2 * u)
                const bx0 = Math.round(6 * u); const by = Math.round(TOP + 57 * u); const bh = Math.round(6 * u)
                for (let i = 0; i < 3; i++) {
                    const held = tierLit >= i
                    const pulse = held && tierLit === i && (g.tick >> 2) % 2 === 0
                    hctx.fillStyle = held ? (pulse ? '#ffffff' : TIER_COL[i]) : 'rgba(120,160,200,0.25)'
                    round(bx0 + i * (bw + bgap), by, bw, bh, 2 * u); hctx.fill()
                }
            } else {
                for (let i = 0; i < 3; i++) {
                    const held = tierLit >= i
                    const pulse = held && tierLit === i && (g.tick >> 2) % 2 === 0
                    hctx.fillStyle = held ? (pulse ? '#ffffff' : TIER_COL[i]) : 'rgba(120,160,200,0.25)'
                    const cx = Math.round((13 + i * 9) * u); const cy = Math.round(TOP + 60 * u)
                    hctx.beginPath()
                    hctx.moveTo(cx - 3.4 * u, cy - 2.6 * u); hctx.lineTo(cx, cy); hctx.lineTo(cx - 3.4 * u, cy + 2.6 * u)
                    hctx.lineTo(cx - 1.7 * u, cy); hctx.closePath(); hctx.fill()
                }
            }
            // #10102 gap 2: the live gap readout — the gap to the kart ahead
            // and the one behind, in kart lengths. LENGTHS, not seconds:
            // d-odo/KART_LEN is speed-stable (a stalled pair would diverge
            // without bound in seconds), and place±1 rides the POS plate's
            // own ranking (#8087, gapsOf shares rankOrder) — the two can
            // never disagree. Leading reads LEAD, trailing reads '--'.
            const racing = st.screen !== 'attract' && g.phase === 'race' && !g.end
            if (racing) {
                const G = hudRects.gap
                const gaps = gapsOf(g, P)
                panel(G.x, G.y, G.w, G.h)
                hctx.fillStyle = 'rgba(120,160,200,0.25)'
                hctx.fillRect(Math.round(G.x + 33 * u), Math.round(G.y + 5 * u), Math.max(1, Math.round(u)), Math.round(16 * u))
                const fmtL = (v) => `${v >= 10 ? Math.round(v) : v.toFixed(1)}L`
                hctx.font = fu(7); hctx.fillStyle = '#78a0c0'
                hctx.fillText('AHEAD', Math.round(G.x + 4 * u), Math.round(G.y + 10 * u))
                hctx.fillText('BEHIND', Math.round(G.x + 37 * u), Math.round(G.y + 10 * u))
                hctx.font = fu(10)
                // #11406: a finished place±1 kart reads DONE on its side — the
                // delta to a frozen odo is a climbing nonsense number, and the
                // state ("that fight is over") is what the seat needs.
                hctx.fillStyle = gaps.ahead === null ? '#ffd840' : gaps.aheadDone ? '#78a0c0' : '#e8f0fa'
                hctx.fillText(gaps.ahead === null ? 'LEAD' : gaps.aheadDone ? 'DONE' : fmtL(gaps.ahead), Math.round(G.x + 4 * u), Math.round(G.y + 22 * u))
                hctx.fillStyle = gaps.behind === null ? 'rgba(120,160,200,0.5)' : gaps.behindDone ? '#78a0c0' : '#e8f0fa'
                hctx.fillText(gaps.behind === null ? '--' : gaps.behindDone ? 'DONE' : fmtL(gaps.behind), Math.round(G.x + 37 * u), Math.round(G.y + 22 * u))
                gapDrawn = true
            }
            // #7660: the armed grand prix rides under the gap readout —
            // GP's HUD law (the cup counter under POS), in HD's panel language.
            // #10102: dropped one row to make room for the gap panel above.
            if (cupOn && st.screen === 'race') {
                panel(2 * u, TOP + 99 * u, 58 * u, 15 * u)
                hctx.fillStyle = '#ffd840'; hctx.font = fu(9)
                hctx.fillText(`CUP ${Math.min(cup.raceIdx + 1, CUP_RACES)}/${CUP_RACES}`, Math.round(6 * u), Math.round(TOP + 110 * u))
            }
            // LAP centre
            // #7914 item 1: live best-lap delta — a signed read against the
            // player's best pace projected to the current fraction of the lap,
            // drawn under the plate. F1 convention: ahead of best pace reads
            // negative (time banked) and tints the plate green; behind is a red
            // '+'. Neutral grey within ±3 ticks so the sign never flickers on
            // jitter. No arrow glyphs — canvas monospace tofu risk; the sign
            // carries it. When no best exists yet the read is a faint placeholder.
            let delta = null
            if (racing && st.best > 0) {
                if (P.lapStart !== paceLapStart || P.sUnwrap < paceBase) { paceLapStart = P.lapStart; paceBase = P.sUnwrap }
                const frac = Math.max(0, Math.min(1.04, (P.sUnwrap - paceBase) / T.len))
                delta = (g.tick - P.lapStart) - st.best * frac
            }
            const beat = g.tick - bestFlashAt < 45
            const lapStroke = beat ? ((g.tick >> 2) % 2 === 0 ? '#ffffff' : '#48f090')
                : delta !== null && delta < -3 ? 'rgba(72,240,144,0.55)' : undefined
            const PL = plateOf()
            panel(Math.round((W - 92 * u) / 2), TOP + 2 * u, Math.round(92 * u), Math.round(28 * u), lapStroke)
            hctx.textAlign = 'center'
            hctx.fillStyle = '#78a0c0'; hctx.font = fu(8)
            hctx.fillText('LAP', Math.round(W / 2), Math.round(TOP + 11 * u))
            hctx.fillStyle = '#e8f0fa'; hctx.font = fu(11)
            hctx.fillText(`${PL.lap}  ${PL.clock}`, Math.round(W / 2), Math.round(TOP + 25 * u))
            // #8059: the course name rides under the LAP plate on every HUD
            // frame — the GP twin's law (CometDrift draws COURSE.short under
            // its plate). The rung-7 critique found HD mid-race had nothing
            // naming *which* course you were on: the name only existed on the
            // attract menu and the end tally. Dark halo per the #7914
            // readability law so it reads over whatever sand the camera swings
            // past; outside `if (racing)` so it rides the countdown frames with
            // the plate itself.
            // #10187: the row DROPS when an end panel is up — the panels name
            // the course themselves (the CHAMPION title, the cup break's
            // next-race row) and at phone frame sizes the row's halo clips at
            // the scrim's top edge behind the title. The shadow reset stays
            // outside the guard so a skipped row cannot leak its halo into
            // whatever draws next.
            const endPanel = st.screen === 'end' || st.screen === 'cupbreak' || st.screen === 'cupfinal'
            if (!endPanel) {
                hctx.font = fu(7)
                hctx.fillStyle = '#78a0c0'
                hctx.shadowColor = 'rgba(0,0,0,0.7)'
                hctx.shadowBlur = 3
                hctx.fillText(COURSE.short, Math.round(W / 2), Math.round(TOP + 39 * u))
            }
            hctx.shadowBlur = 0
            if (racing) {
                // #7914 item 4: the BEST row floats over bare scene, and at the
                // Sandbank opening that is bright sand. Measured at the cited
                // frame (HUD 0:09, tick 720): world luma sits far above the
                // phonecheck floors (avg ~63, uniq ~280), so this is not an
                // exposure fault — the HUD's contrast law carries the read.
                // A dark halo keeps the row legible on whatever the camera
                // swings past (sand, shadowed wall, sky).
                // #8059: the row drops 41u → 48u to clear the course-name row
                // at 39u; the zig band (50u, transient) keeps its 2u gap.
                hctx.font = fu(8)
                hctx.shadowColor = 'rgba(0,0,0,0.7)'
                hctx.shadowBlur = 3
                if (!st.best) {
                    hctx.fillStyle = 'rgba(150,180,215,0.7)'
                    hctx.fillText('BEST --:--.--', Math.round(W / 2), Math.round(TOP + 48 * u))
                } else {
                    const col = delta < -3 ? '#48f090' : delta > 3 ? '#f87050' : '#90a8c0'
                    const a = `BEST ${fmtTime(st.best)} `
                    const b = `${delta < 0 ? '-' : '+'}${(Math.abs(delta) / 60).toFixed(2)}`
                    const wa = hctx.measureText(a).width; const wb = hctx.measureText(b).width
                    const x0 = Math.round(W / 2 - (wa + wb) / 2)
                    hctx.textAlign = 'left'
                    hctx.fillStyle = '#78a0c0'; hctx.fillText(a, x0, Math.round(TOP + 48 * u))
                    hctx.fillStyle = col; hctx.fillText(b, x0 + wa, Math.round(TOP + 48 * u))
                }
                hctx.shadowBlur = 0
            }
            hctx.textAlign = 'left'
            // minimap right — #7910: docked below the WATCH pill's band, and
            // the drawn rect IS the contract rect (hudRects.mini), so the
            // pixels and __cometHDTest.hud() can never drift apart.
            const MR = hudRects.mini
            // #7914 item 2: the proximity cue. The pack is the threat but the
            // map only ever showed *where* rivals are, never how fast they are
            // closing. The closest kart behind the player (positive sUnwrap
            // gap — the sim's unwrapped arc length, monotonic per kart) within
            // NEAR units heats a warm frame tint and a pulse ring on the player
            // dot; the pulse quickens as the gap closes. Draw-only: no sim, no
            // contract surface.
            const NEAR = 150
            let nearGap = -1
            if (st.screen !== 'attract' && g.phase === 'race') {
                for (let i = 0; i < g.karts.length; i++) {
                    const k = g.karts[i]
                    if (k.isPlayer) continue
                    const d = P.sUnwrap - k.sUnwrap
                    if (d > 0 && d < NEAR && (nearGap < 0 || d < nearGap)) nearGap = d
                }
            }
            const nearHeat = nearGap < 0 ? 0 : 1 - nearGap / NEAR
            const nearPulse = nearHeat > 0 ? 0.5 + 0.5 * Math.sin(g.tick * (0.12 + 0.18 * nearHeat)) : 0
            panel(MR.x, MR.y, MR.w, MR.h)
            // #7914 item 4: the map's track outline and rival dots were thin
            // enough that "rival context" read as texture at portrait scale;
            // lift both a step so the map carries the pack's position.
            hctx.strokeStyle = 'rgba(170,205,235,0.8)'; hctx.lineWidth = Math.max(1, u)
            const m0 = mapNow()
            hctx.beginPath()
            for (let i = 0; i < T.N; i += 6) {
                const [qx, qy] = m0(T.pts[i].x, T.pts[i].y)
                const px0 = Math.round(MR.x + qx * MR.w); const py0 = Math.round(MR.y + qy * MR.h)
                if (i === 0) hctx.moveTo(px0, py0); else hctx.lineTo(px0, py0)
            }
            hctx.closePath(); hctx.stroke()
            if (nearHeat > 0) {
                // the frame warms with closeness — a thin rear band around the map
                hctx.strokeStyle = `rgba(255,${Math.round(150 - 70 * nearHeat)},70,${(0.22 + 0.5 * nearHeat * nearPulse).toFixed(3)})`
                hctx.lineWidth = Math.max(1.5, 2 * u)
                hctx.strokeRect(MR.x - u, MR.y - u, MR.w + 2 * u, MR.h + 2 * u)
            }
            for (let i = g.karts.length - 1; i >= 0; i--) {
                const k = g.karts[i]
                const [qx, qy] = m0(k.x, k.y)
                hctx.fillStyle = k.isPlayer ? '#28d8f8' : `#${(LIVERY[k.color] || 0xcccccc).toString(16).padStart(6, '0')}`
                const ds = Math.max(2, Math.round((k.isPlayer ? 4.5 : 3.5) * u))
                if (k.isPlayer && nearHeat > 0) {
                    // the player dot pulses while a rival closes from behind
                    hctx.strokeStyle = `rgba(255,${Math.round(150 - 70 * nearHeat)},70,${(0.3 + 0.6 * nearHeat * nearPulse).toFixed(3)})`
                    hctx.lineWidth = Math.max(1, u)
                    hctx.beginPath()
                    hctx.arc(Math.round(MR.x + qx * MR.w), Math.round(MR.y + qy * MR.h),
                        ds / 2 + 1.5 * u + 2.5 * u * nearHeat * nearPulse, 0, Math.PI * 2)
                    hctx.stroke()
                }
                hctx.beginPath()
                hctx.arc(Math.round(MR.x + qx * MR.w), Math.round(MR.y + qy * MR.h), ds / 2, 0, Math.PI * 2)
                hctx.fill()
            }
            // #7914 item 5: the mid-race WATCH read. The corner pill is 13px
            // chrome and the only signal that the autopilot is at the wheel;
            // while the prover drives, a thin emerald edge (emerald-400, the
            // WatchButton family) around every instrument plate and the map
            // frame says "the route is driving itself — any input takes over"
            // without reading the corner. Draw-only, no contract surface.
            if (st.plan && st.screen === 'race') {
                hctx.strokeStyle = 'rgba(52,211,153,0.85)'
                hctx.lineWidth = Math.max(1, u)
                const edge = (r) => { round(r.x - u, r.y - u, r.w + 2 * u, r.h + 2 * u, 7 * hs()); hctx.stroke() }
                edge(POSR)
                edge(hudRects.speed)
                edge(hudRects.lap)
                edge(MR)
            }
            // countdown / GO — the race screen's own callout (scout 2026-12-18):
            // the lap-start law used to leak the 52 px GO! over the end table
            // and the cup panels for the 40 ticks after the flag, smearing the
            // first standings a player reads. The latch records any off-race
            // frame (the attract demo excepted — it never drew the callout) that
            // WANTED it, so a check can prove the leak gone without racing into
            // the 0.66 s window.
            // scout round 7 (#10184): GO! is the RACE's start call, not the lap's.
            // The crossing law re-arms lapStart on every line pass (sim.js:789-790),
            // so the bare window re-opened at the head of lap 2/3/4 and flashed the
            // 52 px callout mid-race. The lap gate keeps it to the race's first lap
            // — cup legs are fresh races, so each leg keeps its own start call.
            const goWanted = g.phase === 'count' || (g.phase === 'race' && P.lap === 0 && g.tick - P.lapStart < 40)
            goDrawn = goWanted && st.screen === 'race'
            if (goDrawn) goWent = true
            if (goWanted && !goDrawn && st.screen !== 'attract') goOff = true
            if (goDrawn) {
                hctx.textAlign = 'center'
                hctx.font = fu(52)
                hctx.fillStyle = g.phase === 'race' ? '#48f090' : '#e8f0fa'
                hctx.shadowColor = g.phase === 'race' ? '#18c060' : '#6090ff'
                hctx.shadowBlur = 18 * u
                hctx.fillText(g.phase === 'race' ? 'GO!' : String(Math.ceil(g.count / 60)), W / 2, H * 0.5)
                hctx.shadowBlur = 0
                hctx.textAlign = 'left'
            }
            // #7927 (#517 law): the off-road drift lesson — the first sub-tier
            // dump teaches the tap-tap steer that keeps a drift alive, in HD's
            // own band: the corridor panel under the LAP plate, wearing the
            // off-road amber the speed bar already speaks. The law's own
            // cadence: solid through the first 180 ticks, 8-tick on/off
            // through the last 60 — the twin counts the same seconds.
            const zigOn = st.screen !== 'attract' && g.zigHintT > 0
            const zigBlink = zigOn && (g.zigHintT > 60 || (g.tick >> 3) % 2 === 0)
            zigDrawn = zigBlink
            if (zigBlink) {
                const Z = hudRects.zig
                panel(Z.x, Z.y, Z.w, Z.h)
                hctx.textAlign = 'center'
                hctx.font = fu(Z.fs)
                hctx.fillStyle = '#f8a040'
                hctx.shadowColor = 'rgba(248,88,32,0.85)'
                hctx.shadowBlur = 7 * u
                hctx.fillText(ZIG_TEXT, Math.round(Z.x + Z.w / 2), Z.base)
                hctx.shadowBlur = 0
                hctx.textAlign = 'left'
            }
            // #8751: the stall band — the zig band's blink law, one row under
            // it. The lesson fires once per race in the sim; the band rides the
            // countdown, so it leaves with the same decay the zig band uses.
            // #10560 scout: the lesson band (once per race) teaches the way
            // out — but a kart walled onto a plateau cannot back off, and on
            // touch there is no `?` for the pause sheet. While a TOUCH kart is
            // genuinely stalled (off-road, near-stopped, not spinning) the band
            // stays up, solid, with the door wording. Desktop keeps the lesson
            // exactly as shipped — `?` is its door.
            const P0 = g.karts[0]
            const stallNow = TOUCH && st.screen === 'race' && P0.offroad && P0.v < CFG.stuckVIn && P0.spinT === 0
            const stuckOn = st.screen !== 'attract' && (g.stuckHintT > 0 || stallNow)
            const stuckBlink = stuckOn && (g.stuckHintT <= 0 ? stallNow : (g.stuckHintT > 60 || (g.tick >> 3) % 2 === 0))
            stuckDrawn = stuckBlink
            if (stuckBlink) {
                const K = hudRects.stuck
                panel(K.x, K.y, K.w, K.h)
                hctx.textAlign = 'center'
                hctx.font = fu(K.fs)
                hctx.fillStyle = '#f8d040'
                hctx.shadowColor = 'rgba(240,160,32,0.85)'
                hctx.shadowBlur = 7 * u
                // #10747 scout round 16: the door follows the DEVICE, not the
                // hint clock — the old ternary showed the keyboard lesson for
                // the whole 240-tick hint window on touch, naming an S key no
                // phone has; #10560's law wants the door wording while a TOUCH
                // kart is stalled, and desktop keeps its lesson either way.
                hctx.fillText(TOUCH ? STUCK_TAP_TEXT : STUCK_TEXT, Math.round(K.x + K.w / 2), K.base)
                hctx.shadowBlur = 0
                hctx.textAlign = 'left'
            }
            // #10102: the wrong-way band — the sim's law (k.wrongWay: 36
            // sustained backwards ticks against the course tangent) made
            // visible in the card's own flash language: the corridor row
            // under the stall band, red on the glow law's red side, the zig
            // band's 8-tick blink. The lap law is untouched — checkpoints
            // keep the lap honest; this only speaks at the moment the player
            // is most lost (a spin out that leaves the heading backwards).
            const wrongOn = st.screen !== 'attract' && P.wrongWay
            const wrongBlink = wrongOn && (g.tick >> 3) % 2 === 0
            wrongDrawn = wrongBlink
            if (wrongBlink) {
                const R = hudRects.wrong
                panel(R.x, R.y, R.w, R.h)
                hctx.textAlign = 'center'
                hctx.font = fu(R.fs)
                hctx.fillStyle = '#ff5040'
                hctx.shadowColor = 'rgba(255,64,32,0.9)'
                hctx.shadowBlur = 9 * u
                hctx.fillText(WRONG_TEXT, Math.round(R.x + R.w / 2), R.base)
                hctx.shadowBlur = 0
                hctx.textAlign = 'left'
            }
            // #11630 (scout round 23): the defend tell. The arcade controls
            // list AND the pause CONTROLS page both teach "Rivals defend: they
            // shuffle to the inside when you close within two lengths — set
            // them up, then strike", and the sim's pull is real (its brain
            // multiplies the chased rival's lateral target by 0.6 while a
            // chaser sits 60-460px behind) — but the pull is swamped by
            // cornering swing, so the taught tactic was never experienceable:
            // nothing named the defender or the moment. This names the state
            // at the moment it opens, off the sim's OWN window (progress delta,
            // the brain's exact compare), nearest rival first, steady in amber
            // while it holds. Render-side only: the sim stays byte-identical
            // (GP and the certified attract route ride it).
            defendDrawn = false
            defendName = null
            defendOnNow = false
            defendGapPx = -1
            // scout round 27 (#11903): the GO!/count call owns the screen
            // centre while it flashes, and the start pack ALWAYS sits inside
            // the defend window (60-460 px), so the first rival-defense tell
            // used to fire on tick 0 of every race and overprint the 52 px
            // GO! — two messages at once, against the stacking law the lesson
            // bands (#11630) and the sky rows (#9814) already keep. The tell
            // waits for the flash to clear: the state stays live, the panel
            // names it from tick 40 on. Render-side only; the sim stays
            // byte-identical and the contract rects never move.
            if (racing && !goDrawn) {
                const pProg = P.lap * T.len + T.pts[P.idx].s
                let best = 1e9
                for (const o of g.karts) {
                    if (o === P || o.finished) continue
                    const gapPx = o.lap * T.len + T.pts[o.idx].s - pProg
                    if (gapPx > 60 && gapPx < 460 && gapPx < best) { best = gapPx; defendName = o.name; defendGapPx = gapPx }
                }
                if (defendName) {
                    defendOnNow = true
                    defendDrawn = true
                    const R = hudRects.defend
                    panel(R.x, R.y, R.w, R.h)
                    hctx.textAlign = 'center'
                    hctx.font = fu(R.fs)
                    hctx.fillStyle = '#f8d040'
                    hctx.shadowColor = 'rgba(240,160,32,0.85)'
                    hctx.shadowBlur = 7 * u
                    hctx.fillText(`${defendName} DEFENDS THE INSIDE`, Math.round(R.x + R.w / 2), R.base)
                    hctx.shadowBlur = 0
                    hctx.textAlign = 'left'
                }
            }
            // #1690: the gold chain callout — #8535 seats it in the sky band,
            // off the HUD row: the 14u glyph at the plate's under-band used to
            // cover the course-name (39u) and BEST (48u) rows on every chain.
            const SKY = skyBase(callActive())
            if (st.screen !== 'attract' && linkN > 0 && g.tick - linkAt < 55) {
                const flash = g.tick - linkAt < 12 && (g.tick >> 1) % 2 === 0
                hctx.textAlign = 'center'
                hctx.font = fu(14)
                hctx.fillStyle = flash ? '#ffffff' : '#ffd840'
                hctx.shadowColor = '#ffb020'; hctx.shadowBlur = (flash ? 14 : 8) * u
                hctx.fillText(`LINK x${linkN}!`, W / 2, SKY)
                hctx.shadowBlur = 0
                hctx.textAlign = 'left'
            }
            // #8535: the named rival readout — any field chain pay reads with
            // the driver's name, one row under the player's pop; x3 lands the
            // white flash the twin lands. The dark offset copy first: the
            // #7914 readability law over whatever sky the camera swings past.
            if (st.screen !== 'attract' && rLinkN > 0 && g.tick - rLinkAt < 55) {
                const age = g.tick - rLinkAt
                const flash = rLinkN >= 3 && age < 12 && (g.tick >> 1) % 2 === 0
                const label = `${rLinkWho} LINK x${rLinkN}!`
                const RB = SKY + Math.round(16 * u)
                hctx.textAlign = 'center'
                hctx.font = fu(12)
                hctx.fillStyle = 'rgba(124,32,16,0.9)'
                hctx.fillText(label, W / 2 + 1, RB + 1)
                hctx.fillStyle = flash ? '#ffffff' : '#ffd840'
                hctx.shadowColor = '#ffb020'; hctx.shadowBlur = 6 * u
                hctx.fillText(label, W / 2, RB)
                hctx.shadowBlur = 0
                hctx.textAlign = 'left'
            }
            // scout round 21 (#11463): FINAL LAP — the race's last lap now
            // speaks. The plate digit alone was silence in a callout language
            // (GO!, the lap chime, the LINK pop, the lesson bands, the gold
            // bell): the lap that opens LAPS/LAPS lands center stage in gold
            // with the ember shadow — solid for 90 ticks, an 8-tick blink
            // through 120, a white flash on the opening two. Cup legs are
            // fresh races, so each leg says it once.
            const fAge = g.tick - finalAt
            finalDrawn = st.screen !== 'attract' && finalAt >= 0 && fAge >= 0 && fAge < 120 && (fAge < 90 || (g.tick >> 3) % 2 === 0)
            if (finalDrawn) {
                const flash = fAge < 12 && (g.tick >> 1) % 2 === 0
                hctx.textAlign = 'center'
                hctx.font = fu(34)
                hctx.fillStyle = flash ? '#ffffff' : '#ffd840'
                hctx.shadowColor = '#ffb020'; hctx.shadowBlur = (flash ? 16 : 9) * u
                hctx.fillText('FINAL LAP', W / 2, Math.round(H * 0.42))
                hctx.shadowBlur = 0
                hctx.textAlign = 'left'
            }
        }

        const drawAttract = () => {
            const u = hs(); const W = cssW; const H = cssH
            prevDrawn = false; prevRect = null // scout 2026-12-20 (#9347): per-frame contract, reset before the band draws
            // #511 item 4: stack, don't fraction — every attract line clears the
            // next by a glyph-aware gap and the long letter-spaced name is
            // squeezed to the corridor between the POS column and the minimap.
            const A = attractLayout(u, W, H, st.top.length, COURSE.name.length, hudTop(safeTop))
            const fa = (n) => `bold ${Math.max(1, Math.round(n))}px monospace`
            hctx.fillStyle = 'rgba(8,10,22,0.55)'
            hctx.fillRect(0, Math.round(A.band[0]), W, Math.round(A.band[1] - A.band[0]))
            hctx.textAlign = 'center'
            hctx.font = fa(A.title.fs)
            const gr = hctx.createLinearGradient(0, A.title.y - A.title.fs, 0, A.title.y + 4)
            gr.addColorStop(0, '#7ae8ff'); gr.addColorStop(1, '#2060f0')
            hctx.fillStyle = gr
            hctx.shadowColor = '#2090ff'; hctx.shadowBlur = 22 * u
            hctx.fillText('COMET DRIFT', W / 2, Math.round(A.title.y))
            hctx.shadowBlur = 0
            hctx.font = fa(A.name.fs)
            hctx.fillStyle = '#ffd840'
            // #8986 item 2: the title carries the identity, the band carries
            // the name — the yellow line is the HD badge under COMET DRIFT and
            // the selector row below is the only place the course name reads.
            const spaced = 'H D'
            const realW = hctx.measureText(spaced).width
            const fit = Math.min(1, A.availW / Math.max(1, realW))
            if (fit < 1) {
                hctx.save()
                hctx.translate(W / 2, 0); hctx.scale(fit, 1)
                hctx.fillText(spaced, 0, Math.round(A.name.y))
                hctx.restore()
            } else {
                hctx.fillText(spaced, W / 2, Math.round(A.name.y))
            }
            // #7683: the selector's own band — an opaque seating strip at full
            // width behind the chevron row. The boxes are near-transparent
            // panels, so over the 3D scenery the track and roadside signage
            // read straight through them and the row looked glued to the
            // world. The strip spans exactly attractLayout's selBand (the
            // drawn ±SELECT_HH·u boxes plus a pad capped by the name/minimap
            // clearances), under the chevrons and the sel-row name.
            {
                const SB = A.selBand
                const sy = Math.round(SB.top); const sh = Math.round(SB.bottom) - sy
                hctx.fillStyle = 'rgba(8,10,22,0.85)'
                hctx.fillRect(0, sy, W, sh)
            }
            // #794: the chevrons are REAL buttons, not typography. The 2D twin
            // (#534) made the title's ‹ › the only course control a phone has;
            // HD shipped them as text inside a line that any tap launched. Same
            // shared contract (selector.js via attractSelectGeom): thumb-sized
            // boxes flank the measured name, the centre stays the start zone,
            // and a press lights the box so it reads pressable.
            hctx.font = fa(A.sel.fs)
            // #4026: flank the DRAWN name — the boxes used to hug only
            // COURSE.name measured unspaced, so the wider letter-spaced
            // 'H D · NAME' line spilled over both chevron boxes. #8986 item 2:
            // the yellow line lost the course name, so the boxes now flank the
            // sel-row name itself — the widest thing drawn on that row.
            const selNameW = hctx.measureText(COURSE.name).width
            const G = attractSelectGeom(W, H, u, A.sel.y, selNameW / 2)
            selGeomRef.current = G
            const nowP = performance.now()
            for (const [c, dir] of [[G.left, -1], [G.right, 1]]) {
                const held = selPress.dir === dir && nowP - selPress.t < 160
                round(c[0] - G.hw, G.rowY - G.hh, G.hw * 2, G.hh * 2, 6 * u)
                hctx.fillStyle = held ? 'rgba(122,232,255,0.42)' : 'rgba(122,232,255,0.13)'
                hctx.fill()
                hctx.strokeStyle = held ? '#b8f4ff' : 'rgba(122,232,255,0.55)'
                hctx.lineWidth = Math.max(1, Math.round(u))
                hctx.stroke()
                // scout r8 (#10220): the chevron IS the button's face — on a
                // phone these boxes are the only course control (#794), but the
                // face was an 11px glyph in an ~88px thumb-sized box: a speck
                // over the tint the player never sees. Draw it as a vector
                // stroke sized to the box so the ‹ › reads at a glance.
                hctx.strokeStyle = held ? '#ffffff' : '#7ae8ff'
                hctx.lineWidth = Math.max(2, Math.round(3 * u))
                hctx.lineCap = 'round'
                hctx.lineJoin = 'round'
                const aw = G.hw * 0.45
                const ah = G.hh * 0.52
                hctx.beginPath()
                hctx.moveTo(c[0] - dir * aw * 0.5, G.rowY - ah)
                hctx.lineTo(c[0] + dir * aw * 0.7, G.rowY)
                hctx.lineTo(c[0] - dir * aw * 0.5, G.rowY + ah)
                hctx.stroke()
                hctx.lineCap = 'butt'
                hctx.lineJoin = 'miter'
            }
            hctx.fillStyle = '#dff4fa'
            hctx.fillText(COURSE.name, W / 2, Math.round(A.sel.y))
            // #502 item 5: mini-map outline preview — the selected circuit's
            // shape centred under the selector line, so cycling courses shows
            // the track itself, not just its name.
            // scout 2026-12-20 (#9347): the preview rides an opaque dark seat
            // with a near-opaque cyan line — the 2D twin stamps its preview on
            // its own panel, and HD's old 32%-alpha hairline over the live 3D
            // scene vanished against the sunset. The drawn seat IS the contract
            // rect the gates sample (#7910 law).
            const pbs = Math.round(A.prev.size)
            const pbx = Math.round(W / 2 - pbs / 2); const pby = Math.round(A.prev.top)
            round(pbx, pby, pbs, pbs, Math.max(3, Math.round(5 * u)))
            hctx.fillStyle = 'rgba(8,14,24,0.9)'
            hctx.fill()
            hctx.strokeStyle = 'rgba(80,200,230,0.45)'
            hctx.lineWidth = 1
            hctx.stroke()
            const m1 = mapNow()
            hctx.strokeStyle = 'rgba(150,240,255,0.92)'; hctx.lineWidth = Math.max(2, Math.round(1.8 * u))
            hctx.beginPath()
            for (let i = 0; i < T.N; i += 6) {
                const [qx, qy] = m1(T.pts[i].x, T.pts[i].y)
                const px1 = pbx + qx * pbs; const py1 = pby + qy * pbs
                if (i === 0) hctx.moveTo(px1, py1); else hctx.lineTo(px1, py1)
            }
            hctx.closePath(); hctx.stroke()
            prevDrawn = true; prevRect = { x: pbx, y: pby, w: pbs, h: pbs }
            const msgs = attractMsgs(TOUCH)
            hctx.font = fa(A.msg.fs)
            hctx.fillStyle = '#9fc8e8'
            hctx.fillText(msgs[Math.floor(g.tick / 120) % msgs.length], W / 2, Math.round(A.msg.y))
            if (st.top.length && A.best) {
                hctx.font = fa(A.best.fs)
                for (let i = 0; i < st.top.length; i++) {
                    hctx.fillStyle = i === 0 ? '#ffd840' : '#8098b8'
                    hctx.fillText(i === 0 ? `BEST  ${fmtTime(st.top[i])}` : ` #${i + 1}  ${fmtTime(st.top[i])}`, W / 2, Math.round(A.best.y + i * A.best.step))
                }
            }
            if ((g.tick >> 5) % 2) {
                hctx.font = fa(A.blink.fs)
                hctx.fillStyle = '#e8f0fa'
                hctx.fillText('PRESS ANY KEY / TAP', W / 2, Math.round(A.blink.y))
            }
            // #7660: the COMET CUP arming badge — GP's #1737 pill in the free
            // band under the attract band. The shared selector.js contract
            // (cupBadgeGeom/cupBadgeHit) keeps it thumb-sized and clear of the
            // chevrons and the start zone; gold when the grand prix is armed.
            const CB = hdBade()
            round(CB.cx - CB.hw, CB.cy - CB.hh, CB.hw * 2, CB.hh * 2, CB.hh)
            hctx.fillStyle = cupOn ? 'rgba(255,216,64,0.14)' : 'rgba(122,232,255,0.10)'
            hctx.fill()
            hctx.strokeStyle = cupOn ? 'rgba(255,216,64,0.55)' : 'rgba(122,232,255,0.40)'
            hctx.lineWidth = Math.max(1, Math.round(u))
            hctx.stroke()
            hctx.fillStyle = cupOn ? '#ffd840' : '#9fc8e8'
            hctx.font = fa(Math.max(8, 9 * u))
            hctx.fillText(cupOn ? 'COMET CUP x3 — ARMED' : 'COMET CUP x3 — C / TAP', CB.cx, Math.round(CB.cy + 3.2 * u))
            // #1654: the discoverable WATCH line. Above the panel, in the sky —
            // the fitted stack inside the band shrinks-to-fit and owns every
            // pixel below b0; the road and the pad own everything above b1.
            // #8986 item 3: that sky strip is exactly where the start gantry's
            // dark beams cross the attract frame — the thinnest text on the
            // screen over the busiest geometry behind it. The cup badge's pill
            // pattern gives it a floor, filling the #1654 reserved strip.
            const hFs = Math.max(8, 9 * u)
            hctx.font = fa(hFs)
            const wHint = hctx.measureText(WATCH_ATTRACT_HINT).width
            const yHint = Math.round(A.band[0] - Math.max(6, 6 * u))
            round(W / 2 - wHint / 2 - 5 * u, yHint - hFs * 0.78, wHint + 10 * u, hFs * 1.1, hFs * 0.55)
            hctx.fillStyle = 'rgba(8,10,22,0.72)'
            hctx.fill()
            hctx.fillStyle = '#7dd39a'
            hctx.fillText(WATCH_ATTRACT_HINT, W / 2, yHint)
            hctx.textAlign = 'left'
        }

        // #10094 scout r6: the field the race ended with. The sim freezes at
        // the player's flag (`step` returns on `g.end`), so every kart's place,
        // time and lap is known and stable the instant the card lands — and
        // the card used to show none of it. The cup panels own the table
        // language (leader gold, COMET cyan, field blue-grey); a single race
        // gets the same rows: finished karts carry their time (the winner's
        // absolute, the rest the gap to the flag), the still-running ones
        // their lap. Pure + exported to the test hook: what draws is what the
        // check proves.
        const fieldBoard = () => {
            const order = [...g.karts].sort((a, b) => a.place - b.place)
            const win = order[0]
            return order.map((k, i) => ({
                i: i + 1,
                name: k.name,
                mine: !!k.isPlayer,
                lead: i === 0,
                txt: !k.finished
                    ? `LAP ${Math.min(k.lap + 1, LAPS)}/${LAPS}`
                    : i === 0 ? fmtTime(raceClock(g, k.finishT)) : `+${((k.finishT - win.finishT) / 60).toFixed(1)}`,
            }))
        }

        // #10102 gap 3: the end card's geometry, in ONE place — drawEnd
        // paints from these numbers and the test hook returns them (#7910
        // law: the drawn geometry IS the contract geometry). The seven rows
        // and the TAP line must stay inside the scrim at the smallest phone
        // frame (320x568); the check measures these, never a second copy of
        // the formula.
        const endGeomOf = () => {
            const u = hs(); const H = cssH
            const lh = Math.max(8, Math.round(9 * u))
            const rows = []
            let by = Math.round(H * 0.46)
            for (let i = 0; i < g.karts.length; i++) { rows.push(by); by += lh }
            return {
                scrim: { y: Math.round(H * 0.16), h: Math.round(H * 0.68) },
                title: Math.round(H * 0.26),
                time: Math.round(H * 0.34),
                splits: Math.round(H * 0.40),
                lh, rows,
                tap: by + Math.round(lh * 0.6),
            }
        }

        const drawEnd = () => {
            const W = cssW
            const P = g.karts[0]
            const EG = endGeomOf()
            hctx.fillStyle = 'rgba(8,10,22,0.78)'; hctx.fillRect(0, EG.scrim.y, W, EG.scrim.h)
            hctx.textAlign = 'center'
            hctx.font = fu(24)
            hctx.shadowBlur = 20 * hs()
            hctx.shadowColor = g.end === 'win' ? '#c8a020' : '#f04020'
            hctx.fillStyle = g.end === 'win' ? '#ffd840' : '#f85838'
            hctx.fillText(g.end === 'win' ? `${COURSE.short} CHAMPION!` : `${P.place}TH PLACE`, W / 2, EG.title)
            hctx.shadowBlur = 0
            hctx.font = fu(11)
            hctx.fillStyle = '#e8f0fa'
            hctx.fillText(`TIME ${fmtTime(raceClock(g, P.finishT || g.tick))}  BEST ${st.best ? fmtTime(st.best) : '--'}`, W / 2, EG.time)
            if (P.lapTimes.length) {
                hctx.font = fu(8)
                hctx.fillStyle = '#9fc8e8'
                hctx.fillText('SPLITS ' + P.lapTimes.map((t) => (t / 60).toFixed(1)).join(' '), W / 2, EG.splits)
            }
            // #10094: the field — seven rows in the cup-table colors
            const board = fieldBoard()
            hctx.font = fu(9)
            for (let i = 0; i < board.length; i++) {
                const r = board[i]
                hctx.fillStyle = r.lead ? '#ffd840' : r.mine ? '#28d8f8' : '#9fc8e8'
                hctx.fillText(`${r.i}  ${r.name}  ${r.txt}`, W / 2, EG.rows[i])
            }
            if ((g.tick >> 5) % 5 < 3) { hctx.fillStyle = '#e8f0fa'; hctx.font = fu(11); hctx.fillText('TAP OR ANY KEY', W / 2, EG.tap) }
            hctx.textAlign = 'left'
        }

        // #7660: the cup panels ride the end screen's language — the night
        // scrim, fu() type, the win/loss gold-and-red glow law. Standings:
        // points desc (wins → best → name), the leader gold, COMET the pad's
        // cyan, the field blue-grey — the same order cup.js derives and GP's
        // #1737 panels show.
        const drawStandingsTable = (yTop) => {
            const u = hs()
            hctx.textAlign = 'center'
            const rows = standings(cup)
            const lh = Math.max(9, Math.round(11 * u))
            hctx.font = fu(9)
            for (let i = 0; i < rows.length; i++) {
                const r = rows[i]
                hctx.fillStyle = i === 0 ? '#ffd840' : r.name === 'COMET' ? '#28d8f8' : '#9fc8e8'
                hctx.fillText(`${i + 1}  ${r.name}  ${r.pts}`, cssW / 2, Math.round(yTop + i * lh))
            }
            hctx.textAlign = 'left'
        }
        const drawCupBreak = () => {
            const W = cssW; const H = cssH
            hctx.fillStyle = 'rgba(8,10,22,0.78)'; hctx.fillRect(0, Math.round(H * 0.16), W, Math.round(H * 0.66))
            hctx.textAlign = 'center'
            const doneR = cup.results[cup.results.length - 1]
            hctx.fillStyle = '#ffd840'; hctx.font = fu(11)
            hctx.fillText(doneR ? `${doneR.course} WON BY ${doneR.board[0].name}` : '', W / 2, Math.round(H * 0.26))
            const nxt = COURSES.find((c) => c.id === CUP.courses[Math.min(cup.raceIdx, CUP_RACES - 1)])
            hctx.fillStyle = '#e8f0fa'; hctx.font = fu(13)
            hctx.fillText(`RACE ${Math.min(cup.raceIdx + 1, CUP_RACES)}/${CUP_RACES}  ${nxt ? nxt.short : ''}`, W / 2, Math.round(H * 0.34))
            hctx.textAlign = 'left'
            drawStandingsTable(Math.round(H * 0.42))
            hctx.textAlign = 'center'
            if ((g.tick >> 5) % 5 < 3) { hctx.fillStyle = '#e8f0fa'; hctx.font = fu(10); hctx.fillText('TAP OR ANY KEY', W / 2, Math.round(H * 0.76)) }
            hctx.textAlign = 'left'
        }
        const drawCupFinal = () => {
            const u = hs(); const W = cssW; const H = cssH
            hctx.fillStyle = 'rgba(8,10,22,0.80)'; hctx.fillRect(0, Math.round(H * 0.14), W, Math.round(H * 0.72))
            hctx.textAlign = 'center'
            const rows = standings(cup)
            const champ = rows[0]
            const mine = rows.findIndex((r) => r.name === 'COMET')
            const youWon = !!champ && champ.name === 'COMET'
            hctx.shadowBlur = 20 * u
            hctx.shadowColor = youWon ? '#c8a020' : '#f04020'
            hctx.fillStyle = youWon ? '#ffd840' : '#f85838'
            hctx.font = fu(18)
            hctx.fillText(youWon ? 'COMET CUP CHAMPION!' : `${champ ? champ.name : ''} TAKES THE CUP`, W / 2, Math.round(H * 0.26))
            hctx.shadowBlur = 0
            if (mine >= 0) {
                const ord = ['ST', 'ND', 'RD'][mine] || 'TH'
                hctx.font = fu(9)
                hctx.fillStyle = mine === 0 ? '#e8f0fa' : '#9fc8e8'
                hctx.fillText(`YOU ${mine + 1}${ord}  ${mine === 0 ? 'THE CUP IS YOURS' : `${rows[mine].pts} PTS`}`, W / 2, Math.round(H * 0.33))
            }
            hctx.textAlign = 'left'
            drawStandingsTable(Math.round(H * 0.40))
            hctx.textAlign = 'center'
            if ((g.tick >> 5) % 5 < 3) { hctx.fillStyle = '#e8f0fa'; hctx.font = fu(10); hctx.fillText('TAP OR ANY KEY', W / 2, Math.round(H * 0.80)) }
            hctx.textAlign = 'left'
        }

        // ---- world clock ---------------------------------------------------
        // #5780: fold this tick's rubber delta into the overlay texture — the
        // HD twin of the 2D bake's applyDeform rubber branch. The heal path (a
        // NEW game — the Map changed identity — or a JSON-poor restore adopting
        // a fresh Map) wipes the grid, repaints every surviving cell and rides
        // one FULL upload (painted bytes land in rubberData before the upload,
        // and the heal must NOT push ranges or the upload would skip the wiped
        // rest). The steady path writes only the touched texels and uploads
        // those rows through r180's updateRanges. Hottest-pass-wins: delta
        // pairs arrive in increasing depth per key, so direct writes keep the
        // last (hottest) — the same law the 2D bake follows.
        const foldRubber = () => {
            if (g.rubber !== rubberRef) {
                rubberData.fill(0)
                rubberTex.clearUpdateRanges()
                rubberRef = g.rubber
                if (g.rubber instanceof Map) {
                    for (const [key, d] of g.rubber) {
                        const a = Math.min(1, RUBBER.k * d * rutTexel(key % TEX, (key / TEX) | 0, d))
                        rubberData[key * 4 + 3] = Math.round(a * 255)
                    }
                }
                rubberTex.needsUpdate = true
            } else if (g.rubberDelta && g.rubberDelta.length) {
                const rows = new Map()
                for (const [key, d] of g.rubberDelta) {
                    const tx = key % TEX
                    const ty = (key / TEX) | 0
                    const a = Math.min(1, RUBBER.k * d * rutTexel(tx, ty, d))
                    rubberData[key * 4 + 3] = Math.round(a * 255)
                    const r = rows.get(ty)
                    if (r) { if (tx < r[0]) r[0] = tx; if (tx > r[1]) r[1] = tx } else rows.set(ty, [tx, tx])
                }
                for (const [ty, [lo, hi]] of rows) rubberTex.updateRanges.push({ start: (ty * TEX + lo) * 4, count: (hi - lo + 1) * 4 })
                rubberTex.needsUpdate = true
            }
            if (g.rubberDelta) g.rubberDelta.length = 0
        }
        let steerSm = 0
        const tickWorld = (live) => {
            const p = padState
            const padLive = p.engaged || p.rt > 0.05 || p.lt > 0.05
            let inp
            if (st.plan) {
                // #1637 WATCH: the prover is at the wheel. Y takes over the
                // attract-demo flag itself — the seat replays decide(), the
                // certified route cometcheck wins the GPs with (reactive per
                // tick, honest from any position). The Y-seat rides the same
                // flag the attract demo already drives on — st.plan is the one truth.
                inp = decide(g)
            } else if (padLive) {
                const s = steerPedals(p)
                steerSm = smoothSteer(steerSm, s.steer)
                inp = { steer: steerSm, thr: s.thr, brk: s.brk, drift: !!(keys.Space || keys.KeyR || keys.KeyC) }
            } else {
                steerSm = 0
                inp = { u: !!(keys.KeyX || keys.ArrowUp), d: !!(keys.KeyS || keys.ArrowDown), l: !!keys.ArrowLeft, r: !!keys.ArrowRight, drift: !!(keys.Space || keys.KeyZ || keys.KeyR || keys.KeyC) }
            }
            step(g, live ? inp : decide(g))
            foldRubber()
            if (wear) {
                const rep = stampKarts(wear, g.karts, sandHints)
                decayWear(wear)
                if ((g.tick & 3) === 0) {
                    syncMarks(wear, g)
                    for (const m of sandMeshes) deformGeo(m.geometry, wear)
                }
                plowDust(rep)
            }
            const evs = g.events.splice(0)
            if (import.meta.env.DEV) {
                const log = (window.__cometHDLog ||= [])
                for (const ev of evs) log.push({ ...ev, t: g.tick })
                if (log.length > 2000) log.splice(0, log.length - 2000)
            }
            sfx(evs, live)
            engine(live)
            crowd(live)
            const rose = live && g.karts[0].place < prevPlace
            prevPlace = g.karts[0].place
            if (rose) audioController.playTone(990, 0.06, 'square', 0.08)
            // #13191 scout round 33: a seated lap is not the player's lap. The
            // title's Y (#9186) seats the prover into a LIVE race, and this gate
            // keyed off who === 'COMET' + live alone — so a player who only
            // ever watched banked the seat's lap as their BEST and top-3, it
            // survived reload, and the title advertised a time they never
            // drove (no reset path existed). Ask !st.plan as well: the seat
            // drives, the player does not, the record stays theirs.
            if (live && !st.plan) {
                for (const ev of evs) {
                    if (ev.e === 'lap' && ev.who === 'COMET' && ev.t > 60) {
                        if (!st.best || ev.t < st.best) {
                            // #7914 item 1: pulse the lap plate when the record
                            // falls — only when a previous best existed (the
                            // first banked lap sets the mark, it doesn't beat it).
                            if (st.best) bestFlashAt = g.tick
                            st.best = ev.t
                            try { localStorage.setItem(BEST_KEY, String(ev.t)) } catch { /* private mode */ }
                        }
                        st.top.push(ev.t); st.top.sort((a, b) => a - b); st.top = st.top.slice(0, 3)
                        try { localStorage.setItem(TOP_KEY, JSON.stringify(st.top)) } catch { /* private mode */ }
                    }
                }
            }
            // #7636: only the attract demo rebuilds when its race ends — on the
            // end screen a rebuild swapped a fresh race under the finished
            // results (TIME climbed, place/SPLITS lied, karts drove behind the
            // scrim). Dismissal rebuilds via resetTo('attract') anyway.
            if (!live && g.end && st.screen === 'attract') { st.endT++; if (st.endT > 240) { Object.assign(g, makeGame(0)); st.endT = 0; sparks.clear(); dust.clear(); streaks.clear() } }
            if (live && g.end) {
                // #7660: under the cup the flag IS the race classification —
                // GP's #1737 law: tally the live board, route to the standings
                // break or the champion screen. The single-race flow is untouched.
                if (cupOn) {
                    tally(cup, g.karts.map((k) => ({ name: k.name, place: k.place })), COURSE.short)
                    st.screen = cupDone(cup) ? 'cupfinal' : 'cupbreak'
                    if (st.screen === 'cupfinal' && leaderName(cup) === 'COMET') audioController.playFanfare()
                } else {
                    st.screen = 'end'
                }
                screenRef.current = st.screen; st.endT = 0; st.endAt = performance.now(); setPadOn(false)
                // #1637: the flag releases the seat — the prover's finish ends the route.
                // #10191 (scout r7): …except under the cup's standings break, where the
                // flag is not the finish — the seat rides to the next leg (the toast and
                // the lit pill re-arm over the launch: the on-screen word). The single-
                // race end and the final panel still release; a player who took the wheel
                // or toggled Y off mid-leg carries st.plan=false and is never re-seated.
                if (st.plan && st.screen !== 'cupbreak') { st.plan = false; setWatching(false) }
            }
            spawnTick()
        }

        // self-heal: some drivers lose the WebGL device under three's
        // WebGPU-node backend while WebGPU itself renders fine. Count hard
        // failures and black frames on GL-backed paths, then rebuild on the
        // classic renderer once — the race must not die with the backend.
        let renderFails = 0
        let blackRuns = 0
        // #9257: beat cadence by elapsed tick, NOT `g.tick % 120 === 0` — the
        // edge trigger is evaluated after the catch-up loop, and a stable
        // frame rate jumps 6-12 ticks per frame (headless software rendering):
        // the post-catch-up tick can lock onto a phase that NEVER hits a
        // multiple of 120, so the net sampled forever and a black world never
        // healed. Elapsed-since-last-beat keeps the same 2 s cadence at any
        // frame rate.
        let hbLast = -120
        let prLast = -120
        const healIfNeeded = (why) => {
            renderFails = 0; blackRuns = 0; presentRuns = 0
            if (disposed || (backendName !== 'webgl2' && backendName !== 'webgpu')) return
            disarmPresentWitness()
            nodeGL = null
            try { renderer.dispose() } catch { /* already gone */ }
            buildLegacy()
            if (import.meta.env.DEV) console.warn('CometDriftHD: backend rebuilt after ' + why)
        }
        const onRenderFail = () => { if (++renderFails >= 3) healIfNeeded('render failures') }

        // #9257: the WebGPU backend has no readback law — readPixels on its
        // canvas answers null/black by spec, so pixelHeartbeat's GL net is
        // structurally blind to it, and a black-but-alive present (no lost
        // context, no render throw) healed nothing: the player raced a void
        // under the painted sky for the whole session. This net sees what
        // the player sees — the canvas's own captureStream, decoded to a 2D
        // census of the presented frame's lower band (the void lives below
        // the horizon; the sky keeps presenting). The GL net's own black-run
        // law, widened: 3 consecutive samples ≥97% near-black (a lit dusk
        // course census reads ~2%) rebuild the classic refuge. Fail-open:
        // no captureStream, no frames, or a lit census keeps today's net —
        // never a false heal on a lit frame.
        const PRESENT_BLACK_FRAC = 0.97
        const PRESENT_BLACK_RUNS = 3
        let presentVid = null
        let presentC2d = null
        let presentRuns = 0
        let presentLast = null
        let healedFromPresent = false
        const disarmPresentWitness = () => {
            if (presentVid) {
                try { for (const t of (presentVid.srcObject ? presentVid.srcObject.getTracks() : [])) t.stop() } catch { /* gone */ }
                if (presentVid.pause) presentVid.pause()
                presentVid.srcObject = null
                presentVid.remove()
            }
            presentVid = null
            presentC2d = null
            presentRuns = 0
        }
        const presentHeartbeat = () => {
            if (backendName !== 'webgpu' || g.tick - prLast < 120) return
            prLast = g.tick
            try {
                if (!presentVid) {
                    const stream = glCanvas.captureStream ? glCanvas.captureStream(5) : null
                    if (!stream || !stream.getTracks().length) { presentLast = { armed: false, why: 'no-stream' }; return }
                    const vid = document.createElement('video')
                    vid.muted = true
                    vid.playsInline = true
                    vid.style.cssText = 'position:fixed;left:-10px;top:0;width:2px;height:2px;opacity:0;pointer-events:none'
                    vid.srcObject = stream
                    document.body.appendChild(vid)
                    vid.play().catch(() => { /* frames still decode if play is refused */ })
                    presentVid = vid
                }
                const vid = presentVid
                if (!vid.videoWidth || vid.readyState < 2) return // no presented frame yet — fail open
                if (!presentC2d) { presentC2d = document.createElement('canvas'); presentC2d.width = 64; presentC2d.height = 36 }
                const g2 = presentC2d.getContext('2d')
                g2.drawImage(vid, 0, 0, 64, 36)
                const d = g2.getImageData(0, 20, 64, 16).data
                let dark = 0
                let n = 0
                for (let i = 0; i < d.length; i += 4) { n++; if (d[i] + d[i + 1] + d[i + 2] < 24) dark++ }
                const darkFrac = dark / n
                presentLast = { armed: true, darkFrac: Math.round(darkFrac * 1000) / 1000, tick: g.tick }
                if (darkFrac >= PRESENT_BLACK_FRAC) {
                    if (++presentRuns >= PRESENT_BLACK_RUNS) { healedFromPresent = true; healIfNeeded('presented black frames') }
                } else presentRuns = 0
            } catch { presentLast = { armed: false, why: 'throw' } }
        }
        // #1016: paint the 2D bloom discs while the refuge is active. The
        // bright-head luma gate lives in scene.js (bloomDiscs); here we only
        // project-and-splat additively, so the gold tier keeps its payoff on
        // phones that never get the TSL chain.
        const BLOOM2D_ON = true
        let bloomDiscsLast = 0
        let bloomFrames = 0
        const paintBloom = () => {
            if (!(BLOOM2D_ON && chainMode === 'bloom-2d')) {
                if (bloomDiscsLast) { bctx.clearRect(0, 0, cssW, cssH); bloomDiscsLast = 0 }
                return
            }
            bctx.clearRect(0, 0, cssW, cssH)
            const discs = bloomDiscs(streaks.glowEntries(BLOOM2D_MIN_LUMA).concat(sparks.glowEntries(BLOOM2D_MIN_LUMA)), camera, cssW, cssH)
            bloomDiscsLast = discs.length
            if (!discs.length) return
            bloomFrames++
            bctx.save()
            bctx.globalCompositeOperation = 'lighter'
            for (const d of discs) {
                const R = Math.round(d.c[0] * 255); const G = Math.round(d.c[1] * 255); const B = Math.round(d.c[2] * 255)
                const gr = bctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r)
                gr.addColorStop(0, `rgba(${R},${G},${B},${d.a.toFixed(3)})`)
                gr.addColorStop(0.45, `rgba(${R},${G},${B},${(d.a * 0.35).toFixed(3)})`)
                gr.addColorStop(1, `rgba(${R},${G},${B},0)`)
                bctx.fillStyle = gr
                bctx.beginPath()
                bctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
                bctx.fill()
            }
            bctx.restore()
        }
        // #987: in-frame pixel probe. three's WebGLBackend creates its context
        // WITHOUT preserveDrawingBuffer (its contextAttributes omit the flag —
        // confirmed in three r180 build), so a harness drawImage/getImageData
        // of the phone auto-fallback canvas answers solid BLACK outside the
        // frame. The drawing buffer IS valid inside the rAF callback after
        // render, so sample there: same call, same frame, real pixels. On a
        // real WebGPU canvas getContext('webgl2') is null by spec — the probe
        // reports readable:false honestly and the harness brings the
        // compositor in instead.
        const probeWant = { on: false }
        let lastProbe = null
        const frameProbeTick = () => {
            try {
                const gl = (renderer && ((renderer.getContext && renderer.getContext()) || (renderer.backend && renderer.backend.gl)))
                    || glCanvas.getContext('webgl2') || glCanvas.getContext('webgl')
                if (!gl || !gl.drawingBufferWidth || !gl.drawingBufferHeight) { lastProbe = { readable: false, backend: backendName }; return }
                const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
                const bw = Math.min(48, w), bh = Math.min(48, h)
                const buf = new Uint8Array(bw * bh * 4)
                gl.readPixels((w - bw) >> 1, (h - bh) >> 1, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, buf)
                let min = 255, max = 0, sum = 0
                const uniq = new Set()
                for (let i = 0; i < buf.length; i += 4) {
                    const l = (buf[i] + buf[i + 1] + buf[i + 2]) / 3
                    if (l < min) min = l
                    if (l > max) max = l
                    sum += l
                    uniq.add(`${buf[i] >> 4},${buf[i + 1] >> 4},${buf[i + 2] >> 4}`)
                }
                lastProbe = { readable: true, backend: backendName, min, max, avg: sum / (bw * bh), uniq: uniq.size, tick: g.tick }
            } catch {
                lastProbe = { readable: false, backend: backendName }
            }
        }
        const pixelHeartbeat = () => {
            if (backendName !== 'webgl2' || g.tick - hbLast < 120) return
            hbLast = g.tick
            try {
                if (!nodeGL) nodeGL = (renderer && ((renderer.getContext && renderer.getContext()) || (renderer.backend && renderer.backend.gl))) || null
                // #9257: the net's read was structurally blind — the 16-byte
                // buffer made every 4x4 RGBA read INVALID_OPERATION, and the
                // stashed node context could throw or answer NaN coords while
                // the canvas's own context read the true buffer. Try each
                // candidate at the CORRECT size and believe only a read that
                // answers error-free; a black buffer then heals through the
                // one refuge path. No working readback stays blind — never
                // guess, never false-heal.
                // #9257: the CANVAS context goes first — it is the surface the
                // compositor presents, and the layer the void lives in. The
                // stashed node context can answer a DIFFERENT buffer (measured:
                // lit gray where the canvas read exact black on the void
                // machine), so a node-first read sees a lit frame and never
                // heals the present the player actually gets.
                const cands = [glCanvas.getContext('webgl2'), glCanvas.getContext('webgl'), nodeGL]
                let glc = null
                let buf = null
                for (const c of cands) {
                    if (!c || !c.readPixels || !c.drawingBufferWidth || (c.isContextLost && c.isContextLost())) continue
                    const b = new Uint8Array(4 * 4 * 4)
                    try {
                        // clear any error three's own calls left pending — the
                        // post-read check must answer for THIS read alone
                        if (c.getError) c.getError()
                        c.readPixels(Math.floor(c.drawingBufferWidth / 2) - 2, Math.floor(c.drawingBufferHeight / 2) - 2, 4, 4, c.RGBA, c.UNSIGNED_BYTE, b)
                        if (c.getError && c.getError() !== 0) continue
                        glc = c; buf = b; break
                    } catch { /* next candidate */ }
                }
                if (!glc) return
                if (glc.isContextLost && glc.isContextLost()) { healIfNeeded('lost GL context') ; return }
                // #9257: RGB only — the old sum included alpha, so a frame of
                // opaque black ((0,0,0,255) per pixel — exactly what a dead
                // light rig presents) summed to 16x255 and never read as a
                // black frame. Alpha is not light.
                let lum = 0
                for (let i = 0; i < buf.length; i += 4) lum += buf[i] + buf[i + 1] + buf[i + 2]
                // #9257 round 8: the accumulator WAS the fifth blind layer.
                // `lum === 0 && ++blackRuns >= 2` with `else blackRuns = 0`
                // reset the run on every sub-threshold BLACK read, so the
                // counter oscillated 0->1->0 and could never reach 2 — the
                // law never fired on any machine (measured end-to-end: forced
                // void, nine consecutive lum-0 beats from pixelHeartbeat,
                // zero heals). Accumulate on black, reset only on light —
                // the census net's proven shape, same designed 2-beat rule.
                if (lum === 0) {
                    if (++blackRuns >= 2) healIfNeeded('black frames')
                } else blackRuns = 0
            } catch { /* no readback available */ }
        }

        const loop = (now) => {
            raf = requestAnimationFrame(loop)
            acc += Math.min(now - last, 250); last = now
            if (contractHoldsLoop()) { acc = 0 } else {
                while (acc >= 1000 / 60) {
                    acc -= 1000 / 60
                    if (!pausedRef.current) tickWorld(st.screen === 'race')
                    if (!pausedRef.current && st.screen === 'attract') attractStickTick()
                    updateCamera()
                }
            }
            syncMeshes()
            // heat shimmer on the sunset (#471 item 1)
            const sh = 1 + Math.sin(g.tick * 0.05) * 0.045
            sunGlow.scale.set(84 * sh, 84 * sh, 1)
            sunDisc.scale.set(24 * (2 - sh), 24 * (2 - sh), 1)
            // #1867: the windmill wheel turns with the world clock (tick-driven
            // presentation — pauses with the sim, identical on replay).
            if (landmarkWheel) landmarkWheel.rotation.z = g.tick * 0.014
            if (ready && renderer) {
                radialAmt.value = g.karts[0].boostT > 0 ? 0.32 + g.karts[0].boostTier * 0.26 : 0
                try {
                    if (post && post.renderAsync) post.renderAsync().catch(onRenderFail)
                    else if (post) post.render()
                    else if (renderer.renderAsync) renderer.renderAsync(scene, camera).catch(onRenderFail)
                    else renderer.render(scene, camera)
                } catch { onRenderFail() }
                pixelHeartbeat()
                presentHeartbeat()
                if (probeWant.on) frameProbeTick()
            }
            paintBloom()
            drawHud()
            if (st.screen === 'attract') drawAttract()
            if (st.screen === 'end') drawEnd()
            if (st.screen === 'cupbreak') drawCupBreak()
            if (st.screen === 'cupfinal') drawCupFinal()
        }

        const cycleCourse = (dir) => {
            const i = Math.max(0, COURSES.findIndex((c) => c.id === COURSE.id))
            selectCourse(COURSES[(i + dir + COURSES.length) % COURSES.length].id)
            buildTrackMeshes()
            applyCourseTint()
            buildHorizon()
            Object.assign(g, makeGame(0))
            st.endT = 0
            prevPlace = g.karts[0].place
            camA = g.karts[0].a
            camLift = 0
            // #7914 item 1: fresh race, fresh delta baseline (and no stale beat
            // pulse hanging over the new lap plate)
            paceLapStart = -1; paceBase = 0; bestFlashAt = -99
            goOff = false; goWent = false // scout 2026-12-18: the GO! latch is per-run; round 7: the opened-witness is per-run
            finalAt = -99; finalDrawn = false // scout round 21 (#11463): the FINAL LAP callout is per-run too
            sparks.clear(); dust.clear(); streaks.clear()
            selPress.dir = dir
            selPress.t = performance.now()
            audioController.playTone(540 + dir * 120, 0.06, 'square', 0.07)
        }

        // #794: the stick cycles the circuit on the title too (same law as the
        // retro twin's #534): one push past the dead zone steps one course, and
        // it re-arms only when the stick returns to centre — one flick is one
        // step, a hold does not spin the pack. The d-pad already cycles via the
        // Arrow keys kd handles on attract.
        let stickArm = 0
        const STICK_ON = 0.35, STICK_OFF = 0.10
        const attractStickTick = () => {
            if (st.screen !== 'attract') { stickArm = 0; return }
            const x = padState.x
            if (stickArm === 0) {
                if (x <= -STICK_ON) { stickArm = -1; cycleCourse(-1) }
                else if (x >= STICK_ON) { stickArm = 1; cycleCourse(1) }
            } else if (stickArm === -1 ? x > -STICK_OFF : x < STICK_OFF) stickArm = 0
        }

        const resetTo = (screen) => {
            // #1473: honor ?seed=N at race start so a filed feedback report's seed
            // replays this exact field (attract/reset-to-title keeps seed 0).
            const pin = screen === 'race' ? seedFromQuery() : null
            Object.assign(g, makeGame(pin != null ? pin >>> 0 : 0))
            st.screen = screen; screenRef.current = screen
            st.plan = screen === 'attract'
            st.endT = 0
            setWatching(false) // #1637: the old route ends with the old run
            setAttractUi(screen === 'attract')
            prevPlace = g.karts[0].place
            camA = g.karts[0].a
            camLift = 0
            // #7914 item 1: fresh race, fresh delta baseline (and no stale beat
            // pulse hanging over the new lap plate)
            paceLapStart = -1; paceBase = 0; bestFlashAt = -99
            goOff = false; goWent = false // scout 2026-12-18: the GO! latch is per-run; round 7: the opened-witness is per-run
            finalAt = -99; finalDrawn = false // scout round 21 (#11463): the FINAL LAP callout is per-run too
            sparks.clear(); dust.clear(); streaks.clear()
            setPadOn(screen === 'race')
        }
        resetToRef.current = resetTo // #10560 scout: the JSX pause sheet calls ride the ref (TidalRush #9267 law)

        // #7660: arm/disarm the COMET CUP from the title (C key or the badge) —
        // GP's #1737 law: toggling resets the cup, the badge keeps its state.
        const toggleCup = () => {
            cupOn = !cupOn
            cup = makeCup()
            audioController.playTone(cupOn ? 720 : 420, 0.07, 'square', 0.08)
        }
        // One leg of the grand prix. Leg 1 rides resetTo's seed law so ?seed=N
        // still pins the field; later legs extend the seed by the race index —
        // deterministic, so the whole cup replays from the base seed. HD rides
        // the cup's course through the full 3D rebuild (meshes, tint, horizon)
        // the way cycleCourse does — the track is geometry here, not just data.
        const startCupRace = () => {
            selectCourse(CUP.courses[Math.min(cup.raceIdx, CUP_RACES - 1)])
            buildTrackMeshes()
            applyCourseTint()
            buildHorizon()
            if (cup.raceIdx === 0) {
                cupSeed0 = (seedFromQuery() ?? 0) >>> 0
                resetTo('race')
                return
            }
            Object.assign(g, makeGame((cupSeed0 + cup.raceIdx) >>> 0))
            st.screen = 'race'; screenRef.current = 'race'
            st.endT = 0
            // #10191 (scout r7): the seat rides the cup — the break carried it (the
            // flip releases only on the final panel / the single race), so a WATCHing
            // player's next leg launches seated and the toast + lit pill re-arm over
            // the launch. st.plan is whatever the player left it: took the wheel or
            // toggled Y off mid-leg and it is false here — nobody is re-seated.
            setAttractUi(false)
            prevPlace = g.karts[0].place
            camA = g.karts[0].a
            camLift = 0
            // #7914 item 1: fresh race, fresh delta baseline (and no stale beat
            // pulse hanging over the new lap plate)
            paceLapStart = -1; paceBase = 0; bestFlashAt = -99
            goOff = false; goWent = false // scout 2026-12-18: the GO! latch is per-run; round 7: the opened-witness is per-run
            finalAt = -99; finalDrawn = false // scout round 21 (#11463): the FINAL LAP callout is per-run too
            sparks.clear(); dust.clear(); streaks.clear()
            setPadOn(true)
            audioController.playSweep(300, 700, 0.12, 'square', 0.07)
        }

        tapRef.current = (e) => {
            if (pausedRef.current) return
            if (st.screen === 'attract') {
                // #794: the title is a control surface — a tap on a chevron
                // button cycles the pick, a tap anywhere else (name, prompt,
                // sky) races it. Same hit test as the 2D twin (#534).
                const G = selGeomRef.current
                const rect = glCanvas.getBoundingClientRect()
                if (G && e && rect.width > 0 && rect.height > 0) {
                    const cx = (e.clientX - rect.left) / rect.width * cssW
                    const cy = (e.clientY - rect.top) / rect.height * cssH
                    // #7660: the cup badge is its own target (GP's #1737 law) —
                    // checked before the chevrons, in the free band under them.
                    if (cupBadgeHit(hdBade(), cx, cy)) { audioController.init(); toggleCup(); return }
                    const hit = selectorHit(G, cx, cy)
                    if (hit === -1) { audioController.init(); cycleCourse(-1); return }
                    if (hit === 1) { audioController.init(); cycleCourse(1); return }
                }
                audioController.init()
                if (cupOn) startCupRace(); else resetTo('race')
            }
            else if (st.screen === 'race') {
                // #10560 scout: the stall band IS a door — a tap on the drawn
                // band opens the pause sheet (RESTART RACE / QUIT TO TITLE).
                // On touch this is the only reachable sheet; the drawn rect is
                // the contract rect (#7910 law), so only a drawn band taps.
                const K = hudRects.stuck
                const rect = glCanvas.getBoundingClientRect()
                if (stuckDrawn && K && e && rect.width > 0 && rect.height > 0) {
                    const cx = (e.clientX - rect.left) / rect.width * cssW
                    const cy = (e.clientY - rect.top) / rect.height * cssH
                    if (cx >= K.x && cx <= K.x + K.w && cy >= K.y && cy <= K.y + K.h) {
                        pausedRef.current = true; setPaused(true)
                    }
                }
            }
            else if (st.screen === 'end' && performance.now() - (st.endAt || 0) > 400) resetTo('attract')
            // #7660: the cup panels advance on the same 400 ms dismissal law as
            // the end screen — the break walks the next leg, the final resets
            // the cup and rides home (the badge stays armed, GP's law).
            else if ((st.screen === 'cupbreak' || st.screen === 'cupfinal') && performance.now() - (st.endAt || 0) > 400) {
                if (st.screen === 'cupbreak') startCupRace()
                else { cup = makeCup(); resetTo('attract') }
            }
        }

        const kd = (e) => {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyX', 'KeyS', 'KeyZ', 'KeyR'].includes(e.code)) e.preventDefault()
            if (e.code === 'Question' || e.key === '?') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (pausedRef.current) return
            if (st.screen === 'attract') {
                if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { cycleCourse(e.code === 'ArrowRight' ? 1 : -1); return }
                // #7660: C arms/disarms the grand prix from the title (GP's
                // #1737 key law) — the race's drift-C and the title never share
                // a screen, so one key carries both without a conflict.
                if (e.code === 'KeyC') { audioController.init(); toggleCup(); return }
                audioController.init()
                // #9186 scout: the attract's green pill promises `Y — WATCH THE
                // PROVEN ROUTE` and the ▶ button seats the prover in one tap —
                // but a bare Y fell through to the manual start below and
                // dropped the reader into a blind race. Seat AFTER the reset:
                // resetTo('race') wipes st.plan, so seating before it dies.
                if (isWatchKey(e)) {
                    if (cupOn) startCupRace(); else resetTo('race')
                    st.plan = true
                    setWatching(true)
                    playWatchStart()
                    return
                }
                if (cupOn) startCupRace(); else resetTo('race')
                return
            }
            if (st.screen === 'end') {
                st.endT++
                if (performance.now() - (st.endAt || 0) > 400) resetTo('attract')
                return
            }
            // #7660: the cup panels — same 400 ms dismissal law as the end
            // screen; the break walks the next leg, the final resets the cup.
            if (st.screen === 'cupbreak' || st.screen === 'cupfinal') {
                st.endT++
                if (performance.now() - (st.endAt || 0) > 400) {
                    if (st.screen === 'cupbreak') startCupRace()
                    else { cup = makeCup(); resetTo('attract') }
                }
                return
            }
            // #1637 WATCH: Y seats the certified autopilot (the same decide that
            // wins the harness GPs and drives the attract demo — st.plan is that
            // drive flag); any driving key takes the wheel back mid-race.
            if (isWatchKey(e)) { st.plan = !st.plan; setWatching(st.plan); if (st.plan) playWatchStart(); else playWatchStop(); return }
            if (st.plan && isTakeoverKey(e)) { st.plan = false; setWatching(false); playWatchStop() }
            keys[e.code] = true
        }
        const ku = (e) => { keys[e.code] = false }
        window.addEventListener('keydown', kd)
        window.addEventListener('keyup', ku)
        raf = requestAnimationFrame(loop)

        const unmount = mountDbg({
            title: 'COMET DRIFT HD',
            getState: () => {
                const P = g.karts[0]
                return [
                    `screen ${st.screen}  phase ${g.phase}  end ${g.end}  gpu ${backendName}`,
                    `pos ${P.place}/${g.karts.length}  lap ${P.lap}/${LAPS}  v ${P.v.toFixed(2)}`,
                    `drift ${P.driftT} charge ${Math.round(P.charge)}  boost ${P.boostT}/tier ${P.boostTier}  spin ${P.spinT}`,
                    `sparks ${sparks.aliveCount} dust ${dust.aliveCount} streaks ${streaks.aliveCount}  fov ${camera.fov.toFixed(1)}  tick ${g.tick}`,
                    ...(cupOn ? [`cup ARMED  leg ${Math.min(cup.raceIdx + 1, CUP_RACES)}/${CUP_RACES}  leader ${leaderName(cup) || '--'}`] : []),
                ]
            },
            actions: [
                { label: 'teleport to grid', run: () => { const P = g.karts[0]; const p = T.pts[2]; P.x = p.x; P.y = p.y; P.idx = 2; P.hint = 2; P.a = p.a; return 'ok' } },
                { label: 'gold turbo', run: () => { g.karts[0].boostT = 90; g.karts[0].boostTier = 2; return 'gold' } },
                { label: 'instant lap', run: () => { const P = g.karts[0]; P.lap = Math.min(LAPS - 1, P.lap + 1); return `lap ${P.lap}` } },
                { label: 'skip countdown', run: () => { g.count = 1; return 'go' } },
            ],
        })

        window.__cometHDTest = {
            game: () => g,
            // ---- QA probes for #8986 (the run-off slab) ----
            // rayAt: cast from the chase camera through a screen point (NDC in,
            // -1..1) and answer the hits — ancestor chain, material, world
            // position — so a prop gets NAMED instead of guessed. darkScan:
            // every near-black opaque mesh in the scene, chain + world pos.
            rayAt: (nx, ny) => {
                const rc = new THREE.Raycaster()
                rc.setFromCamera({ x: nx, y: ny }, camera)
                return rc.intersectObjects(scene.children, true).slice(0, 4).map((h) => {
                    const chain = []
                    for (let o = h.object; o; o = o.parent) chain.push(o.name || o.type)
                    // #10447: full-chain visibility — three's Raycaster does not
                    // skip hidden meshes, so without this flag a census reads
                    // already-culled props as the occluders that own the frame.
                    let vis = true
                    for (let o = h.object; o; o = o.parent) if (!o.visible) { vis = false; break }
                    const ms = Array.isArray(h.object.material) ? h.object.material : [h.object.material]
                    const m = (h.face && ms[h.face.materialIndex]) || ms[0]
                    return {
                        chain: chain.reverse().join('/'),
                        name: h.object.name || h.object.type,
                        ph: h.object.userData.ph ? (h.object.userData.phId || 'ph') : null,
                        mat: m ? `${m.type} #${m.color ? m.color.getHexString() : '--'} op${m.opacity ?? 1}${m.transparent ? ' T' : ''}` : null,
                        at: [h.point.x.toFixed(1), h.point.y.toFixed(1), h.point.z.toFixed(1)],
                        dist: Math.round(h.distance),
                        vis,
                    }
                })
            },
            // #10447: the near-eye census — every RENDERED mesh (visible chain)
            // whose world bounding box sits within `radius` of the chase
            // camera: chain, name, material hex, box distance, and the NDC of
            // the box centre with an on-screen flag. The occlusion gate reads
            // it — off-course, the eye's corridor must hold the kart and the
            // road, not a scenery family the cull loop never sees.
            nearEye: (radius = 20) => {
                const out = []
                const box = new THREE.Box3()
                const v = new THREE.Vector3()
                const cp = camera.position
                scene.traverse((o) => {
                    if (!o.isMesh || !o.geometry) return
                    let vis = true
                    for (let p = o; p; p = p.parent) if (!p.visible) { vis = false; break }
                    if (!vis) return
                    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
                    box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
                    const dx = Math.max(box.min.x - cp.x, 0, cp.x - box.max.x)
                    const dy = Math.max(box.min.y - cp.y, 0, cp.y - box.max.y)
                    const dz = Math.max(box.min.z - cp.z, 0, cp.z - box.max.z)
                    const d = Math.hypot(dx, dy, dz)
                    if (d > radius) return
                    v.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2)
                    v.project(camera)
                    const chain = []
                    for (let p = o; p; p = p.parent) chain.push(p.name || p.type)
                    const ms = Array.isArray(o.material) ? o.material : [o.material]
                    const m = ms[0]
                    out.push({
                        chain: chain.reverse().join('/'),
                        name: o.name || o.type,
                        mat: m && m.color ? `#${m.color.getHexString()}` : null,
                        dist: Math.round(d * 10) / 10,
                        ndc: [Math.round(v.x * 100) / 100, Math.round(v.y * 100) / 100],
                        on: v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1,
                    })
                })
                out.sort((a, b) => a.dist - b.dist)
                return out.slice(0, 24)
            },
            darkVis: () => {
                // sRGB-space dark filter (getHexString is sRGB; the Color
                // channels are linear and would mis-rank mid-greens), then
                // project each hit to screen and raycast through its centre
                // so the answer says what the PLAYER sees at that pixel.
                const out = []
                const v = new THREE.Vector3()
                const rc = new THREE.Raycaster()
                scene.traverse((o) => {
                    if (!o.isMesh || !o.material) return
                    const ms = Array.isArray(o.material) ? o.material : [o.material]
                    const m = ms.find((mm) => mm.color)
                    if (!m) return
                    const hex = m.color.getHexString()
                    const sum = parseInt(hex.slice(0, 2), 16) + parseInt(hex.slice(2, 4), 16) + parseInt(hex.slice(4, 6), 16)
                    if (sum > 120) return
                    o.getWorldPosition(v)
                    const world = v.clone()
                    v.project(camera)
                    const rec = { hex, op: m.opacity ?? 1, name: o.name || o.type, ph: o.userData.ph ? (o.userData.phId || 'ph') : null, world: [Math.round(world.x * 10) / 10, Math.round(world.y * 10) / 10, Math.round(world.z * 10) / 10], ndc: [Math.round(v.x * 100) / 100, Math.round(v.y * 100) / 100], vis: v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 }
                    if (o.geometry && !o.geometry.boundingBox) o.geometry.computeBoundingBox()
                    if (o.geometry && o.geometry.boundingBox) {
                        const s = o.geometry.boundingBox
                        rec.size = [Math.round((s.max.x - s.min.x) * 10) / 10, Math.round((s.max.y - s.min.y) * 10) / 10, Math.round((s.max.z - s.min.z) * 10) / 10]
                    }
                    if (rec.vis) {
                        rc.setFromCamera({ x: v.x, y: v.y }, camera)
                        const h = rc.intersectObjects(scene.children, true)[0]
                        if (h) {
                            const chain = []
                            for (let p = h.object; p; p = p.parent) chain.push(p.name || p.type)
                            const hm = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material
                            rec.hit = { chain: chain.reverse().join('/'), mat: hm ? `${hm.type} #${hm.color ? hm.color.getHexString() : '--'}` : null, dist: Math.round(h.distance) }
                        }
                    }
                    out.push(rec)
                })
                return out
            },
            // ---- QA probe for CometDriftHD#1 (the run-off slab) ----
            // slabVis: every BEAM-SHAPE mesh in the scene (world bbox >= 2u
            // long horizontally, <= 1.5u tall — the scout's "horizontal beam"
            // class), each projected to screen and centre-raycast so the answer
            // says what the PLAYER sees at that pixel. No luma filter: the
            // slab reads dark under the live lighting (a 0x565c66 board at
            // dusk/noon-shadow passes no sRGB filter), so the census is by
            // shape, and rayAt names the prop from the hit chain.
            slabVis: () => {
                const out = []
                const v = new THREE.Vector3()
                const rc = new THREE.Raycaster()
                const box = new THREE.Box3()
                scene.traverse((o) => {
                    if (!o.isMesh || !o.geometry) return
                    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
                    const gb = o.geometry.boundingBox
                    if (!gb) return
                    box.copy(gb).applyMatrix4(o.matrixWorld)
                    const sx = box.max.x - box.min.x
                    const sy = box.max.y - box.min.y
                    const sz = box.max.z - box.min.z
                    const longH = Math.max(sx, sz)
                    if (longH < 2 || sy > 1.5) return
                    o.getWorldPosition(v)
                    const world = v.clone()
                    v.project(camera)
                    const rec = {
                        name: o.name || o.type,
                        world: [Math.round(world.x * 10) / 10, Math.round(world.y * 10) / 10, Math.round(world.z * 10) / 10],
                        size: [Math.round(sx * 10) / 10, Math.round(sy * 10) / 10, Math.round(sz * 10) / 10],
                        ndc: [Math.round(v.x * 100) / 100, Math.round(v.y * 100) / 100],
                        vis: v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1,
                    }
                    const ms = Array.isArray(o.material) ? o.material : [o.material]
                    const m = ms[0]
                    if (m && m.color) rec.hex = m.color.getHexString()
                    if (rec.vis) {
                        rc.setFromCamera({ x: v.x, y: v.y }, camera)
                        const h = rc.intersectObjects(scene.children, true)[0]
                        if (h) {
                            const chain = []
                            for (let p = h.object; p; p = p.parent) chain.push(p.name || p.type)
                            const hm = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material
                            rec.hit = { chain: chain.reverse().join('/'), mat: hm && hm.color ? hm.color.getHexString() : null, dist: Math.round(h.distance) }
                        }
                    }
                    out.push(rec)
                })
                return out
            },
            // ---- QA probes for #5780 (drift-rubber fold) ----
            foldRubber, // drain g.rubberDelta onto the DataTexture exactly like tickWorld does
            rubberCensus: () => {
                const d = rubberData
                let painted = 0, mapPainted = 0, minA = 255, maxA = 0
                for (let i = 3; i < d.length; i += 4) {
                    const a = d[i]
                    if (a > 0) {
                        painted += 1
                        if (a < minA) minA = a
                        if (a > maxA) maxA = a
                    }
                }
                const rm = g.rubber
                if (rm instanceof Map) {
                    for (const key of rm.keys()) {
                        const off = key * 4
                        if (off < 0 || off + 3 >= d.length) continue
                        if (d[off + 3] > 0) mapPainted += 1
                    }
                }
                return {
                    cells: rm instanceof Map ? rm.size : -1,
                    mapPainted,
                    painted,
                    minA: painted ? minA : 0,
                    maxA,
                    pending: g.rubberDelta ? g.rubberDelta.length : -1,
                }
            },
            simulateDeviceLoss: () => {
                const gl = nodeGL || (renderer && ((renderer.getContext && renderer.getContext()) || (renderer.backend && renderer.backend.gl))) || glCanvas.getContext('webgl2') || glCanvas.getContext('webgl')
                const ext = gl && gl.getExtension('WEBGL_lose_context')
                if (!ext) return false
                ext.loseContext()
                return true
            },
            hasNodeGL: () => !!nodeGL,
            gpuProbe: () => ({ hadGpu: bootHadGpu, backend: backendName, nodeGL: !!nodeGL, lostArmed: glLostArmed }),
            wantProbe: (v) => { probeWant.on = !!v; if (!v) lastProbe = null; return probeWant.on },
            frameProbe: () => lastProbe,
            keys,
            screen: () => st.screen,
            // #10094: the end-card field table as drawn — order, names, the
            // lead/mine flags and each row's text, for the endcheck to pin.
            endBoard: () => fieldBoard(),
            endGeom: () => endGeomOf(),
            // #10187: the LAP plate AS DRAWN this frame — the frozen end-screen
            // clock is proved against this string (the endcheck samples it
            // twice, 30+ ticks past the flag) and its pixels via hudPixel.
            plate: () => plateOf(),
            // #1637 WATCH probes: is the prover driving, did it blip, and what
            // does the race look like from the watcher's seat.
            watching: () => !!st.plan && screenRef.current === 'race',
            watchSfx: watchSfxLog,
            probe: () => {
                const P = g.karts[0]
                return { tick: g.tick, score: Math.round(P.lap * T.len + T.pts[P.idx].s), len: T.len, lap: P.lap, place: P.place, phase: g.phase, done: !!g.end, v: Math.round(P.v * 100) / 100 }
            },
            ready: () => ready,
            backend: () => backendName,
            // #9257: the presented-frame census — what the void net sees.
            // armed: the captureStream witness has decoded frames; last: the
            // latest lower-band census; runs: consecutive near-black samples;
            // healed: the census ever triggered a rebuild.
            presentCensus: () => ({ backend: backendName, armed: !!(presentVid && presentVid.videoWidth), last: presentLast, runs: presentRuns, healed: healedFromPresent }),
            view: () => ({ w: cssW, h: cssH, dpr }),
            hud: () => ({ ...hudRects, safeTop }),
            // scout 2026-12-20 (#9347): the attract preview's contract — the
            // seat rect AS DRAWN this frame; the gates sample its pixels.
            attractPrev: () => ({ drawn: prevDrawn, rect: prevRect }),
            attract: () => attractLayout(hs(), cssW, cssH, st.top.length, COURSE.name.length, hudTop(safeTop)),
            selector: () => {
                const G = selGeomRef.current
                if (!G) return null
                const r = glCanvas.getBoundingClientRect()
                return { ...G, ox: r.left, oy: r.top, vw: r.width, vh: r.height,
                    pressDir: selPress.dir, pressFresh: performance.now() - selPress.t < 200 }
            },
            // #7683: the HUD overlay's pixels AS DRAWN (a 2D canvas — readable
            // any time, unlike the GL canvas). The seat gates sample exactly
            // where the selector band and the chevron boxes ride; css-px in,
            // rgba out.
            hudPixel: (x, y) => {
                const d = hctx.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data
                return { r: d[0], g: d[1], b: d[2], a: d[3] }
            },
            // #7927: the lesson as DRAWN — t is the law's own countdown,
            // drawn is this frame's gate, rect the contract geometry (base
            // included) the pixel samples must answer to (#7910's one-geometry law).
            zigLesson: () => ({ t: g.zigHintT, drawn: zigDrawn, rect: hudRects.zig }),
            // #8751: the stall lesson's contract — countdown, AS DRAWN this
            // frame, and the rect the gates sample.
            stuckLesson: () => ({ t: g.stuckHintT, drawn: stuckDrawn, rect: hudRects.stuck }),
            // #10580: the sightline law's seat read — which arch slabs the
            // eye-to-kart sightline is hiding this tick (empty off-gulch), with
            // each slab's world centre so a gate can seat poses off the arch
            // itself instead of off a remembered number.
            landmarkSight: () => landmarkSight.map((m) => {
                const b = m.userData.sightBox
                return {
                    name: m.name, vis: m.visible,
                    c: b ? [(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2] : null,
                }
            }),
            // #10604: the burial law's per-frame verdicts — the gate witness.
            // offSight is the two-column gate (the kart's OR the eye's lat
            // past the clamp band); each mesh carries which half decided it
            // (seg / fan / inside / rides; null when the law is off). The
            // stall gate names the rides-guard invariant; the escape gate
            // names the eye column that kept the law on while the kart's own
            // lat fell back on-course.
            sightDiag: () => ({
                on: sightFacts.on, offSight: sightFacts.offSight,
                eyeLat: Math.round(sightFacts.eyeLat), kartLat: Math.round(sightFacts.kartLat),
                clampPx,
                // #13431: the kart's own floor — the same down-ray the rides
                // guard casts, but scene-wide, so the gate can prove the
                // contact test is alive even when the floor is not a cull-list
                // mesh (null = the ray found nothing under the kart).
                surface: (() => {
                    const P = g.karts[0]
                    if (!P) return null
                    const rc = new THREE.Raycaster()
                    rc.set(new THREE.Vector3(P.x * S, liftAt(P) + 1.2, P.y * S), new THREE.Vector3(0, -1, 0))
                    rc.far = 30
                    rc.camera = camera // Sprite.raycast dereferences raycaster.camera
                    const h = rc.intersectObjects(scene.children, true)[0]
                    return h ? (h.object.name || h.object.type) : null
                })(),
                meshes: landmarkSight.map((m) => {
                    const f = m.userData.sightF
                    return {
                        name: m.name, vis: m.visible, terrain: !!m.userData.sightTerrain,
                        seg: f ? f.seg : null, fan: f ? f.fan : null,
                        inside: f ? f.inside : null, rides: f ? f.rides : null,
                    }
                }),
            }),
            // #10102: the wrong-way band's contract — the sim's tick counter,
            // AS DRAWN this frame, and the rect the gates sample (#7910 law).
            wrongLesson: () => ({ t: g.karts[0].wrongT, drawn: wrongDrawn, rect: hudRects.wrong }),
            gapReadout: () => ({ drawn: gapDrawn, rect: hudRects.gap }),
            // #11630: the defend tell as drawn — the window, the named rival
            // and the drawn rect, so the gate samples the same geometry the
            // player sees (#7910 one-geometry law).
            defend: () => ({ drawn: defendDrawn, name: defendName, gapPx: Math.round(defendGapPx), rect: hudRects.defend }),
            // scout 2026-12-18: the GO! contract — drawn this frame, and the
            // latch that says whether an off-race frame ever wanted it.
            go: () => ({ drawn: goDrawn, off: goOff, went: goWent }),
            // scout round 21 (#11463): the FINAL LAP contract — drawn this
            // frame, and the tick that opened the window (per-run clock).
            finalLap: () => ({ drawn: finalDrawn, at: finalAt }),
            setStick: (v) => { setStick(Number(v) || 0, 0); return padState.x },
            courseIds: () => COURSES.map((c) => c.id),
            press: (k) => { keys[k] = true; setTimeout(() => { keys[k] = false }, 150) },
            setPlan: (v) => { st.plan = !!v },
            // #13191: the certified brain's per-tick decision, exposed so the
            // check can drive through the game's OWN key path — the brain's
            // output leaves the page as dispatched keydowns (the
            // VirtualControls law) with st.plan false: a hand-driven race is
            // what the best-lap ledger must bank, and the seat no longer
            // drives it for the check.
            decide: () => decide(g),
            // #8535: the chain-readout surface — the census (who paid), the
            // readout state AS DRAWN (the one-geometry law: drawHud seats the
            // pops and this answers from the same skyBase), and a test seat
            // that injects a pay exactly like the drain does.
            linkCensus: () => ({ player: linkCensP, rivals: linkCensR, lastWho: linkWho, lastN: linkN }),
            // #10895: the tier-climb voice's census — the #8535 idiom applied
            // to the `tier` event, so the gate can count the handler's own
            // fires against the live race's tier-event log.
            tierVoices: () => tierCens,
            readout: () => ({
                playerLive: st.screen !== 'attract' && linkN > 0 && g.tick - linkAt < 55,
                playerLabel: `LINK x${linkN}!`,
                rivalLive: st.screen !== 'attract' && rLinkN > 0 && g.tick - rLinkAt < 55,
                rivalLabel: `${rLinkWho} LINK x${rLinkN}!`,
                playerBase: skyBase(callActive()), rivalBase: skyBase(callActive()) + Math.round(16 * hs()),
            }),
            forceLink: (who, n) => {
                linkWho = who
                if (who === 'COMET') { linkCensP++; linkAt = g.tick; linkN = Math.max(1, Number(n) || 1) }
                else { linkCensR++; rLinkAt = g.tick; rLinkN = Math.max(1, Number(n) || 1); rLinkWho = who }
                return g.tick - linkAt
            },
            course: () => COURSE.id,
            // #7660: the cup probe — the check drives real KeyC/tap events and
            // reads the logical state (GP's cometcupplay reads t.cup() the same
            // way: the picture must match the classification).
            cup: () => ({
                on: cupOn, raceIdx: cup.raceIdx, done: cupDone(cup), leader: leaderName(cup),
                pts: { ...cup.pts },
                standings: standings(cup),
                results: cup.results.map((r) => ({ course: r.course, top: r.board[0].name })),
            }),
            // #7660: the badge geometry as DRAWN — the check samples exactly
            // where the pill rides (the picture must match the logical state).
            cupBadge: () => hdBade(),
            setCourse: (id) => { selectCourse(id); buildTrackMeshes(); applyCourseTint(); buildHorizon(); Object.assign(g, makeGame(0)); camA = g.karts[0].a; return COURSE.id },
            cycleCourse: (dir) => { cycleCourse(dir | 0); return COURSE.id },
            best: () => st.best,
            // #8285: the cull law as DRAWN — how many prop groups the
            // near-camera law hides this tick, and the camera in px
            // track-space the law was asked about.
            cullProbe: () => {
                if (!propsGroup) return { culled: -1, props: -1, cam: null }
                let culled = 0; let props = 0
                for (const ch of propsGroup.children) {
                    if (!ch.userData.cull) continue
                    props += 1
                    if (!ch.visible) culled += 1
                }
                return { culled, props, cam: [Math.round(camera.position.x / S), Math.round(camera.position.z / S)] }
            },
            // #8572: the camera-seat probe the phone audit's buried-frame law
            // reads. The eye's track-space column (nearest point, lateral,
            // surface class), the road / plateau / wall-top heights under that
            // column, and the live projection facts (aspect MUST equal the
            // viewport's; fov carries the crest/dip punch). Pure read —
            // nothing here moves the camera or the world.
            cameraSeat: () => {
                const P = g.karts[0]
                const n = surfaceAt(camera.position.x / S, camera.position.z / S, P.hint)
                return {
                    pos: [camera.position.x, camera.position.y, camera.position.z],
                    aspect: camera.aspect,
                    fov: camera.fov,
                    view: { w: cssW, h: cssH },
                    nearest: { i: n.i, lat: Math.round(n.lat * 10) / 10, surf: n.surf },
                    roadY: elevAt(n.i) + roadRollYAt(n.i, n.lat),
                    plateauY: plateauYAt(n.i),
                    wallTopY: wallTopYAt(n.i),
                }
            },
            // #9851 scout round 3: the player kart's seat in NDC (-1..1 both
            // axes, y up) — the shake seat law's witness. The audit reads it
            // mid-shake (forceSpin), where lateral camera jitter used to throw
            // the kart out of a narrow aspect's frame.
            kartNdc: () => {
                const p = g.karts[0]
                const v = new THREE.Vector3(p.x * S, liftAt(p) + 0.6, p.y * S)
                v.project(camera)
                return { x: Math.round(v.x * 1000) / 1000, y: Math.round(v.y * 1000) / 1000 }
            },
            // #8285: seat the player kart in the run-off BESIDE a BIG
            // structure so the chase camera — which trails 273px behind the
            // kart (back 4.55u at S=1/60, fovK pinned to 0) — passes ALONGSIDE
            // the structure's footprint+margin: the scout's SANDBANK front-
            // straight escape geometry, made deterministic. The seat is SOLVED,
            // not guessed — the old seat placed the kart AT the structure's
            // track index, which strands the camera 273px behind it, outside
            // every reach (the 0-culled read). For each BIG structure (nearest
            // first): walk BACK px past it along the track, seat the kart on
            // the sand side of the wall law (lat = wallLatAt − 2; 'wall' would
            // clamp every tick and shrink lim by 24px), pin every camera input
            // (camA/fovK/crestK/dipK/shake), and verify with the renderer's
            // own camera formula that camCullHit fires at BOTH ends of the
            // fovK slide (a circle is convex — both ends in means the whole
            // slide is in). Returns the seated+verified geometry, or
            // { ok: false, tried } naming why no candidate verified.
            cullSeat: () => {
                if (!propsPlan) return false
                const big = propsPlan.filter((e) => (e.r || 60) * e.scale >= CULL_BIG_R)
                if (!big.length) return false
                big.sort((a, b) => a.off - b.off)
                const k = g.karts[0]
                const N = TRACK.N
                const BACK = 4.55 * 60       // the camera's trail in px at fovK=0
                const BACK_MAX = 4.58 * 60   // fovK ≤ 0.6 (crest/dip ≤ 0.1) — slide cap
                const tried = []
                for (const e of big) {
                    // walk BACK px past the structure along the track (wrap-safe)
                    const s0 = TRACK.pts[e.i % N].s
                    let j = -1
                    for (let w = 1; w <= N; w++) {
                        const q = TRACK.pts[(e.i + w) % N]
                        if (q.s - s0 + (q.s < s0 ? TRACK.len : 0) >= BACK) { j = (e.i + w) % N; break }
                    }
                    if (j < 0) { tried.push({ id: e.id, off: e.off, why: 'no arc' }); continue }
                    const p = TRACK.pts[j]
                    if (Math.abs(p.crest || 0) > 0.1 || Math.abs(p.dip || 0) > 0.1) { tried.push({ id: e.id, off: e.off, why: 'not flat' }); continue }
                    const lat = wallLatAt(j, e.side) - 2 // sand side of the wall law — the sim holds it
                    const ux = -Math.sin(p.a); const uy = Math.cos(p.a)
                    const sx = p.x + ux * e.side * lat
                    const sy = p.y + uy * e.side * lat
                    if (surfaceAt(sx, sy, j).surf !== 'sand') { tried.push({ id: e.id, off: e.off, why: 'not sand' }); continue }
                    const cull = { x: e.wx, z: e.wz, r: (e.r || 60) * e.scale }
                    const camAt = (back) => [sx - Math.cos(p.a) * back, sy - Math.sin(p.a) * back]
                    const [cx, cz] = camAt(BACK)
                    const [mx, mz] = camAt(BACK_MAX)
                    if (!camCullHit(cx, cz, cull) || !camCullHit(mx, mz, cull)) { tried.push({ id: e.id, off: e.off, why: 'cam outside reach' }); continue }
                    // seat: the kart, its heading, and every camera input
                    // pinned so the tick's camera is exactly (cx, cz)
                    k.x = sx; k.y = sy; k.a = p.a; k.v = 0; k.spinT = 0; k.boostT = 0
                    k.hint = j; k.idx = j
                    camA = p.a; fovK = 0; crestK = 0; dipK = 0; shake = 0; shakePeak = 0; wallPeak = 0
                    return { ok: true, id: e.id, off: e.off, side: e.side, seat: [Math.round(sx), Math.round(sy)], cam: [Math.round(cx), Math.round(cz)], wallLat: Math.round(wallLatAt(j, e.side)) }
                }
                return { ok: false, tried }
            },
            fx: () => {
                const P = g.karts[0]
                return { sparks: sparks.aliveCount, dust: dust.aliveCount, streaks: streaks.aliveCount, driftT: P.driftT, charge: Math.round(P.charge), boostT: P.boostT, spinT: P.spinT, shake: Math.round(shake * 10) / 10, shakePeak: Math.round(shakePeak * 10) / 10, wallPeak: Math.round(wallPeak * 10) / 10, v: P.v }
            },
            fxChain: () => ({ mode: chainMode, pipeline: !!post, bloom: bloomGain.value, radial: Math.round(radialAmt.value * 1000) / 1000, backend: backendName }),
            bloom2d: () => ({ mode: chainMode, on: BLOOM2D_ON && chainMode === 'bloom-2d', discs: bloomDiscsLast, frames: bloomFrames, minLuma: BLOOM2D_MIN_LUMA,
                feed: () => { const P = g.karts[0]; for (const side of [-1, 1]) { const w = wheelWorld(P, side, 0.5); streaks.spawn(w.x, liftAt(P) + 0.13, w.z, -w.fx * 0.05, 0.018, -w.fz * 0.05, 12, 0xffd23c, 0.34) } return streaks.aliveCount },
                pixels: (() => { try { const d = bctx.getImageData(0, 0, bloomEl.width, bloomEl.height).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; return s } catch { return -1 } })() }),
            shadowBlob: () => {
                const sh = kartMeshes[0].shadow
                const haloN = sh.userData.halo
                const coreN = sh.userData.core
                const az = sh.rotation.y + haloN.rotation.y
                return {
                    parts: sh.children.length, rotY: Math.round(sh.rotation.y * 1000) / 1000,
                    haloAz: Math.round(az * 1000) / 1000,
                    stretch: Math.round(haloN.scale.z * 100) / 100,
                    core: Math.round(coreN.material.opacity * 1000) / 1000,
                    halo: Math.round(haloN.material.opacity * 1000) / 1000,
                }
            },
            ghost: (i = 0) => {
                const km = kartMeshes[i]
                if (!km || !km.ghost) return null
                const gN = km.ghost
                return {
                    visible: gN.visible,
                    mats: km.ghostMats.length,
                    pos: [gN.position.x.toFixed(2), gN.position.y.toFixed(3), gN.position.z.toFixed(2)],
                    rot: [gN.rotation.x.toFixed(3), gN.rotation.y.toFixed(3), gN.rotation.z.toFixed(3)],
                    scaleY: Math.round(gN.scale.y * 1000) / 1000,
                    stretchZ: Math.round(gN.scale.z * 1000) / 1000,
                    opacity: km.ghostMats.length ? Math.round(km.ghostMats[0].opacity * 1000) / 1000 : 0,
                }
            },
            mesaShadows: () => {
                const gN = horizonGroup.children.find((c) => c.name === 'mesaShadows')
                if (!gN || !gN.children.length) return null
                return { quads: gN.children.length, opacity: Math.round(gN.children[0].material.opacity * 1000) / 1000 }
            },
            sandState: () => (wear ? { ...scarStats(wear), sim: simStats(wear), sink: SAND_WEAR.sink, dark: SAND_WEAR.dark, decay: SAND_WEAR.decay, lip: SAND_WEAR.lip, meshes: sandMeshes.length } : null),
            stampDust: () => { const c = stampDustPuffs; stampDustPuffs = 0; return c },
            brakeGlow: () => Math.round((kartMeshes[0].m.userData.brakeMat?.emissiveIntensity ?? -1) * 100) / 100,
            stars: () => {
                // #9952: read the ACTIVE field — quads once the WebGPU swap ran
                const src = starQuadMode && starQuads ? starQuads : starMesh
                const c = src && src.geometry.getAttribute('color')
                const p = src && src.geometry.getAttribute('position')
                return {
                    count: starDefs.length,
                    upper: starDefs.every((d) => d.dir[1] >= 0.55),
                    radius: p ? Math.round(Math.hypot(p.getX(0), p.getY(0), p.getZ(0))) : 0,
                    bright: c ? Math.round(c.getX(0) * 1000) / 1000 : 0,
                    tick: g.tick,
                }
            },
            setBloom: (v) => { bloomGain.value = Math.max(0, Number(v) || 0); return chainMode },
            modelLoaded: () => {
                const v = kartMeshes[0].m.userData.view
                return !!(v && v.getObjectByName && v.getObjectByName('DuneBuggy'))
            },
            // #12953: the wall-band gate's window opens HERE — wallPeak is the
            // eye's excursion hold and resets with it (the silent spin fires no
            // shake, so shakePeak stays untouched; the two holds are separate
            // witnesses with separate windows).
            forceSpin: () => { wallPeak = 0; g.karts[0].spinT = 90; return g.karts[0].spinT },
            // #9866: the deterministic run-off seat — park the player kart on
            // the sand side of the wall law past the sim's lateral clamp (lat =
            // wallLatAt - 1: sand clamps nothing, and 219 > clampPx + 2 fires
            // the pin-escape crane) at a flat index. Heading rides the track
            // track and every camera input is pinned, so the first rendered
            // tick's camera is exactly the seat pose. This is the state the
            // #8542 wall-band clamp and the crash shake act on in the run-off —
            // the scout's seven drive probes could not reach it, so the frame
            // law grades it from here, not from a timing window.
            runoffSeat: () => {
                const k = g.karts[0]
                const N = TRACK.N
                const tried = []
                for (let w = 0; w < N; w++) {
                    const i = (k.hint + w) % N
                    const p = TRACK.pts[i]
                    if (Math.abs(p.crest || 0) > 0.1 || Math.abs(p.dip || 0) > 0.1) { tried.push(i); continue }
                    for (const side of [1, -1]) {
                        const wl = wallLatAt(i, side)
                        if (wl < clampPx + 4) continue // lat = wl - 1 must clear clampPx + 2 (the crane's gate)
                        const lat = wl - 1
                        const ux = -Math.sin(p.a); const uy = Math.cos(p.a)
                        const sx = p.x + ux * side * lat
                        const sy = p.y + uy * side * lat
                        if (surfaceAt(sx, sy, i).surf !== 'sand') { tried.push(i); continue }
                        // seat: the kart, its heading, and every camera input
                        // pinned so the tick's camera is exactly the seat pose
                        k.x = sx; k.y = sy; k.a = p.a; k.v = 0; k.spinT = 0; k.boostT = 0
                        k.hint = i; k.idx = i; k.wpress = 0
                        camA = p.a; fovK = 0; crestK = 0; dipK = 0; camLift = 0; shake = 0; shakePeak = 0; wallPeak = 0
                        return { ok: true, i, side, lat: Math.round(lat), wallLat: Math.round(wl), seat: [Math.round(sx), Math.round(sy)] }
                    }
                }
                return { ok: false, tried: tried.slice(0, 6) }
            },
            // #10604: the burial gate's two solved seats — measured poses from
            // the scout's sandbank run-off (seed 42, round-15 capture), every
            // camera input pinned like runoffSeat and v=0 so the seated frame
            // IS the pose: 'stall' is the rides-guard witness (kart turned
            // across the run-off past the clamp band — the law runs on the
            // kart column and nothing the kart stands on is culled), 'escape'
            // is the eye-column witness (kart driving back out of the gutter,
            // its own lat under the clamp, the trail eye still pinned at the
            // wall skirt — pre-fix that frame was one slab of rock at 60
            // km/h). Nearest-index resolution keeps the seat off remembered
            // track numbers; the gate reads the law's own verdicts (sightDiag)
            // off the seated frame, so the facts are measured, not assumed.
            sightSeat: (which) => {
                const NAMED = {
                    stall: { x: 5194, y: 5744, a: -0.888 },
                    escape: { x: 5161, y: 5531, a: -1.961 },
                }
                const pose = typeof which === 'string' ? NAMED[which] : which
                if (!pose) return { ok: false, why: 'unknown seat' }
                const k = g.karts[0]
                const N = TRACK.N
                let j = 0; let best = Infinity
                for (let i = 0; i < N; i++) {
                    const p = TRACK.pts[i]
                    const d = (p.x - pose.x) * (p.x - pose.x) + (p.y - pose.y) * (p.y - pose.y)
                    if (d < best) { best = d; j = i }
                }
                const p = TRACK.pts[j]
                k.x = pose.x; k.y = pose.y; k.a = pose.a; k.v = 0; k.spinT = 0; k.boostT = 0
                k.hint = j; k.idx = j; k.wpress = 0
                camA = pose.a; fovK = 0; crestK = 0; dipK = 0; camLift = 0; shake = 0; shakePeak = 0; wallPeak = 0
                const n = surfaceAt(pose.x, pose.y, j)
                return { ok: true, which, i: j, seat: [Math.round(pose.x), Math.round(pose.y)], surf: n.surf, trackA: Math.round(p.a * 100) / 100 }
            },
            // #9866: fire the sim's OWN spin on the player (the exported spin
            // helper: spinT + the spin event on the sim's channel) — the next
            // rendered frame consumes the event, so the crash shake rides the
            // real path, not forceSpin's silent spinT.
            // #12885: the peak-hold window opens HERE — the held peak belongs
            // to the spin this call fires, never a previous one's leftover.
            spinNow: () => { shakePeak = 0; wallPeak = 0; spin(g.karts[0], g, 'repro', null); return g.karts[0].spinT },
            kartWorld: () => {
                const m = kartMeshes[0].m
                return { pos: [m.position.x.toFixed(2), m.position.y.toFixed(2), m.position.z.toFixed(2)],
                    rot: [m.rotation.x.toFixed(3), m.rotation.y.toFixed(3), m.rotation.z.toFixed(3)],
                    visible: m.visible, children: m.children.length,
                    cam: [camera.position.x.toFixed(2), camera.position.y.toFixed(2), camera.position.z.toFixed(2)] }
            },
        }

        exposeGame({
            id: 'comet-drift-hd',
            buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
            steer: STEER_PIPELINE,
            reset: (seed) => {
                Object.assign(g, makeGame(seed))
                st.screen = 'race'; screenRef.current = 'race'
                st.plan = false
                st.endT = 0
                setWatching(false); setAttractUi(false) // #1637
                prevPlace = g.karts[0].place
                camA = g.karts[0].a
                camLift = 0
                paceLapStart = -1; paceBase = 0; bestFlashAt = -99 // #7914 item 1
                goOff = false; goWent = false // scout 2026-12-18: the GO! latch is per-run; round 7: the opened-witness is per-run
                finalAt = -99; finalDrawn = false // scout round 21 (#11463): the FINAL LAP callout is per-run too
                sparks.clear(); dust.clear(); streaks.clear()
                // the desert remembers the session: a re-race keeps the scars
                // (they keep decaying); only a course swap rebuilds the field.
                setPadOn(false)
            },
            tick: (pad) => {
                if (g.end) { g.tick += 1; return }
                step(g, {
                    u: !!pad.up, d: !!pad.down, l: !!pad.left, r: !!pad.right,
                    a: !!pad.a, b: !!pad.b,
                    steer: typeof pad.x === 'number' && Math.abs(pad.x) > 0.08 ? pad.x : undefined,
                    thr: typeof pad.rt === 'number' && pad.rt > 0.05 ? pad.rt : undefined,
                    brk: typeof pad.lt === 'number' && pad.lt > 0.05 ? pad.lt : undefined,
                })
                if (wear) {
                    const rep = stampKarts(wear, g.karts, sandHints)
                    decayWear(wear)
                    if ((g.tick & 3) === 0) {
                        syncMarks(wear, g)
                        for (const m of sandMeshes) deformGeo(m.geometry, wear)
                    }
                    plowDust(rep)
                }
                spawnTick()
            },
            state: () => {
                const P = g.karts[0]
                return {
                    tick: g.tick, score: Math.round(P.lap * T.len + T.pts[P.idx].s), done: !!g.end,
                    seed: g.seed, course: COURSE.id,
                    place: P.place, lap: P.lap, phase: g.phase, v: Math.round(P.v * 100) / 100,
                    driftT: P.driftT, charge: Math.round(P.charge), boostT: P.boostT, spinT: P.spinT,
                    hash: stateHash(g),
                }
            },
            canvas: () => glCanvas,
            // #1637-b13: g holds Maps (marks/markAge, #1696) — raw JSON would
            // silently empty them and the restore hash would lie (#391/381).
            // Serialize the Maps as entry pairs and rebuild them on restore.
            snapshot: () => JSON.parse(JSON.stringify({ ...g, marks: [...g.marks], markAge: [...g.markAge] })),
            restore: (s) => {
                const { marks, markAge, ...rest } = s
                Object.assign(g, rest)
                g.marks = new Map(marks); g.markAge = new Map(markAge)
            },
        })

        // #1473: production-safe feedback state (seed for replay), every build —
        // same core shape as the contract state() above.
        exposeFeedbackState(() => ({
            tick: g.tick,
            score: Math.round(g.karts[0].lap * T.len + T.pts[g.karts[0].idx].s),
            done: !!g.end,
            seed: g.seed,
            course: COURSE.id,
        }))

        return () => {
            unexposeFeedbackState()
            disposed = true
            cancelAnimationFrame(raf)
            bloomEl.remove()
            if (ro) ro.disconnect()
            window.removeEventListener('resize', relayout)
            window.removeEventListener('keydown', kd)
            window.removeEventListener('keyup', ku)
            if (post) { try { post.dispose() } catch { /* gone */ } post = null }
            disarmPresentWitness()
            if (renderer && renderer.dispose) renderer.dispose()
            envMap.dispose()
            scene.traverse((o) => {
                if (o.geometry) o.geometry.dispose()
                if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) { if (m.map) m.map.dispose(); m.dispose() } }
            })
            unmount()
            delete window.__cometHDTest
            unexposeGame()
        }
    }, [])

    return (
        <div
            className="absolute inset-0 flex flex-col items-center justify-center bg-black select-none"
            style={{ left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}
            onPointerDown={(e) => tapRef.current && tapRef.current(e)}
        >
            <canvas ref={glRef} className="block absolute inset-0 w-full h-full" style={{ touchAction: 'none' }} />
            <canvas ref={hudRef} className="block absolute inset-0 w-full h-full pointer-events-none" />
            {/* #1637 WATCH — the certified autopilot drives the classic; any input takes over. */}
            {/* #11480: the toast seats below the contract minimap rect — its default 8rem dock is
                exactly this game's course-name row, so the band announces, then gets out of the way. */}
            {padOn && watching && <WatchToast className="absolute z-50" style={toastStyle} />}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. #5419: anchored below the msg band. */}
            {attractUi && !paused && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: 'calc(22% - 50px)' }}>
                    <AttractWatchButton />
                </div>
            )}
            {padOn && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {/* #11520 scout round 22: the chase cam parks the kart bottom-centre
                of the full-bleed canvas, under the type chip's 'bar' home — on
                phone the PAD · STICK pill covered the kart for the whole race in
                both orientations. HD declares the top chrome band free (ARCADE
                left, PAUSE/PADS right, the LAP plate starts near 90px) and opts
                the chip into it; #7040's footer yield follows the dock. */}
            <VirtualControls visible={padOn && !paused && TOUCH} chipTop />
            {paused && <PauseOverlay game={GAMES.find((x) => x.label === 'COMET DRIFT HD')} badge={COURSE.name} onResume={handleResume}
                // #10560 scout: the one-way door — a race paused had only RESUME,
                // and a phone kart walled onto the plateau (stick-down backs off
                // nowhere) had no exit short of a page reload. Same pinned sheet
                // TidalRush #9267 ships; scoped to a live race — the end screen
                // already dismisses to the title on its own.
                actions={screenRef.current === 'race' ? [
                    { label: 'RESTART RACE', hint: 'from the grid — same course', tone: 'gold', onPick: () => { handleResume(); resetToRef.current?.('race') } },
                    { label: 'QUIT TO TITLE', hint: 'course picker + COMET CUP', tone: 'mist', onPick: () => { handleResume(); resetToRef.current?.('attract') } },
                ] : null}
                actionsTitle="RACE"
            />}
        </div>
    )
}
