// ROBOT LAB — Plaicraft robot-sim-kit showcase (issue #1141 stage 1).
//
// Three.js MODERN render of the robot sim kit (src/utils/robot/*): a bench,
// a 4-DOF arm with a parallel gripper, a drawer on real rails, a spring-
// hinged cabinet, a crate and a can. Task: crate into the drawer and close
// it; stow the can in the open cabinet and swing the door shut.
//
// The SIM is pure Node (importable, deterministic); this component only maps
// body poses to meshes and funnels input (stick/keys/pointer) into pads.

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import VirtualControls from '../../components/VirtualControls'
import { useRotateHint } from '../../components/useRotateHint'
import PauseOverlay from '../../components/PauseOverlay'
import { exposeGame, unexposeGame, contractHoldsLoop, recordLiveTick, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { createRobotSim, createAutopilot, createEpisode, saveEpisode, episodeStats, manifestSummary, MANIFEST_REV, WIN_TICKS } from '../../utils/robot'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, NO_GUIDE } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import AttractMessage from '../../components/AttractMessage'

const FIXED_DT = 1000 / 60
const TOUCH = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches
const LITE = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('lite')

        const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Space: 'a', ShiftLeft: 'b', KeyB: 'b' }
        // #4688 — GameChrome paints 124px woodgrain side rails at viewport >=
        // 1200px (fixed, full-height, z-45). This title pinned every overlay
        // to the raw stage edges, so the rails ate the HUD. Mirror the rail
        // numbers (MarioKart/CometDrift precedent) and dock everything inside
        // the boards. Phones keep the edge-free frame.
        const RAIL_MQ = '(min-width: 1200px)'
        const RAIL_W = 124

        const ASSEMBLY = manifestSummary()
        const GATE_COLOR = { ship: 'text-emerald-300', credit: 'text-sky-300', review: 'text-amber-300', never: 'text-rose-400' }
        const JOINT_ROWS = [['yaw', 'YAW'], ['phi1', 'SHL'], ['phi2', 'ELB'], ['gamw', 'WRS']]

        // #5540 art pass: procedural surface textures. The MODERN bar (docs/ART.md)
// asks for "texture, not flat fills" and every big surface in this scene was
// one flat MeshStandardMaterial color. One deterministic canvas painter per
// surface family (seeded LCG — no assets, no Math.random in the draw). The
// luminance-based maps multiply cleanly under each material's existing tint,
// so the palette is unchanged; only the fills gain grain, seams and stencils.
function surfaceTexture(kind, size = 256) {
    const c = document.createElement('canvas')
    const w = kind === 'wall' ? size * 2 : size // the backdrop wall is 7:3 m — a 2:1 canvas keeps pixels square
    c.width = w
    c.height = size
    const g = c.getContext('2d')
    let s = 20261208
    const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
    if (kind === 'wood') {
        // planks with grain streaks + seam shadow, white-based so the wood
        // tint below keeps the hue
        let y = 0
        while (y < size) {
            const h = 40 + Math.floor(rnd() * 28)
            const v = 210 + Math.floor(rnd() * 30)
            g.fillStyle = `rgb(${v},${v},${v})`
            g.fillRect(0, y, size, h)
            for (let i = 0; i < 12; i++) {
                g.strokeStyle = `rgba(110,80,50,${0.06 + rnd() * 0.1})`
                g.lineWidth = 1 + rnd() * 1.4
                g.beginPath()
                const gy = y + 4 + rnd() * (h - 8)
                g.moveTo(0, gy)
                for (let x = 0; x <= size; x += 32) g.lineTo(x, gy + Math.sin(x * 0.05 + i) * 3)
                g.stroke()
            }
            if (rnd() > 0.6) { // knot
                g.fillStyle = 'rgba(90,62,38,0.35)'
                g.beginPath(); g.arc(rnd() * size, y + h / 2, 3 + rnd() * 4, 0, Math.PI * 2); g.fill()
            }
            g.fillStyle = 'rgba(50,34,20,0.4)'
            g.fillRect(0, y, size, 2)
            y += h
        }
    } else if (kind === 'crate') {
        g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, size, size)
        g.strokeStyle = 'rgba(80,55,20,0.55)'; g.lineWidth = 10
        g.strokeRect(8, 8, size - 16, size - 16)
        g.lineWidth = 8
        g.beginPath()
        g.moveTo(14, 14); g.lineTo(size - 14, size - 14)
        g.moveTo(size - 14, 14); g.lineTo(14, size - 14)
        g.stroke()
        for (let i = 0; i < 240; i++) { // scuffs
            g.fillStyle = `rgba(70,50,25,${0.04 + rnd() * 0.1})`
            g.fillRect(rnd() * size, rnd() * size, 2 + rnd() * 14, 1 + rnd() * 2)
        }
        g.strokeStyle = 'rgba(45,30,12,0.8)'; g.lineWidth = 3
        g.strokeRect(size / 2 - 60, size / 2 - 30, 120, 50)
        g.fillStyle = 'rgba(45,30,12,0.8)'
        g.font = 'bold 34px monospace'; g.textAlign = 'center'
        g.fillText('PARTS', size / 2, size / 2 + 12)
    } else if (kind === 'floor') {
        // shop floor: checker tiles, seams, speckle, oil stains
        const cell = size / 4
        for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 4; tx++) {
            g.fillStyle = (tx + ty) % 2 ? '#d9d9d9' : '#efefef'
            g.fillRect(tx * cell, ty * cell, cell, cell)
        }
        g.strokeStyle = 'rgba(30,36,48,0.55)'; g.lineWidth = 2
        for (let i = 0; i <= 4; i++) {
            g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, size); g.stroke()
            g.beginPath(); g.moveTo(0, i * cell); g.lineTo(size, i * cell); g.stroke()
        }
        for (let i = 0; i < 420; i++) {
            const x = rnd() * size, y = rnd() * size
            g.fillStyle = rnd() > 0.85 ? `rgba(15,18,26,${0.12 + rnd() * 0.16})` : `rgba(150,158,172,${0.05 + rnd() * 0.09})`
            g.beginPath(); g.arc(x, y, 0.6 + rnd() * 1.8, 0, Math.PI * 2); g.fill()
        }
    } else if (kind === 'wall') {
        // #6641 art pass: the lab backdrop wall. Paneled grid with seam shadow
        // + chamfer light, corner bolts, pipe runs right, a stencilled bay mark,
        // grime streaks low. White-based luminance so the wall tint keeps hue.
        const grad = g.createLinearGradient(0, 0, 0, size)
        grad.addColorStop(0, '#c9c9c9'); grad.addColorStop(0.55, '#e8e8e8'); grad.addColorStop(1, '#f4f4f4')
        g.fillStyle = grad; g.fillRect(0, 0, size, size)
        const cols = 4, rows = 3
        const pw = w / cols, ph = size / rows
        for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
            const x0 = tx * pw, y0 = ty * ph
            g.fillStyle = 'rgba(40,48,66,0.5)'; g.fillRect(x0, y0, pw, 2)
            g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x0, y0 + 2, pw, 1)
            g.fillStyle = 'rgba(40,48,66,0.4)'; g.fillRect(x0, y0, 2, ph)
            for (const [bx, by] of [[x0 + 10, y0 + 10], [x0 + pw - 10, y0 + 10], [x0 + 10, y0 + ph - 10], [x0 + pw - 10, y0 + ph - 10]]) {
                g.fillStyle = 'rgba(52,60,78,0.55)'; g.beginPath(); g.arc(bx, by, 3.4, 0, Math.PI * 2); g.fill()
                g.fillStyle = 'rgba(240,244,250,0.5)'; g.beginPath(); g.arc(bx - 1, by - 1, 1.2, 0, Math.PI * 2); g.fill()
            }
        }
        for (const px of [w * 0.80, w * 0.86]) { // pipe runs, right
            g.fillStyle = 'rgba(70,78,96,0.5)'; g.fillRect(px, 0, 7, size)
            g.fillStyle = 'rgba(235,240,248,0.35)'; g.fillRect(px + 1, 0, 2, size)
            for (let y = size * 0.12; y < size; y += size * 0.24) {
                g.fillStyle = 'rgba(46,54,72,0.6)'; g.fillRect(px - 3, y, 13, 6)
            }
        }
        g.save() // stencilled bay mark, left
        g.translate(w * 0.16, size * 0.42)
        g.fillStyle = 'rgba(58,66,86,0.5)'
        g.font = `bold ${Math.floor(size * 0.09)}px monospace`
        g.textAlign = 'center'
        g.fillText('BAY 07', 0, 0)
        g.font = `${Math.floor(size * 0.05)}px monospace`
        g.fillText('PLAICRAFT LAB', 0, size * 0.07)
        g.restore()
        for (let i = 0; i < 90; i++) { // grime streaks low on the wall
            const x = rnd() * w, y = size * (0.62 + rnd() * 0.38)
            g.strokeStyle = `rgba(30,36,50,${0.05 + rnd() * 0.1})`
            g.lineWidth = 1 + rnd() * 2
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 6, y + 10 + rnd() * 30); g.stroke()
        }
        for (let i = 0; i < 260; i++) {
            g.fillStyle = `rgba(20,24,34,${0.04 + rnd() * 0.08})`
            g.fillRect(rnd() * w, rnd() * size, 1 + rnd() * 2, 1 + rnd() * 2)
        }
    } else if (kind === 'steel') {
        g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, size, size)
        for (let i = 0; i < 300; i++) { // brush streaks
            g.strokeStyle = `rgba(105,113,128,${0.05 + rnd() * 0.08})`
            g.lineWidth = 1
            const y = rnd() * size
            g.beginPath(); g.moveTo(0, y); g.lineTo(size, y + (rnd() - 0.5) * 6); g.stroke()
        }
        for (let i = 0; i < 40; i++) { // scratches
            g.strokeStyle = `rgba(210,216,226,${0.1 + rnd() * 0.14})`
            const x = rnd() * size, y = rnd() * size
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 40, y + (rnd() - 0.5) * 14); g.stroke()
        }
        for (const [rx, ry] of [[14, 14], [size - 14, 14], [14, size - 14], [size - 14, size - 14], [size / 2, 14], [size / 2, size - 14]]) {
            g.fillStyle = 'rgba(70,78,94,0.5)'
            g.beginPath(); g.arc(rx, ry, 4, 0, Math.PI * 2); g.fill()
            g.fillStyle = 'rgba(235,239,245,0.6)'
            g.beginPath(); g.arc(rx - 1, ry - 1, 1.6, 0, Math.PI * 2); g.fill()
        }
    } else if (kind === 'arm') {
        // painted-steel link plating (#5972 art pass): machined collars at the
        // link ends, a panel seam with chamfer light mid-span, bolt heads and a
        // fine brush grain. White-based luminance so the mint tint below keeps
        // the hue — same trick as the other families.
        g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, size, size)
        for (let i = 0; i < 220; i++) { // brush grain, vertical
            g.strokeStyle = `rgba(96,120,116,${0.04 + rnd() * 0.07})`
            g.lineWidth = 1
            const x = rnd() * size
            g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (rnd() - 0.5) * 5, size); g.stroke()
        }
        const collar = (y) => { // machined collar band: shadow line + chamfer light
            // #8817 gap #2: the old 0.35–0.55 alpha lines washed out at play
            // distance; darker + more opaque so the plating reads on the link.
            g.fillStyle = 'rgba(20,36,34,0.85)'; g.fillRect(0, y, size, 3)
            g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, y + 3, size, 2)
            g.fillStyle = 'rgba(20,36,34,0.55)'; g.fillRect(0, y + 5, size, 1)
        }
        collar(10); collar(size - 15)
        const seam = Math.floor(size * 0.52) // mid-span panel seam
        g.fillStyle = 'rgba(20,36,34,0.6)'; g.fillRect(0, seam, size, 2)
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, seam + 2, size, 1)
        for (const bx of [size * 0.22, size * 0.78]) { // bolt heads on the seam
            g.fillStyle = 'rgba(26,44,41,0.8)'
            g.beginPath(); g.arc(bx, seam + 1, 5, 0, Math.PI * 2); g.fill()
            g.fillStyle = 'rgba(240,246,244,0.55)'
            g.beginPath(); g.arc(bx - 1.4, seam - 0.4, 1.8, 0, Math.PI * 2); g.fill()
        }
        for (let i = 0; i < 26; i++) { // paint scuffs
            g.strokeStyle = `rgba(226,240,236,${0.08 + rnd() * 0.12})`
            g.lineWidth = 1
            const x = rnd() * size, y = rnd() * size
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 22, y + (rnd() - 0.5) * 6); g.stroke()
        }
    } else if (kind === 'can') {
        // full-color label (this material drops its tint; the map carries it)
        g.fillStyle = '#d8464f'; g.fillRect(0, 0, size, size)
        g.fillStyle = '#e6d9b8'; g.fillRect(0, size * 0.32, size, size * 0.36) // label band
        g.fillStyle = '#a83238'
        g.fillRect(0, size * 0.32, size, 6)
        g.fillRect(0, size * 0.68 - 6, size, 6)
        g.fillStyle = '#a83238'
        g.font = 'bold 40px monospace'; g.textAlign = 'center'
        g.fillText('OIL', size / 2, size * 0.55)
        for (let i = 0; i < 160; i++) { // dents + grime
            g.fillStyle = `rgba(60,20,22,${0.05 + rnd() * 0.1})`
            g.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 6, 1 + rnd() * 3)
        }
        g.fillStyle = 'rgba(255,255,255,0.25)'
        g.fillRect(size * 0.08, 0, size * 0.05, size) // highlight stripe
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 4
    return t
}

