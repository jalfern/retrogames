// GALAGA — the arcade shell. Everything is drawn at runtime from the pure
// sim in ./sim.js: the fleet sways because the sim says so, every dive is a
// path from ./paths.js sampled per tick (the same samples galactcheck
// audits), the tractor beam is the one band the sim opens, and the attract
// demo is the autopilot's OWN proven run replayed tick for tick through the
// real step(). The renderer's only spatial contract is `pixel = sim unit`
// at 1:1 on a 224x288 canvas — which is exactly the transform
// scripts/galactplay.mjs samples to prove the drawn fighter sits where the
// physics says it is, after every real keystroke.
//
// Layout: 1. proven script 2. palette + painters 3. fixed-timestep loop
// (250 ms catch-up cap — the heist lesson) 4. input 5. DEV hook + DebugKit
// 6. React + toast — the HUD itself is in-canvas (#5912).

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import AttractMessage from '../../components/AttractMessage'
import { MESSAGES, PRESS } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { W, H, CFG, makeGame, step, stateHash } from './sim.js'
import { plan, policy } from './planner.js' // policy = #1637 WATCH: the greedy closed-loop brain, live
import { WAVES } from './waves.js'
import { drawText, textWidth } from './font.js'
import { drawDamage, HIT_FLASH, woundStage } from './damage.js' // #12911: armor answers — wound paint, render-only

const SIM_MS = 1000 / 60

let proven = null
const provenRun = () => {
    if (!proven) proven = plan(makeGame(0), { stopWaves: 3 })
    return proven
}

const GalagaGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the greedy prover flies
    const watchingRef = useRef(false)
    const watchMem = useRef({ dodge: 0 }) // the pilot's own memory, fresh per watch
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('galaga.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.galagaStage = '1'
        canvas.width = W; canvas.height = H
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = makeGame(0)
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, toast = 0, toastMsg = '', shake = 0, bonusFlash = 0
        // #8417: last drawn player position, for the visual exhaust/motion trail.
        // Paint-side only — the sim and its hitboxes never see this.
        let prevPX = null, prevPY = null
        const keys = { l: false, r: false, u: false, d: false, f: false, fEdge: false }
        const evLog = []
        const parts = []
        // #12911: enemy id → tick of its last non-lethal hit. The struck hull
        // stays white-hot for HIT_FLASH ticks; the wound itself is derived
        // from e.hp at draw time. Paint-side only — the sim never sees this.
        const hitFx = new Map()
        // Sky: two parallax star layers (distant 1px slow-drift, near 2px fast) — original,
        // era palette. The arcade sky is COLORED star dots (white/blue/gold/red), not one
        // blue-white family: far stars roll a hue tier (#6652), near stars stay ice-white
        // so their peak cross-flare reads as bright starlight. Render-only; sim untouched.
        const stars = []
        // Hue tiers for the far layer: ice-blue majority, pure ice-white, gold, rose.
        // None is hull-white (#f4f4ff stays reserved for the life ships, #5912).
        // #12702 residual 3: the tiers are saturated at the SOURCE, not just lifted —
        // a 1px dot composited at the twinkle trough carries the tier's chroma into
        // the sky (ice-blue trough chroma 49 -> 77, gold 72 -> 101 on the mid-void),
        // so the dots read colored at the phone's ~1.7x instead of gray dust.
        const STAR_TIERS = ['130,160,255', '235,238,255', '255,190,70', '255,105,95']
        const tierOf = (r) => (r < 0.45 ? 0 : r < 0.70 ? 1 : r < 0.88 ? 2 : 3)
        // Nebula filament arms (#12696 art pass): per wisp, three seeded angle pairs
        // carrying 1px pixel dots — the sky's identity is filaments over a wash, not
        // one flat smudge. Cool band only (violet -> indigo, never warm); render-only.
        const WISP_FIL = [
            [0.4, 1.5, 2.2, 3.1, 3.9, 4.6],
            [0.9, 2.0, 1.8, 2.9, 4.2, 5.0],
            [0.2, 1.2, 2.6, 3.6, 4.4, 5.4],
        ]
        // Integer-snapped origins (#5515): fractional fillRect coords antialias in the
        // 224x288 backing store, and the upscale smeared every star into a notched block.
        for (let i = 0; i < 34; i++) stars.push({ x: Math.round(Math.random() * (W - 1)), y: Math.round(Math.random() * (H - 1)), sp: 0.05 + Math.random() * 0.09, size: 1, phase: Math.random() * Math.PI * 2, near: false, tier: tierOf(Math.random()) })
        for (let i = 0; i < 22; i++) stars.push({ x: Math.round(Math.random() * (W - 1)), y: Math.round(Math.random() * (H - 1)), sp: 0.22 + Math.random() * 0.30, size: 2, phase: Math.random() * Math.PI * 2, near: true, tier: 1 })

        const say = (m) => { toastMsg = m; toast = 110 }
        const burst = (cx, cy, n, col) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.4
                parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, col })
            }
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 220) evLog.splice(0, evLog.length - 220)
            for (const e of evts) {
                if (e.type === 'kill') { audioController.playNoise(0.06, 0.05); burst(e.x, e.y, 8, e.kind === 'flag' ? '#ff5d5d' : e.kind === 'butterfly' ? '#8fffc2' : '#ffd23f'); shake = 3 }
                else if (e.type === 'hit') {
                    // #12911: ARMOR ANSWERS — a non-lethal hit on the boss, the
                    // flagship or the galaxian rung rings the hull (a metal
                    // clank over an impact tick), throws cold-blue sparks at the
                    // impact point, and the struck hull goes white-hot for
                    // HIT_FLASH ticks; the wound persists in drawDamage. The
                    // arcade's "needs two hits" rule finally reads at a glance.
                    audioController.playSweep(523, 196, 0.09, 'square', 0.05)
                    audioController.playNoise(0.025, 0.03)
                    burst(e.x, e.y, 4, '#c9dbff')
                    hitFx.set(e.id, gs.tick)
                }
                else if (e.type === 'fire') audioController.playTone(880, 0.04, 'square', 0.03)
                else if (e.type === 'dive') audioController.playSweep(660, 220, 0.35, 'sawtooth', 0.05)
                else if (e.type === 'beam') { say('TRACTOR BEAM!'); audioController.playSweep(180, 520, 0.6, 'sine', 0.07) }
                else if (e.type === 'captured') { say('FIGHTER CAPTURED!'); audioController.playSweep(600, 90, 0.8, 'square', 0.09); shake = 8 }
                else if (e.type === 'rescued') { say('FIGHTER RESCUED — DOUBLE!'); audioController.playSweep(440, 1320, 0.5, 'square', 0.09) }
                // BONUS FIGHTER (Namco 1981 threshold rule, #10761): a rising
                // fanfare plus a two-second gold blink on the reserves row —
                // the player must SEE the spare ship arrive, not just score it.
                else if (e.type === 'bonusShip') { say('BONUS FIGHTER!'); audioController.playSweep(523, 2093, 0.7, 'square', 0.08); bonusFlash = 120 }
                else if (e.type === 'fighterloose') audioController.playSweep(700, 300, 0.3, 'triangle', 0.06)
                else if (e.type === 'lostfighter') { say('FIGHTER LOST!'); audioController.playDeath() }
                else if (e.type === 'death') { audioController.playDeath(); shake = 8 }
                else if (e.type === 'pairlost') { burst(e.x, e.y, 10, '#f4f4ff'); audioController.playSweep(520, 140, 0.3, 'square', 0.07); shake = 4 }
                else if (e.type === 'stage') say(e.challenge ? `CHALLENGING STAGE ${gs.stage}` : `STAGE ${gs.stage}`)
                else if (e.type === 'bonus') { say(`GROUP BONUS +${e.pts}`); audioController.playSweep(520, 1040, 0.4, 'square', 0.06) }
                else if (e.type === 'perfect') { say('PERFECT! +10000'); audioController.playSweep(660, 1760, 0.8, 'square', 0.09); shake = 4 }
                else if (e.type === 'go') audioController.playTone(520, 0.12, 'square', 0.05)
                else if (e.type === 'timeout') say('TIME UP — WAVE ESCAPES')
            }
        }

        const finish = (win) => {
            const sc = gs.score
            setEnd({ win, score: sc })
            // the arcade recorded EVERY run's score on the board at game over —
            // a dead run was never excluded from the Hall of Fame (#10716)
            localStorage.setItem('galaga.board', JSON.stringify([...board(), { score: sc, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            setMode('over')
        }

        const doSim = (inp) => {
            step(gs, inp)
            handleEvents(gs.events.splice(0))
            if (gs.end) finish(gs.end === 'win')
        }

        const tickDemo = () => {
            if (gs.end) { gs = makeGame(0); demoAt = 0; return }
            const run = provenRun()
            if (demoAt >= run.script.length) { gs = makeGame(0); demoAt = 0; return }
            doSim(run.script[demoAt++])
            if (gs.end) { gs = makeGame(0); demoAt = 0 }
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            // #1637 WATCH: the greedy pilot flies the wing in your seat — the same
            // brain galactcheck grades, reading the live state every tick.
            if (watchingRef.current) { watchMem.current ??= { dodge: 0 }; doSim(policy(gs, watchMem.current)) }
            else doSim({ l: keys.l, r: keys.r, u: keys.u, d: keys.d, f: keys.fEdge })
            keys.fEdge = false
        }

        // ---------------------------------------------------------------- paint ----
        // Original insect enemy (invented, era palette, integer pixels): a banded
        // body with an antennae'd head flanked by a pair of tapered, sheened wings
        // that FLAP through three beats — wide/tall, half-tucked, then short/low
        // (#5907: the third beat adds flutter at no extra cost). The silhouette
        // is thin and tall — 4px body, tapered wings — so the swarm reads as winged
        // ships, not gold bricks (docs/ART.md bars #1 and #3).
        const drawBee = (x, y, f) => {
            const beat = Math.floor((f % 21) / 7) // 0 wide → 1 half-tuck → 2 tucked
            const reach = beat === 2 ? 3 : 4      // wing span: wide, wide, tucked
            const wy = y - 4 + beat               // beat height: high, mid, low
            // Wings — two SEPARATE swept plates, each fully dark-rimmed with a 1px
            // dark gap to the body, so wing and body never melt into one gold bar
            // (#6130: the flat-fill version read as bricks at cabinet scale). The
            // tip column rides 2px low and stays all-rim: a dark wingtip is the
            // separation. The tuck beat shortens and drops the plates, so the
            // swarm beats instead of flipping a wide plate (docs/ART.md bars #1-2).
            for (const s of [-1, 1]) {
                ctx.fillStyle = '#0d0703'
                ctx.fillRect(s < 0 ? x - 3 : x + 2, wy - 1, 1, 7) // gap + body-side rim
                for (let j = 0; j < reach; j++) {
                    const cx = s < 0 ? x - 4 - j : x + 3 + j
                    const tip = j === reach - 1
                    const tall = tip ? 2 : 5 - beat
                    const cy = wy + (tip ? 2 : 0)
                    ctx.fillStyle = '#241208'                    // rim all around
                    ctx.fillRect(cx, cy, 1, tall)
                    if (tall > 2 && j === 0) {
                        // #12702: sheen on the ROOT column only. The old two-tone
                        // sheen ran down every non-tip column, so a wide beat put
                        // three gold columns per wing and the pair melted into the
                        // body at the phone's non-integer 1.7x. One gold flash at
                        // the root reads as a winged ship, not a gold bar.
                        ctx.fillStyle = '#ffe27a'
                        ctx.fillRect(cx, cy + 1, 1, tall - 2)
                    }
                }
            }
            // Antennae posts + bright gold tips (2px above the head). The tips are the one
            // bright accent on the silhouette — dark posts used to read as nothing.
            ctx.fillStyle = '#3a2018'
            ctx.fillRect(x - 2, y - 8, 1, 2); ctx.fillRect(x + 1, y - 8, 1, 2)
            ctx.fillStyle = '#ffd23f'
            ctx.fillRect(x - 2, y - 9, 1, 1); ctx.fillRect(x + 1, y - 9, 1, 1)
            // Head — near-black with two glowing gold eyes
            ctx.fillStyle = '#0d0703'
            ctx.fillRect(x - 2, y - 6, 4, 2)
            ctx.fillStyle = '#ffd23f'
            ctx.fillRect(x - 1, y - 5, 1, 1); ctx.fillRect(x, y - 5, 1, 1)
            // Thorax — dark rim one px wider than the neck, orange armor face
            ctx.fillStyle = '#0d0703'
            ctx.fillRect(x - 3, y - 4, 6, 2)
            ctx.fillStyle = '#ff8f1f'
            ctx.fillRect(x - 2, y - 4, 4, 2)
            ctx.fillStyle = '#ffd23f'
            ctx.fillRect(x - 2, y - 4, 2, 1)                     // thorax sheen
            // Abdomen — #12702: every warm tier is isolated by a dark row above
            // and below. The old stack sat an orange band flush against the
            // thorax face — three warm rows in a row — and the phone's 1.7x
            // melt read them as one gold bar. Now: dark collar, bright band,
            // dark, orange band, dark, and the red stinger last (the danger
            // note ends the sprite, the way the boss's tail does).
            ctx.fillStyle = '#0d0703'
            ctx.fillRect(x - 2, y - 2, 4, 1)
            ctx.fillStyle = '#ffb347'
            ctx.fillRect(x - 2, y - 1, 4, 1)
            ctx.fillStyle = '#0d0703'
            ctx.fillRect(x - 2, y, 4, 1)
            ctx.fillStyle = '#ff8f1f'
            ctx.fillRect(x - 2, y + 1, 4, 1)
            ctx.fillStyle = '#0d0703'
            ctx.fillRect(x - 1, y + 2, 2, 1)
            ctx.fillStyle = '#ff5d5d'
            ctx.fillRect(x - 1, y + 3, 2, 1)
        }
        // #3384 shared fleet stroke language: the bee's rim→face→sheen plate,
        // reused by boss/flag so one pixel+stroke grammar runs across the swarm
        // (docs/ART.md bar #1; renderer-only, integer px, era palette).
        const plate = (ox, oy, w, h, rim, face, sheen) => {
            ctx.fillStyle = rim; ctx.fillRect(ox, oy, w, h)
            ctx.fillStyle = face; ctx.fillRect(ox + 1, oy + 1, w - 2, h - 2)
            ctx.fillStyle = sheen; ctx.fillRect(ox + 2, oy + 2, Math.max(w - 4, 1), 1)
        }
        // Armored flagship: the bee's anatomy scaled up — antennae'd head,
        // sheened thorax, banded abdomen, red danger tail — on the SAME 3-beat
        // wing-flap cadence as the bee (#5907), so the whole swarm moves alike.
        const drawBoss = (x, y, f) => {
            const beat = Math.floor((f % 21) / 7) // 0 wide → 1 half-tuck → 2 tucked
            const wy = y - 6 + (beat === 2 ? 1 : 0) // plates settle 1 px on the tuck
            const reach = beat === 2 ? 7 : beat === 1 ? 8 : 10
            for (const s of [-1, 1]) {
                const ox = s < 0 ? x - reach : x + 1
                plate(ox, wy, reach + 1, 9, '#16297c', '#3f6dff', '#9ecbff')
            }
            ctx.fillStyle = '#0e1747'                        // head + antennae tips
            ctx.fillRect(x - 3, y - 8, 6, 4)
            ctx.fillRect(x - 4, y - 9, 1, 1); ctx.fillRect(x + 3, y - 9, 1, 1)
            ctx.fillStyle = '#9ecbff'                        // cold-blue eyes
            ctx.fillRect(x - 2, y - 7, 1, 1); ctx.fillRect(x + 1, y - 7, 1, 1)
            ctx.fillStyle = '#0e1747'; ctx.fillRect(x - 3, y - 4, 6, 5)   // thorax rim
            ctx.fillStyle = '#5f86ff'; ctx.fillRect(x - 2, y - 3, 4, 3)   // armor face
            ctx.fillStyle = '#c9dbff'; ctx.fillRect(x - 2, y - 3, 2, 1)   // sheen
            ctx.fillStyle = '#3f6dff'; ctx.fillRect(x - 3, y + 1, 6, 4)   // abdomen
            ctx.fillStyle = '#0e1747'; ctx.fillRect(x - 3, y + 2, 6, 1)   // stripe
            ctx.fillStyle = '#ff5d5d'; ctx.fillRect(x - 1, y + 5, 2, 3)   // danger tail
        }
        // Flagship = boss + a tractor emitter on the chest, in the beam's own
        // cyan so sprite and cone read as one idea.
        const drawFlag = (x, y, f) => {
            drawBoss(x, y, f)
            ctx.fillStyle = '#0a0a14'; ctx.fillRect(x - 2, y - 3, 4, 4)   // socket
            ctx.fillStyle = f % 24 < 12 ? '#59f7ff' : '#2a90a8'            // pulse
            ctx.fillRect(x - 1, y - 2, 2, 2)
        }
        // Butterfly (Ulysses) tier (Namco 1981, #10768): the bee's slim
        // anatomy under a pair of jade wings — the boss's 3-beat flap cadence
        // (#5907) on the same rim→face→sheen plate stroke language (#3384),
        // but the green band the bee does not own: the hive's mid-tier reads
        // wider and cooler than a bee, narrower than the boss it precedes.
        const drawButterfly = (x, y, f) => {
            const beat = Math.floor((f % 21) / 7) // 0 spread → 1 half-tuck → 2 tucked
            const reach = beat === 2 ? 5 : beat === 1 ? 7 : 9
            for (const s of [-1, 1]) {
                const ox = s < 0 ? x - reach - 1 : x + 2
                plate(ox, y - 5, reach, 8, '#0c3a24', '#1f9e5a', '#8fffc2')
                ctx.fillStyle = '#0c3a24'                                  // wing points
                ctx.fillRect(s < 0 ? ox : ox + reach - 1, y - 6, 1, 1)
                ctx.fillRect(s < 0 ? ox : ox + reach - 1, y + 3, 1, 1)
            }
            ctx.fillStyle = '#0c3a24'                                      // antennae tips
            ctx.fillRect(x - 2, y - 9, 1, 1); ctx.fillRect(x + 1, y - 9, 1, 1)
            ctx.fillStyle = '#062818'; ctx.fillRect(x - 1, y - 8, 2, 2)    // head
            ctx.fillStyle = '#8fffc2'                                      // eyes
            ctx.fillRect(x - 1, y - 7, 1, 1); ctx.fillRect(x + 1, y - 7, 1, 1)
            ctx.fillStyle = '#1f9e5a'; ctx.fillRect(x - 1, y - 6, 2, 6)    // slim thorax + abdomen
            ctx.fillStyle = '#062818'; ctx.fillRect(x - 1, y - 4, 2, 1); ctx.fillRect(x - 1, y - 1, 2, 1) // bands
            ctx.fillStyle = '#8fffc2'; ctx.fillRect(x - 1, y - 6, 1, 2)    // thorax sheen
            ctx.fillStyle = '#ff5d5d'; ctx.fillRect(x - 1, y + 1, 2, 2)    // danger tail (family)
        }
        // THE BONUS SET (#10768 item 2): the stage 4+ pulse turns front-line bees
        // into scorpion / stingray / galaxian. Each rung owns a band and a silhouette
        // the winged cast does not have — no bee-gold, no boss-blue, no butterfly-jade:
        // crimson arthropod, violet glide-disk, magenta dart — all in the same integer
        // fillRect rim→face→sheen stroke language (#3384) with the family's red danger
        // tail, so the set reads as one family and three distinct prizes.
        // Scorpion rung (1,000): a crimson arthropod with NO wings — two pincer arms
        // that open and close on the family 3-beat cadence (#5907), a banded
        // carapace, four leg nubs, and a segmented tail curling off-centre into the
        // family's red stinger. The pincers are the silhouette: nothing else on the
        // field has a grip.
        const drawScorpion = (x, y, f) => {
            const beat = Math.floor((f % 21) / 7)   // 0 open → 1 mid → 2 closed
            const spread = beat === 0 ? 1 : 0       // the open beat reaches 1px wider
            for (const s of [-1, 1]) {
                // arm — a dark segment from the carapace shoulder out to the claw
                ctx.fillStyle = '#38090e'
                ctx.fillRect(s < 0 ? x - 5 : x + 3, y - 6, 2, 2)
                // claw — two prongs over a 1px grip gap; the tips carry the sheen
                const outer = s < 0 ? x - 8 - spread : x + 6 + spread
                const inner = s < 0 ? x - 6 : x + 4
                ctx.fillStyle = '#38090e'
                ctx.fillRect(outer, y - 9, 2, 2)            // outer prong
                ctx.fillRect(inner, y - 9, 2, 2)            // inner prong
                ctx.fillRect(s < 0 ? x - 8 - spread : x + 4, y - 7, 5 - spread, 1) // palm
                ctx.fillStyle = '#ff9d7a'
                ctx.fillRect(outer, y - 9, 1, 1)            // prong tips catch the light
                ctx.fillRect(s < 0 ? inner + 1 : inner, y - 9, 1, 1)
            }
            // carapace — the rim→face→sheen plate, two dark eyes flanking the sheen
            plate(x - 3, y - 5, 6, 6, '#38090e', '#e0452e', '#ff9d7a')
            ctx.fillStyle = '#1c0508'
            ctx.fillRect(x - 2, y - 4, 1, 1); ctx.fillRect(x + 1, y - 4, 1, 1)
            // legs — one dark nub per side, low on the carapace
            ctx.fillStyle = '#38090e'
            ctx.fillRect(x - 4, y - 2, 1, 1); ctx.fillRect(x + 3, y - 2, 1, 1)
            ctx.fillRect(x - 4, y, 1, 1); ctx.fillRect(x + 3, y, 1, 1)
            // abdomen — alternating bands over the dark gap (the bee's band language)
            ctx.fillStyle = '#e0452e'; ctx.fillRect(x - 2, y + 1, 4, 1)
            ctx.fillStyle = '#1c0508'; ctx.fillRect(x - 2, y + 2, 4, 1)
            ctx.fillStyle = '#e0452e'; ctx.fillRect(x - 2, y + 3, 4, 1)
            // tail — two segments curling off-centre to the right, then the red stinger
            ctx.fillStyle = '#e0452e'
            ctx.fillRect(x - 1, y + 4, 2, 1)
            ctx.fillRect(x, y + 5, 2, 1)
            ctx.fillStyle = '#ff5d5d'; ctx.fillRect(x + 1, y + 6, 2, 2)
            ctx.fillStyle = '#1c0508'; ctx.fillRect(x + 2, y + 8, 1, 1)
        }
        // Stingray rung (2,000): a violet glide-disk — no flap at all, the wings
        // UNDULATE on a 2-beat (tips ride high on the spread beat, droop 1px on the
        // tuck), the disk is a rim→face→sheen diamond, two cephalic horns front the
        // nose, and the tail trails into the family's red barbed stinger. The flat
        // wide silhouette is nothing else on the field owns.
        const RAY_ROWS = [[-4, 6], [-3, 12], [-2, 16], [-1, 18], [0, 16], [1, 10], [2, 4]]
        const drawStingray = (x, y, f) => {
            const beat = Math.floor((f % 14) / 7)   // 0 spread → 1 tucked (a 2-beat glide)
            for (const [dy, w] of RAY_ROWS) {
                ctx.fillStyle = '#22084a'
                ctx.fillRect(x - (w >> 1), y + dy, w, 1)
            }
            for (const [dy, w] of RAY_ROWS) {
                if (w < 6) continue
                ctx.fillStyle = '#8a4adf'
                ctx.fillRect(x - (w >> 1) + 1, y + dy, w - 2, 1)
            }
            ctx.fillStyle = '#d9b8ff'                       // sheen along the top face row
            ctx.fillRect(x - 5, y - 3, 10, 1)
            // wingtips — the droop IS the motion: the tip blocks ride 1px low on the tuck
            for (const s of [-1, 1]) {
                ctx.fillStyle = '#22084a'
                ctx.fillRect(s < 0 ? x - 10 : x + 8, y - 1 + beat, 2, 2)
                ctx.fillStyle = '#d9b8ff'
                ctx.fillRect(s < 0 ? x - 10 : x + 9, y - 1 + beat, 1, 1)
            }
            // cephalic horns — two dark blocks fronting the nose, sheen on the tips
            ctx.fillStyle = '#22084a'
            ctx.fillRect(x - 3, y - 7, 2, 3); ctx.fillRect(x + 1, y - 7, 2, 3)
            ctx.fillStyle = '#d9b8ff'
            ctx.fillRect(x - 3, y - 7, 1, 1); ctx.fillRect(x + 2, y - 7, 1, 1)
            // eyes — sheen dots on the disk's top face, flanking the horns
            ctx.fillStyle = '#d9b8ff'
            ctx.fillRect(x - 1, y - 4, 1, 1); ctx.fillRect(x, y - 4, 1, 1)
            // tail — a thin violet line trailing into the family's red barbed stinger
            ctx.fillStyle = '#8a4adf'; ctx.fillRect(x, y + 3, 1, 2)
            ctx.fillStyle = '#ff5d5d'; ctx.fillRect(x - 1, y + 5, 2, 2)
            ctx.fillStyle = '#12042a'; ctx.fillRect(x - 1, y + 7, 2, 1)
        }
        // Galaxian flagship rung (3,000): the proudest hull on the field — a magenta
        // dart with a tall sheened core, swept-back wing blades stepping down and out
        // on the family flap cadence (they settle 1px on the tuck, #5907), a white-hot
        // pulse core in the Flagship's own emitter blink (the flag's cadence, the set's
        // colour), and the family's red danger tail. It takes two hits (CFG.hp 2): the
        // sprite is armored because the ship is.
        const drawGalaxian = (x, y, f) => {
            const beat = Math.floor((f % 21) / 7)
            const settle = beat === 2 ? 1 : 0
            // wing blades — four 2x2 steps sweeping down-and-out per side
            for (const s of [-1, 1]) {
                const steps = [[3, -6], [5, -4], [7, -2], [9, 0]]
                for (const [out, dy] of steps) {
                    const bx = s < 0 ? x - out - 1 : x + out
                    const by = y + dy + settle
                    ctx.fillStyle = '#4a0d3d'
                    ctx.fillRect(bx, by, 2, 2)
                    ctx.fillStyle = '#d43aa8'
                    ctx.fillRect(s < 0 ? bx + 1 : bx, by, 1, 1)   // face on the core side
                }
                ctx.fillStyle = '#ffb8ee'                          // the tip blade catches light
                ctx.fillRect(s < 0 ? x - 10 : x + 10, y + 0 + settle, 1, 1)
            }
            // core column — the rim→face→sheen plate, tall and narrow
            plate(x - 2, y - 8, 5, 10, '#4a0d3d', '#d43aa8', '#ffb8ee')
            ctx.fillStyle = '#ffb8ee'; ctx.fillRect(x - 1, y - 9, 2, 1)   // nose tip
            ctx.fillStyle = '#260620'
            ctx.fillRect(x - 1, y - 6, 1, 1); ctx.fillRect(x + 1, y - 6, 1, 1) // eyes
            // pulse core — the flag's emitter blink in a dark socket, white-hot centre
            ctx.fillStyle = '#260620'; ctx.fillRect(x - 1, y - 4, 3, 4)
            ctx.fillStyle = f % 24 < 12 ? '#ffffff' : '#ffb8ee'
            ctx.fillRect(x, y - 3, 1, 2)
            // danger tail — the family's, over a dark tip
            ctx.fillStyle = '#ff5d5d'; ctx.fillRect(x - 1, y + 2, 2, 3)
            ctx.fillStyle = '#260620'; ctx.fillRect(x - 1, y + 5, 2, 1)
        }
        // The rescue pod IS the captured fighter falling home: the player's own hull
        // grammar (same rows family, red spine, cyan canopy) at fall scale, with the
        // captive's blink cadence turned friendly-cyan on the canopy and a two-frame
        // descent flick under the tail so it reads as falling, not floating. Integer
        // fillRect only — the vector triangle this replaces was the one anti-aliased
        // object in the frame, off the rim→face→sheen stroke language (#3384).
        const FALL_ROWS = [2, 4, 4, 6, 8, 10, 8, 6, 4]
        const drawFaller = (x, y, f) => {
            ctx.fillStyle = '#f4f4ff'
            for (let r = 0; r < FALL_ROWS.length; r++) ctx.fillRect(x - (FALL_ROWS[r] >> 1), y - 4 + r, FALL_ROWS[r], 1)
            ctx.fillStyle = '#9aa7d8'                                          // tail shade
            ctx.fillRect(x - 3, y, 6, 1); ctx.fillRect(x - 2, y + 1, 4, 1)
            ctx.fillStyle = '#ff4a4a'; ctx.fillRect(x - 1, y - 3, 2, 5)        // spine stripe
            ctx.fillStyle = f % 20 < 10 ? '#59f7ff' : '#2a90a8'                // friendly blink (captive cadence)
            ctx.fillRect(x - 1, y - 2, 2, 2)
            if (f % 12 < 6) { ctx.fillStyle = '#59f7ff'; ctx.fillRect(x - 1, y + 5, 2, 2) }   // descent flick
            else { ctx.fillStyle = '#2a90a8'; ctx.fillRect(x, y + 5, 1, 1) }
        }
        // A captured fighter: the player's own pixel silhouette held dim by the hive,
        // with a tow clamp overhead and a red distress cockpit — never mistakable
        // for the live player. Same fillRect grammar as every other sprite (#5905).
        const drawCaptive = (x, y, f) => {
            ctx.fillStyle = '#26305e'
            for (const [dy, w] of [[-6, 2], [-5, 2], [-4, 4], [-3, 4], [-2, 6],
                                   [-1, 8], [0, 10], [1, 8], [2, 6], [3, 4]])
                ctx.fillRect(x - (w >> 1), y + dy, w, 1)
            ctx.fillStyle = '#9aa7d8'; ctx.fillRect(x - 2, y - 4, 4, 6)     // dim inner core
            ctx.fillStyle = f % 20 < 10 ? '#ff5d5d' : '#7a2230'             // distress blink
            ctx.fillRect(x - 1, y - 1, 2, 3)
            ctx.fillStyle = '#59f7ff'                                       // tow clamp
            ctx.fillRect(x - 2, y - 8, 4, 1); ctx.fillRect(x - 2, y - 8, 1, 2); ctx.fillRect(x + 1, y - 8, 1, 2)
        }
        // The hero fighter, in the same integer fillRect grammar as the bees: a
        // pixel hull widening to the wing band, red spine, cyan canopy, and a
        // two-frame thruster so the ship breathes like the rest of the cast.
        const drawPlayer = (x, y, f) => {
            ctx.fillStyle = '#f4f4ff'
            for (const [dy, w] of [[-9, 2], [-8, 2], [-7, 4], [-6, 4], [-5, 6], [-4, 8],
                                   [-3, 10], [-2, 14], [-1, 14], [0, 12], [1, 10],
                                   [2, 8], [3, 6], [4, 4]])
                ctx.fillRect(x - (w >> 1), y + dy, w, 1)
            ctx.fillStyle = '#9aa7d8'                                      // tail shade
            ctx.fillRect(x - 6, y, 12, 1); ctx.fillRect(x - 5, y + 1, 10, 1)
            ctx.fillStyle = '#ff4a4a'; ctx.fillRect(x - 1, y - 8, 2, 10)   // spine stripe
            ctx.fillStyle = '#59f7ff'; ctx.fillRect(x - 1, y - 6, 2, 2)    // canopy glass
            const burn = f % 12 < 6
            ctx.fillStyle = burn ? '#59f7ff' : '#2a90a8'                   // thruster, two frames
            ctx.fillRect(x - 1, y + 5, 2, burn ? 3 : 2)
            if (burn) { ctx.fillStyle = '#f4f4ff'; ctx.fillRect(x - 1, y + 5, 2, 1) }
        }

        // #8417 (ART.md rule 2 — the hero must trail/settle; "exhaust" is the named
        // example): the fighter never leaves the sky empty. A plume of fading pixels
        // streams from the nozzle, longer on the bright thruster frame and leaning
        // against travel; when the fighter strafes, ghost slices of the hull trail
        // behind it. Derived from the previous drawn position — paint-side only, the
        // sim, its inputs and its hitboxes are untouched. Same integer fillRect
        // grammar and palette as the hull.
        const drawExhaust = (x, y, f, dx, dy) => {
            const burn = f % 12 < 6
            const lean = Math.max(-2, Math.min(2, -Math.round(dx * 0.6)))
            const len = (burn ? 5 : 3) + (dy !== 0 ? 1 : 0)
            for (let i = 0; i < len; i++) {
                const a = (burn ? 0.55 : 0.32) * (1 - i / len)
                ctx.fillStyle = i === 0 ? 'rgba(244,244,255,0.9)'
                    : i < 3 ? `rgba(89,247,255,${a.toFixed(3)})`
                        : `rgba(42,144,168,${(a * 0.8).toFixed(3)})`
                const w = i < 2 ? 2 : 1
                ctx.fillRect(Math.round(x - (w >> 1) + lean * (i / len)), y + 5 + i * 2, w, 2)
            }
            if (Math.abs(dx) >= 1) {
                const s = dx > 0 ? -1 : 1
                for (let k = 1; k <= 2; k++) {
                    ctx.fillStyle = `rgba(244,244,255,${(0.22 / k).toFixed(3)})`
                    ctx.fillRect(Math.round(x + s * k * 3 - 5), y - 2, 10, 1)
                    ctx.fillRect(Math.round(x + s * k * 3 - 4), y - 1, 8, 1)
                }
            }
        }

        // #5912: the reserve fleet as mini fighters — the original's ship-icon idea
        // at sim scale. Seven-row hull (1,3,3,5,7,5,3), hull-white so the galactplay
        // life-row probe gets a strict predicate no star, nebula or enemy pixel can
        // reach, with the same red spine the hero flies.
        const LIFE_ROWS = [1, 3, 3, 5, 7, 5, 3]
        const drawLifeShip = (cx, y) => {
            ctx.fillStyle = '#f4f4ff'
            for (let r = 0; r < LIFE_ROWS.length; r++) ctx.fillRect(cx - (LIFE_ROWS[r] >> 1), y + r, LIFE_ROWS[r], 1)
            ctx.fillStyle = '#ff4a4a'; ctx.fillRect(cx, y + 1, 1, 4)   // spine
            ctx.fillStyle = '#59f7ff'; ctx.fillRect(cx, y + 3, 1, 1)   // canopy glint
        }

        // The high-score board is localStorage; recompute it only when the score
        // moves, not on every frame the banner is painted.
        let hiCache = { score: -1, hi: 0 }
        const hiscoreNow = () => {
            if (hiCache.score !== gs.score) {
                hiCache = { score: gs.score, hi: Math.max(gs.score, ...board().map((b) => b.score), 0) }
            }
            return hiCache.hi
        }

        // #5912: the banner is code now. Every read is drawn into the reserved top
        // band at sim resolution with the 5x7 face from ./font.js — placed as the
        // original places them (1UP + score top-left, HIGH SCORE centered, stage
        // top-right, reserves as ship icons) — and painted OUTSIDE the shake
        // transform: cabinet furniture does not shake. Gated on screen === 'play',
        // the same gate the DOM HUD's opacity used to carry.
        const drawHud = () => {
            drawText(ctx, '1UP', 8, 3, '#ff4a4a')
            drawText(ctx, String(gs.score).padStart(6, '0'), 8, 12, '#f4f4ff')
            const hiLabel = 'HIGH SCORE'
            drawText(ctx, hiLabel, Math.round((W - textWidth(hiLabel)) / 2), 3, '#ff4a4a')
            const hi = String(hiscoreNow()).padStart(6, '0')
            drawText(ctx, hi, Math.round((W - textWidth(hi)) / 2), 12, '#f8e9a0')
            const stageLabel = 'STAGE'
            drawText(ctx, stageLabel, W - 8 - textWidth(stageLabel), 3, '#9ecbff')
            const wave = String(gs.stage)
            drawText(ctx, wave, W - 8 - textWidth(wave), 12, '#dfe8ff')
            // X2 pulses on the wing-pod cadence (f%24<14) while DOUBLE is flown.
            if (gs.double) drawText(ctx, 'X2', W - 8 - textWidth('X2'), 21, gs.tick % 24 < 14 ? '#59f7ff' : '#2a90a8')
            const reserves = Math.min(Math.max(0, gs.lives - 1), 6)
            for (let i = 0; i < reserves; i++) drawLifeShip(12 + i * 11, 21)
            // the bonus-ship blink (#10761): gold BONUS! pulses beside the
            // reserves row for two seconds after a threshold award
            if (bonusFlash > 0 && gs.tick % 12 < 6) drawText(ctx, 'BONUS!', 12 + reserves * 11 + 6, 21, '#ffd23f')
        }

        const paint = () => {
            const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0
            const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0
            if (shake > 0) shake *= 0.85; if (shake < 0.4) shake = 0
            if (bonusFlash > 0) bonusFlash--
            // Sky: deep vertical gradient on the void, three nebula wisps drifting
            // slowly (violet/indigo — never warm, so the bee palette and the galactplay
            // pixel probes stay untouched), then the two star layers twinkling.
            // #12696: each wisp is a bright core over a mid stop plus three 1px
            // filament arms — at the old 0.11 peak the whole sky read as empty void.
            const tk = gs.tick
            const sky = ctx.createLinearGradient(0, 0, 0, H)
            sky.addColorStop(0, '#0d0828'); sky.addColorStop(0.6, '#070420'); sky.addColorStop(1, '#040309')
            ctx.fillStyle = sky
            ctx.fillRect(0, 0, W, H)
            for (let i = 0; i < 3; i++) {
                // Wisps are filaments, not orbs (#11702): wide-thin ellipses so two
                // never fuse into one wash, anchors kept above the dive corridor,
                // and the hues actually spread violet -> indigo.
                const R = 34 + i * 10
                const nx = ((W * 0.35 * i + tk * 0.45 * (0.4 + i * 0.35)) % (W + 2 * R)) - R
                const ny = [56, 128, 196][i] + Math.sin(tk * 0.045 + i * 2.1) * 5
                const col = ['128,84,196', '96,88,208', '88,96,216'][i]
                ctx.save()
                ctx.translate(nx, ny)
                ctx.scale(1, 0.38)
                const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, R)
                grad.addColorStop(0, `rgba(${col},0.26)`); grad.addColorStop(0.55, `rgba(${col},0.11)`); grad.addColorStop(1, `rgba(${col},0)`)
                ctx.fillStyle = grad
                ctx.fillRect(-R, -R, 2 * R, 2 * R)
                ctx.restore()
                // Filament arms: 1px pixel dots along seeded arcs inside the wisp,
                // shimmering on a slow per-arm phase (tick-derived — no randomness).
                for (let f = 0; f < 3; f++) {
                    const a0 = WISP_FIL[i][f * 2], a1 = WISP_FIL[i][f * 2 + 1]
                    const shimmer = 0.14 + 0.08 * Math.sin(tk * 0.03 + f * 1.7 + i * 2.3)
                    ctx.fillStyle = `rgba(${col},${shimmer.toFixed(3)})`
                    for (let s = 0; s <= 14; s++) {
                        const u = s / 14
                        const ang = a0 + (a1 - a0) * u
                        const rr = R * (0.3 + 0.55 * u)
                        ctx.fillRect(Math.round(nx + Math.cos(ang) * rr), Math.round(ny + Math.sin(ang) * rr * 0.38), 1, 1)
                    }
                }
            }
            // Hard pixel points (#5515): snapped coords, tight twinkle tiers so no star
            // ever muddies to a half-lit block. #7377: the near star's shape is its
            // rays, present at EVERY twinkle phase — dim at trough, brighter at peak —
            // so a peak star reads as starlight with arms, never as a bare flat block;
            // the core alpha is capped so the upscaled core never glares into a
            // stuck-pixel square.
            for (const s of stars) {
                const y = Math.round((s.y + tk * s.sp) % H)
                const x = s.x
                // Twinkle is normalized [0,1] for BOTH layers (#9422): the far layer
                // used 0.35 + 0.5*sin, which goes NEGATIVE at the trough — an invalid
                // rgba() string, so the fillStyle assignment was silently dropped and
                // the star painted with the previous fill at full opacity. One range,
                // no invalid colors, and the floor lift below keeps hues readable.
                const tw = 0.5 + 0.5 * Math.sin(tk * 0.12 + s.phase)
                if (s.near) {
                    const core = Math.min(tw, 0.92)
                    ctx.fillStyle = `rgba(205,214,255,${core.toFixed(3)})`
                    ctx.fillRect(x, y, s.size, s.size)
                    // Arms lift with the peak so a flare reads as bright starlight
                    // (#9422: at 0.16–0.5 the plus-mark rendered as gray dust); the
                    // core cap stays — #7377's no-glare rule is untouched.
                    const ray = (0.25 + 0.55 * tw).toFixed(3)
                    ctx.fillStyle = `rgba(205,214,255,${ray})`
                    ctx.fillRect(x - 1, y, 1, 1); ctx.fillRect(x + s.size, y, 1, 1)
                    ctx.fillRect(x, y - 1, s.size, 1); ctx.fillRect(x, y + s.size, s.size, 1)
                } else {
                    // Colored tiers (gold/rose) draw a touch stronger so the hue reads
                    // through the twinkle; ice tiers keep the dim factor (#6652).
                    // The floor (#9422) means even a trough star keeps its hue instead
                    // of sinking to slate gray — the arcade sky is COLORED dots, and
                    // gray dust was the one thing it never was. #12702 residual 3 lifts
                    // the floor 0.47->0.52 / 0.55->0.58 on top of the saturated tier
                    // palette: measured, not blind — trough chroma on the mid-void goes
                    // 49->77 (ice-blue), 72->101 (gold), 73->87 (rose), still 1px crisp
                    // fillRect with no glow, so the smear history of #9422 stays buried.
                    const base = s.tier < 2 ? 0.52 : 0.58
                    const span = s.tier < 2 ? 0.38 : 0.45
                    const a = Math.min(1, base + span * tw)
                    ctx.fillStyle = `rgba(${STAR_TIERS[s.tier]},${a.toFixed(3)})`
                    ctx.fillRect(x, y, 1, 1)
                }
            }
            ctx.save(); ctx.translate(sx, sy)
            // tractor beams first (behind the fleet)
            for (const e of gs.enemies) {
                if (e.state !== 'beam' || !e.bandX) continue
                const u = e.uT / e.path.ticks
                if (!e.path.band || u < e.path.band[0] || u > e.path.band[1]) continue
                const g = ctx.createLinearGradient(0, e.y + 8, 0, e.y + 58)
                g.addColorStop(0, 'rgba(90,240,255,0.55)'); g.addColorStop(1, 'rgba(90,240,255,0.06)')
                ctx.fillStyle = g
                ctx.beginPath()
                ctx.moveTo(e.bandX - 5, e.y + 8); ctx.lineTo(e.bandX + 5, e.y + 8)
                ctx.lineTo(e.bandX + 17, e.y + 56); ctx.lineTo(e.bandX - 17, e.y + 56)
                ctx.closePath(); ctx.fill()
            }
            // #12911: the wound overlay — armored hulls (CFG.hp > 1: boss,
            // flagship, galaxian rung) carry their damage paint: persistent
            // cracks + embers per hit taken, white-hot for HIT_FLASH ticks
            // after each strike. Render-only; the sim and its hitboxes never
            // see this, and the flap cadence never swims a crack off a hull
            // (damage.js pins cracks to static pixels).
            const damageOver = (e) => {
                const max = CFG.hp[e.kind]
                if (!max || max <= 1) return
                const dmg = woundStage(e.kind, e.hp)
                const t = hitFx.get(e.id)
                const dt = t === undefined ? -1 : gs.tick - t
                const flash = dt >= 0 && dt < HIT_FLASH ? HIT_FLASH - dt : 0
                if (dmg > 0 || flash > 0) drawDamage(ctx, e.x, e.y, e.kind, dmg, flash, gs.tick)
            }
            for (const e of gs.enemies) {
                if (e.state === 'dead' || e.state === 'wait' || e.state === 'gone') continue
                if (e.state === 'beam') { drawFlag(e.x, e.y, tk); damageOver(e); continue }
                if (e.state === 'carry') {
                    drawFlag(e.x, e.y, tk)
                    drawCaptive(e.x, e.y + 18, tk)
                    damageOver(e)
                    continue
                }
                if (e.kind === 'bee') drawBee(e.x, e.y, tk)
                else if (e.kind === 'butterfly') drawButterfly(e.x, e.y, tk)
                else if (e.kind === 'boss') drawBoss(e.x, e.y, tk)
                else if (e.kind === 'flag') drawFlag(e.x, e.y, tk)
                else if (e.kind === 'scorpion') drawScorpion(e.x, e.y, tk)
                else if (e.kind === 'stingray') drawStingray(e.x, e.y, tk)
                else if (e.kind === 'galaxian') drawGalaxian(e.x, e.y, tk)
                else drawCaptive(e.x, e.y, tk)
                damageOver(e)
            }
            ctx.fillStyle = '#fff7c9'
            for (const b of gs.shots) ctx.fillRect(b.x - 1, b.y - 4, 2, 6)
            ctx.fillStyle = '#ff8a5c'
            for (const b of gs.enemyShots) ctx.fillRect(b.x - 1, b.y - 2, 2, 5)
            for (const f of gs.fallers) drawFaller(f.x, f.y, tk)
            const p = gs.player
            if (p.state === 'alive') {
                // #8417: trail derived from the previous drawn tick; a jump bigger
                // than one strafe is a respawn/teleport and draws no smear.
                const dx = prevPX === null ? 0 : p.x - prevPX
                const dy = prevPY === null ? 0 : p.y - prevPY
                prevPX = p.x; prevPY = p.y
                if (!(p.invuln > 0 && tk % 8 < 3)) {
                    // THE PAIR (Namco 1981): the rescued fighter is a second
                    // full hull docked beside the live one — both breathe on
                    // the same cadence and both trail exhaust. The X2 chip,
                    // the side-by-side volley and the wider pair say the same.
                    const off = gs.double ? CFG.pairOff : 0
                    const leanX = Math.abs(dx) > 8 ? 0 : dx
                    const leanY = Math.abs(dy) > 8 ? 0 : dy
                    drawExhaust(p.x - off, p.y, tk, leanX, leanY)
                    drawPlayer(p.x - off, p.y, tk)
                    if (gs.double) {
                        drawExhaust(p.x + off, p.y, tk, leanX, leanY)
                        drawPlayer(p.x + off, p.y, tk)
                    }
                }
            } else { prevPX = null; prevPY = null }
            ctx.restore()
            for (let i = parts.length - 1; i >= 0; i--) {
                const pa = parts[i]; pa.t++; pa.x += pa.vx; pa.y += pa.vy
                if (pa.t > 22) { parts.splice(i, 1); continue }
                ctx.globalAlpha = 1 - pa.t / 22; ctx.fillStyle = pa.col
                ctx.fillRect(pa.x, pa.y, 2, 2)
            }
            ctx.globalAlpha = 1
            if (screenRef.current === 'play') drawHud()
        }

        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 80) return
            lastHud = now
            // #5912: only the toast is DOM now — score/hiscore/stage/lives/DOUBLE
            // are drawn in-canvas by drawHud(); the toast is a viewport-centered
            // transient message, not a banner read.
            const h = hudRef.current
            if (h.toast) { h.toast.textContent = toastMsg; h.toast.style.opacity = toast > 0 ? '1' : '0' }
            if (toast > 0 && !pausedRef.current) toast--
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)   // world-second catch-up cap (heist lesson)
            last = ts
            if (!pausedRef.current) {
                if (contractHoldsLoop()) { acc = 0 }
                else {
                    acc += ft
                    while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
                }
            }
            paint()
            syncHud()
        }

        const startPlay = () => {
            gs = makeGame(0)
            evLog.length = 0; parts.length = 0
            keys.l = keys.r = keys.u = keys.d = keys.f = keys.fEdge = false
            watchingRef.current = false // #1637 a new run starts with the stick in your hand
            setWatching(false)
            setMode('play')
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (pausedRef.current || e.repeat) return
            // #1637 WATCH: Y hands the wing to the prover; any driving key takes it back.
            if (isWatchKey(e)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (e.code === 'ArrowLeft') keys.l = true
            if (e.code === 'ArrowRight') keys.r = true
            if (e.code === 'ArrowUp') keys.u = true
            if (e.code === 'ArrowDown') keys.d = true
            if (e.code === 'Space') { keys.f = true; keys.fEdge = true }
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            if (e.code === 'ArrowRight') keys.r = false
            if (e.code === 'ArrowUp') keys.u = false
            if (e.code === 'ArrowDown') keys.d = false
            if (e.code === 'Space') keys.f = false
        }
        const onBlur = () => { keys.l = keys.r = keys.u = keys.d = keys.f = false }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over' && performance.now() - overAtRef.current > 900) { setMode('attract'); return }
            if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() } // #1637 a tap takes the stick back
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('blur', onBlur)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const sc = Math.min(r.width / W, r.height / H)
            canvas.style.width = `${W * sc}px`
            canvas.style.height = `${H * sc}px`
            // #5912: the HUD lives in the canvas banner band now, so there is no
            // DOM box to place — the letterbox keeps the band clear of the
            // ARCADE/FEEDBACK/PAUSE chrome at every viewport shape (#3358), and
            // galactplay measures that clearance on the canvas rect instead.
        }
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__galagaTest = {
                probe: () => ({
                    screen: screenRef.current, tick: gs.tick, wave: gs.wave, score: gs.score,
                    lives: gs.lives, double: gs.double, end: gs.end, phase: gs.phase,
                    player: { x: gs.player.x, y: gs.player.y, state: gs.player.state, shots: gs.shots.length },
                    enemies: gs.enemies.filter((e) => e.state !== 'dead' && e.state !== 'wait' && e.state !== 'gone')
                        .map((e) => ({ kind: e.kind, state: e.state, x: Math.round(e.x), y: Math.round(e.y) })),
                    beam: gs.enemies.some((e) => e.state === 'beam' && e.bandX) ? gs.enemies.find((e) => e.state === 'beam').bandX : 0,
                    pt: gs.pt, beamUsed: gs.beamUsed,
                    fallers: gs.fallers.map((f) => Math.round(f.x)), escorts: gs.escorts.length,
                    board: board(), evLog: evLog.slice(-90),
                }),
                start: startPlay,
                watching: () => watchingRef.current, // #1637 watchcheck: is the prover flying?
                hash: () => stateHash(gs),
                setup: (opts = {}) => {
                    if (screenRef.current !== 'play') return false
                    if (opts.wave !== undefined) { gs = makeGame(opts.wave); gs.end = null }
                    if (opts.player) Object.assign(gs.player, opts.player)
                    if (opts.lives !== undefined) gs.lives = opts.lives
                    // #10761: set the score to just under a bonus threshold and
                    // cross it with real fire — the play test for the award
                    if (opts.score !== undefined) gs.score = opts.score
                    evLog.length = 0
                    return true
                },
            }
            mountDbg({
                title: 'GALAGA',
                getState: () => [
                    `${WAVES[gs.wave].name}  stage ${gs.stage}  lives ${gs.lives}  score ${gs.score}${gs.double ? '  DOUBLE!' : ''}`,
                    `player ${gs.player.x.toFixed(0)},${gs.player.y.toFixed(0)} ${gs.player.state}  shots ${gs.shots.length}  band ${gs.enemies.some((e) => e.state === 'beam' && e.bandX) ? 'OPEN' : '-'}`,
                    `fleet ${gs.enemies.filter((e) => e.state !== 'dead' && e.state !== 'wait').length} alive  divers ${gs.enemies.filter((e) => e.state === 'dive').length}  escorts ${gs.enemies.filter((e) => e.kind === 'captive').length}`,
                    `screen ${screenRef.current}  paused ${pausedRef.current}  end ${gs.end}`,
                ],
                actions: [
                    {
                        label: 'PROGNOSIS', run: () => {
                            if (gs.end) return `already ${gs.end}`
                            const clone = JSON.parse(JSON.stringify({ wave: gs.wave, lives: gs.lives, stage: gs.stage }))
                            const g = makeGame(clone.wave)
                            g.stage = clone.stage // the ramp rides the climbing counter
                            const p = plan(g, { maxTicks: 8000, stopWaves: 3 })
                            return p.ok
                                ? `SURVIVABLE: the autopilot flies three stages from stage ${clone.stage} without the run ending (${p.receipts.kills} kills, ${p.receipts.deaths} deaths spent). The convoy loop never ends — death is the only ending. Mid-stage positions are not re-solvable; this solver starts from stage tops.`
                                : `NOT SURVIVABLE from stage ${clone.stage}: ${p.end}`
                        },
                    },
                    { label: '+1 LIFE', run: () => { gs.lives++; return `lives ${gs.lives}` } },
                    { label: 'FORCE DIVE', run: () => { gs.nextDiveAt = 0; return 'next decision will commit a diver' } },
                    { label: 'FORCE BEAM', run: () => {
                        const fl = gs.enemies.find((e) => e.kind === 'flag' && e.state === 'hold')
                        if (!fl) return 'no Flagship holding formation right now'
                        gs.beamUsed = false
                        gs.pt = Math.max(gs.pt, CFG.beamPeriod)
                        return 'Flagship will run the beam on its next decision tick'
                    } },
                    { label: 'GRANT DOUBLE', run: () => { gs.double = true; return 'double fighter' } },
                ],
            })
            let prevA = false, contractSeed = 0
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'galaga',
                buttons: ['left', 'right', 'up', 'down', 'a'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame(0)
                    evLog.length = 0; parts.length = 0
                    keys.l = keys.r = keys.u = keys.d = keys.f = keys.fEdge = false
                    prevA = false; demoAt = 0
                    setMode('play')
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; return }
                    const fire = !!pad.a && !prevA
                    prevA = !!pad.a
                    doSim({ l: !!pad.left, r: !!pad.right, u: !!pad.up, d: !!pad.down, f: fire })
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: gs.end !== null,
                    seed: contractSeed, wave: gs.wave, lives: gs.lives, phase: gs.phase,
                    double: gs.double, playerX: gs.player.x, playerY: Math.round(gs.player.y), hash: stateHash(gs),
                }),
                canvas: () => canvas,
                // snapshot/restore intentionally omitted: Galaga enemies carry
                // functional Catmull paths (path.fn) that a JSON round-trip would
                // strip — the optional part of the contract is unsafe here (#391).
            })
        }

        // #1473: production-safe feedback state, every build. Galaga's sim (sim.js)
        // is audited zero-Math.random/zero-Date (its waves are fixed tables and the
        // diving escorts are scripted — see README); the only Math.random left in
        // this file is decoration that cannot reach gameplay: starfield init,
        // explosion particle jitter and camera shake. No world to re-seed, so the
        // report is seedless: {tick,score,done,wave,lives}.
        exposeFeedbackState(() => ({ tick: gs ? gs.tick : 0, score: gs ? gs.score : 0, done: !!gs && gs.end != null, wave: gs ? gs.wave : 0, lives: gs ? gs.lives : 0 }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__galagaTest) delete window.__galagaTest; unexposeGame(); unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [setMode])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    const play = screen === 'play'
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {/* #5912: score/hiscore/stage/lives/DOUBLE moved in-canvas (drawHud).
                The toast stays DOM: a viewport-centered transient message. */}
            <div ref={setHud('toast')} className="absolute inset-x-0 top-1/3 text-center text-cyan-100 font-mono font-bold text-xl transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 12px #0af' }} />

            {screen === 'attract' && (
                // #3358: the proven-run demo already flies behind this card — the old
                // 55% dim plus centered text buried it. Lighter dim, text pushed to the
                // frame edges, so attract SHOWS the game (docs/ART.md bar #6).
                <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-between text-center px-6 pointer-events-none" style={{ paddingTop: '7vh', paddingBottom: '34vh' }}>
                    <div>
                        <h1 className="text-4xl font-black text-red-400 mb-3" style={{ textShadow: '0 4px 0 #400, 0 10px 24px #000' }}>GALAGA</h1>
                        <AttractMessage className="text-cyan-100/85" messages={MESSAGES} />
                    </div>
                    <div>
                        <p className="text-lg font-mono font-bold animate-pulse text-yellow-300" style={{ textShadow: '0 2px 6px #000' }}>{PRESS}</p>
                        <span className="block mt-2 text-xs text-white/60 tracking-widest">{WATCH_ATTRACT_HINT}</span>
                    </div>
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-cyan-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${end.win ? 'text-yellow-300' : 'text-red-400'}`}>{end.win ? 'HIVE CLEARED!' : 'GAME OVER'}</h2>
                    <p className="text-lg mb-4">{end.score} pts{end.win ? ' — every swarm broken' : ''}</p>
                    {/* #5907: era-correct pixel bezel, not a rounded-lg panel — square
                        corners, a hard 2px face line over a dark gap and a 1px rim line,
                        in the boss-plate palette so the card reads as part of the swarm's
                        stroke language (#3384). No buttons live here: any key/tap restarts. */}
                    <div className="bg-black/80 p-4 w-80 max-w-full text-sm" style={{ border: '2px solid #3f6dff', boxShadow: '0 0 0 2px #0a0a14, 0 0 0 3px #16297c' }}>
                        <div className="text-cyan-300 font-bold mb-1 tracking-widest">HALL OF FAME</div>
                        {board().map((r, i) => (
                            <div key={i} className="flex justify-between gap-2"><span>{i + 1}.</span><span>{r.date}</span><span>{r.score}</span></div>
                        ))}
                    </div>
                    <p className="mt-5 animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'GALAGA')} onResume={handleResume} />}
            {/* #1637 WATCH — the prover flies wave one; any key, pad push or tap takes over. */}
            {play && watching && (
                <WatchToast className="fixed z-50" />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {play && !paused && (
                <div className="fixed z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + var(--rail-w, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default GalagaGame
