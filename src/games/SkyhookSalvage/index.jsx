// index.jsx — SKYHOOK SALVAGE, slice 3: "the rigs".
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
    hookPos, WRECK_DECK, WRECK_GRAB_DEPTH, RIG_DECK, RIG_PAY, CARRY_RANGE,
} from './sim.js'
import {
    PALETTE, buildAirship, buildWreck, buildSeaMesh, buildSky, rustTexture,
    buildWinchRig, buildRig,
} from './art.js'

const SIM_MS = 1000 / 60
const ATTRACT_SEED = 0x5EA7E1

const freshSeed = () => (Math.floor(Math.random() * 0x7fffffff) >>> 0) || 1

export default function SkyhookSalvageGame() {
    const wrapRef = useRef(null)
    const hudRef = useRef({})
    const [screen, setScreen] = useState('attract')   // attract | play | over
    const [paused, setPaused] = useState(false)
    const [result, setResult] = useState(null)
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
        const ringGeo = new THREE.RingGeometry(SURVEY_R - 0.7, SURVEY_R, 56)
        ringGeo.rotateX(-Math.PI / 2)
        const beamGeo = new THREE.CylinderGeometry(0.55, 0.55, 1, 8, 1, true)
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
        let rigVis = []
        const rebuildRigs = () => {
            for (const v of rigVis) {
                scene.remove(v.group)
                v.group.traverse((o) => { if (o.geometry) o.geometry.dispose() })
            }
            rigVis = gs.rigs.map((r) => {
                const built = buildRig(r, rustTex)
                r.placed.forEach((p, i) => {
                    const pw = buildWreck(p, rustTex)
                    pw.group.scale.setScalar(0.55)
                    pw.group.position.set(((i % 3) - 1) * 5.5, RIG_DECK, i < 3 ? 3 : -1.5)
                    if (pw.strobe) pw.strobe.visible = false // delivered steel keeps still
                    built.group.add(pw.group)
                })
                built.group.position.set(r.x, seaHeight(gs.sea, r.x, r.z, gs.t, gs.storm), r.z)
                scene.add(built.group)
                return { r, group: built.group, flame: built.flame, beacon: built.beacon }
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
        const dropReset = (i, sx, sy, sz) => {
            const x = sx + (rainRng() - 0.5) * 220
            const z = sz + (rainRng() - 0.5) * 220
            const y = sy + 30 + rainRng() * 90
            rainVel[i * 3] = (rainRng() - 0.5) * 6
            rainVel[i * 3 + 1] = -(46 + rainRng() * 30)
            rainVel[i * 3 + 2] = (rainRng() - 0.5) * 6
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

        // — presentation state —
        let flash = 0
        let shake = 0
        let camInit = false
        let msgs = []           // { text, ttl } — one shown at a time, top-centre
        let attrT = 0
        const say = (text, ttl = 2.6) => { msgs.push({ text, ttl }); if (msgs.length > 4) msgs.shift() }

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
            flash = 0; shake = 0; camInit = false; msgs = []
            setResult(null)
            screenRef.current = 'play'
            setScreen('play')
            pausedRef.current = false
            setPaused(false)
            audioController.startLoopEngine(46, 0.055)
            audioController.startLoopNoise(0.05)
            say('SURVEY AND WINCH — THEN CARRY THE LOAD LOW OVER A RIG', 3.6)
        }

        // — sim tick + event drain —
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
                    // stack grows, the pay lands — thud, chime, a small shake
                    rebuildWrecks()
                    rebuildRigs()
                    say(`SET DOWN ON THE RIG  +${RIG_PAY + (gs.area - 1) * 150}  — BETTER THAN THE HOLD`, 3.0)
                    audioController.playTone(98, 0.3, 'square', 0.15)          // the thud on the deck
                    audioController.playNoise(0.25, 0.13)                       // steel on steel
                    audioController.playSweep(520, 780, 0.3, 'triangle', 0.11, 0, 0.12) // the pay chime
                    shake = Math.max(shake, 0.3)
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
                } else if (ev.type === 'strike') {
                    flash = Math.max(flash, ev.power)
                    const pan = Math.random() * 2 - 1 // juice pan — presentation only
                    audioController.playNoise(0.14, 0.16 * ev.power, pan)          // the crack
                    audioController.playSweep(110, 38, 1.3, 'sine', 0.24 * ev.power, pan, 0.25) // the roll
                } else if (ev.type === 'crash') {
                    screenRef.current = 'over'
                    setScreen('over')
                    setResult({ score: gs.score, area: gs.area, seed: gs.seed })
                    audioController.stopLoopEngine()
                    audioController.stopLoopNoise()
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
        const camTarget = new THREE.Vector3()
        const workAim = new THREE.Vector3()
        let workBlend = 0 // eases the work cam toward the hook while the winch works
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
            ship.hook.rotation.x = Math.sin(t * 1.2) * 0.1 - ship.group.rotation.x * 0.6
            ship.hook.rotation.z = Math.sin(t * 0.83) * 0.09 - s.roll * 0.55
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
                ship.group.updateMatrixWorld() // matrixWorld is stale until render
                tmpV.set(0, -8, 3.5).applyMatrix4(ship.group.matrixWorld)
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
            sky.uniforms.uFlash.value = flash
            moon.intensity = 1.15 + flash * 2.2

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
                    v.ring.material.opacity = inside ? 0.85 : 0.4 + w.progress / SURVEY_HOLD * 0.3
                    const frac = Math.min(1, w.progress / SURVEY_HOLD)
                    v.beam.visible = frac > 0.01
                    v.beam.scale.y = Math.max(0.01, frac * 26)
                    v.beam.position.y = frac * 13
                    v.beam.material.opacity = 0.16 + frac * 0.2
                }
            }

            // the rigs stand fixed — the flame flickers, the crown beacon blinks
            for (const v of rigVis) {
                v.flame.scale.set(
                    1 + Math.random() * 0.35,
                    0.85 + Math.random() * 0.5,
                    1 + Math.random() * 0.35,
                )
                v.flame.material.opacity = 0.65 + Math.random() * 0.35
                v.beacon.visible = ((t + v.r.x * 0.07) % 2.0) < 0.14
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

            // camera — chase in play, slow orbit on the title
            shake *= Math.exp(-dt * 3.2)
            if (playing) {
                const fx = Math.sin(s.heading), fz = Math.cos(s.heading)
                // the envelope is ~47 m long — the chase rig has to sit well
                // clear of the stern or the ship fills the frame
                camTarget.set(
                    s.x - fx * 48 + (Math.random() - 0.5) * shake * 1.6,
                    s.y + 19 + (Math.random() - 0.5) * shake * 1.2,
                    s.z - fz * 48 + (Math.random() - 0.5) * shake * 1.6,
                )
                if (!camInit) { camera.position.copy(camTarget); camInit = true }
                else camera.position.lerp(camTarget, 1 - Math.exp(-dt * 3.4))
                tmpV.set(s.x + fx * 14, s.y - 2, s.z + fz * 14)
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
            if (hud.alt) hud.alt.textContent = `ALT ${Math.max(0, Math.round(s.y - seaHeight(gs.sea, s.x, s.z, t, gs.storm)))}m`
            if (hud.hdg) {
                const deg = ((s.heading * 180 / Math.PI) % 360 + 360) % 360
                hud.hdg.textContent = `HDG ${String(Math.round(deg)).padStart(3, '0')}`
            }
            // m/s → knots; the field brake reads as a real speed drop (24→6 m/s ≈ 47→12 KN)
            if (hud.spd) hud.spd.textContent = `SPD ${Math.round(gs.ship.speed * 1.94)} KN`
            if (hud.winch) {
                const w = gs.winch
                if (w.state === 'stowed') {
                    hud.winch.textContent = 'WINCH STOWED — HOLD A AT A SURVEYED WRECK'
                    hud.winch.style.color = '#5f7683'
                } else {
                    const verb = { lowering: 'LOWERING', hooked: 'HOOKED — HOLD A TO HAUL', hauling: 'HAULING', retracting: 'RETRACTING' }[w.state] || w.state
                    // carrying: tell the pilot where the better pay is — a rig
                    // within carrying range, and whether the load still drags
                    let carry = ''
                    if (w.state === 'hooked' && w.wreck) {
                        const near = gs.rigs.some((r) => Math.hypot(r.x - s.x, r.z - s.z) < CARRY_RANGE)
                        carry = near ? ' — A RIG IS NE: FLY LOW, SET HER DOWN' : ''
                        if (w.wet) carry += ' · WET LOAD — SHE DRAGS'
                    }
                    hud.winch.textContent = `WINCH ${w.L.toFixed(1)}m — ${verb}${carry}`
                    hud.winch.style.color = w.wreck ? '#ffd9a0' : '#8fa8b5'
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

        const resize = () => {
            const w = wrap.clientWidth, h = wrap.clientHeight
            setNarrowUI(w < 480)
            renderer.setSize(w, h, false)
            camera.aspect = w / Math.max(1, h)
            camera.updateProjectionMatrix()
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
                        up: !!(pad.up || pad.y > 0.25),
                        down: !!(pad.down || pad.y < -0.25),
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
            seed: gs.seed, tick: gs.tick, score: gs.score, done: gs.done, area: gs.area,
        }))

        if (import.meta.env.DEV) {
            window.__skyhookTest = {
                start: (seed) => beginRun(seed),
                state: () => stateOf(gs),
                screen: () => screenRef.current,
            }
            mountDbg({
                title: 'SKYHOOK SALVAGE',
                getState: () => {
                    const st = stateOf(gs)
                    return [
                        `tick ${st.tick} · score ${st.score} · hull ${st.hull}`,
                        `area ${st.area} · storm ${st.storm} · wrecks ${st.surveyed}/${st.wrecks}`,
                        `ship ${st.ship.x},${st.ship.y},${st.ship.z} hdg ${st.ship.heading} vy ${st.ship.vy}`,
                        `screen ${screenRef.current} · seed ${st.seed}`,
                    ]
                },
                actions: [
                    { label: 'START', run: () => { beginRun(); return 'flying' } },
                    { label: 'NEXT AREA', run: () => { for (const w of gs.wrecks) w.surveyed = true; return 'cleared' } },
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
                }} />
            </div>

            <div style={{
                position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 5,
                display: 'flex', alignItems: 'center', gap: 14,
                padding: narrowUI ? '6px 10px calc(6px + env(safe-area-inset-bottom))' : '8px 16px calc(8px + env(safe-area-inset-bottom))',
                background: 'linear-gradient(to top, rgba(6,12,17,0.88), rgba(6,12,17,0))',
                pointerEvents: 'none',
                fontFamily: 'ui-monospace, monospace',
            }}>
                <div style={{ flex: '1 1 auto', minWidth: 90 }}>
                    <div style={{ color: '#8fa8b5', fontSize: 10, letterSpacing: 1.5 }}>HULL</div>
                    <div style={{ height: 7, background: 'rgba(255,255,255,0.12)', borderRadius: 3, marginTop: 3 }}>
                        <div ref={(el) => { hudRef.current.hull = el }} style={{ height: '100%', width: '100%', borderRadius: 3, background: '#7fe2a0' }} />
                    </div>
                    <div style={{ height: 5 }} />
                    <div style={{ color: '#8fa8b5', fontSize: 10, letterSpacing: 1.5 }}>STORM</div>
                    <div style={{ height: 5, background: 'rgba(255,255,255,0.12)', borderRadius: 3, marginTop: 3 }}>
                        <div ref={(el) => { hudRef.current.storm = el }} style={{ height: '100%', width: '12%', borderRadius: 3, background: '#59d7e6' }} />
                    </div>
                </div>
                <div style={{ textAlign: 'center', color: '#e8f2f7', fontSize: 13, letterSpacing: 1.5, whiteSpace: 'nowrap' }}>
                    <div ref={(el) => { hudRef.current.wrecks = el }}>WRECKS 0/5</div>
                    <div style={{ color: '#ffd9a0', fontSize: narrowUI ? 9 : 10, marginTop: 3 }}>
                        +{SURVEY_PAY} SURVEY · +{RIG_PAY} SET-DOWN · +{AREA_PAY}×AREA CLEAR
                    </div>
                    <div ref={(el) => { hudRef.current.winch = el }} style={{ color: '#5f7683', fontSize: 11, marginTop: 3 }}>WINCH STOWED</div>
                </div>
                <div style={{ textAlign: 'right', color: '#8fa8b5', fontSize: 11, letterSpacing: 1, whiteSpace: 'nowrap' }}>
                    <div ref={(el) => { hudRef.current.alt = el }}>ALT 42m</div>
                    <div ref={(el) => { hudRef.current.hdg = el }}>HDG 000</div>
                    <div ref={(el) => { hudRef.current.spd = el }} style={{ color: '#5f7683' }}>SPD {Math.round(CRUISE * 1.94)} KN</div>
                </div>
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
                        CLEAR THE AREA — BUT THE WEATHER TURNS.
                    </div>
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
                    <div style={{ color: '#ff8d80', fontSize: narrowUI ? 24 : 34, letterSpacing: 6, fontWeight: 700 }}>
                        SPLASHDOWN
                    </div>
                    <div style={{ color: '#9fb4c2', fontSize: 13, letterSpacing: 1.5, lineHeight: 1.9 }}>
                        THE SEA KEPT THE WRECKS IT SURVEYED — AND TOOK YOU.<br />
                        SCORE {result.score} · AREA {result.area} · SEED {result.seed}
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
