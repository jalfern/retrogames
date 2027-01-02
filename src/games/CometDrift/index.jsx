import { useEffect, useRef, useState, useCallback } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { mountDbg } from '../../utils/DebugKit'
import { containMap } from '../../utils/fitCanvas'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { makeGame, step, decide, stateHash, fmtTime, raceClock, CFG, LAPS, TIERS, LINK, rivalBoostFx, SAND, RUBBER } from './sim'
import { TRACK, SCENERY, TEX, TEX_S, COURSE, COURSES, selectCourse, surfaceAt, spriteFootShift, ELEV_SCREEN, sandSpray, rutTexel, bankAt } from './track.js'
import { selectorGeom, selectorHit, previewBox, cupBadgeGeom, cupBadgeHit } from './selector.js'
import { CUP, CUP_RACES, makeCup, tally, standings, leaderName, cupDone } from './cup.js'
import { paletteFor, KART, buildGround, buildSky, buildSprites, minimapPath, sunLayout, rivalViewFx, duneCrest, DUNE, strataAt, wallRise, strataBreaks, wallCrack, wallSun, SUN_TINT } from './art.js'
import { drawText } from './font.js'
import { engineVoice, driftScrape, sandWhoosh, ambienceFor } from './engineSfx.js'
import { padState, steerPedals, smoothSteer, STEER_PIPELINE, setStick } from '../../utils/padState'
import { rumble } from '../../components/gamepadMap'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'

// =====================================================================
// COMET DRIFT GP — SUNSET GULCH, polished (#435). The canvas source is
// ADAPTIVE: it re-solves to the viewport's own aspect (height-anchored in
// landscape, width-anchored in portrait), so the race fills a phone screen
// instead of sitting in it as a letterboxed strip. The camera is low and
// fast with a high horizon; boosts punch the field of view; the HUD is a
// carved instrument cluster mounted in the sky band, never over the road.
// The sim is pure (sim.js); the attract demo is the autopilot's own proven
// 4-lap win. No assets; every pixel and note is synthesized here.
// =====================================================================

// adaptive source bounds (keep the per-frame raster loop bounded on phones)
const LAND_H = 176
const LAND_W_MIN = 256
const LAND_W_MAX = 384
const PORT_W = 256
// #1211: cap must not clamp a real phone's aspect (390x844 = 0.462 wants
// H=554; the old 448 left a 19% CSS stretch). 576 covers portrait down to
// 0.44 aspect; object-contain letterboxes beyond that instead of squashing.
const PORT_H_MAX = 576
// #7913 (the GP twin of #7910): the shared WATCH pill is docked chrome —
// 4.75rem (76px) top + the 44px pill (#1656) + the 8px gap the toast keeps
// over it (#1653) = the minimap must clear y128+sat on every race frame. The
// GP canvas top sits at the 78px chrome band (#4404) and the canvas is scaled
// by sc, so unlike HD's 1:1 overlay the dock is spent through the scale at
// draw time: the map starts ceil((PILL_DOCK+2)/sc) source px down (+2 source
// px of rounding floor — the canvas style sizes are floored), which lands the
// map top at >= 128px+sat in the viewport on every shape, still inside the
// sky band. The shared pill stays untouched.
const PILL_DOCK = 50
const TOUCH = typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)')?.matches === true || 'ontouchstart' in window)

const T = TRACK

const hexRGB = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const ABGR = (h) => { const [r, g, b] = hexRGB(h); return 0xff000000 | (b << 16) | (g << 8) | r }
const rgbaS = (hex, a) => { const v = ABGR(hex); return `rgba(${v & 255}, ${(v >> 8) & 255}, ${(v >> 16) & 255}, ${a})` }

// the dust the canyon kicks up, lifted straight from the apron palette —
// re-anchored whenever the SELECTED course re-tints the world (#493)
let DUST_C = 0
let HAZE = [0, 0, 0]

