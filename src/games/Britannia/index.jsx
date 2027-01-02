// BRITANNIA — the shell. The world itself is the real Ultima IV map, read
// out of ultima4.jsdos at runtime by ./britmap.js (see README). This file is
// loop + camera + lighting + input + HUD + contract; the land is Origin's,
// the pixels and rules here are ours (#1128, milestone 1).
//
// Layout: 1. tile cache (modern procedural + classic EGA-ish shades)
// 2. fixed-timestep sim step (walk/board/gates/day-night) 3. render
// (camera, tiles, gate glow, torchlight, HUD, attract, gate picker)
// 4. input (keys + pointer) 5. DEV hooks + DebugKit + contract
// 6. React shell.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { cycleAttract } from '../../utils/attractLines'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { containMap } from '../../utils/fitCanvas'
import { zipRead, makeWorld, findStars, isSea, isRock, MAPW } from './britmap.js'
import { WX, WX_NAME, WX_WIND_NAME, windNow, driftOf, weatherAt, flashAt, flashOnset, isFrozen, reliefBias } from './weather.js'
import { AMB, AMB_NAME, AMB_CELL, ambientAt, flockOf, flightOf, progressOf } from './ambient.js'
import { faceFor, walkFrame, drawAvatar, drawCompanion } from './avatar.js'
import { PARTY, pushWake, resetWake, memberState } from './company.js'
import { WARP_LEN, warpFlash, warpRing, warpMotes, warpSwapAt } from './warp.js'
import { TERR, hash2, TILE, SUB, blockShades, builtPalette, cobbleBlock, stoneGrain, stoneMottle, groundGrain, canopyGrain, edgeFringe, mixHexTo } from './tiles.js'
import { townScore, stepVoice } from './towns.js'
import { plotVillage, villageBlockMap, villageTriples, doorFace, townToast, nearestGateIndex, lampLit, roofShade } from './village.js'
import { plotWalls, wallBlockMap, wallTriples, openTriples } from './walls.js'
import { AVATARS, shrineTitle, plotShrines } from './shrines.js'
import { flowRows, wrapLines } from './hud.js'
import { buildClassicStamps, buildBrickStamps, variantOf } from './ega.js'
import { PHASES, moonPhase, moonName, phaseLit, gateFlavor, routeDest } from './moons.js'
import { crest, crestLane, foam, landSides, foamPatches, splatIntensity, dimples, splashStrikes, SPLAT_GAP, seaRough, crestGain, foamGain, shipCd, surfDue } from './swell.js'
import { HULL_MAX, wear, repair, nearestCoast, GROAN_GAP, sailState } from './hull.js'
import { START_GOLD, FARE, TRIBUTE, payToll, tribute, moorReach } from './purse.js'

const SIM_MS = 1000 / 60
const VIEW_W = 1280
const VIEW_H = 720
const DAY = 7200
const WALK_CD = 7
const SHIP_CD = 5
const COIN_ARC = 28 // #2351: ticks a paid fare spends arcing from sand to deck
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']

// #11744: the in-canvas strips used to teach keys a phone does not have. Same
// touch idiom as DoubleDragon (#7365) — the sim stays device-blind; only the
// legend words change. (pointer: coarse) leads, so a touchscreen laptop with
// a keyboard keeps the keyboard legend.
const IS_TOUCH = typeof window !== 'undefined' &&
    ((window.matchMedia?.('(pointer: coarse)')?.matches === true) || 'ontouchstart' in window)

// Scout round 2 (#13388): the #1147 portrait letterbox is a tile-aspect law,
// but it also shrinks the MENU — the surface the moon-rule teaching lives on —
// to ~5px text and ~11px tap rows at 390x844. The tiles stay letterboxed;
// the menu grows inside the view by this factor whenever the canvas fits
// smaller than half size on a coarse pointer, so rows become ~19px taps and
// ~9px text on a phone. Desktop and landscape (fit >= 0.5) keep k=1 and stay
// byte-identical. uiK is recomputed each frame; gmBox/drawGateMenu and the
// tap+hover row math all read it, so selection cannot drift from paint.
const UI_K_PHONE = 1.8
let uiK = 1

const ATTRACT = [
    'BRITANNIA — the land of the eight virtues',
    'The map is real: walk the Britain of Ultima IV, 1985',
    'Eight moongates stand across the land…',
    '…find them all, and the gates will know your name',
    'Cross the sea in a ship · ride the night by torchlight',
    'Press any key, or tap, to begin the pilgrimage',
]

function buildTileCaches(zip) {
    // classic (C) mode stamps the ORIGINAL terrain tiles decoded from the
    // bundle's terrain-named .CON files (see ega.js); terrains without a
    // named tileset stay a flat fill. The modern look is NOT cached: it
    // shades each tile live from the world-continuous field so the land never
    // shows a repeating tile pattern (#1146).
    if (!zip) {
        const SHADE = ['#00007c', '#00a800', '#005400', '#6c6c6c', '#949494', '#00a800', '#545400', '#a8a800', '#d4c878']
        return { classic: SHADE.map(c => { const cv = document.createElement('canvas'); cv.width = TILE; cv.height = TILE; const x = cv.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, TILE, TILE); return [cv] }), brick: null }
    }
    return { classic: buildClassicStamps(zip, TILE, hash2), brick: buildBrickStamps(zip, TILE) }
}

const BritanniaGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('loading')
    const [paused, setPaused] = useState(false)
    const screenRef = useRef('loading')
    const pausedRef = useRef(false)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        let dead = false
        const canvas = document.createElement('canvas')
        canvas.width = VIEW_W; canvas.height = VIEW_H
        canvas.className = 'block w-full h-full object-contain'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false
        const light = document.createElement('canvas')
        light.width = VIEW_W; light.height = VIEW_H
        const lx = light.getContext('2d')

        let world = null, gates = [], tiles = null
        // shrines (#1876): one consecrated plot per gate, plotted once from the
        // loaded land; shrineBlock maps tile -> gate index for the walk refusal.
        let shrines = [], shrineBlock = new Map()
        // #2494: the seeded village — cottages that stand (block) on the plaza
        let village = [], villageBlock = new Map()
        // #2499 item 1: which side of each cottage carries its door (faces the gate)
        let doorBy = new Map()
        // walls (POLISH #2516-ladder): stone rings with one gate per town —
        // wallBlock bars the foot, openBy names the one tile that lets it in
        let walls = [], wallOpens = [], wallBlock = new Map(), openBy = new Map()
        let S = null
        // #2770: the DEV contract + the start armed by input that lands while
        // the map is still unrolling. devUp publishes __game only once the
        // world stands (end of load()) — a harness must never observe the game
        // in a state where reset/tick silently no-op (nightly step-1 stall).
        let devUp = null
        let startArmed = false
        const fresh = (seed = 0) => ({
            seed: seed >>> 0, tick: 0, x: gates[seed % Math.max(1, gates.length)]?.x ?? 93, y: gates[seed % Math.max(1, gates.length)]?.y ?? 67,
            ship: false, cd: 0, visited: gates.length ? new Set([0]) : new Set(),
            face: 'down', anim: 0, dismissed: -1, wasTown: false,
            sel: 1, gate: -1, hoverRow: -1, done: false, camX: 0, camY: 0, wx: WX.CLEAR, fl: 0, thunder: -1,
            amb: AMB.NONE, warp: null, toast: 0, toastMsg: '',
            bumped: new Set(), // shrines whose stone the pilgrim has touched
            knocked: new Set(), // #2494: towns whose barred cottage door he has tried
            walled: new Set(), // towns whose stone the pilgrim has felt (wall knock)
            rockKnocks: new Set(), // #4487: distinct mountain tiles he has tried to climb
            entered: new Set(), // towns whose gate he has walked through
            trail: [], // #4491: the wake — tiles the pilgrim stood on, oldest first
            wind: windNow(0, seed >>> 0), // #1853: the day's first pressure reading
            splat: -99, // #1829: last tick the sea spoke a drop
            hull: HULL_MAX, worn: 0, groan: -99, // #1829 hazard: strain on the planks (integer + fraction) + groan throttle
            gold: START_GOLD, day: 0, // #2345 purse: the original's 250, and the day whose tithe has already been paid
            coins: null, purseFlash: 0, // #2351: the toll made seen — coin arc + HUD flash (cosmetic, never hashed)
        })

        // #4491: is the foot free here? The wake-seed asks the same refusals the
        // step chain makes (sea boards, rock bars, and the three stone tables
        // knock) — so the company never forms on ground the pilgrim cannot stand.
        const footFree = (x, y) => {
            const v = terrainAt(x, y)
            if (isSea(v) || isRock(v)) return false
            const k = x + ',' + y
            return !shrineBlock.has(k) && !villageBlock.has(k) && !wallBlock.has(k)
        }
        // seedWake: the fellowship forms up behind wherever the leader next
        // stands — spawn, landing, the far side of a warp. The chain walks
        // neighbour-to-neighbour through free land, so every companion sits on
        // a tile a pilgrim's foot could reach; thin ground (an isle) simply
        // bunches the file short instead of stretching it into the sea.
        const seedWake = (st) => {
            resetWake(st.trail, st.x, st.y)
            const chain = []
            let cx = st.x
            let cy = st.y
            const used = new Set([cx + ',' + cy])
            while (chain.length < PARTY) {
                const nxt = [[0, -1], [-1, 0], [1, 0], [0, 1]]
                    .map(([dx, dy]) => [((cx + dx) % MAPW + MAPW) % MAPW, ((cy + dy) % MAPW + MAPW) % MAPW])
                    .find(([nx, ny]) => footFree(nx, ny) && !used.has(nx + ',' + ny))
                if (!nxt) break
                chain.push({ x: nxt[0], y: nxt[1] })
                used.add(nxt[0] + ',' + nxt[1])
                cx = nxt[0]
                cy = nxt[1]
            }
            st.trail.unshift(...chain.reverse())
            return st
        }

        const load = async () => {
            const res = await fetch(`${import.meta.env.BASE_URL}games/ultima4.jsdos`)
            const ab = await res.arrayBuffer()
            if (dead) return
            const zip = await zipRead(ab)
            if (dead) return
            world = makeWorld(zip['WORLD.MAP'])
            const st = findStars(world)
            gates = st.gates
            tiles = buildTileCaches(zip)
            // plot the eight shrine grounds before the first frame (#1876)
            shrines = plotShrines(gates, terrainAt)
            shrineBlock = new Map()
            shrines.forEach((s, i) => { if (s) shrineBlock.set(s.x + ',' + s.y, i) })
            // #2494: plot the village after the chapels — a cottage never rises
            // on a sanctum, and the anti-stranding descent keeps every gate's
            // ring walkable (village.js), so the town never traps its pilgrim.
            village = plotVillage(gates, terrainAt, shrines)
            villageBlock = villageBlockMap(village)
            doorBy = new Map(village.map((c) => [c.x + ',' + c.y, doorFace(c, gates[c.gi])]))
            // POLISH (#2516 ladder): the towns get their walls — a stone ring
            // with one seeded gate per town, never stranding the pilgrim and
            // never costing a road (walls.js laws; britanniacheck pins it).
            { const wp = plotWalls(gates, terrainAt); walls = wp.walls; wallOpens = wp.opens }
            wallBlock = wallBlockMap(walls)
            openBy = new Map(wallOpens.map((o) => [o.x + ',' + o.y, o.gi]))
            S = fresh(0)
            seedWake(S) // #4491: the company forms at the pilgrim's back before the first frame
            S.camX = S.x * TILE; S.camY = S.y * TILE
            // #2770: the contract publishes only now — the first state() is
            // drivable, the first step advances. Input that arrived during the
            // unroll starts the game at the landing (attract's law, honoured
            // early); stale one-shot taps drain, held keys keep walking.
            if (devUp) devUp()
            if (startArmed || held.size > 0) { taps.clear(); startGame() } else setMode('attract')
            startArmed = false
        }
        load().catch(() => setMode('error'))

        const tod = () => (S.tick % DAY) / DAY
        const terrainAt = (x, y) => (world ? world.get(x, y) : 0)
        const coastAt = (x, y) => isSea(world.get(x, y)) &&
            (!isSea(world.get(x + 1, y)) || !isSea(world.get(x - 1, y)) || !isSea(world.get(x, y + 1)) || !isSea(world.get(x, y - 1)))
        const ambAt = (x, y, tick, seed) => {
            const cx = Math.floor(x / AMB_CELL) * AMB_CELL + AMB_CELL / 2
            const cy = Math.floor(y / AMB_CELL) * AMB_CELL + AMB_CELL / 2
            const v = world.get(cx, cy)
            return ambientAt(cx, cy, v, coastAt(cx, cy), tick, seed)
        }
        // the pilgrimage compass (#1352): eight gates on a 256² land is a long
        // blind walk, so a chevron by the Avatar points at the nearest gate not
        // yet visited and says how far. Wrapped like the walk itself is.
        const nearestUnvisited = () => {
            let bi = -1, bd = Infinity, bx = 0, by = 0
            for (let i = 0; i < gates.length; i++) {
                if (S.visited.has(i)) continue
                let dx = gates[i].x - S.x, dy = gates[i].y - S.y
                if (dx > MAPW / 2) dx -= MAPW; if (dx < -MAPW / 2) dx += MAPW
                if (dy > MAPW / 2) dy -= MAPW; if (dy < -MAPW / 2) dy += MAPW
                const d = Math.hypot(dx, dy)
                if (d < bd) { bd = d; bi = i; bx = dx; by = dy }
            }
            return bi < 0 ? null : { i: bi, dx: bx, dy: by, d: Math.round(bd) }
        }

        const night = () => {
            const t = tod()
            if (t < 0.25) return 0
            if (t < 0.34) return (t - 0.25) / 0.09
            if (t < 0.72) return 1
            if (t < 0.81) return 1 - (t - 0.72) / 0.09
            return 0
        }

        const step = (pad) => {
            S.tick++
            // #2351: the coin arc and the purse flash decay on the world clock
            // (before the cooldown return — they animate even while she waits).
            if (S.coins) { S.coins.t++; if (S.coins.t > COIN_ARC) S.coins = null }
            if (S.purseFlash > 0) S.purseFlash--
            const sky = weatherAt(S.x, S.y, S.tick, S.seed, terrainAt)
            if (sky !== S.wx) {
                S.wx = sky
                // The sky keeps its voice on EVERY shift — the onset sound is
                // not the slot's tenant. Its WORD speaks only into a FREE
                // toast slot (#1352 generalized, scout #11729): GOAL is king
                // and so is every teaching word — the moon's refusal, the
                // town's gate, the captain's fare — because ambient chatter
                // must never stomp a line the player is mid-read (a scout leg
                // watched 'Thou enterest the town by its gate.' die under
                // 'Rain sweeps low over the moor.'). The HUD carries the sky
                // word and the rain keeps its hiss, so a yielded word loses
                // nothing but the slot.
                if (sky === WX.RAIN) audioController.playNoise(0.35, 0.07)
                else if (sky === WX.SNOW) audioController.playTone(520, 0.5, 'sine', 0.05)
                else if (sky === WX.STORM) audioController.playSweep(90, 45, 1, 'sawtooth', 0.12)
                if (S.toast <= 0) {
                    if (sky === WX.RAIN) { S.toast = 110; S.toastMsg = 'Rain sweeps low over the moor.' }
                    else if (sky === WX.SNOW) { S.toast = 110; S.toastMsg = 'Snow drifts down from the north.' }
                    else if (sky === WX.STORM) { S.toast = 110; S.toastMsg = 'A storm gathers over the land.' }
                }
            }
            if ((S.wx === WX.RAIN || S.wx === WX.STORM) && (S.tick % 42) === 0) audioController.playNoise(0.14, 0.04)
            // #1829 item 3: rain striking the SEA gets its own voice. The
            // global hiss above is the sky; this is the water — a soft tick
            // every time a dimple ring OPENS on the sea tile under the camera
            // (the Avatar's tile: the same truth `seaRain` exposes), so the
            // sound lands exactly when the painted drop lands (splashStrikes
            // reads the same hashes the painter draws with). Land-locked skies
            // stay silent; SPLAT_GAP keeps a storm shattering, never
            // machine-gunning. View/audio only — the sim never sees it.
            if (isSea(terrainAt(S.x, S.y))) {
                const sis = splatIntensity(weatherAt(S.x, S.y, S.tick, S.seed, terrainAt))
                if (sis > 0 && splashStrikes(S.x, S.y, sis, S.tick, S.seed) > 0
                    && S.tick - S.splat >= SPLAT_GAP) {
                    S.splat = S.tick
                    audioController.playNoise(0.05 + 0.09 * sis, 0.025 + 0.015 * sis)
                }
            }
            // #1829 item 1: aboard, the sea the ship rides gets its own voice
            // — the hull hears the swell (surfDue is pure rough+tick: calm
            // water aboard stays silent, a heaving sea slaps closer and
            // closer). View/audio only — the sim never sees it.
            if (S.ship) {
                const sv = surfDue(seaRough(S.x, S.y, S.tick, S.seed, terrainAt), S.tick)
                if (sv) audioController.playNoise(sv.dur, sv.vol)
            }
            // #1853: the pressure cycle turns at epoch boundaries — name the
            // wind shift so the player can read WHY the sky races or stalls.
            // A sky change this tick keeps its own voice; GOAL stays king.
            const wind = windNow(S.tick, S.seed)
            if (wind !== S.wind) {
                S.wind = wind
                // A sky change this tick keeps its own voice; the wind obeys
                // the same law as the sky — voice on every shift, word only
                // into a FREE slot (scout #11729): a teaching word the player
                // is reading outranks the pressure cycle's chatter.
                if (sky === S.wx) {
                    if (wind === 3) audioController.playSweep(140, 320, 0.8, 'sawtooth', 0.08)
                    else if (wind === 2) audioController.playSweep(160, 240, 0.7, 'triangle', 0.06)
                    else if (wind === 0) audioController.playTone(220, 0.6, 'sine', 0.05)
                    else audioController.playTone(260, 0.4, 'sine', 0.04)
                    if (S.toast <= 0) {
                        if (wind === 3) { S.toast = 110; S.toastMsg = 'A gale! The fronts race east.' }
                        else if (wind === 2) { S.toast = 110; S.toastMsg = 'A fresh wind takes hold.' }
                        else if (wind === 0) { S.toast = 110; S.toastMsg = 'A high settles — the fronts stall.' }
                        else { S.toast = 110; S.toastMsg = 'The wind eases to steady.' }
                    }
                }
            }
            // #2345 purse: the day turn pays the tithe — the eight gate-towns
            // keep their Avatar liquid until stage 2's shops replace the land
            // (the tribute caps at the starting bounty; a full purse hears
            // nothing, and GOAL stays king of the toast). It lands after the
            // wind-shift block so the tithe's own words outlive a same-tick
            // gale notice — the purse is the newer news the player must read.
            const day = Math.floor(S.tick / DAY)
            if (day !== S.day) {
                S.day = day
                if (S.gold < START_GOLD) {
                    S.gold = tribute(S.gold)
                    S.purseFlash = 30 // #2351: gold arriving reads too, not only gold leaving
                    if (!/^GOAL/.test(S.toastMsg || '')) {
                        S.toast = 110; S.toastMsg = `New day: the gate-towns tithe ${TRIBUTE} gold into thy purse.`
                        audioController.playTone(880, 0.07, 'square', 0.07)
                        audioController.playTone(1320, 0.09, 'square', 0.06)
                    }
                }
            }
            S.fl = flashAt(S.x, S.y, S.tick, tod(), S.seed, terrainAt)
            if (flashOnset(S.x, S.y, S.tick, tod(), S.seed, terrainAt)) S.thunder = S.tick + 26
            if (S.thunder === S.tick) { audioController.playNoise(0.7, 0.2); audioController.playSweep(72, 28, 0.9, 'sawtooth', 0.14) }
            const amb = ambAt(S.x, S.y, S.tick, S.seed)
            if (amb !== S.amb) {
                S.amb = amb
                if (amb === AMB.BIRD) { audioController.playTone(2280 + (S.tick % 7) * 90, 0.06, 'sine', 0.045); audioController.playTone(2980 + (S.tick % 5) * 60, 0.05, 'sine', 0.03) }
                else if (amb === AMB.FISH) audioController.playNoise(0.14, 0.05)
            }
            // camera eases toward the player (world px)
            const wx = S.x * TILE, wy = S.y * TILE
            S.camX += (wx - S.camX) * 0.12
            S.camY += (wy - S.camY) * 0.12
            // a warp in flight: the Avatar is held in the swirl, movement is
            // frozen, and the position swaps on the single hidden peak frame —
            // the one frame the white-out is full, so the jump is never seen
            if (S.warp) {
                const age = S.tick - S.warp.t0
                if (!S.warp.swapped && warpSwapAt(age)) {
                    const g = gates[S.warp.dest]
                    S.x = g.x; S.y = g.y; S.ship = false
                    seedWake(S) // #4491: the whole fellowship rides the moonlight — they reform at the far gate
                    S.warp.swapped = true
                    S.visited.add(S.warp.dest)
                    audioController.playSweep(200, 900, 0.5, 'sine', 0.22)
                    S.toast = 120; S.toastMsg = `The moon gate whirls thee to the ${shrineTitle(S.warp.dest).toLowerCase()}, where ${AVATARS[S.warp.dest]} standeth of old.`
                    if (S.visited.size >= gates.length) {
                        S.done = true
                        audioController.playSweep(400, 1200, 1.2, 'sine', 0.25)
                        setMode('end')
                    }
                }
                if (age >= WARP_LEN) S.warp = null
                return
            }
            if (S.done) return
            if (S.gate >= 0) {
                const n = gates.length
                const rows = n - 1
                if (pad.up && S.sel > 0) { S.sel--; audioController.playTone(440, 0.04, 'square', 0.1) }
                if (pad.down && S.sel < rows - 1) { S.sel++; audioController.playTone(380, 0.04, 'square', 0.1) }
                for (let i = 0; i < 8; i++) {
                    if (pad['k' + (i + 1)] && i < n && i !== S.gate) { S.sel = i < S.gate ? i : i - 1; audioController.playTone(360, 0.04, 'square', 0.1); pad = { ...pad, a: true } }
                }
                if (pad.a) {
                    const dest = S.sel < S.gate ? S.sel : S.sel + 1
                    // moon-phase routing (#1862): the gate is no taxi — tonight's
                    // moon decides the destination. Riding the moonlit road warps;
                    // every other choice is refused, and the refusal names the real
                    // road, so the wheel gets learned rather than guessed.
                    const routed = routeDest(S.gate, moonPhase(S.tick), n)
                    if (dest === routed) {
                        // a warp begins: the teleport itself is deferred to the
                        // white-out peak (the step() warp block) so the journey
                        // is seen as a swirl + flash, not an instant cut (#1135)
                        S.warp = { dest, t0: S.tick, swapped: false }
                        S.gate = -1
                        audioController.playSweep(150, 130, 0.32, 'sawtooth', 0.13)
                    } else {
                        S.toast = 170
                        S.toastMsg = `The ${PHASES[moonPhase(S.tick)]} refuseth ${ROMAN[dest]} — tonight the moon routeth to ${ROMAN[routed]} of ${moonName(routed)}.`
                        audioController.playTone(150, 0.14, 'square', 0.12)
                    }
                }
                if (pad.b || pad.start) { S.dismissed = S.gate; S.gate = -1 }
                return
            }
            if (S.cd > 0) { S.cd--; return }
            let dx = 0, dy = 0
            if (pad.left) dx = -1
            else if (pad.right) dx = 1
            else if (pad.up) dy = -1
            else if (pad.down) dy = 1
            if (!dx && !dy) return
            const nx = ((S.x + dx) % MAPW + MAPW) % MAPW
            const ny = ((S.y + dy) % MAPW + MAPW) % MAPW
            const v = world.get(nx, ny)
            if (S.ship) {
                if (!isSea(v)) {
                    S.ship = false; S.x = nx; S.y = ny; S.cd = SHIP_CD
                    seedWake(S) // #4491: the company steps ashore with him and forms up on the sand
                    S.face = faceFor(dx, dy); S.anim++
                    audioController.playNoise(0.2, 0.12)
                    S.toast = 90; S.toastMsg = "Thou stepp'st ashore."
                } else {
                    // #1829 hazard: the tile the ship enters, and the sky over
                    // it. Storm water strains the planks (wear is pure rough+wx
                    // — the same truth the veil, the surf and the drag speak
                    // for); when the strain finishes her she founders, and the
                    // nearest shore takes the pilgrim back. Never fatal, never
                    // winnable-breaking: the rescue BFS always finds land.
                    const rough = seaRough(nx, ny, S.tick, S.seed, terrainAt)
                    const wxn = weatherAt(nx, ny, S.tick, S.seed, terrainAt)
                    const w = wear(S.hull, S.worn, rough, wxn)
                    if (w.hull < S.hull && S.tick - S.groan >= GROAN_GAP) { S.groan = S.tick; audioController.playSweep(96, 52, 0.22 + 0.12 * rough, 'triangle', 0.11) }
                    S.hull = w.hull; S.worn = w.worn
                    if (S.hull <= 0 && S.worn <= 0) {
                        const safe = nearestCoast(nx, ny, world) || { x: nx, y: ny }
                        S.ship = false; S.x = safe.x; S.y = safe.y; S.cd = SHIP_CD
                        S.hull = 1; S.worn = 0 // wreck, not kindling: the sea spares the pilgrim
                        S.face = faceFor(dx, dy); S.anim++
                        audioController.playNoise(0.8, 0.35)
                        audioController.playSweep(120, 30, 1.1, 'sawtooth', 0.18)
                        S.toast = 150; S.toastMsg = 'The ship founders! The tide casts thee up upon the coast.'
                    } else {
                        S.x = nx; S.y = ny; S.cd = shipCd(rough, SHIP_CD)
                    }
                }
            } else if (shrineBlock.has(nx + ',' + ny)) {
                // the chapel is stone (#1876): the pilgrim walks around the
                // sanctum, through never into it. First touch names it.
                const si = shrineBlock.get(nx + ',' + ny)
                S.cd = 26
                audioController.playSweep(96, 60, 0.14, 'square', 0.16)
                if (!S.bumped.has(si)) {
                    S.bumped.add(si)
                    S.toast = 120; S.toastMsg = `The ${shrineTitle(si)} is stone — about face.`
                }
            } else if (villageBlock.has(nx + ',' + ny)) {
                // #2494: the cottages have substance — timber bars the way with
                // its own lower knock (the chapel's stone thud stays unique),
                // and the first barred door of a town teaches the stage-2 truth.
                const gi = villageBlock.get(nx + ',' + ny)
                S.cd = 24
                audioController.playSweep(82, 50, 0.11, 'square', 0.14)
                if (!S.knocked.has(gi)) {
                    S.knocked.add(gi)
                    S.toast = 120; S.toastMsg = 'A cottage door, barred with iron — folk enter within, not here.'
                }
            } else if (wallBlock.has(nx + ',' + ny)) {
                // POLISH (#2516 ladder): the town wall is stone — its own knock
                // (a higher, shorter rap than the chapel's thud and the cottage
                // timber), and the first barred mile teaches where the gate is.
                const gi = wallBlock.get(nx + ',' + ny)
                S.cd = 22
                audioController.playSweep(116, 78, 0.10, 'square', 0.14)
                if (!S.walled.has(gi)) {
                    S.walled.add(gi)
                    const o = wallOpens.find((x) => x.gi === gi)
                    const way = o ? { s: 'south', n: 'north', e: 'east', w: 'west' }[o.dir] : 'the gate'
                    S.toast = 140; S.toastMsg = `The town wall barrest the way — its gate standeth ${way}.`
                }
            } else if (isSea(v)) {
                // #2345 purse: no gold, no passage. The captain is paid before
                // the keel touches water — a light purse is refused with the
                // chapel-stone pattern (cooldown + named refusal), the pilgrim
                // stays on dry land, the gold stays in the purse.
                const toll = payToll(S.gold)
                // #2351: the captain gets his own voice — a two-tone deny
                // (high ask, low no), not the chapel-stone thud. Same law
                // (cooldown + named refusal), his own sound, a longer pause.
                if (!toll.paid) {
                    S.cd = 26
                    audioController.playTone(300, 0.09, 'square', 0.10)
                    audioController.playTone(190, 0.16, 'square', 0.10)
                    S.toast = 150; S.toastMsg = `The captain asketh ${FARE} gold — thy purse is light.`
                } else {
                    S.gold = toll.gold
                    S.purseFlash = 30 // #2351: the HUD purse ticks down with a flash
                    // #2351: the fare flies — coins arc from the sand onto the
                    // deck as the keel goes in, so the payment reads with sound off.
                    S.coins = { ox: nx - dx, oy: ny - dy, dx, dy, t: 0 }
                    S.ship = true; S.x = nx; S.y = ny; S.cd = shipCd(seaRough(nx, ny, S.tick, S.seed, terrainAt), SHIP_CD)
                    resetWake(S.trail, nx, ny) // #4491: aboard, the company goes below — the hull is the sprite
                    // #1829 hazard: the first leg strains too — her keel is in the
                    // water the moment she's boarded. Cannot finish her (a boarded
                    // hull is at least a plank; ashore she repairs every tick), so
                    // the founder branch lives in the mid-sea move alone.
                    {
                        const wb = wear(S.hull, S.worn, seaRough(nx, ny, S.tick, S.seed, terrainAt), weatherAt(nx, ny, S.tick, S.seed, terrainAt))
                        if (wb.hull < S.hull && S.tick - S.groan >= GROAN_GAP) { S.groan = S.tick; audioController.playSweep(96, 52, 0.2, 'triangle', 0.11) }
                        S.hull = wb.hull; S.worn = wb.worn
                    }
                    S.face = faceFor(dx, dy); S.anim++
                    audioController.playSweep(140, 90, 0.5, 'sawtooth', 0.18)
                    audioController.playTone(1180, 0.05, 'square', 0.08) // #2345: the fare chinks over the creak
                    audioController.playTone(1560, 0.07, 'square', 0.07)
                    S.toast = 90; S.toastMsg = `Aye, a ship! ${FARE} gold to the captain — the sea is thine.`
                }
            } else if (isRock(v)) {
                // #4487: the mountains bar the foot — as in the original (Ultima IV,
                // Origin 1985) Britannia is crossed by passes and coasts, never over
                // the grey peaks. Its own knock: the deepest, hardest stone (lower and
                // longer than the wall's 116→78 and the chapel's 96→60 — this is the
                // mountain itself), a longer cooldown, and the first grey mile teaches
                // the way round. Ships and gates stay untouched, so the pilgrimage
                // remains winnable by the moon-chain exactly as before.
                S.cd = 30
                audioController.playNoise(0.14, 0.12)
                audioController.playSweep(58, 32, 0.20, 'triangle', 0.16)
                const rk = nx + ',' + ny
                if (!S.rockKnocks.has(rk)) {
                    const first = S.rockKnocks.size === 0
                    S.rockKnocks.add(rk)
                    if (first) { S.toast = 150; S.toastMsg = 'Cold grey stone — the mountain barrest the way. Seek a lower pass, or the sea.' }
                }
            } else {
                S.x = nx; S.y = ny; S.cd = WALK_CD
                pushWake(S.trail, nx, ny) // #4491: the wake records the step; the company retraces it
                const oi = openBy.get(nx + ',' + ny)
                if (oi !== undefined && !S.entered.has(oi)) {
                    // POLISH: crossing the threshold reads — the gap in the
                    // wall is a GATE, and the first walk through says so.
                    S.entered.add(oi)
                    S.toast = 110; S.toastMsg = 'Thou enterest the town by its gate.'
                }
                S.face = faceFor(dx, dy); S.anim++
                if ((S.tick % 2) === 0) {
                    // #2499 item 4: the foot speaks the ground it lands on —
                    // the open-road mutter outside, a hard short tick on the
                    // trodden plaza within (stepVoice, towns.js).
                    const vo = stepVoice(townScore(nx, ny, gates, terrainAt), S.tick)
                    audioController.playTone(vo.f, vo.d, vo.type, vo.g)
                }
            }
            if (!S.ship) {
                // #1829 hazard: out of the water the carpenters tighten her up —
                // one point a tick standing on dry land, capped at capacity so a
                // repaired ship is bit-exactly the pre-hazard ship. Dry land is
                // the trigger: the wreck stands on the rescue coast (open water
                // with land at hand), so hull 1 is what the founder's tide
                // leaves, and the first step onto the sand starts the mending.
                if (S.hull < HULL_MAX && !isSea(terrainAt(S.x, S.y))) S.hull = repair(S.hull)
                const gi = gates.findIndex(g => Math.abs(g.x - S.x) <= 1 && Math.abs(g.y - S.y) <= 1)
                if (gi >= 0 && !S.visited.has(gi)) { S.visited.add(gi); audioController.playSweep(600, 1100, 0.4, 'sine', 0.15) }
                if (gi < 0) S.dismissed = -1
                if (gi >= 0 && gi !== S.gate && gi !== S.dismissed) { S.gate = gi; S.sel = 0; S.hoverRow = -1 }
            }
            // crossing onto built-up ground sells the town before its walls do (#1135)
            const ts = townScore(S.x, S.y, gates, terrainAt)
            const inTown = !S.ship && ts > 0
            if (inTown && !S.wasTown) { S.toast = 100; S.toastMsg = townToast(nearestGateIndex(gates, S.x, S.y)); audioController.playTone(330, 0.14, 'triangle', 0.05) }
            S.wasTown = inTown
        }

        const drawTile = (tx, ty, sx, sy, t) => {
            const v = world.get(tx, ty)
            const vv = v < 9 ? v : 8
            if (classicOn) {
                const walled = wallBlock.has(tx + ',' + ty)
                const cs = walled && tiles.brick ? tiles.brick : tiles.classic[vv]
                ctx.drawImage(cs[variantOf(hash2, tx, ty, walled ? 9 : vv) % cs.length], sx, sy); return
            }
            // modern: shade each 16px block from the world-continuous field so
            // the land is soft, continuous terrain — no static, no tile repeat
            const ts = townScore(tx, ty, gates, terrainAt)
            const [lo, mid, hi] = ts > 0 ? builtPalette(TERR[vv], ts) : TERR[vv]
            const bs = TILE / SUB
            const sh = blockShades(tx, ty)
            // #9566 biome-edge dither: a tile whose neighbour is a different
            // terrain checks its outer 16px sub-block ring in the neighbour's
            // tones, so the border melts into a mottled band instead of
            // staircasing — the soft-continuous-terrain bar this loop exists
            // for. Draw-time only: world hashes and the sim are untouched.
            // #10678 art pass: the ring was an EVEN 8px parity checker, and at
            // cabinet scale the regular checker read as a camo STAMP smeared
            // across every biome seam — the loudest thing in the frame, and the
            // sameness test's failure (a stranger saw generic noise, not
            // Britannia). Seeded sparse mottle instead: each 8px check survives
            // on its own hash at ~40% density, in the neighbour's mid tone or a
            // mid→dark blend of it, so the band mottles like the #7370 fringe
            // and the stair-step melt keeps its job without the stamp.
            const vvAt = (x, y) => { const w = world.get(x, y); return w < 9 ? w : 8 }
            const nb = [vvAt(tx, ty - 1), vvAt(tx, ty + 1), vvAt(tx - 1, ty), vvAt(tx + 1, ty)]
            const h2 = bs / 2
            for (let by = 0; by < SUB; by++) for (let bx = 0; bx < SUB; bx++) {
                let s = sh[by * SUB + bx]
                if (ts > 0 && cobbleBlock(tx, ty, bx, by)) s = Math.max(0, s - 1)
                ctx.fillStyle = s === 2 ? hi : s === 0 ? lo : mid
                ctx.fillRect(sx + bx * bs, sy + by * bs, bs, bs)
                // ring sub-blocks on a differing edge get the mottle
                let edgeV = null
                if (by === 0 && nb[0] !== vv) edgeV = nb[0]
                else if (by === SUB - 1 && nb[1] !== vv) edgeV = nb[1]
                else if (bx === 0 && nb[2] !== vv) edgeV = nb[2]
                else if (bx === SUB - 1 && nb[3] !== vv) edgeV = nb[3]
                if (edgeV !== null) {
                    const ec = TERR[edgeV][1]
                    const ed = mixHexTo(ec, TERR[edgeV][0], 0.5)
                    for (let cy = 0; cy < 2; cy++) for (let cx = 0; cx < 2; cx++) {
                        const h = hash2(tx * SUB + bx, ty * SUB + by, 97 + cy * 2 + cx)
                        if (h > 0.4) continue
                        ctx.fillStyle = h < 0.16 ? ed : ec
                        ctx.fillRect(sx + bx * bs + cx * h2, sy + by * bs + cy * h2, h2, h2)
                    }
                }
            }
            // #6658 ground grain: grass/marsh/heath/plains/coast get their own
            // material language in the palette this tile actually fills (built
            // towns pass the mortar wash) — tufts, reeds, sprigs, dash, ripples
            if (v === 1 || v === 2 || v === 6 || v === 7 || v === 8) {
                const g = groundGrain(tx, ty, v, [lo, mid, hi])
                ctx.lineWidth = 1
                ctx.strokeStyle = g.dark
                for (const tf of g.tufts || []) {
                    for (const [dx, dy] of tf.blades) {
                        ctx.beginPath(); ctx.moveTo(sx + tf.x, sy + tf.y); ctx.lineTo(sx + tf.x + dx, sy + tf.y + dy); ctx.stroke()
                    }
                }
                for (const [x, y, h] of g.reeds || []) {
                    ctx.beginPath(); ctx.moveTo(sx + x, sy + y); ctx.lineTo(sx + x, sy + y - h); ctx.stroke()
                }
                ctx.fillStyle = g.poolC
                for (const [x, y, w, h] of g.pools || []) ctx.fillRect(sx + x, sy + y, w, h)
                ctx.fillStyle = g.dark
                for (const [x, y] of g.sprigs || []) ctx.fillRect(sx + x, sy + y, 1, 1)
                for (const [x, y, w] of g.dashes || []) ctx.fillRect(sx + x, sy + y, w, 1)
                for (const line of g.ripples || []) {
                    ctx.beginPath(); ctx.moveTo(sx + line[0][0], sy + line[0][1])
                    for (let k = 1; k < line.length; k++) ctx.lineTo(sx + line[k][0], sy + line[k][1])
                    ctx.stroke()
                }
                ctx.fillStyle = g.lite
                for (const [x, y] of g.lit || []) ctx.fillRect(sx + x, sy + y, 1, 1)
                for (const [x, y] of g.shells || []) ctx.fillRect(sx + x, sy + y, 1, 1)
            }
            // #5242 stone grain: rock and hill carry seeded cracks + chips in
            // their own palette tones and a relief wedge on the downhill half
            // of the noise slope — the slabs get a material, not flat concrete.
            // #6008: boulder masses join the grain, lit with the canopy's
            // language (rim top-left, shadow bottom-right) so rock reads as
            // clustered stone instead of grey static.
            if (v === 3 || v === 4) {
                const g = stoneGrain(tx, ty, v)
                // mineral mottle first: the slab's body, continuous across tiles
                const m = stoneMottle(tx, ty)
                for (let k = 0; k < 4; k++) {
                    if (!m[k]) continue
                    ctx.globalAlpha = Math.abs(m[k])
                    ctx.fillStyle = m[k] > 0 ? '#f4f6f2' : '#0a0c10'
                    ctx.fillRect(sx + (k % 2) * (TILE / 2), sy + Math.floor(k / 2) * (TILE / 2), TILE / 2, TILE / 2)
                }
                ctx.globalAlpha = 1
                // boulders (#12736): raised masses, not craters — ground-contact
                // shadow offset down-right first so the mass sits ON the slab,
                // body lighter than the slab, lit rim top-left, and the shadow
                // arc confined to the bottom-right quadrant (the old pair of arcs
                // wrapped the whole perimeter and hollowed every mass into a
                // dark-rimmed hole). Guarded: a flattened stub has no boulders.
                ctx.lineWidth = 1
                for (const b of g.boulders || []) {
                    ctx.fillStyle = b.shadowC
                    ctx.beginPath()
                    ctx.ellipse(sx + b.x + 1, sy + b.y + 1.5, b.r, b.r * b.ry, 0, 0, Math.PI * 2)
                    ctx.fill()
                    ctx.fillStyle = b.body
                    ctx.beginPath()
                    ctx.ellipse(sx + b.x, sy + b.y, b.r, b.r * b.ry, 0, 0, Math.PI * 2)
                    ctx.fill()
                    ctx.strokeStyle = b.litC
                    ctx.beginPath()
                    ctx.ellipse(sx + b.x, sy + b.y, b.r - 0.5, b.r * b.ry - 0.5, 0, Math.PI * 0.95, Math.PI * 1.8)
                    ctx.stroke()
                    ctx.strokeStyle = b.darkC
                    ctx.beginPath()
                    ctx.ellipse(sx + b.x, sy + b.y, b.r - 0.5, b.r * b.ry - 0.5, 0, -0.1, Math.PI * 0.55)
                    ctx.stroke()
                }
                if (g.wedge) {
                    ctx.globalAlpha = g.wedge.a
                    ctx.fillStyle = g.wedge.c
                    ctx.fillRect(sx + g.wedge.x, sy + g.wedge.y, g.wedge.w, g.wedge.h)
                    ctx.globalAlpha = 1
                }
                ctx.strokeStyle = g.crackC
                ctx.lineWidth = 1
                for (const line of g.cracks) {
                    ctx.beginPath()
                    ctx.moveTo(sx + line[0][0], sy + line[0][1])
                    for (let k = 1; k < line.length; k++) ctx.lineTo(sx + line[k][0], sy + line[k][1])
                    ctx.stroke()
                }
                g.chips.forEach(([cx, cy], i) => {
                    ctx.fillStyle = i % 2 ? g.chipC : g.speckC
                    ctx.fillRect(sx + cx, sy + cy, 1, 1)
                })
            }
            // #7370 biome-edge fringe: a tile beside a DIFFERENT land biome
            // grows the neighbour's tones along the shared edge (seeded, both
            // sides grow their own), so terrain pairs meet in a mottled band
            // instead of a full-contrast stair-step seam. Sea keeps its own
            // shore-foam language (#1135) and is excluded.
            if (vv !== 0) {
                for (let side = 0; side < 4; side++) {
                    const nx = tx + (side === 1 ? 1 : side === 3 ? -1 : 0)
                    const ny = ty + (side === 0 ? -1 : side === 2 ? 1 : 0)
                    const nv = world.get(nx, ny)
                    if (nv === 0) continue
                    const nvv = nv < 9 ? nv : 8
                    if (nvv === vv) continue
                    const nts = townScore(nx, ny, gates, terrainAt)
                    const npal = nts > 0 ? builtPalette(TERR[nvv], nts) : TERR[nvv]
                    const cols = [npal[1], mixHexTo(npal[1], npal[0], 0.5), npal[0]]
                    const marks = edgeFringe(tx, ty, side)
                    for (let c = 0; c < 3; c++) {
                        ctx.fillStyle = cols[c]
                        for (const m of marks) if (m[2] === c) ctx.fillRect(sx + m[0], sy + m[1], 2, 2)
                    }
                }
            }
            if (wallBlock.has(tx + ',' + ty)) { drawWall(sx, sy, tx, ty); return }
            if (villageBlock.has(tx + ',' + ty)) drawCottage(sx, sy, tx, ty, t)
            if (v === 5) {
                // forest canopy (#8527 art pass): the stone masses' material
                // language grown from the forest's own palette — clustered
                // canopy blobs at seeded radii, lit rim top-left, shadowed body
                // bottom-right, a ground-contact shadow under each mass and an
                // occasional trunk fleck. Seeded per tile like the rest of the
                // grain: the polka-dot stamp is gone (#6008's clustering law).
                const g = canopyGrain(tx, ty)
                ctx.lineWidth = 1
                for (const tr of g.trees) {
                    // ground contact: the mass sits ON the floor, not on paper
                    ctx.fillStyle = g.shadowC
                    ctx.beginPath()
                    ctx.ellipse(sx + tr.x + 1, sy + tr.y + tr.r * 0.75, tr.r * 0.95, tr.r * 0.45, 0, 0, Math.PI * 2)
                    ctx.fill()
                    if (tr.trunk) {
                        ctx.fillStyle = g.trunkC
                        ctx.fillRect(Math.round(sx + tr.x) - 1, Math.round(sy + tr.y) + Math.round(tr.r * 0.6), 2, 2)
                    }
                    ctx.fillStyle = tr.body
                    ctx.beginPath(); ctx.arc(sx + tr.x, sy + tr.y, tr.r, 0, 7); ctx.fill()
                    ctx.strokeStyle = tr.litC
                    ctx.beginPath(); ctx.arc(sx + tr.x, sy + tr.y, tr.r - 0.5, Math.PI * 0.95, Math.PI * 1.85); ctx.stroke()
                    ctx.strokeStyle = tr.darkC
                    ctx.beginPath(); ctx.arc(sx + tr.x, sy + tr.y, tr.r - 0.5, -0.15, Math.PI * 0.75); ctx.stroke()
                }
            }
            if (v === 0) {
                const ph = Math.floor(t / 14) % 2
                if (hash2(tx, ty, ph) > 0.82) {
                    ctx.fillStyle = 'rgba(190,225,255,0.5)'
                    ctx.fillRect(sx + 6, sy + 10 + ((tx + ty + ph) % 3) * 4, 12, 2)
                }
                // swells ride the sea west-to-east, the same wind the fronts
                // drift on; crests break into dashed chop off their lee, and
                // foam gathers only where land holds the water back (#1135).
                // #1822: the wind that drifts the fronts also lifts the sea —
                // wet skies (and the epochs right after) gain crest stroke,
                // whitecap big crests, and thicken shore foam.
                const rough = seaRough(tx, ty, t, S.seed, terrainAt)
                const c = crest(tx, ty, t)
                if (c > 0.04) {
                    const lane = crestLane(tx, ty, S.seed)
                    ctx.strokeStyle = `rgba(154,198,232,${Math.min(1, (0.12 + 0.34 * c) * crestGain(rough)).toFixed(3)})`
                    ctx.lineWidth = 2
                    ctx.beginPath()
                    if (c > 0.72) {
                        ctx.moveTo(sx + 2, sy + lane); ctx.lineTo(sx + 30, sy + lane)
                    } else {
                        const g1 = 8 + hash2(tx, ty, 11) * 6
                        const g2 = 16 + hash2(tx, ty, 12) * 6
                        ctx.moveTo(sx + 2, sy + lane); ctx.lineTo(sx + g1, sy + lane)
                        ctx.moveTo(sx + g2, sy + lane + 1); ctx.lineTo(sx + 30, sy + lane + 1)
                    }
                    ctx.stroke()
                    // whitecap: a big crest under a wet sky breaks a short
                    // white dash over its lane, more tiles capping as rough rises
                    if (c > 0.72 && rough > 0.45 && hash2(tx, ty, S.seed ^ 0xc07) < 0.35 + 0.55 * rough) {
                        const wl = lane - 2 + hash2(tx, ty, S.seed ^ 0xc09) * 4
                        ctx.strokeStyle = `rgba(242,249,255,${(0.3 + 0.4 * rough).toFixed(3)})`
                        ctx.beginPath()
                        ctx.moveTo(sx + 3, sy + wl); ctx.lineTo(sx + 12 + 16 * hash2(tx, ty, S.seed ^ 0xc0b), sy + wl)
                        ctx.stroke()
                    }
                }
                const sides = landSides(tx, ty, world)
                if (sides.length) {
                    const st = Math.min(1.2, foam(tx, ty, true, t, S.seed) * foamGain(rough))
                    for (const sd of sides) {
                        for (const p of foamPatches(tx, ty, sd, t, S.seed, st)) {
                            ctx.fillStyle = `rgba(235,242,250,${p.a.toFixed(3)})`
                            ctx.beginPath(); ctx.arc(sx + p.x, sy + p.y, p.sz, 0, 7); ctx.fill()
                        }
                    }
                }
                // rain hits the sea (#1135): seeded dimple rings open and die on
                // wet tiles, exactly where the sky rains — a clear sea stays glass
                const wxh = weatherAt(tx, ty, t, S.seed, terrainAt)
                const si = splatIntensity(wxh)
                if (si > 0) {
                    const flecks = wxh === WX.SNOW
                    for (const d of dimples(tx, ty, si, t, S.seed)) {
                        if (flecks) {
                            ctx.fillStyle = `rgba(238,244,252,${d.a.toFixed(3)})`
                            ctx.beginPath(); ctx.arc(sx + d.x, sy + d.y, 1.1, 0, 7); ctx.fill()
                        } else {
                            ctx.strokeStyle = `rgba(208,230,250,${d.a.toFixed(3)})`
                            ctx.lineWidth = 1
                            ctx.beginPath(); ctx.arc(sx + d.x, sy + d.y, d.r, 0, 7); ctx.stroke()
                        }
                    }
                }
            }
        }

        let classicOn = false

        // cottages + hearth smoke (#1352, solid since #2494): the village
        // plot (village.js) decides which plaza tiles stand a cottage — the
        // seeded hash still places them, and draw + block read the SAME map.
        const drawCottage = (sx, sy, tx, ty, t) => {
            const cx = sx + 16
            ctx.fillStyle = '#7f7668'; ctx.fillRect(cx - 7, sy + 12, 14, 10)
            ctx.fillStyle = '#42352a'
            ctx.beginPath(); ctx.moveTo(cx - 9, sy + 12); ctx.lineTo(cx, sy + 3); ctx.lineTo(cx + 9, sy + 12); ctx.closePath(); ctx.fill()
            // #2499 item 5: two-tone shingles and a ridge — seeded variant
            // (roofShade), courses stepped up the pitch, the eastern half sunk
            // the way the chapel's slate keeps the sun on its western face.
            const rs = roofShade(tx, ty)
            ctx.fillStyle = rs ? '#342818' : '#2e2318'
            ctx.beginPath(); ctx.moveTo(cx, sy + 3); ctx.lineTo(cx + 9, sy + 12); ctx.lineTo(cx, sy + 12); ctx.closePath(); ctx.fill()
            ctx.fillStyle = rs ? '#6d5439' : '#5d472f'
            for (let r = 0; r < 3; r++) { const yy = sy + 6 + r * 3, hw = yy - (sy + 3) - 1; ctx.fillRect(cx - hw, yy, hw * 2, 1) }
            ctx.fillRect(cx - 1, sy + 3, 1, 2) // ridge cap at the peak
            // #2499 item 1: the door faces the plaza — a framed oak leaf with a
            // lit knob and a sill stone, riding the side of the cottage that
            // looks toward its moongate (doorBy, village.doorFace). Tucked to the
            // eave when the gate lies north, so the front still reads at a glance;
            // the window takes the far side so front and flank never compete.
            const face = doorBy.get(tx + ',' + ty) || 's'
            const ddx = face === 'e' ? 3 : face === 'w' ? -5 : -2
            const dtop = face === 'n' ? 13 : 15
            ctx.fillStyle = '#3a2712'; ctx.fillRect(cx + ddx - 1, sy + dtop - 1, 6, 8)
            ctx.fillStyle = '#8a5a2b'; ctx.fillRect(cx + ddx, sy + dtop, 4, 6)
            ctx.fillStyle = '#ffd98a'; ctx.fillRect(face === 'e' ? cx + ddx : cx + ddx + 3, sy + dtop + 2, 1, 1)
            ctx.fillStyle = '#9a948a'; ctx.fillRect(cx + ddx - 1, sy + dtop + 7, 6, 1)
            // #2499 item 2: the lamp law — most cottages burn a lamp after
            // nightfall (a warm halo so the town reads inhabited from the
            // moor); the shuttered few keep the traveller's dark. By day the
            // lit window wears its old #ffd98a ink.
            const winX = face === 'e' ? cx - 6 : cx + 3
            const nl = night()
            if (lampLit(tx, ty)) {
                if (nl > 0.05) {
                    const lg = ctx.createRadialGradient(winX + 1.5, sy + 15.5, 1, winX + 1.5, sy + 15.5, 8)
                    lg.addColorStop(0, `rgba(255,190,90,${(0.4 * nl).toFixed(3)})`)
                    lg.addColorStop(1, 'rgba(255,190,90,0)')
                    ctx.fillStyle = lg; ctx.fillRect(winX - 7, sy + 8, 18, 16)
                    ctx.fillStyle = '#ffe9b0'
                } else ctx.fillStyle = '#ffd98a'
            } else ctx.fillStyle = '#2c2620'
            ctx.fillRect(winX, sy + 14, 3, 3)
            const ph = (t / 3 + hash2(tx, ty, 5) * 40) % 20
            ctx.fillStyle = `rgba(214,214,220,${(0.34 * (1 - ph / 20)).toFixed(3)})`
            ctx.beginPath(); ctx.arc(cx + 4 + Math.sin(ph / 3 + tx) * 2, sy + 2 - ph, 2 + ph * 0.14, 0, 7); ctx.fill()
        }

        // the town wall (POLISH #2516 ladder): a full-tile stone course — cold
        // grey blocks in staggered rows with lit capstones on top and a seam
        // shadow at the foot; seeded per tile so no two stretches match, and
        // clearly masonry beside the chapel's warmer ashlar and the cottage timber.
        const drawWall = (sx, sy, tx, ty) => {
            ctx.fillStyle = '#8f8a7e'; ctx.fillRect(sx, sy + 4, TILE, 26)
            ctx.fillStyle = '#6f6a5f'
            for (let r = 0; r < 3; r++) ctx.fillRect(sx, sy + 12 + r * 6, TILE, 1)
            const off = hash2(tx, ty, 3) > 0.5 ? 8 : 0
            for (let r = 0; r < 3; r++) {
                ctx.fillRect(sx + ((off + (r % 2) * 8) % 16), sy + 6 + r * 6, 1, 6)
                ctx.fillRect(sx + ((off + 8 + (r % 2) * 8) % 24), sy + 6 + r * 6, 1, 6)
            }
            ctx.fillStyle = '#b3ada0'; ctx.fillRect(sx, sy + 4, TILE, 2)
            ctx.fillStyle = '#585348'; ctx.fillRect(sx, sy + 29, TILE, 1)
            if (hash2(tx, ty, 9) > 0.72) { ctx.fillStyle = 'rgba(70,96,52,0.5)'; ctx.fillRect(sx + 3 + Math.floor(hash2(tx, ty, 4) * 22), sy + 18 + Math.floor(hash2(tx, ty, 6) * 8), 3, 2) }
        }

        // the chapel (#1876): a virtue-shrine over the sanctum tile — ashlar
        // walls with staggered mortar joints, a steep slate roof, a bell-cote
        // carrying its moonstone (the gate glow's own ink, brighter at night),
        // and an arched door that faces its gate head-on.
        const drawChapel = (sx, sy, spot, i, t, n) => {
            // consecrated flags: a pale ring inlaid in the plaza ground
            ctx.fillStyle = 'rgba(214,206,186,0.4)'
            ctx.fillRect(sx + 1, sy + 1, 30, 30)
            ctx.strokeStyle = 'rgba(120,112,98,0.5)'
            ctx.lineWidth = 1
            ctx.strokeRect(sx + 1.5, sy + 1.5, 29, 29)
            // steps toward the gate
            const stx = sx + 16 - spot.dx * 15, sty = sy + 16 - spot.dy * 15
            ctx.fillStyle = '#c9c2ae'
            ctx.fillRect(stx - (spot.dy === 0 ? 3 : 4), sty - (spot.dx === 0 ? 3 : 4), spot.dy === 0 ? 6 : 8, spot.dy === 0 ? 8 : 6)
            // walls + staggered joints
            ctx.fillStyle = '#a5a094'; ctx.fillRect(sx + 5, sy + 12, 22, 16)
            ctx.fillStyle = '#837e71'
            for (let r = 0; r < 3; r++) ctx.fillRect(sx + 5, sy + 16 + r * 4, 22, 1)
            ctx.fillRect(sx + 10, sy + 12, 1, 4); ctx.fillRect(sx + 20, sy + 12, 1, 4)
            ctx.fillRect(sx + 15, sy + 16, 1, 4); ctx.fillRect(sx + 8, sy + 20, 1, 4); ctx.fillRect(sx + 22, sy + 20, 1, 4)
            ctx.fillRect(sx + 12, sy + 24, 1, 4); ctx.fillRect(sx + 19, sy + 24, 1, 4)
            // steep slate roof, sunlit on its western face
            ctx.fillStyle = '#4e4859'
            ctx.beginPath(); ctx.moveTo(sx + 2, sy + 12); ctx.lineTo(sx + 16, sy + 1); ctx.lineTo(sx + 30, sy + 12); ctx.closePath(); ctx.fill()
            ctx.fillStyle = '#39344a'
            ctx.beginPath(); ctx.moveTo(sx + 16, sy + 1); ctx.lineTo(sx + 30, sy + 12); ctx.lineTo(sx + 23, sy + 12); ctx.lineTo(sx + 16, sy + 4); ctx.closePath(); ctx.fill()
            // bell-cote posts at the peak
            ctx.fillStyle = '#8f89a0'
            ctx.fillRect(sx + 12, sy + 2, 2, 5); ctx.fillRect(sx + 18, sy + 2, 2, 5)
            ctx.fillRect(sx + 11, sy + 1, 10, 2)
            // the moonstone: same ink as the gate swirl, pulsing; the night
            // halo gives pilgrims a landmark from across the moor
            const mp = 0.5 + 0.5 * Math.sin(t / 11 + i * 1.7)
            if (n > 0.02) {
                const hg = ctx.createRadialGradient(sx + 16, sy + 4, 1, sx + 16, sy + 4, 9 + 7 * mp)
                hg.addColorStop(0, `rgba(140,230,255,${(0.34 * n).toFixed(3)})`)
                hg.addColorStop(1, 'rgba(140,230,255,0)')
                ctx.fillStyle = hg
                ctx.fillRect(sx + 4, sy - 8, 24, 24)
            }
            ctx.fillStyle = `rgba(150,235,255,${(0.4 + 0.35 * mp + 0.25 * n).toFixed(3)})`
            ctx.beginPath(); ctx.arc(sx + 16, sy + 4, 1.8 + 0.5 * mp, 0, 7); ctx.fill()
            // the door faces its gate (-dx,-dy): an arched oak leaf in the wall
            ctx.fillStyle = '#33281d'
            if (spot.dy === -1) { ctx.fillRect(sx + 13, sy + 19, 6, 9); ctx.beginPath(); ctx.arc(sx + 16, sy + 19, 3, Math.PI, 0); ctx.fill() }
            else if (spot.dy === 1) { ctx.fillRect(sx + 13, sy + 12, 6, 6); ctx.beginPath(); ctx.arc(sx + 16, sy + 12, 3, 0, Math.PI, true); ctx.fill() }
            else if (spot.dx === 1) { ctx.fillRect(sx + 5, sy + 18, 5, 10); ctx.beginPath(); ctx.arc(sx + 10, sy + 18, 2.5, Math.PI / 2, -Math.PI / 2); ctx.fill() }
            else { ctx.fillRect(sx + 22, sy + 18, 5, 10); ctx.beginPath(); ctx.arc(sx + 22, sy + 18, 2.5, -Math.PI / 2, Math.PI / 2); ctx.fill() }
            ctx.fillStyle = '#ffd98a'
            ctx.fillRect(sx + 16 - spot.dx * 8 - 1, sy + 18 - spot.dy * 4, 2, 2) // lantern beside the door
        }

        const draw = () => {
            const t = S.tick
            const n = night()
            const camX = S.camX - VIEW_W / 2, camY = S.camY - VIEW_H / 2
            const x0 = Math.floor(camX / TILE), y0 = Math.floor(camY / TILE)
            const ox = -(((camX % TILE) + TILE) % TILE), oy = -(((camY % TILE) + TILE) % TILE)
            const cols = VIEW_W / TILE + 2, rows = VIEW_H / TILE + 2
            for (let ry = 0; ry < rows; ry++) {
                for (let rx = 0; rx < cols; rx++) {
                    drawTile(x0 + rx, y0 + ry, ox + rx * TILE, oy + ry * TILE, t)
                }
            }
            // gates: glowing swirls
            for (let i = 0; i < gates.length; i++) {
                const g = gates[i]
                const sx = g.x * TILE - camX, sy = g.y * TILE - camY
                if (sx < -40 || sy < -40 || sx > VIEW_W + 40 || sy > VIEW_H + 40) continue
                const pulse = 0.55 + 0.25 * Math.sin(t / 9 + i)
                // day legibility (#1352): the old glow was pulse*(0.5+0.5*n) — a
                // faint ~16px swirl on tan grass at noon. A dark teal anchor ring
                // keeps the gate on the map by day; the bright core burns steadily
                // and glows harder the deeper the night.
                ctx.fillStyle = 'rgba(16,70,88,0.55)'
                ctx.beginPath(); ctx.arc(sx + 16, sy + 16, 15 + 2 * Math.sin(t / 7 + i), 0, 7); ctx.fill()
                ctx.fillStyle = `rgba(120,230,255,${Math.min(0.94, pulse * (0.55 + 0.45 * n) + 0.28).toFixed(3)})`
                ctx.beginPath(); ctx.arc(sx + 16, sy + 16, 11 + 2 * Math.sin(t / 7 + i), 0, 7); ctx.fill()
                ctx.strokeStyle = `rgba(240,255,255,${0.6 + 0.35 * n})`
                ctx.lineWidth = 2
                ctx.beginPath(); ctx.arc(sx + 16, sy + 16, 7, t / 12, t / 12 + 4.6); ctx.stroke()
            }
            // shrines (#1876): a chapel stands on its consecrated plot beside
            // every gate; classic mode stays the clean CON tile sheet
            if (!classicOn) {
                for (let i = 0; i < shrines.length; i++) {
                    const s = shrines[i]
                    if (!s) continue
                    const sx = s.x * TILE - camX, sy = s.y * TILE - camY
                    if (sx < -40 || sy < -40 || sx > VIEW_W + 40 || sy > VIEW_H + 40) continue
                    drawChapel(sx, sy, s, i, t, n)
                }
            }
            // ambient life: birds wheel over the moors, fish break at sea (#1135)
            if (!classicOn) drawAmbient(t, camX, camY)
            // hero / ship
            const px = S.x * TILE - camX + 16, py = S.y * TILE - camY + 16
            const bob = Math.sin(t / 6) * 2
            if (S.ship) {
                ctx.save()
                ctx.translate(px, py + bob * 0.6)
                ctx.rotate(bob * 0.02)
                // #1829 hazard: a strained hull wears her look — dark, waterlogged
                // planks under half, and the sail comes tattered as the storm
                // takes her. The player reads the danger before the HUD does.
                const hurt = S.hull * 2 <= HULL_MAX
                ctx.fillStyle = hurt ? '#3f2a18' : '#5a3b1e'
                ctx.beginPath(); ctx.moveTo(-14, 6); ctx.lineTo(14, 6); ctx.lineTo(9, 13); ctx.lineTo(-9, 13); ctx.closePath(); ctx.fill()
                if (hurt) { ctx.fillStyle = '#241708'; ctx.fillRect(-8, 8, 3, 3); ctx.fillRect(2, 7, 3, 3) }
                ctx.strokeStyle = '#d9c9a0'; ctx.lineWidth = 2
                ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -12); ctx.stroke()
                // #2351: the canvas obeys the wind the HUD already names —
                // set in a fresh breeze or gale, reefed in a steady air,
                // and come down to a bundled yard when the sea lies becalmed.
                const sail = sailState(S.wind)
                if (sail > 0) {
                    const spread = sail === 2 ? 12 : 6
                    ctx.fillStyle = S.hull < HULL_MAX ? '#d8cfb4' : '#e8e0c8'
                    ctx.beginPath(); ctx.moveTo(1, -12); ctx.lineTo(1 + spread, -2); ctx.lineTo(1, -2); ctx.closePath(); ctx.fill()
                    if (hurt) {
                        ctx.fillStyle = 'rgba(10,12,26,0.55)'
                        ctx.beginPath(); ctx.moveTo(1 + spread - 5, -5); ctx.lineTo(1 + spread, -2); ctx.lineTo(1 + spread - 5, -2); ctx.closePath(); ctx.fill()
                    }
                } else {
                    ctx.fillStyle = '#c9bd9c'
                    ctx.fillRect(-5, -9, 10, 3) // the furled canvas, lashed to the yard
                    ctx.fillStyle = '#8f8367'
                    ctx.fillRect(-5, -8, 10, 1) // its shadow line
                }
                ctx.restore()
            } else {
                // #4491: the fellowship walks with the Avatar — drawn back-to-front
                // so the file reads with depth: mates above him first, then the
                // pilgrim, then any companion bunched at his feet. Relative-to-him
                // placement (wrap-aware), so a seam never flings a mate off-map.
                const WD = d => ((d + MAPW / 2) % MAPW + MAPW) % MAPW - MAPW / 2
                const mates = S.warp ? [] : Array.from({ length: PARTY }, (_, w) => {
                    const m = memberState(S.trail, S.x, S.y, S.cd > 0, S.anim, w)
                    return { w, mx: px + WD(m.x - S.x) * TILE, my: py + WD(m.y - S.y) * TILE, m }
                })
                // #4732 art pass: the fellowship sits IN the frame now. A soft
                // two-part contact shadow (core + softener) grounds each walker,
                // and the hero wears a cream foot-ring — the same warm ink the
                // title and gold HUD already use — so "where am I" answers in a
                // glance even in dark vegetation at noon. Classic CON-sheet mode
                // stays untouched, same law as the chapel shrines above.
                const footShadow = (rx = 7, ry = 2.6) => {
                    ctx.fillStyle = 'rgba(10,12,20,0.16)'
                    ctx.beginPath(); ctx.ellipse(0, 12, rx + 2, ry + 1.1, 0, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = 'rgba(10,12,20,0.26)'
                    ctx.beginPath(); ctx.ellipse(0, 12, rx, ry, 0, 0, Math.PI * 2); ctx.fill()
                }
                const drawMate = (q) => {
                    ctx.save()
                    ctx.translate(q.mx, q.my)
                    if (!classicOn) footShadow()
                    drawCompanion(ctx, q.m.face, q.m.frame, q.m.frame ? Math.sin(t / 5 + q.w) * 1.2 : 0, q.w)
                    ctx.restore()
                }
                for (const q of mates) if (q.my < py) drawMate(q)
                ctx.save()
                ctx.translate(px, py)
                if (!classicOn) {
                    footShadow()
                    ctx.strokeStyle = 'rgba(232,224,200,0.40)'
                    ctx.lineWidth = 1.5
                    ctx.beginPath(); ctx.ellipse(0, 12, 9.5, 3.4, 0, 0, Math.PI * 2); ctx.stroke()
                }
                drawAvatar(ctx, S.face, walkFrame(S.anim, S.cd > 0), S.cd > 0 ? Math.sin(t / 5) * 1.2 : 0)
                ctx.restore()
                for (const q of mates) if (q.my >= py) drawMate(q)
            }
            // #2351: the toll's stage, seen before the step. Aboat waits off
            // the first sea tile in the pilgrim's face — at the waterline when
            // the purse can pay, an honest tile further out when it cannot.
            // The captain is a person with a price, not a doorway with a rule.
            if (!S.ship && !classicOn) {
                const FD = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }
                const fd = FD[S.face] || [0, -1]
                let seaD = -1
                for (let d = 1; d <= 3; d++) {
                    const txw = ((S.x + fd[0] * d) % MAPW + MAPW) % MAPW
                    const tyw = ((S.y + fd[1] * d) % MAPW + MAPW) % MAPW
                    if (isSea(terrainAt(txw, tyw))) { seaD = d; break }
                }
                if (seaD > 0) {
                    const reach = moorReach(S.gold)
                    let bd = seaD + reach - 1
                    const bxw = ((S.x + fd[0] * bd) % MAPW + MAPW) % MAPW
                    const byw = ((S.y + fd[1] * bd) % MAPW + MAPW) % MAPW
                    if (!isSea(terrainAt(bxw, byw))) bd = seaD
                    const bsx = ((S.x + fd[0] * bd) % MAPW + MAPW) % MAPW * TILE - camX + 16
                    const bsy = ((S.y + fd[1] * bd) % MAPW + MAPW) % MAPW * TILE - camY + 16 + Math.sin(t / 7 + bd) * 1.5
                    const afloat = fd[0] !== 0
                    ctx.save()
                    ctx.translate(bsx, bsy)
                    if (afloat) ctx.rotate(0.06 * Math.sin(t / 7))
                    else ctx.rotate(0.1 * Math.sin(t / 6))
                    ctx.fillStyle = '#4a2f16' // moored hull: blunt, deck low in the water
                    ctx.beginPath(); ctx.moveTo(-11, 2); ctx.lineTo(11, 2); ctx.lineTo(7, 8); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill()
                    ctx.fillStyle = '#6d4726'
                    ctx.fillRect(-9, 2, 18, 2) // plank of gunwale light
                    ctx.strokeStyle = '#c9bd9c'; ctx.lineWidth = 1.5
                    ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -8); ctx.stroke() // stub mast
                    ctx.fillStyle = '#d8cfb4'
                    ctx.beginPath(); ctx.moveTo(1, -8); ctx.lineTo(7, -3); ctx.lineTo(1, -3); ctx.closePath(); ctx.fill() // small setsail
                    if (reach === 1) { // paid: she's made fast to the sand
                        ctx.strokeStyle = 'rgba(201,189,156,0.7)'
                        ctx.beginPath(); ctx.moveTo(-fd[0] * 11, 3 - fd[1] * 6); ctx.lineTo(-fd[0] * 19, 5 - fd[1] * 10); ctx.stroke()
                    } else { // light purse: she rides out of the step, honest
                        ctx.strokeStyle = 'rgba(159,180,216,0.4)'; ctx.lineWidth = 1
                        ctx.beginPath(); ctx.arc(0, 9, 12, 3.4, 6.0); ctx.stroke()
                    }
                    ctx.restore()
                }
            }
            // #2351: the fare in flight — three gold coins arc from the sand
            // onto the deck as the keel goes in. Cosmetic, deterministic, unhashed.
            if (S.coins) {
                const k0 = Math.min(1, S.coins.t / COIN_ARC)
                const osx = (((S.coins.ox % MAPW) + MAPW) % MAPW) * TILE - camX + 16
                const osy = (((S.coins.oy % MAPW) + MAPW) % MAPW) * TILE - camY + 16
                for (let i = 0; i < 3; i++) {
                    const k = Math.max(0, Math.min(1, k0 * 1.25 - i * 0.08))
                    if (k <= 0) continue
                    const cxp = osx + S.coins.dx * TILE * k + (i - 1) * 3
                    const cyp = osy + S.coins.dy * TILE * k - Math.sin(Math.PI * k) * 11 - (i - 1) * 1.5 * Math.cos(S.coins.dx !== 0 ? 0 : 1)
                    ctx.fillStyle = '#ffd760'
                    ctx.beginPath(); ctx.arc(cxp, cyp, 2.4, 0, 7); ctx.fill()
                    ctx.strokeStyle = '#8a6a20'; ctx.lineWidth = 1
                    ctx.beginPath(); ctx.arc(cxp, cyp, 2.4, 0, 7); ctx.stroke()
                }
            }
            // darkness + torchlight
            if (n > 0.02) {
                lx.clearRect(0, 0, VIEW_W, VIEW_H)
                lx.fillStyle = `rgba(6,10,30,${0.58 * n})`
                lx.fillRect(0, 0, VIEW_W, VIEW_H)
                lx.globalCompositeOperation = 'destination-out'
                const fl = 220 + Math.sin(t / 4) * 8 + Math.sin(t / 2.3) * 5
                const gr = lx.createRadialGradient(px, py, 10, px, py, fl)
                gr.addColorStop(0, 'rgba(0,0,0,1)')
                gr.addColorStop(1, 'rgba(0,0,0,0)')
                lx.fillStyle = gr
                lx.fillRect(px - fl, py - fl, fl * 2, fl * 2)
                lx.globalCompositeOperation = 'source-over'
                ctx.drawImage(light, 0, 0)
                const wg = ctx.createRadialGradient(px, py, 0, px, py, fl * 0.8)
                wg.addColorStop(0, `rgba(255,190,90,${0.16 * n})`)
                wg.addColorStop(1, 'rgba(255,190,90,0)')
                ctx.fillStyle = wg
                ctx.fillRect(px - fl, py - fl, fl * 2, fl * 2)
            }
            if (classicOn) {
                ctx.fillStyle = 'rgba(255,255,255,0.14)'
                ctx.fillRect(0, 0, VIEW_W, VIEW_H)
            }
            const wet = S.wx === WX.RAIN ? 0.1 : S.wx === WX.SNOW ? 0.12 : S.wx === WX.STORM ? 0.22 : 0
            if (wet > 0) {
                ctx.fillStyle = `rgba(28,40,62,${wet})`
                ctx.fillRect(0, 0, VIEW_W, VIEW_H)
                drawPrecip(t)
            }
            if (S.fl > 0) {
                ctx.fillStyle = `rgba(226,238,255,${0.55 * S.fl})`
                ctx.fillRect(0, 0, VIEW_W, VIEW_H)
            }
            if (S.warp) {
                const age = S.tick - S.warp.t0
                const wf = warpFlash(age)
                if (wf > 0) { ctx.fillStyle = `rgba(226,246,255,${(0.92 * wf).toFixed(3)})`; ctx.fillRect(0, 0, VIEW_W, VIEW_H) }
                const ring = warpRing(age)
                if (ring) {
                    ctx.save()
                    ctx.translate(px, py)
                    for (let k = 0; k < 3; k++) {
                        ctx.strokeStyle = `rgba(150,235,255,${(ring.a * (1 - k * 0.22)).toFixed(3)})`
                        ctx.lineWidth = 3 - k * 0.7
                        ctx.beginPath()
                        ctx.arc(0, 0, ring.r * (0.55 + 0.24 * k), S.tick / 8 + k * 2.1, S.tick / 8 + k * 2.1 + 4.4)
                        ctx.stroke()
                    }
                    for (const m of warpMotes(age, S.warp.dest, S.seed)) {
                        ctx.fillStyle = `rgba(198,246,255,${m.a.toFixed(3)})`
                        ctx.beginPath(); ctx.arc(m.x, m.y, m.sz, 0, 7); ctx.fill()
                    }
                    ctx.restore()
                }
            }
            // the pilgrimage compass: visible guidance to the next gate, drawn
            // above the night wash so it never dims away (#1352)
            if (!S.warp && S.gate < 0 && !S.done) {
                const gd = nearestUnvisited()
                if (gd) {
                    const gx = gates[gd.i].x * TILE - camX + 16, gy = gates[gd.i].y * TILE - camY + 16
                    if (gx < 0 || gx > VIEW_W || gy < 0 || gy > VIEW_H) {
                        const ang = Math.atan2(gd.dy, gd.dx)
                        const ax = Math.max(30, Math.min(VIEW_W - 30, px + Math.cos(ang) * 62))
                        const ay = Math.max(92, Math.min(VIEW_H - 64, py + Math.sin(ang) * 62))
                        ctx.save()
                        ctx.translate(ax, ay); ctx.rotate(ang)
                        ctx.fillStyle = 'rgba(127,232,255,0.92)'
                        ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -8); ctx.lineTo(-3, 0); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill()
                        ctx.restore()
                        ctx.font = 'bold 13px monospace'
                        ctx.textAlign = 'center'
                        // #5575: the label rides over towns, sand and the party
                        // itself — raw cyan ink vanishes on tan. A dark pill
                        // plate under the measured text keeps it legible on any
                        // terrain, the same way the goal toast plates itself.
                        const lbl = `to ${moonName(gd.i)} · ${gd.d} paces`
                        const lw = ctx.measureText(lbl).width
                        ctx.fillStyle = 'rgba(8,10,22,0.78)'
                        ctx.beginPath()
                        ctx.roundRect(ax - lw / 2 - 7, ay + 13, lw + 14, 17, 5)
                        ctx.fill()
                        ctx.fillStyle = '#7fe8ff'
                        ctx.fillText(lbl, ax, ay + 24)
                        ctx.textAlign = 'left'
                    }
                }
            }
            drawHud(n)
        }

        const drawPrecip = (t) => {
            const storm = S.wx === WX.STORM
            if (S.wx === WX.SNOW) {
                ctx.fillStyle = 'rgba(240,246,255,0.85)'
                const n = storm ? 120 : 90
                for (let i = 0; i < n; i++) {
                    const fx = (((hash2(i, 3, 1) * VIEW_W + Math.sin(t / 22 + i) * 18 - S.camX * 0.2) % VIEW_W) + VIEW_W) % VIEW_W
                    const fy = (hash2(i, 7, 2) * VIEW_H + t * (0.8 + hash2(i, 11, 3) * 0.7)) % VIEW_H
                    ctx.beginPath(); ctx.arc(fx, fy, 1.6 + (i % 3) * 0.5, 0, 7); ctx.fill()
                }
                return
            }
            const n = storm ? 130 : 110
            ctx.strokeStyle = `rgba(170,200,235,${storm ? 0.4 : 0.3})`
            ctx.lineWidth = storm ? 1.6 : 1.2
            const slant = storm ? 7 : 3
            ctx.beginPath()
            for (let i = 0; i < n; i++) {
                const rx = (((hash2(i, 5, 1) * VIEW_W - S.camX * 0.3) % VIEW_W) + VIEW_W) % VIEW_W
                const ry = (hash2(i, 9, 2) * VIEW_H + t * (storm ? 16 : 12)) % VIEW_H
                ctx.moveTo(rx, ry); ctx.lineTo(rx - slant, ry + 14)
            }
            ctx.stroke()
        }

        const drawAmbient = (t, camX, camY) => {
            const seed = S ? S.seed : 0
            const c0 = Math.floor(camX / (AMB_CELL * TILE)) - 1
            const r0 = Math.floor(camY / (AMB_CELL * TILE)) - 1
            const c1 = Math.floor((camX + VIEW_W) / (AMB_CELL * TILE)) + 1
            const r1 = Math.floor((camY + VIEW_H) / (AMB_CELL * TILE)) + 1
            for (let cy = r0; cy <= r1; cy++) {
                for (let cx = c0; cx <= c1; cx++) {
                    const wx = cx * AMB_CELL + AMB_CELL / 2, wy = cy * AMB_CELL + AMB_CELL / 2
                    const kind = ambAt(wx, wy, t, seed)
                    if (!kind) continue
                    const bx = cx * AMB_CELL * TILE + AMB_CELL * TILE / 2 - camX
                    const by = cy * AMB_CELL * TILE + AMB_CELL * TILE / 2 - camY
                    const f = flockOf(wx, wy, t, seed)
                    if (kind === AMB.BIRD) {
                        const p = progressOf(t)
                        const off = flightOf(wx, wy, t, seed) * 220
                        const seen = Math.sin(Math.PI * p)
                        const mid = (f.n - 1) / 2
                        for (let i = 0; i < f.n; i++) {
                            const vx = bx + off + (i - mid) * 13 * f.dir
                            const vy = by - 46 - f.lift - Math.abs(i - mid) * 5 + Math.sin(t / 23 + cx + i) * 4
                            const flap = Math.sin(t / 3.2 + i * 1.7) * 2.6
                            ctx.strokeStyle = `rgba(14,16,26,${0.45 + 0.4 * seen})`
                            ctx.lineWidth = 2
                            ctx.beginPath()
                            ctx.moveTo(vx - 5, vy - flap)
                            ctx.quadraticCurveTo(vx, vy + flap * 0.8, vx + 5, vy - flap)
                            ctx.stroke()
                        }
                    } else if (kind === AMB.FISH) {
                        for (let i = 0; i < 2; i++) {
                            const jp = progressOf(t) * 1.6 - i * 0.35
                            if (jp <= 0 || jp >= 1) continue
                            const arc = Math.sin(Math.PI * jp)
                            const fx = bx + (i - 0.5) * 34 + f.dir * arc * 26
                            ctx.save()
                            ctx.translate(fx, by + 4 - arc * 16)
                            ctx.rotate(f.dir * (0.9 - arc * 1.6))
                            ctx.fillStyle = 'rgba(190,214,235,0.85)'
                            ctx.beginPath(); ctx.ellipse(0, 0, 6, 2.4, 0, 0, 7); ctx.fill()
                            ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-10, -3); ctx.lineTo(-10, 3); ctx.closePath(); ctx.fill()
                            ctx.restore()
                            ctx.strokeStyle = `rgba(210,235,255,${0.5 * arc})`
                            ctx.lineWidth = 1.5
                            ctx.beginPath(); ctx.ellipse(fx, by + 6, 8 + arc * 10, 2.6 + arc * 2, 0, 0, 7); ctx.stroke()
                        }
                    }
                }
            }
        }

        // #1221: the shell chrome (ARCADE/FEEDBACK left, PAUSE+mute right) sits
        // in the viewport's top corners. Inset the HUD only while the chrome
        // actually overlaps the DRAWN content — #1352: comparing against the
        // canvas element's top ignored the object-contain letterbox (fit.oy),
        // so on a 4:3 desktop window the chrome hovered over black bars, the
        // inset still fired, and the HUD sank ~70px into the map. Content is
        // at rect.top + fit.oy; measure against that (landscape phones have
        // oy = 0, so the #1221 behaviour there is untouched).
        const hudInsets = () => {
            const rect = canvas.getBoundingClientRect()
            const fit = containMap(VIEW_W, VIEW_H, rect.width, rect.height)
            const contentTop = rect.top + fit.oy
            const contentLeft = rect.left + fit.ox
            const contentRight = rect.right - fit.ox
            const at = (s) => document.querySelector(s)?.getBoundingClientRect()
            const left = [at('[data-nav="arcade"]'), at('[data-feedback="open"]')].filter(Boolean)
            const pause = at('[data-nav="pause"]')
            const all = [...left, ...(pause ? [pause] : [])]
            if (!all.length || contentTop >= Math.max(...all.map((b) => b.bottom))) return { top: 0, left: 0, right: 0 }
            return {
                top: (Math.max(...all.map((b) => b.bottom)) - contentTop) / fit.s + 6,
                left: left.length ? (Math.max(...left.map((b) => b.right)) - contentLeft) / fit.s + 10 : 0,
                right: pause ? (contentRight - pause.left) / fit.s + 10 : 0,
            }
        }

        const drawHud = (n) => {
            const ins = hudInsets()
            // #13424 (gap Britannia#0): the bar and the toast read the SAME
            // live-fit factor as the menu (#13388) — uiK, recomputed each
            // frame. Desktop and landscape (K=1) keep their literal stations
            // and stay byte-identical; phone-portrait flows the bar at
            // measured widths and wraps the toast, so the purse being charged
            // and the road the moon just named read at >= 9 CSS px on a
            // 390x844 glass instead of ~4.6-5.5.
            const K = uiK
            const tx = Math.max(16, ins.left)
            const rx = Math.max(16, ins.right)
            const rowFont = K > 1 ? `${17 * K}px monospace` : '15px monospace'
            const titleFont = `bold ${20 * K}px monospace`
            const hrs = Math.floor(((tod() + 0.5) % 1) * 24)
            const clock = `${String(hrs).padStart(2, '0')}:00 ${n > 0.5 ? 'NIGHT' : 'DAY'}`
            const wxTxt = WX_NAME[S.wx] + (S.wind === 1 ? '' : ` ${WX_WIND_NAME[S.wind]}`)
            const fl = S.purseFlash > 0
            const payeable = S.gold >= FARE
            // #1829 hazard: the hull reads where the ship does — gold sound,
            // amber strained (half capacity), red on the last planks. The
            // colour IS the law: half and below is when the planks groan.
            const hullInk = S.ship ? (S.hull * 2 <= HULL_MAX ? (S.hull * 3 <= HULL_MAX ? '#e06060' : '#e0a060') : '#e8d9a0') : '#9fb4d8'
            ctx.font = titleFont
            const widthOf = (t) => ctx.measureText(t).width
            // the title owns row 0's head — the flow starts after it, measured
            // at the TITLE font (bold), not the row font
            const titleW = K > 1 ? widthOf('BRITANNIA') : 0
            ctx.font = rowFont // measure the flow at the row font — the widths ride the live measureText
            // #13424: the phone flow — the desktop's absolute x stations assume
            // 15px text across the 1280-wide view; at K the strings are ~2x
            // wide and would collide. Flow them at measured widths, wrapping
            // under a right reserve for the wind label.
            const phoneRows = K > 1
                ? flowRows([
                    { text: `x:${S.x} y:${S.y}`, ink: '#9fb4d8' },
                    { text: S.ship ? `SHIP ${S.hull}` : 'FOOT', ink: hullInk },
                    { text: clock, ink: '#9fb4d8' },
                    { text: `MOONGATES ${S.visited.size}/${gates.length}`, ink: '#7fe8ff' },
                    // #2345 purse: gold ink even when empty — the HUD carries
                    // the purse as the original's did, so the toll and the
                    // tithe stay legible. #2351: the purse looks MINTED — the
                    // coin glyph and its flash ride the item.
                    { text: `PURSE ${S.gold}`, ink: fl ? '#fff3c8' : (S.gold < FARE ? '#e06060' : '#e8d9a0'), coin: true },
                ], (it) => widthOf(it.text) + (it.coin ? 26 * K : 0), 14 * K,
                    VIEW_W - tx - (widthOf(wxTxt) + 32 * K + rx), titleW + 14 * K)
                : null
            const rowPitch = 24 * K
            const baseY = Math.max(30 * K, ins.top + 26 * K)
            const barH = K > 1
                ? Math.max(46 * K, ins.top + 40 * K, baseY - 1 + (phoneRows.length - 1) * rowPitch + 12 * K)
                : Math.max(46, ins.top + 40)
            ctx.fillStyle = 'rgba(8,10,22,0.88)'
            ctx.fillRect(0, 0, VIEW_W, barH)
            ctx.fillStyle = '#e8d9a0'
            ctx.font = titleFont
            ctx.fillText('BRITANNIA', tx, baseY)
            if (K > 1) {
                ctx.font = rowFont
                for (let ri = 0; ri < phoneRows.length; ri++) {
                    const y = baseY - 1 + ri * rowPitch
                    for (const { it, x } of phoneRows[ri]) {
                        const ix = tx + x
                        if (it.coin) {
                            // #2351: bright when the next fare is payable,
                            // dimmed when it is not, flashing when gold moves.
                            ctx.beginPath(); ctx.arc(ix + 12 * K, y - 6 * K, (fl ? 5.6 : 5) * K, 0, 7)
                            ctx.fillStyle = payeable ? (fl ? '#ffe9a0' : '#e8c860') : '#6a5a3c'
                            ctx.fill()
                            ctx.strokeStyle = payeable ? '#8a6a20' : '#4a3f2a'; ctx.lineWidth = 1.5 * K; ctx.stroke()
                            ctx.fillStyle = payeable ? '#b8912e' : '#544730'
                            ctx.beginPath(); ctx.arc(ix + 12 * K, y - 6 * K, 2.2 * K, 0, 7); ctx.fill() // the struck center
                        }
                        ctx.fillStyle = it.ink
                        ctx.fillText(it.text, ix + (it.coin ? 26 * K : 0), y)
                    }
                }
            } else {
                ctx.font = '15px monospace'
                ctx.fillStyle = '#9fb4d8'
                ctx.fillText(`x:${S.x} y:${S.y}`, Math.max(180, tx + 130), baseY - 1)
                if (S.ship) {
                    ctx.fillStyle = S.hull * 2 <= HULL_MAX ? (S.hull * 3 <= HULL_MAX ? '#e06060' : '#e0a060') : '#e8d9a0'
                    ctx.fillText(`SHIP ${S.hull}`, Math.max(300, tx + 250), baseY - 1)
                    ctx.fillStyle = '#9fb4d8'
                } else {
                    ctx.fillText('FOOT', Math.max(300, tx + 250), baseY - 1)
                }
                // tod() 0 is high sun (the night() curve is bright around it), so
                // the clock is offset half a cycle — it used to read 00:00 DAY at
                // noon (#1352). Midnight is tod 0.5, and the DAY/NIGHT label (n)
                // then agrees with the hour: dusk ~19:00, dawn ~06:30.
                ctx.fillText(clock, Math.max(380, tx + 330), baseY - 1)
                ctx.fillStyle = '#7fe8ff'
                ctx.fillText(`MOONGATES ${S.visited.size}/${gates.length}`, Math.max(540, tx + 490), baseY - 1)
                const px_ = Math.max(700, tx + 650)
                ctx.beginPath(); ctx.arc(px_ - 13, baseY - 6, fl ? 5.6 : 5, 0, 7)
                ctx.fillStyle = payeable ? (fl ? '#ffe9a0' : '#e8c860') : '#6a5a3c'
                ctx.fill()
                ctx.strokeStyle = payeable ? '#8a6a20' : '#4a3f2a'; ctx.lineWidth = 1.5; ctx.stroke()
                ctx.fillStyle = payeable ? '#b8912e' : '#544730'
                ctx.beginPath(); ctx.arc(px_ - 13, baseY - 6, 2.2, 0, 7); ctx.fill() // the struck center
                ctx.fillStyle = fl ? '#fff3c8' : (S.gold < FARE ? '#e06060' : '#e8d9a0')
                ctx.fillText(`PURSE ${S.gold}`, px_, baseY - 1)
            }
            ctx.textAlign = 'right'
            ctx.fillStyle = '#6a7b9a'
            // #11744: C and ? are keyboard-only — the pad has no second action
            // on glass, so the strip stays silent there. helpW still measures
            // the string (0 on touch) so the wind label keeps its right-edge
            // offset and simply takes the room.
            const helpMsg = IS_TOUCH ? '' : 'C classic · ? help'
            if (helpMsg) ctx.fillText(helpMsg, VIEW_W - rx, baseY - 1)
            const helpW = ctx.measureText(helpMsg).width
            ctx.font = rowFont
            ctx.fillStyle = S.wx === WX.STORM ? '#e0a060' : S.wx === WX.SNOW ? '#e8f2ff' : S.wx === WX.RAIN ? '#7fb0e0' : '#9fb4d8'
            // #1853: the wind is named only when it is NOT the steady baseline —
            // a still or racing sky is what deserves the player's eye.
            ctx.fillText(wxTxt, VIEW_W - rx - helpW - 16, baseY - 1)
            ctx.textAlign = 'left'
            if (S.toast > 0) {
                S.toast--
                if (K > 1) {
                    // #13424: the phone toast — the teaching lines are the
                    // game's voice; at 18*K they wrap instead of running off
                    // the plate, and the plate grows up from the booked bottom
                    // gap instead of the words leaving it.
                    ctx.font = `${18 * K}px monospace`
                    const lines = wrapLines(S.toastMsg, widthOf, VIEW_W - 28 * K)
                    const lineH = 24 * K
                    const plateH = lines.length * lineH + 10 * K
                    const plateTop = VIEW_H - 52 * K - plateH
                    let wMax = 0
                    for (const ln of lines) wMax = Math.max(wMax, widthOf(ln))
                    ctx.fillStyle = 'rgba(8,10,22,0.8)'
                    ctx.fillRect(VIEW_W / 2 - wMax / 2 - 14 * K, plateTop, wMax + 28 * K, plateH)
                    ctx.fillStyle = '#ffe9a8'
                    for (let i = 0; i < lines.length; i++) {
                        ctx.fillText(lines[i], VIEW_W / 2 - widthOf(lines[i]) / 2, plateTop + 23 * K + i * lineH)
                    }
                } else {
                    ctx.font = '18px monospace'
                    const w = ctx.measureText(S.toastMsg).width
                    ctx.fillStyle = 'rgba(8,10,22,0.8)'
                    ctx.fillRect(VIEW_W / 2 - w / 2 - 14, VIEW_H - 86, w + 28, 34)
                    ctx.fillStyle = '#ffe9a8'
                    ctx.fillText(S.toastMsg, VIEW_W / 2 - w / 2, VIEW_H - 63)
                }
            }
        }

        // gate-menu geometry (#1352): one source of truth for the box and rows,
        // shared by the painter and both pointer handlers. The old box was 420px
        // with rows starting at by+46: the phase caption overprinted row I, the
        // flavor line crowded row VIII, and the 420px-wide footer hint ran past
        // the border. 480px with measured gaps fits the longest row + hint.
        const GM = { w: 520, rowTop: 62, pitch: 36, foot: 64 }
        const gmBox = () => {
            const K = uiK
            const bw = GM.w * K
            const bh = (GM.rowTop + (gates.length - 1) * GM.pitch + GM.foot) * K
            return { bw, bh, bx: VIEW_W / 2 - bw / 2, by: VIEW_H / 2 - bh / 2 }
        }

        const drawGateMenu = () => {
            const K = uiK // #13388: phone scale — desktop and landscape stay K=1
            ctx.fillStyle = 'rgba(4,6,18,0.72)'
            ctx.fillRect(0, 0, VIEW_W, VIEW_H)
            const { bw, bh, bx, by } = gmBox()
            ctx.fillStyle = 'rgba(10,14,34,0.95)'
            ctx.fillRect(bx, by, bw, bh)
            ctx.strokeStyle = '#7fe8ff'; ctx.lineWidth = 2 * K
            ctx.strokeRect(bx, by, bw, bh)
            const ph = moonPhase(S.tick)
            ctx.fillStyle = '#7fe8ff'
            ctx.font = `bold ${22 * K}px monospace`
            ctx.fillText('A MOONGATE WHIRLS', bx + 24 * K, by + 36 * K)
            const lit = phaseLit(ph)
            ctx.beginPath(); ctx.arc(bx + bw - 30 * K, by + 29 * K, 9 * K, 0, Math.PI * 2)
            ctx.fillStyle = '#2a3455'; ctx.fill()
            ctx.beginPath(); ctx.arc(bx + bw - 30 * K, by + 29 * K, 9 * K * lit, 0, Math.PI * 2)
            ctx.fillStyle = '#e8e2c8'; ctx.fill()
            ctx.font = `${13 * K}px monospace`
            ctx.fillStyle = '#8fa6c8'
            ctx.textAlign = 'right'
            ctx.fillText(`the ${PHASES[ph]} rules the sky`, bx + bw - 48 * K, by + 34 * K)
            ctx.textAlign = 'left'
            ctx.font = `${17 * K}px monospace`
            // #1862: one road is moonlit tonight — the wheel is learnable, so
            // the menu marks where the moon actually routeth (a small silver
            // disc, same ink as the phase disc overhead).
            const routed = routeDest(S.gate, ph, gates.length)
            for (let i = 0; i < gates.length; i++) {
                if (i === S.gate) continue
                const row = by + GM.rowTop * K + (i < S.gate ? i : i - 1) * GM.pitch * K
                const sel = (i < S.gate ? i : i - 1) === S.sel
                const moonlit = i === routed
                ctx.fillStyle = sel ? '#ffd840' : (moonlit ? '#e8e2c8' : '#9fb4d8')
                ctx.fillText(`${sel ? '> ' : '  '}${ROMAN[i]} — ${shrineTitle(i)}${S.visited.has(i) ? '  [visited]' : ''}`, bx + 28 * K, row + 23 * K)
                if (moonlit) {
                    ctx.beginPath(); ctx.arc(bx + 18 * K, row + 17 * K, 3.5 * K, 0, Math.PI * 2)
                    ctx.fillStyle = '#e8e2c8'; ctx.fill()
                }
            }
            ctx.fillStyle = '#6a7b9a'
            ctx.font = `${14 * K}px monospace`
            // "B" is not a key on this game's keyboard — cancel is Z (and Esc,
            // which maps to start and closes the menu) (#1352). On glass the
            // strip speaks the pad instead (#11744): tapping a row selects AND
            // rides it, tapping outside the box is the cancel — the two
            // gestures that really exist there.
            ctx.fillText(IS_TOUCH ? 'tap a gate to ride · tap away to stay' : 'arrows + SPACE choose · 1-8 jump · Z/Esc cancel', bx + 28 * K, by + bh - 14 * K)
            // the wheel in words (#1862): the marked row and this line always
            // name the same gate — the menu never points at the wrong moon
            ctx.fillStyle = '#c8d8a8'
            ctx.font = `italic ${13 * K}px monospace`
            ctx.fillText(`tonight's moon routeth hence to ${ROMAN[routed]} of ${moonName(routed)}`, bx + 28 * K, by + bh - 58 * K)
            // tonight's moon sets the mood of the trip (#1135): one flavor
            // line per phase, always naming the phase it claims
            ctx.fillStyle = '#bcd0ec'
            ctx.font = `italic ${13 * K}px monospace`
            ctx.fillText(gateFlavor(ph), bx + 28 * K, by + bh - 36 * K)
        }

        const drawAttract = () => {
            const t = attractTick
            // The attract camera circles the pilgrimage's own land — a cold
            // start should see the landmass and one moongate, not the map's
            // empty corner. The anchor sits over the first gates' country;
            // a slow two-sine wobble keeps it breathing without drifting off.
            const camX = Math.min(MAPW * TILE - VIEW_W, Math.max(0, 85 * TILE - VIEW_W / 2 + Math.sin(t / 190) * 140 + Math.sin(t / 520) * 60))
            const camY = Math.min(MAPW * TILE - VIEW_H, Math.max(0, 70 * TILE - VIEW_H / 2 + Math.sin(t / 260 + 1.3) * 90 + Math.sin(t / 610) * 40))
            const x0 = Math.floor(camX / TILE), y0 = Math.floor(camY / TILE)
            const ox = -(((camX % TILE) + TILE) % TILE), oy = -(((camY % TILE) + TILE) % TILE)
            for (let ry = 0; ry <= VIEW_H / TILE + 1; ry++) {
                for (let rx = 0; rx <= VIEW_W / TILE + 1; rx++) {
                    drawTile(x0 + rx, y0 + ry, ox + rx * TILE, oy + ry * TILE, t)
                }
            }
            // The gates stand in the attract screen too — the first thing a
            // cold start sees is the promise the pilgrimage keeps.
            const n = night()
            for (let i = 0; i < gates.length; i++) {
                const g = gates[i]
                const sx = g.x * TILE - camX, sy = g.y * TILE - camY
                if (sx < -40 || sy < -40 || sx > VIEW_W + 40 || sy > VIEW_H + 40) continue
                const pulse = 0.55 + 0.25 * Math.sin(t / 9 + i)
                ctx.fillStyle = 'rgba(16,70,88,0.55)'
                ctx.beginPath(); ctx.arc(sx + 16, sy + 16, 15 + 2 * Math.sin(t / 7 + i), 0, 7); ctx.fill()
                ctx.fillStyle = `rgba(120,230,255,${Math.min(0.94, pulse * (0.55 + 0.45 * n) + 0.28).toFixed(3)})`
                ctx.beginPath(); ctx.arc(sx + 16, sy + 16, 11 + 2 * Math.sin(t / 7 + i), 0, 7); ctx.fill()
                ctx.strokeStyle = `rgba(240,255,255,${0.6 + 0.35 * n})`
                ctx.lineWidth = 2
                ctx.beginPath(); ctx.arc(sx + 16, sy + 16, 7, t / 12, t / 12 + 4.6); ctx.stroke()
            }
            drawAmbient(t, camX, camY)
            ctx.fillStyle = 'rgba(4,6,18,0.4)'
            ctx.fillRect(0, 0, VIEW_W, VIEW_H)
            ctx.textAlign = 'center'
            ctx.fillStyle = '#e8d9a0'
            ctx.font = 'bold 58px monospace'
            ctx.fillText('B R I T A N N I A', VIEW_W / 2, VIEW_H / 2 - 60)
            ctx.font = '20px monospace'
            ctx.fillStyle = '#7fe8ff'
            ctx.fillText(cycleAttract(t, ATTRACT), VIEW_W / 2, VIEW_H / 2 + 4)
            // the goal stands on the attract screen itself (#1352): a cold
            // start should know what the pilgrimage is without opening help
            ctx.font = 'bold 18px monospace'
            ctx.fillStyle = '#cfe6a8'
            ctx.fillText('GOAL: find and ride all eight moongates', VIEW_W / 2, VIEW_H / 2 + 44)
            ctx.fillStyle = '#ffe9a8'
            ctx.font = '16px monospace'
            if ((t / 30) % 2 < 1.2) ctx.fillText('PRESS ANY KEY · TAP TO SET FORTH', VIEW_W / 2, VIEW_H / 2 + 80)
            ctx.textAlign = 'left'
        }

        const drawEnd = () => {
            ctx.fillStyle = '#04061288'
            ctx.fillRect(0, 0, VIEW_W, VIEW_H)
            ctx.textAlign = 'center'
            ctx.fillStyle = '#7fe8ff'
            ctx.font = 'bold 40px monospace'
            ctx.fillText('THE EIGHT GATES RECOGNIZE THEE', VIEW_W / 2, VIEW_H / 2 - 40)
            ctx.fillStyle = '#e8d9a0'
            ctx.font = '18px monospace'
            ctx.fillText('Hail, Avatar. Britannia knows thy patience.', VIEW_W / 2, VIEW_H / 2 + 10)
            ctx.fillStyle = '#ffe9a8'
            // #11744: on glass any tap walks the land again — there is no
            // SPACE key out there (onTap: attract/end taps call startGame())
            ctx.fillText(IS_TOUCH ? 'tap to walk the land again' : 'SPACE to walk the land again', VIEW_W / 2, VIEW_H / 2 + 70)
            ctx.textAlign = 'left'
        }

        let raf = 0, last = 0, acc = 0, attractTick = 0

        const frame = (now) => {
            raf = requestAnimationFrame(frame)
            if (!S) return
            const dt = Math.min(now - last, 250)
            last = now
            if (screenRef.current === 'attract') attractTick++
            if (!pausedRef.current && screenRef.current === 'play') {
                acc += dt
                while (acc >= SIM_MS) {
                    acc -= SIM_MS
                    if (!contractHoldsLoop()) step(padNow)
                    taps.clear()
                    S.cd = Math.max(0, S.cd - 0)
                }
            }
            if (screenRef.current === 'attract') { drawAttract(); return }
            // #13388: the menu's phone scale reads the live fit every frame
            const crect = canvas.getBoundingClientRect()
            uiK = IS_TOUCH && containMap(VIEW_W, VIEW_H, crect.width, crect.height).s < 0.5 ? UI_K_PHONE : 1
            draw()
            if (S.gate >= 0) drawGateMenu()
            if (screenRef.current === 'end') drawEnd()
        }

        // --- input ---
        const held = new Set()
        const taps = new Set()
        const padNow = new Proxy({}, {
            get: (_t, k) => held.has(k) || taps.has(k),
            has: (_t, k) => held.has(k) || taps.has(k),
        })
        const KEYS = {
            ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
            KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
            Space: 'a', KeyZ: 'b', Enter: 'start', Escape: 'start',
            Digit1: 'k1', Digit2: 'k2', Digit3: 'k3', Digit4: 'k4',
            Digit5: 'k5', Digit6: 'k6', Digit7: 'k7', Digit8: 'k8',
        }
        const startGame = () => {
            // #1473: honor ?seed=N at the human-start — every part of the land
            // (moongate spawn, weather, ambient, foam, flocks) is a pure hash3
            // function of this seed (rnd=0 across all files), so a filed report
            // replays this exact Britannia. No pin -> the classic seed-0 world.
            const pin = seedFromQuery()
            S = fresh(pin != null ? pin >>> 0 : 0)
            seedWake(S) // #4491: the fellowship starts with the pilgrim — the original never walked alone
            // the goal is also the first thing the new pilgrim is told (#1352)
            S.toast = 300; S.toastMsg = 'GOAL: find and ride all eight moongates'
            setMode('play')
        }
        const onKey = (e) => {
            if (screenRef.current === 'attract' || screenRef.current === 'end') { startGame(); return }
            if (screenRef.current === 'loading') {
                // #2770: a key during the unroll arms the start — the pilgrim
                // sets off the moment Britannia stands. Held keys walk; there is
                // nothing to pause or flip yet, so the '?'/'c' branches stay away.
                startArmed = true
                const f = KEYS[e.code]
                if (f) { held.add(f); e.preventDefault() }
                return
            }
            if (screenRef.current !== 'play') return
            if (e.key === '?' || e.key === '`' || (e.key === 'Escape' && screenRef.current === 'play' && S && S.gate < 0)) {
                pausedRef.current = !pausedRef.current
                setPaused(pausedRef.current)
                e.preventDefault()
                return
            }
            if (e.key === 'c' || e.key === 'C') { classicOn = !classicOn; return }
            const f = KEYS[e.code]
            if (f) {
                held.add(f)
                taps.add(f)
                e.preventDefault()
            }
        }
        const onKeyUp = (e) => { const f = KEYS[e.code]; if (f) held.delete(f) }
        // mouse hover in the gate menu: a row under the pointer becomes the
        // selection and chirps, so a pointer traveller gets the same feedback
        // the arrows give (#1135; tap already chose rows silently)
        const onMove = (e) => {
            if (!S || screenRef.current !== 'play' || S.gate < 0 || S.warp) return
            const rect = canvas.getBoundingClientRect()
            const fit = containMap(VIEW_W, VIEW_H, rect.width, rect.height)
            const mx = (e.clientX - rect.left - fit.ox) / fit.s
            const my = (e.clientY - rect.top - fit.oy) / fit.s
            const { bw, bh, bx, by } = gmBox()
            if (mx < bx || mx > bx + bw || my < by || my > by + bh) return
            const row = Math.floor((my - (by + GM.rowTop * uiK)) / (GM.pitch * uiK))
            if (row < 0 || row >= gates.length - 1) return
            if (row !== S.hoverRow) {
                S.hoverRow = row
                if (row !== S.sel) { S.sel = row; audioController.playTone(420, 0.03, 'square', 0.08) }
            }
        }
        const onTap = (e) => {
            if (screenRef.current === 'attract' || screenRef.current === 'end') { startGame(); return }
            if (screenRef.current === 'loading') { startArmed = true; return } // #2770
            if (!S || screenRef.current !== 'play') return
            const rect = canvas.getBoundingClientRect()
            const fit = containMap(VIEW_W, VIEW_H, rect.width, rect.height)
            const mx = (e.clientX - rect.left - fit.ox) / fit.s
            const my = (e.clientY - rect.top - fit.oy) / fit.s
            if (S.gate >= 0) {
                const { bw, bh, bx, by } = gmBox()
                const row = Math.floor((my - (by + GM.rowTop * uiK)) / (GM.pitch * uiK))
                const inBox = mx >= bx && mx <= bx + bw && my >= by && my <= by + bh
                if (inBox && row >= 0 && row < gates.length - 1) {
                    S.sel = row; taps.add('a')
                } else if (!inBox) {
                    taps.add('b')
                }
                return
            }
            const dxm = mx - VIEW_W / 2, dym = my - VIEW_H / 2
            if (Math.abs(dxm) + Math.abs(dym) < 40) { taps.add('a'); return }
            taps.add(Math.abs(dxm) > Math.abs(dym) ? (dxm > 0 ? 'right' : 'left') : (dym > 0 ? 'down' : 'up'))
        }
        window.addEventListener('keydown', onKey)
        window.addEventListener('keyup', onKeyUp)
        window.addEventListener('pointermove', onMove)
        canvas.addEventListener('pointerdown', onTap)

        // #1473: production-safe feedback state (every build, not DEV-only) —
        // the world IS the seed, so the report carries it; score = moons visited.
        exposeFeedbackState(() => ({ tick: S ? S.tick : 0, score: S ? S.visited.size : 0, done: S ? !!S.done : false, seed: S ? S.seed : 0 }))

        // --- DEV hooks + contract ---
        // #2770: the publisher is *built* at mount but *run* at the end of
        // load(), once the world stands — no harness can ever observe
        // __game in a state where reset/tick silently no-op.
        if (import.meta.env.DEV) {
            devUp = () => {
            exposeGame({
                id: 'britannia',
                buttons: ['up', 'down', 'left', 'right', 'a'],
                reset: (seed = 0) => { if (S) { S = fresh(seed >>> 0); seedWake(S); setMode('play'); } return exports_state() },
                tick: (pad) => { if (S) step(pad); return exports_state() },
                state: exports_state,
                canvas: () => canvas,
            })
            function exports_state() {
                if (!S) return { tick: 0, score: 0, done: false, ready: false }
                return {
                    tick: S.tick, score: S.visited.size, done: S.done, ready: true, seed: S.seed,
                    hash: ((S.x * 256 + S.y) * 31 + S.visited.size * 7 + (S.ship ? 1 : 0) + S.gate * 997 + S.gold * 13) >>> 0,
                    x: S.x, y: S.y, ship: S.ship, gate: S.gate,
                    face: S.face, frame: walkFrame(S.anim, S.cd > 0), anim: S.anim,
                    gates: gates.map(g => [g.x, g.y]), tod: tod(),
                    weather: WX_NAME[S.wx], frozen: isFrozen(S.y), flash: S.fl > 0,
                    wind: S.wind, windName: WX_WIND_NAME[S.wind], drift: driftOf(S.tick, S.seed),
                    shadow: reliefBias(S.x, S.y, terrainAt),
                    ambient: AMB_NAME[S.amb],
                    swell: crest(S.x, S.y, S.tick),
                    seaRain: splatIntensity(weatherAt(S.x, S.y, S.tick, S.seed, terrainAt)),
                    seaRough: seaRough(S.x, S.y, S.tick, S.seed, terrainAt),
                    shipCd: S.ship ? shipCd(seaRough(S.x, S.y, S.tick, S.seed, terrainAt), SHIP_CD) : 0,
                    // #1829 hazard: planks left in the ship (0 = founder's tide)
                    hull: S.hull,
                    // #2345: gold in the purse + the standing fare, so a harness
                    // can prove the toll bites and the tithe lands
                    gold: S.gold, fare: FARE, day: S.day,
                    // #2351: the toll made seen — the arc is live, the HUD
                    // flashed within the last tick, the mooring reach the
                    // pilgrim's purse earns, and the sail the wind sets.
                    coinFx: S.coins ? 1 : 0, purseFlash: S.purseFlash,
                    moor: S.ship ? -1 : moorReach(S.gold), sail: sailState(S.wind),
                    town: townScore(S.x, S.y, gates, terrainAt),
                    // #1876: the eight consecrated plots (null where no plot was
                    // found) + how many shrines the pilgrim has touched
                    shrines: shrines.map(s => (s ? [s.x, s.y] : null)),
                    bumped: S.bumped.size,
                    // #2494: the standing village + how many doors the pilgrim has knocked
                    village: villageTriples(village),
                    knocked: S.knocked.size,
                    // POLISH (#2516 ladder): the standing walls + each town's
                    // gate, for panel == node plot parity in britanniacheck
                    walls: wallTriples(walls),
                    opens: openTriples(wallOpens),
                    wallKnocks: S.walled.size,
                    rockKnocks: S.rockKnocks.size, // #4487: distinct mountains the pilgrim has bumped
                    // #4491: the company — each mate's tile + face, null when the hull
                    // or the warp holds them out of sight; wakeLen for panel parity
                    mates: S.ship || S.warp ? null : Array.from({ length: PARTY }, (_, w) => {
                        const m = memberState(S.trail, S.x, S.y, S.cd > 0, S.anim, w)
                        return [m.x, m.y, m.face]
                    }),
                    wakeLen: S.trail.length,
                    gatesEntered: S.entered.size,
                    warping: !!S.warp, warpFlash: S.warp ? warpFlash(S.tick - S.warp.t0) : 0, warpDest: S.warp ? S.warp.dest : -1,
                    moon: moonPhase(S.tick),
                    // #1862: where tonight's moon routeth from the open gate
                    // (-1 when no menu is open), plus the last toast's words so
                    // a harness can prove a refusal actually taught the rule
                    moonRoute: S.gate >= 0 ? routeDest(S.gate, moonPhase(S.tick), gates.length) : -1,
                    toastMsg: S.toastMsg || '',
                    // #11729 (scout): the slot's countdown too — the toast law
                    // (ambient words speak only into a FREE slot) is only
                    // provable from outside if the harness can see the slot
                    toast: S.toast,
                    hoverRow: S.gate >= 0 ? S.hoverRow : -1,
                    gateFlavor: S.gate >= 0 ? gateFlavor(moonPhase(S.tick)) : '',
                }
            }
            window.__britanniaTest = {
                state: exports_state,
                step: n => { for (let i = 0; i < n; i++) step({}) },
                press: (k) => { held.add(k) },
                release: (k) => { held.delete(k) },
                teleport: i => { const g = gates[i]; if (g) { S.x = g.x; S.y = g.y; seedWake(S); S.visited.add(i); if (S.visited.size >= gates.length) S.done = true } },
                setTime: t => { S.tick = t },
                setGold: g => { S.gold = Math.max(0, g | 0) }, // #2345: drive the refusal
                goTo: (x, y) => { S.x = ((x % MAPW) + MAPW) % MAPW; S.y = ((y % MAPW) + MAPW) % MAPW; S.cd = 0; seedWake(S) }, // #4487: seat the pilgrim beside a peak for the foot-refusal drive
            }
            mountDbg({
                title: 'BRITANNIA',
                getState: () => exports_state().ready ? [`pos ${S.x},${S.y} ${S.ship ? `SHIP ${S.hull}` : 'FOOT'}`, `tod ${tod().toFixed(2)}`, `wx ${WX_NAME[S.wx]}`, `gates ${S.visited.size}/${gates.length}`, `purse ${S.gold}`, `done ${S.done}`] : ['loading…'],
                actions: [
                    { label: 'to gate I', run: () => { S.x = gates[0].x; S.y = gates[0].y } },
                    { label: 'night', run: () => { S.tick = Math.floor(DAY * 0.5) } },
                    { label: 'full moon', run: () => { S.tick = Math.floor(DAY * 4) } },
                    { label: 'empty purse', run: () => { S.gold = 0 } },
                    { label: 'all gates', run: () => { gates.forEach((g, i) => S.visited.add(i)); S.done = true; setMode('end') } },
                ],
            })
            }
        }

        raf = requestAnimationFrame(now => { last = now; raf = requestAnimationFrame(frame) })
        return () => {
            dead = true
            cancelAnimationFrame(raf)
            window.removeEventListener('keydown', onKey)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('pointermove', onMove)
            canvas.remove()
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__britanniaTest) delete window.__britanniaTest; unmountDbg(); unexposeGame() }
        }
    }, [setMode])

    const play = screen === 'play'
    return (
        <div ref={stageRef} className="absolute inset-0 bg-black" style={{ left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            {/* the pad chrome bar is pointer-events-auto across the full width; on a
                phone its footprint covers the moongate menu rows, so taps meant for a
                destination died on the bar. Scope-transparent here (never in the shared
                component): the gaps between pad buttons fall through to the canvas. */}
            <style>{`[data-vc="1"]{pointer-events:none}[data-vc="dpad"],[data-vc="actzone"],[data-vc="diag"]{pointer-events:auto}`}</style>
            {screen === 'loading' && (
                <div className="absolute inset-0 flex items-center justify-center text-[#e8d9a0] font-mono tracking-widest">
                    UNROLLING THE MAP OF BRITANNIA…
                </div>
            )}
            {screen === 'error' && (
                <div className="absolute inset-0 flex items-center justify-center text-red-400 font-mono">
                    The map could not be read. Refresh to try again.
                </div>
            )}
            {screen === 'end' && <div />}
            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'BRITANNIA')} onResume={() => { pausedRef.current = false; setPaused(false) }} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default BritanniaGame
