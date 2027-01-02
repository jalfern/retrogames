// TIDAL RUSH — the cabinet. The bay lives in ./water.js (one Gerstner table),
// the race in ./sim.js (pure, seeded, 60 Hz, zero Math.random), the look in
// ./art.js; this file only paints, listens and makes noise: chase-cam over
// the GPU sea that IS the physics surface, spray off every carve, FOV kick,
// a leaning rider, and a synth engine that winds up with the throttle.

import React, { useEffect, useRef, useState, useCallback, useSyncExternalStore } from 'react'
import * as THREE from 'three'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { subscribeChipDocked, getChipDocked } from '../../components/padTypes'
import { setPadVerbs, clearPadVerbs } from '../../components/padVerbs'
import AttractMessage from '../../components/AttractMessage'
import Lobby from '../../components/Lobby'
import { GAMES } from '../../config/games'
import { audioController, MUSIC } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { padState } from '../../utils/padState'
import { held } from '../../utils/onePad'
import { exposeGame, unexposeGame, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { createLobby, lobbyRole, relayFromQuery, seatModel } from '../../utils/lobby.js'
import { createLockStep, retryDelay } from '../../utils/lockstep.js'
import { makeGame, step, autoPad, attractPad, rivalPad, stateOf, stateHash, rankAt, fieldRows, LAPS, SIM_MS, DT, rainAt, RAIN_VIS, airPose, EXIT_MIN, EXIT_MAX, JUMP_TH, TT_COURSES, coursePreview, CONV_B, buildStuntRings, N_GATES, RING_PAY, SERIES_TIERS, PAD_CD } from './sim.js'
import { mixWater, mixHeight, frontW, wakeFoamMod } from './water.js'
import { shapeAirSteer } from './capture.js'
import { contractHoldsLoop } from '../../utils/gameContract'
import { SEATS, PAD_DELAY, HASH_EVERY, HOLD_MS, WATCH_CAP, RIDE_NAMES, toWire, fromWire, assembleSeatPads, hostSeed, createEvidence, podiumRows, podWire, podRows, createHist, inflateSh } from './net.js'
import { GP_RACES, SETTLE_CAP_S, createSeries, settleOrder, awardRace, recordRows, standingsTable, champion, seriesDone, theCut } from './series.js'
import { makeSea, makeSky, makeBuoy, buoyDim, makeFinishGate, makeSki, makeSpray, spraySpawn, sprayClear, roostSpawn, sprayStep, sprayTint, wakeSpray, makeWake, wakePush, wakeStep, makeTail, tailFrame, TAIL_SEG, makeRoostCurtain, curtainPush, curtainStep, curtainClear, ROOST_N, ROOST_LITE_N, makeRain, rainSpawn, rainStep, rainClear, makeLights, pushSea, boatSpots, makeBoat, makeBellBuoy, gullSpots, makeGull, gullFrame, makeSplashRings, ringStep, makeReflection, enableReflectionLayer, REFL_STR, REFL_DISTORT, makeStuntRing, setLandSun } from './art.js'

const PRESS = 'PRESS ANY KEY OR TAP'

// #13478 scout round 39 — the couch 2P seat is a DESKTOP keyboard law (Jon:
// two players is a desktop keyboard option; P2 owns I/K/J/L/U/O). A phone
// picker that offers the 2P chip and the P2 keyboard row seats a mode this
// device cannot play: the tap flips the chip ON, prints six keys nobody has,
// and the second seat never answers a touch. The predicate is the PRIMARY
// pointer on purpose — a touchscreen laptop (fine pointer + touch) keeps its
// chip and its C, because it does have the second keyboard.
const IS_COARSE = typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)')?.matches === true)

// #13055 scout r35 — the boost strip's foam band: PAD_R's touch band square
// to the course, a short length along it. One shared geometry; each strip
// clones the material so its own opacity can flash and ghost independently.
const PAD_STRIP_GEO = new THREE.PlaneGeometry(8, 3.6)
PAD_STRIP_GEO.rotateX(-Math.PI / 2)
const PAD_STRIP_MAT = new THREE.MeshBasicMaterial({
    color: 0xdff6ff, transparent: true, opacity: 0.3,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
})

// #10115 — the WR64 menu moment: the picker seats the player on a rider.
// The fleet's own ink, pinned to the makeCraft/RIVALS table in sim.js
// (KAI 0x2ee6c8 · MAKO 0xff5a3c · TUNDRA 0xffc233) so the picker chips
// wear the same colours the hulls wear on the water.
const RIDE_INK = ['#2ee6c8', '#ff5a3c', '#ffc233']

// #10115 — display-layer identity swap: seat 0 wears the picked rider's
// colour/name and the swapped rival wears KAI's. Pure reads of the sim's
// own craft table — the sim never reads colour or name for its laws, the
// referee hash carries neither, and the wire never does, so the swap is
// cosmetic and online rooms keep the net.js seat canon untouched.
// #13372 scout r38: a solo field — TT and STUNT strike both rivals through
// THE CUT's out law, so gs.crafts carries ONE hull — the swap seat is not
// there. The unguarded crafts[r] threw inside the repaint effect and
// unmounted the app: one R press (or one MAKO/TUNDRA tap) on the picker
// after a solo run was a black screen. A pick on a solo field is a no-op on
// the water — the line rebuilds the field and the seat wears there (#10141's
// law). The picker stays field-blind: WR64's menu seats the full roster.
function rideInk(crafts, c, r) {
    if (!r) return c.color
    const seat = crafts[r]
    if (!seat) return c.color
    if (c.id === 0) return seat.color
    if (c.id === r) return crafts[0].color
    return c.color
}
function rideName(crafts, c, r) {
    if (!r) return c.name
    const seat = crafts[r]
    if (!seat) return c.name
    if (c.id === 0) return seat.name
    if (c.id === r) return crafts[0].name
    return c.name
}
// #8006: the penalty chip names the rule the choke actually broke. The static
// "WRONG SIDE" string misnamed two of the three causes — a dropped gate and a
// false start both lit it while the pop row above named the event correctly
// (scout 2026-12-16). '' (no burn lit, or a pre-#8006 snapshot) falls back to
// the original string, so an old restore reads the way it always did.
const PEN_CHIP = {
    side: 'WRONG SIDE — CHOKED',
    skip: 'GATE MISSED — CHOKED',
    jump: 'JUMPED THE GUN — CHOKED',
}
const MESSAGES = [
    'RED BUOY RIGHT · YELLOW BUOY LEFT',
    'CLEAN PASSES CHARGE THE SPRINT',
    'HIT A CREST · HOLD SPIN · BANK THE TRICK',
    'FULL-LOCK STEER OFF A CREST = BARREL ROLL',
    'BRAKE IN AIR = BACK FLIP · BRAKE + GAS = HANDSTAND',
    // #6969: the hop is the verb players never found — A on the water, one
    // press, one skip. It leads the trick lines: discoverability is the rung.
    'TAP A ON THE WATER = HOP · SKIP THE TROUGH',
    // #12733: the rocket start's teach — the WR64 manual's timed press, in
    // the house voice. It rides the legend once per start like every verb.
    'PRESS A AT GREEN = ROCKET START · MAX POWER',
    'STORM BAY: THE SWELL RE-ROLLS EVERY LAP',
    'A SQUALL CARRIES THE NEW SEA ACROSS THE BAY',
    // QA #6907 (item 2): the contact law rides the attract cycle as a short
    // fact — sunny bay never converges on its own (the census's honest
    // residue; forcing a line is forbidden), so the demo TEACHES the economy
    // instead of staging it. Storm attract shows real locks; this names them.
    'RAMMING PAYS · ONE LOCK, ONE BUDGET · THEN FREE',
    'THREE LAPS · BEAT MAKO',
]

const freshSeed = () => (Date.now() ^ Math.round(performance.now() * 1024)) >>> 0

const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor((t * 10) % 10)}`
// #10438: the stunt horn — WR64's stunt mode is a points run against the
// clock, so the run ends on the horn, not on the line. Two minutes: a lap
// is ~50-75 s, so the run is two laps of banked tricks with a hair of a
// third — enough air for the trick economy to speak, short enough to chase.
const STUNT_CLOCK = 120
// #6277 item 4: WR64 read course records as xx.xx — the BEST column carries
// hundredths (the finish column keeps the race clock's tenths).
const fmtBest = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${String(Math.floor((t * 100) % 100)).padStart(2, '0')}`

// #6846 TIME TRIALS: WR64 records course times in the game's data; this
// cabinet keeps each course's best on the machine (house try/catch pattern —
// private mode just doesn't persist the record). #6861 item 5: the argument
// is a course key from TT_COURSES, not a bay — 'sunny'/'storm' keep the
// original storage bytes; the third course owns its own key.
const ttKey = (course) => `tidalrush.tt.${course}`
const loadTTBest = (course) => {
    try {
        const v = Number(localStorage.getItem(ttKey(course)))
        return Number.isFinite(v) && v > 0 ? v : null
    } catch { return null }
}
const saveTTBest = (course, t) => {
    try { localStorage.setItem(ttKey(course), String(t)) } catch { /* private mode: the record just doesn't persist */ }
}
// #10438 STUNT MODE: WR64's stunt mode is a POINTS run — the FAQ's "3000
// point record at Glacier Coast" is a per-course point book. This cabinet
// keeps each course's best points on the machine (house try/catch pattern —
// private mode just doesn't persist the record). Points, not seconds, so
// the book never runs fmtBest: a record is a plain integer.
const stuntKey = (course) => `tidalrush.stunt.${course}`
const loadStuntBest = (course) => {
    try {
        const v = Number(localStorage.getItem(stuntKey(course)))
        return Number.isFinite(v) && v > 0 ? v : null
    } catch { return null }
}
const saveStuntBest = (course, pts) => {
    try { localStorage.setItem(stuntKey(course), String(pts)) } catch { /* private mode: the record just doesn't persist */ }
}
// Scout round 18 (#10751): RACE's memory — the cabinet keeps each bay's best
// finish time. Every other surface spoke the record vocabulary (the TT book +
// ghost, the STUNT points book, the series' RECORD badges) while a plain race
// greeted a personal best in silence; WR64's law is that the machine
// remembers. Seconds per bay, so the book runs fmtBest like the trials'
// (house try/catch pattern — private mode just doesn't persist the record).
const raceKey = (bay) => `tidalrush.race.${bay}`
const loadRaceBest = (bay) => {
    try {
        const v = Number(localStorage.getItem(raceKey(bay)))
        return Number.isFinite(v) && v > 0 ? v : null
    } catch { return null }
}
const saveRaceBest = (bay, t) => {
    try { localStorage.setItem(raceKey(bay), String(t)) } catch { /* private mode: the record just doesn't persist */ }
}
// #6861 item 2: per-gate splits of the best run — WR64 read trial splits
// against the book mid-run. The book is a JSON array of gate seconds (one per
// gate, last pass wins across laps); an old book (record only, no splits)
// degrades to null — no deltas, no crash.
const ttSplitsKey = (course) => `tidalrush.tt.splits.${course}`
const loadTTSplits = (course) => {
    try {
        const v = JSON.parse(localStorage.getItem(ttSplitsKey(course)))
        return Array.isArray(v) && v.length > 0 && v.every((x) => Number.isFinite(x) && x > 0) ? v : null
    } catch { return null }
}
const saveTTSplits = (course, splits) => {
    try { localStorage.setItem(ttSplitsKey(course), JSON.stringify(splits)) } catch { /* private mode: the splits just don't persist */ }
}
// #6861 item 1: the ghost of the best run — a per-tick position trace of the
// hero hull, saved with the record and replayed as a translucent hull on later
// TT runs in the same course. Presentation only: the trace never touches the
// sim, the pad or the law. Flat quantised JSON ({ v, n, d:[x,z,y,heading × n] })
// so a parse happens once at run start, never per frame; positions ×100,
// heading ×1000 — centimetre/course precision at a fraction of raw-float bytes.
const TT_GHOST_MAX = 30000                          // ~8.3 min of ticks; a trace never grows past this
const ttGhostKey = (course) => `tidalrush.tt.ghost.${course}`
const saveTTGhost = (course, trace) => {
    if (!trace || trace.length === 0) return
    try { localStorage.setItem(ttGhostKey(course), JSON.stringify({ v: 1, n: trace.length / 4, d: trace })) } catch { /* private mode: the ghost just doesn't persist */ }
}
const loadTTGhost = (course) => {
    try {
        const g = JSON.parse(localStorage.getItem(ttGhostKey(course)))
        if (!g || g.v !== 1 || !Number.isInteger(g.n) || g.n <= 0 || !Array.isArray(g.d) || g.d.length !== g.n * 4) return null
        for (let i = 0; i < g.d.length; i++) if (!Number.isFinite(g.d[i])) return null
        return g
    } catch { return null }
}
// #9375 scout round: the STREAK — consecutive record runs on one course.
// WR64's trial book is a living ledger: the improvement is the story, not
// just the last time. The streak rides the book (erase erases it, like the
// splits and the ghost) and is presentation only — the sim, the pad and the
// hash never see a byte of it.
const ttStreakKey = (course) => `tidalrush.tt.streak.${course}`
const loadTTStreak = (course) => {
    try {
        const v = Number(localStorage.getItem(ttStreakKey(course)))
        return Number.isInteger(v) && v > 0 ? v : 0
    } catch { return 0 }
}
const saveTTStreak = (course, n) => {
    try { localStorage.setItem(ttStreakKey(course), String(n)) } catch { /* private mode: the streak just doesn't persist */ }
}
const clearTTStreak = (course) => {
    try { localStorage.removeItem(ttStreakKey(course)) } catch { /* private mode: nothing to erase */ }
}
// #6861 item 8: book care — a player stuck with an early bad best needs a
// way out. Erase is as house-wrapped as the write; the book was never there.
// Item 2: the splits ride the book — erasing erases both.
// Item 1: and the ghost of the best run rides it too.
// #9375: and the streak rides it — the ledger is one object, one erase.
const clearTTBest = (course) => {
    try { localStorage.removeItem(ttKey(course)); localStorage.removeItem(ttSplitsKey(course)); localStorage.removeItem(ttGhostKey(course)); clearTTStreak(course) } catch { /* private mode: nothing to erase */ }
}
// #6861 item 6: the record-moment celebration — pure presentation. The
// droplet fan is deterministic (angle/size indexed, no RNG), so every
// rendering of a record is the identical burst; CSS-keyframe motion, the
// same house idiom as the record pill's own pulse.
const TT_DROPS = 14
const ttDrop = (i) => {
    const a = (i / TT_DROPS) * Math.PI * 2 - Math.PI / 2
    const r = 40 + (i % 3) * 16
    return { dx: `${(Math.cos(a) * r).toFixed(1)}px`, dy: `${(Math.sin(a) * r * 0.66).toFixed(1)}px`, size: 4 + (i % 3) * 2, delay: (i * 0.02).toFixed(2) }
}
// #10005 — STREAM AXES. The spray law (#9884) launches a burst as a ±cone fan
// about one axis when the caller hands it { x, z, speed }; the isotropic law
// ((rand-0.5)*3.4 on both horizontals) is the old one, and it is what made the
// sparse emitters confetti — every droplet left in its own direction, so a
// 9-droplet burst read as popcorn and stray droplets parked as ticks on the
// water. These two helpers name the axes the hull's own motion throws water
// along: straight behind the heading, or straight out of the nose. The impact
// crowns stay isotropic on purpose — a send's slap sheet and the handstand's
// crown trio (column + ring sheet + tails) are radial READS: a hull landing
// flat or plunging nose-first throws a crown splash in every direction, and
// the ring flash backs the handstand's. Only the repeated and the dragged
// bursts (chatter/skip sheets, flip rails, bow/bite/climb/convTell/boost
// streams) get the fan.
const aftStream = (h, speed) => ({ x: -Math.sin(h), z: -Math.cos(h), speed })
const fwdStream = (h, speed) => ({ x: Math.sin(h), z: Math.cos(h), speed })

const TidalRushGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [result, setResult] = useState(null)
    const [bay, setBay] = useState('sunny')            // 'sunny' | 'storm' — attract picker
    const [netUi, setNetUi] = useState(null)           // #3220 shared Lobby overlay state
    const [netMsg, setNetMsg] = useState('')           // desync / dropout banner (never silent)
    const netMsgRef = useRef('')
    const [netReport, setNetReport] = useState('')      // #3244: copyable desync evidence under the banner
    const [podium, setPodium] = useState(null)           // #3244 item 4: the room's finish sheet
    const bayRef = useRef('sunny')
    const [ttCourse, setTtCourse] = useState(TT_COURSES[0])   // #6861 item 5: the TT course the picker sits on
    const ttCourseRef = useRef(TT_COURSES[0])                 // handlers + finish sheet read the ref; render reads the state
    const previewRef = useRef(null)                     // effect republishes: reroll attract preview sim
    const startRaceRef = useRef(null)                   // effect republishes: tap-to-start
    const endToMenuRef = useRef(null)                    // effect republishes: back to the bay (#9267)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const seaCue = useRef(0)                        // #6301 item 3: smoothed sea-state meter 0..1
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const pickBay = useCallback((b) => {
        if (bayRef.current === b) return
        bayRef.current = b; setBay(b)
        if (previewRef.current) previewRef.current()
    }, [])
    // #6861 item 5: ◀▶ in TIME TRIALS cycles the three fixed courses; the
    // attract preview follows the course's bay so what you see is the water
    // you'll race. Race/series keep the two-bay toggle — pickBay stays theirs.
    const pickCourse = useCallback((c) => {
        if (ttCourseRef.current.key === c.key) return
        ttCourseRef.current = c; setTtCourse(c)
        if (bayRef.current !== c.bay) { bayRef.current = c.bay; setBay(c.bay) }
        if (previewRef.current) previewRef.current()
    }, [])
    // #6168 BAY SERIES: the attract picker chooses RACE or the 4-race season;
    // the season lives in a ref (it outlives renders) and the over-screen
    // sheet in state (it paints). #6846 adds TIME TRIAL — the third mode.
    const [mode, setModeUI] = useState('race')         // 'race' | 'series' | 'time'
    // #9279 couch two-player — the picker's 2P seat (P2 rides MAKO, seat 1).
    const [couchUI, setCouchUI] = useState(false)
    const couchRef = useRef(false)
    const modeRef = useRef('race')
    const ttBestRef = useRef(null)                    // #6846: the bay's record as this session knows it
    const padVerbRef = useRef(null)                   // #11684: the live A-face word ('SPIN' in air, null at rest)
    // #10438: the stunt book as this session knows it + the horn guard (the
    // run settles once — at the horn, or at a lap-3 crossing before it).
    const stuntBestRef = useRef(null)
    const stuntSettledRef = useRef(false)
    const ttBookSplitsRef = useRef(null)             // #6861 item 2: the book's gate splits as this session knows them
    const runSplitsRef = useRef([])                  // #6861 item 2: this run's gate seconds (last pass per gate)
    const ttTraceRef = useRef([])                   // #6861 item 1: this run's hero trace (memory until the line)
    const ttGhostRef = useRef(null)                // #6861 item 1: the book's ghost, parsed once at run start
    const [seriesView, setSeriesView] = useState(null) // settled sheet + carried table for the over screen
    const seriesRef = useRef(null)
    const heroFinishTRef = useRef(0)                   // world time the hero crossed (settle cap anchor)
    // #6168 slice 3 — the WR64 championship pause menu: the cursor rides
    // state (it paints), the pick dispatcher is republished by the effect
    // (house pattern, like startRaceRef) so the render stays handler-free.
    const [seasonSel, setSeasonSel] = useState(0)
    const seasonSelRef = useRef(0)
    const seasonRef = useRef(null)
    const pickMode = useCallback((m) => {
        const next = m === 'series' ? 'series' : m === 'time' ? 'time' : m === 'stunt' ? 'stunt' : 'race'
        if (modeRef.current === next) return
        modeRef.current = next; setModeUI(next)
        // #9279: couch two-player is a RACE-mode seat — leaving RACE retires it.
        if (next !== 'race' && couchRef.current) { couchRef.current = false; setCouchUI(false) }
        // #10115: the rider seat is a RACE-mode pick too — leaving RACE retires
        // it, so series/TT/rooms always fly the KAI canon.
        if (next !== 'race' && rideRef.current) { rideRef.current = 0; setRideUI(0) }
        // #6861 item 5: entering TIME TRIALS lands on the first course of
        // the bay the picker was already showing — no silent course swap.
        // #10438: STUNT rides the same course ring, so it lands the same way.
        if (next === 'time' || next === 'stunt') {
            const c = TT_COURSES.find((x) => x.bay === bayRef.current) || TT_COURSES[0]
            ttCourseRef.current = c; setTtCourse(c)
        }
    }, [])
    // #9279 couch two-player — C on the picker (or the 2P button) seats P2 on
    // MAKO: seat 1, the room's own canon (net.js seatHull). Desktop keyboard
    // only, per Jon's multiplayer law; the sim hears a second live pad through
    // the seatPads channel #3220 already built — never a new rule.
    const toggleCouch = useCallback(() => {
        couchRef.current = !couchRef.current
        setCouchUI(couchRef.current)
        // #10115: P2 owns MAKO — a MAKO pick cannot stand beside the 2P seat.
        if (couchRef.current && rideRef.current === 1) { rideRef.current = 0; setRideUI(0) }
    }, [])
    // #10115 — the WR64 menu moment: the picker seats the player on a rider
    // (KAI · MAKO · TUNDRA). Cosmetic — the riders fly the same hull; the
    // picked rider's ink wears seat 0 on the water and the booked field takes
    // the swapped names. The couch 2P seat owns MAKO, so pickRide refuses it
    // while 2P is seated. R on the keyboard cycles the same row.
    const [ride, setRideUI] = useState(0)
    const rideRef = useRef(0)
    // #13055 scout r35 — the boost strips' own meshes, rebuilt when a new
    // course's pad table arrives (bay, mode and TT course each carry their
    // own). Draw-only: the sim's pads, their timers and the hash never see
    // this — the same law as #2565's flush seating.
    const padStrips = useRef({ pads: null, meshes: [] })
    // #10141: the hull-ink bridge. The scene effect paints the fleet once at
    // mount and startRaceWith repaints it at the line — but the attract demo
    // hull kept the mount colour until the race started, so the picker's pick
    // never reached the preview water. The effect publishes the mesh pair
    // (hulls + ghost + a live crafts getter) here; the repaint rides the
    // `ride` state below, so every seat change — chip, R, the retire paths —
    // wears the pick the moment it moves. Render layer only: the sim, the
    // hash and the wire still never read the colour, and rooms keep the seat
    // canon (the chip and R are unreachable while a room is up, so a pick can
    // only ever exist offline).
    const hullInkRef = useRef(null)
    const recolorHulls = useCallback(() => {
        const h = hullInkRef.current
        if (!h) return
        const crafts = h.craftsOf()
        const r = rideRef.current
        crafts.forEach((c) => { if (h.ski[c.id]) h.ski[c.id].hullMat.color.setHex(rideInk(crafts, c, r)) })
        if (h.ghost) h.ghost.hullMat.color.setHex(rideInk(crafts, crafts[0], r))
    }, [])
    useEffect(() => { recolorHulls() }, [ride, recolorHulls])
    const pickRide = useCallback((i) => {
        const seat = couchRef.current && i === 1 ? 0 : i
        if (rideRef.current === seat) return
        rideRef.current = seat; setRideUI(seat)
    }, [])
    // #11108 scout r20 — THE CHAMPIONSHIP'S CLASS. WR64 ran its championship
    // in tiers (Normal, Hard, Expert), each its own field; this cabinet had
    // one field forever. The FIELD row on the series picker seats the season's
    // class: a setup law read at the line, never a play law — the sea, the
    // wire and the hash never see it. T on the keyboard cycles the same row.
    const [tier, setTierUI] = useState(0)
    const tierRef = useRef(0)
    const pickTier = useCallback((i) => {
        const n = ((i % SERIES_TIERS.length) + SERIES_TIERS.length) % SERIES_TIERS.length
        if (tierRef.current === n) return
        tierRef.current = n; setTierUI(n)
    }, [])
    // #6861 items 3+5+8: the RECORD BOOK surface rides the picker. RESET
    // is two taps — first arms (red ink), second erases every course; the
    // arm times out so a stray tap can never wipe the book unasked.
    const [ttResetArm, setTtResetArm] = useState(false)
    useEffect(() => {
        if (!ttResetArm) return
        const t = setTimeout(() => setTtResetArm(false), 3200)
        return () => clearTimeout(t)
    }, [ttResetArm])
    useEffect(() => { if (screen !== 'attract') setTtResetArm(false) }, [screen])

    // Pause must silence the loop voice; resume restarts it (the next simTick
    // re-winds it to the hull's speed) — otherwise the engine hums under the sheet.
    const setPause = useCallback((on) => {
        if (pausedRef.current === on) return
        pausedRef.current = on
        setPaused(on)
        // #6168 slice 3: the championship menu opens with the cursor on
        // CONTINUE (WR64's pause sheet always lands on the resume row).
        if (on) { seasonSelRef.current = 0; setSeasonSel(0); audioController.stopLoopVoice() }
        else audioController.startLoopVoice(52)
    }, [])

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
        // phone budget (the issue's SHORE weak-spot): ratio capped hard, never
        // a shadow map, one geometry-heavy mesh total.
        renderer.setPixelRatio(LITE ? 1 : Math.min(window.devicePixelRatio || 1, 2))

        const scene = new THREE.Scene()
        // #4129 item 2: the headlands ring the bay at ~R=210 — WITHOUT
        // scene fog they sat fully saturated against the sky at the far
        // shore, reading as a flat silhouette band behind the sea. The sea
        // shader fogs by its own formula; everything else (headlands,
        // beach, buoys) rides a FogExp2 keyed to the same storm blend the
        // sea uses, so the shore blends into the horizon the same way.
        scene.fog = new THREE.FogExp2(0xcfe6ef, 0.0044)
        const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1600)
        scene.add(camera)
        // #9279 couch two-player — the SECOND viewport's chase eye (P2/MAKO).
        // Built once, eased only while a couch RACE lives; every other screen
        // keeps the single composed camera above.
        const camera2 = new THREE.PerspectiveCamera(62, 1, 0.1, 1600)
        const lights = makeLights()
        const sunLight = lights[0]
        const hemiLight = lights[1]
        scene.add(...lights)
        const sky = makeSky()
        scene.add(sky)
        const sea = makeSea()
        scene.add(sea.mesh)

        const buoys = []
        let gs = makeGame(freshSeed(), bayRef.current)
        const lastGate = gs.course.gates.length - 1
        gs.course.gates.forEach((g0, gi) => {
            const b = makeBuoy(g0.color === 'red' ? 0xe4382b : 0xffc21f)
            b.position.set(g0.x, 0, g0.z)
            // #10104: THE LINE — the gate that ends the race wears a checkered
            // gantry as a child of its buoy (bob, roll, rain-dim and the
            // reflection layer ride free with the parent). The yaw is kept live
            // in the render loop: a re-rolled seed slides this gate along the
            // ellipse, tangent and all.
            if (gi === lastGate) {
                const fg = makeFinishGate()
                b.userData.gantry = fg
                b.add(fg)
            }
            scene.add(b)
            buoys.push(b)
        })

        // #10585: the stunt ring line's meshes — invisible until a POINTS RUN
        // seats gs.rings; the render loop drives the bob, the facing and the
        // collect FX. Two per gate gap, the sim's own count.
        const ringMeshes = []
        for (let ri = 0; ri < 2 * N_GATES; ri++) {
            const m = makeStuntRing()
            m.visible = false
            scene.add(m)
            ringMeshes.push(m)
        }

        // the moorings (#3159): seeded props in the infield — sloops + a bell
        // buoy so the bay is lived-in. No colliders, no sim: pure decoration.
        const scenery = boatSpots(gs.course.seed).map((s) => {
            const g = s.bell ? makeBellBuoy() : makeBoat(s.hue)
            scene.add(g)
            return { ...s, g }
        })
        const bellSpot = scenery.find((s) => s.bell)
        let bellCool = 0
        let moorSeed = gs.course.seed

        // gulls (#3218): a flock wheels over that anchorage — same seed as the
        // fleet it circles. Decoration only; like the sloops, the sim never
        // sees the birds.
        let flock = gullSpots(moorSeed)
        const gullMeshes = flock.birds.map(() => {
            const g = makeGull()
            scene.add(g)
            return g
        })

        const skiMeshes = gs.crafts.map((c) => {
            // #10115: the hull wears the picker's seat — seat 0 takes the
            // picked rider's ink and the swapped rival takes KAI's (cosmetic;
            // the sim reads neither colour nor name for its laws).
            const s = makeSki(rideInk(gs.crafts, c, rideRef.current))
            scene.add(s.root)
            // #6790: the rig keeps its own material list for the camera-jam
            // fade — a rival hull that wanders into the chase-cam's space
            // dissolves instead of filling the frame. baseOpacity/baseTransparent
            // are captured once so the fade restores exactly what was composed.
            const jamMats = []
            s.root.traverse((o) => {
                if (o.material && !jamMats.includes(o.material)) {
                    o.material.userData.baseOpacity = o.material.opacity
                    o.material.userData.baseTransparent = o.material.transparent
                    jamMats.push(o.material)
                }
            })
            s.jamMats = jamMats
            s.jamFade = 1
            s.jamSolid = true
            return s
        })

        // #6861 item 1: the ghost hull — a translucent replay of the best
        // run's trace. makeSki mints fresh materials per call, so dimming
        // this rig can't touch the jam-fade captures on the live hulls.
        // Not on REFL_LAYER: the ghost is a memory, not a body on the water.
        const ghostSki = makeSki(rideInk(gs.crafts, gs.crafts[0], rideRef.current))
        ghostSki.root.traverse((o) => {
            if (o.material) { o.material.transparent = true; o.material.opacity = 0.35; o.material.depthWrite = false }
        })
        ghostSki.flame.visible = false
        ghostSki.root.visible = false
        scene.add(ghostSki.root)

        // #10141: publish the hull pair to the picker — the demo hull takes
        // the picked rider's ink the moment the seat moves, not only at the
        // line. craftsOf reads the live sim's table, so a rerolled preview
        // (or a series cut) repaints against the current field.
        hullInkRef.current = { ski: skiMeshes, ghost: ghostSki, craftsOf: () => gs.crafts }

        // #6168 rung 9: the hull reflection — a mirrored camera renders
        // everything on REFL_LAYER into a low-res target the sea shader
        // samples. LITE (CI/SwiftShader) skips the RT pass entirely:
        // uReflStr stays 0 and the water is untouched.
        const refl = makeReflection(renderer)
        sea.mat.uniforms.uRefl.value = refl.rt.texture
        // lights are layer-tested too — the mirror pass needs its own sun/sky
        for (const l of lights) enableReflectionLayer(l)
        enableReflectionLayer(sky)
        for (const b of buoys) enableReflectionLayer(b)
        for (const s of scenery) enableReflectionLayer(s.g)
        for (const s of skiMeshes) enableReflectionLayer(s.root)

        const spray = makeSpray(LITE ? 380 : 700)
        scene.add(spray.pts)
        const wakes = gs.crafts.map(() => {
            const w = makeWake(LITE ? 30 : 44)
            // #6168 rung 10: LITE drops the per-pixel grain fragment term (the
            // surface ride + swell modulation stay — vertex-level, phone-cheap).
            w.mat.uniforms.uGrain.value = LITE ? 0 : 1
            scene.add(w.glowMesh)
            scene.add(w.mesh)
            return w
        })
        const rain = makeRain(LITE ? 240 : 420)
        scene.add(rain.pts)
        // #11917 gap 4 — the TAIL: one rope of world-space points per hull that
        // cannot expire like the spray/wake pools (all ≤2.4 s life). Its head
        // pins to the stern each sim tick, the rest trail and settle — the
        // memory the chase cam was missing at distance. Cosmetic layer only.
        const tails = gs.crafts.map(() => {
            const t = makeTail()
            scene.add(t.mesh)
            return t
        })
        // #12891 — the ROOST CURTAIN: one thrown sheet per hull under the grain.
        // The roost's four render laws are pinned and correct, but points do not
        // knit at chase distance: 2–8 droplet bursts project to 1–3 px ticks and
        // additive only accumulates where particles overlap. The curtain is the
        // surface WR64's bow wake actually is — one sheet per emission, overlapped
        // along the hull's path into a continuous throw knitted to the foam V,
        // with the grain (#4569/#8760/#9884) riding on top as texture. LITE rides
        // fewer sections (the wake's own 30-vs-44 economy); phone-cheap like the
        // ribbon and the tail.
        const curtains = gs.crafts.map(() => {
            const cu = makeRoostCurtain(LITE ? ROOST_LITE_N : ROOST_N)
            scene.add(cu.mesh)
            return cu
        })
        // #3280: pooled rings for the handstand landing flash
        const rings = makeSplashRings(LITE ? 2 : 3)
        rings.rings.forEach((r) => scene.add(r.mesh))
        let stormBlend = bayRef.current === 'storm' ? 1 : 0
        let rainVis = 0                     // smoothed rain at Kai's hull (#3191)
        let rainLastT = 0                   // sim stamp the rain swaddle was last charged to
        // #11305 round 22: the weather rides SIM time, not the render frame
        // (#6301's law applied to the bay). Spawn budget and fall step are
        // charged per DT tick of elapsed sim time, capped at 2 s of catch-up:
        // a 30 fps phone swaddles the same as 60 fps, and a fast-forward
        // capture no longer photographs a dry storm. A stale stamp (fresh
        // race, gs.t back at 0) re-stamps instead of choking the bay dry.
        const pumpRain = (gs2, rainHere, elapsed) => {
            if (elapsed < 0) { rainLastT = gs2.t; return }
            if (elapsed <= 0) return
            const dt = Math.min(2, elapsed)
            rainVis += (rainHere - rainVis) * (1 - Math.exp(-10 * dt))
            rainLastT = gs2.t
            const ticks = Math.min(120, Math.max(1, Math.round(dt / DT)))
            for (let k = 0; k < ticks; k++) {
                if (rainVis > 0.3) rainSpawn(rain, camera.position.x, camera.position.y, camera.position.z, Math.max(2, Math.round(rainVis * (LITE ? 5 : 8))))
                rainStep(rain, DT)
            }
        }

        const camPos = new THREE.Vector3(0, 6, -20)
        // #12432: the framed eye TARGET of the last render frame (pre-ease) —
        // render-only state the DEV hullNdc probe reads so the framing law's
        // pin measures the law, not the ease lag chasing it.
        let camTy = 0
        // #9279 couch two-player — the second eye's own eased position.
        const camPos2 = new THREE.Vector3(0, 6, -20)
        let camInit2 = false
        // #13491 bullet 2 — THE GO WINDOW LIFT constants (render-only; the
        // sim, the hash and the pace laws never read them). On a tight
        // viewport the start pack rides between the eye and the hero at GO
        // (MAKO ~4 m astern puts her back across the bottom quarter of the
        // frame, TUNDRA ~1 m sits AT the eye); for the race-start window the
        // eye climbs GO_LIFT over the pack and the aim rides the hero's head,
        // so the pack sinks to the bottom sliver and the hero + gate own the
        // middle. The eased scalar carries the eye AND the aim back to the
        // composed law once the field spreads or the window closes.
        const GO_LIFT = 1.9          // metres the tight-viewport eye climbs
        const GO_WINDOW_TICKS = 150  // 2.5 s of race — the pack spreads past this
        const GO_WINDOW_SPEED = 6    // m/s — the field is moving and astern by then
        let goLift = 0
        const _v3a = new THREE.Vector3()
        const _v3b = new THREE.Vector3()
        const _v3j = new THREE.Vector3() // #6790: rival-head → NDC for the jam cull
        const _v3k = new THREE.Vector3() // #12374: rival-head → CAMERA space, the behind-plane test
        const _euler = new THREE.Euler()
        const _up = new THREE.Vector3(0, 1, 0)
        const _down = new THREE.Vector3(0, -1, 0)
        const _qy = new THREE.Quaternion()
        let skiJolt = gs.crafts.map(() => 0)
        let airT = gs.crafts.map(() => 0)
        // #6581 item 4: last frame's pop/absorb per craft. The sim emits no
        // event for these cosmetic windows, so the render loop watches the
        // hero's own values for a rising edge and gives the moment a voice.
        let popPrev = gs.crafts.map(() => 0)
        let absorbPrev = gs.crafts.map(() => 0)
        // #6168 rung 27 — HOP VIZ: per-hull airborne tick count for the current
        // segment. The split lives at TOUCHDOWN, where the segment is over:
        // airtime is bimodal at the sea's own scale (chatter ~3 ticks, real
        // sends ~10 s), while pop saturates and vy overlaps mid-air — both
        // measured dead (README rung 27). No mid-air guesswork.
        let airTicks = gs.crafts.map(() => 0)
        // #6972 item 1 — THE SKIP'S OWN MEMORY: set by the takeoff event,
        // spent at the touchdown below. Renderer-side only — the sim never
        // sees it, the pay chain never reads it, nothing hashes it. A hop's
        // air (~0.45 s ≈ 27 ticks) sits OVER SEND_TICKS, so without this
        // flag a skip lands wearing a send's slam and slap; with it, the
        // skip lands as a skip (flat fast sheet, light jolt, hopLand tick,
        // its own tucked pose) and stays out of the send census.
        let hopSeen = gs.crafts.map(() => false)
        const SEND_TICKS = Math.round(0.1 / DT) // census boundary: 6 ticks = 0.1 s
        const HUD_TICKS = 3                    // the AIR chip's own gate: 3 ticks of real air
        // #6168 rung 29 — SLAM READ: within the send class every touchdown used
        // to read the SAME sheet while the sim already captured how hard the
        // hull met the water (c.absorb = clamp(-vy/6) at touchdown, kept for
        // its own voom). The read now scales: slam = SLAM_FLOOR + SLAM_SPAN *
        // absorb — median-preserving (a typical send, absorb ~0.8, reads near
        // the old sheet), tails spread: soft arcs throw fewer flecks and a
        // softer jolt, sky-dives more. Count + jolt only; spread/speed and
        // life constants untouched, trick reads untouched (they carry trick
        // identity, and their absorbs run ~1 anyway). Envelope from constants:
        // chatter 9 < plain floor 20 ≤ med 28 ≤ ceiling 30 < trick jolt floor
        // — a plain send can never out-read a trick (README rung 29).
        const CHATTER_SHEET = 9
        const SLAM_FLOOR = 0.35
        const SLAM_SPAN = 0.65
        // #6168 rung 30: the full-series receipt — the census keeps every
        // emitted (absorb, sheet) pair so the drive leg can prove the mapping
        // is monotone across the WHOLE series, not just at its extremes (the
        // rung-29 gap). Capped: a long session's sends must not grow it.
        const SLAM_SERIES_CAP = 512
        // #6168 rung 32: the cap is the receipt's memory guard, and the guard
        // can never fire in play — measured ceilings: a 3-lap race tops out
        // ≈104 sends and ends ≈184 s in; attract plateaus ≈67–69 once the
        // demo hulls finish (launch is gated by !finished). So the guards read
        // a mutable cap and the DEV-only __tidalTest.cap(n) hook scales it:
        // the mechanism is threshold-independent, and the hook is the only way
        // to exercise the cap path — reset-after-cap included — in a test.
        // #7083: the cap is PER-SERIES. The five series count different
        // events, and the knot series (plain chatter landings) is the thin
        // one — its census drifts with every landing-law change (60 → 39 at
        // rung 42, 22 at #7083's filing, 34 re-measured at the live tip,
        // ±2 run-to-run), so one shared threshold let the binder gate the
        // other four's cap proof. The hook scales one series or all five
        // (`cap(n)` keeps the old shape and clears any override); the
        // production cap 512 is untouched either way.
        const CAP_KEYS = ['slam', 'jolt', 'exitQ', 'knot']
        let seriesCap = SLAM_SERIES_CAP
        const seriesCapOverrides = {}
        const capOf = (key) => seriesCapOverrides[key] ?? seriesCap
        const hopViz = { chipLit: 0, chipSuppressed: 0, hopLandings: 0, sendLandings: 0, taxTells: 0,
            // rung 29: the slam read's own census — every plain-send sheet it
            // emitted, and the absorb at the lightest/heaviest read it saw.
            slamCount: 0, slamLo: Infinity, slamHi: -Infinity, slamLoA: -1, slamHiA: -1,
            // rung 30: the emitted series itself — [clamped absorb, sheet],
            // in emission order, up to SLAM_SERIES_CAP pairs.
            slamSeries: [], slamSeriesCapped: false,
            // rung 31: the SECOND impact read gets its receipt too — every
            // plain send's emitted [clamped absorb, jolt] pair, same cap,
            // same reset paths. The jolt was rung 29's blind spot: no leg
            // read it, so a bowed mapping with correct extremes passed.
            joltCount: 0, joltSeries: [], joltSeriesCapped: false,
            // #6168 rung 33: the THIRD player-visible read gets its receipt —
            // the exit quality `q` (slice 6's law, the cosmetic twin of the
            // landing multiplier) the presentation consumes at every plain
            // landing (settle knot, rooster plume, sound split). The law's
            // brake term is the only input-side one (per hull, per path), so
            // the receipt records the craft-side state the law read — the
            // post-cap throttle, the lean, the clamped absorb — plus the q
            // consumed. The drive leg re-derives the law's commit grid
            // (0.55 · {EXIT_BRAKE, EXIT_COAST, gas}): a stale, constant,
            // transposed, or multiplier-instead-of-quality read falls OFF the
            // grid and the leg goes red. Trick landings are excluded on
            // purpose: the sim sets their exitQ but the presentation never
            // consumes it (their spray/jolt are constants, not the mapping).
            exitQCount: 0, exitQSeries: [], exitQSeriesCapped: false,
            // #6168 rung 34: the FOURTH player-visible read gets its receipt —
            // the settle knot's VALUE. Rung 28 pinned the knot's COUNT (taxTells:
            // a knot is written on every plain chatter landing) but never what
            // it wrote. The knot is the law's retention renormalized — written
            // from the SAME consumed exitQ as the wake and the ring, consumed
            // at the stern stitch (ribbon = KNOT_L · knot). The receipt records
            // [q, knot] at the write site; the drive leg re-checks the FULL
            // renormalization (1−(EMIN+q·(EMAX−EMIN)))/(1−EMIN) from hand-copied
            // constants, so a drifted floor (0.92-era write → 0.4−0.4q) or an
            // inverted read (knot′ = retention) falls off the law. Trick
            // landings never knot — the write sits in the plain branch, and the
            // probe measured 0 trick-chatter landings across 12 natural races.
            knotCount: 0, knotSeries: [], knotSeriesCapped: false,
            chatterSheet: CHATTER_SHEET }
        // #6168 rung 28 — SETTLE KNOT: a chatter landing's send tax, spent on
        // the next stern stitches (pinch + dim, ×0.82 decay each). Measured at
        // a typical loss ~0.15 → −55% width / −68% foam; the caps keep a
        // worst-case hop from erasing the ribbon outright (README rung 28).
        const KNOT_PINCH = 3.0
        const KNOT_DIM = 4.5
        // #6882: the settle-grab tell's visibility floor — the fade echo below
        // 20% of CONV_B (|tell| < 0.07) is too faint to read and would only
        // machine-gun the decay's last ticks; the spray speaks above it.
        const TELL_FLOOR = 0.2
        let settleKnot = gs.crafts.map(() => 0)
        // #6301 item 1: per-hull trough-bite edge flag (rising edge only)
        let biteHot = gs.crafts.map(() => false)
        // #6301 item 2: the grade gates — slope thresholds that fire the climb
        // groan / dive whoosh and the climb spray. Calibrated on 21k grounded
        // ticks (seeds 7/9/13/21 + storm 99/101): p1 −0.42 / p99 +0.52; ≥0.20
        // fires on 16.8% of ticks, ≤−0.18 on 14.5% — felt, not machine-gunned.
        // The shared cooldown keeps a choppy face to one voice.
        const CLIMB_GRADE = 0.20
        const RIDE_GRADE = -0.18
        const GRADE_SND_GAP = 0.5
        // #9868 scout: the teachware legend fades this many ticks into every
        // race (gs.tick counts 60 Hz fixed steps; a fresh race resets it to 0).
        const TEACH_FADE_TICKS = 300
        let gradeSndT = 0
        let seatAirLit = false
        // #3280: smoothed grab-pose weights per hull (flip rail / handstand bow)
        const grabW = gs.crafts.map(() => ({ f: 0, h: 0 }))
        let waveAmbT = 2.0
        let camInit = false
        let engineTick = 0
        let flashPop = 0
        let goUntil = 0 // sim-time stamp: the GO banner lives until gs.t passes it
        // #6861 item 2: per-gate split readout — countdown on the split chip
        let splitFlash = 0
        // #6301 item 6: countdown tick tracking — dots lit this frame vs last,
        // so each red gets its own tick and a new race starts from zero
        let prevLitDots = 0
        // #3281: first-try coach flash — once per session per trick, the chip
        // teaches the move while the pop line screams the score
        let coachFlash = 0
        const coachShown = { flip: false, handstand: false }
        // #9229: the dead button answers back — B on an EMPTY sprint meter is
        // the moment a player learns the charge rule (or decides the button is
        // broken: the scout's portrait leg held BOOST through the opening at
        // boost=0 and saw nothing). One-per-race coach line names the rule;
        // the empty bar itself glows for as long as B is held on it, stamped
        // in SIM time (the #9206 law — a display never counts frames). The
        // pulse re-arms per empty press; the line never repeats inside a race.
        // Render-only: the sim law (charge from clean gates, drain while
        // boosting) never sees a byte — the hash is untouched.
        let boostEmptyShown = false
        let boostPulseUntil = -1
        let boostPulseLit = false

        const keys = new Set()
        // #7070: the press that took the seat is a start, not an input. Every
        // menu says TAP / PRESS ANY KEY and the gas key is one of them, so a
        // player who starts with W (or ▲ on the over screen) holds it through
        // the reds and pays the rung-36 choke for the game's own invitation.
        // Everything held at the seat press joins `swallow` until the physical
        // lift — the pad reads it as nothing. A fresh press after the seat is
        // input again: deliberate throttle through the reds still marks and
        // still pays (sim law untouched, #6788). Key-repeat cannot resurrect a
        // swallowed press: repeats re-add to `keys`, but `down()` keeps
        // filtering until the keyup.
        const swallow = new Set()
        const down = (code) => keys.has(code) && !swallow.has(code)
        const padRef = { throttle: 0, steer: 0, brake: false, a: false, b: false }

        function readPad() {
            let steer = (down('ArrowRight') || down('KeyD') ? 1 : 0) - (down('ArrowLeft') || down('KeyA') ? 1 : 0)
            let throttle = down('ArrowUp') || down('KeyW') ? 1 : 0
            if (padState.engaged) {
                steer = padState.x
                if (padState.y < -0.12) throttle = Math.max(throttle, -padState.y)
            }
            // #6777 — THE one pad. The registry declares method 'stick' (#420),
            // so the default touch pad writes the holder: the fixed stick lands
            // x/y + the quantized bits, the actzone lands a/b, the dpad cross
            // lands the digital directions — and a method game reads the holder
            // (the onePad contract). This game never did: measured on a phone
            // viewport, stick-up 2.5 s moved the hull 0.8 m of swell drift while
            // ArrowUp covered 9.8 m at 6.7 m/s — the whole default touch pad was
            // a knob with no wire. The merge keeps the keys + padState legs
            // (keyboard, physical gamepad) and adds the holder's analog first
            // (soft push rails a gate), its digital bits for the dpad type.
            // Pad shape is untouched — the six-bit wire carries these bits
            // already (#3244 item 6 law), so the lockstep referee covers them.
            if (held.x || held.y) {
                steer = held.x
                if (held.y < -0.12) throttle = Math.max(throttle, -held.y)
            } else {
                steer += (held.right ? 1 : 0) - (held.left ? 1 : 0)
                if (held.up) throttle = Math.max(throttle, 1)
            }
            // #6792 item 2 — air-steer capture, game-side only. Keys deliver +-1
            // (full barrel capture, every tick); an analog touch throw only
            // crosses the sim's 0.7 lock past 41.2 px of the 56 px travel, and
            // never beyond 45.6° off-axis, so a deliberate mid-size thumb throw
            // captures ~3% of what keys capture (measured: scripts/tidalcapture).
            // shapeAirSteer floors a deliberate airborne push at 0.75 — sim law
            // untouched, keys untouched, water untouched (airborne gate below).
            if (gs?.crafts?.[mySeat()]?.airborne) steer = shapeAirSteer(steer, true)
            // physical gamepad axis rides the same analog line
            // #6168 — THE HANDFLIP. The chase cam sits at p − f·behind looking at
            // p + f·5.5 with f = (sin h, cos h), and the mesh is
            // rotation.y = heading, so world +X projects to screen LEFT under
            // this camera (three.js replica of the cam block: NDC x = −0.38 when
            // facing +Z; judgeGate agrees — its "right side" is the −X side).
            // The sim turns heading += steer·TURN_K·…, so a POSITIVE steer swings
            // the nose toward +X = screen LEFT. Every input path fed the sim's
            // raw sign, so ArrowRight / stick-right turned the ski screen-left —
            // inverted against the keys, the stick and the rest of the arcade.
            // Flip ONCE here, at the input boundary: the sim and its hashes,
            // autoPad/rivalPad (world space), the six-bit wire
            // (toWire(readPad()) — both peers run this same code) and recorded
            // replays (sim-space pads, fed straight to step) all keep their
            // semantics; only the human→sim mapping turns.
            padRef.steer = Math.max(-1, Math.min(1, -steer))
            padRef.throttle = throttle
            padRef.brake = down('ArrowDown') || down('KeyS') || held.down
            padRef.a = down('Space') || held.a
            padRef.b = down('ShiftLeft') || down('ShiftRight') || held.b
            return padRef
        }

        // #9279 couch two-player — THE SECOND PAD. Desktop keyboard only (Jon's
        // multiplayer law: two players is a desktop option; no second on-screen
        // touchpad, so the touch legs of readPad stay P1's). The IJKL cluster —
        // WASD belongs to P1, zero collisions: I throttle, K brake, J/L steer,
        // U trick (A), O sprint (B). The steer flip is the same input-boundary
        // law as P1's (the sim turns heading += steer, world +X projects screen
        // LEFT under the chase cam), and the air-steer capture reads P2's OWN
        // hull — the sim law (#6792) untouched, mirrored seat for seat.
        const p2PadRef = { throttle: 0, steer: 0, brake: false, a: false, b: false }
        function readP2Pad() {
            const steerRaw = (down('KeyL') ? 1 : 0) - (down('KeyJ') ? 1 : 0)
            let steer = steerRaw
            if (gs?.crafts?.[1]?.airborne) steer = shapeAirSteer(steer, true)
            p2PadRef.steer = Math.max(-1, Math.min(1, -steer))
            p2PadRef.throttle = down('KeyI') ? 1 : 0
            p2PadRef.brake = down('KeyK')
            p2PadRef.a = down('KeyU')
            p2PadRef.b = down('KeyO')
            return p2PadRef
        }

        // ------------------------------------------------------------- online ----
        // #3220 lockstep race on the #1039 shared lobby: ?net=host /
        // ?net=join&room=CODE / ?relay=ws(s)://host — the same join flow, code
        // and waiting room every multiplayer game uses. Seat i rides hull i:
        // KAI · MAKO · TUNDRA; open seats fly the seeded autopilot. Wire
        // semantics in ./net.js; sampling law in src/utils/lockstep.js;
        // N-peer roster law (#1705) rides ls.setPeers, GravelYard's precedent.
        const nq = new URLSearchParams(window.location.search)
        const netRole = lobbyRole(window.location.search)
        const relayUrl = relayFromQuery(window.location.search)
        const net = {
            active: !!netRole, role: netRole, phase: netRole ? 'idle' : 'off',
            slot: netRole === 'host' ? 0 : -1, code: '', joinHref: '',
            humans: [], racing: false, solo: false, podium: null, hold: null,
            // #3244 item 2 spectate: watch = I'm riding the room's truth (no
            // seat, no pads out); watchers = seats OTHER boxes watch (never
            // riders); hist = the host's pad ring for mid-race joiners.
            // #6168 watchHold = the rejoin ring is in flight (my wire died
            // mid-spectate; the view holds while the ladder carries me home).
            watch: false, watchers: new Set(), hist: createHist(), shBuf: null, watchHold: false,
        }
        // mySeat doubles as my hull: seat i rides hull i, canonical on every box.
        const mySeat = () => (net.active && net.slot >= 0 ? net.slot : 0)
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
        // per-seat pad mirrors holding EXACTLY the bytes each seat sent — both
        // boxes apply identical pads per hull, which is the whole determinism
        // claim (the sim consumes wire bits, never local analog).
        const mirrors = [new Map(), new Map(), new Map()]
        let stalledTicks = 0
        // #3244 item 5: per-boundary hash ring — when the referee bites, the
        // last rows (tick + my hash + every peer hash) show under the banner,
        // copyable, so a reported freeze carries evidence instead of vibes.
        const evidence = createEvidence()
        const ls = createLockStep({
            delay: PAD_DELAY,
            hashEvery: HASH_EVERY,
            send: (m) => {
                if (m.t === 'pad') mirrors[mySeat()].set(m.k, m.p)
                if (net.room) net.room.send(m.t, m)
            },
        })
        const pushNetUi = () => setNetUi(net.active ? {
            role: net.role, phase: net.phase, code: net.code, slot: net.slot,
            // watchers never show as riders (#3244 item 2) — the field a seat
            // fills is the field that races.
            seats: seatModel(SEATS, net.room ? net.room.slots.filter((s) => !net.watchers.has(s)) : (net.slot >= 0 && net.role !== 'watch' ? [net.slot] : [])),
            joinHref: net.joinHref,
            names: RIDE_NAMES,
        } : null)
        const netSay = (m) => { netMsgRef.current = m; setNetMsg(m) }

        // a seat dropped mid-race (#863 law — say so, never stall silently).
        // #3244 item 3 — survivable rejoin: the field HOLDS first. Lockstep
        // stalls every box at the same tick (the dropped seat's first missing
        // pad), so all seas are frozen at one identical state; if the flapper's
        // pads return within HOLD_MS the race simply continues with their hull
        // back — the roster never changed, so there is no state to catch up.
        // Pad replays (replayOwnPads) cover the in-flight pads the room lost
        // while a socket was down: pads are absolute per tick, so late arrival
        // is harmless — the gate just opens when they are all in.
        // Past the window the old takeover fires: the open seat goes back to
        // the seeded autopilot and the pad streams stay absolute, so the
        // remaining boxes keep hashing equal. Alone, the bay hands open seats
        // to the autopilot to finish.
        const seatGone = (seat) => {
            if (!net.racing) return
            if (!net.hold) net.hold = { seats: new Set(), at: Date.now() }
            net.hold.seats.add(seat)
            netSay('RIDER DOWN — HOLDING FOR THEM')
            pushNetUi()
        }
        const seatLost = (seat) => {
            if (!net.racing) return
            net.humans = net.humans.filter((s) => s !== seat)
            ls.setPeers(net.humans.filter((s) => s !== mySeat()))
            gs.crafts.forEach((c, i) => { if (!net.humans.includes(i)) c.human = false })
            net.solo = net.humans.length <= 1
            netSay(net.solo ? 'RIDER DROPPED — FINISHING SOLO' : 'RIDER DROPPED — THEIR SKI COASTS')
            pushNetUi()
        }
        // replayOwnPads re-sends my pads for the ticks around the stall the
        // room may have lost while a socket was down (the pump kept stamping
        // while stalled — those bytes left into the void). The window extends
        // PAD_DELAY+1 ticks BEHIND my tick too: a peer that kept running on
        // buffered pads is that far behind me at the wire-reopen, and its gate
        // waits on the ticks I already spent. Late pads are harmless — a tick
        // only ever runs once, on identical absolute bytes. Bounded: ~2D pads.
        const replayOwnPads = () => {
            if (!net.room) return
            for (const [k, p] of mirrors[mySeat()]) if (k >= gs.tick - PAD_DELAY - 1 && k <= gs.tick + PAD_DELAY) net.room.send('pad', { k, p })
        }

        // #6168 watcher rejoin ring (#3257 twin): my wire died mid-spectate.
        // The view HOLDS on the last truth — the pad gate is closed, so the sea
        // never coasts, and the stall counters below never lie about a rider
        // that left when it was MY wire that died. The #546 ladder carries me
        // back to the same code; the welcome (phase 'waiting') re-announces
        // 'spec'; the host answers sv0 + the WHOLE history and beginSpectate
        // rebuilds the sea at the LIVE tick — the hole my dead wire left is
        // irrelevant, because the history is whole (and sv0's humans heal any
        // roster drift). The ring closes on sv0 (race live), on 'go' (the race
        // ended mid-drop and the next one carries me from tick 0), or dies
        // honestly: the ladder runs out, the room goes offline, or the grace
        // expires with no answer — the race I was watching is over.
        let graceTimer = 0
        const watchRingHold = () => {
            if (net.role !== 'watch' || !net.watch || net.watchHold) return
            net.watchHold = true
            netSay('SIGNAL LOST — REJOINING THE VIEW…')
            pushNetUi()
        }
        const watchRingDead = (msg) => {
            if (!net.watchHold) return
            clearTimeout(graceTimer)
            net.watchHold = false
            net.watch = false
            endToMenu()
            netSay(msg)
        }
        const watchRingGrace = () => {
            clearTimeout(graceTimer)
            graceTimer = setTimeout(() => {
                if (net.watchHold) watchRingDead('THE RACE IS OVER — THE VIEW IS GONE')
            }, 5000)
        }
        const watchRingClimb = () => {
            watchRingHold()
            if (!net.watchHold || !net.code) return
            let attempt = 0
            const climb = () => {
                if (!net.watchHold) return
                if (attempt >= 8) { watchRingDead('SIGNAL LOST — THE VIEW IS GONE'); return }
                attempt++
                net.room.connect(net.code, WATCH_CAP)
                setTimeout(climb, retryDelay(attempt))
            }
            climb()
        }

        const sfx = {
            pass: () => { audioController.playTone(880, 0.07, 'square', 0.10); audioController.playTone(1320, 0.09, 'square', 0.09, 0.07) },
            // #10585: the ring chime — a bright sine climb over the pass's square
            // blip, so a collectible reads as its own voice on the water.
            ring: () => { audioController.playTone(1046, 0.08, 'sine', 0.10); audioController.playTone(1568, 0.10, 'sine', 0.09, 0.06); audioController.playTone(2093, 0.14, 'sine', 0.07, 0.12) },
            miss: () => audioController.playSweep(240, 110, 0.28, 'sawtooth', 0.12),
            trick: () => { audioController.playSweep(1250, 240, 0.2, 'triangle', 0.06); audioController.playNoise(0.1, 0.04); audioController.playTone(660, 0.07, 'square', 0.12); audioController.playTone(880, 0.07, 'square', 0.12, 0.08); audioController.playTone(1320, 0.14, 'square', 0.12, 0.16) },
            splash: () => audioController.playNoise(0.22, 0.14),
            bump: () => audioController.playNoise(0.07, 0.12),
            // QA #6907 (item 1): a CAPPED hit — the episode budget is spent, the
            // hull is shoved but pays nothing. A dull low thud, no crack: same
            // synthesized family as bump(), an octave down and softer, so the
            // bump-economy is audible and "shoved, no damage" reads as a rule.
            bumpCapped: () => { audioController.playSweep(150, 82, 0.16, 'sine', 0.09); audioController.playNoise(0.045, 0.04) },
            lap: () => audioController.playTone(990, 0.12, 'triangle', 0.12),
            go: () => audioController.playSweep(440, 880, 0.3, 'square', 0.14),
            // #12733: the rocket start's voice — a levelled climb over the GO
            // sting's square family, so a timed press reads as power rising.
            rocket: () => { audioController.playSweep(330, 990, 0.22, 'square', 0.12); audioController.playTone(660, 0.18, 'square', 0.10, 0.10) },
            // #6861 item 7: the clock-attack call — a stopwatch wind-up over
            // the first light (two dry ticks, then a rising sweep) so TIME
            // TRIALS sounds different from a grid race before GO.
            ttStart: () => { audioController.playTone(523, 0.05, 'square', 0.1); audioController.playTone(523, 0.05, 'square', 0.1, 0.09); audioController.playSweep(523, 784, 0.24, 'triangle', 0.11, 0, 0.18) },
            // #6788: the false-start buzzer — two detuned saws, a dead flat
            // honk under the GO chime for the seat that jumped the gun.
            jump: () => { audioController.playTone(147, 0.3, 'sawtooth', 0.13); audioController.playTone(139, 0.3, 'sawtooth', 0.1) },
            barrel: () => { audioController.playSweep(330, 990, 0.22, 'triangle', 0.11); audioController.playTone(1100, 0.1, 'square', 0.1, 0.14) },
            // #3276: a flip whooshes over the head; a handstand is a low, held hum
            flip: () => { audioController.playSweep(480, 1480, 0.26, 'sawtooth', 0.07); audioController.playTone(1560, 0.12, 'square', 0.1, 0.2) },
            handstand: () => { audioController.playTone(233, 0.14, 'triangle', 0.13); audioController.playSweep(233, 311, 0.2, 'triangle', 0.09) },
            // #3280: the grab is a short cloth creak; landings read by trick —
            // a flip slams deep, a handstand drives a tight column.
            grab: () => { audioController.playSweep(760, 430, 0.12, 'triangle', 0.05); audioController.playNoise(0.06, 0.03) },
            landFlip: () => { audioController.playSweep(210, 60, 0.3, 'sawtooth', 0.12); audioController.playNoise(0.3, 0.16) },
            swell: () => audioController.playSweep(90, 210, 0.9, 'sine', 0.16),
            // #7017: the bookend — the squall LEAVES the way it came, at a
            // release gain: the inbound rise played in reverse (210→90), softer
            // than swell's 0.16 so it reads as a release, not an arrival, and
            // distinct from rain's lift (150→480) and thunder's noise.
            frontClear: () => audioController.playSweep(210, 90, 0.9, 'sine', 0.11),
            rain: (on) => {
                // the band edge: a wind gust in, a lifting sweep out (#3191)
                if (on) { audioController.playSweep(540, 150, 0.7, 'sine', 0.08); audioController.playNoise(0.55, 0.05) }
                else audioController.playSweep(150, 480, 0.5, 'sine', 0.05)
            },
            airLand: () => { audioController.playSweep(1500, 320, 0.24, 'sine', 0.09); audioController.playNoise(0.14, 0.06) },
            // #6168 rung 27: the sea announces LANDINGS, not takeoffs — a plain
            // send's touchdown is a quiet descending slap under the sheet.
            // Chatter landings stay silent; trick landings keep their own voices.
            sendLand: () => { audioController.playSweep(760, 260, 0.16, 'sine', 0.05); audioController.playNoise(0.1, 0.06) },
            // #6581 item 4: the rider's two moments were silent. POP is a
            // crest-spray tick as the toes leave the water; ABSORB is a deep
            // thud as the hull takes the slap. Gain rides the moment's own
            // strength — a kiss barely whispers, a slam lands heavy.
            pop: (s) => { audioController.playNoise(0.05, 0.025 + 0.05 * s); audioController.playSweep(680, 1450, 0.09, 'triangle', 0.025 + 0.04 * s) },
            absorb: (s) => { audioController.playSweep(118, 44, 0.22, 'sine', 0.07 + 0.08 * s); audioController.playNoise(0.12, 0.035 + 0.05 * s) },
            // #6969: the hop has its own voice — smaller and drier than a
            // launch pop: a quick spring blip under a thin spray. The skip
            // sounds like effort, not a send (the send keeps sfx.pop).
            hop: () => { audioController.playSweep(420, 900, 0.09, 'sine', 0.05); audioController.playNoise(0.05, 0.045) },
            // #6972 item 5: the hop's LANDING tick — the arc's other end.
            // Thinner and drier than sendLand (a skip is a verb, not a slam):
            // a short descending tick under a whisper of noise, so the pair
            // (blip up, tick down) reads as one gesture.
            hopLand: () => { audioController.playSweep(560, 300, 0.08, 'sine', 0.032); audioController.playNoise(0.045, 0.03) },
            // #6301 item 2: the sea's grade gets a voice. CLIMB is a low strain
            // groan as the hull grinds up a face; RIDE is an airy rising whoosh
            // as it drops down one — WR64 sells crests and troughs with audio.
            climb: () => { audioController.playSweep(96, 68, 0.34, 'sawtooth', 0.06); audioController.playNoise(0.2, 0.03) },
            ride: () => { audioController.playSweep(320, 760, 0.3, 'sine', 0.055); audioController.playNoise(0.24, 0.04) },
            // #3281: a deep inverted slam gets its own tail — a low, heavy trough
            landInverted: () => { audioController.playSweep(330, 88, 0.32, 'sawtooth', 0.11); audioController.playNoise(0.30, 0.15) },
            // slice 6 — THE EXIT: the drive-out has a voice. A clean exit
            // chirps up (pitch + gain ride the quality); a bail lands dull.
            exitClean: (q) => { const f = 420 + q * 320; audioController.playSweep(f, f * 2.1, 0.18, 'triangle', 0.055 + q * 0.05) },
            exitScrub: () => audioController.playSweep(170, 58, 0.3, 'sine', 0.11),
            bell: () => { audioController.playTone(1568, 0.5, 'sine', 0.05); audioController.playTone(2349, 0.3, 'sine', 0.016, 0.02) },
            thunder: () => { audioController.playNoise(0.5, 0.12); audioController.playSweep(70, 38, 0.8, 'sawtooth', 0.1) },
            finish: (win) => {
                const base = win ? [523, 659, 784, 1047] : [392, 330, 262]
                base.forEach((f, i) => audioController.playTone(f, 0.16, 'square', 0.12, i * 0.13))
            },
            // #10286: the crown fanfare — the championship end card's voice.
            // A rising triad into a held top note with an octave sparkle over
            // it: ceremony, not the grid's finish() — the season ends in sound.
            crown: () => {
                audioController.playTone(392, 0.13, 'square', 0.10)
                audioController.playTone(523, 0.13, 'square', 0.10, 0.12)
                audioController.playTone(659, 0.13, 'square', 0.10, 0.24)
                audioController.playTone(784, 0.44, 'triangle', 0.12, 0.36)
                audioController.playTone(1568, 0.28, 'sine', 0.05, 0.42)
            },
            // #6249: THE CUT drama — a descending horn as the strike lands.
            // The hero's cut falls darker: a long descent into the deep, a
            // held beat of silence, then a low toll over dead water.
            cut: () => {
                audioController.playTone(330, 0.13, 'sawtooth', 0.11)
                audioController.playTone(262, 0.13, 'sawtooth', 0.11, 0.12)
                audioController.playTone(196, 0.34, 'sawtooth', 0.12, 0.24)
                audioController.playTone(98, 0.3, 'triangle', 0.12, 0.24)
            },
            cutHero: () => {
                audioController.playSweep(233, 58, 0.85, 'sawtooth', 0.13)
                audioController.playNoise(0.4, 0.05)
                audioController.playTone(87, 0.7, 'triangle', 0.14, 1.25)
                audioController.playTone(65, 0.9, 'sine', 0.1, 1.25)
            },
            // #6277: the WR64 menu spoke — the cursor beeped on every step and
            // a chime confirmed picks; QUIT THE GAME closes the season, so it
            // gets the season's own ending. All game-side: the shared overlay
            // stays byte-identical for every other title.
            menuMove: () => audioController.playTone(1245, 0.045, 'square', 0.06),
            menuPick: () => { audioController.playTone(880, 0.06, 'square', 0.09); audioController.playTone(1320, 0.09, 'square', 0.09, 0.055) },
            menuQuit: () => { audioController.playSweep(660, 220, 0.5, 'triangle', 0.1); audioController.playTone(165, 0.4, 'sine', 0.09, 0.4) },
            // #6277: WR64 celebrated a record time. A rising arpeggio lands
            // when the sheet opens (offset past the cut horn); the hero's
            // record rings louder than a CPU's.
            record: (hero) => {
                const g = hero ? 0.14 : 0.07
                ;[523, 659, 784, 1047, 1319].forEach((f, i) => audioController.playTone(f, 0.12, 'square', g, 0.3 + i * 0.09))
            },
            // #6277: RETIRE has weight — a short descending horn as the round
            // is abandoned, under the settle.
            retire: () => {
                audioController.playTone(392, 0.16, 'sawtooth', 0.11)
                audioController.playTone(311, 0.16, 'sawtooth', 0.11, 0.15)
                audioController.playTone(233, 0.3, 'sawtooth', 0.12, 0.3)
            },
        }

        let trickPop = ''
        // #11652 bullet 1 — the callout queue (WR64: one callout speaks at a
        // time). Scout round 25 measured four texts landing at once mid-race
        // — the miss pop, the AIR/BRAKE hint band, the sprint coach line, the
        // penalty chip — reading as one wall over the water. The fix is the
        // issue's first shape: a queue. The two EVENT channels (the pop row
        // and the coach line — the texts that LAND) share one FIFO: one
        // speaks at a time, the rest wait and release oldest-first as each
        // retires; a gameplay pop cuts a speaking coach line short (the
        // quieter tutorial yields its remaining airtime to the event that
        // matters). The STATE lamps — the AIR hint band while airborne
        // (#6785), the penalty chip while the burn is lit (#8006) — are
        // meters, not messages; their state laws are untouched. Render-only:
        // the sim, the laws and the hash never see a style.
        const calloutQ = []
        let calloutLit = '' // 'pop' | 'coach' | '' — the event channel speaking
        const calloutShow = (channel, text) => {
            const hud = hudRef.current
            if (channel === 'pop') {
                if (!hud.pop) return
                hud.pop.textContent = text
                hud.pop.style.opacity = 1
                flashPop = 1
            } else {
                if (!hud.coach) return
                hud.coach.textContent = text
                hud.coach.style.opacity = 1
                coachFlash = 2.6
            }
            calloutLit = channel
        }
        const calloutSay = (channel, text) => {
            if (calloutLit) {
                // A gameplay pop cuts a speaking coach line short — the quieter
                // tutorial yields its remaining airtime to the event that
                // matters. Everything else waits its turn in the FIFO.
                if (channel === 'pop' && calloutLit === 'coach') coachFlash = Math.min(coachFlash, 0.35)
                else {
                    if (calloutQ.length >= 4) calloutQ.shift() // the oldest yields on overflow
                    calloutQ.push({ channel, text })
                    return
                }
            }
            calloutShow(channel, text)
        }
        const calloutRelease = () => {
            if (calloutQ.length) {
                const m = calloutQ.shift()
                calloutShow(m.channel, m.text)
            } else {
                calloutLit = ''
            }
        }
        const popSay = (text) => calloutSay('pop', text)
        const coachSay = (text) => calloutSay('coach', text)
        // #6907 item 3: DEV-only contact-economy log — the throttled bump SFX
        // voices (carrying `capped`) and the attributed bumpLaw hits, recorded
        // as they drain (gs.events is cleared every tick, so the storm-lock leg
        // in tidalpadcheck reads deltas off this rolling buffer + the running
        // total `n`). Vite strips the DEV branch from prod builds.
        const contactLog = []
        let contactCount = 0
        // QA #6907 (item 2): the capped-state the HUD pop last named — the pop
        // fires on the FLIP (paying → free and back), never on every throttled
        // tick, so a 5 s grind says it twice, not 25 times.
        let lastBumpCapped = null
        function drainEvents() {
            const mine = mySeat()
            for (const e of gs.events) {
                if (import.meta.env.DEV && (e.type === 'bump' || e.type === 'bumpLaw')) {
                    contactCount++
                    contactLog.push({ ...e })
                    if (contactLog.length > 512) contactLog.shift()
                }
                // #3220: hull-tagged events belong to that rider's cabinet;
                // untaged ones (swell, flash, frontDone) are the bay's own voice.
                if ('id' in e && e.id !== mine) continue
                const hud = hudRef.current
                if (e.type === 'pass') { sfx.pass(); popSay('CLEAN +100') }
                // #10585: the ring line pays on the pass-through — pop and chime
                // ride the pass idiom; the hoop's swell-and-fade is the render side.
                if (e.type === 'ring') { sfx.ring(); popSay(`RING +${e.pts}`) }
                // #6861 item 2: TT split ledger — this run's gate seconds, and
                // the delta against the book's splits when it has them. Old books
                // without splits degrade to the raw split number, never a delta.
                if (e.type === 'pass' && modeRef.current === 'time' && !net.active && hud.split) {
                    // #10286 rank 3: the book law is "FINAL-lap passes only" — the
                    // ledger write and the chip's delta ride ONE finalLap test, so
                    // the book is a like-for-like ledger. A gate passed clean on an
                    // earlier lap but missed or skipped on the final lap keeps NO
                    // entry (a hole): the loader's every-finite law rejects the book
                    // and both readers degrade to raw gate times (the degrade law
                    // below) — never a cross-lap number. The old last-pass-wins
                    // ledger kept the stale earlier-lap entry, and the next run's
                    // final-lap delta read against it: lap-scale phantoms (a lap-2
                    // entry vs a lap-3 pass printed tens of seconds of delta).
                    const finalLap = (gs.crafts[0]?.lap ?? 1) >= LAPS
                    if (finalLap) runSplitsRef.current[e.i] = e.t * DT
                    const bookSplit = ttBookSplitsRef.current ? ttBookSplitsRef.current[e.i] : null
                    if (Number.isFinite(bookSplit) && finalLap) {
                        const d = e.t * DT - bookSplit
                        hud.split.textContent = `G${e.i + 1} ${d >= 0 ? '+' : '-'}${Math.abs(d).toFixed(2)}`
                        hud.split.style.color = d > 0 ? '#ff8d80' : '#6ee7a0'
                    } else {
                        hud.split.textContent = `G${e.i + 1} ${(e.t * DT).toFixed(2)}`
                        hud.split.style.color = '#cfe9f2'
                    }
                    hud.split.style.opacity = 1
                    splitFlash = 2.2
                }
                if (e.type === 'miss') { sfx.miss(); trickPop = ''; popSay('MISS — THROTTLE DOWN') }
                // #6788 rung 36: the jump bill — the pop line names it while the
                // penalty chip (hud.pen, fed by the same penalty the sim pays) lights.
                if (e.type === 'jump') { sfx.jump(); trickPop = ''; popSay('JUMPED THE GUN — CHOKE AT GO') }
                // #12733: the rocket start — the pop names the manual's reward
                // ("power level rises up to Max Power") on the timed press.
                if (e.type === 'rocket') { sfx.rocket(); trickPop = ''; popSay('ROCKET START — MAX POWER') }
                // #10286 ranked gap 3: the pay tick gets the trick's own colour in
                // the world. The splash-ring pool (the game's own additive motion
                // language) flashes tinted at the hull on each pay, so a barrel
                // never reads like a flip and a handstand never reads like a spin.
                // Presentation only: sim, pads and scoring stay byte-identical.
                const trickRing = { trick: 0x7dd3fc, barrel: 0xfbbf24, flip: 0xf1f5f9, handstand: 0xfda4af }[e.type]
                if (trickRing != null) {
                    const tc = gs.crafts[e.id]
                    if (tc) rings.flash(tc.x, tc.y + 0.06, tc.z, trickRing)
                }
                if (e.type === 'trick') { sfx.trick(); trickPop = 'TRICK! +250'; popSay(trickPop) }
                if (e.type === 'barrel') { sfx.barrel(); trickPop = 'BARREL ROLL +200'; popSay(trickPop) }
                if (e.type === 'flip') { sfx.flip(); trickPop = 'BACK FLIP +300'; popSay(trickPop); if (!coachShown.flip) { coachShown.flip = true; coachSay('FIRST BACK FLIP — BRAKE ALONE IN AIR') } }
                if (e.type === 'handstand') { sfx.handstand(); trickPop = `HANDSTAND ×${e.n} +${e.pts}`; popSay(trickPop); if (!coachShown.handstand) { coachShown.handstand = true; coachSay('FIRST HANDSTAND — BRAKE + GAS TO HOLD') } }
                if (e.type === 'airbonus') {
                    // the hang-time pays — whoosh in, bank the air
                    sfx.airLand()
                    popSay(`${trickPop || 'TRICK'} · +${e.pts} AIR`)
                }
                if (e.type === 'swell') { sfx.swell(); popSay(`SQUALL INBOUND — LAP ${e.lap}`) }
                // #7017: the cycle's closing beat — the front cleared the far
                // side and the new sea is underneath. The bay's own voice
                // (untagged, like swell/flash): a receding sweep answers the
                // inbound rise, and the pop line answers swell's.
                if (e.type === 'frontDone') { sfx.frontClear(); popSay('SQUALL PASSED — THE NEW SEA') }
                if (e.type === 'flash') sfx.thunder()
                if (e.type === 'rain') {
                    sfx.rain(e.on)
                    if (e.on) popSay('IN THE SQUALL — HOLD YOUR LINE')
                }
                if (e.type === 'splashes') sfx.splash()
                // #6969: the hop speaks for itself — no HUD pop, no points; a
                // verb, not a score. The splash of the landing rides lastLand.
                // #6972 item 1: the event also names the hull — the renderer's
                // own memory of "this air is a skip", read at touchdown.
                if (e.type === 'hop') { sfx.hop(); hopSeen[e.id] = true }
                if (e.type === 'bump') {
                    (e.capped ? sfx.bumpCapped() : sfx.bump())
                    // QA #6907 (item 2): the economy READS on the HUD too — the
                    // pop line names the state flip, mirroring item 1's capped
                    // voice: a paying hit says RAMMED, a spent-budget shove says
                    // SHOVED — NO DAMAGE, so "free" reads as the rule, not a bug.
                    if (e.capped !== lastBumpCapped) {
                        lastBumpCapped = e.capped
                        popSay(e.capped ? 'SHOVED — NO DAMAGE' : 'RAMMED — TOLL PAID')
                    }
                }
                if (e.type === 'lap') sfx.lap()
                if (e.type === 'finish') {
                    // #10438 STUNT MODE: the horn owns the run's end — but a
                    // lap-3 crossing BEFORE the horn still settles, on POINTS
                    // and never on the line (settleStunt guards double-settle).
                    if (modeRef.current === 'stunt' && !net.active && !seriesRef.current) { settleStunt(); return }
                    // #9165: the line IS the clock — book the event's own hull's
                    // finishT (the sim booked it at the crossing tick), never
                    // drain-time gs.t: on a catch-up frame the drain lands ticks
                    // late and the header time / saved TT best would read a time
                    // the FIELD RESULT row (which prints finishT) does not agree
                    // with — one race, two times. Splits already ride e.t * DT.
                    const her = gs.crafts.find((c) => c.id === e.id)
                    const finishT = her && her.finished ? her.finishT : gs.t
                    sfx.finish(gs.rank === 1)
                    audioController.stopLoopVoice()
                    // #6846 TIME TRIALS: the line is the clock — WR64 records
                    // the run, and this cabinet keeps each course's best on the
                    // machine. The book is read at the line (never cached
                    // stale), so a record only ever improves. #6861 item 5:
                    // the book keys off the COURSE (ttCourseRef), not gs.stage
                    // — two courses can share a bay, and STORM II must not
                    // write into STORM's book.
                    let tt = null
                    if (modeRef.current === 'time' && !net.active && !seriesRef.current) {
                        const course = ttCourseRef.current
                        const prev = loadTTBest(course.key)
                        // #9848 bullet 2: the splits book is read at the line with
                        // the best (never cached stale), BEFORE the record save
                        // overwrites it — the card's deltas are against the run
                        // this one just beat, so a record shows WHERE it moved.
                        const prevSplits = loadTTSplits(course.key)
                        const record = prev == null || finishT < prev
                        // #9375: the streak rides the record — consecutive
                        // record runs on the course; a run that does not beat
                        // the book zeroes the ledger (it counts improvements).
                        const streak = record ? loadTTStreak(course.key) + 1 : 0
                        if (record) { saveTTBest(course.key, finishT); saveTTSplits(course.key, runSplitsRef.current); saveTTGhost(course.key, ttTraceRef.current); saveTTStreak(course.key, streak); ttBestRef.current = finishT; sfx.record(true) }
                        else clearTTStreak(course.key)
                        // #9165: tt carries the booked time — the record pill's
                        // ▼margin (prev − t) reads it; without t that row printed
                        // ▼NaN on every machine with a prior best.
                        // #9848 bullet 2: the sheet books the gates too — this
                        // run's per-gate seconds and the book they are measured
                        // against. An old book without splits degrades to raw
                        // gate times, never a delta (same law as the mid-run chip).
                        tt = { record, prev, name: course.name, t: finishT, streak, splits: runSplitsRef.current.slice(), prevSplits }
                    }
                    // #7342: the solo RACE books the WHOLE field at the hero's
                    // line — fieldRows(gs) rides the sim's own state (finished
                    // by finishT, still-on-the-water by progress, no invented
                    // times) and freezes with the sheet. Series, TIME TRIAL and
                    // rooms book their own field (seriesView / the TT block /
                    // ROOM PODIUM) — this capture is RACE-mode only.
                    const soloRace = modeRef.current === 'race' && !net.active && !seriesRef.current
                    // Scout round 18 (#10751): the cabinet remembers the bay's
                    // best race. The book is read at the line (never cached
                    // stale), so a record only ever improves — same law as the
                    // TT and STUNT books. Only a booked crossing records (the
                    // seat filter above means this is the local rider's line,
                    // and her.finished means the line itself); the season keeps
                    // its own RECORD-badge law, rooms keep their podium, and
                    // the book stays the machine's — presentation and memory
                    // only, the sim never sees a byte.
                    let raceBook = null
                    if (soloRace && her && her.finished) {
                        const prev = loadRaceBest(gs.stage)
                        const record = prev == null || finishT < prev
                        if (record) { saveRaceBest(gs.stage, finishT); sfx.record(true) }
                        raceBook = { record, prev, t: finishT }
                    }
                    // #10115: the booked field wears the picker's seat — the
                    // swapped names ride this display copy (fieldRows is the
                    // sim's own freeze; the sheet reads what we hand it).
                    const field = fieldRows(gs)
                    if (rideRef.current) for (const row of field) row.name = rideName(gs.crafts, row, rideRef.current)
                    setResult({ place: gs.rank, t: finishT, score: gs.score, tricks: gs.score >= 2000, stage: gs.stage, ...(tt ? { tt } : {}), ...(soloRace ? { field } : {}), ...(raceBook ? { raceBook } : {}) })
                    if (seriesRef.current && !net.active) {
                        // #6168: in a BAY SERIES race the hero's line is not the
                        // end — WR64 pays on the final sheet, so the field keeps
                        // racing and the season settles when every hull crosses.
                        // #9165: the cap anchors at the CROSSING (finishT), the
                        // same booked time the sheet prints.
                        heroFinishTRef.current = finishT
                        popSay(`FINISHED P${gs.rank} — THE FIELD RACES ON`)
                    } else {
                        setMode('over')
                    }
                }
            }
        }

        // #10438 STUNT MODE: the horn owns the run's end. WR64's stunt mode is
        // a points run against the clock — the FAQ's "3000 point record at
        // Glacier Coast" is a per-course point book — so this cabinet banks
        // every point the trick economy pays until the horn, then keeps each
        // course's best POINTS on the machine. The book is read at the horn
        // (never cached stale), so a record only ever improves. The sheet
        // speaks the trials' record language with points going UP.
        const settleStunt = () => {
            if (stuntSettledRef.current) return
            stuntSettledRef.current = true
            const course = ttCourseRef.current
            const prev = loadStuntBest(course.key)
            const pts = gs.score
            const record = prev == null || pts > prev
            if (record) { saveStuntBest(course.key, pts); stuntBestRef.current = pts; sfx.record(true) }
            else sfx.finish(false)
            audioController.stopLoopVoice()
            setResult({
                place: gs.rank, t: gs.t, score: gs.score, tricks: gs.score >= 2000, stage: gs.stage,
                stunt: { record, prev, name: course.name, pts, clock: STUNT_CLOCK, early: gs.t < STUNT_CLOCK, rings: gs.ringsTaken || 0, ringsTotal: (gs.rings || []).length },
            })
            setMode('over')
        }

        // #6168 BAY SERIES: the season settles on the FIELD, not on the hero's
        // line — every hull crossed (or the settle cap expired) and the WR64
        // table pays onto the carried standings. Pure law lives in series.js.
        const settleSeriesRace = () => {
            const sr = seriesRef.current
            if (!sr || sr.results[sr.race]) return
            // #6168 slice 3: a RETIRE flags the hero row — WR64's abandon-the-
            // round law: it settles LAST and the table pays it ZERO.
            const heroRetired = !!sr.retired
            const order = settleOrder(gs.crafts.map((c) => ({ id: c.id, finished: c.finished, finishT: c.finishT, rank: rankAt(gs, c.id), retired: heroRetired && c.id === 0 })))
            const rows = order.map((id) => {
                const c = gs.crafts.find((x) => x.id === id)
                return { id, name: c.name, finishT: c.finishT, score: c.score, finished: c.finished, retired: heroRetired && id === 0 }
            })
            // #6168 slice 3: WR64 — "whenever a record time occurs, it will be
            // recorded." Records read the table BEFORE awardRace carries the
            // new bests forward (a retired/DNF row never records).
            const records = recordRows(rows, sr.standings)
            // #6277 item 4: the delta marker needs the carried best BEFORE
            // awardRace moves it — presentation data read off the same table,
            // the law itself is untouched.
            const prevBest = {}
            for (const r of rows) prevBest[r.id] = sr.standings[r.id] ? sr.standings[r.id].best : Infinity
            const points = awardRace(rows, sr.standings)
            rows.forEach((r, i) => { r.points = points[i] })
            const retired = !!sr.retired
            sr.retired = false // the flag is transient — one round, one settle
            sr.results.push({ race: sr.race, rows })
            // #6168 slice 2 THE CUT: at the season midpoint the bottom hull on
            // the carried table is struck from the championship. A CPU cut
            // shrinks the field for the back half (sr.out feeds makeGame);
            // a hero cut ends the season — ELIMINATED, retry the same seed.
            const cutId = theCut(sr)
            const eliminated = cutId === 0
            if (cutId !== null) { sr.out = [cutId]; sr.eliminated = eliminated; if (eliminated) sfx.cutHero(); else sfx.cut() }
            // #6277: the round's voices land with the sheet — a retire horn
            // (not under the elimination toll: that voice already ends the
            // season), and the record arpeggio when anyone beat their carry.
            if (retired && !eliminated) sfx.retire()
            if (records.length > 0) sfx.record(records.includes(0))
            const last = seriesDone(sr) || eliminated
            // #10286: the season's crown lands with the final sheet — the
            // ceremony's voice over the settle, not under it.
            if (last && !eliminated) sfx.crown()
            const table = standingsTable(sr.standings, RIDE_NAMES)
            heroFinishTRef.current = 0
            sr.race += 1
            // #10286: the recap the champion card reads — one row per settled
            // race, off the sheets the season already wrote (presentation only;
            // the law above is untouched).
            const recap = sr.results.map((res, i) => {
                const hero = res.rows.find((r) => r.id === 0)
                return {
                    n: i + 1,
                    bay: sr.schedule[i].bay,
                    winner: res.rows[0] ? res.rows[0].name : '—',
                    heroPlace: hero ? res.rows.indexOf(hero) + 1 : 0,
                    heroPts: hero ? hero.points : 0,
                    heroRetired: !!(hero && hero.retired),
                }
            })
            setSeriesView({
                race: sr.results.length, rows, table, done: last,
                recap,
                champion: last && !eliminated ? champion(table) : null,
                nextBay: last ? null : sr.schedule[sr.race].bay,
                // #6850 item 2: the upcoming course's gate rhythm, off the SAME
                // seed the next race will run — the sheet can't preview a
                // course the race won't have.
                nextCourse: last ? null : coursePreview(sr.schedule[sr.race].seed),
                cut: cutId !== null ? { id: cutId, name: RIDE_NAMES[cutId] } : null,
                eliminated,
                out: sr.out.slice(),
                // #6168 slice 3: the record law + the retire voice for the sheet
                records, retired,
                // #6277 item 4: the carried best each row entered the round with
                prevBest,
            })
            setMode('over')
        }
        const checkSeriesSettle = () => {
            const sr = seriesRef.current
            // the settle belongs to the LIVE race screen only — once the sheet
            // is up the same field must never pay a second time
            if (screenRef.current !== 'play') return
            if (!sr || sr.results[sr.race] || !gs.crafts[0].finished) return
            const allIn = gs.crafts.every((c) => c.finished)
            const timedOut = heroFinishTRef.current > 0 && gs.t - heroFinishTRef.current > SETTLE_CAP_S
            if (allIn || timedOut) settleSeriesRace()
        }

        // #6168 slice 3 — the WR64 championship pause menu, in the original's
        // four voices: CONTINUE (the pause toggle itself), RETIRE (abandon
        // this round — zero points, the field settles now), START FROM
        // BEGINNING (the whole GP again: same base seed, same schedule, race
        // 1, table cleared) and QUIT THE GAME (leave the season for the bay).
        const retireSeason = () => {
            const sr = seriesRef.current
            // a hero already over the line has nothing to retire — the round
            // is theirs either way; the menu just resumes (with the pick chime:
            // the RETIRE voice belongs to a settle that never happens).
            if (!sr || sr.results[sr.race] || gs.crafts[0].finished) { sfx.menuPick(); setPause(false); return }
            sr.retired = true
            settleSeriesRace() // WR64 ends the round on a retire — settle now
            setPause(false)
        }
        const restartSeason = () => {
            const sr = seriesRef.current
            if (!sr) return
            // same base → same seeded schedule and field skills, race 1
            const ns = createSeries(sr.base, sr.schedule[0].bay)
            seriesRef.current = ns
            heroFinishTRef.current = 0
            setSeriesView(null)
            const r0 = ns.schedule[0]
            startRaceWith(r0.seed, r0.bay, false)
            setPause(false)
        }
        const quitSeason = () => {
            // the bay's exit law already clears any season in progress
            endToMenu()
            setPause(false)
        }
        // the render side picks by index — 0 CONTINUE … 3 QUIT (WR64 order).
        // #6277: every pick speaks — CONTINUE/RESTART chime, QUIT closes the
        // season with its own ending; RETIRE's voice is the settle's horn.
        seasonRef.current = {
            pick: (i) => {
                if (i === 0) { sfx.menuPick(); setPause(false) }
                else if (i === 1) retireSeason()
                else if (i === 2) { sfx.menuPick(); restartSeason() }
                else { sfx.menuQuit(); quitSeason() }
            },
        }

        let prevGo = false
        let prevGrab = 'none'
        function simTick() {
            const playing = screenRef.current === 'play'
            const wasAir = gs.crafts.map((c) => c.airborne)
            if (net.racing && net.active) {
                // Wire law (#531): pump pads exactly D ahead, run tick k only
                // when every peer's pad for k has landed. While stalled the bay
                // keeps painting; after ~2 s the banner says why.
                const k = gs.tick
                ls.pumpTo(k + PAD_DELAY, () => toWire(readPad()))
                const alone = net.solo || net.humans.length <= 1
                // #3244 item 3: hold bookkeeping — a held seat whose pads are
                // flowing again at the stalled tick is back (pads are its proof
                // of life and of identity); the window expiring hands the ski
                // to the autopilot for good (the old takeover, unchanged).
                if (net.hold) {
                    for (const s of [...net.hold.seats]) { const m = mirrors[s]; if (m && m.has(gs.tick)) net.hold.seats.delete(s) }
                    if (net.hold.seats.size === 0) {
                        net.hold = null
                        replayOwnPads()
                        netSay('RIDER BACK — GO')
                    } else if (Date.now() - net.hold.at > HOLD_MS) {
                        const lostSeats = [...net.hold.seats]
                        net.hold = null
                        for (const s of lostSeats) seatLost(s)
                    }
                }
                if (!alone && !ls.ready(k)) {
                    stalledTicks++
                    if (stalledTicks === 120 && !net.hold) netSay('HOLD ON — SYNCING THE FIELD…')
                    return
                }
                if (stalledTicks > 0 && netMsgRef.current.startsWith('HOLD ON')) netSay('')
                stalledTicks = 0
                // hull 0 is fed from ITS own wire bytes (mine as host, the
                // host's as guest) — never local analog, or the boxes diverge.
                const padIn = fromWire(mirrors[0].get(k) || toWire({}))
                step(gs, padIn, assembleSeatPads(mirrors, k, net.humans))
                // #3244 item 2: the host rings every pad it applies, so a
                // watcher that arrives mid-race can replay the race to now.
                if (net.role === 'host') net.hist.record(k, mirrors)
                if (!alone && k % HASH_EVERY === 0) {
                    const h = stateHash(gs)
                    evidence.mine(k, h)
                    const r = ls.hash(k, h)
                    if (r && r.desync !== undefined) {
                        evidence.markBad(k, evidence.mismatchSlot(k), r.mine, r.theirs)
                        net.racing = false
                        pausedRef.current = true
                        netSay('SIMS DIVERGED — THE HOST RESTARTS THE BAY')
                        setNetReport(evidence.text(net.code, mySeat()))
                    }
                }
                // the world ends when every hull has crossed — stream pads until
                // then, so a peer never starves behind my finish screen.
                if (gs.crafts.every((c) => c.finished)) {
                    net.racing = false
                    // #3244 item 4: the race ends INTO a room moment — the sheet
                    // of every seat by finish time, identical on every cabinet
                    // (lockstep holds the same numbers); the host answers the
                    // room with its rows so guests read the authority, not a
                    // local sort, and the rematch button can light up.
                    net.podium = podiumRows(gs, net.humans)
                    setPodium(net.podium)
                    if (net.role === 'host' && net.room) {
                        net.room.send('pod', { rows: podWire(net.podium) })
                        net.room.setPhase('waiting')
                    }
                }
                if (playing) drainEvents()
            } else if (net.watch && net.active) {
                // #3244 item 2 — spectate: same seed, same sea, the same
                // absolute pads the riders applied. No seat, no pads out, no
                // referee in. The gate opens when every rider pad for k has
                // landed — a held field stalls the watcher too, which is how
                // it stays bit-identical to the race; pads that never return
                // (~10 s) mean that seat has left, and its ski coasts on, as
                // for a rider.
                // #6168: the ring is in flight — the sea HOLDS on the last
                // truth. The stall counters below belong to a rider that left;
                // my own dead wire never earns them.
                if (net.watchHold) return
                const k = gs.tick
                const allIn = net.humans.every((s) => mirrors[s] && mirrors[s].has(k))
                if (!allIn) {
                    stalledTicks++
                    if (stalledTicks === 120) netSay('SYNCING THE FIELD…')
                    if (stalledTicks < 600) return
                    net.humans = net.humans.filter((s) => mirrors[s] && mirrors[s].has(k))
                    netSay('A RIDER LEFT — THEIR SKI COASTS')
                    stalledTicks = 0
                } else if (stalledTicks > 0) {
                    stalledTicks = 0
                    if (netMsgRef.current.startsWith('SYNCING')) netSay('')
                }
                step(gs, fromWire(mirrors[0].get(k) || toWire({})), assembleSeatPads(mirrors, k, net.humans))
                if (gs.crafts.every((c) => c.finished)) {
                    net.watch = false
                    if (!net.podium) { net.podium = podiumRows(gs, net.humans); setPodium(net.podium) }
                }
                if (playing) drainEvents()
            } else {
                // #9279 couch two-player: P2's pad rides the same seatPads
                // channel the wire feeds (#3220) — the sim's human-seat law,
                // zero new bytes. Solo keeps the call exactly as it was.
                step(gs, playing ? readPad() : attractPad(gs),
                    couchRef.current && !net.active && playing ? { 1: readP2Pad() } : undefined)
                // #6861 item 1: trace the hero for the ghost — memory only,
                // written to the book at the line and never on a DNF/quit.
                // After step() so the finish tick's pose is in the trace;
                // the countdown ticks ride too (the ghost waits on the grid).
                if (playing && modeRef.current === 'time' && !net.active && !seriesRef.current && ttTraceRef.current.length < TT_GHOST_MAX * 4) {
                    const c0 = gs.crafts[0]
                    ttTraceRef.current.push(Math.round(c0.x * 100), Math.round(c0.z * 100), Math.round(c0.y * 100), Math.round(c0.heading * 1000))
                }
                if (playing) { drainEvents(); checkSeriesSettle() }
                // #10438: the stunt horn — the run ends on the clock, not on
                // the line. settleStunt guards the double-settle (a lap-3
                // crossing before the horn settles first, on points).
                if (playing && modeRef.current === 'stunt' && !stuntSettledRef.current && gs.t >= STUNT_CLOCK) settleStunt()
            }
            if (!prevGo && gs.lightPhase >= 1 && playing) {
                sfx.go(); goUntil = gs.t + 1.1
                // the start-line swell sting — the bay answering the light (#3135 gap)
                audioController.playSweep(55, 150, 0.7, 'sine', 0.13)
                const h = hudRef.current
                if (h.countText) h.countText.textContent = 'GO'
                if (h.count) h.count.style.opacity = 1
                // #12858 scout round 34: the GO stamp lands in BOTH eyes — in the
                // couch split P2's eye rode the start signal blind (the countdown
                // column was P1's alone, #9279/#10615 law). Same frame, same
                // value: one law, two eyes. Render-only.
                if (h.p2countText) h.p2countText.textContent = 'GO'
                if (h.p2count) h.p2count.style.opacity = 1
            }
            prevGo = gs.lightPhase >= 1
            if (playing) {
                // engine: one persistent sawtooth that winds up with the hull
                // (#3135) — no per-frame one-shots to machine-gun the bus
                engineTick += 1
                const p = gs.crafts[mySeat()]
                // #6168: a finished hull does not hum — while a BAY SERIES race
                // waits for the field, the engine stays silenced.
                const hushed = !!seriesRef.current && p.finished
                // #6301 item 6: against the gate the engine still speaks — a
                // held throttle winds the idle up (and a touch louder), so the
                // reds read as HELD against, not dead air. Loop voice only:
                // the sim's pad=NO law and the jump mark are untouched.
                const rev = playing && gs.lightPhase < 1 ? Math.max(0, Math.min(1, padRef.throttle)) : 0
                if (!hushed) audioController.setLoopVoice(52 + p.speed * 7.5 + rev * 95 + (p.boosting ? 40 : 0), 0.035 + Math.min(0.05, p.speed * 0.004) + rev * 0.025)
                if (!hushed && engineTick % 9 === 0 && p.speed > 5) audioController.playNoise(0.05, 0.022)
                // #3280: the catch of the rail as a grab starts (one creak per grab)
                if (p.grab !== 'none' && prevGrab === 'none') sfx.grab()
                prevGrab = p.grab
                // #6301 item 2: the grade speaks. Climbing a face gets a strain
                // groan, dropping down one a rising whoosh — the slope coupling
                // already bleeds speed here; now the player hears WHY. One voice
                // per GRADE_SND_GAP, post-GO only, never hushed or airborne.
                gradeSndT -= DT
                if (!hushed && !p.airborne && gs.lightPhase >= 1 && gradeSndT <= 0) {
                    const g = p.slope || 0
                    if (g >= CLIMB_GRADE && p.speed > 3) { sfx.climb(); gradeSndT = GRADE_SND_GAP }
                    else if (g <= RIDE_GRADE && p.speed > 5) { sfx.ride(); gradeSndT = GRADE_SND_GAP }
                }
                // a quiet, periodic wave swell — the bay breathing under the ride
                waveAmbT -= DT
                if (waveAmbT <= 0) { waveAmbT = 2.2 + Math.random() * 1.1; audioController.ambNoise(0.55, 0.045) }
            }
            // #4129 item 4: attract is a SOLO demo — the menu advertises Kai
            // alone, so the rival hulls ride the sim but the frame never shows
            // them (one rider, one wake, one honest chase cam). Play draws all.
            // #12276 scout r29: hoisted above the spray/tail loop — the tail
            // gate inside it needs the same read (it was missing; see below).
            const attractSolo = screenRef.current === 'attract'
            // spray: carve fans, landing slaps, stitched wake behind every hull
            gs.crafts.forEach((c) => {
                const sternX = c.x - Math.sin(c.heading) * 2.1
                const sternZ = c.z - Math.cos(c.heading) * 2.1
                // #6168 rung 27: airtime accrues per tick — the census reads at
                // touchdown, where the segment is over and the water is settled.
                if (c.airborne) airTicks[c.id] += 1
                // seat-side AIR-chip census: reads the SAME HUD_TICKS gate
                // draw() uses, so a broken threshold shows up here too.
                if (c.id === mySeat()) {
                    const lit = c.airborne && airTicks[c.id] >= HUD_TICKS
                    if (lit && !seatAirLit) hopViz.chipLit += 1
                    // a touchdown the chip never lit = a suppressed chatter hop
                    if (!c.airborne && wasAir[c.id] && !seatAirLit) hopViz.chipSuppressed += 1
                    seatAirLit = lit
                }
                if (!c.airborne && wasAir[c.id]) {
                    // #6168 rung 27: the segment is over — the census classifies.
                    // Under SEND_TICKS is chatter (a chop kick); at or above it a
                    // real send. Measured bimodal at the sea's own scale (README).
                    const nAir = airTicks[c.id]
                    airTicks[c.id] = 0
                    const send = nAir >= SEND_TICKS
                    // #6972 item 1: the skip is named at the water — the
                    // takeoff event's memory, read once and spent here.
                    const wasHop = !!hopSeen[c.id]
                    hopSeen[c.id] = false
                    // #6168 rung 29: the impact read — the sim's own absorb at
                    // touchdown, scaled into the splash's vocabulary. The floor
                    // keeps the lightest send's sheet above the chatter sheet.
                    const slam = SLAM_FLOOR + SLAM_SPAN * Math.min(1, Math.max(0, c.absorb))
                    // #6972 item 1: a skip's air is over SEND_TICKS, so the
                    // census must subtract it — the slam/jolt receipts prove
                    // the SEND mapping, and a skip is not a send. It joins
                    // the hopLandings bucket, which is its name made honest.
                    if (send && !wasHop) hopViz.sendLandings += 1
                    else hopViz.hopLandings += 1
                    // landing spray reads BY TRICK (#3280): flat keeps today's
                    // wide short sheet; a FLIP adds corkscrew bursts offset to
                    // either rail (droplets inherit the wind); a HANDSTAND drives
                    // a narrow column + the ring flash where the nose came down.
                    // #3281: the inverted slam is also HEAVIER — a taller wider
                    // sheet, longer-life droplets, a deeper jolt and its own tail.
                    // #6168 rung 27: the census scales the plain sheet — a chatter
                    // hop throws one small sheet; a send keeps the full slam.
                    if (send && !wasHop) {
                        // #6168 rung 29: the sheet READS the impact — count and
                        // tail scale with slam; spread/speed/life untouched.
                        const sheet = Math.round(14 + 16 * slam)
                        spraySpawn(spray, c.x, c.y + 0.2, c.z, sheet, 3.4, 5.0, false, 0, true)
                        spraySpawn(spray, c.x, c.y + 0.15, c.z, Math.round(5 + 7 * slam), 0.45, 6.4, false, 0.85, true)
                        // #7444 item 2: NOSE SHEET — the send's touchdown planes
                        // the bow: a sheet thrown FORWARD off the nose inside a
                        // narrow fan, on top of the pinned centre sheet (the
                        // census reads the centre; this is the arc the eye
                        // follows at speed). Reserved ring: a landing is a money
                        // moment, like the slap it joins.
                        const nbx = Math.sin(c.heading), nbz = Math.cos(c.heading)
                        roostSpawn(spray, c.x + nbx * 1.6, c.y + 0.16, c.z + nbz * 1.6, nbx, nbz,
                            { count: Math.round(4 + 6 * slam), speed: 4 + 3 * slam,
                              lift: 3.4 + 1.8 * slam, cone: 0.45, life: 0.6, event: true })
                        // #12891: the nose sheet's own curtain — the send's thrown
                        // wall reads the slam, the grains ride on top of it.
                        curtainPush(curtains[c.id], c.x + nbx * 1.6, c.y + 0.02, c.z + nbz * 1.6, nbx, nbz,
                            0.45 + 0.55 * slam, { hw: 1.0, h: 0.9 + 0.8 * slam, shear: 1.5 + 1.3 * slam, life: 0.62 })
                        // census: the read must VARY across sends and rise with
                        // impact — a constant sheet (the rung-29 disease) or an
                        // inverted mapping turns the leg red.
                        hopViz.slamCount += 1
                        if (sheet < hopViz.slamLo) { hopViz.slamLo = sheet; hopViz.slamLoA = c.absorb }
                        if (sheet > hopViz.slamHi) { hopViz.slamHi = sheet; hopViz.slamHiA = c.absorb }
                        // #6168 rung 30: record the emitted pair — the mapping's
                        // own input (the clamped absorb) and output (the sheet).
                        // The drive leg proves monotonicity over the WHOLE
                        // series; extremes alone would pass a bowed mapping.
                        if (hopViz.slamSeries.length < capOf('slam')) {
                            hopViz.slamSeries.push([Math.min(1, Math.max(0, c.absorb)), sheet])
                        } else {
                            hopViz.slamSeriesCapped = true
                        }
                    } else if (wasHop) {
                        // #6972 item 1: THE SKIP lands as a skip — one flat,
                        // fast sheet: wider and lower than a send's column, no
                        // crest droplet, and a short life (0.42 s against the
                        // default 0.55–0.85 s) so it reads as a quick
                        // splash-and-gone, not a slam.
                        // #10005: a skip skims AT speed — its sheet leaves aft
                        // along the skim axis, not in twelve directions.
                        spraySpawn(spray, c.x, c.y + 0.18, c.z, 12, 3.1, 4.1, false, 0.42, true,
                            aftStream(c.heading, 2.6 + c.speed * 0.14))
                    } else {
                        // #10005: chatter lands constantly — a nine-droplet
                        // isotropic sheet every time was the bay's tick litter.
                        // The sheet leaves aft with the hull's own motion.
                        spraySpawn(spray, c.x, c.y + 0.2, c.z, CHATTER_SHEET, 1.7, 3.6, false,
                            0, false, aftStream(c.heading, 1.1 + c.speed * 0.05))
                    }
                    if (c.lastLand === 'flip') {
                        const sx = Math.cos(c.heading), sz = -Math.sin(c.heading)
                        // #10005: the corkscrew bursts leave OUT of their rails
                        // (a spin throws water off the pods), not in all
                        // directions from two points.
                        spraySpawn(spray, c.x + sx * 1.3, c.y + 0.5, c.z + sz * 1.3, 7, 1.2, 7.2, false, 0, true,
                            { x: sx, z: sz, speed: 3.4 })
                        spraySpawn(spray, c.x - sx * 1.3, c.y + 0.7, c.z - sz * 1.3, 7, 1.2, 6.0, false, 0, true,
                            { x: -sx, z: -sz, speed: 2.9 })
                        skiJolt[c.id] = 1.15
                        if (playing && c.id === mySeat()) sfx.landFlip()
                    } else if (c.lastLand === 'handstand') {
                        spraySpawn(spray, c.x, c.y + 0.3, c.z, 16, 0.7, 9.0, false, 0, true)
                        rings.flash(c.x, c.y + 0.06, c.z)
                        spraySpawn(spray, c.x, c.y + 0.2, c.z, 18, 4.6, 7.2, false, 0, true)
                        spraySpawn(spray, c.x, c.y + 0.15, c.z, 8, 0.7, 8.0, false, 1.0, true)
                        skiJolt[c.id] = 1.35
                        if (playing && c.id === mySeat()) sfx.landInverted()
                    } else {
                        // #6168 rung 27: chatter lands light — a 0.45 jolt, no slam.
                        // #6168 rung 29: a send's jolt reads the impact too —
                        // 0.725..1.05, under the flip (1.15) and handstand (1.35).
                        // #6972 item 1: the skip's jolt is its own light tap —
                        // above chatter, under every send.
                        const jolt = wasHop ? 0.5 : send ? 0.55 + 0.5 * slam : 0.45
                        skiJolt[c.id] = jolt
                        // #6168 rung 31: the jolt read gets its receipt — record
                        // the emitted pair (the same clamped absorb the sheet
                        // read uses, and the jolt exactly as emitted). The drive
                        // leg proves monotonicity over the WHOLE series and the
                        // constant-derived band under the trick jolts; extremes
                        // alone would pass a bowed mapping (the rung 29/30
                        // disease, second read). Trick landings are excluded on
                        // purpose: their jolt is a constant, not the mapping.
                        if (send && !wasHop) {
                            hopViz.joltCount += 1
                            if (hopViz.joltSeries.length < capOf('jolt')) {
                                hopViz.joltSeries.push([Math.min(1, Math.max(0, c.absorb)), jolt])
                            } else {
                                hopViz.joltSeriesCapped = true
                            }
                        }
                        // slice 6 — THE EXIT: a clean drive-out lifts a rooster
                        // off the bow — wide sheet plus a narrow plume, scaled
                        // by how straight the hull left the crest. A bail sprays
                        // only the plain sheet above: the reward half is visible.
                        const q = c.exitQ
                        // #6168 rung 33: the receipt records the consumed read
                        // with the craft-side hull state the law read it from
                        // (throttle is post-penalty-cap, lean, clamped absorb —
                        // none of the three moves between the landing tick and
                        // this read). The drive leg proves the pair sits exactly
                        // on the law's commit grid; extremes alone would pass a
                        // bowed or stale read (the rung 29/30 disease, third read).
                        hopViz.exitQCount += 1
                        if (hopViz.exitQSeries.length < capOf('exitQ')) {
                            hopViz.exitQSeries.push([c.throttle, c.lean, Math.min(1, Math.max(0, c.absorb)), q])
                        } else {
                            hopViz.exitQSeriesCapped = true
                        }
                        // #6168 rung 28 — SETTLE KNOT: a chatter landing paid
                        // the send tax — the exit kept less than all of its way
                        // in. The knot rides the stern stitches: the next ones
                        // pinch narrower and dim, decaying ×0.7 per stitch, so
                        // a dense burst reads as a dim band and an isolated hop
                        // as a notch. Sends never knot — they announce via slam
                        // + slap (rung 27). No sound, no text: the pop line is
                        // score vocabulary, and per-hop text would rebuild the
                        // spam rung 27 removed.
                        if (!send) {
                            // the law's own retention, renormalized to 0..1:
                            // q = 1 (perfect exit) → 0, q = 0 (bail) → 1
                            const retention = EXIT_MIN + q * (EXIT_MAX - EXIT_MIN)
                            settleKnot[c.id] = (1 - retention) / (1 - EXIT_MIN)
                            hopViz.taxTells += 1
                            // #6168 rung 34: the receipt records the pair at the
                            // write site — the consumed q and the knot exactly as
                            // written. Same cap, same reset paths as the other
                            // three receipts; a truncated series stays a valid
                            // receipt (rung 32's contract: the cap truncates the
                            // receipt, it never bows it).
                            hopViz.knotCount += 1
                            if (hopViz.knotSeries.length < capOf('knot')) {
                                hopViz.knotSeries.push([q, settleKnot[c.id]])
                            } else {
                                hopViz.knotSeriesCapped = true
                            }
                        }
                        if (q > 0.7 && c.speed > 5) {
                            const s = Math.min(1, (q - 0.7) / 0.3)
                            const bowX = c.x + Math.sin(c.heading) * 2.0
                            const bowZ = c.z + Math.cos(c.heading) * 2.0
                            // Ambient on purpose: this is a per-tick stream while
                            // q stays high, not a sparse one-shot — flagging it as
                            // an event saturated the reserved ring (census: 2608
                            // live evictions in 22 s). The money moment is the
                            // landing slap; the bow stream churns with the rest.
                            // #10005: the bow plows FORWARD — its churn leaves
                            // along the heading (the #7444 nose-sheet read), not
                            // isotropically as blobs parked on the bow.
                            spraySpawn(spray, bowX, c.y + 0.3, bowZ, Math.round(8 + 16 * s), 1.5, 6.0 + 3.0 * s, false, 0.6 + 0.3 * s,
                                false, fwdStream(c.heading, 2.0 + c.speed * 0.12))
                            spraySpawn(spray, bowX, c.y + 0.22, bowZ, Math.round(4 + 8 * s), 0.5, 7.5 + 2.5 * s, false, 0.9,
                                false, fwdStream(c.heading, 1.6 + c.speed * 0.08))
                        }
                        // the seat hears its own exit; kisses keep their own voice
                        if (playing && c.id === mySeat()) {
                            if (q > 0.7 && c.absorb > 0.18) sfx.exitClean(q)
                            else if (q <= 0.7 && c.absorb > 0.35) sfx.exitScrub()
                            // #6168 rung 27: the sea announces the LANDING — a
                            // plain send's touchdown gets the slap; chatter silent.
                            // #6972 item 5: the skip gets its own thinner tick —
                            // the slap belongs to sends.
                            if (wasHop) sfx.hopLand()
                            else if (send && c.lastLand === 'plain') sfx.sendLand()
                        }
                    }
                }
                if (!c.airborne && Math.abs(c.steer) > 0.55 && c.speed > 8 && gs.tick % 2 === 0) {
                    // #7444 item 2: the carve throws a ROOST FAN off the loaded
                    // sponson — water leaves along the outward lateral rail,
                    // swept aft by the hull's motion, so the curtain arcs off
                    // the pod instead of sitting as blobs on the wake. Strength
                    // rides steer depth past the trigger and hull speed.
                    const sgn = c.steer > 0 ? -1 : 1
                    const lx = Math.cos(c.heading) * sgn, lz = -Math.sin(c.heading) * sgn
                    const sideX = c.x + lx * 0.8
                    const sideZ = c.z + lz * 0.8
                    const hard = Math.min(1, (Math.abs(c.steer) - 0.55) / 0.45)
                    const bx = Math.sin(c.heading), bz = Math.cos(c.heading)
                    // #8760: the base is STITCHED along the hull axis (the fan's
                    // launch direction is 0.9 lateral / 0.4 aft, so its rail runs
                    // fore-aft along the pod) — consecutive 2-tick bursts overlap
                    // into one curtain instead of loose ticks at chase distance.
                    roostSpawn(spray, sideX, c.y + 0.22, sideZ,
                        lx * 0.9 - bx * 0.4, lz * 0.9 - bz * 0.4,
                        { count: 3 + Math.round(5 * hard), speed: 3.5 + 2.5 * hard + c.speed * 0.05,
                          lift: 2.6 + 1.6 * hard, cone: 0.5, life: 0.55, line: 1.0 })
                    // #12891: the carve's curtain — the sponson's thrown sheet,
                    // hot with steer depth, the stitch rail's own width.
                    curtainPush(curtains[c.id], sideX, c.y + 0.02, sideZ,
                        lx * 0.9 - bx * 0.4, lz * 0.9 - bz * 0.4,
                        0.3 + 0.7 * hard, { hw: 0.8, h: 0.65 + 0.55 * hard, shear: 1.2 + hard, life: 0.6 })
                }
                // #6882: the settle-grab receipt — when the rung-42 law nudged
                // this hull back onto the line, the lean side leaks a spray
                // flick plus a short wake-foam arc on the same rail the steer
                // spray uses. Renderer-side only: c.convTell is cosmetic (never
                // hashed or wired) and the churn inside spraySpawn stays out of
                // the lockstep stream. TELL_FLOOR keeps the fading echo from
                // machine-gunning the decay's last ticks.
                if (!c.airborne && c.trickArmed === 0 && c.convTell !== 0 && c.speed > 3 && gs.tick % 2 === 0) {
                    const ts = Math.min(1, Math.abs(c.convTell) / CONV_B)
                    if (ts >= TELL_FLOOR) {
                        const lx = Math.cos(c.heading) * (c.convTell > 0 ? -0.9 : 0.9)
                        const lz = -Math.sin(c.heading) * (c.convTell > 0 ? -0.9 : 0.9)
                        // #10005: the lean flick leaves outward-and-aft along
                        // the settle rail (the carve roost's own shape), swept
                        // back by the hull — not isotropically off the side.
                        // The three wake-foam arcs below stay untouched: foam
                        // ON the water is the wake's read (#3342).
                        spraySpawn(spray, c.x + lx * 0.85, c.y + 0.22, c.z + lz * 0.85,
                            2 + Math.round(3 * ts), 0.7, 3.2 + 1.6 * ts, false, 0.5 + 0.2 * ts,
                            false, { x: lx - Math.sin(c.heading) * 0.45, z: lz - Math.cos(c.heading) * 0.45, speed: 1.6 + 1.4 * ts })
                        // wake-foam arc on the same rail: bow quarter → midship → stern
                        spraySpawn(spray, c.x + Math.sin(c.heading) * 1.1 + lx, c.y + 0.06, c.z + Math.cos(c.heading) * 1.1 + lz, 1, 0.5, 0.5, true, 0.9)
                        spraySpawn(spray, c.x + lx * 1.1, c.y + 0.06, c.z + lz * 1.1, 1, 0.5, 0.5, true, 1.0)
                        spraySpawn(spray, sternX + lx, c.y + 0.06, sternZ + lz, 1, 0.5, 0.5, true, 1.1)
                    }
                }
                // bow punch (slice 4): a hull slamming through a trough throws
                // a short forward burst off the nose — the WR64 trough bite
                const bite = !c.airborne && c.sink > 0.35 && c.speed > 9
                if (bite && gs.tick % 3 === 0) {
                    // #10005: the trough bite is a FORWARD punch off the nose —
                    // the fan leaves along the heading, not in twelve directions.
                    spraySpawn(spray, c.x + Math.sin(c.heading) * 2.0, c.y + 0.12,
                        c.z + Math.cos(c.heading) * 2.0, 3, 0.8, 2.8, false, 0.5,
                        false, fwdStream(c.heading, 2.4 + c.speed * 0.1))
                }
                // #6301 item 1: the bite announces itself. The 0.25 m drop is
                // subtle at the chase cam, so the rising edge gets a waterline
                // foam ring at the bow — the handstand's signature, earned here
                // by the sea pushing back. Edge-triggered: a held bite sprays,
                // it does not strobe.
                if (bite && !biteHot[c.id]) {
                    biteHot[c.id] = true
                    rings.flash(c.x + Math.sin(c.heading) * 2.0, c.y + 0.05,
                        c.z + Math.cos(c.heading) * 2.0)
                } else if (!bite) {
                    biteHot[c.id] = false
                }
                // #6301 item 2: climbing sprays — the bow throws white water up
                // the face, lighter than the trough bite's punch, on the same
                // cadence so it reads as effort, not noise.
                const climbing = !c.airborne && (c.slope || 0) >= CLIMB_GRADE && c.speed > 3
                if (climbing && gs.tick % 3 === 0) {
                    // #10005: the climb throws white water UP THE FACE — the
                    // fan leaves forward off the bow, matching the bite's axis.
                    spraySpawn(spray, c.x + Math.sin(c.heading) * 1.8, c.y + 0.14,
                        c.z + Math.cos(c.heading) * 1.8, 2, 0.75, 2.6, false, 0.45,
                        false, fwdStream(c.heading, 1.8 + c.speed * 0.08))
                }
                // emit-time wake width — the spray arms (#3342) and the ribbon share it
                const wakeW = 0.55 + c.speed * 0.085 + (c.boosting ? 0.5 : 0)
                if (c.speed > 3 && gs.tick % 3 === 0) wakeSpray(spray, sternX, c.y + 0.05, sternZ, c.heading, wakeW)
                // #7444 item 2: TRANSOM ROOST — under committed throttle the
                // hull speed lifts a flat roost off the transom: a trailing
                // curtain aimed aft and up, wider and longer-lived than the
                // old two-droplet boost puff (which stays as the boost's own
                // signature). Planing only — no roost while the hull sits in
                // the water or is airborne.
                if (!c.airborne && c.throttle > 0.55 && c.speed > 6 && gs.tick % 3 === 0) {
                    const bx = Math.sin(c.heading), bz = Math.cos(c.heading)
                    const t = Math.min(1, c.throttle) * (c.boosting ? 1.25 : 1)
                    // #8760: launch is straight aft, so the stitch rail is the
                    // transom's own width — the sheet's root spans the beam and
                    // the 3-tick bursts knit into one trailing curtain.
                    roostSpawn(spray, sternX, c.y + 0.18, sternZ, -bx * 0.8, -bz * 0.8,
                        { count: 3 + Math.round(4 * Math.min(1, t)), speed: 3 + 2.5 * Math.min(1, t),
                          lift: 2.2 + 1.4 * Math.min(1, t), cone: 0.7, life: 0.6, line: 1.2 })
                    // #12891: the transom's curtain — the trailing sheet knitted
                    // straight onto the foam V's head at the stern.
                    curtainPush(curtains[c.id], sternX, c.y + 0.02, sternZ, -bx * 0.8, -bz * 0.8,
                        0.25 + 0.5 * t, { hw: 0.85, h: 0.55 + 0.5 * t, shear: 1.0 + 0.9 * t, life: 0.66 })
                }
                // #10005: the boost puff leaves AFT with the transom roost —
                // one thrown stream, not two isotropic ticks at the stern.
                if (c.boosting && gs.tick % 2 === 0) spraySpawn(spray, sternX, c.y + 0.2, sternZ, 2, 0.5, 1.6, false,
                    0, false, aftStream(c.heading, 3.0))
                // ribbon wake: the solid WR64 streak — stitched stern points,
                // wider when fast, hottest when boosting
                if (c.speed > 4 && gs.tick % 2 === 0) {
                    // #6168 rung 10 — sample the swell AT THE STERN, at emit time:
                    // troughs pool the foam line, crests stretch it thin. Same
                    // front-mixed table the hull rides (gs.seaCur/seaTarget/front).
                    const fm0 = wakeFoamMod(sternX, sternZ, gs.t, gs.seaCur, gs.seaTarget, frontW(sternX, sternZ, gs.front))
                    // #6168 rung 28 — the knot spends itself here: the next
                    // stitches pinch and dim, ×0.82 per stitch. The 0.02 floor
                    // retires it, so a stale knot never lingers past the burst.
                    const kn = settleKnot[c.id]
                    if (kn > 0) {
                        wakePush(wakes[c.id], sternX, c.y, sternZ, c.heading,
                            wakeW * (1 - Math.min(0.6, KNOT_PINCH * kn)),
                            fm0 * (1 - Math.min(0.92, KNOT_DIM * kn)))
                        settleKnot[c.id] = kn * 0.82 >= 0.02 ? kn * 0.82 : 0
                    } else {
                        wakePush(wakes[c.id], sternX, c.y, sternZ, c.heading, wakeW, fm0)
                    }
                }
                // #11917 gap 4 — the tail rope: pin the head to the stern, let
                // the rest trail. A point only moves when stretched past
                // TAIL_SEG, so the ribbon carries the hull's last ~(n-1)·SEG of
                // path and eases back after every transient — the settle the
                // chase cam was missing. Reads c.x/c.y/heading/pop/absorb,
                // writes nothing the sim owns (sim.js stays byte-identical).
                const tl = tails[c.id]
                const ty = c.y + 0.07
                if (!tl.ready) {
                    for (const p of tl.pts) { p.x = sternX; p.y = ty; p.z = sternZ }
                    tl.ready = true
                }
                tl.pts[0].x = sternX; tl.pts[0].y = ty; tl.pts[0].z = sternZ
                // at rest the rope retracts into the hull, so a slow restart
                // regrows it from the stern instead of unfurling a stale ribbon
                const retract = c.speed > 4 ? 0 : 0.25
                for (let k = 1; k < tl.n; k++) {
                    const a = tl.pts[k - 1], b = tl.pts[k]
                    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z
                    const d = Math.hypot(dx, dy, dz)
                    if (d > TAIL_SEG) {
                        const s = TAIL_SEG / d
                        b.x = a.x + dx * s; b.y = a.y + dy * s; b.z = a.z + dz * s
                    }
                    if (retract) { b.x += (a.x - b.x) * retract; b.y += (a.y - b.y) * retract; b.z += (a.z - b.z) * retract }
                }
                // flare on the sim's own transients: a pop/absorb widens the
                // root (a burst of spray memory), the ribbon narrows as the
                // window decays — the read of "something settles after".
                const flare = Math.min(1.2, (c.pop || 0) + (c.absorb || 0))
                // #12276 scout r29: the tail is water memory OF A HULL, so it
                // hides when its hull does. The wake ribbon carries the same
                // attract-solo gate; the tail (added later, #11917) did not —
                // in the demo bay three invisible hulls dragged white foam
                // sheets across the water as hard-edged panels.
                tl.mesh.visible = c.speed > 4 && (attractSolo ? c.id === mySeat() : true)
                if (tl.mesh.visible) tailFrame(tl, 0.62 * (1 + flare), Math.min(0.85, 0.3 + (c.speed - 4) * 0.09))
            })
        }

        // #9279 couch two-player — the split lives only in an offline RACE on
        // the play screen; attract, rooms, series and TT keep one camera. Read
        // by draw() (the second chase eye) AND the frame loop (the two passes).
        const couchSplitNow = () => couchRef.current && !net.active && modeRef.current === 'race' && screenRef.current === 'play'

        function draw() {
            const t = gs.t
            sea.mat.uniforms.uT.value = t
            sea.mat.uniforms.uCam.value.copy(camera.position)
            sky.position.copy(camera.position)
            // #12921 couch split — both chase eyes sample the same world-space
            // foam patch field metres apart, and the sheet read as two liquids
            // across the seam. uCouch damps the sheet (face foam + streaks) in
            // the split only; solo frames keep the full read (mix t=0 exact).
            sea.mat.uniforms.uCouch.value = couchSplitNow() ? 1 : 0

            // THE BRIDGE: this frame's ridden seas + live front → shader slots
            // (pushSea maps A/B/front) — drawn sea ≡ ridden sea, wave for wave
            // and across the squall.
            pushSea(sea.mat, gs)
            // weather: keyed to the LIVE sim (gs.stage), never to a separate
            // picker state — the sea, sky, HUD and rain all read the exact same
            // source the hull rides, even through time-stepped DEV hooks.
            // #3348: the same front-pass weather mix rainAt answers — when a
            // re-roll's squall crosses the hull the sky darkens AT THAT MOMENT
            // (sea first, sky with it), not at the GO of the re-roll.
            const wantStorm = rainAt(gs, gs.crafts[mySeat()].x, gs.crafts[mySeat()].z)
            stormBlend += (wantStorm - stormBlend) * (1 - Math.exp(-25 * DT))
            sea.mat.uniforms.uStorm.value = stormBlend
            sea.mat.uniforms.uFlash.value = gs.flash
            // #6168 rung 9: the mirror follows the weather — storm water is
            // choppier (more uv shear) and a duller mirror. LITE keeps 0.
            sea.mat.uniforms.uReflStr.value = LITE ? 0 : REFL_STR.sunny + (REFL_STR.storm - REFL_STR.sunny) * stormBlend
            sea.mat.uniforms.uReflDistort.value = REFL_DISTORT.sunny + (REFL_DISTORT.storm - REFL_DISTORT.sunny) * stormBlend
            sea.mat.uniforms.uFogCol.value.setRGB(
                0.81 + (0.27 - 0.81) * stormBlend, 0.90 + (0.32 - 0.90) * stormBlend, 0.94 + (0.37 - 0.94) * stormBlend,
            )
            // #4129 item 2: same grid the sea fogs by (exp2, tuned to land at
            // ~55% at the headlands) — headlands fade into the haze instead of
            // sitting as flat-shaded domes. (#10049 r6: the headland +
            // island-rock materials ride this grid at 0.62× density — art.js's
            // LAND fog law — so the look page's deep green survives the
            // horizon; buoys, pier and beach props keep the full grid.)
            scene.fog.color.setRGB(
                0.81 + (0.27 - 0.81) * stormBlend, 0.90 + (0.32 - 0.90) * stormBlend, 0.94 + (0.37 - 0.94) * stormBlend,
            )
            scene.fog.density = 0.0044 + (0.0085 - 0.0044) * stormBlend
            sky.userData.mat.uniforms.uStorm.value = stormBlend
            sky.userData.mat.uniforms.uFlash.value = gs.flash
            sunLight.intensity = 2.0 * (1 - stormBlend * 0.62) + gs.flash * 2.2
            hemiLight.intensity = 1.0 * (1 - stormBlend * 0.5) + gs.flash * 1.2
            // #11917 gap 2: the headland facet lobe/lit lip ride ONE gain that
            // follows the same law as sunLight.intensity (flash counted at its
            // relative share, 1.1× the 2.0 base) — storm and lightning dim the
            // facet light with the real sun instead of fighting it.
            setLandSun(1 - stormBlend * 0.62 + gs.flash * 1.1)

            // storm rain swaddles the camera — density follows the rain AT
            // KAI'S HULL: the band edge is where the weather actually starts
            // and stops, not the stage flag (#3191). Smoothed so the bay
            // picker still fades weather in, but the squall crosses in ~1 s.
            const rainHere = rainAt(gs, gs.crafts[mySeat()].x, gs.crafts[mySeat()].z)
            pumpRain(gs, rainHere, gs.t - rainLastT)
            rain.pts.visible = rainVis > 0.05
            rain.mat.opacity = 0.30 + 0.28 * rainVis

            buoys.forEach((b, i) => {
                const g0 = gs.course.gates[i]
                // #10104: the gantry's yaw tracks the live tangent — a re-rolled
                // seed slides the line's gate along the ellipse, tangent and all
                if (b.userData.gantry) b.userData.gantry.rotation.y = Math.atan2(g0.tangent.x, g0.tangent.z)
                // gates dim in the rain (#3191): the squall you're riding hides
                // the markers you must read — colour toward the storm fog
                buoyDim(b, RAIN_VIS * rainAt(gs, g0.x, g0.z))
                // bob with the full Gerstner motion — height AND horizontal flow —
                // on the surface Kai actually rides: the two lap tables mixed by
                // the SAME front weight the shader applies (rung 3), and roll with
                // its surface normal (#3135) instead of a fake sine wobble
                const wb = frontW(g0.x, g0.z, gs.front)
                const w = mixWater(g0.x, g0.z, t, gs.seaCur, gs.seaTarget, wb)
                const eN = 0.6
                const hs = (px, pz) => mixHeight(px, pz, t, gs.seaCur, gs.seaTarget, wb)
                const nx = hs(g0.x - eN, g0.z) - hs(g0.x + eN, g0.z)
                const nz = hs(g0.x, g0.z - eN) - hs(g0.x, g0.z + eN)
                const nInv = 1 / Math.hypot(nx, 2 * eN, nz)
                _v3a.set(nx * nInv, Math.max(0.55, 2 * eN * nInv), nz * nInv).normalize()
                b.quaternion.setFromUnitVectors(_up, _v3a)
                b.position.set(g0.x + w.dx, w.y, g0.z + w.dz)
                b.userData.flag.rotation.y = Math.sin(t * 6 + i) * 0.35
                // #8903 gap #1: at the pass moment the 1.1×0.55 flag plane and
                // the ball own a screen corner/bottom. Inside ~4 m the whole
                // marker scales down toward the waterline (floor 0.30, full by
                // 4 m) — WR64 gates never bloom over the camera — so the player
                // reads the pass, not the buoy. Visual only: the sim judges the
                // arc, never the mesh.
                const camD = Math.hypot(b.position.x - camera.position.x, b.position.z - camera.position.z)
                const kNear = Math.min(1, Math.max(0, (camD - 0.9) / 3.1))
                b.scale.setScalar(0.30 + 0.70 * kNear)
            })

            // #10585: the stunt rings ride the same sea Kai rides — height from
            // the full Gerstner mix (the gate bob's own law), facing the course
            // tangent; a taken ring swells and fades once, then hides. No gs.rings
            // (every race but the POINTS RUN) keeps the hoops off the water.
            if (gs.rings && gs.rings.length) {
                for (let ri = 0; ri < ringMeshes.length; ri++) {
                    const m = ringMeshes[ri]
                    const r = gs.rings[ri]
                    if (!r) { m.visible = false; continue }
                    if (r.taken) {
                        if (m.visible) {
                            r.fx += DT * 3.2
                            const k = Math.max(0, 1 - r.fx)
                            m.scale.setScalar(1 + (1 - k) * 1.4)
                            m.userData.hoop.material.opacity = k
                            m.userData.glint.material.opacity = 0.85 * k
                            if (r.fx >= 1) m.visible = false
                        }
                        continue
                    }
                    m.visible = true
                    m.scale.setScalar(1)
                    m.userData.hoop.material.opacity = 1
                    m.userData.glint.material.opacity = 0.85
                    const wb = frontW(r.x, r.z, gs.front)
                    const w = mixWater(r.x, r.z, t, gs.seaCur, gs.seaTarget, wb)
                    m.position.set(r.x + w.dx, w.y, r.z + w.dz)
                    m.rotation.y = Math.atan2(r.tangent.x, r.tangent.z)
                }
            } else {
                for (const m of ringMeshes) m.visible = false
            }

            // moorings (#3159): ride the same sea Kai rides, swing at their
            // anchors, dim storm-side like the gates. A new course seed
            // re-hitches the fleet to new spots — the bay changes with the course.
            if (gs.course.seed !== moorSeed) {
                moorSeed = gs.course.seed
                const spots = boatSpots(moorSeed)
                scenery.forEach((s, i) => {
                    s.x = spots[i].x; s.z = spots[i].z; s.yaw = spots[i].yaw; s.swing = spots[i].swing
                })
                flock = gullSpots(moorSeed)
            }
            scenery.forEach((s) => {
                const wb = frontW(s.x, s.z, gs.front)
                const w = mixWater(s.x, s.z, t, gs.seaCur, gs.seaTarget, wb)
                const hs = (px, pz) => mixHeight(px, pz, t, gs.seaCur, gs.seaTarget, wb)
                const eN = 0.6
                const nx = hs(s.x - eN, s.z) - hs(s.x + eN, s.z)
                const nz = hs(s.x, s.z - eN) - hs(s.x, s.z + eN)
                const nInv = 1 / Math.hypot(nx, 2 * eN, nz)
                _v3a.set(nx * nInv, Math.max(0.55, 2 * eN * nInv), nz * nInv).normalize()
                s.g.quaternion.setFromUnitVectors(_up, _v3a)
                    .multiply(_qy.setFromAxisAngle(_up, s.yaw + Math.sin(t * 0.35 + s.swing) * 0.25))
                // moored: the swell rolls and lifts the hull but the anchor holds
                // the station — only a fourth of the horizontal flow gets through
                s.g.position.set(s.x + w.dx * 0.4, w.y, s.z + w.dz * 0.4)
                if (s.g.userData.swayer) s.g.userData.swayer.rotation.y = Math.sin(t * 0.9 + s.swing) * 0.35
                buoyDim(s.g, RAIN_VIS * rainAt(gs, s.x, s.z))
            })
            // gulls (#3218): wheeling over the anchorage — flap, glide, bank
            // into the turn, dimmed in a squall like the gates
            flock.birds.forEach((bird, i) => {
                const gm = gullMeshes[i]
                gullFrame(gm, flock, bird, t)
                buoyDim(gm, RAIN_VIS * rainAt(gs, gm.position.x, gm.position.z))
            })
            bellCool = Math.max(0, bellCool - DT)
            if (bellCool === 0 && screenRef.current === 'play') {
                const k = gs.crafts[mySeat()]
                if (bellSpot && Math.hypot(k.x - bellSpot.x, k.z - bellSpot.z) < 16) { bellCool = 5; sfx.bell() }
            }

            // #4129 item 4: attract is a SOLO demo — the menu advertises Kai
            // alone, so the rival hulls ride the sim but the frame never shows
            // them (one rider, one wake, one honest chase cam). Play draws all.
            // (#12276: a second copy lives above the spray/tail loop — draw()
            // is a sibling scope, it cannot see that one.)
            const attractSolo = screenRef.current === 'attract'
            gs.crafts.forEach((c, i) => {
                const m = skiMeshes[i]
                // #6790: rival-jam cull. The chase cam hangs 7–9 m behind the
                // hero's hull, so the countdown grid (formed BEHIND the leader)
                // and pack scrums put rival hulls at the camera itself — they
                // fill the frame's bottom and hide the racing line (measured:
                // 2.2–14.5% of race frames, every countdown frame). A hull is
                // culled only when it is BOTH near AND low in the frame: its
                // head projects into the bottom band (ndcY < -0.15, the same
                // test the calibration probe used) and sits inside 7 m — fully
                // gone under 4.5 m (countdown jammers measure 3.7–4.2 m from
                // the cam), fully solid past 7 m, damped between so a
                // peel-away never pops. Distance alone can't cull: side-by-side
                // peers come as close as 3.3 m and must stay solid — the
                // screen band is what separates a jammer from a passing hull.
                // The hero's own hull never fades. Previous-frame camPos and
                // camera matrices (one frame of lag, ~16 ms).
                if (i !== mySeat()) {
                    const jd = Math.hypot(c.x - camPos.x, c.y + 0.8 - camPos.y, c.z - camPos.z)
                    // #12374 scout r30: the behind-plane test. three.js cameras
                    // look down -Z, so a camera-space z > 0 is BEHIND the eye.
                    // A hull that overtook and is passing through the chase cam
                    // (pack scrums at cruise, the settle at the line) sits
                    // behind that plane: its projection leaves the clip volume,
                    // the low-band read below answers false and the hull stays
                    // solid — its bow slices the near plane and fills the
                    // frame's edge with a giant unidentifiable mass (measured:
                    // a rival 10 m behind the hero at 52 km/h takes ~15% of a
                    // 1280x720 frame; the same mass dresses the over-card
                    // backdrop). Behind the eye reads as jammed: same near/low
                    // cull, same 4.5-7 m damping band, so a peel-away never
                    // pops. Side-by-side peers keep their camera-space z <= 0
                    // and stay solid (#6790's law is untouched for them).
                    _v3k.set(c.x, c.y + 1.5, c.z).applyMatrix4(camera.matrixWorldInverse)
                    const behind = _v3k.z > 0
                    _v3j.set(c.x, c.y + 1.5, c.z).project(camera)
                    const low = !behind && _v3j.z >= -1 && _v3j.z <= 1 && _v3j.y <= -0.15 && _v3j.y >= -1 && Math.abs(_v3j.x) <= 1
                    const want = (low || behind) ? Math.max(0, Math.min(1, (jd - 4.5) / 2.5)) : 1
                    m.jamFade += (want - m.jamFade) * (1 - Math.exp(-10 * DT))
                    if (m.jamFade < 0.999) {
                        m.jamSolid = false
                        for (const mat of m.jamMats) {
                            mat.opacity = mat.userData.baseOpacity * m.jamFade
                            mat.transparent = true
                        }
                    } else if (!m.jamSolid) {
                        m.jamSolid = true
                        for (const mat of m.jamMats) {
                            mat.opacity = mat.userData.baseOpacity
                            mat.transparent = mat.userData.baseTransparent
                        }
                    }
                }
                m.root.visible = (attractSolo ? i === mySeat() : true) && m.jamFade >= 0.02
                // slice 4: trough bite — a hull in a deep trough sits lower in
                // the water (the sea is opaque, so it clips under the line)
                m.root.position.set(c.x, c.y - (c.sink || 0) * 0.25, c.z)
                m.root.rotation.y = c.heading + (c.airborne ? c.spin : 0)
                // #3276: the pitch verbs ride the tilt group — flip over the bow
                // or nose-down inverted; the sky-dim below reads how deep upside-down Kai is.
                m.tilt.rotation.x = c.pitch + (c.airborne ? c.flipAng : 0)
                // #6168 scout slice — the carve reads at the chase cam: the hull
                // rolls a touch deeper into the turn and the rider hangs a touch
                // further in, so a hard steer is visible in the silhouette, not
                // just in the heading. Cosmetic: sim lean/roll untouched.
                m.tilt.rotation.z = c.roll * 0.75
                m.lean.rotation.z = -c.lean * 1.15
                m.flame.visible = c.boosting
                if (c.boosting) {
                    // #10286 rank 2: the burn flickers in length AND radius and the
                    // stern glow pulses half a phase out — motion the chase cam can
                    // see at speed instead of leaving the read to the wake alone.
                    const w = Math.sin(t * 40)
                    const r = 1 + Math.sin(t * 40 + 1.9) * 0.14
                    m.flame.scale.set(r, 1 + w * 0.3, r)
                    const fu = m.flame.userData
                    if (fu && fu.glow) fu.glow.material.opacity = 0.8 + w * 0.15
                }
                // head lag on landing: jolt the head pivot, decaying
                skiJolt[i] = Math.max(0, (skiJolt[i] || 0) - DT * 2.6)
                // #3281: the pose comes off the sim's own pitch verbs.
                // A flip winds deep (tuck 1.3); a hold is stretched (tuck 0.18)
                // — the pose says what the verb paid before the score prints.
                const pose = airPose(c)
                // #6972 item 4: THE SKIP TUCKS — a hop's air is a compact
                // knees-tucked crouch (1.2: tighter than the generic 'air'
                // ride, under a flip's 1.3, and with no flipAng on the hull
                // the tuck is the whole difference). A skip then reads as a
                // skip in the saddle, not a small send.
                const hopAir = c.airborne && !!hopSeen[i]
                const tuckTarget = !c.airborne ? 0 : hopAir ? 1.2 : pose === 'hold' ? 0.18 : pose === 'flip' ? 1.3 : 1.0
                airT[i] = (airT[i] || 0) + (tuckTarget - (airT[i] || 0)) * (1 - Math.exp(-DT * (tuckTarget > (airT[i] || 0) ? 11 : 6)))
                const tuck = airT[i]
                const land = skiJolt[i]
                // #3351: the two moments. pop = the push off the crest (legs
                // extend, body springs up, head lags behind the rise); absorb =
                // the sink at touchdown (knees take the slap deep, torso and
                // head compress). Both are sim windows (#3280 cosmetic kind) —
                // hard landing absorbs hard, a kiss barely bends.
                const pop = c.pop, absorb = c.absorb
                // #6581 item 4: rising edge = the moment just happened (the
                // windows decay, so one crossing per pop/absorb). Play only —
                // the attract demo rider stays silent like every menu sound.
                if (i === mySeat() && screenRef.current === 'play') {
                    if (pop >= 0.3 && popPrev[i] < 0.3) sfx.pop(Math.min(1, pop))
                    if (absorb >= 0.3 && absorbPrev[i] < 0.3) sfx.absorb(Math.min(1, absorb))
                }
                popPrev[i] = pop
                absorbPrev[i] = absorb
                const tk = Math.min(1.3, tuck)
                if (m.lowerBody) {
                    // knees flex on the slap, tuck lifts the feet mid-air,
                    // pop kicks the legs out straight off the deck. #3357 item 1:
                    // the pop vanished at the chase cam (~9 m) on phone widths, so
                    // the knee extension and rise are pushed up (larger, not faster
                    // — the sim's decay window is untouched, gameplay unchanged).
                    // #6168 rider-limb slice: the hip alone no longer owns every
                    // moment — the two-bone chain lets each moment pay through a
                    // DIFFERENT joint. POP = hip push + toe-off point (the knee
                    // stays straight: extension, not fold). ABSORB = the knee fold
                    // + heel kick (compression; the hip only supplements). TUCK
                    // folds the knee into the bike-tuck instead of swinging the
                    // whole leg. The rise line is untouched (#3357's readability
                    // law); the extension redistributes — total leg motion is
                    // LARGER than the old single hinge, never smaller.
                    m.lowerBody.rotation.x = -0.22 * land - 0.14 * tk + 0.16 * pop - 0.10 * absorb
                    m.lowerBody.position.y = 0.85 + 0.15 * tuck - 0.10 * land + 0.15 * pop - 0.18 * absorb
                    for (const leg of m.legs || []) {
                        // heel-kick-UP fold (negative = the ankle swings up-back
                        // off the deck): the tuck's bike-tuck and the landing's
                        // compression are the knee's; pop's knee stays straight.
                        leg.knee.rotation.x = -(0.55 * tk + 0.34 * absorb)
                        // toe-off point: the foot swings toe-down as the hull
                        // leaves the crest — pop's ankle signature; a hard slap
                        // dorsiflexes it (toes lift) instead.
                        leg.foot.rotation.x = 0.42 * pop - 0.16 * absorb
                    }
                }
                // the torso absorbs the slap; the head rides the same jolt.
                // The wind-over squashes the torso; the hold stretches it.
                const wind = c.airborne ? Math.max(0, Math.min(1, c.flipAng / 2.2)) : 0
                const deep = c.airborne ? Math.max(0, Math.min(1, (-c.flipAng - 1.15) / 1.2)) : 0
                m.lean.position.y = -0.16 * land + 0.06 * pop - 0.12 * absorb
                m.lean.scale.y = 1 + 0.06 * deep - 0.06 * wind - 0.07 * absorb
                if (m.headPivot) {
                    // #3357 item 2: the head used to ride BOTH the legacy skiJolt
                    // sink (0.17) and the new absorb sink (0.12) on top of the torso
                    // (lean) that already sank by both — a hard slam punched the
                    // helmet ~0.68 into the frame, a double-dip. Now the BODY is the
                    // sink (knees + torso ride land+absorb above) and the head only
                    // lags a little on the same body signal; absorb reads as the
                    // helmet NOD (rotation.x), never a second downward punch.
                    m.headPivot.position.y = 1.62 - 0.06 * skiJolt[i] - 0.10 * tuck - 0.05 * pop
                    // #6168 scout slice — chin-up base: the crouch pitches the
                    // torso over the bar, so the head rides low and looks UP
                    // over the bow (the old upright head read as a floating ball).
                    m.headPivot.rotation.x = -0.15 + skiJolt[i] * 0.5 + tuck * 0.55 + wind * 0.12 - 0.28 * pop + 0.34 * absorb
                }
                // arms track the bar grip through the local lean; #3280 blends
                // them off the bar into a GRAB while a pitch trick turns — flip
                // takes the rail beside the hip, handstand reaches down the bow.
                if (m.arms) {
                    const w = grabW[i]
                    const kG = 1 - Math.exp(-DT * 14)
                    w.f += ((c.grab === 'flip' ? 1 : 0) - w.f) * kG
                    w.h += ((c.grab === 'handstand' ? 1 : 0) - w.h) * kG
                    for (let a = 0; a < m.arms.length; a++) {
                        const arm = m.arms[a]
                        const side = a === 0 ? -1 : 1
                        _v3a.set(side * 0.32, 0.88, 0.6)
                        if (w.f > 0.01) _v3a.lerp(_v3b.set(side * 0.52, 0.62, 0.12), w.f)
                        if (w.h > 0.01) _v3a.lerp(_v3b.set(side * 0.3, 0.5, 1.72), w.h)
                        _v3a.applyEuler(_euler.set(0, 0, c.lean))
                        _v3b.copy(_v3a).sub(arm.shoulder)
                        arm.pivot.quaternion.setFromUnitVectors(_down, _v3b.normalize())
                        // #6581 rider-limb slice (the arm chain): the elbow pays the
                        // pitch verbs the shoulder can't — FLIP folds deep off the
                        // rail, HANDSTAND keeps a light reach-bend, TUCK squeezes in
                        // with the bike-tuck, ABSORB adds the landing's squeeze. Rest
                        // geometry is collinear (art.js mkArm), so idle stays identical;
                        // POP keeps the arm straight (extension, not fold — the leg
                        // law of #6168). Negative = fold, hand toward the chest.
                        arm.elbow.rotation.x = -(0.62 * tk + 0.38 * w.f + 0.22 * w.h + 0.2 * absorb)
                    }
                }
            })

            // #6861 item 1: the ghost of the best run — replay the saved
            // trace as a translucent hull. gs.tick counts from the countdown
            // and the trace was captured after step(), so trace index
            // gs.tick - 1 is this very tick's hero pose; clamped so a
            // longer live run never reads past the memory's end.
            const gh = ttGhostRef.current
            const showGhost = modeRef.current === 'time' && !net.active && !seriesRef.current &&
                screenRef.current === 'play' && gs.tick >= 1
            ghostSki.root.visible = showGhost && gh != null && gs.tick <= gh.n
            if (showGhost && gh != null && gs.tick <= gh.n) {
                const gi = Math.min(gs.tick - 1, gh.n - 1) * 4
                ghostSki.root.position.set(gh.d[gi] / 100, gh.d[gi + 2] / 100, gh.d[gi + 1] / 100)
                ghostSki.root.rotation.y = gh.d[gi + 3] / 1000
            }

            // #3368: spray rides the same headroom law as the crest lines — cool the hue
            // and dim the alpha under storm, so the pool never saturates on whitecaps.
            const tint = sprayTint(stormBlend)
            spray.mat.color.setRGB(tint.r, tint.g, tint.b)
            spray.mat.opacity = tint.opacity
            // #8775 item 3: the lens position feeds the near-camera dissolve —
            // a rival roost past the shoulder dissipates instead of projecting
            // above the horizon as sky ticks. Previous-frame camera position
            // (the chase block below runs after this step): a 16 ms lag on a
            // 5 m sphere is invisible, and the sim/hash stay untouched.
            sprayStep(spray, DT, camera.position)
            ringStep(rings, DT)
            // #3368 item 3 — pile-up budget: additive is no cap, so a converging
            // pack rides 3 wakes at once. Per hull, step the crest + haze back
            // toward a calm level while any other hull is near (<7 m); the
            // pack still shows three lines, not one posterized sheet.
            const wakeBudgets = gs.crafts.map((c) => {
                let nearest = Infinity
                for (const o of gs.crafts) {
                    if (o.id === c.id) continue
                    const d = Math.hypot(o.x - c.x, o.z - c.z)
                    if (d < nearest) nearest = d
                }
                return nearest >= 7 ? 1 : (0.35 + 0.65 * (nearest / 7))
            })
            // #6168 rung 10 — one sea context per frame for every ribbon: the
            // live tables + front the hull rides, so the foam rides that same sea.
            const wakeCtx = { t: gs.t, a: gs.seaCur, b: gs.seaTarget, fr: gs.front }
            wakes.forEach((w, i) => {
                const vis = attractSolo ? i === mySeat() : true
                w.mesh.visible = vis
                w.glowMesh.visible = vis
                wakeStep(w, DT, stormBlend, wakeBudgets[i], wakeCtx)
            })
            // #12891 — the curtain steps with the ribbon: age, lean the throw
            // aft, fade tip-first. The storm tint rides the spray pool's own
            // headroom law (#3368) so the sheet never saturates over whitecaps.
            curtains.forEach((cu, i) => {
                cu.mesh.visible = attractSolo ? i === mySeat() : true
                cu.mat.color.setRGB(tint.r, tint.g, tint.b)
                cu.mat.opacity = 0.8 * tint.opacity
                curtainStep(cu, DT, camera.position)
            })

            // #13055 scout r35 — the boost strips wear themselves. #11452 laid
            // one pad per gate gap ("the course lays boost strips on the
            // water", WR64's own law) and every race pays them, but the water
            // wore no mark: the bay's burst arrived from nowhere a player could
            // see, aim at or plan a line for. Each armed strip is a foam band
            // riding the swell at the pad's own arc point, square to the course
            // tangent; a touched strip flashes once, then ghosts to a fifth of
            // its light while PAD_CD re-arms it — the re-arm reads too. Draw-
            // only: the pads, their timers and the hash never see this mesh.
            if (padStrips.current.pads !== gs.pads) {
                for (const m of padStrips.current.meshes) {
                    scene.remove(m)
                    m.material.dispose()
                }
                padStrips.current = {
                    pads: gs.pads,
                    meshes: (gs.pads || []).map((pd) => {
                        const m = new THREE.Mesh(PAD_STRIP_GEO, PAD_STRIP_MAT.clone())
                        m.rotation.y = Math.atan2(pd.tangent.x, pd.tangent.z)
                        scene.add(m)
                        return m
                    }),
                }
            }
            {
                const hero = gs.crafts[mySeat()]
                const dim = 1 - 0.45 * (hero ? hero.rain : 0)
                padStrips.current.meshes.forEach((m, i) => {
                    const pd = gs.pads[i]
                    const since = gs.t - pd.t
                    let o = since >= PAD_CD
                        ? 0.3 + 0.1 * (0.5 + 0.5 * Math.sin(gs.t * 2.2 + i * 1.7))
                        : 0.05
                    if (since >= 0 && since < 0.6) o += (0.6 - since) * 1.1
                    m.material.opacity = Math.min(0.95, o * dim)
                    m.position.set(pd.x,
                        mixHeight(pd.x, pd.z, gs.t, gs.seaCur, gs.seaTarget, frontW(pd.x, pd.z, gs.front)) + 0.07,
                        pd.z)
                })
            }

            // chase-cam: sit behind and low over the water, FOV rides speed.
            // #3220: it follows MY hull — guests ride MAKO/TUNDRA, the bay
            // belongs to whoever is at the bar.
            const p = gs.crafts[mySeat()]
            // #4129 item 4: attract composes a HIGH sky band — the camera hangs
            // off the hull and looks past it, so the title/copy stack sits in an
            // empty sky region and the demo hull rides the low frame clear of it.
            // Play keeps the low chase view exactly as it was: the problem is
            // only the lobby.
            const attractMode = attractSolo
            const fx = Math.sin(p.heading), fz = Math.cos(p.heading)
            const behind = 9.2 - Math.min(2, p.speed * 0.06)
            const cx = p.x - fx * behind, cz = p.z - fz * behind
            const waveY = mixHeight(cx, cz, t, gs.seaCur, gs.seaTarget, frontW(cx, cz, gs.front))
            // #12432: the water at the MIDPOINT of the eye→hull span — the
            // crest that hides the hull lives between the eye and the hull,
            // not at the eye's own station. The framing law below keeps the
            // eye over it so the swell's back face never eats the read
            // surface (scout r31 beats at 65-72 km/h: water wall, no hull).
            const midX = (cx + p.x) * 0.5, midZ = (cz + p.z) * 0.5
            const waveMid = mixHeight(midX, midZ, t, gs.seaCur, gs.seaTarget, frontW(midX, midZ, gs.front))
            // #12432: the worst water along the eye→hull span, not just mid —
            // a crest hugging the hull hides the hull just as dead as one at
            // mid-span (tidalcamcheck found both). The eye is lifted over the
            // worst station so the sight ray to the hull top clears the sea.
            let worstSea = waveMid
            for (const f of [0.3, 0.45, 0.6, 0.75, 0.9]) {
                const sx = cx + (p.x - cx) * f, sz = cz + (p.z - cz) * f
                const w = mixHeight(sx, sz, t, gs.seaCur, gs.seaTarget, frontW(sx, sz, gs.front))
                if (w > worstSea) worstSea = w
            }
            const tx = cx
            const tz = cz
            // let: #13491 bullet 2 adds the GO-window lift term below.
            let ty = attractMode
                ? Math.max(waveY + 3.9, p.y + 4.0)
                // #6581 item 3: the eye height stays as composed (lifting it
                // sinks the rider — the axis tilts to the lookAt point); the
                // framing fix is the lower lookAt below, which lifts the rider
                // fully into frame. The legs still read as a dark mass against
                // the dark deck — that part needs a pose-layer fix, parked on
                // the issue with the diagnostic.
                // #6301 item 2: on a climb the eye dips (bounded, one-sided) so
                // the nose-up pitch reads as the hull grinding up the face.
                // #12432: two laws over the composed height — the eye's water
                // contribution is CAPPED relative to the hull (un-capped
                // waveY+2.6 rode a crest at the eye's station while the hull
                // sat in the trough beyond), and the eye is LIFTED over the
                // mid-span crest (waveMid + EYE_OVER_MID) so the intervening
                // swell's back face never hides the hull from the whole read
                // surface. Flat water: both terms sit under the composed
                // height and change nothing.
                : Math.max(
                    Math.min(Math.max(waveY + 2.6, p.y + 2.4), p.y + 3.1) - Math.min(0.35, Math.max(0, p.slope || 0) * 1.2),
                    worstSea + 3.2,
                )
            // Ease in SIM time — the ticks this frame ran (frameTicks × DT), not
            // one DT per render frame. Identical feel at 60 fps (k ≈ 0.067); a
            // slow phone now converges at the same sim rate instead of lagging
            // tens of metres behind the hull (hero-as-dot; scout 2026-12-19).
            const camDt = Math.min(0.25, frameTicks * DT)
            // #13491 bullet 2 — the lift term. Tight viewport = phone portrait
            // (aspect < 0.9) or a short stage (< 520 px — the landscape-phone
            // read the scout measured); the window is the race-start pack only
            // (never attract — its high sky band is #4129's own law, and the
            // couch split is a desktop-keyboard mode). The ease is the same
            // sim-time rate as the position, so the climb and the drop-back
            // ride the existing convergence instead of popping.
            const tightView = camera.aspect < 0.9 || wrap.clientHeight < 520
            const goWindow = tightView && !attractMode && gs.tick < GO_WINDOW_TICKS && p.speed < GO_WINDOW_SPEED
            goLift += ((goWindow ? GO_LIFT : 0) - goLift) * (1 - Math.exp(-4.2 * camDt))
            ty += goLift
            if (!camInit) { camPos.set(tx, ty, tz); camInit = true }
            camTy = ty // #12432: the probe reads the target, not the eased eye
            const k = 1 - Math.exp(-4.2 * camDt)
            camPos.x += (tx - camPos.x) * k
            camPos.y += (ty - camPos.y) * k
            camPos.z += (tz - camPos.z) * k
            if (p.speed > 12.5) {
                camPos.x += (Math.random() - 0.5) * 0.06
                camPos.y += (Math.random() - 0.5) * 0.05
            }
            camera.position.copy(camPos)
            // #13491 bullet 2: while the GO lift is lit the aim drops with the
            // climb — the eye over the pack needs the axis through the hero or
            // the rider sinks out of frame (#6581 item 3's law); measured at
            // lift 1.9 the axis wants p.y − 1.7 (hero hull centred, MAKO's head
            // at NDC −0.59, the gate buoy just above centre). The eased scalar
            // carries the aim back with the eye, so nothing pops at the window
            // edges.
            const lookY = p.y + (attractMode ? 1.2 : 0.2) - goLift * 1.0
            camera.lookAt(p.x + fx * 5.5, lookY, p.z + fz * 5.5)
            // #6301 item 2: the downhill cam pull — a one-sided FOV widen (cap
            // +5) as the hull drops down a face; climbs keep the composed frame.
            const wantFov = 60 + Math.min(14, p.speed * 0.85) + Math.min(5, Math.max(0, -(p.slope || 0)) * 10)
            // same sim-time law as the position ease (the old 0.06/frame was
            // rate 3.7/s at 60 fps — and doubled on 120 Hz screens)
            camera.fov += (wantFov - camera.fov) * (1 - Math.exp(-3.7 * camDt))
            camera.updateProjectionMatrix()

            // #9279 couch two-player — the split lives only in an offline RACE
            // on the play screen; attract, rooms, series and TT keep one camera.
            const couchSplit = couchSplitNow()
            // The SECOND chase camera eases after MAKO under the same law as
            // the first: sim-time ease, speed FOV, climb dip, speed shake.
            if (couchSplit) {
                const q = gs.crafts[1]
                const fx2 = Math.sin(q.heading), fz2 = Math.cos(q.heading)
                const behind2 = 9.2 - Math.min(2, q.speed * 0.06)
                const cx2 = q.x - fx2 * behind2, cz2 = q.z - fz2 * behind2
                const waveY2 = mixHeight(cx2, cz2, t, gs.seaCur, gs.seaTarget, frontW(cx2, cz2, gs.front))
                // #12432: the same worst-of-span lift as the first eye — the
                // couch camera rides the same law over the same swells.
                let worstSea2 = waveY2
                for (const f of [0.3, 0.45, 0.6, 0.75, 0.9]) {
                    const sx2 = cx2 + (q.x - cx2) * f, sz2 = cz2 + (q.z - cz2) * f
                    const w2 = mixHeight(sx2, sz2, t, gs.seaCur, gs.seaTarget, frontW(sx2, sz2, gs.front))
                    if (w2 > worstSea2) worstSea2 = w2
                }
                const ty2 = Math.max(
                    Math.min(Math.max(waveY2 + 2.6, q.y + 2.4), q.y + 3.1) - Math.min(0.35, Math.max(0, q.slope || 0) * 1.2),
                    worstSea2 + 3.2,
                )
                if (!camInit2) { camPos2.set(cx2, ty2, cz2); camInit2 = true }
                const k2 = 1 - Math.exp(-4.2 * camDt)
                camPos2.x += (cx2 - camPos2.x) * k2
                camPos2.y += (ty2 - camPos2.y) * k2
                camPos2.z += (cz2 - camPos2.z) * k2
                if (q.speed > 12.5) {
                    camPos2.x += (Math.random() - 0.5) * 0.06
                    camPos2.y += (Math.random() - 0.5) * 0.05
                }
                camera2.position.copy(camPos2)
                camera2.lookAt(q.x + fx2 * 5.5, q.y + 0.2, q.z + fz2 * 5.5)
                const wantFov2 = 60 + Math.min(14, q.speed * 0.85) + Math.min(5, Math.max(0, -(q.slope || 0)) * 10)
                camera2.fov += (wantFov2 - camera2.fov) * (1 - Math.exp(-3.7 * camDt))
                camera2.updateProjectionMatrix()
            }

            // HUD (DOM refs — no per-frame React)
            const hud = hudRef.current
            // #3276: deep upside-down dims the world — the sky goes away mid-handstand
            if (hud.invert) {
                const inv = p.airborne ? Math.max(0, Math.min(1, (-p.flipAng - 1.15) / 1.2)) : 0
                hud.invert.style.opacity = String(0.34 * inv)
            }
            if (hud.score) hud.score.firstChild.nodeValue = String(gs.crafts[mySeat()].score)
            if (hud.speed) hud.speed.firstChild.nodeValue = String(Math.round(p.speed * 3.6))
            // #10585: in STUNT the lap chip carries the ring line's ledger —
            // the collectible economy is visible mid-run, not only on the sheet.
            if (hud.lap) hud.lap.textContent = modeRef.current === 'stunt' && !net.active ? `STUNT · ${gs.ringsTaken || 0}/${(gs.rings || []).length} RINGS` : `LAP ${Math.min(p.lap, LAPS)}/${LAPS}`
            // #9868 scout: the teachware legend is a start-of-race plate, not a
            // permanent overlay. #9141 hid it on short viewports where the pad bar
            // landed it on the hull; on tall viewports it sat over the water and the
            // gate line for the WHOLE race. It now yields to the playfield ~5 s into
            // every race — gs.tick is the race clock and a new race resets it, so the
            // teach rides each start once. Render-only: the sim never sees a style.
            if (hud.legend) hud.legend.style.opacity = gs.tick > TEACH_FADE_TICKS ? '0' : '1'
            if (hud.series) {
                // #6168: the season chip rides the score column — empty outside
                // a BAY SERIES race, so RACE mode's HUD is byte-identical.
                const sr = seriesRef.current
                hud.series.textContent = sr ? `SERIES ${Math.min(sr.race + 1, GP_RACES)}/${GP_RACES} · ${SERIES_TIERS[tierRef.current].label}` : ''
            }
            if (hud.rank) {
                // #6846: in TIME TRIALS the rank chip becomes the record chip —
                // the field is you and the clock. #10438: STUNT gets the same
                // chip as the POINTS book (REC — until the first run banks).
                if (modeRef.current === 'stunt' && !net.active) {
                    const b = stuntBestRef.current
                    hud.rank.textContent = b ? `REC ${b}` : 'REC —'
                } else if (modeRef.current === 'time' && !net.active) {
                    const b = ttBestRef.current
                    hud.rank.textContent = b ? `BEST ${fmtBest(b)}` : 'BEST —'
                } else {
                    hud.rank.textContent = `P${rankAt(gs, mySeat())}/${gs.crafts.length}`
                }
            }
            // #10438: the clock chip counts DOWN in STUNT — the horn is the
            // run's end, so the remaining water is what the player chases.
            if (hud.clock) hud.clock.textContent = modeRef.current === 'stunt' && !net.active ? fmt(Math.max(0, STUNT_CLOCK - gs.t)) : fmt(gs.t)
            // #9279 couch two-player — the P2 readout rides the same DOM-ref
            // law as P1's: written only while the split lives, silent outside.
            if (hud.p2wrap) {
                hud.p2wrap.style.opacity = couchSplit ? '1' : '0'
                if (couchSplit) {
                    const q = gs.crafts[1]
                    if (hud.p2speed) hud.p2speed.firstChild.nodeValue = String(Math.round(q.speed * 3.6))
                    if (hud.p2lap) hud.p2lap.textContent = `LAP ${Math.min(q.lap, LAPS)}/${LAPS}`
                    if (hud.p2rank) hud.p2rank.textContent = `P${rankAt(gs, 1)}/${gs.crafts.length}`
                    // #10615: P2's sprint meter — the SAME read the P1 bar
                    // makes (this hull's boost), fed into the P2 chip so the
                    // right eye carries its own bar instead of riding blind
                    // behind P1's seam-straddling one. Render-only.
                    if (hud.p2boost) hud.p2boost.style.width = `${Math.round(q.boost * 100)}%`
                }
            }
            // #9279 couch two-player — P1's column keeps its #3389 inset idiom
            // in the source; the couch pull-left-of-the-seam is written here,
            // same DOM-ref law as the rest of the HUD, same var in both arms.
            if (hud.col1) hud.col1.style.right = couchSplit ? 'calc(50% + 0.75rem + var(--sar, 0px))' : 'calc(0.75rem + var(--sar, 0px))'
            // #9346 scout round — the seam audit: in the split, col1 is pulled
            // left of the seam but the centre band (miss toast, air hint, coach
            // line) and the countdown column stayed pinned to 50% — the seam
            // itself. Measured at 1280x720: the MISS toast (max-w-50vw, ~244 px
            // wide) straddled the seam and painted over col1's SPEED chip on
            // EVERY miss, the airHint box landed on the rank chip, and the GO
            // column sat on the clock chip through the countdown. The centre
            // cluster now rides the LEFT eye (band right edge = the seam,
            // countdown centred at 25%); solo keeps both at 50% byte-for-byte.
            // Render-only: sim, laws and the hash never see a style.
            if (hud.mid) hud.mid.style.right = couchSplit ? '50%' : 'var(--sar, 0px)'
            if (hud.count) hud.count.style.left = couchSplit ? '25%' : '50%'
            // #10615: the bottom stack (pen chip / sprint bar / legend) is P1's
            // own chrome — in the split it rides the LEFT eye with the centre
            // cluster (#9346's law), so the sprint bar stops straddling the
            // seam and P2's chip bar (#10615) answers for the right eye.
            // Solo keeps the stack at 50% byte-for-byte. Render-only.
            if (hud.stack) hud.stack.style.left = couchSplit ? '25%' : '50%'
            if (hud.boost) hud.boost.style.width = `${Math.round(p.boost * 100)}%`
            // #9229: the dead button answers back — while B is held on an
            // EMPTY meter the bar glows (sim-time decay, #9206 law), and the
            // race's FIRST empty-B press fires the one-time coach line that
            // names the charge rule. The sim law stays untouched: boost is
            // still 0, boosting still false — only the player's eye moves.
            if (screenRef.current === 'play' && padRef.b && p.boost <= 0 && !p.finished) {
                boostPulseUntil = gs.t + 1.2
                if (!boostEmptyShown) {
                    boostEmptyShown = true
                    coachSay('SPRINT EMPTY — CLEAN GATES CHARGE IT')
                }
            }
            if (hud.boostwrap) {
                if (gs.t < boostPulseUntil) {
                    const k = (boostPulseUntil - gs.t) / 1.2
                    hud.boostwrap.style.boxShadow = `0 0 14px 2px rgba(125,211,252,${(0.85 * k).toFixed(3)})`
                    hud.boostwrap.style.borderColor = `rgba(186,230,253,${(0.3 + 0.7 * k).toFixed(3)})`
                    boostPulseLit = true
                } else if (boostPulseLit) {
                    // one write retires the glow back to the Tailwind idiom
                    boostPulseLit = false
                    hud.boostwrap.style.boxShadow = ''
                    hud.boostwrap.style.borderColor = ''
                }
            }
            if (hud.pen) {
                hud.pen.style.opacity = p.penalty > 0 ? 1 : 0
                // #8006: the chip's text rides the cause while the burn is lit
                if (p.penalty > 0) {
                    const t = PEN_CHIP[p.penCause] || PEN_CHIP.side
                    if (hud.pen.textContent !== t) hud.pen.textContent = t
                }
            }
            // #6301 item 3: the sea-state meter rides the felt swell — the
            // front-mixed dominant amp at the hull (the same law stateOf
            // publishes), normalized sunny 1.35 → lap-3 storm ceiling ~2.5.
            // JS-smoothed like the cam FOV; presentation only — the sim, the
            // laws and the hash never see it.
            if (hud.sea) {
                const felt = gs.seaCur[0].amp + (gs.seaTarget[0].amp - gs.seaCur[0].amp) * frontW(p.x, p.z, gs.front)
                const want = Math.max(0, Math.min(1, (felt - 1.2) / 1.4))
                seaCue.current += (want - seaCue.current) * 0.06
                hud.sea.style.width = `${Math.round(8 + seaCue.current * 92)}%`
                hud.sea.style.opacity = String(0.35 + seaCue.current * 0.6)
            }
            // #6168 rung 27: the AIR chip waits for HUD_TICKS of real air — a
            // 1–2-tick chop hop never flashes it; a send announces itself.
            // #6785: the hint band rides the same gate — while the chip reads
            // REAL AIR, the commit verbs ride with it, so a phone player mid-air
            // sees the trick vocabulary (the pad wiring made these reachable;
            // this is the cue that makes them discoverable). Presentation only:
            // the opacity gate and the sim's laws are untouched.
            const airLit = p.airborne && airTicks[mySeat()] >= HUD_TICKS
            if (hud.air) hud.air.style.opacity = airLit ? 1 : 0
            if (hud.airHint) hud.airHint.style.opacity = airLit ? 1 : 0
            // 3-light countdown, then the GO flash — dots lit by lightPhase
            const playingNow = screenRef.current === 'play'
            if (hud.count) {
                const inCountdown = playingNow && gs.lightPhase < 1
                // #6301 item 6: a held throttle past JUMP_TH turns the lit dots
                // amber — the FEEL gate. The sim already holds the hull (pad=NO
                // until GO) and bills a jump at the light; this makes the hold
                // READ: the tap is seen, resisted, and named in color.
                const heldPast = inCountdown && padRef.throttle > JUMP_TH
                let litCount = 0
                for (let i = 0; i < 3; i++) {
                    const dot = hud['countDot' + i]
                    if (!dot) continue
                    const lit = inCountdown && gs.lightPhase * 3 > i + 0.25
                    if (lit) litCount++
                    const col = heldPast ? '255,179,95' : '255,95,95'
                    dot.style.background = lit ? `rgb(${col})` : 'transparent'
                    dot.style.boxShadow = lit ? `0 0 14px rgba(${col},0.9), 0 0 3px #fff` : 'none'
                }
                // #6301 item 6: each red ticked as it lit — the start audio
                // counts down instead of waiting on the GO chime alone. A race
                // reset (litCount dropping) re-arms from zero.
                if (litCount < prevLitDots) prevLitDots = 0
                if (inCountdown && litCount > prevLitDots) audioController.playTone(660, 0.05, 'square', 0.09)
                prevLitDots = litCount
                if (inCountdown) {
                    if (hud.countText) hud.countText.textContent = ''
                    hud.count.style.opacity = 1
                } else {
                    // GO visibility is SIM time, not a per-render-frame countdown:
                    // goUntil is stamped on the GO tick, so the banner clears 1.1
                    // sim-seconds later at ANY frame rate — and a frame after a
                    // fast-forward it is already gone. The frame-locked decay this
                    // replaced ran the banner for ~9 s on a slow phone and never
                    // cleared at all when ticks ran without frames (scout
                    // 2026-12-19: GO hung over the race and the squall shots).
                    hud.count.style.opacity = gs.t < goUntil ? 1 : 0
                }
                // #12858 scout round 34: the right eye reads the SAME lights in
                // the SAME frame. WR64 shows the start signal to both riders; the
                // couch split gave P2 a chip bar and a sprint meter (#10615) but
                // left the countdown column P1's alone, so P2 timed the rocket
                // start (#12733) by ear alone. Painted from the values above:
                // one law, two eyes. Render-only: the sim, the laws and the hash
                // never see a style.
                if (couchSplit) {
                    for (let i = 0; i < 3; i++) {
                        const dot = hud['p2countDot' + i]
                        if (!dot) continue
                        const lit = inCountdown && gs.lightPhase * 3 > i + 0.25
                        const col = heldPast ? '255,179,95' : '255,95,95'
                        dot.style.background = lit ? `rgb(${col})` : 'transparent'
                        dot.style.boxShadow = lit ? `0 0 14px rgba(${col},0.9), 0 0 3px #fff` : 'none'
                    }
                    if (hud.p2count) {
                        if (inCountdown) {
                            if (hud.p2countText) hud.p2countText.textContent = ''
                            hud.p2count.style.opacity = 1
                        } else {
                            hud.p2count.style.opacity = gs.t < goUntil ? 1 : 0
                        }
                    }
                }
            }
            if (hud.bay) {
                hud.bay.textContent = stormBlend > 0.5
                    ? (gs.front ? `STORM BAY · SQUALL ${Math.round(Math.min(1, gs.front.prog / (2 * gs.front.h + gs.front.band)) * 100)}%` : `STORM BAY · SWELL ${Math.min(p.lap, LAPS)}/${LAPS}`)
                    : 'SUNNY BAY'
                hud.bay.style.color = stormBlend > 0.5 ? '#a9c0d2' : '#bfe9ff'
            }
            if (hud.pop) {
                flashPop -= DT
                // #11652: when the speaking pop retires, the next callout in
                // the queue takes the row — one text at a time, oldest first.
                if (flashPop <= 0) { hud.pop.style.opacity = 0; if (calloutLit === 'pop') calloutRelease() }
            }
            // #6861 item 2: the split chip reads one gate, then fades — the
            // same idiom as the pop, its own countdown so the two never fight.
            if (hud.split) {
                splitFlash -= DT
                if (splitFlash <= 0) hud.split.style.opacity = 0
            }
            if (hud.coach) {
                coachFlash -= DT
                if (coachFlash <= 0) { hud.coach.style.opacity = 0; if (calloutLit === 'coach') calloutRelease() }
            }
            // next-gate hint: colour chip + side arrow + second-next preview
            const gi = p.judged.findIndex((j) => j === 0)
            if (gi >= 0 && hud.gate) {
                const g0 = gs.course.gates[gi]
                const g1 = gs.course.gates[gi + 1]
                const fmtGate = (g) => (g.color === 'red' ? 'RED RIGHT' : 'YELLOW LEFT')
                // #10104: on the last lap the chip names what the gate IS — the
                // line the race ends at — beside the rule the pass keeps
                const theLine = gi === gs.course.gates.length - 1 && p.lap >= LAPS
                if (hud.gateNext) hud.gateNext.textContent = `▶ ${fmtGate(g0)}${theLine ? ' · THE LINE' : ''}`
                if (hud.gateThen) hud.gateThen.textContent = g1 && !narrowUI ? `  ·  ${fmtGate(g1)}` : ''
                hud.gate.style.color = g0.color === 'red' ? '#ff8d80' : '#ffe08a'
            }
            // #10985 scout r19: the way-home marker — the next gate projected
            // through the eye. While the gate is ON SCREEN and near, the buoy
            // itself is the guide and the marker sleeps; off the designed line,
            // behind a headland, or beyond reading distance the chevron wakes at
            // the frame's edge, points through the water at the gate and carries
            // the distance in metres. Wrong way reads honestly: the chevron sits
            // behind you and the hull turns around. The colour is the gate's own
            // (#10104's chip vocabulary). Render-only — the sim, the laws and
            // the hash never see a chevron (#10755's law).
            if (hud.guide) {
                const giG = p.judged.findIndex((j) => j === 0)
                let gShow = false
                if (giG >= 0 && screenRef.current === 'play') {
                    const g0 = gs.course.gates[giG]
                    const bm = buoys[giG]
                    // project the buoy's live water position, lifted to gantry
                    // height — the marker points at what the player must read
                    _v3j.set(bm ? bm.position.x : g0.x, (bm ? bm.position.y : 0) + 2.4, bm ? bm.position.z : g0.z).project(camera)
                    const behind = _v3j.z > 1
                    const onScreen = !behind && _v3j.z >= -1 && Math.abs(_v3j.x) <= 1 && Math.abs(_v3j.y) <= 1
                    const dist = Math.hypot(g0.x - p.x, g0.z - p.z)
                    // reading distance follows the squall at Kai's hull like the
                    // gates' own dim (#3191): a storm hides a buoy near 85 m, so
                    // the marker wakes earlier than the sunny 130 m
                    const readD = 130 - 45 * rainVis
                    gShow = !onScreen || dist > readD
                    if (gShow) {
                        // behind the eye the projection flips through the lens —
                        // un-flip it so the chevron points the way to TURN, not
                        // the way the ghost appears (#6790's NDC law, edge-clamped)
                        let sx = _v3j.x
                        let sy = _v3j.y
                        if (behind) { sx = -sx; sy = -sy }
                        const m = 0.84
                        const cx = Math.max(-m, Math.min(m, sx))
                        const cy = Math.max(-m, Math.min(m, sy))
                        const w = wrap.clientWidth
                        const h = wrap.clientHeight
                        let gx = ((cx + 1) / 2) * w
                        const gy = ((1 - cy) / 2) * h
                        // #11156 round-20 bullet 2: the chip columns own the
                        // right edge, and the marker keeps a safe margin off
                        // them. Round-20 shot 52 (reproduced round 21, shot
                        // 24-land-sweep3): with the gate off the right, the
                        // clamped chevron plus its metre landed on the SPEED
                        // readout and the rank chip — both unread at once.
                        // The columns' rects are read while the marker is
                        // awake (the same per-frame layout read clientWidth
                        // already pays for — no extra flush), and the marker
                        // slides left of whichever column it would land on.
                        // The chevron keeps its edge-direction angle: #6790's
                        // NDC law is untouched, it still points through the
                        // water at the gate, seated clear of the chips. The
                        // box is the 30px glyph plus the metre under it, with
                        // a few px of slack; 8px is the house margin (#10755's
                        // idiom). Render-only — the sim, the laws and the
                        // hash never see a chevron (#10755's law held).
                        const wr = wrap.getBoundingClientRect()
                        for (const col of [hud.col1, hud.p2wrap]) {
                            if (!col) continue
                            const cr = col.getBoundingClientRect()
                            const colL = cr.left - wr.left
                            if (gx + 18 > colL - 8 && gy + 24 > cr.top - wr.top && gy - 24 < cr.bottom - wr.top) {
                                gx = Math.max(18, colL - 8 - 18)
                            }
                        }
                        hud.guide.style.left = `${gx.toFixed(1)}px`
                        hud.guide.style.top = `${gy.toFixed(1)}px`
                        hud.guide.style.color = g0.color === 'red' ? '#ff8d80' : '#ffe08a'
                        hud.guide.style.opacity = '0.92'
                        // screen-y runs down: the outward angle is atan2(-cy·h, cx·w),
                        // and the glyph points north at rest — +90° seats it
                        const deg = (Math.atan2(-cy * h, cx * w) * 180) / Math.PI + 90
                        if (hud.guideArrow) hud.guideArrow.style.transform = `rotate(${deg.toFixed(1)}deg)`
                        if (hud.guideD) hud.guideD.textContent = `${Math.round(dist)}m`
                    }
                }
                if (!gShow) hud.guide.style.opacity = '0'
            }
            // #11634 scout r25: THE PACK MARKER drive — the guide marker's law
            // (project, edge-clamp, column dodge, #6790's un-flip) applied to
            // every rival hull. Solo fields only: couch seats and the net
            // rival own their hulls, and a chevron over a player's own ski is
            // noise. Reading distance follows the squall like the gate marker
            // (#3191's law): a storm hides a hull sooner, so the marker wakes
            // sooner. Render-only — hash untouched (#10755's law).
            if (hud.pack0) hud.pack0.style.opacity = '0'
            if (hud.pack1) hud.pack1.style.opacity = '0'
            if (hud.pack0) {
                const packOn = screenRef.current === 'play' && !couchRef.current && !net.active
                const visD = 45 - 12 * rainVis
                const pend = []
                for (let s = 1; s < gs.crafts.length; s++) {
                    const el = s === 1 ? hud.pack0 : hud.pack1
                    const dl = s === 1 ? hud.pack0d : hud.pack1d
                    if (!packOn || !el || !dl) continue
                    const c = gs.crafts[s]
                    if (c.finished) continue
                    _v3j.set(c.x, c.y + 1.5, c.z).project(camera)
                    const behind = _v3j.z > 1
                    const onScreen = !behind && _v3j.z >= -1 && Math.abs(_v3j.x) <= 1 && Math.abs(_v3j.y) <= 1
                    const dist = Math.hypot(c.x - p.x, c.z - p.z)
                    if (!(dist <= 160 && (!onScreen || dist > visD))) continue
                    let sx = _v3j.x
                    let sy = _v3j.y
                    if (behind) { sx = -sx; sy = -sy }
                    const m = 0.84
                    const cx = Math.max(-m, Math.min(m, sx))
                    const cy = Math.max(-m, Math.min(m, sy))
                    const w = wrap.clientWidth
                    const h = wrap.clientHeight
                    let gx = ((cx + 1) / 2) * w
                    const gy = ((1 - cy) / 2) * h
                    // the #11156 column dodge, at the pack glyph's smaller
                    // box: the chevron never lands on the chip columns it
                    // would share the edge with
                    const wr = wrap.getBoundingClientRect()
                    for (const col of [hud.col1, hud.p2wrap]) {
                        if (!col) continue
                        const cr = col.getBoundingClientRect()
                        const colL = cr.left - wr.left
                        if (gx + 14 > colL - 8 && gy + 20 > cr.top - wr.top && gy - 20 < cr.bottom - wr.top) {
                            gx = Math.max(14, colL - 8 - 14)
                        }
                    }
                    const deg = (Math.atan2(-cy * h, cx * w) * 180) / Math.PI + 90
                    pend.push({ el, dl, svg: el.firstElementChild, gx, gy, deg, h, color: s === 1 ? '#ff5a3c' : '#ffc233', dist })
                }
                // the pack runs in a line, so the two rivals can share a
                // bearing — and the guide marker wakes at the same edge when
                // the gate is off-axis: stack every marker landing on the
                // same edge point so no chevron or distance label lands on
                // another's. Measured (f02, t+13): the raw pair collided
                // into one unreadable blob, then the guide's own label
                // joined the pile between them.
                const placed = []
                if (hud.guide && parseFloat(hud.guide.style.opacity || '0') > 0.05) {
                    placed.push({ gx: parseFloat(hud.guide.style.left) || 0, gy: parseFloat(hud.guide.style.top) || 0 })
                }
                for (const q of pend) {
                    let gy = q.gy
                    // walk down the column until the slot is clear of every
                    // marker already placed (guide first, then each pack in
                    // turn) — a pair both nudged off the same anchor used to
                    // land on the same pushed value and overlap anyway
                    for (let guard = 0; guard < 6; guard++) {
                        const hit = placed.find((o) => Math.abs(o.gx - q.gx) < 30 && Math.abs(o.gy - gy) < 34)
                        if (!hit) break
                        gy = Math.min(q.h - 46, hit.gy + 38)
                    }
                    q.gy = gy
                    placed.push({ gx: q.gx, gy })
                }
                for (const q of pend) {
                    q.el.style.left = `${q.gx.toFixed(1)}px`
                    q.el.style.top = `${q.gy.toFixed(1)}px`
                    q.el.style.color = q.color
                    q.el.style.opacity = '0.8'
                    // rotate the glyph only and keep the distance label
                    // upright — the guide marker's own split (#11634: a
                    // sideways "88m" at the frame edge read as noise)
                    if (q.svg) q.svg.style.transform = `rotate(${q.deg.toFixed(1)}deg)`
                    q.dl.textContent = `${Math.round(q.dist)}m`
                }
            }
        }

        // #8016 item 1: the bay theme bed (AudioController.MUSIC.tidal). The
        // declarative block below lives at loop level, not inside simTick:
        // simTick is gated on pause, and the bed must fall silent under the
        // pause sheet and rise again on resume (SSX's wantBed shape).
        let musicTrack = null
        let musicStepT = 0
        let raf = 0
        let last = performance.now()
        let acc = 0
        // sim ticks the LAST render frame actually ran. The display chain eases
        // by this (sim seconds), never by one DT per render frame — a
        // frame-locked rate made the look depend on the device's frame rate
        // (scout 2026-12-19: chase cam lagged ~30 m at phone frame rates).
        let frameTicks = 0
        function loop(now) {
            raf = requestAnimationFrame(loop)
            acc += Math.min(now - last, 250)
            last = now
            const locked = import.meta.env.DEV && contractHoldsLoop()
            frameTicks = 0
            while (acc >= SIM_MS) {
                if (!pausedRef.current && !locked) { simTick(); frameTicks++ }
                acc -= SIM_MS
            }
            // #11684 scout r26: situation verbs. The A face is HOP on the water
            // and SPIN in the air — the registry label is the rest word and the
            // padVerbs store (#8296, TenDeep's publisher shape) carries the air
            // word, edge-deduped so one change is one event. Render-only: the
            // sim, the laws and the hash never see a button face.
            const airWord = screenRef.current === 'play' && gs.crafts[0] && gs.crafts[0].airborne ? 'SPIN' : null
            if (padVerbRef.current !== airWord) {
                padVerbRef.current = airWord
                if (airWord) setPadVerbs({ a: airWord })
                else clearPadVerbs()
            }
            // #8016 item 1: one original synthesized bed over race AND attract —
            // full gain under the hulls, a low hum on the attract screen (the
            // water-court idiom: the soundtrack runs while you watch). Pause
            // and the results screen fall silent; the tempo lifts with hull
            // speed so a flat-out run rides a tighter pulse.
            const wantBed = !pausedRef.current &&
                (screenRef.current === 'play' || screenRef.current === 'attract')
            if (wantBed) {
                if (musicTrack !== 'tidal') {
                    audioController.startMusic('tidal')
                    musicTrack = 'tidal'
                    // startMusic() calls stopMusic(), which takes the engine hum
                    // down with it; re-light the loop voice the same frame when
                    // this fires mid-race (a resume from pause), or the motor
                    // stays silent until the next race start re-arms it.
                    if (screenRef.current === 'play') audioController.startLoopVoice(52)
                }
                audioController.setMusicLevel(screenRef.current === 'attract' ? 0.45 : 1)
                if (screenRef.current === 'play' && (musicStepT = (musicStepT + 1) % 24) === 0) {
                    const hull = gs.crafts[mySeat()]
                    if (hull) audioController.setMusicStep(MUSIC.tidal.step * Math.max(0.85, 1 - 0.15 * Math.max(0, hull.speed - 8) / 24))
                }
            } else if (musicTrack) {
                audioController.stopMusic()
                musicTrack = null
            }
            draw()
            // #6168 rung 9: the mirror pass runs on the frame's FINAL camera
            // (draw() moved it) and before the main render, so the sea shader
            // samples a target that matches this exact frame.
            if (!LITE) {
                refl.render(scene, camera)
                sea.mat.uniforms.uReflMat.value.copy(refl.textureMatrix)
            }
            // #9279 couch two-player — the split: two scissored half-viewport
            // passes, the sea and sky following each eye. Pixel cost ≈ one full
            // pass (two halves = one full), so the frame-rate floor law holds.
            // The mirror target stays composed for the LEFT eye — a cosmetic
            // compromise the right viewport accepts (LITE skips the pass whole).
            const couchSplit = couchSplitNow()
            if (couchSplit) {
                const w = wrap.clientWidth, h = Math.max(1, wrap.clientHeight)
                const hw = Math.floor(w / 2)
                camera.aspect = hw / h
                camera.updateProjectionMatrix()
                camera2.aspect = camera.aspect
                camera2.updateProjectionMatrix()
                renderer.setScissorTest(true)
                renderer.setViewport(0, 0, hw, h)
                renderer.setScissor(0, 0, hw, h)
                renderer.render(scene, camera)
                sea.mat.uniforms.uCam.value.copy(camera2.position)
                sky.position.copy(camera2.position)
                renderer.setViewport(hw, 0, w - hw, h)
                renderer.setScissor(hw, 0, w - hw, h)
                renderer.render(scene, camera2)
                renderer.setScissorTest(false)
                renderer.setViewport(0, 0, w, h)
                renderer.setScissor(0, 0, w, h)
            } else {
                camera.aspect = wrap.clientWidth / Math.max(1, wrap.clientHeight)
                camera.updateProjectionMatrix()
                renderer.render(scene, camera)
            }
        }

        // #3365: phone widths (<480px CSS) — the shared chrome pills (ARCADE/
        // FEEDBACK stack left, speaker+PAUSE right) claim ~100px per side, so
        // the centre column keeps its next-gate banner to one line there: the
        // second-next preview yields (the buoys themselves show it in-world).
        let narrowUI = false
        function resize() {
            const w = wrap.clientWidth, h = wrap.clientHeight
            narrowUI = w < 480
            renderer.setSize(w, h, false)
            camera.aspect = w / Math.max(1, h)
            camera.updateProjectionMatrix()
        }
        resize()
        window.addEventListener('resize', resize)

        // --- input / screens ----------------------------------------------------
        let humanSeed = seedFromQuery() ?? freshSeed()
        const startRaceWith = (seed, bayName, online, humansArg, outArg = []) => {
            // #6168 slice 2: outArg carries THE CUT's struck seats — a hull
            // out of the championship never lines up. The series is solo-only,
            // so rooms and the attract preview always ride the default [].
            gs = makeGame(seed >>> 0, bayName, outArg, seriesRef.current ? tierRef.current : 0)
            // #10115: the fleet wears the picker's seat AT THE LINE — the ski
            // meshes outlive the sim reset, so the swapped ink is painted here
            // (render layer: the sim, the hash and the wire never read colour
            // or name). Rooms keep the net.js seat canon — no local pick
            // crosses the wire; RACE mode is the only mode that carries a pick
            // (pickMode retires it), so the craft table is contiguous here.
            if (!online) {
                gs.crafts.forEach((c) => { if (skiMeshes[c.id]) skiMeshes[c.id].hullMat.color.setHex(rideInk(gs.crafts, c, rideRef.current)) })
                ghostSki.hullMat.color.setHex(rideInk(gs.crafts, gs.crafts[0], rideRef.current))
            }
            // #6788 rung 36: a race a seat started arms the false-start law —
            // the attract preview and the harness reset stay disarmed (the
            // lights are theater in the demo, sim-injection in the harness).
            gs.jumpArm = true
            // #3244 item 2: watchers never ride — racing seats are < SEATS and
            // never a slot that announced itself with 'spec'. When the host's
            // 'go' carries the roster it is the authority: every rider freezes
            // the SAME humans list, or the overrides (and the sims) diverge.
            net.humans = online
                ? (humansArg ? humansArg.slice() : net.room.slots.filter((s) => s < SEATS && !net.watchers.has(s)))
                : []
            net.watch = false
            net.hold = null
            net.racing = !!online
            net.solo = online && net.humans.length <= 1
            // seats freeze at kickoff (the #1705 roster law): who rides which
            // hull is fixed for the whole race on every box. Keyed by seat id,
            // not array index — a cut field is not contiguous (#6168 slice 2).
            gs.crafts.forEach((c) => { c.human = online && net.humans.includes(c.id) })
            ls.reset()
            if (online) ls.setPeers(net.humans.filter((s) => s !== mySeat()))
            mirrors.forEach((m) => m.clear())
            evidence.reset()
            setNetReport('')
            stalledTicks = 0
            buoys.forEach((b, i) => b.position.set(gs.course.gates[i].x, 0, gs.course.gates[i].z))
            camInit = false
            camInit2 = false
            prevGo = false
            goUntil = 0
            waveAmbT = 2.0
            skiJolt = gs.crafts.map(() => 0)
            airT = gs.crafts.map(() => 0)
            popPrev = gs.crafts.map(() => 0)
            absorbPrev = gs.crafts.map(() => 0)
            // #6168 rung 27: a fresh race starts the hop census at zero
            airTicks = gs.crafts.map(() => 0)
            // #11917 gap 4: a fresh race starts the tails coiled at the sterns
            tails.forEach((t) => { t.ready = false; t.mesh.visible = false })
            // #6972 item 1: and no skip memory survives the restart
            hopSeen = gs.crafts.map(() => false)
            // #6168 rung 28: and no knot survives the restart
            settleKnot = gs.crafts.map(() => 0)
            seatAirLit = false
            hopViz.chipLit = 0; hopViz.chipSuppressed = 0; hopViz.hopLandings = 0; hopViz.sendLandings = 0; hopViz.taxTells = 0
            hopViz.slamCount = 0; hopViz.slamLo = Infinity; hopViz.slamHi = -Infinity; hopViz.slamLoA = -1; hopViz.slamHiA = -1
            // #6168 rung 30: and no emitted series survives the restart
            hopViz.slamSeries.length = 0; hopViz.slamSeriesCapped = false
            // #6168 rung 31: and no jolt receipt survives the restart either
            hopViz.joltCount = 0; hopViz.joltSeries.length = 0; hopViz.joltSeriesCapped = false
            // #6168 rung 33: and no exit-Q receipt survives the restart either
            hopViz.exitQCount = 0; hopViz.exitQSeries.length = 0; hopViz.exitQSeriesCapped = false
            // #6168 rung 34: and no knot receipt survives the restart either
            hopViz.knotCount = 0; hopViz.knotSeries.length = 0; hopViz.knotSeriesCapped = false
            wakes.forEach((w) => { w.pts.length = 0 }); grabW.forEach((g) => { g.f = 0; g.h = 0 }); prevGrab = 'none'
            // #10005: the sea and the sky start clean. The pools used to keep
            // the previous session's droplets through the restart — wake foam
            // lives 1.6 s and the countdown is 1.4 s — so every race opened
            // dotted with stale ticks from the attract drive or the last race.
            sprayClear(spray)
            rainClear(rain)
            curtains.forEach(curtainClear)
            trickPop = ''
            // #6861 item 2: a fresh run owns its split ledger
            runSplitsRef.current = []
            // #6861 item 1: and its trace ledger — the ghost ref rides on
            // (loaded once per run at startRace, not per restart)
            ttTraceRef.current = []
            coachFlash = 0
            coachShown.flip = false
            coachShown.handstand = false
            // #11652: a fresh race owns its callout queue — no text from the
            // last run replays over the new countdown
            calloutQ.length = 0
            calloutLit = ''
            flashPop = 0
            if (hudRef.current.pop) hudRef.current.pop.style.opacity = 0
            // #9229: a fresh run owns its dead-button lesson again; the glow
            // retires itself on the next draw (boostPulseLit clears the style)
            boostEmptyShown = false
            boostPulseUntil = -1
            if (hudRef.current.coach) hudRef.current.coach.style.opacity = 0
            const h = hudRef.current
            if (h.count) h.count.style.opacity = 0
            if (h.countText) h.countText.textContent = ''
            // #12858 scout round 34: the race reset clears both eyes' countdown
            if (h.p2count) h.p2count.style.opacity = 0
            if (h.p2countText) h.p2countText.textContent = ''
            audioController.startLoopVoice(52)
            setResult(null)
            net.podium = null
            net.hold = null
            setPodium(null)
            setMode('play')
        }
        const startRace = () => {
            humanSeed = seedFromQuery() ?? freshSeed()
            netSay('')
            // #6846 TIME TRIALS — solo clock attack: the course's FIXED water
            // (a fixed seed IS the course), THE CUT's out law strikes both
            // rivals, and the record book opens on this machine's best.
            // #6861 item 5: the course (not the bay) picks seed and book key.
            if (modeRef.current === 'time' && !net.active) {
                seriesRef.current = null
                setSeriesView(null)
                const course = ttCourseRef.current
                ttBestRef.current = loadTTBest(course.key)
                ttBookSplitsRef.current = loadTTSplits(course.key)
                // #6861 item 1: the book's ghost, parsed once per run — the
                // replay reads the flat arrays, never localStorage.
                ttGhostRef.current = loadTTGhost(course.key)
                startRaceWith(course.seed, course.bay, false, null, [1, 2])
                sfx.ttStart()
                return
            }
            // #10438 STUNT MODE — WR64's points run: the same fixed water as
            // the trials (the course's seed IS the course), THE CUT's out law
            // strikes both rivals, and the run ends on the CLOCK (settleStunt
            // at the horn), not on the line. The book is this machine's best
            // points per course, read at the start for the REC chip.
            if (modeRef.current === 'stunt' && !net.active) {
                seriesRef.current = null
                setSeriesView(null)
                const course = ttCourseRef.current
                stuntBestRef.current = loadStuntBest(course.key)
                stuntSettledRef.current = false
                // the universal GO sting rides the lights (#3135); the TT
                // wind-up stays the trials' own voice — one call site, one pin.
                startRaceWith(course.seed, course.bay, false, null, [1, 2])
                // #10585: seat the ring line on the fresh game — the sim judges
                // whatever collectibles ride gs; every other race leaves null.
                gs.rings = buildStuntRings(gs.course)
                return
            }
            // #6168: BAY SERIES — a 4-race season on alternating bays, each
            // race on its own seeded course; the law lives in series.js.
            if (modeRef.current === 'series' && !net.active) {
                seriesRef.current = createSeries(humanSeed, bayRef.current)
                heroFinishTRef.current = 0
                setSeriesView(null)
                const r0 = seriesRef.current.schedule[0]
                startRaceWith(r0.seed, r0.bay, false)
                return
            }
            // #10610: the RACE fall-through carries only the race that created
            // it. TIME TRIAL and STUNT null the season up top and the season
            // branch rebuilds it — the fall-through used to inherit whatever
            // seriesRef held, so a harness-only return path (setMode moves the
            // screen, nothing else) could leave a finished season to answer
            // for the next plain race: the stale SERIES chip on the HUD, the
            // season's finish ceremony (and its recap over a 4-entry schedule
            // — a TypeError mid-settle), the CHAMPIONSHIP pause card. Same
            // guard as the branches above; the law is total.
            seriesRef.current = null
            setSeriesView(null)
            startRaceWith(humanSeed, bayRef.current, false)
            // #9279 couch two-player: P2 takes seat 1 — hull 1 (MAKO), the same
            // seat canon the room rides (net.js seatHull). The human flag is the
            // sim's own (#3220): the autopilot skips this hull, its events feed
            // the drain, its settle answers to a rider. No new law.
            if (couchRef.current && !net.active) gs.crafts[1].human = true
        }
        // kickoff (host's local start AND the guest's 'go' both land here):
        // one seed, one bay, one field — the room races the same water.
        const startOnline = (m) => {
            netSay('')
            // #9279: a room seats its own riders — the couch seat retires.
            if (couchRef.current) { couchRef.current = false; setCouchUI(false) }
            pausedRef.current = false
            setPaused(false)
            if (net.role === 'watch') {
                // #3244 item 2: a watcher at kickoff needs no history — it can
                // spectate from tick 0 on the live wire alone.
                // #6168: a 'go' after a drop closes the ring — the next race
                // carries the watcher from tick 0, no hold left to clear.
                clearTimeout(graceTimer)
                net.watchHold = false
                startRaceWith(m.seed >>> 0, m.bay === 'storm' ? 'storm' : 'sunny', false)
                net.humans = (net.room ? net.room.slots : []).filter((s) => s !== net.slot && s < SEATS && !net.watchers.has(s))
                gs.crafts.forEach((c, i) => { c.human = net.humans.includes(i) })
                net.watch = true
                netSay('SPECTATING — NO SEAT, ALL SEA')
                setMode('play')
                return
            }
            startRaceWith(m.seed >>> 0, m.bay === 'storm' ? 'storm' : 'sunny', true, m.humans || null)
        }
        // beginSpectate (#3244 item 2): the watcher now holds the race spine
        // (sv0) and, if it joined mid-race, every history chunk. Build the
        // game, inflate the pads into mirrors, fast-forward the deterministic
        // sim to the live tick — all synchronously, so the paint loop never
        // sees a half-built sea — then ride the live wire from here.
        const beginSpectate = () => {
            const b = net.shBuf
            if (!b || b.got.size < b.n) return
            startRaceWith(b.seed, b.bay, false)
            net.humans = b.humans
            // the riders' hulls must skip the autopilot rng here too, or the
            // watcher's sea drifts from the room's.
            gs.crafts.forEach((c, i) => { c.human = b.humans.includes(i) })
            for (let i = 0; i < b.n; i++) inflateSh({ i, hex: b.got.get(i) || '' }, mirrors)
            for (let k = 0; k < b.k && k < gs.tick + 4000; k++) {
                step(gs, fromWire(mirrors[0].get(k) || toWire({})), assembleSeatPads(mirrors, k, net.humans))
            }
            net.watch = true
            net.shBuf = null
            // #6168: the ring closed — no grace left to fire, and a rejoining
            // watcher gets the #3257 twin's banner instead of the fresh one.
            clearTimeout(graceTimer)
            net.watchHold = false
            netSay(b.rejoin ? 'RE-SYNCED — BACK IN THE VIEW' : 'SPECTATING — NO SEAT, ALL SEA')
            setMode('play')
        }

        const endToMenu = () => {
            net.racing = false
            net.solo = false
            net.podium = null
            net.hold = null
            setPodium(null)
            // #6168: leaving the bay ends any season in progress — a stale
            // seriesRef must never meet the next race's settle check.
            seriesRef.current = null
            setSeriesView(null)
            heroFinishTRef.current = 0
            if (net.role === 'host' && net.room) net.room.setPhase('waiting')
            audioController.stopLoopVoice()
            if (hudRef.current.coach) hudRef.current.coach.style.opacity = 0
            coachFlash = 0
            coachShown.flip = false
            coachShown.handstand = false
            // #11652: a fresh race owns its callout queue — no text from the
            // last run replays over the new countdown
            calloutQ.length = 0
            calloutLit = ''
            flashPop = 0
            if (hudRef.current.pop) hudRef.current.pop.style.opacity = 0
            boostEmptyShown = false
            boostPulseUntil = -1
            setMode('attract')
        }
        endToMenuRef.current = endToMenu // #9267: the JSX back-out calls ride the ref
        // #6168: on a series over-screen the key is the season's voice —
        // NEXT RACE while races remain, back to the bay once the champion is
        // crowned. ◀ ▶ stay dead (the GP fixes the bays); Tab is the net
        // room's key and never touches the season. Returns true when handled.
        const seriesAdvance = (code) => {
            const sr = seriesRef.current
            if (!sr || screenRef.current !== 'over' || net.active) return false
            // #6168 slice 2: THE CUT took the hero — the season is over. Any
            // key retries the same base seed (WR64: qualify or it's game
            // over); ◀ ▶ quits to the bay instead.
            if (sr.eliminated) {
                if (code === 'ArrowLeft' || code === 'ArrowRight') {
                    seriesRef.current = null
                    setSeriesView(null)
                    setMode('attract')
                    return true
                }
                if (code === 'Tab') return true
                seriesRef.current = createSeries(sr.base, bayRef.current)
                heroFinishTRef.current = 0
                setSeriesView(null)
                const r0 = seriesRef.current.schedule[0]
                startRaceWith(r0.seed, r0.bay, false)
                return true
            }
            if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'Tab') return true
            if (!seriesDone(sr)) {
                const next = sr.schedule[sr.race]
                setSeriesView(null)
                // the cut hull never lines up again — the back half rides sr.out
                startRaceWith(next.seed, next.bay, false, null, sr.out)
            } else {
                seriesRef.current = null
                setSeriesView(null)
                setMode('attract')
            }
            return true
        }
        // attract/over preview reroll when the picker changes bays
        previewRef.current = () => {
            gs = makeGame(freshSeed(), bayRef.current)
            buoys.forEach((b, i) => b.position.set(gs.course.gates[i].x, 0, gs.course.gates[i].z))
            wakes.forEach((w) => { w.pts.length = 0 }); grabW.forEach((g) => { g.f = 0; g.h = 0 }); prevGrab = 'none'
            camInit = false
            prevGo = false
        }
        startRaceRef.current = () => {
            // #6168: a tap on a series sheet is the season's voice first —
            // NEXT RACE / back to the bay — before any room logic.
            if (seriesAdvance()) {
                // #6513: the sheet's voice that started the next race (or
                // retried the eliminated season) is a seat press too —
                // everything held at this moment is transition until lifted.
                // The screen check separates "started" from the quits-to-the-
                // bay paths — same law as the keyboard site below.
                if (screenRef.current === 'play') for (const c of keys) swallow.add(c)
                return
            }
            if (net.active) {
                // #3244 item 4: from the podium the host calls the rematch — the
                // room re-races on a fresh seed; seated guests ride the 'go'
                // without re-entering a code. A guest steps back to the lobby.
                if (screenRef.current === 'over' && net.role !== 'host') { endToMenu(); return }
                if (net.role === 'host' && net.phase === 'waiting') net.lobby.start({ seed: hostSeed(), bay: bayRef.current, humans: net.room.slots.filter((s) => s < SEATS && !net.watchers.has(s)) })
                return
            }
            // #6513: the tap is a seat press too — mirror the keyboard law:
            // everything held at this moment (a menu-steering key included)
            // is eaten until lifted, so it never lands live in the controls
            // at tick 0. The net paths above keep the lights' law — the room's
            // 'go' lands per box, a ceremony this offline sweep cannot serve.
            for (const c of keys) swallow.add(c)
            startRace()
        }

        if (net.active) {
            const lobby = createLobby({
                slug: 'tidal-rush',
                cap: WATCH_CAP,
                relay: relayUrl,
                makeTransport,
                shareRelay: !!nq.get('relay'),
                onState: (s) => {
                    // #3244 item 2: a watcher announces itself the moment it is
                    // in the room — every box then knows that seat never rides.
                    if (net.role === 'watch' && s.phase === 'waiting' && net.room) net.room.send('spec', {})
                    // #6168 ring: a welcome while HOLDING is the ladder landing —
                    // start the grace clock (5 s for the host's sv0 answer; the
                    // race may be over while we were away), and the lobby's death
                    // (offline/refused after its ladder) is the honest dead end.
                    if (net.role === 'watch' && net.watchHold && s.phase === 'waiting') watchRingGrace()
                    if (net.role === 'watch' && net.watchHold && (s.phase === 'offline' || s.phase === 'refused')) watchRingDead('SIGNAL LOST — THE VIEW IS GONE')
                    // #3244 item 3: a welcome that lands mid-race, same code and
                    // same seat, IS the rejoin — my seat was held for me. Ride
                    // straight back in (the waiting-room overlay never swallows a
                    // live bay) and replay the pads the field lost in transit.
                    if (net.racing && s.phase === 'waiting' && net.room && s.code === net.code && net.room.yourSlot === net.slot) {
                        net.room.setPhase('racing')
                        net.phase = 'racing'
                        replayOwnPads()
                        netSay('RE-SYNCED — BACK IN THE RACE')
                        pushNetUi()
                        return
                    }
                    net.phase = s.phase
                    net.code = s.code
                    if (s.slot >= 0) net.slot = s.slot
                    net.joinHref = s.joinHref
                    pushNetUi()
                },
                onRoster: () => { pushNetUi() },
                onJoin: () => pushNetUi(),
                onLeave: ({ slot }) => {
                    const s = slot | 0
                    // #3244 item 2: a watcher leaving changes nothing — it was
                    // never in the field.
                    if (net.watchers.delete(s)) { pushNetUi(); return }
                    seatGone(s); pushNetUi()
                },
                onDrop: () => {
                    // #6168: a watcher's drop is its own event — the room phase is
                    // 'racing' here (this box saw kickoff), so the game owns the
                    // climb: hold the view, rejoin the SAME code via the #546 ladder.
                    if (net.role === 'watch') { watchRingClimb(); return }
                    // my own socket died mid-race: the field holds for me while
                    // I climb the backoff ladder (#546 law) and reclaim the same
                    // code — the welcome above rides me back into the race.
                    if (!net.racing || !net.code) return
                    netSay('SIGNAL LOST — RECONNECTING…')
                    let attempt = 0
                    const climb = () => {
                        if (!net.racing || net.phase === 'racing' || attempt >= 8) return
                        attempt++
                        net.room.connect(net.code, WATCH_CAP)
                        setTimeout(climb, retryDelay(attempt))
                    }
                    climb()
                },
                // #6168: the ring's other half — this box joined mid-race (room
                // phase 'waiting', no 'go' yet), so the LOBBY ladder is the one
                // climbing and the game only holds the view until a welcome (or
                // the ladder's honest death) lands.
                onClose: () => { watchRingHold() },
                onStart: (m) => startOnline(m),
                on: {
                    // #3244 item 2 — spec: "I'm watching, not racing". Every box
                    // records the seat so kickoff rosters exclude it; the host —
                    // the only box holding the full pad ring — answers with the
                    // race's spine (sv0) and the history chunks (sh) that let the
                    // watcher fast-forward its own sim to the live tick.
                    spec: (m) => {
                        const s = m.s | 0
                        if (s === mySeat()) return
                        net.watchers.add(s)
                        if (net.role === 'host' && net.racing && net.room) {
                            net.room.send('sv0', { seed: gs.seed, bay: gs.stage, k: gs.tick, humans: net.humans })
                            for (const c of net.hist.chunks()) if (c.n) net.room.send('sh', c)
                        }
                        pushNetUi()
                    },
                    sv0: (m) => {
                        // #6168: while HOLDING, a fresh sv0 is the ring's answer —
                        // take it and rebuild. While merely watching, it is a
                        // stale duplicate — ignore it.
                        if (net.role !== 'watch' || (net.watch && !net.watchHold)) return
                        net.shBuf = {
                            seed: m.seed >>> 0, bay: m.bay === 'storm' ? 'storm' : 'sunny', k: m.k | 0,
                            humans: (m.humans || []).filter((s) => s !== net.slot && s < SEATS),
                            rejoin: net.watchHold,
                            n: 0, got: new Map(),
                        }
                        if (!m.k) beginSpectate() // at the line already — no history to wait for
                    },
                    sh: (m) => {
                        if (net.role !== 'watch' || !net.shBuf || (net.watch && !net.watchHold)) return
                        net.shBuf.n = m.n | 0
                        net.shBuf.got.set(m.i | 0, m.hex || '')
                        if (net.shBuf.got.size >= net.shBuf.n) beginSpectate()
                    },
                    pad: (m) => {
                        const s = m.s | 0
                        if (mirrors[s]) mirrors[s].set(m.k | 0, m.p)
                        if (s !== mySeat()) ls.gotPad(m.k | 0, m.p, s)
                    },
                    hs: (m) => {
                        if (net.watch) return // the referee's table is for riders
                        const r = ls.gotHash(m.k | 0, m.h >>> 0, m.s | 0)
                        if (net.racing) evidence.peer(m.k | 0, m.h >>> 0, m.s | 0)
                        if (r && r.desync !== undefined && net.racing) {
                            evidence.markBad(m.k | 0, m.s | 0, r.mine, r.theirs)
                            net.racing = false
                            pausedRef.current = true
                            netSay('SIMS DIVERGED — THE HOST RESTARTS THE BAY')
                            setNetReport(evidence.text(net.code, mySeat()))
                        }
                    },
                    gone: () => { if (net.role === 'guest' || net.role === 'watch') { net.racing = false; net.watch = false; net.watchHold = false; netSay('THE HOST SAILED HOME') } },
                    // #3244 item 4: the host's finish sheet — the guest's podium
                    // comes from the room, and its phase rides back to waiting so
                    // the lobby knows the bay is open for the rematch.
                    pod: (m) => {
                        if ((net.role !== 'guest' && net.role !== 'watch') || net.podium) return
                        net.podium = podRows(m.rows, RIDE_NAMES)
                        setPodium(net.podium)
                        if (net.room) net.room.setPhase('waiting')
                        pushNetUi()
                    },
                },
            })
            net.lobby = lobby
            net.room = lobby.room
            if (net.role === 'host') lobby.open()
            else lobby.join(nq.get('room'))
            pushNetUi()
        }

        const onKeyDown = (e) => {
            if (e.code === 'Escape' || e.code === 'Backquote' || e.code === 'Slash') {
                // the bay pauses; a live room doesn't — stepping out mid-
                // lockstep would starve the field of pads (pause is offline-only)
                if (screenRef.current === 'play' && !net.racing) {
                    const opening = !pausedRef.current
                    setPause(!pausedRef.current)
                    // #9267: the pause cursor starts on CONTINUE every open —
                    // a stale seasonSel from an earlier sheet must not light
                    // an item the plain race's two-row sheet does not have
                    if (opening) { seasonSelRef.current = 0; setSeasonSel(0) }
                } else if (screenRef.current === 'over' && !net.active && e.code !== 'Slash') {
                    // #9267 scout: the finish card was a one-way door — every
                    // key but ◀ ▶ raced again and these were dead, so a player
                    // wanting another mode had to reload the page. Back out to
                    // the bay instead (Slash stays dead: it is the rules' key).
                    setPause(false)
                    endToMenu()
                }
                return
            }
            if (pausedRef.current) {
                // #6168 slice 3: with the championship menu open the WR64 pause
                // cursor rides — ▲▼ walk it, A/ENTER picks (Slash/Escape above
                // already toggled resume, which IS the menu's CONTINUE).
                // #9267 scout: a plain RACE/TT pause rides the same cursor over
                // its two-row sheet (CONTINUE / QUIT TO BAY).
                const menuLen = seriesRef.current ? 4 : (!net.active ? 2 : 0)
                if (menuLen && !net.active &&
                    (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyA')) {
                    e.preventDefault()
                    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
                        const n = (seasonSelRef.current + (e.code === 'ArrowDown' ? 1 : menuLen - 1)) % menuLen
                        seasonSelRef.current = n
                        setSeasonSel(n)
                        sfx.menuMove() // #6277: WR64's cursor beeped on every step
                    } else if (seriesRef.current) {
                        seasonRef.current?.pick(seasonSelRef.current)
                    } else {
                        setPause(false)
                        if (seasonSelRef.current === 1) endToMenu()
                    }
                }
                return
            }
            keys.add(e.code)
            if (screenRef.current === 'attract' || screenRef.current === 'over') {
                // #6168: on a series sheet every key belongs to the season —
                // NEXT RACE, or back to the bay once the champion is crowned;
                // ◀ ▶ die there (the GP fixes the bays), checked before them.
                if (seriesAdvance(e.code)) {
                    // #7070: the sheet's voice that started the next race (or
                    // retried the eliminated season) is a seat press too —
                    // everything held at this moment is transition until
                    // lifted. The screen check separates "started" from the
                    // ◀ ▶/Tab consumes and the quits-to-the-bay paths.
                    if (screenRef.current === 'play') for (const c of keys) swallow.add(c)
                    return
                }
                // #9267's law, finished (#10663 round 17): on a PLAIN finish
                // card ◀ ▶ back out to the bay — the same door Escape and
                // Backquote open. Before this they fell through to the bay-pick
                // block below and silently rerolled the preview sim under the
                // still-up card (a player pressing ◀ saw nothing happen). The
                // series sheet keeps its own law above (◀ ▶ die there — the GP
                // fixes the bays), and a live room keeps the room's law.
                if (screenRef.current === 'over' && !net.active && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
                    endToMenu()
                    return
                }
                // ◀ ▶ on the menu picks the bay instead of starting the race —
                // except in TIME TRIALS (#6861 item 5), where ◀ ▶ cycles the
                // three fixed courses; a net room keeps the bay law (the room's
                // water is the bay's, not a TT course).
                if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && screenRef.current === 'attract') {
                    if (modeRef.current === 'time' && !net.active) {
                        const i = TT_COURSES.findIndex((c) => c.key === ttCourseRef.current.key)
                        const dir = e.code === 'ArrowRight' ? 1 : TT_COURSES.length - 1
                        pickCourse(TT_COURSES[(i + dir) % TT_COURSES.length])
                    } else {
                        const next = bayRef.current === 'sunny' ? 'storm' : 'sunny'
                        bayRef.current = next; setBay(next); previewRef.current()
                    }
                    return
                }
                // #6168/#6846: ▲ ▼ on the attract walks RACE → BAY SERIES →
                // TIME TRIAL → STUNT (▼ wraps back). #10438 adds the fourth.
                if (screenRef.current === 'attract' && (e.code === 'ArrowUp' || e.code === 'ArrowDown') && !net.active) {
                    const order = ['race', 'series', 'time', 'stunt']
                    const i = order.indexOf(modeRef.current)
                    pickMode(order[(i + (e.code === 'ArrowDown' ? order.length - 1 : 1)) % order.length])
                    return
                }
                // #11108 scout r20: T cycles the championship's class while
                // BAY SERIES is the picked mode — a menu verb, so it eats
                // itself the way R and C do.
                if (e.code === 'KeyT' && screenRef.current === 'attract' && modeRef.current === 'series' && !net.active) {
                    pickTier(tierRef.current + 1)
                    return
                }
                if (net.active) {
                    // #3220/#3244: on a live room the host's key starts the ROOM —
                    // from the podium that same key is the REMATCH (fresh seed,
                    // guests ride the 'go', nobody re-enters a code). A guest's
                    // over-screen key steps back to the waiting room.
                    if (screenRef.current === 'over' && net.role !== 'host') { endToMenu(); return }
                    if (net.role === 'host' && net.phase === 'waiting') net.lobby.start({ seed: hostSeed(), bay: bayRef.current, humans: net.room.slots.filter((s) => s < SEATS && !net.watchers.has(s)) })
                    return
                }
                // #9279 couch two-player — C seats P2 on MAKO. The toggle eats
                // itself: it never starts the race (RACE mode, offline only).
                if (e.code === 'KeyC' && !net.active && modeRef.current === 'race') {
                    couchRef.current = !couchRef.current
                    setCouchUI(couchRef.current)
                    // #10115: P2 owns MAKO — a MAKO pick cannot stand beside the 2P seat.
                    if (couchRef.current && rideRef.current === 1) { rideRef.current = 0; setRideUI(0) }
                    return
                }
                // #10115 — R cycles the rider seat (KAI · MAKO · TUNDRA). The
                // couch 2P seat owns MAKO, so the cycle skips it while 2P is
                // seated. The cycle eats itself: it never starts the race
                // (RACE mode, offline only — the chips tap the same row).
                if (e.code === 'KeyR' && !net.active && modeRef.current === 'race') {
                    const seats = couchRef.current ? [0, 2] : [0, 1, 2]
                    const i = seats.indexOf(rideRef.current)
                    pickRide(seats[(i + 1) % seats.length])
                    return
                }
                if (e.code !== 'Tab') {
                    // #7070: the seat press is transition, not input —
                    // everything held at this moment (the press itself
                    // included: keys.add ran above) is eaten until lifted, so
                    // the game's own PRESS ANY KEY never buys the rung-36
                    // choke. A fresh press after the seat still pays.
                    for (const c of keys) swallow.add(c)
                    startRace()
                }
            }
        }
        const onKeyUp = (e) => { keys.delete(e.code); swallow.delete(e.code) }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)

        // --- DEV hooks + contract ----------------------------------------------
        if (import.meta.env.DEV) {
            window.__tidalTest = {
                get state() { return stateOf(gs) },
                hash: () => stateHash(gs),
                press: (code) => { keys.add(code); if (screenRef.current !== 'play') { for (const c of keys) swallow.add(c); startRace() } },
                release: (code) => { keys.delete(code); swallow.delete(code) },
                setPad: (o) => Object.assign(padRef, o),
                // #12276 scout r29: the scene handle, for gap-hunt probes that
                // need to see what the renderer holds (DEV-only, same family as
                // place()/fleet()/contact()). Probes only read and toggle; the
                // sim never sees this.
                scene: () => scene,
                // #10249 scout r9 proof: pin the storm's lightning flash (DEV-
                // only, same family as cap()/step()/pose()). The strike's wash
                // lives 0.31 sim-seconds and no capture latency fits it, so a
                // render-only screenshot cannot catch one naturally; the shader
                // reads this very gs.flash as uFlash (art.js), so a pinned
                // frame is the sanctioned art at full strength, not a new
                // effect. Pass a number to hold, null to release (it decays).
                flash: (v) => { gs.flash = typeof v === 'number' ? v : 0 },
                // #6168 rung 32: scale the series cap (DEV-only). No natural
                // session reaches 512 (measured: race ≈104 sends and ends;
                // attract plateaus ≈67–69), so the cap-path legs prove the
                // mechanism at a scaled threshold. #7083: `cap(n, key)`
                // scales ONE series (the knot census drifts with every
                // landing-law change and must not gate the other four);
                // `cap(n)` scales all five and clears any per-series override
                // (the old shape). Non-finite/nested-zero → the default;
                // unknown keys are ignored; the hook is a session-level
                // override — resets clear the SERIES, never the cap.
                cap: (n, key) => {
                    const m = Math.floor(Number(n))
                    const v = Number.isFinite(m) && m > 0 ? m : SLAM_SERIES_CAP
                    if (key === undefined) {
                        seriesCap = v
                        for (const k of CAP_KEYS) delete seriesCapOverrides[k]
                    } else if (CAP_KEYS.includes(key)) seriesCapOverrides[key] = v
                },
                step: (n = 1) => { for (let i = 0; i < n; i++) simTick(); return stateOf(gs) },
                setMode: (m) => { if (m === 'play') startRace(); else setMode(m) },
                // #6861 item 2: DEV-only split ledger read — the book as this
                // session loaded it, and this run's gate seconds (holes = gates
                // missed; the ledger is a sparse array by design).
                ttSplits: () => ({ book: ttBookSplitsRef.current ? ttBookSplitsRef.current.slice() : null, run: runSplitsRef.current.slice() }),
                probe: () => ({ ...stateOf(gs), seed: gs.seed, screen: screenRef.current, field: gs.crafts.length, hopViz: { ...hopViz } }),
                // #6777: the pad bytes the sim consumes this tick — the proving
                // measurement for the touch fix (tidalpadcheck reads the
                // handstand commit off it: brake AND throttle > 0.5, same sample).
                pad: () => ({ ...padRef }),
                // #11634 scout r25: DEV-only fleet read — every hull's seat,
                // position, speed and rank, read-only. The scout's pack-visibility
                // question needs rival distances over a lap; same family as
                // place()/contact() (no hash surface touched).
                fleet: () => gs.crafts.map((c, i) => ({ i, x: c.x, z: c.z, speed: c.speed, rank: rankAt(gs, c.id) })),
                // #13055 scout r35: the strip meshes' read — per-pad opacity,
                // swell-ride height and re-arm state (DEV-only, probe family;
                // the receipt a future pin measures instead of guessing pixels).
                padView: () => padStrips.current.meshes.map((m, i) => ({
                    i,
                    opacity: Math.round(m.material.opacity * 1000) / 1000,
                    y: Math.round(m.position.y * 100) / 100,
                    dim: gs.t - gs.pads[i].t < PAD_CD,
                })),
                // #12432 scout r31: DEV-only framing read — the hero hull's
                // screen position under the LIVE chase cam (ndc, y up), plus
                // the eye/hull height delta that drives it. The camera-framing
                // law's pins measure this instead of guessing from pixels;
                // same probe family as fleet()/place() (read-only, no hash
                // surface touched).
                hullNdc: () => {
                    const c = gs.crafts[mySeat()]
                    const v = new THREE.Vector3(c.x, c.y + 0.75, c.z)
                    v.project(camera)
                    const fx = Math.sin(c.heading), fz = Math.cos(c.heading)
                    const behind = 9.2 - Math.min(2, c.speed * 0.06)
                    const ex = c.x - fx * behind, ez = c.z - fz * behind
                    const midX = (ex + c.x) * 0.5, midZ = (ez + c.z) * 0.5
                    return {
                        x: v.x, y: v.y, z: v.z, hullY: c.y, speed: c.speed, eyeY: camPos.y, camY: camera.position.y,
                        waveEye: mixHeight(ex, ez, gs.t, gs.seaCur, gs.seaTarget, frontW(ex, ez, gs.front)),
                        waveMid: mixHeight(midX, midZ, gs.t, gs.seaCur, gs.seaTarget, frontW(midX, midZ, gs.front)),
                        camTy,
                    }
                },
                // #12432: DEV-only sight ray — the worst clearance (m) between
                // the straight line eye→hull-top and the analytic sea the
                // hull rides, ray-marched over 23 interior points with the
                // game's own mixHeight. worst < 0 means a water face stands
                // between the eye and the hull: the hull is hidden. The
                // framing law's pin measures THIS, not a proxy (#12432: the
                // scout's beats read as a water wall, and no height threshold
                // on the span waters predicted them).
                sight: () => {
                    const c = gs.crafts[mySeat()]
                    const eye = camera.position
                    const tgtY = c.y + 1.2
                    let worst = Infinity
                    for (let i = 1; i < 24; i++) {
                        const f = i / 24
                        const x = eye.x + (c.x - eye.x) * f
                        const z = eye.z + (c.z - eye.z) * f
                        const y = eye.y + (tgtY - eye.y) * f
                        const d = y - mixHeight(x, z, gs.t, gs.seaCur, gs.seaTarget, frontW(x, z, gs.front))
                        if (d < worst) worst = d
                    }
                    return { worst, speed: c.speed, tick: gs.tick, hullY: c.y, waveEye: mixHeight(eye.x, eye.z, gs.t, gs.seaCur, gs.seaTarget, frontW(eye.x, eye.z, gs.front)) }
                },
                // #6907 item 3: DEV-only contact-economy read — the per-pair
                // episode ledger (gs.bumpEp, key i*16+j; hero-rival pair = 1)
                // and the recorded bump/bumpLaw voices (rolling buffer + total).
                // The storm-lock leg reads the capped economy off this while the
                // real touch pad drives.
                contact: () => ({ ledger: { ...(gs.bumpEp || {}) }, log: contactLog.slice(), n: contactCount }),
                // #6907 item 3: DEV-only hull placement — the same fields the
                // sim-level grindRun forcing writes (tidalcheck). The leg sets
                // the contact geometry (rival astern, faster — the rammer) and
                // drives the lock from there with the real pad; the render side
                // catches up on the next frame.
                place: (seats) => {
                    for (const s of seats || []) {
                        const c = gs.crafts.find((x) => x.id === s.id)
                        if (!c) continue
                        if (s.x != null) c.x = s.x
                        if (s.z != null) c.z = s.z
                        if (s.heading != null) c.heading = s.heading
                        if (s.speed != null) c.speed = s.speed
                        // #10615: the sprint meter — the couch check feeds P2's
                        // chip bar from here (a dead P2 pad never crosses a
                        // gate line, so the write is stable: no drain, no
                        // miss penalty). DEV-only, same family as the fields above.
                        if (s.boost != null) c.boost = s.boost
                    }
                },
                // #6301 item 4: spray pool census — alive count per ring plus the
                // eviction counters. evictMoney is the starvation watch: a live
                // NON-wake particle (a slap droplet) recycled by any spawn.
                spray: () => {
                    let alive = 0, ev = 0
                    for (let i = 0; i < spray.n; i++) {
                        if (spray.life[i] > 0) { alive++; if (i >= spray.ev0) ev++ }
                    }
                    return { alive, ev, amb: alive - ev, evictWake: spray.evictWake, evictMoney: spray.evictMoney }
                },
                // #6168 rung 11: read-only hull + next-gate view so a human-like
                // driver probe can steer the way a player's hands would (the pad
                // is rebuilt from `keys` every tick, so probes drive press/release).
                craft: () => {
                    const c = gs.crafts[0]
                    const i = c.judged.findIndex((j) => j === 0)
                    const gt = i < 0 ? null : gs.course.gates[i]
                    return {
                        x: c.x, z: c.z, heading: c.heading, speed: c.speed,
                        airborne: c.airborne, flip: c.flipAng, gate: i,
                        // #6980: the wind fields, read-only — the browser leg of
                        // the skip law watches the hull stay quiet through a hop.
                        spin: c.spin, rollSpin: c.rollSpin, grab: c.grab,
                        gx: gt ? gt.x : 0, gz: gt ? gt.z : 0,
                        tx: gt ? gt.tangent.x : 0, tz: gt ? gt.tangent.z : 0,
                        side: gt ? gt.side : 0, judged: c.judged.join(''),
                        // #12733: the levelled-thrust clock, read-only — the
                        // rocket leg watches the window bite in the browser.
                        rocket: c.rocket || 0,
                    }
                },
                // #6792 item 3: the hero's screen position in canvas px — the
                // spatial anchor for cue-legibility measurement (tidalcuecheck
                // counts foam inside a window around it instead of whole-frame,
                // where scene whitecaps drown the cue). DEV-only, read-only.
                screen: () => {
                    const c0 = gs.crafts[0]
                    _v3j.set(c0.x, c0.y + 1.2, c0.z).project(camera)
                    const cv = renderer.domElement
                    return { x: (_v3j.x * 0.5 + 0.5) * cv.width, y: (0.5 - _v3j.y * 0.5) * cv.height }
                },
                // #6168 rider-limb slice: the cosmetic windows by hand + the
                // MESH joints read back — a browser leg can prove the drawn pose
                // matches the logical state (drawn == logical, FORGE step 6).
                // Cosmetic kind: never hashed, never on the wire (same as grab).
                pose: (o = {}) => {
                    const c0 = gs.crafts[0]
                    if (o.pop != null) c0.pop = Math.max(0, Math.min(1, o.pop))
                    if (o.absorb != null) c0.absorb = Math.max(0, Math.min(1, o.absorb))
                    // #6581: the elbow chain reads tuck + grab weights, so the
                    // proof must set them by hand too. Write the RENDER-SIDE
                    // arrays, not c.grab — the sim overwrites c.grab every tick
                    // (sim.js), but airT/grabW are what pose() consumes here.
                    if (o.tuck != null) airT[0] = Math.max(0, Math.min(1.3, o.tuck))
                    if (o.grab != null) {
                        grabW[0].f = o.grab === 'flip' ? 1 : 0
                        grabW[0].h = o.grab === 'handstand' ? 1 : 0
                    }
                },
                joints: () => {
                    const m = skiMeshes[0]
                    return {
                        hip: m.lowerBody ? m.lowerBody.rotation.x : 0,
                        hipY: m.lowerBody ? m.lowerBody.position.y : 0.85,
                        legs: (m.legs || []).map((l) => ({ knee: l.knee.rotation.x, foot: l.foot.rotation.x })),
                        arms: (m.arms || []).map((a) => ({ elbow: a.elbow ? a.elbow.rotation.x : 0 })),
                    }
                },
                evidence: () => ({ rows: evidence.rows.length, text: evidence.text(net.code, mySeat()) }),
                autoDrive: (n = 60) => {
                    // DEV-only: drive Kai with the game's OWN autopilot through the
                    // live screen (used by tidaldrive to win a browser race fast).
                    // #6168: in a BAY SERIES race the hero's line is not the end —
                    // keep driving until the FIELD settles and the sheet is up.
                    // #6788: the autopilot is not a seat — it waits for the lights
                    // like a polite rider, so the hook disarms the false-start law
                    // for its steps and restores it after.
                    const series = !!seriesRef.current
                    const armed = gs.jumpArm
                    gs.jumpArm = false
                    try {
                        for (let i = 0; i < n; i++) {
                            step(gs, autoPad(gs)); drainEvents(); checkSeriesSettle()
                            // #11305 round 22: fast-forward keeps the weather
                            // honest — rAF is blocked inside a chunk, so the
                            // swaddle is charged per tick here (rain rides sim
                            // time; a capture must not photograph a dry storm)
                            pumpRain(gs, rainAt(gs, gs.crafts[mySeat()].x, gs.crafts[mySeat()].z), DT)
                            if (series ? (screenRef.current === 'over' && !!seriesRef.current) : gs.done) break
                        }
                    } finally { gs.jumpArm = armed }
                    return stateOf(gs)
                },
                // #6249 item 2: SINK — settle the CURRENT series race with the
                // hero deliberately last (weakest skill), rivals on their own
                // pads, so the field settles and the sheet pays exactly as it
                // would under real play. Used by tidaldrive to reach THE CUT.
                sink: (n = 60 * 60 * 5, skill = 0.3) => {
                    const sr = seriesRef.current
                    if (!sr) return null
                    const NO = { throttle: 0, steer: 0, brake: false, a: false, b: false }
                    const hero = gs.crafts[0]
                    const oldSkill = hero.skill
                    const startLen = sr.results.length
                    hero.skill = skill
                    // #6788: rivalPad is the autopilot's hand, not a seat's — the
                    // settle steps never pay a false-start choke they never earned.
                    const armed = gs.jumpArm
                    gs.jumpArm = false
                    try {
                        for (let i = 0; i < n; i++) {
                            step(gs, hero.finished ? NO : rivalPad(gs, hero))
                            drainEvents()
                            checkSeriesSettle()
                            if (sr.results.length > startLen) break
                        }
                    } finally {
                        hero.skill = oldSkill
                        gs.jumpArm = armed
                    }
                    return stateOf(gs)
                },
                // #6168: the season's face for the harness — pick the mode the
                // way a key would, and read the carried table back.
                setPlayMode: (m) => { pickMode(m) },
                seriesState: () => {
                    const sr = seriesRef.current
                    if (!sr) return null
                    const table = standingsTable(sr.standings, RIDE_NAMES)
                    return {
                        race: sr.race, settled: sr.results.length, done: seriesDone(sr),
                        schedule: sr.schedule.map((r) => ({ seed: r.seed, bay: r.bay })),
                        standings: table.map((r) => ({ id: r.id, name: r.name, pts: r.pts, wins: r.wins, best: Number.isFinite(r.best) ? r.best : null })),
                        out: sr.out.slice(), eliminated: !!sr.eliminated,
                    }
                },
                pickBay: (b) => { bayRef.current = b === 'storm' ? 'storm' : 'sunny'; setBay(bayRef.current); if (screenRef.current !== 'play') previewRef.current() },
                // #6861 item 5: harness drives course picking by key, same as a player's ◀▶.
                pickCourse: (key) => { const c = TT_COURSES.find((x) => x.key === key); if (c) pickCourse(c) },
                ttCourse: () => ttCourseRef.current.key,
                prognose: () => {
                    // replay the pilot forward from LIVE state to see if Kai can still win
                    const snap = JSON.parse(JSON.stringify(gs))
                    // #6788: the replay pilot is the autopilot, not a seat — the
                    // lookahead never pays a false-start choke it never earned.
                    snap.jumpArm = false
                    let t = 0
                    while (!snap.done && t < 60 * 240) { step(snap, autoPad(snap)); t++ }
                    gs = snap ? JSON.parse(JSON.stringify(gs)) : gs
                    return { reachable: snap.done, rank: snap.rank }
                },
            }
            mountDbg({
                title: 'TIDAL RUSH',
                getState: () => stateOf(gs),
                actions: [
                    { label: 'FULL BOOST', run: () => { gs.crafts[0].boost = 1 } },
                    { label: 'CLEAR GATES', run: () => { gs.crafts[0].judged = gs.crafts[0].judged.map(() => 1) } },
                    // #6168 rider-limb slice: pose the two moments by hand so the
                    // joint distributions can be eyeballed (cosmetic only).
                    { label: 'POSE: POP', run: () => window.__tidalTest.pose({ pop: 1, absorb: 0 }) },
                    { label: 'POSE: ABSORB', run: () => window.__tidalTest.pose({ pop: 0, absorb: 1 }) },
                    { label: 'PROGNOSIS', run: () => window.__tidalTest.prognose() },
                ],
            })
            exposeGame({
                id: 'tidal-rush',
                buttons: ['up', 'down', 'left', 'right', 'a', 'b', 'x', 'y'],
                reset: (seed) => {
                    humanSeed = seed >>> 0
                    gs = makeGame(humanSeed, bayRef.current)
                    buoys.forEach((b, i) => b.position.set(gs.course.gates[i].x, 0, gs.course.gates[i].z))
                    wakes.forEach((w) => { w.pts.length = 0 }); grabW.forEach((g) => { g.f = 0; g.h = 0 }); prevGrab = 'none'
                    // #10005: the harness reset clears the pools too — a driven
                    // leg must open on clean water like a natural race does.
                    sprayClear(spray)
                    rainClear(rain)
                    curtains.forEach(curtainClear)
                    airT = gs.crafts.map(() => 0)
                    popPrev = gs.crafts.map(() => 0)
                    absorbPrev = gs.crafts.map(() => 0)
                    // #6168 rung 27: harness reset zeroes the hop census too
                    airTicks = gs.crafts.map(() => 0)
                    // #11917 gap 4: harness reset coils the tails as well
                    tails.forEach((t) => { t.ready = false; t.mesh.visible = false })
                    // #6972 item 1: harness reset clears the skip memory too
                    hopSeen = gs.crafts.map(() => false)
                    // #6168 rung 28: harness reset clears the knots too
                    settleKnot = gs.crafts.map(() => 0)
                    seatAirLit = false
                    hopViz.chipLit = 0; hopViz.chipSuppressed = 0; hopViz.hopLandings = 0; hopViz.sendLandings = 0; hopViz.taxTells = 0
            hopViz.slamCount = 0; hopViz.slamLo = Infinity; hopViz.slamHi = -Infinity; hopViz.slamLoA = -1; hopViz.slamHiA = -1
                    // #6168 rung 30: harness reset clears the series too
                    hopViz.slamSeries.length = 0; hopViz.slamSeriesCapped = false
                    // #6168 rung 31: harness reset clears the jolt receipt too
                    hopViz.joltCount = 0; hopViz.joltSeries.length = 0; hopViz.joltSeriesCapped = false
                    // #6168 rung 33: harness reset clears the exit-Q receipt too
                    hopViz.exitQCount = 0; hopViz.exitQSeries.length = 0; hopViz.exitQSeriesCapped = false
                    // #6168 rung 34: harness reset clears the knot receipt too
                    hopViz.knotCount = 0; hopViz.knotSeries.length = 0; hopViz.knotSeriesCapped = false
                    camInit = false
                    camInit2 = false
                    prevGo = false
                    // #6168: reset is a RACE-mode restart — a stale season must
                    // never meet the next race's settle check.
                    seriesRef.current = null
                    setSeriesView(null)
                    heroFinishTRef.current = 0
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
                    if (screenRef.current !== 'play') step(gs, autoPad(gs))
                    else step(gs, sp)
                    drainEvents()
                    checkSeriesSettle()
                    return stateOf(gs)
                },
                state: () => stateOf(gs),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = JSON.parse(JSON.stringify(s)); camInit = false; return stateOf(gs) },
            })
        }
        exposeFeedbackState(() => ({ seed: gs.seed, tick: gs.tick, score: gs.score, done: gs.done, rank: gs.rank, podium: net.podium }))

        let rafStarted = false
        if (!rafStarted) { rafStarted = true; raf = requestAnimationFrame(loop) }

        return () => {
            cancelAnimationFrame(raf)
            if (net.room) { try { net.room.reset() } catch { /* gone */ } }
            window.removeEventListener('resize', resize)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            previewRef.current = null
            startRaceRef.current = null
            seasonRef.current = null
            hullInkRef.current = null
            if (import.meta.env.DEV) {
                delete window.__tidalTest
                unmountDbg()
                unexposeGame()
            }
            clearPadVerbs() // #11684: the air word dies with the race, the face falls back to the registry HOP
            audioController.stopMusic() // #8016: leave no bed playing after a route change
            audioController.stopLoopVoice()
            unexposeFeedbackState()
            renderer.dispose()
            refl.dispose()
            sea.mesh.geometry.dispose()
            sea.mat.dispose()
            spray.geo.dispose()
            spray.mat.dispose()
            wakes.forEach((w) => { w.geo.dispose(); w.mat.dispose(); w.glowGeo.dispose(); w.glowMat.dispose() })
            rings.geo.dispose()
            rings.rings.forEach((r) => r.mesh.material.dispose())
            rain.geo.dispose()
            if (rain.mat.map) rain.mat.map.dispose() // #5558 streak sprite
            rain.mat.dispose()
            canvas.remove()
        }
    }, [setMode, setPause, pickMode, pickCourse, pickRide, pickTier])

    const play = screen === 'play'
    const entry = GAMES.find((g) => g.label === 'TIDAL RUSH')
    // #8775 item 4 — the two chrome collisions on phones. (a) The pad's type
    // chip docks in the top band exactly when the bar is tall enough to lift
    // it over the playfield centre (#7019's law) — in landscape that is the
    // bay label's own row, so the centre band yields one chip-height down
    // while the chip is docked (the same store App.jsx's footer reads, #7040).
    // (b) The bottom stack (misjudge toast / sprint bar / legend) sat at
    // bottom-24 — inside the pad's ~180px band in BOTH orientations. Like
    // Minesweeper's #1353 padBand it now rides 8px above the bar's top edge
    // while the pad is mounted, and falls back to the class offset when it is
    // not.
    const chipDocked = useSyncExternalStore(subscribeChipDocked, getChipDocked)
    const [padLift, setPadLift] = useState(0)
    useEffect(() => {
        if (!play) { setPadLift(0); return }
        const measure = () => {
            // #12754 scout round 33: the lift IS the bug on a short viewport.
            // The pad's top edge sits at hull height (y202 at 844x390, y132 at
            // 568x320 — measured), so lifting the stack to the bar top lands
            // the sprint bar ON the rider it describes (844) or on the
            // gate/pop/count band (568). Short viewports keep the stack's
            // class seat (bottom-28, w-36 — open water between hull and pad
            // at 844, the stick/BRAKE/actzone gap at 568) instead: no lift,
            // no inline override. Tall viewports lift exactly as before.
            if (innerHeight <= 500) { setPadLift((prev) => (prev === 0 ? prev : 0)); return }
            // From the bar's TOP edge, not its height: the bar rides 8px off
            // the viewport bottom, so height+8 (Minesweeper's flush-bottom case)
            // would land the stack exactly ON the bar top. top-based gives a
            // true 8px gap in every orientation and after any bar-height change.
            const padEl = document.querySelector('[data-vc="1"]')
            const r = padEl && padEl.getBoundingClientRect()
            // #8898 scout round 2: the pad's type chip ("PAD · STICK ▸", the
            // VirtualControls cycle button) bottom-docks in the SAME band the
            // stack rides — #8775 item 4b lifted the stack to the bar top and
            // left the chip's own ~22px inside the gap, so on a portrait phone
            // the legend line rendered under the chip and the AIR/SPRINT hints
            // garbled mid-race. The stack now lifts over whichever chrome edge
            // is HIGHER: the bar top, or the chip's top while the chip is
            // bottom-docked (a top-docked chip lives in the top band, #8775's
            // own case, and never collides down here).
            const chipEl = chipDocked ? null : document.querySelector('[data-vc="typecycle"]')
            const cr = chipEl && chipEl.getBoundingClientRect()
            const topEdge = Math.min(r ? r.top : Infinity, cr ? cr.top : Infinity)
            const h = Number.isFinite(topEdge) ? Math.max(0, Math.round(innerHeight - topEdge) + 8) : 0
            setPadLift((prev) => (prev === h ? prev : h))
        }
        measure()
        const padEl = document.querySelector('[data-vc="1"]')
        const ro = padEl && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
        ro?.observe(padEl)
        const chipEl = document.querySelector('[data-vc="typecycle"]')
        const cro = chipEl && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
        cro?.observe(chipEl)
        window.addEventListener('resize', measure)
        return () => { ro?.disconnect(); cro?.disconnect(); window.removeEventListener('resize', measure) }
    }, [play, paused, chipDocked])

    return (
        <div
            className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none"
            style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}
            onPointerDown={() => {
                // tap-to-start on phones (the pad only lives on the play screen)
                if (pausedRef.current) return
                if (screenRef.current === 'attract' || screenRef.current === 'over') { if (startRaceRef.current) startRaceRef.current() }
            }}
        >
            <div ref={stageRef} className="absolute inset-0" />

            <div className={`absolute inset-0 pointer-events-none font-mono transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* #3276 invert dim — the world goes quiet while Kai is upside down */}
                <div ref={setHud('invert')} className="absolute inset-0 bg-indigo-950" style={{ opacity: 0, transition: 'opacity 80ms' }} />
                {/* #9279 couch two-player — the split's seam: a hairline between
                    the eyes, render-only, riding the play HUD's fade. */}
                {couchUI && !netUi && (
                    <div className="absolute top-0 bottom-0 pointer-events-none" style={{ left: '50%', width: 2, background: 'rgba(0,0,0,0.55)' }} />
                )}
                {/* #10985 scout r19: the way-home marker — off the designed line
                    the bay went silent about the way back: no gate in frame for
                    seconds, and the hint chip names the gate's colour and course
                    side, never its direction from the hull. A chevron at the
                    frame's edge points at the next gate through the water and
                    carries the distance; it sleeps whenever the buoy itself is
                    on screen and near. Render-only: the sim never sees a
                    chevron (#10755's law), and the play HUD's fade carries it. */}
                <div ref={setHud('guide')} data-hud="guide" className="absolute pointer-events-none" style={{ opacity: 0, left: 0, top: 0, transform: 'translate(-50%, -50%)', transition: 'opacity 200ms', willChange: 'left, top' }}>
                    <svg ref={setHud('guideArrow')} width="30" height="30" viewBox="0 0 30 30" style={{ display: 'block' }}>
                        <path d="M15 3 L27 25 L15 19 L3 25 Z" fill="currentColor" stroke="rgba(0,0,0,0.85)" strokeWidth="1.5" strokeLinejoin="round" />
                    </svg>
                    <div ref={setHud('guideD')} className="text-[10px] font-bold tracking-widest text-center" style={{ marginTop: -2, textShadow: '1px 1px 0 #000, 0 0 6px rgba(0,0,0,0.8)' }} />
                </div>
                {/* #11634 scout r25: THE PACK MARKER — WR64's pack racing is
                    pack racing because you can SEE the pack: rival hulls and
                    their wakes sit in frame for the whole race. Ours splits
                    within six seconds (measured: rivals 18 m on screen at the
                    drop, 54 m off-axis by t+6, 40–110 m ahead for the rest of
                    the lap) and the hull beyond ~45 m is a speck in the foam,
                    so the tow law (#11452) pulls on a wake the player never
                    sees and a rival closing from behind has no cue at all.
                    These two edge chevrons are the guide marker's own law
                    applied to the field: project each rival hull, sleep while
                    it is on screen and near (the hull + its spray are the
                    guide), wake at the frame's edge in the rival's own colour
                    with the distance in metres when it is off-axis or beyond
                    reading distance — behind reads honestly like #6790's
                    gate marker. Render-only: the sim, the laws and the hash
                    never see a pack marker (#10755's law). */}
                {[0, 1].map((s) => (
                    <div key={s} ref={setHud(`pack${s}`)} data-hud={`pack${s}`} className="absolute pointer-events-none" style={{ opacity: 0, left: 0, top: 0, transform: 'translate(-50%, -50%)', transition: 'opacity 200ms', willChange: 'left, top' }}>
                        <svg width="22" height="22" viewBox="0 0 30 30" style={{ display: 'block', margin: '0 auto' }}>
                            <path d="M15 3 L27 25 L15 19 L3 25 Z" fill="currentColor" stroke="rgba(0,0,0,0.85)" strokeWidth="2" strokeLinejoin="round" />
                        </svg>
                        <div ref={setHud(`pack${s}d`)} className="text-[9px] font-bold tracking-widest text-center" style={{ marginTop: -2, textShadow: '1px 1px 0 #000, 0 0 6px rgba(0,0,0,0.8)' }} />
                    </div>
                ))}
                {/* #3389: HUD rides the shared chrome down with the safe-area insets —
                    every pill positions with calc(x + var(--sat/sal/sar)); raw offsets let
                    ARCADE/FEEDBACK/PAUSE sit on the score column on notched phones. And at
                    inset 0 the column clears the FEEDBACK pill (bottom 2.75rem+29px) by
                    the #3365 8px law, not 3px. */}
                <div className="absolute bg-black/45 border border-cyan-300/30 rounded px-3 py-1.5 text-cyan-50" style={{ top: 'calc(5.25rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px))' }}>
                    <div className="text-[9px] tracking-widest opacity-70">SCORE</div>
                    <div ref={setHud('score')} className="text-xl font-black text-yellow-200 leading-6">0</div>
                    <div ref={setHud('lap')} className="text-[11px] tracking-widest">LAP 1/3</div>
                    <div ref={setHud('series')} className="text-[11px] tracking-widest text-yellow-200" />
                </div>
                {/* #3395: the centre band rides the insets like every other pill —
                    at a notch the chrome cluster descends 59px; a raw top-2 left the
                    bay/gate sitting in the notch hardware zone itself. #8775: while
                    the type chip is docked up here (#7019 — the tall landscape bar),
                    the band drops one chip-height (0.5 → 2.75rem; the chip's bottom
                    edge lands ≈ 12+24px down, so the 8px law holds) and the bay
                    label never sits under it. */}
                <div ref={setHud('mid')} data-hud="mid" className="absolute flex flex-col items-center text-center" style={{ top: `calc(${chipDocked ? 2.75 : 0.5}rem + var(--sat, 0px))`, left: 'var(--sal, 0px)', right: 'var(--sar, 0px)' }}>
                    {/* #10249 scout r9: the bay masthead was bare pale text on
                        the sky — and the storm's lightning (sim.js: a strike
                        every 5–14 s, flash decaying in ~0.3 s) paints the whole
                        bay white for that beat (#3348's drama, sanctioned).
                        For the length of a strike the masthead — the race's own
                        title line — vanished into the flash while the scrimmed
                        chips (rule, score, speed) kept reading. The pop line
                        already carries the hard-shadow idiom (#6861's family);
                        the masthead wears it too: a 1 px black offset plus a
                        soft dark glow, so the line reads on the dark storm sky
                        AND on a flash-lit white one. Render-only — the sim
                        never sees a textShadow. */}
                    <div ref={setHud('bay')} className="text-[10px] tracking-[0.35em] mb-1" style={{ color: '#bfe9ff', textShadow: '1px 1px 0 rgba(0,0,0,0.9), 0 0 8px rgba(0,0,0,0.75)' }}>SUNNY BAY</div>
                    {/* #6301 item 3: the sea-state meter — the swell the hull
                        actually feels (front-mixed dominant amp, the same law
                        stateOf publishes), sunny as the baseline. Calm reads a
                        faint stub; a squall fills and brightens it, so the
                        first storm lap reads as a rising sea, not an ambush. */}
                    <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-[8px] tracking-[0.3em] text-cyan-200/55">SEA</span>
                        <div className="w-24 h-[3px] rounded-full bg-black/45 border border-cyan-300/25 overflow-hidden">
                            <div ref={setHud('sea')} className="h-full rounded-full" style={{ width: '10%', opacity: 0.4, background: 'linear-gradient(90deg,#2fb6d9,#bfeeff)' }} />
                        </div>
                    </div>
                    <div ref={setHud('gate')} className="bg-black/45 border border-cyan-300/30 rounded px-3 py-1 text-sm font-bold tracking-widest">
                        <span ref={setHud('gateNext')} /><span ref={setHud('gateThen')} style={{ opacity: 0.6, fontWeight: 600 }} />
                    </div>
                    <div ref={setHud('pop')} data-hud="pop" className="mt-2 text-xl font-black text-cyan-200 transition-opacity duration-300 max-w-[50vw] break-words" style={{ opacity: 0, textShadow: '0 0 14px #08f, 2px 2px 0 #000' }} />
                    <div ref={setHud('air')} className="mt-1 text-xs tracking-[0.35em] text-yellow-200 transition-opacity duration-150" style={{ opacity: 0 }}>A I R</div>
                    {/* #6785: the airborne verb cue — lights with the chip, never lies about real air.
                        #10755: on a SHORT viewport the flow seat (under the AIR chip, y169-206 at
                        390px) shares the middle strip with the padLift-lifted stack (y151-194) and
                        spills onto the pad's top edge — measured at 844x390 and 568x320. Short
                        viewports seat the box in the sky corner instead: out of flow (absolute at
                        the band's top edge, under the docked type chip), left-aligned with the
                        score column, compacted to fit between the chip row (bottom ~33) and the
                        score column (top 84) with the 8px law on both sides. The AIR chip stays in
                        flow — it never touches the boost bar (y149-165 vs 182-194). The sprint
                        bar's lifted position is untouched (#10755's law); tall viewports keep the
                        flow byte-for-byte (the media query never fires). Render-only: the sim, the
                        laws and the hash never see a className. */}
                    <div ref={setHud('airHint')} className="mt-1 font-mono text-[10px] tracking-[0.15em] text-amber-200 border border-amber-300/40 bg-black/70 rounded px-3 py-1 leading-snug max-w-[88vw] transition-opacity duration-150 [@media(max-height:500px)]:absolute [@media(max-height:500px)]:top-0 [@media(max-height:500px)]:left-3 [@media(max-height:500px)]:mt-0 [@media(max-height:500px)]:text-[9px] [@media(max-height:500px)]:leading-tight [@media(max-height:500px)]:py-0.5" style={{ opacity: 0 }}>
                        <div>BRAKE = BACK FLIP</div>
                        <div>BRAKE + GAS = HANDSTAND</div>
                    </div>
                    {/* #10755: with the hint seated out of flow on short viewports, the coach line
                        would slide up into the stack band (y173-198 vs the stack's 151-194); mt-12
                        keeps it at its former pad-edge seat (~y213) — where it has always ridden. */}
                    <div ref={setHud('coach')} className="mt-2 text-[11px] font-mono tracking-widest text-amber-200 border border-amber-300/40 bg-black/70 rounded px-3 py-1 transition-opacity duration-300 [@media(max-height:500px)]:mt-12" style={{ opacity: 0 }} />
                </div>
                {/* #8978 scout round: on a SHORT viewport (landscape phone,
                    390 px tall) the column — dots row over a text-8xl GO —
                    started at top-[24%] and painted the gate-rule chip and
                    the boost-bar/legend stack: measured rects put the chip
                    at 79–109 px, the boost bar at 146 and the legend at
                    162–194, leaving ONE free band (109–146) and the lit
                    dots sat on the chip's words through it. Short viewports
                    now lay the stack out as one horizontal row (dots beside
                    a text-3xl GO, 30 px tall) at top-[29%] = 113–143 px:
                    4 px clear of the chip, 3 px of the boost bar. Render-
                    only: the sim, the laws and the hash never see a
                    className. Tall viewports keep the column untouched. */}
                <div ref={setHud('count')} data-hud="count" className="absolute top-[24%] left-1/2 -translate-x-1/2 flex flex-col items-center gap-3 transition-opacity duration-150 [@media(max-height:500px)]:top-[29%] [@media(max-height:500px)]:flex-row" style={{ opacity: 0 }}>
                    <div className="flex gap-3">
                        <span ref={setHud('countDot0')} data-hud="countDot0" style={{ width: 22, height: 22, borderRadius: '50%', border: '2px solid #ff8d80', background: 'transparent', transition: 'background 120ms, box-shadow 120ms' }} />
                        <span ref={setHud('countDot1')} data-hud="countDot1" style={{ width: 22, height: 22, borderRadius: '50%', border: '2px solid #ff8d80', background: 'transparent', transition: 'background 120ms, box-shadow 120ms' }} />
                        <span ref={setHud('countDot2')} data-hud="countDot2" style={{ width: 22, height: 22, borderRadius: '50%', border: '2px solid #ff8d80', background: 'transparent', transition: 'background 120ms, box-shadow 120ms' }} />
                    </div>
                    <div ref={setHud('countText')} data-hud="countText" className="text-8xl font-black italic text-yellow-300 [@media(max-height:500px)]:text-3xl" style={{ textShadow: '0 0 26px rgba(0,0,0,0.9), 4px 4px 0 #0a6' }} />
                </div>
                <div className="absolute text-right text-cyan-50" ref={setHud('col1')} data-hud="col1" style={{ top: 'calc(5.25rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <div className="bg-black/45 border border-cyan-300/30 rounded px-3 py-1.5">
                        <div className="text-[9px] tracking-widest opacity-70">SPEED</div>
                        <div ref={setHud('speed')} className="text-2xl font-black leading-6">0<span className="text-[10px]"> km/h</span></div>
                    </div>
                    <div ref={setHud('rank')} className="mt-1 bg-black/45 border border-cyan-300/30 rounded px-3 py-1 text-sm">P1/3</div>
                    {/* #6861 item 2: TT split chip — one gate at a time, written
                        only in time-trial mode (the series-chip idiom: silent
                        outside TT), delta vs the book, own fade. */}
                    <div ref={setHud('split')} data-hud="split" className="mt-1 bg-black/45 border border-cyan-300/30 rounded px-3 py-1 text-sm font-mono transition-opacity duration-300" style={{ opacity: 0 }} />
                    <div ref={setHud('clock')} className="mt-1 bg-black/45 border border-cyan-300/30 rounded px-3 py-1 text-sm">0:00.0</div>
                </div>
                {/* #9279 couch two-player — the P2 readout: MAKO's speed, lap
                    and rank in the same chip idiom as P1's column, bottom-right
                    (the seam keeps it inside the right eye). Written by the draw
                    loop only while the split lives; opacity carries the fade. */}
                {couchUI && !netUi && (
                    <div ref={setHud('p2wrap')} className="absolute text-right text-cyan-50" style={{ bottom: 'calc(1.25rem + var(--sar, 0px))', right: 'calc(0.75rem + var(--sar, 0px))', opacity: 0, transition: 'opacity 200ms' }}>
                        <div className="bg-black/45 border border-cyan-300/30 rounded px-3 py-1.5">
                            <div className="text-[9px] tracking-widest opacity-70">P2 · MAKO</div>
                            <div ref={setHud('p2speed')} className="text-xl font-black text-yellow-200 leading-6">0<span className="text-[10px]"> km/h</span></div>
                            <div ref={setHud('p2lap')} className="text-[11px] tracking-widest">LAP 1/3</div>
                            <div ref={setHud('p2rank')} className="text-[11px] tracking-widest">P1/3</div>
                            {/* #10615: P2's sprint meter — MAKO's own ink
                                (0xff5a3c), the same bar idiom as P1's stack,
                                so the right eye reads its boost instead of
                                riding blind behind the seam. */}
                            <div data-hud="p2boostwrap" className="mt-1.5 h-2 rounded bg-black/50 border border-cyan-300/30 overflow-hidden">
                                <div ref={setHud('p2boost')} data-hud="p2boost" className="h-full bg-gradient-to-r from-amber-400 to-[#ff5a3c]" style={{ width: '0%' }} />
                            </div>
                        </div>
                    </div>
                )}
                {/* #12858 scout round 34 — the start lights in the RIGHT eye. The
                    countdown column was P1's alone (#9279 put it at 25% in the
                    split), so P2 rode the reds and the GO stamp blind while the
                    rocket start (#12733) is a timed press AT the light. WR64
                    shows the signal to both riders; this is the same column at
                    75% (the right eye's centre), painted from the same lightPhase
                    in the same frame as P1's. Render-only. */}
                {couchUI && !netUi && (
                    <div ref={setHud('p2count')} data-hud="p2count" className="absolute top-[24%] left-3/4 -translate-x-1/2 flex flex-col items-center gap-3 transition-opacity duration-150 [@media(max-height:500px)]:top-[29%] [@media(max-height:500px)]:flex-row" style={{ opacity: 0 }}>
                        <div className="flex gap-3">
                            <span ref={setHud('p2countDot0')} data-hud="p2countDot0" style={{ width: 22, height: 22, borderRadius: '50%', border: '2px solid #ff8d80', background: 'transparent', transition: 'background 120ms, box-shadow 120ms' }} />
                            <span ref={setHud('p2countDot1')} data-hud="p2countDot1" style={{ width: 22, height: 22, borderRadius: '50%', border: '2px solid #ff8d80', background: 'transparent', transition: 'background 120ms, box-shadow 120ms' }} />
                            <span ref={setHud('p2countDot2')} data-hud="p2countDot2" style={{ width: 22, height: 22, borderRadius: '50%', border: '2px solid #ff8d80', background: 'transparent', transition: 'background 120ms, box-shadow 120ms' }} />
                        </div>
                        <div ref={setHud('p2countText')} data-hud="p2countText" className="text-8xl font-black italic text-yellow-300 [@media(max-height:500px)]:text-3xl" style={{ textShadow: '0 0 26px rgba(0,0,0,0.9), 4px 4px 0 #0a6' }} />
                    </div>
                )}
                {/* #4129 item 3: bottom band, rebuilt as a stack of clearly-
                    separated rows — the misjudge toast is its OWN alarm row
                    above the sprint bar (cf #4010's alarm-row pattern), never
                    a line that wraps onto the legend; the legend is two
                    deliberate lines; the shared JALFERN.COM footer is opted
                    out of (registry `footer: 'none'`) so the chrome no longer
                    stacks a fifth line under it.
                    #12754 scout round 33: on a SHORT viewport the padLift seat
                    (#8775 item 4b) lifted this stack onto the rider — measured
                    at 844x390 the bar (y182-194) crossed the hull (y202), and
                    at 568x320 the lifted stack (y112-124) landed on the
                    gate/pop/count band (y76-145). The stack now keeps a class
                    seat instead of the lift there: bottom-28 + w-36 puts the
                    bar in open water at 844 (y266-278 x350-494 — 44px under
                    the hull, 14px over the pad's top edge, clear of BRAKE at
                    x550) and in the stick/BRAKE/actzone gap at 568 (y196-208
                    x212-356 — 10px under the hull, 20px over BRAKE, 14px left
                    of the A/B zone). The padLift effect declines to lift at
                    <=500px so no inline style overrides the seat. Tall
                    viewports never fire the media query — byte-for-byte
                    untouched. Render-only: the sim, the laws and the hash
                    never see a className. */}
                <div ref={setHud('stack')} className="absolute bottom-24 left-1/2 -translate-x-1/2 w-64 [@media(max-height:500px)]:bottom-28 [@media(max-height:500px)]:w-36" style={padLift ? { bottom: `${padLift}px` } : undefined}>
                    <div ref={setHud('pen')} className="mx-auto w-fit mb-1.5 px-3 py-1 border border-red-400/60 bg-black/70 rounded text-[10px] font-black tracking-widest text-red-300 transition-opacity duration-200" style={{ opacity: 0 }}>WRONG SIDE — CHOKED</div>
                    <div ref={setHud('boostwrap')} data-hud="boostwrap" className="h-3 rounded bg-black/50 border border-cyan-300/30 overflow-hidden">
                        <div ref={setHud('boost')} className="h-full bg-gradient-to-r from-cyan-300 to-sky-500" style={{ width: '0%' }} />
                    </div>
                    {/* #8564: the legend wore bare cyan ink — fine over the
                        sunny bay's blue, washed out to nothing over STORM
                        BAY's white foam. It now rides the same plate as the
                        boost bar above it (bg-black/50, the chip idiom), so
                        the control hints read in both bays.
                        #9141: on a short viewport (landscape phone, 390 px
                        tall) the pad bar plus padLift eat the lower half of
                        the frame and this plate lands ON the hero hull and
                        the waterline right ahead of it — exactly the seconds
                        a player is reading the gate line. The registry
                        controls list rides the PAUSE card on every device,
                        so short viewports yield the teachware to the
                        playfield; tall viewports keep the band untouched.
                        #9868 scout: tall viewports now yield it too, on a
                        clock — the frame loop fades the plate ~5 s into every
                        race (hud.legend opacity on gs.tick), so the teach
                        rides each start once and the race never carries it.
                        Render-only — the sim never sees a className. */}
                    <div ref={setHud('legend')} style={{ transition: 'opacity 700ms' }} className="mx-auto w-fit text-center text-[8px] tracking-normal text-cyan-200/80 mt-1 leading-snug bg-black/50 border border-cyan-300/30 rounded px-2 py-1 [@media(max-height:500px)]:hidden">
                        <div>SPRINT — HOLD BOOST</div>
                        <div>AIR — BRAKE FLIP · BRAKE+GAS HANDSTAND</div>
                    </div>
                </div>
            </div>

            {screen === 'attract' && (
                /* #4129 item 4: the text stack rides the SKY region (the camera
                   looks past the demo hull), so no copy sits on the hull. The
                   blanket bg-black/45 becomes a veil: dark at the top for
                   legibility, clear at the bottom so the bay and the hull
                   read. `justify-start` + pt-[4vh] anchors the stack to the
                   sky, not to mid-frame. */
                <div className="absolute inset-0 flex flex-col items-center justify-start text-center px-6 pt-[4vh] pb-4 pointer-events-none bg-gradient-to-b from-black/70 via-black/15 to-transparent">
                    <h1 className="text-6xl font-black italic mb-2 text-white" style={{ textShadow: '4px 0 0 #0a7fb8, -4px 0 0 #ff5a3c, 0 12px 30px #000' }}>TIDAL RUSH</h1>
                    <div className="flex items-center gap-4 mb-2">
                        {mode === 'time' || mode === 'stunt'
                            /* #6861 item 5: in TIME TRIALS the chips pick the
                               COURSE, not the bay — three fixed waters, each
                               button wearing its bay's ink. #10438: STUNT
                               rides the same ring (the fixed water IS the
                               course identity in both modes). */
                            ? TT_COURSES.map((c) => (
                                <button key={c.key} type="button" onClick={() => pickCourse(c)} onPointerDown={(e) => e.stopPropagation()} className={`pointer-events-auto px-3 py-1 border rounded text-[11px] tracking-[0.3em] font-bold ${ttCourse.key === c.key ? (c.bay === 'storm' ? 'border-slate-100 text-slate-100 bg-slate-400/20' : 'border-yellow-300 text-yellow-200 bg-yellow-300/10') : 'border-cyan-300/25 text-cyan-200/45'}`}>{c.name}</button>
                            ))
                            : <>
                                <button type="button" onClick={() => pickBay('sunny')} onPointerDown={(e) => e.stopPropagation()} className={`pointer-events-auto px-3 py-1 border rounded text-[11px] tracking-[0.3em] font-bold ${bay === 'sunny' ? 'border-yellow-300 text-yellow-200 bg-yellow-300/10' : 'border-cyan-300/25 text-cyan-200/45'}`}>SUNNY BAY</button>
                                <button type="button" onClick={() => pickBay('storm')} onPointerDown={(e) => e.stopPropagation()} className={`pointer-events-auto px-3 py-1 border rounded text-[11px] tracking-[0.3em] font-bold ${bay === 'storm' ? 'border-slate-100 text-slate-100 bg-slate-400/20' : 'border-cyan-300/25 text-cyan-200/45'}`}>STORM BAY</button>
                            </>}
                    </div>
                    {/* #6168/#6846: the picker — RACE, the BAY SERIES, or the
                        TIME TRIAL clock attack. #6861 item 5: in TIME TRIALS the
                        bay chips above become the three COURSE buttons.
                        #9848 bullet 4: on a phone the row was a crush — four
                        chips of tracking-wide text in 342 px wrapped ragged.
                        It is now a tidy two-column grid (the odd trailing chip
                        spans the full width, so 3 chips read 2+1-wide and 4
                        read 2×2); at sm the one-row flex is untouched. */}
                    <div className="grid grid-cols-2 gap-2 mb-2 w-full sm:flex sm:w-auto sm:items-center">
                        <button type="button" onClick={() => pickMode('race')} onPointerDown={(e) => e.stopPropagation()} className={`pointer-events-auto px-3 py-1 border rounded text-[11px] tracking-[0.3em] font-bold ${mode === 'race' ? 'border-yellow-300 text-yellow-200 bg-yellow-300/10' : 'border-cyan-300/25 text-cyan-200/45'}`}>RACE</button>
                        <button type="button" onClick={() => pickMode('series')} onPointerDown={(e) => e.stopPropagation()} className={`pointer-events-auto px-3 py-1 border rounded text-[11px] tracking-[0.3em] font-bold ${mode === 'series' ? 'border-yellow-300 text-yellow-200 bg-yellow-300/10' : 'border-cyan-300/25 text-cyan-200/45'}`}>{`BAY SERIES · ${GP_RACES} RACES`}</button>
                        <button type="button" onClick={() => pickMode('time')} onPointerDown={(e) => e.stopPropagation()} className={`pointer-events-auto px-3 py-1 border rounded text-[11px] tracking-[0.3em] font-bold ${mode === 'race' && !netUi || mode === 'stunt' ? '' : ' col-span-2'} ${mode === 'time' ? 'border-yellow-300 text-yellow-200 bg-yellow-300/10' : 'border-cyan-300/25 text-cyan-200/45'}`}>TIME TRIAL</button>
                        {/* #10438: the fourth chip — WR64's stunt mode, the one
                            the FAQ calls "probably the most popular feature".
                            Four chips read 2×2 on the phone grid, so neither
                            TIME TRIAL nor STUNT spans. */}
                        <button type="button" onClick={() => pickMode('stunt')} onPointerDown={(e) => e.stopPropagation()} className={`pointer-events-auto px-3 py-1 border rounded text-[11px] tracking-[0.3em] font-bold ${mode === 'stunt' ? 'border-yellow-300 text-yellow-200 bg-yellow-300/10' : 'border-cyan-300/25 text-cyan-200/45'}`}>STUNT</button>
                        {/* #9279 couch two-player — the seat button. RACE mode,
                            offline only; C on the keyboard flips the same seat.
                            #13478 scout r39: unmounted on a coarse pointer —
                            the seat needs the second keyboard this device has
                            not (the verb line below says so in plain words). */}
                        {mode === 'race' && !netUi && !IS_COARSE && (
                            <button type="button" onClick={() => toggleCouch()} onPointerDown={(e) => e.stopPropagation()} className={`pointer-events-auto px-3 py-1 border rounded text-[11px] tracking-[0.3em] font-bold ${couchUI ? 'border-yellow-300 text-yellow-200 bg-yellow-300/10' : 'border-cyan-300/25 text-cyan-200/45'}`}>{couchUI ? '2P · ON' : '2P · OFF'}</button>
                        )}
                    </div>
                    {/* #11108 scout r20 — WR64's championship ran in classes:
                        Normal, Hard, Expert, each its own field, and the pace
                        climbed with the rung. The FIELD row is the series
                        mode's seat picker: tap a chip or press T; the season's
                        four races are built at the picked tier. */}
                    {mode === 'series' && !netUi && (
                        <div className="flex items-center gap-2 mb-2" data-tier-picker>
                            <span className="text-[9px] tracking-[0.3em] text-cyan-200/45 font-bold">FIELD</span>
                            {SERIES_TIERS.map((t, i) => (
                                <button key={t.key} type="button" onClick={() => pickTier(i)} onPointerDown={(e) => e.stopPropagation()} data-tier-chip={t.key}
                                    className={`pointer-events-auto px-3 py-1 border rounded text-[11px] tracking-[0.3em] font-bold ${tier === i ? 'border-yellow-300 text-yellow-200 bg-yellow-300/10' : 'border-cyan-300/25 text-cyan-200/45'}`}>{t.label}</button>
                            ))}
                        </div>
                    )}
                    {/* #10115 — the WR64 menu moment: the picker seats the
                        player on a rider. Cosmetic — the riders fly the same
                        hull; the picked ink wears seat 0 on the water and the
                        booked field takes the swapped names. The couch 2P seat
                        owns MAKO, so its chip bows out while 2P is seated;
                        R on the keyboard cycles the same row. */}
                    {mode === 'race' && !netUi && (
                        <div className="flex items-center gap-2 mb-2" data-ride-picker>
                            <span className="text-[9px] tracking-[0.3em] text-cyan-200/45 font-bold">RIDER</span>
                            {RIDE_NAMES.map((n, i) => ((couchUI && i === 1) ? null : (
                                <button key={n} type="button" onClick={() => pickRide(i)} onPointerDown={(e) => e.stopPropagation()} data-ride-chip={n}
                                    className={`pointer-events-auto px-3 py-1 border rounded text-[11px] tracking-[0.3em] font-bold ${ride === i ? '' : 'border-cyan-300/25 text-cyan-200/45'}`}
                                    style={ride === i ? { borderColor: RIDE_INK[i], color: RIDE_INK[i], backgroundColor: `${RIDE_INK[i]}1a` } : undefined}>{n}</button>
                            )))}
                        </div>
                    )}
                    {/* #10272 scout r10: the picker taught ◀ ▶ and ▲ ▼ but never
                        its own seat verbs — R cycles the rider, C seats the couch
                        2P — anywhere in-app: the taglines, the start legend and
                        the pause card's controls list all omitted them, and the
                        couch line only speaks AFTER the seat is taken. The rows
                        are on screen, so the verbs ride beside them while they
                        matter (same ink as the couch line, one short line so
                        portrait never orphans a word). */}
                    {mode === 'race' && !netUi && (
                        /* #13478 scout r39: the verb line taught R and C on a
                           device with no keyboard and no couch chip to seat —
                           on a coarse pointer it names the law instead. */
                        <p className="text-[9px] tracking-[0.2em] text-cyan-200/85 [text-shadow:0_1px_5px_rgba(0,0,0,0.9)] mb-2" data-picker-verbs>{IS_COARSE ? 'TAP CHIPS TO PICK · 2P SEATS ON A DESKTOP KEYBOARD' : 'R CYCLES RIDER · C SEATS 2P'}</p>
                    )}
                    {mode === 'race' && !netUi && couchUI && (
                        <div className="text-[9px] tracking-[0.2em] text-cyan-200/85 [text-shadow:0_1px_5px_rgba(0,0,0,0.9)] mb-2">P2 RIDES MAKO — I GAS · K BRAKE · J/L STEER · U TRICK · O SPRINT</div>
                    )}
                    {/* #6861 items 3+8: the RECORD BOOK surface — WR64 kept the
                        trials' times in the cart's data; this cabinet shows the
                        book on the picker itself (every course side by side,
                        read fresh off the machine every render) and lets a
                        stuck best be erased. Two taps: arm in red, then confirm. */}
                    {(mode === 'time' || mode === 'stunt') && (() => {
                        /* #6861 item 5: the book shows all three courses, read
                           fresh off the machine every render. #10438: STUNT
                           shows the POINTS book in the same idiom — points,
                           no streaks, and no reset button this round (the
                           trials' erase affordance stays theirs). */
                        const book = TT_COURSES.map((c) => ({ c, best: mode === 'stunt' ? loadStuntBest(c.key) : loadTTBest(c.key), streak: mode === 'stunt' ? 0 : loadTTStreak(c.key) }))
                        /* #6861 item 4: the picker previews the FIXED course —
                           the course never changes between attempts, so learning
                           it IS the mode's identity. Same gate-rhythm law as the
                           race (coursePreview shares the jitter chain with
                           buildCourse), same dot language as the NEXT RACE sheet:
                           gate 0 ringed at the top, red/yellow as in the water. */
                        const gates = coursePreview(ttCourse.seed)
                        const idx = TT_COURSES.findIndex((c) => c.key === ttCourse.key)
                        return (
                            <div className="pointer-events-auto flex flex-col items-center gap-1.5 mb-2">
                                <svg viewBox="0 0 120 84" className="w-28 h-auto" data-tt-preview={ttCourse.key} aria-label="fixed course preview">
                                    <ellipse
                                        cx="60" cy="42" rx="48" ry="30"
                                        fill="none"
                                        stroke={ttCourse.bay === 'storm' ? '#7dd3fc' : '#fcd34d'}
                                        strokeOpacity="0.45"
                                        strokeWidth="1"
                                        strokeDasharray="3 3"
                                    />
                                    {gates.map((g) => (
                                        <g key={g.gate}>
                                            {g.gate === 0 && (
                                                <circle cx={60 + g.u * 48} cy={42 + g.v * 30} r="5.5" fill="none" stroke="#e0f2fe" strokeWidth="1" />
                                            )}
                                            <circle
                                                cx={60 + g.u * 48} cy={42 + g.v * 30} r="3"
                                                fill={g.color === 'red' ? '#ef4444' : '#facc15'}
                                                stroke="#000" strokeWidth="0.75"
                                            />
                                        </g>
                                    ))}
                                </svg>
                                <p className="text-[9px] tracking-[0.3em] text-cyan-200/85 [text-shadow:0_1px_5px_rgba(0,0,0,0.9)]" data-tt-preview-label>
                                    {`FIXED COURSE ${idx + 1}/${TT_COURSES.length} · ${ttCourse.name} · SAME EVERY ATTEMPT`}
                                </p>
                                {/* #10568: the book reads as a book — a ledger
                                    card, one ruled row per course, value
                                    right-aligned in tabular figures, the same
                                    row idiom as the SERIES standings and the
                                    GATE SPLITS table. The picker's single
                                    ticker line gave three bests no spine; same
                                    data, same fresh read every render, same
                                    streak chip (#9375). */}
                                {/* #10607 scout r16: the ledger rides open water at
                                    desktop height — the card gets a backing so the
                                    rows read as ink on card, not ink on swell. */}
                                <div className="w-60 border border-cyan-300/15 rounded-sm overflow-hidden text-[11px] tracking-[0.2em] font-bold bg-black/50">
                                    <div className="flex items-center justify-between gap-2 px-2 py-0.5 text-[9px] tracking-[0.3em] text-cyan-200/50 bg-cyan-300/5 text-left">
                                        <span>{mode === 'stunt' ? 'POINTS BOOK' : 'RECORD BOOK'}</span>
                                        {/* #11443 scout r23: the erase affordance rides in the
                                            ledger's own masthead. As a free button under the card
                                            it sat at the frame's centre on the TIME TRIAL picker —
                                            the one place the cabinet invites a tap ("PRESS ANY KEY
                                            OR TAP") — so the start verb was stolen by the two-tap
                                            erase: a centre tap armed it, a second centre tap wiped
                                            all three courses. In the masthead the button leaves the
                                            tap corridor entirely (the card's rows bubble to the
                                            container and still start) and reads as the book's own
                                            verb, the law #10438 stated for the points book. */}
                                        {mode === 'time' && (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    if (!ttResetArm) { setTtResetArm(true); return }
                                                    TT_COURSES.forEach((c) => clearTTBest(c.key))
                                                    setTtResetArm(false) // the re-render reads the empty book back
                                                }}
                                                onPointerDown={(e) => e.stopPropagation()}
                                                data-tt-reset
                                                className={`px-1.5 py-0 border rounded text-[8px] tracking-[0.2em] font-bold ${ttResetArm ? 'border-red-400/70 text-red-300 bg-red-400/10' : 'border-cyan-300/25 text-cyan-200/45'}`}
                                            >
                                                {ttResetArm ? `TAP AGAIN — ERASE ALL ${TT_COURSES.length}` : 'RESET'}
                                            </button>
                                        )}
                                    </div>
                                    {book.map(({ c, best, streak }) => (
                                        <div key={c.key} className={`flex items-baseline justify-between gap-2 px-2 py-0.5 tabular-nums border-t border-cyan-300/10 ${ttCourse.key === c.key ? 'text-yellow-200 bg-yellow-300/5' : 'text-cyan-200/75'}`}>
                                            <span>
                                                {c.name}
                                                {/* #9375: the streak reads on the ledger — consecutive
                                                    records get an emerald chip, the way WR64's book
                                                    carried the improvement, not just the time. */}
                                                {streak >= 2 && (
                                                    <span data-tt-streak={c.key} className="ml-1 px-1 rounded bg-emerald-300/20 text-emerald-200 font-black">{`×${streak}`}</span>
                                                )}
                                            </span>
                                            <span>{best == null ? '—' : mode === 'stunt' ? best : fmtBest(best)}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )
                    })()}
                    {/* Scout round 18 (#10751): the cabinet remembers — RACE gets
                        the book surface too. WR64's machine kept its records where
                        the player looks; this ledger reads the bay books fresh off
                        the machine every render (same card idiom as the trials'
                        ledger, #10568), the picked bay's row lit. No reset button
                        this round — same call as the STUNT points book (#10438):
                        the erase affordance stays with the surface that grew it. */}
                    {mode === 'race' && !netUi && (() => {
                        const book = [['sunny', 'SUNNY BAY'], ['storm', 'STORM BAY']].map(([key, name]) => ({ key, name, best: loadRaceBest(key) }))
                        return (
                            <div data-race-book-picker className="pointer-events-auto w-60 mb-4 border border-cyan-300/15 rounded-sm overflow-hidden text-[11px] tracking-[0.2em] font-bold bg-black/50">
                                <div className="px-2 py-0.5 text-[9px] tracking-[0.3em] text-cyan-200/50 bg-cyan-300/5 text-left">BAY BOOK</div>
                                {book.map(({ key, name, best }) => (
                                    <div key={key} className={`flex items-baseline justify-between gap-2 px-2 py-0.5 tabular-nums border-t border-cyan-300/10 ${bay === key ? 'text-yellow-200 bg-yellow-300/5' : 'text-cyan-200/75'}`}>
                                        <span>{name}</span>
                                        <span>{best == null ? '—' : fmtBest(best)}</span>
                                    </div>
                                ))}
                            </div>
                        )
                    })()}
                    {/* #10249 scout r9: at 390 px portrait the race tagline
                        wrapped as "… 3 LAPS · ◀ ▶ TO / PICK" — one orphan word
                        on its own line under the chip stack. text-wrap: balance
                        splits the two lines evenly at phone width and is a
                        no-op once the line fits (desktop unchanged). */}
                    {/* #10607 scout r16: at desktop height the picker stack reaches
                        past the #4129 veil onto open water — the tagline, the verb
                        rows and the ledger were cyan/45-60 on mid-teal swell and
                        the player squinted to read what a mode is for. One
                        legibility law for the water rows: a dark shadow under the
                        glyphs and one step more ink. The scene keeps its veil. */}
                    <p className="text-[10px] tracking-[0.35em] text-cyan-200/80 [text-shadow:0_1px_5px_rgba(0,0,0,0.9)] text-balance mb-4">{mode === 'series' ? `${GP_RACES} RACES · BAYS ALTERNATE · POINTS CARRY · ▲▼ TO PICK · T FIELD` : mode === 'time' ? `CLOCK ATTACK · FIXED COURSE · BEST TIME ON THIS MACHINE · ▲▼ MODE · ◀▶ COURSE` : mode === 'stunt' ? `POINTS RUN · ${STUNT_CLOCK}s ON THE CLOCK · FIXED COURSE · ▲▼ MODE · ◀▶ COURSE` : `${bay === 'storm' ? 'THE SWELL RE-ROLLS EVERY LAP' : 'SLALOM UNDER SUN'} · 3 LAPS · ◀ ▶ TO PICK`}</p>
                    <AttractMessage className="mb-4 text-cyan-50/85" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-yellow-300">{PRESS}</p>
                </div>
            )}

            {/* #6168: the BAY SERIES sheet — the race that just settled, the
                table that carries across the season, and the season's next
                voice (NEXT RACE, or the champion's crown). */}
            {screen === 'over' && seriesView && !(netUi && podium) && (
                <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center text-cyan-50 font-mono px-6">
                    {/* #6249: the struck row flashes as the sheet opens; the
                        hero's ELIMINATED heading lands on a beat — after the
                        toll, not with the sheet. */}
                    <style>{`
                        @keyframes cut-flash { 0%, 100% { background: transparent } 50% { background: rgba(248, 113, 113, 0.28) } }
                        @keyframes cut-drop { 0% { opacity: 0; transform: scale(1.5) } 60% { opacity: 1; transform: scale(0.95) } 100% { opacity: 1; transform: scale(1) } }
                        .cut-struck { animation: cut-flash 0.45s ease-in-out 2 }
                        /* #6277: WR64 celebrated a record time — the record row
                           pulses emerald as the sheet opens (same flash language
                           as THE CUT's struck row, in the record's ink). */
                        @keyframes rec-glow { 0%, 100% { background: transparent } 50% { background: rgba(52, 211, 153, 0.30) } }
                        .rec-row { animation: rec-glow 0.8s ease-in-out 2 }
                        /* #10286: the crown card lands on a beat after the sheet
                           opens (the same drop language as THE CUT's heading) and
                           glows three times in the champion's ink. */
                        @keyframes champ-drop { 0% { opacity: 0; transform: scale(1.5) } 60% { opacity: 1; transform: scale(0.96) } 100% { opacity: 1; transform: scale(1) } }
                        @keyframes champ-glow { 0%, 100% { box-shadow: 0 0 0 rgba(253, 224, 71, 0) } 50% { box-shadow: 0 0 16px rgba(253, 224, 71, 0.35) } }
                        .champ-card { animation: champ-drop 0.5s ease-out 0.4s both, champ-glow 1.4s ease-in-out 1.1s 3 }
                    `}</style>
                    <h2 className="text-3xl font-black mb-1 text-yellow-300">
                        {seriesView.eliminated ? 'SEASON OVER' : seriesView.done ? 'GP COMPLETE' : `RACE ${seriesView.race}/${GP_RACES} — RESULTS`}
                    </h2>
                    <p className="text-[10px] tracking-[0.3em] text-cyan-200/60 mb-3">{`BAY SERIES · WR64-STYLE · POINTS CARRY · FIELD ${SERIES_TIERS[tier].label}`}</p>
                    <div className="flex flex-col gap-1 w-80 max-w-full mb-3">
                        {seriesView.rows.map((r, i) => (
                            <div key={r.id} className={`flex items-center gap-2 rounded border px-3 py-1 text-sm font-bold ${i === 0 ? 'border-yellow-300/60 bg-yellow-300/10 text-yellow-200' : 'border-cyan-300/25 bg-cyan-300/5 text-cyan-100'} ${r.finished && seriesView.records && seriesView.records.includes(r.id) ? 'rec-row' : ''}`}>
                                <span className="w-6 shrink-0">{`P${i + 1}`}</span>
                                <span className="flex-1 text-left">{r.name}</span>
                                <span className="tabular-nums">{r.finished ? fmt(r.finishT) : r.retired ? 'RETIRED' : '—'}</span>
                                {/* #6168 slice 3: WR64 — "whenever a record time
                                    occurs, it will be recorded." */}
                                {r.finished && seriesView.records && seriesView.records.includes(r.id) && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-400/25 text-emerald-200">RECORD</span>
                                )}
                                <span className="tabular-nums opacity-80">{`+${r.points}`}</span>
                                {r.id === 0 && <span className="text-[9px] px-1.5 py-0.5 rounded bg-yellow-300/25 text-yellow-100">YOU</span>}
                            </div>
                        ))}
                        {seriesView.retired && (
                            /* #6277: RETIRE lands with weight — the struck-row
                               flash THE CUT already uses, on heavier ink. */
                            <p className="cut-struck text-xs font-black tracking-[0.25em] text-red-300 mt-1 text-center" style={{ textShadow: '1px 1px 0 #000' }}>RETIRED — ZERO POINTS THIS ROUND</p>
                        )}
                    </div>
                    {seriesView.cut && !seriesView.eliminated && (
                        <p className="text-sm font-black text-red-300 mb-3 tracking-[0.15em] text-center" style={{ textShadow: '1px 1px 0 #000' }}>
                            {`THE CUT — ${seriesView.cut.name} IS OUT · RACES ${seriesView.race + 1}-${GP_RACES} RUN WITH THE FIELD IT LEAVES`}
                        </p>
                    )}
                    <div className="flex flex-col gap-0.5 w-80 max-w-full mb-4">
                        <div className="flex items-center gap-2 px-3 mb-1 text-[9px] tracking-[0.3em] text-cyan-200/50">
                            <span className="flex-1">STANDINGS</span>
                            {/* #6168 slice 3: the carried best times — WR64
                                records them, the sheet shows them. */}
                            <span className="w-14 text-right">BEST</span>
                        </div>
                        {seriesView.table.map((r, i) => (
                            <div key={r.id} className={`flex items-center gap-2 px-3 py-0.5 text-xs ${seriesView.out.includes(r.id) ? 'cut-struck' : r.id === 0 ? 'text-yellow-200' : 'text-cyan-100/80'}`}>
                                <span className="w-5">{i + 1}</span>
                                <span className={`flex-1 text-left font-bold ${seriesView.out.includes(r.id) ? 'line-through opacity-60' : ''}`}>{r.name}</span>
                                {/* #10286: the carried table names its champion —
                                    a crown on the row that won the season. */}
                                {seriesView.done && seriesView.champion && r.id === seriesView.champion.id && (
                                    <svg viewBox="0 0 48 32" className="w-3 h-auto shrink-0" aria-label="champion"><path d="M5 25 L5 9 L15 17 L24 5 L33 17 L43 9 L43 25 Z" fill="#facc15" stroke="#000" strokeWidth="2" strokeLinejoin="round" /></svg>
                                )}
                                {seriesView.out.includes(r.id) && <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-400/25 text-red-200">OUT</span>}
                                {seriesView.retired && r.id === 0 && <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-400/25 text-red-200">RET</span>}
                                <span className="tabular-nums">{`${r.pts} PTS`}</span>
                                <span className="tabular-nums opacity-70">{`${r.wins} W`}</span>
                                {/* #6277 item 4: the delta a record earner shaved
                                    off its own carry — WR64 read times as course
                                    records; the sheet now shows the hundredths
                                    and, when the new best beat the carry by a
                                    margin, the margin itself. */}
                                {Number.isFinite(r.best) && Number.isFinite(seriesView.prevBest?.[r.id]) && seriesView.prevBest[r.id] - r.best >= 0.05 && (
                                    <span className="text-[9px] tabular-nums text-emerald-300">{`▼${(seriesView.prevBest[r.id] - r.best).toFixed(2)}`}</span>
                                )}
                                <span className="tabular-nums opacity-70 w-14 text-right">{Number.isFinite(r.best) ? fmtBest(r.best) : '—'}</span>
                            </div>
                        ))}
                    </div>
                    {seriesView.eliminated ? (
                        <>
                            <h3 className="text-2xl font-black text-red-400 mb-2" style={{ textShadow: '2px 2px 0 #000', animation: 'cut-drop 0.5s ease-out 1.15s both' }}>ELIMINATED — QUALIFY OR IT'S GAME OVER</h3>
                            <p className="text-[10px] tracking-[0.3em] text-cyan-200/60 mb-3">{`THE CUT TAKES ${seriesView.cut.name} AT THE MIDPOINT · THE SEASON ENDS AT RACE ${seriesView.race}`}</p>
                            <p className="animate-pulse font-bold">TAP / PRESS ANY KEY — RETRY THE SEASON · ◀ ▶ BACK TO THE BAY</p>
                        </>
                    ) : seriesView.done ? (
                        <>
                            {/* #10286: the crown ceremony — WR64's end card gave
                                the season a face and a voice; the champion gets
                                a spotlight card (crown, carried line) and the
                                recap says how the season was won. Presentation
                                only: the table above is the law. */}
                            <div className="champ-card flex flex-col items-center rounded border-2 border-yellow-300/70 bg-yellow-300/10 px-6 py-3 mb-3 w-80 max-w-full">
                                <svg viewBox="0 0 48 32" className="w-10 h-auto" aria-label="champion crown">
                                    <path d="M5 25 L5 9 L15 17 L24 5 L33 17 L43 9 L43 25 Z" fill="#facc15" stroke="#000" strokeWidth="1.5" strokeLinejoin="round" />
                                    <rect x="5" y="25" width="38" height="4" rx="1" fill="#eab308" stroke="#000" strokeWidth="1" />
                                    <circle cx="24" cy="9" r="2.1" fill="#ef4444" stroke="#000" strokeWidth="0.8" />
                                    <circle cx="9" cy="7" r="1.7" fill="#7dd3fc" stroke="#000" strokeWidth="0.8" />
                                    <circle cx="39" cy="7" r="1.7" fill="#7dd3fc" stroke="#000" strokeWidth="0.8" />
                                </svg>
                                <p className="text-[9px] tracking-[0.35em] text-yellow-200/70 mt-1.5">GP CHAMPION · BAY SERIES</p>
                                <h3 className="text-2xl font-black text-yellow-300" style={{ textShadow: '2px 2px 0 #000' }}>{seriesView.champion.name}</h3>
                                <p className="text-xs tabular-nums text-cyan-100/85 mt-1">
                                    {`${seriesView.champion.pts} PTS · ${seriesView.champion.wins} W · BEST ${Number.isFinite(seriesView.champion.best) ? fmtBest(seriesView.champion.best) : '—'}`}
                                </p>
                                {/* #10286: two deliberate lines — the claim and
                                    the invitation — never a mid-phrase wrap at
                                    card width. */}
                                {seriesView.champion.id === 0 && (
                                    <p className="text-[10px] tracking-[0.25em] text-yellow-200/90 mt-1 leading-relaxed text-center">THE BAY IS YOURS<br />RIDE IT AGAIN</p>
                                )}
                            </div>
                            <div className="flex flex-col gap-0.5 w-80 max-w-full mb-3">
                                <p className="text-[9px] tracking-[0.3em] text-cyan-200/50 px-3 mb-0.5">THE SEASON · HOW IT WAS WON</p>
                                {seriesView.recap.map((r) => (
                                    <div key={r.n} className="flex items-baseline gap-2 px-3 py-0.5 text-[10px]">
                                        <span className="w-6 shrink-0 text-cyan-200/60">{`R${r.n}`}</span>
                                        <span className="w-11 shrink-0 text-cyan-200/60">{r.bay === 'storm' ? 'STORM' : 'SUNNY'}</span>
                                        <span className="flex-1 text-left text-cyan-100/85 truncate">{r.winner}</span>
                                        <span className={`shrink-0 tabular-nums ${r.heroRetired ? 'text-red-300' : 'text-yellow-200/90'}`}>
                                            {r.heroRetired ? 'YOU RET' : `YOU P${r.heroPlace} +${r.heroPts}`}
                                        </span>
                                    </div>
                                ))}
                            </div>
                            <p className="animate-pulse font-bold">TAP / PRESS ANY KEY — BACK TO THE BAY</p>
                        </>
                    ) : (
                        <>
                            {/* #6850 item 2: the NEXT RACE sheet previews the
                                upcoming course — the gate rhythm from the race's
                                own seed, so "four distinct races" is legible
                                before race 2. Gate 0 (start/finish, off the
                                beach) sits pinned at the top; red/yellow dots
                                match the in-game gates. */}
                            {seriesView.nextCourse && (
                                <div className="flex flex-col items-center mb-2">
                                    <svg viewBox="0 0 120 84" className="w-36 h-auto" aria-label="next course preview">
                                        <ellipse
                                            cx="60" cy="42" rx="48" ry="30"
                                            fill="none"
                                            stroke={seriesView.nextBay === 'storm' ? '#7dd3fc' : '#fcd34d'}
                                            strokeOpacity="0.45"
                                            strokeWidth="1"
                                            strokeDasharray="3 3"
                                        />
                                        {seriesView.nextCourse.map((g) => (
                                            <g key={g.gate}>
                                                {g.gate === 0 && (
                                                    <circle cx={60 + g.u * 48} cy={42 + g.v * 30} r="5.5" fill="none" stroke="#e0f2fe" strokeWidth="1" />
                                                )}
                                                <circle
                                                    cx={60 + g.u * 48} cy={42 + g.v * 30} r="3"
                                                    fill={g.color === 'red' ? '#ef4444' : '#facc15'}
                                                    stroke="#000" strokeWidth="0.75"
                                                />
                                            </g>
                                        ))}
                                    </svg>
                                    <p className="text-[9px] tracking-[0.3em] text-cyan-200/60 mt-1">
                                        {`NEXT RACE GATE RHYTHM · ${seriesView.nextBay === 'storm' ? 'STORM' : 'SUNNY'} BAY`}
                                    </p>
                                </div>
                            )}
                            <p className="animate-pulse font-bold text-yellow-300">{`TAP / PRESS ANY KEY — RACE ${seriesView.race + 1}/${GP_RACES}: ${seriesView.nextBay === 'storm' ? 'STORM' : 'SUNNY'} BAY`}</p>
                        </>
                    )}
                </div>
            )}

            {screen === 'over' && result && !seriesView && !(netUi && podium) && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-cyan-50 font-mono px-6">
                    {result.tt ? (
                        /* #6846 TIME TRIALS: WR64 celebrated a record time — the
                           sheet names the run, the record, and the margin it
                           shaved (the series sheet's ▼delta language). */
                        <>
                            <style>{`@keyframes tt-rec { 0%, 100% { background: transparent } 50% { background: rgba(52, 211, 153, 0.30) } }
@keyframes tt-rec-slam { 0% { transform: scale(2.3); opacity: 0 } 60% { transform: scale(0.92); opacity: 1 } 100% { transform: scale(1); opacity: 1 } }
@keyframes tt-drop { 0% { transform: translate(-50%, -50%) scale(1); opacity: 0.95 } 100% { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.3); opacity: 0 } }
@keyframes tt-ring { 0% { transform: translate(-50%, -50%) scale(0.25); opacity: 0.8 } 100% { transform: translate(-50%, -50%) scale(1.7); opacity: 0 } }`}</style>
                            <h2 className="text-4xl font-black mb-1 text-yellow-300">TIME TRIAL</h2>
                            <p className="text-[10px] tracking-[0.3em] text-cyan-200/60 mb-3">{`${result.tt.name} · FIXED COURSE · 3 LAPS`}</p>
                            <p className="text-3xl font-black tabular-nums mb-3" style={{ textShadow: '2px 2px 0 #000' }}>{fmt(result.t)}</p>
                            {result.tt.record ? (
                                /* #6861 item 6: the record moment celebrates — the pill
                                   slams in, a splash ring opens and a deterministic
                                   droplet fan bursts behind it. Presentation only: the
                                   sheet's copy, the book law and the sim law are
                                   untouched — the run was already a record before a
                                   frame drew. */
                                <div className="relative mb-3">
                                    <div data-tt-burst className="pointer-events-none absolute inset-0" aria-hidden="true">
                                        <span className="absolute left-1/2 top-1/2 h-10 w-24 rounded-full border border-emerald-300/60" style={{ animation: 'tt-ring 0.7s ease-out 0.15s 1 both' }} />
                                        {Array.from({ length: TT_DROPS }, (_, i) => {
                                            const d = ttDrop(i)
                                            return <span key={i} className="absolute left-1/2 top-1/2 rounded-full bg-emerald-200" style={{ width: d.size, height: d.size, animation: `tt-drop 0.65s ease-out ${d.delay}s 1 both`, '--dx': d.dx, '--dy': d.dy }} />
                                        })}
                                    </div>
                                    <p className="relative px-3 py-1 rounded text-sm font-black tracking-[0.2em] text-emerald-200" style={{ animation: 'tt-rec-slam 0.45s cubic-bezier(0.22, 1.4, 0.36, 1) 1 both, tt-rec 0.8s ease-in-out 2 0.5s' }}>
                                        {result.tt.prev == null ? 'NEW RECORD — FIRST RUN ON THIS MACHINE' : `NEW RECORD · ▼${(result.tt.prev - result.tt.t).toFixed(2)} UNDER YOUR BEST`}
                                        {/* #9375: the streak names itself on the card from the
                                            second consecutive record on — the moment stops being
                                            an isolated event and starts being a run. */}
                                        {result.tt.streak >= 2 ? ` · STREAK ×${result.tt.streak}` : ''}
                                    </p>
                                </div>
                            ) : (
                                <p className="text-sm text-cyan-200/80 mb-3">{`BEST ${fmtBest(result.tt.prev)} · YOU +${(result.t - result.tt.prev).toFixed(2)}`}</p>
                            )}
                            {result.tt.splits && result.tt.splits.length > 0 && (
                                /* #9848 bullet 2: the sheet books WHERE the time
                                   moved — per-gate deltas against the best run,
                                   in the SERIES standings' row idiom (same
                                   header language, same tabular-nums columns).
                                   A first run on this machine books the raw gate
                                   clock instead; a gate the book never measured
                                   degrades to its raw time, never a fake delta
                                   (same law as the mid-run split chip). */
                                <div data-tt-splits className="flex flex-col gap-0.5 w-72 max-w-full mb-3">
                                    <div className="flex items-center gap-2 px-3 mb-1 text-[9px] tracking-[0.3em] text-cyan-200/50">
                                        <span className="flex-1">GATE SPLITS</span>
                                        <span className="min-w-16 whitespace-nowrap text-right">{result.tt.prevSplits ? 'VS BEST' : 'THIS RUN'}</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-x-3">
                                        {result.tt.splits.map((s, i) => {
                                            const book = result.tt.prevSplits ? result.tt.prevSplits[i] : null
                                            const d = Number.isFinite(s) && Number.isFinite(book) ? s - book : null
                                            return (
                                                <div key={i} className="flex items-center gap-2 px-2 py-0.5 text-xs">
                                                    <span className="flex-1 text-left text-cyan-100/80">{`G${i + 1}`}</span>
                                                    {d != null
                                                        ? <span className={`w-16 text-right tabular-nums font-bold ${d > 0 ? 'text-red-300' : 'text-emerald-300'}`}>{`${d >= 0 ? '+' : '-'}${Math.abs(d).toFixed(2)}`}</span>
                                                        : <span className="w-16 text-right tabular-nums text-cyan-100/80">{Number.isFinite(s) ? s.toFixed(2) : '—'}</span>}
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}
                            <p className="text-sm text-cyan-200/80 mb-4">{`score ${result.score} · the clock is the only judge`}</p>
                            <p className="animate-pulse font-bold">TAP / PRESS ANY KEY — RUN IT AGAIN · ◀ ▶ PICK COURSE</p>
                        </>
                    ) : result.stunt ? (
                        /* #10438 STUNT MODE: WR64's points sheet — the run named,
                           the points big, the record in the trials' language with
                           points going UP (+N OVER YOUR BEST, no ▼margin: a
                           stunt record is a number climbed, not a time shaved).
                           #10568: the sheet celebrates at play distance. The
                           record pill borrows the trials' ceremony (slam-in,
                           splash ring, droplet fan — the tt-* keyframes live
                           inside the TT branch's own <style> and do not exist
                           here, so this sheet carries its own named copies);
                           the horn — the law that ends the run — gets a rubber
                           stamp, pressed once as the sheet opens. Presentation
                           only: settleStunt, the book law and the rematch
                           contract are untouched. */
                        <>
                            <style>{`@keyframes stunt-rec { 0%, 100% { background: rgba(52, 211, 153, 0.15) } 50% { background: rgba(52, 211, 153, 0.32) } }
@keyframes stunt-rec-slam { 0% { transform: scale(2.3); opacity: 0 } 60% { transform: scale(0.92); opacity: 1 } 100% { transform: scale(1); opacity: 1 } }
@keyframes stunt-drop { 0% { transform: translate(-50%, -50%) scale(1); opacity: 0.95 } 100% { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.3); opacity: 0 } }
@keyframes stunt-ring { 0% { transform: translate(-50%, -50%) scale(0.25); opacity: 0.8 } 100% { transform: translate(-50%, -50%) scale(1.7); opacity: 0 } }
@keyframes stunt-stamp { 0% { transform: rotate(-14deg) scale(2.4); opacity: 0 } 60% { transform: rotate(-8deg) scale(0.94); opacity: 1 } 100% { transform: rotate(-8deg) scale(1); opacity: 1 } }`}</style>
                            <div className="relative flex items-center gap-3 mb-1">
                                <h2 className="text-4xl font-black text-yellow-300">STUNT</h2>
                                <span data-stunt-stamp className="px-2 py-0.5 border-2 border-amber-300/70 rounded-sm text-amber-300/90 text-[11px] font-black tracking-[0.25em]" style={{ animation: 'stunt-stamp 0.45s cubic-bezier(0.19, 1.5, 0.32, 1.1) 0.35s 1 both' }}>
                                    HORN BLOWN
                                </span>
                            </div>
                            <p className="text-[10px] tracking-[0.3em] text-cyan-200/60 mb-3">{`${result.stunt.name} · FIXED COURSE · ${result.stunt.clock}s · POINTS · ${result.stunt.rings}/${result.stunt.ringsTotal} RINGS`}</p>
                            <p className="text-3xl font-black tabular-nums mb-3" style={{ textShadow: '2px 2px 0 #000' }}>{result.stunt.pts}</p>
                            {result.stunt.record ? (
                                <div className="relative mb-3">
                                    <div data-stunt-burst className="pointer-events-none absolute inset-0" aria-hidden="true">
                                        <span className="absolute left-1/2 top-1/2 h-10 w-24 rounded-full border border-emerald-300/60" style={{ animation: 'stunt-ring 0.7s ease-out 0.15s 1 both' }} />
                                        {Array.from({ length: TT_DROPS }, (_, i) => {
                                            const d = ttDrop(i)
                                            return <span key={i} className="absolute left-1/2 top-1/2 rounded-full bg-emerald-200" style={{ width: d.size, height: d.size, animation: `stunt-drop 0.65s ease-out ${d.delay}s 1 both`, '--dx': d.dx, '--dy': d.dy }} />
                                        })}
                                    </div>
                                    <p className="relative px-3 py-1 rounded text-sm font-black tracking-[0.2em] text-emerald-200" style={{ animation: 'stunt-rec-slam 0.45s cubic-bezier(0.22, 1.4, 0.36, 1) 1 both, stunt-rec 0.8s ease-in-out 2 0.5s' }}>
                                        {result.stunt.prev == null ? 'NEW RECORD — FIRST RUN ON THIS MACHINE' : `NEW RECORD · +${result.stunt.pts - result.stunt.prev} OVER YOUR BEST`}
                                    </p>
                                </div>
                            ) : (
                                <p className="text-sm text-cyan-200/80 mb-3">{`BEST ${result.stunt.prev} · YOU ${result.stunt.pts}`}</p>
                            )}
                            <p className="text-sm text-cyan-200/80 mb-4">{`score ${result.score} · the horn is the only judge`}</p>
                            <p className="animate-pulse font-bold">TAP / PRESS ANY KEY — RUN IT AGAIN · ◀ ▶ PICK COURSE</p>
                        </>
                    ) : (
                        <>
                            <h2 className={`text-4xl font-black mb-1 ${result.place === 1 ? 'text-yellow-300' : 'text-cyan-200'}`}>
                                {result.place === 1 ? (result.stage === 'storm' ? 'STORM MASTER' : 'BAY CHAMPION') : `P${result.place} — THE FIELD TOOK IT`}
                            </h2>
                            <p className="text-lg mb-3">{result.stage === 'storm' ? 'storm bay' : 'sunny bay'} · time {fmt(result.t)} · score {result.score}</p>
                            <p className="text-sm text-cyan-200/80 mb-4">{result.place === 1 ? (result.stage === 'storm' ? 'You read a sea that re-rolled under you. The bay never saw you coming.' : 'Mako never saw your wake.') : 'Cleaner gates charge more sprint — try the crests.'}</p>
                            {result.raceBook && (
                                /* Scout round 18 (#10751): the cabinet remembers —
                                   a personal best gets the record ceremony in the
                                   race's own voice: the trials' slam-in pill with
                                   the ▼margin off the book, first crossing opens
                                   the book on this machine. A race that did not
                                   beat it reads the book quietly, so the memory
                                   is on the sheet even when it stood. The
                                   keyframes ride this branch's own copies —
                                   same named-copy law as the STUNT sheet
                                   (#10568); the tt-* originals live inside the
                                   TT branch's <style> and do not exist here. */
                                result.raceBook.record ? (
                                    <div className="relative mb-3">
                                        <style>{`@keyframes race-rec { 0%, 100% { background: transparent } 50% { background: rgba(52, 211, 153, 0.30) } }
@keyframes race-rec-slam { 0% { transform: scale(2.3); opacity: 0 } 60% { transform: scale(0.92); opacity: 1 } 100% { transform: scale(1); opacity: 1 } }
@keyframes race-drop { 0% { transform: translate(-50%, -50%) scale(1); opacity: 0.95 } 100% { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.3); opacity: 0 } }
@keyframes race-ring { 0% { transform: translate(-50%, -50%) scale(0.25); opacity: 0.8 } 100% { transform: translate(-50%, -50%) scale(1.7); opacity: 0 } }`}</style>
                                        <div data-race-burst className="pointer-events-none absolute inset-0" aria-hidden="true">
                                            <span className="absolute left-1/2 top-1/2 h-10 w-24 rounded-full border border-emerald-300/60" style={{ animation: 'race-ring 0.7s ease-out 0.15s 1 both' }} />
                                            {Array.from({ length: TT_DROPS }, (_, i) => {
                                                const d = ttDrop(i)
                                                return <span key={i} className="absolute left-1/2 top-1/2 rounded-full bg-emerald-200" style={{ width: d.size, height: d.size, animation: `race-drop 0.65s ease-out ${d.delay}s 1 both`, '--dx': d.dx, '--dy': d.dy }} />
                                            })}
                                        </div>
                                        <p data-race-book className="relative px-3 py-1 rounded text-sm font-black tracking-[0.2em] text-emerald-200" style={{ animation: 'race-rec-slam 0.45s cubic-bezier(0.22, 1.4, 0.36, 1) 1 both, race-rec 0.8s ease-in-out 2 0.5s' }}>
                                            {result.raceBook.prev == null ? 'BAY BOOK OPENED — FIRST RACE ON THIS MACHINE' : `NEW BAY RECORD · ▼${(result.raceBook.prev - result.raceBook.t).toFixed(2)} UNDER YOUR BEST`}
                                        </p>
                                    </div>
                                ) : (
                                    <p data-race-book className="text-sm text-cyan-200/80 mb-3">{`BAY BOOK ${fmtBest(result.raceBook.prev)} · YOU +${(result.raceBook.t - result.raceBook.prev).toFixed(2)}`}</p>
                                )
                            )}
                            {result.field && (
                                /* #7342 FIELD RESULT — the book at the hero's line:
                                   the WHOLE field in ROOM PODIUM's row idiom.
                                   Finished hulls carry their time; hulls still on
                                   the water read their lap — no invented times.
                                   YOU rides the hero row. The book freezes at the
                                   line: the field races on behind the screen, the
                                   sheet does not move. */
                                <div data-field-result className="w-72 max-w-full mb-4">
                                    <h3 className="text-[10px] tracking-[0.3em] text-cyan-300/70 mb-1.5 text-center">FIELD RESULT</h3>
                                    <div className="flex flex-col gap-1">
                                        {result.field.map((r) => (
                                            <div key={r.id} data-field-row data-rank={r.rank} data-name={r.name} data-finished={r.finished ? '1' : '0'} data-you={r.you ? '1' : '0'}
                                                className={`flex items-center gap-2 rounded border px-3 py-1.5 text-sm font-bold ${r.you ? 'border-yellow-300/60 bg-yellow-300/10 text-yellow-200' : 'border-cyan-300/25 bg-cyan-300/5 text-cyan-100'}`}>
                                                <span className="w-6 shrink-0">{`P${r.rank}`}</span>
                                                <span className="flex-1 text-left">{r.name}</span>
                                                {r.finished
                                                    ? <span className="tabular-nums">{fmt(r.t)}</span>
                                                    : <span className="text-[10px] opacity-70">{`LAP ${Math.min(r.lap, LAPS)}/${LAPS}`}</span>}
                                                <span className="tabular-nums opacity-80">{r.score}</span>
                                                {r.you && <span className="text-[9px] px-1.5 py-0.5 rounded bg-yellow-300/25 text-yellow-100">YOU</span>}
                                                {/* #9279 couch two-player — the book names the second rider. */}
                                                {couchUI && r.id === 1 && <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-300/25 text-cyan-100">P2</span>}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                            <p className="animate-pulse font-bold">TAP / PRESS ANY KEY · ◀ ▶ PICK BAY</p>
                        </>
                    )}
                    {/* #9267 scout: the one-way door — the card raced again on
                        every key and led nowhere else; the picker is a seat
                        away, not a reload away. */}
                    <button type="button" onClick={() => { setPause(false); endToMenuRef.current?.() }}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="pointer-events-auto mt-4 px-4 py-2 border rounded text-[11px] tracking-[0.3em] font-bold border-cyan-300/40 text-cyan-200/80 hover:border-yellow-300 hover:text-yellow-200">
                        BACK TO BAY
                    </button>
                    <p className="mt-2 text-[10px] tracking-[0.2em] text-cyan-200/50">OR ESC / ` — BACK TO THE BAY PICKER</p>
                </div>
            )}

            {/* #3244 item 4: the ROOM PODIUM — one finish sheet for the whole
                bay, every seat by finish time. The host calls the rematch from
                the line (any key / GO AGAIN); seated guests wait on the 'go'
                and never re-enter the code. */}
            {screen === 'over' && netUi && podium && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-cyan-50 font-mono px-6">
                    <h2 className="text-3xl font-black mb-1 text-yellow-300">ROOM PODIUM</h2>
                    <p className="text-xs text-cyan-300/70 mb-3">{`ROOM ${netUi.code || '····'} · ${netUi.phase === 'waiting' ? 'THE BAY IS SET' : 'COMING ABOUT…'}`}</p>
                    <div className="flex flex-col gap-1 w-72 max-w-full mb-4">
                        {podium.map((r, i) => (
                            <div key={r.seat} className={`flex items-center gap-2 rounded border px-3 py-1.5 text-sm font-bold ${i === 0 ? 'border-yellow-300/60 bg-yellow-300/10 text-yellow-200' : 'border-cyan-300/25 bg-cyan-300/5 text-cyan-100'}`}>
                                <span className="w-6 shrink-0">{`P${i + 1}`}</span>
                                <span className="flex-1 text-left">{r.name}</span>
                                <span className="tabular-nums">{fmt(r.t)}</span>
                                <span className="tabular-nums opacity-80">{r.score}</span>
                                <span className={`text-[9px] px-1.5 py-0.5 rounded ${r.seat === netUi.slot ? 'bg-yellow-300/25 text-yellow-100' : r.human ? 'bg-cyan-300/20 text-cyan-100' : 'bg-white/10 text-white/60'}`}>
                                    {r.seat === netUi.slot ? 'YOU' : r.human ? 'RIDER' : 'ACE'}
                                </span>
                            </div>
                        ))}
                    </div>
                    <p className="animate-pulse font-bold text-yellow-300">
                        {netUi.role === 'host' ? 'ANY KEY — GO AGAIN · REMATCH THE ROOM' : 'WAITING FOR THE HOST TO CALL THE REMATCH…'}
                    </p>
                </div>
            )}

            {/* #3220: the shared waiting room sits over the idle bay — the
                attract keep streaming behind it like every other lobby game. */}
            {netUi && netUi.phase !== 'racing' && screen === 'attract' && (
                <Lobby
                    state={netUi}
                    title="OPEN BAY"
                    names={netUi.names}
                    startHint="PICK A BAY · PRESS ANY KEY TO SEND THE FIELD"
                    accent={{
                        text: 'text-cyan-50',
                        dim: 'text-cyan-300/70',
                        live: 'border-cyan-300/40 text-cyan-100',
                        codeGlow: { textShadow: '3px 0 0 #0a7fb8, -3px 0 0 #ff5a3c' },
                    }}
                />
            )}

            {/* #3220: live-room identity chip — which ski you ride, which bay you're in.
                #3395: rides --sat too — at a notch the bay label descends and a
                raw 4rem chip lands on it. */}
            {netUi && (screen === 'play' || screen === 'over') && (
                <div className="absolute left-1/2 -translate-x-1/2 pointer-events-none bg-black/45 border border-cyan-300/30 rounded px-2 py-0.5 text-[10px] tracking-[0.3em] text-cyan-100 font-mono" style={{ top: 'calc(4rem + var(--sat, 0px))' }}>
                    {`ROOM ${netUi.code || '····'} · YOU: ${RIDE_NAMES[Math.max(0, netUi.slot)]}`}
                </div>
            )}

            {/* #3220: dropout/desync say — #863 law: never stall silently */}
            {netMsg && (
                <div className="absolute top-[38%] left-1/2 -translate-x-1/2 pointer-events-none bg-black/70 border border-red-300/50 rounded px-4 py-2 text-sm font-black tracking-[0.25em] text-red-200 font-mono">
                    {netMsg}
                </div>
            )}

            {/* #3244 item 5: the freeze carries its own receipts — the last
                hash boundaries (tick, my hash, each peer's) with the diverged
                row marked, copyable so a bug report has numbers, not vibes. */}
            {netReport && (
                <div className="absolute top-[45%] left-1/2 -translate-x-1/2 max-w-[92%] bg-black/85 border border-amber-300/40 rounded p-2 select-all">
                    <pre className="text-[9px] leading-[1.6] text-amber-100 font-mono whitespace-pre">{netReport}</pre>
                    <button
                        onClick={() => {
                            const btn = document.getElementById('tidal-copy')
                            const done = (okCopy) => { if (btn) btn.textContent = okCopy ? 'COPIED ✓' : 'SELECT + COPY' }
                            if (navigator.clipboard) navigator.clipboard.writeText(netReport).then(() => done(true), () => done(false))
                            else {
                                // http / older WebKit: park the text in a textarea the
                                // player can select even if programmatic copy fails.
                                const ta = document.createElement('textarea')
                                ta.value = netReport
                                document.body.appendChild(ta)
                                ta.select()
                                let okCopy = false
                                try { okCopy = document.execCommand('copy') } catch { okCopy = false }
                                ta.remove()
                                done(okCopy)
                            }
                        }}
                        className="mt-1 w-full bg-amber-300/15 border border-amber-300/40 rounded px-2 py-0.5 text-[10px] tracking-[0.25em] text-amber-100 font-mono"
                        id="tidal-copy"
                    >
                        COPY REPORT
                    </button>
                </div>
            )}

            {paused && (
                <PauseOverlay game={entry} onResume={() => setPause(false)}
                    // #6168 slice 3: the WR64 championship pause menu — a live
                    // season rides the pause sheet; a plain RACE keeps the
                    // byte-identical shared overlay. WR64's own order. (A live
                    // series implies solo: the picker and the start are both
                    // !net-gated, and pause is offline-only.)
                    actions={seriesRef.current ? [
                        { label: 'CONTINUE', hint: 'back to the water', tone: 'sky', onPick: () => seasonRef.current?.pick(0) },
                        { label: 'RETIRE', hint: 'quit this round — zero points', tone: 'ember', onPick: () => seasonRef.current?.pick(1) },
                        { label: 'START FROM BEGINNING', hint: 'restart the GP — same seed, same field', tone: 'gold', onPick: () => seasonRef.current?.pick(2) },
                        { label: 'QUIT THE GAME', hint: 'leave the season — back to the bay', tone: 'mist', onPick: () => seasonRef.current?.pick(3) },
                    ] : (!netUi ? [
                        // #9267 scout: the one-way door — a plain race paused
                        // had only RESUME and the bay picker was unreachable
                        // without a reload. The same pinned sheet carries the
                        // way back (the series sheet above is WR64's order).
                        { label: 'CONTINUE', hint: 'back to the water', tone: 'sky', onPick: () => setPause(false) },
                        { label: 'QUIT TO BAY', hint: 'back to the picker — RACE, BAY SERIES, TIME TRIAL, STUNT', tone: 'mist', onPick: () => { setPause(false); endToMenuRef.current?.() } },
                    ] : null)}
                    actionsTitle={seriesRef.current ? 'CHAMPIONSHIP' : mode === 'time' ? 'TIME TRIAL' : mode === 'stunt' ? 'STUNT' : 'RACE'}
                    actionSel={seasonSel} />
            )}
            {/* #6777 — BRAKE rides the #2324 thirdAction rail: the stick's
                sectors are exclusive (up OR down, never both), so the handstand
                commit — brake AND gas in the same air — needs a second held
                code. The rail fires its synthesized keydown/keyup on its own
                pointer (isTrusted:false — holding it never hides the pad), and
                brake is a keys-leg read, so it composes with the stick's gas
                leg through readPad. Six bits, zero pad-shape change. */}
            <VirtualControls secondAction={{ label: 'BOOST', code: 'ShiftLeft' }} thirdAction={{ label: 'BRAKE', code: 'ArrowDown' }} visible={play && !paused} />
        </div>
    )
}

export default TidalRushGame
