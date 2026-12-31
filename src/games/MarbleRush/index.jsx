// MARBLE RUSH — the cabinet. The manifold lives in ./course.js, the marble in
// ./sim.js (pure, seeded, 60 Hz), the look in ./art.js; this file paints,
// listens and makes noise: a chase-cam over sky shelves, a chrome marble that
// reflects the shelf it runs, spark showers on every bumper, wind on the fall.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import * as THREE from 'three'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { padState } from '../../utils/padState'
import { currentPad } from '../../utils/onePad'
import { exposeGame, unexposeGame, exposeFeedbackState, unexposeFeedbackState, seedFromQuery, contractHoldsLoop } from '../../utils/gameContract'
import { makeGame, step, autoPad, mergePad, respawn, stateOf, stateHash, courseFor, STAGE_COUNT, SIM_MS, DT } from './sim.js'
import { moverDeck, sweeperBar, STAGES, MARBLE_R, FALL_Y } from './course.js'
import { plateTone, skyAmbience } from './plates.js'
import { PHASE_TICKS, pushPose, poseAt, crossingTimes, deltaAt, stationAt, overtakeFlip, loadGhosts, saveGhost, loadGhostOn, saveGhostOn } from './ghost.js'
import { RIVALS, rivalPace, rivalU, rivalHop } from './rivals.js'
import { makeSky, makeEnv, makeClouds, makeFallFX, DECK_DROP, buildStage, makeBumper, makeDeck, makeBar, makeGate, makeMarble, makeGoal, makeSparks, sparkSpawn, sparkStep, SKY_PALETTES } from './art.js'

const PRESS = 'PRESS ANY KEY OR TAP'
const MESSAGES = [
    'ONE STICK STEERS THE MARBLE',
    'BANKS HOLD YOU · SKEW HURTS YOU',
    'TOO FAST FOR A CURVE = THE SKY CATCHES YOU',
    'SWING BRIDGES BOARD AT THE RIGHT PHASE',
    'HIT THE LIP HOT TO FLY THE GAP',
    'TIME THE SWEEPING BARS · THE OPEN SIDE WAITS',
    'SPACE / A: TRICK HOP — SKIPS BARS, COSTS SPEED',
    'HOLD A AIRBORNE: EVERY SPIN LANDED = +150',
    'G: HIDE GHOST & RIVAL — RACE THE SHELF ALONE',
    'GATES ARM FOR SHELVES 6 TO 10 · FALL LATE, RETURN AT THE GATE',
    'GOLD SILVER BRONZE · TEN SKY SHELVES',
]

const BEST_KEY = 'marble-rush-best-v1'
const loadBest = () => {
    try {
        const raw = JSON.parse(localStorage.getItem(BEST_KEY) || '[]')
        return Array.isArray(raw) && raw.length === STAGE_COUNT ? raw : STAGES.map(() => null)
    } catch { return STAGES.map(() => null) }
}
const saveBest = (b) => { try { localStorage.setItem(BEST_KEY, JSON.stringify(b)) } catch { /* private mode */ } }

