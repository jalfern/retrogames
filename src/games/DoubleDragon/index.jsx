// DOUBLE DRAGON — S1 "Walnuts Street" (Technōs arcade 1987, issue #2807).
// Shell plumbing per docs/GAME-SHELL.md: one loop, fixed timestep, attract
// first, '?' ops card, phone pad (JUMP / KICK / PUNCH), DEV + contract hooks.
// All rules live in sim.js; all look in art.js.

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, seedFromQuery, exposeFeedbackState, unexposeFeedbackState, recordLiveTick, armLiveCapture } from '../../utils/gameContract'
import { initAutoRecord, askConsent, beginRun, endRun, startBusy, setStartBusy } from '../../utils/autoRecord'
import { slotPad, slotActive, connectedSlots } from '../../utils/onePad'
import { rumble, rumbleSlot } from '../../components/gamepadMap'
import { p2Merge, p2Seat, isReSeat } from './p2pad.js'
import { W, H, makeGame, step, autopilot, stateHash, CFG, PROPS_DEPTH, enterStage2, enterStage3, enterStage4, INTRO, endIntro, TIP, TIP_TOUCH, continueRun, WAVES_S3, wavesFor, bedFor, ENDING, skipEnding, endingPages, LADDER_X, FACADE_Y } from './sim.js'
import { drawBackground, drawBilly, drawJimmy, drawGrabPrompt, drawEnemy, drawPickup, drawProp, drawBarrel, drawProjectile, drawMarian, drawIntroMarian, PROPS, PROPS_YARD, PROPS_SITE, PROPS_FACTORY, drawHud, drawGoCue, drawBanner, drawContinue, drawScores, drawAttract, setLampLight, DRIP_T, drawJoinFx, JOIN_T, drawSeatCpu, CPU_T } from './art.js'

const SIM_MS = 1000 / 60
const HS_KEY = 'double-dragon:hiscore'
// S4 (#2807, Jon's multiplayer rule): the arcade plays DOUBLE — Jimmy Lee
// fights beside Billy by default (CPU seat, so phones and the harness work).
// `?solo=1` declines the partner. A human takes the red seat drop-in.
const coopOn = () => new URLSearchParams(window.location.search).get('solo') !== '1'
// #2891: the human start gets Technōs' opening movie (attract -> the crime ->
// Walnuts Street). The sim/contract/reset streams default to none; `?nointro=1`
// declines it on the cabinet too.
const introOn = () => new URLSearchParams(window.location.search).get('nointro') !== '1'
// #7365 item 4: the first-timer strip wears the pad's verbs on a pad device.
// Same touch idiom the rest of the arcade uses; the sim stays device-blind
// (makeGame's `tip` option carries the choice, TIP stays the keyboard strip).
const IS_TOUCH = typeof window !== 'undefined' &&
    ((window.matchMedia?.('(pointer: coarse)')?.matches === true) || 'ontouchstart' in window)
const ddGame = (seed, opts = {}) => makeGame(seed, { ...opts, tip: IS_TOUCH ? TIP_TOUCH : TIP })
// #7364: the cabinet's countdown — ten seconds of CONTINUE, the digits 9 down
// to 0, then GAME OVER as it always was. Any key inside the window spends it.
const CONTINUE_MS = 10000
// #10324 round-18: the ranking beat — a run that earns a place on the table
// stops at HIGH SCORES first (initials entry, the cab's table-then-continue
// order), then the CONTINUE window opens. The cab's 20,000-point gate is
// adapted away (README, honest gaps): this table lives in localStorage and
// starts empty, so every earned place shows instead of gating most runs out.
const HS_TABLE_KEY = 'double-dragon:hiscores'
const HS_TABLE_SIZE = 8
const ENTRY_MS = 10000
const loadTable = () => {
    try {
        const t = JSON.parse(localStorage.getItem(HS_TABLE_KEY) || '[]')
        return Array.isArray(t) ? t.filter((r) => r && typeof r.i === 'string' && typeof r.s === 'number').slice(0, HS_TABLE_SIZE) : []
    } catch { return [] }
}
const saveTable = (t) => localStorage.setItem(HS_TABLE_KEY, JSON.stringify(t))
// the row earns its place: a score above zero that fits the table or beats
// its last entry (the cab gated at 20,000 — adapted away, see above)
const makesTable = (score, table) => score > 0 && (table.length < HS_TABLE_SIZE || score > table[table.length - 1].s)
const cycleChar = (ch, dir) => String.fromCharCode(((ch.charCodeAt(0) - 65 + dir + 26) % 26) + 65)

