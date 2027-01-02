import { useEffect, useRef, useState, useCallback } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { mountDbg } from '../../utils/DebugKit'
import { makeGame, step, fmtTime, CFG, stateHash, CCS, DRIVERS, thwompCycle } from './sim'
import { decide } from './planner'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { COURSES, TX, TY, ROAD_R } from './track.js'
import { buildGround, buildSky, buildSprites, KART, pack, shadeHex, SNES, DRIVER_COLORS } from './art.js'
import { steerPedals, smoothSteer, STEER_PIPELINE } from '../../utils/padState'
import { rumble } from '../../components/gamepadMap'
import { currentPad } from '../../utils/onePad'
import { exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'

// =====================================================================
// SUPER MARIO KART — the arcade's Mode 7 title. The ground is ONE 2048²
// texture built from track.js at boot, then sampled scanline by scanline
// under a rotating camera — the SNES trick that defined the console.
// The sim is pure (sim.js); the attract demo is the autopilot's own
// proven 5-lap win (planner.js), running tick for tick like the harness
// audited it. No assets; every pixel and note is synthesized here.
// =====================================================================

// #469: the source canvas is ADAPTIVE — it re-solves to the viewport's own
// aspect (height-anchored in landscape, width-anchored in portrait), so the
// race fills a phone screen instead of sitting in it as a small integer-fit
// square. At exactly 256x224 the frame is bit-identical to the SNES default.
const LAND_H = 224
const LAND_W_MIN = 256
const LAND_W_MAX = 512
const PORT_W = 256
// #1211: the cap must not clamp a real phone's aspect — 390x844 is 0.462 and
// wants H=554; the old 448 left a 19% CSS stretch. 576 covers every current
// portrait down to 0.44 aspect; object-contain below letterboxes beyond that.
const PORT_H_MAX = 576
const ROAD_ROWS = 122   // horizon -> bottom of the playfield (camera framing)

// the horizon mass strata ramp (#8149), packed once: the raster picks these
// by depth instead of packing two flat tones per pixel

const HUD_ROWS = 24     // instrument strip along the bottom
const CAM_H = 55
const PP = 520
const BACK = 92
const FOG_C = [0xa8, 0xc8, 0xf8]
// The second haze step (#8172): the far band lifts one paler tone where
// the ridge beds, so the horizon reads as a stepped haze over water
// instead of one flat wash meeting the strata.
const FOG_C2 = [0xc8, 0xdc, 0xf8]
// The touchpad is for thumbs: on a desktop it used to sit over the page.
// A touch device answers one of these; a keyboard-and-mouse box, neither.
const TOUCH = typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)')?.matches === true || 'ontouchstart' in window)

// the player kart is drawn a touch bigger than the CPU pack; keep the new
// wider-than-tall aspect so it stays the same car, just closer
const PW = Math.round(KART.w * 1.35)
const PH = Math.round(PW * KART.h / KART.w)
const PBOT = 34   // the player kart's ground line, below the camera anchor

// #11343: the course-select screen's cards, in canvas pixels — centered
// on the playfield width, because relayout() makes a landscape cabinet wider
// than 256 and a left-biased menu reads as broken. drawSelect paints them
// and cardAt hit-tests phone taps against the same rects — keep in step.
// #11165: one card per course, width-adaptive — three 100px cards do not fit
// the 256px portrait cabinet, so the cards shrink to fit (and the name plate
// drops to 7px type to stay inside them). With two courses the formula
// returns the original geometry byte-for-byte.
const cardRects = (W) => {
    const n = COURSES.length
    const gap = 12
    const cw = Math.min(100, Math.floor((W - 24 - gap * (n - 1)) / n))
    const x0 = Math.round((W - (cw * n + gap * (n - 1))) / 2)
    return COURSES.map((_, i) => ({ x: x0 + i * (cw + gap), y: 92, w: cw, h: 64 }))
}

// #11430: the mode strip on the course select — GP RACE vs TIME TRIAL, two
// tabs between the title and the cards. Pure geometry so the phone tap can
// hit-test against the same rects the select paints (tapRef -> cardAt).
// #11411: the strip grew a THIRD tab — MATCH RACE, two humans on one
// keyboard. Same pure-geometry law; kartplay mirrors these rects.
// #11411 round 4: the strip grew a FOURTH tab — BATTLE (balloon battle).
// The four labels keep inside the 256px portrait cabinet: 46+56+56+52
// with gap 8 = 238, centered.
const modeRects = (W) => {
    const w1 = 46; const w2 = 56; const w3 = 56; const w4 = 52; const gap = 8
    const x0 = Math.round((W - (w1 + w2 + w3 + w4 + gap * 3)) / 2)
    return [
        { x: x0, y: 60, w: w1, h: 16 },
        { x: x0 + w1 + gap, y: 60, w: w2, h: 16 },
        { x: x0 + w1 + w2 + gap * 2, y: 60, w: w3, h: 16 },
        { x: x0 + w1 + w2 + w3 + gap * 3, y: 60, w: w4, h: 16 },
    ]
}

// #11384: the driver's seat — the cart's eight drivers on two rows of four
// cards, in canvas pixels, centered on the playfield like the course cards.
// Pure geometry so kartcheck can pin it and the phone tap can hit-test
// against the same rects (tapRef -> driverCardAt). Roster order IS the grid
// order: MARIO top-left, TOAD bottom-right.
const driverCardRects = (W) => {
    const cols = 4
    const gap = 10
    const cw = Math.min(56, Math.floor((W - 24 - gap * (cols - 1)) / cols))
    const x0 = Math.round((W - (cw * cols + gap * (cols - 1))) / 2)
    return DRIVERS.map((_, i) => ({
        x: x0 + (i % cols) * (cw + gap),
        y: i < cols ? 58 : 120,
        w: cw, h: 54,
    }))
}

// ---- ground / sky / sprites now live in ./art.js (the SNES palette) ----