// #7237 legibility pass: the six task goals as a live checklist. The old
// prose objective line ("PUT THE CRATE IN THE DRAWER · STOW THE CAN · CLOSE
// UP") became this — same information, but each goal shows whether it has
// landed and what it pays. Points ride only at >=640px: on a phone the strip
// budget wraps the chips to three rows and would eat the torque panel below.
// The won/lost screens always carry them (GoalChips is reused there).
const GOAL_ROWS = [
    ['drawerOpen', 'DRAWER OPEN', 50],
    ['crateIn', 'CRATE IN', 100],
    ['drawerClosed', 'DRAWER SHUT', 50],
    ['doorOpen', 'CAB OPEN', 50],
    ['canIn', 'CAN IN', 100],
    ['doorClosed', 'CAB SHUT', 50],
]
const GOAL_TOTAL = GOAL_ROWS.reduce((s, r) => s + r[2], 0)
// #8817 gap #4 (ART.md rule 6): the attract used to stack tagline + press
// prompt + Y hint at once. The title keeps its press-prompt line (the
// AttractMessage contract, #365); these are the rotating facts — one on
// screen at a time. The Y hint leads: #1663 taught Y before the first press.
const ROBOT_ATTRACT = [
    'PRESS Y TO WATCH THE PROVEN RUN · AT A FRESH BENCH',
    'A PLAICRAFT MANIPULATION SANDBOX',
]
function GoalChips({ goals, flashKey = null }) {
    return (
        <div className="mt-0.5 flex max-w-[530px] flex-wrap gap-1 font-mono text-[9px] leading-[13px]">
            {GOAL_ROWS.map(([k, lbl, pts]) => {
                const on = !!goals?.[k]
                const flash = flashKey === k
                return (
                    <span
                        key={k}
                        className={`border px-1 ${on ? 'border-emerald-400/70 text-emerald-300' : 'border-slate-600/60 text-slate-500'} ${flash ? 'border-white bg-emerald-400/25 text-white' : ''}`}
                    >
                        {on ? '✓ ' : ''}{lbl}<span className="hidden sm:inline"> {pts}</span>
                    </span>
                )
            })}
        </div>
    )
}