const freshSeed = () => (Date.now() ^ Math.round(performance.now() * 1024)) >>> 0
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${String(Math.floor(t * 100) % 100).padStart(2, '0')}`

const MEDAL_COL = { gold: '#ffd34d', silver: '#cfd8e6', bronze: '#d99a5b', none: '#7e8ba0' }

// the shelf board's medal read (#7149 item 4): the best time against the
// shelf's gold/silver/bronze upper bounds, same order the clear card uses.
const medalOf = (i, b) => (b == null ? 'none'
    : b <= STAGES[i].medals[0] ? 'gold'
        : b <= STAGES[i].medals[1] ? 'silver'
            : b <= STAGES[i].medals[2] ? 'bronze' : 'none')

const MarbleRushGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [result, setResult] = useState(null)          // { kind:'clear'|'final'|'fall', ... }
    const [stageSel, setStageSel] = useState(0)
    const [best, setBest] = useState(loadBest)
    // #12818 scout r2 item 9 — touch portrait: the bottom band belongs to the
    // pad (SSX #7778's rule), so the progress bar lifts above the stick ring
    // instead of sitting inside the pad band at bottom-24 (measured 390x844:
    // bar y 738-748 inside pad 632-836, over the stick well). 14.5rem + safe
    // area clears the band at every phone height (the pad's own bottom offset
    // carries the same --sab, so the clearance is inset-invariant); degenerate
    // short portrait keeps the bottom anchor. Landscape and desktop untouched.
    const [tallPhone, setTallPhone] = useState(() => window.matchMedia('(orientation: portrait) and (min-height: 560px)').matches)
    useEffect(() => {
        const mq = window.matchMedia('(orientation: portrait) and (min-height: 560px)')
        const on = (e) => setTallPhone(e.matches)
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [])
    // which shelves have a recorded best-run ghost (#7149 item 4) — the board
    // badges them. Read inline: React only re-renders on state changes (the
    // draw loop paints through refs), so the store parse is once per attract.
    const ghostHas = loadGhosts(localStorage).map((g) => g != null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const selRef = useRef(0)
    const bestRef = useRef(best)
    // run total (#10706 scout): the sim's score is per-shelf — makeGame zeroes
    // it — so the cabinet banks each cleared shelf's score here and the cards
    // and HUD read a total the player can actually watch grow.
    const runScoreRef = useRef(0)
    const resultRef = useRef(null)
    const startStageRef = useRef(null)
    const attractRef = useRef(null)
    const advanceFnRef = useRef(null)
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const LITE = new URLSearchParams(location.search).has('lite')
        const canvas = document.createElement('canvas')
        canvas.className = 'block w-full h-full'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)

        const renderer = new THREE.WebGLRenderer({
            canvas, antialias: !LITE, alpha: false, powerPreference: 'high-performance',
            preserveDrawingBuffer: !!import.meta.env.DEV,
        })
        renderer.outputColorSpace = THREE.SRGBColorSpace
        renderer.setPixelRatio(LITE ? 1 : Math.min(window.devicePixelRatio || 1, 2))

        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 2000)
        scene.add(camera)

        let sky = null
        let clouds = null
        // fall drama (#7149 item 3): mist deck + punch burst + wind streaks
        let fallFX = null
        let deckIn = false
        let deckY = 0
        let fallPrevY = 0
        let windAcc = 0
        let stageArt = null
        let decks = []
        let bumpers = []
        let bars = []
        let gate = null
        let goal = null
        let env = null
        let stageIdxBuilt = -1
        let envStage = ''

        // the fall FX build once and serve every shelf: the deck is anchored
        // per fall (see the draw loop), not per stage
        fallFX = makeFallFX(LITE)
        scene.add(fallFX.group)
        scene.add(fallFX.world)

        const marble = makeMarble(null)
        scene.add(marble.mesh, marble.shadow)
        // the ghost (#7136): your best run as a translucent memory — same
        // swirl sphere, tinted and see-through, no shadow (it rides nothing)
        const ghostMarble = makeMarble(null)
        ghostMarble.mesh.material.transparent = true
        ghostMarble.mesh.material.opacity = 0.34
        ghostMarble.mesh.material.depthWrite = false
        ghostMarble.mesh.material.envMapIntensity = 0.9
        ghostMarble.mesh.material.color.set(0xbfe0ff)
        ghostMarble.mesh.material.emissive.set(0x2a4a66)
        ghostMarble.mesh.material.emissiveIntensity = 0.55
        ghostMarble.mesh.visible = false
        scene.add(ghostMarble.mesh)
        // the rival (#7149 item 1, rival half): the shelf's resident — a named,
        // opaque, tinted pace phantom racing beside you. Same swirl sphere as
        // the player's chrome, no shadow (it rides its own synthesized pace,
        // not the deck), tinted per shelf by armRival below.
        const rivalMarble = makeMarble(null)
        rivalMarble.mesh.visible = false
        scene.add(rivalMarble.mesh)
        // ghost juice (#7149): a dissolving trail of light dots behind the
        // ghost — the pace made visible. A ring buffer of the ghost's world
        // poses; each instance scales down with its age, so the tail fades
        // out instead of blinking. Unlit basic material: the trail is light,
        // not a lit body — it reads as the ghost's wake against any sky.
        const TRAIL_N = 34
        const trailMesh = new THREE.InstancedMesh(
            new THREE.SphereGeometry(0.085, 6, 5),
            new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.38, depthWrite: false }),
            TRAIL_N)
        trailMesh.frustumCulled = false   // instances move every frame; the bounding sphere would go stale
        trailMesh.visible = false
        scene.add(trailMesh)
        const trailBuf = new Float32Array(TRAIL_N * 3)   // ring of world poses, newest at trailHead
        let trailHead = 0
        let trailN = 0                                    // valid samples in the ring
        const trailDummy = new THREE.Object3D()
        // bank the ghost's current world pose into the ring and lay the
        // instances along it, oldest-smallest. When the ghost is hidden (fell,
        // respawning) the tail drains instead of stretching across the scene
        // from stale positions; a parked ghost lets it settle too.
        function trailStep(visible, moved) {
            if (visible && (moved || trailN === 0)) {
                trailBuf[trailHead * 3] = ghostMarble.mesh.position.x
                trailBuf[trailHead * 3 + 1] = ghostMarble.mesh.position.y
                trailBuf[trailHead * 3 + 2] = ghostMarble.mesh.position.z
                trailHead = (trailHead + 1) % TRAIL_N
                trailN = Math.min(trailN + 1, TRAIL_N)
            } else if (!visible && trailN > 0) {
                // hidden (fell, respawning): drain, never stretch from stale
                // positions. A parked ghost holds its tail — it hangs in the
                // air like the memory it is.
                trailN = Math.max(0, trailN - 2)
            }
            trailMesh.visible = trailN > 1
            for (let i = 0; i < TRAIL_N; i++) {
                if (i < trailN) {
                    const j = (trailHead - 1 - i + TRAIL_N * 2) % TRAIL_N
                    trailDummy.position.set(trailBuf[j * 3], trailBuf[j * 3 + 1], trailBuf[j * 3 + 2])
                    trailDummy.scale.setScalar(0.3 + 0.7 * (1 - i / TRAIL_N))
                } else {
                    trailDummy.scale.setScalar(0)
                }
                trailDummy.updateMatrix()
                trailMesh.setMatrixAt(i, trailDummy.matrix)
            }
            if (trailN > 1) trailMesh.instanceMatrix.needsUpdate = true
        }
        const sparks = makeSparks(LITE ? 260 : 480)
        scene.add(sparks.pts)
        const lights = [
            new THREE.DirectionalLight(0xffffff, 2.1),
            new THREE.HemisphereLight(0xbfd8ff, 0x30281e, 1.05),
        ]
        lights[0].position.set(40, 60, 30)
        scene.add(...lights)

        let gs = makeGame(freshSeed(), 0)

        // ghost state (#7136) — all shell-side; the sim never sees any of it
        let runRec = []                // live run's pose samples (flat [s,u,y] cm triples)
        let ghost = null               // this stage's { t, d, x }: best time, recording, crossing staircase
        let ghostRoll = 0              // the ghost's own wheel angle, integrated from its ground distance
        let ghostLastS = 0
        let ghostTumble = 0
        let ghostSign = 0              // last delta side (-1 ahead, +1 behind); 0 = no reading yet this run
        let deltaPop = 0               // overtake-pop timer (s): the GHOST box pulses on a sign flip (#7149)
        let ghostOn = loadGhostOn(localStorage) // visibility toggle (#7149): G hides the best-run memory AND the shelf's rival; shell-side only — the sim never sees it

        // rival state (#7149 item 1, rival half) — all shell-side; the sim
        // never sees any of it, so stateHash and every pinned bot line survive
        let rivalDef = null             // this shelf's resident (roster entry)
        let rivalSheet = null           // its pace sheet: { x, gaps, finish, def }
        let rivalRoll = 0               // its wheel angle, integrated from ground distance
        let rivalLastS = 0

        // the stage handshake: arm this shelf's resident — synthesize its pace
        // sheet once, tint its marble and pace mark, hide it until the run starts
        function armRival(idx) {
            rivalDef = RIVALS[idx]
            rivalSheet = rivalPace(courseFor(idx), rivalDef)
            rivalRoll = 0
            rivalLastS = 0
            rivalMarble.mesh.material.color.set(rivalDef.tint)
            rivalMarble.mesh.material.emissive.set(rivalDef.glow)
            rivalMarble.mesh.visible = false
            const rm = hudRef.current.rmark
            if (rm) {
                rm.style.backgroundColor = rivalDef.tint
                rm.style.boxShadow = `0 0 6px ${rivalDef.tint}`
            }
        }

        // the stage's ghost, if a best run was ever recorded for it
        const ghostFor = (idx) => {
            const g = loadGhosts(localStorage)[idx]
            const ok = g && Array.isArray(g.d) && g.d.length >= 6 && g.d.length % 3 === 0
                && g.d.every(Number.isFinite) && Number.isFinite(g.t)
            return ok ? { t: g.t, d: g.d, x: crossingTimes(g.d) } : null
        }

        function buildStageArt(stageIdx) {
            if (stageIdxBuilt === stageIdx) return
            const course = courseFor(stageIdx)
            if (stageArt) {
                scene.remove(stageArt.group)
                // per-tag floor meshes (#7149 item 2): dispose every span's
                // geometry and material, not just one
                for (const m of stageArt.meshes) m.geometry.dispose()
                for (const mt of stageArt.mats) mt.dispose()
                stageArt = null
            }
            for (const b of bumpers) scene.remove(b)
            for (const d of decks) scene.remove(d.group)
            for (const br of bars) scene.remove(br)
            if (gate) scene.remove(gate)
            if (goal) scene.remove(goal)
            bumpers = []
            decks = []
            bars = []
            gate = null
            const pal = SKY_PALETTES[course.sky] || SKY_PALETTES.day
            // Linear fog in the palette's fog tone so distant shelf edges sink
            // into atmosphere instead of reading as sharp props. The sky dome is
            // a fog-free ShaderMaterial; only lit materials fade. #8416 item 3:
            // the band was 70→300, which at attract-camera distance washed the
            // ribbon toward the fog tone — pale against a blue-grey sky. 90→380
            // keeps the far-edge sink and lets the ribbon keep its own colour.
            if (!scene.fog) scene.fog = new THREE.Fog(pal.fog, 90, 380)
            else scene.fog.color.set(pal.fog)
            if (envStage !== course.sky) {
                if (env) env.dispose()
                env = makeEnv(renderer, pal)
                marble.mesh.material.envMap = env
                marble.mesh.material.needsUpdate = true
                ghostMarble.mesh.material.envMap = env
                ghostMarble.mesh.material.needsUpdate = true
                rivalMarble.mesh.material.envMap = env
                rivalMarble.mesh.material.needsUpdate = true
                scene.environment = env
                envStage = course.sky
            }
            if (!sky || SKY_PALETTES[course.sky] !== SKY_PALETTES[skyName]) {
                if (sky) { scene.remove(sky.mesh); sky.mesh.geometry.dispose(); sky.mat.dispose() }
                sky = makeSky(pal)
                skyName = course.sky
                scene.add(sky.mesh)
                if (clouds) { scene.remove(clouds.group) }
                clouds = makeClouds(stageIdx * 131 + 7, LITE ? 12 : 22)
                scene.add(clouds.group)
            }
            stageArt = buildStage(course)
            scene.add(stageArt.group)
            const bumperCol = new THREE.Color().setHSL(((course.hue + 140) % 360) / 360, 0.9, 0.6)
            for (const b0 of course.bumpers) {
                const bm = makeBumper(bumperCol)
                const p = course.pointOf(b0.s, b0.u)
                bm.position.set(p.x, p.y, p.z)
                scene.add(bm)
                bumpers.push(bm)
            }
            course.movers.forEach((m, mi) => {
                const d = makeDeck(course, mi)
                scene.add(d.group)
                decks.push(d)
            })
            bars = course.sweepers.map((sw, si) => {
                const br = makeBar(course, si)
                scene.add(br)
                return br
            })
            if (course.cp > 0) {
                gate = makeGate(course)
                const gp2 = course.pointOf(course.cp, 0)
                gate.position.set(gp2.x, gp2.y, gp2.z)
                gate.rotation.y = gp2.heading
            }
            if (gate) scene.add(gate)
            goal = makeGoal()
            const gp = course.pointOf(course.len - 0.6, 0)
            goal.position.set(gp.x, gp.y, gp.z)
            goal.userData.l.position.set(-(course.halfWidthOf(course.len - 1) + 0.5), 2.2, 0)
            goal.userData.r.position.set(course.halfWidthOf(course.len - 1) + 0.5, 2.2, 0)
            goal.userData.banner.position.set(0, 4.4, 0)
            goal.rotation.y = course.headingOf(course.len - 0.6)
            scene.add(goal)
            stageIdxBuilt = stageIdx
        }

        const camPos = new THREE.Vector3(0, 5, -12)
        const lookSmooth = new THREE.Vector3(0, 0, 0)
        const lookGoal = new THREE.Vector3(0, 0, 0)
        let camInit = false
        let flashPop = 0
        let goFlash = 0
        let humTick = 0
        let shake = 0
        let tumble = 0                      // render-only free-fall spin (sim stays pure)
        let skyName = ''

        const keys = new Set()
        const padRef = { throttle: 0, steer: 0, brake: false, a: false, b: false }

        function readPad() {
            // THE one pad (#420, #7228): keyboard keys + the analog stick
            // vector + the holder fields every pad type writes fold through
            // mergePad (sim.js) — brake, trick hop and the dpad type's
            // steer/throttle reach the sim from touch and tilt, not just keys.
            const kb = {
                left: keys.has('ArrowLeft') || keys.has('KeyA'),
                right: keys.has('ArrowRight') || keys.has('KeyD'),
                up: keys.has('ArrowUp') || keys.has('KeyW'),
                down: keys.has('ArrowDown') || keys.has('KeyS'),
                a: keys.has('Space'),
            }
            const m = mergePad(kb, padState, currentPad('stick'))
            padRef.steer = m.steer
            padRef.throttle = m.throttle
            padRef.brake = m.brake
            padRef.a = m.a
            padRef.b = keys.has('ShiftLeft') || keys.has('ShiftRight') // the sim never reads b
            return padRef
        }

        const sfx = {
            go: () => audioController.playSweep(440, 880, 0.25, 'square', 0.13),
            bumper: () => { audioController.playTone(720, 0.06, 'square', 0.12); audioController.playTone(1080, 0.09, 'square', 0.1, 0.06) },
            jump: () => audioController.playSweep(240, 620, 0.22, 'sine', 0.09),
            hop: () => audioController.playSweep(300, 700, 0.16, 'triangle', 0.08),
            spin: () => audioController.playSweep(420, 840, 0.14, 'sine', 0.045),
            trick: (n) => audioController.playTone(620 + Math.min(n, 8) * 90, 0.06, 'square', 0.055),
            bank: () => { audioController.playTone(784, 0.09, 'triangle', 0.1); audioController.playTone(1175, 0.15, 'triangle', 0.09, 0.08) },
            land: () => { audioController.playNoise(0.09, 0.09); audioController.playTone(90, 0.09, 'sine', 0.12) },
            fall: () => audioController.playSweep(320, 60, 0.9, 'sawtooth', 0.12),
            punch: () => audioController.playFilteredNoise(0.32, 0.08, 850),
            gate: () => { audioController.playTone(660, 0.1, 'triangle', 0.11); audioController.playTone(990, 0.16, 'triangle', 0.1, 0.09) },
            sweep: () => { audioController.playNoise(0.12, 0.14); audioController.playTone(140, 0.14, 'square', 0.12) },
            respawn: () => audioController.playSweep(180, 520, 0.28, 'sine', 0.1),
            finish: (medal) => {
                const seq = medal === 'gold' ? [523, 659, 784, 1047, 1319] : medal === 'none' ? [392, 440, 523] : [523, 659, 784]
                seq.forEach((f, i) => audioController.playTone(f, 0.15, 'square', 0.11, i * 0.11))
            },
            pick: () => audioController.playTone(560, 0.05, 'triangle', 0.08),
            // ghost juice (#7149): the overtake blips — rising when you pass
            // your best run, falling when it passes you
            overtake: () => { audioController.playTone(880, 0.07, 'square', 0.09); audioController.playTone(1318, 0.1, 'square', 0.075, 0.07) },
            caught: () => audioController.playSweep(520, 260, 0.14, 'square', 0.08),
            // ghost toggle (#7149): a quiet UI blip — rising when the ghost
            // comes back, falling when it hides
            ghost: (on) => audioController.playSweep(on ? 330 : 520, on ? 520 : 330, 0.09, 'triangle', 0.07),
        }

        // Ghost visibility toggle (#7149): G hides the best-run memory AND the
        // shelf's rival — the mesh, its trail, the pace mark, the GHOST delta
        // and the RIVAL readout all go dark together (the draw loop gates on
        // `ghostOn`); the sim never sees any of it. "Race the shelf alone" means
        // alone. Hiding resets the sign memory, so the first reading after it
        // comes back is quiet again — no stale overtake pop. The choice
        // persists to the store (loadGhostOn/saveGhostOn in ghost.js).
        function toggleGhost() {
            ghostOn = !ghostOn
            saveGhostOn(localStorage, ghostOn)
            if (!ghostOn) { ghostSign = 0; deltaPop = 0 }
            sfx.ghost(ghostOn)
        }

        function drainEvents() {
            const hud = hudRef.current
            const showResult = (r) => { resultRef.current = r; setResult(r) }
            for (const e of gs.events) {
                if (e.type === 'go') { sfx.go(); goFlash = 1.2; if (hud.count) { hud.count.textContent = 'GO'; hud.count.style.opacity = 1 } }
                if (e.type === 'bumper') {
                    sfx.bumper(); flashPop = 1; shake = Math.min(0.5, shake + 0.22)
                    if (hud.pop) { hud.pop.textContent = 'BUMPER +50'; hud.pop.style.opacity = 1 }
                    const course = courseFor(gs.stageIdx)
                    const bi = course.bumpers.findIndex((b0) => Math.abs(b0.s - e.s) < 0.01)
                    const bm = bumpers[bi]
                    if (bm) bm.userData.ring.scale.setScalar(1.35)
                    const p = course.pointOf(e.s, 0)
                    sparkSpawn(sparks, p.x, p.y + 0.7, p.z, 18, 4.5, 5.5)
                }
                if (e.type === 'jump') { sfx.jump(); if (hud.pop) { hud.pop.textContent = 'SKY SHOT!'; hud.pop.style.opacity = 1 }; flashPop = 1 }
                if (e.type === 'hop') { sfx.hop(); flashPop = Math.max(flashPop, 0.55) }
                if (e.type === 'spin') { sfx.spin() }
                if (e.type === 'trick') {
                    sfx.trick(e.n); flashPop = Math.max(flashPop, 0.5)
                    if (hud.pop) { hud.pop.textContent = `SPIN ×${e.n}`; hud.pop.style.opacity = 1 }
                }
                if (e.type === 'land') {
                    sfx.land(); shake = Math.min(0.4, shake + 0.14)
                    if (e.tricks > 0) {
                        sfx.bank(); flashPop = 1
                        if (hud.pop) { hud.pop.textContent = `TRICK ×${e.tricks} +${e.points}`; hud.pop.style.opacity = 1 }
                    }
                }
                if (e.type === 'sweep') {
                    sfx.sweep(); shake = Math.min(0.55, shake + 0.3); flashPop = 1
                    if (hud.pop) { hud.pop.textContent = 'SWIPED!'; hud.pop.style.opacity = 1 }
                    const course = courseFor(gs.stageIdx)
                    const p = course.pointOf(e.s, e.u)
                    sparkSpawn(sparks, p.x, p.y + 0.5, p.z, 22, 5.8, 4.6)
                }
                if (e.type === 'gate') {
                    sfx.gate(); flashPop = 1
                    if (hud.pop) { hud.pop.textContent = 'CHECKPOINT ARMED ⚑'; hud.pop.style.opacity = 1 }
                    const course = courseFor(gs.stageIdx)
                    const p = course.pointOf(e.s, 0)
                    sparkSpawn(sparks, p.x, p.y + 1.4, p.z, 16, 4, 3.5)
                }
                if (e.type === 'respawn') {
                    sfx.respawn(); goFlash = 0.9
                    if (hud.pop) { hud.pop.textContent = 'AT THE GATE'; hud.pop.style.opacity = 1 }
                }
                if (e.type === 'fall') {
                    sfx.fall(); shake = Math.min(0.5, shake + 0.32)
                    if (e.lost > 0 && hud.pop) { hud.pop.textContent = `LOST ×${e.lost}`; hud.pop.style.opacity = 1 }
                }
                if (e.type === 'die') {
                    showResult({ kind: gs.cpArmed ? 'cp-fall' : 'fall', t: gs.t, stage: gs.stageIdx + 1, name: courseFor(gs.stageIdx).name, score: gs.score, total: runScoreRef.current })
                    setMode('over')
                }
                if (e.type === 'finish') {
                    sfx.finish(e.medal)
                    const idx = gs.stageIdx
                    const b = bestRef.current
                    if (b[idx] == null || gs.t < b[idx]) { b[idx] = Math.round(gs.t * 100) / 100; bestRef.current = b; setBest([...b]); saveBest(b); saveGhost(localStorage, idx, b[idx], runRec) }
                    const unlocked = Math.min(STAGE_COUNT - 1, idx + 1)
                    if (selRef.current < unlocked) { selRef.current = unlocked; setStageSel(unlocked) }
                    // bank the shelf into the run total BEFORE the card reads it
                    // (#10706 scout): the old "Final score" was shelf 10 alone.
                    runScoreRef.current += gs.score
                    const total = runScoreRef.current
                    if (idx + 1 >= STAGE_COUNT) {
                        showResult({ kind: 'final', medal: e.medal, t: gs.t, score: total, best: bestRef.current })
                        setMode('over')
                    } else {
                        showResult({ kind: 'clear', medal: e.medal, t: gs.t, score: gs.score, total, next: idx + 1, name: courseFor(idx).name, best: bestRef.current[idx] })
                        setMode('over')
                    }
                }
            }
        }

        function startStage(idx, fresh) {
            // fresh = a NEW run (attract → play): the run total resets. Advances
            // and retries carry it (#10706 scout).
            if (fresh) runScoreRef.current = 0
            gs = makeGame(seedFromQuery() ?? freshSeed(), idx)
            buildStageArt(idx)
            runRec = []
            ghost = ghostFor(idx)
            ghostRoll = 0
            ghostLastS = 0
            ghostTumble = 0
            ghostSign = 0
            deltaPop = 0
            armRival(idx)
            trailHead = 0
            trailN = 0
            trailMesh.visible = false
            ghostMarble.mesh.visible = false
            camInit = false
            goFlash = 0
            flashPop = 0
            setResult(null)
            resultRef.current = null
            setMode('play')
        }
        startStageRef.current = startStage

        function attractLoop() {
            gs = makeGame(freshSeed(), selRef.current)
            buildStageArt(selRef.current)
            camInit = false
        }
        attractRef.current = attractLoop

        function simTick() {
            const playing = screenRef.current === 'play'
            // the result card is up: hold the dead run frozen. Replacing gs with
            // an attract preview one tick after death (the old behaviour) erased
            // cpArmed/fail under the card and made the gate respawn reference a
            // game that never raced — it only ever worked by winning a ~16 ms race.
            if (screenRef.current === 'over') return
            const pad = playing ? readPad() : autoPad(gs)
            step(gs, pad)
            // record the play tick BEFORE drainEvents: the finish event saves
            // the best run, and the recording must already hold its last pose
            if (playing) pushPose(runRec, gs)
            if (!playing && gs.done) { attractLoop(); return }
            if (playing) {
                drainEvents()
                humTick += 1
                const course = courseFor(gs.stageIdx)
                if (humTick % 6 === 0 && gs.v > 1.5 && !gs.falling) {
                    const tone = plateTone(course.plateAt(gs.s), gs.v)
                    audioController.playTone(tone.freq, 0.1, tone.type, tone.vol)
                    if (tone.noise > 0) audioController.playNoise(0.05, tone.noise)
                }
                if (humTick % 150 === 0) {
                    const amb = skyAmbience(course.sky)
                    audioController.playTone(amb.freq, 0.6, amb.type, amb.vol)
                }
                if (humTick % 10 === 0 && gs.v > 12) audioController.playNoise(0.045, 0.016)
            }
        }

        function draw() {
            buildStageArt(gs.stageIdx)
            const course = courseFor(gs.stageIdx)

            // movers ride their analytic phase — same moverDeck the sim boards
            decks.forEach((d, mi) => {
                const dk = moverDeck(course, mi, gs.t + gs.mvPhase[mi])
                const p = course.pointOf(d.group.userData.sMid, dk.u)
                d.group.position.set(p.x, p.y, p.z)
            })

            // sweeper bars sweep on the analytic sine — same sweeperBar the
            // sim knocks you with, drawn ≡ ridden
            bars.forEach((br, si) => {
                const barU = sweeperBar(course, si, gs.t + gs.swPhase[si])
                const p = course.pointOf(course.sweepers[si].s, barU)
                br.position.set(p.x, p.y, p.z)
                br.rotation.y = p.heading
                // spin the saw-drum about its own axis (deco only, no sim)
                if (br.userData.spin) br.userData.spin.rotation.x = gs.t * 2.7 + si * 1.7
                // deck-hiss trail while the bar is in the arrival zone —
                // the machinery bites as the marble closes in
                const lead = course.sweepers[si].s - gs.s
                if (lead > -2 && lead < 13 && !pausedRef.current) {
                    const near = lead < 4.5
                    sparkSpawn(sparks, p.x, p.y + 0.14, p.z, near ? 2 : 1, 1.2, 0.9)
                }
            })
            // checkpoint gate: lit green once armed, for the rest of the run
            if (gate) {
                const bm = gate.userData.bannerMat
                const lit = gs.cpArmed
                bm.emissiveIntensity = lit ? 1.8 : 0.4
                bm.color.set(lit ? 0x8dff9e : 0x6f8aa0)
                bm.emissive.set(lit ? 0x57ff7c : 0x6f8aa0)
            }

            // the marble: lifted along the banked surface normal, rolling spin
            const h = course.headingOf(gs.s)
            const bank = course.bankOf(gs.s)
            const p = course.pointOf(gs.s, gs.u, gs.y)
            const nx = -Math.cos(h) * Math.sin(bank)
            const ny = Math.cos(bank)
            const nz = Math.sin(h) * Math.sin(bank)
            const mr = 0.42
            marble.mesh.position.set(p.x + nx * mr, p.y + ny * mr, p.z + nz * mr)
            if (gs.falling) {
                // drama on the way down: the marble tumbles and its sky-reflection
                // dims to near-black as it leaves the light of the shelves
                tumble += DT
                const tw = tumble * (2.6 + Math.min(7, -gs.vy) * 0.5)
                marble.mesh.rotation.set(h + tw * 1.35, gs.rolling * 0.9 + tw * 2.1, tw * 0.95)
            } else {
                tumble = 0
                // the trick spin rides the roll channel: holding A airborne
                // visibly winds the swirl up past the wheel's own rotation
                marble.mesh.rotation.y = (gs.rolling + gs.spin) * 0.9
                marble.mesh.rotation.x = h
            }
            const wantEnv = gs.falling ? Math.max(0.2, 1.3 + gs.y * 0.16) : 1.3
            marble.mesh.material.envMapIntensity += (wantEnv - marble.mesh.material.envMapIntensity) * 0.15
            const fallFade = gs.falling ? Math.max(0, 1 + gs.y / 7) : 1
            marble.shadow.visible = !gs.falling && gs.y < 2.5
            marble.shadow.position.set(p.x, p.y + 0.03, p.z)
            marble.shadow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(nx, ny, nz))
            const sc = 1 + gs.y * 0.22
            marble.shadow.scale.set(sc, sc, sc)
            marble.shadow.material.opacity = 0.85 * fallFade
            marble.mesh.visible = fallFade > 0.02

            // fall drama (#7149 item 3): leaving the road is a plunge into the
            // weather, not a pop out of existence at FALL_Y. A mist deck fades
            // in DECK_DROP metres under the fall's start — anchored to the fall,
            // not to world y, so even the sunken shelves get their cloud floor —
            // wind streaks stream past as the drop builds speed, and crossing
            // the deck blooms a burst of puffs. Pure render: the sim never sees
            // any of it, so hashes, pinned bot lines and autoPad are untouched.
            if (gs.falling && !gs.done) {
                if (!deckIn) {
                    deckIn = true
                    deckY = p.y - DECK_DROP
                    fallPrevY = marble.mesh.position.y
                    windAcc = 0
                    fallFX.setDeck(true, deckY)
                }
                const mx = marble.mesh.position.x
                const my = marble.mesh.position.y
                const mz = marble.mesh.position.z
                if (fallPrevY > deckY && my <= deckY) {
                    fallFX.punch(mx, deckY, mz)
                    sfx.punch()
                }
                fallPrevY = my
                windAcc += DT
                if (windAcc >= 0.05) {
                    windAcc = 0
                    fallFX.wind(mx, my + 0.8, mz, -gs.vy)
                }
                fallFX.group.position.set(camera.position.x, deckY, camera.position.z)
            } else if (deckIn && !gs.falling) {
                deckIn = false
                fallFX.setDeck(false)
                fallFX.reset()
            }
            fallFX.step(DT)

            // the ghost (#7136): your best run replayed beside you — same
            // pointOf lift as the player marble, translucent, shadowless.
            // It collides with nothing; a memory of a pace, not an obstacle.
            // G toggles the whole presence off (#7149): the else branch hides
            // the mesh and drains the trail, same as a fall or a parked ghost.
            if (ghost && ghostOn && screenRef.current !== 'attract') {
                const gp = poseAt(ghost.d, gs.tick)
                if (gp) {
                    const gh = course.headingOf(gp.s)
                    const gb = course.bankOf(gp.s)
                    const gq = course.pointOf(gp.s, gp.u, gp.y)
                    const gnx = -Math.cos(gh) * Math.sin(gb)
                    const gny = Math.cos(gb)
                    const gnz = Math.sin(gh) * Math.sin(gb)
                    ghostMarble.mesh.position.set(gq.x + gnx * mr, gq.y + gny * mr, gq.z + gnz * mr)
                    const ds = gp.s - ghostLastS
                    const gMoved = Math.abs(ds) > 1e-6
                    ghostLastS = gp.s
                    if (gp.y < -0.1) {
                        // the ghost fell too: tumble it down with it
                        ghostTumble += DT
                        const gw = ghostTumble * 3.1
                        ghostMarble.mesh.rotation.set(gh + gw * 1.2, ghostRoll * 0.9 + gw * 1.7, gw * 0.8)
                    } else {
                        ghostTumble = 0
                        ghostRoll += ds / MARBLE_R
                        ghostMarble.mesh.rotation.y = ghostRoll * 0.9
                        ghostMarble.mesh.rotation.x = gh
                    }
                    ghostMarble.mesh.visible = gp.y > -2.2
                    trailStep(ghostMarble.mesh.visible, gMoved)
                } else { ghostMarble.mesh.visible = false; trailStep(false, false) }
            } else { ghostMarble.mesh.visible = false; trailStep(false, false) }

            // the rival (#7149 item 1): the shelf's resident at its synthesized
            // pace — same pointOf lift as the player, opaque in its own tint,
            // shadowless, colliding with nothing. It hops the gaps (a sine arc
            // over the hole) and weaves inside the deck; its clock is the same
            // axis as yours, so stationAt places it and deltaAt reads it. The G
            // toggle hides it with the rest of the racing presence — "race the
            // shelf alone" means alone.
            if (rivalSheet && ghostOn && screenRef.current !== 'attract') {
                const rs = stationAt(rivalSheet.x, gs.t)
                const ru = rivalU(rivalDef, course, rs)
                const rh = rivalHop(rivalSheet.gaps, rs)
                const rh0 = course.headingOf(rs)
                const rb = course.bankOf(rs)
                const rq = course.pointOf(rs, ru, rh)
                const rnx = -Math.cos(rh0) * Math.sin(rb)
                const rny = Math.cos(rb)
                const rnz = Math.sin(rh0) * Math.sin(rb)
                rivalMarble.mesh.position.set(rq.x + rnx * mr, rq.y + rny * mr, rq.z + rnz * mr)
                const rds = rs - rivalLastS
                rivalLastS = rs
                rivalRoll += rds / MARBLE_R
                rivalMarble.mesh.rotation.y = rivalRoll * 0.9
                rivalMarble.mesh.rotation.x = rh0
                rivalMarble.mesh.visible = true
            } else rivalMarble.mesh.visible = false

            // bumper rings relax after their pop
            for (const bm of bumpers) {
                const s0 = bm.userData.ring.scale.x
                if (s0 > 1.001) bm.userData.ring.scale.setScalar(s0 + (1 - s0) * 0.18)
            }

            // chase-cam: trail the marble along the travel axis, look ahead.
            // The back point used to clamp to s = 0 and ride ~4.8 m over the
            // surface, so at the start of the run the marble sat directly under
            // the camera and mid-run it projects at the frame's bottom edge —
            // the whole subject of the game was out of frame. Trailing relative
            // to the marble itself puts it in the lower third, clear of the
            // footer and chrome. On a fall the camera drops onto the marble
            // so the miss reads as drama: chrome spinning against the open sky.
            const dk = gs.falling ? Math.min(1, -gs.y / 3) : 0
            const look = course.pointOf(Math.min(course.len, gs.s + 6), gs.u * 0.55, gs.y + 1)
            const sinH = Math.sin(h)
            const cosH = Math.cos(h)
            const sideX = cosH
            const sideZ = -sinH
            const tOff = 0.7 * gs.u - gs.u
            const tx = p.x - sinH * 7.2 + nx * 1.2 + sideX * tOff
            const tz = p.z - cosH * 7.2 + nz * 1.2 + sideZ * tOff
            // falling: hold just above the tumbling marble; normal: hold low
            // over the deck, eased upward with hooding height
            const ty = gs.falling ? p.y + 2.4 : p.y + 2.1 + gs.y * 0.55
            if (gs.falling) lookGoal.set(p.x, p.y + mr, p.z)
            else lookGoal.set(look.x, look.y, look.z)
            if (!camInit) { camPos.set(tx, ty, tz); lookSmooth.copy(lookGoal); camInit = true }
            const k = 1 - Math.exp(-5.5 * DT)
            camPos.x += (tx - camPos.x) * k
            camPos.y += (ty - camPos.y) * k
            camPos.z += (tz - camPos.z) * k
            if (shake > 0) {
                shake -= DT
                camPos.x += (Math.random() - 0.5) * shake * 0.3
                camPos.y += (Math.random() - 0.5) * shake * 0.25
            }
            camera.position.copy(camPos)
            lookSmooth.lerp(lookGoal, gs.falling ? 1 - Math.exp(-9 * DT) : k)
            camera.lookAt(lookSmooth.x, lookSmooth.y, lookSmooth.z)
            const wantFov = 56 + Math.min(14, gs.v * 0.8) + (gs.falling ? 6 * dk : 0)
            camera.fov += (wantFov - camera.fov) * 0.08
            camera.updateProjectionMatrix()
            if (sky) sky.mesh.position.copy(camera.position)
            if (clouds) {
                clouds.group.position.set(camera.position.x, 0, camera.position.z)
                for (const c of clouds.puffs) c.sprite.position.x += c.v * DT
            }
            sparkStep(sparks, DT)

            // HUD (DOM refs — no per-frame React)
            const hud = hudRef.current
            if (hud.stage) hud.stage.textContent = `SHELF ${gs.stageIdx + 1}/${STAGE_COUNT} · ${course.name}${gs.cpArmed ? ' ⚑' : ''}`
            if (hud.clock) hud.clock.textContent = fmt(gs.t)
            // the shelf's score, live (#10706 scout): BUMPER +50 and trick banks
            // used to flash and vanish — the player never saw a total grow.
            if (hud.score) hud.score.textContent = `SCORE ${gs.score}`
            if (hud.speed) hud.speed.firstChild.nodeValue = String(Math.round(gs.v * 3.6))
            if (hud.prog) hud.prog.style.width = `${Math.round((gs.s / course.len) * 100)}%`
            // ghost juice (#7149): the pace mark — where your best run was at
            // this moment of your clock, ticked along the progress bar. The
            // G toggle (#7149) darkens it with the rest of the ghost.
            if (hud.gmark) {
                const at = ghost && ghostOn && screenRef.current !== 'attract' && gs.t > 0.6 ? stationAt(ghost.x, gs.t) : null
                if (at != null) {
                    hud.gmark.style.left = `${Math.max(0, Math.min(100, (at / course.len) * 100))}%`
                    hud.gmark.style.opacity = 0.9
                } else hud.gmark.style.opacity = 0
            }
            // the rival's pace mark (#7149 item 1): where the shelf's resident
            // is at this moment of your clock, ticked along in its own tint.
            if (hud.rmark) {
                const at = rivalSheet && ghostOn && screenRef.current !== 'attract' && gs.t > 0.6 ? stationAt(rivalSheet.x, gs.t) : null
                if (at != null) {
                    hud.rmark.style.left = `${Math.max(0, Math.min(100, (at / course.len) * 100))}%`
                    hud.rmark.style.opacity = 0.9
                } else hud.rmark.style.opacity = 0
            }
            if (hud.best) hud.best.textContent = bestRef.current[gs.stageIdx] != null ? `BEST ${fmt(bestRef.current[gs.stageIdx])}` : `PAR ${fmt(course.par)}`
            if (hud.delta) {
                // the race is legible: signed seconds ahead (−, green) or
                // behind (+, amber) your best run at your current station;
                // hidden while the ghost toggle (#7149) is off — a dark GHOST
                // box is the promise that the memory is not racing you
                const racing = ghost && ghostOn && screenRef.current !== 'attract' && !gs.falling && gs.t > 0.6
                if (racing) {
                    const d = deltaAt(ghost.x, gs.t, gs.s)
                    if (d != null) {
                        const ahead = d <= 0
                        hud.delta.textContent = `GHOST ${ahead ? '−' : '+'}${Math.abs(d).toFixed(2)}`
                        hud.delta.style.color = ahead ? '#7df0a8' : '#ffb26e'
                        hud.delta.style.opacity = 1
                        // #8416 item 2: a hidden chip collapses, not just fades —
                        // an opacity-0 GHOST box still held layout, so the RIVAL
                        // chip floated below an empty row instead of anchoring
                        hud.delta.style.display = ''
                        // overtake pop (#7149): a DECISIVE sign flip pulses the
                        // box and blips it (rising when you pass your ghost,
                        // falling when it passes you). Noise around even — two
                        // near-identical runs pacing each other — stays quiet.
                        const flip = overtakeFlip(ghostSign, d)
                        if (flip.pop) {
                            deltaPop = 0.55
                            if (flip.sign < 0) sfx.overtake()
                            else sfx.caught()
                        }
                        ghostSign = flip.sign
                    }
                } else { hud.delta.style.opacity = 0; hud.delta.style.display = 'none' }
                if (deltaPop > 0) {
                    deltaPop -= DT
                    const k = Math.max(0, deltaPop / 0.55)
                    hud.delta.style.transform = `scale(${(1 + 0.38 * k).toFixed(3)})`
                    hud.delta.style.textShadow = `0 0 ${Math.round(16 * k)}px currentColor`
                } else if (hud.delta.style.transform) {
                    hud.delta.style.transform = ''
                    hud.delta.style.textShadow = ''
                }
            }
            if (hud.rdelta) {
                // the rival's own signed readout (#7149 item 1): NAME ±seconds
                // against you at your station — green ahead, amber behind, the
                // same language as the GHOST line. Hidden with the rest when
                // the toggle is off: a dark box is the promise nothing races you.
                const racing = rivalSheet && ghostOn && screenRef.current !== 'attract' && !gs.falling && gs.t > 0.6
                if (racing) {
                    const d = deltaAt(rivalSheet.x, gs.t, gs.s)
                    if (d != null) {
                        const ahead = d <= 0
                        hud.rdelta.textContent = `${rivalDef.name} ${ahead ? '−' : '+'}${Math.abs(d).toFixed(2)}`
                        hud.rdelta.style.color = ahead ? '#7df0a8' : '#ffb26e'
                        hud.rdelta.style.opacity = 1
                        hud.rdelta.style.display = ''   // #8416 item 2: anchor, don't float
                    }
                } else { hud.rdelta.style.opacity = 0; hud.rdelta.style.display = 'none' }
            }
            if (hud.count) {
                if (gs.phase < 1 && screenRef.current === 'play') {
                    hud.count.textContent = String(3 - Math.floor(gs.phase * 3))
                    hud.count.style.opacity = 1
                } else if (goFlash > 0) {
                    goFlash -= DT
                    if (goFlash <= 0) hud.count.style.opacity = 0
                }
            }
            if (hud.pop) {
                flashPop -= DT
                if (flashPop <= 0) hud.pop.style.opacity = 0
            }
        }

        let raf = 0
        let last = performance.now()
        let acc = 0
        function loop(now) {
            raf = requestAnimationFrame(loop)
            acc += Math.min(now - last, 250)
            last = now
            const locked = import.meta.env.DEV && contractHoldsLoop()
            while (acc >= SIM_MS) {
                if (!pausedRef.current && !locked) simTick()
                acc -= SIM_MS
            }
            draw()
            renderer.render(scene, camera)
        }

        function resize() {
            const w = wrap.clientWidth, h = wrap.clientHeight
            renderer.setSize(w, h, false)
            camera.aspect = w / Math.max(1, h)
            camera.updateProjectionMatrix()
        }
        resize()
        window.addEventListener('resize', resize)

        attractLoop()

        // --- input / screens -----------------------------------------------------
        const advance = () => {
            const r = resultRef.current
            if (screenRef.current !== 'over' || !r) return
            if (r.kind === 'clear') startStageRef.current && startStageRef.current(r.next)
            else if (r.kind === 'cp-fall') {
                if (!respawn(gs)) { startStageRef.current && startStageRef.current(gs.stageIdx); return }
                camInit = false
                flashPop = 0
                goFlash = 0.9
                sfx.respawn()
                const hud = hudRef.current
                if (hud.pop) { hud.pop.textContent = 'AT THE GATE'; hud.pop.style.opacity = 1 }
                setResult(null)
                resultRef.current = null
                setMode('play')
            }
            else if (r.kind === 'fall') startStageRef.current && startStageRef.current(gs.stageIdx)
            else { attractRef.current && attractRef.current(); setMode('attract') }
        }
        advanceFnRef.current = advance
        const onKeyDown = (e) => {
            if (e.code === 'Escape' || e.code === 'Backquote' || e.code === 'Slash') {
                if (screenRef.current === 'play') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current) }
                return
            }
            if (pausedRef.current) return
            // ghost visibility toggle (#7149): play-screen only — in attract
            // and over, any key still means "roll on" (a G press there starts
            // or advances, it does not toggle)
            if (screenRef.current === 'play' && e.code === 'KeyG') { toggleGhost(); return }
            keys.add(e.code)
            if (screenRef.current === 'attract') {
                if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
                    const d = e.code === 'ArrowRight' ? 1 : -1
                    const n = (selRef.current + d + STAGE_COUNT) % STAGE_COUNT
                    selRef.current = n
                    setStageSel(n)
                    attractLoop()
                    sfx.pick()
                    return
                }
                if (e.code !== 'Tab') startStage(selRef.current, true)
                return
            }
            if (screenRef.current === 'over') {
                if (e.code !== 'Tab') advance()
            }
        }
        const onKeyUp = (e) => keys.delete(e.code)
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)

        // --- DEV hooks + contract ----------------------------------------------
        if (import.meta.env.DEV) {
            window.__marbleRushTest = {
                get state() { return stateOf(gs) },
                hash: () => stateHash(gs),
                press: (code) => { keys.add(code); if (screenRef.current === 'attract') startStage(selRef.current, true) },
                release: (code) => keys.delete(code),
                setPad: (o) => Object.assign(padRef, o),
                step: (n = 1) => { for (let i = 0; i < n; i++) simTick(); return stateOf(gs) },
                setMode: (m) => { if (m === 'play') startStage(selRef.current, true); else { attractLoop(); setMode('attract') } },
                setStage: (i) => { selRef.current = Math.max(0, Math.min(STAGE_COUNT - 1, i)); setStageSel(selRef.current); attractLoop() },
                probe: () => ({ ...stateOf(gs), seed: gs.seed, screen: screenRef.current, pad: { steer: padRef.steer, throttle: padRef.throttle, brake: padRef.brake, a: padRef.a } }),
                view: () => ({ spinZ: marble.mesh.rotation.z, camY: camera.position.y, envI: marble.mesh.material.envMapIntensity, y: gs.y, falling: gs.falling }),
                forceFall: () => { gs.falling = true; gs.vy = -1 },
                prognose: () => {
                    const snap = JSON.parse(JSON.stringify(gs))
                    let g = 0
                    while (!snap.done && g < 60 * 120) { step(snap, autoPad(snap)); g++ }
                    return { reachable: !!snap.done && !snap.fail, t: Math.round(snap.t * 10) / 10 }
                },
                // the ghost's wiring, for the checks (#7136): is a best-run
                // ghost loaded, is the recording banking, is the mesh placed,
                // what does the delta readout say
                ghostView: () => ({
                    has: !!ghost,
                    t: ghost ? ghost.t : null,
                    recN: runRec.length / 3,
                    vis: ghostMarble.mesh.visible,
                    px: ghostMarble.mesh.position.x, py: ghostMarble.mesh.position.y, pz: ghostMarble.mesh.position.z,
                    delta: hudRef.current.delta ? hudRef.current.delta.textContent : '',
                    dColor: hudRef.current.delta ? hudRef.current.delta.style.color : '',
                    dOp: hudRef.current.delta ? hudRef.current.delta.style.opacity : '',
                    // ghost juice (#7149): the sign memory, the pop state, the
                    // trail length and the pace-mark placement
                    gSign: ghostSign,
                    pop: deltaPop > 0,
                    trail: trailN,
                    mark: hudRef.current.gmark ? { op: hudRef.current.gmark.style.opacity, left: hudRef.current.gmark.style.left } : null,
                    // ghost visibility toggle (#7149): the switch state
                    on: ghostOn,
                }),
                // the rival's wiring (#7149 item 1): is the shelf's resident
                // armed, is its mesh racing, what does its readout say
                rivalView: () => ({
                    has: !!rivalSheet,
                    name: rivalDef ? rivalDef.name : null,
                    vis: rivalMarble.mesh.visible,
                    px: rivalMarble.mesh.position.x, py: rivalMarble.mesh.position.y, pz: rivalMarble.mesh.position.z,
                    delta: hudRef.current.rdelta ? hudRef.current.rdelta.textContent : '',
                    dOp: hudRef.current.rdelta ? hudRef.current.rdelta.style.opacity : '',
                    mark: hudRef.current.rmark ? { op: hudRef.current.rmark.style.opacity, left: hudRef.current.rmark.style.left } : null,
                }),
            }
            mountDbg({
                title: 'MARBLE RUSH',
                getState: () => stateOf(gs),
                actions: [
                    { label: 'FULL SPEED', run: () => { gs.v = 20 } },
                    { label: 'SKIP AHEAD', run: () => { gs.s = Math.min(gs.len - 1, gs.s + 40) } },
                    { label: 'PROGNOSIS', run: () => window.__marbleRushTest.prognose() },
                ],
            })
            exposeGame({
                id: 'marble-rush',
                buttons: ['up', 'down', 'left', 'right', 'a', 'b', 'x', 'y'],
                // #7780/#10719 — one synchronous loop body per contract frame().
                // Without this, frame() read back whatever the rAF loop last
                // drew: a driver that reset+stepped+read in one burst saw stale
                // mesh/readout state (the ghost section raced the render loop —
                // `await` on a sync value never yields to rAF, so DOM fields
                // updated only inside draw() stayed one frame behind). The
                // visual half of the loop body is draw() + render; the sim
                // half is tick.
                draw: () => { draw(); renderer.render(scene, camera) },
                reset: (seed) => {
                    gs = makeGame(seed >>> 0, gs.stageIdx)
                    buildStageArt(gs.stageIdx)
                    runRec = []
                    ghost = ghostFor(gs.stageIdx)
                    ghostRoll = 0
                    ghostLastS = 0
                    ghostTumble = 0
                    ghostSign = 0
                    deltaPop = 0
                    armRival(gs.stageIdx)
                    trailHead = 0
                    trailN = 0
                    trailMesh.visible = false
                    ghostMarble.mesh.visible = false
                    camInit = false
                    setMode('play')
                    return stateOf(gs)
                },
                tick: (pad) => {
                    const sp = {
                        throttle: pad.up ? 1 : 0,
                        steer: typeof pad.x === 'number' && pad.x !== 0 ? pad.x : (pad.right ? 1 : 0) - (pad.left ? 1 : 0),
                        brake: !!pad.down,
                        a: !!pad.a,
                        b: !!pad.b,
                    }
                    if (typeof pad.y === 'number' && pad.y < -0.12) sp.throttle = Math.max(sp.throttle, -pad.y)
                    if (screenRef.current !== 'play') step(gs, autoPad(gs))
                    else { step(gs, sp); pushPose(runRec, gs) }
                    drainEvents()
                    return stateOf(gs)
                },
                state: () => stateOf(gs),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = JSON.parse(JSON.stringify(s)); camInit = false; return stateOf(gs) },
            })
        }
        exposeFeedbackState(() => ({ seed: gs.seed, tick: gs.tick, score: gs.score, done: gs.done, medal: gs.medal, stage: gs.stageIdx + 1 }))

        let rafStarted = false
        if (!rafStarted) { rafStarted = true; raf = requestAnimationFrame(loop) }

        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener('resize', resize)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            startStageRef.current = null
            attractRef.current = null
            advanceFnRef.current = null
            if (import.meta.env.DEV) {
                delete window.__marbleRushTest
                unmountDbg()
                unexposeGame()
            }
            unexposeFeedbackState()
            renderer.dispose()
            if (stageArt) stageArt.mesh.geometry.dispose()
            sparks.geo.dispose()
            sparks.mat.dispose()
            marble.mesh.geometry.dispose()
            marble.shadow.geometry.dispose()
            trailMesh.geometry.dispose()
            trailMesh.material.dispose()
            if (env) env.dispose()
            if (fallFX) { scene.remove(fallFX.group); scene.remove(fallFX.world); fallFX.dispose() }
            canvas.remove()
        }
    }, [setMode])

    const play = screen === 'play'
    const entry = GAMES.find((g) => g.label === 'MARBLE RUSH')

    return (
        <div
            className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none"
            style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}
            onPointerDown={() => {
                if (pausedRef.current) return
                if (screenRef.current === 'attract') startStageRef.current && startStageRef.current(selRef.current, true)
                else if (screenRef.current === 'over' && advanceFnRef.current) advanceFnRef.current()
            }}
        >
            <div ref={stageRef} className="absolute inset-0" />

            <div className={`absolute inset-0 pointer-events-none font-mono transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                <div className="absolute top-[5rem] left-3 bg-black/60 border border-sky-300/40 rounded px-3 py-1.5 text-sky-50" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.75)' }}>
                    <div ref={setHud('stage')} className="text-[11px] tracking-widest font-bold">SHELF 1/10</div>
                    <div ref={setHud('best')} className="text-[10px] tracking-widest text-amber-200/90">PAR</div>
                </div>
                <div className="absolute top-2 left-1/2 -translate-x-1/2 text-center">
                    <div ref={setHud('pop')} className="text-xl font-black text-amber-200 transition-opacity duration-300" style={{ opacity: 0, textShadow: '0 0 14px #f80, 2px 2px 0 #000' }} />
                </div>
                <div ref={setHud('count')} className="absolute top-[30%] left-1/2 -translate-x-1/2 text-8xl font-black italic text-white transition-opacity duration-150" style={{ opacity: 0, textShadow: '0 0 26px rgba(0,0,0,0.9), 4px 4px 0 #26c' }} />
                <div className="absolute top-[5rem] right-3 text-right" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.75)' }}>
                    <div className="bg-black/60 border border-sky-300/40 rounded px-3 py-1.5">
                        <div className="text-[9px] tracking-widest text-sky-200 opacity-90">SPEED</div>
                        <div ref={setHud('speed')} className="text-2xl font-black leading-6 text-sky-50">0<span className="text-[10px] ml-1 text-sky-200/90 tracking-wide">km/h</span></div>
                    </div>
                    <div ref={setHud('clock')} className="mt-1 bg-black/60 border border-sky-300/40 rounded px-3 py-1 text-sm text-sky-50">0:00.00</div>
                    <div ref={setHud('score')} className="mt-1 bg-black/60 border border-sky-300/40 rounded px-3 py-1 text-sm text-amber-200/95">SCORE 0</div>
                    <div ref={setHud('delta')} className="mt-1 bg-black/60 border border-sky-300/40 rounded px-3 py-1 text-sm transition-opacity duration-200" style={{ opacity: 0, display: 'none' }}>GHOST</div>
                    <div ref={setHud('rdelta')} className="mt-1 bg-black/60 border border-sky-300/40 rounded px-3 py-1 text-sm transition-opacity duration-200" style={{ opacity: 0, display: 'none' }}>RIVAL</div>
                </div>
                <div className={`absolute left-1/2 -translate-x-1/2 w-64 ${tallPhone ? 'bottom-[calc(14.5rem+var(--sab,0px))]' : 'bottom-24'}`}>
                    <div ref={setHud('gmark')} className="absolute -top-1 h-[18px] w-[3px] -translate-x-1/2 rounded-full bg-sky-100" style={{ left: '0%', opacity: 0, boxShadow: '0 0 6px rgba(191,224,255,0.9)' }} />
                    <div ref={setHud('rmark')} className="absolute -top-1 h-[18px] w-[3px] -translate-x-1/2 rounded-full" style={{ left: '0%', opacity: 0, backgroundColor: '#ffb84d', boxShadow: '0 0 6px #ffb84d' }} />
                    <div className="h-2.5 rounded bg-black/50 border border-sky-300/30 overflow-hidden">
                        <div ref={setHud('prog')} className="h-full bg-gradient-to-r from-sky-300 to-amber-300" style={{ width: '0%' }} />
                    </div>
                </div>
            </div>

            {screen === 'attract' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 42%, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0.44) 55%, rgba(0,0,0,0.30) 100%)' }}>
                    <h1 className="text-6xl font-black italic mb-2 text-white" style={{ textShadow: '4px 0 0 #2a7fd0, -4px 0 0 #ff9a3c, 0 12px 30px #000' }}>MARBLE RUSH</h1>
                    <p className="text-[10px] tracking-[0.35em] text-sky-200/80 mb-5">TEN SHELVES HUNG IN THE SKY · ONE STICK · MEDALS FOR MERCY</p>
                    <div className="flex w-full max-w-[640px] items-center gap-2 mb-5">
                        <button type="button" onPointerDown={(e) => { e.stopPropagation(); selRef.current = (selRef.current + STAGE_COUNT - 1) % STAGE_COUNT; setStageSel(selRef.current); if (attractRef.current) attractRef.current() }} className="pointer-events-auto shrink-0 px-2 py-1 border border-sky-300/50 rounded text-sky-200/90">◀</button>
                        <div className="flex flex-1 flex-col gap-1">
                            <div className="grid grid-cols-5 gap-1.5">
                                {STAGES.map((s, i) => {
                                    const sel = i === stageSel
                                    const medal = medalOf(i, best[i])
                                    return (
                                        <button
                                            key={s.name}
                                            type="button"
                                            onPointerDown={(e) => { if (sel) return; e.stopPropagation(); selRef.current = i; setStageSel(i); if (attractRef.current) attractRef.current() }}
                                            className={`pointer-events-auto flex flex-col items-center gap-0.5 rounded border px-1 py-1 transition-colors ${sel ? 'border-amber-300/60 bg-amber-300/15' : 'border-sky-300/45 bg-black/80'}`}
                                        >
                                            <span className="flex w-full items-center justify-between px-0.5">
                                                <span className={`text-[12px] font-black leading-none ${sel ? 'text-amber-200' : 'text-sky-100/85'}`}>{i + 1}</span>
                                                <span className="flex items-center gap-1">
                                                    {ghostHas[i] && <span className="h-1.5 w-1.5 rounded-full border border-sky-100/90" style={{ boxShadow: '0 0 5px rgba(191,224,255,0.8)' }} />}
                                                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: MEDAL_COL[medal], opacity: medal === 'none' ? 0.4 : 1, boxShadow: medal === 'none' ? 'none' : `0 0 6px ${MEDAL_COL[medal]}` }} />
                                                </span>
                                            </span>
                                            <span className="w-full truncate text-center text-[8px] leading-tight tracking-wider text-sky-100/90">{s.name}</span>
                                            <span className={`text-[8px] leading-none ${best[i] != null ? 'text-amber-200/90' : 'text-sky-200/70'}`}>{best[i] != null ? fmt(best[i]) : '—'}</span>
                                        </button>
                                    )
                                })}
                            </div>
                            <div className="flex items-center justify-center gap-3 text-[8px] tracking-[0.2em] text-sky-200/80">
                                <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: MEDAL_COL.gold }} /> MEDAL</span>
                                <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full border border-sky-100/80" /> GHOST RUN</span>
                                <span>BEST TIME</span>
                            </div>
                        </div>
                        <button type="button" onPointerDown={(e) => { e.stopPropagation(); selRef.current = (selRef.current + 1) % STAGE_COUNT; setStageSel(selRef.current); if (attractRef.current) attractRef.current() }} className="pointer-events-auto shrink-0 px-2 py-1 border border-sky-300/50 rounded text-sky-200/90">▶</button>
                    </div>
                    <AttractMessage className="mb-6 text-sky-50/85" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-amber-300">{PRESS}</p>
                </div>
            )}

            {screen === 'over' && result && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-sky-50 font-mono px-6">
                    {result.kind === 'fall' && (
                        <>
                            <h2 className="text-4xl font-black mb-1 text-rose-300">DOWN YOU GO</h2>
                            <p className="text-lg mb-3">{result.name} · died at {fmt(result.t)} · run total {result.total}</p>
                            <p className="text-sm text-sky-200/80 mb-4">Brake before the curve, board bridges when the deck is near center.</p>
                            <p className="animate-pulse font-bold">TAP / PRESS ANY KEY · RETRY FROM THE START</p>
                        </>
                    )}
                    {result.kind === 'cp-fall' && (
                        <>
                            <h2 className="text-4xl font-black mb-1 text-emerald-300">THE GATE REMEMBERS</h2>
                            <p className="text-lg mb-3">{result.name} · down at {fmt(result.t)} — back at the checkpoint · shelf {result.score} · run {result.total}</p>
                            <p className="text-sm text-sky-200/80 mb-4">Clock keeps running. Score survives. The gate is lit green — go get the shelf.</p>
                            <p className="animate-pulse font-bold">TAP / PRESS ANY KEY · RETURN TO THE GATE</p>
                        </>
                    )}
                    {result.kind === 'clear' && (
                        <>
                            <h2 className="text-4xl font-black mb-1" style={{ color: MEDAL_COL[result.medal] }}>
                                {result.medal === 'none' ? 'SHELF CLEARED' : `${result.medal.toUpperCase()} MEDAL`}
                            </h2>
                            <p className="text-lg mb-1">{result.name} · {fmt(result.t)} {result.best != null && result.t <= result.best ? '· NEW BEST' : ''}</p>
                            <p className="text-sm mb-1 text-amber-200/95">Shelf score {result.score} · run total {result.total}</p>
                            <p className="text-sm text-sky-200/80 mb-4">Next: {STAGES[result.next].name} — {STAGES[result.next].medals[0]}s for gold</p>
                            <p className="animate-pulse font-bold">TAP / PRESS ANY KEY · ROLL ON</p>
                        </>
                    )}
                    {result.kind === 'final' && (
                        <>
                            <h2 className="text-4xl font-black mb-1 text-amber-300">ALL TEN SHELVES</h2>
                            <p className="text-lg mb-1">Final score {result.score} — all ten shelves banked</p>
                            <p className="text-sm mb-4 flex flex-wrap justify-center gap-x-3 gap-y-1">
                                {result.best.map((b, i) => (
                                    <span key={i} className="text-sky-100/90">{i + 1}·{b != null ? fmt(b) : '—'}</span>
                                ))}
                            </p>
                            <p className="text-sm text-sky-200/80 mb-4">Gold is everywhere the shelf gets narrow. Go collect it.</p>
                            <p className="animate-pulse font-bold">TAP / PRESS ANY KEY · ATTRACT</p>
                        </>
                    )}
                </div>
            )}

            {paused && <PauseOverlay game={entry} onResume={() => { pausedRef.current = false; setPaused(false) }} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default MarbleRushGame
