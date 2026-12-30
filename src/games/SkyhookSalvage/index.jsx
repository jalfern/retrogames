// index.jsx — SKYHOOK SALVAGE, slice 4: "the weather turns".
//
// A cargo airship over a stormy sea. Survey each wreck, winch it aboard — and
// then the load's destination is a choice: oil rigs stand in the same waters
// (fixed jackets, decks 9 m above the swell). Haul a load up over a rig deck
// LOW and the deck CATCHES it — RIG_PAY, better than the hold; fly higher and
// the load sails past and stows aboard. A submerged load drags the ship
// (wet carry crawls) — breach it first and carry it dry. Clear the area and
// the storm steps up; fresh wrecks AND fresh rigs light. Skim the water and
// the swells bite the hull — hull zero is a splashdown.
//
// Slice 4: the storm has structure. Cells walk the water — dark cloud decks
// with their own wind bearing; inside one, the wind pushes the hull (DP holds
// station while the winch works). Lightning keeps the seeded cadence but lands
// AT A PLACE — 70% inside a cell, 30% in a fair ring around the ship — warned
// STRIKE_WARN seconds ahead by an amber ring on the water and a faint beam.
// Within STRIKE_R of the impact below STRIKE_ALT clearance the surge costs
// hull. The rig jackets are solid below the deck: clip the legs and the steel
// pushes her out, kills her momentum and clangs the hull. Three ways to die —
// the sea, the arc, the steel — and the over-card names the killer.
//
// The sim is pure and seeded (sim.js); the sea is one analytic table (sea.js)
// whose GLSL twin draws the water (art.js). Presentation juice only — spray,
// shake, thunder timing, flare flicker — may use Math.random; nothing in the
// sim does.

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import {
    exposeGame, unexposeGame, exposeFeedbackState, unexposeFeedbackState,
    seedFromQuery, contractHoldsLoop, recordLiveTick, isRecording,
} from '../../utils/gameContract'
import { currentPad, press, release, clearHeld } from '../../utils/onePad'
import { seaHeight, stormAmp } from './sea.js'
import {
    makeGame, tickSim, autopilotPad, stateOf, mulberry32,
    HULL_MAX, SURVEY_R, SURVEY_HOLD, SURVEY_PAY, AREA_PAY, CRUISE,
    hookPos, WRECK_DECK, WRECK_GRAB_DEPTH, RIG_DECK, RIG_PAY, CARRY_RANGE, rigDeckY,
    CATCH_HEADROOM, RIG_SOLID_BELOW, WINCH_ALT,
    CELLS_MAX, STRIKE_R, STRIKE_WARN, STRIKE_ALT, DODGE_R, CARRY_WET_DRAG, CABLE_MIN,
    QUOTA_BONUS, QUOTA_BONUS_AREA_STEP, QUOTA_REPAIR, RIG_QUOTA, RIG_QUOTA_AREA_STEP,
    windAt, moonDim, CELL_WIND_MAX, contractBoard, boardDirty, rigPay,
    cellTease, TEASE_REACH, salvageTarget, surveyVantage,
} from './sim.js'
import {
    PALETTE, buildAirship, buildWreck, buildSeaMesh, buildSky, rustTexture,
    buildWinchRig, buildRig, cloudTexture, wallTexture, stormCurtainGeometry,
    buildCloudMaterial, tierBeacon, tierFlare,
} from './art.js'

const SIM_MS = 1000 / 60
const ATTRACT_SEED = 0x5EA7E1

// slice 4: three ways to die — the over-card names the killer
// The cabinet's memory (scout #9454): the best run ever flown, kept the way
// Joust keeps `arcade.joust.top` — private mode just forgets, never throws.
const TOP_KEY = 'arcade.skyhooksalvage.top'
const loadTop = () => { try { return Number(localStorage.getItem(TOP_KEY) || 0) || 0 } catch { return 0 } }
const OVER_TITLE = { crash: 'SPLASHDOWN', struck: 'STRUCK', ground: 'GROUNDED' }
const OVER_COLOR = { crash: '#ff8d80', struck: '#d8ecff', ground: '#ffd9a0' }
const OVER_LINE = {
    crash: 'THE SEA KEPT THE WRECKS IT SURVEYED — AND TOOK YOU.',
    struck: 'THE ARC FOUND HER — CLIMB ABOVE THE STRIKE RING NEXT TIME.',
    ground: 'THE JACKET IS SOLID BELOW THE DECK — FLY CLEAR OF THE LEGS.',
}

const freshSeed = () => (Math.floor(Math.random() * 0x7fffffff) >>> 0) || 1

// #6965: the rim tell law — the canvas is full-bleed and the chrome rails
// (--rail-w) cover its outer bands on wide layouts, so an NDC clamp of 0.88
// landed the tell under the wood (the #6945 wayfinding chevron died there on
// desktop; the #6965 proof measured it at x 54 on a 1280 frame). One law for
// both chevrons: project to pixels, test against the VISIBLE rectangle (rails
// plus a margin inset, and above the HUD band at the bottom), and when the
// point is off it, clamp the glyph centre into the rectangle and rotate from
// screen centre toward the true bearing. `behind` (projected behind the
// camera plane, already flipped by the caller) is never on-frame — the glyph
// points the way to turn. Returns null when the point is on-frame: the ring
// and crowns carry it there.
const RIM_M = 30
const RIM_B = 100   // the bottom band is the HUD row — the tell rides above it
const rimTell = (nx, ny, behind, W, H, railW) => {
    const px = (nx + 1) / 2 * W
    const py = (1 - ny) / 2 * H
    const x0 = railW + RIM_M, x1 = W - railW - RIM_M
    const y0 = RIM_M, y1 = H - RIM_B
    if (!behind && px >= x0 && px <= x1 && py >= y0 && py <= y1) return null
    const cx = Math.min(x1, Math.max(x0, px))
    const cy = Math.min(y1, Math.max(y0, py))
    return { cx, cy, rot: Math.atan2(px - W / 2, H / 2 - py) * 180 / Math.PI }
}

// #6965: is the warn ring over the visible water? The centre alone misjudges:
// on the dramatic close-and-low strike the ring SURROUNDS the ship while its
// centre falls below the HUD band — the #6965 proof measured the chevron
// firing right there. The ring carries the tell whenever any of its rim (eight
// points at the true STRIKE_R on the local water, its own drawn plane) or its
// centre lands in the visible rectangle.
const ringOnFrame = (st, sea, t, storm, camera, tmpV, W, H, railW) => {
    for (let i = 0; i <= 8; i++) {
        const a = (i % 8) * Math.PI / 4
        const x = i === 8 ? st.x : st.x + Math.cos(a) * STRIKE_R
        const z = i === 8 ? st.z : st.z + Math.sin(a) * STRIKE_R
        tmpV.set(x, seaHeight(sea, x, z, t, storm) + 0.5, z)
        tmpV.project(camera)
        const px = (tmpV.x + 1) / 2 * W, py = (1 - tmpV.y) / 2 * H
        if (tmpV.z <= 1 && px >= railW + RIM_M && px <= W - railW - RIM_M &&
            py >= RIM_M && py <= H - RIM_B) return true
    }
    return false
}