export default function RobotLab() {
            const mountRef = useRef(null)
            const canvasRef = useRef(null)
            const [phase, setPhase] = useState('attract')
            // #2187: attract copy over the rotate card's dismiss button fails
            // #1099 on phones at CI font widths — get out of its way (#1748).
            const rotHint = useRotateHint()
            const [paused, setPaused] = useState(false)
            const [tq, setTq] = useState(null)
            // #7237 legibility: result freezes the final score + goals for the
            // won/lost screens; goalFlash names the chip that just landed.
            const [result, setResult] = useState(null)
            const [goalFlash, setGoalFlash] = useState(null)
            // #7257 item 1: the goal payoff toast — names the landed goal and
            // its payout at the hand for ~1.3 s (the chip flash alone reads as
            // noise on a phone at arm's length).
            const [goalToast, setGoalToast] = useState(null)
            const [runs, setRuns] = useState(() => episodeStats())
            const [wristOn, setWristOn] = useState(true)
            const phaseRef = useRef('attract')
            const pausedRef = useRef(false)
            const wristRef = useRef(true)
            const [watching, setWatching] = useState(false) // #1637 WATCH: the proven autopilot drives the arm
            const watchingRef = useRef(false)
            const [noGuide, setNoGuide] = useState(false) // #1637 honesty: off the proven line, Y declines
            const noGuideRef = useRef(false)
            // #4688 — rail inset, mirrored from the chrome (state for the JSX,
            // ref for the loop, which can't see React state).
            const [railInset, setRailInset] = useState(() =>
                typeof window !== 'undefined' && !!window.matchMedia?.(RAIL_MQ)?.matches ? RAIL_W : 0)
            const railInsetRef = useRef(railInset)
            // #4688 — the pill rides the rail too; short wrapper text (the
            // watchphonecheck strip needs the #1656 block reachable in the
            // window before the pill element), so the offset lives in a const.
            const pillRight = railInset > 0 ? `calc(0.75rem + var(--sar, 0px) + ${railInset}px)` : 'calc(0.75rem + var(--sar, 0px))'
            useEffect(() => {
                if (typeof window === 'undefined' || !window.matchMedia) return undefined
                const mq = window.matchMedia(RAIL_MQ)
                const on = (e) => {
                    railInsetRef.current = e.matches ? RAIL_W : 0
                    setRailInset(railInsetRef.current)
                }
                railInsetRef.current = mq.matches ? RAIL_W : 0
                on({ matches: mq.matches })
                mq.addEventListener('change', on)
                return () => mq.removeEventListener('change', on)
            }, [])
            useEffect(() => { phaseRef.current = phase }, [phase])
            useEffect(() => { pausedRef.current = paused }, [paused])

    useEffect(() => {
        const mount = mountRef.current
        const canvas = canvasRef.current
        const W = () => mount.clientWidth || 640
        const H = () => mount.clientHeight || 480
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LITE, preserveDrawingBuffer: true })
        renderer.setPixelRatio(LITE ? 1 : Math.min(window.devicePixelRatio || 1, TOUCH ? 1.5 : 2))
        renderer.setSize(W(), H(), false)
        renderer.shadowMap.enabled = !LITE
        renderer.setClearColor(0x10151f)
        renderer.toneMapping = THREE.ACESFilmicToneMapping
        renderer.toneMappingExposure = 1.0

        // #4124 art pass: environment reflections + tone map. Without an
        // env sample the metalness on steel/crate/can does nothing and the
        // scene reads flat — the PMREM room is the cheap, in-code lift.
        const pmrem = new THREE.PMREMGenerator(renderer)
        const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
        pmrem.dispose()

        const scene = new THREE.Scene()
        scene.environment = envMap
        // #11516 art pass: the look page's room is dark blue-black, so the env
        // sample carries reflections only — at 0.4 it lifted every surface to a
        // mid value and the night shift read as a lit showroom.
        scene.environmentIntensity = 0.15
        // #6641: fog pushed out so the backdrop wall (~3 m) reads hazy-but-present
        // while the bench (1.3–2 m) stays crisp; the far floor still fades.
        // #8817 gap #3: one step lighter — the wall faces away from the key,
        // so off-strip it fell to near-black and the arm lost its backdrop.
        scene.fog = new THREE.Fog(0x161d2b, 2.6, 6.0)
        const cam = new THREE.PerspectiveCamera(46, W() / H(), 0.05, 12)
        const CAM_BASE = [0.12, 1.52, 1.18]
        cam.position.set(...CAM_BASE)
        cam.lookAt(0, 0.9, -0.18)
        // #11516 art pass: the key is a directional — no falloff, so at 2.6 it
        // flooded bench, floor and wall to one mid value and no pool could read.
        // Demoted to shadow direction; the warm rake spot below carries the pool.
        const key = new THREE.DirectionalLight(0xfff2df, 0.4)
        key.position.set(1.4, 2.4, 1.6)
        key.castShadow = !LITE
        scene.add(key)
        // #10086 round 2 gap #2: night shift, measured. The hemi sky at 1.1
        // lifted every surface to a teal wash, so the warm bench pool competed
        // with the background instead of sitting in a dark room. #11516: at 0.6
        // the floor still read light — 0.25 keeps shadow sides off pure black
        // without lifting the room out of the dark.
        scene.add(new THREE.HemisphereLight(0x9db4d8, 0x1c2333, 0.15))
        // #8817 gap #3: the rim sat 0.9 m off the set at distance 3, so its
        // teal never landed. It now hugs the arm's left flank at bench height
        // and actually grazes the links and the cabinet's right face.
        // #10086 round 2 gap #2: distance pulled 4.5 -> 2.4 so the teal stays
        // on the arm and cabinet — at 4.5 it washed the slate wall cyan and
        // the room read as a teal wash, not a night shift. #11516 art pass:
        // intensity 6 -> 2.0 — at 6 the rim sat 0.9 m off the left bench and
        // flooded it teal (the wood read green-khaki, a fill, not a night).
        const rim = new THREE.PointLight(0x35e0c8, 2.0, 2.4)
        rim.position.set(-0.72, 1.32, -0.72)
        scene.add(rim)
        // #8817 gap #3: the work pool. A cool task spot over the bench's work
        // zone gives the frame a value hierarchy — machinery brightest, bench
        // mid, backdrop dark — where the warm key alone left the wood the most
        // detailed thing on screen. Cone falloff only, no shadow map: the key
        // light already carries shadows, and CI stays cheap.
        // #8817 gap #3: the work pool. #11516 art pass: the look page puts the
        // cool spot on the FLOOR ("a cool spot pools the floor") and the warm
        // rake on the bench — the cool cone moves down to the bench foot so the
        // foreground floor wears the pool and the bench belongs to the warm rake.
        const pool = new THREE.SpotLight(0xd9ecff, 11, 6, 0.62, 0.55, 1.6)
        pool.position.set(0.28, 2.05, 0.52)
        pool.target.position.set(-0.05, 0, 0.62)
        scene.add(pool)
        scene.add(pool.target)
        // #11516 art pass: the look page's warm rake — a cone-falloff spot over
        // the bench so the wood wears a pool with dark edges at the frame sides
        // instead of the old global key's even wash. No shadow map: the key
        // still carries the arm's shadow on the wood.
        const rake = new THREE.SpotLight(0xfff2df, 15, 3.0, 0.3, 0.45, 1.7)
        rake.position.set(0.62, 1.98, 0.78)
        rake.target.position.set(0, 0.92, -0.12)
        scene.add(rake)
        scene.add(rake.target)

        const wcam = new THREE.PerspectiveCamera(58, 4 / 3, 0.02, 4)

        // #5540: tints unchanged; the maps carry the surface detail
        const woodTex = surfaceTexture('wood')
        woodTex.repeat.set(2, 1)
        const floorTex = surfaceTexture('floor')
        floorTex.repeat.set(4, 4)
        const mat = {
            steel: new THREE.MeshStandardMaterial({ color: 0x9fb0c4, map: surfaceTexture('steel'), metalness: 0.85, roughness: 0.35 }),
            dark: new THREE.MeshStandardMaterial({ color: 0x2b3648, metalness: 0.6, roughness: 0.5 }),
            wood: new THREE.MeshStandardMaterial({ color: 0x7c5a38, map: woodTex, roughness: 0.8 }),
            crate: new THREE.MeshStandardMaterial({ color: 0xe0a13c, map: surfaceTexture('crate'), roughness: 0.55 }),
            // #7245: a 0.7-metal can is a mirror in a dark cabinet — it reflects
            // nothing and reads as a black slab. Half-metal, half-diffuse so the
            // cab light actually lands on it; the cap stays plated.
            can: new THREE.MeshStandardMaterial({ map: surfaceTexture('can'), metalness: 0.4, roughness: 0.45 }),
            canCap: new THREE.MeshStandardMaterial({ color: 0xb9c2cc, metalness: 0.8, roughness: 0.35 }),
            // #11516 art pass: same declared-look fix as the arm — the accent
            // wore the bright base + dark emissive that never glowed.
            accent: new THREE.MeshStandardMaterial({ color: 0x157061, emissive: 0x2fd8c0, emissiveIntensity: 0.9, roughness: 0.4 }),
            // #5972 art pass: the arm link wears the same plated language as the
            // bench and cabinet — machined collars, seam, bolts, brush grain.
            // #10086 round 2 gap #3: the warm key washed the emissive to pale
            // teal-grey at play distance, so "the only moving light in the room"
            // did not read. #11516 art pass: two causes — the emissive was a DARK
            // teal (0x0f7a68) that never glowed, and the bright base (0x35e0c8)
            // sat in ACES' pale shoulder under the flooded key. Now the base is a
            // dark teal for the machined map to grain, and the emissive IS the
            // glow colour at an intensity ACES holds: the arm glows in the dark.
            // #12970 art pass: 1.15 sat in ACES' pale shoulder and washed the
            // whole link to flat pale-blue — the plating, collars and grain
            // never read. 0.5 keeps the teal hue so the machined map shows; the
            // "only moving light" job now belongs to armGlow + the chamfer strips.
            arm: new THREE.MeshStandardMaterial({ color: 0x157061, emissive: 0x35e0c8, emissiveIntensity: 0.5, roughness: 0.4, map: surfaceTexture('arm') }),
            floor: new THREE.MeshStandardMaterial({ color: 0x171e2b, map: floorTex, roughness: 0.9 }),
        }
        const box = (w, h, d, m, x, y, z, parent = scene) => {
            const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
            o.position.set(x, y, z)
            o.castShadow = !LITE
            o.receiveShadow = !LITE
            parent.add(o)
            return o
        }
        // #8817 gap #2: cylinder helper for the arm's machined detail — collars,
        // pivots and shafts read as geometry at play distance, where the 3 px
        // texture collars of the #5972 pass do not.
        const cyl = (r, h, m, x, y, z, parent = scene, axis = 'y') => {
            const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), m)
            if (axis === 'x') o.rotation.z = Math.PI / 2
            if (axis === 'z') o.rotation.x = Math.PI / 2
            o.position.set(x, y, z)
            o.castShadow = !LITE
            parent.add(o)
            return o
        }

        let sim = createRobotSim(1)

        const ground = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), mat.floor)
        ground.rotation.x = -Math.PI / 2
        ground.receiveShadow = !LITE
        scene.add(ground)
        // #6641 art pass: the lab backdrop. Before this the bench floated in a
        // void — the top half of every frame was empty clear-color. One paneled
        // wall plus a light strip give the scene a room; pure art, no sim body.
        // #10086 round 2 gap #2: the slate fell a step darker (0x46536e ->
        // 0x323e56) so the wall drops off behind the bench — the look page's
        // "dark blue-black room, one warm task-light pool" — while #8817's
        // hazy-but-present backdrop survives: the strip still rims the panel.
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(7, 3), new THREE.MeshStandardMaterial({ color: 0x323e56, map: surfaceTexture('wall', 512), roughness: 0.92, metalness: 0.08 }))
        wall.position.set(0, 1.0, -1.8)
        scene.add(wall)
        const housing = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.12, 0.03), new THREE.MeshStandardMaterial({ color: 0x11161f, roughness: 0.7 }))
        housing.position.set(0, 1.32, -1.79)
        scene.add(housing)
        const strip = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.045, 0.02), new THREE.MeshStandardMaterial({ color: 0x0a0f18, emissive: 0x2fd8c0, emissiveIntensity: 1.5, roughness: 0.4 }))
        strip.position.set(0, 1.32, -1.775)
        scene.add(strip)
        // #8817 gap #3: the strip is the wall's only diegetic source — a wider,
        // stronger wash so the backdrop reads as a room, not a black void.
        const stripGlow = new THREE.PointLight(0x2fd8c0, 2.0, 3.6) // the strip casts on the bench back edge
        stripGlow.position.set(0, 1.3, -1.55)
        scene.add(stripGlow)
        const benchTop = box(1.8, 0.05, 1.1, mat.wood, 0, 0.875, -0.15)
        benchTop.userData.kit = 'bench'
        const legs = [[-0.82, -0.55], [0.82, -0.55], [-0.82, 0.28], [0.82, 0.28]].map(([x, z]) => box(0.06, 0.86, 0.06, mat.dark, x, 0.43, z))
        void legs

        // #7240: draw what the sim runs. The drawer is an open-top compound
        // (props.js createDrawer: bottom + four 12 mm walls) and the cabinet an
        // open-front carcass (createCabinet: back + two sides + top, bench top
        // as floor). Solid boxes used to hide the two payoff props — the crate
        // riding the drawer cavity and the can stowed in the cabinet — inside
        // opaque geometry, and the drawn door was 2× its collider. Mesh now
        // matches collider panel for panel; the camera looks down at the bench,
        // so both cavities read from the default view.
        const WALL = 0.012 // transcribed wall thickness — props.js T
        const drawerMesh = new THREE.Group()
        drawerMesh.userData.kit = 'drawer'
        // local to the drawer body center; compound halves [.20, .045, .16]
        box(0.376, WALL, 0.296, mat.steel, 0, -0.045 + WALL / 2, 0, drawerMesh) // bottom
        box(WALL, 0.09, 0.32, mat.steel, -0.194, 0, 0, drawerMesh) // left wall
        box(WALL, 0.09, 0.32, mat.steel, 0.194, 0, 0, drawerMesh) // right wall
        box(0.4, 0.09, WALL, mat.steel, 0, 0, -0.154, drawerMesh) // back wall
        box(0.4, 0.09, WALL, mat.steel, 0, 0, 0.154, drawerMesh) // front wall
        for (const p of drawerMesh.children) p.userData.kit = 'drawer'
        scene.add(drawerMesh)

        const meshes = {
            base: box(0.11, 0.42, 0.11, mat.dark, 0, 1.11, -0.30),
            yoke: box(0.1, 0.1, 0.09, mat.steel, 0, 1.30, -0.30),
            upper: box(0.064, 0.30, 0.064, mat.steel, 0, 1.2, -0.30),
            fore: box(0.056, 0.30, 0.056, mat.arm, 0, 1.1, -0.20),
            hand: box(0.07, 0.04, 0.06, mat.steel, 0, 1.0, -0.10),
            fingerL: box(0.024, 0.07, 0.04, mat.dark, 0.04, 0.95, -0.10),
            fingerR: box(0.024, 0.07, 0.04, mat.dark, -0.04, 0.95, -0.10),
            drawer: drawerMesh,
            handle: box(0.12, 0.02, 0.02, mat.accent, 0.16, 1.002, 0.088),
            // door = the door collider (props.js: half .112 × .118 × T/2); the
            // old .28 × .26 × .024 box was 25% wider and 2× thicker than the
            // panel the hinge actually swings.
            door: box(0.224, 0.236, WALL, mat.steel, -0.244, 1.03, -0.074),
            knob: box(0.03, 0.03, 0.03, mat.accent, -0.334, 1.03, -0.053),
            crate: box(0.065, 0.065, 0.065, mat.crate, 0.05, 0.93, 0.15),
            can: new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.09, 18), [mat.can, mat.canCap, mat.canCap]),
        }
        meshes.can.castShadow = !LITE
        scene.add(meshes.can)
        // #7240: cabinet carcass — back panel, two sides, top; open front (the
        // door covers it) and open bottom (the bench top is the floor). Static:
        // the anchor body never moves (props.js createCabinet). The old solid
        // box's drawn front face sat 0.12 m in FRONT of the physics opening, so
        // the stowed can was behind geometry even with the door swung open.
        const cabinetMesh = new THREE.Group()
        box(0.28, 0.26, WALL, mat.dark, -0.26, 1.03, -0.39, cabinetMesh) // back
        box(WALL, 0.26, 0.30, mat.dark, -0.394, 1.03, -0.24, cabinetMesh) // left side
        box(WALL, 0.26, 0.30, mat.dark, -0.126, 1.03, -0.24, cabinetMesh) // right side
        box(0.28, WALL, 0.30, mat.dark, -0.26, 1.154, -0.24, cabinetMesh) // top
        scene.add(cabinetMesh)
        // #12059: the carcass is pickable — with a payload in the hand, a tap
        // on the cabinet INTERIOR is the only tap route that can place it in
        // (the door panel swings clear of the opening once open). kit='door':
        // empty-hand tap opens the door; carrying tap('door', point) is the
        // place intent (sim.tap routes carrying+point ahead of the open
        // macros, which would unlatch-drop the payload in front of the box).
        cabinetMesh.userData.kit = 'door'
        for (const p of cabinetMesh.children) p.userData.kit = 'door'
        // #7240: appliance interior light. The carcass top panels the key light
        // and the hemi sky, so an unlit payoff is no payoff — the stowed can
        // needs its own glow to read through the open front.
        // #7245: 0.5 cd at 0.5 m decayed to nothing by the can; 0.9 at 0.65 m
        // reaches the back panel and the stowed can without leaking past the
        // carcass onto the bench.
        const cabLight = new THREE.PointLight(0xffd9a6, 0.9, 0.65, 2)
        cabLight.position.set(-0.22, 1.05, -0.14)
        scene.add(cabLight)
        // #10086 round 3 gap #3: the pose-locked A/B (seed 42 tick 30, emissive
        // 2.0 vs 0 on the same deterministic pose) measured the arm emissive's
        // whole contribution at +15 lum AND a desaturation (forearm teal +65 ->
        // +49): ACES pushes a big emissive surface into its pale shoulder, so
        // the arm brightens but never reads as a light. The look page's "the
        // only moving light in it" needs the arm to CAST, not just glow: a
        // short-throw teal point light parented to the forearm's hand end pools
        // teal on whatever the gripper works over and moves with the arm.
        // cabLight's distance discipline keeps the pool off the room (gap #2's
        // dark bench survives — measured, bench-near-arm vs bench-far).
        const armGlow = new THREE.PointLight(0x35e0c8, 1.5, 0.75, 2)
        armGlow.position.set(0, -0.17, 0.15)
        meshes.fore.add(armGlow)
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.013, 0.016, 10), mat.dark)
        lens.position.set(0, 0.028, 0)
        meshes.hand.add(lens)
        meshes.drawer.userData.kit = 'drawer'
        meshes.door.userData.kit = 'door'
        meshes.crate.userData.kit = 'crate'
        meshes.can.userData.kit = 'can'
        meshes.handle.userData.kit = 'drawer'
        meshes.knob.userData.kit = 'door'

        // #8817 gap #2 — the arm is the game's declared "one thing that gets
        // real care", but at play distance it read as a plain teal column: the
        // texture collars are a few px on a 0.30 m link, and the wrist hinge
        // sits 85 mm above the 40 mm-tall hand body with nothing bridging the
        // gap. Fix is geometry, not pixels: dark machined collars at every
        // joint (strong value contrast against the teal at any distance), a
        // wrist shaft + actuator disc, a yoke with uprights and a cross bolt,
        // and a dressed base column. Every piece is a child of its link mesh,
        // so sync()'s put() still drives the whole chain — no sim change.
        // --- base column: foot flange, head collar, corner bolts, accent strip ---
        box(0.17, 0.025, 0.17, mat.steel, 0, -0.19, 0, meshes.base)
        box(0.135, 0.03, 0.135, mat.steel, 0, 0.175, 0, meshes.base)
        box(0.014, 0.26, 0.008, mat.accent, 0, -0.01, 0.057, meshes.base)
        for (const [bx, bz] of [[-0.07, -0.07], [0.07, -0.07], [-0.07, 0.07], [0.07, 0.07]]) {
            cyl(0.009, 0.012, mat.dark, bx, -0.172, bz, meshes.base)
        }
        // --- shoulder yoke: uprights + cross bolt (the yaw housing) ---
        box(0.016, 0.11, 0.086, mat.dark, 0.058, 0.012, 0, meshes.yoke)
        box(0.016, 0.11, 0.086, mat.dark, -0.058, 0.012, 0, meshes.yoke)
        cyl(0.013, 0.145, mat.steel, 0, 0.03, 0, meshes.yoke, 'x')
        cyl(0.02, 0.012, mat.dark, 0.074, 0.03, 0, meshes.yoke, 'x')
        cyl(0.02, 0.012, mat.dark, -0.074, 0.03, 0, meshes.yoke, 'x')
        cyl(0.062, 0.024, mat.dark, 0, -0.062, 0, meshes.yoke) // yaw collar onto the column
        // --- upper link: shoulder + elbow collars (hinge axis = local X) ---
        cyl(0.044, 0.058, mat.dark, 0, 0.122, 0, meshes.upper, 'x')
        cyl(0.038, 0.062, mat.dark, 0, -0.122, 0, meshes.upper, 'x')
        // --- fore link: elbow + wrist collars, mid-span band ---
        cyl(0.042, 0.054, mat.dark, 0, 0.122, 0, meshes.fore, 'x')
        cyl(0.034, 0.05, mat.dark, 0, -0.122, 0, meshes.fore, 'x')
        box(0.062, 0.026, 0.062, mat.dark, 0, 0.012, 0, meshes.fore)
        // --- hand: wrist shaft bridging hinge-to-body + actuator disc at the hinge ---
        cyl(0.021, 0.068, mat.steel, 0, 0.054, 0, meshes.hand)
        cyl(0.03, 0.018, mat.dark, 0, 0.082, 0, meshes.hand, 'x')
        // #12970 art pass: the look page promises machined collars, chamfer
        // lights, bolt heads and a gripper that really closes. #8817 put collars
        // on the joints, but at play distance the links still read as plain pale
        // boxes and the fingers as flat plates. This pass gives the arm its
        // machined read: chamfer-light strips down the link corner edges, bolt
        // heads ringing every collar face, and two-segment fingers with grip
        // pads. Every piece is a child of its link mesh, so sync()'s put() still
        // drives the whole chain — no sim change.
        const chamfer = new THREE.MeshStandardMaterial({ color: 0x0a0f18, emissive: 0x35e0c8, emissiveIntensity: 2.4, roughness: 0.4 })
        // --- chamfer lights: glow strips proud of the four corner edges ---
        // (first attempt sat flush at 0.005 wide and read as nothing; the
        // strips must protrude ~4 px at play distance to catch the eye)
        for (const [link, half] of [[meshes.upper, 0.032], [meshes.fore, 0.028]]) {
            for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
                box(0.008, 0.24, 0.008, chamfer, sx * half, 0, sz * half, link)
            }
        }
        // --- bolt heads on the camera-facing link faces at each collar ---
        // (the hinge-axis ±x faces are edge-on to the play camera — the first
        // pass put bolts there and they never read; these face the view)
        const boltRing = (link, y, r, half) => {
            for (const sz of [1, -1]) for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
                cyl(0.006, 0.006, mat.dark, dx * r * 0.62, y + dy * r * 0.62, sz * (half + 0.002), link, 'z')
            }
        }
        boltRing(meshes.upper, 0.122, 0.032, 0.032)
        boltRing(meshes.upper, -0.122, 0.030, 0.032)
        boltRing(meshes.fore, 0.122, 0.028, 0.028)
        boltRing(meshes.fore, -0.122, 0.026, 0.028)
        // --- gripper: two-segment fingers — grip pad on the inner face,
        // knuckle disc at the hinge; the sim's aperture still drives the pair ---
        for (const [finger, inward] of [[meshes.fingerL, -1], [meshes.fingerR, 1]]) {
            box(0.007, 0.045, 0.032, mat.dark, inward * 0.0155, -0.006, 0, finger)
            cyl(0.011, 0.028, mat.steel, -inward * 0.008, 0.028, 0, finger, 'x')
        }

        // --- stage 4a juice (issue #1570 item 3): contact sparks and dust ----
        // One additive-blended THREE.Points pool — fade happens in the color
        // (additive black = invisible), so no per-particle alpha shader and no
        // new asset files. Sparks are hot cyan and fast; dust is tan, slow,
        // and settles. Spawn sites: slips (grinding pads), hard landings
        // (cargo slamming the bench), grip strikes.
        const P_MAX = 96
        const pPos = new Float32Array(P_MAX * 3)
        const pCol = new Float32Array(P_MAX * 3)
        const pGeo = new THREE.BufferGeometry()
        pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
        pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3))
        const points = new THREE.Points(pGeo, new THREE.PointsMaterial({
            size: 0.016, vertexColors: true, transparent: true, opacity: 0.95,
            depthWrite: false, blending: THREE.AdditiveBlending,
        }))
        points.frustumCulled = false
        scene.add(points)
        const parts = []
        const spawn = (n, p, kind) => {
            for (let i = 0; i < n && parts.length < P_MAX; i++) {
                const r = Math.random
                if (kind === 'spark') {
                    parts.push({ x: p[0], y: p[1], z: p[2], vx: (r() - 0.5) * 1.6, vy: r() * 1.4, vz: (r() - 0.5) * 1.6, life: 0.22 + r() * 0.14, max: 0.36, c: [0.45, 1.0, 0.9] })
                } else {
                    parts.push({ x: p[0] + (r() - 0.5) * 0.03, y: p[1], z: p[2] + (r() - 0.5) * 0.03, vx: (r() - 0.5) * 0.35, vy: 0.12 + r() * 0.25, vz: (r() - 0.5) * 0.35, life: 0.5 + r() * 0.3, max: 0.8, c: [0.5, 0.4, 0.26] })
                }
            }
        }
        const stepParts = () => {
            for (let i = parts.length - 1; i >= 0; i--) {
                const q = parts[i]
                q.life -= FIXED_DT
                if (q.life <= 0) { parts.splice(i, 1); continue }
                q.vy -= (q.c[0] > 0.4 && q.c[1] > 0.9 ? 6.5 : 1.6) * FIXED_DT
                q.x += q.vx * FIXED_DT; q.y += q.vy * FIXED_DT; q.z += q.vz * FIXED_DT
            }
            for (let i = 0; i < P_MAX; i++) {
                const q = parts[i]
                if (!q) { pPos[i * 3] = 0; pPos[i * 3 + 1] = -5; pPos[i * 3 + 2] = 0; pCol[i * 3] = pCol[i * 3 + 1] = pCol[i * 3 + 2] = 0; continue }
                const f = Math.max(0, q.life / q.max)
                pPos[i * 3] = q.x; pPos[i * 3 + 1] = q.y; pPos[i * 3 + 2] = q.z
                pCol[i * 3] = q.c[0] * f; pCol[i * 3 + 1] = q.c[1] * f; pCol[i * 3 + 2] = q.c[2] * f
            }
            pGeo.attributes.position.needsUpdate = true
            pGeo.attributes.color.needsUpdate = true
        }

        // #8817 gap #3: ambient motes — the MODERN bar asks for particles on
        // the set itself, not only on impacts. A second tiny Points cloud of
        // slow-drifting dust hanging in the work pool's air; wraps at the top
        // of its volume, never touches the sim.
        const M_MAX = 40
        const mPos = new Float32Array(M_MAX * 3)
        const mGeo = new THREE.BufferGeometry()
        mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3))
        const motes = new THREE.Points(mGeo, new THREE.PointsMaterial({
            size: 0.011, color: 0x9fc4d8, transparent: true, opacity: 0.4,
            depthWrite: false, blending: THREE.AdditiveBlending,
        }))
        motes.frustumCulled = false
        scene.add(motes)
        const moteSeed = []
        for (let i = 0; i < M_MAX; i++) {
            moteSeed.push({
                x: -0.9 + Math.random() * 1.8, y: 0.95 + Math.random() * 0.85,
                z: -0.9 + Math.random() * 1.3, vy: 0.00002 + Math.random() * 0.00002,
                ph: Math.random() * Math.PI * 2,
            })
        }
        const stepMotes = (t) => {
            for (let i = 0; i < M_MAX; i++) {
                const m = moteSeed[i]
                m.y += m.vy * FIXED_DT
                if (m.y > 1.85) m.y = 0.95
                mPos[i * 3] = m.x + Math.sin(t * 0.0004 + m.ph) * 0.03
                mPos[i * 3 + 1] = m.y
                mPos[i * 3 + 2] = m.z + Math.cos(t * 0.0003 + m.ph) * 0.02
            }
            mGeo.attributes.position.needsUpdate = true
        }

        const sync = () => {
            const st = sim.state()
            const bodies = { ...sim.arm.bodies }
            const put = (m, b) => {
                m.position.set(b.position.x, b.position.y, b.position.z)
                m.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w)
            }
            for (const k of ['yoke', 'upper', 'fore', 'hand', 'fingerL', 'fingerR']) put(meshes[k], bodies[k])
            put(meshes.drawer, sim.drawer.body)
            if (drawerHit.t > 0) {
                // decaying tilt wobble — put() above reset the quaternion this
                // frame, so the offset is transient and never fights the rail.
                const k = drawerHit.t / 0.18
                meshes.drawer.rotateX(0.05 * drawerHit.s * k * Math.sin((0.18 - drawerHit.t) * 80))
            }
            put(meshes.door, sim.cabinet.body)
            meshes.handle.position.copy(meshes.drawer.position).add(new THREE.Vector3(0, 0.057, 0.168).applyQuaternion(meshes.drawer.quaternion))
            meshes.knob.position.copy(meshes.door.position).add(new THREE.Vector3(-0.09, 0, 0.021).applyQuaternion(meshes.door.quaternion))
            put(meshes.crate, sim.crate)
            put(meshes.can, sim.can)
            return st
        }

        const keys = new Set()
        const padNow = () => ({
            left: keys.has('ArrowLeft'), right: keys.has('ArrowRight'),
            up: keys.has('ArrowUp'), down: keys.has('ArrowDown'),
            a: keys.has('Space'), b: keys.has('ShiftLeft'),
            x: (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0),
            y: (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0),
        })

        const ray = new THREE.Raycaster()
        const ndc = new THREE.Vector2()
        const pickables = [meshes.drawer, meshes.door, meshes.handle, meshes.knob, meshes.crate, meshes.can, benchTop, cabinetMesh]
        const onPointer = (ev) => {
            if (phaseRef.current !== 'play' || pausedRef.current) return
            // #1637 WATCH: a touch on the bench is the player driving — hand back first.
            if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
            const r = canvas.getBoundingClientRect()
            ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1)
            ray.setFromCamera(ndc, cam)
            // recursive: the drawer is a panel group now — taps must reach the
            // child walls (each carries userData.kit = 'drawer').
            const hit = ray.intersectObjects(pickables, true)[0]
            if (hit) {
                const p = hit.point
                sim.tap(hit.object.userData.kit, [p.x, p.y, p.z])
            }
            audioController.playTone(330, 0.05, 'square')
        }
        canvas.addEventListener('pointerdown', onPointer)

        let ep = null
        let lastSlips = 0
        let shake = 0
        let prevHeld = null
        // #7237: goal-landing edge state (chime + spark + chip flash)
        let prevGoals = {}
        let prevGoalsN = 0
        let goalFlashTimer = 0
        // #7257 polish pass: goal-toast fuse, the last-10s urgency tick driver,
        // and the per-run peaks the end-screen recap reports (slips ride st).
        let goalToastTimer = 0
        let prevLeftS = null
        let urgencyTicks = 0
        let peakTorque = 0
        let peakStrain = 0
        let whineT = 0
        const fall = { crate: null, can: null }
        // #5142 prop-side juice: drawer slide rumble + latch clunks, with
        // fire-counters the harness/QA can read through __robotTest.propFx.
        let prevDrawerZ = null
        let prevClosed = { drawer: null, door: null }
        let rumbleT = 0
        let drawerV = 0 // slide speed of the last tick, read by the clunk tier
        // #7134 impact legibility: the strain readout saturates on both a lazy
        // seat and a hammer slam, so the difference lives in the thump volume
        // and this decaying flash/tilt cue on a hard close.
        const drawerHit = { t: 0, s: 0 }
        const impactLight = new THREE.PointLight(0xbfe8ff, 0, 0.7)
        scene.add(impactLight)
        const propFx = { rumble: 0, drawerClunk: 0, doorClunk: 0, slams: 0 }
        let runSeed = 1
        const startRun = (seed) => {
            runSeed = seed >>> 0
            sim = createRobotSim(seed)
            autopilot = createAutopilot(sim) // keep the driver bound to the live sim (#1637: watch seats it mid-run)
            ep = createEpisode({ gameId: 'robot-lab', method: 'stick', seed, players: 1, task: 'crate-in-drawer + can-in-cabinet', assets: MANIFEST_REV })
            lastSlips = 0
            shake = 0
            prevHeld = null
            prevGoals = {}; prevGoalsN = 0 // #7237
            clearTimeout(goalFlashTimer); setGoalFlash(null); setResult(null) // #7237
            clearTimeout(goalToastTimer); setGoalToast(null) // #7257
            prevLeftS = null; urgencyTicks = 0; peakTorque = 0; peakStrain = 0 // #7257
            fall.crate = null; fall.can = null
            prevDrawerZ = null; prevClosed = { drawer: null, door: null }; rumbleT = 0
            propFx.rumble = 0; propFx.drawerClunk = 0; propFx.doorClunk = 0; propFx.slams = 0
            drawerHit.t = 0; drawerHit.s = 0; impactLight.intensity = 0
            watchingRef.current = false; setWatching(false) // #1637 a new bench starts in your hands
            noGuideRef.current = false; setNoGuide(false)
        }

        const onKey = (ev) => {
            if (ev.code === 'KeyC' && phaseRef.current !== 'won') { wristRef.current = !wristRef.current; setWristOn(wristRef.current); return }
            if ((ev.code === 'KeyQ' || ev.code === 'Slash') && phaseRef.current === 'play') { setPaused((p) => !p); return }
            if (phaseRef.current === 'attract' || phaseRef.current === 'won' || phaseRef.current === 'lost') { setPhase('play'); startRun(((seedFromQuery() ?? (Date.now() % 100000)) | 0)); audioController.playTone(660, 0.08, 'square'); return }
            // #1637 WATCH: Y seats the robokitcheck-proven autopilot — but only at
            // a clean bench (nothing held, no task goal banked yet). Once the player
            // has altered the task state, the script's waypoint route no longer
            // applies, and Y declines rather than replay a fake route (Paperboy
            // junction semantics). Any driving key or tap takes the wheel back.
            if (isWatchKey(ev)) {
                ev.preventDefault()
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else {
                    const st = sim.state()
                    const clean = !st.done && !st.timeout && !st.held && !Object.values(st.goals).some(Boolean)
                    if (clean) { watchingRef.current = true; setWatching(true); noGuideRef.current = false; setNoGuide(false); playWatchStart() }
                    else { // the bench no longer matches the script's proven start
                        noGuideRef.current = true
                        setNoGuide(true)
                        clearTimeout(ngTimer)
                        ngTimer = setTimeout(() => { noGuideRef.current = false; setNoGuide(false) }, 1500) // #1663 ~1.5s, per the polish pass
                    }
                }
                return
            }
            if (watchingRef.current && isTakeoverKey(ev)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (ev.code in KEYS) { keys.add(ev.code); ev.preventDefault() }
        }
        const onUp = (ev) => { if (ev.code in KEYS) keys.delete(ev.code) }
        window.addEventListener('keydown', onKey)
        window.addEventListener('keyup', onUp)
        const onTapStart = () => {
            if (phaseRef.current === 'attract') { setPhase('play'); startRun(((seedFromQuery() ?? (Date.now() % 100000)) | 0)) }
        }
        canvas.addEventListener('pointerdown', onTapStart)

        let autopilot = createAutopilot(sim)
        let ngTimer = 0 // #1637 the no-guide toast's fuse
        let acc = 0
        let last = performance.now()
        let raf = 0
        const wd = new THREE.Vector3()
        const wu = new THREE.Vector3()
        const hud = () => {
            const st = sim.state()
            return st
        }

        const loop = (now) => {
            raf = requestAnimationFrame(loop)
            const dt = Math.min(now - last, 250)
            last = now
            if (contractHoldsLoop()) acc = 0
            else if (!pausedRef.current) {
                acc += dt
                let steps = 0
                while (acc >= FIXED_DT && steps < 5) {
                    acc -= FIXED_DT
                    steps++
                    // #1637 WATCH: seat the proven autopilot (its waypoint phases
                    // steer by live sim state, and robokitcheck proves the win).
                    const pad = phaseRef.current === 'attract' || watchingRef.current ? autopilot() : padNow()
                    const st = sim.step({ pad })
                    if (phaseRef.current === 'play' && ep) {
                        ep.addTick([pad], null, st.hash, st.poses)
                        recordLiveTick([pad])
                        if (st.slips > lastSlips) {
                            shake = 1
                            audioController.playNoise(0.14, 0.4)
                            audioController.playTone(85, 0.22, 'sine', 0.3)
                            spawn(10, st.hand, 'spark')
                        }
                        lastSlips = st.slips
                        // Stage 4a juice edges (#1570 item 3): grip catch clicks
                        // and showers a spark, releasing the load shakes and
                        // thuds small, the joints whine pitched by the
                        // harshest torque, and hard landings puff dust.
                        if (st.held && !prevHeld) {
                            audioController.playTone(1350, 0.035, 'square', 0.12)
                            audioController.playTone(720, 0.05, 'square', 0.07, 0.035)
                            spawn(6, st.hand, 'spark')
                        } else if (!st.held && prevHeld) {
                            shake = Math.max(shake, 0.45)
                            audioController.playTone(105, 0.09, 'sine', 0.16)
                            spawn(5, st.hand, 'dust')
                        }
                        prevHeld = st.held
                        // #7237 legibility: every goal landing gets its own cue —
                        // a chime that climbs with the goal count, a spark shower
                        // at the hand, and the checklist chip flashes white (~0.6 s
                        // via goalFlash; the tq sync re-renders clear it).
                        const gNow = Object.values(st.goals).filter(Boolean).length
                        if (gNow > prevGoalsN) {
                            const fresh = Object.keys(st.goals).find((k) => st.goals[k] && !prevGoals[k]) || null
                            const note = 620 + (gNow - 1) * 90
                            audioController.playTone(note, 0.05, 'square', 0.10)
                            audioController.playTone(note * 1.5, 0.09, 'square', 0.07, 0.05)
                            spawn(8, st.hand, 'spark')
                            if (fresh) {
                                setGoalFlash(fresh)
                                clearTimeout(goalFlashTimer)
                                goalFlashTimer = setTimeout(() => setGoalFlash(null), 650)
                                // #7257 item 1: name the goal and its payout — the
                                // chip flash is 6px of chrome on a phone; this is
                                // the payoff landing where the eyes already are.
                                const row = GOAL_ROWS.find((r) => r[0] === fresh)
                                if (row) {
                                    setGoalToast({ lbl: row[1], pts: row[2] })
                                    clearTimeout(goalToastTimer)
                                    goalToastTimer = setTimeout(() => setGoalToast(null), 1300)
                                }
                            }
                            prevGoals = { ...st.goals }
                        }
                        prevGoalsN = gNow
                        // #7257 item 3 fuel: per-run peaks for the end-screen recap.
                        peakTorque = Math.max(peakTorque, Math.abs(st.torque.yaw), Math.abs(st.torque.phi1), Math.abs(st.torque.phi2), Math.abs(st.torque.gamw))
                        peakStrain = Math.max(peakStrain, st.baseStrainN ?? 0)
                        // #7257 item 2: the last-10s urgency layer — a per-second
                        // tick under the servo whine (louder + higher on the final
                        // three), so the climax is audible with the eyes elsewhere.
                        const leftS = Math.ceil((WIN_TICKS - st.tick) / 60)
                        if (leftS > 0 && leftS <= 10 && leftS !== prevLeftS) {
                            prevLeftS = leftS
                            urgencyTicks++
                            const final = leftS <= 3
                            audioController.playTone(final ? 1420 : 1180, 0.045, 'square', final ? 0.20 : 0.12)
                            audioController.playTone(520, 0.03, 'sine', 0.07, 0.012)
                        }
                        whineT++
                        if (whineT % 6 === 0) {
                            const e = Math.max(Math.abs(st.torque.yaw), Math.abs(st.torque.phi1), Math.abs(st.torque.phi2), Math.abs(st.torque.gamw))
                            if (e > 12) audioController.playTone(150 + e * 8.5, 0.085, 'sawtooth', 0.03 + e * 0.0005)
                        }
                        // #5142 prop-side juice (README gap 2): the arm made noise
                        // since stage 4a; the drawer and cabinet complete the bench.
                        // A speed-pitched rumble rides the slide (blips every 3rd
                        // tick read as continuous friction under the servo whine),
                        // and each prop gets its own clunk when it latches home —
                        // the drawer a heavy muffled thud, the door a springier
                        // knock+ping so the two never read like the grip click.
                        if (prevDrawerZ !== null) {
                            const v = Math.abs(st.drawerZ - prevDrawerZ) * 60
                            drawerV = v
                            // 0.08 m/s + 6-tick spin-up: the drawer's spawn drop
                            // onto its rails settles at ≤0.077 and decays, so it
                            // never sounds; every real servo pull holds above the
                            // line for 17+ ticks (measured seeds 1..17).
                            if (v > 0.08) {
                                rumbleT++
                                if (rumbleT > 6 && rumbleT % 3 === 0) {
                                    const vol = Math.min(0.10, 0.02 + v * 0.28)
                                    audioController.playNoise(0.045, vol)
                                    audioController.playTone(52 + v * 90, 0.05, 'sine', vol * 0.8)
                                    propFx.rumble++
                                }
                            } else rumbleT = 0
                        }
                        prevDrawerZ = st.drawerZ
                        const closedNow = { drawer: sim.drawer.closed(), door: sim.cabinet.closed() }
                        if (prevClosed.drawer === false && closedNow.drawer) {
                            // #7134 thump tiers with the real slide speed: a lazy
                            // seat stays a soft tap, a servo-or-hammer slam lands
                            // deep and loud and fires the flash/tilt cue below.
                            // Measured autopilot closes run 0.05–0.26 m/s; 0.5 is
                            // the slam line.
                            const tier = Math.min(1, drawerV / 0.5)
                            audioController.playTone(70 - tier * 20, 0.10 + tier * 0.10, 'sine', 0.16 + tier * 0.29)
                            audioController.playNoise(0.04 + tier * 0.06, 0.10 + tier * 0.20)
                            audioController.playTone(220, 0.03, 'square', 0.05 + tier * 0.05, 0.01)
                            if (tier > 0.6) {
                                audioController.playTone(46, 0.16, 'sine', 0.22 + tier * 0.1)
                                drawerHit.t = 0.18; drawerHit.s = tier
                                impactLight.position.set(meshes.drawer.position.x, meshes.drawer.position.y + 0.06, meshes.drawer.position.z + 0.14)
                                impactLight.intensity = 2.4 * tier
                                shake = Math.max(shake, 0.3 + tier * 0.5)
                                spawn(6 + Math.round(tier * 8), [meshes.drawer.position.x, meshes.drawer.position.y + 0.05, meshes.drawer.position.z + 0.1], 'spark')
                                propFx.slams++
                            }
                            propFx.drawerClunk++
                        }
                        if (prevClosed.door === false && closedNow.door) {
                            audioController.playTone(160, 0.07, 'triangle', 0.18)
                            audioController.playTone(940, 0.06, 'square', 0.05, 0.02)
                            audioController.playNoise(0.03, 0.08)
                            propFx.doorClunk++
                        }
                        prevClosed = closedNow
                        for (const [name, body] of [['crate', sim.crate], ['can', sim.can]]) {
                            const vy = (body.position.y - (fall[name] ?? body.position.y)) * 60
                            if ((fall[`${name}V`] ?? 0) < -1.4 && vy > -0.5 && st.held !== name) {
                                spawn(7, [body.position.x, body.position.y - 0.02, body.position.z], 'dust')
                            }
                            fall[name] = body.position.y
                            fall[`${name}V`] = vy
                        }
                        if (st.done && ep.ticks > 0) {
                            const file = ep.finish({ success: true, score: st.score, finalHash: st.hash })
                            saveEpisode(file)
                            setRuns(episodeStats())
                            ep = null
                            setPhase('won')
                            // #7237: freeze the payout for the won screen
                            setResult({ score: st.score, goals: { ...st.goals }, left: Math.max(0, Math.ceil((WIN_TICKS - st.tick) / 60)), slips: st.slips, strain: peakStrain, torque: peakTorque }) // #7257 item 3: recap fuel
                            watchingRef.current = false; setWatching(false) // #1637 the shift is over — the wheel is yours again
                            audioController.playSweep(440, 880, 0.3)
                        } else if (st.timeout && ep.ticks > 0) {
                            const file = ep.finish({ success: false, score: st.score, finalHash: st.hash })
                            saveEpisode(file)
                            setRuns(episodeStats())
                            ep = null
                            setPhase('lost')
                            // #7237: freeze the payout for the lost screen
                            setResult({ score: st.score, goals: { ...st.goals }, left: Math.max(0, Math.ceil((WIN_TICKS - st.tick) / 60)), slips: st.slips, strain: peakStrain, torque: peakTorque }) // #7257 item 3: recap fuel
                            watchingRef.current = false; setWatching(false) // #1637 the shift is over
                            audioController.playSweep(300, 110, 0.5)
                        }
                    }
                    if (phaseRef.current === 'attract' && (sim.done || sim.tick > 1400)) {
                        runSeed = ((performance.now() | 0) % 9973) | 0
                        sim = createRobotSim(runSeed)
                        autopilot = createAutopilot(sim)
                    }
                }
            }
            sync()
            stepParts()
            stepMotes(now)
            if (drawerHit.t > 0) drawerHit.t = Math.max(0, drawerHit.t - dt / 1000)
            if (impactLight.intensity > 0.02) impactLight.intensity *= 0.78
            else impactLight.intensity = 0
            if (shake > 0.02) {
                shake *= 0.86
                cam.position.set(CAM_BASE[0] + (Math.random() - 0.5) * 0.024 * shake, CAM_BASE[1] + (Math.random() - 0.5) * 0.016 * shake, CAM_BASE[2])
            } else if (shake > 0) {
                shake = 0
                cam.position.set(CAM_BASE[0], CAM_BASE[1], CAM_BASE[2])
            }
            renderer.render(scene, cam)
            if (wristRef.current && phaseRef.current !== 'attract') {
                wd.set(0, -1, 0).applyQuaternion(meshes.hand.quaternion)
                wu.set(0, 0, -1).applyQuaternion(meshes.hand.quaternion)
                const hp = meshes.hand.position
                // #8356 art pass: seat the camera behind and above the gripper so the
                // PIP shows the hand and the workspace ahead. At +0.03 m ahead it sat
                // centimetres from bench steel at bench range and the feed blew out
                // to a blank white rectangle (~25% of the frame). Draw-only.
                // #8817 gap #5: axis-following seats still framed the feed at
                // 0.1-0.3 m off whatever vertical surface the hand faced — brushed
                // steel blew out under the work-pool spot, the hand's own shaft cut
                // the frame mid-way: an abstract white rectangle, not a workspace.
                // A wrist cam earns its keep by showing the work, so aim it at the
                // live IK target (the point the gripper is actually reaching for)
                // from a seat clear of the shaft: fingers at the bottom edge,
                // cavity/bench/crate sharing the frame with the steel. Draw-only.
                const wtp = sim.arm.target
                // Seat overhead the hand and nudged back along the hand-to-target
                // horizontal: the view cone then looks straight down the work axis,
                // fingers at the bottom edge, and the arm's own links (which run up
                // and back from the wrist) stay out of it. Up stays hand-tied so the
                // feed rolls with the wrist like a real tool cam. Draw-only.
                const wdx = hp.x - wtp.x
                const wdz = hp.z - wtp.z
                const wdl = Math.hypot(wdx, wdz) || 1
                wcam.position.set(hp.x + (wdx / wdl) * 0.1, hp.y + 0.26, hp.z + (wdz / wdl) * 0.1)
                wcam.up.copy(wu)
                wcam.lookAt(wtp.x, wtp.y + 0.04, wtp.z)
                // #10086: the inset owned ~25% of the frame as a bright teal wash,
                // covering the very arm it exists to show. A corner monitor, not a
                // second view: 16% wide, and the feed one-and-a-bit stops under the
                // room so the bench stays the subject.
                const pw = Math.max(96, Math.round(W() * 0.16))
                const ph = Math.round(pw * 0.75)
                const px = W() - pw - 8 - railInsetRef.current
                // Keep the canvas PIP exactly where the JSX border is: docked below the shell chrome band.
                const satPx = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0
                const py = H() - 116 - satPx - ph
                renderer.setViewport(px, py, pw, ph)
                renderer.setScissor(px, py, pw, ph)
                renderer.setScissorTest(true)
                // #8817 gap #5: the PIP sees the work zone at arm's length, where
                // the work-pool spot and the steel clip to white at the room
                // exposure. A real wrist cam carries its own exposure — #10086
                // dropped it further (0.75 → 0.62) so the inset reads as a dim
                // monitor beside the lit room, not a competing key light.
                renderer.toneMappingExposure = 0.62
                renderer.render(scene, wcam)
                renderer.toneMappingExposure = 1.0
                renderer.setScissorTest(false)
                renderer.setViewport(0, 0, W(), H())
            }
            if (phaseRef.current !== 'attract' && sim.tick % 8 === 0) {
                const s2 = sim.state()
                // #7237: sc/lf/gl ride the same 8-tick sync — the mission clock
                // (seconds left vs WIN_TICKS), live score, and the goal map.
                setTq({ t: s2.torque, sat: s2.sat, g: s2.gripN, b: s2.budgetN, s: s2.slips, p: s2.gap, h: s2.held, sr: s2.baseStrainN, bd: s2.baseDelta, sc: s2.score, lf: Math.max(0, Math.ceil((WIN_TICKS - s2.tick) / 60)), gl: s2.goals })
            }
        }
        raf = requestAnimationFrame(loop)

        const resize = () => {
            renderer.setSize(W(), H(), false)
            cam.aspect = W() / H()
            cam.updateProjectionMatrix()
        }
        window.addEventListener('resize', resize)

        if (import.meta.env.DEV) {
            exposeGame({
                id: 'robot-lab',
                method: 'stick',
                players: 1,
                buttons: ['a', 'b'],
                reads: ['x', 'y'],
                reset: (seed) => {
                    runSeed = seed >>> 0
                    sim = createRobotSim(seed); autopilot = createAutopilot(sim)
                    ep = createEpisode({ gameId: 'robot-lab', method: 'stick', seed, players: 1, task: 'crate-in-drawer + can-in-cabinet', assets: MANIFEST_REV })
                    lastSlips = 0; shake = 0
                    prevHeld = null; fall.crate = null; fall.can = null
                    prevDrawerZ = null; prevClosed = { drawer: null, door: null }; rumbleT = 0
                    propFx.rumble = 0; propFx.drawerClunk = 0; propFx.doorClunk = 0; propFx.slams = 0
                    drawerHit.t = 0; drawerHit.s = 0; impactLight.intensity = 0
                    phaseRef.current = 'play'; setPhase('play')
                    return sim.state()
                },
                tick: (pad) => { sim.step({ pad }) },
                state: () => sim.state(),
                canvas: () => canvas,
                snapshot: () => sim.snapshot(),
                restore: (s) => sim.restore(s),
            })
            mountDbg({
                title: 'ROBOT LAB',
                getState: () => hud(),
                actions: [
                    { label: 'RESEED', run: () => startRun((performance.now() | 0) % 9973) },
                ],
            })
            // #1637 watchcheck pilot drives this.
            window.__robotTest = {
                watching: () => watchingRef.current,
                noGuide: () => noGuideRef.current,
                probe: () => {
                    const st = sim.state()
                    return { tick: sim.tick, score: st.score, held: st.held, goals: { ...st.goals }, hand: [...st.hand], done: st.done, timeout: st.timeout }
                },
                watchSfx: watchSfxLog,
                propFx: () => ({ ...propFx }),
                // #7257 item 2: the last-10s urgency layer's fire count + current
                // whole seconds left, so a QA probe can prove the tick drove.
                urgency: () => ({ ticks: urgencyTicks, left: prevLeftS }),
                // #7134 fire the hard-slam cue on demand (QA photography; the
                // hammer itself is harness-only, so nothing in-game triggers it).
                slam: () => {
                    drawerHit.t = 0.18; drawerHit.s = 1
                    impactLight.position.set(meshes.drawer.position.x, meshes.drawer.position.y + 0.06, meshes.drawer.position.z + 0.14)
                    impactLight.intensity = 2.4
                    shake = Math.max(shake, 0.8)
                    spawn(14, [meshes.drawer.position.x, meshes.drawer.position.y + 0.05, meshes.drawer.position.z + 0.1], 'spark')
                    propFx.slams++
                },
            }
        }

        // #1473: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: sim.tick, score: sim.state().score, done: !!sim.done, seed: runSeed, wrist: !!wristRef.current }))

        return () => {
            unexposeFeedbackState()
            cancelAnimationFrame(raf)
            window.removeEventListener('keydown', onKey)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('resize', resize)
            canvas.removeEventListener('pointerdown', onPointer)
            canvas.removeEventListener('pointerdown', onTapStart)
            unexposeGame()
            unmountDbg()
            clearTimeout(ngTimer)
            clearTimeout(goalFlashTimer) // #7237
            clearTimeout(goalToastTimer) // #7257
            if (window.__robotTest) delete window.__robotTest
            renderer.dispose()
        }
    }, [])

    const entry = GAMES.find((x) => x.label === 'ROBOT LAB')
    return (
        <div className="absolute inset-0 overflow-hidden bg-[#10151f]" style={{ left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={mountRef} className="absolute inset-0">
                <canvas ref={canvasRef} className="h-full w-full" />
            </div>
            {/* #4639 art pass: the title strip docks below the shell chrome band
                (ARCADE/FEEDBACK left, PAUSE/PADS/WATCH right — measured y12-100),
                and #5131 docks it (and the other overlays) past the 124px
                side rails at viewport >= 1200px. In attract the center
                overlay owns the moment — no duplicate text. */}
            {/* #8817 art pass: the mission readout sat raw over the lit bench —
                11px emerald on wood grain smears at a glance. A translucent
                panel gives the HUD its own ground without hiding the set. */}
            {phase !== 'attract' && (
                <div className="pointer-events-none absolute select-none rounded-md bg-[#0a0f18]/70 px-3 py-2 font-mono text-[11px] leading-4 text-emerald-300/90" style={{ top: 'calc(6.5rem + var(--sat, 0px))', left: railInset ? railInset + 12 : 12, maxWidth: railInset ? `calc(100% - max(120px, 28%) - 2rem - ${railInset}px)` : 'calc(100% - max(120px, 28%) - 2rem)' }}>
                    <div>ROBOT LAB</div>
                    {/* #7237 legibility: the prose objective became a live mission
                        readout — the clock vs WIN_TICKS (amber under 10 s), the
                        score against the 400-point goal budget, and the six-goal
                        checklist with the landing flash. Until the first tq sync
                        (<=8 ticks in) the prose line still carries the task. */}
                    {tq ? (
                        <>
                            {/* #7257 item 2: under 10 s the clock strip pulses with
                                the per-second tick — amber alone is easy to miss. */}
                            <div className={`text-[13px] font-bold leading-5 ${tq.lf <= 10 ? 'animate-pulse text-amber-300' : 'text-emerald-200'}`}>TIME {tq.lf} · SCORE {tq.sc}/{GOAL_TOTAL}</div>
                            <GoalChips goals={tq.gl} flashKey={goalFlash} />
                        </>
                    ) : (
                        <div>PUT THE CRATE IN THE DRAWER · STOW THE CAN · CLOSE UP</div>
                    )}
                    <div className="text-slate-500">EPISODES {runs.saved} SAVED · {runs.won} WON</div>
                </div>
            )}
            {/* #8817 art pass: at bottom-2 the provenance strip printed through
                the app's bottom-center footer (text over text). Docked above the
                footer band on desktop. #12215: phones did NOT keep the old dock
                for free — the pad band owns the bottom there and ate the rows
                (measured 390x844: strip y724-836 under a 122px pad). The phone
                dock now lifts by --vcpad-h (#8920's published pad band, chip
                included): unset/0px means no pad drawn, so the dock falls back
                to the old bottom-2 byte-for-byte on desktop and in every phase
                the pad is hidden. */}
            {phase !== 'attract' && (
                <div className="pointer-events-none absolute bottom-[7.5rem] max-sm:bottom-[calc(0.5rem+var(--vcpad-h,0px))] select-none rounded-md bg-[#0a0f18]/70 px-2 py-1 font-mono text-[9px] leading-[13px] text-slate-400" style={{ left: railInset ? railInset + 12 : 12 }}>
                    <div className="text-slate-500">ASSEMBLY · {MANIFEST_REV} · SIMREADY LINK-LIST, NOTHING MIRRORED</div>
                    {ASSEMBLY.map((a) => (
                        <div key={a.slot}>
                            {a.slot.toUpperCase()} · {a.supplier.length > 26 ? `${a.supplier.slice(0, 25)}…` : a.supplier} · <span className={GATE_COLOR[a.gate] || 'text-slate-400'}>{a.gate.toUpperCase()}</span>
                            {a.massKg === null ? ' · static' : ` · ${a.massKg.toFixed(2)} kg`}
                        </div>
                    ))}
                </div>
            )}
            {phase !== 'attract' && tq && (
                <div className="pointer-events-none absolute select-none rounded-md bg-[#0a0f18]/70 px-3 py-2 font-mono text-[9px] leading-[13px] text-slate-400" style={{ top: 'calc(13rem + var(--sat, 0px))', left: railInset ? railInset + 12 : 12 }}>
                    {/* #12215: the header named the keyboard key (C) on phones,
                        where no keyboard exists — the pad's CAM face button
                        (#12207) is the control the phone actually has. */}
                    <div className="text-slate-500">JOINT TORQUE · τ/τmax · {TOUCH ? 'CAM=WRIST-CAM' : 'C=WRIST-CAM'}</div>
                    {JOINT_ROWS.map(([k, lbl]) => {
                        const v = tq.t[k]
                        const hot = Math.abs(v) >= 99
                        return (
                            <div key={k} className="flex items-center justify-end gap-1">
                                <span>{lbl}</span>
                                <span className="inline-block h-[5px] w-16 overflow-hidden bg-slate-700/60">
                                    <span className={`block h-full ${hot ? 'bg-rose-400' : 'bg-emerald-400'}`} style={{ width: `${Math.min(100, Math.abs(v))}%` }} />
                                </span>
                                <span className={hot ? 'text-rose-400' : ''}>{hot ? 'SAT' : `${v}%`}</span>
                            </div>
                        )
                    })}
                    {tq.b !== null && <div>GRIP {tq.g.toFixed(1)} / {tq.b.toFixed(0)} N</div>}
                    <div className={tq.sr > 20 ? 'text-amber-300' : ''}>
                        BASE STRAIN {tq.sr.toFixed(1)} N{tq.sr > 20 ? ' · REACTION' : ''}
                    </div>
                    {tq.bd && (
                        <div>BASE ΔX {(tq.bd.dx * 1000).toFixed(0)} mm · ΔZ {(tq.bd.dz * 1000).toFixed(0)} mm · TILT {tq.bd.tiltDeg.toFixed(1)}°</div>
                    )}
                    <div>
                        <span className={`mr-1 inline-block h-[6px] w-[6px] align-middle ${tq.h ? 'bg-emerald-400' : tq.p < 0.07 ? 'bg-amber-300' : 'bg-slate-600'}`} />
                        GRIPPER {tq.h ? `CLOSED · HOLDING ${String(tq.h).toUpperCase()}` : tq.p < 0.07 ? 'CLOSED · EMPTY' : 'OPEN'}
                    </div>
                    {tq.s > 0 && <div className="text-rose-400">CARGO SLIPPED ×{tq.s}</div>}
                </div>
            )}
            {phase !== 'attract' && wristOn && (
                <div className="pointer-events-none absolute font-mono text-[8px] text-emerald-300/70" style={{ right: railInset ? railInset + 8 : 8, top: 'calc(7.25rem + var(--sat, 0px))', width: 'max(96px, 16%)', aspectRatio: '4 / 3', border: '1px solid rgba(53,224,200,0.35)' }}>
                    <span className="absolute left-1 top-0.5">WRIST-CAM</span>
                    <span className="absolute left-1/2 top-1/2 h-2 w-px -translate-x-1/2 -translate-y-1/2 bg-emerald-300/40" />
                    <span className="absolute left-1/2 top-1/2 h-px w-2 -translate-x-1/2 -translate-y-1/2 bg-emerald-300/40" />
                </div>
            )}
            {phase === 'attract' && !rotHint && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/40 font-mono text-center">
                    <div className="text-3xl font-bold tracking-widest text-emerald-300">ROBOT LAB</div>
                    <div className="mt-6 animate-pulse text-sm text-white">PRESS ANY KEY · TAP TO START</div>
                    {/* #8817 gap #4 (ART.md rule 6): tagline + the #1663 Y hint used
                        to stack with the prompt — now ONE message at a time in a
                        shared slot (the AttractMessage contract, #365: the title
                        keeps its press-prompt line, facts cycle beneath it). The
                        slot keeps a fixed height so swaps never shift the column. */}
                    <div className="mt-4 h-4 px-4">
                        <AttractMessage messages={ROBOT_ATTRACT} ms={2600} className="tracking-widest text-slate-400" style={{ fontSize: '10px' }} />
                    </div>
                </div>
            )}
            {phase === 'won' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 px-4 font-mono text-center">
                    <div className="text-3xl font-bold text-emerald-300">TASKS COMPLETE</div>
                    {/* #7237: the payout — final score, time left, per-goal checklist */}
                    {result && (
                        <>
                            <div className="mt-2 text-sm text-white">SCORE {result.score} · TIME LEFT {result.left}s</div>
                            {/* #7257 item 3: one-line shift recap — the same numbers
                                the HUD streamed, closed out against the saved episode. */}
                            <div className="mt-1 text-[11px] text-slate-400">SHIFT RECAP · SLIPS {result.slips} · PEAK STRAIN {result.strain.toFixed(1)} N · TORQUE PEAK {result.torque.toFixed(0)}%</div>
                            <div className="mt-3"><GoalChips goals={result.goals} /></div>
                        </>
                    )}
                    <div className="mt-3 text-xs text-slate-300">EPISODE SAVED · PRESS ANY KEY</div>
                </div>
            )}
            {phase === 'lost' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 px-4 font-mono text-center">
                    <div className="text-3xl font-bold text-rose-400">TASK TIMEOUT</div>
                    {/* #7237: how far the shift got — score vs budget, goals landed */}
                    {result && (
                        <>
                            <div className="mt-2 text-sm text-white">SCORE {result.score}/{GOAL_TOTAL} · {Object.values(result.goals).filter(Boolean).length}/{GOAL_ROWS.length} GOALS</div>
                            {/* #7257 item 3: same recap on the timeout screen — the
                                shift still happened, and the episode is still saved. */}
                            <div className="mt-1 text-[11px] text-slate-400">SHIFT RECAP · SLIPS {result.slips} · PEAK STRAIN {result.strain.toFixed(1)} N · TORQUE PEAK {result.torque.toFixed(0)}%</div>
                            <div className="mt-3"><GoalChips goals={result.goals} /></div>
                        </>
                    )}
                    <div className="mt-3 text-xs text-slate-300">EPISODE SAVED · PRESS ANY KEY</div>
                </div>
            )}
            {paused && <PauseOverlay game={entry} onResume={() => { pausedRef.current = false; setPaused(false) }} />}
            {/* #1624 WATCH — the arm runs the proven task script. */}
            {phase === 'play' && watching && <WatchToast className="absolute z-50" />}
            {/* #7257 item 1: the goal-payoff toast — "CRATE IN +100" where the
                hand already is, ~1.3 s, pointer-through. */}
            {phase === 'play' && goalToast && (
                <div className="absolute top-10 left-1/2 -translate-x-1/2 bg-black/85 border border-emerald-400 text-emerald-200 font-mono text-xs tracking-widest px-4 py-2 rounded pointer-events-none z-50 uppercase">
                    {goalToast.lbl} <span className="text-white">+{goalToast.pts}</span>
                </div>
            )}
            {noGuide && (
                <div className="absolute top-10 left-1/2 -translate-x-1/2 bg-black/85 border border-amber-500 text-amber-100 font-mono text-xs tracking-widest px-4 py-2 rounded pointer-events-none z-50 uppercase text-center">
                    {NO_GUIDE}
                    {/* #1663 make it teach: say WHEN the guide is available. */}
                    <div className="mt-1 text-[10px] tracking-wider text-amber-200/90">PRESS Y AT A FRESH BENCH</div>
                </div>
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {phase === 'attract' && !rotHint && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {phase === 'play' && !paused && (
                <div className="absolute pointer-events-auto z-50" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: pillRight }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {/* #12207 (README gap 4): the wrist-cam inset defaults ON and a phone
                has no keyboard — the CAM face button rides the code the game
                already hears (KeyC), so the inset has a way off on touch. The
                pad has no registry diamond (no pad-indexed buttons), so the C
                slot renders beside the actzone in BOTH stick and full layouts. */}
            <VirtualControls visible={phase === 'play' && !paused} secondAction={{ label: 'LIFT', code: 'ShiftLeft' }} thirdAction={{ label: 'CAM', code: 'KeyC' }} />
        </div>
    )
}