export default function DoubleDragon() {
    const wrapRef = useRef(null)
    const pausedRef = useRef(false)
    const [paused, setPaused] = useState(false)
    const [mode, setMode] = useState('attract')

    useEffect(() => {
        const wrap = wrapRef.current
        const canvas = document.createElement('canvas')
        canvas.width = W
        canvas.height = H
        canvas.style.imageRendering = 'pixelated'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = ddGame((seedFromQuery() ?? ((Date.now() * 2654435761) >>> 8)) >>> 0, { coop: coopOn() })
        let screen = 'attract'
        let raf = 0
        let last = 0
        let acc = 0
        let demoHold = 0
        let overAt = 0
        let contT = 0    // #7364: countdown ms left in the CONTINUE window
        let scoreT = 0     // #10324: ms left in the HIGH SCORES ceremony window
        let scoreTable = [] // #10324: the table as it stood when the run ended (frozen for the beat)
        let entry = { slot: 0, chars: ['A', 'A', 'A'], rank: 0, score: 0 } // #10324: the initials being typed
        let shake = 0
        // #8093 hit-stop: ticks left frozen after a heavy landing — shell
        // state only (the #2863 law: juice never enters gs, so stateHash stays
        // byte-stable). The rAF accumulator consumes it; the exposed tick
        // bypasses the accumulator, so contract replays never see it.
        let hitstop = 0
        // #1712 S2: the tick the red seat went HUMAN (-1 while it is the
        // CPU's). Rides the take's rules so a replay seats Jimmy at the exact
        // tick the drop-in law did — the seed alone cannot know when a friend
        // reached for WASD.
        let seat2At = -1
        // #2863 join juice: ticks left on the seat-drop flare/banner (shell
        // state only — juice never enters gs, so stateHash stays byte-stable).
        let joinFx = 0
        // #3007 item 4: whether the flare currently up is a return (P2 BACK)
        // or a first arrival (PLAYER 2) — banner text + chime ride it.
        let joinBack = false
        // #3005: the handback mirror of the join flare, and the seat-owner
        // edge-watch that notices dragonBrain taking the red seat back.
        let cpuFx = 0
        let prevHuman = false
        const part = []
        let takenSeen = false   // #2891: the movie's caption fired this run (probe/legs)
        const keys = { l: false, r: false, u: false, d: false, j: false, k: false, p: false }
        let jumpQ = false, kickQ = false, punchQ = false
        // S4 seat 2 keys — WASD walk · F punch · G kick · V jump. Like Contra S4,
        // the first touch of any of them hands the red dragon to a human.
        const keys2 = { l: false, r: false, u: false, d: false, j: false, k: false, p: false }
        let jumpQ2 = false, kickQ2 = false, punchQ2 = false
        let hiscore = Number(localStorage.getItem(HS_KEY) || 0)

        const sfx = {
            whoosh: () => audioController.playNoise(0.05, 0.08),
            drip: () => audioController.playSweep(1250, 720, 0.05, 'sine', 0.045),
            hit: () => audioController.playTone(220, 0.08, 'square', 0.12),
            hit_hard: () => { audioController.playTone(140, 0.14, 'square', 0.16); shake = Math.max(shake, 3) },
            ko: () => { audioController.playSweep(520, 90, 0.28, 'square', 0.14); shake = Math.max(shake, 4) },
            // #2882: the chain blip climbs with the multiplier — ×2 answers a
            // little higher than ×1's KO tail, ×4 rings the loudest of them all
            chain: () => {
                const m = gs.scoreFlash && gs.scoreFlash.m > 1 ? gs.scoreFlash.m : 2
                audioController.playTone(520 * m, 0.09, 'square', 0.12)
                audioController.playTone(780 * m, 0.1, 'square', 0.1, 0.08)
            },
            jump: () => audioController.playSweep(180, 420, 0.16, 'square', 0.10),
            land: () => audioController.playNoise(0.04, 0.05),
            pickup: () => { audioController.playTone(660, 0.07, 'square', 0.1); audioController.playTone(880, 0.07, 'square', 0.1, 0.07); audioController.playTone(1320, 0.1, 'square', 0.1, 0.14) },
            // #9168 item 1: the eat — a chomp low, then the bought-back unit
            // rings a step brighter; the ride is the audio spine's own
            eat: () => { audioController.playNoise(0.05, 0.11); audioController.playTone(330, 0.07, 'square', 0.11, 0.05); audioController.playTone(494, 0.09, 'square', 0.11, 0.12) },
            // #8994 gap 2: a rung of the life ladder — the cabinet's 1UP chirp,
            // three notes rising above the pickup chime so an earned life never
            // reads as grabbed steel.
            life: () => { audioController.playTone(880, 0.08, 'square', 0.12); audioController.playTone(1175, 0.08, 'square', 0.12, 0.09); audioController.playTone(1568, 0.16, 'square', 0.12, 0.18) },
            // #10324: the ranking beat's voice — a dry blip per letter (typed or
            // cycled), and the sign chime rings the table row home.
            type: () => audioController.playTone(740, 0.045, 'square', 0.09),
            sign: () => { audioController.playTone(660, 0.07, 'square', 0.11); audioController.playTone(990, 0.1, 'square', 0.11, 0.08) },
            // #2833: the red seat's voice — every seat-centric sound the sim
            // tags `_b` lands here detuned a few percent, so at an ear Billy
            // stays blue and Jimmy stays red without looking at the screen.
            whoosh_b: () => audioController.playFilteredNoise(0.05, 0.08, 700),
            hit_b: () => audioController.playTone(233, 0.08, 'square', 0.12),
            hit_hard_b: () => { audioController.playTone(156, 0.14, 'square', 0.16); shake = Math.max(shake, 3) },
            jump_b: () => audioController.playSweep(200, 460, 0.16, 'square', 0.10),
            land_b: () => audioController.playNoise(0.05, 0.045),
            pickup_b: () => { audioController.playTone(698, 0.07, 'square', 0.1); audioController.playTone(932, 0.07, 'square', 0.1, 0.07); audioController.playTone(1397, 0.1, 'square', 0.1, 0.14) },
            eat_b: () => { audioController.playNoise(0.05, 0.11); audioController.playTone(392, 0.07, 'square', 0.11, 0.05); audioController.playTone(587, 0.09, 'square', 0.11, 0.12) },   // #9168 item 1: the red seat's chomp answers a step brighter, like every _b bite
            struggle_b: () => audioController.playNoise(0.03, 0.045),
            escape_b: () => audioController.playSweep(330, 740, 0.12, 'square', 0.12),
            throw_b: () => audioController.playSweep(980, 330, 0.12, 'triangle', 0.10),
            whip_b: () => { audioController.playNoise(0.06, 0.14); audioController.playSweep(1750, 330, 0.08, 'sawtooth', 0.08) },
            knife_hit_b: () => { audioController.playTone(196, 0.12, 'square', 0.16); shake = Math.max(shake, 3) },
            // #2857 cadence readability: the red seat's bare jab is a SNAP, a
            // step up in pitch from the shared bite — technique vs power at an ear.
            // #2889 item 5 (phone mix): a square at 294 Hz puts its 3rd harmonic
            // at 882 Hz — a 2 Hz beat right under the pickup chime's 880 middle
            // note, and on a phone's thin midrange the bite and the reward smear
            // into one buzz when a player jabs across fresh steel. The bite keeps
            // its F#4 seat identity on a triangle (3rd harmonic −19 dB against
            // the fundamental where the square sat at −9.5), and the noise
            // transient steps up 0.02 -> 0.03 so the snap survives the softer wave.
            jab_b: () => { audioController.playTone(294, 0.05, 'triangle', 0.12); audioController.playNoise(0.03, 0.05) },
            // #2857 post-KO flair snaps — the blue seat at the shoulder, the
            // red one a minor third brighter, detuned like the rest of his voice.
            flair: () => audioController.playTone(880, 0.05, 'triangle', 0.07),
            flair_b: () => audioController.playTone(1175, 0.05, 'triangle', 0.07),
            grabbed: () => audioController.playTone(90, 0.16, 'sawtooth', 0.14),
            struggle: () => audioController.playNoise(0.03, 0.05),
            escape: () => audioController.playSweep(300, 700, 0.12, 'square', 0.12),
            // #12691: the wood's own voices — the grab is a short grip snap
            // under a low tone (hands closing on steel/wood), the dismount a
            // step-down sweep (feet finding the level again). Both seats and
            // both directions share the pair: the climb is one commitment.
            climb_grab: () => { audioController.playTone(120, 0.06, 'square', 0.11); audioController.playNoise(0.04, 0.06) },
            climb_off: () => audioController.playSweep(320, 160, 0.09, 'square', 0.09),
            // #8288: the close play's own voices — the hair-grab snaps tight
            // on the contact, the knee is a short snap under the hold, the
            // shoulder's release is a heavy sweep out, the uppercut RISES with
            // the fist, and a thrown body lands with a thud. The red seat
            // keeps his detuned voice on every one of them (#2833's law).
            grabhold: () => { audioController.playTone(160, 0.06, 'square', 0.12); audioController.playNoise(0.03, 0.05) },
            grabhold_b: () => { audioController.playTone(170, 0.06, 'square', 0.12); audioController.playNoise(0.03, 0.045) },
            knee: () => audioController.playTone(196, 0.05, 'square', 0.11),
            knee_b: () => audioController.playTone(208, 0.05, 'square', 0.11),
            shoulder: () => { audioController.playSweep(420, 90, 0.18, 'sawtooth', 0.13); shake = Math.max(shake, 3) },
            shoulder_b: () => { audioController.playSweep(460, 100, 0.18, 'sawtooth', 0.13); shake = Math.max(shake, 2) },
            // #9355 (#7775 gap 4): the suplex's slam — the grip's heaviest
            // release: a low sweep under a noise thud, the pad answering on
            // the impact. The red seat's copy steps up in pitch like the
            // family's own (#2857 seat law).
            suplex: () => { audioController.playSweep(360, 60, 0.22, 'sawtooth', 0.15); audioController.playNoise(0.09, 0.16); shake = Math.max(shake, 4) },
            suplex_b: () => { audioController.playSweep(400, 70, 0.22, 'sawtooth', 0.15); audioController.playNoise(0.09, 0.14); shake = Math.max(shake, 3) },
            uppercut: () => { audioController.playSweep(180, 720, 0.16, 'square', 0.13); audioController.playNoise(0.04, 0.06) },
            uppercut_b: () => { audioController.playSweep(196, 784, 0.16, 'square', 0.13); audioController.playNoise(0.04, 0.055) },
            thud: () => { audioController.playTone(60, 0.12, 'square', 0.15); shake = Math.max(shake, 2) },
            // #8093: the giant family's landing — deeper and longer than the
            // flung-man thud, a noise slab under it, and four ticks of
            // hit-stop so the mass reads in the hands. Shell state only.
            thud_heavy: () => { audioController.playTone(48, 0.18, 'square', 0.17); audioController.playNoise(0.09, 0.09); shake = Math.max(shake, 5); hitstop = Math.max(hitstop, 4) },
            // #11139 item 1: the rag-doll landing, red-seat voice — the same
            // mass a shade detuned (#2833's law), the shake and hit-stop
            // identical because the floor reads the same under both dragons.
            thud_heavy_b: () => { audioController.playTone(51, 0.18, 'square', 0.16); audioController.playNoise(0.09, 0.08); shake = Math.max(shake, 5); hitstop = Math.max(hitstop, 4) },
            // #8314: the tail's own voices — the spin kick is the heel's whoosh
            // with the jump under it, the butt lands with the crown's snap and
            // the shake; the red seat keeps his detuned voice (#2833's law).
            spinkick: () => { audioController.playSweep(240, 720, 0.14, 'square', 0.12); audioController.playNoise(0.04, 0.05) },
            spinkick_b: () => { audioController.playSweep(264, 792, 0.14, 'square', 0.12); audioController.playNoise(0.04, 0.045) },
            headbutt: () => { audioController.playTone(140, 0.07, 'square', 0.14); audioController.playNoise(0.03, 0.06); shake = Math.max(shake, 2) },
            headbutt_b: () => { audioController.playTone(150, 0.07, 'square', 0.14); audioController.playNoise(0.03, 0.055); shake = Math.max(shake, 2) },
            // Scout round 43 (#12029): the blue seat's own death cry — this
            // voice shipped in S1 under the key `die`, but the sim has always
            // pushed `billy_die` (efd79e1), so every Billy death since day one
            // was a rumble with no sound while the red seat's `jimmy_die`
            // (S4, #2830) spoke. #2833's seat law wants parallel voices; the
            // key was never renamed until this round. The shake rides with it.
            billy_die: () => { audioController.playSweep(400, 60, 0.5, 'sawtooth', 0.18); shake = Math.max(shake, 6) },
            // S4 co-op cues: the red seat falling, a seat down but the run
            // alive, and the drop-in chime when a human takes the second dragon
            jimmy_die: () => { audioController.playSweep(360, 70, 0.45, 'sawtooth', 0.16); shake = Math.max(shake, 5) },
            seat_down: () => audioController.playSweep(300, 140, 0.22, 'triangle', 0.10),
            // #8994: the clock's own voice — a hard descending square, the
            // cabinet's "move" turned into the life it costs. The die events
            // it fires carry their own rumbles.
            time_up: () => { audioController.playSweep(700, 100, 0.45, 'square', 0.13); shake = Math.max(shake, 5) },
            p2join: () => { audioController.playSweep(440, 880, 0.12, 'square', 0.05); audioController.playTone(1100, 0.1, 'square', 0.04, 0.1) },
            // #3007 item 4: the returning friend's chirp — the handback
            // descent run backwards (587→1175 + the top note), a fifth above
            // the fresh-join fanfare so return and arrival can never be
            // confused at an ear, at the join shout's own modest level.
            p2back: () => { audioController.playSweep(587, 1175, 0.12, 'square', 0.055); audioController.playTone(1175, 0.1, 'square', 0.045, 0.1) },
            // #3005: the seat going quiet — a soft two-note descent, the
            // join shout inverted; the computer taking over is news, not bad
            // news, so it sits well under the fight's own levels.
            // #3007 item 2 (phone mix): the original 880→440/330 sat in the
            // fight's mud — measured +0.9 dB over a machine-gun burst, i.e.
            // buried. The descent moves up an octave-and-a-half to 1175→587
            // + 440: the whoosh's LP700 bed and the hits' 699 Hz third own
            // everything below ~700, and 900–1175 is the window they leave
            // open. At 0.075 the news lands ≥8 dB over the burst there and
            // still sits ~6 dB under a hit's peak — audible without
            // outranking the fight, which is exactly what QA asked for.
            seatBack: () => { audioController.playSweep(1175, 587, 0.12, 'square', 0.075); audioController.playTone(440, 0.1, 'square', 0.05, 0.1) },
            wave: () => audioController.playSweep(120, 240, 0.3, 'triangle', 0.12),
            chargewind: () => audioController.playFilteredNoise(0.5, 0.06, 240),
            // #11139 item 1: the giant-family toss's two voices — the wind-up
            // is a low filtered rumble (the arms coming up, deeper than the
            // charger's wind), the release a falling sawtooth whoosh (the man
            // already airborne by the second beat).
            tosswind: () => audioController.playFilteredNoise(0.42, 0.07, 180),
            toss: () => audioController.playSweep(600, 150, 0.2, 'sawtooth', 0.12),
            charge: () => { audioController.playSweep(160, 70, 0.24, 'sawtooth', 0.14); shake = Math.max(shake, 2) },
            stomp: () => { audioController.playTone(70, 0.1, 'square', 0.18); shake = Math.max(shake, 3) },
            throw: () => audioController.playSweep(900, 300, 0.12, 'triangle', 0.10),
            whip: () => { audioController.playNoise(0.06, 0.14); audioController.playSweep(1600, 300, 0.08, 'sawtooth', 0.08) },
            knife_hit: () => { audioController.playTone(180, 0.12, 'square', 0.16); shake = Math.max(shake, 3) },
            blade_stick: () => { audioController.playTone(150, 0.05, 'triangle', 0.1); audioController.playTone(1150, 0.04, 'square', 0.04, 0.02) },
            barrel_hit: () => { audioController.playTone(110, 0.06, 'square', 0.12); shake = Math.max(shake, 2) },
            barrel_break: () => { audioController.playNoise(0.18, 0.16); audioController.playTone(70, 0.14, 'square', 0.14, 0.03); shake = Math.max(shake, 5) },
            // #2825: the yard's pine speaks a heavier tongue than the street's
            crate_hit: () => { audioController.playTone(88, 0.09, 'square', 0.15); audioController.playNoise(0.05, 0.07); shake = Math.max(shake, 3) },
            crate_break: () => {
                audioController.playNoise(0.24, 0.18)
                audioController.playTone(62, 0.18, 'square', 0.16, 0.03)
                audioController.playTone(148, 0.05, 'square', 0.08, 0.09)
                shake = Math.max(shake, 5)
            },
            // #2825: the duel's arrival sting — low, deliberate, a name on screen
            duel: () => { audioController.playSweep(220, 55, 0.45, 'sawtooth', 0.14); audioController.playTone(660, 0.1, 'square', 0.08, 0.5) },
            // S3 the hideout cues
            stage: () => { audioController.playSweep(160, 420, 0.3, 'square', 0.12); audioController.playTone(523, 0.12, 'square', 0.1, 0.24) },
            aim: () => {
                // #2825: the cast must be HEARD coming — a rising wind-up whoosh
                // under the blip, so a thumb-on-pad player knows to leave the lane
                audioController.playSweep(420, 1050, 0.28, 'triangle', 0.06)
                audioController.playFilteredNoise(0.3, 0.05, 900)
                audioController.playTone(980, 0.05, 'square', 0.05, 0.22)
            },
            goon_throw: () => {
                audioController.playSweep(1100, 400, 0.1, 'triangle', 0.09)
                // #2825: harder metallic ring on the cast — steel leaving the hand
                audioController.playTone(1560, 0.09, 'square', 0.07, 0.02)
                audioController.playNoise(0.04, 0.06, 0.05)
            },
            // #7745: the magazine's voice — a dry crack per round, lower and
            // harder than a thrown blade's ring; the volley reads as three beats.
            willy_shot: () => {
                audioController.playNoise(0.05, 0.12)
                audioController.playTone(180, 0.06, 'square', 0.10)
                audioController.playSweep(900, 240, 0.07, 'sawtooth', 0.06)
            },
            // #7775: the roster's heavy voice — the hoist groans up (weight
            // leaving the ground, longer than a cast's cock), the hurl drives
            // down, and the shatter is the prop paying for itself.
            roper_hoist: () => {
                audioController.playTone(85, 0.1, 'square', 0.08)
                audioController.playFilteredNoise(0.2, 0.04, 300)
            },
            roper_heave: () => {
                audioController.playSweep(500, 140, 0.14, 'sawtooth', 0.10)
                audioController.playTone(90, 0.08, 'square', 0.12)
                shake = Math.max(shake, 2)
            },
            roper_shatter: () => {
                audioController.playNoise(0.2, 0.16)
                audioController.playTone(60, 0.14, 'square', 0.14, 0.03)
                shake = Math.max(shake, 4)
            },
            // #7775 gap 3: the dragons' own heavy voice — the hoist groans up
            // (the weight leaving the ground, Roper's own read), the heave
            // drives down, the shove scrapes the lane, the crate's hops tick,
            // and the shatter pays. The red seat's answer rides detuned.
            prop_hoist: () => { audioController.playTone(95, 0.08, 'square', 0.09); audioController.playFilteredNoise(0.14, 0.03, 340) },
            prop_hoist_b: () => { audioController.playTone(104, 0.08, 'square', 0.09); audioController.playFilteredNoise(0.14, 0.03, 380) },
            prop_heave: () => { audioController.playSweep(440, 130, 0.13, 'sawtooth', 0.10); audioController.playTone(85, 0.09, 'square', 0.12); shake = Math.max(shake, 2) },
            prop_heave_b: () => { audioController.playSweep(480, 140, 0.13, 'sawtooth', 0.10); audioController.playTone(92, 0.09, 'square', 0.12); shake = Math.max(shake, 2) },
            prop_roll: () => { audioController.playNoise(0.09, 0.10); audioController.playTone(75, 0.1, 'square', 0.10) },
            prop_roll_b: () => { audioController.playNoise(0.09, 0.10); audioController.playTone(80, 0.1, 'square', 0.10) },
            prop_bounce: () => { audioController.playTone(120, 0.05, 'square', 0.08); audioController.playNoise(0.03, 0.05) },
            prop_shatter: () => { audioController.playNoise(0.18, 0.14); audioController.playTone(64, 0.13, 'square', 0.13, 0.03); shake = Math.max(shake, 4) },
            // #7775 gap 3: the table's own voice — the bat's swing whistles
            // wood (heavier than the whip's crack), the powder blows (the
            // yard's biggest noise, and the shake rides it), and the spent
            // stone and carton land with their own thuds.
            bat: () => { audioController.playNoise(0.07, 0.13); audioController.playSweep(900, 180, 0.09, 'sawtooth', 0.09); audioController.playTone(140, 0.06, 'square', 0.08) },
            bat_b: () => { audioController.playNoise(0.07, 0.13); audioController.playSweep(980, 200, 0.09, 'sawtooth', 0.09); audioController.playTone(150, 0.06, 'square', 0.08) },
            dynamite_blast: () => { audioController.playNoise(0.3, 0.2); audioController.playTone(52, 0.25, 'square', 0.16); audioController.playTone(90, 0.15, 'sawtooth', 0.1, 0.02); shake = Math.max(shake, 7) },
            rock_spent: () => { audioController.playTone(95, 0.06, 'square', 0.1); audioController.playNoise(0.04, 0.06) },
            carton_spent: () => { audioController.playNoise(0.05, 0.04); audioController.playTone(180, 0.04, 'triangle', 0.05) },
            // #2948: the fetch pays a short gripper ring — the duel's steel is
            // back in hand and the aim can re-cock; deny it and that ring
            // belongs to the dragon's own pickup chime instead.
            goon_rearm: () => {
                audioController.playTone(1250, 0.06, 'triangle', 0.06)
                audioController.playTone(1860, 0.05, 'square', 0.05, 0.05)
            },
            // #2944: the carrier rotation is HEARD coming too. The whip's loop
            // creaks up (a low leather sweep — deliberately rougher timbre than
            // the cast's steel blip so the two threats tell apart at a glance
            // shut), its snap is a heavier crack than the dragons' own lash,
            // and a swung stick whistles wood where the bare fist whips air.
            goon_lashwind: () => {
                audioController.playSweep(240, 520, 0.22, 'sawtooth', 0.05)
                audioController.playFilteredNoise(0.25, 0.04, 500)
            },
            goon_lash: () => {
                audioController.playNoise(0.07, 0.16)
                audioController.playSweep(1900, 250, 0.07, 'sawtooth', 0.10)
            },
            goon_steel: () => {
                audioController.playSweep(500, 220, 0.08, 'triangle', 0.06)
                audioController.playTone(148, 0.05, 'square', 0.05, 0.02)
            },
            // #7775: the rival's answer — a crisp reply-whoosh an octave over
            // the dragons' own: the copied move is HEARD coming, and it is not
            // their voice.
            jeff_mirror: () => {
                audioController.playSweep(760, 320, 0.09, 'triangle', 0.07)
                audioController.playTone(210, 0.05, 'square', 0.05)
            },
            // #7775: the fury — one twin falls and the other answers: a low
            // double growl under the ko, the pair's own voice (not the
            // dragons', not the crowd's).
            twin_fury: () => {
                audioController.playSweep(170, 85, 0.16, 'sawtooth', 0.07)
                audioController.playTone(115, 0.1, 'square', 0.05, 0.06)
            },
            blade_wood: () => { audioController.playTone(120, 0.05, 'square', 0.12); shake = Math.max(shake, 2) },
            blade_hit: () => { audioController.playSweep(300, 60, 0.3, 'sawtooth', 0.16); shake = Math.max(shake, 4) },
            rope: () => audioController.playNoise(0.05, 0.08),
            rescue: () => {
                const notes = [659, 784, 988, 1319, 988, 1319, 1568]
                notes.forEach((f, i) => audioController.playTone(f, 0.13, 'square', 0.12, i * 0.11))
                shake = Math.max(shake, 3)
            },
            // #2891 the opening: Marian's cry over the street, and the sting the
            // gang leaves behind — the crime the whole run answers.
            scream: () => {
                audioController.playSweep(720, 1080, 0.14, 'sine', 0.09)
                audioController.playSweep(1080, 640, 0.2, 'sine', 0.08, 0.15)
            },
            taken: () => {
                audioController.playTone(392, 0.16, 'square', 0.12)
                audioController.playTone(311, 0.16, 'square', 0.12, 0.16)
                audioController.playTone(233, 0.3, 'square', 0.12, 0.32)
                shake = Math.max(shake, 4)
            },
            clear: () => {
                const notes = [523, 659, 784, 1046, 784, 1046]
                notes.forEach((f, i) => audioController.playTone(f, 0.12, 'square', 0.12, i * 0.12))
            },
        }

        // #2863: one join ritual for every way the seat changes hands — chime,
        // the friend's pad buzzing awake, and the flare/banner on Jimmy.
        // #3007: a re-seat after a hand-back says P2 BACK (brighter flare +
        // ascent chirp) — seat2At remembers the first seating, so the shell
        // knows a return from an arrival without touching gs.
        const seatJoin = (back = false) => { if (back) sfx.p2back(); else sfx.p2join(); rumbleSlot(2, 150, 0.6); joinBack = back; joinFx = JOIN_T }

        const sparks = (n, nearBilly, col) => {
            for (let i = 0; i < n; i++) {
                const bx = nearBilly ? gs.billy.x : gs.billy.x + (Math.random() - 0.5) * 30
                const by = (nearBilly ? gs.billy.y : gs.billy.y - 12) + (Math.random() - 0.5) * 8
                part.push({ x: bx, y: by, vx: (Math.random() - 0.5) * 2.4, vy: -Math.random() * 1.8, t: 12 + Math.floor(Math.random() * 10), c: col })
            }
        }

        const drain = () => {
            for (const ev of gs.events) {
                if (sfx[ev]) sfx[ev]()
                // #2863 rumble parity: the seat that swung feels it. Billy's
                // bites shake pad 1; the red seat's hits and falls answer on
                // the friend's pad 2 motors — only once a human actually holds
                // the seat (the CPU's fists never buzz the phone's pocket).
                if (ev === 'hit') rumble(90, 0.35)
                else if (ev === 'hit_hard' || ev === 'knife_hit') rumble(160, 0.7)
                else if (ev === 'billy_die') rumble(400, 1)
                else if (gs.jimmy && gs.jimmy.human) {
                    if (ev === 'hit_b') rumbleSlot(2, 90, 0.35)
                    else if (ev === 'hit_hard_b' || ev === 'knife_hit_b') rumbleSlot(2, 160, 0.7)
                    else if (ev === 'jimmy_die') rumbleSlot(2, 400, 1)
                    else if (ev === 'seat_down') rumbleSlot(2, 250, 0.7)
                }
                if (ev === 'taken') takenSeen = true
                if (ev === 'hit') sparks(4, true, 1)
                else if (ev === 'hit_hard' || ev === 'hit_hard_b' || ev === 'ko') {
                    // #8767 item 5: the heavy blow's own confirmation — a
                    // one-frame spark burst AT THE CONTACT (the man's chest,
                    // where the fist/foot landed) under two ticks of hit-stop,
                    // so the snap reads in the hands. The #8093 mass law keeps
                    // its deeper four-tick freeze on giants: thud_heavy rides
                    // the same step and Math.max keeps the longer beat. The
                    // red seat's heavy hits get the burst too — hit_hard_b
                    // never had one (#2833's law). No contact truth (the
                    // intro's scripted swarm) falls back to the old spray.
                    if (gs.hitFx) {
                        const hf = gs.hitFx
                        part.push({ x: hf.x - 2, y: hf.y - 2, vx: 0, vy: 0, t: 2, c: 4, s: 5 })
                        for (let i = 0; i < 9; i++) {
                            const a = (i / 9) * Math.PI * 2 + 0.35
                            const sp = 2.4 + Math.random() * 1.6
                            part.push({
                                x: hf.x, y: hf.y,
                                vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.5,
                                t: 3, c: i % 2 ? 4 : 0, s: i % 3 === 0 ? 3 : 2,
                            })
                        }
                        gs.hitFx = null
                    } else sparks(8, true, 0)
                    hitstop = Math.max(hitstop, 2)
                }
                else if (ev === 'stomp') sparks(6, true, 2)
                else if (ev === 'rescue') sparks(14, true, 1)
                // #2819 item 3: the cabinet showers staves outward when a barrel goes
                else if (ev === 'barrel_break' && gs.fx) {
                    const fx = gs.fx
                    gs.fx = null
                    for (let i = 0; i < 10; i++) {
                        part.push({
                            x: fx.x + (Math.random() - 0.5) * 12,
                            y: fx.y - 10 + (Math.random() - 0.5) * 8,
                            vx: (Math.random() - 0.5) * 3.2, vy: -Math.random() * 2.2 - 0.4,
                            t: 14 + Math.floor(Math.random() * 10), c: 3,
                        })
                    }
                }
                // #7775 gap 3: the powder's own arrival — a white flash at the
                // heart, orange and gold outward, gray smoke climbing after.
                else if (ev === 'dynamite_blast' && gs.fx) {
                    const fx = gs.fx
                    gs.fx = null
                    part.push({ x: fx.x - 5, y: fx.y - 18, vx: 0, vy: 0, t: 4, c: 4, s: 12 })
                    for (let i = 0; i < 14; i++) {
                        const a = (i / 14) * Math.PI * 2
                        part.push({
                            x: fx.x, y: fx.y - 10,
                            vx: Math.cos(a) * (1.4 + Math.random() * 1.6), vy: Math.sin(a) * (1.0 + Math.random() * 1.2) - 0.8,
                            t: 12 + Math.floor(Math.random() * 10), c: i % 2 ? 1 : 0, s: i % 3 === 0 ? 3 : 2,
                        })
                    }
                    for (let i = 0; i < 6; i++) {
                        part.push({
                            x: fx.x + (Math.random() - 0.5) * 16, y: fx.y - 12 - Math.random() * 8,
                            vx: (Math.random() - 0.5) * 0.8, vy: -0.8 - Math.random() * 0.6,
                            t: 20 + Math.floor(Math.random() * 12), c: 9,
                        })
                    }
                    rumble(220, 0.8)
                }
                // #2857 grip-break juice: a white flash and a burst of seat-tinted
                // sparks where the freeing blow landed — the break reads on the
                // holder, not only as the blue escape sweep on the freed seat.
                else if ((ev === 'escape' || ev === 'escape_b') && gs.gripFx) {
                    const fx = gs.gripFx
                    gs.gripFx = null
                    part.push({ x: fx.x - 2, y: fx.y - 20, vx: 0, vy: 0, t: 3, c: 4, s: 5 })
                    const col = ev === 'escape_b' ? 5 : 1
                    for (let i = 0; i < 6; i++) {
                        part.push({
                            x: fx.x + (Math.random() - 0.5) * 10,
                            y: fx.y - 14 + (Math.random() - 0.5) * 10,
                            vx: (Math.random() - 0.5) * 2.8, vy: -Math.random() * 1.8 - 0.2,
                            t: 9 + Math.floor(Math.random() * 8), c: col,
                        })
                    }
                }
            }
            gs.events.length = 0
            gs.hitFx = null   // #8767 item 5: contact truth lives one step — an unconsumed point never misfires a later burst
        }

        // #2810 item 4: Walnuts Street after dark breathes — a very quiet,
        // filtered-noise bed (distant crowd + wind) under the fists. Only ever
        // one burst in flight and never louder than a footprint.
        let ambienceAt = 0
        let dripCycle = -1
        const ambience = () => {
            if (pausedRef.current) return
            const t = gs.tick
            if (t - ambienceAt >= 112) {
                ambienceAt = t
                audioController.playFilteredNoise(1.8, 0.022, 320)
            }
            // #2877: the yard's leaking drum keeps time — one soft water blip
            // per fall, only while the drum is on screen, quieter than the bed.
            // #7526: the yard is stage 4 now (site 2, factory floor 3).
            if (gs.stage === 4) {
                const c = Math.floor(t / DRIP_T)
                if (c !== dripCycle) {
                    dripCycle = c
                    const sx = PROPS_YARD[0].x - gs.camX
                    if (sx > -24 && sx < W + 24) sfx.drip()
                }
            } else dripCycle = -1
        }

        // #8324: the cabinet's music law — the theme rides under the fight,
        // shifts when a named closer walks in, lifts for the ending run.
        // bedFor (sim.js) names the bed from the live state every tick; the
        // director only notices the change, so the shift lands on the walk-in
        // frame itself. The bed is shell state — it never enters gs, and
        // stateHash stays byte-stable (#2863's law). Attract stays quiet; the
        // movie runs on its own voices; the clear jingle owns the clear beat
        // (the director names silence while the banner reads).
        let bedNow = null
        const music = () => {
            if (screen !== 'play') {
                if (bedNow) { audioController.stopMusic(); bedNow = null }
                return
            }
            const want = bedFor(gs)
            if (want === bedNow) return
            bedNow = want
            if (want) audioController.startMusic(want)
            else audioController.stopMusic()
        }

        const simPad = () => {
            const pad = { left: keys.l, right: keys.r, up: keys.u, down: keys.d, a: keys.j || jumpQ, b: keys.k || kickQ, punch: keys.p || punchQ }
            jumpQ = kickQ = punchQ = false
            return pad
        }
        const simPad2 = () => {
            // #2860: the keyboard seat unions with slot 2 — a friend's own pad
            // or linked phone drives Jimmy with no keyboard at all.
            const pad = p2Merge(keys2, slotPad(2, 'dpad'))
            pad.a = pad.a || jumpQ2
            pad.b = pad.b || kickQ2
            pad.punch = pad.punch || punchQ2
            jumpQ2 = kickQ2 = punchQ2 = false
            return pad
        }

        const startPlay = (intro = introOn()) => {
            gs = ddGame((seedFromQuery() ?? ((Date.now() * 2654435761) >>> 8)) >>> 0, { coop: coopOn(), intro })
            gs.hi = hiscore
            part.length = 0
            demoHold = 0
            takenSeen = false
            seat2At = -1 // a fresh run hands the red seat back to the CPU
            joinFx = 0
            joinBack = false
            cpuFx = 0
            prevHuman = false
            setMode('play')
            screen = 'play'
        }

        // #1711 S2 consent gate: the question goes up BEFORE the first take's
        // seed-birth; decline still plays (autoRecord honest-degrades — the
        // recorder simply never opens), and beginRun() only ships bytes the
        // stored grant covers.
        const humanStart = () => {
            if (startBusy()) return
            setStartBusy(true)
            askConsent()
                .then(() => { startPlay(); beginRun() })
                .finally(() => setStartBusy(false))
        }

        const endTo = (what) => {
            screen = what
            setMode(what)
            if (what === 'continue') contT = CONTINUE_MS // #7364: the countdown opens
            if (what === 'scores') {
                // #10324: the ceremony opens — the table freezes as it stood,
                // the run's score takes its rank, and the initials start at AAA
                // like the cab's joystick-defaulted row.
                scoreT = ENTRY_MS
                scoreTable = loadTable()
                entry = { slot: 0, chars: ['A', 'A', 'A'], rank: scoreTable.filter((r) => r.s > gs.score).length, score: gs.score }
            }
            if (what === 'over') {
                overAt = performance.now()
                if (gs.score > hiscore) { hiscore = gs.score; localStorage.setItem(HS_KEY, String(hiscore)) }
                endRun() // #1711: the take ends with the run (no-op when idle/declined)
            }
        }

        // #7364: the credit was spent inside the window — the sim re-opens the
        // stage with the bank full and the score carried, and the street takes
        // us straight back. The run never rewinds: the arcade put you where you died.
        const takeContinue = () => { continueRun(gs); endTo('play') }

        // #10324: the initials are in — the table takes the row (sorted, eight
        // deep), the legacy hi follows it so the HUD never learns the
        // difference, and the CONTINUE window opens exactly like the cab's
        // table-then-continue order. Lapse and key-sign share this one door.
        const confirmScores = () => {
            if (screen !== 'scores') return
            const table = loadTable()
            table.push({ i: entry.chars.join(''), s: entry.score })
            table.sort((a, b) => b.s - a.s)
            saveTable(table.slice(0, HS_TABLE_SIZE))
            if (entry.score > hiscore) { hiscore = entry.score; localStorage.setItem(HS_KEY, String(hiscore)); gs.hi = hiscore }
            sfx.sign()
            endTo('continue')
        }

        // #10324: the ceremony eats its own keys — up/down cycle the slot's
        // letter (the joystick idiom, repeat allowed: hold to spin), left/right
        // walk the cursor, A-Z types straight in and steps the cursor on, and
        // SPACE/ENTER signs the table. Everything else is swallowed.
        const scoreKey = (e) => {
            if (e.repeat && (e.code === 'Space' || e.code === 'Enter')) return
            const typed = e.key && e.key.length === 1 ? e.key.toUpperCase() : ''
            if (typed >= 'A' && typed <= 'Z') {
                entry.chars[entry.slot] = typed
                entry.slot = Math.min(entry.slot + 1, 2)
                sfx.type()
                return
            }
            if (e.code === 'ArrowUp') { entry.chars[entry.slot] = cycleChar(entry.chars[entry.slot], 1); sfx.type(); return }
            if (e.code === 'ArrowDown') { entry.chars[entry.slot] = cycleChar(entry.chars[entry.slot], -1); sfx.type(); return }
            if (e.code === 'ArrowLeft') { entry.slot = Math.max(0, entry.slot - 1); return }
            if (e.code === 'ArrowRight') { entry.slot = Math.min(2, entry.slot + 1); return }
            if (e.code === 'Enter' || e.code === 'Space') confirmScores()
        }

        const stepSim = (pad) => {
            const p2 = simPad2()
            step(gs, pad, p2)
            drain()
            ambience()
            music()
            if (screen === 'play') {
                // #1712 S2: bank exactly what THIS tick consumed (attract demo
                // ticks never enter a take), and latch the drop-in tick for the
                // take's rules — replay seats Jimmy by it.
                recordLiveTick([toBank(pad), toBank(p2)])
                if (gs.jimmy && gs.jimmy.human && seat2At < 0) seat2At = gs.tick
                // #3005: the sim's idle clock just handed the seat back to
                // dragonBrain — name the moment (grey brackets + descent +
                // a short pad-2 rumble, the join shout's inverse).
                if (gs.jimmy && prevHuman && !gs.jimmy.human) { cpuFx = CPU_T; sfx.seatBack(); rumbleSlot(2, 100, 0.5) }
                if (gs.jimmy) prevHuman = gs.jimmy.human
                if (gs.mode === 'gameover' && screen === 'play') endTo(makesTable(gs.score, loadTable()) ? 'scores' : 'continue') // #7364: the cabinet asks before it ends — #10324: and the table is read first when the score earns its place
            }
        }

        // #1712 S2 — the live-capture spec (same wiring as SOS/BombDefuse):
        // the shell banks THE PAD PAIR IT CONSUMED each play tick, so replay
        // needs no CPU re-run of Jimmy's personality — the drop-in moment
        // rides rules.seat2At (the sim's human flip is a law the seed cannot
        // know). method dpad: the pads are digital; boost is the punch.
        const toBank = (p) => ({
            left: !!p.left, right: !!p.right, up: !!p.up, down: !!p.down,
            a: !!p.a, b: !!p.b, boost: !!p.punch,
        })
        const recSpec = {
            id: 'double-dragon',
            method: 'dpad',
            players: coopOn() ? 2 : 1,
            buttons: ['a', 'b', 'boost'],
            reads: ['up', 'down', 'left', 'right', 'a', 'b', 'boost'],
            sources: () => {
                const out = [{ kind: 'human' }]
                if (coopOn()) out.push(gs.jimmy && gs.jimmy.human ? { kind: 'human' } : { kind: 'cpu' })
                return out
            },
            rules: () => (coopOn() ? { seat2At } : {}),
            reset: (seed, players) => {
                // replay rebuilds the live run exactly — movie first if the
                // cabinet played it (the banked presses carry the same skip beat)
                gs = ddGame(seed >>> 0, { coop: (players | 0) >= 2, intro: introOn() })
                gs.hi = hiscore
                part.length = 0
                demoHold = 0
                takenSeen = false
                seat2At = -1
                hitstop = 0
                keys.l = keys.r = keys.u = keys.d = keys.j = keys.k = keys.p = false
                keys2.l = keys2.r = keys2.u = keys2.d = keys2.j = keys2.k = keys2.p = false
                jumpQ = kickQ = punchQ = jumpQ2 = kickQ2 = punchQ2 = false
                screen = 'play'
                setMode('play')
            },
            tick: (pad, pads) => {
                if (gs.mode === 'gameover') return
                const p1 = pads && pads[0] ? pads[0] : pad
                const p2 = (pads && pads[1]) || {}
                step(gs,
                    { left: !!p1.left, right: !!p1.right, up: !!p1.up, down: !!p1.down, a: !!p1.a, b: !!p1.b, punch: !!p1.boost },
                    { left: !!p2.left, right: !!p2.right, up: !!p2.up, down: !!p2.down, a: !!p2.a, b: !!p2.b, punch: !!p2.boost })
                drain()
                if (gs.mode === 'gameover' && screen === 'play') endTo('over')
            },
            state: () => ({ tick: gs.tick, score: gs.score, done: gs.mode === 'gameover', seed: gs.seed, hash: stateHash(gs) }),
            canvas: () => canvas,
        }

        const paint = () => {
            shake = Math.max(0, shake - 0.4)
            const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0
            const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0
            // #2877: the lamps are the yard's key light — tell the cast law
            // where the light is this frame (stage 4 only; the street's lamps
            // are dead, the site runs its own cool floods #7365, and the
            // factory floor is lit by its molten channel #7526 — no cast).
            setLampLight(gs.tick, gs.camX, gs.stage === 4)
            drawBackground(ctx, gs.camX, gs.tick, gs.stage)
            ctx.save()
            ctx.translate(Math.round(sx), Math.round(sy))
            // one depth-sorted army: nearest feet drawn last
            const beings = [...gs.enemies.map((e) => ({ y: e.y, kind: 'enemy', o: e })), { y: gs.billy.y, kind: 'billy', o: gs.billy }]
            if (gs.jimmy) beings.push({ y: gs.jimmy.y, kind: 'jimmy', o: gs.jimmy })
            for (const bar of gs.barrels) beings.push({ y: bar.y, kind: 'barrel', o: bar })
            if (gs.marian) beings.push({ y: gs.marian.y, kind: 'marian', o: gs.marian })
            if (gs.intro && gs.intro.marian) beings.push({ y: gs.intro.marian.y, kind: 'introMarian', o: gs.intro.marian })
            for (const p of gs.pickups) if (p.y < PROPS_DEPTH) beings.push({ y: p.y, kind: 'pick', o: p })
            beings.sort((a, b) => a.y - b.y)
            for (const q of beings) {
                if (q.kind === 'enemy') drawEnemy(ctx, q.o, gs.camX)
                else if (q.kind === 'billy') drawBilly(ctx, q.o, gs.camX, gs.barrels)
                else if (q.kind === 'jimmy') drawJimmy(ctx, q.o, gs.camX, gs.barrels)
                else if (q.kind === 'barrel') drawBarrel(ctx, q.o, gs.camX)
                else if (q.kind === 'marian') drawMarian(ctx, q.o, gs.camX, gs.tick)
                else if (q.kind === 'introMarian') drawIntroMarian(ctx, q.o, gs.camX, gs.tick)
                else drawPickup(ctx, q.o, gs.camX)
            }
            // #10673: the grab-escape lesson over the thrashing seat(s) — the
            // street answers the grip with the word that frees it
            drawGrabPrompt(ctx, gs.billy, gs.camX)
            if (gs.jimmy) drawGrabPrompt(ctx, gs.jimmy, gs.camX)
            for (const pr of gs.projectiles) drawProjectile(ctx, pr, gs.camX)
            // particles (juice layer — Math.random law: never reaches state)
            for (let i = part.length - 1; i >= 0; i--) {
                const q = part[i]
                q.x += q.vx; q.y += q.vy; q.vy += 0.1; q.t -= 1
                if (q.t <= 0) { part.splice(i, 1); continue }
                ctx.fillStyle = q.c === 0 ? '#ffd23c' : q.c === 1 ? '#ff6a2a' : q.c === 3 ? '#a8763a' : q.c === 4 ? '#eef6ff' : q.c === 5 ? '#5a8ae8' : '#d9dde2'
                ctx.fillRect(Math.round(q.x - gs.camX), Math.round(q.y), q.s || 2, q.s || 2)
            }
            for (const p of (gs.stage === 2 ? PROPS_SITE : gs.stage === 3 ? PROPS_FACTORY : gs.stage === 4 ? PROPS_YARD : PROPS)) drawProp(ctx, p, gs.camX, gs.tick)
            ctx.restore()
            drawHud(ctx, gs, screen === 'play', connectedSlots() >= 2) // #2874: the key strip belongs to the street, not the demo; #2863: slot 2 awake = greet it
            // #12682 round 45: the cabinet's go-cue over the street — the
            // arcade's flashing hand while the wave is down and the next
            // waits ahead (the cue's own window law lives in drawGoCue).
            if (screen === 'play') drawGoCue(ctx, gs)
            if (screen === 'attract') drawAttract(ctx, Math.floor(gs.tick / 150), gs.tick)
            else if (screen !== 'continue' && screen !== 'scores') drawBanner(ctx, gs) // #7364: the veil owns the screen — GAME OVER waits behind it; #10324: the table beat owns its own veil
            // #2863: the drop-in shout, over the street and under nothing else
            if (screen === 'play' && gs.jimmy) drawJoinFx(ctx, joinFx, Math.round(gs.jimmy.x - gs.camX), Math.round(gs.jimmy.y), joinBack)
            if (screen === 'play' && gs.jimmy) drawSeatCpu(ctx, cpuFx, Math.round(gs.jimmy.x - gs.camX), Math.round(gs.jimmy.y))
            // #7364: the cabinet's second chance, over everything — the street
            // froze; only the count and the hint keep time.
            if (screen === 'continue') drawContinue(ctx, Math.floor(contT / 1000), gs.tick)
            // #10324: the ranking beat over everything — the table, the live
            // initials, and the window's remaining seconds keep their own time.
            if (screen === 'scores') drawScores(ctx, scoreTable, entry, Math.floor(scoreT / 1000), gs.tick)
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (!pausedRef.current) {
                if (contractHoldsLoop()) acc = 0
                else {
                    acc += ft
                    while (acc >= SIM_MS) {
                        if (joinFx > 0) joinFx -= 1
                        if (cpuFx > 0) cpuFx -= 1
                        // #8093: hit-stop — a heavy landing freezes the world
                        // for a beat. The accumulator still pays (the freeze
                        // costs real time, not a skipped step) and the sim
                        // never knows: only the loop holds its breath.
                        if (hitstop > 0) {
                            hitstop -= 1
                            acc -= SIM_MS
                            continue
                        }
                        if (screen === 'play') {
                            // #2860 drop-in: any live pad-2 input takes the red
                            // seat, the same law the WASD keys obey, chime and all.
                            if (p2Seat(gs, slotActive(2))) seatJoin(isReSeat(seat2At))
                            stepSim(simPad())
                        } else if (screen === 'attract') {
                            if (demoHold > 0) { demoHold -= 1; if (demoHold === 0) gs = ddGame((gs.seed + 7) >>> 0, { coop: coopOn() }) }
                            else { stepSim(autopilot(gs)); if (gs.mode !== 'play') demoHold = 120 }
                            gs.tick += 0 // attract demo world-ticks ride stepSim
                        } else if (screen === 'over') {
                            gs.tick += 1
                        } else if (screen === 'continue') {
                            // #7364: the frozen street waits; the countdown runs
                            // on the loop's own clock, so a pause holds it.
                            contT -= SIM_MS
                            gs.tick += 1
                            if (contT <= 0) endTo('over')
                        } else if (screen === 'scores') {
                            // #10324: the table beat waits on the same law —
                            // the loop's clock, held by a pause, and a lapse
                            // signs whatever initials stand on the row.
                            scoreT -= SIM_MS
                            gs.tick += 1
                            if (scoreT <= 0) confirmScores()
                        }
                        acc -= SIM_MS
                    }
                }
            }
            paint()
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); audioController.setMusicLevel(pausedRef.current ? 0.15 : 1); return }   // #8324: the bed steps back while the help reads (#3047's law)
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            if (screen === 'attract') { humanStart(); return }
            if (screen === 'over') { if (performance.now() - overAt > 900) endTo('attract'); return }
            // #10324: the table beat reads its own keys before anything else —
            // the ceremony is not a curtain to lift, it is the entry itself.
            if (screen === 'scores') { scoreKey(e); return }
            // #7364: the cabinet asks — any key or tap inside the window spends
            // the credit and the street re-opens where the dragons fell.
            if (screen === 'continue') { takeContinue(); return }
            // #2891: any key lifts the curtain — and lands as a real input the
            // same instant (skip into gameplay, never eat the press).
            if (screen === 'play' && gs.intro && gs.intro.t > INTRO.grace) endIntro(gs)
            if (pausedRef.current || e.repeat) return
            if (e.code === 'ArrowLeft') keys.l = true
            if (e.code === 'ArrowRight') keys.r = true
            if (e.code === 'ArrowUp') keys.u = true
            if (e.code === 'ArrowDown') keys.d = true
            if (e.code === 'Space') { keys.j = true; jumpQ = true }
            if (e.code === 'KeyX') { keys.k = true; kickQ = true }
            if (e.code === 'KeyZ') { keys.p = true; punchQ = true }
            // S4 seat 2 — WASD walk · F punch · G kick · V jump. Drop-in law:
            // the first touch takes Jimmy out of the CPU's hands; since
            // #3005 (Jon's #2908/#2930) the seat is held while it is driven
            // — silence past CFG.seatIdle hands it back, a fresh press
            // re-seats (the sim owns the clock; these paths pay the shout).
            const isP2 = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyV'].includes(e.code)
            if (isP2) e.preventDefault()
            // #2857 fix: the seat belongs to P2's keys only — Billy's arrows must
            // not steal the red dragon from his CPU (the drop-in law names the
            // keys; the guard said everything). Exposed by the ropes-phase leg.
            if (isP2 && gs.jimmy && !gs.jimmy.human && !gs.jimmy.out) { gs.jimmy.human = true; seatJoin(isReSeat(seat2At)) }
            if (e.code === 'KeyA') keys2.l = true
            if (e.code === 'KeyD') keys2.r = true
            if (e.code === 'KeyW') keys2.u = true
            if (e.code === 'KeyS') keys2.d = true
            if (e.code === 'KeyV') { keys2.j = true; jumpQ2 = true }
            if (e.code === 'KeyG') { keys2.k = true; kickQ2 = true }
            if (e.code === 'KeyF') { keys2.p = true; punchQ2 = true }
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            if (e.code === 'ArrowRight') keys.r = false
            if (e.code === 'ArrowUp') keys.u = false
            if (e.code === 'ArrowDown') keys.d = false
            if (e.code === 'Space') keys.j = false
            if (e.code === 'KeyX') keys.k = false
            if (e.code === 'KeyZ') keys.p = false
            if (e.code === 'KeyA') keys2.l = false
            if (e.code === 'KeyD') keys2.r = false
            if (e.code === 'KeyW') keys2.u = false
            if (e.code === 'KeyS') keys2.d = false
            if (e.code === 'KeyV') keys2.j = false
            if (e.code === 'KeyG') keys2.k = false
            if (e.code === 'KeyF') keys2.p = false
        }
        const onBlur = () => { keys.l = keys.r = keys.u = keys.d = keys.j = keys.k = keys.p = keys2.l = keys2.r = keys2.u = keys2.d = keys2.j = keys2.k = keys2.p = false }
        const onPointer = (e) => {
            if (screen === 'attract') { humanStart(); return }
            if (screen === 'over') { if (performance.now() - overAt > 900) endTo('attract'); return }
            // #10324: a tap on the frozen table signs the row — but only a tap
            // ON THE CANVAS: the pad is up for this beat, and its buttons must
            // ride their own synthetic keys (ArrowUp cycles, SPACE signs), not
            // double-fire this window listener into an instant confirm.
            if (screen === 'scores') { if (e.target === canvas) confirmScores(); return }
            // #7364: the cabinet asks — any key or tap inside the window spends
            // the credit and the street re-opens where the dragons fell.
            if (screen === 'continue') { takeContinue(); return }
            if (screen === 'play' && gs.intro && gs.intro.t > INTRO.grace) endIntro(gs)
            // #9299: a tap on the ending card skips it whole — the canvas tap
            // never reaches the pad, so the hand lands here (the movie's law).
            if (screen === 'play' && gs.ending && gs.ending.t > ENDING.grace) skipEnding(gs)
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('blur', onBlur)
        window.addEventListener('pointerdown', onPointer)
        // #1711 S2: arm the live capture for every build (DEV re-arms the
        // identical wiring inside exposeGame); banking only happens while a
        // consented auto capture runs (autoRecord.js).
        initAutoRecord()
        armLiveCapture(recSpec)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            // #9218 — the band law (R-Type #9139/#9183): on touch the pad owns
            // the bottom band and the wrapper reserves it (paddingBottom:
            // var(--vcpad-h), published by VirtualControls #8920; unset on
            // desktop, so 0px and the fit stays byte-identical). Scale against
            // the CONTENT box so the street never sits under the thumb row:
            // measured before this fix, the 188 px band on a 390 px landscape
            // glass covered the whole street band (DEEP_TOP 132..DEEP_BOT 206
            // = screen 230..359 under pad tops 202 — the thumbs rode the lane
            // the dragons walk), and portrait stranded the field 286 px
            // down-glass with only 73 px of gap to the thumbs.
            const pad = parseFloat(getComputedStyle(wrap).paddingBottom) || 0
            const availH = r.height - pad
            const touch = window.matchMedia('(pointer: coarse)').matches
            const fit = Math.min(r.width / W, availH / H)
            // #9183's law: a touch viewport takes the fractional fit when it
            // is >= 1 — never below cabinet size; desktop keeps its own fit.
            const sc = touch ? (fit >= 1 ? fit : 1) : Math.min(r.width / W, r.height / H)
            canvas.style.width = `${Math.floor(W * sc)}px`
            canvas.style.height = `${Math.floor(H * sc)}px`
            // A pad-band landscape leaves less than the field's own height:
            // pin the field to the TOP of the band, the bottom strip riding
            // the letterbox gap beside the d-pad above the face row. Where the
            // band leaves SLACK (portrait, where the width binds) centering
            // strands the field above the thumb row — pin its bottom onto the
            // band's top edge so the gauge band rides beside the d-pad and the
            // dead band dies. Fine pointers keep the even letterbox.
            const over = H * sc - availH
            if (over > 0) {
                canvas.style.transform = `translateY(${Math.round(over / 2)}px)`
            } else if (touch) {
                canvas.style.transform = ''
                const cr = canvas.getBoundingClientRect()
                const dy = r.bottom - pad - cr.bottom
                canvas.style.transform = dy > 0 ? `translateY(${Math.round(dy)}px)` : ''
            } else {
                canvas.style.transform = ''
            }
        }
        window.addEventListener('resize', resize)
        resize()
        // #9218 — --vcpad-h lands an rAF after the pad mounts and moves with
        // every rotation; the wrapper's content box travels with it, and the
        // ResizeObserver sees exactly that change (window resize alone can
        // miss the pad's late publish).
        const ro = new ResizeObserver(resize)
        ro.observe(wrap)
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__ddTest = {
                probe: () => ({
                    screen, tick: gs.tick, x: +gs.billy.x.toFixed(2), y: gs.billy.y, z: +gs.billy.z.toFixed(2),
                    bed: bedNow,   // #8324: the music legs read the bed the director names
                    music: { ...audioController._musicState(), bed: bedNow },   // #7730's law: the bed is OBSERVABLE — engine truth beside the director's name
                    cam: Math.round(gs.camX * 100) / 100,   // #2877: pixel legs need the screen mapping
                    lives: gs.billy.lives, score: gs.score, weapon: gs.billy.weapon,
                    chain: gs.chain, chainT: gs.chainT,   // #2882: chain legs read the streak
                    flashM: gs.scoreFlash && gs.scoreFlash.m ? gs.scoreFlash.m : 1,
                    mode: gs.mode, waveIdx: gs.waveIdx, enemies: gs.enemies.length,
                    scoreFlash: gs.scoreFlash ? gs.scoreFlash.v : 0,
                    enemyKinds: gs.enemies.map((e) => e.kind + ':' + e.state).join(','),
                    // #12691: the billboard tells — the seat's climb, the
                    // climbers on the wood (with their ride progress), and
                    // the bat's standing.
                    billyLvl: gs.billy.lvl || 0,
                    billyClimb: gs.billy.onLadder ? 1 : 0,
                    climbers: gs.enemies.filter((e) => e.onLadder || (e.lvl || 0) === 1).map((e) => `${e.kind}:${e.onLadder ? 'ladder' : 'roof'}:${Math.round(e.climb * 100)}`).join(','),
                    batGoon: gs.enemies.some((e) => e.hasBat && e.state !== 'dying') ? 1 : 0,
                    billyState: gs.billy.state, camX: Math.round(gs.camX),
                    barrels: gs.barrels.length, projectiles: gs.projectiles.length,
                    pickups: gs.pickups.map((p) => p.kind).join(','),
                    stage: gs.stage,
                    marian: gs.marian ? (gs.marian.freed ? 'free' : 'tied:' + gs.marian.cuts) : 'none',
                    // #9299: the ending card run (page or -1), its own tick clock
                    // (the grace law), the page table reading, and the lap the
                    // pill counts — the browser legs read the truth off the cab.
                    ending: gs.ending ? gs.ending.page : -1,
                    endingT: gs.ending ? gs.ending.t : -1,
                    pages: endingPages(gs).join(','),
                    loop: gs.loop || 0,
                    // #2891: the opening movie — legs watch the curtain rise,
                    // hold and caption, then confirm the street reopened clean.
                    intro: gs.intro ? gs.intro.t : -1,
                    introMarian: gs.intro ? (gs.intro.marian.grabbed ? 'held' : gs.intro.marian.scared ? 'fleeing' : 'walking') : 'none',
                    introLift: gs.intro ? gs.intro.marian.lift : -1,
                    introTaken: gs.intro && gs.intro.takenT > 0 ? 1 : takenSeen ? 2 : 0,
                    // #2897 tells for the polish legs: the flash beat, the bubble
                    // clock + Marian's screen spot, and the cast's death clocks.
                    introFlash: gs.intro ? gs.intro.flashT : -1,
                    introBubble: gs.intro ? gs.intro.marian.bubble : -1,
                    introMarianX: gs.intro ? Math.round(gs.intro.marian.x - gs.camX) : -1,
                    introMarianY: gs.intro ? Math.round(gs.intro.marian.y - (gs.intro.marian.grabbed ? gs.intro.marian.lift : 0)) : -1,
                    introGoons: gs.intro ? gs.intro.goons.map((e) => `${e.state}:${Math.round(e.x - gs.camX)}:${e.y}:${e.stateT}`).join(',') : '',
                    duel: gs.enemies.some((e) => e.kind === 'duel') ? 1 : 0,
                    casts: gs.enemies.filter((e) => e.hasKnife).length,
                    coop: gs.coop ? 1 : 0,
                    jimmy: gs.jimmy ? `${gs.jimmy.x.toFixed(0)}:${gs.jimmy.y}:${gs.jimmy.lives}:${gs.jimmy.human ? 'HUMAN' : 'CPU'}${gs.jimmy.out ? ':OUT' : ''}:${gs.jimmy.state}` : 'none',
                    jimmyZ: gs.jimmy ? +gs.jimmy.z.toFixed(2) : 0,
                    // #2857 juice tells for the harness legs
                    guard: gs.billy.guard, relief: gs.billy.relief, flourish: gs.billy.flourish,
                    // #2874 first-timer tells: knockdown beat, lives flash, key strip
                    knock: gs.billy.knock, livesFx: gs.livesFx ? `${gs.livesFx.tag}:${gs.livesFx.t}` : 'none',
                    tipT: gs.tipT,
                    jimmyGuard: gs.jimmy ? gs.jimmy.guard : -1,
                    jimmyRelief: gs.jimmy ? gs.jimmy.relief : -1,
                    jimmyFlourish: gs.jimmy ? gs.jimmy.flourish : -1,
                    jimmyIdle: gs.jimmy ? gs.jimmy.idle : -1,
                    jimmyH: gs.jimmy && gs.jimmy.human ? 1 : 0,
                    gripFx: gs.gripFx ? 1 : 0,
                }),
                start: () => startPlay(false),   // harness straight to the street — no movie (#2891)
                hash: () => stateHash(gs),
                setup: (opts = {}) => {
                    if (screen !== 'play') return false
                    if (opts.x !== undefined) gs.billy.x = opts.x
                    if (opts.lives !== undefined) gs.billy.lives = opts.lives
                    if (opts.inv !== undefined) gs.billy.inv = opts.inv
                    if (opts.hp !== undefined) gs.billy.hp = opts.hp   // #8969: the meter on demand, for the legs that spend a life
                    if (opts.weapon) gs.billy.weapon = opts.weapon
                    if (opts.spawnStick) gs.pickups.push({ x: gs.billy.x + 6, y: gs.billy.y, kind: 'stick', bob: 0 })
                    if (opts.spawnWeapon) { gs.billy.weapon = null; gs.pickups.push({ x: gs.billy.x + 6, y: gs.billy.y, kind: opts.spawnWeapon, bob: 0 }) }
                    if (opts.barrelAt) gs.barrels.push({ id: 99 + gs.barrels.length, x: opts.barrelAt[0], y: opts.barrelAt[1], hp: 3, shake: 0 })
                    if (opts.clearBarrels) gs.barrels.length = 0
                    if (opts.killBilly) { gs.billy.inv = 0; gs.billy.hp = 1; const e = { id: gs.nextId++, kind: 'williams', x: gs.billy.x + 8, y: gs.billy.y, face: -1, hp: 4, state: 'attack', stateT: 2, anim: 0, hasStick: false, stickDropped: false, attackCooldown: 60, inv: 0, spinHit: false }; gs.enemies.push(e) }
                    if (opts.clearEnemies) gs.enemies.length = 0
                    if (opts.warp === 'abobo') {
                        gs.billy.x = 570
                        gs.waveIdx = 2; gs.waveActive = true; gs.camLock = true
                        gs.enemies.push({ id: gs.nextId++, kind: 'abobo', x: 640, y: 170, face: -1, hp: 14, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, attackCooldown: 40, inv: 0, spinHit: false })
                    }
                    // #7354/#11122: the street's closer, on demand — BOLO walks
                    // in announced, the last wave's own man: the cabinet's
                    // Mission-1 boss, the strongest strongman on the shelf.
                    // #11139 item 3: the street carries five waves now — the
                    // index follows the table, never a hardcoded position.
                    if (opts.bolo) {
                        gs.billy.x = gs.camX + 180
                        gs.waveIdx = wavesFor(gs).length - 1; gs.waveActive = true; gs.camLock = true
                        gs.duelIntro = 90
                        gs.enemies.push({ id: gs.nextId++, kind: 'bolo', x: gs.camX + 280, y: gs.billy.y, face: -1, hp: 16, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 0, attackCooldown: 40, inv: 0, spinHit: false })
                    }
                    // #7365: the site warp — stage 2 on demand, steel and all.
                    if (opts.warp === 'site' && gs.stage !== 2) {
                        enterStage2(gs)
                        gs.billy.y = 170
                    }
                    // #7526: the factory warp — stage 3 on demand, presses and all.
                    if (opts.warp === 'factory' && gs.stage !== 3) {
                        enterStage3(gs)
                        gs.billy.y = 170
                    }
                    if (opts.warp === 'hideout' && gs.stage !== 4) {
                        enterStage4(gs)
                        gs.billy.y = 170
                    }
                    // #7354: the site's closer, on demand — MACK walks in
                    // announced, bare-handed, the fourth wave's own man.
                    if (opts.foreman) {
                        if (gs.stage !== 2) enterStage2(gs)
                        gs.billy.x = gs.camX + 180
                        gs.waveIdx = 3; gs.waveActive = true; gs.camLock = true
                        gs.duelIntro = 90
                        gs.enemies.push({ id: gs.nextId++, kind: 'foreman', x: gs.camX + 280, y: gs.billy.y, face: -1, hp: 10, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 0, attackCooldown: 40, inv: 0, spinHit: false })
                    }
                    // #7526: the factory's closer, on demand — VANCE walks in
                    // announced, bare-handed, the fourth wave's own man.
                    if (opts.vance) {
                        if (gs.stage !== 3) enterStage3(gs)
                        gs.billy.x = gs.camX + 180
                        gs.waveIdx = 3; gs.waveActive = true; gs.camLock = true
                        gs.duelIntro = 90
                        gs.enemies.push({ id: gs.nextId++, kind: 'vance', x: gs.camX + 280, y: gs.billy.y, face: -1, hp: 11, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 0, attackCooldown: 40, inv: 0, spinHit: false })
                    }
                    // #7745: the hideout's true closer, on demand — WILLY walks
                    // in announced, the magazine at his hip.
                    if (opts.willy) {
                        if (gs.stage !== 4) enterStage4(gs)
                        gs.billy.x = gs.camX + 180
                        // #7775: the yard runs seven waves now — Willy is the LAST
                        // of them; clearing him opens the ropes (rescueReady reads
                        // the table's length, never a hardcoded index).
                        gs.waveIdx = WAVES_S3.length - 1; gs.waveActive = true; gs.camLock = true
                        gs.duelIntro = 90
                        gs.enemies.push({ id: gs.nextId++, kind: 'willy', x: gs.camX + 280, y: gs.billy.y, face: -1, hp: 16, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 0, attackCooldown: 40, inv: 0, spinHit: false })
                    }
                    // #7775: the roster, on demand — the whip woman, the green
                    // giant, and the heavy-thrower with a prop already in his
                    // fetch window (the full fetch → hoist → hurl chain on tap).
                    if (opts.linda) {
                        gs.enemies.push({ id: gs.nextId++, kind: 'linda', x: gs.billy.x + 60, y: gs.billy.y, face: -1, hp: 5, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, hasWhip: true, castCooldown: 0, attackCooldown: 40, inv: 0, spinHit: false })
                    }
                    if (opts.mibobo) {
                        gs.enemies.push({ id: gs.nextId++, kind: 'mibobo', x: gs.billy.x + 80, y: gs.billy.y, face: -1, hp: 10, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 0, attackCooldown: 40, inv: 0, spinHit: false })
                    }
                    if (opts.roper) {
                        gs.enemies.push({ id: gs.nextId++, kind: 'roper', x: gs.billy.x + 90, y: gs.billy.y, face: -1, hp: 9, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 0, attackCooldown: 40, inv: 0, spinHit: false })
                        if (gs.barrels.length === 0) gs.barrels.push({ id: 97, x: gs.billy.x + 55, y: gs.billy.y, hp: 3, shake: 0 })
                    }
                    if (opts.jeff) {
                        gs.enemies.push({ id: gs.nextId++, kind: 'jeff', x: gs.billy.x + 70, y: gs.billy.y, face: -1, hp: 11, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, hasWhip: false, castCooldown: 0, attackCooldown: 40, inv: 0, spinHit: false, mirrorCool: 0 })
                    }
                    // #7775: the Abobo twins on demand — the pincer entrance,
                    // one from each side: kill one and watch the other answer.
                    if (opts.twins) {
                        gs.enemies.push({ id: gs.nextId++, kind: 'zack', x: gs.billy.x - 80, y: gs.billy.y, face: 1, hp: 10, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, hasWhip: false, castCooldown: 0, attackCooldown: 40, inv: 0, spinHit: false, fury: 0 })
                        gs.enemies.push({ id: gs.nextId++, kind: 'jack', x: gs.billy.x + 80, y: gs.billy.y, face: -1, hp: 10, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, hasWhip: false, castCooldown: 0, attackCooldown: 40, inv: 0, spinHit: false, fury: 0 })
                    }
                    if (opts.warp === 'marian') {
                        if (gs.stage !== 4) enterStage4(gs)
                        // #7745: the yard's waves run seven deep now (#7775) — the ropes
                        // wait for the leader's wave, so the doorstep opens past it.
                        gs.waveIdx = WAVES_S3.length; gs.waveActive = false; gs.camLock = false
                        gs.enemies.length = 0
                        gs.camX = 640
                        gs.billy.x = 894; gs.billy.y = gs.marian.y
                    }
                    if (opts.knifeGoon) {
                        gs.enemies.push({ id: gs.nextId++, kind: 'williams', x: gs.billy.x + 70, y: gs.billy.y, face: -1, hp: 4, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: true, castCooldown: 20, attackCooldown: 999, inv: 0, spinHit: false })
                    }
                    // #12691: the billboard, on demand — Billy stands at the
                    // wood's foot (the camera seated with him so the frame
                    // clamp holds the spot) and the bat goon walks in beside
                    // him: the two-level fight without waiting on the third
                    // wave's trigger. The grab strip is the sidewalk in front
                    // of the facade; the wave table's own man, issued here so
                    // a leg can watch him answer a climb on tap.
                    if (opts.billboard) {
                        gs.camX = LADDER_X - 166
                        gs.billy.x = LADDER_X
                        gs.billy.y = FACADE_Y + 6
                        gs.enemies.push({ id: gs.nextId++, kind: 'williams', x: LADDER_X + 40, y: FACADE_Y + 6, face: -1, hp: 4, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasBat: true, lvl: 0, onLadder: false, climb: 0, climbDest: 0, z: 0, castCooldown: 0, attackCooldown: 40, inv: 0, spinHit: false })
                    }
                    if (opts.duel) {
                        gs.enemies.push({ id: gs.nextId++, kind: 'duel', x: gs.billy.x + 90, y: gs.billy.y, face: -1, hp: CFG.duelHp, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: true, knifeUser: true, castCooldown: 40, attackCooldown: 60, inv: 0, spinHit: false })
                    }
                    // #12083: the telegraph-hold fixture — the nearest live enemy
                    // (a grunt spawned if the street is empty) frozen in a committed
                    // read state, so the phone-size shot can see what the window
                    // actually looks like. stateT runs negative, which stretches the
                    // state's own threshold by the offset (~1s of real time per 60);
                    // the sim's timings are untouched — a paint watch, allyGrip's
                    // lineage. 'windup' (default) | 'aim' | 'chargewind' | 'tosswind'.
                    if (opts.foeWindup) {
                        const held = opts.foeWindup === true ? 'windup' : opts.foeWindup
                        let e = gs.enemies.find((q) => q.state !== 'dying' && q.state !== 'down') || null
                        if (!e) {
                            e = { id: gs.nextId++, kind: 'williams', x: gs.billy.x + 44, y: gs.billy.y, face: -1, hp: 4, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 0, attackCooldown: 40, inv: 0, spinHit: false }
                            gs.enemies.push(e)
                        }
                        e.state = held; e.stateT = -60
                        if (held === 'windup' && !e.atkKind) e.atkKind = e.hasWhip ? 'whip' : 'punch'
                    }
                    if (opts.marianFree && gs.marian) { gs.marian.freed = true; gs.marian.cuts = CFG.rescueCuts; gs.rescueT = CFG.rescueCheer }
                    // S4 co-op fixtures
                    if (opts.allyHuman !== undefined && gs.jimmy) gs.jimmy.human = !!opts.allyHuman
                    if (opts.allyX !== undefined && gs.jimmy) gs.jimmy.x = opts.allyX
                    if (opts.allyY !== undefined && gs.jimmy) gs.jimmy.y = opts.allyY
                    if (opts.allyLives !== undefined && gs.jimmy) gs.jimmy.lives = opts.allyLives
                    if (opts.allyInv !== undefined && gs.jimmy) gs.jimmy.inv = opts.allyInv
                    if (opts.killAlly && gs.jimmy) {
                        gs.jimmy.inv = 0; gs.jimmy.lives = 1; gs.jimmy.hp = 1   // #8969: the meter rides the cheat
                        gs.jimmy.x = gs.camX + 100; gs.jimmy.y = 170
                        gs.enemies.push({ id: gs.nextId++, kind: 'williams', x: gs.jimmy.x + 8, y: gs.jimmy.y, face: -1, hp: 4, state: 'attack', stateT: 2, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 999, tgt: 'jimmy', attackCooldown: 60, inv: 0, spinHit: false })
                    }
                    if (opts.allyOut && gs.jimmy) { gs.jimmy.lives = 0; gs.jimmy.out = true; gs.jimmy.state = 'idle'; gs.jimmy.stateT = 0 }
                    // #2857: a thug gripping Billy while the CPU seat watches —
                    // the guardian-leg fixture. And steel still in the air on the
                    // ropes-phase doorstep — the guardian-blade QA fixture.
                    if (opts.allyGrip && gs.jimmy) {
                        const [gx, gy] = opts.allyGrip
                        const gid = gs.nextId++
                        gs.enemies.push({ id: gid, kind: 'amon', x: gx, y: gy, face: gx > gs.billy.x ? -1 : 1, hp: 6, state: 'grab', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 999, tgt: 'billy', attackCooldown: 99999, inv: 0, spinHit: false, wob: 0 })
                        gs.billy.x = gx - 8; gs.billy.y = gy; gs.billy.inv = 999
                        gs.billy.state = 'grabbed'; gs.billy.grabFrom = gid; gs.billy.stateT = 0; gs.billy.presses = 0
                    }
                    if (opts.flyKnife && gs.jimmy) {
                        gs.projectiles.push({ id: gs.nextId++, x: gs.jimmy.x + 52, y: gs.jimmy.y, vx: -CFG.goonKnife.speed, spin: 0, side: 'goon' })
                    }
                    if (opts.makeSolo && gs.jimmy) { gs.coop = false; gs.jimmy = null }
                    // #2889 tells fixtures: relief on the red seat (HUD tag
                    // blink), a fresh knockdown for the squash, the strut on the
                    // blue seat for the back-step drift. Paint-watch legs only.
                    if (opts.allyRelief !== undefined && gs.jimmy) gs.jimmy.relief = opts.allyRelief
                    if (opts.billyFlourish !== undefined) gs.billy.flourish = opts.billyFlourish
                    if (opts.downThug) {
                        const [dx, dy] = opts.downThug
                        gs.enemies.push({ id: gs.nextId++, kind: 'williams', x: dx, y: dy, face: -1, hp: 3, state: 'down', stateT: 0, anim: 26, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 999, attackCooldown: 99999, inv: 0, spinHit: false, wob: 0, flash: 0 })
                    }
                    return true
                },
            }
            mountDbg({
                title: 'DOUBLE DRAGON',
                getState: () => [
                    `x ${gs.billy.x.toFixed(0)}/960  y ${gs.billy.y}  z ${gs.billy.z.toFixed(0)}  cam ${Math.round(gs.camX)}${gs.camLock ? ' LOCK' : ''}  stage ${gs.stage}  wave ${gs.waveIdx}/${wavesFor(gs).length}${gs.marian ? `  marian ${gs.marian.freed ? 'FREE' : 'tied (' + gs.marian.cuts + '/' + CFG.rescueCuts + ')'}` : ''}`,
                    `score ${gs.score}  hi ${Math.max(hiscore, gs.hi)}  next 1UP @ ${gs.nextExtra}  lives ${gs.billy.lives}  weapon ${gs.billy.weapon || '-'}  inv ${gs.billy.inv}  mode ${gs.mode}`,
                    gs.jimmy ? `JIMMY ${gs.jimmy.out ? 'DOWN (second wind at the next stage)' : `x ${gs.jimmy.x.toFixed(0)}  y ${gs.jimmy.y}  lives ${gs.jimmy.lives}  ${gs.jimmy.human ? 'HUMAN' : 'CPU'}  weapon ${gs.jimmy.weapon || '-'}`}` : 'SOLO — no partner',
                    `enemies ${gs.enemies.map((e) => `${e.kind} ${e.state}${e.hasStick ? '+stick' : ''}${e.hasKnife ? '+knife' : ''}(${e.hp})`).join(' | ') || 'none'}`,
                    `screen ${screen}  paused ${pausedRef.current}`,
                    `seat fx ${joinFx}  wake ${connectedSlots() >= 2}`, // #2863: join-juice + greeting probes
                ],
                actions: [
                    { label: '+1 LIFE', run: () => { gs.billy.lives += 1; return 'extra life' } },
                    { label: 'CROSS THE LADDER', run: () => { gs.score = Math.max(gs.score, gs.nextExtra - 100); return `score ${gs.score} — the next take crosses ${gs.nextExtra} and rings the ladder` } },
                    { label: 'P2: HUMAN SEAT', run: () => { if (!gs.jimmy) return 'no partner this run (?solo=1)'; if (!gs.jimmy.human) { if (gs.jimmy.out) return 'red seat is down'; gs.jimmy.human = true; gs.jimmy.idle = 0; seatJoin(isReSeat(seat2At)); return 'red seat: human (WASD FGV) — join fx fired' } gs.jimmy.human = false; gs.jimmy.idle = 0; return 'red seat: CPU' } },
                    { label: 'TAKE A HIT (P2)', run: () => { if (!gs.jimmy) return 'no partner'; gs.jimmy.lives = 1; window.__ddTest.setup({ killAlly: true }); return 'a goon swings at Jimmy' } },
                    { label: 'GIVE STICK', run: () => { gs.billy.weapon = 'stick'; return 'stick in hand' } },
                    { label: 'GIVE KNIFE', run: () => { gs.billy.weapon = 'knife'; return 'steel in hand — PUNCH throws' } },
                    { label: 'GIVE WHIP', run: () => { gs.billy.weapon = 'whip'; return 'coil in hand — PUNCH lashes' } },
                    { label: 'GIVE BAT', run: () => { gs.billy.weapon = 'bat'; return 'the table\u2019s swing in hand — PUNCH arcs' } },
                    { label: 'GIVE DYNAMITE', run: () => { gs.billy.weapon = 'dynamite'; return 'powder in hand — PUNCH throws, contact or fuse: it blows' } },
                    { label: 'GIVE ROCK', run: () => { gs.billy.weapon = 'rock'; return 'the street\u2019s stone in hand — PUNCH rolls it flat' } },
                    { label: 'GIVE CARTON', run: () => { gs.billy.weapon = 'carton'; return 'the floor\u2019s carton in hand — PUNCH bounces it' } },
                    { label: 'SPAWN BARREL', run: () => { gs.barrels.push({ id: 90 + gs.barrels.length, x: gs.billy.x + 24, y: gs.billy.y, hp: 3, shake: 0 }); return 'a barrel rolls in' } },
                    { label: 'TO ABOBO', run: () => { window.__ddTest.setup({ warp: 'abobo' }); return 'before the giant' } },
                    { label: 'TO THE BILLBOARD', run: () => { window.__ddTest.setup({ billboard: true }); return 'the wood stands ahead — climb, and the bat answers' } },
                    { label: 'TO THE STRONGMAN', run: () => { window.__ddTest.setup({ bolo: true }); return 'the street closer steps into the light' } },
                    { label: 'TO THE SITE', run: () => { window.__ddTest.setup({ warp: 'site' }); return 'stage 2 — the pour goes on' } },
                    { label: 'TO THE FACTORY', run: () => { window.__ddTest.setup({ warp: 'factory' }); return 'stage 3 — the night shift answers' } },
                    { label: 'TO HIDEOUT', run: () => { window.__ddTest.setup({ warp: 'hideout' }); return 'stage 4 — the yard opens' } },
                    { label: 'TO THE FOREMAN', run: () => { window.__ddTest.setup({ foreman: true }); return 'MACK walks in alone — the site closer' } },
                    { label: 'TO VANCE', run: () => { window.__ddTest.setup({ vance: true }); return 'VANCE walks in alone — the factory closer' } },
                    { label: 'TO WILLY', run: () => { window.__ddTest.setup({ willy: true }); return 'the leader steps into the light — the magazine comes with him' } },
                    { label: 'TO LINDA', run: () => { window.__ddTest.setup({ linda: true }); return 'the whip woman steps in — leather at her hip' } },
                    { label: 'TO ROPER', run: () => { window.__ddTest.setup({ roper: true }); return 'the heavy-thrower fetches the nearest prop' } },
                    { label: 'TO MIBOBO', run: () => { window.__ddTest.setup({ mibobo: true }); return 'the green giant clears the lane' } },
                    { label: 'TO JEFF', run: () => { window.__ddTest.setup({ jeff: true }); return "the rival steps in — strike near him and he copies it" } },
                    { label: 'TO THE TWINS', run: () => { window.__ddTest.setup({ twins: true }); return 'the Abobo twins walk in as a pair — one falls, the other answers' } },
                    { label: 'TO MARIAN', run: () => { window.__ddTest.setup({ warp: 'marian' }); return 'the duel is won — the ropes await' } },
                    { label: 'TO THE DUEL', run: () => { window.__ddTest.setup({ warp: 'marian', duel: true }); return 'Williams himself steps into the light' } },
                    { label: 'FREE MARIAN', run: () => { window.__ddTest.setup({ warp: 'marian', marianFree: true }); return 'ropes cut — the cheer' } },
                    { label: 'SPAWN CASTER', run: () => { window.__ddTest.setup({ knifeGoon: true }); return 'a Williams fingers a knife' } },
                    { label: 'SPAWN GOON', run: () => { gs.enemies.push({ id: gs.nextId++, kind: 'williams', x: gs.billy.x + 40, y: gs.billy.y, face: -1, hp: 4, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, attackCooldown: 30, inv: 0, spinHit: false }); return 'a Williams arrives' } },
                    { label: 'CLEAR WAVE', run: () => { gs.enemies.length = 0; return 'street is clear' } },
                ],
            })
            exposeGame({
                id: 'double-dragon',
                buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
                reset: (seed) => {
                    gs = ddGame(seed >>> 0, { coop: coopOn() })
                    part.length = 0
                    keys.l = keys.r = keys.u = keys.d = keys.j = keys.k = keys.p = false
                    keys2.l = keys2.r = keys2.u = keys2.d = keys2.j = keys2.k = keys2.p = false
                    jumpQ = kickQ = punchQ = jumpQ2 = kickQ2 = punchQ2 = false
                    joinFx = 0
                    joinBack = false
                    cpuFx = 0
                    prevHuman = false
                    screen = 'play'
                    setMode('play')
                },
                tick: (pad, pads) => {
                    // One pad per seat (#494): pads[1] is the friend's normalized
                    // pad when the caller stepped an array. The legacy p2_* fields
                    // stay as a fallback — single-pad callers see an empty seat,
                    // exactly as before.
                    const s2 = (pads && pads[1]) || {}
                    const p2 = {
                        left: s2.left || pad.p2_left, right: s2.right || pad.p2_right,
                        up: s2.up || pad.p2_up, down: s2.down || pad.p2_down,
                        a: s2.a || pad.p2_a, b: s2.b || pad.p2_b,
                        punch: s2.boost || pad.p2_punch,
                    }
                    step(gs, {
                        left: !!pad.left, right: !!pad.right, up: !!pad.up, down: !!pad.down,
                        // The one-pad's punch field is `boost` (#377) — reading a
                        // `punch` that normalizePad never emits made the contract
                        // unable to throw, the game's signature move.
                        a: !!pad.a, b: !!pad.b, punch: !!pad.punch || !!pad.boost,
                    }, {
                        left: !!p2.left, right: !!p2.right, up: !!p2.up, down: !!p2.down,
                        a: !!p2.a, b: !!p2.b, punch: !!p2.punch,
                    })
                    drain()
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: gs.mode === 'gameover',
                    seed: gs.seed, lives: gs.billy.lives,
                    chain: gs.chain, chainT: gs.chainT,   // #2882: QA legs can read the streak
                    x: Math.round(gs.billy.x), y: gs.billy.y, z: Math.round(gs.billy.z),
                    billyState: gs.billy.state, weapon: gs.billy.weapon || '-',
                    // #12691: the billboard fight — the level read a bot needs
                    // to answer the two-level street: the seat's own climb,
                    // the climbers on the wood, and whether the bat lives.
                    billyLvl: gs.billy.lvl || 0,
                    billyClimb: gs.billy.onLadder ? 1 : 0,
                    climbers: gs.enemies.filter((e) => e.onLadder || (e.lvl || 0) === 1).map((e) => e.kind + ':' + (e.onLadder ? 'ladder' : 'roof')).join(','),
                    batGoon: gs.enemies.some((e) => e.hasBat && e.state !== 'dying') ? 1 : 0,
                    waveIdx: gs.waveIdx, enemies: gs.enemies.length,
                    barrels: gs.barrels.length, projectiles: gs.projectiles.length,
                    stage: gs.stage,
                    marian: gs.marian ? (gs.marian.freed ? 2 : 1) : 0,
                    cleared: gs.cleared ? 1 : 0,
                    coop: gs.coop ? 1 : 0,
                    jimmyLives: gs.jimmy ? gs.jimmy.lives : 0,
                    jimmyHuman: gs.jimmy && gs.jimmy.human ? 1 : 0,
                    jimmyIdle: gs.jimmy ? gs.jimmy.idle : -1,
                    jimmyOut: gs.jimmy && gs.jimmy.out ? 1 : 0,
                    jimmyX: gs.jimmy ? Math.round(gs.jimmy.x) : 0,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
        }

        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: gs.mode === 'gameover', lives: gs.billy.lives, seed: gs.seed }))

        return () => {
            unexposeFeedbackState()
            audioController.stopMusic() // #8324: the bed belongs to this mount, not the tab (#2336's law)
            endRun() // #1711: an unmount mid-run ends the take (no-op when idle)
            if (import.meta.env.DEV) { if (window.__ddTest) delete window.__ddTest; unexposeGame(); unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            ro.disconnect() // #9218: the band observer leaves with the mount
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [])

    const handleResume = () => { pausedRef.current = false; setPaused(false); audioController.setMusicLevel(1) }   // #8324: the bed comes back with the fight

    return (
        <div ref={wrapRef} className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)', paddingBottom: 'var(--vcpad-h, 0px)' }}>
            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'DOUBLE DRAGON')} onResume={handleResume} />}
            <VirtualControls
                visible={(mode === 'play' || mode === 'scores') && !paused}   // #10324: the pad stays up for the table beat — its arrows and SPACE are the entry controls
                secondAction={{ label: 'KICK', code: 'KeyX' }}
                thirdAction={{ label: 'PUNCH', code: 'KeyZ' }}
            />
        </div>
    )
}