export default function SkyhookSalvageGame() {
    const wrapRef = useRef(null)
    const hudRef = useRef({})
    const [screen, setScreen] = useState('attract')   // attract | play | over
    const [paused, setPaused] = useState(false)
    const [result, setResult] = useState(null)
    const [top, setTop] = useState(loadTop)   // the record, for the cards
    const topRef = useRef(top)                // the loop writes this, not state
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const [narrowUI, setNarrowUI] = useState(false)

    useEffect(() => {
        const wrap = wrapRef.current
        if (!wrap) return undefined

        // — renderer / scene —
        const renderer = new THREE.WebGLRenderer({
            antialias: true,
            preserveDrawingBuffer: !!import.meta.env.DEV, // contract frame() only runs in DEV
        })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
        renderer.outputColorSpace = THREE.SRGBColorSpace
        const canvas = renderer.domElement
        canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
        wrap.appendChild(canvas)

        const scene = new THREE.Scene()
        scene.fog = new THREE.Fog(PALETTE.skyHorizon, 240, 1250)
        const camera = new THREE.PerspectiveCamera(58, 1, 0.5, 4200)

        const hemi = new THREE.HemisphereLight(0x39434e, 0x0a1418, 0.85)
        scene.add(hemi)
        const moon = new THREE.DirectionalLight(PALETTE.moon, 1.15)
        moon.position.set(...PALETTE.moonDir).multiplyScalar(600)
        scene.add(moon)
        const hearth = new THREE.PointLight(PALETTE.windows, 140, 90, 1.6) // the gondola's warm strip
        scene.add(hearth)

        // — the world —
        let gs = makeGame(ATTRACT_SEED)
        const sea = buildSeaMesh(gs.sea)
        scene.add(sea.mesh)
        const sky = buildSky()
        scene.add(sky.mesh)
        const ship = buildAirship()
        scene.add(ship.group)
        // the live winch cable — world-space, the sim owns where the hook is
        const rig = buildWinchRig()
        scene.add(rig.group)

        // wreck meshes + survey rings, rebuilt whenever the sim's field changes
        let wreckVis = []
        const rustTex = rustTexture()
        const ringGeo = new THREE.RingGeometry(SURVEY_R - 2.3, SURVEY_R, 56)
        ringGeo.rotateX(-Math.PI / 2)
        const beamGeo = new THREE.CylinderGeometry(1.7, 1.7, 1, 10, 1, true)
        const rebuildWrecks = () => {
            for (const v of wreckVis) {
                scene.remove(v.group)
                v.group.traverse((o) => { if (o.geometry && o.geometry !== ringGeo && o.geometry !== beamGeo) o.geometry.dispose() })
            }
            wreckVis = gs.wrecks.map((w) => {
                const built = buildWreck(w, rustTex)
                const ringMat = new THREE.MeshBasicMaterial({
                    color: PALETTE.ring, transparent: true, opacity: 0.5,
                    side: THREE.DoubleSide, depthWrite: false,
                })
                const ring = new THREE.Mesh(ringGeo, ringMat)
                const beamMat = new THREE.MeshBasicMaterial({
                    color: PALETTE.ring, transparent: true, opacity: 0.22,
                    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
                })
                const beam = new THREE.Mesh(beamGeo, beamMat)
                const group = new THREE.Group()
                group.add(built.group, ring, beam)
                scene.add(group)
                return { w, group, wreck: built.group, strobe: built.strobe, ring, beam, doneFade: 0 }
            })
        }
        rebuildWrecks()

        // rig meshes — rebuilt on boot, on a clear (new field, new jackets)
        // and on every set-down (the delivered stack grows). Placed silhouettes
        // stack on the deck: the delivery log, in steel.
        // QA polish (#6404): one shared ring geometry — the wreck ring's own
        // language, so the rig approach reads the same way. Faint over open
        // water, bright and pulsing inside the ring: the ring IS the brake.
        const rigRingGeo = new THREE.RingGeometry(SURVEY_R - 2.3, SURVEY_R, 56)
        rigRingGeo.rotateX(-Math.PI / 2)
        let rigVis = []
        const rebuildRigs = () => {
            for (const v of rigVis) {
                scene.remove(v.group)
                v.group.traverse((o) => { if (o.geometry && o.geometry !== rigRingGeo) o.geometry.dispose() })
            }
            rigVis = gs.rigs.map((r) => {
                const ringMat = new THREE.MeshBasicMaterial({
                    color: PALETTE.ring, transparent: true, opacity: 0.32,
                    side: THREE.DoubleSide, depthWrite: false,
                })
                const ring = new THREE.Mesh(rigRingGeo, ringMat)
                ring.position.y = 0.06 // floats just over the local water — never z-fights the swell
                const built = buildRig(r, rustTex, gs.area)
                built.group.add(ring)
                r.placed.forEach((p, i) => {
                    const pw = buildWreck(p, rustTex)
                    pw.group.scale.setScalar(0.55)
                    pw.group.position.set(((i % 3) - 1) * 5.5, RIG_DECK, i < 3 ? 3 : -1.5)
                    if (pw.strobe) pw.strobe.visible = false // delivered steel keeps still
                    built.group.add(pw.group)
                })
                built.group.position.set(r.x, seaHeight(gs.sea, r.x, r.z, gs.t, gs.storm), r.z)
                scene.add(built.group)
                return { r, group: built.group, flame: built.flame, beacon: built.beacon, beaconHalo: built.beaconHalo, beaconSpill: built.beaconSpill, flameHalo: built.flameHalo, board: built.board, water: built.water, ring: ring }
            })
        }
        rebuildRigs()

        // — rain: pooled streaks around the ship, count rides the storm —
        const RAIN_MAX = 1600
        const rainPos = new Float32Array(RAIN_MAX * 6)
        const rainVel = new Float32Array(RAIN_MAX * 3)
        const rainGeo = new THREE.BufferGeometry()
        rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3))
        const rainMat = new THREE.LineBasicMaterial({ color: 0x9fb4c2, transparent: true, opacity: 0.34 })
        const rain = new THREE.LineSegments(rainGeo, rainMat)
        rain.frustumCulled = false
        scene.add(rain)
        const rainRng = mulberry32(0x7A1A) // juice rng — presentation only
        let rainCells = []          // the sim's cells, refreshed each draw — rain thickens inside them
        // QA polish (#6424): the approach wears weather. cellTease (sim.js, the
        // moonDim pattern — presentation law, the hash never sees it) reads how
        // hard the nearest rim leaks wind at the SHIP; refreshed each draw, it
        // gives every streak a faint lean toward the storm that is coming, and
        // feeds the drizzle fringe below. Zero inside a system and far from any
        // rim — windAt owns the air in between.
        let teaseNow = { tease: 0, x: 0, z: 0 }
        const dropReset = (i, sx, sy, sz) => {
            let x = sx + (rainRng() - 0.5) * 220
            let z = sz + (rainRng() - 0.5) * 220
            const y = sy + 30 + rainRng() * 90
            let vx = (rainRng() - 0.5) * 6
            let vz = (rainRng() - 0.5) * 6
            // inside a system the rain thickens around the cell
            if (rainCells.length) {
                const c = rainCells[Math.floor(rainRng() * rainCells.length)]
                if (Math.abs(c.x - sx) < c.r + 120 && Math.abs(c.z - sz) < c.r + 120 && rainRng() < 0.5) {
                    const a = rainRng() * Math.PI * 2
                    const rad = Math.sqrt(rainRng()) * c.r
                    x = c.x + Math.sin(a) * rad
                    z = c.z + Math.cos(a) * rad
                } else {
                    // drizzle fringe (#6424): outside the rim but inside the
                    // tease reach, the edge leaks a band of drops hugging the
                    // side that faces the ship — the law's warning carries
                    // weather a hundred metres before the wall arrives.
                    const e = Math.hypot(c.x - sx, c.z - sz) - c.r
                    if (e >= 0 && e < TEASE_REACH && rainRng() < 0.3 * (1 - e / TEASE_REACH)) {
                        const a = Math.atan2(sx - c.x, sz - c.z) + (rainRng() - 0.5) * 0.5
                        const rad = c.r + 6 + rainRng() * 24
                        x = c.x + Math.sin(a) * rad
                        z = c.z + Math.cos(a) * rad
                    }
                }
            }
            // slice 6: the shear obeys the law — windAt at the streak's OWN
            // position, not a sampled bearing: streams hardest at the core,
            // dies at the edge, and DP stills it while the winch works,
            // exactly like the hull it passes
            const w = windAt(gs, x, z)
            vx += w.x * 0.8
            vz += w.z * 0.8
            // and the approach's tease (cellTease at the ship): a faint lean
            // with the coming system's own wind, scaled by how close the rim
            // is — zero far from any cell, strongest at the rim's edge
            vx += teaseNow.x * teaseNow.tease * 0.45
            vz += teaseNow.z * teaseNow.tease * 0.45
            rainVel[i * 3] = vx
            rainVel[i * 3 + 1] = -(46 + rainRng() * 30)
            rainVel[i * 3 + 2] = vz
            rainPos[i * 6] = x; rainPos[i * 6 + 1] = y; rainPos[i * 6 + 2] = z
            rainPos[i * 6 + 3] = x - rainVel[i * 3] * 0.045
            rainPos[i * 6 + 4] = y - rainVel[i * 3 + 1] * 0.045
            rainPos[i * 6 + 5] = z - rainVel[i * 3 + 2] * 0.045
        }
        for (let i = 0; i < RAIN_MAX; i++) dropReset(i, 0, 40, 0)

        // — spray pool: splash particles off the gondola —
        const SPRAY_MAX = 240
        const sprayPos = new Float32Array(SPRAY_MAX * 3)
        const sprayVel = new Float32Array(SPRAY_MAX * 3)
        const sprayLife = new Float32Array(SPRAY_MAX)
        const sprayGeo = new THREE.BufferGeometry()
        sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3))
        const sprayMat = new THREE.PointsMaterial({
            color: PALETTE.foam, size: 0.9, transparent: true, opacity: 0.85,
            depthWrite: false, sizeAttenuation: true,
        })
        const spray = new THREE.Points(sprayGeo, sprayMat)
        spray.frustumCulled = false
        scene.add(spray)
        let sprayCursor = 0
        const sprayRng = mulberry32(0x51A7)
        const burstSpray = (x, y, z, power) => {
            const n = Math.floor(14 + power * 26)
            for (let k = 0; k < n; k++) {
                const i = sprayCursor
                sprayCursor = (sprayCursor + 1) % SPRAY_MAX
                sprayPos[i * 3] = x + (sprayRng() - 0.5) * 3
                sprayPos[i * 3 + 1] = y - 6 + sprayRng()
                sprayPos[i * 3 + 2] = z + (sprayRng() - 0.5) * 3
                const a = sprayRng() * Math.PI * 2
                const sp = 4 + sprayRng() * 9 * (0.5 + power)
                sprayVel[i * 3] = Math.cos(a) * sp * 0.5
                sprayVel[i * 3 + 1] = 6 + sprayRng() * 10 * (0.6 + power)
                sprayVel[i * 3 + 2] = Math.sin(a) * sp * 0.5
                sprayLife[i] = 0.7 + sprayRng() * 0.5
            }
        }

        // — slice 6: vapor pool: pale wisps tear off the windward side of the
        // envelope and stream downwind — the visible tell of the push the sim
        // applies invisibly. Additive points, own juice rng, ~1 s lives. —
        const VAPOR_MAX = 220
        const VAPOR_PUSH_MIN = 2.0 // m/s of hull push before the air shows
        const vaporPos = new Float32Array(VAPOR_MAX * 3)
        const vaporCol = new Float32Array(VAPOR_MAX * 3)
        const vaporVel = new Float32Array(VAPOR_MAX * 3)
        const vaporLife = new Float32Array(VAPOR_MAX)
        for (let i = 0; i < VAPOR_MAX; i++) vaporPos[i * 3 + 1] = -9999
        const vaporGeo = new THREE.BufferGeometry()
        vaporGeo.setAttribute('position', new THREE.BufferAttribute(vaporPos, 3))
        vaporGeo.setAttribute('color', new THREE.BufferAttribute(vaporCol, 3))
        // soft round wisp — a runtime radial gradient, so the points read as
        // vapor and not as squares (no assets, same law as the sea textures)
        const vaporTex = (() => {
            const cv = document.createElement('canvas')
            cv.width = cv.height = 64
            const g2 = cv.getContext('2d')
            const grad = g2.createRadialGradient(32, 32, 2, 32, 32, 30)
            grad.addColorStop(0, 'rgba(255,255,255,1)')
            grad.addColorStop(1, 'rgba(255,255,255,0)')
            g2.fillStyle = grad
            g2.fillRect(0, 0, 64, 64)
            return new THREE.CanvasTexture(cv)
        })()
        // #6350: at gameplay distance a 2.4-unit wisp fell below the perceptual
        // floor at 640x426 — the proof shot at a 2.7 m/s push showed zero
        // vapor. The shape fix (upper-shoulder spawn + lift floor) made the
        // wisps clear the silhouette; once visible, the additive stack the old
        // equator clump never showed saturates into a cotton ball — so the
        // per-wisp energy and the spawn rate come down: pale streaks, not a
        // hotspot. The brightness cap as push climbs keeps overlapping cells
        // (sum past 6 m/s) from hazing the envelope at max push.
        const vaporMat = new THREE.PointsMaterial({
            color: 0xcfe0ea, size: 5.0, transparent: true, opacity: 0.42,
            map: vaporTex,
            depthWrite: false, sizeAttenuation: true, blending: THREE.AdditiveBlending,
            vertexColors: true,
        })
        const vapor = new THREE.Points(vaporGeo, vaporMat)
        vapor.frustumCulled = false
        scene.add(vapor)
        let vaporCursor = 0
        let vaporAcc = 0
        const vaporRng = mulberry32(0x0A17) // juice rng — presentation only
        // the renderer-eased wind at the hull — gusts build and fade (~1 s)
        const windEase = { x: 0, z: 0 }
        // slice 7: the systems' shadow on the moon — eased the same way, so a
        // system's grip builds and lets go instead of snapping on re-seed
        const moonEase = { v: 0 }
        const MOON_COL = new THREE.Color(PALETTE.moon) // the sea glitter's base, scaled per frame

        // — slice 4: the weather has structure —
        // Each cell is a curtain: a translucent storm wall from the waterline
        // to the deck, plus the deck disc on top. The wall is what reads from
        // gameplay altitude — the chase cam pitches ~24° down, the frame tops
        // out ~4° above horizontal, so a horizontal deck 35 m up only enters
        // the shot 500 m out; a wall fills the sky band from the horizon up and
        // surrounds the ship when she flies through the cell. The deck is for
        // the climb phase, when the ship is up in or above the masses.
        // fog:false everywhere — these are silhouettes/lit masses against the
        // sky; the scene fog would blend them straight back into it.
        const CLOUD_Y = 96
        const cloudGeo = new THREE.CircleGeometry(1, 28)
        cloudGeo.rotateX(-Math.PI / 2)
        // one seeded curtain per pool slot (#6318): a torn cloud edge instead
        // of a 26-segment glass cylinder, and a shape that survives re-spawns
        const wallGeos = []
        for (let i = 0; i < CELLS_MAX; i++) wallGeos.push(stormCurtainGeometry(0x5EED + i * 101))
        const cloudTex = cloudTexture()
        const cloudWallTex = wallTexture()
        const cloudBase = new THREE.Color(PALETTE.cell)
        const wallBaseCol = new THREE.Color(PALETTE.cellWall)
        const cloudFlash = new THREE.Color(PALETTE.bolt)
        const cloudTmp = new THREE.Color()
        const wallTmp = new THREE.Color()
        const clouds = []
        const walls = []
        // one shared moonDim uniform for every deck and wall (gap 2 of #8307):
        // the slice-7 write below dims the cloud rims with the sky disc, the
        // hull light and the sea's silver edge — one law, one value
        const cloudMoonDim = { value: 0 }
        for (let i = 0; i < CELLS_MAX; i++) {
            const mat = buildCloudMaterial(cloudTex, cloudMoonDim)
            mat.uniforms.uTint.value.set(PALETTE.cell)
            mat.uniforms.uOpacity.value = 0.5
            const m = new THREE.Mesh(cloudGeo, mat)
            m.visible = false
            scene.add(m)
            clouds.push(m)
            const wallMat = buildCloudMaterial(cloudWallTex, cloudMoonDim)
            wallMat.uniforms.uTint.value.set(PALETTE.cellWall)
            wallMat.uniforms.uOpacity.value = 0.5
            const wall = new THREE.Mesh(wallGeos[i], wallMat)
            wall.visible = false
            scene.add(wall)
            walls.push(wall)
        }
        let cellFlick = 0            // 0..1 — an interior flash, decays fast
        let flickCell = -1

        // The warning: an amber ring on the water at STRIKE_R — the surge
        // radius, honestly drawn — plus a faint beam. It burns down with the
        // fuse (draw reads gs.strike), pulsing faster as the bolt falls.
        // #6965: the tell cannot die under the hull — the ring draws with its
        // depth test OFF at its honest water position (same true STRIKE_R),
        // so a close-and-low strike reads over the envelope instead of hiding
        // beneath it (#6945 item 3: "the dodge tell dies exactly when it
        // matters"). The beam stays depth-tested: it is the ambient column,
        // the ring is the tell.
        const warnRingGeo = new THREE.RingGeometry(STRIKE_R - 1.4, STRIKE_R, 44)
        warnRingGeo.rotateX(-Math.PI / 2)
        const warnMat = new THREE.MeshBasicMaterial({
            color: PALETTE.warn, transparent: true, opacity: 0,
            side: THREE.DoubleSide, depthWrite: false, depthTest: false, fog: false,
        })
        const warnRing = new THREE.Mesh(warnRingGeo, warnMat)
        warnRing.renderOrder = 30
        warnRing.visible = false
        scene.add(warnRing)
        // height 70 at wy+35 — the beam stays under the deck (CLOUD_Y 96) so
        // it never pierces the cloud mass it falls from
        const warnBeamGeo = new THREE.CylinderGeometry(STRIKE_R * 0.45, STRIKE_R * 0.9, 70, 14, 1, true)
        const warnBeamMat = new THREE.MeshBasicMaterial({
            color: PALETTE.warn, transparent: true, opacity: 0,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
        })
        const warnBeam = new THREE.Mesh(warnBeamGeo, warnBeamMat)
        warnBeam.visible = false
        scene.add(warnBeam)

        // The arc itself: one pooled jagged line, cloud base to waterline,
        // thrown on the strike event and faded out in ~a fifth of a second.
        const BOLT_SEGS = 11
        const BOLT_FADE = 0.22
        const boltPos = new Float32Array(BOLT_SEGS * 6)
        const boltGeo = new THREE.BufferGeometry()
        boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPos, 3))
        const boltMat = new THREE.LineBasicMaterial({
            color: PALETTE.bolt, transparent: true, opacity: 0,
            blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
        })
        const bolt = new THREE.LineSegments(boltGeo, boltMat)
        bolt.frustumCulled = false
        bolt.visible = false
        scene.add(bolt)
        let boltLife = 0
        const boltRng = mulberry32(0x5EED) // juice rng — presentation only
        const throwBolt = (x, z, yTop, yBot) => {
            const pts = []
            for (let i = 0; i <= BOLT_SEGS; i++) {
                const f = i / BOLT_SEGS
                const endp = i === 0 || i === BOLT_SEGS ? 0.25 : 1 // pinned at both ends
                const amp = 13 * (1 - f * 0.5) * endp
                pts.push([
                    x + (boltRng() - 0.5) * 2 * amp,
                    yTop + (yBot - yTop) * f,
                    z + (boltRng() - 0.5) * 2 * amp,
                ])
            }
            for (let i = 0; i < BOLT_SEGS; i++) {
                const a = pts[i], b = pts[i + 1], o = i * 6
                boltPos[o] = a[0]; boltPos[o + 1] = a[1]; boltPos[o + 2] = a[2]
                boltPos[o + 3] = b[0]; boltPos[o + 4] = b[1]; boltPos[o + 5] = b[2]
            }
            boltGeo.attributes.position.needsUpdate = true
            boltLife = BOLT_FADE
            bolt.visible = true
        }

        // — slice 5: signal flares — the payoff when a rig's contract fills.
        // Bright arcs that climb from the rig's flare stack, slow against the
        // night, hang, and fall. Purely cosmetic (flareRng) — the same law as
        // the spray and the bolt juice: the sim never sees these.
        const flareRng = mulberry32(0x51E7) // juice rng — presentation only
        const flareGeo = new THREE.SphereGeometry(0.5, 8, 8)
        // #9491: the payoff wears weight — every flare carries the halo shell
        // the wreck strobes and the rig beacons wear (art.js's answer): a
        // FILLED contract reads as a burning signal across the area, not a
        // dot on the water. Same additive language, a sibling mesh so the
        // core's climb-stretch never squashes the glow.
        const flareHaloGeo = new THREE.SphereGeometry(1, 10, 10)
        const flarePool = []
        for (let i = 0; i < 12; i++) {
            const m = new THREE.Mesh(flareGeo, new THREE.MeshBasicMaterial({
                color: 0xaef4c4, transparent: true, opacity: 0,
                blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
            }))
            m.visible = false
            m.frustumCulled = false
            scene.add(m)
            const halo = new THREE.Mesh(flareHaloGeo, new THREE.MeshBasicMaterial({
                color: 0xaef4c4, transparent: true, opacity: 0,
                blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
            }))
            halo.visible = false
            halo.frustumCulled = false
            scene.add(halo)
            flarePool.push({ mesh: m, halo, life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 })
        }
        const throwFlare = (x, y, z) => {
            for (let i = 0; i < 3; i++) {
                const f = flarePool.find((p) => p.life <= 0)
                if (!f) break
                f.max = 2.6 + flareRng() * 0.8
                f.life = f.max
                f.x = x + (flareRng() - 0.5) * 1.5
                f.y = y
                f.z = z + (flareRng() - 0.5) * 1.5
                f.vx = (flareRng() - 0.5) * 3
                f.vy = 26 + flareRng() * 10
                f.vz = (flareRng() - 0.5) * 3
                f.mesh.visible = true
            }
        }

        // — presentation state —
        let flash = 0
        let shake = 0
        // #9491: the crew answers — 0.9 s after the stack's volley the far
        // side of the deck fires back and the filled rig's crown blinks its
        // reply; the payout is a conversation, not a light
        let answerIn = 0
        let blinkIn = 0
        let answerRig = null
        let answerX = 0
        let answerZ = 0
        let urgentPrev = false // the crawl's rising edge — the voice fires once per entry
        let camInit = false
        let msgs = []           // { text, ttl } — one shown at a time, top-centre
        let attrT = 0
        // #6957 item 4: a payout pre-empts the queue — the intro lines are
        // never worth hiding a payout (the survey's own feedback).
        const say = (text, ttl = 2.6, replace = false) => { if (replace) msgs.length = 0; msgs.push({ text, ttl }); if (msgs.length > 4) msgs.shift() }

        // — input: keyboard writes THE one pad (the held holder), same channel
        // VirtualControls writes; currentPad('stick') is the single read —
        // analog stick and d-pad keys fold through the same quantizer —
        const KEYMAP = {
            ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
            ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
        }
        const onKeyDown = (e) => {
            if (e.code === 'Escape' || (e.key === '?') || (e.code === 'Slash' && e.shiftKey)) {
                if (screenRef.current === 'play') {
                    pausedRef.current = !pausedRef.current
                    setPaused(pausedRef.current)
                    e.preventDefault()
                    return
                }
                return // Escape on a card does nothing — it must not launch a run
            }
            // Space is the winch motor (the pad's "A"): VirtualControls' A button
            // presses 'a' on the holder directly; a real/synthetic Space keydown
            // lands here. Held = lower/haul, released = hold the load.
            if (e.code === 'Space') { press('a'); e.preventDefault() }
            const k = KEYMAP[e.code]
            if (k) { press(k); e.preventDefault() }
            if (screenRef.current !== 'play' && !pausedRef.current && !e.repeat) beginRun()
        }
        const onKeyUp = (e) => {
            if (e.code === 'Space') release('a')
            const k = KEYMAP[e.code]; if (k) release(k)
        }
        const onPointer = () => { if (screenRef.current !== 'play' && !pausedRef.current) beginRun() }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        wrap.addEventListener('pointerdown', onPointer)

        // — run lifecycle —
        let humanSeed = freshSeed()
        const beginRun = (seed) => {
            humanSeed = (seed === undefined ? (seedFromQuery() ?? freshSeed()) : seed) >>> 0
            gs = makeGame(humanSeed)
            rebuildWrecks()
            rebuildRigs()
            flash = 0; shake = 0; urgentPrev = false; camInit = false; msgs = []
            vantageBlend = 0; vantageAimed = false
            boltLife = 0; bolt.visible = false
            for (const f of flarePool) { f.life = 0; f.mesh.visible = false; f.mesh.material.opacity = 0; f.halo.visible = false; f.halo.material.opacity = 0 }
            answerIn = 0; blinkIn = 0; answerRig = null
            cellFlick = 0; flickCell = -1
            for (let i = 0; i < VAPOR_MAX; i++) { vaporLife[i] = 0; vaporPos[i * 3 + 1] = -9999 }
            vaporAcc = 0; windEase.x = 0; windEase.z = 0; moonEase.v = 0
            setResult(null)
            screenRef.current = 'play'
            setScreen('play')
            pausedRef.current = false
            setPaused(false)
            audioController.startLoopEngine(46, 0.055)
            audioController.startLoopNoise(0.05)
            audioController.startLoopWind(0.05)
            say('SURVEY AND WINCH — THEN CARRY THE LOAD LOW OVER A RIG', 3.6)
            say('RIGS WEAR THEIR TASK ON THE DECK BOARD — FILL A CONTRACT FOR BONUS PAY', 3.2)
        }

        // — sim tick + event drain —
        // the quota payoff, as a function: the drain calls it on the sim's
        // event, and the DebugKit action calls it DIRECTLY — an event pushed
        // between ticks is wiped by the next tickSim (g.events.length = 0)
        // before the drain ever sees it.
        const fireQuota = (ev) => {
            // slice 5: the contract is FILLED — the rig fires signal
            // flares from its stack, the crew patches the hull, the rig
            // upgrades (the beacon wears the new tier after rebuild).
            const fy = seaHeight(gs.sea, ev.x, ev.z, gs.t, gs.storm)
            throwFlare(ev.x + 6.5, fy + RIG_DECK + 12.5, ev.z + 6.5)
            say(`RIG CONTRACT FILLED  +${QUOTA_BONUS + (gs.area - 1) * QUOTA_BONUS_AREA_STEP}` +
                `  — HULL +${QUOTA_REPAIR}, RIG UPGRADED TO TIER ${ev.tier}`, 3.6)
            audioController.playSweep(660, 1320, 0.4, 'triangle', 0.13)   // the flare's whistle up
            audioController.playTone(988, 0.25, 'sine', 0.1, 0.18)        // the pay chime, higher
            audioController.playNoise(0.5, 0.06)                          // burning hiss
            // #9491: the burn crackles — staggered filtered ticks under the
            // hiss, the signal's weight in the ear to match the eye
            audioController.playFilteredNoise(0.05, 0.09, 2200, 0.10)
            audioController.playFilteredNoise(0.06, 0.08, 1600, 0.24)
            audioController.playFilteredNoise(0.05, 0.07, 2600, 0.38)
            audioController.playFilteredNoise(0.08, 0.06, 1300, 0.55)
            // and the answer: the far side of the deck fires back, the crown
            // of the filled rig blinks its reply (the loop counts it down)
            answerIn = 0.9
            answerX = ev.x - 6.5
            answerZ = ev.z - 6.5
            answerRig = rigVis.find((v) => Math.abs(v.r.x - ev.x) < 1 && Math.abs(v.r.z - ev.z) < 1) || null
        }
        const drainEvents = () => {
            for (const ev of gs.events) {
                if (ev.type === 'splash') {
                    // contact splash bursts around the hull; the wet haul's
                    // chop splash carries the hook's waterline — burst there
                    burstSpray(ev.x === undefined ? gs.ship.x : ev.x,
                        ev.y === undefined ? gs.ship.y : ev.y,
                        ev.z === undefined ? gs.ship.z : ev.z, ev.power)
                    shake = Math.max(shake, 0.35 * ev.power)
                    audioController.playNoise(0.22, 0.1 + 0.1 * ev.power)
                } else if (ev.type === 'ping') {
                    audioController.playTone(880, 0.12, 'sine', 0.16)
                    audioController.playTone(1318, 0.2, 'sine', 0.12, 0.1)
                    // #6957 item 4: the survey pay is the quiet flip it was — say
                    // it the way the other payouts do, with the same numbers the
                    // sim awards (sim.js: SURVEY_PAY + (area-1)*50).
                    say(`SURVEYED  +${SURVEY_PAY + (gs.area - 1) * 50}`, 2.0, true)
                    const v = wreckVis.find((w) => Math.abs(w.w.x - ev.x) < 1 && Math.abs(w.w.z - ev.z) < 1)
                    if (v) v.doneFade = 1
                } else if (ev.type === 'clear') {
                    say(`AREA ${ev.area - 1} CLEAR  +${AREA_PAY * ev.area}  — THE WEATHER TURNS`, 3.2)
                    audioController.playSweep(320, 640, 0.35, 'triangle', 0.14)
                    audioController.playSweep(480, 960, 0.4, 'triangle', 0.1, 0, 0.12)
                    rebuildWrecks()
                    rebuildRigs() // new waters, new jackets
                } else if (ev.type === 'deliver') {
                    // set down on a rig: the wreck leaves the field, the rig's
                    // stack grows, the pay lands — thud, chime, a small shake.
                    // ev.pay is the real pay (tier bonus included, slice 5).
                    rebuildWrecks()
                    rebuildRigs()
                    say(`SET DOWN ON THE RIG  +${ev.pay}  — BETTER THAN THE HOLD`, 3.0)
                    audioController.playTone(98, 0.3, 'square', 0.15)          // the thud on the deck
                    audioController.playNoise(0.25, 0.13)                       // steel on steel
                    audioController.playSweep(520, 780, 0.3, 'triangle', 0.11, 0, 0.12) // the pay chime
                    shake = Math.max(shake, 0.3)
                } else if (ev.type === 'quota') {
                    fireQuota(ev)
                } else if (ev.type === 'lower') {
                    say('WINCH AWAY — LOWERING', 1.6)
                    audioController.playSweep(300, 120, 0.5, 'sawtooth', 0.05)
                } else if (ev.type === 'set') {
                    say('HOOK SET — HAULING', 1.8)
                    audioController.playNoise(0.16, 0.13)
                    audioController.playTone(150, 0.2, 'square', 0.09)
                    shake = Math.max(shake, 0.18)
                } else if (ev.type === 'breach') {
                    // the load breaks the surface — spray at the waterline, not the hull
                    const wy = seaHeight(gs.sea, ev.x, ev.z, gs.t, gs.storm)
                    burstSpray(ev.x, wy, ev.z, 0.6)
                    audioController.playNoise(0.3, 0.15)
                    say('SHE IS ABOARD', 1.6)
                } else if (ev.type === 'stow') {
                    // stowed aboard: the wreck is off the field — rebuild clears her mesh
                    rebuildWrecks()
                    say('SALVAGE STOWED ABOARD', 2.0)
                    audioController.playSweep(420, 840, 0.3, 'triangle', 0.12)
                } else if (ev.type === 'outrange') {
                    // the deck can't take it from here (#6398) — name the
                    // recovery loop the winch laws already allow
                    say('OUT OF RANGE — RELEASE, CREEP IN, HAUL AGAIN', 3.0)
                    audioController.playTone(392, 0.12, 'square', 0.1)
                    audioController.playTone(311, 0.18, 'square', 0.1, 0.13)
                } else if (ev.type === 'lastcall') {
                    // the final delivery for this rig (#6424) — one rising
                    // call, sine not square: set this load down, fill the contract
                    say('LAST LOAD FOR THIS RIG — SET HER DOWN, FILL THE CONTRACT', 3.0)
                    audioController.playTone(587, 0.1, 'sine', 0.11)
                    audioController.playTone(880, 0.2, 'sine', 0.09, 0.13)
                } else if (ev.type === 'warn') {
                    // the amber ring is where the bolt will fall — climb above
                    // the arc and the surge finds the water instead of her
                    say('STRIKE INBOUND — CLIMB ABOVE THE ARC', 2.4)
                    audioController.playTone(1245, 0.09, 'square', 0.1)
                    audioController.playTone(1245, 0.09, 'square', 0.08, 0.16)
                } else if (ev.type === 'strike') {
                    // the arc: from the cloud base down to the waterline — or
                    // to her, if she was still under it
                    const wy = seaHeight(gs.sea, ev.x, ev.z, gs.t, gs.storm)
                    throwBolt(ev.x, ev.z, CLOUD_Y - 6, wy)
                    flash = Math.max(flash, 0.45 + ev.power * 0.55)
                    const pan = Math.random() * 2 - 1 // juice pan — presentation only
                    audioController.playNoise(0.14, 0.08 + 0.16 * ev.power, pan)       // the crack
                    audioController.playSweep(110, 38, 1.3, 'sine', 0.24 * ev.power, pan, 0.25) // the roll
                    if (ev.hit) {
                        burstSpray(gs.ship.x, gs.ship.y - 4, gs.ship.z, 1)
                        shake = Math.max(shake, 0.55)
                        say(`STRUCK — HULL −${Math.round(ev.dmg)}`, 2.2)
                    } else {
                        burstSpray(ev.x, wy, ev.z, 0.4 + ev.power * 0.5) // the plume where it fell
                    }
                } else if (ev.type === 'clang') {
                    // steel on hull: the jacket's legs are solid below the deck
                    burstSpray(ev.x, ev.y - 3, ev.z, 0.3)
                    audioController.playTone(196, 0.18, 'square', 0.14)
                    audioController.playTone(147, 0.24, 'sawtooth', 0.1, 0.05)
                    audioController.playNoise(0.12, 0.12)
                    shake = Math.max(shake, 0.3)
                    say('STEEL — CLIP THE JACKET LEGS AND SHE BOUNCES OFF', 1.6)
                } else if (ev.type === 'crash') {
                    screenRef.current = 'over'
                    setScreen('over')
                    setResult({ score: gs.score, area: gs.area, seed: gs.seed, over: gs.over, top: topRef.current })
                    audioController.stopLoopEngine()
                    audioController.stopLoopNoise()
                    audioController.stopLoopWind()
                    audioController.playSweep(220, 40, 0.9, 'sawtooth', 0.2)
                    audioController.playNoise(0.6, 0.3)
                }
            }
        }

        const simTick = (pad) => {
            tickSim(gs, pad)
            drainEvents()
            if (isRecording() && !contractHoldsLoop()) recordLiveTick([pad])
        }

        const humanPad = () => currentPad('stick')

        // — draw —
        const tmpV = new THREE.Vector3()
        const tmpVP = new THREE.Vector3() // vapor spawn: ship-local → world
        const camTarget = new THREE.Vector3()
        const workAim = new THREE.Vector3()
        let workBlend = 0 // eases the work cam toward the hook while the winch works
        // #6948: the survey vantage — eases the chase rig high and back while
        // an unsurveyed wreck is inside the approach zone, so the ring + beam
        // stay in frame instead of hiding under the hull (#6945 item 1).
        let vantageBlend = 0
        let vantageAimed = false
        const vantageAim = new THREE.Vector3()
        const vantageGoal = new THREE.Vector3()
        let devCam = null // #6432 item 2: DEV-only camera override ({ i, lift }) — see deckView below
        const draw = (dt) => {
            const t = gs.t
            const s = gs.ship
            const playing = screenRef.current === 'play'

            // ship pose
            ship.group.position.set(s.x, s.y, s.z)
            ship.group.rotation.y = s.heading
            ship.group.rotation.z = -s.roll
            ship.group.rotation.x = -Math.max(-0.5, Math.min(0.5, s.vy / CRUISE)) * 0.55
            for (const p of ship.props) p.rotation.z += dt * 26

            // slice 6: crab and heel — the drawn pose answers the push.
            // windAt at the hull, renderer-eased so gusts build and fade;
            // the nose weathervanes upwind (≤ ~5°) and the hull heels
            // downwind (≤ ~7.5°), added to the turn bank. The pose stays a
            // function of logical state plus presentation easing — the same
            // category as the prop spin and the hook sway.
            const wNow = windAt(gs, s.x, s.z)
            const wEase = 1 - Math.exp(-dt * 1.1)
            windEase.x += (wNow.x - windEase.x) * wEase
            windEase.z += (wNow.z - windEase.z) * wEase
            const fxw = Math.sin(s.heading), fzw = Math.cos(s.heading)
            const wLat = windEase.x * fzw - windEase.z * fxw // + = blowing toward starboard
            const wLon = windEase.x * fxw + windEase.z * fzw // + = blowing toward the stern
            const windN = Math.max(-1, Math.min(1, wLat / CELL_WIND_MAX))
            ship.group.rotation.y += -windN * 0.09 // the nose yaws upwind (weathervane)
            ship.group.rotation.z += -windN * 0.13 // the hull heels downwind
            // the slung hook reads the air at the hull too — the idle sway
            // gains its downwind component
            ship.hook.rotation.x = Math.sin(t * 1.2) * 0.1 - ship.group.rotation.x * 0.6 + wLon * 0.03
            ship.hook.rotation.z = Math.sin(t * 0.83) * 0.09 - s.roll * 0.55 + wLat * 0.03
            ship.group.updateMatrixWorld() // the vapor spawns in ship-local space; the cable reads the same matrix

            // slice 6: vapor — above the push threshold pale wisps tear off
            // the windward side of the envelope. Spawned on the ellipsoid
            // surface facing into the wind (6.2 × 22, ship-local), they stream
            // downwind in world space and die in ~1 s.
            // #6350: the shape, not the knobs — an equator-level spawn (±2.5,
            // hull top +6.2) was geometrically invisible: with the wind along
            // the chase axis the wisps swept under the hull inside their life.
            // They ride the UPPER shoulder (+3..+8) and lift off it, so every
            // wisp ends its life above the envelope, against the sky.
            if (playing && wNow.push > VAPOR_PUSH_MIN) {
                vaporAcc = Math.min(vaporAcc + dt * (12 + wNow.push * 7), 6)
                const ln = Math.hypot(wLat, wLon) || 1
                const ux = -wLat / ln, uz = -wLon / ln // upwind, ship-local
                const rSurf = 1 / Math.hypot(ux / 6.2, uz / 22)
                while (vaporAcc >= 1) {
                    vaporAcc -= 1
                    const i = vaporCursor
                    vaporCursor = (vaporCursor + 1) % VAPOR_MAX
                    tmpVP.set(
                        ux * (rSurf + 1.4) + (vaporRng() - 0.5) * 5,
                        3 + vaporRng() * 5, // #6350: the upper shoulder — the hull top is +6.2
                        uz * (rSurf + 1.4) + (vaporRng() - 0.5) * 5,
                    ).applyMatrix4(ship.group.matrixWorld)
                    vaporPos[i * 3] = tmpVP.x
                    vaporPos[i * 3 + 1] = tmpVP.y
                    vaporPos[i * 3 + 2] = tmpVP.z
                    // #6350: stream with the wind — strong coupling, weak scatter —
                    // so the wisps draw a streak along the push, not a puff cloud
                    vaporVel[i * 3] = wNow.x * (2.0 + vaporRng() * 1.1) + (vaporRng() - 0.5) * 2
                    vaporVel[i * 3 + 1] = 4.5 + vaporRng() * 2.5 // #6350: the lift floor — the wisp rises off the silhouette
                    vaporVel[i * 3 + 2] = wNow.z * (2.0 + vaporRng() * 1.1) + (vaporRng() - 0.5) * 2
                    vaporLife[i] = 0.8 + vaporRng() * 0.5
                    vaporCol[i * 3] = 1; vaporCol[i * 3 + 1] = 1; vaporCol[i * 3 + 2] = 1
                }
            }

            // slice 6: the air howls — gain and brightness open together
            // with the push; #6367 keeps a breath of ambient sea-wind under
            // the bed so entering a gale isn't silence→pop. Peak unchanged.
            audioController.setLoopWind(0.006 + Math.min(0.044, wNow.push * 0.01), 300 + wNow.push * 260)

            // slice 12b: the crawl has a voice — under the urgent ring the
            // field brakes her 24→3.5 m/s and the SPD readout just number-
            // drops. The brake is a force, not a readout: entering the ring
            // one floor-drop sweep says so, and while it lasts the engine bed
            // ducks low and tight with a stick-vibration shimmy (the detune
            // wobble), back to the idle voice the moment the crawl ends.
            // Presentation only — the sim's hotUrgent is the law.
            const urgent = !!gs.hotUrgent
            if (urgent && !urgentPrev && playing) {
                audioController.playSweep(150, 48, 0.55, 'sawtooth', 0.13) // the floor drops out
                audioController.playTone(58, 0.5, 'square', 0.1, 0.02)       // the low thud the floor answers with
            }
            urgentPrev = urgent
            audioController.setLoopEngine(
                urgent ? 27 : 46,
                urgent ? 0.03 : 0.055,
                urgent ? 240 : 900,
                urgent ? Math.sin(t * 90) * 28 : 0,
            )

            const blink = (t % 1.25) < 0.09
            for (const st of ship.strobes) st.visible = blink
            hearth.position.set(s.x, s.y - 6.5, s.z)

            // — the winch cable: parked tease when stowed, live rig when out —
            // The rig anchors at the same ship-local point the tease hangs from
            // (0,-8,3.5). Early pay-out clamps the hook to the tease's parked
            // depth (anchor - 2.75) so the stowed→out switch has no jump: the
            // sim's stowed hook sits ABOVE the parked look, and until the real
            // hook drops past it the render holds the parked depth.
            const cableOut = gs.winch.state !== 'stowed'
            const hp = cableOut ? hookPos(gs) : null
            ship.hook.visible = !cableOut
            rig.group.visible = cableOut
            if (cableOut) {
                tmpV.set(0, -8, 3.5).applyMatrix4(ship.group.matrixWorld) // matrix fresh from the pose block
                rig.setCable(tmpV.x, tmpV.y, tmpV.z,
                    hp.x, Math.min(hp.y, tmpV.y - 2.75), hp.z)
            }

            // sea follows the ship on a 10 m grid — the shader is world-space,
            // so moving the plane never moves a wave
            sea.mesh.position.x = Math.round(s.x / 10) * 10
            sea.mesh.position.z = Math.round(s.z / 10) * 10
            sea.uniforms.uTime.value = t
            sea.uniforms.uStorm.value = gs.storm
            // foam normalisation: the crest envelope this storm can raise
            // (stormAmp × Σ component amps), so cn ∈ [-1, 1] at every rung
            let ampSum = 0
            for (const c of gs.sea.comps) ampSum += c.amp
            sea.uniforms.uAmpMax.value = stormAmp(gs.storm) * ampSum

            // sky rides the camera
            sky.mesh.position.copy(camera.position)
            flash *= Math.exp(-dt * 5.5)
            if (flash > 0.02 && Math.random() < 0.25) flash = Math.max(flash, 0.25) // flicker
            // the systems crackle from inside between bolts — a distant
            // brightening, visual only; the sim owns every real strike
            if (gs.cells.length && Math.random() < dt * 1.1) {
                cellFlick = 1
                flickCell = Math.floor(Math.random() * gs.cells.length)
            }
            cellFlick *= Math.exp(-dt * 6)
            sky.uniforms.uFlash.value = Math.max(flash, cellFlick * 0.1)
            // #11909 gap 2: the deck drift rides the sim clock — a paused
            // world holds its cloud mass still, like everything else
            sky.uniforms.uTime.value = t
            // slice 7: the moon dims with the approaching systems — the disc
            // and halo in the sky shader, the light that paints the hull, the
            // ambient sky and the silver edge on every crest all follow the
            // one law (moonDim), eased like the wind. The flash stays absolute:
            // a bolt is not the moon.
            const dimNow = moonDim(gs.cells, s.x, s.z)
            moonEase.v += (dimNow - moonEase.v) * (1 - Math.exp(-dt * 1.4))
            sky.uniforms.uMoonDim.value = moonEase.v
            cloudMoonDim.value = moonEase.v
            moon.intensity = 1.15 * (1 - moonEase.v * 0.8) + flash * 2.2
            hemi.intensity = 0.85 * (1 - moonEase.v * 0.35)
            sea.uniforms.uMoon.value.copy(MOON_COL).multiplyScalar(1 - moonEase.v * 0.85)

            // — the systems overhead: curtain walls that walk with the sim's
            // cells (waterline to deck), one crackling at a time —
            for (let i = 0; i < CELLS_MAX; i++) {
                const m = clouds[i]
                const wall = walls[i]
                const c = gs.cells[i]
                if (!c) { m.visible = false; wall.visible = false; continue }
                m.visible = true
                m.position.set(c.x, CLOUD_Y, c.z)
                m.scale.set(c.r, 1, c.r)
                wall.visible = true
                wall.position.set(c.x, 0, c.z)
                wall.scale.set(c.r, CLOUD_Y, c.r)
                const base = 0.55 + Math.min(0.35, gs.storm * 0.35)
                // the walls carry the read at gameplay altitude — opaque enough
                // to cut the horizon band at any range, thinner than the deck
                const wallBase = 0.52 + Math.min(0.2, gs.storm * 0.2)
                if (i === flickCell && cellFlick > 0.02) {
                    // the crackle: the mass lights from inside toward the
                    // bolt's white, then settles back to charcoal
                    cloudTmp.copy(cloudBase).lerp(cloudFlash, cellFlick * 0.55)
                    m.material.uniforms.uTint.value.copy(cloudTmp)
                    m.material.uniforms.uOpacity.value = base + cellFlick * 0.3
                    wallTmp.copy(wallBaseCol).lerp(cloudFlash, cellFlick * 0.55)
                    wall.material.uniforms.uTint.value.copy(wallTmp)
                    wall.material.uniforms.uOpacity.value = Math.min(0.85, wallBase + cellFlick * 0.25)
                } else {
                    m.material.uniforms.uTint.value.copy(cloudBase)
                    m.material.uniforms.uOpacity.value = base
                    wall.material.uniforms.uTint.value.copy(wallBaseCol)
                    wall.material.uniforms.uOpacity.value = wallBase
                }
            }

            // — the warning burns down with the fuse: the ring is the surge
            // radius (honest), the pulse quickens as the bolt falls.
            // #6957 item 3: when the ship is INSIDE the dodge arc and below
            // the arc (the surge zone) the hull covers the ring itself, so the
            // ring and the beam both burn stronger — reading the ring through
            // the hull is the legibility cue.
            const st = gs.strike
            if (st) {
                const wy = seaHeight(gs.sea, st.x, st.z, t, gs.storm)
                const frac = 1 - Math.max(0, st.fuse) / STRIKE_WARN
                const dShip = Math.hypot(s.x - st.x, s.z - st.z)
                const clear = s.y - wy
                const urgent = dShip < DODGE_R && clear < STRIKE_ALT + 2
                const pulse = 0.5 + 0.5 * Math.sin(t * (urgent ? 9 + frac * 22 : 5 + frac * 14))
                warnRing.visible = true
                warnRing.position.set(st.x, wy + 0.5, st.z)
                warnMat.opacity = (urgent ? 0.42 + frac * 0.58 : 0.2 + frac * 0.55) * (0.55 + pulse * 0.45)
                warnBeam.visible = true
                warnBeam.position.set(st.x, wy + 35, st.z)
                warnBeamMat.opacity = (urgent ? 0.11 : 0.04) + frac * (urgent ? 0.16 : 0.08) + pulse * (urgent ? 0.05 : 0.03)
            } else {
                warnRing.visible = false
                warnBeam.visible = false
            }

            // — the arc fades —
            if (boltLife > 0) {
                boltLife -= dt
                boltMat.opacity = Math.max(0, boltLife / BOLT_FADE) * 0.9
                if (boltLife <= 0) bolt.visible = false
            }

            // signal flares — climb, slow, hang, fall (slice 5, cosmetic)
            for (const f of flarePool) {
                if (f.life <= 0) continue
                f.life -= dt
                f.vy -= 16 * dt
                f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt
                f.mesh.position.set(f.x, f.y, f.z)
                const k = Math.max(0, f.life / f.max)
                f.mesh.material.opacity = Math.min(1, k * 2) * (0.7 + flareRng() * 0.3)
                f.mesh.scale.set(
                    0.8 + (1 - k) * 0.5,
                    1.3 + Math.max(0, f.vy) * 0.05,
                    0.8 + (1 - k) * 0.5,
                )
                // the halo rides the core: wider, softer, breathing with the
                // burn — the glow that makes the core read as a signal (#9491)
                f.halo.position.set(f.x, f.y, f.z)
                f.halo.visible = true
                f.halo.material.opacity = f.mesh.material.opacity * 0.38
                f.halo.scale.setScalar(3.4 + (1 - k) * 2.4 + flareRng() * 0.5)
                if (f.life <= 0) {
                    f.mesh.visible = false; f.mesh.material.opacity = 0
                    f.halo.visible = false; f.halo.material.opacity = 0
                }
            }

            // #9491: the crew's answer — the far stack fires back and the
            // crown of the filled rig blinks its reply for a beat
            if (answerIn > 0) {
                answerIn -= dt
                if (answerIn <= 0) {
                    const ay = seaHeight(gs.sea, answerX, answerZ, gs.t, gs.storm)
                    throwFlare(answerX, ay + RIG_DECK + 12.5, answerZ)
                    audioController.playTone(1318, 0.12, 'sine', 0.12)
                    audioController.playTone(988, 0.16, 'sine', 0.1, 0.1)
                    blinkIn = 1.4
                }
            }
            if (blinkIn > 0) blinkIn -= dt

            rainCells = gs.cells // the rain shears inside the sim's systems
            // #6424: the approach's weather tease rides the same refresh — the
            // rim's leak at the ship's position, read by dropReset's lean and
            // fringe (presentation law; the hash never sees it)
            teaseNow = cellTease(gs.cells, gs.ship.x, gs.ship.z)

            // wrecks bob on the same sea; rings float and pulse — except the
            // one on the hook, which rides the cable (grab point is submerged:
            // hook + WRECK_GRAB_DEPTH - WRECK_DECK puts the deck at the waterline)
            for (const v of wreckVis) {
                const w = v.w
                const riding = !!hp && gs.winch.wreck === w &&
                    (gs.winch.state === 'hooked' || gs.winch.state === 'hauling')
                v.strobe.visible = ((t + w.x * 0.13) % 1.6) < 0.1
                if (riding) {
                    v.group.position.set(hp.x, hp.y + WRECK_GRAB_DEPTH - WRECK_DECK, hp.z)
                    v.ring.visible = false
                    v.beam.visible = false
                    continue
                }
                v.ring.visible = true
                const h = seaHeight(gs.sea, w.x, w.z, t, gs.storm)
                v.group.position.set(w.x, h, w.z)
                v.wreck.position.y = 0
                const dShip = Math.hypot(w.x - s.x, w.z - s.z)
                if (w.surveyed || v.doneFade > 0) {
                    v.doneFade = Math.max(0, v.doneFade - dt * 0.5)
                    v.ring.material.color.setHex(PALETTE.ringDone)
                    v.ring.material.opacity = 0.5 * Math.max(v.doneFade, w.surveyed ? 0.25 : 0)
                    v.beam.visible = false
                } else {
                    const inside = dShip < SURVEY_R && s.y - h < 55
                    const pulse = inside ? 1 + Math.sin(t * 6) * 0.04 : 1
                    v.ring.scale.setScalar(pulse)
                    v.ring.material.opacity = inside ? 0.85 : 0.6 + w.progress / SURVEY_HOLD * 0.3
                    const frac = Math.min(1, w.progress / SURVEY_HOLD)
                    v.beam.visible = frac > 0.01
                    v.beam.scale.y = Math.max(0.01, frac * 34)
                    v.beam.position.y = frac * 17
                    v.beam.material.opacity = 0.24 + frac * 0.34
                }
            }

            // the rigs ride the swell (#6407): the deck-catch law reads the
            // legal water at the rig's own x/z every tick, so the group origin
            // mirrors it per frame — the wreck-bob's own pattern, same clock
            // (t = gs.t), so drawn deck == legal deck bit for bit. The flame
            // flickers, the crown beacon blinks.
            for (const v of rigVis) {
                v.group.position.y = seaHeight(gs.sea, v.r.x, v.r.z, t, gs.storm)
                // QA polish (#6404): the ring mirrors the sim's ring brake —
                // the same geometry law, the same altitude, one field (sim.js:
                // the rig rings). Faint over open water, bright and pulsing
                // inside: the brake reads before the stick does.
                const ringD = Math.hypot(v.r.x - s.x, v.r.z - s.z)
                const ringInside = ringD < SURVEY_R && s.y - seaHeight(gs.sea, s.x, s.z, t, gs.storm) < WINCH_ALT
                v.ring.scale.setScalar(ringInside ? 1 + Math.sin(t * 6) * 0.04 : 1)
                v.ring.material.opacity = ringInside ? 0.85 : 0.32
                // waterline (QA polish, #6430): each leg's foam ring, wet collar
                // and spray puff ride the LOCAL water at the leg's own footprint —
                // same clock, same law, one level below the group origin — so the
                // treatment tracks the swell exactly where the leg meets it.
                // Deterministic sin-pulses only (no rng streams) — presentation.
                if (v.water) {
                    for (const leg of v.water) {
                        const wy = seaHeight(gs.sea, v.r.x + leg.lx, v.r.z + leg.lz, t, gs.storm) - v.group.position.y
                        leg.foam.position.y = wy + 0.05
                        leg.collar.position.y = wy
                        leg.puff.position.y = wy + 0.42
                        const fs = 1 + Math.sin(t * 2.2 + leg.phase) * 0.12
                        leg.foam.scale.setScalar(fs)
                        leg.foam.material.opacity = 0.38 + Math.sin(t * 2.2 + leg.phase) * 0.1
                        const ps = 0.85 + Math.sin(t * 2.9 + leg.phase) * 0.2
                        leg.puff.scale.set(ps, ps * 1.35, ps)
                        leg.puff.material.opacity = 0.16 + (Math.sin(t * 2.9 + leg.phase) + 1) * 0.07
                    }
                }
                v.flame.scale.set(
                    1 + Math.random() * 0.35,
                    0.85 + Math.random() * 0.5,
                    1 + Math.random() * 0.35,
                )
                v.flame.material.opacity = 0.65 + Math.random() * 0.35
                // QA polish (#6424): the crown blinks on the rig's OWN tier
                // cadence (art.js tierFlare — the flare law), so an upgrade
                // reads as rhythm at distance even when the hue cannot; T1
                // keeps the shipped 2.0 s / 0.14 s beat, law.
                const fl = tierFlare(v.r.tier)
                // #9491: the crew's reply — during the answer beat the filled
                // rig's crown HOLDS lit against the cadence blink: the payout
                // is answered, not just fired
                const answering = blinkIn > 0 && v === answerRig
                v.beacon.visible = ((t + v.r.x * 0.07) % fl.period) < fl.on || answering
                // night legibility (#6432): the halos keep the rig reading at
                // range — the beacon's tier-coloured halo waits faint between
                // blinks and swells when the core fires; the flame's glow
                // flickers with the flame. Same additive language as the wreck
                // strobes, so both hearths read as one family.
                v.beaconHalo.material.opacity = answering ? 0.85 : (v.beacon.visible ? 0.5 : 0.16)
                v.beaconHalo.scale.setScalar(answering ? 4.4 : (v.beacon.visible ? 3.4 : 2.8))
                // and the deck spill (#6424): the flash lands on the deck
                // around the derrick foot — a tier-coloured pool that swells
                // with the blink, the upgrade's colour read at range.
                v.beaconSpill.material.opacity = v.beacon.visible ? 0.3 : 0.08
                v.beaconSpill.scale.setScalar(v.beacon.visible ? 1.12 : 1)
                v.flameHalo.material.opacity = 0.12 + v.flame.material.opacity * 0.2
                // slice 8: the board mirrors the sim's task — repaint exactly
                // when contractBoard's read moves — and swivels to the pilot
                // (yaw only: the panel stays vertical, the text never skews).
                // The pay line (#6393 gap 4) rides the current area; a clear
                // rebuilds the boards, so the rate card is never stale.
                const read = contractBoard(v.r)
                if (boardDirty(v.board.read, read)) v.board.redraw(read, gs.area)
                v.board.group.rotation.y = Math.atan2(gs.ship.x - v.r.x, gs.ship.z - v.r.z)
            }

            // rain — world-space streaks pooled around the ship
            const rainN = Math.floor(RAIN_MAX * Math.min(1, gs.storm * 1.25))
            for (let i = 0; i < rainN; i++) {
                const i3 = i * 3, i6 = i * 6
                rainPos[i6] += rainVel[i3] * dt
                rainPos[i6 + 1] += rainVel[i3 + 1] * dt
                rainPos[i6 + 2] += rainVel[i3 + 2] * dt
                rainPos[i6 + 3] = rainPos[i6] - rainVel[i3] * 0.045
                rainPos[i6 + 4] = rainPos[i6 + 1] - rainVel[i3 + 1] * 0.045
                rainPos[i6 + 5] = rainPos[i6 + 2] - rainVel[i3 + 2] * 0.045
                if (rainPos[i6 + 1] < s.y - 60 ||
                    Math.abs(rainPos[i6] - s.x) > 130 || Math.abs(rainPos[i6 + 2] - s.z) > 130) {
                    dropReset(i, s.x, s.y, s.z)
                }
            }
            rainGeo.setDrawRange(0, rainN * 2)
            rainGeo.attributes.position.needsUpdate = true
            rainMat.opacity = 0.2 + gs.storm * 0.25

            // spray
            for (let i = 0; i < SPRAY_MAX; i++) {
                if (sprayLife[i] <= 0) { sprayPos[i * 3 + 1] = -9999; continue }
                sprayLife[i] -= dt
                sprayVel[i * 3 + 1] -= 22 * dt
                sprayPos[i * 3] += sprayVel[i * 3] * dt
                sprayPos[i * 3 + 1] += sprayVel[i * 3 + 1] * dt
                sprayPos[i * 3 + 2] += sprayVel[i * 3 + 2] * dt
            }
            sprayGeo.attributes.position.needsUpdate = true
            sprayMat.opacity = 0.85

            // slice 6: vapor — drifts downwind on #6350's lift floor, and the
            // additive color fades each wisp out over its last 0.4 s.
            // #6350: per-wisp brightness caps as push climbs — spawn rate grows
            // with push, so without this cap overlapping cells (sum past 6 m/s)
            // would stack additive wisps into a haze over the envelope.
            const vaporDim = Math.min(1, 2.6 / Math.max(2, wNow.push))
            for (let i = 0; i < VAPOR_MAX; i++) {
                if (vaporLife[i] <= 0) { vaporPos[i * 3 + 1] = -9999; continue }
                vaporLife[i] -= dt
                vaporPos[i * 3] += vaporVel[i * 3] * dt
                vaporPos[i * 3 + 1] += vaporVel[i * 3 + 1] * dt
                vaporPos[i * 3 + 2] += vaporVel[i * 3 + 2] * dt
                const k = Math.min(1, vaporLife[i] / 0.4) * vaporDim
                vaporCol[i * 3] = k; vaporCol[i * 3 + 1] = k; vaporCol[i * 3 + 2] = k
            }
            vaporGeo.attributes.position.needsUpdate = true
            vaporGeo.attributes.color.needsUpdate = true

            // camera — chase in play, slow orbit on the title
            shake *= Math.exp(-dt * 3.2)
            if (playing) {
                const fx = Math.sin(s.heading), fz = Math.cos(s.heading)
                // #6948: the survey vantage — inside an unsurveyed wreck's
                // approach zone the law (sim.js `surveyVantage`) wants the
                // rig high and back and the look down on the ring, so ship
                // and target share the frame instead of the hull covering
                // the very stretch you steer into (#6945 item 1). The want
                // is law; only the ease lives here — the hash never sees
                // the camera. #6957: an along-axis lift cannot clear the
                // envelope (the camera→ring line runs straight through the
                // ~47 m long airship), so the vantage rig also steps aside:
                // a lateral offset off the forward axis puts the line
                // camera→ring outside the envelope while keeping both
                // the nose and the ring in frame.
                const vant = surveyVantage(gs)
                vantageBlend += (vant.want - vantageBlend) * Math.min(1, dt * 2.2)
                const vb = vantageBlend
                // the envelope is ~47 m long — the chase rig has to sit well
                // clear of the stern or the ship fills the frame — and the
                // vantage steps it sideways too, so the look down on the
                // ring never passes through the hull (the along-axis law
                // 48+vb*20 / 19+vb*20 stays pure — the §20 mirror pins it)
                const SIDE = vb * 27
                const rx = -Math.cos(s.heading), rz = Math.sin(s.heading)
                camTarget.set(
                    s.x - fx * (48 + vb * 20) + rx * SIDE + (Math.random() - 0.5) * shake * 1.6,
                    s.y + 19 + vb * 20 + (Math.random() - 0.5) * shake * 1.2,
                    s.z - fz * (48 + vb * 20) + rz * SIDE + (Math.random() - 0.5) * shake * 1.6,
                )
                if (!camInit) { camera.position.copy(camTarget); camInit = true }
                else camera.position.lerp(camTarget, 1 - Math.exp(-dt * 3.4))
                tmpV.set(s.x + fx * 14, s.y - 2, s.z + fz * 14)
                if (vb > 0.01 && vant.idx >= 0) {
                    // the aim eases toward the ring (water + 6 m, so the
                    // beam reads above it); a flip between wrecks glides.
                    // The snap happens only while the vantage is out, where
                    // the lerp weight is ~0 — invisible.
                    const w = gs.wrecks[vant.idx]
                    const wh = seaHeight(gs.sea, w.x, w.z, gs.t, gs.storm)
                    vantageGoal.set(w.x, wh + 6, w.z)
                    vantageAim.lerp(vantageGoal, vantageAimed ? 1 - Math.exp(-dt * 4) : 1)
                    vantageAimed = true
                    tmpV.lerp(vantageAim, vb)
                } else {
                    vantageAimed = false
                }
                // the work cam: while the winch is working the ship DP-holds and
                // the look eases down to the hook — the breach is the money shot
                const winchWorking = gs.winch.state === 'lowering' ||
                    gs.winch.state === 'hooked' || gs.winch.state === 'hauling'
                workBlend += ((winchWorking ? 1 : 0) - workBlend) * Math.min(1, dt * 2.5)
                if (hp && workBlend > 0.01) {
                    workAim.set(hp.x, hp.y + 5, hp.z)
                    tmpV.lerp(workAim, workBlend)
                }
                camera.lookAt(tmpV)
            } else {
                attrT += dt
                const a = attrT * 0.16
                camTarget.set(s.x + Math.sin(a) * 70, s.y + 22, s.z + Math.cos(a) * 70)
                if (!camInit) { camera.position.copy(camTarget); camInit = true }
                else camera.position.lerp(camTarget, 1 - Math.exp(-dt * 2.2))
                camera.lookAt(s.x, s.y - 2, s.z)
            }
            // #6432 item 2: DEV-only vantage — the deck-side camera that frames
            // a rig's placed-silhouette row, so the delivery log reads in one
            // shot. Locked to the rig every frame (it rides the swell), so the
            // row stays framed while the sea moves under it. The envelope and
            // the field get out of the way: the envelope parks over the deck
            // mid-delivery and would block the very row the vantage exists to
            // read, and full-scale hulls drift between the camera and deck.
            ship.group.visible = !devCam
            for (const v of wreckVis) v.group.visible = !devCam
            if (devCam) {
                const r = gs.rigs[devCam.i]
                if (r) {
                    const dy = rigDeckY(gs.sea, r.x, r.z, gs.t, gs.storm)
                    // elevated frontal: a grazing angle stacks the silhouettes
                    // into one mass — the row only reads looking down on it
                    camera.position.set(r.x, dy + 15 + devCam.lift, r.z + 30)
                    camera.lookAt(r.x, dy + 0.5, r.z + 0.75)
                }
            }

            // HUD (DOM refs — no React re-render per frame)
            const hud = hudRef.current
            if (hud.hull) {
                const frac = Math.max(0, gs.hull / HULL_MAX)
                hud.hull.style.width = `${frac * 100}%`
                hud.hull.style.background = frac > 0.55 ? '#7fe2a0' : frac > 0.28 ? '#ffd9a0' : '#ff8d80'
            }
            if (hud.wrecks) {
                const delivered = gs.rigs.reduce((n, r) => n + r.delivered, 0)
                hud.wrecks.textContent = `WRECKS ${gs.wrecks.filter((w) => w.surveyed).length}/${gs.wrecks.length}` +
                    (delivered ? ` · RIG +${delivered}` : '')
            }
            if (hud.storm) hud.storm.style.width = `${Math.min(100, gs.storm * 100)}%`
            if (hud.score) hud.score.textContent = `SCORE ${gs.score}`
            // the record lives the moment it is passed (Joust's law): a tab
            // closed mid-run still keeps the best run flown
            if (gs.score > topRef.current) {
                topRef.current = gs.score
                setTop(gs.score)
                try { localStorage.setItem(TOP_KEY, String(gs.score)) } catch { /* private mode */ }
            }
            if (hud.alt) hud.alt.textContent = `ALT ${Math.max(0, Math.round(s.y - seaHeight(gs.sea, s.x, s.z, t, gs.storm)))}m`
            if (hud.hdg) {
                const deg = ((s.heading * 180 / Math.PI) % 360 + 360) % 360
                hud.hdg.textContent = `HDG ${String(Math.round(deg)).padStart(3, '0')}`
            }
            // #6945 item 2: wayfinding — the law's own read, as a bearing
            // relative to the nose (0 = ahead) + distance. Wreck warm, rig
            // amber, dimmed when there is nothing worth pointing at.
            if (hud.salv) {
                const tg = salvageTarget(gs)
                if (tg) {
                    const rel = (((tg.bearing - s.heading) * 180 / Math.PI) % 360 + 360) % 360
                    hud.salv.textContent = `SALV ${String(Math.round(rel) % 360).padStart(3, '0')}° ${Math.round(tg.dist)}m`
                    hud.salv.style.color = tg.kind === 'rig' ? '#ffc857' : '#ffb35c'
                    hud.salv.style.opacity = '1'
                } else {
                    hud.salv.textContent = 'SALV ---'
                    hud.salv.style.color = '#5f7683'
                    hud.salv.style.opacity = '0.55'
                }
            }
            // m/s → knots; the field brake reads as a real speed drop (24→6 m/s ≈ 47→12 KN)
            if (hud.spd) hud.spd.textContent = `SPD ${Math.round(gs.ship.speed * 1.94)} KN`
            if (hud.winch) {
                const w = gs.winch
                if (w.state === 'stowed') {
                    hud.winch.textContent = 'WINCH STOWED — HOLD A AT A SURVEYED WRECK'
                    hud.winch.style.color = '#5f7683'
                    hud.carry.style.opacity = '0'
                } else {
                    const verb = { lowering: 'LOWERING', hooked: 'HOOKED — HOLD A TO HAUL', hauling: 'HAULING', retracting: 'RETRACTING' }[w.state] || w.state
                    let line = `WINCH ${w.L.toFixed(1)}m — ${verb}`
                    // wet loads drag the ship (CARRY_WET_DRAG) — say so right
                    // next to the state, not on the carry line
                    if (w.wet) line += ' · WET LOAD — SHE DRAGS'
                    hud.winch.textContent = line
                    hud.winch.style.color = w.wreck ? '#ffd9a0' : '#8fa8b5'
                    // the set-down band (CATCH_HEADROOM) — the one thing the
                    // player has to get right before the deck will take the
                    // load — stated as numbers, not implied. The band is the
                    // ship's altitude above the deck: the legs are solid below
                    // RIG_SOLID_BELOW of it, and above CATCH_HEADROOM the load
                    // sails past and stows aboard
                    if (w.wreck && w.state !== 'lowering') {
                        let near = null, nd = Infinity
                        for (const r of gs.rigs) {
                            const d = Math.hypot(r.x - s.x, r.z - s.z)
                            if (d < nd) { nd = d; near = r }
                        }
                        if (near && nd < CARRY_RANGE) {
                            const deckY = rigDeckY(gs.sea, near.x, near.z, t, gs.storm)
                            const clearance = s.y - deckY
                            const tooHigh = clearance >= CATCH_HEADROOM
                            const tooLow = clearance < RIG_SOLID_BELOW
                            hud.carry.textContent =
                                `RIG T${near.tier} · CONTRACT ${near.contractLen - near.contract}/${near.contractLen} · BAND ${RIG_SOLID_BELOW}–${CATCH_HEADROOM} m · NOW ${Math.round(clearance)} m — ${tooHigh ? 'TOO HIGH — LOWER HER' : tooLow ? 'TOO LOW — STEEL BELOW' : 'LOW ENOUGH — SET HER DOWN'}`
                            hud.carry.style.color = tooHigh ? '#ff9d6b' : tooLow ? '#ff8d80' : '#7fe2a0'
                            hud.carry.style.opacity = '1'
                        } else {
                            hud.carry.style.opacity = '0'
                        }
                    } else {
                        hud.carry.style.opacity = '0'
                    }
                }
            }
            if (hud.msg) {
                if (msgs.length) {
                    msgs[0].ttl -= dt
                    if (msgs[0].ttl <= 0) msgs.shift()
                }
                const m = msgs[0]
                hud.msg.textContent = m ? m.text : ''
                hud.msg.style.opacity = m ? Math.min(1, m.ttl * 2) : 0
            }

            // #6945 item 2: the off-frame chevron — rings and crowns already
            // mark an on-frame target; this fires only when the law's target
            // is off camera. Project it, flip through the centre when it is
            // behind the camera plane, clamp to the rim, and point the glyph
            // at it. DOM, pointerEvents none — the canvas never sees it.
            const chev = hud.chev
            if (chev) {
                // #6965: the rim carries one tell at a time — while a bolt is
                // pending the strike owns it (survival beats wayfinding); the
                // strike chevron below fires in its place.
                const tg = playing && !devCam && !gs.strike ? salvageTarget(gs) : null
                if (!tg) {
                    chev.style.display = 'none'
                } else {
                    camera.updateMatrixWorld()
                    tmpV.set(tg.x, seaHeight(gs.sea, tg.x, tg.z, t, gs.storm) + 6, tg.z)
                    tmpV.project(camera)
                    let nx = tmpV.x, ny = tmpV.y
                    const behind = tmpV.z > 1
                    if (behind) { nx = -nx; ny = -ny }   // behind the camera plane: flip
                    // #6965: the rim is the VISIBLE rim — pixel clamp inside the
                    // rails, the one law shared with the strike chevron below
                    const rim = rimTell(nx, ny, behind, wrap.clientWidth, wrap.clientHeight, railW)
                    if (!rim) {
                        chev.style.display = 'none'
                    } else {
                        chev.style.display = 'block'
                        chev.style.left = `${rim.cx}px`
                        chev.style.top = `${rim.cy}px`
                        chev.style.transform = `translate(-50%, -50%) rotate(${rim.rot}deg)`
                        chev.style.color = tg.kind === 'rig' ? '#ffc857' : '#ffb35c'
                    }
                }
            }

            // #6965: the strike tell owns the frame — the off-frame impact
            // takes the rim (the wayfinding chevron yielded above), the glyph
            // points at it, and the live fuse rides beside it. The on-frame
            // case is already told: the ring draws over the hull now. Same
            // projection law as the wayfinding chevron — flip through the
            // centre behind the camera plane, clamp to 0.88 of NDC. DOM,
            // pointerEvents none — the canvas never sees it.
            const sc = hud.strikeChev
            if (sc) {
                const stNow = playing && !devCam ? gs.strike : null
                if (!stNow) {
                    sc.style.display = 'none'
                } else {
                    camera.updateMatrixWorld()
                    // #6965: the ring carries the tell whenever any of it is
                    // over the visible water — rim and centre, not centre alone
                    const ringOn = ringOnFrame(stNow, gs.sea, t, gs.storm, camera, tmpV,
                        wrap.clientWidth, wrap.clientHeight, railW)
                    tmpV.set(stNow.x, seaHeight(gs.sea, stNow.x, stNow.z, t, gs.storm) + 6, stNow.z)
                    tmpV.project(camera)
                    let nx = tmpV.x, ny = tmpV.y
                    const behind = tmpV.z > 1
                    if (behind) { nx = -nx; ny = -ny }   // behind the camera plane: flip
                    // the visible-rim law — the same one the wayfinding chevron
                    // rides above; the tell lands on the water's rim, not the wood
                    const rim = ringOn ? null : rimTell(nx, ny, behind, wrap.clientWidth, wrap.clientHeight, railW)
                    if (!rim) {
                        // the ring carries it — and it can no longer hide
                        sc.style.display = 'none'
                    } else {
                        sc.style.display = 'block'
                        sc.style.left = `${rim.cx}px`
                        sc.style.top = `${rim.cy}px`
                        sc.style.transform = 'translate(-50%, -50%)'
                        hud.strikeGlyph.style.transform = `rotate(${rim.rot}deg)`
                        hud.strikeFuse.textContent = `${Math.max(0, stNow.fuse).toFixed(1)}s`
                    }
                }
            }

            renderer.render(scene, camera)
        }

        // — the loop —
        let raf = 0
        let last = performance.now()
        let acc = 0
        function loop(now) {
            raf = requestAnimationFrame(loop)
            const frameDt = Math.min(0.1, Math.max(0.001, (now - last) / 1000))
            acc += Math.min(now - last, 250)
            last = now
            const locked = import.meta.env.DEV && contractHoldsLoop()
            while (acc >= SIM_MS) {
                if (!pausedRef.current && !locked) {
                    if (screenRef.current === 'play') simTick(humanPad())
                    else {
                        // attract: the ship flies itself — same autopilot the
                        // harness win-proves. A done attract sim re-seeds.
                        if (gs.done) { gs = makeGame(ATTRACT_SEED); rebuildWrecks(); rebuildRigs(); camInit = false }
                        simTick(autopilotPad(gs))
                    }
                }
                acc -= SIM_MS
            }
            draw(frameDt)
        }

        // #6965: the chrome rail width over the full-bleed canvas (resize
        // reads it; the rim tells clamp inside it)
        let railW = 0
        const resize = () => {
            const w = wrap.clientWidth, h = wrap.clientHeight
            setNarrowUI(w < 480)
            renderer.setSize(w, h, false)
            camera.aspect = w / Math.max(1, h)
            camera.updateProjectionMatrix()
            // #6965: the rails are chrome over the full-bleed canvas — the rim
            // tells clamp inside them (rimTell), so the loop needs their width
            railW = parseFloat(getComputedStyle(wrap).getPropertyValue('--rail-w')) || 0
        }
        resize()
        window.addEventListener('resize', resize)

        // — contract —
        exposeGame({
            id: 'skyhook-salvage',
            method: 'stick',
            reads: ['up', 'down', 'left', 'right'],
            buttons: ['a'],
            reset: (seed) => {
                beginRun(seed >>> 0)
                return stateOf(gs)
            },
            tick: (pad) => {
                if (screenRef.current !== 'play') {
                    // the attract loop is the win-proof: same autopilot
                    simTick(autopilotPad(gs))
                } else {
                    simTick({
                        // the same sign law the sim reads (#12710): negative y = up
                        up: !!(pad.up || pad.y < -0.25),
                        down: !!(pad.down || pad.y > 0.25),
                        left: !!(pad.left || pad.x < -0.25),
                        right: !!(pad.right || pad.x > 0.25),
                        a: !!pad.a, // the winch motor — held lowers/hauls, released holds
                    })
                }
                return stateOf(gs)
            },
            state: () => stateOf(gs),
            canvas: () => canvas,
            draw: () => draw(SIM_MS / 1000),
        })
        exposeFeedbackState(() => ({
            seed: gs.seed, tick: gs.tick, score: gs.score, done: gs.done, area: gs.area, top: topRef.current,
        }))

        if (import.meta.env.DEV) {
            window.__skyhookTest = {
                start: (seed) => beginRun(seed),
                state: () => stateOf(gs),
                // QA (#6957): the vantage camera's live pose — pure read,
                // never moves the law. Browser proof of the survey vantage.
                camPose: () => {
                    camera.updateMatrixWorld()
                    const v = new THREE.Vector3()
                    camera.getWorldDirection(v)
                    const fwd = [v.x, v.y, v.z]
                    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
                    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1)
                    const s = gs.ship
                    const vant = surveyVantage(gs)
                    const w = vant.idx >= 0 ? gs.wrecks[vant.idx] : null
                    return {
                        cam: [Math.round(camera.position.x * 10) / 10, Math.round(camera.position.y * 10) / 10, Math.round(camera.position.z * 10) / 10],
                        fwd: fwd.map((n) => Math.round(n * 100) / 100),
                        right: [Math.round(right.x * 100) / 100, Math.round(right.y * 100) / 100, Math.round(right.z * 100) / 100],
                        up: [Math.round(up.x * 100) / 100, Math.round(up.y * 100) / 100, Math.round(up.z * 100) / 100],
                        fov: Math.round(camera.fov * 10) / 10,
                        aspect: Math.round(camera.aspect * 100) / 100,
                        want: Math.round(vant.want * 1000) / 1000,
                        blend: Math.round(vantageBlend * 1000) / 1000,
                        idx: vant.idx,
                        ship: { x: Math.round(s.x * 10) / 10, y: Math.round(s.y * 10) / 10, z: Math.round(s.z * 10) / 10, heading: Math.round(s.heading * 1000) / 1000 },
                        wreck: w ? { x: Math.round(w.x * 10) / 10, z: Math.round(w.z * 10) / 10 } : null,
                    }
                },
                screen: () => screenRef.current,
                cells: () => gs.cells.map((c) => ({ x: Math.round(c.x), z: Math.round(c.z), r: Math.round(c.r) })),
                // slice 6: the live wind vector at the hull, from the same law
                // that pushes it — the browser proof reads this
                wind: () => {
                    const w = windAt(gs, gs.ship.x, gs.ship.z)
                    return { x: w.x, z: w.z, push: w.push }
                },
                // slice 7: the live moon dim at the hull — target from the law,
                // ease what the renderer draws — the browser proof reads this
                moon: () => ({
                    dim: moonDim(gs.cells, gs.ship.x, gs.ship.z),
                    ease: moonEase.v,
                    light: moon.intensity,
                }),
                // slice 8: the live board at rig i — the read from the law and
                // the yaw the panel wears — the browser proof reads both: the
                // yaw must face the ship, the read must track the sim
                board: (i = 0) => {
                    const v = rigVis[i]
                    if (!v) return 'no rigs'
                    return {
                        read: contractBoard(v.r),
                        pay: rigPay(v.r.tier || 1, gs.area),
                        yaw: v.board.group.rotation.y,
                        wantYaw: Math.atan2(gs.ship.x - v.r.x, gs.ship.z - v.r.z),
                    }
                },
                // slice 11 (#6407): the rig's deck — the height the sim's
                // set-down law reads and the height the renderer draws. They
                // must agree to the float: drawnDeck is the group origin the
                // loop set this frame, legalDeck is the law's own number.
                rigY: (i = 0) => {
                    const v = rigVis[i]
                    if (!v) return 'no rigs'
                    const drawnDeck = v.group.position.y + RIG_DECK
                    const legalDeck = rigDeckY(gs.sea, v.r.x, v.r.z, gs.t, gs.storm)
                    return {
                        drawnDeck, legalDeck,
                        diverge: drawnDeck - legalDeck,
                        storm: gs.storm,
                    }
                },
                // #6430: the waterline treatment — the ring/collar the renderer
                // sets this frame vs the law's own seaHeight at each footprint.
                // The browser proof reads the divergence directly; with the
                // mirror wired it is 0 at every storm.
                waterline: (i = 0) => {
                    const v = rigVis[i]
                    if (!v || !v.water) return 'no rigs'
                    return v.water.map((leg) => {
                        const localWater = seaHeight(gs.sea, v.r.x + leg.lx, v.r.z + leg.lz, gs.t, gs.storm) - v.group.position.y
                        return {
                            lx: leg.lx, lz: leg.lz,
                            localWater,
                            foamY: leg.foam.position.y,
                            collarY: leg.collar.position.y,
                            puffY: leg.puff.position.y,
                            diverge: leg.collar.position.y - localWater,
                        }
                    })
                },
                // park the ship at the core of cell i — max push, so the
                // attitude, the vapor and the audio bed all fire at once.
                // `dist` parks the ship `dist` m out from the cell, facing it —
                // the curtain-silhouette proof hook (#6318): before/after shots
                // of the storm wall from the same spot. (The #6318 hook used to
                // shadow this one — duplicate keys, last wins, the documented
                // core-park dead; merged into one hook.) Cells drift with their
                // wind, so re-warp right before the capture, not before a drive.
                warpCell: (i = 0, dist = 0, bearing = null) => {
                    const c = gs.cells[i]
                    if (!c) return 'no cells'
                    const s = gs.ship
                    if (dist > 0) {
                        if (bearing == null) {
                            s.x = c.x + dist; s.z = c.z
                            s.heading = -Math.PI / 2   // forward is (sin h, cos h) → at the cell
                        } else {
                            // optional bearing (#8307 gap-2 proof): park on the
                            // given azimuth from the cell, still facing it — a
                            // proof can shoot the curtain from the moon side.
                            s.x = c.x + Math.sin(bearing) * dist
                            s.z = c.z + Math.cos(bearing) * dist
                            s.heading = bearing + Math.PI
                        }
                    } else {
                        s.x = c.x; s.z = c.z
                    }
                    s.speed = 0; s.pvx = 0; s.pvz = 0; s.vy = 0
                    s.y = seaHeight(gs.sea, s.x, s.z, gs.t, gs.storm) + 30
                    return dist > 0
                        ? `warped to cell ${i} r${Math.round(c.r)} dist ${dist}`
                        : `warped to cell ${i} (r ${Math.round(c.r)})`
                },
                // #6367: point the ship's nose at the moon's azimuth — the
                // before/after proof hook for the low-moon disc (the warpCell
                // precedent). The chase cam frames the disc at the top of the
                // shot once the moon rides under ~10° elevation.
                faceMoon: () => {
                    const s = gs.ship
                    s.heading = Math.atan2(PALETTE.moonDir[0], PALETTE.moonDir[2])
                    s.speed = 0; s.pvx = 0; s.pvz = 0
                    return 'facing moon'
                },
                // park the ship `dist` m off rig i, facing it — the slice-5
                // proof hook: flare, beacon and say-line all live at the rig.
                // Slice 9: dist is a parameter (the warpCell precedent) — 26 m
                // puts the board chip within reading distance.
                warp: (i = 0, dist = 70) => {
                    const r = gs.rigs[i]
                    if (!r) return 'no rigs'
                    const s = gs.ship
                    s.x = r.x + dist; s.z = r.z
                    s.heading = -Math.PI / 2   // forward is (sin h, cos h) → at the rig
                    s.speed = 0; s.pvx = 0; s.pvz = 0; s.vy = 0
                    s.y = seaHeight(gs.sea, s.x, s.z, gs.t, gs.storm) + 30
                    return `warped to rig ${i} T${r.tier} at ${dist} m`
                },
                // #6948: park the ship `dist` m off wreck i, facing it at the
                // survey altitude — the vantage proof hook (the warp precedent):
                // the browser proof reads `vantage()` here and the ring must
                // stay in frame. dist 0 sits the hull on the wreck.
                warpWreck: (i = 0, dist = 60) => {
                    const w = gs.wrecks[i]
                    if (!w) return 'no wrecks'
                    const s = gs.ship
                    s.x = w.x + dist; s.z = w.z
                    s.heading = -Math.PI / 2   // forward is (sin h, cos h) → at the wreck
                    s.speed = 0; s.pvx = 0; s.pvz = 0; s.vy = 0
                    s.y = seaHeight(gs.sea, s.x, s.z, gs.t, gs.storm) + 50
                    return `warped to wreck ${i} at ${dist} m (surveyed=${w.surveyed})`
                },
                // #6948: the survey vantage — the law's read (idx/dist/want)
                // and the ease the renderer actually wears. The browser proof
                // reads both: inside the approach zone want rides to 1 and the
                // ease follows it; away from any wreck want falls to 0.
                vantage: () => {
                    const v = surveyVantage(gs)
                    return {
                        idx: v.idx, dist: Math.round(v.dist), want: Math.round(v.want * 1000) / 1000,
                        blend: Math.round(vantageBlend * 1000) / 1000,
                    }
                },
                // slice 9: set rig i to tier n — the crown-ramp proof hook.
                // Re-tasks the contract like the sim and rebuilds, so the
                // beacon and the board chip both repaint from the law; returns
                // the law's colour and the beacon's actual one (they must agree).
                tier: (i = 0, n = 5) => {
                    const r = gs.rigs[i]
                    if (!r) return 'no rigs'
                    r.tier = Math.max(1, Math.round(n))
                    r.contractLen = RIG_QUOTA + (gs.area - 1) * RIG_QUOTA_AREA_STEP + (r.tier - 1)
                    r.contract = r.contractLen
                    rebuildRigs()
                    const v = rigVis[i]
                    return {
                        tier: r.tier,
                        x: r.x,
                        wantHex: '#' + tierBeacon(r.tier).toString(16).padStart(6, '0'),
                        gotHex: v ? '#' + v.beacon.material.color.getHex().toString(16).padStart(6, '0') : 'no rig vis',
                        // #6424: the flare law's cadence and the deck spill the
                        // draw loop wears — the browser proof reads both beside
                        // the colour (law and steel must agree, as with hex)
                        wantFlare: tierFlare(r.tier),
                        spillOpacity: v ? v.beaconSpill.material.opacity : -1,
                    }
                },
                // #6424: the approach's weather tease — cellTease at the ship,
                // the same read dropReset's lean and fringe use. Far from any
                // rim it is { tease: 0 }; at a rim's edge it bites.
                tease: () => cellTease(gs.cells, gs.ship.x, gs.ship.z),
                // #6398: stage a hooked load `dist` m from rig i in the given
                // carry mode, head 11 above the deck — the out-of-range
                // callout's browser proof (the warp/tier precedent). The field
                // is parked far away so the rig's own ring is the only one.
                stageLoad: (i = 0, dist = 25, wet = true) => {
                    const r = gs.rigs[i]
                    if (!r) return 'no rigs'
                    const w = gs.wrecks[0]
                    if (!w) return 'no wrecks'
                    w.surveyed = true; w.progress = SURVEY_HOLD
                    const s = gs.ship, wch = gs.winch
                    const ang = Math.PI * 0.25
                    s.x = r.x + Math.sin(ang) * dist; s.z = r.z + Math.cos(ang) * dist
                    s.heading = Math.atan2(r.x - s.x, r.z - s.z)
                    const spd = wet ? CRUISE * CARRY_WET_DRAG : CRUISE
                    s.speed = spd
                    s.pvx = Math.sin(s.heading) * spd; s.pvz = Math.cos(s.heading) * spd
                    s.vy = 0; s.yaw = 0
                    const surf = seaHeight(gs.sea, r.x, r.z, gs.t, gs.storm)
                    s.y = surf + RIG_DECK + 11
                    wch.state = 'hooked'; wch.wreck = w; wch.wet = wet; wch.warned = false
                    const hookY = wet ? surf - 1.8 : surf + 3.0
                    wch.L = Math.max(CABLE_MIN, s.y - hookY)
                    wch.ox = 0; wch.oz = 0; wch.vx = 0; wch.vz = 0
                    // the field stays alive but far from the corridor
                    w.x = r.x + 3000; w.z = r.z + 3000
                    gs.wrecks.push({ x: r.x - 3000, z: r.z - 3000, surveyed: false, progress: 0, kind: 0, tilt: 0, mast: 1 })
                    rebuildWrecks()
                    return `staged ${wet ? 'wet' : 'dry'} load ${dist} m from rig ${i}, head 11`
                },
                // #6423: stage rig i on its LAST delivery (contract 1) or a
                // fresh quota, ship at cruise `dist` m out heading in, winch
                // stowed, head 30 — the ring brake's speed trace is the proof
                // (the stageLoad precedent). Wrecks park far so the rig's own
                // ring is the only field.
                urgency: (i = 0, urgent = true, dist = 20) => {
                    const r = gs.rigs[i]
                    if (!r) return 'no rigs'
                    r.contract = urgent ? 1 : r.contractLen
                    const s = gs.ship, wch = gs.winch
                    s.x = r.x + dist; s.z = r.z
                    s.heading = -Math.PI / 2   // forward is (sin h, cos h) → at the rig
                    s.speed = CRUISE
                    s.pvx = 0; s.pvz = 0; s.vy = 0; s.yaw = 0
                    s.y = seaHeight(gs.sea, s.x, s.z, gs.t, gs.storm) + 30
                    wch.state = 'stowed'; wch.wreck = null; wch.wet = false; wch.warned = false
                    for (const w of gs.wrecks) { w.x = r.x + 3000; w.z = r.z - 3000 }
                    rebuildWrecks()
                    return `rig ${i} contract ${r.contract}${urgent ? ' (urgent)' : ' (fresh)'} — ship ${dist} m out at cruise`
                },
                // slice 12b: the live crawl flag — the same derived bit the
                // bed reads, so the browser proof can see the urgent ring on.
                urgent: () => !!gs.hotUrgent,
                // #6432 item 2: the deck-side vantage — frames rig i's placed
                // -silhouette row from the front so the full delivery log reads
                // in one shot (scripts/shot.mjs drives it; DEV-only).
                deckView: (i = 0, lift = 0) => {
                    if (!gs.rigs[i]) return 'no rigs'
                    devCam = { i, lift }
                    return `deck cam on rig ${i} (${gs.rigs[i].placed.length} placed)`
                },
                deckViewOff: () => { devCam = null; return 'deck cam off' },
                // #6945 item 2: the wayfinding law's live read — the browser
                // proof checks the HUD line and the chevron against this: the
                // kind must follow the carry state, dist must match the field,
                // rel is the bearing relative to the nose (0 = ahead).
                salvage: () => {
                    const tg = salvageTarget(gs)
                    if (!tg) return null
                    return {
                        kind: tg.kind, dist: tg.dist, bearing: tg.bearing,
                        rel: (((tg.bearing - gs.ship.heading) * 180 / Math.PI) % 360 + 360) % 360,
                    }
                },
                // #6965 + #6957: arm a bolt at the sim's own forward law —
                // the tell proof wants a pending strike on demand at a
                // bearing the driver chooses; the ring-legibility shot wants
                // the ship parked low inside the surge band. cadence parked
                // so the fuse holds. clear defaults to 25 m (inside the
                // surge band); pass clear = null to arm without moving the ship.
                strike: (dist = 60, bearingDeg = 0, clear = 25) => {
                    const s = gs.ship
                    const b = s.heading + bearingDeg * Math.PI / 180
                    gs.strike = { x: s.x + Math.sin(b) * dist, z: s.z + Math.cos(b) * dist, fuse: STRIKE_WARN }
                    gs.nextStrike = 99
                    if (clear != null) {
                        s.speed = 0; s.pvx = 0; s.pvz = 0
                        s.y = seaHeight(gs.sea, s.x, s.z, gs.t, gs.storm) + clear
                    }
                    return `strike armed ${dist} m at rel ${Math.round(bearingDeg)}° (clear ${clear ?? 'ship unchanged'} m, fuse ${STRIKE_WARN} s)`
                },
                // #6965: the strike tell's live read — the browser proof checks
                // the ring's depth law, the rim chevron and the fuse text
                // against this. ringDepthTest must be false (the ring draws
                // over the hull), ringOrder 30, and while the bolt is pending
                // the wayfinding chevron yields the rim (salvageChev none).
                strikeTell: () => {
                    const hud = hudRef.current
                    return {
                        pending: !!gs.strike,
                        fuse: gs.strike ? Math.round(gs.strike.fuse * 10) / 10 : null,
                        ringDepthTest: warnMat.depthTest,
                        ringOrder: warnRing.renderOrder,
                        chev: hud.strikeChev ? hud.strikeChev.style.display : 'n/a',
                        fuseText: hud.strikeFuse ? hud.strikeFuse.textContent : 'n/a',
                        salvageChev: hud.chev ? hud.chev.style.display : 'n/a',
                    }
                },
            }
            mountDbg({
                title: 'SKYHOOK SALVAGE',
                getState: () => {
                    const st = stateOf(gs)
                    const tg = salvageTarget(gs)
                    return [
                        `tick ${st.tick} · score ${st.score} · hull ${st.hull}`,
                        `area ${st.area} · storm ${st.storm} · wrecks ${st.surveyed}/${st.wrecks}`,
                        `systems ${st.cells} · strike ${st.strikeFuse === null ? '—' : `${st.strikeFuse}s`}`,
                        // slice 6: the push at the hull, from the law itself
                        `wind push ${windAt(gs, gs.ship.x, gs.ship.z).push.toFixed(2)} m/s`,
                        // slice 7: the systems' shadow on the moon, from the law
                        `moon dim ${moonDim(gs.cells, gs.ship.x, gs.ship.z).toFixed(2)}`,
                        // #6945 item 2: the wayfinding law's live read
                        `salv ${tg ? `${tg.kind} ${Math.round(tg.dist)}m` : '—'}`,
                        `rig contracts ${gs.rigs.map((r) => `T${r.tier}:${r.contract}`).join(' ') || '—'}`,
                        // slice 8: what the deck boards read, from the law
                        `boards ${gs.rigs.map((r) => { const b = contractBoard(r); return `T${b.tier}:${b.done}/${b.len}` }).join(' ') || '—'}`,
                        `ship ${st.ship.x},${st.ship.y},${st.ship.z} hdg ${st.ship.heading} vy ${st.ship.vy}`,
                        `screen ${screenRef.current} · seed ${st.seed}`,
                    ]
                },
                actions: [
                    { label: 'START', run: () => { beginRun(); return 'flying' } },
                    { label: 'NEXT AREA', run: () => { for (const w of gs.wrecks) w.surveyed = true; return 'cleared' } },
                    // slice 5: fire the contract payoff on rig[0] — the flare,
                    // the say-line and the tier beacon, without three hauls
                    { label: 'FILL CONTRACT', run: () => {
                        const r = gs.rigs[0]
                        if (!r) return 'no rigs'
                        r.contract = 0; r.tier++
                        gs.hull = Math.min(HULL_MAX, gs.hull + QUOTA_REPAIR)
                        // re-task like the sim: a longer contract, freshly full
                        r.contractLen = RIG_QUOTA + (gs.area - 1) * RIG_QUOTA_AREA_STEP + (r.tier - 1)
                        r.contract = r.contractLen
                        rebuildRigs()
                        // fire the payoff directly — a pushed event would be
                        // wiped by the next tickSim before the drain sees it
                        fireQuota({ x: r.x, z: r.z, tier: r.tier, pay: QUOTA_BONUS })
                        return `flare fired — rig tier ${r.tier}, contract ${r.contract}`
                    } },
                    // #6965: arm a bolt 60 m dead ahead — the shot rig fires
                    // this to prove the strike tell owns the frame without
                    // waiting on the storm's own cadence
                    { label: 'STRIKE AHEAD', run: () => window.__skyhookTest.strike(60, 0) },
                ],
            })
        }

        raf = requestAnimationFrame(loop)

        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('resize', resize)
            wrap.removeEventListener('pointerdown', onPointer)
            clearHeld() // keys held at teardown must not leak into the next title
            unexposeGame()
            unexposeFeedbackState()
            audioController.stopLoopEngine()
            audioController.stopLoopNoise()
            audioController.stopLoopWind()
            if (import.meta.env.DEV) {
                delete window.__skyhookTest
                unmountDbg()
            }
            renderer.dispose()
            if (canvas.parentNode) canvas.parentNode.removeChild(canvas)
        }
    }, [])

    const entry = GAMES.find((g) => g.label === 'SKYHOOK SALVAGE')

    return (
        <div ref={wrapRef} style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: '#0b1016' }}>
            {/* HUD — bottom band + one top-centre message. Top corners stay
                clear of ink (#2899: the chrome pills live there). */}
            <div style={{
                position: 'absolute', top: '14%', left: 0, right: 0, textAlign: 'center',
                pointerEvents: 'none', zIndex: 5,
            }}>
                <span ref={(el) => { hudRef.current.msg = el }} style={{
                    font: '600 15px/1.3 ui-monospace, monospace', letterSpacing: 1.5,
                    color: '#cfe3ee', textShadow: '0 1px 6px #000', opacity: 0,
                    display: 'inline-block', padding: '4px 12px',
                    background: 'rgba(8,16,22,0.55)', borderRadius: 4,
                    // gap 3 of #11909: the message pill wore the beacon-chip voice —
                    // a signal-orange hairline around the dark plate.
                    border: '1px solid rgba(255,179,92,0.3)',
                }} />
            </div>

            <div style={{
                position: 'absolute', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)', bottom: 0, zIndex: 5,
                display: 'flex', alignItems: 'center', gap: 14,
                padding: narrowUI ? '6px 10px calc(6px + env(safe-area-inset-bottom))' : '8px 16px calc(8px + env(safe-area-inset-bottom))',
                // gap 3 of #11909: the band was a flat gradient under flat grey type —
                // the pay-line and the beacon chips carry the game's voice, the frame
                // edge did not. Now the band wears the cabinet's own material: brushed
                // steel hairlines over a denser plate gradient, a deck-edge hairline
                // where the fade begins, and two signal-orange paint ticks at the ends.
                background: 'repeating-linear-gradient(90deg, rgba(232,242,247,0.025) 0 1px, transparent 1px 9px), linear-gradient(to top, rgba(6,12,17,0.92), rgba(6,12,17,0.66) 62%, rgba(6,12,17,0))',
                borderTop: '1px solid rgba(232,242,247,0.10)',
                pointerEvents: 'none',
                fontFamily: 'ui-monospace, monospace',
            }}>
                <div style={{ position: 'absolute', left: 5, bottom: 16, width: 3, height: 15, background: 'rgba(255,179,92,0.5)' }} />
                <div style={{ position: 'absolute', right: 5, bottom: 16, width: 3, height: 15, background: 'rgba(255,179,92,0.5)' }} />
                <div style={{
                    flex: '0 1 auto', minWidth: narrowUI ? 110 : 200, maxWidth: 320,
                    background: 'rgba(7,14,20,0.5)', border: '1px solid rgba(143,168,181,0.18)',
                    borderRadius: 3, padding: narrowUI ? '5px 7px' : '7px 10px',
                }}>
                    <div style={{ color: '#8fa8b5', fontSize: 10, letterSpacing: 1.5 }}>HULL</div>
                    {/* gauges wear the board's language: an inset bezel and 12 px tick
                        notches over the fill, so they read as instruments, not web bars */}
                    <div style={{ height: 7, background: 'rgba(255,255,255,0.12)', borderRadius: 3, marginTop: 3, position: 'relative', boxShadow: 'inset 0 0 0 1px rgba(232,242,247,0.16)' }}>
                        <div ref={(el) => { hudRef.current.hull = el }} style={{ height: '100%', width: '100%', borderRadius: 3, background: '#7fe2a0' }} />
                        <div style={{ position: 'absolute', inset: 0, borderRadius: 3, background: 'repeating-linear-gradient(90deg, transparent 0 11px, rgba(6,12,17,0.65) 11px 12px)' }} />
                    </div>
                    <div style={{ height: 5 }} />
                    <div style={{ color: '#8fa8b5', fontSize: 10, letterSpacing: 1.5 }}>STORM</div>
                    <div style={{ height: 5, background: 'rgba(255,255,255,0.12)', borderRadius: 3, marginTop: 3, position: 'relative', boxShadow: 'inset 0 0 0 1px rgba(232,242,247,0.16)' }}>
                        <div ref={(el) => { hudRef.current.storm = el }} style={{ height: '100%', width: '12%', borderRadius: 3, background: '#59d7e6' }} />
                        <div style={{ position: 'absolute', inset: 0, borderRadius: 3, background: 'repeating-linear-gradient(90deg, transparent 0 11px, rgba(6,12,17,0.65) 11px 12px)' }} />
                    </div>
                </div>
                {/* gap 4 of #8307: the centre column was six visual lines with
                    three pixels between them — the pay table broke mid-token
                    ("SET-" / "DOWN") and the live winch order sat flush under
                    it. The pay table is reference ink: it gets its own breath
                    below the counter, tighter tracking so it holds one line at
                    common widths, and — where it must wrap — wraps only at the
                    · separators. The live lines below get a hair more room so
                    reference and order read as two groups, not one pile. */}
                <div style={{
                    textAlign: 'center', color: '#e8f2f7', fontSize: 13, letterSpacing: 1.5, flex: 1, minWidth: 0,
                    background: 'rgba(7,14,20,0.5)', border: '1px solid rgba(143,168,181,0.18)',
                    borderTopWidth: 2, borderTopColor: 'rgba(255,217,160,0.4)',
                    borderRadius: 3, padding: narrowUI ? '5px 7px' : '7px 10px',
                }}>
                    <div ref={(el) => { hudRef.current.wrecks = el }}>WRECKS 0/5</div>
                    <div style={{ color: '#ffd9a0', fontSize: narrowUI ? 9 : 10, letterSpacing: 0.5, marginTop: 5, lineHeight: 1.45 }}>
                        <span style={{ whiteSpace: 'nowrap' }}>+{SURVEY_PAY} SURVEY</span>
                        {' · '}
                        <span style={{ whiteSpace: 'nowrap' }}>+{RIG_PAY} SET-DOWN</span>
                        {' · '}
                        <span style={{ whiteSpace: 'nowrap' }}>+{AREA_PAY}×AREA CLEAR</span>
                    </div>
                    <div ref={(el) => { hudRef.current.winch = el }} style={{ color: '#5f7683', fontSize: 11, marginTop: 7, whiteSpace: 'normal', lineHeight: 1.35 }}>WINCH STOWED</div>
                    <div ref={(el) => { hudRef.current.carry = el }} style={{ color: '#8fa8b5', fontSize: narrowUI ? 8 : 10, marginTop: 3, whiteSpace: 'normal', lineHeight: 1.3, letterSpacing: 0.8, opacity: 0, transition: 'opacity 120ms' }}></div>
                </div>
                <div style={{
                    textAlign: 'right', color: '#8fa8b5', fontSize: 11, letterSpacing: 1, whiteSpace: 'nowrap', flex: '0 0 auto', minWidth: narrowUI ? 82 : 120,
                    background: 'rgba(7,14,20,0.5)', border: '1px solid rgba(143,168,181,0.18)',
                    borderRadius: 3, padding: narrowUI ? '5px 7px' : '7px 10px',
                }}>
                    <div ref={(el) => { hudRef.current.score = el }} style={{ color: '#e8f2f7', fontSize: narrowUI ? 11 : 13, fontWeight: 700, letterSpacing: 2, marginBottom: 2 }}>SCORE 0</div>
                    <div ref={(el) => { hudRef.current.alt = el }}>ALT 42m</div>
                    <div ref={(el) => { hudRef.current.hdg = el }}>HDG 000</div>
                    <div ref={(el) => { hudRef.current.salv = el }} style={{ color: '#ffb35c', opacity: 0.55 }}>SALV ---</div>
                    <div ref={(el) => { hudRef.current.spd = el }} style={{ color: '#5f7683' }}>SPD {Math.round(CRUISE * 1.94)} KN</div>
                </div>
            </div>

            {/* #6945 item 2: off-frame target chevron — the law's read, shown
                only when the target is off camera (rings and crowns mark the
                on-frame ones). The draw loop positions and rotates it. */}
            <div ref={(el) => { hudRef.current.chev = el }} style={{
                position: 'absolute', left: 0, top: 0, zIndex: 5, pointerEvents: 'none',
                display: 'none', color: '#ffb35c', fontSize: narrowUI ? 26 : 16, lineHeight: 1,
                fontFamily: 'ui-monospace, monospace',
                // #6957 item 8: on small viewports the rim is a thin strip of
                // dark sea — the glyph needs a stronger shadow and a dark pill
                // behind it to read
                textShadow: narrowUI ? '0 2px 2px #000, 0 0 10px #000, 0 0 16px rgba(0,0,0,0.9)' : '0 1px 5px #000',
                padding: narrowUI ? '2px 4px' : '0',
                background: narrowUI ? 'rgba(8,16,22,0.55)' : 'none',
                borderRadius: narrowUI ? 3 : 0,
            }}>▲</div>

            {/* #6965: the strike tell owns the rim — shown only when the
                pending bolt's impact is off camera (the ring, drawn over the
                hull, carries the on-frame ones). The glyph rotates at the
                impact; the fuse counts down beside it. */}
            <div ref={(el) => { hudRef.current.strikeChev = el }} style={{
                position: 'absolute', left: 0, top: 0, zIndex: 5, pointerEvents: 'none',
                display: 'none', color: '#ffc857', lineHeight: 1,
                fontFamily: 'ui-monospace, monospace', textShadow: '0 1px 5px #000',
                whiteSpace: 'nowrap',
            }}>
                <span ref={(el) => { hudRef.current.strikeGlyph = el }} style={{ display: 'inline-block', fontSize: 16 }}>▲</span>
                <span ref={(el) => { hudRef.current.strikeFuse = el }} style={{ fontSize: 11, marginLeft: 5, letterSpacing: 1, fontWeight: 700 }}></span>
            </div>

            {/* title / game-over cards */}
            {screen === 'attract' && (
                <div style={{
                    position: 'absolute', inset: 0, zIndex: 6, display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center', gap: 10, pointerEvents: 'none',
                    fontFamily: 'ui-monospace, monospace', textAlign: 'center', padding: 20,
                }}>
                    <div style={{ color: '#e8f2f7', fontSize: narrowUI ? 26 : 40, letterSpacing: 6, fontWeight: 700, textShadow: '0 2px 18px rgba(89,215,230,0.35)' }}>
                        SKYHOOK
                    </div>
                    <div style={{ color: '#59d7e6', fontSize: narrowUI ? 18 : 26, letterSpacing: 10, fontWeight: 700 }}>
                        SALVAGE
                    </div>
                    <div style={{ color: '#9fb4c2', fontSize: 12, letterSpacing: 1.5, maxWidth: 420, lineHeight: 1.7 }}>
                        FLY THE CARGO AIRSHIP OVER THE STORM SEA.<br />
                        SURVEY, WINCH AND HAUL — THEN THE LOAD HAS A DESTINATION.<br />
                        CARRY IT LOW OVER AN OIL RIG DECK AND SHE'LL TAKE IT.<br />
                        FILL THE RIG'S CONTRACT — BONUS PAY, A HULL PATCH, AN UPGRADED RIG.<br />
                        CLEAR THE AREA — BUT THE WEATHER TURNS.<br />
                        <span style={{ color: '#ffc857' }}>AN AMBER RING IS WHERE THE BOLT FALLS — CLIMB ABOVE IT.</span>
                    </div>
                    {top > 0 && (
                        <div style={{ color: '#9fb4c2', fontSize: 13, letterSpacing: 2 }}>
                            TOP {top}
                        </div>
                    )}
                    <div style={{ color: '#ffd9a0', fontSize: 13, letterSpacing: 2, marginTop: 8 }}>
                        TAP OR PRESS ANY KEY TO TAKE THE STICK
                    </div>
                </div>
            )}
            {screen === 'over' && result && (
                <div style={{
                    position: 'absolute', inset: 0, zIndex: 6, display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center', gap: 8, pointerEvents: 'none',
                    fontFamily: 'ui-monospace, monospace', textAlign: 'center', padding: 20,
                    background: 'radial-gradient(ellipse at center, rgba(6,12,17,0.25), rgba(6,12,17,0.75))',
                }}>
                    <div style={{ color: OVER_COLOR[result.over] || '#ff8d80', fontSize: narrowUI ? 24 : 34, letterSpacing: 6, fontWeight: 700 }}>
                        {OVER_TITLE[result.over] || 'SPLASHDOWN'}
                    </div>
                    <div style={{ color: '#9fb4c2', fontSize: 13, letterSpacing: 1.5, lineHeight: 1.9 }}>
                        {OVER_LINE[result.over] || OVER_LINE.crash}<br />
                        SCORE {result.score} · AREA {result.area} · SEED {result.seed}<br />
                        TOP {result.top}{result.score >= result.top && result.score > 0 ? ' — NEW HIGH SCORE' : ''}
                    </div>
                    <div style={{ color: '#ffd9a0', fontSize: 13, letterSpacing: 2, marginTop: 8 }}>
                        TAP OR PRESS ANY KEY TO FLY AGAIN
                    </div>
                </div>
            )}

            {paused && <PauseOverlay game={entry} onResume={() => { pausedRef.current = false; setPaused(false) }} />}
            <VirtualControls visible={screen === 'play' && !paused} />
        </div>
    )
}
