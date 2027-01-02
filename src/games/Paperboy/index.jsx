// PAPERBOY — the arcade shell. Everything is drawn at runtime from the pure
// sim in ./sim.js: the road is a projected band-strip, the houses are boxes
// and triangles, the demo is the planner's OWN proven route replayed tick
// for tick through the real step(). Nothing is an asset.
//
// Layout: 1. proven route 2. projection + painters 3. fixed-timestep loop
// (250 ms catch-up cap — the heist lesson) 4. input 5. DEV hook + DebugKit
// 6. React + HUD. The projection is exactly what scripts/paperplay.mjs
// samples: a boy the sim says is at (x, s) must be PAINTED at proj(x, s).

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { GAMES } from '../../config/games'
import { audioController, MUSIC } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop } from '../../utils/gameContract'
import { W, H, CFG, PEDAL, G, makeGame, makeCourse, step, stateHash, houseList, mowerX } from './sim.js'
import { STAGES, COURSE, PALETTES, STREETS, DAYS, WEEK } from './levels.js'
import { solveGame } from './planner.js'
import { routeMapFor } from './routeMap.js'
import { makeCoursePolicy, COURSE_PLAN } from './witness.js'
import { isWatchKey, isTakeoverKey, NO_GUIDE, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { PRESS, MESSAGES } from './attract.js'
import { exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'

// #12827 gap 3: the stick silhouette (#10842) is a thumb hint — on a
// keyboard/mouse pointer it is a ghost. Retire it on fine pointers; the SSX
// TOUCH precedent (#844's ?touchpad=1 hatch is not needed here: no Paperboy
// harness check drives the stick, steering is held keys or the shared pad).
const COARSE_POINTER = typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)')?.matches === true || 'ontouchstart' in window)

const SIM_MS = 1000 / 60
// #12827 finding 2: the delivery beat's clocks are wall-ms, not frames. The
// burst's 26 frames aged per paint frame — half as long on a 120Hz panel;
// now 26 × SIM_MS ≈ 0.43s at ANY refresh, inside ART.md's 0.4–0.5s bar.
// The toast's 130 aged inside the 90ms-throttled syncHud, so the HUD's DOM
// throttle silently stretched it to ~12s; the decay now runs every frame in
// frame() and holds 130 × SIM_MS ≈ 2.2s at any refresh — paused or not.
const TOAST_MS = Math.round(130 * SIM_MS)
const PART_MS = Math.round(26 * SIM_MS)
// #1637 batch 7: world ticks a stage may have elapsed and STILL be the junction
// the fixed-v script was proven at. 3 s is generous for a slow CI box pressing
// Space→Y and far short of a stage (~2600 ticks).
const SEAT_GRACE = 180
const YB = 186                 // screen y of the boy (t = 0)
const Y0 = 74                  // horizon
const LOOK = 320               // how far ahead the road is drawn
const Z = 1.05                 // lateral px per sim unit at the boy

// #4693 art pass: the sun's glow as a Bayer 4×4 ordered dither — the era's
// way to fake a gradient without one. Stacked translucent discs read as
// concentric banding rings and mix to olive under the dusk sky; dot density
// reads as light. Cached per palette colour (the halo never scrolls, so the
// cache never goes stale). Sky-only: the #186 road/grass columns are below.
// #5215 art pass: the halo is a CONTAINED bloom around the 11px core,
// not a sky-wide speckle field -- three dense rings fall off by dot density
// and stop at R=26 rather than spilling dust out to the edge.
const HALO_R = 26
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

// #10856 gap 4: the junction banner's life — 14 ticks sliding in, a hold,
// 14 sliding out. The street swaps palette the instant the sim loads the
// next stage; the banner is the beat that lands the swap.
const BANNER_LIFE = 88
const haloCache = {}
const sunHalo = (col) => {
    if (haloCache[col]) return haloCache[col]
    const c = document.createElement('canvas')
    c.width = c.height = HALO_R * 2
    const g = c.getContext('2d')
    g.fillStyle = col
    for (let y = 0; y < HALO_R * 2; y++) for (let x = 0; x < HALO_R * 2; x++) {
        const r = Math.hypot(x - HALO_R, y - HALO_R)
        if (r < 12 || r > HALO_R) continue
        const d = r < 17 ? 0.5 : r < 22 ? 0.3 : 0.1
        if (BAYER4[(y & 3) * 4 + (x & 3)] / 16 < d) g.fillRect(x, y, 1, 1)
    }
    haloCache[col] = c
    return c
}

let proven = null
const provenRun = () => { if (!proven) proven = solveGame({}); return proven }

const kAt = (t) => 1 / (1 + 2.6 * t)
const yAt = (t) => YB - (YB - Y0) * (1 - kAt(t)) / (1 - kAt(1))
const proj = (x, dy) => {
    const t = Math.max(0, Math.min(1, dy / LOOK))
    const k = kAt(t) * Z
    return [128 + x * k, yAt(t), k]
}

// deterministic per-tree face: seeded from the tree's street position so a
// tree keeps its shape as the street scrolls — dy alone moves every frame and
// would shimmer (QA #9697 art pass: the clump was the one clone-stamped thing)
const treeRand = (n) => { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x) }

// Blocky pixel clouds (the original's sky has puffs, not smears). Each is a
// few rects; they drift at two parallax speeds and wrap the canvas.
const CLOUDS = Array.from({ length: 5 }, (_, i) => ({
    x: (i * 61 + 14) % 256, y: 10 + ((i * 29) % 36), s: 0.6 + ((i * 3) % 4) / 5, v: i % 2 ? 0.006 : 0.003,
}))

const PaperboyGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the proven pedal-line delivers the papers
    const watchingRef = useRef(false)
    const [canSeat, setCanSeat] = useState(true) // #1650: pill greys out off-junction (Y would honestly decline)
    const canSeatRef = useRef(true)
    const stageStartRef = useRef(0) // tick the current stage began (the route's junction)
    const lastSiRef = useRef(0)
    const droveRef = useRef(false) // #1637 batch 7: any drive input since the junction — the road left the witness line
    const [steered, setSteered] = useState(false) // #10842: the drag-to-steer hint lives until the first steering input
    const steeredRef = useRef(false)
    const overAtRef = useRef(0)
    // #12774: the street choice — the original's opening rule (Easy Street ×1,
    // Middle Road ×2, Hard Way ×3). The choose scene is a screen of its own;
    // streetIdx is the highlighted row, mirrored in a ref so the effect's input
    // handlers read the live value (the effect closes over the mount render).
    const [streetIdx, setStreetIdx] = useState(0)
    const streetIdxRef = useRef(0)
    const pickStreetRef = useRef(null) // the effect assigns pickStreet(i): row tap = select + ride
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('paperboy.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.pbStage = '1'
        canvas.width = W; canvas.height = H
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = makeGame(0)
        // #13453 the contract's monotonic tick. gs.tick is stage-local: a route
        // clear swaps in a fresh course (makeCourse starts tick:0) and a course
        // end swaps back onto the parked route, so the exposed tick regresses at
        // the swap and nightlybot's stall check (!s.done && tick!==prev+1) fires.
        // contractTick lives outside gs, advances once per doSim (the single sim
        // funnel — rAF loop AND the contract tick hook), and only reset() zeroes
        // it, so state().tick is +1-per-step across every world swap.
        let contractTick = 0
        // #12724 end-of-day BMX training course: a route clear hands the boy
        // to the course (play mode only — the attract demo never sees it).
        // cg is the course game gs replaces; routeG is the route game it
        // replaces; courseThen says what the course end owes the route
        // ('resume' back onto the street, 'win' into the final win close).
        // Shell state only, never enters gs (#2863); all three reset with
        // every fresh route (startPlay / the contract reset).
        let cg = null, routeG = null, courseThen = null
        // #12807 the daily route map: the original's between-deliveries street
        // overview. mapDay is the day the sheet names, mapFrom says how the
        // player got here ('start' — the week's Monday; 'day' — a course end
        // mid-week), mapNote carries the course outcome onto the sheet. Shell
        // state only, never enters gs (#2863's law: stateHash byte-stable).
        let mapDay = -1, mapFrom = null, mapNote = ''
        // #12724 slice 4: the course's two riders. coursePolicy is the witness
        // line (witness.js) — non-null exactly when cg rides under it: the demo
        // handoff makes one at tick 0, a WATCH seat makes a fresh one. Both live
        // and die with cg: enterCourse sets them, every course exit clears them.
        let coursePolicy = null, courseDrove = false
        let raf = 0, last = 0, acc = 0, frameMs = SIM_MS // #12827: the frame's real dt, for the wall-time beat clocks
        let demoAt = 0, toast = 0, toastMsg = '', shake = 0
        const keys = { l: false, r: false, u: false, d: false }
        let lastDir = -1, throwQ = null
        // #10841 coach beat: stage 1 door 1 only — render + event text; the
        // sim's geometry, slack rule and proven run never moved for it. The
        // hint lives until a throw at that door lands or misses.
        const coachDoor = houseList(STAGES[0])[0]   // MAPLE STREET slot 0 — the left door at s=260
        let coachDone = false
        const evLog = []

        // #10840: the route's bed — shell state, never enters gs (#2863's law:
        // stateHash stays byte-stable). Attract rides the day theme at half
        // gain (setMusicLevel's own comment: the original's attract had its
        // soundtrack on); play rides the current stage's theme at full; a stage
        // change switches the theme; pause steps the bed back to 0.15
        // (#3047/#8324's law — Contra, DoubleDragon, Arkanoid); over goes
        // silent under the dead/win sweeps. The pedal lifts the tempo through
        // setMusicStep (SuperMario's seam): the tempo carries the route.
        const BEDS = { day: 'paperboyDay', dusk: 'paperboyDusk', night: 'paperboyNight' }
        const PEDAL_TEMPO = [1.12, 1, 0.86] // crawl / cruise / mash step multipliers
        let bedNow = null, bedLevel = 1, bedPedal = -1
        const music = () => {
            if (winClose > 0) return // #10856 gap 2: the carry window holds the bed — the fanfare is coming, not silence
            const sc = screenRef.current
            let want = null
            if (sc === 'play') want = cg ? 'paperboyCourse' : BEDS[STAGES[gs.si].theme] // #12724: the course rides its own bed — and gs.si is -1 there, so the STAGES read must not run
            else if (sc === 'attract') want = cg ? 'paperboyCourse' : BEDS[STAGES[0].theme] // the demo rides stage 0 — or the course, on its own bed (#12724 slice 4)
            if (want !== bedNow) {
                bedNow = want
                bedPedal = -1 // a new bed re-stages its own tempo below
                if (want) audioController.startMusic(want)
                else audioController.stopMusic() // over: the sweeps own the beat
            }
            if (!bedNow) { bedLevel = 1; return } // stopMusic reset the bus — mirror it
            const lvl = pausedRef.current ? 0.15 : sc === 'attract' ? 0.5 : 1
            if (lvl !== bedLevel) { audioController.setMusicLevel(lvl); bedLevel = lvl }
            if (gs.pedal !== bedPedal) {
                bedPedal = gs.pedal
                const base = MUSIC[bedNow] && MUSIC[bedNow].step
                if (base) audioController.setMusicStep(base * PEDAL_TEMPO[gs.pedal])
            }
        }

        // #10856 gap 1: the sustained bed under the route — a speed-linked
        // wind/road hum on the engine's loop-wind graph (#3300, its own slot
        // beside the music bus, so the two never yield each other's voice).
        // The tempo carries the music; the wind carries the speed: crawl is a
        // whisper, cruise a hum, mash a hiss (loudness AND brightness open
        // together — setLoopWind's own law). Attract rides half. A stun (the
        // frozen scroll) drops the air to idle. over goes silent under the
        // dead/win sweeps — stopMusic already cut the bed there, and
        // hasWindBed() re-asserts it when the route returns (#7846's law).
        const WIND = [
            { g: 0.012, c: 240 },  // crawl  (1.2 px/t)
            { g: 0.022, c: 420 },  // cruise (2.0 px/t)
            { g: 0.040, c: 660 },  // mash   (2.8 px/t)
        ]
        // #10856 gap 2: the win is a close, not a sweep — a short carry window
        // where the bed keeps singing and the wind swells to its own max, then
        // playFanfare takes the over screen (Marble Madness's carry-bank law;
        // setMusicLevel can't swell past 1 and play is already at 1, so the
        // wind — the speed bus with headroom — is the swell lever). Ticks
        // remaining; 0 = off. Shell state only, never enters gs (#2863).
        let winClose = 0
        // #10856 gap 4: the junction reveal. stageclear used to be a sweep +
        // a toast while the street cut from day to dusk underneath it — no
        // reveal at all. Now a newspaper headline banner rides across the
        // road for the swap: "NEW PAPER" over the new street's name. Ticks
        // remaining; 0 = off. Shell state only, never enters gs (#2863), and
        // it holds on pause like the toast does.
        let banner = 0, bannerName = '', bannerFoot = ''
        // #12724: the course banner carries its own masthead — bannerHead
        // overrides the "NEW PAPER" stock headline while the course rides,
        // and bannerNext stashes the NEXT street's banner so the reveal
        // waits for the course to end instead of flashing underneath it.
        let bannerHead = '', bannerNext = null
        // #10856 gap 5: the get-up — the original's wipeout had a beat: crash,
        // frozen scroll, then a rise. The shell tracks the stun edge (never
        // enters gs, #2863): the tick stun hits 0 fires a rising breath and a
        // dust puff at the boy's feet, and the grace (gs.inv) finally shows —
        // the boy shimmers while the road can't touch him.
        let wasStunned = false
        const wind = () => {
            const sc = screenRef.current
            if (sc === 'over' || sc === 'choose' || sc === 'map') return // the sweeps own the beat; the choose menu and the route sheet (#12807) ride quiet air
            if (!audioController.hasWindBed() && !audioController.startLoopWind(0.05)) return
            const w = WIND[gs.pedal] || WIND[1]
            let g = sc === 'attract' ? w.g * 0.5 : w.g
            if (pausedRef.current) g *= 0.15 // #3047/#8324's law — the bed steps back with the music
            else if (gs.stun > 0) g = Math.min(g, 0.006) // frozen scroll: the air idles
            audioController.setLoopWind(g, w.c)
        }

        // #10856 gap 3: the chain's cadence IS the crank — one click per half
        // revolution of the pedal circle, so the ratchet quickens with the gear
        // exactly like the visible crank (drawBoy's ph rides the same
        // 0.09*(pedal+1) rad/tick): crawl is a lazy 1.7/s, cruise 3.4/s, mash
        // 5.2/s. The original's mashing was audible effort; this is that
        // effort's metronome. Driven by the sim-tick delta, so pause (frozen
        // ticks) goes silent, a stun (frozen scroll) hangs the chain, and
        // attract rides half volume like the wind. Shell state, never gs (#2863).
        let clickPhase = 0, lastChainTick = -1
        const chain = () => {
            const dt = gs.tick - lastChainTick
            if (dt < 0) { lastChainTick = gs.tick; clickPhase = 0; return } // a game reset: re-sync
            lastChainTick = gs.tick
            if (dt === 0) return // paused / frozen frame — the chain waits in silence
            if (dt > 20) { clickPhase = 0; return } // background catch-up re-phases
            if (gs.stun > 0 || gs.end) return // frozen scroll: the chain hangs silent
            clickPhase += 0.09 * (gs.pedal + 1) * dt
            if (clickPhase < Math.PI) return
            clickPhase %= Math.PI // a catch-up frame fires at most one click
            const sc = screenRef.current
            audioController.playNoise(0.02, sc === 'attract' ? 0.008 : gs.pedal === 2 ? 0.02 : 0.015)
        }

        // #10856 gap 2: the carry window ticks with the frame — the wind opens
        // to its own max (gain AND brightness, setLoopWind's law), the bed is
        // held by music()'s early return, and at the window's end playFanfare
        // takes over. The fanfare stops the bed itself; bedNow mirrors that
        // here so music() never stops it twice on the next frame.
        const close = () => {
            if (!winClose) return
            winClose -= 1
            if (winClose === 0) { audioController.playFanfare(); bedNow = null; return }
            if (!audioController.hasWindBed() && !audioController.startLoopWind(0.05)) return
            audioController.setLoopWind(0.05, 900)
        }

        const say = (m) => { toastMsg = m; toast = TOAST_MS } // #12827: wall-ms life, not 130 frames
        const part = []
        const burst = (cx, cy, n, col) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2, sp = 0.4 + ((i * 7) % 10) / 5
                part.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6, t: 0, col })
            }
        }

        // #12724 the handoff, in one place: a route clear on day `day` hands
        // the boy to the training course. gs becomes the course; routeG keeps
        // the route (mid-week it is already advanced to the next day's street
        // by loadStage; on Sunday it holds the pending week win); the course
        // banner takes the reveal and bannerNext holds the next day's until the
        // course ends. The DEV hook calls this too, so QA can reach the course
        // without walking the week.
        const enterCourse = (si, day, foot, demo = false) => {
            routeG = gs
            cg = makeCourse(routeG.mult) // #12774: the course pays at the street the route chose
            // #12798: the week's law — the clear on the final day (SUNDAY) owes
            // the route the win close; any earlier day owes the next day's street.
            courseThen = demo ? 'demo' : day + 1 >= CFG.weekDays ? 'win' : 'resume'
            gs = cg
            // #12724 slice 4: the riders reset with the course. The demo handoff
            // rides the witness line from tick 0; a play handoff waits for Y —
            // the seat makes its own fresh policy.
            coursePolicy = demo ? makeCoursePolicy() : null
            courseDrove = false
            bannerHead = 'THE TRAINING COURSE'
            bannerName = `${Math.round(COURSE.time / 60)} SECONDS · ${COURSE.targets.length} TARGETS`
            bannerFoot = foot
            banner = BANNER_LIFE
            // #12798: the reveal after the course is the NEXT DAY's street — the
            // week turns MON→SUN (WEEK[d] = d % 3), so the banner names the day.
            bannerNext = day + 1 < CFG.weekDays ? { name: `${DAYS[day + 1]} · ${STAGES[WEEK[day + 1]].name}`, foot: 'BACK ON THE ROUTE' } : null
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 220) evLog.splice(0, evLog.length - 220)
            for (const e of evts) {
                if (e.type === 'deliver') {
                    audioController.playSweep(520 + 60 * Math.min(e.streak, 6), 980 + 80 * Math.min(e.streak, 6), 0.12, 'square', 0.06)
                    if (e.s === coachDoor.s) coachDone = true // #10841: door 1 landed — the coach's beat is done
                    if (e.mb) {
                        // #12827 gap 2: the mailbox is the EARLY route — same
                        // window law, but the box pays more than the door. An
                        // octave over the door blip, gold shards at the box's
                        // own depth (the event carries the door's s, so the
                        // burst rides mbOff back up the street)
                        audioController.playSweep(660, 1320, 0.12, 'square', 0.06)
                        say(`MAILBOX +${e.pts}${e.streak > 1 ? ` x${e.streak}` : ''}`)
                        const [px, py] = proj(e.side * 70, e.s - gs.s - CFG.mbOff)
                        burst(px, py, 10, '#ffe08a')
                    } else if (e.sub) {
                        // the want layer paid: a subscriber's cha-ching over the door blip
                        audioController.playSweep(880, 1760, 0.14, 'square', 0.05)
                        say(`SUBSCRIBER +${e.pts}`)
                        const [px, py] = proj(e.side * 70, e.s - gs.s)
                        burst(px, py, 12, '#7CFC9A')
                    } else {
                        say(`+${e.pts}${e.streak > 1 ? ` x${e.streak}` : ''}`)
                        const [px, py] = proj(e.side * 70, e.s - gs.s)
                        burst(px, py, 8, '#ffe08a')
                    }
                } else if (e.type === 'break') {
                    // the breakage layer (#12718): a glass crunch over a low
                    // thud, the flat-bonus toast, pale shards off the pane
                    audioController.playNoise(0.16, 0.09)
                    audioController.playSweep(320, 110, 0.13, 'square', 0.05)
                    say(`SMASHED +${e.pts}`)
                    const [px, py] = proj(e.side * 70, e.s - gs.s)
                    burst(px, py, 10, '#cfe3ff')
                } else if (e.type === 'tip') {
                    // money scooped off the road: a cash blip and a green burst at the spot
                    audioController.playSweep(1040, 2080, 0.09, 'triangle', 0.05)
                    say(`TIP +$${e.amt}`)
                    const [px, py] = proj(e.x, Math.max(0, e.s - gs.s))
                    burst(px, py, 8, '#7CFC9A')
                } else if (e.type === 'bundle') {
                    // the resupply (#12763): a paper rustle under a lifting
                    // blip, the toast names the reset, cream sheets off the stack
                    audioController.playNoise(0.12, 0.05)
                    audioController.playSweep(620, 1240, 0.13, 'triangle', 0.05)
                    say('PAPERS RESTOCKED')
                    const [px, py] = proj(e.x, Math.max(0, e.s - gs.s))
                    burst(px, py, 8, '#f2ead8')
                } else if (e.type === 'miss') {
                    audioController.playTone(150, 0.07, 'square', 0.05)
                    // #10841: say WHY, in the player's voice — the sim names
                    // the door geometry at the throw, the toast says it. A
                    // `lean` can never be a miss cause: the lean gate burns an
                    // unleaned throw as a flail before a paper flies, and that
                    // lesson rides the lean event below instead.
                    if (e.cause === 'early') say('TOO EARLY — THE DOOR IS AHEAD')
                    else if (e.cause === 'late') say('TOO LATE — THE DOOR IS BEHIND')
                    else if (e.cause === 'done') say('ALREADY DELIVERED')
                    // a throw AT door 1 retires the coach — near the door, not
                    // from far back: a panic throw 200px out must not erase the
                    // lesson before the player ever reaches the door. Judgment
                    // lands ~9 ticks after the throw, so gs.s is the throw's s
                    // plus a pedal's drift; 96 covers both.
                    if (e.doorS === coachDoor.s && Math.abs(coachDoor.s - gs.s) <= 96) coachDone = true
                } else if (e.type === 'lean') {
                    audioController.playTone(110, 0.05, 'square', 0.04)
                    say('HOLD THE LEAN, THEN THROW')             // #10841: the flail IS the lesson
                }
                else if (e.type === 'empty') audioController.playTone(80, 0.06, 'triangle', 0.05)
                else if (e.type === 'throw') audioController.playSweep(700, 300, 0.08, 'triangle', 0.03)
                else if (e.type === 'crash') { audioController.playNoise(0.25, 0.1); audioController.duckMusic(0.45, 0.5); shake = 7; say('CRASH!') } // #10840 the CRASH peaks over the bed (Emberwood's duck law); door blips and tips stay readable through the bus contract itself
                else if (e.type === 'scare') audioController.playSweep(900, 500, 0.14, 'sawtooth', 0.05)
                else if (e.type === 'lunge') audioController.playTone(220, 0.08, 'sawtooth', 0.03)
                else if (e.type === 'roll') audioController.playSweep(520, 240, 0.14, 'triangle', 0.04) // #12827 gap 1: the skateboarder's commit tell — a descending whoosh, dogs never make this sound
                else if (e.type === 'tire') audioController.playSweep(150, 55, 0.3, 'sawtooth', 0.05) // #12827: the tire's commit tell — a LOW descending rumble, something rolling down the street AT you; no other hazard makes this sound
                else if (e.type === 'engine') {
                    // #12827 family four: the mower's band reversal — the machine
                    // turned at the kerb end of its band. No trigger means no
                    // distance guarantee (the event fires street-wide), so the
                    // tell is distance-filtered here: a short low engine cough,
                    // only audible near its street. No other hazard makes this.
                    if (Math.abs(e.s - gs.s) < 720) audioController.playSweep(130, 75, 0.16, 'square', 0.045)
                }
                else if (e.type === 'carhorn') {
                    // #12827 family five: the car's horn — the two-tone chord no
                    // other hazard sounds like. TWO stages: the commit horn (soft,
                    // the drive begins autoLead before the anchor) and the
                    // close-range horn (loud and lower, the car within 90px). The
                    // s-trigger IS the distance guarantee — no filter needed, the
                    // horn only ever fires near the boy's street.
                    if (e.close) { audioController.playTone(392, 0.16, 'square', 0.06); audioController.playTone(311, 0.16, 'square', 0.05) }
                    else audioController.playTone(392, 0.1, 'square', 0.035)
                }
                else if (e.type === 'drunk') {
                    // #12827 family six: the drunkard's commit tell — a slurred
                    // mumble, the only sound he makes. Two low descending tones,
                    // the voice going loose on the way down; no other hazard
                    // sounds like it. The s-trigger IS the distance guarantee —
                    // the mumble only ever fires near the boy's street.
                    audioController.playTone(196, 0.12, 'sawtooth', 0.03)
                    audioController.playTone(147, 0.14, 'sawtooth', 0.025)
                }
                // #12724 the course's own events — the route never emits these
                // types and the course never emits deliver/miss/crash, so the
                // branches above stay untouched.
                else if (e.type === 'launch') {
                    audioController.playSweep(200, 640, 0.18, 'square', 0.05)
                    const [px, py] = proj(e.x, Math.max(0, e.s - gs.s))
                    burst(px, py, 6, '#c9bda6')
                } else if (e.type === 'target') {
                    audioController.playSweep(760, 1240, 0.1, 'square', 0.05)
                    say(`TARGET +${e.pts}${gs.streak > 1 ? ` x${gs.streak}` : ''}`)
                    const [px, py] = proj(e.x, Math.max(0, e.s - gs.s))
                    burst(px, py, 10, '#ffe08a')
                } else if (e.type === 'end') {
                    // The course is over — course-clear or course-over. The
                    // earned points always carry back to the route (the clear
                    // bonus is inside cg.score already). A failed FINAL course
                    // gives the course back fresh instead: the route win is
                    // still pending, so nothing is carried and nothing is lost
                    // (routeG.end is 'win' there — leaving gs on routeG would
                    // fire finish() off a crash).
                    if (cg) {
                        const cleared = e.end === 'course-clear'
                        if (courseThen === 'demo') {
                            // #12724 slice 4: the demo's course ride IS the loop's
                            // finale. The route already won (routeG.end = 'win',
                            // parked — its score never showed and the demo keeps no
                            // leaderboard), so the loop simply starts again at stage
                            // 0. gs is a fresh route BEFORE doSim's end check runs:
                            // no finish(), no over screen, the demo never ends. The
                            // crash/time-up branches are invariant guards — the
                            // witness line is proven crash-free, but a demo must
                            // never hang on a course that cannot end.
                            if (cleared) audioController.playSweep(500, 1600, 0.4, 'square', 0.07)
                            else if (e.why === 'crash') { audioController.playNoise(0.25, 0.1); shake = 7 }
                            else audioController.playSweep(300, 80, 0.5, 'sawtooth', 0.07)
                            gs = makeGame(0); demoAt = 0
                            cg = null; courseThen = null; routeG = null; coursePolicy = null; courseDrove = false
                        } else if (courseThen === 'win' && !cleared) {
                            cg = makeCourse(routeG ? routeG.mult : 1); gs = cg // #12774: ONE MORE RUN still pays at the chosen street
                            coursePolicy = null; courseDrove = false // #12724 slice 4: ONE MORE RUN — a fresh course, a fresh ledger
                            bannerHead = 'THE TRAINING COURSE'
                            bannerName = `${Math.round(COURSE.time / 60)} SECONDS · ${COURSE.targets.length} TARGETS`
                            bannerFoot = 'ONE MORE RUN'
                            banner = BANNER_LIFE
                            if (e.why === 'crash') { audioController.playNoise(0.25, 0.1); shake = 7; say('WIPEOUT — ONE MORE RUN') }
                            else { audioController.playSweep(300, 80, 0.5, 'sawtooth', 0.07); say('TIME UP — ONE MORE RUN') }
                        } else {
                            if (routeG) routeG.score += cg.score
                            if (cleared) { audioController.playSweep(500, 1600, 0.4, 'square', 0.07); say('TRAINING COURSE CLEAR') }
                            else if (e.why === 'crash') { audioController.playNoise(0.25, 0.1); audioController.duckMusic(0.45, 0.5); shake = 7; say('WIPEOUT') }
                            else { audioController.playSweep(300, 80, 0.5, 'sawtooth', 0.07); say('TIME UP') }
                            // the course owns the win close: finish() fires off
                            // routeG.end ('win') in doSim's check this same tick
                            if (courseThen === 'win' && cleared) winClose = 33
                            gs = routeG || gs
                            // #12807: the day boundary — a mid-week course end
                            // hands the boy to the NEXT DAY's route map (the
                            // original's between-deliveries street overview)
                            // instead of straight onto the street. The sheet IS
                            // the reveal: bannerNext is consumed by it, and the
                            // course outcome rides as the sheet's note. Sunday
                            // ('win') and the demo never take this branch.
                            if (courseThen === 'resume' && screenRef.current === 'play') {
                                mapDay = gs.day; mapFrom = 'day'
                                mapNote = cleared ? 'TRAINING COURSE CLEAR' : e.why === 'crash' ? 'WIPEOUT — ON TO THE NEXT DAY' : 'TIME UP — ON TO THE NEXT DAY'
                                bannerNext = null
                                setMode('map')
                            } else if (bannerNext) { bannerHead = ''; bannerName = bannerNext.name; bannerFoot = bannerNext.foot; banner = BANNER_LIFE; bannerNext = null }
                            cg = null; courseThen = null; routeG = null; coursePolicy = null; courseDrove = false // #12724 slice 4: the riders leave with the course
                        }
                    }
                }
                else if (e.type === 'stageclear') {
                    audioController.playSweep(400, 1300, 0.5, 'square', 0.07)
                    // #12724 handoff + #12798 the week: a route clear on any day
                    // hands the boy to the training course — play mode only, the
                    // attract demo never sees it except on SUNDAY. The course
                    // banner takes the reveal; the next day's banner waits in
                    // bannerNext until the course ends. Sunday's clear owes no
                    // street banner — the win close is next, and the course owns it.
                    if (screenRef.current === 'play' && !cg) {
                        enterCourse(e.si, e.day, `${DAYS[e.day]} · ${STAGES[e.si].name} COMPLETE · +${e.bonus}${e.perfect ? ' · PERFECT ROUTE' : ''}`)
                    } else if (screenRef.current === 'attract' && e.day === CFG.weekDays - 1 && !cg) {
                        // #12724 slice 4 + #12798: the demo RIDES the course — the
                        // end-of-week showpiece, once per loop, on the SUNDAY
                        // stageclear only (mid-week clears keep the banner-only
                        // behaviour below; seven rides would add minutes to the
                        // loop). The course banner takes the reveal and the
                        // witness line drives from tick 0 — the same line
                        // papercheck pins and the WATCH seat rides.
                        enterCourse(e.si, e.day, 'DEMO RIDE · THE TRAINING COURSE', true)
                    } else if (e.day + 1 < CFG.weekDays) {
                        // #10856 gap 4 + #12798: the headline banner rides the
                        // palette swap instead of the toast — the retired day's
                        // name and the bonus become the banner's foot lines, the
                        // NEXT DAY's street is the announcement. Sunday's
                        // stageclear is the win's close (#10856 gap 2) — it gets no banner.
                        bannerName = `${DAYS[e.day + 1]} · ${STAGES[WEEK[e.day + 1]].name}`
                        bannerFoot = `${DAYS[e.day]} · ${STAGES[e.si].name} COMPLETE · +${e.bonus}${e.perfect ? ' · PERFECT ROUTE' : ''}`
                        banner = BANNER_LIFE
                    }
                } else if (e.type === 'win') {
                    // #10856 gap 2: on the player's route the win is a close —
                    // the bed carries, the wind swells, the fanfare lands. The
                    // attract demo's win keeps its sweep: that ending belongs
                    // to the witness, and the demo must not start a close.
                    // #12724: when the course intervenes the COURSE owns the
                    // close beat — winClose fires on the course's own clear,
                    // not here; the route's win waits for it.
                    if (screenRef.current === 'play') { if (!cg) winClose = 33 }
                    // #12724 slice 4: the demo's win hands to the course — the
                    // stageclear above already swapped gs, so cg is riding and
                    // the course bed owns the beat. No sweep: the demo's ending
                    // is no longer the over screen.
                    else if (!cg) audioController.playSweep(500, 1800, 0.9, 'square', 0.08)
                }
                else if (e.type === 'dead') audioController.playSweep(300, 50, 1.1, 'sawtooth', 0.1)
            }
        }

        const finish = (win) => {
            const sc = gs.score
            setEnd({ win, score: sc, subs: gs.subs, tips: gs.tips, broken: gs.broken, breakage: gs.breakage, mult: gs.mult }) // #12774: the end card names the street the run paid at
            if (win) localStorage.setItem('paperboy.board', JSON.stringify([...board(), { score: sc, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            setMode('over')
        }

        const doSim = (inp) => {
            contractTick += 1 // #13453: the one funnel — every simulated tick, rAF or contract
            step(gs, inp)
            handleEvents(gs.events.splice(0))
            // #10856 gap 5: the stun→ride edge IS the get-up — a rising breath
            // and dust off the feet, then the grace flicker owns the rest
            if (wasStunned && gs.stun === 0 && !gs.end) {
                const quiet = screenRef.current === 'attract' ? 0.5 : 1
                audioController.playSweep(170, 540, 0.16, 'triangle', 0.05 * quiet)
                const [px, py] = proj(gs.x, 0)
                burst(px, py - 1, 7, '#c9bda6')
            }
            wasStunned = gs.stun > 0
            if (gs.end) finish(gs.end === 'win')
        }

        const tickDemo = () => {
            // #12724 slice 4: the demo rides the course — the witness line drives
            // it from the start line (the handoff made the policy), and the
            // course's end event hands the loop back in handleEvents. This guard
            // MUST precede the reset below: demoAt sits at the script's end when
            // the handoff fires, and the reset would destroy the ride on the
            // very next tick.
            if (cg) { doSim(coursePolicy(cg)); return }
            const run = provenRun()
            if (gs.end || demoAt >= run.script.length) { gs = makeGame(0); demoAt = 0 }
            doSim(run.script[demoAt++])
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            if (gs.si !== lastSiRef.current) { lastSiRef.current = gs.si; stageStartRef.current = gs.tick; droveRef.current = false } // #1637 batch 7: a new stage is a fresh junction
            // #1637 WATCH: the flat solveGame script, indexed by stage-local tick —
            // a SCRIPT-INDEX JUNCTION. Valid only while the road scroll still matches
            // the witness (pedal mid, no crash); off the line, Y says no guide.
            if (watchingRef.current) {
                // #12724 slice 4: the course seat — the witness line rides the
                // course to its end, then steps off (one seat, one ride: a
                // clear hands back the route, ONE MORE RUN swaps cg, and either
                // way the bars are the player's again).
                if (cg) {
                    const ridden = cg
                    doSim(coursePolicy(cg))
                    if (cg !== ridden || !cg) { watchingRef.current = false; setWatching(false); playWatchStop() } // #1654
                    return
                }
                const run = provenRun()
                const r = run.receipts[gs.day] // #12798: receipts are keyed by DAY — si cycles across the week (MAPLE rides three days), the day never repeats
                const idx = r ? r.tStart + (gs.tick - stageStartRef.current) : Infinity
                if (r && stageStartRef.current === r.tStart && idx < run.script.length) doSim(run.script[idx])
                else { watchingRef.current = false; setWatching(false) }
                return
            }
            // #1650: mirror the seat rule on the pill — grey it while Y would only
            // answer NO_GUIDE (off a witness-synced stage junction).
            // #12724 slice 4: on the course the junction is the start line —
            // seatable while the witness line is intact: within grace AND before
            // the first release point (a late seat would fire event 0 from behind
            // its target — or past ramp 1, into the wall), and undriven.
            const rr = provenRun().receipts[gs.day] // #12798: receipts are day-keyed — si cycles across the week
            const okSeat = cg
                ? cg.tick <= SEAT_GRACE && cg.s < COURSE_PLAN[0].throwS && !courseDrove
                : !!rr && stageStartRef.current === rr.tStart && gs.tick - rr.tStart <= SEAT_GRACE && !droveRef.current // #1637 batch 7: mirror the honest junction on the pill
            if (okSeat !== canSeatRef.current) { canSeatRef.current = okSeat; setCanSeat(okSeat) }
            const steer = keys.r ? 1 : keys.l ? -1 : 0
            if (steer) lastDir = steer
            const inp = { steer, pedal: keys.u ? 2 : keys.d ? 0 : 1, throw: throwQ }
            throwQ = null
            doSim(inp)
        }

        // ---------------------------------------------------------------- paint ----
        const quad = (yA, xA0, xA1, yB, xB0, xB1, col) => {
            ctx.fillStyle = col
            ctx.beginPath(); ctx.moveTo(xA0, yA); ctx.lineTo(xA1, yA); ctx.lineTo(xB1, yB); ctx.lineTo(xB0, yB); ctx.closePath(); ctx.fill()
        }

        const paint = () => {
            // #12807: the route map is its own page — the sheet replaces the
            // street entirely (the banner's paper voice, widened to a full
            // route sheet). Nothing below runs while the sheet is up.
            if (screenRef.current === 'map') { paintMap(); return }
            // #12724: the course shares the street's paint — sky, road, trees
            // and all — on its own palette (COURSE.theme) and its own props.
            // gs.si is -1 on the course, so the STAGES read must not run.
            const P = PALETTES[cg ? COURSE.theme : STAGES[gs.si].theme]
            const sx = shake > 0 ? ((performance.now() % 7) - 3) * shake * 0.4 : 0
            const sy = shake > 0 ? ((performance.now() % 5) - 2) * shake * 0.4 : 0
            if (shake > 0) { shake *= 0.86; if (shake < 0.4) shake = 0 }

            // sky, sun, clouds, treeline
            const grad = ctx.createLinearGradient(0, 0, 0, Y0 + 8)
            grad.addColorStop(0, P.skyTop); grad.addColorStop(1, P.skyBot)
            ctx.fillStyle = grad; ctx.fillRect(0, 0, W, Y0 + 8)
            // sun halo: a Bayer-dithered glow + thin rays + a lit core
            // (atmosphere, painted behind the clouds so puffs catch sky
            // light). Ordered dither, not stacked alpha — stepped translucent
            // discs read as concentric banding rings and mix to muddy olive
            // under the dusk sky; period CRTs faked the same glow with dot
            // density (#4693 art pass; sky-only, the #186 columns are below).
            ctx.globalAlpha = 0.6
            ctx.drawImage(sunHalo(P.sun), 205 - HALO_R, 26 - HALO_R)
            ctx.globalAlpha = 1
            ctx.fillStyle = P.sun
            ctx.globalAlpha = 0.5
            ctx.strokeStyle = P.sun
            ctx.lineWidth = 1.5
            ctx.beginPath()
            for (let i = 0; i < 8; i++) {
                const ang = i * Math.PI / 4 + 0.35
                const ca = Math.cos(ang), sa = Math.sin(ang)
                ctx.moveTo(205 + ca * 14.5, 26 + sa * 14.5)
                ctx.lineTo(205 + ca * 20.5, 26 + sa * 20.5)
            }
            ctx.stroke()
            ctx.globalAlpha = 1
            ctx.beginPath(); ctx.arc(205, 26, 11, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = '#ffffff'
            ctx.globalAlpha = 0.55
            ctx.beginPath(); ctx.arc(205, 26, 6.5, 0, Math.PI * 2); ctx.fill()
            ctx.globalAlpha = 1
            ctx.fillStyle = P.cloud
            ctx.globalAlpha = 0.9
            for (const c of CLOUDS) {
                const cx = ((c.x - gs.s * c.v) % (W + 60) + W + 60) % (W + 60) - 30
                // a left-side puff and a shaded underbelly — puff, not a smear
                ctx.fillRect(cx - 4 * c.s, c.y + 2.3 * c.s, 8 * c.s, 3.2 * c.s)
                ctx.fillRect(cx, c.y + 4 * c.s, 26 * c.s, 5 * c.s)
                ctx.fillRect(cx + 4 * c.s, c.y, 11 * c.s, 6 * c.s)
                ctx.fillRect(cx + 12 * c.s, c.y + c.s, 12 * c.s, 5 * c.s)
                ctx.globalAlpha = 0.4
                ctx.fillStyle = P.skyBot
                ctx.fillRect(cx + 2 * c.s, c.y + 6.2 * c.s, 21 * c.s, 2.8 * c.s)
                ctx.globalAlpha = 0.9
                ctx.fillStyle = P.cloud
            }
            ctx.globalAlpha = 1
            // treeline: a hazed far band and a dark front band, gently bumpy
            ctx.fillStyle = P.hillFar
            ctx.beginPath(); ctx.moveTo(0, Y0 + 8)
            for (let x = 0; x <= W; x += 8) ctx.lineTo(x, Y0 + 2 - Math.sin(x * 0.11) * 2.4 - Math.sin(x * 0.031 + 2.1) * 1.6)
            ctx.lineTo(W, Y0 + 8); ctx.closePath(); ctx.fill()
            ctx.fillStyle = P.hill
            ctx.beginPath(); ctx.moveTo(0, Y0 + 8)
            for (let x = 0; x <= W; x += 8) ctx.lineTo(x, Y0 + 4 - Math.sin(x * 0.05 + 1.7) * 3.2 - Math.sin(x * 0.17) * 1.4)
            ctx.lineTo(W, Y0 + 8); ctx.closePath(); ctx.fill()
            // tree silhouettes poking above the far band — crisp depth
            ctx.fillStyle = P.tree
            for (let i = 0; i < 5; i++) {
                const nx = i * 53 + 11
                const nh = 6 + Math.abs(Math.sin(i * 2.3)) * 5
                ctx.beginPath()
                ctx.moveTo(nx - 3.2, Y0 + 3)
                ctx.lineTo(nx, Y0 + 3 - nh)
                ctx.lineTo(nx + 3.2, Y0 + 3)
                ctx.closePath(); ctx.fill()
            }

            ctx.save(); ctx.translate(sx, sy)
            // solid flat grass base — the road/grass bands are painted by
            // their quads on top, but this base guarantees no horizon row
            // is left unpainted (a sliver row would show the stale frame).
            // Flat by design (#186); the gate samples these columns.
            ctx.fillStyle = P.grass
            ctx.fillRect(-8, Y0, W + 16, H - Y0 + 16)
            // Designed roadside verge (#7654 art pass). The old hashed
            // scatter read as noise: random white and grey flecks over a flat
            // void, every one of them stacked on the boy's own row behind him.
            // Three planted layers instead, each anchored to a world slot
            // (deterministic per slot — no flicker, no Math.random) and each a
            // little deeper into the field, so the roadside recedes in
            // designed depth instead of static:
            //   verge tufts every 14u at the kerb edge — a three-blade fan,
            //   the light tip on the middle blade;
            //   daisy clusters every 45u — staggered stems, square heads,
            //   a gold centre on the tallest;
            //   shrub mounds every 63u at the outer edge — a stepped pyramid,
            //   the field's treeline in miniature.
            // They ride the road's own extrapolating projection (vproj), so
            // detail runs past the boy to the canvas foot exactly where the
            // asphalt does. Rects only — no arcs, no AA: every painted pixel
            // is a flat palette key. All four keys (grassLo, grassHi, flower,
            // stripe) sit >24 RGB from P.grass in every theme, so the paperplay
            // gate skips them by design and the field underneath stays flat
            // (#186). Painted under the road quads and props.
            const vproj = (x, ds) => { const t = Math.min(1, ds / LOOK); const k = kAt(t) * Z; return [128 + x * k, yAt(t), k] }
            for (let i = Math.floor((gs.s - 36) / 14); i * 14 < gs.s + LOOK; i++) {
                const ds = i * 14 - gs.s
                if (ds < -36 || ds > LOOK) continue
                const [ux, uy, uk] = vproj((i % 2 ? 1 : -1) * (71 + (i % 3) * 4), ds)
                const bw = Math.max(1, Math.round(uk))
                const bx = Math.round(ux), by = Math.round(uy)
                const bh = (f) => Math.max(1, Math.round(f * uk))
                ctx.fillStyle = P.grassLo
                ctx.fillRect(bx - Math.round(2 * uk), by - bh(2.5), bw, bh(2.5))
                ctx.fillRect(bx + Math.round(2 * uk) - bw + 1, by - bh(3.5), bw, bh(3.5))
                ctx.fillRect(bx - ((bw / 2) | 0), by - bh(4.5), bw, bh(4.5))
                ctx.fillStyle = P.grassHi
                ctx.fillRect(bx - ((bw / 2) | 0), by - bh(4.5), bw, 1)
            }
            for (let ci = Math.floor((gs.s - 36) / 45); ci * 45 < gs.s + LOOK; ci++) {
                const ds = ci * 45 + 12 - gs.s
                if (ds < -36 || ds > LOOK) continue
                const [ux, uy, uk] = vproj((ci % 2 ? -1 : 1) * (86 + (ci % 3) * 7), ds)
                const bx = Math.round(ux), by = Math.round(uy)
                const sw = Math.max(1, Math.round(0.8 * uk))
                const hs = Math.max(1, Math.round(2 * uk))
                const off = Math.round(4 * uk)
                const daisy = (dx, f) => {
                    const h = Math.max(1, Math.round(f * uk))
                    ctx.fillStyle = P.grassLo
                    ctx.fillRect(bx + dx - ((sw / 2) | 0), by - h, sw, h)
                    const hx = bx + dx - ((hs / 2) | 0), hy = by - h - hs + 1
                    ctx.fillStyle = P.flower
                    ctx.fillRect(hx, hy, hs, hs)
                    return [hx, hy]
                }
                daisy(-off, 3)
                daisy(off, 3.5)
                const [mx, my] = daisy(0, 5)
                if (hs >= 2) { ctx.fillStyle = P.stripe; ctx.fillRect(mx + ((hs / 2) | 0), my + ((hs / 2) | 0), 1, 1) }
            }
            for (let si = Math.floor((gs.s - 36) / 63); si * 63 < gs.s + LOOK; si++) {
                const ds = si * 63 + 30 - gs.s
                if (ds < -36 || ds > LOOK) continue
                const [ux, uy, uk] = vproj((si % 2 ? 1 : -1) * (102 + (si % 4) * 9), ds)
                const bx = Math.round(ux), by = Math.round(uy)
                const u = Math.max(1, Math.round(2 * uk))
                ctx.fillStyle = P.grassLo
                ctx.fillRect(bx - 3 * u, by - 2 * u, 6 * u, 2 * u)
                ctx.fillRect(bx - 2 * u, by - 4 * u, 4 * u, 2 * u)
                ctx.fillStyle = P.grassHi
                ctx.fillRect(bx - u, by - 5 * u, 2 * u, u)
            }
            // #11878 art pass: the outer property line. The verge layers stop
            // at |x|=129 and the field beyond them ran flat to the horizon —
            // the look page's "lived-in street" had no far edge. A white
            // picket fence at |x|=142 (post every 8u, two rails stair-stepped
            // between posts) gives the mid-field a converging suburban line,
            // and two sparser planted rows beyond it (tufts every 20u at
            // 152-166, single daisies every 56u at 168-176) carry the grain
            // out to the treeline. Same laws as the verge above: world-slot
            // anchored (deterministic, no Math.random), rects only — every
            // painted pixel a flat palette key — and each key (edge, kerb,
            // grassLo, grassHi, flower) sits >24 RGB from P.grass in all three
            // themes, so the paperplay gate skips them and the flat base
            // underneath stays flat (#186). Painted under the road quads too.
            for (const side of [-1, 1]) {
                let fx = null, fy = null
                for (let fi = Math.floor((gs.s - 36) / 8); fi * 8 < gs.s + LOOK; fi++) {
                    const ds = fi * 8 - gs.s
                    if (ds < -36 || ds > LOOK) continue
                    const [ux, uy, uk] = vproj(side * 142, ds)
                    const bx = Math.round(ux), by = Math.round(uy)
                    if (fx !== null) {
                        ctx.fillStyle = P.edge
                        const steps = Math.max(1, Math.abs(bx - fx))
                        const rh = Math.max(1, Math.round(0.6 * uk))
                        for (let st = 0; st <= steps; st++) {
                            const rx = Math.round(fx + (bx - fx) * (st / steps))
                            const ry = Math.round(fy + (by - fy) * (st / steps))
                            ctx.fillRect(rx, ry - Math.round(2.2 * uk), 1, rh)
                            ctx.fillRect(rx, ry - Math.round(4.2 * uk), 1, rh)
                        }
                    }
                    const pw = Math.max(1, Math.round(0.8 * uk))
                    const ph = Math.max(2, Math.round(5 * uk))
                    ctx.fillStyle = P.edge
                    ctx.fillRect(bx, by - ph, pw, ph)
                    if (pw >= 2) {
                        const sw = Math.max(1, Math.round(0.3 * uk))
                        ctx.fillStyle = P.kerb
                        ctx.fillRect(bx + pw - sw, by - ph, sw, ph)
                    }
                    fx = bx; fy = by
                }
            }
            for (let ti = Math.floor((gs.s - 36) / 20); ti * 20 < gs.s + LOOK; ti++) {
                const ds = ti * 20 + 6 - gs.s
                if (ds < -36 || ds > LOOK) continue
                const [ux, uy, uk] = vproj((ti % 2 ? 1 : -1) * (152 + (ti % 3) * 7), ds)
                const bw = Math.max(1, Math.round(uk))
                const bx = Math.round(ux), by = Math.round(uy)
                const bh = (f) => Math.max(1, Math.round(f * uk))
                ctx.fillStyle = P.grassLo
                ctx.fillRect(bx - Math.round(1.6 * uk), by - bh(2), bw, bh(2))
                ctx.fillRect(bx + Math.round(1.6 * uk) - bw + 1, by - bh(3), bw, bh(3))
                ctx.fillRect(bx - ((bw / 2) | 0), by - bh(4), bw, bh(4))
                ctx.fillStyle = P.grassHi
                ctx.fillRect(bx - ((bw / 2) | 0), by - bh(4), bw, 1)
            }
            for (let di = Math.floor((gs.s - 36) / 56); di * 56 < gs.s + LOOK; di++) {
                const ds = di * 56 + 20 - gs.s
                if (ds < -36 || ds > LOOK) continue
                const [ux, uy, uk] = vproj((di % 2 ? -1 : 1) * (168 + (di % 3) * 4), ds)
                const bx = Math.round(ux), by = Math.round(uy)
                const h = Math.max(1, Math.round(3.5 * uk))
                const hs = Math.max(1, Math.round(1.6 * uk))
                ctx.fillStyle = P.grassLo
                ctx.fillRect(bx, by - h, 1, h)
                ctx.fillStyle = P.flower
                ctx.fillRect(bx - ((hs / 2) | 0), by - h - hs + 1, hs, hs)
            }
            // haze wash over the treeline band — atmosphere, not paint
            const wash = ctx.createLinearGradient(0, Y0 - 16, 0, Y0 + 8)
            wash.addColorStop(0, 'rgba(255,255,255,0)')
            wash.addColorStop(1, P.haze)
            ctx.fillStyle = wash
            ctx.fillRect(-8, Y0 - 16, W + 16, 24)
            // road strip: far to near quads (extend past the boy so the
            // foreground is road, not a void at the canvas foot). Flat grass,
            // flat path, flat asphalt like the 1989 original — the boundaries
            // are thin LINE strips, not alternating bands (#186).
            for (let dy = LOOK; dy > -34; dy -= 4) {
                const rA = projRoad(dy), rB = projRoad(dy - 4)
                const y0r = rA.y, k0 = rA.k, y1r = rB.y, k1 = rB.k
                quad(y0r, 128 - 66 * k0, 128 + 66 * k0, y1r, 128 - 66 * k1, 128 + 66 * k1, P.walk)
                quad(y0r, 128 - 56 * k0, 128 + 56 * k0, y1r, 128 - 56 * k1, 128 + 56 * k1, P.kerb)
                quad(y0r, 128 - 54 * k0, 128 + 54 * k0, y1r, 128 - 54 * k1, 128 + 54 * k1, P.road)
                quad(y0r, 128 - 51 * k0, 128 - 49.5 * k0, y1r, 128 - 51 * k1, 128 - 49.5 * k1, P.edge)
                quad(y0r, 128 + 49.5 * k0, 128 + 51 * k0, y1r, 128 + 49.5 * k1, 128 + 51 * k1, P.edge)
                if (Math.floor((gs.s + dy) / 40) % 2 === 0) quad(y0r, 128 - 1.2 * k0, 128 + 1.2 * k0, y1r, 128 - 1.2 * k1, 128 + 1.2 * k1, P.stripe)
                if (!cg) for (const c of STAGES[gs.si].crossings) { // #12724: the course has no crossings — and gs.si is -1 there
                    const cd = c.s - gs.s
                    if (dy - 4 < cd && cd <= dy) quad(y0r, 128 - 70 * k0, 128 + 70 * k0, y1r, 128 - 70 * k1, 128 + 70 * k1, '#8f8f96')
                }
            }
            // aerial haze where the road meets the treeline
            const hz = ctx.createLinearGradient(0, Y0, 0, Y0 + 16)
            hz.addColorStop(0, P.haze); hz.addColorStop(1, 'rgba(255,255,255,0)')
            ctx.fillStyle = hz; ctx.fillRect(0, Y0, W, 16)
            // The yard earns its plot (#8674 art pass). The #7654 verge planted
            // the KERB, but between verge and house the field was still a void:
            // houses floated and nothing tied them to the street. Three
            // world-anchored layers per house, on the road's own projection so
            // they ride the scroll like everything else: a doorstep walk from
            // the public walk to the door, a hedge pair flanking it at the yard
            // edge, a flower bed between walk and outer hedge. Painted under the
            // road quads, so a crossing still cuts them. Rects and quads only —
            // walk/hedge/flower keys sit >24 RGB from P.grass in every theme, so
            // the #186 gate skips them and the field underneath stays flat.
            for (const h of gs.houses) {
                const dy = h.s - gs.s
                if (dy > LOOK || dy < -20) continue
                const sd = h.side
                const wA = projRoad(dy + 4), wB = projRoad(dy)
                quad(wA.y, 128 + sd * 70 * wA.k, 128 + sd * 86 * wA.k, wB.y, 128 + sd * 70 * wB.k, 128 + sd * 86 * wB.k, P.walk)
                const hedge = (wx, ds) => {
                    const [ux, uy, uk] = vproj(wx, ds)
                    const u = Math.max(1, Math.round(1.8 * uk))
                    ctx.fillStyle = P.grassLo
                    ctx.fillRect(ux - 2 * u, uy - 2 * u, 4 * u, 2 * u)
                    ctx.fillRect(ux - u, uy - 3 * u, 2 * u, u)
                    ctx.fillStyle = P.grassHi
                    ctx.fillRect(ux - u, uy - 3 * u, u, Math.max(1, u >> 1))
                }
                hedge(sd * 67, dy + 2)
                hedge(sd * 92, dy + 2)
                for (let f = 0; f < 3; f++) {
                    const [fx, fy, fk] = vproj(sd * (87 + f * 2), dy + 3 + (f % 2))
                    const fp = Math.max(1, fk)
                    ctx.fillStyle = P.grassLo
                    ctx.fillRect(fx, fy - fp, Math.max(1, fp * 0.5), fp)
                    ctx.fillStyle = P.flower
                    ctx.fillRect(fx - 0.5 * fk, fy - 2 * fk, fp, fp)
                }
            }
            // houses + props (far to near so nearer paints over)
            const props = []
            const hsList = gs.houses
            for (const h of hsList) {
                const dy = h.s - gs.s
                if (dy > LOOK || dy < -20) continue
                props.push({ kind: 'house', dy, side: h.side, done: h.done, want: h.want, sub: h.sub, broken: h.broken, s: h.s })
            }
            for (const c of gs.crates) { const dy = c.s - gs.s; if (dy <= LOOK && dy > -20) props.push({ kind: 'crate', dy, x: c.x, w: c.w || CFG.crateW }) }
            for (const d of gs.dogs) {
                const dy = d.s0 - gs.s
                if (dy <= LOOK && dy > -20 && !d.gone) props.push({ kind: 'dog', dy, x: d.x })
            }
            for (const r of gs.riders) {                         // #12827 gap 1: skateboarders mid-street
                const dy = r.s - gs.s
                if (dy <= LOOK && dy > -20 && !r.gone) props.push({ kind: 'rider', dy, x: r.x, side: r.side })
            }
            for (const t of gs.tires) {                          // #12827: the rolling tire — only a committed one is on the street
                if (t.tC === null || t.gone) continue
                const dy = t.s - gs.s
                if (dy <= LOOK && dy > -20) props.push({ kind: 'tire', dy, x: t.x })
            }
            for (const m of gs.mowers) {                         // #12827 family four: the lawn mower — always out there, mid-band on its own clock
                if (!CFG.mowerMow) continue
                const dy = m.s - gs.s
                if (dy <= LOOK && dy > -20) props.push({ kind: 'mower', dy, x: mowerX(m, gs.tick) })
            }
            for (const c of gs.cars) {                              // #12827 family five: the oncoming car — only a committed one is on the street
                if (c.gone || c.tC === null) continue
                const dy = c.s - gs.s
                if (dy <= LOOK && dy > -20) props.push({ kind: 'car', dy, x: c.x })
            }
            for (const d of gs.drunks) {                              // #12827 family six: the drunkard — only a committed one is on the street
                if (d.gone || d.tC === null) continue
                const dy = d.s - gs.s
                if (dy <= LOOK && dy > -20) props.push({ kind: 'drunk', dy, x: d.x, tick: gs.tick })
            }
            for (const b of gs.bundles) {                       // #12763: the route's paper resupply
                const dy = b.s - gs.s
                if (dy <= LOOK && dy > -20 && !b.got) props.push({ kind: 'bundle', dy, x: b.x })
            }
            for (const c of gs.crossings) {
                for (const t0 of c.launched) {
                    if (t0 > gs.tick) continue
                    const xc = c.from * (84 - (gs.tick - t0) * CFG.carSpd)
                    if (Math.abs(xc) > 84) continue
                    props.push({ kind: 'cart', dy: c.s - gs.s, x: xc })
                }
            }
            // #12724 the course's own furniture: launch ramps, barriers, paper
            // targets and the finish gate — the same prop pipeline, the same
            // projection, sorted into the same far-to-near order.
            if (cg) {
                for (const r of cg.ramps) { const dy = r.s - gs.s; if (dy <= LOOK && dy > -20) props.push({ kind: 'ramp', dy, x: r.x, w: r.w }) }
                for (const b of cg.barriers) { const dy = b.s - gs.s; if (dy <= LOOK && dy > -20) props.push({ kind: 'barrier', dy, x: b.x, w: b.w, h: b.h }) }
                for (const t of cg.targets) { if (!t.hit) { const dy = t.s - gs.s; if (dy <= LOOK && dy > -20) props.push({ kind: 'target', dy, x: t.x, w: t.w }) } }
                const fdy = COURSE.len - gs.s
                if (fdy <= LOOK && fdy > -20) props.push({ kind: 'finish', dy: fdy })
            }
            // kerb trees between houses, deterministic
            for (let ts = Math.floor(gs.s / 90) * 90; ts < gs.s + LOOK; ts += 90) {
                const dy = ts - gs.s
                if (dy < 6) continue
                const side = Math.floor(ts / 90) % 2 ? 1 : -1
                if (!hsList.some((h) => Math.abs(h.s - ts) < 46)) props.push({ kind: 'tree', dy, side, s: ts })
            }
            // #12827 finding 5: night street lamps — the original's night
            // street carried lit lamps, ours was pitch black. World-anchored
            // slots on a 150 pitch offset by 45, so a lamp never lands on a
            // kerb-tree slot (90m ≡ 45 mod 150 has no solution) or on a
            // house/mailbox slot (260+190i ≢ 45 mod 150). Only palettes that
            // carry lampPost paint. The post is thin and stands clear of the
            // houses (x=59, houses past the sidewalk), so the house guard is
            // just porch-clutter avoidance, not collision — ±20 keeps the
            // lamps dense enough that no stretch of street goes dark.
            if (P.lampPost) {
                for (let ls = Math.floor(gs.s / 150) * 150 + 45; ls < gs.s + LOOK; ls += 150) {
                    const dy = ls - gs.s
                    if (dy < 6) continue
                    const side = Math.floor(ls / 150) % 2 ? 1 : -1
                    if (!hsList.some((h) => Math.abs(h.s - ls) < 20)) props.push({ kind: 'lamp', dy, side, s: ls })
                }
            }
            props.sort((a, b) => b.dy - a.dy)
            for (const p of props) drawProp(p, P)

            // #10841 coach beat — day-one door 1 only (#12798: the week's first
            // morning — MAPLE rides again Thu and Sun, but the coach teaches the
            // first door of the first day), render + event text:
            // the sim's geometry never moved for it. While the door is ahead,
            // a kerb-side chevron and the one rule that opens the game ride
            // the scroll on the door's own projection; the first throw that
            // resolves AT that door (landed, or missed near it) retires it for
            // the rest of the route — a panic throw from far back does not.
            if (screenRef.current === 'play' && gs.day === 0 && gs.si === 0 && !coachDone) {
                const cdy = coachDoor.s - gs.s
                if (cdy > 0 && cdy <= LOOK) {
                    // road side of the kerb, not the house's own face: at door
                    // distance the house projection spans ~72-96px and a
                    // chevron on it vanishes into the wall (smoke shot #1).
                    const [cx, cy, ck] = proj(coachDoor.side * 40, cdy)
                    const hy = cy - 4 * ck                       // door mid-height
                    ctx.fillStyle = '#ffe08a'
                    ctx.beginPath()                              // chevron points at the kerb door
                    ctx.moveTo(cx - 5 * ck, hy)
                    ctx.lineTo(cx + ck, hy - 4 * ck)
                    ctx.lineTo(cx + ck, hy + 4 * ck)
                    ctx.closePath(); ctx.fill()
                    const msg = 'LEAN LEFT · THROW'
                    ctx.font = `bold ${Math.max(8, Math.round(9 * ck))}px monospace`
                    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
                    const [tx] = proj(coachDoor.side * 34, cdy)
                    ctx.fillStyle = 'rgba(16,28,12,0.85)'        // shadow first: reads on verge and road
                    ctx.fillText(msg, tx + 1, hy + 1)
                    ctx.fillStyle = '#ffe08a'
                    ctx.fillText(msg, tx, hy)
                }
            }

            // the boy — on the course he rides the air: cg.y lifts him off
            // the road by the projection's own scale (the shadow rides with
            // him; the ramp's launch is the whole trick)
            const [bx, by0, bk0] = proj(gs.x, 0)
            const by = cg ? by0 - cg.y * bk0 : by0
            drawBoy(bx, by, screenRef.current === 'play' ? (keys.r ? 1 : keys.l ? -1 : 0) : Math.sin(gs.tick / 9), gs.stun > 0, cg ? cg.y * bk0 : 0)

            // papers in flight — tumble as they sail
            for (const f of gs.flights) {
                if (f.s - gs.s > LOOK || f.s - gs.s < -8) continue
                const [fx, fy, fk] = proj(f.x, f.s - gs.s)
                ctx.save()
                ctx.translate(fx, fy - 3 * fk)
                ctx.rotate((gs.tick * 0.11 + f.s * 0.05) % (Math.PI * 2))
                ctx.fillStyle = '#f5f2e8'
                ctx.fillRect(-2.2 * fk, -1.7 * fk, 4.4 * fk, 3.2 * fk)
                ctx.restore()
            }
            // subscriber bills — an arc from the doorstep, then a flat note on
            // the road waiting to be ridden over. The dark rim keeps the note
            // readable on road AND on the brief stretch of verge it flies over.
            for (const b of gs.bills) {
                const dy = b.s - gs.s
                if (dy > LOOK || dy < -12) continue
                let wx = b.x, ws = b.s, lift = 0
                if (gs.tick < b.t0 + CFG.billFly) {
                    const t = Math.max(0, (gs.tick - b.t0) / CFG.billFly)
                    wx = b.x0 + (b.x - b.x0) * t
                    ws = b.s0 + (b.s - b.s0) * t
                    lift = Math.sin(Math.PI * t) * 20
                }
                const [fx, fy, fk] = proj(wx, ws - gs.s)
                if (lift > 0.5) shadow(fx, fy, 3 * fk * (1 - lift / 50), 1.1 * fk)
                const ly = fy - lift * fk
                ctx.fillStyle = '#173317'
                ctx.fillRect(fx - 3.6 * fk, ly - 2.6 * fk, 7.2 * fk, 5.2 * fk)
                ctx.fillStyle = '#57c463'
                ctx.fillRect(fx - 2.8 * fk, ly - 1.8 * fk, 5.6 * fk, 3.6 * fk)
                ctx.fillStyle = '#e9f5d8'
                ctx.fillRect(fx - 1 * fk, ly - 1 * fk, 2 * fk, 2 * fk)
            }
            ctx.restore()

            for (let i = part.length - 1; i >= 0; i--) {
                // #12827: the burst ages in wall-ms and moves by the frame's
                // share of the 60Hz tick — same life and same travel at any
                // refresh (old: pa.t++ per paint frame, half-lived at 120Hz)
                const pa = part[i]; const k = frameMs / SIM_MS
                pa.t += frameMs; pa.x += pa.vx * k; pa.y += pa.vy * k; pa.vy += 0.08 * k
                if (pa.t > PART_MS || pa.y > H) { part.splice(i, 1); continue }
                ctx.globalAlpha = 1 - pa.t / PART_MS; ctx.fillStyle = pa.col
                ctx.fillRect(pa.x, pa.y, 2, 2)
            }
            ctx.globalAlpha = 1
        }
        const projRoad = (dy) => ({ y: yAt(Math.min(1, dy / LOOK)), k: kAt(Math.min(1, dy / LOOK)) * Z })

        const shadow = (cx, cy, rx, ry) => {
            ctx.globalAlpha = 0.22; ctx.fillStyle = '#000'
            ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill()
            ctx.globalAlpha = 1
        }

        const drawProp = (p, P) => {
            if (p.kind === 'house') {
                // the house line hugs the kerb (#10723 art pass): the 1989
                // street is houses-behind-the-sidewalk, not houses adrift in
                // the field. Visual x only — the sim knows side and s, never x.
                const [hx, hy, k] = proj(p.side * 70, p.dy)
                const w = 38 * k, hh = 30 * k
                shadow(hx, hy + 1 * k, w * 0.58, 3 * k)
                const pal = P.wall[Math.abs(Math.round(p.s / 60)) % P.wall.length]
                const pal2 = P.wall2[Math.abs(Math.round(p.s / 60)) % P.wall2.length]
                ctx.fillStyle = pal
                ctx.fillRect(hx - w / 2, hy - hh, w, hh)
                // clapboard siding (#13519 art pass, ART.md Rule 3 — texture,
                // not flat fills): a shadow line every quarter wall so the
                // facade reads as wood siding, not one blank slab
                ctx.fillStyle = 'rgba(0,0,0,0.16)'
                for (let f = 0.25; f <= 0.76; f += 0.25) ctx.fillRect(hx - w / 2, hy - hh * f, w, Math.max(0.8, 0.7 * k))
                // sun-chased wall: a shaded right edge against the light side
                ctx.globalAlpha = 0.3
                ctx.fillStyle = '#000'
                ctx.fillRect(hx + w / 2 - 2.4 * k, hy - hh, 2.4 * k, hh)
                ctx.globalAlpha = 1
                ctx.fillStyle = pal2
                ctx.fillRect(hx - w / 2, hy - hh * 0.45, w / 3, hh * 0.45)
                // eave shadow under the roofline and a foundation band at the
                // foot, so the wall stops reading as one flat blank slab
                ctx.fillStyle = 'rgba(0,0,0,0.22)'
                ctx.fillRect(hx - w / 2, hy - hh, w, 2.2 * k)
                ctx.fillStyle = pal2
                ctx.fillRect(hx - w / 2, hy - 2.4 * k, w, 2.4 * k)
                // chimney rising from the roof slope (painted before the roof
                // triangle so the half inside it is hidden by the fill)
                ctx.fillStyle = P.roof
                ctx.fillRect(hx - w * 0.32, hy - hh - 8 * k, 3.2 * k, 9 * k)
                ctx.fillStyle = 'rgba(255,255,255,0.25)'
                ctx.fillRect(hx - w * 0.32 - 0.7 * k, hy - hh - 9.2 * k, 4.6 * k, 1.4 * k)
                ctx.fillStyle = P.roof
                ctx.beginPath(); ctx.moveTo(hx - w / 2 - 3 * k, hy - hh); ctx.lineTo(hx, hy - hh - 11 * k); ctx.lineTo(hx + w / 2 + 3 * k, hy - hh); ctx.closePath(); ctx.fill()
                // shingle courses (#13519): two shadow lines clipped to the
                // roof slope, so the triangle stops reading as flat paper
                ctx.save()
                ctx.beginPath(); ctx.moveTo(hx - w / 2 - 3 * k, hy - hh); ctx.lineTo(hx, hy - hh - 11 * k); ctx.lineTo(hx + w / 2 + 3 * k, hy - hh); ctx.closePath(); ctx.clip()
                ctx.fillStyle = 'rgba(0,0,0,0.24)'
                ctx.fillRect(hx - w / 2 - 3 * k, hy - hh - 7.4 * k, w + 6 * k, Math.max(0.8, 1 * k))
                ctx.fillRect(hx - w / 2 - 3 * k, hy - hh - 3.7 * k, w + 6 * k, Math.max(0.8, 1 * k))
                ctx.restore()
                // ridge cap catching the light along the apex
                ctx.fillStyle = 'rgba(255,255,255,0.3)'
                ctx.fillRect(hx - 2.4 * k, hy - hh - 11 * k, 4.8 * k, 1.4 * k)
                ctx.fillStyle = P.door
                ctx.fillRect(hx - 3 * k - p.side * 5 * k, hy - 9 * k, 6 * k, 9 * k)
                ctx.fillStyle = P.win
                ctx.fillRect(hx - w * 0.32, hy - hh * 0.75, 5 * k, 5 * k)
                ctx.fillRect(hx + w * 0.12, hy - hh * 0.75, 5 * k, 5 * k)
                // lit rim on the top edge of each window
                ctx.fillStyle = 'rgba(255,255,255,0.45)'
                ctx.fillRect(hx - w * 0.32, hy - hh * 0.75, 5 * k, 1.2 * k)
                ctx.fillRect(hx + w * 0.12, hy - hh * 0.75, 5 * k, 1.2 * k)
                // mullion cross on each pane, a knob on the door, a step at
                // the doorstep — the small reads that make a house a house
                ctx.fillStyle = 'rgba(0,0,0,0.3)'
                ctx.fillRect(hx - w * 0.32 + 2.1 * k, hy - hh * 0.75, 0.8 * k, 5 * k)
                ctx.fillRect(hx - w * 0.32, hy - hh * 0.75 + 2.1 * k, 5 * k, 0.8 * k)
                ctx.fillRect(hx + w * 0.12 + 2.1 * k, hy - hh * 0.75, 0.8 * k, 5 * k)
                ctx.fillRect(hx + w * 0.12, hy - hh * 0.75 + 2.1 * k, 5 * k, 0.8 * k)
                // a smashed window (#12718): the paper that broke it left a dark
                // hole with jagged glass still in the frame — two cracked panes
                // read at play scale, distinct from any live house's lit rims
                if (p.broken) {
                    ctx.fillStyle = '#0e1216'
                    ctx.fillRect(hx - w * 0.32, hy - hh * 0.75, 5 * k, 5 * k)
                    ctx.fillRect(hx + w * 0.12, hy - hh * 0.75, 5 * k, 5 * k)
                    ctx.strokeStyle = 'rgba(207,227,255,0.85)'
                    ctx.lineWidth = Math.max(0.5, 0.45 * k)
                    ctx.beginPath()
                    for (const wx of [hx - w * 0.32, hx + w * 0.12]) {
                        ctx.moveTo(wx + 0.5 * k, hy - hh * 0.75 + 0.5 * k)
                        ctx.lineTo(wx + 4.5 * k, hy - hh * 0.75 + 4.5 * k)
                        ctx.moveTo(wx + 4.5 * k, hy - hh * 0.75 + 0.5 * k)
                        ctx.lineTo(wx + 0.5 * k, hy - hh * 0.75 + 4.5 * k)
                        ctx.moveTo(wx + 2.5 * k, hy - hh * 0.75 + 0.5 * k)
                        ctx.lineTo(wx + 1.4 * k, hy - hh * 0.75 + 3.4 * k)
                    }
                    ctx.stroke()
                }
                ctx.fillStyle = P.stripe
                ctx.fillRect(hx - 3 * k - p.side * 5 * k + 4.2 * k, hy - 5 * k, 1.2 * k, 1.2 * k)
                ctx.fillStyle = P.kerb
                ctx.fillRect(hx - 4.5 * k - p.side * 5 * k, hy - 1.2 * k, 9 * k, 1.2 * k)
                // the mailbox (#12827 gap 2) stands at the kerb BETWEEN door
                // and road, but at its OWN s-offset — the visible box sits
                // dead-centre on the mailbox window [s-mbOff-mbWin,
                // s-mbOff+mbWin], so what you see is what you can hit early.
                // Want houses only: the box is where the paper was ordered,
                // and the breakage houses keep their pure door grammar. The
                // flag-rise is the beat's anchor for EITHER delivery, so it
                // gets a readable body (#10723: at 7px the flag pop was
                // invisible at play scale)
                if (p.want) {
                    const [mx, my, mk] = proj(p.side * 60, p.dy - CFG.mbOff)
                    ctx.fillStyle = P.door
                    ctx.fillRect(mx - 1.2 * mk, my - 11 * mk, 2.4 * mk, 11 * mk)
                    ctx.fillStyle = P.box
                    ctx.fillRect(mx - 4.5 * mk, my - 16 * mk, 9 * mk, 6 * mk)
                    ctx.fillStyle = 'rgba(255,255,255,0.35)'
                    ctx.fillRect(mx - 4.5 * mk, my - 16 * mk, 9 * mk, 1.2 * mk)
                    if (p.done) { ctx.fillStyle = '#e8443a'; ctx.fillRect(mx + 3 * mk, my - 23 * mk, 2 * mk, 7 * mk) }
                    else { ctx.fillStyle = P.kerb; ctx.fillRect(mx + 3 * mk, my - 16.8 * mk, 4 * mk, 1.8 * mk) }
                }
                // the want sign (#10816 scout find — the original's whole
                // economy): a yard board for houses that ordered the paper.
                // It stands past the hedges where the road reads it, and it
                // leaves the moment the house becomes a subscriber. Colours
                // sit >24 RGB from P.grass in every theme, so the #186
                // banding gate skips them like the hedge/flower keys.
                if (p.want && !p.sub) {
                    const [gx, gy, gk] = proj(p.side * 80, p.dy + 3)
                    ctx.fillStyle = '#4a3222'
                    ctx.fillRect(gx - 0.8 * gk, gy - 9 * gk, 1.6 * gk, 9 * gk)
                    ctx.fillStyle = '#f2ead8'
                    ctx.fillRect(gx - 5 * gk, gy - 16 * gk, 10 * gk, 7.5 * gk)
                    ctx.fillStyle = 'rgba(255,255,255,0.5)'
                    ctx.fillRect(gx - 5 * gk, gy - 16 * gk, 10 * gk, 1 * gk)
                    ctx.fillStyle = '#d43a2f'
                    ctx.fillRect(gx - 3 * gk, gy - 14.2 * gk, 6 * gk, 4.2 * gk)
                }
            } else if (p.kind === 'tree') {
                const [tx, ty, k] = proj(p.side * 66, p.dy)
                // every tree its own face: scale, trunk height, lobe spread and
                // a foliage step (sun-lit / plain / shaded) seeded from the
                // street position — the clump was clone-stamped at a rigid 90u
                // pitch, one green, one size (#9697 art pass)
                const t1 = treeRand(p.s), t2 = treeRand(p.s + 7.3), t3 = treeRand(p.s + 13.1), t4 = treeRand(p.s + 29.7)
                const sc = 0.8 + t1 * 0.45
                const th = 13 + t2 * 6
                const spread = 4.2 + t3 * 2.2
                shadow(tx, ty + 1 * k, 8 * k * sc, 2.4 * k * sc)
                ctx.fillStyle = P.trunk; ctx.fillRect(tx - 2 * k, ty - th * k, 4 * k, th * k)
                // a three-lobe clump, not a lollipop: side lobes, main lobe,
                // a highlight fleck and a dark underside for volume
                ctx.fillStyle = P.tree
                ctx.beginPath(); ctx.arc(tx - spread * k, ty - (th + 1) * k, 7 * k * sc, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.arc(tx + spread * k, ty - (th + 1) * k, 6.4 * k * sc, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.arc(tx, ty - (th + 5) * k, 9 * k * sc, 0, Math.PI * 2); ctx.fill()
                // foliage step as alpha over the stage green: the palette keeps
                // its hue, the tree gets one of three light reads
                if (t4 > 0.66) { ctx.globalAlpha = 0.16; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(tx - spread * k, ty - (th + 1) * k, 7 * k * sc, 0, Math.PI * 2); ctx.fill() }
                else if (t4 < 0.33) { ctx.globalAlpha = 0.16; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(tx + spread * k, ty - (th + 1) * k, 6.4 * k * sc, 0, Math.PI * 2); ctx.fill() }
                ctx.globalAlpha = 1
                ctx.fillStyle = P.treeHi
                ctx.beginPath(); ctx.arc(tx - 2.5 * k * sc, ty - (th + 8) * k, 3.2 * k * sc, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = 0.3
                ctx.fillStyle = '#000'
                ctx.beginPath(); ctx.arc(tx, ty - (th - 0.2) * k, 6.2 * k * sc, 0, Math.PI); ctx.fill()
                ctx.globalAlpha = 1
            } else if (p.kind === 'lamp') {
                // #12827 finding 5: a night street lamp — dark post at the
                // kerb, arm reaching over the road edge, lit head with the
                // same Bayer-dithered halo grammar as the moon, and a faint
                // pool of light on the asphalt. Rects + the cached halo
                // sprite only; night palettes carry the keys, day never
                // reaches this branch.
                const [lx, ly, k] = proj(p.side * 59, p.dy)
                const ph = 30 * k                                  // post height
                const ax = lx - p.side * 5 * k                    // head x (over the road edge)
                const hy = ly - ph                                // head y (post top)
                // light pool under the head, on the ground
                ctx.globalAlpha = 0.15; ctx.fillStyle = P.lampHead
                ctx.fillRect(ax - 8 * k, ly - 1.2 * k, 16 * k, 2.4 * k)
                ctx.globalAlpha = 0.1; ctx.fillRect(ax - 4 * k, ly - 0.8 * k, 8 * k, 1.6 * k)
                ctx.globalAlpha = 1
                // halo, then post and arm, then the lit head on top
                const hr = 11 * k
                ctx.drawImage(sunHalo(P.lampHead), ax - hr, hy - hr, hr * 2, hr * 2)
                ctx.fillStyle = P.lampPost
                ctx.fillRect(lx - 1 * k, hy, 2 * k, ph)            // post
                ctx.fillRect(Math.min(lx, ax) - 1 * k, hy, 5 * k + 2 * k, 1.4 * k) // arm
                ctx.fillRect(lx - 2.4 * k, ly - 1.2 * k, 4.8 * k, 1.2 * k)         // base
                ctx.fillStyle = P.lampHead
                ctx.fillRect(ax - 2 * k, hy - 1.4 * k, 4 * k, 2.6 * k)             // head
                ctx.fillStyle = P.lampPost
                ctx.fillRect(ax - 2.4 * k, hy + 1.2 * k, 4.8 * k, 0.8 * k)         // shield lip
            } else if (p.kind === 'crate') {
                const [cx, cy, k] = proj(p.x, p.dy)
                shadow(cx, cy + 1 * k, (p.w + 4) * k, 2.6 * k)
                ctx.fillStyle = '#8a8f98'
                ctx.fillRect(cx - (p.w + 4) * k, cy - 11 * k, (p.w + 4) * 2 * k, 11 * k)
                ctx.fillStyle = '#5a5f68'
                ctx.fillRect(cx - p.w * k, cy - 4 * k, p.w * 2 * k, 3 * k)
            } else if (p.kind === 'dog') {
                const [dx, dy, k] = proj(p.x, p.dy)
                const headSide = p.x >= 0 ? 1 : -1
                shadow(dx, dy + 0.5 * k, 8 * k, 2 * k)
                ctx.fillStyle = '#a8712e'
                ctx.fillRect(dx - 7 * k, dy - 6 * k, 14 * k, 5 * k)
                ctx.fillRect(dx + (headSide > 0 ? 5 : -9) * k, dy - 9 * k, 4 * k, 4 * k)
                ctx.fillStyle = '#6b4519'
                ctx.fillRect(dx - 6 * k, dy - 1 * k, 2 * k, 2 * k)
                ctx.fillRect(dx + 4 * k, dy - 1 * k, 2 * k, 2 * k)
                // a lighter belly, a tail notch at the back, an ear on the head
                ctx.fillStyle = '#c99e6a'
                ctx.fillRect(dx - 7 * k, dy - 2.8 * k, 14 * k, 1.5 * k)
                ctx.fillStyle = '#6b4519'
                ctx.fillRect(dx + (headSide > 0 ? -9.6 : 7.4) * k, dy - 5.4 * k, 1.7 * k, 2.6 * k)
                ctx.fillRect(dx + (headSide > 0 ? 5.6 : -8.6) * k, dy - 10.2 * k, 1.5 * k, 1.5 * k)
            } else if (p.kind === 'rider') {
                // #12827 gap 1: a kid on a skateboard mid-sweep. Our own art
                // (docs/ART.md): rects only, the same pixel language as the dog
                // and the crate, at the same proj() scale. The bright shirt is
                // the read at distance; the dark deck is the tell up close.
                const [rx, ry, k] = proj(p.x, p.dy)
                const dir = p.side >= 0 ? -1 : 1                 // rolls side*60 → -side*60
                shadow(rx, ry + 0.5 * k, 9 * k, 2 * k)
                ctx.fillStyle = '#20242c'                        // deck + wheels
                ctx.fillRect(rx - 8 * k, ry - 2.4 * k, 16 * k, 1.6 * k)
                ctx.fillRect(rx - 6 * k, ry - 1 * k, 2.4 * k, 1.4 * k)
                ctx.fillRect(rx + 3.6 * k, ry - 1 * k, 2.4 * k, 1.4 * k)
                ctx.fillStyle = '#3d5a80'                        // legs, jeans
                ctx.fillRect(rx - 3.4 * k, ry - 6.2 * k, 2.6 * k, 4 * k)
                ctx.fillRect(rx + 0.8 * k, ry - 6.2 * k, 2.6 * k, 4 * k)
                ctx.fillStyle = '#e8c170'                        // shirt — bright on asphalt
                ctx.fillRect(rx - 4 * k, ry - 12.2 * k, 8 * k, 6.2 * k)
                ctx.fillStyle = '#d9a066'                        // head
                ctx.fillRect(rx - 2.6 * k, ry - 16.6 * k, 5.2 * k, 4.6 * k)
                ctx.fillStyle = '#b03a30'                        // cap, bill toward the sweep
                ctx.fillRect(rx - 3 * k, ry - 17.8 * k, 6 * k, 1.8 * k)
                ctx.fillRect(rx + (dir > 0 ? 3 : -5.4) * k, ry - 17 * k, 2.4 * k, 1 * k)
            } else if (p.kind === 'tire') {
                // #12827: a rolling tire coming DOWN the street at the boy —
                // the one hazard that moves along the street, not across it.
                // Our own art (docs/ART.md): rects only, the same pixel
                // language as the cart and the crate, at the same proj()
                // scale. A stepped dark silhouette is the read at distance
                // (on IRON HILL's night asphalt); the bright hub and the
                // tread notches catching light are the tell up close.
                const [tx, ty, k] = proj(p.x, p.dy)
                shadow(tx, ty + 0.5 * k, 8 * k, 2.2 * k)
                ctx.fillStyle = '#141821'                        // the tire body, stepped round
                ctx.fillRect(tx - 7 * k, ty - 4 * k, 14 * k, 4.4 * k)
                ctx.fillRect(tx - 6 * k, ty - 9 * k, 12 * k, 5 * k)
                ctx.fillRect(tx - 4.5 * k, ty - 12 * k, 9 * k, 3 * k)
                ctx.fillStyle = '#3a4150'                        // tread notches catching light
                ctx.fillRect(tx - 5.6 * k, ty - 11.4 * k, 2 * k, 1.4 * k)
                ctx.fillRect(tx + 3.6 * k, ty - 11.4 * k, 2 * k, 1.4 * k)
                ctx.fillRect(tx - 6.6 * k, ty - 6.6 * k, 2 * k, 1.4 * k)
                ctx.fillRect(tx + 4.6 * k, ty - 6.6 * k, 2 * k, 1.4 * k)
                ctx.fillStyle = '#c9c2ae'                        // the hub — the bright read
                ctx.fillRect(tx - 2.2 * k, ty - 8.6 * k, 4.4 * k, 4.4 * k)
                ctx.fillStyle = '#20242c'                        // axle, dead center
                ctx.fillRect(tx - 0.9 * k, ty - 7.3 * k, 1.8 * k, 1.8 * k)
            } else if (p.kind === 'mower') {
                // #12827 family four: the lawn mower walking its lateral band —
                // the machine that mows whether or not the boy is there. Our
                // own art (docs/ART.md): rects only, the same pixel language as
                // the tire at the same proj() scale. The bright deck housing is
                // the read at distance (the same bright read the tire's hub
                // makes); the dark engine block and the exhaust stack are the
                // tell up close. The blade skirt sits darkest under the deck —
                // that's the part that reaches the kerb.
                const [mx, my, k] = proj(p.x, p.dy)
                shadow(mx, my + 0.5 * k, 8 * k, 2.2 * k)
                ctx.fillStyle = '#141821'                        // blade skirt + wheels, darkest
                ctx.fillRect(mx - 8 * k, my - 2.6 * k, 16 * k, 2.6 * k)
                ctx.fillStyle = '#d8542f'                        // the deck — the bright read at distance
                ctx.fillRect(mx - 7 * k, my - 7 * k, 14 * k, 4.4 * k)
                ctx.fillStyle = '#f0e6cf'                        // deck stripe catching light
                ctx.fillRect(mx - 7 * k, my - 6.2 * k, 14 * k, 1.2 * k)
                ctx.fillStyle = '#20242c'                        // the engine block — the close tell
                ctx.fillRect(mx - 3.4 * k, my - 11 * k, 6.8 * k, 4 * k)
                ctx.fillStyle = '#3a4150'                        // exhaust stack + handlebar crossbar
                ctx.fillRect(mx + 1.4 * k, my - 13.4 * k, 1.8 * k, 2.6 * k)
                ctx.fillRect(mx - 5 * k, my - 12.2 * k, 10 * k, 1.2 * k)
            } else if (p.kind === 'car') {
                // #12827 family five: the oncoming car — the fastest hazard on
                // the roster, coming straight at the boy down his own street.
                // Our own art (docs/ART.md): rects only, the same pixel language
                // as the tire at the same proj() scale. The FRONT VIEW is the
                // read at distance: two bright headlights over a dark grille —
                // no other hazard carries two bright dots. The bumper and hood
                // catching light are the tell up close, with the horn's second
                // stage carrying the same warning in sound.
                const [cx, cy, k] = proj(p.x, p.dy)
                shadow(cx, cy + 0.5 * k, 10 * k, 2.4 * k)
                ctx.fillStyle = '#141821'                        // the body — bumper block, then cabin
                ctx.fillRect(cx - 10 * k, cy - 5 * k, 20 * k, 5.4 * k)
                ctx.fillRect(cx - 8.6 * k, cy - 10 * k, 17.2 * k, 5 * k)
                ctx.fillStyle = '#20242c'                        // windshield — the dark band over the hood
                ctx.fillRect(cx - 7 * k, cy - 9.4 * k, 14 * k, 3.2 * k)
                ctx.fillStyle = '#f5e9c8'                        // the headlights — the bright read at distance
                ctx.fillRect(cx - 8.2 * k, cy - 4.2 * k, 3.6 * k, 2.4 * k)
                ctx.fillRect(cx + 4.6 * k, cy - 4.2 * k, 3.6 * k, 2.4 * k)
                ctx.fillStyle = '#3a4150'                        // grille between the lights, bumper under them
                ctx.fillRect(cx - 3.8 * k, cy - 3.9 * k, 7.6 * k, 1.8 * k)
                ctx.fillRect(cx - 10 * k, cy - 1.7 * k, 20 * k, 1.7 * k)
            } else if (p.kind === 'drunk') {
                // #12827 family six: the drunkard — the pedestrian mid-stagger,
                // the only hazard that walks the street on his own clock. Our own
                // art (docs/ART.md): rects only, the same pixel language as the
                // rider. The read is the SWAY — a shirted figure leaning off his
                // feet, arms out, a bottle in one hand. The wobble below is
                // RENDER-ONLY; the sim's stagger (walk / pause) is the law.
                const [gx, gy, gk] = proj(p.x, p.dy)
                const sway = Math.sin(p.tick * 0.3) * 1.5 * gk
                shadow(gx + sway, gy + 0.5 * gk, 5 * gk, 2 * gk)
                ctx.fillStyle = '#4a5568'                        // trousers, planted under the lean
                ctx.fillRect(gx - 2 * gk + sway * 0.5, gy - 5 * gk, 4 * gk, 5 * gk)
                ctx.fillStyle = '#7a9e7a'                        // the shirt — a green he never stands straight in
                ctx.fillRect(gx - 2.4 * gk + sway, gy - 12 * gk, 4.8 * gk, 7 * gk)
                ctx.fillStyle = '#d9a066'                        // head, lolling with the sway
                ctx.fillRect(gx - 1.8 * gk + sway, gy - 15.4 * gk, 3.6 * gk, 3.4 * gk)
                ctx.fillStyle = '#c9c2ae'                        // the bottle — the tell, out from his body
                ctx.fillRect(gx + 2.6 * gk + sway, gy - 9.5 * gk, 1.6 * gk, 3 * gk)
            } else if (p.kind === 'bundle') {
                // the route's paper resupply (#12763): a tied stack of papers
                // standing on the walk between doorways — cream sheets in the
                // light, a shaded bottom sheet, the red strap that ties it.
                // Our own drawing (docs/ART.md): rects only, the same pixel
                // language as the crate and the dog, at the same proj() scale.
                const [bx, by, bk] = proj(p.x, p.dy)
                shadow(bx, by + 0.8 * bk, 7.5 * bk, 2.2 * bk)
                ctx.fillStyle = '#c9c2ae'
                ctx.fillRect(bx - 6.5 * bk, by - 3.4 * bk, 13 * bk, 3.4 * bk)
                ctx.fillStyle = '#8f8878'
                ctx.fillRect(bx - 6 * bk, by - 4.2 * bk, 12 * bk, 0.8 * bk)
                ctx.fillStyle = '#f2ead8'
                ctx.fillRect(bx - 6 * bk, by - 6.8 * bk, 12 * bk, 2.6 * bk)
                ctx.fillStyle = '#fbf6ea'
                ctx.fillRect(bx - 5.2 * bk, by - 7.8 * bk, 10.4 * bk, 1.2 * bk)
                ctx.fillStyle = '#b03a30'
                ctx.fillRect(bx - 1.7 * bk, by - 8.2 * bk, 3.4 * bk, 8.2 * bk)
                ctx.fillStyle = 'rgba(255,255,255,0.35)'
                ctx.fillRect(bx - 1.7 * bk, by - 8.2 * bk, 3.4 * bk, 1 * bk)
            } else if (p.kind === 'cart') {
                const [cx, cy, k] = proj(p.x, p.dy)
                shadow(cx, cy + 1 * k, 14 * k, 3 * k)
                ctx.fillStyle = P.cart
                ctx.fillRect(cx - 14 * k, cy - 9 * k, 28 * k, 8 * k)
                // sunlit top rim on the hood line
                ctx.fillStyle = 'rgba(255,255,255,0.2)'
                ctx.fillRect(cx - 14 * k, cy - 9 * k, 28 * k, 1.1 * k)
                // paper stack peeking out of the hood
                ctx.fillStyle = '#f5f2e8'
                for (let i = 0; i < 3; i++) ctx.fillRect(cx - 9.4 * k + i * 3 * k, cy - 13.6 * k, 2 * k, 1.5 * k)
                ctx.fillStyle = '#20242c'
                ctx.fillRect(cx - 11 * k, cy - 12 * k, 10 * k, 4 * k)
                // dark axle line between the wheels
                ctx.fillStyle = '#141821'
                ctx.fillRect(cx - 11 * k, cy - 3.4 * k, 22 * k, 1.2 * k)
                ctx.fillStyle = '#20242c'
                ctx.fillRect(cx - 12 * k, cy - 1 * k, 5 * k, 2 * k)
                ctx.fillRect(cx + 7 * k, cy - 1 * k, 5 * k, 2 * k)
            } else if (p.kind === 'ramp') {
                // #12724 the launch kicker: a wedge whose face rises with
                // DEPTH (the boy rides it away from the camera) — near edge
                // on the road, far edge lifted. The lit top face is the ride;
                // the sim's launch band is |s-r.s|<=6, w across the road.
                const [rx0, ry0, rk0] = proj(p.x, Math.max(0, p.dy - 6))
                const [rx1, ry1, rk1] = proj(p.x, p.dy + 6)
                const rw0 = p.w * rk0, rw1 = p.w * rk1, rh = 9 * rk1
                ctx.fillStyle = '#a8793e'                 // the wedge body
                ctx.beginPath()
                ctx.moveTo(rx0 - rw0 / 2, ry0)
                ctx.lineTo(rx0 + rw0 / 2, ry0)
                ctx.lineTo(rx1 + rw1 / 2, ry1 - rh)
                ctx.lineTo(rx1 - rw1 / 2, ry1 - rh)
                ctx.closePath()
                ctx.fill()
                ctx.fillStyle = '#e8c987'                 // the lit riding face
                ctx.beginPath()
                ctx.moveTo(rx0 - rw0 / 2, ry0)
                ctx.lineTo(rx0 + rw0 / 2, ry0)
                ctx.lineTo(rx0 + rw0 / 2, ry0 - 1.6 * rk0)
                ctx.lineTo(rx0 - rw0 / 2, ry0 - 1.6 * rk0)
                ctx.closePath()
                ctx.fill()
                ctx.fillStyle = 'rgba(20,24,33,0.4)'      // the near lip, in shade
                ctx.fillRect(rx0 - rw0 / 2, ry0 - 0.6 * rk0, rw0, 0.6 * rk0)
            } else if (p.kind === 'barrier') {
                // #12724 the hurdle: a striped board on two legs. Clear it
                // with air (y >= h) or the day ends — no life is spent.
                const [bx2, by2, bk2] = proj(p.x, p.dy)
                const bw = p.w * bk2, bh = p.h * bk2
                shadow(bx2, by2 + 1 * bk2, bw / 2, 1.8 * bk2)
                const stripes = Math.max(4, Math.round(p.w / 20))
                const sw = bw / stripes
                for (let i = 0; i < stripes; i++) {
                    ctx.fillStyle = i % 2 ? '#d43a2f' : '#f5f2e8'
                    ctx.fillRect(bx2 - bw / 2 + i * sw, by2 - bh, sw + 0.4, bh * 0.55)
                }
                ctx.fillStyle = 'rgba(20,24,33,0.35)'     // board underside shade
                ctx.fillRect(bx2 - bw / 2, by2 - bh * 0.45 - 1, bw, 1)
                ctx.fillStyle = '#20242c'                 // legs
                ctx.fillRect(bx2 - bw / 2 + 1 * bk2, by2 - bh * 0.45, 1.6 * bk2, bh * 0.45)
                ctx.fillRect(bx2 + bw / 2 - 2.6 * bk2, by2 - bh * 0.45, 1.6 * bk2, bh * 0.45)
            } else if (p.kind === 'target') {
                // #12724 the paper target: a bull's-eye on a low post — the
                // paper's own flight line (a few px above the road) passes
                // right through the face. Struck papers vanish; the post
                // stays up, the lesson doesn't need twice telling.
                const [tx2, ty2, tk2] = proj(p.x, p.dy)
                const tw = Math.max(5, p.w * tk2 * 0.7)
                ctx.fillStyle = '#6b4519'
                ctx.fillRect(tx2 - 0.8 * tk2, ty2 - 5 * tk2, 1.6 * tk2, 5 * tk2)
                const fy2 = ty2 - 7.5 * tk2
                ctx.fillStyle = '#f5f2e8'
                ctx.fillRect(tx2 - tw / 2, fy2 - tw / 2, tw, tw)
                ctx.fillStyle = '#d43a2f'
                ctx.beginPath(); ctx.arc(tx2, fy2, tw * 0.32, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#f5f2e8'
                ctx.beginPath(); ctx.arc(tx2, fy2, tw * 0.13, 0, Math.PI * 2); ctx.fill()
            } else if (p.kind === 'finish') {
                // #12724 the finish gate: two posts and a checkered strip —
                // the course ends where the strip is, the clock is generous.
                const [fx2, fy2, fk2] = proj(0, p.dy)
                const gw = 64 * fk2, gh = 24 * fk2
                ctx.fillStyle = '#20242c'
                ctx.fillRect(fx2 - gw / 2, fy2 - gh, 2.4 * fk2, gh)
                ctx.fillRect(fx2 + gw / 2 - 2.4 * fk2, fy2 - gh, 2.4 * fk2, gh)
                const cw = (gw - 4.8 * fk2) / 8
                for (let i = 0; i < 8; i++) {
                    ctx.fillStyle = i % 2 ? '#141821' : '#f5f2e8'
                    ctx.fillRect(fx2 - gw / 2 + 2.4 * fk2 + i * cw, fy2 - gh, cw + 0.4, 5 * fk2)
                }
            }
            drawBanner() // #10856 gap 4: the headline rides over everything — it IS the reveal
        }

        // #10856 gap 4: the junction banner — an original headline strip that
        // rides in from the left, holds over the swapped street, and rides out
        // to the right. Paper stock, ink rules, monospace masthead: the game's
        // own voice, drawn last so the day/dusk/night swap reads as a beat
        // instead of a cut. Same deferred-definition shape as drawBoy: paint()
        // only runs from frame(), after the effect body has initialized this.
        const drawBanner = () => {
            if (banner <= 0) return
            const t = BANNER_LIFE - banner             // elapsed ticks
            if (t >= 86) return                        // already off the right edge
            let dx = 0
            if (t < 14) { const p = 1 - t / 14; dx = -W * p * p }         // slide in, easing out of the edge
            else if (t >= 72) { const p = (t - 72) / 14; dx = W * p * p } // slide out, easing into the edge
            const y = 94, h = 44
            ctx.save()
            ctx.translate(dx, 0)
            ctx.fillStyle = 'rgba(16,20,28,0.35)'      // drop shadow under the strip
            ctx.fillRect(0, y + 3, W, h)
            ctx.fillStyle = '#f5f2e8'                  // paper stock
            ctx.fillRect(0, y, W, h)
            ctx.fillStyle = '#1a1a1a'                  // masthead rules, top and bottom
            ctx.fillRect(0, y, W, 2)
            ctx.fillRect(0, y + h - 2, W, 2)
            ctx.fillStyle = 'rgba(26,26,26,0.45)'     // hairline under the top rule
            ctx.fillRect(0, y + 4, W, 1)
            ctx.fillStyle = 'rgba(26,26,26,0.3)'      // fold ticks near both ends
            ctx.fillRect(7, y + 8, 1, h - 16)
            ctx.fillRect(W - 8, y + 8, 1, h - 16)
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
            ctx.fillStyle = '#1a1a1a'
            ctx.font = 'bold 15px monospace'
            ctx.fillText(bannerHead || 'NEW PAPER', W / 2, y + 18) // #12724: the course banner carries its own masthead
            ctx.fillStyle = '#4a463c'                 // faded ink for the foot lines
            ctx.font = 'bold 8px monospace'
            ctx.fillText(bannerName, W / 2, y + 30)
            ctx.font = 'bold 7px monospace'
            ctx.fillText(bannerFoot, W / 2, y + 38)
            ctx.restore()
        }

        // #12807: the daily route map — the original's between-deliveries
        // street overview, drawn as the game's own paper voice widened to a
        // full sheet: newsprint stock, ink rules, fold ticks, monospace
        // masthead — and the day's street in the theme's light. Every glyph
        // is a rect (the #186 law), every number is read from routeMapFor —
        // the ride's own data — so the sheet cannot lie about the route. The
        // legend names the glyphs the street already draws: the yard sign,
        // the walk bundle, the wreck, the crossing cart, the dog.
        const paintMap = () => {
            const m = routeMapFor(mapDay)
            const P = PALETTES[m.theme]
            const ink = '#1a1a1a', faded = '#4a463c', stock = '#f5f2e8'
            ctx.save()
            // --- the sheet: stock, border rules, fold ticks ---
            ctx.fillStyle = stock; ctx.fillRect(0, 0, W, H)
            ctx.fillStyle = ink
            ctx.fillRect(0, 0, W, 2); ctx.fillRect(0, H - 2, W, 2)
            ctx.fillRect(0, 0, 2, H); ctx.fillRect(W - 2, 0, 2, H)
            ctx.fillStyle = 'rgba(26,26,26,0.3)'
            ctx.fillRect(7, 8, 1, H - 16); ctx.fillRect(W - 8, 8, 1, H - 16)
            // --- masthead: the day chip the HUD already names ---
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
            ctx.fillStyle = ink
            ctx.font = 'bold 13px monospace'
            ctx.fillText(`${m.dayName} · ${m.street}`, W / 2, 15)
            ctx.fillStyle = faded
            ctx.font = 'bold 7px monospace'
            ctx.fillText(`THE DAILY ROUTE · DAY ${m.day + 1} OF ${m.weekDays}`, W / 2, 27)
            ctx.fillStyle = 'rgba(26,26,26,0.45)'
            ctx.fillRect(14, 33, W - 28, 1)
            // --- the route strip: s runs left (the junction) to right (the end) ---
            const x0 = 14, span = W - 28
            const X = (s) => x0 + (s / m.len) * span
            const roadY = 71, roadH = 24, midY = roadY + roadH / 2
            // the world's own bands, flattened: house, walk, kerb, road
            ctx.fillStyle = P.walk
            ctx.fillRect(x0, 63, span, 6)
            ctx.fillRect(x0, 98, span, 6)
            ctx.fillStyle = P.kerb
            ctx.fillRect(x0, 69, span, 2)
            ctx.fillRect(x0, 96, span, 2)
            // road, edge lines, dashed centre stripe
            ctx.fillStyle = P.road; ctx.fillRect(x0, roadY, span, roadH)
            ctx.fillStyle = P.edge
            ctx.fillRect(x0, roadY, span, 1); ctx.fillRect(x0, roadY + roadH - 1, span, 1)
            ctx.fillStyle = P.stripe
            for (let dx = 0; dx < span - 6; dx += 10) ctx.fillRect(x0 + dx, midY - 1, 6, 2)
            // junction + end ticks
            ctx.fillStyle = ink
            ctx.fillRect(x0 - 1, roadY - 5, 2, roadH + 10)
            ctx.fillRect(x0 + span - 1, roadY - 5, 2, roadH + 10)
            // crossings: zebra bars across the road + the cart's entry tick on its side
            for (const c of m.crossings) {
                const cx = Math.round(X(c.s))
                ctx.fillStyle = P.edge
                ctx.fillRect(cx - 3, roadY + 2, 1, roadH - 4)
                ctx.fillRect(cx, roadY + 2, 1, roadH - 4)
                ctx.fillRect(cx + 3, roadY + 2, 1, roadH - 4)
                ctx.fillStyle = P.cart
                ctx.fillRect(cx - 2, c.from < 0 ? 67 : 96, 5, 3)
            }
            // wrecks on the road at their own lateral offset
            for (const c of m.crates) {
                const cx = Math.round(X(c.s))
                const cy = Math.round(midY + (c.x / 54) * 9)
                ctx.fillStyle = '#8a8f98'; ctx.fillRect(cx - 1, cy - 2, 3, 3)
                ctx.fillStyle = '#5a5f68'; ctx.fillRect(cx - 1, cy + 1, 3, 1)
            }
            // houses: roof on the outer edge, door facing the road; the want
            // houses carry the yard sign in the ride's own colours
            for (const h of m.houses) {
                const hx = Math.round(X(h.s))
                const left = h.side < 0
                ctx.fillStyle = P.wall[h.i % P.wall.length]
                ctx.fillRect(hx - 3, left ? 54 : 107, 6, 5)
                ctx.fillStyle = P.roof
                ctx.fillRect(hx - 3, left ? 52 : 112, 6, 2)
                ctx.fillStyle = P.door
                ctx.fillRect(hx - 1, left ? 59 : 105, 2, 2)
                if (h.want) {
                    // the board gets an ink frame — on the street it stands
                    // against grass; on the sheet paper-on-paper needs an edge
                    if (left) {
                        ctx.fillStyle = ink; ctx.fillRect(hx - 3, 44, 7, 5)
                        ctx.fillStyle = '#f2ead8'; ctx.fillRect(hx - 2, 45, 5, 3)
                        ctx.fillStyle = '#d43a2f'; ctx.fillRect(hx - 1, 46, 3, 1)
                        ctx.fillStyle = '#4a3222'; ctx.fillRect(hx, 48, 1, 3)
                    } else {
                        ctx.fillStyle = '#4a3222'; ctx.fillRect(hx, 115, 1, 3)
                        ctx.fillStyle = ink; ctx.fillRect(hx - 3, 117, 7, 5)
                        ctx.fillStyle = '#f2ead8'; ctx.fillRect(hx - 2, 118, 5, 3)
                        ctx.fillStyle = '#d43a2f'; ctx.fillRect(hx - 1, 119, 3, 1)
                    }
                }
            }
            // resupply bundles on the walks — cream sheets, shaded bottom, red strap
            for (const b of m.bundles) {
                const bx = Math.round(X(b.s))
                const by = b.side < 0 ? 64 : 99
                ctx.fillStyle = '#f2ead8'; ctx.fillRect(bx - 2, by, 4, 2)
                ctx.fillStyle = '#c9c2ae'; ctx.fillRect(bx - 2, by + 2, 4, 1)
                ctx.fillStyle = '#b03a30'; ctx.fillRect(bx, by - 1, 1, 4)
            }
            // dog lines waiting at their kerb side
            for (const d of m.dogs) {
                const dx = Math.round(X(d.s0))
                const dy = d.side < 0 ? 65 : 100
                ctx.fillStyle = '#a8712e'; ctx.fillRect(dx - 2, dy, 5, 2)
                ctx.fillStyle = '#6b4519'; ctx.fillRect(dx + (d.side < 0 ? 2 : -3), dy - 1, 2, 2)
            }
            // skateboarder triggers on the asphalt (#12827 gap 1)
            for (const r of m.riders) {
                const rx = Math.round(X(r.s))
                ctx.fillStyle = '#20242c'; ctx.fillRect(rx - 2, 81, 5, 1)   // deck
                ctx.fillStyle = '#e8c170'; ctx.fillRect(rx - 1, 77, 3, 3)   // the kid's bright shirt
            }
            // tire anchors on the asphalt (#12827) — same strip, the tire's own
            // glyph: a dark round body with the bright hub, like the street art
            for (const t of m.tires) {
                const tx = Math.round(X(t.s))
                ctx.fillStyle = '#141821'; ctx.fillRect(tx - 2, 78, 5, 5)   // the tire body
                ctx.fillStyle = '#c9c2ae'; ctx.fillRect(tx - 1, 79, 3, 3)   // the hub
                ctx.fillStyle = '#20242c'; ctx.fillRect(tx, 80, 1, 1)       // the axle
            }
            // mower bands on the asphalt (#12827 family four) — same strip, the
            // machine's own glyph: the band it walks as a thin bright line, the
            // machine itself as its bright deck on the line
            for (const mw of m.mowers) {
                const bx0 = Math.round(X(mw.x0)); const bx1 = Math.round(X(mw.x1))
                ctx.fillStyle = 'rgba(216,84,47,0.5)'; ctx.fillRect(bx0, 79, bx1 - bx0, 1)   // the band
                const mx = Math.round(X(mw.s))
                ctx.fillStyle = '#d8542f'; ctx.fillRect(mx - 2, 77, 5, 3)   // the deck
                ctx.fillStyle = '#20242c'; ctx.fillRect(mx - 1, 76, 3, 1)   // the engine block
            }
            // car anchors on the asphalt (#12827 family five) — same strip, the
            // car's own glyph: its lane as a short bright dash, the car itself
            // as a bright body with two headlight dots on the line
            for (const ca of m.cars) {
                const lx = Math.round(X(ca.x))
                ctx.fillStyle = 'rgba(245,233,200,0.5)'; ctx.fillRect(lx - 3, 79, 6, 1)   // the lane
                const mx = Math.round(X(ca.s))
                ctx.fillStyle = '#f5e9c8'; ctx.fillRect(mx - 2, 77, 5, 3)   // the body
                ctx.fillStyle = '#20242c'; ctx.fillRect(mx - 1, 78, 1, 1); ctx.fillRect(mx + 1, 78, 1, 1)   // the headlights
            }
            // drunkard anchors on the kerb (#12827 family six) — same strip, the
            // drunkard's own glyph: the kerb side he starts on as a small tick,
            // the figure as a swaying shirted dot above the line
            for (const dr of m.drunks) {
                const mx = Math.round(X(dr.s))
                const kx = dr.from > 0 ? 4 : -4
                ctx.fillStyle = 'rgba(122,158,122,0.6)'; ctx.fillRect(mx + kx - 1, 79, 2, 1)   // the kerb he starts on
                ctx.fillStyle = '#7a9e7a'; ctx.fillRect(mx - 1, 76, 3, 3)   // the figure
            }
            // distance ticks + the START label under the strip
            ctx.font = 'bold 6px monospace'
            ctx.fillStyle = 'rgba(26,26,26,0.55)'
            for (let s = 1000; s < m.len; s += 1000) {
                const tx = Math.round(X(s))
                ctx.fillRect(tx, 126, 1, 3)
                ctx.fillText(`${s / 1000}k`, tx, 133)
            }
            ctx.fillStyle = ink
            ctx.fillText('START', x0 + 11, 133)
            // --- the day's plan: the stack read against the wants ---
            ctx.fillStyle = 'rgba(26,26,26,0.45)'
            ctx.fillRect(14, 140, W - 28, 1)
            ctx.fillStyle = ink
            ctx.font = 'bold 8px monospace'
            ctx.fillText(`PAPERS ${m.papers} · WANTS ${m.wantCount} · SMASH ${m.smashCount}${gs.mult > 1 ? ` · ×${gs.mult} POINTS` : ''}`, W / 2, 150)
            // legend: the glyphs above, named
            ctx.font = 'bold 7px monospace'
            ctx.textAlign = 'left'
            ctx.fillStyle = ink; ctx.fillRect(29, 158, 7, 5)
            ctx.fillStyle = '#f2ead8'; ctx.fillRect(30, 159, 5, 3)
            ctx.fillStyle = '#d43a2f'; ctx.fillRect(31, 160, 3, 1)
            ctx.fillStyle = '#4a3222'; ctx.fillRect(32, 162, 1, 2)
            ctx.fillStyle = faded; ctx.fillText('SIGNED', 38, 161)
            ctx.fillStyle = '#f2ead8'; ctx.fillRect(96, 160, 4, 2)
            ctx.fillStyle = '#c9c2ae'; ctx.fillRect(96, 162, 4, 1)
            ctx.fillStyle = 'rgba(26,26,26,0.5)'; ctx.fillRect(96, 163, 4, 1)
            ctx.fillStyle = '#b03a30'; ctx.fillRect(98, 159, 1, 4)
            ctx.fillStyle = faded; ctx.fillText('RESUPPLY', 103, 161)
            ctx.fillStyle = '#8a8f98'; ctx.fillRect(170, 160, 4, 3)
            ctx.fillStyle = '#5a5f68'; ctx.fillRect(170, 163, 4, 1)
            ctx.fillStyle = faded; ctx.fillText('WRECK', 177, 161)
            ctx.fillStyle = P.cart; ctx.fillRect(62, 169, 5, 3)
            ctx.fillStyle = faded; ctx.fillText('CROSSING', 70, 171)
            ctx.fillStyle = '#a8712e'; ctx.fillRect(136, 170, 5, 2)
            ctx.fillStyle = '#6b4519'; ctx.fillRect(139, 169, 2, 2)
            ctx.fillStyle = faded; ctx.fillText('DOG', 144, 171)
            ctx.textAlign = 'center'
            // the course outcome, when the sheet came off a course end
            if (mapNote) {
                ctx.fillStyle = faded
                ctx.font = 'bold 7px monospace'
                ctx.fillText(mapNote, W / 2, 182)
            }
            // the fold prompt — blinking, the attract's own pulse
            ctx.globalAlpha = Math.floor(performance.now() / 480) % 2 === 0 ? 1 : 0.35
            ctx.fillStyle = ink
            ctx.font = 'bold 9px monospace'
            ctx.fillText('SPACE · TAP — RIDE', W / 2, 200)
            ctx.globalAlpha = 1
            ctx.restore()
        }

        // The original rides from BEHIND: one wheel, the rider's back, the
        // handlebars hidden behind him. The profile view was the "bike is
        // sideways" bug (#186). Lean tilts the whole figure; the rider bobs
        // at pedal rate while the wheel stays planted.
        const drawBoy = (bx, by, lean, hurt, drop = 0) => { // #12724 drop: the ground's distance below him — the shadow stays on the road while he flies
            ctx.save(); ctx.translate(bx, by)
            // #10856 gap 5: the grace finally shows — a soft shimmer while the
            // road can't touch him (stage-start grace and post-crash alike);
            // the hurt wobble owns the frame during a stun, so no shimmer there
            if (gs.inv > 0 && !hurt) ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(gs.tick * 0.25))
            const baseA = ctx.globalAlpha // the shimmer, if any, scales everything below
            // #10856 gap 3: mash is a pose, not just a speed — the boy pitches
            // forward into the crank and the bob deepens, so the effort reads
            // at a glance the way the original's mashing did. The hurt wobble
            // owns the frame during a stun; the pose yields to it.
            const mash = gs.pedal === 2 && !hurt ? 1 : 0
            if (hurt) ctx.rotate(Math.sin(gs.tick / 2) * 0.18)
            else ctx.rotate(lean * 0.12 + mash * 0.07)
            shadow(0, 1 + drop, 7 * Math.max(0.55, 1 - drop / 90), 2) // #12724: the shadow stays on the road, shrinking as he climbs
            const bob = Math.sin(gs.tick * 0.09 * (gs.pedal + 1)) * (0.7 + mash * 0.35)
            const ph = gs.tick * 0.09 * (gs.pedal + 1)
            // speed streaks flanking the wheel — they peek from behind the frame
            ctx.globalAlpha = baseA * 0.35
            ctx.strokeStyle = '#e8ecf2'
            ctx.lineWidth = 1.3
            ctx.beginPath()
            ctx.moveTo(-11, -2.4); ctx.lineTo(-5.5, -2.4)
            ctx.moveTo(5.5, -2.4); ctx.lineTo(11, -2.4)
            ctx.moveTo(-10, -0.2); ctx.lineTo(-4.6, -0.2)
            ctx.moveTo(4.6, -0.2); ctx.lineTo(10, -0.2)
            ctx.stroke()
            ctx.globalAlpha = baseA
            // Every part gets a 1px dark outline then an inset fill, and the
            // fills carry two value steps — the era's way of making a 20px
            // sprite read at a glance (QA #6266: the old pile of flat rects).
            const O = '#141821'
            // rear wheel, seen from behind: outlined sliver, hub, turning shine
            ctx.fillStyle = O
            ctx.fillRect(-3, -9, 6, 10)
            ctx.fillStyle = '#1c2027'
            ctx.fillRect(-2, -8, 4, 9)
            const shine = (gs.tick * 0.08) % 3.4
            ctx.fillStyle = '#c9ced6'
            ctx.fillRect(-1, -6 + shine, 2, 2.6)
            ctx.fillStyle = '#8d939d'
            ctx.fillRect(-1, -4.6, 2, 1.6)
            // pedal knob riding the crank to sell the ride
            const px = Math.sin(ph) * 4.5
            ctx.fillStyle = O
            ctx.fillRect(px - 2.1, -3.7, 4.2, 2.6)
            ctx.fillStyle = '#1c2027'
            ctx.fillRect(px - 1.6, -3.2, 3.2, 1.8)
            // red frame: outlined fender (shaded underside) plus the forks
            ctx.fillStyle = O
            ctx.fillRect(-5, -10, 10, 3.2)
            ctx.fillRect(-5.6, -7.6, 3.2, 5.6)
            ctx.fillRect(2.4, -7.6, 3.2, 5.6)
            ctx.fillStyle = '#e8443a'
            ctx.fillRect(-4.5, -9.5, 9, 2)
            ctx.fillStyle = '#b32b24'
            ctx.fillRect(-4.5, -8.1, 9, 0.9)
            ctx.fillStyle = '#e8443a'
            ctx.fillRect(-5, -7, 2, 4.6)
            ctx.fillRect(3, -7, 2, 4.6)
            // rider, back view: outlined torso, sun on the shoulders, shade at
            // the waist so the back has form instead of one flat blue slab
            ctx.fillStyle = O
            ctx.fillRect(-4.6, -17 + bob, 9.2, 10)
            ctx.fillStyle = '#2e6fd8'
            ctx.fillRect(-4, -16.4 + bob, 8, 8.8)
            ctx.fillStyle = '#4f8ae8'
            ctx.fillRect(-4, -16.4 + bob, 8, 2.4)
            ctx.fillStyle = '#1d4fa8'
            ctx.fillRect(-4, -9.6 + bob, 8, 2)
            // satchel at the hip, tucked under the arm: pages peek over the
            // bag lip, strap crosses the back; gone when the bundle is spent
            if (gs.papers > 0) {
                ctx.strokeStyle = '#5d3a20'
                ctx.lineWidth = 1.4
                ctx.beginPath()
                ctx.moveTo(-3.5, -15.6 + bob); ctx.lineTo(4.5, -10.6 + bob)
                ctx.stroke()
                ctx.fillStyle = '#f5f2e8'
                ctx.fillRect(4.8, -12.2 + bob, 3.4, 2.4)
                ctx.fillStyle = '#b9b4a4'
                ctx.fillRect(4.8, -11.6 + bob, 3.4, 0.5)
                ctx.fillRect(4.8, -10.9 + bob, 3.4, 0.5)
                ctx.fillStyle = O
                ctx.fillRect(4.2, -10.8 + bob, 4.6, 5)
                ctx.fillStyle = '#7a4a28'
                ctx.fillRect(4.6, -10.4 + bob, 3.8, 4.2)
                ctx.fillStyle = '#96603a'
                ctx.fillRect(4.6, -10.4 + bob, 3.8, 1.2)
            }
            // arms bent to the hidden bars: sleeve out from the shoulder,
            // skin forearm angled in, both outlined
            ctx.fillStyle = O
            ctx.fillRect(-7, -16.2 + bob, 3.4, 4.4)
            ctx.fillRect(3.6, -16.2 + bob, 3.4, 4.4)
            ctx.fillStyle = '#2e6fd8'
            ctx.fillRect(-6.5, -15.7 + bob, 2.5, 3.5)
            ctx.fillRect(4, -15.7 + bob, 2.5, 3.5)
            ctx.fillStyle = O
            ctx.fillRect(-6.1, -12.8 + bob, 2.8, 3.6)
            ctx.fillRect(3.3, -12.8 + bob, 2.8, 3.6)
            ctx.fillStyle = '#e8b088'
            ctx.fillRect(-5.6, -12.3 + bob, 1.9, 2.7)
            ctx.fillRect(3.7, -12.3 + bob, 1.9, 2.7)
            // head with ears, then the cap: crown overhangs the head a half
            // pixel each side, darker band at the strap, one highlight on top
            ctx.fillStyle = O
            ctx.fillRect(-3.6, -21.2 + bob, 7.2, 5.6)
            ctx.fillStyle = '#e8b088'
            ctx.fillRect(-3, -20.6 + bob, 6, 4.6)
            ctx.fillStyle = '#e8b088'
            ctx.fillRect(-4, -19.2 + bob, 1, 1.7)
            ctx.fillRect(3, -19.2 + bob, 1, 1.7)
            ctx.fillStyle = '#c98d66'
            ctx.fillRect(-3, -16.9 + bob, 6, 0.9)
            ctx.fillStyle = O
            ctx.fillRect(-4, -23.6 + bob, 8, 3.8)
            ctx.fillStyle = '#e8443a'
            ctx.fillRect(-3.5, -23.1 + bob, 7, 2.9)
            ctx.fillStyle = '#b32b24'
            ctx.fillRect(-3.5, -21 + bob, 7, 1)
            ctx.fillStyle = '#ff6a5e'
            ctx.fillRect(-3, -22.7 + bob, 4, 0.9)
            ctx.restore()
        }

        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 90) return
            lastHud = now
            const h = hudRef.current
            // #12724: during the course the HUD re-labels — the stage pill
            // says the course, DOORS becomes TARGETS, PAPERS is endless, the
            // progress bar measures the course and a TIME chip appears.
            if (h.stage) h.stage.textContent = cg ? COURSE.name : `${DAYS[gs.day]} · ${STAGES[gs.si].name}` // #12798: the day chip — the week's name rides the street
            if (h.route) { const st = STREETS.find((s) => s.mult === gs.mult); h.route.textContent = st ? `${st.short} ×${st.mult}` : '' } // #12774: the street chip — the run's pay multiplier, rides the course too
            if (h.score) h.score.textContent = String(gs.score).padStart(6, '0')
            if (h.hiscore) h.hiscore.textContent = String(Math.max(gs.score, ...board().map((b) => b.score), 0)).padStart(6, '0')
            if (h.papers) h.papers.textContent = cg ? '∞' : String(gs.papers)
            if (h.lives) h.lives.textContent = 'x' + gs.lives
            if (h.streak) h.streak.textContent = gs.streak > 1 ? `x${gs.streak}` : ''
            if (h.doorsLabel) h.doorsLabel.textContent = cg ? 'TARGETS' : 'SERVED'
            if (h.doors) h.doors.textContent = cg ? `${cg.delivered}/${COURSE.targets.length}` : `${gs.delivered}/${STAGES[gs.si].wantCount}`
            if (h.broken) h.broken.textContent = String(cg ? 0 : gs.broken) // #12724: the course has no breakage layer — and gs.broken is undefined there
            if (h.time) {
                if (cg) {
                    h.time.textContent = String(Math.ceil(cg.timeLeft / 60))
                    if (h.timeWrap) h.timeWrap.style.display = ''
                } else if (h.timeWrap) h.timeWrap.style.display = 'none'
            }
            if (h.prog) {
                const len = cg ? COURSE.len : STAGES[gs.si].len // #12724: gs.si is -1 on the course
                const pct = Math.min(100, (gs.s / len) * 100)
                h.prog.style.width = `${pct}%`
                if (h.progTrack) h.progTrack.style.opacity = pct > 0.5 ? '1' : '0'
            }
            if (h.toast) { h.toast.textContent = toastMsg; h.toast.style.opacity = toast > 0 ? '1' : '0' } // the counter ages in frame(); the 90ms throttle here is DOM cost, not beat time
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            frameMs = ft // #12827: frame() + paint age the beat clocks by the frame's real dt
            if (!pausedRef.current) {
                if (contractHoldsLoop()) { acc = 0 }
                else {
                    acc += ft
                    while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
                }
            }
            if (banner > 0 && !pausedRef.current) banner -= 1 // #10856 gap 4: the banner holds on pause, like the toast
            if (toast > 0 && !pausedRef.current) toast = Math.max(0, toast - frameMs) // #12827: wall-ms decay EVERY frame — ~2.2s at ANY refresh (was 130 throttled syncHud ticks ≈ 12s), and still holds on pause
            close() // #10856 gap 2: the win carry ticks before the beds — the swell owns the frame
            music() // #10840 the bed follows the screen, the stage and the pause — every frame
            wind() // #10856 the wind follows the pedal — every frame, same cadence
            chain() // #10856 the crank clicks follow the ticks — same cadence, pause-silent
            paint()
            syncHud()
        }

        const startPlay = (mult = 1) => { // #12774: the street's pay multiplier — default ×1 keeps every witness/pin byte-identical
            gs = makeGame(0, mult)
            cg = null; routeG = null; courseThen = null; coursePolicy = null; courseDrove = false // #12724: a fresh route starts off the course (slice 4: its riders too)
            bannerHead = ''; bannerNext = null
            evLog.length = 0; part.length = 0
            keys.l = keys.r = keys.u = keys.d = false
            throwQ = null; lastDir = -1; coachDone = false // #10841: a fresh route brings the coach back
            watchingRef.current = false; setWatching(false); stageStartRef.current = 0; lastSiRef.current = 0; droveRef.current = false // #1637 a new route starts with the bars in your hands
            canSeatRef.current = true; setCanSeat(true) // #1650 fresh route = seat available at the line
            // #12807: the week opens on MON's map — the original's daily
            // street overview leads with the first day's sheet. The Monday
            // toast waits for the fold (rideFromMap), so the announcement
            // lands on the street, not under the paper.
            mapDay = 0; mapFrom = 'start'; mapNote = ''
            setMode('map')
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }
        // #12807: the map's fold — one action and the sheet is gone, the boy
        // is on the street. The sim never stepped while the sheet was up
        // (doFrameSim steps only 'play'), so nothing is spent reading it.
        const rideFromMap = () => {
            const from = mapFrom
            mapFrom = null; mapNote = ''
            setMode('play')
            if (from === 'start') say(`${DAYS[0]} · ${STAGES[0].name.toUpperCase()}`) // #12798: the week starts — MON on MAPLE STREET
        }

        // #12774: the street choice — the original's opening rule (Easy Street
        // ×1, Middle Road ×2, Hard Way ×3: "the latter two options double or
        // triple all point values"). Attract's any-key still drops straight
        // into play (paperplay's KeyZ→play law); C — or the CHOOSE STREET
        // button — opens the scene, arrows move the highlight, Space/Enter/Z
        // rides the chosen street, Escape steps back to attract. The default is
        // EASY STREET (×1), so every witness, pin and score stays byte-identical
        // to the pre-street build; the multiplier only ever touches money, in
        // sim.js's pay().
        const openChoose = () => {
            streetIdxRef.current = 0; setStreetIdx(0)
            setMode('choose')
            audioController.playSweep(300, 520, 0.12, 'square', 0.05)
        }
        const moveStreet = (dir) => {
            const n = STREETS.length
            streetIdxRef.current = (streetIdxRef.current + dir + n) % n
            setStreetIdx(streetIdxRef.current)
            audioController.playTone(392 + 98 * streetIdxRef.current, 0.05, 'square', 0.05)
        }
        const confirmStreet = () => {
            const sel = STREETS[streetIdxRef.current]
            startPlay(sel.mult)
            if (sel.mult > 1) say(`${sel.name} — EVERY POINT ×${sel.mult}`) // the default ×1 keeps the stage-name toast untouched
        }
        const pickStreet = (i) => { // a row tap: highlight it, then ride
            streetIdxRef.current = i; setStreetIdx(i)
            confirmStreet()
        }
        pickStreetRef.current = pickStreet

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            const sc = screenRef.current
            // #12774: the choose scene owns its keys — no pause, no key-repeat spam.
            if (sc === 'choose') {
                if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
                if (e.repeat) return
                if (code === 'ArrowUp') { moveStreet(-1); return }
                if (code === 'ArrowDown') { moveStreet(1); return }
                if (code === 'Space' || code === 'Enter' || code === 'KeyZ') { confirmStreet(); return }
                if (code === 'Escape') { setMode('attract'); return }
                return
            }
            // #12807: the map owns its keys — one fold action and the boy is
            // riding; everything else is inert on a static sheet (no pause
            // spam over paper, no Escape that would abandon the week).
            if (sc === 'map') {
                if (e.code === 'Space') e.preventDefault()
                if (e.repeat) return
                if (code === 'Space' || code === 'Enter' || code === 'KeyZ') rideFromMap()
                return
            }
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            if (sc === 'attract') { if (code === 'KeyC') { openChoose(); return } startPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (pausedRef.current || e.repeat) return
            // #1637 WATCH: Y seats the proven pedal-line — only at a stage junction
            // where the road still matches the witness; mid-stage it honestly declines.
            // #1637 batch 7: stage 0's junction is tick 0, so "junction" said YES at
            // every mid-stage re-seat — the one case this gate exists to refuse. The
            // junction is honest only when the stage is freshly entered (elapsed
            // within grace — world ticks, CI-safe) AND nobody has steered since
            // (droveRef): the pedal-line is a witness route, not a suggestion.
            if (isWatchKey(e)) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() } // #1654
                else {
                    // #12724 slice 4: on the course the junction is the start
                    // line — fresh (within grace AND before the first release
                    // point, so the witness line is still intact) and undriven.
                    // Off the line, Y says NO_GUIDE like everywhere else.
                    let fresh
                    if (cg) fresh = cg.tick <= SEAT_GRACE && cg.s < COURSE_PLAN[0].throwS && !courseDrove
                    else {
                        const r = provenRun().receipts[gs.day] // #12798: day-keyed receipts — si cycles
                        fresh = r && stageStartRef.current === r.tStart && gs.tick - r.tStart <= SEAT_GRACE && !droveRef.current
                    }
                    if (fresh) {
                        watchingRef.current = true; setWatching(true); playWatchStart() // #1654
                        if (cg) coursePolicy = makeCoursePolicy() // a fresh witness line for the seat
                    } else say(NO_GUIDE)
                }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            droveRef.current = true // #1637 batch 7: from here the road is yours, not the witness's
            if (cg) courseDrove = true // #12724 slice 4: the course seat is fresh-only — driven means yours
            if (!steeredRef.current && e.code.startsWith('Arrow')) { steeredRef.current = true; setSteered(true) } // #10842: the first steer retires the drag hint
            if (e.code === 'ArrowLeft') { keys.l = true; lastDir = -1 }
            if (e.code === 'ArrowRight') { keys.r = true; lastDir = 1 }
            if (e.code === 'ArrowUp') keys.u = true
            if (e.code === 'ArrowDown') keys.d = true
            if (e.code === 'Space') throwQ = lastDir
            if (e.code === 'KeyF' || e.code === 'KeyX') throwQ = 2
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            if (e.code === 'ArrowRight') keys.r = false
            if (e.code === 'ArrowUp') keys.u = false
            if (e.code === 'ArrowDown') keys.d = false
        }
        const onBlur = () => { keys.l = keys.r = keys.u = keys.d = false }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'map') { rideFromMap(); return } // #12807: a tap folds the sheet
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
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
            // #5542 art pass: pin the progress track to the canvas box (centered
            // column) so it rides the bottom edge of the playfield instead of
            // reading as a dark seam across the sky.
            const margin = Math.max(0, (r.width - W * sc) / 2)
            const track = hudRef.current.progTrack
            if (track) {
                const cr = canvas.getBoundingClientRect()
                track.style.left = `${margin + 10}px`
                track.style.right = `${margin + 10}px`
                track.style.bottom = `${Math.max(0, r.bottom - cr.bottom + 10)}px`
            }
            // #12827 gap 3: the full-height wood chrome rail (~8rem) ate the
            // stage chip at 1280×720 — the week's day·street name is the
            // palette-swap readout and it must read. Pin the row's left edge
            // to the canvas column like the track; on phones the canvas spans
            // the viewport so margin ~ 0 and nothing moves.
            const row = hudRef.current.hudRow
            if (row) row.style.left = `${Math.max(12, margin + 8)}px`
        }
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__paperTest = {
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                // #12724: force the course from the current stage — QA reaches
                // the training course without walking three streets. Returns
                // whether it fired (play mode, no course already riding).
                forceCourse: () => {
                    // never on the final day: there the course owes the route a
                    // week win that hasn't been earned yet (routeG.end is null
                    // off a real stageclear) — the hook would dangle.
                    if (screenRef.current !== 'play' || cg || gs.day >= CFG.weekDays - 1) return false
                    enterCourse(gs.si, gs.day, 'DEV: COURSE FORCED')
                    return true
                },
                probe: () => ({
                    screen: screenRef.current, tick: gs.tick, si: gs.si, s: +gs.s.toFixed(2), x: +gs.x.toFixed(2),
                    // #12807: the route map's own vitals — which day the sheet
                    // names and how the player got there ('start' | 'day')
                    map: screenRef.current === 'map' ? { day: mapDay, from: mapFrom, note: mapNote } : null,
                    stageLen: cg ? COURSE.len : STAGES[gs.si].len, stages: STAGES.length, // #10856 gap 2: the harness can walk to the last stage's end
                    day: gs.day, weekDays: CFG.weekDays, // #12798: the week — the harness can jump to the final day
                    // #12724: the course's own vitals, null on the route
                    course: cg ? { y: cg.y, vy: cg.vy, timeLeft: cg.timeLeft, delivered: cg.delivered, end: cg.end } : null,
                    // #12774: the street's pay multiplier — the course carries it too (cg.mult)
                    mult: gs.mult,
                    pedal: gs.pedal, lives: gs.lives, score: gs.score, streak: gs.streak, papers: gs.papers,
                    parts: part.length, // #12827: live burst particles — the beat's own clock, readable by proofs
                    delivered: gs.delivered, end: gs.end, keys: { ...keys }, lastDir,
                    subs: gs.subs, tips: gs.tips, broken: cg ? 0 : gs.broken, breakage: cg ? 0 : gs.breakage, // #12724: the course keeps no breakage ledger
                    houses: gs.houses.map((h) => ({ s: h.s, side: h.side, done: h.done, want: h.want, sub: h.sub, broken: h.broken })),
                    bills: gs.bills.map((b) => ({ s: b.s, x: b.x, amt: b.amt, t0: b.t0, tick: gs.tick })),
                    flights: gs.flights.map((f) => ({ x: +f.x.toFixed(1), s: +f.s.toFixed(1), fwd: !!f.fwd })),
                    dogs: gs.dogs.map((d) => ({ s0: d.s0, x: +d.x.toFixed(1), gone: d.gone })),
                    riders: gs.riders.map((r) => ({ s: r.s, side: r.side, tC: r.tC, x: +r.x.toFixed(1), gone: r.gone })), // #12827 gap 1
                    tires: gs.tires.map((t) => ({ s0: t.s0, x: t.x, tC: t.tC, s: +t.s.toFixed(2), gone: t.gone })), // #12827: the tire's live s — proofs pin the roll
                    mowers: gs.mowers.map((m) => ({ s: m.s, x0: m.x0, x1: m.x1, x: +mowerX(m, gs.tick).toFixed(2) })), // #12827 family four: the machine's live x — the same closed form the sim reads
                    cars: gs.cars.map((c) => ({ s0: c.s0, x: c.x, tC: c.tC, s: +c.s.toFixed(2), horned: c.horned, gone: c.gone })), // #12827 family five: the car's live s — proofs pin the drive
                    drunks: gs.drunks.map((d) => ({ s: d.s, from: d.from, tC: d.tC, x: +d.x.toFixed(2), gone: d.gone })), // #12827 family six: the drunkard's live stagger — proofs pin the walk
                    carts: gs.crossings.flatMap((c) => c.launched.filter((t0) => t0 <= gs.tick).map((t0) => ({ s: c.s, x: +(c.from * (84 - (gs.tick - t0) * CFG.carSpd)).toFixed(1) }))),
                    boy: (() => { const [bx, by0, bk] = proj(gs.x, 0); const by = cg ? by0 - cg.y * bk : by0; return { bx: +bx.toFixed(1), by: Math.round(by) } })(), // #12724: the boy rides the air on the course
                    evLog: evLog.slice(-100),
                }),
                start: startPlay,
                musicState: () => audioController._musicState(), // #10840 the SuperMario precedent — the bed's live state for paperplay
                musicPeak: () => audioController._peak(),        // #10840 the analyser tap: the harness can hear the engine
                loopState: () => audioController._loopState(),   // #10856 the wind bed's live gain/cut — the win close's swell is provable, not just heard
                watching: () => watchingRef.current, // #1637 watchcheck: is the proven line delivering?
                hash: () => stateHash(gs),
                proj: (x, dy) => proj(x, dy),
                setup: (opts = {}) => {
                    if (screenRef.current !== 'play') return false
                    // #10856 gap 2: a stage jump is a clean makeGame — the win
                    // gate needs the last stage's geometry, not stage 0's worn
                    // out with a swapped index. evLog clears with the stage.
                    // #12774: the jump keeps the run's street — a ×3 route must
                    // not pay ×1 after a DEV stage hop.
                    // #12798: the week jumps by DAY — the win gate needs the
                    // final day's geometry (SUNDAY, back on MAPLE), and the day
                    // picks the street (WEEK[day]), so a day jump is complete.
                    if (opts.day !== undefined && opts.day !== gs.day) { gs = makeGame(WEEK[opts.day], gs.mult, opts.day); evLog.length = 0 }
                    else if (opts.si !== undefined && opts.si !== gs.si) { gs = makeGame(opts.si, gs.mult); evLog.length = 0 }
                    if (opts.s !== undefined) gs.s = opts.s
                    if (opts.x !== undefined) gs.x = opts.x
                    if (opts.lives !== undefined) gs.lives = opts.lives
                    if (opts.papers !== undefined) gs.papers = opts.papers
                    if (opts.stun !== undefined) gs.stun = opts.stun
                    if (opts.inv !== undefined) gs.inv = opts.inv
                    if (opts.quiet) for (const c of gs.crossings) { c.launched.length = 0; c.nextL = gs.tick + 100000 }
                    if (opts.dogsOff) for (const d of gs.dogs) if (!d.gone && opts.dogsOff.includes(d.s0)) { d.gone = true; d.vx = 0 }
                    if (opts.ridersOff) for (const r of gs.riders) if (!r.gone && opts.ridersOff.includes(r.s)) r.gone = true // #12827 gap 1
                    if (opts.tiresOff) for (const t of gs.tires) if (!t.gone && opts.tiresOff.includes(t.s0)) t.gone = true // #12827
                    evLog.length = 0
                    return true
                },
            }
            mountDbg({
                title: 'PAPERBOY',
                getState: () => [
                    // #12724: gs.si is -1 on the course — the STAGES read must not run
                    cg ? `TRAINING COURSE  s=${gs.s.toFixed(0)}/${COURSE.len}  targets ${cg.delivered}/${COURSE.targets.length}  time ${Math.ceil(cg.timeLeft / 60)}`
                        : `${DAYS[gs.day]} · ${STAGES[gs.si].name}  s=${gs.s.toFixed(0)}/${STAGES[gs.si].len}  served ${gs.delivered}/${STAGES[gs.si].wantCount}  smashed ${gs.broken}  papers ${gs.papers}`,
                    `score ${gs.score}  streak x${gs.streak}  lives ${gs.lives}  pedal ${['crawl', 'cruise', 'mash'][gs.pedal]}  x ${gs.x.toFixed(1)}`,
                    `flights ${gs.flights.length}  dogs ${gs.dogs.map((d) => (d.gone ? 'x' : Math.round(d.x))).join(',')}  riders ${gs.riders.map((r) => (r.gone ? 'x' : Math.round(r.x))).join(',')}  carts ${gs.crossings.flatMap((c) => c.launched.filter((t0) => t0 <= gs.tick).length)}`,
                    `screen ${screenRef.current}  paused ${pausedRef.current}  end ${gs.end}  G=${G}`,
                ],
                actions: [
                    {
                        label: 'PROGNOSIS', run: () => {
                            if (gs.end) return `already ${gs.end}`
                            const run = provenRun()
                            if (!run.ok) return `the planner itself is broken: ${run.why}`
                            const clone = JSON.parse(JSON.stringify(gs))
                            clone.events = []
                            // anchor to this day's segment of the proven script
                            // (#12798: receipts are day-keyed — si cycles);
                            // mid-route state (stuns/cheats) shifts s, so map by s
                            const rec = (run.receipts || [])[gs.day]
                            const from = rec ? rec.tStart + Math.round(gs.s / PEDAL[1]) : 0
                            let t = from, crashes = 0
                            while (!clone.end && t < run.script.length) {
                                step(clone, run.script[t])
                                for (const e of clone.events) if (e.type === 'crash') crashes++
                                clone.events.length = 0
                                t++
                            }
                            return clone.end === 'win' && crashes === 0
                                ? `WINNABLE with the proven script: ${clone.delivered}/${STAGES[clone.si].wantCount} subscriptions, ${clone.papers} papers spare`
                                : `NOT winnable with the proven script from HERE: end=${clone.end} crashes=${crashes} — if you cheated the state, replay (the script assumes a clean route)`
                        },
                    },
                    { label: '+6 PAPERS', run: () => { gs.papers += 6; return 'bundle restocked' } },
                    { label: 'LEAN AT NEXT DOOR', run: () => {
                        const nxt = gs.houses.find((h) => !h.done && h.s > gs.s)
                        if (!nxt) return 'no doors ahead'
                        gs.x = nxt.side * 20
                        return `leaned ${nxt.side < 0 ? 'LEFT' : 'RIGHT'} toward s=${nxt.s} (now ${gs.s.toFixed(0)})`
                    } },
                    { label: 'WARP 200', run: () => { gs.s += 200; return 'jumped ahead (script no longer matches)' } },
                ],
            })
            let prevA = false, contractSeed = 0
            exposeGame({
                id: 'paperboy',
                buttons: ['left', 'right', 'up', 'down', 'a'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    contractTick = 0 // #13453: the contract clock starts clean here, not at the stage
                    gs = makeGame(0)
                    cg = null; routeG = null; courseThen = null; coursePolicy = null; courseDrove = false; bannerHead = ''; bannerNext = null // #12724: the contract drives the route, never the course (slice 4: the riders too)
                    evLog.length = 0; part.length = 0
                    keys.l = keys.r = keys.u = keys.d = false
                    throwQ = null; lastDir = -1; coachDone = false // #10841
                    prevA = false; demoAt = 0
                    setMode('play')
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; contractTick += 1; return } // #13453: the end branch bypasses doSim, so it carries the contract clock too
                    const steer = pad.right ? 1 : pad.left ? -1 : 0
                    if (steer) lastDir = steer
                    const thr = !!pad.a && !prevA
                    prevA = !!pad.a
                    doSim({ steer, pedal: pad.up ? 2 : pad.down ? 0 : 1, throw: thr ? lastDir : null })
                },
                state: () => ({
                    tick: contractTick, score: gs.score, done: gs.end !== null, // #13453: monotonic across world swaps, not the stage-local gs.tick
                    seed: contractSeed, lives: gs.lives, delivered: gs.delivered,
                    broken: gs.broken, breakage: gs.breakage,
                    missed: gs.missed, papers: gs.papers, streak: gs.streak,
                    x: Math.round(gs.x), pedal: keys.u ? 2 : keys.d ? 0 : 1, hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
        }

        // #1473: production-safe feedback state, every build. Paperboy's street is a
        // fixed script (sim.js header: "Two identical scripts must produce" identical
        // runs — zero Math.random): {tick,score,done,delivered,lives}.
        // #13453: tick is the contract's monotonic counter (replay progress = after−before).
        exposeFeedbackState(() => ({ tick: contractTick, score: gs.score, done: gs.end != null, delivered: gs.delivered, lives: gs.lives }))

        return () => {
            audioController.stopMusic() // #10840/#2336: the bed belongs to this mount, not the tab
            audioController.stopLoopWind() // #10856: same law for the wind — the route's air leaves with the route
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__paperTest) delete window.__paperTest; unexposeGame(); unmountDbg() }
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

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* #4317 art pass (QA): dock the HUD below the chrome column (ARCADE/FEEDBACK left,
                    PAUSE/PADS right sit at 0.75-4.75rem) — at top-2 the MAPLE STREET pill landed on
                    ARCADE and the score printed over PAUSE. Score rides the left cluster as well;
                    the right corner belongs to the WATCH dock (#1656). */}
                {/* #12827 gap 3 (audit finding 3): at 390×844 the one-line row clipped
                    SMASHED and the score/hiscore at the viewport edge, and the WATCH dock
                    (112px wide, right 0.75rem, top 7rem) sat on the row's tail. The row now
                    wraps instead of clipping (gap-y-1) and three secondary readouts retire
                    below sm — route difficulty, SMASHED count, hiscore — so the wrapped
                    second row's tail ends well left of the WATCH column on a phone.
                    Desktop (sm+) is byte-identical: the row fits one line there. */}
                <div ref={setHud('hudRow')} className="absolute left-3 right-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-white font-mono text-xs" style={{ top: 'calc(4.75rem + var(--sat, 0px))' }}>
                    <span ref={setHud('stage')} className="border border-lime-300/60 text-lime-200 px-2 py-0.5 rounded bg-black/40">MAPLE STREET</span>
                    <span ref={setHud('route')} className="hidden sm:inline border border-amber-300/60 text-amber-200 px-2 py-0.5 rounded bg-black/40">EASY ×1</span>
                    <span className="text-amber-200">PAPERS <b ref={setHud('papers')}>29</b></span>
                    <span className="text-red-300">LIVES <b ref={setHud('lives')}>x3</b></span>
                    <span className="text-cyan-200"><span ref={setHud('doorsLabel')}>SERVED</span> <b ref={setHud('doors')}>0/0</b></span>
                    <span className="hidden sm:inline text-orange-300">SMASHED <b ref={setHud('broken')}>0</b></span>
                    <span className="text-orange-200" ref={setHud('timeWrap')} style={{ display: 'none' }}>TIME <b ref={setHud('time')}>45</b></span>
                    <span ref={setHud('streak')} className="text-yellow-300 font-bold" />
                    <span className="text-2xl font-bold tracking-wider" style={{ color: '#fff3c4', textShadow: '0 2px 0 #000, 0 0 8px rgba(0,0,0,0.85), 0 3px 10px #000' }}><span ref={setHud('score')}>000000</span></span>
                    <span className="hidden sm:inline text-yellow-200/80"><span ref={setHud('hiscore')}>000000</span></span>
                </div>
                {/* #5542 art pass (QA): the track rides the CANVAS, not the viewport --
                    the canvas is a centered column (~823px in a 1280px viewport), so a
                    full-width track reads as a dark seam across the sky and the fill
                    lands on the side rails. resize() pins it to the canvas box and
                    seats it on the bottom edge of the playfield (below the sun's halo)
                    and the bar fades in only once the route is actually underway. */}
                <div ref={setHud('progTrack')} className="absolute h-1 bg-black/40 rounded-full transition-opacity duration-300" style={{ bottom: '0.75rem', left: '0.75rem', right: '10rem', opacity: 0 }}>
                    <div ref={setHud('prog')} className="h-1 bg-lime-400/90 rounded-full" style={{ width: '0%' }} />
                </div>
                <div ref={setHud('toast')} className="absolute inset-x-0 top-[34%] text-center text-amber-100 font-mono font-bold text-2xl transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 12px #f60' }} />
            </div>

            {screen === 'attract' && (
                <>
                    <div className="absolute inset-0 bg-black/55 pointer-events-none" />
                    <div className="absolute inset-x-0 top-4 text-center pointer-events-none">
                        <h1 className="text-4xl font-black" style={{ color: '#ffd23e', textShadow: '3px 0 0 #e8443a, -3px 0 0 #2e6fd8, 0 10px 24px #000' }}>PAPERBOY</h1>
                        <p className="text-white font-mono font-bold mt-2 animate-pulse">{PRESS}</p>
                        <span className="block mt-2 text-xs text-white/50 tracking-widest">{WATCH_ATTRACT_HINT}</span>
                        <span className="block mt-1 text-xs text-amber-200/70 tracking-widest">C — CHOOSE YOUR STREET · ×1 / ×2 / ×3 POINTS</span>
                        <AttractMessage className="text-amber-100/80 mt-2 px-8" messages={MESSAGES} />
                    </div>
                </>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${end.win ? 'text-yellow-300' : 'text-red-400'}`}>{end.win ? 'WEEK COMPLETE' : 'OUT OF LIVES'}</h2>
                    <p className="text-lg mb-4">{end.score} pts{end.win ? ' — seven days, every subscription in town' : ''}</p>
                    {end.mult > 1 && (
                        <p className="text-sm -mt-3 mb-3 text-amber-300/90">{(STREETS.find((s) => s.mult === end.mult) || {}).name} — every point paid at ×{end.mult}</p>
                    )}
                    {(end.subs > 0 || end.tips > 0 || end.broken > 0) && (
                        <p className="text-sm mb-4 text-emerald-200">{end.subs} subscribers signed · {end.broken} windows smashed · ${end.tips} caught in tips</p>
                    )}
                    <div className="bg-black/50 border border-amber-400/40 rounded-lg p-4 w-80 max-w-full text-sm">
                        <div className="text-amber-300 font-bold mb-1 tracking-widest">HALL OF FAME</div>
                        {board().map((r, i) => (
                            <div key={i} className="flex justify-between gap-2"><span>{i + 1}.</span><span>{r.date}</span><span>{r.score}</span></div>
                        ))}
                    </div>
                    <p className="mt-5 animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {/* #12774: the street choice — the original's opening rule. Every
                row is a tap target (pointer-events-auto) so phones get the
                choice without VirtualControls (which is hidden outside play). */}
            {screen === 'choose' && (
                <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className="text-3xl font-black mb-1" style={{ color: '#ffd23e', textShadow: '3px 0 0 #e8443a, -3px 0 0 #2e6fd8, 0 8px 18px #000' }}>CHOOSE YOUR STREET</h2>
                    <p className="text-xs text-white/50 mb-4">THE LATTER TWO DOUBLE OR TRIPLE ALL POINT VALUES</p>
                    {STREETS.map((st, i) => (
                        <button
                            key={st.name}
                            data-street={st.name}
                            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); pickStreetRef.current && pickStreetRef.current(i) }}
                            className={`pointer-events-auto w-72 max-w-full text-left rounded-lg border-2 px-4 py-3 mb-2 transition-all ${i === streetIdx ? 'border-amber-300 bg-amber-400/15' : 'border-white/20 bg-black/40 hover:border-white/40'}`}
                        >
                            <div className={`font-bold tracking-widest ${i === streetIdx ? 'text-amber-200' : 'text-white/70'}`}>
                                {i === streetIdx ? '▶ ' : '  '}{st.name} <span className="text-emerald-300">×{st.mult}</span>
                            </div>
                            <div className="text-xs text-white/40 mt-0.5">{st.blurb}</div>
                        </button>
                    ))}
                    <p className="text-xs text-white/40 mt-3">↑↓ CHOOSE · SPACE RIDE · ESC BACK</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'PAPERBOY')} onResume={handleResume} />}
            {/* #1637 WATCH — the proven pedal-line; mid-stage it says no guide.
                #10842: the toast rides below the pill's new 7rem dock (the 8rem
                default sat inside the pill band once the pill moved under the chips). */}
            {play && watching && (
                <WatchToast className="absolute z-50" style={{ top: 'calc(10.5rem + var(--sat, 0px))' }} />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button.
                #12774 — the street choice rides beside it: tap to open the choose
                scene (Middle Road ×2, Hard Way ×3). The button dispatches the same
                C key a keyboard player presses, and stops propagation so the
                window's tap-to-start doesn't also fire. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex items-center justify-center gap-3 pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                    <button
                        data-choose-street="1"
                        title="choose your street — Middle Road doubles, Hard Way triples every point"
                        className="pointer-events-auto select-none rounded-full border-2 border-amber-400/70 bg-black/60 px-5 py-2 font-mono text-xs font-bold tracking-wider text-amber-200 transition-all hover:bg-amber-400/20 active:scale-95"
                        onPointerDown={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }))
                            window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'c', bubbles: true }))
                        }}
                    >
                        CHOOSE STREET
                    </button>
                </div>
            )}
            {/* #10842: the pill rides BELOW the HUD chip row — at 390x844 the shared
                4.75rem band put the 112x44 pill on top of the score/hiscore chips. */}
            {play && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(7rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} disabled={!watching && !canSeat} />
                </div>
            )}
            {/* #10842: the floating stick is invisible until a thumb lands on the left
                half — this faint joystick silhouette (base + stem + knob: a stick, not
                a button) shows where steering lives, and retires on the first steer.
                #12827 gap 3: thumb-only — a fine pointer never sees the ghost hint. */}
            {play && !paused && COARSE_POINTER && (
                <div aria-hidden="true" className="absolute z-40 pointer-events-none flex flex-col items-center transition-opacity duration-500" style={{ left: '16%', bottom: '24%', opacity: steered ? 0 : 1 }}>
                    <div className="w-10 h-10 rounded-full bg-white/20 ring-1 ring-white/40" />
                    <div className="w-1.5 h-8 bg-white/25 -mt-1" />
                    <div className="w-24 h-7 rounded-[100%] border-2 border-white/30 bg-white/5 -mt-2" />
                    <span className="mt-1.5 text-[10px] font-mono tracking-widest text-white/40">DRAG TO STEER</span>
                </div>
            )}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default PaperboyGame