export default function MarioKart() {
    const canvasRef = useRef(null)
    const [paused, setPaused] = useState(false)
    const [padOn, setPadOn] = useState(false)
    const pausedRef = useRef(false)
    const gameRef = useRef(null)
    const screenRef = useRef('attract')
    const keysRef = useRef({})
    const tapRef = useRef(null)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the autopilot drives the GP
    const [attractUi, setAttractUi] = useState(true) // #1656: screen lives in st/screenRef; mirror for the title WATCH pill

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    useEffect(() => {
        const canvas = canvasRef.current
        const host = canvas.parentElement
        let ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false
        // #469: adaptive source sizing (the old fitCanvas integer box left a
        // small square on phones). The canvas backing store tracks the host's
        // aspect, then CSS-stretches 1:1-ish to fill it, like COMET DRIFT.
        let W = LAND_W_MIN
        let H = LAND_H
        let HORIZON = 78
        let PLAY_H = 200
        let frame = null
        let px = null
        // #11411 MATCH RACE: the split screen renders TWO half-width views
        // through the same pipeline — each view gets its own buffer pair
        // (the raster writes pixels through px, the sprite/fx layers draw
        // through ctx.translate). Rebuilt with the full frame on every
        // resize; solo never reads them.
        let viewFrames = null
        let viewPxs = null
        let viewOX = 0 // the raster's putImageData x-offset (it ignores transforms)
        const relayout = () => {
            // #5040: measure the CANVAS box (the wrapper's content box), not
            // the host's border box — the wrapper carries the rail padding
            // (#5040 below), and the host rect would include it.
            const r = canvas.getBoundingClientRect()
            const aspect = r.width / Math.max(1, r.height)
            if (aspect >= 1) {
                H = LAND_H
                W = Math.max(LAND_W_MIN, Math.min(LAND_W_MAX, Math.round(LAND_H * aspect)))
            } else {
                W = PORT_W
                H = Math.min(PORT_H_MAX, Math.max(LAND_H, Math.round(PORT_W / aspect)))
            }
            canvas.width = W
            canvas.height = H
            ctx = canvas.getContext('2d')
            ctx.imageSmoothingEnabled = false
            PLAY_H = H - HUD_ROWS
            HORIZON = PLAY_H - ROAD_ROWS
            frame = ctx.createImageData(W, PLAY_H)
            px = new Uint32Array(frame.data.buffer)
            // #11411: the two match-race view buffers tile the play rows at
            // half width each (W>>1 — an odd W leaves one leftover column the
            // loop blacks out after the views).
            const Wv = W >> 1
            viewFrames = [ctx.createImageData(Wv, PLAY_H), ctx.createImageData(Wv, PLAY_H)]
            viewPxs = viewFrames.map((f) => new Uint32Array(f.data.buffer))
        }
        // #5040 — THE CABINET HAS SIDES: GameChrome (#4688) paints 124px
        // woodgrain side-rails OVER the stage at viewport >= 1200px, and this
        // canvas is full-bleed, so the edge-pinned HUD (lap panel, item slot,
        // place readout) was half-eaten at desktop width — the gauges read as
        // fragments. The papers-please/excitebike precedent (#4750/#4822):
        // mirror the rail numbers inside the game and fit the machine BETWEEN
        // the boards. Phones keep the edge-free frame (pad 0, byte-identical).
        const RAIL_MQ = '(min-width: 1200px)'
        const applyRails = () => {
            const pad = window.matchMedia?.(RAIL_MQ)?.matches ? 124 : 0
            host.style.paddingLeft = host.style.paddingRight = pad ? `${pad}px` : ''
            relayout()
        }
        applyRails()
        const onMq = () => applyRails()
        window.matchMedia?.(RAIL_MQ)?.addEventListener?.('change', onMq)
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => relayout()) : null
        if (ro) ro.observe(host)
        const onWinResize = () => relayout()
        window.addEventListener('resize', onWinResize)
        // #11343: one ground texture per course, built on demand and cached —
        // a 2048² ImageData is ~16MB, so the second course only costs memory
        // the first time its card is actually raced. The mount paints MARIO
        // (the attract demo's circuit); resetTo rebinds gnd when the race
        // starts on the chosen course.
        const gndCache = {}
        const gndFor = (trk) => gndCache[trk.id] || (gndCache[trk.id] = new Uint32Array(buildGround(trk).data.buffer))
        let gnd = gndFor(COURSES[0])
        // #11411 "per-course sky and tunes" — the sky half: the strata mask
        // (buildSky) is shared geometry, but the colors are course data now
        // (track.js SKY_* tables). Packed once per course and cached like
        // the ground; resetTo rebinds spal alongside gnd. MARIO CIRCUIT
        // keeps SKY_DAY, which IS the old constant set — pixel-identical.
        const skyCache = {}
        const skyFor = (trk) => skyCache[trk.id] || (skyCache[trk.id] = {
            gradTop: pack(trk.sky.gradTop), gradBot: pack(trk.sky.gradBot),
            mtnRim: pack(trk.sky.mtnRim), mtnA: pack(trk.sky.mtnA), mtnB: pack(trk.sky.mtnB),
            mtnC: pack(trk.sky.mtnC), mtnD: pack(trk.sky.mtnD), mtnBase: pack(trk.sky.mtnBase),
            cloud: pack(trk.sky.cloud), cloudHi: pack(shadeHex(trk.sky.cloud, 1.16)), cloudLo: pack(shadeHex(trk.sky.cloud, 0.8)),
            standRoof: pack(trk.sky.standRoof), standTrim: pack(trk.sky.standTrim),
            standBeam: pack(trk.sky.standBeam), standGold: pack(trk.sky.standGold),
            standBlue: pack(trk.sky.standBlue), standSkin: pack(trk.sky.standSkin),
            standBase: pack(trk.sky.standBase),
        })
        let spal = skyFor(COURSES[0])
        const sky = buildSky()
        const S = buildSprites()
        // the grandstand band's crowd: a structured seat pattern — a roof
        // line, a red trim, a dark beam, a support stripe every 14 columns —
        // with seat dots at a fixed grid (never noise). Addressed by world
        // heading + depth so it scrolls with the stand (no Math.random).
        const standPixel = (wx, dy) => {
            if (dy === 0) return spal.standRoof        // the roof top (palindrome, #7097)
            if (dy === 1) return spal.standTrim        // the red roof trim
            if (dy === 2) return spal.standBeam        // the dark beam under the roof
            if ((wx % 14) === 13) return spal.standBeam // a vertical support
            // the crowd: alternating seat rows on the dark base, dots at a
            // fixed 6px grid — a plain crowd, not TV static
            if ((dy % 3) === 1 && (wx % 6) === 1) return spal.standGold // a gold seat
            if ((dy % 3) === 2 && (wx % 6) === 4) return spal.standBlue // a light-blue seat
            if ((dy % 2) === 0 && (wx % 12) === 8) return spal.standSkin // a skin-tone seat
            return spal.standBase // the base crowd shade
        }
        const g = makeGame()
        // #1473: production-safe feedback state — the world is FIXED (rnd=0
        // across the whole title: one authored track, items by standing on a
        // fixed cycle, scripted CPU; the screen jitter is a pure function of
        // the tick), so there is no seed to fake — {tick,score,done} pinpoints
        // a run, score = the player's standing (1 = checkered flag first).
        exposeFeedbackState(() => ({ tick: g.tick, score: g.karts[0].place, done: !!g.end }))
        gameRef.current = g
        const keys = keysRef.current
        const st = { screen: 'attract', endT: 0, course: 0, driver: 0, mode: 'gp', ttNew: -1 } // #11343/#11165: course 0 = MARIO CIRCUIT, 1 = DONUT PLAINS 1, 2 = GHOST VALLEY 1 — #11384: driver 0 = MARIO, the shipped baseline — #11430: mode 'gp' | 'tt', ttNew = the board row this run just took (-1 = none)
        screenRef.current = 'attract'

        // best-lap persistence: the renderer's memory, never the sim's
        // (determinism in Node stays hash-for-hash; this only decorates)
        // Engine classes keep their OWN boards (#11165 item 2): a 50cc lap
        // is not a 150cc lap. One key holds { best: {cc: ticks}, top: {cc:
        // [ticks]} }; the pre-class keys (bestLap / topLaps) migrate into
        // the 100cc column on first read — the cabinet remembers what it
        // remembered.
        const TIMES_KEY = 'arcade.kart.classTimes'
        const GHOST_KEY = 'arcade.kart.ghost'
        const readTimes = () => {
            try {
                const t = JSON.parse(localStorage.getItem(TIMES_KEY) || 'null')
                if (t && typeof t === 'object') return { best: t.best || {}, top: t.top || {} }
            } catch { /* corrupt: fall through to the migration */ }
            let best = {}, top = {}
            try {
                const b = Number(localStorage.getItem('arcade.kart.bestLap')) || 0
                if (b > 0) best = { 1: b }
                const t = JSON.parse(localStorage.getItem('arcade.kart.topLaps') || '[]')
                if (Array.isArray(t)) {
                    const v = t.filter((x) => Number.isFinite(x) && x > 0).sort((a, b2) => a - b2).slice(0, 3)
                    if (v.length) top = { 1: v }
                }
            } catch { /* private mode: session-only */ }
            return { best, top }
        }
        const times = readTimes()
        const saveTimes = () => { try { localStorage.setItem(TIMES_KEY, JSON.stringify(times)) } catch { /* private mode: session-only */ } }
        st.cc = 1 // the shipped class — also what a phone with no selector races
        const loadBoard = () => {
            st.best = times.best[st.cc] || 0
            st.top = Array.isArray(times.top[st.cc]) ? [...times.top[st.cc]] : []
        }
        loadBoard()
        // TIME TRIAL records (#11430): the cart's top-five board — the
        // original shows the top five times per course, and this shelf keeps
        // the #11165 item 2 law with it: a 50cc run is not a 150cc run, so
        // the board is per ENGINE CLASS and per course. One key holds
        // { [cc]: { [courseName]: [ticks, ...up to 5] } }; renderer's memory,
        // never the sim's (determinism in Node stays hash-for-hash).
        const TT_KEY = 'arcade.kart.ttRecords'
        const readTT = () => {
            try {
                const t = JSON.parse(localStorage.getItem(TT_KEY) || 'null')
                if (t && typeof t === 'object') return t
            } catch { /* corrupt: a fresh board */ }
            return {}
        }
        const ttRecs = readTT()
        const saveTT = () => { try { localStorage.setItem(TT_KEY, JSON.stringify(ttRecs)) } catch { /* private mode: session-only */ } }
        const ttBoard = (cc, courseName) => {
            const col = ttRecs[cc]; const l = col && col[courseName]
            return Array.isArray(l) ? l.slice(0, 5) : []
        }
        // bank a finished TIME TRIAL time: returns the board row it took
        // (0-4, the fresh-run flag for the end card) or -1 when the run
        // stays out of the top five.
        const ttRecord = (ticks, cc, courseName) => {
            if (!(ticks > 0)) return -1
            const col = ttRecs[cc] || (ttRecs[cc] = {})
            const list = Array.isArray(col[courseName]) ? [...col[courseName]] : []
            let i = list.findIndex((t) => t > ticks)
            if (i < 0) i = list.length
            if (i >= 5) return -1
            list.splice(i, 0, ticks)
            col[courseName] = list.slice(0, 5)
            saveTT()
            return i
        }
        // the ghost: the certified GP line as a phantom — a second, pure
        // instance of the SAME machine stepped in lockstep, rendered
        // semi-transparent. It lives in its own world, so it can never
        // bump the player or be bumped, take items, or touch the sim that
        // decides who wins the real race.
        st.ghost = (() => { try { return localStorage.getItem(GHOST_KEY) === '1' } catch { return false } })()
        let gGhost = null

        let raf = 0; let acc = 0; let last = performance.now()
        let camA = g.karts[0].a
        let camB = camA // #11411 MATCH RACE: the right seat's chase camera
        let shake = 0

        const sfx = (evs, live) => {
            if (!live) return
            for (const ev of evs) {
                if (ev.e === 'count') audioController.playTone(660, 0.12, 'square', 0.12)
                if (ev.e === 'go') {
                    // #11165 item 8 — the course bed drops at GO (the
                    // CometDriftHD seam): the race is live, the tune is live.
                    audioController.playSweep(440, 880, 0.4, 'square', 0.14)
                    // #11411 per-course tunes: the selected course's own bed
                    // drops at GO (track.js bed/bedStep) — MARIO CIRCUIT rides
                    // the shipped mkcourse, DONUT the plains bounce, GHOST the
                    // night-valley descent, BOWSER the E-Phrygian keep.
                    audioController.startMusic(COURSES[st.course].bed)
                    audioController.setMusicLevel(1)
                }
                if (ev.e === 'pickup') {
                    // #7046 gap 4 — the item pickup is a small arpeggio, not a
                    // lone tone: the banana (triangle) and the two arcade items
                    // (square) read as three different sounds. The red shell
                    // (#11170) adds a fourth: the same square family, pitched
                    // higher and sharper than the green shell's — the pursuit
                    // weapon announces itself. The starman (#11179) adds a
                    // fifth, the highest voice of all — invincibility
                    // announces itself from above the pack. The lightning
                    // (#11165 item 1) zigzags: a jagged up-down arpeggio in
                    // the same square family, topping out below the star's
                    // 2093 so the star keeps the highest voice of all.
                    const seq = { mushroom: [784, 988, 1318], shell: [660, 880, 1174], redshell: [988, 1244, 1480], star: [1046, 1318, 1568, 2093], lightning: [1568, 1046, 1864, 1244], feather: [1244, 1568, 1976], banana: [620, 830, 1040], coin: [1046, 1318, 1760], boo: [988, 830, 660] }[ev.item] || [740]
                    const type = ev.item === 'banana' ? 'triangle' : 'square'
                    seq.forEach((f, i) => audioController.playTone(f, 0.11, type, 0.12, i * 0.055))
                }
                if (ev.e === 'shell') audioController.playSweep(1000, 220, 0.18, 'sawtooth', 0.12)
                if (ev.e === 'redshell') audioController.playSweep(1500, 320, 0.16, 'sawtooth', 0.12)
                // the starman (#11179): the launch is a rising shimmer with a
                // held high note over it; the grass cancel is the fall away.
                if (ev.e === 'star') { audioController.playSweep(700, 2600, 0.4, 'square', 0.13); audioController.playTone(2093, 0.3, 'square', 0.1, 0.34) }
                if (ev.e === 'staroff') audioController.playSweep(1400, 260, 0.22, 'sawtooth', 0.1)
                // the lightning (#11165 item 1): the launch is a sky-crack —
                // a falling sawtooth under a noise burst. The star rose; the
                // lightning falls on the pack.
                if (ev.e === 'lightning') { audioController.playSweep(2200, 180, 0.5, 'sawtooth', 0.14); audioController.playNoise(0.3, 0.16) }
                // the feather (#11165 item 1): the launch is a spring — a
                // quick rising square under a held high note, the pop's
                // blip (#7087) stretched into a leap.
                if (ev.e === 'feather') { audioController.playSweep(380, 1700, 0.24, 'square', 0.12); audioController.playTone(1568, 0.26, 'square', 0.09, 0.26) }
                if (ev.e === 'banana') audioController.playNoise(0.08, 0.1)
                if (ev.e === 'boost') audioController.playSweep(300, 1100, 0.4, 'square', 0.12)
                if (ev.e === 'rocket') audioController.playSweep(200, 1200, 0.5, 'sawtooth', 0.14)
                if (ev.e === 'dash') audioController.playSweep(500, 1400, 0.22, 'triangle', 0.1)
                // the purse (#13249): a short high blip at pickup — the coin's
                // own voice, PLAYER-only like the rest of the mix.
                if (ev.e === 'coin' && ev.who === 'PLAYER') audioController.playTone(1568, 0.05, 'square', 0.06)
                // the coin item's dispenser (#13434): a two-note gold chime —
                // the course blip's own family, doubled and held a beat longer
                // (the gift announces itself; the star keeps the highest voice).
                if (ev.e === 'coinItem' && ev.who === 'PLAYER') { audioController.playTone(1568, 0.07, 'square', 0.09); audioController.playTone(1976, 0.11, 'square', 0.09, 0.08) }
                // the character weapons' own voices (#13434 gap 2): a CPU's
                // fire is a low sweep — the shot leaving the cart (thrown
                // rides higher than laid); the ghost's theft is a falling
                // glide, the stolen item landing a tone below; the poison's
                // shrink and cure ride the lightning family's down/up shape.
                // A weapon's own crash is the spin event's noise above.
                if (ev.e === 'weapon') audioController.playSweep(ev.thrown ? 880 : 520, 260, 0.13, 'sawtooth', 0.07)
                if (ev.e === 'boo' && ev.who === 'PLAYER') { audioController.playSweep(1300, 420, 0.22, 'sine', 0.1); if (ev.stole) audioController.playTone(392, 0.12, 'sine', 0.08, 0.16) }
                if (ev.e === 'shrink' && ev.who === 'PLAYER') audioController.playSweep(740, 240, 0.24, 'square', 0.1)
                if (ev.e === 'cure' && ev.who === 'PLAYER') audioController.playSweep(370, 1100, 0.2, 'square', 0.09)
                // the castle's stage 2 (#11411): the zipper's hotter chirp
                // above the dash's, and the Thwomp's landing thud — the
                // castle's own voice (an ambient event: the block slams on
                // its clock whether or not a kart is under it, the dash
                // precedent carries no who-gate either).
                if (ev.e === 'zip') audioController.playSweep(700, 1900, 0.18, 'triangle', 0.09)
                if (ev.e === 'thwompland') { audioController.playNoise(0.14, 0.2); audioController.playSweep(150, 55, 0.28, 'square', 0.1) }
                // mini-turbo release (#7045): the charge pays off with a
                // rising square chirp — orange shorter, blue longer and
                // louder, plus a small kick of shake on the blue only
                if (ev.e === 'mini' && ev.who === 'PLAYER') {
                    if (ev.lvl === 2) { audioController.playSweep(700, 1700, 0.4, 'square', 0.12); shake = Math.max(shake, 8) }
                    else audioController.playSweep(500, 1200, 0.28, 'square', 0.1)
                }
                // #7087 — the release pop: a short upward blip as the kart
                // leaves the ground, a soft thud as it lands
                if (ev.e === 'hop' && ev.who === 'PLAYER') audioController.playSweep(300, 900, 0.09, 'square', 0.06)
                // the ramp's launch (#11411 stage 3): a rising sweep under the
                // lip — the landing reuses the pop's own 'land' noise.
                if (ev.e === 'launch' && ev.who === 'PLAYER') audioController.playSweep(220, 980, 0.16, 'square', 0.09)
                if (ev.e === 'land' && ev.who === 'PLAYER') audioController.playNoise(0.05, 0.07)
                // the feather's landing (#11165 item 1): the pop's soft
                // thud, a shade heavier — the leap lands, not the hop.
                if (ev.e === 'featherland' && ev.who === 'PLAYER') audioController.playNoise(0.07, 0.09)
                if (ev.e === 'spin' && ev.who === 'PLAYER') { audioController.playNoise(0.35, 0.18); shake = 26; rumble(300, 1) }
                // BALLOON BATTLE (#11411): the pop is the battle's heartbeat —
                // your own pop is a heavy burst with a shake; a rival's pop is
                // a lighter blip under the noise floor. The out event is the
                // bigger burst: the kart leaving the arena.
                if (ev.e === 'pop' && ev.who === 'PLAYER') { audioController.playNoise(0.22, 0.16); audioController.playSweep(900, 220, 0.16, 'square', 0.12); shake = 16; rumble(200, 0.8) }
                if (ev.e === 'pop' && ev.who !== 'PLAYER') audioController.playTone(660, 0.06, 'square', 0.045)
                if (ev.e === 'out') { audioController.playSweep(1200, 150, 0.3, 'square', 0.13); audioController.playNoise(0.25, 0.2) }
                // the gopher's two moments (#11411): the grab is a downward
                // squeak with a dirt scuffle; the throw-off is an upward pop.
                if (ev.e === 'gopheron' && ev.who === 'PLAYER') { audioController.playSweep(1300, 480, 0.12, 'square', 0.1); audioController.playNoise(0.06, 0.08) }
                if (ev.e === 'gopheroff' && ev.who === 'PLAYER') { audioController.playSweep(380, 1350, 0.14, 'square', 0.11); audioController.playTone(1568, 0.1, 'square', 0.07, 0.1) }
                if (ev.e === 'bump' && ev.who === 'PLAYER') { audioController.playNoise(0.12, 0.15); shake = 10; rumble(100, 0.4) }
                if (ev.e === 'lap' && ev.who === 'PLAYER') { audioController.playTone(880, 0.1, 'square', 0.12); audioController.playTone(1320, 0.1, 'square', 0.08) }
                if (ev.e === 'end') {
                    // #13429: the sting rides the seat that WON it — MATCH
                    // reads the human who crossed first (the end card says the
                    // same), solo reads the event's own place as shipped.
                    const fin2 = g.twoP && g.karts[1].finished && (!g.karts[0].finished || g.karts[1].finishT < g.karts[0].finishT)
                    const wonPlace = fin2 ? g.karts[1].place : ev.place
                    if (wonPlace === 1) {
                        // #7046 gap 5 — the finish sting: the stock fanfare
                        // stays untouched; the win stacks a rising sweep, a
                        // lingering 1568 Hz note and a low rumble on top, win
                        // only. The loss path falls through to playDeath unchanged.
                        audioController.playFanfare()
                        audioController.playSweep(440, 1760, 0.9, 'triangle', 0.16, null, 0.05)
                        audioController.playTone(1568, 0.4, 'square', 0.14, 0.75)
                        rumble(500, 0.8)
                    } else audioController.playDeath()
                }
            }
        }

        const project = (wx, wy) => {
            const dx = wx - g.karts[0].x; const dy = wy - g.karts[0].y
            const ca = Math.cos(camA); const sa = Math.sin(camA)
            const f = dx * ca + dy * sa
            const l = dx * -sa + dy * ca
            return { f, l }
        }

        const raster = () => {
            const p = g.karts[0]
            const ca = Math.cos(camA); const sa = Math.sin(camA)
            const cx = p.x - ca * BACK; const cy = p.y - sa * BACK
            const aN = ((camA / (Math.PI * 2)) * 512) % 512
            const cA = ((camA / (Math.PI * 2)) * 256 * 1.6 + g.tick * 0.04) % 256
            for (let y = 0; y < HORIZON; y++) {
                const t = y / HORIZON
                // #11411: the sky gradient is the course's own pair of
                // colors (track.js sky tables), lerped row by row — the old
                // constants were exactly SKY_DAY's gradTop/gradBot, so
                // MARIO CIRCUIT is unchanged to the pixel.
                const gt = spal.gradTop; const gb = spal.gradBot
                const sr = (gt & 0xff) + ((((gb & 0xff) - (gt & 0xff)) * t) | 0)
                const sg = ((gt >> 8) & 0xff) + ((((gb >> 8) & 0xff) - ((gt >> 8) & 0xff)) * t | 0)
                const sb = ((gt >> 16) & 0xff) + ((((gb >> 16) & 0xff) - ((gt >> 16) & 0xff)) * t | 0)
                const row = sr | (sg << 8) | (sb << 16) | 0xff000000
                let o = y * W
                for (let x = 0; x < W; x++) {
                    const wx = (x + aN | 0) & 511
                    const sh = sky.stand[wx]
                    if (sh > 0.5 && y >= HORIZON - sh) { px[o++] = standPixel(wx, y - (HORIZON - sh)); continue }
                    const mh = sky.mtn[wx]
                    if (y > HORIZON - mh) {
                        // strata beds with a per-column ripple (#8149): the
                        // mass was two flat tones filling a third of the
                        // frame; the beds step down the SNES brown ramp and
                        // the ripple keeps them from reading as ruled lines.
                        const d = y - (HORIZON - mh)
                        const rp = (Math.imul((wx + 1) >> 2, 2654435761) >>> 29) & 3
                        px[o++] = d < 2 ? spal.mtnRim
                            : d > mh - 3 ? spal.mtnBase
                            : d < 5 + rp ? spal.mtnA
                            : d < 12 + (rp & 1) ? spal.mtnB
                            : d < 26 + rp ? spal.mtnC
                            : spal.mtnD
                        continue
                    }
                    // #12566: the cloud mask carries 3 shade levels now (lit
                    // crown / body / shaded belly) — the bank reads as a
                    // volume, not a flat white sticker.
                    const cv = y < 60 ? sky.cloud[((y * 256) + ((x + cA) & 255)) | 0] : 0
                    if (cv) { px[o++] = cv === 1 ? spal.cloudHi : cv === 3 ? spal.cloudLo : spal.cloud; continue }
                    px[o++] = row
                }
            }
            for (let y = HORIZON; y < PLAY_H; y++) {
                const dd = (CAM_H * PP) / (y - HORIZON + 0.6)
                const dl = dd / PP
                const fr = dd > 2200 ? Math.min(0.8, (dd - 2200) / 1400) : 0
                // #8172: the fog band was one flat colour where the ridge now
                // beds. The saturated rows lift to a paler second haze step
                // (FOG_C2) and every fogged cell carries a ±6 ripple dither,
                // so the band reads as shallow-water grain under the strata
                // instead of a filled rect.
                const deep = dd > 4300
                const frE = deep ? 0.92 : fr
                const cosd = ca * dd; const sind = sa * dd
                let wx = cx + cosd + sa * (W / 2) * dl
                let wy = cy + sind - ca * (W / 2) * dl
                const stepX = -sa * dl; const stepY = ca * dl
                let o = y * W
                if (fr > 0) {
                    const fc0 = FOG_C[0] + (deep ? FOG_C2[0] - FOG_C[0] : 0)
                    const fc1 = FOG_C[1] + (deep ? FOG_C2[1] - FOG_C[1] : 0)
                    const fc2 = FOG_C[2] + (deep ? FOG_C2[2] - FOG_C[2] : 0)
                    for (let x = 0; x < W; x++) {
                        // #9106: torus-wrap into the 2048² ground (TX/TY are
                        // powers of two, so & is the modulo). buildGround fills
                        // every texel, so a wrapped sample always lands on
                        // painted grass or road. The old OOB fallback 0xff30a028
                        // was packed as 0xAARRGGBB into an 0xAABBGGRR buffer —
                        // it decoded to (40,160,48), the grass R↔B-swapped, and
                        // slabbed a flat off-palette tone over 23% of the frame
                        // wherever the far fan left the texture.
                        const c = gnd[(((wy | 0) & (TY - 1)) * TX) + ((wx | 0) & (TX - 1))]
                        const r = c & 255; const gg = (c >> 8) & 255; const b = (c >> 16) & 255
                        // shallow-water grain: a slow world-space ripple nudges
                        // the haze target a couple of levels so the band breathes
                        // like water under the ridge instead of sitting flat.
                        // The frequency is low enough that the far band's big
                        // world-steps stay smooth instead of aliasing to noise.
                        const gr = Math.sin(wx * 0.03 + y * 0.45) * 6
                        px[o++] = ((r + (fc0 + gr - r) * frE) | 0) | (((gg + (fc1 + gr - gg) * frE) | 0) << 8) | (((b + (fc2 + gr - b) * frE) | 0) << 16) | 0xff000000
                        wx += stepX; wy += stepY
                    }
                } else {
                    for (let x = 0; x < W; x++) {
                        px[o++] = gnd[(((wy | 0) & (TY - 1)) * TX) + ((wx | 0) & (TX - 1))] // #9106: wrapped, see above
                        wx += stepX; wy += stepY
                    }
                }
            }
            // #11411: the blit carries viewOX — putImageData ignores ctx
            // transforms, so the split screen's right half blits at its own
            // x. Solo keeps viewOX 0: the shipped pixels, byte-identical.
            ctx.putImageData(frame, viewOX, 0)
        }

        const drawSprites = () => {
            ctx.save()
            ctx.beginPath(); ctx.rect(0, 0, W, PLAY_H); ctx.clip()
            const items = []
            // #11384 stage 2 — the grid tableau. The chase projection cannot
            // show the starting field: a kart projects below the frame inside
            // ~234 px (sy = HORIZON + CAM_H*PP/f), and the grid band rides a
            // curve, so the rows' lateral spread (|l| up to 366 px) throws the
            // front rows off the sides as well — at GO the field of eight was
            // literally invisible. The 1992 cart's answer is a frontal grid
            // view at the start; ours is an orthographic card for the count:
            // eight karts in two staggered columns along the band, faded out
            // over the first 45 ticks of the race as the field launches into
            // the projection view. Draw-only: no sim state, no stream touched.
            const tabAge = g.phase === 'count' ? -1 : g.tick - g.karts[0].lapStart
            const tab = tabAge < 0 ? 1 : tabAge < 45 ? 1 - tabAge / 45 : 0
            // the lightning's shrink (#11165 item 1): a struck kart's sprite
            // box takes lightShrink — the bottom stays on its ground
            // projection (sy), so the kart reads as smaller, not as floating.
            if (tab <= 0) for (const k of g.karts.slice(1)) { if (k.out) continue; const sf = k.steerVis < 0 ? 0 : k.steerVis > 0 ? 2 : 1; const shrunk = k.smallT > 0 ? CFG.lightShrink : 1; items.push({ x: k.x, y: k.y, a: k.a, img: S[k.color][sf][(k.anim >> 2) & 1], w: KART.w * shrunk, h: KART.h * shrunk, o: k, ghost: k.booT > 0 }) }
            // the ghost races in its own world and vanishes at its own
            // finish line — a finished phantom would freeze mid-track
            if (gGhost && !gGhost.end) {
                const G = gGhost.karts[0]
                items.push({ x: G.x, y: G.y, a: G.a, img: S.mario[1][0], w: KART.w, h: KART.h, o: G, ghost: true })
            }
            for (const b of g.bananas) items.push({ x: b.x, y: b.y, a: 0, img: S.banana, w: 26, h: 20 })
            for (const s of g.shells) items.push({ x: s.x, y: s.y, a: s.a, img: s.red ? S.redshell : S.shell, w: 30, h: 26 })
            for (const b of g.boxes) if (!b.taken) items.push({ x: b.x, y: b.y, a: 0, img: S.box, w: 40, h: 40, bob: true })
            // the gold (#13249): the cart's course resource rides the road —
            // a bob like the boxes' idle weight-shift, one sprite per coin.
            // Render-only: the sim's coins() owns the law, the stream untouched.
            for (const c of g.coins) if (!c.taken) items.push({ x: c.x, y: c.y, a: 0, img: S.coin, w: 22, h: 22, bob: true })
            // gophers (#11411): a waiting burrower stands on the asphalt —
            // the bob reads as idle weight-shifting; a rider is drawn on the
            // kart below. Render-only: the sim's gophersStep() owns the law.
            for (const gp of g.gophers) if (gp.state === 'lurk' && gp.cd === 0) items.push({ x: gp.x, y: gp.y, a: 0, img: S.gopher, w: 26, h: 22, bob: true })
            // the character weapons (#13434 gap 2): the CPU arsenal on the
            // asphalt — BOWSER's curl, YOSHI's egg, the poison's cap. The
            // thrown forms ride their heading (the fireball's arc reads as
            // the sprite's own rotation); the egg's little hops are
            // render-only chrome (the sim's egg simply sits); a newborn
            // weapon is still in the firer's hands (the grace window) and
            // draws faded until it leaves. Render-only: weaponsStep owns
            // the law.
            for (const w of g.weapons) {
                const wi = w.kind === 'fireball' ? [S.fireball, 18, 18] : w.kind === 'egg' ? [S.egg, 20, 24] : [S.poison, 22, 20]
                const hop = w.kind === 'egg' && w.thrown ? Math.abs(Math.sin(w.life * 0.4)) * 5 : 0
                items.push({ x: w.x, y: w.y, a: w.thrown ? w.a : 0, img: wi[0], w: wi[1], h: wi[2], liftPx: hop, ghost: w.grace > 0 })
            }
            // Thwomps (#11411 stage 2): the keep's hammering stone — the block
            // hangs over the track and slams on the sim's own clock
            // (thwompCycle, a pure function of g.tick + phase, so a replayed
            // attract demo slams identically). The shadow rides the asphalt
            // and shrinks with the drop — the hop's own law (#7087).
            for (const tw of g.trk.THWOMPS || []) {
                const cyc = thwompCycle(g.tick, tw.phase, tw.period)
                items.push({ x: tw.x, y: tw.y, a: 0, img: S.thwomp, w: 84, h: 84, liftPx: (1 - cyc.drop) * 130 })
            }
            // trees stay true road sprites at a believable size; the
            // grandstands are no longer grass-standing cards but the far
            // skyline in the parallax background band (raster). The castle
            // course's colonnade (#11411 stage 1) rides the same slot:
            // pillars instead of trees outside the barrier.
            for (const sc of g.trk.SCENERY) {
                if (sc.kind === 'tree') items.push({ x: sc.x, y: sc.y, a: 0, img: S.tree, w: 70, h: 96 })
                else if (sc.kind === 'pillar') items.push({ x: sc.x, y: sc.y, a: 0, img: S.pillar, w: 70, h: 96 })
            }
            const s0 = g.trk.pts[0]
            items.push({ x: s0.x + 120, y: s0.y - 25, a: 0, img: S.gantry, w: 120, h: 120 })
            for (const it of items) {
                const pr = project(it.x, it.y)
                if (pr.f < 30 || pr.f > 2600) continue
                const s = PP / pr.f
                const sy = HORIZON + CAM_H * s
                const sx = W / 2 + pr.l * s
                // size is 1/f, but never wider than a third of the
                // canvas: a 300px cap on a 256-ish backing store let the
                // kart, the trees and the boxes swallow the frame. Scale
                // is capped by the same 1/f law, just to the frame's
                // own edge, preserving the sprite's aspect ratio.
                const capW = Math.round(W * 0.34); const capH = Math.round(H * 0.40)
                const k = Math.min(s * 0.9, capW / it.w, capH / it.h)
                const w = it.w * k; const h = it.h * k
                const bob = it.bob ? Math.sin(g.tick * 0.1 + it.x) * 3 * s : 0
                // the release pop (#7087): a hopping kart lifts off its
                // ground contact point along the sim's sine arc; the shadow
                // stays on the road and shrinks with height, so the pop
                // reads as air, not as a slide.
                const air = it.o && it.o.hopT > 0 ? Math.sin(Math.PI * (1 - it.o.hopT / CFG.hopDur)) : 0
                // the feather's leap (#11165 item 1): the pop's own sine law
                // at more than twice the height — a pure function of
                // featherT, so a replayed demo leaps identically. The shadow
                // reads the higher of the two arcs.
                const fa = it.o && it.o.featherT > 0 ? Math.sin(Math.PI * (1 - it.o.featherT / CFG.featherDur)) : 0
                // the ramp's arc (#11411 stage 3): the hop family's sine law
                // at the wedge's own height — a pure function of airT, so a
                // replayed demo launches identically.
                const ra = it.o && it.o.airT > 0 ? Math.sin(Math.PI * (1 - it.o.airT / CFG.rampDur)) : 0
                const airAll = Math.max(air, fa, ra)
                // the Thwomp's hover (#11411 stage 2): the block's own lift,
                // in world pixels like the hop's — the shadow law below shrinks
                // it with the drop, the pop's own read (air, not a slide).
                const lift = air * CFG.hopH * s + fa * CFG.featherH * s + ra * CFG.rampH * s + (it.liftPx || 0) * s
                if (sx + w < 0 || sx - w > W) continue
                const ga = it.ghost ? 0.45 : 1
                const twF = it.liftPx ? 1 - (it.liftPx / 130) * 0.5 : 1
                ctx.globalAlpha = 0.25 * ga * (1 - airAll * 0.5) * twF
                ctx.fillStyle = '#000'
                const shW = w * (1 - airAll * 0.35) * twF
                ctx.fillRect(sx - shW / 2, sy - 3 * s, shW, 6 * s)
                ctx.globalAlpha = ga
                ctx.save()
                ctx.translate(sx, sy - h / 2 + bob - lift)
                if (it.o) ctx.rotate(it.o.a - camA)
                ctx.drawImage(it.img, -w / 2, -h / 2, w, h)
                if (it.o && it.o.starT > 0) {
                    // the star aura on a rival too (#11179): the same
                    // tick-driven language as the player's — a flickering
                    // halo and one orbiting sparkle, a pure function of
                    // g.tick, so a replayed demo glows identically.
                    const halo = (g.tick >> 2) % 3
                    const flick = halo === 0 ? 0.18 : 0
                    const col = halo === 1 ? SNES.kerbWhite : SNES.dash
                    ctx.globalAlpha = 0.14 + flick
                    ctx.fillStyle = col
                    ctx.beginPath(); ctx.ellipse(0, 0, w * 0.56, h * 0.64, 0, 0, 7); ctx.fill()
                    ctx.globalAlpha = 0.2 + flick
                    ctx.beginPath(); ctx.ellipse(0, 0, w * 0.38, h * 0.44, 0, 0, 7); ctx.fill()
                    ctx.globalAlpha = ga
                    const sa = g.tick * 0.13
                    ctx.drawImage(S.star, Math.cos(sa) * w * 0.55 - 4, Math.sin(sa) * h * 0.55 - 4, 8, 8)
                }
                if (it.o && it.o.gopherOn) {
                    // the rider (#11411): perched on the helmet, bobbing on
                    // the tick's own clock — a pure function of g.tick, so a
                    // replayed demo shakes identically. The kart leans under
                    // the weight via the sim's drag; the sprite only rides.
                    const gw = w * 0.36; const gh = gw * (22 / 26)
                    const gb = Math.sin(g.tick * 0.4) * 2 * s
                    ctx.drawImage(S.gopher, -gw / 2, -h / 2 - gh + gb, gw, gh)
                }
                ctx.restore()
            }
            ctx.restore()
            // the grid card while it lives: two staggered columns (lat ±85 at
            // 0.55 scale), row 0 at the top of the band, the player's row at
            // the bottom — the field of eight, seen at the start the way the
            // cart shows it. The player's fixed chase sprite yields to it.
            if (tab > 0) {
                ctx.save()
                ctx.globalAlpha = tab
                const order = [...g.karts].sort((x, y) => x.row - y.row)
                for (const k of order) {
                    const depth = (k.row + 1) * CFG.gridSp
                    // band 100..192: row 0's sprite top (ty-22) lands ON the
                    // horizon, the last shadow stays above PLAY_H — the field
                    // reads on the road, not floating in the sky.
                    const ty = 100 + (depth - CFG.gridSp) * (92 / (7 * CFG.gridSp))
                    const tx = W / 2 + (k.row % 2 ? 1 : -1) * 47
                    ctx.fillStyle = 'rgba(0,0,0,0.25)'
                    ctx.fillRect(tx - 11, ty - 4, 22, 5)
                    ctx.drawImage(S[k.color][1][0], tx - 13, ty - 22, 26, 18)
                }
                ctx.restore()
                return
            }
            const P = g.karts[0]
            const tilt = P.spinT > 0 ? g.tick * 0.32 : P.steerVis * 0.18 + (P.driftT ? P.steerVis * 0.22 : 0)
            const bounce = P.offroad && P.v > 1 ? (g.tick >> 1) % 2 : 0
            // the release pop (#7087): the same arc as the CPU karts at the
            // player's 1:1 scale — the sprite lifts, the shadow stays on
            // the road and shrinks with height.
            const air = P.hopT > 0 ? Math.sin(Math.PI * (1 - P.hopT / CFG.hopDur)) : 0
            // the feather's leap on the player too (#11165 item 1): the same
            // arc law at the player's 1.6 scale; the shadow reads the higher
            // of the two arcs.
            const fa = P.featherT > 0 ? Math.sin(Math.PI * (1 - P.featherT / CFG.featherDur)) : 0
            // the ramp's arc on the player too (#11411 stage 3): the wedge's
            // own sine law at the player's 1.6 scale.
            const ra = P.airT > 0 ? Math.sin(Math.PI * (1 - P.airT / CFG.rampDur)) : 0
            const airAll = Math.max(air, fa, ra)
            const lift = air * CFG.hopH * 1.6 + fa * CFG.featherH * 1.6 + ra * CFG.rampH * 1.6
            ctx.save()
            ctx.translate(W / 2, PLAY_H - 30 + bounce)
            ctx.rotate(tilt)
            // the lightning's shrink on the player too (#11165 item 1): scaled
            // around the ground line PBOT — the sprite shrinks, the shadow
            // shrinks with it, and nobody floats. Pure function of smallT, so
            // a replayed demo shrinks identically.
            if (P.smallT > 0) { ctx.translate(0, PBOT); ctx.scale(CFG.lightShrink, CFG.lightShrink); ctx.translate(0, -PBOT) }
            ctx.fillStyle = `rgba(0,0,0,${(0.3 * (1 - airAll * 0.55)).toFixed(3)})`
            ctx.fillRect(-PW * 0.42 * (1 - airAll * 0.35), PBOT - 4, PW * 0.84 * (1 - airAll * 0.35), 7)
            ctx.translate(0, -lift)
            const sf = P.steerVis < 0 ? 0 : P.steerVis > 0 ? 2 : 1
            const rf = P.v > 0.4 ? (P.anim >> 2) & 1 : 0
            // #11411: the chase sprite is the SEAT's driver — P.color rides
            // the view swap, so the right half draws PLAYER 2's own kart.
            // The default pick is MARIO: the shipped stream's pixels.
            // the ghost's invisibility on the player too (#13434 gap 2):
            // the boo window fades the kart to a wisp — the rivals' ghost
            // flag's own read. Pure function of booT, so a replayed demo
            // ghosts identically.
            if (P.booT > 0) ctx.globalAlpha = 0.45
            ctx.drawImage(S[P.color][sf][rf], -PW / 2, PBOT - PH, PW, PH)
            if (P.booT > 0) ctx.globalAlpha = 1
            if (P.boostT > 0) {
                ctx.fillStyle = (g.tick >> 1) % 2 ? '#f8d800' : '#f85800'
                ctx.fillRect(-PW * 0.3, PBOT - 8, 12, 10 + (g.tick % 6)); ctx.fillRect(PW * 0.3 - 12, PBOT - 8, 12, 10 + ((g.tick + 3) % 6))
            }
            // the star aura (#11179): a flickering gold halo and three
            // orbiting star sparkles while the window lives. Pure function
            // of g.tick — a replayed attract demo glows identically (no
            // Math.random anywhere in the FX layer).
            if (P.starT > 0) {
                const halo = (g.tick >> 2) % 3
                const flick = halo === 0 ? 0.2 : 0
                const col = halo === 1 ? SNES.kerbWhite : SNES.dash
                // two-step falloff: a wide soft pool and a tighter bright
                // core — one flat ellipse read as a muddy disc over the pack
                ctx.globalAlpha = 0.14 + flick
                ctx.fillStyle = col
                ctx.beginPath(); ctx.ellipse(0, PBOT - PH / 2, PW * 0.6, PH * 0.68, 0, 0, 7); ctx.fill()
                ctx.globalAlpha = 0.2 + flick
                ctx.beginPath(); ctx.ellipse(0, PBOT - PH / 2, PW * 0.4, PH * 0.46, 0, 0, 7); ctx.fill()
                ctx.globalAlpha = 1
                for (let i = 0; i < 3; i++) {
                    const a = g.tick * 0.13 + (i * Math.PI * 2) / 3
                    ctx.drawImage(S.star, Math.cos(a) * PW * 0.62 - 6, PBOT - PH / 2 + Math.sin(a) * PH * 0.62 - 6, 12, 12)
                }
            }
            // the charge tell, attached (#8172): while the mini-turbo charges,
            // exhaust flames lick UP off the pipes. The burst flames point
            // down and the playfield clip eats them — an upward lick reads.
            // Tick-flickered, no pool: the flame belongs to the sprite.
            if (P.driftT >= CFG.mt1 && P.v > 1) {
                const cl = P.driftT >= CFG.mt2 ? 2 : 1
                const fl = 7 + cl * 4 + (g.tick % 4) * 2
                const co = cl === 2 ? '#48c8f8' : '#f89020'
                const cc = cl === 2 ? '#a8e8f8' : '#f8d800'
                for (const ex of [-PW * 0.3, PW * 0.3 - 10]) {
                    ctx.fillStyle = co
                    ctx.fillRect(ex, PBOT - 8 - fl, 10, fl)
                    ctx.fillStyle = cc
                    ctx.fillRect(ex + 3, PBOT - 6 - fl, 4, fl - 2)
                }
            }
            ctx.restore()
        }

        // ---- render-only FX: drift sparks + spin-out dust. Renderer
        // memory (like the camera and shake), never the sim — kartcheck
        // stays hash-for-hash. Jitter is a pure function of the tick, so a
        // replayed attract demo jitters identically (no Math.random). ----
        // #13429: the screen-space fx layer is PER-SEAT — each MATCH view
        // paints its own pool from its own kart and its own events; solo runs
        // seat 1's pool exactly as shipped (fx2 idles). Render-only memory,
        // never the sim — kartcheck stays hash-for-hash.
        const makeFx = () => ({ sparks: [], dust: [], sparkTotal: 0, flames: [], confetti: [], skids: [], burstT: 0, flashT: 0, boltT: 0, itemSpinT: 0 })
        const fx = makeFx()
        const fx2 = makeFx()
        const jit = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v) }
        // #13429: fx spawns in VIEW-local x — the seat's own half — so each
        // pool reads at its own seat's centre (solo: W, byte-identical).
        const fxW = () => (g.twoP && viewFrames ? viewFrames[0].width : W)
        // #7046 gap 5 — confetti is frozen at spawn (seeds derived from the
        // tick), then aged purely by frame: no Math.random in the pool.
        const spawnConfetti = (pool) => {
            const confetti = []
            for (let i = 0; i < 38; i++) {
                confetti.push({
                    x: jit(g.tick + i * 1.7) * W,
                    y: 30 + jit(g.tick + i * 3.3) * 40,
                    vx: (jit(g.tick + i * 7.1) - 0.5) * 1.1,
                    vy: 0.55 + jit(g.tick + i * 5.9) * 0.9,
                    seed: jit(g.tick + i * 9.3),
                    life: 85 + Math.round(jit(g.tick + i * 11.7) * 45),
                })
            }
            pool.confetti = confetti
        }
        const fxFromEvents = (evs, live) => {
            if (!live) return
            for (const ev of evs) {
                // #13429: the seat gate — 'PLAYER' rides seat 1's pool, the
                // sim's own 'PLAYER 2' rides seat 2's; a CPU's event rides
                // neither (the shipped law: the fx layer is the humans').
                const pool = ev.who === 'PLAYER' ? fx : ev.who === 'PLAYER 2' ? fx2 : null
                // #7046 gap 1 — the rocket launch: flame burst + screen flash +
                // camera kick. Live only: the attract replay stays quiet.
                if (ev.e === 'rocket' && pool) { pool.burstT = 26; pool.flashT = 16; shake = 14 }
                // the starman (#11179): a gold flash and a small kick at the
                // launch, live-only like the rest of the presentation layer
                if (ev.e === 'star' && pool) { pool.flashT = 12; shake = 8 }
                // the lightning (#11165 item 1): a white crack and a kick —
                // but only when the human feels it, as shooter or as victim:
                // the flash belongs to the one under the sky's verdict, in
                // THAT seat's view (#13429).
                if (ev.e === 'lightning') {
                    const v1 = ev.who === 'PLAYER' || g.karts[0].smallT > 0
                    const v2 = g.twoP && (ev.who === 'PLAYER 2' || g.karts[1].smallT > 0)
                    if (v1) { fx.boltT = 14; shake = 12 }
                    if (v2) { fx2.boltT = 14; shake = 12 }
                }
                // #7046 gap 4 — the pickup layer: the slot springs once per
                // pickup. The slot itself is seat 1's HUD chrome (it reads
                // fx.itemSpinT), so the spring stays P1-keyed; P2's slot
                // spring waits for a later slice.
                if (ev.e === 'pickup' && ev.who === 'PLAYER') { fx.itemSpinT = 16 }
                // #7046 gap 5 — the finish sting: confetti + kick, win only —
                // and #13429: the sting rides the seat that WON it. Solo reads
                // the event's own place (P1 is the only human); MATCH reads the
                // human who crossed first — a P2-first finish with P2 at the
                // flag stings seat 2, P1-first stings seat 1.
                if (ev.e === 'end') {
                    const fin2 = g.twoP && g.karts[1].finished && (!g.karts[0].finished || g.karts[1].finishT < g.karts[0].finishT)
                    const wonPlace = fin2 ? g.karts[1].place : ev.place
                    if (wonPlace === 1) { spawnConfetti(fin2 ? fx2 : fx); shake = 18 }
                }
                // #7087 — the landing puff: the pop's punctuation, dust at
                // the tires the instant the kart touches back down
                if (ev.e === 'land' && pool) {
                    for (let i = 0; i < 6; i++) pool.dust.push({
                        x: fxW() / 2 + (jit(g.tick * 3.7 + i) - 0.5) * 46,
                        y: PLAY_H - 8, vx: (jit(g.tick * 1.9 + i) - 0.5) * 1.7,
                        vy: 0.1 + jit(g.tick * 2.3 + i) * 0.4, life: 14 })
                }
            }
        }
        const clearFx = (pool) => { pool.flames = []; pool.confetti = []; pool.burstT = 0; pool.flashT = 0; pool.boltT = 0; pool.itemSpinT = 0 }
        const stepFx = (pool, P) => {
            if (P.driftT > 0 && P.v > 1) {
                // the charge tell (#7045): pale sparks until the mini-turbo
                // threshold, ORANGE at mt1, BLUE at mt2. The colour is fixed
                // at spawn, so each spark fades at the level it was born at
                const lvl = P.driftT >= CFG.mt2 ? 2 : P.driftT >= CFG.mt1 ? 1 : 0
                const dir = P.steerVis || 1
                const n = lvl === 2 ? 3 : 2
                for (let i = 0; i < n; i++) {
                    const side = i % 2 ? 1 : -1
                    pool.sparks.push({ x: fxW() / 2 + side * 26, y: PLAY_H - 8,
                        vx: -dir * (0.3 + jit(g.tick + i) * 0.7) + side * 0.7,
                        // charged sparks pop UP off the tire instead of
                        // dropping straight out of the playfield clip — the
                        // colour ramp is the readability tell, so it has to
                        // be on screen long enough to read (#7045)
                        vy: lvl ? -0.4 + jit(g.tick * 1.7 + i) * 0.8 : 0.5 + jit(g.tick * 1.7 + i) * 1.3,
                        life: lvl ? 16 : 12,
                        c: lvl === 2 ? '#48c8f8' : lvl === 1 ? '#f89020' : null, sz: lvl === 2 ? 3 : 2 })
                }
                pool.sparkTotal += n
                // skid traces (#8172): every 2nd tick while the drift is on,
                // two marks drop under the rear tires and slide down with the
                // road — the squeal made visible. The tick gate is the only
                // seed, so a replayed attract demo lays the same rubber.
                if (g.tick % 2 === 0) {
                    for (const side of [-1, 1]) {
                        pool.skids.push({ x: fxW() / 2 + side * PW * 0.42, y: PLAY_H - 12,
                            len: 5 + Math.abs(P.steerVis || 0) * 7,
                            vy: 1.6 + P.v * 0.12, life: 22, dir })
                    }
                }
            } else if (P.spinT > 0) {
                for (let i = 0; i < 3; i++) pool.dust.push({ x: fxW() / 2 + (jit(g.tick * 3.1 + i) - 0.5) * 44,
                    y: PLAY_H - 10, vx: (jit(g.tick * 1.3 + i) - 0.5) * 1.3, vy: 0.2 + jit(g.tick * 2.1 + i) * 0.5, life: 18 })
            }
            for (const s of pool.sparks) { s.x += s.vx; s.y += s.vy; s.vy += 0.12; s.life-- }
            pool.sparks = pool.sparks.filter((s) => s.life > 0 && s.y < PLAY_H + 4)
            // skid marks ride the road down, aging out like the dust
            for (const s of pool.skids) { s.y += s.vy; s.life-- }
            pool.skids = pool.skids.filter((s) => s.life > 0 && s.y < PLAY_H + 6)
            if (pool.skids.length > 120) pool.skids.splice(0, pool.skids.length - 120)
            for (const d of pool.dust) { d.x += d.vx; d.y += d.vy; d.life-- }
            pool.dust = pool.dust.filter((d) => d.life > 0)
            if (pool.sparks.length > 160) pool.sparks.splice(0, pool.sparks.length - 160)
            if (pool.dust.length > 120) pool.dust.splice(0, pool.dust.length - 120)
            // #7046 gap 1 — 3 burst flames per frame while the burst window is
            // live (26 frames ≈ 0.43 s), ink-bright at the kart's base
            if (pool.burstT > 0) {
                pool.burstT--
                for (let i = 0; i < 3; i++) {
                    pool.flames.push({
                        x: fxW() / 2 + (jit(g.tick * 1.9 + i * 3.1) - 0.5) * 68,
                        y: PLAY_H - 16,
                        vx: (jit(g.tick * 2.7 + i) - 0.5) * 1.1,
                        vy: 0.8 + jit(g.tick * 3.7 + i * 1.3) * 1.4,
                        w: 6 + Math.round(jit(g.tick * 4.3 + i * 2.9) * 8),
                        life: 14 + Math.round(jit(g.tick * 5.1 + i * 4.7) * 11),
                    })
                }
            }
            if (pool.flashT > 0) pool.flashT--
            if (pool.boltT > 0) pool.boltT--
            if (pool.itemSpinT > 0) pool.itemSpinT--
            for (const f of pool.flames) { f.x += f.vx; f.y += f.vy; f.life-- }
            pool.flames = pool.flames.filter((f) => f.life > 0 && f.y < PLAY_H + 6)
            if (pool.flames.length > 220) pool.flames.splice(0, pool.flames.length - 220)
            // #7046 gap 5 — confetti drifts and wobbles, then ages out
            for (const c of pool.confetti) {
                c.x += c.vx + Math.sin(g.tick * 0.2 + c.seed * 6.28) * 0.6
                c.y += c.vy
                c.life--
            }
            pool.confetti = pool.confetti.filter((c) => c.life > 0 && c.y < PLAY_H - 4)
        }
        const drawLaunchFx = (pool) => {
            // #7046 gap 1 — the launch flash, drawn over the sprites: a soft
            // gold wash decaying over the first 16 frames of the burst — a
            // screen flash, not a star. And the flame burst sprayed from the
            // kart's base over the world (drawn over the kart, so the burst
            // actually reads).
            ctx.save()
            ctx.beginPath(); ctx.rect(0, 0, W, PLAY_H); ctx.clip()
            if (pool.flashT > 0) {
                ctx.globalAlpha = (pool.flashT / 16) * 0.38
                ctx.fillStyle = '#fff2a0'
                ctx.fillRect(0, 0, W, PLAY_H)
            }
            // the lightning's crack (#11165 item 1): a hard WHITE wash over
            // the gold one — the bolt's own named white, not the burst's
            // gold. Sharper and shorter: 14 frames at 0.5, an electric snap.
            if (pool.boltT > 0) {
                ctx.globalAlpha = (pool.boltT / 14) * 0.5
                ctx.fillStyle = SNES.startA
                ctx.fillRect(0, 0, W, PLAY_H)
            }
            for (const f of pool.flames) {
                ctx.globalAlpha = Math.max(0, f.life / 25)
                ctx.fillStyle = f.life > 17 ? '#fff2a0' : f.life > 8 ? '#f8b020' : '#f85800'
                ctx.fillRect(f.x - f.w / 2, f.y, f.w, 12)
            }
            ctx.globalAlpha = 1
            ctx.restore()
        }
        const drawFx = (pool) => {
            ctx.save()
            ctx.beginPath(); ctx.rect(0, 0, W, PLAY_H); ctx.clip()
            // skid traces first — road-level marks under the kart, bending
            // with the steer pose so a long drift arcs like real rubber
            for (const s of pool.skids) {
                ctx.globalAlpha = Math.max(0, s.life / 22) * 0.5
                ctx.strokeStyle = '#2a2a34'
                ctx.lineWidth = 3
                ctx.beginPath()
                ctx.moveTo(s.x, s.y)
                ctx.quadraticCurveTo(s.x - s.dir * s.len * 0.4, s.y + s.len * 0.55, s.x - s.dir * s.len, s.y + s.len)
                ctx.stroke()
            }
            for (const d of pool.dust) {
                ctx.globalAlpha = Math.max(0, d.life / 24) * 0.6
                ctx.fillStyle = '#9a8a68'; ctx.fillRect(d.x, d.y, 3, 3)
            }
            for (const s of pool.sparks) {
                ctx.globalAlpha = Math.min(1, Math.max(0, s.life / 12))
                ctx.fillStyle = s.c || (s.life > 7 ? '#fff2a0' : s.life > 3 ? '#f8b020' : '#f85800')
                ctx.fillRect(s.x, s.y, s.sz || 2, s.sz || 2)
            }
            ctx.globalAlpha = 1
            ctx.restore()
        }
        // #7046 gap 5 — the finish sting: confetti raining over the end panel,
        // clipped to the playfield above the top chrome and the HUD strip.
        // #13429: BOTH seats' pools rain — the panel spans the whole screen,
        // and the winning seat's sting rides its own pool.
        const drawConfetti = () => {
            if (!fx.confetti.length && !fx2.confetti.length) return
            ctx.save()
            ctx.beginPath(); ctx.rect(0, 30, W, PLAY_H - 30); ctx.clip()
            for (const pool of [fx, fx2]) for (const c of pool.confetti) {
                ctx.globalAlpha = 0.55 + 0.4 * Math.sin(g.tick * 0.3 + c.seed * 6.28)
                ctx.fillStyle = ['#f8d800', '#f85800', '#20c020', '#a8c8f8', '#f8f8f8'][Math.floor(c.seed * 5) % 5]
                ctx.fillRect(c.x, c.y, 4, 3)
            }
            ctx.globalAlpha = 1
            ctx.restore()
        }

        // The overhead course map (#13300): the 1992 cart's race HUD carries
        // the course's own overhead map — layout and field positions at a
        // glance. Docked top-right below the chrome band, mirroring the lap
        // panel on the left: the centerline stroked at the asphalt's own
        // width from the world's 2048² data, the start gate in gold where the
        // dash panels sit, and every kart a driver-colored dot — the seat's
        // own kart pulses (the view swaps karts[0], so each seat's pulse is
        // its own). Render-only chrome: the sim's stream never reads the map.
        // Away in TIME TRIAL (the mode's law keeps its HUD minimal — no items,
        // no place chip) and in the COMPACT half-view band (a 128px view has
        // no room — the purse's own compact law).
        const drawCourseMap = () => {
            if (st.screen === 'attract' || st.mode === 'tt' || W < 160) return
            const size = 58; const pad = 4
            const mx = W - size - 2; const my = 32
            ctx.fillStyle = 'rgba(0,0,16,0.85)'
            ctx.fillRect(mx, my, size, size)
            ctx.strokeStyle = '#383848'; ctx.lineWidth = 1
            ctx.strokeRect(mx + 0.5, my + 0.5, size - 1, size - 1)
            const inner = size - pad * 2
            const sc = inner / TX
            const ox = mx + pad; const oy = my + pad
            // the road ribbon — the centerline at the asphalt's own width
            const trk = g.trk
            ctx.strokeStyle = '#a8b8d8'
            ctx.lineWidth = Math.max(3, Math.round(ROAD_R * 2 * sc))
            ctx.lineJoin = 'round'; ctx.lineCap = 'round'
            ctx.beginPath()
            for (let i = 0; i <= trk.N; i += 4) {
                const p = trk.pts[i % trk.N]
                const X = ox + p.x * sc; const Y = oy + p.y * sc
                if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y)
            }
            ctx.closePath(); ctx.stroke()
            ctx.lineJoin = 'miter'; ctx.lineCap = 'butt'
            // the start gate — gold, on the line itself
            const sp = trk.pts[trk.START.i]
            ctx.fillStyle = '#f8d800'
            ctx.fillRect(ox + sp.x * sc - 1.5, oy + sp.y * sc - 1.5, 3, 3)
            // the field — one driver-colored dot per kart, dark-rimmed; the
            // seat's own kart (karts[0] in this view) pulses on the frame clock
            for (const k of g.karts) {
                if (k.out) continue
                const X = Math.min(mx + size - 3, Math.max(mx + 3, ox + k.x * sc))
                const Y = Math.min(my + size - 3, Math.max(my + 3, oy + k.y * sc))
                const r = k.isPlayer ? 2.2 + 0.5 * Math.sin(g.tick * 0.25) : 2.2
                ctx.fillStyle = SNES.outline
                ctx.beginPath(); ctx.arc(X, Y, r + 1, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = DRIVER_COLORS[k.color].col
                ctx.beginPath(); ctx.arc(X, Y, r, 0, Math.PI * 2); ctx.fill()
            }
        }

        const drawHud = () => {
            const P = g.karts[0]
            // chrome clearance (#4490): the ARCADE/FEEDBACK (left) and
            // PAUSE/WATCH (right) strap owns the top band — the lap panel
            // docks below it instead of hiding behind the pills, and the
            // position keeps out of the right-side chrome entirely (the
            // WATCH pill owns the top-right in race). In attract the title
            // band carries the info, so the panel stays withdrawn.
            const inOverlay = st.screen !== 'attract'
            if (inOverlay) {
                ctx.fillStyle = 'rgba(0,0,16,0.85)'
                ctx.fillRect(0, 32, 98, 32)
                ctx.font = 'bold 12px monospace'
                ctx.fillStyle = '#f8f8f8'
                if (st.mode === 'battle') {
                    // BALLOON BATTLE (#11411): the lap panel carries the
                    // battle's own read — the player's balloons, one pip per
                    // balloon, the popped ones dark. The clock keeps its row.
                    ctx.fillText('BALLOONS', 6, 46)
                    for (let i = 0; i < CFG.battleBalloons; i++) {
                        const bx = 74 + i * 9
                        const on = i < P.balloons
                        ctx.fillStyle = on ? '#f85800' : 'rgba(136,152,184,0.35)'
                        ctx.beginPath(); ctx.arc(bx, 42, 3.4, 0, Math.PI * 2); ctx.fill()
                        ctx.fillStyle = on ? '#f8d800' : 'rgba(136,152,184,0.25)'
                        ctx.fillRect(bx - 0.5, 45, 1, 2.5)
                    }
                } else {
                    ctx.fillText(`LAP ${Math.min(P.lap + 1, 5)}/5`, 6, 46)
                }
                // #7004 — the lap clock reads 0:00.00 until GO; it used to count
                // the whole countdown (lapStart is 0 until the race phase sets it)
                // and then snap back to zero the instant GO! painted.
                ctx.fillText(fmtTime(g.phase === 'count' ? 0 : Math.max(0, g.tick - P.lapStart)), 6, 60)
            }
            drawCourseMap()
            ctx.fillStyle = '#101018'; ctx.fillRect(0, PLAY_H, W, H - PLAY_H)
            ctx.fillStyle = '#383848'; ctx.fillRect(0, PLAY_H, W, 2)
            ctx.strokeStyle = '#f8d800'; ctx.lineWidth = 2
            ctx.strokeRect(8, PLAY_H + 6, 34, 16)
            if (P.item) {
                const im = { banana: S.banana, shell: S.shell, redshell: S.redshell, star: S.star, mushroom: S.mushroom, lightning: S.lightning, feather: S.feather, boo: S.boo, tripleshell: S.shell, coin: S.coin }[P.item]
                if (fx.itemSpinT > 0) {
                    // #7046 gap 4 — the slot springs: gold flash behind the icon
                    // and a squash-stretch spin (never Math.random; prog derives
                    // from the frame).
                    const prog = 1 - fx.itemSpinT / 16
                    const sx = Math.max(0.18, Math.abs(Math.cos(prog * Math.PI * 2)))
                    const bob = Math.sin(prog * Math.PI * 4) * 2.2
                    ctx.fillStyle = `rgba(248, 216, 0, ${(0.7 - prog * 0.55).toFixed(3)})`
                    ctx.fillRect(8, PLAY_H + 6, 34, 16)
                    ctx.strokeStyle = '#f8d800'; ctx.lineWidth = 2
                    ctx.strokeRect(8, PLAY_H + 6, 34, 16)
                    ctx.save()
                    ctx.translate(25, PLAY_H + 15 + bob)
                    ctx.scale(sx, 1)
                    ctx.drawImage(im, -15, -10, 30, 20)
                    ctx.restore()
                } else {
                    ctx.drawImage(im, 10, PLAY_H + 5, 30, 20)
                }
                if (P.item === 'tripleshell' && P.triCharges > 0) {
                    // #11165 item 1 — the volley counts down in the slot:
                    // how many shells are still in the hand, the cart's
                    // three-shell read (dark shadow + white face, the
                    // slot's own corner so the icon keeps its centre).
                    ctx.font = 'bold 9px monospace'
                    ctx.textAlign = 'right'
                    ctx.fillStyle = '#101018'
                    ctx.fillText(`×${P.triCharges}`, 41, PLAY_H + 21)
                    ctx.fillStyle = '#f8f8f8'
                    ctx.fillText(`×${P.triCharges}`, 40, PLAY_H + 20)
                    ctx.textAlign = 'left'
                }
            } else {
                // #8152 — an empty slot read as an unfinished frame (thick gold
                // border, nothing inside). A dim gold "?" marks it as a slot
                // waiting for an item, so the chrome reads as complete.
                // #11430: TIME TRIAL fields NO items (no boxes on the course),
                // so the slot stays a bare frame — a "?" would promise a pickup
                // that can never come.
                if (st.mode !== 'tt') {
                    ctx.textAlign = 'center'
                    ctx.fillStyle = 'rgba(248, 216, 0, 0.32)'
                    ctx.font = 'bold 11px monospace'
                    ctx.fillText('?', 25, PLAY_H + 18)
                    ctx.textAlign = 'left'
                }
            }
            // #11411: the half-view band is COMPACT — a 128px view has no room
            // for the 84px bar and the 11px face beside the place chip (solo's
            // full-width band keeps both). The speed drops to a 9px face and
            // the bar stays home in solo only.
            const compact = W < 160
            ctx.fillStyle = '#f8f8f8'; ctx.font = compact ? 'bold 9px monospace' : 'bold 11px monospace'
            ctx.fillText(`${Math.round(P.v * 19.5)} KM/H`, compact ? 46 : 52, PLAY_H + 18)
            // the purse (#13249): the cart's coin readout between the speed and
            // the bar — a gold disc and the count. The field fields no coins in
            // TIME TRIAL (the bare-frame law's own spirit) nor in the arena,
            // and the COMPACT half-view band keeps speed + lap only.
            if (!compact && (st.mode === 'gp' || st.mode === 'match')) {
                ctx.fillStyle = '#f8b800'; ctx.beginPath(); ctx.arc(117, PLAY_H + 14, 5, 0, Math.PI * 2); ctx.fill()
                ctx.strokeStyle = SNES.outline; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(117, PLAY_H + 14, 5, 0, Math.PI * 2); ctx.stroke()
                ctx.fillStyle = '#f8f8f8'
                ctx.fillText(`×${P.coins}`, 125, PLAY_H + 18)
            }
            // position — the bottom strip's right side, beside the speed (SNES
            // SMK's corner readout, docked below the fixed chrome band)
            // #8152 — the readout is measured BEFORE the bar paints: at portrait
            // width (PORT_W 256) the bar's fixed 84px track ran under it and ate
            // the left stem of "5th". The track now clamps to the space left of
            // the readout instead of overlapping it.
            const suff = ['st', 'nd', 'rd', 'th', 'th', 'th', 'th', 'th'][P.place - 1]
            // #11430: TIME TRIAL is the field with the rivals removed — there
            // is no place to read, so the chip stays away and the speed bar
            // owns the corner (the lap panel above still counts the laps).
            const ps = inOverlay && st.mode !== 'tt' ? `${P.place}${suff}` : ''
            ctx.font = compact ? 'bold 12px monospace' : 'bold 16px monospace'
            const psW = inOverlay ? ctx.measureText(ps).width : 0
            const trackW = inOverlay ? Math.min(84, Math.max(28, W - 22 - psW - 150)) : 84
            if (!compact) {
                const barW = Math.round(P.v / (CFG.top + CFG.boostOver) * trackW)
                ctx.fillStyle = '#282838'; ctx.fillRect(150, PLAY_H + 10, trackW, 8)
                ctx.fillStyle = P.boostT > 0 ? '#f8d800' : P.offroad ? '#f85800' : '#20c020'
                ctx.fillRect(150, PLAY_H + 10, barW, 8)
            }
            if (inOverlay) {
                ctx.fillStyle = P.place === 1 ? '#f8d800' : '#f8f8f8'
                ctx.fillText(ps, compact ? W - 6 - psW : W - 10 - psW, PLAY_H + 19)
            }
            // the demo's 3-2-1 runs under the attract band — the 48px overlay
            // would sit on top of the attract messages, so it is play-only
            if (st.screen !== 'attract' && (g.phase === 'count' || (g.phase === 'race' && g.tick - g.karts[0].lapStart < 40))) {
                ctx.textAlign = 'center'
                ctx.font = 'bold 48px monospace'
                ctx.fillStyle = g.phase === 'race' ? '#20e020' : '#f8f8f8'
                // #6997 — the countdown face is 3-2-1 repo-wide: the sim's count
                // events fire [3,2,1] and the attract copy says 3-2-1, but raw
                // ceil(190/60) = 4 flashed a 4 for the first 9 ticks of every
                // race. Clamp to the first announced digit; kartcheck pins both
                // sides of that contract.
                ctx.fillText(g.phase === 'race' ? 'GO!' : String(Math.min(3, Math.ceil(g.count / 60))), W / 2, 120)
                // #11411: the match race teaches its second seat while the
                // countdown runs — the right half's own copy, centred in that
                // view (W is the view's width here).
                if (g.twoP) {
                    ctx.font = 'bold 7px monospace'
                    ctx.fillStyle = '#a8c8f8'
                    ctx.fillText('P2: I GAS · U DRIFT · O ITEM', W / 2, 148)
                }
                ctx.textAlign = 'left'
            }
            // the rider's call to arms (#11411): a gopher aboard, the driver
            // mashes L/R — the prompt blinks on the tick's own clock, the way
            // the GO! face owns the countdown's.
            if (st.screen !== 'attract' && P.gopherOn && g.phase === 'race') {
                ctx.textAlign = 'center'
                ctx.font = 'bold 14px monospace'
                ctx.fillStyle = (g.tick >> 4) % 2 ? '#f8d800' : '#f8f8f8'
                ctx.fillText('SHAKE! L/R', W / 2, 96)
                ctx.textAlign = 'left'
            }
        }

        const drawAttract = () => {
            // the band covers the top-table rows too: the world under them
            // paints gold dash panels, so the BEST row would lose its gold
            // against a live track
            ctx.fillStyle = 'rgba(0,0,0,0.62)'
            ctx.fillRect(0, 30, W, 126)
            ctx.textAlign = 'center'
            ctx.fillStyle = '#e02020'
            ctx.font = 'bold 26px monospace'
            ctx.fillText('SUPER', W / 2 + 2, 56 + 2)
            ctx.fillStyle = '#f8f8f8'
            ctx.fillText('SUPER', W / 2, 56)
            ctx.fillStyle = '#141428'
            ctx.fillText('KART', W / 2 + 1, 84 + 2)
            ctx.fillStyle = '#f8d800'
            ctx.fillText('KART', W / 2, 84)
            // the engine-class selector (#11165 item 2): ←/→ or 1/2/3 pick the
            // class that races when the next key drops the flag. The phone
            // keeps the shipped 100cc — the pad never covered this screen.
            ctx.font = 'bold 8px monospace'
            const engSegs = [['ENGINE  ', '#88a8d8']].concat(
                CCS.map((c, i) => [`${i === st.cc ? '[' : ''}${c.name}${i === st.cc ? ']' : ''}  `, i === st.cc ? '#f8d800' : '#88a8d8']))
            let engW = 0
            for (const [s] of engSegs) engW += ctx.measureText(s).width
            ctx.fillStyle = 'rgba(6, 6, 18, 0.85)'
            ctx.fillRect(W / 2 - engW / 2 - 5, 88, engW + 10, 11)
            ctx.textAlign = 'left'
            let ex = W / 2 - engW / 2
            for (const [s, col] of engSegs) {
                ctx.fillStyle = '#141428'
                ctx.fillText(s, ex + 1, 96 + 1)
                ctx.fillStyle = col
                ctx.fillText(s, ex, 96)
                ex += ctx.measureText(s).width
            }
            ctx.textAlign = 'center'
            // one message at a time, cycling (ART.md rule 6)
            const msgs = ['MARIO CIRCUIT - 5 LAPS', 'X GAS  S BRAKE  ←→ STEER', '←→ OR 1/2/3 PICK ENGINE CLASS', 'Z ITEM  R DRIFT  HOLD X AT 3-2-1 = ROCKET', 'HOLD THE DRIFT - BLUE SPARKS = MINI-TURBO']
            if (st.ghost) msgs.push('GHOST ON - the certified line')
            msgs.push('autopilot demo (its own proven win)')
            // fit-to-band (#10167): the long hints overflowed 256px at 11px and
            // bled off both edges mid-word — a hint you cannot read is not a
            // hint. Step the size down until the message fits the band with a
            // margin; the bank keeps its copy, the band keeps its text.
            const msg = msgs[Math.floor(g.tick / 120) % msgs.length]
            let msize = 11
            ctx.font = `bold ${msize}px monospace`
            while (msize > 8 && ctx.measureText(msg).width > W - 12) {
                msize -= 1
                ctx.font = `bold ${msize}px monospace`
            }
            ctx.fillStyle = '#141428'
            ctx.fillText(msg, W / 2 + 1, 104 + 2)
            ctx.fillStyle = '#a8c8f8'
            ctx.fillText(msg, W / 2, 104)
            // the cabinet's memory: a top-3 table, best in gold
            if (st.top.length) {
                ctx.font = 'bold 8px monospace'
                for (let i = 0; i < st.top.length; i++) {
                    ctx.fillStyle = '#141428'
                    ctx.fillText(i === 0 ? `BEST  ${fmtTime(st.top[i])}` : ` #${i + 1}  ${fmtTime(st.top[i])}`, W / 2 + 1, 115 + i * 8 + 1)
                    ctx.fillStyle = i === 0 ? '#f8d800' : '#88a8d8'
                    ctx.fillText(i === 0 ? `BEST  ${fmtTime(st.top[i])}` : ` #${i + 1}  ${fmtTime(st.top[i])}`, W / 2, 115 + i * 8)
                }
            }
            // the pill DOM (pinned bottom 24%, watchphonecheck contract) owns
            // the strip below — dock these lines INSIDE the band, above it
            ctx.font = 'bold 8px monospace'
            // #8152 — the hint line sat on the live track: bright road and the
            // idle karts showed through the 0.62 band under 8px blue type. A
            // hard dark plate gives the line its own clear band (the critique's
            // shadow plate), era-legal like the end panel's.
            const hw = ctx.measureText(WATCH_ATTRACT_HINT).width
            ctx.fillStyle = 'rgba(6, 6, 18, 0.85)'
            ctx.fillRect(W / 2 - hw / 2 - 5, 133, hw + 10, 11)
            ctx.fillStyle = '#141428'
            ctx.fillText(WATCH_ATTRACT_HINT, W / 2 + 1, 141 + 1)
            ctx.fillStyle = '#88a8d8'
            ctx.fillText(WATCH_ATTRACT_HINT, W / 2, 141)
            if ((g.tick >> 5) % 2) {
                ctx.font = 'bold 11px monospace'
                ctx.fillStyle = '#141428'
                ctx.fillText('PRESS ANY KEY / TAP', W / 2 + 1, 153 + 1)
                ctx.fillStyle = '#f8f8f8'
                ctx.fillText('PRESS ANY KEY / TAP', W / 2, 153)
            }
            ctx.textAlign = 'left'
        }

        const drawSelect = () => {
            // #11343: the course select — cards over the live attract
            // world (#11411: four now). ←/→ (or 1/2/3/4) move the gold frame,
            // ENTER races the highlighted course; on a phone a tap on a card
            // races THAT one (tapRef -> cardAt). The demo underneath stays
            // MARIO CIRCUIT — the proven win keeps being the backdrop it
            // always was.
            // the instrument strip is painted by drawHud, which the menu
            // skips — clear it here, because the backing store is never wiped
            // between frames and the last race frame's chrome would otherwise
            // freeze under the cards (the band above stops at the play rows)
            ctx.fillStyle = '#101018'; ctx.fillRect(0, PLAY_H, W, H - PLAY_H)
            ctx.fillStyle = '#383848'; ctx.fillRect(0, PLAY_H, W, 2)
            ctx.fillStyle = 'rgba(0,0,0,0.62)'
            ctx.fillRect(0, 26, W, 172)
            ctx.textAlign = 'center'
            ctx.font = 'bold 16px monospace'
            ctx.fillStyle = '#141428'
            ctx.fillText('SELECT COURSE', W / 2 + 1, 50 + 1)
            ctx.fillStyle = '#f8d800'
            ctx.fillText('SELECT COURSE', W / 2, 50)
            // #11430: the mode strip — GP RACE vs TIME TRIAL. The gold frame
            // marks the mode ENTER (or a course tap) races; TIME TRIAL runs
            // the solo field, the cart's top-five board rides the end card.
            // #11411: MATCH RACE — the third tab; two humans, one keyboard.
            const mrects = modeRects(W)
            ;[['GP RACE', 'gp'], ['TIME TRIAL', 'tt'], ['MATCH RACE', 'match'], ['BATTLE', 'battle']].forEach(([label, m], i) => {
                const rc = mrects[i]
                const on = st.mode === m
                ctx.fillStyle = on ? 'rgba(248,216,0,0.16)' : 'rgba(6,6,18,0.7)'
                ctx.fillRect(rc.x, rc.y, rc.w, rc.h)
                ctx.strokeStyle = on ? '#f8d800' : '#66666e'
                ctx.lineWidth = on ? 2 : 1
                ctx.strokeRect(rc.x - 1.5, rc.y - 1.5, rc.w + 3, rc.h + 3)
                ctx.font = 'bold 9px monospace'
                ctx.fillStyle = on ? '#f8d800' : '#8898b8'
                ctx.fillText(label, rc.x + rc.w / 2, rc.y + 11)
            })
            const cards = cardRects(W)
            COURSES.forEach((c, i) => {
                const card = cards[i]
                const pal = { ...SNES, ...(c.palette || {}) }
                const on = i === st.course
                // the card face IS the course: its grass, its river (if it
                // has one), its grey road with the red/white kerb — the two
                // circuits read apart before you ever race them
                ctx.fillStyle = pal.grass
                ctx.fillRect(card.x, card.y, card.w, card.h)
                if (c.river) {
                    ctx.fillStyle = pal.water
                    ctx.fillRect(card.x, card.y + 30, card.w, 12)
                    ctx.fillStyle = pal.waterDeep
                    ctx.fillRect(card.x, card.y + 30, card.w, 5)
                }
                ctx.fillStyle = pal.kerbRed
                ctx.fillRect(card.x + 8, card.y + card.h - 26, card.w - 16, 2)
                ctx.fillRect(card.x + 8, card.y + card.h - 12, card.w - 16, 2)
                ctx.fillStyle = pal.road
                ctx.fillRect(card.x + 8, card.y + card.h - 24, card.w - 16, 12)
                // the name plate: a dark strip so the title reads on any grass
                // #11165: three cards shrink in the 256px portrait cabinet —
                // 7px type keeps every course name inside its plate.
                // #11411: four cards shrink further (49px cards, 41px plates)
                // — the plate fits its course by MEASURE, never by hope: one
                // line while it fits, else two (the break that minimizes the
                // wider line), the plate growing to carry both. The single-
                // line geometry is byte-identical to the three-card ship.
                ctx.font = card.w >= 84 ? 'bold 8px monospace' : 'bold 7px monospace'
                const plateW = card.w - 12
                let nameLines = [c.name]
                if (ctx.measureText(c.name).width > plateW) {
                    const words = c.name.split(' ')
                    let best = null
                    for (let i = 1; i < words.length; i++) {
                        const a = words.slice(0, i).join(' '); const b = words.slice(i).join(' ')
                        const w = Math.max(ctx.measureText(a).width, ctx.measureText(b).width)
                        if (w <= plateW && (!best || w < best.w)) best = { w, a, b }
                    }
                    if (best) nameLines = [best.a, best.b]
                }
                ctx.fillStyle = 'rgba(6, 6, 18, 0.85)'
                ctx.fillRect(card.x + 4, card.y + 6, card.w - 8, nameLines.length > 1 ? 20 : 13)
                ctx.fillStyle = '#f8f8f8'
                if (nameLines.length > 1) {
                    ctx.fillText(nameLines[0], card.x + card.w / 2, card.y + 15)
                    ctx.fillText(nameLines[1], card.x + card.w / 2, card.y + 23)
                } else {
                    ctx.fillText(c.name, card.x + card.w / 2, card.y + 16)
                }
                // the gold frame on the highlighted card
                ctx.strokeStyle = on ? '#f8d800' : '#66666e'
                ctx.lineWidth = on ? 3 : 1
                ctx.strokeRect(card.x - 2.5, card.y - 2.5, card.w + 5, card.h + 5)
            })
            // the actuator lines: how to pick, and what is picked
            ctx.font = 'bold 9px monospace'
            // #11384: the course select continues to the driver's seat —
            // the card tap and ENTER both walk on, they no longer race.
            // #11430: ↑/↓ (or M) flips the mode strip; the tabs carry the
            // pick, the sel line stays course · class · driver.
            const hint = TOUCH ? 'TAP A MODE OR A COURSE' : '←→ PICK · M MODE · ENTER GOES ON'
            // #11411: the sel line flags the two-human mode — the keys themselves
            // are taught on the race's own countdown (drawHud).
            const sel = `${COURSES[st.course].name} · ${CCS[st.cc].name} · ${DRIVERS[st.driver].name}${st.mode === 'match' ? ' · 2P' : ''}${st.mode === 'battle' ? ' · BALLOON BATTLE' : ''}`
            ctx.fillStyle = '#141428'
            ctx.fillText(hint, W / 2 + 1, 176 + 1)
            ctx.fillText(sel, W / 2 + 1, 190 + 1)
            ctx.fillStyle = '#a8c8f8'
            ctx.fillText(hint, W / 2, 176)
            ctx.fillStyle = '#f8d800'
            ctx.fillText(sel, W / 2, 190)
            ctx.textAlign = 'left'
        }

        const drawDriver = () => {
            // #11384: the driver's seat — the cart's eight on two rows of
            // cards over the live attract world. ←/→ (or 1-8) move the gold
            // frame, any other key races the highlighted driver; on a phone
            // a tap on a card races THAT one (tapRef -> driverCardAt). Each
            // card face IS the driver: the kart sprite in its road colours
            // (the same bank the race draws from — DRIVER_COLORS, art.js)
            // over the weight class: a TOP bar (the road cap the class
            // rides) and an ACC bar (the engine it brings). The demo
            // underneath stays the shipped MARIO CIRCUIT — the proven win
            // keeps being the backdrop it always was.
            ctx.fillStyle = '#101018'; ctx.fillRect(0, PLAY_H, W, H - PLAY_H)
            ctx.fillStyle = '#383848'; ctx.fillRect(0, PLAY_H, W, 2)
            ctx.fillStyle = 'rgba(0,0,0,0.62)'
            ctx.fillRect(0, 26, W, 172)
            ctx.textAlign = 'center'
            ctx.font = 'bold 16px monospace'
            ctx.fillStyle = '#141428'
            ctx.fillText('CHOOSE DRIVER', W / 2 + 1, 46 + 1)
            ctx.fillStyle = '#f8d800'
            ctx.fillText('CHOOSE DRIVER', W / 2, 46)
            const cards = driverCardRects(W)
            DRIVERS.forEach((d, i) => {
                const card = cards[i]
                const on = i === st.driver
                // the card face: a dark well so the sprite reads on any hue
                ctx.fillStyle = 'rgba(6, 6, 18, 0.55)'
                ctx.fillRect(card.x, card.y, card.w, card.h)
                // the kart itself — frame 1 (straight), the bank's own pixels
                const img = S[d.color][1][0]
                const sw = card.w - 16
                const sh = Math.round(sw * KART.h / KART.w)
                ctx.drawImage(img, Math.round(card.x + (card.w - sw) / 2), card.y + 16, sw, sh)
                // the name plate: a dark strip so the title reads on any sprite
                ctx.fillStyle = 'rgba(6, 6, 18, 0.85)'
                ctx.fillRect(card.x + 3, card.y + 3, card.w - 6, 12)
                ctx.font = 'bold 7px monospace'
                ctx.fillStyle = '#f8f8f8'
                ctx.fillText(d.name, card.x + card.w / 2, card.y + 12)
                // the weight class: bars normalized over the roster's own
                // span (0.88..1.12 — the extremes of topMul/accMul), so the
                // lightweights' ACC and the heavies' TOP both reach the ends
                const bx = card.x + 12; const bw = card.w - 16
                ctx.font = 'bold 6px monospace'
                ctx.textAlign = 'left'
                ctx.fillStyle = '#a8c8f8'
                ctx.fillText('T', card.x + 5, card.y + 45)
                ctx.fillText('A', card.x + 5, card.y + 51)
                ctx.textAlign = 'center'
                ctx.fillStyle = '#141428'
                ctx.fillRect(bx, card.y + 41, bw, 3)
                ctx.fillRect(bx, card.y + 47, bw, 3)
                ctx.fillStyle = '#f8d800'
                ctx.fillRect(bx, card.y + 41, Math.round(bw * Math.max(0.08, Math.min(1, (d.topMul - 0.88) / 0.24))), 3)
                ctx.fillStyle = '#58f8d8'
                ctx.fillRect(bx, card.y + 47, Math.round(bw * Math.max(0.08, Math.min(1, (d.accMul - 0.88) / 0.24))), 3)
                // the gold frame on the highlighted card
                ctx.strokeStyle = on ? '#f8d800' : '#66666e'
                ctx.lineWidth = on ? 3 : 1
                ctx.strokeRect(card.x - 2.5, card.y - 2.5, card.w + 5, card.h + 5)
            })
            // the actuator lines: how to pick, and what is picked
            ctx.font = 'bold 9px monospace'
            const hint = TOUCH ? 'TAP A DRIVER TO RACE' : '←→ OR 1-8 PICK · ENTER RACES'
            const sel = `DRIVER ${st.driver + 1}/8 · ${DRIVERS[st.driver].name}`
            ctx.fillStyle = '#141428'
            ctx.fillText(hint, W / 2 + 1, 184 + 1)
            ctx.fillText(sel, W / 2 + 1, 196 + 1)
            ctx.fillStyle = '#a8c8f8'
            ctx.fillText(hint, W / 2, 184)
            ctx.fillStyle = '#f8d800'
            ctx.fillText(sel, W / 2, 196)
            ctx.textAlign = 'left'
        }

        const drawEnd = () => {
            const P = g.karts[0]
            // BALLOON BATTLE (#11411): the arena's own card — no standings,
            // no clock: the battle ended on balloons. Last kart standing
            // wins; a popped player loses. The same look law as the TT card:
            // dark band, the verdict in gold/orange, TAP OR ANY KEY under it.
            if (st.mode === 'battle') {
                ctx.fillStyle = 'rgba(0,0,20,0.7)'; ctx.fillRect(0, 26, W, 150)
                ctx.textAlign = 'center'
                ctx.font = 'bold 9px monospace'
                ctx.fillStyle = '#a8c8f8'
                ctx.fillText('BALLOON BATTLE', W / 2, 44)
                ctx.font = 'bold 17px monospace'
                ctx.fillStyle = g.end === 'win' ? '#f8d800' : '#f85800'
                ctx.fillText(g.end === 'win' ? 'LAST KART STANDING!' : 'BALLOONS POPPED!', W / 2, 66)
                ctx.font = 'bold 11px monospace'
                ctx.fillStyle = '#f8f8f8'
                ctx.fillText(g.end === 'win' ? 'YOU WIN THE BATTLE' : 'YOU ARE OUT OF IT', W / 2, 82)
                ctx.font = 'bold 9px monospace'
                ctx.fillStyle = '#8898b8'
                ctx.fillText(`${g.karts.filter((k) => !k.out).length} OF ${g.karts.length} KARTS STILL RIDING`, W / 2, 96)
                // the player's own balloons at the whistle — the pips the
                // HUD carried, at card scale.
                for (let i = 0; i < CFG.battleBalloons; i++) {
                    const bx = W / 2 - 12 + i * 12
                    const on = i < (P.out ? 0 : P.balloons)
                    ctx.fillStyle = on ? '#f85800' : 'rgba(136,152,184,0.35)'
                    ctx.beginPath(); ctx.arc(bx, 112, 5, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = on ? '#f8d800' : 'rgba(136,152,184,0.25)'
                    ctx.fillRect(bx - 0.5, 117, 1, 3)
                }
                ctx.font = 'bold 9px monospace'
                ctx.fillStyle = '#a8c8f8'
                ctx.fillText(`${g.trk.name} · ${CCS[g.cc].name}`, W / 2, 134)
                if ((g.tick >> 5) % 2) { ctx.fillStyle = '#f8f8f8'; ctx.font = 'bold 12px monospace'; ctx.fillText('TAP OR ANY KEY', W / 2, 160) }
                ctx.textAlign = 'left'
                return
            }
            // #11430: the TIME TRIAL card — not a standings table but the
            // cart's board: the top five times for THIS course and class,
            // the fresh run flagged on the row it took. Same look law as the
            // GP card (#11165 item 7): gold leader, the player's own row
            // white, dark band behind, TAP OR ANY KEY under it. The GP
            // standings below stay untouched for mode 'gp'.
            if (st.mode === 'tt') {
                ctx.fillStyle = 'rgba(0,0,20,0.7)'; ctx.fillRect(0, 26, W, 150)
                ctx.textAlign = 'center'
                ctx.font = 'bold 20px monospace'
                ctx.fillStyle = '#f8d800'
                ctx.fillText('TIME TRIAL', W / 2, 52)
                ctx.font = 'bold 11px monospace'
                ctx.fillStyle = '#f8f8f8'
                ctx.fillText(`TIME ${fmtTime(P.finishT || g.tick)}  ${g.trk.name}`, W / 2, 70)
                if (P.lapTimes.length) {
                    ctx.font = 'bold 8px monospace'
                    ctx.fillStyle = '#a8c8f8'
                    ctx.fillText('SPLITS ' + P.lapTimes.map((t) => (t / 60).toFixed(1)).join(' '), W / 2, 80)
                }
                ctx.font = 'bold 9px monospace'
                ctx.fillStyle = '#a8c8f8'
                ctx.fillText(`${CCS[g.cc].name} · TOP FIVE`, W / 2, 94)
                const board = ttBoard(g.cc, g.trk.name)
                for (let i = 0; i < 5; i++) {
                    const t = board[i]
                    const y = 106 + i * 10
                    const row = `${i + 1}  ${t ? fmtTime(t) : '--:--.--'}${i === st.ttNew ? '  NEW!' : ''}`
                    ctx.fillStyle = '#141428'
                    ctx.fillText(row, W / 2 + 1, y + 1)
                    // the fresh row blinks white over orange; the leader keeps
                    // the gold; the rest of the board reads quiet blue-grey
                    ctx.fillStyle = i === st.ttNew
                        ? ((g.tick >> 4) % 2 ? '#f8f8f8' : '#f85800')
                        : i === 0 ? '#f8d800' : '#8898b8'
                    ctx.fillText(row, W / 2, y)
                }
                if (st.ttNew < 0) {
                    ctx.font = 'bold 8px monospace'
                    ctx.fillStyle = '#f85800'
                    ctx.fillText('OUT OF THE TOP FIVE', W / 2, 160)
                }
                if ((g.tick >> 5) % 2) { ctx.fillStyle = '#f8f8f8'; ctx.font = 'bold 12px monospace'; ctx.fillText('TAP OR ANY KEY', W / 2, 172) }
                ctx.textAlign = 'left'
                return
            }
            // the eight-racer card (#11384 stage 2): the standings run eight
            // rows at 8 px pitch (96..152), GHOST and the tap prompt drop to
            // 162/172, and the dark band grows to 150 (26..176) to hold them —
            // the canvas is never shorter than LAND_H 224, so the card always
            // fits. Five-row geometry (98 + i*9) walked the last row straight
            // into GHOST and the prompt.
            ctx.fillStyle = 'rgba(0,0,20,0.7)'; ctx.fillRect(0, 26, W, 150)
            ctx.textAlign = 'center'
            ctx.font = 'bold 24px monospace'
            // #13429: the card reads the human who ACTUALLY crossed the line —
            // in MATCH that is not always index 0 (a P2-first finish used to
            // score P1 "lose" and name nobody). The finisher is the human with
            // the earlier flag; the place suffix is the chip's own ordinal law
            // ("2ND", never "2TH"). Solo: F is P and the shipped text stands
            // byte-identical but for the suffix.
            const ORD = ['st', 'nd', 'rd', 'th', 'th', 'th', 'th', 'th']
            const F = g.twoP && g.karts[1].finished && (!g.karts[0].finished || g.karts[1].finishT < g.karts[0].finishT) ? g.karts[1] : P
            const seat = F === g.karts[1] ? 'PLAYER 2' : 'PLAYER 1'
            ctx.fillStyle = F.place === 1 ? '#f8d800' : '#f85800'
            ctx.fillText(g.twoP
                ? (F.place === 1 ? `${seat} WINS!` : `${seat} — ${F.place}${ORD[F.place - 1]} PLACE`)
                : (g.end === 'win' ? 'YOU WIN!' : `${F.place}${ORD[F.place - 1]} PLACE`), W / 2, 56)
            ctx.font = 'bold 12px monospace'
            ctx.fillStyle = '#f8f8f8'
            ctx.fillText(`TIME ${fmtTime(F.finishT || g.tick)}  BEST ${st.best ? fmtTime(st.best) : '--'}  ${CCS[g.cc].name}`, W / 2, 74)
            if (F.lapTimes.length) {
                ctx.font = 'bold 8px monospace'
                ctx.fillStyle = '#a8c8f8'
                ctx.fillText('SPLITS ' + F.lapTimes.map((t) => (t / 60).toFixed(1)).join(' '), W / 2, 84)
            }
            // #11165 item 7 — the flag falls on the whole field (the COMET
            // DRIFT #10157 family): standings at the moment you crossed. The
            // sim freezes at g.end and rank() already ran that tick, so
            // `place` is final for this card — finished karts show their
            // time, the rest ride on progress (a live leaderboard, not a
            // guess). Draw-only; no sim change, pinned streams untouched.
            ctx.font = 'bold 8px monospace'
            const field = [...g.karts].sort((a, b) => a.place - b.place)
            for (let i = 0; i < field.length; i++) {
                const k = field[i]
                const y = 96 + i * 8
                const row = `${i + 1}  ${k.name}${k.finished ? `  ${fmtTime(k.finishT)}` : ''}`
                ctx.fillStyle = '#141428'
                ctx.fillText(row, W / 2 + 1, y + 1)
                ctx.fillStyle = i === 0 ? '#f8d800' : k.isPlayer ? '#f8f8f8' : '#8898b8'
                ctx.fillText(row, W / 2, y)
            }
            ctx.font = 'bold 10px monospace'
            ctx.fillStyle = st.ghost ? '#f8d800' : '#8898b8'
            ctx.fillText(`GHOST [G]: ${st.ghost ? 'ON' : 'OFF'}`, W / 2, 162)
            if ((g.tick >> 5) % 2) { ctx.fillStyle = '#f8f8f8'; ctx.font = 'bold 12px monospace'; ctx.fillText('TAP OR ANY KEY', W / 2, 172) }
            ctx.textAlign = 'left'
        }

        let steerSm = 0
        const tickWorld = (live) => {
            // #420: THE one pad (the fixed touch stick or a gamepad's left stick
            // for steering + pedals, the A/B buttons for ITEM/DRIFT). A pushed
            // stick or a held button drives it; otherwise the keys drive it.
            // #431: the stick's steer is curve+gain mapped and smoothed R/tick;
            // keyboard steering keeps its raw ±1.
            const op = currentPad('stick')
            const padLive = Math.abs(op.x) > 0.05 || Math.abs(op.y) > 0.05 || op.a || op.b
            let inp
            if (st.plan) {
                inp = decide(g)
            } else if (padLive) {
                const s = steerPedals(op)
                steerSm = smoothSteer(steerSm, s.steer)
                inp = { steer: steerSm, thr: s.thr, brk: s.brk, drift: !!(op.b || keys.KeyR || keys.KeyC), item: !!(op.a || keys.KeyZ || keys.Space) }
            } else {
                steerSm = 0
                inp = { u: !!(keys.KeyX || keys.ArrowUp), d: !!(keys.KeyS || keys.ArrowDown), l: !!keys.ArrowLeft, r: !!keys.ArrowRight, drift: !!(keys.KeyR || keys.KeyC), item: !!(keys.KeyZ || keys.Space) }
            }
            // #11411 MATCH RACE: the second human's pin — I gas, K brake,
            // J/L steer, U drift/hop, O item. Built whenever the game is a
            // two-player one; UNDEFINED in solo, so step()'s karts[1] CPU
            // law never even sees a pd2 (the pinned streams stay clean).
            const inp2 = g.twoP ? { u: !!keys.KeyI, d: !!keys.KeyK, l: !!keys.KeyJ, r: !!keys.KeyL, drift: !!keys.KeyU, item: !!keys.KeyO } : undefined
            step(g, live ? inp : decide(g), inp2)
            if (live && gGhost && !gGhost.end) step(gGhost, decide(gGhost))
            const evs = g.events.splice(0)
            if (import.meta.env.DEV) {
                const log = (window.__kartLog ||= [])
                for (const ev of evs) log.push({ ...ev, t: g.tick })
                if (log.length > 2000) log.splice(0, log.length - 2000)
            }
            sfx(evs, live)
            fxFromEvents(evs, live) // #7046 gaps 1/4/5 — presentation rides the same fix
            // Engine voice (#7027 gap 2): the one sound the cabinet always
            // carries — a short sawtooth retriggered every 5 ticks, pitch off
            // v (Defender's thrust-hum pattern #1531: no persistent node, and
            // the pause gate silences it for free). `live` keeps the attract
            // replay as quiet as every other voice; v > 0.6 lets the engine
            // spool up from the GO launch, and the pitch rides boost
            // overspeed (v to ~13.4) so a mushroom screams where grass bogs
            // it down (grassTop 3.6). 0.03 sits under every event tone.
            // #11411 engine voice class: the base rides the driver's weight
            // class — the DRIVERS table's voice column, which the player
            // kart carries through the makeGame spread (the same one table
            // the select screen's stat bars read; BOWSER lugs at 43 Hz,
            // TOAD revs at 50). The spool (v * 7.5) stays the one recipe.
            if (live && g.tick % 5 === 0 && g.karts[0].v > 0.6) {
                audioController.playTone(g.karts[0].voice + g.karts[0].v * 7.5, 0.09, 'sawtooth', 0.03)
            }
            // #11165 item 8 — the race seam (the SSX/tidal setMusicStep law):
            // the bed's tempo rides the kart. #11411 per-course tunes: the
            // glide now centers on the SELECTED course's resting step
            // (track.js bedStep — mkcourse 0.105, mkdonut 0.112, mkghost
            // 0.122, mkbowser 0.118), so each bed keeps its own tempo family and drags/screams
            // around it the same way: CFG.top 9.2 is the resting point, grass
            // (3.6) drags it ~0.020 s slower, a mushroom (13.4) screams it
            // ~0.015 s faster. Throttled to 10 ticks — a glide, not a
            // per-frame event; live-only, so the attract demo never stages a
            // step into the next startMusic (the #2336 pendingStep law
            // Arkanoid pins). The clamp bounds all four beds.
            if (live && g.tick % 10 === 0) {
                audioController.setMusicStep(Math.max(0.088, Math.min(0.128, COURSES[st.course].bedStep + (9.2 - g.karts[0].v) * 0.0035)))
            }
            if (live) {
                for (const ev of evs) {
                    if (ev.e === 'lap' && ev.who === 'PLAYER' && ev.t > 60) {
                        if (!st.best || ev.t < st.best) {
                            st.best = ev.t
                            times.best[st.cc] = ev.t
                        }
                        st.top.push(ev.t); st.top.sort((a, b) => a - b); st.top = st.top.slice(0, 3)
                        times.top[st.cc] = st.top
                        saveTimes()
                    }
                    // #11430: the TIME TRIAL flag falls — bank the finish time
                    // on the cart's top-five board (per class, per course).
                    // The 'end' event fires exactly once per run (step() sets
                    // g.end and returns early after), so this banks once too.
                    if (ev.e === 'end' && st.mode === 'tt') {
                        st.ttNew = ttRecord(ev.t, g.cc, g.trk.name)
                        if (st.ttNew >= 0) {
                            // the record sting: a rising chirp over the fanfare
                            audioController.playSweep(1046, 2093, 0.35, 'square', 0.12, null, 0.1)
                        }
                    }
                }
            }
            // The attract demo LOOPS: when the replayed GP finishes, reset and
            // run it again. The END screen shares tickWorld(false), so this
            // reset used to fire there too — four seconds after the flag the
            // results card mutated into a fresh race's standings (YOU WIN!
            // became 5TH PLACE over a live countdown running behind it), and
            // the card's own TAP OR ANY KEY then needed 21 presses (scout
            // #11153). Attract and the select backdrop (#11343) only: the end
            // card stands still until it is left, and the select screen is a
            // menu OVER the demo — its world looping is the point (#11384:
            // and so is the driver's seat, one menu on).
            if (!live && g.end && (st.screen === 'attract' || st.screen === 'select' || st.screen === 'driver')) { st.endT++; if (st.endT > 240) { Object.assign(g, makeGame()); clearFx(fx); clearFx(fx2); st.endT = 0 } }
            // #11165 item 8 — the bed belongs to the run: the checkered flag
            // stops it. The win path already stopped it inside playFanfare;
            // this is the loss path, and the one seam that covers both.
            if (live && g.end) { audioController.stopMusic(); st.screen = 'end'; screenRef.current = 'end'; st.endT = 0; setPadOn(false) }
        }

        // #11411 MATCH RACE — one pipeline, two seats. Each view swaps the
        // closure globals the render law reads (W, frame/px, camA, the chase
        // kart) to that seat's figures, draws inside ctx.translate(ox, 0),
        // and restores them. The raster blits through putImageData (which
        // ignores transforms) via viewOX. SOLO NEVER COMES HERE: the single
        // pass keeps the shipped globals and the shipped pixels.
        const renderView = (i, k, cam, ox) => {
            const sW = W; const sFrame = frame; const sPx = px; const sCam = camA; const sK = g.karts[0]; const sOX = viewOX
            W = viewFrames[0].width; frame = viewFrames[i]; px = viewPxs[i]; camA = cam; g.karts[0] = k; viewOX = ox
            ctx.save()
            ctx.translate(ox, 0)
            raster()
            // #13429: the fx layer is per-seat screen space — each view paints
            // its OWN pool (sparks, launch flash); the seat's drift/dust rides
            // stepFx's per-seat kart, its kicks ride fxFromEvents' seat gate.
            // Sprite-attached feedback (charge flames, boost jets, star aura)
            // still rides the kart swap for free.
            drawFx(i === 1 ? fx2 : fx)
            drawSprites()
            drawLaunchFx(i === 1 ? fx2 : fx)
            drawHud()
            ctx.restore()
            W = sW; frame = sFrame; px = sPx; camA = sCam; g.karts[0] = sK; viewOX = sOX
        }

        const loop = (now) => {
            raf = requestAnimationFrame(loop)
            acc += Math.min(now - last, 250); last = now
            while (acc >= 1000 / 60) {
                acc -= 1000 / 60
                if (!pausedRef.current) tickWorld(st.screen === 'race')
                const want = g.karts[0].a
                let da = want - camA
                while (da > Math.PI) da -= Math.PI * 2
                while (da < -Math.PI) da += Math.PI * 2
                camA += da * 0.12
                // #11411: the right seat's camera is the SAME smoothing law
                // on the second human's heading — the split screen is two
                // chases, not one chase and a still.
                if (g.twoP) {
                    const want2 = g.karts[1].a
                    let db = want2 - camB
                    while (db > Math.PI) db -= Math.PI * 2
                    while (db < -Math.PI) db += Math.PI * 2
                    camB += db * 0.12
                }
            }
            const shk = shake > 0 ? ((shake-- % 4) - 1.5) : 0
            // #13429: each seat's pool steps on its own kart — seat 2's drift
            // sparks, dust and skids are born in seat 2's view now.
            stepFx(fx, g.karts[0])
            if (g.twoP) stepFx(fx2, g.karts[1])
            ctx.save()
            ctx.translate(shk, 0)
            if (g.twoP && (st.screen === 'race' || st.screen === 'end')) {
                // #11411 MATCH RACE: side-by-side halves — each seat runs the
                // pipeline over its own buffer, camera and HUD. The split
                // HOLDS through the end card: the result panel rides over the
                // two frozen chases, no snap back to one view.
                renderView(0, g.karts[0], camA, 0)
                renderView(1, g.karts[1], camB, viewFrames[0].width)
                // the seam: a hard divider, plus any leftover column when W
                // is odd (the halves tile W>>1 each).
                ctx.fillStyle = '#000000'
                ctx.fillRect(viewFrames[0].width - 1, 0, 2, H)
                if (W > viewFrames[0].width * 2) ctx.fillRect(viewFrames[0].width * 2, 0, W - viewFrames[0].width * 2, H)
            } else {
                raster()
                drawFx(fx)
                drawSprites()
                drawLaunchFx(fx)
            }
            ctx.restore()
            // the select screen is a menu over the live world: its cards carry
            // the identity, so the race HUD (and the demo's 3-2-1) stay hidden
            // — and so does the driver's seat (#11384), one menu on.
            // #11411: the match race paints its HUDs INSIDE the views — race
            // and end card alike (the end panel is full-width over both).
            if (!(g.twoP && (st.screen === 'race' || st.screen === 'end')) && st.screen !== 'select' && st.screen !== 'driver') drawHud()
            if (st.screen === 'attract') drawAttract()
            if (st.screen === 'select') drawSelect()
            if (st.screen === 'driver') drawDriver()
            if (st.screen === 'end') drawEnd()
            // Finish confetti rains over the end panel (the win is the celebration).
            drawConfetti()
        }

        const resetTo = (screen) => {
            // the race runs the chosen engine class AND course (#11343) AND
            // driver (#11384) AND mode (#11430: TIME TRIAL strips the field
            // to the player); the attract demo AND the menu backdrops keep
            // the shipped 100cc MARIO CIRCUIT GP with the default driver so
            // the proven win stays the demo (and backdrop) it is
            const demo = screen !== 'race'
            const solo = !demo && st.mode === 'tt'
            // #11411 MATCH RACE: the third mode — the same GP field with the
            // SECOND seat human (karts[1], 'PLAYER 2'), the sim's twoP law.
            const twoP = !demo && st.mode === 'match'
            // #11411 round 4: BALLOON BATTLE — the fourth mode. The same GP
            // field, the lap flag suppressed, the end law reading balloons.
            const battle = !demo && st.mode === 'battle'
            Object.assign(g, makeGame(demo ? 1 : st.cc, demo ? COURSES[0] : COURSES[st.course], demo ? 0 : st.driver, solo, twoP, battle))
            gnd = gndFor(g.trk)
            spal = skyFor(g.trk) // #11411: the sky palette follows the course
            clearFx(fx); clearFx(fx2) // #13429: both seats' pools reset with the run
            st.screen = screen; screenRef.current = screen
            st.endT = 0
            st.ttNew = -1 // the fresh-run flag belongs to one run, not the board
            // #1637 a new GP starts with the wheel in your hands — except the
            // select backdrop, where the proven autopilot keeps the world
            // alive behind the cards (the pad is withdrawn there anyway)
            st.plan = screen === 'select'; setWatching(st.plan)
            setAttractUi(screen === 'attract')
            camA = g.karts[0].a
            camB = twoP ? g.karts[1].a : camA
            // the pad would only cover the canvas on attract/end — withdraw
            // it there (the tap lands on the canvas itself, see tapRef)
            // #11430: the ghost is the certified GP line — it rides the GP
            // only; a TIME TRIAL runs against the clock and the board.
            gGhost = screen === 'race' && st.ghost && !solo && st.mode !== 'battle' ? makeGame(st.cc, COURSES[st.course], st.driver) : null
            setPadOn(screen === 'race')
        }

        // Phone players have no keys to press: a tap on the bare canvas is
        // the attract/end actuator while the pad is withdrawn. #11343 adds
        // the select screen: a tap on a card picks THAT course and walks on
        // to the driver's seat (#11384), where a tap on a card races THAT
        // driver; a tap anywhere else keeps the highlighted pick (the card
        // says so).
        // Client coords map into the canvas through its object-contain
        // letterbox — the same math relayout() uses for the fit, and against
        // the LIVE canvas size: a landscape cabinet is wider than 256.
        const cardAt = (ev, rects) => {
            const cv = canvasRef.current
            if (!cv || !ev) return -1
            const r = cv.getBoundingClientRect()
            const W = cv.width; const H = cv.height
            const sc = Math.min(r.width / W, r.height / H)
            const cx = (ev.clientX - r.left - (r.width - W * sc) / 2) / sc
            const cy = (ev.clientY - r.top - (r.height - H * sc) / 2) / sc
            const cards = rects || cardRects(W)
            return cards.findIndex((c) => cx >= c.x && cx <= c.x + c.w && cy >= c.y && cy <= c.y + c.h)
        }
        tapRef.current = (ev) => {
            if (pausedRef.current) return
            if (st.screen === 'attract') { audioController.init(); resetTo('select') }
            else if (st.screen === 'select') {
                const cv = canvasRef.current
                // #11430: a tap on the mode strip flips GP RACE <-> TIME
                // TRIAL and stays on the screen — the mode is a pick, not a
                // proceed. A tap on a course card (or anywhere else) keeps
                // walking on to the driver's seat.
                const mhit = cardAt(ev, modeRects(cv ? cv.width : 256))
                if (mhit >= 0) {
                    // #11411: four tabs now — GP RACE / TIME TRIAL / MATCH RACE / BATTLE
                    st.mode = mhit === 0 ? 'gp' : mhit === 1 ? 'tt' : mhit === 2 ? 'match' : 'battle'
                    audioController.init()
                    audioController.playTone(st.mode === 'gp' ? 520 : st.mode === 'tt' ? 880 : st.mode === 'match' ? 660 : 990, 0.06, 'square', 0.09)
                    return
                }
                const hit = cardAt(ev)
                if (hit >= 0) st.course = hit
                audioController.init()
                resetTo('driver')
            }
            else if (st.screen === 'driver') {
                const cv = canvasRef.current
                const hit = cardAt(ev, driverCardRects(cv ? cv.width : 256))
                if (hit >= 0) st.driver = hit
                audioController.init()
                resetTo('race')
            }
            else if (st.screen === 'end') resetTo('attract')
        }

        const kd = (e) => {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyX', 'KeyS', 'KeyZ', 'KeyR', 'KeyA'].includes(e.code)) e.preventDefault()
            if (e.code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (pausedRef.current) return
            if (st.screen === 'attract') {
                // the class selector is the one exception to "any key starts":
                // ←/→ (or 1/2/3) pick the engine, every other key drops the
                // flag. A held arrow doesn't blur through the classes (#repeat).
                if (['ArrowLeft', 'ArrowRight', 'Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
                    if (e.repeat) return
                    st.cc = e.code === 'ArrowLeft' ? (st.cc + 2) % 3
                        : e.code === 'ArrowRight' ? (st.cc + 1) % 3
                        : Number(e.code.slice(-1)) - 1
                    loadBoard()
                    audioController.init()
                    audioController.playTone(660 + st.cc * 220, 0.06, 'square', 0.09)
                    return
                }
                audioController.init()
                resetTo('select')
                return
            }
            if (st.screen === 'select') {
                // #11343: ←/→ (or 1/2/3/4 — #11411 added the fourth course)
                // pick the course, any other key races the highlighted one.
                // A held arrow doesn't blur through the courses (#repeat),
                // same law as the engine selector.
                if (['ArrowLeft', 'ArrowRight', 'Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
                    if (e.repeat) return
                    st.course = e.code === 'ArrowLeft' ? (st.course + COURSES.length - 1) % COURSES.length
                        : e.code === 'ArrowRight' ? (st.course + 1) % COURSES.length
                        : Number(e.code.slice(-1)) - 1
                    audioController.init()
                    audioController.playTone(520 + st.course * 220, 0.06, 'square', 0.09)
                    return
                }
                // #11430: the mode strip — ↑/↓ (or M) flips the tabs. It sits
                // ABOVE the any-key-walks-on law: the mode is a pick, not a
                // proceed, so the flip never races anything.
                // #11411: the cycle is GP RACE -> TIME TRIAL -> MATCH RACE.
                if (['ArrowUp', 'ArrowDown', 'KeyM'].includes(e.code)) {
                    if (e.repeat) return
                    st.mode = st.mode === 'gp' ? 'tt' : st.mode === 'tt' ? 'match' : st.mode === 'match' ? 'battle' : 'gp'
                    audioController.init()
                    audioController.playTone(st.mode === 'gp' ? 520 : st.mode === 'tt' ? 880 : 660, 0.06, 'square', 0.09)
                    return
                }
                // The WATCH pill (#1656) fires Space then Y a beat apart: on
                // the attract screen Space dropped the flag and Y seated the
                // autopilot. Space now OPENS the select, so Y here still means
                // "race AND watch" in one — with the highlighted course AND
                // driver (#11384 keeps the same promise; the driver's seat is
                // the any-key step, and its own Y races + watches too).
                if (isWatchKey(e)) {
                    audioController.init()
                    resetTo('race')
                    st.plan = true; setWatching(true); playWatchStart()
                    return
                }
                audioController.init()
                resetTo('driver')
                return
            }
            if (st.screen === 'driver') {
                // #11384: the driver's seat — ←/→ (or 1-8) move the gold
                // frame across the eight, any other key races the
                // highlighted driver, Y races AND watches: the same
                // actuator laws as the course select, one screen on. A held
                // arrow doesn't blur through the roster (#repeat).
                if (['ArrowLeft', 'ArrowRight', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'].includes(e.code)) {
                    if (e.repeat) return
                    st.driver = e.code === 'ArrowLeft' ? (st.driver + DRIVERS.length - 1) % DRIVERS.length
                        : e.code === 'ArrowRight' ? (st.driver + 1) % DRIVERS.length
                        : Number(e.code.slice(-1)) - 1
                    audioController.init()
                    audioController.playTone(520 + st.driver * 60, 0.06, 'square', 0.09)
                    return
                }
                if (isWatchKey(e)) {
                    audioController.init()
                    resetTo('race')
                    st.plan = true; setWatching(true); playWatchStart()
                    return
                }
                audioController.init()
                resetTo('race')
                return
            }
            if (st.screen === 'end') {
                if (e.code === 'KeyG') {
                    st.ghost = !st.ghost
                    try { localStorage.setItem(GHOST_KEY, st.ghost ? '1' : '0') } catch { /* private mode */ }
                    return
                }
                // The card says TAP OR ANY KEY and the phone tap leaves in one
                // (tapRef): the keyboard now answers the same promise in one
                // FRESH press. The old counter asked for 21 presses, and a gas
                // key still held at the flag would have skipped the card on its
                // key repeats — hence the repeat guard (scout #11153).
                if (e.repeat) return
                resetTo('attract')
                return
            }
            // #1637 WATCH: Y seats the proven autopilot (the same decide that
            // runs the attract GP); any driving key takes the wheel back.
            if (isWatchKey(e)) { st.plan = !st.plan; setWatching(st.plan); if (st.plan) playWatchStart(); else playWatchStop(); return } // #1654 shared handoff blip
            if (st.plan && isTakeoverKey(e)) { st.plan = false; setWatching(false); playWatchStop() }
            keys[e.code] = true
        }
        const ku = (e) => { keys[e.code] = false }
        window.addEventListener('keydown', kd)
        window.addEventListener('keyup', ku)
        raf = requestAnimationFrame(loop)

        const unmount = mountDbg({
            title: 'SUPER MARIO KART',
            getState: () => {
                const P = g.karts[0]
                return [
                    `screen ${st.screen}  mode ${st.mode}  phase ${g.phase}  end ${g.end}`,
                    `pos ${P.place}  lap ${P.lap}/5  item ${P.item || '-'}  v ${P.v.toFixed(2)}`,
                    `surf ${g.trk.nearest(P.x, P.y, P.hint).surf}  spin ${P.spinT}  boost ${P.boostT}  star ${P.starT}  small ${P.smallT}`,
                    `bananas ${g.bananas.length}  shells ${g.shells.length}  tick ${g.tick}`,
                ]
            },
            actions: [
                { label: 'teleport to grid', run: () => { const P = g.karts[0]; const p = g.trk.pts[4]; P.x = p.x; P.y = p.y; P.idx = 4; P.hint = 4; P.a = p.a; return 'ok' } },
                { label: 'give shell', run: () => { g.karts[0].item = 'shell'; return 'shell' } },
                { label: 'give redshell', run: () => { g.karts[0].item = 'redshell'; return 'redshell' } },
                { label: 'give star', run: () => { g.karts[0].item = 'star'; return 'star' } },
                { label: 'give lightning', run: () => { g.karts[0].item = 'lightning'; return 'lightning' } },
                { label: 'give feather', run: () => { g.karts[0].item = 'feather'; return 'feather' } },
                { label: 'give banana', run: () => { g.karts[0].item = 'banana'; return 'banana' } },
                { label: 'boost', run: () => { g.karts[0].boostT = 90; return 'boost' } },
                { label: 'instant lap', run: () => { const P = g.karts[0]; P.lap = Math.min(5, P.lap + 1); return `lap ${P.lap}` } },
            ],
        })

        window.__kartTest = {
            watchSfx: watchSfxLog, // #1654 the shared handoff blip log
            steer: STEER_PIPELINE,
            game: () => g,
            ghostGame: () => gGhost,
            ghost: () => st.ghost,
            cc: () => st.cc, // #11165 item 2: the engine class the race runs
            setCc: (v) => { st.cc = Math.max(0, Math.min(CCS.length - 1, v | 0)); loadBoard() },
            course: () => st.course, // #11343: the course the race runs (0 MARIO, 1 DONUT, 2 GHOST, 3 BOWSER — #11411)
            setCourse: (v) => { st.course = Math.max(0, Math.min(COURSES.length - 1, v | 0)) },
            driver: () => st.driver, // #11384: the driver the race runs (0 MARIO .. 7 TOAD)
            setDriver: (v) => { st.driver = Math.max(0, Math.min(DRIVERS.length - 1, v | 0)) },
            mode: () => st.mode, // #11430 'gp' | 'tt'; #11411 adds 'match' (two humans) and 'battle' (balloons)
            setMode: (v) => { st.mode = v === 'tt' ? 'tt' : v === 'match' ? 'match' : v === 'battle' ? 'battle' : 'gp' },
            ttBoard: () => ttBoard(g.cc, g.trk.name), // #11430: the top-five board for the raced class+course
            ttNew: () => st.ttNew, // #11430: the row the last finished TT run took (-1 = out of the top five)
            top: () => [...st.top],
            camAt: () => camA,
            keys,
            screen: () => st.screen,
            press: (k) => { keys[k] = true; setTimeout(() => { keys[k] = false }, 150) },
            setPlan: (v) => { st.plan = !!v; setWatching(!!v) },
            watching: () => !!st.plan, // #1637 watchcheck: is the autopilot driving?
            probe: () => {
                const P = g.karts[0]
                return { tick: g.tick, screen: st.screen, phase: g.phase, place: P.place, lap: P.lap,
                    v: +P.v.toFixed(3), item: P.item || null, spinT: P.spinT, starT: P.starT, end: g.end }
            },
            best: () => st.best,
            fx: () => {
                const P = g.karts[0]
                return { sparks: fx.sparks.length, dust: fx.dust.length, sparkTotal: fx.sparkTotal,
                    flames: fx.flames.length, confetti: fx.confetti.length, burstT: fx.burstT, flashT: fx.flashT, boltT: fx.boltT, itemSpinT: fx.itemSpinT,
                    frame: P.v > 0.4 ? ((P.anim >> 2) & 1) : 0, driftT: P.driftT, spinT: P.spinT, hopT: P.hopT, v: P.v }
            },
            forceSpin: () => { g.karts[0].spinT = 90; return g.karts[0].spinT },
            // #11153 scout leg: stage the flag so the browser suite can read
            // the end card without driving five laps — the next step() sets
            // g.end and the screen flips, exactly as crossing the line does.
            finishNow: () => { const P = g.karts[0]; if (!P.finished) { P.finished = true; P.finishT = g.tick } return g.tick },
            // #3131 tilt drive — wall-clock-free sim proof (the marble-rush
            // convention): reset the live sim and step it n ticks through the
            // very tickWorld the loop uses, with the pad as it is right now.
            // Same seed + same ticks: a diverging hash means the lean reached
            // the sim through the pad rail (the onePad holder steerPedals
            // consumes), not just the arrow codes on the wire.
            resetSim: () => { Object.assign(g, makeGame(st.cc, COURSES[st.course], st.driver, st.mode === 'tt', st.mode === 'match', st.mode === 'battle')); gnd = gndFor(g.trk); spal = skyFor(g.trk); return g.tick },
            stepTicks: (n) => {
                const planBak = st.plan
                st.plan = false
                for (let i = 0; i < n; i++) tickWorld(true)
                st.plan = planBak
                const P = g.karts[0]
                return { hash: stateHash(g), tick: g.tick, v: +P.v.toFixed(4), steer: +(P.steerVis || 0).toFixed(4) }
            },
        }

        return () => {
            cancelAnimationFrame(raf)
            audioController.stopMusic() // #2336 — the bed belongs to this mount, not the tab
            if (ro) ro.disconnect()
            window.matchMedia?.(RAIL_MQ)?.removeEventListener?.('change', onMq)
            window.removeEventListener('resize', onWinResize)
            window.removeEventListener('keydown', kd)
            window.removeEventListener('keyup', ku)
            unexposeFeedbackState()
            unmount()
            delete window.__kartTest
        }
    }, [])

    return (
        <div
            className="relative flex flex-col items-center justify-center w-full h-full bg-black select-none"
            onPointerDown={(e) => tapRef.current && tapRef.current(e)}
        >
            <canvas ref={canvasRef} data-fit="source" width={256} height={224} className="block w-full h-full object-contain" style={{ imageRendering: 'pixelated', touchAction: 'none' }} />
            {/* #1637 WATCH — the proven autopilot drives the GP; any input takes over. */}
            {padOn && watching && (
                <WatchToast className="absolute z-50" />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {attractUi && !paused && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {padOn && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls visible={padOn && !paused && TOUCH} />
            {paused && <PauseOverlay game={GAMES.find((x) => x.label === 'SUPER MARIO KART')} onResume={handleResume} />}
        </div>
    )
}