export default function CometDrift() {
    const canvasRef = useRef(null)
    const [paused, setPaused] = useState(false)
    const [padOn, setPadOn] = useState(false)
    const pausedRef = useRef(false)
    const gameRef = useRef(null)
    const screenRef = useRef('attract')
    const [watching, setWatching] = useState(false) // #1637 WATCH: mirrors st.plan (the drive flag) for the chrome
    const [attractUi, setAttractUi] = useState(true)
    const [sqLanes, setSqLanes] = useState(false) // #8440: square-lane gate — docks the WATCH pill; relayout mirrors it into the effect for draw/tap
    const keysRef = useRef({})
    const tapRef = useRef(null)
    const relayoutRef = useRef(null)

    // #4825 (QA): dock the drawable area below the fixed 124px side rails
    // (GameChrome) so the race HUD never sits under them. Kept in state so
    // the host's padding tracks the matchMedia flip without a reload.
    const [railInset, setRailInset] = useState(() =>
        typeof window !== 'undefined' && !!window.matchMedia?.('(min-width: 1200px)')?.matches ? 124 : 0)
    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return undefined
        const mq = window.matchMedia('(min-width: 1200px)')
        const on = (e) => setRailInset(e.matches ? 124 : 0)
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [])

    // re-fit after the rails dock (the host border-box is unchanged, so the
    // ResizeObserver never fires) — padding is pure style, geometry is not.
    useEffect(() => { relayoutRef.current?.() }, [railInset])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    useEffect(() => {
        const canvas = canvasRef.current
        const host = canvas.parentElement
        let ctx = canvas.getContext('2d')

        // ---- adaptive layout: the source canvas matches the viewport aspect.
        // Landscape anchors on height (a short wide strip would be a lie);
        // portrait anchors on width and grows down, capped for raster cost.
        let W = LAND_W_MAX
        let H = LAND_H
        let HORIZON = Math.round(H * 0.4)
        // #518: Mode 7 keeps its flat ground, but crests and dips are faked
        // with a small horizon bob — uphill (looking up) slides the horizon
        // down the frame, a hilltop view lets it settle back. Smoothed so the
        // line glides over a crest instead of stepping with the point index.
        let HZ = HORIZON
        let horizonSm = HORIZON
        let u = 1
        let hs = 1
        let sc = 1 // #7913: the source->viewport scale (relayout), for the pill dock
        let kscale = 1
        let sqLanes = false // #8440: mirrors the sqLanes state inside the draw/tap closures (relayout sets both)
        let frame = null
        let px = null
        let map = minimapPath(58, 50)
        const relayout = () => {
            const r = host.getBoundingClientRect()
            // #4404: the shared chrome band (~78px) sits above the drawable
            // area; dock every canvas-source pixel below it so the race HUD
            // (POS badge, LAP plate, minimap) clears the chrome instead of
            // hiding behind it.
            const padTop = parseFloat(getComputedStyle(host).paddingTop) || 0
            // #4825 (QA): the side rails are fixed chrome at >=1200px; dock
            // the drawable area so canvas/HUD never sit under them.
            const padL = parseFloat(getComputedStyle(host).paddingLeft) || 0
            const padR = parseFloat(getComputedStyle(host).paddingRight) || 0
            const contentW = Math.max(1, r.width - padL - padR)
            const contentH = Math.max(1, r.height - padTop)
            const aspect = contentW / contentH
            // #8440: the square lane gate. This band always sizes 256x176 at
            // hs=1 (176 * 1.35 = 237.6 < LAND_W_MIN 256), where the attract
            // re-lanes: the badge rides 0.75H and the WATCH pill docks
            // bottom-left instead of the centred 21% anchor.
            sqLanes = aspect >= 1 && aspect < 1.35
            setSqLanes(sqLanes)
            if (aspect >= 1) {
                H = LAND_H
                W = Math.max(LAND_W_MIN, Math.min(LAND_W_MAX, Math.round(LAND_H * aspect)))
            } else {
                W = PORT_W
                H = Math.min(PORT_H_MAX, Math.round(PORT_W / aspect))
            }
            canvas.width = W; canvas.height = H
            ctx = canvas.getContext('2d')
            ctx.imageSmoothingEnabled = false
            HORIZON = Math.round(H * 0.4)
            HZ = HORIZON; horizonSm = HORIZON
            u = H / 176
            // the HUD scales with the SHORTER axis so it never explodes in
            // portrait, where u runs away with the height
            hs = Math.min(u, W / 256)
            kscale = Math.min(u, W / 240)
            frame = ctx.createImageData(W, H)
            px = new Uint32Array(frame.data.buffer)
            map = minimapPath(Math.round(58 * hs), Math.round(50 * hs))
            // Size the visible box exactly at the source aspect so the canvas
            // never stretches (no object-contain) — the #4393/#4397 chrome-dock
            // doctrine, matching Contra/Emberwood/Outpost/CometDriftHD.
            sc = Math.min(contentW / W, contentH / H)
            canvas.style.width = `${Math.floor(W * sc)}px`
            canvas.style.height = `${Math.floor(H * sc)}px`
        }
        relayout()
        relayoutRef.current = relayout
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => relayout()) : null
        if (ro) ro.observe(host)
        const onWinResize = () => relayout()
        window.addEventListener('resize', onWinResize)

        // #8440: one badge geometry for draw and tap. Square viewports (the
        // gate above) seat the plate between the 0.695H prompt lane (bottom
        // glyph row 121) and the footer band (source row ~142 at the tightest
        // measured square window, 440x420): 0.75H with a 10-row half-height
        // puts it at 122..141, clear of the chevron row (ends 112). Landscape
        // keeps the default 0.84H band byte-identical — the #1737 thumb/hit
        // pins in cometcheck still hold.
        const badgeGeom = () => cupBadgeGeom(W, H, hs, sqLanes ? { cy: Math.round(H * 0.75), hh: 10 } : undefined)

        // per-course look (#493): the ground texture is baked per circuit and
        // cached by course id; the sky/dust/haze constants re-anchor to the
        // selected palette every time the selector moves.
        const sky = buildSky()
        const S = buildSprites()
        const groundCache = {}
        const archCache = {}
        const sceneryCache = {}
        let gnd = null
        let gnd0 = null // #1696: the pristine bake — fresh races heal back to it
        let gndMarks = null // the marks Map currently painted into gnd
        let gndRubber = null // #5776: the rubber Map currently painted into gnd
        let OUT_C = 0
        let FAR_C = 0
        let NEAR_C = 0
        let SUN_C = 0
        let GLOW_C = 0
        let GLINT_C = 0
        let APRON_C = '#000000'
        let SKY_TOP = [0, 0, 0]
        let SKY_MID = [0, 0, 0]
        let SKY_LOW = [0, 0, 0]
        let sunLift = 30
        const applyCourse = (id) => {
            selectCourse(id)
            const pal = paletteFor(COURSE.palette)
            DUST_C = ABGR(pal.apronMid)
            HAZE = hexRGB(pal.skyLow)
            OUT_C = ABGR(pal.apronMid)
            FAR_C = ABGR(pal.mesaFar)
            NEAR_C = ABGR(pal.mesaNear)
            SUN_C = ABGR(pal.sun)
            GLOW_C = ABGR(pal.sunGlow)
            GLINT_C = ABGR(pal.glint)
            APRON_C = pal.apron
            SKY_TOP = hexRGB(pal.skyTop)
            SKY_MID = hexRGB(pal.skyMid)
            SKY_LOW = hexRGB(pal.skyLow)
            sunLift = COURSE.palette === 'noon' ? 74 : 30
            if (!groundCache[COURSE.id]) groundCache[COURSE.id] = new Uint32Array(buildGround(pal).data.buffer)
            gnd0 = groundCache[COURSE.id]
            gnd = new Uint32Array(gnd0)
            gndMarks = null
            map = minimapPath(Math.round(58 * hs), Math.round(50 * hs))
        }
        applyCourse(COURSE.id)

        const g = makeGame(0)
        gameRef.current = g
        // #1696: fold this tick's sand deformation into the bake the Mode 7
        // loop already samples. Depth steps tint the pristine texel (0.11 per
        // step — lip +11%, crater core −33%); a NEW game (marks Map changed
        // identity) heals the whole bake flat, so every race starts on smooth
        // sand. The sim never reads any of this back — physics untouched.
        const applyDeform = () => {
            if (gndMarks !== g.marks || gndRubber !== g.rubber) {
                gnd.set(gnd0); gndMarks = g.marks; gndRubber = g.rubber
            }
            if (!g.markDelta.length && !(g.rubberDelta && g.rubberDelta.length)) return
            for (const [key, d] of g.markDelta) {
                const c = gnd0[key]
                // #1718 cliff chips: the decal depth range (>= crack) is a
                // coal-toned scar painted over the strata, not a sand tint —
                // a chip blends hardest, its crack dashes lighter; the flow
                // decays one step per pulse, so scars fade chip → crack →
                // dents → pristine on the same queue.
                if (d >= SAND.crack) {
                    const mx = d >= SAND.chip ? 0.62 : 0.42
                    const r = Math.round((c & 255) * (1 - mx) + 26 * mx)
                    const gg = Math.round(((c >> 8) & 255) * (1 - mx) + 20 * mx)
                    const b = Math.round(((c >> 16) & 255) * (1 - mx) + 16 * mx)
                    gnd[key] = 0xff000000 | (b << 16) | (gg << 8) | r
                    continue
                }
                // #1718 item 4: depth>=2 cells are packed soil, not flat tint —
                // the tread law splits the step into diagonal dashes whose mean
                // is exactly 0.11 per depth, so the rut keeps its darkness and
                // stops reading like a sticker. Rolls/lips (d < 2) stay flat.
                const tx0 = key % TEX
                const f = 1 - 0.11 * d * rutTexel(tx0, (key - tx0) / TEX, d)
                const r = Math.max(0, Math.min(255, Math.round((c & 255) * f)))
                const gg = Math.max(0, Math.min(255, Math.round(((c >> 8) & 255) * f)))
                const b = Math.max(0, Math.min(255, Math.round(((c >> 16) & 255) * f)))
                gnd[key] = 0xff000000 | (b << 16) | (gg << 8) | r
            }
            g.markDelta.length = 0
            // #5776: the road remembers the drift ladder — rubber folds over
            // the PRISTINE asphalt with the same tread law (rutTexel dashes at
            // depth >=2 keep the mean exact: RUBBER.k per step). Rubber texels
            // are road-only by construction, so this never touches a sand rut;
            // it never heals — the road keeps the race, a fresh game heals it
            // flat with the bake above.
            if (g.rubberDelta && g.rubberDelta.length) {
                for (const [key, d] of g.rubberDelta) {
                    const c = gnd0[key]
                    const tx0 = key % TEX
                    const f = 1 - RUBBER.k * d * rutTexel(tx0, (key - tx0) / TEX, d)
                    const r = Math.max(0, Math.min(255, Math.round((c & 255) * f)))
                    const gg = Math.max(0, Math.min(255, Math.round(((c >> 8) & 255) * f)))
                    const b = Math.max(0, Math.min(255, Math.round(((c >> 16) & 255) * f)))
                    gnd[key] = 0xff000000 | (b << 16) | (gg << 8) | r
                }
                g.rubberDelta.length = 0
            }
        }
        const keys = keysRef.current
        const st = { screen: 'attract', endT: 0, plan: true }
        screenRef.current = 'attract'

        // #1737: the COMET CUP — the three-race points grand prix (#419 cups).
        // Armed with `C` or the title badge; races start the usual way. All the
        // rules live in cup.js (pure, Node-audited); this is the shell's state.
        let cupOn = false
        let cup = makeCup()
        let cupSeed0 = 0

        const BEST_KEY = 'arcade.comet.bestLap'
        const TOP_KEY = 'arcade.comet.topLaps'
        const readBest = () => { try { return Number(localStorage.getItem(BEST_KEY)) || 0 } catch { return 0 } }
        st.best = readBest()
        const readTop = () => {
            try {
                const t = JSON.parse(localStorage.getItem(TOP_KEY) || '[]')
                return Array.isArray(t) ? t.filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => a - b).slice(0, 3) : []
            } catch { return [] }
        }
        st.top = readTop()

        let raf = 0; let acc = 0; let last = performance.now()
        let camA = g.karts[0].a
        let shake = 0
        // #1690: the LINK pop — gold chain callout in the sky band after a
        // mid-boost re-seat (n = chain count at the moment of the link).
        // #5769 item 5: the tracker rides the fixed-step event drain, not the
        // silent-early-return sfx path, so an attract reads the same event
        // the race mode does. Who pays the chain is part of the surface, so
        // the driver name rides alongside the count.
        let linkAt = -99; let linkN = 0; let linkWho = null
        let prevPlace = g.karts[0].place
        // boost feel: the FOV punch lerps toward its target so each tier
        // landing kicks the world back instead of snapping it
        let fovK = 0
        const BASE_PP = 540
        const BASE_BACK = 88
        const CAM_H = 46

        const sfx = (evs, live) => {
            if (!live) return
            // #440 item 5: the pack's gold releases pop a quieter distant
            // sweep — attenuated by the gap to the player, nearest two only
            // so a three-wide release never stacks into a wall of noise.
            const P0 = g.karts[0]
            const distant = []
            for (const ev of evs) {
                if (ev.e === 'count') audioController.playTone(660, 0.12, 'square', 0.12)
                if (ev.e === 'go') audioController.playSweep(440, 880, 0.4, 'square', 0.14)
                if (ev.e === 'boost' && ev.who === 'COMET') {
                    audioController.playSweep(300 + ev.tier * 190, 1150 + ev.tier * 170, 0.34 + ev.tier * 0.14, 'square', 0.11 + ev.tier * 0.02)
                    shake = Math.max(shake, 4 + ev.tier * 3)
                }
                if (ev.e === 'boost' && ev.who !== 'COMET') {
                    const K = g.karts.find((k) => k.name === ev.who)
                    if (K) distant.push({ fx: rivalBoostFx(Math.hypot(K.x - P0.x, K.y - P0.y), ev.tier), tier: ev.tier })
                }
                if (ev.e === 'tier' && ev.who === 'COMET') audioController.playSweep(560 + ev.tier * 210, 960 + ev.tier * 280, 0.08, 'square', 0.07)
                // #1690: the chain chirp climbs with the link count — x3 lands
                // on a high bright knife-edge, distinct from any tier crossing
                if (ev.e === 'link' && ev.who === 'COMET') {
                    audioController.playSweep(760 + ev.n * 200, 1560 + ev.n * 300, 0.1 + ev.n * 0.03, 'square', 0.085)
                }
                if (ev.e === 'spin' && ev.who === 'COMET') { audioController.playNoise(0.35, 0.18); shake = 26; rumble(300, 1) }
                if (ev.e === 'bump' && ev.who === 'COMET') { audioController.playNoise(0.12, 0.15); shake = 10; rumble(100, 0.4) }
                if (ev.e === 'lap' && ev.who === 'COMET') { audioController.playTone(880, 0.1, 'square', 0.12); audioController.playTone(1320, 0.1, 'square', 0.08) }
                if (ev.e === 'end') { if (ev.place === 1) audioController.playFanfare(); else audioController.playDeath() }
            }
            distant.sort((a, b) => b.fx.vol - a.fx.vol)
            for (const d of distant.slice(0, 2)) {
                if (d.fx.vol < 0.004) break
                audioController.playSweep(d.fx.lo, d.fx.hi, d.fx.dur, d.fx.far ? 'triangle' : 'square', d.fx.vol)
            }
        }

        // #5769 item 2: the field hunt reads at speed. Every RIVAL link pop
        // (#5758's chain hunt paying a re-seat) spawns a world-anchored burst
        // in the rival's livery — drawFx rings it around the kart for 20
        // ticks, wider with the chain count, and x3 (LINK.max) lands the
        // arrival beat with a white flash ring. The spawn rides the fixed-step
        // event drain, so popsTotal is as deterministic as the sim itself
        // (cometplay gates it); the player's own link keeps its sky-band
        // callout — this is the field's half of the juice bar.
        const chainFx = (evs) => {
            for (const ev of evs) {
                if (ev.e !== 'link' || ev.who === 'COMET') continue
                const K = g.karts.find((k) => k.name === ev.who)
                if (!K) continue
                fx.pops.push({ x: K.x, y: K.y, n: ev.n, at: g.tick, c: LIVERY_DOT[K.color] || '#e8dcc4' })
                fx.popsTotal++
            }
            if (fx.pops.length > 16) fx.pops.splice(0, fx.pops.length - 16)
        }

        // #440 item 6: the engine bed is a voice, not a metronome. engineVoice
        // (engineSfx.js) is the pure law — pitch rides speed + boost tier and
        // wobbles on two slow sines, the pop period is continuous (no
        // round(v) gear-step) — while driftScrape adds a kerb crackle under
        // held drifts and sandWhoosh a low bed off-road. Phases accumulate
        // here; the laws stay pure so cometcheck can gate them.
        let engAcc = 0; let scrapeAcc = 0; let whooshAcc = 0; let ambAcc = 0
        const engine = (live) => {
            if (!live || g.phase !== 'race') { engAcc = 0; scrapeAcc = 0; whooshAcc = 0; ambAcc = 0; return }
            const P = g.karts[0]
            const e = engineVoice(P.v, P.boostT > 0 ? P.boostTier : -1, g.tick)
            if (!e) return
            engAcc += 1 / e.period
            if (engAcc >= 1) { engAcc -= 1; audioController.playTone(e.freq, 0.035, 'square', e.vol) }
            const sc = driftScrape(P.driftT, P.v)
            if (sc) { scrapeAcc += 1 / sc.period; if (scrapeAcc >= 1) { scrapeAcc -= 1; audioController.playFilteredNoise(sc.dur, sc.vol, sc.freq) } } else scrapeAcc = 0
            const ws = sandWhoosh(P.offroad, P.v)
            if (ws) { whooshAcc += 1 / ws.period; if (whooshAcc >= 1) { whooshAcc -= 1; audioController.playFilteredNoise(ws.dur, ws.vol, ws.freq) } } else whooshAcc = 0
            // #511 item 5: the lights have a sound — a soft pad under the
            // engine bed, tuned by the course palette (dawn low + cool, noon
            // thin + bright, dusk warm), so the circuits don't all smell of
            // the same dusk canyon air.
            const am = ambienceFor(COURSE.palette)
            ambAcc += 1 / am.period
            if (ambAcc >= 1) { ambAcc -= 1; audioController.playTone(am.freq, (am.period / 60) * 0.9, am.type, am.vol) }
        }

        const project = (wx, wy) => {
            const dx = wx - g.karts[0].x; const dy = wy - g.karts[0].y
            const ca = Math.cos(camA); const sa = Math.sin(camA)
            return { f: dx * ca + dy * sa, l: dx * -sa + dy * ca }
        }

        const raster = () => {
            const p = g.karts[0]
            const bobTarget = Math.max(-6, Math.min(6, (p.grade || 0) * 46 + (p.h || 0) * ELEV_SCREEN))
            horizonSm += (bobTarget - horizonSm) * 0.18
            HZ = HORIZON + Math.round(horizonSm)
            const ca = Math.cos(camA); const sa = Math.sin(camA)
            const pp = BASE_PP * (1 + fovK)
            const back = BASE_BACK * (1 + fovK * 1.7)
            const cx = p.x - ca * back; const cy = p.y - sa * back
            const aN = ((camA / (Math.PI * 2)) * 512) % 512
            const gN = ((camA / (Math.PI * 2)) * 512) % 512
            const cA = ((camA / (Math.PI * 2)) * 256 * 1.6 + g.tick * 0.03) % 256
            const sun = sunLayout(camA, W, pp, u, HZ, sunLift)
            const sunX = sun.visible ? sun.sunX : W + 4096
            const sunY = sun.sunY
            for (let y = 0; y < HZ; y++) {
                const t = y / Math.max(1, HZ)
                let sr, sg, sb
                if (t < 0.55) { const w = t / 0.55; sr = SKY_TOP[0] + (SKY_MID[0] - SKY_TOP[0]) * w; sg = SKY_TOP[1] + (SKY_MID[1] - SKY_TOP[1]) * w; sb = SKY_TOP[2] + (SKY_MID[2] - SKY_TOP[2]) * w }
                else { const w = (t - 0.55) / 0.45; sr = SKY_MID[0] + (SKY_LOW[0] - SKY_MID[0]) * w; sg = SKY_MID[1] + (SKY_LOW[1] - SKY_MID[1]) * w; sb = SKY_MID[2] + (SKY_LOW[2] - SKY_MID[2]) * w }
                const row = (sr | 0) | ((sg | 0) << 8) | ((sb | 0) << 16) | 0xff000000
                let o = y * W
                for (let x = 0; x < W; x++) {
                    const nh = sky.near[(x + gN | 0) & 511] * u
                    if (y > HZ - nh) { px[o++] = y > HZ - nh + Math.round(3 * u) ? NEAR_C : FAR_C; continue }
                    const fh = sky.far[(x + aN * 0.62 | 0) & 511] * u
                    if (y > HZ - fh) { px[o++] = FAR_C; continue }
                    const dxS = x - sunX; const dyS = y - sunY
                    const d2 = dxS * dxS + dyS * dyS
                    if (d2 < 260 * u * u) { px[o++] = SUN_C; continue }
                    if (d2 < 620 * u * u) { px[o++] = GLOW_C; continue }
                    if (y < HZ - 6 && sky.glint[((y * 256) + ((x + cA) & 255)) | 0]) { px[o++] = GLINT_C; continue }
                    px[o++] = row
                }
            }
            for (let y = HZ; y < H; y++) {
                const dd = (CAM_H * pp) / (y - HZ + 0.6)
                const dl = dd / pp
                const fr = dd > 1700 ? Math.min(0.8, (dd - 1700) / 1250) : 0
                const cosd = ca * dd; const sind = sa * dd
                let wx = cx + cosd + sa * (W / 2) * dl
                let wy = cy + sind - ca * (W / 2) * dl
                const stepX = -sa * dl; const stepY = ca * dl
                let o = y * W
                if (fr > 0) {
                    for (let x = 0; x < W; x++) {
                        const tx = (wx * TEX_S) | 0; const ty = (wy * TEX_S) | 0
                        const c = (tx < 0 || ty < 0 || tx >= TEX || ty >= TEX) ? OUT_C : gnd[ty * TEX + tx]
                        const r = c & 255; const gg = (c >> 8) & 255; const b = (c >> 16) & 255
                        px[o++] = ((r + (HAZE[0] - r) * fr) | 0) | (((gg + (HAZE[1] - gg) * fr) | 0) << 8) | (((b + (HAZE[2] - b) * fr) | 0) << 16) | 0xff000000
                        wx += stepX; wy += stepY
                    }
                } else {
                    for (let x = 0; x < W; x++) {
                        const tx = (wx * TEX_S) | 0; const ty = (wy * TEX_S) | 0
                        px[o++] = (tx < 0 || ty < 0 || tx >= TEX || ty >= TEX) ? OUT_C : gnd[ty * TEX + tx]
                        wx += stepX; wy += stepY
                    }
                }
            }
            ctx.putImageData(frame, 0, 0)
        }

        // the landmark that marks the line — each circuit grew its own; the
        // keystone carries the course name (#493). #502 item 2: the bowl's is
        // a start-finish timing gantry — a wide bridge, not a sandstone arch.
        const gantryFor = () => {
            const pal = paletteFor(COURSE.palette)
            const c = document.createElement('canvas'); c.width = 300; c.height = 170
            const x = c.getContext('2d'); x.imageSmoothingEnabled = false
            const tower = (tx) => {
                x.fillStyle = pal.rockMid; x.fillRect(tx, 34, 36, 136)
                x.fillStyle = pal.rimLit; x.fillRect(tx, 34, 36, 4)
                x.fillStyle = pal.rockDark; x.fillRect(tx + 25, 34, 11, 136)
                x.strokeStyle = pal.outline; x.lineWidth = 2; x.strokeRect(tx, 34, 36, 136)
                x.strokeStyle = pal.crack; x.lineWidth = 2
                for (let i = 0; i < 4; i++) {
                    x.beginPath(); x.moveTo(tx + 2, 52 + i * 30); x.lineTo(tx + 34, 72 + i * 30); x.stroke()
                    x.beginPath(); x.moveTo(tx + 34, 52 + i * 30); x.lineTo(tx + 2, 72 + i * 30); x.stroke()
                }
            }
            tower(6); tower(258)
            x.fillStyle = pal.rockLight; x.fillRect(6, 18, 288, 16)
            x.strokeStyle = pal.outline; x.lineWidth = 2; x.strokeRect(6, 18, 288, 16)
            x.strokeStyle = pal.crack; x.lineWidth = 2
            for (let i = 0; i < 7; i++) {
                const bx = 10 + i * 40
                x.beginPath(); x.moveTo(bx, 8); x.lineTo(bx + 40, 18); x.stroke()
                x.beginPath(); x.moveTo(bx + 40, 8); x.lineTo(bx, 18); x.stroke()
            }
            x.fillStyle = pal.rockDark; x.fillRect(6, 8, 4, 12); x.fillRect(290, 8, 4, 12)
            x.fillStyle = '#20242c'; x.fillRect(112, 34, 76, 22)
            x.strokeStyle = pal.outline; x.lineWidth = 2; x.strokeRect(112, 34, 76, 22)
            const lamps = ['#d03028', '#e0a030', '#30b048']
            for (let i = 0; i < 3; i++) { x.fillStyle = lamps[i]; x.fillRect(120 + i * 22, 39, 14, 12) }
            const flag = (fx) => {
                for (let r = 0; r < 2; r++) for (let q = 0; q < 2; q++) {
                    x.fillStyle = (r + q) % 2 ? '#101010' : '#f0ead8'
                    x.fillRect(fx + q * 5, 18 + r * 5, 5, 5)
                }
            }
            flag(12); flag(283)
            return c
        }
        // #11450 scout round 1: the course name rode the keystone/beam — the
        // gantry's at sprite rows 16-25, the arch's at 20-29 — the first bands
        // the projection lifts off the top of the frame as the landmark passes
        // overhead, so every lap under it (attract and race alike) stranded
        // half-glyphs on the sky (the scout's top-band crops caught SUNSET
        // GULCH's arch mid-shear). The sign is its own sprite layer now:
        // drawn right after the landmark at the same projection, and skipped
        // the moment its glyph row would clip — it leaves whole or not at all,
        // never in halves. Baselines stay per-landmark so the sign looks
        // byte-identical while it is fully on screen; CREST row = baseline
        // minus the 10-row cap at scale 2. Dune and windmill keep their names
        // baked in — the dune writes its on the dune face (rows 59-70) and the
        // windmill's on its pad (rows 156-166), both low in the sprite where
        // the projection never shears them.
        const crestCache = {}
        const crestFor = (name, landmark) => {
            const key = landmark + '|' + name
            if (crestCache[key]) return crestCache[key]
            const c = document.createElement('canvas'); c.width = 300; c.height = 170
            const x = c.getContext('2d'); x.imageSmoothingEnabled = false
            const pal = paletteFor(COURSE.palette)
            x.fillStyle = pal.bone; drawText(x, name, 150, landmark === 'gantry' ? 26 : 30, pal.bone, 2, 'center')
            crestCache[key] = c
            return c
        }
        // #511 item 3: CORKSCOMB's line structure is the dune itself — the
        // silhouette comes from art.js's duneCrest law (main crest with a
        // gentle windward shoulder, steeper slipface, a second dune behind),
        // sand-coloured with grain ripples, crest blow-off wisps and the
        // course name written on the crest where the arch's keystone sat.
        const DUNE_MAIN = DUNE.mainX
        const duneFor = (name) => {
            const pal = paletteFor(COURSE.palette)
            const c = document.createElement('canvas'); c.width = 300; c.height = 170
            const x = c.getContext('2d'); x.imageSmoothingEnabled = false
            const top = (fx) => 170 - (26 + 92 * duneCrest(fx))
            for (let i = 0; i < 300; i++) {
                const fx = i / 299
                const y0 = Math.round(top(fx))
                x.fillStyle = fx < DUNE_MAIN ? pal.apron : pal.apronShade
                x.fillRect(i, y0, 1, 170 - y0)
                x.fillStyle = pal.crack
                x.fillRect(i, y0, 1, 1)
                if (i % 7 === 0) {             x.fillStyle = pal.grain; x.fillRect(i, y0 + 5 + ((i % 21) / 3 | 0), 4, 1) }
            }
            x.fillStyle = pal.apronMid
            x.fillRect(0, 150, 300, 20)
            x.fillStyle = pal.rimLit
            for (let i = 0; i < 4; i++) x.fillRect(132 + i * 16, 44 + i * 5 + (i % 2) * 3, 10 - i * 2, 1)
            x.fillStyle = pal.coal
            drawText(x, name, 128, 71, pal.coal, 2, 'center')
            x.fillStyle = pal.bone
            drawText(x, name, 127, 69, pal.bone, 2, 'center')
            return c
        }
        // #530 item 3: DRY LAKE BED's line structure is the old farm windmill
        // by the start line — a lattice tower, a spoked wheel and a tail vane,
        // bleached like everything else on the salt flat, course name on the
        // concrete pad at its foot.
        const windmillFor = (name) => {
            const pal = paletteFor(COURSE.palette)
            const c = document.createElement('canvas'); c.width = 300; c.height = 170
            const x = c.getContext('2d'); x.imageSmoothingEnabled = false
            x.fillStyle = pal.concrete; x.fillRect(96, 152, 108, 18)
            x.strokeStyle = pal.outline; x.lineWidth = 2; x.strokeRect(96, 152, 108, 18)
            x.fillStyle = pal.coal; drawText(x, name, 150, 166, pal.coal, 2, 'center')
            x.strokeStyle = pal.outline; x.lineWidth = 3
            x.beginPath(); x.moveTo(126, 152); x.lineTo(142, 56); x.stroke()
            x.beginPath(); x.moveTo(174, 152); x.lineTo(158, 56); x.stroke()
            x.lineWidth = 2; x.strokeStyle = pal.rockDark
            for (let i = 0; i < 5; i++) {
                const t0 = i / 5; const t1 = (i + 1) / 5
                const lx0 = 126 + (142 - 126) * t0; const rx0 = 174 + (158 - 174) * t0; const y0 = 152 - (152 - 56) * t0
                const lx1 = 126 + (142 - 126) * t1; const rx1 = 174 + (158 - 174) * t1; const y1 = 152 - (152 - 56) * t1
                x.beginPath(); x.moveTo(lx0, y0); x.lineTo(rx1, y1); x.stroke()
                x.beginPath(); x.moveTo(rx0, y0); x.lineTo(lx1, y1); x.stroke()
                x.strokeStyle = pal.outline; x.beginPath(); x.moveTo(lx1, y1); x.lineTo(rx1, y1); x.stroke()
                x.strokeStyle = pal.rockDark
            }
            const hub = [150, 44]
            x.strokeStyle = pal.outline; x.lineWidth = 2
            for (let b = 0; b < 8; b++) {
                const an = (b / 8) * Math.PI * 2
                x.beginPath(); x.moveTo(hub[0], hub[1])
                x.lineTo(hub[0] + Math.cos(an) * 30, hub[1] + Math.sin(an) * 30); x.stroke()
            }
            x.strokeStyle = pal.rimLit; x.lineWidth = 1
            x.beginPath(); x.arc(hub[0], hub[1], 30, 0, Math.PI * 2); x.stroke()
            x.fillStyle = pal.coal; x.fillRect(hub[0] - 3, hub[1] - 3, 6, 6)
            x.fillStyle = pal.rockMid; x.fillRect(180, 38, 26, 10)
            x.strokeStyle = pal.outline; x.lineWidth = 1.5; x.strokeRect(180, 38, 26, 10)
            x.beginPath(); x.moveTo(153, 44); x.lineTo(180, 43); x.stroke()
            return c
        }
        const archFor = (name) => {
            if (archCache[name]) return archCache[name]
            if (COURSE.landmark === 'gantry') { archCache[name] = gantryFor(); return archCache[name] }
            if (COURSE.landmark === 'dune') { archCache[name] = duneFor(name); return archCache[name] }
            if (COURSE.landmark === 'windmill') { archCache[name] = windmillFor(name); return archCache[name] }
            const pal = paletteFor(COURSE.palette)
            const c = document.createElement('canvas'); c.width = 300; c.height = 170
            const x = c.getContext('2d'); x.imageSmoothingEnabled = false
            const leg = (lx) => {
                x.fillStyle = pal.rockMid; x.fillRect(lx, 40, 44, 130)
                x.fillStyle = pal.rimLit; x.fillRect(lx, 40, 44, 5)
                x.fillStyle = pal.rockDark; x.fillRect(lx + 30, 40, 14, 130)
                x.fillStyle = pal.crack
                for (let i = 0; i < 5; i++) x.fillRect(lx + 4 + (i * 17) % 36, 52 + i * 24, 2, 14)
                x.strokeStyle = pal.outline; x.lineWidth = 2; x.strokeRect(lx, 40, 44, 130)
            }
            leg(8); leg(248)
            // the span: a weathered arching band with a darker underside
            x.fillStyle = pal.rockMid
            x.beginPath()
            x.moveTo(8, 52); x.quadraticCurveTo(150, -18, 292, 52); x.lineTo(292, 76); x.quadraticCurveTo(150, 10, 8, 76)
            x.closePath(); x.fill()
            x.strokeStyle = pal.outline; x.lineWidth = 2; x.stroke()
            x.fillStyle = pal.rimLit
            x.beginPath()
            x.moveTo(8, 52); x.quadraticCurveTo(150, -18, 292, 52); x.lineTo(292, 58); x.quadraticCurveTo(150, -12, 8, 58)
            x.closePath(); x.fill()
            // the keystone
            x.fillStyle = pal.rockLight; x.fillRect(138, 12, 24, 26)
            x.strokeStyle = pal.outline; x.lineWidth = 1.6; x.strokeRect(138, 12, 24, 26)
            // #11450: the keystone name left the sprite for its own crest layer
            // (crestFor) so it can leave whole instead of shearing in half.
            archCache[name] = c
            return c
        }
        const S_cactus = () => {
            if (sceneryCache.cactus) return sceneryCache.cactus
            const c = document.createElement('canvas'); c.width = 46; c.height = 90
            const x = c.getContext('2d'); x.imageSmoothingEnabled = false
            const pal = paletteFor(COURSE.palette)
            x.fillStyle = pal.cactus; x.fillRect(19, 12, 8, 74)
            x.fillStyle = pal.cactusLt; x.fillRect(19, 12, 3, 74)
            x.fillStyle = pal.cactus; x.fillRect(6, 34, 8, 26); x.fillRect(6, 34, 21, 8)
            x.fillRect(32, 46, 8, 22); x.fillRect(19, 46, 21, 8)
            x.strokeStyle = pal.outline; x.lineWidth = 1.5
            x.strokeRect(19, 12, 8, 74)
            sceneryCache.cactus = c
            return c
        }
        const S_hoodoo = () => {
            if (sceneryCache.hoodoo) return sceneryCache.hoodoo
            const c = document.createElement('canvas'); c.width = 90; c.height = 150
            const x = c.getContext('2d'); x.imageSmoothingEnabled = false
            const pal = paletteFor(COURSE.palette)
            x.fillStyle = pal.hoodoo
            x.beginPath(); x.moveTo(24, 150); x.lineTo(36, 34); x.lineTo(56, 40); x.lineTo(64, 150); x.closePath(); x.fill()
            x.fillStyle = pal.rockDark
            x.beginPath(); x.moveTo(56, 40); x.lineTo(64, 150); x.lineTo(48, 150); x.closePath(); x.fill()
            x.fillStyle = pal.hoodooCap
            x.beginPath(); x.moveTo(22, 40); x.lineTo(36, 24); x.lineTo(60, 30); x.lineTo(70, 44); x.closePath(); x.fill()
            x.strokeStyle = pal.outline; x.lineWidth = 1.5; x.stroke()
            x.fillStyle = pal.crack; x.fillRect(40, 60, 2, 18); x.fillRect(48, 92, 2, 16)
            sceneryCache.hoodoo = c
            return c
        }

        // #2388: the canyon walls stand up. The rim loops (art.js strataAt —
        // the same law the sim clamps karts at, #1498) extrude to true
        // vertical faces: each visible track segment becomes a quad from the
        // ground (z=0) to the escape-law height (wallRise), projected with the
        // sprite pinhole (s = BASE_PP/f; height shifts y only). Faces paint the
        // strata VERTICALLY — foot shadow, dark, mid, light, lit rim at the
        // law's own thickness fractions — capped by a rim line, fractured by
        // hash-offset cracks, hazed on the ground's own `fr` law and darkened
        // on the outside of banked sweepers (bankAt ≥ 0.6, #502's cue). Quads
        // merge into drawSprites' far→near sort, so rock and karts occlude
        // honestly. Renderer-only: no sim number reads any of it.
        const WALL_STRIDE = 2
        // #2395 item 1: the crest silhouette is only as smooth as its vertex
        // spacing. Beyond WALL_STRIDE_NEAR a stride-2 chord every ~50px of arc
        // is cheap and the haze forgives it; nearer, the chords show as facets
        // on long straights, so those segments break stride 1 (and there are
        // few of them — the cost is per-visible-segment, not per-track).
        const WALL_STRIDE_NEAR = 520
        const WALL_NEAR = 34
        const WALL_FAR = 2600
        const wallHash = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v) }
        const buildWalls = () => {
            const pal = paletteFor(COURSE.palette)
            const out = []
            for (const s of [1, -1]) {
                let i = 0
                while (i < TRACK.N) {
                    const q = TRACK.pts[i]
                    const n0x = Math.cos(q.a + Math.PI / 2) * s; const n0y = Math.sin(q.a + Math.PI / 2) * s
                    const lat0 = strataAt(i, s)[0]
                    const pr0 = project(q.x + n0x * lat0, q.y + n0y * lat0)
                    const step = pr0.f > 0 && pr0.f < WALL_STRIDE_NEAR ? 1 : WALL_STRIDE
                    const j = (i + step) % TRACK.N
                    const q2 = TRACK.pts[j]
                    const n1x = Math.cos(q2.a + Math.PI / 2) * s; const n1y = Math.sin(q2.a + Math.PI / 2) * s
                    const lat1 = strataAt(j, s)[0]
                    const pr1 = project(q2.x + n1x * lat1, q2.y + n1y * lat1)
                    if (Math.max(pr0.f, pr1.f) < WALL_NEAR || Math.min(pr0.f, pr1.f) > WALL_FAR) { i += step; continue }
                    const sA = BASE_PP / pr0.f; const sB = BASE_PP / pr1.f
                    const xb0 = W / 2 + pr0.l * sA; const xb1 = W / 2 + pr1.l * sB
                    if (Math.max(xb0, xb1) < -4 || Math.min(xb0, xb1) > W + 4) { i += step; continue }
                    const h0 = wallRise(i, s); const h1 = wallRise(j, s)
                    const yb0 = HZ + CAM_H * sA; const yb1 = HZ + CAM_H * sB
                    const yt0 = HZ + (CAM_H - h0) * sA; const yt1 = HZ + (CAM_H - h1) * sB
                    const f = (pr0.f + pr1.f) / 2
                    const bk = bankAt(i)
                    const shade = bk >= 0.6 && s === -(Math.sign(q.k) || 1) ? 0.16 * Math.min(1, bk) : 0
                    const fr = f > 1700 ? Math.min(0.8, (f - 1700) / 1250) : 0
                    out.push({ kind: 'w', f, xb0, yb0, xb1, yb1, yt0, yt1, sA,
                        breaks: strataBreaks(i, s), pal, shade, fr, crack: wallCrack(i, s) ? 1 : 0, sd: wallSun(i, s), h: wallHash(i * 4 + (s > 0 ? 1 : 2)), seed: wallHash(i * 11 + (s > 0 ? 3 : 9)) })
                    i += step
                }
            }
            return out
        }
        // #6483 art pass: the face is SNES-era strata, not a smooth wash. Five
        // hard tonal bands foot-to-rim — the palette's own five rock roles, with
        // rockShadow finally painting the foot — an erosion shelf (coal line +
        // sun-kissed lip) at every boundary so the steps read as rock ledges,
        // and seeded speckle grain on the face. Quads under 5px of screen height
        // keep the old smooth gradient: the haze owns them anyway. Renderer-only:
        // no sim number reads any of it, and the break fractions stay the sim's
        // own strata law (#1498), so the escape law is untouched.
        const WALL_BANDS = ['rockShadow', 'rockDark', 'rockMid', 'rockLight', 'rimLit']
        const drawWallQuad = (w) => {
            const P = w.pal
            const br = w.breaks
            // #6940: the lit strata own the face. The dark foot bands keep
            // their order and their shelves but give up height to rockLight /
            // rimLit, so the wall reads as lit sandstone closing in at speed
            // instead of a dark slab with a tan top edge. Renderer-only: the
            // break fractions below stay the sim's own strata law (#1498).
            const rimSplit = br[2] + (1 - br[2]) * 0.34
            const bandT = [0, br[0] * 0.6, br[1] * 0.78, br[2] * 0.92, rimSplit, 1]
            const ly = (t) => w.yb0 + (w.yt0 - w.yb0) * t
            const ry = (t) => w.yb1 + (w.yt1 - w.yb1) * t
            const fullQuad = () => {
                ctx.beginPath()
                ctx.moveTo(w.xb0, w.yb0)
                ctx.lineTo(w.xb1, w.yb1)
                ctx.lineTo(w.xb1, w.yt1)
                ctx.lineTo(w.xb0, w.yt0)
                ctx.closePath()
            }
            if (Math.max(Math.abs(w.yb0 - w.yt0), Math.abs(w.yb1 - w.yt1)) < 5) {
                const g = ctx.createLinearGradient(w.xb0, w.yb0, w.xb0, w.yt0)
                g.addColorStop(0, P.rockDark)
                g.addColorStop(br[0], P.rockMid)
                g.addColorStop(br[1], P.rockLight)
                g.addColorStop(br[2], P.rimLit)
                g.addColorStop(1, P.rimLit)
                fullQuad()
                ctx.fillStyle = g
                ctx.fill()
            } else {
                for (let b = 0; b < WALL_BANDS.length; b++) {
                    ctx.beginPath()
                    ctx.moveTo(w.xb0, ly(bandT[b]))
                    ctx.lineTo(w.xb1, ry(bandT[b]))
                    ctx.lineTo(w.xb1, ry(bandT[b + 1]))
                    ctx.lineTo(w.xb0, ly(bandT[b + 1]))
                    ctx.closePath()
                    ctx.fillStyle = P[WALL_BANDS[b]]
                    ctx.fill()
                }
                // erosion shelves: coal at the step, sun on the lip above it
                const lw = Math.max(1, Math.round(w.sA))
                for (let b = 1; b < bandT.length - 1; b++) {
                    const t = bandT[b]
                    // #6940: shelves carry the ledge read at speed — a touch
                    // deeper coal under, a touch hotter sun lip above.
                    ctx.strokeStyle = 'rgba(24, 12, 8, 0.5)'
                    ctx.lineWidth = lw
                    ctx.beginPath(); ctx.moveTo(w.xb0, ly(t)); ctx.lineTo(w.xb1, ry(t)); ctx.stroke()
                    ctx.strokeStyle = 'rgba(255, 236, 200, 0.26)'
                    ctx.beginPath(); ctx.moveTo(w.xb0, ly(t) - lw); ctx.lineTo(w.xb1, ry(t) - lw); ctx.stroke()
                }
                // seeded speckle grain — four dots per quad, deterministic
                const gs = Math.min(2, lw)
                for (let k = 0; k < 4; k++) {
                    const u = wallHash(w.seed * 61 + k * 17)
                    const v = wallHash(w.seed * 97 + k * 31 + 5)
                    ctx.fillStyle = k % 2 ? 'rgba(20, 10, 6, 0.14)' : 'rgba(255, 240, 210, 0.1)'
                    ctx.fillRect(w.xb0 + (w.xb1 - w.xb0) * u, ly(v) + (ry(v) - ly(v)) * u, gs, gs)
                }
            }
            fullQuad()
            if (w.shade > 0) { ctx.fillStyle = `rgba(28, 14, 8, ${w.shade.toFixed(3)})`; ctx.fill() }
            // #2395 item 2: the dusk sun has a side — faces whose road normal
            // points down-sun soak up a warm wash, up-sun faces sit in cool
            // skylight. Capped by SUN_TINT so the strata still read through.
            if (w.sd > SUN_TINT.floor) { ctx.fillStyle = rgbaS(P.sun, Math.min(SUN_TINT.maxWarm, w.sd * 0.13).toFixed(3)); ctx.fill() }
            else if (w.sd < -SUN_TINT.floor) { ctx.fillStyle = rgbaS(P.skyTop, Math.min(SUN_TINT.maxCool, -w.sd * 0.15).toFixed(3)); ctx.fill() }
            if (w.fr > 0) { ctx.fillStyle = `rgba(${HAZE[0]}, ${HAZE[1]}, ${HAZE[2]}, ${w.fr.toFixed(3)})`; ctx.fill() }
            // vertical fracture: hash-slanted, riding the old ~30px seam law
            if (w.crack) {
                const t = 0.25 + w.h * 0.5
                ctx.strokeStyle = P.crack
                ctx.lineWidth = Math.max(1, Math.round(w.sA))
                ctx.beginPath()
                ctx.moveTo(w.xb0 + (w.xb1 - w.xb0) * t, w.yb0)
                ctx.lineTo(w.xb0 + (w.xb1 - w.xb0) * (t + (w.h - 0.5) * 0.3), w.yt0)
                ctx.stroke()
            }
            // rim cap: the sun line along the crest, in its own sandier tint
            // (#2395 item 3), laid over a coal edge one step wider — the dark
            // fringe is the depth line that keeps the parallax mesas from
            // reading through the wall's haze band (#2395 item 4).
            const capW = Math.max(1, Math.round(2 * w.sA))
            ctx.strokeStyle = rgbaS(P.outline, 0.5)
            ctx.lineWidth = capW + 2
            ctx.beginPath(); ctx.moveTo(w.xb0, w.yt0); ctx.lineTo(w.xb1, w.yt1); ctx.stroke()
            ctx.strokeStyle = P.crest
            ctx.lineWidth = capW
            ctx.beginPath(); ctx.moveTo(w.xb0, w.yt0); ctx.lineTo(w.xb1, w.yt1); ctx.stroke()
            ctx.strokeStyle = 'rgba(24, 12, 8, 0.55)'
            ctx.lineWidth = Math.max(1, Math.round(w.sA))
            ctx.beginPath(); ctx.moveTo(w.xb0, w.yb0); ctx.lineTo(w.xb1, w.yb1); ctx.stroke()
        }

        const drawSprites = () => {
            ctx.save()
            ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip()
            const eyeH = g.karts[0].h || 0
            const items = []
            for (const k of g.karts.slice(1)) {
                const sf = k.steerVis < 0 ? 0 : k.steerVis > 0 ? 2 : 1
                items.push({ x: k.x, y: k.y, a: k.a, img: S[k.color][sf][(k.anim >> 2) & 1], w: KART.w, h: KART.h, o: k, elev: k.h || 0 })
            }
            for (const sc of SCENERY) {
                const img = sc.kind === 'cactus' ? S_cactus() : S_hoodoo()
                items.push({ x: sc.x, y: sc.y, a: 0, img, w: sc.kind === 'cactus' ? 46 : 90, h: sc.kind === 'cactus' ? 90 : 150, elev: sc.elev || 0 })
            }
            const s0 = T.pts[0]
            items.push({ x: s0.x, y: s0.y, a: 0, img: archFor(COURSE.short), w: 300, h: 170, elev: s0.h || 0 })
            // #11450: the keystone sign rides as its own layer at the same
            // projection — arch and gantry only (see crestFor for why dune and
            // windmill keep theirs baked in).
            if (COURSE.landmark === 'gantry' || COURSE.landmark === 'arch') {
                items.push({ x: s0.x, y: s0.y, a: 0, img: crestFor(COURSE.short, COURSE.landmark), w: 300, h: 170, elev: s0.h || 0, crest: true, crestTop: COURSE.landmark === 'gantry' ? 16 : 20 })
            }
            for (const w of buildWalls()) items.push(w)
            items.sort((a, b) => {
                const fa = a.kind === 'w' ? a.f : project(a.x, a.y).f
                const fb = b.kind === 'w' ? b.f : project(b.x, b.y).f
                return fb - fa || ((a.kind === 'w' ? 0 : 1) - (b.kind === 'w' ? 0 : 1))
            })
            const footCap = (H - HZ) * 0.22
            for (const it of items) {
                if (it.kind === 'w') { drawWallQuad(it); continue }
                const pr = project(it.x, it.y)
                if (pr.f < 30 || pr.f > 2600) continue
                const s = BASE_PP / pr.f
                const sy = HZ + CAM_H * s + Math.max(-footCap, Math.min(footCap, spriteFootShift(it.elev, eyeH)))
                const sx = W / 2 + pr.l * s
                let w = Math.min(W * 2, it.w * s * 0.9); let h = Math.min(H * 1.6, it.h * s * 0.9)
                if (sx + w < 0 || sx - w > W) continue
                // #440 item 2: a rival that covers the view darkens and shrinks
                // so the road ahead stays readable during contact racing.
                const rv = it.o ? rivalViewFx(h, H) : { s: 1, alpha: 1 }
                w *= rv.s; h *= rv.s
                // #11450: the crest layer leaves WHOLE before its glyph row
                // would clip off the top of the frame (the stranded half-glyphs
                // under the gantry/arch). It carries no shadow of its own — the
                // landmark body beneath already sits on the ground ellipse.
                if (it.crest && sy - h + (it.crestTop * h) / 170 < 0) continue
                if (!it.crest) {
                    ctx.globalAlpha = 0.22 * rv.alpha
                    ctx.fillStyle = '#000'
                    ctx.fillRect(sx - w / 2, sy - 3 * s, w, 6 * s)
                }
                ctx.globalAlpha = rv.alpha
                ctx.save()
                ctx.translate(sx, sy - h / 2)
                if (it.o) ctx.rotate(it.o.a - camA)
                ctx.drawImage(it.img, -w / 2, -h / 2, w, h)
                if (it.o && it.o.braking && h > 10) {
                    // brake lights: twin red lamps in the tail, haloed when the
                    // pack is close enough to matter (#426)
                    const ps = w / KART.w
                    ctx.fillStyle = 'rgba(255,64,32,0.32)'
                    ctx.fillRect(-w / 2 + 21 * ps, -h / 2 + 43 * ps, 13 * ps, 8 * ps)
                    ctx.fillRect(-w / 2 + 42 * ps, -h / 2 + 43 * ps, 13 * ps, 8 * ps)
                    ctx.fillStyle = '#ff2818'
                    ctx.fillRect(-w / 2 + 24 * ps, -h / 2 + 45 * ps, 7 * ps, 4 * ps)
                    ctx.fillRect(-w / 2 + 45 * ps, -h / 2 + 45 * ps, 7 * ps, 4 * ps)
                }
                ctx.restore()
            }
            ctx.restore()
            const P = g.karts[0]
            const tilt = P.spinT > 0 ? g.tick * 0.32 : P.steerVis * 0.18 + (P.driftT ? P.steerVis * 0.24 : 0)
            const bounce = P.offroad && P.v > 1 ? (g.tick >> 1) % 2 : 0
            const pw = Math.round(KART.w * 1.3 * kscale)
            const ph = Math.round(pw * KART.h / KART.w)
            ctx.save()
            ctx.translate(W / 2, H - Math.round(12 * kscale) + bounce)
            ctx.rotate(tilt)
            ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-pw * 0.44, -3, pw * 0.88, Math.round(6 * kscale))
            const sf = P.steerVis < 0 ? 0 : P.steerVis > 0 ? 2 : 1
            const rf = P.v > 0.4 ? (P.anim >> 2) & 1 : 0
            ctx.drawImage(S.comet[sf][rf], -pw / 2, -ph, pw, ph)
            if (P.braking) {
                const ps = pw / KART.w
                ctx.fillStyle = 'rgba(255,64,32,0.32)'
                ctx.fillRect(-pw / 2 + 21 * ps, -ph + 43 * ps, 13 * ps, 8 * ps)
                ctx.fillRect(-pw / 2 + 42 * ps, -ph + 43 * ps, 13 * ps, 8 * ps)
                ctx.fillStyle = '#ff2818'
                ctx.fillRect(-pw / 2 + 24 * ps, -ph + 45 * ps, 7 * ps, 4 * ps)
                ctx.fillRect(-pw / 2 + 45 * ps, -ph + 45 * ps, 7 * ps, 4 * ps)
            }
            if (P.boostT > 0) {
                // the tier ladder, written in flame: short blue, violet, then
                // the long gold comet
                const hot = P.boostTier >= 2 ? '#58f8f8' : P.boostTier === 1 ? '#b888f8' : '#58b8f8'
                const fl = Math.round((10 + P.boostTier * 9) * kscale)
                ctx.fillStyle = (g.tick >> 1) % 2 ? hot : '#f8d800'
                ctx.fillRect(-pw * 0.34, -6, Math.round(12 * kscale), fl)
                ctx.fillRect(pw * 0.34 - Math.round(12 * kscale), -6, Math.round(12 * kscale), fl - ((g.tick >> 1) % 3))
            }
            ctx.restore()
        }

        // renderer-only FX (particles, streaks): jitter is a pure function of
        // the tick, never Math.random, so replays match.
        const fx = { sparks: [], dust: [], pops: [], popsTotal: 0 }
        const jit = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v) }
        let sprayPrev = false
        const stepFx = (P) => {
            // #1718 item 1: the dune kicks back. The instant a held drift bites
            // sand (the pure sandSpray law, track.js, fires on the entry edge),
            // coarse puffs burst behind the rear wheels — the visual twin of
            // sandWhoosh, tinted from the course apron palette below.
            const spray = sandSpray(P.driftT, P.surf, P.v)
            if (spray > 0 && !sprayPrev) {
                const side = P.steerVis || 1
                const n = 5 + Math.round(spray * 3)
                for (let i = 0; i < n; i++) {
                    fx.dust.push({ x: W / 2 + side * (14 + jit(g.tick * 5.7 + i) * 30) * kscale,
                        y: H - (4 + jit(g.tick * 2.7 + i) * 10) * kscale,
                        vx: -side * (0.4 + jit(g.tick * 1.7 + i) * 1.0) * spray,
                        vy: -0.3 - jit(g.tick * 3.3 + i) * 0.7,
                        life: 18 + Math.round(jit(g.tick + i * 7.1) * 6),
                        r: (4 + jit(g.tick * 4.1 + i) * 2) * (0.7 + 0.3 * spray) })
                }
            }
            sprayPrev = spray > 0
            if (P.driftT > 0 && P.v > 1) {
                const dir = P.steerVis || 1
                for (let i = 0; i < 2; i++) {
                    const side = i ? 1 : -1
                    fx.sparks.push({ x: W / 2 + side * 26 * kscale, y: H - 8 * kscale,
                        vx: -dir * (0.3 + jit(g.tick + i) * 0.7) + side * 0.7,
                        vy: 0.5 + jit(g.tick * 1.7 + i) * 1.3, life: 12 })
                    // the canyons signature: held drifts kick apron dust
                    fx.dust.push({ x: W / 2 + side * (20 + jit(g.tick * 2.3 + i) * 14) * kscale, y: H - (6 + jit(g.tick + i * 5) * 8) * kscale,
                        vx: side * (0.4 + jit(g.tick * 1.1 + i) * 0.6), vy: -0.2 - jit(g.tick * 1.9 + i) * 0.5, life: 20, r: 3 })
                }
            } else if (P.spinT > 0) {
                for (let i = 0; i < 3; i++) fx.dust.push({ x: W / 2 + (jit(g.tick * 3.1 + i) - 0.5) * 44 * kscale,
                    y: H - 10 * kscale, vx: (jit(g.tick * 1.3 + i) - 0.5) * 1.3, vy: 0.2 + jit(g.tick * 2.1 + i) * 0.5, life: 18, r: 4 })
            }
            if (P.offroad && P.v > 2 && (g.tick & 1) === 0) fx.dust.push({ x: W / 2 + (jit(g.tick) - 0.5) * 30 * kscale, y: H - 6 * kscale, vx: 0, vy: -0.3, life: 14, r: 3 })
            // #5769 item 2: the field's own smoke. A rival holding a drift
            // kicks apron dust too, at its projected rear wheels, depth-scaled
            // so a far kart puffs small — the hunt reads across a bridge,
            // because the drift the chaining rivals hold through the corner
            // is now visible from the seat (#1696's law was sand-only).
            if ((g.tick & 1) === 0) {
                for (let i = 1; i < g.karts.length; i++) {
                    const K = g.karts[i]
                    if (K.driftT <= 0 || K.v <= 1) continue
                    const pr = project(K.x, K.y)
                    if (pr.f < 30 || pr.f > 2600) continue
                    const s = BASE_PP / pr.f
                    const side = (i + (g.tick >> 1)) & 1 ? 1 : -1
                    fx.dust.push({ x: W / 2 + pr.l * s + side * 7 * s, y: HZ + CAM_H * s - 4 * s,
                        vx: side * 0.3, vy: -0.2, life: 14, r: 2.4 * s })
                }
            }
            for (const s of fx.sparks) { s.x += s.vx; s.y += s.vy; s.vy += 0.12; s.life-- }
            fx.sparks = fx.sparks.filter((s) => s.life > 0 && s.y < H + 4)
            for (const d of fx.dust) { d.x += d.vx; d.y += d.vy; d.r += 0.22; d.life-- }
            fx.dust = fx.dust.filter((d) => d.life > 0)
            fx.pops = fx.pops.filter((p) => g.tick - p.at < 20)
            if (fx.sparks.length > 160) fx.sparks.splice(0, fx.sparks.length - 160)
            if (fx.dust.length > 160) fx.dust.splice(0, fx.dust.length - 160)
        }
        const drawFx = () => {
            const P = g.karts[0]
            ctx.save()
            ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip()
            for (const d of fx.dust) {
                ctx.globalAlpha = Math.max(0, d.life / 24) * 0.55
                ctx.fillStyle = APRON_C
                ctx.fillRect(d.x, d.y, d.r * u, d.r * u)
            }
            const tier = P.charge >= TIERS[2].t ? 2 : P.charge >= TIERS[1].t ? 1 : P.charge >= TIERS[0].t ? 0 : -1
            for (const s of fx.sparks) {
                ctx.globalAlpha = Math.max(0, s.life / 12)
                ctx.fillStyle = tier === 2 ? '#ffd840' : tier === 1 ? '#c088ff' : tier === 0 ? '#58c8ff' : s.life > 7 ? '#fff2a0' : '#f8b020'
                ctx.fillRect(s.x, s.y, 2, 2)
            }
            // #5769 item 2: rival link pops — world-anchored livery bursts
            // around the kart that linked. The anchor re-projects every
            // frame, so the burst rides the kart across a bridge instead of
            // smearing behind it; the ring opens wider with the chain count
            // and x3 snaps a white flash ring over the top (the arrival).
            for (const p of fx.pops) {
                const age = g.tick - p.at
                if (age < 0 || age >= 20) continue
                const pr = project(p.x, p.y)
                if (pr.f < 30 || pr.f > 2600) continue
                const s = BASE_PP / pr.f
                const cx = W / 2 + pr.l * s
                const cy = HZ + CAM_H * s - 18 * s
                const prog = age / 20
                const R = (8 + prog * 30) * s * (0.8 + 0.2 * p.n)
                const m = 5 + p.n * 3
                const sq = Math.max(1, Math.round(2 * s))
                ctx.fillStyle = p.c
                for (let i = 0; i < m; i++) {
                    const ang = (i / m) * Math.PI * 2 + jit(p.at * 1.3 + i) * 0.6
                    ctx.globalAlpha = (1 - prog) * 0.85
                    ctx.fillRect(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R * 0.55 - prog * 10 * s, sq, sq)
                }
                if (p.n >= LINK.max && age < 12) {
                    ctx.strokeStyle = '#ffffff'
                    ctx.globalAlpha = (1 - age / 12) * 0.7
                    ctx.lineWidth = Math.max(1, Math.round(1.6 * s))
                    ctx.beginPath()
                    ctx.ellipse(cx, cy, (6 + age * 5) * s * 1.15, (6 + age * 5) * s * 0.62, 0, 0, Math.PI * 2)
                    ctx.stroke()
                }
            }
            // edge streaks: the canyon walls smearing past at speed. Lines
            // live near the left/right borders and run downward, longer and
            // denser on boost — the speed sensation lives at the edges.
            if (P.boostT > 0 || P.v > 7.6) {
                const boost = P.boostT > 0
                const n = boost ? 12 : 7
                for (let i = 0; i < n; i++) {
                    const side = i % 2 ? 1 : -1
                    const x0 = W / 2 + side * (W * (0.36 + jit(i * 7.3 + (g.tick >> 2)) * 0.13))
                    const y0 = HZ + jit(i * 3.1 + g.tick) * (H - HZ) * 0.5
                    const len = (24 + (boost ? 44 : 14) + jit(i + g.tick * 0.7) * 18) * u
                    ctx.globalAlpha = 0.22 + 0.3 * jit(i + g.tick * 0.5)
                    ctx.strokeStyle = boost && P.boostTier >= 1 ? '#ffe8c0' : '#e8c8a0'
                    ctx.lineWidth = Math.max(1, u)
                    ctx.beginPath()
                    ctx.moveTo(x0, y0)
                    ctx.lineTo(x0 + side * len * 0.22, y0 + len)
                    ctx.stroke()
                }
                if (boost) {
                    // tiered tunnel vignette so each level reads differently
                    ctx.globalAlpha = 0.1 + P.boostTier * 0.05
                    ctx.fillStyle = P.boostTier >= 2 ? '#28104a' : P.boostTier === 1 ? '#241034' : '#1c0e26'
                    ctx.fillRect(0, 0, Math.round(W * 0.1), H)
                    ctx.fillRect(Math.round(W * 0.9), 0, Math.round(W * 0.1), H)
                }
            }
            ctx.globalAlpha = 1
            ctx.restore()
        }

        const panel = (x, y, w, h) => {
            ctx.fillStyle = 'rgba(26,11,15,0.84)'
            ctx.fillRect(x, y, w, h)
            ctx.fillStyle = 'rgba(120,74,52,0.9)'
            ctx.fillRect(x, y, w, 1)
            ctx.fillRect(x, y, 1, h)
            ctx.fillStyle = 'rgba(0,0,0,0.7)'
            ctx.fillRect(x, y + h - 1, w, 1)
            ctx.fillRect(x + w - 1, y, 1, h)
        }
        const dsz = (sz) => Math.max(1, Math.round(sz * hs / 5))

        // #7913: the drawn minimap rect IS the contract rect — one geometry,
        // read by drawHud and by __cometTest.hud(), so the painted pixels and
        // the harness can never drift apart (the #7910 law, GP twin: the map
        // docks below the WATCH pill's band, spent through the canvas scale).
        const miniRect = () => {
            const mw = Math.round(58 * hs); const mh = Math.round(50 * hs)
            return { x: Math.round(W - mw - 2 * hs), y: Math.max(2, Math.ceil((PILL_DOCK + 2) / sc)), w: mw, h: mh }
        }

        const tierReached = (charge) => {
            let t = -1
            for (let i = 0; i < TIERS.length; i++) if (charge >= TIERS[i].t) t = i
            return t
        }

        const LIVERY_DOT = {
            comet: '#28c8e8', blaze: '#e02818', dusty: '#d8781c', nova: '#f0c020',
            rex: '#28a038', zeppa: '#9030c8', grizz: '#6a7058',
        }

        // the instrument cluster: everything lives in the sky band, so the
        // road below is never covered
        const drawHud = () => {
            const P = g.karts[0]
            // POS badge. Label rows sit one clear row under the panel's top
            // border: at hs=1 dsz(8) rounds to a 2px scale (10px-tall caps),
            // and the old baselines left only 9 rows above them, so POS/LAP/
            // KM/H bled over their own panel edges into the sky (#12288).
            panel(2 * hs, 2 * hs, 34 * hs, 30 * hs)
            drawText(ctx, 'POS', Math.round(5 * hs), Math.round(14 * hs), '#b08460', dsz(8))
            const suff = ['ST', 'ND', 'RD', 'TH', 'TH', 'TH', 'TH'][P.place - 1]
            drawText(ctx, `${P.place}${suff}`, Math.round(5 * hs), Math.round(29 * hs), P.place === 1 ? '#ffd840' : '#f2e6d2', dsz(17))
            // speed + drift ladder under the badge
            panel(2 * hs, 33 * hs, 58 * hs, 28 * hs)
            drawText(ctx, `${Math.round(P.v * 19.5)} KM/H`, Math.round(5 * hs), Math.round(46 * hs), '#f2e6d2', dsz(9))
            ctx.fillStyle = '#3a2430'; ctx.fillRect(Math.round(5 * hs), Math.round(46 * hs), Math.round(52 * hs), Math.round(7 * hs))
            const barW = Math.round(P.v / (CFG.top + TIERS[Math.max(P.boostTier, 0)].over + P.link * LINK.overAdd) * 52 * hs)
            ctx.fillStyle = P.boostT > 0 ? (P.link >= 2 && (g.tick >> 2) % 2 === 0 ? '#ffffff' : '#ffd840') : P.offroad ? '#f85820' : '#38d898'
            ctx.fillRect(Math.round(5 * hs), Math.round(46 * hs), Math.min(Math.round(52 * hs), barW), Math.round(7 * hs))
            // the drift ladder as chevrons, blue violet gold, brighter while
            // the current tier is being held
            for (let i = 0; i < 3; i++) {
                const held = P.driftT > 0 && tierReached(P.charge) >= i
                const pulse = held && tierReached(P.charge) === i && (g.tick >> 2) % 2 === 0
                ctx.fillStyle = held ? (pulse ? '#ffffff' : i === 2 ? '#ffd840' : i === 1 ? '#c088ff' : '#58c8ff') : '#3a2430'
                const cx = Math.round((11 + i * 8) * hs); const cy = Math.round(56 * hs)
                ctx.beginPath()
                ctx.moveTo(cx - 3 * hs, cy - 2 * hs); ctx.lineTo(cx, cy); ctx.lineTo(cx - 3 * hs, cy + 2 * hs)
                ctx.lineTo(cx - 1.5 * hs, cy); ctx.closePath(); ctx.fill()
            }
            // #1737: the grand prix tag under the ladder chevrons while the
            // COMET CUP is armed — which leg of three this race is.
            if (cupOn) drawText(ctx, `${CUP.name} ${Math.min(cup.raceIdx + 1, CUP_RACES)}/${CUP_RACES}`, Math.round(5 * hs), Math.round(72 * hs), '#ffd840', dsz(8))
            // LAP plate, centre-top — tall enough to box all three rows
            // (#9668: the course-name row rode below the plate's old 26·hs
            // bottom edge, the frame's one unboxed text in a boxed HUD)
            panel(Math.round((W - 78 * hs) / 2), Math.round(2 * hs), Math.round(78 * hs), Math.round(40 * hs))
            ctx.textAlign = 'center'
            drawText(ctx, 'LAP', Math.round(W / 2), Math.round(14 * hs), '#b08460', dsz(8), 'center')
            drawText(ctx, `${Math.min(P.lap + 1, LAPS)}/${LAPS}  ${fmtTime(Math.max(0, g.tick - P.lapStart))}`, Math.round(W / 2), Math.round(24 * hs), '#f2e6d2', dsz(11), 'center')
            drawText(ctx, COURSE.short, Math.round(W / 2), Math.round(37 * hs), '#b08460', dsz(7), 'center')
            ctx.textAlign = 'left'
            // minimap, right — #7913: the contract rect, docked below the
            // WATCH pill's band (the shared pill stays untouched)
            const MR = miniRect()
            panel(MR.x, MR.y, MR.w, MR.h)
            ctx.strokeStyle = '#8a5c3c'; ctx.lineWidth = Math.max(1, Math.round(1.6 * hs))
            ctx.beginPath()
            for (let i = 0; i < map.pts.length; i++) {
                const [qx, qy] = map.pts[i]
                if (i === 0) ctx.moveTo(MR.x + qx, MR.y + qy); else ctx.lineTo(MR.x + qx, MR.y + qy)
            }
            ctx.closePath(); ctx.stroke()
            for (let i = g.karts.length - 1; i >= 0; i--) {
                const k = g.karts[i]
                const [qx, qy] = map.project(k.x, k.y)
                ctx.fillStyle = k.isPlayer ? '#28c8e8' : (LIVERY_DOT[k.color] || '#e8dcc4')
                const ds = Math.max(2, Math.round((k.isPlayer ? 4 : 3) * hs))
                ctx.fillRect(MR.x + qx - ds / 2, MR.y + qy - ds / 2, ds, ds)
            }
            if (st.screen !== 'attract' && (g.phase === 'count' || (g.phase === 'race' && g.tick - P.lapStart < 40))) {
                ctx.textAlign = 'center'
                drawText(ctx, g.phase === 'race' ? 'GO!' : String(Math.ceil(g.count / 60)), W / 2, HZ + Math.round(34 * hs), g.phase === 'race' ? '#38e878' : '#f2e6d2', dsz(44), 'center')
                ctx.textAlign = 'left'
            }
            // #517: the zig-zag lesson — after the first off-road drift dump
            // the sky band teaches the technique that keeps a drift alive.
            if (st.screen !== 'attract' && g.zigHintT > 0 && (g.zigHintT > 60 || (g.tick >> 3) % 2 === 0)) {
                ctx.textAlign = 'center'
                drawText(ctx, 'OFF-ROAD! TAP-TAP THE STEER', W / 2, Math.round(48 * hs), '#f0b878', dsz(9), 'center')
                ctx.textAlign = 'left'
            }
            // #1690: the gold chain callout — white flash on land, then LINK xN
            // race mode surfaces the PLAYER's own chain only — the field's
            // half of the juice bar rides the world-anchored pops (#5769 item 2)
            if (st.screen !== 'attract' && linkN > 0 && linkWho === 'COMET' && g.tick - linkAt < 55) {
                ctx.textAlign = 'center'
                const flash = g.tick - linkAt < 12 && (g.tick >> 1) % 2 === 0
                drawText(ctx, `LINK x${linkN}!`, W / 2, Math.round(62 * hs), flash ? '#ffffff' : '#ffd840', dsz(13), 'center')
                ctx.textAlign = 'left'
            }
        }

        // attract / end screens ride the same carved panels, strata-trimmed
        const strataBar = (y, w) => {
            const pal = paletteFor(COURSE.palette)
            const cols = [pal.rimLit, pal.rockMid, pal.rockDark]
            cols.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(Math.round((W - w) / 2), Math.round(y + i * 2 * hs), w, Math.max(1, Math.round(2 * hs))) })
        }
        const drawAttract = () => {
            // #3903: panel top 0.18 -> 0.14 and the title 0.33 -> 0.29: the
            // title block (two hs-scaled rows, ~200px at 16:9) and the course
            // selector (rowY 0.545H, selector.js) now own separate lanes.
            ctx.fillStyle = 'rgba(20,8,12,0.62)'
            ctx.fillRect(0, Math.round(H * 0.14), W, Math.round(H * 0.64))
            strataBar(Math.round(H * 0.14), W)
            strataBar(Math.round(H * 0.78) - Math.round(6 * hs), W)
            ctx.textAlign = 'center'
            drawText(ctx, 'COMET', W / 2 + 2, Math.round(H * 0.29) + 2, '#7c2010', dsz(24), 'center')
            drawText(ctx, 'COMET', W / 2, Math.round(H * 0.29), '#f2e6d2', dsz(24), 'center')
            drawText(ctx, 'DRIFT GP', W / 2, Math.round(H * 0.29) + Math.round(24 * hs), '#ffd840', dsz(24), 'center')
            // course selector (#534): the chevrons are tappable (a phone has no
            // stick on the title) and also cycle on the stick / arrows. The
            // name sits dead-centre as the start zone, so a tap on it — or on
            // anything but a chevron — still races the pick.
            const sel = selectorGeom(W, H, hs)
            for (const [c, ch] of [[sel.left, '<'], [sel.right, '>']]) {
                ctx.fillStyle = 'rgba(242,230,210,0.10)'
                ctx.fillRect(c[0] - sel.hw, sel.rowY - sel.hh, sel.hw * 2, sel.hh * 2)
                ctx.fillStyle = 'rgba(240,184,120,0.5)'
                ctx.fillRect(c[0] - sel.hw, sel.rowY - sel.hh, sel.hw * 2, 1)
                ctx.fillRect(c[0] - sel.hw, sel.rowY + sel.hh - 1, sel.hw * 2, 1)
                drawText(ctx, ch, c[0], sel.rowY, '#ffd840', dsz(14), 'center')
            }
            // #502 item 5: mini-map outline preview — the selected circuit's
            // shape stamped in the centre zone between the chevrons, so
            // cycling courses shows the track itself. Recomputed per attract
            // frame (cheap: one pass over the polyline, live TRACK).
            const pb = previewBox(W, H, hs)
            const smp = minimapPath(pb.w, pb.h)
            ctx.strokeStyle = 'rgba(240,184,120,0.30)'
            ctx.lineWidth = Math.max(1, Math.round(1.4 * hs))
            ctx.beginPath()
            for (let i = 0; i < smp.pts.length; i++) {
                const [qx, qy] = smp.pts[i]
                if (i === 0) ctx.moveTo(pb.x + qx, pb.y + qy); else ctx.lineTo(pb.x + qx, pb.y + qy)
            }
            ctx.closePath(); ctx.stroke()
            drawText(ctx, COURSE.name, W / 2, sel.rowY, '#f2e6d2', dsz(11), 'center')
            const msgs = ['FOUR LAPS TO THE WIN', '< > PICK COURSE  X GAS  S BRAKE', 'HOLD SPACE / B THROUGH A BEND = TURBO', 'BLUE VIOLET GOLD - THE LADDER PAYS', 'RE-DRIFT INSIDE A BOOST = LINK x3', 'C UP - THREE RACES FOR THE COMET CUP']
            drawText(ctx, msgs[Math.floor(g.tick / 120) % msgs.length], W / 2, Math.round(H * 0.62), '#f0b878', dsz(10), 'center')
            // #3903: best times ride a right-column ledger under the free
            // top-right zone (the instrument cluster no longer draws on the
            // title) instead of stacking over the prompt lane in the centre.
            if (st.top.length) {
                for (let i = 0; i < st.top.length; i++) {
                    drawText(ctx, i === 0 ? `BEST  ${fmtTime(st.top[i])}` : `#${i + 1}  ${fmtTime(st.top[i])}`, W - Math.round(6 * hs), Math.round(H * 0.24 + i * 8 * hs), i === 0 ? '#ffd840' : '#b090a8', dsz(8), 'right')
                }
            }
            // #3903: one message per lane — the blinking start prompt and the
            // #1654 WATCH hint ALTERNATE on 0.695H, so no text sits under the
            // WATCH pill (it covers ~0.70-0.76H, and the bottom edge stays the
            // shared footer's). #1737's start-anywhere taps at 0.50/0.74H are
            // untouched: the pill arms watch+start itself.
            const sayGo = (g.tick >> 5) % 2 === 1
            drawText(ctx, sayGo ? 'PRESS ANY KEY / TAP' : WATCH_ATTRACT_HINT, W / 2,
                Math.round(H * 0.695), sayGo ? '#f2e6d2' : '#7dd39a', sayGo ? dsz(10) : dsz(8), 'center')
            // #5769 item 5: the shipped chain hunt rides the sky band above
            // the panel — gold LINK xN! on any chain pay, white flash on x3
            // (LINK.max), naming the driver that paid it. The certified
            // autopilot never chains x3 on its own; the pack does, every
            // few seconds. Without this the hunt is invisible at ~70% the
            // time it fires — the attract undersells the mechanic it exists
            // to show (ART.md bar 6: the attract shows the game off).
            if (linkN > 0 && g.tick - linkAt < 55) {
                const age = g.tick - linkAt
                const flash = linkN >= LINK.max && age < 12 && (g.tick >> 1) % 2 === 0
                const label = linkWho === 'COMET' || linkWho == null ? `LINK x${linkN}!` : `${linkWho} LINK x${linkN}!`
                // the canyon sky is dark and pale both — the deep shadow the
                // title stamps with keeps the gold legible over the sun
                ctx.textAlign = 'center'
                drawText(ctx, label, W / 2 + 2, Math.round(11 * hs) + 2, '#7c2010', dsz(11), 'center')
                drawText(ctx, label, W / 2, Math.round(11 * hs), flash ? '#ffffff' : '#ffd840', dsz(11), 'center')
                ctx.textAlign = 'left'
            }
            // #1737: the COMET CUP arming badge below the panel — gold when the
            // grand prix is armed. The tap target is cupBadgeGeom (selector.js,
            // thumb-sized, gated in cometcheck); keyboard arms with C.
            // #8440: the badge was glass — the attract road ran straight through
            // it, the autopilot kart sat on the text's left half, and the mauve
            // label vanished into the canyon. It is a PLATE now: the panel's own
            // dark at near-full alpha (armed keeps its gold cast), the attract
            // cream for the label, stronger edge. Geometry untouched, so the
            // thumb-size / hit-test pins in cometcheck still hold. #8440
            // re-lanes square viewports through badgeGeom — one call for draw
            // and tap, so the plate and its hit box can never drift apart.
            const cb = badgeGeom()
            ctx.fillStyle = cupOn ? 'rgba(58,40,12,0.82)' : 'rgba(20,8,12,0.8)'
            ctx.fillRect(cb.cx - cb.hw, cb.cy - cb.hh, cb.hw * 2, cb.hh * 2)
            ctx.fillStyle = cupOn ? 'rgba(255,216,64,0.85)' : 'rgba(240,184,120,0.5)'
            ctx.fillRect(cb.cx - cb.hw, cb.cy - cb.hh, cb.hw * 2, 1)
            ctx.fillRect(cb.cx - cb.hw, cb.cy + cb.hh - 1, cb.hw * 2, 1)
            drawText(ctx, cupOn ? 'COMET CUP x3 - ARMED' : 'COMET CUP x3 - C / TAP', cb.cx, cb.cy, cupOn ? '#ffd840' : '#f2e6d2', dsz(9), 'center')
            ctx.textAlign = 'left'
        }

        const drawEnd = () => {
            const P = g.karts[0]
            ctx.fillStyle = 'rgba(20,8,12,0.74)'; ctx.fillRect(0, Math.round(H * 0.2), W, Math.round(H * 0.52))
            strataBar(Math.round(H * 0.2), W)
            ctx.textAlign = 'center'
            drawText(ctx, g.end === 'win' ? `${COURSE.short} CHAMPION!` : `${P.place}TH PLACE`, W / 2, Math.round(H * 0.36), g.end === 'win' ? '#ffd840' : '#f85820', dsz(22), 'center')
            drawText(ctx, `TIME ${fmtTime(raceClock(g, P.finishT || g.tick))}  BEST ${st.best ? fmtTime(st.best) : '--'}`, W / 2, Math.round(H * 0.45), '#f2e6d2', dsz(11), 'center')
            if (P.lapTimes.length) {
                drawText(ctx, 'SPLITS ' + P.lapTimes.map((t) => (t / 60).toFixed(1)).join(' '), W / 2, Math.round(H * 0.52), '#f0b878', dsz(8), 'center')
            }
            if ((g.tick >> 5) % 5 < 3) { drawText(ctx, 'TAP OR ANY KEY', W / 2, Math.round(H * 0.63), '#f2e6d2', dsz(11), 'center') }
            ctx.textAlign = 'left'
        }

        // #1737: the cup panels ride the same carved, strata-trimmed look as
        // the end screen. Standings: points desc (wins → best → name), the
        // leader gold, COMET cream, the rest dusk — arcade leaderboard order.
        const drawStandingsTable = (yTop) => {
            ctx.textAlign = 'center'
            const rows = standings(cup)
            const lh = Math.max(9, Math.round(11 * hs))
            for (let i = 0; i < rows.length; i++) {
                const r = rows[i]
                const col = i === 0 ? '#ffd840' : r.name === 'COMET' ? '#f2e6d2' : '#b090a8'
                drawText(ctx, `${i + 1}  ${r.name}  ${r.pts}`, W / 2, yTop + i * lh, col, dsz(9), 'center')
            }
            ctx.textAlign = 'left'
        }
        const drawCupBreak = () => {
            ctx.fillStyle = 'rgba(20,8,12,0.78)'; ctx.fillRect(0, Math.round(H * 0.16), W, Math.round(H * 0.66))
            strataBar(Math.round(H * 0.16), W)
            strataBar(Math.round(H * 0.82) - Math.round(6 * hs), W)
            ctx.textAlign = 'center'
            const doneR = cup.results[cup.results.length - 1]
            drawText(ctx, doneR ? `${doneR.course} WON BY ${doneR.board[0].name}` : '', W / 2, Math.round(H * 0.24), '#ffd840', dsz(11), 'center')
            const nxt = COURSES.find((c) => c.id === CUP.courses[Math.min(cup.raceIdx, CUP_RACES - 1)])
            drawText(ctx, `RACE ${cup.raceIdx + 1}/${CUP_RACES}  ${nxt ? nxt.short : ''}`, W / 2, Math.round(H * 0.32), '#f2e6d2', dsz(12), 'center')
            ctx.textAlign = 'left'
            drawStandingsTable(Math.round(H * 0.40))
            ctx.textAlign = 'center'
            if ((g.tick >> 5) % 5 < 3) { drawText(ctx, 'TAP OR ANY KEY', W / 2, Math.round(H * 0.76), '#f2e6d2', dsz(10), 'center') }
            ctx.textAlign = 'left'
        }
        const drawCupFinal = () => {
            ctx.fillStyle = 'rgba(20,8,12,0.80)'; ctx.fillRect(0, Math.round(H * 0.14), W, Math.round(H * 0.72))
            strataBar(Math.round(H * 0.14), W)
            strataBar(Math.round(H * 0.86) - Math.round(6 * hs), W)
            ctx.textAlign = 'center'
            const rows = standings(cup)
            const champ = rows[0]
            const mine = rows.findIndex((r) => r.name === 'COMET')
            if (champ && champ.name === 'COMET') drawText(ctx, 'COMET CUP CHAMPION!', W / 2, Math.round(H * 0.24), '#ffd840', dsz(18), 'center')
            else drawText(ctx, `${champ ? champ.name : ''} TAKES THE CUP`, W / 2, Math.round(H * 0.24), '#f85820', dsz(14), 'center')
            if (mine >= 0) drawText(ctx, `YOU ${mine + 1}${mine + 1 === 1 ? 'ST' : mine + 1 === 2 ? 'ND' : mine + 1 === 3 ? 'RD' : 'TH'}  ${mine + 1 === 1 ? 'THE CUP IS YOURS' : `${rows[mine].pts} PTS`}`, W / 2, Math.round(H * 0.31), mine === 0 ? '#f2e6d2' : '#b090a8', dsz(9), 'center')
            ctx.textAlign = 'left'
            drawStandingsTable(Math.round(H * 0.38))
            ctx.textAlign = 'center'
            if ((g.tick >> 5) % 5 < 3) { drawText(ctx, 'TAP OR ANY KEY', W / 2, Math.round(H * 0.80), '#f2e6d2', dsz(10), 'center') }
            ctx.textAlign = 'left'
        }

        let steerSm = 0
        const tickWorld = (live) => {
            // #431: stick steering is curve+gain mapped and smoothed R/tick;
            // keyboard steering keeps its raw ±1.
            const p = padState
            const padLive = p.engaged || p.rt > 0.05 || p.lt > 0.05
            let inp
            if (st.plan) {
                // #1637 WATCH: the prover is at the wheel. Y takes over the
                // attract-demo flag itself — the seat replays decide(), the
                // certified route cometcheck wins the GPs with (reactive per
                // tick, honest from any position). The Y-seat rides the same
                // flag the attract demo already drives on — st.plan is the one truth.
                inp = decide(g)
            } else if (padLive) {
                const s = steerPedals(p)
                steerSm = smoothSteer(steerSm, s.steer)
                inp = { steer: steerSm, thr: s.thr, brk: s.brk, drift: !!(keys.Space || keys.KeyR || keys.KeyC) }
            } else {
                steerSm = 0
                inp = { u: !!(keys.KeyX || keys.ArrowUp), d: !!(keys.KeyS || keys.ArrowDown), l: !!keys.ArrowLeft, r: !!keys.ArrowRight, drift: !!(keys.Space || keys.KeyZ || keys.KeyR || keys.KeyC) }
            }
            step(g, live ? inp : decide(g))
            applyDeform()
            const evs = g.events.splice(0)
            // #5769 item 5: the chain pop rides the drain so a silent attract
            // surfaces the same chain event the race mode reads — who paid it
            // is the field hunt's whole point.
            for (const ev of evs) if (ev.e === 'link') { linkAt = g.tick; linkN = ev.n; linkWho = ev.who }
            if (import.meta.env.DEV) {
                const log = (window.__cometLog ||= [])
                for (const ev of evs) log.push({ ...ev, t: g.tick })
                if (log.length > 2000) log.splice(0, log.length - 2000)
            }
            sfx(evs, live)
            chainFx(evs)
            engine(live)
            if (PplaceRose(evs, live)) audioController.playTone(990, 0.06, 'square', 0.08)
            // #13191 scout round 33 (twin mirror): a seated lap is not the
            // player's lap — the title's Y (#9192) seats the prover into a LIVE
            // race, and the record gate keyed off who === 'COMET' + live alone,
            // so a watcher banked the seat's lap as their BEST/top-3 forever
            // (no reset path). Ask !st.plan as well: the seat drives, the
            // player does not, the record stays theirs.
            if (live && !st.plan) {
                for (const ev of evs) {
                    if (ev.e === 'lap' && ev.who === 'COMET' && ev.t > 60) {
                        if (!st.best || ev.t < st.best) {
                            st.best = ev.t
                            try { localStorage.setItem(BEST_KEY, String(ev.t)) } catch { /* private mode */ }
                        }
                        st.top.push(ev.t); st.top.sort((a, b) => a - b); st.top = st.top.slice(0, 3)
                        try { localStorage.setItem(TOP_KEY, JSON.stringify(st.top)) } catch { /* private mode */ }
                    }
                }
            }
            if (!live && g.end && st.screen === 'cupbreak') { st.endT++; return }
            if (!live && g.end && st.screen === 'cupfinal') { st.endT++; return }
            if (!live && g.end) { st.endT++; if (st.endT > 240) { Object.assign(g, makeGame(0)); st.endT = 0; linkAt = -99; linkN = 0; linkWho = null } }
            if (live && g.end) {
                // #1737: under the cup the flag IS the race classification — the
                // places live when COMET finishes score the grand prix, then the
                // standings panel rides over the frozen scene.
                st.endT = 0
                setPadOn(false)
                // #1637 WATCH: the flag releases the seat silently — the prover's
                // finish is the end of the route, not a handback.
                if (st.plan) { st.plan = false; setWatching(false) }
                if (cupOn) {
                    tally(cup, g.karts.map((k) => ({ name: k.name, place: k.place })), COURSE.short)
                    st.screen = cupDone(cup) ? 'cupfinal' : 'cupbreak'
                } else { st.screen = 'end' }
                screenRef.current = st.screen
                if (st.screen === 'cupfinal') {
                    if (leaderName(cup) === 'COMET') audioController.playTone(660, 0.09, 'square', 0.1); setTimeout(() => audioController.playTone(880, 0.09, 'square', 0.1), 90); setTimeout(() => audioController.playTone(1320, 0.16, 'square', 0.1), 180)
                }
            }
        }
        const PplaceRose = (evs, live) => {
            if (!live) return false
            const rose = g.karts[0].place < prevPlace
            prevPlace = g.karts[0].place
            return rose
        }

        const loop = (now) => {
            raf = requestAnimationFrame(loop)
            acc += Math.min(now - last, 250); last = now
            if (contractHoldsLoop()) { acc = 0 }
            else {
                while (acc >= 1000 / 60) {
                    acc -= 1000 / 60
                    if (!pausedRef.current) { tickWorld(st.screen === 'race'); if (st.screen === 'attract') attractStickTick() }
                    const P = g.karts[0]
                    // a held drift lags the camera: the view keeps pointing
                    // into the bend while the kart slides out of it
                    const want = P.a
                    let da = want - camA
                    while (da > Math.PI) da -= Math.PI * 2
                    while (da < -Math.PI) da += Math.PI * 2
                    camA += da * (P.driftT > 0 ? 0.055 : 0.12)
                    const fovTarget = P.boostT > 0 ? 0.05 + P.boostTier * 0.035 : 0
                    fovK += (fovTarget - fovK) * 0.08
                }
            }
            const shk = shake > 0 ? ((shake-- % 4) - 1.5) : 0
            stepFx(g.karts[0])
            ctx.save()
            ctx.translate(shk, 0)
            raster()
            drawFx()
            drawSprites()
            ctx.restore()
            // #3903: the title screen is not a race — the grid idles and the
            // lap timer would crawl fake telemetry behind the title panel, so
            // the instrument cluster waits for the race like everything else.
            if (st.screen !== 'attract') drawHud()
            if (st.screen === 'attract') drawAttract()
            if (st.screen === 'end') drawEnd()
            if (st.screen === 'cupbreak') drawCupBreak()
            if (st.screen === 'cupfinal') drawCupFinal()
        }

        const resetTo = (screen) => {
            // #1473: honor ?seed=N at race start so a filed feedback report's seed
            // replays this exact field (attract/reset-to-title keeps seed 0).
            const pin = screen === 'race' ? seedFromQuery() : null
            Object.assign(g, makeGame(pin != null ? pin >>> 0 : 0))
            st.screen = screen; screenRef.current = screen
            st.plan = screen === 'attract'
            st.endT = 0
            setWatching(false) // #1637: the old route ends with the old run
            setAttractUi(screen === 'attract')
            prevPlace = g.karts[0].place
            camA = g.karts[0].a
            linkAt = -99; linkN = 0; linkWho = null // #5769 item 5: no stale callout over the new field
            setPadOn(screen === 'race')
        }

        const cycleCourse = (dir) => {
            const i = Math.max(0, COURSES.findIndex((c) => c.id === COURSE.id))
            applyCourse(COURSES[(i + dir + COURSES.length) % COURSES.length].id)
            Object.assign(g, makeGame(0))
            st.endT = 0
            prevPlace = g.karts[0].place
            camA = g.karts[0].a
            fx.sparks.length = 0; fx.dust.length = 0; fx.pops.length = 0
            audioController.playTone(540 + dir * 120, 0.06, 'square', 0.07)
        }

        // #1737: arm/disarm the COMET CUP from the title (C key or the badge).
        const toggleCup = () => {
            cupOn = !cupOn
            cup = makeCup()
            audioController.playTone(cupOn ? 720 : 420, 0.07, 'square', 0.08)
        }
        // One leg of the grand prix. Leg 1 rides resetTo's seed law so ?seed=N
        // still pins the field; later legs extend the seed by the race index —
        // deterministic, so the whole cup replays from the base seed.
        const startCupRace = () => {
            applyCourse(CUP.courses[Math.min(cup.raceIdx, CUP_RACES - 1)])
            if (cup.raceIdx === 0) {
                cupSeed0 = (seedFromQuery() ?? 0) >>> 0
                resetTo('race')
                return
            }
            Object.assign(g, makeGame((cupSeed0 + cup.raceIdx) >>> 0))
            st.screen = 'race'; screenRef.current = 'race'
            st.plan = false; st.endT = 0
            setWatching(false) // #1637: a seat is one leg — the prover resets with the field
            prevPlace = g.karts[0].place
            camA = g.karts[0].a
            setPadOn(true)
            audioController.playSweep(300, 700, 0.12, 'square', 0.07)
        }

        // #534: the stick / a gamepad's left stick cycles the circuit too. The
        // attract runs the autopilot (padState is otherwise idle here), so read
        // the stick's x once per step: a push past the dead zone steps one
        // course, and it re-arms only when the stick returns to centre — one
        // flick is one step, a hold does not spin the pack.
        let stickArm = 0
        const STICK_ON = 0.35, STICK_OFF = 0.10
        const attractStickTick = () => {
            if (st.screen !== 'attract') { stickArm = 0; return }
            const x = padState.x
            if (stickArm === 0) {
                if (x <= -STICK_ON) { stickArm = -1; cycleCourse(-1) }
                else if (x >= STICK_ON) { stickArm = 1; cycleCourse(1) }
            } else if (stickArm === -1 ? x > -STICK_OFF : x < STICK_OFF) stickArm = 0
        }

        tapRef.current = (e) => {
            if (pausedRef.current) return
            if (st.screen !== 'attract') {
                if (st.screen === 'end') resetTo('attract')
                // #1737: the panels read for a third of a second, then any tap
                // walks the cup — next leg, or home after the final standings.
                else if (st.screen === 'cupbreak' && st.endT > 20) startCupRace()
                else if (st.screen === 'cupfinal' && st.endT > 20) { cup = makeCup(); resetTo('attract') }
                return
            }
            // the title is the control surface: a tap on a chevron cycles the
            // pick; a tap anywhere else (name, prompt, sky) starts the race
            const rect = canvas.getBoundingClientRect()
            if (rect.width > 0 && rect.height > 0) {
                // #1211: object-contain can letterbox the picture inside the CSS
                // box; map through containMap so chevron taps land in frame coords.
                const m = containMap(W, H, rect.width, rect.height)
                const cx = (e.clientX - rect.left - m.ox) / m.s
                const cy = (e.clientY - rect.top - m.oy) / m.s
                const hit = selectorHit(selectorGeom(W, H, hs), cx, cy)
                if (hit === -1) { cycleCourse(-1); return }
                if (hit === 1) { cycleCourse(1); return }
                // #1737: the COMET CUP badge arms the grand prix (below panel,
                // clear of both chevrons — the #534 start zone above stays start).
                if (cupBadgeHit(badgeGeom(), cx, cy)) { toggleCup(); return }
            }
            audioController.init()
            if (cupOn) startCupRace(); else resetTo('race')
        }

        const kd = (e) => {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyX', 'KeyS', 'KeyZ', 'KeyR'].includes(e.code)) e.preventDefault()
            if (e.code === 'Question' || e.key === '?') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (pausedRef.current) return
            if (st.screen === 'attract') {
                if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { cycleCourse(e.code === 'ArrowRight' ? 1 : -1); return }
                if (e.code === 'KeyC') { toggleCup(); return }
                audioController.init()
                // #9192: the attract's green pill promises `Y — WATCH THE
                // PROVEN ROUTE` — but a bare Y fell through to the manual
                // start below and dropped the reader into a blind race (HD's
                // twin hole, fixed in #9186). Seat AFTER the reset:
                // resetTo('race') wipes st.plan, so a seat before it dies.
                if (isWatchKey(e)) {
                    if (cupOn) startCupRace(); else resetTo('race')
                    st.plan = true
                    setWatching(true)
                    playWatchStart()
                    return
                }
                if (cupOn) startCupRace(); else resetTo('race')
                return
            }
            if (st.screen === 'end') {
                st.endT++
                if (st.endT > 20) resetTo('attract')
                return
            }
            // #1737: same third-of-a-second guard the end screen uses, then the
            // key walks the cup standings → next leg → home.
            if (st.screen === 'cupbreak' || st.screen === 'cupfinal') {
                st.endT++
                if (st.endT > 20) {
                    if (st.screen === 'cupfinal') { cup = makeCup(); resetTo('attract') }
                    else startCupRace()
                }
                return
            }
            // #1637 WATCH: Y seats the certified autopilot (the same decide that
            // wins the harness GPs and drives the attract demo — st.plan is that
            // drive flag); any driving key takes the wheel back mid-race.
            if (isWatchKey(e)) { st.plan = !st.plan; setWatching(st.plan); if (st.plan) playWatchStart(); else playWatchStop(); return }
            if (st.plan && isTakeoverKey(e)) { st.plan = false; setWatching(false); playWatchStop() }
            keys[e.code] = true
        }
        const ku = (e) => { keys[e.code] = false }
        window.addEventListener('keydown', kd)
        window.addEventListener('keyup', ku)
        raf = requestAnimationFrame(loop)

        const unmount = mountDbg({
            title: 'COMET DRIFT GP',
            getState: () => {
                const P = g.karts[0]
                return [
                    `screen ${st.screen}  phase ${g.phase}  end ${g.end}  course ${COURSE.id}`,
                    `pos ${P.place}/${g.karts.length}  lap ${P.lap}/${LAPS}  v ${P.v.toFixed(2)}`,
                    `surf ${surfaceAt(P.x, P.y, P.hint).surf}  spin ${P.spinT}  boost ${P.boostT}/tier ${P.boostTier}`,
                    `drift ${P.driftT} charge ${Math.round(P.charge)}  view ${W}x${H}@${u.toFixed(2)}  tick ${g.tick}`,
                ]
            },
            actions: [
                { label: 'teleport to grid', run: () => { const P = g.karts[0]; const p = T.pts[2]; P.x = p.x; P.y = p.y; P.idx = 2; P.hint = 2; P.a = p.a; return 'ok' } },
                { label: 'gold turbo', run: () => { g.karts[0].boostT = 90; g.karts[0].boostTier = 2; return 'gold' } },
                { label: 'instant lap', run: () => { const P = g.karts[0]; P.lap = Math.min(LAPS - 1, P.lap + 1); return `lap ${P.lap}` } },
                { label: 'skip countdown', run: () => { g.count = 1; return 'go' } },
            ],
        })

        window.__cometTest = {
            game: () => g,
            keys,
            screen: () => st.screen,
            // #1637 WATCH probes: is the prover driving, did it blip, and what
            // does the race look like from the watcher's seat.
            watching: () => !!st.plan && screenRef.current === 'race',
            watchSfx: watchSfxLog,
            probe: () => {
                const P = g.karts[0]
                return { tick: g.tick, score: Math.round(P.lap * T.len + T.pts[P.idx].s), len: T.len, lap: P.lap, place: P.place, phase: g.phase, done: !!g.end, v: Math.round(P.v * 100) / 100 }
            },
            view: () => ({ w: W, h: H, horizon: HORIZON, horizonNow: HZ, scale: u }),
            // #7913: the harness measures the live HUD layout via the contract
            // rect — the drawn minimap rect IS hud().mini (one geometry).
            hud: () => ({ mini: miniRect(), W, H, hs, sc }),
            press: (k) => { keys[k] = true; setTimeout(() => { keys[k] = false }, 150) },
            setPlan: (v) => { st.plan = !!v },
            course: () => COURSE.id,
            courses: () => COURSES.map((c) => c.id),
            setCourse: (id) => { applyCourse(id); Object.assign(g, makeGame(0)); camA = g.karts[0].a; return COURSE.id },
            cycleCourse: (dir) => { cycleCourse(dir | 0); return COURSE.id },
            stick: (x, y) => { setStick(x, y, 0, false); return padState.x },
            selector: () => selectorGeom(W, H, hs),
            best: () => st.best,
            fx: () => {
                const P = g.karts[0]
                return { sparks: fx.sparks.length, dust: fx.dust.length,
                    frame: P.v > 0.4 ? ((P.anim >> 2) & 1) : 0, driftT: P.driftT, charge: Math.round(P.charge), boostT: P.boostT, spinT: P.spinT, v: P.v, zigHintT: g.zigHintT, link: P.link, linkCarry: Math.round(P.linkCarry),
                    // #5769: the field hunt's FX counter — popsTotal is the
                    // fixed-step event drain's own count (deterministic),
                    // popsLive is what drawFx is painting right now.
                    pops: fx.popsTotal, popsLive: fx.pops.length }
            },
            forceSpin: () => { g.karts[0].spinT = 90; return g.karts[0].spinT },
            // #1737 cup drive hooks: arm the grand prix without a keyboard and
            // end a race honestly (place the kart short of the line on the last
            // lap — the finish still comes from real motion across the line).
            cup: () => ({ on: cupOn, raceIdx: cup.raceIdx, done: cupDone(cup), leader: leaderName(cup), standings: standings(cup) }),
            cupSet: (v) => { cupOn = !!v; cup = makeCup(); return cupOn },
            forceFinish: () => {
                const P = g.karts[0]
                const i = (TRACK.N - 10 + TRACK.N) % TRACK.N
                const p = TRACK.pts[i]
                P.x = p.x; P.y = p.y; P.a = p.a; P.idx = i; P.hint = i
                P.lap = LAPS - 1
                if (P.v < 6) P.v = 6
                camA = P.a
                return `lap ${P.lap} v ${P.v.toFixed(1)}`
            },
            // bike-harness precedent (__bikeTest.setup): place the kart, keep
            // the rules the sim's. Seeds position/speed on a chosen track
            // point; every consequence still comes from real physics + real keys.
            setup: (o = {}) => {
                const P = g.karts[0]
                if (typeof o.i === 'number') {
                    const p = TRACK.pts[((o.i % TRACK.N) + TRACK.N) % TRACK.N]
                    P.x = p.x; P.y = p.y; P.a = p.a; P.idx = ((o.i % TRACK.N) + TRACK.N) % TRACK.N; P.hint = P.idx
                }
                if (typeof o.v === 'number') P.v = o.v
                if (typeof o.spinT === 'number') P.spinT = o.spinT
                if (o.go) { g.phase = 'race'; g.count = 0 }
                camA = P.a
                const s = surfaceAt(P.x, P.y, P.hint)
                return { x: P.x, y: P.y, v: P.v, surf: s.surf, lat: s.lat }
            },
            surf: () => surfaceAt(g.karts[0].x, g.karts[0].y, g.karts[0].hint).surf,
            pos: () => {
                const s = surfaceAt(g.karts[0].x, g.karts[0].y, g.karts[0].hint)
                return { surf: s.surf, lat: s.lat }
            },
            // #1696 deform probe: live rut census for the browser proof
            sand: () => {
                const hist = {}
                for (const v of g.marks.values()) hist[v] = (hist[v] || 0) + 1
                return { size: g.marks.size, hist, delta: g.markDelta.length }
            },
            // #5776 rubber probe: the road-only twin's census
            rubber: () => {
                const hist = {}
                for (const v of g.rubber.values()) hist[v] = (hist[v] || 0) + 1
                return { size: g.rubber.size, hist, delta: g.rubberDelta ? g.rubberDelta.length : 0 }
            },
            // baked-texel peek: [pristine, painted] ABGR words for a texel key —
            // the proof compares what the renderer folded into the bake
            gndPeek: (k) => [gnd0[k] >>> 0, gnd[k] >>> 0],
        }

        exposeGame({
            id: 'comet-drift',
            buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
            steer: STEER_PIPELINE,
            reset: (seed) => {
                Object.assign(g, makeGame(seed))
                st.screen = 'race'; screenRef.current = 'race'
                st.plan = false
                st.endT = 0
                setWatching(false); setAttractUi(false) // #1637
                prevPlace = g.karts[0].place
                camA = g.karts[0].a
                setPadOn(false)
            },
            tick: (pad) => {
                if (g.end) { g.tick += 1; return }
                step(g, {
                    u: !!pad.up, d: !!pad.down, l: !!pad.left, r: !!pad.right,
                    a: !!pad.a, b: !!pad.b,
                    steer: typeof pad.x === 'number' && Math.abs(pad.x) > 0.08 ? pad.x : undefined,
                    thr: typeof pad.rt === 'number' && pad.rt > 0.05 ? pad.rt : undefined,
                    brk: typeof pad.lt === 'number' && pad.lt > 0.05 ? pad.lt : undefined,
                })
                applyDeform()
            },
            state: () => {
                const P = g.karts[0]
                return {
                    tick: g.tick, score: Math.round(P.lap * T.len + T.pts[P.idx].s), done: !!g.end,
                    seed: g.seed, course: COURSE.id,
                    cup: cupOn ? Math.min(cup.raceIdx + 1, CUP_RACES) : 0,
                    place: P.place, lap: P.lap, phase: g.phase, v: Math.round(P.v * 100) / 100,
                    hash: stateHash(g),
                    marks: g.marks.size,
                }
            },
            canvas: () => canvas,
            // #1637-b13: g holds Maps (marks/markAge, #1696; rubber, #5776) —
            // raw JSON would silently empty them and the restore hash would lie
            // (#391/381). Serialize the Maps as entry pairs and rebuild them on
            // restore.
            snapshot: () => JSON.parse(JSON.stringify({ ...g, marks: [...g.marks], markAge: [...g.markAge], rubber: [...g.rubber] })),
            restore: (s) => {
                const { marks, markAge, rubber, ...rest } = s
                Object.assign(g, rest)
                g.marks = new Map(marks); g.markAge = new Map(markAge)
                g.rubber = new Map(rubber || []) // a JSON-poor snapshot (#391) adopts smooth asphalt
            },
        })

        // #1473: production-safe feedback state (seed for replay), every build —
        // same core shape as the contract state() above.
        exposeFeedbackState(() => ({
            tick: g.tick,
            score: Math.round(g.karts[0].lap * T.len + T.pts[g.karts[0].idx].s),
            done: !!g.end,
            seed: g.seed,
            course: COURSE.id,
        }))

        return () => {
            unexposeFeedbackState()
            cancelAnimationFrame(raf)
            if (ro) ro.disconnect()
            window.removeEventListener('resize', onWinResize)
            window.removeEventListener('keydown', kd)
            window.removeEventListener('keyup', ku)
            unmount()
            delete window.__cometTest
            unexposeGame()
        }
    }, [])

    return (
        <div
            className="relative flex flex-col items-center justify-center w-full h-full bg-black select-none"
            style={{ paddingTop: 'calc(78px + var(--sat, 0px))', paddingLeft: railInset, paddingRight: railInset }}
            onPointerDown={(e) => tapRef.current && tapRef.current(e)}
        >
            <canvas ref={canvasRef} data-fit="source" width={LAND_W_MAX} height={LAND_H} className="block" style={{ imageRendering: 'pixelated', touchAction: 'none' }} />
            {/* #1637 WATCH — the certified autopilot drives the GP; any input takes over. */}
            {padOn && watching && <WatchToast className="absolute z-50" />}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {attractUi && !paused && (
                // #8440: square docks the pill bottom-left (--sal/--sab house
                // pattern); centred 21% lands on the re-laned badge band.
                !sqLanes ? (
                    <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '21%' }}>
                        <AttractWatchButton />
                    </div>
                ) : (
                    <div className="absolute z-[70] pointer-events-none" style={{ left: 'calc(0.75rem + var(--sal, 0px))', bottom: 'calc(2rem + var(--sab, 0px))' }}>
                        <AttractWatchButton />
                    </div>
                )
            )}
            {padOn && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls visible={padOn && !paused && TOUCH} />
            {paused && <PauseOverlay game={GAMES.find((x) => x.label === 'COMET DRIFT GP')} badge={COURSE.name} onResume={handleResume} />}
        </div>
    )
}
