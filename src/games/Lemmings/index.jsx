// LEMMINGS-LITE — the arcade shell: renderer, input, HUD. Decides NOTHING
// about the game: `sim.js` does, in a module plain Node imports — and the
// attract demo is literally a REPLAY of the solver's own winning script from
// `lemcheck` (deterministic replay, on screen, before you ever press a key).
//
// Input: arrows drive the assignment cursor, 1-6 (or the B button) pick the
// skill, Space/click/A apply it to the nearest lemming — the issue's
// one-click assignment, on a phone with just the virtual pad.
//
// Layout: 1. boot/solver cache 2. canvas art (all runtime, no assets)
// 3. fixed-timestep loop 4. input 5. DEV hook 6. React + HUD.

import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { currentPad, setPointer, pointerGesture } from '../../utils/onePad'
import { makeFitCanvas } from '../../utils/fitCanvas'
import { LEVELS, buildLevel } from './levels.js'
import { LAYOUT } from './layout.js'
import { PRESS, MESSAGES, certifyDemoFloat } from './attract.js'
import { makeGame, step, solve, assign, nearestLemming, stateHash, setDial, dialEvery, nukeAll, SKILLS, SKILL_NAME, SKILL_KEY, CFG, W, H, DIRT, STEEL, WATER, PLANK, FIXED_DT, defaultSkill, ledgerDate } from './sim.js'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'

const TS = 8                                   // internal pixels per tile
const CW = W * TS
const CH = H * TS
const FF_SPEED = 3                             // fast-forward: world seconds per real second

// #3992 SPEED DIAL geometry: the original's 1–10 release gauge, redrawn for
// the docked panel. Ticks fan −90°..+90° (18° apart, the needle's sweep); the
// pivot sits at (20,18) in the 40×24 face. Static numbers — the needle is the
// only moving part (a rotate transform the HUD paints from gs.dial).
const DIAL_PIVOT = { x: 20, y: 18 }
const DIAL_TICKS = Array.from({ length: CFG.dialMax - CFG.dialMin + 1 }, (_, i) => {
    const v = CFG.dialMin + i
    const a = ((v - CFG.dialDef) * 18 - 90) * Math.PI / 180
    const P = (r) => ({ x: DIAL_PIVOT.x + Math.cos(a) * r, y: DIAL_PIVOT.y + Math.sin(a) * r })
    return { v, a1: P(11), a2: P(15), lab: P(8.4) }
})

const planCache = new Map()
const planFor = (idx) => {
    if (!planCache.has(idx)) {
        const { meta, grid } = buildLevel(idx)
        planCache.set(idx, solve(makeGame(meta, grid)).cmds)
    }
    return planCache.get(idx)
}

// #3892: the demo float grants are certified at plan time against the replay
// world (attract.js certifyDemoFloat) — same cache discipline as the plans.
const floatCache = new Map()
const floatFor = (idx) => {
    if (!floatCache.has(idx)) {
        const { meta, grid } = buildLevel(idx)
        floatCache.set(idx, certifyDemoFloat(meta, grid, planFor(idx), { maxGrants: DEMO_FLOATS }))
    }
    return floatCache.get(idx)
}

const speck = (x, y) => ((x * 7349 + y * 8453) % 7) / 7

// #7710 art pass: the soil's strata walk — seeded and deterministic, built
// once at module load (fixed seed: every replay and capture paints the same
// soil forever). A walk down the rows lays runs of 2-5 rows in one family:
// dark umber, ochre seam, pale dust, a gravel lens, or bare base. A band
// tints whole tiles and seams its head row, so layers read at play scale —
// the mass stops being one brown. Pure geology: a function of the row only.
// #11701 art pass: at 1x the bands still landed as ~5% tone shifts — the
// depth die-off washes a weak tint back into the base, so the spire read ONE
// brown again. The tone step is now wide enough to survive the wash (same fix
// class as #11691's wall face: raise the visibility threshold at play scale),
// and a band 4+ rows deep carries a mid seam so thick layers stratify instead
// of reading as one slab. Same umber families, same purity; draw-only.
const DIRT_BANDS = (() => {
    let seed = 0x51ee7710 >>> 0
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
    const out = new Array(H).fill(null)
    let y = 0
    while (y < H) {
        const thick = 2 + ((rnd() * 4) | 0)
        const roll = rnd()
        let band = null
        if (roll < 0.26) band = { tint: 'rgba(43,24,7,0.36)', seam: '#4a2b0f', mid: 'rgba(74,43,15,0.55)' }
        else if (roll < 0.46) band = { tint: 'rgba(158,108,48,0.34)', seam: '#8a5c2a', mid: 'rgba(138,92,42,0.50)' }
        else if (roll < 0.60) band = { tint: 'rgba(176,130,66,0.38)', seam: '#a97c3e', mid: 'rgba(169,124,62,0.50)' }
        else if (roll < 0.72) band = { tint: 'rgba(122,102,74,0.28)', seam: '#6b5a44', mid: 'rgba(107,90,68,0.50)', gravel: true }
        if (band) {
            band.head = true
            band.midRow = thick >= 4 ? y + (thick >> 1) : -1
            for (let k = y; k < Math.min(H, y + thick); k++) {
                out[k] = k === y ? band : { ...band, head: false }
            }
        }
        y += thick
    }
    return out
})()

// #7710 art pass (gap 2): the bedrock's strata walk — the same seeded,
// deterministic language the soil earned (DIRT_BANDS), in the cool grays:
// dark slate, cool shale, a weathered pale rind, or a gravel lens in the
// rock. Run-length bands tint whole tiles and seam their head row, so the
// mass under the soil line layers like geology instead of reading as one
// poured slab. Pure geology: a function of the row only, fixed seed.
const STEEL_BANDS = (() => {
    let seed = 0x51ee5483 >>> 0
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
    const out = new Array(H).fill(null)
    let y = 0
    while (y < H) {
        const thick = 2 + ((rnd() * 4) | 0)
        const roll = rnd()
        let band = null
        if (roll < 0.26) band = { tint: 'rgba(24,32,42,0.22)', seam: '#333d46' }
        else if (roll < 0.46) band = { tint: 'rgba(58,68,78,0.20)', seam: '#3a444e' }
        else if (roll < 0.58) band = { tint: 'rgba(139,152,162,0.13)', seam: '#6a7983' }
        else if (roll < 0.70) band = { tint: 'rgba(106,121,131,0.12)', seam: '#454f59', gravel: true }
        if (band) {
            band.head = true
            for (let k = y; k < Math.min(H, y + thick); k++) {
                out[k] = k === y ? band : { ...band, head: false }
            }
        }
        y += thick
    }
    return out
})()

// #9517 art pass: the original's lemmings are white fur-creatures, not little
// clothed humans. The whole body is one warm Amiga white; the hair cap is a
// muted straw tuft (the hairstyle, not a hat) and the feet a shade deeper so
// they plant on the ground. Dark eyes + the straw tuft carry the read at phone
// size; the skill badges (gold climber / blue digger) are untouched.
const LEM_COLORS = {
    body: '#e9e2cb', head: '#f6f1e1', hair: '#c9b283', pants: '#d0c4a7',
}

// #3844 OH NO! — the original screams over every death; this is the cry made
// visible. Hand-drawn 5×7 bitmap glyphs (white with a black outline reads on
// any ground a corpse may lie on), popped at the death spot on the world clock.
const OHNO_GLYPHS = {
    O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    N: ['#...#', '##..#', '###.#', '#.###', '#..##', '#...#', '#...#'],
    '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
    ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
}
const OHNO_WORD = ['O', 'H', ' ', 'N', 'O', '!'].map((ch, i) => ({ ch, x: i * 6 }))
const OHNO_W = 31                                         // 5 px glyphs + 1 px tracking
const OHNO_LIFE = 48                                      // world ticks a cry lingers
const DEMO_FLOATS = 2                                     // #3853 canopies the attract demo spends per level cycle

// #7710 art pass (gap 3): the frame's last anti-aliased curves were the
// transient ring strokes — ctx.arc painted smooth arcs into a fillRect world,
// so every hover ring, grant flash and splash read as a soft smear beside the
// hard-pixel soil and sprites. A ring plotted as blocks keeps one pixel
// language: a stepped circle outline, one fillRect per step, the same
// vocabulary as everything else on the frame. Midpoint walk (8-way symmetric)
// gives the canonical stepped circle; the radius rounds per frame, so an
// expanding ring grows a pixel at a time instead of gliding. `dash` is an
// [on,off] arc-length pattern for the press reticle. Pure renderer: the sim
// never sees it.
const pixelRing = (ctx, cx, cy, r, color, width = 1, dash = null) => {
    if (r < 1) return
    ctx.fillStyle = color
    const ri = Math.max(1, Math.round(r))
    const seen = new Set()
    const put = (px, py) => {
        const key = (px + 4096) * 8192 + (py + 4096)
        if (seen.has(key)) return
        seen.add(key)
        if (dash) {
            let ang = Math.atan2(py - cy, px - cx)
            if (ang < 0) ang += Math.PI * 2
            if ((ang * r) % (dash[0] + dash[1]) >= dash[0]) return
        }
        ctx.fillRect(px, py, width, width)
    }
    let x = ri, y = 0, d = 1 - ri
    while (x >= y) {
        put(cx + x, cy + y); put(cx + y, cy + x); put(cx - y, cy + x); put(cx - x, cy + y)
        put(cx - x, cy - y); put(cx - y, cy - x); put(cx + y, cy - x); put(cx + x, cy - y)
        if (d < 0) d += 2 * y + 3
        else { d += 2 * (y - x) + 5; x -= 1 }
        y += 1
    }
}

const LemGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const [intro, setIntro] = useState(null)          // #3949: level-intro card ("SAVE n → EXIT")
    const [watching, setWatching] = useState(false) // #1637 WATCH: sim.js solve() assigns the skills
    // #3947 — px the play-mode WATCH pill is dropped from the static 12rem anchor so it
    // docks just above the pad, instead of floating mid-page in the empty band.
    const [pillLift, setPillLift] = useState(0)
    const watchingRef = useRef(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)

    // #3879 SOUND: mute lives here, per-game — persisted so the player's choice
    // survives a revisit, and REMOVED on exit (unmount restores unmuted) so a
    // quiet LemmingsSession never leaks silence onto the next title.
    const [muted, setMutedState] = useState(() => {
        try { return localStorage.getItem('lemmings.muted') === '1' } catch { return false }
    })
    const mutedRef = useRef(false)
    const toggleMuted = useCallback(() => {
        const on = !mutedRef.current
        mutedRef.current = on
        setMutedState(on)
        audioController.setMuted(on)
        try { localStorage.setItem('lemmings.muted', on ? '1' : '0') } catch { /* private mode: the choice just doesn't persist */ }
        if (!on) audioController.playTone(660, 0.05, 'square', 0.06) // the click that says you're audible again
    }, [])

    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('lemmings.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.lemStage = '1'
        canvas.dataset.fit = 'source'
        canvas.width = CW; canvas.height = CH
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        canvas.style.opacity = '0'            // the fit display canvas paints on top
        wrap.appendChild(canvas)
        // #432: sizing from a ResizeObserver on the wrapper (the shared fitCanvas
        // shell), not window.resize — on iOS the wrapper box is stale right after
        // rotation or the URL bar moving, and the observer gets the fresh one.
        const fit = makeFitCanvas(canvas, wrap)
        if (fit.display) fit.display.style.touchAction = 'none'
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        // ---------- world / loop state ----------
        let levelIdx = 0
        let meta = null, grid = null, gs = null
        let plan = [], planI = 0
        let floatPlan = []                          // #3892 certified demo float grants [{tick,id,air}]
        let demoFloats = 0                            // #3853 canopies spent by the attract demo this cycle
        let raf = 0, last = 0, acc = 0
        let runCmds = []                          // player-command log of the live run
        let deathTally = { drown: 0, fall: 0, boom: 0 }   // #3949: the over card explains WHERE the losses happened (cosmetic ledger)
        let introUntil = null                     // #3949: goal card shows while gs.tick < this
        const INTRO_TICKS = 150                   // ~2.5 world-seconds at 60 fps — FF speeds it up, pause waits (world clock, never setTimeout)
        let watchScript = null                    // #1637 the solver's commands for the WATCH seat
        const splashes = []                       // #3828 drown splashes: {x,y,t}
        const cries = []                          // #3844 OH NO! sprites: {x,y,t}
        const chips = []                          // #3879 splinters/nail-dust: {x,y,vx,vy,t,life,dark,big}
        const sparks = []                         // #3879 warp dust: {x,y,vx,vy,t,life,hot}
        const squash = {}                         // #3879 landing squash: lemming id → world ticks left
        const padPing = {}                        // #3879 trampoline: "x,y" → world ticks of ring left
        const tpPing = {}                         // #3879 maws: "x,y" → world ticks of glow left
        // #5386: screen shake — a blast or a fatal fall kicks the frame for a
        // beat. Frame-local like the splashes/chips, decaying on the WORLD clock
        // (never setTimeout): FF and replay animate it identically, and the lite
        // capture paints exactly what the replay shows. Pure cosmetics — the sim
        // never sees it.
        const shake = { t: 0, amp: 0 }
        const kickShake = (t, amp) => { shake.t = t; shake.amp = amp }   // the newest impact wins
        const SQUASH_LIFE = 6
        // #3879: wood one tick old — a blast's events arrive after the grid has
        // already cleared, so splinters spawn exactly at the cells that WERE wood.
        const woodMask = () => {
            const m = new Uint8Array(W * H)
            for (let i = 0; i < W * H; i++) m[i] = gs.grid[i] === PLANK ? 1 : 0
            return m
        }
        const splinterBlast = (bx, by, wm) => {
            if (!wm) return
            const cx = Math.floor(bx), cy = Math.floor(by)
            let cells = 0
            for (let y = Math.max(0, cy - 2); y <= Math.min(H - 1, cy + 2); y++) {
                for (let x = Math.max(0, cx - 2); x <= Math.min(W - 1, cx + 2); x++) {
                    if (wm[y * W + x] !== 1 || gs.grid[y * W + x] === PLANK) continue   // splinter only cleared WOOD
                    if (++cells > 9) return                                               // a big blast still reads calm
                    for (let k = 0; k < 3; k++) {
                        const r = speck(x + k, y + 3 * k)
                        if (chips.length > 64) chips.shift()
                        chips.push({ x: x + 0.15 + r * 0.7, y: y + 0.25, vx: (r - 0.5) * 1.1, vy: -0.18 - r * 0.38, t: 0, life: 13 + Math.floor(r * 8), dark: r < 0.5, big: k === 0 })
                    }
                }
            }
        }
        const splinterLay = (ex, ey) => {
            // nail-dust: two pale flecks shake loose where a plank lands
            for (let k = 0; k < 2; k++) {
                const r = speck(Math.floor(ex) + k, Math.floor(ey))
                chips.push({ x: ex + (k ? 0.3 : -0.3), y: ey + 0.35 + r * 0.3, vx: k ? 0.1 : -0.1, vy: 0.04 + r * 0.05, t: 0, life: 8, dark: k === 1, big: false })
            }
        }
        // #3879 TELEPORT: dust at both mouths — motes rise and pinch inward,
        // violet at one end cyan at the other, the pair's two-tone signature.
        const warpDust = (wx, wy, hot) => {
            for (let k = 0; k < 6; k++) {
                const r = speck(Math.floor(wx) + k, Math.floor(wy) + (hot ? 7 : 0))
                sparks.push({ x: wx + (k - 2.5) * 0.14, y: wy - 0.35 + r * 0.45, vx: (2.5 - k) * 0.028, vy: -0.06 - r * 0.14, t: 0, life: 9 + Math.floor(r * 6), hot })
            }
        }
        const cursor = { x: 8, y: 18 }
        let selected = 'climb'
        const keys = new Set()
        // #432: the shared press-preview-release gesture (onePad.pointerGesture):
        // the finger writes the one pad's pointer, this loop steps the gesture.
        const gest = { pd: false, aim: null }
        let pressId = null                        // the pointer id holding the press
        let ffHeld = false                        // the panel's FF button is down
        let ffId = null                           // the pointer id holding FF (a slide-off release still releases it)
        // A stale press must never commit later: when the run it belongs to is
        // gone (level reload, pause, blur) the gesture is aborted and the one
        // pad's pointer lifted, so a release after the fact finds no press.
        const abortGesture = () => {
            pressId = null
            gest.pd = false
            gest.aim = null
            setPointer(0, 0, false)
        }

        const loadLevel = (idx, freshScore) => {
            levelIdx = idx % LEVELS.length
            const built = buildLevel(levelIdx)
            meta = built.meta; grid = built.grid
            gs = makeGame(meta, grid)
            if (freshScore) gs.score = 0
            plan = planFor(levelIdx); planI = 0
            floatPlan = floatFor(levelIdx)          // #3892 parachute grants, certified for this board
            demoFloats = 0                            // #3853 each demo cycle may show its own parachute
            runCmds = []
            deathTally = { drown: 0, fall: 0, boom: 0 }    // #3949 fresh board, fresh ledger
            introUntil = gs.tick + INTRO_TICKS             // #3949 announce the goal again
            setIntro({ name: meta.name, need: meta.need, spawn: meta.spawnCount })
            cursor.x = meta.spawn.x; cursor.y = meta.spawn.y - 1
            selected = defaultSkill(meta)
            watchScript = null                            // #1637 a new level starts in your hands
            splashes.length = 0                       // #3828 no ghost splashes across boards
            cries.length = 0                          // #3844 nor ghost wails
            chips.length = 0                          // #3879 nor ghost splinters
            for (const k of Object.keys(squash)) delete squash[k]   // #3879 nor stale squashes
            for (const k of Object.keys(padPing)) delete padPing[k]   // #3879 nor ringing mats
            sparks.length = 0                                          // #3879 nor warp dust
            for (const k of Object.keys(tpPing)) delete tpPing[k]     // #3879 nor glowing maws
            shake.t = 0                              // #5386 nor ghost shake
            watchingRef.current = false; setWatching(false)
            abortGesture()                        // no press from the previous run survives into this one
        }
        loadLevel(0, true)

        const nextPlan = () => plan.find((c, i) => i >= planI && c.tick >= gs.tick)

        // #1637 WATCH — seat sim.js's own solver at the LIVE board. PROGNOSIS
        // already proves the pattern: clone the live state (terrain damage and
        // all), ask solve() for the win path, decline honestly when the oracle
        // sees none. The sim is deterministic (lemcheck replays the solver's own
        // script to an identical hash), so applying the clone's commands at their
        // ticks on the live board reproduces the win line exactly.
        const seatWatcher = () => {
            if (!gs || gs.end || screenRef.current !== 'play') return false
            const g2 = makeGame(meta, gs.grid)
            Object.assign(g2, {
                tick: gs.tick, t: gs.t, exited: gs.exited, dead: gs.dead,
                spawned: gs.spawned, skills: { ...gs.skills }, dial: gs.dial,
            })
            g2.lemmings = structuredClone(gs.lemmings)
            const r = solve(g2)
            if (!r.win) return false
            watchScript = r.cmds.filter(c => c.tick >= gs.tick)
            return true
        }

        // #3827 FLOATER: deploying a parachute is a swoosh — a falling pitch,
        // the canopy catching air.
        // #3879: the original gives every skill its own voice; five of the six
        // used to share one rising ladder blip. One texture per skill — the
        // block plants, the bomb hisses, the climber grunts, the digger rumbles,
        // the builder knocks wood — all quiet enough to sit under the swarm.
        const skillSfx = (s) => {
            if (s === 'float') audioController.playSweep(880, 392, 0.28, 'triangle', 0.08)
            else if (s === 'block') { audioController.playTone(150, 0.09, 'triangle', 0.09); audioController.playNoise(0.04, 0.02) }
            else if (s === 'bomb') { audioController.playNoise(0.22, 0.018); audioController.playSweep(500, 320, 0.2, 'sine', 0.045) }
            else if (s === 'climb') audioController.playSweep(300, 560, 0.14, 'sawtooth', 0.05)
            else if (s === 'dig') { audioController.playNoise(0.12, 0.05); audioController.playTone(110, 0.06, 'square', 0.05) }
            else if (s === 'build') { audioController.playTone(260, 0.05, 'square', 0.06); audioController.playNoise(0.03, 0.02) }
            else audioController.playTone(520, 0.07, 'square', 0.07)
        }

        // #3844 OH NO! — the original screams over EVERY death. Two syllables:
        // a short worried "OH" and a long, falling "NO!" — sawtooth for the
        // human-voice rasp, per-cause stings still layering on top.
        const ohCry = () => {
            audioController.playSweep(430, 350, 0.16, 'sawtooth', 0.075, null, 0)
            audioController.playSweep(340, 105, 0.42, 'sawtooth', 0.09, null, 0.15)
        }

        const pushCry = (x, y) => {
            if (cries.length >= 4) cries.shift()   // under crowding the oldest recycles
            cries.push({ x, y, t: 0 })
        }

        const handleEvents = (evts, wm) => {
            let deaths = 0
            for (const e of evts) {
                if (e.type === 'exit') { audioController.playSweep(660, 1320, 0.22, 'square', 0.08); audioController.playTone(1760, 0.1, 'square', 0.05) }
                else if (e.type === 'assign') skillSfx(e.skill)
                else if (e.type === 'blast') {
                    audioController.playNoise(0.5, 0.16); audioController.playSweep(220, 50, 0.5, 'sawtooth', 0.1)
                    splinterBlast(e.x, e.y, wm)       // #3879: wood flashes into chips where the blast took planks
                    kickShake(22, 3.5)                // #5386: the frame kicks on impact
                }
                // #3844: every death (fall, drown, bomb) counts one scream and
                // pops an OH NO! on the corpse. A batch dies = one cry.
                else if (e.type === 'splat') { audioController.playSweep(360, 60, 0.22, 'sawtooth', 0.09); deaths++; deathTally.fall++; pushCry(e.x, e.y); kickShake(14, 2.25) }   // #5386: the fall kicks too
                else if (e.type === 'drown') {
                    // #3828: the original's wet, descending "blub" — a soft
                    // splash followed by a sinking tone, not a harsh splat.
                    audioController.playNoise(0.14, 0.05)
                    audioController.playSweep(300, 70, 0.4, 'sine', 0.07)
                    const L = gs.lemmings.find((l) => l.id === e.id)
                    if (L) splashes.push({ x: L.x, y: L.y, t: 0 })
                    deaths++; deathTally.drown++; pushCry(e.x, e.y)
                }
                else if (e.type === 'boom') { deaths++; deathTally.boom++; pushCry(e.x, e.y) }
                else if (e.type === 'dig') audioController.playNoise(0.06, 0.03)
                // #3863: wood on wood — the plank's landing knock, a short hammer
                // strike (mid square) layered over a grit tick, never a thud.
                else if (e.type === 'plank') { audioController.playTone(190, 0.05, 'square', 0.06); audioController.playNoise(0.03, 0.02); splinterLay(e.x, e.y) }
                else if (e.type === 'land') { audioController.playTone(120, 0.05, 'triangle', 0.04); squash[e.id] = SQUASH_LIFE }   // #3879 knees bend on touchdown
                else if (e.type === 'landsoft') { audioController.playTone(200, 0.07, 'sine', 0.035); squash[e.id] = SQUASH_LIFE }
                // #3879 TRAMPOLINE: the spring's rising twang over a cloth pluck —
                // a BOING that walks up the scale, the toy's whole personality in
                // two layers, plus the mat's ring on the world clock.
                else if (e.type === 'pad') {
                    audioController.playSweep(240, 720, 0.16, 'triangle', 0.08)
                    audioController.playTone(920, 0.05, 'sine', 0.04)
                    padPing[Math.floor(e.x) + ',' + Math.floor(e.y)] = 10
                }
                // #3879 TELEPORT: a two-octave up-chirp into a down-chirp —
                // the voice leaves one mouth and arrives at the other — plus
                // both plates flare and puff dust on the world clock.
                else if (e.type === 'tp') {
                    audioController.playSweep(260, 1040, 0.10, 'square', 0.05)
                    audioController.playSweep(1040, 320, 0.12, 'square', 0.045)
                    tpPing[Math.floor(e.x) + ',' + Math.floor(e.y)] = 12
                    tpPing[Math.floor(e.tx) + ',' + Math.floor(e.ty)] = 12
                    warpDust(e.x, e.y, false); warpDust(e.tx, e.ty, true)
                }
                else if (e.type === 'step') audioController.playTone(220, 0.03, 'triangle', 0.025)
                else if (e.type === 'stepdown') audioController.playTone(155, 0.035, 'triangle', 0.022)   // #3908: the stair is walked — a heel-plant below the mount chirp
                else if (e.type === 'crest') audioController.playTone(880, 0.07, 'sine', 0.05)
                else if (e.type === 'climbblock') audioController.playSweep(300, 620, 0.12, 'triangle', 0.05)
                else if (e.type === 'wake') audioController.playSweep(620, 300, 0.14, 'square', 0.05)
                else if (e.type === 'turn') audioController.playTone(90, 0.02, 'triangle', 0.015)
                else if (e.type === 'spawn') audioController.playTone(330, 0.05, 'square', 0.04)
                else if (e.type === 'win') audioController.playSweep(392, 1568, 0.7, 'square', 0.1)
                else if (e.type === 'lose' || e.type === 'time') audioController.playDeath()
            }
            if (deaths) ohCry()
        }

        const finish = () => {
            watchScript = null                                  // #1637 the run ends in your hands
            watchingRef.current = false; setWatching(false)
            const won = gs.win
            const entry = { score: gs.score, out: gs.exited, level: meta.name, date: ledgerDate() }   // #12520: the player's own day, not UTC
            if (won || gs.exited > 0) localStorage.setItem('lemmings.board', JSON.stringify([...board(), entry].sort((a, b) => b.score - a.score).slice(0, 8)))
            setEnd({
                score: gs.score, out: gs.exited, need: meta.need, won,
                cause: won ? (levelIdx >= LEVELS.length - 1 ? 'EVERY LEDGE CROSSED' : 'LEVEL CLEARED') : "THE COUNT WASN'T MET",
                lost: { ...deathTally },        // #3949: the card says how the run was lost, not just that it was
                last: won && levelIdx >= LEVELS.length - 1,
            })
            overAtRef.current = performance.now()
            setMode('over')
        }

        const applySkill = (sx, sy) => {
            const L = nearestLemming(gs, sx, sy)
            if (!L) { audioController.playTone(140, 0.06, 'sawtooth', 0.05); return }
            if (assign(gs, L.id, selected)) {
                runCmds.push({ tick: gs.tick, id: L.id, skill: selected })
                skillSfx(selected)
            } else audioController.playTone(140, 0.06, 'sawtooth', 0.05)
        }

        // #432: the shared pointer gesture, driven by THE one pad's pointer.
        // The reach is POINTER_HIT_PX screen px in the shared targeting, so the
        // pick is the same thumb-size at any zoom (stageScale = screen px per
        // world tile, from the fit display's live size).
        const stageScale = () => {
            const el = fit.display || canvas
            const w = el && el.clientWidth ? el.clientWidth : CW
            return w / W
        }
        const liveCands = () => gs.lemmings.filter(L => L.live).map(L => ({ x: L.x, y: L.y - 0.5, id: L.id }))
        const commitAssign = (a) => {
            if (!a) return                        // release on nothing: nothing
            if (assign(gs, a.id, selected)) {
                runCmds.push({ tick: gs.tick, id: a.id, skill: selected })
                skillSfx(selected)
            } else audioController.playTone(140, 0.06, 'sawtooth', 0.05)
        }
        const stepGesture = (p) => pointerGesture(gest, p, liveCands(), p.x * W, p.y * H, stageScale(), commitAssign)

        const doSim = () => {
            // #3828 splash rings are cosmetic but ride the WORLD clock, so FF
            // and slow-mo animate them with the sim (never setTimeout — AGENTS).
            for (let i = splashes.length - 1; i >= 0; i--) { if (++splashes[i].t > 30) splashes.splice(i, 1) }
            for (let i = cries.length - 1; i >= 0; i--) { if (++cries[i].t > OHNO_LIFE) cries.splice(i, 1) }
            // #3879 chips arc on the WORLD clock like splashes (gravity, then gone);
            // squashed landings hold a beat and relax.
            for (let i = chips.length - 1; i >= 0; i--) { const c = chips[i]; c.t++; c.x += c.vx; c.y += c.vy; c.vy += 0.035; if (c.t > c.life) chips.splice(i, 1) }
            if (shake.t > 0) { shake.t--; if (shake.t === 0) shake.amp = 0 }
            for (const k of Object.keys(squash)) { if (--squash[k] <= 0) delete squash[k] }
            for (const k of Object.keys(padPing)) { if (--padPing[k] <= 0) delete padPing[k] }   // #3879 mats ring on the WORLD clock
            for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.t++; p.x += p.vx; p.y += p.vy; p.vy += 0.012; if (p.t > p.life) sparks.splice(i, 1) }   // #3879 warp dust rides the WORLD clock too
            for (const k of Object.keys(tpPing)) { if (--tpPing[k] <= 0) delete tpPing[k] }   // #3879 maws glow on the WORLD clock
            const wm = woodMask()               // #3879 wood as it stands BEFORE this tick's step
            if (screenRef.current === 'attract') {
                // attract = the solver's proven script, replayed on screen.
                // #3892 PHASE: apply stamp T at g.tick===T — the same phase
                // solve() verified and a human keypress has (assign between the
                // steps; the step advancing to T+1 moves the body). The old
                // `+ 1` fired every command a tick early, desyncing the demo
                // from the proven line — THE DOOR visibly drowned two walkers
                // the oracle never claimed.
                const c = plan.find(cc => cc.tick === gs.tick)
                if (c) assign(gs, c.id, c.skill)
                // #3853 attract-parachute, #3892 honest edition: the solver never
                // needs floaters, so the replay showed four skills while the game
                // offers five. The demo now spends the level's OWN float charges on
                // candidates CERTIFIED at plan time (attract.js certifyDemoFloat):
                // each grant replayed against the script with win/exited/dead
                // demanded identical. Where an airborne body certifies (SPIRE's
                // descent, DOOR's post-bomb drop) the canopy is shown DEPLOYING
                // mid-fall — the original's attract did exactly this; where only a
                // walker certifies, the canopy rides on show and the world is
                // proven unmoved. The pre-#3892 demo caught its air from the
                // desync itself (crowds tossed over lips the solver actually
                // held); an honest board may not promise a deploy it cannot
                // deliver, so every grant is now proven, never hoped.
                // startPlay() rebuilds the level fresh, so demo floats never eat
                // into the player's supply. Exact tick only, and the counter
                // advances whether the grant lands or is refused — retrying late
                // would put a chute on a body in a state that was never certified.
                while (demoFloats < floatPlan.length && gs.tick === floatPlan[demoFloats].tick) {
                    if (assign(gs, floatPlan[demoFloats].id, 'float')) skillSfx('float')
                    demoFloats++
                }
                handleEvents(step(gs).events, wm)
                if (gs.end) loadLevel((levelIdx + 1) % LEVELS.length, true)
            } else if (screenRef.current === 'play') {
                const sp = 11 * FIXED_DT
                if (keys.has('ArrowLeft')) cursor.x = Math.max(0.5, cursor.x - sp)
                if (keys.has('ArrowRight')) cursor.x = Math.min(W - 0.5, cursor.x + sp)
                if (keys.has('ArrowUp')) cursor.y = Math.max(2, cursor.y - sp)
                if (keys.has('ArrowDown')) cursor.y = Math.min(H - 1, cursor.y + sp)
                if (watchingRef.current && watchScript) {
                    // #1637/#3892 same stamp rule as attract's replay: apply
                    // stamp T at g.tick===T — the proven line, live, in the
                    // exact phase the solver verified it in.
                    const c = watchScript.find(cc => cc.tick === gs.tick)
                    if (c) assign(gs, c.id, c.skill)
                }
                handleEvents(step(gs, { x: cursor.x, y: cursor.y }).events, wm)
                if (gs.end) finish()
            }
        }

        // #3879 SOUND: the bed follows the game, transitions only (no per-frame
        // bus spam — the controller's own law). Attract rides it low (the
        // original's attract had its soundtrack on), play takes it to full,
        // pause and the over screen take it out — the win sweep / death
        // fanfare own the end beats. Desired level is memoized, so steady
        // states pay nothing; stopMusic on the event side (win/lose) does NOT
        // re-arm, because no transition happened — the fanfare stays clean.
        let musicWanted = null
        const syncMusic = () => {
            const sc = screenRef.current
            const want = sc === 'attract' ? 0.45
                : sc === 'play' && !pausedRef.current ? 1
                    : null
            if (want === musicWanted) return
            musicWanted = want
            if (want == null) audioController.stopMusic()
            else { audioController.startMusic('lemmings'); audioController.setMusicLevel(want) }
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            syncMusic() // #3879: runs even while paused — the pause IS a transition
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (!pausedRef.current) {
                if (contractHoldsLoop()) { acc = 0 }
                else {
                    acc += ft * (ffHeld ? FF_SPEED : 1)
                    while (acc >= FIXED_DT * 1000) { doSim(); acc -= FIXED_DT * 1000 }
                    // #432: the one pad, one gesture — the finger (or a scripted
                    // __game.step) writes the pointer's down / x / y, and the shared
                    // press-preview-release gesture steps here: press previews, a
                    // slide re-targets, the release assigns. CYCLE is gone (the
                    // panel picks).
                    // #3841: the gesture steps AFTER the sim catch-up, never before.
                    // gest.aim is the argmin against the bodies the ring, the probe
                    // and any harness recomputation read — at the same instant.
                    // Stepped before the catch-up it named the pre-step column: a
                    // walking column crosses the nearest boundary (delta = s/2
                    // between the pressed lemming and the mate behind) INSIDE the
                    // skew, and the preview lagged the probe by exactly the crossing
                    // tick (repro: aim=#0 while nearest=#1, delta 0.613 vs s/2
                    // 0.593 — 0.040 ≈ one tick of walking — on 10 of 13 polls).
                    // The scripted __game.tick keeps gesture-then-step on purpose:
                    // its skew is one CONSTANT tick, and replays pin that order.
                    if (screenRef.current === 'play') stepGesture(currentPad('pointer').pointer)
                }
            }
            if (introUntil !== null && gs.tick >= introUntil) { introUntil = null; setIntro(null) }   // #3949: the goal card expires on the WORLD clock
            paint()
            syncHud()
            fit.blit()
        }

        // ---------- painter ----------
        // #7704: the sky band is built once per mount and blitted each frame
        let skyLayer = null
        const paint = () => {
            // #5386 screen shake: translate the whole frame keyed on the WORLD
            // tick, so replays and lite captures shake identically. Cosmetic only.
            ctx.save()
            ctx.beginPath(); ctx.rect(0, 0, CW, CH); ctx.clip()   // #5386: clip to the frame, so a shaken frame never shows a stale sliver at the edges
            if (shake.t > 0) {
                const a = shake.amp * (shake.t / 22)
                ctx.translate(Math.round(Math.sin(gs.tick * 1.9) * a), Math.round(Math.cos(gs.tick * 2.3) * a))
            }
            // #7704 the sky speaks pixel — the sameness test's answer (#7548):
            // a banded gradient with chunky 2x2 ordered dither between the
            // stops, a stepped pixel sun inside a dithered halo, quantised 2px
            // ridge columns and rect-row cloud puffs. The Amiga's own language,
            // and a sky no other title on the shelf wears; built once into an
            // offscreen layer — a pure function of position, so replays and
            // lite captures paint identically, and the frame pays one
            // drawImage for the whole band.
            const buildSky = () => {
                const c = document.createElement('canvas')
                c.width = CW; c.height = CH
                const g = c.getContext('2d')
                const BANDS = ['#3f8fca', '#5ba6d6', '#7ec8e3', '#a6dced', '#cdeaf4']
                const BAYER = [[0, 2], [3, 1]]
                const img = g.createImageData(CW, CH)
                const rgb = BANDS.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)])
                for (let y = 0; y < CH; y++) {
                    const t = (y / (CH - 1)) * (BANDS.length - 1)
                    const i = Math.min(BANDS.length - 2, Math.floor(t))
                    const frac = t - i
                    for (let x = 0; x < CW; x++) {
                        const k = Math.min(BANDS.length - 1, i + (frac > BAYER[x & 1][y & 1] / 4 ? 1 : 0))
                        const [r, gg, b] = rgb[k]
                        const o = (y * CW + x) * 4
                        img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = b; img.data[o + 3] = 255
                    }
                }
                g.putImageData(img, 0, 0)
                // sun: a stepped pixel disc; halo: the same walk at r=30 as a
                // checker dither, so the light reads as pixels, not a glow
                const disc = (r, col, dither) => {
                    g.fillStyle = col
                    for (let dy = -r; dy <= r; dy++) {
                        const dx = Math.floor(Math.sqrt(r * r - dy * dy))
                        if (dither) {
                            for (let x = 322 - dx; x <= 322 + dx; x++) if ((x + dy) & 1) g.fillRect(x, 44 + dy, 1, 1)
                        } else g.fillRect(322 - dx, 44 + dy, dx * 2 + 1, 1)
                    }
                }
                disc(30, 'rgba(255,252,235,0.30)', true)
                disc(15, '#fffce8', false)
                // ridges: 2px stepped columns — a silhouette, not a curve
                const ridge = (base, amp, col) => {
                    g.fillStyle = col
                    for (let x = 0; x < CW; x += 2) {
                        const y = Math.round(base + Math.sin(x * 0.045 + base) * amp + Math.sin(x * 0.017) * amp * 0.6)
                        g.fillRect(x, y, 2, CH - y)
                    }
                }
                ridge(150, 11, 'rgba(120,160,168,0.5)')
                ridge(168, 13, 'rgba(84,126,136,0.65)')
                // clouds: rect-row puffs — quantised row stacks (a pixel
                // ellipse), two-tone with one bright highlight on the lobe
                const puff = (cx, cy, s) => {
                    const lobe = (ox, oy, w, h, col) => {
                        g.fillStyle = col
                        for (let dy = -h; dy <= h; dy++) {
                            const ww = Math.max(1, Math.round(w * Math.sqrt(Math.max(0, 1 - (dy * dy) / (h * h)))))
                            g.fillRect(Math.round(cx + ox - ww), Math.round(cy + oy + dy), ww * 2, 1)
                        }
                    }
                    for (const [dx, dy, w, h] of [[-13, 2.6, 25, 8], [3, -2.2, 21, 9], [-1, 4.6, 29, 7]]) lobe(dx * s, dy * s + 1, w * s, h * s, 'rgba(183,200,212,0.80)')
                    for (const [dx, dy, w, h] of [[-13, 2, 24, 8], [3, -3, 20, 9], [-1, 4, 28, 7]]) lobe(dx * s, dy * s, w * s, h * s, 'rgba(255,255,255,0.92)')
                    lobe(2 * s, -3.5 * s, 8 * s, 3 * s, '#ffffff')
                }
                puff(86, 54, 1); puff(214, 84, 1.25); puff(300, 96, 0.9)
                return c
            }
            if (!skyLayer) skyLayer = buildSky()
            ctx.drawImage(skyLayer, 0, 0)

            // #5077 VOLUME: per-column surface row, so a dirt tile knows how
            // deep it sits. The interior darkens with depth (light dies in
            // soil) while the silhouette stays lit — the mass cue the flat
            // fill lacked. One O(W*H) scan per frame, pure function of the
            // grid: replays and lite captures paint identically.
            const surfY = new Array(W).fill(-1)
            for (let x = 0; x < W; x++) {
                for (let y = 0; y < H; y++) {
                    if (gs.grid[y * W + x] !== 0) { surfY[x] = y; break }
                }
            }

            for (let y = 0; y < H; y++) {
                for (let x = 0; x < W; x++) {
                    const t = gs.grid[y * W + x]
                    if (t === 0) continue
                    const px = x * TS, py = y * TS
                    if (t === WATER) {
                        // #3828 the pond: layered blue with a sunlit surface. The
                        // row under open sky is the surface — a bright, rippling
                        // band that shifts with the clock so the water reads as
                        // water even in a still screenshot.
                        const surf = y === 0 || gs.grid[(y - 1) * W + x] !== WATER
                        ctx.fillStyle = surf ? '#2f7fb8' : '#1d5b8c'
                        ctx.fillRect(px, py, TS, TS)
                        if (surf) {
                            const ph = Math.floor(gs.tick / 14) + x
                            ctx.fillStyle = ph % 3 === 0 ? '#8ad9f2' : ph % 3 === 1 ? '#5cb8e0' : '#43a4d2'
                            ctx.fillRect(px, py, TS, 2)
                            ctx.fillStyle = 'rgba(13,48,74,0.35)'
                            ctx.fillRect(px + 1, py + TS - 3, TS - 2, 1)
                        } else {
                            ctx.fillStyle = 'rgba(10,36,58,0.4)'
                            ctx.fillRect(px + 2, py + 2 + (x % 2) * 2, 3, 1)
                        }
                        continue
                    }
                    if (t === PLANK) {
                        // #3863 BUILDER's wood: warmer and paler than dirt so
                        // "placed" reads against geology at a glance — board
                        // grain, a sunlit walking lip when open sky sits above,
                        // iron nails at the ends.
                        // #3879 LOOK: the road LEANS into the descent. A plank
                        // whose nearest downhill neighbour is within reach keeps
                        // its flat tread (that is where feet land — the grid still
                        // speaks whole cells) and drops a nose over its downhill
                        // edge, nosing-to-nosing onto the next board like the
                        // original's planks riding the stair. The road steps two
                        // cells at a time on SPIRE's face, so the lean reaches
                        // two columns. Overhang beyond the cell is tucked under
                        // whatever the scan paints there afterwards (terrain or
                        // the next board); a sky gap keeps the nose visible.
                        const plankAt = (ix, iy) => ix >= 0 && ix < W && iy >= 0 && iy < H && gs.grid[iy * W + ix] === PLANK
                        const leanR = plankAt(x + 1, y + 1) || plankAt(x + 2, y + 1) || plankAt(x + 2, y + 2)
                        const leanL = plankAt(x - 1, y + 1) || plankAt(x - 2, y + 1) || plankAt(x - 2, y + 2)
                        const lean = leanR && !leanL ? 1 : leanL && !leanR ? -1 : 0
                        const NOSE = [0, 0, 0, 0, 0, 1, 2, 4]        // per-column drop at the downhill end
                        const noseCols = 2                            // columns reaching past the downhill edge
                        const N = TS + noseCols
                        const topCol = (ox) => {
                            const j = lean > 0 ? ox : N - 1 - ox
                            return j < TS ? NOSE[j] : NOSE[TS - 1] + (j - (TS - 1))
                        }
                        if (lean === 0) {
                            ctx.fillStyle = '#a8722f'; ctx.fillRect(px, py, TS, TS)
                            ctx.fillStyle = '#c89050'
                            ctx.fillRect(px, py + 1, TS, 2); ctx.fillRect(px, py + 5, TS, 2)
                            ctx.fillStyle = '#7c4a18'
                            ctx.fillRect(px, py + 4, TS, 1)
                            ctx.fillStyle = '#4b2e0d'
                            ctx.fillRect(px + 1, py + 3, 1, 1); ctx.fillRect(px + TS - 2, py + 3, 1, 1)
                        } else {
                            for (let ox = 0; ox < N; ox++) {
                                const col = lean > 0 ? px + ox : px + (N - 1) - ox
                                const t0 = topCol(ox)
                                ctx.fillStyle = '#a8722f'; ctx.fillRect(col, py + t0, 1, TS)              // full board thickness follows the lean
                                ctx.fillStyle = '#c89050'
                                ctx.fillRect(col, py + t0 + 1, 1, 2); ctx.fillRect(col, py + t0 + 5, 1, 2)
                                ctx.fillStyle = '#7c4a18'; ctx.fillRect(col, py + t0 + 4, 1, 1)
                            }
                            ctx.fillStyle = '#4b2e0d'
                            ctx.fillRect(px + (lean > 0 ? 1 : N - 2), py + topCol(lean > 0 ? 1 : N - 2) + 3, 1, 1)
                            ctx.fillStyle = '#59371a'                                                       // dark end line at the nose tip
                            ctx.fillRect(px + (lean > 0 ? N - 1 : 0), py + NOSE[TS - 1] + noseCols, 1, TS - noseCols)
                        }
                        if (y > 0 && gs.grid[(y - 1) * W + x] !== PLANK) {
                            ctx.fillStyle = '#e6c17c'
                            if (lean === 0) ctx.fillRect(px, py, TS, 1)
                            else for (let ox = 0; ox < N; ox++) ctx.fillRect(px + (lean > 0 ? ox : N - 1 - ox), py + topCol(ox), 1, 1)   // lip rides the slope
                        }
                    } else if (t === DIRT) {
                        // #4485 LOOK: grain, not wallpaper. #5077 row-keyed strata +
                        // silhouette rims, #4485 per-tile pebbles, #5760 four-step base
                        // jitter. #7710: at play scale the spire still read ONE brown —
                        // bands landed on isolated rows in a ~5% tone shift, the speckle
                        // was uniform, and nothing eroded or broke the mass. The soil is
                        // geology now: run-length strata bands (DIRT_BANDS — a tone shift
                        // plus a crisp head seam), a sunlit topsoil crown over a deeper
                        // die-off, gravel lenses, embedded stones and erosion rills down
                        // the cliff faces. Same umber palette, same purity; pure function
                        // of (x, y, grid): replays and lite captures paint identically.
                        const q = (v, n) => ((v % n) + n) % n
                        const r = x * 7349 + y * 8453
                        const s = x * 15731 + y * 9151
                        const t = x * 3343 + y * 6113
                        const BASE = ['#71431e', '#7a4a22', '#805026', '#764720']
                        ctx.fillStyle = BASE[q(r, 4)]; ctx.fillRect(px, py, TS, TS)
                        const band = DIRT_BANDS[y]
                        if (band) {
                            ctx.fillStyle = band.tint; ctx.fillRect(px, py, TS, TS)
                            if (band.head) { ctx.fillStyle = band.seam; ctx.fillRect(px, py, TS, 1) }
                            // #11701: thick bands stratify — a fainter seam mid-run so a
                            // 4-5 row layer reads as beds, not one slab at play scale.
                            else if (band.midRow === y) { ctx.fillStyle = band.mid; ctx.fillRect(px, py, TS, 1) }
                        }
                        const dep = y - surfY[x]
                        if (dep >= 1 && dep <= 3) { ctx.fillStyle = 'rgba(196,128,54,0.10)'; ctx.fillRect(px, py, TS, TS) }
                        if (dep > 1) {
                            ctx.fillStyle = `rgba(22,11,3,${Math.min(0.42, (dep - 1) * 0.05).toFixed(2)})`
                            ctx.fillRect(px, py, TS, TS)
                        }
                        const airAt = (gx, gy) => gx >= 0 && gx < W && gy >= 0 && gy < H && gs.grid[gy * W + gx] === 0
                        if (airAt(x - 1, y)) { ctx.fillStyle = '#54300f'; ctx.fillRect(px, py, 2, TS) }
                        if (airAt(x + 1, y)) { ctx.fillStyle = '#54300f'; ctx.fillRect(px + TS - 2, py, 2, TS) }
                        if (airAt(x, y + 1)) { ctx.fillStyle = '#47280e'; ctx.fillRect(px, py + TS - 2, TS, 2) }
                        // #7710 erosion: water-carved rills on the exposed faces — a 1px
                        // streak running down from the rim with a spoil dot at its foot.
                        // Hashed, so the face is scored, not striped.
                        if ((airAt(x - 1, y) || airAt(x + 1, y)) && q(r, 3) === 0) {
                            const rx = px + 1 + q(s, TS - 2)
                            const rl = 3 + q(t, 3)
                            ctx.fillStyle = '#4a2b0f'; ctx.fillRect(rx, py + 2, 1, rl)
                            ctx.fillStyle = '#8d5a2c'; ctx.fillRect(rx, py + 1 + rl, 1, 1)
                        }
                        // #7710 rock variety: embedded warm-gray stones below the
                        // crown — lit top, shadowed foot, one tile in eleven hashes.
                        if (dep > 2 && q(r ^ s, 11) === 0) {
                            const sx = px + 1 + q(s >> 2, TS - 4), sy = py + 2 + q(r >> 3, TS - 5)
                            ctx.fillStyle = '#7d6f58'; ctx.fillRect(sx, sy, 3, 2)
                            ctx.fillStyle = '#a3947a'; ctx.fillRect(sx, sy, 3, 1)
                            ctx.fillStyle = '#514536'; ctx.fillRect(sx, sy + 2, 3, 1)
                        }
                        // #7710 gravel lenses: the seeded walk flags the rows; two or
                        // three warm pebbles per tile break the uniform speckle.
                        if (band && band.gravel) {
                            ctx.fillStyle = '#8a7a63'; ctx.fillRect(px + 1 + q(r, 5), py + 2 + q(r >> 4, 3), 2, 1)
                            ctx.fillStyle = '#5f5140'; ctx.fillRect(px + 2 + q(s, 4), py + 4 + q(s >> 3, 2), 1, 1)
                            if (q(t, 2)) { ctx.fillStyle = '#ab9a7e'; ctx.fillRect(px + 4 + q(t, 2), py + 3 + q(t >> 5, 2), 1, 1) }
                        }
                        // fine grain (#5760, kept): hashed crack notch + bright flecks
                        // keep the tile from reading flat up close.
                        ctx.fillStyle = q(r, 2) ? '#8d5a2c' : '#68391a'
                        ctx.fillRect(px + 1 + q(r, 6), py + 2 + q(r >> 3, 5), 2, 2)
                        ctx.fillStyle = q(s, 2) ? '#68391a' : '#8d5a2c'
                        ctx.fillRect(px + 1 + q(s, 6), py + 1 + q(s >> 3, 6), 2, 1)
                        if (q(t, 2) === 0) {
                            ctx.fillStyle = '#54300f'
                            ctx.fillRect(px + 1 + q(t, 5), py + 2 + q(t >> 3, 4), 1, 2)
                        }
                        if (q(r ^ s, 3) === 0) {
                            ctx.fillStyle = '#9c6a34'
                            ctx.fillRect(px + q(s >> 2, TS), py + q(r >> 2, TS), 1, 1)
                        }
                        if (q(r ^ t, 5) === 0) {
                            ctx.fillStyle = '#a5713a'
                            ctx.fillRect(px + 1 + q(t >> 2, TS - 2), py + 1 + q(r >> 4, TS - 2), 1, 1)
                        }
                        if (y > 0 && gs.grid[(y - 1) * W + x] === 0) {
                            ctx.fillStyle = '#59b25d'; ctx.fillRect(px, py, TS, 2)
                            ctx.fillStyle = '#6fce72'
                            ctx.fillRect(px + 1, py, 1, 3); ctx.fillRect(px + 5, py, 1, 4); ctx.fillRect(px + 7, py, 1, 3)
                        }
                    } else {
                        // #5483 steel = unbreakable rock: the dark cool bedrock the
                        // dirt sits on (and the plug the bomb cannot open). It got
                        // the flat-fill + one-speck treatment while dirt earned the
                        // full material language (#4485/#5077), so the mass the
                        // whole level rests on read as paint. Same language now,
                        // in the cool grays: row-keyed strata bands, depth
                        // darkening from the surfY scan (light dies in rock), 2px
                        // dark rims on exposed sides/bottom so a bedrock cliff
                        // face reads against sky or water, and three flecks per
                        // tile from two independent hashes — column, row, size and
                        // shade all vary. Pure function of (x, y, grid): replays
                        // and lite captures paint identically.
                        // #7710 gap 2: the band under the soil line read as poured
                        // concrete — one pale poured lip, uniform aggregate
                        // speckle, a single flat mass. It is geology now, in the
                        // language the soil earned: run-length strata bands with
                        // seam heads (STEEL_BANDS), a weathered contact where the
                        // soil sits (compacted-earth tint over the top two rows),
                        // a BROKEN head under open sky instead of the poured lip
                        // (1px highlight only where the hash keeps it, fracture
                        // notches in the gaps), sparse angular chips and pits
                        // instead of uniform speckle, and a wet dark seam where
                        // the water covers the rock. Same cool grays, same
                        // purity: pure function of (x, y, grid): replays and lite
                        // captures paint identically.
                        const q = (v, n) => ((v % n) + n) % n
                        const r = x * 5407 + y * 9227
                        const s = x * 11719 + y * 7393
                        const t = x * 3343 + y * 6113
                        ctx.fillStyle = '#5d6b78'; ctx.fillRect(px, py, TS, TS)
                        const band = STEEL_BANDS[y]
                        if (band) {
                            ctx.fillStyle = band.tint; ctx.fillRect(px, py, TS, TS)
                            if (band.head) {
                                ctx.fillStyle = band.seam; ctx.fillRect(px, py, TS, 1)
                                // #8660 art pass: a lit lip under the dark seam on
                                // part of the span — the weathered bed of a strata
                                // layer, so the layers read as rock at 1x instead of
                                // poured bands. Hash-placed, pure like the rest.
                                if (q(r >> 1, 3) !== 0) { ctx.fillStyle = '#7e8b95'; ctx.fillRect(px + q(s, 3), py + 1, 3 + q(r >> 3, 3), 1) }
                            }
                            if (band.gravel) {
                                ctx.fillStyle = '#6a7983'; ctx.fillRect(px + 1 + q(r, 5), py + 2 + q(r >> 4, 3), 2, 1)
                                ctx.fillStyle = '#454f59'; ctx.fillRect(px + 2 + q(s, 4), py + 4 + q(s >> 3, 2), 1, 1)
                            }
                        }
                        const dep = y - surfY[x]
                        if (dep > 1) {
                            ctx.fillStyle = `rgba(8,14,22,${Math.min(0.3, (dep - 1) * 0.04).toFixed(2)})`
                            ctx.fillRect(px, py, TS, TS)
                        }
                        // #7710 weathered contact: bedrock under the soil takes a
                        // pressed-earth tint that fades with depth — the soil sits
                        // ON the rock and the two meet as a contact, not a curb.
                        const above1 = y > 0 ? gs.grid[(y - 1) * W + x] : 0
                        const above2 = y > 1 ? gs.grid[(y - 2) * W + x] : 0
                        if (above1 === DIRT) { ctx.fillStyle = 'rgba(96,66,34,0.34)'; ctx.fillRect(px, py, TS, TS) }
                        else if (above2 === DIRT) { ctx.fillStyle = 'rgba(96,66,34,0.16)'; ctx.fillRect(px, py, TS, TS) }
                        const airAt = (gx, gy) => gx >= 0 && gx < W && gy >= 0 && gy < H && gs.grid[gy * W + gx] === 0
                        if (airAt(x - 1, y)) { ctx.fillStyle = '#3a444e'; ctx.fillRect(px, py, 2, TS) }
                        if (airAt(x + 1, y)) { ctx.fillStyle = '#3a444e'; ctx.fillRect(px + TS - 2, py, 2, TS) }
                        if (airAt(x, y + 1)) { ctx.fillStyle = '#333d46'; ctx.fillRect(px, py + TS - 2, TS, 2) }
                        // #7710 heads: interior steel stays bare; open sky gets the
                        // broken head; water a wet seam; placed wood a quiet lip.
                        if (above1 !== STEEL) {
                            if (above1 === 0) {
                                if (q(r, 5) !== 0) { ctx.fillStyle = '#6a7983'; ctx.fillRect(px, py, TS, 1) }
                                if (q(s, 4) === 0) { ctx.fillStyle = '#3a444e'; ctx.fillRect(px + q(t, 3), py + 1, 2, 1) }
                            } else if (above1 === WATER) {
                                // #8660 art pass: the wet seam is two rows deep with
                                // a dark streak bleeding into the rock — submerged
                                // bedrock reads wet at 1x instead of one flat line.
                                ctx.fillStyle = '#2b3640'; ctx.fillRect(px, py, TS, 2)
                                if (q(r, 4) === 0) { ctx.fillStyle = '#333d46'; ctx.fillRect(px + 1 + q(s >> 3, 4), py + 2, 1, 2 + q(t >> 4, 3)) }
                            } else if (above1 === PLANK) {
                                ctx.fillStyle = '#6a7983'; ctx.fillRect(px, py, TS, 1)
                            }
                        }
                        // #7710 chips, pits and fractures: the aggregate speckle is
                        // gone — sparse angular chips (lit top, shadowed foot), 1px
                        // pits, one bright mineral fleck, and an occasional dark
                        // fracture seam running down the mass.
                        if (q(r ^ s, 7) < 2) {
                            const cw = 4 + q(r >> 5, 2)
                            const cx = px + 1 + q(s >> 2, TS - cw - 1), cy = py + 2 + q(r >> 3, TS - 5)
                            ctx.fillStyle = '#6a7983'; ctx.fillRect(cx, cy, cw, 1)
                            ctx.fillStyle = '#454f59'; ctx.fillRect(cx, cy + 1, cw, 1)
                        }
                        // #8660 art pass: one wider facet plate every few tiles —
                        // at play distance the 3px chips vanished and the mass
                        // flattened; a 5-6px lit-top/shadow-foot plate survives 1x.
                        if (q(t ^ r, 5) === 0) {
                            const pw = 5 + q(r >> 6, 2)
                            const plx = px + q(s >> 5, TS - pw), ply = py + 1 + q(t >> 5, TS - 4)
                            ctx.fillStyle = '#667482'; ctx.fillRect(plx, ply, pw, 2)
                            ctx.fillStyle = '#454f59'; ctx.fillRect(plx, ply + 2, pw, 1)
                        }
                        if (q(t, 6) === 0) { ctx.fillStyle = '#333d46'; ctx.fillRect(px + 1 + q(t >> 3, TS - 2), py + 2 + q(r >> 4, TS - 4), 1, 1) }
                        if (q(r ^ t, 9) === 0) { ctx.fillStyle = '#8b98a2'; ctx.fillRect(px + q(s >> 3, TS), py + q(t >> 2, TS), 1, 1) }
                        if (q(t, 11) === 0) {
                            // #8660 art pass: the fracture walks down the mass in
                            // steps, so at 1x it reads as a crack line through the
                            // rock instead of one lone dash. Clamped to the tile.
                            ctx.fillStyle = '#3a444e'
                            let fx = px + 1 + q(r >> 4, TS - 2)
                            const segs = 3 + q(t >> 5, 2)
                            for (let i = 0; i < segs; i++) {
                                ctx.fillRect(fx, py + i, 1, 1)
                                if (q((t >> i) & 7, 4) === 0) fx += q(s >> i, 2) ? 1 : -1
                                if (fx < px) fx = px
                                if (fx > px + TS - 1) fx = px + TS - 1
                            }
                        }
                    }
                }
            }

            // #3879 WIND VENTS: a riveted steel grate on its mount cell and a
            // two-row airstream of dashes drifting downwind, thinning with the
            // reach. Animation rides the WORLD clock (gs.tick), so replays and
            // lite-mode capture are reproducible; matches the exit glow's
            // single-hue-plus-hot-rim language (docs/ART.md, RETRO bar).
            for (const v of (meta.vents || [])) {
                const d = v.dir || 1
                const vx = v.x * TS, vy = v.y * TS
                ctx.fillStyle = '#454f59'; ctx.fillRect(vx, vy, TS, TS)
                ctx.fillStyle = '#8b98a2'
                ctx.fillRect(vx, vy, TS, 2)                                       // top lip
                ctx.fillRect(d > 0 ? vx : vx + TS - 2, vy, 2, TS)               // mount cheek
                ctx.fillStyle = '#222b33'
                for (let s = 0; s < 3; s++) ctx.fillRect(d > 0 ? vx + TS - 4 : vx + 2, vy + 3 + s * 5, 2, 3)   // mouth slats
                ctx.fillStyle = '#c8d2da'
                ctx.fillRect(d > 0 ? vx + 3 : vx + TS - 4, vy + 3, 1, 1)       // rivet glint
                const L0 = (v.reach + 1) * TS
                for (let j = 0; j < 6; j++) {
                    const s = (gs.tick * 2 + j * (L0 / 6)) % L0                 // downwind travel
                    const a = (0.5 - 0.35 * (s / L0)).toFixed(2)
                    ctx.fillStyle = `rgba(154,220,232,${a})`
                    const pxs = d > 0 ? Math.round(vx + s) : Math.round(vx + TS - s - 4)
                    ctx.fillRect(pxs, vy - TS + 4 + (j % 2) * 3, 4, 1)         // upper row dashes
                    ctx.fillRect(pxs - d * 5, vy + 9 + (j % 2) * 3, 3, 1)      // lower row, staggered
                }
            }

            // #3879 TRAMPOLINES: trench-floor mats in the vent's hardware
            // language — steel frame legs, twin zigzag springs, and one
            // saturated red deck whose centre sags under its own span. A mat
            // still ringing from a launch dips a pixel deeper (padPing rides
            // the WORLD clock, so FF and replay animate it with the sim).
            // Drawn with the scenery pass, before bodies: a lemming thrown
            // from a mat passes in FRONT of its springs.
            for (const p of (meta.trampolines || [])) {
                const ppx = p.x * TS, ppy = p.y * TS
                const dip = (padPing[p.x + ',' + p.y] || 0) > 0 ? 1 : 0
                ctx.fillStyle = '#3a444d'                                       // frame legs
                ctx.fillRect(ppx + 1, ppy + 2, 2, TS - 2); ctx.fillRect(ppx + TS - 3, ppy + 2, 2, TS - 2)
                ctx.fillStyle = '#8b98a2'                                       // twin springs
                ctx.fillRect(ppx + 4, ppy + 5, 3, 1); ctx.fillRect(ppx + 6, ppy + 7, 3, 1)
                ctx.fillRect(ppx + TS - 7, ppy + 5, 3, 1); ctx.fillRect(ppx + TS - 4, ppy + 7, 3, 1)
                ctx.fillStyle = '#8f1f28'                                       // deck under-lip
                ctx.fillRect(ppx, ppy + 3 + dip, TS, 2)
                ctx.fillStyle = '#c8323c'                                       // the red deck
                ctx.fillRect(ppx, ppy + 1 + dip, TS, 2)
                ctx.fillStyle = '#e85a64'
                ctx.fillRect(ppx + 2, ppy + 1 + dip, TS - 4, 1)               // hot centre line
            }

            // #3879 TELEPORT MAWS: recessed floor plates with a diamond core,
            // the trench's cool counter-voice to the mats' red — violet at one
            // mouth, cyan at its partner. The core pulses an eight-phase blink
            // on the WORLD clock (replays animate it identically), the mouths
            // alternating so the pair reads linked at a glance, and a mouth
            // that just fired flares its whole plate (tpPing). Drawn with the
            // scenery pass, before bodies: a warped body steps OFF the plate.
            for (const t of (meta.teleports || [])) {
                const tpx = t.x * TS, tpy = t.y * TS
                const ph = Math.floor(gs.tick / 4 + (t.x + t.y)) % 8          // alternating pulse
                const hot = ph % 4 < 2
                const flare = (tpPing[t.x + ',' + t.y] || 0) > 0
                ctx.fillStyle = '#10151f'                                       // socket recess
                ctx.fillRect(tpx + 1, tpy + 2, TS - 2, TS - 2)
                ctx.fillStyle = hot ? '#31406e' : '#232e4e'                    // plate body
                ctx.fillRect(tpx + 2, tpy + 3, TS - 4, TS - 4)
                const mc = tpx + Math.floor(TS / 2) - 1, my = tpy + Math.floor(TS / 2) - 1
                ctx.fillStyle = hot ? '#7a3fd0' : '#3a8fb0'                    // diamond, mid tone
                ctx.fillRect(mc - 1, my - 2, 3, 1); ctx.fillRect(mc - 2, my - 1, 5, 3); ctx.fillRect(mc - 1, my + 2, 3, 1)
                ctx.fillStyle = flare ? '#ffffff' : (hot ? '#b48cff' : '#5ad8e6')   // core pip / flare
                ctx.fillRect(mc, my, 1, 1)
                ctx.fillStyle = '#8b98a2'                                       // corner studs, hardware language
                ctx.fillRect(tpx + 2, tpy + 3, 1, 1); ctx.fillRect(tpx + TS - 3, tpy + 3, 1, 1)
                ctx.fillRect(tpx + 2, tpy + TS - 2, 1, 1); ctx.fillRect(tpx + TS - 3, tpy + TS - 2, 1, 1)
            }

            // spawn cave + exit door
            // #10714 art pass: the entrance got the treatment the exit door
            // already had (#6120) — the whole crowd streams through this hole
            // every second of the level, and it was the frame's last flat
            // fill. House hardware grammar: a steel frame sunk into the
            // terrain with lintel, cheeks and rivet glints; a dark earth mouth
            // with an ember breath on the WORLD clock (the entrance's warm
            // voice against the exit's cool green); two hatch shutters that
            // snap apart on the spawn cadence (dialEvery — world clock, so FF
            // and replays animate it with the sim). Art only.
            {
                const sx = Math.round(meta.spawn.x * TS)
                const bodyTop = meta.spawn.y * TS - TS         // body-row top, as the door's
                const pouring = gs.spawned < meta.spawnCount && gs.tick % dialEvery(gs) < 6
                const slide = pouring ? 3 : 0                  // shutters snap, pixel-snap
                const sw = Math.floor((TS + 6) / 2) - slide    // each shutter panel's width
                ctx.fillStyle = '#454f59'                      // frame block, sunk in terrain
                ctx.fillRect(sx - 5, bodyTop - 2, TS + 10, TS * 2 + 2)
                ctx.fillStyle = '#8b98a2'                      // lintel + cheeks
                ctx.fillRect(sx - 5, bodyTop - 2, TS + 10, 2)
                ctx.fillRect(sx - 5, bodyTop - 2, 2, TS * 2 + 2)
                ctx.fillRect(sx + TS + 3, bodyTop - 2, 2, TS * 2 + 2)
                ctx.fillStyle = '#c8d2da'                      // rivet glints
                ctx.fillRect(sx - 4, bodyTop - 1, 1, 1); ctx.fillRect(sx + TS + 3, bodyTop - 1, 1, 1)
                ctx.fillStyle = '#150c04'                      // the mouth: dark earth
                ctx.fillRect(sx - 3, bodyTop, TS + 6, TS * 2 - 1)
                const breath = pouring
                    ? ['#8a4a12', '#b06018', '#d88428', '#b06018'][Math.floor(gs.tick / 12) % 4]
                    : '#5a3210'
                ctx.fillStyle = breath                         // ember seam above the shutters
                ctx.fillRect(sx - 2, bodyTop, TS + 4, 1)
                ctx.fillStyle = '#39434d'                      // hatch shutters, parting
                ctx.fillRect(sx - 3, bodyTop + 1, sw, TS * 2 - 3)
                ctx.fillRect(sx + TS + 3 - sw, bodyTop + 1, sw, TS * 2 - 3)
                ctx.fillStyle = '#6b7883'                      // inner-edge highlights
                ctx.fillRect(sx + 3 - slide, bodyTop + 1, 1, TS * 2 - 3)
                ctx.fillRect(sx + TS + 3 - sw, bodyTop + 1, 1, TS * 2 - 3)
                ctx.fillStyle = pouring ? '#d88428' : '#5a3210' // hot threshold where they pour out
                ctx.fillRect(sx - 3, bodyTop + TS * 2 - 1, TS + 6, 1)
            }
            const ex = Math.round(meta.exit.x * TS), ey = Math.round(meta.exit.y * TS - TS)
            // #6120: the goal of the whole game read as a flat green pill.
            // Redrawn in the house hardware grammar (vents, trampolines,
            // teleports): a steel frame sunk into the terrain, a two-panel
            // door — lit porthole above, solid kick panel below — with a hot
            // threshold and rivet glints. The porthole breathes on the WORLD
            // clock (deterministic, replay-safe): single hue + hot rim,
            // docs/ART.md RETRO bar.
            ctx.fillStyle = '#454f59'
            ctx.fillRect(ex - 2, ey - 2, TS + 4, TS * 2 + 2)                // frame block
            ctx.fillStyle = '#8b98a2'
            ctx.fillRect(ex - 2, ey - 2, TS + 4, 2)                         // lintel
            ctx.fillRect(ex - 2, ey - 2, 2, TS * 2 + 2)                     // cheeks
            ctx.fillRect(ex + TS, ey - 2, 2, TS * 2 + 2)
            ctx.fillStyle = '#c8d2da'
            ctx.fillRect(ex - 1, ey - 1, 1, 1); ctx.fillRect(ex + TS, ey - 1, 1, 1)   // rivet glints
            ctx.fillStyle = '#0e2412'
            ctx.fillRect(ex, ey, TS, TS * 2 - 1)                            // jamb
            const breathe = ['#3fae46', '#59e05e', '#7dffa0', '#59e05e'][Math.floor(gs.tick / 12) % 4]
            ctx.fillStyle = breathe
            ctx.fillRect(ex + 1, ey + 1, TS - 2, 6)                         // porthole
            ctx.fillStyle = '#eafff0'
            ctx.fillRect(ex + 2, ey + 2, 2, 1)                              // porthole glint
            ctx.fillStyle = '#123018'
            ctx.fillRect(ex + 1, ey + 8, TS - 2, 5)                         // kick panel
            ctx.fillStyle = '#2a5c33'
            ctx.fillRect(ex + 1, ey + 8, TS - 2, 1)                         // kick panel edge
            ctx.fillStyle = '#7dffa0'
            ctx.fillRect(ex, ey + TS * 2 - 1, TS, 1)                        // hot threshold
            // #3949: goal beacon — a pixel chevron pumping above the door on the
            // world clock, so first-time eyes find the exit without a legend.
            // Deterministic (gs.tick), cosmetic, and every era's arcade marked
            // its goal with a blink.
            {
                const lit = Math.floor(gs.tick / 18) % 2 === 0
                const bx = ex + Math.round(TS / 2) - 3
                const by = ey - 9
                ctx.fillStyle = lit ? '#7dffa0' : '#2f7a3f'
                ctx.fillRect(bx + 2, by, 2, 1)         // tip
                ctx.fillRect(bx + 1, by + 1, 4, 1)
                ctx.fillRect(bx, by + 2, 6, 1)         // wings
                ctx.fillRect(bx + 2, by + 3, 2, 2)     // stem
            }

            // lemmings
            for (const L of gs.lemmings) {
                if (!L.live && L.state !== 'dead') continue
                const px = Math.round(L.x * TS - 3), py = Math.round(L.y * TS - (L.state === 'dead' ? 3 : 8))
                if (L.state === 'dead') {
                    // #3828: drowned lemmings sink — no grey corpse left sitting
                    // on the pond; the splash ring already marked where.
                    const gx = Math.min(W - 1, Math.max(0, Math.floor(L.x)))
                    const gy = Math.min(H - 1, Math.max(0, Math.floor(L.y)))
                    if (gs.grid[gy * W + gx] === WATER) continue
                    ctx.fillStyle = '#8d97a3'; ctx.fillRect(px - 1, py + 5, 8, 3)
                    continue
                }
                if (L.state === 'bomb' && Math.floor(gs.tick / 6) % 2 === 0) {
                    ctx.fillStyle = '#e23b3b'; ctx.fillRect(px - 1, py - 1, 8, 9)
                    ctx.fillStyle = Math.floor(gs.tick / 3) % 2 ? '#ffd83d' : '#ff8c42'   // #3879 fuse spark spits
                    ctx.fillRect(px + 3, py - 2, 1, 1)
                }
                // #3879 LOOK (recoloured #9517 — white fur-creatures): a hair cap
                // (fringe, a side strand at the back, a flick that flutters
                // mid-stride) and a four-frame walk: the body bobs a pixel off
                // the ground while a foot swings. Landing squash flattens the
                // whole figure for a beat (knees, then relax) on the WORLD clock.
                const walking = L.state === 'walk'
                const ph = Math.floor(gs.tick / 6 + L.id) % 4
                const flat = (squash[L.id] || 0) > 0
                const bob = walking && !flat && (ph === 1 || ph === 3) ? -1 : 0
                const d = L.dir > 0 ? 1 : -1
                const hy = py + bob + (flat ? 2 : 0)
                ctx.fillStyle = LEM_COLORS.head; ctx.fillRect(px + 1, hy, 5, 3)
                ctx.fillStyle = LEM_COLORS.hair
                ctx.fillRect(px + 1, hy, 5, 1)                                             // fringe
                ctx.fillRect(d > 0 ? px + 1 : px + 5, hy + 1, 1, 1)                      // strand at the back
                ctx.fillRect(d > 0 ? px : px + 6, hy + 1 + (walking ? ph % 2 : 1), 1, 1)  // flick, flutters on the stride
                ctx.fillStyle = '#1b2a3a'                     // two eyes, offset toward the facing
                const eo = L.dir > 0 ? 1 : 0
                ctx.fillRect(px + 2 + eo, hy + 1, 1, 1); ctx.fillRect(px + 4 + eo, hy + 1, 1, 1)
                const crouch = L.state === 'dig' ? 1 : 0
                ctx.fillStyle = LEM_COLORS.body
                ctx.fillRect(px + 1, py + 3 + bob + (flat ? 1 : 0) + crouch, 5, flat ? 2 : 3 - crouch)
                // #12679 the waddle: arms swing opposite the feet on the stride
                // (lead arm lifts on ph1, trail arm drops on ph3, tucked on the
                // even frames), and a faller throws both arms out. Frame count
                // was never the gap — a walk with still arms reads as a sliding
                // dot at play scale; the original's crowd swings its arms.
                if (walking && !flat) {
                    // arms hug the body columns (px / px+6, adjacent to the
                    // px+1..px+5 torso) and swing VERTICALLY — shoulder row on
                    // the lift, hip row on the drop — or they read as floating
                    // pixels at play scale
                    const F = d > 0 ? px + 6 : px, B = d > 0 ? px : px + 6
                    const fRow = ph === 1 ? 3 : ph === 3 ? 5 : 4
                    const bRow = ph === 1 ? 5 : ph === 3 ? 3 : 4
                    ctx.fillRect(F, py + bob + fRow, 1, 2)
                    ctx.fillRect(B, py + bob + bRow, 1, 2)
                } else if (L.state === 'fall') {
                    ctx.fillStyle = LEM_COLORS.body
                    ctx.fillRect(px, py + 3, 1, 3); ctx.fillRect(px + 6, py + 3, 1, 3)
                }
                ctx.fillStyle = LEM_COLORS.pants
                if (flat) {
                    ctx.fillRect(px, py + 6, 2, 1); ctx.fillRect(px + 5, py + 6, 2, 1)  // knees splayed on touchdown
                } else if (walking) {
                    const lead = d > 0 ? px + 4 : px + 1          // leading/trailing foot columns
                    const trail = d > 0 ? px + 1 : px + 4
                    if (ph === 1) { ctx.fillRect(lead + d, py + 6, 2, 1); ctx.fillRect(trail - d, py + 6, 2, 2) }    // stride: feet reach out past the body
                    else if (ph === 3) { ctx.fillRect(lead - d, py + 6, 2, 2); ctx.fillRect(trail + d, py + 6, 2, 1) }   // recovery: feet pull in under it
                    else { ctx.fillRect(px + 1, py + 6, 2, 2); ctx.fillRect(px + 4, py + 6, 2, 2) }
                } else if (L.state === 'fall') {
                    ctx.fillRect(px, py + 6, 1, 2); ctx.fillRect(px + 6, py + 6, 1, 2)  // legs dangle loose
                } else if (L.state === 'dig') {
                    ctx.fillRect(px + 1, py + 6, 2, 1); ctx.fillRect(px + 4, py + 6, 2, 1)  // braced short legs
                } else {
                    ctx.fillRect(px + 1, py + 6, 2, 2); ctx.fillRect(px + 4, py + 6, 2, 1)
                }
                if (L.state === 'block') { ctx.fillStyle = LEM_COLORS.body; ctx.fillRect(px - 3, py + 3, 3, 1); ctx.fillRect(px + 6, py + 3, 3, 1) }
                if (L.state === 'climb') {
                    ctx.fillStyle = LEM_COLORS.head
                    ctx.fillRect(px + (d > 0 ? 5 : -1), py - 2, 2, 3)                                        // leading arm up
                    ctx.fillRect(px + (d > 0 ? -1 : 5), py + (Math.floor(gs.tick / 5 + L.id) % 2 ? 1 : 2), 2, 2)   // other arm pumps
                }
                if (L.state === 'dig') {
                    // #3879 the dig pose: crouched body, shovel pumping into the
                    // chewed row and back — a bite every four ticks.
                    ctx.fillStyle = LAYOUT.badge.digger
                    ctx.fillRect(px + (d > 0 ? 6 : -3), py + 4 + (Math.floor(gs.tick / 4 + L.id) % 2), 3, 2)
                } else if (L.digger && L.state !== 'bomb') { ctx.fillStyle = LAYOUT.badge.digger; ctx.fillRect(px + (d > 0 ? 6 : -3), py + 3, 3, 2) }
                // #422 item 4: a life-badge on flagged lemmings, so a climber is
                // still recognisable after it crests and goes back to walking.
                // #470: two pixels thick — at 1 px the gold hairline vanished
                // into the hair row and a clump looked like nobody had a skill.
                // #3863 BUILDER: the original carries its planks overhead —
                // a board across the shoulders, tilting with direction, so the
                // wood-hauler in the crowd is recognisable before a single plank
                // is laid. (The plank itself is the game's, drawn by the painter.)
                if (L.builder && L.state !== 'bomb') {
                    const tilt = Math.floor(gs.tick / 10 + L.id) % 2
                    ctx.fillStyle = '#c89050'
                    ctx.fillRect(px - 4, py - 4 + tilt, 14, 2)
                    ctx.fillStyle = '#7c4a18'
                    ctx.fillRect(px - 4, py - 2 + tilt, 1, 1); ctx.fillRect(px + 9, py - 2 + tilt, 1, 1)
                }
                if (L.climber && L.state !== 'bomb') { ctx.fillStyle = LAYOUT.badge.climber; ctx.fillRect(px, py - 2, 7, 2) }
                // #3827 FLOATER: the original rides its parachute even while
                // walking — you always know who carries one. Striped canopy,
                // 2-frame sway, shroud lines to the shoulders.
                if (L.floater && L.state !== 'bomb') {
                    // #3879: the canopy rocks on a three-step drift (−1,0,+1)
                    // instead of a hard two-frame jitter, and dips with a landing
                    // squash before springing back.
                    const cy = py - 8 + (flat ? 2 : 0)
                    const sway = [0, 1, 0, -1][Math.floor(gs.tick / 5 + L.id) % 4]
                    ctx.fillStyle = '#efe9d8'
                    ctx.fillRect(px - 3 + sway, cy, 12, 2)
                    ctx.fillStyle = '#d83a3a'
                    ctx.fillRect(px - 1 + sway, cy, 2, 2)
                    ctx.fillRect(px + 3 + sway, cy, 2, 2)
                    ctx.fillStyle = 'rgba(239,233,216,0.7)'
                    ctx.fillRect(px - 2 + sway, cy + 2, 1, 3)
                    ctx.fillRect(px + 7 + sway, cy + 2, 1, 3)
                }
            }

            // #470: the grant flash — the lemming that JUST received a skill
            // gets a bright expanding ring, so "count dropped" always shows
            // WHO it dropped for, even inside a spawn clump.
            for (const L of gs.lemmings) {
                if (!L.live || L.flashT <= 0) continue
                const f = L.flashT / CFG.flash
                const rx = Math.round(L.x * TS), ry = Math.round((L.y - 0.5) * TS)
                pixelRing(ctx, rx, ry, 8 + (1 - f) * 7, `rgba(255,216,61,${(0.25 + 0.75 * f).toFixed(2)})`, 2)
            }

            // #3828 drown splashes: an expanding cyan ring with foam flecks,
            // so "who the pond took" reads at a glance even in a busy crowd.
            for (const s of splashes) {
                const f = 1 - s.t / 30
                const rx = Math.round(s.x * TS), ry = Math.round((s.y - 0.5) * TS)
                pixelRing(ctx, rx, ry, 3 + (1 - f) * 10, `rgba(138,217,242,${(0.85 * f).toFixed(2)})`, 2)
                ctx.fillStyle = `rgba(240,250,255,${(0.9 * f).toFixed(2)})`
                ctx.fillRect(rx - 4, ry - 1, 2, 2); ctx.fillRect(rx + 3, ry - 2, 2, 2); ctx.fillRect(rx - 1, ry - 4, 2, 2)
            }

            // #3844 OH NO! sprites — the wail made visible. Pops at the death
            // spot (event coords), rises a few pixels and fades on the WORLD
            // clock, so FF animates it with the sim exactly like the splashes.
            for (const c of cries) {
                const k = c.t / OHNO_LIFE
                const rise = Math.round(6 * k)
                const a = k < 0.7 ? 1 : (1 - k) / 0.3
                const bx = Math.max(1, Math.min(CW - OHNO_W - 1, Math.round(c.x * TS) - (OHNO_W >> 1)))
                const by = Math.max(1, Math.round(c.y * TS) - 15 - rise)
                ctx.globalAlpha = Math.max(0, Math.min(1, a))
                for (let pass = 0; pass < 2; pass++) {            // outline, then face
                    ctx.fillStyle = pass === 0 ? '#141019' : '#fff6de'
                    for (const gl of OHNO_WORD) {
                        const rows = OHNO_GLYPHS[gl.ch]
                        for (let r = 0; r < 7; r++) {
                            for (let q = 0; q < 5; q++) {
                                if (rows[r][q] !== '#') continue
                                if (pass === 1) ctx.fillRect(bx + gl.x + q, by + r, 1, 1)
                                else {
                                    ctx.fillRect(bx + gl.x + q - 1, by + r, 1, 1)
                                    ctx.fillRect(bx + gl.x + q + 1, by + r, 1, 1)
                                    ctx.fillRect(bx + gl.x + q, by + r - 1, 1, 1)
                                    ctx.fillRect(bx + gl.x + q, by + r + 1, 1, 1)
                                }
                            }
                        }
                    }
                }
                ctx.globalAlpha = 1
            }

            // #3879 splinters & nail-dust: two-tone tan chips arcing out of
            // wood the blast cleared, pale flecks where a plank lands.
            for (const c of chips) {
                const a = 1 - c.t / c.life
                ctx.globalAlpha = Math.max(0, Math.min(1, a))
                ctx.fillStyle = c.dark ? '#7c4a18' : '#c89050'
                ctx.fillRect(Math.round(c.x * TS), Math.round(c.y * TS), c.big ? 2 : 1, c.big ? 2 : 1)
            }
            ctx.globalAlpha = 1

            // #3879 warp dust: violet at the taken mouth, cyan at the arrival —
            // the pair's hue carried into the burst, fading on the world clock.
            for (const p of sparks) {
                const a = 1 - p.t / p.life
                ctx.globalAlpha = Math.max(0, Math.min(1, a))
                ctx.fillStyle = p.hot ? '#b48cff' : '#5ad8e6'
                ctx.fillRect(Math.round(p.x * TS), Math.round(p.y * TS), 1, 1)
            }
            ctx.globalAlpha = 1

            // cursor (play) or autopilot ghost (attract): in attract the box
            // sits on the live body the solver script is about to command
            const playing = screenRef.current === 'play'
            const pc = nextPlan()
            const ghost = pc && gs.lemmings.find(l => l.id === pc.id && l.live)
            const cx = playing ? cursor.x : (ghost ? ghost.x : cursor.x)
            const cy = playing ? cursor.y : (ghost ? ghost.y - 1 : cursor.y)
            const skill = playing ? selected : (pc?.skill || 'climb')
            ctx.strokeStyle = playing ? '#ffd83d' : 'rgba(255,216,61,0.45)'
            ctx.lineWidth = 1
            ctx.setLineDash([3, 2])
            ctx.strokeRect(Math.round(cx * TS - 9.5), Math.round(cy * TS - 13.5), 19, 21)
            ctx.setLineDash([])
            ctx.fillStyle = playing ? '#ffd83d' : 'rgba(255,216,61,0.6)'
            ctx.font = '7px monospace'
            ctx.fillText(SKILL_NAME[skill][0], Math.round(cx * TS - 2), Math.round(cy * TS + 12))

            // #422 item 4: the hover ring — WHICH lemming Space/tap would pick
            // right now. Same pick function applySkill uses, so the ring never
            // lies about the target.
            if (playing && !gest.aim) {
                const hov = nearestLemming(gs, cursor.x, cursor.y)
                if (hov) {
                    pixelRing(ctx, Math.round(hov.x * TS), Math.round((hov.y - 0.5) * TS), 8, 'rgba(255,216,61,0.75)', 1)
                }
            }

            // #432: press, preview, release — the ring on the lemming that WILL
            // get the skill. Drawn last (above everything the finger covers) and
            // sized to read around a thumb that is still on the target.
            if (playing && gest.aim) {
                const L = gs.lemmings[gest.aim.id]
                if (L && L.live) {
                    const rx = Math.round(L.x * TS)
                    const ry = Math.round((L.y - 0.5) * TS)
                    pixelRing(ctx, rx, ry, 11 + Math.sin(gs.tick / 4) * 1.5, '#ffd83d', 2, [4, 3])
                    ctx.fillStyle = '#ffd83d'
                    ctx.font = 'bold 8px monospace'
                    ctx.fillText(SKILL_NAME[selected][0], rx - 2, ry + 3)
                }
            }
            ctx.restore()   // #5386: untranslate before the fit blit publishes the frame
        }

        const hud = hudRef.current
        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 90) return
            lastHud = now
            if (hud.time) hud.time.style.width = `${Math.max(0, 100 * (1 - gs.t / meta.time))}%`
            if (hud.out) hud.out.textContent = `${gs.exited}/${meta.need}`
            if (hud.score) hud.score.textContent = String(gs.score).padStart(5, '0')
            if (hud.left) hud.left.textContent = `${LAYOUT.hud.pre}${gs.spawned - gs.exited - gs.dead}${LAYOUT.hud.mid}${gs.dead}`
            for (const s of SKILLS) {
                const el = hud['sk_' + s]
                if (el) {
                    el.textContent = String(gs.skills[s])
                    el.style.opacity = gs.skills[s] > 0 ? '1' : '0.25'
                }
                const btn = document.querySelector(`[data-lem-skill="${s}"]`)
                if (btn) btn.style.borderColor = selected === s && screenRef.current === 'play' ? '#fcd34d' : ''
            }
            if (hud.lvl) hud.lvl.textContent = `${levelIdx + 1}. ${meta.name}`
            // #3992: the SPEED DIAL — needle sweeps the face with the needle
            // position, the readout names the live release cadence.
            if (hud.dial) hud.dial.setAttribute('transform', `rotate(${(gs.dial - CFG.dialDef) * 18} ${DIAL_PIVOT.x} ${DIAL_PIVOT.y})`)
            if (hud.dialNum) hud.dialNum.textContent = String(gs.dial)
            if (hud.dialRate) hud.dialRate.textContent = `${(60 / dialEvery(gs)).toFixed(1)}/sec`
        }

        // ---------- input ----------
        const startPlay = () => {
            // #1473: honor ?seed=N so a filed report's seed reopens the level it was
            // filed from (this game has zero runtime randomness — levels are fixed
            // data — so seed == starting level index, matching reset(seed)'s semantics).
            const pin = seedFromQuery()
            loadLevel(pin != null ? pin : 0, true)
            setMode('play')
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }
        const retryLevel = () => {                    // #3949: replay the ledge that just beat you
            loadLevel(levelIdx, true)                 // (the arcade question: continue? — #9424 answers it: NEXT LEDGE)
            setMode('play')
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }
        const nextLevel = () => {                     // #9424 the 1991 rule: a cleared ledge ADVANCES
            loadLevel((levelIdx + 1) % LEVELS.length, true)
            setMode('play')
            audioController.playSweep(392, 784, 0.2, 'square', 0.07)   // a step up from the retry sweep
        }
        const selectSkill = (s) => {
            if (screenRef.current !== 'play' || pausedRef.current) return
            selected = s
            audioController.playTone(520 + SKILLS.indexOf(selected) * 90, 0.05, 'square', 0.05)
        }
        // #3992 SPEED DIAL: turn the release gauge (keys [ / ], panel −/+ taps).
        // The detent click rides the needle — a short square blip whose pitch
        // climbs with the release rate, quiet enough to sit under the swarm.
        const turnDial = (delta) => {
            if (screenRef.current !== 'play' || pausedRef.current || !gs || gs.end) return
            if (setDial(gs, gs.dial + delta)) {
                audioController.playTone(420 + gs.dial * 45, 0.04, 'square', 0.045)
            }
        }
        // #4001 NUKE ALL: the original's red panic button — key N or the panel
        // face. No confirmation (the original never asked); the arm is a low
        // alarm rising as the fuses light, and the carpet-blast narrates itself
        // with the existing blast voices.
        const fireNuke = () => {
            if (screenRef.current !== 'play' || pausedRef.current || !gs || gs.end) return false
            if (!nukeAll(gs)) { audioController.playTone(140, 0.06, 'sawtooth', 0.05); return false }
            audioController.playSweep(110, 440, 0.3, 'square', 0.06)
            audioController.playNoise(0.22, 0.012)
            return true
        }
        const togglePause = () => {
            if (screenRef.current !== 'play') return
            pausedRef.current = !pausedRef.current
            if (pausedRef.current) { ffHeld = false; ffId = null; abortGesture() }  // the panel unmounts while paused
            setPaused(pausedRef.current)
        }
        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') {
                togglePause()
                return
            }
            // #3879: M mutes/unmutes on every screen — it works while paused,
            // which is exactly when the player reaches for it.
            if (code === 'KeyM') { toggleMuted(); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                // #3949: R retries the ledge that just beat you; any other key
                // still returns to the title (the arcade attract contract).
                // #9424: on a cleared board that is not the last, ENTER takes
                // the 1991 rule instead — the next ledge opens.
                if (performance.now() - overAtRef.current > 900) {
                    if (code === 'KeyR') retryLevel()
                    else if ((code === 'Enter' || code === 'NumpadEnter') && gs && gs.win && levelIdx < LEVELS.length - 1) nextLevel()
                    else setMode('attract')
                }
                return
            }
            if (pausedRef.current) return
            // #1637 WATCH: Y seats the solver at any live board it can still win;
            // if the oracle sees no path from here it declines honestly (no blip).
            if (isWatchKey(e)) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else if (seatWatcher()) { watchingRef.current = true; setWatching(true); playWatchStart() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (SKILL_KEY[e.code]) { selectSkill(SKILL_KEY[e.code]); return }
            // #3992: [ and ] turn the SPEED DIAL (the original's release gauge).
            if (e.code === 'BracketLeft') { turnDial(-1); return }
            if (e.code === 'BracketRight') { turnDial(+1); return }
            // #4001: N pulls the original's panic button — every body a bomber.
            if (e.code === 'KeyN') { fireNuke(); return }
            if (e.code === 'Space' || e.code === 'KeyZ') { applySkill(cursor.x, cursor.y); return }
            keys.add(e.code)
        }
        const onUp = (e) => keys.delete(e.code)
        const onBlur = () => { keys.clear(); ffHeld = false; ffId = null; abortGesture() }
        // #432: the panel's taps, delegated into THIS closure — the panel is
        // static JSX (a render can't call effect-local handlers or read the
        // effect-local `selected`), so the buttons carry data attributes and
        // one window-level handler does the work.
        const panelBtn = (e) => e.target.closest && e.target.closest('[data-lem-panel] button')
        const onPanelDown = (e) => {
            const b = panelBtn(e)
            if (!b) return
            e.preventDefault()
            if (b.dataset.lemSkill) selectSkill(b.dataset.lemSkill)
            else if (b.dataset.lemDial) turnDial(b.dataset.lemDial === 'down' ? -1 : +1)
            else if (b.dataset.lemNuke) fireNuke()
            else if (b.dataset.lemPause) togglePause()
            else if (b.dataset.lemFf) { ffHeld = true; ffId = e.pointerId }
        }
        const onPanelEnd = (e) => {
            // Release by pointer id, not by release target: the finger may lift
            // off the button after sliding away, and 3× must not stick.
            if (e.pointerId === ffId) { ffHeld = false; ffId = null }
        }
        // #432: the finger points at the DISPLAYED (fit) canvas — the one the
        // player sees — and writes THE one pad's pointer (normalized 0..1). The
        // shared gesture in the loop does the press / slide / release.
        const stagePoint = (e) => {
            const el = fit.display || canvas
            const r = el.getBoundingClientRect()
            if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return null
            return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
        }
        const onMove = (e) => {
            if (screenRef.current !== 'play' || pressId !== null) return
            const p = stagePoint(e)
            if (!p) return
            cursor.x = Math.max(0.5, Math.min(W - 0.5, p.x * W))
            cursor.y = Math.max(2, Math.min(H - 1, p.y * H))
        }
        const onStageDown = (e) => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                // #3949: RETRY on the card restarts the ledge; a tap off it
                // still goes to the title, after the same 900 ms settle.
                // #9424: NEXT LEDGE on a cleared board advances (the 1991 rule).
                if (performance.now() - overAtRef.current > 900) {
                    if (e.target.closest && e.target.closest('[data-lem-next]')) nextLevel()
                    else if (e.target.closest && e.target.closest('[data-lem-retry]')) retryLevel()
                    else setMode('attract')
                }
                return
            }
            if (sc !== 'play' || pausedRef.current) return
            // #9424 the panel owns its taps BEFORE the wheel turns: a thumb on
            // the FF hold, the dial, a skill chip or PAUSE is UI, not a takeover.
            // The old order killed the WATCH oracle on any pointerdown — hold FF
            // to speed the proven demo up and the watcher died with it, walking
            // all nine lemings to their graves (probe: dead 9 / exited 0 with
            // FF; the same board without it: exited 4 / dead 0). #1637's rule is
            // a thumb ON THE HILL, and the hill is the stage, not the chrome:
            // stage taps still take the wheel below.
            if (e.target.closest && e.target.closest('[data-lem-panel]')) return
            if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() } // #1637 a thumb on the hill takes the wheel
            const p = stagePoint(e)
            if (!p) return
            pressId = e.pointerId
            setPointer(p.x, p.y, true)
        }
        const onStageMove = (e) => {
            if (e.pointerId !== pressId) return
            const p = stagePoint(e)
            if (p) setPointer(p.x, p.y, true)
        }
        const endPress = (e) => {
            if (e.pointerId !== pressId) return
            pressId = null
            setPointer(0, 0, false)
        }
        // #3879: honour the persisted choice before the first note — setMuted
        // is safe with no AudioContext yet (it only sets the flag; init picks
        // the bus up muted). Read storage directly, not the render's state.
        try { if (localStorage.getItem('lemmings.muted') === '1') { mutedRef.current = true; audioController.setMuted(true) } } catch { /* private mode: start audible */ }

        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('blur', onBlur)
        window.addEventListener('pointerdown', onStageDown)
        window.addEventListener('pointerdown', onPanelDown)
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointermove', onStageMove)
        window.addEventListener('pointerup', endPress)
        window.addEventListener('pointercancel', endPress)
        window.addEventListener('pointerup', onPanelEnd)
        window.addEventListener('pointercancel', onPanelEnd)

        // #432/#1748: the rotate prompt is the shared RotateHint chrome (#1147) —
        // its card sits dead-center and the game's own duplicate banner stacked
        // right over its dismiss button, so the banner is gone.

        raf = requestAnimationFrame(frame)

        // ---------- DEV hook: read-only probe + solver hint ----------
        if (import.meta.env.DEV) {
            window.__lemTest = {
                probe: () => ({
                    screen: screenRef.current, t: gs.t, tick: gs.tick, level: levelIdx, name: meta.name,
                    cursor: { ...cursor }, selected,
                    aim: gest.aim ? { id: gest.aim.id, skill: selected } : null,
                    skills: { ...gs.skills },
                    spawned: gs.spawned, exited: gs.exited, dead: gs.dead, drowned: gs.drowned, need: meta.need, spawnCount: meta.spawnCount,
                    dial: gs.dial, dialEvery: dialEvery(gs),   // #3992 SPEED DIAL: needle + live cadence
                    nukes: gs.nukes,                            // #4001 times the panic button was pulled
                    armed: gs.lemmings.some((L) => L.live && L.nukeAt >= 0),   // #4001 a nuke fuse is burning
                    end: gs.end, win: gs.win, score: gs.score, hash: stateHash(gs),
                    cmds: runCmds.length, gcmds: gs.cmds.length, board: board(), // #1637 gcmds = solver-line assignments too
                    lemmings: gs.lemmings.map(L => ({ id: L.id, x: L.x, y: L.y, state: L.state, dir: L.dir, climber: L.climber, digger: L.digger, floater: L.floater, builder: L.builder, flash: L.flashT, live: L.live, nukeAt: L.nukeAt })),   // #4001: the lit fuse rides the body — QA must see it
                    planks: (() => { let n = 0; for (let i = 0; i < gs.grid.length; i++) if (gs.grid[i] === PLANK) n++; return n })(),   // #3863 wood on the board
                }),
                // The next move the PROVEN solver makes at this point in the
                // replay — as the live position of that live lemming. Read-only:
                // the driver still has to aim and press with real inputs.
                hint: () => {
                    const c = plan.find(cc => cc.tick >= gs.tick)
                    if (!c) return null
                    const L = gs.lemmings.find(l => l.id === c.id)
                    if (!L || !L.live) return null
                    return { x: L.x, y: L.y, skill: c.skill, id: L.id, inPlan: true }
                },
                start: startPlay,
                watching: () => watchingRef.current, // #1637 WATCH probes
                watchSfx: watchSfxLog,
                give: (skill, n = 1) => { gs.skills[skill] += n; return gs.skills[skill] },
                teleport: (id) => {
                    const L = gs.lemmings.find(l => l.id === id && l.live)
                    if (!L) return false
                    L.x = meta.exit.x; L.y = meta.exit.y - 1; L.vy = 0; L.state = 'fall'; L.fallDist = 0
                    return true
                },
                kill: (id) => {
                    const L = gs.lemmings.find(l => l.id === id && l.live)
                    if (!L) return false
                    L.live = false; L.state = 'dead'; gs.dead++
                    return true
                },
                // #3863: stamps wood on the board (renderer-proof hook, the same
                // DEV-cheat family as teleport/kill — the mechanics themselves are
                // pinned honestly in lemcheck's BUILDER section).
                stamp: (x, y) => {
                    if (x < 0 || x >= W || y < 0 || y >= H) return false
                    gs.grid[y * W + x] = PLANK
                    return true
                },
                cries: () => cries.map(c => ({ x: c.x, y: c.y, t: c.t })),   // #3844 OH NO! sprites live on screen
                // #3879: wood cells (for the slope-nose pixel probes) and the
                // live splinter buffer, same DEV-cheat family as stamp/kill.
                woods: () => { const out = []; for (let i = 0; i < W * H; i++) if (gs.grid[i] === PLANK) out.push([i % W, (i - (i % W)) / W]); return out },
                chipsN: () => chips.length,
                squashIds: () => Object.keys(squash).map(Number),
                // #3879: the harness hears the bed through the shared
                // verification hook (the __popTest.musicState precedent).
                musicState: () => audioController._musicState(),
                muteState: () => ({ game: mutedRef.current, global: audioController.muted }),
            }
            exposeGame({
                id: 'lemmings',
                method: 'pointer',
                reads: ['pointer'],
                buttons: [],
                reset: (seed) => {
                    loadLevel((seed >>> 0) % LEVELS.length, true)
                    keys.clear()
                    setMode('play')
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; return }
                    // #432 pointer: the scripted pad IS the finger — the same
                    // shared press-preview-release gesture the touch path runs,
                    // so a tap (down this tick, up the next) previews, then assigns.
                    stepGesture(pad.pointer)
                    const wm = woodMask()       // #3879 same before-the-step wood mask as doSim
                    handleEvents(step(gs, { x: cursor.x, y: cursor.y }).events, wm)
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.end,
                    seed: levelIdx, level: meta.name, exited: gs.exited, dead: gs.dead, spawned: gs.spawned,
                    dial: gs.dial,   // #3992 SPEED DIAL needle (harness-visible like every control)
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
            })

            // F1 surgery panel: live state + the question Jon asked the
            // hard way: "can this level STILL be won from exactly here?"
            // Clones the live game (terrain damage included) and asks the
            // real solver. Solver-no means "no path the oracle can see",
            // which for a human is already bad news worth showing.
            mountDbg({
                title: 'LEMMINGS',
                getState: () => {
                    if (!gs) return ['(no level mounted yet)']
                    const rows = [
                        `need ${gs.exited}/${meta.need}  dead ${gs.dead}  live ${gs.lemmings.filter(l => l.live).length}  spawn ${gs.spawned}/${meta.spawnCount}`,
                        `stock blk${gs.skills.block} bmb${gs.skills.bomb} clm${gs.skills.climb} dig${gs.skills.dig} flt${gs.skills.float} bld${gs.skills.build}  tick ${gs.tick}  end ${gs.end || '-'}  dial ${gs.dial}`,
                    ]
                    for (const L of gs.lemmings.filter(l => l.live).slice(0, 10)) {
                        rows.push(`#${L.id} ${L.state}${L.climber ? 'C' : ''}${L.digger ? 'D' : ''}${L.builder ? 'B' : ''} (${L.x.toFixed(1)},${L.y.toFixed(0)})`)
                    }
                    return rows
                },
                actions: [
                    { label: 'PROGNOSIS', run: () => {
                        if (!gs) return 'no level'
                        const g2 = makeGame(meta, gs.grid)
                        Object.assign(g2, {
                            tick: gs.tick, t: gs.t, exited: gs.exited, dead: gs.dead,
                            spawned: gs.spawned, skills: { ...gs.skills }, dial: gs.dial,
                        })
                        g2.lemmings = structuredClone(gs.lemmings)
                        const r = solve(g2)
                        return r.win ? `win path exists (${r.exited}/${meta.need})` : `NO PATH — can save only ${r.exited}/${meta.need}`
                    } },
                    { label: '+BLOCKER', run: () => { gs.skills.block++ } },
                    { label: '+BOMBER', run: () => { gs.skills.bomb++ } },
                    { label: '+CLIMBER', run: () => { gs.skills.climb++ } },
                    { label: '+DIGGER', run: () => { gs.skills.dig++ } },
                    { label: '+FLOATER', run: () => { gs.skills.float++ } },
                    { label: '+BUILDER CARGO', run: () => { gs.skills.build += 12 } },
                    { label: 'KILL A CLIMBER', run: () => {
                        const L = gs.lemmings.find(l => l.live && (l.climber || l.state === 'climb')) || gs.lemmings.find(l => l.live)
                        if (!L) return 'none live'
                        L.live = false; L.state = 'dead'; gs.dead++
                        return `#${L.id}`
                    } },
                    { label: 'TELEPORT #0 OUT', run: () => window.__lemTest.teleport(0) ? 'sent' : 'no live #0' },
                ],
            })
        }

        // #1473: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: !!gs.end, seed: levelIdx, level: meta.name }))

        return () => {
            unexposeFeedbackState()
            audioController.stopMusic() // #3879: the bed belongs to this title only
            audioController.setMuted(false) // …and so does its mute — leave no silence behind
            if (import.meta.env.DEV && window.__lemTest) delete window.__lemTest
            if (import.meta.env.DEV) { unmountDbg(); unexposeGame() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('pointerdown', onStageDown)
            window.removeEventListener('pointerdown', onPanelDown)
            window.removeEventListener('pointermove', onMove)
            window.removeEventListener('pointermove', onStageMove)
            window.removeEventListener('pointerup', endPress)
            window.removeEventListener('pointercancel', endPress)
            window.removeEventListener('pointerup', onPanelEnd)
            window.removeEventListener('pointercancel', onPanelEnd)
            fit.destroy()
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [setMode, toggleMuted])

    const handleResume = useCallback(() => {
        setPaused(false)
        pausedRef.current = false
    }, [])

    const play = screen === 'play'

    // Scout #12503: the tall dock (panel 80 / HUD 146 / reserve 178) is sized
    // for portrait and desktop. On a LANDSCAPE phone (~<=500px tall) it ate 46%
    // of the screen and the fit's integer backing scale then halved the board
    // to 192x108 CSS while both sides stood empty. Short viewports get the
    // compact dock (LAYOUT.dockShort): panel 64 / HUD 112 / reserve 144, so
    // the stage keeps >= 216px and the board holds full scale, 384x216 CSS.
    // The landscape pad is a bottom bar with its actzone on the RIGHT edge —
    // the centered board clears it horizontally, so nothing fights the dock.
    const [shortVp, setShortVp] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-height: 500px)').matches)
    useEffect(() => {
        const mq = window.matchMedia('(max-height: 500px)')
        const on = () => setShortVp(mq.matches)
        mq.addEventListener('change', on)
        window.addEventListener('orientationchange', on)
        return () => { mq.removeEventListener('change', on); window.removeEventListener('orientationchange', on) }
    }, [])
    // #12512 (scout round 3 gap, #12503): the panel's content measures 466px —
    // on a phone PORTRAIT the tail (SPEED DIAL, PAUSE, FF) runs off the right
    // edge behind an `overflow-x-auto` scroll, and the two buttons a lost run
    // needs most are invisible until the swipe is discovered. Below 480px the
    // panel wraps to two rows and the dock yields the second row's height
    // (LAYOUT.panelWrapExtra) so the HUD row and the stage clear it. Rotation
    // switches both ways live, same listener shape as shortVp.
    const [narrowVp, setNarrowVp] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 480px)').matches)
    useEffect(() => {
        const mq = window.matchMedia('(max-width: 480px)')
        const on = () => setNarrowVp(mq.matches)
        mq.addEventListener('change', on)
        window.addEventListener('orientationchange', on)
        return () => { mq.removeEventListener('change', on); window.removeEventListener('orientationchange', on) }
    }, [])
    const baseDock = shortVp ? LAYOUT.dockShort : { panelTop: 80, hudTop: 146, reserve: LAYOUT.panelReserve }
    // #12512: the wrapped panel's second row pushes the HUD row down (hudTop)
    // and the stage down (reserve). #12516: the portrait HUD row is itself two
    // rows tall, so the stage yields that too — hudTop stays put (the row
    // grows downward from the same y), reserve grows by LAYOUT.hudNarrowExtra.
    const dock = narrowVp
        ? { ...baseDock, hudTop: baseDock.hudTop + LAYOUT.panelWrapExtra, reserve: baseDock.reserve + LAYOUT.panelWrapExtra + LAYOUT.hudNarrowExtra }
        : baseDock

    // #3947 — dock the WATCH pill just above the pad. The static `bottom: 12rem` literal stays
    // in the source as the law-pinned fallback (watchphonecheck) and as the pre-measure resting
    // position; the pad's real top edge is measured (ResizeObserver + viewport resize keep it
    // honest across rotation / URL-bar collapse) and the pill is dropped onto it via
    // margin-bottom. CSS: an abs-pos element with `bottom: B` and `margin-bottom: M` renders its
    // border box at B + M above the containing block's bottom edge (the margin shifts the border box
    // DOWN by −M), so M = (container.bottom − pad.top + 8px gap) − 192 − sab.
    useLayoutEffect(() => {
        if (!play) { setPillLift(0); return undefined }
        const measure = () => {
            const pad = document.querySelector('[data-vc]')
            const pill = document.querySelector('[data-watch-toggle]')
            if (!pad || !pill) { setPillLift(0); return }
            const container = pill.parentElement.getBoundingClientRect()
            const padRect = pad.getBoundingClientRect()
            if (padRect.height <= 0) { setPillLift(0); return }
            const sab = Math.max(0, (container.bottom - padRect.bottom) - 8) // 0.5rem resting inset
            const M = Math.round((container.bottom - padRect.top + 8) - 192 - sab)
            setPillLift(M === 0 ? 0 : M)
        }
        measure()
        const pad = document.querySelector('[data-vc]')
        const ro = (typeof ResizeObserver !== 'undefined' && pad) ? new ResizeObserver(measure) : null
        if (ro) ro.observe(pad)
        window.addEventListener('resize', measure)
        window.addEventListener('orientationchange', measure)
        return () => {
            window.removeEventListener('resize', measure)
            window.removeEventListener('orientationchange', measure)
            if (ro) ro.disconnect()
        }
    }, [play])
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            {/* #422 item 3 / #3132: the skill panel is DOCKED, not floated — but
                at the TOP edge now: the bottom edge is the VirtualControls pad
                zone (SSX #894 law), so the stage reserves its height up top and
                the bar never fights the pad for the same pixels. */}
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center"
                style={{ top: play ? `calc(${dock.reserve}px + env(safe-area-inset-top))` : 0 }} />

            {/* #1637 WATCH — Y seats sim.js's solver; any input takes over.
                #3947: the pill docks just ABOVE the pad (measured lift, see the
                effect above), riding the safe-area insets like every other edge. */}
            {play && watching && <WatchToast className="absolute z-50" />}
            {play && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ bottom: 'calc(12rem + var(--sab, 0px))', marginBottom: pillLift, right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* #12516 (scout round 3 gap, #12503): one row crowded at 390px —
                    the level name (the row's only min-w-0 item) truncated to
                    `1. …` under max-w-[38vw] while the score jammed against the
                    counts. Below 480px the row splits into two: level + clock
                    bar above, counts + score below. The two wrappers are
                    display:contents off-narrow, so desktop/landscape keep the
                    exact single row; on narrow they are w-full flex rows and
                    the dock's reserve yields the second row (#12512's shape). */}
                <div className={`absolute left-3 right-3 flex items-center text-amber-50 font-mono text-xs overflow-hidden ${narrowVp ? 'flex-col gap-y-0.5' : 'flex-nowrap gap-2 sm:gap-3'}`}
                    style={{ top: `calc(${dock.hudTop}px + env(safe-area-inset-top))` }}>
                    <div className={narrowVp ? 'flex w-full items-center gap-2' : 'contents'}>
                        <span id="lem-lvl" ref={setHud('lvl')} className={`font-bold tracking-widest text-sm whitespace-nowrap overflow-hidden text-ellipsis min-w-0 ${narrowVp ? 'flex-1' : 'max-w-[38vw]'}`} />
                        <div className="w-16 sm:w-28 h-2.5 bg-black/50 rounded overflow-hidden border border-black/50 shrink-0">
                            <div ref={setHud('time')} className="h-full" style={{ background: 'linear-gradient(90deg,#ffd83d,#e23b3b)', width: '100%' }} />
                        </div>
                    </div>
                    <div className={narrowVp ? 'flex w-full items-center gap-2' : 'contents'}>
                        <span className="whitespace-nowrap shrink-0">OUT <span ref={setHud('out')} className="font-bold text-green-300" /></span>
                        <span className="opacity-80 whitespace-nowrap shrink-0" ref={setHud('left')} />
                        <span className="ml-auto text-xl font-bold" style={{ textShadow: '0 2px 5px #000' }}>
                            <span ref={setHud('score')}>00000</span>
                        </span>
                    </div>
                </div>
            </div>

            {screen === 'attract' && (
                <>
                    <div className="absolute inset-0 bg-black/40 pointer-events-none" />
                    {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
                    <div className="absolute z-[70] left-1/2 -translate-x-1/2 pointer-events-auto" style={{ bottom: '24%' }}>
                        <AttractWatchButton />
                    </div>

                    {/* #3999 — the SPEED DIAL is a real part of the game: a static
                        gauge home at 5 on the attract screen, so the intro tells
                        the player what is on offer before they ever start. Needle
                        is static at home, caption static; the live needle and
                        the live rate paint themselves in play. */}
                    <div className="absolute left-3 bottom-4 pointer-events-none select-none" aria-hidden="true">
                        <div className="text-[9px] font-mono tracking-[0.2em] text-amber-200/85 mb-0.5">SPEED DIAL · {CFG.dialDef}</div>
                        <svg width="64" height="38" viewBox="0 0 40 24" className="opacity-80">
                            <path d="M 6 18 A 14 14 0 0 1 34 18" fill="none" stroke="#fbbf24" strokeOpacity="0.45" strokeWidth="1.2" />
                            {DIAL_TICKS.map((t) => (
                                <g key={t.v}>
                                    <line x1={t.a1.x.toFixed(2)} y1={t.a1.y.toFixed(2)} x2={t.a2.x.toFixed(2)} y2={t.a2.y.toFixed(2)} stroke="#fde68a" strokeOpacity="0.8" strokeWidth="0.8" />
                                    <text x={t.lab.x.toFixed(2)} y={(t.lab.y + 1).toFixed(2)} fontSize="3.4" fill="#fde68a" textAnchor="middle" fontFamily="monospace">{t.v}</text>
                                </g>
                            ))}
                            <g transform={`rotate(0 ${DIAL_PIVOT.x} ${DIAL_PIVOT.y})`}>
                                <line x1={DIAL_PIVOT.x} y1={DIAL_PIVOT.y} x2={DIAL_PIVOT.x} y2={DIAL_PIVOT.y - 13} stroke="#fcd34d" strokeWidth="1.6" />
                            </g>
                            <circle cx={DIAL_PIVOT.x} cy={DIAL_PIVOT.y} r="1.6" fill="#fcd34d" />
                            <text x={DIAL_PIVOT.x} y="23" fontSize="5.6" fill="#fde68a" textAnchor="middle" fontFamily="monospace" fontWeight="bold">{CFG.dialDef}</text>
                        </svg>
                    </div>
                    <div className="absolute inset-x-0 top-24 sm:top-10 text-center pointer-events-none">
                        <h1 className="text-3xl sm:text-5xl font-black text-green-300" style={{ textShadow: '0 4px 0 #1d4a1d, 0 10px 24px #000' }}>LEMMINGS-LITE</h1>
                        <p className="text-white font-mono font-bold mt-8 animate-pulse">{PRESS}</p>
                        <AttractMessage className="text-amber-100/90 mt-2 px-8" messages={MESSAGES} />
                        <span className="block mt-2 text-green-200/80 font-mono font-bold tracking-wider">{WATCH_ATTRACT_HINT}</span>
                    </div>
                </>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className="text-4xl font-black mb-1">{end.cause}</h2>
                    <p className="text-lg mb-1">{end.score} pts · {end.out}/{end.need} saved{end.last ? ' · ALL LEDGES CROSSED' : ''}</p>
                    {/* #3949: a missed level used to end without a reason. Say
                        where the lost lemmings went — that's the lesson. */}
                    {!end.won && end.lost && (end.lost.drown + end.lost.fall + end.lost.boom) > 0 && (
                        <p className="text-red-300/90 mb-3 text-sm tracking-wide">
                            LOST — {[
                                end.lost.drown > 0 && `${end.lost.drown} WASHED AWAY`,
                                end.lost.fall > 0 && `${end.lost.fall} FELL`,
                                end.lost.boom > 0 && `${end.lost.boom} BLASTED`,
                            ].filter(Boolean).join('  ·  ')}
                        </p>
                    )}
                    <div className="bg-black/50 border border-amber-500/40 rounded-lg p-4 w-80 max-w-full text-sm">
                        <div className="text-green-300 font-bold mb-1 tracking-widest">SURVIVOR LEDGER</div>
                        {board().map((r, i) => (
                            <div key={i} className="flex justify-between gap-2">
                                <span>{i + 1}. {r.level}</span><span>{r.out} out · {r.score}</span><span className="opacity-60">{r.date}</span>
                            </div>
                        ))}
                    </div>
                    {/* #9424: the 1991 rule — a cleared ledge ADVANCES. The card
                        used to promise a series ("LEVEL CLEARED", the numbered
                        HUD) and then offer only the same ledge again: boards
                        2–8 were unreachable in normal play. NEXT is primary on
                        a win; RETRY stays for the practice run (#3949). */}
                    {end.won && !end.last && (
                        <button
                            data-lem-next="1"
                            className="mt-5 px-8 py-2 bg-[#0d260d]/90 border-2 border-green-300/70 rounded-lg font-black tracking-widest text-green-100 select-none"
                            style={{ textShadow: '0 2px 0 #000' }}
                        >
                            NEXT LEDGE ▸
                        </button>
                    )}
                    {/* #3949: the run should end at the ledge, not at the title. */}
                    <button
                        data-lem-retry="1"
                        className={`${end.won && !end.last ? 'mt-2' : 'mt-5'} px-8 py-2 bg-[#1a1207]/90 border-2 border-amber-300/60 rounded-lg font-black tracking-widest text-amber-100 select-none`}
                        style={{ textShadow: '0 2px 0 #000' }}
                    >
                        RETRY
                    </button>
                    <p className="mt-3 animate-pulse font-bold text-xs tracking-wider opacity-80">
                        {end.won && !end.last ? 'NEXT = TAP / ENTER — RETRY = R — ANY OTHER KEY: TITLE' : 'RETRY = TAP / R — ANY OTHER KEY: TITLE'}
                    </p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'LEMMINGS-LITE')} onResume={handleResume} mute={{ on: muted, toggle: toggleMuted }} />}
            <VirtualControls visible={play && !paused} />

            {/* #432 / #3132: the original's skill panel — counts + PAUSE/FF —
                docks at the TOP edge: the bottom edge is the VirtualControls pad
                zone, and `full` (#3118 grant) would bury every skill button under
                the clusters. Static markup: the effect delegates the taps (the
                handlers live in the loop's closure) and paints the selection
                highlight on the button. #12512 (scout round 3 gap, #12503):
                below 480px the row wraps — the 466px of controls would run off
                a portrait phone and hide PAUSE/FF behind a scroll; the wrap puts
                all eleven controls on screen at once and the dock (above) yields
                the second row's height. */}
            {play && !paused && (
                <div
                    data-lem-panel
                    className={`absolute left-0 right-0 z-50 flex items-start justify-start sm:justify-center ${narrowVp ? 'flex-wrap' : 'flex-nowrap'} gap-0.5 px-1.5 py-1 overflow-x-auto pointer-events-auto font-mono bg-black/85 backdrop-blur-[2px] border-b border-amber-200/25 shadow-[0_2px_12px_rgba(0,0,0,0.6)]`}
                    style={{ top: `calc(${dock.panelTop}px + env(safe-area-inset-top))` }}
                >
                    {/* #4001 NUKE ALL — the original's red face, set apart at the
                        panel's leading edge: press it and every living lemming is a
                        bomber on a 1 s panic fuse; the carpet-blast is instant and
                        there is no undo. No confirmation — forfeiting is the joke. */}
                    <button
                        data-lem-nuke="1"
                        aria-label="NUKE ALL"
                        className="bg-[#7f1d1d]/90 border border-red-400/70 rounded px-1 py-0.5 text-center leading-tight select-none shrink-0"
                    >
                        <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true" className="mx-auto">
                            <circle cx="9" cy="7" r="6" fill="#ef4444" />
                            <path d="M 4.4 4.8 L 7.6 6.4 M 13.6 4.8 L 10.4 6.4" stroke="#450a0a" strokeWidth="1.1" strokeLinecap="round" />
                            <circle cx="6.8" cy="7.7" r="0.9" fill="#450a0a" />
                            <circle cx="11.2" cy="7.7" r="0.9" fill="#450a0a" />
                            <path d="M 6 10.6 Q 9 9 12 10.6" fill="none" stroke="#450a0a" strokeWidth="1.1" strokeLinecap="round" />
                        </svg>
                        <div className="text-[8px] font-black text-red-100 whitespace-nowrap">NUKE</div>
                    </button>
                    {SKILLS.map((s) => (
                        <button
                            key={s}
                            data-lem-skill={s}
                            className="bg-[#1a1207]/90 border border-amber-200/40 rounded px-1 py-0.5 text-center leading-tight select-none"
                        >
                            <div className="text-[8px] text-amber-100/80 whitespace-nowrap">{SKILL_NAME[s]}</div>
                            <div ref={setHud('sk_' + s)} className="text-sm font-bold text-amber-50" />
                        </button>
                    ))}
                    {/* #3992 SPEED DIAL — the original's release gauge: ticks,
                        needle, readout, and −/+ taps (keyboard [ / ]). Turning
                        it re-times the entry: cadence = level rate × 5 / dial,
                        so 5 is the level's designed release, 10 doubles it. */}
                    <div className="flex items-center gap-0.5 select-none">
                        <button
                            data-lem-dial="down"
                            className="bg-[#1a1207]/90 border border-amber-200/40 rounded px-1 py-0.5 text-[10px] font-bold text-amber-50 leading-tight select-none"
                        >
                            −
                        </button>
                        <div className="flex flex-col items-center shrink-0">
                        <svg width="48" height="29" viewBox="0 0 40 24" aria-hidden="true" className="shrink-0">
                            <path d="M 6 18 A 14 14 0 0 1 34 18" fill="none" stroke="#fbbf24" strokeOpacity="0.45" strokeWidth="1.2" />
                            {DIAL_TICKS.map((t) => (
                                <g key={t.v}>
                                    <line x1={t.a1.x.toFixed(2)} y1={t.a1.y.toFixed(2)} x2={t.a2.x.toFixed(2)} y2={t.a2.y.toFixed(2)} stroke="#fde68a" strokeOpacity="0.8" strokeWidth="0.8" />
                                    <text x={t.lab.x.toFixed(2)} y={(t.lab.y + 1).toFixed(2)} fontSize="3.4" fill="#fde68a" textAnchor="middle" fontFamily="monospace">{t.v}</text>
                                </g>
                            ))}
                            <g ref={setHud('dial')} transform={`rotate(0 ${DIAL_PIVOT.x} ${DIAL_PIVOT.y})`}>
                                <line x1={DIAL_PIVOT.x} y1={DIAL_PIVOT.y} x2={DIAL_PIVOT.x} y2={DIAL_PIVOT.y - 13} stroke="#fcd34d" strokeWidth="1.6" />
                            </g>
                            <circle cx={DIAL_PIVOT.x} cy={DIAL_PIVOT.y} r="1.6" fill="#fcd34d" />
                            <text x={DIAL_PIVOT.x} y="23" fontSize="5.6" fill="#fde68a" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                                <tspan ref={setHud('dialNum')}>{CFG.dialDef}</tspan>
                            </text>
                        </svg>
                        <div ref={setHud('dialRate')} className="font-mono text-[6px] leading-[1.15] text-amber-200/90 whitespace-nowrap select-none" />
                        </div>
                        <button
                            data-lem-dial="up"
                            className="bg-[#1a1207]/90 border border-amber-200/40 rounded px-1 py-0.5 text-[10px] font-bold text-amber-50 leading-tight select-none"
                        >
                            +
                        </button>
                    </div>
                    <button
                        data-lem-pause="1"
                        className="bg-[#1a1207]/90 border border-amber-200/40 rounded px-1.5 py-0.5 text-[10px] font-bold text-amber-50 leading-tight select-none"
                    >
                        PAUSE
                    </button>
                    <button
                        data-lem-ff="1"
                        className="bg-[#1a1207]/90 border border-amber-200/40 rounded px-1.5 py-0.5 text-[10px] font-bold text-amber-50 leading-tight select-none"
                    >
                        FF
                    </button>
                </div>
            )}

            {/* #3949: level-intro card — a first-time player could not tell
                the goal was "get 4 of 9 to the door"; the HUD OUT counter is
                the only hint. The card states the win condition over the board
                for the first breath of the level, then fades away on the WORLD
                clock (never a setTimeout — FF and pause carry it honestly). */}
            {/* #12522 (scout round 4): the card is z-[60], the shared PauseOverlay
                is z-50 — pausing inside the card's first breath (exactly when a
                new player presses '?' to read the controls) drew the card ON TOP
                of the help screen's CONTROLS block. The card is scene furniture;
                the pause screen replaces the scene, so it hides with it. The world
                clock still carries the fade, honest across FF and pause. */}
            {play && !paused && intro && (
                <div className="absolute inset-x-0 z-[60] flex justify-center pointer-events-none" style={{ top: '44%' }}>
                    <div className="bg-black/75 border-2 border-green-400/60 rounded-lg px-5 py-3 text-center font-mono shadow-[0_4px_18px_rgba(0,0,0,0.7)]">
                        <div className="text-[10px] tracking-[0.3em] text-amber-200/80">{intro.name}</div>
                        <div className="text-xl font-black text-green-300 mt-1" style={{ textShadow: '0 2px 0 #000' }}>
                            SAVE {intro.need} → EXIT
                        </div>
                        <div className="text-[10px] text-white/70 mt-1">GET {intro.need} OF {intro.spawn} TO THE DOOR</div>
                    </div>
                </div>
            )}

        </div>
    )
}

export default LemGame
