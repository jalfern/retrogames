// CIVILIZATION V — Stage 8 "Later Eras & Victory": the arcade shell.
// The whole world is the pure sim in ./sim.js; the tilted 3D hex map is
// ./art.js; the attract demo (and the harness witness) is the autopilot in
// ./planner.js replayed tick-for-tick through the real step(). One
// fixed-timestep loop owns the clock (the SimCity/heist lesson); React only
// mirrors the HUD. Playable with mouse/touch: tap a tile to select your unit or
// move it, tap END TURN (Space) to advance, E settles your settler, W opens
// the WORK panel for a selected worker, D opens DIPLOMACY (war/peace/trade and
// the city-state courts), I opens VICTORY (the three races), LEFT-DRAG pans the
// map (arrows and screen edges pan too), RIGHT-DRAG / two-finger orbits, wheel
// and pinch zoom, Home or the ◎ CENTER button jumps back to your selected unit
// or capital.
// Art rule for 3D titles: render at screen res.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import * as THREE from 'three'
import { CFG, T, newGame, step, stateHash, canFound, CIVS, findPath, hexDist, UNIT, BARB, atWar, neighbors, reachTiles, TECH, TECH_IDS, ERAS, hasTech, availableTechs, grantTech, IMP, IMP_IDS, RES, RES_IDS, canImprove, connectedResources, resRevealed, POLICY, POLICY_IDS, BRANCHES, happinessOf, hasPolicy, canAdopt, WONDER, WONDER_IDS, GP, GP_TYPES, canBuildWonder, gpReady, gpThreshold, gpCost, canRecruit, canUseGP, canDeclareWar, canMakePeace, canTrade, canGift, canRansom, csInfo, applyKneelChoice, declareWar, doAttack, forecastAttack, spawnUnit, CS_IDS, coastalCityOf, canEmbark, canLand, hullSupplied, suppliedSea, workedTileYield, workedYieldMap, canQueue, queueDeny, bldKind, bldDeny, BUILDINGS, BUILDING_IDS, BLD_PREFIX, arkKind, ARK_PARTS, arkPartsOf, arkPartsDone, eraCurve, cultureBeats, eraCrossNote, eraBoughtInfo, vetLevel, grantXp, VET_MAX_LEVEL, VET_XP_PER_LEVEL } from './sim.js'
import { decide, RESEARCH_ORDER } from './planner.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { createView, updateView, spawnImpact, spawnArrow, spawnWreck } from './art.js'

const SIM_MS = 1000 / 60
const GOAL = CFG.capitalSizeToWin
// #1783 item 5: a kneel-won empire gets the puppet-court sentence the sim wrote
// into endWhy — the end screen rides the sim string, never a second truth.
const kneelCopy = (why) => { const m = /^Domination — (\d+ realm(?:s kneel| kneels).*)$/.exec(why || ''); return m ? m[1].charAt(0).toUpperCase() + m[1].slice(1) + '.' : null }
// #11679: one terrain-name list for every readout (the hover tip and the worker
// panel speak the same language as the old inline array they replace)
const TERR_NAMES = ['Ocean', 'Coast', 'Grassland', 'Plains', 'Desert', 'Hills', 'Mountain']

/**
 * `?lite=1` — the documented cheap-pipeline path (the RaccoonHeist doctrine, same
 * three fill costs): MSAA off, device pixel ratio capped at 1. There are no shadow
 * maps here, so the two remaining levers are all of it. Nothing is removed from the
 * scene graph — every tile, unit and wonder still draws — so a check that passes on
 * lite means the same thing as one that passes on full. The per-frame animation
 * pulses (sea shimmer, beacon/ember/flame flicker) also park on lite: they cost
 * CPU, not fill, but a phone pays both.
 */
const liteMode = () => new URLSearchParams(location.search).has('lite')

const CivilizationVGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const [helpOpen, setHelpOpen] = useState(false)
    const [kneelChoice, setKneelChoice] = useState(null)   // #11765: the sword's choice at a kneeling realm
    const kneelChoiceRef = useRef(null)                    // #13314: the sim scope reads the fresh choice through this (the effect closes over the mount-time value)
    const helpOpenRef = useRef(false)
    const [panel, setPanel] = useState(null)
    const [panelOpen, setPanelOpen] = useState(false)
    const panelOpenRef = useRef(false)
    const [wpanel, setWpanel] = useState(null)
    const [wOpen, setWOpen] = useState(false)
    const wOpenRef = useRef(false)
    const [ppanel, setPpanel] = useState(null)
    const [pOpen, setPOpen] = useState(false)
    const pOpenRef = useRef(false)
    const [upanel, setUpanel] = useState(null)
    const [uOpen, setUOpen] = useState(false)
    const uOpenRef = useRef(false)
    const [gpanel, setGpanel] = useState(null)
    const [gOpen, setGOpen] = useState(false)
    const gOpenRef = useRef(false)
    const [dpanel, setDpanel] = useState(null)
    const [dOpen, setDOpen] = useState(false)
    const dOpenRef = useRef(false)
    const [bpanel, setBpanel] = useState(null)   // #2671: BUILD — the city lot
    const [bOpen, setBOpen] = useState(false)
    const bOpenRef = useRef(false)
    const [vpanel, setVpanel] = useState(null)
    const [vOpen, setVOpen] = useState(false)
    const vOpenRef = useRef(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the civcheck autopilot runs the empire
    const watchingRef = useRef(false)
    const overAtRef = useRef(0)
    // #8697 r3: on touch devices the virtual pad owns the bottom-right corner —
    // the E/FIRE face grid lands ON the END TURN/CENTER cluster (measured at
    // 390×844, both in this lane's probe and on any phone). Coarse pointers lift
    // the cluster above the pad band; 12rem is the watchphonecheck stick-reach
    // ceiling law (≈11.5rem + margin).
    const [coarse, setCoarse] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)')?.matches)
    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return undefined
        const mq = window.matchMedia('(pointer: coarse)')
        const on = () => setCoarse(mq.matches)
        mq.addEventListener?.('change', on)
        return () => mq.removeEventListener?.('change', on)
    }, [])
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hud = useRef({})
    const setHud = (k) => (el) => { hud.current[k] = el }
    const actRef = useRef({})

    useEffect(() => { helpOpenRef.current = helpOpen }, [helpOpen])
    useEffect(() => { kneelChoiceRef.current = kneelChoice }, [kneelChoice])

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const LITE = liteMode()
        const renderer = new THREE.WebGLRenderer({ antialias: !LITE, preserveDrawingBuffer: !!import.meta.env.DEV })
        renderer.setPixelRatio(LITE ? 1 : Math.min(window.devicePixelRatio || 1, 2))
        renderer.domElement.style.touchAction = 'none'
        renderer.domElement.style.display = 'block'
        // #8697 r6: resize() calls setSize(w, h, false) — updateStyle false leaves the
        // canvas layout size at the drawing-buffer size, so at devicePixelRatio > 1
        // (every phone, every retina desktop) the canvas rendered dpr-times too big and
        // the stage's overflow-hidden clipped it to the top-left quarter: the centred
        // settler rode out at the bottom-right corner over half-empty sky. Beezee and
        // Dogfight pair setSize(false) with w-full h-full for the same reason; pin the
        // CSS box to the stage here (the buffer keeps the dpr resolution).
        renderer.domElement.style.width = '100%'
        renderer.domElement.style.height = '100%'
        wrap.appendChild(renderer.domElement)
        const canvas = renderer.domElement

        let gs = newGame(1, 0)
        let view = createView(gs)
        const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 400)
        const cam = { az: 0.6, el: 0.92, dist: 46, tx: 34, tz: 18 }

        let raf = 0, last = 0, acc = 0, toast = 0, toastMsg = ''
        let lastArkToast = 0
        let pending = {}
        let attackPreview = null   // #13343: the armed strike — [c, r] of a target whose forecast was shown but not committed; any other tap cancels it
        let ransomArm = null   // #13369: the armed ransom — [c, r] of a held prisoner whose price was shown but not committed; any other tap cancels it
        let yardCity = -1   // #2077: the Ark YARD picker — city id the WELD buttons queue at
        const ray = new THREE.Raycaster()
        const ndc = new THREE.Vector2()

        // #7621 gap 5: the toast sat over the mid-board for ~2.8 s (170 ticks) —
        // "WORKER TRAINED"-class messages landed right on the capital in
        // captures. 85 ticks (~1.4 s) still reads as a message and clears the
        // board centre; the top-1/3 band stays (the #6205 HUD-strip clearance).
        const say = (m) => { toastMsg = m; toast = 85 }
        // #13343: the cabinet's forecast, one line for every surface — the hover
        // tip, the arming toast and the armed banner all read from it. Combat is
        // deterministic here, so this is not an estimate: it IS the exchange
        // doAttack will run (the sim's forecastAttack proves it, §49 golden pin).
        const forecastLine = (f) => {
            if (f.kind === 'city') return `STRIKE ${f.tName}: walls ${f.hpTo0}→${f.hpTo1}${f.killTo ? ' · TAKE THE CITY' : ''} · you ${f.hpMe0}→${f.hpMe1}${f.killSelf ? ' · YOU FALL' : ''}`
            if (f.kind === 'camp') return `RAID THE CAMP: ${f.hpTo0}→${f.hpTo1}${f.killTo ? ' · RAZE IT' : ''}`
            return `STRIKE ${f.tKind}: ${f.hpTo0}→${f.hpTo1}${f.killTo ? ' · IT FALLS' : ''} · you ${f.hpMe0}→${f.hpMe1}${f.killSelf ? ' · YOU FALL' : ''}`
        }
        const shake = { v: 0 }
        const known = (c, r) => c >= 0 && r >= 0 && c < CFG.W && r < CFG.H && gs.explored[0][r * CFG.W + c]

        const handleEvents = (evts) => {
            let grazed = null   // #11740: the bleed of a player unit that lived — the words wait for the end of the batch (see below)
            let promoted = null   // #13312: the player's own promotion — same end-of-batch law as the graze
            for (const e of evts) {
                if (e.type === 'found') { say(`${e.capital ? 'CAPITAL' : 'CITY'} ${gs.cities[e.city].name.toUpperCase()} FOUNDED`); audioController.playSweep(300, 720, 0.35, 'triangle', 0.09); if (e.civ === 0) { const w = view.hexToWorld(e.c, e.r); cam.tx = w.x; cam.tz = w.z; clampTgt(); setHelpOpen(false) } }
                else if (e.type === 'grow') { say(`${gs.cities[e.city].name.toUpperCase()} GROWS TO ${e.size}`); audioController.playTone(520 + e.size * 40, 0.06, 'square', 0.05) }
                else if (e.type === 'deny') {
                    if (e.reason) say(e.reason.toUpperCase())
                    audioController.playTone(90, 0.09, 'square', 0.05)
                }
                else if (e.type === 'turnEnd' && e.civ === 0) { audioController.playTone(240, 0.03, 'sine', 0.03) }
                else if (e.type === 'explored' && e.civ === 0 && (e.c + e.r) % 3 === 0) { audioController.playTone(660, 0.02, 'sine', 0.02) }
                else if (e.type === 'strike') {
                    if (e.ranged && known(e.from[0], e.from[1])) spawnArrow(view, gs, e.from, e.to)
                    else if (known(e.to[0], e.to[1])) spawnImpact(view, gs, e.to[0], e.to[1], false)
                }
                else if (e.type === 'graze') {   // #11740: a graze against a player unit that lived — heard at the blow, not just an impact flash
                    audioController.playNoise(0.05, 0.05)
                    audioController.playTone(e.retal ? 185 : 140, 0.06, 'square', 0.05)
                    grazed = e
                }
                else if (e.type === 'siege' && known(e.at[0], e.at[1])) { spawnImpact(view, gs, e.at[0], e.at[1], true); shake.v = 5; audioController.playNoise(0.08, 0.06) }
                else if (e.type === 'plunder') {   // #13232: a barb band plunders a city it cannot take — the gold loss is felt, the walls hold
                    if (known(e.at[0], e.at[1])) { spawnImpact(view, gs, e.at[0], e.at[1], true); shake.v = Math.max(shake.v, 4); audioController.playNoise(0.09, 0.06) }
                    if (e.civ === 0) { say(`BARBARIANS PLUNDER ${gs.cities[e.city].name.toUpperCase()} — ${e.gold} GOLD STOLEN · THE WALLS HOLD`); audioController.playSweep(220, 90, 0.5, 'sawtooth', 0.1) }
                }
                else if (e.type === 'raid' && known(e.at[0], e.at[1])) { spawnImpact(view, gs, e.at[0], e.at[1], true); audioController.playNoise(0.06, 0.05) }
                else if (e.type === 'kill') {
                    if (known(e.at[0], e.at[1])) spawnImpact(view, gs, e.at[0], e.at[1], true)
                    shake.v = Math.max(shake.v, 4)
                    audioController.playNoise(0.12, 0.08)
                    if (e.civ === 0 && e.victim === BARB) say('ENEMY SLAIN')
                    else if (e.victim === 0) say(`${e.victimKind} LOST IN BATTLE`)
                }
                else if (e.type === 'promote' && e.civ === 0) {   // #13312: the chime sounds at the blow; the words wait for the batch end (#11740 law)
                    audioController.playSweep(392, 784, 0.22, 'triangle', 0.07)
                    promoted = e
                }
                else if (e.type === 'cityStrike' && known(e.at[0], e.at[1])) { spawnImpact(view, gs, e.at[0], e.at[1], true); audioController.playTone(140, 0.07, 'square', 0.06) }
                else if (e.type === 'zocStop' && e.civ === 0) { say('MOVEMENT ENDS AT ENEMY LINES'); audioController.playTone(150, 0.05, 'square', 0.04) }   // #11707: the frontier's hold, spoken
                else if (e.type === 'barbSpawn' && known(e.c, e.r)) { spawnImpact(view, gs, e.c, e.r, false); audioController.playTone(110, 0.05, 'sawtooth', 0.03) }
                else if (e.type === 'campRazed') {
                    spawnImpact(view, gs, e.c, e.r, true); shake.v = 6
                    audioController.playNoise(0.18, 0.09); audioController.playSweep(220, 520, 0.25, 'triangle', 0.07)
                    if (e.civ === 0) say('BARBARIAN CAMP RAZED · +12 GOLD')
                }
                else if (e.type === 'unitCaptured') {   // #13369: the band takes a civilian prisoner — the blow that would kill chains it instead
                    if (known(e.at[0], e.at[1])) spawnImpact(view, gs, e.at[0], e.at[1], false)
                    audioController.playSweep(240, 160, 0.3, 'sawtooth', 0.07)
                    say(`${e.victimKind} CAPTURED — A BAND MARCHES IT TO CAMP`)
                }
                else if (e.type === 'captiveHeld') {   // #13369: the prisoner is lodged at the camp gate — the ransom becomes payable
                    audioController.playTone(330, 0.06, 'triangle', 0.05)
                    say(`${e.kind} HELD AT THE CAMP GATE — RANSOM FOR ${CFG.ransomGold} GOLD`)
                }
                else if (e.type === 'captiveFreed') {   // #13369: the chain breaks — the guard is slain, or the camp burns
                    audioController.playSweep(330, 660, 0.35, 'triangle', 0.08)
                    say(e.how === 'raid' ? `${e.kind} WALKS FREE — THE CAMP IS RAZED` : `${e.kind} WALKS FREE — THE GUARD IS SLAIN`)
                }
                else if (e.type === 'ransom') {   // #13369: the treasury buys the prisoner home
                    audioController.playSweep(392, 784, 0.3, 'triangle', 0.08)
                    say(`${e.kind} RANSOMED — ${e.gold} GOLD PAID`)
                }
                else if (e.type === 'war') {
                    const foe = e.a === 0 ? e.b : e.a
                    say(e.by === 0 ? `WAR DECLARED ON ${CIVS[foe].name}` : `${CIVS[foe].name} DECLARES WAR`)
                    audioController.playSweep(220, 90, 0.5, 'sawtooth', 0.08)
                }
                else if (e.type === 'capture') {
                    spawnImpact(view, gs, gs.cities[e.city].c, gs.cities[e.city].r, true); shake.v = 8
                    audioController.playSweep(e.civ === 0 ? 330 : 330, e.civ === 0 ? 780 : 120, 0.5, 'triangle', 0.1)
                    say(e.civ === 0 ? `${gs.cities[e.city].name.toUpperCase()} CAPTURED!` : `${gs.cities[e.city].name.toUpperCase()} HAS FALLEN!`)
                }
                else if (e.type === 'civDead') { say(`${CIVS[e.civ].name} IS NO MORE`); audioController.playDeath() }
                else if (e.type === 'civFall') { say(e.annexed ? `${CIVS[e.civ].name} IS ANNEXED — ${CIVS[e.by].name.toUpperCase()} TAKES ${e.cities} CITIES AND THE TREASURY (UNREST FOLLOWS)` : e.vassal ? `${CIVS[e.civ].name} SUBMITS — ${CIVS[e.by].name.toUpperCase()} HOLDS ${e.capital.toUpperCase()}, THE REALM KNEELS (TRIBUTE PAYS)` : `${CIVS[e.civ].name} LOSES ${e.capital.toUpperCase()} — THE PALACE MOVES ON`); audioController.playSweep(190, 70, 0.6, 'sawtooth', 0.12) }
                else if (e.type === 'kneel') {
                    // #11765: the throne has fallen — the fate of the realm hangs on the sword.
                    say(`${CIVS[e.civ].name.toUpperCase()} KNEELS — ${e.casus.toUpperCase()}`)
                    audioController.playSweep(240, 120, 0.5, 'sawtooth', 0.09)
                    if (e.by === 0 && screenRef.current === 'play') setKneelChoice({ civ: e.civ, name: CIVS[e.civ].name, capital: e.capital, casus: e.casus })
                }
                else if (e.type === 'liberated') { say(`${CIVS[e.civ].name.toUpperCase()} WALKS FREE — ${CIVS[e.by].name.toUpperCase()} PAYS ${e.gold} GOLD AND GAINS A FRIEND`); audioController.playSweep(330, 660, 0.45, 'triangle', 0.08) }
                else if (e.type === 'rebel') { say(`${e.name.toUpperCase()} RISES — AN ANNEXED PROVINCE DEFECTS TO ${CIVS[e.to].name.toUpperCase()}`); shake.v = 5; audioController.playSweep(150, 90, 0.5, 'square', 0.09) }
                else if (e.type === 'palace') { say(`${CIVS[e.civ].name} DECLARES ${e.name.toUpperCase()} THE NEW SEAT`); audioController.playSweep(360, 520, 0.35, 'triangle', 0.07) }
                else if (e.type === 'tribute') {
                    if (e.to === 0) { say(`TRIBUTE ARRIVES — ${CIVS[e.civ].name} sends ${e.gold} gold`); audioController.playTone(880, 0.12, 'triangle', 0.07) }
                    else if (e.civ === 0) { say(`TRIBUTE LEAVES — ${e.gold} gold to ${CIVS[e.to].name}`); audioController.playTone(220, 0.14, 'sawtooth', 0.07) }
                }
                else if (e.type === 'unbound') { say(`${CIVS[e.civ].name} CASTS OFF THE YOKE — ${CIVS[e.from].name} no longer reigns`); audioController.playSweep(300, 640, 0.4, 'square', 0.07) }
                else if (e.type === 'build') {
                    if (e.civ === 0) {
                        const label = e.unit === 'GALLEY' ? 'A TRIREME TAKES THE WATER' : e.unit === 'GALLEON' ? 'A GALLEON CATCHES THE WIND' : e.unit === 'MUSKET' ? 'MUSKETS IN THE LINE' : `${e.unit} TRAINED AT ${gs.cities[e.city].name.toUpperCase()}`
                        say(label)
                        audioController.playTone(e.unit === 'GALLEY' ? 294 : e.unit === 'GALLEON' ? 262 : 440, 0.05, 'square', 0.05)
                    }
                }
                else if (e.type === 'queued') { audioController.playTone(330, 0.03, 'sine', 0.03) }
                else if (e.type === 'embark') {
                    if (e.civ === 0) { say(`${e.kind} ABOARD — HOLD TAKES THE WEIGHT`); audioController.playSweep(294, 196, 0.22, 'triangle', 0.05) }
                }
                else if (e.type === 'land') {
                    if (e.civ === 0) { say(`${e.kind} LANDS ON THE BEACH`); audioController.playTone(220, 0.06, 'triangle', 0.05) }
                }
                else if (e.type === 'beachhead') {
                    if (e.civ === 0) { say(e.took ? 'BEACHHEAD TAKEN!' : 'THE LANDINGS ARE REPELLED'); shake.v = 5; audioController.playNoise(0.12, 0.07); audioController.playSweep(e.took ? 330 : 260, e.took ? 780 : 130, 0.4, 'triangle', 0.08) }
                }
                else if (e.type === 'drown') {
                    if (e.civ === 0) say(`${e.kind} GOES DOWN WITH THE HULL`)
                    if (known(e.at[0], e.at[1])) { spawnImpact(view, gs, e.at[0], e.at[1], true); spawnWreck(view, gs, e.at[0], e.at[1]) }
                    audioController.playSweep(220, 60, 0.5, 'sawtooth', 0.07)
                }
                else if (e.type === 'wear') {
                    // #2065 supply lines: the crew's evening report when no port feeds them
                    if (e.civ === 0) { say(`OUT OF SUPPLY — HULL WEARS −${CFG.navalAttrition}`); audioController.playTone(196, 0.08, 'triangle', 0.05) }
                }
                else if (e.type === 'shipLost' && e.why === 'supply') {
                    if (e.civ === 0) { say(`${e.kind} LOST AT SEA — NO PORT WAS NEAR`); shake.v = 4; audioController.playSweep(200, 55, 0.6, 'sawtooth', 0.08) }
                    // #2075: rival convoys used to vanish without a word. Rumors
                    // travel without needing line-of-sight; the tone stays distant.
                    else { say(`WHISPERS: ${CIVS[e.civ].name} FLEET LOST AT SEA`); audioController.playSweep(150, 80, 0.5, 'sine', 0.03) }
                    if (known(e.at[0], e.at[1])) { spawnImpact(view, gs, e.at[0], e.at[1], true); spawnWreck(view, gs, e.at[0], e.at[1]) }
                }
                else if (e.type === 'research' && e.civ === 0) { audioController.playTone(500, 0.03, 'sine', 0.03) }
                else if (e.type === 'tech') {
                    if (e.civ === 0) {
                        say(`${TECH[e.id].name.toUpperCase()} DISCOVERED — ${TECH[e.id].effect.toUpperCase()}`)
                        audioController.playSweep(392, 784, 0.45, 'triangle', 0.09)
                        audioController.playTone(587, 0.14, 'sine', 0.05)
                    }
                }
                else if (e.type === 'improveStart' && e.civ === 0) { say(`${IMP[e.kind].name.toUpperCase()} IN PROGRESS · ${IMP[e.kind].turns} TURN${IMP[e.kind].turns > 1 ? 'S' : ''}`); audioController.playTone(196, 0.07, 'triangle', 0.05) }
                else if (e.type === 'improved') {
                    if (e.civ === 0) { say(`${IMP[e.kind].name.toUpperCase()} COMPLETE`); audioController.playSweep(330, 660, 0.3, 'triangle', 0.08); audioController.playTone(494, 0.1, 'sine', 0.05) }
                    else if (known(e.c, e.r)) spawnImpact(view, gs, e.c, e.r, false)
                }
                else if (e.type === 'pillage') {
                    if (known(e.c, e.r)) { spawnImpact(view, gs, e.c, e.r, true); shake.v = Math.max(shake.v, 3); audioController.playNoise(0.14, 0.07) }
                    if (gs.tiles[e.r * CFG.W + e.c].owner === 0) say('RAIDERS PILLAGE OUR LAND!')
                }
                else if (e.type === 'luxury' && e.civ === 0) { say(`${RES[e.id].name.toUpperCase()} CONNECTED · +${CFG.luxGold} GOLD +${CFG.luxCult} CULTURE`); audioController.playSweep(523, 784, 0.35, 'sine', 0.08) }
                else if (e.type === 'strategic' && e.civ === 0) { say(`${RES[e.id].name.toUpperCase()} SEAM CONNECTED`); audioController.playSweep(392, 523, 0.3, 'square', 0.06) }
                else if (e.type === 'policy') {
                    if (e.civ === 0) { say(`${POLICY[e.id].name.toUpperCase()} ADOPTED — ${POLICY[e.id].effect.toUpperCase()}`); audioController.playSweep(392, 587, 0.3, 'triangle', 0.08); audioController.playTone(784, 0.16, 'sine', 0.05) }
                }
                else if (e.type === 'borderGrow' && e.civ === 0) { say('CULTURE CLAIMS NEW GROUND'); audioController.playTone(660, 0.05, 'sine', 0.04); audioController.playTone(880, 0.08, 'sine', 0.03) }
                else if (e.type === 'happy' && e.civ === 0) {
                    if (e.state === 'unhappy') { say(`${-e.net} UNHAPPY — THE MOBS GRUMBLE`); audioController.playSweep(220, 110, 0.4, 'sawtooth', 0.06) }
                    else if (e.state === 'happy') { say('THE PEOPLE REJOICE · +25% GROWTH +10% GOLD'); audioController.playSweep(523, 1046, 0.4, 'triangle', 0.07) }
                }
                else if (e.type === 'wonderBuilt') {
                    if (e.civ === 0) {
                        say(`${WONDER[e.id].name.toUpperCase()} RISES — ${WONDER[e.id].effect.toUpperCase()}`)
                        spawnImpact(view, gs, e.c, e.r, true); shake.v = 7
                        audioController.playSweep(392, 784, 0.55, 'triangle', 0.09)
                        audioController.playTone(587, 0.2, 'sine', 0.05); audioController.playTone(784, 0.3, 'sine', 0.04)
                    } else {
                        say(`${CIVS[e.civ].name} RAISES THE ${WONDER[e.id].name.toUpperCase()}`)
                        audioController.playSweep(330, 196, 0.45, 'sawtooth', 0.05)
                    }
                }
                else if (e.type === 'wonderLost' && e.civ === 0) { say(`${WONDER[e.id].name.toUpperCase()} LOST — ${CIVS[e.by].name} FINISHED FIRST`); audioController.playSweep(262, 131, 0.4, 'square', 0.05) }
                else if (e.type === 'gpReady' && e.civ === 0) { say(`A ${GP[e.kind].name.toUpperCase()} STIRS — RECRUIT WITH G`); audioController.playTone(659, 0.08, 'sine', 0.04); audioController.playTone(880, 0.14, 'sine', 0.03) }
                else if (e.type === 'gpAcquired') {
                    if (e.civ === 0) { say(`${GP[e.kind].name.toUpperCase()} HAILS TO ROME · SPEND WITH G`); audioController.playSweep(440, 880, 0.35, 'triangle', 0.08); audioController.playTone(660, 0.18, 'sine', 0.05) }
                }
                else if (e.type === 'gpUsed' && e.civ === 0) {
                    if (e.kind === 'MERCHANT') say(`TRADE MISSION · +${e.gold} GOLD`)
                    else if (e.kind === 'SCIENTIST') say(`${TECH[e.tech].name.toUpperCase()} COMPLETED AT ONCE`)
                    else if (e.kind === 'ENGINEER') say('THE ENGINEER FINISHES THE JOB')
                    audioController.playSweep(523, 1046, 0.3, 'sine', 0.07)
                }
                else if (e.type === 'peace') {
                    const other = e.a === 0 ? e.b : e.a
                    say(`PEACE SIGNED WITH ${CIVS[other].name}`)
                    audioController.playSweep(392, 587, 0.4, 'triangle', 0.07); audioController.playTone(784, 0.16, 'sine', 0.04)
                }
                else if (e.type === 'trade') {
                    const other = e.a === 0 ? e.b : e.a
                    say(`TRADE AGREEMENT WITH ${CIVS[other].name} · +${CFG.tradeGold} GOLD/TURN`)
                    audioController.playSweep(494, 740, 0.35, 'triangle', 0.07)
                }
                else if (e.type === 'csMeet') {
                    if (e.civ === 0) { say(`${CIVS[e.cs].name.toUpperCase()} — A COASTAL COURT RECOGNIZES ROME`); audioController.playSweep(330, 660, 0.3, 'sine', 0.06); audioController.playTone(880, 0.12, 'sine', 0.03) }
                }
                else if (e.type === 'csGift' && e.civ === 0) { say(`${CIVS[e.cs].name.toUpperCase()} · INFLUENCE ${e.influence}/${CFG.csAlly}`); audioController.playTone(587, 0.06, 'triangle', 0.05) }
                else if (e.type === 'csAlly' && e.civ === 0) {
                    say(`${CIVS[e.cs].name.toUpperCase()} ALLIES WITH ROME — ${CIVS[e.cs].allyDesc.toUpperCase()}`)
                    audioController.playSweep(523, 1046, 0.5, 'triangle', 0.08); audioController.playTone(659, 0.2, 'sine', 0.05)
                }
                else if (e.type === 'csTaken') {
                    say(`${CIVS[e.cs].name.toUpperCase()} HAS FALLEN${e.tribute ? ` · +${e.tribute} TRIBUTE` : ''}`)
                    shake.v = 7
                    audioController.playSweep(330, 110, 0.5, 'sawtooth', 0.08)
                }
                else if (e.type === 'era') {
                    const note = eraCrossNote(gs, e.civ, e.era)
                    if (e.civ === 0) {
                        say(`THE ${ERAS[e.era]} DAWNS${note ? ` — ${note}` : ''}`)
                        audioController.playSweep(392, 523, 0.4, 'triangle', 0.08)
                        audioController.playTone(659, 0.18, 'sine', 0.05); audioController.playTone(784, 0.28, 'sine', 0.04)
                    } else if (note) {
                        // #2128 item 1: a rival age-crown that moves the curve is NAMED —
                        // quieter than Rome's fanfare, but the board never lets a doubling pass in silence.
                        say(`${CIVS[e.civ].name.toUpperCase()} ENTERS THE ${ERAS[e.era]} — ${note}`)
                        audioController.playSweep(330, 440, 0.35, 'triangle', 0.05)
                        audioController.playTone(587, 0.14, 'sine', 0.03)
                    }
                }
                else if (e.type === 'ark' && e.civ === 0 && e.prog >= lastArkToast + 20) {
                    lastArkToast = e.prog
                    say(`THE ARK TAKES SHAPE · ${Math.round((e.prog / e.need) * 100)}% WELDED`)
                    audioController.playSweep(440, 660, 0.28, 'triangle', 0.06)
                }
                else if (e.type === 'arkPart' && e.civ === 0) {
                    const dn = e.city != null && gs.cities[e.city] ? String(gs.cities[e.city].name).toUpperCase() : 'THE YARD'
                    say(`${e.name.toUpperCase()} DELIVERED AT ${dn} · ${e.part + 1}/4 OF THE ARK`)
                    audioController.playTone(523 + e.part * 98, 0.14, 'triangle', 0.06)
                    audioController.playTone(784 + e.part * 98, 0.22, 'sine', 0.04)
                }
                else if (e.type === 'building' && e.civ === 0) {
                    // #2671: a named building rises — the yard announces it
                    const dn = e.city != null && gs.cities[e.city] ? String(gs.cities[e.city].name).toUpperCase() : 'THE YARD'
                    say(`🏗 ${String(e.name).toUpperCase()} RAISED IN ${dn}`)
                    audioController.playTone(392, 0.1, 'triangle', 0.05)
                    audioController.playTone(523, 0.18, 'triangle', 0.04)
                    if (bOpenRef.current) refreshBPanel()
                }
                else if (e.type === 'arkLost' && e.civ === 0) {
                    say(`${e.name.toUpperCase()} NOT NEEDED — THE HULL ALREADY HAS ONE`)
                    audioController.playTone(196, 0.1, 'square', 0.05)
                }
                else if (e.type === 'arkLaunch') {
                    if (e.civ === 0) {
                        say('FOUR PARTS, ONE SHIP — THE ARK LEAVES THE GROUND!')
                        shake.v = 9
                        audioController.playSweep(262, 1046, 0.9, 'triangle', 0.1)
                    } else say(`${CIVS[e.civ].name} LAUNCHES THE ARK`)
                }
            }
            // #11740: the graze speaks LAST. A barb strike lands mid-batch, and the
            // ambient news that follows it in the same turn (AI city growth, tech,
            // …) would otherwise erase the bleed before the eye reads a word — the
            // toast band is last-wins, so the player-relevant news takes the band.
            // A kill that SPOKES owns the frame instead (the death is the louder
            // news; the sim never pairs a graze with the kill of its own exchange,
            // but two barbs can split one batch) — the graze sound already played.
            if (grazed && !evts.some((e) => e.type === 'kill' && ((e.civ === 0 && e.victim === BARB) || e.victim === 0))) {
                say(grazed.retal ? `${grazed.victimKind} TAKES −${grazed.dmg} HP FROM RETURN FIRE` : `OUR ${grazed.victimKind} TAKES −${grazed.dmg} HP`)
            }
            // #13312: the promotion the player earned speaks too — but a kill that
            // SPOKES owns the frame (the death is the louder news), exactly as the
            // graze waits. The chime already played at the blow. AI promotions stay
            // silent: the original shows the player's own cards, never the rivals'.
            if (promoted && !evts.some((e) => e.type === 'kill' && ((e.civ === 0 && e.victim === BARB) || e.victim === 0))) {
                say(`OUR ${promoted.kind} IS A VETERAN ${['I', 'II', 'III'][promoted.level - 1]} — +${promoted.level} STR`)
            }
        }

        let reachRing = null, reachKey = ''
        const reachSet = () => {
            const sel = gs.units.find((u) => u.id === gs.selected && u.alive && u.civ === 0)
            const key = `${sel ? `${sel.id}:${sel.moves}:${sel.c}:${sel.r}:${sel.zoc ? 'z' : ''}` : '-'}#${gs.turn}/${gs.units.length}`
            if (reachRing && reachKey === key) return reachRing
            // #11707: the tint reads the sim's reach law — ZOC tiles are in the
            // ring (you may stand there, stopped) and it never expands through
            // them; the old local neighbour copy carried a flipped row parity.
            reachRing = reachTiles(gs, sel)
            reachKey = key
            return reachRing
        }
        const inb = (c, r) => c >= 0 && r >= 0 && c < CFG.W && r < CFG.H
        const countArr = (a) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i]) n++; return n }

        const finish = (win) => {
            const why = gs.endWhy || ''
            const type = /Domination/.test(why) ? 'domination' : /Science/.test(why) ? 'science' : /Culture/.test(why) ? 'culture' : win ? 'golden' : 'fall'
            watchingRef.current = false; setWatching(false) // #1656 pattern: watch never lingers past the end of a run (#1705-nightly-fix)
            const curve = win && type === 'culture' ? eraBoughtInfo(gs) : null // #2128 item 3+4: was this crown era-bought?
            panelOpenRef.current = false; setPanelOpen(false); setEnd({ win, why, turn: gs.turn, size: capSize(), domination: type === 'domination', type, curve }); overAtRef.current = performance.now(); setMode('over'); if (win) audioController.playFanfare(); else audioController.playDeath()
            // #2128 item 3: culture a RAW book did not win gets its own voice — a rising
            // sweep keyed to the era gap (one era vs two or more); a plain crown stays the plain fanfare.
            if (curve) { const up = curve.gap >= 2 ? 1174 : 784; audioController.playSweep(523, up, curve.gap >= 2 ? 0.7 : 0.5, 'triangle', 0.08); audioController.playTone(up * 1.5, 0.22, 'sine', 0.04) }
        }
        const capSize = () => { const cap = gs.cities.find((c) => c.civ === 0 && c.capital); return cap ? cap.size : 0 }

        let demoSc = 0, attractN = 0
        const doSim = (inp) => { step(gs, inp); handleEvents(gs.events.splice(0)); if (gs.end && screenRef.current === 'play') finish(gs.end === 'win') }
        // #11765 — the sword's choice: speak the fate of a kneeling realm and
        // let the fresh events (civFall / liberated / annex) toast immediately.
        // #13314: read the choice through kneelChoiceRef — this effect closes over
        // the mount-time kneelChoice (null), so the old direct read could never
        // see the card's choice; exposed on actRef for the card's buttons.
        const chooseKneel = (fate) => {
            const kc = kneelChoiceRef.current
            setKneelChoice(null)
            if (!kc || gs.end) return
            applyKneelChoice(gs, kc.civ, fate)
            handleEvents(gs.events.splice(0))
        }

        const tickAttract = () => {
            if (gs.end) { const s = 1 + (demoSc++) % 4; gs = newGame(s, 0); view = reinitView(gs); attractN = 0 }
            if (++attractN % 5 === 0) doSim(decide(gs))   // paced: a founding you can watch
        }
        const reinitView = (g) => { destroyView(view); view = createView(g); return view }

        // #13240 — the card lives only while the sword waits. The turn's fateSweep
        // speaks an unanswered fate at the turn's close (a player's defaults to the
        // yoke — the harness never waits on a modal), and a realm that dies beneath
        // the card can never answer at all. So the card closes with the truth the
        // moment the sim's fate moves, instead of offering a fate that no longer
        // exists (its buttons would be silent no-ops against the sim's guard).
        // The ref clears first so a same-frame re-entry cannot double-fire.
        const syncKneelCard = () => {
            const kc = kneelChoiceRef.current
            if (kc && (gs.civs[kc.civ].fate !== 'pending' || !gs.civs[kc.civ].alive)) { kneelChoiceRef.current = null; setKneelChoice(null) }
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickAttract(); return }
            if (sc !== 'play') return
            // #1637 WATCH: the same witness brain the attract demo paces, at full speed.
            if (watchingRef.current) { doSim(decide(gs)); syncKneelCard(); return }
            const inp = { ...pending }; pending = {}
            doSim(inp)
            syncKneelCard()   // #13240: the card tracks the sword, not the memory of it
        }

        const applyCam = () => {
            const d = cam.dist
            const sk = shake.v > 0 ? shake.v * 0.012 : 0
            if (shake.v > 0) shake.v = Math.max(0, shake.v - 0.5)
            const sx = sk * Math.sin(gs.tick * 1.7), sy = sk * Math.sin(gs.tick * 2.3 + 1)
            camera.position.set(cam.tx + d * Math.sin(cam.el) * Math.sin(cam.az) + sx, cam.dist * Math.cos(cam.el) + sy, cam.tz + d * Math.sin(cam.el) * Math.cos(cam.az) + sx * 0.5)
            camera.lookAt(cam.tx, 2, cam.tz)
        }

        const clampTgt = () => { cam.tx = Math.max(-8, Math.min(Math.sqrt(3) * CFG.W + 8, cam.tx)); cam.tz = Math.max(-8, Math.min(1.5 * CFG.H + 8, cam.tz)) }
        const panScreen = (dx, dy, k) => {
            const rx = Math.cos(cam.az), rz = -Math.sin(cam.az), fx = -Math.sin(cam.az), fz = -Math.cos(cam.az)
            cam.tx += -dx * k * rx + dy * k * fx
            cam.tz += -dx * k * rz + dy * k * fz
            clampTgt()
        }
        const recenter = () => {
            const sel = gs.units.find((u) => u.id === gs.selected && u.alive && !u.loaded && u.civ === 0)
            const cap = gs.cities.find((c) => c.civ === 0 && c.alive)
            const u = sel || cap || gs.units.find((x) => x.alive && x.civ === 0)
            if (!u) return
            const w = view.hexToWorld(u.c, u.r)
            cam.tx = w.x; cam.tz = w.z; clampTgt()
            say('VIEW CENTERED'); audioController.playTone(520, 0.04, 'sine', 0.04)
        }

        const paint = () => {
            // #2075: a selected hull carries its flag's port horizon on the water.
            const selShip = gs.units.find((u) => u.id === gs.selected && u.alive && u.civ === 0 && u.naval && !u.loaded)
            // #11679: the hover readout — the tile under the mouse reports its
            // yields (the map's economy made legible), tinting through the
            // renderer's own hover path. Mouse only: a phone has no hover, and
            // there the badges on the worked tiles carry the same numbers.
            hoverTile = -1
            if (mouseOn && !drag && !pinch && screenRef.current === 'play') {
                const t = pickTile(mouseX, mouseY)
                if (t && gs.explored[0][t.r * CFG.W + t.c]) hoverTile = t.r * CFG.W + t.c
            }
            updateView(view, gs, { reach: screenRef.current === 'play' ? reachSet() : null, horizon: screenRef.current === 'play' && selShip ? suppliedSea(gs, 0) : null, lite: LITE, labelK: cam.dist / 46, hover: hoverTile >= 0 ? hoverTile : null })
            const tip = hud.current.tip
            if (tip) {
                if (hoverTile >= 0) {
                    const tl = gs.tiles[hoverTile]
                    const y = workedTileYield(gs, hoverTile, 0)
                    const worked = workedYieldMap(gs).has(hoverTile)
                    let txt = `${TERR_NAMES[tl.terr]}${tl.river ? ' · river' : ''}${tl.forest ? ' · forest' : ''} — FOOD ${y.f} · SHIELD ${y.p} · GOLD ${y.g}${worked ? ' · worked' : ''}${tl.owner === 0 ? ' · yours' : ''}`
                    // #13343: point a fighting unit at a target and the cabinet
                    // answers — the exchange that will happen, before you commit.
                    // Mouse-only surface (the tip itself is); the armed banner
                    // carries the same law for the tap path.
                    const su = gs.units.find((u) => u.id === gs.selected && u.alive && !u.loaded && u.civ === 0)
                    if (su && su.moves > 0 && su.str > 0) {
                        const tc = hoverTile % CFG.W, tr = Math.floor(hoverTile / CFG.W)
                        const f = forecastAttack(gs, su, tc, tr)
                        if (f.legal) txt += `\n⚔ ${forecastLine(f)}`
                    }
                    tip.textContent = txt
                    tip.style.whiteSpace = txt.includes('\n') ? 'pre-line' : 'nowrap'
                    tip.style.left = `${mouseX + 14}px`
                    tip.style.top = `${mouseY + 16}px`
                    tip.style.display = 'block'
                } else tip.style.display = 'none'
            }
            renderer.render(view.scene, camera)
        }

        let lastHud = 0, lastPanel = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 90) return
            lastHud = now
            if (panelOpenRef.current && now - lastPanel > 200) { lastPanel = now; refreshPanel() }
            if (wOpenRef.current && now - lastPanel > 200) { lastPanel = now; refreshWPanel() }
            if (pOpenRef.current && now - lastPanel > 200) { lastPanel = now; refreshPPanel() }
            if (uOpenRef.current && now - lastPanel > 200) { lastPanel = now; refreshUPanel() }
            if (gOpenRef.current && now - lastPanel > 200) { lastPanel = now; refreshGPanel() }
            if (dOpenRef.current && now - lastPanel > 200) { lastPanel = now; refreshDPanel() }
            if (bOpenRef.current && now - lastPanel > 200) { lastPanel = now; refreshBPanel() }
            if (vOpenRef.current && now - lastPanel > 200) { lastPanel = now; refreshVPanel() }
            const C = gs.civs[0]
            const cap = gs.cities.find((c) => c.civ === 0 && c.capital)
            const h = hud.current
            if (h.gold) h.gold.textContent = `GOLD ${C.gold}`
            if (h.sci) h.sci.textContent = `SCI ${C.science}`
            if (h.cult) h.cult.textContent = `CULT ${C.culture || 0}`
            if (h.turn) h.turn.textContent = `TURN ${gs.turn}/${CFG.turnLimit}`
            if (h.cap) h.cap.textContent = cap ? `CAPITAL ${cap.name} · size ${cap.size}/${GOAL}` : 'NO CITY — press E to settle'
            if (h.cities) h.cities.textContent = `cities ${gs.cities.filter((c) => c.civ === 0 && c.alive).length}`
            if (h.sel) h.sel.textContent = (() => { const s = gs.units.find((u) => u.id === gs.selected && u.alive && !u.loaded && u.civ === 0); return s ? `${s.kind} · ${s.moves}/${s.maxMoves} moves · hp ${s.hp}${vetLevel(s) > 0 ? ` · VET ${['I', 'II', 'III'][vetLevel(s) - 1]} (+${vetLevel(s)} STR)` : ''}${s.cargo ? ` · hold ${s.cargo.length}/${UNIT[s.kind].cargo || 0}` : ''}${s.naval && !hullSupplied(gs, s) ? ` · ⚠ OUT OF SUPPLY −${CFG.navalAttrition}/TURN` : ''}` : 'tap a unit' })()
            if (h.build) {
                const city = gs.cities.find((c) => c.civ === 0 && c.alive)
                const q = city && city.queue && city.queue[0]
                // any project kind may head the queue — units, wonders, plates, buildings (#2671: a BLD head once crashed this line)
                const qcost = q ? (UNIT[q] ? UNIT[q].cost : WONDER[q] ? WONDER[q].cost : bldKind(q) && BUILDINGS[q.slice(BLD_PREFIX.length)] ? BUILDINGS[q.slice(BLD_PREFIX.length)].cost : 0) : 0
                h.build.textContent = q ? `BUILDING ${q.replace(BLD_PREFIX, '')} ${Math.floor(city.buildP || 0)}/${qcost}${city.queue.length > 1 ? ` +${city.queue.length - 1}` : ''}` : 'BUILD: 1 warrior · 2 archer · 3 settler · 4 worker · C catapult · N trireme · K musket · L galleon · U wonders · Q welds an Ark plate'
                h.build.style.display = city ? '' : 'none'
            }
            if (h.worker) {
                const w = gs.units.find((u) => u.id === gs.selected && u.alive && u.civ === 0 && u.kind === 'WORKER')
                if (w && w.busy != null) { const b = gs.tiles[w.busy].build; h.worker.textContent = b ? `WORKER: ${IMP[b.kind].name.toUpperCase()} ${b.left} TURN${b.left > 1 ? 'S' : ''} LEFT` : 'WORKER: idle' }
                else h.worker.textContent = w ? 'WORKER idle — press W to build' : ''
                h.worker.style.display = w ? '' : 'none'
            }
            if (h.lux) {
                const cr = connectedResources(gs, 0)
                const lux = cr.filter((id) => RES[id].lux).map((id) => RES[id].name)
                const strat = cr.filter((id) => !RES[id].lux).map((id) => RES[id].name.toUpperCase())
                h.lux.textContent = (lux.length ? `LUX ${lux.join(' ')}` : '') + (strat.length ? ` · ${strat.join(' ')} CONNECTED` : '')
                h.lux.style.display = lux.length || strat.length ? '' : 'none'
            }
            if (h.happy) {
                const hs = happinessOf(gs, 0)
                const adopted = POLICY_IDS.filter((id) => hasPolicy(gs, 0, id)).length
                h.happy.textContent = `${hs.net >= 1 ? '☺ HAPPY +' : hs.net < 0 ? '☹ UNHAPPY ' : '😐 CONTENT '}${hs.net}${adopted ? ` · ${adopted} polic${adopted === 1 ? 'y' : 'ies'}` : ''}`
                h.happy.style.color = hs.net >= 1 ? '#ffe9a8' : hs.net < 0 ? '#ff9a8a' : '#cfe0c8'
            }
            if (h.marvels) {
                const mine = WONDER_IDS.filter((id) => gs.wonders[id] === 0).length
                const gp = GP_TYPES.reduce((a, t) => a + gs.gp[0].held[t], 0)
                const rdy = GP_TYPES.filter((t) => gpReady(gs, 0, t)).length
                h.marvels.textContent = `🏛${mine}${gs.cities.some((c) => c.alive && c.civ === 0) ? `/${WONDER_IDS.length}` : ''}${gp ? ` · ✨${gp}` : ''}${rdy ? ` · ✨ready ${rdy}` : ''}`
                h.marvels.style.display = mine || gp || rdy ? '' : 'none'
            }
            if (h.research) {
                const R = gs.tech[0]
                const hasCity = gs.cities.some((c) => c.civ === 0 && c.alive)
                h.research.textContent = R.research ? `RESEARCHING ${TECH[R.research].name.toUpperCase()} ${Math.floor(R.prog)}/${TECH[R.research].cost}` : `TECH: ${availableTechs(gs, 0).length} available · press T`
                h.research.style.display = hasCity ? '' : 'none'
            }
            if (h.war) {
                const w = [1, 2, 3].filter((i) => atWar(gs, 0, i)).map((i) => CIVS[i].name)
                const pacts = Object.keys(gs.trade).filter((k) => gs.trade[k]).length
                const allies = CS_IDS.filter((id) => gs.cs[0][id] && gs.cs[0][id].ally).length
                const metN = CS_IDS.filter((id) => gs.cs[0][id] && gs.cs[0][id].met).length
                h.war.textContent = w.length
                    ? `⚔ AT WAR: ${w.join(' ')}`
                    : `${gs.camps.some((c) => c.alive) ? 'barbarian camps roam' : 'at peace'}${pacts ? ` · 🤝 pacts ${pacts}` : ''}${metN ? ` · ☘ ${metN}/${CS_IDS.length} courts${allies ? ` (${allies} allied)` : ''}` : ''}`
            }
            if (h.victory) {
                const taken = [1, 2, 3].filter((i) => { const oc = gs.origCapOf[i] != null ? gs.cities[gs.origCapOf[i]] : null; return oc ? oc.civ !== i : !gs.civs[i].alive }).length
                const tour = Math.floor(gs.civs[0].tourism || 0)
                const tw = Math.min(999, Math.round((tour / CFG.tourismWin) * 100))
                const aw = arkPartsDone(gs, 0)
                h.victory.textContent = `🏆 caps ${taken}/3 · ☼ ${tw}% · ARK ${hasTech(gs, 0, 'SPACEFLIGHT') ? `${aw}/4` : '🔒'}`
            }
            if (h.hint) {
                hintFound = hintFound || gs.cities.some((c) => c.civ === 0 && c.alive)
                const cap0 = gs.cities.find((c) => c.civ === 0 && c.alive)
                hintBuilt = hintBuilt || !!((cap0 && cap0.queue && cap0.queue.length) || (cap0 && cap0.buildP > 0))
                hintEnded = hintEnded || gs.turn > startTurnRef
                const htx = helpOpenRef.current ? '' : !hintFound ? 'PRESS E TO FOUND YOUR CAPITAL' : !hintBuilt ? 'PICK A BUILD: 1 WARRIOR · 3 SETTLER' : !hintEnded ? 'SPACE ENDS THE TURN' : ''
                h.hint.textContent = htx
                h.hint.style.display = htx ? '' : 'none'
            }
            if (h.toast) { h.toast.textContent = toastMsg; h.toast.style.opacity = toast > 0 && !helpOpenRef.current && hintFound ? '1' : '0' }
            if (toast > 0 && !pausedRef.current) toast--
            if (h.forecast) {
                // #13343: the armed-strike banner — the forecast stays on screen
                // as long as the attack is armed (the toast expires; the decision
                // does not). Self-healing: if the target or the selected unit is
                // no longer attackable, the arm clears itself.
                const s = attackPreview ? gs.units.find((u) => u.id === gs.selected && u.alive && !u.loaded && u.civ === 0) : null
                const f = s ? forecastAttack(gs, s, attackPreview[0], attackPreview[1]) : null
                if (f && f.legal) {
                    h.forecast.textContent = `⚔ ${forecastLine(f)}\nTAP THE TARGET AGAIN TO STRIKE · ANYWHERE ELSE CANCELS`
                    h.forecast.style.whiteSpace = 'pre-line'
                    h.forecast.style.display = ''
                } else { attackPreview = null; h.forecast.style.display = 'none' }
            }
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250); last = ts
            // Catch-up cap of 16 (not the arcade-default 8): a turn-based world is
            // cheap to simulate but expensive to rasterise, and a phone at 4-8 fps
            // must still run on real seconds — the frame-floor lesson in AGENTS.md.
            // At 16 steps the world keeps time down to ~4 fps; below that no cap
            // saves it and nothing should blame the game for the machine.
            if (!pausedRef.current) { acc += ft; let g = 0; while (acc >= SIM_MS && g++ < 16) { doFrameSim(); acc -= SIM_MS } }
            if (edgeOn && screenRef.current === 'play' && (edgeX || edgeY)) panScreen(edgeX, edgeY, cam.dist * 0.008)
            if (screenRef.current === 'play' && !pausedRef.current && held.size) {
                const k = cam.dist * 0.008
                panScreen((held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0), (held.has('ArrowDown') ? 1 : 0) - (held.has('ArrowUp') ? 1 : 0), k)
            }
            applyCam(); paint(); syncHud()
        }

        // --------------------------------------------------------------- input --
        const pickTile = (clientX, clientY) => {
            const r = canvas.getBoundingClientRect()
            if (!r.width || !r.height) return null
            ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1)
            ray.setFromCamera(ndc, camera)
            const hit = ray.intersectObject(view.hexes)[0]
            if (!hit || hit.instanceId == null) return null
            const i = hit.instanceId
            return { c: i % CFG.W, r: (i - (i % CFG.W)) / CFG.W }
        }
        const clickTile = (c, r) => {
            if (!inb(c, r)) return
            if (!gs.explored[0][r * CFG.W + c]) { say('UNKNOWN LAND'); return }
            // #13343: the armed strike is a one-tap memory — any tap other than a
            // second tap on the same target cancels it (the banner reads it each frame).
            const reArm = !!attackPreview && attackPreview[0] === c && attackPreview[1] === r
            const reArmRansom = !!ransomArm && ransomArm[0] === c && ransomArm[1] === r
            attackPreview = null
            ransomArm = null
            const own = gs.units.find((u) => u.alive && !u.loaded && u.civ === 0 && u.c === c && u.r === r)
            if (own && own.captive) {
                // #13369: a prisoner of the bands — the camp gate answers the coin.
                // One tap shows the fate and the price; a second tap on the same
                // tile pays it (the #13343 armed-read idiom). A prisoner still on
                // the march cannot be bought — the guard holds the leash.
                if (own.heldAt == null) { say('PRISONER — MARCHING WITH A BAND · SLAY THE GUARD OR WAIT FOR THE CAMP'); audioController.playTone(120, 0.05, 'square', 0.04); return }
                if (reArmRansom) { pending = { ...pending, ransom: own.id }; audioController.playTone(392, 0.05, 'sine', 0.05); return }
                const why = canRansom(gs, own)
                if (why === true) { ransomArm = [c, r]; say(`${own.kind} HELD AT THE CAMP GATE — ${CFG.ransomGold} GOLD · TAP AGAIN TO RANSOM`); audioController.playTone(330, 0.05, 'sine', 0.05) }
                else { say(`PRISONER — ${String(why).toUpperCase()}`); audioController.playTone(120, 0.05, 'square', 0.04) }
                return
            }
            if (own) { gs.selected = own.id; pending = { ...pending, select: own.id }; audioController.playTone(440, 0.03, 'sine', 0.04); return }
            const sel = gs.units.find((u) => u.id === gs.selected && u.alive && !u.loaded && u.civ === 0 && !u.captive)
            const hostile = gs.units.find((u) => u.alive && !u.loaded && u.c === c && u.r === r && atWar(gs, 0, u.civ))
            const tl = gs.tiles[r * CFG.W + c]
            const campHit = tl.camp >= 0 && gs.camps[tl.camp] && gs.camps[tl.camp].alive
            const cityHit = tl.city >= 0 && gs.cities[tl.city].alive && atWar(gs, 0, gs.cities[tl.city].civ)
            if (sel && sel.naval && sel.cargo && sel.cargo.length && tl.terr >= T.GRASS && tl.terr <= T.HILLS) {
                const why = canLand(gs, sel, c, r)
                if (why === true) { pending = { land: [c, r] }; audioController.playTone(260, 0.04, 'triangle', 0.05); return }
                say(String(why).toUpperCase()); audioController.playTone(120, 0.05, 'square', 0.04); return
            }
            if (sel && sel.moves > 0 && sel.str > 0) {
                const d = hexDist([sel.c, sel.r], [c, r])
                if (cityHit && sel.naval) { say('PORTS YIELD TO LAND FORCES — BRING LEGIONS'); audioController.playTone(120, 0.06, 'square', 0.04); return }
                if (hostile && sel.naval && !hostile.naval) { say('THE TRIREME RULES THE SEA — ONLY SHIPS FIGHT SHIPS'); audioController.playTone(120, 0.06, 'square', 0.04); return }
                if ((hostile || campHit || cityHit) && d >= 1 && d <= Math.max(1, UNIT[sel.kind].range)) {
                    // #13343: the forecast before the commit. The first tap arms
                    // and shows the odds (toast + armed banner); a second tap on
                    // the same target strikes. The DEV attack hook writes pending
                    // directly, so the harness and the autopilot never see this beat.
                    if (reArm) {
                        pending = { attack: [c, r] }
                        audioController.playTone(hostile || cityHit ? 180 : 260, 0.05, 'square', 0.05)
                        return
                    }
                    const f = forecastAttack(gs, sel, c, r)
                    if (f.legal) {
                        attackPreview = [c, r]
                        say(`${forecastLine(f)} — TAP AGAIN TO STRIKE`)
                        audioController.playTone(330, 0.05, 'sine', 0.05)
                    } else { say('NO STRIKE FROM HERE'); audioController.playTone(120, 0.05, 'square', 0.04) }
                    return
                }
            }
            if (hostile) { say(hostile.civ === BARB ? 'BARBARIANS! ATTACK WITH A UNIT IN RANGE' : 'AT WAR — ATTACK WITH A UNIT IN RANGE'); audioController.playTone(120, 0.06, 'square', 0.04); return }
            if (campHit) { say('RANGE THE CAMP (ADJACENT OR ARCHER)'); audioController.playTone(120, 0.05, 'square', 0.04); return }
            if (sel && sel.moves > 0) { const ok = findPath(gs, sel, c, r); if (ok && ok.length) { pending = { move: [c, r] }; audioController.playTone(300, 0.02, 'sine', 0.03) } else audioController.playTone(120, 0.05, 'square', 0.04) }
        }
        const doSettle = () => {
            const any = gs.units.find((u) => u.id === gs.selected && u.alive && u.civ === 0)
            if (!any) { say('SELECT A UNIT'); return }
            if (any.kind === 'SETTLER') {
                const why = canFound(gs, 0, any.c, any.r, any)
                if (why === true) { pending = { found: true }; return }
                if (canEmbark(gs, any) !== true) { say(why === 'too close to a city' ? 'TOO CLOSE TO A CITY' : why === 'water or mountain' ? 'CANNOT SETTLE THERE' : 'CANNOT SETTLE'); audioController.playTone(110, 0.08, 'square', 0.05); return }
            }
            const whyE = canEmbark(gs, any)
            if (whyE === true) { pending = { ...pending, embark: true }; say(`${any.kind} EMBARKS`); audioController.playSweep(294, 196, 0.22, 'triangle', 0.05); return }
            say(String(whyE).toUpperCase()); audioController.playTone(110, 0.08, 'square', 0.05)
        }
        const doLand = () => {
            const sel = gs.units.find((u) => u.id === gs.selected && u.alive && !u.loaded && u.civ === 0)
            if (!sel || !sel.naval || !sel.cargo || !sel.cargo.length) { say('SELECT A GALLEON WITH CARGO'); audioController.playTone(110, 0.07, 'square', 0.05); return }
            const spots = neighbors(sel.c, sel.r).filter(([c, r]) => { const tl = gs.tiles[r * CFG.W + c]; return tl.terr >= T.GRASS && tl.terr <= T.HILLS })
            const open = spots.find(([c, r]) => canLand(gs, sel, c, r) === true)
            if (open) { pending = { land: [open[0], open[1]] }; audioController.playTone(260, 0.04, 'triangle', 0.05); return }
            say('NO BEACH IN REACH'); audioController.playTone(120, 0.05, 'square', 0.04)
        }
        const endTurn = () => { attackPreview = null; ransomArm = null; pending = { ...pending, endTurn: true }; audioController.playTone(200, 0.05, 'sine', 0.04) }   // #13343: the world turns — an armed read is stale

        const refreshPanel = () => {
            const R = gs.tech[0]
            setPanel({
                rows: TECH_IDS.map((id) => ({ id, name: TECH[id].name, era: TECH[id].era, cost: TECH[id].cost, effect: TECH[id].effect, prereq: TECH[id].prereq.map((p) => TECH[p].name), known: !!R.known[id], current: R.research === id, can: !R.known[id] && TECH[id].prereq.every((p) => R.known[p]) })),
                research: R.research, prog: Math.floor(R.prog),
                ai: CIVS.filter((c) => !c.barb && c.id !== 0).map((c) => ({ name: c.name, n: Object.keys(gs.tech[c.id].known).length })),
            })
        }
        // #11705: one panel at a time. Opening a panel silently closes the
        // others — the README "Panels stack" gap: the old model left the first
        // panel open and DOM order (not open order) decided who drew in front,
        // so BUILD covered POLICY entirely. The toggles play their own tone;
        // this helper must not stack seven close tones under the open tone.
        const PANEL_SLOTS = [
            [panelOpenRef, setPanelOpen], [wOpenRef, setWOpen], [pOpenRef, setPOpen],
            [uOpenRef, setUOpen], [gOpenRef, setGOpen], [dOpenRef, setDOpen],
            [bOpenRef, setBOpen], [vOpenRef, setVOpen],
        ]
        const closeOtherPanels = (keepRef) => {
            for (const [ref, set] of PANEL_SLOTS) if (ref !== keepRef && ref.current) { ref.current = false; set(false) }
        }
        const closePanel = () => { panelOpenRef.current = false; setPanelOpen(false); audioController.playTone(240, 0.04, 'sine', 0.04) }
        const togglePanel = () => {
            closeOtherPanels(panelOpenRef)
            panelOpenRef.current = !panelOpenRef.current
            setPanelOpen(panelOpenRef.current)
            if (panelOpenRef.current) refreshPanel()
            audioController.playTone(panelOpenRef.current ? 560 : 240, 0.04, 'sine', 0.04)
        }
        const pickResearch = (id) => {
            const R = gs.tech[0]
            if (R.known[id]) { audioController.playTone(320, 0.03, 'sine', 0.03); return }
            const missing = TECH[id].prereq.filter((p) => !R.known[p])
            if (missing.length) { say('REQUIRES ' + missing.map((p) => TECH[p].name.toUpperCase()).join(' + ')); audioController.playTone(110, 0.08, 'square', 0.05); return }
            pending = { ...pending, research: id }
            closePanel()
            audioController.playSweep(420, 620, 0.18, 'sine', 0.05)
        }
        const researchNext = () => {
            const av = availableTechs(gs, 0)
            for (const id of RESEARCH_ORDER) if (av.includes(id)) { pickResearch(id); return }
            if (!av.length) say('EVERY KNOWN TECH IS LEARNED')
        }
        const refreshWPanel = () => {
            const w = gs.units.find((u) => u.id === gs.selected && u.alive && u.civ === 0 && u.kind === 'WORKER')
            if (!w) { setWpanel(null); return }
            const tl = gs.tiles[w.r * CFG.W + w.c]
            const terrName = TERR_NAMES[tl.terr]
            // #11679: the worker's tile reports its yields — the same numbers
            // the hover tip and the board badges carry (workedTileYield)
            const y = workedTileYield(gs, w.r * CFG.W + w.c, 0)
            setWpanel({
                at: `${w.c},${w.r}`, terr: terrName + (tl.river ? ' · river' : '') + (tl.forest ? ' · forest' : ''),
                y: { f: y.f, p: y.p, g: y.g },
                owned: tl.owner === 0, city: tl.city >= 0, imp: tl.imp || (tl.road ? 'ROAD' : null),
                build: tl.build ? { kind: tl.build.kind, left: tl.build.left } : null,
                res: tl.res >= 0 && resRevealed(gs, 0, w.r * CFG.W + w.c) ? RES[RES_IDS[tl.res]].name : null,
                rows: IMP_IDS.map((k) => ({ k, name: IMP[k].name, tech: IMP[k].tech ? TECH[IMP[k].tech].name : null, turns: IMP[k].turns, why: canImprove(gs, 0, w, k) })),
            })
        }
        const closeWPanel = () => { wOpenRef.current = false; setWOpen(false); audioController.playTone(240, 0.04, 'sine', 0.04) }
        const toggleWPanel = () => {
            const w = gs.units.find((u) => u.id === gs.selected && u.alive && u.civ === 0 && u.kind === 'WORKER')
            if (!w && !wOpenRef.current) { say('SELECT A WORKER FIRST'); audioController.playTone(110, 0.07, 'square', 0.05); return }
            closeOtherPanels(wOpenRef)
            wOpenRef.current = !wOpenRef.current
            setWOpen(wOpenRef.current)
            if (wOpenRef.current) refreshWPanel()
            audioController.playTone(wOpenRef.current ? 480 : 240, 0.04, 'sine', 0.04)
        }
        const pickImprove = (kind) => {
            const w = gs.units.find((u) => u.id === gs.selected && u.alive && u.civ === 0 && u.kind === 'WORKER')
            if (!w) { say('SELECT A WORKER'); audioController.playTone(110, 0.07, 'square', 0.05); return }
            const why = canImprove(gs, 0, w, kind)
            if (why !== true) { say(why.toUpperCase()); audioController.playTone(110, 0.08, 'square', 0.05); return }
            pending = { ...pending, improve: kind }
            closeWPanel()
            audioController.playSweep(300, 480, 0.16, 'triangle', 0.05)
        }
        const refreshPPanel = () => {
            setPpanel({
                pool: Math.floor(gs.civs[0].culture || 0),
                mood: happinessOf(gs, 0),
                branches: BRANCHES.map((b) => ({
                    b,
                    rows: POLICY_IDS.filter((id) => POLICY[id].branch === b).map((id) => ({
                        id, name: POLICY[id].name, cost: POLICY[id].cost, effect: POLICY[id].effect,
                        adopted: hasPolicy(gs, 0, id), why: canAdopt(gs, 0, id),
                    })),
                })),
                ai: CIVS.filter((c) => !c.barb && c.id !== 0).map((c) => ({ name: c.name, n: POLICY_IDS.filter((id) => hasPolicy(gs, c.id, id)).length })),
            })
        }
        const closePPanel = () => { pOpenRef.current = false; setPOpen(false); audioController.playTone(240, 0.04, 'sine', 0.04) }
        const togglePPanel = () => {
            closeOtherPanels(pOpenRef)
            pOpenRef.current = !pOpenRef.current
            setPOpen(pOpenRef.current)
            if (pOpenRef.current) refreshPPanel()
            audioController.playTone(pOpenRef.current ? 620 : 240, 0.04, 'sine', 0.04)
        }
        const pickPolicy = (id) => {
            const why = canAdopt(gs, 0, id)
            if (why !== true) { say(why.toUpperCase()); audioController.playTone(110, 0.08, 'square', 0.05); return }
            pending = { ...pending, policy: id }
            closePPanel()
            audioController.playSweep(440, 880, 0.22, 'sine', 0.05)
        }
        const refreshUPanel = () => {
            const cap = gs.cities.find((c) => c.civ === 0 && c.alive)
            setUpanel({
                rows: WONDER_IDS.map((id) => ({
                    id, name: WONDER[id].name, tech: TECH[WONDER[id].tech].name, cost: WONDER[id].cost, effect: WONDER[id].effect,
                    by: gs.wonders[id] != null ? CIVS[gs.wonders[id]].name : null, mine: gs.wonders[id] === 0,
                    why: canBuildWonder(gs, 0, id),
                    queued: !!(cap && cap.queue && cap.queue.includes(id)),
                    prog: cap && cap.queue && cap.queue[0] === id ? Math.floor(cap.buildP || 0) : 0,
                })),
                mineN: WONDER_IDS.filter((id) => gs.wonders[id] === 0).length,
                ai: CIVS.filter((c) => !c.barb && c.id !== 0).map((c) => ({ name: c.name, n: WONDER_IDS.filter((id) => gs.wonders[id] === c.id).length })),
            })
        }
        const closeUPanel = () => { uOpenRef.current = false; setUOpen(false); audioController.playTone(240, 0.04, 'sine', 0.04) }
        const toggleUPanel = () => {
            closeOtherPanels(uOpenRef)
            uOpenRef.current = !uOpenRef.current
            setUOpen(uOpenRef.current)
            if (uOpenRef.current) refreshUPanel()
            audioController.playTone(uOpenRef.current ? 500 : 240, 0.04, 'sine', 0.04)
        }
        const pickWonder = (id) => {
            const why = canBuildWonder(gs, 0, id)
            if (why !== true) { say(why.toUpperCase()); audioController.playTone(110, 0.08, 'square', 0.05); return }
            const cap = gs.cities.find((c) => c.civ === 0 && c.alive)
            if (!cap) { say('FOUND A CITY FIRST'); audioController.playTone(110, 0.07, 'square', 0.05); return }
            if (cap.queue.includes(id)) { say(`${WONDER[id].name.toUpperCase()} IS ALREADY QUEUED`); return }
            pending = { ...pending, queue: id }
            closeUPanel()
            audioController.playSweep(330, 560, 0.2, 'triangle', 0.05)
        }
        const refreshGPanel = () => {
            const G = gs.gp[0]
            setGpanel({
                gold: gs.civs[0].gold,
                rows: GP_TYPES.map((t) => ({
                    t, name: GP[t].name, icon: GP[t].icon, effect: GP[t].effect,
                    pts: Math.floor(G.pts[t]), need: gpThreshold(gs, 0, t), held: G.held[t], ready: gpReady(gs, 0, t),
                    cost: gpCost(gs, 0, t), recruitWhy: canRecruit(gs, 0, t), useWhy: canUseGP(gs, 0, t),
                })),
            })
        }
        const closeGPanel = () => { gOpenRef.current = false; setGOpen(false); audioController.playTone(240, 0.04, 'sine', 0.04) }
        const toggleGPanel = () => {
            closeOtherPanels(gOpenRef)
            gOpenRef.current = !gOpenRef.current
            setGOpen(gOpenRef.current)
            if (gOpenRef.current) refreshGPanel()
            audioController.playTone(gOpenRef.current ? 700 : 240, 0.04, 'sine', 0.04)
        }
        const pickRecruit = (t) => {
            const why = canRecruit(gs, 0, t)
            if (why !== true) { say(why.toUpperCase()); audioController.playTone(110, 0.08, 'square', 0.05); return }
            pending = { ...pending, recruit: t }
            audioController.playSweep(440, 660, 0.18, 'sine', 0.05)
        }
        const pickUseGP = (t) => {
            const why = canUseGP(gs, 0, t)
            if (why !== true) { say(why.toUpperCase()); audioController.playTone(110, 0.08, 'square', 0.05); return }
            pending = { ...pending, useGP: { kind: t } }
            closeGPanel()
            audioController.playSweep(523, 1046, 0.24, 'triangle', 0.06)
        }
        const refreshDPanel = () => {
            setDpanel({
                gold: gs.civs[0].gold,
                rivals: CIVS.filter((c) => !c.barb && !c.cs && c.id !== 0).map((c) => ({
                    id: c.id, name: c.name, hex: c.hex,
                    war: atWar(gs, 0, c.id),
                    trade: !!gs.trade[Math.min(0, c.id) + '-' + Math.max(0, c.id)],
                    declareWhy: canDeclareWar(gs, 0, c.id),
                    peaceWhy: canMakePeace(gs, 0, c.id),
                    tradeWhy: canTrade(gs, 0, c.id),
                })),
                states: CIVS.filter((c) => c.cs).map((c) => {
                    const info = csInfo(gs, 0, c.id)
                    const alive = gs.civs[c.id].alive
                    return {
                        id: c.id, name: c.name, hex: c.hex, desc: c.allyDesc, alive,
                        met: !!(info && info.met), ally: !!(info && info.ally),
                        influence: info ? info.influence : 0,
                        giftWhy: canGift(gs, 0, c.id),
                    }
                }),
                pacts: Object.keys(gs.trade).filter((k) => gs.trade[k]).length,
            })
        }
        const closeDPanel = () => { dOpenRef.current = false; setDOpen(false); audioController.playTone(240, 0.04, 'sine', 0.04) }
        const toggleDPanel = () => {
            closeOtherPanels(dOpenRef)
            dOpenRef.current = !dOpenRef.current
            setDOpen(dOpenRef.current)
            if (dOpenRef.current) refreshDPanel()
            audioController.playTone(dOpenRef.current ? 392 : 240, 0.04, 'sine', 0.04)
        }
        const pickDeclare = (id) => {
            const why = canDeclareWar(gs, 0, id)
            if (why !== true) { say(why.toUpperCase()); audioController.playTone(110, 0.08, 'square', 0.05); return }
            pending = { ...pending, declare: id }
            closeDPanel()
            audioController.playSweep(330, 130, 0.35, 'sawtooth', 0.06)
        }
        const pickPeace = (id) => {
            const why = canMakePeace(gs, 0, id)
            if (why !== true) { say(why.toUpperCase()); audioController.playTone(110, 0.08, 'square', 0.05); return }
            pending = { ...pending, peace: id }
            refreshDPanel()
            audioController.playSweep(392, 587, 0.25, 'triangle', 0.05)
        }
        const pickTrade = (id) => {
            const why = canTrade(gs, 0, id)
            if (why !== true) { say(why.toUpperCase()); audioController.playTone(110, 0.08, 'square', 0.05); return }
            pending = { ...pending, trade: id }
            refreshDPanel()
            audioController.playSweep(494, 740, 0.22, 'triangle', 0.05)
        }
        const pickGift = (id) => {
            const why = canGift(gs, 0, id)
            if (why !== true) { say(why.toUpperCase()); audioController.playTone(110, 0.08, 'square', 0.05); return }
            pending = { ...pending, gift: id }
            refreshDPanel()
            audioController.playTone(587, 0.08, 'triangle', 0.05)
        }
        // #2077: the yards — weld a named plate at the chosen city (any still-missing
        // plate, any city, one plate at a time per city; parallel cities weld in parallel)
        const pickPlate = (pid) => {
            const kind = 'ARK_' + pid
            const why = queueDeny(gs, 0, kind)
            if (why) { say(String(why).toUpperCase()); audioController.playTone(110, 0.08, 'square', 0.05); return }
            const ys = gs.cities.filter((c) => c.alive && c.civ === 0)
            if (!ys.length) { say('FOUND A CITY FIRST'); audioController.playTone(110, 0.08, 'square', 0.05); return }
            const city = ys.find((c) => c.id === yardCity) || ys[0]
            if (city.queue.length >= 3) { say(`${String(city.name).toUpperCase()}'S YARD IS FULL`); audioController.playTone(110, 0.08, 'square', 0.05); return }
            pending = { ...pending, queue: kind, city: city.id }
            say(`⚒ ${pid} → ${String(city.name).toUpperCase()}`)
            refreshVPanel()
            audioController.playTone(330, 0.04, 'triangle', 0.05)
        }
        const cycleYard = (d) => {
            const ys = gs.cities.filter((c) => c.alive && c.civ === 0)
            if (!ys.length) return
            const i = Math.max(0, ys.findIndex((c) => c.id === yardCity))
            yardCity = ys[(i + d + ys.length) % ys.length].id
            refreshVPanel()
            if (bOpenRef.current) refreshBPanel()
            audioController.playTone(300, 0.03, 'sine', 0.04)
        }
        // #2671 BUILD — the city lot. Five named buildings ride the yard of the
        // ordered city (the same ◀▶ selector the Ark plates use): every city may
        // raise each once, one project at a time, and a captured city keeps what
        // stands. Costs are arcade shields banked at the yard, as with plates.
        const refreshBPanel = () => {
            const ys = gs.cities.filter((c) => c.alive && c.civ === 0)
            if (!ys.some((c) => c.id === yardCity)) yardCity = ys.length ? ys[0].id : -1
            const yc = ys.find((c) => c.id === yardCity) || null
            if (!yc) { setBpanel(null); return }
            setBpanel({
                yardName: String(yc.name).toUpperCase(),
                capital: !!yc.capital,
                queue: [...(yc.queue || [])],
                size: yc.size,
                rows: BUILDING_IDS.map((id) => ({
                    id, name: BUILDINGS[id].name, cost: BUILDINGS[id].cost, effect: BUILDINGS[id].effect,
                    tech: TECH[BUILDINGS[id].tech].name,
                    why: bldDeny(gs, yc, 'BLD_' + id),
                    queued: (yc.queue || []).includes('BLD_' + id),
                    built: !!(yc.bld && yc.bld[id]),
                    prog: (yc.queue || [])[0] === 'BLD_' + id ? Math.floor(yc.buildP || 0) : 0,
                })),
            })
        }
        const pickBuilding = (bid) => {
            const kind = 'BLD_' + bid
            const ys = gs.cities.filter((c) => c.alive && c.civ === 0)
            if (!ys.length) { say('FOUND A CITY FIRST'); audioController.playTone(110, 0.08, 'square', 0.05); return }
            const city = ys.find((c) => c.id === yardCity) || ys[0]
            const why = queueDeny(gs, 0, kind) || bldDeny(gs, city, kind)
            if (why) { say(String(why).toUpperCase()); audioController.playTone(110, 0.08, 'square', 0.05); return }
            if (city.queue.length >= 3) { say(`${String(city.name).toUpperCase()}'S YARD IS FULL`); audioController.playTone(110, 0.08, 'square', 0.05); return }
            pending = { ...pending, queue: kind, city: city.id }
            say(`🏗 ${BUILDINGS[bid].name.toUpperCase()} → ${String(city.name).toUpperCase()}`)
            refreshBPanel()
            audioController.playTone(330, 0.04, 'triangle', 0.05)
        }
        const closeBPanel = () => { bOpenRef.current = false; setBOpen(false); audioController.playTone(240, 0.04, 'sine', 0.04) }
        const toggleBPanel = () => {
            closeOtherPanels(bOpenRef)
            bOpenRef.current = !bOpenRef.current
            setBOpen(bOpenRef.current)
            if (bOpenRef.current) refreshBPanel()
            audioController.playTone(bOpenRef.current ? 470 : 240, 0.04, 'sine', 0.04)
        }
        const refreshVPanel = () => {
            const taken = [1, 2, 3].filter((i) => { const oc = gs.origCapOf[i] != null ? gs.cities[gs.origCapOf[i]] : null; return oc ? oc.civ !== i : !gs.civs[i].alive }).length
            const cult = Math.floor(gs.civs[0].cultureEarned || 0)
            const tour = Math.floor(gs.civs[0].tourism || 0)
            setVpanel({
                turn: gs.turn,
                taken,
                ark: Math.floor(gs.ark[0]), needArk: CFG.arkShields, space: hasTech(gs, 0, 'SPACEFLIGHT'),
                parts: arkPartsOf(gs, 0).map((p) => ({ id: p.id, name: p.name, cost: p.cost, funded: p.funded, done: p.done })),
                partsDone: arkPartsDone(gs, 0),
                yardName: (() => { const ys = gs.cities.filter((c) => c.alive && c.civ === 0); if (!ys.some((c) => c.id === yardCity)) yardCity = ys.length ? ys[0].id : -1; const yc = ys.find((c) => c.id === yardCity); return yc ? String(yc.name).toUpperCase() : '—' })(),
                queuedPlates: gs.cities.filter((c) => c.alive && c.civ === 0).flatMap((c) => (c.queue || []).filter((k) => arkKind(k)).map((k) => k.slice(4))),
                cult, needCult: CFG.cultureWin,
                tour, needTour: CFG.tourismWin,
                lead: [1, 2, 3].every((i) => !gs.civs[i].alive || cultureBeats(gs, 0, i)),
                size: capSize(), goal: GOAL,
                rivals: CIVS.filter((c) => !c.barb && !c.cs && c.id !== 0).map((c) => ({
                    id: c.id, name: c.name, hex: c.hex, alive: gs.civs[c.id].alive,
                    vassal: gs.civs[c.id].vassal,
                    origFall: (() => { const oc = gs.origCapOf[c.id]; const ct = oc != null ? gs.cities[oc] : null; return ct ? ct.civ !== c.id : !gs.civs[c.id].alive })(),
                    caps: gs.cities.some((ct) => ct.alive && ct.civ === c.id && ct.capital),
                    space: hasTech(gs, c.id, 'SPACEFLIGHT'), ark: Math.floor(gs.ark[c.id]), partsDone: arkPartsDone(gs, c.id),
                    tour: Math.floor(gs.civs[c.id].tourism || 0),
                    cult: Math.floor(gs.civs[c.id].cultureEarned || 0),
                    mult: eraCurve(gs.civs[0].era, gs.civs[c.id].era),
                    back: eraCurve(gs.civs[c.id].era, gs.civs[0].era),
                })),
            })
        }
        const closeVPanel = () => { vOpenRef.current = false; setVOpen(false); audioController.playTone(240, 0.04, 'sine', 0.04) }
        const toggleVPanel = () => {
            closeOtherPanels(vOpenRef)
            vOpenRef.current = !vOpenRef.current
            setVOpen(vOpenRef.current)
            if (vOpenRef.current) refreshVPanel()
            audioController.playTone(vOpenRef.current ? 330 : 240, 0.05, 'triangle', 0.05)
        }
        actRef.current = { togglePanel, closePanel, pickResearch, toggleWPanel, closeWPanel, pickImprove, togglePPanel, closePPanel, pickPolicy, toggleUPanel, closeUPanel, pickWonder, toggleGPanel, closeGPanel, pickRecruit, pickUseGP, toggleDPanel, closeDPanel, pickDeclare, pickPeace, pickTrade, pickGift, pickPlate, cycleYard, pickBuilding, toggleBPanel, closeBPanel, toggleVPanel, closeVPanel, recenter, chooseKneel }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter', 'Home'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (pausedRef.current) return
            // #1637 WATCH: Y seats the witness brain civcheck replays (expand,
            // defend the frontier, burn camps, end turn); any driving input takes over.
            if (isWatchKey(e)) {
                if (screenRef.current === 'play') { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (e.code === 'Space' || e.code === 'Enter') { endTurn(); return }
            if (e.code === 'KeyE' || e.code === 'KeyB') { doSettle(); return }
            if (e.code === 'Digit1') { pending = { ...pending, queue: 'WARRIOR' }; audioController.playTone(330, 0.03, 'sine', 0.03); return }
            if (e.code === 'Digit2') { pending = { ...pending, queue: 'ARCHER' }; audioController.playTone(370, 0.03, 'sine', 0.03); return }
            if (e.code === 'Digit3') { pending = { ...pending, queue: 'SETTLER' }; audioController.playTone(290, 0.03, 'sine', 0.03); return }
            if (e.code === 'Digit4') { pending = { ...pending, queue: 'WORKER' }; audioController.playTone(250, 0.03, 'sine', 0.03); return }
            if (e.code === 'KeyC') { pending = { ...pending, queue: 'CATAPULT' }; audioController.playTone(250, 0.03, 'sine', 0.03); return }
            if (e.code === 'KeyV') { pending = { ...pending, queue: 'LEGION' }; audioController.playTone(210, 0.03, 'square', 0.03); return }
            if (e.code === 'KeyH') { pending = { ...pending, queue: 'CHARIOT' }; audioController.playTone(270, 0.03, 'triangle', 0.03); return }
            if (e.code === 'KeyN') { pending = { ...pending, queue: 'GALLEY' }; audioController.playTone(230, 0.03, 'sine', 0.03); return }
            if (e.code === 'KeyK') { pending = { ...pending, queue: 'MUSKET' }; audioController.playTone(190, 0.03, 'square', 0.03); return }
            if (e.code === 'KeyL') { pending = { ...pending, queue: 'GALLEON' }; audioController.playTone(250, 0.03, 'sine', 0.03); return }
            if (e.code === 'KeyJ') { doLand(); return }
            if (e.code === 'KeyT') { if (screenRef.current === 'play') togglePanel(); return }
            if (e.code === 'KeyR') { if (screenRef.current === 'play') researchNext(); return }
            if (e.code === 'KeyQ') {   // #2077: weld the next missing plate at the chosen yard
                if (screenRef.current !== 'play') return
                if (!hasTech(gs, 0, 'SPACEFLIGHT')) { say('SPACEFLIGHT COMES FIRST'); audioController.playTone(110, 0.08, 'square', 0.05); return }
                const np = ARK_PARTS.find((pp) => canQueue(gs, 0, 'ARK_' + pp.id) === true)
                if (!np) { say('THE HULL IS COMPLETE — END THE TURN'); audioController.playSweep(392, 784, 0.3, 'triangle', 0.05); return }
                pickPlate(np.id); return
            }
            if (e.code === 'KeyW') { if (screenRef.current === 'play') toggleWPanel(); return }
            if (e.code === 'KeyP') { if (screenRef.current === 'play') togglePPanel(); return }
            if (e.code === 'KeyU') { if (screenRef.current === 'play') toggleUPanel(); return }
            if (e.code === 'KeyA') { if (screenRef.current === 'play') toggleBPanel(); return }
            if (e.code === 'KeyG') { if (screenRef.current === 'play') toggleGPanel(); return }
            if (e.code === 'KeyD') { if (screenRef.current === 'play') toggleDPanel(); return }
            if (e.code === 'KeyI') { if (screenRef.current === 'play') toggleVPanel(); return } // #1637: VICTORY panel moved Y -> I (Y is the WATCH key everywhere)
            if (e.code === 'KeyF') { if (screenRef.current === 'play') pickImprove('FARM'); return }
            if (e.code === 'KeyM') { if (screenRef.current === 'play') pickImprove('MINE'); return }
            if (e.code === 'KeyO') { if (screenRef.current === 'play') pickImprove('ROAD'); return }
            if (e.code === 'Escape') { if (panelOpenRef.current) closePanel(); if (wOpenRef.current) closeWPanel(); if (pOpenRef.current) closePPanel(); if (uOpenRef.current) closeUPanel(); if (bOpenRef.current) closeBPanel(); if (gOpenRef.current) closeGPanel(); if (dOpenRef.current) closeDPanel(); if (vOpenRef.current) closeVPanel(); return } // #11705: BUILD joins the Escape sweep — it was the one panel Escape could not clear
            if (e.code === 'Home') { if (screenRef.current === 'play') recenter(); return }
            if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowDown') { held.add(e.code); return }
            if (e.code === 'Comma') { cam.az -= 0.12; return }
            if (e.code === 'Period') { cam.az += 0.12; return }
            if (e.code === 'BracketLeft') { cam.el = Math.min(1.4, cam.el + 0.06); return }
            if (e.code === 'BracketRight') { cam.el = Math.max(0.35, cam.el - 0.06); return }
        }
        const onWheel = (e) => { e.preventDefault && e.preventDefault(); cam.dist = Math.max(18, Math.min(90, cam.dist + (e.deltaY > 0 ? 4 : -4))) }

        const ptrs = new Map()
        const held = new Set()
        let drag = null, pinch = null
        // #11679: the mouse's last position + whether it sits on the map — the
        // hover readout reads these in paint(), throttled to the frame rate
        let mouseX = 0, mouseY = 0, mouseOn = false, hoverTile = -1
        let edgeX = 0, edgeY = 0, edgeOn = false
        let hintFound = false, hintBuilt = false, hintEnded = false, startTurnRef = 1
        const noCtx = (e) => e.preventDefault()
        const onPointerDown = (e) => {
            ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
            edgeOn = false
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (ptrs.size === 2) { drag = null; const [a, b] = [...ptrs.values()]; pinch = { d: Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)), dist: cam.dist, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, az: cam.az, el: cam.el }; return }
            drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, az: cam.az, el: cam.el, btn: e.button, tx: cam.tx, tz: cam.tz }
        }
        const onPointerMove = (e) => {
            if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
            // #11679: track the mouse for the hover readout — UI overlays and
            // touch pointers never arm it (e.target === canvas is the gate)
            mouseX = e.clientX; mouseY = e.clientY
            mouseOn = e.pointerType === 'mouse' && e.target === canvas && screenRef.current === 'play'
            edgeX = e.clientX <= 24 ? -1 : e.clientX >= window.innerWidth - 24 ? 1 : 0
            edgeY = e.clientY <= 24 ? -1 : e.clientY >= window.innerHeight - 24 ? 1 : 0
            edgeOn = screenRef.current === 'play' && !pausedRef.current && !panelOpenRef.current && !wOpenRef.current && !pOpenRef.current && !uOpenRef.current && !gOpenRef.current && !dOpenRef.current && !vOpenRef.current && e.target === canvas && (edgeX !== 0 || edgeY !== 0)
            if (pinch && ptrs.size >= 2) {
                const [a, b] = [...ptrs.values()]
                const d = Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
                cam.dist = Math.max(18, Math.min(90, pinch.dist * pinch.d / d))
                cam.az = pinch.az - (mx - pinch.mx) * 0.006
                cam.el = Math.max(0.35, Math.min(1.4, pinch.el + (my - pinch.my) * 0.004))
                return
            }
            if (!drag) return
            const dx = e.clientX - drag.x, dy = e.clientY - drag.y
            drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy))
            if (drag.btn === 2) { cam.az = drag.az - dx * 0.006; cam.el = Math.max(0.35, Math.min(1.4, drag.el + dy * 0.004)) }
            else panScreen(dx, dy, cam.dist / 400)
        }
        const onPointerUp = (e) => {
            ptrs.delete(e.pointerId)
            if (pinch) { if (ptrs.size < 2) pinch = null; drag = null; edgeOn = false; return }
            if (!drag) return
            if (drag.moved < 8 && drag.btn === 0 && screenRef.current === 'play') { if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() } const t = pickTile(e.clientX, e.clientY); if (t) clickTile(t.c, t.r) } // #1637 a tile tap is you driving
            drag = null
        }
        const onPointerLeave = () => { edgeOn = false; held.clear(); drag = null; pinch = null; ptrs.clear(); mouseOn = false }   // #11679: leaving the window clears the hover readout
        const onKeyUp = (e) => held.delete(e.code)

        const startPlay = (seed = seedFromQuery() ?? 1) => {
            gs = newGame(seed, 0); view = reinitView(gs)
            const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
            if (s) { gs.selected = s.id; const w = view.hexToWorld(s.c, s.r); cam.tx = w.x; cam.tz = w.z; clampTgt() }
            pending = {}
            attackPreview = null   // #13343: a new empire arms nothing
            ransomArm = null   // #13369: and ransoms nothing
            watchingRef.current = false; setWatching(false) // #1637 a new empire starts in your hands
            kneelChoiceRef.current = null; setKneelChoice(null)   // #13240: a new empire inherits no kneel card — the old run's sword is spent
            hintFound = false; hintBuilt = false; hintEnded = false; startTurnRef = gs.turn
            setHelpOpen(true)
            setMode('play')
            say('FIND A SITE — PRESS E TO SETTLE YOUR CAPITAL')
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }

        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onKeyUp)
        window.addEventListener('wheel', onWheel, { passive: false })
        canvas.addEventListener('pointerdown', onPointerDown)
        window.addEventListener('pointermove', onPointerMove)
        window.addEventListener('pointerup', onPointerUp)
        canvas.addEventListener('contextmenu', noCtx)
        window.addEventListener('blur', onPointerLeave)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            renderer.setSize(r.width, r.height, false)
            camera.aspect = r.width / r.height
            camera.updateProjectionMatrix()
        }
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__civTest = {
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                watching: () => watchingRef.current, // #1637 watchcheck: is the witness brain running the empire?
                navalSupply: () => gs.units.filter((u) => u.alive && u.naval && !u.loaded).map((u) => ({ id: u.id, civ: u.civ, kind: u.kind, c: u.c, r: u.r, hp: u.hp, supplied: hullSupplied(gs, u) })), // #2065 supply lines readback
                supplyView: () => { // #2075 renderer readback: who wears the flare, wreck beats live, horizon tinted last frame
                    const o = { playerRingLit: [], enemyRingLit: 0, unsuppliedEnemyVisible: 0, wreck: 0, horizonPaint: view._horizonPaint || 0, toast: toastMsg }
                    for (const [id, m] of view.unitMeshes) {
                        const wr = m.userData.warnRing
                        if (!wr || !wr.visible || !m.visible) continue
                        const u = gs.units.find((x) => x.id === id && x.alive)
                        if (!u) continue
                        if (u.civ === 0) o.playerRingLit.push(id); else o.enemyRingLit++
                    }
                    o.unsuppliedEnemyVisible = gs.units.filter((u) => u.alive && u.naval && u.civ !== 0 && !hullSupplied(gs, u) && gs.visible[0][u.r * CFG.W + u.c]).length
                    for (const w of view.wreckPool) if (w.ttl > 0) o.wreck++
                    return o },
                probe: () => ({ screen: screenRef.current, tick: gs.tick, turn: gs.turn, phase: gs.phase, end: gs.end, why: gs.endWhy,
                    gold: gs.civs[0].gold, science: gs.civs[0].science, culture: gs.civs[0].culture || 0,
                    capitalSize: capSize(), playerCities: gs.cities.filter((c) => c.civ === 0 && c.alive).length, totalCities: gs.cities.filter((c) => c.alive).length,
                    selected: gs.selected, units0: gs.units.filter((u) => u.civ === 0 && u.alive).map((u) => ({ id: u.id, kind: u.kind, c: u.c, r: u.r, moves: u.moves, hp: u.hp })),
                    barbsVisible: gs.units.filter((u) => u.alive && u.civ === BARB && gs.visible[0][u.r * CFG.W + u.c]).length,
                    campsAlive: gs.camps.filter((c) => c.alive).length,
                    captives: gs.units.filter((u) => u.alive && u.captive).map((u) => ({ id: u.id, kind: u.kind, c: u.c, r: u.r, escorted: u.escorted, heldAt: u.heldAt })),   // #13369: the chains readback wars: Object.keys(gs.wars).length,
                    queue: gs.cities.filter((c) => c.civ === 0 && c.alive).map((c) => ({ id: c.id, name: c.name, queue: [...(c.queue || [])], p: Math.floor(c.buildP || 0), bld: { ...(c.bld || {}) } })),
                    tech: { known: TECH_IDS.filter((id) => hasTech(gs, 0, id)), research: gs.tech[0].research, prog: Math.floor(gs.tech[0].prog),
                        ai: CIVS.filter((c) => !c.barb && c.id !== 0).map((c) => ({ civ: c.id, name: c.name, n: Object.keys(gs.tech[c.id].known).length, researching: gs.tech[c.id].research })) },
                    workers: gs.units.filter((u) => u.alive && u.civ === 0 && u.kind === 'WORKER').map((u) => ({ id: u.id, c: u.c, r: u.r, busy: u.busy })),
                    land: { imps: gs.tiles.filter((t) => t.imp).length, roads: gs.tiles.filter((t) => t.road).length, connected: connectedResources(gs, 0), revealed: gs.tiles.filter((t, i) => resRevealed(gs, 0, i)).length },
                    happy: happinessOf(gs, 0), policies: POLICY_IDS.filter((id) => hasPolicy(gs, 0, id)), culturePool: Math.floor(gs.civs[0].culture || 0),
                    wonders: WONDER_IDS.filter((id) => gs.wonders[id] != null).map((id) => ({ id, by: gs.wonders[id] })),
                    world: { cities: CIVS.filter((c) => c.cs).map((c) => ({ id: c.id, name: c.name, alive: gs.civs[c.id].alive, c: gs.cities.find((ct) => ct.civ === c.id && ct.alive)?.c ?? -1, r: gs.cities.find((ct) => ct.civ === c.id && ct.alive)?.r ?? -1 })), rome: CS_IDS.map((id) => ({ cs: id, ...(csInfo(gs, 0, id) || { met: false, influence: 0, ally: false }) })), pacts: Object.keys(gs.trade).filter((k) => gs.trade[k]), wars: Object.keys(gs.wars), truce: Object.keys(gs.peaceTurn), naval: gs.units.filter((u) => u.alive && u.civ === 0 && u.naval).map((u) => ({ id: u.id, c: u.c, r: u.r, kind: u.kind, cargo: u.cargo ? u.cargo.length : 0 })), onboard: gs.units.filter((u) => u.alive && u.loaded).map((u) => ({ id: u.id, kind: u.kind, ship: u.loaded })), coastal: !!coastalCityOf(gs, 0) },
                    gp: GP_TYPES.map((t) => ({ t, pts: Math.floor(gs.gp[0].pts[t]), need: gpThreshold(gs, 0, t), held: gs.gp[0].held[t], ready: gpReady(gs, 0, t), cost: gpCost(gs, 0, t) })),
                    victory: { capsTaken: [1, 2, 3].filter((i) => { const oc = gs.origCapOf[i] != null ? gs.cities[gs.origCapOf[i]] : null; return oc ? oc.civ !== i : !gs.civs[i].alive }).length, ark: Math.floor(gs.ark[0]), needArk: CFG.arkShields, spaceflight: hasTech(gs, 0, 'SPACEFLIGHT'), parts: arkPartsOf(gs, 0).map((p) => ({ id: p.id, name: p.name, cost: p.cost, funded: p.funded, done: p.done })), partsDone: arkPartsDone(gs, 0), cultEarned: Math.floor(gs.civs[0].cultureEarned || 0), needCult: CFG.cultureWin, tourism: Math.floor(gs.civs[0].tourism || 0), needTourism: CFG.tourismWin, tourismLead: [1, 2, 3].every((i) => !gs.civs[i].alive || cultureBeats(gs, 0, i)), rivalArk: [1, 2, 3].map((i) => Math.floor(gs.ark[i])), rivalPartsDone: [1, 2, 3].map((i) => arkPartsDone(gs, i)), rivalTourism: [1, 2, 3].map((i) => Math.floor(gs.civs[i].tourism || 0)) },
                    late: { knownLate: ['EDUCATION', 'BANKING', 'GUNPOWDER', 'ASTRONOMY', 'STEAM_POWER', 'RAILROAD', 'INDUSTRIALIZATION', 'ELECTRICITY', 'SPACEFLIGHT'].filter((id) => hasTech(gs, 0, id)), muskets: gs.units.filter((u) => u.alive && u.civ === 0 && u.kind === 'MUSKET').length, galleons: gs.units.filter((u) => u.alive && u.civ === 0 && u.kind === 'GALLEON').length },
                    owned: gs.tiles.filter((t) => t.owner === 0).length,
                    explored0: countArr(gs.explored[0]),
                    camTgt: [cam.tx, cam.tz],
                    unitScreen: (() => { const u = gs.units.find((x) => x.id === gs.selected && x.alive && x.civ === 0 && !x.loaded) || gs.units.find((x) => x.alive && x.civ === 0); if (!u) return null; const w = view.hexToWorld(u.c, u.r); const v = new THREE.Vector3(w.x, 0.6, w.z).project(camera); const rc = canvas.getBoundingClientRect(); return [Math.round(((v.x + 1) / 2) * rc.width), Math.round(((1 - v.y) / 2) * rc.height)] })(),
                    capitalWorld: (() => { const c = gs.cities.find((x) => x.civ === 0 && x.alive); if (!c) return null; const w = view.hexToWorld(c.c, c.r); return [w.x, w.z] })(),
                    // #406 — the fog readback: the dimmest UNexplored tile's colour, straight from
                    // the instanced colour buffer the renderer wrote (not a racy pixel read). The
                    // old bug painted every unseen tile the near-black UNSEEN (rgb sum ~0.07); the
                    // dim world keeps the faintest ocean well above 0.10.
                    unseenMin: (() => { const a = view.hexes.instanceColor && view.hexes.instanceColor.array; if (!a) return null; let m = Infinity, n = 0; for (let i = 0; i < gs.tiles.length; i++) { if (gs.explored[0][i]) continue; const s = a[i * 3] + a[i * 3 + 1] + a[i * 3 + 2]; if (s < m) m = s; n++ } return n ? m : null })(),
                    // #4094 — the silhouette readback: the haze must sit BEHIND the
                    // world. When fog equalled the backdrop the continent dissolved
                    // into it past mid-map and the globe lost its outline.
                    // #4096 — the backdrop is a gradient + seeded-star texture, not a
                    // flat colour; report it as a texture marker rather than a hex.
                    sky: { fog: view.scene.fog ? view.scene.fog.color.getHex() : null, bg: view.scene.background ? (view.scene.background.isTexture ? 'texture' : view.scene.background.getHex()) : null, near: view.scene.fog ? view.scene.fog.near : null } }),
                start: startPlay, hash: () => stateHash(gs),                 select: (id) => { pending = { select: id } },
                ransom: (id) => { pending = { ...pending, ransom: id } },   // #13369: the treasury buys a held prisoner home
                recenter: () => recenter(),
                move: (c, r) => { pending = { move: [c, r] } }, settle: () => { pending = { found: true } }, endTurn: () => { pending = { endTurn: true } },
                attack: (c, r) => { pending = { ...pending, attack: [c, r] } }, queue: (k, city) => { pending = { ...pending, queue: k, ...(city != null ? { city } : {}) } },
                buildings: () => gs.cities.filter((c) => c.alive).map((c) => ({ id: c.id, civ: c.civ, name: c.name, capital: !!c.capital, size: c.size, bld: { ...(c.bld || {}) }, queue: [...(c.queue || [])], p: Math.floor(c.buildP || 0) })), // #2671 readback
                cityLabels: () => gs.cities.filter((c) => c.alive && gs.explored[0][c.r * CFG.W + c.c] && c.name).map((c) => ({ id: c.id, name: c.name, civ: c.civ, c: c.c, r: c.r })), // #11648 nameplate readback: every explored, named, living seat
                // #11679 the map's yield language: what the renderer drew, what
                // the sim says the worked set is, and the hover readout's text
                yieldGlyphs: () => { const out = []; view.yieldGroup.traverse((o) => { if (o.userData && o.userData.badge) out.push({ i: o.userData.i, kinds: o.userData.kinds }) }); return out },
                workedYields: () => [...workedYieldMap(gs)].map(([i, y]) => ({ i, f: y.f, p: y.p, g: y.g, city: gs.tiles[i].city >= 0, exp: !!gs.explored[0][i] })), // #11679 exp: the renderer's fog gate — the sim does not know about fog
                hover: () => { const el = hud.current.tip; return el && el.style.display !== 'none' ? { i: hoverTile, text: el.textContent } : null },
                hexColor: (i) => { const a = view.hexes.instanceColor && view.hexes.instanceColor.array; return a ? [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]] : null }, // #11679 the hover tint readback
                tileScreen: (i) => { const tl = gs.tiles[i]; if (!tl) return null; const w = view.hexToWorld(tl.c, tl.r); const v = new THREE.Vector3(w.x, (tl._h || 0.14) + 0.3, w.z).project(camera); const rc = canvas.getBoundingClientRect(); return [Math.round(((v.x + 1) / 2) * rc.width + rc.left), Math.round(((1 - v.y) / 2) * rc.height + rc.top)] }, // #11679 the tile's screen point — hover aims at it, not at a guessed screen centre
                building: (bid, city) => { pending = { ...pending, queue: 'BLD_' + bid, ...(city != null ? { city } : {}) } }, // #2671 order a building at a city
                research: (id) => { pending = { ...pending, research: id } }, learn: (id) => { grantTech(gs, 0, id) },
                improve: (kind) => { pending = { ...pending, improve: kind } },
                policy: (id) => { pending = { ...pending, policy: id } },
                recruit: (t) => { pending = { ...pending, recruit: t } },
                useGP: (kind) => { pending = { ...pending, useGP: { kind } } },
                declare: (civ) => { pending = { ...pending, declare: civ } },
                peace: (civ) => { pending = { ...pending, peace: civ } },
                trade: (civ) => { pending = { ...pending, trade: civ } },
                gift: (cs) => { pending = { ...pending, gift: cs } },
                embark: () => { pending = { ...pending, embark: true } },
                land: (c, r) => { pending = { ...pending, land: [c, r] } },
                auto: (turns = 100) => { let n = 0; while (!gs.end && n < turns * 400 && screenRef.current === 'play') { doSim(decide(gs)); n++ } return { end: gs.end, turns: gs.turn, size: capSize() } },
                turn: () => { const t0 = gs.turn; let n = 0; while (gs.turn === t0 && !gs.end && screenRef.current === 'play' && n++ < 800) doSim(decide(gs)); return { turn: gs.turn, end: gs.end, size: capSize() } },
                clock: (turns = 30, musketLine = 4) => {
                    // #375 item 5 — the board civclock measures: a live late game that cannot
                    // crown (the same crowns-off isolation §33 uses in Node) so t30+ with
                    // musket lines, wonders and a galleon keel can actually exist on screen.
                    CFG.cultureWin = 1e9; CFG.tourismWin = 1e9; CFG.arkShields = 1e9; CFG.capitalSizeToWin = 99; CFG.turnLimit = 999
                    let n = 0
                    while (gs.turn < turns && n++ < turns * 40 && screenRef.current === 'play') doSim(decide(gs))
                    for (const id of ['EDUCATION', 'BANKING', 'GUNPOWDER', 'ASTRONOMY', 'STEAM_POWER', 'RAILROAD', 'INDUSTRIALIZATION', 'ELECTRICITY']) grantTech(gs, 0, id)
                    for (let k = 0; k < musketLine; k++) { const t0 = gs.turn; doSim({ queue: 'MUSKET' }); while (gs.turn === t0 && n++ < 40000) doSim(decide(gs)) }
                    if (coastalCityOf(gs, 0)) { const t0 = gs.turn; doSim({ queue: 'GALLEON' }); while (gs.turn === t0 && n++ < 40000) doSim(decide(gs)) }
                    for (let k = 0; k < 2; k++) { const t0 = gs.turn; while (gs.turn === t0 && n++ < 40000) doSim(decide(gs)) }
                    return { turn: gs.turn, muskets: gs.units.filter((u) => u.alive && u.civ === 0 && u.kind === 'MUSKET').length,
                        galleons: gs.units.filter((u) => u.alive && u.civ === 0 && u.kind === 'GALLEON').length,
                        wonders: WONDER_IDS.filter((id) => gs.wonders[id] != null).length,
                        cities: gs.cities.filter((c) => c.alive).length, units: gs.units.filter((u) => u.alive).length, end: gs.end }
                },
                // #13314 proof: storm a rival's ORIGINAL capital by the book — declare
                // the war, whittle the seat with doAttack (the same storm civcheck §35
                // uses), then drain the events so the sword's card rises through the
                // real handleEvents path. Returns why-not when the realm cannot kneel.
                forceKneel: (civ = 1) => {
                    if (!gs || gs.end) return { ok: false, why: 'no live game' }
                    const old = gs.origCapOf[civ]
                    const city = old != null ? gs.cities[old] : null
                    if (!city || !city.alive || city.civ !== civ || !city.orig) return { ok: false, why: 'no living original capital' }
                    const holds = gs.cities.some((c) => c.alive && c.civ === civ && c.id !== city.id)
                    if (!holds) return { ok: false, why: 'the realm holds no second city to kneel for' }
                    if (gs.civs[civ].vassal != null || gs.civs[civ].fate != null) return { ok: false, why: 'that realm already knelt' }
                    if (!atWar(gs, 0, civ)) declareWar(gs, 0, civ)
                    const spot = neighbors(city.c, city.r).find(([c, r]) => c >= 0 && r >= 0 && c < CFG.W && r < CFG.H
                        && gs.tiles[r * CFG.W + c].terr >= T.GRASS && gs.tiles[r * CFG.W + c].terr !== T.MOUNTAIN)
                    if (!spot) return { ok: false, why: 'no land beside the seat' }
                    let guard = 0
                    while (city.alive && city.civ === civ && guard++ < 14) {
                        const u = spawnUnit(gs, 0, 'WARRIOR', spot[0], spot[1], { str: 30 })
                        u.moves = 9
                        if (!doAttack(gs, u, city.c, city.r)) break
                    }
                    if (city.alive && city.civ === civ) return { ok: false, why: 'the storm did not take the seat' }
                    handleEvents(gs.events.splice(0))
                    // NOTE: `old` is origCapOf's CITY index; the realm is `civ`.
                    return { ok: true, civ, capital: city.name, pending: gs.civs[civ].fate === 'pending' }
                },
                fates: () => gs.civs.map((c, i) => ({ i, alive: c.alive, vassal: c.vassal ?? null, fate: c.fate ?? null,
                    cities: gs.cities.filter((x) => x.alive && x.civ === i).length })),
            }
            mountDbg({
                title: 'CIVILIZATION V',
                getState: () => [
                    `TURN ${gs.turn}/${CFG.turnLimit}  phase ${gs.phase}  end ${gs.end || '-'} ${gs.endWhy || ''}`,
                    `ROME gold ${gs.civs[0].gold}  sci ${gs.civs[0].science}  culture ${gs.civs[0].culture || 0}  goal capital size ${capSize()}/${GOAL}`,
                    `player cities ${gs.cities.filter((c) => c.civ === 0 && c.alive).length}  total ${gs.cities.filter((c) => c.alive).length}  units0 ${gs.units.filter((u) => u.civ === 0 && u.alive).length}  vets ${gs.units.filter((u) => u.alive && u.civ === 0 && vetLevel(u) > 0).length}  explored ${countArr(gs.explored[0])}`,
                    `camps alive ${gs.camps.filter((c) => c.alive).length}/${gs.camps.length}  wars ${Object.keys(gs.wars).length}  barbs alive ${gs.units.filter((u) => u.alive && u.civ === BARB).length}  queue ${JSON.stringify((gs.cities.find((c) => c.civ === 0 && c.alive) || { queue: [] }).queue)}`,
                    `research ${gs.tech[0].research ? TECH[gs.tech[0].research].name + ' ' + Math.floor(gs.tech[0].prog) + '/' + TECH[gs.tech[0].research].cost : 'idle'}  known ${TECH_IDS.filter((id) => hasTech(gs, 0, id)).length}/${TECH_IDS.length}  ai ${CIVS.filter((c) => !c.barb && c.id !== 0).map((c) => c.name + ':' + Object.keys(gs.tech[c.id].known).length).join(' ')}`,
                    `victory: caps ${[1, 2, 3].filter((i) => { const oc = gs.origCapOf[i] != null ? gs.cities[gs.origCapOf[i]] : null; return oc ? oc.civ !== i : !gs.civs[i].alive }).length}/3  ark ${arkPartsDone(gs, 0)}/4 plates ${Math.floor(gs.ark[0])}/${CFG.arkShields}⚒${hasTech(gs, 0, 'SPACEFLIGHT') ? '' : ' (needs Spaceflight)'}  tourism ${Math.floor(gs.civs[0].tourism || 0)}/${CFG.tourismWin}${[1, 2, 3].every((i) => !gs.civs[i].alive || cultureBeats(gs, 0, i)) ? ' LEAD' : ''}  record ❦ ${Math.floor(gs.civs[0].cultureEarned || 0)}/${CFG.cultureWin}`,
                    `land: workers ${gs.units.filter((u) => u.alive && u.civ === 0 && u.kind === 'WORKER').length}  improvements ${gs.tiles.filter((t) => t.imp).length}  roads ${gs.tiles.filter((t) => t.road).length}  connected ${connectedResources(gs, 0).join(',') || 'none'}`,
                    `happiness ${(() => { const hs = happinessOf(gs, 0); return `${hs.net} (${hs.net >= 1 ? 'happy' : hs.net < 0 ? 'UNHAPPY' : 'content'}) lux ${hs.lux} cities ${hs.cities} wars ${hs.wars}` })()}  policies ${POLICY_IDS.filter((id) => hasPolicy(gs, 0, id)).join(',') || 'none'}  culture pool ${Math.floor(gs.civs[0].culture || 0)}  owned ${gs.tiles.filter((t) => t.owner === 0).length}`,
                    `wonders ${WONDER_IDS.filter((id) => gs.wonders[id] != null).map((id) => id + '→' + CIVS[gs.wonders[id]].name).join(',') || 'none'}  gp ${GP_TYPES.map((t) => `${t[0]}:${Math.floor(gs.gp[0].pts[t])}/${gpThreshold(gs, 0, t)}${gs.gp[0].held[t] ? `(${gs.gp[0].held[t]} held)` : ''}`).join(' ')}`,
                    `world: courts ${CS_IDS.map((id) => { const i = csInfo(gs, 0, id); return CIVS[id].name[0] + ':' + (i ? (i.ally ? 'ally' : i.met ? String(i.influence) : '?') : '-') }).join(' ')}  pacts ${Object.keys(gs.trade).filter((k) => gs.trade[k]).join(',') || 'none'}  wars ${Object.keys(gs.wars).join(',') || 'none'}  galleys ${gs.units.filter((u) => u.alive && u.civ === 0 && u.naval).length}  coastal ${coastalCityOf(gs, 0) ? 'yes' : 'no'}`,
                    `selected ${gs.selected}  tick ${gs.tick}`,
                ],
                actions: [
                    { label: 'PROGNOSIS', run: () => { if (gs.end) return `already ${gs.end}`; const clone = structuredClone(gs); clone.events = []; let n = 0; while (!clone.end && n < 40000) step(clone, decide(clone)); return `$ planner replays THIS map from here to ${clone.end} at turn ${clone.turn} (capital ${capSizeOf(clone)})` } },
                    { label: 'NEXT TECH', run: () => { const av = availableTechs(gs, 0); const id = av.length ? RESEARCH_ORDER.find((x) => av.includes(x)) || av[0] : null; if (!id) return 'every tech is already known'; grantTech(gs, 0, id); return `instant-discovered ${TECH[id].name} (${TECH[id].effect})` } },
                    { label: 'SETTLE HERE', run: () => { doSettle(); return 'issued settle' } },
                    { label: '+300 GOLD', run: () => { gs.civs[0].gold += 300; return '+300 gold (the ledger is real: gold only buys AI settlers)' } },
                    { label: 'QUEUE WARRIOR', run: () => { pending = { ...pending, queue: 'WARRIOR' }; return 'warrior queued at your first city' } },
                    { label: 'QUEUE WORKER', run: () => { pending = { ...pending, queue: 'WORKER' }; return 'worker queued at your first city' } },
                    { label: 'IMPROVE HERE', run: () => { const w = gs.units.find((u) => u.id === gs.selected && u.alive && u.civ === 0 && u.kind === 'WORKER'); if (!w) return 'select a worker first'; for (const k of IMP_IDS) { const why = canImprove(gs, 0, w, k); if (why === true) { pending = { ...pending, improve: k }; return `worker starts ${IMP[k].name} at ${w.c},${w.r}` } else if (/requires/.test(why)) return why } return 'this tile cannot be improved' } },
                    { label: '+200 CULTURE', run: () => { gs.civs[0].culture = (gs.civs[0].culture || 0) + 200; return '+200 culture — the policy pool is real, spend it with P' } },
                    { label: 'ADOPT POLICY', run: () => { for (const id of POLICY_IDS) { const why = canAdopt(gs, 0, id); if (why === true) { pending = { ...pending, policy: id }; return `will adopt ${POLICY[id].name} (${POLICY[id].effect})` } } return 'nothing adoptable: need the branch opener and the culture' } },
                    { label: '+10 GP POINTS', run: () => { for (const t of GP_TYPES) gs.gp[0].pts[t] += 10; return '+10 engineer/scientist/merchant points — the pools are real, watch G' } },
                    { label: 'RECRUIT GP', run: () => { for (const t of GP_TYPES) { const why = canRecruit(gs, 0, t); if (why === true) { pending = { ...pending, recruit: t }; return `will recruit ${GP[t].name} for ${gpCost(gs, 0, t)} gold (${GP[t].effect})` } } return 'nothing recruitable: fill a point bar (G) and pay the gold' } },
                    { label: 'EXPULSE GP', run: () => { for (const t of GP_TYPES) { const why = canUseGP(gs, 0, t); if (why === true) { pending = { ...pending, useGP: { kind: t } }; return `will spend the ${GP[t].name} (${GP[t].effect})` } } return 'no great person in hand — recruit one on G' } },
                    { label: 'QUEUE WONDER', run: () => { const cap = gs.cities.find((c) => c.civ === 0 && c.alive); if (!cap) return 'found a city first'; for (const id of WONDER_IDS) { const why = canBuildWonder(gs, 0, id); if (why === true && !cap.queue.includes(id)) { pending = { ...pending, queue: id }; return `will queue ${WONDER[id].name} (${WONDER[id].cost} shields, ${WONDER[id].effect})` } else if (why === true) return `${WONDER[id].name} is already queued` } return 'no wonder is unlocked yet: research its tech (T)' } },
                    { label: 'GIFT CITY-STATE', run: () => { for (const id of CS_IDS) { const why = canGift(gs, 0, id); if (why === true) { pending = { ...pending, gift: id }; return `will gift ${CIVS[id].name} ${CFG.csGift} gold (+${CFG.csInfl} influence, ally at ${CFG.csAlly})` } else if (csInfo(gs, 0, id) && csInfo(gs, 0, id).met) return why } return 'no court is open yet: walk a unit beside a city-state capital' } },
                    { label: 'TRADE PACT', run: () => { for (const c of [1, 2, 3]) { if (!gs.civs[c].alive) continue; const why = canTrade(gs, 0, c); if (why === true) { pending = { ...pending, trade: c }; return `will sign a trade pact with ${CIVS[c].name} (+${CFG.tradeGold}g/turn)` } else if (!atWar(gs, 0, c)) return `${CIVS[c].name}: ${why}` } return 'every neighbour is at war: make peace on D first' } },
                    { label: 'MAKE PEACE', run: () => { for (const c of [1, 2, 3]) if (atWar(gs, 0, c)) { pending = { ...pending, peace: c }; return `will sue for peace with ${CIVS[c].name}` } return 'Rome is not at war with any empire' } },
                    { label: 'QUEUE TRIREME', run: () => { const c = coastalCityOf(gs, 0); if (!c) return 'no coastal city yet: settle beside the sea'; pending = { ...pending, queue: 'GALLEY' }; return `will launch a Trireme from ${c.name} (needs Bronze Working)` } },
                    { label: 'NEXT AGE TECH', run: () => { const line = ['EDUCATION', 'ASTRONOMY', 'STEAM_POWER', 'INDUSTRIALIZATION', 'ELECTRICITY', 'SPACEFLIGHT']; const id = line.find((x) => !hasTech(gs, 0, x)); if (!id) return 'the modern age is complete — weld the Ark and launch'; grantTech(gs, 0, id); return `instant-discovered ${TECH[id].name} (${TECH[id].effect})` } },
                    { label: 'WELD NEXT PLATE', run: () => { if (!hasTech(gs, 0, 'SPACEFLIGHT')) return 'Spaceflight comes first (NEXT AGE TECH ×n)'; const next = ARK_PARTS.find((p, i) => ((gs.arkParts[0] >> i) & 1) === 0); if (!next) return 'the hull is complete — end the turn and the Ark lifts'; gs.arkParts[0] |= 1 << ARK_PARTS.indexOf(next); gs.ark[0] += next.cost; gs.events.push({ type: 'arkPart', civ: 0, part: ARK_PARTS.indexOf(next), name: next.name, prog: gs.ark[0], need: CFG.arkShields }); if (arkPartsDone(gs, 0) === 4) gs.events.push({ type: 'arkLaunch', civ: 0 }); const nextWeld = ARK_PARTS.find((p, i) => ((gs.arkParts[0] >> i) & 1) === 0); return `instant-weld ${next.name} · ${arkPartsDone(gs, 0)}/4 plates · ${Math.floor(gs.ark[0])}/${CFG.arkShields} ⚒${nextWeld ? ` · next weld ${nextWeld.name} (0/${nextWeld.cost})` : ' · the hull is complete'}` } },
                    { label: '+200 TOURISM', run: () => { gs.civs[0].tourism = (gs.civs[0].tourism || 0) + 200; return `tourism now ${Math.floor(gs.civs[0].tourism)} — the CULTURE crown needs ${CFG.tourismWin} and the lead over every living rival (wonders pay 3, luxuries 1, half of culture; an era of lead doubles your book against each younger court)` } },
                    { label: 'QUEUE MUSKET', run: () => { pending = { ...pending, queue: 'MUSKET' }; return 'will train a Musket (needs Gunpowder)' } },
                    { label: 'QUEUE GALLEON', run: () => { const c = coastalCityOf(gs, 0); if (!c) return 'no coastal city yet: settle beside the sea'; pending = { ...pending, queue: 'GALLEON' }; return `will launch a Galleon from ${c.name} (needs Astronomy — it storms ports, carries 2)` } },
                    { label: 'EMBARK HERE', run: () => { const s = gs.units.find((u) => u.id === gs.selected && u.alive && u.civ === 0); if (!s) return 'select a land unit first'; const why = canEmbark(gs, s); if (why !== true) return String(why); pending = { ...pending, embark: true }; return `${s.kind} will board the galleon alongside` } },
                    { label: 'LAND AT BEACH', run: () => { const s = gs.units.find((u) => u.id === gs.selected && u.alive && u.civ === 0); if (!s || !s.naval) return 'select a galleon first'; if (!s.cargo || !s.cargo.length) return 'the hold is empty — embark a land unit beside the ship'; doLand(); return 'will drop the hold at the nearest reachable beach (defended sand means an amphibious assault)' } },
                    { label: 'HEAL ALL', run: () => { gs.units.filter((u) => u.alive && u.civ === 0).forEach((u) => { u.hp = 100 }); return 'legions made whole' } },
                    { label: 'TRAIN VET', run: () => { const s = gs.units.find((u) => u.id === gs.selected && u.alive && u.civ === 0 && u.str > 0); if (!s) return 'select one of your fighting units first'; if (vetLevel(s) >= VET_MAX_LEVEL) return `${s.kind} is already a field marshal (vet III — the cap)`; const need = VET_XP_PER_LEVEL - ((s.xp || 0) % VET_XP_PER_LEVEL); grantXp(gs, s, need); return `trained to vet ${['I', 'II', 'III'][vetLevel(s) - 1]} — ${s.xp} XP banked, str ${s.str} (the ladder is earned in combat; this is the kit's shortcut)` } },
                ],
            })
        }
        const capSizeOf = (g) => { const c = g.cities.find((x) => x.civ === 0 && x.capital); return c ? c.size : 0 }

        // #1473: production-safe feedback state (seed for replay), every build.
        // Score is accumulated culture; done mirrors victory/defeat. Attract
        // runs the fixed demo world, so its seed is the demo's, not a pin's.
        exposeFeedbackState(() => ({
            tick: gs.tick, score: Math.floor(gs.civs[0].cultureEarned || 0),
            done: gs.end != null, seed: gs.seed, turn: gs.turn,
        }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__civTest) delete window.__civTest; unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('wheel', onWheel)
            canvas.removeEventListener('pointerdown', onPointerDown)
            window.removeEventListener('pointermove', onPointerMove)
            window.removeEventListener('pointerup', onPointerUp)
            canvas.removeEventListener('contextmenu', noCtx)
            window.removeEventListener('blur', onPointerLeave)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            destroyView(view)
            renderer.dispose()
            canvas.remove()
        }
    }, [setMode])

    function destroyView(v) {
        if (!v || !v.scene) return
        // #4096: the sky backdrop is a CanvasTexture (not a mesh) — dispose it too
        if (v.scene.background && v.scene.background.isTexture) v.scene.background.dispose()
        v.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { for (const k of ['map', 'alphaMap']) if (m[k]) m[k].dispose(); m.dispose() }) })
    }

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])
    const play = screen === 'play'
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0" />

            {/* #2085: chrome must sit ABOVE vpad's z-40 stick layer (shell
                convention, see VirtualControls) or every left-half button dies
                at the phone shape — hit-test lands on data-vc="stick". */}
            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100 z-50' : 'opacity-0'}`}>
                {/* #6205 e″ pass: this strip used to sit at top-2, i.e. exactly in
                    the chrome band — ROME rode ARCADE, the war span rode FEEDBACK,
                    and the I·VICTORY button's right end went under the docked WATCH
                    pill. Dock it below the chrome band on the MetroidLite/#4268
                    idiom (4.75rem + safe-area, the same line the pill docks on) and
                    reserve the pill column on the right (pr…8rem, the GrindCity/
                    LodeRunner shape) so no span or button ever reaches x = W−124. */}
                {/* #8697 round 2: one flex-wrap soup wrapped to three rows at the
                    1280x720 harness shape — the third row (D·DIPLOMACY, I·VICTORY
                    + the sel span) rode the map's sky band. Two explicit rows:
                    stats wrap inside row 1, panel buttons + sel inside row 2. At
                    1280 each row sits on one line; at phone shapes each still
                    wraps on its own, and the pr-8rem WATCH-pill reserve holds.
                    #8697 round 5: at 390px the reserve + long BUILDING/WORKER/LUX
                    spans wrapped the strip into a ~15-row wall covering the top
                    half of the board (and the top-1/3 toast landed inside it).
                    On phones the strip now docks BELOW the 44px WATCH pill row
                    (7.75rem) at full width — no reserve needed, the pill is
                    clear — and the type drops to 10px/tighter gaps, so both
                    rows fold to ~2-3 lines each and the toast band clears. */}
                <div className="absolute left-3 right-3 top-[calc(4.75rem+var(--sat,0px))] max-sm:top-[calc(7.75rem+var(--sat,0px))] flex flex-col gap-1 sm:pr-[8rem] text-white font-mono text-xs max-sm:text-[10px]">
                    <div className="flex flex-wrap items-center gap-2 max-sm:gap-1">
                        <span className="px-2 py-0.5 rounded bg-red-700/70 border border-red-300/50 text-red-50 font-bold max-sm:px-1.5">ROME</span>
                        <span ref={setHud('turn')} className="text-cyan-200">TURN 1/40</span>
                        <span ref={setHud('cap')} className="text-amber-200">NO CITY — press E to settle</span>
                        <span ref={setHud('gold')} className="text-yellow-300">GOLD 0</span>
                        <span ref={setHud('sci')} className="text-sky-300">SCI 0</span>
                        <span ref={setHud('cult')} className="text-fuchsia-300">CULT 0</span>
                        <span ref={setHud('cities')} className="text-emerald-200/80">cities 0</span>
                        <span ref={setHud('war')} className="text-red-300/90">at peace</span>
                        <span ref={setHud('victory')} className="text-yellow-200/90">🏆 caps 0/3 · ☼ 0% · ARC 🔒</span>
                        <span ref={setHud('build')} className="text-white/50" style={{ display: 'none' }} />
                        <span ref={setHud('research')} className="text-sky-200/90" style={{ display: 'none' }} />
                        <span ref={setHud('worker')} className="text-lime-200/90" style={{ display: 'none' }} />
                        <span ref={setHud('lux')} className="text-fuchsia-200/90" style={{ display: 'none' }} />
                        <span ref={setHud('happy')} className="font-bold">😐 CONTENT 0</span>
                        <span ref={setHud('marvels')} className="text-amber-200/90" style={{ display: 'none' }}>🏛0</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 max-sm:gap-1">
                        <button onClick={() => actRef.current.togglePanel && actRef.current.togglePanel()} className="pointer-events-auto border border-sky-300/50 rounded px-2 py-0.5 bg-black/40 text-sky-100 text-[11px] max-sm:px-1.5">T · RESEARCH</button>
                        <button onClick={() => actRef.current.toggleWPanel && actRef.current.toggleWPanel()} className="pointer-events-auto border border-lime-300/50 rounded px-2 py-0.5 bg-black/40 text-lime-100 text-[11px] max-sm:px-1.5">W · WORK</button>
                        <button onClick={() => actRef.current.togglePPanel && actRef.current.togglePPanel()} className="pointer-events-auto border border-violet-300/50 rounded px-2 py-0.5 bg-black/40 text-violet-100 text-[11px] max-sm:px-1.5">P · POLICY</button>
                        <button onClick={() => actRef.current.toggleUPanel && actRef.current.toggleUPanel()} className="pointer-events-auto border border-amber-300/50 rounded px-2 py-0.5 bg-black/40 text-amber-100 text-[11px] max-sm:px-1.5">U · WONDERS</button>
                        <button onClick={() => actRef.current.toggleBPanel && actRef.current.toggleBPanel()} className="pointer-events-auto border border-stone-300/50 rounded px-2 py-0.5 bg-black/40 text-stone-100 text-[11px] max-sm:px-1.5">A · BUILD</button>
                        <button onClick={() => actRef.current.toggleGPanel && actRef.current.toggleGPanel()} className="pointer-events-auto border border-rose-300/50 rounded px-2 py-0.5 bg-black/40 text-rose-100 text-[11px] max-sm:px-1.5">G · LEGENDS</button>
                        <button onClick={() => actRef.current.toggleDPanel && actRef.current.toggleDPanel()} className="pointer-events-auto border border-teal-300/50 rounded px-2 py-0.5 bg-black/40 text-teal-100 text-[11px] max-sm:px-1.5">D · DIPLOMACY</button>
                        <button onClick={() => actRef.current.toggleVPanel && actRef.current.toggleVPanel()} className="pointer-events-auto border border-yellow-300/60 rounded px-2 py-0.5 bg-black/40 text-yellow-100 text-[11px] max-sm:px-1.5">I · VICTORY</button>
                        <span ref={setHud('sel')} className="text-white/70 ml-auto">tap a unit</span>
                    </div>
                </div>
                {/* #6205 e″ pass: docking the strip below the chrome pushed its last
                    row (founded-state) into the toast's old top-1/4 band; top-1/3
                    clears the strip's deepest wrap at desktop shapes. */}
                <div ref={setHud('toast')} className="absolute inset-x-0 top-1/3 text-center font-mono font-bold text-xl transition-opacity duration-500 pointer-events-none" style={{ opacity: 0, color: '#ffe9a8', textShadow: '0 0 12px #c80' }} />   {/* #11679: pointer-events-none — an opacity-0 div still hit-tests, and the toast band sat across the map stealing tile hover */}
                <span ref={setHud('hint')} className="absolute left-1/2 top-14 -translate-x-1/2 px-3 py-1 rounded bg-black/60 border border-amber-300/40 text-amber-100 font-mono text-xs font-bold whitespace-nowrap tracking-wider" style={{ display: 'none' }} />
                {/* #13343: the armed-strike banner — the forecast stays on screen
                    while a target is armed (the toast expires; the decision does
                    not). Same setHud idiom as the tip: syncHud writes it straight
                    to the DOM, pointer-events-none so the tap beneath still lands. */}
                <div ref={setHud('forecast')} className="absolute inset-x-0 top-[41%] text-center font-mono font-bold text-[13px] leading-relaxed pointer-events-none transition-opacity duration-300" style={{ display: 'none', color: '#ffd9a8', textShadow: '0 0 10px #000, 0 1px 3px #000' }} />
                <div className="absolute bottom-3 right-3 pointer-events-none flex flex-col items-end gap-1.5" style={coarse ? { bottom: 'calc(12rem + env(safe-area-inset-bottom))' } : undefined}>
                    <div className="border border-amber-300/50 rounded px-3 py-1 bg-black/50 text-amber-100 font-mono text-[11px]">END TURN · Space</div>
                    <button onClick={() => actRef.current.recenter && actRef.current.recenter()} className="pointer-events-auto border border-cyan-300/50 rounded px-3 py-1 bg-black/50 text-cyan-100 font-mono text-[11px]">◎ CENTER · Home</button>
                </div>
            </div>

            {screen === 'play' && panelOpen && panel && (
                <div className="absolute inset-0 z-[60] flex items-center justify-center pointer-events-none" onPointerDown={(e) => e.stopPropagation()}>
                    <div className="pointer-events-auto max-h-[88vh] overflow-y-auto w-[min(94vw,820px)] rounded-lg border border-amber-300/40 bg-[#141008]/95 shadow-[0_18px_60px_#000] px-4 py-3 font-mono text-amber-100">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <h3 className="text-lg font-black tracking-[0.25em] text-amber-300">RESEARCH</h3>
                            <div className="text-[10px] text-amber-200/70">{panel.ai.map((a) => `${a.name} · ${a.n} tech${a.n === 1 ? '' : 's'}`).join('   ')}</div>
                            <button onClick={() => actRef.current.closePanel && actRef.current.closePanel()} className="text-[11px] border border-amber-300/40 rounded px-2 py-0.5 hover:bg-amber-300/10">CLOSE ✕</button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {ERAS.map((era, ei) => (
                                <div key={era}>
                                    <div className="text-[10px] tracking-[0.3em] text-amber-400/80 border-b border-amber-300/20 pb-1 mb-2">{era}</div>
                                    {panel.rows.filter((r) => r.era === ei).map((r) => (
                                        <button key={r.id} onClick={() => actRef.current.pickResearch && actRef.current.pickResearch(r.id)}
                                            className={`w-full text-left mb-1.5 rounded border px-2 py-1 transition-colors ${r.known ? 'border-emerald-400/50 bg-emerald-900/30 text-emerald-200' : r.current ? 'border-amber-300 bg-amber-700/40' : r.can ? 'border-white/30 bg-white/5 hover:bg-white/10' : 'border-white/10 bg-black/30 text-white/30'}`}>
                                            <div className="flex justify-between text-[11px] font-bold">
                                                <span>{r.known ? '✓ ' : ''}{r.name}</span>
                                                <span className={r.current ? 'text-amber-200' : 'opacity-60'}>{r.known ? 'DONE' : `${panel.research === r.id ? panel.prog : 0}/${r.cost}`}</span>
                                            </div>
                                            {r.current && <div className="h-1 rounded bg-black/60 mt-1"><div className="h-full bg-amber-300" style={{ width: `${Math.min(100, Math.round((panel.prog / r.cost) * 100))}%` }} /></div>}
                                            <div className="text-[10px] opacity-70 mt-0.5">{r.effect}</div>
                                            {r.prereq.length > 0 && !r.known && <div className="text-[9px] opacity-50">needs {r.prereq.join(' + ')}</div>}
                                        </button>
                                    ))}
                                </div>
                            ))}
                        </div>
                        <div className="text-[10px] text-amber-200/60 mt-2">tap a lit tech to research it · R picks next · T closes · science comes from every city, overflow carries</div>
                    </div>
                </div>
            )}

            {/* #11679: the hover readout — the tile under the mouse reports its
                yields (terrain · river/forest · FOOD/SHIELD/GOLD · worked/your-
                borders). paint() writes it straight to the DOM (the setHud
                idiom, no React state), pointer-events none so it never eats a
                click, shown only under a real mouse hover. */}
            <div ref={setHud('tip')} className="fixed z-20 px-2.5 py-1 rounded-md bg-[#0d1220]/95 border border-white/25 text-[11px] text-slate-100 whitespace-nowrap pointer-events-none" style={{ left: 0, top: 0, display: 'none' }} />

            {screen === 'play' && wOpen && wpanel && (
                <div className="absolute inset-0 z-[60] flex items-center justify-center pointer-events-none" onPointerDown={(e) => e.stopPropagation()}>
                    <div className="pointer-events-auto w-[min(94vw,460px)] rounded-lg border border-lime-300/40 bg-[#0a1408]/95 shadow-[0_18px_60px_#000] px-4 py-3 font-mono text-lime-100">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <h3 className="text-lg font-black tracking-[0.25em] text-lime-300">WORK</h3>
                            <button onClick={() => actRef.current.closeWPanel && actRef.current.closeWPanel()} className="text-[11px] border border-lime-300/40 rounded px-2 py-0.5 hover:bg-lime-300/10">CLOSE ✕</button>
                        </div>
                        <div className="text-[11px] text-lime-200/80 mb-2">
                            worker at {wpanel.at} · {wpanel.terr}{wpanel.res ? ` · ${wpanel.res.toUpperCase()} here` : ''} · {wpanel.owned ? 'inside your borders' : 'foreign land'}
                            {wpanel.build ? <span className="text-amber-200"> · {IMP[wpanel.build.kind].name.toUpperCase()} {wpanel.build.left} turn{wpanel.build.left > 1 ? 's' : ''} left</span> : null}
                            {wpanel.imp ? <span className="text-emerald-300"> · already {wpanel.imp}</span> : null}
                            {wpanel.city ? <span className="text-red-300"> · city centre (never worked)</span> : null}
                        </div>
                        {/* #11679: the worker's tile reports its yields — the
                            same numbers the board badges and the hover tip carry */}
                        <div className="text-[11px] text-lime-100 mb-2">
                            this tile gives: <span className="text-amber-200">FOOD {wpanel.y.f}</span> · <span className="text-slate-200">SHIELD {wpanel.y.p}</span> · <span className="text-yellow-300">GOLD {wpanel.y.g}</span>
                        </div>
                        {wpanel.rows.map((r) => (
                            <button key={r.k} onClick={() => actRef.current.pickImprove && actRef.current.pickImprove(r.k)}
                                className={`w-full text-left mb-1.5 rounded border px-2 py-1 transition-colors ${r.why === true ? 'border-lime-300/60 bg-lime-900/30 hover:bg-lime-800/40' : 'border-white/10 bg-black/30 text-white/35'}`}>
                                <div className="flex justify-between text-[12px] font-bold">
                                    <span>{r.k === 'FARM' ? 'F' : r.k === 'MINE' ? 'M' : 'O'} · {r.name}</span>
                                    <span className="opacity-70">{r.turns} turn{r.turns > 1 ? 's' : ''}</span>
                                </div>
                                <div className="text-[10px] opacity-70 mt-0.5">
                                    {r.k === 'FARM' ? '+2 food on grassland, +1 on plains' : r.k === 'MINE' ? '+1 production on hills (+1 more with Engineering)' : 'half movement on the hex · links resources to your cities'}
                                    {r.tech ? ` · needs ${r.tech}` : ''}
                                </div>
                                {r.why !== true && <div className="text-[10px] text-red-300/80 mt-0.5">{r.why}</div>}
                            </button>
                        ))}
                        <div className="text-[10px] text-lime-200/60 mt-2">stand the worker on the tile, then pick the job · barbarians pillage what they cross</div>
                    </div>
                </div>
            )}

            {screen === 'play' && pOpen && ppanel && (
                <div className="absolute inset-0 z-[60] flex items-center justify-center pointer-events-none" onPointerDown={(e) => e.stopPropagation()}>
                    <div className="pointer-events-auto w-[min(94vw,760px)] rounded-lg border border-violet-300/40 bg-[#0d0a18]/95 shadow-[0_18px_60px_#000] px-4 py-3 font-mono text-violet-100">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <h3 className="text-lg font-black tracking-[0.25em] text-violet-300">POLICY</h3>
                            <div className="text-[11px] text-violet-200/80">❦ {ppanel.pool} culture · {ppanel.mood.net >= 1 ? `☺ HAPPY +${ppanel.mood.net}` : ppanel.mood.net < 0 ? `☹ UNHAPPY ${ppanel.mood.net}` : `😐 CONTENT ${ppanel.mood.net}`}</div>
                            <div className="text-[10px] text-violet-200/60 hidden sm:block">{ppanel.ai.map((a) => `${a.name} · ${a.n} polic${a.n === 1 ? 'y' : 'ies'}`).join('   ')}</div>
                            <button onClick={() => actRef.current.closePPanel && actRef.current.closePPanel()} className="text-[11px] border border-violet-300/40 rounded px-2 py-0.5 hover:bg-violet-300/10">CLOSE ✕</button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {ppanel.branches.map((br) => (
                                <div key={br.b}>
                                    <div className="text-[10px] tracking-[0.3em] text-violet-400/80 border-b border-violet-300/20 pb-1 mb-2">{br.b}</div>
                                    {br.rows.map((r) => (
                                        <button key={r.id} onClick={() => actRef.current.pickPolicy && actRef.current.pickPolicy(r.id)}
                                            className={`w-full text-left mb-1.5 rounded border px-2 py-1 transition-colors ${r.adopted ? 'border-emerald-400/50 bg-emerald-900/30 text-emerald-200' : r.why === true ? 'border-violet-300/60 bg-violet-700/30 hover:bg-violet-600/30' : 'border-white/10 bg-black/30 text-white/30'}`}>
                                            <div className="flex justify-between text-[11px] font-bold">
                                                <span>{r.adopted ? '✓ ' : ''}{r.name}</span>
                                                <span className="opacity-70">{r.adopted ? 'LAW' : `❦${r.cost}`}</span>
                                            </div>
                                            <div className="text-[10px] opacity-70 mt-0.5">{r.effect}</div>
                                            {r.why !== true && !r.adopted && <div className="text-[10px] text-red-300/80 mt-0.5">{r.why}</div>}
                                        </button>
                                    ))}
                                </div>
                            ))}
                        </div>
                        <div className="text-[10px] text-violet-200/60 mt-2">culture buys government · branches open at their first policy · happiness: palace +2, luxury +1, city −1, war −2 · happy +25% growth +10% gold, unhappy no growth</div>
                    </div>
                </div>
            )}

            {screen === 'play' && uOpen && upanel && (
                <div className="absolute inset-0 z-[60] flex items-center justify-center pointer-events-none" onPointerDown={(e) => e.stopPropagation()}>
                    <div className="pointer-events-auto w-[min(94vw,800px)] rounded-lg border border-amber-300/40 bg-[#120e04]/95 shadow-[0_18px_60px_#000] px-4 py-3 font-mono text-amber-100">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <h3 className="text-lg font-black tracking-[0.25em] text-amber-300">WONDERS</h3>
                            <div className="text-[11px] text-amber-200/80">🏛 {upanel.mineN}/{WONDER_IDS.length} yours</div>
                            <div className="text-[10px] text-amber-200/60 hidden sm:block">{upanel.ai.map((a) => `${a.name} · ${a.n} wonder${a.n === 1 ? '' : 's'}`).join('   ')}</div>
                            <button onClick={() => actRef.current.closeUPanel && actRef.current.closeUPanel()} className="text-[11px] border border-amber-300/40 rounded px-2 py-0.5 hover:bg-amber-300/10">CLOSE ✕</button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {upanel.rows.map((r) => (
                                <button key={r.id} onClick={() => actRef.current.pickWonder && actRef.current.pickWonder(r.id)}
                                    className={`w-full text-left rounded border px-2 py-1 transition-colors ${r.mine ? 'border-emerald-400/50 bg-emerald-900/30 text-emerald-200' : r.by ? 'border-red-400/40 bg-red-950/40 text-red-200/70' : r.why === true ? (r.queued ? 'border-amber-300 bg-amber-700/40' : 'border-white/30 bg-white/5 hover:bg-white/10') : 'border-white/10 bg-black/30 text-white/30'}`}>
                                    <div className="flex justify-between text-[12px] font-bold">
                                        <span>{r.mine ? '✓ ' : ''}{r.name}</span>
                                        <span className={r.by && !r.mine ? 'text-red-300' : 'opacity-70'}>{r.by ? (r.mine ? 'YOURS' : `RAISED BY ${r.by}`) : r.queued ? `QUEUED ${r.prog}/${r.cost}` : `⚒ ${r.cost}`}</span>
                                    </div>
                                    {r.queued && !r.by && <div className="h-1 rounded bg-black/60 mt-1"><div className="h-full bg-amber-300" style={{ width: `${Math.min(100, Math.round((r.prog / r.cost) * 100))}%` }} /></div>}
                                    <div className="text-[10px] opacity-70 mt-0.5">{r.effect} · needs {r.tech}</div>
                                    {r.why !== true && !r.mine && !r.by && <div className="text-[10px] text-red-300/80 mt-0.5">{r.why}</div>}
                                </button>
                            ))}
                        </div>
                        <div className="text-[10px] text-amber-200/60 mt-2">the first builder takes it forever · wonders queue in your capital beside units · U closes</div>
                    </div>
                </div>
            )}

            {screen === 'play' && bOpen && bpanel && (
                <div className="absolute inset-0 z-[60] flex items-center justify-center pointer-events-none" onPointerDown={(e) => e.stopPropagation()}>
                    <div className="pointer-events-auto w-[min(94vw,720px)] rounded-lg border border-stone-300/40 bg-[#0d0b08]/95 shadow-[0_18px_60px_#000] px-4 py-3 font-mono text-stone-100">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <h3 className="text-lg font-black tracking-[0.25em] text-stone-300">BUILD</h3>
                            <div className="flex items-center gap-1 text-[11px]">
                                <span className="opacity-70">YARD</span>
                                <button onClick={() => actRef.current.cycleYard && actRef.current.cycleYard(-1)} className="border border-white/30 rounded px-1.5 py-0.5 hover:bg-white/10">◀</button>
                                <span className="min-w-[80px] text-center text-stone-200">{bpanel.yardName}{bpanel.capital ? ' ★' : ''}</span>
                                <button onClick={() => actRef.current.cycleYard && actRef.current.cycleYard(1)} className="border border-white/30 rounded px-1.5 py-0.5 hover:bg-white/10">▶</button>
                            </div>
                            <button onClick={() => actRef.current.closeBPanel && actRef.current.closeBPanel()} className="text-[11px] border border-stone-300/40 rounded px-2 py-0.5 hover:bg-stone-300/10">CLOSE ✕</button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {bpanel.rows.map((r) => (
                                <button key={r.id} onClick={() => actRef.current.pickBuilding && actRef.current.pickBuilding(r.id)}
                                    className={`w-full text-left rounded border px-2 py-1 transition-colors ${r.built ? 'border-emerald-400/50 bg-emerald-900/30 text-emerald-200' : r.why === null ? (r.queued ? 'border-amber-300 bg-amber-700/40' : 'border-white/30 bg-white/5 hover:bg-white/10') : 'border-white/10 bg-black/30 text-white/30'}`}>
                                    <div className="flex justify-between text-[12px] font-bold">
                                        <span>{r.built ? '✓ ' : '🏗 '}{r.name}</span>
                                        <span className="opacity-70">{r.built ? 'STANDING' : r.queued ? `QUEUED ${Math.min(r.prog, r.cost)}/${r.cost}` : `⚒ ${r.cost}`}</span>
                                    </div>
                                    {r.queued && !r.built && <div className="h-1 rounded bg-black/60 mt-1"><div className="h-full bg-amber-300" style={{ width: `${Math.min(100, Math.round((r.prog / r.cost) * 100))}%` }} /></div>}
                                    <div className="text-[10px] opacity-70 mt-0.5">{r.effect} · needs {r.tech}</div>
                                    {r.why !== null && !r.built && <div className="text-[10px] text-red-300/80 mt-0.5">{r.why}</div>}
                                </button>
                            ))}
                        </div>
                        <div className="text-[10px] text-stone-200/60 mt-2">every city raises each building once · one project at a time on the yard · a captured city keeps what stands · the yard is shared with the Ark welds (I panel) · A closes</div>
                    </div>
                </div>
            )}

            {screen === 'play' && gOpen && gpanel && (
                <div className="absolute inset-0 z-[60] flex items-center justify-center pointer-events-none" onPointerDown={(e) => e.stopPropagation()}>
                    <div className="pointer-events-auto w-[min(94vw,640px)] rounded-lg border border-rose-300/40 bg-[#150a0e]/95 shadow-[0_18px_60px_#000] px-4 py-3 font-mono text-rose-100">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <h3 className="text-lg font-black tracking-[0.25em] text-rose-300">LEGENDS</h3>
                            <div className="text-[11px] text-rose-200/80">◈ {gpanel.gold} gold</div>
                            <button onClick={() => actRef.current.closeGPanel && actRef.current.closeGPanel()} className="text-[11px] border border-rose-300/40 rounded px-2 py-0.5 hover:bg-rose-300/10">CLOSE ✕</button>
                        </div>
                        {gpanel.rows.map((r) => (
                            <div key={r.t} className={`mb-2 rounded border px-2 py-1.5 ${r.held > 0 ? 'border-yellow-300/60 bg-yellow-900/30' : r.ready ? 'border-rose-300/60 bg-rose-800/25' : 'border-white/10 bg-black/30'}`}>
                                <div className="flex justify-between items-center text-[12px] font-bold">
                                    <span>{r.icon} {r.name}{r.held > 0 ? <span className="text-yellow-300"> ×{r.held}</span> : null}</span>
                                    <span className="flex gap-1 items-center">
                                        {r.ready && r.held === 0 && <button onClick={() => actRef.current.pickRecruit && actRef.current.pickRecruit(r.t)} className={`text-[10px] border rounded px-2 py-0.5 ${r.recruitWhy === true ? 'border-yellow-300 bg-yellow-700/50 hover:bg-yellow-600/50 text-yellow-100' : 'border-white/15 text-white/30'}`}>RECRUIT ◈{r.cost}</button>}
                                        {r.held > 0 && <button onClick={() => actRef.current.pickUseGP && actRef.current.pickUseGP(r.t)} className={`text-[10px] border rounded px-2 py-0.5 ${r.useWhy === true ? 'border-emerald-300 bg-emerald-800/50 hover:bg-emerald-700/50 text-emerald-100' : 'border-white/15 text-white/30'}`}>EXPULSE</button>}
                                    </span>
                                </div>
                                <div className="text-[10px] opacity-70 mt-0.5">{r.effect}</div>
                                <div className="h-1 rounded bg-black/60 mt-1"><div className={`h-full ${r.ready ? 'bg-yellow-300' : 'bg-rose-400/70'}`} style={{ width: `${Math.min(100, Math.round((r.pts / r.need) * 100))}%` }} /></div>
                                <div className="text-[9px] opacity-60 mt-0.5">{r.ready ? `ready · ${r.held > 0 ? 'in hand' : `recruit for ◈${r.cost}`}` : `${r.pts}/${r.need} points`}{r.recruitWhy !== true && r.ready && r.held === 0 ? ` · ${r.recruitWhy}` : ''}</div>
                            </div>
                        ))}
                        <div className="text-[10px] text-rose-200/60 mt-2">every city banks engineer, scientist &amp; merchant points · the palace seats an engineer, luxuries send merchants · costs climb with every legend · G closes</div>
                    </div>
                </div>
            )}

            {screen === 'play' && dOpen && dpanel && (
                <div className="absolute inset-0 z-[60] flex items-center justify-center pointer-events-none" onPointerDown={(e) => e.stopPropagation()}>
                    <div className="pointer-events-auto max-h-[88vh] overflow-y-auto w-[min(94vw,760px)] rounded-lg border border-teal-300/40 bg-[#071210]/95 shadow-[0_18px_60px_#000] px-4 py-3 font-mono text-teal-100">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <h3 className="text-lg font-black tracking-[0.25em] text-teal-300">DIPLOMACY</h3>
                            <div className="text-[11px] text-teal-200/80">◈ {dpanel.gold} gold · 🤝 {dpanel.pacts} pact{dpanel.pacts === 1 ? '' : 's'}</div>
                            <button onClick={() => actRef.current.closeDPanel && actRef.current.closeDPanel()} className="text-[11px] border border-teal-300/40 rounded px-2 py-0.5 hover:bg-teal-300/10">CLOSE ✕</button>
                        </div>
                        <div className="text-[10px] tracking-[0.3em] text-teal-400/80 border-b border-teal-300/20 pb-1 mb-2">EMPIRES</div>
                        {dpanel.rivals.map((r) => (
                            <div key={r.id} className={`mb-1.5 rounded border px-2 py-1.5 ${r.war ? 'border-red-400/50 bg-red-950/40' : r.trade ? 'border-emerald-400/50 bg-emerald-950/40' : 'border-white/15 bg-black/30'}`}>
                                <div className="flex justify-between items-center text-[12px] font-bold">
                                    <span><span className="inline-block w-2.5 h-2.5 rounded-sm mr-1.5 align-middle" style={{ background: r.hex }} />{r.name}
                                        <span className={`ml-2 text-[10px] ${r.war ? 'text-red-300' : r.trade ? 'text-emerald-300' : 'text-white/50'}`}>{r.war ? '⚔ AT WAR' : r.trade ? `🤝 TRADE +${CFG.tradeGold}g/turn` : 'at peace'}</span>
                                    </span>
                                    <span className="flex gap-1">
                                        {!r.war && <button onClick={() => actRef.current.pickDeclare && actRef.current.pickDeclare(r.id)} className={`text-[10px] border rounded px-2 py-0.5 ${r.declareWhy === true ? 'border-red-300 bg-red-900/50 hover:bg-red-800/50 text-red-100' : 'border-white/15 text-white/30'}`}>DECLARE WAR</button>}
                                        {r.war && <button onClick={() => actRef.current.pickPeace && actRef.current.pickPeace(r.id)} className={`text-[10px] border rounded px-2 py-0.5 ${r.peaceWhy === true ? 'border-teal-300 bg-teal-900/50 hover:bg-teal-800/50 text-teal-100' : 'border-white/15 text-white/30'}`}>MAKE PEACE</button>}
                                        {!r.war && !r.trade && <button onClick={() => actRef.current.pickTrade && actRef.current.pickTrade(r.id)} className={`text-[10px] border rounded px-2 py-0.5 ${r.tradeWhy === true ? 'border-emerald-300 bg-emerald-900/50 hover:bg-emerald-800/50 text-emerald-100' : 'border-white/15 text-white/30'}`}>TRADE +{CFG.tradeGold}g</button>}
                                    </span>
                                </div>
                                {r.war && r.peaceWhy !== true && <div className="text-[10px] text-red-300/70 mt-0.5">{r.peaceWhy}</div>}
                                {!r.war && !r.trade && r.tradeWhy !== true && <div className="text-[10px] text-teal-200/50 mt-0.5">{r.tradeWhy}</div>}
                            </div>
                        ))}
                        <div className="text-[10px] tracking-[0.3em] text-teal-400/80 border-b border-teal-300/20 pb-1 mb-2 mt-3">CITY-STATES · gifts {CFG.csGift}g → +{CFG.csInfl} influence · alliance at {CFG.csAlly}</div>
                        {dpanel.states.map((s) => (
                            <div key={s.id} className={`mb-1.5 rounded border px-2 py-1.5 ${s.ally ? 'border-yellow-300/60 bg-yellow-900/25' : s.met ? 'border-teal-300/50 bg-teal-900/25' : 'border-white/10 bg-black/30 text-white/35'}`}>
                                <div className="flex justify-between items-center text-[12px] font-bold">
                                    <span><span className="inline-block w-2.5 h-2.5 rounded-sm mr-1.5 align-middle" style={{ background: s.hex }} />{s.name}
                                        {!s.alive ? <span className="ml-2 text-[10px] text-red-400">FALLEN</span> : s.ally ? <span className="ml-2 text-[10px] text-yellow-300">☘ ALLY — {s.desc}</span> : s.met ? <span className="ml-2 text-[10px] text-teal-300">court open</span> : <span className="ml-2 text-[10px] opacity-60">unexplored coast</span>}
                                    </span>
                                    {s.met && !s.ally && s.alive && <button onClick={() => actRef.current.pickGift && actRef.current.pickGift(s.id)} className={`text-[10px] border rounded px-2 py-0.5 ${s.giftWhy === true ? 'border-yellow-300 bg-yellow-800/50 hover:bg-yellow-700/50 text-yellow-100' : 'border-white/15 text-white/30'}`}>GIFT ◈{CFG.csGift}</button>}
                                </div>
                                {s.met && s.alive && <div className="h-1 rounded bg-black/60 mt-1"><div className={`h-full ${s.ally ? 'bg-yellow-300' : 'bg-teal-300'}`} style={{ width: `${Math.min(100, Math.round((s.influence / CFG.csAlly) * 100))}%` }} /></div>}
                                {s.met && !s.ally && s.alive && <div className="text-[9px] opacity-60 mt-0.5">influence {s.influence}/{CFG.csAlly}{s.giftWhy !== true ? ` · ${s.giftWhy}` : ''}</div>}
                            </div>
                        ))}
                        <div className="text-[10px] text-teal-200/60 mt-2">send a unit beside a city-state to open its court · peace must hold {CFG.peaceCool} turns before trade · galleys need a coastal city (N) · D closes</div>
                    </div>
                </div>
            )}

            {screen === 'play' && vOpen && vpanel && (
                <div className="absolute inset-0 z-[60] flex items-center justify-center pointer-events-none" onPointerDown={(e) => e.stopPropagation()}>
                    <div className="pointer-events-auto max-h-[88vh] overflow-y-auto w-[min(94vw,720px)] rounded-lg border border-yellow-300/40 bg-[#120f04]/95 shadow-[0_18px_60px_#000] px-4 py-3 font-mono text-yellow-100">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <h3 className="text-lg font-black tracking-[0.25em] text-yellow-300">VICTORY</h3>
                            <div className="text-[10px] text-yellow-200/70">turn {vpanel.turn}/{CFG.turnLimit}</div>
                            <button onClick={() => actRef.current.closeVPanel && actRef.current.closeVPanel()} className="text-[11px] border border-yellow-300/40 rounded px-2 py-0.5 hover:bg-yellow-300/10">CLOSE ✕</button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
                            <div className="rounded border border-red-300/40 bg-red-950/30 px-2 py-1.5">
                                <div className="text-[11px] font-bold">⚔ DOMINATION</div>
                                <div className="h-1.5 rounded bg-black/60 mt-1"><div className="h-full bg-red-400" style={{ width: `${Math.round((vpanel.taken / 3) * 100)}%` }} /></div>
                                <div className="text-[9px] opacity-70 mt-1">{vpanel.taken}/3 rival capitals taken — take a capital and that realm kneels: it keeps its cities, pays you tribute, and never starts a war</div>
                            </div>
                            <div className="rounded border border-sky-300/40 bg-sky-950/30 px-2 py-1.5">
                                <div className="text-[11px] font-bold">🚀 SCIENCE {vpanel.partsDone === 4 ? <span className="text-emerald-300">· READY</span> : null}</div>
                                <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 mt-1">
                                    {(vpanel.parts || ARK_PARTS.map((p) => ({ ...p, funded: 0, done: false }))).map((p) => (
                                        <div key={p.id} className="text-[9px] leading-3">
                                            <div className="flex justify-between opacity-90"><span>{p.name}</span><span>{p.done ? '✓' : `${p.funded}/${p.cost}`}</span></div>
                                            <div className="h-1 rounded bg-black/60"><div className={`h-full ${p.done ? 'bg-emerald-300' : 'bg-sky-300'}`} style={{ width: `${vpanel.space ? Math.round((p.funded / p.cost) * 100) : 0}%` }} /></div>
                                            {vpanel.space && !p.done && (
                                                <button onClick={() => actRef.current.pickPlate && actRef.current.pickPlate(p.id)}
                                                    className={`mt-0.5 w-full rounded border px-1 py-0.5 text-[9px] transition-colors ${vpanel.queuedPlates && vpanel.queuedPlates.includes(p.id) ? 'border-amber-300/60 bg-amber-700/40 text-amber-100' : 'border-sky-300/40 bg-sky-900/40 hover:bg-sky-400/20 text-sky-100'}`}>
                                                    {vpanel.queuedPlates && vpanel.queuedPlates.includes(p.id) ? `QUEUED · ${vpanel.yardName}` : `⚒ WELD AT ${vpanel.yardName}`}
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                                {vpanel.space && vpanel.partsDone < 4 && (
                                    <div className="flex items-center gap-1 mt-1 text-[9px]">
                                        <span className="opacity-70">YARD</span>
                                        <button onClick={() => actRef.current.cycleYard && actRef.current.cycleYard(-1)} className="border border-white/30 rounded px-1.5 py-0.5 hover:bg-white/10">◀</button>
                                        <span className="min-w-[70px] text-center text-sky-200">{vpanel.yardName}</span>
                                        <button onClick={() => actRef.current.cycleYard && actRef.current.cycleYard(1)} className="border border-white/30 rounded px-1.5 py-0.5 hover:bg-white/10">▶</button>
                                        <span className="opacity-50 ml-1">Q welds the next plate · cities weld in parallel</span>
                                    </div>
                                )}
                                <div className="text-[9px] opacity-70 mt-1">{vpanel.space ? `THE ARK · ${vpanel.partsDone}/4 plates welded · ${vpanel.ark}/${vpanel.needArk} ⚒ — one plate at a time per city, any order, parallel yards` : 'reach Spaceflight, then weld Cockpit, Booster, Stasis & Launch in your cities'}</div>
                            </div>
                            <div className={`rounded border px-2 py-1.5 ${vpanel.lead && vpanel.tour >= vpanel.needTour ? 'border-amber-300/50 bg-amber-950/30' : 'border-white/15 bg-black/30'}`}>
                                <div className="text-[11px] font-bold">☼ TOURISM {vpanel.lead && vpanel.tour >= vpanel.needTour ? <span className="text-emerald-300">· LEADING</span> : null}</div>
                                <div className="h-1.5 rounded bg-black/60 mt-1"><div className="h-full bg-amber-300" style={{ width: `${Math.min(100, Math.round((vpanel.tour / vpanel.needTour) * 100))}%` }} /></div>
                                <div className="text-[9px] opacity-70 mt-1">{vpanel.tour}/{vpanel.needTour} tourists — wonders pay 3, luxuries 1, half of every turn&apos;s culture — lead every living rival to be crowned; an age ahead, your book counts double against younger courts</div>
                                <div className="text-[9px] opacity-50 mt-0.5">❦ {vpanel.cult} lifetime culture — the world&apos;s memory, not the crown</div>
                            </div>
                        </div>
                        <div className="text-[10px] tracking-[0.3em] text-yellow-400/80 border-b border-yellow-300/20 pb-1 mb-2">THE RIVAL TRACKS</div>
                        {/* #2128 item 2: multiplier badges flip in when the ×N changes (the span is keyed on its value, so React remounts it at the crossing). */}
                        <style>{`@keyframes civv-pop { from { opacity: 0; transform: rotateX(80deg) scale(1.6); } 60% { opacity: 1; transform: rotateX(-12deg) scale(1.15); } to { opacity: 1; transform: none; } } .civv-badge { animation: civv-pop .45s ease-out; transform-origin: 50% 0; }`}</style>
                        {vpanel.rivals.map((r) => (
                            <div key={r.id} className={`mb-1 rounded border px-2 py-1 text-[11px] ${!r.alive ? 'border-white/10 bg-black/30 text-white/30' : 'border-white/15 bg-black/20'}`}>
                                <span className="inline-block w-2.5 h-2.5 rounded-sm mr-1.5 align-middle" style={{ background: r.hex }} />{r.name}
                                {!r.alive ? (r.vassal != null ? <span className="ml-2 text-red-300">— fell a vassal of {CIVS[r.vassal]?.name || 'a rival'}</span> : ' — destroyed') : r.vassal != null ? (
                                    <>
                                        <span className="ml-2 text-amber-300">— VASSAL of {CIVS[r.vassal]?.name || 'a rival'} · tribute flows, puppet peace</span>
                                        <span className="ml-2 opacity-80">☼ {r.tour}</span>
                                        {r.mult > 1 && <span key={`tm${r.id}-${r.mult}`} className="civv-badge inline-block ml-1 text-emerald-300">×{r.mult} vs them</span>}
                                        {r.back > 1 && <span key={`ym${r.id}-${r.back}`} className="civv-badge inline-block ml-1 text-red-400 animate-pulse">×{r.back} vs you</span>}
                                        {r.ark > 0 && <span className="ml-2 text-sky-300">ARK {r.partsDone}/4</span>}
                                    </>
                                ) : (
                                    <>
                                        <span className="ml-2 opacity-80">☼ {r.tour}</span>
                                        {r.mult > 1 && <span key={`tm${r.id}-${r.mult}`} className="civv-badge inline-block ml-1 text-emerald-300">×{r.mult} vs them</span>}
                                        {r.back > 1 && <span key={`ym${r.id}-${r.back}`} className="civv-badge inline-block ml-1 text-red-400 animate-pulse">×{r.back} vs you</span>}
                                        {r.ark > 0 && <span className="ml-2 text-sky-300">ARK {r.partsDone}/4</span>}
                                        {r.space && r.ark === 0 && <span className="ml-2 text-sky-300">SPACEFLIGHT!</span>}
                                        {r.origFall && <span className="ml-2 text-red-300">original capital fallen</span>}
                                    </>
                                )}
                            </div>
                        ))}
                        <div className="text-[10px] text-yellow-200/60 mt-2">the arcade golden age still shines: grow the capital to size {vpanel.goal} · first crown across any line wins · I closes</div>
                    </div>
                </div>
            )}

            {screen === 'play' && helpOpen && (
                /* #8682 art pass: the HOW-YOU-WIN card wrapper carried no z, so the
                   z-50 HUD strip (#6205 dock) painted OVER the modal — the command
                   row rode the card's text at the first-launch frame (text-over-text,
                   ART.md bar 6). The modal is the topmost layer while it is open:
                   z-[60] clears the chrome stack, and the strip's buttons behind it
                   are correctly unreachable until GOT IT. */
                <div className="absolute inset-0 z-[60] flex items-center justify-center pointer-events-none px-4 max-sm:pointer-events-auto max-sm:bg-black/70">
                    {/* #6205 e″ pass: the HOW YOU WIN card auto-opens in startPlay and
                        used to dock at top-16, putting its top edge through the HUD
                        strip row and its top-right corner under the WATCH pill. Center
                        it as a modal so the whole top band (chrome, strip, pill) stays
                        clear; the card is pointer-events-auto and closes on GOT IT.
                        #8697 r4 (phone): at 390x844 the centered card's top edge sliced
                        the P/U command row in half and buried A/G/D/I behind it — the
                        very buttons the card tells you to press. On narrow screens it is
                        now a true modal: dim backdrop + pointer catch, so no chrome
                        slices behind the card edge and the strip stays unreachable until
                        GOT IT (as #8682 intended); max-h/scroll mirrors the panel modals. */}
                    <div className="pointer-events-auto max-w-[min(92vw,560px)] rounded-lg border border-amber-300/50 bg-black/85 px-4 py-3 font-mono text-amber-100 text-[11px] leading-5 shadow-[0_14px_50px_#000] max-sm:max-h-[80vh] max-sm:overflow-y-auto">
                        <b className="text-amber-300 tracking-widest">HOW YOU WIN</b> — take all 3 rival capitals, or reach Spaceflight and launch the ARK, or out-shimmer every rival in TOURISM; growing your capital to size {GOAL} is the golden shortcut.
                        <div className="opacity-80 mt-1">E settles · 1–4 build · Space ends the turn · drag to pan · right-drag orbits · Home re-centers · I tracks all three races (Q welds an Ark plate).</div>
                        <div className="opacity-80 mt-1 text-rose-200/80">NAVAL SUPPLY — keep a hull within {CFG.navalSupply} sea hexes of a friendly coastal port (own, vassal, or allied city-state); far hulls wear −{CFG.navalAttrition} every turn and sink in the deep.</div>
                        <button onClick={() => setHelpOpen(false)} className="mt-2 border border-amber-300/50 rounded px-3 py-0.5 hover:bg-amber-300/10 text-amber-200">GOT IT</button>
                    </div>
                </div>
            )}

            {/* #11765 — the sword's choice: a realm kneels at the player's feet
                and the fate is the player's to speak. Blocking modal (backdrop
                catches pointers), three fates, one card — the GOT IT pattern. */}
            {screen === 'play' && kneelChoice && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 pointer-events-auto">
                    <div className="pointer-events-auto max-w-[min(92vw,560px)] rounded-lg border border-amber-300/50 bg-black/85 px-4 py-3 font-mono text-amber-100 text-[11px] leading-5 shadow-[0_14px_50px_#000]">
                        <b className="text-amber-300 tracking-widest">{kneelChoice.name.toUpperCase()} KNEELS</b> — {kneelChoice.capital.toUpperCase()} HAS FALLEN. {kneelChoice.casus.toUpperCase()}.
                        <div className="opacity-80 mt-1">Speak the fate of the realm:</div>
                        <div className="flex flex-wrap gap-2 mt-2">
                            <button onClick={() => actRef.current.chooseKneel && actRef.current.chooseKneel('puppet')} className="border border-amber-300/50 rounded px-3 py-1 hover:bg-amber-300/10 text-amber-200 text-left">KNEEL AS PUPPET<span className="block opacity-70">tribute pays uphill · it keeps its banner</span></button>
                            <button onClick={() => actRef.current.chooseKneel && actRef.current.chooseKneel('liberate')} className="border border-amber-300/50 rounded px-3 py-1 hover:bg-amber-300/10 text-amber-200 text-left">LIBERATE<span className="block opacity-70">it walks free · your gift, your friend · the seat stays your spoil</span></button>
                            <button onClick={() => actRef.current.chooseKneel && actRef.current.chooseKneel('annex')} className="border border-amber-300/50 rounded px-3 py-1 hover:bg-amber-300/10 text-amber-200 text-left">ANNEX<span className="block opacity-70">all its cities and treasury · unrest may defect</span></button>
                        </div>
                    </div>
                </div>
            )}

            {screen === 'attract' && (
                <div className="absolute inset-x-0 top-4 text-center pointer-events-none">
                    <h1 className="text-5xl font-black tracking-wide" style={{ color: '#e8c56a', textShadow: '0 2px 0 #6b4a12, 0 10px 26px #000' }}>CIVILIZATION</h1>
                    <p className="text-amber-200/90 font-mono mt-1 text-sm tracking-[0.3em]">FROM THE FIRST SETTLER TO THE LAST ROCKET</p>
                    <p className="text-white font-mono font-bold mt-3 animate-pulse">TAP / PRESS ANY KEY</p>
                    <span className="block mt-2 text-xs text-white/50 tracking-widest">{WATCH_ATTRACT_HINT}</span>
                    <AttractMessage
                        className="text-amber-100/80 font-mono text-[11px] mt-3 px-8 leading-5"
                        messages={[
                            `WIN ONE OF THE THREE CROWNS · OR GROW YOUR CAPITAL TO SIZE ${GOAL} BY TURN ${CFG.turnLimit}`,
                            'TAP A TILE TO MOVE · E SETTLES A CITY',
                            'DRAG PANS · HOME RE-CENTERS',
                            'SPACE ENDS THE TURN',
                        ]}
                    />
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/72 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${end.win ? 'text-yellow-300' : 'text-red-400'}`}>
                        {end.type === 'domination' ? 'DOMINATION' : end.type === 'science' ? 'SCIENCE VICTORY' : end.type === 'culture' ? 'CULTURE VICTORY' : end.win ? 'AN AGE OF GOLD' : 'HISTORY PASSED YOU BY'}
                    </h2>
                    <p className="text-lg mb-1">{end.win
                        ? (end.type === 'domination' ? (kneelCopy(end.why) || 'Every rival capital flies your colours.')
                            : end.type === 'science' ? 'Cockpit, Booster, Stasis, Launch — the Ark leaves the ground, and the future remembers Rome.'
                                : end.type === 'culture' ? 'Travelers cross every sea for your wonders — the world sings in Latin.'
                                    : `Your capital reached size ${end.size} by turn ${end.turn}`)
                        : `${end.why}`}</p>
                    {end.curve ? <p className="text-[11px] text-amber-200/85 mb-3 max-w-[560px] leading-5">TEACHING — THE CROWN WAS ERA-BOUGHT: your raw book ☼ {end.curve.raw} trailed {end.curve.name}&apos;s {end.curve.theirs}; the age gap counts it ×{end.curve.mult}, and {Math.floor(end.curve.raw * end.curve.mult)} vs {end.curve.theirs} won the courts. End an age ahead and every younger court is worth double.</p> : null}
                    <p className="text-sm text-amber-200/80 mb-4">Eight stages of the arcade campaign, all live: the world of Civilization V, from the first settler to the last rocket.</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'CIVILIZATION V')} onResume={handleResume} />}
            {/* #1637 WATCH — the witness brain runs the empire; any input takes over. */}
            {play && watching && (
                <WatchToast className="z-50" />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {play && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {/* #11679 art pass: the pad is the phone affordance (the shell law
                renders VirtualControls for mobile), and on desktop its left-half
                float-stick zone swallowed tile clicks AND tile hover — the zone
                hit-tests over the canvas with mouse handlers. coarse-pointer
                gating keeps the phone pad byte-for-byte and gives the desktop
                mouse the whole map back. */}
            <VirtualControls visible={coarse && play && !paused && !panelOpen && !wOpen && !pOpen && !uOpen && !gOpen && !dOpen && !bOpen && !vOpen} secondAction={{ label: 'E', code: 'KeyE' }} />
        </div>
    )
}

export default CivilizationVGame
