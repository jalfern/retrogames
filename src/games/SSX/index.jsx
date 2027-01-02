// SSX — the cabinet. The mountain lives in ./course.js, the rules in ./sim.js
// (pure, 60 Hz, zero Math.random), the field and the attract witness in
// ./planner.js; this file only paints, listens and makes noise: chase-cam
// three.js with vertex-coloured snow, spray off every carve, FOV kick and
// shake so speed reads on the body, animated rigs, and a synth pulse that
// ducks in the air and drops back when you land.

import React, { useEffect, useLayoutEffect, useRef, useState, useCallback, useSyncExternalStore } from 'react'
import * as THREE from 'three'
import PauseOverlay from '../../components/PauseOverlay'
import Lobby from '../../components/Lobby'
import VirtualControls from '../../components/VirtualControls'
import { currentPadType, subscribeChipDocked, getChipDocked } from '../../components/padTypes'
import AttractMessage from '../../components/AttractMessage'
import { PRESS, MESSAGES } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { makeGame, step, loadHeat, CFG, fmtTime, RIDER_COLORS, cloneGame, stateHash, CARVE_FADE, GRAB_NAMES, flipDirFromTilt, bodyFromTilt, trickPreview, crashCallout, PLACE_PTS, push, rankLabel, ROSTER, armOver, BOARDS, boardById, grownStats } from './sim.js'
import { loadUnlocks, saveUnlocks, qualifies, STARTERS, beatBest, loadFreerideBest, saveFreerideBest, loadCareer, saveCareer, bankCareer, medalFor, xpFor, rankFor, payCues, loadVenues, saveVenues, qualifiesVenues, VENUE_LAWS, loadBoard, saveBoard, RANKS } from './progress.js'
import { decide } from './planner.js'
import { RiderPortrait } from './portraits.jsx'
import { createLobby, lobbyRole, relayFromQuery, seatModel } from '../../utils/lobby.js'
import { seatIds, encodeState, decodeState, applyGhost, computeStandings, pruneGhosts } from './net.js'
import { slopePos, terrainY, DS, HEATS, rotationName, expressAt, sceneryPlan, gladeDefs, venueById } from './course.js'
import { padState } from '../../utils/padState'
import WatchButton, { AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, WATCH_HELP, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import { exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { buildTerrain, buildRails, buildScenery, buildSky, buildSparkles, buildRimJags, buildGapCues, buildChuteCues, buildChuteLines, attachShelf, makeHeroRider, poseRider, sprayField, makeBoard, THEMES, RIDER_MODELS, SUN, GROOVE, SPARKLE_PULSE, slopeAt, cpuSprayCount, landingSound, carveVoice, retunePose, MUSIC_TRACKS, MUSIC_STEP, START_VISTA, animateDecor, crowdHype, speedStreakK, streakInk, streakHalfWidth, CLOUD_LAYER, buildClouds, buildCrystals, animateCrystals, CRYSTAL_TIERS } from './art.js'

// #9034 fix #2 — the ceremony's medal faces, code-drawn (house law: no image
// assets): disc + rim + star per tier, the presentation the cabinet made, worn
// beside the plinth on the result sheet.
const MEDAL_FACE = { GOLD: '#fde047', SILVER: '#e2e8f0', BRONZE: '#fdba74' }
const MEDAL_RIM = { GOLD: '#a16207', SILVER: '#64748b', BRONZE: '#9a3412' }

const TOUCH = typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)')?.matches === true || 'ontouchstart' in window)
// #844: the harness forces the touch trick-pad on headless Chrome (no coarse
// pointer there): ?touchpad=1 shows the pad exactly as a phone sees it.
const TOUCH_PAD = TOUCH || (typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('touchpad'))
// #9022: couch 2P is a desktop keyboard law — one keyboard, two seats. The
// toggle hides on a coarse pointer (a phone has no second driver); a
// touch-laptop with a mouse still reads fine and keeps it.
const FINE_POINTER = typeof window !== 'undefined' &&
    window.matchMedia?.('(pointer: fine)')?.matches === true

// #11860 round 35: the shop window opens on a lattice, not a gate queue.
// makeGame seats the field on the race grid (s = -7·id, x within ±0.82),
// which from the chase camera is one column of beads up the fall line —
// round 34 bullet 2 measured five CPU rigs inside one 0.22-NDC window.
// The attract reel re-seats the CPU sheets into a deep depth × wide-lane
// lattice so the opening frames show a field spread across the hill.
// The doSim pacing backstop owns the mid-reel look; this owns the first
// frames. Play, warmup and online games build their own sheets on the grid
// law and never call this.
function seatLattice(g) {
    for (const r of g.riders) {
        if (r.isP) continue
        r.s = -10 - (r.id - 1) * 9
        r.x = (r.id % 2 ? -1 : 1) * (0.55 + 0.3 * (r.id % 3))
    }
    return g
}

const SSXGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [result, setResult] = useState(null)
    const [netUi, setNetUi] = useState(null)   // #845 online lobby/standings overlay
    const [podium, setPodium] = useState(null) // #845 final friends' podium
    const [heatEndUi, setHeatEndUi] = useState(null) // #7588 heat-end interlude standings overlay
    const heatEndSigRef = useRef('') // standings signature — re-render only when they breathe
    const [warmUi, setWarmUi] = useState(null) // #8002 item 5 WARMUP COMPLETE card — the practice-line beat
    const warmUiRef = useRef(false) // the card fires once per warmup ride
    const warmupDoneRef = useRef(false) // #8002 item 5: the session's warmup is earned — later rides go straight to the line
    const meterTeachRef = useRef({ seen: false, fadeAt: 0 }) // #9880: the plate's teaching half retires on the session's first thrown OVER
    const meterTeach2Ref = useRef({ seen: false, fadeAt: 0 }) // #10430: seat 2's plate gets its own latch — each seat's OVER retires only its own caption
    // #8002 item 4: the character select — the picked rider card rides every
    // start of the session; the attract's keys/taps open the select first.
    const [selIdx, setSelIdx] = useState(0)
    const selIdxRef = useRef(0)
    const riderSelRef = useRef(0)
    // #9022: couch 2P — the select screen's toggle seats a second human (P2
    // rides the left keyboard half; P1 keeps the right). The ref is what the
    // sim-owning effect reads at startPlay; the state drives the HUD/JSX.
    const [twoP, setTwoP] = useState(false)
    const twoPRef = useRef(false)
    const toggle2PRef = useRef(null)
    // #9022: the toggle's blip is the select screen's own language — up for
    // ON, down for OFF. The ref lets the effect's key handler (T on select)
    // ride the same path as the chip.
    const toggle2P = useCallback(() => {
        twoPRef.current = !twoPRef.current
        setTwoP(twoPRef.current)
        audioController.playTone(twoPRef.current ? 660 : 440, 0.06, 'square', 0.05)
    }, [])
    toggle2PRef.current = toggle2P
    // #9023: the pending mode's secret venue — one spine per mode (course.js
    // owns the pairing, progress.js the laws), null for race. Pure reads of
    // refs + module constants, so the effect's closure never goes stale.
    const venueForMode = useCallback((mode) => {
        const m = mode || pendingModeRef.current
        const law = VENUE_LAWS.find((l) => venueById(l.venue)?.mode === m)
        return law ? venueById(law.venue) : null
    }, [])
    // #9023: the venue row's toggle — up for ON, down for OFF, in the select's
    // own blip language (the 2P chip's). A locked venue refuses with the
    // card's blip instead: the row names the gate, the toggle will not cheat it.
    const toggleVenue = useCallback(() => {
        const v = venueForMode()
        if (!v) return
        if (!venuesRef.current.includes(v.id)) { refuseRef.current?.(); return }
        venueOnRef.current = !venueOnRef.current
        setVenueOn(venueOnRef.current)
        audioController.playTone(venueOnRef.current ? 660 : 440, 0.06, 'square', 0.05)
    }, [venueForMode])
    const toggleVenueRef = useRef(null)
    toggleVenueRef.current = toggleVenue
    // #8002 item 4 stage 2 — the unlock ladder's owned set: the starters on
    // a fresh device, earned riders persisting across sessions (progress.js).
    const [unlocked, setUnlocked] = useState(loadUnlocks)
    // #9002 scout: the career book — rank + medal tally the select card wears.
    const [career, setCareer] = useState(loadCareer)
    // #11477: startPlay lives in the mount-only sim effect, so it reads the
    // book through a ref — a ride after a bank must grow on the NEW xp, not
    // the xp the effect closed over at mount.
    const careerRef = useRef(career)
    careerRef.current = career
    const unlockedRef = useRef(unlocked)
    // #9023: the secret venues — the owned set persists like the rider ladder
    // (progress.js), and venueOn is the select's toggle that rides the pending
    // mode's venue instead of the rotation. One venue per mode, so the toggle
    // is a boolean; a mode switch drops it (the row re-reads the new mode).
    const [venues, setVenues] = useState(loadVenues)
    const venuesRef = useRef(venues)
    const [venueOn, setVenueOn] = useState(false)
    const venueOnRef = useRef(false)
    const refuseRef = useRef(null) // the locked-card refusal blip (assigned in the effect)
    // #11045 scout round 26: the board rack — the original strapped a board on
    // before the drop and the rack's type moved the ride (Prima's guide:
    // Freestyle for turns and trick lines, Alpine for the quick downhill, BX
    // between). One pick per device, remembered across boots (progress.js);
    // the gate is the original's rank ladder in our three-board shape — two
    // boards ride from the first boot, the third opens with the rank.
    const [board, setBoardSel] = useState(loadBoard)
    const boardRef = useRef(board)
    const boardCycleRef = useRef(null)
    const cycleBoard = () => {
        const rank = RANKS.indexOf(rankFor(career.xp))
        const pool = BOARDS.filter((b) => rank >= b.gate)
        const i = pool.findIndex((b) => b.id === boardRef.current)
        const next = pool[(i + 1) % pool.length] || pool[0]
        if (!next || next.id === boardRef.current) return
        boardRef.current = next.id
        setBoardSel(next.id)
        saveBoard(next.id)
    }
    boardCycleRef.current = cycleBoard
    const pickBoard = (id) => {
        boardRef.current = id
        setBoardSel(id)
        saveBoard(id)
    }
    // #11045: the rank the rack gates on — computed once per render for the
    // board row and the stat bars (a stale saved pick can never wear a locked
    // board's mod; cycleBoard only ever walks the open pool).
    const rankIdx = RANKS.indexOf(rankFor(career.xp))
    const pendingModeRef = useRef('race')
    // #11673 scout r33: the UI face of the pending mode — the attract chip
    // row lights the pick so a phone player can SEE (and switch) the mode a
    // tap-anywhere is about to start. The ref stays the one truth the start
    // paths read; the state only ever mirrors it.
    const [pendModeUi, setPendModeUi] = useState('race')
    const startPlayRef = useRef(null)
    const confirmSelRef = useRef(null)
    const [trickHeld, setTrickHeld] = useState(() => new Set())
    const [watching, setWatching] = useState(false) // #1624 WATCH: the prover rides
    const watchingRef = useRef(false)
    // #9170: the watch armed on the select grid (the card's WATCH tap on a
    // multi-screen boot) rides into the run; consumed once by startPlay.
    const armWatchRef = useRef(false)
    const trickApi = useRef(null)
    const stickApi = useRef(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])

    // #11673 scout r33: a chip tap PICKS the mode and stops there. The old
    // chip dispatched a synthetic keydown and let the window's any-key-start
    // law (onDown) take the dispatch as a start — one tap on a mid-card chip
    // both chose the mode and dragged the player off attract, the opposite of
    // #8002's own comment on this row ("the row's stopPropagation keeps a
    // chip's tap from also firing the window's tap-to-start"), and nothing on
    // the card showed which mode was pending. The chip now writes the pick
    // itself (and lights on it); the start stays tap-anywhere / any-key, and
    // the law below keeps tap-anywhere dropping into RACE on a fresh attract.
    const pickMode = useCallback((code) => {
        audioController.init()
        pendingModeRef.current = code === 'Digit2' ? 'showoff' : code === 'Digit3' ? 'freeride' : 'race'
        setPendModeUi(pendingModeRef.current)
        venueOnRef.current = false; setVenueOn(false) // mirror onDown's attract branch
    }, [setVenueOn])
    // A fresh attract is a fresh session: the standing law is any-key-or-tap
    // starts RACE, so the entry — not the start tap — clears a carried pick.
    useEffect(() => {
        if (screen !== 'attract') return
        pendingModeRef.current = 'race'
        setPendModeUi('race')
    }, [screen])

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const LITE = new URLSearchParams(location.search).has('lite')
        const canvas = document.createElement('canvas')
        canvas.dataset.ssxStage = '1'
        canvas.className = 'block w-full h-full'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)

        const renderer = new THREE.WebGLRenderer({
            canvas, antialias: !LITE, alpha: false, powerPreference: 'high-performance',
            preserveDrawingBuffer: !!import.meta.env.DEV,
        })
        renderer.outputColorSpace = THREE.SRGBColorSpace
        renderer.shadowMap.enabled = true
        renderer.shadowMap.type = THREE.PCFShadowMap
        renderer.setPixelRatio(LITE ? 1 : Math.min(window.devicePixelRatio || 1, 2))

        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(START_VISTA.fov, 1, 0.1, 900)
        scene.add(camera)
        // #9022: couch 2P — the right half rides a second chase camera. One
        // scene, two viewports (scissor split at render); camera2's aspect is
        // the HALF width, set in resize().
        const camera2 = new THREE.PerspectiveCamera(START_VISTA.fov, 1, 0.1, 900)
        // #986: the sun is a real shadow caster. The ortho box rides with the
        // pack each frame; #5746 widened it ±16 → ±26 m so trees/rocks/fences
        // near the run actually land in the shadow map (the old box rarely
        // contained a prop caster, so the snow read as flat paper). 1024 texels
        // still stay legible across the 500 m mountain; near/far bracket the
        // light's ~189 m standoff.
        const sun = new THREE.DirectionalLight(0xffffff, 1.6)
        sun.position.set(-80, 160, 60)
        sun.castShadow = true
        sun.shadow.mapSize.set(LITE ? 512 : 1024, LITE ? 512 : 1024)
        sun.shadow.bias = -0.0007
        const sunBox = sun.shadow.camera
        sunBox.left = -26; sunBox.right = 26; sunBox.top = 26; sunBox.bottom = -26
        sunBox.near = 60; sunBox.far = 320
        scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x9aa2b4, 0.95))
        scene.add(sun.target)

        let world = null
        let worldGen = 0
        let skyObj = null
        let clouds = null
        let cloudPunched = false
        let sparkles = null
        let rimJags = null
        let crystals = null
        let riders = []
        // #9211 scout round 3: the demo heat keeps riding behind the select
        // cards, and a rig crossing the camera's near plane painted its hood
        // across the roster. NEAR_RIDE_M is the clip radius; render-only —
        // the sim and stateHash hear zero bytes of it.
        const NEAR_RIDE_M = 7
        const _nearV = new THREE.Vector3()
        const _nearV2 = new THREE.Vector3()
        const nearRide = (m) => m.getWorldPosition(_nearV).distanceTo(camera.position) < NEAR_RIDE_M
        // #9283 item 3: does this rig's origin — the feet/board, since the rig
        // body rises upward from it (art.js makeHeroRider) — project below the
        // bottom frame edge right now? Feet-below-edge is exactly the bottom
        // clip: the rig is at best a half-cut hood along the border, and hiding
        // it for the frame cures the defect. Rigs fully in frame never match;
        // rigs fully out are invisible anyway, so the hide is a no-op there and
        // never pops a rider who was whole. Render-only — sim + stateHash hear
        // zero bytes of it.
        const edgeClip = (m, cam) => {
            const v = m.getWorldPosition(_nearV2)
            v.project(cam)
            if (v.z > 1 || v.z < -1) return false
            return v.y < -1
        }
        let spray = sprayField(LITE)
        scene.add(spray.pts)
        const sprayVel = new Float32Array(spray.n * 3)
        const sprayLife = new Float32Array(spray.n)

        // #844 wipeout debris: the board flies off the rider on every crash —
        // a tumbling, spinning deck that tumbles away through the snow cloud.
        const debris = []
        const disposeMesh = (mesh) => mesh.traverse((o) => {
            if (o.geometry) o.geometry.dispose()
            if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose())
        })
        const spawnDebris = (r) => {
            if (debris.length >= 8) { const d0 = debris.shift(); scene.remove(d0.mesh); disposeMesh(d0.mesh) }
            const rp = slopePos(g.course, r.s, r.x)
            const mesh = makeBoard(RIDER_COLORS[r.id], r.id, r.id)
            mesh.traverse((o) => { if (o.isMesh) o.castShadow = true })
            mesh.position.set(rp.x, rp.y + 0.45, rp.z)
            mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3)
            scene.add(mesh)
            debris.push({
                mesh, life: 1.15,
                vx: (Math.random() - 0.5) * 5.5, vy: 3.5 + Math.random() * 3.2, vz: (Math.random() - 0.5) * 5.5,
                wx: 7 + Math.random() * 9, wz: 5 + Math.random() * 7,
            })
        }

        // #8544: the crystal shards — a brushed gem shatters into six
        // tier-coloured tetrahedra that tumble away like the wipeout debris
        // (same gravity, shorter life). One shared geometry, one material per
        // tier, so a brush costs six mesh refs and nothing else; the cap
        // evicts the oldest rather than leaking.
        const shards = []
        const shardGeo = new THREE.TetrahedronGeometry(0.16, 0)
        const shardMats = {}
        const spawnShards = (pos, mult) => {
            const tier = CRYSTAL_TIERS[mult] || CRYSTAL_TIERS[2]
            const mat = shardMats[mult] || (shardMats[mult] = new THREE.MeshBasicMaterial({ color: tier.color }))
            for (let k = 0; k < 6; k++) {
                if (shards.length >= 30) { const s0 = shards.shift(); scene.remove(s0.mesh) }
                const mesh = new THREE.Mesh(shardGeo, mat)
                mesh.position.set(pos.x, pos.y, pos.z)
                const a = (k / 6) * Math.PI * 2 + Math.random() * 0.8
                const sp = 2.0 + Math.random() * 2.0
                shards.push({
                    mesh, life: 0.8,
                    vx: Math.cos(a) * sp, vy: 2.2 + Math.random() * 2.4, vz: Math.sin(a) * sp,
                    wx: 9 + Math.random() * 9, wz: 7 + Math.random() * 7,
                })
                scene.add(mesh)
            }
        }

        // #986: the fake contact-shadow blob (#548) is gone — the sun now
        // shadow-maps for real (see the sun block above), so the pack, the
        // field props and the terrain put actual shadows on the snow, in the
        // air and on land alike, in every theme.

        // carved tracks: two dark grooves laid along the player's last ~5 s line
        const GROOVE_MAX = 420
        const mkGroove = () => {
            const geo = new THREE.BufferGeometry()
            const pos = new Float32Array(GROOVE_MAX * 18 * 3)
            const col = new Float32Array(GROOVE_MAX * 18 * 4)
            geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
            geo.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage))
            geo.setDrawRange(0, 0)
            const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
                vertexColors: true, transparent: true, depthWrite: false,
                polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
            }))
            mesh.frustumCulled = false
            scene.add(mesh)
            return { mesh, geo, pos, col }
        }
        const grooves = [mkGroove(), mkGroove()]

        // #7846: the air trick trail — while the player pulls a trick mid-air a
        // ribbon traces the board's line, because the hang used to read as free
        // space with nothing on it but the rider. Sampling is render-side only
        // (the sim never sees this): points age out in ~1.8 s, the ribbon tapers
        // and fades toward the tail, and the tint warms with the chain being
        // built — icy cyan at x1, amber at x3, hot gold at the cap, and a full
        // meter (OVER) burns white-gold.
        const TRAIL_MAX = 64
        const TRAIL_LIFE = 110
        const TRAIL_TINT = [0x8fdcff, 0x6fd4ff, 0xffd76a, 0xffae32, 0xffc95e]
        const mkTrail = () => {
            const geo = new THREE.BufferGeometry()
            const pos = new Float32Array(TRAIL_MAX * 2 * 3)
            const col = new Float32Array(TRAIL_MAX * 2 * 4)
            geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
            geo.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage))
            const idx = new Uint16Array((TRAIL_MAX - 1) * 6)
            for (let i = 0; i < TRAIL_MAX - 1; i++) {
                const a = i * 2
                idx[i * 6] = a; idx[i * 6 + 1] = a + 1; idx[i * 6 + 2] = a + 2
                idx[i * 6 + 3] = a + 1; idx[i * 6 + 4] = a + 3; idx[i * 6 + 5] = a + 2
            }
            geo.setIndex(new THREE.BufferAttribute(idx, 1))
            geo.setDrawRange(0, 0)
            const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
                vertexColors: true, transparent: true, depthWrite: false,
                side: THREE.DoubleSide, fog: false,
            }))
            mesh.frustumCulled = false
            scene.add(mesh)
            return { mesh, geo, pos, col, pts: [], head: null }
        }
        // #7846 + scout-18: one ribbon per PLAYER seat. The single shared
        // ribbon sampled rider 0 only, so in 2P seat 2's tricks wrote nothing
        // — and the shared geometry was built against camera 1's basis with
        // the lens cull tuned for camera 1 alone, so seat 2's viewport saw
        // P1's airborne quads as near-lens sheets (the flat pale band with a
        // straight top edge across the bottom of the right half). Each seat
        // now owns a ribbon: its own sim state, its own chase cam for the
        // width basis, and a proximity cull against EVERY live camera — a
        // point within TRAIL_SAFE_M of any lens (and its neighbour, whose
        // quad would bridge the gap straight across the lens) draws at zero
        // alpha instead of smearing. CPU seats leave no ribbon, as before.
        const TRAIL_SAFE_M = 3
        const trails = []
        const trailFor = (i) => {
            if (!trails[i]) trails[i] = { ...mkTrail(), fade: 0, prevSpin: 0, prevFlip: 0, prevInvert: 0, epoch: null }
            return trails[i]
        }

        // speed streaks: blur lines streaming past the camera over ~90 km/h
        // #10414 (scout round 19): one field per HUMAN seat. The split screen
        // gives each seat its own viewport, and a field mounted on camera 1
        // alone left seat 2 without the >90 km/h speed cue in 2P (the #7846
        // trail family, recorded open in round 18). Seat 0 rides `camera`,
        // seat 1 rides `camera2` — added to the scene at seat 1's first field
        // so a camera-attached Points paints inside its own lens. Solo
        // allocates seat 0 only, exactly as before.
        // #10614 gap 1: LITE used to zero the field, so low-spec boxes lost the
        // >90 km/h speed cue entirely — the cue is a law, not decoration. A
        // reduced field (16 ribbons) at LITE width (x2.6 below) keeps the warp
        // readable where 56 thin ones were dropped whole.
        const STREAKS = LITE ? 16 : 56
        const streaks = []
        const spawnStreak = (d, cam, far) => {
            const z = -(6 + Math.random() * 36)
            const halfH = -z * Math.tan((66 * Math.PI) / 360)
            const halfW = halfH * (cam.aspect || 1.6)
            const band = Math.random()
            // #10545: the bands bias to the periphery and the snow ahead —
            // the old split threw 20% of the field into a dedicated top band
            // and 38% anywhere in the frame, so a third of the ribbons crossed
            // the open sky where the day ink reads as scratches. Side walls
            // and the slope ahead carry the warp; the sky keeps the occasional
            // full-face ribbon instead of a standing queue of them.
            if (band < 0.55) { d.px = (0.55 + 0.45 * Math.random()) * halfW * (Math.random() < 0.5 ? -1 : 1); d.py = (Math.random() - 0.5) * halfH * 0.7 }
            else if (band < 0.8) { d.py = -(0.5 + 0.4 * Math.random()) * halfH; d.px = (Math.random() - 0.5) * halfW * 0.7 }
            else { d.px = (0.4 + 0.6 * Math.random()) * halfW * (Math.random() < 0.5 ? -1 : 1); d.py = (Math.random() - 0.5) * halfH }
            d.z = far ? z : -(34 + Math.random() * 12)
        }
        const streakFor = (i) => {
            if (!streaks[i] && STREAKS) {
                const cam = i === 0 ? camera : camera2
                if (i === 1 && !camera2.parent) scene.add(camera2)
                const geo = new THREE.BufferGeometry()
                // #10430 item 3: the field is motion RIBBONS now, not round dots.
                // The night dots shared their additive pale ink with the
                // snow-sparkle field, so at a glance the speed cue read as falling
                // snow; a blur tail along the stream axis is the cue's own motion
                // language (ART.md: motion). Four vertices per streak (head/tail
                // pair) form a camera-facing quad: a hairline 1px LineSegments
                // had almost no coverage and read as scratches at the ink law's
                // opacities, so the width rides a screen-perpendicular axis in
                // camera space — constant apparent thickness, radial direction.
                const pos = new Float32Array(STREAKS * 12)
                const idx = []
                for (let k = 0; k < STREAKS; k++) {
                    const b = k * 4
                    idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3)
                }
                geo.setIndex(idx)
                const data = []
                for (let k = 0; k < STREAKS; k++) {
                    const d = { px: 0, py: 0, z: -40, sp: 8 + Math.random() * 14 }
                    spawnStreak(d, cam, true)
                    data.push(d)
                }
                geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
                const line = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
                    transparent: true, depthWrite: false, side: THREE.DoubleSide,
                    blending: THREE.AdditiveBlending, opacity: 0,
                }))
                line.frustumCulled = false
                cam.add(line)
                streaks[i] = { line, geo, pos, data, cam, ink: streakInk('night') }
            }
            return streaks[i] || null
        }
        streakFor(0)

        // board top surface height (roll space) at lateral offset x — deck
        // top 0.115 plus the tip rocker lift; the one true surface the
        // grab/boot probes measure against
        const deckTop = (x) => {
            const a = Math.abs(x) / 0.89
            return 0.115 + 0.16 * Math.pow(Math.max(0, a - 0.62) / 0.38, 2)
        }

        let g = seatLattice(makeGame('race'))
        let raf = 0, last = 0, acc = 0
        let fpsEMA = 60
        let shake = 0, camPos = new THREE.Vector3()
        let camFresh = true
        // #9022: seat 2's own chase state + the CSS-pixel viewport size the
        // scissor split reads (resize owns it).
        let camPos2 = new THREE.Vector3()
        let camFresh2 = true
        let viewW = 0, viewH = 0
        let musicTrack = null, musicStepT = 0
        // #11090: the bed's intensity lift (0..1) — landings raise it, big
        // air raises it to full, the wantBed block decays it (~3 s). SSX1's
        // soundtrack adjusted its intensity with the player's performance
        // (Wikipedia, SSX 2000); the tempo grid already rode speed (#780).
        let musicLift = 0
        // #11433: the bass-floor state — 0 keeps only the bass line (SSX1's
        // law: "drops elements out, keeping the bass line" on a bail or when
        // you fall behind the qualify line), 1 is the full mix. musicFloorT
        // holds a crash for ~3.5 s even if you recover; wantBed eases the
        // floor down fast and back up slow.
        let musicFloor = 1, musicFloorT = 0
        let swishT = 0, boostT = 0, crowdT = 0
        let pop = '', popT = 0, popCol = ''
        // #8544: one voice for the callout — text, hold in ticks, and an
        // optional tier colour; every pop site goes through here, so a
        // crystal gold can never leak into the next call.
        const setPop = (text, ticks, col = '') => { pop = text; popT = ticks; popCol = col }
        let coachText = '', coachAt = 0 // #8002 item 5: the instructor's line + when it spoke
        // #7846: the view's own pipe-air memory — set when a jump event carries
        // the sim's pipe flag, consumed by the next clean landing (the +250
        // pipe bonus is sim-side; this is what lets the HUD name the air).
        let pipeAirSeen = false
        let gapFlash = 0, wasChute = false
        let crysFlash = 0, crysFlashCol = '#9beeff'   // #8544: the brush flashes the tier colour
        let poseOverride = null
        // #8785: the tick the count->run transition happened on — the GO! banner's
        // fade keys on this delta, not on g.heatT, because SHOWOFF never advances
        // heatT (its clock is showoffLeft) and a heatT-keyed fade pinned GO! to
        // mid-screen for the whole 90-second run.
        let goStamp = -1
        const keys = new Set()
        // #844: the touch trick pad synthesises the same key codes the desktop
        // reads (KeyX grab, KeyZ flip, KeyC front-flip, KeyV invert) into the
        // same held-key set, so phones get grab/flip/invert with no second path.
        // #9829 item 1: GRAB is now a LATCH chip — a tap pulses the sim toggle
        // (grabTapSeq, one input tick per tap) instead of riding the held-key
        // set, so the gesture a finger actually makes (a tap, not a hold)
        // banks like the desktop hold at ANY frame rate, and a second tap lets
        // go mid-air. Its light follows the SIM latch (grabLatchShown sync in
        // the loop), not the finger. FLIP/INV stay held keys (#844/#894): the
        // flip ledger and the invert roll run while the key is held.
        let grabTapSeq = 0, grabTapSeen = 0, grabLatchShown = false, grabPulseAt = -1e9
        let backPulseAt = -1e9 // scout round 41 (#13226): the switch tap's jitter gate
        const takeGrabTap = () => { const n = grabTapSeq - grabTapSeen; if (n > 0) grabTapSeen = grabTapSeq; return n }
        // scout round 23 (#10689): the swing is a tap like the grab latch —
        // one input tick per tap, counted not held (a held punch key would
        // re-swing on every cooldown tick; the original's swing commits once).
        let punchTapSeq = 0, punchTapSeen = 0
        const takePunchTap = () => { const n = punchTapSeq - punchTapSeen; if (n > 0) punchTapSeen = punchTapSeq; return n }
        // scout round 24 (#10774): seat 2's hand rides the same tap-count law
        // on the left half's R — one counter per seat, one swing per tap.
        let punchTapSeq2 = 0, punchTapSeen2 = 0
        const takePunchTap2 = () => { const n = punchTapSeq2 - punchTapSeen2; if (n > 0) punchTapSeen2 = punchTapSeq2; return n }
        // scout round 41 (#13226): switch stance is a tap like the swing and the
        // grab latch — one toggle per tap, counted not held, so a held key never
        // strobes the stance and a sub-frame double tap toggles twice.
        let backTapSeq = 0, backTapSeen = 0
        const takeBackTap = () => { const n = backTapSeq - backTapSeen; if (n > 0) backTapSeen = backTapSeq; return n }
        const pressTrick = (code, down) => {
            if (code === 'KeyX') { if (down) grabTapSeq++; return }
            if (code === 'KeyP') { if (down) punchTapSeq++; return }
            if (down) keys.add(code); else keys.delete(code)
            setTrickHeld((prev) => {
                const s = new Set(prev)
                if (down) s.add(code); else s.delete(code)
                return s
            })
        }
        trickApi.current = pressTrick
        // #894 (the #873 answer — Jon picked analogue): a PHYSICAL stick on the
        // touch pad. The knob offset from the base centre is the analog input —
        // x is steer depth (the same #791 press line the canvas drag rides, so
        // shallow tilt = shallow carve, saturating at ±1), y is body tilt:
        // forward tucks and commits a FRONT flip, back scrubs / back flips.
        let tiltX = 0, tiltY = 0, tiltActive = false, tiltPtr = null
        const STICK_R = 38
        const tiltApply = (cx, cy) => {
            const el = document.querySelector('[data-ssx-stick]')
            if (!el) return
            const r = el.getBoundingClientRect()
            const dx = cx - (r.left + r.width / 2)
            const dy = cy - (r.top + r.height / 2)
            tiltX = Math.max(-1, Math.min(1, dx / STICK_R))
            tiltY = Math.max(-1, Math.min(1, dy / STICK_R))
            const knob = document.querySelector('[data-ssx-stick-knob]')
            if (knob) knob.style.transform = `translate(-50%, -50%) translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`
        }
        const tiltReset = () => {
            tiltX = 0; tiltY = 0; tiltActive = false; tiltPtr = null
            const knob = document.querySelector('[data-ssx-stick-knob]')
            if (knob) knob.style.transform = 'translate(-50%, -50%)'
        }
        stickApi.current = {
            down: (id, cx, cy) => { if (tiltPtr !== null) return; tiltPtr = id; tiltActive = true; tiltApply(cx, cy) },
            move: (id, cx, cy) => { if (id === tiltPtr) tiltApply(cx, cy) },
            up: (id) => { if (id === tiltPtr) tiltReset() },
        }
        const disposables = []
        const keep = (o) => { disposables.push(o); return o }

        const clearDebris = () => {
            for (const d of debris) { scene.remove(d.mesh); disposeMesh(d.mesh) }
            debris.length = 0
            // #8544: shards share one geometry and per-tier materials — they
            // are removed, never disposed (the next brush reuses them)
            for (const sh of shards) scene.remove(sh.mesh)
            shards.length = 0
        }

        const setCourseVisuals = () => {
            clearDebris()
            if (world) {
                scene.remove(world)
                world.traverse((o) => { if (o.geometry && !o.userData.keepGeo) o.geometry.dispose() })
            }
            const gen = ++worldGen
            const T = THEMES[g.course.theme]
            // #9860: the streak ink follows the theme. The camera-attached
            // streak field survives a course swap (it rides the camera, not
            // the world), so its material is re-inked here: additive pale on
            // the day theme's near-white slope and sky clamps to white at
            // every opacity the law computes, so day rides dark steel under
            // NormalBlending; night/dusk keep the additive pale glow.
            // #10414: every seat's field re-inks, not just camera 1's.
            for (const st of streaks) {
                if (!st) continue
                const ink = streakInk(g.course.theme)
                st.line.material.blending = ink.additive ? THREE.AdditiveBlending : THREE.NormalBlending
                st.line.material.color.setRGB(ink.rgb[0], ink.rgb[1], ink.rgb[2])
                st.line.material.needsUpdate = true
                // #10430 item 3: the ink weight scales the ribbon's length and
                // width — the day cue stays the heavier of the two.
                st.ink = ink
            }
            scene.background = new THREE.Color(T.sky)
            scene.fog = new THREE.FogExp2(T.fog, T.fogD)
            sun.color.setHex(T.sun)
            scene.children.find((c) => c.isHemisphereLight).color.setHex(T.hemiSky)
            world = new THREE.Group()
            const terrainMesh = keep(buildTerrain(g.course))
            // #986: real shadow casting — the snow receives; props and rails cast
            // and receive; the sky (BackSide) and the terrain itself never cast,
            // or the whole ortho box would fall in shade.
            terrainMesh.receiveShadow = true
            world.add(terrainMesh)
            if (sparkles) sparkles.forEach((sp) => sp.material.dispose())
            sparkles = LITE ? null : [0, 1].map((layer) => buildSparkles(g.course, terrainMesh.geometry, layer))
            if (sparkles) sparkles.forEach((sp) => world.add(sp))
            world.add(keep(buildRails(g.course)))
            world.add(keep(buildScenery(g.course)))
            rimJags = LITE ? null : buildRimJags(g.course)
            if (rimJags) world.add(keep(rimJags))
            // #10311 r17: the crevasse approach line is the readability layer,
            // not decor — five cones per mouth, never LITE-gated (#8544 law:
            // hiding a scoring/readability layer in CI would hide the game).
            world.add(keep(buildGapCues(g.course)))
            // #10328: same law for the express chute — the signal gates that
            // announce the mouth are the lane's readability layer, never
            // LITE-gated (#8544), and additive: they stand outside the fast
            // line, never on it.
            world.add(keep(buildChuteCues(g.course)))
            // #10328 item-1 (round-18 re-grade): the chevron line is the same
            // readability law a second earlier — ground paint on the lane
            // centreline, never LITE-gated (#8544), visual only (no physics).
            world.add(keep(buildChuteLines(g.course)))
            // #8544: the house crystals ride the showoff leg only — race and
            // freeride on the same course data ignore them (the sim gates the
            // brush on the mode), so the air never shows a target that does
            // nothing. Not LITE-gated: eight gems are cheap, and they are the
            // leg's scoring layer — hiding them in CI would hide the game.
            crystals = null
            if (g.mode === 'showoff' && g.course.crystals.length) {
                crystals = keep(buildCrystals(g.course))
                world.add(crystals)
            }
            skyObj = buildSky(g.course)
            world.add(keep(skyObj))
            // #1621: the summit cloud sea — the board starts above it and
            // breaks through in the drop. Decor only; reset the punch flag.
            clouds = buildClouds(g.course)
            world.add(keep(clouds))
            cloudPunched = false
            world.traverse((o) => {
                if (o.isMesh && o !== terrainMesh && o.material?.side !== THREE.BackSide) {
                    o.castShadow = true
                    o.receiveShadow = true
                }
            })
            scene.add(world)
            camFresh = true
            camFresh2 = true // #9022: seat 2's chase snaps with the new course
            attachShelf(g.course, world, () => gen === worldGen)
                .then((n) => {
                    if (n && gen === worldGen) {
                        world.traverse((o) => {
                            if (o.isMesh && o !== terrainMesh) { o.castShadow = true; o.receiveShadow = true }
                        })
                    }
                })
                .catch(() => {})
            for (const m of riders) scene.remove(m)
            riders = g.riders.map((r) => {
                const rig = keep(makeHeroRider(RIDER_COLORS[r.id], RIDER_MODELS[r.id] || 'rogue', r.id))
                rig.traverse((o) => { if (o.isMesh) o.castShadow = true })
                scene.add(rig)
                return rig
            })
        }
        setCourseVisuals()
        let shownHeat = g.heat

        const putSpray = (x, y, z, vx, vy, vz, sizeMul = 1) => {
            const i = spray.head
            spray.head = (spray.head + 1) % spray.n
            spray.pos[i * 3] = x; spray.pos[i * 3 + 1] = y; spray.pos[i * 3 + 2] = z
            sprayVel[i * 3] = vx; sprayVel[i * 3 + 1] = vy; sprayVel[i * 3 + 2] = vz
            sprayLife[i] = 1
            // #8935: every flake gets its own grain — a plume is mixed size, not
            // dots. The range straddles the old uniform 0.5 so the field's
            // density reads the same; mul scales the whole burst (impacts throw
            // bigger, softer grain).
            spray.siz[i] = (0.3 + Math.random() * 0.6) * sizeMul
            spray.alp[i] = 0
        }

        // #7825: the stands answer back. A roar swells with how close the rider
        // is to the grandstands — the same crowdHype curve that drives the hops
        // (art.js) — layered as a warm low body plus a brighter "voices"
        // partial, so a cheer reads as a crowd and not a gust of wind. Gated
        // out entirely when the shelf never attached (standS undefined).
        const crowdRoar = (who, dur, vol, delay = 0) => {
            const standS = world?.userData.standS
            if (standS === undefined) return
            const rr = g.riders[who ?? 0] || g.riders[0]
            const hype = crowdHype(rr.s, standS)
            if (hype <= 0.05) return
            const v = vol * (0.3 + hype * 0.7)
            audioController.playFilteredNoise(dur, v, 340 + hype * 300, delay)
            audioController.playFilteredNoise(dur * 0.65, v * 0.45, 1050 + hype * 650, delay + 0.05)
        }

        const sfx = (evs) => {
            for (const e of evs) {
                // #9022: two seats share one speaker — sound and world FX are
                // seatAny (P2's jump chirps and crash sprays are heard/drawn
                // too), but the POP line is P1's own callout strip, so only
                // seat-0 events name it. In solo, seatAny === seat0 (the CPUs
                // stay muted either way: who is 2..5 there).
                const seat0 = e.who === 0 || e.who === undefined
                const mine = seat0 || (g.twoP && e.who === 1)
                if (e.type === 'count') audioController.playTone(660, 0.1, 'square', 0.1)
                if (e.type === 'go') audioController.playSweep(440, 880, 0.4, 'square', 0.12)
                // scout round 41 (#13226): the stance flip speaks — a drop into
                // switch, a lift back to forward, one dry triangle each.
                if (e.type === 'switch' && mine) {
                    if (e.back) audioController.playSweep(520, 260, 0.16, 'triangle', 0.06)
                    else audioController.playSweep(300, 620, 0.14, 'triangle', 0.05)
                }
                // #8002 item 5: the instructor's card — a soft two-note call;
                // the line itself rides the HUD (syncHud reads coachText).
                if (e.type === 'coach') {
                    coachText = e.text; coachAt = performance.now()
                    audioController.playTone(784, 0.07, 'sine', 0.05)
                    audioController.playTone(1046, 0.09, 'sine', 0.045, 0.09)
                }
                // ollie = small chirp; roller/lip auto-launch (#665) = deeper,
                // louder pop scaled with launch power — a crest is not silent
                if (e.type === 'jump' && mine) {
                    if (e.power === undefined) audioController.playSweep(300, 700, 0.18, 'triangle', 0.05)
                    else {
                        audioController.playSweep(140, 420 + Math.min(260, e.power * 24), 0.24, 'triangle', 0.07 + Math.min(0.05, e.power * 0.004))
                        audioController.playSweep(950, 300, 0.4, 'sine', 0.045)
                    }
                    // #7846: an OVER launch ignites — a gold sweep over the pop
                    // and a powder ring blown off the lip, so a full meter reads
                    // as "this air is paid for" before the first trick lands.
                    const jr = g.riders[e.who ?? 0] || g.riders[0]
                    if (jr.over) {
                        audioController.playSweep(220, 990, 0.32, 'sawtooth', 0.07)
                        audioController.playTone(1320, 0.12, 'square', 0.045, 0.06)
                        const rp = slopePos(g.course, jr.s, jr.x)
                        for (let k = 0; k < 16; k++) {
                            const a = (k / 16) * Math.PI * 2
                            putSpray(rp.x + Math.cos(a) * 0.9, rp.y + 0.25, rp.z + Math.sin(a) * 0.9,
                                Math.cos(a) * 3.4, 1.1 + Math.random() * 1.2, Math.sin(a) * 3.4)
                        }
                    }
                    // #7846: a pipe lip is not a natural crest — the wall-ride
                    // gets its own cue (a rising wall rumble under a coping
                    // ring) and the view remembers it, so the landing can call
                    // "PIPE AIR" when the sim's +250 pipe bonus pays.
                    if (e.pipe) {
                        audioController.playSweep(150, 560, 0.3, 'triangle', 0.075)
                        audioController.playTone(1560, 0.09, 'square', 0.038, 0.12)
                        pipeAirSeen = true
                        shake = Math.max(shake, 0.22)
                    }
                }
                if (e.type === 'land' && mine) {
                    const rr = g.riders[e.who ?? 0] || g.riders[0]
                    // #791's law, the same one the sim's stompPow rides: e.impact
                    // is the touchdown descent speed in m/s, and every "sized by
                    // impact" read below is written for a 0..1 scale — normalize
                    // once here. Fed raw m/s (~13-17 on a kicker drop) the burst
                    // threw ~160 grains at up to ~60 m/s across the whole corridor:
                    // a screen-wide bokeh field instead of a cloud at the board.
                    const landImp = Math.min(1, e.impact / 11)
                    const snd = landingSound(slopeAt(g.course, rr.s, rr.x), rr.v)
                    audioController.playNoise(snd.dur, snd.vol)
                    if (snd.crust) audioController.playSweep(snd.swish[0], snd.swish[1], 0.06, 'triangle', 0.045)
                    const f = 520 + Math.min(900, e.pts * 0.4)
                    // #7846 round-5: the trick callout gains a rhythm with the
                    // chain — a two-note lift at x2, a three-note run at x3, a
                    // four-note climb at x4, each voice a step tighter than the
                    // last (the original's callouts stack as the chain climbs;
                    // the pitches stay ours).
                    const fig = e.mult >= 4 ? [1, 1.25, 1.5, 2] : e.mult === 3 ? [1, 1.25, 1.5] : e.mult === 2 ? [1, 1.25] : [1]
                    fig.forEach((r, k) => audioController.playTone(f * r, 0.08, 'square', 0.075 - k * 0.008, k * 0.07))
                    if (e.bigAir) { shake = Math.max(shake, 0.35); audioController.playTone(58, 0.22, 'sine', 0.14); audioController.duckMusic(0.4, 0.4); crowdRoar(e.who, 0.8, 0.035 + Math.min(0.045, e.pts * 0.00003)) }
                    else if (e.impact > 0.25) audioController.playTone(74, 0.16, 'sine', Math.min(0.12, 0.04 + landImp * 0.1))
                    // #11090: the bed's intensity follows the performance — a
                    // landing lifts the added harmony layer (more with the
                    // chain), a big air lifts it to full; it decays in the
                    // wantBed block. The original's soundtrack shifted its
                    // layers on big air (GameZero/GameSpot, 2000-2001).
                    musicLift = e.bigAir ? 1 : Math.max(musicLift, 0.35 + 0.15 * Math.min(3, e.mult || 1))
                    // #791: the landing throws a powder burst sized by impact —
                    // a soft roller sets off a puff, a hard drop a full cloud.
                    // (landImp is the 0..1 scale these formulas are written for —
                    // see the normalization above; raw m/s threw the cloud across
                    // the whole hill.)
                    if (e.impact > 0.25) {
                        const rp = slopePos(g.course, rr.s, rr.x)
                        const nb = 4 + Math.round(landImp * 10)
                        for (let k = 0; k < nb; k++) {
                            // #8935: the impact throws a rooster tail, not a fan —
                            // the angle spread widens with the drop (a soft roller
                            // barely lifts, a hard drop sprays shoulder-wide), half
                            // the grain rides low and fast out of the landing (the
                            // racing sheet) and half lifts high (the puff), and the
                            // lateral jitter scales with the impact.
                            const fan = (Math.random() - 0.5) * (1.5 + landImp * 2.4)
                            const low = k % 2 === 0
                            putSpray(
                                rp.x + Math.cos(rp.th) * fan, rp.y + 0.12, rp.z - Math.sin(rp.th) * fan,
                                Math.cos(rp.th) * fan * (low ? 3.2 : 1.6) + (Math.random() - 0.5) * (2.5 + landImp * 2),
                                low ? 0.9 + Math.random() * 1.3 : 2.2 + landImp * 3.5 + Math.random() * 2.2,
                                Math.sin(rp.th) * fan * (low ? 3.2 : 1.6) + (Math.random() - 0.5) * (2.5 + landImp * 2),
                                1.35,
                            )
                        }
                    }
                    if (e.over) { audioController.playSweep(600, 1400, 0.3, 'sawtooth', 0.09); crowdRoar(e.who, 1.1, 0.07) }
                    if (e.revert) audioController.playSweep(500, 1050, 0.14, 'square', 0.055)
                    // #8544: a crystal bank confirms with a high bell over the
                    // chain figure — the payout lands as one bright chord.
                    if (e.crystal > 1) audioController.playTone(1568, 0.14, 'sine', 0.05, 0.12)
                }
                // #8544: the crystal brush — the gem shatters into tier-coloured
                // shards (the sim has already spent it; animateCrystals folds
                // the holder shut), the screen flashes the tier colour, and the
                // chime rings at the tier's pitch: x2 is C6, a major step up
                // per tier, so the x5 rings brighter than the x2 before you
                // have even landed.
                if (e.type === 'crystal' && mine) {
                    const tier = CRYSTAL_TIERS[e.mult] || CRYSTAL_TIERS[2]
                    const cp = slopePos(g.course, e.s, e.x)
                    spawnShards({ x: cp.x, y: cp.y + e.h, z: cp.z }, e.mult)
                    crysFlash = 1; crysFlashCol = tier.css
                    shake = Math.max(shake, 0.1)
                    audioController.playTone(tier.tone, 0.14, 'sine', 0.06)
                    audioController.playTone(tier.tone * 1.5, 0.1, 'sine', 0.038, 0.07)
                    audioController.playTone(tier.tone * 2, 0.09, 'triangle', 0.026, 0.14)
                }
                if (e.type === 'crash' && mine) {
                    audioController.playNoise(0.3, 0.14)
                    audioController.playFilteredNoise(0.55, 0.16, 260)
                    audioController.duckMusic(0.2, 0.7)
                    // #11433: the bail holds the mix at the bass floor for
                    // ~3.5 s — you get up, but the music waits for you.
                    musicFloorT = 3500
                    // #7825: a soft "ooh" from the stands under your own bail.
                    crowdRoar(e.who, 0.45, 0.024)
                    shake = 0.7
                    if (e.what === 'gap') {
                        // #911: the crevasse callout — a distinct low rumble
                        // under the generic crash noise, and a white flash so
                        // the hole reads as an event, not a stumble.
                        audioController.playSweep(72, 26, 0.6, 'sine', 0.2)
                        gapFlash = 1
                    }
                }
                // #844: a wipeout is a scene, not a pause — the whole field sees
                // it: a wide snow blast and the board torn off, tumbling away.
                if (e.type === 'crash') {
                    const rr = g.riders[e.who] || g.riders[0]
                    const rp = slopePos(g.course, rr.s, rr.x)
                    const nb = 14 + Math.round(Math.min(10, rr.v))
                    for (let k = 0; k < nb; k++) {
                        const fan = (Math.random() - 0.5) * 2.6
                        const up = 2.2 + Math.random() * 3.6
                        putSpray(
                            rp.x + Math.cos(rp.th) * fan, rp.y + 0.18, rp.z - Math.sin(rp.th) * fan,
                            Math.cos(rp.th) * fan * 2.6 + (Math.random() - 0.5) * 3,
                            up,
                            -Math.sin(rp.th) * fan * 2.6 + (Math.random() - 0.5) * 2.5,
                        )
                    }
                    spawnDebris(rr)
                }
                // #7825: the field sees a rival's wipeout too — a faint swell of
                // sympathy, gated by how close that rider fell to the stands.
                if (e.type === 'crash' && !mine) crowdRoar(e.who, 0.5, 0.024)
                // #791 line-bobble: a rival clipping a line it should have dodged
                // throws a rock-dust burst and a low thunk — the field is messy now,
                // not a procession. The player never bobbles, so this reads CPU-only.
                if (e.type === 'bobble') {
                    const rr = g.riders[e.who] || g.riders[0]
                    const rp = slopePos(g.course, rr.s, rr.x)
                    const nb = 6
                    for (let k = 0; k < nb; k++) {
                        const fan = (Math.random() - 0.5) * 1.6
                        putSpray(
                            rp.x + Math.cos(rp.th) * fan, rp.y + 0.14, rp.z - Math.sin(rp.th) * fan,
                            Math.cos(rp.th) * fan * 2.4 + (Math.random() - 0.5) * 2,
                            1.6 + Math.random() * 1.8,
                            Math.sin(rp.th) * fan * 2.4 + (Math.random() - 0.5) * 2,
                        )
                    }
                    audioController.playFilteredNoise(0.22, 0.07, 220)
                }
                // #8455: boards bump — the pack is physical now. A spray burst at
                // the contact point and a low thunk; the shove itself rides in the
                // sim (contactPass), this is only the read.
                if (e.type === 'contact') {
                    const rp = slopePos(g.course, e.s, e.x)
                    for (let k = 0; k < 5; k++) {
                        const fan = (Math.random() - 0.5) * 1.2
                        putSpray(
                            rp.x + Math.cos(rp.th) * fan, rp.y + 0.12, rp.z - Math.sin(rp.th) * fan,
                            Math.cos(rp.th) * fan * 2 + (Math.random() - 0.5) * 1.6,
                            1.2 + Math.random() * 1.4,
                            Math.sin(rp.th) * fan * 2 + (Math.random() - 0.5) * 1.6,
                        )
                    }
                    audioController.playFilteredNoise(0.16, 0.09, 180)
                }
                // scout round 23 (#10689): the swing lands — a dry thud under
                // the victim's crash blast, a spray burst at the contact point,
                // a kick of the camera, and the pop names what just happened:
                // the read that teaches the verb (you swung, they are down).
                // The victim's own tumble, spray and debris ride the crash
                // event crash() pushes — this is only the attacker's read.
                if (e.type === 'punch') {
                    const rp = slopePos(g.course, e.s, e.x)
                    for (let k = 0; k < 8; k++) {
                        const fan = (Math.random() - 0.5) * 1.8
                        putSpray(
                            rp.x + Math.cos(rp.th) * fan, rp.y + 0.15, rp.z - Math.sin(rp.th) * fan,
                            Math.cos(rp.th) * fan * 2.2 + (Math.random() - 0.5) * 2.4,
                            1.8 + Math.random() * 2.2,
                            -Math.sin(rp.th) * fan * 2.2 + (Math.random() - 0.5) * 2,
                        )
                    }
                    audioController.playFilteredNoise(0.3, 0.12, 150)
                    audioController.playTone(95, 0.12, 'square', 0.07)
                    if (seat0) {
                        shake = Math.max(shake, 0.35)
                        const victim = g.riders[e.at]
                        setPop(`PUNCH · ${victim ? victim.name : 'RIVAL'} DOWN`, 90)
                    }
                }
                if (e.type === 'up' && mine) audioController.playTone(330, 0.08, 'square', 0.05)
                if (e.type === 'boost' && mine) audioController.playSweep(80, 190, 0.22, 'sawtooth', 0.09)
                if (e.type === 'grind' && mine) audioController.playTone(1100, 0.08, 'square', 0.05)
                if (e.type === 'grindstart' && mine) audioController.playSweep(900, 1500, 0.15, 'square', 0.05)
                if (e.type === 'rockbounce' && mine) audioController.playSweep(180, 520, 0.16, 'square', 0.1)
                if (e.type === 'rockbounce' && seat0) setPop(`${e.name || 'ROCK BOUNCE'} +${e.pts}`, 110)
                // #3901 manuals: a soft tail-thump as the nose lifts, a dry hiss
                // off the snow when the hold hands off clean; the pop names the pay.
                if (e.type === 'manualstart' && mine) audioController.playTone(196, 0.07, 'triangle', 0.07)
                if (e.type === 'manual' && mine) {
                    audioController.playSweep(300, 150, 0.14, 'triangle', 0.07)
                    if (seat0 && e.pts > 0) setPop(`MANUAL ${e.secs.toFixed(1)}s +${e.pts}`, 110)
                }
                if (e.type === 'finish' && mine) {
                    // #9022: the roar rides the finisher's own spot on the hill.
                    const at = e.who ?? 0
                    if (e.place === 1) { audioController.playFanfare(); crowdRoar(at, 1.5, 0.1); crowdRoar(at, 1.8, 0.08, 0.45) }
                    else {
                        // #7846 round-5: the finish-line stinger — the bed ducks
                        // under a rising three-note figure so even a non-win
                        // finish lands as an event (the win keeps the fanfare,
                        // which stops the bed outright).
                        audioController.duckMusic(0.25, 1.0)
                        audioController.playTone(392, 0.14, 'square', 0.07)
                        audioController.playTone(494, 0.14, 'square', 0.07, 0.1)
                        audioController.playTone(587, 0.24, 'square', 0.08, 0.2)
                        crowdRoar(at, 1.2, 0.07)
                    }
                }
                if (e.type === 'win') { audioController.playFanfare(); crowdRoar(0, 2.2, 0.1) }
                if (e.type === 'lose' || e.type === 'time') audioController.playDeath()
                if (e.type === 'land' && mine && pipeAirSeen && e.pts > 0) {
                    // #7846: the pipe air lands — two coping pings over the
                    // trick figure and the pop names the air the sim just paid
                    // +250 for. The trick name stays in the line so a 540 off
                    // the pipe still reads as a 540.
                    pipeAirSeen = false
                    audioController.playTone(1240, 0.09, 'square', 0.05)
                    audioController.playTone(1660, 0.12, 'square', 0.04, 0.07)
                    crowdRoar(e.who, 0.5, 0.028)
                    if (seat0) setPop(`PIPE AIR · ${e.name} +${e.pts}`, 130)
                }
                else if (e.type === 'land' && mine && e.pts > 0) {
                    // #8544: the banked multiplier rides the pay callout —
                    // "METHOD 540 +2400 ×3" in the tier's gold, so the payout
                    // reads as one number and the crystal reads as why.
                    const col = e.crystal > 1 ? (CRYSTAL_TIERS[e.crystal] || CRYSTAL_TIERS[2]).css : ''
                    if (seat0) setPop(`${e.name} +${e.pts}${e.crystal > 1 ? ` ×${e.crystal}` : ''}`, e.pts > 800 ? 150 : 120, col)
                }
                // #7294 scout round 8: the callout names the hazard — a tree
                // hit reads TREE!, a wall hit WALL!; BAIL! stays for what is
                // actually a bail (a half-finished trick).
                if (e.type === 'crash' && mine) { pipeAirSeen = false; if (seat0) setPop(crashCallout(e.what), e.what === 'gap' ? 110 : 90) }
                if (e.type === 'heat') { pipeAirSeen = false; audioController.playTone(520, 0.12, 'square', 0.08) }
            }
        }

        // ---- #845 ONLINE / #1039 SHARED LOBBY --------------------------------
        // ?net=host / ?net=join&room=CODE / ?relay=wss://host — parsed by the
        // shared lobby (src/utils/lobby.js) so joining feels identical to Blob
        // Battle and Gauntlet. One racer hosts, friends join by code (up to 4),
        // CPU riders fill the rest of the six-rider field, the host starts
        // everyone on one seed, and the others ride as live ghosts. No lockstep
        // (riders don't collide): everyone races the SAME three mountains
        // locally and exchanges per-heat finish times; the relay forwards each
        // racer's finish to all others so every box holds the same table and
        // runs the same pure reducer -> an identical friends' podium.
        const nq = new URLSearchParams(location.search)
        const netRole = lobbyRole(location.search)
        const relayUrl = relayFromQuery(location.search)
        const SEAT_NAMES = ['P1', 'P2', 'P3', 'P4']
        const net = {
            role: netRole, active: !!netRole, racing: false, phase: netRole ? 'idle' : 'off',
            code: '', slot: -1, cap: 4, seed: 0,
            seatToId: {}, remoteIds: [], cpuIds: [], seats: [],
            ghosts: {}, fin: {}, reportedHeat: -1, lastSend: 0,
            standings: null, standingsDone: false, joinHref: '',
        }
        const nameFor = (seat) => (seat === net.slot ? 'YOU' : SEAT_NAMES[seat] || ('P' + (seat + 1)))
        const pushNet = () => setNetUi(net.active ? {
            role: net.role, phase: net.phase, code: net.code, cap: net.cap, slot: net.slot,
            seats: seatModel(net.cap, net.seats.length ? net.seats : (net.role === 'host' ? [0] : [])),
            joinHref: net.joinHref,
            standings: net.standings, done: net.standingsDone, names: SEAT_NAMES.slice(0, net.cap),
        } : null)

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

        const syncSeats = () => {
            net.slot = room.yourSlot
            net.cap = room.cap || 4
            net.seats = (room.slots || []).slice()
            const ids = seatIds(room.yourSlot, room.slots, net.cap)
            net.seatToId = ids.seatToId
            net.remoteIds = ids.remoteSeats.map((s) => ids.seatToId[s])
            net.cpuIds = ids.cpuIds
            pruneGhosts(net.ghosts, net.remoteIds)
            for (const s of net.seats) if (!net.fin[s]) net.fin[s] = []
        }

        const recomputeStandings = () => {
            if (net.seats.length < 1) return
            const st = computeStandings(net.seats, net.fin, HEATS)
            net.standings = st.totals
            net.standingsDone = st.done
            if (st.done) setPodium({ podium: st.podium, totals: st.totals, names: net.seats.map(nameFor) })
            pushNet()
        }

        const netStartRace = (seed) => {
            net.seed = seed >>> 0
            net.racing = true
            net.phase = 'racing'
            net.fin = {}
            net.seats.forEach((s) => { net.fin[s] = [] })
            net.reportedHeat = -1
            net.ghosts = {}
            net.standingsDone = false
            g = makeGame('race', net.seed)
            shownHeat = 0
            setCourseVisuals()
            keys.clear()
            tiltReset()
            setResult(null)
            setPodium(null)
            setHeatEndUi(null)
            heatEndSigRef.current = ''
            setMode('play')
            pushNet()
            audioController.playSweep(220, 660, 0.3, 'square', 0.07)
        }

        const lobby = createLobby({
            slug: 'ssx', cap: 4, relay: relayUrl, makeTransport,
            shareRelay: !!nq.get('relay'),
            onState: (s) => { net.phase = s.phase; net.slot = s.slot; net.cap = s.cap; net.code = s.code || net.code; net.joinHref = s.joinHref; pushNet() },
            onRoster: () => { syncSeats(); pushNet() },
            onJoin: () => pushNet(),
            onLeave: () => audioController.playSweep(660, 200, 0.22, 'square', 0.05),
            onStart: (m) => netStartRace(m.seed | 0),
            on: {
                st: (m) => { const id = net.seatToId[m.s]; if (id != null) net.ghosts[id] = decodeState(m) },
                fin: (m) => {
                    if (m.s === net.slot) return
                    if (!net.fin[m.s]) net.fin[m.s] = []
                    net.fin[m.s][m.h | 0] = m.t
                    recomputeStandings()
                },
            },
        })
        const room = lobby.room

        const netHostStart = () => {
            if (net.role !== 'host' || net.racing) return
            lobby.start({ seed: (Math.random() * 2147483647) >>> 0 })
        }

        if (net.active) {
            if (net.role === 'host') lobby.open()
            else lobby.join(nq.get('room'))
            pushNet()
        }

        // broadcast our hero pose a few times a second; park nothing, just report.
        const onlineTick = () => {
            const p = g.riders[0]
            if (net.racing && g.phase === 'run' && g.tick % 2 === 0) room.send('st', encodeState(p, g.heat))
            for (const id of net.remoteIds) { const gs = net.ghosts[id]; if (gs && gs.heat === g.heat) applyGhost(g.riders[id], gs) }
            if (net.racing && p.finished && net.reportedHeat !== g.heat) {
                net.reportedHeat = g.heat
                const t = g.heatT / 60
                if (!net.fin[net.slot]) net.fin[net.slot] = []
                net.fin[net.slot][g.heat] = t
                room.send('fin', { h: g.heat, t })
                recomputeStandings()
            }
        }

        const doSim = () => {
            // #9288: the callout strip's hold is sim ticks — it ticks with the
            // world here, not with the frame, so a 90-tick BAIL! is 90 ticks
            // at any frame pacing. The old per-frame count let a slow box
            // stretch one pop across the warmup→race handoff.
            if (popT > 0) popT--
            const p = g.riders[0]
            let inp
            if (screenRef.current === 'attract') inp = decide(g, p, true)
            else if (watchingRef.current && (padState.engaged || dragId !== null)) {
                // #1624 takeover: a stick push or a canvas drag — the rider is yours
                watchingRef.current = false
                setWatching(false)
                playWatchStop() // #1638: the handoff blip for touch takeover too
                inp = decide(g, p)
            }
            else if (watchingRef.current) inp = decide(g, p) // #1624 the cold witness line, live
            else inp = {
                // #791: a canvas drag IS the analog stick — horizontal offset from
                // where the finger went down sets steer depth; keyboard/pad ±1 falls
                // back through the sim's pressure ramp. #828: a physical stick
                // (padState) rides the same analog line as the drag. #894: the pad's
                // physical stick outranks both — x depth, y tilt for tuck/scrub and
                // the flip direction (forward commits the FRONT flip, sim ledger −).
                steer: tiltActive ? tiltX : dragSteer !== null ? dragSteer : padState.engaged ? padState.x : (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0),
                jump: keys.has('Space'),
                boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
                grab: keys.has('KeyX'),
                // #9829 item 1: the chip's taps ride as a count since the last
                // tick — the sim's AIR branch toggles the latch once per tap,
                // spent (a sub-frame double tap toggles twice, never merges).
                grabTap: takeGrabTap(),
                // scout round 23 (#10689): the swing — seat 1's hand. Scout
                // round 24 (#10774): seat 2's hand rides the same tap-count
                // law on R, in inp2 below; the logged follow-up has shipped.
                punchTap: takePunchTap(),
                // scout round 41 (#13226): the switch tap — one stance flip per
                // tap, spent here the way the swing's is spent in the sim.
                backTap: takeBackTap(),
                invert: keys.has('KeyV'),
                flip: keys.has('KeyZ') ? (tiltActive ? flipDirFromTilt(tiltY) || 1 : 1) : keys.has('KeyC') ? 2 : 0,
                tuck: keys.has('ArrowUp') || (tiltActive && bodyFromTilt(tiltY).tuck),
                scrub: keys.has('ArrowDown') || (tiltActive && bodyFromTilt(tiltY).scrub),
            }
            // #9022: couch 2P — P2 rides the LEFT keyboard half (W tuck, A/D
            // steer, S scrub, F jump, G boost, H grab, B invert, Q/E flips,
            // R punch — scout round 24), the same inp shape P1's right half
            // assembles. Solo passes nothing: step's inp2 default is untouched
            // and the CPU loop still owns riders 1..5.
            const inp2 = g.twoP ? {
                steer: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0),
                jump: keys.has('KeyF'),
                boost: keys.has('KeyG'),
                grab: keys.has('KeyH'),
                punchTap: takePunchTap2(),
                invert: keys.has('KeyB'),
                flip: keys.has('KeyQ') ? 1 : keys.has('KeyE') ? 2 : 0,
                tuck: keys.has('KeyW'),
                scrub: keys.has('KeyS'),
            } : undefined
            step(g, inp, inp2)
            // #11860 round 35 backstop: attract-only pack pacing. The pace
            // caps (0.95..0.83) stretch the field tens of metres over a reel
            // and a stretched tail reads as a bead-string from any camera —
            // round 34 bullet 2's pile-up. The top clamp makes follower
            // boosts impossible, so velocity shave on the LEADER is the only
            // lever: consecutive s-gaps past GMAX shave the leader
            // proportionally, gaps under GMIN shave the trailing rider so it
            // hovers instead of tail-gating. Tumbling riders are skipped (the
            // sim already owns their velocity). The gate is sealed on the
            // attract screen — race and couch frames never see this pass.
            if (screenRef.current === 'attract') {
                const GMAX = 30, GMIN = 6
                const pack = g.riders.filter((r) => r.tumble <= 0).sort((a, b) => b.s - a.s)
                for (let i = 0; i + 1 < pack.length; i++) {
                    const a = pack[i], b = pack[i + 1]
                    const gap = a.s - b.s
                    if (gap > GMAX) a.v *= 1 - 0.002 * (gap - GMAX)
                    else if (gap < GMIN) b.v *= 1 - 0.002 * (GMIN - gap)
                }
            }
            sfx(g.events.splice(0))
            if (net.active) onlineTick()
            if (g.heat !== shownHeat) { shownHeat = g.heat; setCourseVisuals(); wasChute = false }
            // #9829 item 1: the GRAB chip's light follows the SIM latch — a
            // tapped chip stays lit through the air, and a second tap or the
            // landing puts it out, so the pad shows the state the rider is in.
            // FLIP/INV keep their finger-down light (pressTrick owns those).
            const latchNow = !!(g.riders[0] && g.riders[0].grab)
            if (latchNow !== grabLatchShown) {
                grabLatchShown = latchNow
                setTrickHeld((prev) => { const s = new Set(prev); if (latchNow) s.add('KeyX'); else s.delete('KeyX'); return s })
            }
            // #8002 item 5: the WARMUP COMPLETE card rides the warmEnd beat —
            // the sheet is the practice run's own (tricks, bails, score).
            if (screenRef.current === 'play' && g.mode === 'warmup' && g.phase === 'warmEnd' && !warmUiRef.current) {
                warmUiRef.current = true
                setWarmUi({ tricks: g.riders[0].tricksLanded, crashes: g.riders[0].crashes, score: g.riders[0].score })
            }
            // #7588: the heat-end interlude — the field rides out while the
            // standings breathe. Show the player where their finish counts
            // until the next heat loads (online keeps its FRIENDS panel).
            if (screenRef.current === 'play' && !net.racing) {
                if (g.phase === 'heatEnd' && !g.end) {
                    const sig = g.standings.join(',')
                    if (sig !== heatEndSigRef.current) {
                        heatEndSigRef.current = sig
                        // #8647: the book only lands at the line or at the
                        // window close, so the raw table showed five zeros for
                        // the ride-out's first ~4 seconds. Project the
                        // unfinished into the places after the finishers by
                        // distance — the same order classifyField books at 241
                        // — so the table reads as a race from the first tick
                        // and the numbers lock to the real book when the
                        // window closes. Classified riders already hold their
                        // booked points (the sig re-render at 241 would
                        // otherwise double-count them), so they read raw.
                        // Display-only; the book is untouched.
                        const finishers = g.riders.filter((r) => r.finished).length
                        const dnf = g.riders
                            .filter((r) => !r.finished && !r.classified)
                            .sort((a, b) => b.s - a.s || a.id - b.id)
                        setHeatEndUi({
                            heat: g.heat, place: g.lastHeatPlace,
                            // #11423: the cut the sim signed at the line —
                            // the interlude names it while the standings
                            // breathe, so the sheet never lands cold.
                            cut: g.cut ? { heat: g.cut.heat, place: g.cut.place } : null,
                            // #8650: the ride clock the player just banked —
                            // the interlude names the time, not just the place.
                            t: g.riders[0].finishT,
                            rows: g.riders
                                .map((r) => {
                                    const i = dnf.indexOf(r)
                                    const pts = i < 0
                                        ? g.standings[r.id]
                                        : g.standings[r.id] + PLACE_PTS[Math.min(5, finishers + i)]
                                    return { name: r.name, pts, you: r.isP, color: r.color }
                                })
                                .sort((a, b) => b.pts - a.pts),
                        })
                    }
                } else if (heatEndSigRef.current !== '') {
                    heatEndSigRef.current = ''
                    setHeatEndUi(null)
                }
            }
            // #8002 item 5: the warmup's end is not a result screen — it
            // chains the session's first race off the practice line. The
            // WARMUP COMPLETE card just rode the beat; startPlay resets g to
            // the race, so the result block below reads the fresh g.end
            // (null) and stays out of the way.
            if (g.end === 'warm' && g.mode === 'warmup' && screenRef.current === 'play') {
                warmupDoneRef.current = true
                // #9170: the watched route is ONE ride — the warmup chain is this
                // session's hand-off, so the prover stays seated across it (the
                // startPlay reset owns sessions, not this beat).
                const w = watchingRef.current
                startPlay('race')
                if (w) { watchingRef.current = true; setWatching(true) }
            }
            if (g.end && screenRef.current === 'play') {
                // #7989: the summary line reads tournament totals — loadHeat
                // resets the per-heat counters, so tricks and bails come from
                // the sim's accumulated books and the best place from the
                // per-heat places (the EACH HEAT row's source).
                // #7990: freeride rides alone — no standings table, no EACH
                // HEAT row; the sheet is tricks, bails and the run's own score.
                const solo = net.racing || g.mode === 'showoff' || g.mode === 'freeride'
                const heatsRow = solo ? null : (g.heatPlaces || []).filter(Boolean)
                // #8002 item 4 stage 2 — the earned-rider law reads the run's
                // book: the tournament's own place (g.place — the final
                // standings' rank, not the best-heat place the sheet shows),
                // a cleared house, and ( #9024) the house's banked score for
                // the silver/gold medal-tier gates. Warmup and freeride bank
                // nothing, so they open no gate; the grants persist and the
                // sheet names them.
                const fresh = qualifies({ mode: g.mode, end: g.end, place: g.place, score: p.score })
                    .filter((i) => !unlockedRef.current.includes(i))
                if (fresh.length) {
                    const next = [...unlockedRef.current, ...fresh]
                    unlockedRef.current = next
                    setUnlocked(next)
                    saveUnlocks(next)
                    audioController.playSweep(392, 784, 0.3, 'square', 0.06)
                }
                // #9023: the venue law books beside the rider ladder — a
                // cleared house opens PIPE DREAM, a banked freeride opens
                // UNTRACKED. Pure law (progress.js qualifiesVenues), the owned
                // set filtered so a repeat ride earns nothing twice, and the
                // sheet names what opened like the earned-rider banner.
                const freshVenues = qualifiesVenues({ mode: g.mode, end: g.end })
                    .filter((id) => !venuesRef.current.includes(id))
                if (freshVenues.length) {
                    const nextV = [...venuesRef.current, ...freshVenues]
                    venuesRef.current = nextV
                    setVenues(nextV)
                    saveVenues(nextV)
                    audioController.playSweep(392, 784, 0.3, 'square', 0.06)
                }
                // #7294 scout: the freeride memory book — the practice ride's
                // best is the one number a practice ride should keep. The law
                // is pure (progress.js beatBest); a beat is named on the sheet.
                let rideBest = null
                let rideNewBest = false
                if (g.mode === 'freeride') {
                    const prevBest = loadFreerideBest()
                    rideBest = beatBest(prevBest, { score: p.score, tricks: p.tricksLanded, t: p.finishT })
                    rideNewBest = !!rideBest && rideBest !== prevBest
                    if (rideNewBest) saveFreerideBest(rideBest)
                }
                // #9002 scout: the career's reward loop — the run's medal and
                // XP bank once, the way the original's World Circuit paid per
                // set. Warmup and freeride bank nothing (medalFor/xpFor read
                // null/0 for them, so nothing writes).
                const medal = medalFor({ mode: g.mode, end: g.end, place: g.place, score: p.score })
                const xp = xpFor({ mode: g.mode, end: g.end, place: g.place, score: p.score })
                let careerNext = null
                let rankUp = false
                if (medal || xp > 0) {
                    // #9283 item 2: the ceremony needs the book BEFORE the pay —
                    // the rank walk is the pair of ranks this bank straddles.
                    const careerPrev = loadCareer()
                    careerNext = bankCareer(careerPrev, { medal, xp })
                    saveCareer(careerNext)
                    setCareer(careerNext)
                    rankUp = rankFor(careerPrev.xp) !== rankFor(careerNext.xp)
                }
                setResult({
                    mode: g.mode,
                    // #9034 fix #2 — the ceremony wears the hero seat's likeness:
                    // seat 1's rig id is the roster seat the run was ridden on.
                    riderSeat: g.riders[0]?.id ?? 0,
                    end: g.end, why: g.why, tricks: g.totTricks, crashes: g.totCrashes,
                    place: heatsRow && heatsRow.length ? Math.min(...heatsRow) : p.place,
                    score: p.score, online: net.racing,
                    earned: fresh.map((i) => ROSTER[i].name),
                    // #9023: the venue book — what this ride opened, and the
                    // venue the ride itself wore (null on a rotation ride).
                    earnedVenues: freshVenues.map((id) => venueById(id).name),
                    venue: g.venue ? venueById(g.venue).name : null,
                    // #7294 scout: the ride clock and the mountain's best —
                    // the practice sheet's own memory (freeride only).
                    rideT: p.finishT, best: rideBest, newBest: rideNewBest,
                    // #7588: the tournament table rule 6 promises — final
                    // standings plus each heat's place, offline only (online
                    // keeps the FRIENDS podium; showoff never scores).
                    standings: solo ? null
                        : g.riders.map((r) => ({ name: r.name, pts: g.standings[r.id], you: r.isP, color: r.color }))
                            .sort((a, b) => b.pts - a.pts),
                    heats: heatsRow,
                    // #8650: dense per-heat books (null = a heat the player
                    // never crossed) so the sheet can render a dash per DNF.
                    heatTimes: Array.from({ length: HEATS }, (_, i) => g.heatTimes?.[i] ?? null),
                    // #9002 scout: the career's pay — medal, XP and the book
                    // the run grew (null for a ride that banks nothing).
                    medal, xp, career: careerNext,
                    // #9283 item 2: the run walked a rank mark — the sheet's
                    // ceremony swells after the sting (the audio effect reads
                    // this; undefined on fabricated sheets = no swell).
                    rankUp,
                    // #9022: couch 2P — seat 2's own book rides the sheet.
                    // Race books a place (final + per heat), freeride books
                    // tricks/bails by seat, showoff books the seat's score.
                    twoP: g.twoP, tricks2: g.totTricks2, crashes2: g.totCrashes2,
                    place2: g.place2, end2: g.end2, heats2: g.heatPlaces2 || [],
                    score2: g.riders[1]?.score ?? 0,
                })
                overAt = performance.now()
                setMode('over')
            }
            // #7294 scout: the attract reset must rebuild the visuals with it —
            // a freeride book has ONE rig and makeGame('race') wants six, so
            // without the rebuild every frame throws on the missing rigs (the
            // toAttract test hook already does exactly this dance).
            if (g.end && screenRef.current === 'attract') {
                g = seatLattice(makeGame('race'))
                shownHeat = 0
                poseOverride = null
                setCourseVisuals()
            }
        }

        let overAt = 0

        const placeRider = (rig, r) => {
            const p = slopePos(g.course, r.s, r.x)
            rig.position.set(p.x, r.air ? r.y : terrainY(g.course, r.s, r.x), p.z)
            // scout round 41 (#13226): switch stance turns the rig a half turn —
            // the rider faces uphill and the board rides tail-first, so the hill
            // reads backwards at a glance and the inverted carve feels earned.
            rig.userData.yaw.rotation.y = p.th - Math.PI / 2 + (r.spin * Math.PI) / 180 + (r.back ? Math.PI : 0)
            poseRider(rig, r, g.tick, poseOverride)
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            fpsEMA = fpsEMA * 0.92 + (1000 / Math.max(1, ts - last || 16)) * 0.08
            last = ts
            if (!pausedRef.current) {
                acc += ft
                let guard = 0
                while (acc >= 1000 / 60 && guard < 12) { doSim(); acc -= 1000 / 60; guard++ }
                if (guard >= 12) acc = 0
            }
            const p = g.riders[0]
            const pp = slopePos(g.course, p.s, p.x)
            const fwdX = Math.sin(pp.th), fwdZ = Math.cos(pp.th)
            // #780: the countdown is a SUMMIT VISTA, not a chase-cam tunnel —
            // park high and far with a slow drift, the valley falling away
            // below the gate; at GO the chase goal takes over and the lerp
            // swoops you down into the run.
            const counting = g.phase === 'count'
            let goal
            let craneLook = null // #11860: set by the attract crane branch, read by lookAt below
            if (counting) {
                const V = START_VISTA
                const pan = Math.sin(g.tick * 0.008) * V.drift
                goal = new THREE.Vector3(
                    pp.x - Math.sin(pp.th + pan) * V.back,
                    pp.y + V.up,
                    pp.z - Math.cos(pp.th + pan) * V.back,
                )
            } else if (screenRef.current === 'attract') {
                // #11860 round 35: the shop window rides a SIDE CRANE, not the
                // race chase. The chase sits ON the fall-line axis, so the
                // whole field stacks into one column of beads up the view
                // direction — round 34 bullet 2 measured five CPU rigs inside
                // one 0.22-NDC window mid-reel, a pile-up, not a race. And on
                // a 3.5 m ribbon no sim-side placement can un-stack it: five
                // riders inside a 60 m frustum always fit one small NDC box.
                // The crane hangs off the lateral axis and looks down at ~40°,
                // so the depth ladder spreads ACROSS the frame and the field
                // reads as a field; a short chase cut every 8 s keeps the
                // rider's own line in the cut. Race and couch frames are
                // byte-identical: this branch is attract-only.
                const cut = g.tick % 480 < 60
                if (cut) {
                    const back = 9.5, up = 4.1 + p.v * 0.028
                    goal = new THREE.Vector3(pp.x - fwdX * back, (p.air ? p.y : pp.y) + up, pp.z - fwdZ * back)
                } else {
                    const latX = Math.cos(pp.th), latZ = -Math.sin(pp.th)
                    // follow the PACK, not the witness: the pace caps stretch
                    // the field tens of metres behind the witness over a reel,
                    // and a crane parked on the witness sees that tail as a
                    // bead-string 100 m out — one NDC box again.
                    let midS = 0
                    for (const r of g.riders) midS += r.s
                    midS /= g.riders.length
                    const mp = slopePos(g.course, midS, 0)
                    goal = new THREE.Vector3(mp.x + latX * 19, mp.y + 15, mp.z + latZ * 19)
                    craneLook = new THREE.Vector3(mp.x, mp.y + 1, mp.z)
                }
            } else {
                const back = 9.5, up = 4.1 + p.v * 0.028
                goal = new THREE.Vector3(pp.x - fwdX * back, (p.air ? p.y : pp.y) + up, pp.z - fwdZ * back)
            }
            if (shake > 0 && !counting) {
                goal.x += Math.sin(g.tick * 3.7) * shake
                goal.y += Math.cos(g.tick * 4.9) * shake
            }
            shake = Math.max(0, shake - 0.03)
            camPos.lerp(goal, camFresh ? 1 : counting ? 0.06 : 0.18)
            camFresh = false
            camera.position.copy(camPos)
            if (counting) camera.lookAt(pp.x + fwdX * START_VISTA.look, pp.y - START_VISTA.drop, pp.z + fwdZ * START_VISTA.look)
            else if (craneLook) camera.lookAt(craneLook.x, craneLook.y, craneLook.z)
            else camera.lookAt(pp.x + fwdX * 16, (p.air ? p.y : pp.y) + 1.2, pp.z + fwdZ * 16)
            // #9022: seat 2's chase — the same goal law on rider 1's own line
            // (no shared shake: the wobble is P1's event to feel). Solo never
            // enters this branch, so the solo frame is byte-identical.
            if (g.twoP) {
                const q = g.riders[1]
                const qp = slopePos(g.course, q.s, q.x)
                const qfx = Math.sin(qp.th), qfz = Math.cos(qp.th)
                let qgoal
                if (counting) {
                    const V = START_VISTA
                    const pan = Math.sin(g.tick * 0.008) * V.drift
                    qgoal = new THREE.Vector3(qp.x - Math.sin(qp.th + pan) * V.back, qp.y + V.up, qp.z - Math.cos(qp.th + pan) * V.back)
                } else {
                    const back = 9.5, up = 4.1 + q.v * 0.028
                    qgoal = new THREE.Vector3(qp.x - qfx * back, (q.air ? q.y : qp.y) + up, qp.z - qfz * back)
                }
                camPos2.lerp(qgoal, camFresh2 ? 1 : counting ? 0.06 : 0.18)
                camFresh2 = false
                camera2.position.copy(camPos2)
                if (counting) camera2.lookAt(qp.x + qfx * START_VISTA.look, qp.y - START_VISTA.drop, qp.z + qfz * START_VISTA.look)
                else camera2.lookAt(qp.x + qfx * 16, (q.air ? q.y : qp.y) + 1.2, qp.z + qfz * 16)
                const fov2 = counting ? START_VISTA.fov : 66 + Math.min(16, Math.max(0, (q.v - 12) * 0.55)) + (q.boost ? 8 : 0)
                if (Math.abs(camera2.fov - fov2) > 0.05) { camera2.fov += (fov2 - camera2.fov) * 0.12; camera2.updateProjectionMatrix() }
            }
            if (skyObj) {
                // #9022: the sky dome centers on the midpoint of both chases so
                // neither half of the split sees the dome's edge.
                const sx = g.twoP ? (camPos.x + camPos2.x) / 2 : camPos.x
                const sy = g.twoP ? (camPos.y + camPos2.y) / 2 : camPos.y
                const sz = g.twoP ? (camPos.z + camPos2.z) / 2 : camPos.z
                skyObj.position.set(sx, sy - 60, sz)
                const sunMesh = skyObj.userData.sun
                if (sunMesh) {
                    const sd = SUN[skyObj.userData.theme] || SUN.day
                    const az = pp.th + sd.az, rad = Math.cos(sd.el) * 680
                    sunMesh.position.set(Math.sin(az) * rad, Math.sin(sd.el) * 680, Math.cos(az) * rad)
                    sunMesh.lookAt(sx, sy, sz)
                }
            }
            if (sparkles) sparkles.forEach((sp, i) => {
                const P = SPARKLE_PULSE[i] || SPARKLE_PULSE[0]
                sp.material.opacity = P.base + P.amp * Math.sin(g.tick * P.rate + P.phase) + P.slow * Math.sin(g.tick * P.slowRate + P.phase * 1.7)
            })
            const fov = counting ? START_VISTA.fov : 66 + Math.min(16, Math.max(0, (p.v - 12) * 0.55)) + (p.boost ? 8 : 0)
            if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * 0.12; camera.updateProjectionMatrix() }

            g.riders.forEach((r, i) => placeRider(riders[i], r))
            // #9211: on select a rig inside NEAR_RIDE_M of the camera is
            // hidden for the frame, so no hood paints across the roster
            // (decoration yields to function — the #7040 footer law).
            // #9283 item 3: on play the same render-only hide extends to CPU
            // rigs (index > 0) whose feet project below the bottom frame edge —
            // the late-run half-clip the round-4 scout caught. The player's own
            // rig is never hidden; render-only, the sim hears zero bytes.
            // #9321 (scout round 5): select wears the same edge law — a demo
            // rig between NEAR_RIDE_M and the frame edge whose feet project
            // below the bottom edge paints a half-cut hood in a corner (probe-
            // caught at y=-1.07 d=13.87 and y=-1.13 d=8.72, tick 192). The
            // select screen's function is the roster, so decoration yields to
            // the frame law there too: menuHide hides near rigs AND edge-clipped
            // ones. Mid-ground riders whose feet stay in frame are untouched —
            // the through-the-glass read stands. Render-only, sim + stateHash
            // hear zero bytes.
            // Solo only: twoP scissor-renders this one scene with two cameras
            // (#9022) and a single visible flag cannot be per-camera — seat 2
            // must keep its own frame intact. The hide runs after placeRider
            // and refreshes the camera inverse, so it reads the positions this
            // frame actually renders: no frame of lag at the crossing instant,
            // and probe's screenList predicts the hide exactly.
            const menuHide = screenRef.current === 'select'
            const playHide = screenRef.current === 'play' && !g.twoP
            camera.updateMatrixWorld()
            camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
            riders.forEach((m, i) => {
                m.visible = !(menuHide && (nearRide(m) || edgeClip(m, camera))) && !(playHide && i > 0 && edgeClip(m, camera))
            })
            // #986: the shadow box rides with the leader each frame — one tight
            // ortho pass around the pack instead of the old faded blob, so the
            // contact darkening under the board is cast geometry, not a decal.
            sun.target.position.set(pp.x, pp.y, pp.z)
            sun.target.updateMatrixWorld()
            sun.position.set(pp.x - 80, pp.y + 160, pp.z + 60)

            // #7846: the trail samples here — airborne AND actively turning,
            // flipping or grabbing writes one ribbon point behind the board per
            // sim tick; stop tricking and the ribbon ages out in ~1.8 s.
            // scout-18: one pass per PLAYER seat (see trailFor above) — seat 2
            // writes its own ribbon from its own state against its own cam.
            g.riders.forEach((r, i) => {
                if (!r.isP) return
                const st = trailFor(i)
                // a new game restarts g.tick at 0 — stale points from the last
                // heat would otherwise never age out (tick - t goes negative)
                if (st.epoch !== g) { st.epoch = g; st.pts.length = 0; st.head = null; st.fade = 0 }
                const rp = slopePos(g.course, r.s, r.x)
                const dSpin = Math.abs(r.spin - st.prevSpin)
                const dFlip = Math.abs(r.flip - st.prevFlip)
                const dInv = Math.abs(r.invert - st.prevInvert)
                st.prevSpin = r.spin; st.prevFlip = r.flip; st.prevInvert = r.invert
                const tricking = r.air && (dSpin > 0.4 || dFlip > 0.4 || dInv > 0.4 || r.grab > 0)
                if (tricking) {
                    // one point per sim tick, interpolated between the last
                    // sample and the board: at 60 fps that is one push per
                    // frame, but a software-rendered box running 10 fps would
                    // otherwise draw a stub instead of the full flight line.
                    const hx = rp.x, hy = (r.air ? r.y : rp.y) - 0.22, hz = rp.z
                    const lt = st.head && g.tick - st.head.t <= 3 ? st.head : null
                    const elapsed = lt ? Math.max(1, g.tick - lt.t) : 1
                    const c = r.over ? 4 : Math.min(3, r.chain)
                    for (let j = 1; j <= elapsed; j++) {
                        const f = j / elapsed
                        st.pts.push({
                            x: lt ? lt.x + (hx - lt.x) * f : hx,
                            y: lt ? lt.y + (hy - lt.y) * f : hy,
                            z: lt ? lt.z + (hz - lt.z) * f : hz,
                            t: lt ? lt.t + j : g.tick, c,
                        })
                    }
                    st.head = { x: hx, y: hy, z: hz, t: g.tick }
                    st.fade = 1
                    if (st.pts.length > TRAIL_MAX) st.pts.shift()
                } else {
                    st.head = null
                    if (st.fade > 0) st.fade = Math.max(0, st.fade - 0.045)
                }
                while (st.pts.length && g.tick - st.pts[0].t > TRAIL_LIFE) st.pts.shift()
                const n = st.pts.length
                if (n >= 2 && st.fade > 0.02) {
                    // the seat's own chase cam gives the ribbon its width basis
                    // and the behind-the-lens cull. The chase cam sits ~7 units
                    // behind the board at launch (measured on the seed-7 crest
                    // capture, #7846), not the ~20 a full-pull chase implies, so
                    // the ribbon's head sat inside a wide depth ramp and the
                    // fresh trick line faded to ~10% alpha — invisible over
                    // snow. cull only what is at or behind the lens (closer
                    // quads explode into foreground smears) and ramp the rest
                    // in over a short window with a floor, so the ribbon reads
                    // at the board and still emerges from the camera plane
                    // instead of popping. scout-18: on top of that, EVERY live
                    // camera gets the proximity cull — a quad inside
                    // TRAIL_SAFE_M of any lens projects as a foreground sheet
                    // in that lens's viewport, wherever the ribbon's owner is.
                    const own = i === 1 && g.twoP ? camera2 : camera
                    own.updateMatrixWorld()
                    const e = own.matrixWorld.elements
                    const rx = e[0], ry = e[1], rz = e[2]
                    const fx = -e[8], fy = -e[9], fz = -e[10]
                    const cx = e[12], cy = e[13], cz = e[14]
                    const cams = g.twoP ? [camera, camera2] : [camera]
                    const safe2 = TRAIL_SAFE_M * TRAIL_SAFE_M
                    const near = new Uint8Array(n)   // 1 = inside a lens, 2 = bridges one
                    for (let q = 0; q < n; q++) {
                        const pt = st.pts[q]
                        for (const c of cams) {
                            const dx = pt.x - c.position.x, dy = pt.y - c.position.y, dz = pt.z - c.position.z
                            if (dx * dx + dy * dy + dz * dz < safe2) { near[q] = 1; break }
                        }
                    }
                    for (let q = 0; q < n; q++) if (near[q] === 1 && q + 1 < n) near[q + 1] = 2
                    for (let q = n - 1; q >= 0; q--) if (near[q] === 1 && q - 1 >= 0) near[q - 1] = 2
                    let i0 = 0
                    while (i0 < n - 1 &&
                        (st.pts[i0].x - cx) * fx + (st.pts[i0].y - cy) * fy + (st.pts[i0].z - cz) * fz < 2.5) i0++
                    const span = n - 1 - i0
                    for (let i = i0; i < n; i++) {
                        const pt = st.pts[i]
                        const k = span ? (i - i0) / span : 1   // 0 tail → 1 head
                        const w = 0.14 + 0.5 * k
                        const vz = (pt.x - cx) * fx + (pt.y - cy) * fy + (pt.z - cz) * fz
                        const vis = Math.min(1, Math.max(0, (vz - 2.5) / 8))
                        // a lens-close point draws nothing, and so does its
                        // neighbour — the neighbour's quad would otherwise
                        // bridge the cull straight across the lens.
                        const al = near[i] ? 0 : (0.35 + 0.65 * k) * Math.max(0, 1 - (g.tick - pt.t) / TRAIL_LIFE) * st.fade * (0.3 + 0.7 * vis * vis)
                        const tint = TRAIL_TINT[pt.c] || TRAIL_TINT[0]
                        const cr = ((tint >> 16) & 255) / 255, cg = ((tint >> 8) & 255) / 255, cb = (tint & 255) / 255
                        for (let v = 0; v < 2; v++) {
                            const o = (i * 2 + v) * 3, oc = (i * 2 + v) * 4
                            const s = v ? w : -w
                            st.pos[o] = pt.x + rx * s; st.pos[o + 1] = pt.y + ry * s; st.pos[o + 2] = pt.z + rz * s
                            st.col[oc] = cr; st.col[oc + 1] = cg; st.col[oc + 2] = cb; st.col[oc + 3] = al
                        }
                    }
                    st.geo.setDrawRange(0, span * 6)
                    st.geo.attributes.position.needsUpdate = true
                    st.geo.attributes.color.needsUpdate = true
                } else st.geo.setDrawRange(0, 0)
            })

            // snow spray: carving, landings, boost — powder density scales with speed
            // #791: the board's analog edge pressure drives spray and swish, not
            // the raw key state — a shallow press throws a whisper, full lock a plume.
            const steer = p.press
            if (!pausedRef.current) {
                // #1621: the board punches through the cloud sea in the drop —
                // once per heat, a one-shot mist burst and a low whoosh sell it.
                if (clouds && !cloudPunched && !counting) {
                    const by = p.air ? p.y : pp.y
                    if (by < clouds.userData.layerY) {
                        cloudPunched = true
                        for (let k = 0; k < 26; k++) {
                            const a = Math.random() * Math.PI * 2
                            putSpray(pp.x + Math.cos(a) * 3, pp.y + 1 + Math.random() * 2, pp.z + Math.sin(a) * 3,
                                Math.cos(a) * 2, 1.5 + Math.random() * 2, Math.sin(a) * 2, 1.5)
                        }
                        audioController.playNoise(0.5, 0.12)
                        audioController.playSweep(180, 60, 0.5, 'sine', 0.07)
                    }
                }
                if (!p.air && p.v > 8 && (Math.abs(steer) > 0.2 || screenRef.current === 'attract')) {
                    const n = 1 + Math.min(4, Math.floor((p.v - 8) / 5))
                    for (let k = 0; k < n; k++) {
                        const fan = (Math.random() - 0.5) * (0.4 + p.v * 0.06)
                        putSpray(
                            pp.x - fwdX * 0.8 + Math.cos(pp.th) * fan, pp.y + 0.15, pp.z - fwdZ * 0.8 - Math.sin(pp.th) * fan,
                            -fwdX * (1.5 + Math.random() * 2) - Math.cos(pp.th) * steer * 2,
                            1.5 + Math.random() * 1.5 + p.v * 0.05,
                            -fwdZ * (1.5 + Math.random() * 2) + Math.sin(pp.th) * steer * 2,
                        )
                    }
                }
                if (p.boost) {
                    for (let k = 0; k < 3; k++) {
                        const fan = (Math.random() - 0.5) * 0.8
                        putSpray(pp.x - fwdX * 1.2 + Math.cos(pp.th) * fan, pp.y + 0.2, pp.z - fwdZ * 1.2 - Math.sin(pp.th) * fan, -fwdX * (4 + Math.random() * 2.5), 0.6, -fwdZ * (4 + Math.random() * 2.5))
                    }
                }
                // #685: the CPU field cuts snow too — rivals kick powder when
                // they carve hard on the slope, so the field looks alive
                for (let ri = 1; ri < g.riders.length; ri++) {
                    const r = g.riders[ri]
                    const n = cpuSprayCount(r)
                    if (!n) continue
                    const rp = slopePos(g.course, r.s, r.x)
                    const rX = Math.sin(rp.th), rZ = Math.cos(rp.th)
                    for (let k = 0; k < n; k++) {
                        const fan = (Math.random() - 0.5) * (0.3 + r.v * 0.05)
                        putSpray(
                            rp.x - rX * 0.8 + Math.cos(rp.th) * fan, rp.y + 0.15, rp.z - rZ * 0.8 - Math.sin(rp.th) * fan,
                            -rX * (1.5 + Math.random() * 2) - Math.cos(rp.th) * r.steerSm * 1.6,
                            1.4 + Math.random() * 1.4 + r.v * 0.04,
                            -rZ * (1.5 + Math.random() * 2) + Math.sin(rp.th) * r.steerSm * 1.6,
                        )
                    }
                }
                const dt = ft / 1000
                for (let i = 0; i < spray.n; i++) {
                    if (sprayLife[i] <= 0) continue
                    sprayLife[i] -= dt * 1.6
                    spray.pos[i * 3] += sprayVel[i * 3] * dt
                    spray.pos[i * 3 + 1] += sprayVel[i * 3 + 1] * dt
                    spray.pos[i * 3 + 2] += sprayVel[i * 3 + 2] * dt
                    sprayVel[i * 3 + 1] -= 6 * dt
                    if (sprayLife[i] <= 0) { spray.pos[i * 3 + 1] = -9999; spray.alp[i] = 0 }
                    else {
                        // #8935: alpha over life — a ~90 ms fade-in so a flake
                        // never pops on at full opacity, then a sine decay to
                        // zero: soft at both ends, no linear cliff at the cut.
                        const L = sprayLife[i]
                        spray.alp[i] = Math.min(1, (1 - L) / 0.14) * Math.sin(L * Math.PI * 0.5)
                    }
                }
                spray.geo.attributes.position.needsUpdate = true
                spray.geo.attributes.aSize.needsUpdate = true
                spray.geo.attributes.aAlpha.needsUpdate = true
                // #844: debris boards tumble away from the wipeout site
                for (let i = debris.length - 1; i >= 0; i--) {
                    const d = debris[i]
                    d.life -= dt
                    d.vy -= 9.8 * dt
                    d.mesh.position.x += d.vx * dt
                    d.mesh.position.y += d.vy * dt
                    d.mesh.position.z += d.vz * dt
                    d.mesh.rotation.x += d.wx * dt
                    d.mesh.rotation.z += d.wz * dt
                    if (d.life <= 0) {
                        scene.remove(d.mesh); disposeMesh(d.mesh)
                        debris.splice(i, 1)
                    }
                }
                // #8544: crystal shards tumble away from the brush site —
                // the debris' gravity on a shorter life; by the time they
                // fade the holder has already folded, so the tier colour
                // leaves as light, not as mesh.
                for (let i = shards.length - 1; i >= 0; i--) {
                    const sh = shards[i]
                    sh.life -= dt
                    sh.vy -= 9.8 * dt
                    sh.mesh.position.x += sh.vx * dt
                    sh.mesh.position.y += sh.vy * dt
                    sh.mesh.position.z += sh.vz * dt
                    sh.mesh.rotation.x += sh.wx * dt
                    sh.mesh.rotation.z += sh.wz * dt
                    if (sh.life <= 0) { scene.remove(sh.mesh); shards.splice(i, 1) }
                }
            }

            // #7846 round-5 audio sweep: the wind is a continuous bed now —
            // a loop voice whose gain and brightness ride speed, louder and
            // brighter in the air (#780's re-triggered bursts were the
            // substitute for a missing loop voice; Skyward/SkyhookSalvage
            // proved the idiom). A second loop noise is the carve bed under
            // the board: gain follows edge angle and speed, so a hard carve
            // swells and a straight glide hushes. Both start with the run and
            // stop with pause, finish or screen leave. The hard-carve swish
            // and the rising boost engine (#791) stay as accents on top.
            const wantBeds = screenRef.current === 'play' && !pausedRef.current && g.phase === 'run'
            if (wantBeds) {
                // Re-assert liveness each frame: the music bed starts via
                // startMusic(), which internally calls stopMusic() — and
                // stopMusic stops the wind bed. A mid-run track restart (a
                // countdown frame, a resume from pause) would otherwise
                // silently take the wind down while the carve bed survives
                // (#7846 verify caught exactly that). The liveness check
                // brings it back the next frame; the set calls below are
                // no-ops while a bed is down.
                if (!audioController.hasWindBed()) audioController.startLoopWind(0.05)
                if (!audioController.hasNoiseBed()) audioController.startLoopNoise(0.05)
                if (p.v > 1) {
                    const vN = Math.min(1, Math.max(0, (p.v - 6) / 22))
                    if (p.air) audioController.setLoopWind(0.012 + vN * 0.038, 700 + vN * 900)
                    else audioController.setLoopWind(vN * 0.032, 380 + vN * 520)
                    const edge = Math.abs(steer)
                    const carveG = p.air ? 0 : Math.min(0.045, p.v > 4 ? (0.008 + vN * 0.03) * (0.35 + edge * 0.65) : 0)
                    audioController.setLoopNoise(carveG, 500 + edge * 900 + vN * 700)
                }
                if (!p.air) {
                    if (p.v > 8 && Math.abs(steer) > 0.45 && (swishT = (swishT + 1) % 5) === 0) {
                        const s = Math.abs(steer)
                        const cv = carveVoice(slopeAt(g.course, p.s, p.x), p.v, s)
                        audioController.playFilteredNoise(cv.dur, cv.vol, cv.cutoff)
                    }
                    if (p.boost && (boostT = (boostT + 1) % 8) === 0) {
                        const hum = p.boostHum || 0
                        audioController.playSweep(150 + hum * 300, 260 + hum * 520, 0.16, 'sawtooth', 0.026 + hum * 0.012)
                    }
                }
            } else {
                audioController.stopLoopWind(); audioController.stopLoopNoise()
            }

            // #7825 crowd murmur: the grandstands are audible as the line comes
            // into view — crowdHype (the curve that drives the hops) sets the
            // swell, and a brighter voice partial joins past half hype. Short
            // lowpass bursts re-triggered on a throttle read as one bed (#780
            // idiom). Render-only: the sim never sees this.
            if (screenRef.current === 'play' && !pausedRef.current && g.phase === 'run') {
                const standS = world?.userData.standS
                if (standS !== undefined) {
                    const hype = crowdHype(p.s, standS)
                    if (hype > 0.06 && (crowdT = (crowdT + 1) % 10) === 0) {
                        audioController.playFilteredNoise(0.34, 0.012 + hype * 0.034, 250 + hype * 240)
                        if (hype > 0.5) audioController.playFilteredNoise(0.22, 0.005 + hype * 0.016, 950 + hype * 500, 0.05)
                    }
                }
            }

            // carved grooves under the board, fading with age
            {
                const cv = p.carves
                grooves.forEach((gr, side) => {
                    const off = (side === 0 ? -1 : 1) * 0.094
                    let v = 0
                    for (let i = 0; i < cv.length - 1; i++) {
                        const a = cv[i], b = cv[i + 1]
                        const aa = 1 - (g.tick - a.t) / CARVE_FADE
                        const ab = 1 - (g.tick - b.t) / CARVE_FADE
                        if (aa <= 0 || ab <= 0) continue
                        const al = aa * aa * GROOVE.alpha, be = ab * ab * GROOVE.alpha
                        const lipAl = aa * aa * GROOVE.lipAlpha, lipBe = ab * ab * GROOVE.lipAlpha
                        const strips = [
                            { dOff: -0.035, c: GROOVE.lipColor, a0: lipAl, a1: lipBe },
                            { dOff: 0, c: GROOVE.color, a0: al, a1: be },
                            { dOff: 0.035, c: GROOVE.lipColor, a0: lipAl, a1: lipBe },
                        ]
                        for (const st of strips) {
                            const half = st.dOff === 0 ? 0.02 : 0.018
                            const a1 = slopePos(g.course, a.s, a.x + off + st.dOff - half)
                            const a2 = slopePos(g.course, a.s, a.x + off + st.dOff + half)
                            const b1 = slopePos(g.course, b.s, b.x + off + st.dOff - half)
                            const b2 = slopePos(g.course, b.s, b.x + off + st.dOff + half)
                            const quad = [a1, a2, b2, a1, b2, b1]
                            const alph = [st.a0, st.a0, st.a1, st.a0, st.a1, st.a1]
                            for (let k = 0; k < 6; k++) {
                                const q = quad[k], o = (v + k) * 3, co = (v + k) * 4
                                gr.pos[o] = q.x; gr.pos[o + 1] = q.y + 0.02; gr.pos[o + 2] = q.z
                                gr.col[co] = st.c[0]; gr.col[co + 1] = st.c[1]; gr.col[co + 2] = st.c[2]; gr.col[co + 3] = alph[k]
                            }
                            v += 6
                        }
                        if (v >= GROOVE_MAX * 18) break
                    }
                    gr.geo.setDrawRange(0, v)
                    gr.geo.attributes.position.needsUpdate = true
                    gr.geo.attributes.color.needsUpdate = true
                })
            }

            // speed streaks past the screen edges — one field per seat
            // (#10414): each human seat's own rider drives its own field, so
            // the split screen's right half carries the same speed cue as the
            // left. Seat 1 exists only in 2P; solo never allocates it.
            for (let seat = 0; seat < (g.twoP ? 2 : 1); seat++) {
                const st = streakFor(seat)
                if (!st) continue
                const ps = g.riders[seat]
                const kmh = ps.v * 3.6
                // #911: the express chute lights streaks up at far lower
                // speed — the trough's own speed cue while expressAt > 1.
                const k = speedStreakK(kmh, ps.boost, !ps.air && expressAt(g.course, ps.s, ps.x) > 1)
                const target = ps.air || screenRef.current !== 'play' ? 0 : Math.min(0.8, k * 0.85)
                st.line.material.opacity += (target - st.line.material.opacity) * 0.22
                if (target > 0.02) {
                    const dtS = ft / 1000
                    const weight = (st.ink ? st.ink.size : 0.5) / 0.5
                    for (let i = 0; i < STREAKS; i++) {
                        const d = st.data[i]
                        const flow = ps.v * 1.6 + d.sp
                        d.z += flow * dtS
                        if (d.z > -4) spawnStreak(d, st.cam)
                        // #10430 item 3: the tail rides the real motion axis —
                        // the field streams along camera z at fixed px/py, so the
                        // blur line runs from the far point to the head and reads
                        // as a radial warp line off the vanishing point, never as
                        // a snow speck. Length scales with flow and ink weight.
                        const len = (1.6 + flow * 0.055) * weight
                        // Ribbon quad: head/tail pair straddling the stream
                        // axis by the ink half-width — #10545: the half-width
                        // rides |z| (streakHalfWidth, art.js) so every ribbon
                        // keeps ONE apparent screen thickness; the old world-
                        // unit constant left the far field a 1px hairline and
                        // the cue read as sparse sky scratches. Constant
                        // apparent thickness on screen, radial warp line, not a hairline.
                        // #10614 gap 1: LITE trades count for weight — the
                        // reduced field's ribbons run wide so the cue reads on
                        // low-spec hardware. The pinned call stays verbatim;
                        // the multiplier wraps it.
                        const hw = streakHalfWidth(d.z, st.ink ? st.ink.size : 0.5) * (LITE ? 2.6 : 1)
                        const o = i * 12
                        const hz = d.z
                        const tz = d.z - len
                        st.pos[o] = d.px - hw; st.pos[o + 1] = d.py; st.pos[o + 2] = hz
                        st.pos[o + 3] = d.px + hw; st.pos[o + 4] = d.py; st.pos[o + 5] = hz
                        st.pos[o + 6] = d.px - hw; st.pos[o + 7] = d.py; st.pos[o + 8] = tz
                        st.pos[o + 9] = d.px + hw; st.pos[o + 10] = d.py; st.pos[o + 11] = tz
                    }
                    st.geo.attributes.position.needsUpdate = true
                }
            }

            // #780/#791 score: one original big-beat bed per mountain theme (the
            // melodies live in AudioController.MUSIC). The grid lifts with your
            // speed — faster riding pushes the tempo. The attract loop runs the
            // same bed at low gain (the original's attract had its soundtrack
            // running); pause and results stay silent.
            const wantBed = !pausedRef.current && !g.end && g.phase === 'run' &&
                (screenRef.current === 'play' || screenRef.current === 'attract')
            if (wantBed) {
                const track = MUSIC_TRACKS[g.course.theme]
                if (track && musicTrack !== track) { audioController.startMusic(track); musicTrack = track }
                if (track) {
                    audioController.setMusicLevel(screenRef.current === 'attract' ? 0.45 : 1)
                    // #11090: the lift decays over ~3 s and rides the bed
                    // every frame — a plain assignment on the music object,
                    // no scheduled ramp, so no per-frame audio-node spam.
                    musicLift = Math.max(0, musicLift - ft / 3000)
                    audioController.setMusicLift(musicLift)
                    // #11433: the bass floor — your own bail holds the mix at
                    // the bass line for ~3.5 s (musicFloorT), and so does a
                    // place outside the top-3 qualify line; clean riding lets
                    // the full mix back. Linear ease: down in ~400 ms (the
                    // bail hits fast), up in ~2500 ms (recovery earns it).
                    musicFloorT = Math.max(0, musicFloorT - ft)
                    const wantFloor = musicFloorT > 0 || p.place > 3 ? 0 : 1
                    if (wantFloor < musicFloor) musicFloor = Math.max(wantFloor, musicFloor - ft / 400)
                    else if (wantFloor > musicFloor) musicFloor = Math.min(wantFloor, musicFloor + ft / 2500)
                    audioController.setMusicFloor(musicFloor)
                    if ((musicStepT = (musicStepT + 1) % 24) === 0) {
                        audioController.setMusicStep(MUSIC_STEP[track] * Math.max(0.86, 1 - 0.14 * Math.max(0, p.v - 12) / 26))
                    }
                }
            } else if (musicTrack) { audioController.stopMusic(); musicTrack = null }

            // #9288: the callout hold ticks inside doSim (sim ticks, not
            // frames); the per-frame count here is what stretched a warmup
            // BAIL! across the mode handoff on slow frame pacing.
            if (gapFlash > 0) gapFlash = Math.max(0, gapFlash - ft / 450)
            if (crysFlash > 0) crysFlash = Math.max(0, crysFlash - ft / 380)   // #8544: the tier flash snaps back faster than the crevasse white
            // #911: the express boost kicks the moment you drop into the
            // trough — a HUD tick says so, unless a trick pop already owns
            // the line.
            const inChute = !p.air && expressAt(g.course, p.s, p.x) > 1
            if (inChute && !wasChute) {
                audioController.playTone(980, 0.07, 'square', 0.06)
                if (popT <= 0) setPop('EXPRESS', 70)
            }
            wasChute = inChute
            // #791 slice 11: the face is never frozen — flags ride the wind
            // everywhere, and the finish grandstands hop as the line comes up.
            animateDecor(world, g.tick, crowdHype(p.s, world.userData.standS ?? Infinity))
            if (crystals) animateCrystals(crystals.userData.gems, g.tick)   // #8544: spin, bob, spent-pop
            syncHud()
            // #8935: the spray shader's size attenuation — keep it at the
            // drawing-buffer half-height so aSize reads as world units exactly
            // where the old PointsMaterial size did.
            spray.pts.material.uniforms.uScale.value = renderer.domElement.height * 0.5
            // #9022: couch 2P — one scene, two viewports. Left half is P1's
            // chase, right half P2's; the scissor keeps each half from bleeding
            // into the other. Solo takes the plain single render (the split
            // path never runs, so the solo frame is untouched).
            if (g.twoP && viewW > 1) {
                renderer.setScissorTest(true)
                renderer.setViewport(0, 0, viewW / 2, viewH)
                renderer.setScissor(0, 0, viewW / 2, viewH)
                // #10414: a camera-attached field with frustumCulled=false
                // paints in whichever lens renders the scene, so each pass
                // shows only its own seat's streaks — the sibling field would
                // otherwise smear across the half at the wrong projection.
                if (streaks[0]) streaks[0].line.visible = true
                if (streaks[1]) streaks[1].line.visible = false
                renderer.render(scene, camera)
                renderer.setViewport(viewW / 2, 0, viewW / 2, viewH)
                renderer.setScissor(viewW / 2, 0, viewW / 2, viewH)
                if (streaks[0]) streaks[0].line.visible = false
                if (streaks[1]) streaks[1].line.visible = true
                renderer.render(scene, camera2)
                renderer.setScissorTest(false)
                // #9022: the split leaves the viewport on the right half —
                // restore the full one here, or a solo run started after a 2P
                // run (no resize in between) would render into the stale half.
                renderer.setViewport(0, 0, viewW, viewH)
            } else {
                if (streaks[1]) streaks[1].line.visible = false
                renderer.render(scene, camera)
            }
        }

        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 66) return
            lastHud = now
            const p = g.riders[0]
            const h = hudRef.current
            if (h.score) h.score.textContent = String(p.score)
            if (h.mult) { h.mult.textContent = `x${Math.min(CFG.comboCap, p.chain + 1)}`; h.mult.style.opacity = p.chain > 0 ? '1' : '0.35' }
            // scout round 41 (#13226): the stance tag — the board rides backwards
            // exactly while the tag is lit, so an inverted carve always has a name.
            if (h.back) h.back.style.opacity = p.back ? '1' : '0'
            if (h.meterFill) h.meterFill.style.width = `${p.meter.toFixed(0)}%`
            if (h.meterFull) h.meterFull.style.opacity = p.meter >= 100 ? (Math.floor(now / 160) % 2 ? '1' : '0.3') : '0'
            // #12989 residual 1: the bar-only tiny-portrait readout retires the
            // OVER!! row, so the full-meter blink rides the bar's own flash
            // layer instead. meterBar only mounts under tinyPortrait, so exactly
            // one of the two blink writers is alive at a time (callback refs
            // null on unmount).
            if (h.meterBar) h.meterBar.style.opacity = p.meter >= 100 ? (Math.floor(now / 160) % 2 ? '1' : '0.3') : '0'
            // #9880: status is not teaching. The caption's suffix teaches what a
            // full arm does; it retires the moment the player has thrown their
            // first OVER — the sim's own r.over (takeoff with a full meter) rides
            // the whole air time, so the 66ms HUD throttle cannot miss it. Gated
            // to the play screen: the attract demo's fuel-fed rider must not spend
            // the lesson before the player has ever seen a full arm. Session-scoped
            // like warmupDoneRef — learned stays learned; a reload teaches again.
            // The fade lands, then the pill collapses to the status word so no
            // dead space rides the plate.
            const mt = meterTeachRef.current
            if (screenRef.current === 'play' && !mt.seen && p.over) { mt.seen = true; mt.fadeAt = now }
            if (h.meterTeach && mt.seen) {
                h.meterTeach.style.opacity = '0'
                if (now - mt.fadeAt > 800) h.meterTeach.style.display = 'none'
            }
            // #9829 bullet 3: the ride is over at heatEnd — the frozen value
            // dims to the chip's stale language (the mult chip's 0.35) so it
            // reads as history, not a live speed that never was.
            if (h.speed) { h.speed.textContent = String(Math.round(p.v * 3.6)); h.speed.style.opacity = g.phase === 'heatEnd' ? '0.35' : '1' }
            // #8002: the chip reads the sim's rank law — the gate keeps the
            // design's P1 until the first run tick books a live place, so the
            // rAF loop can never paint the unbooked P0/6 over it.
            if (h.rank) h.rank.textContent = rankLabel(g)
            // #9022: couch 2P — the right half's own strip (score/rank/
            // speed) reads rider 1's book. Gated on g.twoP so the solo
            // frame's HUD writes never touch these nodes.
            // #10430: seat 2's plate syncs here too — the fill bar and the
            // OVER!! blink read q.meter the way P1's writes read p.meter,
            // and the teaching suffix gets its own latch (meterTeach2Ref),
            // so each seat's OVER retires only its own caption.
            if (g.twoP && g.riders[1]) {
                const q = g.riders[1]
                if (h.score2) h.score2.textContent = String(q.score)
                if (h.rank2) h.rank2.textContent = rankLabel(g, 1)
                if (h.speed2) { h.speed2.textContent = String(Math.round(q.v * 3.6)); h.speed2.style.opacity = g.phase === 'heatEnd' ? '0.35' : '1' }
                if (h.meterFill2) h.meterFill2.style.width = `${q.meter.toFixed(0)}%`
                if (h.meterFull2) h.meterFull2.style.opacity = q.meter >= 100 ? (Math.floor(now / 160) % 2 ? '1' : '0.3') : '0'
                const mt2 = meterTeach2Ref.current
                if (screenRef.current === 'play' && !mt2.seen && q.over) { mt2.seen = true; mt2.fadeAt = now }
                if (h.meterTeach2 && mt2.seen) {
                    h.meterTeach2.style.opacity = '0'
                    if (now - mt2.fadeAt > 800) h.meterTeach2.style.display = 'none'
                }
            }
            // #911: the ribbon names the tour the seed rotated to, not just
            // the mountain, so the backcountry side is out in the open.
            // #9023: a secret venue ride names its own mountain — the rotation
            // line would lie about the spine under the rider's feet (the venue
            // is past the rotation's end; rotationName(g.seed) is not it).
            if (h.heat) {
                const rot = `${rotationName(g.seed)} · ${g.course.name}`
                h.heat.textContent = g.venue
                    ? g.mode === 'showoff' ? `TARGET ${CFG.showoffTarget} · ${g.course.name}` : `FREERIDE · ${g.course.name}`
                    : g.mode === 'showoff' ? `TARGET ${CFG.showoffTarget}`
                    : g.mode === 'freeride' ? `FREERIDE · ${rot}`
                    : g.mode === 'warmup' ? `WARMUP · ${rot}`
                    : `HEAT ${g.heat + 1}/3 · ${rot}`
            }
            // #9829 bullet 3: at heatEnd the ride-out timer (g.heatT, reset
            // to zero for the interlude's own book) must not read as a race
            // clock — the band freezes on the booked finish time, the same
            // number the standings card carries, so the player never reads
            // two times at once.
            if (h.clock) h.clock.textContent = g.mode === 'showoff'
                ? String(Math.max(0, Math.ceil(g.showoffLeft)))
                : g.phase === 'heatEnd' ? fmtTime(g.riders[0].finishT / 60) : fmtTime(g.heatT / 60)
            if (h.pop) {
                h.pop.textContent = pop
                h.pop.style.opacity = popT > 0 ? '1' : '0'
                // #8544: a crystal pay reads in the tier's gold
                h.pop.style.color = popCol || ''
                h.pop.style.textShadow = popCol ? `0 0 14px ${popCol}, 2px 2px 0 #000` : '0 0 14px #f0f, 2px 2px 0 #000'
            }
            if (h.flash) {
                // #8544: the crystal brush flashes the tier colour — the
                // crevasse white still owns the screen when both fire.
                h.flash.style.opacity = (Math.max(gapFlash, crysFlash) * 0.45).toFixed(3)
                h.flash.style.background = crysFlash > gapFlash ? crysFlashCol : ''
            }
            if (h.aPop) {
                const show = popT > 0 && pop.startsWith('OVER!!')
                h.aPop.textContent = pop
                h.aPop.style.opacity = show ? '1' : '0'
            }
            // #1497: the air line spells the trick WHILE it is being built
            // (the original's live naming) — "METHOD 540" grows mid-jump, so
            // the player sees what landing will pay and can read a flip that
            // is still half-done. Falls back to the wide-tracked A I R label
            // until something locks. trickPreview is pure sim state.
            if (h.air) {
                const showAir = p.air && p.airT > 0.25
                const pv = showAir ? trickPreview(p) : ''
                const named = pv && pv !== 'AIR'
                h.air.textContent = named ? pv : 'A I R'
                h.air.style.letterSpacing = named ? '0.12em' : '0.35em'
                h.air.style.opacity = showAir ? '1' : '0'
                // #10614 gap 3: the manual cue. #3901 pays a held edge at the
                // landing tick — a player who never saw it coming gets nothing
                // and no read that the window existed. The tag rides the air
                // line: DIM while a paid trick can still land (the window is
                // open), BRIGHT while the edge is actually held (mid-air it is
                // primed; on the ground the manual itself runs and pays on
                // release). The virtual d-pad dispatches ArrowDown, so the pad
                // arm reads the same law.
                if (h.airManual) {
                    const edge = keys.has('ArrowDown') || (tiltActive && bodyFromTilt(tiltY).scrub)
                    const live = !!p.manual
                    const open = showAir || live
                    h.airManual.style.opacity = live ? '1' : open ? (edge ? '0.9' : '0.3') : '0'
                }
            }
            if (h.count) {
                // #8785: the banner's fade is paint-local. SHOWOFF never advances
                // heatT, so the old `heatT < 45` branch never ran there and GO!
                // stayed lit over the whole run; stamping the count->run tick
                // gives every mode the same law.
                if (g.phase === 'count' && !g.end) {
                    const n = Math.ceil(g.count / 60)
                    h.count.textContent = n > 0 ? String(n) : 'GO!'
                    h.count.style.opacity = '1'
                    goStamp = -1
                } else if (g.phase === 'run') {
                    if (goStamp < 0) goStamp = g.tick
                    const dt = g.tick - goStamp
                    h.count.textContent = 'GO!'
                    h.count.style.opacity = dt < 28 ? '1' : '0'
                } else {
                    goStamp = -1
                    h.count.style.opacity = '0'
                }
                // #9022: seat 2's half gets the same countdown — mirror the
                // paint (one writer, two banners, never a tick of drift).
                if (h.count2) { h.count2.textContent = h.count.textContent; h.count2.style.opacity = h.count.style.opacity }
            }
            // #8002 item 5: the instructor's card fades on its own clock (4.2 s),
            // the way the pop does — no React churn per tick.
            if (h.coach) h.coach.style.opacity = coachText && performance.now() - coachAt < 4200 ? '1' : '0'
            if (h.coachText) h.coachText.textContent = coachText
        }

        const startPlay = (mode, venue) => {
            // #1473: honor ?seed=N so a filed feedback report's seed replays this exact
            // tour. Offline races run seed 0 (deterministic tour); net races keep the
            // lobby's seed — overriding there would desync the seats.
            const pin = seedFromQuery()
            // #8002 item 5: the first RACE of a session opens on the warmup
            // slope — the instructor's practice descent — before heat 1. The
            // book is earned once per session; online seats keep the lobby's
            // flow (a warmup there would desync the field's clock). #9022:
            // couch 2P skips it too — the sim would refuse to seat two on the
            // practice line, and two players practice in FREERIDE instead.
            if (mode === 'race' && !warmupDoneRef.current && !net.active && !twoPRef.current) mode = 'warmup'
            // #8002 item 4: the picked rider card rides into the game.
            // #9022: the 2P toggle rides as opts (never online — the lobby's
            // seats are the humans there); P2's card is the sim's auto-pick.
            // #9023: the earned venue rides as opts too — the sim enforces the
            // mode law itself, so a stale pick here could never desync a ride.
            // #11045: the picked board rides as opts too — but never online:
            // a room's field is one sim, and two clients strapping different
            // racks would desync the seats (online keeps the byte-identical
            // no-board ride, the way the warmup stays out of a room).
            // #11477: the career's XP rides as opts too — never online, the
            // same law as the rack: a room's field is one sim, and two clients
            // with different books would desync the seats (online keeps the
            // byte-identical no-growth ride). xp 0 is the exact identity.
            g = makeGame(mode, pin != null ? pin >>> 0 : 0, riderSelRef.current, { twoP: twoPRef.current && !net.active, venue, touch: TOUCH_PAD, board: net.active ? null : boardRef.current, xp: net.active ? 0 : careerRef.current.xp })
            shownHeat = g.heat
            setCourseVisuals()
            keys.clear()
            setTrickHeld(new Set())
            poseOverride = null
            setResult(null)
            setWarmUi(null); warmUiRef.current = false // #8002 item 5: the WARMUP COMPLETE card re-arms per ride
            coachText = ''; coachAt = 0
            // #9288: the callout strip is per-ride state — a BAIL! painted by
            // the warmup's last rock can never ride across the handoff into
            // the race's count and gun (the strip outlived the handoff once:
            // popT counted frames, so a slow box stretched 90 ticks to seconds).
            pop = ''; popT = 0; popCol = ''
            // #11433: every ride opens with the full mix — a bail's bass
            // floor never rides across the handoff.
            musicFloor = 1; musicFloorT = 0
            // #9170: a watch armed on the select grid rides into the run (the
            // card's WATCH tap); every other entry starts cold — the arm is
            // consumed once, never inherited across sessions.
            const armed = armWatchRef.current
            armWatchRef.current = false
            watchingRef.current = armed
            setWatching(armed)
            if (armed) playWatchStart()
            heatEndSigRef.current = ''
            setHeatEndUi(null)
            dragId = null
            dragSteer = null
            tiltReset()
            setMode('play')
            audioController.playSweep(220, 660, 0.3, 'square', 0.07)
        }
        startPlayRef.current = startPlay
        // #8002 item 4 stage 2: the locked-card refusal — a low double blip;
        // the card's LOCKED header already names the gate. #8164 item 1: the
        // blip logs its instants so the browser leg can prove it fired at
        // phone size (the watchSfx precedent, #1638).
        const refuseLog = []
        const refuse = () => { refuseLog.push(Math.round(performance.now())); audioController.playTone(130, 0.09, 'square', 0.06); audioController.playTone(98, 0.12, 'square', 0.06, 0.1) }
        refuseRef.current = refuse
        // #8002 item 4: the select screen's confirm — bridges the JSX cards
        // (tap = browse + ride) to the effect's startPlay.
        // #8002 item 4 stage 2: the ladder gates the ride HERE — the one
        // place riderSelRef is written from the browse, so a locked seat
        // never starts (Space/Enter and the card tap both route through).
        confirmSelRef.current = () => {
            if (!unlockedRef.current.includes(selIdxRef.current)) { refuse(); return }
            // #9023: the venue row rides with the pick. The row's own toggle
            // refuses a locked venue; this is the belt — a selected venue the
            // book does not own refuses like a locked card, and the ride
            // never leaves the select with a venue it did not earn.
            const v = venueOnRef.current ? venueForMode(pendingModeRef.current) : null
            if (venueOnRef.current && (!v || !venuesRef.current.includes(v.id))) { refuse(); return }
            riderSelRef.current = selIdxRef.current
            startPlay(pendingModeRef.current, v ? v.id : null)
        }
        // #8164 item 3: the DEV unlock lever — QA reaches every seat in
        // seconds without earning the gate legitimately or stubbing
        // localStorage by hand (the DebugKit panel and __ssxTest share this
        // one function; it writes the same save the earn law writes).
        const unlockLever = (on) => {
            const ids = on ? ROSTER.map((_, i) => i) : STARTERS
            unlockedRef.current = ids
            setUnlocked(ids)
            saveUnlocks(ids)
            return on ? `DEV lever: all ${ROSTER.length} seats ride` : 'DEV lever: back to the three starters'
        }

        let dragId = null
        let dragX0 = 0
        let dragSteer = null
        const DRAG_FULL_PX = 64
        const onCanvasDown = (e) => {
            if (screenRef.current !== 'play' || pausedRef.current || dragId !== null) return
            dragId = e.pointerId
            dragX0 = e.clientX
            dragSteer = 0
        }
        const onCanvasMove = (e) => {
            if (dragId === null || e.pointerId !== dragId) return
            dragSteer = Math.max(-1, Math.min(1, (e.clientX - dragX0) / DRAG_FULL_PX))
        }
        const onCanvasUp = (e) => {
            if (dragId === null || e.pointerId !== dragId) return
            dragId = null
            dragSteer = null
        }

        const onDown = (e) => {
            // #828: any '?' reaches the pause regardless of layout or how it was
            // synthesized (non-US keyboards deliver '?' without shiftKey; other
            // codes carry it) — trust the key the browser resolved.
            const code = e.key === '?' ? 'Question' : e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            // #9022: the 2P toggle chip owns Space/Enter while it is focused —
            // the browser default (activating the button) must not also fire
            // the game's ride hotkey, or Tab-to-chip + Space would toggle AND
            // start the run. Scoped to the chip alone: the cards keep the
            // screen's standing law (Space rides, focused or not), and on play
            // the game eats those keys — the shell's chrome pills must never
            // steal a jump.
            const aet = e.target
            if (aet instanceof Element && aet.closest?.('[data-toggle-2p]')
                && (e.code === 'Space' || e.code === 'Enter')) return
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                audioController.init()
                if (net.active) {
                    if (net.role === 'host' && (e.code === 'Space' || e.code === 'Enter')) netHostStart()
                    return
                }
                // #8002 item 4: every start rides through the character select
                // first — the original opened on a rider pick, not straight
                // onto the hill. Digit2/3 still choose the mode; the pick
                // happens on the select screen.
                pendingModeRef.current = e.code === 'Digit2' ? 'showoff' : e.code === 'Digit3' ? 'freeride' : 'race'
                venueOnRef.current = false; setVenueOn(false) // #9023: a mode switch re-reads the venue row from off
                selIdxRef.current = riderSelRef.current
                setSelIdx(riderSelRef.current)
                setMode('select')
                return
            }
            if (sc === 'select') {
                if (e.code === 'Escape') { setMode('attract'); return }
                if (e.code === 'ArrowLeft') { selIdxRef.current = (selIdxRef.current + ROSTER.length - 1) % ROSTER.length; setSelIdx(selIdxRef.current); return }
                if (e.code === 'ArrowRight') { selIdxRef.current = (selIdxRef.current + 1) % ROSTER.length; setSelIdx(selIdxRef.current); return }
                // #9023: ↑/↓ ride the venue row — the pending mode's secret
                // spine, ON/OFF. Race has no row, so the keys do nothing there.
                if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { toggleVenueRef.current?.(); return }
                // #9022: T flips the couch 2P toggle — the keyboard path to the
                // same chip the mouse clicks (fine-pointer screens only).
                if (e.code === 'KeyT') { toggle2PRef.current?.(); return }
                // #11045: B walks the board rack — the original strapped a board
                // on before the drop and the type moved the ride; the cycle only
                // walks the boards the rank has opened.
                if (e.code === 'KeyB') { boardCycleRef.current?.(); return }
                // #9170: the card promises "Y — WATCH THE PROVEN ROUTE", and on a
                // multi-screen boot (attract → select → play) the attract watch
                // key lands HERE, where the old branch dropped it. Arm the prover
                // and confirm in the same beat: the #1656 WATCH tap (Space then Y
                // ~180 ms) seats the watcher on the first line instead of leaving
                // the player on the rider grid with a button that never watched.
                if (isWatchKey(e)) { armWatchRef.current = true; confirmSelRef.current?.(); return }
                if (e.code === 'Space' || e.code === 'Enter') { confirmSelRef.current?.(); return }
                return
            }
            if (sc === 'over') {
                if (performance.now() - overAt < 900) return
                setMode('attract')
                return
            }
            if (pausedRef.current) return
            // #1624 WATCH: Y hands the hill to the prover; any driving key takes it back.
            // #1638: both directions get the shared handoff blip.
            if (isWatchKey(e)) {
                const on = !watchingRef.current
                watchingRef.current = on
                setWatching(on)
                if (on) playWatchStart(); else playWatchStop()
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            // #10597 round 21: the FULL pad's trick chips ride VirtualControls'
            // synthetic keydown/keyup (exBind), and a finger TAP is touchstart+
            // touchend inside one frame gap — the held-key path never sampled
            // it, so GRAB never latched on the default phone pad (the #9829
            // pulse law was wired only to the stick/compact row's own chips).
            // The pulse belongs to every chip: KeyX pulses the sim latch on the
            // down edge, trusted key or synthetic; the up edge is a no-op (the
            // latch law — a second tap lets go, the landing banks). One pulse
            // per TAP, not per dispatch: a tap can arrive as two down/up pairs
            // (the touch pair plus the compat-mouse pair some input stacks
            // still emit ~4 ms after touchend — measured on the phone pad),
            // and the sim's law toggles twice per two pulses, so the second
            // pair would cancel the latch. 40 ms is far under any human
            // second-tap and far over one gesture's dispatch jitter.
            if (code === 'KeyX' && !e.repeat) {
                const now = performance.now()
                if (now - grabPulseAt > 40) { grabPulseAt = now; pressTrick('KeyX', true) }
                return
            }
            // scout round 23 (#10689): the swing key rides the same pulse law —
            // a tap counts once (the sim's cooldown absorbs a double-dispatch
            // pair, the way it absorbs a second tap mid-commitment).
            if (code === 'KeyP' && !e.repeat) { punchTapSeq++; return }
            // scout round 41 (#13226): the switch key rides the same pulse law as
            // the grab latch — a phone chip tap double-dispatches (touch pair +
            // compat-mouse pair), and a stance toggled twice is a stance never
            // taken. The gate is wider than KeyX's 40 ms because the compat pair
            // is NOT always fast: measured on the phone pad (#13226 diag) it
            // landed 58 ms AFTER touchend, past the 40 ms window — the stance
            // flipped on then straight back off. 200 ms absorbs the whole
            // dispatch jitter and is still far under any human second-tap of a
            // deliberate stance change (a fast accidental double-tap is a
            // misfire anyway — the second tap would undo the first).
            if (code === 'KeyN' && !e.repeat) {
                const now = performance.now()
                if (now - backPulseAt > 200) { backPulseAt = now; backTapSeq++; return }
                return
            }
            // scout round 24 (#10774): the couch left half's swing key — seat
            // 2's R rides the same pulse law as seat 1's P (a tap counts once;
            // the sim's cooldown absorbs a double-dispatch pair).
            if (code === 'KeyR' && !e.repeat) { punchTapSeq2++; return }
            keys.add(e.code)
        }
        const onUp = (e) => keys.delete(e.code)
        const onBlur = () => { keys.clear(); tiltReset() }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') {
                if (net.active) { if (net.role === 'host') netHostStart(); return }
                // #8002 item 4: tap-to-start opens the character select.
                // #11673: the pick survives this tap — a chip picked on the
                // card is what tap-anywhere starts (it lit on the chip), and
                // a fresh attract already cleared the pick to 'race'.
                venueOnRef.current = false; setVenueOn(false) // #9023: race has no venue row — the toggle drops
                selIdxRef.current = riderSelRef.current
                setSelIdx(riderSelRef.current)
                setMode('select')
                return
            }
            if (sc === 'over' && performance.now() - overAt > 900) setMode('attract')
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('blur', onBlur)
        window.addEventListener('pointerdown', onPointer)
        canvas.addEventListener('pointerdown', onCanvasDown)
        window.addEventListener('pointermove', onCanvasMove)
        window.addEventListener('pointerup', onCanvasUp)
        window.addEventListener('pointercancel', onCanvasUp)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            renderer.setSize(r.width, r.height, false)
            viewW = r.width; viewH = r.height // #9022: the scissor split reads these
            camera.aspect = r.width / r.height
            camera.updateProjectionMatrix()
            // #9022: seat 2's camera sees HALF the width — its aspect is the
            // half-viewport's, or the right half draws stretched.
            camera2.aspect = r.width / 2 / r.height
            camera2.updateProjectionMatrix()
        }
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__ssxTest = {
                watching: () => watchingRef.current, // #1624 watchcheck: is the prover driving?
            watchSfx: watchSfxLog, // #1638 watchcheck: handoff blips ('start'/'stop')
                // #8164 item 1/3: the locked-card refusal instants and the DEV
                // unlock lever, so a browser leg drives the whole ladder.
                refuseSfx: () => refuseLog.length,
                unlockAll: () => unlockLever(true),
                relock: () => unlockLever(false),
                // #9023: the venue book + the DEV venue levers — the browser
                // leg proves the row, the persistence and the venue ride
                // without grinding a 90-second showoff (the earn laws
                // themselves are proven in ssxcheck, where they belong).
                venues: () => [...venuesRef.current],
                unlockVenues: () => {
                    const ids = VENUE_LAWS.map((l) => l.venue).filter((v) => venueById(v))
                    venuesRef.current = ids
                    setVenues(ids)
                    saveVenues(ids)
                    return `DEV lever: ${ids.length} secret venues ride`
                },
                relockVenues: () => { venuesRef.current = []; setVenues([]); saveVenues([]); return 'DEV lever: secret venues locked' },
                // #9034 fix #2: the ceremony lever — the result sheet is a
                // 90-second showoff away, so the browser leg photographs the
                // podium without grinding the house (the earn laws stay proven
                // in ssxcheck). DEV-only: fabricates the sheet's own book shape;
                // exit rides the sheet's normal any-key path back to attract.
                resultPreview: (opts = {}) => {
                    setResult({
                        mode: 'showoff', end: 'win', why: 'SHOWOFF CLEARED — 39772 pts beats the house 8000',
                        riderSeat: 1, tricks: 12, crashes: 1, place: 1, score: 39772, online: false,
                        earned: ['SIG'], earnedVenues: [], venue: null,
                        rideT: 0, best: null, newBest: false,
                        standings: null, heats: [], heatTimes: [],
                        medal: opts.medal || 'BRONZE', xp: 398, career: { medals: { GOLD: 0, SILVER: 0, BRONZE: 1 }, runs: 1, xp: 398 },
                        twoP: false, tricks2: 0, crashes2: 0, place2: null, end2: null, heats2: [], score2: 0,
                        rankUp: !!opts.rankUp, // #9283 item 2: the swell rides the same sheet shape
                    })
                    setMode('over')
                    return 'DEV lever: ceremony sheet previewed'
                },
                // #9829 bullet 3: the interlude is a full heat away, so the
                // browser leg photographs the ride-out band without grinding
                // the course (the finish laws stay proven in ssxcheck).
                // DEV-only: teleports the player past the line and lets the
                // sim's own finishCheck book the heat — the interlude then
                // runs on the real book a crossed line leaves.
                finishNow: () => {
                    if (g.phase !== 'run') return `DEV lever: idle (phase ${g.phase})`
                    g.riders[0].s = g.course.finish * DS + 1
                    return 'DEV lever: player past the line — the sim books the finish'
                },
                // #9880: the meter is a grind of tricks away, so the browser
                // leg photographs the plate's teaching fade without one
                // (the OVER laws stay proven in ssxcheck). DEV-only: fills
                // the book to the same 100 a full arm reaches — the ollie
                // still has to be thrown by real input for r.over to fire.
                // #10430: 2P fills seat 2's book too — the browser leg can
                // then photograph both plates' fill and OVER!! blink.
                meterFull: () => {
                    if (g.phase !== 'run') return `DEV lever: idle (phase ${g.phase})`
                    g.riders[0].meter = 100
                    if (g.twoP) g.riders[1].meter = 100
                    return 'DEV lever: meter full — ollie to throw the OVER'
                },
                // #7846 round-5: the audio beds' live state — wind + carve loop
                // voices, for proving the bed starts with the run and stops with
                // pause/finish (render-only, the sim never sees this).
                beds: () => audioController._loopState(),
                probe: () => {
                    const p = g.riders[0]
                    return {
                        screen: screenRef.current, end: g.end, why: g.why, mode: g.mode, heat: g.heat, tick: g.tick, phase: g.phase,
                        venue: g.venue, // #9023: which secret spine this ride wears (null = the rotation)
                        board: g.board, // #11045: which rack the human seats strapped on (null = none)
                        p: { s: p.s, x: p.x, y: p.y, v: p.v, air: p.air, spin: p.spin, flip: p.flip, tumble: p.tumble, meter: p.meter, chain: p.chain, score: p.score, tricks: p.tricksLanded, crashes: p.crashes, place: p.place, finished: p.finished, tuck: p.tuck, scrub: p.scrub, manual: p.manual, manualT: p.manualT, boost: p.boost, boostHum: p.boostHum, press: p.press, takeSpin: p.takeSpin, stomp: p.stomp, stompPow: p.stompPow, bobble: p.bobble, grabKind: p.grab, grab: p.grabKind, grabName: p.grab ? GRAB_NAMES[p.grabKind] : null, invert: p.invert, lastTrick: p.lastTrick, liveTrick: trickPreview(p), carves: p.carves.length, grind: p.grind ? 1 : 0, back: p.back ? 1 : 0, stats: p.stats ? { top: +p.stats.top.toFixed(4), spin: +p.stats.spin.toFixed(4), tuck: +p.stats.tuck.toFixed(4) } : null },
                        standings: [...g.standings], hash: stateHash(g),
                        // #9211 proof hook: how many rigs sit inside the
                        // menu clip radius right now (DEV-only observation).
                        nearRiders: riders.reduce((n, m) => n + (nearRide(m) ? 1 : 0), 0),
                        // #9283 item 3 verdict hook: WHICH rigs sit inside the
                        // radius and how close (index 0 = the player's own rig,
                        // the `riders` array follows g.riders). DEV-only.
                        nearList: riders.map((m, i) => ({ i, d: +m.getWorldPosition(_nearV2).distanceTo(camera.position).toFixed(2) })).filter((o) => o.d < NEAR_RIDE_M),
                        // #9283 item 3 verdict hook 2: every rig's screen-space
                        // position (NDC; y=-1 is the bottom frame edge), z depth,
                        // distance and live visible flag — so a frame-edge clip
                        // pins to a rider index and the play-hide can be asserted
                        // against the exact contract the frame loop uses. DEV-only.
                        screenList: riders.map((m, i) => { const v = m.getWorldPosition(_nearV2); const d = +v.distanceTo(camera.position).toFixed(2); v.project(camera); return { i, x: +v.x.toFixed(2), y: +v.y.toFixed(2), z: +v.z.toFixed(2), d, vis: m.visible } }),
                    }
                },
                netProbe: () => ({
                    role: net.role, phase: net.phase, code: net.code, cap: net.cap, slot: net.slot,
                    racing: net.racing, seed: net.seed, heat: g.heat, tick: g.tick,
                    slots: net.seats.length, ghosts: net.remoteIds.filter((id) => net.ghosts[id]).length,
                    standings: net.standings ? Object.assign({}, net.standings) : null, done: net.standingsDone,
                }),
                hostStart: () => netHostStart(),
                keys,
                // #791 slice 11: decor life probe — shelf tag counts + whether
                // the crowd is actually moving (y samples across two frames).
                decor: () => {
                    const anim = world.userData.anim || { flags: [], crowd: [] }
                    return {
                        flags: anim.flags.length, crowd: anim.crowd.length,
                        standS: Number.isFinite(world.userData.standS) ? world.userData.standS : -1,
                        ys: anim.crowd.slice(0, 4).map((c) => +c.m.position.y.toFixed(3)),
                    }
                },
                setPose: (n) => { poseOverride = n || null },
                // #975: shelf/glade probe — how many placeholders are left in the
                // world, how many of them are day-glade slots, and whether the
                // shelf actually attached (GLB clones added straight to world).
                shelf: () => {
                    const plan = sceneryPlan(g.course)
                    const glade = gladeDefs(g.course)
                    const gladeIdx = new Set(glade
                        .map((d) => plan.findIndex((e) => Math.abs(e.s - d.s) < 1 && Math.abs(e.x - d.x) < 0.01))
                        .filter((k) => k >= 0))
                    let ph = 0, gladePh = 0
                    world.traverse((o) => {
                        if (o.userData.ph != null) { ph++; if (gladeIdx.has(o.userData.ph)) gladePh++ }
                    })
                    let models = 0
                    for (const ch of world.children) if (ch.isGroup && ch.userData.keepGeo) models++
                    return {
                        ph, gladePh, gladeN: glade.length, models,
                        attached: !!(world.userData.anim && world.userData.anim.flags.length),
                    }
                },
                hero: () => {
                    const h = riders[0]?.userData?.hero
                    if (!h) return { ready: false, failed: h === false ? 1 : 0 }
                    return { ready: true, pose: h.pose, bones: Object.keys(h.bones).length }
                },
                // board top surface height (roll space) at lateral offset x — deck
                // top 0.115 plus the tip rocker lift; the one true surface the
                // grab/boot probes measure against
                deckTop: (x) => {
                    const a = Math.abs(x) / 0.89
                    return 0.115 + 0.16 * Math.pow(Math.max(0, a - 0.62) / 0.38, 2)
                },
                // grab depth (#615): wrist distance to the board's nose-edge band
                // (x 0.45..0.89 across the topsheet) in roll space, per arm
                grabReach: () => {
                    const rig = riders[0]
                    const h = rig && rig.userData.hero
                    if (!h) return { ready: false }
                    const roll = rig.userData.roll
                    const out = {}
                    for (const side of ['l', 'r']) {
                        const w = h.bones[`wrist${side}`]
                        if (!w) continue
                        const lp = roll.worldToLocal(w.getWorldPosition(new THREE.Vector3()))
                        let best = Infinity, bx = 0, bz = 0
                        for (let i = 0; i <= 10; i++) {
                            const x = 0.45 + (i / 10) * 0.44
                            const top = deckTop(x)
                            for (const z of [-0.19, -0.095, 0, 0.095, 0.19]) {
                                const d = Math.hypot(lp.x - x, lp.y - top, lp.z - z)
                                if (d < best) { best = d; bx = x; bz = z }
                            }
                        }
                        out[side] = { d: +best.toFixed(3), hand: [lp.x.toFixed(2), lp.y.toFixed(2), lp.z.toFixed(2)], pt: [bx.toFixed(2), bz.toFixed(2)] }
                    }
                    return out
                },
                // boot fit (#615): boot-box underside vs the deck top under each
                // boot (roll space) — welded when the gap is ~0..small, floating
                // when it grows positive, sunken when well negative
                bootClear: () => {
                    const rig = riders[0]
                    const h = rig && rig.userData.hero
                    if (!h) return { ready: false }
                    const roll = rig.userData.roll
                    rig.updateMatrixWorld(true)
                    const out = {}
                    for (const side of ['l', 'r']) {
                        const foot = h.bones[`foot${side}`]
                        const boot = foot && foot.children.find((c) => c.isMesh)
                        if (!boot) continue
                        // underside measured in roll space: under the leg-chain
                        // rotations of grab/tuck poses the world AABB min corner
                        // is not the deck-side of the boot (#883)
                        if (!boot.geometry.boundingBox) boot.geometry.computeBoundingBox()
                        const gb = boot.geometry.boundingBox
                        let low = Infinity, xs = 0, n = 0
                        for (let i = 0; i < 8; i++) {
                            const v = new THREE.Vector3(
                                i & 1 ? gb.max.x : gb.min.x, i & 2 ? gb.max.y : gb.min.y, i & 4 ? gb.max.z : gb.min.z)
                            boot.localToWorld(v)
                            roll.worldToLocal(v)
                            if (v.y < low) low = v.y
                            xs += v.x; n++
                        }
                        const a = Math.abs(xs / n) / 0.89
                        out[side] = +(low - (0.115 + 0.16 * Math.pow(Math.max(0, a - 0.62) / 0.38, 2))).toFixed(3)
                    }
                    return out
                },
                // pose life (#615): how far the stand pose's baked Idle frames
                // move between opposite phases of the loop — 0 means the rider
                // is mannequin-still again
                standBreath: () => {
                    const h = riders[0]?.userData?.hero
                    if (!h || !h.idleRing) return null
                    const A = h.idleRing.frames[0]
                    const B = h.idleRing.frames[Math.floor(h.idleRing.n / 2)]
                    let d = 0
                    for (const b of Object.keys(A)) {
                        if (A[b].p && B[b].p) d = Math.max(d, Math.hypot(A[b].p[0] - B[b].p[0], A[b].p[1] - B[b].p[1], A[b].p[2] - B[b].p[2]))
                    }
                    return +d.toFixed(3)
                },
                // board liveries (#615): per-rider bib number + logo + top-base
                // darkening factor
                boardInfo: () => riders.map((rig) => {
                    const b = rig?.userData?.hero?.board
                    return b ? { num: b.userData.num, logo: b.userData.logo, decal: b.children.some((c) => c.isMesh && c.material?.map) } : { num: null }
                }),
                // #986: real shadow-casting sun — the probe reports the shadow
                // rig itself (map enabled, casters/receivers in the live scene,
                // how tightly the box tracks the pack) instead of the old blob's
                // decal colour.
                shadowInfo: () => {
                    let casters = 0
                    let receivers = 0
                    scene.traverse((o) => {
                        if (!o.isMesh) return
                        if (o.castShadow) casters++
                        if (o.receiveShadow) receivers++
                    })
                    const p0 = g.riders[0]
                    const q = slopePos(g.course, p0.s, p0.x)
                    return {
                        theme: g.course.theme,
                        enabled: renderer.shadowMap.enabled === true,
                        lightCast: sun.castShadow === true,
                        mapSize: sun.shadow.mapSize.x,
                        ortho: sun.shadow.camera.right,
                        casters,
                        receivers,
                        follow: +Math.hypot(q.x - sun.target.position.x, q.z - sun.target.position.z).toFixed(2),
                        blob: false,
                        sun: sun.color.getHexString(),
                        hemi: scene.children.find((c) => c.isHemisphereLight).color.getHexString(),
                    }
                },
                // DEV #615: swap the course theme without finishing the heat
                // (geometry is unchanged; visuals + shelf tint rebuild)
                setTheme: (t) => { if (!THEMES[t]) return false; g.course.theme = t; shownHeat = g.heat; setCourseVisuals(); return true },
                boneNames: () => { const h = riders[0]?.userData?.hero; return h ? Object.keys(h.bones) : null },
                // DEV probe loop: replace one pose's offset table live, then read
                // joint positions in roll space to re-aim the grab/boot weld
                retune: (name, offs) => { for (const rig of riders) { const h = rig?.userData?.hero; if (h) retunePose(name, offs, h) } },
                joints: () => {
                    const rig = riders[0]; const h = rig?.userData?.hero
                    if (!h) return null
                    const roll = rig.userData.roll
                    const out = {}
                    for (const n of ['chest', 'upperarml', 'lowerarml', 'wristl', 'upperarmr', 'lowerarmr', 'wristr', 'footl', 'footr']) {
                        const b = h.bones[n]
                        if (b) out[n] = roll.worldToLocal(b.getWorldPosition(new THREE.Vector3())).toArray().map((v) => +v.toFixed(3))
                    }
                    return out
                },
                riders: () => riders.map((rig) => {
                    const h = rig.userData.hero
                    if (!h) return { hero: h === false ? 2 : 0, pose: null, bones: 0 }
                    const tk = Object.keys(h.targets[h.pose] || {})
                    return {
                        hero: 1, pose: h.pose, bones: Object.keys(h.bones).length,
                        // #10660 pose self-diagnostics: how many bones the live pose
                        // target names, and how many of those resolve in this rig.
                        // tKeys > 0 with ovl === 0 = a dead blend (a ghost rider);
                        // tKeys === 0 = the pose target itself came out empty.
                        tKeys: tk.length, ovl: tk.filter((k) => h.bones[k]).length,
                        ring: h.idleRing ? { n: h.idleRing.n, dur: +h.idleRing.duration.toFixed(2), f0: Object.keys(h.idleRing.frames[0] || {}).length } : null,
                    }
                }),
                // #10660: per-rig fit diagnostics — the model group's uniform
                // scale and y-offset (the box-fit in makeHeroRider) plus the
                // world height of three bones above the rig root. A rig whose
                // scale or bone heights disagree with the field is mis-fit by
                // the box, not mis-posed.
                rigdiag: () => riders.map((rig) => {
                    const h = rig.userData.hero
                    if (!h) return null
                    const rootY = rig.getWorldPosition(_nearV2).y
                    const wy = (n) => { const b = h.bones[n]; return b ? +(b.getWorldPosition(_nearV2).y - rootY).toFixed(2) : null }
                    return {
                        scale: +h.model.scale.x.toFixed(2), my: +h.model.position.y.toFixed(2),
                        hips: wy('hips'), head: wy('head'), foot: wy('footl'),
                    }
                }),
                fps: () => Math.round(fpsEMA),
                // #844 QA probes: wipeout scene (flying board + live spray
                // particles) and whether the touch trick-pad layer is mounted.
                wipeout: () => ({
                    debris: debris.length,
                    spray: sprayLife.reduce((a, b) => a + (b > 0 ? 1 : 0), 0),
                }),
                touchpad: () => TOUCH_PAD,
                // #894: the physical stick's live analog state — the drive drags
                // the knob and reads depth + tilt back out of here.
                stick: () => ({
                    x: +tiltX.toFixed(3), y: +tiltY.toFixed(3), active: tiltActive,
                    flipDir: tiltActive ? flipDirFromTilt(tiltY) : 0,
                    tuck: tiltActive && bodyFromTilt(tiltY).tuck,
                    scrub: tiltActive && bodyFromTilt(tiltY).scrub,
                }),
                // #780: what the chase/vista camera is doing + whether the bed
                // is running — the headless drive proves summit-before-GO.
                cam: () => {
                    const d = new THREE.Vector3()
                    camera.getWorldDirection(d)
                    return {
                        phase: g.phase,
                        fov: +camera.fov.toFixed(1),
                        pos: camera.position.toArray().map((v) => +v.toFixed(2)),
                        dir: d.toArray().map((v) => +v.toFixed(3)),
                        music: audioController._musicState(),
                    }
                },
                start: (m) => startPlay(m === 'showoff' ? 'showoff' : m === 'freeride' ? 'freeride' : 'race'),
                boostMeter: () => { g.riders[0].meter = 100; return g.riders[0].meter },
                // #7846: the trick-trail ribbon — live point count + fade, so a
                // QA bot can prove the air writes on screen; `launch` fires a
                // deterministic takeoff (the same state fields the sim's own
                // ollie/lip paths set) for visual captures.
                trail: () => {
                    const t0 = trails[0], t1 = trails[1]
                    return {
                        pts: t0 ? t0.pts.length : 0, fade: t0 ? +t0.fade.toFixed(2) : 0, draw: t0 ? t0.geo.drawRange.count : 0,
                        pts2: t1 ? t1.pts.length : 0, fade2: t1 ? +t1.fade.toFixed(2) : 0, draw2: t1 ? t1.geo.drawRange.count : 0,
                        head: t0 && t0.pts.length ? (() => {
                            const v = (t0.pts.length - 1) * 2
                            return { x: +t0.pos[v * 3].toFixed(2), y: +t0.pos[v * 3 + 1].toFixed(2), z: +t0.pos[v * 3 + 2].toFixed(2), a: +t0.col[v * 4 + 3].toFixed(2) }
                        })() : null,
                    }
                },
                // #10414: the per-seat speed-streak fields — live opacity and
                // mount per seat, so a browser leg proves the split screen's
                // right half carries the >90 km/h cue too (seat 2 had none).
                streaks: () => streaks.map((st) => (st ? { op: +st.line.material.opacity.toFixed(3), n: st.data.length, cam: st.cam === camera ? 1 : 2, vis: st.line.visible } : null)),
                // #12189 item-4 probe: live spray-field readout — alive grain
                // count, its world-space box and how many grains sit within 3 m
                // of the player's board, so a lane can prove whether a wide
                // scatter on the slope is the spray system or other surface art
                // without pixel guessing.
                spray: () => {
                    const p0 = g.riders[0]
                    const pp = slopePos(g.course, p0.s, p0.x)
                    let alive = 0, near = 0
                    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
                    for (let i = 0; i < spray.n; i++) {
                        if (sprayLife[i] <= 0) continue
                        alive++
                        const x = spray.pos[i * 3], z = spray.pos[i * 3 + 2]
                        if (x < x0) x0 = x
                        if (x > x1) x1 = x
                        if (z < z0) z0 = z
                        if (z > z1) z1 = z
                        const dx = x - pp.x, dz = z - pp.z
                        if (dx * dx + dz * dz < 9) near++
                    }
                    return {
                        alive, near,
                        box: alive ? [Math.round(x0), Math.round(x1), Math.round(z0), Math.round(z1)] : null,
                        rider: [Math.round(pp.x), Math.round(pp.z)],
                    }
                },
                launch: (pw = 5.4) => {
                    const r = g.riders[0]
                    // run phase only: firing mid-countdown fought the intro cam
                    // and gave a bogus oscillating frame — QA captures ollie
                    // naturally (hold Space, release) instead.
                    if (r.air || g.phase !== 'run') return false
                    r.vy = pw; r.air = true; r.airT = 0; r.spin = 0; r.flip = 0; r.grab = 0; r.stomp = 0; r.invert = 0
                    armOver(r)   // #10190: the QA lever obeys the spend law too — a full meter arms once, then empties
                    push(g, { type: 'jump', who: r.id, power: pw })
                    return true
                },
                // #1621: the live cloud-sea mount — count, layer altitude and
                // whether the board has broken through this heat yet.
                clouds: () => clouds ? {
                    count: clouds.children.length,
                    layerY: +clouds.userData.layerY.toFixed(2),
                    top: +clouds.userData.top.toFixed(2),
                    gateY: +clouds.userData.gateY.toFixed(2),
                    punched: cloudPunched,
                } : null,
                seek: (m) => { g.riders[0].s = m; camFresh = true; return g.riders[0].s },
                // DEV QA (#8544): seek is s-only, and a hop fired before the
                // ground-snap starts from y=0 under the slope. place drops the
                // rider on the snow at a chosen speed so an air sequence can be
                // photographed mid-run (the offline brush proof needs the same).
                place: (m, v) => {
                    const r = g.riders[0]
                    r.s = m; r.x = 0; r.y = terrainY(g.course, m, 0); r.v = v
                    camFresh = true
                    return r.s
                },
                // DEV QA (#844): shove the rider across the valley-wall line so
                // the ground-step crash fires on the next tick, deterministically
                // (curve push can outrun the pad on a random line — the wipeout
                // gates must not depend on luck)
                nudgeWall: () => { const p = g.riders[0]; p.x = (p.x >= 0 ? 1 : -1) * 1.78; camFresh = true; return p.x },
                // DEV QA (#894): park the rider back on the centreline.
                center: () => { const p = g.riders[0]; p.x = 0; camFresh = true; return p.x },
                heat: (h) => { loadHeat(g, h); shownHeat = g.heat; setCourseVisuals(); return g.course.name },
                toAttract: () => { g = seatLattice(makeGame('race')); shownHeat = 0; poseOverride = null; setCourseVisuals(); setMode('attract') },
                prognose: () => {
                    if (g.end) return `already ${g.end}: ${g.why}`
                    const g2 = cloneGame(g)
                    let t = 0
                    while (!g2.end && t < 400000) { step(g2, decide(g2, g2.riders[0])); t++ }
                    return g2.end === 'win' ? `WINNABLE from here (${g2.mode}${g2.mode === 'race' ? ` heat ${g2.heat + 1}` : ''})` : `NOT winnable: ${g2.end} — ${g2.why}`
                },
            }
            mountDbg({
                title: 'SSX',
                getState: () => {
                    const p = g.riders[0]
                    return [
                        `${g.mode} heat ${g.heat + 1} ${g.course.name} phase ${g.phase} end ${g.end || '-'} tick ${g.tick}`,
                        `v ${p.v.toFixed(1)}  air ${p.air} (spin ${p.spin.toFixed(0)} flip ${p.flip.toFixed(0)})  tumble ${p.tumble}`,
                        `score ${p.score}  meter ${p.meter.toFixed(0)} chain x${p.chain + 1}  tricks ${p.tricksLanded} bails ${p.crashes}`,
                        `standings ${g.standings.join(',')}`,
                    ]
                },
                actions: [
                    { label: 'PROGNOSIS', run: () => window.__ssxTest.prognose() },
                    // #8164 item 3: the unlock lever, on the F1 panel like
                    // DoubleDragon's GIVE buttons.
                    { label: 'UNLOCK ALL', run: () => unlockLever(true) },
                    { label: 'RELOCK', run: () => unlockLever(false) },
                    // #9023: the venue levers beside the rider ones.
                    { label: 'UNLOCK VENUES', run: () => window.__ssxTest.unlockVenues() },
                    { label: 'RELOCK VENUES', run: () => window.__ssxTest.relockVenues() },
                    { label: 'FULL METER', run: () => { g.riders[0].meter = 100; return 'OVER armed — next takeoff doubles' } },
                    { label: 'BAIL ME', run: () => { g.riders[0].tumble = 60; return 'tumbling' } },
                    { label: 'TO FINISH', run: () => { g.riders[0].s = g.course.finish * DS - 60; return 'near the line' } },
                ],
            })
        }

        // #1473: production-safe feedback state (seed for replay), every build.
        exposeFeedbackState(() => ({
            tick: g.tick, score: g.riders[0].score, done: !!g.end,
            seed: g.seed, heat: g.heat, mode: g.mode,
        }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { delete window.__ssxTest; unmountDbg() }
            room.reset()
            if (ws) { try { ws.close() } catch { /* gone */ } }
            trickApi.current = null
            stickApi.current = null
            clearDebris()
            audioController.stopMusic()
            audioController.stopLoopWind()
            audioController.stopLoopNoise()
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('resize', resize)
            window.removeEventListener('pointerdown', onPointer)
            canvas.removeEventListener('pointerdown', onCanvasDown)
            window.removeEventListener('pointermove', onCanvasMove)
            window.removeEventListener('pointerup', onCanvasUp)
            window.removeEventListener('pointercancel', onCanvasUp)
            cancelAnimationFrame(raf)
            disposables.forEach((d) => { if (d.dispose) d.dispose() })
            spray.geo.dispose(); spray.pts.material.uniforms.uMap.value.dispose(); spray.pts.material.dispose()
            for (const gr of grooves) { gr.geo.dispose(); gr.mesh.material.dispose(); scene.remove(gr.mesh) }
            for (const t of trails) { t.geo.dispose(); t.mesh.material.dispose(); scene.remove(t.mesh) }
            for (const st of streaks) {
                if (!st) continue
                st.geo.dispose(); st.line.material.dispose(); st.cam.remove(st.line)
            }
            renderer.forceContextLoss()
            renderer.dispose()
            canvas.remove()
        }
    }, [setMode, venueForMode])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])
    const play = screen === 'play'
    const seatName = (seat) => (netUi && netUi.slot === seat ? 'YOU' : 'P' + (seat + 1))
    // #3108: in FULL type the shell pad carries the stick on the same
    // padState analog line this overlay feeds, so the game-side #894 stick
    // steps aside and the Sony cluster owns the left hand. STICK keeps it.
    const [padTypeUI, setPadTypeUI] = useState(() => currentPadType())
    useEffect(() => {
        const on = () => setPadTypeUI(currentPadType())
        window.addEventListener('retrogames:padtype', on)
        return () => window.removeEventListener('retrogames:padtype', on)
    }, [])
    // #3960 short chrome — the Safari-toolbar landscape (~283px tall) leaves no
    // room between the corner chrome strip and the pad bar. Below 420px of
    // height the HUD compacts: rank+clock share one tile, the WATCH pill rides
    // up under SPEED, and the trick row centers over the boost meter so no
    // tile ever sits under chrome, the pad, or another tile.
    const [compact, setCompact] = useState(() => window.matchMedia('(max-height: 419px)').matches)
    useEffect(() => {
        const mq = window.matchMedia('(max-height: 419px)')
        const on = (e) => setCompact(e.matches)
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [])
    // #11187 — the corridor pill's lift needs vertical room to land in. The
    // pill (44px) docks between the footer text's top (78px from the bottom:
    // the shell footer is bottom-anchored at 2rem + its 46px stack) and the
    // compact meter's bottom edge (top-anchored 7.75rem + 69px = 193px from
    // the top, i.e. h−193 from the bottom). That band exists from 321px of
    // height up — measured at 844×390: 6px above the footer text, 4px below
    // the TILT trick row, inside the pad-free corridor. Below it (the
    // Safari-toolbar 283px worst case) no bottom clears both — meter and
    // footer leave a 12px gap for a 44px pill — so the pill keeps the base
    // 2rem anchor there, unchanged.
    const [liftRoom, setLiftRoom] = useState(() => window.matchMedia('(min-height: 321px)').matches)
    useEffect(() => {
        const mq = window.matchMedia('(min-height: 321px)')
        const on = (e) => setLiftRoom(e.matches)
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [])
    // #11187 (scout r29, second measurement): the lift alone trades the footer
    // overlap for the pad-type chip. The cycler ("PAD · TILT ▸") bottom-docks
    // into the corridor on the TILT arm — measured 844×390 at x361..482,
    // y269..291, exactly where the lifted pill lands — while the FULL arm
    // top-docks it into the chrome band and it never comes near (#8898's
    // chipHome law). So the corridor follows the chip's home: while the chip
    // is bottom-docked the pill shifts to the clear sub-band right of it,
    // between chip and A/B cluster (27px / 24px gaps at 844×390; the chip gap
    // is width-invariant, the A/B gap tightens to ~8px at 812 wide). The
    // anchors are consts, not inline: inlining both ternaries pushed `!paused`
    // out of watchphonecheck's 600-char window around the pill.
    const chipDocked = useSyncExternalStore(subscribeChipDocked, getChipDocked)
    // scout r42 (#13346): the top-docked (FULL arm) corridor home moved
    // 4.5 → 10.5rem. The corridor strip is the only chrome-free band at
    // 844×390, but it is ALSO the rider's lane — the chase cam parks the
    // rider at screen centre, and at +4.5rem the pill read x438..550 with its
    // left edge 7px inside the rider's right edge (x445): every landscape
    // ride slid the hero under the pill. The rider↔GRAB gap (445..656) is the
    // one sub-band that is neither: at +10.5rem the pill reads x534..646 —
    // 89px clear of the rider, 10px of GRAB, 4px under the meter bar, the
    // footer/--sab law untouched. The TILT arm's bottom-docked chip keeps its
    // +9 sub-band (right of the chip, x510..622 — rider-clear already), and
    // below 321px of height the base 4.5 anchor stays (no lift room).
    const corridorLeft = `calc(50% + ${!chipDocked && liftRoom ? 9 : liftRoom ? 10.5 : 4.5}rem)`
    const corridorBottom = `calc(${liftRoom ? 5.25 : 2}rem + var(--sab, 0px))`
    // #7778 — touch portrait: the bottom band belongs to the pad, so the trick
    // meter rides below the WATCH pill instead of under the stick ring at
    // bottom-24 (it measured half-covered there). The min-height leg keeps
    // degenerate short portrait windows — where neither anchor fits — on the
    // bottom anchor. Landscape and desktop keep the bottom anchor untouched.
    const [tallPhone, setTallPhone] = useState(() => window.matchMedia('(orientation: portrait) and (min-height: 480px)').matches)
    useEffect(() => {
        const mq = window.matchMedia('(orientation: portrait) and (min-height: 480px)')
        const on = (e) => setTallPhone(e.matches)
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [])
    // #12989 residual 1 — ≤700px portrait: the FULL pad arm's band starts at
    // 283px on a 667px-tall viewport, and the meter cluster's caption + OVER!!
    // rows (each a glass chip above/below the bar) sank the bar onto the pad
    // chip row. Those two rows retire here; the bar alone — with its blink
    // moved onto the bar's own flash layer — stays the readout. The 700px leg
    // (not 667) covers 667–700px phones too; landscape and tall portrait keep
    // the full plate untouched. State so the blink follows the cluster's own
    // shape — the plate's OVER!! writer is inert while the bar is mounted.
    const [tinyPortrait, setTinyPortrait] = useState(() => window.matchMedia('(orientation: portrait) and (max-height: 700px)').matches)
    useEffect(() => {
        const mq = window.matchMedia('(orientation: portrait) and (max-height: 700px)')
        const on = (e) => setTinyPortrait(e.matches)
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [])
    // #9156 — the coach card rides a measured anchor, not a painted one. The
    // top band's bottom edge moves with compactness, banner wrap and the
    // safe-area inset, and every painted slot was tuned to the geometry it
    // was measured on: the 15% desktop slot landed ON the pop row at 720p
    // (band bottom ~158px vs 15% = 108px) and on the portrait phone (127px),
    // so the trick name painted through the instructor exactly when the game
    // teaches tricks. Measure the band's live bottom edge (ResizeObserver —
    // the band is layout-static per mode, so this fires on mode and safe-area
    // changes) and paint the card 8px under it; before the first measurement
    // the old compact anchor stands in.
    const bandRef = useRef(null)
    const [bandBottom, setBandBottom] = useState(0)
    useEffect(() => {
        const el = bandRef.current
        if (!el || typeof ResizeObserver === 'undefined') return undefined
        const ro = new ResizeObserver(() => setBandBottom(el.getBoundingClientRect().bottom))
        ro.observe(el)
        return () => ro.disconnect()
    }, [])
    // #9829 bullet 2 (follow-up): the badge's bottom edge is MEASURED, not
    // painted. The painted 1.5rem/1.75rem offset was tuned on the desktop
    // one-line pill; at 390px portrait the badge wraps to THREE lines (~60px
    // tall) and the venue/heat line still rode under it. useLayoutEffect
    // measures the live badge before paint — the band never paints over it
    // for a frame — and the band docks 8px under the measured edge (the
    // painted offset stands in only before the first measurement). The coach
    // card's 8px-under-band anchor re-measures on the same flips: the band's
    // move is position-only, which the ResizeObserver (size only) never
    // fires for.
    const badgeRef = useRef(null)
    const [badgeBottom, setBadgeBottom] = useState(0)
    useLayoutEffect(() => {
        if (!watching) { setBadgeBottom(0); return }
        const el = badgeRef.current
        if (el) setBadgeBottom(el.getBoundingClientRect().bottom)
    }, [watching])
    useEffect(() => {
        if (bandRef.current) setBandBottom(bandRef.current.getBoundingClientRect().bottom)
    }, [watching, badgeBottom])
    // #9283 item 2: the pay ceremony speaks. The sheet opens with the run's
    // medal and rank walk — a tier-aware sting, then the rank-up swell after
    // it (payCues, pure in progress.js) — scheduled once per sheet through
    // the house controller. The ref guard keeps StrictMode's double effect
    // (and any re-render holding the same sheet) from paying twice.
    const paidRef = useRef(null)
    useEffect(() => {
        if (!result || paidRef.current === result) return
        paidRef.current = result
        for (const c of payCues({ medal: result.medal, rankUp: result.rankUp })) {
            if (c.kind === 'sweep') audioController.playSweep(c.freq, c.to, c.dur, c.type, c.vol, null, c.delay)
            else audioController.playTone(c.freq, c.dur, c.type, c.vol, c.delay)
        }
    }, [result])
    // #8002 item 3 — short landscape: the bottom band belongs to the pad, the
    // stick ring and the rider's corridor (the chase cam puts the rider
    // low-centre, exactly where a bottom-centre meter measured over the
    // action at 844x390). Compact lifts the meter into the right column
    // under SPEED — the same stack language portrait (#7778) uses — and
    // leaves the portrait and desktop anchors untouched.
    // #12969 scout r40: the portrait anchor's fixed 16rem sat IN the centre
    // card band — the GO! banner (top 34%, ~96px tall) and the warmup
    // instructor card (bandBottom+8, up to ~120px on the 11rem cap) both
    // reached down into it, and the meter bar painted across their middle
    // line on every phone run (measured: GO! X meter 173x38 at 390x844).
    // The meter now takes the LATER of the two floors: the centre band's
    // bottom edge + 4px (never paint a card) and the pad band's top + 4px
    // (--vcpad-h, so every pad arm is honoured; the band's top margin is
    // dead space, which is where the cluster lands on a tall phone). On a
    // <=667px portrait the FULL pad band inverts the free window and the
    // cluster can have neither cleanly — recorded as a residual in the
    // game's README, not papered over here.
    // #12989 residual 2 — landscape WATCH: while the prover rides, the HEAT
    // band yields under the WATCHING badge, and that yielded row (score ·
    // mode · rank/clock) drops into the right column's meter slot — the
    // cluster plate measured painting over the rank/clock chip at 844x390
    // (meter [576,124 256x69] X rank [573,127 60x21], lane scratch
    // /tmp/forge/scratch/studio/20261231-220046/watchrects.mjs). Normal
    // landscape measures clean — the right column holds SPEED above the
    // cluster — so the collision is watch-mode-only. In watch at compact
    // height the cluster takes the left column, in the same bar-only
    // readout residual 1 shipped: caption + OVER!! rows retire, the bar and
    // its blink stay. The left strip under the badge is the one window where
    // nothing yields, no card rides down and no pad reaches (measured: badge
    // bottom 108, heat chip left edge 299, PUNCH row top 205).
    const barOnly = tinyPortrait || (compact && watching && !twoP)
    // w-40 for the watch-left bar: the yielded band row's left edge measures
    // x211 at 844x390 (SCORE chip), so a w-64 bar (x12-268) clipped it by
    // 57px; x12-172 clears it by 39px. Residual 1's portrait bar keeps w-64.
    const meterW = compact && watching && !twoP ? 'w-40' : 'w-64'
    const meterAnchor = TOUCH && tallPhone
        ? padTypeUI === 'stick'
            ? {
                cls: 'left-1/2 -translate-x-1/2',
                style: {
                    // #13345: the stick arm's --vcpad-h band top IS the stick's
                    // own top (VirtualControls' fixed-sibling scan counts the
                    // ring), and the shared top anchor parked the meter's top
                    // 4px BELOW that line — the ring painted over the meter's
                    // left half at every portrait size (measured 390x844:
                    // stick [24,580 128x128] X meter [67,584 256x69], and the
                    // same shape at 375x667 / 430x932 / 320x568). Bottom-anchor
                    // on the published band instead: the meter grows upward,
                    // 4px clear of the ring at all four widths, and its top
                    // (288-595 measured) keeps the #7778 watch-pill margin.
                    // Full/tilt keep the top anchor byte-for-byte — the full
                    // arm's band is tall enough that its first term always
                    // wins there, which is why this never surfaced before.
                    bottom: 'calc(var(--vcpad-h, 15rem) + 0.25rem)',
                },
            }
            : {
                cls: 'left-1/2 -translate-x-1/2',
                style: {
                    top: 'max(calc(34% + 6rem + 0.25rem + var(--sat, 0px)), calc(100% - var(--vcpad-h, 15rem) + 0.25rem))',
                },
            }
        : compact && watching && !twoP
            ? { cls: '', style: { top: 'calc(7.25rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px))' } }
            : compact
            ? { cls: '', style: { top: 'calc(7.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' } }
            // #9022: 2P pulls the meter into P1's half — the screen's center
            // is the split line, where a centered bar is half-read by each.
            : { cls: twoP ? 'left-1/4 -translate-x-1/2 bottom-24' : 'left-1/2 -translate-x-1/2 bottom-24', style: undefined }

    return (
        <>
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0" />

            {/* #9170 gate law: React `screen` (setMode) is the ONE owner of both
                this wrapper's opacity and the attract card's mount gate below —
                they cannot disagree inside a render, and the 300 ms crossfade can
                never meet those chips: over → attract is held 900 ms on BOTH the
                key and pointer paths, so this wrapper is fully faded before the
                chips ever mount. One owner, two followers. */}
            <div className={`absolute inset-0 pointer-events-none font-mono transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* #911: the crevasse flash — the hole hits like an event */}
                <div ref={setHud('flash')} className="absolute inset-0 bg-cyan-100" style={{ opacity: 0, mixBlendMode: 'screen' }} />
                {/* #8922: the HUD chrome speaks one language — /60 glass with
                    light text, the select-card language — so it reads over day
                    snow AND night snow; /45 composited to mid-grey by day and
                    hid any inherited dark text at night. */}
                {!compact && (
                    <div data-hud="score" className="absolute left-3 bg-black/60 border border-cyan-300/30 rounded px-3 py-1.5 text-cyan-50" style={{ top: 'calc(4.75rem + var(--sat, 0px))' }}>
                        <div className="text-[9px] tracking-widest opacity-70">SCORE</div>
                        <div ref={setHud('score')} className="text-2xl font-black text-yellow-200 leading-6">0</div>
                        <div ref={setHud('mult')} className="text-sm font-bold text-orange-300" style={{ opacity: 0.35 }}>x1</div>
                        {/* scout round 41 (#13226): the stance tag under the bank */}
                        <div ref={setHud('back')} className="text-[9px] font-bold tracking-widest text-fuchsia-300" style={{ opacity: 0 }}>SWITCH</div>
                    </div>
                )}
                {/* #9022: the shared top band rides P1's half in 2P (the split
                    line belongs to nobody's HUD); solo keeps screen center.
                    #9829 bullet 2: while the prover rides, the band yields its
                    slot to the WATCHING badge — the badge keeps its #1624
                    mid-top place and the band docks 8px under the badge's
                    MEASURED bottom edge (useLayoutEffect, above), so the
                    venue/heat line reads on every geometry — the painted
                    1.5rem/1.75rem offset only stands in before the first
                    measurement. */}
                <div ref={bandRef} className={`absolute -translate-x-1/2 text-center ${twoP ? 'left-1/4' : 'left-1/2'}`} style={{ top: watching && badgeBottom > 0 ? `${badgeBottom + 8}px` : `calc(${compact ? '4.5rem' : '4.75rem'} + var(--sat, 0px) + ${watching ? (compact ? '1.75rem' : '1.5rem') : '0rem'})` }}>
                    <div className={`flex items-center justify-center ${compact ? 'gap-2' : 'flex-col'}`}>
                        {compact && (
                            /* #3960 short chrome — score rides the heat strip; the
                               left band belongs to the tilt stick, which has no room
                               to share it with a tile at toolbar height. */
                            <div data-hud="score" className="bg-black/60 border border-cyan-300/30 rounded px-2 py-0.5 text-cyan-50 whitespace-nowrap">
                                <span className="text-[9px] tracking-widest opacity-70">SCORE </span>
                                <span ref={setHud('score')} className="text-sm font-black text-yellow-200">0</span>
                                <span ref={setHud('mult')} className="ml-1 text-[10px] font-bold text-orange-300" style={{ opacity: 0.35 }}>x1</span>
                                {/* scout round 41 (#13226): the stance tag in the strip */}
                                <span ref={setHud('back')} className="ml-1 text-[9px] font-bold text-fuchsia-300" style={{ opacity: 0 }}>SWITCH</span>
                            </div>
                        )}
                        <div data-hud="heat" ref={setHud('heat')} className={`bg-black/60 border border-cyan-300/30 rounded px-3 ${compact ? 'py-0.5 text-[10px]' : 'py-1 text-[11px]'} tracking-widest text-cyan-100`}>HEAT 1/3</div>
                        {/* #3960 short chrome — rank and clock ride the heat strip
                            so the right column holds only SPEED + WATCH and clears
                            the pad bar. */}
                        {compact && (
                            <div data-hud="rank" className="bg-black/60 border border-cyan-300/30 rounded px-2 py-0.5 text-[10px] tracking-widest text-cyan-100 whitespace-nowrap" ref={setHud('rank')}>P1/6 <span ref={setHud('clock')} className="opacity-90">0:00</span></div>
                        )}
                    </div>
                    <div ref={setHud('pop')} className="mt-2 text-xl font-black text-fuchsia-300 transition-opacity duration-300" style={{ opacity: 0, textShadow: '0 0 14px #f0f, 2px 2px 0 #000' }} />
                    {/* #9364: the air line was the one HUD voice with no plate —
                        pale cyan ink straight on a bright sky/snow, the least
                        readable text in the game precisely when a trick is live.
                        It now wears the same plate language as SCORE/SPEED/HEAT
                        (bg-black/60 + cyan/30 border); inline-block keeps the
                        plate hugging the variable-length trick name. The plate
                        darkens chrome only — the dusk law (#6911/#8928, slope
                        brightest) is untouched. */}
                    {/* #10614 gap 3: the manual tag rides the air line — #3901
                        pays a held edge at the landing tick, a combo state the
                        player could not see; the tag makes the window readable
                        before touchdown (dim) and the hold live (amber). */}
                    <div className="mt-1 flex items-center gap-1">
                        <div ref={setHud('air')} className="inline-block bg-black/60 border border-cyan-300/30 rounded px-2 py-0.5 text-xs tracking-[0.35em] text-cyan-200 transition-opacity duration-150" style={{ opacity: 0 }}>A I R</div>
                        <span ref={setHud('airManual')} className="inline-block bg-black/60 border border-amber-300/40 rounded px-1.5 py-0.5 text-[9px] font-bold tracking-widest text-amber-200 transition-opacity duration-150" style={{ opacity: 0 }}>MANUAL</span>
                    </div>
                </div>
                {/* #9022: the countdown banners each sit in their OWN half in
                    2P — a banner on the split line is half-read by each
                    player; solo keeps the one centered banner. */}
                <div ref={setHud('count')} data-hud="count" className={`absolute top-[34%] -translate-x-1/2 text-8xl font-black italic text-yellow-300 transition-opacity duration-100 ${twoP ? 'left-1/4' : 'left-1/2'}`} style={{ opacity: 0, textShadow: '0 0 26px rgba(0,0,0,0.9), 4px 4px 0 #b0147a' }} />
                {twoP && (
                    <div ref={setHud('count2')} data-hud="count2" className="absolute top-[34%] left-3/4 -translate-x-1/2 text-8xl font-black italic text-yellow-300 transition-opacity duration-100" style={{ opacity: 0, textShadow: '0 0 26px rgba(0,0,0,0.9), 4px 4px 0 #b0147a' }} />
                )}
                {/* #8002 item 5: the instructor — the warmup's voice rides a
                    card of its own under the top band, where nothing else lives.
                    #8543: compact landscape GROWS the top band (three chips in
                    one row plus the pop/air rows and the right column's meter),
                    so a painted slot painted the card over the banner and the
                    SCORE/mode chips at 844x390. #9156: the slot is measured,
                    not painted — the band's live bottom edge (ResizeObserver)
                    plus an 8px gap carries the card on every geometry, so the
                    trick pop (which lives IN the band) and the card can never
                    share pixels; the pre-measurement fallback is the old
                    compact anchor, then 15%. */}
                {/* #8803: portrait shrink-to-fit caps the card at half the
                    viewport (390w -> 195px, right edge 292.5) — WebKit's rank
                    chip measures 2px wider than Chrome's (x291 vs x293), so
                    the card's right edge landed on it. The tallPhone cap
                    (176px, measured: same 4-line wrap, right edge 283) clears
                    the chip by 8px and the meter (y256) by 31px. */}
                <div data-hud="coach" ref={setHud('coach')} className="absolute left-1/2 -translate-x-1/2 max-w-[92%] text-center pointer-events-none transition-opacity duration-300" style={{ opacity: 0, top: bandBottom ? `${bandBottom + 8}px` : compact ? 'calc(11rem + var(--sat, 0px))' : '15%', maxWidth: tallPhone ? '11rem' : undefined }}>
                    <div className="bg-black/60 border border-cyan-300/40 rounded px-4 py-2">
                        <div className="text-[8px] tracking-[0.35em] text-cyan-300/70 mb-0.5">INSTRUCTOR</div>
                        <div ref={setHud('coachText')} className="text-[11px] tracking-widest text-cyan-50" />
                    </div>
                </div>
                {/* #9022: in 2P the speed column joins P1's half (stacked under
                    the score card) — the screen's right edge is P2's viewport,
                    and P1's speed there reads as P2's. */}
                <div data-hud="speed-col" className={`absolute text-right ${twoP ? 'left-3' : 'right-3'}`} style={{ top: twoP ? 'calc(10.75rem + var(--sat, 0px))' : 'calc(4.75rem + var(--sat, 0px))' }}>
                    {/* #8922: these three carried no text colour at all — they
                        inherited the page default (black), which only read because
                        /45 glass composited to mid-grey over day snow; over night
                        snow the same glass is near-black and speed/place/clock
                        vanished. Light text on /60 glass reads in both. */}
                    <div data-hud="speed" className={`bg-black/60 border border-cyan-300/30 rounded text-cyan-50 ${compact ? 'px-2.5 py-1' : 'px-3 py-1.5'}`}>
                        <div className={`tracking-widest opacity-70 ${compact ? 'text-[8px]' : 'text-[9px]'}`}>SPEED</div>
                        <div ref={setHud('speed')} className={`font-black ${compact ? 'text-xl leading-5' : 'text-2xl leading-6'}`}>0<span className="text-[10px]"> km/h</span></div>
                    </div>
                    {!compact && (
                        <>
                            <div data-hud="rank" className="mt-1 bg-black/60 border border-cyan-300/30 rounded px-3 py-1 text-sm text-cyan-100" ref={setHud('rank')}>P1/6</div>
                            <div data-hud="clock" className="mt-1 bg-black/60 border border-cyan-300/30 rounded px-3 py-1 text-sm text-cyan-100" ref={setHud('clock')}>0:00</div>
                        </>
                    )}
                </div>
                {twoP && (
                    /* #9022: couch 2P — seat 2's strip rides the top of the
                        RIGHT half: the same /60 glass as P1's chips, one row
                        (score · rank · speed), P2 in fuchsia so the seat is
                        named at a glance. syncHud writes it from riders[1]. */
                    <div data-hud="p2strip" className="absolute bg-black/60 border border-cyan-300/30 rounded px-3 py-1.5 text-cyan-50 flex items-center gap-3" style={{ top: 'calc(4.75rem + var(--sat, 0px))', left: 'calc(50% + 0.75rem)' }}>
                        <div className="text-[10px] tracking-widest text-fuchsia-300 font-black">P2</div>
                        <div>
                            <div className="text-[9px] tracking-widest opacity-70">SCORE</div>
                            <div ref={setHud('score2')} className="text-xl font-black text-yellow-200 leading-5">0</div>
                        </div>
                        <div ref={setHud('rank2')} className="text-sm font-bold text-cyan-100">P1/6</div>
                        <div>
                            <div className="text-[9px] tracking-widest opacity-70">SPEED</div>
                            <div className="text-xl font-black leading-5"><span ref={setHud('speed2')}>0</span><span className="text-[10px]"> km/h</span></div>
                        </div>
                    </div>
                )}
                {twoP && (
                    /* #9986 scout round 11: seat 2's key law — the left-half
                        cluster P2 rides (W tuck, A/D steer, S scrub, F jump,
                        G boost, H grab, B invert, Q/E flips; round 24 adds
                        R punch) existed only in
                        the inp2 comment: the chip names the toggle, the strip
                        names the seat, the coach card is warmup-only (and 2P
                        skips warmup). One compact glass under the strip, on
                        P2's own half, so the second driver can check mid-run
                        without stealing P1's pause — whose controls are P1's.
                        Anchored left+right inside the right half so narrow
                        desktops wrap it to two lines instead of bleeding. */
                    <div data-hud="p2keys" className="absolute bg-black/60 border border-fuchsia-300/40 rounded px-3 py-1 text-[9px] tracking-[0.2em] text-fuchsia-100/90 text-center" style={{ top: 'calc(7.75rem + var(--sat, 0px))', left: 'calc(50% + 0.75rem)', right: '0.75rem' }}>
                        P2 · A/D STEER · W TUCK · S SCRUB · F JUMP · G BST · H GRAB · B INV · Q/E FLIP · R PUNCH
                    </div>
                )}
                {/* #7778 touch portrait: the bottom anchor sat under the stick
                    ring and measured half-covered; the pad owns the bottom band
                    there, so the meter rides below the WATCH pill instead.
                    #8002 item 3: compact landscape lifts it into the right
                    column under SPEED — the bottom band is pad + rider there. */}
                <div data-hud="meter" className={`absolute ${meterW} ${meterAnchor.cls}`} style={meterAnchor.style}>
                    {barOnly ? (
                        /* #12989 residual 1: ≤700px portrait — the FULL pad arm's
                            band starts at 283px on a 667px-tall viewport and the
                            caption + OVER!! rows sank the bar onto the pad chip
                            row. Those rows retire; the bar alone reads the meter,
                            with its full-meter blink on its own flash layer.
                            #12989 residual 2: landscape WATCH rides the same
                            readout in the left column — the yielded band row owns
                            the right column there while the prover rides. */
                        <div className="h-3 rounded bg-black/50 border border-cyan-300/30 overflow-hidden relative">
                            <div ref={setHud('meterFill')} className="h-full bg-gradient-to-r from-cyan-400 to-fuchsia-400" style={{ width: '0%' }} />
                            <div ref={setHud('meterBar')} className="absolute inset-0 bg-yellow-300/70" style={{ opacity: 0 }} />
                        </div>
                    ) : (
                        <>
                            {/* #7588: the pill was unlabeled — the caption says what fills
                                it and what it is for. Compact drops the meter a step so
                                the caption never collides with the centered trick row. */}
                            {/* #8922: the caption was light text on bare snow — ~2:1 over
                                day snow and all but gone. It rides the same /60 glass as
                                the chips now, so it reads in both themes. */}
                            <div className="text-center mb-1">
                                {/* #9880: status is not teaching — the suffix retires on the
                                    player's first thrown OVER (syncHud fades it, then the pill
                                    collapses to the status word). The warmup instructor already
                                    teaches the meter, and the blinking OVER!! proves it live;
                                    the status word never leaves — it labels the bar. */}
                                <span className="inline-block bg-black/60 border border-cyan-300/30 rounded px-2 py-0.5 text-[9px] tracking-[0.25em] text-cyan-100">TRICK METER<span ref={setHud('meterTeach')} className="transition-opacity duration-700"> · FULL ARMS OVER</span></span>
                            </div>
                            <div className="h-3 rounded bg-black/50 border border-cyan-300/30 overflow-hidden">
                                <div ref={setHud('meterFill')} className="h-full bg-gradient-to-r from-cyan-400 to-fuchsia-400" style={{ width: '0%' }} />
                            </div>
                            {/* #10264: the arm label was bare yellow text on raw snow —
                                the one HUD chip without a plate, ~1.2:1 on day snow, and
                                the one the player must catch mid-run. Same /60 glass as
                                the #8922 caption above; the blink is syncHud's opacity,
                                untouched. */}
                            <div className="text-center mt-1">
                                <span ref={setHud('meterFull')} className="inline-block bg-black/60 border border-yellow-300/40 rounded px-2 py-0.5 text-xs font-black tracking-widest text-yellow-300" style={{ opacity: 0 }}>OVER!!</span>
                            </div>
                        </>
                    )}
                </div>
                {/* #10430: seat 2's own plate — the right half's strip mirrored
                    score/rank/speed, but the meter, the readout the whole OVER
                    economy lives on, had no seat-2 node: the second driver
                    could never see their own fill or the OVER!! blink. Mirrors
                    P1's markup with its own setHud keys and its own teach latch
                    (meterTeach2Ref), anchored at the right half's centre — the
                    mirror of P1's 2P anchor. No compact branch: 2P is a
                    fine-pointer law (#9022), the bottom band's only competitor
                    is the touch pad (#7588), and a keyboard seat never mounts
                    one — P1's compact lift is its own quirk, not a law seat 2
                    inherits. */}
                {twoP && (
                    <div data-hud="meter2" className="absolute w-64 left-3/4 -translate-x-1/2 bottom-24">
                        <div className="text-center mb-1">
                            <span className="inline-block bg-black/60 border border-cyan-300/30 rounded px-2 py-0.5 text-[9px] tracking-[0.25em] text-cyan-100">TRICK METER<span ref={setHud('meterTeach2')} className="transition-opacity duration-700"> · FULL ARMS OVER</span></span>
                        </div>
                        <div className="h-3 rounded bg-black/50 border border-cyan-300/30 overflow-hidden">
                            <div ref={setHud('meterFill2')} className="h-full bg-gradient-to-r from-cyan-400 to-fuchsia-400" style={{ width: '0%' }} />
                        </div>
                        <div className="text-center mt-1">
                            <span ref={setHud('meterFull2')} className="inline-block bg-black/60 border border-yellow-300/40 rounded px-2 py-0.5 text-xs font-black tracking-widest text-yellow-300" style={{ opacity: 0 }}>OVER!!</span>
                        </div>
                    </div>
                )}
                {/* #7588: the heat-end interlude — the field rides out while the
                    standings breathe; the table shows where the finish counts. */}
                {heatEndUi && (
                    <div data-heatend="1" className="absolute inset-0 flex items-center justify-center">
                        <div className="bg-black/75 border border-cyan-300/40 rounded-lg px-6 py-4 text-center font-mono text-cyan-50 min-w-64">
                            <div className="text-[10px] tracking-[0.3em] text-cyan-300/80 mb-1">HEAT {heatEndUi.heat + 1}/{HEATS} — STANDINGS</div>
                            {/* #12528: the card carries three places in three scopes — the
                                yellow line is THIS HEAT's place, the rows below are the
                                cumulative tourney book, the footer is the cut law's verdict.
                                One card, one reader, three numbers that agree only inside
                                their own scope: each quantity names its scope now. */}
                            <div className="text-sm font-bold text-yellow-300 mb-2">THIS HEAT · YOU FINISHED P{heatEndUi.place} · +{PLACE_PTS[Math.min(5, heatEndUi.place - 1)]} PTS · {fmtTime(heatEndUi.t / 60)}</div>
                            <div className="text-[9px] tracking-widest text-cyan-200/50 mb-1">TOURNEY · CUMULATIVE POINTS</div>
                            {heatEndUi.rows.map((row, i) => (
                                <div key={row.name} className={`flex items-baseline gap-2 text-xs leading-5 ${row.you ? 'text-yellow-300 font-bold' : 'text-cyan-100'}`}>
                                    <span className="w-5 text-right opacity-60">P{i + 1}</span>
                                    <span className="w-16 text-left" style={{ color: row.you ? undefined : `#${row.color.toString(16).padStart(6, '0')}` }}>{row.name}</span>
                                    <span className="ml-auto tabular-nums">{row.pts}</span>
                                </div>
                            ))}
                            <div className="mt-2 text-[9px] tracking-widest text-cyan-200/50">{heatEndUi.cut ? `CUT · OUT OF THE CIRCUIT — P${heatEndUi.cut.place} DOES NOT ADVANCE` : heatEndUi.heat + 1 >= HEATS ? 'THE FIELD RIDES OUT — TOURNEY DECIDES' : 'NEXT HEAT LOADING…'}</div>
                        </div>
                    </div>
                )}
                {/* #8002 item 5: the WARMUP COMPLETE card — the practice-line
                    beat; the session's first race chains off it. */}
                {warmUi && (
                    <div data-warm="1" className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="bg-black/75 border border-cyan-300/40 rounded-lg px-6 py-4 text-center font-mono text-cyan-50 min-w-64">
                            <div className="text-sm font-black tracking-[0.3em] text-yellow-300 mb-2">WARMUP COMPLETE</div>
                            <div className="text-xs text-cyan-100">{warmUi.tricks} TRICKS · {warmUi.crashes} BAILS · {warmUi.score} PTS</div>
                            <div className="mt-2 text-[9px] tracking-widest text-cyan-200/60">HEAT 1 AHEAD — NOTHING FROM THIS RIDE IS BANKED</div>
                        </div>
                    </div>
                )}
            </div>

            {/* #1055: while the shared room is up the attract SCENE keeps running
                under the scrim, but the card text yields to the lobby. */}
            {screen === 'attract' && !(netUi && netUi.role) && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <h1 className="text-6xl font-black italic mb-6" style={{ color: '#fff', textShadow: '4px 0 0 #b0147a, -4px 0 0 #1490b0, 0 12px 30px #000' }}>SSX</h1>
                    {/* #9170: the OVER!! line is this card's DESIGNED echo — aPop's
                        gate is OVER!!-specific on purpose: the attract card carries
                        the ride's headline trick in the pop row's own type. It is
                        not play-HUD bleed (that frame shows no HUD tiles, and the
                        play HUD carries no hint line — the hint lives only in
                        MESSAGES above). Shot-verified frame ssx-08 read as bleed
                        because the echo borrows the pop row's paint. */}
                    <span ref={setHud('aPop')} data-apop="1" className="block mb-4 text-2xl font-black italic text-yellow-300 transition-opacity duration-200" style={{ opacity: 0, textShadow: '0 0 18px #f0f, 3px 3px 0 #000' }} />
                    <AttractMessage className="mb-6 text-cyan-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-yellow-300">{PRESS}</p>
                    {/* #8002: mode select was keyboard-only — the pad dispatches Space,
                        which starts RACE, so a phone player could not reach
                        SHOWOFF/FREERIDE at all (FORGE-a's bullet on this issue). The
                        chip row dispatches the same keydowns the number keys use, so
                        audio unlock and mode mapping stay one code path (onDown);
                        tap-anywhere still drops into RACE. The row's stopPropagation
                        keeps a chip's tap from also firing the window's tap-to-start.
                        Item 2 verdict: the phone half was a reachability gap (#8046);
                        the billing gap stands on desktop — "PRESS 2 SHOWOFF" lived only
                        as one of seven rotating attract messages while any key dropped
                        the player into RACE, and the original gave Tricky equal billing
                        in its mode select. The row now rides every screen: desktop
                        chips carry the number-key billing (1 RACE · 2 SHOWOFF ·
                        3 FREERIDE). Any-key-or-tap still starts RACE — the law is
                        untouched, the modes are just finally on the card. */}
                    <div className="flex gap-2 mt-3 pointer-events-auto" onPointerDown={(e) => e.stopPropagation()}>
                        {[['1', 'RACE', 'Space'], ['2', 'SHOWOFF', 'Digit2'], ['3', 'FREERIDE', 'Digit3']].map(([key, label, code]) => {
                            // #11673: the lit chip is the pending pick — a
                            // phone player taps SHOWOFF and SEES it lit before
                            // tap-anywhere commits; desktop keeps its number
                            // billing on the same chip.
                            const picked = pendModeUi === (code === 'Digit2' ? 'showoff' : code === 'Digit3' ? 'freeride' : 'race')
                            return (
                                <button key={code} type="button"
                                    className={`px-3 py-1.5 rounded border font-mono font-bold text-[11px] tracking-widest active:bg-cyan-300/25 ${picked ? 'border-cyan-300 bg-cyan-300/25 text-white' : 'border-cyan-300/40 bg-black/45 text-cyan-100'}`}
                                    onPointerDown={() => { if (screenRef.current === 'attract') pickMode(code) }}>
                                    {TOUCH_PAD ? label : `${key} ${label}`}
                                </button>
                            )
                        })}
                    </div>
                    <span className="block mt-2 text-xs text-cyan-200/50 tracking-widest">Y — WATCH THE PROVEN ROUTE</span>
                </div>
            )}

            {screen === 'select' && (
                /* #8002 item 4 — the character select. The original opened on a
                   rider pick: eight riders (#9024 — the cabinet wore eight),
                   three classes, each with its own statistics. The cards reuse
                   the HUD tile language (black glass, cyan border, mono type)
                   and the stat bars read the roster's real multipliers.
                   Desktop browses with ← → and rides with Space/Enter (Esc
                   backs out); a phone taps a card once — tap IS browse +
                   ride. The picked card rides every start of the session;
                   seat 0's neutral all-rounder is the default, so the
                   unpicked flow is untouched. */
                <div data-screen="select" className="absolute inset-0 z-20 pointer-events-auto bg-black/70 overflow-y-auto px-3 font-mono">
                    {/* #10135 — the #9034 cure on the select column: the outer
                        scrolls, the inner centers. justify-center on an
                        overflow-visible box clipped the header off-screen on a
                        landscape phone (511px of content in a 390px box,
                        measured by rect probe: header at −60, 2P chip + hint
                        below the fold) and overflow visible cannot scroll —
                        unreachable in both directions. min-h-full centers when
                        it fits (desktop and portrait unchanged) and the outer
                        scrolls on a short phone instead of clipping. Same
                        shape as the result sheet (#9034); one wrapper div, one
                        precedent. */}
                    <div className="min-h-full flex flex-col items-center justify-center gap-2">
                        {/* #8639 scout (slot a): the select is a one-way door on a
                            phone — the card tap IS browse + ride (#8046), so the
                            pick commits the run and the screen carried no other
                            control. This chip is the cancel the desktop leg gets
                            from Esc, in the screen's own tile language, on every
                            platform; same law, back to the title, sim untouched.
                            top-20, not top-14: the arcade chrome's fixed z-[60]
                            pills own the left edge (ARCADE y12-41, FEEDBACK
                            y44-73 at 390px) and this z-20 chip sat underneath
                            them — a player's tap opened FEEDBACK instead of
                            leaving (prod probe, #8639 follow-up). */}
                        <button type="button" data-screen-back="1"
                            onPointerDown={(e) => { e.stopPropagation(); setMode('attract') }}
                            className="pointer-events-auto absolute left-3 top-20 rounded border border-cyan-300/30 bg-black/60 px-3 py-1.5 text-[10px] tracking-[0.25em] text-cyan-200/80 transition-colors hover:border-cyan-300/60 hover:text-cyan-50">
                            ← BACK
                        </button>
                        <div className="text-[10px] tracking-[0.4em] text-cyan-300/80">CHARACTER SELECT</div>
                        <div className="text-2xl font-black tracking-widest text-yellow-300" style={{ textShadow: '2px 2px 0 #000' }}>{ROSTER[selIdx].name}</div>
                        <div className="text-[10px] tracking-[0.3em] text-cyan-200/70">{ROSTER[selIdx].klass}</div>
                        {/* #9002 scout: the career line — the rank the XP walked and
                            the medal tally, so the select wears what the mountain
                            keeps (the original's select showed the rider's standing). */}
                        <div data-career-line="1" className="text-[10px] tracking-[0.25em] text-cyan-200/80">
                            RANK {rankFor(career.xp)} · GOLD {career.medals.GOLD} · SILVER {career.medals.SILVER} · BRONZE {career.medals.BRONZE}
                        </div>
                        {/* #8002 item 4 stage 2 — the ladder on the header: a
                            locked seat names its gate, the way the select teaches
                            the earn law without a menu. */}
                        {!unlocked.includes(selIdx) && (
                            <div className="text-[10px] tracking-[0.2em] text-yellow-300" style={{ textShadow: '1px 1px 0 #000' }}>LOCKED — EARN: {ROSTER[selIdx].earn}</div>
                        )}
                        {/* #9023: the secret venue row — the pending mode's earned
                            spine, in the select's own tile language. Locked it wears
                            ??? and the gate it demands (the teaser, the way the
                            locked cards tease); earned it toggles the ride onto the
                            venue — ↑↓ on a keyboard, a tap on a phone (the 2P
                            chip's path). Race has no venue, so the row hides and
                            the keys idle. */}
                        {(() => {
                            const v = venueForMode(pendingModeRef.current)
                            if (!v) return null
                            const owned = venues.includes(v.id)
                            const on = venueOn && owned
                            return (
                                <button type="button" data-venue={v.id} data-locked={owned ? undefined : '1'} data-on={on ? '1' : undefined}
                                    onPointerDown={(e) => { e.stopPropagation(); toggleVenueRef.current?.() }}
                                    className={`pointer-events-auto mt-1 rounded border px-3 py-1.5 text-[10px] tracking-[0.25em] transition-colors ${!owned ? 'border-cyan-300/15 bg-black/60 text-cyan-200/40' : on ? 'border-yellow-300 bg-cyan-950/80 text-yellow-200' : 'border-cyan-300/30 bg-black/60 text-cyan-200/80 hover:border-cyan-300/60 hover:text-cyan-50'}`}>
                                    {owned ? `SECRET VENUE · ${v.name} · ${on ? 'ON' : 'OFF'} · ↑↓` : `??? SECRET VENUE · EARN: ${v.earn}`}
                                </button>
                            )
                        })()}
                        {/* #11045 scout round 26: the board rack — the original
                            strapped a board on before the drop and the type moved
                            the ride (Prima's guide: Freestyle for routes with
                            sudden turns and trick lines, Alpine for the quick
                            downhill, BX between). Three tiles in the select's own
                            language: the pick wears the yellow border, a locked
                            one wears ??? and the rank that opens it (the original's
                            rank ladder opened boards). B cycles on a keyboard, a
                            tap picks on a phone — the venue chip's path. The bars
                            on the picked card read the board-stacked stats, so the
                            rack's promise is visible before the drop. */}
                        <div className="flex items-center justify-center gap-2 mt-1">
                            {BOARDS.map((b) => {
                                const open = rankIdx >= b.gate
                                const on = open && board === b.id
                                return (
                                    <button key={b.id} type="button" data-board={b.id} data-locked={open ? undefined : '1'} data-on={on ? '1' : undefined}
                                        onPointerDown={(e) => { e.stopPropagation(); if (open) pickBoard(b.id); else refuseRef.current?.() }}
                                        className={`pointer-events-auto rounded border px-3 py-1.5 text-[10px] tracking-[0.25em] transition-colors ${!open ? 'border-cyan-300/15 bg-black/60 text-cyan-200/40' : on ? 'border-yellow-300 bg-cyan-950/80 text-yellow-200' : 'border-cyan-300/30 bg-black/60 text-cyan-200/80 hover:border-cyan-300/60 hover:text-cyan-50'}`}>
                                        {open ? b.label : `??? · OPENS AT ${RANKS[b.gate]}`}
                                    </button>
                                )
                            })}
                        </div>
                        <div className="text-[9px] tracking-[0.25em] text-cyan-200/60 mt-1">
                            {`BOARD RACK · ${boardById(board)?.blurb || ''} · ${FINE_POINTER ? 'B CYCLES' : 'TAP PICKS'}`}
                        </div>
                        {/* #8164 item 1 — the phone leg: the cards cannot fit one
                            390px row, and an accidental wrap made the locked cards
                            taller than their neighbours so the LOCKED — EARN text
                            crowded the stat bars. On a phone the ladder is a
                            deliberate grid (wider cells, equal heights, the lock
                            row pinned to the card foot); from sm up it is centred
                            wrapped rows. #9024 grew the roster to eight seats, so
                            the desktop cap holds exactly FOUR 96px cards per row
                            (4x96 + 3x8 = 416px) — a clean 4+4 ladder instead of
                            a 6+2 stutter; the phone grid takes 3+3+2. */}
                        <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:justify-center sm:max-w-[26rem] mt-1">
                            {ROSTER.map((r, i) => {
                                // #8002 item 4 stage 2 — an earned seat rides dim
                                // with its gate named; browsing still cycles
                                // through the locks (the lock is the tease) and
                                // tapping one refuses with the blip.
                                const locked = !unlocked.includes(i)
                                return (
                                <button key={r.name} type="button" data-rider={r.name} data-locked={locked ? '1' : undefined}
                                    onPointerDown={(e) => { e.stopPropagation(); selIdxRef.current = i; setSelIdx(i); if (locked) refuseRef.current?.(); else confirmSelRef.current?.() }}
                                    className={`pointer-events-auto flex flex-col w-full sm:w-24 rounded border px-2 py-1.5 text-left transition-colors ${locked ? 'bg-black/60 border-cyan-300/15 opacity-55' : i === selIdx ? 'bg-cyan-950/80 border-yellow-300' : 'bg-black/60 border-cyan-300/30'}`}
                                    style={{ boxShadow: !locked && i === selIdx ? '0 0 12px rgba(253,224,71,0.35)' : undefined }}>
                                    {/* #9034 fix #1 — the likeness: a code-drawn bust
                                        per seat in the seat's own colour, so the pick
                                        reads at a glance. The original's select wore a
                                        face per seat; eight colour dots failed the
                                        sameness test (docs/shots/ssx/roster8-select.png). */}
                                    <div className="rounded-sm border border-white/10 bg-black/50 flex items-center justify-center py-0.5"
                                        style={i === selIdx && !locked ? { borderColor: 'rgba(253,224,71,0.45)' } : undefined}>
                                        <RiderPortrait seat={i} color={RIDER_COLORS[i]} selected={i === selIdx && !locked} height={34} />
                                    </div>
                                    <div className="flex items-center gap-1.5 mt-1">
                                        <span className={`text-[11px] font-bold tracking-wider ${i === selIdx ? 'text-yellow-200' : 'text-cyan-100'}`}>{r.name}</span>
                                    </div>
                                    <div className="text-[8px] tracking-[0.18em] text-cyan-200/60 mt-0.5">{r.klass}</div>
                                    {[['top', 'SPD'], ['spin', 'SPN'], ['tuck', 'TCK']].map(([k, lab]) => {
                                        // #11045: the picked card's bars read the
                                        // board-stacked stats — the rack's promise
                                        // is visible before the drop. A stale saved
                                        // pick can never stack (the rank gate).
                                        // #11477: the career's growth stacks on top
                                        // of the same seam the sim rides, so the bar
                                        // the eye lands on IS the stat the seat
                                        // drops with — the books' payoff, made
                                        // visible before the drop.
                                        const eff = i === selIdx ? grownStats(r.stats, rankIdx >= (boardById(board)?.gate ?? 0) ? board : null, career.xp) : r.stats
                                        return (
                                            <div key={k} className="flex items-center gap-1 mt-0.5">
                                                <span className="text-[7px] tracking-widest text-cyan-200/60 w-7 shrink-0">{lab}</span>
                                                <span className="h-1 flex-1 rounded bg-black/60 overflow-hidden">
                                                    <span className="block h-full bg-gradient-to-r from-cyan-400 to-fuchsia-400" style={{ width: `${Math.max(6, Math.min(100, ((eff[k] - 0.94) / 0.14) * 100))}%` }} />
                                                </span>
                                            </div>
                                        )
                                    })}
                                    {locked && <div className="text-[7px] tracking-[0.14em] text-yellow-300/90 mt-auto pt-1">LOCKED — EARN: {r.earn}</div>}
                                </button>
                                )
                            })}
                        </div>
                        {/* #9022: the couch 2P chip — one keyboard, two seats (P2
                            rides the left half of the keys; P1 keeps the right).
                            Fine-pointer screens only: a phone has no second
                            driver (Jon's multiplayer law), and the select screen
                            is offline by construction, so the chip never meets a
                            lobby. T is the keyboard path to the same toggle. */}
                        {FINE_POINTER && (
                            <button type="button" data-toggle-2p="1"
                                onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.blur() }}
                                onClick={() => toggle2PRef.current?.()}
                                className={`pointer-events-auto mt-1 rounded border px-3 py-1.5 text-[10px] tracking-[0.25em] transition-colors ${twoP ? 'border-fuchsia-300 bg-fuchsia-950/70 text-fuchsia-200' : 'border-cyan-300/30 bg-black/60 text-cyan-200/80 hover:border-cyan-300/60 hover:text-cyan-50'}`}>
                                COUCH 2P · {twoP ? 'ON' : 'OFF'} · T
                            </button>
                        )}
                        {twoP && (
                            /* #9986 scout round 11: seating P2 is the moment to
                                teach the seat — the chip says WHO (ON/OFF · T),
                                this says HOW: the left-half law P2 rides, in the
                                select's own type. Gone the instant 2P is OFF, and
                                twoP is fine-pointer-gated by construction, so the
                                touch path never meets it (Jon's multiplayer law:
                                a phone has no second driver). */
                            <div className="text-[9px] tracking-[0.25em] text-fuchsia-200/80 mt-1 max-w-[26rem] text-center">
                                P2 RIDES THE LEFT KEY HALF · A/D STEER · W TUCK · S SCRUB · F JUMP · G BST · H GRAB · B INVERT · Q/E FLIP · R PUNCH
                            </div>
                        )}
                        {/* #8639: the hint quotes keys on a device that has none of
                            them — on touch it teaches the tap law instead (title
                            screen already adapts its copy the same way). */}
                        <div className="text-[9px] tracking-[0.3em] text-cyan-200/60 mt-1">
                            {TOUCH_PAD
                                ? `TAP A CARD TO RIDE · TAP ← BACK TO LEAVE${pendingModeRef.current !== 'race' ? ` · ${pendingModeRef.current === 'showoff' ? 'SHOWOFF' : 'FREERIDE'}` : ''}`
                                : `← → BROWSE · SPACE RIDE · ESC BACK${FINE_POINTER ? ' · T 2P' : ''}${pendingModeRef.current !== 'race' ? ` · ${pendingModeRef.current === 'showoff' ? 'SHOWOFF' : 'FREERIDE'}` : ''}`}
                        </div>
                    </div>
                </div>
            )}


            {/* #1039 shared waiting room — same code/QR/seat/hint layout in every game. */}
            {screen === 'attract' && netUi && netUi.role && (
                <Lobby
                    state={netUi}
                    title="RACE"
                    names={netUi.names}
                    startHint="PRESS SPACE / TAP TO START"
                    accent={{
                        text: 'text-cyan-50',
                        dim: 'text-cyan-300/70',
                        live: 'border-cyan-300/40 text-cyan-100',
                        warn: '#ffd23f',
                        codeGlow: { color: '#fff', textShadow: '3px 0 0 #b0147a, -3px 0 0 #1490b0' },
                        qr: '#00374a',
                        qrFrame: '#22d3ee',
                    }}
                />
            )}

            {/* #845 live friends' standings — shown while racing online. */}
            {screen === 'play' && netUi && netUi.standings && (
                <div className="absolute bottom-24 right-3 bg-black/45 border border-cyan-300/30 rounded px-3 py-1.5 font-mono text-cyan-50 pointer-events-none">
                    <div className="text-[9px] tracking-widest opacity-70 mb-0.5">FRIENDS</div>
                    {Object.keys(netUi.standings).map(Number).sort((a, b) => netUi.standings[b] - netUi.standings[a]).map((seat) => (
                        <div key={seat} className="text-[11px] leading-4">
                            <span className={seat === netUi.slot ? 'text-yellow-300 font-bold' : ''}>{seatName(seat)}</span>
                            <span className="opacity-70"> · {netUi.standings[seat]}</span>
                        </div>
                    ))}
                </div>
            )}

            {/* #845 final friends' podium. */}
            {screen === 'over' && podium && (
                <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center text-cyan-50 font-mono px-6 pointer-events-none">
                    <h2 className="text-3xl font-black italic mb-4" style={{ color: '#fff', textShadow: '3px 0 0 #b0147a, -3px 0 0 #1490b0' }}>FRIENDS PODIUM</h2>
                    <div className="flex items-end gap-3 mb-5">
                        {podium.podium.map((seat, i) => (
                            <div key={seat} className="text-center" style={{ order: i === 0 ? 2 : i === 1 ? 1 : 3 }}>
                                <div className="text-5xl mb-1">{['🥇', '🥈', '🥉'][i] || ''}</div>
                                <div className={`font-black ${seat === netUi?.slot ? 'text-yellow-300' : 'text-cyan-100'}`}>{seatName(seat)}</div>
                                <div className="text-xs opacity-70">{podium.totals[seat]} pts</div>
                                <div className="mt-1 mx-auto bg-gradient-to-t from-cyan-500/40 to-fuchsia-500/40 rounded-t" style={{ width: 56, height: [64, 44, 30][i] || 22 }} />
                            </div>
                        ))}
                    </div>
                    {podium.podium.length > 3 && <p className="text-xs opacity-70 mb-3">{podium.podium.slice(3).map((s) => `${seatName(s)} ${podium.totals[s]}`).join('  ·  ')}</p>}
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'SSX')} onResume={handleResume} />}
            {/* #894 (Jon's #873 answer): the physical analogue stick — always
                visible base + knob. x = carve depth through the sim's press ramp,
                y = body tilt (forward tucks + commits a FRONT flip, back scrubs).
                #3129 chrome audit: yields to TILT as well as FULL — the lean
                drives the same vector through padState, so a visible stick here
                would be a second driver for one verb. The trick row below does
                NOT yield: the tilt pad draws only A/B + the pill (the diamond
                is full-only), so GRAB/FLIP/INV would orphan without it. */}
            {play && !paused && TOUCH_PAD && padTypeUI !== 'full' && padTypeUI !== 'tilt' && (
                <div
                    data-ssx-stick="1"
                    className="fixed z-[60] rounded-full pointer-events-auto select-none"
                    style={{
                        left: compact ? 'calc(0.75rem + env(safe-area-inset-left))' : 'calc(1.5rem + env(safe-area-inset-left))',
                        bottom: compact ? 'calc(6.25rem + env(safe-area-inset-bottom))' : 'calc(8.5rem + env(safe-area-inset-bottom))',
                        width: compact ? 88 : 128, height: compact ? 88 : 128, touchAction: 'none',
                        background: 'radial-gradient(circle, rgba(8,20,38,0.72) 0%, rgba(8,20,38,0.35) 70%, transparent 100%)',
                        border: '1px solid rgba(103,232,249,0.35)',
                        boxShadow: 'inset 0 0 18px rgba(103,232,249,0.12), 0 4px 14px rgba(0,0,0,0.5)',
                    }}
                    onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); stickApi.current?.down(e.pointerId, e.clientX, e.clientY) }}
                    onPointerMove={(e) => { e.preventDefault(); e.stopPropagation(); stickApi.current?.move(e.pointerId, e.clientX, e.clientY) }}
                    onPointerUp={(e) => { e.preventDefault(); e.stopPropagation(); stickApi.current?.up(e.pointerId) }}
                    onPointerCancel={(e) => { e.stopPropagation(); stickApi.current?.up(e.pointerId) }}
                >
                    <div className="absolute left-1/2 top-1/2 rounded-full" style={{ width: compact ? 72 : 104, height: compact ? 72 : 104, transform: 'translate(-50%, -50%)', border: '1px solid rgba(103,232,249,0.25)' }} />
                    <div className="absolute left-1/2 top-1/2 w-1.5 h-1.5 rounded-full bg-cyan-300/40" style={{ transform: 'translate(-50%, -50%)' }} />
                    <div
                        data-ssx-stick-knob="1"
                        className="absolute left-1/2 top-1/2 rounded-full"
                        style={{
                            width: 44, height: 44, transform: 'translate(-50%, -50%)',
                            background: 'radial-gradient(circle at 35% 30%, rgba(186,240,250,0.85) 0%, rgba(34,160,190,0.75) 55%, rgba(12,70,95,0.85) 100%)',
                            boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.5), 0 2px 8px rgba(0,0,0,0.5)',
                        }}
                    />
                    <div className="absolute left-1/2 -translate-x-1/2 text-[8px] tracking-[0.2em] text-cyan-200/60 font-bold" style={{ bottom: 6 }}>TILT</div>
                </div>
            )}
            {/* #844: phone trick buttons — grab / flip / invert feed the same
                key codes the desktop reads, so the trick economy works one-handed
                on the slope (INV needs GRAB held, like on the keyboard). #894:
                FLIP is one button now — stick tilt picks its direction
                (forward = FRONT flip), replacing the discrete FLIP/FRNT pair;
                keyboard Z/C and gamepad L1/R1 keep both flips explicit. */}
            {play && !paused && TOUCH_PAD && padTypeUI !== 'full' && (
                <div
                    className={`fixed z-50 flex gap-2 pointer-events-auto select-none ${compact && padTypeUI !== 'stick' ? 'left-1/2 -translate-x-1/2' : 'right-0'}`}
                    style={padTypeUI === 'stick'
                        // #8803: stick mode swaps the VC bar for the game's own
                        // pad (measured: zero data-vc nodes on the stick arms), so
                        // the bottom-right lane is the one clear band left — the
                        // centre band now carries the countdown and the coach card
                        // (734x283/812x375/852x393: the centred row painted over
                        // both on Chrome AND WebKit). TILT keeps the centre row:
                        // its A/B buttons own the bottom-right via the VC bar.
                        // #10021: the lane is clear in BOTH compact sizes — the
                        // stick arm draws no VC bar in portrait either, and the
                        // shared 9.5rem band put the 5-chip row UNDER the stick
                        // base at 320-430px portrait (three chips under the base
                        // at 320). Bottom-right clears the base (it tops out at
                        // 264px from bottom) and the PAD·STICK pill (108px).
                        ? { bottom: 'calc(2rem + env(safe-area-inset-bottom))', paddingRight: 'calc(0.75rem + env(safe-area-inset-right))' }
                        : compact
                            // #3960 short chrome — the row sits in the one clear band:
                            // between the heat strip and the boost meter, centre-screen.
                            // 44px targets keep that band honest on WebKit metrics.
                            ? { bottom: 'calc(8.25rem + env(safe-area-inset-bottom))' }
                            : { bottom: 'calc(9.5rem + env(safe-area-inset-bottom))', paddingRight: 'calc(0.75rem + env(safe-area-inset-right))' }}
                >
                    {/* #10021 scout round 12: STICK swaps the VC bar for this
                        game-side pad, and the pad never carried JUMP or BST —
                        ollie, boost, revert takeoff and the whole gap/kicker
                        economy were unreachable on the STICK arm (and the
                        pause switcher persists the choice). The registry law
                        is "codes are identical across types" (#3108), so the
                        same two codes join the row here; TILT keeps the VC
                        A/B buttons and its three-trick row untouched. */}
                    {(padTypeUI === 'stick'
                        ? [['JUMP', 'Space'], ['BST', 'ShiftLeft'], ['GRAB', 'KeyX'], ['FLIP', 'KeyZ'], ['INV', 'KeyV'], ['PUNCH', 'KeyP']]
                        : [['GRAB', 'KeyX'], ['FLIP', 'KeyZ'], ['INV', 'KeyV'], ['PUNCH', 'KeyP']]).map(([label, code]) => (
                        <button
                            key={code}
                            data-ssx-trick={code}
                            className={`rounded-full font-bold text-white border border-white/10 shadow-lg backdrop-blur-sm transition-transform ${trickHeld.has(code) ? 'bg-cyan-400/90 scale-95' : 'bg-cyan-600/50'}`}
                            style={{ width: compact ? 44 : 52, height: compact ? 44 : 52, fontSize: compact ? 10 : 11, touchAction: 'none' }}
                            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); trickApi.current?.(code, true) }}
                            onPointerUp={(e) => { e.preventDefault(); e.stopPropagation(); trickApi.current?.(code, false) }}
                            onPointerCancel={() => trickApi.current?.(code, false)}
                        >{label}</button>
                    ))}
                </div>
            )}
            {/* #1624 WATCH: the prover takes the hill — badge mid-top, pill under
                the speed stack; any stick push, drag, key or tap takes it back.
                #9829 bullet 2: the badge keeps this slot; the HEAT band yields
                below it while watching, so the strip's venue/heat line is never
                the sliver under the pill. Chrome-only — the sim never sees it. */}
            {play && watching && (
                <div ref={badgeRef} className="fixed z-50 top-[4.25rem] left-1/2 -translate-x-1/2 bg-emerald-500/90 border border-emerald-200 text-emerald-950 font-mono text-[11px] font-bold tracking-widest px-3 py-1 rounded-full shadow-lg pointer-events-none">
                    WATCHING — THIS IS THE PROVEN LINE · ANY INPUT TAKES OVER
                </div>
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button.
                #9170: SSX is a multi-screen boot — its Space lands on select, not
                in a run — so the button's Y beat arms the prover on the select
                grid and the run seats watched; the select branch owns that hop. */}
            {screen === 'attract' && !netUi && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {/* #3960 compact — bottom-centre corridor. #10021: the STICK arm has
                no VC bar, so its pill docks under the stick column instead — the
                same 24px gap the base keeps, left-aligned on --sal like the base
                (law + proof: README honest gaps round 12; watchphonecheck's 600-char
                window keeps the guard token close to the pill, comments live above).
                #11187 (scout r29): the corridor's base was the footer's own 2rem
                anchor — measured 844×390, the pill painted 38×44px over the
                JALFERN.COM / SSX line. With lift room (h ≥ 321px) it docks at
                5.25rem instead: the one clear strip between the footer text and
                the compact meter / TILT trick row. Below 321px the strip does not
                exist and the pill keeps the base anchor. The strip's horizontal
                home follows the pad-type chip (corridorLeft): centred while the
                chip top-docks, right of it while the chip bottom-docks. */}
            {play && !paused && (
                <div className="fixed z-50 pointer-events-auto" style={padTypeUI === 'stick' && compact
                    ? { left: 'calc(0.75rem + var(--sal, 0px))', bottom: 'calc(2rem + var(--sab, 0px))' }
                    : compact /* watch-wrapper-corridor */
                        ? { left: corridorLeft, transform: 'translateX(-50%)', bottom: corridorBottom }
                        : { top: 'calc(13.25rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + var(--rail-w, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {/* #10101: the STICK arm's chip row carries JUMP/BST on the actzone's
                own codes (#3108) — hideActions retires the duplicate there so the
                row's GRAB/FLIP/INV chips stay tappable (#10021 slid the row into
                the actzone's lane and buried them). FULL and TILT keep theirs. */}
            {/* #10614 gap 2: the trick chips light on the SIM latch, not the
                finger — tap-to-toggle GRAB stays lit while the trick is held.
                trickHeld is the custom trick row's own light source; the VC
                chips now read the same set, one law across both rows. */}
            <VirtualControls visible={play && !paused && TOUCH_PAD} hideActions={padTypeUI === 'stick'} secondAction={{ label: 'BST', code: 'ShiftLeft' }} thirdAction={{ label: 'SWITCH', code: 'KeyN' }} latchedHeld={trickHeld}
                // scout r28 (#11129): SSX's snow is the brightest surface on the
                // shelf by its own look law — the floating stick's white well
                // ghosts to nothing on it. The dark well floor (#894's own
                // language) keeps the steer anchor findable at rest on phones.
                stickWell />
        </div>

        {screen === 'over' && result && (
            <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 text-cyan-50 font-mono backdrop-blur-[3px]">
                {/* #9034 fix #2 — the sheet is a ceremony now, and a ceremony
                    must fit — min-h-full centers when it fits and scrolls on
                    a short phone instead of clipping the headline away. */}
                {/* The sheet lives OUTSIDE the route root on purpose: the root
                    is `fixed`, and a fixed element is a stacking context, so
                    everything inside it paints under the shell's fixed
                    JALFERN.COM footer (later in the DOM) at any inner z — the
                    phone shot caught the footer landing on the career panel.
                    As a sibling of the root it competes in the shell's own
                    context, where z-50 (PauseOverlay's modal law) beats the
                    footer's z-auto. */}
                <div className="min-h-full flex flex-col items-center justify-center px-6 py-4">
                    <h2 className={`text-4xl font-black mb-1 ${result.end === 'win' || result.end === 'done' ? 'text-yellow-300' : 'text-red-400'}`}>
                        {/* #8928: showoff rides the house, not the field — the
                            sheet speaks score-vs-target, never "champion". */}
                        {result.mode === 'showoff'
                            ? (result.end === 'win' ? 'HOUSE BEATEN' : 'TIME UP')
                            : result.end === 'cut' ? 'OUT OF THE CIRCUIT'
                            : result.end === 'win' ? 'MOUNTAIN CHAMPION' : result.end === 'time' ? 'TIME UP' : result.end === 'done' ? 'RUN BANKED' : 'THE FIELD TOOK IT'}
                    </h2>
                    <p className="text-lg mb-3">{result.why}</p>
                    {/* #7990: freeride rides alone — a "best finish" place is
                        the race screen's furniture, not the practice sheet's. */}
                    <p className="text-sm text-cyan-200/80 mb-4">
                        tricks banked: {result.tricks} · bails: {result.crashes}
                        {/* #8928: showoff has no field to place in — the tally
                            quotes the house target instead of a phantom P#. */}
                        {result.mode === 'showoff' ? ` · vs house ${CFG.showoffTarget} pts`
                            : result.mode !== 'freeride' ? ` · best finish P${result.place}`
                                : result.best ? ` · mountain best ${result.best.score} pts` : ''}
                        {/* #9023: the ride's own mountain when it was a venue. */}
                        {result.venue ? ` · ${result.venue}` : ''}
                    </p>
                    {/* #9022: couch 2P — the sheet speaks BOTH seats. P2's own
                        line mirrors the mode's law: the race ranks the seat
                        (final place + each heat), freeride counts the seat's
                        book, showoff quotes the seat's score vs the house. */}
                    {result.twoP && (
                        <p data-sheet="p2" className="text-sm text-fuchsia-200/90 mb-4">
                            {result.mode === 'race'
                                ? `P2: final P${result.place2 || '—'}${(result.heats2 || []).filter(Boolean).length ? ` · heats ${(result.heats2 || []).filter(Boolean).map((pl) => `P${pl}`).join(' · ')}` : ''}`
                                : result.mode === 'freeride'
                                    ? `P2: tricks banked ${result.tricks2} · bails ${result.crashes2} · ${result.score2} pts`
                                    : `P2: ${result.score2} pts vs house ${CFG.showoffTarget}`}
                        </p>
                    )}
                    {/* #9034 fix #2 — the ceremony. The original's result moment
                        was a podium presentation: the rider on the plinth, the
                        medal shown, the name read out. Ours was a text block
                        floating over a bare valley, and the earned card landed
                        on the rider's head. The stage is drawn in the select's
                        own glass language and wears fix #1's bust, so the
                        ceremony names the seat it crowned; the medal stands
                        beside the plinth the way the cabinet presented it, and
                        the dimmed+blurred valley behind is backdrop, not stage. */}
                    <div data-ceremony="1" className="mb-4 flex items-end justify-center gap-5">
                        {result.medal && (
                            <div className="flex flex-col items-center" title={`${result.medal} medal`}>
                                <svg width="36" height="36" viewBox="0 0 36 36" aria-label={`${result.medal} medal`}>
                                    <circle cx="18" cy="18" r="15" fill={MEDAL_FACE[result.medal]} stroke={MEDAL_RIM[result.medal]} strokeWidth="2.5" />
                                    <circle cx="18" cy="18" r="9.5" fill="none" stroke={MEDAL_RIM[result.medal]} strokeWidth="1.5" opacity="0.8" />
                                    <path d="M18 11.5 L19.71 15.65 L24.18 15.99 L20.76 18.9 L21.82 23.26 L18 20.9 L14.18 23.26 L15.24 18.9 L11.82 15.99 L16.29 15.65 Z" fill={MEDAL_RIM[result.medal]} opacity="0.9" />
                                    <path d="M9.5 9.5 A12 12 0 0 1 16 6.6" stroke="#fff" strokeWidth="2" fill="none" opacity="0.45" strokeLinecap="round" />
                                </svg>
                                <div className="w-1.5 h-3 bg-cyan-200/25" />
                                <div className="w-7 h-1.5 rounded-sm bg-cyan-200/30" />
                            </div>
                        )}
                        <div className="flex flex-col items-center">
                            <RiderPortrait seat={result.riderSeat ?? 0} color={RIDER_COLORS[result.riderSeat ?? 0]} height={64} />
                            {/* the plinth: top face the rider stands on, then
                                the front face reading the name + the mode */}
                            <div className="-mt-1 h-1.5 w-28 rounded-sm bg-cyan-200/70 shadow-[0_0_14px_rgba(103,232,249,0.4)]" />
                            <div className="w-32 border-x border-b border-cyan-300/40 bg-black/70 px-2 py-1 text-center" style={{ clipPath: 'polygon(4% 0, 96% 0, 100% 100%, 0 100%)' }}>
                                <div className="text-sm font-black tracking-widest text-yellow-300" style={{ textShadow: '2px 2px 0 #000' }}>{ROSTER[result.riderSeat ?? 0]?.name}</div>
                                <div className="text-[8px] tracking-[0.25em] text-cyan-200/70">{result.twoP ? 'P1 · ' : ''}{result.mode === 'showoff' ? 'SHOWOFF' : result.mode === 'freeride' ? 'FREERIDE' : 'TOURNAMENT'}</div>
                            </div>
                        </div>
                    </div>
                    {/* #7294 scout: the freeride memory moment — the ride the
                        mountain remembers, named like the earned-rider banner. */}
                    {result.mode === 'freeride' && result.newBest && result.best && (
                        <div className="mb-3 bg-black/50 border border-yellow-300/70 rounded px-5 py-2 text-center animate-pulse">
                            <div className="text-[9px] tracking-[0.3em] text-yellow-200/80">NEW MOUNTAIN BEST</div>
                            <div className="text-lg font-black text-yellow-300" style={{ textShadow: '2px 2px 0 #000' }}>{result.best.score} PTS · {fmtTime(result.best.t / 60)}</div>
                        </div>
                    )}
                    {/* #9002 scout: the career's pay — the medal the set earned,
                        the XP it walked the rank, and the book the mountain
                        keeps. The original's sheets spoke medal and rank; this
                        one does too now. */}
                    {result.career && (result.medal || result.xp > 0) && (
                        <div className="mb-3 bg-black/50 border border-cyan-300/40 rounded px-5 py-2 text-center">
                            <div className="text-[9px] tracking-[0.3em] text-cyan-200/70">CAREER — THE MOUNTAIN KEEPS SCORE</div>
                            <div className="text-lg font-black" style={{ textShadow: '2px 2px 0 #000' }}>
                                {result.medal && (
                                    <span className={result.medal === 'GOLD' ? 'text-yellow-300' : result.medal === 'SILVER' ? 'text-cyan-100' : 'text-orange-300'}>
                                        {result.medal} MEDAL
                                    </span>
                                )}
                                {result.medal && result.xp > 0 && <span className="text-cyan-200/70"> · </span>}
                                {result.xp > 0 && <span className="text-cyan-100">+{result.xp} XP</span>}
                                {` · RANK ${rankFor(result.career.xp)}`}
                            </div>
                            <div className="text-[10px] text-cyan-200/60 tracking-widest mt-1">
                                GOLD {result.career.medals.GOLD} · SILVER {result.career.medals.SILVER} · BRONZE {result.career.medals.BRONZE} · {result.career.runs} RUN{result.career.runs === 1 ? '' : 'S'} BANKED
                            </div>
                        </div>
                    )}
                    {/* #8002 item 4 stage 2 — the earned-rider moment: the
                        gate opens on the book that earned it, named here. */}
                    {result.earned && result.earned.length > 0 && (
                        <div className="mb-3 bg-black/50 border border-yellow-300/70 rounded px-5 py-2 text-center animate-pulse">
                            <div className="text-[9px] tracking-[0.3em] text-yellow-200/80">NEW RIDER{result.earned.length > 1 ? 'S' : ''} EARNED</div>
                            <div className="text-lg font-black text-yellow-300" style={{ textShadow: '2px 2px 0 #000' }}>{result.earned.join(' · ')} {result.earned.length > 1 ? 'JOIN' : 'JOINS'} THE CIRCUIT</div>
                        </div>
                    )}
                    {/* #9023: the secret venue moment — the mountain that just
                        opened, named like the earned-rider banner (fuchsia, the
                        select's own accent for the row that earned it). */}
                    {result.earnedVenues && result.earnedVenues.length > 0 && (
                        <div className="mb-3 bg-black/50 border border-fuchsia-300/70 rounded px-5 py-2 text-center animate-pulse">
                            <div className="text-[9px] tracking-[0.3em] text-fuchsia-200/80">SECRET VENUE{result.earnedVenues.length > 1 ? 'S' : ''} OPENED</div>
                            <div className="text-lg font-black text-fuchsia-300" style={{ textShadow: '2px 2px 0 #000' }}>{result.earnedVenues.join(' · ')}</div>
                        </div>
                    )}
                    {/* #7588: the tournament table — final standings and each
                        heat's place, so the race ends on where the field landed. */}
                    {result.standings && (
                        <div className="mb-4 bg-black/45 border border-cyan-300/30 rounded px-5 py-3 text-left">
                            <div className="text-[9px] tracking-[0.3em] opacity-70 mb-1 text-center">FINAL STANDINGS</div>
                            {result.standings.map((row, i) => (
                                <div key={row.name} className={`flex items-baseline gap-3 text-sm leading-6 ${row.you ? 'text-yellow-300 font-bold' : 'text-cyan-100'}`}>
                                    <span className="w-6 opacity-60">P{i + 1}</span>
                                    <span className="w-20" style={{ color: row.you ? undefined : `#${row.color.toString(16).padStart(6, '0')}` }}>{row.name}</span>
                                    <span className="ml-auto tabular-nums">{row.pts}</span>
                                </div>
                            ))}
                            {result.heats && result.heats.length > 0 && (
                                <div className="mt-1 pt-1 border-t border-cyan-300/20 text-[10px] tracking-widest opacity-70 text-center">
                                    EACH HEAT {result.heats.map((pl) => `P${pl}`).join(' · ')}
                                </div>
                            )}
                            {result.heatTimes && result.heatTimes.some((t) => t != null) && (
                                <div className="text-[10px] tracking-widest opacity-70 text-center">
                                    HEAT TIMES {result.heatTimes.map((t) => (t == null ? '—' : fmtTime(t / 60))).join(' · ')}
                                </div>
                            )}
                        </div>
                    )}
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            </div>
        )}
        </>
    )
}

export default SSXGame
