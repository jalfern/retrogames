// GRIND CITY — the cabinet. The park lives in ./park.js (one analytic surface
// the sim rides and the renderer triangulates), the rules in ./sim.js (pure,
// seeded, 60 Hz), the autopilot in ./planner.js, the look in ./art.js. This
// file only paints, listens and makes noise.

import React, { useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
// #8364 — the pad's situation verbs (#8296 store): the game publishes what
// the buttons mean RIGHT NOW; the faces swap, no re-render cascade.
import { setPadVerbs, clearPadVerbs } from '../../components/padVerbs'
import AttractMessage from '../../components/AttractMessage'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, exposeFeedbackState, unexposeFeedbackState, seedFromQuery, contractHoldsLoop } from '../../utils/gameContract'
import { makeGame, step, stateOf, hashState, packIn, unpackIn, SCORE_GOAL, REPLAY_MAX, REPLAY_MIN, replayWorthy, betterLine, beatsLine, encodeLine, decodeLine, validBank, packRun, unpackRun, validRun, SPECIAL_MAX, CHALLENGES, CHALLENGE_BONUS, STAGES_KEY, packStages, validStageStore, applyRig, RIG_POP, RIG_ROLL, RIG_LAND, SPOT_LINE_PTS, PUSH_CAP, CROUCH_MIN, MANUAL_SPIN_MAX, ladderCap, RUNG_FLOW_CAP, DARE_KICK_CAP, RAIL_FAST, railJuice, STEEL_RING, steelOf, TELL_WARN } from './sim.js'
import { exitAimOf } from './sim.js'   // #10530 visual leg: the aim law — its own line so the slice-142/149 import pins keep their exact braces (the #6045 shape)
import { parkBoxOf } from './sim.js'   // #10936 the park box — the lens' own clamp reads the sim's own bounds from one place
import { lineAheadOf } from './sim.js'   // #10530 item 4: the chain law — its own line, same shape (the #6045 shape)
import { STAGES, LADDER, PARKS, clampStage, numWord } from './levels.js'
import { botPad, makeBot } from './planner.js'
import { makeSearchBot, searchPad } from './search.js'
import { armRival, makeBotLine, paceAxis, paceFlipStep, paceRead, PACE_DEADBAND_L, PACE_WINDOW, raceDelta, raceReadText, raceVerdict } from './ghost.js'
import { STEP, bedVoices, landThud, landSquash, chainLadder, ATTRACT_SFX, KEEPER_SLOT_KEYS, buyChime, equipChime, bedSwell, bedDrop, rollVoice, rollRuns, ROLL_MAX, rollSlip, ROLL_SLIP_T, flowVoice, flowBed, giftLand } from './music.js'
import { flowRead, flowCallStep, flowGift, flowKeepStep, flowKeptTier, flowKeepBonus, flowGiftKept, FLOW_TIERS } from './flow.js'
import { FLOW_ECHO_T } from './flow.js'   // #6045 item 3 (slice 201): the resume echo's honest life — its own line so the slice-185 import law keeps its exact braces
import { newRecap, foldRecap, recapSummary, recapText } from './recap.js'
import { HINTS, HINT_TTL, pickHint, eatBeat, wantsCard, validFlags, pickDemo, demoDone, DEMO_MIN, demoFloor, DEMO_LABELS, DEMO_BEATS, LOOP_EXTRA, chipText, padVerbsFor } from './coach.js'
import { drawStageFace, FACE_W, FACE_H } from './faces.js'
import { applySkyEnvironment, SKY_ENV_INTENSITY, applyLookGrade, lookKeyForStage, buildPark, buildSky, buildLetters, buildGems, buildRoofLine, buildSkater, poseSkater, carveLean, carveGate, carveTruckRoll, wreckBoard, WRECK_T, WRECK_LAND, WRECK_T2, nollieNose, setPoseWindScale, setPosePop, posePop, applyDeck, applyWear, buildParticles, buildSecretHint, emit, burst, dust, stepParticles, buildTrace, pushTrace, clearTrace, stepTrace, buildCity, buildEdge, buildLife, stepLife, buildSpeedwayLine, buildCrestLine, buildGroundMarks, buildDeckWords, buildPuddles, buildViadSheen, buildRipples, rippleSwell, splash, wordPaintTexture, arcWordGeometry, resampleDevs, seatWordGeometry, buildCrownMonument, buildPolishLayers, steelSpark, STEEL_DUST, CARRY_DUST, CONCRETE_MIST, TUCK_V0, TUCK_V1, TUCK_CARVE, resetParticleSeed, updateSkyRig, SUN_BASE_INT, buildExitMarker, RAIL_R } from './art.js'
import { buildChainMarkers } from './art.js'   // #10530 item 4: the chain markers — its own line so the art import's pinned braces stand (the #6045 shape)
import { SLOTS, SHOP_KEY, SHOP_KEY_V2, SHOP_KEY_V1, SOCKS_PRICE, WALLET_CAP, freshShop, loadShop, packShop, bankGems, capLoss, sellSocks, canBuy, buy, equip, styleOf, wornSet, slotOf, fullyDressed, rigOf } from './shop.js'
import { RIDERS, RIDER_KEY, isRider, loadRider, packRider, applyRider, defaultRider } from './riders.js'   // #7970 — the rider-select half: a stance on the rig, never a new body
import { riderLook } from './riders.js'   // #12293 — the persona's four hues tint the select rows (a second line on purpose: the #7970 pin holds the roster import byte-identical)
import { stanceRead } from './riders.js'   // #11921 — the shelf's trade read: the stance against YOUR rig (its own line so the #7970 import pin keeps its exact braces — the #6045 shape)
import { stanceTell } from './riders.js'   // #11932 — the run's own stance tell: the same read the shelf speaks, plus the channel paying NOW (its own line, the #6045 shape)
import { keeperGreet, keeperBuy, keeperEquip, keeperSell, keeperRefuse, keeperChatter } from './keeper.js'

// #7780 (SQUADS 2/5) — the judging camera, landed properly from the #7554
// throwaway (qa/squads1b@0f09929, camera block only; the damage hooks stay
// there). ?judgecam=1 puts the lens side-on at a fixed distance, a pure
// function of the skater's state — no shake, no bank, no solid-body solve, no
// speed FOV. Same route ⇒ same view, frame for frame, which is what the
// baseline recorder's pair-diff proof requires. The shipped cabinet never sees
// it unless the URL carries ?judgecam.
const JUDGE_PARAMS = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
const JUDGE_CAM = !!(JUDGE_PARAMS && JUDGE_PARAMS.has('judgecam'))

// #7780 — deterministic noise for presentation jitter (the stall-comb sparks
// and the camera shake). Unseeded Math.random in the tick path broke the
// baseline recorder's frame-identity proof: two recordings of the same commit
// diverged pixel for pixel while the sim route stayed byte-identical. This is
// the same look — jitter seeded by the sim tick alone — reproducible on any
// machine, which is what the critic's pair-diff needs.
const jnoise = (t, k) => { const x = Math.sin(t * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }

// #4115 item 2 — the talking clerk's cadence (module scope so keeperSay's
// identity stays stable): one glyph per TYPE_MS, one voice blip per BLIP_MS.
// KEEPER_NOTES gives every mood a contour; blips ride the whole line, so a
// long "no" falls for as long as it takes to say.
const TYPE_MS = 40
const BLIP_MS = 160
const KEEPER_NOTES = {
    wow: [523, 659, 784, 1046],
    happy: [587, 740, 880],
    hello: [494, 659, 784],
    no: [300, 260, 220, 180],
    idle: [392],
}
import { GEMS, RAILS, nextObjective, LETTERS, lettersAt, sessionTagAt, leaseCallAt, leaseMoversAt, deckWordsAt, tourPathAt, recapPathAt, TOUR_FLY, TOUR_LOOK_LIFT, TOUR_LETTER_FLOAT, TOUR_DOLLY, tourBreathScaleAt, HALF_PLATE, tourFlyPoseAt, tourBoundsOf, tourTotalOf, parkHeight, meshHeightAt, presentationDelta, PRES_CLAMP_MS, railAt, STAGE10, ARC10 } from './park.js'
import { makeWear, wearReset, wearFromEvents, wearFade } from './wear.js' // #3941 slice 170 — the park remembers the run: the laws live in wear.js, the cabinet only feeds and blits; slice 179 — wearFade, the dissolve the wipe arms
import { makePuddles, puddleReset, puddleTick, puddleSplash } from './puddles.js' // #3941 slice 198 — the park holds water: named puddles at the true basins; the laws live in puddles.js, the cabinet only feeds the board's facts and spends the throw
import { makePolish, polishReset, polishFromEvents, polishFade } from './polish.js' // #3941 slice 172 — the steel remembers the run: same discipline, one byte more (the latch's own ri); slice 179 — polishFade, the same dissolve on the strips
import { loadHabit, habitEff, habitBank, loadDwell, dwellCredit, dwellSee, storeLost } from './habit.js'
// #3941 slice 101 — NAMED AMNESIA: the apology names what it lost. A
// memory that survived is never mourned — the line is chosen by which keys
// failed to answer at boot. The habits line rides slice 100 verbatim (the
// park's memory IS its habits); stares get their own grief; both says so.
const AMNESIA_COPY = {
    habits: 'SAVED HABITS RESET — THE PARK LOST ITS MEMORY',
    stares: 'SAVED STARES RESET — THE PARK FORGOT YOUR REWATCHES',
    both: 'SAVED HABITS + STARES RESET — THE PARK LOST ITS MEMORY',
}
// #7715 polish — THE LONG LINE's rim is the LAST rail in RAILS (park.js appends
// it so every old grind.ri index rides untouched); its end pop drops the rider
// off the pool's east lip into the bowl. This index is how the cabinet tells
// that pop from every other one. Pure module read — sim.js untouched.
const RIM_RI = RAILS.findIndex((r) => r.id === 'rim')
// #3941 slice 167 — SPEED IS FELT AS SPEED (#5668): SSX's radial velocity
// streaks. The gate opens where the ride-tell saturates (RIDE_FAST, 11.5 m/s —
// the lens stops opening there, so the streaks are the NEXT tell, not a
// duplicate) and fulls a breath under the ceiling (MAXV 14, #8520 — the
// streaks are the ceiling tell now). Golden-angle
// spacing keeps the rays even with no random byte; the alpha ladder is a fixed
// hash of the index, so the field is deterministic across reloads.
const STREAK_N = 18
const STREAK_V0 = 11.5
const STREAK_V1 = 13.5
const STREAK_ANG = Array.from({ length: STREAK_N }, (_, i) => Math.round(((i * 137.508) % 360) * 10) / 10)
const STREAK_A = Array.from({ length: STREAK_N }, (_, i) => Math.round((0.4 + 0.32 * (((i * 7919) % 13) / 13)) * 1000) / 1000)
// #3941 slice 102 — WRECKAGE READER: the apology names the KEY; the wreckage
// still says the WORDS. A torn JSON corpse keeps whatever its bytes still show
// — complete `"WORD":` key shapes survive truncation, their counts rarely do.
// wreckage() reads ONLY bytes storeLost already judged dead (parsable bytes
// answer for themselves — a living store is never scanned and its words are
// never read aloud), and only what is literally still in them: complete,
// uppercase, 3–12 characters. A truncated key (`"KE`) is unknowable and stays
// silent; so does a corpse that shows nothing. Zero new storage reads — the
// strings are already in the cabinet's hand. The cap lives at the merge: three
// names on the card, `+N` for the rest the bytes still hold.
const wreckage = (raw) => {
    if (typeof raw !== 'string' || raw.trim() === '') return []
    try { JSON.parse(raw); return [] } catch { /* dead bytes — read what they still say */ }
    const names = []
    const seen = new Set()
    for (const m of raw.matchAll(/"([A-Z][A-Z0-9]{2,11})"\s*:/g)) {
        if (!seen.has(m[1])) { seen.add(m[1]); names.push(m[1]) }
    }
    return names
}
// #3941 slice 103 — LAST CENSUS: the wreckage could name its survivors but never
// size its loss — `+N` said "at least", and an exact count from dead bytes would
// be a lie (garbage keeps rarely all it held). Honesty needs redundancy WRITTEN
// WHILE ALIVE: every save that lands a store also lands a tiny census of it, and
// a dead store that still has its census can state the exact truth — how many
// words it held at the last roll. census() reads only the MIRROR's bytes (the
// store itself is judged by storeLost; the mirror never overrules a judge): a
// missing, blank, unparseable, fractional, zero or implausible count stays
// silent — an unknowable census is a quiet census, and the whisper falls back to
// the slice-102 salvage. n ≤ 9999 is plausibility, not a promise: the park
// holds far fewer distinct words than that, and a bigger number is a broken
// mirror, not a big memory.
const census = (raw) => {
    if (typeof raw !== 'string' || raw.trim() === '') return null
    let o = null
    try { o = JSON.parse(raw) } catch { /* dead mirror — silence */ }
    if (!o || typeof o !== 'object') return null
    const n = o.n
    return Number.isInteger(n) && n > 0 && n <= 9999 ? n : null
}
// #3941 slice 104 — the whisper's beat on the recap chip: world seconds the
// crane holds the names after its last station (presentation clock, like every
// timer here — the 2 s stare promise measures separately and is untouched).
const WHISPER_T = 1.4
import { makeCamRig, camClearance, camPose, camPinch, camBank, FOV_PIN, FOV_RIDE, rideJuice, corridorHits, makeFadeState, FADE_MID } from './camrig.js'
import { FADE_PROPS, SUN_POS } from './ambience.js' // #10454 L11 — the corridor's column table (drawn dims, one source); #10512 slice 2 — one sun, one source
import { attachRider, syncPersonaPaint } from './rider.js'

const FIXED_DT = 1000 / 60
const DT = FIXED_DT / 1000
const freshSeed = () => (Date.now() ^ Math.round(performance.now() * 1024)) >>> 0
// scratch vectors for the deck-paint tilt (#3941 slice 64) — no per-frame allocs
const UPV = new THREE.Vector3(0, 1, 0)
const TMPV = new THREE.Vector3()
const TMPQ = new THREE.Quaternion()
const TXZ = new THREE.Vector3(0, 0, 1)
const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`

const PRESS = 'PRESS ANY KEY OR TAP'
// #4121 item 5 — the shelf shows its gear. One 24px icon per row, painted
// from the row's OWN catalog fields (no second palette to drift): a deck is
// its plank + grip tape + wheels, with a rim in its own colour when it glows;
// a helm is a dome + brim; pads are knee-and-shin blocks, and BARE BONES
// (kit 0) reads outlined-only; a skate is a boot over its sole. Chrome rows
// (metal ≥ 0.4) catch a glint. Sold rows dim. The icon is decoration — the
// row text stays the truth — and each carries its gear id for the drive.
const hx = (n) => `#${(n >>> 0).toString(16).padStart(6, '0').slice(-6)}`
// #4173 — the rack hangs graphics, not color swatches: every paid deck earns
// two or three distinctive marks at 24px (the original's rack showed the real
// deck graphic). Marks paint OVER the honest plank/tape/wheels fields above —
// the catalog colors still come from the row's own fields, the marks are the
// brand's signature. Decoration only; the row text stays the truth. PLAIN
// wears no mark — the born-wearing board has no brand to advertise.
const DECK_MARKS = {
    neon: <rect x="3.5" y="11.6" width="17" height="1.3" rx="0.65" fill="#36e0ff" opacity="0.9" />,   // the LINE itself, lane-bright
    maple: (<>
        <path d="M4.5 8.4 H19.5" stroke="#8a5a2b" strokeWidth="0.9" opacity="0.85" strokeLinecap="round" />
        <path d="M4.5 15.6 H19.5" stroke="#8a5a2b" strokeWidth="0.9" opacity="0.85" strokeLinecap="round" />   // open grain on both rims
    </>),
    canary: (<>
        <path d="M8.5 13.4 L12 10.4 L15.5 13.4" stroke="#ffd35e" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="12" cy="14.4" r="0.9" fill="#ffd35e" />   // wing + body, gold on soot
    </>),
    panda: (<>
        <rect x="2" y="11.2" width="20" height="1.8" fill="#e8503a" />   // the street-red split
        <circle cx="7.5" cy="8.4" r="1.1" fill="#14161c" />
        <circle cx="16.5" cy="8.4" r="1.1" fill="#14161c" />   // the pair, watching
    </>),
    feeble: <path d="M13 13.8 L15.5 10.2 M15.5 13.8 L18 10.2" stroke="#ffe9a8" strokeWidth="1" opacity="0.75" strokeLinecap="round" />,   // gritty gold: grip hatch (right of the glint)
    violet: (<>
        <path d="M16.5 10.5 v3 M15 12 h3" stroke="#8f6bff" strokeWidth="1.1" strokeLinecap="round" />
        <path d="M7.5 11.5 v1.8 M6.6 12.4 h1.8" stroke="#36e0ff" strokeWidth="0.9" strokeLinecap="round" />   // the alley hums
    </>),
    midnight: (<>
        <path d="M14.4 9.9 a3.3 3.3 0 1 0 3.5 4.7 a2.6 2.6 0 1 1 -3.5 -4.7 Z" fill="#cdd3ff" opacity="0.9" />   // the quiet plaza's moon
        <circle cx="7.5" cy="12" r="0.7" fill="#ffffff" opacity="0.8" />
        <circle cx="6.2" cy="13.4" r="0.5" fill="#ffffff" opacity="0.6" />
    </>),
    game: <path d="M12.2 13.8 V10.6 L14.1 12 L15.2 9.8 L16.3 12 L18.2 10.6 V13.8 Z" fill="#ff5ea8" />,   // the crown, pink as its wheels
    credits: <path d="M8 15.2 V11.2 M12 15.2 V9.2 M16 15.2 V11.2" stroke="#ffd700" strokeWidth="1.1" strokeLinecap="round" opacity="0.9" />,   // slice 218: the credits roll — three gold lines climbing the silver
    nightbus: (<>
        <rect x="6.2" y="10.4" width="4.2" height="2.2" rx="0.6" fill="#f7d948" />
        <rect x="13.6" y="10.4" width="4.2" height="2.2" rx="0.6" fill="#f7d948" />
    </>),   // slice 218: the night bus's lit windows, yellow as its wheels
    city: <path d="M5 15 V12 H8 V15 M9.6 15 V9.6 H12.8 V15 M14.4 15 V11.2 H17.6 V15" fill="#36e0ff" opacity="0.85" />,   // slice 218: the whole plaza skyline, cyan as its wheels
}
// #3941 slice 34 — the other three racks hang brands too (the honest gap since
// #4173: the deck earned its marks, but helm, pad and skate rows shared one
// silhouette per slot — the swim cap read like the halo, the hi-top like the
// court king). Each paid row now brings its OWN shape at 24px; the born-wearing
// basics ride the slot default (PLAIN's doctrine). The paint stays honest —
// every body is filled from the row's own catalog fields (color/sole/metal),
// only the SILHOUETTE is the brand's. Decoration only; the row text stays the
// truth, and the sim never hears about any of it.
const HELM_ROWS = {
    cranium: (g) => (<>
        <path d="M4.5 14.5 Q4.5 4.5 12 4.5 Q19.5 4.5 19.5 14.5 Z" fill={hx(g.color)} />
        <rect x="2.5" y="14.5" width="19" height="3.5" rx="1.75" fill={hx(g.color)} />
        <rect x="2.5" y="14.5" width="19" height="3.5" rx="1.75" fill="#000000" opacity="0.28" />
        <path d="M12 4.8 V14.2" stroke="#7c1d10" strokeWidth="1.1" strokeLinecap="round" />
        <rect x="8" y="6.8" width="1.8" height="4.4" rx="0.9" fill="#7c1d10" opacity="0.85" />
        <rect x="14.2" y="6.8" width="1.8" height="4.4" rx="0.9" fill="#7c1d10" opacity="0.85" />
        <circle cx="4" cy="16.2" r="0.8" fill="#cfd6de" />
        <circle cx="20" cy="16.2" r="0.8" fill="#cfd6de" />   // keel, twin vents, riveted brim — hard knock
    </>),
    swim: (g) => (<>
        <path d="M5 13.6 Q5 4.6 12 4.6 Q19 4.6 19 13.6 Q15.6 15 12 13.9 Q8.4 12.9 5 13.6 Z" fill={hx(g.color)} />
        <circle cx="12" cy="5.6" r="1" fill="#ffffff" opacity="0.5" />
        <path d="M8.4 6.6 Q12 8.4 15.6 6.6" stroke="#0d7d99" strokeWidth="0.9" fill="none" opacity="0.7" strokeLinecap="round" />   // no brim bar at all — the pool deck's own line
    </>),
    bucket: (g) => (<>
        <path d="M6.8 5.5 H17.2 L19 15.6 H5 Z" fill={hx(g.color)} />
        <rect x="4.5" y="15.6" width="15" height="2.8" rx="1.4" fill={hx(g.color)} />
        <rect x="4.5" y="15.6" width="15" height="2.8" rx="1.4" fill="#000000" opacity="0.28" />
        <path d="M7.6 5.5 Q12 1.4 16.4 5.5" stroke="#5b6470" strokeWidth="1.2" fill="none" strokeLinecap="round" />   // flat-top flowerpot with a bail handle — hardware-store DIY
    </>),
    halo: (g) => (<>
        <ellipse cx="12" cy="4.6" rx="7.2" ry="1.8" fill="none" stroke="#ffe9a8" strokeWidth="1.3" />
        <path d="M4.5 14.5 Q4.5 5.6 12 5.6 Q19.5 5.6 19.5 14.5 Z" fill={hx(g.color)} />
        <rect x="2.5" y="14.5" width="19" height="3.5" rx="1.75" fill={hx(g.color)} />
        <rect x="2.5" y="14.5" width="19" height="3.5" rx="1.75" fill="#000000" opacity="0.28" />   // the ring floats above the dome — glorious glare
    </>),
}
const PAD_ROWS = {
    shell: (g) => (<>
        <path d="M8.2 3 H15.8 Q17.4 3 17.4 4.6 V18.4 Q17.4 21 14.6 21 H9.4 Q6.6 21 6.6 18.4 V4.6 Q6.6 3 8.2 3 Z" fill={hx(g.color)} stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
        <path d="M12 4.5 V19.5" stroke="#b06a10" strokeWidth="1" opacity="0.8" strokeLinecap="round" />
        <rect x="6.6" y="8" width="10.8" height="1.6" rx="0.8" fill="#14161c" opacity="0.6" />
        <rect x="6.6" y="15" width="10.8" height="1.6" rx="0.8" fill="#14161c" opacity="0.6" />   // one long plate to the ankle — shins, not knees
    </>),
    knees: (g) => (<>
        <circle cx="12" cy="9.5" r="6.6" fill={hx(g.color)} stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
        <circle cx="12" cy="9.5" r="2.9" fill="#ffffff" opacity="0.22" />
        <rect x="7.4" y="17" width="9.2" height="1.8" rx="0.9" fill={hx(g.color)} />
        <rect x="7.9" y="20.2" width="8.2" height="1.8" rx="0.9" fill={hx(g.color)} />   // round hard cap over the joint, twin straps below
    </>),
    crash: (g) => (<>
        <rect x="5" y="3" width="14" height="9.5" rx="3.5" fill={hx(g.color)} stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
        <rect x="6.5" y="13.5" width="11" height="7.5" rx="2.5" fill={hx(g.color)} stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
        <path d="M8.4 5.2 L12 7.4 L15.6 5.2" stroke="#0e3a24" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M9.2 15.6 L12 17.4 L14.8 15.6" stroke="#0e3a24" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />   // hazard chevrons on both blocks — crash and keep rolling
    </>),
    fullkit: (g) => (<>
        <rect x="4" y="4" width="12.5" height="9" rx="3.2" fill={hx(g.color)} stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
        <circle cx="19" cy="6" r="3.2" fill={hx(g.color)} stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
        <circle cx="19" cy="6" r="1.2" fill="#ffffff" opacity="0.25" />
        <rect x="6.5" y="14" width="11" height="7" rx="2.5" fill={hx(g.color)} stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
        <rect x="6.4" y="6" width="7.6" height="1.3" rx="0.65" fill="#ffffff" opacity="0.32" />
        <rect x="6.4" y="8.4" width="7.6" height="1.3" rx="0.65" fill="#ffffff" opacity="0.22" />   // absorbs everything: shoulder, elbow AND knee in one row
    </>),
}
const SKATE_ROWS = {
    foam: (g) => (<>
        <path d="M4.5 6.5 L4.5 14.5 L20 14.5 L20 11.5 Q16.5 11 13.5 9.6 L10 7.8 Z" fill={hx(g.color)} />
        <path d="M4.8 7.2 Q8 5.4 11 7.4 Q13.4 9 16.2 9.8" stroke="#ffffff" strokeWidth="1.5" fill="none" opacity="0.75" strokeLinecap="round" />
        <path d="M6.5 12.6 Q11 12.2 14.8 10" stroke="#ffffff" strokeWidth="1.1" fill="none" opacity="0.8" strokeLinecap="round" />   // puffy collar + runner's swoosh under a thick foam sole
    </>),
    hiway: (g) => (<>
        <path d="M4.5 2.5 L4.5 14.5 L20 14.5 L20 11.5 Q16.5 11 13.5 9 L10 4 Z" fill={hx(g.color)} />
        <path d="M5.6 4.5 V13" stroke="#e8503a" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M7.6 4 V13" stroke="#e8503a" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />   // the shaft climbs past the ankle — the road stripe runs it
    </>),
    court: (g) => (<>
        <path d="M4.5 3.2 L4.5 14.5 L20 14.5 L20 11.5 Q16.5 11 13.5 9 L10 4.6 Z" fill={hx(g.color)} />
        <circle cx="6.7" cy="6.6" r="2.3" fill="#ffffff" stroke="#c9ced6" strokeWidth="1" />
        <path d="M8.8 8.6 L11.4 6.9 M8.8 6.9 L11.4 8.6" stroke={hx(g.sole)} strokeWidth="1" strokeLinecap="round" />   // padded ankle collar, laces in its own sole-red — the old court
    </>),
    flats: (g) => (<>
        <path d="M4.5 8.4 L4.5 14.5 L20 14.5 L20 12 Q17 11.6 14 10.6 L10.4 8.6 Z" fill={hx(g.color)} />
        <path d="M15.2 11.2 Q17.6 11.8 20 12.2 V14.5 H15.2 Z" fill="#ffe9a8" />
        <path d="M6.5 11.5 H12" stroke="#1a1200" strokeWidth="0.9" opacity="0.45" strokeLinecap="round" />   // gold toes on a low, flat deck line
    </>),
}
const GearIcon = ({ slotKey, g, dim }) => (
    <svg data-q={`icon-${g.id}`} viewBox="0 0 24 24" className={`h-6 w-6 shrink-0 ${dim ? 'opacity-30' : ''}`} aria-hidden="true">
        {slotKey === 'deck' && (<>
            {g.glow > 0 && <rect x="0.5" y="5.5" width="23" height="13" rx="6.5" fill="none" stroke={hx(g.deck)} strokeWidth="1.4" opacity="0.45" />}
            <rect x="2" y="7" width="20" height="10" rx="5" fill={hx(g.deck)} />
            <rect x="5" y="9.5" width="14" height="5" rx="2.5" fill={hx(g.tape)} />
            {g.metal >= 0.4 && <rect x="5.5" y="9.8" width="6" height="1.4" rx="0.7" fill="#ffffff" opacity="0.5" />}
            {DECK_MARKS[g.id] || null}
            <circle cx="7.5" cy="19" r="1.7" fill={hx(g.wheels)} />
            <circle cx="16.5" cy="19" r="1.7" fill={hx(g.wheels)} />
        </>)}
        {slotKey === 'helm' && (<>
            {HELM_ROWS[g.id] ? HELM_ROWS[g.id](g) : (<>
                <path d="M4.5 14.5 Q4.5 4.5 12 4.5 Q19.5 4.5 19.5 14.5 Z" fill={hx(g.color)} />
                <rect x="2.5" y="14.5" width="19" height="3.5" rx="1.75" fill={hx(g.color)} />
                <rect x="2.5" y="14.5" width="19" height="3.5" rx="1.75" fill="#000000" opacity="0.28" />
            </>)}
            {g.metal >= 0.4 && <path d="M7.5 12.5 Q8 7.5 11.5 6.8" stroke="#ffffff" strokeWidth="1.4" fill="none" opacity="0.6" strokeLinecap="round" />}
        </>)}
        {slotKey === 'pad' && (g.kit > 0 ? (PAD_ROWS[g.id] ? PAD_ROWS[g.id](g) : (<>
            <rect x="5" y="3" width="14" height="9.5" rx="3.5" fill={hx(g.color)} stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
            <rect x="6.5" y="13.5" width="11" height="7.5" rx="2.5" fill={hx(g.color)} stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
            <rect x="6.5" y="13.5" width="11" height="7.5" rx="2.5" fill="#000000" opacity="0.22" />
            <rect x="7" y="4.6" width="4.5" height="1.4" rx="0.7" fill="#ffffff" opacity="0.4" />
        </>)) : (<>
            <rect x="5" y="3" width="14" height="9.5" rx="3.5" fill="none" stroke="#ffffff" strokeWidth="1" opacity="0.28" />
            <rect x="6.5" y="13.5" width="11" height="7.5" rx="2.5" fill="none" stroke="#ffffff" strokeWidth="1" opacity="0.28" />
        </>))}
        {slotKey === 'skate' && (<>
            {SKATE_ROWS[g.id] ? SKATE_ROWS[g.id](g) : <path d="M4.5 5 L4.5 14.5 L20 14.5 L20 11.5 Q16.5 11 13.5 9 L10 6.5 Z" fill={hx(g.color)} />}
            <rect x="3" y="14.5" width="18" height="3.5" rx="1.75" fill={hx(g.sole)} />
            {g.metal >= 0.4 && <rect x="6" y="7.6" width="5.5" height="1.3" rx="0.65" fill="#ffffff" opacity="0.55" />}
        </>)}
    </svg>
)
// #3233 tail: the replay's presentation-only speed toggle — 1× → 2× → 0.5× (F).
// Never touches the sim or the log; airborne slo-mo still stacks on top.
const cycleReplaySpeed = (s) => (s === 1 ? 2 : s === 2 ? 0.5 : 1)
const MESSAGES = [
    'RUN 01 · SCORE TARGET · S-K-A-T-E · THE GAP',
    'THE ARROW HUNTS YOUR NEXT LETTER · FOLLOW IT AND THE LINE WRITES ITSELF',
    'THE GAP ARROW MARKS THE LIP · OVER THE HOLE IT FINDS YOUR LANDING',
    'GROUNDED IN THE PIT? THE ARROW READS YOUR FACE · FACING NORTH, THE WALL IS YOUR WAY OUT',
    // #10633 — the words slice: "EVERY LEASE SPELLS" and "MOVES HOUSE … READ THE
    // DROP-IN CALL" were the forge's own shorthand (lease = the seed-picked
    // session, house = the re-seat). The lines now say what the player sees:
    // the letters spell the word in ride order, and the word re-sits between
    // drops with the drop-in call naming where.
    'S-K-A-T-E SITS WHERE THE LINE RIDES — THE LETTERS SPELL THE WORD IN RIDE ORDER',
    'THE WORD MOVES BETWEEN DROPS — THE DRAIN, THE TIP OR THE FOOT RE-SITS S-K-A-T-E · THE DROP-IN CALL NAMES WHERE IT SITS',
    'WHAT TO PRESS: A OLLIES · B PUMPS AND FLIPS · ◀ ▶ STEERS — WHAT HAPPENS: CLEAN TRICKS BANK, A BAIL FORFEITS THE LINE',
    'A = OLLIE · HOLD IN AIR = GRAB · PRESS ON LANDING = MANUAL',
    // #10633 — the words slice: "PAY BY REACH" named the rule in the forge's
    // shorthand; the deeper hold is what a stranger feels, so the line says it.
    'DEEPER GRABS PAY MORE · INDY 60 · NOSEGRAB 90 · MELON 110 · METHOD 140',
    'B = PUMP SLOPES · HOLD ON FLAT GROUND = PUSH OFF · FLIP IN THE AIR · HOLD ON A RAIL = GRAB',
    'HOLD B ON A RAIL = FEEBLE / CROOKED · ARROW-KEY TO BALANCE',
    '↓+A AT A LIP = STALL · LEAN THE METER · PRESS A TO POP',
    'OLLIE ONTO A RAIL TO GRIND · STEER TO BALANCE',
    'EACH UNIQUE TRICK IN THE LINE RAISES THE MULTIPLIER',
    'BAIL AND THE LINE IS FORFEIT — BANK IT CLEAN',
    'GEMS +100 · CARRY SPEED UP THE SOUTH WALL — THE ROOF LINE PAYS',
    'A SHORT LINE WITH LETTERS STILL GETS ITS REPLAY',
    'LAND A ROLLING 180 = SWITCH · EVERY TRICK +25% UNTIL YOU STRAIGHTEN',
    'HOLD ◀/▶ THROUGH A SPIN — BIG AIRS COMMIT 360s AND BEYOND · RELEASE TO FREEZE IT',
    'CLEAN TRICKS CHARGE THE SPECIAL METER · REVERTS + MEGA AIRS COUNT DOUBLE · FULL = IT FIRES ON YOUR NEXT AIR — SCORE ×2',
    'THREE CHALLENGES TOUR THE PARK — GAP BIG AIR · 2 REVERTS · ROOF MEGA — EACH PAYS + A TOUR BONUS',
    // #9607 — the copy is a function of the registry (levels.js), never a
    // hardcoded count: the next park or stage landing moves this line with it.
    `${numWord(STAGES.length)} CARDS · ${numWord(PARKS.length)} PARKS — EVERY CARD OPEN FROM THE START · CROWN A TOUR +1500`,
]

// #3941 slice 169 — the trophy: a device that has crowned the top rung rides
// this line in the attract rotation (the lobby wears the ★ and the hint).
const LADDER_DONE_MSG = 'THE PARK IS YOURS — EVERY RUNG CROWNED'

// #9768 — the card's face: the park's vignette, drawn once per card at the
// fixed resolution faces.js owns (the THPS-picker law — art and name up
// front, so the player chooses by look, not by number). Pure data + canvas
// 2D under the React shell; seven distinct faces, zero per-frame cost.
const StageFace = ({ i }) => {
    const ref = useRef(null)
    useEffect(() => {
        const cv = ref.current
        if (cv) drawStageFace(cv.getContext('2d'), FACE_W, FACE_H, STAGES[i])
    }, [i])
    return <canvas ref={ref} data-q="stage-face" width={FACE_W} height={FACE_H} className="block h-7 w-full shrink-0 [@media(max-height:500px)]:h-5" />
}

const GrindCityGame = () => {
    const stageRef = useRef(null)
    const canvasRef = useRef(null)
    const [screen, setScreen] = useState('attract')      // attract | play | over
    const [paused, setPaused] = useState(false)
    const [mode, setMode] = useState('run')
    const [result, setResult] = useState(null)
    const [best, setBest] = useState(null)   // #3374: {score, letters, won} — attract card memory
    const [allTime, setAllTime] = useState(false)   // #3381: the chip's bank came from storage
    const [sharedPts, setSharedPts] = useState(null) // #3381: a ?line= guest line rides the attract
    const [pendingV, setPendingV] = useState(null) // #3470: a waiting line offers resume on the attract
    // #3941 slice 11 (#3964 finding 4): the first-line flow card on the attract,
    // shown until this device has dropped in once. null = store not read yet.
    const [coachCard, setCoachCard] = useState(null)
    // #3941 slice 13: what the attract demo has shown this visit — the card's
    // live tally (plain local memory; teaching is never persisted, the player's
    // own beats still earn their own lesson in live play).
    const [demoV, setDemoV] = useState({ seen: {}, done: false, sealed: 0 })
    // #3941 slice 16 — the skate shop: `shopV` mirrors the loop's live shop
    // for the chips/screen (the closure owns the truth); `shopOpen` is the till.
    const [shopV, setShopV] = useState(null)   // null = store not read yet
    const [shopOpen, setShopOpen] = useState(false)
    // #9542 — the career ledger: the sim counts tricks/grinds/chains every run
    // and throws the career away; `ledgerV` mirrors the persisted book for the
    // chips/screen (the closure owns the truth), `statsOpen` is the screen.
    const [ledgerV, setLedgerV] = useState(null)   // null = book not read yet
    const [statsOpen, setStatsOpen] = useState(false)
    // #7970 — who you ride as: one stance over the gear rig (multipliers, never
    // free units). Mirrors for the shop screen; the loop closure owns the truth.
    const [riderV, setRiderV] = useState(defaultRider)
    // #11932 — the frame reads the chosen rider through a ref mirror, the
    // screenRef pattern: a useState read inside the loop would be stale.
    const riderTellRef = useRef(defaultRider)
    // #7429 — the phone-HUD gate: on a touch phone the pad owns the bottom
    // band (App.jsx #885: 84px buttons + the stick span), so the centered
    // coach pill and the bottom-right tell cluster (special/rig/switch) would
    // sit UNDER the face buttons. Same query the shell's padBand uses; the
    // pill rides the left band above the pad and the tells stack in the
    // phone-safe right column (the one flow/rival already keep). Presentation
    // only — no sim byte reads this.
    const [phoneHud, setPhoneHud] = useState(() =>
        window.matchMedia?.('(max-width: 480px) and (pointer: coarse)')?.matches === true)
    useEffect(() => {
        const mq = window.matchMedia('(max-width: 480px) and (pointer: coarse)')
        const on = (e) => setPhoneHud(e.matches)
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [])
    const shopOpenRef = useRef(false)
    const statsOpenRef = useRef(false)   // #9542 — the ledger screen's own gate
    // #4173 — the SOLD deflate moment: a one-shot flag set on the transaction
    // tick (presentation-only, like keeperTalk), so reopening the till over
    // long-gone socks never fakes a fresh sale.
    const [soldFlash, setSoldFlash] = useState(false)
    const soldFlashTimer = useRef(0)
    // #3941 slice 191 — THE SOCKS TELL: how many gems the cap ate on THIS
    // shop visit's sock sale (0 = the truncation never happened). Presentation
    // only, like soldFlash: the shop is the property, this is its voice —
    // set on the sale tick, reset when the customer leaves the till.
    const [sockLost, setSockLost] = useState(0)
    // #3941 slice 18 — the keeper's current line (session-only: speech is not
    // property, nothing about it crosses the store boundary).
    const [keeperLine, setKeeperLine] = useState(null)
    const keeperRef = useRef(null)
    // #4115 item 2 — the clerk TALKS: the bubble types (~40 ms/char), the
    // mood's notes ride the whole line at one blip per four characters, and
    // the mouth flaps on that same cadence. The full text stays in the DOM
    // (grindshopdrive reads it mid-type; the reveal is the clip-path anim in
    // index.css). Presentation-only: keeper.js stays pure, and no timer
    // outlives the line, the till, or the page.
    const talkTimers = useRef([])
    const [keeperTalk, setKeeperTalk] = useState({ uid: 0, dur: 0, blips: 0 })
    const clearTalk = useCallback(() => { talkTimers.current.forEach(clearTimeout); talkTimers.current = [] }, [])
    // #4121 item 7 — the shelf keys the voice: pass the clicked row's slot and
    // the mood's contour transposes by that shelf's root (music.js), so the ear
    // learns which shelf a click came from. Greet/chatter pass nothing and stay
    // on the natural root; deck sits at 0, so deck clicks are unchanged.
    const keeperSay = useCallback((line, slotKey) => {
        keeperRef.current = line
        setKeeperLine(line)
        clearTalk()
        const chars = Math.max(1, line.text.length)
        const dur = chars * TYPE_MS
        const blips = Math.max(1, Math.round(dur / BLIP_MS))
        const mul = Math.pow(2, (KEEPER_SLOT_KEYS[slotKey] || 0) / 12)
        const notes = (KEEPER_NOTES[line.mood] || KEEPER_NOTES.idle).map((f) => Math.round(f * mul))
        for (let i = 0; i < blips; i++) {
            const f = notes[Math.floor((i * notes.length) / blips)]   // the contour rides the whole line, not just its start
            talkTimers.current.push(setTimeout(() => {
                if (line.mood === 'no') audioController.playSweep(f, Math.max(140, f - 60), 0.08, 'sawtooth', 0.03)
                else audioController.playTone(f, 0.05, line.mood === 'wow' || line.mood === 'idle' ? 'triangle' : 'square', line.mood === 'idle' ? 0.03 : 0.04)
            }, i * BLIP_MS))
        }
        setKeeperTalk((t) => ({ uid: t.uid + 1, dur, blips }))   // uid re-keys the bubble + mouth so the anims restart per line
    }, [clearTalk])
    useEffect(() => () => { clearTalk(); clearTimeout(soldFlashTimer.current) }, [clearTalk])
    // #8364 — the pad's situation verbs live and die with the game: leaving
    // the route drops the faces back to the registry declaration, so no
    // other title ever inherits a stale moment's words.
    useEffect(() => () => clearPadVerbs(), [])
    // #3941 slice 18 — chatter: while the till is open the keeper keeps
    // talking; every six seconds a fresh bit of shop news re-inks the bubble.
    // Presentation-only timer — the plaza and the sim keep their own clocks.
    useEffect(() => {
        if (!shopOpen) return undefined
        let n = 1
        const t = setInterval(() => {
            if (!shopOpenRef.current) return
            keeperSay(keeperChatter(n++))
        }, 6000)
        return () => clearInterval(t)
        // eslint-disable-next-line react-hooks/exhaustive-deps -- keeperSay is stable (refs + setters only); the till's opening is the clock
    }, [shopOpen])
    // #3941 slice 7 — career stages: the lobby picks a rung (↑/↓). #8321 —
    // every card is open from the start; crowning a tour RECORDS the climb
    // (the store, the bonus, the ceremony) but gates nothing. Persisted via
    // grindcity.stages.v1 (survives the page like the record does);
    // stageSelRef mirrors state for the loop.
    const [stageSel, setStageSel] = useState(0)
    const [stageUnlocked, setStageUnlocked] = useState(0)
    const stageSelRef = useRef(0)
    const unlockedRef = useRef(0)
    // #8321 — the hub tier (#7814 slice 1) is GONE: one tier, nine cards, no
    // door between parks — the select is the first tier, so there is nothing
    // to descend into and no seat to lose.
    // #3941 slice 169 — THE PARK IS YOURS: the ladder's finale flag. The top
    // rung crowned is the one crown with no next; the bit persists in the
    // stage store (wire-compatible — a legacy store reads false) and the
    // park answers the FIRST flip with its biggest voice.
    const [ladderDone, setLadderDone] = useState(false)
    const ladderDoneRef = useRef(false)
    const pausedRef = useRef(false)
    const screenRef = useRef('attract')
    const modeRef = useRef('run')
    const keysRef = useRef({})
    // HUD element refs (written imperatively at 60 Hz; JSX attaches them)
    // #10455 — the pause ledger snapshot: the frame loop mutates it every
    // frame off the same bytes the cut chips read (read = commit); the pause
    // sheet renders it verbatim when '?' opens it.
    const runInfoRef = useRef(null)
    const hud = useRef({
        score: { current: null }, time: { current: null }, combo: { current: null },
        msg: { current: null }, mult: { current: null }, flash: { current: null },
        // #9419 (squad slice — the line trace): the live line readout — the
        // unbanked chain's points × multiplier, top-centre under the clock.
        lineReadout: { current: null },
        letters: { current: null }, gap: { current: null }, tgt: { current: null },
        // #3941 slice 61 — the session chip: which drop-in moment this seed
        // parked the word's first letter at (THE TIP / THE DRAIN / THE FOOT)
        smove: { current: null },
        // #3941 slice 74 — CHIP KICK: the legend line teaching the chip's colour
        // language (■ MOVED · ■ HELD), ridden from the card through +4 s
        moversT: { current: null },
        // #3941 slice 63 — READ YOUR LEASE: the one-shot drop-in card (tag +
        // the lease's whole word, station by station)
        lease: { current: null },
        leaseTag: { current: null },
        leaseLine: { current: null },
        // #3941 slice 56 — the objective arrow: THPS's screen hardware, which
        // way to the next letter (and the gap once S-K-A-T-E is spelled)
        nx: { current: null },
        gem: { current: null }, cut: { current: null }, callout: { current: null },
        // #10865 — the trick-name corner stack: the unbanked line's names
        trickStack: { current: null },
        // #10936 — the edge tell's chip + the pin detector's own memory
        edgeTell: { current: null }, edgePin: { x: 0, z: 0, t: 0 },
        manual: { current: null }, switchT: { current: null }, rigChip: { current: null },
        // #11932 — the stance tell's own chip: the run's voice on the stance
        stanceTell: { current: null },
        // #3941 slice 4 — the special meter's ONE tell + the world tint it paints
        special: { current: null }, tint: { current: null },
        // #3941 slice 5 — the challenge chip: the live objective, top-right
        chalChip: { current: null },
        // #3941 slice 21 — the spot chip: the SPOT LINE sentence's live ask
        // (grind → land out → manual), read off the same three flags the
        // payout gates by.
        spotChip: { current: null },
        // #3941 slice 7 — the stage chip: which ladder rung this run rides
        stageChip: { current: null },
        // #3941 slice 72 — the tour chip: which station the preview crane is
        // over right now (letter · word), centre-top while the flight runs
        tourChip: { current: null },
        // #4555 polish — the lower-half attract text cluster (coach card +
        // message ticker): the crane's clean shot. Faded while the preview
        // flies, back when the board is yours.
        tourHide: { current: null },
        // #3941 slice 6 — the rival chip: the chase line's live score, right column
        rival: { current: null },
        // #3941 slice 186 — the flow chip: the ride's own state (flowRead's
        // tier word), stacked above the rival in the phone-safe right column.
        // MOUNT IS THE GATE like speedPlay: it lives in the play fragment alone.
        flow: { current: null },
        speed: { current: null },
        // slice 158 — the PLAY-side speed chip (#3941, stage 3): slice 136's
        // rung-flash voice was DEAD in play (it wrote `hud.speed`, which
        // only mounts inside the replay block — the README slice-145 note).
        // This chip mounts inside the play block, so the MOUNT is the gate
        // (slice-156 doctrine): nothing writes a play chip while the tape
        // plays. `SPEED +k` only — the dare kick keeps its own shout tail +
        // flash suffix (slice 156): one voice per grant, no re-cut.
        speedPlay: { current: null },
        // slice 167 — the speed-streak field (#5668): 18 radial rays off the
        // vanishing point, gate eased off st.speed. MOUNT IS THE GATE like
        // speedPlay: the field lives in the play fragment alone.
        streaks: { current: null },
        near: { current: null },
        share: { current: null },
        shareChip: { current: null },
        shareFn: { current: null },
        resumeFn: { current: null },
        // #3941 slice 16 — the shop bridge (same pattern as share/resume):
        // the attract/over chips and the shop screen call into the loop.
        shopFn: { current: null },
        // #9542 — the ledger bridge (same pattern as the till): the attract/over
        // chips and the stats screen call into the loop.
        statsFn: { current: null },
        // #8321 — the stage-select bridges (same pattern as shop/resume): the
        // grid's chips and the mode buttons call into the loop.
        pickStageFn: { current: null },
        dropInFn: { current: null },
        styleChip: { current: null },
        // #3941 slice 153 — the simmer chip: the live cooking of the dare's
        // premium mid-ride (read = commit, before the settle — the purse the
        // landing pays is this chip's number, ticking). Hoisted out of the
        // play gate like tourChip: the hunt rides in attract.
        simmer: { current: null },
        // #3941 slice 153 — the hunt's first-lap title card: sells the DARE
        // loop to the walk-by player before the board bites its coping.
        huntCard: { current: null },
        // #5697 slice 170 — the crown card: the ceremony's face. When a rung's
        // tour closes mid-run, the park answers with gold at the rider, the
        // camera's punch and this card — the moment the player SEES, not just
        // hears (slice 169 gave the capstone a voice; this gives it a face).
        crown: { current: null },
        // #3941 slice 11 — the coach chip: one beat of the pump→lip→air loop
        coach: { current: null },
    }).current

    useEffect(() => {
        const canvas = canvasRef.current
        const stage = stageRef.current
        // preserveDrawingBuffer: the harness senses pixels through frame()/
        // drawImage — without the flag a WebGL canvas reads back black. But
        // the flag costs real frames on every device (the driver keeps a
        // readback-friendly buffer alive all session), and every pixel leg in
        // the studio drives the DEV server anyway — openGame exits without its
        // DEV hook. So production ships WITHOUT it (#4644), `?glbuf=1` re-arms
        // it anywhere, and the DEV-only glbuf/glmaa/glshadow=0 knobs price
        // each feature for grindperf's A/B legs.
        const GLQ = new URLSearchParams(window.location.search)
        const LITE = GLQ.has('lite')          // #4644 — the phone profile the checks name
        const PHONE = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
        const BUF = import.meta.env.DEV ? GLQ.get('glbuf') !== '0' : GLQ.get('glbuf') === '1'
        const AA = !(LITE || GLQ.get('glmaa') === '0')
        const SHA = GLQ.get('glshadow') !== '0'
        const DPR_CAP = LITE ? 1 : PHONE ? 1.5 : 2
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: AA, preserveDrawingBuffer: BUF, powerPreference: 'high-performance' })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP))
        renderer.shadowMap.enabled = SHA
        // #9131 — PCFSoft, not Basic: BasicShadowMap is one texel tap with no
        // filtering at all, so every shadow edge stairs into blocky clusters
        // instead of reading as a shadow. PCFSoft is the soft filtered edge the
        // PS2-era bar (#7803, Tony Hawk's Pro Skater) declares. The glshadow
        // knob above and the #7799 pixel lever below stay as they were.
        renderer.shadowMap.type = THREE.PCFSoftShadowMap
        const scene = new THREE.Scene()
        // #8729 inc 6 — GOLDEN HOUR plaza baseline: the fog is sunset haze, not
        // noon blue-grey. This is the shipped state the grade layer captures as
        // the plaza floor; the districts' overrides still win over it.
        scene.fog = new THREE.Fog(0xe9cda6, 60, 200)
        const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 600)

        buildSky(scene)
        // #3941 slice 196 — THE PARK WEARS ITS SKY: the IBL is built from the
        // sky itself (art.applySkyEnvironment shares SKY_GRAD with buildSky),
        // so the metals finally reflect the backdrop instead of the void.
        // Presentation only — zero sim bytes, RUN_V frozen.
        applySkyEnvironment(renderer, scene)
        // #3941 slice 197 — THE GROUND REMEMBERS: the concrete is built with
        // its vertex-color palettes (worn/clean/run/live) on
        // mesh.userData.wearCols; the DEV knobs below swap them for the A/B
        // proofs. Presentation only — zero sim bytes, RUN_V frozen.
        const parkMesh = buildPark(scene)
        // #5655 slice 166 — the park is lived-in: grind trails under every rail
        // and splats at the rail feet / signboards, so the park remembers the
        // thousands of runs before this one.
        buildGroundMarks(scene)
        // #11232 — the speedway's racing line: a decal ribbon seated over the
        // bank, its own geometry at its own resolution (draw-only; the sim
        // never sees a byte).
        buildSpeedwayLine(scene)
        // #11373 — the crest's own line: the same seated ribbon law from the
        // drop-in's apron across all three climbs and the crest green, under
        // the arch (draw-only; the sim never sees a byte).
        buildCrestLine(scene)
        // #3941 slice 170 — THE PARK REMEMBERS: this run paints its own wear
        // into the concrete under the board (grind lines, landings, bails).
        // Session-only: a new line wipes the slate; the sim never sees a wear
        // byte. Slice 199 — THE PARK WEARS YOUR LINE: the blit composites the
        // run's scuffs INTO the park mesh's own vertex palette (worn ← run,
        // weighted by the wear law's own cap) — lit by the sky IBL and AO'd
        // by the park's shade law instead of sitting on top as an unlit
        // overlay (retired with buildWearLayer).
        const wear = makeWear()
        const wearBlit = parkMesh.userData.refreshRun
        // #3941 slice 172 — THE STEEL REMEMBERS: this run's grinds also polish
        // the rails they ride — a strip hugging each cylinder's top, alpha IS
        // the polish. Session-only: a new line wipes the steel with the concrete.
        const polish = makePolish()
        const polishLayer = buildPolishLayers(scene)
        // #3941 slice 198 — THE PARK HOLDS WATER: three named puddles at the
        // park's true basins (puddles.js owns the list, the falloff, the
        // gates). The meshes hug the basin floors; the ripple pool answers
        // every splash; the counts sign the probe. Session-only like the
        // slates: a new line resets the cooldowns, the sim never sees water.
        const puddles = makePuddles()
        const puddleGroup = buildPuddles(scene)
        // #11552 — THE VIADUCT's wet read: the sheen sheet VIAD_LOOK promises,
        // lit at the water's own low roughness over the towpath's ground and
        // the deck top inside the footprint (art.buildViadSheen). Draw-only.
        buildViadSheen(scene)
        const ripples = buildRipples(scene)
        const puddleCounts198 = { trench: 0, pipe: 0, bowl: 0 }
        const letterObjs = buildLetters(scene)
        // #3941 slice 64 — TEACH BY RIDING: the lease's station words ride
        // the deck as paint (art.buildDeckWords); the view loop poses them
        // from deckWordsAt(seed) and wipes each one as its letter banks.
        const deckWords = buildDeckWords(scene)
        // #3941 slice 56 — screen-space projection scratch for the objective arrow
        const nxScratch = [new THREE.Vector3(), new THREE.Vector3()]
        const gemObjs = buildGems(scene)
        const roofLine = buildRoofLine(scene)
        const secretHint = buildSecretHint(scene)
        // #5697 slice 170 — the finale's monument: the plaza's crown, dim until
        // the ladder is done, then lit. View-side dressing (the view loop owns
        // its turn + ignite); the sim never sees it.
        const crownMon = buildCrownMonument(scene)
        // #10530 visual leg — the tip marker: the committed read's aim,
        // drawn. View-side dressing (the view loop arms/hides it off the
        // grind's own field); the sim never sees it.
        const exitMark = buildExitMarker(scene)
        // #10530 item 4 — the chain markers: the line beyond the first link,
        // drawn. Same view-side dressing; the sim never sees it.
        const chainMark = buildChainMarkers(scene)
        const rig = buildSkater(scene)
        // #3941 slice 6 — the rival: the same rig grammar in cyan glass. It is
        // a second skater, not an echo of the player: hoodie + deck recolored,
        // depth-write off so it reads translucent, no shadow — presence, not a
        // duplicate. Hidden until a run-mode line starts.
        const ghostRig = buildSkater(scene)
        ghostRig.g.traverse(o => {
            if (!o.isMesh) return
            o.material.transparent = true
            o.material.opacity = 0.34
            o.material.depthWrite = false
            o.castShadow = false
            const c = o.material.color.getHex()
            if (c === 0xd7332e || c === 0x18b9a5) o.material.color.setHex(0x39d7ff)
        })
        ghostRig.g.visible = false
        // #4315 — the real skater: the shelf's Kenney Mini Skate rig (CC0)
        // rides both bodies once loaded (async; the primitives are the
        // fallback until then, so the frame never waits on the network). The
        // rival gets the cyan-glass treatment on the GLB materials too.
        attachRider(rig)
        attachRider(ghostRig, { ghost: true })
        const fx = buildParticles(scene, LITE ? 0.5 : 1)
        // #9419 (squad slice — the line trace): the rotation arc — the board's
        // own world path ribboned while an airborne trick lives. One gold
        // ribbon in the scene's space; the sim never hears about it.
        const trace = buildTrace(scene)
        // #3941 slice 11 (#3964 finding 7): the plaza sits inside a city —
        // skyline towers, lamps and signs against the walls, walkers on circuits
        // and traffic on a ring road. Backdrop only: no physics, no scoring.
        buildCity(scene)
        // #10454 L11 — THE FOREGROUND FADES: bind the drawn kit groups to their
        // corridor columns ONCE per build, by identity (the kit entry object is
        // the key — FADE_PROPS carries the same reference, never an index).
        // The swap loader replaces children later; the group objects survive,
        // so the binding never goes stale.
        const fadeCols = new Map(FADE_PROPS.map((c, i) => [c.entry, i]))
        const fadeGroups = []
        scene.traverse((o) => {
            const e = o.userData && o.userData.fadeEntry
            if (e && fadeCols.has(e)) fadeGroups.push({ grp: o, ci: fadeCols.get(e), last: 1 })
        })
        const fadeState = makeFadeState(FADE_PROPS.length)
        // Apply one column's opacity to its drawn group: materials clone lazily
        // on the first fade (the meshes' materials are shared across the kit —
        // one prop must never fade its neighbours), the traverse reads the LIVE
        // children so a GLB-swapped lamp fades like a code-drawn palm, and
        // depthWrite follows the opacity so a faded prop never occludes the
        // rider by depth. Shadows ride the mesh's own cast flag through the
        // window — a fully faded prop keeps casting until it un-fades, the
        // honest cost of a 50 ms dissolve.
        const fadeMat = (mat, o) => {
            let m = mat
            if (!m.userData || !m.userData.fadeCloned) {
                m = mat.clone()
                m.userData.fadeCloned = true
                m.transparent = true
            }
            m.opacity = o
            m.depthWrite = o >= 0.999
            return m
        }
        const applyKitFade = (grp, o) => {
            grp.traverse((m) => {
                if (!m.isMesh || !m.material) return
                m.material = Array.isArray(m.material) ? m.material.map((mat) => fadeMat(mat, o)) : fadeMat(m.material, o)
            })
        }
        // #7407: the framed edge — curb on the clamp, sidewalk to the seam
        buildEdge(scene)
        const life = buildLife(scene)

        // #8729 inc 6 — the sun is low and gold (dusk), not white noon: the
        // park's own grade floor, overridable per district like everything else.
        // #10512 slice 2 — and it is ONE sun: the light stands on the dome's
        // own disc (ambience's SUN_POS), azimuth 123.7° at 15.5° elevation —
        // the dusk the sky paints. It used to cast from 44°, a noon the sky
        // never shows: every shadow disagreed with every lit face. The offset
        // is the disc direction at shadow-camera range; frame() keeps it.
        const sun = new THREE.DirectionalLight(0xffc084, 2.7)
        const SUN_OFF = new THREE.Vector3(SUN_POS.x, SUN_POS.y, SUN_POS.z).normalize().multiplyScalar(130)
        sun.position.copy(SUN_OFF)
        sun.castShadow = true
        // #8519 — the shadow camera was a loose ±60 box with the default
        // near/far (0.5/500): a -0.002 bias over a 500-unit depth range is a
        // full metre of slack toward the light, which erased every shadow from
        // anything close to the ground — the whole park read as floating.
        // Tighten the range to the park's own depth span and let normalBias
        // (world-space, depth-range-independent) kill the acne instead.
        sun.shadow.bias = 0
        sun.shadow.normalBias = 0.05
        sun.shadow.camera.near = 1; sun.shadow.camera.far = 200
        sun.shadow.mapSize.set(LITE ? 512 : 1024, LITE ? 512 : 1024)
        // #9131 — the box FOLLOWS the skater: the frame() block below moves the
        // sun and its target together every frame, so the frustum is a ±15 m
        // window around the rider instead of a static ±60 m park box. The same
        // 1024 map goes from ~8.5 to ~34 texels per metre where shadows are
        // actually seen; the judge lens sits 3.6 m off the skater and the haze
        // fog only starts at 60 m, so the window covers what the lens shows.
        // #8519's bias/normalBias and the near/far stay exactly as measured.
        // #10512 slice 2 — the box widens ±15 → ±22: at the disc's 15.5°
        // elevation a shadow runs 3.6x the object's height, so the old box
        // cut every long dusk shadow mid-stride. 1024 over 44 m is ~23
        // texels/m — PCFSoft's soft edge carries the rest (#7803's bar).
        sun.shadow.camera.left = -22; sun.shadow.camera.right = 22
        sun.shadow.camera.top = 22; sun.shadow.camera.bottom = -22
        sun.shadow.camera.updateProjectionMatrix()
        scene.add(sun)
        scene.add(sun.target)   // #9131 — the follow frustum needs a live target matrix
        // #8729 inc 6 — the sky fill warms with the grade: steel-amber above,
        // sand below, a shade down from the noon blue/earth pair.
        const hemi = new THREE.HemisphereLight(0xd8c2a4, 0xa08a70, 1.2)
        scene.add(hemi)
        // #7817 slice 4 — the park wears its district: ONE grade layer re-paints
        // sky dome, fog, sun, hemisphere and IBL per park identity (art.js).
        // `?look=east|plaza` forces the grade anywhere — the East District's
        // harbour haze is cold-judgeable before the stage exists.
        // #7814 — THE BINDING LANDED: the grade rides the card the player
        // picks or the rung the player rides — lookKeyForStage off the stage's
        // own `park` field (slice 1's schema; 'east-district' IS the bind).
        // The lobby previews the selected card's district, the drop-in wears
        // it, and the forced URL key still wins over everything. A same-park
        // cycle is free — the IBL rebuild fires only when the key changes.
        // Presentation only — zero sim bytes.
        const forcedLook = GLQ.get('look')
        let lookKeyNow = null
        const lookGrade = (idx) => {
            // #7770 grew this whitelist for the quarry; #8727 for the commons;
            // #8780 for the lot: the judge can still force any park's grade
            // off the URL, one key per park.
            const k = forcedLook === 'east' || forcedLook === 'quarry' || forcedLook === 'commons' || forcedLook === 'lot' || forcedLook === 'plaza'
                ? forcedLook
                : lookKeyForStage(STAGES[idx] ?? STAGES[0])
            if (k === lookKeyNow) return k
            lookKeyNow = k
            applyLookGrade(scene, renderer, k, { sun, hemi })
            return k
        }
        lookGrade(0)

        // #3381 saved/shared runs — read the store and a ?line= deep link
        // before the first attract sim exists, so yesterday's record or a
        // friend's line is what rides behind the title on load. Both readers
        // are total: junk in the store or the URL falls back to a cold plaza.
        const STORE_KEY = 'grindcity.best.v1'
        let storedBank = null
        try {
            const raw = window.localStorage.getItem(STORE_KEY)
            if (raw) { const b = JSON.parse(raw); if (validBank(b)) storedBank = b }
        } catch { /* private mode or corrupt JSON — the plaza just starts cold */ }
        // #3941 slice 97 habit bank — the tricks this player has banked before,
        // counted ACROSS sessions (slice-96's gap: familiarity as a count, not a
        // bit). Like STORE_KEY the memory lives at the desk: park.js names no
        // storage and the sim never hears it — the counts only ride into
        // recapPathAt's third arg, and the free preview never sees them. The
        // reader is total: junk, negatives and non-numbers sanitize to zero, and
        // the count caps at 999 (hygiene only — the crowning physics is
        // self-saturating long before that: each look hurries less than the last).
        // #3941 slice 98 — v2 remembers WHEN: entries become [count, lastSeenMs]
        // so familiarity fades honestly (habit.js keeps the curve — folded
        // banks, a wrong clock that never punishes). v1's bare counts migrate
        // WITH FULL CREDIT — stamped now — so the upgrade itself changes no
        // flight, and the retired generation leaves the store the moment the
        // new one lands.
        const HABIT_KEY = 'grindcity.habit.v2'
        const HABIT_KEY_OLD = 'grindcity.habit.v1'
        // #3941 slice 103 — LAST CENSUS: the mirror key. Written beside every
        // habit save with the count of words that save carried; read ONLY at a
        // dead door (the store judged unparseable, v2 bytes — the elder predates
        // the census). park.js still names no storage; the mirror is desk-side.
        const CENSUS_H_KEY = 'grindcity.habit.census.v1'
        let habitStore = {}
        let habitRetire = false
        let rawH = null, rawH1 = null, rawD = null
        try {
            rawH = window.localStorage.getItem(HABIT_KEY)
            rawH1 = rawH === null ? window.localStorage.getItem(HABIT_KEY_OLD) : null
            const srcH = rawH !== null ? JSON.parse(rawH) : rawH1 !== null ? JSON.parse(rawH1) : null
            if (srcH) { habitStore = loadHabit(srcH, Date.now()); habitRetire = rawH === null }
        } catch { /* no storage — every word reads fresh */ }
        // #3941 slice 99 — THE STARE CREDIT, desk side: the seconds the player
        // actually WATCHED each recap plate, { word: [heldMs, stamp] }. The park
        // calls when a hold has become a stare; the desk only counts
        // screen-time and persists it. Same reader policy as the habit store:
        // junk drops words, never the store, and total forgetting takes it too.
        const DWELL_KEY = 'grindcity.dwells.v1'
        // #3941 slice 103 — the stare store's mirror, same law as CENSUS_H_KEY.
        const CENSUS_D_KEY = 'grindcity.dwell.census.v1'
        let dwellStore = {}
        try {
            rawD = window.localStorage.getItem(DWELL_KEY)
            if (rawD !== null) dwellStore = loadDwell(JSON.parse(rawD), Date.now())
        } catch { /* no storage — every plate reads unwatched */ }
        // #3941 slice 100 — AMNESIA OUT LOUD: bytes that once lived under a
        // habit key and are too broken to answer = the park lost its memory,
        // and the next card says so EXACTLY once this page. Fresh keys, blank
        // bytes and readable stores (however empty) stay silent — nothing was
        // lost that ever meant anything (storeLost carries the doctrine). A
        // deliberate total-forgetting is a choice, not amnesia — it clears.
        // #3941 slice 101 — NAMED AMNESIA: one flag per key, and the scope
        // picks the line. The boot question is still put to exactly the raw
        // bytes in hand (v1 only when v2 is absent — the elder is consulted
        // only when the current page cannot answer); naming is honesty — a
        // memory that survived is never named.
        const lostHabits = storeLost(rawH !== null ? rawH : rawH1)
        const lostStares = storeLost(rawD)
        let resetWarn = lostHabits && lostStares ? 'both' : lostHabits ? 'habits' : lostStares ? 'stares' : ''
        // #3941 slice 102 — WRECKAGE READER: the apology's whisper. Only dead
        // corpses are read (each its own judge-failed bytes — the v1 elder
        // only when v2 was absent, the exact bytes storeLost saw); names merge
        // habits-first across stores, dedupe, and three ride the card with `+N`
        // for the still-hidden rest. Nothing readable, no line — an echo the
        // bytes never showed would be a ghost, and the park does not invent grief.
        const echoNames = [...new Set([
            ...(lostHabits ? wreckage(rawH !== null ? rawH : rawH1) : []),
            ...(lostStares ? wreckage(rawD) : []),
        ])]
        // #3941 slice 103 — LAST CENSUS: a dead door may still ask its mirror.
        // The read is gated THREE ways — the store must be dead (its own loss
        // flag), the judged bytes must be v2 (a v1 corpse predates the census
        // era, and a count from the wrong generation would be a ghost census),
        // and a lie is censored: if the mirror claims FEWER words than the
        // corpse itself still spells, the mirror cannot be trusted and goes
        // silent. The clean boot never reaches here — the budget of three
        // store-getItems at the door is untouched; only corruption pays the
        // extra read. When the census stands, the whisper stops guessing:
        // `+N` retires and the card says exactly what the park held.
        let held = 0
        if (lostHabits && rawH !== null) { try { const mH = census(window.localStorage.getItem(CENSUS_H_KEY)); if (mH !== null) held += mH } catch { /* private mode — the census stays quiet */ } }
        if (lostStares) { try { const mD = census(window.localStorage.getItem(CENSUS_D_KEY)); if (mD !== null) held += mD } catch { /* private mode — same */ } }
        const censusOk = held > 0 && held >= echoNames.length
        const heldCopy = ` — IT HELD ${held} WORD${held === 1 ? '' : 'S'}`
        let resetEcho = echoNames.length
            ? `THE WRECKAGE STILL SAYS: ${echoNames.slice(0, 3).join(', ')}${censusOk ? heldCopy : echoNames.length > 3 ? `+${echoNames.length - 3}` : ''}`
            : held > 0
                ? `THE WRECKAGE STILL HELD ${held} WORD${held === 1 ? '' : 'S'}`
                : ''
        // #3470 waiting line — a run left mid-page waits here (throttled auto-save
        // below). Read is as strict as the record store's: invalidRun junk, a
        // finished line or an older engine's schema never resumes the plaza.
        // #3476: a line older than a day retires on read — the store is cleared
        // then too, so stale concrete doesn't squat until the next save overwrites it.
        const RUN_KEY = 'grindcity.run.v1'
        let pendingRun = null
        try {
            const raw = window.localStorage.getItem(RUN_KEY)
            if (raw) {
                const r = JSON.parse(raw)
                if (validRun(r)) { pendingRun = r; setPendingV(r) }
                else window.localStorage.removeItem(RUN_KEY)
            }
        } catch { /* no storage — the plaza starts without a waiting line */ }
        let saveCd = 0
        const sharedLine = decodeLine(new URLSearchParams(window.location.search).get('line'))
        let sharedIdx = 0
        let sharedMode = !!sharedLine
        if (sharedLine) setSharedPts(sharedLine.score)
        // #3941 slice 7 — career ladder: read how far this device has climbed.
        // Junk falls back to rung 1; nothing to resume, nothing to fear.
        // Slice 169: the store also carries `done` — the top rung crowned. A
        // legacy store without the field reads false (the codec's law).
        try {
            const raw = window.localStorage.getItem(STAGES_KEY)
            if (raw) {
                const o = JSON.parse(raw)
                if (validStageStore(o)) {
                    unlockedRef.current = o.unlocked; setStageUnlocked(o.unlocked)
                    if (o.done) { ladderDoneRef.current = true; setLadderDone(true) }
                    // #8321 — the store still records the climb, but the
                    // select gates on nothing: a returning visitor lands on
                    // the full nine-card grid at card 1, like everyone.
                }
            }
        } catch { /* no storage — the ladder starts at rung 1 */ }
        // #3941 slice 11 (#3964 finding 4) — the coach's ledger: which beats of
        // the pump → lip → air → landing → rail loop this device has already
        // demonstrated (#4080 slice 14 grew the loop by manual + grind). Junk
        // reads as "never"; no storage just means the coach teaches every visit.
        const HINTS_KEY = 'grindcity.hints.v1'
        let coachFlags = {}
        try {
            const raw = window.localStorage.getItem(HINTS_KEY)
            if (raw) coachFlags = validFlags(JSON.parse(raw))
        } catch { /* no storage — teach away */ }
        setCoachCard(wantsCard(coachFlags))
        let coachId = null    // hint on screen right now
        let coachT = 0        // seconds it has been up (HINT_TTL mercy)
        let coachBurn = {}    // beats that timed out this visit — step aside, never nag
        let airT = 0          // seconds since liftoff — the grab beat's window
        // #4080 item 4: the manual beat's window is the SIM's own landing
        // grace — both chip paths read `sim.manualT` (read = commit: the
        // prompt can never outlive the press that turns into a manual).
        const persistCoach = () => {
            try { window.localStorage.setItem(HINTS_KEY, JSON.stringify({ v: 1, ...coachFlags })) } catch { /* this visit remembers anyway */ }
        }
        // #3941 slice 16 — the skate shop ledger: gems outlive the run. A junk
        // store falls back to a fresh card (every gc store earns its trust);
        // with no storage at all the shelf still works for this visit — the
        // mutation rides the closure, only persistence is skipped.
        let shop = freshShop()
        try {
            const raw = window.localStorage.getItem(SHOP_KEY) ?? window.localStorage.getItem(SHOP_KEY_V2) ?? window.localStorage.getItem(SHOP_KEY_V1)   // v3 first; yesterday's cards at the v2/v1 keys still shop (slice 218)
            const loaded = loadShop(raw)   // v3 kept; honest v2/v1 stores migrate through the v1→v2 precedent (#7970)
            if (loaded) shop = loaded
        } catch { /* no storage — a fresh card waits at the counter */ }
        setShopV({ ...shop })
        // #9542 — the career ledger: the sim counts a career every run (tricks
        // landed, grinds held, best chain) and throws it away; the book keeps
        // it. Same trust gate as every gc store: a junk store falls back to a
        // fresh book, and with no storage at all the screen still reads this
        // visit's counts — only persistence is skipped.
        const LEDGER_KEY = 'grindcity.ledger.v1'
        let ledger = { v: 1, tricks: 0, grinds: 0, bestChain: 0 }
        try {
            const rawL = window.localStorage.getItem(LEDGER_KEY)
            const l = rawL !== null ? JSON.parse(rawL) : null
            if (l && Number.isFinite(l.tricks) && Number.isFinite(l.grinds) && Number.isFinite(l.bestChain)) {
                ledger = { v: 1, tricks: Math.max(0, Math.floor(l.tricks)), grinds: Math.max(0, Math.floor(l.grinds)), bestChain: Math.max(0, Math.floor(l.bestChain)) }
            }
        } catch { /* no storage — this visit's book starts empty */ }
        setLedgerV({ ...ledger })
        const persistLedger = () => {
            try { window.localStorage.setItem(LEDGER_KEY, JSON.stringify(ledger)) } catch { /* this visit still counts */ }
        }
        // #7970 — the rider's own store (grindcity.rider.v1): who you ride as is
        // not what you bought, so the card stays untouched. Junk rides THE LOCAL.
        // #8097 — the harness names the ride the way it names the rung (?rider=):
        // the SAME trust gate (loadRider) reads the parameter, so a junk or
        // off-roster value still rides THE LOCAL. The store stays the player's
        // choice; the parameter is a one-shot page override, never written back.
        let rider = defaultRider
        try {
            const qRider = new URLSearchParams(window.location.search).get('rider')
            rider = qRider !== null ? loadRider(qRider) : loadRider(window.localStorage.getItem(RIDER_KEY))
        } catch { /* no storage — today's ride is the default */ }
        setRiderV(rider)
        riderTellRef.current = rider   // #11932 — the frame's mirror rides the same choice
        applyDeck(rig, styleOf(shop))   // yesterday's purchase rides today's board
        applyWear(rig, wornSet(shop))   // …and the rest of the fitout does too
        const persistShop = () => {
            try { window.localStorage.setItem(SHOP_KEY, packShop(shop)) } catch { /* this visit still shops */ }
        }
        // #3941 slice 18 — the keeper speaks; #4115 gave the voice a mouth:
        // lines come from the pure keeper module, and the cabinet paints them
        // with the typing bubble + blip cadence + flap (keeperSay, component
        // scope, so the chatter timer shares one talking path).
        const say = (line, slotKey) => keeperSay(line, slotKey)
        let shopVisits = 0   // opens this session — the keeper remembers the lobby
        const openShop = () => {
            shopOpenRef.current = true; setShopOpen(true); shopVisits += 1
            audioController.playTone(520, 0.05, 'square', 0.04)   // door chime
            say(keeperGreet(shop, shopVisits))
        }
        const closeShop = () => { shopOpenRef.current = false; setShopOpen(false); clearTalk(); clearTimeout(soldFlashTimer.current); setSoldFlash(false); setSockLost(0) }   // the clerk stops mid-syllable when the customer leaves
        // #9542 — the ledger screen: the same bridge family as the till, but the
        // book is quiet — no keeper, no chatter, one chime. The recap is the
        // run's story; this is the career's ledger. Both, never one for the other.
        const openStats = () => { statsOpenRef.current = true; setStatsOpen(true); audioController.playTone(440, 0.05, 'square', 0.04) }
        const closeStats = () => { statsOpenRef.current = false; setStatsOpen(false) }
        // Buying paints the live rig the tick it's paid for — the shop joy is
        // wearing it out the door. The buy-back badge earns its own jingle.
        const doBuy = (id) => {
            const was = shop.buyback
            const dressedWas = fullyDressed(shop)   // #4121 item 6 — did this buy COMPLETE the fitout?
            const n = buy(shop, id)
            if (!n) { audioController.playTone(170, 0.09, 'square', 0.05); say(keeperRefuse(shop, id), slotOf(id)?.key); return }   // the till says no, out loud
            shop = n
            persistShop()
            setShopV({ ...shop })
            // #4126 — the till walks the wall: the chime rides the row's shelf
            // key AND its rung, so 24 rows ring 24 steps (never one flat ding).
            const ch = buyChime(slotOf(id)?.key, Math.max(0, slotOf(id)?.items.findIndex((g) => g.id === id) ?? 0))
            applyDeck(rig, styleOf(shop))
            applyWear(rig, wornSet(shop))
            audioController.playTone(660 * ch.k, 0.05, 'square', 0.05)
            audioController.playTone(880 * ch.k, 0.08, 'square', 0.05, 0.06)
            const flip = shop.buyback && !was
            const fit = !dressedWas && fullyDressed(shop)
            if (flip) {
                audioController.playTone(523, 0.1, 'triangle', 0.06, 0.16)
                audioController.playTone(659, 0.1, 'triangle', 0.06, 0.28)
                audioController.playTone(784, 0.16, 'triangle', 0.06, 0.4)
            }
            say(keeperBuy(id, flip, fit), slotOf(id)?.key)
        }
        const doEquip = (id) => {
            const n = equip(shop, id)
            if (!n) return
            shop = n
            persistShop()
            setShopV({ ...shop })
            applyDeck(rig, styleOf(shop))
            applyWear(rig, wornSet(shop))
            // #4173 — the swap rings from its shelf: same root+rung ladder the
            // buy chime walks, on the single-tap equip base (deck rung 0 keeps
            // the old flat 560).
            const ek = equipChime(slotOf(id)?.key, Math.max(0, slotOf(id)?.items.findIndex((g) => g.id === id) ?? 0))
            audioController.playTone(560 * ek.k, 0.05, 'square', 0.045)
            say(keeperEquip(id), slotOf(id)?.key)
        }
        // The socks beat: cash the born-wearing socks in, once. Bare feet on
        // the plaza until the first pair of skates — the till's oldest joke.
        const doSell = () => {
            const r = sellSocks(shop)
            if (!r) { audioController.playTone(170, 0.09, 'square', 0.05); say(keeperRefuse(shop, 'socks'), 'skate'); return }   // the till says no, out loud
            shop = r.shop
            persistShop()
            setShopV({ ...shop })
            applyWear(rig, wornSet(shop))
            setSoldFlash(true)   // #4173 — the row deflates the tick the money lands
            setSockLost(r.lost)  // #3941 slice 191 — the truncation's voice rides the sale itself
            clearTimeout(soldFlashTimer.current)
            soldFlashTimer.current = setTimeout(() => setSoldFlash(false), 600)
            audioController.playTone(440, 0.05, 'square', 0.05)
            audioController.playTone(660, 0.08, 'square', 0.05, 0.06)
            say(keeperSell(r), 'skate')   // #3941 slice 191 — the keeper never claims gems the till did not hand over
        }
        // #7970 — pick the rider: a stance MULTIPLIES the gear rig (pop/roll/
        // land), granting nothing of its own, so barefoot stays barefoot under
        // every persona. The next drop carries it — runRig is frozen at run
        // start, so today's line is already rolling. SAVE rides untouched.
        const doRider = (id) => {
            rider = isRider(id) ? id : defaultRider
            setRiderV(rider)
            riderTellRef.current = rider   // #11932 — the frame's mirror rides the same choice
            try { window.localStorage.setItem(RIDER_KEY, packRider(rider)) } catch { /* today's ride still counts */ }
            audioController.playTone(520, 0.05, 'square', 0.05)
            audioController.playTone(390, 0.07, 'square', 0.05, 0.05)
        }
        hud.shopFn.current = { open: openShop, close: closeShop, buy: doBuy, equip: doEquip, sell: doSell, rider: doRider }
        hud.statsFn.current = { open: openStats, close: closeStats }   // #9542 — the ledger bridge
        // #3941 slice 13: the attract demo — which beats the riding bot has
        // demonstrated this visit (memory only, never stored: watching is not
        // practice). demoId/demoT mirror the live chip's latch for the demo.
        let demoSeen = {}
        let demoLit = {}     // world-seconds each beat's chip has been on screen
                             // (the readability floor is per beat, per visit)
        let demoAirT = 0     // world-air clock for the grab gate (tick-advanced —
                             // headless catch-up frames would undercount a rAF one)
        let demoPend = {}    // beats the rider completed this frame — applied AFTER
                             // the chip picks, so a beat the bot anticipates (B is
                             // already held on the slope) still gets its lesson shown
        let demoId = null
        let demoT = 0
        let demoDoneV = false
        let demoSig = ''
        let demoPingN = 0    // tally words already pinged (#4080 item 5)
        let demoChirped = false
        // #3941 slice 25 — THE SEAL: one attract loop that performs every card
        // word signs itself. Honest by construction: loopSeen is stamped ONLY by
        // the predicates the words earn on (the bot's held B on a slope/rail,
        // the sim's own events) and resets with every loop.
        let loopSeen = {}
        let loopSealT = 0
        let sealN = 0
        // #3941 slice 63 — READ YOUR LEASE: timer for the one-shot drop-in
        // lease card (seconds; presentation-only, same lineage as the seal card)
        let leaseCallT = 0
        // #11735 — the phone msg-lane yield: the collision box is exactly where
        // the lease card's phone anchor (max-width 480 + coarse — the phoneHud
        // query the card's JSX gate rides) meets the msg chip's own phone anchor
        // (below sm = 640) AND the short-phone variant (#5918, max-height 652)
        // is absent: min-height 653. One MediaQueryList, read per frame — the
        // same query the slots it replaces are gated on, so the yield can never
        // disagree with the layout. Presentation-only: the sim never hears it.
        const MSG_YIELD_MQ = window.matchMedia
            ? window.matchMedia('(max-width: 480px) and (pointer: coarse) and (min-height: 653px)')
            : null
        // #3941 slice 71 — SPELL THE LEASE: while the card is up its roster
        // reveals word by word (spellN tokens shown, riding order), each new
        // token kicks its letter on the SKATE chip (kickT, decaying), and
        // spellMovers says which letters actually moved this lease (park.
        // leaseMoversAt — seed math). SPELL_BEAT 0.55 s spells the whole word
        // at elapsed 4·0.55 = 2.2 s, still 0.3 s before the fade (card 3.2 s,
        // opacity 1 down to 0.7) — the line is complete while it is fully lit.
        const SPELL_BEAT = 0.55, KICK_T = 0.28
        let spellN = 0, kickT = 0, spellMovers = null
        // #3941 slice 74 — CHIP KICK: the lease truth carried across the run
        // (park.leaseMoversAt, cached per seed), the legend's life past the card,
        // and the trench-as-next flag the GAP line breathes on.
        let moversRun = null, moversRunSeed = null, moversTeachT = 0, nxGap74 = false
        // #3941 slice 76 — CHIP TICK: the breath's own voice. `breath76` is the
        // token the chip is breathing for (K/S/A/T/E, 'GAP', or null when the
        // breath is off-screen); when a live token hands to ANOTHER live token
        // mid-run the tick sounds — a moving breath is heard, not just seen.
        // null→token is not a handoff (the card just named it, and the arm beat
        // already said the lease), token→null is not one either (nothing left to
        // name; the gap bank has its own chime). `tickN76` counts the run's
        // ticks (one per letter bank, max five) and `tickTok76` names where the
        // breath landed. View-loop state — sim.js never sees it, both pins hold.
        let breath76 = null, tickN76 = 0, tickTok76 = null
        // The climb: G5 A5 B5 D6 E6 — one note per handoff, ride order, so the
        // scoreboard rises as the line fills and its top note is the E→GAP
        // call ("trench ahead"). Five letters, five handoffs, no sixth note.
        const TICK76 = [784, 880, 988, 1175, 1319]
        // #3941 slice 72 — PREVIEW FLIGHT state (view-loop only, card-time —
        // the lease-card lineage: the sim never sees it, both pins byte-stable).
        // The attract opens with the THPS park tour: the crane visits all five
        // stations of the seed's lease in letter order (park.tourPathAt), each
        // stop dwelling so its word reads, eased between. Any input that reaches
        // the attract drops the tour (skip law — the key keeps its usual job,
        // Space still drops you in), and leaving the attract ends it.
        let tourStops = null, tourT = 0, tourI = 0, tourLive = false, tourKickT = 0, tourDwell = 1, tourSeed = 0, tourBlips = 0
        let tourDolly = 0   // #3941 slice 81 / #4587 — eased dolly fraction on the current beat (0 … 1)
        let tourScale = 1   // #4645 slice 97 — the current stop's breath ratio (arrival crown / MIN)
        let tourBnd = null, tourTot = 0   // #3941 slice 82 / #4611 — per-seed stop arrivals + total (arc stops dwell longer)
        // #4555 polish — the flight is silent-of-pace; THPS load-ins ride a
        // rising sting. Each dwell arrival gets one soft triangle a fourth
        // higher (C·2^(n/6), bank-arpeggio grammar, quieter at 0.035), so the
        // five stops climb like the five letters; pre-unlock it no-ops itself
        // (AudioController guards ctx), so the autoplay law stands.
        const tourBlip = (n) => { audioController.playTone(523 * Math.pow(2, n / 6), 0.07, 'triangle', 0.035); tourBlips = n + 1 }
        let tourFeatK = null   // #3941 slice 73 — the letter key the crane is dwelling on (world mirror of the chip)
        const armTour = (seed) => { tourStops = tourPathAt(seed); tourSeed = seed; tourBnd = tourBoundsOf(tourStops); tourTot = tourTotalOf(tourStops); tourT = 0; tourI = 0; tourKickT = KICK_T; tourDwell = 1; tourDolly = 0; tourScale = 1; tourLive = true; tourBlip(0) }
        const dropTour = () => { if (tourLive) { tourLive = false; camCut = 1 } }
        // #3941 slice 75 — RECAP FLIGHT (live player only): after a finished
        // run, the crane flies park.recapPathAt(seed, recap.ridden) — the stops
        // the player ACTUALLY banked, in ride order — between the tape/replay
        // and the over card. Same dwell/fly/kick grammar as the attract tour;
        // any key or tap lands it early (skip law), finishing shows the card.
        let flightStops = null, flightT = 0, flightTotal = 0, flightI = 0, flightKickT = 0, flightDwell = 1, flightLive = false, pendingFlight = null
        // #3941 slice 103 — WHISPER ON THE RECAP: a recap flight that launches
        // while the page's whisper is still unsaid carries it (seats change:
        // crane first, card as the fallback), and flightSaid marks the beat
        // reached — the chip spoke, so nobody prints the names again.
        let flightEcho = '', flightSaid = false
        // #3941 slice 99 — screen-milliseconds each word's plate has been held
        // THIS flight (null when no flight owns the screen; {} while flying).
        let flightSeen = null
        let flightBnd = null   // #3941 slice 82 / #4611 — the flight's own stop arrivals (inherited per-letter dwell)
        let flightDolly = 0   // #3941 slice 81 / #4587 — the recap flight breathes with the SAME dolly
        let flightScale = 1   // #4645 slice 97 — the recap flight breathes with its own per-stop ratio too
        // #3941 slice 71 — the letter the deck paint is breathing for, hoisted
        // so the drive hook can name which plate should dip at sample time.
        let nxK71 = null
        const demoMark = (id) => {
            // the riding bot did the beat at its own gate — pending proof. The
            // chip keeps its demoFloor seconds, then retires (frame law).
            if (!attractMode || coachFlags.started === 1 || demoSeen[id] === 1) return
            demoPend[id] = true
        }
        const markBeat = (id) => {
            if (attractMode || coachFlags[id] === 1) return
            coachFlags = eatBeat(coachFlags, id)
            if (coachId === id) { coachId = null; coachT = 0 }
            persistCoach()
        }

        // #9585 — THE RE-LIVES WEAR THE STAGE: the arm-time door for the demo
        // sim's rung. The guest line carries its own decoded stage (the share
        // codec's stage clause); a cold plaza re-riding the stored bank rides
        // the bank's rung; a fresh plaza (planner bot) rides rung 0 — the
        // pre-clause default, byte-identical.
        const armStage = sharedLine ? (sharedLine.stage ?? 0) : (storedBank?.stage ?? 0)
        let sim = makeGame(sharedLine ? sharedLine.seed : (storedBank ? storedBank.seed : freshSeed()), 'run', armStage)
        // #9571 — THE RE-LIVES WEAR THE RIG: the arm-time door for the demo
        // sim. The guest line carries its own rig (the share codec's rig
        // clause); a cold plaza re-riding the stored bank wears the bank's
        // rig; a fresh plaza (planner bot) rides barefoot. applyRig is the
        // junk-safe floor — a v1 bank or a four-part code steps barefoot.
        const armRig = sharedLine ? sharedLine.rig : storedBank?.rig
        if (armRig) applyRig(sim, armRig)
        sim.phase = 'play'          // attract: the autopilot rides behind the title
        armTour(sim.seed)           // #3941 slice 72: the visit opens with the park tour
        // #3394 style v3 = THE THINKER: planner's recited line gains a fourth
        // rider that searches the real sim at every trick decision (?style=n
        // shifts the rotation origin — the QA drive leg rides v3 at once).
        // #5018 — the rotation gains its eighth loop, HEEL: the slow crest pop
        // that banks the heel-side flick no other line can show (planner v7).
        // #3941 slice 126 — and a ninth, SPIN: the QP-nose slam that plants,
        // holds through the half-turn boundary and banks a SPIN 360! shout
        // (planner v8, WP_SPIN) — slice 37's hint finally demonstrated.
        // #3941 slice 131 — and a twelfth, RUNG: the steer-armed manual that
        // rides the ladder to its ceiling and banks MANUAL 720! at the release
        // (planner v11) — slice 130's shout finally shown rung-ed on the plate.
        const STYLE_N = 13
        const STYLE_NAMES = ['CLASSIC', 'FLIP', 'GRAB', 'THINKING', 'RAIL', 'SPOT', 'RIM', 'HEEL', 'SPIN', 'MEGA', 'BIG', 'RUNG', 'DARE']
        const makeAttractBot = (v) => (v === 3 ? makeSearchBot() : makeBot(v))
        const styleQ = parseInt(new URLSearchParams(window.location.search).get('style'), 10)
        // #3941 slice 124 — THE PLAZA OPENS ON A RAIL: a fresh visit's first loop
        // rides RAIL (v4), not CLASSIC. THPS attracts lead with the money shot —
        // the board snapping onto a rail and its name printing — and slice 123 gave
        // the rails their voices, yet #5112's honesty note recorded a fresh plaza
        // counting ZERO grind ticks (~80 s): the rail loop sat at loop 5 of the
        // eight-loop rotation, ~8 min behind a visitor. WP_RAIL is the classic line
        // PLUS the catch — legs 0–6 are WP's own (drop-in, trench gap, K off the
        // lip, letter A, the pipe run), then the seed-invariant latch, the feeble
        // hold, BOARDSLIDE! and FEEBLE! on the shout, letter E, the win. Opening
        // on it loses nothing the classic demo showed and buys the rail + its words
        // inside the first minute. CLASSIC still rides every cycle (loop 5); the
        // rotation arithmetic below is untouched; ?style=n still origins the ladder.
        const style0 = Number.isInteger(styleQ) && styleQ >= 0 && styleQ < STYLE_N ? styleQ : 4
        // #4080 item 6 — DEV capture knob (?windx=2..10): slows only the
        // presentation wind-in so the pixel sensor can see it on a slow box.
        // Absent/default = 1 = shipped timing; prod never reads it.
        // #4327 — ?windpop=1 arms the in-page pop mutant (presentation-only,
        // same solitude); grindposedrive's A/B leg toggles it live too.
        if (import.meta.env.DEV) {
            setPoseWindScale(new URLSearchParams(window.location.search).get('windx'))
            setPosePop(new URLSearchParams(window.location.search).get('windpop'))
        }
        let bot = makeAttractBot(style0)
        let attractV = style0           // style rotation (#3233 item 4): every loop a different rider; slice 124 origins the ladder on RAIL
        // #3941 slice 124 — the chip counts LOOPS, not style ids: with the origin
        // re-based to RAIL (v4) the two diverged (the first loop is style 5 by id
        // but loop 1 by experience). The corner tells the visitor the truth about
        // where they are in the cycle; STYLE_NAMES[attractV] still names the rider.
        let attractLoop = 1
        let attractMode = true
        let tickEvents = []
        let pumpCd = 0
        let lastSec = 999
        // #10530 visual leg — the tip marker's arm key (rail + kind +
        // direction): one arm per ride, a transfer's fresh latch re-arms.
        let exitMarkKey = null
        // #3401 style tell: the attract corner names the rider, and the thinker
        // flashes each commit — the search was invisible except by its tricks.
        let stylePrevCommit = 0
        let styleFlashT = 0
        // #3941 slice 153 — the hunt's approach tells: huntBitten latches the
        // tick the DARE loop's board bites its coping (the corner chip drops
        // the target's name then); huntCardT is the first-lap title card's
        // world-time clock (the presentation decays it, the trigger arms it).
        let huntBitten = false
        let huntCardT = 0
        let huntPrevV = -1
        let prevSm153 = 0
        let lastInputByBot = false
        // #5697 slice 170 — THE FINALE'S FACE: the crown ceremony's clocks.
        // crownT rides WORLD time like the hunt card above (a catch-up frame
        // must not starve it); crownTop is the capstone's bigger answer;
        // sunFlare is the light answer's decay; crownWave arms the capstone's
        // second gold wave (it falls as the first fades). monIgn eases the
        // plaza monument between dim and lit — the done bit's face in the park.
        let crownT = 0
        let crownTop = false
        let sunFlare = 0
        let crownWave = 0
        let monIgn = 0

        // ── run replay (#3225) ──────────────────────────────────────────────
        // The cabinet logs one packed input word per played tick. When a run
        // ends, the sim re-steps from the SAME seed with those words — sim.js
        // is deterministic (rng derives from state), so the replay is
        // byte-identical to the live line (grindcheck proves it).
        // REPLAY_MAX/REPLAY_MIN moved to sim.js (#3374) — the trigger law and
        // the cabinet now read one number, not two that can drift.
        let inputLog = []
        let replaySim = null, replayIdx = 0, replayAcc = 0, replayMode = false
        // #3941 slice 86 (#4621) — per-frame view of the derived clock for
        // drive legs (viewClock hook): the live slow-mo scale + the hold flag.
        let viewSlow86 = 1, viewHold86 = false
        let pendingResult = null
        let replaySpeed = 1
        let replayNear = false   // #3374: replayed line was under the 2 s floor (letters saved it)
        let bestLine = null      // #3374: session memory of the best run, shown on attract
        let bestSeed = 0         // #3374: the seed + pad log of that run — attract re-rides them
        let bestStage = 0        // #3941 slice 7: the rung that best line rode — the ghost re-lives it there
        let bestLog = []
        let bestRig = null       // #9561: the rig the best line wore — the rig rides the wire, so the ghost re-lives the stance it recorded in (#7970)
        let attractIdx = 0
        // ── rival ghost (#3941 slice 6) ─────────────────────────────────────
        // A second sim instance re-riding the target line (all-time record ›
        // session best › witness-bot recital) tick for tick beside the player.
        // #3225 replay grammar: seed + packed pads, deterministic — so the ghost
        // demonstrates exactly what that record skated, and the player's own
        // sim, hash, log, pins and waiting-line schema never see it.
        let ghostSim = null, ghostLog = [], ghostIdx = 0, ghostSrc = null
        let ghostAllTick = null, playerAllTick = null
        let ghostMemo = null
        let prevGhostProx = false, ghostPingCd = 0
        // #3941 slice 182 — THE RACE READS: the live lead's previous value and
        // the run's overtake count. The counter (not a flag) is the proof the
        // beat is one-shot: it can fire, but it can never re-arm mid-run.
        let prevRaceLead = null, raceOvertakeN = 0
        // #3941 slice 183 — THE PACE VOICE: the money-axis delta's window —
        // {tick, delta} samples, one per sim tick, trimmed to PACE_WINDOW.
        // Tick-stamped, so the read is frame-rate independent; cleared with
        // the run and with the chip's hide, so no stale pace ever speaks.
        let paceSamples = []
        // #3941 slice 184 — THE PACE HEARS THE WORD: the word-axis window
        // (lettersDelta), sampled and trimmed beside the money ring on the
        // same clock. The voice listens to the DECIDING axis — slice 182's
        // own order: money decides first, the word breaks a money tie — so
        // a letters-only surge speaks when the money ring is tied, and the
        // word ring speaks with the word axis's own quantum (zero deadband:
        // a landing is motion, derived from how the axis pays, not feel).
        let wordSamples = []
        // #3941 slice 185 — THE PACE SPEAKS IN TONE: the flip tracker (the
        // last spoken word + the last call's tick), the last call itself, and
        // the run's call count — the counter, not a flag, is the proof the
        // tone can fire but the refractory (PACE_FLIP_CD, a third of the
        // window) spaces the calls. Cleared with the run and with the chip's
        // hide, so no stale turn ever speaks.
        let paceFlipTracker = null, paceFlip = null, paceFlipN = 0
        // #3941 slice 186 — THE FLOW STATE: the tier-up tracker (flowCallStep's
        // frozen-in/frozen-out machine), the last call that fired, and its
        // count — the counter, not a flag, is the proof the voice can fire
        // but the refractory (FLOW_CALL_CD) spaces it. Cleared with the run
        // and with the chip's hide, so no stale rise ever speaks.
        let flowCallTracker = null, flowLastCall = null, flowCallN = 0
        // #3941 slice 187 — THE FLOW PAYS: the run's PEAK flow tier, the one
        // byte the gift reads. Tracked off the SAME flowRead the chip speaks
        // (never the sim), cleared with the run, and banked at checkEnd as a
        // gem gift into the wallet — flow's gauge becomes a gift, the score
        // pins untouched (the gift rides the wallet, not the score).
        let flowPeakTier = 0
        // #3941 slice 188 — THE FLOW KEEPS: the run's held ticks per tier, off
        // the SAME flowRead the chip speaks (one witness, never a second read).
        // The gift pays the highest tier HELD ≥ FLOW_KEEP_AT ticks — a summit
        // you kept pays the summit, a summit you touched pays what you kept.
        // Re-armed with the run (startGhost, like the peak), NOT cleared at the
        // chip's hide: checkEnd reads it after the over-frame hides the chip.
        let flowHolds = null
        // #6045 item 3 (slice 201) — THE RESUME ECHO: the one framed beat that
        // re-states the run you carried. Armed by flowCarry (the resume path)
        // with the CARRIED held tier — the contract, not a fresh call: it never
        // fires flowCallStep, never bumps flowCallN (the voice law keeps its
        // word). Decays on WORLD time (sim.tick), so the drive's frozen clock
        // holds it still; cleared at the chip's hide and by startGhost, like
        // the rest of the closure state. null = nothing carried = silence.
        let flowEcho = null
        // #3941 slice 193 — THE RESUME CARRIES: the contract above is cabinet
        // closure state, so it must ride the save/load boundary or a resumed
        // run loses what it kept before the page went away. flowContract()
        // reads the live bytes into the pack's `flow` key (deep copy — the
        // pack outlives this frame); flowCarry() re-arms them: a fresh line
        // starts at zero, a resumed line takes the PACK's contract — never the
        // cabinet's leftovers (a legacy pack without the key resumes at zero,
        // and startGhost's own zeroing can't leak across the boundary).
        const flowContract = () => ({
            peak: flowPeakTier,
            holds: flowHolds ? { ticks: [...flowHolds.ticks], tier: flowHolds.tier, tick: flowHolds.tick } : null,
        })
        const flowCarry = (f) => {
            flowPeakTier = f && Number.isInteger(f.peak) ? f.peak : 0
            flowHolds = f && f.holds && Array.isArray(f.holds.ticks)
                ? { ticks: [...f.holds.ticks], tier: f.holds.tier, tick: f.holds.tick }
                : null
            // #6045 item 3 (slice 201): the echo re-states the carried contract —
            // the held tier the run earned, NOT the live read. A fresh run
            // (flowCarry(null)) carries nothing, so the beat stays silent; a
            // resumed run with a held tier glows it for FLOW_ECHO_T world seconds.
            flowEcho = flowHolds && flowHolds.tier > 0 ? { tier: flowHolds.tier, tick0: sim.tick } : null
        }
        // One reader for the chip and both contract states: { paceAxis, pace,
        // wordPace, moneyPace } — the axis the voice is listening to, the read
        // on that axis (null while the ring is thin or the rival is done), and
        // BOTH rings' reads (always reported, so a leg can witness the two
        // axes speaking separately at one instant). Additive keys only — the
        // existing `pace` key keeps its meaning on the deciding axis, and a
        // money-axis run answers byte-identically to slice 183.
        function paceReads() {
            if (!ghostSim || ghostSim.done) return { paceAxis: null, pace: null, wordPace: null, moneyPace: null }
            const rd = raceDelta(
                { score: sim.score, letters: Object.keys(sim.letters).length },
                { score: ghostSim.score, letters: Object.keys(ghostSim.letters).length })
            const axis = paceAxis(rd.scoreDelta)
            const wordPace = paceRead(wordSamples, PACE_DEADBAND_L)
            const moneyPace = paceRead(paceSamples)
            return { paceAxis: axis, pace: axis === 'word' ? wordPace : moneyPace, wordPace, moneyPace }
        }
        // race summary survives the replay screen (clearReplay nulls the live
        // ghost before the over card paints) and dies with the next line.
        let lastRace = null
        // #3381: all-time marker (the chip says so when the bank predates this
        // visit), the run-beat-the-record flag for the over card, and the
        // share-flash timer the frame loop decays.
        let allTimeV = false
        let shareFlashT = 0
        let shareText = ''
        let lastShareCode = null
        // #10455 (squad slice — HUD density): show-on-change timers for the
        // chips the pause ledger now carries — gems flash on collection, the
        // word hint rides 3 s when the word moves house, the objective arrow
        // re-aims 2.5 s on a new target. World seconds (pdt84), like kickT.
        let gemShowT75 = 0, prevGems75 = -1
        let smoveShowT75 = 0, smoveTag75 = null
        let nxShowT75 = 0, nxTargetKey75 = null
        if (storedBank) {
            bestLine = { score: storedBank.score, letters: storedBank.letters, won: storedBank.won }
            bestSeed = storedBank.seed
            bestLog = storedBank.log.slice()
            bestRig = storedBank.rig ? { ...storedBank.rig } : null   // #9571: the bank's rig rides the session-best memory — the attract re-ride of the banked line wears the body it recorded on (a v1 bank rides barefoot — honest absence)
            bestStage = storedBank.stage ?? 0   // #9585: the bank's rung rides the session-best memory — the attract re-ride of the banked line skates the rung it earned (a stage-less bank rides rung 0 — honest absence, byte-identical)
            allTimeV = true
            setBest(bestLine)
            setAllTime(true)
        }
        // #3325: the replay's presentation-only free cam — orbit the replay while it runs.
        // Never touches the sim or the log; arrows rotate, C toggles.
        let orbitOn = false
        let orbitA = 0.6

        // camera: chase · fisheye action cam · replay cam — hard cuts between (#3225)
        let camMode = 'chase'
        let camCut = 0
        // #7780 — the tick the chase ease last consumed: the lerp's k scales by
        // the ticks since the last draw, so the lens is a pure function of the
        // tick sequence (a harness recording in ticks-bursts stays reproducible;
        // 60 fps play sees the exact old per-frame k).
        let camTick = 0
        // #3941 slice 8 — landing squash depth for the rig (landSquash law
        // stamps it at touchdown, the frame loop eases it back to 0). Purely
        // visual: the sim never carries it, pins and save schema untouched.
        let visSquash = 0
        // #3941 slice 115 — carve lean tell: the last tilt poseSkater rendered
        // for the player rig (presentation-only, squash's sibling; the exposed
        // state carries it so the browser drive sees the carve, not just the eye).
        let visCarve = 0
        // #5655 slice 166 — the auto-tuck channel: eased 0..1 on the world
        // clock beside carve, folded into poseSkater as tuckA.
        let visTuck = 0
        // #3941 slice 167 — the streak field's eased gate + flow clock (#5668):
        // the flow ticks on the presentation delta, so pause freezes it mid-air.
        let visStreak = 0
        let streakFlow = 0
        let visBank = 0     // #3941 slice 116 — camera roll INTO the carve (camrig camBank; visCarve's camera sibling)
        // #3941 slice 149 — THE STEEL GROANS: one groan per danger-ride, armed
        // until the LIVE tell (riskTell, close × expensive) crosses TELL_WARN and
        // re-armed once the meter backs off below half the warn line (the rider
        // countered — the next slide deserves its own warning).
        let tellArmed = true
        const carveBuf = {}   // slice 115 — heading-rate carrier for carveLean (world-ticked)
        // #3941 slice 118 — bail WRECK: the board's remaining flight time on a
        // full slam (0 = attached; a save never arms). visCarve's sibling: the
        // cabinet steps it on the world clock, poseSkater spends it, the drive
        // reads it. `wreckBuf.full` remembers the slam across the save window.
        let visWreck = 0
        const wreckBuf = {}
        // #5037 — nose = the nollie's flip progress while `airNollie` rides
        // the sim (0 = flat flip / ground / every save). poseSkater spends it;
        // the drive reads it. Pure function of state — no buffer needed.
        let visNose = 0
        // #4359 — kick-push leg reach (item 4): presentation twin of slice 30's
        // push gate — same flat/slow/grounded/B-held condition, but evaluated
        // every tick instead of only on the sfx cooldown. The sim never hears
        // about it; pins frozen by construction.
        let visPush = 0
        // #10563 — the rider grammar: three presentation channels the cabinet
        // steps on the world clock (read = commit, the #7780 discipline — pure
        // functions of the tick sequence) and poses through ONE forwarded
        // object, poseSkater's 13th argument. Every one of them is zero on a
        // fresh rig, every ghost and every old caller: the pre-10563 pose is
        // byte-exact and the hygiene laws never see a byte. The sim never
        // hears about any of them (pins + save schema frozen).
        // pop   — the pop beat: stamped once at air entry while the board
        //         still rises (the sim is silent there), decays over ~180 ms
        //         so the extension reads as a kick, not a hold.
        // deck  — the deck's landing recoil: stamped at land:, the trucks
        //         compress and the nose dips a beat under the impact.
        // glean — the grind's shoulder lean, eased OUT after the board leaves
        //         the steel instead of snapping with the base key; `side` is
        //         the rail side latched while the board slid.
        let visPop = 0
        let prevAir = false
        let visDeck = 0
        let visGlean = 0
        let gleanSide = 0
        const poseBuf = { pop: 0, deck: 0, glean: 0, side: 0 }
        // #3941 slice 139 — the long crouch: the eased posture value the rig
        // renders, plus the edge/beat trackers for its voice and its trail.
        let visCrouch = 0
        let crouchWas = false
        let crouchTrailCd = 0
        let revertCam = 0            // #3941 slice 2 — a revert earns a fisheye moment

        // music bed (#3167): ticks with the sim clock, so pause stops it and
        // the replay (which never runs simTick) stays silent. Attract is softer.
        let bedT = 0
        // #5655 slice 166 — the last bed gain the scheduler spoke (state probe).
        let bedGain = 1
        // #9340 — THE HUG at the lens. The slice's reference frames read the
        // skater at 15-25% of frame height; the run-flat cruise read him at
        // ~10%. The chase POSE cannot come closer: the camera's own law suite
        // fences it — grindcamcheck's L8 band-hug seats prove the inward-seat
        // ideal lands IN the street band's face keep-off (needs the ~5.6 m
        // reach + dolly), L2b needs the bowl line to cross the rim, L4 the rail
        // walk the fly-over height — every dolly-in vacates a non-vacuity
        // proof. The lens is the free axis: 72° vertical put the plaza's whole
        // width in frame around a small subject; 50° presses the world around
        // the skater the way the sheets do (cruise read ~16%, stand ~19%,
        // bomb ~15% — the band), and the speed tells are untouched: the dolly
        // (RIDE_BACK/RIDE_LEAD) and the lens punch (FOV_RIDE · rideJuice,
        // FOV_PIN · camPinch) ride on top of the same base, so the ride still
        // looks its speed. grindcamlens' ceiling (72+12+9) only bounds above.
        const CAM_FOV = { chase: 50, action: 96, replay: 92, tour: 82 }

        const pad = () => ({
            left: !!(keysRef.current.ArrowLeft || keysRef.current.KeyA),
            right: !!(keysRef.current.ArrowRight || keysRef.current.KeyD),
            up: !!(keysRef.current.ArrowUp || keysRef.current.KeyW),
            down: !!(keysRef.current.ArrowDown || keysRef.current.KeyS),
            a: !!keysRef.current.Space,
            b: !!(keysRef.current.ShiftLeft || keysRef.current.ShiftRight || keysRef.current.KeyB),
        })

        const clearReplay = () => {
            inputLog = []
            replaySim = null; replayIdx = 0; replayAcc = 0; replayMode = false
            pendingResult = null
            replayNear = false
            orbitOn = false; orbitA = 0.6
            camMode = 'chase'; camCut = 0
            // #3941 slice 6: leaving the line ends the chase too — the ghost
            // re-arms only when the next run-mode run starts.
            ghostSim = null; ghostLog = []; ghostIdx = 0; ghostSrc = null
            ghostAllTick = null; playerAllTick = null
            // #3381: any way in or out of skating ends the guest ride — a
            // shared line is only ever the load-time demo.
            sharedMode = false
            setSharedPts(null)
        }

        // ── waiting line (#3470) — the run outlives the page ───────────────
        // A live run auto-saves packed state (~every 2 s, and again the moment
        // the page hides). Return to the plaza and the attract offers it:
        // R or tap resumes at the exact tick — score, letters, gems, chain and
        // clock intact (sim is pure + seeded, so the ride continues, not
        // replays). Clearing is total: a finished run, the plaza menu or a
        // harness reset retires the line.
        // #11578 — the one law both snapshot surfaces share: a pack is only
        // packable from a LIVE run. The cabinet logs a word per PLAYED tick
        // (!attract && screen 'play'), so every other state — the lobby, a
        // non-play screen, a tumble, a finished run — yields a pack whose log
        // cannot span its tick, and validRun (the waiting line's own law,
        // "the log spans the run from tick 0 — exact") rejects it. The contract
        // used to hand such a dead pack back and then swallow the rejection at
        // restore; refuse at the source instead — null means "no run to rewind".
        const runPackable = () => !!sim && !attractMode && screenRef.current === 'play'
            && sim.phase === 'play' && !sim.done && !sim.won
        const savePending = () => {
            if (pausedRef.current) return   // #3476: a paused screen is not a line in motion — the last live save stands
            if (attractMode || replayMode || screenRef.current !== 'play') return
            if (!sim || sim.phase !== 'play' || sim.done) return
            pendingRun = packRun(sim, inputLog, flowContract())   // #3941 slice 193 — the contract rides the waiting line
            setPendingV(pendingRun)
            try { window.localStorage.setItem(RUN_KEY, JSON.stringify(pendingRun)) } catch { /* no storage — this visit can still resume */ }
        }
        const clearPending = () => {
            pendingRun = null
            setPendingV(null)
            try { window.localStorage.removeItem(RUN_KEY) } catch { /* nothing to forget */ }
        }
        const resumeInto = (r) => {
            const s = unpackRun(r)
            if (!s) return false
            clearReplay()
            sim = s
            modeRef.current = s.mode; setMode(s.mode)
            inputLog = r.log.slice()
            bot = makeBot()
            dropTour()   // #3941 slice 72: resume outranks the preview too
            wearReset(wear); wearBlit(wear); puddleReset(puddles); ripples.reset(); resetParticleSeed()   // #3941 slice 170: the resumed line rides clean concrete — the page's slate died with the page; slice 198: the water stands still again; slice 202: the rings die with it; #7780: the particle RNG starts over too
            polishReset(polish); polishLayer.refresh(polish)   // #3941 slice 172: the resumed line rides clean steel — the polish died with the page's slate
            attractMode = false
            screenRef.current = 'play'
            setScreen('play')
            setResult(null)
            saveCd = 0
            // the coach's card retires the moment a line of your own starts
            if (coachFlags.started !== 1) { coachFlags = { ...coachFlags, started: 1 }; persistCoach() }
            setCoachCard(false)
            // #3941 slice 6: the resumed run re-arms its chase at the exact tick
            if (s.mode === 'run') startGhost(s.tick)
            // #3941 slice 193 — the resumed run's contract is the PACK's
            // contract: startGhost just re-armed the cabinet's bytes at zero,
            // so the carry lands AFTER it. A legacy pack (no flow key) resumes
            // at zero — never at the cabinet's leftovers from the last line.
            flowCarry(r.flow)
            return true
        }
        const resumePending = () => {
            if (!pendingRun || !resumeInto(pendingRun)) { clearPending(); return }
            // #3476: say what was carried — the flash rides the sim's own msg
            // vocabulary (msg/msgT), so a snapshot taken right after resume
            // honestly shows the return, and the HUD draws it with no new parts.
            const rs = Math.floor(pendingRun.tick / 60)
            sim.msg = `RETURNED AT ${Math.floor(rs / 60)}:${String(rs % 60).padStart(2, '0')} · ${sim.score} PTS`
            sim.msgT = 2.2
            clearPending()   // consumed — the live save will re-arm it from here
            audioController.playTone(520, 0.08, 'square', 0.09)
            audioController.playTone(740, 0.1, 'square', 0.09, 0.08)
            // #6045 item 3 (slice 201): the echo's one soft high blip — B5,
            // clear of every FLOW_CALLS rung (440/523/587/880/1046/1318), so
            // the voice grammar never confuses the re-statement for a call.
            // Gated on the carried contract: a legacy pack resumes in silence,
            // exactly like the gift. resumeInto ran flowCarry above, so the
            // arm (or its absence) is already decided here.
            if (flowEcho) audioController.playTone(987.77, 0.07, 'square', 0.06, 0.2)
        }
        hud.resumeFn.current = resumePending   // tap path from the attract chip JSX

        // #10829 — THE CHIP RE-ARM: the race/pace/flow chips report through
        // state() to EVERY drive whatever the cabinet's mode, so every reset
        // re-arms all of them from one place. startGhost alone re-armed only
        // in run mode; a free-mode reset let the last line's chip history
        // bleed into the next drive's contract JSON (flow.calls, paceReads,
        // raceOvertakeN, the race-tick pair).
        const chipRearm = () => {
            ghostAllTick = null; playerAllTick = null
            prevGhostProx = false; ghostPingCd = 0
            prevRaceLead = null; raceOvertakeN = 0; paceSamples.length = 0; wordSamples.length = 0; paceFlipTracker = null; paceFlip = null; paceFlipN = 0; flowCallTracker = null; flowLastCall = null; flowCallN = 0; flowPeakTier = 0; flowHolds = null; flowEcho = null   // slices 182/183/184/185/186/187/188/193/201 — one re-arm every reset shares: the race read + overtake counter, BOTH pace windows, the flip tone, the flow call, the flow gift's peak, the flow keep's held ticks, the resume echo and the race-tick pair
        }

        // Arm the rival for a run-mode line. Source priority: the stored
        // all-time record, else this visit's best line, else the witness-bot
        // recital (memoised — same fixed seed, so every cold plaza is haunted
        // by the very same pro line grindcheck pins). `skip` fast-forwards the
        // chase to the tick a resumed run left from, so pace stays honest.
        const startGhost = (skip = 0) => {
            const rv = storedBank
                ? { seed: storedBank.seed, log: storedBank.log, src: 'ALL-TIME', stage: storedBank.stage ?? 0, rig: storedBank.rig }
                : bestLog.length
                    ? { seed: bestSeed, log: bestLog, src: 'YOUR BEST', stage: bestStage, rig: bestRig }
                    : (ghostMemo || (ghostMemo = (() => { const b = makeBotLine(); return { seed: b.seed, log: b.log, src: 'THE PRO', stage: 0 } })()))
            // #3941 slice 7: re-live the record on ITS rung — stage money was
            // earned under stage rules, so the ghost skates the same ones.
            // #9561: the rig rides the wire too — armRival applies the record's
            // rig at arm time, so the ghost re-lives the stance it recorded in
            // (#7970: the stance multiplies the rig; a barefoot ghost races
            // physics the record never rode). No rig (v1 banks, the witness
            // recital) arms barefoot — slice 6's shape, byte-identical.
            ghostSim = armRival(rv.seed, rv.stage, rv.rig)
            ghostLog = rv.log; ghostIdx = 0; ghostSrc = rv.src
            chipRearm()   // #10829 — slices 182/183/184/185/186/187/188/201: a new run re-arms the race read, the pace voice, BOTH pace windows, the flip tone, the flow call, the flow gift's peak, the flow keep's held ticks and the race-tick pair; the resume echo dies with the run it echoed — now ONE re-arm every reset shares, not only run mode's
            for (let i = 0; i < skip && ghostIdx < ghostLog.length && ghostSim.phase === 'play'; i++) {
                step(ghostSim, unpackIn(ghostLog[ghostIdx++])); ghostSim.events.length = 0
                if (ghostAllTick === null && Object.keys(ghostSim.letters).length === 5) ghostAllTick = ghostSim.tick
            }
        }

        const startGame = (m) => {
            modeRef.current = m
            clearReplay()
            // #3941 slice 7: the lobby's rung is the run's rung (free skate
            // rides the whole park on its own clock; the stage chip hides).
            sim = makeGame(seedFromQuery() ?? freshSeed(), m, stageSelRef.current)
            lookGrade(stageSelRef.current)   // #7814 — the run wears the rung it rides
            sim.phase = 'play'
            // #3941 slice 20: what you wear rigs what you ride — the shelf's
            // units in, the sim's own numbers out (slice 22: the units ride on
            // the label — each row's own stat vector, sum == its rung).
            // Born-wearing kit is all-zero: the barefoot plaza rides exactly as before.
            // #7970: the rider's stance multiplies the rig here — the only door
            // it ever enters. Zero times any stance is still zero (slice 20 holds).
            runRig = applyRider(rigOf(shop), rider)
            applyRig(sim, runRig)
            bot = makeBot()
            dropTour()   // #3941 slice 72 skip law: your own line starts where the tour stood
            attractMode = false
            screenRef.current = 'play'
            setScreen('play')
            setResult(null)
            saveCd = 0
            recap = newRecap()   // #3941 slice 9: every run starts with a fresh tape
            wearReset(wear); wearBlit(wear); puddleReset(puddles); ripples.reset(); resetParticleSeed()   // #3941 slice 170: a new line wipes the concrete — the park remembers the RUN, not the page; slice 198: the cooldowns die with the slate; slice 202: so do the rings; #7780: the particle RNG starts over too
            polishReset(polish); polishLayer.refresh(polish)   // #3941 slice 172: a new line wipes the slate — the park AND the steel remember the RUN, not the page
            // #3941 slice 75: the ride record dies with the run — no stale
            // flight can leak into a new line's ending.
            // #3941 slice 99: but what the player WATCHED of a killed flight is
            // already spent attention — commit it before the record goes.
            commitDwell()
            pendingFlight = null; flightLive = false; flightStops = null
            // #3941 slice 103 — a flight killed mid-air gives the whisper back:
            // its beat was never reached; the page's next card speaks the names.
            if (!flightSaid && flightEcho !== '') { [resetEcho, flightEcho] = [flightEcho, ''] }
            // #3941 slice 63 — READ YOUR LEASE: a new run is a new lease —
            // announce where the word lives before the first trick.
            leaseCallT = 3.2
            // #3941 slice 64 — the lease ARMS with a sound: a rising two-note
            // says the card was read, so a new lease is heard as well as read
            // even when eyes are already down the ramp. Triangle at conversation
            // volume — it must not fight the run-mode start blip below.
            audioController.playTone(392, 0.07, 'triangle', 0.05)
            audioController.playTone(587, 0.1, 'triangle', 0.05, 0.08)
            // #3941 slice 76 — CHIP TICK: the climb restarts with the line —
            // fresh lease, silent breath, zero ticks (a new run never inherits
            // the last line's scoreboard voice).
            breath76 = null; tickN76 = 0; tickTok76 = null
            // #3941 slice 64 — and the park repaints the fresh lease: opacity
            // snaps to full so the words are crisp with the card, not creeping
            // in behind it (attract may have ridden some of them away). Banked
            // letters still wipe their word as before — the fade-out stays.
            deckWords.forEach((d) => { d.mesh.material.opacity = 1; d.mesh.visible = true })
            // #3941 slice 11: dropping in retires the flow card — the coach
            // chips teach the rest by standing at the park.
            if (coachFlags.started !== 1) { coachFlags = { ...coachFlags, started: 1 }; persistCoach() }
            setCoachCard(false)
            // #3941 slice 193 — re-arm BEFORE the tick-0 save: the new line's
            // first pack must carry a zero contract, not the last line's keep.
            // savePending runs before startGhost below, and free mode never
            // calls startGhost at all — the re-arm lives here, for both modes
            // (this is also where the free run's stale inheritance dies).
            flowCarry(null)
            savePending()   // #3470: the new line is the waiting line from tick 0
            // #3941 slice 6: runs are races — the plaza sends its best rider.
            lastRace = null
            if (m === 'run') {
                startGhost(0)
                audioController.playTone(980, 0.05, 'square', 0.05)
                audioController.playTone(1240, 0.07, 'square', 0.05, 0.05)
            }
            audioController.playTone(660, 0.09, 'square', 0.09)
            audioController.playTone(880, 0.12, 'square', 0.09, 0.09)
            // #5697 slice 170 — THE FINAL CARD's own voice: the capstone run
            // opens with a gold motif — rising triangles, a held top note, and
            // a low sine swell under it all. It starts AFTER the furniture
            // (lease two-note at 0/0.08, run blips at 0/0.05, the 660/880 at
            // 0/0.09) and speaks in a different family (triangle + sine, never
            // square), so the card is heard as the card without fighting the
            // start — the sting + fanfare stay the ceremony's; this is the
            // rung's own face at the drop-in.
            // #7814 slice 2 — the gold motif belongs to the CARD, and a card
            // is a branch capstone: with the EAST branch hanging past the
            // crown, the motif rides every capstone, not just the last index.
            if (m === 'run' && LADDER.some(b => b.capstone === stageSelRef.current)) {
                ;[523, 659, 784].forEach((f, i) => audioController.playTone(f, 0.14, 'triangle', 0.055, 0.18 + i * 0.09))
                audioController.playTone(1046, 0.42, 'triangle', 0.05, 0.46)
                audioController.playTone(131, 0.75, 'sine', 0.06, 0.18)
            }
        }

        const toAttract = () => {
            clearReplay()
            // #3374: once the session has a best line, the plaza doesn't idle —
            // it re-rides that line (re-sim from the banked seed + pads, byte-
            // identical to how it was skated). No history yet? The planner's bot
            // keeps the attract it always had.
            attractIdx = 0
            sim = makeGame(bestLog.length ? bestSeed : freshSeed(), 'run', bestLog.length ? bestStage : 0)   // #9585: the re-ride arms the rung the banked line rode — a stage-less memory rides rung 0, byte-identical
            if (bestLog.length && bestRig) applyRig(sim, bestRig)   // #9571: the banked line re-rides on the body it recorded on — bestRig IS that rig (the bank's on a cold plaza, the run's after one)
            sim.phase = 'play'
            armTour(sim.seed)   // #3941 slice 72: every return to the plaza re-flies the park
            attractV = (attractV + 1) % STYLE_N   // each idle loop rides a different style
            attractLoop = (attractLoop % STYLE_N) + 1   // slice 124: the chip counts the visitor's loops
            bot = makeAttractBot(attractV)
            loopSeen = {}; loopSealT = 0   // slice 25: every loop gets a fresh seal card
            stylePrevCommit = 0; styleFlashT = 0
            attractMode = true
            screenRef.current = 'attract'
            setScreen('attract')
            setResult(null)
            lastRace = null   // #3941 slice 6: the plaza releases the race card too
            // #8321 — the plaza IS the select: every return to the attract
            // wears the full grid at the seat the run left.
        }

        const cycleMode = (d) => {
            modeRef.current = modeRef.current === 'run' ? 'free' : 'run'
            setMode(modeRef.current)
            audioController.playTone(520 + d * 120, 0.05, 'square', 0.07)
        }

        // #3941 slice 7 — pick a career rung on the lobby (↑/↓).
        // #8321 — every card is open: the ring is the whole registry, and a
        // fresh shelf climbs to THE BOWL LINE exactly like a crowned one. The
        // crown still records (the store, the bonus, the ceremony) — the lobby
        // just no longer gates on it. The park the seat rides reads on the
        // branch line under the detail line, and the grade previews it.
        // #13376 round 29 — THE ARROWS WALK THE GRID THE WAY IT READS: the
        // lobby's card grid is row-major, so ▼ is the card BELOW (one rendered
        // column across) and ▲ the card above, wrapping a whole column at the
        // ends. The old law walked the flat list BACKWARDS (▼ = previous), so
        // from the first card ▼ wrapped to the last — the grid's far corner
        // (STAGE 19/20 in scout r29's ride, STAGE 4/20 in r28's), not the card
        // beneath it. The column count is the grid's OWN computed style, so the
        // walk follows the layout at every viewport (3/4/7/10 across).
        const lobbyCols = () => {
            const g = document.querySelector('[data-q="stage-grid"]')
            if (!g) return 1
            const n = getComputedStyle(g).gridTemplateColumns.split(' ').filter(Boolean).length
            return n > 0 ? n : 1
        }
        const cycleStage = (d) => {
            const n = (stageSelRef.current + d + STAGES.length) % STAGES.length
            stageSelRef.current = n
            setStageSel(n)
            lookGrade(n)   // #7814 — the lobby previews the district the card rides
            // the chime keys off the SIGN of the step: a ±10 column walk must
            // not drag it to a negative frequency (the old ±1 law could not)
            audioController.playTone(520 + Math.sign(d) * 160, 0.05, 'square', 0.07)
        }
        // #8321 — the select bridges: the grid's chips pick a card (the same
        // law as the arrows — seat, preview, tone), the mode buttons drop into
        // the seat's card in their mode. Both mount as real <button>s, so App's
        // tapStart (#430 — it skips button targets) never answers them with a
        // synthetic Space; no guard arm lives here (#6001's arms stay on the
        // canvas tap, where the synthetic pair CAN follow).
        hud.pickStageFn.current = (n) => {
            stageSelRef.current = clampStage(n)
            setStageSel(n)
            lookGrade(n)
            audioController.playTone(560, 0.05, 'square', 0.06)
        }
        hud.dropInFn.current = (m) => { startGame(m) }

        // A crowned tour unlocks the next rung (and the ladder outlives the
        // page). Storage failures never break the ride — the session is still
        // unlocked, the next crown retries the write.
        const unlockStage = (n) => {
            if (n <= unlockedRef.current) return
            unlockedRef.current = n
            setStageUnlocked(n)
            try { window.localStorage.setItem(STAGES_KEY, packStages(n)) } catch { /* this visit still knows */ }
        }

        // ── sound per sim event ─────────────────────────────────────────────
        const AC = audioController
        // #3941 slice 178 — THE BOARD HAS A VOICE: the roll bed's lifecycle.
        // Every other sound here is a one-shot; the roll bed is SUSTAINED, so
        // it needs its own door laws. Start once when the ride begins; HUSH
        // (not stop) on pause/hidden/contract — a stop/start cycle per pause
        // would overlap two fading beds for a second; STOP when the board
        // stops riding (over/menu/replay/flight) or on unmount. The per-frame
        // law is music.js's rollVoice; grindcheck proves both halves, and the
        // browser leg reads rollProbe.
        let rollOn = false
        const rollLast = { g: 0, c: 0 }   // the last law output the cabinet sent
        let slipLeft = 0        // #5840 — the landing's grip-break window: seconds of scuff left …
        let slipV = 0           // … and the landing speed that armed it (harder landing, deeper scuff)
        const rollFrame = () => {
            const live = (screenRef.current === 'play' || screenRef.current === 'attract') && rollRuns(sim.phase)
            if (!live) {
                if (rollOn) { rollOn = false; AC.stopLoopNoise() }
                return
            }
            if (!rollOn) { rollOn = AC.startLoopNoise(ROLL_MAX); if (!rollOn) return }
            if (pausedRef.current || contractHoldsLoop() || document.visibilityState === 'hidden') {
                AC.setLoopNoise(0, 0)   // hush, keep the graph alive for the resume
                rollLast.g = 0          // the probe tells the truth: what the mixer is asked for NOW
                return
            }
            const slip = slipLeft > 0 ? rollSlip(ROLL_SLIP_T - slipLeft, slipV) : 0
            const v = rollVoice({ speed: sim.speed, air: sim.air, grind: !!sim.grind,
                tumble: sim.phase === 'tumble' ? 1 - Math.min(1, sim.bailT / WRECK_T) : null,
                attract: attractMode, slip })
            rollLast.g = v.gain; rollLast.c = v.cut
            AC.setLoopNoise(v.gain, v.cut)
        }
        const rollHush = () => { if (rollOn) AC.setLoopNoise(0, 0) }
        // #3941 slice 179 — THE PARK LETS GO: the slate's own frame door. The
        // dissolves (wearFade / polishFade) ride the RENDER frame's pdt84 —
        // the same presentation delta the lease cards spend — so a pause (the
        // contract withholds pdt84) or a hidden tab simply HOLDS the dissolve
        // mid-fade: the layer laws only advance on pdt, and this door keeps
        // the cabinet quiet in the same breath (no repaint of a frozen
        // frame). Deliberately NOT the full roll-hush gate: focus and scroll
        // hold never freeze the world, so neither may the slate. Returns true
        // when a layer law advanced — the caller blits only then (idle frames
        // cost nothing, the slice-170/172 discipline one door up).
        const slateFrame = (pdt) => {
            if (pdt <= 0) return false
            if (typeof document.visibilityState === 'string' && document.visibilityState === 'hidden') return false
            let hit = false
            if (wearFade(wear, pdt)) hit = true
            if (polishFade(polish, pdt)) hit = true
            return hit
        }
        let railJuiceV = 0   // #3941 slice 137 — the grind's speed juice, set by the honest railflow byte at the latch; drives the clang
        let stompV = 0       // #3941 slice 140 — set by the `stomp` byte between railflow and grind:start; damps the latch clang (legs absorb the bite)
        let steelV = 'rail'  // #3941 slice 142 — set by the `steel` byte at every latch; the clang rings the steel it bit (coping sings, concrete thuds)
        let latchBeat = 0    // #3941 slice 217 (#7901) — THE CATCH YOU FEEL: the seat beat, armed at grind:start scaled by the railflow juice, decayed on the cabinet's own pdt84 clock (the slice-159 pattern) and read by the camera as a small seat dip. Cabinet-local like the kiss clocks: the sim stays curated, no pin moves.
        let plungePend = 0   // #7715 polish — world-seconds of the rim plunge's arm left
                             // (THE LONG LINE, #7703): armed when the rim end pop says
                             // so, consumed by the landing's dress pass, self-expiring.
        // #3941 slice 159 — THE PEAK KISSES (#5556 gaps #4/#6): the sim's
        // darePeak says how much a landing banked; the cabinet also remembers
        // HOW CLOSE the peak came. A tier struck once per banked run off the
        // ride's max hold (peakHold159, the cabinet's mirror of the sim's
        // darePeak): a bank whose hold topped the tier kisses the dare chord
        // an octave up and breathes white-hot on the flash's green third. The
        // tier is a rung off the ride's ceiling (slice 160 below — the old
        // fixed KISS_T159 is now its cap), not a computed cap off the wire: the
        // wire's y is rounded to 2 dp, so a cap derived from it would drift —
        // and the deckedge tell tops out at 90 (roof 67 — lipPay at the roof
        // seat, sim.js 396; the old "roof ~77" note here was stale, ledge 22,
        // plaza 0). PROX_T159 is the quiet-rise band (75% of TELL_WARN): the
        // board feels premium steel before the groan's warn line. All
        // presentation: sim.js stays byte-identical.
        //
        // SLICE 160 — THE PEAK EARNS ITS TIER. The rung stopped being the fixed
        // 88 and rides what the RUN earns. The sim has always exported the
        // seat's true ceiling (sim.js 1893: `grindRisk` — the tell a BALANCED
        // hold on this seat earns at full lip time; deckedge 90, roof 67, ledge
        // 22): a balanced grind on the deck edge sits 88-90 deep and a kiss is
        // a deep-hold prize; on the roof the same balanced hold lands ~66 and a
        // fixed 88 would make every roof kiss dead code by physics. So the tier
        // is `KISS_FRACTION160 × the rung this ride's ceiling reached`
        // (`ceilHold160`, written in the SAME tick as the peak — the ceiling of
        // the seat the run actually held), capped at `KISS_T159`: the
        // denominator 90 is deckedge's empirical ceiling (grindkiss seats it at
        // bal 0.3/0.5/0.9/1.14 → tell 23/39/70/89), so a perfect deckedge ride
        // still earns the same tier the old fixed rule gave (88), a roof ride
        // (ceiling 67) earns a rung of 66 — reachable, and exactly the depth a
        // 1.14-balanced roof seat pays — and the ledge (ceiling 22) earns
        // nothing a warn-gated `darePeak` would ever tag. The cap keeps the law
        // strictly additive: no steel kiss gets harder, a cheaper steel earns a
        // rung. `peakHold159 > 0 &&` gates both readers — the sim only tags
        // darePeak above TELL_WARN, so a zero ceiling means no peak and no
        // rung, never a kiss for free.
        //
        // SLICE 161 — THE KISS ANSWERS IN OCTAVES (#5615). The tier's voice
        // stopped being ONE tone: the kiss is the C7→C8 octave stack — 2093 Hz
        // at the dare arm's own 0.14 landing, 4186 Hz (exactly 2× the root) one
        // 0.09 arpeggio step later — the spacing chal:done and gems:all already
        // use, same voice class ('square', 0.12 s, 0.05 · vs). The tier bank now
        // sounds five tones on the arm (chord 3 + kiss 2): inside the dare arm's
        // own footprint, and kisses159 still counts ONCE per kiss — the chord
        // is one kiss, not two.
        const KISS_T159 = 88
        const KISS_FRACTION160 = 88 / 90
        const PROX_T159 = 30
        let peakHold159 = 0        // the ride's max tell so far — mirrors the sim's darePeak
        let ceilHold160 = 0        // the rung the ride's ceiling reached — mirrors the sim's grindRisk
        const kissTier160 = () => Math.min(KISS_T159, Math.round(KISS_FRACTION160 * ceilHold160))
        // slice-164 — THE FRACTION NAMES ITS SEAT. The held fraction shows WHERE the
        // number was banked: the seat (rail id) of the rail the run's max tell last
        // updated on, uppercased, after the tier. Recorded exactly where the bank
        // updates (so a later shallower tell never overwrites the deeper seat's name)
        // and cleared exactly where the shape clears, so a quiet pair never carries a
        // stale name. The sim stays untouched: RAILS and both tell sources are already
        // cabinet-side, and both grind and stall carry the rail index.
        let seat164 = ''
        let kisses159 = 0         // kisses since the last kissVoices() read (QA telemetry)
        let proxTicks159 = 0       // proximity ticks since the last kissVoices() read (QA telemetry)
        let flashT159 = 0          // glow clock for the kissed flash third (1.2 = the sim's dareFlashT window)
        let proxArmed159 = true    // the quiet-rise latch — groan-style: armed until it speaks
        let linePulse = 0          // #9419 — the readout's growth pulse (s left, armed on a chainPts rise, decayed on pdt84)
        let lastLinePts = 0        // #9419 — last frame's chainPts: the pulse's rising edge
        let traceWas = false       // #9419 — last frame's airTrickOn: the arc's rising edge (one arc per air)
        const sound = (e) => {
            // #3379: attract ducks its bed to 0.6 so the banked line sits under the title.
            // The trick/land/bail/win voices used to play at street gain over that ducked
            // bed, which made the best line's jingle louder in the lobby than in the game.
            // Read per call — attractMode flips between screens.
            const vs = attractMode ? ATTRACT_SFX : 1
            if (e.startsWith('ollie')) AC.playTone(300 + Math.random() * 40, 0.07, 'square', 0.07 * vs)
            else if (e.startsWith('launch')) AC.playSweep(180, 420, 0.18, 'triangle', 0.09 * vs)
            else if (e.startsWith('grab')) AC.playSweep(500, 900, 0.1, 'triangle', 0.08 * vs)
            else if (e.startsWith('flip')) { AC.playNoise(0.12, 0.12 * vs); AC.playSweep(700, 300, 0.14, 'square', 0.06 * vs) }
            else if (e.startsWith('railflow:')) { railJuiceV = railJuice(parseFloat(e.slice(9)) || 0); stompV = 0; steelV = 'rail' }   // #3941 slice 137 — honest speed the rail bit at; slice 140 — the flow byte opens each latch, so it clears the stomp flag before the stomp byte can set it. #3941 slice 142 — it clears the steel too, so a latch that names no steel rings standard
            else if (e.startsWith('stomp:')) stompV = Math.max(0, Math.min(100, parseInt(e.slice(6), 10) || 0))   // #3941 slice 140 — legs absorbed the bite; the clang that follows is damped. #3941 slice 141 — the byte carries the refused share (0..100): a STALE hold refuses nothing and lands on the bare clang, honest economics
            else if (e.startsWith('steel:')) steelV = e.slice(6) === 'coping' || e.slice(6) === 'deck' ? e.slice(6) : 'rail'   // #3941 slice 142 — the latch names its steel before the ring; unknown words read standard, the byte can never lie about toll (identity only — vt was already spent by the sim)
            else if (e.startsWith('grind:start')) { const jr = railJuiceV, ab = stompV, ring = STEEL_RING[steelV] || 0; stompV = 0; if (ab) { AC.playTone(560 + 420 * jr + 640 * jr * (1 - ab / 100) + ring * (1 - ab / 100), 0.05, 'triangle', (0.05 + 0.04 * jr) * vs); AC.playNoise(0.1 + 0.06 * jr + (ring < 0 ? 0.04 : 0), (0.05 + 0.05 * jr) * vs) } else { AC.playTone(1200 + 600 * jr + ring, 0.06, 'square', (0.04 + 0.05 * jr) * vs); AC.playNoise(0.08 + 0.06 * jr + (ring < 0 ? 0.05 : 0), (0.09 + 0.05 * jr) * vs); latchBeat = 0.35 + 0.45 * jr; if (!attractMode && screenRef.current === 'play') burst(fx.burst, sim.x, sim.y, sim.z, 8 + Math.round(12 * jr), steelSpark(steelV)); AC.playSweep(1000 + ring, 240, 0.05, 'triangle', (0.045 + 0.03 * jr) * vs) } }   // #3941 slice 137 — the clang brightens and thickens with entry speed (was a fixed 1500 Hz); slice 140 — a STOMPED latch lands muted instead: a lower triangle thud under short gravel, the rail's ring absorbed by bent knees; slice 141 — the muting deepens with FRESHNESS: full refund (fresh knees) is the exact slice-140 thud, a fading credit rings toward the open clang (560+1060·jr at credit 0 — where `if (ab)` is false anyway, so stale ≡ bare by construction, one channel); slice 142 — the ring rides STEEL_RING: coping adds 260 Hz of singing pipe, concrete subtracts 280 and drags a longer gravel tail (`ring < 0` is exactly the deck), and a fresh absorb damps the steel's ring the same fraction it refunds the toll — bent knees kill both, one credit, two voices
            else if (e === 'stall') AC.playTone(240, 0.05, 'square', 0.06 * vs)   // tail locks into coping (#3289)
            else if (e.startsWith('spark')) { const rp = Math.max(0, Math.min(100, parseInt(e.slice(6), 10) || 0)) / 100; AC.playNoise(0.05 + 0.03 * rp, (0.07 + 0.06 * rp) * vs) }   // #3941 slice 145 — THE SPARK SINGS THE DROP: the byte carries the premium (0..100) the sim just paid, and the spark's voice thickens and loudens with it — a deckedge spark spits longer and hotter than a plaza tickle; no byte is a plaza spark, byte-exact to the old voice by construction
            else if (e.startsWith('grind:end')) { AC.playTone(700 + 500 * railJuiceV, 0.07, 'square', (0.035 + 0.035 * railJuiceV) * vs)   // #3941 slice 137 — a faster grind pops off the end louder
                // #7715 polish — the rim plunge's descent sings: a sawtooth whoosh
                // falling through most of the ~0.8 s drop, wind under it. Gated on
                // the arm the frame's event pass just set (plungePend, read before
                // the dress pass consumes it on the landing).
                if (plungePend > 0) { AC.playSweep(460, 80, 0.55, 'sawtooth', 0.085 * vs, null, 0.06); AC.playNoise(0.45, 0.05 * vs) } }
            else if (e.startsWith('manual:start')) AC.playTone(420, 0.04, 'triangle', 0.06 * vs)
            else if (e === 'manual180') AC.playSweep(560, 940, 0.12, 'triangle', 0.09 * vs)   // the 180 upgrade has its own voice (#3233 tail)
            // #3941 slice 136 — THE RUNG KICKS BACK: the rung's speed pays out loud.
            // A short rising sweep — the board leaving faster than it arrived — whose
            // TOP, length and gain all scale with the m/s the sim actually granted
            // (`rungflow:<k>`, clamp-honest at the site). Bigger rung, bigger whoosh;
            // the mapping reads RUNG_FLOW_CAP, so whatever magnitude #5233 settles on,
            // the voice rides it without a re-cut.
            else if (e.startsWith('rungflow:')) { const k = parseFloat(e.slice(9)) || 0; const kf = Math.max(0, Math.min(1, k / RUNG_FLOW_CAP)); AC.playSweep(300 + 120 * kf, 620 + 560 * kf, 0.13 + 0.09 * kf, 'triangle', (0.06 + 0.05 * kf) * vs) }
            else if (e === 'bigair') { AC.playSweep(500, 1050, 0.22, 'triangle', 0.11 * vs); AC.playTone(1046, 0.16, 'sine', 0.09 * vs, 0.14) }   // amplitude pays (#3941)
            else if (e === 'megair') { [784, 1046, 1318].forEach((f, i) => AC.playTone(f, 0.14, 'square', 0.1 * vs, i * 0.08)); AC.playSweep(600, 1400, 0.3, 'triangle', 0.1 * vs) }
            // special meter (#3941 slice 4): the spend is a rising fanfare over a
            // descending whoosh (the world slowing under a loud board); the
            // meter-full ping says "one more clean trick".
            else if (e === 'special') { [659, 830, 987, 1318].forEach((f, i) => AC.playTone(f, 0.12, 'square', 0.1 * vs, i * 0.07)); AC.playSweep(320, 90, 0.5, 'sine', 0.12 * vs) }
            else if (e === 'special:end') AC.playSweep(1200, 500, 0.18, 'triangle', 0.07 * vs)
            else if (e === 'special:ready') { AC.playTone(1174, 0.09, 'sine', 0.09 * vs); AC.playTone(1568, 0.12, 'sine', 0.08 * vs, 0.08) }
            else if (e === 'revert') { AC.playSweep(360, 780, 0.16, 'triangle', 0.1 * vs); AC.playTone(930, 0.12, 'sine', 0.08 * vs, 0.1) }   // the glue verb has its own flick (#3941 slice 2)
            // wall plant (#3941 slice 35): the stick is a thud off the wall,
            // the clean-landing payout is a rising pop — the convert you feel.
            else if (e === 'plant') { AC.playNoise(0.07, 0.14 * vs); AC.playTone(140, 0.06, 'square', 0.07 * vs) }
            else if (e === 'plant:paid') { AC.playSweep(240, 720, 0.2, 'triangle', 0.1 * vs); AC.playTone(880, 0.12, 'sine', 0.08 * vs, 0.12) }
            else if (e === 'switch') { AC.playSweep(300, 900, 0.18, 'square', 0.09 * vs); AC.playTone(1174, 0.12, 'sine', 0.08 * vs, 0.12) }   // fakie pays — stance flips up (#3941 slice 3)
            else if (e === 'straighten') AC.playSweep(900, 380, 0.14, 'triangle', 0.08 * vs)   // back to regular (#3941 slice 3)
            // challenge routing (#3941 slice 5): each objective close rings a
            // bright rising two-note; the tour close gets the four-note fanfare.
            else if (e === 'chal:done') { [880, 1174, 1568, 2093].forEach((f, i) => AC.playTone(f, 0.16, 'square', 0.1 * vs, i * 0.09)); AC.playSweep(400, 1600, 0.4, 'triangle', 0.1 * vs) }
            else if (e.startsWith('chal:')) { AC.playTone(1046, 0.1, 'triangle', 0.1 * vs); AC.playTone(1396, 0.12, 'sine', 0.08 * vs, 0.09) }
            else if (e.startsWith('trick:Manual')) { const { k } = chainLadder(sim.chain.length); AC.playTone(620 * k, 0.07, 'triangle', 0.08 * vs) }
            else if (e.startsWith('trick:')) { const { f1, f2 } = chainLadder(sim.chain.length); AC.playTone(f1, 0.06, 'square', 0.07 * vs); AC.playTone(f2, 0.08, 'square', 0.06 * vs, 0.05) }   // pitch walks with the chain (#3941 slice 8)
            else if (e.startsWith('land:')) {
                const v = parseFloat(e.split(':')[1]) || 3
                AC.playNoise(0.09, Math.min(0.28, 0.05 + v * 0.03) * vs)
                const th = landThud(v)   // more air in = heavier sound out (#3167)
                AC.playTone(th.f, th.d, 'sine', th.g * vs)
                // #7715 polish — the rim plunge's landing boom: deeper and longer
                // than the bail fall's sub-thud (#3941 slice 147, 120→44) — the
                // bowl floor answering a 5 m drop. The arm stays set: the dress
                // pass below consumes it on the same event.
                if (plungePend > 0) { AC.playSweep(150, 36, 0.6, 'sine', (0.12 + 0.007 * v) * vs); AC.playNoise(0.3, 0.15 * vs) }
                slipLeft = ROLL_SLIP_T; slipV = v   // #5840 — the wheels bite: the bed gains a beat of scuff
            }
            // #5840 — THE SCRAPE LEADS THE SLAM: the crash noise and sweep are
            // subdued to a supporting thud — the bed's dull 160 Hz scrape (the
            // tumble law, at the bed's own ceiling) is the star of the moment,
            // and the wreck is just the impact it rides under (the fall byte's
            // own sub-thud still layers on deckedge bails).
            else if (e.startsWith('bail')) { AC.playNoise(0.32, 0.05 * vs); AC.playSweep(300, 70, 0.3, 'sawtooth', 0.03 * vs) }
            // #3941 slice 147 — THE GROUND ANSWERS THE DROP: the fall byte carries the
            // premium the tumble clock just paid (0..100, read = commit), and the crash
            // gets a deeper, longer sub-thud layered under the bail's own crash scaled
            // by it — a deckedge slam thumps to 44 Hz for ~0.8 s; rp 0 (plaza) adds
            // NOTHING, the old bail voice byte-exact by construction.
            else if (e.startsWith('fall')) { const rp = Math.max(0, Math.min(100, parseInt(e.slice(5), 10) || 0)) / 100; if (rp > 0) { AC.playNoise(0.42 * rp, 0.24 * rp * vs); AC.playSweep(120, 44, 0.4 + 0.4 * rp, 'sine', (0.1 + 0.14 * rp) * vs) } }
            // #3941 slice 148 — GROUND TAKES ITS CUT: the cut byte carries the post-clamp
            // points the crash actually took off the bank (read = commit). The cabinet
            // plays the BANK chord REVERSED — 784→660→520, the same squares that count
            // money coming in, counting it out — money leaving wears money's own voice.
            // n 0 (plaza slam, empty line, empty purse) adds NOTHING, silent by
            // construction; the kit save never speaks this byte at all.
            else if (e.startsWith('cut')) { const n = parseInt(e.slice(4), 10) || 0; if (n > 0) { AC.playTone(784, 0.07, 'square', 0.08 * vs); AC.playTone(660, 0.08, 'square', 0.08 * vs, 0.07); AC.playTone(520, 0.12, 'square', 0.08 * vs, 0.14) } }
            // #3941 slice 155 — THE PURSE BUYS SPEED: the dare's kick gets its OWN
            // voice — deeper and longer than the rung's whoosh (this is the park's
            // biggest kick: survived danger buying roll), and its thud, TOP, length
            // and gain all scale with the m/s the sim actually granted
            // (`darekick:<k>`, clamp-honest at the site — a run at the ceiling pays
            // no byte and never voices). The mapping reads DARE_KICK_CAP, so
            // whatever magnitude settles on, the voice rides it without a re-cut
            // (slice 136's doctrine). It MUST stand before the `dare` arm below:
            // `darekick:` starts with `dare` too, and this chain is first-match.
            else if (e.startsWith('darekick:')) { const k = parseFloat(e.slice(9)) || 0; const kf = Math.max(0, Math.min(1, k / DARE_KICK_CAP)); AC.playTone(82, 0.09, 'sine', 0.09 * vs); AC.playSweep(160 + 90 * kf, 460 + 340 * kf, 0.17 + 0.11 * kf, 'triangle', (0.07 + 0.06 * kf) * vs) }
            // #3941 slice 150 — THE DARE PAYS: the bank chord's BRIGHTER twin, one
            // octave up the same squares (the cut plays bank backwards; the dare
            // plays it higher — money that came home rather than money that left).
            // Silent at n 0: a cold ride cashes nothing and says nothing.
            else if (e.startsWith('dare')) { const n = parseInt(e.slice(5), 10) || 0; if (n > 0) { AC.playTone(1046, 0.07, 'square', 0.08 * vs); AC.playTone(1318, 0.08, 'square', 0.08 * vs, 0.07); AC.playTone(1568, 0.12, 'square', 0.08 * vs, 0.14); if (peakHold159 > 0 && peakHold159 >= kissTier160()) { AC.playTone(2093, 0.12, 'square', 0.05 * vs, 0.14); AC.playTone(4186, 0.12, 'square', 0.05 * vs, 0.23); kisses159 += 1 } } }   // #3941 slice 159 + 160 + 161 — THE KISS: a bank whose hold topped the run's earned rung answers the chord with the C7→C8 OCTAVE STACK (#5615) — two strikes on the file's own 0.09 arpeggio spacing (2093 at 0.14, 4186 = 2× the root at 0.23), the peak's voice an octave brighter than the bank it crowns; one kiss, one count. Slice-150's law pins the arm HEAD only; the append rides inside n > 0, silent at 0 by construction.
            // rig wink (#3941 slice 20): the lid's own voice — a hard knock
            // (concrete on composite) and a rising chirp of relief; shorter and
            // brighter than the bail's crash, because the rider kept their feet.
            else if (e === 'save') { AC.playNoise(0.12, 0.24 * vs); AC.playSweep(520, 1180, 0.14, 'square', 0.08 * vs) }
            // save banks (#3941 slice 23): the deposit is a small two-note
            // coin-drop into the pocket — quieter than the save it funds.
            else if (e === 'savebank') { AC.playTone(880, 0.06, 'triangle', 0.07 * vs); AC.playTone(1174, 0.09, 'triangle', 0.07 * vs, 0.07) }
            else if (e.startsWith('bank')) { AC.playTone(520, 0.07, 'square', 0.08 * vs); AC.playTone(660, 0.07, 'square', 0.08 * vs, 0.06); AC.playTone(784, 0.12, 'square', 0.08 * vs, 0.12) }
            else if (e.startsWith('letter:')) AC.playTone(1046, 0.14, 'sine', 0.13 * vs)
            else if (e === 'gem') { AC.playTone(1318, 0.09, 'triangle', 0.1 * vs); AC.playTone(1760, 0.12, 'triangle', 0.08 * vs, 0.07) }
            else if (e === 'gems:all') [1046, 1318, 1568, 2093].forEach((f, i) => AC.playTone(f, 0.12, 'square', 0.1 * vs, i * 0.09))
            else if (e === 'spot:line') { AC.playTone(784, 0.1, 'square', 0.1 * vs); AC.playTone(1046, 0.1, 'square', 0.1 * vs, 0.08); AC.playTone(1568, 0.16, 'square', 0.09 * vs, 0.16); AC.playSweep(600, 1500, 0.32, 'triangle', 0.08 * vs) }
            else if (e === 'secret') { AC.playSweep(300, 900, 0.35, 'triangle', 0.1 * vs); AC.playTone(1245, 0.2, 'sine', 0.09 * vs, 0.3) }
            else if (e.startsWith('goal:')) { AC.playTone(523, 0.1, 'square', 0.1 * vs); AC.playTone(659, 0.1, 'square', 0.1 * vs, 0.09); AC.playTone(784, 0.2, 'square', 0.1 * vs, 0.18) }
            else if (e === 'win') { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => AC.playTone(f, 0.14, 'square', 0.11 * vs, i * 0.11)) }
            else if (e === 'timeup') AC.playSweep(400, 120, 0.5, 'sawtooth', 0.12 * vs)
            else if (e === 'gap') AC.playSweep(600, 1400, 0.25, 'square', 0.09 * vs)
            // #10530 (squad slice — lane mini) — THE END READS: the read-ahead's
            // voice, per kind — the rail onward rises (the line continues), the
            // gap sinks low and square (the stake), the drop ticks neutral
            // (the flat catches it). The callout already names the word; this
            // is the cabinet answering it before the end arrives.
            else if (e === 'exitread:rail') AC.playSweep(520, 780, 0.09, 'triangle', 0.05 * vs)
            else if (e === 'exitread:gap') AC.playTone(220, 0.09, 'square', 0.05 * vs)
            else if (e === 'exitread:drop') AC.playTone(440, 0.05, 'triangle', 0.045 * vs)
            // #10530 — the deferred bluntpivot wire (the 01:16Z handoff's own
            // list): the deck's turn scrapes across the steel — a low sweep
            // under short gravel, the blunt's own voice. The sweep art and the
            // callout carried the confirmation meanwhile; now it sounds.
            else if (e === 'bluntpivot') { AC.playSweep(300, 520, 0.12, 'sawtooth', 0.055 * vs); AC.playNoise(0.06, 0.04 * vs) }
        }

        // #3381: copy a link that re-rides the banked line — one press off the
        // replay or the over card (S, or tapping the chip). The clipboard can
        // refuse (permissions, focus, insecure origin): say so, don't pretend.
        const shareLine = () => {
            const code = bestLog.length && bestLine
                ? encodeLine({ seed: bestSeed, log: bestLog, score: bestLine.score, rig: bestRig, stage: bestStage })   // #9571: the rig rides the share wire — the guest demo re-lives the record's physics, not a stranger's; #9585: the rung rides it too — the guest re-lives the rung the record earned
                : null
            if (!code) { shareText = bestLog.length ? 'LINE TOO LONG TO SHARE' : 'SKATE A LINE FIRST'; shareFlashT = 1.6; return }
            lastShareCode = code
            const url = `${window.location.origin}${window.location.pathname}?line=${code}`
            const done = (t) => { shareText = t; shareFlashT = 1.6 }
            AC.playTone(880, 0.08, 'triangle', 0.07)
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(url).then(() => done('LINE COPIED — SEND IT'), () => done('CLIPBOARD BLOCKED'))
                } else done('CLIPBOARD BLOCKED')
            } catch { done('CLIPBOARD BLOCKED') }
        }
        hud.shareFn.current = shareLine

        // ── HUD refs live at component level (`hud`) ──────────────────────
        const resize = () => {
            const w = stage.clientWidth, h = stage.clientHeight
            renderer.setSize(w, h, false)
            camera.aspect = w / Math.max(1, h)
            camera.updateProjectionMatrix()
        }
        resize()
        window.addEventListener('resize', resize)

        // ── input ───────────────────────────────────────────────────────────
        // #6001 — TAP SPACE GUARD (the Pinball tapSpaceGuard precedent): App's
        // tapStart answers every canvas tap with a synthetic Space. On a
        // transition screen the tap's job IS the transition — the Space that
        // follows must not act on the screen the tap just opened (one tap on
        // the replay blew past the recap flight AND the card into the plaza;
        // one tap on the over card started a brand-new run). Arm it in
        // onPointer's transition branches, swallow the synthetic follow-up in
        // onKeyDown; a trusted keystroke always outranks the guard. 'play'
        // arms nothing: a tap there is not a transition, and the synthetic
        // pair cannot pop anyway — App dispatches keydown+keyup in ONE task
        // while the sim reads HELD Space, so no tick ever sees the press (the
        // pad's A button, a [data-vc] the synthesizer skips, is the ollie).
        // The issue's "unintended ollie on the drop-in" bullet overstates the
        // trap; the double-screen skips are the real ones, and the guard
        // closes all four transition branches.
        let tapSpaceGuard = false
        const onKeyDown = (ev) => {
            const c = ev.code
            if (ev.isTrusted) tapSpaceGuard = false   // #6001: a real keystroke outranks the guard
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(c)) ev.preventDefault()
            // #3941 slice 16 — the till is open: the plaza waits. Escape closes;
            // nothing else reaches the game (no accidental drop-in mid-shop).
            if (shopOpenRef.current) {
                if (c === 'Escape' || c === 'Backquote' || c === 'Slash' && ev.shiftKey) closeShop()
                return
            }
            // #9542 — the ledger is open: same law as the till. Escape closes;
            // nothing else reaches the game while the book is read.
            if (statsOpenRef.current) {
                if (c === 'Escape' || c === 'Backquote' || c === 'Slash' && ev.shiftKey) closeStats()
                return
            }
            if (c === 'Escape' || c === 'Backquote' || c === 'Slash' && ev.shiftKey) {
                if (screenRef.current !== 'attract') {
                    pausedRef.current = !pausedRef.current
                    setPaused(pausedRef.current)
                }
                // #8321 — the attract has no hub tier to answer ESC with:
                // the select IS the first tier, so ESC stays a no-op there
                // (the pre-#7814 fresh-shelf behavior, for everyone now).
                return
            }
            if (pausedRef.current) return
            // #6001: swallow the synthetic follow-up — the tap's job is done.
            if (tapSpaceGuard && c === 'Space') { tapSpaceGuard = false; return }
            if (screenRef.current === 'attract') {
                // #3941 slice 72 skip law: any key that reaches the plaza ends
                // the preview flight — and keeps its exact usual job (arrows
                // still cycle, Space still drops in). The tour never swallows
                // or delays an input.
                dropTour()
                // #8321 — one tier: arrows pick the card, ◀▶ the mode, Space
                // (or any other key) drops in. The skip law still holds — no
                // key is swallowed, every key keeps a job.
                if (c === 'ArrowLeft' || c === 'ArrowRight') { cycleMode(c === 'ArrowRight' ? 1 : -1); return }
                // #13376 round 29: ▼ = the card below (one column across the
                // rendered grid), ▲ = above — the walk the glyphs promise
                if (c === 'ArrowUp' || c === 'ArrowDown') { cycleStage((c === 'ArrowDown' ? 1 : -1) * lobbyCols()); return }   // #3941 slice 7: pick the rung
                if (c === 'KeyR' && pendingRun) { resumePending(); return }   // #3470: the line waits no more
                if (c === 'Space' || c.startsWith('Arrow') || /^Key/.test(c)) { startGame(modeRef.current); return }
            } else if (screenRef.current === 'replay') {
                if (c === 'Space') finishOver()
                else if (c === 'KeyF') replaySpeed = cycleReplaySpeed(replaySpeed)
                else if (c === 'KeyC') orbitOn = !orbitOn
                else if (c === 'KeyS') shareLine()
                else if (c === 'ArrowLeft' || c === 'ArrowRight' || c === 'KeyA' || c === 'KeyD') keysRef.current[c] = true
                return
            } else if (screenRef.current === 'flight') {
                // #3941 slice 75 skip law: any key lands the recap flight and
                // shows the card — the flight never swallows a key's usual job
                // and never delays the score you already earned.
                // #3941 slice 99: the seconds watched before the skip are real
                // attention — they bank toward the stare.
                flightLive = false
                commitDwell()
                finishOver()
                return
            } else if (screenRef.current === 'over') {
                if (c === 'Space') toAttract()
                else if (c === 'KeyS') shareLine()
                return
            }
            keysRef.current[c] = true
        }
        const onKeyUp = (ev) => { if (ev.code === 'Space') tapSpaceGuard = false; keysRef.current[ev.code] = false }   // #6001: the guard is one-tap one-shot — the tap's own keyup disarms it
        const onPointer = () => {
            if (pausedRef.current) return
            // #6001: arm the guard wherever the tap's job IS the transition —
            // App's tapStart answers this tap with a synthetic Space that must
            // not act on the screen the tap just opened. 'play' has no branch:
            // there the synthetic Space IS the tap's job (tap-to-ollie).
            if (screenRef.current === 'attract') {
                // #8321 — one tier: the canvas tap drops into the seat's card
                // in the current mode. The grid's chips and the mode buttons
                // are <button>s — their taps never reach this listener, and
                // App's tapStart skips button targets, so no stray Space ever
                // follows them; the guard arms here, on the canvas tap.
                tapSpaceGuard = true; startGame(modeRef.current)
            }
            else if (screenRef.current === 'replay') { tapSpaceGuard = true; finishOver() }
            else if (screenRef.current === 'flight') { tapSpaceGuard = true; flightLive = false; commitDwell(); finishOver() }   // slice 75 skip law, tap edition (slice 99: watched seconds commit on the way out)
            else if (screenRef.current === 'over') { tapSpaceGuard = true; toAttract() }
        }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        canvas.addEventListener('pointerdown', onPointer)
        // #3470: the moment the tab hides or the page unloads is exactly when
        // a skater walks away — bank the live line then, not only on the tick.
        const onHide = () => { if (document.visibilityState === 'hidden') { savePending(); rollHush() } }
        window.addEventListener('pagehide', savePending)
        document.addEventListener('visibilitychange', onHide)

        // ── the loop ────────────────────────────────────────────────────────
        let raf = 0
        let acc = 0
        let last = performance.now()
        // #4644 — DEV-only long-frame telemetry: WHERE the time goes. Per rAF
        // frame we attribute milliseconds to sim physics, the thinking bot's
        // forward-sim search, the ghost sim, the coach, ambience/particles and
        // the GL render, count catch-up clamp hits (a rAF gap over the loop's
        // own PRES_CLAMP_MS means the world silently LOSES time — the exact
        // mechanism of "play slows badly"), and keep the heaviest frames so
        // grindperf can name the offender, not just the symptom.
        const PERF = import.meta.env.DEV ? {
            frames: 0, clamps: 0, ticks: 0, long33: 0, long50: 0,
            gapMs: 0, accMs: 0, simMs: 0, searchMs: 0, searches: 0, maxSearchMs: 0,
            ghostMs: 0, coachMs: 0, ambMs: 0, renderMs: 0, presMs: 0, viewMs: 0,
            worstTickMs: 0, saveMs: 0, saves: 0,   // worst single sim tick; the 2 s save pack
            worstGapMs: 0, worst: [],   // [gapMs, ticks, sim, search, ghost, coach, amb, render, clamped]
            reset () {
                this.frames = this.clamps = this.ticks = this.long33 = this.long50 = 0
                this.gapMs = this.accMs = this.simMs = this.searchMs = this.searches = this.maxSearchMs = 0
                this.ghostMs = this.coachMs = this.ambMs = this.renderMs = this.presMs = this.viewMs = 0
                this.worstTickMs = this.saveMs = this.saves = 0
                this.worstGapMs = 0; this.worst.length = 0
            },
        } : null
        let fSim84 = 0, fSearch84 = 0, fGhost84 = 0, fCoach84 = 0, fAmb84 = 0, fRender84 = 0, fView84 = 0
        // #4644 — ADAPTIVE RESOLUTION. The report is time-shaped, not
        // device-shaped: play OCCASIONALLY collapses (mobile thermal dips, a
        // crowded background app, a browser update landing mid-session). The
        // fixed step absorbs a single hitch; it cannot absorb a GPU that runs
        // the scene past vsync for a long stretch — the accumulator then
        // drains dry and the clamp starts swallowing world time. So when a
        // device that DEMONSTRABLY does 60 Hz (≥80% of its first 60 frames
        // at ≤20 ms) then misses vsync (gap > 32 ms, double budget) for 40
        // frames straight, trade pixels for time: dpr 1.25 → dpr 1 → shadow
        // map 512. One-way within a visit (no oscillation), and the watchdog
        // never arms on slow-box browsers — their floor is the harness, not
        // the game, and pixel legs need a canvas that stays put.
        let qDpr = Math.min(window.devicePixelRatio || 1, DPR_CAP)
        let qStep = 0, qMiss = 0, qArmed = false
        // #7799 — the arm rides a SLIDING window over the last 60 valid frames,
        // not the first 90: the opening frames are the park build + GPU warmup
        // (shader compile, texture upload) and are GUARANTEED slow, so a one-shot
        // window placed there never reaches 80 % fast on a machine that warms
        // slowly — the rescue for "play collapses" stayed dead code and the game
        // rode GPU storms in slow motion until they passed on their own. A sliding
        // window arms the moment real play is demonstrably 60 Hz (once warmup is
        // behind it) and still never arms a slow box: a 10 Hz harness has zero
        // fast frames in ANY window, so the pixel legs keep a canvas that stays
        // put. One-way within a visit, as before (#4644).
        const ARM_WIN = 60
        const armRing = new Int8Array(ARM_WIN)   // 1 = fast (gap ≤ 20 ms), 0 = slow
        let armFill = 0, armHead = 0, armFastN = 0
        // #7799 — THE LOST-TIME DOOR. The 60-Hz demonstration above arms the
        // rescue PROACTIVELY (a capable machine entering a storm steps down
        // early); it cannot arm REACTIVELY: a machine whose frames are already
        // over PRES_CLAMP_MS when play starts — or a storm that begins before
        // 80 % of the window is fast — never demonstrates 60 Hz, so the rescue
        // stays dead while the clamp silently deletes world time and the game
        // rides in 3-4× slow motion (Jon, 2026-12-15). Lost time is the
        // second door: every millisecond the clamp eats (gap − raw, held
        // frames and multi-second tab suspensions excluded — a hold is not
        // slow motion, and the deliberate special half-speed rides raw84, so
        // it is never counted here) arms the rescue at once. The harness law
        // survives: a 10-Hz box has 100-ms gaps — under the clamp, zero loss,
        // it never arms, and the pixel legs keep a canvas that stays put.
        let qLost = 0            // world ms lost to the clamp since the last rescue step
        let qLostTotal = 0       // session cumulative (telemetry)
        let qLostArms = 0        // times the lost-time door armed the rescue
        const Q_MAX = 5          // the ladder used to bottom out at 3 — with the
                                 // heavy East District content a step-3 machine
                                 // can still clamp, and a bottomed-out ladder is
                                 // a slow-motion guarantee (#7799)
        const Q_LOST_STEP_MS = 750   // this much lost world time steps down at once
        const Q_ARM = import.meta.env.DEV && GLQ.get('qarm') === '1'   // grindperf forces the arm (harness floor is 10 Hz)
        const qualityStepDown = () => {
            qStep++
            if (qStep === 1) qDpr = Math.min(qDpr, 1.25)
            else if (qStep === 2) qDpr = Math.min(qDpr, 1)
            // #7799 — below the shadow floor the only lever left is pixels:
            // a player forgives a lower frame rate, not slow motion.
            else if (qStep === 4) qDpr = Math.min(qDpr, 0.75)
            else if (qStep === 5) qDpr = Math.min(qDpr, 0.5)
            renderer.setPixelRatio(qDpr)
            resize()
            if (qStep === 3 && SHA) {
                sun.shadow.mapSize.set(512, 512)
                if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null }
            }
            qLost = 0   // the step is the answer to the loss ledger — start it over
        }
        let clock = 0
        let syncDraw84 = false   // #7780 — a contract frame() draw runs the loop body once, without re-arming rAF
        // #7780 — the draw pass repaints ONLY when the world moved: state hash,
        // ghost tick, fresh events, or a real dt. A held draw over an unchanged
        // state returns before touching the canvas, so however many rAF frames
        // the machine spends between contract marks cannot leak into a frame.
        let lastKey84 = ''
        let prevGemBits = 0   // gem-sparkle burst edge detector (#3233)
        let prevRoofGrind = false   // roof-grind stack edge detector (#3233 tail)
        // #10865 — trick names live in a corner stack, not a centre shout: THPS
        // keeps the chain's names in a corner and never covers the line
        // (level-college-line.mp4 — "FS Boardslide ✧ Inward Heelflip ✧ Manual").
        // Read = commit still holds: an entry is born ONLY from the paid
        // `trick:<Name>:<pts>` event (the wire already carries the name), never
        // from the press/ask (slice-13 honesty). The stack mirrors the unbanked
        // line — `s.chain` IS the line, so bank or bail (the moments the chain
        // dies) empties it, and a ground cut that leaves `chain:hold` standing
        // keeps the list alive (#10633). The bank line keeps its +pts xN say —
        // the stack is the trick's voice, the bank is the line's.
        const STACK_POP = 0.4     // newest entry's pop burn (s): scale 1.22 → 1
        const STACK_SHOW = 6      // visible entries; the rest hide behind a +N pill
        let trickStack = []       // { name, pop } — oldest first, newest at the foot
        let stackSig = ''         // last rendered list shape (rebuild only on change)
        // #3941 slice 136 — the rung kick's HUD tell: the gold speed chip (idle
        // in play — replay is its only author since birth) flashes the m/s the
        // rung actually granted. Rides the same paid event as the shout suffix.
        let rungFlashT = 0
        let rungFlashTxt = ''
        // #3941 slice 156 — THE KICK GETS ITS CALL: the paid `darekick:<k>`
        // event (same tick as the DAREDEVIL shout) lights a cabinet-local
        // timer, and while it is alive BOTH tells speak the applied kick —
        // the shout tail on the msg channel and the suffix on the green
        // flash third. Pure presentation: sim.js is untouched, the byte is
        // the only author, one timer governs both voices.
        let dareKickT = 0
        let dareKickTxt = ''
        // #3941 slice 157 — three cabinet-local tells (#5556): the stall's own
        // spark comb, the groan's re-cross tick, and the paid purse's shout.
        // All presentation: sim.js stays byte-identical, the wire is the only
        // author, one clock governs each voice.
        const STALL_COMB_S = 0.15        // s between comb beats while the freeze is quiet
        const STALL_COMB_HOT_S = 0.075   // s while the tell stands at/over TELL_WARN
        let stallCombT157 = 0            // s until the next comb beat (≤ 0 = fire now)
        let tellLoud157 = false          // last frame's side of TELL_WARN (re-cross telemetry)
        let tellRecross157 = 0           // re-cross ticks since the last tellVoices() read
        let groans157 = 0                // groans since the last tellVoices() read
        let prevManualName = null   // manual-chip upgrade edge → punch (#3233 tail)
        let manualPunch = 0
        // #3941 slice 9 (#4018): the run's tape — banked lines, biggest air,
        // best combo. Presentation state only: the sim never carries it.
        let recap = newRecap()
        // #3941 slice 20: the wink units the live run rides (rigOf(shop) at
        // the drop-in). The just-finished replay re-runs with the same rig so
        // the tape lands the way the run did; attract showcases and the ghost
        // stay barefoot — winks are of the run, not of the tape.
        let runRig = { pop: 0, roll: 0, save: 0, land: 0 }
        const camPos = new THREE.Vector3(6, 4, -38)
        // #12129 — the triptych's pin: one pose, three concretes. The still's
        // camera must be the SAME camera in all three shots, so __grindTest.pinCam
        // freezes the lens here; the solid-body solve below still rules, so the
        // pin reads the park's own floor law, never a float. DEV-only.
        let camPin = null
        const camLook = new THREE.Vector3()
        // #4316 — the camera is a solid body (see camrig.js). DEV knob
        // ?camrig=0 bypasses the pass so a before/after strip runs old-vs-new
        // on ONE build (grindcamstrip.mjs), the same isolation trick as ?windx.
        const camRig = makeCamRig()
        const skTmp = new THREE.Vector3()
        const tP72 = new THREE.Vector3(), tL72 = new THREE.Vector3()   // slice 72 tour targets
        const CAM_SOLID = !import.meta.env.DEV || new URLSearchParams(window.location.search).get('camrig') !== '0'
        // #10936 — the park box margin: how far INSIDE the bounds the lens is
        // held when the chase offset trails out at a clamp corner. 2 m leaves
        // the ring one curb-behind the frame instead of filling it.
        const CAM_BOX_MARGIN = 2

        const finishOver = () => {
            // A flight in progress owns the screen — redundant finishOver
            // calls (the replay can fire it twice in one catch-up frame) are
            // no-ops; the flight's own landing (or the skip law) ends it.
            if (flightLive) return
            // #3941 slice 103 — WHISPER ON THE RECAP: the crane carries the
            // whisper only to its beat. A flight that never reached the beat
            // (a skip, any exit) hands the names back — the card speaks them.
            // One whisper per page, whichever voice got there first; a beat
            // already begun counts as spoken (glimpsed names never print twice).
            if (!flightSaid && flightEcho !== '') { [resetEcho, flightEcho] = [flightEcho, ''] }
            // #3941 slice 75 — the recap flight is earned before the card: two
            // or more banked letters make a line worth re-flying. pendingFlight
            // is consumed here, so a skipped flight (or its landing) falls
            // straight through to the card — the promotion happens exactly once
            // per finished run.
            if (pendingFlight && pendingFlight.length >= 2) {
                flightStops = pendingFlight; pendingFlight = null
                flightT = 0; flightI = 0; flightKickT = KICK_T; flightDwell = 1; flightDolly = 0; flightScale = 1
                flightSeen = {}   // #3941 slice 99 — this flight's attention tally starts empty
                flightBnd = tourBoundsOf(flightStops)
                flightTotal = tourTotalOf(flightStops)
                // #3941 slice 103 — an unsaid whisper boards the flight: it
                // changes seats with the card (the destructuring swap keeps the
                // card's consume line — and its law — byte-exact), and the
                // flight buys one closing beat for the names.
                flightSaid = false; flightEcho = ''
                if (resetEcho !== '') { [resetEcho, flightEcho] = ['', resetEcho]; flightTotal += WHISPER_T }
                flightLive = true
                screenRef.current = 'flight'
                setScreen('flight')
                camCut = 1
                AC.playTone(330, 0.06, 'triangle', 0.05)   // tape rolls — soft tick
                return
            }
            const res = pendingResult
            // #3941 slice 100 — the apology is per loss, not per card: the
            // first card this page carries the line, every later card is the
            // park behaving normally again on a fresh (if empty) memory.
            // #3941 slice 102 — the whisper rides the apology: same guard, same
            // consume; a card with no apology carries no echo.
            if (resetWarn && res) { res.amnesia = resetWarn; res.wreckage = resetEcho; resetWarn = ''; resetEcho = '' }
            clearReplay()
            screenRef.current = 'over'
            setResult(res)
            setScreen('over')
        }

        // #3941 slice 99 — COMMIT THE ATTENTION SPENT: fold the flight's held
        // screen-seconds into the desk store and persist. Idempotent — the FIRST
        // exit from a flight (natural landing, skip key/tap, or a run-start
        // kill) banks what was watched; later exits see a null tally and add
        // nothing, so land-then-card can never double-count one viewing.
        const commitDwell = () => {
            if (!flightSeen) return
            const seen = flightSeen
            flightSeen = null
            if (!Object.keys(seen).length) return
            dwellSee(dwellStore, seen, Date.now())
            // #3941 slice 103 — the census rides the store it counts: written
            // AFTER the store lands, never before (a census of bytes that may
            // never have arrived would count a hope, not a fact).
            try { window.localStorage.setItem(DWELL_KEY, JSON.stringify(dwellStore)); window.localStorage.setItem(CENSUS_D_KEY, JSON.stringify({ v: 1, n: Object.keys(dwellStore).length })) } catch { /* no storage — the session remembers anyway */ }
        }

        // #4806 — CLOCKS UNDER DRIVE. `step()` closes the loop lock, so while a
        // harness owns the clock the rAF frame never runs — and the recap chain
        // (tape → flight → card) advanced only there, parking every driven run
        // on `screen='replay'` forever. The driven tick IS the loop while the
        // lock is closed, so it advances the same machines the frame advances.
        // Same semantics as the crane branch of the frame function, in seconds:
        // flightT rides one fixed tick, landed stops accrue their watched
        // seconds (slice-99 tally, re-read from the clock — never summed), each
        // arrival beats flightI + the chip tone, the whisper beat (slice 104)
        // speaks its low tick at flightTotal − WHISPER_T, and the landing
        // consumes the echo before committing the attention and handing the run
        // to the card — a driven flight mourns exactly like a watched one: the
        // chip names the salvage, the card stays silent. Camera poses are
        // re-derived from flightT every drawn frame, so the lens is untouched.
        // (The landing pair writes `flightSaid` before `flightEcho` — the frame
        // line writes them the other way; functionally nothing, but slice-104
        // pins that line's bytes verbatim and pinned teeth never get tidied.)
        const driveFlightTick = () => {
            if (!flightStops) { flightLive = false; finishOver(); return }
            flightT += FIXED_DT / 1000
            const n = flightStops.length
            if (flightSeen) {
                for (let fw = 0; fw < n; fw++) {
                    if (flightT < flightBnd[fw]) break
                    const cap = fw < n - 1 ? flightStops[fw].dwell + TOUR_FLY : flightStops[fw].dwell
                    const held = Math.min(flightT - flightBnd[fw], cap)
                    const kw = flightStops[fw].word
                    if (held > (flightSeen[kw] || 0)) flightSeen[kw] = held
                }
            }
            if (flightT >= flightTotal) { flightSaid = true; flightEcho = ''; flightLive = false; commitDwell(); finishOver(); return }
            if (!flightSaid && flightEcho !== '' && flightT >= flightTotal - WHISPER_T) { flightSaid = true; flightKickT = KICK_T; AC.playTone(240, 0.08, 'triangle', 0.04) }
            let i = 0
            while (i < n - 1 && flightT >= flightBnd[i + 1]) i++
            if (i !== flightI) { flightI = i; flightKickT = KICK_T; AC.playTone(330 + i * 60, 0.06, 'triangle', 0.05) }
        }

        const startReplay = () => {
            replaySim = makeGame(sim.seed, sim.mode, sim.stage)   // #9585: the tape rode this rung — replay it honest (slice 20's law for the rig, the stage axis's own)
            // slice 115 — fresh lean carrier for the replayed line (dh starts
            // at the recorded spawn, not at the live run's last heading).
            delete carveBuf.carv; visCarve = 0
            wreckBuf.full = false; visWreck = 0; wreckBuf.spinSign = 0; wreckBuf.ret = 0; visNose = 0   // #3941 slice 118 — the tape re-runs its slams too, silent; #4989 — its own mirror sign, stamped at its own arm edge, and its own dash-back; #5037 — and its own nose load
            replaySim.phase = 'play'
            applyRig(replaySim, runRig)   // #3941 slice 20: the tape rode this rig — replay it honest
            replayIdx = Math.max(0, inputLog.length - REPLAY_MAX)
            replayAcc = 0
            replaySpeed = 1
            replayNear = inputLog.length < REPLAY_MIN   // #3374 — the banner tells the truth
            orbitOn = false; orbitA = 0.6
            replayMode = true
            screenRef.current = 'replay'
            setScreen('replay')
            camCut = 1   // hard cut into the replay cam
            AC.playSweep(900, 300, 0.25, 'triangle', 0.08)
            AC.playTone(220, 0.1, 'square', 0.05)
        }

        const checkEnd = () => {
            if (sim.phase !== 'over') return
            clearPending()   // #3470: a finished line is a record, not a waiting one
            if (attractMode) { toAttract(); return }
            if (screenRef.current === 'over' || screenRef.current === 'flight' || replayMode) return
            pendingResult = { score: sim.score, won: sim.won, goals: { ...sim.goalsDone }, best: sim.stats.bestChain, allTime: false, recap: recapSummary(recap), saveCnt: sim.saveCnt, ...((j) => ({ gems: j.gems, gemTotal: j.gemTotal, gemsAll: j.gemsAll, secret: j.secret, chal: j.chal, stage: j.stage, stageClear: j.stageClear, spotDone: j.spotDone, spotPts: j.spotPts }))(stateOf(sim)) }
            // #3941 slice 16 — gems you grabbed are yours for good: banked once,
            // at the tick the run ends. checkEnd is the sim's single finisher and
            // attract lines returned above, so the bots never shop; a bail keeps
            // what it collected. The over card prints the number that landed.
            // #3941 slice 187 — THE FLOW PAYS: the run's flow tier banks a
            // gem gift into the wallet ALONGSIDE the collected gems. The gift
            // rides the WALLET, never the score — flow's gauge becomes a gift
            // (#3406: momentum pays), and the witness refs / score pins are
            // untouched by construction. COLD pays silence; the gift is the one
            // byte flowRead already spoke, read here off the tracked tier.
            // #3941 slice 188 — THE FLOW KEEPS: the gift reads the tier the run
            // KEPT (held ≥ FLOW_KEEP_AT ticks), not the tier it touched — the
            // peak stays the chip's truth, the payment follows the ride.
            // #3941 slice 189 — THE KEEP BONUS: the kept tier's OWN duration
            // compounds on top — every extra full second past the first pays the
            // tier's bonus, to the law's cap. The verdict never moves; the gift
            // banks table + bonus in the SAME one call.
            const flowKeptTierN = flowKeptTier(flowHolds)
            const flowBonusN = flowKeepBonus(flowHolds, flowKeptTierN)
            const flowGiftN = flowGift(flowKeptTierN) + flowBonusN
            pendingResult.flowGift = flowGiftN
            pendingResult.flowPeakTier = flowPeakTier
            pendingResult.flowKeptTier = flowKeptTierN
            pendingResult.flowKeepBonus = flowBonusN
            const gb = bankGems(shop, pendingResult.gems + flowGiftN)
            if (gb.added > 0) { shop = gb.shop; persistShop(); setShopV({ ...shop }) }
            pendingResult.gemBank = gb.added
            // #9542 — the career ledger banks where the wallet banks: the run's
            // own counts join the book at the one finisher (attract lines return
            // above, so the bots never bank). tricks/grinds are sums across the
            // career; bestChain is the max — a chain is a peak, never a total.
            ledger = { v: 1, tricks: ledger.tricks + sim.stats.tricks, grinds: ledger.grinds + sim.stats.grinds, bestChain: Math.max(ledger.bestChain, sim.stats.bestChain) }
            persistLedger(); setLedgerV({ ...ledger })
            // #3941 slice 190 — THE WALLET TELLS: the cap stops eating in
            // silence. gemLost is the honest difference between what this run
            // asked to bank (gems + gift, the SAME number bankGems just read)
            // and what landed — the card names it, and a loss > 0 is exactly
            // "the till ended at the cap", so the line's "SHOP FULL" is true
            // by construction. The cap law itself (999) is untouched.
            pendingResult.gemLost = capLoss(pendingResult.gems + flowGiftN, gb.added)
            // #3941 slice 192 — THE GIFT LANDS: the banked gift gets its own
            // voice. The flow CALL (slice 186) rises to ANNOUNCE a tier in the
            // run; the gift LANDS at the till at run end and answers with the
            // same shelf resolved DOWN — the payment's own cadence, per kept
            // tier (giftLand's table, the call's pair reversed). COLD never
            // speaks twice over: the gate IS the gift (flowGiftN > 0), and
            // giftLand answers tier 0 null. The economy never hears this —
            // the tone rides the moment, never the wallet.
            if (flowGiftN > 0) {
                const gl = giftLand(flowKeptTierN)
                if (gl) { AC.playTone(gl.f1, 0.08, 'triangle', 0.05); AC.playTone(gl.f2, 0.16, 'triangle', 0.045, 0.07) }
            }
            // #3941 slice 6 — race card: rival facts as of the tick the run
            // ended (its score freezes when its own line finishes — both numbers
            // are what the chip showed, read = commit #3233).
            if (ghostSim) {
                pendingResult.rival = { score: ghostSim.score, letters: Object.keys(ghostSim.letters).length, src: ghostSrc, allTick: ghostAllTick }
                pendingResult.playerAllTick = playerAllTick
                pendingResult.verdict = raceVerdict(
                    { score: sim.score, letters: Object.keys(sim.letters).length, allTick: playerAllTick },
                    pendingResult.rival)
                lastRace = { ...pendingResult.rival, pAllTick: playerAllTick, verdict: pendingResult.verdict }
            }
            // #3374: every finished player run folds into the session best —
            // and when it *is* the best, the cabinet banks its seed + pad log so
            // the attract loop can re-ride it. (The log is the whole line: pads
            // are absolute from the run start, so re-sim needs all of it.)
            const lettersGot = Object.keys(sim.letters).length
            const cand = { score: sim.score, letters: lettersGot, won: !!sim.won }
            const prevBest = bestLine
            bestLine = betterLine(prevBest, cand)
            if (bestLine !== prevBest) {
                setBest(bestLine)
                // Only a full-window line earns the attract loop — a 1 s bail
                // replayed back-to-back behind the title would flicker, not
                // demo. The near-miss already taught its lesson on the replay
                // screen that followed the run itself.
                if (inputLog.length >= REPLAY_MIN) {
                    bestSeed = sim.seed
                    bestLog = inputLog.slice()
                    bestStage = sim.stage   // #3941 slice 7: the ghost re-lives the record on its own rung
                    bestRig = { ...sim.rig }   // #9561: the rig rides the wire — sim.rig is the truth the run wore (a resumed run's rig restored from its pack), copied so neither the bank nor the session best can be mutated after the fact
                    attractIdx = 0
                    // #3381: this visit just skated the best line, so the
                    // ALL-TIME marker waits for a later load. If the line also
                    // strictly beats the stored record it overwrites the store
                    // (survives the page) and earns the over-card badge.
                    allTimeV = false
                    setAllTime(false)
                    const storedRec = storedBank && { score: storedBank.score, letters: storedBank.letters, won: storedBank.won }
                    if (beatsLine(storedRec, cand)) {
                        storedBank = { v: 1, seed: bestSeed, log: bestLog, score: cand.score, letters: cand.letters, won: cand.won, stage: bestStage, rig: bestRig }   // #9561: the rig rides the bank — the rival re-lives the record on the body it recorded on
                        try { window.localStorage.setItem(STORE_KEY, JSON.stringify(storedBank)) } catch { /* no storage — the session remembers anyway */ }
                        if (pendingResult) pendingResult.allTime = true
                    }
                }
            }
            // #3941 slice 75 — arm the recap flight from the ride record: the
            // letters this run banked, in bank order. recap.ridden IS that
            // order (sim truth, folded live); after a reload-resume the pre-
            // save banks never re-fire, so the sim's own key insertion order
            // (JS preserves string-key insertion, and pack/restore keep it)
            // tops up any bank the fold missed. The ≥2 worthiness gate lives in
            // finishOver, so a replay-less run and a finished replay both pass
            // through it exactly once.
            const ord = recap.ridden.filter((k) => sim.letters[k])
            for (const k of Object.keys(sim.letters)) if (!ord.includes(k)) ord.push(k)
            pendingFlight = recapPathAt(sim.seed, ord, habitEff(habitStore, Date.now()), dwellCredit(dwellStore))
            // #3941 slice 97: this ride COMPLETES a look at every word it flew —
            // bank them for the NEXT ride's familiarity. Past banks already sit
            // in the counts; this ride's banks land after arming, so a flight
            // reads yesterday's habit, never its own. #3941 slice 98: the bank
            // FOLDS faded history (spaced rehearsal — absence halves, a bank adds
            // exactly one to what survived) and stamps the fresh look; the retired
            // v1 generation leaves the store the moment the v2 one lands.
            habitBank(habitStore, pendingFlight.map((st) => st.word), Date.now())
            if (habitRetire) { try { window.localStorage.removeItem(HABIT_KEY_OLD) } catch { /* nothing to retire */ } habitRetire = false }
            // #3941 slice 103 — last census: the mirror counts the very object
            // this save just wrote, so the whisper's future number is this
            // store's true size, not a guess torn from its corpse.
            try { window.localStorage.setItem(HABIT_KEY, JSON.stringify(habitStore)); window.localStorage.setItem(CENSUS_H_KEY, JSON.stringify({ v: 1, n: Object.keys(habitStore).length })) } catch { /* no storage — the session remembers anyway */ }
            if (replayWorthy(inputLog.length, lettersGot)) startReplay()
            else finishOver()
        }

        const stepReplay = () => {
            if (!replaySim) { finishOver(); return }
            // half-speed while airborne — the classic slo-mo on airs
            // #3233 tail: F toggles 1×/2×/0.5× — presentation only, same words, same order
            replayAcc += (replaySim.air ? 0.5 : 1) * replaySpeed
            while (replayAcc >= 1 && replayIdx < inputLog.length) {
                replayAcc -= 1
                // #4989 — the replay mirrors its own slams: same pre-step capture,
                // same arm edge, its own clock (the log is the same log).
                const preFlipDir = replaySim.airTrick && replaySim.airTrick.flip ? (Math.sign(replaySim.airTrick.flipDir) || 1) : 0
                step(replaySim, unpackIn(inputLog[replayIdx++]))
                replaySim.events.length = 0
                // slice 115 — the replay leans too: the channel rides recorded
                // sim ticks (same law, own clock zero), never a frozen tilt from
                // the live run's last frame.
                visCarve = carveLean(carveBuf, replaySim, replaySim.tick / 60, carveGate(replaySim))
                const prevW = visWreck
                visWreck = wreckBoard(wreckBuf, replaySim)   // slice 118 — the replay clatters its own wreck, silent
                if (prevW === 0 && visWreck > 0) wreckBuf.spinSign = preFlipDir
                visNose = nollieNose(replaySim)   // #5037 — the replay loads its nose too: same law, same log
            }
            if (replayIdx >= inputLog.length) finishOver()
        }

        // #3941 slice 179 — THE POP CRUMBLES: the cabinet's OWN stall-edge
        // tracker, read = commit (the slice-157 idiom) — zero new sim state,
        // RUN_V stays 12. stallRiPrev179 holds the sim's OWN stall index from
        // the last tick; stallSimPrev179 holds the sim object it was read off,
        // so a REPLACED sim (startGame / resumeInto / the harness reset / an
        // attract wrap) carries no stale edge: the self-heal inside simTick
        // re-binds and clears before any transition can fire.
        let stallRiPrev179 = null, stallSimPrev179 = null

        const simTick = (inputOverride) => {
            // attract input: the banked best line if the session has one (#3374),
            // else the planner. The banked line plays back exactly as ridden and
            // WRAPS at its own end — how the run ended (bail, clock, or a QA
            // shortened clock) isn't in the pads, so the wrap is driven by the
            // log length, not by the sim noticing it is over.
            let bankedPad = null
            if (attractMode) {
                if (sharedMode && sharedLine) {
                    // #3381 deep link: ride the guest line once, exactly as it
                    // was skated. When it ends the plaza keeps its own memory
                    // (banked best, else the bot) without a reload — a shared
                    // line is a demo, not a loop; the host's record still rides
                    // after the guest finishes.
                    if (sharedIdx >= sharedLine.log.length) {
                        sharedMode = false
                        setSharedPts(null)
                        sim = makeGame(bestLog.length ? bestSeed : freshSeed(), 'run', bestLog.length ? bestStage : 0)   // #9585: the plaza's own memory re-rides on ITS rung — a stage-less memory rides rung 0, byte-identical
                        if (bestLog.length && bestRig) applyRig(sim, bestRig)   // #9571: the guest line ends — the plaza's own memory re-rides wearing ITS rig
                        sim.phase = 'play'; attractIdx = 0
                    } else bankedPad = unpackIn(sharedLine.log[sharedIdx++])
                } else if (bestLog.length) {
                    if (attractIdx >= bestLog.length) {
                        sim = makeGame(bestSeed, 'run', bestStage); if (bestRig) applyRig(sim, bestRig); sim.phase = 'play'; attractIdx = 0   // #9571: the wrap re-arm wears the banked line's rig — the re-ride IS the record, exactly as ridden; #9585: and its rung
                    }
                    bankedPad = unpackIn(bestLog[attractIdx++])
                }
            }
            const ti84 = PERF ? performance.now() : 0
            const input = inputOverride || (attractMode
                ? (bankedPad || (bot.thinks ? searchPad(sim, bot) : botPad(stateOf(sim), bot)))
                : pad())
            lastInputByBot = attractMode && !bankedPad && !inputOverride
            if (PERF && lastInputByBot && bot.thinks) {
                // the thinking bot's tick — a fired search shows up here as a
                // multi-ms spike (1 base + N candidates × hundreds of sim steps)
                const ds84 = performance.now() - ti84
                fSearch84 += ds84
                if (ds84 > 2) { PERF.searches++; if (ds84 > PERF.maxSearchMs) PERF.maxSearchMs = ds84 }
            }
            if (!attractMode && screenRef.current === 'play') inputLog.push(packIn(input))
            // #4989 — the mirror sign is read OFF THE PRE-STEP airTrick: bail()
            // nulls the trick in the same tick that slams, so the cabinet's tick
            // boundary is the only place the failed flip's direction still lives.
            const preFlipDir = sim.airTrick && sim.airTrick.flip ? (Math.sign(sim.airTrick.flipDir) || 1) : 0
            step(sim, input)
            // #3941 slice 115 — carve lean ON THE WORLD CLOCK: one heading
            // step per sim tick (t = tick/60, dt ≡ 1/60), so the rendered tilt
            // is a function of the input log — never of frame jitter (the
            // contract determinism leg re-runs a seed and demands equality).
            visCarve = carveLean(carveBuf, sim, sim.tick / 60, carveGate(sim))
            // #5655 slice 166 — AUTO-TUCK on the world clock, carve's sibling:
            // fast + straight on the ground folds the aero silhouette; the
            // speed gate × carve-free gate, eased per tick so the fold and the
            // unfold both breathe. A pure function of the tick sequence, like
            // every other channel the replay restores.
            const tuckWant = !sim.air && !sim.grind && !sim.manual && !sim.stall && sim.phase !== 'tumble'
                ? Math.min(1, Math.max(0, (sim.speed - TUCK_V0) / (TUCK_V1 - TUCK_V0))) *
                  (1 - Math.min(1, Math.abs(visCarve) / TUCK_CARVE))
                : 0
            visTuck += (tuckWant - visTuck) * 0.1
            // #3941 slice 118 — bail WRECK stepped ON THE WORLD CLOCK (carve's
            // sibling): the board flies, lands, clatters and rests purely as a
            // function of the sim's own tumble countdown.
            const prevWreck = visWreck
            visWreck = wreckBoard(wreckBuf, sim)
            // #4989 — stamp the mirror sign ON THE ARM EDGE only (0 → slice 118's
            // fixed legacy tumble): a flip bail inherits sign(flipDir), a grind or
            // spin bail keeps the old look byte-exact.
            if (prevWreck === 0 && visWreck > 0) wreckBuf.spinSign = preFlipDir
            // #5037 — the NOSE LOADS: the nollie's flip-progress channel,
            // stepped on the world clock beside visWreck. Pure read of the
            // post-step airTrick (read = commit), so it rides attract, replays
            // and contract re-runs byte-exactly with the same log.
            visNose = nollieNose(sim)
            // #7780 — the push-kick, landing-squash and long-crouch channels
            // ride the WORLD clock (the same discipline as carve/tuck/wreck/nose
            // above): pure functions of the tick sequence, so a harness
            // recording is a pure function of (seed, pads) and the draw pass
            // only reads them. Same gates as the cabinet's push sfx and the ↓
            // rules — read = commit.
            const pushGate7780 = screenRef.current === 'play' && input.b && !sim.air && !sim.grind
                && !sim.manual && Math.abs(sim.lastSlope) < 0.18 && sim.speed < PUSH_CAP
            visPush = pushGate7780 ? Math.min(1, visPush + DT * 11) : Math.max(0, visPush - DT * 4)
            if (visSquash > 0) visSquash = Math.max(0, visSquash - DT)
            // #10563 — the rider grammar rides the same world clock. The pop
            // stamps ONCE per flight, at air entry while the board still rises
            // (a drop off a lip is a fall, not a pop), and decays at 6/s so
            // the extension reads as a kick (~180 ms). The deck decays from
            // its land: stamp at 5/s (~200 ms). The glean charges while the
            // board slides (6/s — full lean inside 170 ms, carrying the rail
            // side) and eases out at 5/s once the board is off the steel.
            const airRise10563 = !prevAir && sim.air && sim.vy > 0
            prevAir = sim.air
            if (airRise10563) visPop = 1
            else if (visPop > 0) visPop = Math.max(0, visPop - DT * 6)
            if (visDeck > 0) visDeck = Math.max(0, visDeck - DT * 5)
            if (sim.grind) { visGlean = Math.min(1, visGlean + DT * 6); gleanSide = sim.grind.side || 0 }
            else if (visGlean > 0) visGlean = Math.max(0, visGlean - DT * 5)
            const crouchGateT = screenRef.current === 'play' && input.down && !sim.air && !sim.grind
                && !sim.manual && !sim.stall && Math.abs(sim.lastSlope) < 0.18 && sim.speed >= CROUCH_MIN
            // #3941 slice 140 — RAIL ABSORB: the sim's grind stomp flag (↓ held,
            // off-manual, off-nollie — the same gate the toll trusts) keeps the
            // tuck channel charged ON the rail. Read = commit — the flag is the sim's own.
            const stompGateT = screenRef.current === 'play' && input.down && !!sim.grind && sim.grind.stomp === 1
            visCrouch = (crouchGateT || stompGateT) ? Math.min(1, visCrouch + DT * 9) : Math.max(0, visCrouch - DT * 5)
            // clack: the deck knocks concrete on each of its two hops — a wood
            // bark (short noise) over a low knock. Attract ducks like every
            // other street voice; the replay path never reaches this line.
            const vsW = attractMode ? ATTRACT_SFX : 1
            // #3941 slice 147 — the clacks ride the stretched flight: the concrete
            // arrives when the STRETCHED first hop lands (WRECK_T·sc·(1−WRECK_LAND)
            // of the sim's own countdown left), so wood-bark and knock stay locked to
            // the visual hops on a premium fall. sc 1 (fallRk 0) is slice 118 byte-exact.
            const wsc = 1 + (sim.fallRk || 0) / 100
            const CLACK1 = WRECK_T * wsc * (1 - WRECK_LAND), CLACK2 = CLACK1 - WRECK_T2 * wsc
            if (visWreck > 0 && prevWreck > CLACK1 && visWreck <= CLACK1) { audioController.playNoise(0.05, 0.16 * vsW); audioController.playTone(190, 0.05, 'square', 0.1 * vsW) }
            else if (visWreck > 0 && prevWreck > CLACK2 && visWreck <= CLACK2) { audioController.playNoise(0.04, 0.09 * vsW); audioController.playTone(220, 0.04, 'square', 0.055 * vsW) }
            // #3941 slice 9: fold ONLY this tick's fresh words — tickEvents
            // accumulates until the rAF frame drains it, so folding the shared
            // array would re-fold earlier ticks on every tick after the first
            // (hook spam and sub-60 fps both; the card must never over-promise).
            const fresh = sim.events.splice(0, sim.events.length)
            tickEvents.push(...fresh)
            // #3941 slice 9 (#4018) — the tape rolls only for the player's own
            // live run: attract demos, replays and the ghost never write it.
            // lastAir is stamped the same tick bigair/megair fires (sim.js).
            if (!attractMode && screenRef.current === 'play') foldRecap(recap, fresh, sim.lastAir)
            // #3941 slice 170 — THE PARK REMEMBERS: the SAME fresh words that
            // fold the tape paint this run's wear — grind lines, landings,
            // stalls, bails — into the concrete under the board. The
            // rival-ghost discipline holds: attract demos, replays and the
            // chase never write the slate, and every new line wipes it first
            // (startGame / resumeInto / the harness reset). Zero new sim
            // state — RUN_V stays 12 — and the blit rides only changed ticks.
            if (!attractMode && screenRef.current === 'play' && wearFromEvents(wear, fresh, { x: sim.x, z: sim.z, grind: !!sim.grind, manual: !!sim.manual })) wearBlit(wear)
            // #3941 slice 172 — THE STEEL REMEMBERS: the SAME fresh words that
            // fold the tape and paint the concrete also polish the steel — every
            // ring of rail the board ground this tick brightens. The feed's one
            // new byte is the sim's OWN latch index (sim.grind.ri). Same gate,
            // same discipline: attract demos, replays and the chase never write,
            // and every new line wipes the slate (startGame / resumeInto / the
            // harness reset). Zero new sim state — RUN_V stays 12.
            // #3941 slice 173 — THE LIP REMEMBERS THE TAIL: the feed gains the
            // sim's OWN hold index beside the latch's (sim.stall.ri) — a held
            // stall stamps the ring under the tail; `rail` stays grind-only, so
            // the line law never sees a hold and the anchor can never jump the
            // lip snap. Zero new sim state — RUN_V stays 12.
            // #3941 slice 175 — THE FREEZE REMEMBERS THE FIGHT: the feed gains
            // the sim's OWN live danger tell beside the hold's index — while a
            // stall is held, struggle = sim.tell (0..100, slice 149's meter:
            // how close × how expensive), and the held stall's dot deepens
            // with the fight. Read, never stored — zero new sim state, RUN_V
            // stays 12, and the autopilot never stalls, so the attract and
            // graded lines are provably unchanged.
            if (!attractMode && screenRef.current === 'play' && polishFromEvents(polish, fresh, { x: sim.x, z: sim.z, rail: sim.grind ? sim.grind.ri : null, stallRail: sim.stall ? sim.stall.ri : null, struggle: sim.stall ? sim.tell : 0 })) polishLayer.refresh(polish)
            // #3941 slice 198 — THE PARK HOLDS WATER: the board's OWN fresh
            // facts feed the puddle law. When the rider crosses a named basin
            // fast enough — playing, on the ground — the water throws: one low
            // fan off the spray pool, one ripple ring, one lowpassed splash
            // voice. Gated exactly like every feed above: the player's OWN
            // live run on the play screen — attract demos, replays and the
            // chase never throw it. The cooldown rides the world clock
            // (puddleTick below), so a pause holds the water mid-crossing.
            // Zero new sim state — RUN_V stays 12.
            if (!attractMode && screenRef.current === 'play') {
                const hit198 = puddleSplash(puddles, { x: sim.x, z: sim.z, speed: sim.speed, air: !!sim.air, grind: !!sim.grind, manual: !!sim.manual, stall: !!sim.stall, phase: sim.phase })
                if (hit198) {
                    puddleCounts198[hit198.puddle.id] += 1
                    const hx198 = Math.cos(sim.heading), hz198 = Math.sin(sim.heading)
                    splash(fx.spray, sim.x, sim.y + 0.02, sim.z, hx198, hz198, Math.min(3, sim.speed * 0.25))
                    ripples.spawn(sim.x, sim.y, sim.z)
                    AC.playFilteredNoise(0.22, 0.028, 640 + Math.random() * 320)
                }
            }
            // #3941 slice 179 — THE PARK LETS GO, at the pop: the stall's mark
            // STAYS on the lip (slice 177's law — the mark never blinks), but
            // the moment the hold RELEASES the steel throws one parting burst:
            // the pop's own spark hue (steelOf of the held rail, read = commit)
            // off the lip point. The sim's stall branch returns BEFORE
            // integrating, so sim.y on the pop tick IS the lip height — the
            // burst sits exactly where the freeze was. Deck steel answers with
            // its cold grit (STEEL_DUST.deck — the slice-142 stone lip's own
            // byte); coping and rail ring sparks alone. The burst pool's base
            // is gem green, so the tint is mandatory (slice-143 discipline).
            // Gated like every feed: the player's OWN live run on the play
            // screen — attract demos, replays and the chase never throw it.
            // Self-heal first: a replaced sim carries no stale edge.
            if (sim !== stallSimPrev179) { stallSimPrev179 = sim; stallRiPrev179 = null }
            const stallRi179 = sim.stall ? sim.stall.ri : null
            if (stallRiPrev179 !== null && stallRi179 === null && !attractMode && screenRef.current === 'play') {
                const steelK179 = RAILS[stallRiPrev179] ? steelOf(RAILS[stallRiPrev179]) : 'rail'
                burst(fx.burst, sim.x, sim.y, sim.z, 14, steelSpark(steelK179))
                if (steelK179 === 'deck') emit(fx.dust, sim.x, sim.y + 0.02, sim.z, 0, 0, 0.7, STEEL_DUST.deck)
            }
            stallRiPrev179 = stallRi179
            // #3941 slice 13: pump lives in the input — the bot holding B on a
            // real slope (the live predicate, slope > 0.18) demonstrates it.
            if (lastInputByBot && input.b && sim.phase === 'play' && stateOf(sim).slope > 0.18) { demoMark('pump'); loopSeen.pump = 1 }
            // #3941 slice 30: every taught loop really kicks its stalled flats
            // (slice 29's planner press) — the push earns its card word the same
            // pad-poll way pump does, on the flat twin of the live gate: B held,
            // grounded, off-manual, |slope| < 0.18, below the kick's cap.
            if (lastInputByBot && input.b && sim.phase === 'play' && !sim.air && !sim.grind && !sim.manual
                && Math.abs(stateOf(sim).slope) < 0.18 && sim.speed < PUSH_CAP) { demoMark('push'); loopSeen.push = 1 }
            // #4080 slice 15: the RAIL loop really rides the plaza rail — the
            // same pad-poll predicate the live verb earns on (a held B ON the
            // rail, never a bare latch), observed on the bot's own input. The
            // sim's RAW field is `grind` (stateOf renames it to `grinding` —
            // reading stateOf's name off the sim was the dead 2026-11-29 chip).
            if (lastInputByBot && input.b && sim.grind) { demoMark('grind'); loopSeen.grind = 1 }
            // #3941 slice 13: the demo's clocks ride WORLD time (one DT per
            // tick), never rAF frames — a catch-up frame would starve the grab
            // gate and shorten the readability floor on slow displays.
            // #3941 slice 133 — the RUNG loop teaches too: its clocks must
            // ride the same world time as the taught loops (lit/floor/mercy).
            if (lastInputByBot && (attractV === 0 || attractV === 2 || attractV === 4 || attractV === 5 || attractV === 11) && coachFlags.started !== 1) {
                demoAirT = sim.air ? demoAirT + DT : 0
                demoT += DT
                if (demoId) demoLit[demoId] = (demoLit[demoId] || 0) + DT
            }
            // #3941 slice 153 — the hunt's approach names its coping BEFORE
            // the bite, and the ladder gets a title card: while the DARE loop
            // seeks (style 12, board not yet on steel) the corner chip carries
            // the target's name; huntBitten latches the tick the board bites
            // the deckedge (re-armed when the ladder leaves the style). The
            // card arms on the style's edge and rides WORLD time like the demo
            // clocks above — a catch-up frame would starve it.
            if (attractMode && attractV === 12 && huntPrevV !== 12) huntCardT = 3.5
            huntPrevV = attractV
            if (attractV === 12) { if (sim.grind) huntBitten = true } else huntBitten = false
            if (huntCardT > 0) huntCardT = Math.max(0, huntCardT - DT)
            // #5697 slice 170 — the ceremony's clocks ride WORLD time like the
            // hunt card's: the card fades, the flare dies, and the capstone's
            // second gold wave falls at 0.9 s — the first burst still hanging
            // in the air when the second one answers it.
            if (crownT > 0) {
                crownT = Math.max(0, crownT - DT)
                if (crownWave && crownT <= 0.9) {
                    crownWave = 0
                    burst(fx.burst, sim.x, sim.y + 0.8, sim.z, 44, 0xffe28a)
                    camCut = Math.max(camCut, 0.45)
                }
                if (crownT === 0) crownTop = false
            }
            // #3941 slice 7 — a crowned tour unlocks the next rung the moment
            // it lands (the ladder survives the page; run mode is where the
            // sim emits `stage:<n>:clear` at all).
            // #3941 slice 169 — THE PARK IS YOURS: the top rung's crown is the
            // one crown with no next. The FIRST flip persists the done bit and
            // the park answers with its biggest voice — the chal:done sting
            // lands first (the sound loop owns it), the fanfare rises over it:
            // C-E-G-C arpeggio, held C-major chord, the kiss's own C8 octave
            // answer. A replayed capstone keeps the sting; the bit never
            // re-cuts (ladderDoneRef is the once, exactly like spotDone's).
            for (const e of tickEvents) {
                if (e.startsWith('stage:') && e.endsWith(':clear')) {
                    const n = Number.parseInt(e.slice(6, -6), 10)
                    if (Number.isInteger(n)) {
                        unlockStage(Math.min(n + 1, STAGES.length - 1))
                        // #5697 slice 170 — THE CEREMONY: the park answers its
                        // own crown with a FACE. Presentation only — the sim
                        // already said its piece (unlock + sting + fanfare);
                        // this is the answer: gold at the rider, the camera's
                        // punch, the letters' heartbeat, the sun's flare, the
                        // card that names it. Live runs only: attract never
                        // crowns, and a replay re-reads a line the player
                        // already saw crowned — the ceremony is for the tick.
                        if (screenRef.current === 'play' && !attractMode && !replayMode) {
                            const top = n === STAGES.length - 1
                            crownTop = top
                            crownT = top ? 5.2 : 3.2
                            crownWave = top ? 1 : 0
                            camCut = Math.max(camCut, top ? 1 : 0.7)
                            sunFlare = top ? 1.35 : 0.9
                            burst(fx.burst, sim.x, sim.y + 0.6, sim.z, top ? 56 : 30, 0xffd35e)
                            const card = hud.crown.current
                            if (card) {
                                card.querySelector('[data-q="crown-title"]').textContent = top
                                    ? '★ THE PARK IS YOURS ★'
                                    : `RUNG ${n + 1} CLEARED — ${STAGES[n].name} ✓`
                                card.querySelector('[data-q="crown-sub"]').textContent = top
                                    // #7814 slice 2 — the top rung is the ladder's
                                    // end, not the plaza's: the EAST branch hangs
                                    // past the crown, so the ceremony speaks for
                                    // every branch, never for one card's name.
                                    ? 'EVERY RUNG CROWNED · THE LADDER IS YOURS'
                                    : `${STAGES[n].short} TOUR · ${STAGES[Math.min(n + 1, STAGES.length - 1)].name} NEXT`
                            }
                        }
                        if (n === STAGES.length - 1 && !ladderDoneRef.current) {
                            ladderDoneRef.current = true
                            setLadderDone(true)
                            try { window.localStorage.setItem(STAGES_KEY, packStages(unlockedRef.current, true)) } catch { /* this visit still knows */ }
                            ;[523, 659, 784, 1046].forEach((f, i) => AC.playTone(f, 0.12, 'square', 0.09, 0.45 + i * 0.1))
                            ;[1046, 1318, 1568, 2093].forEach((f, i) => AC.playTone(f, 0.5, 'triangle', 0.07, 0.9 + i * 0.02))
                            AC.playTone(4186, 0.35, 'sine', 0.06, 1.1)
                            AC.playSweep(523, 2093, 0.7, 'triangle', 0.05, null, 0.9)
                        }
                    }
                }
            }
            // rival ghost (#3941 slice 6): the chase ticks with the same clock —
            // second sim, second rng, events drained silent. Observed BEFORE
            // checkEnd so the race card carries the full end-tick facts. The
            // run clock and every end law stay the player's alone.
            if (ghostSim && !attractMode && screenRef.current === 'play') {
                const tg84 = PERF ? performance.now() : 0
                if (!ghostSim.done && ghostIdx < ghostLog.length) {
                    step(ghostSim, unpackIn(ghostLog[ghostIdx++])); ghostSim.events.length = 0
                    if (ghostAllTick === null && Object.keys(ghostSim.letters).length === 5) ghostAllTick = ghostSim.tick
                }
                if (playerAllTick === null && Object.keys(sim.letters).length === 5) playerAllTick = sim.tick
                if (PERF) fGhost84 += performance.now() - tg84
            }
            checkEnd()
            // #3470 waiting line — every 2 s of live skating leaves a fresh
            // copy in the store, so closing the tab loses at most one lap.
            if (screenRef.current === 'play' && ++saveCd >= 120) {
                saveCd = 0
                if (PERF) { const ts84 = performance.now(); savePending(); PERF.saveMs += performance.now() - ts84; PERF.saves++ }
                else savePending()
            }
            // bed scheduling rides the same fixed step — paused screens and the
            // over screen never reach simTick with a live board, so it stops itself
            if (++bedT % STEP === 0 && (screenRef.current === 'play' || screenRef.current === 'attract')) {
                // #5655 slice 166 — bed dynamics: the groove swells with the live
                // chain and speed; a bail drops it into the pocket (BED_DROP) and
                // it climbs back over the tumble as the recovery progress runs.
                const r = sim.phase === 'tumble' ? 1 - Math.min(1, sim.bailT / WRECK_T) : 1
                // #3941 slice 186 — the flow lift: while a tier holds, the groove
                // sits above its cruise gain (FLOW_BED's step, multiplying the
                // swell — bedSwell's ceiling still rules). Attract rides the calm
                // bed (the lobby never swells), replay rides none (the frozen sim
                // answers tier 0 by the phase gate anyway). Tier 0 is byte-identical.
                bedGain = (attractMode ? 0.6 : 1) * bedSwell(sim.chain.length, sim.speed) * bedDrop(r) * (attractMode || replayMode ? 1 : flowBed(flowRead(sim).tier))
                // scout round 8 — the bed reads the park: a run rides its own
                // stage's park, the lobby previews the picked card's (the ear
                // answers for the park the eye is already showing). Junk stages
                // clamp to 0 = PLAZA = the shipped groove, so stage 0 and every
                // pinned drive keep their byte-identical voice.
                const bedParkKey = STAGES[clampStage(attractMode ? stageSelRef.current : sim.stage)].park
                for (const n of bedVoices(bedT / STEP, bedParkKey)) {
                    if (n.hat) AC.playNoise(n.d, n.g * bedGain)
                    else AC.playTone(n.f, n.d, n.type, n.g * bedGain)
                }
            }
        }

        // #3941 slice 109 — RENDER-ANCHORED projections for the motion audit
        // (shadowcrawl). Slice 108's FH4 trail: feet()/rigBody() projected LIVE
        // matrices while readPixels sees the last RENDERED frame — mid-pullback
        // the live view sits ahead of the drawn one, and the masks landed a
        // flow-shift in front of the rider they claim to mask (grab-leg desk
        // dump: silhouette collapse, drop 0%). The fix is a stamp: right after
        // renderer.render, camera.matrixWorldInverse and the animated rig's bone
        // chains are EXACTLY the matrices that produced the pixels, so the
        // projections computed there are pixel-true to the frame the readback
        // sees. The DEV hooks hand back the stamp, not a fresh live projection.
        // DEV-only stamping: production never pays for it.
        const RENDER_STAMP = { feet: null, rig: null, letters: null }
        // #3941 slice 111 — the heading arg: during a replay the RENDERED rider
        // is replaySim while `sim` sits frozen in 'over' (rig.deck follows the
        // animated actor, but the lateral half-width point must rotate about the
        // ACTOR'S heading — the frozen live one would tilt the column off the
        // drawn board). The stamp passes the actor; the hook's direct-call
        // fallback keeps the live sim, which is the actor whenever no replay runs.
        const projectFeet = (h = sim.heading) => {
            const fa = new THREE.Vector3(), fb = new THREE.Vector3(), fc = new THREE.Vector3()
            rig.deck.getWorldPosition(fa)
            fb.copy(fa); fb.y += 1.16
            fc.copy(fa); fc.x += -Math.sin(h) * 0.50; fc.z += Math.cos(h) * 0.50
            fa.project(camera); fb.project(camera); fc.project(camera)
            // #3941 slice 110 — horizon line for the audit: the action cam
            // flattens in air and the sky enters the leak window; distant sky
            // is NOT matched by the ground-referenced flow/warp (the camera
            // turns, the ground slides — the sky translates differently), so
            // cloud edges read as motion at any rider mask. The leak claim is
            // rider-vs-ground: the audit clips its window at the horizon.
            // eye + horizontal-forward·600 projects to the horizon line.
            const hd = new THREE.Vector3()
            camera.getWorldDirection(hd); hd.y = 0
            const hy = hd.lengthSq() < 1e-8 ? 2 : (() => {
                hd.normalize().multiplyScalar(600).add(camera.position)
                hd.project(camera); return hd.y
            })()
            return { dx: Math.round(fa.x * 1000) / 1000, dy: Math.round(fa.y * 1000) / 1000,
                cy: Math.round(fb.y * 1000) / 1000, hw: Math.round(Math.abs(fc.x - fa.x) * 1000) / 1000,
                // slice 109 — the lens this frame was drawn through: the audit's
                // similarity aligner undoes the pullback's scale between pairs.
                fov: Math.round(camera.fov * 10) / 10,
                horizon: Math.round(hy * 1000) / 1000,
                on: fa.z > -1 && fa.z < 1 }
        }
        // #3941 slice 110 — SKINNED-BOUNDS limb tips (STATE: "derive tips along
        // the live bone-chain, not fixed local offsets"). Slice 108's capsule ends
        // rode HAND_LEN 0.135 arm-bone ±x and shoe −0.16 guesses; the GLB says the
        // drawn limbs are longer (rest arm tip bone-local ±(0.290,−0.055,0.030),
        // |d|≈0.297, arm verts weighted 100% to their bone; leg tip (−0.053,
        // −0.176,+0.131)), and the desk dump (#4870) shows the drawn forearm
        // reaching past the capsule end — grab leak ran sil ≡ col, drop 0%.
        // So the tips come from the skinned vertices themselves: per vertex the
        // GPU's exact blend (meshWorld · bindMatrixInverse · Σ w·bone·boneInverse ·
        // bindMatrix · v) at THIS rendered frame, argmax distance from the joint
        // origin = fingertip / sole. Feet also take the welded shoe's rigid corners
        // (weldBoots turns the shoe independently of the leg bone; corners ride
        // shoe.matrixWorld exactly). Vertex sets cache per hero — the per-frame
        // cost is ~500 blends, DEV-only. Old guessed offsets stay as fallback.
        const SKIN = { hero: null, sets: null, kickY: null }
        const skinSets = () => {
            const hero = rig.hero
            if (!hero) return null
            if (SKIN.hero === hero) return SKIN.sets
            const sets = { head: [], 'arm-left': [], 'arm-right': [], 'leg-left': [], 'leg-right': [] }
            hero.model.traverse((o) => {
                if (!o.isSkinnedMesh || !o.skeleton) return
                const pos = o.geometry.attributes.position
                const si = o.geometry.attributes.skinIndex
                const sw = o.geometry.attributes.skinWeight
                if (!pos || !si || !sw) return
                for (let v = 0; v < pos.count; v++) {
                    let bi = -1, bw = 0
                    for (let k = 0; k < 4; k++) { const wj = sw.getComponent(v, k); if (wj > bw) { bw = wj; bi = si.getComponent(v, k) } }
                    const bone = o.skeleton.bones[bi]
                    if (!bone || !(bone.name in sets) || bw <= 0.4) continue
                    const js = []
                    for (let k = 0; k < 4; k++) {
                        const wj = sw.getComponent(v, k)
                        if (wj <= 0.01) continue
                        const jn = si.getComponent(v, k)
                        if (o.skeleton.bones[jn]) js.push({ w: wj, b: o.skeleton.bones[jn], inv: o.skeleton.boneInverses[jn] })
                    }
                    sets[bone.name].push({
                        p: new THREE.Vector3(pos.getX(v), pos.getY(v), pos.getZ(v)).applyMatrix4(o.bindMatrix),
                        mesh: o, js,
                    })
                }
            })
            for (const k of Object.keys(sets)) {
                const L = sets[k]
                if (L.length > 96) sets[k] = L.filter((_, i) => i % Math.ceil(L.length / 96) === 0)
            }
            // welded shoes: rigid corners, exact through their own world matrix.
            // rig.heroShoes follows hero.legBones order (buildGear).
            const shoes = rig.heroShoes || []
            for (let i = 0; i < Math.min(shoes.length, 2); i++) {
                const sh = shoes[i]
                const box = (sh.geometry && sh.geometry.boundingBox) || (sh.geometry && (sh.geometry.computeBoundingBox(), sh.geometry.boundingBox))
                if (!box) continue
                for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
                    const c = new THREE.Vector3(sx * (sx > 0 ? box.max.x : box.min.x), sy * (sy > 0 ? box.max.y : box.min.y), sz * (sz > 0 ? box.max.z : box.min.z))
                    sets[i === 0 ? 'leg-left' : 'leg-right'].push({ corner: c, mesh: sh })
                }
            }
            const any = Object.values(sets).some((L) => L.length)
            SKIN.hero = hero; SKIN.sets = any ? sets : null
            return SKIN.sets
        }
        const TMPK1 = new THREE.Vector3(), TMPK2 = new THREE.Vector3(), TMPK4 = new THREE.Matrix4()
        // slice 112 — the GPU's exact blend for one cached skinned vertex at
        // THIS rendered frame; skinnedTip used to inline it (behaviour-identical
        // refactor — the desk's red proof names the blend it rides).
        const skinnedWorld = (it, out) => {
            if (it.corner) return out.copy(it.corner).applyMatrix4(it.mesh.matrixWorld)
            out.set(0, 0, 0)
            for (const jd of it.js) {
                TMPK2.copy(it.p).applyMatrix4(TMPK4.multiplyMatrices(jd.b.matrixWorld, jd.inv))
                out.addScaledVector(TMPK2, jd.w)
            }
            return out.applyMatrix4(it.mesh.bindMatrixInverse).applyMatrix4(it.mesh.matrixWorld)
        }
        // farthest skinned vertex of `boneName` from the joint's world origin
        const skinnedTip = (boneName, originW) => {
            const sets = skinSets()
            const L = sets && sets[boneName]
            if (!L || !L.length) return null
            let best = null, bd = -1
            for (const it of L) {
                skinnedWorld(it, TMPK1)
                const d = TMPK1.distanceToSquared(originW)
                if (d > bd) { bd = d; best = TMPK1.clone() }
            }
            return best
        }
        const projectRigBody = () => {
            const hero = rig.hero
            if (!hero) return { on: false, pts: null }
            const b = hero.bones
            const out = {}
            let ok = true
            const put = (key, vec) => {
                if (!ok) return
                vec.project(camera)
                if (!Number.isFinite(vec.x) || !Number.isFinite(vec.y) || vec.z <= -1 || vec.z >= 1) { ok = false; return }
                out[key] = [Math.round(vec.x * 1000) / 1000, Math.round(vec.y * 1000) / 1000]
            }
            const at = (bone, ox = 0, oy = 0, oz = 0) => bone.localToWorld(new THREE.Vector3(ox, oy, oz))
            try {
                put('hip', at(b.root))
                put('chest', at(b.torso))
                put('head', at(b.head))
                const headW = at(b.head)
                // slice 110 — crown from the skinned bounds too: the GLB hair spikes
                // reach ~0.36 m past the helmet line (dump rows above the cap).
                put('crown', skinnedTip('head', headW) || at(b.head, 0, 0.12, 0))
                const shL = at(b['arm-left']), shR = at(b['arm-right'])
                put('shL', shL); put('handL', skinnedTip('arm-left', shL) || at(b['arm-left'], 0.135, 0, 0.0024))
                put('shR', shR); put('handR', skinnedTip('arm-right', shR) || at(b['arm-right'], -0.135, 0, 0.0024))
                const hipL = at(b['leg-left']), hipR = at(b['leg-right'])
                put('hipL', hipL); put('kneeL', at(b['leg-left'], 0, -0.075, 0))
                put('footL', skinnedTip('leg-left', hipL) || at(b['leg-left'], 0, -0.16, 0.03))
                put('hipR', hipR); put('kneeR', at(b['leg-right'], 0, -0.075, 0))
                put('footR', skinnedTip('leg-right', hipR) || at(b['leg-right'], 0, -0.16, 0.03))
                // slice 110 — the deck's kick lifts ~0.135 at the tips (deckGeometry
                // KICK dy, deck.js units); measure once from the real geometry so
                // nose/tail sit on the DRAWN tip, not the mid-thickness line.
                if (SKIN.kickY === null) {
                    let ky = 0
                    rig.deck.traverse((o) => {
                        if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return
                        const p = o.geometry.attributes.position
                        for (let v = 0; v < p.count; v++) {
                            const lx = p.getX(v) + o.position.x
                            if (Math.abs(lx) > 0.35) ky = Math.max(ky, p.getY(v) + o.position.y)
                        }
                    })
                    SKIN.kickY = ky > 0.02 ? ky : 0
                }
                put('nose', at(rig.deck, 0.40, SKIN.kickY, 0))
                put('tail', at(rig.deck, -0.40, SKIN.kickY, 0))
            } catch { return { on: false, pts: null } }
            return { on: ok, pts: ok ? out : null }
        }
        // #3941 slice 109 — the gold SKATE letters are the leak counter's
        // worst neighbours: same palette as the hoodie, and they ride their
        // own parallax (floating 0.6 m up, closer camera line than the ground
        // the aligner fit) so no ground translation matches them. The audit
        // subtracts their footprints instead: each still-visible letter's
        // centre projected through THIS rendered frame, plus a screen-space
        // half-width measured by projecting a point one glyph-half (0.8 m)
        // along the camera's right axis — the honest projected size at the
        // glyph's own depth, not the rider's. Collected letters are hidden
        // meshes (sp.visible false) and drop out on their own.
        const projectLetters = () => {
            const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1)
            return letterObjs.map((o) => {
                if (!o.sp.visible) return null
                const c = o.sp.getWorldPosition(new THREE.Vector3())
                const p = c.clone().project(camera)
                if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || p.z <= -1 || p.z >= 1) return null
                const e = c.addScaledVector(up, 0.8).project(camera)
                const rr = Math.abs(e.y - p.y)
                return [Math.round(p.x * 1000) / 1000, Math.round(p.y * 1000) / 1000, Math.round(rr * 1000) / 1000]
            })
        }

        const frame = (now) => {
            if (!syncDraw84) raf = requestAnimationFrame(frame)   // #7780 — a contract draw must not start a second rAF chain
            const tf84 = PERF ? now : 0
            const gap84 = now - last   // UNCLAMPED — the truth the clamp hides (#4644)
            if (PERF && gap84 > PRES_CLAMP_MS) PERF.clamps++
            // #7799 — the hold decision moves to the top of the frame: the
            // lost-time ledger below must not count held frames (a paused
            // world is not a slow world). Same expression, same value — the
            // old home's comment travels with it.
            const hold84 = pausedRef.current || contractHoldsLoop()
            if (gap84 > 0 && gap84 < 2000) {     // multi-second gaps are tab suspensions, not play
                if (!qArmed) {
                    const fast = gap84 <= 20 ? 1 : 0
                    if (armFill === ARM_WIN) armFastN -= armRing[armHead]   // evict the oldest frame
                    else armFill++
                    armRing[armHead] = fast
                    armFastN += fast
                    armHead = (armHead + 1) % ARM_WIN
                    if (armFill === ARM_WIN && armFastN >= ARM_WIN * 0.8) qArmed = true
                }
                if (Q_ARM) qArmed = true
                // #7799 — THE LOST-TIME DOOR (reactive half): the clamp only
                // deletes world time on a frame over PRES_CLAMP_MS, and on the
                // play screen only — a boot hitch, the attract bot's search
                // spike or a held frame is not the player's run going slow.
                // Every deleted millisecond arms the rescue at once (no 60 Hz
                // demonstration required), and Q_LOST_STEP_MS of deleted time
                // steps the ladder down immediately: 40 consecutive slow
                // frames is 10 s of slow motion at 60 Hz and nearly 30 s in a
                // clamp storm — the rescue used to arrive after the symptom.
                if (!hold84 && screenRef.current === 'play' && gap84 > PRES_CLAMP_MS) {
                    const lost84 = gap84 - PRES_CLAMP_MS
                    qLost += lost84
                    qLostTotal += lost84
                    if (!qArmed) { qArmed = true; qLostArms++ }
                }
                qMiss = gap84 > 32 ? qMiss + 1 : 0
                if (qArmed && qStep < Q_MAX && (qMiss >= 40 || qLost >= Q_LOST_STEP_MS)) { qualityStepDown(); qMiss = 0 }
            }
            // #10829 — a NEGATIVE gap carries no world time: the headless
            // shell's first rAF timestamp can land behind the mount-time
            // `last`, and a negative raw84 drops acc into a time debt the
            // world repays only ~FIXED_DT/frame — and a contract hold freezes
            // the refill, so the debt survives every drive and the first tick
            // after release() lands ~2 s out, past the contract's poll budget
            // (tick 1 → 1). Kill it at the source — `last` steps back to
            // `now` — and the raw84 expression below keeps its pinned form.
            if (now < last) last = now
            const raw84 = Math.min(now - last, PRES_CLAMP_MS)
            // #7950 — THE WORLD-RATE LAW: nothing in the game shapes world
            // time. slow84 is the constant 1. The SPECIAL spell (#3941 slice 4)
            // used to halve the accumulator while it burned — Jon played a build
            // where it fired every ~13 s for ~6 s each ("the game slows down
            // intermittently … drops to 1/2–1/4 speed … almost every token"):
            // a third of an active run lived at ~0.45× tempo while the render
            // stayed at 60 fps. The spell keeps its whole identity — ×2 points
            // (the sim's pay()), the chip countdown, the warm tint, the
            // "SPECIAL! SCORE ×2" voice — and pays in MONEY, never in TIME.
            // Sim ticks, input logs, packs and pins are untouched: this constant
            // was already 1 on every frame without a burning spell, so no byte
            // of a run changes. (Slice 86's frozen-tape drag stays dead by
            // construction — the tape can no longer read a slow-mo at all.)
            const slow84 = 1
            // #3941 slice 86 (#4621 item 1): while the game is HELD (pause
            // overlay or a contract hold) the presentation waits WITH the world:
            // acc stops refilling and pdt84 is 0 — a lease card spends its
            // seconds on screen, never behind the overlay, and ticks84/
            // worldDt84/particles freeze exactly like the park. (Pre-pass the
            // sim clocks ran 3.2 s cards down to 0 while the player read the
            // pause menu — the asymmetry slice 84 left standing.)
            // (#7799 — hold84 is computed at the top of the frame now, so the
            // lost-time ledger can exclude held frames; same value, same laws.)
            viewSlow86 = slow84; viewHold86 = hold84
            acc += hold84 ? 0 : raw84 * slow84
            if (PERF && !hold84) PERF.accMs += raw84 * slow84
            last = now
            // #3941 slice 84 (#4617): presentation rides REAL time — the same
            // clamped delta, halved with the trick during special slow-mo, so
            // every card lands at its designed seconds at any frame rate.
            const pdt84 = hold84 ? 0 : presentationDelta(raw84, slow84)
            let ticks84 = 0
            while (acc >= FIXED_DT) {
                if (!pausedRef.current && !contractHoldsLoop()) {
                    const tt84 = PERF ? performance.now() : 0
                    ;(replayMode ? stepReplay() : simTick())
                    if (PERF) { const dt84 = performance.now() - tt84; fSim84 += dt84; if (dt84 > PERF.worstTickMs) PERF.worstTickMs = dt84 }
                    if (slipLeft > 0) slipLeft = Math.max(0, slipLeft - DT)   // #5840 — the scuff rides WORLD time: it freezes with the world on pause
                }
                acc -= FIXED_DT
                clock += DT
                ticks84++
            }
            // #3941 slice 178 — the roll bed rides the RENDER frame: it is
            // sustained, so its door laws (pause/hidden/contract hush, over/
            // menu/replay stop) must run every frame the loop turns — not
            // every sim tick, which pause and replay both withhold.
            rollFrame()
            // #3941 slice 179 — the slate's own frame: the dissolves ride the
            // RENDER frame's pdt84 (a pause or a hidden tab HOLDS them — the
            // slateFrame door), and the blit rides only changed ticks, the
            // slice-170/172 discipline one door up.
            if (slateFrame(pdt84)) { wearBlit(wear); polishLayer.refresh(polish) }
            // sim-bound presentation clocks (coach windows, sparks, the chase
            // ease) ride the world's own tempo — slice 13's one-DT-per-tick,
            // counted instead of spilling across the tick loop from here.
            const worldDt84 = ticks84 * DT
            const st = stateOf(sim)
            const rst = replayMode && replaySim ? stateOf(replaySim) : null
            const vst = rst || st                 // what the eye follows this frame
            const actor = replayMode && replaySim ? replaySim : sim

            // #7780 — THE FROZEN-FRAME DOOR: while the contract holds the loop,
            // a draw whose world did not move repaints NOTHING — the canvas keeps
            // the last frame the state earned. The sim hash + ghost tick + event
            // queue are the whole truth of what the eye can see; anything a
            // per-draw counter or a presentation ease would otherwise smuggle
            // into the picture dies here, so however many rAF frames the machine
            // spends between contract marks cannot leak into a recording.
            const keySim84 = replayMode && replaySim ? replaySim : sim
            const key84 = `${keySim84.tick}:${ghostSim ? ghostSim.tick : -1}:${hashState(keySim84)}`
            if (hold84 && ticks84 === 0 && pdt84 === 0 && tickEvents.length === 0 && key84 === lastKey84) return
            lastKey84 = key84

            // #12654 — the tier word's permission rides the landing's own wire:
            // the sim emits `airword` on a tier landing ONLY where the board was
            // over something (a proved gap, a performed plant, or ground that
            // changed level under it). The pay is never gated — the points, the
            // tape and the audio ride the `trick:` wire untouched — but the
            // corner stack's BIG AIR!/MEGA AIR! entries read this frame's batch:
            // a flat-to-flat ollie banks its air in silence. One pre-scan, one
            // read: the wire and the trick ride the SAME drain, so the batch is
            // the landing's whole voice.
            const airWordLit = tickEvents.includes('airword')

            // sounds (the replay runs silent — classic)
            for (const e of tickEvents) {
                // #7715 polish — the rim end pop (THE LONG LINE, #7703) drops the
                // rider off the pool's east lip into the bowl. The sim stamps
                // `s.lastRail` at the pop and clears it on land, so when the event
                // stream says `grind:end` with the rim still stamped, this descent
                // IS the plunge: arm its voice ahead of this frame's sound pass.
                if (e.startsWith('grind:end') && sim.lastRail === RIM_RI) plungePend = 2.5
                sound(e)
                // #3941 slice 11: doing the beat retires the lesson (coach)
                if (e === 'ollie') { markBeat('ollie'); demoMark('ollie'); loopSeen.ollie = 1 }
                else if (e === 'grab') { markBeat('grab'); demoMark('grab'); loopSeen.grab = 1 }
                else if (e.startsWith('bail')) {
                    loopSeen = {}   // a broken line re-signs from scratch (slice 25)
                    // #10563 — THE DUST SKIRT: the ground takes the rider with a
                    // flick of dust off the crash point, the premium the clock just
                    // paid setting its size — a plaza slam (fall:0) is a modest puff,
                    // a roof wash (fall:67) throws a full skirt. fallRk is stamped on
                    // the state before this event fires (sim.js bail()); the throw
                    // mirrors the landing idiom — dust kicked back along the heading —
                    // and rides the world clock, so the frozen-frame door holds: a
                    // re-fire throws nothing new. The kit save emits 'save' and stays
                    // clean — the helmet absorbs the slam whole.
                    const hxb = Math.cos(vst.heading), hzb = Math.sin(vst.heading)
                    const bpw = 0.7 + (vst.fallRk || 0) / 30
                    dust(fx.dust, vst.x, vst.y + 0.02, vst.z, -hxb, -hzb, bpw)
                }
                // #4080 item 4: a manual started — live retires its lesson, and
                // in the MANUAL loop the local just demonstrated the beat too.
                // (Grind earns its demo on the pad poll in simTick — the verb
                // is the HOLD, not the latch; #4080 slice 14/15.)
                else if (e === 'manual:start') { markBeat('manual'); demoMark('manual'); loopSeen.manual = 1 }
                // #3941 slice 24: the SPOT LINE pays in the attract — the beat
                // the sentence names. markBeat never fires there (its own gate);
                // demoMark is the pend the chip retires on.
                else if (e === 'spot:line') { markBeat('spot'); demoMark('spot'); loopSeen.spot = 1 }
                // #3941 slice 35: the plant pays at the clean landing — read =
                // commit, the chip retires on the payout, not the launch press.
                // No demoMark: no attract loop rides walls at plant slope, so
                // no loop may name it (slice 13's honesty law).
                else if (e === 'plant:paid') markBeat('plant')
                // #3941 slice 39: the manual's spin ask is demonstrated by the
                // ladder GROWING, not by the commit — read = commit: the chip
                // retires on `manual:extend` (the paid half-turn), never on the
                // 180 alone. No demoMark: no attract line ever extends (slice 38's
                // player-only proof), so no loop may name it (slice 13's honesty).
                else if (e === 'manual:extend') markBeat('manspin')
                // #3941 slice 45: the flip and its double demonstrate at the
                // BANK — the chips retire on the PAID flick names (plant:paid
                // doctrine), never on the kick press, which a bail can undo.
                // Slice 119 named the flick — the retire keys ride the new names
                // (Kickflip/Heelflip and their doubles) as well as the legacy
                // strings, so no held chip can strand on a renamed bank.
                // Slice 120 adds the nollie banks: the same flick, asked off
                // the nose, still retires the same lesson — the beat is the
                // paid flip, whichever foot took the load.
                // Slice 121 adds the halfcab banks: the same flick out of
                // switch, straightening the stance — the beat is still the
                // paid flip, whichever way the board was facing.
                // No demoMark: the attract never asks twice (slice 13's honesty
                // law stands).
                else if (e.startsWith('trick:Double Kickflip:') || e.startsWith('trick:Double Heelflip:') || e.startsWith('trick:Double Flip:')
                    || e.startsWith('trick:Nollie Double Kickflip:') || e.startsWith('trick:Nollie Double Heelflip:')
                    || e.startsWith('trick:Halfcab Double Kickflip:') || e.startsWith('trick:Halfcab Double Heelflip:')
                    || e.startsWith('trick:Halfcab Nollie Double Kickflip:') || e.startsWith('trick:Halfcab Nollie Double Heelflip:')) markBeat('dflip')
                else if (e.startsWith('trick:Kickflip:') || e.startsWith('trick:Heelflip:') || e.startsWith('trick:Flip:')
                    || e.startsWith('trick:Nollie Kickflip:') || e.startsWith('trick:Nollie Heelflip:')
                    || e.startsWith('trick:Halfcab Kickflip:') || e.startsWith('trick:Halfcab Heelflip:')
                    || e.startsWith('trick:Halfcab Nollie Kickflip:') || e.startsWith('trick:Halfcab Nollie Heelflip:')) markBeat('flip')
                // #3941 slice 132 — the rung lesson retires on the PAID rung: the
                // wire name IS the banked rung name (read = commit — Manual180…720
                // pay; the plain Manual carries no rung, so it teaches nothing and
                // retires nothing; a bail nulls the manual silently and the beat
                // re-arms at the next climb). Slice 133 opened the plate: the same
                // paid wire now also demoMarks — once the RUNG loop banks its climb,
                // the chip stays quiet for the visit (demoMark self-gates attract;
                // markBeat stays inert there — live retire and demo retire never
                // cross).
                else if (/^trick:Manual\d{3}:/.test(e)) { markBeat('rung'); demoMark('rung') }
                // #3941 slice 153 — the dare lesson retires on the PAID cash:
                // the `dare:` byte IS the money in the till (read = commit —
                // plant:paid doctrine), never on the hot tell that armed it.
                // No demoMark: no attract loop rides above the warn line (the
                // plaza never arms a dare), so no loop may name it (slice 13's
                // honesty law). An unpaid death (slam, kit save) speaks no
                // byte — the beat stays unburned and re-arms at the next ride.
                // #5517 slice-153 backlog — the BITE lesson (the tell's quiet
                // rise, taught ahead of the cash) retires on the same byte: one
                // lesson, two names — the rail bites, the clean landing cashes
                // it. The unpaid death leaves both unburned.
                else if (e.startsWith('dare:')) { markBeat('dare'); markBeat('bite') }
                // #5007 item 1: the paid flick SHOUTS its name — fired from the
                // event, never the press (read = commit; the wire name IS the
                // paid name, legacy strings included — the stack says what the
                // bank was paid, byte for byte). The whitelist is the six flick
                // names the retire keys above already key on; grabs and the rest
                // keep their own msg-channel voices. Live play AND the teaching
                // attract — the bot's OWN line (lastInputByBot): a demo must show
                // what it pays (#5018), so the Heelflip loop stacks its heel name
                // in the corner. A banked re-ride is the player's own (silent),
                // and the replay stays silent, like the roof stack.
                if (e.startsWith('trick:') && (screenRef.current === 'play'
                    || (screenRef.current === 'attract' && attractMode && lastInputByBot))) {
                    const fname = e.slice(6, e.lastIndexOf(':'))
                    if (fname === 'Kickflip' || fname === 'Heelflip' || fname === 'Flip'
                        || fname === 'Double Kickflip' || fname === 'Double Heelflip' || fname === 'Double Flip'
                        || fname === 'Nollie Kickflip' || fname === 'Nollie Heelflip'
                        || fname === 'Nollie Double Kickflip' || fname === 'Nollie Double Heelflip'
                        // #3941 slice 121 — the halfcab family shouts too: THPS prints
                        // HALFCAB for the straightening 180, and the composed flick
                        // names ride the same shout. The wire name is the paid name —
                        // no Halfcab byte exists outside a committed exit.
                        || fname === 'Halfcab'
                        || fname === 'Halfcab Kickflip' || fname === 'Halfcab Heelflip'
                        || fname === 'Halfcab Double Kickflip' || fname === 'Halfcab Double Heelflip'
                        || fname === 'Halfcab Nollie Kickflip' || fname === 'Halfcab Nollie Heelflip'
                        || fname === 'Halfcab Nollie Double Kickflip' || fname === 'Halfcab Nollie Double Heelflip'
                        // #3941 slice 122 — the spin ladder shouts too: THPS prints
                        // the rotation word for every paid turn (bare for one, then
                        // numbered — Spin 360 and up), and the shout says the WIRE
                        // name verbatim. The pattern IS spinName's vocabulary: `Spin`
                        // at one turn, `Spin ${n*180}` beyond it (sim.js owns both),
                        // so it can shout nothing the ladder never pays — and a
                        // non-finite spin never pays at all (abs(NaN) > 0 is false),
                        // the legacy-pose bytes can't reach this word. Halfcab is its
                        // own name (slice 121) and never matches; when spin AND flip
                        // pay the SAME bank the stack lists BOTH (#10865 retired the
                        // single slot — each paid name gets its own entry, the spin
                        // still banking its own points apart, no word overwrites another).
                        || /^Spin( \d+)?$/.test(fname)
                        // #3941 slice 123 — the rail family shouts too: THPS prints
                        // the name of every registered trick, rails included (catch
                        // the rail and the page says Boardslide). The pattern IS the
                        // sim's rail vocabulary — tryLatch names `50-50`/`Boardslide`
                        // at the latch (and #8801's slide family — the direction at
                        // the bite authors `Tailslide`/`Noseslide`/`Bluntslide`
                        // beside the bare default; #8901 grows the lip with `Smith`,
                        // the coping's directional verb — `Crooked`'s word already
                        // rides the travel-signed grab), commitGrindGrab the
                        // travel-signed `Feeble`/`Crooked`, the stall exit `Stall` —
                        // so the shout can say nothing the rails never pay. #10865
                        // retired the single slot: a latch that pays grab → spin →
                        // flip → grind stacks EVERY paid name (the approach trick
                        // stands beside the rail word, no word overwrites another);
                        // the roof is no
                        // plaza rail — #3233 gave the roof line its own voice, so a
                        // word paid WHILE RIDING the roof stays quiet and ROOF
                        // GRIND! owns the moment.
                        || /^(?:50-50|Boardslide|Tailslide|Noseslide|Bluntslide|Feeble|Crooked|Stall|Smith)$/.test(fname)
                        // #3941 slice 130 — the MANUAL family joins the tail: THPS
                        // lists Manual / Manual 180 … Manual 720 among its named tricks,
                        // and the page pays them (slice 38's ladder) — yet slice 127's
                        // honest gap left them on the toast: "its exit pays mid-roll."
                        // Mid-roll IS the manual's bank: the exit pays through the SAME
                        // `trick:` wire every shout already reads, at the tick the score
                        // moves. Read = commit holds: the fire site is the paid event,
                        // never a press — a rail catch or a slam kills the manual
                        // WITHOUT paying (commitGrind/bail null it silently), so an
                        // unfinished manual gets no word. #5018 completes the circle:
                        // the bot's own line shouts what its own line pays — v2's
                        // attract ride banks a plain Manual and now says MANUAL!.
                        || fname === 'Manual' || /^Manual\d{3}$/.test(fname)
                        // #3941 slice 127 — the LANDING family joins the tail: THPS
                        // prints the name of every paid trick, and Revert / Big Air /
                        // Mega Air are paid names in the original's trick list — yet
                        // the page kept them on the msg toast. They ride the SAME
                        // whitelist tail for the reason slice 123 let the rails in:
                        // land() pays them AT the callout moment (grab → spin → flip
                        // → Gap → tier → plant → Revert, one tick), so no HUD is
                        // retimed. #10865 retired the old FIRST-PAID SPEAKS slot
                        // arbitration (the centre was one shout): the stack lists
                        // every paid name, so a Spin landing with revert stacks
                        // BOTH links — the reference accumulates every name — while
                        // Gap stays toast (the original names tricks; a gap bonus is
                        // not a trick name) and so does the Manual family's exit pay
                        // (its exit pays mid-roll — slice-122 law).
                        || fname === 'Revert' || fname === 'Big Air' || fname === 'Mega Air') {
                        const onRoof = !!(actor.grind && RAILS[actor.grind.ri]
                            && RAILS[actor.grind.ri].id === 'roof')
                        // #10865 — the stack has no single slot: every paid
                        // whitelisted name gets its own entry (a Spin landing
                        // with Revert lists BOTH — both paid, both standing in
                        // the chain, and the reference accumulates every name).
                        // The old landWord "first-paid speaks" guard was slot
                        // arbitration for the one centre shout; with the centre
                        // clear it retires. The onRoof quiet law stands: words
                        // paid WHILE RIDING the roof stay quiet, ROOF GRIND!
                        // owns the moment — in the corner now.
                        if (!onRoof) {
                            // #3941 slice 130 — the rung speaks the CHIP's vocabulary
                            // (#3233's live tell prints `MANUAL 360 +pts`): the entry
                            // adds the space the page already prints, digits still the
                            // exact half-turns the ladder paid. Manual itself needs no
                            // transform — MANUAL! is already the chip's bare word.
                            let entryName = `${fname.toUpperCase()}!`
                            if (/^Manual\d{3}$/.test(fname)) entryName = `MANUAL ${fname.slice(6)}!`
                            // #12654 — the TIER words stand only where the board was
                            // over something: the sim pays every amplitude (Jon's C on
                            // #12656 — the settled momentum economy keeps its pins),
                            // but the shout rides the `airword` wire — a proved gap, a
                            // performed plant, or ground that changed level under the
                            // board. A flat-to-flat ollie banks its BIG AIR in silence;
                            // every other name on the tail is untouched.
                            if ((fname !== 'Big Air' && fname !== 'Mega Air') || airWordLit) {
                                trickStack.push({ name: entryName, pop: STACK_POP })
                            }
                        }
                    }
                }
                if (e.startsWith('rungflow:')) {
                    // #3941 slice 136 — THE RUNG KICKS BACK (the #5251 presentation).
                    // The word rides the paid event on its own tick: the sim emits
                    // rungflow immediately after the bank's trick: wire, so this runs
                    // right after the shout above lit. The payoff suffix UPGRADES the
                    // rung shout verbatim — never a word of its own (the cabinet
                    // shouts points names; ` +SPEED` is the rung's tail, and the
                    // regex admits nothing outside the MANUAL family: rails, airs and
                    // every other word stay pure points). The chip flash and the
                    // speed-lines print the m/s the clamp actually GRANTED (honest
                    // gift — a run already at the ceiling pays nothing and stays
                    // silent); chip and streak are play-gated so the lobby keeps its
                    // clean title zone, but the attract shout takes the suffix —
                    // v11 shows what it pays (#5018).
                    const k = parseFloat(e.slice(9)) || 0
                    if (k > 0) {
                        // #10865 — the suffix upgrades the stack's TOP entry: the
                        // newest verb still owns the moment (same tick, same
                        // "newest wins the slot" semantics as the old single
                        // callout — a spin paid after the manual takes the top).
                        const topEntry = trickStack[trickStack.length - 1]
                        if (topEntry && /^MANUAL( \d+)!$/.test(topEntry.name)) topEntry.name += ' +SPEED'
                        if (screenRef.current === 'play') {
                            rungFlashTxt = `SPEED +${k.toFixed(2)}`
                            rungFlashT = 1.0
                            const hx84 = Math.cos(vst.heading), hz84 = Math.sin(vst.heading)
                            emit(fx.sparks, vst.x - hx84 * 0.35, vst.y + 0.06, vst.z - hz84 * 0.35, -hx84, -hz84, 1.5 + 3 * Math.min(1, k / RUNG_FLOW_CAP))
                        }
                    }
                }
                if (e.startsWith('darekick:')) {
                    // #3941 slice 156 — THE KICK GETS ITS CALL. The event carries
                    // the applied delta verbatim (clamp-honest, toFixed(2) at the
                    // pay site — slice 155), so the cabinet dresses it, never
                    // recomputes it. 'darekick:' is NINE chars: slice(9) (the
                    // slice-155 harness lesson — slice(10) parses ".21" → NaN →
                    // a quiet misvoice). No screen gate needed: the msg/flash
                    // elements mount in play alone, the lobby stays clean by
                    // structure.
                    const k = parseFloat(e.slice(9)) || 0
                    if (k > 0) {
                        dareKickTxt = ` \u00b7 KICK +${e.slice(9)}`
                        dareKickT = 1.2
                    }
                }
                if (e.startsWith('dare:')) {
                    // #3941 slice 159 + slice 160 — THE KISS GLOWS (#5556 gap #4):
                    // the cash frame's sound() already struck the tier off the
                    // ride's max hold — the hold block below the fan clears it
                    // AFTER the event loop reads it (frame order is the proof:
                    // sound runs first at the loop head, the dress runs after).
                    // A hold at or over the run's earned rung (slice 160: the
                    // same kissTier160() the voice read, off the seat's ceiling
                    // the ride reached) lights the flash's green third for its
                    // own window; the dress reads the SAME rung the voice read,
                    // so glow and kiss can never disagree. Additive only — no
                    // text change, no transform, sim.js untouched.
                    if (peakHold159 > 0 && peakHold159 >= kissTier160()) flashT159 = 1.2
                }
                if (e.startsWith('land:')) {
                    // #7715 polish — the rim plunge (THE LONG LINE, #7703) gets its
                    // own landing: a longer camera yank, a second dust puff thrown
                    // along the heading, and a concrete-gray burst. The burst pool's
                    // base hue is green (grass); the bowl is concrete, so the hue is
                    // passed explicitly — the dust pool's own 0xbfb8ac. The arm is
                    // consumed here: sound() already read it earlier in this pass.
                    const plunge = plungePend > 0
                    plungePend = 0
                    camCut = Math.max(camCut, plunge ? 0.75 : 0.4)   // impact yank
                    // #3941 slice 8 (#3964 finding 1): the eye lands too — deep
                    // crouch stamped by the landSquash law, dust off the deck.
                    const lv = parseFloat(e.split(':')[1]) || 0
                    const sq = landSquash(lv)
                    const hx = Math.cos(vst.heading), hz = Math.sin(vst.heading)
                    if (sq > 0) {
                        visSquash = sq
                        visDeck = 1   // #10563 — the deck takes the landing too: the trucks compress under the same impact gate (the rider's squash is the depth, the deck's recoil is the weight)
                        dust(fx.dust, vst.x, vst.y + 0.02, vst.z, -hx, -hz, lv)
                    }
                    if (plunge) {
                        dust(fx.dust, vst.x, vst.y + 0.02, vst.z, hx, hz, lv * 1.4)
                        burst(fx.burst, vst.x, vst.y + 0.1, vst.z, 18, 0xbfb8ac)
                    }
                }
                if (e === 'manual:carry') {
                    // #8220 — THE LINKER's manual drags the line: a sodium-warm
                    // wake off the board's tail while the rig carries the sig
                    // key, power read from the speed the refusal keeps. The
                    // verb's own tell where it can be SEEN — on the judged
                    // sheets the follow cam hides a few meters of position
                    // delta, but a ground-level wake reads at tile size (the
                    // effects leg's own proof: ground splats are legible). The
                    // five flat personas never fire the event, their frames
                    // stay byte-identical; dust rides the world clock and the
                    // fold eats this tick's fresh words, so the frozen-frame
                    // door holds — a regrab throws nothing new.
                    const hxc = Math.cos(vst.heading), hzc = Math.sin(vst.heading)
                    const pw = 0.55 + 1.7 * Math.min(1, Math.max(0, (vst.speed - 6.5) / 3))
                    dust(fx.dust, vst.x - hxc * 0.55, vst.y + 0.02, vst.z - hzc * 0.55, -hxc, -hzc, pw, CARRY_DUST)
                }
                if (e === 'revert') {
                    revertCam = 0.9   // ride the wall out in the wide lens (#3941)
                    // #3941 slice 43 (#4291): the glue verb demonstrated — the
                    // chip retires on the PAID revert, never the press (read =
                    // commit). markBeat self-gates attract, so the bot's
                    // per-loop revert never speaks for the player.
                    markBeat('revert')
                }
            }
            // #7715 — the plunge arm runs on WORLD time: a paused descent holds
            // its arm, and a stale one (session reset mid-fall) expires on its
            // own clock before it can dress the next landing.
            if (plungePend > 0) plungePend = Math.max(0, plungePend - worldDt84)
            tickEvents = []
            // slice 29: the kick-push earns its own crouch click — flat, slow,
            // grounded, cap not reached — same tone family as the pump.
            if (pad().b && (st.slope > 0.18 || st.grinding || (!st.air && !st.manual && Math.abs(st.slope) < 0.18 && st.speed < PUSH_CAP)) && pumpCd <= 0 && screenRef.current === 'play') {
                AC.playTone(200 + st.speed * 20, 0.05, 'triangle', 0.05); pumpCd = 6
                if (st.slope > 0.18) markBeat('pump')   // pumped a real slope — beat demonstrated
                if (st.grinding) markBeat('grind')       // #4080: held B ON the rail — the feeble verb, performed
                // #3941 slice 30 — kicked a real flat (same visible twin of the
                // sim's push gate): the seventh word is demonstrated by doing it.
                if (!st.air && !st.grinding && !st.manual && Math.abs(st.slope) < 0.18 && st.speed < PUSH_CAP) {
                    markBeat('push')
                    loopSeen.push = 1    // slice 25: the player's line can carry the seventh word too
                }
                if (st.slope > 0.18) loopSeen.pump = 1    // slice 25: the player's own line can seal too
                if (st.grinding) loopSeen.grind = 1
            }
            if (pumpCd > 0) pumpCd--
            if (screenRef.current === 'play' && st.timeLeft !== lastSec && st.timeLeft < 10 && st.timeLeft > 0) {
                lastSec = Math.ceil(st.timeLeft); AC.playTone(880, 0.05, 'square', 0.06)
            }

            // particles from state
            if (vst.grinding) {
                const fx0 = Math.cos(vst.heading), fz0 = Math.sin(vst.heading)
                // #3941 slice 137 — THE RAIL SINGS ITS SPEED: the spark throw scales with
                // the board's LIVE speed (read = commit) — bombing a rail throws a fan hard
                // and dense, a crawl only tickles the coping. A slow grind stays subdued.
                const jr = railJuice(vst.speed)
                // #3941 slice 145 — THE DROP THROWS TOO: the fan rides the sim's own live
                // premium (read = commit — vst.grindRisk is the percent the grind just paid
                // per spark), so a deckedge grind throws up to 50% richer; plaza steel is
                // byte-identical to slice 143 (rk 0 → ×1). Clamp is defence, not economy.
                const rk145 = Math.max(0, Math.min(100, vst.grindRisk || 0)) / 100
                const pw = (1.3 + 4 * jr) * (1 + 0.5 * rk145)
                // #3941 slice 142 — THE STEEL SHOWS ON THE SPARKS: the rail index the
                // sim already bit (read = commit, same lookup as steelToll and grindSteel)
                // decides WHAT the friction throws — polished coping adds a finer second
                // spray even at a crawl, concrete adds a dust plume under the sparks.
                // #3941 slice 143 — and HOW it glows: the same steelK names the spark
                // hue through art.js's steelSpark (coping white-hot, rail the shipped
                // amber, deck cold steel-blue); the ledge's grit runs cold too.
                const steelK = sim.grind && RAILS[sim.grind.ri] ? steelOf(RAILS[sim.grind.ri]) : 'rail'
                const sparkT = steelSpark(steelK)
                // #10887 — THE SPRAY IS BORN AT THE BITE: the trucks sit ON the
                // steel, so the shower throws from where the board MEETS the rail —
                // the truck line at the steel's crown — not from a point floating
                // 30 cm behind the deck. The sim rides the deck 2 cm above the rail's
                // axis (its own latch offset), and RAIL_R is the steel's single-sourced
                // radius (art.js), so the crown sits at vst.y + (RAIL_R - 0.02). Slice
                // 137's speed law is untouched — pw still scales the throw and the fast
                // doubling still fires past jr 0.55 — only the spray's BIRTH moves:
                // the contact. The bar's "board's contact visible" reads in the frame:
                // sparks leave the steel where the board bites it.
                const biteY = vst.y + (RAIL_R - 0.02)
                emit(fx.sparks, vst.x, biteY, vst.z, -fx0, -fz0, pw, sparkT)
                if (jr > 0.55) emit(fx.sparks, vst.x - fx0 * 0.22, biteY, vst.z - fz0 * 0.22, -fx0, -fz0, pw, sparkT)   // a fast grind doubles the spray — the trail truck's own bite
                if (steelK === 'coping') emit(fx.sparks, vst.x - fx0 * 0.3, vst.y + 0.05, vst.z - fz0 * 0.3, -fx0, -fz0, pw * 0.8, sparkT)   // waxed pipe: an extra fine fan, even crawling
                if (steelK === 'deck') emit(fx.dust, vst.x - fx0 * 0.3, vst.y + 0.03, vst.z - fz0 * 0.3, -fx0, -fz0, 0.8 + pw * 0.35, STEEL_DUST.deck)   // stone lip: cold grit under the sparks
                // #3941 slice 149 — THE FAN FLARES: once the live tell crosses the
                // warn line (close × expensive), the rail throws one extra hot
                // streak every frame — the board visibly screams before it washes.
                // Plaza steel (riskTell 0) can never flare. Read = commit: the
                // flare rides the SAME wire the sim commits as byte tell:<n>.
                if ((vst.riskTell || 0) >= TELL_WARN) emit(fx.sparks, vst.x - fx0 * 0.3, vst.y + 0.05, vst.z - fz0 * 0.3, -fx0, -fz0, pw * 1.25, sparkT)
            }
            // #10530 (squad slice — lane mini) visual leg — THE END READS BEFORE IT
            // ARRIVES, as art: the committed read (read = commit — the field the sim
            // spends once per ride) arms the tip marker, and exitAimOf's own law aims
            // it — the marker never points at a link the ↓ law would refuse, nor
            // behind the rider. One arm per ride: the key is the rail + kind +
            // direction; a transfer's fresh latch is a new ride and re-arms. The
            // grind gone hides it — the end is chosen, the tell retires with the
            // question. The ride the eye follows owns the field (replay included).
            {
                const gr = actor.grind
                const wantRead = !!(gr && gr.exitRead !== undefined && vst.grinding)
                if (wantRead) {
                    const key = `${gr.ri}:${gr.exitRead}:${gr.travel > 0 ? 1 : 0}`
                    if (key !== exitMarkKey) {
                        exitMarkKey = key
                        const r = RAILS[gr.ri]
                        const aim = exitAimOf(actor, r, gr.travel)
                        if (aim) {
                            exitMark.place(railAt(r, gr.travel > 0 ? 1 : 0), aim)
                            exitMark.setKind(gr.exitRead)
                        }
                        exitMark.show()
                        // #10530 item 4 — THE LINE IS A LINE: the chain beyond
                        // the first link, drawn. The committed read is the only
                        // input (read = commit); the chain law walks the same
                        // reach the ↓ law asks with, so the markers never draw
                        // a link the law would refuse. One arm per ride, like
                        // the tip marker: the chain rides the same key.
                        const chain = lineAheadOf(actor, r, gr.travel)
                        for (let ci = 0; ci < chain.length; ci++) chainMark.place(ci, chain[ci].tip, chain[ci].aim)
                        if (chain.length) chainMark.show(chain.length)
                        else chainMark.hide()
                    }
                } else if (exitMarkKey !== null) {
                    exitMarkKey = null
                    exitMark.hide()
                    chainMark.hide()
                }
                exitMark.update(vst.tick * DT, pdt84)
                chainMark.update(vst.tick * DT, pdt84)
            }
            // #3941 slice 159 + slice 160 — THE PEAK IS REMEMBERED (#5556 gap #4):
            // the sim's darePeak rides the live tell on every grind/stall tick and
            // zeroes where it pays (landing), burns (slam) or is absorbed (kit).
            // The cabinet keeps its own copy — the max of the wire's riskTell — so
            // the KISS is struck at the CASH frame (the event loop's sound() reads
            // it BEFORE this block clears it), never recomputed from a tell that
            // has already gone home. Slice 160: the paired `ceilHold160` mirrors
            // the wire's grindRisk in the SAME tick — the ceiling of the seat this
            // ride held (deckedge 90, roof 67, ledge 22), the rung the kiss tier
            // rides. It clears on the same exact shape the sim zeroes darePeak in.
            // The hold survives the air: a pop leaves riskTell at 0 but the wire's
            // dare still hangs over the landing, and the reset waits for the exact
            // shape the sim zeroes darePeak in — tell 0, dare 0, grounded. Crash
            // and kit clear on settle; the tier is per-ride (the next run's first
            // grounded frame starts from a clean slate, before any stall can seat).
            // slice-164 — THE FRACTION NAMES ITS SEAT: the rail id the run's max tell
            // last updated on, read off the live sim's own latch (stateOf carries no
            // rail index — the same lookup the steel lines price by), recorded on the
            // bank's OWN update tick so a later shallower tell never overwrites the
            // deeper seat's name. A wire that carries no latch (a replay's rst over a
            // live sim at rest) reads null and stays silent rather than lie. The name
            // dies with the number: the bank's own zero takes seat164 with it, so a
            // quiet pair never carries a stale seat.
            const src164 = (vst.riskTell || 0) > peakHold159 ? (sim.grind || sim.stall) : null
            if ((vst.riskTell || 0) > peakHold159) { peakHold159 = vst.riskTell || 0; ceilHold160 = vst.grindRisk || 0 }
            if (src164 && RAILS[src164.ri]) seat164 = RAILS[src164.ri].id
            if (!vst.stall && !vst.grinding && !vst.air && (vst.riskTell || 0) === 0 && !(vst.dare > 0)) { peakHold159 = 0; ceilHold160 = 0 }
            if (peakHold159 === 0) seat164 = ''
            // #3941 slice 157 — THE STALL CRACKLES (#5556 gap #1): a frozen board
            // on a coping lip has no grind fan to throw, so it gets its own voice —
            // a low slow spark comb off the tail, one beat at a time, in the steel
            // the sim already bit (read = commit, same lookup as the grind fan).
            // At/over TELL_WARN the comb tightens and throws one extra hot streak:
            // the freeze visibly screams before it washes. Plaza never stalls, so
            // the comb never fires there. Presentation only — sim.stall is the
            // sim's own latch, the comb merely reads it.
            if (vst.stall) {
                stallCombT157 -= worldDt84
                if (stallCombT157 <= 0) {
                    const hot157 = (vst.riskTell || 0) >= TELL_WARN
                    stallCombT157 = hot157 ? STALL_COMB_HOT_S : STALL_COMB_S
                    const dir157 = jnoise(sim.tick, 7) < 0.5 ? -1 : 1
                    const steelK157 = sim.stall && RAILS[sim.stall.ri] ? steelOf(RAILS[sim.stall.ri]) : 'rail'
                    const sparkT157 = steelSpark(steelK157)
                    const hx157 = Math.cos(vst.heading), hz157 = Math.sin(vst.heading)
                    for (let ci = 0; ci < 3; ci++) {
                        const pw157 = hot157 ? 1.4 + jnoise(sim.tick, 11 + ci) * 0.5 : 0.9 + jnoise(sim.tick, 23 + ci) * 0.4
                        emit(fx.sparks, vst.x - hx157 * 0.25, vst.y + 0.04, vst.z - hz157 * 0.25, hx157 * dir157, hz157 * dir157, pw157, sparkT157)
                        AC.playNoise(0.03, hot157 ? 0.013 : 0.008)
                    }
                    if (steelK157 === 'deck') emit(fx.dust, vst.x - hx157 * 0.25, vst.y + 0.02, vst.z - hz157 * 0.25, hx157 * dir157, hz157 * dir157, 0.7, STEEL_DUST.deck)
                    if (hot157) {   // one extra hot streak: bright, fast, loud — the freeze screams
                        emit(fx.sparks, vst.x, vst.y + 0.05, vst.z, hx157 * dir157 * 1.4, hz157 * dir157 * 1.4, 2.2, sparkT157)
                        AC.playNoise(0.05, 0.017)
                    }
                }
            } else stallCombT157 = 0   // no carry between freezes
            // #3941 slice 157 — THE GROAN GETS A RE-CROSS (#5556 gap #2): the
            // groan below fires ONCE per danger-ride (re-arm needs a drop below
            // HALF-warn), so a countered slide that re-crosses TELL_WARN while
            // the groan is quiet used to ride in silence. Now an upward re-cross
            // with tellArmed already false ticks — one short falling blip,
            // quieter than the groan, "still hot" without re-warning the crash.
            // Telemetry reads BEFORE the groan mutates tellArmed, so the first
            // crossing still belongs to the groan.
            {
                const tellNow157 = vst.riskTell || 0
                const loudNow157 = tellNow157 >= TELL_WARN
                if (loudNow157 && !tellLoud157 && !tellArmed) {
                    tellRecross157 += 1
                    AC.playSweep(430, 250, 0.12, 'sawtooth', 0.03 + 0.03 * Math.min(tellNow157, 100) / 100)
                }
                tellLoud157 = loudNow157
            }
            // #3941 slice 149 — THE STEEL GROANS: the cabinet's pre-crash voice.
            // One rising sweep per danger-ride as the tell crosses the warn line
            // (grind or stall — whoever gets there first); re-arm below half-warn
            // so a countered slide earns its own next warning. Plaza never arms.
            if ((vst.riskTell || 0) >= TELL_WARN && tellArmed) {
                tellArmed = false
                AC.playSweep(190, 560, 0.25, 'sawtooth', 0.05 + 0.05 * ((vst.riskTell || 0) / 100))
                groans157 += 1   // slice 157 telemetry — the leg counts groans, never hears them
            } else if ((vst.riskTell || 0) <= TELL_WARN / 2) tellArmed = true
            // #3941 slice 159 (#5556 gap #5) — THE PROXIMITY TICK: between the
            // quiet rise (tell 30) and the groan line (TELL_WARN 40) the rider
            // gets one soft tick per approach — a latch armed fresh, so a hold
            // inside the band never re-fires, and re-armed only after a full
            // drop back under half the band. Presentation-only: the sim's tell
            // curve is untouched, the voice is one 220 Hz blip.
            if ((vst.riskTell || 0) <= PROX_T159 / 2) proxArmed159 = true
            else if (proxArmed159 && (vst.riskTell || 0) >= PROX_T159 && (vst.riskTell || 0) < TELL_WARN) {
                proxArmed159 = false
                AC.playTone(220, 0.05, 'sine', 0.02)
                proxTicks159 += 1   // slice 159 telemetry — the leg counts ticks, never hears them
            }
            if (!vst.air && vst.speed > 6 && Math.abs(vst.slope) > 0.35) {
                // #9113 — the carve mist wears the ground's own language: the
                // board's edge throwing concrete mist off the slope it carves,
                // one named hue (CONCRETE_MIST) — never the spray pool's
                // retired carving-white base, which jittered to pure white and
                // read as a row of chips lying on the park.
                emit(fx.spray, vst.x, vst.y + 0.1, vst.z, -Math.sin(vst.heading), Math.cos(vst.heading), 1.5, CONCRETE_MIST)
            }
            const ta84 = PERF ? performance.now() : 0
            stepParticles(fx.sparks, worldDt84); stepParticles(fx.spray, worldDt84); stepParticles(fx.burst, worldDt84); stepParticles(fx.dust, worldDt84)
            // #9419 (squad slice — the line trace): the rotation arc rides the
            // same world clock — it freezes on pause, like the particles. Fed
            // vst (the board's rendered world spot), gated by stateOf's
            // airTrickOn: a plain ollie draws nothing, a trick air draws. One
            // arc per air: the buffer clears on the rising edge; after
            // touchdown the ribbon keeps its samples and fades over
            // TRACE_FADE seconds — presentation by construction, the sim
            // never hears about any of it.
            const traceOn = !!(st.air && st.airTrickOn)
            if (traceOn && !traceWas) clearTrace(trace)
            traceWas = traceOn
            if (traceOn) { pushTrace(trace, vst.x, vst.y, vst.z); trace.fade = 1 }
            stepTrace(trace, camera, worldDt84)
            // #3941 slice 198 — the water's own clocks ride the world's tempo:
            // cooldowns and ripples freeze exactly like the particles on pause.
            // Slice 202 — the same tick hands the live rings' field to the
            // basins' vertices: the surface swells under the ring, normals and
            // all, so the swell catches the sky. Idle (no rings) = zero work.
            puddleTick(puddles, worldDt84); ripples.step(worldDt84); rippleSwell(puddleGroup, ripples.rings())
            // #3941 slice 11 (#3964 finding 7): the city lives on the world
            // clock — pause freezes it exactly like the park.
            // #7429 — and the crowd has ears: a line flying past at ride speed
            // (play, attract demo, replay — whoever the eye follows) trips the
            // plaza walkers' hop-and-turn. Idle or parked riders react to
            // nothing; the statues start watching.
            // #7780 — stepLife's t is WORLD seconds (tick × DT): a wall-time t
            // scatters the crowd differently in every recording of the same route.
            stepLife(life, vst.tick * DT, vst.speed > 3.5 ? vst : null)
            if (PERF) fAmb84 += performance.now() - ta84
            // #3941 slice 11 (#3964 finding 4): the coach chip — one beat at a
            // time, live play only (never attract, never replay). Doing the beat
            // retires it; an un-followed beat steps aside after the mercy timer.
            if (screenRef.current === 'play' && !attractMode) {
                // #8364 — the pad's situation verbs: the faces say what the
                // buttons do RIGHT NOW (air rides GRAB + FLIP/DOUBLE, the rail
                // GRIND, the grace MANUAL, the wall PLANT, the flat PUSH).
                // Published every tick; the store dedupes, so the event only
                // fires on change. The moment closes, the faces fall back to
                // the registry words (padVerbsFor → null).
                setPadVerbs(padVerbsFor(st))
                airT = st.air ? airT + worldDt84 : 0
                const tc84 = PERF ? performance.now() : 0
                // #8162 — the rig's cap rides the wire: the coach's gates mirror
                // the sim's extend law (which reads ladderCap(s.rig)), so they
                // read the same ceiling through the rig's own ladderMax key —
                // absent on the flat riders, so their gates stay byte-identical.
                const capWire = { ladderMax: sim.rig?.ladderMax }
                const want = pickHint(st.air ? { ...st, ...capWire, airT } : { ...st, ...capWire }, { ...coachFlags, ...coachBurn })
                if (PERF) fCoach84 += performance.now() - tc84
                // Latch through the moment: an approach flickers (speed dips, air
                // interrupts the corridor) — once a beat is up it stays until the
                // rider does it, the mercy timer runs out, or a priority beat
                // (pump > ollie > grab) takes the chip.
                const shown = want || coachId
                if (shown !== coachId) { coachId = shown; coachT = 0 }
                if (coachId) {
                    coachT += worldDt84
                    if (coachT > HINT_TTL) { coachBurn[coachId] = 1; coachId = null }
                }
                // #4080 item 4 — land-bound like slice 13's grab is air-bound:
                // once the sim's own grace counter shuts, "as you land" is past.
                // The beat stays unburned and re-arms on the next descent.
                if (coachId === 'manual' && (st.grinding || st.stall || (!st.air && st.manualT <= 0))) coachId = null
                // #3941 slice 39 — the ask never outlives its window: it shuts the
                // tick it dies (manual over, steer released/reversed, or the cap
                // reached — the exact mirror of the gate: the rig's own ladderCap,
                // #8162). Un-followed beats stay
                // unburned and re-arm at the next armed manual (slice 13 grammar).
                if (coachId === 'manspin' && !(st.manual && (st.manualArm === true
                    || (st.manualHold === true && Math.abs(st.manualTarget) < ladderCap(sim.rig))))) coachId = null
                // #3941 slice 132 — the rung chip obeys its own mirror too: the
                // climb closes the tick the ask dies (manual over, steer released or
                // reversed, or the ceiling the rig rides — the sim's own
                // ladderCap(s.rig), the very cap its extend law reads, so chip and
                // law can never disagree (#8162: under THE PIVOT the climb is
                // taught past the standard 720).
                if (coachId === 'rung' && !(st.manual && st.manualHold === true
                    && Math.abs(st.manualTarget) >= 360 && Math.abs(st.manualTarget) < ladderCap(sim.rig))) coachId = null
                // #3941 slice 43 (#4291): the revert chip obeys its own two
                // moments (slice-39 closer shape) — the arc closes the tick the
                // plant flag does, the climb closes when the wall ask dies.
                if (coachId === 'revert' && !(st.air ? st.airPlant === true
                    : (coachFlags.plant === 1 && !st.air && !st.grinding && !st.stall && !st.manual
                        && st.slope >= 0.70 && st.speed >= 3))) coachId = null
                // #3941 slice 153 — the dare chip obeys its own mirror too
                // (slice-39 closer shape): the purse closes the tick it empties
                // — paid, slammed or kitted, st.dare settles to 0 and the chip
                // shuts with the money. Un-followed beats stay unburned and
                // re-arm at the next hot ride (HINT_TTL's mercy is the only
                // burn here; the earn path checks coachFlags alone).
                if (coachId === 'dare' && !(st.dare > 0)) coachId = null
                // #5517 slice-153 backlog — the bite chip obeys its own mirror
                // too (slice-39 closer shape): the quiet rise closes the tick
                // it ends — off the steel, the meter settled, or the purse
                // armed (the dare gate takes the chip there; the windows are
                // mutually exclusive at the gate, so the closer only ever shut
                // the ride's end). Un-followed beats stay unburned and re-arm
                // at the next hot ride; the paid `dare:` byte retires both.
                if (coachId === 'bite' && !(st.dare === 0 && (st.riskTell || 0) > 0
                    && (st.grinding || st.stall))) coachId = null
                // #8364 — the moment-aware closers: the slice-39 doctrine
                // ("no chip outlives the law it names") extended to the whole
                // roster. Each beat shuts the tick its own gate dies — read =
                // commit. The latch still holds a chip WITHIN its moment
                // (an approach flicker never kills a live lesson), but ACROSS
                // moments the chip follows the rider: the slope chip never
                // rides the air, the flat chip never rides the rail, the flip
                // chip never outlives the catch window. Un-followed beats stay
                // unburned and re-arm at the next honest moment (the grammar
                // every closer above already uses).
                const grounded84 = !st.air && !st.grinding && !st.stall && !st.manual
                if (coachId === 'pump' && !(grounded84 && Number.isFinite(st.slope) && st.slope > 0.18)) coachId = null
                if (coachId === 'ollie' && !(grounded84 && Number.isFinite(st.speed) && st.speed >= 3
                    && Number.isFinite(st.x) && st.x > -6 && st.x < 13.5 && st.z > 0 && st.z < 6.5
                    && Number.isFinite(st.heading) && Math.sin(st.heading) > 0.45)) coachId = null
                if (coachId === 'grab' && !(st.air && Number.isFinite(st.airT) && st.airT > 0.12)) coachId = null
                if (coachId === 'grind' && !st.grinding) coachId = null
                if (coachId === 'spot' && !st.spotArmed) coachId = null
                if (coachId === 'push' && !(grounded84 && Number.isFinite(st.slope) && Math.abs(st.slope) < 0.18
                    && Number.isFinite(st.speed) && st.speed < 5)) coachId = null
                if (coachId === 'plant' && !(grounded84 && Number.isFinite(st.slope) && st.slope >= 0.70
                    && Number.isFinite(st.speed) && st.speed >= 3)) coachId = null
                // The flip pair — the judged beat: the chip speaks exactly
                // while TAP B still pays a caught flip (the sim's own ask
                // flags, the catch threshold), and dies the tick the ask
                // closes. The chip dying mid-hold IS the release lesson
                // (slice 43's all-or-nothing law, now visible on the chip).
                if (coachId === 'flip' && st.flipAsk !== true) coachId = null
                if (coachId === 'dflip' && st.dflipAsk !== true) coachId = null
                const el = hud.coach.current
                if (el) {
                    if (coachId) {
                        // #8364 — the chip names the button the way the pad
                        // face shows it RIGHT NOW (chipText, total over junk);
                        // HINTS.text stays the card voice everywhere else.
                        el.textContent = chipText(coachId, st)
                        el.style.opacity = 1
                        // #3941 slice 159 (#5556 gap #4) — THE EDGE HEATS: the
                        // bite chip's border ramps with the live tell so the
                        // chip itself warns before the groan does. `st.` not
                        // `vst.` — this block is play-only, live wire. Non-bite
                        // chips get the flat reset (additive inline styles, so
                        // '' returns the chip to its class edge).
                        if (coachId === 'bite') {
                            const heat159 = Math.min(1, (st.riskTell || 0) / TELL_WARN)
                            el.style.borderColor = `rgba(255,209,102,${(0.25 + 0.75 * heat159).toFixed(3)})`
                            el.style.boxShadow = `0 0 ${Math.round(8 * heat159)}px rgba(255,209,102,${(0.5 * heat159).toFixed(3)})`
                        } else { el.style.borderColor = ''; el.style.boxShadow = '' }
                    } else { el.style.opacity = 0; el.style.borderColor = ''; el.style.boxShadow = '' }
                }
            } else {
                // #8364 — off the play wire (attract, menus, the card): the
                // faces fall back to the registry declaration, never a stale
                // moment's verbs. clearPadVerbs dedupes — a quiet frame costs
                // nothing.
                clearPadVerbs()
                const el = hud.coach.current
                if (el) { el.style.opacity = 0; el.style.borderColor = ''; el.style.boxShadow = '' }
                coachId = null
                // #3941 slice 13: ATTRACT TEACHES — the first CLASSIC loop
                // demonstrates the beats live to a first-time visitor, at the
                // same honest gates live play uses; #4080 adds the MANUAL loop
                // (rides a manual) and slice 15 the RAIL loop (rides the plaza
                // rail with a feeble — LOOP_EXTRA). Honest gates: never over a
                // banked/shared line (those are the player's own — #3401),
                // never after the first drop-in, never in the thinking loop
                // (its line emits no grab — the chip must not promise one).
                // #3941 slice 24 adds the SPOT loop — it rides the stair spot
                // line, so the sentence itself is demonstrated (LOOP_EXTRA 5).
                // #3941 slice 133 adds the RUNG loop — it climbs the ladder to
                // its ceiling (LOOP_EXTRA 11), so the climb itself is taught.
                // #6045 slice 202: the same loop also rides the MANUAL (the
                // planner hands manual its loose gate at v11), so manual joins
                // rung in LOOP_EXTRA 11 — the plate chip crosses the floor.
                const teachOn = attractMode && lastInputByBot && (attractV === 0 || attractV === 2 || attractV === 4 || attractV === 5 || attractV === 11) && coachFlags.started !== 1
                if (teachOn) {
                    // Re-open gates for beats performed but never shown readable
                    // (the bot anticipates — B is already held when the slope
                    // arrives): the lesson must still land.
                    const mask = { ...demoSeen }
                    for (const h of HINTS) if (mask[h.id] === 1 && (demoLit[h.id] || 0) < demoFloor(h.id)) delete mask[h.id]
                    const want = pickDemo(sim.air ? { ...st, airT: demoAirT } : st, mask, LOOP_EXTRA[attractV] || [])
                    let shown = want || demoId
                    // Floor lock: a lesson that hasn't hit its BASE floor cannot
                    // be stepped on by the next beat — the lip slope is also the
                    // ollie corridor, and without the lock the pump priority
                    // would clip the fly lesson at the pop. (The text-length
                    // stretch #4080 adds lives in retire/mask, not here: an
                    // honest moment ending must never starve the next lesson.)
                    if (demoId && (demoLit[demoId] || 0) < DEMO_MIN) shown = demoId
                    if (shown !== demoId) { demoId = shown; demoT = 0 }
                    // Apply this frame's demonstrated beats AFTER the pick, so a
                    // beat completed the tick its gate opened still gets shown.
                    for (const h of HINTS) if (demoPend[h.id]) {
                        demoSeen = eatBeat(demoSeen, h.id)
                        demoDoneV = demoDone(demoSeen)
                    }
                    demoPend = {}
                    // Retire: demonstrated AND shown its floor (cumulative world
                    // seconds, tick-advanced). An un-followed beat hides at the
                    // mercy timer but never burns — the loop re-arms.
                    // #4080 item 2 — retire at the lesson's own readable floor
                    // (demoFloor: text-length for long-window beats, base for the
                    // air-bound ones — see coach.js).
                    if (demoId && (demoSeen[demoId] === 1 ? (demoLit[demoId] || 0) >= demoFloor(demoId) : demoT > HINT_TTL)) demoId = null
                    // Grab is air-bound: a promised grab closes with the air
                    // (no "HOLD A IN THE AIR" while rolling). The owed-mask
                    // re-opens the lesson at the next, genuinely grabbable air.
                    if (demoId === 'grab' && !sim.air && (demoSeen.grab !== 1 || (demoLit.grab || 0) >= DEMO_MIN)) demoId = null
                    // #4080 item 4 — land-bound the same way, reading the sim's
                    // own grace counter: the manual lesson closes with its window.
                    // #6045 slice 216 — the closer reads the LESSON's floor, not
                    // the base: an earned manual chip whose window shut young holds
                    // its readable tail (the floor lock still releases it at
                    // DEMO_MIN for the next lesson — the tail starves nothing).
                    if (demoId === 'manual' && !sim.air && sim.manualT <= 0 && (demoSeen.manual !== 1 || (demoLit.manual || 0) >= demoFloor('manual'))) demoId = null
                    // #4080 slice 15 — rail-bound: a promised grind closes with
                    // its latch (no "HOLD B ON A RAIL" on flat concrete). The
                    // owed-mask re-opens the lesson at the next honest latch.
                    // RAW field name (see the earn above): sim.grinding is dead.
                    if (demoId === 'grind' && !sim.grind && (demoSeen.grind !== 1 || (demoLit.grind || 0) >= DEMO_MIN)) demoId = null
                    // #3941 slice 133 — on the plate the rung chip obeys the same
                    // mirror as its live twin above: the climb closes the tick the
                    // ask dies (manual over, steer released or reversed, or the
                    // ceiling the text itself names — the sim's own MANUAL_SPIN_MAX,
                    // so chip and law can't disagree in either voice).
                    if (demoId === 'rung' && !(st.manual && st.manualHold === true
                        && Math.abs(st.manualTarget) >= 360 && Math.abs(st.manualTarget) < MANUAL_SPIN_MAX)) demoId = null
                    if (el) {
                        if (demoId) {
                            el.textContent = (HINTS.find((h) => h.id === demoId) || HINTS[0]).text
                            el.style.opacity = 1
                        } else el.style.opacity = 0
                    }
                } else { demoId = null; demoPend = {} }
                // card tally — React state only when it actually moves
                const sig = DEMO_BEATS.map((id) => (demoSeen[id] ? 1 : 0)).join('')
                if (sig !== demoSig) {
                    // #4080 item 5 — juice: every arriving ✓ gets a short ping
                    // whose pitch walks up with the count (capped, never shrill).
                    const litN = sig.split('').reduce((n, c) => n + (c === '1' ? 1 : 0), 0)
                    if (litN > demoPingN) AC.playTone(620 * Math.pow(2, Math.min(litN - 1, 5) / 12), 0.05, 'square', 0.05)
                    demoPingN = litN
                    demoSig = sig
                    setDemoV({ seen: { ...demoSeen }, done: demoDoneV, sealed: sealN })
                }
                if (demoDoneV && !demoChirped) {
                    demoChirped = true   // the lesson signed itself: a soft two-tone
                    AC.playTone(760, 0.06, 'square', 0.045)
                    AC.playTone(1140, 0.09, 'square', 0.045, 0.07)
                }
            }
            // #3941 slice 25 — THE SEAL fires when ONE line has performed every
            // card word (attract loop or the player's own run). The chip takes
            // the moment for ~2.4 s; the card carries the count for the visit.
            if ((attractMode || screenRef.current === 'play') && !replayMode
                && loopSealT <= 0 && DEMO_BEATS.every((id) => loopSeen[id] === 1)) {
                loopSealT = 2.4
                sealN++
                setDemoV({ seen: { ...demoSeen }, done: demoDoneV, sealed: sealN })
                demoSig = DEMO_BEATS.map((id) => (demoSeen[id] ? 1 : 0)).join('')
                AC.playTone(880, 0.06, 'square', 0.05)
                AC.playTone(1320, 0.09, 'square', 0.05, 0.07)
            }
            if (loopSealT > 0) {
                loopSealT -= pdt84
                const sealEl = hud.coach.current
                if (sealEl) { sealEl.textContent = 'ALL SEVEN IN ONE LINE — YOUR TURN'; sealEl.style.opacity = 1 }
            }
            // #3941 slice 63 — READ YOUR LEASE: the drop-in lease card. THPS
            // reads you the objectives before the session; the park shouts it
            // once here — the lease tag and its whole word, station by station
            // — then steps aside and lets the chip keep naming it (slice 61).
            // View-loop timer only, seal-card lineage: the sim never sees it,
            // so both pins stay byte-identical.
            // #3941 slice 71 — SPELL THE LEASE: the roster now reveals word by
            // word (one SPELL_BEAT apart, ride order) and every reveal kicks the
            // matching letter on the SKATE chip (transform pulse in the chip
            // block below). The chip's five boxes and the card's five words tie
            // together at run start, and the colour tells the truth: moved
            // letters light orange, held letters green (park.leaseMoversAt —
            // seed math; DRAIN spells all-green because home held, slice 62).
            if (leaseCallT > 0) {
                leaseCallT -= pdt84
                const cw = hud.lease.current
                if (cw) {
                    if (leaseCallT > 0 && screenRef.current === 'play' && sim) {
                        const c63 = leaseCallAt(sim.seed)
                        const n71 = Math.min(5, Math.floor((3.2 - leaseCallT) / SPELL_BEAT) + 1)
                        if (n71 > spellN) { kickT = KICK_T; spellN = n71 }
                        spellMovers = leaseMoversAt(sim.seed)
                        if (hud.leaseTag.current) hud.leaseTag.current.textContent = c63.tag
                        if (hud.leaseLine.current) hud.leaseLine.current.textContent = c63.line.split(' · ').slice(0, spellN).join(' · ')
                        cw.style.opacity = Math.min(1, leaseCallT / 0.7).toFixed(3)
                        // #11735 — the msg lane yields while the card is lit: on a
                        // tall phone the card rides the SAME 280px anchor as the msg
                        // chip (#5730's slot; slice 63 took it too), so any say()
                        // inside the card's 3.2 s window printed through it (probe:
                        // a letter pickup over the lit card at 390×844). The yield
                        // gives msg the callout-tracking budget the short-phone
                        // variant already uses — it clears the card's bottom and
                        // rides 24px under the one-line callout band, so the
                        // shout never shares a band with either — and the
                        // ternary's empty arm returns the lane live if the
                        // window closes mid-card (rotation).
                        if (hud.msg.current) hud.msg.current.style.top = (MSG_YIELD_MQ && MSG_YIELD_MQ.matches)
                            ? 'calc(max(46% + 3.5rem, 17.5rem) + var(--sat, 0px))' : ''
                    } else {
                        cw.style.opacity = '0'
                        leaseCallT = 0
                        spellN = 0; kickT = 0; spellMovers = null
                        moversTeachT = 4   // #3941 slice 74 — the legend rides 4 s past the card
                        if (hud.msg.current) hud.msg.current.style.top = ''   // #11735 — the lane returns when the card goes
                    }
                }
            }
            // #3941 slice 74 — MOVERS TEACH: the legend holds through the card's
            // spell (teach WHILE the colours are on screen), then decays once the
            // card is gone — 0.7 s fade out of the last of its 4 s.
            if (leaseCallT <= 0 && moversTeachT > 0) moversTeachT = Math.max(0, moversTeachT - pdt84)
            // #7780 — visSquash's ease-back and the #4359 push-kick channel now
            // ride the WORLD clock inside simTick (pure functions of the tick
            // sequence — a recording must not carry the draw count); the draw
            // pass only reads them. The push sfx above keeps its own gate.

            // #3941 slice 139 — THE LONG CROUCH: the cabinet's twin of the sim's
            // ↓ gate (grounded, flat, above CROUCH_MIN, never mid-manual). One
            // eased value drives the silhouette, the wind and the trail, so the
            // tell is the SAME quantity the physics commits to — read = commit.
            const crouchGate = screenRef.current === 'play' && pad().down && !st.air && !st.grinding
                && !st.manual && !st.stall && Math.abs(st.slope) < 0.18 && st.speed >= CROUCH_MIN
            // #7780 — visCrouch's charge/ease moved to the world clock inside
            // simTick (same gates, rail-absorb stomp included); crouchGate stays
            // here because the crouch tell (wind sound, trail sparks) reads it
            // per frame.
            // How far into the playable band the posture is holding (the ride's
            // own units, the same reading style slice 137 used at the rail): the
            // faster the commit, the longer and louder the wind, the harder the
            // trail off the tail. Monotonic, clamped, and the sim's speed is the
            // only input — the tell can never promise more speed than it holds.
            const crouchV = crouchGate ? Math.max(0, Math.min(1, (st.speed - CROUCH_MIN) / (11 - CROUCH_MIN))) : 0
            if (crouchGate && !crouchWas) {
                AC.playSweep(620 + 260 * crouchV, 210 + 130 * crouchV, 0.15 + 0.1 * crouchV, 'triangle', 0.045 + 0.035 * crouchV)
                AC.playNoise(0.1 + 0.08 * crouchV, 0.05 + 0.04 * crouchV)
            }
            crouchWas = crouchGate
            if (crouchGate) {
                if (crouchTrailCd <= 0) {
                    const thx = Math.cos(st.heading), thz = Math.sin(st.heading)
                    emit(fx.sparks, st.x - thx * 0.34, st.y + 0.05, st.z - thz * 0.34, -thx, -thz, 1.2 + 2.8 * crouchV)
                    crouchTrailCd = 4
                } else crouchTrailCd--
            } else crouchTrailCd = 0

            // letters: spin + hide collected (the replay watches them pop again)
            // #3941 slice 56: the one the arrow is hunting breathes brighter —
            // the world mirror of the HUD chip, so eyes on the park still find
            // the objective without lifting to the strip.
            // #3941 slice 61 — the word moves house: the meshes ride the
            // session's OWN layout (park.SESSIONS by seed), so every restart
            // re-spells S-K-A-T-E at new spots. Reposed per frame: it is a
            // handful of assignments, it survives restart/ghost/replay without
            // touching any of the twelve makeGame call sites, and the sim's
            // bank loop reads the same lettersAt(seed) — painted == ridden.
            const lay61 = lettersAt(vst.seed)
            const nxT = nextObjective(vst.letters, vst.gapDone, vst.x, vst.z, vst.y, vst.heading, lay61)
            // #3941 slice 73 — TOUR READ: while the crane DWELLS on a stop, that
            // station's gold letter stars in the park — the world mirror of the
            // amber chip naming it: clock×6 heartbeat on the glow (slice-56/71
            // grammar, one notch faster so it reads as featured, not hunted) and
            // a KICK_T pop on arrival. While the preview features a station the
            // in-run hunt pulse is held back — exactly one letter ever beats, and
            // it is the one on screen. View-side only: seats stay lettersAt(seed)
            // (the paint == ridden law is untouched) and the sim never sees it.
            tourFeatK = attractMode && tourLive && !!tourStops && tourDwell > 0 ? tourStops[tourI].k : null
            // #5697 slice 170 — the ceremony's heartbeat: while the crown card
            // rides, EVERY letter's glow beats with it (the capstone beats
            // harder) — the park's own letters answer the park's own crown.
            // Banked letters stay dark (they are paid; the beat is for the
            // living word), so the pulse rides the un-got glow only.
            // #7780 — the pulse rides the WORLD clock: a recording must not
            // carry a real-time phase (the hunt pulse is live in every run).
            const crownPulse = crownT > 0 ? (0.55 + 0.45 * Math.sin(vst.tick * DT * 9)) * (crownTop ? 1.3 : 0.9) : 0
            letterObjs.forEach((l, i) => {
                l.sp.rotation.y += 0.03
                const L = lay61[i]
                l.sp.position.set(L.x, L.y + TOUR_LETTER_FLOAT, L.z)
                l.glow.position.copy(l.sp.position)
                const got = vst.letters['SKATE'[i]]
                const feat73 = tourFeatK !== null && lay61[i].k === tourFeatK
                const target = got ? 0.001 : 1
                const s0 = l.sp.scale.x + (target - l.sp.scale.x) * 0.2
                l.sp.scale.setScalar(feat73 && !got ? s0 * (1 + 0.24 * (tourKickT / KICK_T)) : s0)
                // #5697 slice 170 — the cards are unlit (MeshBasicMaterial):
                // the glow light cannot reach them, so the ceremony's beat is
                // painted INTO the card — a gold flare above white that settles
                // back to 1,1,1 the tick the ceremony ends. Banked letters stay
                // paid-white; the beat is for the living word.
                const crownLit = !got && crownT > 0 ? 0.3 + 0.26 * Math.sin(vst.tick * DT * 9) : 0   // #7780 world clock
                l.sp.material.color.setRGB(1 + crownLit, 1 + crownLit * 0.85, 1 + crownLit * 0.4)
                l.glow.intensity = got ? 0 : (feat73
                    ? 1.15 + 0.55 * Math.sin(vst.tick * DT * 6)
                    : (nxT && nxT.kind === 'letter' && nxT.k === lay61[i].k && tourFeatK === null)
                        ? 0.85 + 0.35 * Math.sin(vst.tick * DT * 5) : 0.6) + crownPulse   // #7780 world clock
            })

            // #3941 slice 64 — TEACH BY RIDING: the lease's five words ride
            // the deck at their stations (park.deckWordsAt — its positions ARE
            // the letter rows, byte-identical, so the paint sits on exactly
            // what the card taught and the bank loop pays). The plate is tilted
            // onto the heightfield — normal from central differences of
            // parkHeight around the station — so a word on the drop-in face is
            // spray paint, not a leaning sign. Paint teaches until ridden: the
            // opacity eases toward the letter being banked (the same
            // vst.letters signal the gold cards read), so the park wipes each
            // word as you learn it and a spelled lease leaves clean concrete.
            // View-side only: sim.js never sees the paint, both pins byte-identical.
            const wds64 = deckWordsAt(vst.seed)
            // #3941 slice 71 — the next objective's WORD BREATHES on the deck:
            // slice 56 made the floating LETTER the arrow hunts pulse its glow;
            // this is the same clock×5 heartbeat on the PAINT — the plate at the
            // next letter's station tints amber on the beat, every other plate
            // stays neutral white, and once the word is spelled (gap ask, or all
            // banked) nothing breathes. Colour channel only: opacity keeps its
            // slice-64 teach-until-ridden meaning, and sim.js never sees the
            // tint — both pins byte-identical.
            nxK71 = nxT && nxT.kind === 'letter' ? nxT.k : null
            // #3941 slice 74 — CHIP KICK: the trench flag for the GAP line, and
            // the run's movers truth cached per seed (pure park math — parked ==
            // steered == painted == pulsed).
            nxGap74 = !!nxT && nxT.kind === 'gap' && vst.phase === 'play'
            if (vst.phase === 'play' && moversRunSeed !== vst.seed) { moversRunSeed = vst.seed; moversRun = leaseMoversAt(vst.seed) }
            // #3941 slice 76 — CHIP TICK: name this frame's breath token with
            // the SAME gates the boxes breathe on (play screen, card retired;
            // the letter the arrow names, else the trench while it still pays),
            // then speak the handoff: the tick fires when a LIVE token moves to
            // another LIVE objective AND the token it left has just BANKED —
            // the bank is what hands the breath over. (Without the paid gate
            // the nearest-objective rule could hop the token between two
            // unbanked letters mid-corner and chatter a bank that never
            // happened.) One soft sine tick, climbing the five-note table by
            // tick count (the index clamps, so even a resumed state can't walk
            // off the table). The bank's own 1046 ping still leads; this is
            // the scoreboard answering "here next" under it. Both null-gates
            // hold: the card's first light and the all-banked silence stay
            // mute (the gap bank terminates the breath without a name).
            const cur76 = screenRef.current === 'play' && leaseCallT <= 0
                ? (nxK71 !== null ? nxK71 : (nxGap74 && !st.gapDone ? 'GAP' : null))
                : null
            if (cur76 !== breath76) {
                const paidPrev76 = breath76 !== null && (breath76 === 'GAP' ? !!st.gapDone : !!st.letters[breath76])
                if (cur76 !== null && breath76 !== null && paidPrev76) {
                    tickN76 += 1
                    tickTok76 = cur76
                    audioController.playTone(TICK76[Math.min(tickN76 - 1, TICK76.length - 1)], 0.07, 'sine', 0.055)
                }
                breath76 = cur76
            }
            wds64.forEach((W, j) => {
                const d = deckWords[j]
                // #3941 slice 67 — the plate's five v-rows fan by the measured
                // deviation of each flow-station heading from the posed yaw, so
                // a carved word bends along the line instead of lying at one
                // frozen angle. Rebuilt only when the seed changes (restart /
                // replay swap); during a lease the arc is a constant.
                // #3941 slice 68 — and each vertex is seated (art.seatWordGeometry
                // → park.wordSeatDy) so the plate HUGS the concrete: no hairline
                // float off the kicker crest, no sunk edge at the pipe wall.
                // Slice 69 re-targets the seat onto meshHeightAt — the 0.8 m
                // triangulation buildPark draws — so what sits CLEAR is CLEAR of
                // the surface the player actually sees; the anchor pays only the
                // centre's own sag (bit-zero on plaza flats).
                // Slice 70 resamples the five measured headings onto 15 row
                // centres before the fan (art.resampleDevs): same carved line,
                // quarter the boundary kink — no faceted outline on phones.
                if (d.seed !== vst.seed) {
                    const gA = seatWordGeometry(arcWordGeometry(resampleDevs(W.arc.map((a) => a - W.yaw))), W)
                    d.mesh.geometry.dispose()
                    d.mesh.geometry = gA
                    d.seed = vst.seed
                }
                const e = 0.6
                const nX = parkHeight(W.x + e, W.z) - parkHeight(W.x - e, W.z)
                const nZ = parkHeight(W.x, W.z + e) - parkHeight(W.x, W.z - e)
                d.mesh.position.set(W.x, parkHeight(W.x, W.z) + 0.05, W.z)
                if (d.word !== W.word) {
                    d.mesh.material.map = wordPaintTexture(W.word)
                    d.mesh.material.needsUpdate = true
                    d.word = W.word
                }
                const got = vst.letters['SKATE'[j]]
                const o = d.mesh.material.opacity + ((got ? 0 : 1) - d.mesh.material.opacity) * 0.12
                d.mesh.material.opacity = o
                d.mesh.visible = o > 0.02
                if (d.mesh.visible) {
                    d.mesh.quaternion.setFromUnitVectors(UPV, TMPV.set(-nX, 2 * e, -nZ).normalize())
                    // #3941 slice 65 — turn the word to its ride heading BEFORE
                    // the tilt lands it on the surface: yaw about the plate's own
                    // local +y (the baked normal), so the text faces the direction
                    // its station is ridden, not the compass.
                    d.mesh.quaternion.multiply(TMPQ.setFromAxisAngle(UPV, W.yaw))
                }
                // #3941 slice 71 — breathe the NEXT objective's plate (amber on
                // the letter-glow heartbeat, neutral white elsewhere; hidden or
                // banked plates are always white — see nxK71 above the loop).
                const pulse71 = d.mesh.visible && nxK71 === 'SKATE'[j] && !got
                    ? 0.5 + 0.5 * Math.sin(vst.tick * DT * 5) : 0   // #7780 world clock
                d.mesh.material.color.setRGB(1, 1 - 0.30 * pulse71, 1 - 0.58 * pulse71)
            })

            // roof line (#3246 pass): UP marker bobs gently over the crest
            // (#7780 — the bob rides the world clock: pure tick phase)
            if (roofLine?.marker) roofLine.marker.position.y = roofLine.marker.userData.baseY + Math.sin(vst.tick * DT * 2.2) * 0.16

            // ── trick-name corner stack (#10865 — was: roof-grind callout #3233) ──
            // The trick shout left the view's centre: names accumulate in the
            // top-left corner while the line is unbanked, the way every
            // reference clip keeps trick text in a corner and never covers the
            // line. The centre band (the landing, the line ahead) stays clear
            // at commit; the callout element stays mounted for the other centre
            // messages. The roof coping grind still marks its own moment — in
            // the stack now (live-play only; the replay is silent and is not
            // narrated). #5018's teaching-attract arm rides the same stack: the
            // Heelflip demo shows the heel name it banks where names now live
            // (a banked re-ride is the player's own — silent; lastInputByBot).
            const demoNarrate = screenRef.current === 'attract' && attractMode && lastInputByBot
            if (screenRef.current === 'play' || demoNarrate) {
                if (screenRef.current === 'play') {
                    const g = actor.grind
                    const isRoofGrind = !!(g && RAILS[g.ri] && RAILS[g.ri].id === 'roof')
                    if (isRoofGrind && !prevRoofGrind) trickStack.push({ name: 'ROOF GRIND!', pop: STACK_POP })
                    prevRoofGrind = isRoofGrind
                }
                // The line IS the chain: bank or bail empties it and the stack
                // leaves with it (the bank toast carries the full line as the
                // farewell); a cut that leaves chain:hold standing keeps it.
                if (st.chain.length === 0 && trickStack.length > 0) trickStack.length = 0
                for (const entry of trickStack) if (entry.pop > 0) entry.pop -= pdt84
                if (hud.trickStack.current) {
                    // Rebuild only when the list changes (per trick, not per
                    // frame); the pop scale writes per frame while it burns.
                    const sig = `${trickStack.length}:${trickStack.map((entry) => entry.name).join('|')}`
                    if (sig !== stackSig) {
                        stackSig = sig
                        const el = hud.trickStack.current
                        el.textContent = ''
                        const base = Math.max(0, trickStack.length - STACK_SHOW)
                        if (base > 0) {
                            const more = document.createElement('div')
                            more.textContent = `+${base}`
                            more.className = 'text-[10px] font-black italic tracking-[0.14em] text-[#ffd35e]/50 drop-shadow-[0_2px_0_rgba(0,0,0,.9)]'
                            el.appendChild(more)
                        }
                        for (let i = base; i < trickStack.length; i++) {
                            const row = document.createElement('div')
                            row.textContent = trickStack[i].name
                            row.className = 'text-sm font-black italic tracking-[0.14em] text-[#ffd35e] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] sm:text-base'
                            el.appendChild(row)
                        }
                    }
                    hud.trickStack.current.style.opacity = trickStack.length > 0 ? 1 : 0
                    const kids = hud.trickStack.current.children
                    const base = Math.max(0, trickStack.length - STACK_SHOW)
                    const pill = base > 0 ? 1 : 0
                    for (let i = base + pill; i < kids.length; i++) {
                        const entry = trickStack[i - pill]
                        const sc = entry && entry.pop > 0 ? 1 + Math.max(0, entry.pop - 0.2) * 1.1 : 1
                        kids[i].style.transform = `scale(${sc.toFixed(3)})`
                    }
                }
            } else if (hud.trickStack.current) {
                // hoisted above the screens (#5018 doctrine) — a screen that
                // isn't narrating clears the stack outright, so a name mid-pop
                // can't bleed into the replay, the recap flight or the next run.
                trickStack.length = 0
                stackSig = ''
                hud.trickStack.current.textContent = ''
                hud.trickStack.current.style.opacity = 0
                // #3941 slice 136 — the rung-chip flash retires with the screen too,
                // so a shout seconds from the timeout can't bleed into the recap,
                // the replay or the next run's opening.
                rungFlashT = 0
                // #3941 slice 156 — the kick tail retires with the screen too:
                // a dare cashed seconds from expiry can't bleed into the recap,
                // the replay or the next run's opening.
                dareKickT = 0
                // #3941 slice 159 — the kiss glow retires the same way: a tier
                // bank seconds from expiry can't bleed into the recap, the
                // replay or the next run's opening.
                flashT159 = 0
            }

            // secret-bowl foreshadowing (#3233 tail): slow, faint shimmer at the
            // western lip — the spot is hidden on purpose, but the east region
            // reads interesting. Fades out once the find is banked.
            if (secretHint) {
                const found = st.secret
                // #7780 — the hint breathes on the WORLD clock (pure tick
                // phase); the opacity snap rides the smooth breathe (the old
                // per-draw ease was a draw count, not a time).
                const breathe = Math.max(0, Math.sin(vst.tick * DT * 0.7 - 1.4))
                const targetO = found ? 0 : 0.12 + breathe * 0.36
                const m = secretHint.sprite.material
                m.opacity = targetO
                secretHint.sprite.scale.setScalar(0.85 + breathe * 0.65)
                secretHint.sprite.position.y = secretHint.sprite.userData.baseY + Math.sin(vst.tick * DT * 1.3) * 0.07
            }

            // gems (#3246): spin + bob, shrink-pop when taken
            // #3233: idle 4-point-star glint per gem + a radial pickup burst
            const newBits = actor.gemBits
            for (let i = 0; i < GEMS.length; i++) {
                if ((newBits & (1 << i)) && !(prevGemBits & (1 << i))) {
                    const g = GEMS[i]
                    burst(fx.burst, g.x, g.y, g.z, 16)
                }
            }
            prevGemBits = newBits
            gemObjs.forEach((o, i) => {
                // #7780 — the gems ride the WORLD clock: spin/bob/breathe are
                // pure functions of the tick (rate-invariant across displays,
                // frozen between harness ticks), and the take-pop/glint eases
                // step per tick delta — 60 fps play (one tick per draw) pays the
                // exact old factors; a recording is a pure function of (seed, pads).
                if (o.easeTick === undefined) o.easeTick = vst.tick
                const dT = Math.max(0, vst.tick - o.easeTick)
                o.easeTick = vst.tick
                const fPop = 1 - Math.pow(0.75, dT)
                const fGlint = 1 - Math.pow(0.78, dT)
                o.mesh.rotation.y = 0.06 * vst.tick
                o.mesh.rotation.x = 0.02 * vst.tick
                o.mesh.position.y = o.y + Math.sin(vst.tick * DT * 2.2 + o.phase) * 0.12
                o.glint.position.copy(o.mesh.position)
                const got = (actor.gemBits >> i) & 1
                const target = got ? 0.001 : 1
                const s0 = o.mesh.scale.x + (target - o.mesh.scale.x) * fPop
                o.mesh.scale.setScalar(s0)
                // the glint: a 4-point star that breathes on its own cycle —
                // bright for a moment, fades back. No light, no per-gem cost.
                const breathe = Math.max(0, Math.sin(vst.tick * DT * 2.6 + o.phase * 1.7))
                const targetO = got ? 0 : 0.18 + breathe * 0.72
                const curO = o.glint.material.opacity
                o.glint.material.opacity = curO + (targetO - curO) * fGlint
                o.glint.scale.setScalar(0.55 + breathe * 0.75)
            })

            // #7780 — pose time is the actor's own WORLD clock (tick × DT): the
            // wind-blend settles onto the same target at every recorded mark,
            // whatever wall time the machine spent between draws.
            // #10563 — the rider grammar forwards as ONE mutated buffer (zero
            // per-frame allocation): the channels stepped on the sim tick, the
            // draw passes the current values through. The ghost below stays
            // 3-arg — null poseFx, byte-exact pre-10563 ghost.
            poseBuf.pop = visPop; poseBuf.deck = visDeck; poseBuf.glean = visGlean; poseBuf.side = gleanSide
            poseSkater(rig, actor, actor.tick * DT, visSquash, visPush, visCarve, visWreck, wreckBuf.spinSign, wreckBuf.ret || 0, visNose, visCrouch, visTuck, poseBuf)

            // #3941 slice 6 — the rival rides beside the player, live play only:
            // attract skates alone, the replay re-lives the player's line solo,
            // and once the rival's own line finishes, the ghost steps aside.
            const ghostOn = !!ghostSim && !attractMode && !replayMode && screenRef.current === 'play' && !ghostSim.done
            ghostRig.g.visible = ghostOn
            if (ghostOn) poseSkater(ghostRig, ghostSim, ghostSim.tick * DT)   // #7780 world clock

            // #3325: the replay free cam — hold arrows to swing the orbit,
            // C toggles. Presentation only: the sim is untouched either way.
            const orbit = replayMode && orbitOn
            if (orbit) {
                const l = keysRef.current.ArrowLeft || keysRef.current.KeyA
                const r = keysRef.current.ArrowRight || keysRef.current.KeyD
                if (l && !r) orbitA -= 2.4 * pdt84
                else if (r && !l) orbitA += 2.4 * pdt84
                camCut = 0
            }

            // ── cameras: chase · fisheye action cam · replay cam (#3225) ────
            // Smoothing lives INSIDE a cam mode; crossing modes is a hard cut
            // (snap + white flash + FOV punch), the Tony Hawk transition grammar.
            // #3941 slice 72 — PREVIEW FLIGHT: while the plaza idles, the crane
            // flies park.tourPathAt(sim.seed) — the lease's five stations in
            // letter order, dwelling so each word reads (card-time, like every
            // presentation timer here), smoothstep between stops (the path IS
            // the easing; k below only settles the cut-in). Any input drops it
            // (skip law at the key/pointer handlers); finishing hands the lens
            // back to the chase cam with the usual hard cut. The rig still runs
            // after the path — the preview body may touch nothing, and its
            // subject is the STATION, so place() collides against the stop's
            // look point, not the distant skater.
            // #3941 slice 75: the SAME crane serves the recap flight — the
            // table swaps to flightStops (ride order), the clock to flightT,
            // the total to the flight's own n-stop length. Landing the last
            // stop finishes the run for good (the card); see finishOver.
            const flying = flightLive && screenRef.current === 'flight' && !!flightStops
            const tour = (attractMode && tourLive && !!tourStops) || flying
            const tTab = flying ? flightStops : tourStops
            const tTot = flying ? flightTotal : tourTot   // #3941 slice 82: per-seed total — arc stops dwell longer
            const tBnd = flying ? flightBnd : tourBnd
            const tN = tTab && tTab.length ? tTab.length : 1
            let tHit72 = false, tArr72 = false, wBeat72 = false
            if (tour) {
                if (flying) flightT += pdt84; else tourT += pdt84
                const tNow = flying ? flightT : tourT
                // #3941 slice 99 — measure the watching: every stop the crane has
                // LANDED on accrues held screen-time for its word, capped at the
                // stop's own hold (its dwell, plus the fly-out while the plate
                // still fills the frame — attention transfers at the next
                // landing). The tally is re-read from the clock each frame (not
                // summed), so catch-up frames and frame-rate never inflate it;
                // the landing frame counts the last stop's full dwell.
                if (flying && flightSeen) {
                    for (let fw = 0; fw < tN; fw++) {
                        if (tNow < tBnd[fw]) break
                        const wCap = fw < tN - 1 ? tTab[fw].dwell + TOUR_FLY : tTab[fw].dwell
                        const wMs = Math.min(tNow - tBnd[fw], wCap)
                        const kw = tTab[fw].word
                        if (wMs > (flightSeen[kw] || 0)) flightSeen[kw] = wMs
                    }
                }
                if (tNow >= tTot) {
                    // #3941 slice 103 — landing after the beat: the crane said
                    // the names; they are consumed here, so the card is silent.
                    if (flying) { flightEcho = ''; flightSaid = true; flightLive = false; commitDwell(); finishOver() }
                    else tourLive = false
                } else if (flying && flightEcho !== '' && tNow >= tTot - WHISPER_T) {
                    // #3941 slice 103 — THE WHISPER BEAT: the crane holds the
                    // last stop's breath pose (targets untouched, dwell reads
                    // full) while the chip names what the corpse still spells —
                    // soft low tick, no arrival cut, the amber chip grammar.
                    if (!flightSaid) { flightSaid = true; flightKickT = KICK_T; AC.playTone(240, 0.08, 'triangle', 0.04) }
                    wBeat72 = true
                    tHit72 = true
                } else {
                    // #3941 slice 82 / #4611 — SEED DWELL: stops arrive on the
                    // table's own clock (per-stop dwell), not a metronome; the
                    // arc stops where the word lands late hold longer.
                    let i72 = 0
                    while (i72 < tN - 1 && tNow >= tBnd[i72 + 1]) i72++
                    const p72 = tNow - tBnd[i72]
                    const d72 = tTab[i72].dwell
                    const a72 = tTab[i72]
                    // #3941 slice 81 / #4587 — DWELL BREATH (#4555 item 1): the
                    // fly leg brakes onto the BREATHED pose — retreat TOUR_DOLLY m
                    // along the unit station→view axis (subject-relative, stance-
                    // agnostic: #4566's traffic-side stance is untouched) — the
                    // dwell HOLDS it wide (near edge 0.76–0.84 measured live), and
                    // the arrival edge cuts pos+look to the composed frame (the
                    // drive caught the look-settle smear dragging the edge to
                    // 0.98–1.28 for a beat after arrivals). Tony Hawk beat
                    // grammar: each stop is its own shot. The camrig stays
                    // sovereign after the snap.
                    let dAx = a72.cx - a72.x, dAy = a72.cy - a72.y, dAz = a72.cz - a72.z
                    const dAd = Math.hypot(dAx, dAy, dAz) || 1
                    dAx /= dAd; dAy /= dAd; dAz /= dAd
                    if (p72 < d72 || i72 === tN - 1) {
                        if (flying) flightDolly = 1; else tourDolly = 1
                        // #4645 slice 97 — BREATH IN ITS RATIO: the dwell holds the
                        // stop's OWN depth — TOUR_DOLLY × the arrival leg's crown ratio
                        // (tourBreathScaleAt; stop 0 and floor legs = 1, byte-exact).
                        const bS72 = tourBreathScaleAt(tTab, i72)
                        if (flying) flightScale = bS72; else tourScale = bS72
                        tP72.set(a72.cx + dAx * (TOUR_DOLLY * bS72), a72.cy + dAy * (TOUR_DOLLY * bS72), a72.cz + dAz * (TOUR_DOLLY * bS72))
                        tL72.set(a72.x, a72.y + TOUR_LOOK_LIFT, a72.z)
                        if (flying) flightDwell = 1; else tourDwell = 1
                    } else {
                        const u72 = (p72 - d72) / TOUR_FLY
                        const e72 = u72 * u72 * (3 - 2 * u72)
                        if (flying) flightDolly = e72; else tourDolly = e72
                        // #3941 slice 82 / #4611 — CURVE THE CRANE: eased travel
                        // between the two BREATHED poses, bowed TOUR_ARC m toward
                        // the next corner (sin πe — zero at BOTH edges, so the
                        // pose stays continuous across segment boundaries and the
                        // dwell branch above is untouched) and lifted
                        // TOUR_ARC_LIFT m over the concrete it flies. park's
                        // tourFlyPoseAt is the single source the node laws
                        // re-derive; the look target keeps slice-81's grammar.
                        const fly72 = tourFlyPoseAt(tTab, i72, e72, TOUR_DOLLY)
                        // #4645 slice 97 — the leg's landing depth is the NEXT stop's ratio
                        if (flying) flightScale = tourBreathScaleAt(tTab, i72 + 1); else tourScale = tourBreathScaleAt(tTab, i72 + 1)
                        tP72.set(fly72.x, fly72.y, fly72.z)
                        tL72.set(fly72.lx, fly72.ly, fly72.lz)
                        if (flying) flightDwell = 0; else tourDwell = 0
                    }
                    if (i72 !== (flying ? flightI : tourI)) {
                        tArr72 = true   // beat edge: cut pos+look to the composed shot
                        if (flying) {
                            flightI = i72; flightKickT = KICK_T
                            // hand-off tick (#3941 slice 75, candidate-2 grammar):
                            // each arrival gets a soft rising triangle — the flight
                            // SOUNDS its stops, phone-safe at chip volume.
                            AC.playTone(330 + i72 * 60, 0.06, 'triangle', 0.05)
                        } else { tourI = i72; tourKickT = KICK_T; tourBlip(i72) }
                    }
                    tHit72 = true
                }
            }
            tourKickT = Math.max(0, tourKickT - pdt84 * 3.5)
            flightKickT = Math.max(0, flightKickT - pdt84 * 3.5)
            const grabAir = actor.air && actor.airTrick && actor.airTrick.grab
            // #7780 — camera answers decay on the WORLD clock: burst draws see
            // worldDt84 = 0, so an answer frozen at the value its event left is
            // the same in every recording of a route (60 fps play decays as before).
            revertCam = Math.max(0, revertCam - worldDt84)
            // big airs earn the fisheye too (#3941): when amplitude pays, sell the air in the wide lens
            const wantAction = screenRef.current === 'play' && (vst.grinding || vst.manual || grabAir || vst.stall || !!vst.railGrab || vst.airBig || revertCam > 0)
            const wantMode = tour ? 'tour' : replayMode ? 'replay' : wantAction ? 'action' : 'chase'
            if (wantMode !== camMode) { camMode = wantMode; camCut = 1 }
            camCut = Math.max(0, camCut - worldDt84 * 5)
            // #7780 — the tick span since the last draw: the chase ease spends
            // k^span, so a burst-driven recording lands the lens its tick sequence
            // implies (60 fps play: span 1 → kE === the old per-frame k).
            const camKdT = Math.max(0, vst.tick - camTick)
            camTick = vst.tick
            // #5697 slice 170 — the light answer: the sun flares with the
            // ceremony and settles back to its base. Render-time decay (it is
            // a camera answer, not a world rule — the sim's clock never sees
            // it). The base 3.1 is the sun's own constructor number.
            if (sunFlare > 0) {
                sunFlare = Math.max(0, sunFlare - worldDt84 * 0.55)   // #7780 world clock
                sun.intensity = SUN_BASE_INT + sunFlare * 1.7
            } else if (sun.intensity !== SUN_BASE_INT) {
                sun.intensity = SUN_BASE_INT
            }
            // #5697 slice 170 — the monument answers the done bit: the plaza's
            // crown turns slowly, dim steel-gold until the ladder is complete,
            // then it lights — gold emissive beating, a warm PointLight, and a
            // column of light down to the deck. "This is the top", read from
            // the attract orbit. View-side only: the geometry and the sim
            // never see it (park.js stays one height field).
            // #7780 — the monument's answers ride the WORLD clock too: the pulse
            // is a pure tick phase, and a wall-time sine scatters its pixels
            // differently in every recording of the same route.
            monIgn += ((ladderDoneRef.current ? 1 : 0) - monIgn) * Math.min(1, worldDt84 * 1.6)
            crownMon.g.rotation.y += worldDt84 * (0.25 + monIgn * 0.85)
            const monPulse = 0.75 + 0.25 * Math.sin(vst.tick * DT * 2.2)
            crownMon.gold.emissive.setRGB(0.62 * monIgn * monPulse, 0.48 * monIgn * monPulse, 0.1 * monIgn * monPulse)
            crownMon.light.intensity = monIgn * (2.2 + 1.1 * monPulse)
            crownMon.beam.material.opacity = monIgn * 0.14 * monPulse
            crownMon.gem.scale.setScalar(1 + 0.14 * monIgn * monPulse)
            // #4316 — the camera is a solid body. camPose() is the sole pose
            // source (camrig.js: mode offsets, the air pullback + landing tilt,
            // the tumble settle); place() collides the smoothed candidate with
            // the ridden height field before the lens. Chase, action, replay
            // AND orbit all run through it — free cam may clip nothing.
            const ideal = camPose(vst, { mode: camMode, attract: attractMode })
            // #11378 — THE DROP-IN ESTABLISHING LEG (stage 16, THE AMPHITHEATRE):
            // the park is named for its stepped seating, but the drop-in lens rode
            // INSIDE the podium's own corridor (the line rides it), so the bowl and
            // its house sat beside/behind the lens and the gate's piers filled the
            // spawn frame — a void where a theatre should be (the director's
            // pass-398 look; session 2's ranked gap 1, measured: at tick 240 the
            // chase lens sat at (444, 2.6, 21.2) ON the podium walk, the lens
            // never looking at the bowl's south shoulder). For the drop-in's first
            // five seconds the leg owns the lens: lifted over the stage's own box
            // (STAGE10), looking EAST across the bowl (ARC10's axis) — the tiers'
            // crescents, the house on their crests, the rim's city at dusk — the
            // way the Plaza's frame shows its crowd at the drop-in. Stage-16-gated
            // and chase-only: every other park, and orbit/tour/crown/replay/attract,
            // read zero bytes of this. The camrig solid-body solve below stays
            // sovereign — L1/L2b ride the lifted pose exactly as they ride any
            // ideal (#4316); the existing lerp eases the lens IN at the drop-in and
            // BACK to the chase when the window closes (no snap, the #3941 s72
            // grammar). The window is the done-when's own five seconds (300 ticks)
            // plus the ease-home's beat — the instrument's frame (tick 240) rides
            // inside it.
            if (sim.stage === 16 && camMode === 'chase' && !attractMode && !orbit && screenRef.current === 'play' && vst.tick < 330) {
                const stageCx = (STAGE10.x0 + STAGE10.x1) / 2
                const stageCz = (STAGE10.z0 + STAGE10.z1) / 2
                // lifted over the stage box to the top rim's crest height — high
                // enough to read the house on the crescents, low enough to stay a
                // drop-in beat, not a crane (the tiers' crests + the crowd ride at
                // eye level, the rim's city and the dusk band above them).
                ideal.pos = { x: stageCx, y: STAGE10.h + 3.9, z: stageCz }
                // east across the bowl on the orchestra point's own axis, a touch
                // down so the tier staircase, the house and the rim all frame.
                ideal.look = { x: ARC10.x + 20, y: STAGE10.h + 2.1, z: ARC10.z }
            }
            const k = camCut > 0.5 ? 1 : camMode === 'action' ? 0.3 : camMode === 'replay' ? 0.15 : 0.12
            if (orbit) {
                // #3325 free cam: full orbit around the skater, no cut, no flash
                camPos.lerp(new THREE.Vector3(vst.x + Math.sin(orbitA) * 4.8, vst.y + 2.0, vst.z + Math.cos(orbitA) * 4.8), 0.3)
                camLook.lerp(new THREE.Vector3(vst.x, vst.y + 0.9, vst.z), 0.45)
            } else if (tour && tHit72) {
                // #3941 slice 72: the crane — the eased path is the move; the
                // only smoothing left is settling the cut-in snap.
                // #4555 polish — the dwell is the beat: settle faster (0.22 →
                // 0.45 / 0.32 → 0.5) so the beat lands ON the pose, not half
                // way to it. On a 10 fps software renderer the old k needed a
                // whole dwell to converge and the plate hung low — the very
                // bottom-frame clip this pass is fixing; the cut-in still eases.
                const k72 = camCut > 0.5 ? 1 : 0.45
                camPos.lerp(tP72, k72)
                camLook.lerp(tL72, camCut > 0.5 ? 1 : 0.5)
                // #3941 slice 81 / #4587 — beat cut (#4555 item 1): the arrival
                // edge lands the lens on the composed shot. The fly's smoothstep
                // has already brought the body home; only the LOOK lags (0.5/frame
                // is a few degrees of smear per frame headless), and that smear
                // dragged the plate edge toward the bottom line for a beat after
                // arrival. Cutting pos+look on the stop-index edge makes each
                // dwell its own composed frame — THPS beat grammar, no smear.
                // The camrig clearance solve below stays sovereign after the snap.
                if (tArr72) { camPos.copy(tP72); camLook.copy(tL72) }
            } else if (crownTop && crownT > 0 && screenRef.current === 'play' && !attractMode && !replayMode) {
                // #5714 — the capstone's camera answer: the park's crown is the top
                // rung's trophy and the ceremony's whole point is that the park
                // answers its own crown — but the chase lens rides AWAY from the
                // plaza it just cleared (the rider passes the monument at the
                // clear tick, so the lit trophy ends up behind the rail). For the
                // capstone's 5.2 s this branch owns the lens: it stands off the
                // monument on the rider's own bearing — drifting slowly as the
                // rider runs on — and holds the lit crown centre-frame while the
                // card reads over it, then hands the rail back to the chase. An
                // appendage lost the fight (the chase lerp out-eased it and the
                // camera settled back on the rail); a branch owns pos+look the
                // way the crane does. The mid-rung crowns keep the chase: their
                // card names the rung, and the monument is still dim steel until
                // the ladder is done. Free-cam orbit and the tour crane still win
                // the chain — the player's lens is never stolen. View-side only:
                // the sim never sees the pan, park.js stays one height field, and
                // camrig's solid-body solve still rules below.
                const mp = crownMon.g.position
                const bx = vst.x - mp.x
                const bz = vst.z - mp.z
                const bl = Math.hypot(bx, bz) || 1
                const stand = 8.5   // m off the crown — the trophy owns the frame, the beam reads
                camPos.lerp(new THREE.Vector3(mp.x + (bx / bl) * stand, mp.y + 1.1, mp.z + (bz / bl) * stand), 0.08)
                camLook.lerp(new THREE.Vector3(mp.x, mp.y, mp.z), 0.1)
            } else {
                // #7780 — tick-delta ease: kE(Δ=1) is the old per-frame k, so
                // play never feels it; a recording's tick bursts get the exact
                // lerp their tick sequence implies instead of a draw count.
                const kE = k >= 1 ? 1 : camKdT > 0 ? 1 - Math.pow(1 - k, camKdT) : 0
                camPos.lerp(new THREE.Vector3(ideal.pos.x, ideal.pos.y, ideal.pos.z), kE)
                camLook.lerp(new THREE.Vector3(ideal.look.x, ideal.look.y, ideal.look.z), kE * 1.5 > 1 ? 1 : kE * 1.5)
            }
            // #12129 — the still's pin is applied AFTER the place solve, right
            // before camera.position.copy (see there): an earlier pin crept off
            // while the rig's ease dragged the lens toward the chase.
            let pinch = 0
            if (CAM_SOLID) {
                // Slice 72: during the preview the SUBJECT is the station the
                // lens is on — collide along station→cam so the crane frames
                // what it's filming instead of hunching over the distant board.
                if (tour && tHit72) skTmp.copy(tL72)
                else skTmp.set(vst.x, vst.y + 0.9, vst.z)
                // #9078 L10 — the crowd clock rides in: the rig reads the figure
                // table at the sim's own tick, the world seconds stepLife drives
                // the meshes with, so the column it refuses is the column shown.
                pinch = camPinch(camRig.place(camPos, skTmp, worldDt84, vst.tick))   // eased slide + rise, never under
            }
            // #12129 — the still's pin, LAST word on position: camRig.place above
            // eases the lens toward the chase law over seconds, so a pin set
            // before it creeps off (a side-by-side taken late caught the lens
            // dragged inside a ramp's embankment — black frames). Re-set here,
            // after the place solve and before the floor clamp: the pin beats
            // the chase, the keep-off floor law and the park box still rule.
            if (camPin) {
                camPos.set(camPin.p[0], camPin.p[1], camPin.p[2])
                camLook.set(camPin.l[0], camPin.l[1], camPin.l[2])
            }
            camera.position.copy(camPos)
            if (!orbit && sim.camShake > 0.01) {
                camera.position.x += (jnoise(sim.tick, 3) - 0.5) * sim.camShake * 0.5
                camera.position.y += (jnoise(sim.tick, 4) - 0.5) * sim.camShake * 0.5
            }
            // #3941 slice 217 (#7901) — THE SEAT BEAT: the latch dips the lens a
            // few centimetres and lets it breathe back out (latchBeat, armed at
            // grind:start, decayed on pdt84 below). A beat, not a shake: smaller
            // than the camShake envelope the clamp already budgets (CAM_RAIL_R's
            // slack), applied BEFORE camRig.clamp so the keep-off floor law still
            // outranks it — the catch is felt, never at the cost of the lens law.
            if (!orbit && latchBeat > 0) camera.position.y -= latchBeat * 0.045
            if (CAM_SOLID) camRig.clamp(camera.position)   // the keep-off floor outranks the shake (0.15 m of it survives)
            // #10936 — THE PARK BOX: #4316's law ends at the ring when the rider
            // pins at a clamp corner and the chase offset trails OUT into the
            // curb/building mesh — the frame died to a grey blur mid-run (scout
            // round 11). The lens takes the sim's own box, one-sided and inward:
            // push IN, never out, the same grammar as every clamp here.
            if (CAM_SOLID) {
                const box = parkBoxOf(sim.stage)
                camera.position.x = Math.max(box.xLo + CAM_BOX_MARGIN, Math.min(box.xHi - CAM_BOX_MARGIN, camera.position.x))
                camera.position.z = Math.max(box.zLo + CAM_BOX_MARGIN, Math.min(box.zHi - CAM_BOX_MARGIN, camera.position.z))
            }
            // #10454 L11 — THE FOREGROUND FADES: anything the lens→rider corridor
            // meets fades out. The solid-body laws move the camera where they can
            // (#9354 scoped the mid-line cap to the band-kit class on the seat's
            // verdict — a broad cap pulled the park lens in), so the fade is the
            // law's other half, and it is measured, not hopeful: on the judged
            // runs the corridor met bus stops, palms, signs and lamps for up to
            // 0.22 s before this law (repro at head a2b927b). grindcamcheck's L11
            // row bounds the opaque window at FADE_WINDOW_MAX ticks — a moment.
            if (CAM_SOLID) {
                const hits = corridorHits(camera.position, { x: vst.x, y: vst.y, z: vst.z }, FADE_PROPS)
                fadeState.step(hits, worldDt84 > 0 && worldDt84 <= 0.5 ? worldDt84 : 1 / 60)
                for (const g of fadeGroups) {
                    const o = fadeState.opac[g.ci]
                    if (Math.abs(o - g.last) > 0.004) { applyKitFade(g.grp, o); g.last = o }
                }
            }
            // #3941 slice 116 — bank the lens into the carve (#4316 L6). Pure
            // orientation: roll the up-vector about the forward axis by camBank
            // of the world-ticked visCarve, then lookAt. The solid-body pass has
            // already resolved the POSITION, so L1–L5 are untouched; the bank
            // rides visCarve, so replays, banked lines, the ghost and attract all
            // bank exactly where they carve, and eases level in the air.
            visBank = orbit ? 0 : camBank(visCarve, camMode)
            if (visBank !== 0) camera.up.copy(UPV).applyQuaternion(TMPQ.setFromAxisAngle(TMPV.copy(camLook).sub(camera.position).normalize(), visBank))
            else camera.up.copy(UPV)
            camera.lookAt(camLook)
            // #4369 item 6: the pin buys lens — at the pin THPS widens so the
            // skater keeps their size in frame while the geometry crowds in.
            // #3941 slice 138 — and the CRUISE lens opens with SPEED: the wider the
            // board runs, the more lens it gets (FOV_RIDE · rideJuice of live speed),
            // so a bomb streaks and a crawl stays tight; action/replay keep framing.
            // An honest gauge off committed speed.
            const fov = CAM_FOV[camMode] + (orbit ? 0 : camCut * 10 + (CAM_SOLID ? FOV_PIN * pinch : 0) + (camMode === 'chase' ? FOV_RIDE * rideJuice(vst.speed) : 0))
            if (Math.abs(fov - camera.fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix() }
            if (hud.cut.current) hud.cut.current.style.opacity = orbit ? 0 : (camCut > 0.01 ? (camCut * 0.26).toFixed(3) : 0)
            // #3941 slice 72 — the tour chip names the station the crane is on;
            // it pops on arrival (KICK_T, chip grammar) and dims mid-flight so
            // the DWELL reads as the beat. Gone the moment the tour drops.
            // #7429 — and gone on the COLD-LOAD ATTRACT: the title column is the
            // attract's one message, and a station chip floating over it (or over
            // the tagline at phone width) is world chrome riding the title stack.
            // The recap flight keeps its chip — that screen has no title column.
            if (hud.tourChip.current) {
                const el72 = hud.tourChip.current
                if (tour && tHit72 && tTab && !attractMode) {
                    // #3941 slice 103 — on the whisper beat the chip is no
                    // longer naming a station: it recites the salvage.
                    if (wBeat72) el72.textContent = flightEcho
                    else {
                        const s72 = tTab[flying ? flightI : tourI]
                        el72.textContent = `${s72.k} · ${s72.word}`
                    }
                    el72.style.opacity = Math.min(1, 0.5 + 0.42 * (flying ? flightDwell : tourDwell) + 0.3 * ((flying ? flightKickT : tourKickT) / KICK_T)).toFixed(3)
                    el72.style.transform = `translate(-50%,0) scale(${(1 + 0.16 * ((flying ? flightKickT : tourKickT) / KICK_T)).toFixed(3)})`
                } else el72.style.opacity = '0'
            }
            // #4555 polish — clean shot: while the crane flies, the lower-half
            // attract text steps out of the way of the letters it previews.
            if (hud.tourHide.current) hud.tourHide.current.style.opacity = tour ? '0' : '1'
            if (JUDGE_CAM) {
                // #7780 judging camera: side-on, fixed distance, a pure function
                // of the skater's state — it overrides everything above (shake,
                // bank, solid-body solve, speed FOV included), so the view is a
                // deterministic function of the route alone.
                const jh = vst.heading || 0
                camera.position.set(vst.x + Math.sin(jh) * 3.6, vst.y + 1.3, vst.z - Math.cos(jh) * 3.6)
                camera.up.copy(UPV)
                camera.lookAt(vst.x, vst.y + 0.75, vst.z)
                if (Math.abs(camera.fov - 35) > 0.05) { camera.fov = 35; camera.updateProjectionMatrix() }
            }
updateSkyRig(camera)   // #8858 — the sky rig rides the lens (draw-only)
            // #9131 — the shadow frustum rides the skater: sun and target move
            // together so the ±22 m window stays centred on the rider. The light
            // DIRECTION is the same offset the static setup had (SUN_OFF — the
            // disc's own direction from the subject), so the shadow angle never
            // changes — only its
            // resolution where it is seen. Two vector writes per frame; the
            // shadow map re-renders on the draw below anyway, and the frozen-
            // frame door above skips the whole draw when the world did not move.
            if (SHA) {
                sun.position.set(vst.x + SUN_OFF.x, vst.y + SUN_OFF.y, vst.z + SUN_OFF.z)
                sun.target.position.set(vst.x, vst.y, vst.z)
                sun.target.updateMatrixWorld()
            }
            const tr84 = PERF ? performance.now() : 0
            renderer.render(scene, camera)
            if (PERF) { const d84 = performance.now() - tr84; fRender84 += d84; fView84 = tr84 - tf84 - fSim84 }
            // #3941 slice 109 — stamp the audit views against THIS rendered frame:
            // render() has just run camera.updateMatrixWorld + the scene graph
            // walk, so these projections are pixel-true to the pixels the
            // readback will see (see RENDER_STAMP above).
            if (import.meta.env.DEV) {
                RENDER_STAMP.feet = projectFeet(actor.heading)
                RENDER_STAMP.rig = projectRigBody()
                RENDER_STAMP.letters = projectLetters()
            }

            // HUD (imperative — no React state churn at 60 Hz)
            // #10936 — THE EDGE TELL: the clamp holds the board at the boundary
            // byte-identical (the #8161 witness HOLDS the edge, and a sim-side
            // response at the clamp moves 30 pinned routes — measured red,
            // ALL GREEN without) while CRUISE_MIN (#8520) keeps the meter at
            // cruise, so the read the scout's 55 s pin lacked lived nowhere.
            // A grounded board frozen in place for 0.8 s of world time IS at
            // the edge: the chip speaks it. Cabinet-side — the sim hears no
            // byte of it (#10865's law).
            const pinned = st.mode === 'run' && !st.air && st.speed > 2 && Math.hypot(st.x - hud.edgePin.x, st.z - hud.edgePin.z) < 0.03
            hud.edgePin.t = pinned ? hud.edgePin.t + worldDt84 : 0
            hud.edgePin.x = st.x
            hud.edgePin.z = st.z
            // Scout r28 (#13197) — the edge tell DIES WITH THE RUN: pinned at
            // the rim when TIME! lands, it stayed lit over the replay/over
            // screens on both form factors (measured: "THE EDGE — STEER OFF"
            // printed between "83130 PTS" and the goal line at 1280x720, and
            // over the phone over card at 390x844) — advice for a ride that
            // is over, reading like a stray title on the results card. The
            // play screen is the only home a tell has.
            if (hud.edgeTell.current) hud.edgeTell.current.style.opacity = (hud.edgePin.t > 0.8 && screenRef.current === 'play') ? '1' : '0'
            if (hud.score.current) hud.score.current.textContent = st.score
            if (hud.time.current) hud.time.current.textContent = st.mode === 'run' ? fmt(st.timeLeft) : '∞'
            // #3941 slice 145 — RISK on the PTS line: while a grind pays above base,
            // the money chip names the multiplier it's paying in (read = commit —
            // st.grindRisk IS the percent per spark). Plaza steel stays bare `N PTS`
            // byte-exact; the pill IS the premium. (The replay-only gold chip cannot
            // carry it: hud.speed's element mounts on the replay screen alone — the
            // first live leg proved the write path dead in play, honest re-home.)
            // #3941 slice 162 — THE RUNG SPEAKS THE FRACTION (slice-160's honest gap
            // #1, still open): a bal-0.3 hold on the deckedge banks peak 23 against
            // ceiling 90 and pays nothing — correct, the tier is a deep-hold prize —
            // but the rung said nothing about HOW the peak was earned. The pill now
            // names the depth: peakHold159/ceilHold160 are the SAME-TICK mirrors of
            // the wire (riskTell / grindRisk), so the fraction is read = commit. It
            // rides its OWN gate, not the chain's — a pure hold pays trickle without
            // naming a trick (sim.js 1379), so chain stays 0 and the chain-gated pill
            // would be mute exactly when the depth matters. Plaza steel can never
            // speak it (grindRisk 0 → no tell → no peak): bare stays bare,
            // byte-exact. The hold survives the air (slice 159), so the fraction
            // rides the pop too — the banked peak is the number the landing judges.
            // The tier rule is untouched: the fraction is the tell, not the law.
            //
            // SLICE 163 — THE FRACTION NAMES THE RUNG (slice-162's honest gap). The
            // fraction named the CEILING, not the rung that pays: kissTier160 is
            // 88/90 × ceiling, so a bal-1.14 deckedge ride read 89/90 while the kiss
            // wanted 88 — the last unit the cap's shadow — and the chip never said
            // which side of the rung the pair sat on. The denominator is now
            // kissTier160() itself, the rung the kiss wants: the fraction reads
            // peak-over-rung and the side is the visible comparison — 70/88 is below,
            // 89/88 over (the kiss pays), and the roof's 66/66 is exactly the depth
            // slice-160's roof kiss pays — readout and law finally agree. The tier
            // rule is untouched (the fraction is still the tell, not the law), and on
            // the ledge the rung IS the ceiling (22), so that steel's numbers never
            // move. Plaza stays bare by the same pair gate. Slice 164 amended the
            // tail in place (the slice-160/161/163 precedent): the fraction now
            // carries the SEAT — seat164, the rail id the banked peak was last
            // updated on, uppercased — so `89/88 DECKEDGE` says where the number
            // came from, not just how deep it sits against the rung.
            const frac163 = peakHold159 > 0 && ceilHold160 > 0 ? `${peakHold159}/${kissTier160()}${seat164 ? ` ${seat164.toUpperCase()}` : ''}` : ''
            // #3941 slice 217 (#7901) — the combo chip carries the live line: while
            // the RAIL LINE window is open the chip names the tier (steels linked +
            // 1 — the first steel is the line's root, each paid link a rung), and
            // the tick the line dies the tier goes quiet (lineLive reads the sim's
            // own window — read = commit, the chip can never over-promise a link
            // the window already lost). The LINE LOST tell is the sim's own msg;
            // this is the standing read. The tier RIDES the chip's tail: the
            // slice-145/162/163/164 money line stays byte-identical (its pins
            // read it — the segment appends after it, never on a moved surface),
            // and a chain with no line keeps the chip byte-exact (lineN 0 → no
            // segment).
            const lineTxt = st.lineLive && st.lineN >= 1 ? `LINE \u00d7${st.lineN + 1}` : ''
            if (hud.combo.current) hud.combo.current.textContent = st.chain > 0 ? `${st.chainPts} PTS${st.grindRisk > 0 ? ` RISK \u00d7${(1 + st.grindRisk / 100).toFixed(1)}` : ''}${frac163 ? ` \u00b7 ${frac163}` : ''}` : frac163 ? `RISK ${frac163}` : ''
            if (lineTxt && hud.combo.current) hud.combo.current.textContent = hud.combo.current.textContent ? `${hud.combo.current.textContent} \u00b7 ${lineTxt}` : lineTxt
            if (hud.mult.current) hud.mult.current.textContent = st.chain > 0 ? `x${Math.min(st.chain + 1, 10)}` : ''
            // #9419 (squad slice — the line trace): the live line readout — the
            // unbanked line's points × multiplier, the eye's home mid-run. It
            // reads the very pair the bank pays (chainPts × mult IS the bank's
            // own product — #3233 read=commit), lives exactly as long as the
            // chain (the tick it banks or bails, chain → 0, it clears), and
            // pulses on every growth. Cabinet-side pulse on the pdt84 clock —
            // the slice-8 presentation law: no sim field, no RUN_V.
            if (st.chainPts > lastLinePts) linePulse = 0.18
            lastLinePts = st.chainPts
            if (linePulse > 0) linePulse = Math.max(0, linePulse - pdt84)
            if (hud.lineReadout.current) {
                const live = st.chain > 0
                hud.lineReadout.current.textContent = live ? `${st.chainPts}\u00d7${st.mult}` : ''
                const k = linePulse / 0.18
                hud.lineReadout.current.style.opacity = live ? '1' : '0'
                hud.lineReadout.current.style.transform = `translate(-50%,0) scale(${(1 + 0.22 * k).toFixed(3)})`
            }
            // #3941 slice 156 — the kick timer decrements with the cabinet's own
            // pdt84 and retires on expiry; the msg tail and the flash suffix
            // below both read it, so ONE clock governs both voices.
            if (dareKickT > 0) dareKickT -= pdt84
            // #3941 slice 159 — the kiss glow decays on the SAME cabinet clock as
            // the kick tail, so one pdt84 governs both lights.
            if (flashT159 > 0) flashT159 -= pdt84
            if (latchBeat > 0) latchBeat = Math.max(0, latchBeat - pdt84 * 5)   // #3941 slice 217 — the seat beat breathes out in ~0.2 s on the SAME cabinet clock as the kick tail and the kiss glow: one pdt84 governs all three lights
            if (hud.msg.current) {
                // the tail rides ONLY a lit DAREDEVIL shout (slice-136 doctrine:
                // a tail upgrades the shout verbatim, never a word of its own —
                // the regex admits nothing outside the DAREDEVIL family, and the
                // shout keeps its exact name)
                const kickTail = dareKickT > 0 && dareKickTxt && /^DAREDEVIL/.test(sim.msg) ? dareKickTxt : ''
                hud.msg.current.textContent = st.tick && sim.msgT > 0 ? `${sim.msg}${kickTail}` : ''
            }
            if (hud.flash.current) {
                // #3941 slice 148 — the red mirror: the bank pays green `+N`, the ground
                // collects red `−N` (its own self-clearing flash; bank wins a same-tick
                // overlap, which the sim cannot produce — bail clears the line before any
                // bank can fire). Empty color restores the docked green for the next bank.
                // #3941 slice 151 — the green third of the slot: a survived dare pays its
                // own `+N` (hot green, its own hue); the priority chain only GREW — bank
                // and cut keep slice-148's slots first, so a bill landing 0.3 s after a
                // dare cash still speaks, and dare never stacks over either.
                const bk = sim.bankFlashT > 0, ct = !bk && sim.cutFlashT > 0, dk = !bk && !ct && sim.dareFlashT > 0
                const ft = bk ? sim.bankFlashT : ct ? sim.cutFlashT : sim.dareFlashT
                // #3941 slice 153 — the green third names its kitchen: the
                // simmer's dominant feed rides the flash (`+428 · RAIL`), the
                // purse's price unchanged (the name is the purse's voice).
                // #3941 slice 156 — the kick suffix rides the GREEN dare third
                // ALONE (bank and cut stay slice-148/150-pure): `+42 · KICK
                // +2.21 · RAIL` — the kick speaks next to the money it bought,
                // the kitchen's name keeps its tail slot.
                const kickSuffix = dareKickT > 0 ? dareKickTxt : ''
                hud.flash.current.textContent = bk ? `+${sim.bankFlashPts}` : ct ? `\u2212${sim.cutFlashPts}` : dk ? `+${sim.dareFlashPts}${kickSuffix}${sim.dareFlashSrc ? ` \u00b7 ${sim.dareFlashSrc}` : ''}` : ''
                hud.flash.current.style.opacity = bk || ct || dk ? Math.min(1, ft * 2) : 0
                hud.flash.current.style.color = ct ? '#ff6b6b' : dk ? '#6bff5e' : ''
                // #3941 slice 159 + slice 160 — THE KISS GETS A GLOW: a tier bank
                // (peakHold cleared the run's earned rung — kissTier160) wears an
                // additive white textShadow for the same
                // 1.2 s window as the sim's own dare flash — plain banks (and
                // every non-dare flash) clear it, so the glow IS the tier tell.
                hud.flash.current.style.textShadow = dk && flashT159 > 0 ? `0 0 ${Math.round(10 + 14 * flashT159)}px rgba(255,255,255,${(0.75 * flashT159).toFixed(3)})` : ''
            }
            // #3941 slice 153 — THE SIMMER SIMMERS ON SCREEN: while the wire's
            // purse is armed the chip speaks the pending cash AND the share the
            // dwell is cooking into it (read = commit, mid-ride — the number
            // the landing pays is this chip's number, ticking). The cap gets
            // its own voice: one chirp the tick the simmer seals at +100,
            // play-gated like every sound here (the hunt's attract stays ducked).
            if (hud.simmer.current) {
                const sm153 = st.dareSimmer || 0
                if (st.dare > 0) {
                    // #3941 slice 157 — THE PAID PURSE SHOUTS ITS NUMBER (#5556
                    // gap #3): at/over the pay floor (160 — mirrors sim.js's
                    // DARE_PAY_FLOOR, the byte the settle pays by) the simmer
                    // ladder stops whispering and the chip shouts the purse
                    // itself: `DARE +<n>`. Below the floor the pending voice
                    // stands byte-identical (slice 153/156). The paid color
                    // rides the seal gold — the slot's hot green belongs to
                    // the flash's dare third alone (slice-151 law, once).
                    const paid157 = st.dare >= 160
                    hud.simmer.current.textContent = paid157
                        ? `DARE +${st.dare}`
                        : sm153 >= 100
                            ? `DARE +${st.dare} \u00b7 SIMMER CAPPED +100`
                            : `DARE +${st.dare} \u00b7 SIMMER ${sm153}/100`
                    hud.simmer.current.style.color = paid157 ? '#ffd166' : sm153 >= 100 ? '#ffb05e' : '#ff8a3d'
                    hud.simmer.current.style.opacity = '1'
                } else hud.simmer.current.style.opacity = '0'
                if (sm153 >= 100 && prevSm153 < 100 && screenRef.current === 'play') audioController.playSweep(660, 990, 0.12, 'triangle', 0.05)
                prevSm153 = sm153
            }
            // #3941 slice 153 — the hunt's title card: arms on the DARE style's
            // edge (world clock, tick section), fades in over 0.5 s and out
            // over the last 0.6 s; the player's own tap clears it (attract-gated).
            if (hud.huntCard.current) {
                hud.huntCard.current.style.opacity = attractMode && huntCardT > 0
                    ? String(Math.max(0, Math.min(1, (3.5 - huntCardT) / 0.5, huntCardT / 0.6)))
                    : '0'
            }
            // #5697 slice 170 — the crown card fades in over 0.35 s and out
            // over the last 0.7 s of the ceremony's world clock (the capstone
            // holds longer — the biggest moment in the park gets the longest
            // read). The loop owns the opacity; the tick armed the words.
            if (hud.crown.current) {
                const crownLen = crownTop ? 5.2 : 3.2
                hud.crown.current.style.opacity = crownT > 0
                    ? String(Math.max(0, Math.min(1, (crownLen - crownT) / 0.35, crownT / 0.7)))
                    : '0'
            }
            // #3941 slice 158 — the rung kick GETS ITS FACE: slice 136 wrote
            // this tell (#5251) to `hud.speed`, the chip that only mounts
            // inside the replay block — dead in play (the README slice-145
            // note). The play-side twin (`hud.speedPlay`, data-q="speed-play")
            // mounts inside the play block, so the MOUNT is the gate: no
            // screen test here, nothing writes a play chip while the tape
            // plays, and replay keeps its own chip untouched. The flash fades
            // like hud.flash (`min(1, t*2)`) and self-clears text AND opacity
            // on expiry, so nothing bleeds across screens (the screen-exit
            // branch also zeroes rungFlashT every non-play frame).
            if (hud.speedPlay.current) {
                if (rungFlashT > 0) {
                    rungFlashT -= pdt84
                    if (rungFlashT > 0) {
                        hud.speedPlay.current.textContent = rungFlashTxt
                        hud.speedPlay.current.style.opacity = Math.min(1, rungFlashT * 2)
                    } else {
                        hud.speedPlay.current.textContent = ''
                        hud.speedPlay.current.style.opacity = 0
                    }
                }
            }
            // #3941 slice 167 — SPEED IS FELT AS SPEED (#5668): the streak
            // field opens where the ride-tell saturates (STREAK_V0 = RIDE_FAST)
            // and fulls a breath under the ceiling; the gate eases like visTuck
            // and the flow ticks on the presentation clock, so pause freezes it
            // mid-air. MOUNT IS THE GATE (slice-156 doctrine) and the field is
            // `absolute inset-0 overflow-hidden` INSIDE the stage root: slice
            // 165's --rail-w inset frames it for free — no ray paints over the
            // wood at any width. Idle writes ONE byte (the container gate); the
            // rays keep their last frame underneath, invisible.
            if (hud.streaks.current) {
                const gWant = Math.max(0, Math.min(1, (st.speed - STREAK_V0) / (STREAK_V1 - STREAK_V0)))
                visStreak += (gWant - visStreak) * 0.1
                const idle167 = visStreak < 0.004
                hud.streaks.current.style.opacity = idle167 ? '0' : '1'
                if (!idle167) {
                    streakFlow = (streakFlow + pdt84 * (0.35 + 1.9 * visStreak)) % 1
                    const kids167 = hud.streaks.current.children
                    for (let i = 0; i < kids167.length; i++) {
                        const u167 = (streakFlow + i * 0.6180339887) % 1
                        kids167[i].style.transform = `rotate(${STREAK_ANG[i]}deg) translateX(${(12 + u167 * 63).toFixed(2)}vmin) scaleX(${(0.6 + 1.5 * visStreak).toFixed(3)})`
                        kids167[i].style.opacity = (visStreak * Math.sin(Math.PI * u167) * STREAK_A[i]).toFixed(3)
                    }
                }
            }
            // manual live tell (#3233 tail): name + honest growing value.
            // manualPts is the exact commit formula, so what ticks up is what pays.
            if (hud.manual.current) {
                const nm = st.manualName
                if (nm) {
                    if (prevManualName && prevManualName !== nm) manualPunch = 0.5
                    prevManualName = nm
                    hud.manual.current.textContent = `${nm} +${st.manualPts}`
                    hud.manual.current.style.color = nm === 'MANUAL 180' ? '#ffd35e' : '#ffffff'
                    hud.manual.current.style.opacity = 1
                } else {
                    prevManualName = null
                    hud.manual.current.style.opacity = 0
                }
                if (manualPunch > 0) manualPunch -= pdt84
                hud.manual.current.style.transform =
                    `translate(-50%,0) scale(${(1 + Math.max(0, manualPunch) * 0.7).toFixed(3)})`
            }
            // switch stance tell (#3941 slice 3): the ONE chip — it reads the
            // exact flag the economy pays by (stanceOf/sim.sw), never promises.
            if (hud.switchT.current) {
                const on = st.stance === 'switch'
                hud.switchT.current.textContent = 'SWITCH +25%'
                hud.switchT.current.style.opacity = on ? (0.78 + 0.22 * Math.abs(Math.sin(performance.now() / 380))).toFixed(3) : 0
            }
            // rig wink tell (#3941 slice 20): the chip prints the exact units
            // the physics pays by (read = commit #3233) — and never rides a
            // barefoot run: zero units, zero chip, the plaza stays quiet.
            if (hud.rigChip.current) {
                const rg = st.rig
                const parts = []
                if (rg.pop > 0) parts.push(`OLLIE +${(rg.pop * RIG_POP).toFixed(2)}`)
                if (rg.roll > 0) parts.push(`SPEED +${Math.round(rg.roll * RIG_ROLL * 100)}%`)
                if (rg.land > 0) parts.push(`LAND +${rg.land * RIG_LAND}\u00b0`)
                // save banks (#3941 slice 23): the pocket counts honestly — ×n
                // when pads have banked extra saves, the live bank fraction while
                // one is still being funded, SAVE SPENT only when a lid rider has
                // cashed theirs with nothing left behind. (#10633: the chip wears
                // the shelf's plain words — SLAM SAVE is the helm's own promise.)
                if (st.saveLeft > 1) parts.push(`\u26d1 SLAM SAVES \u00d7${st.saveLeft} READY`)
                else if (st.saveLeft > 0) parts.push('\u26d1 SLAM SAVE READY')
                else if (rg.land > 0 && st.saveBank > 0) parts.push(`\u26d1 NEXT SAVE ${Math.round(st.saveBank * 100)}%`)
                else if (rg.save > 0) parts.push('\u26d1 SAVE SPENT')
                hud.rigChip.current.textContent = parts.join(' \u00b7 ')
                const rigVis = parts.length > 0 && (screenRef.current === 'play' || screenRef.current === 'replay')
                hud.rigChip.current.style.opacity = rigVis ? '0.85' : '0'
            }
            // stance tell (#11932): the run's own voice on the chosen stance —
            // the SAME read the shelf speaks (stanceRead is the one source), plus
            // the channel the ride is exercising NOW. Bare rig: GEAR FIRST, the
            // shelf's own line; baseline stance: the chip stays home, as every
            // barefoot law holds. The sim is read, never written.
            if (hud.stanceTell.current) {
                const chan = st.air ? (st.vy > 0.5 ? 'pop' : null)
                    : st.manualT > 0 ? 'land'
                        : pad().b ? 'roll' : null
                const say = stanceTell(runRig, riderTellRef.current, chan)
                hud.stanceTell.current.textContent = say ?? ''
                const tellVis = say != null && (screenRef.current === 'play' || screenRef.current === 'replay')
                hud.stanceTell.current.style.opacity = tellVis ? '0.85' : '0'
            }
            // #12293 — the persona paint rides the SAME frame mirror: the choice
            // the tell speaks is the choice that tints the rig. One id compare
            // per frame; the repaint fires only on an actual swap (rider.js's
            // paint watch, the board's own pattern). The sim is read, never
            // written; the ghost and the Node path never wear a persona.
            syncPersonaPaint(rig, riderTellRef.current)
            // special meter tell (#3941 slice 4): the ONE chip, three honest voices —
            // segments show the charge itself, READY repeats the sim's own flag, and
            // the gold countdown is the exact clock the ×2 pays by (read = commit).
            if (hud.special.current) {
                const el = hud.special.current
                if (st.specialT > 0) {
                    el.textContent = `SPECIAL ×2 ${st.specialT.toFixed(1)}`
                    el.style.opacity = (0.8 + 0.2 * Math.abs(Math.sin(performance.now() / 150))).toFixed(3)
                    el.style.color = '#ffd35e'; el.style.borderColor = 'rgba(255,211,94,.7)'
                } else if (st.specialReady) {
                    el.textContent = 'SPECIAL READY'
                    el.style.opacity = (0.7 + 0.3 * Math.abs(Math.sin(performance.now() / 260))).toFixed(3)
                    el.style.color = '#7dffb0'; el.style.borderColor = 'rgba(125,255,176,.6)'
                } else if (st.charge > 0) {
                    el.textContent = `SPECIAL ${'\u25a0'.repeat(st.charge)}${'\u25a1'.repeat(Math.max(0, SPECIAL_MAX - st.charge))}`
                    el.style.opacity = '0.85'
                    el.style.color = '#8fd3ff'; el.style.borderColor = 'rgba(143,211,255,.5)'
                } else el.style.opacity = '0'
            }
            if (hud.tint.current) hud.tint.current.style.opacity = st.specialT > 0 ? (0.10 + 0.05 * Math.abs(Math.sin(performance.now() / 200))).toFixed(3) : '0'
            // challenge routing tell (#3941 slice 5): the ONE chip — it reads
            // the same chal/revCount flags the payouts fired by, top-right so
            // the goal tours the screen with the tour. Honest by construction:
            // the progress tail mirrors the exact objProgress the gate closes
            // on (#3941 slice 7 generalised what used to be hard-coded
            // twin-revert: same numbers on stage 0, any ×N goal reads honest).
            if (hud.chalChip.current) {
                const el = hud.chalChip.current
                const objs = STAGES[st.stage]?.objs ?? CHALLENGES
                const goal = st.chal < objs.length ? objs[st.chal] : null
                const prog = st.objProgress && st.objProgress.need > 1 ? ` ${st.objProgress.have}/${st.objProgress.need}` : ''
                el.textContent = goal
                    ? `GOAL ${st.chal + 1}/${objs.length} · ${goal.short}${prog}`
                    : `CHALLENGE \u2713 ${objs.length}/${objs.length}`
                el.style.color = goal ? '#8fd3ff' : '#ffd35e'
                el.style.borderColor = goal ? 'rgba(143,211,255,.5)' : 'rgba(255,211,94,.7)'
                // #10455 — the goal list rides the pause ledger; zero ink.
                el.style.opacity = '0'
            }
            // spot sentence tell (#3941 slice 21): the ONE chip — it reads the
            // same spotArmed/spotOut/spotDone flags the payout gates by
            // (read = commit, #3233). The ask names the sentence and its
            // money; once paid, the gold check rides the rest of the run
            // like the stage crown rides the ladder. #slice 27: the gold text
            // prints spotPts — the exact money the depth-scaled payout paid,
            // never the constant (the floor prompts may still say 600).
            if (hud.spotChip.current) {
                const el = hud.spotChip.current
                el.textContent = st.spotDone
                    ? `SPOT LINE \u2713 +${st.spotPts}`
                    : st.spotOut
                        ? `SPOT \u00b7 LAND IT \u2192 MANUAL +${SPOT_LINE_PTS}`
                        : `SPOT \u00b7 GRIND IT \u2192 LAND OUT +${SPOT_LINE_PTS}`
                el.style.color = st.spotDone ? '#ffd35e' : '#7dffb0'
                el.style.borderColor = st.spotDone ? 'rgba(255,211,94,.7)' : 'rgba(125,255,176,.55)'
                el.style.opacity = st.spotArmed && st.phase === 'play' ? '0.85' : '0'
            }
            // career stage tell (#3941 slice 7): the ONE chip naming the rung —
            // gold while the ladder has rungs left to crown, green once the
            // night's rung is cleared. Reads st.stage/stageClear, nothing else.
            if (hud.stageChip.current) {
                const el = hud.stageChip.current
                const sg = STAGES[st.stage] ?? STAGES[0]
                // #5697 slice 170 — THE FINAL CARD wears its own name: the top
                // rung's chip carries the crown and pure gold, so the hardest
                // card in the park no longer looks like the easiest one. The
                // cleared state stays green (the crown's own colour is the
                // rung's identity, the check is the run's fact).
                const topRung = st.stage === STAGES.length - 1
                el.textContent = st.stageClear
                    ? `${topRung ? '\u{1F451} ' : ''}STAGE ${st.stage + 1} \u2713 ${sg.short}`
                    : `${topRung ? '\u{1F451} ' : ''}STAGE ${st.stage + 1}/${STAGES.length} \u00b7 ${sg.short}`
                el.style.color = st.stageClear ? '#7dffb0' : topRung ? '#ffd700' : '#ffd35e'
                el.style.borderColor = st.stageClear ? 'rgba(125,255,176,.6)' : topRung ? 'rgba(255,215,0,.8)' : 'rgba(255,211,94,.5)'
                // #10455 — the stage tell rides the pause ledger; zero ink.
                el.style.opacity = '0'
            }
            // rival ghost tell (#3941 slice 6): the ONE chip — it reads the
            // ghost sim's live score/letters (the same numbers the verdict pays
            // out), so it can't over-promise. Pink, under the special meter in
            // the phone-safe right column; pulses + pings when the rival is on
            // your tail (< 7 m).
            // #10829 — THE FROZEN CHIP: during a contract hold the race chip
            // stands still at whatever the reset armed it to. A drive's sync
            // draws run inside one page.evaluate, where React cannot mount the
            // play screen's chips — the FIRST drive saw no chip DOM and
            // advanced nothing, later drives saw mounted chips and advanced
            // them, and the contract's final JSON split on the mount race.
            // hold84's own law (#3941 slice 86: a held world owes no history)
            // applied to the chips: live play never holds — byte-identical.
            if (hud.rival.current && !contractHoldsLoop()) {
                const el = hud.rival.current
                if (!ghostSim || attractMode || replayMode || screenRef.current !== 'play') {
                    el.style.opacity = '0'; prevGhostProx = false; prevRaceLead = null; paceSamples.length = 0; wordSamples.length = 0; paceFlipTracker = null; paceFlip = null; paceFlipN = 0
                } else {
                    const rl = Object.keys(ghostSim.letters).length
                    const close = Math.hypot(ghostSim.x - sim.x, ghostSim.z - sim.z) < 7
                    // #3941 slice 182 — THE RACE READS: the chip grows the
                    // verdict's own axes mid-run. raceDelta reads the live
                    // facts on the same two axes the buzzer pays out — money
                    // decides first, the word breaks a money tie — and the
                    // chip wears the lead's colour: green ahead, red behind,
                    // the rival's pink on a dead heat. It can never flatter:
                    // behind is behind.
                    const rd = ghostSim.done ? null : raceDelta(
                        { score: sim.score, letters: Object.keys(sim.letters).length },
                        { score: ghostSim.score, letters: rl })
                    // #3941 slice 183 — THE PACE VOICE: sample the money-axis
                    // delta on the sim's own clock — tick-stamped, so the read
                    // is frame-rate independent — and trim the ring to the
                    // window. Thin history is silence: paceRead speaks only
                    // once the span fills, and never guesses before that.
                    // #3941 slice 184 — the word ring rides the same clock:
                    // lettersDelta sampled and trimmed beside it, so the
                    // voice can hear the word when money is tied.
                    if (rd) {
                        const tk = sim.tick
                        if (!paceSamples.length || paceSamples[paceSamples.length - 1].tick !== tk) paceSamples.push({ tick: tk, delta: rd.scoreDelta })
                        if (!wordSamples.length || wordSamples[wordSamples.length - 1].tick !== tk) wordSamples.push({ tick: tk, delta: rd.lettersDelta })
                        while (paceSamples.length > 1 && tk - paceSamples[0].tick > PACE_WINDOW) paceSamples.shift()
                        while (wordSamples.length > 1 && tk - wordSamples[0].tick > PACE_WINDOW) wordSamples.shift()
                    }
                    const { pace } = paceReads()
                    el.textContent = ghostSim.done
                        ? `RIVAL FINISHED \u00b7 ${ghostSim.score}`
                        : `RIVAL ${ghostSim.score} \u00b7 LETTERS ${rl}/5${close ? ' \u00b7 CLOSE' : ''} \u00b7 ${raceReadText(rd)}${pace ? ` \u00b7 ${pace.word}` : ''}`
                    el.style.color = !rd ? '#ff9de2' : rd.lead === 'AHEAD' ? '#7dffb0' : rd.lead === 'BEHIND' ? '#ff6b6b' : '#ff9de2'
                    el.style.borderColor = !rd ? 'rgba(255,157,226,.6)' : rd.lead === 'AHEAD' ? 'rgba(125,255,176,.6)' : rd.lead === 'BEHIND' ? 'rgba(255,107,107,.6)' : 'rgba(255,157,226,.6)'
                    // #10455 — the rival chip rides the pause ledger; the race's
                    // VOICE stays (the pings above are audio, not ink).
                    el.style.opacity = '0'
                    if (close && !prevGhostProx && ghostPingCd <= 0) {
                        AC.playTone(1180, 0.05, 'square', 0.05); AC.playTone(1480, 0.07, 'square', 0.05, 0.05)
                        ghostPingCd = 90
                    }
                    prevGhostProx = close
                    // slice 182 — the overtake beat: crossing from behind to
                    // ahead fires ONE rising call per run — the counter gates
                    // it (0 fires, 1 never re-arms), so the count in the
                    // contract state IS the one-shot proof. A distinct voice
                    // from the proximity ping: triangle, not square; lower,
                    // warmer — this is the race turning, not the rival closing.
                    if (rd && prevRaceLead === 'BEHIND' && rd.lead === 'AHEAD' && raceOvertakeN === 0) {
                        raceOvertakeN++
                        AC.playTone(660, 0.06, 'triangle', 0.05); AC.playTone(990, 0.09, 'triangle', 0.05, 0.07)
                    }
                    // slice 185 — the pace tone: when the SPOKEN word turns
                    // (GAINING↔FALLING BACK, direct only — STEADY is not a
                    // direction), the race calls it. The tracker follows the
                    // word across axes (the player hears one chip voice), the
                    // refractory (PACE_FLIP_CD, a third of the window) spaces
                    // the calls, and silence — thin window, rival done — resets
                    // it, so no stale turn ever speaks. Direction-only, fixed
                    // volume: the two axes' quanta differ by orders of
                    // magnitude, so a rate-scaled call would need per-axis
                    // tuning this chain hasn't earned (#5943). Triangle
                    // fifth-family sweeps, the overtake beat's own interval
                    // family: the call RISES when gaining, FALLS when losing.
                    const flip = paceFlipStep(paceFlipTracker, pace, sim.tick)
                    paceFlipTracker = flip.tracker
                    if (flip.fire) {
                        paceFlip = flip.fire
                        paceFlipN++
                        if (flip.fire.to === 'GAINING') AC.playSweep(523, 784, 0.09, 'triangle', 0.05)
                        else AC.playSweep(784, 523, 0.09, 'triangle', 0.05)
                    }
                    prevRaceLead = rd ? rd.lead : null
                    if (ghostPingCd > 0) ghostPingCd--
                }
            }
            // #3941 slice 186 — THE FLOW STATE: the ride's own verdict, read off
            // the SAME bytes the economy pays by (flowRead: carried speed, the
            // live line at stake, the ride's own phase). The chip wears the tier
            // word; a RISE calls it (flowCallStep — the slice-185 machine: the
            // refractory spaces the calls, a fall is silence, hidden resets the
            // tracker); REDLINE breathes. The chip can never claim a flow the
            // sim isn't carrying — the law's phase gate hides it the frame the
            // board goes down.
            // #10829 — the flow chip freezes on the contract hold too (same
            // law as the race chip above, same slice-86 lineage): a held
            // world owes no call history, and the echo's own world-time decay
            // was already built to stand still under a frozen clock.
            if (hud.flow.current && !contractHoldsLoop()) {
                const el = hud.flow.current
                // slice 201: the echo dies with the chip — a hidden board re-states nothing
                if (attractMode || replayMode || screenRef.current !== 'play') {
                    flowEcho = null; el.style.opacity = '0'; flowCallTracker = null; flowLastCall = null; flowCallN = 0
                } else {
                    const fr = flowRead(sim)
                    if (fr.tier > flowPeakTier) flowPeakTier = fr.tier   // #3941 slice 187 — the run's PEAK flow tier, the one byte the gift reads (off the same flowRead the chip speaks; never the sim)
                    flowHolds = flowKeepStep(flowHolds, fr.tier, sim.tick)   // #3941 slice 188 — the ride's held ticks per tier, off the SAME read: the ride is credited where it lands (one frame of granularity, the chip's own)
                    const fs = flowCallStep(flowCallTracker, fr.tier, sim.tick)
                    flowCallTracker = fs.tracker
                    if (fs.fire) {
                        flowLastCall = fs.fire; flowCallN++
                        const fv = flowVoice(fs.fire.tier)
                        // the call is a triangle pair, the overtake beat's own voice
                        // family — warmer than the rival ping's square, and the
                        // shelf climbs with the tier (flowVoice's table)
                        if (fv) { AC.playTone(fv.f1, 0.07, 'triangle', 0.05); AC.playTone(fv.f2, 0.10, 'triangle', 0.045, 0.06) }
                    }
                    el.textContent = FLOW_TIERS[fr.tier]
                    el.style.color = fr.tier === 3 ? '#ff4d4d' : fr.tier === 2 ? '#ff8a3d' : '#ffd35e'
                    el.style.borderColor = fr.tier === 3 ? 'rgba(255,77,77,.8)' : fr.tier === 2 ? 'rgba(255,138,61,.6)' : 'rgba(255,211,94,.5)'
                    // REDLINE breathes — the summit state is visibly alive; the
                    // other tiers hold steady, the chip never nagging
                    el.style.opacity = fr.tier === 0 ? '0' : fr.tier === 3 ? (0.85 + 0.15 * Math.abs(Math.sin(clock * 6))).toFixed(3) : '0.85'
                    // #6045 item 3 (slice 201) — THE RESUME ECHO, one framed
                    // beat: the chip glows the CARRIED tier (the contract's
                    // held tier — not the live read) for FLOW_ECHO_T world
                    // seconds, then falls silent. World-time decay (sim.tick),
                    // so the drive's frozen clock holds the beat still; NEVER a
                    // call — flowCallStep and flowCallN stay untouched, the
                    // voice law keeps its word. Expired or hidden = no attribute,
                    // no glow: the chip answers only to the ride.
                    if (flowEcho) {
                        const echoAge = (sim.tick - flowEcho.tick0) / 60
                        if (echoAge >= FLOW_ECHO_T) {
                            flowEcho = null
                            el.removeAttribute('data-echo')
                            el.style.boxShadow = ''
                        } else {
                            const echoK = 1 - echoAge / FLOW_ECHO_T
                            el.dataset.echo = String(flowEcho.tier)
                            const ec = flowEcho.tier === 3 ? '255,77,77' : flowEcho.tier === 2 ? '255,138,61' : '255,211,94'
                            el.style.boxShadow = `0 0 ${(10 * echoK).toFixed(1)}px rgba(${ec},${(0.55 * echoK).toFixed(3)})`
                        }
                    } else {
                        el.removeAttribute('data-echo')
                        el.style.boxShadow = ''
                    }
                }
            }
            if (hud.letters.current) {
                // #3941 slice 71 — SPELL THE LEASE (chip half): while the card
                // is up, revealed letters light MOVED-orange (#ff8a3d) or
                // HELD-green (#7dffb0) per park.leaseMoversAt — the chip box for
                // letter j and the card's j-th word share a beat and a truth;
                // the freshly revealed letter kicks (scale, kickT decay). Banked
                // gold always wins; after the card the old two-tone rule stands.
                // #3941 slice 74 — CHIP KICK: once the card has retired, the box
                // for the NEXT letter breathes clock×5 (the slice-56 world tempo,
                // scale 1.00–1.14) in its lease truth colour — the chip keeps
                // speaking the card's language all run, and exactly one box ever
                // beats, the one the arrow names. Banked gold still wins.
                if (kickT > 0) kickT = Math.max(0, kickT - pdt84)
                const run74 = screenRef.current === 'play' && leaseCallT <= 0 && nxK71 !== null && moversRun
                hud.letters.current.querySelectorAll('b').forEach(b => {
                    const i71 = 'SKATE'.indexOf(b.textContent)
                    const got71 = st.letters[b.textContent]
                    let col = got71 ? '#ffd35e' : 'rgba(255,255,255,.22)'
                    let sc = 1
                    if (!got71 && spellMovers && i71 >= 0 && spellN > i71) {
                        col = spellMovers[i71] ? '#ff8a3d' : '#7dffb0'
                        if (spellN === i71 + 1 && kickT > 0) sc = 1 + 0.6 * (kickT / KICK_T)
                    } else if (run74 && b.textContent === nxK71) {
                        col = moversRun[i71] ? '#ff8a3d' : '#7dffb0'
                        sc = 1 + 0.07 + 0.07 * Math.sin(clock * 5)
                    }
                    b.style.color = col
                    b.style.transform = `scale(${sc.toFixed(3)})`
                })
                // #10455 — the chip rides only its change moments: the reveal
                // kick and the lease card's spell; the rest of the run the
                // pause ledger carries the word (mounted, zero ink).
                hud.letters.current.style.opacity = (kickT > 0 || leaseCallT > 0) ? '1' : '0'
            }
            // #3941 slice 61 — the word moves house: name this session's spot
            // for S so the player reads WHY the strip lights earlier or later.
            if (hud.smove.current) {
                const tag75 = sessionTagAt(st.seed)
                if (smoveTag75 !== tag75) { smoveTag75 = tag75; smoveShowT75 = 3 }
                if (smoveShowT75 > 0) smoveShowT75 = Math.max(0, smoveShowT75 - pdt84)
                hud.smove.current.textContent = 'WORD @ ' + tag75
                // #10455 — the word hint rides only the change: 3 world seconds
                // when the word moves house, then the pause ledger carries it.
                hud.smove.current.style.opacity = smoveShowT75 > 0 ? '1' : '0'
            }
            // #3941 slice 74 — MOVERS TEACH legend: rides at full while the card
            // spells (the colours to decode are on screen), then fades over the
            // last 0.7 s of its 4 s ride past the card.
            if (hud.moversT.current) {
                const op74 = leaseCallT > 0 ? 1 : moversTeachT > 0 ? Math.min(1, moversTeachT / 0.7) : 0
                hud.moversT.current.style.opacity = op74.toFixed(3)
            }
            // #3941 slice 74 — CHIP KICK gap half: when the trench is the last
            // job, the GAP line breathes green instead of a letter box — exactly
            // one objective line beats, and it is the one the arrow names.
            if (hud.gap.current) {
                const gapLive74 = !st.gapDone && leaseCallT <= 0 && nxGap74
                hud.gap.current.style.color = st.gapDone ? '#ffd35e' : gapLive74 ? '#7dffb0' : 'rgba(255,255,255,.35)'
                // #10455 — the gap line lives on the pause ledger now; the
                // chip stays mounted (data-q law) at zero ink in play.
                hud.gap.current.style.opacity = '0'
            }
            if (hud.tgt.current) hud.tgt.current.style.color = st.goalsDone.score ? '#ffd35e' : (st.score >= SCORE_GOAL ? '#ffd35e' : 'rgba(255,255,255,.5)')
            if (hud.gem.current) {
                if (st.gems !== prevGems75) { prevGems75 = st.gems; gemShowT75 = 2.5 }
                if (gemShowT75 > 0) gemShowT75 = Math.max(0, gemShowT75 - pdt84)
                hud.gem.current.textContent = `◆ GEMS ${st.gems}/${st.gemTotal}`
                hud.gem.current.style.color = st.gems > 0 ? '#7dffb0' : 'rgba(255,255,255,.35)'
                // #10455 — the gem count appears only when it changes (the
                // collection flash); the pause ledger carries the tally.
                hud.gem.current.style.opacity = gemShowT75 > 0 ? '1' : '0'
            }
            // #3941 slice 56 — objective arrow (THPS's screen hardware): the
            // glyph turns to the SCREEN bearing of the next objective — both
            // rider and target projected through the live camera, so it stays
            // honest in the chase cam, the orbit cam and the replay alike with
            // no camera-yaw bookkeeping. Nearest letter, then the trench; dark
            // once every goal is banked (there is nothing left to find).
            if (hud.nx.current) {
                const el = hud.nx.current
                if (nxT && vst.phase === 'play') {
                    nxScratch[0].set(nxT.x, nxT.y + 1.0, nxT.z).project(camera)
                    nxScratch[1].set(vst.x, vst.y + 0.5, vst.z).project(camera)
                    const dx = nxScratch[0].x - nxScratch[1].x
                    const dy = -(nxScratch[0].y - nxScratch[1].y)
                    el.querySelector('[data-q="next-arrow-glyph"]').style.transform =
                        `rotate(${(Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1)}deg)`
                    // #4464: THPS arrows don't price — under 3 m the rounded
                    // metres hide more than they tell (0.8 and 3.2 both read
                    // “4” one round-off away), so close in, the name is enough.
                    el.querySelector('[data-q="next-arrow-label"]').textContent =
                        nxT.d < 3 ? `NEXT ${nxT.k}` : `NEXT ${nxT.k} \u00b7 ${Math.round(nxT.d)} m`
                    el.style.color = nxT.kind === 'gap' ? '#7dffb0' : '#ffd35e'
                    // #10455 — the arrow appears only when the target changes
                    // (a letter banks, the word moves, the trench is last): a
                    // 2.5 s re-aim, then the pause ledger carries NEXT.
                    const key75 = nxT.kind + ':' + nxT.k
                    if (key75 !== nxTargetKey75) { nxTargetKey75 = key75; nxShowT75 = 2.5 }
                    if (nxShowT75 > 0) nxShowT75 = Math.max(0, nxShowT75 - pdt84)
                    el.style.opacity = nxShowT75 > 0 ? '0.9' : '0'
                } else { nxTargetKey75 = null; nxShowT75 = 0; el.style.opacity = '0' }
            }
            // #10455 — the pause ledger: the run's reference read, snapshotted
            // every frame off the same bytes the cut chips read (read = commit).
            if (!runInfoRef.current) runInfoRef.current = { title: 'RUN INFO', rows: [] }
            {
                const rows75 = runInfoRef.current.rows
                const put75 = (i, text, n, color) => {
                    while (rows75.length <= i) rows75.push({ text: '', n: 0, color: '#fff' })
                    rows75[i].text = text
                    rows75[i].n = n
                    rows75[i].color = color
                }
                let r75 = 0
                const banked75 = Object.keys(st.letters).length
                put75(r75++, `WORD S-K-A-T-E · ${banked75}/5 BANKED`, banked75, '#ffd35e')
                put75(r75++, `WORD @ ${sessionTagAt(st.seed)}`, 0, '#ffd35e')
                put75(r75++, st.gapDone ? 'GAP OF THE DAY ✓' : 'GAP OF THE DAY · OPEN', 0, st.gapDone ? '#ffd35e' : 'rgba(255,255,255,.5)')
                put75(r75++, `SCORE TARGET ${SCORE_GOAL}${st.score >= SCORE_GOAL ? ' ✓' : ''}`, 0, st.score >= SCORE_GOAL ? '#ffd35e' : 'rgba(255,255,255,.5)')
                put75(r75++, `GEMS ${st.gems}/${st.gemTotal}`, st.gems, '#7dffb0')
                const sg75 = STAGES[st.stage] ?? STAGES[0]
                put75(r75++, `STAGE ${st.stage + 1}/${STAGES.length} · ${sg75.short}${st.stageClear ? ' ✓' : ''}`, 0, st.stageClear ? '#7dffb0' : '#ffd35e')
                const objs75 = STAGES[st.stage]?.objs ?? CHALLENGES
                const goal75 = st.chal < objs75.length ? objs75[st.chal] : null
                const prog75 = st.objProgress && st.objProgress.need > 1 ? ` ${st.objProgress.have}/${st.objProgress.need}` : ''
                put75(r75++, goal75 ? `GOAL ${st.chal + 1}/${objs75.length} · ${goal75.short}${prog75}` : `CHALLENGE ✓ ${objs75.length}/${objs75.length}`, 0, goal75 ? '#8fd3ff' : '#ffd35e')
                if (ghostSim && !attractMode && !replayMode && screenRef.current === 'play') {
                    put75(r75++, ghostSim.done ? `RIVAL FINISHED · ${ghostSim.score}` : `RIVAL ${ghostSim.score} · LETTERS ${Object.keys(ghostSim.letters).length}/5`, 0, '#ff9de2')
                }
                if (nxT) put75(r75++, `NEXT · ${nxT.k}${nxT.d >= 3 ? ` · ${Math.round(nxT.d)} m` : ''}`, 0, nxT.kind === 'gap' ? '#7dffb0' : '#ffd35e')
                if (st.chain > 0) put75(r75++, `LINE ${st.chainPts}×${st.mult}`, 0, '#ffd35e')
                rows75.length = r75
            }
            if (hud.speed.current) hud.speed.current.textContent = `SPEED ${replaySpeed}\u00d7${orbitOn ? ' \u27f3 ORBIT' : ''}`
            // #3374: a sub-2 s near-miss replay wears its own badge — the run was
            // short because letters, not time, is what earned it the replay.
            if (hud.near.current) hud.near.current.style.opacity = replayMode && replayNear ? 1 : 0
            // #3381 share flash — text is rewritten every lit frame so a screen
            // change mid-flash (replay → over) still lands its words.
            if (hud.share.current) {
                hud.share.current.textContent = shareFlashT > 0 ? shareText : ''
                hud.share.current.style.opacity = shareFlashT > 0 ? String(Math.min(1, shareFlashT)) : '0'
                if (shareFlashT > 0) shareFlashT -= pdt84
            }
            // #3401 style tell — the attract corner names its rider, and the
            // searcher flashes every commit (the thinking loop was invisible
            // except by its tricks). Honest chip: it only speaks while the BOT
            // rides — a banked best line or a shared line is the player's own.
            if (hud.styleChip.current) {
                if (bot.nCommit > stylePrevCommit) { stylePrevCommit = bot.nCommit; styleFlashT = 0.6 }
                if (styleFlashT > 0) styleFlashT -= pdt84
                const ridesBot = attractMode && lastInputByBot
                if (!ridesBot) {
                    hud.styleChip.current.style.opacity = 0
                } else {
                    const lit = styleFlashT > 0
                    hud.styleChip.current.textContent = lit
                        ? `LOOP ${attractLoop}/${STYLE_N} · \u2713 COMMIT`
                        // #3941 slice 153 — the hunt's approach names its coping
                        // before the bite: the DARE loop's corner carries the
                        // target while the board seeks; huntBitten retires it
                        // the tick the board bites (the regex legs still match —
                        // the suffix only ever GREW the line).
                        : `LOOP ${attractLoop}/${STYLE_N} · ${STYLE_NAMES[attractV]}${attractV === 12 && !huntBitten ? ' \u00b7 THE DECKEDGE' : ''}`
                    hud.styleChip.current.className = `absolute left-3 bottom-3 whitespace-nowrap rounded border px-2 py-0.5 text-[10px] font-black italic tracking-[0.2em] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] ${
                        bot.thinks
                            ? lit ? 'border-[#7dffb0] bg-[#7dffb0]/20 text-[#7dffb0]' : 'border-[#7dffb0]/40 text-[#7dffb0]/90 animate-pulse'
                            : 'border-white/25 text-white/45'
                    }`
                    hud.styleChip.current.style.opacity = 1
                }
            }
            if (PERF) {
                const total84 = performance.now() - tf84
                PERF.frames++
                PERF.ticks += ticks84
                PERF.gapMs += gap84
                PERF.simMs += fSim84
                PERF.searchMs += fSearch84
                PERF.ghostMs += fGhost84
                PERF.coachMs += fCoach84
                PERF.ambMs += fAmb84
                PERF.renderMs += fRender84
                PERF.presMs += Math.max(0, total84 - fSim84 - fRender84)
                PERF.viewMs += Math.max(0, fView84)
                if (gap84 > 33) PERF.long33++
                if (gap84 > 50) PERF.long50++
                if (gap84 > PERF.worstGapMs) PERF.worstGapMs = gap84
                // the heaviest frames, with attribution — the offender names itself
                if (gap84 > 45 && PERF.worst.length < 600) PERF.worst.push([
                    Math.round(gap84 * 10) / 10, ticks84,
                    Math.round(fSim84 * 10) / 10, Math.round(fSearch84 * 10) / 10,
                    Math.round(fGhost84 * 10) / 10, Math.round(fCoach84 * 10) / 10,
                    Math.round(fAmb84 * 10) / 10, Math.round(fRender84 * 10) / 10,
                    gap84 > PRES_CLAMP_MS ? 1 : 0,
                ])
                fSim84 = fSearch84 = fGhost84 = fCoach84 = fAmb84 = fRender84 = 0
            }
        }
        raf = requestAnimationFrame(frame)

        // #1473: every game files a feedback report — strict expression shape.
        exposeFeedbackState(() => ({
            tick: sim ? sim.tick : 0, score: sim ? sim.score : 0, done: sim ? !!sim.done : false,
            seed: sim ? sim.seed : 0, phase: sim ? sim.phase : 'menu', won: sim ? !!sim.won : false,
        }))

        // replay progress for harnesses: null | {i, n, pct, near}
        const replayProgress = () => replayMode
            ? { i: replayIdx, n: inputLog.length, pct: inputLog.length ? Math.round(100 * replayIdx / inputLog.length) : 100, speed: replaySpeed, near: replayNear }
            : null

        // ── DEV hooks + contract ────────────────────────────────────────────
        if (import.meta.env.DEV) {
            window.__grindTest = {
                // #4644 — long-frame telemetry view + reset for grindperf.
                perf: () => PERF,
                perfReset: () => PERF.reset(),
                // #8519 diag — scene/renderer handles so probe scripts can reach
                // renderer.properties / live programs without re-deriving them.
                __dbg: { scene, renderer, parkMesh, sun, camera, rig },
                // #10454 L11 — the fade registry's live view: how many drawn kit
                // groups bound to corridor columns, and how many columns are on
                // the corridor and still opaque right now. The QA one-liner that
                // the binding is real, not hopeful (bound must equal FADE_PROPS
                // once the swap lands; opaque spikes only during a transit).
                fade: () => ({
                    bound: fadeGroups.length,
                    cols: FADE_PROPS.length,
                    opaque: fadeGroups.reduce((n, g) => n + (fadeState.opac[g.ci] > FADE_MID ? 1 : 0), 0),
                }),
                // #9078 — DEV-only scene ray-name, the #9057 rayAt pattern: the
                // rig's occluder hunt names what sits between lens and skater
                // at the repro camera (hit chain + material colour + world
                // point + the hit mesh's world-space bbox centre), instead of
                // guessing from pixels. DEV-only like __dbg: production ships
                // without it.
                rayAt: (ox, oy, oz, dx, dy, dz, maxD = 80) => {
                    const rc = new THREE.Raycaster(
                        new THREE.Vector3(ox, oy, oz),
                        new THREE.Vector3(dx, dy, dz).normalize(), 0, maxD)
                    rc.camera = camera   // sprite raycast needs the lens (#9078)
                    return rc.intersectObjects(scene.children, true).slice(0, 6).map((h) => {
                        const chain = []
                        let p = h.object
                        while (p) { if (p.name) chain.push(p.name); p = p.parent }
                        const g = h.object.geometry
                        if (g && !g.boundingSphere) g.computeBoundingSphere()
                        const c = g && g.boundingSphere
                            ? h.object.localToWorld(g.boundingSphere.center.clone())
                            : null
                        const m = h.object.material
                        return {
                            d: Math.round(h.distance * 100) / 100,
                            chain: chain.join('/') || h.object.type,
                            color: m && m.color ? m.color.getHexString() : null,
                            pt: [Math.round(h.point.x * 100) / 100, Math.round(h.point.y * 100) / 100, Math.round(h.point.z * 100) / 100],
                            bb: c ? [Math.round(c.x * 10) / 10, Math.round(c.y * 10) / 10, Math.round(c.z * 10) / 10] : null,
                        }
                    })
                },
                // #3941 slice 196 — sky-env A/B: the browser leg flips the IBL
                // off/on to prove the metals actually reflect the sky (a pixel
                // delta, not a vibe). Off = intensity 0, on = the shipped value.
                skyenv: (on) => { scene.environmentIntensity = on ? SKY_ENV_INTENSITY : 0 },
                // #12129 — the concrete triptych: A painted tile / B real plate /
                // C procedural shader, swapped in place on the park mesh. DEV-only.
                concrete: (v) => parkMesh.userData.concrete.set(v),
                concreteVersion: () => parkMesh.userData.concrete.version(),
                // #12129 — the still's pin: pinCam({ p: [x,y,z], l: [x,y,z] })
                // freezes the lens for the side-by-side; pinCam(null) hands it
                // back to the rig. DEV-only like everything on this hook.
                pinCam: (p) => { camPin = p },
                // #3941 slice 197 — surface-wear A/B: swap the park's vertex
                // colors between the live composite (shipped default) and the
                // clean twin (pre-197 concrete). The browser leg measures the
                // luminance drift on/off the ridden corridors.
                // #3941 slice 199 — the shipped palette is now the per-vertex
                // COMPOSITE (worn ← run, weighted by the wear law): swapping
                // back to `live` re-blits from the current slate, so the knob
                // always shows what the run has actually painted.
                wear: (on) => {
                    const attr = parkMesh.geometry.attributes.color
                    attr.array = on ? parkMesh.userData.wearCols.live : parkMesh.userData.wearCols.clean
                    if (on) parkMesh.userData.refreshRun(wear)
                    attr.needsUpdate = true
                },
                // #3941 slice 199 — RUN-WEAR A/B: swap the composite for the
                // pristine worn palette — the run's OWN scuffs off/on with the
                // static bake held byte-identical. This is the slice-199
                // browser leg's handle: the delta between the two frames is
                // the run's line, nothing else.
                runwear: (on) => {
                    const attr = parkMesh.geometry.attributes.color
                    attr.array = on ? parkMesh.userData.wearCols.live : parkMesh.userData.wearCols.worn
                    if (on) parkMesh.userData.refreshRun(wear)
                    attr.needsUpdate = true
                },
                quality: () => {
                    const gl = renderer.getContext()
                    return { steps: qStep, armed: qArmed, dpr: renderer.getPixelRatio(),
                        samples: gl.getParameter(gl.SAMPLES), shadowPx: sun.shadow.mapSize.x,
                        // #7799 — the lost-time ledger: total world ms the clamp
                        // deleted this session, the ms deleted since the last
                        // rescue step, and how many times the lost-time door
                        // armed the rescue without a 60 Hz demonstration.
                        lostMs: qLostTotal, lostWindowMs: qLost, lostArms: qLostArms,
                        // #4659 — the cap the profile ships with and whether the
                        // coarse pointer was seen, so the PHONE leg can prove the
                        // cap at boot (before any throttle could let the RESCUE
                        // ladder's own step-down masquerade as a capped dpr).
                        cap: DPR_CAP, coarse: PHONE,
                        buf: BUF, aa: AA, lite: LITE, shadow: SHA,
                        cw: renderer.domElement.width, ch: renderer.domElement.height }
                },
                state: () => ({ ...stateOf(sim), msg: sim.msgT > 0 ? sim.msg : null, squash: Math.round(visSquash * 100) / 100, carve: Math.round(visCarve * 1000) / 1000, tuck: Math.round(visTuck * 1000) / 1000, streak: Math.round(visStreak * 1000) / 1000, truck: Math.round(carveTruckRoll(visCarve) * 1000) / 1000, bank: Math.round(visBank * 1000) / 1000, wreck: Math.round(visWreck * 100) / 100, nose: Math.round(visNose * 1000) / 1000, crouch: Math.round(visCrouch * 1000) / 1000, shop: { wallet: shop.wallet, deck: shop.deck, owned: shop.owned.deck.length + shop.owned.helm.length + shop.owned.pad.length + shop.owned.skate.length, buyback: !!shop.buyback, socks: !!shop.socks, wear: { helm: shop.wear.helm, pad: shop.wear.pad, skate: shop.wear.skate } }, ledger: { ...ledger }, keeper: keeperRef.current ? { id: keeperRef.current.id, mood: keeperRef.current.mood } : null, cam: camMode, coach: { hint: coachId, card: wantsCard(coachFlags), flags: { ...coachFlags }, demo: { hint: demoId, seen: { ...demoSeen }, lit: { ...demoLit }, done: demoDoneV } }, replay: replayProgress(), screen: screenRef.current, bed: bedT, bedG: Math.round(bedGain * 1000) / 1000, sfxDuck: attractMode ? ATTRACT_SFX : 1, orbit: !!orbitOn, orbitA: Math.round(orbitA * 100) / 100, best: bestLine && { ...bestLine }, bestLog: bestLog.length, attractLine: attractMode && bestLog.length > 0, allTime: allTimeV, stored: storedBank ? storedBank.score : null, shared: sharedMode && sharedLine ? sharedLine.score : null, shareCode: lastShareCode, attractStyle: attractV, thinks: !!bot.thinks, nSearch: bot.nSearch || 0, nCommit: bot.nCommit || 0, ghost: ghostSim && !attractMode && !replayMode && screenRef.current === 'play' ? { src: ghostSrc, score: ghostSim.score, letters: Object.keys(ghostSim.letters).length, done: !!ghostSim.done, dist: Math.round(Math.hypot(ghostSim.x - sim.x, ghostSim.z - sim.z) * 10) / 10, allTick: ghostAllTick, pAllTick: playerAllTick, lead: raceDelta({ score: sim.score, letters: Object.keys(sim.letters).length }, { score: ghostSim.score, letters: Object.keys(ghostSim.letters).length }).lead, overtake: raceOvertakeN, paceFlip, paceFlipN, ...paceReads() } : null, race: lastRace ? { ...lastRace } : null, flow: { ...flowRead(sim), calls: flowCallN, lastCall: flowLastCall, peak: flowPeakTier, gift: flowGiftKept(flowHolds), kept: flowKeptTier(flowHolds), bonus: flowKeepBonus(flowHolds, flowKeptTier(flowHolds)) }, flowEcho: flowEcho ? { tier: flowEcho.tier, tick0: flowEcho.tick0 } : null }),
                press: (code) => { keysRef.current[code] = true },
                release: (code) => { keysRef.current[code] = false },
                start: () => startGame('run'),
                // #3941 slice 190 — DEV wallet setter: browser legs force the
                // till near the cap (or back to room) to prove the card tells
                // the truncation truth in both directions. Clamped to the
                // law's own ceiling and persisted like every wallet move —
                // the hook rides the same shop the checkEnd reads, never a
                // second store.
                setWallet: (n) => {
                    const v = Number.isFinite(n) ? Math.max(0, Math.min(WALLET_CAP, Math.floor(n))) : 0
                    shop = { ...shop, wallet: v }
                    persistShop()
                    setShopV({ ...shop })
                },
                // #3941 slice 170 — WEAR probe: the session's slate at a
                // glance (painted vertex count + max alpha), so a browser leg
                // can prove the park remembers the run — and wipes clean.
                // #3941 slice 179 — the probe also signs the DISSOLVE: ghost
                // (the deepest dying cell, 3 dp) and fading (the law still
                // armed), so a browser leg can prove the wipe fades instead
                // of blinking — and lands at EXACTLY zero inside the window.
                wearProbe: () => {
                    let painted = 0, max = 0, gmax = 0
                    for (const a of wear.alpha) { if (a > 0) painted++; if (a > max) max = a }
                    for (const g of wear.ghost) { if (g > gmax) gmax = g }
                    return { painted, max: Math.round(max * 1000) / 1000, ghost: Math.round(gmax * 1000) / 1000, fading: wear.fading }
                },
                // #3941 slice 198 — THE PARK HOLDS WATER, A/B: the browser leg
                // flips the named puddles off/on to prove the basins actually
                // darken the frame (wet concrete over sun-baked concrete).
                puddles: (on) => { puddleGroup.visible = !!on },
                // #3941 slice 198 — PUDDLE probe: this session's splash counts
                // per basin + the live cooldowns, so a browser leg can prove
                // the pipe throws, the gap stays dry over the kicker's air,
                // and the bowl is never reached by the driven line.
                puddleProbe: () => ({ ...puddleCounts198, cd: { ...puddles.cd } }),
                // #3941 slice 202 — RIPPLE probe: the live ring count, the
                // tallest crest lift (m, 3 dp — the sticker's own float above
                // its baseY) and the puddle meshes' tallest displacement
                // (m, 3 dp — the SURFACE's answer), so a browser leg can
                // prove the water moves under the ring, not just over it.
                rippleProbe: () => {
                    let swell = 0
                    for (const mesh of puddleGroup.children) {
                        const base = mesh.userData.baseY
                        if (!base) continue
                        const pos = mesh.geometry.attributes.position
                        for (let i = 0; i < pos.count; i++) {
                            const d = pos.getY(i) - base[i * 3 + 1]
                            if (d > swell) swell = d
                        }
                    }
                    return { rings: ripples.rings().length, crest: Math.round(ripples.crest() * 1000) / 1000, swell: Math.round(swell * 1000) / 1000 }
                },
                // #3941 slice 205 — FILM probe: the live ring count and the
                // tallest crossing lift (m, 3 dp) — how far the tallest live
                // film's face rises above its OWN crest profile (0 while no two
                // rings cross), so a browser leg can prove the film reads the
                // COMPOSITED water, not just its own wave.
                filmProbe: () => ({ rings: ripples.rings().length, cross: Math.round(ripples.cross() * 1000) / 1000 }),
                // #3941 slice 206 — ALPHA probe: the live ring count and the
                // thinnest yield ratio (opacity / fade, 3 dp — 1 while no two
                // films share pixels, < 1 exactly at a crossing), so a browser
                // leg can prove the crossing keeps ONE alpha on the page.
                alphaProbe: () => ({ rings: ripples.rings().length, thin: Math.round(ripples.crossAlpha() * 1000) / 1000, share: Math.round(ripples.thinShare() * 1000) / 1000 }),
                // #3941 slice 214 — FRAMEBUFFER probe: the ring's OWN rendered
                // alpha (A/B renders through the probe's FloatType target — A on
                // the live wire, B on the lever's REST state) against the CPU
                // mirror of the yield law over a SNAPSHOT of the field. The
                // chain's first witness that is the page's pixels, not the
                // lattice. opts.triple builds (and the probe's finally kills) a
                // controlled triple; unsupported GPUs answer { unsupported }.
                fbProbe: (opts) => ripples.framebufferAB(renderer, opts),
                // #3941 slice 172 — POLISH probe: the session's steel at a
                // glance (painted ring count across all rails + max alpha), so
                // a browser leg can prove the rails remember the run — and
                // wipe clean with it. Slice 179 signs the dissolve too: ghost
                // (the deepest dying ring, 3 dp) and fading (the law armed).
                // Slice 180 signs the WORN BAND: edges is |α(r−1) − α(r+1)|
                // of the deepest painted ring — the two feather strokes either
                // side of the heart answer DIFFERENT alphas when the rock
                // wears unevenly (a flat stamp answers 0), −1 when the ring
                // has no neighbours to compare.
                polishProbe: () => {
                    let painted = 0, max = 0, gmax = 0
                    for (const a of polish.alpha) { for (const v of a) { if (v > 0) painted++; if (v > max) max = v } }
                    for (const g of polish.ghost) { for (const v of g) { if (v > gmax) gmax = v } }
                    let bri = -1, bk = 0, bmax = 0
                    for (let ri = 0; ri < polish.alpha.length; ri++) {
                        const a = polish.alpha[ri]
                        for (let k = 0; k < a.length; k++) { if (a[k] > bmax) { bmax = a[k]; bri = ri; bk = k } }
                    }
                    let edges = -1
                    if (bri >= 0 && bk > 0 && bk + 1 < polish.alpha[bri].length) {
                        const a = polish.alpha[bri]
                        edges = Math.round(Math.abs(a[bk - 1] - a[bk + 1]) * 1000) / 1000
                    }
                    return { painted, max: Math.round(max * 1000) / 1000, edges, ghost: Math.round(gmax * 1000) / 1000, fading: polish.fading }
                },
                // #3941 slice 178 — ROLL probe: the board's voice at a glance —
                // whether the sustained bed is alive and the last law output
                // the cabinet sent it — so a browser leg can prove the plaza
                // speaks with speed (and falls silent when the board stops).
                rollProbe: () => ({ on: rollOn, gain: rollLast.g, cut: rollLast.c }),
                // #5902 — BAND probe: the screen-space box (CSS px) of the
                // deepest painted ring's arc, projected through the live lens —
                // so the capture-diff leg can clip its screenshot to exactly the
                // strip the rails are arguing about. The alpha summed here is the
                // same composite refresh() blits (live + ghost, pre-cap), so the
                // box tracks what the pixels actually show. null when nothing is
                // painted yet or a vertex is behind the camera / past the far.
                bandProbe: (ri) => {
                    // #3941 slice 201 — optional rail index: scan ONLY that rail
                    // and echo it back, binding the leg to the rail it meant; an
                    // invalid index returns null. No argument → the #5902 global
                    // scan, behavior-identical.
                    let lo = 0, hi = polish.alpha.length
                    if (ri !== undefined) {
                        if (!Number.isInteger(ri) || ri < 0 || ri >= polish.alpha.length) return null
                        lo = ri; hi = ri + 1
                    }
                    let best = 0, bri = -1, bk = -1
                    for (let r = lo; r < hi; r++) {
                        const a = polish.alpha[r], g = polish.ghost[r]
                        for (let k = 0; k < a.length; k++) {
                            const v = a[k] + g[k]
                            if (v > best) { best = v; bri = r; bk = k }
                        }
                    }
                    if (bri < 0 || best <= 0) return null
                    const pos = polishLayer.layers[bri].geo.attributes.position.array
                    const W = polishLayer.arc
                    const el = renderer.domElement
                    const cw = el.clientWidth, ch = el.clientHeight
                    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
                    const pv = new THREE.Vector3()
                    for (let b = 0; b < W; b++) {
                        const p3 = (bk * W + b) * 3
                        pv.set(pos[p3], pos[p3 + 1], pos[p3 + 2]).project(camera)
                        if (pv.z > 1 || pv.z < -1) return null
                        const sx = (pv.x * 0.5 + 0.5) * cw, sy = (1 - (pv.y * 0.5 + 0.5)) * ch
                        if (sx < x0) x0 = sx
                        if (sx > x1) x1 = sx
                        if (sy < y0) y0 = sy
                        if (sy > y1) y1 = sy
                    }
                    if (!(x1 > x0) || !(y1 > y0)) return null
                    // pad 3 px so the feather strokes never clip at the box edge
                    x0 = Math.max(0, Math.floor(x0) - 3); y0 = Math.max(0, Math.floor(y0) - 3)
                    x1 = Math.min(cw, Math.ceil(x1) + 3); y1 = Math.min(ch, Math.ceil(y1) + 3)
                    return { ri: bri, ring: bk, alpha: Math.round(best * 1000) / 1000, x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
                },
                // #4316 QA: the live camera body — position + signed clearance
                // above the ridden height field (grindcamstrip reads this).
                camPos: () => ({ x: Math.round(camera.position.x * 100) / 100, y: Math.round(camera.position.y * 100) / 100, z: Math.round(camera.position.z * 100) / 100, clear: Math.round(camClearance(camera.position.x, camera.position.y, camera.position.z) * 100) / 100, mode: camMode, solid: CAM_SOLID, fov: Math.round(camera.fov * 10) / 10 }),
                // #5714 — MONUMENT SIGHTLINE probe: the plaza crown projected
                // to screen NDC through the live lens, plus a raycast of the
                // sight-line (first hit classified: the crown itself, its beam,
                // or whatever occludes it). So a browser leg can prove — or
                // falsify — "the park itself wears the trophy" per rung, from
                // the PLAY camera and not only the attract orbit. DEV-only.
                monumentProbe: () => {
                    const probe = (wx, wy, wz) => {
                        const p = new THREE.Vector3(wx, wy, wz).project(camera)
                        const onScreen = Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z > -1 && p.z < 1
                        const dir = new THREE.Vector3(wx, wy, wz).sub(camera.position)
                        const dist = dir.length()
                        dir.normalize()
                        const rc = new THREE.Raycaster(camera.position.clone(), dir, 0.05, dist + 2)
                        rc.camera = camera   // Sprite.raycast billsboards through raycaster.camera — null crashes it
                        rc.params.Points.threshold = 0.02   // a passing spark must not veto the sightline
                        const hits = rc.intersectObject(scene, true).filter((h) => !h.object.isPoints)
                        let first = 'none'
                        for (const h of hits) {
                            const obj = h.object
                            if (obj === crownMon.beam) {
                                // the column answers only when lit; an invisible one is
                                // neither the trophy nor an occluder — look past it
                                if (crownMon.beam.material.opacity > 0.01) { first = 'beam'; break }
                                continue
                            }
                            let o = obj
                            while (o) { if (o === crownMon.g) { first = 'mon'; break } o = o.parent }
                            if (first === 'none') first = obj.name || obj.type
                            break
                        }
                        return { ndc: [Math.round(p.x * 1000) / 1000, Math.round(p.y * 1000) / 1000], onScreen, first, dist: Math.round(dist * 10) / 10 }
                    }
                    const gp = crownMon.g.position
                    return { crown: probe(gp.x, gp.y, gp.z), beam: probe(gp.x, gp.y / 2, gp.z), ign: Math.round(monIgn * 100) / 100 }
                },
                // #3941 slice 143 — SPARK HUE probe: mean linear rgb of the live
                // (life>0) spark/dust particles, so the live leg can prove the
                // tint channel actually renders — during a pipe grind the spark
                // mean must sit at the amber's decoded triple (per-particle flare
                // jitters around it; the mean holds the steel's hue).
                sparkProbe: () => {
                    const avg = (pool) => {
                        let n = 0, r = 0, g = 0, b = 0
                        const a = pool.cols.array
                        for (let i = 0; i < pool.pool.length; i++) {
                            if (pool.pool[i].life > 0) { n++; r += a[i * 3]; g += a[i * 3 + 1]; b += a[i * 3 + 2] }
                        }
                        return { n, r: n ? +(r / n).toFixed(4) : 0, g: n ? +(g / n).toFixed(4) : 0, b: n ? +(b / n).toFixed(4) : 0 }
                    }
                    // #3941 slice 144 — THE PROBE SIGNS ITS OWN STEEL: the hue mean and the
                    // steel name are read in ONE page-side call from the same sim object, so a
                    // harness can never pair a coping reading with a rail's name across a race.
                    // Same exported steelOf the physics spends at the bite (slice-142 law) and
                    // the cabinet threads at the spark site — read = commit; off a rail the
                    // probe names nothing, and the live leg can prove the name can't lie empty
                    // ON a rail nor speak OFF one.
                    const probeSteel = sim.grind && RAILS[sim.grind.ri] ? steelOf(RAILS[sim.grind.ri]) : ''
                    // #3941 slice 145 — the probe also carries the LIVE PREMIUM and the
                    // chip that wears it: the wire percent (stateOf.grindRisk, the very
                    // field the money reads from) and the gold chip's DOM text, read in
                    // this SAME page-side call — the live leg can pair drop, money and
                    // HUD atomically, no cross-call race across a latch.
                    const vsP = stateOf(sim)
                    const chipEl = document.querySelector('[data-q="pts"]')
                    // #3941 slice 179 — the probe also counts the BURST pool, so
                    // the live leg can prove the pop crumble threw: n ≥ 10 right
                    // after the pop (burst life is 0.4–0.75 s, and nothing else
                    // throws burst in a seated flow — the crumble is the proof).
                    return { steel: probeSteel, sparks: avg(fx.sparks), burst: avg(fx.burst), dust: avg(fx.dust), risk: vsP.grindRisk, chip: chipEl ? chipEl.textContent : '' }
                },
                // #3941 slice 106 — PROJECTED-FEET view for the motion audit
                // (shadowcrawl): deck contact, helmet crown and the rig's
                // half-width projected through the camera in NDC, so the
                // audit can mask the rider column and read the dark channel as
                // ground shadow alone (slice 105's honest gap: the silhouette's
                // camera-spring bob swamped every unmasked reading).
                // #3941 slice 109 — RENDER-ANCHORED: the loop stamps the
                // projections right after renderer.render (see RENDER_STAMP), so
                // the numbers belong to the SAME frame the readback pixels come
                // from — the live-matrix version sat ahead of the drawn rider
                // mid-pullback (slice 108's FH4 trail); the live call survives
                // as the pre-first-frame fallback. Stand-offs are world metres:
                // crown = deck contact + 1.16. The half-width
                // offset rides the rig's LATERAL axis (−sin/cos of heading —
                // heading 0 is +x, sim.js), not world +x: a fixed-x offset
                // points along the travel on east–west lines and its projection
                // collapses toward the vanishing point (desk: hw decayed
                // 0.056→0.017 mid-cruise at heading 0).
                feet: () => RENDER_STAMP.feet || projectFeet(),
                // #3941 slice 108 — RIG-SILHOUETTE view for the motion audit
                // (shadowcrawl FH4): the animated skater's joint chain projected
                // through the camera, so the mask becomes the union of the
                // body's capsules instead of one column. Slice 106's honest gap
                // said limbs far out of the column (grab poses, handplants) still
                // bleed into the shadow telemetry at exactly the widest pose.
                // #3941 slice 109 — RENDER-ANCHORED like feet(): the stamp rides
                // the frame whose pixels the audit masks.
                // Endpoints ride the SAME measured bind offsets the gear and the
                // grab-aim use (rider.js): HAND_LEN 0.135 along arm-bone ±x
                // (arm-left rides model +x, #4359 measurement), the shoe/knee
                // pads at leg-bone local −y (−0.16 / −0.075, #4643), the crown
                // 0.12 head-local (≈ the helmet dome line, feet()'s +1.16 over
                // the deck), and the deck's own nose/tail at ±0.40 deck-local x
                // (buildRealBoard len 0.80) — the board ends ride the heading
                // and stick out past the column's lateral half-width on
                // east–west lines. localToWorld carries the model's 1.36 scale,
                // so every point here is world-metre truth. `on` is honest: no
                // hero (GLB failed), any joint behind the camera or non-finite,
                // the whole view is off — the audit counts it as a body miss.
                rigBody: () => RENDER_STAMP.rig || { on: false, pts: null },
                // #3941 slice 109 — LETTERS view for the leak counter: the five
                // gold SKATE glyphs (art.buildLetters) projected through THIS
                // rendered frame at [ndcX, ndcY, ndcHalfWidth]; null entries are
                // off-lens or collected. The audit subtracts these footprints so
                // the rider-luma gate never counts signage as rider.
                letterPts: () => RENDER_STAMP.letters || projectLetters(),
                // #3470 QA legs: pack/restore the live run, inspect + force the
                // waiting-line store without waiting for the 2 s throttle.
                // #11578 — both speak the runPackable law: a lobby/tumble/
                // finished pack can only ever be rejected by validRun, and a
                // rejected restore used to return the untouched sim as if it
                // had resumed — now it says so (restored).
                snapshot: () => (runPackable() ? packRun(sim, inputLog, flowContract()) : null),
                restore: (p) => { const ok = resumeInto(p); return { ...stateOf(sim), hash: hashState(sim), restored: ok } },
                pending: () => pendingRun && { v: pendingRun.v, tick: pendingRun.tick, score: pendingRun.sim.score, letters: Object.keys(pendingRun.sim.letters).length },
                forceSave: () => { savePending(); return !!pendingRun },
                clearWait: () => clearPending(),
                // DEV-only QA teleport (#3289 drive legs reach the coping/rail without
                // burning 10 s of real skating; the verbs still fire through real keys)
                teleport: (p) => { Object.assign(sim, p); sim.air = false },
                // #3941 slice 110 — audit determinism for shadowcrawl: the replay
                // ghost is a SECOND moving rider crossing the leak window; its cyan
                // glass passes the rider-luma gate (saturation) and no rider mask
                // can claim it. The motion audit has no business measuring it.
                // DEV-only; production runs always keep their ghost.
                auditNoGhost: () => { ghostSim = null; ghostRig.g.visible = false },
                // #3941 slice 118 QA: arm the bail wreck from the page — the
                // same short-flip slam the grindcheck real-sim leg drives.
                // save=true lands it on the lid instead (the wink keeps the board).
                // #4989: dir stamps the failed flip's sign (default +1) so a drive
                // leg can shoot the mirror pair from the side cams.
                armWreck: (save, dir) => {
                    if (save) { runRig = { pop: 8, save: 1, land: 4, roll: 4 }; applyRig(sim, runRig) }
                    else { runRig = { pop: 0, roll: 0, save: 0, land: 0 }; applyRig(sim, runRig) }
                    sim.air = true; sim.vy = -14
                    sim.airTrick = { t: 0, flip: 1, flipDir: dir || 1, flipRot: 90, spin: 0, rot: 0 }
                },
                // #3941 slice 147 QA: seat the live board on a named rail and
                // let the drift wash it out AT HEIGHT, so the drive proves the
                // priced tumble on the page: bailT, the fall byte, the pill and
                // bailRisk all ride the live loop. Mirrors the grindcheck probe
                // seed-for-seed (drift 0.25). DEV-only.
                armFall: (id, fund = 0) => {
                    const ri = RAILS.findIndex((r) => r.id === id)
                    if (ri < 0 || sim.phase !== 'play') return false
                    const r = RAILS[ri]
                    sim.x = r.ax; sim.z = r.az; sim.y = r.ay
                    sim.air = false; sim.vy = 0; sim.airTrick = null
                    sim.grind = { ri, t: 0.001, vt: 1.6, bal: 0, drift: 0.25, name: 'Boardslide', grab: null, grabT: 0, trickle: 0, travel: 1, sq: 0 }
                    // #3941 slice 148 — fund the till so the priced wipe has money to
                    // bill: wallet + a live two-name line (mult ×3) that banks during the
                    // wash. fund 0 (the slice-147 call shape) changes NOTHING. DEV-only.
                    if (fund > 0) {
                        sim.score += fund
                        if (sim.chain.length === 0) { sim.chain = ['Kickflip', 'Boardslide']; sim.chainPts += 100 }
                    }
                    return true
                },
                // #3941 slice 149 QA: seat the live board mid-rail at a HELD
                // balance (drift 0 — the meter neither grows nor washes), so the
                // drive reads the STEADY tell off the wire and the rig lean at a
                // known closeness: plaza must answer nothing, premium steel must
                // answer round(bal × the lip's percent). Mirrors the grindcheck
                // T3 ladder seat-for-seat. DEV-only.
                armTell: (id, bal = 0.5) => {
                    const ri = RAILS.findIndex((r) => r.id === id)
                    if (ri < 0 || sim.phase !== 'play') return false
                    const r = RAILS[ri]
                    sim.x = r.ax; sim.z = r.az; sim.y = r.ay + 0.02
                    sim.air = false; sim.vy = 0; sim.airTrick = null
                    sim.grind = { ri, t: 0.001, vt: 1.6, bal, drift: 0, name: 'Boardslide', grab: null, grabT: 0, trickle: 0, travel: 1, sq: 0 }
                    return true
                },
                // #3941 slice 157 QA: seat the live board ON a coping lip in a
                // STALL at a held balance (drift 0 — the meter neither grows
                // nor washes), so the drive reads the stall's own tell off the
                // wire at a known closeness and the cabinet's comb has a live
                // freeze to crackle over. Mirrors armTell's seat-for-seat shape
                // (rt 0.5 = mid-rail; deckedge is y-constant, so the tell is
                // round(min(1, |bal|/1.15) × the lip's percent) at any rt).
                // DEV-only.
                armStall: (id, bal = 0.5) => {
                    const ri = RAILS.findIndex((r) => r.id === id)
                    if (ri < 0 || sim.phase !== 'play') return false
                    const r = RAILS[ri]
                    sim.x = r.ax; sim.z = r.az; sim.y = r.ay + 0.02
                    sim.air = false; sim.vy = 0; sim.airTrick = null
                    sim.grind = null
                    sim.stall = { ri, rt: 0.5, t: 0, bal, drift: 0, trickle: 0, side: 1 }
                    return true
                },
                // #3941 slice 157 QA: groan + re-cross tick telemetry — reads
                // since the last call (drains). The groan re-fires only on a
                // re-arm below HALF-warn; an upward re-cross of TELL_WARN ticks
                // while the groan is quiet. The leg counts voices, never hears
                // them. DEV-only.
                tellVoices: () => {
                    const out = {
                        groans: groans157,
                        recrossTicks: tellRecross157,
                        tell: (sim.grind || sim.stall) ? (sim.tell || 0) : 0,
                        loud: tellLoud157,
                        armed: tellArmed,
                    }
                    groans157 = 0
                    tellRecross157 = 0
                    return out
                },
                // #3941 slice 159 QA: kiss voices since the last call (drains).
                // One per banked run whose peak tell cleared its earned rung
                // (slice 160: kissTier160 off the seat's ceiling, capped at
                // KISS_T159). DEV-only.
                kissVoices: () => { const out = { kisses: kisses159, proxTicks: proxTicks159 }; kisses159 = 0; proxTicks159 = 0; return out },
                // #4989 item 3 QA: the dash-back countdown (ticks the deck still
                // eases home after a slam ends; 0 = welded). DEV-only.
                wreckRet: () => wreckBuf.ret || 0,
                // #3941 slice 111 — REPLAY view for the kicker-cam audit leg: the
                // actor the replay is drawing (replaySim) in stateOf() shape, so a
                // drive leg can gate on the replayed air/airGrab/heading at the
                // replay cam (mode 'replay': back 3.4, side 0.9, lead 2.2). null
                // when no replay runs. DEV-only.
                replayView: () => (replayMode && replaySim ? stateOf(replaySim) : null),
                // #4327 — live pop-arm toggle for grindposedrive's A/B leg; call
                // with no argument to read which arm the pixel recorder is on.
                windpop: (v) => (v === undefined ? posePop() : setPosePop(v)),
                // #3941 slice 64 — deck-paint view for drive legs: the word
                // painted on the spot it teaches, plus its teach-until-ridden fade.
                // #3941 slice 71 — SPELL THE LEASE view for drive legs: the
                // live reveal (n, kick, movers), the card's OWN countdown t (the
                // reveal is card-time, like every presentation timer here — the
                // legs must measure it on that clock, not wall time), and the
                // letter the deck is currently breathing for.
                leaseSpell: () => ({ n: spellN, kick: Math.round(kickT * 1000) / 1000,
                    t: Math.round(leaseCallT * 1000) / 1000, nx: nxK71,
                    movers: spellMovers ? spellMovers.map(Boolean) : null }),
                // #3941 slice 86 (#4621) — PRESENTATION-CLOCK view for drive
                // legs: the slow-mo scale the cabinet derived THIS frame (from
                // the actor sim, so a replay's spell scales its own timers) and
                // whether a hold (pause overlay / contract) is freezing the
                // presentation with the world.
                viewClock: () => ({ slow: viewSlow86, hold: viewHold86 }),
                // #4643 — FACING view for grindriderface: the head/chest forward
                // axes (model +Z through the live three.js chain) and the board's
                // nose axis (deck +x), in world space, plus the stance grammar the
                // hero last composed. Grounded ticks say whether the boy faces
                // where he's going.
                rigFacing: () => {
                    const hero = rig.hero
                    const out = { hero: !!hero, sw: !!sim.sw, phase: sim.phase,
                        speed: Math.round((sim.speed || 0) * 1000) / 1000,
                        heading: Math.round(sim.heading * 1000) / 1000 }
                    if (hero) {
                        const axis = (obj, vx, vy, vz) => {
                            obj.getWorldQuaternion(TMPQ)
                            TMPV.set(vx, vy, vz).applyQuaternion(TMPQ)
                            const l = Math.hypot(TMPV.x, TMPV.z) || 1
                            return { x: Math.round(TMPV.x / l * 1000) / 1000, z: Math.round(TMPV.z / l * 1000) / 1000 }
                        }
                        out.head = axis(hero.bones.head, 0, 0, 1)
                        out.chest = axis(hero.bones.torso, 0, 0, 1)
                        out.nose = axis(rig.deck, 1, 0, 0)
                        out.diag = hero.diag || null
                    }
                    // #3941 slice 91 — the ROLL view for the live side-lean leg:
                    // the world-Y lift of the deck's local +z edge (edge offset is
                    // rotation-only, no translation needed). sign(roll) = −side on
                    // a settled grind: the edge above the rail rises. Outside the
                    // hero guard — the box deck leans too.
                    rig.deck.getWorldQuaternion(TMPQ)
                    TMPV.set(0, 0, 0.12).applyQuaternion(TMPQ)
                    out.roll = Math.round(TMPV.y * 1000) / 1000
                    // #3941 slice 149 — the TELL LEAN view: the group's own z
                    // tilt as the pose wrote it this frame (bal × the premium-
                    // scaled base) — roll probes deck x-tilt, this reads the
                    // fall-direction lean straight off the channel.
                    out.lean = Math.round(rig.g.rotation.z * 1000) / 1000
                    return out
                },
                // #3941 slice 74 — CHIP KICK view for drive legs: which line the
                // chip is breathing for (letter key / gap), the legend's own
                // clocks, and the run's movers truth — legs measure the real DOM
                // against this instead of trusting the wiring.
                chipKick: () => ({ k: screenRef.current === 'play' && leaseCallT <= 0 ? nxK71 : null,
                    gap: screenRef.current === 'play' && leaseCallT <= 0 && nxGap74,
                    teach: Math.round(moversTeachT * 1000) / 1000,
                    card: leaseCallT > 0,
                    // #3941 slice 76 — CHIP TICK view: how many handoff ticks
                    // this line has spent and where the breath last landed
                    // (letter key / 'GAP' / null), so legs count the voice
                    // against REAL banks instead of trusting the wiring.
                    ticks: tickN76, tickTok: tickTok76,
                    movers: moversRun ? moversRun.map(Boolean) : null }),
                // #3941 slice 72 — PREVIEW FLIGHT view for drive legs: is the
                // crane flying, which stop it's at, the stop names (k:word), and
                // the tour's OWN card clock (t is tour-seconds, like every
                // presentation timer here — legs measure on it, not wall time).
                tour: () => ({ on: tourLive, t: Math.round(tourT * 1000) / 1000, i: tourI,
                    dwell: tourDwell, kick: Math.round(tourKickT * 1000) / 1000,
                    blip: tourBlips,
                    // #3941 slice 82 / #4611 — the seed's own clock: the current
                    // stop's dwell seconds and the tour's total (arc stops dwell
                    // longer, so legs bind to the table, never to a metronome).
                    dwellSec: tourStops ? Math.round(tourStops[tourI].dwell * 100) / 100 : 0,
                    totSec: Math.round(tourTot * 100) / 100,
                    // #3941 slice 81 / #4587 — the eased dolly fraction of the
                    // current beat, each stop's plate NEAR edge (HALF_PLATE along
                    // the line toward the crane, seated on the drawn mesh) through
                    // the REAL camera (0 top … 1 bottom), the live lens, and the
                    // DWELLING letter card's projected HEIGHT in viewport pixels
                    // (its 1.5 m plane about the float centre — phone findability
                    // is pixels, not fractions). Legs prove the plate clears the
                    // bottom frame line on the lens that ships.
                    dolly: Math.round(tourDolly * 100) / 100,
                    // #4645 slice 97 — the current stop/leg-landing breath ratio
                    scale: Math.round(tourScale * 1000) / 1000,
                    near: tourStops ? tourStops.map((s) => { const hx = s.cx - s.x, hz = s.cz - s.z; const hd = Math.hypot(hx, hz) || 1; const nxp = s.x + hx / hd * HALF_PLATE, nzp = s.z + hz / hd * HALF_PLATE; return Math.round((1 - new THREE.Vector3(nxp, meshHeightAt(nxp, nzp), nzp).project(camera).y) / 2 * 100) / 100 }) : null,
                    fov: Math.round(camera.fov * 10) / 10,
                    // #3941 slice 85 / #4631 — the crane's live position (mm):
                    // the lean leg measures the fly leg's lateral sweep against
                    // the chord the camera itself flew.
                    cam: [Math.round(camera.position.x * 1000) / 1000, Math.round(camera.position.y * 1000) / 1000, Math.round(camera.position.z * 1000) / 1000],
                    cardPx: (() => { const s = tourStops && tourStops[tourI]; if (!s) return 0; const f = (py) => (1 - new THREE.Vector3(s.x, py, s.z).project(camera).y) / 2; return Math.round(Math.abs(f(s.y + TOUR_LETTER_FLOAT - 0.75) - f(s.y + TOUR_LETTER_FLOAT + 0.75)) * window.innerHeight) })(),
                    seed: tourSeed,
                    stops: tourStops ? tourStops.map((s) => `${s.k}:${s.word}`) : null,
                    // #3941 slice 73 — TOUR READ view: the featured letter key,
                    // each stop's LETTER CARD projected through the REAL camera
                    // to a screen fraction (0 top … 1 bottom — legs prove the
                    // low-third framing on the lens that ships, not the nominal
                    // table grindcheck already legislates), and each floating
                    // letter's live glow + scale so legs can prove the pulse.
                    feat: tourFeatK,
                    frame: tourStops ? tourStops.map((s) => Math.round((1 - new THREE.Vector3(s.x, s.y + TOUR_LETTER_FLOAT, s.z).project(camera).y) / 2 * 100) / 100) : null,
                    // #4555 polish — the DWELLED plate's live corners projected
                    // through the REAL camera (max = how close the paint's near
                    // edge sits to the bottom frame line at this stop; the leg
                    // holds it at or above the law's TARGET = what is DRAWN).
                    edges: (() => {
                        if (!tourLive || !tourStops || !deckWords[tourI]) return null
                        const p = deckWords[tourI].mesh.geometry.getAttribute('position'), mw = deckWords[tourI].mesh.matrixWorld, o = []
                        for (let i75 = 0; i75 < p.count; i75++) o.push(Math.round((1 - new THREE.Vector3().fromBufferAttribute(p, i75).applyMatrix4(mw).project(camera).y) / 2 * 100) / 100)
                        return o
                    })(),
                    letters: letterObjs.map((l, i) => ({ k: 'SKATE'[i], g: Math.round(l.glow.intensity * 100) / 100, s: Math.round(l.sp.scale.x * 1000) / 1000 })) }),
                // #3941 slice 75 — RECAP FLIGHT view for drive legs: is the
                // crane flying the run's line, which stop it's on, the stop
                // names (k:word), the run's ride record, and the flight's own
                // card clock (t is flight-seconds). `pending` proves the arm.
                flight: () => ({ on: flightLive, t: Math.round(flightT * 1000) / 1000, i: flightI,
                    echo: flightEcho, said: flightSaid,
                    dwell: flightDwell, kick: Math.round(flightKickT * 1000) / 1000,
                    // #3941 slice 82 / #4611 — the flight inherits per-letter
                    // dwell; report its clock too.
                    dwellSec: flightStops ? Math.round(flightStops[flightI].dwell * 100) / 100 : 0,
                    totSec: Math.round(flightTotal * 100) / 100,
                    // #3941 slice 81 / #4587 — the recap flight breathes the
                    // same dolly as the preview (report it, so legs can see it).
                    dolly: Math.round(flightDolly * 100) / 100,
                    // #4645 slice 97 — the flight's own per-stop breath ratio
                    scale: Math.round(flightScale * 1000) / 1000,
                    n: flightStops ? flightStops.length : 0,
                    stops: flightStops ? flightStops.map((s) => `${s.k}:${s.word}`) : null,
                    ridden: recap.ridden.slice(),
                    pending: !!pendingFlight && pendingFlight.length >= 2 }),
                deckPaint: () => { const A67 = deckWordsAt(sim.seed); return deckWords.map((d, j) => ({
                    k: 'SKATE'[j], word: d.word,
                    x: Math.round(d.mesh.position.x * 10) / 10, z: Math.round(d.mesh.position.z * 10) / 10,
                    vis: d.mesh.visible, op: Math.round(d.mesh.material.opacity * 100) / 100,
                    // #3941 slice 71 — the breath channel: green component of
                    // the plate tint (1.00 neutral white; the next objective's
                    // plate dips toward ~0.70 on the clock×5 heartbeat), so a
                    // drive leg can prove the paint breathes for ONE word.
                    g: Math.round(d.mesh.material.color.g * 100) / 100,
                    // #3941 slice 67 — the plate's fan: the five flow-station
                    // headings the rows are bent to, so drive legs can prove
                    // the curve, not just the base turn.
                    arc: A67[j].arc.map((a) => Math.round(a * 10000) / 10000),
                    // #3941 slice 67 — local-frame row midpoints of the fan
                    // ribbon (x/z): the page geometry itself, so drive legs can
                    // prove the plate BENDS, not just the table. Slice 70: the
                    // ribbon is resampledDevs-long, so read the live row count.
                    rows: (() => {
                        const pos = d.mesh.geometry.getAttribute('position'), o = []
                        for (let k = 0; k < pos.count / 4; k++) {
                            let sx = 0, sz = 0
                            for (let c = 0; c < 4; c++) { const i = k * 4 + c; sx += pos.getX(i); sz += pos.getZ(i) }
                            o.push([Math.round(sx / 4 * 1000) / 1000, Math.round(sz / 4 * 1000) / 1000])
                        }
                        return o
                    })(),
                    // #3941 slice 70 — right-hand boundary polyline of the
                    // plate (x>0 corners, bottom→top, 16 points for 15 rows):
                    // the actual page geometry, so the smoothness laws measure
                    // WHAT IS DRAWN, not a Node echo of the builder.
                    edge: (() => {
                        const pos = d.mesh.geometry.getAttribute('position'), o = []
                        const n = pos.count / 4
                        o.push([Math.round(pos.getX(1) * 1e4) / 1e4, Math.round(pos.getZ(1) * 1e4) / 1e4])
                        for (let k = 0; k < n; k++) o.push([Math.round(pos.getX(k * 4 + 2) * 1e4) / 1e4, Math.round(pos.getZ(k * 4 + 2) * 1e4) / 1e4])
                        return o
                    })(),
                    // #3941 slice 68 (69: mesh target) — seat residuals straight
                    // off the page geometry: the largest |vertex − meshHeightAt −
                    // CLEAR| over the plate's own vertices. Proves the cabinet
                    // baked the hug against the DRAWN surface.
                    resid: (() => {
                        const pos = d.mesh.geometry.getAttribute('position')
                        d.mesh.updateMatrixWorld()
                        let mx = 0
                        for (let i = 0; i < pos.count; i++) {
                            TMPV.set(pos.getX(i), pos.getY(i), pos.getZ(i))
                            d.mesh.localToWorld(TMPV)
                            mx = Math.max(mx, Math.abs(TMPV.y - meshHeightAt(TMPV.x, TMPV.z) - 0.05))
                        }
                        return Math.round(mx * 10000) / 10000
                    })(),
                    // #3941 slice 65 — the word's world text-top (the baked local
                    // +z through the mesh quaternion); its horizontal bearing is the
                    // yaw actually posed, so drive legs can prove the turn.
                    yaw: Math.round(Math.atan2(TMPV.copy(TXZ).applyQuaternion(d.mesh.quaternion).x,
                        TMPV.z) * 100) / 100,
                })) },
            }
            mountDbg({
                title: 'GRIND CITY',
                getState: () => {
                    const st = stateOf(sim)
                    return [`phase=${st.phase} mode=${st.mode}`, `pos=${st.x},${st.y},${st.z} v=${st.speed} hd=${st.heading}`,
                        `score=${st.score} chain=${st.chainPts}x${st.mult} letters=${Object.keys(st.letters).length}/5`,
                        `gems=${st.gems}/${st.gemTotal} all=${st.gemsAll} secret=${st.secret}`,
                        `air=${st.air} grind=${st.grinding} bal=${st.grindBal} manual=${st.manual} t=${st.timeLeft}`,
                        `railGrab=${st.railGrab || '-'} stall=${st.stall} stallT=${st.stallT} stallBal=${st.stallBal}`,
                        // #3941 slice 188 — the flow keep's live read: the tier
                        // now, the peak the chip spoke, the tier the run KEPT,
                        // the gift it would pay, and the held ticks per tier.
                        // Slice 189: the gift is table + BONUS (flowGiftKept) —
                        // the contract and the card never disagree.
                        `flow=${flowRead(sim).tier} peak=${flowPeakTier} kept=${flowKeptTier(flowHolds)} gift=${flowGiftKept(flowHolds)} bonus=${flowKeepBonus(flowHolds, flowKeptTier(flowHolds))} holds=${flowHolds ? flowHolds.ticks.join('/') : '-'}-${flowHolds ? flowHolds.tier : '-'}`]
                },
                actions: [
                    { label: 'fly gap', run: () => { sim.x = 4; sim.z = 3; sim.y = 1; sim.heading = Math.PI / 2; sim.speed = 8 } },
                    // #3941 slice 35: the WALL PLANT stage — mid-climb on the
                    // south quarterpipe with honest pump speed. QA drives the
                    // press-and-payout through the contract from here.
                    { label: 'plant', run: () => { sim.x = -15; sim.z = 9; sim.y = 0; sim.heading = Math.PI / 2; sim.speed = 6 } },
                    { label: 'rail', run: () => { sim.x = -11; sim.z = -2; sim.y = 1.4; sim.heading = 0; sim.speed = 7 } },
                    { label: 'pipe', run: () => { sim.x = -30; sim.z = 0; sim.y = -1; sim.heading = Math.PI; sim.speed = 8 } },
                    { label: 'lip', run: () => { sim.x = -24.6; sim.z = 0; sim.y = 0; sim.heading = Math.PI; sim.speed = 2 } },
                    { label: 'roof', run: () => { sim.x = -15; sim.z = 6; sim.y = 0; sim.heading = Math.PI / 2; sim.speed = 10.5 } },
                    { label: 'secret', run: () => { sim.x = 26; sim.z = 6; sim.y = -1; sim.heading = 0; sim.speed = 3 } },
                    { label: 'spot', run: () => { sim.x = 18.25; sim.z = -12; sim.y = 0.4; sim.heading = Math.PI / 2; sim.speed = 4 } },
                    { label: 'roofgrind', run: () => { sim.x = -18; sim.z = 14.0; sim.y = 3.2; sim.heading = 0; sim.speed = 6.5; sim.air = true; sim.vy = 0; } },
                    { label: 'secretcue', run: () => { sim.x = 17.5; sim.z = 6; sim.y = 0; sim.heading = 0; sim.speed = 1.2 } },
                    { label: 'bail', run: () => { sim.airTrick = { t: 0, flip: 1, flipDir: 1, flipRot: 90, spin: 0, rot: 0 }; sim.vy = -14 } },
                    // #3941 slice 20 QA: force the wink units without shopping
                    // (the till still owns the honest path; these drive the physics).
                    { label: 'rig', run: () => { runRig = { pop: 8, save: 1, land: 4, roll: 4 }; applyRig(sim, runRig) } },
                    { label: 'barefoot', run: () => { runRig = { pop: 0, roll: 0, save: 0, land: 0 }; applyRig(sim, runRig) } },
                    { label: 'switch', run: () => { sim.sw = !sim.sw } },
                    // #12129 — the concrete triptych's live switch (DEV panel only).
                    { label: 'concrete A', run: () => parkMesh.userData.concrete.set('A') },
                    { label: 'concrete B', run: () => parkMesh.userData.concrete.set('B') },
                    { label: 'concrete C', run: () => parkMesh.userData.concrete.set('C') },
                ],
            })
            exposeGame({
                id: 'grind-city',
                buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
                // #7780 — one synchronous loop body per contract frame(): the
                // readback then sees the render of the state it reports, never
                // a presented frame the pipeline is still chewing on.
                draw: () => { syncDraw84 = true; try { frame(performance.now()) } finally { syncDraw84 = false } },
                reset: (seed) => {
                    clearReplay()
                    bestLine = null; setBest(null)   // #3374: a harness session starts with no memory
                    bestSeed = 0; bestLog = []; bestStage = 0; bestRig = null; attractIdx = 0   // #9585: total forgetting reaches the rung too
                    // #3381: forgetting is total — the all-time store, the chip
                    // marker, the guest line and the share code all go cold.
                    try { window.localStorage.removeItem(STORE_KEY) } catch { /* nothing to forget */ }
                    clearPending()   // #3470: total forgetting includes the waiting line too
                    storedBank = null
                    allTimeV = false; setAllTime(false)
                    sharedMode = false; setSharedPts(null)
                    lastShareCode = null
                    // #4510: total forgetting reaches the cabinet's own record.
                    // The coach marks and the attract-demo tally live OUTSIDE the
                    // sim (localStorage + view vars), so a reset that left them
                    // standing let run-to-run view state ride the contract JSON —
                    // one page's second seed-7 drive saw the first drive's
                    // restore mark `started` and failed determinism. Same law as
                    // STORE_KEY above: a harness session starts with no memory.
                    coachFlags = {}
                    try { window.localStorage.removeItem(HINTS_KEY) } catch { /* nothing to forget */ }
                    // #3941 slice 97: total forgetting includes the habit bank —
                    // a harness session starts with every word fresh (slice-96's
                    // byte-identical crowns), the same law as STORE_KEY above.
                    // #3941 slice 98: total forgetting covers BOTH generations —
                    // the retired v1 key goes too, so a reset can never resurrect
                    // last month's familiarity.
                    // #3941 slice 99: and the stare ledger goes with it — a
                    // harness session has watched nothing.
                    // #3941 slice 100: chosen forgetting never apologizes —
                    // a pending amnesia line dies with the stores it named.
                    // #3941 slice 102: and its whisper dies with them — chosen
                    // forgetting reads nobody's wreckage.
                    resetWarn = ''
                    resetEcho = ''
                    habitStore = {}; habitRetire = false
                    try { window.localStorage.removeItem(HABIT_KEY) } catch { /* nothing to forget */ }
                    dwellStore = {}; flightSeen = null
                    try { window.localStorage.removeItem(DWELL_KEY) } catch { /* nothing to forget */ }
                    // #3941 slice 103 — and the seat the whisper may have
                    // boarded dies with the stores: chosen forgetting reads
                    // nobody's wreckage, not even a flight's.
                    flightEcho = ''; flightSaid = false
                    try { window.localStorage.removeItem(HABIT_KEY_OLD) } catch { /* nothing to forget */ }
                    // #3941 slice 103 — chosen forgetting leaves no census behind:
                    // a mirror of an emptied store could only mourn words the
                    // player chose to lose, and chosen forgetting never apologizes.
                    try { window.localStorage.removeItem(CENSUS_H_KEY) } catch { /* nothing to forget */ }
                    try { window.localStorage.removeItem(CENSUS_D_KEY) } catch { /* nothing to forget */ }
                    coachId = null; coachT = 0; coachBurn = {}
                    demoSeen = {}; demoLit = {}; demoId = null; demoT = 0; demoDoneV = false
                    setDemoV({ seen: {}, done: false, sealed: 0 })
                    setCoachCard(false)   // the harness drops in on the deck, not the card
                    lastRace = null
                    visSquash = 0; visPush = 0; attractV = style0; attractLoop = 1   // #7780 — visPush rides the sim tick: a fresh drop-in starts uncharged
                    visPop = 0; prevAir = false; visDeck = 0; visGlean = 0; gleanSide = 0   // #10563 — the rider grammar resets with the drop-in; prevAir false lets the fresh run's first rise stamp its pop
                    visWreck = 0; wreckBuf.full = false; wreckBuf.spinSign = 0; wreckBuf.ret = 0; visNose = 0   // slice 118 — the lobby never rides a wreck; #5037 — nor a nose load
                    // #6854 — total forgetting reaches the camera siblings too.
                    // visCarve/visBank/visTuck/visStreak/visCrouch only advance
                    // in the rAF draw pass, so a reset that leaves them standing
                    // lets the frames between two drives bleed view residue into
                    // state() — the determinism contract then sees release()-era
                    // camera timing, not the sim. Zero them all here (the draw
                    // pass re-smooths from zero on the first frame).
                    delete carveBuf.carv; visCarve = 0; visBank = 0; visTuck = 0; visStreak = 0; visCrouch = 0
                    // #7780 — and the camera answers, same residue law: a hard cut
                    // so the first drawn frame is the chase ideal (the recorded
                    // lens becomes a pure function of the route), a fresh tick
                    // reference, and a rig that has never posed — attract's
                    // wind-blend residue would otherwise bleed into the drop-in's
                    // first frames. The crown/sun/revert answers forget too.
                    camCut = 1; camTick = 0; rig.pw = null; ghostRig.pw = null
                    camRig.reset()
                    // #10454 L11 — the fade answers the same hard cut: state
                    // opaque, and the DRAWN materials restored now, so a clone
                    // still holding a transit's opacity cannot bleed into the
                    // drop-in's first frames.
                    fadeState.reset()
                    for (const g of fadeGroups) { applyKitFade(g.grp, 1); g.last = 1 }
                    sunFlare = 0; monIgn = 0; revertCam = 0
                    // #7814 — the harness may seat a rung: ?stage=n drops the
                    // drive onto the ladder's card, so the baseline's EAST run
                    // puts the second park in front of the critic (PLAN.md's
                    // breadth law: one baseline run in every level). No param =
                    // today's ride, byte-identical (clampStage of junk is 0).
                    const qs = clampStage(Number(new URLSearchParams(window.location.search).get('stage')))
                    sim = makeGame(seed >>> 0, modeRef.current, qs)
                    if (qs > 0) { stageSelRef.current = qs; setStageSel(qs); lookGrade(qs) }   // the run wears the rung it rides, as the drop-in does
                    wearReset(wear); wearBlit(wear); puddleReset(puddles); ripples.reset(); resetParticleSeed()   // #3941 slice 170: the harness reset drops in on clean concrete; slice 198: on standing water; slice 202: and on still rings; #7780: and on a fresh particle RNG — two drives of one page throw the same sparks
                    polishReset(polish); polishLayer.refresh(polish)   // #3941 slice 172: the harness reset drops in on clean steel
                    sim.phase = 'play'
                    runRig = applyRider(rigOf(shop), rider)   // #3941 slice 20: a harness reset drops in on today's kit (empty card = barefoot); #7970: under the chosen rider's stance too
                    applyRig(sim, runRig)
                    bot = makeBot()
                    attractMode = false
                    screenRef.current = 'play'
                    setScreen('play')
                    chipRearm()   // #10829 — a harness reset drops in on a zero chip AND a zero contract in BOTH modes (#3941 slice 193's flowCarry(null) is one of its clears): startGhost below re-arms the ghost only in run mode, and state() reports the race/pace/flow chips to every drive whatever the mode
                    if (modeRef.current === 'run') startGhost(0)   // #3941 slice 6
                    return stateOf(sim)
                },
                tick: (p) => {
                    // #4806 — while driven, these ticks ARE the loop: the recap
                    // flight rides driveFlightTick and the replay tape advances
                    // through stepReplay (its pads come from the log, exactly as
                    // the frame feeds them), so play → replay → flight → over-card
                    // is reachable by step() alone — the whole end-of-run chain is
                    // provable live, not just in the node laws. The flight test
                    // goes FIRST because finishOver keeps replayMode up while the
                    // crane owns the screen (the frame loop runs both, exactly
                    // like this mirror does when flight ends).
                    if (flightLive && screenRef.current === 'flight') driveFlightTick()
                    else if (replayMode) stepReplay()
                    else simTick(p)
                    return stateOf(sim)
                },
                // #3470: the contract's mid-run state save — snapshot packs the
                // plain sim + pad log, restore resumes the exact tick. One pack
                // may be restored any number of times (#381 — unpackRun deep-copies).
                // #4510: the sim was never the whole truth at a tick — the coach's
                // trick marks and the demo tally live outside it, and tricks land
                // between snapshot and restore (script pads pop a real ollie), so
                // a faithful rewind carries a view sidecar `v` and puts those
                // records back exactly as they were. Bare packs still restore
                // (legacy shape — they just can't rewind what they don't carry).
                // #11578: snapshot refuses outside a live run (null, never a pack
                // validRun would reject — the lobby's ticks are never logged),
                // and restore says whether the resume landed.
                snapshot: () => (runPackable() ? {
                    r: packRun(sim, inputLog, flowContract()),
                    v: {
                        coachFlags: { ...coachFlags }, coachId, coachT, coachBurn: { ...coachBurn },
                        demoSeen: { ...demoSeen }, demoLit: { ...demoLit }, demoId, demoT, demoDoneV,
                        lastRace: lastRace ? { ...lastRace } : null, visSquash, visCarve, carveH: carveBuf.carv ? carveBuf.carv.h : null, visWreck, wreckFull: !!wreckBuf.full, spinSign: wreckBuf.spinSign || 0, ret: wreckBuf.ret || 0, visNose, attractV, visTuck, visStreak, visBank, visCrouch, gAllTick: ghostAllTick, pAllTick: playerAllTick,   // #10829 — the camera siblings (#6854 zeroes them, state() reports them) and the race-tick pair ride the rewind too
                    },
                } : null),
                restore: (p) => {
                    // #11578 — the resume is the law: a rejected pack resumes
                    // nothing, and the sidecar must not repaint the view against
                    // the untouched sim either (the old silent no-op left the
                    // coach/vis fields landing while the tick stood still).
                    const ok = resumeInto(p && p.r ? p.r : p)
                    if (ok && p && p.v) {
                        // resumeInto retires the flow card with a `started` mark —
                        // the rewind lands last: the tick is restored, not restarted.
                        coachFlags = { ...p.v.coachFlags }; persistCoach()
                        coachId = p.v.coachId; coachT = p.v.coachT; coachBurn = { ...p.v.coachBurn }
                        demoSeen = { ...p.v.demoSeen }; demoLit = { ...p.v.demoLit }
                        demoId = p.v.demoId; demoT = p.v.demoT; demoDoneV = p.v.demoDoneV
                        lastRace = p.v.lastRace ? { ...p.v.lastRace } : null
                        visSquash = p.v.visSquash; visCarve = p.v.visCarve || 0
                        visWreck = p.v.visWreck || 0; wreckBuf.full = !!p.v.wreckFull   // slice 118 — a rewind lands mid-slam with its board still flying
                        wreckBuf.spinSign = p.v.spinSign || 0   // #4989 — the rewind carries the slam's mirror sign too (a bare legacy pack restores the fixed tumble)
                        wreckBuf.ret = p.v.ret || 0             // #4989 — and the dash-back countdown (a bare legacy pack lands welded)
                        visNose = p.v.visNose || 0   // #5037 — a rewind lands mid-flick with the nose still loaded (a bare legacy pack lands flat)
                        visTuck = p.v.visTuck || 0; visStreak = p.v.visStreak || 0   // #10829 — the camera siblings land back exactly: reset zeroes them (#6854), state() reports them, so a bare restore let the 37 steps' residue stand instead of the snapshot's tick
                        visBank = p.v.visBank || 0; visCrouch = p.v.visCrouch || 0
                        ghostAllTick = p.v.gAllTick ?? null; playerAllTick = p.v.pAllTick ?? null   // #10829 — startGhost re-arms the ghost at the pack's tick, but the snapshot's race-tick pair lands back exactly as it was (a bare legacy pack lands null)
                        carveBuf.carv = p.v.carveH === null || p.v.carveH === undefined ? null : { h: p.v.carveH, t: 0, v: p.v.visCarve || 0 }
                        if (carveBuf.carv === null) delete carveBuf.carv
                        attractV = p.v.attractV
                    }
                    // #11578 — restored says whether the resume landed: the old
                    // restore returned the untouched sim as if it had resumed,
                    // so a rejected pack read as a silent success to every caller.
                    return { ...stateOf(sim), restored: ok }
                },
                state: () => ({ ...stateOf(sim), squash: Math.round(visSquash * 100) / 100, carve: Math.round(visCarve * 1000) / 1000, tuck: Math.round(visTuck * 1000) / 1000, streak: Math.round(visStreak * 1000) / 1000, truck: Math.round(carveTruckRoll(visCarve) * 1000) / 1000, bank: Math.round(visBank * 1000) / 1000, wreck: Math.round(visWreck * 100) / 100, nose: Math.round(visNose * 1000) / 1000, crouch: Math.round(visCrouch * 1000) / 1000, shop: { wallet: shop.wallet, deck: shop.deck, owned: shop.owned.deck.length + shop.owned.helm.length + shop.owned.pad.length + shop.owned.skate.length, buyback: !!shop.buyback, socks: !!shop.socks, wear: { helm: shop.wear.helm, pad: shop.wear.pad, skate: shop.wear.skate } }, keeper: keeperRef.current ? { id: keeperRef.current.id, mood: keeperRef.current.mood } : null, seed: sim.seed, hash: hashState(sim), attract: attractMode, coach: { hint: coachId, card: wantsCard(coachFlags), flags: { ...coachFlags }, demo: { hint: demoId, seen: { ...demoSeen }, lit: { ...demoLit }, done: demoDoneV } }, cam: camMode, replay: replayProgress(), sfxDuck: attractMode ? ATTRACT_SFX : 1, orbit: !!orbitOn, best: bestLine && { ...bestLine }, bestLog: bestLog.length, attractLine: attractMode && bestLog.length > 0, allTime: allTimeV, stored: storedBank ? storedBank.score : null, shared: sharedMode && sharedLine ? sharedLine.score : null, shareCode: lastShareCode, attractStyle: attractV, thinks: !!bot.thinks, nSearch: bot.nSearch || 0, nCommit: bot.nCommit || 0, ghost: ghostSim && !attractMode && !replayMode && screenRef.current === 'play' ? { src: ghostSrc, score: ghostSim.score, letters: Object.keys(ghostSim.letters).length, done: !!ghostSim.done, dist: Math.round(Math.hypot(ghostSim.x - sim.x, ghostSim.z - sim.z) * 10) / 10, allTick: ghostAllTick, pAllTick: playerAllTick, lead: raceDelta({ score: sim.score, letters: Object.keys(sim.letters).length }, { score: ghostSim.score, letters: Object.keys(ghostSim.letters).length }).lead, overtake: raceOvertakeN, paceFlip, paceFlipN, ...paceReads() } : null, race: lastRace ? { ...lastRace } : null, flow: { ...flowRead(sim), calls: flowCallN, lastCall: flowLastCall, peak: flowPeakTier, gift: flowGiftKept(flowHolds), kept: flowKeptTier(flowHolds), bonus: flowKeepBonus(flowHolds, flowKeptTier(flowHolds)) }, flowEcho: flowEcho ? { tier: flowEcho.tier, tick0: flowEcho.tick0 } : null }),
                canvas: () => canvas,
            })
        }

        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener('resize', resize)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            canvas.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('pagehide', savePending)
            document.removeEventListener('visibilitychange', onHide)
            unexposeFeedbackState()
            if (import.meta.env.DEV) { unmountDbg(); unexposeGame(); delete window.__grindTest }
            // #3941 slice 178 — the roll bed is sustained: unmount must silence
            // it or the plaza keeps humming in a tab that no longer exists.
            AC.stopLoopNoise()
            renderer.dispose()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- hud holds stable ref boxes; the sim world is built once per mount
    }, [])

    const entry = GAMES.find((g) => g.label === 'GRIND CITY')

    // #3941 slice 165 — THE HUD STEPS OFF THE WOOD (#5160 doctrine): the stage
    // is `fixed inset-0`, so at ≥1200px GameChrome's woodgrain side boards
    // (z-[45], RAIL_W px) sat ON TOP of the canvas's outer wall columns and of
    // every edge-pinned chip — the right column read `STA…` under the wood.
    // The shell publishes the width it paints as `--rail-w`; insetting the root
    // is the SSX/Contra/BoulderDash move, and every absolute chip inside
    // (right-3 / left-3) follows it for free. Below the breakpoint the var
    // answers 0px: byte-identical edge-free frame.
    return (
        <div className="fixed inset-0 flex items-center justify-center bg-black" ref={stageRef} style={{ left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <canvas ref={canvasRef} className="block h-full w-full" />
            {/* HUD */}
            <div className="pointer-events-none absolute inset-0 select-none font-mono">
                <div ref={hud.cut} className="absolute inset-0 bg-white" style={{ opacity: 0 }} />
                {/* #3941 slice 13: the coach chip hoists above the screens — it
                    speaks in live play (slice 11) AND over the teaching attract
                    (slice 13); the loop owns its opacity. */}
                {/* #7429 — the coach pill's phone home: the pad band owns the
                bottom (PUMP at x196+, the type chip above it), so the pill
                rides the LEFT band, above both, and wraps to two honest lines
                (the longest hint is 34 chars — truncate hid half of it). */}
                <div ref={hud.coach} data-q="coach" className={`pointer-events-none absolute rounded border border-[#7dffb0]/40 bg-black/45 px-3 py-1 text-[11px] font-black italic tracking-[0.14em] text-[#7dffb0] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] ${phoneHud
                    ? 'left-2 bottom-[calc(8rem+var(--sab,0px))] max-w-[47vw] text-left whitespace-normal leading-[1.2]'
                    : 'left-1/2 bottom-16 max-w-[92vw] -translate-x-1/2 truncate text-center'}`} style={{ opacity: 0 }} />
                {/* #5018 — the centre callout, hoisted above the screens
                    (coach-chip precedent, slice 13). #10865 moved the trick
                    names to the corner stack below: the element stays mounted
                    for the other centre messages — bails, dare kicks and stage
                    cards ride their existing channels untouched, and the centre
                    band is clear at the commit moment. */}
                <div data-q="callout" ref={hud.callout} className="absolute left-1/2 top-[46%] whitespace-nowrap text-2xl font-black italic tracking-[0.18em] text-[#ffd35e] drop-shadow-[0_0_16px_rgba(242,169,60,.7)] drop-shadow-[0_3px_0_rgba(0,0,0,.9)] sm:top-[32%] sm:text-4xl" style={{ opacity: 0 }} />
                {/* #10865 — the trick-name corner stack, hoisted with the
                    callout (#5018 doctrine): names accumulate top-left while
                    the line is unbanked — the eye's home band beside the
                    line-readout, never over the landing or the line ahead.
                    The loop owns its entries, pops and opacity; a screen that
                    isn't narrating clears it. */}
                <div data-q="trickstack" ref={hud.trickStack} className="absolute left-2 top-[calc(0.5rem+var(--sat,0px))] flex flex-col items-start gap-px sm:left-3" style={{ opacity: 0 }} />
                {/* #10936 — the edge tell: the pin's missing read (scout round 11).
                    The clamp and the cruise floor are settled laws; the chip is
                    the one thing that was missing when the board lived at the
                    edge and the view used to die in the ring. */}
                <div ref={hud.edgeTell} data-q="edge-tell" className="pointer-events-none absolute left-1/2 top-[20%] -translate-x-1/2 whitespace-nowrap text-xl font-black italic tracking-wider text-[#ffd35e] drop-shadow-[0_3px_0_rgba(0,0,0,.85)] transition-opacity duration-150 [@media(max-height:500px)]:text-base" style={{ opacity: 0 }}>THE EDGE — STEER OFF</div>
                {screen === 'play' && (
                    <>
                        {/* #3941 slice 167 — the speed field: SSX's velocity
                            streaks (#5668), opening where the ride-tell
                            saturates and fulling a breath under the ceiling.
                            MOUNT IS THE GATE (play alone, slice-156 doctrine).
                            overflow-hidden inside the stage root: slice 165's
                            --rail-w inset frames it for free — no ray paints
                            over the wood. First child: every chip paints on
                            top of it. */}
                        <div ref={hud.streaks} data-q="speed-streaks" className="pointer-events-none absolute inset-0 overflow-hidden" style={{ opacity: 0 }}>
                            {Array.from({ length: STREAK_N }, (_, i) => (
                                <div key={i} data-q="speed-streak" className="absolute left-1/2 top-1/2 h-[3px] w-[16vmin] origin-left rounded-full bg-gradient-to-r from-white/0 via-white/95 to-white/0" style={{ opacity: 0, transform: `rotate(${STREAK_ANG[i]}deg)` }} />
                            ))}
                        </div>
                        {/* #3941 slice 165 — on touch phones (#885) the site's
                            JALFERN.COM mark moves to the top-CENTRE band, right
                            where the run clock lives: the clock yields it the
                            band (mark bottom ≈ 52px + sat) and sits below. */}
                        <div ref={hud.time} className="absolute left-1/2 top-2 -translate-x-1/2 text-3xl font-bold text-white drop-shadow-[0_2px_0_rgba(0,0,0,.8)] [@media(pointer:coarse)_and_(max-width:480px)]:top-[calc(3.5rem+var(--sat,0px))]" />
                        {/* #9419 (squad slice — the line trace): the live line
                            readout — points × multiplier, the eye's home
                            mid-run, right under the clock the eye already
                            visits. Gold = the line's own colour. MOUNT IS THE
                            GATE: it lives in the play fragment alone. */}
                        <div ref={hud.lineReadout} data-q="line-readout" className="pointer-events-none absolute left-1/2 top-[11%] whitespace-nowrap text-3xl font-black italic tracking-wide text-[#ffd35e] drop-shadow-[0_3px_0_rgba(0,0,0,.85)] transition-opacity duration-150 [@media(pointer:coarse)_and_(max-width:480px)]:top-[calc(6.5rem+var(--sat,0px))]" style={{ opacity: 0, transform: 'translate(-50%,0)' }} />
                        <div ref={hud.score} className="absolute bottom-3 left-3 text-4xl font-black italic text-[#ffd35e] drop-shadow-[0_3px_0_rgba(0,0,0,.85)]" />
                        {/* #13477 scout r30 — the chain multiplier printed ON the
                            PTS line: both anchored left-3, mult at bottom-16
                            (64 px, 24 px box) over combo at bottom-[3.75rem]
                            (60 px, 17 px box) — a 13 px overlap for as long as
                            any chain lives (a6 crop, every form factor). Lifted
                            to bottom-[5.5rem]: score 12–52, PTS 60–80, mult
                            88–116 from the floor — an 8 px breath, phone coach
                            chip (128 px) still clear. */}
                        <div ref={hud.mult} data-q="mult" className="absolute bottom-[5.5rem] left-3 text-xl font-black italic text-white drop-shadow-[0_2px_0_rgba(0,0,0,.85)]" />
                        <div ref={hud.combo} data-q="pts" className="absolute bottom-[3.75rem] left-3 text-sm font-bold tracking-widest text-white/90" />
                        <div ref={hud.flash} data-q="flash" className="absolute bottom-24 left-1/2 -translate-x-1/2 text-5xl font-black italic text-[#7dffb0] drop-shadow-[0_3px_0_rgba(0,0,0,.85)] transition-opacity duration-150" style={{ opacity: 0 }} />
                        <div ref={hud.manual} className="absolute bottom-36 left-1/2 whitespace-nowrap text-2xl font-black italic tracking-wider text-white drop-shadow-[0_2px_0_rgba(0,0,0,.85)]" style={{ opacity: 0, transform: 'translate(-50%,0)' }} />
                        {/* #3941 slice 3 — switch stance chip: the single tell,
                            green, phone-safe right column (SHARE lives on menu
                            screens only, never on play) */}
                        {/* #7429 — the phone tells stack: bottom-16/4.6rem/24 all
                        sat inside the pad band (PUMP/OLLIE), so on phones the
                        three tells ride the right column above flow/rival —
                        right-anchored, 13px apart, no width can reach them.
                        #7442 — desktop got the same treatment: the rig tell's
                        4.6rem cranny sat 9.6px above the switch chip and they
                        overlapped ~13px whenever both lit; the rig tell now
                        takes its own slot at bottom-48, above flow, the
                        column's 32px rhythm unbroken. */}
                        <div ref={hud.switchT} data-q="switch-chip" className={`absolute right-3 rounded border border-[#7dffb0]/60 bg-black/45 px-2 py-0.5 text-[11px] font-black italic tracking-[0.18em] text-[#7dffb0] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] ${phoneHud ? 'bottom-[calc(16.75rem+var(--sab,0px))]' : 'bottom-16'}`} style={{ opacity: 0 }} />
                        <div ref={hud.rigChip} data-q="rig-chip" className={`absolute right-3 rounded border border-[#ffd35e]/50 bg-black/45 px-2 py-0.5 text-[10px] font-black italic tracking-[0.14em] text-[#ffd35e] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] ${phoneHud ? 'bottom-[calc(14.5rem+var(--sab,0px))]' : 'bottom-48'}`} style={{ opacity: 0 }} />
                        {/* stance tell (#11932): above the rig chip's anchor — the
                            right column stacks switch 16 / special 24 / rig 48 on
                            desktop, 12.25 / 14.5 / 16.75rem on phone; 32 / 19.5rem
                            is the free slot in both stacks */}
                        <div ref={hud.stanceTell} data-q="stance-tell" className={`absolute right-3 rounded border border-white/40 bg-black/45 px-2 py-0.5 text-[10px] font-black italic tracking-[0.14em] text-white/85 drop-shadow-[0_2px_0_rgba(0,0,0,.9)] ${phoneHud ? 'bottom-[calc(19.5rem+var(--sab,0px))]' : 'bottom-32'}`} style={{ opacity: 0 }} />
                        {/* #3941 slice 4 — special meter: the ONE chip (segments → READY
                            → gold ×2 countdown, driven by charge/specialT), over a warm
                            screen tint that pulses for the spell. Phone-safe column. */}
                        <div ref={hud.tint} data-q="special-tint" className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,170,60,0)_38%,rgba(255,150,40,.5)_100%)]" style={{ opacity: 0 }} />
                        <div ref={hud.special} data-q="special-meter" className={`absolute right-3 rounded border bg-black/45 px-2 py-0.5 text-[11px] font-black italic tracking-[0.18em] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] ${phoneHud ? 'bottom-[calc(12.25rem+var(--sab,0px))]' : 'bottom-24'}`} style={{ opacity: 0 }} />
                        {/* #3941 slice 165 — the right column's top band belongs
                            to the chrome until the wood arrives: PAUSE (0.75rem)
                            and PADS (2.75rem) are fixed top-right at EVERY width,
                            so below the 1200px rail line the column starts under
                            them at 4.75rem (the sibling-game pill band, Asteroids/
                            Joust/QBert) and rides the safe-area inset like they
                            do. At ≥1200px the stage is inset past the boards, the
                            column sits left of the wood, and the tight top band
                            comes back (min-[1200px] = RAIL_MQ, the same line). */}
                        <div ref={hud.stageChip} data-q="stage-chip" className="absolute right-3 top-[calc(4.75rem+var(--sat,0px))] min-[1200px]:top-2 max-w-[48vw] truncate rounded border bg-black/45 px-2 py-0.5 text-[10px] font-black italic tracking-[0.14em] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]" style={{ opacity: 0 }} />
                        {/* #7429 — the goal chip at phone width: 45vw (175px)
                        ellipsized "GAP BIG AIR" to "GAP BIG A…"; 68vw (265px)
                        carries the worst-case text ("GOAL 1/4 · TWIN REVERTS
                        12/15" ≈ 256px with padding) with truncate still the
                        honest fallback. The top-right column is clear left of
                        it — nothing shares that band. */}
                        <div ref={hud.chalChip} data-q="chal-chip" className={`absolute right-3 top-[calc(6.75rem+var(--sat,0px))] min-[1200px]:top-10 truncate rounded border bg-black/45 px-2 py-0.5 text-[10px] font-black italic tracking-[0.12em] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] ${phoneHud ? 'max-w-[68vw]' : 'max-w-[45vw]'}`} style={{ opacity: 0 }} />
                        <div ref={hud.spotChip} data-q="spot-chip" className="absolute right-3 top-[calc(8.625rem+var(--sat,0px))] min-[1200px]:top-[4.4rem] max-w-[45vw] truncate rounded border bg-black/45 px-2 py-0.5 text-[10px] font-black italic tracking-[0.12em] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]" style={{ opacity: 0 }} />
                        {/* #3941 slice 6 — rival chip: the chase line's live score,
                            pink, stacked under the special meter (phone-safe column) */}
                        <div ref={hud.rival} data-q="rival-chip" className="absolute right-3 bottom-32 max-w-[45vw] truncate rounded border bg-black/45 px-2 py-0.5 text-[11px] font-black italic tracking-[0.18em] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]" style={{ opacity: 0 }} />
                        {/* #3941 slice 186 — the flow chip: the ride's own state
                            (flowRead's tier word — COLD hides it), gold → orange →
                            red as the flow climbs, stacked above the rival in the
                            phone-safe right column. MOUNT IS THE GATE: play alone. */}
                        <div ref={hud.flow} data-q="flow-chip" className="pointer-events-none absolute right-3 bottom-40 rounded border bg-black/45 px-2 py-0.5 text-[11px] font-black italic tracking-[0.18em] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]" style={{ opacity: 0 }} />
                        {/* #3941 slice 158 — the play-side speed chip: slice
                            136's rung-flash voice finally gets a face (its old
                            write target only mounted in replay — the README
                            slice-145 dead-wire note). Gold grammar from the
                            replay chip, play-chip sizing; stacks under the
                            simmer chip above the letters column — and like the
                            right column (slice 165) the whole left edge yields
                            the chrome's top band (ARCADE 0.75rem, FEEDBACK
                            2.75rem) until the wood arrives at min-[1200px].
                            MOUNT IS THE GATE: it exists in play alone, so no
                            screen test guards its writes. */}
                        <div ref={hud.speedPlay} data-q="speed-play" className="pointer-events-none absolute left-3 top-[calc(6.25rem+var(--sat,0px))] min-[1200px]:top-8 rounded border border-white/40 bg-black/50 px-2 py-0.5 text-[11px] font-black italic tracking-[0.14em] text-[#ffd35e] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] transition-opacity duration-150" style={{ opacity: 0 }} />
                        {/* #3941 slice 195 (#6053) — the callout band (top-[46%])
                            crosses this content-sized column (bottom 273.3px
                            measured) whenever 0.46·H < 273.3 (H ≤ 594) AND the
                            centered callout reaches the left edge (W ≲ 500 with
                            the worst-case 'ROOF GRIND!'): measured 1086px² at
                            320×568, 2245px² at 320×540. Direction 1 from the
                            issue — compact the column, leaving the callout top
                            and the msg-banner formula (slice 194) byte-identical.
                            max-sm + height window, the slice-194 pattern: the
                            overlap zone is narrow-screen portrait — wide and
                            landscape boxes park the centered callout horizontally
                            clear of the column anyway (measured at 844×390:
                            callout x 267 > column right 147, and the touch
                            letterbox lifts its top to 0.46×271). Notched phones
                            (sat > 0) sit outside the window anyway: their
                            H ≥ 812 puts 0.46·H ≥ 373 > 273+sat — the column's
                            +sat and the callout's bare 46% only diverge where
                            there is no overlap to begin with. Inside the window:
                            gaps 4→2px, every row's leading collapses to 1
                            (text-xs rows 16→12, the 10/9px chips to their font
                            size, the S-K-A-T-E <b>s keep their 18px glyphs at a
                            28→18px line). −44px measured: column bottom 273.3 →
                            229 vs the callout's worst pop-top ≈246 at H=540 —
                            ≈17px of air; tall screens and desktop never see it. */}
                        {/* #11933 — the desktop legibility gate: at min-[1200px] the
                            column wears a larger face (text-sm base, text-2xl letters,
                            11-12px chips) and the chips' hard 0-blur black shadow instead
                            of the soft 2px one, so the run's goal reads at a glance over
                            bright concrete. Phone and tablet widths keep every byte of
                            the old type; the anchors (left-3 / top) never move. */}
                        <div className="absolute left-3 top-[calc(8.25rem+var(--sat,0px))] min-[1200px]:top-16 space-y-1 max-sm:[@media(max-height:594px)]:space-y-0.5 max-sm:[@media(max-height:594px)]:leading-none text-xs tracking-widest text-white drop-shadow-[0_2px_2px_rgba(0,0,0,.9)] min-[1200px]:text-sm min-[1200px]:space-y-1.5 min-[1200px]:drop-shadow-[0_2px_0_rgba(0,0,0,.95)]">
                            {/* #3941 slice 71 — the spell target: inline-block so
                                the reveal kick (transform scale) applies; the view
                                loop lights these boxes as the card spells. */}
                            <div ref={hud.letters} data-q="letters-chip" className="font-bold tracking-[0.2em]" style={{ opacity: 0 }}>
                                <b className="inline-block text-lg min-[1200px]:text-2xl max-sm:[@media(max-height:594px)]:leading-none">S</b>{' '}<b className="inline-block text-lg min-[1200px]:text-2xl max-sm:[@media(max-height:594px)]:leading-none">K</b>{' '}<b className="inline-block text-lg min-[1200px]:text-2xl max-sm:[@media(max-height:594px)]:leading-none">A</b>{' '}<b className="inline-block text-lg min-[1200px]:text-2xl max-sm:[@media(max-height:594px)]:leading-none">T</b>{' '}<b className="inline-block text-lg min-[1200px]:text-2xl max-sm:[@media(max-height:594px)]:leading-none">E</b>
                            </div>
                            <div ref={hud.smove} data-q="session-spot" className="text-[10px] font-black italic tracking-[0.14em] text-[#ffd35e]/85 min-[1200px]:text-xs" style={{ opacity: 0 }} />
                            {/* #3941 slice 74 — MOVERS TEACH: the chip's colour
                                language in one line, riding from the lease card
                                through +4 s, then out of the way. */}
                            <div ref={hud.moversT} data-q="movers-ticker" className="text-[9px] font-black tracking-[0.12em] min-[1200px]:text-[11px]" style={{ opacity: 0 }}>
                                <span className="text-[#ff8a3d]">■ MOVED</span><span className="text-white/50"> · </span><span className="text-[#7dffb0]">■ HELD</span>
                            </div>
                            <div ref={hud.gap} className="font-bold">◇ GAP OF THE DAY</div>
                            <div ref={hud.tgt} className="font-bold" style={{ opacity: 0 }}>◇ SCORE {SCORE_GOAL}</div>
                            <div ref={hud.gem} className="font-bold" style={{ opacity: 0 }} />
                            {/* #3941 slice 56 — the objective arrow: the glyph spins to
                                the screen bearing of the nearest objective, the label
                                names it and its range. Letter while uncollected, gold
                                when the only job left is the trench. */}
                            <div ref={hud.nx} data-q="next-arrow" className="font-black italic tracking-[0.12em]" style={{ opacity: 0 }}>
                                <span data-q="next-arrow-glyph" className="inline-block">➤</span>
                                <span data-q="next-arrow-label" className="ml-1" />
                            </div>
                        </div>
                        {/* #3941 slice 63 — lease card: one shot per run at drop-in,
                            naming where this seed hung the word, whole roster under it.
                            #3941 phone HUD — the card's 16% top sat ON the checklist
                            column on a phone (measured at 390x844: column top 8.25rem
                            = 132, card band 135-197 — the S-K-A-T-E letters and the
                            WORD/MOVED rows read through black/55+blur exactly while the
                            run's contract was up, the one moment both matter). The
                            column is content-sized to ~273px (slice 195's measure), the
                            callout band is 46% of H (388 at 844): the slot between them
                            is the card's phone home — 17.5rem + sat clears the column
                            bottom and stays ~5-50px above the callout at every sat.
                            Desktop keeps 16% byte-for-byte (phoneHud gate). */}
                        <div ref={hud.lease} data-q="lease-call" className={`pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded border border-[#ffd35e]/50 bg-black/55 px-4 py-1.5 text-center drop-shadow-[0_3px_0_rgba(0,0,0,.9)] ${phoneHud ? 'top-[calc(17.5rem+var(--sat,0px))]' : 'top-[16%]'}`} style={{ opacity: 0 }}>
                            <div ref={hud.leaseTag} data-q="lease-tag" className="text-lg font-black italic tracking-[0.22em] text-[#ffd35e] sm:text-2xl" />
                            <div ref={hud.leaseLine} data-q="lease-line" className="mt-0.5 text-[9px] font-black tracking-[0.1em] text-white/85 sm:text-[11px]" />
                        </div>
                        {/* Goal/trick banner: below the checklist + inset on phones so it
                            never runs through S-K-A-T-E or off a narrow edge (#3233 tail).
                            #5730: the old phone slot (top-40 = 160px) sat INSIDE the column
                            band — its bottom measures 273px (content-sized, safe-area riding),
                            so the shout printed through S-K-A-T-E at 390px. 17.5rem (280px)
                            on the SAME inset clears the column by ~7px and keeps even a
                            one-line shout above the 46% callout band on 667px-tall screens.
                            #5918: on SHORT phone viewports (~540–652px tall) the callout
                            band — 46% of H — climbs ACROSS the 280px line and the two
                            shouts overlapped (law red: msg×callout 2739px² at 320×568).
                            The budget now tracks the callout there: top = max(46% + 3.5rem,
                            17.5rem) + sat, scoped to phone width AND max-height 652px (the
                            issue's window top; ≥653 clears on its own). The 17.5rem floor IS
                            today's line, so every height the callout already clears — and
                            every landscape box — keeps the old slot byte-for-byte; 3.5rem =
                            the callout's own 32px box (text-2xl) + a 24px breath that
                            absorbs the JS scale pop (~2.4px of visual growth). Same
                            containing block as the callout (both direct children of the HUD
                            layer), so 46% means the same pixels on both.
                            Desktop is untouched: sm:top-12 sits above the column by
                            construction (banner y≤76, column starts at 64 but left-rail). */}
                        <div data-q="msg" ref={hud.msg} className="absolute inset-x-2 top-[calc(17.5rem+var(--sat,0px))] max-sm:[@media(max-height:652px)]:top-[calc(max(46%_+_3.5rem,17.5rem)_+_var(--sat,0px))] text-center whitespace-normal text-sm font-bold italic tracking-wider text-[#ffe98a] drop-shadow-[0_2px_0_rgba(0,0,0,.85)] sm:left-1/2 sm:right-auto sm:top-12 sm:-translate-x-1/2 sm:whitespace-nowrap sm:text-lg" />
                    </>
                )}
                {/* #3941 slice 72 — tour chip: the preview flight names
                    each station as the crane arrives — the lease read
                    aloud, one stop at a time, centre-top, amber.
                    #3941 slice 75: hoisted out of the attract gate — the
                    SAME chip now also names recap-flight stops after your
                    run; visibility is the imperative opacity (dark unless
                    a crane is dwelling), so mount-alter changes nothing. */}
                <div ref={hud.tourChip} data-q="tour-chip" className="absolute left-1/2 top-[12%] rounded border border-[#ffd35e]/60 bg-black/55 px-3 py-1 text-[13px] font-black italic tracking-[0.22em] text-[#ffd35e] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]" style={{ opacity: 0, transform: 'translate(-50%,0)' }} />
                {/* #3941 slice 153 — THE SIMMER CHIP: the dare's premium cooking
                    live on the HUD (read = commit, mid-ride). Hoisted out of
                    the play gate like tourChip — the hunt rides in attract, and
                    a demo that can't display its own purse was the gap. Top-left
                    corner: free on every screen (the right column owns the
                    meters; the letters column starts at top-16). */}
                <div ref={hud.simmer} data-q="simmer-chip" className="pointer-events-none absolute left-3 top-[calc(4.75rem+var(--sat,0px))] min-[1200px]:top-2 rounded border border-[#ff8a3d]/50 bg-black/55 px-2 py-0.5 text-[11px] font-black italic tracking-[0.14em] text-[#ff8a3d] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]" style={{ opacity: 0 }} />
                {/* #3941 slice 153 — the hunt's first-lap title card: sells the
                    DARE loop to the walk-by player before the board bites its
                    coping (the corner chip's suffix names the target too — the
                    card is the loop's name, the suffix its price). Centred at
                    top-[26%]: below the tour chip (12%) and the lease card
                    (16%), above the callout (32%+). Attract-gated by the loop. */}
                <div ref={hud.huntCard} data-q="hunt-card" className="pointer-events-none absolute left-1/2 top-[26%] -translate-x-1/2 whitespace-nowrap rounded border border-[#ff8a3d]/50 bg-black/55 px-4 py-1.5 text-center drop-shadow-[0_3px_0_rgba(0,0,0,.9)]" style={{ opacity: 0 }}>
                    <div className="text-xl font-black italic tracking-[0.22em] text-[#ff8a3d] sm:text-3xl">THE HUNT</div>
                    {/* #10633 — the words slice: "LIP PAY 1.9" was the forge's
                        shorthand for the deckedge's ladder rung (sim.js:656 —
                        deckedge 1.907). The line now reads as the sentence it
                        is: the lip pays 1.9×. */}
                    <div className="mt-0.5 text-[9px] font-black tracking-[0.1em] text-white/85 sm:text-[11px]">THE DECKEDGE · ITS LIP PAYS 1.9×</div>
                </div>
                {/* #5697 slice 170 — THE CROWN CARD: the ceremony's face. The
                    tick that closes a rung's tour arms it (name + gold class),
                    the loop fades it in over 0.35 s and out over the last 0.7 s
                    on the WORLD clock — the hunt-card precedent, one notch
                    grander. Hoisted with the hunt card: the ceremony rides in
                    play, and mount-alter changes nothing. */}
                <div ref={hud.crown} data-q="crown-card" className="pointer-events-none absolute left-1/2 top-[30%] w-max max-w-[94vw] -translate-x-1/2 whitespace-normal rounded-2xl border-2 border-[#ffd700]/70 bg-black/60 px-6 py-2.5 text-center shadow-[0_0_38px_rgba(255,215,0,.35)] drop-shadow-[0_3px_0_rgba(0,0,0,.9)] sm:whitespace-nowrap" style={{ opacity: 0 }}>
                    <div data-q="crown-title" className="text-lg font-black italic tracking-[0.1em] text-[#ffd700] sm:text-3xl sm:tracking-[0.2em]" />
                    <div data-q="crown-sub" className="mt-1 text-[9px] font-black tracking-[0.12em] text-[#ffe98a] sm:text-[11px]" />
                </div>
                {screen === 'replay' && (
                    <div className="absolute inset-0 flex flex-col justify-between p-4">
                        <div className="flex items-center gap-2">
                            <span className="h-3.5 w-3.5 animate-pulse rounded-full bg-red-500 shadow-[0_0_12px_rgba(255,60,60,.9)]" />
                            <span className="text-2xl font-black italic tracking-[0.3em] text-white drop-shadow-[0_3px_0_rgba(0,0,0,.9)]">REPLAY</span>
                        </div>
                        <div ref={hud.near} className="absolute left-1/2 top-[30%] -translate-x-1/2 whitespace-nowrap text-[13px] font-black italic tracking-[0.12em] text-[#7dffb0] drop-shadow-[0_3px_0_rgba(0,0,0,.9)] sm:text-xl sm:tracking-[0.2em]" style={{ opacity: 0 }}>NEAR MISS — LETTERS COUNT</div>
                        <div ref={hud.share} className="absolute left-1/2 top-[38%] -translate-x-1/2 whitespace-nowrap text-base font-black italic tracking-[0.2em] text-[#7dffb0] drop-shadow-[0_3px_0_rgba(0,0,0,.9)] sm:text-xl" style={{ opacity: 0 }} />
                        <div ref={hud.speed} data-q="speed-chip" className="absolute right-4 top-4 rounded border border-white/40 bg-black/50 px-3 py-1 text-lg font-black italic tracking-[0.2em] text-[#ffd35e] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]" />
                        <span ref={hud.shareChip} onPointerDown={(e) => { e.stopPropagation(); if (hud.shareFn.current) hud.shareFn.current() }} className="pointer-events-auto absolute right-4 bottom-4 rounded border border-[#7dffb0]/50 bg-black/50 px-3 py-1 text-sm font-black italic tracking-[0.2em] text-[#7dffb0] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]">SHARE — S</span>
                        {/* #3379: phones show TAP only (SPACE/F/C are physical keys) and the
                            row reserves room for the SHARE chip bottom-right — no ink collision. */}
                        <div className="pr-36 text-center text-sm font-bold tracking-[0.4em] text-white/85 animate-pulse drop-shadow-[0_2px_0_rgba(0,0,0,.9)] sm:pr-0"><span className="sm:hidden">TAP — SKIP</span><span className="hidden sm:inline">SPACE / TAP — SKIP · F — SPEED · C — ORBIT · S — SHARE</span></div>
                    </div>
                )}
                {/* #3941 slice 75 — RECAP FLIGHT caption: the crane is re-flying
                    the stops this run banked, in ride order. Same tape grammar
                    as the replay banner, gold like the letters it visits. */}
                {screen === 'flight' && (
                    <div className="absolute inset-0 flex flex-col justify-between p-4">
                        <div className="flex items-center gap-2">
                            <span className="h-3.5 w-3.5 animate-pulse rounded-full bg-[#ffd35e] shadow-[0_0_12px_rgba(255,211,94,.9)]" />
                            <span className="text-2xl font-black italic tracking-[0.3em] text-[#ffd35e] drop-shadow-[0_3px_0_rgba(0,0,0,.9)]">THE LINE YOU RODE</span>
                        </div>
                        <div className="pr-36 text-center text-sm font-bold tracking-[0.4em] text-white/85 animate-pulse drop-shadow-[0_2px_0_rgba(0,0,0,.9)] sm:pr-0"><span className="sm:hidden">TAP — SKIP</span><span className="hidden sm:inline">ANY KEY / TAP — SKIP TO SCORE</span></div>
                    </div>
                )}
                {screen === 'attract' && (
                    <div className={`absolute inset-0 flex flex-col items-center justify-center [@media(max-width:480px)_and_(pointer:coarse)_and_(min-height:780px)]:pt-[72px] [@media(pointer:coarse)_and_(orientation:landscape)_and_(max-height:480px)]:pt-[72px]`}>
                        {/* #12227 — THE LANDSCAPE-PHONE TIER: on a landscape phone
                            the same top band arms (PAD_BAND_QUERY's landscape leg:
                            coarse + landscape + ≤480h — measured 844×390 touch:
                            footer 6..52, PADS pill 44..69) and the cold column is
                            437px (rich 463) — the plate sat at −23..413, title
                            sliced at t=−14, twice over buried. The fix is the
                            column losing its weight, not the band: grid 10-up
                            (20 cards = 2 rows, −40px), the decorative reads out
                            (tagline, best/shared lines, the ▲▼ select + park reads,
                            the blurb, the card hints, the grid hint, the coach
                            card's hunt+tally rows), py-1. Measured: cold 289,
                            rich 302 — both inside the 318px box under the band.
                            #12563 — the ELEMENT compressions key on the band's
                            geometry alone (landscape, pointer dropped): the #1099
                            audit tests VIEWPORTS, not pointers, and a
                            fine-pointer 844×390 window (a resized desktop window,
                            the sweep's own context) got none of the compressions
                            and clipped the same 437px column — RUN 01… @388..404.
                            #12880 — the compression band is ≤430h, not ≤480h:
                            430 is the top of real phone-landscape heights (the
                            Pro Max class), and the ≤500px tier guard (900×480:
                            grid stays 7-up, #12205) must NOT ride the phone
                            compression — a 900×480 desktop window has the room
                            the ≤500 tier was designed for. d10dd3f keyed ≤480h
                            and silently flipped that guard (full-smoke was
                            skipped the night it landed); 430h keeps #12563's
                            viewport law and #12205's tier law both true.
                            The pt-[72px] reserve ABOVE stays coarse + ≤480h: it
                            reserves the touch footer band (PAD_BAND_QUERY arms
                            there), which a mouse window does not have — the
                            reserve matches the band, the compressions match the
                            phone. */}
                        {/* #12206 — THE PAD-BAND RESERVE: on a portrait phone the
                            shell moves the footer to the TOP band (PAD_BAND_QUERY,
                            App.jsx) and the chrome chip stack rides it — measured
                            at 390×844 touch: footer 6..52, PAUSE 12..41, the PADS
                            pill 44..69. The attract column centers in the full
                            viewport, so a rich lobby (best line + shop + ledger +
                            waiting line + card hint ≈ 705px) centered to a plate
                            top of 62 — under the 64 bar, the plate corner sitting
                            on the PADS pill. The reserve reclaims the band as
                            LAW: 72px of top padding (band bottom 69 + 3) turns the
                            centering box into the space below the band, so the
                            plate top is ≥72 whenever the column fits under it.
                            The min-height gate (780) keeps the reserve honest —
                            it only arms where the compressed rich column (~705) +
                            the band actually fit (705+72=777 ≤ 780); shorter
                            portrait phones keep the centered column untouched
                            (their own tier is a separate fit problem). The chip
                            margins below tighten on phoneHud to buy the column
                            the room this reserve needs. */}
                        {/* #3401 rider chip — names the attract style, pulses +
                            flashes on commits while the searcher thinks. */}
                        {/* #3401 rider chip — names the attract style, pulses +
                            flashes on commits while the searcher thinks. Bottom-left:
                            the top-left corner belongs to the ARCADE/FEEDBACK chrome. */}
                        <div ref={hud.styleChip} data-q="attract-style" className="absolute left-3 bottom-3 rounded border border-white/25 px-2 py-0.5 text-[10px] font-black italic tracking-[0.2em] text-white/45 drop-shadow-[0_2px_0_rgba(0,0,0,.9)]" style={{ opacity: 0 }} />
                        {/* #7429 — THE TITLE PLATE: the attract's one message rides
                            its own frosted plate, so world chrome (the spinning
                            S-K-A-T-E cards, deck paint) reads as park BEHIND the
                            column instead of riding over the title, the tagline or
                            the RUN / FREE SKATE row at any camera angle. Same
                            grammar as the crown card (rounded, black/60 family);
                            the blur is what keeps a gold card from reading as ink
                            on the title. */}
                        {/* #12205 — THE SHORT-VIEWPORT TIER: the column is ~850px
                            of content (title, tagline, mode row, the 20-card grid,
                            coach card, message) and at 1280×720 — the harness cut
                            and a very common laptop — it overflowed a 720px
                            viewport: the title clipped at the top edge, the
                            drop-in message below the fold, clipped unreachable
                            (docOverflow 0). One exclusive band, 501–900px tall
                            (the ≤500px landscape tier above is untouched; above
                            900 the full column fits), compresses one step: grid
                            4-up with h-10 cells, tightened margins, py-3 plate.
                            Nothing is removed — every card, the coach card and
                            the message stay; the column simply fits. The arbitrary
                            media variant lands after sm: in the cascade, the same
                            order this plate's sm:py-6 + max-height:500px py-2
                            pair already ships on. */}
                        <div className="flex max-w-[94vw] flex-col items-center rounded-3xl border border-white/10 bg-black/50 px-2 py-5 backdrop-blur-[2px] sm:px-10 sm:py-6 [@media(min-height:501px)_and_(max-height:900px)]:py-3 [@media(max-height:500px)]:py-2 [@media(orientation:landscape)_and_(max-height:430px)]:py-1">
                        <div data-q="attract-title" className="text-6xl [@media(min-height:501px)_and_(max-height:900px)]:text-5xl [@media(max-height:500px)]:text-4xl font-black italic tracking-tight text-[#ffd35e] drop-shadow-[0_4px_0_rgba(0,0,0,.9)]">GRIND CITY</div>
                        <div className="mt-1 text-sm tracking-[0.5em] text-white/80 [@media(min-height:501px)_and_(max-height:900px)]:mt-0.5 [@media(max-height:500px)]:mt-0.5 [@media(max-height:500px)]:text-[11px] [@media(orientation:landscape)_and_(max-height:430px)]:hidden">{numWord(PARKS.length)} PARKS · {numWord(STAGES.length)} LINES</div>
                        {best && (
                            <div className={`mt-3 max-w-[88vw] text-center text-sm font-bold tracking-[0.25em] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] [@media(min-height:501px)_and_(max-height:900px)]:mt-1 [@media(max-height:500px)]:mt-1 [@media(orientation:landscape)_and_(max-height:430px)]:hidden ${best.won ? 'text-[#ffd35e]' : 'text-white/85'}`}>
                                {allTime ? 'ALL-TIME BEST LINE' : 'BEST LINE'} {best.score} PTS · {best.letters}/5{best.won ? ' ★ GOALS' : ''}
                            </div>
                        )}
                        {sharedPts != null && (
                            <div className="mt-2 text-sm font-black italic tracking-[0.25em] text-[#7dffb0] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] [@media(min-height:501px)_and_(max-height:900px)]:mt-1 [@media(max-height:500px)]:mt-0.5 [@media(max-height:500px)]:text-xs [@media(orientation:landscape)_and_(max-height:430px)]:hidden">SHARED LINE · {sharedPts} PTS</div>
                        )}
                        {/* #8321 — the mode buttons ARE the phone's drop-in: tap
                            RUN n / FREE SKATE and the seat's card rides in that
                            mode. Real <button>s — App's tapStart (#430) skips
                            button targets, so no synthetic Space ever follows
                            them; ←/→ still toggle the gold for the keyboard's
                            any-key / tap-off-the-chips drop-in. pointer-events-
                            auto is the chip law (the HUD root is pointer-events-
                            none — the shop chip and resume line opt in the same
                            way), and Enter/Space on a focused chip rides the
                            shop chip's own keyboard arm. */}
                        <div className="mt-6 sm:mt-8 flex gap-3 text-sm font-bold tracking-widest [@media(min-height:501px)_and_(max-height:900px)]:mt-4 [@media(max-height:500px)]:mt-2">
                            <button type="button" data-q="mode-run" onPointerDown={(e) => { e.stopPropagation(); if (hud.dropInFn.current) hud.dropInFn.current('run') }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (hud.dropInFn.current) hud.dropInFn.current('run') } }} className={`pointer-events-auto rounded border px-3 py-1 ${mode === 'run' ? 'border-[#ffd35e] text-[#ffd35e]' : 'border-white/30 text-white/40'}`}>◀ RUN {stageSel + 1}</button>
                            <button type="button" data-q="mode-free" onPointerDown={(e) => { e.stopPropagation(); if (hud.dropInFn.current) hud.dropInFn.current('free') }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (hud.dropInFn.current) hud.dropInFn.current('free') } }} className={`pointer-events-auto rounded border px-3 py-1 ${mode === 'free' ? 'border-[#ffd35e] text-[#ffd35e]' : 'border-white/30 text-white/40'}`}>FREE SKATE ▶</button>
                        </div>
                        {/* #8321 — THE STAGE SELECT: every card, one tier, no
                            gate. The detail line keeps slice 7's grammar (the
                            crown face, the ★ of a complete ladder, the ▲▼ of
                            the arrows); the branch read names the park the
                            seat rides (#7814's law, minus the hub it used to
                            open); the card's own blurb replaces the false
                            "CROWN … TO UNLOCK" line. The grid itself rides the
                            dwell-fade cluster below (#4555's law: it fades
                            with the crane's shot and returns when the board
                            is yours). #4080 item 1 still holds: while the
                            coach card is up the detail lines collapse on
                            narrow screens — but the GRID stays, because the
                            grid is the answer to "I don't know if I can jump
                            to other levels". */}
                        <div data-q="stage-select" className={`mt-3 text-center text-[11px] font-black italic tracking-[0.18em] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] [@media(min-height:501px)_and_(max-height:900px)]:mt-1 [@media(max-height:500px)]:mt-1 [@media(orientation:landscape)_and_(max-height:430px)]:hidden ${stageUnlocked > 0 ? 'text-[#ffd35e]' : 'text-white/70'} ${coachCard ? ' max-sm:hidden' : ''}`}>
                            {/* #3941 slice 169 — a complete ladder wears the ★. */}
                            ▲▼ {ladderDone ? '★ ' : ''}
                            {/* #5697 slice 170 — THE FINAL CARD's lobby face: the
                                top rung's selection wears the crown in pure
                                gold with a glow, so picking it reads as picking
                                THE moment — not rung six of six. */}
                            {STAGES[stageSel].capstone || stageSel === STAGES.length - 1
                                ? <span data-q="stage-final" className="text-[#ffd700] drop-shadow-[0_0_10px_rgba(255,215,0,.6)]">👑 STAGE {stageSel + 1}/{STAGES.length} · {STAGES[stageSel].name}</span>
                                : `STAGE ${stageSel + 1}/${STAGES.length} · ${STAGES[stageSel].name}`}
                        </div>
                        {/* #7814 slice 2 — the BRANCH READ: the lobby names the
                            park the selected card rides and where its branch
                            hangs off the ladder. The descent is a ladder, not a
                            line — the read makes that visible before the drop-in
                            (PLAZA's six cards vs the EAST branch's first card). */}
                        {(() => {
                            const br = LADDER.find((b) => b.cards.includes(stageSel))
                            if (!br) return null
                            const park = PARKS.find((p) => p.id === br.park)
                            const cards = br.cards.length
                            return (
                                <div data-q="stage-park" className={`mt-1 max-w-[88vw] text-center text-[9px] tracking-[0.14em] text-white/35 [@media(max-height:500px)]:mt-0.5 [@media(orientation:landscape)_and_(max-height:430px)]:hidden ${coachCard ? 'max-sm:hidden' : ''}`}>
                                    {`${park ? park.name : br.park} · BRANCH ${br.branch + 1} OF ${LADDER.length} · ${cards} ${cards === 1 ? 'CARD' : 'CARDS'}`}
                                </div>
                            )
                        })()}
                        {/* #8321 — the card's own ask, in the card's voice: the
                            false "CROWN THE X TOUR TO UNLOCK Y" line is gone
                            with the gate it served. */}
                        {!coachCard && (
                            <div data-q="stage-blurb" className="mt-1 max-w-[88vw] text-center text-[10px] tracking-[0.14em] text-white/45 [@media(orientation:landscape)_and_(max-height:430px)]:hidden">
                                {STAGES[stageSel].blurb}
                            </div>
                        )}
                        {/* #5697 slice 170 — the card's sub-hint: selecting the
                            top rung names what the card asks, before the drop-in.
                            The complete ladder's line (#3941 slice 169) speaks
                            once the crown is actually paid. */}
                        {!coachCard && stageSel === STAGES.length - 1 && !ladderDone && (
                            // #7814 slice 2 — the hint speaks off the card the
                            // descent actually rests on: the name, then the
                            // tour's own shorts. No hardcoded card any more —
                            // the EAST branch's first card reads as itself.
                            <div data-q="card-hint" className="mt-1 max-w-[88vw] text-center text-[10px] font-black tracking-[0.14em] text-[#ffd700]/85 [@media(orientation:landscape)_and_(max-height:430px)]:hidden">{`${STAGES[stageSel].name} · ${STAGES[stageSel].objs.map(o => o.short).join(' · ')}`}</div>
                        )}
                        {/* #3941 slice 169 — the top rung's sub-hint was empty;
                            a complete ladder speaks there instead. */}
                        {!coachCard && stageSel === STAGES.length - 1 && ladderDone && (
                            <div data-q="ladder-hint" className="mt-1 max-w-[88vw] text-center text-[10px] font-black tracking-[0.14em] text-[#ffd35e] [@media(orientation:landscape)_and_(max-height:430px)]:hidden">EVERY RUNG CROWNED — THE PARK IS YOURS</div>
                        )}
                        {/* #3941 slice 16 — the till: gems outlive the run and the
                            shop opens from here (and from the over card). It shows
                            only when there's a reason to look — gems in the wallet
                            or the gold badge — so first-timers keep the clean
                            column QA asked for (#4080 item 1). Keyboard: Tab + Enter. */}
                        {shopV && (shopV.wallet > 0 || shopV.buyback || shopV.owned.length > 0) && (
                            <span data-q="shop-chip" role="button" tabIndex={0} onPointerDown={(e) => { e.stopPropagation(); if (hud.shopFn.current) hud.shopFn.current.open() }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (hud.shopFn.current) hud.shopFn.current.open() } }} className={`pointer-events-auto ${phoneHud ? 'mt-1' : 'mt-3'} rounded border px-3 py-1 text-[11px] font-black italic tracking-[0.18em] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] [@media(max-height:500px)]:mt-1 ${shopV.buyback ? 'border-[#ffd700] bg-black/50 text-[#ffd700]' : 'border-[#7dffb0]/50 bg-black/50 text-[#7dffb0]'}`}>◆ {shopV.wallet} SHOP{shopV.buyback ? ' · THE GAME OWNED' : ''}</span>
                        )}
                        {/* #9542 — the ledger: the career the sim counts and the
                            run throws away. It reads from the attract (and the
                            over card), like the till does. Keyboard: Tab + Enter. */}
                        {ledgerV && (
                            <span data-q="stats-chip" role="button" tabIndex={0} onPointerDown={(e) => { e.stopPropagation(); if (hud.statsFn.current) hud.statsFn.current.open() }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (hud.statsFn.current) hud.statsFn.current.open() } }} className={`pointer-events-auto ${phoneHud ? 'mt-1' : 'mt-3'} rounded border border-[#7dffb0]/50 bg-black/50 px-3 py-1 text-[11px] font-black italic tracking-[0.18em] text-[#7dffb0] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] [@media(max-height:500px)]:mt-1`}>THE LEDGER</span>
                        )}
                        {/* #3470 waiting line — a run left mid-page waits right here;
                            R or tap continues it at the exact tick. */}
                        {pendingV && (
                            <span data-q="resume-line" onPointerDown={(e) => { e.stopPropagation(); if (hud.resumeFn.current) hud.resumeFn.current() }} className="pointer-events-auto mt-3 rounded border border-[#7dffb0]/60 bg-black/50 px-3 py-1 text-sm font-black italic tracking-[0.12em] text-[#7dffb0] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] animate-pulse sm:tracking-[0.2em] [@media(min-height:501px)_and_(max-height:900px)]:mt-1 [@media(max-height:500px)]:mt-1">YOUR RUN WAITS · {pendingV.sim.score} PTS — R / TAP</span>
                        )}
                        {/* #3941 slice 11 (#3964 finding 4): a visitor who has
                            never dropped in gets the line explained in one card —
                            slice 13 made it live: the demo chip names each beat
                            at the moment the bot rides it, and this tally keeps
                            score of what you've watched. */}
                        {/* #8321 — THE GRID: every card, one tap each, no
                            gate — the answer to "I don't know if I can jump to
                            other levels". #10839 moved it OUT of the dwell-fade
                            cluster: #4555's law steps attract text out of the
                            crane's letter preview, but faded to opacity 0 the
                            picker was invisible exactly when the menu is up —
                            and on a phone the ▲▼ detail line is a keyboard
                            hint (taps measured dead, 2026-12-24), portrait
                            folds it under the coach card, so touch had no
                            visible way to see or pick a card. The fade still
                            steps the coach card and the rest of the cluster
                            through the flight; the picker rides the lobby.
                            The capstones are read off LADDER (the branch
                            crowns — never hardcoded indices) and wear a gold
                            edge + 👑; the seat fills gold. #9768 — every card
                            wears its park's FACE (faces.js) plus the card's
                            own short name up front: the THPS-picker law — the
                            player chooses by look, not by number. */}
                        <div data-q="stage-grid-hint" className="mt-3 max-w-[92vw] text-center text-[10px] font-black tracking-[0.16em] text-white/70 drop-shadow-[0_2px_0_rgba(0,0,0,.9)] [@media(min-height:501px)_and_(max-height:900px)]:mt-1 [@media(max-height:500px)]:mt-1 [@media(orientation:landscape)_and_(max-height:430px)]:hidden">{numWord(STAGES.length)} CARDS · {numWord(PARKS.length)} PARKS — TAP A CARD TO PICK IT</div>
                        {/* #9768 — the grid is width-capped so a face keeps its
                            native 10:3 read at every viewport: the phone's
                            3-up picker and the landscape 7-up row set the
                            cell size, and a wide desktop window centers the
                            same row instead of stretching the vignettes.
                            #12205 — the short-desktop band (501–900px tall)
                            sets a 4-up row at the same 400px cap: 97px cells,
                            the closest the cap comes to the face's native
                            10:3, five rows instead of seven. */}
                        <div data-q="stage-grid" className="mx-auto mt-2 grid w-full max-w-[400px] grid-cols-3 gap-1.5 [@media(min-height:501px)_and_(max-height:900px)]:mt-1 [@media(min-height:501px)_and_(max-height:900px)]:grid-cols-4 [@media(min-height:501px)_and_(max-height:900px)]:gap-1 [@media(max-height:500px)]:mt-1 [@media(max-height:500px)]:max-w-[720px] [@media(max-height:500px)]:grid-cols-7 [@media(max-height:500px)]:gap-1 [@media(orientation:landscape)_and_(max-height:430px)]:grid-cols-10">
                            {STAGES.map((_, i) => {
                                const cap = LADDER.some((b) => b.capstone === i)
                                const sel = stageSel === i
                                return (
                                    <button key={i} type="button" data-q="stage-row"
                                        onPointerDown={(e) => { e.stopPropagation(); if (hud.pickStageFn.current) hud.pickStageFn.current(i) }}
                                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (hud.pickStageFn.current) hud.pickStageFn.current(i) } }}
                                        className={`pointer-events-auto flex h-12 w-full flex-col overflow-hidden rounded border pb-0.5 text-[9px] font-black tracking-[0.06em] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] [@media(min-height:501px)_and_(max-height:900px)]:h-10 [@media(min-height:501px)_and_(max-height:900px)]:text-[8px] [@media(max-height:500px)]:h-10 [@media(max-height:500px)]:text-[8px] ${sel ? 'border-[#ffd35e] bg-[#ffd35e]/20 text-[#ffd35e]' : cap ? 'border-[#ffd700]/60 text-[#ffd700]/90' : 'border-white/25 text-white/60'}`}>
                                        <StageFace i={i} />
                                        <span data-q="stage-name" className="truncate px-0.5 text-center leading-[1.15]">{cap ? `👑 ${STAGES[i].short}` : STAGES[i].short}</span>
                                    </button>
                                )
                            })}
                        </div>
                        <div ref={hud.tourHide} data-q="attract-tourhide" className="flex flex-col items-center transition-opacity duration-700">
                        {coachCard && (
                            <div data-q="coach-card" className="mt-3 rounded border border-[#7dffb0]/40 bg-black/50 px-4 py-2 text-center [@media(min-height:501px)_and_(max-height:900px)]:mt-1 [@media(min-height:501px)_and_(max-height:900px)]:py-1 [@media(max-height:500px)]:mt-1 [@media(max-height:500px)]:py-1">
                                <div className="text-[11px] font-black italic tracking-[0.18em] text-[#7dffb0]">FIRST LINE?</div>
                                <div data-q="coach-lead" className="mt-1 max-w-[88vw] text-[10px] tracking-[0.12em] text-white/85 [@media(max-height:500px)]:mt-0.5">{demoV.done ? 'SEEN IT ALL — NOW DROP IN' : 'WATCH THE LOCAL — LAND CLEAN TO BANK'}</div>
                                {/* #3941 slice 159 (#5556 gap #6) — the walk-by
                                    nudge: the FIRST LINE? card also names the
                                    hunt's prize, so a visitor learns the deck
                                    edge exists before the board ever bites. */}
                                <div data-q="coach-hunt" className="mt-1 text-[10px] font-black tracking-[0.12em] text-[#ff8a3d] [@media(max-height:500px)]:mt-0.5 [@media(orientation:landscape)_and_(max-height:430px)]:hidden">THE DECKEDGE · ITS LIP PAYS 1.9× — HUNT IT</div>
                                <div data-q="coach-tally" className="mt-1 text-[10px] font-black tracking-[0.14em] [@media(max-height:500px)]:mt-0.5 [@media(orientation:landscape)_and_(max-height:430px)]:hidden">
                                    {DEMO_BEATS.map((id, i) => (
                                        <span key={id}>
                                            {i > 0 && <span className="text-white/25"> · </span>}
                                            <span className={`inline-block ${demoV.seen[id] ? 'text-[#7dffb0] animate-[gc-pop_0.35s_ease-out]' : 'text-white/35'}`}>{DEMO_LABELS[id]}{demoV.seen[id] ? ' ✓' : ''}</span>
                                        </span>
                                    ))}
                                </div>
                                {demoV.sealed > 0 && (
                                    <div data-q="coach-seal" className="mt-1 text-[10px] font-black tracking-[0.14em] text-[#ffd166]">ONE LINE · ALL SEVEN ✓</div>
                                )}
                            </div>
                        )}
                        <div className="mt-5 sm:mt-10 [@media(min-height:501px)_and_(max-height:900px)]:mt-2 [@media(max-height:500px)]:mt-2 [@media(orientation:landscape)_and_(max-height:430px)]:mt-1"><AttractMessage messages={[...MESSAGES, ...(ladderDone ? [LADDER_DONE_MSG] : []), PRESS]} /></div>
                        </div>
                        </div>
                    </div>
                )}
                {screen === 'over' && result && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70">
                        <div className="text-5xl font-black italic text-[#ffd35e] drop-shadow-[0_3px_0_rgba(0,0,0,.9)]">{result.won ? 'YOU RULE!' : 'RUN OVER'}</div>
                        <div className="mt-3 text-3xl font-bold text-white">{result.score} PTS</div>
                        {/* #3941 slice 9 (#4018, #3964 finding 5) — the three goals
                            share one line at 1280×720; nine stacked rows pushed the
                            prompt toward the pad zone. */}
                        <div className="mt-2 text-sm tracking-widest text-white/85">
                            {`${result.goals.score ? '✔' : '✗'} SCORE ${SCORE_GOAL}   ${result.goals.letters ? '✔' : '✗'} S-K-A-T-E   ${result.goals.gap ? '✔' : '✗'} GAP OF THE DAY`}
                        </div>
                        <div className="mt-1 space-y-1 text-sm tracking-widest text-white/85">
                            <div className={result.gemsAll ? 'font-bold text-[#7dffb0]' : ''}>{result.gemsAll ? '✔ GEM RUN — ALL GEMS' : `◇ GEMS ${result.gems}/${result.gemTotal}`}</div>
                            {result.saveCnt > 0 && <div data-q="save-count" className="font-bold text-[#ffd35e]">⛑ SLAMS SAVED ×{result.saveCnt}</div>}
                            {result.spotDone && <div data-q="spot-line" className="font-bold text-[#ffd3e4]">⛵ SPOT LINE +{result.spotPts} · GRIND → LAND → MANUAL</div>}
                            {/* #3941 slice 16 — the banked truth: what this run added
                                to the wallet, and what the wallet now holds. */}
                            {result.gemBank > 0 && <div data-q="gem-bank" className="font-black text-[#7dffb0]">+{result.gemBank} ◆ BANKED — {shopV ? shopV.wallet : 0} IN THE SHOP</div>}
                            {/* #3941 slice 190 — THE WALLET TELLS: what the 999 cap
                                ate. Shown whenever the cap took something — a full
                                till (gemBank 0) gets the line the bank line could
                                never carry. Loss > 0 ⟺ the till ended AT the cap,
                                so "SHOP FULL" is the truth, not a metaphor. */}
                            {result.gemLost > 0 && <div data-q="gem-lost" className="font-black text-[#ff4d4d]">SHOP FULL — {result.gemLost} ◆ LOST</div>}
                            {/* #3941 slice 187 — THE FLOW PAYS: the peak flow tier's
                                gem gift, the gauge turned gift. The tier wears the
                                chip's own colour (REDLINE red, HOT orange, WARM gold). */}
                            {result.flowGift > 0 && <div data-q="flow-gift" className="font-black" style={{ color: result.flowKeptTier === 3 ? '#ff4d4d' : result.flowKeptTier === 2 ? '#ff8a3d' : '#ffd35e' }}>YOUR FLOW HELD {FLOW_TIERS[result.flowKeptTier] || ''} — +{result.flowGift} ◆ BANKED</div>}
                            <div className={result.secret ? 'font-bold text-[#7dffb0]' : 'text-white/50'}>{result.secret ? '★ SECRET SPOT FOUND' : '★ SECRET SPOT · HIDDEN IN THE PARK'}</div>
                            {(() => {
                                const objs = STAGES[result.stage ?? 0]?.objs ?? CHALLENGES
                                const done = result.chal >= objs.length
                                return (
                                    <div className={done ? 'font-bold text-[#7dffb0]' : ''}>{done ? `✔ CHALLENGE COMPLETE — FULL TOUR +${CHALLENGE_BONUS}` : `CHALLENGE ${result.chal}/${objs.length} · ${objs[Math.min(result.chal, objs.length - 1)].name}`}</div>
                                )
                            })()}
                            {/* #3941 slice 7 — the crown line: the rung, and the
                                door its tour just opened. */}
                            {(() => {
                                const sg = STAGES[result.stage ?? 0] ?? STAGES[0]
                                const next = STAGES[(result.stage ?? 0) + 1]
                                // #3941 slice 169 — the top rung's clear is the
                                // finale, not a door: "THE PARK IS YOURS ·
                                // EVERY RUNG CROWNED" where the others named
                                // the rung they unlocked.
                                return result.stageClear
                                    ? <div data-q={next ? 'stage-clear' : 'ladder-done'} className="font-black text-[#ffd35e]">{`STAGE ${(result.stage ?? 0) + 1} CLEAR — ${next ? `${next.name} NEXT` : 'THE PARK IS YOURS · EVERY RUNG CROWNED'}`}</div>
                                    : <div className="text-white/50">{`STAGE ${(result.stage ?? 0) + 1}/${STAGES.length} · ${sg.short}`}</div>
                            })()}
                        </div>
                        {/* #3941 slice 9 (#4018, #3964 finding 3) — the tape:
                            the run's banked lines, biggest air and best combo.
                            The strings are recapText's (grindcheck laws). */}
                        {(() => {
                            const rc = recapText(result.recap)
                            if (!rc) return null
                            // Scout r28 (#13197) — the tape WRAPS ON A PHONE:
                            // the recap lines are whitespace-nowrap for the
                            // desktop shelf, but at 390x844 the widest line
                            // ("YOUR RUN — 2 TRICKS · 2 LINES · 462 PTS
                            // BANKED") measured wider than the viewport and
                            // the shell's overflow-hidden clipped both ends of
                            // the one box that tells the player what the run
                            // banked. The box caps at 94vw and the lines wrap
                            // below sm; desktop keeps the byte-identical
                            // one-line shelf.
                            return (
                                <div className="mt-3 max-w-[94vw] rounded border border-[#ffd35e]/30 bg-black/45 px-4 py-2">
                                    {rc.map((t) => (
                                        <div key={t} className={`whitespace-normal text-xs font-bold tracking-[0.14em] sm:whitespace-nowrap ${t.startsWith('YOUR RUN') ? 'text-[#ffd35e]' : 'text-white/80'}`}>{t}</div>
                                    ))}
                                </div>
                            )
                        })()}
                        {result.best > 0 && <div className="mt-3 text-xs tracking-widest text-white/60">BEST LINE {result.best}</div>}
                        {/* #3941 slice 100 — AMNESIA OUT LOUD: one line, one
                            page, only when bytes that once lived under a habit
                            key arrived too broken to answer. Fresh players and
                            chosen forgetting never see it.
                            #3941 slice 101 — NAMED AMNESIA: the line names the
                            loss itself — habits, stares, or both. Survivors are
                            never mourned (AMNESIA_COPY is the whole vocabulary). */}
                        {result.amnesia && <div data-q="amnesia-flash" className="mt-2 text-xs font-black tracking-[0.18em] text-[#ff9de2] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]">{AMNESIA_COPY[result.amnesia]}</div>}
                        {/* #3941 slice 102 — WRECKAGE READER: under the apology,
                            the names the dead bytes still show. Whispered (smaller,
                            amber), never alone (rides the apology), never a ghost
                            (only literally-readable keys). */}
                        {result.wreckage && <div data-q="wreckage-flash" className="mt-1 text-[10px] font-black tracking-[0.18em] text-[#ffd47d] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]">{result.wreckage}</div>}
                        {result.allTime && <div className="mt-2 text-lg font-black italic tracking-[0.25em] text-[#7dffb0] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] animate-pulse">NEW ALL-TIME LINE</div>}
                        {/* #3941 slice 6 — race card: the rival's facts as of the
                            tick your run ended + the verdict law's one verdict. */}
                        {result.rival && (
                            <>
                                <div className={`mt-2 text-lg font-black italic tracking-[0.2em] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] ${result.verdict === 'THE RIVAL LEADS' ? 'text-white/70' : result.verdict === 'DEAD HEAT \u2014 YOU TIED' ? 'text-white/90' : 'text-[#ff9de2]'}`}>{result.verdict}</div>
                                <div className="mt-1 text-xs tracking-widest text-white/60">
                                    RIVAL {result.rival.score} · {result.rival.letters}/5 · {result.rival.src}
                                    {result.rival.allTick != null && <> · S-K-A-T-E RIVAL {(result.rival.allTick / 60).toFixed(1)}s</>}
                                    {result.playerAllTick != null && <> / YOU {(result.playerAllTick / 60).toFixed(1)}s</>}
                                </div>
                            </>
                        )}
                        <div ref={hud.share} className="mt-2 h-5 text-sm font-black italic tracking-[0.2em] text-[#7dffb0] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]" style={{ opacity: 0 }} />
                        {/* #3941 slice 16 — the shop is loudest right after a run:
                            the gems you just banked are warm. */}
                        {shopV && (shopV.wallet > 0 || shopV.buyback || shopV.owned.length > 0) && (
                            <span data-q="shop-chip" role="button" tabIndex={0} onPointerDown={(e) => { e.stopPropagation(); if (hud.shopFn.current) hud.shopFn.current.open() }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (hud.shopFn.current) hud.shopFn.current.open() } }} className={`pointer-events-auto mt-3 rounded border px-3 py-1 text-[11px] font-black italic tracking-[0.18em] drop-shadow-[0_2px_0_rgba(0,0,0,.9)] ${shopV.buyback ? 'border-[#ffd700] bg-black/50 text-[#ffd700]' : 'border-[#7dffb0]/50 bg-black/50 text-[#7dffb0]'}`}>◆ {shopV.wallet} SHOP — NEW GEAR</span>
                        )}
                        {/* #9542 — the ledger is loudest right after a run: the
                            career the run just fed is warm in the book. */}
                        {ledgerV && (
                            <span data-q="stats-chip" role="button" tabIndex={0} onPointerDown={(e) => { e.stopPropagation(); if (hud.statsFn.current) hud.statsFn.current.open() }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (hud.statsFn.current) hud.statsFn.current.open() } }} className="pointer-events-auto mt-3 rounded border border-[#7dffb0]/50 bg-black/50 px-3 py-1 text-[11px] font-black italic tracking-[0.18em] text-[#7dffb0] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]">THE LEDGER</span>
                        )}
                        <div className="mt-6 animate-pulse text-sm font-bold tracking-[0.4em] text-[#ffd35e]">SPACE — BACK TO THE PLAZA · S — SHARE</div>
                    </div>
                )}
            </div>
            {/* #3941 slice 16 — SKATE SHOP: gems banked from every run, six
                decks on the shelf, and the classic promise — own them all and
                you've bought back the game. Full-screen: taps never fall
                through to the plaza while the till is open. */}
            {shopOpen && shopV && (
                <div data-q="shop-screen" className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#0a0a12] font-mono select-none" onPointerDown={() => { if (hud.shopFn.current) hud.shopFn.current.close() }}>
                    <div className="shrink-0 text-3xl font-black italic tracking-[0.25em] text-[#ffd35e] drop-shadow-[0_3px_0_rgba(0,0,0,.9)]">SKATE SHOP</div>
                    <div data-q="shop-wallet" className={`mt-1 shrink-0 text-sm font-black italic tracking-[0.2em] ${shopV.buyback ? 'text-[#ffd700]' : 'text-[#7dffb0]'}`}>◆ {shopV.wallet} GEMS</div>
                    {/* #3941 slice 18 — THE KEEPER: a face behind the counter
                        (THPS1's pro-shop clerk, plaza idiom — backwards cap,
                        shades, counter bar). The bubble re-inks with every
                        event; the mood sets the mouth and the synth voice. */}
                    {keeperLine && (
                        <div key={keeperTalk.uid} data-q="keeper" data-mood={keeperLine.mood} className="mt-2 flex shrink-0 w-[min(92vw,430px)] md:w-[min(92vw,640px)] items-end gap-2 px-1">
                            {/* #4115 item 1 — the keeper has a BODY: shoulders
                                fill the frame, sleeves reach over the bar and the
                                hands rest on its lip (THPS1's clerk leans on his
                                counter). The whole figure sways; the head
                                counter-bobs so the pair breathes. */}
                            <svg viewBox="0 0 40 58" className="h-16 w-11 shrink-0 animate-[gc-sway_3.2s_ease-in-out_infinite] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]" aria-hidden="true">
                                <g className="animate-[gc-bob_3.2s_ease-in-out_infinite_reverse]">
                                    <rect x="8" y="10" width="24" height="20" rx="6" fill="#eab98c" />
                                    <path d="M8 16 Q8 4 20 4 Q32 4 32 16 L32 17 L8 17 Z" fill="#f7a51b" />
                                    <rect x="17" y="6" width="6" height="4" rx="1" fill="#b8741a" />
                                    <rect x="16.5" y="13" width="7" height="3" rx="1" fill="#b8741a" />
                                    <rect x="10" y="19" width="20" height="6" rx="3" fill="#14161d" />
                                    <rect x="12" y="20" width="5" height="2" rx="1" fill="#ffffff" opacity="0.85" />
                                    {/* the mood mouth, flapping per blip while the line types */}
                                    <g style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: keeperTalk.blips ? `gc-flap ${BLIP_MS}ms ease-in-out ${keeperTalk.blips}` : 'none' }}>
                                        {keeperLine.mood === 'wow' && <ellipse cx="20" cy="28" rx="3" ry="4" fill="#5c2e1a" />}
                                        {keeperLine.mood === 'happy' && <path d="M14 26 Q20 32 26 26 L26 27 Q20 33 14 27 Z" fill="#5c2e1a" />}
                                        {keeperLine.mood === 'hello' && <path d="M15 27 Q20 31 25 27" stroke="#5c2e1a" strokeWidth="2.5" fill="none" strokeLinecap="round" />}
                                        {keeperLine.mood === 'no' && <rect x="15" y="26.75" width="10" height="2.5" rx="1.25" fill="#5c2e1a" />}
                                        {keeperLine.mood === 'idle' && <path d="M16 27 Q20 29.5 24 27" stroke="#5c2e1a" strokeWidth="2.5" fill="none" strokeLinecap="round" />}
                                    </g>
                                </g>
                                {/* torso + sleeves sit behind the counter… */}
                                <rect x="9" y="28" width="22" height="22" rx="6" fill="#2b3152" />
                                <rect x="9" y="36" width="22" height="2" fill="#ffd35e" opacity="0.35" />
                                <rect x="2.5" y="30" width="8" height="12" rx="4" fill="#232840" />
                                <rect x="29.5" y="30" width="8" height="12" rx="4" fill="#232840" />
                                {/* …and the hands land on the bar's lip */}
                                <rect x="2" y="44" width="36" height="8" rx="2" fill="#6b4f2a" />
                                <rect x="2" y="44" width="36" height="2" rx="1" fill="#ffd35e" opacity="0.5" />
                                <rect x="5" y="41.5" width="9" height="4.5" rx="2.2" fill="#eab98c" />
                                <rect x="26" y="41.5" width="9" height="4.5" rx="2.2" fill="#eab98c" />
                            </svg>
                            <div className="relative rounded-lg border border-[#ffd35e]/50 bg-black/60 px-3 py-1.5">
                                <span className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45 border-b border-l border-[#ffd35e]/50 bg-black/60" aria-hidden="true" />
                                {/* #4115 item 2 — typed reveal: full text in the DOM, one glyph per step.
                                    inline-block is load-bearing: clip-path on a multi-line *inline* paints
                                    only the first fragment in Chrome — the box must be one fragment. */}
                                <span data-q="keeper-line" className="inline-block max-w-full text-[10px] font-bold italic tracking-[0.08em] text-[#ffd35e]" style={{ animation: keeperTalk.dur ? `gc-type ${keeperTalk.dur}ms steps(${keeperLine.text.length}, end) both` : 'none' }}>{keeperLine.text}</span>
                            </div>
                        </div>
                    )}
                    {/* #7970 — the rider shelf: a stance over the gear rig, never a
                        new body (docs/MODELS.md holds the line). Every persona pays
                        for its specialty in another channel — no free units, no
                        dominance — and the stance MULTIPLIES what you earned, so
                        barefoot stays barefoot under every rider. */}
                    {/* #10709 — the rider shelf is a band of the plate, not the plate:
                        on a phone its wrapped trade lines stack it past 600px, so it
                        carries its own cap and scrolls inside (every rider still one
                        scroll away — nothing is hidden by an ellipsis). The gear wall
                        below takes whatever height is left. */}
                    <div data-q="rider-shelf" className="mt-3 shrink-0 max-h-[32vh] overflow-y-auto w-[min(92vw,430px)] md:w-[min(92vw,640px)]">
                        <div className="px-1 pb-1 text-[9px] font-black tracking-[0.3em] text-white/40">RIDER — ONE STANCE, ONE TRADE</div>
                        <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2 md:gap-x-3">
                            {RIDERS.map((r) => {
                                const on = riderV === r.id
                                // #12293 — the row wears the rider's face: a small
                                // code-drawn glyph in the persona's own four hues
                                // (skin / shirt / sleeve / pants), the same kit the
                                // park rig wears (#12293's paint watch reads
                                // RIDER_LOOK — read = commit, the row cannot lie).
                                const look = riderLook(r.id)
                                const hex = (n) => `#${n.toString(16).padStart(6, '0')}`
                                // #11921 — the trade reads against YOUR rig at the moment of
                                // choice: barefoot GEAR FIRST (the stance pays nothing yet —
                                // #3941 slice 20's floor, read never granted), geared the
                                // player's own rungs before → after the stance, through the
                                // sim's own door (read = commit). The plate renders only under
                                // `shopOpen && shopV`, so the rig is always the live card.
                                const trade = stanceRead(rigOf(shopV), r.id)
                                // #8097 — the signature verb reads = commit: the shelf
                                // names the rider's own ladder ceiling, the same number
                                // the sim clamps by (sig.manualMax → ladderCap). #8220
                                // (Jon's #8248-C answer): THE LINKER's verb is the carry
                                // — the shelf names it in the player's language (the
                                // factor itself is the sim's law: sig.manualKeep →
                                // manualKeepOf, the manual's refused losses).
                                // #10633 — the words slice: the sig verbs speak plain.
                                // The shelf row is read mid-till by a stranger — "LADDER
                                // TO 1080°" or "MANUALS CARRY" named the forge's own
                                // shorthand, not what the rider DOES. Each line now says
                                // the mechanic in the player's language (the sim's law
                                // underneath is untouched — the words only): the ladder
                                // is the manual's climb, carry is kept speed, holds is
                                // the chain surviving the slam.
                                const sig = r.sig?.manualMax ? ` · MANUALS CLIMB TO ${r.sig.manualMax}°`
                                    : r.sig?.manualKeep ? ' · MANUALS KEEP MORE SPEED'
                                    : r.sig?.biteKeep ? ' · STEEL KEEPS LESS SPEED'
                                    // #9234 — THE KEEPER's verb reads = commit: the shelf
                                    // names the chain's refused death (sig.chainKeep →
                                    // chainKeepOf, the ground bail's kept share).
                                    : r.sig?.chainKeep ? ' · A SLAM KEEPS THE CHAIN'
                                    // #9932 — THE PLANTER's verb reads = commit: the shelf
                                    // names the plant's refused bill (sig.plantKeep →
                                    // plantKeepOf, the plant family's kept share).
                                    : r.sig?.plantKeep ? ' · PLANTS KEEP MORE SPEED' : ''
                                return (
                                    <div key={r.id} data-rider={r.id} className={`gc-press flex items-center justify-between gap-3 rounded border px-3 py-1.5 ${on ? 'border-[#ffd35e]/70 bg-[#ffd35e]/10' : 'border-white/15 bg-black/40'}`}>
                                        <div className="flex min-w-0 items-center gap-2">
                                            <svg width="16" height="20" viewBox="0 0 16 20" aria-hidden="true" className="shrink-0" data-q="rider-chip">
                                                <circle cx="8" cy="3.6" r="3.2" fill={hex(look.skin)} />
                                                <rect x="2.2" y="7.6" width="2.4" height="5.6" rx="1.2" fill={hex(look.sleeve)} />
                                                <rect x="11.4" y="7.6" width="2.4" height="5.6" rx="1.2" fill={hex(look.sleeve)} />
                                                <rect x="4.8" y="7.2" width="6.4" height="6.4" rx="1.8" fill={hex(look.shirt)} />
                                                <rect x="5.2" y="13.4" width="2.6" height="5.6" rx="1.2" fill={hex(look.pants)} />
                                                <rect x="8.2" y="13.4" width="2.6" height="5.6" rx="1.2" fill={hex(look.pants)} />
                                            </svg>
                                            <div className="min-w-0">
                                                <div className={`truncate text-xs font-black italic tracking-[0.16em] ${on ? 'text-[#ffd35e]' : 'text-white'}`}>{r.name}</div>
                                                <div className="text-[9px] tracking-[0.14em] text-white/40">{r.tag.toUpperCase()} · {trade}{sig}</div>
                                            </div>
                                        </div>
                                        <span role="button" tabIndex={0} onPointerDown={(e) => { e.stopPropagation(); hud.shopFn.current.rider(r.id) }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); hud.shopFn.current.rider(r.id) } }} className={`shrink-0 rounded border px-2 py-1 text-[10px] font-black italic tracking-[0.14em] ${on ? 'border-[#ffd35e] text-[#ffd35e]' : 'border-[#7dffb0]/60 text-[#7dffb0]'}`}>{on ? 'RIDING' : 'RIDE'}</span>
                                    </div>
                                )
                            })}
                        </div>
                        <div className="px-1 pt-1 text-[8px] tracking-[0.14em] text-white/30">THE STANCE RIDES THE NEXT DROP — TODAY'S LINE IS ALREADY ROLLING.</div>
                    </div>
                    {/* #4126 — the wall reads like a wall: at ≥768px the till
                        widens and every shelf sets its rows in two columns (the
                        original's rack), with the slot header spanning both.
                        Phones keep the honest single column. */}
                    {/* #10709 — the till fits a phone: every other band of the plate is
                        shrink-0, so this shelf is the one element that gives — it absorbs
                        whatever height the viewport leaves and scrolls inside it. The plate
                        always fits; the wall keeps its 60vh cap when there is room. */}
                    <div data-q="shop-shelf" className="mt-3 w-[min(92vw,430px)] md:w-[min(92vw,640px)] max-h-[60vh] min-h-0 space-y-2 overflow-y-auto pr-1">
                        {SLOTS.map((slot) => (
                            <div key={slot.key} className="grid grid-cols-1 gap-1.5 md:grid-cols-2 md:gap-x-3">
                                <div data-q={`slot-${slot.key}`} className="md:col-span-2 sticky top-0 z-10 -mx-1 bg-[#0a0a12] px-1 pb-1 text-[9px] font-black tracking-[0.3em] text-white/40">{slot.label}</div>
                                {slot.items.map((g) => {
                                    const worn = (slot.key === 'deck' ? shopV.deck : shopV.wear[slot.key]) === g.id
                                    const isSocks = g.id === 'socks'
                                    const sold = isSocks && !shopV.socks
                                    const sellable = isSocks && shopV.socks
                                    const owned = g.cost === 0 ? !sold : shopV.owned[slot.key].includes(g.id)
                                    const afford = canBuy(shopV, g.id)
                                    const act = sold ? null : sellable ? () => hud.shopFn.current.sell() : worn ? null : owned ? () => hud.shopFn.current.equip(g.id) : g.cost > 0 ? () => hud.shopFn.current.buy(g.id) : null   // locked rows are tappable on purpose: the till refuses out loud, the short stays short
                                    const label = sold ? 'SOLD' : sellable ? `SELL — ${SOCKS_PRICE} ◆` : worn ? slot.wearWord : owned ? 'WEAR THIS' : afford ? `BUY — ${g.cost} ◆` : `${g.cost} ◆`
                                    // #3941 slice 20, branded by slice 22: the shelf prints the exact
                                    // stat line the physics pays by (read = commit #3233) — the row's
                                    // own `st` vector × the sim's RIG_* numbers, brand personality and
                                    // all. Helms keep the save law; born-wearing rows carry no wink.
                                    // #4147 (slice 23): the brand speaks first — the `voice` is its own
                                    // promise, the units stay the sim's exact integers. Adjectives are
                                    // brand voice, numbers are read = commit.
                                    const winkStat = (k, txt) => (g.st && g.st[k] ? txt(g.st[k]) : null)
                                    const wink = sold ? null : slot.key === 'helm'
                                        ? (g.cost > 0 ? 'SAVES ONE FALL PER RUN' : null)
                                        : [
                                            winkStat('pop', (n) => `OLLIE +${(n * RIG_POP).toFixed(2)}`),
                                            winkStat('roll', (n) => `SPEED +${Math.round(n * RIG_ROLL * 100)}%`),
                                            winkStat('land', (n) => `LAND +${n * RIG_LAND}°`),
                                        ].filter(Boolean).join(' · ') || null
                                    const winkLine = wink ? (g.voice ? `${g.voice} · ${wink}` : wink) : null
                                    const sub = sold ? (worn ? 'BAREFEET ON THE PLAZA' : 'SOCKS ARE GONE') : sellable ? 'BORN IN THEM — CASH IN' : worn ? (slot.key === 'deck' ? 'ON THE BOARD NOW' : 'ON THE SKATER NOW') : owned ? 'ON THE SHELF' : afford ? 'YOU CAN AFFORD IT' : `NEED ${g.cost - shopV.wallet} MORE ◆`
                                    return (
                                        <div key={g.id} data-q={`gear-${g.id}`} className={`gc-press transition-colors duration-150 relative flex items-center justify-between gap-3 overflow-hidden rounded border px-3 py-1.5 ${worn ? 'border-[#ffd35e]/70 bg-[#ffd35e]/10' : 'border-white/15 bg-black/40'} ${sold && soldFlash ? 'animate-[gc-sold_0.45s_ease-out]' : ''}`}>
                                            {/* #4173 — the transaction moment: a pink strike draws across the row the tick the socks leave the shelf (the label swap alone read as silence next to the bought-row animations). The strike is the flash; the struck-through name below is the truth that stays. */}
                                            {sold && soldFlash && <span data-q="sold-strike" className="pointer-events-none absolute left-1 right-1 top-1/2 h-[2px] origin-left bg-[#ff5ea8]/80 animate-[gc-strike_0.35s_ease-out]" aria-hidden="true" />}
                                            {/* #4121 item 5 — the gear beside its name, like the original's shop */}
                                            <div className="flex min-w-0 items-center gap-2.5">
                                                <GearIcon slotKey={slot.key} g={g} dim={sold} />
                                                <div className="min-w-0">
                                                    <div className={`truncate text-xs font-black italic tracking-[0.16em] ${sold ? 'text-white/30 line-through decoration-[#ff5ea8]/70 decoration-2' : owned || sellable ? 'text-white' : afford ? 'text-[#7dffb0]' : 'text-white/40'}`}>{g.name}</div>
                                                    <div className="text-[9px] tracking-[0.14em] text-white/40">{sub}{winkLine ? <span className="text-[#ffd35e]/90"> · {winkLine}</span> : null}</div>
                                                </div>
                                            </div>
                                            {/* #4115 item 4 — every route to the till answers the press: the row
                                                blinks amber under the finger even when the buy is refused, so a
                                                locked row reads tappable before it reads refused. */}
                                            <span role="button" tabIndex={act ? 0 : -1} onPointerDown={(e) => { e.stopPropagation(); const row = e.currentTarget.parentElement; row.dataset.press = '1'; setTimeout(() => { delete row.dataset.press }, 240); if (act) act() }} onKeyDown={(e) => { if (act && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); act() } }} className={`pointer-events-auto shrink-0 rounded border px-2 py-1 text-[10px] font-black italic tracking-[0.14em] ${worn ? 'border-[#ffd35e] text-[#ffd35e]' : act ? 'border-[#7dffb0]/60 text-[#7dffb0]' : 'border-white/15 text-white/30'}`}>{label}</span>
                                        </div>
                                    )
                                })}
                            </div>
                        ))}
                    </div>
                    {/* #3941 slice 191 — THE SOCKS TELL: the cap's voice in the shop.
                        While the customer stands at the till, the line says what the
                        truncation ate — "TILL", not "SHOP": you are inside the shop,
                        and the till is the register, the game's own word for it. The
                        red is slice 190's loss red; the line leaves when they do. */}
                    {sockLost > 0 && <div data-q="sock-lost" className="mt-3 shrink-0 max-w-[92vw] text-center text-[11px] font-black italic tracking-[0.16em] text-[#ff4d4d]">TILL FULL — {sockLost} ◆ LOST</div>}
                    {shopV.buyback && <div data-q="buyback" className="mt-3 shrink-0 max-w-[92vw] animate-pulse text-center text-[11px] font-black italic tracking-[0.16em] text-[#ffd700] drop-shadow-[0_0_10px_rgba(255,215,0,.5)]">◆ YOU BOUGHT BACK THE GAME ◆ THANKS FOR KEEPING THE PLAZA ALIVE</div>}
                    <div data-q="shop-exit" className="mt-4 shrink-0 text-[10px] font-bold tracking-[0.3em] text-white/50 animate-pulse">ESC / TAP OUT — BACK TO THE PLAZA</div>
                </div>
            )}
            {/* #9542 — THE LEDGER: the career's book. The sim counts tricks
                landed, grinds held and the best chain every single run, and the
                run throws the career away — the book keeps it (grindcity.ledger.v1,
                banked at the one finisher where the wallet banks). The recap is
                the run's story, this is the career's ledger — both, never one for
                the other. The shop's own language (mono, black, gem-green and
                gold), never a copied layout: a chain is a peak, so it wears gold
                and the sums wear green. */}
            {statsOpen && ledgerV && (
                <div data-q="stats-screen" className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#0a0a12] font-mono select-none" onPointerDown={() => { if (hud.statsFn.current) hud.statsFn.current.close() }}>
                    <div className="text-2xl font-black italic tracking-[0.25em] text-[#ffd35e] drop-shadow-[0_3px_0_rgba(0,0,0,.9)]">THE LEDGER</div>
                    <div className="mt-1 text-[10px] font-bold tracking-[0.3em] text-white/50">THE CAREER'S BOOK — EVERY RUN COUNTS</div>
                    <div className="mt-6 flex items-baseline gap-3">
                        <span className="text-[10px] font-bold tracking-[0.3em] text-white/50">TRICKS LANDED</span>
                        <span data-q="stats-tricks" className="text-3xl font-black italic text-[#7dffb0] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]">{ledgerV.tricks}</span>
                    </div>
                    <div className="mt-3 flex items-baseline gap-3">
                        <span className="text-[10px] font-bold tracking-[0.3em] text-white/50">GRINDS HELD</span>
                        <span data-q="stats-grinds" className="text-3xl font-black italic text-[#7dffb0] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]">{ledgerV.grinds}</span>
                    </div>
                    <div className="mt-3 flex items-baseline gap-3">
                        <span className="text-[10px] font-bold tracking-[0.3em] text-white/50">BEST CHAIN</span>
                        <span data-q="stats-chain" className="text-3xl font-black italic text-[#ffd700] drop-shadow-[0_2px_0_rgba(0,0,0,.9)]">{ledgerV.bestChain}</span>
                    </div>
                    <div data-q="stats-exit" className="mt-6 text-[10px] font-bold tracking-[0.3em] text-white/50 animate-pulse">ESC / TAP OUT — BACK TO THE PLAZA</div>
                </div>
            )}
            <VirtualControls visible={screen === 'play' && !paused}
                // scout r12 (#11144): the phone steer verb is the FLOAT stick —
                // its zone is the left half of the screen and paints NOTHING at
                // rest, and this game's look law makes the ridden concrete the
                // brightest surface on the shelf (#7444's "a dim disc a thumb
                // can find" fails in intent here exactly as it did on SSX's
                // snow). The opt-in stickWell (#11129) floors the stick zone
                // with #894's own dark radial so the anchor is findable at rest
                // on any palette; desktop and every other game stay byte-identical.
                stickWell />
            {paused && <PauseOverlay game={entry} ledger={runInfoRef.current} onResume={() => { pausedRef.current = false; setPaused(false) }} />}
        </div>
    )
}

export default GrindCityGame
